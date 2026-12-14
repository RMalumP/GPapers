//! De la estructura leída a texto de Typst.
use crate::leer::{Bl, Fmt, In, Tipo};
use serde::Deserialize;
use std::collections::HashMap;

#[derive(Deserialize, Debug, Clone, Default)]
pub struct Cita { #[serde(default)] pub ids: Vec<String>, #[serde(default)] pub locs: Vec<String>, #[serde(default)] pub m: String, #[serde(default)] pub r#fn: bool,
    /// v40.41: prefijo y sufijo de cada obra («véase», «cursiva añadida»)
    #[serde(default)] pub pre: Vec<String>, #[serde(default)] pub suf: Vec<String> }

impl Cita {
    pub fn pre_de(&self, i: usize) -> String { self.pre.get(i).map(|x| x.trim().to_string()).unwrap_or_default() }
    pub fn suf_de(&self, i: usize) -> String { self.suf.get(i).map(|x| x.trim().to_string()).unwrap_or_default() }
}

/// v40.41: una lista de la bibliografía tal como la hace Word (ajuste «gpbs» del documento): su etiqueta, la bibliografía de la que es apartado,
/// su título ('' = sin título), sus obras y si lleva orden, números o raya propios (fx: Typst copia la lista de Word)
#[derive(Deserialize, Debug, Clone, Default)]
pub struct Lista { #[serde(default)] pub t: String, #[serde(default)] pub p: Option<String>, #[serde(default)] pub h: String, #[serde(default)] pub ids: Vec<String>, #[serde(default)] pub fx: u8 }

#[derive(Debug, Default)]
pub struct Opc {
    /// estilo de Typst («apa», «chicago-notes»…); None = citas y bibliografía tal como están en Word (texto fijo)
    pub estilo: Option<String>,
    pub claves: HashMap<String, String>,
    pub citas: HashMap<String, Cita>,
    pub sin_cita: Vec<String>,
    pub en: bool,
    /// «archivos»: imágenes en imagenes/…; «plugin»: gpimg("parte") (las lee el paquete desde el .docx)
    pub plugin: bool,
    pub bib: String,
    /// v40.41: las listas de la bibliografía (bibliografías y apartados); vacío = documentos de antes (una sola, con todo)
    pub listas: Vec<Lista>,
}

impl Opc {
    /// las listas de una bibliografía de Word: ella y sus apartados
    pub fn grupo(&self, tag: &str) -> Vec<&Lista> { self.listas.iter().filter(|l| l.t == tag || l.p.as_deref() == Some(tag)).collect() }
    /// las claves de unas obras (las que no tienen, fuera)
    pub fn claves_de(&self, ids: &[String]) -> Vec<String> { ids.iter().filter_map(|id| self.claves.get(id).cloned()).collect() }
    /// las claves citadas en el texto
    pub fn citadas(&self) -> Vec<String> {
        let mut v: Vec<String> = vec![];
        for c in self.citas.values() { for id in &c.ids { if let Some(k) = self.claves.get(id) { if !v.contains(k) { v.push(k.clone()); } } } }
        v.sort();
        v
    }
}

#[derive(Default)]
pub struct Salida { pub typ: String, pub pre: String, pub titulo: String, pub subtitulo: String, pub imagenes: Vec<(String, String)>, pub avisos: Vec<String> }

pub struct E<'a> { o: &'a Opc, s: Salida, nota_estilo: bool, bib_dada: bool, en_listas: Vec<String>, gpbib_dada: bool, en_nota: bool }

pub fn escribir(bl: &[Bl], o: &Opc) -> Salida {
    let mut e = E { o, s: Salida::default(), nota_estilo: o.estilo.as_deref().map(|s| s.contains("notes")).unwrap_or(false), bib_dada: false, en_listas: vec![], gpbib_dada: false, en_nota: false };
    let cuerpo = e.bloques(bl, true);
    let mut s = e.s;
    s.typ = cuerpo;
    s
}

fn es_etq(c: char) -> bool { c.is_alphanumeric() || matches!(c, '_' | '-') }

/// texto normal con lo que Typst interpretaría escapado (sin ensuciar los guiones y barras normales)
pub fn esc(t: &str) -> String {
    let mut s = String::with_capacity(t.len() + 8);
    let v: Vec<char> = t.chars().collect();
    for (i, &c) in v.iter().enumerate() {
        let sig = v.get(i + 1).copied();
        let e = match c {
            '\\' | '#' | '*' | '_' | '`' | '$' | '<' | '>' | '@' | '[' | ']' | '~' => true,
            '-' => matches!(sig, Some('-') | Some('?')),
            '/' => matches!(sig, Some('/') | Some('*')),
            '\u{c}' => continue,
            _ => false,
        };
        if e { s.push('\\'); }
        s.push(c);
    }
    s
}
fn esc_str(t: &str) -> String { t.replace('\\', "\\\\").replace('"', "\\\"") }

pub fn loc_lbl(loc: &str) -> String {
    let l = loc.trim();
    let n = l.trim_start_matches(|c: char| c == 'p' || c == '.' || c == ' ').trim();
    if l.is_empty() { return String::new(); }
    let low = l.to_lowercase();
    if ["cap", "párr", "parr", "sec", "fig", "tabla", "vol", "art", "ch"].iter().any(|k| low.starts_with(k)) { return l.to_string(); }
    if n.chars().all(|c| c.is_ascii_alphanumeric()) && n.chars().any(|c| c.is_ascii_digit()) { return format!("p. {n}"); }
    if n.chars().any(|c| matches!(c, '-' | '–' | ',')) { return format!("pp. {}", n.replace('-', "–")); }
    l.to_string()
}

impl<'a> E<'a> {
    fn bloques(&mut self, bl: &[Bl], raiz: bool) -> String {
        let mut out = String::new();
        let mut prev_lista = false;
        let mut i = 0;
        while i < bl.len() {
            let b = &bl[i];
            let mut t = String::new();
            let mut lista = false;
            match b {
                Bl::P { tipo, lista: l, centro, ins } => {
                    let solo_img = !ins.is_empty() && ins.iter().all(|x| matches!(x, In::Imagen { .. }) || matches!(x, In::T(s, _) if s.trim().is_empty()));
                    let sig_ley = matches!(bl.get(i + 1), Some(Bl::P { tipo: Tipo::Leyenda, .. }));
                    if solo_img && l.is_none() && !matches!(tipo, Tipo::Titulo(_)) {
                        let img = ins.iter().find_map(|x| if let In::Imagen { parte, ancho_cm } = x { Some(self.imagen(parte, *ancho_cm)) } else { None }).unwrap_or_default();
                        if sig_ley {
                            let Bl::P { ins: li, .. } = &bl[i + 1] else { unreachable!() };
                            let ley = self.leyenda(li);
                            t = format!("#figure({img}, caption: [{ley}])");
                            i += 1;
                        } else { t = format!("#figure({img})"); }
                    } else {
                        let txt = self.inl(ins).trim().to_string();
                        let txt = arranque(&txt);
                        match tipo {
                            Tipo::TituloDoc if raiz => { if self.s.titulo.is_empty() { self.s.titulo = txt.clone(); } }
                            Tipo::Subtitulo if raiz => { if self.s.subtitulo.is_empty() { self.s.subtitulo = txt.clone(); } }
                            _ if txt.is_empty() => {}
                            Tipo::Titulo(n) => t = format!("{} {}", "=".repeat(*n as usize), txt.replace('\n', " ")),
                            Tipo::Cita => t = format!("#quote(block: true)[{txt}]"),
                            _ => {
                                if let Some((lv, num)) = l {
                                    lista = true;
                                    t = format!("{}{} {}", "  ".repeat(*lv as usize), if *num { "+" } else { "-" }, txt);
                                } else if let Some(c) = centro { t = format!("#align({c})[{txt}]"); } else { t = txt; }
                            }
                        }
                    }
                }
                Bl::Tabla { filas, cabecera } => {
                    let tabla = self.tabla(filas, *cabecera);
                    let ley_antes = matches!(out_last_caption(bl, i), true);
                    if ley_antes {
                        // «Tabla 1. …» justo antes: va como leyenda de la figura (y se quita del texto, abajo)
                        let Bl::P { ins: li, .. } = &bl[i - 1] else { unreachable!() };
                        let ley = self.leyenda(li);
                        if let Some(p) = out.rfind("\n\n") { out.truncate(p); } else { out.clear(); }
                        t = format!("#figure({tabla}, caption: [{ley}])");
                    } else { t = format!("#{tabla}"); }
                }
                Bl::Bib(tag, f) => t = self.bib(tag, f),
                Bl::Indice => t = "#outline()".into(),
                Bl::SaltoPag => t = "#pagebreak()".into(),
            }
            if !t.is_empty() {
                if !out.is_empty() { out.push_str(if lista && prev_lista { "\n" } else { "\n\n" }); }
                out.push_str(&t);
                prev_lista = lista;
            }
            i += 1;
        }
        if raiz && !self.bib_dada && self.o.estilo.is_some() && self.o.citas.values().any(|c| !c.ids.is_empty()) && out.contains("@") {
            // citas de Typst sin bibliografía en el documento: Typst la necesita para resolverlas
            out.push_str(&format!("\n\n{}", self.bib("gp:bib", &[])));
        }
        if raiz && !self.o.listas.is_empty() && self.o.estilo.is_some() {
            // v40.41: citas de obras que no salen en ninguna lista (quitadas a mano de la bibliografía): Typst las resuelve con una lista oculta
            let fuera: Vec<String> = self.o.citadas().into_iter().filter(|k| !self.en_listas.contains(k)).collect();
            if !fuera.is_empty() {
                let d = self.def_gpbib();
                let st = esc_str(self.o.estilo.as_deref().unwrap_or("apa"));
                out.push_str(&format!("\n\n{d}#gpbib(claves: {}, oculta: true, style: \"{st}\")", tupla(&fuera)));
            }
        }
        out
    }

    fn leyenda(&mut self, ins: &[In]) -> String {
        let t = self.inl(ins).trim().to_string();
        // fuera «Figura 3.», «Tabla 2:», «Ilustración 1 -»: Typst numera solo
        let low = t.to_lowercase();
        for k in ["figura", "figure", "fig.", "ilustración", "tabla", "table", "gráfico"] {
            if low.starts_with(k) {
                let r = t[k.len()..].trim_start();
                let r2 = r.trim_start_matches(|c: char| c.is_ascii_digit() || c == '.' || c == ' ');
                if r2.len() < r.len() { return r2.trim_start_matches(|c: char| matches!(c, ':' | '.' | '\\' | '-' | '–' | '—' | ' ')).to_string(); }
            }
        }
        t
    }

    fn imagen(&mut self, parte: &str, cm: f64) -> String {
        let nombre = parte.rsplit('/').next().unwrap_or(parte).to_string();
        let ancho = if cm > 0.0 { format!(", width: {cm}cm") } else { String::new() };
        if !self.s.imagenes.iter().any(|(p, _)| p == parte) { self.s.imagenes.push((parte.to_string(), format!("imagenes/{nombre}"))); }
        if self.o.plugin { format!("gpimg(\"{}\"{ancho})", esc_str(parte)) } else { format!("image(\"imagenes/{}\"{ancho})", esc_str(&nombre)) }
    }

    fn tabla(&mut self, filas: &[Vec<(usize, Vec<Bl>)>], cab: bool) -> String {
        let cols = filas.iter().map(|f| f.iter().map(|c| c.0).sum::<usize>()).max().unwrap_or(1).max(1);
        let mut s = format!("table(\n  columns: {cols},\n");
        for (i, f) in filas.iter().enumerate() {
            let celdas: Vec<String> = f.iter().map(|(span, b)| {
                let c = self.bloques(b, false);
                if *span > 1 { format!("table.cell(colspan: {span})[{c}]") } else { format!("[{c}]") }
            }).collect();
            if i == 0 && cab { s.push_str(&format!("  table.header({}),\n", celdas.join(", "))); } else { s.push_str(&format!("  {},\n", celdas.join(", "))); }
        }
        s.push(')');
        s
    }

    /// en el .zip (sin el paquete), la primera vez: gpbib sale de plantilla.typ con el refs.bib
    fn def_gpbib(&mut self) -> String {
        if self.o.plugin || self.gpbib_dada { return String::new(); }
        self.gpbib_dada = true;
        format!("#import \"plantilla.typ\": referencias\n#let gpbib = referencias.with(read(\"{}\"))\n", esc_str(&self.o.bib))
    }

    fn bib(&mut self, tag: &str, f: &[Bl]) -> String {
        self.bib_dada = true;
        let grupo: Vec<Lista> = self.o.grupo(tag).into_iter().cloned().collect();
        if !grupo.is_empty() { return self.bib_listas(&grupo, f); }
        let titulo = match f.first() { Some(Bl::P { ins, .. }) => { let t = plano(ins); if !t.is_empty() && t.chars().count() < 40 { Some(t) } else { None } } _ => None };
        match &self.o.estilo {
            Some(st) => {
                let mut pre = String::new();
                for id in &self.o.sin_cita { if let Some(k) = self.o.claves.get(id) { pre.push_str(&format!("#cite(<{k}>, form: none)\n")); } }
                let tt = titulo.map(|t| format!("[{}]", esc(&t))).unwrap_or_else(|| "auto".into());
                if self.o.plugin { format!("{pre}#gpbib(title: {tt}, style: \"{}\")", esc_str(st)) }   // el paquete pone el .bib que le dan
                else { format!("{pre}#bibliography(\"{}\", title: {tt}, style: \"{}\")", esc_str(&self.o.bib), esc_str(st)) }
            }
            None => self.bib_texto(f, &[], titulo.is_some()),
        }
    }

    /// texto fijo: los títulos como títulos sin número (el de la bibliografía y los de sus apartados) y cada obra con sangría francesa
    fn bib_texto(&mut self, f: &[Bl], subs: &[String], primero_titulo: bool) -> String {
        let mut s = String::new();
        let mut dentro = false;
        for (i, b) in f.iter().enumerate() {
            let Bl::P { ins, .. } = b else { continue };
            let p = plano(ins);
            let nivel = if i == 0 && primero_titulo { 1 } else if !p.is_empty() && subs.iter().any(|h| *h == p) { 2 } else { 0 };
            if nivel > 0 {
                if dentro { s.push_str("]\n\n"); dentro = false; }
                s.push_str(&format!("#heading(level: {nivel}, numbering: none{})[{}]\n\n", if nivel > 1 { ", outlined: false" } else { "" }, esc(&p)));
                continue;
            }
            let t = self.inl(ins).trim().to_string();
            if t.is_empty() { continue; }
            if !dentro { s.push_str("#[\n#set par(hanging-indent: 1.27cm, first-line-indent: 0pt)\n"); dentro = true; }
            s.push_str(&arranque(&t));
            s.push_str("\n\n");
        }
        if dentro { s.push(']'); }
        s.trim_end().to_string()
    }

    /// v40.41: una bibliografía de Word con sus apartados, tal como los hace Word (gpbs): cada lista, una bibliografía de Typst con sus obras
    /// (Typst 0.15 o posterior para varias). Con orden, números o raya propios, o sin estilo de Typst, se copia el texto de Word.
    fn bib_listas(&mut self, grupo: &[Lista], f: &[Bl]) -> String {
        let top = &grupo[0];
        let subs: Vec<String> = grupo[1..].iter().map(|l| l.h.clone()).filter(|h| !h.is_empty()).collect();
        let primero_titulo = !top.h.is_empty() && matches!(f.first(), Some(Bl::P { ins, .. }) if plano(ins) == top.h);
        let todas: Vec<String> = { let mut v = vec![]; for l in grupo { for k in self.o.claves_de(&l.ids) { if !v.contains(&k) { v.push(k); } } } v };
        for k in &todas { if !self.en_listas.contains(k) { self.en_listas.push(k.clone()); } }
        for l in grupo { for id in &l.ids { if !self.o.claves.contains_key(id) && self.o.estilo.is_some() { self.s.avisos.push(format!("Sin clave para el paper {id} (bibliografía «{}»): no sale en la lista de Typst.", if l.h.is_empty() { "sin título" } else { &l.h })); } } }
        let Some(st) = self.o.estilo.clone() else { return self.bib_texto(f, &subs, primero_titulo) };
        if grupo.iter().any(|l| l.fx != 0) {
            let d = self.def_gpbib();
            let txt = self.bib_texto(f, &subs, primero_titulo);
            if todas.is_empty() { return txt; }
            return format!("{txt}\n\n{d}#gpbib(claves: {}, oculta: true, style: \"{}\")", tupla(&todas), esc_str(&st));
        }
        let mut s = self.def_gpbib();
        for (i, l) in grupo.iter().enumerate() {
            let ks = self.o.claves_de(&l.ids);
            if i == 0 {
                if ks.is_empty() { if !l.h.is_empty() { s.push_str(&format!("#heading(numbering: none)[{}]\n\n", esc(&l.h))); } continue; }
                let tt = if l.h.is_empty() { "none".to_string() } else { format!("[{}]", esc(&l.h)) };
                s.push_str(&format!("#gpbib(claves: {}, title: {tt}, style: \"{}\")\n\n", tupla(&ks), esc_str(&st)));
            } else {
                if ks.is_empty() { continue; }
                if !l.h.is_empty() { s.push_str(&format!("#heading(level: 2, numbering: none, outlined: false)[{}]\n", esc(&l.h))); }
                s.push_str(&format!("#gpbib(claves: {}, title: none, style: \"{}\")\n\n", tupla(&ks), esc_str(&st)));
            }
        }
        s.trim_end().to_string()
    }

    fn inl(&mut self, ins: &[In]) -> String {
        // une los trozos seguidos con el mismo formato (Word los parte mucho)
        let mut v: Vec<In> = vec![];
        for x in ins {
            if let (In::T(t, f), Some(In::T(t0, f0))) = (x, v.last_mut()) { if f == f0 { t0.push_str(t); continue; } }
            v.push(x.clone());
        }
        let mut s = String::new();
        for (i, x) in v.iter().enumerate() {
            let sig = v.get(i + 1).and_then(|n| if let In::T(t, _) = n { t.chars().next() } else { None });
            let codigo_fin = |s: &mut String| { if sig.map(|c| !c.is_whitespace()).unwrap_or(false) { s.push(';'); } };
            match x {
                In::T(t, f) => {
                    let e = esc(t);
                    if *f == Fmt::default() { s.push_str(&e); continue; }
                    // los espacios de los extremos, fuera del formato
                    let (a, m, z) = recorta(&e);
                    s.push_str(a);
                    if !m.is_empty() {
                        let mut w = m.to_string();
                        if f.b { w = format!("#strong[{w}]"); }
                        if f.i { w = format!("#emph[{w}]"); }
                        if f.u { w = format!("#underline[{w}]"); }
                        if f.sup { w = format!("#super[{w}]"); }
                        if f.sub { w = format!("#sub[{w}]"); }
                        s.push_str(&w);
                        if z.is_empty() { codigo_fin(&mut s); }
                    }
                    s.push_str(z);
                }
                In::Salto => s.push_str("\\\n"),
                In::Enlace(u, c) => { let c = self.inl(c); s.push_str(&format!("#link(\"{}\")[{}]", esc_str(u), c)); codigo_fin(&mut s); }
                In::Imagen { parte, ancho_cm } => { let i = self.imagen(parte, *ancho_cm); s.push_str(&format!("#box({i})")); codigo_fin(&mut s); }
                In::Nota(b) => {
                    // una nota que solo tiene una cita de GPapers con estilo de notas: la nota la pone Typst
                    if self.nota_estilo {
                        if let [Bl::P { ins, .. }] = b.as_slice() {
                            let c: Vec<&In> = ins.iter().filter(|x| !matches!(x, In::T(t, _) if t.trim().is_empty() || t.trim() == "·")).collect();
                            if let [In::Cita { cid, texto }] = c.as_slice() {
                                self.en_nota = true;
                                let r = self.cita(cid, texto, sig);
                                self.en_nota = false;
                                if let Some(r) = r { s.push_str(&r); continue; }
                            }
                        }
                    }
                    let c = self.bloques(b, false);
                    s.push_str(&format!("#footnote[{}]", c.trim()));
                    codigo_fin(&mut s);
                }
                In::Cita { cid, texto } => match self.cita(cid, texto, sig) { Some(r) => s.push_str(&r), None => s.push_str(&self.inl(texto)) },
            }
        }
        s
    }

    /// la cita en Typst; None = se deja el texto que tiene en Word (estilo propio o falta la clave)
    fn cita(&mut self, cid: &str, texto: &[In], sig: Option<char>) -> Option<String> {
        self.o.estilo.as_ref()?;
        let c = self.o.citas.get(cid)?;
        let mut ks = vec![];
        for id in &c.ids {
            match self.o.claves.get(id) { Some(k) => ks.push(k.clone()), None => { self.s.avisos.push(format!("Sin clave para el paper {id} (cita «{}»): queda como texto.", plano(texto))); return None; } }
        }
        if ks.is_empty() { return None; }
        // v40.41: un prefijo dentro del paréntesis («(véase García, 2021)») no cabe en una cita de Typst: el texto de Word y la cita, oculta
        // v40.41: con estilos numéricos, «Autor (año)» y «(año)» son la cita normal, como en Word ([1], (1))
        let numerico = matches!(self.o.estilo.as_deref(), Some("ieee" | "nlm-citation-sequence" | "vancouver" | "iso-690-numeric"));
        let mla = self.o.estilo.as_deref() == Some("mla");
        let forma = if self.nota_estilo || numerico { "p" } else { c.m.as_str() };
        if (0..ks.len()).any(|i| !c.pre_de(i).is_empty()) && !matches!(forma, "n" | "y") {
            let ocultas: String = ks.iter().map(|k| format!("#cite(<{k}>, form: none)")).collect();
            let fin = if sig.map(|c| !c.is_whitespace()).unwrap_or(false) { ";" } else { "" };
            let t = self.inl(texto);
            return Some(if self.en_nota { format!("#footnote[{}]{ocultas}{fin}", t.trim()) } else { format!("{t}{ocultas}{fin}") });
        }
        let loc = |i: usize| { let l = c.locs.get(i).map(|l| loc_lbl(l)).unwrap_or_default(); let s = c.suf_de(i); if s.is_empty() { l } else if l.is_empty() { s } else { format!("{l}, {s}") } };
        let pre = |i: usize| { let p = c.pre_de(i); if p.is_empty() { p } else { format!("{} ", esc(&p)) } };
        let sup = |l: &str| if l.is_empty() { String::new() } else { format!(", supplement: [{}]", esc(l)) };
        let sig_etq = sig.map(es_etq).unwrap_or(false) || sig == Some('[');
        let fin = if sig.map(|c| !c.is_whitespace()).unwrap_or(false) { ";" } else { "" };
        let r = match forma {
            // MLA: «Martín» o «Martín (45)» (la forma «prose» de Typst deja «Martín ()» sin página)
            "n" if mla => ks.iter().enumerate().map(|(i, k)| { let l = loc(i); let l = l.trim_start_matches("pp. ").trim_start_matches("p. "); format!("{}#cite(<{k}>, form: \"author\"){}", pre(i), if l.is_empty() { String::new() } else { format!(" ({})", esc(l)) }) }).collect::<Vec<_>>().join("; ") + fin,
            "n" => ks.iter().enumerate().map(|(i, k)| format!("{}#cite(<{k}>, form: \"prose\"{})", pre(i), sup(&loc(i)))).collect::<Vec<_>>().join("; ") + fin,
            "y" => {
                let ys = ks.iter().enumerate().map(|(i, k)| format!("{}#cite(<{k}>, form: \"year\")", pre(i))).collect::<Vec<_>>().join(", ");
                let l = loc(0);
                format!("({ys}{})", if l.is_empty() { String::new() } else { format!(", {}", esc(&l)) })
            }
            _ => {
                let simple = ks.iter().all(|k| k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'));
                if simple && !sig_etq {
                    ks.iter().enumerate().map(|(i, k)| { let l = loc(i); if l.is_empty() { format!("@{k}") } else { format!("@{k}[{}]", esc(&l)) } }).collect::<Vec<_>>().join(" ")
                } else {
                    ks.iter().enumerate().map(|(i, k)| format!("#cite(<{k}>{})", sup(&loc(i)))).collect::<Vec<_>>().join(" ") + fin
                }
            }
        };
        Some(r)
    }
}

/// ("a", "b",) en Typst
pub fn tupla(v: &[String]) -> String { format!("({})", v.iter().map(|k| format!("\"{}\", ", esc_str(k))).collect::<String>().trim_end().to_string()) }

fn out_last_caption(bl: &[Bl], i: usize) -> bool {
    if i == 0 { return false; }
    if let Bl::P { tipo, ins, .. } = &bl[i - 1] {
        let t = plano(ins).to_lowercase();
        return *tipo == Tipo::Leyenda && (t.starts_with("tabla") || t.starts_with("table"));
    }
    false
}

pub fn plano(ins: &[In]) -> String {
    let mut s = String::new();
    for x in ins { match x { In::T(t, _) => s.push_str(t), In::Enlace(_, c) | In::Cita { texto: c, .. } => s.push_str(&plano(c)), In::Salto => s.push(' '), _ => {} } }
    s.trim().to_string()
}

fn recorta(s: &str) -> (&str, &str, &str) {
    let a = s.len() - s.trim_start().len();
    let z = s.trim_end().len();
    if a >= z { return (s, "", ""); }
    (&s[..a], &s[a..z], &s[z..])
}

/// al principio de un párrafo, «= », «- », «+ », «/ » o «1.» serían títulos o listas en Typst: escapados
fn arranque(t: &str) -> String {
    if t.starts_with(['=', '-', '+', '/']) { return format!("\\{t}"); }
    let n = t.chars().take_while(|c| c.is_ascii_digit()).count();
    if n > 0 && t[n..].starts_with('.') { return format!("{}\\{}", &t[..n], &t[n..]); }
    t.to_string()
}

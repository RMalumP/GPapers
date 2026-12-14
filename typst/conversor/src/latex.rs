//! De la estructura leída a LaTeX (cuerpo del documento; el preámbulo lo pone quien exporta).
//! Citas con biblatex: \parencite, \textcite, \citeyear y, con estilos de notas, \autocite.
use crate::leer::{Bl, Fmt, In, Tipo};
use crate::typst::{loc_lbl, plano, Lista, Opc, Salida};

pub struct E<'a> { o: &'a Opc, s: Salida, nota_estilo: bool, bib_dada: bool, tesis: bool }

/// estilo de GPapers → estilo de biblatex (None: sin equivalente; las citas quedan como en Word)
pub fn estilo_biblatex(gp: &str) -> Option<&'static str> {
    Some(match gp {
        "apa" | "apa2" => "apa",
        "ieee" => "ieee",
        "chicago_af" => "authoryear",
        "chicago_nb" => "verbose-note",
        "mla" => "mla",
        "vancouver" | "vancouver2" => "numeric-comp",
        "une_nf" => "iso-authoryear",
        "une_num" => "iso-numeric",
        _ => return None,
    })
}

/// `tesis`: \chapter para el nivel 1 (clase report); si no, \section (clase article)
pub fn escribir(bl: &[Bl], o: &Opc, tesis: bool) -> Salida {
    let nota_estilo = o.estilo.as_deref().map(|s| s.contains("note") || s.contains("verbose")).unwrap_or(false);
    let mut e = E { o, s: Salida::default(), nota_estilo, bib_dada: false, tesis };
    let cuerpo = e.bloques(bl, true);
    let mut s = e.s;
    s.typ = cuerpo;
    s
}

/// texto normal con los caracteres especiales de LaTeX escapados
pub fn esc(t: &str) -> String {
    let mut s = String::with_capacity(t.len() + 8);
    let v: Vec<char> = t.chars().collect();
    for (i, &c) in v.iter().enumerate() {
        match c {
            '-' if v.get(i + 1) == Some(&'-') => s.push_str("-{}"),
            '\\' => s.push_str("\\textbackslash{}"),
            '&' | '%' | '$' | '#' | '_' | '{' | '}' => { s.push('\\'); s.push(c); }
            '~' => s.push_str("\\textasciitilde{}"),
            '^' => s.push_str("\\textasciicircum{}"),
            '\u{c}' => {}
            '\u{a0}' => s.push('~'),
            _ => s.push(c),
        }
    }
    s
}
fn esc_url(u: &str) -> String { u.replace('\\', "/").replace('%', "\\%").replace('#', "\\#").replace('{', "%7B").replace('}', "%7D") }

/// la página para biblatex: «45», «45--47» (biblatex pone «p.»/«pp.»); otra cosa («cap. 3») tal cual
fn postnote(loc: &str) -> String {
    let l = loc_lbl(loc);
    let n = l.strip_prefix("pp. ").or_else(|| l.strip_prefix("p. "));
    match n { Some(n) => esc(&n.replace('–', "--")), None => esc(&l) }
}

const NIVELES_TESIS: [&str; 6] = ["chapter", "section", "subsection", "subsubsection", "paragraph", "subparagraph"];
const NIVELES_ART: [&str; 6] = ["section", "subsection", "subsubsection", "paragraph", "subparagraph", "subparagraph"];

impl<'a> E<'a> {
    fn bloques(&mut self, bl: &[Bl], raiz: bool) -> String {
        let mut out: Vec<String> = vec![];
        let mut pila: Vec<bool> = vec![];   // listas abiertas: numerada o no
        let cerrar = |pila: &mut Vec<bool>, hasta: usize, out: &mut Vec<String>| {
            while pila.len() > hasta { let n = pila.pop().unwrap(); out.push(format!("{}\\end{{{}}}", "  ".repeat(pila.len()), if n { "enumerate" } else { "itemize" })); }
        };
        let mut i = 0;
        while i < bl.len() {
            let b = &bl[i];
            let mut t = String::new();
            let mut item: Option<(u8, bool)> = None;
            match b {
                Bl::P { tipo, lista: l, centro, ins } => {
                    let solo_img = !ins.is_empty() && ins.iter().all(|x| matches!(x, In::Imagen { .. }) || matches!(x, In::T(s, _) if s.trim().is_empty()));
                    let sig_ley = matches!(bl.get(i + 1), Some(Bl::P { tipo: Tipo::Leyenda, .. }));
                    if solo_img && l.is_none() && !matches!(tipo, Tipo::Titulo(_)) {
                        let img = ins.iter().find_map(|x| if let In::Imagen { parte, ancho_cm } = x { Some(self.imagen(parte, *ancho_cm)) } else { None }).unwrap_or_default();
                        let ley = if sig_ley { let Bl::P { ins: li, .. } = &bl[i + 1] else { unreachable!() }; i += 1; format!("\n  \\caption{{{}}}", self.leyenda(li)) } else { String::new() };
                        t = format!("\\begin{{figure}}[htbp]\n  \\centering\n  {img}{ley}\n\\end{{figure}}");
                    } else {
                        let txt = self.inl(ins).trim().to_string();
                        match tipo {
                            Tipo::TituloDoc if raiz => { if self.s.titulo.is_empty() { self.s.titulo = txt.clone(); } }
                            Tipo::Subtitulo if raiz => { if self.s.subtitulo.is_empty() { self.s.subtitulo = txt.clone(); } }
                            _ if txt.is_empty() => {}
                            Tipo::Titulo(n) => {
                                let niv = if self.tesis { &NIVELES_TESIS } else { &NIVELES_ART };
                                let cmd = niv[(*n as usize).clamp(1, 6) - 1];
                                t = format!("\\{cmd}{{{}}}", txt.replace("\\\\\n", " ").replace('\n', " "));
                            }
                            Tipo::Cita => t = format!("\\begin{{quote}}\n{txt}\n\\end{{quote}}"),
                            _ => {
                                if let Some((lv, num)) = l { item = Some((*lv, *num)); t = txt; }
                                else if let Some(c) = centro { let env = if *c == "right" { "flushright" } else { "center" }; t = format!("\\begin{{{env}}}\n{txt}\n\\end{{{env}}}"); }
                                else { t = txt; }
                            }
                        }
                    }
                }
                Bl::Tabla { filas, cabecera } => {
                    let tabla = self.tabla(filas, *cabecera);
                    let ley = if leyenda_tabla_antes(bl, i) {
                        let Bl::P { ins: li, .. } = &bl[i - 1] else { unreachable!() };
                        out.pop();   // la leyenda ya escrita como párrafo: va dentro de la tabla
                        format!("  \\caption{{{}}}\n", self.leyenda(li))
                    } else { String::new() };
                    t = format!("\\begin{{table}}[htbp]\n  \\centering\n{ley}{tabla}\n\\end{{table}}");
                }
                Bl::Bib(tag, f) => t = self.bib(tag, f),
                Bl::Indice => t = "\\tableofcontents".into(),
                Bl::SaltoPag => t = "\\clearpage".into(),
            }
            if t.is_empty() { i += 1; continue; }
            match item {
                Some((lv, num)) => {
                    let lv = lv as usize;
                    cerrar(&mut pila, lv + 1, &mut out);
                    if pila.len() == lv + 1 && pila[lv] != num { cerrar(&mut pila, lv, &mut out); }
                    while pila.len() < lv + 1 { out.push(format!("{}\\begin{{{}}}", "  ".repeat(pila.len()), if num { "enumerate" } else { "itemize" })); pila.push(num); }
                    out.push(format!("{}\\item {t}", "  ".repeat(pila.len())));
                }
                None => { cerrar(&mut pila, 0, &mut out); out.push(t); }
            }
            i += 1;
        }
        cerrar(&mut pila, 0, &mut out);
        let mut s = String::new();
        for (k, x) in out.iter().enumerate() {
            if k > 0 { let pegado = x.trim_start().starts_with("\\item") || x.trim_start().starts_with("\\end{itemize}") || x.trim_start().starts_with("\\end{enumerate}") || x.trim_start().starts_with("\\begin{itemize}") || x.trim_start().starts_with("\\begin{enumerate}"); s.push_str(if pegado { "\n" } else { "\n\n" }); }
            s.push_str(x);
        }
        if raiz && !self.bib_dada && self.o.estilo.is_some() && s.contains("cite") {
            s.push_str("\n\n");
            s.push_str(&self.bib("gp:bib", &[]));
        }
        s
    }

    fn leyenda(&mut self, ins: &[In]) -> String {
        let t = self.inl(ins).trim().to_string();
        let low = t.to_lowercase();
        for k in ["figura", "figure", "fig.", "ilustración", "tabla", "table", "gráfico"] {
            if low.starts_with(k) {
                let r = t[k.len()..].trim_start();
                let r2 = r.trim_start_matches(|c: char| c.is_ascii_digit() || c == '.' || c == ' ');
                if r2.len() < r.len() { return r2.trim_start_matches(|c: char| matches!(c, ':' | '.' | '-' | '–' | '—' | ' ')).to_string(); }
            }
        }
        t
    }

    fn imagen(&mut self, parte: &str, cm: f64) -> String {
        let nombre = parte.rsplit('/').next().unwrap_or(parte).to_string();
        if !self.s.imagenes.iter().any(|(p, _)| p == parte) { self.s.imagenes.push((parte.to_string(), format!("imagenes/{nombre}"))); }
        let ancho = if cm > 0.0 { format!("width={cm}cm,") } else { String::new() };
        format!("\\includegraphics[{ancho}max width=\\linewidth]{{imagenes/{nombre}}}")
    }

    fn tabla(&mut self, filas: &[Vec<(usize, Vec<Bl>)>], cab: bool) -> String {
        let cols = filas.iter().map(|f| f.iter().map(|c| c.0).sum::<usize>()).max().unwrap_or(1).max(1);
        let mut s = format!("  \\begin{{tabularx}}{{\\linewidth}}{{*{{{cols}}}{{X}}}}\n  \\toprule\n");
        for (i, f) in filas.iter().enumerate() {
            let celdas: Vec<String> = f.iter().map(|(span, b)| {
                let c = self.bloques(b, false).replace("\n\n", " \\newline ");
                if *span > 1 { format!("\\multicolumn{{{span}}}{{X}}{{{c}}}") } else { c }
            }).collect();
            s.push_str(&format!("  {} \\\\\n", celdas.join(" & ")));
            if i == 0 && cab { s.push_str("  \\midrule\n"); }
        }
        s.push_str("  \\bottomrule\n  \\end{tabularx}");
        s
    }

    fn bib(&mut self, tag: &str, f: &[Bl]) -> String {
        self.bib_dada = true;
        let grupo: Vec<Lista> = self.o.grupo(tag).into_iter().cloned().collect();
        if !grupo.is_empty() { return self.bib_listas(&grupo, f); }
        let titulo = match f.first() { Some(Bl::P { ins, .. }) => { let t = plano(ins); if !t.is_empty() && t.chars().count() < 40 { Some(t) } else { None } } _ => None };
        match &self.o.estilo {
            Some(_) => {
                let mut pre = String::new();
                for id in &self.o.sin_cita { if let Some(k) = self.o.claves.get(id) { pre.push_str(&format!("\\nocite{{{k}}}\n")); } }
                let tt = titulo.map(|t| format!("[title={{{}}}]", esc(&t))).unwrap_or_default();
                format!("{pre}\\printbibliography{tt}")
            }
            None => self.bib_texto(f, &[], titulo.is_some()),
        }
    }

    /// texto fijo: el título (y los de los apartados) como títulos sin número y cada obra con sangría francesa
    fn bib_texto(&mut self, f: &[Bl], subs: &[String], primero_titulo: bool) -> String {
        let cmd = if self.tesis { "chapter" } else { "section" };
        let sub = if self.tesis { "section" } else { "subsection" };
        let mut s = String::new();
        let mut dentro = false;
        for (i, b) in f.iter().enumerate() {
            let Bl::P { ins, .. } = b else { continue };
            let p = plano(ins);
            let nivel = if i == 0 && primero_titulo { 1 } else if !p.is_empty() && subs.iter().any(|h| *h == p) { 2 } else { 0 };
            if nivel > 0 {
                if dentro { s.push_str("\\endgroup\n\n"); dentro = false; }
                s.push_str(&format!("\\{}*{{{}}}\n\n", if nivel == 1 { cmd } else { sub }, esc(&p)));
                continue;
            }
            let t = self.inl(ins).trim().to_string();
            if t.is_empty() { continue; }
            if !dentro { s.push_str("\\begingroup\n\\setlength{\\parindent}{-1.27cm}\\setlength{\\leftskip}{1.27cm}\n"); dentro = true; }
            s.push_str(&t);
            s.push_str("\n\n");
        }
        if dentro { s.push_str("\\endgroup"); }
        s.trim_end().to_string()
    }

    /// v40.41: una bibliografía de Word con sus apartados: una categoría de biblatex por lista (\printbibliography[category=…]).
    /// Con orden, números o raya propios, el texto de Word.
    fn bib_listas(&mut self, grupo: &[Lista], f: &[Bl]) -> String {
        let top = &grupo[0];
        let subs: Vec<String> = grupo[1..].iter().map(|l| l.h.clone()).filter(|h| !h.is_empty()).collect();
        let primero_titulo = !top.h.is_empty() && matches!(f.first(), Some(Bl::P { ins, .. }) if plano(ins) == top.h);
        if self.o.estilo.is_none() || grupo.iter().any(|l| l.fx != 0) {
            let mut todas = vec![];
            for l in grupo { for k in self.o.claves_de(&l.ids) { if !todas.contains(&k) { todas.push(k); } } }
            let txt = self.bib_texto(f, &subs, primero_titulo);
            return if self.o.estilo.is_some() && !todas.is_empty() { format!("\\nocite{{{}}}\n{txt}", todas.join(",")) } else { txt };
        }
        let mut s = String::new();
        for (i, l) in grupo.iter().enumerate() {
            let ks = self.o.claves_de(&l.ids);
            if ks.is_empty() {
                if i == 0 && !l.h.is_empty() { s.push_str(&format!("\\{}*{{{}}}\n\n", if self.tesis { "chapter" } else { "section" }, esc(&l.h))); }
                continue;
            }
            let c = format!("gpb{}", self.s.pre.matches("DeclareBibliographyCategory").count() + 1);
            self.s.pre.push_str(&format!("\\DeclareBibliographyCategory{{{c}}}\n\\addtocategory{{{c}}}{{{}}}\n", ks.join(",")));
            let h = if l.h.is_empty() { "heading=none".to_string() } else if i == 0 { format!("title={{{}}}", esc(&l.h)) } else { format!("heading=subbibliography, title={{{}}}", esc(&l.h)) };
            s.push_str(&format!("\\nocite{{{}}}\n\\printbibliography[category={c}, {h}]\n\n", ks.join(",")));
        }
        s.trim_end().to_string()
    }

    fn inl(&mut self, ins: &[In]) -> String {
        let mut v: Vec<In> = vec![];
        for x in ins {
            if let (In::T(t, f), Some(In::T(t0, f0))) = (x, v.last_mut()) { if f == f0 { t0.push_str(t); continue; } }
            v.push(x.clone());
        }
        let mut s = String::new();
        for x in &v {
            match x {
                In::T(t, f) => {
                    let e = esc(t);
                    if *f == Fmt::default() { s.push_str(&e); continue; }
                    let a = e.len() - e.trim_start().len();
                    let z = e.trim_end().len();
                    if a >= z { s.push_str(&e); continue; }
                    let mut w = e[a..z].to_string();
                    if f.b { w = format!("\\textbf{{{w}}}"); }
                    if f.i { w = format!("\\emph{{{w}}}"); }
                    if f.u { w = format!("\\underline{{{w}}}"); }
                    if f.sup { w = format!("\\textsuperscript{{{w}}}"); }
                    if f.sub { w = format!("\\textsubscript{{{w}}}"); }
                    s.push_str(&e[..a]); s.push_str(&w); s.push_str(&e[z..]);
                }
                In::Salto => s.push_str("\\newline\n"),
                In::Enlace(u, c) => { let c = self.inl(c); s.push_str(&format!("\\href{{{}}}{{{}}}", esc_url(u), c)); }
                In::Imagen { parte, ancho_cm } => { let i = self.imagen(parte, *ancho_cm); s.push_str(&format!("\\raisebox{{-.3\\height}}{{{i}}}")); }
                In::Nota(b) => {
                    if self.nota_estilo {
                        if let [Bl::P { ins, .. }] = b.as_slice() {
                            let c: Vec<&In> = ins.iter().filter(|x| !matches!(x, In::T(t, _) if t.trim().is_empty() || t.trim() == "·")).collect();
                            if let [In::Cita { cid, texto }] = c.as_slice() {
                                if let Some(r) = self.cita(cid, texto) { s.push_str(&r); continue; }
                            }
                        }
                    }
                    let c = self.bloques(b, false);
                    s.push_str(&format!("\\footnote{{{}}}", c.trim()));
                }
                In::Cita { cid, texto } => match self.cita(cid, texto) { Some(r) => s.push_str(&r), None => { let t = self.inl(texto); s.push_str(&t) } },
            }
        }
        s
    }

    /// la cita con biblatex; None = se deja el texto de Word (estilo propio o falta la clave)
    fn cita(&mut self, cid: &str, texto: &[In]) -> Option<String> {
        self.o.estilo.as_ref()?;
        let c = self.o.citas.get(cid)?;
        let mut ks = vec![];
        for id in &c.ids {
            match self.o.claves.get(id) { Some(k) => ks.push(k.clone()), None => { self.s.avisos.push(format!("Sin clave para el paper {id} (cita «{}»): queda como texto.", plano(texto))); return None; } }
        }
        if ks.is_empty() { return None; }
        // v40.41: el sufijo, detrás de la página (postnote); el prefijo, prenote: \parencite[véase][45, cursiva añadida]{k}
        let loc = |i: usize| { let l = c.locs.get(i).map(|l| postnote(l)).unwrap_or_default(); let s = esc(&c.suf_de(i)); if s.is_empty() { l } else if l.is_empty() { s } else { format!("{l}, {s}") } };
        let pre = |i: usize| esc(&c.pre_de(i));
        let hay_pre = (0..ks.len()).any(|i| !pre(i).is_empty());
        let hay_loc = hay_pre || (0..ks.len()).any(|i| !loc(i).is_empty());
        let opt = |i: usize| { let (p, l) = (pre(i), loc(i)); if !p.is_empty() { format!("[{p}][{l}]") } else if l.is_empty() { String::new() } else { format!("[{l}]") } };
        // varias claves con páginas distintas: \parencites[45]{a}[12]{b}
        let cmd = |base: &str| -> String {
            if ks.len() == 1 || !hay_loc {
                format!("\\{base}{}{{{}}}", opt(ks.len() - 1), ks.join(","))
            } else {
                let partes: String = ks.iter().enumerate().map(|(i, k)| format!("{}{{{k}}}", opt(i))).collect();
                format!("\\{base}s{partes}")
            }
        };
        let numerico = matches!(self.o.estilo.as_deref(), Some("ieee" | "numeric-comp" | "iso-numeric"));   // v40.41: «(año)» en numéricos = cita normal, como en Word
        Some(match c.m.as_str() {
            "n" if !self.nota_estilo => cmd("textcite"),
            "y" if !self.nota_estilo && !numerico => {
                let ys = ks.iter().map(|k| format!("\\citeyear{{{k}}}")).collect::<Vec<_>>().join(", ");
                let l = c.locs.first().map(|l| loc_lbl(l)).unwrap_or_default();
                format!("({ys}{})", if l.is_empty() { String::new() } else { format!(", {}", esc(&l)) })
            }
            _ if self.nota_estilo => cmd("autocite"),
            _ => cmd("parencite"),
        })
    }
}

fn leyenda_tabla_antes(bl: &[Bl], i: usize) -> bool {
    if i == 0 { return false; }
    if let Bl::P { tipo, ins, .. } = &bl[i - 1] {
        let t = plano(ins).to_lowercase();
        return *tipo == Tipo::Leyenda && (t.starts_with("tabla") || t.starts_with("table"));
    }
    false
}

/// el documento LaTeX completo: preámbulo (clase, idioma, biblatex con su estilo, paquetes) + cuerpo
pub fn documento(cuerpo: &str, s: &Salida, autor: &str, estilo: Option<&str>, tesis: bool, en: bool, bib: &str) -> String {
    let clase = if tesis { "report" } else { "article" };
    let idioma = if en { "english" } else { "spanish,es-noshorthands,es-tabla" };
    let mut p = format!("% Exportado de Word con GPapers. Compila con pdfLaTeX + Biber (Overleaf lo hace solo).\n\\documentclass[12pt,a4paper]{{{clase}}}\n\\usepackage[utf8]{{inputenc}}\n\\usepackage[T1]{{fontenc}}\n\\usepackage{{lmodern}}\n\\usepackage[{idioma}]{{babel}}\n\\usepackage{{csquotes}}\n\\usepackage[margin=2.5cm]{{geometry}}\n\\usepackage{{graphicx}}\n\\usepackage[export]{{adjustbox}}\n\\usepackage{{booktabs,tabularx}}\n");
    if let Some(st) = estilo {
        p.push_str(&format!("\\usepackage[style={st},backend=biber]{{biblatex}}\n\\addbibresource{{{bib}}}\n{}", s.pre));
    }
    p.push_str("\\usepackage[hidelinks]{hyperref}\n\n");
    if !s.titulo.is_empty() {
        let sub = if s.subtitulo.is_empty() { String::new() } else { format!("\\\\[1ex]\\large {}", s.subtitulo) };
        p.push_str(&format!("\\title{{{}{sub}}}\n\\author{{{}}}\n\\date{{}}\n\n", s.titulo, esc(autor)));
    }
    p.push_str("\\begin{document}\n\n");
    if !s.titulo.is_empty() { p.push_str("\\maketitle\n\n"); }
    p.push_str(cuerpo);
    p.push_str("\n\n\\end{document}\n");
    p
}

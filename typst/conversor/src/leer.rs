//! Del OOXML de Word a una estructura propia: títulos, párrafos, formato, listas, tablas, notas al pie, imágenes,
//! enlaces y las citas de GPapers (controles de contenido con la etiqueta «gp:<id>»; la bibliografía, «gp:bib»).
use crate::paquete::Partes;
use crate::xml::{leer as xml, El, Nodo};
use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq)]
pub enum Tipo { Normal, Titulo(u8), TituloDoc, Subtitulo, Leyenda, Cita }

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Fmt { pub b: bool, pub i: bool, pub u: bool, pub sup: bool, pub sub: bool }

#[derive(Debug, Clone)]
pub enum In {
    T(String, Fmt),
    Salto,
    Nota(Vec<Bl>),
    Enlace(String, Vec<In>),
    Imagen { parte: String, ancho_cm: f64 },
    Cita { cid: String, texto: Vec<In> },
}

#[derive(Debug, Clone)]
pub enum Bl {
    P { tipo: Tipo, lista: Option<(u8, bool)>, centro: Option<&'static str>, ins: Vec<In> },
    Tabla { filas: Vec<Vec<(usize, Vec<Bl>)>>, cabecera: bool },
    /// una bibliografía de GPapers: su etiqueta («gp:bib» o «gp:bib:<id>», v40.41) y lo que hay dentro en Word
    Bib(String, Vec<Bl>),
    Indice,
    SaltoPag,
}

#[derive(Debug, Default)]
pub struct Doc {
    pub bloques: Vec<Bl>,
    /// ajustes del complemento guardados en el .docx (webextension): gpc, gpk, gpn, gp_style…
    pub ajustes: HashMap<String, serde_json::Value>,
    /// autor de las propiedades del documento (docProps/core.xml)
    pub autor: String,
}

struct Estilo { nombre: String, base: Option<String>, nivel: Option<u8>, num: Option<(String, u8)> }

struct L<'a> {
    partes: &'a Partes,
    estilos: HashMap<String, Estilo>,
    listas: HashMap<String, String>,        // numId → abstractNumId
    formatos: HashMap<(String, u8), bool>,  // (abstractNumId, nivel) → numerada
    rels: HashMap<String, (String, bool)>,  // rId → (destino, externo)
    notas: HashMap<String, El>,
    campos: Vec<(String, bool)>,            // campos abiertos: (instrucción, ya en el resultado)
    indice_dado: bool,
}

fn txt(p: &Partes, n: &str) -> Option<String> { p.get(n).map(|b| String::from_utf8_lossy(b).to_string()) }

pub fn leer(p: &Partes) -> Result<Doc, String> {
    let doc = xml(&txt(p, "word/document.xml").ok_or("falta word/document.xml")?)?;
    let mut l = L { partes: p, estilos: HashMap::new(), listas: HashMap::new(), formatos: HashMap::new(), rels: HashMap::new(), notas: HashMap::new(), campos: vec![], indice_dado: false };
    if let Some(s) = txt(p, "word/styles.xml") {
        let s = xml(&s)?;
        if let Some(r) = s.hijo("styles") {
            for e in r.hijos("style") {
                let id = e.a("styleId").unwrap_or("").to_string();
                let nivel = e.hijo("pPr").and_then(|p| p.val("outlineLvl")).and_then(|v| v.parse::<u8>().ok()).map(|v| v + 1);
                let num = e.hijo("pPr").and_then(|p| p.hijo("numPr")).and_then(|n| Some((n.val("numId")?.to_string(), n.val("ilvl").and_then(|v| v.parse().ok()).unwrap_or(0))));
                l.estilos.insert(id, Estilo { nombre: e.val("name").unwrap_or("").to_lowercase(), base: e.val("basedOn").map(String::from), nivel, num });
            }
        }
    }
    if let Some(s) = txt(p, "word/numbering.xml") {
        let s = xml(&s)?;
        if let Some(r) = s.hijo("numbering") {
            for a in r.hijos("abstractNum") {
                let id = a.a("abstractNumId").unwrap_or("").to_string();
                for lv in a.hijos("lvl") {
                    let n = lv.a("ilvl").and_then(|v| v.parse().ok()).unwrap_or(0);
                    let f = lv.val("numFmt").unwrap_or("bullet");
                    l.formatos.insert((id.clone(), n), !matches!(f, "bullet" | "none"));
                }
            }
            for n in r.hijos("num") { l.listas.insert(n.a("numId").unwrap_or("").into(), n.val("abstractNumId").unwrap_or("").into()); }
        }
    }
    if let Some(s) = txt(p, "word/_rels/document.xml.rels") {
        let s = xml(&s)?;
        if let Some(r) = s.hijo("Relationships") {
            for e in r.hijos("Relationship") {
                let t = e.a("Target").unwrap_or("").to_string();
                let ext = e.a("TargetMode") == Some("External");
                let t = if ext { t } else if let Some(x) = t.strip_prefix('/') { x.to_string() } else { format!("word/{t}") };
                l.rels.insert(e.a("Id").unwrap_or("").into(), (t, ext));
            }
        }
    }
    if let Some(s) = txt(p, "word/footnotes.xml") {
        let s = xml(&s)?;
        if let Some(r) = s.hijo("footnotes") {
            for f in r.hijos("footnote") { if f.a("type").is_none() { l.notas.insert(f.a("id").unwrap_or("").into(), f.clone()); } }
        }
    }
    let mut d = Doc::default();
    for (n, _) in p.iter().filter(|(n, _)| n.starts_with("word/webextensions/webextension") && n.ends_with(".xml")) {
        if let Some(s) = txt(p, n) {
            if let Ok(x) = xml(&s) {
                if let Some(ps) = x.busca("properties") {
                    for pr in ps.hijos("property") {
                        if let (Some(k), Some(v)) = (pr.a("name"), pr.a("value")) {
                            if let Ok(j) = serde_json::from_str::<serde_json::Value>(v) { d.ajustes.insert(k.into(), j); }
                        }
                    }
                }
            }
        }
    }
    if let Some(c) = txt(p, "docProps/core.xml").and_then(|s| xml(&s).ok()) { if let Some(a) = c.busca("creator") { d.autor = a.texto().trim().to_string(); } }
    let body = doc.busca("body").ok_or("documento sin cuerpo")?;
    d.bloques = l.bloques(body);
    Ok(d)
}

impl<'a> L<'a> {
    fn tipo(&self, id: &str) -> Tipo {
        let mut id = id.to_string();
        for _ in 0..8 {
            let Some(e) = self.estilos.get(&id) else { break };
            let n = e.nombre.as_str();
            if let Some(x) = n.strip_prefix("heading ") { if let Ok(v) = x.trim().parse::<u8>() { return Tipo::Titulo(v.clamp(1, 6)); } }
            match n { "title" => return Tipo::TituloDoc, "subtitle" => return Tipo::Subtitulo, "caption" => return Tipo::Leyenda, "quote" | "intense quote" => return Tipo::Cita, _ => {} }
            if let Some(v) = e.nivel { if v <= 6 { return Tipo::Titulo(v); } }
            match &e.base { Some(b) => id = b.clone(), None => break }
        }
        Tipo::Normal
    }

    fn num_estilo(&self, id: &str) -> Option<(String, u8)> {
        let mut id = id.to_string();
        for _ in 0..8 { let e = self.estilos.get(&id)?; if let Some(n) = &e.num { return Some(n.clone()); } id = e.base.clone()?; }
        None
    }

    fn bloques(&mut self, c: &El) -> Vec<Bl> {
        let mut out = vec![];
        for e in c.els() {
            match e.name.as_str() {
                "p" => self.parrafo(e, &mut out),
                "tbl" => out.push(self.tabla(e)),
                "sdt" => {
                    let pr = e.hijo("sdtPr");
                    let tag = pr.and_then(|p| p.val("tag")).unwrap_or("");
                    let contenido = e.hijo("sdtContent");
                    if tag == "gp:bib" || tag.starts_with("gp:bib:") { out.push(Bl::Bib(tag.to_string(), contenido.map(|c| self.bloques(c)).unwrap_or_default())); }
                    else if pr.and_then(|p| p.busca("docPartGallery")).and_then(|g| g.a("val")).map(|v| v.contains("Contents")).unwrap_or(false) {
                        if !self.indice_dado { self.indice_dado = true; out.push(Bl::Indice); }
                    } else if let Some(c) = contenido { out.extend(self.bloques(c)); }
                }
                "customXml" | "ins" | "smartTag" => out.extend(self.bloques(e)),
                _ => {}
            }
        }
        out
    }

    fn tabla(&mut self, t: &El) -> Bl {
        let mut filas = vec![];
        let mut cabecera = false;
        for (i, tr) in t.hijos("tr").enumerate() {
            if i == 0 && tr.hijo("trPr").map(|p| p.on("tblHeader")).unwrap_or(false) { cabecera = true; }
            let mut fila = vec![];
            for tc in tr.hijos("tc") {
                let span = tc.hijo("tcPr").and_then(|p| p.val("gridSpan")).and_then(|v| v.parse().ok()).unwrap_or(1);
                fila.push((span, self.bloques(tc)));
            }
            filas.push(fila);
        }
        Bl::Tabla { filas, cabecera }
    }

    fn parrafo(&mut self, p: &El, out: &mut Vec<Bl>) {
        let pr = p.hijo("pPr");
        let mut tipo = pr.and_then(|x| x.val("pStyle")).map(|s| self.tipo(s)).unwrap_or(Tipo::Normal);
        if tipo == Tipo::Normal { if let Some(v) = pr.and_then(|x| x.val("outlineLvl")).and_then(|v| v.parse::<u8>().ok()) { if v < 6 { tipo = Tipo::Titulo(v + 1); } } }
        // la lista: la del párrafo o, si no tiene, la de su estilo (Viñeta, Lista numerada…)
        let num = pr.and_then(|x| x.hijo("numPr")).map(|n| (n.val("numId").map(String::from), n.val("ilvl").and_then(|v| v.parse::<u8>().ok())));
        let de_estilo = pr.and_then(|x| x.val("pStyle")).and_then(|s| self.num_estilo(s));
        let (id, lv) = match (num, de_estilo) {
            (Some((Some(i), l)), e) => (Some(i), l.or(e.map(|x| x.1)).unwrap_or(0)),
            (Some((None, l)), Some(e)) => (Some(e.0), l.unwrap_or(e.1)),
            (None, Some(e)) => (Some(e.0), e.1),
            _ => (None, 0),
        };
        let lista = id.filter(|i| i != "0").and_then(|i| { let abs = self.listas.get(&i)?; Some((lv, *self.formatos.get(&(abs.clone(), lv)).unwrap_or(&false))) });
        let lista = if matches!(tipo, Tipo::Titulo(_)) { None } else { lista };
        let centro = match pr.and_then(|x| x.val("jc")) { Some("center") => Some("center"), Some("right") | Some("end") => Some("right"), _ => None };
        let sangria = pr.and_then(|x| x.hijo("ind")).and_then(|i| i.a("left").or(i.a("start"))).and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
        if tipo == Tipo::Normal && lista.is_none() && sangria >= 567 && centro.is_none() { tipo = Tipo::Cita; }
        let mut ins = vec![];
        let mut extra = vec![];
        self.inlines(p, &mut ins, &Fmt::default(), &mut extra);
        if self.oculto() && ins.iter().all(|x| matches!(x, In::T(..) | In::Salto)) && extra.is_empty() { return; }
        let antes = ins.iter().position(|x| matches!(x, In::T(t, _) if t == "\u{c}"));
        if let Some(i) = antes {   // salto de página dentro del párrafo
            let resto = ins.split_off(i + 1); ins.pop();
            if !ins.is_empty() { out.push(Bl::P { tipo: tipo.clone(), lista, centro, ins }); }
            out.push(Bl::SaltoPag);
            if !resto.is_empty() { out.push(Bl::P { tipo, lista, centro, ins: resto }); }
        } else { out.push(Bl::P { tipo, lista, centro, ins }); }
        out.extend(extra);
    }

    /// dentro del resultado de un campo de índice (TOC): no se copia, sale #outline()
    fn oculto(&self) -> bool { self.campos.iter().any(|(i, r)| *r && i.trim_start().starts_with("TOC")) || self.campos.iter().any(|(_, r)| !*r) }

    fn inlines(&mut self, c: &El, out: &mut Vec<In>, f: &Fmt, extra: &mut Vec<Bl>) {
        for e in c.els() {
            match e.name.as_str() {
                "r" => self.run(e, out, f, extra),
                "hyperlink" => {
                    let mut dentro = vec![];
                    self.inlines(e, &mut dentro, f, extra);
                    match e.a("id").and_then(|r| self.rels.get(r)).filter(|(_, x)| *x) {
                        Some((u, _)) => out.push(In::Enlace(u.clone(), dentro)),
                        None => out.extend(dentro),
                    }
                }
                "sdt" => {
                    let tag = e.hijo("sdtPr").and_then(|p| p.val("tag")).unwrap_or("").to_string();
                    let mut dentro = vec![];
                    if let Some(c) = e.hijo("sdtContent") { self.inlines(c, &mut dentro, f, extra); }
                    if let Some(cid) = tag.strip_prefix("gp:").filter(|c| *c != "bib" && !c.starts_with("bib:")) { out.push(In::Cita { cid: cid.to_string(), texto: dentro }); }
                    else { out.extend(dentro); }
                }
                "fldSimple" => {
                    let i = e.a("instr").unwrap_or("").trim().to_string();
                    if i.starts_with("TOC") { if !self.indice_dado { self.indice_dado = true; extra.push(Bl::Indice); } }
                    else { self.inlines(e, out, f, extra); }
                }
                "ins" | "smartTag" | "customXml" | "dir" | "bdo" => self.inlines(e, out, f, extra),
                _ => {}
            }
        }
    }

    fn run(&mut self, r: &El, out: &mut Vec<In>, base: &Fmt, extra: &mut Vec<Bl>) {
        let mut f = base.clone();
        if let Some(p) = r.hijo("rPr") {
            f.b |= p.on("b"); f.i |= p.on("i"); f.u |= p.hijo("u").map(|u| u.a("val") != Some("none")).unwrap_or(false);
            match p.val("vertAlign") { Some("superscript") => f.sup = true, Some("subscript") => f.sub = true, _ => {} }
            if p.on("vanish") { return; }
        }
        for k in &r.kids {
            let Nodo::E(e) = k else { continue };
            match e.name.as_str() {
                "fldChar" => match e.a("fldCharType") {
                    Some("begin") => self.campos.push((String::new(), false)),
                    Some("separate") => {
                        if let Some(c) = self.campos.last_mut() { c.1 = true;
                            if c.0.trim_start().starts_with("TOC") && !self.indice_dado { self.indice_dado = true; extra.push(Bl::Indice); } }
                    }
                    Some("end") => { self.campos.pop(); }
                    _ => {}
                },
                "instrText" => { if let Some(c) = self.campos.last_mut() { if !c.1 { c.0.push_str(&e.texto()); } } }
                _ if self.oculto() => {}
                "t" => out.push(In::T(e.texto(), f.clone())),
                "tab" | "ptab" => out.push(In::T(" ".into(), f.clone())),
                "noBreakHyphen" => out.push(In::T("\u{2011}".into(), f.clone())),
                "softHyphen" => {}
                "br" | "cr" => if e.a("type") == Some("page") { out.push(In::T("\u{c}".into(), f.clone())) } else { out.push(In::Salto) },
                "footnoteReference" => {
                    if let Some(n) = e.a("id").and_then(|i| self.notas.get(i)).cloned() {
                        let guardado = std::mem::take(&mut self.campos);
                        let b = self.bloques(&n);
                        self.campos = guardado;
                        out.push(In::Nota(b));
                    }
                }
                "drawing" | "pict" => {
                    if let Some(id) = e.busca("blip").and_then(|b| b.a("embed")).or_else(|| e.busca("imagedata").and_then(|b| b.a("id"))) {
                        if let Some((parte, false)) = self.rels.get(id).cloned() {
                            let cx = e.busca("extent").and_then(|x| x.a("cx")).and_then(|v| v.parse::<f64>().ok()).unwrap_or(0.0);
                            if self.partes.contains_key(&parte) { out.push(In::Imagen { parte, ancho_cm: (cx / 360000.0 * 100.0).round() / 100.0 }); }
                        }
                    }
                }
                _ => {}
            }
        }
    }
}

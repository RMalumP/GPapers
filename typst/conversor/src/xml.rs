//! Un árbol XML mínimo (nombres sin prefijo: «w:p» → «p»), suficiente para recorrer el OOXML de Word.
use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;

#[derive(Debug, Default, Clone)]
pub struct El {
    pub name: String,
    pub attrs: Vec<(String, String)>,
    pub kids: Vec<Nodo>,
}

#[derive(Debug, Clone)]
pub enum Nodo { E(El), T(String) }

fn local(q: &[u8]) -> String {
    let s = String::from_utf8_lossy(q);
    match s.rfind(':') { Some(i) => s[i + 1..].to_string(), None => s.to_string() }
}

fn el(e: &BytesStart) -> El {
    let mut a = Vec::new();
    for x in e.attributes().flatten() {
        let v = x.unescape_value().map(|c| c.to_string()).unwrap_or_else(|_| String::from_utf8_lossy(&x.value).to_string());
        a.push((local(x.key.as_ref()), v));
    }
    El { name: local(e.name().as_ref()), attrs: a, kids: Vec::new() }
}

pub fn leer(s: &str) -> Result<El, String> {
    let mut r = Reader::from_str(s);
    r.config_mut().trim_text(false);
    let mut pila: Vec<El> = vec![El { name: "#doc".into(), ..Default::default() }];
    loop {
        match r.read_event() {
            Ok(Event::Start(e)) => pila.push(el(&e)),
            Ok(Event::Empty(e)) => { let x = el(&e); pila.last_mut().unwrap().kids.push(Nodo::E(x)); }
            Ok(Event::End(_)) => {
                if pila.len() > 1 { let x = pila.pop().unwrap(); pila.last_mut().unwrap().kids.push(Nodo::E(x)); }
            }
            Ok(Event::Text(t)) => {
                let v = t.unescape().map(|c| c.to_string()).unwrap_or_else(|_| String::from_utf8_lossy(&t).to_string());
                if !v.is_empty() { pila.last_mut().unwrap().kids.push(Nodo::T(v)); }
            }
            Ok(Event::CData(t)) => { pila.last_mut().unwrap().kids.push(Nodo::T(String::from_utf8_lossy(&t).to_string())); }
            Ok(Event::Eof) => break,
            Ok(_) => {}
            Err(e) => return Err(format!("XML: {e}")),
        }
    }
    while pila.len() > 1 { let x = pila.pop().unwrap(); pila.last_mut().unwrap().kids.push(Nodo::E(x)); }
    Ok(pila.pop().unwrap())
}

impl El {
    pub fn a(&self, k: &str) -> Option<&str> { self.attrs.iter().find(|(n, _)| n == k).map(|(_, v)| v.as_str()) }
    pub fn els(&self) -> impl Iterator<Item = &El> { self.kids.iter().filter_map(|n| if let Nodo::E(e) = n { Some(e) } else { None }) }
    pub fn hijo(&self, n: &str) -> Option<&El> { self.els().find(|e| e.name == n) }
    pub fn hijos<'a>(&'a self, n: &'a str) -> impl Iterator<Item = &'a El> + 'a { self.els().filter(move |e| e.name == n) }
    /// el primer descendiente con ese nombre (a cualquier profundidad)
    pub fn busca(&self, n: &str) -> Option<&El> {
        for e in self.els() { if e.name == n { return Some(e); } if let Some(x) = e.busca(n) { return Some(x); } }
        None
    }
    pub fn texto(&self) -> String {
        let mut s = String::new();
        for k in &self.kids { match k { Nodo::T(t) => s.push_str(t), Nodo::E(e) => s.push_str(&e.texto()) } }
        s
    }
    /// w:val de un hijo (p. ej. <w:pStyle w:val="Heading1"/>)
    pub fn val(&self, n: &str) -> Option<&str> { self.hijo(n).and_then(|e| e.a("val")) }
    /// interruptor de formato: <w:b/> = sí; <w:b w:val="0"/> o "false" = no
    pub fn on(&self, n: &str) -> bool { self.hijo(n).map(|e| !matches!(e.a("val"), Some("0") | Some("false") | Some("none"))).unwrap_or(false) }
}

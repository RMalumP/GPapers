//! El paquete del documento: un .docx (zip) o el OOXML «plano» que da Word (Body.getOoxml: un único XML con
//! <pkg:package><pkg:part pkg:name="/word/document.xml">…). En los dos casos sale un mapa nombre → bytes.
use std::collections::BTreeMap;

pub type Partes = BTreeMap<String, Vec<u8>>;

pub fn abrir(b: &[u8]) -> Result<Partes, String> {
    if b.len() > 4 && &b[..4] == b"PK\x03\x04" { zip(b) } else { plano(b) }
}

fn u16le(b: &[u8], i: usize) -> usize { b[i] as usize | (b[i + 1] as usize) << 8 }
fn u32le(b: &[u8], i: usize) -> usize { u16le(b, i) | u16le(b, i + 2) << 16 }

fn zip(b: &[u8]) -> Result<Partes, String> {
    // fin del directorio central (al final, quizá con un comentario detrás)
    let mut e = None;
    let lo = b.len().saturating_sub(22 + 65535);
    let mut i = b.len().saturating_sub(22);
    loop {
        if u32le(b, i) == 0x0605_4b50 { e = Some(i); break; }
        if i == lo { break; }
        i -= 1;
    }
    let e = e.ok_or("no es un .docx (zip) válido")?;
    let n = u16le(b, e + 10);
    let mut p = u32le(b, e + 16);
    let mut out = Partes::new();
    for _ in 0..n {
        if p + 46 > b.len() || u32le(b, p) != 0x0201_4b50 { return Err("directorio del zip dañado".into()); }
        let metodo = u16le(b, p + 10);
        let csize = u32le(b, p + 20);
        let (nl, xl, cl) = (u16le(b, p + 28), u16le(b, p + 30), u16le(b, p + 32));
        let off = u32le(b, p + 42);
        let nombre = String::from_utf8_lossy(&b[p + 46..p + 46 + nl]).to_string();
        p += 46 + nl + xl + cl;
        if off + 30 > b.len() { continue; }
        let d0 = off + 30 + u16le(b, off + 26) + u16le(b, off + 28);
        if d0 + csize > b.len() { continue; }
        let datos = &b[d0..d0 + csize];
        let v = match metodo {
            0 => datos.to_vec(),
            8 => miniz_oxide::inflate::decompress_to_vec(datos).map_err(|_| format!("no se pudo descomprimir {nombre}"))?,
            _ => continue,
        };
        out.insert(nombre, v);
    }
    Ok(out)
}

fn plano(b: &[u8]) -> Result<Partes, String> {
    let s = std::str::from_utf8(b).map_err(|_| "el documento no es un .docx ni OOXML")?;
    if !s.contains("pkg:package") { return Err("el documento no es un .docx ni OOXML".into()); }
    let mut out = Partes::new();
    let mut rest = s;
    while let Some(i) = rest.find("<pkg:part ") {
        rest = &rest[i..];
        let fin = rest.find("</pkg:part>").unwrap_or(rest.len());
        let parte = &rest[..fin];
        let nombre = attr_txt(parte, "pkg:name=\"").unwrap_or_default().trim_start_matches('/').to_string();
        if let (Some(a), Some(z)) = (parte.find("<pkg:xmlData>"), parte.rfind("</pkg:xmlData>")) {
            out.insert(nombre, parte[a + 13..z].as_bytes().to_vec());
        } else if let (Some(a), Some(z)) = (parte.find("<pkg:binaryData>"), parte.rfind("</pkg:binaryData>")) {
            out.insert(nombre, base64(&parte[a + 16..z]));
        }
        rest = &rest[fin.min(rest.len())..];
        if rest.len() < 11 { break; }
        rest = &rest[1..];
    }
    Ok(out)
}

fn attr_txt(s: &str, k: &str) -> Option<String> {
    let i = s.find(k)? + k.len();
    let j = s[i..].find('"')?;
    Some(s[i..i + j].to_string())
}

fn base64(s: &str) -> Vec<u8> {
    let val = |c: u8| -> Option<u32> {
        Some(match c { b'A'..=b'Z' => c - b'A', b'a'..=b'z' => c - b'a' + 26, b'0'..=b'9' => c - b'0' + 52, b'+' => 62, b'/' => 63, _ => return None } as u32)
    };
    let mut out = Vec::with_capacity(s.len() * 3 / 4);
    let (mut acc, mut n) = (0u32, 0);
    for c in s.bytes() {
        if let Some(v) = val(c) {
            acc = acc << 6 | v; n += 6;
            if n >= 8 { n -= 8; out.push((acc >> n) as u8); acc &= (1 << n) - 1; }
        }
    }
    out
}

#[cfg(test)]
mod t {
    #[test]
    fn b64() { assert_eq!(super::base64("aG9sYQ=="), b"hola"); }
}

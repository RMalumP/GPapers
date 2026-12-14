//! GPapers: del documento de Word a Typst.
//! El mismo .wasm sirve al complemento de Word (lo carga panel.js) y a Typst como plugin (paquete «gpapers»):
//! las dos funciones siguen el protocolo de plugins de Typst (wasm-minimal-protocol).
//!   convertir(docx, opciones_json) → json {typ, titulo, subtitulo, autor, estilo, imagenes: [{parte, archivo}], avisos}
//!     con {"formato": "latex", "plantilla": "tesis"|"articulo"}: {tex, …} (documento LaTeX completo, citas con biblatex)
//!   parte(docx, nombre)            → los bytes de una parte del paquete (las imágenes)
pub mod latex;
pub mod leer;
pub mod paquete;
pub mod typst;
pub mod xml;

use serde_json::{json, Value};
use std::collections::HashMap;

/// estilo de GPapers → estilo que Typst trae de serie (None: no hay equivalente; se usa el texto de Word)
pub fn estilo_typst(gp: &str) -> Option<&'static str> {
    Some(match gp {
        "apa" | "apa2" => "apa",
        "ieee" => "ieee",
        "chicago_af" => "chicago-author-date",
        "chicago_nb" => "chicago-notes",
        "mla" => "mla",
        "vancouver" | "vancouver2" => "nlm-citation-sequence",   // v40.41: el Vancouver de Typst 0.15 (antes «vancouver», ya en desuso)
        "une_nf" => "iso-690-author-date",
        "une_num" => "iso-690-numeric",
        _ => return None,
    })
}

pub fn convertir(docx: &[u8], opciones: &[u8]) -> Result<Vec<u8>, String> {
    let o: Value = if opciones.is_empty() { json!({}) } else { serde_json::from_slice(opciones).map_err(|e| format!("opciones: {e}"))? };
    let partes = paquete::abrir(docx)?;
    let d = leer::leer(&partes)?;
    let aj = |k: &str| o.get(k).filter(|v| !v.is_null()).or_else(|| d.ajustes.get(k));
    let citas: HashMap<String, typst::Cita> = aj("gpc").and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default();
    let claves: HashMap<String, String> = aj("gpk").and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default();
    let sin_cita: Vec<String> = aj("gpn").and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default();
    let latex = o.get("formato").and_then(|v| v.as_str()) == Some("latex");
    // estilo: el que se pida (de Typst o de biblatex, o «texto» = como en Word), o el del documento traducido
    let traducir = if latex { latex::estilo_biblatex } else { estilo_typst };
    let estilo = match o.get("estilo").and_then(|v| v.as_str()) {
        Some("texto") => None,
        Some(s) if !s.is_empty() => Some(s.to_string()),
        _ => aj("gp_style").and_then(|v| v.as_str()).and_then(traducir).map(String::from),
    };
    let op = typst::Opc {
        estilo,
        claves,
        citas,
        sin_cita,
        en: o.get("en").and_then(|v| v.as_bool()).unwrap_or(false),
        plugin: o.get("plugin").and_then(|v| v.as_bool()).unwrap_or(false),
        bib: o.get("bib").and_then(|v| v.as_str()).unwrap_or("refs.bib").to_string(),
        listas: aj("gpbs").and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default(),
    };
    if latex {
        let tesis = o.get("plantilla").and_then(|v| v.as_str()) != Some("articulo");
        let s = latex::escribir(&d.bloques, &op, tesis);
        let tex = latex::documento(&s.typ, &s, &d.autor, op.estilo.as_deref(), tesis, op.en, &op.bib);
        let r = json!({
            "tex": tex, "titulo": s.titulo, "autor": d.autor, "subtitulo": s.subtitulo, "estilo": op.estilo,
            "imagenes": s.imagenes.iter().map(|(p, a)| json!({"parte": p, "archivo": a})).collect::<Vec<_>>(),
            "avisos": s.avisos,
        });
        return Ok(r.to_string().into_bytes());
    }
    let s = typst::escribir(&d.bloques, &op);
    let r = json!({
        "typ": s.typ, "titulo": s.titulo, "autor": d.autor, "subtitulo": s.subtitulo, "estilo": op.estilo,
        "imagenes": s.imagenes.iter().map(|(p, a)| json!({"parte": p, "archivo": a})).collect::<Vec<_>>(),
        "avisos": s.avisos,
    });
    Ok(r.to_string().into_bytes())
}

pub fn parte(docx: &[u8], nombre: &[u8]) -> Result<Vec<u8>, String> {
    let n = String::from_utf8_lossy(nombre).trim_start_matches('/').to_string();
    paquete::abrir(docx)?.remove(&n).ok_or_else(|| format!("no está {n}"))
}

/* ---- protocolo de plugins de Typst (también lo imita panel.js) ---- */
#[cfg(target_arch = "wasm32")]
mod proto {
    #[link(wasm_import_module = "typst_env")]
    extern "C" {
        fn wasm_minimal_protocol_send_result_to_host(ptr: *const u8, len: usize);
        fn wasm_minimal_protocol_write_args_to_buffer(ptr: *mut u8);
    }
    fn args(lens: &[usize]) -> Vec<Vec<u8>> {
        let total: usize = lens.iter().sum();
        let mut buf = vec![0u8; total];
        unsafe { wasm_minimal_protocol_write_args_to_buffer(buf.as_mut_ptr()) };
        let mut out = vec![];
        let mut i = 0;
        for l in lens { out.push(buf[i..i + l].to_vec()); i += l; }
        out
    }
    fn fin(r: Result<Vec<u8>, String>) -> i32 {
        let (v, c) = match r { Ok(v) => (v, 0), Err(e) => (e.into_bytes(), 1) };
        unsafe { wasm_minimal_protocol_send_result_to_host(v.as_ptr(), v.len()) };
        c
    }
    #[no_mangle]
    pub extern "C" fn convertir(a: usize, b: usize) -> i32 { let x = args(&[a, b]); fin(super::convertir(&x[0], &x[1])) }
    #[no_mangle]
    pub extern "C" fn parte(a: usize, b: usize) -> i32 { let x = args(&[a, b]); fin(super::parte(&x[0], &x[1])) }
}

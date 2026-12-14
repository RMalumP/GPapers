// GPapers para Typst (v40.25; v40.41: varias bibliografías y apartados, como en Word). Lee tu documento de Word (.docx) con las citas del complemento GPapers para Word
// y lo maqueta con Typst: guarda en Word y la vista previa se rehace sola.
//
//   #import "@local/gpapers:0.1.0": *
//   #let doc = read("Tesis.docx", encoding: none)
//   #show: tesis.with(..metadatos(doc), universidad: [Universidad de …])
//   #docx(doc, bib: read("refs.bib"))
//
// Escribiendo directamente en Typst, varias bibliografías (Typst 0.15 o posterior):
//   #referencias(read("refs.bib"), claves: ("ley1978",), title: [Legislación])
//   #referencias(read("refs.bib"), title: [Bibliografía])   // las citadas que no van en otra lista
//
// El lector es el mismo del complemento de Word (Rust → WebAssembly: conversor.wasm).
#import "plantilla.typ": tesis, articulo, referencias, _gp-arreglos

#let _p = plugin("conversor.wasm")
#let _leer(datos, opciones) = json(_p.convertir(datos, bytes(json.encode(opciones, pretty: false))))
#let _md(t) = if t == none or t == "" { none } else { eval(t, mode: "markup") }

/// Título, subtítulo y autor del documento de Word, para la portada: `tesis.with(..metadatos(doc))`.
#let metadatos(datos) = {
  let j = _leer(datos, (plugin: true))
  let m = (:)
  if j.titulo != "" { m.insert("titulo", _md(j.titulo)) }
  if j.subtitulo != "" { m.insert("subtitulo", _md(j.subtitulo)) }
  if j.at("autor", default: "") != "" { m.insert("autor", j.autor) }
  m
}

/// Los avisos del lector (lo que no ha podido convertir), como lista.
#let avisos(datos) = _leer(datos, (plugin: true)).avisos

/// El documento de Word convertido a Typst.
/// - datos: `read("Tesis.docx", encoding: none)`
/// - bib: `read("refs.bib")` (el que escribe GPapers). Sin él, las citas se copian tal como salen en Word.
/// - estilo: `auto` (el del documento), `"texto"` (copiar las citas de Word) o un estilo de GPapers (`"apa"`, `"ieee"`…).
/// - en: textos en inglés (p./pp.).
#let docx(datos, bib: none, estilo: auto, en: false) = {
  let o = (plugin: true, en: en)
  if bib == none or estilo == "texto" { o.insert("estilo", "texto") } else if estilo != auto { o.insert("gp_style", estilo) }
  let j = _leer(datos, o)
  let gpimg(parte, width: auto) = image(_p.parte(datos, bytes(parte)), width: width)
  let gpbib(claves: none, oculta: false, ..a) = if claves == none and not oculta { bibliography(if type(bib) == bytes { bib } else { bytes(bib) }, ..a) } else { referencias(bib, claves: if claves == none { () } else { claves }, oculta: oculta, ..a) }
  show bibliography: _gp-arreglos
  eval(j.typ, mode: "markup", scope: (gpimg: gpimg, gpbib: gpbib))
}

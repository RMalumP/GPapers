// Plantillas de GPapers para Typst: «tesis» y «articulo».
// main.typ (el texto que viene de Word) solo las usa: retoca aquí márgenes, letra o portada y no se pierde al volver a exportar.

// v40.41: el APA de Typst pone «(2006,)» en webs, audios, leyes… cuando solo hay año: fuera la coma
#let _gp-arreglos(it) = { show regex("\(\d{4}[a-z]?,\)"): t => t.text.replace(",)", ")"); it }

#let _fecha(f) = if type(f) == datetime { f.display("[day]/[month]/[year]") } else { f }

/// Tesis o TFG: portada, índice, capítulos que empiezan en página nueva, numeración 1.1
#let tesis(
  titulo: none, subtitulo: none, autor: none,
  universidad: none, facultad: none, programa: none, director: none,
  lugar: none, fecha: datetime.today(),
  indice: true, lang: "es", body,
) = {
  set document(title: titulo)
  set page(paper: "a4", margin: (inside: 3cm, outside: 2.5cm, top: 2.5cm, bottom: 2.5cm), binding: left)
  set text(font: ("Libertinus Serif", "New Computer Modern"), size: 12pt, lang: lang)
  set par(justify: true, leading: 0.75em, spacing: 1.2em, first-line-indent: (amount: 1.25em, all: false))
  set heading(numbering: "1.1")
  show heading: set block(above: 1.6em, below: 1em)
  show heading.where(level: 1): it => {
    pagebreak(weak: true)
    v(2.5cm)
    if it.numbering != none { text(13pt, weight: "regular", fill: luma(40%))[#if lang == "es" [Capítulo] else [Chapter] #counter(heading).display()]; v(0.3em) }
    text(22pt, it.body)
    v(1.2cm)
  }
  show figure.caption: set text(size: 10pt)
  set figure(gap: 0.8em)
  show quote.where(block: true): set pad(x: 1.27cm)
  show quote.where(block: true): set par(first-line-indent: 0pt)
  show bibliography: _gp-arreglos

  // portada
  page(numbering: none, align(center)[
    #v(1.5cm)
    #if universidad != none { text(15pt, smallcaps(universidad)); linebreak() }
    #if facultad != none { text(12pt, facultad); linebreak() }
    #if programa != none { v(0.4cm); text(12pt, emph(programa)) }
    #v(1fr)
    #text(24pt, weight: "bold", titulo)
    #if subtitulo != none { v(0.6cm); text(15pt, subtitulo) }
    #v(1fr)
    #if autor != none { text(14pt, autor); v(0.5cm) }
    #if director != none [#if lang == "es" [Dirigida por] else [Supervised by] #director #v(0.5cm)]
    #if lugar != none [#lugar, ] #_fecha(fecha)
    #v(1.5cm)
  ])
  set page(numbering: "i")
  counter(page).update(1)
  if indice {
    outline(depth: 3, indent: auto)
    pagebreak(weak: true)
  }
  set page(numbering: "1")
  counter(page).update(1)
  body
}

/// Artículo: título y autor arriba, resumen opcional, letra 11 y apartados 1., 1.1.
#let articulo(
  titulo: none, subtitulo: none, autor: none, afiliacion: none,
  resumen: none, palabras-clave: (), fecha: none,
  lang: "es", body,
) = {
  set document(title: titulo)
  set page(paper: "a4", margin: 2.5cm, numbering: "1")
  set text(font: ("Libertinus Serif", "New Computer Modern"), size: 11pt, lang: lang)
  set par(justify: true, leading: 0.65em, spacing: 1em, first-line-indent: (amount: 1em, all: false))
  set heading(numbering: "1.1.")
  show heading.where(level: 1): set text(13pt)
  show figure.caption: set text(size: 9.5pt)
  show quote.where(block: true): set pad(x: 1cm)
  show bibliography: _gp-arreglos

  align(center)[
    #text(17pt, weight: "bold", titulo)
    #if subtitulo != none { linebreak(); text(13pt, subtitulo) }
    #v(0.6em)
    #if autor != none { text(12pt, autor) }
    #if afiliacion != none { linebreak(); text(10pt, emph(afiliacion)) }
    #if fecha != none { linebreak(); text(10pt, _fecha(fecha)) }
  ]
  if resumen != none {
    v(0.8em)
    pad(x: 1.5cm)[
      #set par(first-line-indent: 0pt)
      #text(weight: "bold")[#if lang == "es" [Resumen] else [Abstract]]. #resumen
      #if palabras-clave.len() > 0 [ #v(0.3em) #text(weight: "bold")[#if lang == "es" [Palabras clave] else [Keywords]:] #palabras-clave.join(", ")]
    ]
  }
  v(1em)
  body
}

// ---- Bibliografías (v40.41): varias listas y apartados, como en el complemento de Word. Varias listas necesitan Typst 0.15 o posterior. ----
#let _gp-listas = state("gpapers-listas", ())
// las entradas de un .bib (texto) cuyas claves están (o, con fuera, no están) en ks
#let _gp-sub(b, ks, fuera: false) = b.split(regex("(?m)^\s*@")).filter(e => {
  let m = e.match(regex("^\s*(\w+)\s*\{\s*([^,\s]+)\s*,"))
  m != none and lower(m.captures.at(0)) not in ("comment", "string", "preamble") and ((m.captures.at(1) in ks) != fuera)
}).map(e => "@" + e).join("\n")

/// Una bibliografía o un apartado con sus obras.
/// - fuente: el .bib (`read("refs.bib")`).
/// - claves: las obras que lleva, citadas o no (`("garcia2021", "wolf2018")`). Sin claves: las citadas que no van en otra lista.
/// - oculta: no se ve, pero resuelve las citas (para listas copiadas de Word).
/// - título y lo demás, como en `bibliography`: `title: [Fuentes primarias]`, `title: none`, `style: "apa"`, `group: none` (numera aparte).
#let referencias(fuente, claves: none, oculta: false, ..args) = {
  let t = if type(fuente) == bytes { str(fuente) } else { fuente }
  let b = if claves == none {
    context {
      let s = _gp-sub(t, _gp-listas.final(), fuera: true)
      if s.trim() != "" { bibliography(bytes(s), ..args) }
    }
  } else {
    let ks = if type(claves) == str { (claves,) } else { claves }
    _gp-listas.update(x => x + ks)
    let s = _gp-sub(t, ks)
    if s.trim() != "" { bibliography(bytes(s), full: true, ..args) }
  }
  if oculta { show bibliography: none; b } else { show bibliography: _gp-arreglos; b }
}

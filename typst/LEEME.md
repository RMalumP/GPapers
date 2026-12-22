# GPaper → Typst

## Qué hay aquí
- `conversor/`: el lector de `.docx` en Rust. Lee el documento de Word con las citas del complemento y escribe Typst. Se compila a WebAssembly y se copia a `gpapers/conversor.wasm`, que usan el complemento de Word y el paquete.
- `gpapers/`: el **paquete de Typst** (`lib.typ`, `plantilla.typ` con `tesis(...)` y `articulo(...)`, `conversor.wasm`, `typst.toml`).
- `vscode/`: la **extensión de VS Code** (sin compilación). GPaper monta el `.vsix` al descargarla. Avisa de las citas que no están en ningún `.bib`, y desde la 0.4.0 vale también para LaTeX y Markdown, inserta tus subrayados, abre el PDF por la página citada y revisa el documento (ver `vscode/README.md`).
- `instalar.cmd`, `desinstalar.cmd`, `LEEME.txt`: lo que va en «Instalar → Descargar para Typst (.zip)».

## En vivo: el paquete gpapers
```typst
#import "@local/gpapers:0.1.0": *
#let doc = read("Tesis.docx", encoding: none)
#show: tesis.with(..metadatos(doc), universidad: [Universidad de …])
#docx(doc, bib: read("refs.bib"))
```
- `docx(datos, bib: none, estilo: auto, en: false)`: el documento convertido. Sin `bib`, o con `estilo: "texto"`, las citas se copian de Word.
- `metadatos(datos)`: título, subtítulo y autor para la portada. `avisos(datos)`: lo que no se pudo convertir.
- En Word, «🔗 En vivo con Typst» guarda las claves en el documento y mantiene el `.bib` en Drive; GPaper escribe `refs.bib` junto al `.docx` (Configuración → Notas y citas → Typst → carpeta).
- La extensión de VS Code crea este `main.typ` con «GPaper: nuevo main.typ desde un documento de Word».

## Varias bibliografías y apartados (v40.41)
Hace falta **Typst 0.15** o posterior (varias bibliografías en un documento). El complemento de Word guarda en el documento (ajuste `gpbs`) cada lista tal como la hace: su etiqueta (`gp:bib`, `gp:bib:<id>` o un apartado `gp:bib#<id>` con su bibliografía en `p`), su título (`h`, `''` = sin título) y sus obras (`ids`). El conversor escribe una lista de Typst por cada una:
```typst
#gpbib(claves: ("garcia2021",), title: [Bibliografía], style: "apa")
#heading(level: 2, numbering: none, outlined: false)[Fuentes primarias]
#gpbib(claves: ("lopez2019", "wolf2018"), title: none, style: "apa")
```
- Cada lista lleva sus obras, citadas o no (`full: true` con el `.bib` recortado a esas claves); una obra puede ir en varias.
- Con orden, números o raya propios (`fx`), o un estilo con secciones, se copia la lista de Word y una lista oculta resuelve las citas.
- Las citas de obras que no están en ninguna lista (quitadas a mano) se resuelven con una lista oculta al final.
- En LaTeX, una categoría de biblatex por lista (`\printbibliography[category=…]`; los apartados con `heading=subbibliography`).
- Documentos sin `gpbs` (de antes): como siempre.

Escribiendo directamente en Typst, `referencias` (en `plantilla.typ`, y en el paquete):
```typst
#referencias(read("refs.bib"), claves: ("ley1978",), title: [Legislación])   // estas obras
#referencias(read("refs.bib"), title: [Bibliografía])                          // las citadas que no van en otra lista
```
La extensión de VS Code las crea y las llena: nueva bibliografía, añadir apartado, «las citas nuevas van a…» y mover una cita de lista.

## Exportar (zip)
El botón **⬇ Exportar a Typst** del complemento baja `<documento>-typst.zip`. Para sacar el PDF:
- **typst.app**: crea un proyecto vacío, sube los archivos del zip y abre `main.typ`.
- **VS Code**: instala la extensión Tinymist, abre la carpeta y luego `main.typ`, con la vista previa a la derecha.
- **Terminal**: `typst compile main.typ`.

## Exportar a LaTeX
El botón **⬇ Exportar a LaTeX** del complemento baja `<documento>-latex.zip` con `main.tex` (documento completo), `refs.bib` y las imágenes. Mismo lector que Typst (`"formato": "latex"` en las opciones de `convertir`; `src/latex.rs`). En Overleaf: New Project → Upload Project. En el ordenador: `pdflatex main`, `biber main` y dos veces `pdflatex main`.

| GPaper | biblatex |
|---|---|
| APA | `apa` |
| IEEE | `ieee` |
| Chicago autor-fecha | `authoryear` |
| Chicago notas | `verbose-note` |
| MLA | `mla` |
| Vancouver | `numeric-comp` |
| UNE/ISO 690 autor-fecha | `iso-authoryear` |
| UNE/ISO 690 numérico | `iso-numeric` |

## El .bib al día (Drive y los dos editores)
Al exportar con Google conectado, el complemento guarda en la carpeta privada de Drive (la de la sincronización) un archivo por documento con sus claves de cita y sus papers. En cada sincronización GPaper rehace ese `refs.bib` con los datos al día y las mismas claves. En **Configuración → Notas y citas → Typst (desde Word)**:
- **typst.app**: «⬇ refs.bib» lo baja; súbelo al proyecto (sustituye al anterior).
- **VS Code**: «📁 Carpeta para VS Code» → elige la carpeta donde descomprimes los zip. GPaper escribe `<documento>/refs.bib` solo al sincronizar. Funciona en Chrome o Edge (mejor con GPaper instalado como app); la carpeta se recuerda en ese ordenador y, si el navegador vuelve a pedir permiso, basta con «Escribir ahora».

Los datos de la portada (universidad, director, fecha…) se rellenan en la cabecera de `main.typ`, con los nombres de los parámetros de `plantilla.typ`.

## Qué se convierte
Títulos, título y subtítulo, negrita, cursiva, subrayado, superíndice y subíndice, listas con viñetas y numeradas, párrafos centrados, citas en bloque, saltos de página, tablas, notas al pie, imágenes con su pie, índice, enlaces, citas de GPaper y bibliografía.

Las citas usan el estilo de Typst equivalente al de GPaper:

| GPaper | Typst |
|---|---|
| APA | `apa` |
| IEEE | `ieee` |
| Chicago autor-fecha | `chicago-author-date` |
| Chicago notas | `chicago-notes` |
| MLA | `mla` |
| Vancouver | `nlm-citation-sequence` (antes `vancouver`, en desuso desde Typst 0.15) |
| UNE/ISO 690 autor-fecha | `iso-690-author-date` |
| UNE/ISO 690 numérico | `iso-690-numeric` |

Con otro estilo, o eligiendo «Texto fijo», las citas y la bibliografía se copian tal como están en Word. Una diferencia conocida: el estilo APA de Typst pone «&» entre autores, mientras que GPaper pone «y».

## Compilar el conversor
```
rustup target add wasm32-unknown-unknown
cd typst/conversor
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/gpapers_conversor.wasm ../gpapers/conversor.wasm
cargo run --example convertir -- documento.docx      # prueba desde la terminal
cargo run --example convertir -- documento.docx '{"formato":"latex"}' salida   # main.tex
```

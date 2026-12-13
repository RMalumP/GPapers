# GPapers → Typst

## Qué hay aquí
- `conversor/`: el lector de `.docx` en Rust. Lee el documento de Word con las citas del complemento y escribe Typst. Se compila a WebAssembly y se copia a `word/conversor.wasm`, que es lo que usa el complemento.
- `plantillas/plantilla.typ`: dos plantillas, `tesis(...)` y `articulo(...)`.

## Usar el resultado
El botón **⬇ Exportar a Typst** del complemento baja `<documento>-typst.zip`. Para sacar el PDF:
- **typst.app**: crea un proyecto vacío, sube los archivos del zip y abre `main.typ`.
- **VS Code**: instala la extensión Tinymist, abre la carpeta y luego `main.typ`, con la vista previa a la derecha.
- **Terminal**: `typst compile main.typ`.

Los datos de la portada (universidad, director, fecha…) se rellenan en la cabecera de `main.typ`, con los nombres de los parámetros de `plantilla.typ`.

## Qué se convierte
Títulos, título y subtítulo, negrita, cursiva, subrayado, superíndice y subíndice, listas con viñetas y numeradas, párrafos centrados, citas en bloque, saltos de página, tablas, notas al pie, imágenes con su pie, índice, enlaces, citas de GPapers y bibliografía.

Las citas usan el estilo de Typst equivalente al de GPapers:

| GPapers | Typst |
|---|---|
| APA | `apa` |
| IEEE | `ieee` |
| Chicago autor-fecha | `chicago-author-date` |
| Chicago notas | `chicago-notes` |
| MLA | `mla` |
| Vancouver | `vancouver` |
| UNE/ISO 690 autor-fecha | `iso-690-author-date` |
| UNE/ISO 690 numérico | `iso-690-numeric` |

Con otro estilo, o eligiendo «Texto fijo», las citas y la bibliografía se copian tal como están en Word. Una diferencia conocida: el estilo APA de Typst pone «&» entre autores, mientras que GPapers pone «y».

## Compilar el conversor
```
rustup target add wasm32-unknown-unknown
cd typst/conversor
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/gpapers_conversor.wasm ../../word/conversor.wasm
cargo run --example convertir -- documento.docx      # prueba desde la terminal
```

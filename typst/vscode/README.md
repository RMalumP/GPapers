# GPaper para Typst, LaTeX y Markdown

Cita desde tu biblioteca de GPaper mientras escribes en Typst, LaTeX o Markdown (Pandoc y Quarto).

- **Sugerencias al escribir `@`**: autor, año y título de cada referencia; se filtran según escribes (`@garc`).
- **GPaper: citar** (Ctrl+Alt+Mayús+C, o clic derecho): buscador por autor, año, título o clave. Marca varias para un grupo; pregunta la página (`@clave[p. 45]`).
- **GPaper: citar de segunda mano** (clic derecho): lo dice otro autor y lo has leído en un paper tuyo. Pide el autor y el año, y luego dónde lo has leído: `Smith (2010), citado en @garcia2021[p. 45]`. En la bibliografía solo va lo leído. El «citado en» se cambia en Ajustes → GPaper.
- **Al pasar el ratón** sobre `@clave`, la referencia.
- **GPaper: insertar un subrayado o una nota** (Ctrl+Alt+Mayús+H): busca en lo que has subrayado en GPaper y lo pone entre comillas con su cita y su página. Puedes marcar varios.
- **GPaper: abrir el PDF de la cita** (Ctrl+Alt+Mayús+P): en GPaper, por la página citada. También desde el recuadro que sale al pasar el ratón, con tus subrayados de esa página.
- **GPaper: cambiar la cita del cursor**: su página, otra obra, o quitarla.
- **GPaper: revisar el documento**: citas literales sin página, papers retractados o con datos que faltan para tu estilo y obras citadas dos veces con claves distintas.
- **Avisos** de las citas (y de las claves de una lista) que no están en ningún `.bib`.
- **GPaper: nuevo main.typ desde un documento de Word**: prepara `main.typ` con el paquete `gpapers`, que lee tu `.docx` en vivo con la plantilla de tesis o de artículo. Las bibliografías y apartados que tengas en Word (con título o sin él, cada una con sus obras) salen igual en Typst; si en Word elegiste otro orden, números o la raya para el autor repetido, se copia la lista de Word.

## Qué cambia según el lenguaje
| | Sugerencias | Cita con página |
|---|---|---|
| Typst | al escribir `@` | `@clave[p. 45]` |
| LaTeX | dentro de `\cite{…}` (y `\autocite`, `\citep`…) | `\cite[45]{clave}` con biblatex, `\cite[p.~45]{clave}` sin él |
| Markdown | al escribir `@` | `[@clave, p. 45]` |

La orden de LaTeX se elige en Ajustes → GPaper. Las listas y apartados de más abajo son solo para Typst.

## Tus subrayados y notas
En GPaper, Configuración → Notas y citas → Typst, elige la carpeta donde escribes. GPaper deja ahí, al lado de cada `refs.bib`, un archivo `gpapers-lecturas.json` con los subrayados y notas de esos papers. Con «Toda la biblioteca en la carpeta» escribe también `gpapers-biblioteca.bib`, y no hace falta pasar por Word ni conectar Google Drive. Si la carpeta es un repositorio público, añade `gpapers-lecturas.json` a `.gitignore`: lleva tus notas.

## Varias bibliografías y apartados (Typst 0.15 o posterior)
Como en el complemento de Word, al escribir directamente en Typst:
- **GPaper: nueva bibliografía**: título («Referencias», «Bibliografía», sin título o el tuyo) y qué obras lleva: las citadas que no van en otra lista (la general), solo las que le asignes, o las que elijas ahora (citadas o no).
- **GPaper: añadir apartado a la bibliografía**: un subtítulo (por ejemplo «Fuentes primarias») con su lista.
- **GPaper: las citas nuevas van a…** (también en la barra de abajo): cada cita que pongas con `@` o con el buscador entra en esa lista.
- **GPaper: mover la cita a otra lista** (clic derecho sobre `@clave`, o selecciona varias).

Cada lista es una línea del paquete `gpapers`, que puedes retocar a mano:
```typst
#import "@local/gpapers:0.1.0": referencias
#set bibliography(style: "apa")
#referencias(read("refs.bib"), title: [Bibliografía])                       // las citadas que no van en otra lista
#heading(level: 2, numbering: none, outlined: false)[Fuentes primarias]
#referencias(read("refs.bib"), claves: ("ley1978", "boe2020"), title: none)  // estas obras, citadas o no
```
Con `group: none` una lista numera aparte.

Las referencias salen de los `.bib` de la carpeta abierta (el `refs.bib` que escribe GPaper) y de los que añadas en Ajustes → GPaper.

Una vez al día mira en gpaper.es si hay una versión nueva. Se quita en Ajustes → GPaper.

En español o en inglés, según el idioma de VS Code; se cambia en Ajustes → GPaper → Idioma. (In English or Spanish: Settings → GPaper → Idioma.)

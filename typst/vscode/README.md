# GPapers para Typst

Cita desde tu biblioteca de GPapers mientras escribes en Typst.

- **Sugerencias al escribir `@`**: autor, año y título de cada referencia; se filtran según escribes (`@garc`).
- **GPapers: citar** (Ctrl+Alt+Mayús+C, o clic derecho): buscador por autor, año, título o clave. Marca varias para un grupo; pregunta la página (`@clave[p. 45]`).
- **Al pasar el ratón** sobre `@clave`, la referencia.
- **Avisos** de las citas (y de las claves de una lista) que no están en ningún `.bib`.
- **GPapers: nuevo main.typ desde un documento de Word**: prepara `main.typ` con el paquete `gpapers`, que lee tu `.docx` en vivo con la plantilla de tesis o de artículo. Las bibliografías y apartados que tengas en Word (con título o sin él, cada una con sus obras) salen igual en Typst; si en Word elegiste otro orden, números o la raya para el autor repetido, se copia la lista de Word.

## Varias bibliografías y apartados (Typst 0.15 o posterior)
Como en el complemento de Word, al escribir directamente en Typst:
- **GPapers: nueva bibliografía**: título («Referencias», «Bibliografía», sin título o el tuyo) y qué obras lleva: las citadas que no van en otra lista (la general), solo las que le asignes, o las que elijas ahora (citadas o no).
- **GPapers: añadir apartado a la bibliografía**: un subtítulo (por ejemplo «Fuentes primarias») con su lista.
- **GPapers: las citas nuevas van a…** (también en la barra de abajo): cada cita que pongas con `@` o con el buscador entra en esa lista.
- **GPapers: mover la cita a otra lista** (clic derecho sobre `@clave`, o selecciona varias).

Cada lista es una línea del paquete `gpapers`, que puedes retocar a mano:
```typst
#import "@local/gpapers:0.1.0": referencias
#set bibliography(style: "apa")
#referencias(read("refs.bib"), title: [Bibliografía])                       // las citadas que no van en otra lista
#heading(level: 2, numbering: none, outlined: false)[Fuentes primarias]
#referencias(read("refs.bib"), claves: ("ley1978", "boe2020"), title: none)  // estas obras, citadas o no
```
Con `group: none` una lista numera aparte.

Las referencias salen de los `.bib` de la carpeta abierta (el `refs.bib` que escribe GPapers) y de los que añadas en Ajustes → GPapers.

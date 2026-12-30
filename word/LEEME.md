# GPaper para Word

Un panel a la derecha de Word que cita desde tu biblioteca de GPaper. Lee los datos de Google Drive con la misma cuenta y el mismo permiso que la app, y el mismo servidor de sesión (así la conexión no se corta cada hora), sin nada que configurar en Google Cloud. Todo se sirve desde GitHub Pages.

## Qué hace
**Arriba, siempre**: el proyecto, el **estilo del documento** (cámbialo con un clic) y **↻ Actualizar**. Con Microsoft 365, además, la pestaña **GPaper** de la cinta de Word tiene lo de todos los días sin abrir el panel. **?** abre la ayuda con los atajos.

- **Bibliografía automática** (v40.27, en Ajustes): cada obra que citas entra sola en la bibliografía, con el estilo del documento. Si no hay bibliografía, se crea al final; para ponerla en otro sitio, cursor ahí y **📍 La bibliografía va aquí** (Documento). Una `@clave` escrita entera seguida de espacio o coma se convierte sola en cita. Tras citar, el aviso de abajo trae **Deshacer**.
- **Título y varias bibliografías** (v40.34, en Documento → 📚 Bibliografías y sus obras): cambia el título («Referencias» por defecto) o déjalo vacío. Si pones 📍 sobre tu propio título, no se añade otro. **＋ Añadir aquí** crea otra bibliografía con su nombre donde está el cursor; cada una lleva todas las obras, las citadas en su parte, las que le asignes, las que no van en otra, o las de una sección, etiqueta o tipo.
- **Cada bibliografía, con lo suyo** (v0.68): si pones varias, cada una lleva solo las obras citadas entre la anterior y ella; lo citado debajo de la última espera a la próxima que pongas. Vale también con las citas en notas. Se quita con su casilla en Documento → 📚 Bibliografías y sus obras, y lo que elijas a mano (**Lleva**, la lista de una obra o la de una cita) manda siempre. En un documento que ya tenía varias, se activa al marcar la casilla o al añadir otra.
- **Apartados y a qué lista va cada cita** (v40.36): **＋ Apartado** pone subapartados con su subtítulo dentro de una bibliografía. **Las citas nuevas van a…** manda las citas que pongas desde entonces a una lista o apartado, y en **Editar cita** puedes mover una cita a otra.
- **En la cinta** (v40.37, manifiesto 1.4): grupos **Bibliografías** (Bibliografía aquí, Otra bibliografía, Apartado, Citas van a) y **Herramientas** (Tabla de síntesis, Títulos de secciones, Copia para entregar, Ajustes). Para verlos, vuelve a ejecutar `instalar.cmd`.
- **Orden, números y autor repetido** (v40.38): ordenar por autor (A→Z o Z→A), aparición en el texto, año o título; numerar o no; y, si quieres, una raya (———, — o -) en vez del autor cuando se repite. Regla general en Ajustes o en la cinta (Ordenar, Números y autor), y por lista o apartado en Documento.
- **⬇ Exportar** (pestaña): **Copia para entregar** (un .docx con todo como texto normal, sin tocar tu documento), Typst, LaTeX y **solo la bibliografía**.
- **❝ Citar**: buscas por autor, año, título, etiqueta o clave, con filtros por sección y etiqueta. Hay campo **Página** y tres formas de cita: (Autor, año), Autor (año) y (año). Clic para insertar. **＋** o Mayús+clic añade el paper a un grupo, que se inserta ordenado.
- **Citas vivas**: cada cita es un control de contenido de Word. **Actualizar** rehace todas las citas y la bibliografía con los datos y el estilo actuales, con letras 2021a/2021b y numeración si el estilo es numérico. **Bibliografía** inserta o rehace la lista al final del documento.
- **Más rápido**: Enter en el buscador inserta el primero. **⤵ Buscar lo seleccionado** encuentra el paper de una entrada de la bibliografía (pon el cursor en ella), para citarlo donde quieras. **Solo los de este documento** deja en la lista lo ya citado. **📚** pone una obra en la bibliografía sin citarla en el texto.
- **Sugerencias al escribir @**: escribe en el documento `@` y el principio del autor o de la clave (`@gar`). El panel muestra arriba hasta 5 papers que encajan, y se afinan según escribes. Clic en uno, o **Ctrl+Alt+Mayús+1** (2, 3…) sin salir del texto, y `@gar` se cambia por la cita. Word no deja que un complemento ponga una lista junto al cursor, por eso aparece en el panel.
- **Varias obras en el mismo paréntesis** (v0.67): justo detrás de una cita, sin espacio, escribe `@lop` o `;@lop` y elige: (García, 2021) pasa a (García, 2021; López, 2019). También se unen si insertas desde el panel con el cursor pegado a la cita. Con un espacio en medio, va aparte. Las citas cambiadas a mano y las de solo el año no se unen.
- **Seguir escribiendo detrás** (v0.67): al citar, el cursor queda fuera de la cita. Si Word lo deja dentro, lo que escribas detrás sale solo al texto normal, y **↦ Seguir escribiendo detrás**, en Editar cita, lo saca a mano.
- **🔎 Ventana de búsqueda** (o **Ctrl+Alt+Mayús+C**): una ventanita para buscar con el teclado. Escribe (`wolf, 12` lleva la página 12), elige con ↑↓ y **Enter** inserta. **Mayús+Enter** añade al grupo, **Tab** cambia la forma y **Esc** cierra.
- **@claves**: escribe en el texto `@clave` → Autor (año), `[@clave, p. 45; @otra]` → (Autor, año, p. 45; Otro, año) o `[-@clave]` → (año), y pulsa **@ Convertir claves** (en Documento) o **Actualizar todo**. Basta el principio de la clave si solo coincide un paper (`@garcia2021`).
- **Lecturas** (v0.53): los colores llevan el nombre que les diste en GPaper; se pueden ver solo los subrayados sin usar en el documento e insertar varios de una vez.
- **🖍 Subrayados**: eliges un paper y ves sus subrayados por página. Clic para insertar el texto entre comillas con su cita y página. Con 40 palabras o más, en APA va en bloque con sangría. Los ya usados quedan marcados.
- **📄 Documento**: cuántos papers y citas hay, dónde se cita cada uno (capítulo › apartado y página; ❝ lo cita otra vez), avisos de papers borrados o retractados, **obras de la bibliografía sin cita en el texto** (también en una bibliografía escrita a mano bajo «Referencias») y los papers de una sección que aún no has citado.
- **📄 Ir al PDF**: en Documento, el 📄 junto a cada página citada abre GPaper con el PDF en esa página. **📄 PDF de la cita del cursor** (o Ctrl+Alt+Mayús+P) hace lo mismo con la cita donde tienes el cursor.
- **✔ Revisar** (Documento): avisa de citas literales sin página, papers sin año o sin autor, artículos sin DOI, retractados, borrados, posibles duplicados, bibliografía que falta o no está al día y @claves sin convertir.
- **Corregir datos sin salir de Word** (v0.53): «Revisar» dice qué datos faltan para el estilo del documento; **Completar** (o ✎ en Papers citados) abre la ficha. El cambio se ve ya en el documento y va a GPaper en un archivo (`gpapers-word-e-<id>.json`) que se aplica al sincronizar. Si ese dato se cambió en GPaper entre medias, se queda el de GPaper.
- **Detalles del estilo** (v0.53, en Ajustes): las mismas opciones que en GPaper, solo para este documento.
- **Relacionados** (v0.53, en Citar): tras citar un paper, los que tienes relacionados con él y aún no están en el documento.
- **Notas**: en «Subrayados y notas», clic en una nota del paper la inserta como párrafo con su cita al final. **➕ Mandar lo seleccionado** envía a GPaper el texto seleccionado en Word como nota de ese paper; aparece al sincronizar.
- **▦ Tabla de síntesis** (Documento): los papers de una sección, de una etiqueta o de la lista de Citar, con las columnas que elijas y la cita viva en la primera.
- **Notas al pie**: con Chicago notas, cada cita va como nota al pie (completa la primera vez, abreviada después). Con otros estilos, actívalo en ⚙. Necesita Word 2019 o posterior.
- **▤ Títulos desde mis secciones** crea un Título 1 por sección. En Documento, **Por capítulo** cuenta las palabras y dice qué papers de su sección faltan por citar. Con un **objetivo diario** (⚙), una barra muestra lo escrito hoy.
- **⬇ Exportar a Typst** (Documento): baja un `.zip` con el documento pasado a Typst (`main.typ`), la plantilla (tesis o artículo), `refs.bib` y las imágenes. Ábrelo en typst.app o en VS Code para sacar el PDF. Las citas pasan a citas de Typst con el estilo equivalente; con «Texto fijo» se copian tal cual. Con Google conectado, el `.bib` queda también en tu Drive privado y GPaper lo mantiene al día (Configuración → Notas y citas → Typst). **🔗 En vivo con Typst** prepara el documento para el paquete `gpapers` de Typst, que lo lee directamente (sin zip): ver «Instalar → Descargar para Typst» en GPaper. Detalles en `typst/LEEME.md`.
- **⚙**: proyecto, estilo (los mismos de la app, incluidos los tuyos), actualizar solo al abrir y **Quitar vínculos**, que convierte las citas en texto normal antes de entregar.
- **En español o en inglés** (v0.66): el panel sigue el idioma de Word y se cambia en Ajustes → **Idioma del panel**; la cinta (manifiesto 1.6) sigue siempre el de Word. El documento no cambia: citas y bibliografía van en su propio idioma. Los textos en inglés están en `i18n-en.js`.
- **Vuelta a GPaper**: el panel guarda en Drive qué papers citas, cuántas veces y dónde. Al sincronizar, GPaper lo muestra en la ficha (**Cita → 📄 Citado en Word**) y marca esos papers como **❝ Citados**.

Los datos de las citas viajan dentro del propio .docx, así que el documento se puede abrir en otro PC: con el complemento instalado sigue funcionando, y sin él se ve como texto normal.

## Instalar en Word para Windows (una vez, un minuto)
Necesita Word de Microsoft 365 o Word 2016 o posterior.

1. En GPaper, botón **⬇️ Instalar** (barra lateral, en «Información») → **Descargar el complemento (.zip)**. También puedes bajar los archivos de esta carpeta de GitHub.
2. Descomprime `GPaperWord.zip` (clic derecho → «Extraer todo»).
3. Doble clic en **`instalar.cmd`**. Si Windows avisa («Windows protegió tu PC»), pulsa «Más información» → «Ejecutar de todas formas».
4. Cierra Word y vuelve a abrirlo. En la pestaña **Inicio** aparece el botón **GPaper**. Si no lo ves: **Inicio → Complementos → Más complementos → Mis complementos → Complementos de desarrollador → GPaper**.

Qué hace `instalar.cmd`: copia `manifest.xml` a `%LOCALAPPDATA%\GPapersWord` y lo registra en Word para tu usuario (`HKCU\Software\Microsoft\Office\16.0\WEF\Developer`). No necesita permisos de administrador ni carpeta compartida. Para quitarlo, **`desinstalar.cmd`**. Desde la 1.5 también vacía la caché de manifiestos de Office (`%LOCALAPPDATA%\Microsoft\Office\16.0\Wef`, sin tocar `webview2`): si la pestaña GPaper no sale o desaparece al reabrir Word, cierra Word y vuelve a ejecutarlo. El complemento se carga siempre desde gpaper.es, así que se actualiza solo. **Si lo instalaste antes de la versión 1.5** (cargaba desde rmalump.github.io), descarga el zip otra vez y vuelve a ejecutar `instalar.cmd`: la dirección antigua ahora redirige a gpaper.es y, como Word no la tenía entre sus dominios, abría el panel en el navegador en vez de en la barra lateral.

**Atajos de teclado** (Ctrl+Alt+Mayús+1…5, C, P y G) y el botón **GPaper** en Inicio: necesitan Word de Microsoft 365 versión 2408 o posterior (Archivo → Cuenta → Acerca de Word). Si tu Word no carga el complemento, renombra `manifest-basico.xml` a `manifest.xml` y vuelve a ejecutar `instalar.cmd`: es el mismo complemento, sin botón ni atajos. Si un atajo choca con otro, Word te pregunta cuál usar.

Si ya lo tenías instalado con la carpeta compartida, quita ese catálogo en Word (Centro de confianza → Catálogos de complementos de confianza) para no verlo dos veces.

Otra forma (sin el .cmd): la carpeta compartida. Guarda `manifest.xml` en una carpeta, compártela y añade su ruta de red en **Archivo → Opciones → Centro de confianza → Configuración → Catálogos de complementos de confianza**; luego **Mis complementos → CARPETA COMPARTIDA**. Guía oficial: <https://learn.microsoft.com/es-es/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins>

## Primer uso
1. Abre el panel y pulsa **Entrar con Google** (la misma cuenta que usas en GPaper). Se abre una ventana de Word con la página de Google; al aceptar se cierra sola. Basta con hacerlo una vez: después la conexión se renueva sola.
2. Elige el proyecto y el estilo en **⚙**. Se guardan en el documento.
3. Cita desde **❝ Citar**. Al terminar, pulsa **Bibliografía**.

Si no hay conexión, el panel usa la última copia de la biblioteca que descargó.

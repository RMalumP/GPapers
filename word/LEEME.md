# GPapers para Word

Un panel a la derecha de Word que cita desde tu biblioteca de GPapers. Lee los datos de Google Drive con la misma cuenta y el mismo permiso que la app, así que no hay servidor aparte ni nada que configurar en Google Cloud. Todo se sirve desde GitHub Pages.

## Qué hace
- **❝ Citar**: buscas por autor, año, título, etiqueta o clave, con filtros por sección y etiqueta. Hay campo **Página** y tres formas de cita: (Autor, año), Autor (año) y (año). Clic para insertar. **＋** o Mayús+clic añade el paper a un grupo, que se inserta ordenado.
- **Citas vivas**: cada cita es un control de contenido de Word. **Actualizar** rehace todas las citas y la bibliografía con los datos y el estilo actuales, con letras 2021a/2021b y numeración si el estilo es numérico. **Bibliografía** inserta o rehace la lista al final del documento.
- **Más rápido**: Enter en el buscador inserta el primero. **⤵ Buscar lo seleccionado** encuentra el paper de una entrada de la bibliografía (pon el cursor en ella), para citarlo donde quieras. **Solo los de este documento** deja en la lista lo ya citado. **📚** pone una obra en la bibliografía sin citarla en el texto.
- **Sugerencias al escribir @**: escribe en el documento `@` y el principio del autor o de la clave (`@gar`). El panel muestra arriba hasta 5 papers que encajan, y se afinan según escribes. Clic en uno, o **Ctrl+Alt+Mayús+1** (2, 3…) sin salir del texto, y `@gar` se cambia por la cita. Word no deja que un complemento ponga una lista junto al cursor, por eso aparece en el panel.
- **🔎 Ventana de búsqueda** (o **Ctrl+Alt+Mayús+C**): una ventanita para buscar con el teclado. Escribe (`wolf, 12` lleva la página 12), elige con ↑↓ y **Enter** inserta. **Mayús+Enter** añade al grupo, **Tab** cambia la forma y **Esc** cierra.
- **@claves**: escribe en el texto `@clave` → Autor (año), `[@clave, p. 45; @otra]` → (Autor, año, p. 45; Otro, año) o `[-@clave]` → (año), y pulsa **@ Convertir claves** (en Documento) o **Actualizar todo**. Basta el principio de la clave si solo coincide un paper (`@garcia2021`).
- **🖍 Subrayados**: eliges un paper y ves sus subrayados por página. Clic para insertar el texto entre comillas con su cita y página. Con 40 palabras o más, en APA va en bloque con sangría. Los ya usados quedan marcados.
- **📄 Documento**: cuántos papers y citas hay, dónde se cita cada uno (capítulo › apartado y página; ❝ lo cita otra vez), avisos de papers borrados o retractados, **obras de la bibliografía sin cita en el texto** (también en una bibliografía escrita a mano bajo «Referencias») y los papers de una sección que aún no has citado.
- **📄 Ir al PDF**: en Documento, el 📄 junto a cada página citada abre GPapers con el PDF en esa página. **📄 PDF de la cita del cursor** (o Ctrl+Alt+Mayús+P) hace lo mismo con la cita donde tienes el cursor.
- **✔ Revisar** (Documento): avisa de citas literales sin página, papers sin año o sin autor, artículos sin DOI, retractados, borrados, posibles duplicados, bibliografía que falta o no está al día y @claves sin convertir.
- **Notas**: en «Subrayados y notas», clic en una nota del paper la inserta como párrafo con su cita al final. **➕ Mandar lo seleccionado** envía a GPapers el texto seleccionado en Word como nota de ese paper; aparece al sincronizar.
- **▦ Tabla de síntesis** (Documento): los papers de una sección, de una etiqueta o de la lista de Citar, con las columnas que elijas y la cita viva en la primera.
- **Notas al pie**: con Chicago notas, cada cita va como nota al pie (completa la primera vez, abreviada después). Con otros estilos, actívalo en ⚙. Necesita Word 2019 o posterior.
- **▤ Títulos desde mis secciones** crea un Título 1 por sección. En Documento, **Por capítulo** cuenta las palabras y dice qué papers de su sección faltan por citar. Con un **objetivo diario** (⚙), una barra muestra lo escrito hoy.
- **⚙**: proyecto, estilo (los mismos de la app, incluidos los tuyos), actualizar solo al abrir y **Quitar vínculos**, que convierte las citas en texto normal antes de entregar.
- **Vuelta a GPapers**: el panel guarda en Drive qué papers citas, cuántas veces y dónde. Al sincronizar, GPapers lo muestra en la ficha (**Cita → 📄 Citado en Word**) y marca esos papers como **❝ Citados**.

Los datos de las citas viajan dentro del propio .docx, así que el documento se puede abrir en otro PC: con el complemento instalado sigue funcionando, y sin él se ve como texto normal.

## Instalar en Word para Windows (una vez)
Necesita Word de Microsoft 365 o Word 2016 o posterior.

1. Crea una carpeta, por ejemplo `C:\GPapersWord`, y guarda dentro [`manifest.xml`](manifest.xml) (botón «Download raw file» en GitHub).
2. Clic derecho en la carpeta → **Propiedades** → **Compartir** → **Compartir…** → **Compartir**. Copia la ruta de red (algo como `\\MI-PC\GPapersWord`).
3. En Word: **Archivo → Opciones → Centro de confianza → Configuración del Centro de confianza → Catálogos de complementos de confianza**. Pega la ruta en **URL del catálogo**, **Agregar catálogo**, marca **Mostrar en el menú** y **Aceptar**. Cierra y abre Word.
4. **Inicio → Complementos → Más complementos** (o **Insertar → Mis complementos**) → **CARPETA COMPARTIDA** → **GPapers** → **Agregar**.

Otra forma, sin carpeta compartida: [`instalar-gpapers-word.reg`](instalar-gpapers-word.reg) añade el manifiesto guardado en `C:\GPapersWord` desde el registro de tu usuario (`HKCU\Software\Microsoft\Office\16.0\WEF\Developer`). Doble clic, aceptar y reiniciar Word.

**Atajos de teclado** (Ctrl+Alt+Mayús+1…5, C, P y G) y el botón **GPapers** en la pestaña Inicio: necesitan Word de Microsoft 365 versión 2408 o posterior (Archivo → Cuenta → Acerca de Word). Si tu Word no carga el complemento con `manifest.xml`, usa [`manifest-basico.xml`](manifest-basico.xml) (renómbralo a `manifest.xml`): es el mismo, sin botón ni atajos. Si un atajo choca con otro, Word te pregunta cuál usar.

Si ya tenías la versión de prueba, es el mismo complemento: basta con cambiar `manifest.xml` en la carpeta por el nuevo. Si Word sigue mostrando el panel viejo, cierra Word y borra la caché de complementos (`%LOCALAPPDATA%\Microsoft\Office\16.0\Wef\`).

Guía oficial: <https://learn.microsoft.com/es-es/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins>

## Primer uso
1. Abre el panel y pulsa **Entrar con Google** (la misma cuenta que usas en GPapers).
2. Elige el proyecto y el estilo en **⚙**. Se guardan en el documento.
3. Cita desde **❝ Citar**. Al terminar, pulsa **Bibliografía**.

Si no hay conexión, el panel usa la última copia de la biblioteca que descargó.

# GPapers para Word

Un panel a la derecha de Word que cita desde tu biblioteca de GPapers. Lee los datos de Google Drive con la misma cuenta y el mismo permiso que la app, así que no hay servidor aparte ni nada que configurar en Google Cloud. Todo se sirve desde GitHub Pages.

## Qué hace
- **❝ Citar**: buscas por autor, año, título, etiqueta o clave, con filtros por sección y etiqueta. Hay campo **Página** y tres formas de cita: (Autor, año), Autor (año) y (año). Clic para insertar. **＋** o Mayús+clic añade el paper a un grupo, que se inserta ordenado.
- **Citas vivas**: cada cita es un control de contenido de Word. **Actualizar** rehace todas las citas y la bibliografía con los datos y el estilo actuales, con letras 2021a/2021b y numeración si el estilo es numérico. **Bibliografía** inserta o rehace la lista al final del documento.
- **🖍 Subrayados**: eliges un paper y ves sus subrayados por página. Clic para insertar el texto entre comillas con su cita y página. Con 40 palabras o más, en APA va en bloque con sangría. Los ya usados quedan marcados.
- **📄 Documento**: cuántos papers y citas hay, dónde se cita cada uno (capítulo › apartado y página), avisos de papers borrados o retractados y los papers de una sección que aún no has citado.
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

Si ya tenías la versión de prueba, es el mismo complemento: basta con cambiar `manifest.xml` en la carpeta por el nuevo. Si Word sigue mostrando el panel viejo, cierra Word y borra la caché de complementos (`%LOCALAPPDATA%\Microsoft\Office\16.0\Wef\`).

Guía oficial: <https://learn.microsoft.com/es-es/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins>

## Primer uso
1. Abre el panel y pulsa **Entrar con Google** (la misma cuenta que usas en GPapers).
2. Elige el proyecto y el estilo en **⚙**. Se guardan en el documento.
3. Cita desde **❝ Citar**. Al terminar, pulsa **Bibliografía**.

Si no hay conexión, el panel usa la última copia de la biblioteca que descargó.

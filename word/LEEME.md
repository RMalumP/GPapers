# GPapers para Word · prueba de conexión (v0.1)

Panel mínimo para comprobar, antes de construir el complemento completo, que Word puede:

1. **Entrar con Google** y leer la biblioteca que GPapers guarda en Drive (mismo ID de cliente y mismo permiso `drive.appdata` que la app: no hay que tocar Google Cloud, porque se sirve desde el mismo origen `https://rmalump.github.io`).
   - Botón **1**: la ventana de Google se abre desde el propio panel.
   - Botón **1b**: si la 1 falla, se abre en una ventana aparte de Office (`login.html`).
   - Botón **1c**: si las dos fallan, se abre a mano el JSON del proyecto (plan B que funciona siempre).
2. **Insertar citas «vivas»**: cada cita va en un control de contenido con la etiqueta `gp:<id del paper>`; **Actualizar** las rehace con los datos actuales de la biblioteca.

Solo lee: no escribe nada en Drive ni en GPapers. Lee la copia completa del proyecto (`gpapers-snap.json`), no los cambios sueltos de los últimos minutos. Las citas de prueba son un formato simple (Autor, año); la versión de verdad usará `js/citas.js`.

## Instalar en Word para Windows (una vez, unos 5 minutos)
Necesita Word de Microsoft 365 o Word 2016 o posterior. Los archivos tienen que estar publicados en GitHub Pages (rama `main`).

1. Crea una carpeta, por ejemplo `C:\GPapersWord`, y guarda dentro [`manifest.xml`](manifest.xml) (botón «Download raw file» en GitHub).
2. Clic derecho en la carpeta → **Propiedades** → pestaña **Compartir** → **Compartir…** → **Compartir**. Copia la ruta de red que aparece (algo como `\\MI-PC\GPapersWord`).
3. En Word: **Archivo → Opciones → Centro de confianza → Configuración del Centro de confianza → Catálogos de complementos de confianza**. Pega la ruta en **URL del catálogo**, pulsa **Agregar catálogo**, marca **Mostrar en el menú** y **Aceptar**. Cierra y vuelve a abrir Word.
4. En Word: **Inicio → Complementos → Más complementos** (o **Insertar → Mis complementos**) → pestaña **CARPETA COMPARTIDA** → **GPapers (prueba)** → **Agregar**. Se abre el panel a la derecha.

Guía oficial: <https://learn.microsoft.com/es-es/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins>

## Qué mirar
Pulsa los botones en orden y copia lo que salga en el cuadro de abajo (verde = funciona, rojo = falla).

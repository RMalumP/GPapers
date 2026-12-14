# GPapers para el navegador

Una extensión para Chrome, Chromium, Edge, Brave y Firefox que hace lo del conector de Zotero y lo de la extensión de Google Scholar, todo en una:

- **Guardar el paper de la página** con un clic: lee los datos de la página (etiquetas `citation_*` de Google Scholar/Highwire, Dublin Core, PRISM, bepress, JSON-LD de schema.org y COinS), busca el **DOI** (en las etiquetas, en la dirección, en los enlaces y en el texto) y completa los datos con doi.org (CrossRef, DataCite y las demás agencias) o PubMed. También reconoce arXiv.
- **El PDF, si lo encuentra** (la pestaña es un PDF, la página dice dónde está o lo enlaza): lo baja con tus cookies, así que vale el acceso por la universidad, y lo sube a tu Google Drive junto al paper. Un PDF sin datos va a la bandeja **«PDF por citar»**, donde GPapers busca el DOI dentro.
- **Varios DOI en una página** (una lista de resultados, las referencias de un artículo): los muestra para guardar los que marques.
- **Google Scholar** en la misma ventana: buscar (con lo seleccionado en la página, como la extensión de Scholar), filtrar por año o solo revisiones, **❝ Citar** con los estilos de Scholar (MLA, APA, Chicago, Harvard, Vancouver) y BibTeX/EndNote, **Citado por**, **Relacionados** y **Versiones**, y **＋ GPapers** en cada resultado (con su [PDF]).
- En la página de resultados de Scholar, un botón **＋ GPapers** en cada resultado.
- **Tres pestañas**: Guardar, **Google Scholar** (con su apartado propio) y **Otros buscadores**; cada una recuerda su búsqueda.
- **Buscadores especializados** en la pestaña «Otros buscadores» («Buscar en»): con resultados dentro de la extensión, PubMed, Europe PMC, Semantic Scholar, OpenAlex, CrossRef, arXiv y DOAJ (☆ guarda por el DOI o el PMID, con el PDF de acceso abierto si lo hay); y abriendo su web, Dialnet, SciELO, Redalyc, BASE, CORE, Google Libros y ResearchGate.
- **Botón «Abrir GPapers ↗»** arriba en la ventana.
- **Clic derecho**: «📚 Abrir GPapers» (también en el icono); en la página, «Guardar esta página en GPapers» (sin abrir la ventana; el icono se pone ✓), «Copiar el DOI» y «Buscar el título en Google Scholar»; sobre un enlace, «Guardar este PDF» o «Guardar el paper de este enlace (DOI, arXiv o PubMed)»; con un texto seleccionado, «Guardar en GPapers» (si es un DOI o un título), «Buscar en Google Scholar» y «Buscar en…» cualquiera de los buscadores.
- Antes de guardar eliges **proyecto, sección y etiqueta**, puedes corregir el título y añadir una **nota**. Avisa si el paper **ya está** en tu biblioteca (y si no tenía PDF, se lo añade).
- **PDF gratuito**: si la página no da el PDF, busca uno de acceso abierto (OpenAlex, que incluye lo de Unpaywall) y lo marca «gratuito».
- **Aviso de retractados**: si OpenAlex dice que el paper se ha retractado, sale «⚠ Retractado» y pregunta antes de guardarlo.
- **📋 Copiar cita** con un clic en el estilo elegido (APA 7, MLA, Chicago, Harvard, Vancouver, IEEE, UNE-ISO 690), en la ventana y en el clic derecho.
- **🔓 Proxy de la universidad**: pon en ⚙ la dirección del proxy de tu biblioteca (p. ej. `https://proxy.tu-universidad.es/login?url=`, o con `{url}`) y abre la página o un enlace a través de él.
- **Páginas web en la bibliografía**: una web que no es un paper se guarda como referencia de página web, con su dirección y la **fecha de consulta**.
- **📸 Captura de la página entera** (nuevo en 1.3.0): al guardar una página web, la extensión baja por la página, hace una foto de cada trozo y los une (sin barras fijas ni menús pegados que se repitan). Sube a tu Drive un **PDF** y un **PNG**, como archivo aparte que no ocupa los dos PDF del paper (botón **🖼 Captura** en la ficha: imagen, PDF, la web o quitarla); una miniatura queda como imagen del paper. También se puede **enlazar solo la captura a un paper que ya tienes** en GPapers. Se quita en la ventana (casilla «📸 Guardar una captura») o para siempre en ⚙. Las páginas muy largas se cortan a unos 20 000 píxeles. Simplificado de la captura de OneTab Drive.
- **Webs ocultas en la lista**: las páginas web guardadas con la extensión no salen en la lista de GPapers salvo que actives «Mostrar las webs»; el botón **🌐 Webs** de la cabecera (también apagado de entrada) las muestra u oculta. Los dos se cambian en GPapers (Configuración → Apariencia) o en la extensión (⚙ → En GPapers).
- **Pestaña «Guardar» en tres bloques** (Qué es, Qué guardar, Dónde), con el botón siempre a la vista; en una web eliges **Nueva referencia** o **Solo la captura**.
- **Varias etiquetas** al guardar, con autocompletado; las nuevas las crea GPapers.
- **📖 Versión para leer** de una web: el texto del artículo en un EPUB que GPapers abre en su lector para buscar y subrayar.
- **Atajo Alt+Mayús+S**: guarda la página sin abrir la ventana. Con la lectura automática, el icono dice el tipo (ART, LIB, CAP…).
- **Proxy automático**: si entras a una revista por el proxy de tu biblioteca, la extensión lo reconoce y te pregunta si usarlo. También vale el formato con el nombre reescrito: `https://{host}.ezproxy.tu-universidad.es`.
- **Apuntado automático** (nuevo en 1.3.0, se quita en ⚙): lo que abres desde los resultados de los buscadores de la extensión y desde la web de Google Scholar se apunta solo en el registro de consultas. «📒 Solo apuntar» sigue para cualquier otra página.
- **Registro de consultas** (`gpapers-consultas.txt` en tu Google Drive): lo que guardas, lo que buscas y las páginas que marcas con **📒 Solo apuntar**, con fecha y hora. Se descarga en ⚙ y en GPapers (Instalar → «GPapers para el navegador»); se puede desactivar en ⚙.
- **Nota desde lo subrayado**: subraya un texto y, en el clic derecho, «📝 Mandar a GPapers como nota del paper de esta página». En la ventana, lo subrayado sale ya en la nota.
- **Importar .bib y .ris**: clic derecho sobre un enlace a un .bib o .ris, o abre el archivo en la pestaña y pulsa «Importar». Cada referencia entra aparte.
- **Listas de DOI con título**: en una página con varios DOI, cada uno sale con su título, autor y año para elegir.
- **La página se lee solo al pulsar «📄 Leer esta página»** (en ⚙ se puede pedir que se lea sola al abrir la ventana y al cargar cada página, para encender el icono).
- Con la lectura automática activada, el icono se enciende: **✓** azul si el paper ya está en tu biblioteca, **+** verde si la página es un paper, **PDF** si es un PDF y un número si hay varios DOI.
- Atajo para abrirla: **Alt+Mayús+G** (se cambia en `chrome://extensions/shortcuts`).

## Cómo llega a GPapers
Como el complemento de Word: la extensión escribe en la **carpeta privada de la app en tu Google Drive** (la misma cuenta, el mismo permiso `drive.appdata`; no ve el resto de tu Drive). Deja un archivo por paper (`gpapers-web-<id>.json`, o `gpapers-p-<proyecto>-web-<id>.json` en los demás proyectos) con los datos en CSL-JSON (o el BibTeX de Scholar), y el PDF aparte (`gpapers-pdf-w-<id>`). **GPapers lo añade a la biblioteca al sincronizar** ese proyecto y borra el archivo (`webLoad` en `js/bandeja.js`). El PDF se queda en Drive y se abre desde ahí en cualquier dispositivo. Por eso hace falta tener activada la sincronización con Google Drive en GPapers.

**También en este navegador, sin esperar a Drive** (1.3.0): si GPapers está abierto en este navegador, la extensión se lo entrega al momento (`app-puente.js` habla con la página; `extLocal` en `js/bandeja.js`), con el PDF, la captura y la versión para leer guardados en la copia local de GPapers. Si no has conectado Drive, lo guardado espera en la extensión (IndexedDB `gpapers-cola`) hasta que abres GPapers aquí; con Drive, la copia de Drive sigue siendo la que llega a tus otros dispositivos, y GPapers no la duplica.

## Entrar con Google
Google solo da acceso a las direcciones autorizadas del proyecto «Gestor de papers», así que la extensión abre una ventanita de la web de GPapers (`navegador/conectar.html`) que consigue el acceso y se lo pasa (por `puente.js`). Si GPapers ya está abierto y conectado en ese navegador, usa su acceso sin preguntar; si no, pide **Entrar con Google** (un clic). El acceso dura una hora.

**Opcional, para no tener que entrar cada hora**: en Google Cloud Console → APIs y servicios → Credenciales → el ID de cliente de GPapers → «URI de redireccionamiento autorizados», añade la dirección que sale en la extensión (⚙ → Avanzado). En Chrome es `https://agabhccdhabdhmoeifaigcphlpcjmooi.chromiumapp.org/`; la de Firefox sale en la misma pantalla. Con eso la extensión renueva el acceso sola, sin ventanas.

## Instalar
- **Chrome, Edge, Brave, Opera**: descomprime `gpapers-chrome.zip` en una carpeta que no vayas a borrar → `chrome://extensions` → activa «Modo de desarrollador» → «Cargar descomprimida» → elige la carpeta. Chrome no deja instalar archivos `.crx` que no vengan de la Chrome Web Store (salvo con una política de empresa), por eso se usa el .zip. Para que no haga falta el modo de desarrollador, se puede publicar en la Chrome Web Store (pago único de 5 $) subiendo el mismo .zip.
- **Firefox**: Firefox solo instala de forma permanente extensiones firmadas por Mozilla. La firma es gratis y no hace falta publicarla: en <https://addons.mozilla.org/developers/> → «Enviar un complemento» → «En tu propio sitio» → sube `gpapers-firefox.zip`; en unos minutos devuelve el `.xpi` firmado, que se instala arrastrándolo a Firefox. Sin firmar, se puede probar en `about:debugging` → «Este Firefox» → «Cargar complemento temporal…» (se quita al cerrar Firefox).

## Archivos
- `extension/`: el código. `leer.js` (lee la página), `fondo.js` (acceso a Google, Drive, PDF, icono y menú), `popup.*` (la ventana), `scholar.js` y `scholar-pagina.js` (Google Scholar), `puente.js` (con `conectar.html`), `app-puente.js` (con GPapers abierto en este navegador), `comun.js` (lo compartido).
- `conectar.html` y `conectar.js`: la ventanita para entrar con Google (se publica con la web en GitHub Pages).
- `empaquetar.py`: hace `dist/gpapers-chrome.zip`, `dist/gpapers-firefox.xpi` y `dist/gpapers-firefox.zip` (y, con `--clave`, `gpapers-chrome.crx` y el mismo dentro de `gpapers-chrome-crx.zip`). En GPapers, Instalar deja elegir cuál de los cuatro descargar. El manifiesto se genera aquí, uno para cada navegador. Sube `VERSION` en cada versión nueva.
- `clave-publica.txt`: fija el identificador de la extensión en Chrome. La clave privada (`gpapers-extension.pem`) **no** va en el repositorio; está guardada aparte y se usa para firmar el .crx.
- Pruebas: `node pruebas/prueba_extension.js [carpeta-de-capturas]` (Chromium con la extensión cargada; la revista, doi.org, CrossRef, Scholar, Google y Drive simulados).

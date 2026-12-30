# Registro de cambios

Lo más reciente arriba. Hasta la v39.53 estas notas estaban en el README; van de la más nueva a la más antigua (algunas rondas antiguas no tenían número de versión).

## GPaper para Word 0.68: cada bibliografía, con lo suyo

- **Con varias bibliografías, cada una lleva solo lo citado encima de ella**, desde la anterior. Lo que cites debajo de una ya no sube a ella: espera a la siguiente que pongas, y el panel lo avisa. También con citas en notas al pie o al final.
- **Se puede desactivar** en Documento → Bibliografías, y lo que elijas a mano (qué lleva una lista, la lista de una obra o de una cita) manda siempre.
- Con una sola bibliografía no cambia nada. Un documento que ya tenía varias sigue igual hasta que marques la casilla o añadas otra.
- Se actualiza solo: no hay que volver a instalar nada.

## GPaper para Word 0.67: citas seguidas

- **Varios papers en el mismo paréntesis**: escribe `@` o `;@` justo detrás de una cita, sin espacio, y el paper que elijas se une a ella: (García, 2021; López, 2019). También al insertar desde el panel con el cursor pegado a la cita. Si la cita estaba copiada en otro sitio, solo cambia esa.
- **Seguir escribiendo detrás de la cita**: el cursor sale de la cita al insertarla. Si Word lo deja dentro, lo que escribas detrás pasa solo al texto normal. En «Editar cita» hay un botón para salir.
- Se actualiza solo: no hay que volver a instalar nada.

## v0.67.3: elegir papers en la vista Lista con el panel abierto

- **En la vista Lista, con el panel derecho abierto, un clic vuelve a elegir el paper y otro clic cambia a otro.** El clic lo elegía y lo soltaba en el mismo momento, así que la fila no se quedaba marcada y la ficha no cambiaba. Otro clic en el que ya está elegido lo suelta, como en las tarjetas.
- Si el ratón se mueve un poco al hacer clic sin salir de la fila, el paper se elige igual. Antes se tomaba por un arrastre y no pasaba nada.

## v0.67.2: más rápida con bibliotecas grandes y retoques visuales

- **«Buscar duplicados», el resumen de anotaciones y Exportar abren entre dos y cuatro veces más rápido** con miles de papers. La lista pinta antes las portadas.
- En ventanas estrechas (tableta), el nombre del proyecto ya no queda debajo de los botones de la cabecera.
- El título de una tarjeta va siempre al lado de su portada: si era largo, saltaba debajo.
- Móvil: en la tabla ya no se corta el último botón de los papers con PDF, captura y relaciones, y «Cerrar» se queda junto al título al ver las notas o las relaciones de un paper con título largo.

## v0.67.1: lo que llega de la extensión se ve al momento

- **La referencia aparece enseguida**: con GPaper abierto, sale en la lista en cuanto pulsas Guardar, y el PDF o la captura se añaden solos cuando terminan de bajar. Antes no se veía nada hasta que el PDF estaba bajado y subido a Google Drive. Necesita la extensión 1.10.2.
- **Lo guardado como página web ya no parece perdido**: la sección lo contaba, pero la lista lo escondía sin decirlo. Ahora la lista dice cuántas webs hay ocultas y el aviso y la lista llevan un botón para mostrarlas. Si tiene un PDF o le cambias el tipo (a artículo, por ejemplo), sale siempre.
- **La nota de resumen y palabras clave ya no se repite** cuando el paper entra a la vez en dos dispositivos o al fusionar duplicados. Las repetidas que ya tengas se unen solas al abrir la biblioteca, salvo que hayas añadido o cambiado texto en ellas.
- **Las capturas se quitan con un botón ✕** en la ficha y en el editor (antes, solo desde el menú 🖼), y si hay repetidas, otro deja solo la última de cada web y día.
- Al pasar un paper de «Página web» a artículo u otra publicación, la dirección del sitio deja de salir como revista en la cita.
- Si borras un paper mientras su PDF aún se está bajando, ya no vuelve.

## Extensión del navegador 1.10.2: pegar y texto seleccionado

- **Pegar funciona siempre**: si abres la ventana y pulsas Ctrl+V sin tener el cursor en un campo, el texto va al buscador. Antes se perdía. Y lo que pegas o escribes ya no lo borra la selección de la página si esta llega un momento después.
- **El texto seleccionado se reconoce también en los PDF abiertos en Chrome y Edge**, dentro de marcos (iframes) y en los campos de texto, como en la extensión de Google Scholar. Lo seleccionado en un campo de contraseña no se lee.
- **Un PDF ya no se guarda como página web**: ni el que una revista enseña en un visor dentro de su página (OJS, por ejemplo), ni el que lleva el DOI en su dirección cuando doi.org no responde.
- **La referencia sale en GPaper al momento**; el PDF y la captura, después (con GPaper 0.67.1).

## v0.67.0: los procesos automáticos, revisados de punta a punta

### Los PDF y su DOI

- **El DOI de un PDF se comprueba con su título**: si en la primera página hay varios (el de un trabajo citado, el del tomo, el de quien financia), se queda con el que corresponde a lo que se lee. Si ninguno casa, la cita no se crea sola: el PDF se queda en «PDF por citar» y dice de qué trabajo es ese DOI.
- **DOI de revistas en castellano**: se leen los que llevan «issn.» dentro (OJS), los partidos entre dos líneas o entre dos tipos de letra y los pegados a «ISSN». Cuando CrossRef tiene el título en varios idiomas se compara con todos, y se guarda el del PDF.
- **Un PDF sin DOI ya no se queda vacío**: se leen título, autores, año y revista de su primera página, y avisa de que los revises. En los libros se busca el ISBN en Open Library.
- **Título, autores y año, mejor leídos en las revistas en castellano**: letras dobladas para simular negrita, apellidos en versalitas, nombres con la afiliación en medio, y títulos de los metadatos que en realidad son el de la revista o el de una sección. El año ya no sale del ISSN ni de un número de página.
- **Los PDF escaneados, sin texto**: se reconoce el de su primera página, en este ordenador. Se apaga en ⚙ → «Leer también los PDF escaneados».
- **Artículos sin bibliografía** (derecho, historia): sus notas al pie numeradas se leen como bibliografía, con sus llamadas en el texto. Si además hay una bibliografía final, se juntan las dos.
- **Bibliografías en castellano**: «Bibliografía citada», «Fuentes y bibliografía», listas que empiezan por el año, con el autor en una línea y sus obras debajo o con «____» en lugar del autor, y obras de los siglos XVI a XVIII.
- **Las referencias de un PDF**: mejor en listas a dos columnas, sin contar lo que va detrás («Conflict of Interest», «Received») y con los DOI que el PDF escribe con espacios. Un título corto ya no casa con el nombre de una revista, y los que no usan el alfabeto latino también se enlazan.
- **CrossRef**: pide las fichas de una en una y reintenta; si no hay conexión, lo dice en vez de «sin datos». Trae subtítulo, resumen, ISSN, número de artículo, editores y fecha, y ya no convierte actas u obras de consulta en «Página web».
- **Avisa si el DOI del PDF no es el de la ficha.**

### Importar

- **Una entrada mal escrita no arrastra a las demás**: con una llave sin cerrar en BibTeX o una referencia sin título en CSL-JSON entra todo lo demás, y se dice qué no se ha podido leer.
- **Formatos nuevos**: PubMed (`.nbib`), EndNote (`.enw`) y hojas `.csv`, también la que exporta GPaper. Y listas de DOI, PMID, arXiv o ISBN, y direcciones de editoriales con el DOI dentro.
- **Archivos que no están en UTF-8**: las tildes entran bien.
- **BibTeX**: `@string`, trozos unidos con `#`, entradas con paréntesis, `crossref`, notas, subtítulos, PMID y muchos más tipos y órdenes de LaTeX. **RIS**: resúmenes de varias líneas, notas y 20 tipos más.
- **El mismo título ya no basta para ser un duplicado** («Editorial», «Introducción»): si el DOI, los autores o el año son otros, es otro trabajo. Vale también para lo que llega de la extensión.
- Un ISBN con el dígito de control mal no se acepta.

### Exportar

- **BibTeX, RIS y CSL-JSON** pueden llevar etiquetas, resumen y notas, y vuelven a entrar sin perder datos.
- **Obsidian**: usa `aliases`, y dos papers cuyo nombre solo cambia en mayúsculas dan dos archivos distintos.
- **CSL-JSON**: el tribunal y el ECLI, cada uno en su campo; se conservan el subtipo, el director de tesis y la institución.

### Lo guardado

- **Lo que llega de la extensión se guarda aquí antes de borrarlo de Google Drive**: antes, cerrar la app en ese momento lo perdía.
- **Si el archivo JSON ha cambiado fuera** (Dropbox, OneDrive, otro ordenador), no se escribe encima: avisa y deja combinar los dos o guardar encima.
- **Copia diaria también con la app abierta varios días.**
- **«PDF por citar»**: pulsar dos veces «Citar» no crea dos papers, dos PDF del mismo DOI van a la misma cita y se usan los tres huecos de PDF. «Enlazar a ese paper» vuelve a dar su aviso con «Deshacer».
- **Las reglas de las secciones de bibliografía y «¿lo citaban tus PDF?»** se aplican también a lo importado, lo citado desde la bandeja y lo que llega de la extensión.
- **Artículos retractados**: se pueden comprobar solos una vez al mes; se activa en ⚙ y viene apagado.

### Extensión del navegador 1.10.1

- **Resultados sin DOI**: para dar por bueno el de CrossRef mira también el autor y el año, y prefiere el artículo a su preprint.

## v0.66.3: secciones en Word y nombre de la descarga

- **El panel de Word repara las secciones igual que la app**: si dos secciones habían quedado una dentro de la otra, si faltaba la sección madre o si había más niveles de los permitidos, el panel las leía sin arreglar. Una función suya se llamaba como la de la app (`secFix()`) y la tapaba; ahora es `citeSecFix()`.
- **La descarga de GPaper para Word se llama `GPaperWord.zip`**, como dice el aviso, y el aviso vuelve a salir traducido en inglés. Lo ya instalado sigue igual: la carpeta donde lo deja `instalar.cmd` no cambia.

## v0.66.2: estilos sin repeticiones

- **La página de cada subrayado, en la lista, se lee en el tema oscuro**: usaba un color que no existía y salía un gris pensado para el claro. La ✕ de las pestañas del panel derecho usa el rojo del tema.
- **Por dentro**: fuera 102 declaraciones que otra posterior pisaba siempre y tres selectores sin uso; los colores del tema, juntos al principio de `style.css`.

## v0.66.1: código repetido y sin uso, fuera

Solo por dentro: la app hace lo mismo que antes.

- **Una función donde había varias**: copiar al portapapeles (`copyText()` y `copyRich()`), copiar una cita (`copyCite()`), abrir un PDF para leerlo (`pdfDoc()`), descargar (`download()`), nombres de archivo (`fileName()`, `visSafe()` y `pjSafe()`), textos en expresiones regulares (`rxEsc()`), autores cortos (`zlAu()`), elegir un PDF (`docPick()`), buscar un paper para enlazarlo (`papFind()`), resaltar lo buscado (`markTxt()`), importar una referencia escrita (`vxRefImp()`), la palabra bajo el cursor del visor y su menú desplegable (`rdDrop()`).
- **Los nombres de los datos en el historial** salen de la misma tabla que los del editor, con sus excepciones.
- **Quitado lo que no se usaba**: `syPlain()`, `shOf()` y las variables que se guardaban y no se leían.
- **Configuración**: una mayúscula de más en la explicación del modo Sencillo.

## v0.66.0: arreglos de la revisión completa y funciones nuevas

### El editor no pierde nada al guardar

- **Lo que cambias fuera con el editor abierto se queda**: etiquetas, secciones, bibliografía, lectura, estrellas, relaciones, acciones en bloque, capturas y lo que llega de la extensión, de Word o de Google Drive. Antes, al guardar en el editor del panel derecho volvía lo de antes. Si lo mismo cambia en los dos sitios, gana lo escrito en el editor.
- **El editor y el visor del panel ya no cuentan como una ventana abierta**: un PDF soltado sobre otra tarjeta va a su paper (antes iba al que estabas editando), la sincronización sigue y responden Ctrl+K y Ctrl+Z.
- **Borrar un paper con su editor abierto** guarda lo escrito y cierra el editor; antes, al guardar, el paper quedaba en la lista y en la papelera. Si se borró en otro dispositivo, pregunta si recuperarlo.
- **Salir del editor guarda siempre**: Esc, «atrás» en el móvil, pulsar fuera, la ✕ de la pestaña o cambiar de proyecto. Para no guardar está el botón **Descartar**, con «Deshacer» en el aviso. Cerrar sin haber cambiado nada ya no cuenta como modificación.
- **Menús**: salen delante de la ventana abierta. Con el teclado salen junto a su botón, se recorren con ↑ ↓ Inicio Fin y, al cerrarlos, el foco vuelve al botón. Esc cierra solo el menú, no la ventana.
- **«Ordenar por modificación»** ve también la lectura, las estrellas, las etiquetas y las secciones cambiadas desde la lista.

### Tus datos, tus PDF y tu privacidad

**Textos**
- **«p < 0,05 y r > 0,3» ya no se queda en «p 0,3»**: ni al copiar una nota con su cita, ni en su vista previa, ni en Lecturas de Word, ni al importar resúmenes y títulos. Solo se quitan las etiquetas de verdad (`<sub>`, `<jats:p>`…).

**PDF y subrayados**
- **Elegir o soltar otro archivo** en un hueco con subrayados pregunta antes de perderlos.
- **Fusionar duplicados**: el PDF del otro paper pasa al hueco libre con sus subrayados, y las capturas se juntan. Si no cabe, lo dice antes; y siempre hay «Deshacer». El botón «Quedarme con este» no respondía al pulsarlo.
- **Quitar un PDF** ya no borra el archivo que usa la copia del paper en otro proyecto, y Ctrl+Z lo devuelve entero.

**Borrar**
- **Las preguntas de borrar** tienen «Cancelar» elegido (Intro no borra) y un botón rojo que dice qué hace. Borrar una copia de seguridad también pregunta.
- **«Olvidar la copia de sesión»** (Ayuda) borra de este navegador todo lo de GPapers, también el texto de los PDF, y cierra la sesión de Google Drive.
- **La limpieza diaria** incluye el texto reconocido, las bibliografías leídas, las capturas y lo de proyectos compartidos que ya no se usan. Configuración → Datos enseña también el texto reconocido y las capturas.

**Google Drive y autoguardado**
- **Cambiar el nombre de un proyecto** cambia el de su carpeta en «GPapers», en vez de crear otra. Si se lo cambiaste tú en Drive, se respeta.
- **Dos dispositivos que rehacen a la vez la copia completa** ya no se pisan: antes de escribir se comprueba que nadie la ha cambiado.
- **«No hay conexión con Google»** solo sale cuando es verdad.
- **Si Chrome retira el permiso del archivo**, el autoguardado se pone en pausa con un aviso y un botón, en vez de dar error con cada cambio.

### Lista, filtros y etiquetas

**Filtros**
- Las vistas guardadas recuerdan todos los filtros: también citados, retractados, sin relaciones, etiquetas de las notas, bibliografía y «dentro de los PDF».
- «Limpiar todo» quita también el filtro de bibliografía.
- Si un cambio deja un paper fuera de la búsqueda, desaparece de la lista en el momento.

**Etiquetas y secciones**
- Fusionar o borrar una etiqueta, sección o apartado ya no deja restos en las reglas, los filtros, el orden manual ni las posiciones guardadas, y la lista se pone al día.

**Copiar y pegar citas**
- «Copiado» solo sale si se ha copiado de verdad; si el navegador lo impide, lo dice.
- Una cita corregida a mano en la vista previa se copia con su formato (cursivas incluidas).

**Lista**
- Un botón para cada vista, con la actual marcada, en lugar de uno que iba pasando de una a otra.
- Títulos, chips de filtro y cabeceras de la tabla se usan también con el teclado, y los lectores de pantalla dicen si están marcados.
- Los nombres de los campos con ⓘ enfocan su campo, no la ayuda.
- El buscador enseña lo que admite: autor:, año: y #etiqueta.

**Otros**
- Si la URL está mal escrita, Guardar lleva a su campo, aunque esté en otra pestaña o plegado.
- Las propuestas de relaciones ya no pierden el sitio al marcar una.
- Al dejar un PDF en la bandeja, el aviso trae «Ver».
- Singulares y plurales bien escritos («1 paper», «queda 1 día»).

### Citas sin restos, fórmulas en los EPUB y símbolos en el resumen en PDF

**Citas**
- **Chicago, notas al pie**: sin fecha ponen «s.f.» en vez de una doble coma («El País, s.f., https://…»), y un artículo sin revista ya no deja un hueco.
- **Datos que faltan**: ninguna cita deja «Patent .», «En .» o «(, comunicación personal, )». Sin título, sale «[Sin título]».
- **Webs**: si el año no coincide con el de la fecha completa, manda el año, también en la bibliografía (antes salía uno en la lista y otro en el texto).
- **Estilos propios**: un editor que es una entidad ya no se cita como una persona («de Salamanca, U.»).

**Visor, EPUB y resúmenes**
- **Subrayado que cruza dos páginas**: cada página guarda solo su texto. Antes, las dos llevaban el texto entero y salía repetido en notas y resúmenes.
- **EPUB**: se ven las fórmulas (MathML) y los dibujos SVG. Los subrayados que ya tenías siguen en su sitio.
- **Resumen en PDF**: letras griegas y cirílicas, ő, ł, ≥, − y otros símbolos salen bien. Si queda algún carácter que no se puede escribir (chino, emojis), avisa y ofrece Word.
- **Menús del visor**: se cierran al pulsar fuera también después de escribir en ellos.

**Importar y exportar**
- **BibTeX**: acentos y letras de LaTeX (`{\v r}`, `\o`, `\l`, `\aa`…), `\emph{…}`, `\%`, `~` y `--`. Los enlaces y los DOI se dejan como están.
- **CSL-JSON**: lleva y recoge la abreviatura de las leyes y sentencias.
- **Claves de cita nuevas**: se saltan «para», «sobre», «with» y otras palabras vacías. Las claves ya fijadas no cambian.
- **De madrugada** se guarda la fecha de aquí, no la del día anterior.

**Extensión del navegador**: con el motor de citas y de importar de esta versión.

### Arreglos en Word y en la extensión

**Word**
- **Buscar sin acentos**: «garcia» encuentra «García», en Citar y en «Añadir una obra sin citarla».
- **Cambiar de proyecto sin conexión** ya no deja los papers del anterior con el nombre del nuevo: usa la copia guardada del nuevo y, si no la hay, sigue en el de antes y lo dice.
- **Deshacer «Quitar la cita»** la deja en su sitio, con su lista, su nota al pie y tu texto si la habías cambiado a mano. En un Word sin marcadores (anterior a WordApi 1.4) vuelve donde esté el cursor.
- Un documento con «%» en el nombre («Tesis 100%.docx») conserva su nombre, y la casilla «Cita a otro autor» sale junto a su texto.

**Extensión del navegador 1.9.0**
- **La versión para leer** guarda también las tablas y el texto que va directamente en un `<div>` o una `<section>`.
- **Filtros**: «Desde el año» y «Solo artículos de revisión» se apagan en los buscadores que no los tienen (arXiv y DOAJ, los dos; CrossRef, las revisiones), y el registro de consultas solo apunta los aplicados.
- Un «%» suelto en un DOI ya no impide leer la página, y si falla un buscador el aviso dice cuál.
- Ventana: el texto del HTML ya no se corta y, con avisos largos, la cabecera y el botón de guardar siguen a la vista.

### Arreglos del panel derecho y del móvil

**Panel derecho**
- El editor ya no se sale por la derecha cuando el panel es estrecho: el DOI va en su propia fila y las seis pestañas caben en una.
- La ficha enseña y deja añadir **año original, designación (rango o tipo de resolución), función del autor, usuario y abreviatura**.
- Una URL sin «http» se ve (como texto) y se puede corregir.
- La cabecera de la ficha llega de lado a lado, «Citado por» se explica una sola vez y los textos de ayuda de los buscadores ya no se cortan.

**Móvil y visor**
- Las propuestas de relacionados se leen: el texto a lo ancho y el desplegable debajo.
- «Ajustes del visor» ya no monta unos textos sobre otros.
- En la vista «Lista», las franjas llegan al borde y ☑ se queda en su fila; en el gestor de secciones, 🗑 no cae a otra línea. Los botones de vista, Columnas, Sección, Etiquetas y ☑ caben en una fila desde 360 px.
- A pantalla completa, «Página 1 de 3» ya no tapa los botones, y «✏ Lápiz» está alineado con el resto del menú.

### Iconos y textos en inglés

- **Iconos en los botones azules:** con «Color» y «Color suave», 💾 Guardar, Word, «Abrir todas las notas» y los demás salían casi del color del botón. Ahora toman el color del texto.
- **Iconos nuevos** para los emojis que aún salían con el dibujo del sistema: tipos de documento de la vista «Lista», persona y entidad, «Detalles», gestos y opciones del visor, duplicados, copias, compartir, Instalar y ayuda.
- **Un icono por función:** duplicados y copias de seguridad tienen el suyo; «Software» y «Reseña» ya no usan los de Guardar y Buscar; marcadores, «Página a página» y «Doble página» se ven igual en PDF y EPUB.
- **Word y la extensión** usan los mismos iconos que la aplicación.
- **Accesos directos** de la app instalada, cada uno con su icono.
- Sin dibujos donde el navegador no puede ponerlos (desplegables y cuadros de búsqueda).
- **En inglés:** los avisos de varias líneas (salir o borrar un proyecto compartido, cerrar sesión, restaurar una copia…) ya salen traducidos, igual que los textos que faltaban, y las fechas y números se escriben al estilo inglés.

### Completar, exportar y llegar antes a todo

**Completar y actualizar**
- **Completar varios papers a la vez**: selecciona papers y pulsa «🔎 Completar datos…» (o Ctrl+K). Busca en CrossRef por el DOI o el título, propone solo los campos vacíos y nada cambia hasta que lo aplicas.
- **Preprints ya publicados**: «📰 Buscar preprints ya publicados» (Configuración → Datos, o Ctrl+K) encuentra la versión publicada y ofrece sus datos. Lo encontrado solo por el título sale sin marcar.

**Importar y exportar**
- **«Todos», «Ninguno» y «Solo los nuevos»** en la vista previa de Importar.
- **Exportar a CSV** para Excel y otras hojas de cálculo, con secciones, etiquetas, lectura y la cita. «Copiar» lo deja listo para pegar en celdas.

**Papelera, copias y documentos**
- **Días de la papelera**: 5, 15, 30 o 90, en la propia papelera o en Configuración.
- **Borrar una copia de seguridad** se puede deshacer.
- **Un tercer PDF o EPUB por paper**, para el material suplementario. Desde la bandeja y la extensión se siguen llenando solo los dos primeros.

**Teclado**
- **Ctrl+K** cambia de proyecto y de tema, muestra u oculta el panel derecho y abre todas las notas.

### Tabla de revisión bibliográfica

- **Tabla de revisión**: una fila por paper y una columna por sección o por etiqueta de nota, con lo que ya tienes escrito en las notas. Está en «Exportar citas», en «Exportar ▾» de todas las notas y con Ctrl+K.
- Se elige qué papers entran (seleccionados, visibles, todos o citados), el orden, las columnas, si van tus notas, las del PDF o todas, y si salen los papers sin notas. Lo elegido se recuerda.
- **Word (.docx)**: en apaisado, con la cabecera repetida en cada página y el formato de las notas. Con más de 6 columnas, se reparten en varias tablas.
- **CSV**: autores, año, título, revista, DOI y una columna por sección o etiqueta, para Excel, Hojas de cálculo de Google o LibreOffice.
- ✎ en cada nota de la tabla abre el editor en esa nota.

### La cita, los relacionados y las etiquetas, en la ficha

- **Cita**: el panel «▥ Ficha» enseña la cita en tu estilo principal, con botones para copiarla (con cursiva) y para copiar el DOI y la clave. Si el paper aún no tiene clave, se crea y queda fija.
- **Relaciones**: «Cita a», «Citado por» y «Relacionados», con un clic para pasar a la ficha de cada uno. Desde ahí se abren también su tipo, nota y páginas, y el editor para añadir o quitar.
- **Etiquetas**: «✎ Etiquetas» las enseña todas; un clic en cada una la pone o la quita, también en el editor si está abierto. Con más de ocho sale un buscador.
- **Buscar PDF en abierto**: en los papers sin documento, pregunta a OpenAlex si hay una versión gratuita y da el enlace, que se puede guardar como URL. El PDF se descarga en esa web y se sube a mano.
- **Seguir**: cada documento dice por dónde vas («p. 12 de 30») y se abre ahí, no solo el último que abriste.

### Detalles sueltos y contraste

- **Un solo nombre:** la app se llama «GPaper» en la cabecera, la pestaña, la app instalada y sus textos.
- **Visor y anotaciones:** «la citada en Word» solo sale al venir de Word; los tachados y las líneas se exportan con su nombre; «Traducir» va al idioma de la app y en voz alta se puede elegir la voz; en el Markdown de Obsidian, el subrayado de las notas sale como `<u>`.
- **Arreglado:** capturas (imagen y PDF por separado), restos al dejar de compartir, EPUB subido a Drive como PDF, descargas grandes en Safari, texto en chino o japonés al buscar en los PDF y la privacidad, que ya nombra las webs que abre el visor.
- **Ayuda y nombres:** el tema «Añadir, leer y buscar» sale en el índice; la pestaña se llama «Clasificar»; «APA 7» sin «Variante 1».
- **Ventanas:** «Cerrar ✕» arriba en Relaciones de…, Papelera, Notas del paper e Importar; la explicación del gráfico, en una columna; barras de avance con fondo; atajos como «Alt+Mayús+↑»; asistente con la opción elegida sin desteñir, un solo «Recomendado» y las cuatro vistas.
- **Contraste:** etiquetas, avisos y textos secundarios más legibles, sobre todo en oscuro.

### Word, la extensión y VS Code en inglés

Los tres siguen el idioma de tu Word, tu navegador o tu VS Code (español, catalán, gallego y euskera ven el español; los demás, el inglés) y se puede elegir a mano. Fechas y números, en el mismo idioma. Tus datos (títulos, notas, secciones, proyectos) no se traducen, y lo que se escribe en el documento sigue el idioma de sus citas.

- **Word**: el panel, la ventana de búsqueda, la de entrar y los avisos. Se elige en Ajustes → «Idioma del panel». La **cinta** también está en inglés, pero la lee Word del manifiesto (1.6): hay que volver a ejecutar `instalar.cmd`.
- **Extensión del navegador 1.10.0**: la ventana, el menú del clic derecho, el icono, el botón de Google Scholar y la página para conectar. Se elige en ⚙ → «Idioma de la extensión».
- **VS Code 0.5.0**: avisos, menús, comandos y ajustes. Se elige en Ajustes → GPaper → Idioma; los nombres de los comandos van siempre en el idioma de VS Code.
- **Arreglado en Word**: con las citas en inglés, una obra sin año salía «García (3.d.)» en vez de «García (n.d.)».

### La cita de cada subrayado, también en el panel de Anotaciones

- **El menú del subrayado, en el panel 💬 Anotaciones** (PDF y EPUB): al pulsar una fila, el texto va a su sitio y el menú se despliega ahí mismo, con el color, el comentario, «Cita a otro autor», la página y «❝ Copiar con su cita». En el móvil lo despliega la flecha, sin cerrar el panel.
- **Se ve cómo se citará cada uno**: la lista enseña debajo del texto su cita (Smith y Jones, 2010, citado en García et al., 2024, p. 45) y la página impresa.
- **La ventanita sobre el texto lleva las mismas opciones.** Lo que cambias en un sitio se ve en el otro.
- Los cambios se guardan en el subrayado sin copiar nada; solo copia el botón ❝. Los usan también «Copiar» varias a la vez, las notas, el resumen, Anki y Word.
- En los subrayados antiguos, la cita y la página se calculan al enseñarlos y solo se guardan si cambias algo o los llevas a las notas.
- Al alargar o acortar un subrayado, su página y el autor citado se ponen al día, si no los habías cambiado a mano.
- Arreglado: en un EPUB, si el número de página coincidía con el del capítulo, no se guardaba.

## v0.53.0: extensión en local, y Word y VS Code al día

**Extensión del navegador 1.8.0**
- **Funciona en local**: sin Google Drive, y también con GPaper abierto desde `localhost` o desde un archivo de este ordenador (la primera vez pregunta si usarlo). Con GPaper cerrado recuerda tus secciones, etiquetas y lo que ya tienes, y dice cuántos guardados esperan.
- **Las citas las hace GPaper**, con tu estilo principal, sus Detalles y tus estilos propios; ya no dependen de doi.org (salvo Harvard).
- **Nuevo**: ✎ Corregir los datos antes de guardar, aviso de lo que falta para tu estilo, Deshacer, Abrir en GPaper, «❝ Copiar con su cita» en el clic derecho, elegir sección y etiquetas también en los buscadores, y aviso de versión nueva.
- **Arreglado**: sin Drive, el HTML guardado de una web no llegaba a GPaper, y un archivo de más de 40 MB se perdía.

**Word**
- **Revisar** dice qué datos faltan para el estilo del documento, y **Completar** los corrige sin salir de Word (GPaper los recoge al sincronizar).
- **Lecturas**: nombres de tus colores, solo los subrayados sin usar, insertar varios de una vez, y la nota «Anotaciones del PDF» ya no repite los subrayados.
- **Detalles del estilo** para cada documento, y los papers **relacionados** con el que acabas de citar.
- **Arreglado**: las citas en notas al pie no contaban en Documento ni en Revisar, y «Quitar el complemento» se confirma con un segundo clic.

**VS Code 0.4.0**
- También para **LaTeX y Markdown**.
- **Nuevo**: insertar tus subrayados y notas con su cita, abrir el PDF por la página citada, cambiar una cita y revisar el documento. En Configuración → Typst, «Toda la biblioteca en la carpeta» lo deja listo sin Word ni Drive.
- **Arreglado**: avisos falsos en código, comentarios y etiquetas de otros archivos; acentos de LaTeX y fechas de biblatex en los `.bib`.

## v0.52.0: el buscador de «Todas las notas» ocupa menos

- **Filtros desplegados, a la mitad o menos:** cada desplegable lleva su nombre dentro, sin una etiqueta encima, y caben dos o tres por fila. En un panel de 420 px la zona fija de arriba pasa de 332 a unos 160 px; en uno de 300 px, de 448 a menos de 190.
- **Empiezan plegados:** el botón «Filtros ▾» muestra u oculta el cuadro (▴ cuando está abierto) y ya no se queda abierto de una vez para otra. Los filtros elegidos sí se recuerdan y, plegados, se ven como chips con ✕; desplegados se ven en su propio desplegable, en azul.
- **Cabecera más baja:** el recuento («5 papers · 10 notas») va junto al título y el buscador es tan alto como sus botones (de 110 a 71 px sin filtros). En un panel estrecho, «Exportar» se queda en un icono para dejar sitio a la búsqueda.

## v0.50.0: secciones, notas generales y adjuntos, también en la ficha

- **Secciones**: «✎ Secciones» en el panel «▥ Ficha» enseña todas; un clic en cada una la pone o la quita.
- **Notas generales**: tienen su propio bloque en la ficha (antes solo salían si no había resumen) y se editan ahí con la misma barra de formato, plantillas y enlaces que en el editor. Esc, Ctrl+Intro o un clic fuera guarda; «Cancelar» las deja como estaban.
- **Adjuntos**: «+ Subir PDF o EPUB» (o soltar el archivo ahí) y ✕ para quitar uno, con «Deshacer». Si tiene anotaciones, pregunta antes.
- Todo pasa también al editor si está abierto con ese paper. Si el editor tiene cambios sin guardar en las notas generales, se sigue en él para no perderlos.

## v0.49.0: línea fija entre la vista previa del PDF y la ficha

- Panel «▥ Ficha»: una línea de lado a lado separa la vista previa del PDF de los datos. Con 📌, esa línea se queda fija y marca el tope donde desaparece el texto al desplazar la ficha, con la vista previa arriba o abajo. Antes, los títulos parecían cortados por un fallo.

## v0.48.0: chincheta en la vista previa del PDF

**📌 Fijar la vista previa** en el panel «▥ Ficha»: la chincheta de su esquina la deja quieta mientras se desplaza el resto de la ficha; otro clic la suelta. Funciona con la vista previa arriba (se fija debajo de la cabecera) o abajo (se fija al pie). Fijada, ocupa como mucho el 40 % del alto de la ventana, para dejar sitio a los datos. Se recuerda en cada navegador, como el ancho del panel.

## v0.47.0: editar los datos en la propia ficha

- **Panel «▥ Ficha»**: un clic en un dato (o en su ✎) lo edita ahí mismo, sin abrir el editor: tipo, título, autores, año, revista, páginas, DOI, URL, fechas, clave de cita… Intro o un clic fuera guarda; Esc cancela. «+ Añadir un dato» rellena los que faltan, según el tipo.
- Es el mismo guardado y las mismas comprobaciones que en el editor (título obligatorio, clave sin repetir, URL válida, «Nombre Apellidos» → «Apellidos, Nombre»), y se puede deshacer. Las citas editadas a mano no cambian.
- Con el editor abierto en ese paper, lo cambiado en la ficha pasa también a su borrador. Lo mismo con la valoración y el estado de lectura: antes, al guardar el editor volvían los de antes.

## v0.45.0: copiar con su cita, «citado en» y citas del texto mejor leídas

**❝ Copiar con su cita**: selecciona texto en el PDF o en el EPUB y pulsa ❝ (o la tecla Q). Se copia «texto» (García et al., 2024, p. 45), con el estilo principal y listo para Word, LaTeX, Typst o Markdown. También desde un subrayado ya hecho y desde una nota.

- **Citas de segunda mano**: si el texto copiado cita a otro autor, sale (Smith y Jones, 2010, citado en García et al., 2024, p. 45), sin la marca original («[12]», el número volado o «(Smith, 2010)»). Cada estilo a su manera: MLA «(Smith citado en García 45)», Chicago en nota con la referencia entera, UNE «citado por», y en inglés «as cited in», «quoted in» o «qtd. in». En los numéricos (Vancouver, IEEE) las guías no lo tratan: se usa la convención «Smith (2010), citado en [3, p. 45]».
- **La tarjeta** que sale al copiar enseña lo copiado y deja cambiarlo: quitar o poner «Cita a otro autor», elegir otra referencia de su bibliografía, escribir el autor y el año a mano, y cambiar o quitar la página. Cada cambio vuelve a copiar.
- **Página impresa**: la de la revista (p. 45), no la del archivo (p. 1), cuando se puede leer en la cabecera, en el pie o en el campo «Páginas».
- Los subrayados nuevos guardan la página impresa y a quién citan; lo usan las notas, el resumen de anotaciones, Anki y el complemento de Word.
- 🎛 Detalles: «citado en» o «como se citó en».

**Citas y bibliografía**, medido con 95 artículos de PubMed Central (50 para ajustar y 45 aparte, solo para comprobar):

- **PDF**: en todos se detectan al menos el 80 % de las citas del texto (antes, en 18 de los 50 primeros); mirando además que cada cita lleve a su referencia, en 90 de 94. Se usan los enlaces internos del PDF; se leen bibliografías sin números, con sangría, con los números en su columna o seguidas de un apéndice; «2020a» y «2020b»; citas partidas entre dos líneas, y tildes sueltas.
- **EPUB**: lo mismo que en el PDF. Las citas del texto, enlazadas o no, salen en azul; al tocarlas sale su referencia; hay pestaña 📚 Referencias, y las obras que ya tienes se pueden enlazar como «cita a». Vale con una bibliografía por capítulo.

**Complemento de Word**: los subrayados que citan a otro autor entran con «citado en», con una casilla para quitarlo. También al citar («＋ prefijo, citado en…»), al editar una cita puesta y con `[Smith, 2010, citado en @clave, p. 45]`. Cambia con el estilo, funciona en notas al pie y se conserva al exportar a Typst y LaTeX.

**VS Code** (0.3.0): «GPaper: citar de segunda mano» pide el autor, el año y dónde lo has leído, y escribe `Smith (2010), citado en @garcia2020[p. 45]`.

- Arreglado: en el móvil no se veía el panel del EPUB (anotaciones, índice y, ahora, referencias), y los enlaces de un EPUB ya no parten las palabras al final de la línea.

## v0.44.0: repaso completo de los estilos de cita y submenú «Detalles»

**🎛 Detalles**: un desplegable con lo que se puede poner, quitar o cambiar en cada estilo. Está en la pestaña Cita (debajo de cada cita), en Exportar y en Configuración, y vale también para Word. «Volver a lo de serie» lo deja como estaba. Las variantes de un estilo (APA, Vancouver, Chicago, UNE) salen aquí: en los selectores, cada estilo sale una sola vez.

- **APA 7**: fecha completa «(2020, 4 de marzo)» o «(4 de marzo de 2020)», «y» o «&», la palabra «Artículo» antes del número de artículo. Congresos con todos sus días, ponencias en actas como capítulo, y sin repetir la editorial o el sitio cuando es la propia autora.
- **Chicago**: 18.ª edición de serie (sin lugar de edición; con más de 6 autores, 3 y «et al.»). La 17.ª se elige en Detalles.
- **IEEE**: «doi: …», meses abreviados, «Art. no.» y fecha de acceso en las webs.
- **Vancouver**: mes de los artículos, sin espacio entre la fecha y el volumen, congresos con sus fechas.
- **MLA**: enlace y fecha en la legislación, versión y repositorio en los conjuntos de datos, patentes con su país.
- **UNE-ISO 690**: según la guía de la Universidade da Coruña. ISBN e ISSN, preprints, vídeos en línea con su distribuidor, traductor, editores, volumen y director de la tesis; el volumen, sin negrita.
- **Autores**: persona o entidad, autor por autor, con un clic en la ficha. Entidades con comas en el nombre («Ministerio de Sanidad, Consumo y Bienestar Social»), sufijos Jr. y III, y libros editados con los editores en el lugar del autor (en la lista, en el texto y al ordenar).
- **Tipos nuevos**: preprint, artículo de magacín, reseña y entrevista publicada. **Campos nuevos**: traductores, editores en libros y congresos, edición y volumen en capítulos, colección en libros, número de artículo, último día del congreso, director de la tesis y estado («en prensa», «publicado antes en línea»).
- Citas en inglés: tipo de tesis y designaciones traducidos; comillas dentro de un título entre comillas, simples.
- Avisos: qué dato importante falta para el estilo elegido; en Exportar, los de tipos poco cubiertos van plegados.
- Al pasar de «Libro» a «Capítulo» (o al revés), la editorial va a su campo.
- BibTeX, RIS, CSL-JSON y CrossRef traen y llevan los campos y tipos nuevos.
- Las citas editadas a mano no cambian.

## v0.43.0: más rápida con bibliotecas grandes y repaso visual

**Velocidad** (medido con 1000 papers de prueba, en un ordenador y en un móvil simulado con el procesador 4 veces más lento):

- **Notas:** abrir la vista pasa de 1,2 s a 0,07 s en el ordenador y de 5,5 s a 0,2 s en el móvil. Las notas se pintan por partes y las demás salen al bajar; el buscador espera a que pares de escribir (antes, cada letra lo repintaba todo).
- **Lista agrupada por secciones:** de 0,9 a 0,3 s, y de 4 a 1,3 s en el móvil. Las etiquetas solo se miden en las tarjetas que se ven.
- **Gráfico de relaciones:** abrir Opciones o tocar la leyenda ya no recalcula las posiciones (de 160 a 60 ms; en el móvil, de 750 a 310 ms).
- **Pellizcar en el PDF:** durante el gesto se estira lo ya dibujado y la página se vuelve a dibujar al soltar. Antes se redibujaba en cada movimiento.
- **Exportar** con más de 300 papers abre la ventana al momento y prepara las citas después. Notas y el gráfico vacían su contenido al cerrarse.

**En el móvil:**

- Las tarjetas del panel Anotaciones del PDF ya no se aplastan ni se montan unas sobre otras.
- Notas, Relaciones, Secciones y Ayuda usan todo el ancho, con una sola ✕. El menú no aparece desplegado un instante al arrancar.
- El menú de los seleccionados, la barra inferior, el buscador del PDF y las herramientas a pantalla completa caben en pantallas de 320 px.

**En el ordenador y la tableta:**

- En ventanas de menos de 1000 px, la barra lateral se pliega mientras el panel derecho está abierto, y vuelve al cerrarlo.
- Relaciones: la ficha ya no tapa el nodo elegido; la Matriz sale a su tamaño, con los títulos en el color del texto y un punto del color de la sección.
- Tabla: el título conserva un ancho legible. Las secciones y etiquetas blancas o negras se distinguen del fondo, en claro y en oscuro. Más contraste en los textos grises, las estrellas y los iconos.
- Pruebas nuevas en prueba_principal (notas por partes, ventanas vacías al cerrar, exportar) y prueba_visor (pellizco y buscador a 320 px).

## v0.42.2: iconos de las citas en los cinco estilos

- Los emojis nuevos de las citas (🔵 Quitar el azul, 🩺 PubMed) y el 🪪 de la tarjeta de la referencia no tenían dibujo propio y salían como emoji del sistema. Ahora tienen su icono en los cinco estilos (Color, Tipo emoji, Duotono, Contorno y Color suave).

## v0.42.1: las citas detectadas se ven en azul

- Las citas del texto que el visor reconoce se pintaban con un fondo casi invisible (sobre todo en el móvil). Ahora el texto de la cita sale **en azul**, como un enlace, con un fondo suave y una raya debajo; en modo noche, en azul claro.
- **Quitar el azul** sin perder las citas: «🔵 Quitar el azul» en la pestaña Referencias o «🔵 Marcar en azul las citas del texto» en ⚙ Ajustes del visor (se recuerda en el dispositivo). Sin marcar siguen funcionando: clic para ir, clic derecho para verlas.

## v0.42.0: citas del texto como enlaces y bibliografías a varias columnas

- **Bibliografías a tres columnas (o más).** El visor solo sabía partir una página en dos columnas; en una bibliografía a tres (como las del NEJM) mezclaba líneas de columnas vecinas y se perdían referencias (60 de 75 en un artículo de prueba; ahora 75 de 75, limpias). Las columnas se buscan por franjas (una página con el texto a dos columnas y la bibliografía a tres), y las líneas que juntaban trozos de dos columnas con un hueco estrecho se parten. Mejora también «Columna a columna», el texto adaptado y el índice sacado del texto.
- La lectura de la bibliografía quita las **cabeceras y pies que se repiten** («Downloaded from…», el número de página), no corta una referencia que sigue en la columna siguiente, acepta «1)», «(1)» y «1 Autor…» y sigue el orden de los números. Las bibliografías guardadas con el lector anterior se vuelven a leer al abrir el PDF (`rv: 2`).
- **Aviso de huecos:** si la lista está numerada y falta algún número, la pestaña Referencias lo dice («73 de 75 referencias · faltan 18 y 39»).
- **Citas del texto como enlaces** (función nueva del visor Completo, «🔗 Citas del texto como enlaces»): números volados (¹, ¹⁰⁻¹⁴, ¹·²·¹⁷), «[12]», «(4)» y «(García, 2020)», «García y López (2020)», «Smith et al., 2020a» salen subrayados con puntos. **Clic:** a la referencia, con «↩ Volver». **Clic derecho** (o un toque con el dedo): la tarjeta de la referencia; en un rango, todas. Sin confundir exponentes (10²), afiliaciones de autores, «Fig. (2)», «f(1)», listas «(1) …» ni años; el estilo de cada documento se elige por lo que más aparece (ideas del lector de Zotero, sin su código).
- **Búsqueda rápida** de una referencia: en la tarjeta y con 🔎 en cada fila de la pestaña Referencias (Google Académico, PubMed, Google, CrossRef, el DOI si lo trae, y copiar la referencia).
- Pestaña Referencias: **caja para filtrar** (autor, año, palabra), **‹ ›** para saltar por los sitios donde se cita cada referencia y cuántas veces, y «citada en p.» cuenta también los volados y «(n)».
- Arreglos: el panel de Referencias abierto mientras se abría otro PDF dejaba la bibliografía vacía; al girar una página se volvía a usar el texto medido sin girar.
- Pruebas: nueva prueba_citas_pdf (25, con dos PDF que hace pruebas/hacer_pdf_citas.py); prueba_relaciones al día.

## Extensión: clave de firma nueva

- La clave privada antigua de la extensión se perdió, así que hay una nueva (`navegador/clave-publica.txt`). **El identificador en Chrome cambia** a `nhbadmkaafllgfbjnkbabkkjflgpjoob` (antes `agabhccdhabdhmoeifaigcphlpcjmooi`), también en el .zip para «Cargar descomprimida». Quien la tenía instalada: quitarla y cargar la nueva (hay que volver a conectar con Google).
- El servidor de sesión tiene que aceptar volver a `https://nhbadmkaafllgfbjnkbabkkjflgpjoob.chromiumapp.org/`; mientras no lo haga, «Conectar» no termina con el servidor.
- `.crx` firmado con la clave nueva (1.7.0, logotipo nuevo) en `navegador/dist`. La clave va en el secret `GPAPERS_EXTENSION_PEM` para el flujo «Extensión .crx».

## Complemento de Word 1.5 y .crx firmado al día

- **Word: el panel vuelve a abrirse en la barra lateral.** Con el dominio `gpaper.es` activo en GitHub Pages, `rmalump.github.io/GPapers` redirige allí; `gpaper.es` no estaba entre los `AppDomains` del manifiesto y Word abría el panel en el navegador. Los dos manifiestos (`manifest.xml` 1.5.0.0 y `manifest-basico.xml` 1.1.0.0) cargan ya todo desde `gpaper.es` y lo tienen entre sus dominios (sigue la dirección antigua). Quien lo tenía instalado: descargar el zip de nuevo y ejecutar otra vez `instalar.cmd`.
- **Extensión: el .crx firmado se había quedado en la 1.3.0** (icono antiguo y sin la dirección gpaper.es, por eso no conectaba con Drive). Nuevo flujo **«Extensión .crx»**: con el secret `GPAPERS_EXTENSION_PEM`, rehace y firma el .crx en cada cambio de la extensión en main y lo guarda en `navegador/dist`.

## v0.41.0: relaciones entre papers desde la bibliografía del PDF, tipos y un gráfico nuevo

- **«Cita a» desde el PDF.** En el visor completo, la pestaña **📚 Referencias** empareja cada referencia con tu biblioteca (DOI, arXiv, título con autor o año; verde si es segura, amarillo si es dudosa), dice **en qué páginas se cita** y añade un **🔗** por fila y «🔗 Enlazar N como «cita a»». **✓ Abrir** sigue igual. Quitar una la recuerda para no proponerla otra vez (`relNo`). Las referencias autor-año («Lopez y Ruiz (2018)») también se detectan al pasar el ratón.
- **Al abrir un PDF** propone las «cita a» que faltan; en Configuración → Lectura y PDF → «Relaciones entre papers» se elige Preguntar (por defecto), Enlazar solas las seguras o No hacer nada. Se apaga entera con la función del visor «🔗 Relaciones «cita a» desde la bibliografía del PDF». **Al añadir un paper**, si tus PDF ya lo citaban, propone el enlace al revés.
- **📄 Buscar en tus PDF** lee de una vez la bibliografía de todos los PDF del navegador (con «Parar») y abre la ventana de propuestas: las seguras marcadas, las dudosas sin marcar y con el motivo. **📚 Lo que te falta** lista lo que citan dos o más de tus PDF y no tienes, con ➕ (CrossRef) que lo deja citado por esos papers.
- **Bibliografías guardadas en el navegador** (IndexedDB, `lcbib:`), para no releer los PDF. Opcional (Configuración → Datos y Drive): **«Guardar en mi Google Drive las bibliografías leídas de los PDF»**, en un archivo aparte de la carpeta oculta (`gpapers-bibs.json`, uno por proyecto), que otros dispositivos fusionan.
- **Tipos, origen, nota y páginas de cada relación** (`relMeta`): relacionados (mismo tema, se complementan, se contradicen, versiones, misma serie) y cita a (se apoya en, amplía, critica, usa su método, replica, responde a, lo resume). Nueva ventana «🔗 Tipo, nota y páginas…» en la ficha; cada página abre el PDF ahí.
- **💡 Sugerencias** sin internet: referencias en común, citados juntos, mismos autores, citados en el mismo documento de Word, palabras raras en común y versiones del mismo título.
- **Gráfico nuevo** (js/grafo.js): ya no se amontona con muchos papers (antes, con 250 y «Incluir los que no tienen relaciones», 242 caían en 12 puntos). Grupos conectados separados y los sueltos en una rejilla aparte; nombres que no se pisan; zoom con rueda y pellizco, mover el fondo y los puntos, soltar uno sobre otro para relacionarlos; vistas Fuerzas, Línea temporal, Columnas por grupo y Matriz; color por sección, etiqueta o lectura con leyenda; foco en un paper y sus vecinos; buscador; ficha al lado; pantalla completa; exportar PNG o SVG.
- En la lista: filtro **🔗 Sin relaciones** y orden **Más citado en tu biblioteca**. Ayuda nueva «Relaciones», privacidad actualizada y traducción al inglés.
- Pruebas: nueva prueba_relaciones (41, con dos PDF de ejemplo: referencias numeradas y autor-año); prueba_principal cuenta 18 temas de ayuda.

## v0.40.93: guardar el HTML de la página desde el navegador (extensión 1.7.0)

- **Extensión 1.7.0: 🌐 el HTML de la página**, además de la captura en imagen y PDF. Al guardar una web, la extensión guarda la página en **un solo archivo .html** tal como se ve (con lo que ha dibujado su JavaScript y lo escrito en los formularios, sin contraseñas), con sus **estilos dentro** (también los de otro sitio, que baja la extensión), las **imágenes dentro** (hasta unos 40 MB) y **sin scripts** ni atributos `on…` ni enlaces `javascript:`, con una política que no deja ejecutar nada. Casilla «🌐 Guardar también el HTML de la página» en la ventana (también en «Solo la captura», para enlazarlo a un paper que ya tienes) y en ⚙; el clic derecho y Alt+Mayús+S lo usan según ⚙. Código en `navegador/extension/captura.js` (`capHtmlPagina`, `capturaHtml`).
- **En GPaper**, el menú **🖼 Captura** suma «🌐 Abrir el HTML guardado» (en otra pestaña, limpiado otra vez por `shotHtmlSafe`) y «⬇ Descargar el HTML»; la ficha, un botón «HTML». Cada captura recuerda qué tiene (`f`: imagen y PDF, HTML o todo); las de antes siguen igual. Con la copia en el Drive normal, el .html también va a la carpeta «GPapers».
- Pruebas: prueba_extension pasa a 143 (el HTML con estilos de otro sitio, imagen dentro, el campo escrito y sin scripts; abrirlo desde GPaper).

## v0.40.92: la barra lateral (modo Carpetas) se reparte a tu gusto; estadísticas de lectura

- **La raya entre las secciones y lo de abajo** va ahora a la par del ratón y llega casi de arriba abajo. Antes la parte de cada una se medía sobre toda la barra (con el menú y el buscador) y el árbol solo crecía hasta lo que necesitaba: pasada la mitad ya no se movía.
- **Lo de abajo (Filtros, Orden, Vistas…) se compacta antes de sacar la barra de desplazamiento**, en tres pasos: primero más apretado; luego chips más pequeños y sin el número; por último las etiquetas y la lectura en una fila que se desliza de lado (con un difuminado al final) y el orden en una línea («+» para añadir criterio).
- **El menú ⋯ de la barra** se queda fijo a la derecha de la barra al marcar opciones (antes saltaba a donde hacías clic).
- **Repaso de subrayados y Estadísticas de lectura**: la casilla de ⋯ y la de Configuración son la misma; al activarlas sale su botón en la barra (las estadísticas, aunque aún no haya lecturas).
- **Configuración → Repaso y estadísticas**: dos casillas para las estadísticas: **📊 el botón** y **⏱ guardar el tiempo y las páginas que lees**. Se puede guardar con el botón oculto. Al enseñar el botón por primera vez también se empieza a guardar; en la ventana de estadísticas, si no se está guardando, lo dice y deja empezar. Los proyectos de antes siguen como estaban.
- Pruebas: prueba_principal pasa a 174.

## v0.40.91: la cabecera del panel, sin el título encima de los botones

- Con el panel derecho estrecho, «Ficha» (o «Tu biblioteca») se montaba sobre los botones de la cabecera. Ahora el título se recorta si no cabe, y con el panel en su ancho mínimo se oculta y los botones se juntan un poco.

## v0.40.90: la ayuda, con una barra lateral de temas; mismo hueco entre la lista y el panel

- La ayuda (❓ o F1) tiene ahora una **barra a la izquierda con los 17 temas**, con icono y agrupados (Empezar, Trabajar, Personalizar, Más). Se ve **un tema cada vez**, con «← anterior» y «siguiente →» al final; recuerda el último que abriste. Antes eran desplegables uno debajo de otro, con «Ver toda la ayuda» para ver el resto.
- **Buscar** (arriba de la barra) enseña todos los temas que lo dicen, con lo buscado **resaltado**, y en la barra cuántas veces sale en cada tema (un clic va a ese tema).
- En el **móvil** los temas van en una fila que se desplaza de lado, bajo el buscador.
- **Lista y panel derecho**: el hueco a cada lado de la raya que los separa es ahora el mismo (antes había 48 px del lado de la lista y 19 del lado del panel). La lista gana ese espacio.
- Pruebas: prueba_principal pasa a 169.

## v0.40.89: con el servidor bloqueado, «Sincronizar ahora» usa la ventana de Google de antes

- Si el servidor de sesión no contesta y pulsas **🔄 Sincronizar ahora**, se usa directamente la ventana de Google de siempre (acceso de una hora), sin esperar al servidor. Si aún no se sabía que estaba caído, se prueba primero y, al no contestar, se pasa a la ventana.
- El autoguardado sigue igual que en la v0.40.87: espera sin pedir nada y lo envía cuando el servidor vuelve. La ventana solo se abre cuando tú pides sincronizar.
- Sale del menú de 🔄 «Usar la ventana de Google mientras tanto»: ya lo hace «Sincronizar ahora».
- Pruebas: prueba_compartir pasa a 90.

## v0.40.88: las notas dicen de dónde salen y qué es cada cosa del PDF

- Cada nota lleva una etiqueta: **✍ Tuya** (escrita en la pestaña «Notas») o **📄 Del PDF** (las «Anotaciones del PDF» traídas del PDF o EPUB). Sale en «Todas las notas», en la ficha, en la lista y en la pestaña «Notas» del editor; las tuyas llevan además una raya azul a la izquierda.
- Dentro de las del PDF se distingue cada cosa: **🖍 subrayado** (el texto, sombreado en amarillo, y debajo **💬 su comentario** en un globo), **💬 nota puesta en el PDF** (la nota adhesiva, con su texto, en azul) y **▭ zona o trazo** sin texto. Antes una nota del PDF salía como un «(p. 4)» suelto con el texto debajo. También con el formato Markdown de las anotaciones.
- **Filtros → Tipo de nota**: todas, solo las escritas por ti o solo las traídas del PDF (se recuerda, como los demás filtros).
- En tus notas, un párrafo separado por una línea en blanco después de una cita «…» (p. N) ya no se pega a la cita como si fuera su comentario.
- Pruebas: prueba_principal pasa a 163.

## v0.40.87: si el servidor de sesión está bloqueado, ya no pide volver a conectar

- Cuando `sesion.gpaper.es` no contesta (por ejemplo, bloqueado durante un partido de LaLiga) y ya tenías sesión, la app **ya no abre la ventana de Google ni pide «Volver a conectar»**: el botón de sincronizar se pone ámbar («El servidor de sesión no contesta»), los cambios se quedan guardados aquí y se envían solos cuando el servidor vuelve (se reintenta a los 5 minutos y al recuperar la red).
- En ese botón: «↻ Volver a probar el servidor» y «🪟 Usar la ventana de Google mientras tanto» (la de siempre, una hora de acceso), por si hace falta sincronizar ya.
- Las peticiones al servidor se cortan a los 12 s en vez de quedarse colgadas.
- Pruebas: prueba_compartir pasa a 88.

## v0.40.86: notas (fase 5): «Tu biblioteca» lleva a las notas

- Sin paper elegido, el panel tiene un bloque **Notas**: un buscador (Intro abre todas las notas con esa búsqueda y lo encontrado resaltado), «📝 Abrir todas las notas» y **«Verlas» por sección, por etiqueta, por etiqueta de nota, por lectura o por año** con un clic.
- Debajo, **las secciones con cuántas notas tiene cada una**: un clic abre las notas de esa sección.
- El texto de arriba, más corto.
- Pruebas: prueba_principal pasa a 156.

## v0.40.85: notas (fase 4): el texto de los subrayados del PDF, bien recogido

- **Palabras enteras:** si la selección empieza o acaba a mitad de palabra, se amplía a la palabra entera (también lo que se subraya). Antes salían trozos como «isitada» o «ersal».
- **Espacio entre líneas:** el texto ya no junta el final de una línea con el principio de la siguiente («enel», «Londresla»): se mira dónde está cada trozo en la página y se pone un espacio si cambia de línea o hay hueco. Igual al copiar texto del visor.
- **Los subrayados que ya tenías:** «📄 Traer anotaciones del PDF» (pestaña «Notas» del paper) vuelve a leer del propio PDF el texto de cada subrayado y lo arregla. Solo se cambia si el texto nuevo tiene las mismas letras que el de antes (más el resto de las palabras cortadas), así nunca se estropea uno que estaba bien ni uno traído de Acrobat u otro programa.
- Pruebas: prueba_visor pasa a 130.

## v0.40.84: notas (fase 3): la pestaña «Notas» de cada paper

- **Barra arriba** (fija al desplazarse): buscar en las notas del paper (sin distinguir mayúsculas ni tildes; las que coinciden se abren y se cuenta «n de m»), filtrar por sección y **▸ / ▾** para plegar o desplegar todas. Al redibujar el editor el filtro sigue puesto; lo escrito no se toca.
- **«Anotaciones del PDF»** se ve como lista de citas, con su comentario y su **página, que abre el PDF en ella** (en el visor que ya está abierto, en el panel o como siempre). «✎ Editar» pasa a su texto y «👁 Ver» vuelve a la lista.
- **Menos marcos:** «Aa» flota en la esquina de la nota y solo se ve al pasar el ratón o al escribir; ya no deja una línea vacía.
- **«+ Añadir nota»** queda fijo abajo, siempre a mano.
- **Ficha del panel:** el bloque «Notas» enseña las 3 primeras, «Ver todas (n)» y «📝 Editar las notas». Las citas del PDF salen también como lista en la ficha y en las notas desplegadas de la lista.
- ✎ desde la vista de todas las notas abre también las «Anotaciones del PDF» en su texto.
- Pruebas: prueba_principal pasa a 152.

## v0.40.83: notas (fases 1 y 2): buscador compacto y notas más legibles

- **Buscador en una sola fila:** buscar · **Filtros (n)** · **Ver ▾** · **Exportar ▾**. Los desplegables (sección, etiqueta del paper, etiqueta de la nota, lectura y «Solo la lista actual») solo salen al pulsar «Filtros»; los filtros puestos se ven como chips con ✕ («Quitar todos» si hay varios).
- **Nada se sale del panel:** las columnas ya no se ensanchan con los nombres largos de secciones o etiquetas; la cabecera y el buscador quedan fijos y en el panel hay una sola barra de desplazamiento.
- **Ver ▾** junta agrupar, orden, «Las notas enteras / Solo el principio de cada nota» y «Plegar / Desplegar todo». **Exportar ▾** junta copiar en Markdown, con formato y guardar .md. Filtros y vista se recuerdan.
- **Notas más legibles:** cada paper o grupo se pliega con ▾ y muestra su número de notas; el título ya no es un enlace grande subrayado; los chips son más pequeños y los nombres largos se recortan.
- **Citas del PDF:** las líneas «cita» (p. N) salen como lista, con su comentario debajo, y **p. N abre el PDF en esa página** (en el panel).
- Al pasar el ratón por una nota: **✎** la abre en el editor del paper, justo en esa nota, y **📋** la copia con su referencia. Lo buscado se resalta.
- Pruebas: prueba_principal pasa a 141.

## v0.40.82: soltar el paper de la ficha; todas las notas, agrupadas de más formas

- **Panel derecho (ficha):** el paper elegido ya se puede soltar: botón **←** junto a «Ficha», **Esc** en la lista u **otro clic** en su tarjeta (un doble clic no cuenta). Vuelve el resumen de la biblioteca con «📝 Abrir todas las notas».
- El **⋯ del panel** tiene siempre «📝 Todas las notas», haya o no un paper elegido.
- **Vista de todas las notas:** «Agrupar» ofrece *por paper*, *por sección*, *por etiqueta del paper*, *por etiqueta de la nota*, *por estado de lectura* y *por año*. Fuera de «por paper», cada nota lleva el chip de su sección y sale en cada grupo al que pertenece.
- «Orden de los papers» añade *por año (recientes primero)* y *añadidos hace poco*. La agrupación y el orden se recuerdan. Copiar y «Guardar .md» siguen la agrupación elegida.
- Pruebas: prueba_principal pasa a 127.

## v0.40.81: la versión empieza por 0; 🔄 gira al sincronizar; 15 pruebas
- **Número de versión**: la aplicación pasa a llamarse **v0.40.x** (antes v40.x): la serie 0 indica que aún está en desarrollo. Las notas antiguas conservan su número de entonces; la memoria de la app (`papers-v0.40.81`) sustituye sola a la anterior.
- **🔄 gira mientras sincroniza**, en los cinco estilos de iconos (y con el emoji de texto): gira el dibujo sobre su centro, esté donde esté (cabecera, menú ⋯ del móvil). Si la sincronización dura poco, termina la vuelta empezada para que se vea. Con «reducir movimiento» del sistema, en vez de girar parpadea suave.
- **Pruebas, otra vez una por área (15)**: las de los iconos entran en `prueba_principal.py` (más la del 🔄 que gira) y las del permiso drive.item en `prueba_compartir.py`. La de la extensión acepta la descarga desde gpaper.es (con el CNAME) o desde la dirección de GitHub Pages: fallaba en GitHub Actions desde que la web pasó a gpaper.es.

## v40.80: menú ⋯ en cada tarjeta
- Nuevo botón **⋯** en cada tarjeta (también en «Dos columnas»), entre las estrellas y la ✕. La ✕ y la fila «Seleccionar · Editar · 📋» siguen igual. El menú (`js/menu-tarjeta.js`) reúne lo que se puede hacer con ese paper:
  - Arriba: título, autores, año y tipo; cuatro accesos: Copiar cita, Editar, Nueva nota y Abrir PDF (o Adjuntar PDF si no tiene).
  - Lectura (Por leer · Leyendo · Leído) y estrellas, sin cerrar el menú. Pulsar otra vez la misma estrella quita la valoración.
  - **Notas** (si tiene): verlas y copiarlas todas. **Documentos** (si tiene): cada PDF o EPUB por su nombre y sus anotaciones, adjuntar otro, cambiar o quitar, y copiar subrayados y anotaciones.
  - Copiar como BibTeX y el DOI (o el enlace). Organizar: Sección y Etiquetas (dentro del mismo menú, con «‹ Volver»), copiar o mover a otro proyecto, relaciones, completar con OpenAlex y abrir en la web.
  - Al final, en rojo: Enviar a la papelera.
- En el ordenador sale bajo el ⋯, pegado a su derecha (encima si no cabe debajo). En el móvil, el ⋯ va junto a la ✕ y el menú sube desde abajo, con botones grandes.
- «Mover o copiar a otro proyecto» acepta ahora un solo paper (`psOpen(id)`), además de la selección.

## v40.79: iconos «Color» de serie; fuera los emojis del sistema
- Nuevo estilo **«Color»** (el «A» de la primera propuesta): cada icono plano, relleno de su color y con el borde más oscuro. Pasa a ser **el de serie**; los demás (Tipo emoji, Duotono, Contorno, Color suave) siguen en Configuración → Apariencia → Iconos.
- Se quita la opción «Emojis del sistema»: la app usa siempre sus propios iconos. Quien la tuviera elegida pasa a «Color».

## v40.77: iconos propios y vista «Dos columnas»
- **Iconos dibujados para la app**, con el mismo aire en todas partes. Por defecto, **«Tipo emoji»** (parecidos a los emojis de antes pero propios). En Configuración → Apariencia → **Iconos** se puede elegir otro estilo: Duotono, Contorno, Color suave o los emojis del sistema de siempre. La elección es de cada dispositivo. Todos los dibujos están en `js/iconos.js`. Para dar dibujo a un emoji nuevo de la interfaz: `GI_K` (emoji → nombre), `GI_E` (estilo emoji) y `GI_L` (los de línea).
- **Cuarta vista: «Dos columnas»** (botón de vista, menú de vistas, paleta de órdenes y Configuración). Las dos tarjetas de cada fila ocupan lo mismo (la más corta se estira hasta la más alta). Si la lista se estrecha (barras laterales o ficha abierta; menos de 860 px), vuelve a una tarjeta por fila. En el móvil no existe esta vista: allí se ve como «Tarjetas».
- Las dos columnas automáticas de la v40.76 desaparecen: «Tarjetas» vuelve a ser siempre una por fila.

## v40.76: actualizaciones más ligeras y retoques de diseño
- Cada versión nueva solo descarga los archivos que han cambiado: `sw.js` lleva la huella de cada uno (`H`) y copia de la caché anterior lo que no ha cambiado. Tras cambiar un archivo: `node .github/scripts/sw-huellas.js` (lo comprueba `prueba_version.js`).
- Con la lista ancha (1100 px o más), las tarjetas van en dos columnas.
- «Nuevo paper» ya no salta entre «+» y el texto completo al cambiar de vista, de modo (Sencillo o Completo) o de barra lateral: sale entero salvo que la columna de la lista sea estrecha (menos de 760 px).
- Tarjetas que se levantan al pasar el ratón; números de ancho fijo en las cuentas; el mismo anillo de foco con el teclado en todo lo que se pulsa; estrellas con más contraste en modo claro.
- Barra lateral: los títulos de cada bloque (Secciones, Etiquetas, Lectura…), más pequeños y en mayúsculas, con algo más de aire.
- Móvil: en la cabecera solo el estado («Guardado»), sin el nombre del archivo; en la barra inferior, todos los nombres a la misma altura.

## v40.75: sin aviso de mudanza y gpaper.es fuera de las IP de Cloudflare
- Ya no sale el aviso «GPaper se ha mudado a gpaper.es» al abrir la dirección antigua. Quien aún tenga ahí sus datos los puede llevar desde Configuración → Datos → «Llevar mis datos a gpaper.es» (solo aparece en la dirección antigua).
- gpaper.es pasa a publicarse con GitHub Pages (DNS en Cloudflare sin proxy), para que no le afecten los bloqueos de IP de Cloudflare durante los partidos de LaLiga. Nuevo `.nojekyll` para que GitHub publique `.well-known/assetlinks.json` (app Android).

## v40.74: la carpeta «GPapers» ordenada y sin copias repetidas al compartir
- Dentro de «GPapers» del Drive normal, cada cosa en su subcarpeta: **«Proyectos compartidos»** (los archivos de los proyectos que compartes) y **una carpeta por proyecto** (sus PDF y EPUB anotados, su .bib y sus capturas). El «Registro de consultas web.txt» sigue en «GPapers».
- Lo que ya estaba suelto en «GPapers» se mueve a su subcarpeta la primera vez que la app lo toca (una vez por archivo). Si lo moviste tú a otra carpeta, se queda donde está.
- Compartir «Mi biblioteca» (el primer proyecto) cuando ya tiene su copia compartida abre esa copia en lugar de crear otra.
- Nuevo en ▾ (con #prueba1): **«Archivos compartidos sin usar…»**, la lista de tus archivos de proyectos compartidos que ya no son de ningún proyecto de tu lista, con quién está compartido cada uno y un botón para borrarlo. No se borra nada solo, porque Google no avisa de si alguien se unió.
- Si cambias el nombre de un proyecto, lo nuevo va a una carpeta con el nombre nuevo; lo ya subido se queda en la del nombre anterior.

## v40.73: unirse con varias cuentas de Google abiertas
- Con varias cuentas de Google abiertas en el navegador, el selector de Google usaba la principal y no la de la app: pedía iniciar sesión o daba el permiso a la otra cuenta («Google no ha dado a la app acceso…»). Ahora se le indica la cuenta de la app (`setAuthUser`, sin documentar por Google: se usa solo si existe).
- La ventana «Unirse» explica qué hacer si aun así falla (perfil con una sola cuenta; incógnito o protección contra rastreo de Firefox).

## v40.72: drive.item apagado (estropeaba compartir y unirse)
- Con `drive.item` en el acceso, Google rechazaba buscar la carpeta «GPapers» (`drive 400 · badRequest`, paso «carpeta») y no daba a la app acceso al archivo elegido en el selector al unirse (404). Sin él, compartir funcionaba.
- Ya no se pide, ni siquiera con #prueba1. Solo se pide si se activa a propósito con **#conitem** (#sinitem lo vuelve a apagar).
- La ventana de Google da solo los permisos que pide la app (`include_granted_scopes: false`), así un `drive.item` dado antes no vuelve a colarse en el acceso.
- Con el servidor de sesión el permiso duradero sigue llevando lo que se dio: quien ya dio `drive.item` debe quitar GPapers en su cuenta de Google (Seguridad → Conexiones con terceros) y volver a conectar.

## v40.71: «Cerrar sesión y borrar este dispositivo»
- Nuevo botón en el menú 🔄 y en Configuración → Google Drive, pensado para ordenadores que no son tuyos.
- Primero sube a Google Drive lo pendiente; si no puede, no borra nada. Si algún proyecto no se pudo subir, lo dice y pregunta antes de seguir.
- Después cierra la sesión y borra de este navegador todo lo de GPapers (proyectos, PDF guardados aquí, copias de seguridad y ajustes) y la app arranca limpia. Tu Google Drive no se toca.

## v40.70: en pruebas, apagar drive.item (#sinitem) y saber en qué paso falla compartir
- **#sinitem** al final de la dirección: la app deja de pedir y usar `drive.item` en ese navegador (**#conitem** lo vuelve a permitir). Si Google ya lo había dado, hay que quitar GPapers en la cuenta de Google (Seguridad → Conexiones con terceros) y volver a conectar.
- Si falla «Compartir este proyecto», el aviso dice en qué paso (acceso, carpeta, archivo o guardar) y si el acceso llevaba `drive.item`.

## v40.69: los errores de Google Drive dicen el motivo
- Cuando Google Drive rechaza algo, el aviso añade el motivo que da Google (p. ej. «Detalle: drive 400 · invalid: Invalid Value»), en lugar de solo el número. Ayuda a saber qué falla al compartir.

## v40.68: unirse a un proyecto compartido, aunque Google tarde en dar acceso
- Al elegir el archivo en la ventana de Google, Google puede tardar unos segundos en dar a la app acceso a él y, mientras, responde que no existe. Antes salía «No tienes acceso a ese archivo»; ahora la app espera y reintenta (hasta unos 9 s, con el aviso «Esperando a que Google dé acceso al archivo…»).
- Si aun así no hay acceso, el aviso dice con qué cuenta de Google está conectada la app, para comprobar que el archivo está compartido con esa.
- Los archivos de proyectos compartidos también funcionan si están en una unidad compartida (`supportsAllDrives`).

## v40.67: permiso drive.item, solo en modo de pruebas (#prueba1)
- Con **#prueba1** activado, al dar el permiso de la carpeta «GPapers» se pide también **`drive.item`** (no sensible): acceso a las carpetas y archivos que eliges en el selector de Google. Sin #prueba1 no cambia nada: se pide lo de siempre.
- Las renovaciones sin ventana solo lo piden si ya se dio (Google no deja pedir un permiso nuevo sin ventana). Si lo quitas en la pantalla de Google, la app deja de contar con él.
- **Si Google lo rechaza** (`invalid_scope`), la app lo anota, vuelve a pedir el permiso una sola vez sin él y sigue con `drive.file` como antes. Si cancelas, no se marca nada.
- Servidor de sesión (RMalumP/SupuestosC1 → `servidor/worker.mjs`): GPapers puede pedir `drive.item` además de `drive.file`. **Hay que volver a desplegar el servidor** en Cloudflare; hasta entonces, con #prueba1, la página de permiso del servidor dice «Permiso no permitido».
- Prueba nueva: `pruebas/prueba_permiso_item.py` (cuándo se pide y los fallos: rechazo, rechazo total sin bucles, permiso desmarcado, cancelar, renovación, servidor).

## v40.66: proyectos compartidos con otras cuentas de Google
- **En pruebas**: solo se ve tras abrir la app una vez con **#prueba1** al final de la dirección (gpaper.es/#prueba1). Se recuerda en ese navegador y **#sinprueba** lo quita. También se activa al abrir un enlace de invitación o si ya tienes un proyecto compartido. Para los demás, la app no cambia.
- **Compartir un proyecto** (▾ del proyecto → «🤝 Compartir este proyecto…»):
  - El proyecto pasa a guardarse en un archivo de la carpeta «GPapers» de tu Drive normal, «<nombre> (GPapers).json». La carpeta oculta no se puede compartir.
  - Desde la misma ventana lo compartes por correo, con «Puede editar» o «Solo lectura», ves quién tiene acceso, se lo quitas y copias el enlace de invitación. Google envía el correo con el enlace dentro.
  - Tu primer proyecto («Mi biblioteca») no cambia de sitio, porque las versiones anteriores lo leen de la carpeta oculta: se comparte una copia como proyecto nuevo.
- **Unirse** (enlace de invitación, o ▾ → «📥 Unirse a un proyecto compartido…»): se elige el archivo en la ventana de Google (selector de archivos, *Picker*) una sola vez y el proyecto aparece en la lista, en todos tus dispositivos. Con el enlace, el archivo ya viene marcado.
- **Sincronización** igual que la de siempre, con la fusión a tres bandas:
  - Cada escritura lleva su identificador y los anteriores. Si dos personas escriben a la vez y una pisa a la otra, la siguiente vuelta lo detecta y fusiona contra la versión de la que partieron las dos: no se pierde nada.
  - Justo antes de escribir se comprueba que el archivo no ha cambiado; si cambió, se vuelve a fusionar.
  - Si alguien cambia el nombre del proyecto, cambia para todos (y el nombre del archivo en Drive).
- **Lo personal no se comparte**: las estadísticas de lectura, la bandeja de PDF y los ajustes (salvo los tipos y estilos propios que usan los papers). Los PDF enlazados siguen siendo de cada persona.
- **Solo lectura**: se reciben los cambios y no se sube nada; lo que cambies aquí lo sustituye lo del archivo (con aviso).
- **Salir o borrar**: quien se unió sale con «🚪 Salir de este proyecto compartido…»; quien lo creó lo borra con su archivo. Si el archivo desaparece o te quitan el acceso, se avisa y te quedas con una copia personal o lo vuelves a elegir.
- Permiso de Google: el de la carpeta «GPapers» (`drive.file`, el mismo de la copia de los PDF en el Drive normal). La clave del selector de Google (`SY_CFG.pickerKey`) es pública: solo vale desde las webs de la app y solo para Google Picker API.
- Inglés, ayuda, privacidad y una prueba nueva (prueba_compartir: dos cuentas, choque de escrituras, solo lectura, salir y quitar el acceso).

## v40.65: vista «Lista», compacta
- **Tercera vista, «Lista»** (js/vista-lista.js), además de Tarjetas y Tabla:
  - Una fila baja por paper, en bandas alternas, con una cabecera fina de columnas que se queda arriba al bajar.
  - Por defecto: icono del tipo, título, autor abreviado («Bader», «Weir y Kessler», «Hare et al.»), año y 📎 si tiene PDF o EPUB (un clic lo abre; un punto si tiene anotaciones).
  - «Columnas» (o clic derecho en la cabecera) añade revista, lectura, ★, secciones, etiquetas, notas o 📚. Son aparte de las de la tabla y propias de cada dispositivo.
- **Lo que cuelga de cada paper**: ▸ despliega debajo sus PDF y EPUB, capturas y notas; un clic en uno lo abre. Con el teclado, → / ← lo despliegan o pliegan, y + / − todos.
- **Elegir y seleccionar**: un clic elige la fila (el panel derecho la sigue), doble clic la edita, Ctrl/⌘ + clic o Mayús + clic seleccionan varias (la selección de siempre). En el móvil, un toque la abre.
- **Secciones y subsecciones**: agrupada por sección, cada sección es una fila de grupo plegable dentro de la lista, y las subsecciones van con sangría. Arrastrar papers entre secciones, el orden manual y «Mostrar más» funcionan igual.
- **Cambiar de vista**: cada clic en el botón de la vista pasa a la siguiente (tarjetas → tabla → lista); con el clic derecho se elige. También en Configuración → Apariencia → «Lista, tarjetas y ficha», en la bienvenida y en la paleta de órdenes (Ctrl+K).
- Inglés, ayuda y una prueba nueva en prueba_principal.

## v40.64: arreglo de la fila de pestañas de Configuración
- **Arreglado**: en Windows salía una barra de desplazamiento vertical a la derecha de las pestañas de Configuración. Las pestañas sobresalían 1 px por abajo para tapar la raya; ahora la raya se dibuja de otra forma y la fila no se desplaza en vertical.
- **En pantallas estrechas**:
  - Las pestañas siguen deslizándose de lado, pero sin barra.
  - Un desvanecido a la derecha indica que hay más pestañas.
  - La pestaña elegida sale centrada también al abrir Configuración directamente en ella (antes podía quedar cortada).

## v40.63: Configuración ordenada
- **Seis pestañas en vez de cuatro**: General, Apariencia, Lectura y PDF, Notas y citas, Atajos, y Datos y Drive. Cada una agrupa lo suyo en bloques cortos:
  - **General**: modo de la app; idioma y texto; Instalar y avisos.
  - **Apariencia**: colores, cabecera, barra lateral, lista y ficha, panel derecho, y PDF por citar.
  - **Lectura y PDF**: el visor, cómo se abren los PDF y la búsqueda en el texto, y el repaso y las estadísticas.
  - **Notas y citas**: citas, notas (con las plantillas) y tipos y estilos propios.
  - **Atajos**: los atajos, ya a la vista sin desplegar nada.
  - **Datos y Drive**: Google Drive, el espacio y las herramientas.
- El antiguo bloque **«Qué se ve»**, que mezclaba trece ajustes, se ha repartido entre los bloques de cada tema.
- **Arriba, fijos**: el título, el buscador y las pestañas ya no se mueven al bajar; solo se desplaza el contenido. En el móvil, las pestañas se deslizan de lado y la elegida queda a la vista.
- **Más ordenada a la vista**:
  - Cada ajuste va en su fila, separada de la siguiente por una raya fina.
  - En el ordenador, los desplegables y los campos de texto van a la derecha de su nombre.
  - Las explicaciones de los botones de elegir van debajo, no a un lado.
  - Los títulos de los bloques ya no llevan emoji.
- **«Secciones arriba o abajo»** y su botón ⤓/⤒ solo salen con la barra Carpetas, sangrados bajo ella.
- **Las herramientas** (Preparar la búsqueda, Recuperar el proyecto de prueba, Comprobar retractados) llevan la explicación al lado del botón.
- **Sin cambios en los datos**: ningún ajuste cambia de nombre ni de valor, y el buscador de ajustes sigue contando las coincidencias de cada pestaña.
- La ayuda y los avisos dicen ya en qué pestaña está cada ajuste. Todo traducido al inglés.
- **Menos pruebas**: de 69 archivos a 14. Queda una prueba de navegador por área (principal, proyectos, sincronización, visor, EPUB, Word, móvil, idioma y nombres de los `data-on`), más las rápidas de versión, eventos, citas, extensión y VS Code. GitHub las pasa en 3 grupos en vez de 5.

## v40.62: arreglos de las pestañas del panel derecho y de la barra Carpetas
- **Arreglado**: con el editor (o el PDF) abierto en el panel, la pestaña «Ficha» no volvía a la ficha: el panel seguía enseñando el editor. Ahora se ve siempre la pestaña elegida y lo demás sigue abierto en la suya.
- **Pestañas más claras**: las del panel se llaman Ficha, Editar, PDF y Notas, y las del editor (en el panel y al lado del PDF) Todo, Datos, Cita, Notas, Clasificar e Historial, solo con su nombre: los iconos se veían de tamaños y estilos distintos según el sistema. Si no caben, pasan a una segunda línea.
- **Arreglado**: con la barra lateral plegada en el modo Carpetas, la fila de pestañas de abajo salía cortada. Ahora va en una columna de iconos y pulsar uno despliega la barra en esa pestaña.
- **Arreglado**: la pestaña Recientes salía aunque estuviera desactivada en «Qué se ve debajo».
- **La cabecera, fija arriba** al bajar por la lista, con la barra lateral y el panel derecho debajo de ella (de serie; se quita en Configuración → Apariencia → Qué se ve, `settings.stickyBar`). Solo en el ordenador.
- **«Seguir leyendo», más bajo**: la franja sobre la lista ocupa menos alto (mismo diseño, letra algo más pequeña).
- **Secciones arriba o abajo, siempre en Configuración** (Apariencia → Barra lateral), también con la barra Clásica, y una casilla para quitar el botón ⤓/⤒ de la barra (`settings.sbSwHide`).
- **Pruebas**: `prueba_v4061.py` comprueba que «Ficha» y «Editar» cambian de verdad lo que se ve, la barra plegada y Recientes desactivada.

## v40.61: pestañas en el panel derecho (editor, PDF y notas a la vez), barra Carpetas en pestañas y notas con secciones de arriba y etiquetas propias
- **Editar en el panel derecho, sin ventana**: con el panel ▥ abierto, «✎ Editar» de la ficha (y «Editar» o el doble clic en la lista) abre el editor entero dentro del panel, con todas sus pestañas (Todo, Datos, Cita, Notas, Clasificar, Historial) en una fila de iconos que cabe en un sitio estrecho. 💾 o Esc guardan; ✕ cierra sin guardar. Con el editor delante, elegir otro paper en la lista lo guarda y pasa a ese.
- **Pestañas del panel**: 📋 Ficha, ✎ el editor y 📄 el PDF, cada uno en su pestaña y abiertos a la vez (p. ej. el PDF en una y la cita en otra). La fila de pestañas sale cuando hay más de una; su ✕ cierra cada una (el editor, guardando). En la del PDF, **«⤢ Completo»** lo abre a toda la pantalla y **«↗ Pestaña»** en una pestaña nueva del navegador, en la misma página. En el visor del panel, 📝 Notas abre el editor en su pestaña.
- **El editor al lado del PDF (pantalla completa) ya tiene todas las pestañas**, no solo las notas: se abre en Notas y se puede pasar a Datos o Cita sin salir del visor.
- **Ficha sin paper elegido**: cuántos papers, secciones, etiquetas y notas hay, cómo va la lectura, cuántos tienen PDF o no tienen notas, la papelera, los abiertos hace poco y **«📝 Abrir todas las notas»** (y las de la sección elegida), que abre la vista de notas dentro del panel (⤢ la pasa a la ventana grande).
- **Barra Carpetas en pestañas**: debajo de las secciones, Filtros, Orden, Vistas y Recientes en pestañas (se ve una cada vez; el nombre, en la elegida), con 🧠 Repaso y 📊 Estadísticas como botones, sin un desplazamiento largo. El árbol ocupa lo que necesita (hasta su parte del alto) y el pie va en una línea.
- **Secciones arriba o abajo** en la barra Carpetas: botón ⤓/⤒ junto a las pestañas, ⋯ de Secciones o de las pestañas y Configuración → Apariencia → Barra lateral (`settings.sbTreePos`).
- **Notas: la sección del paper por defecto**: «+ Añadir nota» la pone en la sección del paper (si está en varias, en la elegida en la barra; si no, pregunta con las del paper primero).
- **Notas en las secciones de arriba**: si la sección de una nota es una subsección, su ⋯ deja marcar también las de arriba (`n.also`): la nota sale en ellas (vista de notas, complemento de Word) y lo dice con «+ Sección».
- **Etiquetas de notas** (🏷 en cada nota, o en su ⋯): etiquetas propias de las notas (`n.tags`), aparte de las de los papers. Con «Mostrarlas en las etiquetas de la barra» (menú «Alguna ▾» de Etiquetas o Configuración → Notas y citas, `settings.ntagsInTags`) salen también en el filtro de etiquetas, a rayas: al elegir una, se ven los papers con alguna nota que la lleve.
- **Vista de notas (📄)**: filtros por sección, etiqueta del paper, etiqueta de la nota, lectura y «Solo los papers de la lista actual»; agrupar por paper o por sección (en árbol; la nota marcada en una sección de arriba sale también allí). Copiar y guardar siguen la agrupación.
- **Ajustes**: sin la mención a Zotero en Barra lateral.
- **Ayuda** y todo en inglés.
- **Pruebas**: `prueba_v4061.py` (pestañas y secciones abajo de la barra Carpetas, notas en la sección del paper, secciones de arriba, etiquetas de notas en la barra y en la vista de notas, el editor en el panel con sus pestañas y el PDF a la vez, la ficha vacía y las notas en el panel); al día `prueba_panel_ficha.py`, `prueba_subsecciones.py` y `prueba_arbol.py`.

## v40.60: secciones en chips en la barra (opción) y secciones ocultas
- **Secciones de la barra en árbol o en chips** (Configuración → Apariencia → Barra lateral, o ⋯ en Secciones): además del árbol, vuelve la primera forma, cada sección un chip redondo de su color y las subsecciones con «↳» (su ruta, al pasar el ratón). Un clic filtra y se pueden soltar papers encima. Vale en la barra clásica y en la de Carpetas. Se guarda en el JSON del proyecto (`settings.secView`: `tree` o `chips`).
- **Ocultar una sección** (Gestionar secciones, botón ◉ / ⊘; o clic derecho en el árbol → «⊘ Ocultar…»): **Visible**, **Oculta en la barra lateral con chips** (en árbol sí sale), **Oculta en la barra lateral** (árbol y chips; también el menú de secciones del móvil) u **Oculta en toda la app**: no sale en la barra, la fila de arriba, la vista agrupada (sus papers van a «Sin sección»), la columna de la tabla, la ficha del panel, las listas y menús para elegir sección, Selección, estadísticas ni la extensión del navegador; solo en Gestionar, en gris. Si un paper la tiene, en su ficha de edición sí se ve, para poder quitarla. Lo que tiene dentro se oculta con ella (en el gestor, ⊘ con el porqué); los papers no cambian y los contadores de las madres los siguen contando. Si estaba en el filtro, se quita. Se guarda en cada sección (`hide`: `chips`, `side` o `all`); los valores raros se quitan al abrir el archivo.
- **Ayuda** (Barra lateral) y todo en inglés.
- **Pruebas**: `prueba_secciones_ocultas.py` (chips, Configuración y ⋯, los tres modos de ocultar, heredado, vista agrupada, tabla, extensión, gestor y su menú, archivo, deshacer e inglés).

## v40.59: subsecciones (hasta 5 niveles), árbol de secciones en la barra, barra «Carpetas» y varios resultados a la vez desde el navegador (extensión 1.6.0)
- **Extensión del navegador 1.6.0: elegir varios resultados de una búsqueda y llevarlos a GPaper.** En una lista de resultados de Google Scholar, PubMed, Dialnet, Web of Science, Scopus, Primo, EBSCO, Summon o WorldCat (y en cualquier lista con COinS o DOI enlazados), «Leer esta página» enseña todos los resultados, marcados de entrada: se quitan los que no (filtro, Todos, Ninguno, Invertir) y «Llevar N a GPaper» los guarda (de 15 en 15). **«Recoger N páginas más»** pasa por las páginas siguientes (bajándolas o pulsando «Siguiente»), desde la propia pestaña: sigue aunque se cierre la ventana y se puede parar. Lo recogido es la cesta de esa pestaña (recuerda lo desmarcado y lo ya llevado; lo que ya está en la biblioteca sale «✓ ya está»). Sin DOI, se busca por el título en CrossRef y, si no, entra con los datos de la lista (autores, año, revista). En Scholar va despacio y, si pide el captcha, para y lo explica. Web of Science y Scopus aconsejan su exportación .bib/.ris (con resumen y palabras clave) y la ventana tiene **«📂 Importar un archivo .bib / .ris»**. Código en `navegador/extension/resultados.js`; pruebas en `prueba_extension.js` (Scholar de 3 páginas, desmarcar y filtrar, la cesta al volver a abrir, guardar con y sin DOI, el captcha, PubMed, importar un .bib, Vaciar). Los paquetes `gpapers-chrome.zip` y `gpapers-firefox.xpi` van ya en 1.6.0; el `.crx` firmado se rehace aparte con la clave (`python3 navegador/empaquetar.py --clave gpapers-extension.pem`).
- **Árbol de secciones en la barra lateral**, como las colecciones de Zotero (en lugar de los chips): «📚 Todos los papers», cada sección con sus subsecciones debajo (▸/▾ para plegar, se recuerda en cada dispositivo), su color y cuántos papers tiene, y «○ Sin sección». **Clic**: ver esa sección (con sus subsecciones); **Ctrl/⌘ + clic**: añadir o quitar otra. **Doble clic o F2**: cambiar el nombre ahí mismo (Esc lo deja como estaba). **Clic derecho**: nueva subsección, cambiar el nombre, color, subir o bajar, sacar un nivel, meter dentro de la de arriba, juntar con otra, ver sus notas, «Descripción y más» (abre Gestionar) y eliminar. **Arrastrar una sección** sobre otra la mete dentro; por el borde de arriba o de abajo, la pone delante o detrás (a su nivel); sobre «Todos los papers», al primer nivel. **Soltar papers** en una sección se la pone; **con Alt**, se mueven (salen de la que tenían). **Teclado**: ↑ ↓ (y Inicio/Fin) recorren, → despliega o baja a la primera subsección, ← pliega o sube a la madre, Intro o Espacio eligen, F2 cambia el nombre, Supr elimina. Junto al título, **＋** (nueva sección) y **⋯** (incluir o no los papers de las subsecciones, plegar o desplegar todas, Gestionar y el modo de la barra). Código en `js/arbol.js`.
- **Barra lateral «Carpetas»** (Configuración → Apariencia → Barra lateral, o ⋯ del árbol; solo en el ordenador): el árbol de secciones ocupa la parte de arriba de la barra (60 % del alto) y debajo, separados por una raya que se arrastra (doble clic: 60/40; también con ↑ ↓), van Ordenar, Filtros (etiquetas, lectura, valoración y años) y Vistas, cada parte con su propio desplazamiento; el pie (Relaciones, Papelera, Configuración, Información) va en iconos. En ⋯ → «Qué se ve debajo» se eligen los bloques (Recientes, Repaso de subrayados y Estadísticas de lectura, apagados de entrada). Con la barra plegada, el árbol se queda en los puntos de color. «Clásica» es la barra de siempre, con el árbol dentro de Filtros. Se guarda en el JSON del proyecto (`settings.sbMode`, `settings.sbBot`); el reparto del alto, en cada dispositivo.
- **Ayuda** (Barra lateral): el árbol, las subsecciones y la barra Carpetas. Todo, también en inglés.
- **Plantilla de nota nueva, «Resumen y palabras clave»** (`**Resumen:**` y `**Palabras clave:**`; en inglés, «Abstract and keywords»). Va con las de serie y llega una sola vez a quien ya tenía las suyas, sin tocarlas (si se borra, no vuelve). Se usa a mano como las demás.
- **Importar guarda el resumen y las palabras clave** en una nota con esa plantilla, en la sección elegida (o «Sin sección»): del **BibTeX** (`abstract`; `author_keywords` y `keywords` de **Scopus**; `Keywords` y `Keywords-Plus` de **Web of Science**), del **RIS** (`AB`/`N2` y cada `KW`, también `DE` e `ID`), del **CSL-JSON** (`abstract`, sin las etiquetas JATS de CrossRef, y `keyword`) y del .txt de **ScienceDirect**. Las palabras clave, sin repetir (da igual mayúsculas), separadas por «; ». Con la nota hecha, el resumen ya no se repite en las notas generales.
- **Una sola nota por paper**: la nota queda marcada (`tpl: 't_abs'`); si vuelve a llegar el resumen o las palabras clave, solo se rellena lo que falte. Si cambias el texto de la plantilla, se usan tus etiquetas.
- En el diálogo de importar, casilla **«Añadir el resumen y las palabras clave como nota»** (marcada de entrada; se recuerda), solo si alguna referencia los trae.
- El panel **▥ Ficha** muestra como «Resumen» el de esa nota.
- **Extensión del navegador: también el resumen y las palabras clave de la página.** Lee el resumen (`citation_abstract`, Dublin Core, JSON-LD; si el DOI trae el suyo, manda ese) y las palabras clave (`citation_keywords` repetida o con «;», `dc.subject`, PRISM, `keywords` de JSON-LD), sin repetidas. Al recogerlo, GPaper hace la misma nota «Resumen y palabras clave» (una por paper: si guardas otra vez el mismo, solo rellena lo que falte). Sigue la casilla de Importar.
- **Subsecciones**: cada sección puede ir dentro de otra (sección › subsección › …), hasta **5 niveles**. En «Gestionar secciones», cada sección tiene **＋** (crear una subsección dentro, con su color), **→** (meterla dentro de la de arriba) y **←** (sacarla un nivel); **↑ ↓** la mueven entre sus hermanas con todo lo que tiene dentro. El gestor se ve en árbol, con sangría.
- **Filtrar por una sección incluye sus subsecciones** (se puede quitar: casilla «Al filtrar por una sección, ver también los papers de sus subsecciones», en el gestor). Los contadores de la barra lateral cuentan también los papers de las subsecciones; la búsqueda `section:` encuentra también las subsecciones.
- **En el resto de la app**: vista agrupada en orden de árbol (los grupos de las subsecciones con sangría; plegar una sección pliega también las suyas), chips de secciones con «↳» y su ruta al pasar el ratón, ficha del paper (cada rama en su línea), «¿En qué sección?» y «Mover a la sección» de las notas con sangría, la nota dice la ruta («Marco › Teorías»), listas de sección de Importar y «Notas por sección» (con las notas de las subsecciones), Selección, menú de secciones del móvil, estadísticas de lectura, ordenar por sección y «Mover o copiar a otro proyecto» (se crea también la madre).
- **Borrar** una sección: sus subsecciones no se borran, suben un nivel. **Juntar** dos: las subsecciones de la que desaparece pasan a la otra.
- **Archivos y Drive**: el dato nuevo es `parentId` en cada sección; los archivos de antes valen tal cual. Al abrir un archivo y al sincronizar se repara el árbol (una madre que ya no existe, un bucle porque en cada dispositivo se metió una dentro de la otra, más de 5 niveles) sin perder ninguna sección.
- **Complemento de Word**: «Insertar las secciones como títulos» pone cada subsección un nivel más (Título 1 a Título 5); el filtro de secciones de Citar, la tabla de síntesis, las bibliografías por sección y «lo que falta por citar» incluyen las subsecciones.
- **Extensión del navegador**: la lista de secciones sale en árbol.
- **Arreglado**: `prueba_sync.py` esperaba la cabecera sin el botón ▥ de la v40.58.
- **Pruebas**: `prueba_subsecciones.py` (el árbol y su reparación, filtros y contadores, vista agrupada, gestor, notas, menús) `prueba_resumen_notas.py` (Scopus, WoS, RIS, CSL y ScienceDirect; la nota sin repetirse; la casilla; la plantilla en archivos antiguos y en inglés) y `prueba_arbol.py` (el árbol de la barra: elegir, plegar, teclado, nombre, crear, arrastrar secciones y papers, menús, y la barra Carpetas, también que en el móvil no se usa); también en `prueba_word.py` (títulos por nivel), `prueba_mejoras.py` (copiar a otro proyecto con la madre) y `prueba_extension.js`.

## v40.58: panel derecho «▥ Ficha», con la vista previa del PDF y el visor de PDF dentro
- **Nuevo panel a la derecha de la lista** (ordenador), como el de Zotero. Se abre y se cierra con el botón **▥** (Ficha), arriba a la derecha en la cabecera, junto a «Archivo» (encima de donde sale el panel; en la fila de «Nuevo paper» quitaba sitio a las secciones y etiquetas). Con el panel abierto, un clic en una tarjeta o una fila (fuera de sus botones, casillas y enlaces) la elige; ↑/↓ con el teclado también. El panel enseña:
  - la **vista previa** de la primera página del PDF, a lo ancho del panel (del archivo si se puede leer sin preguntar; si no, la portada guardada). Va **arriba** de serie; se puede poner **abajo** o quitar en el ⋯ del panel o en Configuración → Apariencia → Qué se ve (se guarda con los datos: `rpPrev`);
  - el título, el estado de lectura y la valoración (se cambian ahí mismo);
  - **Información**: tipo, título, autores, año, revista o editorial, volumen, número, páginas, ISBN/ISSN, DOI (enlace), URL, consultado, clave de cita, añadido y modificado (solo lo que tiene datos; las etiquetas, las del tipo de cita);
  - secciones y etiquetas, el **resumen** (el «**Resumen:**» que OpenAlex deja en las notas generales) o, si no hay, las notas generales, los **adjuntos** (cada PDF con «Ver aquí» y «Abrir») y las notas (plegadas).
- **Ancho a tu gusto**: se arrastra su borde izquierdo (doble clic: el de siempre, 380 px; con el teclado, ← →). Siempre queda sitio para la lista. Abierto o cerrado, el ancho, el paper elegido y los bloques plegados se recuerdan en este navegador.
- **El visor de PDF en el panel**: «📄 Ver aquí» (o un clic en la vista previa) abre el visor de siempre **dentro del panel**, con todas sus herramientas (subrayar, notas, índice, buscar, anotaciones…), sin tapar la lista: se sigue eligiendo, filtrando y cambiando papers a la vez. Con el panel estrecho, la barra va solo con iconos (en dos filas si hace falta) y el panel de anotaciones se pone encima del PDF, como en una ventana estrecha. «←» (o Esc) vuelve a la ficha; **⤢** lo pasa a toda la pantalla en la misma página y, desde ahí, **⇥** lo devuelve al panel. El 📄 de la lista sigue abriendo el PDF como siempre.
- **Solo las notas, en el panel**: «📝 Notas» (en la cabecera de la ficha) abre el editor de notas del paper (generales y por sección, con todas sus opciones) en el sitio del panel, sin tapar la lista. 💾 Guardar o Esc guardan y vuelven a la ficha; ✕ cierra sin guardar. Si abres la ficha completa de otro paper («Editar»), las notas del panel se guardan antes.
- **La barra del visor del panel, siempre en una línea**: con el panel estrecho van solo los iconos; si aun así no cabe, la paleta se pliega en el color elegido y las herramientas del final pasan a **»**. Los colores y esas herramientas se abren con **»**, con un clic en el color plegado o con el **botón derecho del ratón** sobre la barra.
- **Tarjetas en una lista estrecha** (con el panel ancho o una ventana pequeña): si la barra de la tarjeta no cabe, «Seleccionar» se queda en su casilla y los botones se juntan; si aún no cabe, pasa a dos líneas. El estado de lectura ya no se parte en dos líneas ni las estrellas se salen de la tarjeta. El panel deja siempre unos 400 px para la lista.
- En el móvil no hay panel. Código en `js/panel.js`; el visor (`js/visor.js`) se abre como ventana no modal dentro del panel (`VW.dock`).
- **Pruebas**: `prueba_panel_ficha.py` (las notas en el panel: guardar, Esc, ✕, cambiar de paper y «Editar»; la barra del visor en una línea con »; las tarjetas en una lista estrecha; abrir y cerrar, elegir con clic y con el teclado, la información, el resumen, la vista previa arriba, abajo o sin ella, el ancho, el visor en el panel con sus herramientas a la vista, a toda la pantalla y de vuelta, Esc, que se recuerda al volver, el móvil y el inglés).

## v40.57: recuperar el proyecto de prueba
- **Nuevo**: en Configuración → «Datos y Drive» (bloque «Espacio y herramientas») hay un botón **🧪 Recuperar el proyecto de prueba**. Si «Mi proyecto Prueba» (el de la bienvenida, con los papers de ejemplo) se borró, lo vuelve a crear en el idioma actual y lo abre; si todavía está en la lista, solo lo abre. Hace falta abrir GPaper desde la web (para leer el ejemplo).

## v40.56: bienvenida, idioma a la izquierda y ✕ para cerrar
- **Cambiado**: en la bienvenida de la primera carga, el selector de idioma (🌐 ES · EN) pasa a la esquina superior izquierda y la ✕ para cerrar (equivale a «Decidir más tarde») se ve también en el ordenador, arriba a la derecha, como botón redondo. En el móvil no cambia.

## v40.55: la portada del PDF sale aunque el PDF no esté descargado
- **Arreglado**: la portada (la primera página del PDF como imagen de la tarjeta) solo salía si el PDF se podía leer en este dispositivo sin preguntar (enlazado con permiso o con copia en el navegador). Un PDF subido a Google Drive desde otro dispositivo, o enlazado aquí pero aún sin permiso, dejaba la tarjeta con 📄 hasta abrirlo una vez.
- Ahora, si el PDF tiene su copia en la carpeta oculta de Google Drive («Subir a mi Google Drive los PDF enlazados»), **la portada sale sola**: se descarga esa copia, se pinta la primera página y se guarda solo la miniatura en el navegador (el PDF no se queda; al abrirlo se descarga como siempre).
- **Sin frenar la sincronización**: empieza cuando la vuelta ha terminado (y lo que esta sube en segundo plano), de una en una, nunca durante otra vuelta ni con la app en segundo plano. Solo las de las tarjetas que se ven o están a punto de verse (al bajar por la lista salen las demás), PDF de hasta 20 MB (`SY_CFG.covMax`) y nada con el ahorro de datos del navegador activado.
- **Sin bucles**: un PDF sin copia en Drive no pide nada a la red; cada copia de Drive se intenta una sola vez por sesión, salga o no (un PDF dañado se queda con 📄); un fallo de red se reintenta tras la siguiente vuelta.
- **Pruebas**: `prueba_portadas.py` (sale la portada del PDF que solo está en Drive, después de la vuelta y sin retrasarla; una vuelta durante la descarga no la espera; sin copia en Drive o con el PDF roto no hay reintentos; tope de tamaño; en el móvil, solo las tarjetas que se ven). Usa un puerto libre.

## v40.54: bienvenida en la primera carga
- **Asistente de bienvenida** la primera vez que se abre GPaper (sin datos en este navegador ni sesión de Google Drive): una ventana sobre la app, que se sigue viendo detrás, con 5 pasos y «¡Todo listo!». **Bienvenida**: qué es GPaper (añadir, organizar y leer, citar), el idioma (ES · EN, discreto arriba a la derecha) y «Ya tengo un archivo o una copia» (abrir un JSON de GPaper, importar referencias o traer la copia de Google Drive). **Guardar**: archivo en este equipo, **ambos** (recomendado y elegido) o Google Drive (recomendado). **Conecta tu Google Drive**: la conexión de siempre; si falla, una pantalla con «Reintentar» o «Seguir solo con archivo local» y el detalle del error. **Tu primer proyecto**: «Proyecto nuevo» (elegido) o «Mi proyecto Prueba». **Configuración rápida**: idioma, tema, estilo de cita, vista (tabla o tarjetas) y autoguardado, que se aplican de verdad al pulsar «Terminar». **¡Todo listo!**: resumen y «Añadir mi primer paper».
- **La primera vez el proyecto abierto empieza vacío** («Mi biblioteca», con la pantalla «Empieza tu biblioteca») y los papers de ejemplo van a un proyecto aparte, **«Mi proyecto Prueba»**, que sigue en la lista de proyectos aunque se creen otros. Cuando no sale (ya se vio, o se abre desde `file://`), el arranque es el de siempre.
- Esc, ✕ (en el móvil) o «Decidir más tarde» la cierran y no vuelve a salir (`gp-onboarded`). Se maneja con el teclado (Enter avanza, ← → cambian de opción, el foco no sale de la ventana) y funciona en tema claro y oscuro y en el móvil (ventana flotante, opciones una debajo de otra). Cambiar el idioma o volver de la página de Google recarga y sigue en el mismo paso (`gp-onboard`).
- Código en `js/bienvenida.js` y `bienvenida.css` (solo se carga si sale). **Pruebas**: `prueba_bienvenida.py` (los pasos, Drive con error y conectado, los ajustes, que no vuelve a salir, que no sale con datos, inglés y móvil). Las demás pruebas arrancan como siempre: la bienvenida no sale con `navigator.webdriver` salvo que se pida (`window.GP_BV_TEST`).

## v40.53: GPaper en inglés
- **La aplicación, en inglés o en español**: Configuración → Apariencia → Aspecto → **Idioma · Language** (Automático, Español o English). Se guarda solo en este navegador. **Automático** (lo de serie) sigue al sistema: español si el navegador está en español (también catalán, gallego o euskera) y, si no, inglés.
- Todo se traduce: menús, botones, ventanas, avisos, la Ayuda, Configuración, el visor de PDF y EPUB y la versión para móviles. No se traduce lo que escribe el usuario (títulos, autores, notas, nombres de secciones y etiquetas) ni el texto de los PDF y EPUB. Las citas siguen con su propio idioma en cada estilo; en inglés, una biblioteca nueva empieza con las citas en inglés.
- En inglés, el ejemplo del primer arranque está en inglés (`ejemplo_papers_en.json`) y el buscador entiende también `journal:` (además de `author:`, `year:`, `tag:`, `section:` y `text:`).
- **Cómo funciona** (`js/i18n.js`): el código sigue escrito en español; en inglés se carga el diccionario `js/i18n-en.js` (español → inglés, unas 3700 entradas) y la página se traduce al vuelo. Las claves con `#` son patrones (un número o un nombre). Para ver en la consola los textos que se han quedado sin traducir: `i18nMissing()`.
- Pendiente: el complemento de Word, la extensión del navegador, la app Android y las páginas `privacidad.html` y `condiciones.html` siguen en español.
- **Pruebas**: `prueba_idioma.py` (idioma del sistema, el ajuste y que no se traduce lo del usuario). Las demás pruebas abren el navegador en español (`locale='es-ES'`), así que no dependen del idioma del equipo.

## App Android 1.3.0: abre gpaper.es, a pantalla completa
- La app Android abre **gpaper.es** en lugar de rmalump.github.io/GPapers. La verificación que quita la barra de dirección (`/.well-known/assetlinks.json`, con la huella de la clave de firma) tiene que estar en la raíz del dominio, y en gpaper.es la sirve este mismo repositorio.
- «Compartir → GPaper» y los enlaces de gpaper.es también van a la app.

## v40.52: ocultar la línea de privacidad y condiciones; «Instalar» desde Configuración
- **Configuración → Apariencia → Qué se ve**: la línea del final de la barra lateral («Gestor papers…», política de privacidad y condiciones del servicio) se puede ocultar, después de marcar «He leído y entiendo la política de privacidad y las condiciones del servicio». «Mostrar de nuevo» la vuelve a poner. Se guarda con tus datos (`hideInfo`). De serie se ve, que es lo que comprueba Google.
- Ayuda → Datos enlaza también las condiciones.
- **«Instalar» se abre desde Configuración** (Apariencia → Qué se ve → «⬇️ Abrir «Instalar»»), también con el botón de la barra lateral oculto.

## v40.51: logotipo nuevo (extensión 1.5.1, app Android 1.2.3)
- **Logotipo nuevo**: una «G» sobre una pila de papers, con una línea subrayada en amarillo, sobre azul marino. Es el mismo que el de la ficha de la app en Google.
- **App para Android en «Instalar»**: botón para descargar la .apk desde Releases, con el aviso de que no hace falta (la aplicación instalada desde el navegador hace lo mismo y se actualiza sola).
- **Arreglado el flujo que compila la .apk** (`.github/workflows/apk.yml`): una línea con «: » rompía el YAML y fallaba en cada subida sin llegar a compilar.
- Cambia en la pestaña del navegador, la app instalada (también el icono adaptable), el complemento de Word (usa `icon-192.png`), la extensión del navegador (1.5.1) y la app Android (1.2.3, con el fondo del icono adaptable en `#13294b`).

## v40.50: condiciones del servicio
- **Página nueva `condiciones.html`** (enlazada al final de la barra lateral, junto a la política de privacidad), para la ficha de la app en Google.

## v40.49: gpaper.es (extensión 1.5.0)
- **GPaper también en gpaper.es** (servida por Cloudflare Pages desde este mismo repositorio). La dirección de GitHub sigue funcionando y las dos se actualizan con cada versión.
- **Mudanza de datos**: en la dirección antigua sale un aviso «GPaper se ha mudado a gpaper.es» con **Llevar mis datos**. Abre gpaper.es y le pasa, de ventana a ventana (`js/mudanza.js`), todo lo que GPaper guarda en ese navegador: proyectos, copias de trabajo, PDF guardados, copias de seguridad, preferencias y la sesión de Google Drive. Los PDF enlazados desde el ordenador se copian si se pueden leer sin preguntar; si no, se vuelven a enlazar en gpaper.es. Si gpaper.es ya tenía datos, pregunta antes de sustituirlos. No se borra nada de la dirección antigua.
- **Servidor de sesión en `sesion.gpaper.es`** (web, Word y extensión): la página de Google dice «Ir a gpaper.es». Las llaves de sesión siguen valiendo.
- **El service worker guarda copias limpias de las respuestas redirigidas**: Cloudflare Pages manda `index.html` a `/`, y sin esto la app no abría sin conexión.
- **Extensión 1.5.0**: abre GPaper en gpaper.es y trabaja con las pestañas de las dos direcciones.
- **Pruebas**: `prueba_mudanza.py` (dos direcciones de verdad distintas) y `prueba_sw_redireccion.py` (un servidor que se comporta como Cloudflare Pages).

## v40.48: la app se llama GPaper (extensión 1.4.2)
- **Nombre visible: GPaper** en la web, la ayuda, la privacidad, el complemento de Word, la extensión del navegador, la extensión de VS Code (Typst), la app de Android y las guías.
- **No cambian los nombres técnicos**, para no perder nada: los archivos de la carpeta oculta de Drive (`gpapers-…`), lo guardado en cada navegador, el ID de la extensión, el código `gpapers` del servidor de sesión, los comandos de VS Code (`gpapers.…`), el paquete de Typst (`@local/gpapers`), la dirección de la web (`/GPapers/`) y el repositorio.
- **También se quedan**: la carpeta «GPapers» del Drive normal (la app la busca por su nombre) y el autor «GPapers» de las anotaciones de los PDF (así reconoce las suyas en los PDF ya anotados).
- El conversor de Typst (`conversor.wasm`) se ha recompilado con el nombre nuevo.

## v40.47: sincronizar sin cambios, más rápido
- **Menos idas y vueltas a Google Drive**: después de cada sincronización se miraba lo que llega de Word, Typst y la extensión con cuatro listados, uno detrás de otro; ahora es uno solo para los cuatro. Una vuelta sin cambios pasa de 5 listados a 2.
- **El icono deja de girar en cuanto termina lo principal**: lo de los PDF, Word y la extensión sigue después sin hacer esperar.
- **«Última vez hace X min»** se mantiene al día (se refresca cada 30 s).
- **Pruebas**: `prueba_sync.py` comprueba que «Sincronizar ahora» sin cambios hace solo esos dos listados.

## v40.46: plan B si el servidor de sesión no responde (extensión 1.4.1)
- **Si el servidor de sesión está caído**, la web, el complemento de Word y la extensión vuelven solos, durante 5 minutos, a la forma de antes: la ventana de Google con acceso de una hora. Antes de mandar a Google por el servidor se comprueba que responde (4 s como mucho); un fallo de red o un error 5xx del servidor también activa el plan B. La llave de sesión no se borra: cuando el servidor vuelve, se sigue usando.
- **Pruebas**: `prueba_servidor_sesion.py`, `prueba_word.py` y `prueba_extension.js` simulan el servidor caído.

## v40.45: Word y la extensión del navegador, también sin cortes cada hora (extensión 1.4.0)
- **Extensión del navegador**: «Conectar» abre la página de Google a través del servidor de sesión (`identity.launchWebAuthFlow`) y vuelve a la extensión con un código de un solo uso, que se canjea por la llave de sesión (`storage.local.sid`). Después, cada acceso nuevo se pide al servidor, sin ventanas. «Desconectar» borra la llave. Sin servidor (`GP.server` vacío) sigue la ventanita `navegador/conectar.html` de antes. El servidor solo acepta volver a la dirección de esta extensión (Chrome/Edge/Brave y Firefox).
- **Complemento de Word**: «Entrar con Google» abre una ventana de Word (`word/sesion.html`, con `displayDialogAsync`) que va a Google por el servidor y devuelve el código al panel; la llave se guarda en `gpw-sid` y el acceso se renueva solo. Hay que entrar una vez en Word (guarda sus datos aparte del navegador). Los manifiestos añaden el servidor a `AppDomains` (al reinstalar el complemento; sin reinstalar, también funciona).
- **Pruebas**: `prueba_extension.js` y `prueba_word.py` prueban la entrada por el servidor, la renovación sin ventanas, la llave retirada y la vuelta que no corresponde.
- Los paquetes `gpapers-chrome.zip` y `gpapers-firefox.xpi` son de la 1.4.0. El `.crx` hay que rehacerlo con la clave (`python3 navegador/empaquetar.py --clave gpapers-extension.pem`).

## v40.44: Google Drive sin cortes cada hora (servidor de sesión)
- **La sesión de Google Drive ya no se corta**: antes Google daba el acceso por una hora y había que reconectar (con un clic o con «Conectar»). Ahora un pequeño **servidor de sesión** (Cloudflare Workers, gratis, el mismo que usa Supuestos C1) guarda el permiso duradero de Google **cifrado dentro de una «llave de sesión»** que se queda en el navegador, y con ella pide a Google cada acceso nuevo, sin ventanas ni clics. El servidor no guarda nada y no ve los datos: la biblioteca sigue yendo directamente del navegador a Drive. Su código está en `RMalumP/SupuestosC1` → `servidor/`.
- **Conectar va a la página de Google y vuelve** (en vez de una ventana emergente): antes se guarda la copia de trabajo, como al abrir una web desde la app de Android. Al volver, la dirección trae un código de un solo uso (`#gpsync=…`) que se canjea por la llave (`gp-sync.sid`).
- **El permiso de la carpeta «GPapers» del Drive normal** (`drive.file`) se pide igual, en la página de Google.
- **Si Google retira el permiso**, la llave deja de valer: aparece «Conectar» y no se intenta abrir Google sola. **Cerrar sesión** borra la llave (los otros dispositivos siguen conectados).
- `SY_CFG.server` vacío vuelve al funcionamiento anterior. La CSP de `index.html` deja conectar con el servidor. La política de privacidad lo explica.
- **Sin cambios por ahora**: el complemento de Word y la extensión del navegador siguen con su forma de conectar.
- **Pruebas**: `prueba_servidor_sesion.py` (nueva, con el servidor y Drive simulados); `prueba_sync.py` sigue probando el modo sin servidor.

## v40.43: limpieza del código (auditoría)
Nada cambia para quien usa GPapers, salvo los dos arreglos del final. El código queda más ordenado y con más pruebas.
- **Fuera lo que no se usaba**: 9 funciones y constantes (`noteDel`, `toggleST`, `noteVal`, `secChips`, `dpScore`, `LN_STY`, `txKnown`, `SY_FILE_SCOPE`, `syTried`), el menú antiguo de acciones en lote (`bulkMenu`), la clave `gp-sync-try` (se escribía y nunca se leía) y unas 25 reglas de CSS sin elemento (style.css y la ventana de la extensión).
- **Migraciones de las primeras versiones, fuera**: la copia «session» de antes de los proyectos, las copias de seguridad con el JSON dentro del índice, la clave «last» y leer la copia de Drive de un solo archivo (`gpapers-sync.json`). Si en Drive solo hubiera esa copia, la sincronización se para sin tocar nada (sin ella parecería que se ha borrado todo).
- **Archivos nuevos, por tema**: `js/eventos.js` (los `data-on` y `ON_VARS`, que salen de `js/modelo.js` y `app.js`; el panel de Word ya no carga el motor de eventos), `js/ayuda.js` (la mitad de `js/config.js`), `js/notas.js`, `js/relaciones.js` y `js/gestor.js` (de `js/edicion.js`), `js/proyectos.js` (de `js/extras.js`) y `js/visor-comun.js` (lo común al visor de PDF y al lector de EPUB). El panel de Word pasa a cuatro archivos: `panel.js`, `panel-documento.js`, `panel-citar.js` y `panel-ajustes.js`.
- **El visor, con nombres por función**: `js/lectura.js` → `js/visor-lectura.js`, `js/lector.js` → `js/visor-lector.js`, `js/visor-extra.js` → `js/visor-herramientas.js` y `js/visor-mas.js` → `js/visor-menu.js`; la cabecera de `js/visor.js` tiene el mapa de los 11 archivos.
- **Más sencillo**: los ajustes del archivo se validan con una tabla (`SET_SPEC`, `EX_SPEC`) en vez de 40 asignaciones; `noAcc` y `norm` en `js/modelo.js` sustituyen a seis copias de «quitar tildes»; `PDF_N` y `pdfF` sustituyen a «pdf»/«pdf2» escritos a mano; el visor y el EPUB comparten guardar cambios, marcadores y el desplazamiento automático.
- **Comentarios**: 284 comentarios dejan de empezar por el número de versión (eso queda aquí, en el registro); el README explica la regla para nombres nuevos.
- **Pruebas**: `prueba_eventos_nombres.py` (nueva) comprueba en el navegador que cada nombre que usa un `data-on` existe, también los que se pasan como texto y las órdenes de los menús del visor; `prueba_eventos.js` lee bien las declaraciones de varias variables y avisa si un nombre de primer nivel está repetido entre archivos; `prueba_extension.js` y `prueba_vscode.js` pasan a GitHub Actions.
- **Arreglos**: el botón de pausa del desplazamiento automático en EPUB perdía la explicación («barra espaciadora, o toque en el centro») al pulsarlo; en Instalar, la extensión para Firefox se ofrece una sola vez (el .xpi sirve también para firmarlo en addons.mozilla.org).

## v40.42: captura de la página entera desde la extensión (extensión 1.3.0)
- **📸 Captura al guardar una web**: la extensión hace una captura de la página entera (simplificada de la de OneTab Drive: baja trozo a trozo, esconde las barras fijas y une las fotos) y la guarda en Google Drive como **PDF** y **PNG**.
- **Archivo aparte**: la captura no ocupa los dos PDF del paper. En la ficha, el botón **🖼 Captura** abre un menú con cada captura: ver la imagen, ver el PDF, abrir la web o quitarla del paper. Una miniatura queda como imagen del paper. Con la copia en el Drive normal activada, el PDF y el PNG se copian también a la carpeta «GPapers».
- **Enlazar la captura a un paper que ya tienes**: en la extensión, «🔗 O enlaza solo la captura a un paper de GPapers» (eliges el título de la lista). Entonces la web no se guarda como referencia: solo va la captura a ese paper.
- **Se puede quitar**: casilla «📸 Guardar también una captura» en la ventana de la extensión y ajuste en ⚙.
- **Pestaña «Guardar» más clara** (extensión): tres bloques (Qué es, Qué guardar, Dónde); «Copiar cita», «Solo apuntar» y «Con la biblioteca» en una fila aparte; en una web, elegir entre **Nueva referencia** o **Solo la captura**; el proyecto pasa al bloque «Dónde»; el botón «Guardar» siempre a la vista; el aviso de «ya está en tu biblioteca» dice qué pasará; ✎ junto al título.
- **Varias etiquetas al guardar** (extensión), con autocompletado de las tuyas y etiquetas nuevas, que GPapers crea al recogerlas.
- **Subrayados en la lista**: botón **🖍 Subrayados (N)** en cada tarjeta, que despliega los subrayados y comentarios de sus PDF/EPUB; clic abre el documento en esa página.
- **Versión para leer de una web** (extensión): el texto del artículo, sin menús ni anuncios, en un EPUB que GPapers abre en su lector para buscar, subrayar y comentar. Es el documento de la web en GPapers (se quita en la ventana o en ⚙).
- **La captura se ve dentro de GPapers** (ajustada al ancho o a tamaño real, con «Descargar») y sale en la ficha, en «Enlaces y archivos».
- **Atajo Alt+Mayús+S** para guardar la página sin abrir la ventana, y el icono dice el tipo (ART, LIB, CAP, TES…) con la lectura automática.
- **Proxy de la biblioteca automático**: si entras a una revista por el proxy de tu universidad (EZproxy y parecidos, también con el nombre reescrito), la extensión lo reconoce y pregunta si usarlo.
- **Botones 📄 y 🖼 de las tarjetas más discretos**: solo el icono, y solo si el paper tiene PDF, EPUB o captura. En Configuración → Apariencia se elige dónde van: arriba, en una columna al lado de la tarjeta, en los dos sitios u ocultos.
- **Ficha**: ▲▼ en cada apartado para ordenarlos a tu gusto, y **📌 Arriba** para ver la cita al principio de la ficha.
- **Apuntado automático** (activado de entrada, se quita en ⚙): lo que abres desde los resultados de Google Scholar y de los otros buscadores de la extensión, y desde la web de Google Scholar, se apunta solo en el registro de consultas. El botón «📒 Solo apuntar» sigue para apuntar a mano cualquier otra página.
- **La extensión también guarda en GPapers de este navegador**: además de subirlo a Drive como siempre, si GPapers está abierto en este navegador se lo entrega al momento (con el PDF, la captura y la versión para leer en la copia local). Sin Drive conectado, se guarda solo aquí: espera en la extensión hasta que abres GPapers en este navegador (lo de otro proyecto, hasta que abras ese proyecto). Lo que ya llegó así no se duplica al venir después por Drive. Con GPapers abierto, la ventana de la extensión ve tus proyectos, secciones y etiquetas aunque no haya Drive.
- Guardar dos veces el mismo PDF ya no lo repite como 2.º PDF del paper.

## v40.41: Typst y VS Code al día con el complemento de Word
- **Varias bibliografías y apartados en Typst**: lo que tienes en Word (cada bibliografía con su título o sin él, sus apartados y las obras de cada lista, también las secciones de bibliografía de GPapers) sale igual con el paquete `gpapers` y al exportar a Typst. Cada obra va en su lista, citada o no. Hace falta **Typst 0.15** o posterior.
- **Orden, números y raya del autor repetido**: si en Word eliges otro orden, números o la raya, Typst copia la lista de Word tal cual; las citas del texto siguen siendo de Typst.
- **LaTeX**: una lista por bibliografía y apartado (categorías de biblatex).
- **Extensión de VS Code 0.2.0**: «GPapers: nueva bibliografía» (título, sin título o el tuyo; la general, solo las asignadas o las que elijas), «añadir apartado», «las citas nuevas van a…» (también en la barra de abajo) y «mover la cita a otra lista» (clic derecho). Sugiere claves dentro de `claves: ("…")` y avisa de las que no están en los `.bib`.
- El complemento de Word guarda las listas en el documento (`gpbs`) para Typst y LaTeX.
- **Revisado de punta a punta** (nueva prueba `prueba_typst_completo.py`): los 11 estilos de GPapers, los 24 tipos de obra y todas las formas de cita, por el .zip y en vivo con el paquete, con una bibliografía o con varias. Arreglado:
  - **Prefijo y sufijo** de una cita («véase», «cursiva añadida») ya no se pierden: el sufijo va con la página; un prefijo dentro del paréntesis copia el texto de Word. En LaTeX, `\parencite[véase][45]{…}`.
  - **Notas al pie** (Chicago notas) con prefijo: siguen siendo nota.
  - **Estilos numéricos** (IEEE, Vancouver, UNE numérico): «Autor (año)» y «(año)» salen como la cita normal, igual que en Word, sin perder la página.
  - **MLA**: «Martín (45)» en vez de «Martín ()».
  - **APA**: fuera la coma de «(2006,)» que pone Typst en webs, audios, leyes y otros tipos.
  - **Vancouver** usa `nlm-citation-sequence` (Typst 0.15 avisaba de que `vancouver` está en desuso).
  - Las obras citadas que el estilo deja fuera de la bibliografía (p. ej. comunicaciones personales en APA) se resuelven con el mismo estilo.

## v40.40: secciones de bibliografía (GPapers y Word)
- **Secciones de bibliografía**: apartados como «Fuentes primarias» o «Fuentes secundarias», aparte de las secciones de tema. Cada paper va como mucho en una y todas se ven en **gris**.
- **Apagadas de entrada** (Configuración → Apariencia → Qué se ve → «Secciones de bibliografía»). Aun así, la ficha muestra siempre el bloque **📚 Bibliografía**, debajo de Relacionados, con el botón **＋ Secciones de bibliografía**. Al crear la primera, la función se enciende.
- **En la ficha** se elige la del paper (o «Ninguna»), y **✎ Gestionar** permite renombrar, ordenar (con ↑↓ o arrastrando), juntar y borrar.
- **Etiqueta en la lista**: el botón **📚** de la cabecera aparece cuando hay secciones de bibliografía o papers en alguna. La etiqueta solo se ve al pulsarlo: un chip gris en las tarjetas y la columna «📚 Bibliografía» en la tabla, que se puede ordenar. Clic en la etiqueta: cambiarla. El botón es propio de cada dispositivo.
- **Barra lateral y filtros**: un grupo 📚 Bibliografía con cada sección y **«Sin apartado»**, para dejar la bibliografía lista antes de entregar. Un paper se puede arrastrar a una sección. En el móvil, el grupo va en el menú de Secciones.
- **Selección**: el panel de ☑ pone a todos los elegidos en una sección de bibliografía.
- **Plantillas**: Primarias / Secundarias, Legislación / Jurisprudencia / Doctrina, Libros / Artículos / Webs y Por capítulo. Las que encajan traen su regla por tipo.
- **Reglas automáticas** (modo Completo): «los de tipo Ley van a Legislación», «los de la etiqueta X van a Primarias». Se aplican a los papers sin sección al crear la regla, al guardar un paper nuevo y con «Aplicar ahora». Lo que se pone a mano manda.
- **Exportar** con «Separar por secciones de bibliografía»: el título, debajo lo que no va en ninguna y luego cada sección con su subtítulo.
- **Word**: en Documento → Bibliografías, **📚 Usar las secciones de GPapers** crea un apartado enlazado por sección. Esos apartados llevan sus papers y su nombre: lo que muevas en GPapers se mueve allí al actualizar. Cada lista puede llevar también «Sección de bibliografía: X».
- **Word → GPapers**: «＋ Apartado» con **también en GPapers** crea la sección en GPapers (o se enlaza a una que ya se llame igual). Al mover una cita de lista (Editar cita), **También en GPapers** cambia su sección para todos los documentos. GPapers lo aplica al sincronizar.
- **Mover solo en un documento** (modo Completo): la ficha dice en qué lista va el paper en cada documento con varias listas, y se puede cambiar solo para ese documento. Se aplica la próxima vez que se abre en Word.
- Si una sección enlazada se borra en GPapers, el panel de Word lo avisa. Si se apaga la función, lo asignado se conserva. Todo va en el JSON (`bibSecs`, `bibRules` y `bibIds` en cada paper) y se sincroniza con Google Drive.

## v40.39: arreglos de la auditoría
- **Ajustes → «Botón Instalar en la barra lateral»**: al cambiarlo, el botón aparece o desaparece en el acto (antes daba un error y no cambiaba hasta más tarde).
- **Olvidar la copia de sesión**: si el navegador no deja borrar (IndexedDB falla), ahora lo dice y no borra nada; antes avisaba «Datos de este navegador borrados» aunque los datos seguían ahí.
- **Visor → Modo de lectura → «Girar la página N»**: el botón no hacía nada (daba un error); ahora gira la página.
- **Word: la bibliografía no pisa texto que no escribió GPapers.** Antes, cada «Actualizar» (y cada cita nueva) rehacía por completo el control de la bibliografía, aunque dentro hubiera texto tuyo o el documento llegara con un control «gp:bib» alrededor de otro texto. Ahora GPapers apunta lo que escribió; si encuentra otra cosa, no la toca y avisa arriba con **Ir** y **Rehacer la bibliografía**.
- Pruebas: al día con «Citado en tu trabajo» y «Typst (desde Word)»; `prueba_eventos.js` comprueba también que ningún `data-on` usa una `const`/`let` que no esté en `ON_VARS`; cada prueba del navegador usa su propio puerto (dos parejas compartían uno y fallaban si se pasaban a la vez). `prueba_citar.py` ya no guarda la carpeta de OPFS en IndexedDB: eso tiraba el Chromium sin ventana de GitHub (`TargetClosed`); la prueba le da la carpeta con `tyDirH`.

## v40.38: orden, números y autor repetido en la bibliografía de Word
- **Orden**: como manda el estilo, autor A→Z o Z→A, por aparición en el texto, por año (antiguo → reciente o al revés) o por título.
- **Números**: como el estilo, numerada (1., 2., 3.…) o sin números.
- **Varias obras del mismo autor** (opcional): el nombre entero o, desde la segunda, una raya: ——— (2021), — (2021) o - (2021).
- Hay una **regla general** (Ajustes, Documento y los menús **Ordenar** y **Números y autor** de la cinta) y cada bibliografía o apartado puede tener la suya (Documento → 📚 Bibliografías → Orden y números).

## v40.37: lo nuevo de la bibliografía, también en la cinta de Word
- Grupo **Bibliografías** en la pestaña GPapers: **Bibliografía aquí** (📍), **Otra bibliografía** y **Apartado** (con tu título seleccionado en Word lo usan directamente; si no, abren el campo en el panel) y el menú **Citas van a** (elegir lista o apartado, o «según cada lista»).
- Grupo **Herramientas**: **Tabla de síntesis**, **Títulos de secciones**, **Copia para entregar** y **Ajustes**.
- Manifiesto 1.4: hay que volver a ejecutar `instalar.cmd` para ver los botones nuevos.

## v40.36: apartados dentro de la bibliografía y a qué lista va cada cita (Word)
- **Apartados dentro de una bibliografía**: el título principal («Bibliografía») y debajo sus apartados («Fuentes primarias», «Fuentes secundarias»…), cada uno con su subtítulo y sus obras. Se crean en Documento → 📚 Bibliografías con **＋ Apartado**. Las bibliografías aparte siguen funcionando igual.
- **Las citas nuevas van a…**: eliges una lista o apartado y todas las citas que pongas desde entonces van ahí, hasta que lo cambies. En Citar se ve a dónde van, con **✕ quitar**.
- **Mover una cita de lista**: con el cursor en la cita, el editor tiene **Va en la bibliografía**.
- Una obra asignada a mano (desplegable junto a cada obra) manda sobre lo que digan sus citas; lo que digan las citas, sobre lo que lleve cada lista.
## v40.35: el panel del visor de PDF, en el lado que quieras
- El panel de **Anotaciones, Índice, Páginas, Figuras y Referencias** puede ir **a la derecha** (como hasta ahora), **a la izquierda**, **abajo** o **arriba**. Se elige en ⋯ → ⚙ Ajustes del visor, y se recuerda en el dispositivo.
- Su **tamaño se arrastra** por el borde (ancho a los lados, alto arriba y abajo; cada uno se guarda aparte). Doble clic en el borde: el tamaño de siempre. También con las flechas del teclado.
- Abajo o arriba, las anotaciones van en columnas y los filtros y botones en una fila cada uno, para que quepan más.
- Con las notas del paper al lado del PDF, el panel abajo o arriba ocupa todo el ancho, debajo o encima de los dos.
- En el ordenador y la tablet. En el móvil sigue siendo la hoja que sube desde abajo.
- Arreglado de paso: el panel heredaba el alto de pantalla de la barra lateral de la lista y su parte de abajo (⬇ PDF anotado, Anki) podía quedar fuera de la vista.

## v40.34: título de la bibliografía y varias bibliografías en Word
- **El título sale en español** («Referencias») aunque GPapers exporte en inglés. Solo sale «References» si el documento está en inglés (Ajustes → Idioma de citas y bibliografía).
- **Título propio o sin título**: en Documento → **📚 Bibliografías y sus obras**, escribe el título que quieras («Bibliografía», «Obras citadas»…) o déjalo vacío para que no lleve ninguno.
- **📍 La bibliografía va aquí** sobre tu propio título (o en el párrafo vacío de debajo): usa ese título y **no pone otro**.
- **Varias bibliografías con nombres distintos** («Fuentes primarias», «Bibliografía secundaria», una por capítulo…): cursor donde va, título y **＋ Añadir aquí**. Cada una lleva: todas las obras, las citadas en su parte del documento, solo las que le asignes, las que no van en ninguna otra, o las de una sección, etiqueta o tipo. Un desplegable junto a cada obra la pone solo en la lista que elijas. Si una obra no sale en ninguna, el panel y la revisión lo avisan.
- En los estilos numéricos, cada entrada lleva el mismo número que su cita en el texto.

## v40.31: tres botones nuevos en la cinta de Word
- **Editar cita**: abre en el panel la cita donde está el cursor.
- **Añadir a bibliografía**: si tienes seleccionado en Word el título de un paper, lo pone en la bibliografía sin citarlo; si no, abre la ventana de búsqueda en modo «añadir a la bibliografía». Si la obra ya está, lo dice; si la habías quitado, vuelve.
- **Editar bibliografía**: abre la lista de obras de la bibliografía en Documento.
- Manifiesto 1.3: hay que volver a ejecutar `instalar.cmd` para ver los botones.

## v40.33: el visor de PDF como lector de papers (solo en el visor completo)
- **🪪 Tarjeta de la referencia al pasar el ratón por una cita** («[12]», «[3, 5]» o un enlace a la bibliografía): título, autores, año, revista, veces citado y el principio del resumen (de OpenAlex, solo si es la misma referencia), con **✓ Ya en tu biblioteca / 📝 Abrir** o **➕ Añadir a GPapers**, y **➜ Ir** a la bibliografía. Funciona también en PDF sin enlaces.
- **📑 Índice sacado del texto**: si el PDF no trae índice, se arma con los títulos de sección y se puede tocar para ir.
- **📚 Pestaña Referencias**: la bibliografía del PDF una a una, con ✓ si ya la tienes y ➕ para añadirla.
- Las tres van en el visor **completo** y no en el **sencillo**; se quitan o ponen en Configuración → Apariencia → Visor de PDF y EPUB. Con muchas pestañas en el panel, las que no están abiertas se ven solo con su icono.

## Extensión del navegador 1.2.1: la página se lee solo al pulsar el botón
- La ventana de la extensión ya **no lee la página sola**: muestra **📄 Leer esta página**. En las páginas de Google Scholar explica que cada resultado se guarda con «＋ GPapers».
- Si una página tarda más de 12 segundos en leerse, lo dice en vez de quedarse «Leyendo la página…».
- Quien prefiera lo de antes (leer sola y encender el icono + / ✓ al cargar cada página) lo activa en ⚙.

## v40.32: páginas web en la bibliografía y registro de consultas (extensión 1.2)
- **Una web cualquiera se guarda como referencia de página web**, con su dirección y la **fecha de consulta** (en vez de guardar una copia de la página). La ventana de la extensión la muestra directamente.
- **Registro de consultas** en tu Google Drive: la extensión apunta, con fecha y hora, lo que guardas, lo que buscas (Scholar, PubMed, Dialnet…, con cuántos resultados) y las páginas que marcas con **📒 Solo apuntar** (también en el clic derecho). Se descarga desde la extensión (⚙) o desde Instalar → «GPapers para el navegador», y con la copia en el Drive normal activada queda en la carpeta «GPapers» como «Registro de consultas web.txt».
- **Botón «🌐 Webs»** (opcional, apagado de entrada, en Configuración → Apariencia → Qué se ve): las páginas web guardadas con la extensión **no salen en la lista** salvo que lo actives; siguen en la biblioteca y se pueden citar. Las dos cosas se cambian también desde la extensión (⚙ → En GPapers) y GPapers lo aplica al sincronizar.

## Extensión del navegador 1.1: tres pestañas y más ayudas
- **Google Scholar tiene su propia pestaña**; los buscadores especializados (PubMed, OpenAlex, Dialnet…) van en otra, «Otros buscadores».
- **PDF gratuito** (OpenAlex/Unpaywall) si la página no lo da, **aviso de retractados**, el icono se pone **✓** si el paper ya está en tu biblioteca.
- **📋 Copiar cita** en APA, MLA, Chicago, Harvard, Vancouver, IEEE o UNE-ISO 690; **🔓 proxy de la universidad**; **nota desde lo subrayado**; **importar .bib y .ris**; en las listas de DOI, el título de cada uno.
- GPapers acepta también referencias RIS que lleguen desde la extensión.

## v40.30: GPapers para el navegador (extensión para Chrome, Edge, Brave y Firefox)
- **Guardar el paper de la página** con un clic, como el conector de Zotero: lee los datos de la página (`citation_*`, Dublin Core, PRISM, JSON-LD, COinS), busca el **DOI** y los completa con doi.org o PubMed. Reconoce arXiv. Se elige proyecto, sección y etiqueta, se puede corregir el título y añadir una nota, y avisa si el paper **ya está** en la biblioteca.
- **El PDF, si lo encuentra**, con tus cookies (vale el acceso por la universidad); un PDF sin datos va a **«PDF por citar»**. En una página con varios DOI, los muestra para guardar los que marques.
- **Google Scholar** dentro de la extensión: buscar (con lo seleccionado), filtros de año y revisiones, **❝ Citar** con los estilos de Scholar y BibTeX, Citado por, Relacionados, Versiones y **＋ GPapers** en cada resultado. En la página de resultados de Scholar, un botón **＋ GPapers** en cada uno.
- **Cómo llega**: la extensión deja cada paper en la carpeta privada de Google Drive y **GPapers lo añade al sincronizar** (con su PDF, que se abre desde Drive). Si ya estaba, le pone el PDF si no tenía y la nota.
- **Instalar → GPapers para el navegador** descarga la extensión. Detalles en `navegador/LEEME.md`.
## v40.29: lo que tenía el complemento de Zotero (editar citas, prefijos, ibid y más)
- **Editar una cita ya puesta**: pon el cursor en una cita y el panel la abre. Cambia la página, el tipo, el prefijo y el sufijo, la forma (paréntesis, narrativa o año), añade o quita obras, o quita la cita. **Guardar** la rehace (con Deshacer).
- **Prefijo y sufijo**: «＋ prefijo/sufijo» en Citar: (véase García, 2021, p. 4, cursiva añadida). En notas, igual.
- **Tipo de localizador**: página, capítulo, sección, párrafo, figura, tabla, volumen o artículo (cap. 3, fig. 2…).
- **Aviso si cambias una cita a mano**: Actualizar ya no pisa tu texto. Sale un aviso arriba con **Ir**, **Mantener mi texto** o **Volver a la de GPapers**.
- **Editar la bibliografía** (Documento): desmarca una obra citada para que no salga, o busca y añade obras sin citarlas.
- **Ajustes**: idioma de citas y bibliografía por documento (español o inglés), notas **al final del documento** en vez de al pie, **Ibid.** automático en Chicago notas, ordenar o no las obras de una misma cita y **rehacer solo al pulsar ↻ Actualizar** para documentos largos.
- **ibid** en el buscador o `@ibi` en el texto: lo último que citaste.

## v40.28: sugerencias al escribir en Word (gris con Tab, ventana, símbolo y atajos a elegir)
- **Sugerencia en gris**: al escribir `@gar`, detrás del cursor sale en gris lo que falta de la clave y la cita a la que lleva. **Tab** la acepta; si sigues escribiendo, cambia o se va.
- **La clave que escribes, en color** (rosa fuerte) mientras buscas; si la dejas, vuelve a su color.
- **Ventana de búsqueda automática** (a elegir): al escribir el símbolo se abre sola y lo elegido sustituye al símbolo.
- **Ajustes → Citar escribiendo en el texto**: el símbolo (`@`, `@@`, `#`, `+` o `\`), el modo (gris, ventana o solo el panel), el color y convertir sola la clave entera.
- **Ajustes → Atajos de teclado**: cambiar «aceptar la sugerencia» (y 2…5 siguen al 1), la ventana de búsqueda y el PDF, por ejemplo `Alt+1`. Necesita Microsoft 365.

## v40.27: panel de Word rediseñado y bibliografía automática
- **Barra fija arriba** en todas las pestañas: proyecto (punto verde si está conectado), **estilo del documento** (se cambia con un clic) y **↻ Actualizar**. Pestañas nuevas con icono: Citar, Lecturas, Documento, **Exportar** y Ajustes.
- **Citar**: la forma de cita en tres botones, la línea **«Se insertará: (García, 2021, p. 45)»**, los filtros recogidos y cada paper con etiquetas (cuántas veces lo citas, tipo, lectura, PDF y subrayados, retractado).
- **Bibliografía automática** (activada por defecto, en Ajustes): cada obra que citas, desde el panel o con **@**, entra sola en la bibliografía con el estilo del documento. Si aún no hay, se crea al final. **📍 La bibliografía va aquí** (Documento) la pone o la mueve donde está el cursor.
- **@clave escrita entera** seguida de un espacio o un signo (`@garcia2021memoria,`) se convierte sola en cita, sin pulsar nada.
- **Deshacer** en el aviso tras citar, convertir claves o poner una obra solo en la bibliografía.
- **Documento**: acciones en tarjetas, cifras grandes, **avisos de Revisar con botón** (Ir, Insertar, Arreglar, Convertir), papers citados plegables y herramientas aparte.
- **Exportar**: **Copia para entregar** (un .docx con citas y bibliografía como texto normal, sin tocar el original), Typst, LaTeX y **solo la bibliografía** (texto con el estilo, BibTeX o copiar con formato).
- **Lecturas**: buscar en todos los subrayados y notas a la vez y filtrar por color.
- **Primera vez guiada** (conectar, proyecto y estilo, primera cita), **? Ayuda** con los atajos y las @claves, y **modo oscuro** automático según Word (o a elegir).
- **Pestaña GPapers en la cinta de Word** (Microsoft 365): Citar, Buscar y citar, Actualizar todo, Bibliografía, Convertir claves, Revisar, Abrir PDF, Subrayados, Exportar y el menú Estilo. Manifiesto 1.2: hay que volver a ejecutar `instalar.cmd`.

## v40.26: exportar a LaTeX y avisos de citas en VS Code
- **Word, «⬇ Exportar a LaTeX»**: un .zip con `main.tex` completo (clase report para tesis o article para artículos), `refs.bib` y las imágenes, listo para subir a Overleaf. Usa el mismo lector que Typst: títulos, listas, tablas, notas al pie, figuras con su pie, enlaces y citas de GPapers como `\parencite`, `\textcite` o `\citeyear` de biblatex, con la página. Estilos: APA → `apa`, IEEE → `ieee`, MLA → `mla`, Chicago autor-fecha → `authoryear`, Chicago notas → `verbose-note`, Vancouver → `numeric-comp`, UNE/ISO 690 → `iso-authoryear` / `iso-numeric`. Con «Igual que en Word», las citas y la bibliografía se copian como texto.
- **VS Code**: aviso amarillo en las citas `@clave` cuya clave no está en ningún `.bib` (ni es una etiqueta del documento). Extensión 0.1.1.

## v40.25: GPapers para Typst (paquete y extensión de VS Code)
- **Paquete de Typst `gpapers`** (`typst/gpapers`): lee tu `.docx` directamente con el mismo lector en Rust del complemento de Word. Guardas en Word y la vista previa de Typst se rehace sola, con la plantilla de tesis o de artículo, las citas con el estilo del documento y la bibliografía. Sin `refs.bib`, las citas salen tal como están en Word.
  `#import "@local/gpapers:0.1.0": *` · `#show: tesis.with(..metadatos(doc))` · `#docx(doc, bib: read("refs.bib"))`.
- **Extensión de VS Code «GPapers para Typst»**: sugerencias al escribir `@` con autor, año y título; buscador (Ctrl+Alt+Mayús+C) que pregunta la página y admite varias a la vez; la referencia al pasar el ratón; y «GPapers: nuevo main.typ desde un documento de Word».
- **⬇️ Instalar → «Descargar para Typst (.zip)»**: el paquete, la extensión (.vsix, montada en el momento con lo publicado en GitHub), `instalar.cmd` (paquete en tu usuario y extensiones de VS Code, con Tinymist para la vista previa), `desinstalar.cmd` y `LEEME.txt` (también typst.app, Mac y Linux).
- **Word, «🔗 En vivo con Typst»**: guarda las claves en el documento y, tras cada cambio, pone al día el `.bib` en tu Drive privado sin exportar. GPapers escribe `refs.bib` junto al `.docx` si eliges su carpeta.
- La plantilla y el conversor pasan a `typst/gpapers/` (un solo sitio para Word y para el paquete).

## v40.24: el .bib de Typst en Drive y en los dos editores
- Al **exportar a Typst** desde Word, el `.bib` del documento (con sus claves de cita) se guarda también en la **carpeta privada de tu Drive**, la misma de la sincronización: nadie más lo ve.
- GPapers lo recoge al sincronizar y lo **rehace con tus datos al día** (mismas claves). En **Configuración → Notas y citas → Typst (desde Word)**:
  - **typst.app**: «⬇ refs.bib» baja el archivo para subirlo al proyecto.
  - **VS Code**: «📁 Carpeta para VS Code» elige la carpeta donde descomprimes los zip; GPapers escribe `<documento>/refs.bib` solo en cada sincronización (Chrome o Edge, mejor con GPapers instalado). La carpeta se recuerda en ese ordenador.
- El zip lleva un `LEEME.txt` con los pasos para typst.app y para VS Code. Al volver a exportar se mantienen las claves de la vez anterior.

## v40.23: de Word a Typst
- **⬇ Exportar a Typst** (complemento de Word, pestaña Documento): baja un `.zip` con `main.typ` (el texto con títulos, negritas y cursivas, listas, citas en bloque, tablas, notas al pie, figuras con su pie e imágenes), `plantilla.typ`, `refs.bib` y las imágenes. Se abre en typst.app o en VS Code y da un PDF maquetado.
- Las **citas de GPapers pasan a citas de Typst** (`@clave[p. 45]`, narrativas y solo año) con el estilo equivalente (APA, IEEE, Chicago, MLA, Vancouver, UNE/ISO 690). Con «Texto fijo» se copian tal como salen en Word, útil para estilos sin equivalente.
- **Dos plantillas** (`typst/plantillas/plantilla.typ`): **tesis** (portada, índice, capítulos en página nueva, números romanos y luego arábigos) y **artículo** (título, resumen, palabras clave).
- **Claves compartidas**: las claves BibTeX se guardan en el documento (`gpk`), así el texto y el `.bib` siempre coinciden. El código de claves, BibTeX y zip pasa a `js/bib.js`, común a la app y al complemento.
- El lector del `.docx` está escrito en **Rust** (`typst/conversor`) y compilado a WebAssembly (`word/conversor.wasm`). Más adelante Typst podrá usar el mismo archivo para leer el `.docx` directamente.

## v40.22: instalar la app y el complemento de Word desde un botón
- **⬇️ Instalar** (antes «Añadir app»): una ventana con las dos instalaciones. La aplicación (PWA) y **GPapers para Word**: «Descargar el complemento (.zip)» baja `GPapersWord.zip` con todo lo publicado en GitHub. Se descomprime y **doble clic en `instalar.cmd`**: registra el complemento en Word para tu usuario, sin carpeta compartida ni permisos de administrador. `desinstalar.cmd` lo quita.
- El botón se puede ocultar en **Configuración → Apariencia**; el ajuste (`hideInstall`) se guarda en el JSON del proyecto.
- Sale el archivo `.reg` (necesitaba una carpeta fija); `word/LEEME.md` explica la instalación nueva.

## v40.21: Word, más productivo
- **📄 Ir al PDF**: en Documento, junto a cada página citada, y con **📄 PDF de la cita del cursor** (Ctrl+Alt+Mayús+P), se abre GPapers con ese PDF en esa página.
- **✔ Revisar**: citas literales (entre comillas) sin página, papers sin año o sin autor, artículos sin DOI, retractados, borrados, posibles duplicados, falta de bibliografía o bibliografía sin actualizar y @claves sin convertir.
- **Notas en los dos sentidos**: la pestaña «Subrayados y notas» inserta tus notas de un paper como párrafo de borrador con su cita; **➕ Mandar lo seleccionado** lleva un texto de Word a las notas del paper en GPapers (entra al sincronizar, una sola vez).
- **▦ Tabla de síntesis**: los papers de una sección, una etiqueta o la lista de Citar, con columnas a elegir (revista, tipo, etiquetas, notas) y la cita viva en la primera.
- **Notas al pie**: con Chicago notas (o si lo marcas en ⚙ con otro estilo), cada cita va como nota al pie de Word: completa la primera vez y abreviada después. Necesita Word 2019 o posterior.
- **▤ Títulos desde mis secciones** y, en Documento, **por capítulo**: palabras y los papers de su sección que faltan por citar.
- **Progreso**: palabras del documento y de hoy, con un objetivo diario (⚙).

## v40.20: sugerencias al escribir @ en Word
- **Escribe @ en el documento** y el principio del autor o de la clave (`@gar`, `@garcia2021`): el panel muestra arriba hasta 5 papers posibles, que se afinan según escribes. Clic en uno, o **Ctrl+Alt+Mayús+1…5** sin salir del texto, y lo escrito se cambia por la cita (con la forma y la página del panel; `[-@…` = solo el año). Word no deja poner la lista junto al cursor, por eso sale en el panel.
- **🔎 Ventana de búsqueda** (o **Ctrl+Alt+Mayús+C**): una ventanita aparte; escribes (`wolf, 12` = con página), ↑↓, **Enter** inserta, **Mayús+Enter** añade al grupo, **Tab** cambia la forma, **Esc** cierra.
- **Ctrl+Alt+Mayús+G** abre el panel, y hay un botón **GPapers** en la pestaña Inicio.
- Los atajos necesitan Word 2408 o posterior y el nuevo `manifest.xml` (v1.1). Si tu Word no lo carga, `manifest-basico.xml` es el de antes.

## v40.19: citar más rápido en Word
- **Enter** en el buscador inserta el primer resultado (Mayús+Enter, al grupo); con las flechas te mueves por la lista.
- **@claves en el texto**: escribe `@clave` (Autor (año)), `[@clave, p. 45; @otra]` ((Autor, año, p. 45; …)) o `[-@clave]` ((año)) y pulsa «@ Convertir claves» o «Actualizar todo». Vale el principio de la clave si solo hay un paper (`@garcia2021`). Avisa de las que no encuentra.
- **⤵ Buscar lo seleccionado**: con el cursor en una entrada de la bibliografía (o un trozo seleccionado), el panel muestra su paper para citarlo donde quieras. **Solo los de este documento** filtra la lista a lo ya citado.
- **📚 Solo en la bibliografía**: una obra que va en la bibliografía sin citarla en el texto. Se ve y se quita en Documento.
- **Aviso de obras sin cita**: en Documento, las obras de la bibliografía que no se citan en el texto (la de GPapers sin actualizar o una escrita a mano bajo «Referencias»), con clic para citarlas, y las referencias escritas a mano que no están en GPapers.

## v40.18: guía del complemento de Word
- Nueva guía `word/LEEME.md`: qué hace cada pestaña, cómo instalarlo (carpeta compartida o archivo `.reg`), cómo pasar de la versión de prueba y el primer uso.
- La ayuda de la app explica «❝ Como cita», los filtros de citados y GPapers para Word.

## v40.17: «Citado en Word» dentro de GPapers
- Al sincronizar, GPapers lee lo que el complemento de Word guarda en Drive (solo los documentos de este proyecto, y solo si cambiaron) sin tocar tus datos.
- **Ficha → Citar → 📄 Citado en Word**: en qué documento, cuántas veces, en qué capítulo › apartado y qué páginas se citan.
- Los papers citados en Word se marcan solos como **❝ Citados**, y la marca de la tarjeta lleva las veces (❝ 4).

## v40.16: complemento de Word, subrayados y documento
- **🖍 Subrayados**: eliges un paper (solo salen los que tienen subrayados) y ves sus subrayados con sus colores, en orden de página. Clic = el texto entre comillas y detrás su cita con la página: «La atención cae a los veinte minutos» (Lozano, 2019, p. 5). Con APA y Derecho, 40 palabras o más van en un párrafo con sangría. Los ya usados en el documento quedan marcados.
- **📄 Documento**: cuántos papers y citas hay, cada paper con cuántas veces y dónde (capítulo › apartado, según los títulos de Word, y la página citada); clic para ir a la cita. Avisos de papers que ya no están en GPapers y de retractados. «Papers de una sección aún sin citar».
- **Lo citado, a Drive**: el panel guarda en la carpeta oculta un archivo por documento (`gpapers-word-<id>.json`; en los demás proyectos, `gpapers-p-<proyecto>-word-<id>.json`) con qué papers se citan, cuántas veces y dónde. No toca tus datos: GPapers lo lee aparte (v40.17). Solo se sube si cambió.

## v40.15: complemento de Word (primera versión: citar)
- **GPapers para Word** (`word/`): un panel a la derecha de Word que lee tu biblioteca desde Google Drive (la misma cuenta, el mismo permiso que la app, sin tocar Google Cloud) y usa los mismos archivos de citas de la app, así que las citas salen idénticas, estilos propios incluidos.
- **❝ Citar**: buscador (autor, año, título, etiqueta o clave), filtros por sección y etiqueta, campo **Página** y tres formas: (Autor, año), Autor (año) y (año). Clic = insertar; **＋** o Mayús+clic = añadir a un grupo, que se inserta en orden alfabético: (García y López, 2021; López, 2019).
- **Citas vivas**: cada cita es un control de contenido de Word; lo que cita (papers, páginas, forma) va dentro del propio .docx. **↻ Actualizar todo** rehace citas y bibliografía con lo último de GPapers: autores corregidos, letras 2021a/2021b (APA: por el título), números por orden de primera cita en IEEE y Vancouver.
- **Bibliografía** (pestaña Documento): solo con lo citado, en el estilo del documento, con sangría francesa (y los anexos en Derecho).
- **⚙ Ajustes** guardados en el documento: proyecto de GPapers, estilo de cita, «Actualizar al abrir». **Quitar el complemento del documento** deja citas y bibliografía como texto normal para entregarlo.
- Sin conexión usa la última copia de la biblioteca guardada en el panel.
- Prueba nueva con un Word falso: `python3 pruebas/prueba_word.py .` (`pruebas/word_falso.js`).

## v40.14: tus referencias (.bib) siempre al día en Drive
- **Configuración → Citas → «Mantener mis referencias (.bib) en mi Drive»**: un archivo `<proyecto>.bib` en la carpeta «GPapers» de tu Drive normal (la misma de los PDF), que se rehace solo en cada sincronización si cambió algo. Con Google Drive para ordenador aparece en tu PC (p. ej. `G:\Mi unidad\GPapers\Tesis.bib`) y Overleaf, Typst o TeXstudio tienen toda tu biblioteca para citar.
- Antes de crearlo se fijan las claves de cita que falten, así `\cite{clave}` no cambia aunque edites el paper.
- Usa el permiso `drive.file` (la app solo ve lo que crea), el mismo de «Guardar también los PDF en mi Drive normal»; si no lo tenía, lo pide al activarlo. Si borras el archivo en Drive, se crea otro.

## v40.13: borrador en Word con tus subrayados
- **Exportar → «🖍 Resumen de anotaciones y borrador…» → «⬇ Borrador en Word»**: un .docx para empezar a escribir encima. Un apartado por paper (título con la forma narrativa de la cita, p. ej. «García y López (2021) · título»), cada subrayado entre comillas con su cita en el texto del estilo principal y la página (en un EPUB, el capítulo), tus comentarios y las notas del paper debajo, y la bibliografía al final en una página aparte.
- Con APA y Derecho, los subrayados de 40 palabras o más van en bloque, con sangría y sin comillas.
- Los papers salen del alcance de Exportar: seleccionados, visibles, todos o «❝ Solo los citados».
- El Word lleva ahora también el estilo «Título 2» (para el índice de Word).

## v40.12: papers citados y bibliografía de lo citado
- **Marca «❝ citado»** en cada paper, con la fecha de la primera vez. Se pone sola al usar **❝ Como cita** (v40.11) y a mano desde la selección (☑ → «❝ Citado en tu trabajo»: Sí / No). La tarjeta y la tabla muestran ❝ delante del título.
- **Filtros «❝ Citados» y «Sin citar»** junto a los de lectura, con cuántos hay. Solo salen cuando hay algún paper citado.
- **Exportar → Papers → «❝ Solo los citados»**: la bibliografía (Word, texto, BibTeX…) solo con lo que has citado, en el estilo elegido. También en el resumen de anotaciones.
- En el JSON es el campo `cited` del paper (aaaa-mm-dd), solo en los citados; se sincroniza con Drive como cualquier otro campo.
- Pruebas: `python3 pruebas/prueba_citar.py .` (ahora también los citados).

## v40.11: copiar un subrayado o una nota como cita
- **❝ Como cita** en la ventanita de cada subrayado del visor de PDF y del lector de EPUB, y **❝ Copiar como cita** en el menú ⋯ de cada nota de la ficha. Copia el texto entre comillas con la cita en el texto del **estilo principal** y la página (en un EPUB, el capítulo): «La memoria de trabajo limita el aprendizaje» (García y López, 2021, p. 45).
- Formato en Configuración → Citas → «Formato de ❝ Como cita»: **Word o Google Docs** (con formato: cursivas reales al pegar), **LaTeX** (`«…» \cite[p.~45]{clave}`), **Typst** (`«…» @clave[p. 45]`) o **Markdown/Pandoc** (`«…» [@clave, p. 45]`). En los tres últimos la clave de cita se fija al copiar, como en «Cita».
- En Word, con APA y Derecho, una cita de 40 palabras o más va en bloque, con sangría y sin comillas, y la cita detrás del punto (APA 7). Con Chicago notas y bibliografía, el texto y debajo la nota para el pie.
- Una nota que empieza por «texto» (p. N), la que deja «📝 A las notas» del visor, se copia como cita textual con esa página; cualquier otra nota, como paráfrasis: el texto sin comillas y la cita detrás.
- El código va en `js/citar.js`, que no se carga al abrir la app: se descarga la primera vez que se usa (el service worker lo guarda para usarlo sin conexión). Ajuste nuevo en el JSON: `settings.citeFmt`.
- Prueba nueva: `python3 pruebas/prueba_citar.py .` (`SHOTS=carpeta` guarda capturas).

## v40.10: visor de PDF y EPUB sencillo o completo, con las funciones a elegir
- **Visor Sencillo o Completo**, en ⋯ → ⚙ Ajustes del visor (arriba) y en Configuración → Apariencia → «Visor de PDF y EPUB». El **Sencillo** deja lo básico: subrayar y comentar, notas sueltas, 📝 notas del paper, índice y miniaturas, buscar, doble página, página a página, desplazamiento automático, pantalla completa, modo noche y sepia, 🔒 candado del tamaño y ✂ recorte de márgenes. El **Completo**, todo lo de antes.
- **Funciones a elegir, una a una** (39): en Configuración, una fila por función con dos casillas, **Sencillo** y **Completo**, independientes: quitar algo del sencillo no lo quita del completo, y al revés. Cada columna tiene «↺ de serie». En el visor, **☑ Elegir funciones** cambia las del modo que se está usando.
- Una función apagada pierde sus botones, menús, atajos de teclado (y su línea en la lista de atajos) y su orden en Ctrl+K. Si estaba en marcha (recorte, regla, columna a columna, texto adaptado, automático, doble página…), se para; la preferencia de este dispositivo se guarda y vuelve al encenderla. No se borra nada de lo hecho: las zonas, los trazos o los subrayados con línea siguen ahí.
- Siempre están: subrayar en colores, comentar, copiar, el panel de anotaciones, ↩ Volver, ⬇ PDF anotado, recordar dónde ibas, los enlaces del PDF y la pantalla encendida.
- Mientras no se elige, el visor sigue al modo de la app (Configuración → Apariencia → Modo de la app); los proyectos que ya existían quedan en Completo. Se guarda en el JSON (`settings.vwMode` y `settings.vwFeat`) y llega a los otros dispositivos.
- Archivo nuevo: `js/visor-funciones.js`. Prueba nueva: `python3 pruebas/prueba_visor_modos.py .` (ordenador, iPad en vertical, Pixel 7 y iPhone SE; `MODOS_SHOTS=carpeta` guarda capturas).

## v40.9: arreglos en el móvil (ficha del paper, tarjetas y enlaces en la app de Android)
- **Tarjetas**: tocar (o hacer clic en) el título abre la ficha para editar, como en la tabla. Mantenerlo pulsado en el móvil sigue sirviendo para arrastrar la tarjeta.
- **Enlaces a otras webs en la app de Android**: el DOI de una tarjeta (y cualquier enlace que se abría en una pestaña nueva) dejaba la pantalla en negro y, al volver atrás, se cerraba la app. Ahora, dentro de la app, se abre en la misma ventana con la barra de Chrome (con ✕), y «Atrás» vuelve a GPapers. Antes se guarda la copia de trabajo. En el navegador y en la PWA instalada se sigue abriendo en una pestaña nueva. No hace falta un APK nuevo.
- **Ficha de un paper en el móvil**: cabecera en una sola fila (✕, el título en dos líneas como mucho y «Guardar»), pestañas con nombre corto («Todo», «Clasificar») que caben sin desplazarlas (también en 320 px), «Ver todo» sin cajas dentro de cajas, imagen más pequeña junto al título, botones de Lectura y estrellas más grandes, «Rellenar / OpenAlex / Parecidos» repartidos a lo ancho.
- **Enlazar un PDF en el móvil**: la fila del PDF es una tarjeta: el nombre del archivo, debajo «Cambiar…», «Abrir» y «Página» al lado de su casilla, y después la copia en Drive a lo ancho con ✕. «Relacionar con» y «Buscar un paper…», uno debajo del otro.
- Pruebas: `python3 pruebas/prueba_v409.py .`

## v40.8: doce mejoras del visor de PDF
- **Añadir a GPapers desde una cita**: al tocar una referencia ([12] o «Autor, 2019»), la vista previa dice si ese paper ya está en la biblioteca («✓ Ya en tu biblioteca» y «📝 Abrir») o deja «➕ Añadir a GPapers»: busca el DOI (o el título) y abre Importar ya rellenado. El paper nuevo queda enlazado en Relaciones con el que estabas leyendo.
- **Columna a columna** (Lectura → «Columna a columna»): en papers a dos columnas, cada toque o → enseña el siguiente trozo de columna a todo el ancho; ← vuelve. Pensado para el móvil.
- **Zonas como imagen**: una zona dibujada se puede copiar como imagen, guardar como PNG o poner como imagen del paper.
- **Atrás y adelante**: «↩ Volver» guarda también el «adelante» (Alt+← / Alt+→ y los botones laterales del ratón). Cuentan los enlaces, el índice, las anotaciones y las búsquedas.
- **Marcas junto a la barra de desplazamiento**: subrayados, notas, marcadores y resultados de la búsqueda, con un clic para ir. Se quitan en ⚙.
- **Pestaña 🖼 Figuras**: lista las figuras y tablas del PDF (por su pie, «Figure 2.», «Tabla 1:»…) con miniatura; un toque lleva a ella.
- **Siglas**: al seleccionar una sigla («RNN», «fMRI») sale 🔤, que dice qué significa, dónde se define y cuántas veces sale.
- **Regla de lectura** (Lectura o tecla M): una franja clara que sigue al ratón (o se arrastra con el dedo) y oscurece lo demás; fina, media o ancha.
- **Texto adaptado** (Lectura o tecla T): el texto del PDF como en un libro, con tamaño y letra a elegir y sin desplazarse a lo ancho. Para leer en el móvil.
- **Reconocer el texto (OCR)** en ⋯: en PDF escaneados, reconoce el texto de la página o de todas en el propio navegador (Tesseract, español e inglés; la primera vez descarga unos 9 MB). Después se puede seleccionar, subrayar y buscar. Se guarda en el dispositivo.
- **Exportar a Anki**: en Anotaciones, «🃏 Anki» descarga un archivo para importar en Anki (anverso, reverso y etiquetas).
- **Diferencias PDF 1 / PDF 2**: con dos PDF abiertos, ≠ marca las frases que solo están en uno de ellos y permite ir de una a otra.
- **Móvil**: la barra de selección (con 🔤) cabe en 412 px y en 320 px se desliza; la regla se arrastra con el dedo por su asa; «🃏 Anki» va junto a «⬇ PDF anotado» para no quitar sitio a la lista.
- Pruebas: `python3 pruebas/prueba_visor_v408.py .` y, en el móvil en vertical (Pixel 7 y 320 px), `python3 pruebas/prueba_visor_v408_movil.py .`

## v40.7: arreglos tras una revisión completa (datos, citas y pantallas)
- **Fusionar secciones** ya no deja notas sueltas: las notas que estaban en la sección que desaparece pasan a la que queda aunque el paper no tuviera marcada esa sección, y también en los papers de la papelera. El aviso dice ««A» se ha juntado con «B»».
- **Año de la publicación original**: se lee al importar (`origdate` de BibTeX/biblatex, `original-date` de CSL JSON y `OP` de RIS) y se exporta también a RIS. Antes se exportaba pero se perdía al volver a importar.
- **Año original en la cita**: si el volumen, el número, las páginas o el DOI llevan el mismo número que el año («vol. 2018», «pp. 2018-2030»), los corchetes ya no van detrás del volumen (MLA, IEEE…), sino detrás del año.
- **Visor en el móvil**: la paleta de la barra de abajo se pliega en el color elegido (al tocarlo se abren los cinco) y «Deshacer» va solo con su icono; así caben los nombres de los botones. En móviles pequeños (360 px), solo iconos. Ningún texto se monta sobre otro.
- **Visor en una ventana estrecha del ordenador** (menos de 900 px): la barra del PDF va solo con iconos, con su título; antes «Anotaciones» quedaba fuera.
- **Visor y lector de EPUB**: sin la franja vacía de 16 px encima de la cabecera.
- **Ctrl+K → «Zonas para pasar»** (y los demás menús del visor abiertos desde Ctrl+K) sale debajo de ⋯, no en la esquina, y sin error.
- **Exportar en el móvil**: cada casilla, en la misma línea que su texto, con el ⓘ al final; la explicación se abre debajo.
- **Fecha de consulta** (Exportar y ficha → Cita): los formatos se enseñan con la fecha de hoy («Larga (21 de noviembre de 2026)», «Corta», «ISO»), y el resumen dice el formato. Antes salía siempre «20 de octubre de 2026», que parecía la fecha guardada.
- **Configuración en el móvil**: al buscar, las pestañas se esconden (salen todos los ajustes que coinciden).
- **Relaciones**: el dibujo mide lo que la ventana (en el móvil, a tamaño real; antes se encogía y no se leía); los títulos, cortos de verdad (28 letras), con fondo para que las líneas no los tachen, sin salirse por la derecha y sin pisarse.
- **Tabla**: las secciones y etiquetas que no caben acaban en «…» y las que no entran se esconden (están en el título de la celda); antes se cortaban a secas.
- **Datos**: la frase «Los campos que usa…» va seguida, con su ⓘ al final (en el móvil se partía en trozos).
- **Buscador**: «autor:», «año:», «#» o «-» a medio escribir ya no vacían la lista.
- **Móvil en horizontal**: la barra de abajo es más baja (icono y nombre en una línea) y el buscador se va al desplazar; la lista tiene casi el doble de sitio.
- **Service worker**: ya no guarda las consultas a CrossRef, OpenAlex, doi.org… en la caché (cada respuesta «opaca» ocupa unos 7 MB de la cuota de Chrome). De otras webs solo guarda las imágenes (portadas), en su propia caché y como mucho las 80 últimas.
- Pruebas nuevas: `python3 pruebas/prueba_v407.py .` y más casos en `node pruebas/pruebas_citas.js .`

## v40.6: más fácil sin perder nada (Exportar, Configuración, ficha, Secciones y Etiquetas)
- **Modo de la app: Sencillo o Completo** (Configuración → Apariencia, arriba). Sencillo esconde Vistas, Búsqueda avanzada, Relaciones, Columnas de la tabla, el Historial de la ficha, las clasificaciones de Secciones y Etiquetas y los demás estilos en «Cita». No borra nada; «Completo» lo enseña todo. Se guarda en el JSON (`settings.uiMode`: `full` por defecto o `simple`) y llega a los otros dispositivos.
- **Exportar**: arriba solo papers, formato y estilo; debajo la vista previa y Copiar, Copiar con formato y Guardar. Lo demás va en **«Más opciones»**, plegado, con un resumen («Automático · Español · consulta: 20 de octubre de 2026»). «Listar todos los autores» sale solo con Vancouver y «pp.» solo con APA; las explicaciones, en ⓘ. Resumen de anotaciones y Markdown para Obsidian, en una línea aparte.
- **Configuración**: un **buscador** arriba («pdf», «color», «Drive»…). En el ordenador las pestañas siguen a la vista: cada una dice cuántos ajustes coinciden y se ve la elegida; en el móvil salen todos los que coinciden, uno tras otro. Apariencia y Datos y Drive van en bloques plegables (Google Drive, PDF y anotaciones, PDF por citar, Espacio y herramientas), con textos cortos y las explicaciones en ⓘ. Lo que solo vale en este navegador lleva la marca «este dispositivo».
- **Ficha → Cita**: Cursiva y Negrita en una línea; idioma y fecha de consulta, en «Opciones» (plegado). Junto a la cita principal, `\cite{}` y `[@]`. «↺ Volver a la cita automática» sale solo si la cita está editada a mano.
- **Ficha → Relacionados**: una sola lista con el tipo de cada relación (Relacionado, Cita a, Citado por), sin los «Ninguno.».
- **Ficha → Notas por sección**: cada nota se pliega por su título, con el punto de color de su sección y el principio del texto. Su ⋯ la cambia de sección o la quita (con Deshacer). «+ Añadir nota» pregunta en qué sección va.
- **Gestionar secciones y etiquetas**: una fila por línea con color, nombre, descripción, **cuántos papers** tiene, ↑ ↓ y 🗑. Nuevo **⤵ Fusionar** dos etiquetas (o secciones, con sus notas) en una, con Deshacer. Las clasificaciones para ordenar van abajo, plegadas (abiertas si ya tienes alguna).
- **Barra lateral**: «Incluir notas…» e «Incluir el texto de los PDF…» salen al escribir en el buscador (o si están marcadas). Valoración y Años, en dos líneas con su nombre.
- **Relaciones**: la primera vez, la explicación sale debajo del gráfico en vez de encima.
- Pruebas actualizadas: las 40 de navegador y las 3 de node pasan.

## v40.5: pestaña «Datos» más clara, en bloques y con modo Sencillo o Avanzado
- **Bloques con título, plegables**: Identificación (imagen, título, título personalizado, autores, año, tipo, lectura y valoración), Publicación, Fechas, Enlaces y archivos (URL, PDF/EPUB, enlace en la cita) y Ajustes de la cita (clave de cita, clave de orden, tipo de autor). La app recuerda los que pliegas.
- **Modo Sencillo | Avanzado**, arriba: Sencillo (por defecto) muestra lo básico, lo que usa tu estilo principal y lo que tiene datos; Avanzado, todos los campos. Ya no hay «Otros campos»: en Sencillo, cada bloque nombra al pie lo que esconde («+ 4 campos más: Año original, Fecha completa…») y se abre con un clic, sin pasar a Avanzado.
- **DOI arriba, con «Rellenar»** (CrossRef), OpenAlex y Parecidos: lo primero que se rellena trae casi todo lo demás.
- **Etiquetas cortas**: el ejemplo va como texto de fondo («p. ej. 73-98») y la explicación, en un **ⓘ** que se abre al pulsarlo.
- **Vista previa de la cita** en el estilo principal al pie de Datos, que cambia mientras escribes.
- No se pierde ningún campo ni botón; en el móvil, todo en una columna.

## v40.4: año de la publicación original en las citas
- **Campo nuevo, opcional: «Año de la publicación original»** (en los datos del paper, en «Mostrar todos los campos»; si tiene datos, se ve siempre). Sirve para las reediciones y traducciones: se cita la edición que se ha leído y, entre corchetes, el año en que se publicó la obra por primera vez.
- Sale en **todos los estilos de serie**, justo después del año de la edición: APA «Freud, S. (2018) [1930].», Chicago, MLA, IEEE, Vancouver y UNE «…, 2018 [1930].», y en la cita en el texto «(Freud, 2018 [1930], p. 24)». Si el campo está vacío o coincide con el año, la cita no cambia.
- **Estilos propios**: campo nuevo `{origYear}`; con `[ {origYear:br}]` sale entre corchetes solo si tiene valor. Los estilos nuevos y los creados «a partir de» uno de serie ya lo llevan detrás del año.
- Se exporta como `original-date` (CSL JSON) y `origdate` (BibTeX/biblatex).
- Pruebas nuevas en `node pruebas/pruebas_citas.js .`

## v40.3: zonas para pasar de página, a elegir
- **👆 Zonas para pasar** (📖 Modo de lectura, en página a página, en el PDF y en el EPUB). Antes solo se pasaba tocando a la izquierda o a la derecha. Ahora la página se parte en 3 × 3 casillas y se elige qué hace cada una:
  - **Izquierda y derecha** (como antes, por defecto), **Arriba y abajo** (arriba vuelve, abajo pasa), **Al revés** (derecha, anterior) y **Casi todo adelante** (solo la columna izquierda vuelve).
  - **Hasta tres personalizadas**: cada casilla se toca para cambiarla entre ◀ Anterior, Siguiente ▶ o nada. Las casillas «—» siguen como siempre (subrayar, menús, pantalla completa). Se puede empezar copiando una de las formas hechas.
  - Al elegir o cambiar, las zonas se ven un momento sobre la página (azul: anterior; verde: siguiente). Se recuerda en el dispositivo.
- Deslizar, las flechas del teclado y el desplazamiento automático no cambian.
- Prueba nueva: `python3 pruebas/prueba_visor_zonas.py .`

## APK 1.2.2: pantalla de carga de GPapers al abrir la app
- Al abrir la app de Android, mientras Chrome arranca, ahora se ve el fondo de GPapers con su icono. Antes la primera ventana era transparente y, sobre todo en el primer arranque, se veía la pantalla de inicio del móvil durante 2 o 3 segundos. La 1.1 ya lo hacía.
- La prueba del emulador (`apk-prueba.yml`) compara el arranque de la versión de `main` con la nueva y dice qué colores se ven en pantalla cada medio segundo.

## v40.2: los PDF de Google Drive se abren sin espera a ciegas
- **Ventana de descarga al momento.** Al abrir un PDF que solo está en tu Google Drive (subido desde otro dispositivo) no se veía nada hasta tenerlo entero, a veces 10 s o más, salvo un aviso de 3 s. Ahora sale enseguida una ventana con el nombre, una barra con el porcentaje y lo que lleva («45 % · 1,2 de 2,7 MB») y **Cancelar** (o Escape). Se cierra sola al abrirse el visor.
- **Arreglo: los PDF ya guardados se volvían a descargar.** Android cierra a veces, sin avisar, la conexión de la app con el almacenamiento del navegador (por ejemplo, al dejarla en segundo plano). La primera lectura después fallaba, la app creía que no había copia del PDF y lo descargaba otra vez de Drive. Ahora abre otra conexión y repite la lectura.
- **Avisos en vez de silencio**: si no se puede guardar la copia de un PDF (sin espacio, o más de 100 MB), se avisa. Si la copia estaba guardada y el navegador la borró, al descargarlo de nuevo se dice por qué.
- **Más rápido**: PDF.js se carga mientras se descarga el archivo, y el PDF ya no se busca en Drive antes de cada descarga, porque la app recuerda dónde está desde la última sincronización (si ya no está ahí, lo busca). Como antes, después se queda una copia en el navegador y la próxima vez abre sin descargar.
- **APK 1.2.1**: vuelve el permiso de notificaciones. Sin él, en Android 13 o más nuevo, el primer arranque pasaba por el logo de Chrome y la pantalla de inicio antes de mostrar la app.
- Prueba nueva: `python3 pruebas/prueba_descarga.py .` (Drive simulado y lento: la ventana sale al momento, avanza, se cancela y el visor se abre; con la copia guardada no se descarga, aunque se haya cerrado la conexión con el almacenamiento).

## v40.1: los PDF vuelven a abrirse en todos los navegadores; repaso y estadísticas, opcionales
- **Arreglo importante: el visor vuelve a PDF.js 4.10.** PDF.js 5.7 (v40) usa funciones de JavaScript tan nuevas (`Map.getOrInsertComputed`, `Math.sumPrecise`, `Promise.try`…) que un Chrome, Edge o Chromium de hace unos meses no las tiene, y ahí los PDF no llegaban a abrirse. En el móvil abrían, pero más despacio. La política de seguridad vuelve a ser la de antes (sin `wasm-unsafe-eval`). Prueba nueva: `python3 pruebas/prueba_navegador_viejo.py .` quita esas funciones del navegador y comprueba que el PDF se abre.
- **🧠 Repaso de subrayados y 📊 Estadísticas de lectura** pasan a ser opciones de Configuración → Apariencia, **apagadas por defecto**. Apagadas no salen en la barra lateral ni en Ctrl+K, y con las estadísticas apagadas no se guarda nada mientras lees (tampoco se sincroniza cada 5 minutos). Lo ya guardado se conserva y vuelve a verse al encenderlas.
- **Visor**: el texto para buscar dentro de los PDF se saca 5 s después de abrir, página a página y solo con el navegador libre; si cierras antes, se deja para la próxima vez. Así no compite con pintar las primeras páginas y los subrayados.

## v40: añadir papers de cualquier sitio, OpenAlex, lectura y búsqueda en los PDF
**Añadir papers**
- **DOI de cualquier agencia**: si CrossRef no lo tiene (DataCite, Zenodo, mEDRA…), se pide a doi.org en formato CSL. **arXiv** por su número (`2401.12345`, `arXiv:…` o el enlace) y **PubMed** por PMID (`PMID: 31452104` o el enlace). La bandeja reconoce también el sello de arXiv del margen de los PDF.
- **Compartir a GPapers** un PDF o un EPUB desde Chrome, Archivos o la app de una revista: llega a la bandeja «PDF por citar» (web instalada y APK 1.2). Compartir un enlace de arXiv o PubMed lo busca.
- **Accesos del icono** (pulsación larga): Nuevo paper, Buscar por DOI y Seguir leyendo. En el ordenador, la app instalada abre .pdf, .epub, .bib, .ris y .json con doble clic.
- **Lista vacía que ayuda**: en un proyecto nuevo, botones para buscar por DOI, importar un archivo o elegir PDF; si la vacían los filtros, dice cuáles y ofrece «Limpiar filtros».

**OpenAlex**
- **Retractados**: aviso ⚠ en la tarjeta, la tabla y la ficha, filtro «⚠ Retractados» y «Comprobar si algún paper está retractado» (Configuración → Datos o Ctrl+K).
- **Relaciones automáticas** (Relaciones → «Buscar relaciones con OpenAlex»): qué papers tuyos citan a otros tuyos, con vista previa y un solo Deshacer; y **lo que te falta**: obras que citan dos o más de tus papers y aún no tienes.
- **Parecidos** (ficha, junto al DOI): los papers relacionados según OpenAlex, para importar los que elijas.

**Citas y exportar**
- **Clave de cita fija** (`Garcia2020a`): se fija al exportar a BibTeX, se puede cambiar en la ficha y copiar como `\cite{…}` o `[@…]`; el BibTeX importado conserva la suya.
- **Markdown para Obsidian, Logseq o Notion** (Exportar): un .md por paper con metadatos en YAML, clave de cita, notas y subrayados por página, en un ZIP.

**Leer**
- **Seguir leyendo**: una franja sobre la lista con el último PDF o EPUB, la página y el tiempo que falta.
- **Repaso de subrayados** (barra lateral): cada día unos pocos subrayados, primero los de los colores con significado; «Ya lo sé» lo aparta 30 días.
- **Estadísticas de lectura** (barra lateral o Ctrl+K): tiempo y páginas de hoy, 7 y 30 días, racha, minutos de cada día, papers de cada mes, lo más leído y avance por sección. Se guardan en el proyecto (`readLog`) y se suman los de todos tus dispositivos con Google Drive.
- **Buscar dentro del texto de los PDF y EPUB**: casilla «Incluir el texto de los PDF y EPUB» o `texto:palabra`. La tarjeta dice la página y la abre en el visor buscando lo mismo. El texto se saca al abrir cada documento o con «Preparar la búsqueda» (Configuración → Datos) y vive solo en este navegador.
- **Ctrl+K dentro del visor y del lector de EPUB**: busca cualquier orden de sus menús y submenús (también en ⋯ → «Buscar una orden…»).

**Interfaz y accesibilidad**
- **Icono adaptable** en Android (no queda encogido en un círculo blanco), en la web instalada y en la APK.
- **Espacio usado en este navegador** (Configuración → Datos): copias de PDF, texto para buscar, portadas, copias de seguridad e imágenes, con botones para liberar y para pedir que el navegador no borre los datos.
- **Accesibilidad** (revisada con axe en claro y oscuro, ordenador y móvil): letra oscura sobre los colores claros de etiquetas y botones, contraste suficiente en los filtros y en el modo oscuro, la barra lateral ya no se oculta a los lectores de pantalla en el ordenador, nombres para los botones de solo emoji, pestañas y zonas desplazables del visor accesibles con el teclado.

**Rendimiento y mantenimiento**
- **Escribir en el buscador** repinta solo la lista (antes, también la barra lateral entera) y la búsqueda ya no rehace el texto de cada paper en cada tecla.
- **La copia para deshacer** se hace cuando el navegador está libre, no justo después del clic; el JSON se guarda sin sangría (opción para quien lo lea a mano).
- **Tarjetas y filas** con `content-visibility`: el navegador no maqueta lo que no se ve.
- **Google Drive comprimido**: la copia completa se sube en gzip (5 a 10 veces menos datos). Se siguen leyendo las copias sin comprimir. Un dispositivo con una versión anterior no puede leer la copia comprimida hasta que se actualice (los cambios esperan; no se pierde nada).
- **PDF.js 5.7** (R7): se probó en la v40, pero se volvió a la 4.10 en la v40.1 (ver arriba).
- **Sincronizar e importar archivos grandes sin congelar la pantalla**: preparar y fusionar el proyecto con Google Drive, y leer un .bib o .ris de más de 300 000 letras, se hace en un hilo aparte (`js/trabajo.js`). Si el navegador no lo permite, se hace como antes.
- **Carga de los archivos al arrancar**: se midió dejar para después los del visor y el EPUB. Con la CPU a ¼ y sin caché, el arranque pasaba de 101 a 73 ms de scripts; con la caché del service worker (lo normal en una app instalada), unos 25 ms en los dos casos. Como la diferencia solo se nota la primera vez, se siguen cargando todos al arrancar (más sencillo y sin esperas al abrir el primer PDF).
- **Pruebas**: GitHub Actions pasa todas las pruebas (antes faltaban 10) en 5 grupos con Chromium en caché; pruebas nuevas en `pruebas/prueba_v40.py`.
- **Código**: el visor de PDF está repartido en cuatro archivos y el registro de cambios pasa a este CHANGELOG.md.
- **APK 1.2** (versionCode 3): compartir a la app, icono adaptable y sin el permiso de notificaciones, que no se usaba.

## Visor: leer en voz alta, lápiz a mano y los dos PDF a la vez (v39.53)
Tampoco aquí hay botones fijos nuevos: todo sale de ⋯ o de la barra de la selección.
- **🔊 Leer en voz alta** (⋯ → 📖 Modo de lectura, o ⋯ de la barra de la selección para empezar «desde aquí»), en el PDF y en el EPUB. Usa la voz del sistema (nada sale a internet), en español o en inglés según el texto. Marca la frase que lee, la sigue en la pantalla y pasa sola de página o de capítulo. Mientras lee, una barrita abajo: ⏮ ⏸ ⏭ (frase anterior, pausa, siguiente), la velocidad (de 0,8× a 2×, se recuerda en el dispositivo: `gp-vw-say`) y ✕. Esc o cerrar el visor la paran, y la pantalla no se apaga mientras lee.
- **✏ Lápiz** (⋯ del PDF): dibujar o escribir a mano sobre la página con el dedo, el lápiz o el ratón, con el color elegido. Los trazos seguidos (menos de 2 s entre uno y otro, en la misma página) forman una sola anotación, que se toca (con 𝙸 Seleccionar) para cambiarle el color, comentarla o borrarla. Mientras está puesto, una píldora «✏ Lápiz · ✕» arriba; ✕ o cualquier otra herramienta lo quita. En el **PDF anotado** salen como dibujos (Ink) que ven Acrobat, Foxit y los demás, y los dibujos que ya traía el PDF se pueden traer. Va en las anotaciones del paper (`k: 'ink'`, con los trazos en `g`), así que se sincroniza como el resto.
- **⧉ Ver el PDF 2 al lado** (⋯, si el paper tiene PDF 1 y PDF 2): el otro PDF a la derecha (debajo con la tablet en vertical; en el móvil, encima, y ✕ vuelve), solo para leer, con su propio zoom y su página. El divisor es el mismo de las notas; abrir las notas al lado lo cierra, y al revés.
- Pruebas: `python3 pruebas/prueba_visor_voz.py .`

## Visor: subrayar con línea o tachar, recorte a mano y girar páginas (v39.52)
- **U̲ Línea debajo y S̶ Tachado**: además del resaltado de siempre, un subrayado puede ser una línea bajo el texto o un tachado. Se cambia en la ventanita de cada subrayado (🖍 U̲ S̶) o se elige al crear, en ⋯ de la barra de la selección. En el **PDF anotado** salen como subrayado y tachado de verdad (los ven Acrobat, Foxit y los demás), y los que ya traía el PDF se importan con su estilo. También en el EPUB.
- **✂ Ajustar el recorte** (⋯ → 📖 Modo de lectura, con el recorte de márgenes puesto): cuatro barras (arriba, abajo, izquierda y derecha) para corregir el recorte automático cuando se come algo o deja demasiado margen. Se guarda para ese PDF en este dispositivo (`gp-vw-crop`); «↺ Volver al recorte automático» lo quita.
- **↻ Girar** (⋯ → 📖 Modo de lectura): esta página o todas, de 90 en 90 grados, para tablas apaisadas o escaneos de lado. Se guarda para ese PDF en este dispositivo (`gp-vw-rot`); los subrayados y la búsqueda siguen en su sitio.
- **Arreglo**: al volver a abrir un PDF con el recorte de márgenes puesto, el recorte no se aplicaba hasta tocar algo.
- Pruebas: `python3 pruebas/prueba_visor_giro.py .`

## Visor: colores con significado, más opciones con la selección, sepia y tiempo que falta (v39.51)
También en `js/lectura.js`, y otra vez sin botones fijos nuevos.
- **🏷 Significado de los colores** (⚙ Ajustes del visor → 🏷, PDF y EPUB): un nombre para cada color, por ejemplo amarillo para idea clave y rojo para crítica. Sale en los botones de color, en los filtros del panel (como etiquetas con su nombre) y en la ventanita de cada anotación. Al copiarlas o llevarlas a las notas, se **agrupan por significado** (en Markdown, con un título por grupo); sin nombres, todo sigue como antes. Va con los ajustes comunes (`settings.annLbl`, color → nombre de hasta 40 letras), así que llega a tus otros dispositivos.
- **⋯ en la barra de la selección** (PDF y EPUB): **❝ Copiar con la cita** («…» (Pérez y Gómez, 2024, p. 3); en el EPUB, «cap. N»), **📖 Definición** (RAE, o Cambridge en inglés; solo con una a tres palabras), **🌐 Traducir al español** (Google Traductor) y **🎓 Buscar en Google Académico**. Lo de fuera se abre en una pestaña nueva, solo al pulsarlo, y envía solo el texto elegido. Al pulsar en esa barra ya no se pierde la selección.
- **📜 Sepia en el PDF** (⚙ → 🌙 Modo noche y sepia: normal, sepia, noche o como el sistema). Como la noche, cambia el papel y el color del texto; las imágenes no se tocan.
- **⏱ Tiempo que falta**: «≈ 12 min» junto al número de páginas (en pantallas anchas), en el aviso de página de la pantalla completa y junto al capítulo del EPUB. Se calcula con **tu ritmo** en este dispositivo: el tiempo que pasas en cada página antes de pasar a la siguiente (`gp-vw-pace`, segundos por página) o las letras que avanzas por minuto en el EPUB (`gp-ep-pace`), contando solo mientras lees (has tocado algo hace menos de 2 min o va el automático). Se quita en ⚙ → ⏱ (`gp-vw-left`).
- Pruebas: `python3 pruebas/prueba_visor_colores.py .`

## Visor: enlaces que funcionan, vista previa de citas, pantalla encendida y lista de resultados (v39.50)
Nada de esto añade botones fijos: cada cosa sale solo cuando hace falta. Código en `js/lectura.js` (PDF y EPUB).
- **Enlaces del PDF**: tocar «[12]», «Fig. 3», «Sección 2» o cualquier enlace interno del PDF ya lleva a su sitio (antes no hacía nada: el visor no leía los enlaces). Por defecto sale antes una **vista previa** del destino (la referencia de la bibliografía, la figura…), pintada aparte y sin moverte de donde lees; en un PDF a dos columnas enseña solo la columna de la referencia, para que la letra se lea. «➜ Ir a la página N» salta y marca un momento dónde has caído. Con el ratón, la mano sale sobre los enlaces.
- **Enlaces a internet**: piden confirmación («↗ Abrir en una pestaña nueva» o «📋 Copiar»).
- **↩ Volver**: después de saltar (enlace, índice, miniaturas o lista de resultados) sale abajo a la izquierda «↩ Volver a la p. N» para regresar a donde estabas (también **Alt + ←**); se apilan varios saltos. ✕ lo quita.
- **EPUB**: lo mismo con sus enlaces internos (texto o imagen del destino, «➜ Ir allí» y «↩ Volver»); las llamadas a nota siguen con su ventanita.
- **⚙ Ajustes del visor → 🔗 Al tocar un enlace o una cita**: «👁 Ver antes una vista previa» (por defecto) o «➜ Ir directamente (con ↩ Volver)». En el dispositivo: `gp-vw-link`.
- **🔆 Pantalla encendida** (⚙ Ajustes del visor, si el navegador lo permite): con el PDF o el EPUB abierto la pantalla no se apaga sola mientras lees; se apaga tras **5 minutos sin tocar nada**. Con el desplazamiento automático en marcha, nunca. Opciones: mientras lees (por defecto), solo con el automático o como el sistema (`gp-vw-wake`).
- **Lista de resultados de la búsqueda**: junto a «3 de 27» sale **☰**, que abre en el panel la pestaña 🔍 con cada resultado, su página (o capítulo) y la frase donde aparece; tocar uno lleva a él (con un solo «↩ Volver» por búsqueda). Hasta 400 en la lista.
- Pruebas: `python3 pruebas/prueba_visor_enlaces.py .`

## Visor: los tiradores de un subrayado ya hecho funcionan también con zoom y candado (v39.49)
- **Arreglo**: con zoom, si el principio (o el final) de un subrayado quedaba fuera de la pantalla, su tirador no se podía arrastrar (el navegador solo localiza el texto que está a la vista). Pasaba sobre todo con el **🔒 candado**, que no deja mover la hoja para verlo entero, y en móviles con el modo ligero. Ahora el otro extremo se busca en la capa de texto aunque no se vea.
- Con el dedo, el tirador va por **palabras enteras** (como al subrayar).
- Se quita la opción de v39.48 («✋ Límites de un subrayado ya hecho»): los tiradores siempre se pueden mover.
- Pruebas: `python3 pruebas/prueba_visor_tiradores.py .`

## Visor: límites fijos para un subrayado ya hecho (v39.48)
- **⚙ Ajustes del visor → ✋ Límites de un subrayado ya hecho (tiradores)** (PDF): para no alargar ni acortar un subrayado sin querer al tocarlo.
  - **Fijos con el 🔒 candado o el ⚡ modo ligero** (por defecto): con cualquiera de los dos activo, al tocar un subrayado sale su ventanita (color, comentario, copiar, borrar) pero **no salen los tiradores**. Al poner o quitar el candado, o cambiar el modo ligero, se aplica al momento.
  - **Siempre fijos** o **Siempre se pueden mover** (como antes). Se recuerda en el dispositivo (`gp-vw-hdlk`).
- Subrayar texto nuevo sigue igual (con sus tiradores de selección).
- Pruebas: `python3 pruebas/prueba_visor_tiradores.py .`

## Visor: ⚙ Ajustes del visor y medios puntos de velocidad (v39.47)
- **⋯ → ⚙ Ajustes del visor** (PDF y EPUB) reúne lo que se elige una vez y se olvida, para que los submenús de lectura no estén saturados:
  🖍 al cambiar el color de un subrayado (solo ese / ese y los siguientes) · 👆 gestos de zoom (pellizcar, doble toque; solo PDF) · ⛶ dónde va la pestaña ▾ en pantalla completa (solo PDF) · 🌙 modo noche (solo PDF; el EPUB tiene sus colores en «Aa Texto y colores») · Aa tamaño del texto de la interfaz · 📂 al abrir (los PDF en pestaña nueva o dentro de la app, en el ordenador; panel de anotaciones abierto o no; este PDF también en el Drive normal) · ⚡ modo ligero (automático, siempre o nunca; `gp-vw-lite`) · ⌨ atajos de teclado (en el ordenador).
- **⋯** queda con 📖 Modo de lectura, 🔖 Marcadores, ⚙ Ajustes del visor y lo de descargar o abrir en otra app. **📖 Modo de lectura** queda con lo de leer: una o doble página, seguido o página a página, 🔒 candado, desplazamiento automático y recortar márgenes.
- **Desplazamiento automático con medios puntos**: la velocidad va de 1 a 20 de medio en medio (7, 7,5, 8…); 🐢/🐇, los toques a los lados, ↑ ↓ y la barra cambian medio punto. También en el EPUB.
- Pruebas: `python3 pruebas/prueba_visor_ajustes.py .`

## Visor: con el candado la hoja tampoco se mueve (v39.46)
- Con **🔒 candado** (página a página) la hoja queda **fija**: no cambia el tamaño y **tampoco se mueve** (ni arrastrando con el dedo, ni con dos dedos, ni con la rueda del ratón). Solo se pasa de página (toques a los lados, ← →, ↑ ↓, AvPág/RePág, espacio), y la página nueva sale en la misma zona. Para mover la hoja o cambiar el tamaño, se quita el candado.
- Pruebas: `python3 pruebas/prueba_visor_pasar.py .`

## Visor en táctil: sin el menú de Chrome, selección propia, color de un solo subrayado y más fluido en móviles de gama baja (v39.45)
- **Sin el menú largo de Chrome**: dentro del visor de PDF y del lector de EPUB, la pulsación larga (y el clic derecho) ya no abre el menú del navegador (Volver, Descargar, Imprimir, Compartir, código QR…). En los campos de texto sigue saliendo, para pegar. Fuera del visor no cambia nada.
- **Selección propia en táctil** (PDF y EPUB): el texto ya no lo selecciona el navegador (así no sale su barra Copiar/Compartir/Seleccionar todo). **Pulsación larga** sobre el texto: selecciona la palabra; **sin soltar, arrastra** para alargarla por palabras; **dos tiradores** la ajustan; sale la barra de GPapers (colores, 💬, 📋 Copiar). Tocar fuera la quita. Con ratón, como siempre. Código: `TS` en `js/visor.js` (la selección sigue siendo la del documento, solo que la pinta GPapers).
- **Al cambiar el color de un subrayado** (⋯ → 📖 Modo de lectura, en el PDF y en el EPUB): «🎯 Solo cambia ese subrayado» o «🖍 Ese y los siguientes» (por defecto, como antes: también pasa a ser el color para subrayar). Se recuerda en el dispositivo (`gp-ann-col`).
- **Más fluido**: crear, cambiar o borrar un subrayado repinta solo su página (antes, todas las cercanas); en táctil los subrayados usan transparencia en vez de «multiplicar» (más barato para la gráfica); las anotaciones de otros programas se leen cuando el visor está quieto. **Modo ligero** automático en táctil con poca memoria (≤ 4 GB) o pocos núcleos (≤ 4): lienzos de como mucho 3 Mpx y al doble de la pantalla, 4 páginas pintadas en memoria y la capa de texto solo cerca de la que lees.
- Pruebas: `python3 pruebas/prueba_visor_tactil.py .` (tablet Android, EPUB y un móvil con la CPU 6 veces más lenta).

## Visor: PDF con muchos subrayados al momento y barra que no mueve la hoja (v39.44)
- **PDF con muchos subrayados**: se abre al momento y los botones responden desde el principio. Antes, al abrir un PDF ya leído (con los tamaños de página guardados), cada página con subrayados se pedía a PDF.js y, al llegar, se volvían a pintar los subrayados de **todas** las páginas y la lista del panel, que volvían a pedir las que faltaban: con muchos subrayados la app se quedaba colgada. Ahora cada página pinta solo los suyos, **al acercarse a la vista** (o al pintarse), y cada página se pide una sola vez. El panel ordena con la altura calculada una vez por anotación; saltar a una de una página aún no leída va a su sitio.
- **Pantalla completa**: la barra que se saca con la pestaña ▾ (y las dos barras de 3 s) **flota encima de la página**, así la hoja no se mueve ni cambia de tamaño al sacarla u ocultarla (antes, con «ajustar», se reajustaba a la altura nueva). Al entrar en pantalla completa la barra sigue ocupando su sitio; desde que se oculta, flota hasta salir.
- Los subrayados siguen guardándose en el proyecto (no dentro del archivo): el PDF con ellos dentro sale con «⬇ PDF anotado», «abrir en otra app» o la copia en el Drive normal.
- Pruebas: `python3 pruebas/prueba_visor_rapido.py .`

## Visor: pestaña de la barra a un lado, candado del tamaño y doble página de una en una (v39.43)
Todo en **⋯ del visor → 📖 Modo de lectura** (se recuerda en este dispositivo, en `gp-vw-read`).
- **Pestaña ▾ de la barra oculta** (pantalla completa): **a la izquierda**, **en el centro** (como antes) o **a la derecha**. En el ordenador va arriba y en el móvil abajo, también a los lados.
- **🔒 Candado del tamaño**, con **página a página**: no deja cambiar el zoom (botones −/＋, «ajustar», Ctrl + rueda, pellizco, doble toque, teclas) y, **al pasar de página, se quedan el tamaño y la zona que veías** (por ejemplo, la columna de texto ampliada). Con dos dedos se puede seguir moviendo la página. AvPág al final de la página pasa a la siguiente desde arriba. Botón 🔓/🔒 en la barra del visor, en el submenú y tecla **K**; **en pantalla completa, un botón redondo casi transparente en una esquina de abajo** (la izquierda; la derecha si la pestaña está a la izquierda). Dura mientras el PDF está abierto; salir de página a página o cambiar a una o dos páginas lo quita.
- **Doble página: pasar de una en una o de dos en dos.** De una en una (con página a página), al pasar, **la de la derecha pasa a la izquierda y entra la siguiente** (1-2, 2-3, 3-4…; con «portada sola», la 1 sola y luego 2-3, 3-4…); al final se ven las dos últimas. De dos en dos, como antes. Elegir «de una en una» sin página a página la activa. En el **EPUB** también (⋯ → Modo de lectura, con doble página): avanza una columna.
- Pruebas: `python3 pruebas/prueba_visor_pasar.py .` (y `prueba_epub.py` para el EPUB).

## EPUB en el visor y mejor inserción de PDF (v39.42)
- **EPUB como los PDF**: se enlazan en los mismos huecos del paper (hasta dos, PDF o EPUB), entran en la bandeja «PDF por citar», se copian al navegador y a Google Drive igual, y su portada sale como imagen del paper. El formato lo dice la extensión del nombre (`isEpub`); los campos siguen siendo `pdf` y `pdf2`. El botón es 📘.
- **Lector de EPUB propio** (`js/epub.js`, sin librerías; funciona también desde `file://`): lee el ZIP con `DecompressionStream`, el OPF (metadatos y orden de lectura) y el índice (`nav.xhtml` o `toc.ncx`). Cada capítulo se copia limpio, con elementos nuevos: sin scripts, estilos del libro, formularios, iframes ni atributos `data-…`; del estilo solo quedan alineación, cursiva y negrita. Las imágenes salen del ZIP (blob:) y los enlaces internos saltan al capítulo; las llamadas a nota abren la nota en una ventanita.
- **Lo del visor de PDF, adaptado al texto que fluye**: subrayados en 5 colores con comentario (también entre capítulos), panel de anotaciones e índice, 📋 Copiar, 📝 A las notas (nota «Anotaciones del EPUB») y ⬇ .md, que dicen «cap. N» en vez de «p. N» (también el resumen de anotaciones); buscar sin tildes ni mayúsculas; **seguido**, **página a página** (toques a los lados, deslizar, ← →) y **doble página**; **desplazamiento automático** y **modo concentración** (los mismos ajustes que el PDF); **🔖 marcadores** (B, [ y ]); **dónde ibas** (el capítulo va con el EPUB y se sincroniza; el punto exacto, en el dispositivo: `gp-ep-pos`); pantalla completa; barra de posición en el libro; notas del paper.
- **Aa Texto**: tamaño, letra con o sin remate, interlineado, ancho de la línea, justificar y colores claro, sepia, noche o como el sistema (en el dispositivo: `gp-ep-set`). No hay zoom, recorte, zonas ni notas sueltas: no tienen sentido sin páginas fijas.
- Formato de las anotaciones del EPUB (campo `ann`, sin cambios en el modelo): `p` = capítulo y `q = [inicio, −inicio, fin, −inicio]` (posiciones en el texto del capítulo); los marcadores (`bm`) son capítulo × 100 + %.
- **Insertar PDF y EPUB**: suéltalos **sobre una tarjeta o una fila** para enlazarlos a ese paper (al primer hueco libre; si tiene dos, pregunta si sustituir el segundo), **sobre la ficha abierta** (en la fila del PDF 1 o 2, o en el primer hueco) o **pégalos con Ctrl+V** en la ficha; fuera de los papers siguen yendo a la bandeja. Mientras arrastras, un aviso arriba lo explica y el paper de destino se marca. La fila «Enlazar un PDF o EPUB…» de la ficha se ve siempre, también en la versión simplificada.
- **Completar con lo que trae el archivo**: al enlazarlo se lee el DOI y el título (PDF) o título, autores, año, editorial e ISBN (EPUB) y, si faltan en la ficha, se ofrece completarlos (solo los campos vacíos; con DOI, con los datos de CrossRef, solo al pulsar). Desde la bandeja, un EPUB sin DOI crea la cita como **libro** con sus metadatos.
- Pruebas: `python3 pruebas/prueba_epub.py .` (crea el EPUB de prueba al vuelo).

## Visor: papers largos, dónde ibas, modo concentración, atajos y tamaño del texto (v39.41)
Ya existía: el visor pinta solo las páginas que se ven y libera las lejanas, y recordaba la página al cerrarlo. Ahora, además:
- **Papers largos**: el tamaño de cada página se guarda por PDF en el dispositivo (`gp-vw-sz`, en tramos: ocupa poco), así que al volver a abrirlo no hay que medirlas todas ni se mueve lo que lees. El último PDF cerrado se queda leído 3 minutos (1 en el móvil): si lo vuelves a abrir, sale al instante y con la búsqueda preparada. Las páginas lejanas sueltan también lo que PDF.js tenía preparado de ellas.
- **Dónde ibas**: la página se guarda también al salir de la aplicación o cambiar de app con el visor abierto (antes, solo al cerrarlo), y se vuelve al mismo punto de la página (`gp-vw-pos`, en el dispositivo). Al abrir, «Sigues en la página N» con «⏮ Ir al principio».
- **🧘 Modo concentración**, en **⋯ → 📖 Modo de lectura → ⏬ Desplazamiento automático** (ahora un submenú: empezar o parar, velocidad y concentración), o con el botón 🧘 de su barra: mientras la página baja sola, se ocultan las barras, los menús y el puntero. Un toque en la página (o Esc, o la barra espaciadora) los saca y pausa; un toque en el centro sigue y los vuelve a ocultar. Se recuerda en el dispositivo (`gp-vw-conc`).
- **Más atajos en el visor** (**?** o ⋯ → ⌨ Atajos de teclado los muestra todos): S, H, R y N (herramientas), 1–5 (colores), + y − (zoom), W (ajustar), G (ir a página), I (índice), L (anotaciones), E (notas del paper), F (pantalla completa), D (doble página), P (página a página), A (automático), C (concentración) y ↑ ↓ (velocidad del automático). Esc cierra antes un menú abierto.
- **Tamaño del texto de la interfaz** (accesibilidad), en Configuración → Apariencia: 90 % a 160 %, en este dispositivo (`gp-ui-fz`). También con **Alt+Mayús+↑ / ↓** (se cambian en Atajos), incluso con el visor o una ventana abiertos. Todos los `font-size` de los CSS van multiplicados por `--fz`; las páginas del PDF no cambian. En el móvil los campos nunca bajan de 16 px.
- Pruebas: `python3 pruebas/prueba_visor_mejoras.py .`

## Visor: recorte de márgenes, marcadores y gestos de zoom (v39.40)
- **✂ Recortar los márgenes (automático)**, en **⋯ → 📖 Modo de lectura**: mide dónde hay texto o imágenes en unas cuantas páginas repartidas por el PDF y quita el blanco de alrededor, con el mismo recorte para todas (la página no baila al pasar; una página distinta, como una portada a sangre, no lo estropea). Al ajustar al ancho la letra se ve más grande. Funciona con una página, doble página, página a página y el desplazamiento automático; los subrayados, notas y la búsqueda siguen en su sitio. Se recuerda en el dispositivo.
- **🔖 Marcadores**, en **⋯ → 🔖 Marcadores**: marcar o quitar la página actual, ir al anterior o al siguiente y la lista para saltar a cada uno; «Quitar todos». Atajos: **B** marca o quita, **[** y **]** van al anterior y al siguiente. Las páginas marcadas llevan 🔖 arriba a la derecha. Se guardan con el PDF del paper (campo `bm`), así se sincronizan con Drive y se pueden deshacer.
- **Gestos de zoom**, en **⋯ → 📖 Modo de lectura → Gestos de zoom**: **🤏 pellizcar con dos dedos** y **👆 doble toque** (acerca unas dos veces donde tocas; otro doble toque vuelve a ajustar). Los dos vienen activados y se pueden quitar. En pantalla completa el doble toque sigue sacando los colores.
- Pruebas: `python3 pruebas/prueba_visor_extras.py .`

## Visor: modo de lectura (v39.39)
Todo está en un submenú: **⋯ del visor → 📖 Modo de lectura** (el menú muestra el modo actual; «‹ Volver» regresa a ⋯). Se recuerda en este dispositivo (`gp-vw-read` y `gp-vw-auto` en localStorage).
- **Doble página**: las páginas de dos en dos, como un libro abierto, ajustadas al ancho. «La primera página sola (portada)» deja la 1 sola y empareja 2-3, 4-5… → y ← pasan de par en par.
- **Página a página, con toques a los lados**: solo se ve la página actual (o el par, con doble página), entera en la pantalla. Un toque (o clic) en el 30 % izquierdo o derecho pasa a la anterior o la siguiente, también fuera de la página; el centro sigue como siempre (subrayar, abrir anotaciones, toques de pantalla completa). También ← →, y RePág/AvPág al llegar al borde. Buscar, el índice y las anotaciones saltan a su página.
- **⏬ Desplazamiento automático**: la página baja sola. Abajo sale una barra con **⏸ pausa**, 🐢 **barra de velocidad** (1 a 20) 🐇, el número de la velocidad y ✕ para parar. **Toques en la página**: centro, pausa o sigue; izquierda, más despacio; derecha, más deprisa. La barra espaciadora pausa. Espera mientras tienes el dedo en la pantalla y sigue desde donde lo dejes; al final del PDF se pausa. La velocidad va en puntos del PDF por segundo, así que no cambia al hacer zoom. Usa la vista seguida (si estaba en página a página, cambia a ella).
- Pruebas: `python3 pruebas/prueba_visor_lectura.py .`

## Revisión de seguridad, fallos y rendimiento (v39.35)
- **Seguridad**: los identificadores de un archivo JSON o de Google Drive (papers, etiquetas, secciones, notas, plantillas, clasificaciones, anotaciones) solo admiten letras, números, «_» y «-»; cualquier otro se cambia por su huella, con todas sus referencias. Los colores de etiquetas y secciones se validan. Además, los `data-on…` solo pueden llamar a funciones de la aplicación: ni `window`, ni `document`, ni el almacenamiento, ni funciones del navegador. Un archivo preparado ya no puede ejecutar nada al abrirlo.
- **Notas**: una línea con muchas marcas sin cerrar (`* * * …`) ya no bloquea la página (el analizador recuerda lo que ya probó).
- **Proyectos**: si la copia de trabajo de un proyecto no se puede leer, se aparta sin pisarla, se avisa y la sincronización deja de entender que se han borrado sus papers. Si la copia de trabajo no se puede guardar (sin espacio), ahora se avisa.
- **PDF**: una limpieza diaria borra de este navegador las copias, enlaces y portadas de PDF (y enlaces de imagen) que ya no usa ningún proyecto ni copia de seguridad; también al borrar un proyecto y en «Borrar datos de este navegador». Al fusionar duplicados y al citar desde la bandeja, el PDF conserva su archivo (también al deshacer).
- **Guardar**: un cambio hecho mientras se escribe el archivo ya no queda marcado como guardado.
- **Rendimiento**: la vista agrupada pinta las secciones largas por partes; las etiquetas de las tarjetas se colocan midiendo todas a la vez; «citado por» se calcula una vez por pintado; al escribir en un campo, la copia para deshacer se hace al parar; la sincronización con imágenes incrustadas trabaja con sus huellas; el grafo de relaciones hace menos pasadas con muchos nodos; subidas y borrados de Drive van varios a la vez; la limpieza de imágenes pasa a ser diaria.
- **Detalles**: BibTeX escapa `\`, `~`, `^` y las llaves sueltas, y las claves repetidas siguen tras la «z» (aa, ab…); Word ya no recibe caracteres de control; el orden manual se sincroniza sección a sección; la tarjeta se recoloca al cambiar una etiqueta si se filtra u ordena por etiquetas.

## Sincronización tras cambiar la paleta (v39.34)
- Al elegir la **paleta personalizada** (o cambiar uno de sus colores) la cabecera se quedaba en «Sin guardar…» aunque el cambio ya estaba en Google Drive. Pasaba cuando ese ajuste se añadía después de otro ajuste propio del dispositivo (p. ej. las columnas de la tabla): la copia era la misma, pero con los campos en otro orden, y la comparación final no la daba por guardada. Ahora se compara la copia normalizada y vuelve a decir «Guardado en Google Drive».

## Pie de la barra lateral adaptable (v39.33)
- El pie (Relaciones, Papelera, Configuración e Información) sigue fijo al fondo de la pantalla, pero **se ve como antes, cada uno en su línea y con su nombre, mientras todo cabe**. Solo cuando lo de arriba no cabe (grupos desplegados, muchas etiquetas, la Selección…) se junta en una fila de iconos, y vuelve a la lista al plegarlos. Se mide siempre con el pie normal, así que no parpadea en el límite.
- Con la barra plegada (☰) sigue la columna de iconos, y en el móvil el cajón va siempre con el pie normal.

## Barra lateral ordenada (v39.32)
- **Selección** sale arriba del todo (justo bajo Buscar) al marcar papers, en un panel compacto con el mismo diseño que el de ☑ Visibles: lectura en botones, estrellas, etiquetas y secciones como chips (a rayas si solo las tienen algunos) y Exportar, A otro proyecto, Papelera y Quitar selección.
- **Ordenar ⇅** sale de Buscar y tiene su propia línea, que muestra el orden actual («Título ▲ · por sección»); al pulsarla se despliega.
- **Filtros con el mismo diseño**: cabeceras iguales con iconos (📄 notas, ✎ gestionar) y la valoración mínima (⭐) y los años (📅) juntos en una sola línea compacta.
- **Vistas y posiciones en una lista**: «＋ Guardar» pregunta si guardar una ⭐ Vista (búsqueda, orden y filtros) o unas 📌 Posiciones (cómo están colocados los papers); las dos salen en la misma lista.
- **Pie fijo** (ordenador): Relaciones, Papelera, Configuración e Información son una fila de iconos que se queda siempre al fondo de la pantalla, aunque la lista sea muy larga; lo de arriba se desplaza por su cuenta. El texto legal va más pequeño debajo.

## Edición, etiquetas en la tabla, panel de ☑ y portada del PDF (v39.31)
- **Al editar** («Ver todo» y la pestaña de clasificación), el bloque **Secciones** va justo después de **Cita** y antes de **Etiquetas**.
- **Tabla en el ordenador**: un clic en la celda de etiquetas abre un menú con todas las etiquetas (y un buscador si hay más de 8). Cada clic pone o quita una y el menú sigue abierto. Arrastrar una etiqueta de la barra lateral a una fila sigue funcionando.
- **Panel de ☑ Visibles** (clic derecho, o mantener pulsado en el móvil) más compacto y visual, con todo lo del grupo «Selección» de la barra lateral (que se queda como estaba): la lectura en botones, la valoración con estrellas, las etiquetas y secciones como chips (llenos si las tienen todos los elegidos, a rayas si solo algunos; pulsar pone a todos o quita), y Exportar, A otro proyecto, Papelera y Quitar selección. Los cambios se aplican al momento y el panel no se cierra.
- **Portada del PDF**: un paper sin imagen y con PDF muestra en las tarjetas y la tabla la primera página de su primer PDF, como la bandeja. Se saca sin pedir nada (del archivo si ya hay permiso o de la copia del navegador) y se guarda en este navegador; si no se puede leer todavía, sale la primera vez que abres ese PDF. Si cambias el PDF, se saca la nueva. Una imagen propia siempre manda, y «Mostrar la imagen del paper» la oculta también.

## Varias secciones a la vez, arrastrar la selección y fila que no tapa (v39.30)
- **Filtro de secciones con varias a la vez**, como las etiquetas: cada sección que pulsas se añade o se quita, y se ven los papers que están en cualquiera de ellas. «Todas» quita el filtro. En el móvil, el menú de «Sección» se queda abierto para marcar varias. Las vistas guardadas recuerdan todas las secciones elegidas (las de versiones anteriores, con una sola, siguen funcionando).
- **Arrastrar varios papers a la vez**: si arrastras un paper que está seleccionado a otra sección (vista agrupada, en el ordenador o en el móvil), se mueven todos los seleccionados, con sus notas; un solo Ctrl+Z lo deshace. En el orden manual, los seleccionados se colocan juntos.
- **En el ordenador, las secciones y etiquetas de la fila de arriba ya no quedan tapadas**: si no caben en la fila, pasan debajo en varias líneas, como en el móvil; si caben, siguen en la misma fila.

## Fila de filtros aún más fina en el móvil (v39.29)
- Los botones de «Filtros: … ✕ · Limpiar todo» miden 20 px de alto (antes 26 px) con letra de 11,5 px, y la fila casi no tiene margen.
- Con filtros aplicados, la cuenta «4 de 6 · 0 sel.» pasa a la derecha de la fila de filtros, en vez de ocupar una línea propia debajo de los botones.

## Fila de filtros aplicados más compacta (v39.28)
- En el móvil, la fila «Filtros: … ✕ · Limpiar todo» es más baja (botones de 26 px en vez de 34 px, letra algo menor) y casi sin margen arriba y abajo.
- En el móvil, el aviso «Aún no hay etiquetas.» (o secciones) de la fila de arriba es una línea fina, más pequeña y sin hueco alrededor.
- Con filtros aplicados, la primera sección de la lista queda pegada a esa fila (sin el hueco de 20 px de encima del título), también en el ordenador.

## Posiciones guardadas, dentro de Vistas (v39.27)
- El botón **📌 Posiciones guardadas…** pasa de «Ordenar» a la sección **Vistas ⭐** de la barra lateral, debajo de la lista de vistas: las dos cosas sirven para volver a algo guardado.

## Tablet en horizontal: Sección y Etiquetas como en el móvil (v39.26)
- En **cualquier pantalla táctil** (también una tablet en horizontal, que no usa el modo móvil), tocar **Sección** o **Etiquetas** abre el mismo menú que en el móvil: mostrarlas debajo, agrupar (y plegar o desplegar todas), cómo combinar etiquetas, elegir con el número de papers de cada una, y gestionar.
- Las filas de secciones y de etiquetas van **debajo de la barra**, en varias líneas, en vez de una sola fila que se desplaza de lado.
- En el ordenador con ratón todo sigue igual (clic: mostrar u ocultar la fila; clic derecho: su menú).
- Arreglo: el botón «Guardar» de 📌 Posiciones guardadas no se veía.

## Orden manual, posiciones guardadas y secciones plegables (v39.25)
- **Colocar papers a mano**: arrastra un paper sobre otro (mitad de arriba: delante; de abajo: detrás). En el móvil, mantén pulsado medio segundo y mueve el dedo; una línea marca dónde caerá. Funciona en tarjetas y tabla, agrupado por sección (cada sección tiene su propio orden) o sin agrupar. Soltarlo sobre un paper de otra sección lo cambia de sección y lo deja en ese sitio.
- Al colocar uno, el orden pasa a **«Orden manual (arrastrando)»**, que parte del orden que se veía. Se puede elegir otro orden y volver a éste sin perderlo. Los papers nuevos van al final de su sección.
- **📌 Posiciones guardadas…** (un solo botón en «Vistas ⭐», en la barra lateral; hasta v39.26 estaba bajo «Ordenar»): guarda con un nombre cómo están colocados ahora los papers, para volver a ese orden después, o borrarlo con ✕. Se sincroniza con Drive.
- **Secciones plegables** (vista agrupada): clic o toque en el título de la sección la pliega o despliega (▾/▸, sigue mostrando cuántos papers tiene). «Plegar todas» y «Desplegar todas» en el menú de Secciones. Se recuerda en cada dispositivo.

## Más apretado y vista partida ajustable (v39.23)
- **Tabla del móvil en dos líneas**: título; y debajo autores · año · revista seguidos de lectura, estrellas, etiquetas y notas (las etiquetas se recortan primero).
- **Visor + notas: divisor arrastrable** entre el PDF y las notas para repartir el espacio (del 20 % al 80 %; se recuerda en el dispositivo). Doble clic: mitad y mitad. También con las flechas del teclado.
- **Tablet en vertical**: vista partida con el PDF arriba y las notas abajo, con el mismo divisor (arrastrar arriba o abajo). Desde v39.24 depende del tamaño de la pantalla (lado corto de unos 600 px o más, ≈ 7″): también en tablets que usan el modo móvil de la app. En un teléfono las notas siguen a pantalla completa.

## Móvil: arrastrar entre secciones y menú de ☑ (v39.21)
- **Arrastrar con el dedo** (vista agrupada por sección, tarjetas o tabla): mantén pulsado un paper medio segundo sin mover el dedo, sale su etiqueta y luego lo llevas a otra sección (o a «Sin sección»). Cerca del borde, la lista se desplaza sola. Si mueves el dedo enseguida, solo desplazas la lista.
- **☑ con menú**: clic derecho (en el móvil, mantener pulsado) en ☑ para elegir: los que se ven o todos los del proyecto. Con algo elegido, también lo del grupo «Selección»: lectura, valoración, etiqueta, sección, exportar citas, mover o copiar a otro proyecto, enviar a la papelera y quitar la selección (v39.22). Un toque normal sigue eligiendo los que se ven.
- **Tabla del móvil más compacta** (v39.22): menos aire y letra y botones algo más pequeños; cada ficha ocupa ~20 % menos.

## Notas del paper dentro del visor de PDF (v39.19)
- En la barra del visor, **📝 Notas** abre la ficha del paper en «Notas» (nota general y notas por sección), con todo el editor: formato, listas, plantillas, enlaces, añadir o quitar notas, cambiar su sección y «Traer anotaciones del PDF». También están las demás pestañas de la ficha.
- **En el ordenador y la tablet**, las notas ocupan la mitad derecha y el PDF sigue a la izquierda: se puede leer, desplazar y subrayar mientras escribes.
- **En el móvil** ocupan toda la pantalla, menos la barra del visor. **📄 Ver el PDF** (o 📝) va al PDF y vuelve a las notas sin perder lo escrito.
- Al cerrar el panel (otro toque en 📝, Esc o «Guardar paper»), o al salir del visor, se guarda. «Cancelar» descarta los cambios.

## Columnas de la tabla (v39.17)
- **Ordenar desde la cabecera**: un clic en cualquier cabecera ordena por esa columna (otro clic invierte el sentido), también **Secciones** y **Etiquetas**. Estas dos usan tus **clasificaciones** (Gestionar etiquetas/secciones): la de más arriba manda y las de debajo desempatan; «⬆ Subir» cambia cuál va primero. Después, el orden de la lista de Gestionar. Los papers sin ninguna, siempre al final. Ambas están también en «Ordenar» (v39.18).
- **Mover columnas**: en el ordenador, arrastra una cabecera y suéltala sobre otra (a su izquierda o derecha), o usa el clic derecho → «Mover a la izquierda/derecha». En la lista de columnas, ↑ y ↓ las mueven también.
- **Ocultar columnas**: clic derecho en una cabecera → «Ocultar esta columna», o desmárcala en la lista «Columnas que se ven». El título siempre se ve. «Restablecer las columnas» vuelve a lo de siempre.
- **En el móvil**: botón **⚙** pequeño en la barra de Tarjetas (solo en la vista de tabla), con toques normales: nada se abre por una pulsación larga ni por tocar la cabecera. Cada fila es una ficha de tres líneas: título; autores · año · revista; y el resto de columnas. Muestra solo las columnas visibles, en tu orden (v39.20).
- Las columnas se guardan en el JSON, pero son de cada dispositivo (no se sincronizan), como la vista de tarjetas o tabla.

## Clasificaciones para ordenar (v39.16)
En **Gestionar etiquetas** o **Gestionar secciones**, «＋ Nueva clasificación» crea un criterio de orden propio (p. ej. «Días»), con valores en **números** (1, 2, 3…), **letras** (A, B, C…; AA va tras Z), **números romanos** (I, II, III…; solo bien escritos) o **texto libre**. Puede haber varias a la vez, de etiquetas y de secciones.
- Con una clasificación elegida, cada etiqueta o sección tiene una casilla para su valor (en rojo si no se entiende, p. ej. «IIII»).
- **Ordenar**: cada clasificación sale como criterio (🏷️ o 📁 + su nombre). Cada paper usa el valor más bajo de sus etiquetas o secciones; los que no tienen ninguna con valor van al final, en ambos sentidos. «⇅ Ordenar los papers por…» lo aplica directamente y «Ordenar también esta lista» reordena las propias etiquetas o secciones.
- Se guardan en el JSON del proyecto (`orders`: `{id, name, of: 'tags'|'sections', fmt: 'num'|'alpha'|'roman'|'text'}`; cada etiqueta o sección, en `rk: {idClasificación: valor}`) y se sincronizan con Google Drive valor a valor. Las vistas ⭐ las recuerdan.

## Pestaña aparte, otras apps, comentarios y más (v39.1)
- **Visor en otra pestaña** (ordenador): 📄 abre el visor en una pestaña nueva para seguir usando la aplicación a la vez (Configuración → Datos: «en una pestaña nueva» o «dentro de la aplicación»; Ctrl + clic hace lo contrario; en móvil y tableta, siempre dentro). La pestaña del visor (`index.html?vw=…`) no guarda por su cuenta: manda cada cambio de las anotaciones a la principal por `BroadcastChannel('gpapers-vw')` y recibe lo que cambie allí (deshacer, Drive). Si la principal se cierra o cambia de proyecto, el visor pasa a guardar él mismo; al volver a abrir la aplicación, le devuelve el proyecto.
- **Abrir en otra app** (⋯ del visor): con el menú «Compartir» del sistema (Acrobat, Drive, Foxit…), el PDF tal cual o con las anotaciones; sin él, el visor del navegador.
- **Sacar los comentarios** (panel 💬): 📋 Copiar, 📝 A las notas y ⬇ .md, en formato texto, Markdown o con la cita en el texto («…» (Pérez, 2024, p. 3)); con todas, una sola nota «Anotaciones del PDF» por PDF que se actualiza; con un filtro o «Elegir», una nota nueva. Opción «Mantener al día» (Configuración) y botón «📄 Traer anotaciones del PDF» en la ficha.
- **Copiar o mover a otro proyecto** también desde el menú ▾ del proyecto; los PDF enlazados (y sus anotaciones) viajan con el paper.
- **Google Drive**: el botón dice si hay sesión (en el móvil se lee en ⋯) y Configuración → Datos tiene «Sincronizar ahora» y «Cerrar sesión». Cambiar de proyecto es más rápido: los cambios e imágenes se descargan a la vez y los PDF se suben después, sin hacer esperar; el menú 🔄 dice cuánto tardó la última vuelta.

## Móvil y bandeja (v39.2)
- **Zoom nítido**: con mucho zoom, la página entera no cabe en memoria a resolución completa (`vwMaxPx`); al parar, se repinta a resolución completa solo el trozo que se ve (`vwDetail`).
- **Panel de anotaciones en el móvil**: hoja desde abajo (antes salía fuera de la pantalla, porque es un `<aside>` y heredaba el estilo del menú lateral).
- **Tocar para leer**: las notas 🗒 se abren con el dedo y son más grandes; los subrayados con comentario llevan 💬; con el dedo hay más margen para acertar.
- **Botón «atrás» del móvil**: cierra la ventana o el menú abiertos (ficha, Configuración, Exportar, menú lateral…) en lugar de salir de la aplicación.
- **Bandeja «PDF por citar»**: por defecto debajo de la lista (Configuración: encima); opción de mostrarla solo con el botón 📄 N de la cabecera; «🖍 N anotaciones · ver» abre el PDF con la lista de anotaciones.

## Google Drive más rápido (v39.3)
- **Cambiar de proyecto sin esperar**: el proyecto que dejas se guarda aquí al momento y sus cambios se suben a Drive en segundo plano (`syStored`, fusionando con lo que haya llegado de otros dispositivos); el nuevo se abre enseguida. Al arrancar, se suben también los de otros proyectos que no llegaron a Drive.
- **Primero las citas**: cada vuelta lista solo los archivos del proyecto abierto (la limpieza de proyectos borrados, una vez al día); las imágenes que ya están en este dispositivo no se vuelven a descargar, y los PDF van después, en cola.

## Bandeja 🗃️ (v39.4)
- La bandeja «PDF por citar» lleva el icono 🗃️ (sección, botón de la cabecera y menús).
- **Crear todas las citas**: con varios PDF con DOI, las busca a la vez en CrossRef y crea los papers; las que fallan (o ya estaban, o sin DOI) se quedan en la bandeja y se dice cuáles. Un solo «Deshacer».
- **Duplicados**: si el DOI ya es un paper de la biblioteca, avisa («Ya tienes este paper: …») con «🔗 Enlazar a ese paper»; «Crear cita» pregunta antes de duplicarlo.

## Visor: índice, páginas, modo noche (v39.5)
- **Panel con pestañas**: 💬 Anotaciones, 📑 Índice (el marcador o «outline» del PDF, con niveles; en el móvil, hoja desde abajo que se cierra al saltar) y ▦ Páginas (miniaturas pequeñas, pintadas al verlas). Botón 📑 en la barra de herramientas.
- **Notas aparte**: la lista separa 🖍 Subrayados (y zonas) de 🗒 Notas, con filtro por tipo.
- **Borrar varias**: con «☐ Elegir», «☑ Todas las de la lista» y «🗑 Borrar (N)», con un solo «Deshacer».
- **🌙 Modo noche** (⋯): PDF.js pinta el texto y los trazos con colores oscuros (`pageColors`) y deja las imágenes como son. Se recuerda en este dispositivo; también «como el sistema».

## Anotaciones de otros programas (v39.6)
- Al abrir un PDF con anotaciones nuevas hechas en Acrobat, Foxit u otro lector, avisa: «Hay N anotaciones nuevas hechas en otro programa: ¿traerlas?». «Traer» las hace editables; «Ahora no» no vuelve a preguntar por esas (se recuerda en el dispositivo). No cuentan las que escribió GPapers (autor «GPapers») ni las ya traídas.
- Los avisos con botones («Deshacer», «Traer»…) se ven y se pueden pulsar también con el visor o una ficha abiertos.

## Resumen de anotaciones (v39.7)
- **Exportar → «🖍 Resumen de anotaciones…»**: para los papers seleccionados, los visibles con los filtros o todos, la cita completa en el estilo de Exportar y debajo sus subrayados (con comentario), zonas y notas, por página y de arriba abajo. Se descarga en Word (.docx), PDF (pdf-lib, letra Times) o Markdown. Código en `js/resumen.js`; el paquete .docx se comparte con Exportar (`docxPack`).

## Visor de PDF, bandeja «PDF por citar» y Drive normal (v39.0)
- **Visor propio** (botón 📄 de la tarjeta o de la ficha): PDF.js 4.10 en `lib/pdfjs/`, cargado solo la primera vez que abres un PDF (no pesa al arrancar). Pinta solo las páginas que se ven, libera las lejanas y limita el tamaño del lienzo en móviles. Zoom con Ctrl + rueda, botones o pellizco; ir a página; buscar (Ctrl + F); el botón «atrás» del móvil lo cierra. Recuerda la página donde lo dejaste (desde v39.41, también al salir de la app y el punto exacto).
- **Anotar**: selecciona texto y elige un color (amarillo, verde, azul, rojo, morado), o usa las herramientas Subrayar (arrastrar), Zona (rectángulo) y Nota (toque). Cada anotación admite un comentario, se puede recolorear, copiar, borrar (Ctrl + Z deshace) y mandar «A las notas» del paper con la página. El panel 💬 las lista por página, filtra por color o «con comentario» y exporta a Markdown.
- **Dónde se guardan**: dentro de la biblioteca, en `pdf.ann` de cada paper (coordenadas en el espacio del PDF, independientes del zoom). Viajan con la sincronización y se fusionan anotación por anotación entre dispositivos. El PDF de la carpeta oculta sigue siendo el original.
- **Acrobat y Foxit**: «⬇ PDF anotado» escribe con pdf-lib (`lib/pdf-lib.min.js`) anotaciones estándar (Highlight con QuadPoints y apariencia, Text para las notas, comentario en Contents con ventana Popup). Reescribirlo solo cambia las de GPapers (`NM gpapers-…`) y respeta las que ya traía el PDF. Las anotaciones que el PDF ya traía se ven en el visor y se pueden «hacer editables».
- **Bandeja «PDF por citar»** (sección de la portada, uno a uno; también desde Importar, el menú ⋯ o soltando PDF): lee el DOI y adivina el título; «Crear cita» la busca en CrossRef y crea el paper con el PDF ya enlazado, o «Asignar a un paper» existente. Se puede ocultar en Configuración.
- **Drive normal (opcional)**: en Configuración → Datos, «Guardar también los PDF en mi Drive normal» (y, por PDF, en la ficha) sube una copia anotada a la carpeta visible «GPapers», con nombre «Apellido Año - Título.pdf». Pide una vez el permiso `drive.file` (no sensible: no necesita verificación de Google, pero hay que añadirlo a la pantalla de consentimiento OAuth). Solo se vuelve a subir si cambian las anotaciones.
- Desde `file://` el visor propio no puede cargar sus módulos: el PDF se abre en el visor del navegador.
- Archivos nuevos: `js/visor.js`, `js/bandeja.js`, `visor.css`, `lib/`. Pruebas: `pruebas/prueba_visor.py` (con `pruebas/prueba.pdf`).

## Barras de una línea en escritorio (v38.3)
- En ventanas estrechas del navegador (no en móvil), la cabecera y la fila de «Nuevo paper» ya no saltan de línea: `fitBars` (js/lista.js) añade la clase `cmp` si no caben, y algunos botones quedan solo con su icono (el texto completo sigue en su título). Si aún falta sitio, el nombre del proyecto se corta con «…», la búsqueda se estrecha y las etiquetas de la fila se desplazan en horizontal (también con la rueda).

## Motor, avisos, teclado y más (v38.2, fase C)
- **Copias por papers** (`snapDb` en js/persistencia.js): cada copia para deshacer es `{head, parts}` con el JSON de cada paper aparte (sin historial y con las imágenes como huella); lo que no cambió reutiliza la misma cadena. Con 2000 papers, las 50 copias de deshacer pasan de ~183 MB a ~4 MB, y un cambio en un móvil medio, de ~285 a ~140 ms (la copia de trabajo reutiliza la copia recién hecha, `SNAP_SES`; al ocultar o cerrar la app se escribe siempre entera). Deshacer conserva el historial del día.
- **Avisos y confirmaciones propios** (`say`, `askOk` en js/modelo.js) en lugar de `alert` y `confirm`; eliminar un paper ya no pregunta: va a la papelera con «Deshacer» en el aviso. Las pruebas contestan solas con `window.ASK_AUTO`.
- **Teclado**: ↑/↓ (o j/k), Intro, Espacio y Supr en la lista; **paleta de órdenes** con Ctrl+K (configurable) para acciones y papers.
- **Duplicados aproximados**: títulos casi iguales (Dice de bigramas ≥ 0,9, mismos números, años a ±1) al importar («Parecido», desmarcado) y en «Buscar duplicados» («título parecido»).
- **Completar con OpenAlex** (botón junto al DOI en Datos): resumen y número de citas a las notas generales y PDF en abierto como URL.
- **Tema claro u oscuro a mano** (Configuración → Apariencia → Paleta): Automático, Claro u Oscuro, de cada dispositivo (`gp-theme`).

## Añadir papers más rápido (v38.1, fase B)
- **Buscar por DOI, ISBN o título** (📥 Importar → 🔎): un DOI va a CrossRef; un ISBN, a Open Library (`fetchIsbn`); unas palabras del título muestran hasta 6 resultados de CrossRef para elegir (`searchTitle`). La CSP permite `openlibrary.org` (y `api.openalex.org`, para la fase C) y la política de privacidad lo explica.
- **Compartir con la app** (Android): `share_target` en `manifest.json`; lo compartido llega como `index.html?title=…&text=…&url=…` y `shareIn` busca un DOI, un ISBN o el título y abre Importar.
- **Soltar archivos** en la ventana: .bib, .ris, .txt o CSL-JSON abren Importar; un .json de la aplicación se abre como proyecto (con su enlace al archivo en Chrome/Edge).
- **CSL-JSON**: se importa (`parseCsl`) y se exporta (formato «CSL-JSON» en Exportar, `cslJSON`).

## Motor, búsqueda y selección (v38.0, fase A)
- **Búsqueda por palabras**: cada palabra por separado y en cualquier orden («garcía 2020»), en título, alias, año, autores, revista, DOI, etiquetas y secciones (y notas y citas con la casilla). Admite `"frase exacta"`, `-palabra`, `autor:`, `año:2020` / `año:2010-2020`, `revista:`, `doi:`, `#etiqueta` (o `etiqueta:`) y `seccion:` (`qParse`/`qTest` en js/lista.js). Las palabras encontradas se **resaltan** en título y autores de tarjetas y tabla (`hl`).
- **Acciones en lote** (grupo Selección): estado de lectura, valoración, añadir o quitar etiqueta y sección, y enviar a la papelera; cada una se deshace con un solo Ctrl+Z (también desde el aviso).
- **Varias pestañas**: si el mismo proyecto ya está abierto en otra pestaña, la nueva queda en pausa (no guarda ni sincroniza) con «Usar en esta pestaña»; la otra guarda lo pendiente y pasa a pausa (`TAB`, BroadcastChannel «gpapers», en js/extras.js).
- **Sincronización sin trabajo repetido**: normalizar la biblioteca (`syNormS`) recuerda sus últimos resultados por la huella del JSON, así cada vuelta con Drive ya no lo hace 4 veces (con 2000 papers, ~1,2 s menos de pantalla congelada en un móvil medio).
- **Copias de seguridad ligeras**: `bk:<id>` es solo el índice y cada copia va en `bkd:<id>:<k>`, compacta y con las imágenes aparte (`imgd:`); al abrir ya no se leen todas las copias. Las de versiones anteriores se convierten solas.

## Rendimiento (v37.6–v37.7)
- Al abrir, la lista se pinta **una sola vez**, cuando ya se han leído la copia de trabajo y el estado de la interfaz (`RENDER_HOLD` en js/lista.js), y la copia recuperada no se vuelve a escribir.
- En el móvil la lista se pinta **de 40 en 40** (150 en el escritorio); el resto se añade al bajar.
- La sincronización con Google Drive al abrir espera a que la lista ya se vea (`afterPaint` en app.js).
- (v37.7) La **copia de trabajo** en IndexedDB es JSON compacto y guarda cada imagen incrustada **aparte**, una sola vez («imgd:<huella>»; el JSON lleva `{kind: 'data', ref}` y `img: 1`); guardar tras un cambio ya no reescribe todas las imágenes. Las que ya no usa ningún proyecto se borran al abrir (`imgGc`). El archivo JSON que guardas o exportas sigue llevando las imágenes dentro, como siempre.
- (v37.7) Las miniaturas incrustadas se muestran con URLs `blob:` en vez de copiar el base64 en el HTML de cada tarjeta, y la app usa una sola conexión a IndexedDB (`idbOpen`).

- (v37.8) Los avisos de reconectar con Google (`toast(…, 'sy')`) se quitan solos en cuanto vuelve el acceso, y pulsar un botón de un aviso lo cierra.

## Cambios de la ronda F7–F9
- **Tabla:** columna *Secciones* (se puede seguir agrupando por sección). La pestaña **Cita** va justo después de **Datos**. La **valoración mínima** está en *Filtros*.
- **Imagen del paper** (Datos → recuadro junto a los títulos; también se puede pegar con Ctrl+V una imagen copiada, p. ej. de Google Imágenes): una URL, un **archivo local enlazado** (Chrome/Edge: se guarda solo el nombre en el JSON y el enlace en este navegador, que puede pedir permiso al abrir) o una **copia reducida incrustada** (máx. 480 px, viaja con el JSON). Se ve en tarjetas y tabla; Configuración permite ocultarla.
- **Estilos de cita personalizados** (Configuración): se crean desde cero con una plantilla por tipo de documento y se guardan en `settings.customStyles` del JSON. Sintaxis: `{campo}` inserta un dato, `{campo:i:q}` aplica formato (cursiva, negrita, comillas, paréntesis, mayúsculas, `pp` para páginas…), `{year|s.f.}` da una alternativa si está vacío y `[ … ]` es un grupo opcional que solo sale si todos sus campos tienen valor. También se configuran los autores (formato, conjunción, «et al.»), las fechas, el orden y la numeración, y la cita en el texto. Aparecen en Exportar y en la pestaña Cita.
- **Estilos personalizados, más control:** «+ Nuevo a partir de…» crea un estilo propio con las plantillas de APA 7, Vancouver, MLA, IEEE, Chicago (2 variantes) o UNE-ISO 690 (2 variantes) para los tipos más comunes (artículo, libro, capítulo, congreso, tesis, web y prensa; los demás usan la plantilla por defecto), listas para modificar. Con el **botón derecho sobre un campo** de la plantilla (o sobre su botón en la lista de campos) se abren las opciones de ese campo y se escriben solas como `{campo:opción=valor}`: en autores y editores el formato, separadores, conjunción, límite con «et al.», mayúsculas y un **formato personalizado de cada autor** (`{L}, {g}`, `{g} {l}`, `{i} {l}`…); en fechas el formato o un patrón propio (`D de MMMM de YYYY`); en páginas «p./pp.», raya o solo la primera; además cursiva, negrita, mayúsculas, comillas, texto antes/después y valor alternativo. Cada estilo puede fijar su idioma (español/inglés).
- **Tipos de documento propios** (Configuración): para lo que los predefinidos no contemplan. Eliges qué campos muestra el formulario y cómo se llaman, y con qué tipo predefinido se cita en los estilos de serie. Aparecen en el desplegable «Tipo» de cada paper (grupo «Tipos propios»), que además permite «➕ Crear un tipo propio…» sobre la marcha. Los estilos propios ven todos los campos y pueden tener una plantilla específica para el tipo. Se guardan en `settings.customTypes`.
- **Ayuda** (botón ❓ de la barra lateral, bajo Configuración y una línea, o F1): explica todas las funciones, la configuración, los tipos propios y la creación de estilos de cita personalizados, con buscador.

## Cambios de la ronda F5
- **Papelera:** los papers eliminados se conservan 5 días.
- **Historial:** solo muestra los cambios del día y no se guarda en el JSON (allí queda solo la fecha de creación).
- **Lista principal:** el estado de lectura y las estrellas van junto a la ✕; clic derecho en las estrellas para cambiar la valoración.
- **Barra lateral** con fondo y borde propios; «Gestionar» junto al título de Secciones y Etiquetas.
- **Filtros** con contadores en cada chip, «Sin sección» y «Sin etiquetas», etiquetas excluidas (clic derecho en una etiqueta), valoración mínima, rango de años, buscador de etiquetas (con 6 o más) y barra de progreso de lectura. Los filtros aplicados se resumen sobre la lista, cada uno con su ✕, y con «Limpiar todo».
- **Filtros compactos:** Secciones, Etiquetas y Lectura se pliegan (se recuerda); «📄 Notas», cómo combinar etiquetas, la valoración y los años van en la fila de su título. «＋ Guardar vista» pide el nombre en la propia barra.
- **Barra lateral en tres bloques:** buscar (con una **búsqueda avanzada** por condiciones, plegada al empezar, y Ordenar debajo, desplegado al abrir Buscar; plegado, Buscar deja solo la caja a todo el ancho), filtrar; luego **Vistas** (búsquedas y filtros guardados, un clic para aplicarlas, la activa marcada), **Recientes** (los 5 últimos papers abiertos), Selección y Relaciones; abajo Papelera, Configuración e Información. Clic derecho en «Menú» pliega o despliega todos los grupos.
- **Barra lateral, interacción:** arrastra un paper (o varios seleccionados) a una sección o etiqueta de Filtros para añadírsela; arrastra el borde derecho de la barra para cambiar su ancho (200–480 px; doble clic lo restablece); <kbd>Alt+M</kbd> (configurable) pliega o despliega la barra.
- **Barra lateral plegada:** la búsqueda sigue a la vista en la fila de «Nuevo paper»; lo demás se pliega. Etiquetas tiene la opción «Todas», como Secciones, y «☑ Visibles» selecciona los papers que se ven.
- **Configuración** y **editar paper** con cabecera fija que se estrecha al hacer scroll; apartados plegables.
- **Editar paper:** pestaña «Secciones, etiquetas y relacionados» con el mismo diseño plegable que «Ver todo», y la cita en su propia pestaña; «Ver todo» con bloques plegables y una sola variante de cita (selector).
- **Notas** (generales y por sección) con un editor que muestra el formato al escribir, como WhatsApp: `*cursiva*`, `**negrita**`, `~~tachado~~`, `__subrayado__`, listas con «- » o «1. ». Se guardan y copian con esos símbolos; al exportar solo se ve el formato.

## Novedades (F0.5 y F1a)
- Por paper puedes elegir el enlace de la cita (DOI, URL o ninguno) y omitir «[consultado …]» aunque la fecha esté rellena.
- Campos nuevos en el formulario según el tipo: volumen, número, páginas, edición, editorial, lugar, editores, fecha de publicación, tipo de trabajo y tipo de autor (persona, entidad, sin autor).
- Las citas APA y Vancouver ya usan volumen, número, páginas, edición, editorial, lugar, editores, fecha de publicación y tipo de trabajo. Nueva opción en Exportar: «pp.» antes de las páginas de un capítulo (APA).
- Estilos de cita: APA 7 (variante 1 y variante 2 con nombre completo entre corchetes) y Vancouver (variante 1 con iniciales y variante 2 con nombre completo).
- Al importar BibTeX, RIS o CrossRef (y con «Buscar» en el DOI) se leen también volumen, número, páginas, editorial, lugar, edición, editores y fecha de publicación; BibTeX y RIS los escriben al exportar.
- Exportar: formato de la numeración (1. / [1] / (1)) y letras para obras del mismo autor y año en APA (2020a, 2020b), con casilla para desactivarlas.
- Nuevo estilo **Chicago · Autor-fecha** (17.ª ed.): `Autor. 2016. *Título*. Lugar: Editorial.`, con letras 2016a/2016b, «n.d.» y fecha de acceso solo si no hay año. Los artículos admiten ahora «Fecha de publicación»: se usa solo el mes (Chicago e IEEE).
- Nuevo estilo **Chicago · Notas y bibliografía** (17.ª ed.): solo la bibliografía, con el año tras la editorial (`Autor. *Título*. Lugar: Editorial, 2016.`); las notas a pie llegarán en la fase F4. Corrección en MLA y Chicago: con dos autores en orden directo la conjunción «e/y» depende del nombre de pila (`Levitt, Steven D. y Stephen J. Dubner`; `… e Irene Pérez`).
- Nuevos estilos **UNE-ISO 690 · Nombre-fecha** (`APELLIDO, Nombre, 2016. Título…`, con letras 2016a/2016b y `[s.f.]`) y **UNE-ISO 690 · Numérico** (año al final, lista numerada). Apellidos en mayúsculas, entidades enteras en mayúsculas, `En línea.`, `Disponible en:` y `[Consulta: dd-mm-aaaa]` (o ISO). Todo el estilo está marcado «verificar» en Exportar: el orden de los elementos se dedujo de los ejemplos de la guía.
- Nuevo estilo **IEEE** (siempre en inglés, numerado `[1]` según el orden de la lista, sin fecha de consulta; enlaces como `[Online]. Available: …`).
- Nuevo estilo **MLA** (8.ª/9.ª) para los seis tipos de fuente. En Exportar aparece bajo el selector un aviso con las particularidades del estilo y la lista «Basado en…». Los estilos que exijan numeración propia (IEEE, UNE numérico) ocultarán la casilla «Numerar» y los de idioma fijo bloquearán el selector de idioma.
- Nuevos tipos **Artículo de prensa** y **Entrada de blog** (con fecha de publicación completa; la prensa admite también páginas). APA: prensa digital si la cita lleva enlace, impresa si no (con «Enlace en la cita: Ninguno» sale la forma impresa aunque haya URL). Si rellenas la fecha y «Año» está vacío, el año se completa solo; si no coinciden, un aviso lo indica y las citas usan solo el año. Donde la guía no trae plantilla (prensa en Vancouver, MLA, IEEE y UNE; blog en Vancouver, IEEE y UNE) se usa una adaptada y se avisa en Exportar y en la pestaña Cita («Verificar»). BibTeX: prensa = `@article` con `entrysubtype = {newspaper}`; blog = `@online` con `entrysubtype = {blog}`. RIS: `NEWS` y `BLOG`.
- Quince tipos más: informe, norma técnica, patente, mapa, conjunto de datos, software o videojuego, base de datos, audiovisual, audio, publicación en red social, IA generativa, entrada de diccionario, presentación, comunicación personal y legislación, con plantilla en los 10 estilos (genérica y con aviso «Verificar» donde la guía no trae una). BibTeX con `entrysubtype` y RIS con `GEN` + marca para los que no tienen entrada propia. Las comunicaciones personales (APA, Chicago), las redes sociales (Chicago notas y bibliografía) y la IA sin enlace (Chicago) no entran en la lista de referencias.
- **Cita en el texto y notas de Chicago** (Configuración → casilla opcional): aparecen en la pestaña «Cita» de cada paper, con campo de página y botones de copiar. Los estilos numéricos muestran `[n]` o `(n)`.
- **Exportar a Word (.docx)** real, con sangría francesa y cursivas, además del `.doc` anterior.
- **Relaciones**: botón del menú que dibuja el gráfico de papers relacionados («relacionado» y «cita a»); clic en un paper para abrirlo.

## Interfaz simplificada (v33)
- **Cabecera**: solo Google Drive 🔄, Guardar 💾, 📥 Importar y Exportar citas; Abrir, Guardar como, Importar referencias y Autoguardado están en **Archivo ▾**. «Reabrir último» pasó al menú ▾ del proyecto («↻ Volver a leer…», solo si el proyecto tiene archivo) y «Buscar duplicados» también.
- **Estado de guardado único** junto al nombre del proyecto («Guardado», «Sin guardar», «Guardado en Google Drive», «Sincronizando…»…), con un punto de color.
- **Barra lateral**: Secciones, Etiquetas y Lectura en un solo grupo **Filtros**; **Selección** solo aparece con papers marcados («☑ Seleccionar visibles» está sobre la lista).
- **Configuración por pestañas**: Apariencia, Notas y citas, Atajos, Datos y Drive. El progreso de lectura es opcional (desactivado por defecto).
- **Ayuda**: «Empezar aquí» y, bajo «Ver toda la ayuda», el resto (la búsqueda abre todo).

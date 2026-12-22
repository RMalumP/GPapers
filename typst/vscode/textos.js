'use strict';
/* GPaper para VS Code: textos en inglés (v0.5.0). El código los escribe en español con T('… {0} …', dato); aquí va cada uno en inglés.
   Idioma: Ajustes → GPaper → Idioma; en automático, el de VS Code (español, catalán, gallego y euskera ven el español; los demás, el inglés).
   Los nombres de los comandos y de los ajustes van en package.nls.json (inglés) y package.nls.es.json, porque los lee VS Code. */
const vscode = require('vscode');
const EN = {
  ' y ': ' and ', 's. f.': 'n.d.', 'Sin autor': 'No author', 'Retractado': 'Retracted', 'Abrir en GPaper': 'Open in GPaper',
  'No hay referencias: pon el refs.bib de GPaper en la carpeta, o añade tu .bib en Ajustes → GPaper.': 'There are no references: put GPaper\'s refs.bib in the folder, or add your .bib in Settings → GPaper.',
  '¿Dónde has leído lo que dice {0}?': 'Where did you read what {0} says?',
  'Busca por autor, año, título o clave (puedes marcar varias)': 'Search by author, year, title or key (you can tick several)',
  'Página (opcional): 45, 45-47, cap. 3…': 'Page (optional): 45, 45-47, ch. 3…', 'Enter sin nada: sin página': 'Enter with nothing: no page',
  'Autor citado en el texto (el que lo dice)': 'Author cited in the text (the one who says it)', 'Smith y Jones': 'Smith and Jones',
  'Año de ese autor': 'Year of that author', '2010 (Enter sin nada: s. f.)': '2010 (Enter with nothing: n.d.)',
  '// Tu documento de Word maquetado con Typst. Guarda en Word y la vista previa se rehace.': '// Your Word document laid out with Typst. Save in Word and the preview is redone.',
  '// refs.bib lo escribe GPaper (Configuración → Notas y citas → Typst): las citas salen con el estilo del documento.': '// refs.bib is written by GPaper (Settings → Notes and citations → Typst): citations use the document\'s style.',
  '  // universidad: [Universidad de …], facultad: [Facultad de …], director: [Dra. …], lugar: [Madrid],': '  // universidad: [University of …], facultad: [Faculty of …], director: [Dr …], lugar: [London],',
  '  // indice: false,   // si tu Word ya tiene índice': '  // indice: false,   // if your Word document already has a table of contents',
  '  // afiliacion: [Universidad de …], resumen: […], palabras-clave: (…),': '  // afiliacion: [University of …], resumen: [abstract…], palabras-clave: (keywords…),',
  '// sin refs.bib: #docx(doc). Las bibliografías y apartados de Word salen igual (Typst 0.15 o posterior).': '// without refs.bib: #docx(doc). Word\'s bibliographies and subsections come out the same (Typst 0.15 or later).',
  'No hay ningún .docx en la carpeta abierta. Abre la carpeta donde guardas tu documento de Word.': 'There is no .docx in the open folder. Open the folder where you keep your Word document.',
  'Elige el documento de Word': 'Choose the Word document', 'Portada, índice, capítulos': 'Cover, contents, chapters', 'Título, resumen, palabras clave': 'Title, abstract, keywords', 'Plantilla': 'Template',
  'Ya hay un main.typ en esa carpeta. ¿Sustituirlo?': 'There is already a main.typ in that folder. Replace it?', 'Sustituir': 'Replace',
  'Falta refs.bib: en Word pulsa «🔗 En vivo con Typst» y en GPaper elige esta carpeta en Configuración → Notas y citas → Typst.': 'refs.bib is missing: in Word press «🔗 Live with Typst» and in GPaper choose this folder in Settings → Notes and citations → Typst.',
  '«{0}» no está en tus .bib. Cítalo desde GPaper o revisa la clave.': '«{0}» is not in your .bib files. Cite it from GPaper or check the key.',
  'autores': 'authors', 'año': 'year', 'revista, editorial o sitio': 'journal, publisher or site', 'volumen': 'volume', 'páginas': 'pages', 'editores': 'editors', 'editorial del libro': 'book publisher', 'lugar': 'place', 'fecha completa': 'full date', 'número de documento': 'document number', 'tipo de trabajo': 'type of work', 'obra reseñada o entrevistador': 'reviewed work or interviewer',
  'Cita literal (entre comillas) sin página.': 'Quotation (in quotation marks) without a page.', '{0} está retractado.': '{0} has been retracted.',
  '{0}: para {1} falta {2}.': '{0}: {1} needs {2}.', '{0}: falta {1}.': '{0}: missing {1}.',
  'Citado dos veces con claves distintas: «{0}» y «{1}».': 'Cited twice with different keys: «{0}» and «{1}».',
  'Abre un documento de Typst, LaTeX o Markdown.': 'Open a Typst, LaTeX or Markdown document.', 'no he encontrado nada que corregir.': 'I found nothing to correct.',
  '(Sin gpapers-lecturas.json no puedo saber si algo está retractado.)': '(Without gpapers-lecturas.json I can\'t tell whether something has been retracted.)',
  '1 aviso en este documento.': '1 notice in this document.', '{0} avisos en este documento.': '{0} notices in this document.', 'Ver': 'View',
  'Faltan tus lecturas: en GPaper, Configuración → Notas y citas → Typst, elige esta carpeta. GPaper escribe ahí gpapers-lecturas.json con tus subrayados y notas.': 'Your readings are missing: in GPaper, Settings → Notes and citations → Typst, choose this folder. GPaper writes gpapers-lecturas.json there with your highlights and notes.',
  '¿Qué paper?': 'Which paper?', 'Ese paper no tiene PDF en GPaper.': 'That paper has no PDF in GPaper.', 'Tus papers aún no tienen subrayados ni notas.': 'Your papers have no highlights or notes yet.',
  'Busca en tus subrayados y notas (puedes marcar varios)': 'Search your highlights and notes (you can tick several)', 'Pon el cursor en una cita.': 'Put the cursor on a citation.',
  'Cambiar la página': 'Change the page', 'ahora sin página': 'no page now', 'Cambiar por otra obra': 'Change to another work', 'Abrir el PDF': 'Open the PDF', 'Quitar la cita': 'Remove the citation',
  'Página: 45, 45-47, cap. 3… (vacío: sin página)': 'Page: 45, 45-47, ch. 3… (empty: no page)', 'La obra nueva': 'The new work',
  'Hay una versión nueva de GPaper para VS Code: {0}. Está en GPaper, en Instalar → Typst.': 'There is a new version of GPaper for VS Code: {0}. It is in GPaper, under Install → Typst.', 'Abrir GPaper': 'Open GPaper',
  'Chicago autor-fecha': 'Chicago author-date', 'Chicago notas': 'Chicago notes', 'UNE/ISO 690 autor-fecha': 'ISO 690 author-date', 'UNE/ISO 690 numérico': 'ISO 690 numeric',
  'Sin título': 'Untitled', 'sin título': 'untitled', '(línea {0})': '(line {0})', 'Citas → {0}': 'Citations → {0}', 'según cada lista': 'according to each list',
  'Este documento no tiene listas con obras propias. Crea una con «GPaper: nueva bibliografía» o «GPaper: añadir apartado».': 'This document has no lists with their own works. Create one with «GPaper: new bibliography» or «GPaper: add a subsection to the bibliography».',
  'Según cada lista': 'According to each list', 'Las citas nuevas van a la bibliografía general': 'New citations go to the general bibliography', '1 obra': '1 work', '{0} obras': '{0} works', 'Las citas nuevas van a…': 'New citations go to…',
  'Las citas nuevas irán a {0} hasta que lo cambies.': 'New citations will go to {0} until you change it.', 'Las citas nuevas van según lo que lleve cada lista.': 'New citations go according to what each list holds.',
  'Pon el cursor en una cita (@clave) o selecciona varias.': 'Put the cursor on a citation (@key) or select several.',
  'Este documento no tiene bibliografías del paquete gpapers. Crea una con «GPaper: nueva bibliografía».': 'This document has no bibliographies from the gpapers package. Create one with «GPaper: new bibliography».',
  'Ninguna en concreto': 'None in particular', 'Sale en la lista general (la que no tiene claves)': 'Appears in the general list (the one without keys)', 'Mover «{0}» a…': 'Move «{0}» to…', 'Mover {0} citas a…': 'Move {0} citations to…',
  'Movida a {0}.': 'Moved to {0}.', 'Ahora sale en la lista general.': 'It now appears in the general list.',
  'Ya tienes tu título encima: la lista va debajo, sin otro': 'You already have your heading above: the list goes below it, with no other', 'Otro título…': 'Another heading…', 'Título de la bibliografía': 'Bibliography heading', 'Fuentes primarias, Legislación…': 'Primary sources, Legislation…',
  'Las citadas que no van en otra lista': 'The cited ones that go in no other list', 'La bibliografía general': 'The general bibliography', 'Solo las que le asignes': 'Only the ones you assign to it', 'Empieza vacía: elige obras ahora, o haz que las citas nuevas vayan a ella': 'It starts empty: choose works now, or send new citations to it',
  'Elegir obras ahora…': 'Choose works now…', 'Qué obras lleva': 'Which works it holds', 'Marca las obras de esta lista (citadas o no)': 'Tick the works in this list (cited or not)', 'Estilo (el de tu documento en GPaper)': 'Style (your document\'s style in GPaper)',
  'Lista creada. Para llenarla: «GPaper: las citas nuevas van a…», o pon el cursor en una cita y «GPaper: mover la cita a otra lista».': 'List created. To fill it: «GPaper: new citations go to…», or put the cursor on a citation and use «GPaper: move the citation to another list».',
  'Título del apartado': 'Subsection heading', 'Fuentes primarias, Doctrina, Legislación…': 'Primary sources, Case law, Legislation…', 'Obras del apartado (puedes dejarlo vacío y llenarlo después)': 'Works in the subsection (you can leave it empty and fill it later)',
  '{0} referencias.': '{0} references.', 'a qué lista van las citas nuevas': 'which list new citations go to'
};
function ingles() {
  const v = vscode.workspace.getConfiguration('gpapers').get('idioma'); if (v === 'es' || v === 'en') return v === 'en';
  const l = vscode.env?.language; return !!l && !/^(es|ca|gl|eu)\b/i.test(l);
}
const T = (s, ...x) => (ingles() && EN[s] || s).replace(/\{(\d)\}/g, (_, i) => x[i]);
module.exports = {T, EN, ingles};

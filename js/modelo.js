'use strict';
// Modelo de datos, tipos, ordenación y utilidades comunes. Los scripts se cargan desde index.html en orden (sw.js los guarda en el mismo orden); son clásicos, así que comparten el ámbito global y la app sigue funcionando desde file://.
/* ===== Modelo de datos (JSON) =====
 {version:1, sections:[{id,name,description,color}], tags:[{id,name,color}],
  papers:[{id,title,authors[],year,url,type,venue,doi,accessed,general,
           tagIds[]            <- relación Paper–Etiqueta
           notes:[{id,sectionId,content}]   <- notas (paper_id implícito)
           cites:{apa:"..."}}]}   <- solo citas editadas a mano; el resto se genera
 bibSecs:[{id,name}] secciones de bibliografía (apartados: fuentes primarias, secundarias…), aparte de las secciones de tema;
  cada paper lleva como mucho una en p.bibIds[] (lista para admitir grupos más adelante). Siempre en gris. Apagadas de entrada (settings.bibSecs). */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const noAcc = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // sin tildes ni diéresis (á → a, ñ → n)
const norm = s => noAcc(s).toLowerCase();   // para buscar sin distinguir tildes ni mayúsculas
const rxEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');   // un texto, tal cual, dentro de una expresión regular
const xesc = s => esc(String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));   // para XML (Word): además, sin los caracteres de control que XML no admite (el archivo no se abría)
/* ===== Avisos y confirmaciones propios (en lugar de alert y confirm del navegador, que en la app instalada se ven fuera de estilo y bloquean la página) =====
   say(texto) avisa; askOk(texto, {ok, danger}) pregunta y devuelve true o false. Si ya hay uno abierto, el siguiente espera su turno.
   Las pruebas pueden contestar solas con window.ASK_AUTO = 'accept' | 'dismiss'. */
let ASK_Q = Promise.resolve();
function askDlg(msg, btns) {   // btns: [{t, v, cls, cancel}] → promesa con el v del botón pulsado (Esc = el de cancelar)
  const auto = window.ASK_AUTO, cancelV = (btns.find(b => b.cancel) || btns[btns.length - 1]).v;
  if (auto) return Promise.resolve(auto === 'dismiss' ? cancelV : btns[0].v);
  const run = () => new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'ask'; d.setAttribute('role', 'alertdialog');
    d.innerHTML = `<p>${esc(typeof trLines === 'function' ? trLines(msg) : msg).replace(/\n/g, '<br>')}</p><div class="row">${btns.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}">${esc(b.t)}</button>`).join('')}</div>`;
    let done = false; const end = v => { if (done) return; done = true; d.close(); d.remove(); res(v); };
    d.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) end(btns[+b.dataset.i].v); });
    d.addEventListener('cancel', e => { e.preventDefault(); end(cancelV); });
    document.body.appendChild(d); d.showModal(); const c = btns.findIndex(b => b.cancel); d.querySelector(c >= 0 && btns.some(b => /\bdanger\b/.test(b.cls || '')) ? `button[data-i="${c}"]` : 'button').focus();   // si borra algo, Intro cancela
  });
  return (ASK_Q = ASK_Q.then(run, run));
}
const say = msg => askDlg(String(msg), [{t: 'Aceptar', v: true, cls: 'pri'}]);
const askOk = (msg, o = {}) => askDlg(String(msg), [{t: o.ok || 'Aceptar', v: true, cls: o.danger ? 'pri danger' : 'pri'}, {t: o.no || 'Cancelar', v: false, cancel: true}]);
/* Identificadores: lo que viene de un archivo o de Drive no se fía. Un id va dentro del HTML y de los data-on…, así que solo valen letras, números, «_» y «-»;
   cualquier otro se cambia por su huella (siempre la misma: las referencias a ese id cambian igual y la sincronización compara lo mismo). */
const ID_RX = /^[\w-]{1,64}$/;
const idFix = v => typeof v === 'string' ? (!v || ID_RX.test(v) ? v : 'x' + syHash(v)) : v == null || Number.isFinite(v) ? v : 'x' + syHash(JSON.stringify(v) || '');
const idsFix = a => Array.isArray(a) ? a.map(idFix) : [];
const plu = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;   // «1 paper», «3 papers»
const dayISO = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;   // el día de aquí (aaaa-mm-dd); toISOString da el de la hora UTC: de madrugada, el de ayer
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const SC_NAMES = {open: 'Abrir archivo', save: 'Guardar', find: 'Buscar', newPaper: 'Nuevo paper', undo: 'Deshacer', redo: 'Rehacer', exportCites: 'Exportar citas', import: 'Importar referencias', side: 'Plegar o desplegar la barra lateral', bold: 'Negrita (dentro de una nota)', italic: 'Cursiva (dentro de una nota)', palette: 'Paleta de órdenes (buscar acciones y papers)', uiBig: 'Texto de la interfaz más grande', uiSmall: 'Texto de la interfaz más pequeño'};
// Alt+N en lugar de Ctrl+N: Chrome reserva Ctrl+N, Ctrl+T y Ctrl+W y no permite cambiarlos
const SC_DEF = {open: 'Ctrl+O', save: 'Ctrl+S', find: 'Ctrl+F', newPaper: 'Alt+N', undo: 'Ctrl+Z', redo: 'Ctrl+Shift+Z', exportCites: 'Ctrl+Shift+E', import: 'Alt+I', side: 'Alt+M', bold: 'Ctrl+B', italic: 'Ctrl+I', palette: 'Ctrl+K', uiBig: 'Alt+Shift+ArrowUp', uiSmall: 'Alt+Shift+ArrowDown'};
const TRASH_OPT = [5, 15, 30, 90], trashDays = (s = db.settings) => TRASH_OPT.includes(s?.trashDays) ? s.trashDays : TRASH_OPT[0];   // días que un paper eliminado permanece en la papelera (se elige en la papelera o en Configuración)
const trashLeft = (t, d = trashDays()) => Math.max(0, Math.ceil(d - (Date.now() - new Date(t.at)) / 864e5));
const TPL_DEF = [   // plantillas de nota de serie; {fecha} y {paper} se sustituyen al insertarlas
  {id: 't_res', name: 'Resumen del paper', text: '**Objetivo:** \n**Método:** \n**Resultados:** \n**Limitaciones:** '},
  {id: 't_cit', name: 'Cita textual', text: '**Cita:** \n**Página:** \n**Comentario:** '},
  {id: 't_ide', name: 'Idea propia', text: '**Idea:** \n**Relación con mi tema:** \n**Siguiente paso:** '}, TPL_ABS()];
function TPL_ABS() { const en = typeof isEn === 'function' && isEn(); return en ? {id: 't_abs', name: 'Abstract and keywords', text: '**Abstract:** \n**Keywords:** '} : {id: 't_abs', name: 'Resumen y palabras clave', text: '**Resumen:** \n**Palabras clave:** '}; }   // v40.59: la rellenan Importar y la extensión
const CITE_FMTS = [['word', 'Word o Google Docs (con formato)'], ['tex', 'LaTeX: \\cite[p.~45]{clave}'], ['typst', 'Typst: @clave[p. 45]'], ['md', 'Markdown/Pandoc: [@clave, p. 45]']];   // formato de «Copiar como cita» (js/citar.js)
const defSettings = () => ({retrMes: false, ocrIn: true, relPdf: 'ask', relBibDrive: false, citeFmt: 'word', citePg: true, bibDrive: false, hideInstall: false, hideInfo: false, uiMode: 'full', vwMode: '', vwFeat: {s: {}, f: {}}, palette: 'azul', appName: 'GPaper', showFile: true, showImg: true, rpPrev: 'top', bibSecs: false, bibShow: false, showProgress: false, webBtn: false, showWebs: false, showRev: false, showStats: false, rlLog: false, pdfDrive: false, pdfVis: false, showInbox: true, pdfTab: 'tab', annAuto: false, annFmt: 'txt', inboxPos: 'bottom', inboxBtn: false, customTypes: [], customStyles: [], mainStyle: 'apa', citeOnlyMain: false, aliasInMore: false, shortcuts: {...SC_DEF}, fmtOpen: false, view: 'cards', templates: TPL_DEF.map(t => ({...t})), export: {exTags: false, exAbs: false, exNts: false, fmt: 'txt', style: 'apa', order: 'auto', num: false, notes: false, particles: false, title: '', lang: typeof isEn === 'function' && isEn() ? 'en' : 'es', dateFmt: 'long', vanAll: false, ppChap: true, numFmt: 'auto', disamb: true, abbrList: true, inText: false}});   // ajustes por defecto (se guardan en el JSON)
let db = {version: 1, sections: [], tags: [], papers: [], trash: [], inbox: [], settings: defSettings()}, path = null, dirty = false, auto = false, D, tab = 'data', MG, timer;
const F = {norel: false, cited: '', q: '', inPdf: false, sorts: [{k: 'title', d: 1}], group: false, secs: new Set(), tags: new Set(), read: '', minRating: 0, inNotes: false, mode: 'any', tbSec: false, tbTag: true, exTags: new Set(), ntags: new Set(), noTag: false, noSec: false, bibs: new Set(), noBib: false, yFrom: 0, yTo: 0, adv: {mode: 'all', rules: []}};   // secs: secciones elegidas (vale cualquiera de ellas) · exTags: etiquetas excluidas · noTag / noSec: solo papers sin etiquetas / sin sección · yFrom, yTo: años (0 = sin límite) · adv: búsqueda avanzada
const SEL = new Set();   // ids de papers seleccionados
const READ = {por_leer: 'Por leer', leyendo: 'Leyendo', leido: 'Leído'};   // estado de lectura (único por paper)
const READ_N = {por_leer: 0, leyendo: 1, leido: 2}, READ_C = {por_leer: '#888888', leyendo: '#2457c5', leido: '#27ae60'};
const SORTS = {created: 'Fecha de creación', modified: 'Última modificación', title: 'Título', author: 'Autor', year: 'Año', venue: 'Revista/editorial', accessed: 'Fecha de consulta', reading: 'Estado de lectura', rating: 'Valoración', citedIn: 'Más citado en tu biblioteca', sections: 'Secciones', tags: 'Etiquetas', manual: 'Orden manual (arrastrando)'};
/* Clasificaciones para ordenar (db.orders): varias por proyecto, cada una de etiquetas o de secciones, con su forma de escribir los valores.
   Cada etiqueta o sección guarda su valor en rk[idClasificación] (texto tal cual se escribió: «3», «C», «III»…). */
const ORD_FMT = {num: 'Números (1, 2, 3…)', alpha: 'Letras (A, B, C…)', roman: 'Números romanos (I, II, III…)', text: 'Texto libre (orden alfabético)'};
const ORD_PH = {num: '1', alpha: 'A', roman: 'I', text: 'texto'};
const ordOf = k => (db.orders || []).filter(o => o.of === k);
/* v40.59: subsecciones. Cada sección puede estar dentro de otra (s.parentId), hasta SEC_MAX niveles. db.sections sigue siendo una lista plana:
   entre hermanas manda el orden de la lista. Sin parentId, la sección está en el primer nivel (así valen los archivos de antes). */
const SEC_MAX = 5;
const SECT = {k: null, S: null, t: null};   // árbol en caché; se rehace si cambia la lista (ids, madres o su orden)
function secT() {
  const S = db.sections, k = S.map(s => s.id + '<' + (s.parentId || '')).join('|');
  if (SECT.k === k && SECT.S === S) return SECT.t;
  const by = new Map(S.map(s => [s.id, s])), kids = new Map([['', []]]);
  for (const s of S) { const p = s.parentId && by.has(s.parentId) && s.parentId !== s.id ? s.parentId : ''; (kids.get(p) || kids.set(p, []).get(p)).push(s); }
  const flat = [], depth = new Map(), par = new Map(), seen = new Set();
  const walk = (p, d) => { for (const s of kids.get(p) || []) { if (seen.has(s.id)) continue; seen.add(s.id); flat.push({s, d}); depth.set(s.id, d); par.set(s.id, p); walk(s.id, d + 1); } };
  walk('', 0);
  for (const s of S) if (!seen.has(s.id)) { seen.add(s.id); flat.push({s, d: 0}); depth.set(s.id, 0); par.set(s.id, ''); walk(s.id, 1); }   // en un bucle: se ven en el primer nivel (secFix lo arregla al cargar)
  SECT.k = k; SECT.S = S; SECT.t = {flat, depth, par, kids, by};
  return SECT.t;
}
const secTree = () => secT().flat;   // [{s, d}] en orden de árbol (d = 0 en el primer nivel)
const secDepth = id => secT().depth.get(id) ?? 0;
const secParent = id => secT().par.get(id) || '';
const secKids = id => secT().kids.get(id || '') || [];
const secNested = () => db.sections.some(s => s.parentId && secT().by.has(s.parentId));   // ¿hay alguna subsección?
function secAnc(id) { const L = []; let p = secParent(id); while (p && L.length < 50) { L.unshift(p); p = secParent(p); } return L; }   // madres, de la de arriba a la más cercana
function secDesc(id, self = true) {   // la sección y todas las que tiene dentro
  const out = self ? [id] : []; for (let i = 0, q = [id]; i < q.length; i++) for (const k of secKids(q[i])) { out.push(k.id); q.push(k.id); } return out;
}
const secHas = (p, id) => { const t = secT(), D = (t.desc ||= new Map()).get(id) || t.desc.set(id, new Set(secDesc(id))).get(id); return (p.sectionIds || []).some(i => D.has(i)); };   // ¿el paper está en la sección o en una de sus subsecciones?
const secHeight = id => { let h = 0; const go = (x, d) => { h = Math.max(h, d); secKids(x).forEach(k => go(k.id, d + 1)); }; go(id, 0); return h; };   // niveles que tiene por debajo
const secPath = (id, sep = ' › ') => { const s = secT().by.get(id); return s ? [...secAnc(id).map(a => secT().by.get(a)?.name || ''), s.name].join(sep) : ''; };
/* v40.60: secciones ocultas (s.hide, en el gestor): 'chips' = no sale en la barra lateral con las secciones en chips; 'side' = no sale en la barra lateral;
   'all' = no sale en ninguna parte salvo el gestor (los papers siguen en ella). Lo que tiene dentro se oculta con ella. Y la barra, en árbol o en chips (settings.secView) */
const SEC_HIDE = {'': 'Visible', chips: 'Oculta en la barra lateral con chips', side: 'Oculta en la barra lateral', all: 'Oculta en toda la app'};
const secView = () => db.settings.secView === 'chips' ? 'chips' : 'tree';
function secHid(id, side) {   // ¿oculta? side: en la barra lateral (también en el menú de secciones del móvil)
  const by = secT().by; for (const x of [id, ...secAnc(id)]) { const h = by.get(x)?.hide; if (h === 'all' || side && (h === 'side' || h === 'chips' && secView() === 'chips')) return true; } return false;
}
const secTreeV = (side, keep = () => false) => secTree().filter(({s}) => !secHid(s.id, side) || keep(s.id));   // el árbol sin las ocultas (keep: las que se dejan aunque lo estén)
const secOpts = (sel, by = s => s.id) => secTreeV(0, id => by(secT().by.get(id)) === sel).map(({s, d}) => `<option value="${esc(by(s))}"${by(s) === sel ? ' selected' : ''} translate="no">${'\u00a0\u00a0\u00a0'.repeat(d)}${d ? '↳ ' : ''}${esc(s.name)}</option>`).join('');   // <option> de las secciones, en árbol
const secCanIn = (id, to) => !to || (to !== id && !secDesc(id).includes(to) && secDepth(to) + 1 + secHeight(id) < SEC_MAX);   // ¿se puede meter id dentro de to?
function secFix(S) {   // al cargar un archivo: madres que no existen, bucles y más de SEC_MAX niveles. Nunca se pierde una sección
  const by = new Map(S.map(s => [s.id, s]));
  for (const s of S) if (s.parentId != null && (typeof s.parentId !== 'string' || !s.parentId || s.parentId === s.id || !by.has(s.parentId))) delete s.parentId;
  for (const s of S) { const seen = new Set([s.id]); let p = s.parentId; while (p) { if (seen.has(p)) { delete s.parentId; break; } seen.add(p); p = by.get(p)?.parentId; } }
  const dep = s => { let d = 0, p = s.parentId; while (p) { d++; p = by.get(p)?.parentId; } return d; };
  for (const s of S) while (dep(s) >= SEC_MAX) { const g = by.get(s.parentId).parentId; if (g) s.parentId = g; else delete s.parentId; }   // demasiado hondo: sube hasta caber
  return S;
}
const webHid = p => !!p.webExt && p.type === 'web' && ![p.pdf, p.pdf2, p.pdf3].some(f => f && !isEpub(f.name));   // página web guardada con la extensión: oculta de la lista sin «🌐 Webs». Con un PDF (era un paper mal leído) o si le cambias el tipo, se ve siempre
const BIB_GRAY = '#8a8a8a', bibOn = () => !!db.settings.bibSecs, bibL = () => db.bibSecs || (db.bibSecs = []);
const bibOf = p => p.bibIds?.length ? bibL().find(s => s.id === p.bibIds[0]) || null : null, bibVis = () => bibOn() && !!db.settings.bibShow;   // bibVis: la etiqueta 📚 en tarjetas y tabla (botón 📚 de la cabecera, propio de cada dispositivo)   // secciones de bibliografía (siempre grises)
function romanVal(s) {
  const V = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000}, u = s.toUpperCase(); if (!u || !/^M{0,4}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(u)) return null;   // solo bien escritos («IIII» no)
  let n = 0; for (let i = 0; i < u.length; i++) { const a = V[u[i]], b = V[u[i + 1]] || 0; n += a < b ? -a : a; } return n;
}
function ordVal(o, raw) {   // número para comparar (o texto, en «texto libre»); null = sin valor o mal escrito
  const s = String(raw ?? '').trim(); if (!s) return null;
  if (o.fmt === 'text') return s;
  if (o.fmt === 'roman') return romanVal(s);
  if (o.fmt === 'alpha') { if (!/^\p{L}+$/u.test(s)) return null; let n = 0; for (const c of norm(s).toUpperCase()) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) return null; n = n * 26 + k; } return n; }   // A=1 … Z=26, AA=27
  const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : null;
}
const KEY = {created: p => p.created || '', modified: p => p.modified || p.created || '', title: p => p.alias || p.title, author: p => p.authors[0] || '',
  year: p => +p.year || 0, venue: p => p.venue || '', accessed: p => p.accessed || '', reading: p => READ_N[p.reading] ?? 0, rating: p => p.rating || 0, citedIn: p => -(citedBy().get(p.id) || 0),
  sections: p => listKey(p.sectionIds, secTree().map(x => x.s)), tags: p => listKey(p.tagIds, db.tags), bib: p => listKey(p.bibIds || [], bibL())};   // por su puesto en la lista de Gestionar (la primera que tenga, luego la siguiente…); sin ninguna, al final
function listKey(ids, L) { const n = ids.map(i => L.findIndex(x => x.id === i)).filter(i => i >= 0); return n.length ? n.sort((a, b) => a - b).map(i => String(i).padStart(5, '0')).join(' ') : null; }
const TYPES = {articulo: 'Artículo de revista', libro: 'Libro', capitulo: 'Capítulo', congreso: 'Congreso', tesis: 'Tesis', web: 'Página web', prensa: 'Artículo de prensa', blog: 'Entrada de blog',
  informe: 'Informe', norma: 'Norma técnica', patente: 'Patente', mapa: 'Mapa', dataset: 'Conjunto de datos', software: 'Software o videojuego', basedatos: 'Base de datos', audiovisual: 'Audiovisual (película, serie, vídeo)',
  audio: 'Audio (podcast, canción)', redsocial: 'Publicación en red social', ia: 'IA generativa', diccionario: 'Entrada de diccionario o enciclopedia', presentacion: 'Presentación', personal: 'Comunicación personal', legislacion: 'Legislación', jurisprudencia: 'Jurisprudencia (sentencia, auto…)',
  preprint: 'Preprint (arXiv, bioRxiv, SSRN…)', magacin: 'Artículo de magacín', resena: 'Reseña', entrevista: 'Entrevista publicada'};
const LINK_MODES = {auto: 'Automático (DOI si hay; si no, URL)', doi: 'Solo DOI', url: 'Solo URL (Disponible en)', none: 'Ninguno'};   // enlace que se escribe en la cita
const AUTH_T = {auto: 'Automático', persona: 'Persona', entidad: 'Entidad (organización)', sin_autor: 'Sin autor'};
const THESIS = ['Tesis doctoral', 'Trabajo fin de grado', 'Trabajo fin de máster', 'Proyecto fin de carrera'];
const STR_F = ['volume', 'issue', 'pages', 'publisher', 'place', 'edition', 'pubDate', 'origYear', 'thesisType',
  'isbn', 'issn', 'series', 'seriesNumber', 'institution', 'docNumber', 'conferenceName', 'conferencePlace', 'conferenceDates', 'subtype', 'authorRole', 'userHandle', 'abbr', 'ecli', 'articleNum', 'advisor', 'about', 'status', 'dateEnd'];   // campos de texto (F1a y, desde F3a, los P2: aún sin plantilla de cita)
const REV_T = ['magacin', 'resena', 'entrevista'];   // se citan como un artículo de revista
const FLD_T = {volume: ['articulo', 'libro', 'capitulo', ...REV_T], issue: ['articulo', 'legislacion', ...REV_T], pages: ['articulo', 'capitulo', 'congreso', 'prensa', 'legislacion', 'diccionario', ...REV_T], publisher: ['capitulo', 'congreso', 'jurisprudencia'],
  place: ['libro', 'capitulo', 'congreso', 'tesis', 'web', 'informe', 'norma', 'patente', 'mapa', 'software', 'basedatos', 'audiovisual', 'legislacion', 'jurisprudencia'],
  edition: ['libro', 'capitulo', 'norma', 'mapa', 'dataset', 'software', 'ia', 'diccionario', 'preprint'], editors: ['capitulo', 'libro', 'congreso'], translators: ['libro', 'capitulo'],
  origYear: Object.keys(TYPES).filter(t => !['personal', 'legislacion', 'jurisprudencia'].includes(t)),   // año de la publicación original: opcional, en todos los estilos
  pubDate: ['articulo', 'congreso', 'web', 'prensa', 'blog', 'informe', 'norma', 'patente', 'dataset', 'software', 'audiovisual', 'audio', 'redsocial', 'ia', 'presentacion', 'personal', 'legislacion', 'jurisprudencia', 'preprint', ...REV_T], dateEnd: ['congreso'], thesisType: ['tesis'],
  isbn: ['libro', 'capitulo', 'congreso'], issn: ['articulo', 'prensa', ...REV_T], institution: ['tesis'], advisor: ['tesis'], series: ['libro', 'informe', 'mapa', 'audiovisual', 'audio', 'ia', 'jurisprudencia'], seriesNumber: ['libro', 'informe', 'mapa', 'audiovisual', 'audio', 'jurisprudencia'],
  docNumber: ['informe', 'norma', 'patente', 'mapa', 'legislacion', 'jurisprudencia', 'preprint', 'tesis'], articleNum: ['articulo'], about: ['resena', 'entrevista'], status: ['articulo', 'capitulo', 'libro'],
  conferenceName: [], conferencePlace: [], conferenceDates: [],
  subtype: ['mapa', 'dataset', 'software', 'audiovisual', 'audio', 'redsocial', 'ia', 'presentacion', 'personal', 'legislacion', 'jurisprudencia'], authorRole: ['audiovisual', 'audio'], userHandle: ['redsocial'],
  abbr: ['legislacion', 'jurisprudencia'], ecli: ['jurisprudencia']};   // en qué tipos se muestra cada campo en el formulario
// etiquetas del formulario según el tipo (si no hay entrada, se usa la genérica)
const FLBL = {
  venue: {articulo: 'Revista', libro: 'Editorial', congreso: 'Congreso o libro de actas', tesis: 'Universidad', web: 'Sitio web', preprint: 'Repositorio (p. ej. arXiv)', magacin: 'Magacín', resena: 'Revista o periódico', entrevista: 'Revista o periódico', capitulo: 'Título del libro (la obra completa en la que está el capítulo)', prensa: 'Periódico o medio', blog: 'Nombre del blog', informe: 'Institución o editorial', norma: 'Organismo de normalización (p. ej. International Organization for Standardization (ISO))', patente: 'Titular o solicitante', mapa: 'Editor o impresor', dataset: 'Repositorio o editor',
    software: 'Empresa, editor o repositorio', basedatos: 'Editor o institución', audiovisual: 'Productora o distribuidora', audio: 'Discográfica, plataforma o productora', redsocial: 'Red social (Instagram, X, Facebook…)', ia: 'Empresa (OpenAI, Google…)',
    diccionario: 'Obra de referencia (diccionario o enciclopedia)', presentacion: 'Plataforma o repositorio', personal: 'Contexto (opcional)', legislacion: 'Publicación oficial (BOE, DOUE…)', jurisprudencia: 'Tribunal u órgano (p. ej. Tribunal Supremo)'},
  title: {capitulo: 'Título del capítulo *', legislacion: 'Título completo y exacto de la norma * (p. ej. Ley 40/2015, de 2 de octubre, de Régimen Jurídico del Sector Público)', jurisprudencia: 'Caso o partes * (p. ej. Rubio dos Amantes contra España; si no hay, la identificación: STS 1229/2017)'},
  docNumber: {preprint: 'Identificador (p. ej. arXiv:1706.03762)', tesis: 'Número de publicación (ProQuest…)', informe: 'Número o código del informe (p. ej. NIH Publication No. 18-2059)', norma: 'Código de la norma (p. ej. ISO 690:2010)', patente: 'Número de la patente', mapa: 'Escala (p. ej. 1:8.000.000)', legislacion: 'Código o referencia (p. ej. RCL 2018\\1629)', jurisprudencia: 'Número de la resolución (p. ej. 1229/2017)'},
  edition: {preprint: 'Versión', norma: 'Edición o estado (p. ej. completa)', mapa: 'Edición o versión', dataset: 'Versión', software: 'Versión', ia: 'Versión (p. ej. versión del 13 de febrero)', diccionario: 'Edición (desde la 2.ª)'},
  place: {patente: 'País (p. ej. US, ES)', legislacion: 'Ámbito territorial (p. ej. España, Extremadura, Unión Europea)', jurisprudencia: 'Ámbito (opcional; p. ej. España)'},
  volume: {libro: 'Volumen o tomo', capitulo: 'Volumen o tomo del libro'},
  editors: {libro: 'Editores o coordinadores', congreso: 'Editores de las actas'},
  about: {resena: 'Obra reseñada (p. ej. el libro Sapiens, de Y. N. Harari)', entrevista: 'Entrevistador (p. ej. Juan Cruz)'},
  series: {libro: 'Colección', informe: 'Serie (p. ej. Documentos de trabajo)', mapa: 'Serie del mapa', audiovisual: 'Serie o programa (si es un episodio)', audio: 'Disco o programa (podcast)', ia: 'Herramienta (p. ej. ChatGPT)', jurisprudencia: 'Sala y sección (p. ej. Sala de lo Penal, Sección 1.ª; Pleno)'},
  seriesNumber: {libro: 'Número en la colección', informe: 'Número en la serie', mapa: 'Designación de la serie', audiovisual: 'Temporada y episodio (p. ej. Temporada 6, Episodio 5)', audio: 'Número del episodio', jurisprudencia: 'Asunto (p. ej. C-403/03; TJUE)'},
  pubDate: {articulo: 'Fecha de publicación (se usa solo el mes: Chicago, IEEE, Vancouver)', congreso: 'Primer día del congreso', norma: 'Fecha de aprobación', patente: 'Fecha de concesión', personal: 'Fecha exacta', legislacion: 'Fecha de publicación en el boletín', jurisprudencia: 'Fecha de la resolución'},
  issue: {legislacion: 'Número del boletín (p. ej. 236; en el DOUE, L 94)'},
  publisher: {capitulo: 'Editorial del libro', congreso: 'Editorial de las actas', jurisprudencia: 'Base de datos (opcional; p. ej. Aranzadi Instituciones, CENDOJ)'},
  subtype: {legislacion: 'Rango (opcional; se deduce del título)', jurisprudencia: 'Tipo de resolución (por defecto, Sentencia)'},
  abbr: {legislacion: 'Abreviatura (p. ej. CE, LOPJ, LRJSP)', jurisprudencia: 'Abreviatura propia (opcional; se deduce: STS, STC, STSJ Madrid…)'}};
const FSUB = {mapa: ['Mapa'], dataset: ['Dataset', 'Conjunto de datos'], software: ['Software', 'Videojuego', 'Programa', 'Aplicación'], audiovisual: ['Película', 'Serie de TV', 'Capítulo de serie de televisión', 'Video'], audio: ['Audio podcast', 'Episodio de audio podcast', 'Canción'],
  redsocial: ['Post de X', 'Fotografía', 'Video', 'Actualización de estado', 'Historia de Instagram'], ia: ['Modelo de lenguaje de gran tamaño', 'Chat de IA generativa'], presentacion: ['Presentación de PowerPoint', 'Conferencia'], personal: ['Correo electrónico', 'Entrevista', 'Carta', 'Mensaje', 'Llamada telefónica'],
  legislacion: ['Constitución', 'Estatuto de Autonomía', 'Ley Orgánica', 'Ley', 'Real Decreto-ley', 'Real Decreto Legislativo', 'Real Decreto', 'Decreto', 'Orden', 'Resolución', 'Circular', 'Instrucción', 'Tratado', 'Convenio', 'Reglamento (UE)', 'Directiva', 'Decisión', 'Recomendación', 'Dictamen'],
  jurisprudencia: ['Sentencia', 'Auto', 'Declaración', 'Providencia']};
const shows = (k, t) => CTYPES.has(t) ? CTYPES.get(t).fields.includes(k) : FLD_T[k].includes(t);
const IMG_RX = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/, IMG_TK = /^@[0-9a-f]{9,40}$/;
let IMG_TK_OK = false;   // solo dentro de una vuelta de sincronización: la imagen puede ir como su huella («@huella», ver syTokS en js/drive.js)
function imgOk(i) {   // imagen del paper: URL, archivo local enlazado (solo el nombre; el enlace vive en este navegador) o copia reducida incrustada
  if (!i || typeof i !== 'object') return null;
  if (i.kind === 'url' && /^https?:\/\//i.test(i.url)) return {kind: 'url', url: i.url};
  if (i.kind === 'data' && typeof i.data === 'string' && i.data.length < 600000 && (IMG_RX.test(i.data) || IMG_TK_OK && IMG_TK.test(i.data))) return {kind: 'data', data: i.data};
  if (i.kind === 'file' && typeof i.name === 'string' && i.name) return {kind: 'file', name: i.name};
  return null;
}
const KEY_RX = /^[A-Za-z0-9_][A-Za-z0-9_:.+-]{0,63}$/;   // clave de cita: lo que aceptan BibTeX, biblatex y Pandoc sin escapar
const PDF_N = [1, 2, 3], pdfF = n => n > 1 ? 'pdf' + n : 'pdf', pdfKey = (id, n) => n > 1 ? id + '~' + n : id;   // hasta tres PDF o EPUB por paper: el campo del paper («pdf», «pdf2», «pdf3») y la clave de su archivo
/* Relaciones con contenido (v0.41): p.relMeta = {'c:<id>' (este paper cita a id) o 'r:<id>' (relacionados): {o: origen, cf: 'media' si el emparejamiento es dudoso,
   t: tipo, n: nota, pg: páginas del PDF donde lo cita, at: fecha}}. Sin datos = puesta a mano, sin tipo ni nota. */
const REL_TC = {'': 'Sin tipo', apoya: 'Se apoya en', amplia: 'Amplía', critica: 'Critica o discute', metodo: 'Usa su método o datos', replica: 'Replica', responde: 'Responde a', revisa: 'Lo resume (revisión)'};
const REL_TR = {'': 'Sin tipo', tema: 'Mismo tema', complementa: 'Se complementan', contradice: 'Se contradicen', version: 'Versiones del mismo trabajo', serie: 'Misma serie o proyecto'};
function relMetaClean(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const out = {};
  for (const [k, m] of Object.entries(v)) {
    if (!/^[rc]:[\w~-]{1,80}$/.test(k) || !m || typeof m !== 'object') continue; const o = {};
    if (['pdf', 'oa', 'word', 'sug'].includes(m.o)) o.o = m.o;
    if (m.cf === 'media') o.cf = 'media';
    if (typeof m.t === 'string' && m.t && Object.hasOwn(k[0] === 'r' ? REL_TR : REL_TC, m.t)) o.t = m.t;
    if (typeof m.n === 'string' && m.n.trim()) o.n = m.n.trim().slice(0, 500);
    if (Array.isArray(m.pg)) { const pg = [...new Set(m.pg.filter(x => Number.isInteger(x) && x > 0 && x < 100000))].slice(0, 50); if (pg.length) o.pg = pg; }
    if (typeof m.at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.at)) o.at = m.at;
    if (Object.keys(o).length) out[k] = o;
  }
  return Object.keys(out).length ? out : null;
}
function NEWF(p) {   // rellena los campos nuevos de un paper (JSON antiguo, importados, papelera) sin tocar los existentes
  for (const k of STR_F) p[k] = typeof p[k] === 'string' ? p[k] : '';
  p.editors = Array.isArray(p.editors) ? p.editors.filter(x => typeof x === 'string' && x.trim()) : [];
  p.translators = Array.isArray(p.translators) ? p.translators.filter(x => typeof x === 'string' && x.trim()) : [];
  if (!Object.hasOwn(STATUS, p.status)) p.status = '';
  { const K = p.auKind && typeof p.auKind === 'object' && !Array.isArray(p.auKind) ? Object.entries(p.auKind).filter(([a, k]) => ['persona', 'entidad'].includes(k) && (p.authors || []).some(x => typeof x === 'string' && x.trim() === a)) : []; if (K.length) p.auKind = Object.fromEntries(K); else delete p.auKind; }   // persona o entidad, marcado autor por autor
  p.authorType = Object.hasOwn(AUTH_T, p.authorType) ? p.authorType : 'auto';
  p.linkMode = Object.hasOwn(LINK_MODES, p.linkMode) ? p.linkMode : 'auto'; p.hideAccessed = !!p.hideAccessed; p.image = imgOk(p.image);
  for (const k of PDF_N.map(pdfF)) p[k] = pdfClean(p[k]);   // hasta tres PDF enlazados (con sus subrayados y comentarios)
  if (!p.pdf3) delete p.pdf3;   // el tercero solo está si se usa: el JSON de quien no lo usa no cambia
  if (p.retracted !== true) delete p.retracted;
  if (p.webExt !== true) delete p.webExt;   // página web guardada con la extensión del navegador (se ocultan de la lista si no activas «🌐 Webs»)   // retractado según OpenAlex (solo se guarda si lo está)
  if (p.shot) { p.shots = [p.shot]; delete p.shot; }
  p.shots = Array.isArray(p.shots) ? p.shots.filter(x => x && typeof x.name === 'string' && /^[a-z0-9]{4,40}$/.test(x.key || '') && typeof x.pj === 'string').slice(0, 50).map(x => ({name: x.name.slice(0, 260), key: x.key, pj: x.pj, url: typeof x.url === 'string' && /^https?:\/\//.test(x.url) ? x.url.slice(0, 2000) : '', at: typeof x.at === 'string' ? x.at.slice(0, 30) : '', ...(Array.isArray(x.f) && x.f.some(e => ['png', 'pdf', 'html'].includes(e)) ? {f: [...new Set(x.f.filter(e => ['png', 'pdf', 'html'].includes(e)))]} : {})})) : [];
  if (!p.shots.length) delete p.shots;   // capturas de páginas web (PDF y PNG en la carpeta oculta de Drive), hechas con la extensión; no cuentan como los PDF del paper
  if (typeof p.cited !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.cited)) delete p.cited;   // citado en tu trabajo (fecha de la primera vez; solo se guarda si lo está)
  if (typeof p.key !== 'string' || !KEY_RX.test(p.key)) delete p.key;   // clave de cita fija (BibTeX, Pandoc), solo si se fijó
  const rm = relMetaClean(p.relMeta); if (rm) p.relMeta = rm; else delete p.relMeta;   // v0.41: datos de cada relación (js/relaciones-auto.js)
  const rn = Array.isArray(p.relNo) ? [...new Set(p.relNo.filter(k => typeof k === 'string' && /^[rc]:[\w~-]{1,80}$/.test(k)))].slice(-300) : []; if (rn.length) p.relNo = rn; else delete p.relNo;   // propuestas descartadas
  return p;
}
/* ===== PDF: subrayados, comentarios y notas (visor, js/visor.js) =====
   Cada PDF (de un paper, o de la bandeja «PDF por citar») lleva sus anotaciones en «ann»: van con la biblioteca, así se sincronizan con Drive,
   se deshacen y se copian como todo lo demás. Coordenadas en el espacio del PDF (puntos, origen abajo a la izquierda), como las anotaciones del propio PDF:
   {id, k: 'hl' (subrayado de texto) | 'area' (zona, para escaneados) | 'note' (nota en un punto) | 'ink' (trazos a mano, v39.53: g = [[x, y, x, y…], …] en el espacio del PDF; q, el rectángulo que los encierra), p: página desde 0, q: [x1, y1, x2, y2, …] (un rectángulo por línea),
    c: color, t: texto subrayado, m: comentario, src: id de la anotación del PDF de la que viene (al importarla), pg: página impresa si no es la del archivo, sc: el autor al que cita el texto (w: '' = ninguno, elegido a mano; y: año; r: referencia), at: creada, up: cambiada}. */
const ANN_K = new Set(['hl', 'area', 'note', 'ink']), HEX_RX = /^#[0-9a-f]{6}$/i;
const annStr = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
function annClean(l) {   // el mismo orden de campos siempre: normalizar dos veces da lo mismo (la sincronización compara el JSON)
  if (!Array.isArray(l)) return []; const seen = new Set(), out = [];
  for (const a of l) {
    if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !a.id || a.id.length > 40) continue;
    if (!ID_RX.test(a.id)) a.id = idFix(a.id);
    if (seen.has(a.id) || !ANN_K.has(a.k) || !Number.isInteger(a.p) || a.p < 0 || a.p > 99999) continue;
    const q = Array.isArray(a.q) ? a.q.filter(Number.isFinite).slice(0, 800) : []; if (!q.length || q.length % 4) continue;
    const g = a.k === 'ink' && Array.isArray(a.g) ? a.g.filter(s => Array.isArray(s) && s.length >= 2).slice(0, 60).map(s => s.filter(Number.isFinite).slice(0, 2000)).filter(s => s.length >= 2 && !(s.length % 2)).map(s => s.map(x => Math.round(x * 10) / 10)) : null;
    if (a.k === 'ink' && !g?.length) continue;
    seen.add(a.id); const t = annStr(a.t, 4000), m = annStr(a.m, 20000), src = annStr(a.src, 60);
    out.push({id: a.id, k: a.k, p: a.p, q: q.map(x => Math.round(x * 100) / 100), c: HEX_RX.test(a.c) ? a.c.toLowerCase() : '#ffd400', ...(a.k === 'hl' && (a.s === 'u' || a.s === 'x') ? {s: a.s} : {}), ...(g ? {g} : {}), ...(t ? {t} : {}), ...(m ? {m} : {}), ...(src ? {src} : {}), ...(a.pg && /^[\w-]{1,12}$/.test(a.pg) ? {pg: String(a.pg)} : {}), ...(a.sc && typeof a.sc === 'object' ? {sc: {w: annStr(a.sc.w, 200), y: annStr(a.sc.y, 20), ...(a.sc.r ? {r: annStr(a.sc.r, 800)} : {})}} : {}), at: annStr(a.at, 40), up: annStr(a.up, 40)});
    if (out.length >= 5000) break;
  }
  return out;
}
/* EPUB: van en los mismos huecos que los PDF («pdf», «pdf2» y «pdf3», la bandeja); el formato lo dice la extensión del nombre */
const pdfPage = v => { v = parseInt(v, 10); return Number.isInteger(v) && v > 0 && v < 100000 ? v : 0; };   // (v40: aquí, para que validate() funcione también en el worker)
const isEpub = n => /\.epub$/i.test(String(n || ''));
const isDoc = f => !!f && (/\.(pdf|epub)$/i.test(f.name || '') || f.type === 'application/pdf' || f.type === 'application/epub+zip');   // un archivo que se puede enlazar (PDF o EPUB)
const docMime = n => isEpub(n) ? 'application/epub+zip' : 'application/pdf';
const docKind = n => isEpub(n) ? 'EPUB' : 'PDF';
const annPp = a => a.pg || String(a.p + 1);   // la página que se cita: la impresa, si se sabe
function annFilePg(A, pg, q = '') {   // al revés: la página del archivo de una página citada (45 → 1), por el subrayado con ese texto, por uno de esa página o por lo que se llevan
  const t = norm(q || '').trim(), P = A.filter(x => x.pg), a = t && A.find(x => norm(x.t || '').trim() === t) || P.find(x => x.pg === String(pg)); if (a) return a.p + 1;
  const o = P.map(x => +x.pg - x.p - 1).find(Number.isFinite), f = o == null ? 0 : +pg - o; return f >= 1 ? f : +pg;
}
const annPg = (a, ep) => ep ? `cap. ${a.p + 1}` : `p. ${annPp(a)}`;   // dónde está una anotación: página del PDF (la impresa, si se sabe) o capítulo del EPUB
/* Marcadores rápidos del visor: «bm», las páginas marcadas (desde 0), ordenadas y sin repetir */
const bmClean = l => Array.isArray(l) ? [...new Set(l.filter(x => Number.isInteger(x) && x >= 0 && x <= 99999))].sort((a, b) => a - b).slice(0, 500) : [];
const PDF_VIS = new Set(['si', 'no']);   // por PDF: también en el Drive normal (si), solo en la carpeta oculta (no); sin el campo, lo de Configuración
function pdfClean(v) {
  if (!v || typeof v !== 'object' || typeof v.name !== 'string' || !v.name) return null;
  const ann = annClean(v.ann), from = annStr(v.from, 80), vid = typeof v.vid === 'string' && /^[\w-]{6,200}$/.test(v.vid) ? v.vid : '', bm = bmClean(v.bm);
  return {name: v.name.slice(0, 260), ...(pdfPage(v.page) ? {page: pdfPage(v.page)} : {}), ...(ann.length ? {ann} : {}), ...(bm.length ? {bm} : {}), ...(PDF_VIS.has(v.vis) ? {vis: v.vis} : {}), ...(vid ? {vid} : {}), ...(from ? {from} : {})};
}
function inboxClean(l) {   // bandeja «PDF por citar»: PDF sin paper todavía
  if (!Array.isArray(l)) return []; const seen = new Set();
  return l.map(x => { if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^[a-z0-9]{4,40}$/.test(x.id) || seen.has(x.id)) return null; seen.add(x.id);
    const p = pdfClean(x); if (!p) return null; const doi = annStr(x.doi, 200), guess = annStr(x.guess, 400), duda = annStr(x.duda, 300), dois = Array.isArray(x.dois) ? x.dois.map(d => annStr(d, 200)).filter(Boolean).slice(0, 6) : [];
    return {id: x.id, ...p, ...(doi ? {doi} : {}), ...(guess ? {guess} : {}), ...(dois.length ? {dois} : {}), ...(duda ? {duda} : {}), at: annStr(x.at, 40), up: annStr(x.up, 40)}; }).filter(Boolean).slice(0, 2000);
}

/* funciones del visor de PDF y EPUB (el resto en js/visor-funciones.js) */
const VF_GROUPS = [['an', 'Anotar'], ['rd', 'Leer'], ['pg', 'Página y zoom'], ['nv', 'Navegar'], ['sl', 'Con el texto seleccionado'], ['tl', 'Herramientas']];
// [id, grupo, nombre, en el Sencillo de serie, explicación corta]
const VF = [
  ['note', 'an', '🗒 Notas sueltas en la página', 1, 'Herramienta Nota (tecla N)'],
  ['notes', 'an', '📝 Notas del paper al lado del PDF', 1, 'Botón 📝 Notas de la barra (tecla E)'],
  ['area', 'an', '▭ Zonas (recuadros) y copiarlas como imagen', 0, 'Herramienta Zona (tecla R)'],
  ['ink', 'an', '✏ Lápiz', 0, 'Dibujar o escribir a mano (⋯)'],
  ['ustyle', 'an', 'U̲ Línea debajo y S̶ tachado', 0, 'Otros estilos de subrayado'],
  ['lbl', 'an', '🏷 Significado de los colores', 0, 'Un nombre para cada color'],
  ['bm', 'an', '🔖 Marcadores', 0, 'Teclas B, [ y ]'],
  ['two', 'rd', '📖 Doble página', 1, 'Tecla D'],
  ['flip', 'rd', '👆 Página a página, con toques', 1, 'Tecla P'],
  ['auto', 'rd', '⏬ Desplazamiento automático', 1, 'Tecla A'],
  ['fs', 'rd', '⛶ Pantalla completa', 1, 'Tecla F'],
  ['night', 'rd', '🌙 Modo noche y sepia', 1, 'En ⚙ Ajustes del visor (PDF)'],
  ['conc', 'rd', '🧘 Modo concentración', 0, 'Con el desplazamiento automático (tecla C)'],
  ['col', 'rd', '▥ Columna a columna', 0, 'Papers a dos columnas, en el móvil'],
  ['flow', 'rd', '📄 Texto adaptado a la pantalla', 0, 'Tecla T'],
  ['rl', 'rd', '📏 Regla de lectura', 0, 'Tecla M'],
  ['say', 'rd', '🔊 Leer en voz alta', 0, 'Con la voz del sistema'],
  ['lock', 'pg', '🔒 Candado del tamaño', 1, 'Con página a página (tecla K)'],
  ['crop', 'pg', '✂ Recorte de márgenes', 1, 'Automático o a mano'],
  ['rot', 'pg', '↻ Girar páginas', 0, ''],
  ['zonas', 'pg', '👆 Zonas para pasar (3 × 3)', 0, 'Sin ellas, se pasa tocando a la izquierda o a la derecha'],
  ['tbpos', 'pg', '▾ Pestaña de la barra a un lado', 0, 'En pantalla completa; sin ella, en el centro'],
  ['toc', 'nv', '📑 Índice y miniaturas', 1, 'Tecla I'],
  ['find', 'nv', '🔍 Buscar', 1, 'Ctrl+F'],
  ['findL', 'nv', '☰ Lista de resultados de la búsqueda', 0, ''],
  ['fwd', 'nv', '↪ Adelante, además de ↩ Volver', 0, 'Alt+→ y los botones del ratón'],
  ['map', 'nv', '▮ Marcas junto a la barra de desplazamiento', 0, 'Subrayados, marcadores y resultados'],
  ['fig', 'nv', '🖼 Pestaña Figuras', 0, 'Las figuras y tablas del PDF'],
  ['card', 'nv', '🪪 Tarjeta de la referencia al pasar el ratón por una cita', 0, 'Título, autores, resumen y ➕ Añadir a GPaper'],
  ['refs', 'nv', '📚 Pestaña Referencias', 0, 'La bibliografía del PDF, para añadirla a GPaper'],
  ['cites', 'nv', '🔗 Citas del texto como enlaces', 0, 'Números volados, [n], (n) y (Autor, año): clic para ir a la referencia, clic derecho para verla'],
  ['relpdf', 'nv', '🔗 Relaciones «cita a» desde la bibliografía del PDF', 0, 'Propone enlazar los papers de tu biblioteca que cita el PDF'],
  ['tocgen', 'nv', '📑 Índice sacado del texto', 0, 'En los PDF que no traen índice'],
  ['left', 'nv', '⏱ Tiempo que falta', 0, 'A tu ritmo de lectura'],
  ['cmdk', 'nv', '🔎 Buscar una orden (Ctrl+K)', 0, 'Dentro del visor'],
  ['cite', 'sl', '❝ Copiar con su cita', 1, 'Botón ❝ de la barra de la selección (tecla Q): «texto» (autor, año, página), o citado en otro'],
  ['web', 'sl', '📖 Definición, traducir y Google Académico', 0, '⋯ de la barra de la selección'],
  ['acr', 'sl', '🔤 Siglas', 0, 'Qué significa una sigla seleccionada'],
  ['refadd', 'sl', '➕ Añadir a GPaper desde una cita', 0, 'En la vista previa de una referencia'],
  ['p2', 'tl', '⧉ Ver el PDF 2 al lado', 0, 'Si el paper tiene más de un PDF'],
  ['diff', 'tl', '≠ Diferencias entre PDF 1 y PDF 2', 0, ''],
  ['ocr', 'tl', '🔠 Reconocer el texto (OCR)', 0, 'PDF escaneados'],
  ['anki', 'tl', '🃏 Exportar a Anki', 0, 'En Anotaciones'],
  ['md', 'tl', '⬇ Resumen de subrayados (.md)', 0, '⋯ del visor']
];
const VF_BY = Object.fromEntries(VF.map(f => [f[0], f]));
function vfNorm(s) {   // persistencia: lo que llega del JSON
  s.vwMode = s.vwMode === 'simple' || s.vwMode === 'full' ? s.vwMode : '';
  const o = s.vwFeat && typeof s.vwFeat === 'object' ? s.vwFeat : {}, out = {s: {}, f: {}};
  for (const k of ['s', 'f']) for (const [id, v] of Object.entries(o[k] || {})) if (VF_BY[id] && typeof v === 'boolean') out[k][id] = v;
  s.vwFeat = out;
}

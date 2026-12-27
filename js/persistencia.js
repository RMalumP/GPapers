'use strict';
/* ===== Persistencia =====
   Chrome/Edge: File System Access API (elige un archivo una vez y se guarda/autoguarda sobre él).
   Otros navegadores: abrir con selector y guardar como descarga. */
const FSA = 'showSaveFilePicker' in window;
let handle = null;   // archivo elegido por el usuario
const JSON_T = [{description: 'Datos de papers (JSON)', accept: {'application/json': ['.json']}}];
let IDB_CONN = null;   // una sola conexión a IndexedDB para toda la sesión (abrirla en cada lectura cuesta, sobre todo en el móvil)
const idbOpen = () => IDB_CONN ??= new Promise((res, rej) => {
  const r = indexedDB.open('gestor-papers', 1); r.onupgradeneeded = () => r.result.createObjectStore('k');
  r.onerror = () => { IDB_CONN = null; rej(r.error); };
  r.onsuccess = () => { const c = r.result; c.onversionchange = c.onclose = () => { c.close(); IDB_CONN = null; }; res(c); }; });
const idb = (mode, fn, again) => idbOpen().then(c => new Promise((res, rej) => {   // IndexedDB: recuerda el último archivo entre sesiones
  // si la conexión se cerró (Android la cierra a veces al dejar la app en segundo plano), se abre otra y se repite enseguida.
  // Antes fallaba esa lectura: la copia del PDF parecía no estar y se volvía a descargar de Google Drive.
  const retry = e => { IDB_CONN = null; if (again) rej(e); else res(idb(mode, fn, true)); };
  let t; try { t = c.transaction('k', mode); } catch (e) { return retry(e); }
  let q; try { q = fn(t.objectStore('k')); } catch (e) { try { t.abort(); } catch (e2) {} return mode === 'readonly' ? retry(e) : rej(e); }
  t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
  t.onabort = () => mode === 'readonly' && (!t.error || t.error.name === 'InvalidStateError' || t.error.name === 'UnknownError') ? retry(t.error) : rej(t.error); }));
/* ---- Copia de trabajo con las imágenes aparte ----
   Las imágenes incrustadas (data:) no van dentro del JSON de la copia de trabajo: cada una se guarda una sola vez en «imgd:<huella>»
   y el JSON lleva {kind: 'data', ref: huella} (marcado con img: 1). Así guardar la sesión tras cada cambio no reescribe todas las imágenes. */
const IMG_H = new Map(), IMG_SAVED = new Set();   // imagen → huella (se calcula una vez) · huellas ya escritas en esta sesión
const imgHash = d => { let h = IMG_H.get(d); if (!h) { h = syHash(d); IMG_H.set(d, h); } return h; };
function projWire(d, snap) {   // JSON compacto de la copia de trabajo y las imágenes que aún no se han escrito; snap: una copia de snapDb() que ya coincide con d
  if (snap && d === db) { const json = snapStr(snap), add = new Map();
    for (const m of json.matchAll(/"ref":"([0-9a-f]+)"/g)) { const h = m[1]; if (!IMG_SAVED.has(h) && IMG_POOL.has(h)) add.set(h, IMG_POOL.get(h)); }
    return [json, add]; }
  const add = new Map(), json = JSON.stringify(d, (k, v) => {
    if (k === 'history') return undefined;
    if (k === 'image' && v && v.kind === 'data' && typeof v.data === 'string') { const h = imgHash(v.data); if (!IMG_SAVED.has(h)) add.set(h, v.data); return {kind: 'data', ref: h}; }
    return v; });
  return [json, add];
}
const projPut = (st, key, rec, add) => { add.forEach((v, h) => st.put(v, 'imgd:' + h)); return st.put({...rec, img: 1}, key); };
const projSaved = add => add.forEach((v, h) => IMG_SAVED.add(h));
async function projData(rec) {   // lee una copia de trabajo (con o sin imágenes aparte) y devuelve el objeto, con sus imágenes
  if (!rec || rec.v !== 1 || typeof rec.json !== 'string') return null;
  if (!rec.img) return JSON.parse(rec.json);
  const refs = [...new Set([...rec.json.matchAll(/"ref":"([0-9a-f]+)"/g)].map(m => m[1]))], imgs = new Map();
  if (refs.length) await idb('readonly', st => { refs.forEach(h => { const q = st.get('imgd:' + h); q.onsuccess = () => { if (typeof q.result === 'string') { imgs.set(h, q.result); IMG_H.set(q.result, h); IMG_SAVED.add(h); } }; }); return null; });
  return JSON.parse(rec.json, (k, v) => k === 'image' && v && v.kind === 'data' && typeof v.ref === 'string' ? (imgs.has(v.ref) ? {kind: 'data', data: imgs.get(v.ref)} : null) : v);
}
async function imgGc() {   // borra las imágenes que ya no usa ninguna copia de trabajo ni de seguridad
  const keys = await idb('readonly', st => st.getAllKeys()).catch(() => []), used = new Set();
  const projs = keys.filter(k => typeof k === 'string' && (k.startsWith('proj:') || k.startsWith('bkd:'))), imgs = keys.filter(k => typeof k === 'string' && k.startsWith('imgd:'));
  if (!imgs.length) return;
  for (const k of projs) { const r = await idb('readonly', st => st.get(k)).catch(() => null); if (r && typeof r.json === 'string') for (const m of r.json.matchAll(/"ref":"([0-9a-f]+)"/g)) used.add(m[1]); }
  syPapersOf(db).forEach(p => { if (p.image?.kind === 'data' && p.image.data) used.add(imgHash(p.image.data)); });   // y las del proyecto abierto, aunque aún no se hayan guardado
  const gone = imgs.filter(k => !used.has(k.slice(5))); if (!gone.length) return;
  gone.forEach(k => IMG_SAVED.delete(k.slice(5)));
  await idb('readwrite', st => { gone.forEach(k => st.delete(k)); return null; }).catch(() => {});
}
/* Lo que este navegador guarda de los PDF y de las imágenes enlazadas (copia del PDF «pdfb:», enlace al archivo «pdf:», portada «pdft:», enlace de la imagen «img:»
   y las marcas de subida a Drive «pdfUp:» y «pdfVis:», el texto reconocido «pdfocr:», las bibliografías «lcbib:», las capturas «shotb:» y lo de proyectos compartidos) solo se borraba al quitar el PDF en la ficha. Un paper que caduca en la papelera, un PDF quitado de la bandeja
   o un proyecto borrado dejaban ahí su copia (hasta 100 MB cada una) para siempre. Aquí se borra lo que ya no usa ningún proyecto ni ninguna copia de seguridad.
   Ante cualquier duda (una copia que no se puede leer) no se borra nada. */
async function pdfGc() {
  try {
    const keys = (await idb('readonly', st => st.getAllKeys())).filter(k => typeof k === 'string');
    const mine = keys.filter(k => /^(pdf|pdfb|pdft|pdftx|pdfocr|lcbib|img|shotb|shCache|shHist|pdfUp|pdfVis):/.test(k)); if (!mine.length) return 0;
    const used = new Set(), pids = new Set(), shots = new Set(), byPj = new Map();
    const take = (d, pj) => { if (!d || typeof d !== 'object') throw Error('copia ilegible'); const S = byPj.get(pj) || byPj.set(pj, new Set()).get(pj);
      pdfSlots(d, true).forEach(({key, pf}) => { for (const k of pf.from ? [key, pf.from] : [key]) { used.add(k); S.add(k); } }); syPapersOf(d).forEach(p => { pids.add(String(p.id)); for (const s of [p.shot, ...(Array.isArray(p.shots) ? p.shots : [])]) if (s?.key) shots.add(s.key); }); };
    for (const k of keys.filter(k => /^(proj:|bkd:)/.test(k))) {
      const r = await idb('readonly', st => st.get(k)), pj = k.split(':')[1] || '';
      if (r != null) take(JSON.parse(r.json), pj);
    }
    take(db, PJ.cur); if (D && D.id) pids.add(String(D.id)), PDF_N.forEach(n => used.add(pdfKey(D.id, n)));   // el proyecto abierto, aunque aún no se haya guardado, y la ficha abierta
    const pjs = new Set(PJ.list.map(p => p.id));
    const gone = mine.filter(k => { const i = k.indexOf(':'), pre = k.slice(0, i), rest = k.slice(i + 1);
      if (pre === 'img') return !pids.has(rest);
      if (pre === 'lcbib') return !pids.has(rest.replace(/~[23]$/, ''));   // la bibliografía leída sirve para las relaciones aunque ya no esté el PDF
      if (pre === 'shotb') return !shots.has(rest.split('.')[0]);
      if (pre === 'shCache' || pre === 'shHist') return !pjs.has(rest);
      if (pre === 'pdfUp' || pre === 'pdfVis') { const j = rest.indexOf(':'), pj = rest.slice(0, j); return !pjs.has(pj) || byPj.has(pj) && !byPj.get(pj).has(rest.slice(j + 1)); }
      return !used.has(rest); });
    if (gone.length) { await idb('readwrite', st => { gone.forEach(k => st.delete(k)); return null; }); keptMark(gone.filter(k => k.startsWith('pdfb:')).map(k => k.slice(5)), false); }
    return gone.length;
  } catch (e) { return 0; }
}
const gcDue = () => { try { return Date.now() - (+localStorage.getItem('gp-gc') || 0) > 864e5; } catch (e) { return true; } };
async function gcDaily() {   // una vez al día (antes, la limpieza de imágenes releía todas las copias en cada arranque)
  if (!gcDue() || TAB.passive) return; try { localStorage.setItem('gp-gc', String(Date.now())); } catch (e) {}
  await imgGc(); await pdfGc();
}
const rememberHandle = () => idb('readwrite', st => st.put(handle, 'h:' + PJ.cur)).catch(() => {});   // el archivo de cada proyecto
/* Ajustes sencillos de settings (y de settings.export) al leer un archivo: 'b' sí/no (de serie no), 't' sí/no (de serie sí),
   o la lista de valores permitidos (de serie, el primero). Los que necesitan más (listas, plantillas, tipos y estilos propios) van aparte, en validate. */
const SET_SPEC = [['uiMode', ['full', 'simple']], ['showProgress', 'b'], ['retrMes', 'b'], ['webBtn', 'b'], ['citeTop', 'b'], ['docBtns', ['top', 'side', 'both', 'none']],
  ['showWebs', 'b'], ['hideInstall', 'b'], ['hideInfo', 'b'], ['showRev', 'b'], ['showStats', 'b'], ['rlLog', 'b'], ['citeOnlyMain', 'b'], ['aliasInMore', 'b'], ['pdfDrive', 'b'], ['pdfVis', 'b'],
  ['showInbox', 't'], ['ocrIn', 't'], ['citePg', 't'], ['pdfTab', ['tab', 'app']], ['annAuto', 'b'], ['annFmt', ['txt', 'md', 'cite']], ['bibDrive', 'b'], ['relPdf', ['ask', 'auto', 'off']], ['relBibDrive', 'b'],
  ['inboxPos', ['bottom', 'top']], ['rpPrev', ['top', 'bottom', 'off']], ['inboxBtn', 'b'], ['fmtOpen', 'b'], ['ntagsInTags', 'b'], ['sbSwHide', 'b'], ['stickyBar', 't'], ['sbTreePos', ['top', 'bottom']], ['view', ['cards', 'grid', 'table', 'list']], ['trashDays', TRASH_OPT]];
const EX_SPEC = [['exTags', 'b'], ['exAbs', 'b'], ['exNts', 'b'], ['lang', ['es', 'en']], ['dateFmt', ['long', 'dmy', 'iso']], ['abbrList', 't'], ['numFmt', ['auto', 'dot', 'br', 'par']],
  ...STY_OPT.map(x => [x.k, typeof x.t === 'string' ? x.t : Object.keys(x.t)])];   // y los detalles de cada estilo (js/citas.js)
function setFix(o, spec) { for (const [k, t] of spec) o[k] = t === 'b' ? !!o[k] : t === 't' ? o[k] !== false : t.includes(o[k]) ? o[k] : t[0]; }
function validate(d) {
  if (!d || typeof d !== 'object' || !['papers', 'tags', 'sections'].every(k => Array.isArray(d[k])))
    throw Error('faltan las listas "papers", "tags" o "sections"');
  const pIds = p => { if (!p || typeof p !== 'object') return; p.id = idFix(p.id); for (const k of ['tagIds', 'sectionIds', 'bibIds', 'related', 'refTo']) if (p[k] != null) p[k] = idsFix(p[k]);
    if (Array.isArray(p.notes)) p.notes.forEach(n => { if (n && typeof n === 'object') { n.id = idFix(n.id); n.sectionId = idFix(n.sectionId);
      if (n.also != null) { n.also = Array.isArray(n.also) ? idsFix(n.also) : []; if (!n.also.length) delete n.also; }   // v40.61: también en las secciones de arriba
      if (n.tags != null) { const seen = new Set(); n.tags = (Array.isArray(n.tags) ? n.tags : []).filter(t => typeof t === 'string').map(t => t.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())); if (!n.tags.length) delete n.tags; } } }); };   // y sus etiquetas
  d.papers.forEach(pIds); if (Array.isArray(d.trash)) d.trash.forEach(t => t && pIds(t.paper));   // ids y referencias: solo caracteres seguros (ver idFix)
  [...d.tags, ...d.sections].forEach(x => { if (!x || typeof x !== 'object') return; x.id = idFix(x.id); if (x.tagIds != null) x.tagIds = idsFix(x.tagIds); if (x.color != null && !HEX_RX.test(x.color)) x.color = '#888888'; });
  d.papers.forEach((p, i) => { if (!p.id || typeof p.title !== 'string' || !Array.isArray(p.authors)) throw Error(`el paper n.º ${i + 1} no tiene id, título o autores válidos`);
    p.tagIds ??= []; p.notes ??= []; p.cites ??= {}; p.notes.forEach(n => { n.id ??= uid(); n.content ??= ''; }); p.created ??= ''; p.sortKey ??= ''; p.related = Array.isArray(p.related) ? p.related : []; p.history = [];   // el historial es solo de la sesión: no se lee del JSON
    p.reading = Object.hasOwn(READ, p.reading) ? p.reading : 'por_leer'; p.rating = Number.isInteger(p.rating) && p.rating >= 0 && p.rating <= 5 ? p.rating : 0; p.sectionIds ??= [...new Set(p.notes.map(n => n.sectionId).filter(Boolean))]; NEWF(p); if (typeof absUne === 'function') absUne(p); });
  const byId = new Map(d.papers.map(p => [p.id, p]));   // relaciones: sin ids rotos ni repetidos y siempre simétricas
  d.papers.forEach(p => { p.related = [...new Set(p.related)].filter(i => i !== p.id && byId.has(i)); p.refTo = [...new Set(Array.isArray(p.refTo) ? p.refTo : [])].filter(i => i !== p.id && byId.has(i)); });
  d.inbox = inboxClean(d.inbox);
  const tDays = Math.max(trashDays(d.settings), trashDays());   // el plazo más largo de los dos: un archivo guardado con los días de antes no vacía la papelera de más
  d.trash = (Array.isArray(d.trash) ? d.trash : []).filter(t => t && t.at && t.paper && t.paper.id && typeof t.paper.title === 'string' && Array.isArray(t.paper.authors) && trashLeft(t, tDays) > 0);   // la papelera caduca a los días elegidos
  d.papers.forEach(p => p.related.forEach(i => { const q = byId.get(i); if (!q.related.includes(p.id)) q.related.push(p.id); }));
  d.papers.forEach(p => { if (p.relMeta) { for (const k of Object.keys(p.relMeta)) if (!(k[0] === 'r' ? p.related : p.refTo).includes(k.slice(2))) delete p.relMeta[k]; if (!Object.keys(p.relMeta).length) delete p.relMeta; }   // v0.41: sin datos de relaciones que no existen
    if (p.relNo) { p.relNo = p.relNo.filter(k => byId.has(k.slice(2))); if (!p.relNo.length) delete p.relNo; } });
  [...d.tags, ...d.sections].forEach((x, i) => { if (!x.id || typeof x.name !== 'string') throw Error(`etiqueta/sección n.º ${i + 1} sin id o nombre`); });
  d.sections.forEach(s => { s.tagIds ??= []; if (s.parentId != null) s.parentId = typeof s.parentId === 'string' ? idFix(s.parentId) : ''; });  // compatibilidad con archivos antiguos
  d.sections.forEach(s => { if (s.hide != null && !['chips', 'side', 'all'].includes(s.hide)) delete s.hide; });   // v40.60: secciones ocultas
  secFix(d.sections);   // v40.59: subsecciones sin madre, en bucle o a más de 5 niveles
  { const seen = new Set(); d.bibSecs = (Array.isArray(d.bibSecs) ? d.bibSecs : []).filter(x => x && typeof x === 'object' && typeof x.name === 'string').map(x => ({id: idFix(x.id) || uid(), name: x.name})).filter(x => !seen.has(x.id) && seen.add(x.id));   // secciones de bibliografía
    const ok = new Set(d.bibSecs.map(x => x.id)), fix = p => { if (!p || typeof p !== 'object') return; const L = Array.isArray(p.bibIds) ? [...new Set(p.bibIds)].filter(i => ok.has(i)).slice(0, 1) : []; if (L.length) p.bibIds = L; else delete p.bibIds; };
    d.papers.forEach(fix); d.trash.forEach(t => fix(t.paper)); if (!d.bibSecs.length) delete d.bibSecs;
    d.bibRules = (Array.isArray(d.bibRules) ? d.bibRules : []).filter(r => r && ['y', 't'].includes(r.k) && typeof r.v === 'string' && r.v && ok.has(r.sec)).map(r => ({id: idFix(r.id) || uid(), k: r.k, v: r.v, sec: r.sec})); if (!d.bibRules.length) delete d.bibRules; }   // reglas automáticas (tipo o etiqueta → sección)
  d.orders = (Array.isArray(d.orders) ? d.orders : []).filter(o => o && typeof o.id === 'string' && o.id && typeof o.name === 'string' && ['tags', 'sections'].includes(o.of))
    .map(o => ({id: idFix(o.id), name: o.name, of: o.of, fmt: Object.hasOwn(ORD_FMT, o.fmt) ? o.fmt : 'num'}));   // clasificaciones para ordenar
  const manOk = m => m && typeof m === 'object' && !Array.isArray(m) ? Object.fromEntries(Object.entries(m).filter(([k, v]) => k && Array.isArray(v)).map(([k, v]) => [k === '_' || k === '*' ? k : idFix(k), [...new Set(v.filter(i => typeof i === 'string' && i).map(idFix))]])) : {};   // orden manual: {sección: [ids]}
  d.manual = manOk(d.manual); if (!Object.keys(d.manual).length) delete d.manual;
  d.posSaves = (Array.isArray(d.posSaves) ? d.posSaves : []).filter(x => x && typeof x.id === 'string' && x.id && typeof x.name === 'string').map(x => ({id: idFix(x.id), name: x.name, manual: manOk(x.manual)})); if (!d.posSaves.length) delete d.posSaves;
  { const L = d.readLog, o = {}, num = (v, hi) => Math.min(hi, Math.max(0, Math.round(+v) || 0));   // estadísticas de lectura, día → dispositivo → {s: segundos, p: páginas, d: papers}; los últimos 400 días
    if (L && typeof L === 'object' && !Array.isArray(L)) for (const day of Object.keys(L).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-400)) {
      const v = L[day], e = {}; if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      for (const [dv, x] of Object.entries(v)) { if (!/^[a-z0-9]{1,12}$/.test(dv) || !x || typeof x !== 'object') continue;
        const s = num(x.s, 86400), pg = num(x.p, 5000), ids = Array.isArray(x.d) ? [...new Set(x.d.filter(i => typeof i === 'string' && i && i.length <= 64 || Number.isFinite(i)).map(String))].slice(0, 50) : [];
        if (s || pg) e[dv] = {s, p: pg, ...(ids.length ? {d: ids} : {})}; }
      if (Object.keys(e).length) o[day] = e; }
    if (Object.keys(o).length) d.readLog = o; else delete d.readLog; }
  [...d.tags, ...d.sections].forEach(x => { if (x.rk == null) return; x.rk = x.rk && typeof x.rk === 'object' && !Array.isArray(x.rk) ? Object.fromEntries(Object.entries(x.rk).filter(([, v]) => typeof v === 'string' && v).map(([k, v]) => [idFix(k), v])) : {}; if (!Object.keys(x.rk).length) delete x.rk; });
  const sIn = d.settings && typeof d.settings === 'object' ? d.settings : {};
  d.settings = {...defSettings(), ...sIn, shortcuts: {...SC_DEF}};
  if (['Papers', 'GPapers'].includes(d.settings.appName)) d.settings.appName = 'GPaper';   // v0.66: los nombres de serie anteriores
  d.settings.export = {...defSettings().export, ...(sIn.export && typeof sIn.export === 'object' ? sIn.export : {})};
  setFix(d.settings.export, EX_SPEC);
  if (typeof sIn.rlLog !== 'boolean') d.settings.rlLog = !!sIn.showStats;   // v0.40.92: guardar lo que se lee va aparte del botón; antes iban juntos
  setFix(d.settings, SET_SPEC); vfNorm(d.settings);
  d.settings.dgOrder = Array.isArray(d.settings.dgOrder) ? d.settings.dgOrder.filter(x => typeof x === 'string').slice(0, 10) : [];
  if (typeof d.settings.mainStyle !== 'string') d.settings.mainStyle = 'apa';
  d.settings.citeFmt = CITE_FMTS.some(f => f[0] === d.settings.citeFmt) ? d.settings.citeFmt : 'word';
  { const o = sIn.annLbl, ok = o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([c, v]) => /^#[0-9a-f]{6}$/.test(c) && typeof v === 'string' && v.trim()).slice(0, 10).map(([c, v]) => [c, v.replace(/\s+/g, ' ').trim().slice(0, 40)]) : [];   // significado de los colores
    delete d.settings.annLbl; if (ok.length) d.settings.annLbl = Object.fromEntries(ok); }
  { const c = sIn.tblCols, ok = a => Array.isArray(a) ? [...new Set(a.filter(k => typeof k === 'string' && /^[a-z]+$/.test(k)))] : [];   // columnas de la tabla: orden y ocultas
    delete d.settings.tblCols; if (c && typeof c === 'object') { const o = ok(c.order), h = ok(c.hidden); if (o.length || h.length) d.settings.tblCols = {...(o.length ? {order: o} : {}), ...(h.length ? {hidden: h} : {})}; } }
  { const c = sIn.lstCols, ok = a => Array.isArray(a) ? [...new Set(a.filter(k => typeof k === 'string' && /^[a-z]+$/.test(k)))] : [];   // v40.65: columnas de la vista Lista (sin ocultas también vale)
    delete d.settings.lstCols; if (c && typeof c === 'object' && Array.isArray(c.hidden)) { const o = ok(c.order); d.settings.lstCols = {...(o.length ? {order: o} : {}), hidden: ok(c.hidden)}; } }
  if (d.settings.jsonPretty !== true) delete d.settings.jsonPretty;   // JSON con sangría (opcional)
  if (!Array.isArray(d.settings.templates)) d.settings.templates = defSettings().templates;
  d.settings.templates = d.settings.templates.filter(t => t && typeof t.name === 'string' && typeof t.text === 'string').map(t => ({id: idFix(t.id) || uid(), name: t.name, text: t.text}));
  if (sIn.tplAbs !== 1) { if (!d.settings.templates.some(t => t.id === 't_abs')) d.settings.templates.push(TPL_ABS()); }   // v40.59: la plantilla nueva llega una vez a quien ya tenía las suyas (si la borra, no vuelve)
  d.settings.tplAbs = 1;
  d.settings.customTypes = [...new Map((Array.isArray(sIn.customTypes) ? sIn.customTypes : []).map(ctClean).filter(Boolean).map(c => [c.id, c])).values()];
  syncTypes(d.settings.customTypes); d.papers.concat(d.trash.map(t => t.paper)).forEach(p => { if (/^ct_/.test(p.type) && !CTYPES.has(p.type)) p.type = 'articulo'; });
  d.settings.customStyles = [...new Map((Array.isArray(sIn.customStyles) ? sIn.customStyles : []).map(cuClean).filter(Boolean).map(c => [c.id, c])).values()];
  syncStyles(d.settings.customStyles, d.settings.export);
  if (sIn.shortcuts && typeof sIn.shortcuts === 'object') for (const k of Object.keys(SC_DEF)) if (typeof sIn.shortcuts[k] === 'string') d.settings.shortcuts[k] = sIn.shortcuts[k];
  return d;
}
const pickFile = (acc = '.json') => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = acc;
  i.onchange = () => i.files[0] ? fileText(i.files[0]).then(text => res({path: i.files[0].name, text})) : res(null); i.click(); });
async function loadText(text, name, quiet) {   // text: el JSON, o el objeto ya leído
  try { db = validate(typeof text === 'string' ? JSON.parse(text) : text); DB_REV++; clearTimeout(tRec); tRec = 0; path = name; dirty = false; F.tags.clear(); F.exTags.clear(); F.secs.clear(); SEL.clear(); UNDO.length = 0; REDO.length = 0; lastSnap = snapDb(); fmtPinned = db.settings.fmtOpen; applySettings(); render(); sessionSoon(); return true; }
  catch (e) { if (!quiet) say('Archivo no válido (se mantienen los datos actuales): ' + e.message); return false; }
}
async function doOpen() {   // cada archivo JSON se abre como proyecto (ver Proyectos)
  try {
    if (FSA) { const [h] = await showOpenFilePicker({types: JSON_T}); await pjOpenFile(await (await h.getFile()).text(), h.name, h); }
    else { const r = await pickFile(); if (r) await pjOpenFile(r.text, r.path, null); }
  } catch (e) { if (e.name !== 'AbortError') say('No se pudo abrir el archivo: ' + e.message); }
}
async function pjReload() {   // vuelve a leer el archivo del proyecto (Chrome pide confirmar el acceso en cada sesión)
  ctxClose(); if (!handle) return;
  try { if (await handle.requestPermission({mode: 'readwrite'}) !== 'granted') return say('Sin permiso para acceder al archivo.');
    await pjOpenFile(await (await handle.getFile()).text(), handle.name, handle);
  } catch (e) { say('No se pudo leer el archivo: ' + e.message); }
}
async function writeTo(h, text) { const w = await h.createWritable(); await w.write(text); await w.close(); }   // el archivo solo cambia al cerrar: escritura segura
function dlUrl(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }
function download(data, name, type) { const u = URL.createObjectURL(new Blob([data], {type})); dlUrl(u, name); setTimeout(() => URL.revokeObjectURL(u), 60000); }   // data: texto, bytes o un Blob
const fileName = (s, max, alt) => s.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, max).trim() || alt;   // un título como nombre de archivo, sin lo que no vale en Windows
/* CSV para hojas de cálculo: con BOM (tildes en Excel) y «;» donde el decimal es la coma. Lo que Excel tomaría por una fórmula lleva un apóstrofo delante. */
const csvText = (rows, sep = (1.5).toLocaleString().includes(',') ? ';' : ',') => '\ufeff' + rows.map(r => r.map(v => { let s = String(v ?? '').replace(/\r\n?/g, '\n'); if (/^[=+\-@\t]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s; return /[";,\n\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(sep)).join('\r\n') + '\r\n';
/* ¿Ha cambiado el archivo fuera de GPaper (otro ordenador con OneDrive o Dropbox, otro programa)? De cada proyecto se recuerda cómo quedó su archivo al leerlo o escribirlo
   (fecha, tamaño y huella del texto). Si al guardar ya no es el mismo, no se pisa: se pregunta. Una fecha nueva con el mismo texto (lo hacen los programas de copia) no cuenta. */
const fmK = () => 'gp-fm-' + PJ.cur, fmGet = () => { try { return JSON.parse(localStorage.getItem(fmK())) || null; } catch (e) { return null; } };
async function fmSet(h, text) { try { if (!h?.getFile) return; const pj = PJ.cur, f = await h.getFile(); if (pj === PJ.cur) localStorage.setItem(fmK(), JSON.stringify({n: h.name, t: f.lastModified, s: f.size, h: syHash(text)})); } catch (e) {} }
async function fmOut(h) {   // el texto del archivo si lo ha cambiado otro; null si sigue como se dejó (o no se sabe)
  const o = fmGet(); if (!o || !h?.getFile || o.n !== h.name) return null; let f; try { f = await h.getFile(); } catch (e) { return null; }
  if (f.lastModified === o.t && f.size === o.s) return null; const t = await f.text().catch(() => null); return t == null || !t.trim() || syHash(t) === o.h ? null : t;
}
let FM_ASK = false;   // ya se ha avisado: el autoguardado espera
async function fmMerge() {   // junta el archivo con lo de aquí, sin perder nada de ninguno, y lo guarda
  try { const t = await (await handle.getFile()).text(), d = JSON.parse(t); bkTake('Antes de combinar con el archivo'); const m = JSON.parse(syNormS(syMerge(JSON.parse(syNormS(structuredClone(db))), JSON.parse(syNormS(d)), null)));
    syApply(m); await fmSet(handle, t); FM_ASK = false; await save(false); toast('Combinado con lo que había en el archivo.', [{t: 'Deshacer', fn: undo}], 6000); }
  catch (e) { say('No se pudo combinar con el archivo: ' + e.message); }
}
function fmForce() { FM_ASK = false; try { localStorage.removeItem(fmK()); } catch (e) {} return save(false); }
function fmWarn(a) { if (a && FM_ASK) return; FM_ASK = true; toast(`«${handle.name}» ha cambiado fuera de GPaper (otro ordenador u otro programa) y no se ha guardado encima. Tus cambios siguen aquí.`, [{t: 'Combinar los dos', fn: fmMerge}, {t: 'Guardar encima', fn: fmForce}], 0); }
async function save(asNew, a) {   // a: lo llama el autoguardado
  const text = dbJSON(), rev = DB_REV;
  try {
    if (FSA && handle && !asNew && handle.queryPermission && await handle.queryPermission({mode: 'readwrite'}) !== 'granted' && await handle.requestPermission({mode: 'readwrite'}) !== 'granted') handle = null;   // enlace recuperado de la sesión anterior: pide permiso o elige archivo
    if (FSA) { if (!handle || asNew) { handle = await showSaveFilePicker({suggestedName: pjFile(pjCur().name), types: JSON_T}); rememberHandle(); path = handle.name; }   // el archivo se llama como el proyecto
      else if (await fmOut(handle) != null) return fmWarn(a);
      await writeTo(handle, text); FM_ASK = false; await fmSet(handle, text); }
    else { path = pjFile(pjCur().name); download(text, path, 'application/json'); }
    if (DB_REV === rev) dirty = false;   // un cambio hecho mientras se escribía el archivo no está en él: sigue pendiente
    else if (auto && handle) { clearTimeout(timer); timer = setTimeout(saveAuto, 1000); }
    hdr(); sessionSoon();
  } catch (e) { if (e.name !== 'AbortError') say('Error al guardar: ' + e.message); }
}
/* El autoguardado sale de un temporizador, y Chrome solo deja pedir permiso para el archivo tras un clic: si lo ha retirado, no se pide aquí (daba error con cada
   cambio); se avisa una vez, con un botón que lo pide, y los cambios siguen en la copia de trabajo. */
let AUTO_WARN = false;
async function saveAuto() {
  if (!handle) return;
  if (handle.queryPermission && await handle.queryPermission({mode: 'readwrite'}).catch(() => 'denied') !== 'granted') {
    if (!AUTO_WARN) { AUTO_WARN = true; toast(`El autoguardado está en pausa: el navegador ha retirado el permiso para escribir en «${handle.name}».`, [{t: 'Dar permiso', fn: () => { AUTO_WARN = false; save(false); }}], 0); }
    return;
  }
  AUTO_WARN = false; return save(false, true);
}
async function setAuto(c) {
  if (syOn()) {   // con Google Drive conectado la casilla manda sobre los dos: Drive y, si hay archivo con permiso, también el archivo
    if (c.checked && handle) { try { auto = await handle.requestPermission({mode: 'readwrite'}) === 'granted'; } catch (e) { auto = false; } } else auto = false;
    return syAutoSet(c.checked);
  }
  auto = c.checked;
  if (auto && !handle) { await save(true); if (!handle) c.checked = auto = false; }   // la primera vez pide dónde guardar
  else if (auto) markDirty();
}
const UNDO = [], REDO = [], MAXU = 50;
/* Copias del proyecto por papers (para deshacer y para la copia de trabajo)
   snapDb() devuelve {head, parts}: head es el proyecto sin los papers y parts, el JSON de cada paper; sin el historial del día y con las imágenes
   incrustadas como {kind: 'data', ref: huella} (cada imagen, una sola vez en IMG_POOL). Un paper que no cambió desde la copia anterior reutiliza
   la MISMA cadena, así las 50 copias de deshacer comparten la memoria de todo lo que no cambió (antes eran 50 copias enteras).
   snapStr(copia) da el JSON entero, que es justo el formato de la copia de trabajo (projData lo lee igual). */
const IMG_POOL = new Map();   // huella → imagen (data:)
const snapRep = (k, v) => { if (k === 'history') return undefined; if (k === 'image' && v && v.kind === 'data' && typeof v.data === 'string') { const h = imgHash(v.data); IMG_POOL.set(h, v.data); return {kind: 'data', ref: h}; } return v; };
let SNAP_P = new Map();   // id → cadena del paper en la última copia
const SNAP_MARK = '"papers":"\\u0002P"';
function snapDb() {
  const P = new Map(), parts = db.papers.map(p => { let s = JSON.stringify(p, snapRep); const o = SNAP_P.get(p.id); if (o === s) s = o; P.set(p.id, s); return s; });
  SNAP_P = P; return {head: JSON.stringify({...db, papers: '\u0002P'}, snapRep), parts};
}
const snapEq = (a, b) => a === b || !!a && !!b && typeof a === 'object' && typeof b === 'object' && a.head === b.head && a.parts.length === b.parts.length && a.parts.every((s, i) => s === b.parts[i]);
const snapStr = s => typeof s === 'string' ? s : s.head.replace(SNAP_MARK, () => '"papers":[' + s.parts.join(',') + ']');
function unsnap(s) {   // copia → proyecto, con sus imágenes (y el historial del día de cada paper, que no va en las copias)
  const hist = new Map(db.papers.map(p => [p.id, p.history]));
  const d = JSON.parse(snapStr(s), (k, v) => k === 'image' && v && v.kind === 'data' && typeof v.ref === 'string' ? (IMG_POOL.has(v.ref) ? {kind: 'data', data: IMG_POOL.get(v.ref)} : null) : v);
  d.papers.forEach(p => { p.history = p.history || hist.get(p.id) || []; });
  return d;
}
let lastSnap = null, lastRecAt = 0;
function record() {   // antes de cada cambio guarda el estado anterior; los cambios seguidos (<1,5 s) forman un solo paso
  const cur = snapDb();
  if (lastSnap === null || snapEq(cur, lastSnap)) { lastSnap = cur; return; }
  if (!(Date.now() - lastRecAt < 1500 && UNDO.length)) { UNDO.push(lastSnap); if (UNDO.length > MAXU) UNDO.shift(); }
  lastRecAt = Date.now(); REDO.length = 0; lastSnap = cur;
}
function touch() { DB_REV++; SNAP_SES = null; CITED = null; if (TAB.passive) return; hdr(); sessionSoon(); clearTimeout(timer); if (auto && handle) timer = setTimeout(saveAuto, 1000); if (!SY.applying && syAuto()) sySoon(); }   // con Google Drive conectado, el cambio se sube a los 3 s
let TYPING = false;   // dentro de un data-oninput (se está escribiendo): la copia para deshacer se hace al parar, no en cada tecla (ver markDirty)
/* Mientras se escribe en un campo (TYPING), la copia para deshacer no se hace en cada tecla (recorre toda la biblioteca: 20 ms con 2000 papers, 86 ms con 5000):
   se hace 0,4 s después de la última. Lo demás (aviso de cambios, copia de trabajo, Drive) sigue igual. Deshacer, o cualquier otro cambio, la hace antes de seguir. */
let tRec = 0, tFold = 0, DB_REV = 0;   // DB_REV: sube con cada cambio (save() sabe así si hubo cambios mientras escribía el archivo)
function recFlush() { if (!tRec) return; clearTimeout(tRec); tRec = 0; record(); SNAP_SES = lastSnap; }
function foldSnap() {   // un cambio que no crea paso de deshacer (opciones de exportar, la vista…): pasa a ser el punto de partida
  recFlush(); clearTimeout(tFold); tFold = 0;
  if (TYPING) tFold = setTimeout(() => { tFold = 0; if (!tRec) lastSnap = snapDb(); }, 400); else lastSnap = snapDb();
}
/* Fuera de los campos de texto, la copia también se hace un momento después: recorrer la biblioteca (~100 ms con 2000 papers en un móvil medio)
   justo tras el clic retrasaba que se viera el cambio. Se hace cuando el navegador está libre, como mucho a los 250 ms (antes de la copia de trabajo,
   que sale a los 0,7 s y la reutiliza). Deshacer, rehacer o cualquier otro paso que la necesite la hacen antes (recFlush). */
const recLater = f => typeof requestIdleCallback === 'function' ? requestIdleCallback(f, {timeout: 250}) : setTimeout(f, 60);
function markDirty() {
  if (TYPING) { dirty = true; touch(); clearTimeout(tRec); tRec = setTimeout(recFlush, 400); return; }
  clearTimeout(tRec); dirty = true; touch(); const t = tRec = setTimeout(() => {}, 0); recLater(() => { if (tRec === t) recFlush(); });   // tRec: marca de copia pendiente (un temporizador vacío, para que clearTimeout no toque otro)
}
let SNAP_SES = null;   // copia ya hecha que coincide con el proyecto (la invalida cualquier touch() que no venga de markDirty)
function undo() { recFlush(); if (UNDO.length) { REDO.push(snapDb()); restore(UNDO.pop()); } }
function redo() { recFlush(); if (REDO.length) { UNDO.push(snapDb()); restore(REDO.pop()); } }
function restore(json) {
  const rl = db.readLog; db = unsnap(json); if (rl) db.readLog = rl; else delete db.readLog; lastSnap = json; lastRecAt = 0; syncTypes(db.settings.customTypes); syncStyles(db.settings.customStyles, db.settings.export);   // deshacer no borra lo leído (estadísticas)
  for (const id of [...SEL]) if (!db.papers.some(p => p.id === id)) SEL.delete(id);
  dirty = true; applySettings(); render(); dRebase(); if ($('#cfg').open) drawCfg(); touch();
}
window.onbeforeunload = e => dirty ? (e.preventDefault(), '') : undefined;

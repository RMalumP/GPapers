/* GPaper para el navegador: proceso de fondo. Lleva el acceso a Google, guarda en Drive, baja los PDF y enciende el icono. */
if (typeof importScripts === 'function' && typeof GP === 'undefined') importScripts('comun.js', 'captura.js');   // Chrome (service worker); en Firefox, comun.js va antes en el manifiesto

/* ---- Icono: «+» verde si la página tiene un paper, «PDF» si es un PDF ---- */
B.runtime.onMessage.addListener((m, s, responder) => {
  if (m?.tipo === 'aviso' && s.tab) { aviso(m, s.tab.id); return; }
  const f = ORDENES[m?.tipo]; if (!f) return;
  Promise.resolve().then(() => f(m, s)).then(r => responder({ok: true, r}), e => responder({ok: false, error: e?.message || String(e), estado: e?.estado}));
  return true;   // la respuesta llega después
});

const ICONO_TIPO = {'article-journal': ['ART', 'artículo'], article: ['ART', 'artículo'], 'paper-conference': ['CONG', 'artículo de congreso'], book: ['LIB', 'libro'], chapter: ['CAP', 'capítulo'], thesis: ['TES', 'trabajo de tesis'], report: ['INF', 'informe'], dataset: ['DAT', 'conjunto de datos'], 'article-newspaper': ['PREN', 'artículo de prensa'], 'post-weblog': ['BLOG', 'artículo de blog'], patent: ['PAT', 'patente'], manuscript: ['PRE', 'preprint']};
async function aviso(m, tabId) {   // el icono: «+» paper, «PDF», «.bib», número de DOI, o «✓» azul si ya está en tu biblioteca
  const ya = (m.paper || m.doi) && await enIndice(m.doi, m.titulo);
  const cl = ICONO_TIPO[m.clase] || ['+', 'paper'];   // v1.3: el icono dice qué es, como el botón de Zotero
  const t = ya ? '✓' : m.fichero ? '.' + m.fichero : m.paper ? cl[0] : m.pdf ? 'PDF' : m.otros > 1 ? String(Math.min(m.otros, 99)) : '';
  B.action.setBadgeText({tabId, text: t}).catch(() => {});
  if (t) B.action.setBadgeBackgroundColor({tabId, color: ya ? '#1c7ed6' : m.fichero ? '#7048e8' : m.paper ? '#2f9e44' : m.pdf ? '#c92a2a' : '#868e96'}).catch(() => {});
  B.action.setTitle({tabId, title: ya ? 'Ya está en tu biblioteca de GPaper' : m.fichero ? 'Importar este archivo a GPaper' : m.paper ? `Guardar este ${cl[1]} en GPaper` : m.pdf ? 'Guardar este PDF en GPaper' : m.otros ? `GPaper: ${m.otros} DOI en esta página` : 'GPaper'}).catch(() => {});
}
/* ---- Índice de lo que ya tienes (DOI y títulos del proyecto elegido), para el icono. Se rehace al abrir la ventana y cada media hora ---- */
async function enIndice(doi, titulo) {
  const {indice, pj = 'main'} = await B.storage.local.get(['indice', 'pj']);
  if ((!indice || indice.pj !== pj || Date.now() - indice.at > 30 * 60000) && !enIndice.va) { enIndice.va = true; token().then(t => t && biblioteca(t, pj)).catch(() => {}).finally(() => enIndice.va = false); }
  if (!indice || indice.pj !== pj) return false;
  const d = normDoi(doi), t = normTit(titulo); return !!((d && indice.dois.includes(d)) || (t && t.length > 12 && indice.tits.includes(t)));
}
async function indiceAnade(pj, items) {
  const {indice} = await B.storage.local.get('indice'); if (!indice || indice.pj !== pj) return;
  for (const it of items) { const c = it.ref?.csl, d = normDoi(c?.DOI || it.doi), t = normTit(c?.title || it.titulo); if (d) indice.dois.push(d); if (t) indice.tits.push(t); }
  await B.storage.local.set({indice});
}

/* ---- Acceso a Google ----
   1) El acceso de la última hora, guardado en esta sesión del navegador.
   2) Si en Google Cloud se añadió la dirección de la extensión (ver LEEME), se renueva solo, sin ventanas (identity.launchWebAuthFlow).
   3) Si no, se abre una ventanita de GPaper (navegador/conectar.html): toma el acceso que ya tenga GPaper en este navegador o pide «Entrar con Google». */
const ses = B.storage.session || B.storage.local;
async function tokGuardado() { const {tok} = await ses.get('tok'); return tok && tok.exp > Date.now() + 30000 ? tok.t : null; }
async function tokPon(t, segs) { await ses.set({tok: {t, exp: Date.now() + Math.max(60, (+segs || 3600) - 60) * 1000}}); }
async function tokFlujo(interactivo) {
  if (!B.identity?.launchWebAuthFlow) return null;
  const {waf} = await B.storage.local.get('waf'); if (waf === 'no' && !interactivo) return null;   // la dirección no está dada de alta en Google Cloud
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({client_id: GP.clientId, response_type: 'token', redirect_uri: B.identity.getRedirectURL(), scope: GP.scope, include_granted_scopes: 'true', ...(interactivo ? {} : {prompt: 'none'})});
  try {
    const r = await B.identity.launchWebAuthFlow({url, interactive: !!interactivo, ...(interactivo ? {} : {abortOnLoadForNonInteractive: true, timeoutMsForNonInteractive: 8000})});
    const h = new URLSearchParams(new URL(r).hash.slice(1));
    if (h.get('access_token')) { await B.storage.local.set({waf: 'si'}); await tokPon(h.get('access_token'), h.get('expires_in')); return h.get('access_token'); }
    if (h.get('error')) await B.storage.local.set({waf: 'si'});   // la dirección vale; falta dar permiso (interaction_required)
  } catch (e) { const {waf: w} = await B.storage.local.get('waf'); if (w !== 'si') await B.storage.local.set({waf: 'no'}); }
  return null;
}
/* Con servidor de sesión: «Conectar» abre la página de Google a través del servidor (launchWebAuthFlow) y vuelve con un código de un solo uso, que se
   canjea por la llave de sesión (el permiso duradero, cifrado; se guarda en storage.local.sid). Con ella, cada acceso nuevo se pide al servidor, sin ventanas.
   storage.local.srv cambia la dirección del servidor ('' = sin servidor; lo usan las pruebas). */
// Plan B: si el servidor no responde (red o error suyo), durante 5 minutos se usa lo de antes (la ventanita conectar.html, acceso de una hora).
let srvCaidoHasta = 0;
async function srvUrl() { if (Date.now() < srvCaidoHasta) return ''; const {srv} = await B.storage.local.get('srv'); return (typeof srv === 'string' ? srv : GP.server).replace(/\/+$/, ''); }
const srvCaido = () => { srvCaidoHasta = Date.now() + 5 * 60000; };
async function srvVivo(u) {   // ¿responde? Si no, se marca caído
  const ok = await Promise.race([fetch(u + '/', {cache: 'no-store'}).then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 4000))]);
  if (!ok) srvCaido(); return ok;
}
async function srvPost(ruta, datos) {
  let r; try { r = await fetch(await srvUrl() + ruta, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(datos), cache: 'no-store'}); }
  catch (e) { srvCaido(); throw Error('El servidor de sesión no responde.'); }
  if (r.status >= 500) srvCaido();
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const e = Error(j.error === 'sesion' ? 'Hay que volver a conectar con Google.' : 'El servidor de sesión respondió con un error (' + (j.error || r.status) + ').'); e.sesion = j.error === 'sesion'; throw e; }
  return j;
}
async function tokServidor() {   // un acceso nuevo con la llave de sesión, sin ventanas
  const {sid} = await B.storage.local.get('sid'); if (!sid || !await srvUrl()) return null;
  try { const j = await srvPost('/token', {sid}); await tokPon(j.access_token, j.expires_in); return j.access_token; }
  catch (e) { if (e.sesion) await B.storage.local.remove('sid'); return null; }
}
async function entrarServidor() {   // null si no hay servidor o el navegador no puede; lanza un error si no se completó
  const srv = await srvUrl(); if (!srv || !B.identity?.launchWebAuthFlow) return null;
  const est = uid() + uid(), url = srv + '/entrar?' + new URLSearchParams({app: 'gpapers', estado: est, volver: B.identity.getRedirectURL()});
  const r = await B.identity.launchWebAuthFlow({url, interactive: true});
  const h = new URLSearchParams(new URL(r).hash.slice(1));
  if (h.get('estado') !== est) throw Error('La vuelta desde Google no corresponde a esta conexión. Prueba otra vez.');
  if (h.get('gpsync_error')) throw Error(h.get('gpsync_error') === 'access_denied' ? 'No se dio el permiso de Google.' : 'Google no completó la conexión (' + h.get('gpsync_error') + ').');
  const j = await srvPost('/canjear', {codigo: h.get('gpsync')});
  await B.storage.local.set({sid: j.sid}); await tokPon(j.access_token, j.expires_in); return j.access_token;
}
async function token() { return await tokGuardado() || await tokServidor() || await tokFlujo(false); }
async function conectar(trabajo) {   // abre la ventanita para entrar; el trabajo pendiente se hace en cuanto llegue el acceso
  if (trabajo) await ses.set({pendiente: trabajo});
  const srv = await srvUrl();
  if (srv && B.identity?.launchWebAuthFlow && await srvVivo(srv)) {   // con servidor: una vez y ya no se corta
    try { if (await entrarServidor()) { await hacerPendiente(); return {ok: true}; } }
    catch (e) { if (/did not approve|cancel|closed|cerr/i.test(e.message || '')) return {cancelado: true};   // cerraste la ventana de Google
      if (!/servidor de sesión|could not be loaded/i.test(e.message || '')) throw e; srvCaido(); }   // el servidor falló a mitad: lo de antes
  }
  const {waf} = await B.storage.local.get('waf');
  if (waf === 'si') { const t = await tokFlujo(true); if (t) { await hacerPendiente(); return {ok: true}; } }
  const {web} = await B.storage.local.get('web'), url = (web || GP.web) + 'navegador/conectar.html#extension';
  const {ventana} = await ses.get('ventana');
  if (ventana) try { await B.windows.update(ventana, {focused: true}); return {abierta: true}; } catch (e) {}
  const w = await B.windows.create({url, type: 'popup', width: 440, height: 560, focused: true});
  await ses.set({ventana: w.id});
  return {abierta: true};
}
B.windows.onRemoved.addListener(async id => { const {ventana} = await ses.get('ventana'); if (ventana === id) await ses.remove(['ventana']); });
async function hacerPendiente(tabId) {
  regSube();
  const {pendiente} = await ses.get('pendiente'); if (!pendiente) return null;
  await ses.remove('pendiente');
  const aviso = m => tabId && B.tabs.sendMessage(tabId, {tipo: 'estado', ...m}).catch(() => {});
  const marca = async (txt, titulo) => { const [t] = await B.tabs.query({active: true, lastFocusedWindow: true}).catch(() => []); const id = pendiente.items[0]?.tabId || t?.id;
    if (id) { B.action.setBadgeText({tabId: id, text: txt}).catch(() => {}); B.action.setTitle({tabId: id, title: 'GPaper: ' + titulo}).catch(() => {}); } };
  try { const r = await guardar(pendiente, m => aviso({texto: m})); aviso({hecho: true, texto: r.texto}); marca('✓', r.texto); return r; }
  catch (e) { aviso({error: true, texto: e.message}); marca('!', e.message); throw e; }
}

/* ---- Biblioteca: proyectos, secciones, etiquetas y lo que ya tienes (para avisar de duplicados) ---- */
async function proyectos(tok) {
  const [f] = await drvLs(tok, `name = '${GP.idx}'`);
  const L = f ? ((await drvJson(tok, f.id)).idx?.projects || []).filter(p => p && /^[a-z0-9]+$/.test(p.id) && typeof p.name === 'string' && !p.del) : [];
  if (!L.some(p => p.id === 'main')) L.unshift({id: 'main', name: 'Proyecto principal'});
  return L.map(p => ({id: p.id, name: p.name}));
}
async function biblioteca(tok, pj) {
  const P = pfx(pj), sn = snapName(pj), files = await drvLs(tok, `name = '${sn}' or name = 'gpapers-sync.json' or name contains '${P}d-' or name contains '${P}web-'`);
  const sf = files.find(f => f.name === sn), lf = !sf && (!pj || pj === 'main') && files.find(f => f.name === 'gpapers-sync.json');
  const {cache = {}} = await B.storage.local.get('cache'), c = cache[pj] || {};
  let w = null, inc = [];
  if (sf) { if (c.ver !== (sf.md5Checksum || sf.modifiedTime)) { const j = await drvJson(tok, sf.id); c.ver = sf.md5Checksum || sf.modifiedTime; c.w = resumen(j.db); c.inc = j.inc || []; } w = c.w; inc = c.inc || []; }
  else if (lf) { const j = await drvJson(tok, lf.id); w = resumen(j.db); }
  let full = w && {papers: w.papers, sections: w.sections, tags: w.tags};
  for (const f of files.filter(f => f.name.startsWith(P + 'web-')).slice(0, 60)) try {   // lo guardado que GPaper aún no ha recogido
    const j = await drvJson(tok, f.id); (full ||= {papers: [], sections: [], tags: []}).papers.push({id: j.id, doi: normDoi(j.csl?.DOI), title: j.csl?.title || (String(j.bib || '').match(/title\s*=\s*[{"](.+?)[}"]\s*,?\s*$/m) || [])[1] || '', pdf: !!j.pdf}); } catch (e) {}
  const ds = files.filter(f => f.name.startsWith(P + 'd-') && !inc.includes(f.name)).sort((a, b) => a.name < b.name ? -1 : 1);
  for (const f of ds) try { const j = await drvJson(tok, f.id); if (j?.patch) full = resumen(syPatch(full || {papers: [], sections: [], tags: []}, j.patch)); } catch (e) {}
  cache[pj] = c; for (const k of Object.keys(cache)) if (k !== pj && Object.keys(cache).length > 6) delete cache[k];
  await B.storage.local.set({cache});
  full ||= {papers: [], sections: [], tags: []};
  await B.storage.local.set({indice: {pj, at: Date.now(), dois: full.papers.map(p => p.doi).filter(Boolean), tits: full.papers.map(p => normTit(p.title)).filter(Boolean)}});
  return full;
}
const resumen = d => ({papers: (d?.papers || []).map(p => ({id: p.id, doi: normDoi(p.doi), title: p.title || '', pdf: !!p.pdf})),   // solo lo necesario
  sections: (d?.sections || []).map(s => ({id: s.id, name: s.name, ...(typeof s.parentId === 'string' && s.parentId ? {parentId: s.parentId} : {}), ...(s.hide === 'all' ? {hide: 'all'} : {})})), tags: (d?.tags || []).map(t => ({id: t.id, name: t.name}))});

/* ---- Bajar un PDF (con las cookies del navegador, para el acceso por la universidad) ---- */
async function bajarPdf(url, tabId) {
  let blob = null, porque = '';
  try { const r = await fetch(url, {credentials: 'include'}); if (r.ok) blob = await r.blob(); else porque = 'error ' + r.status; } catch (e) { porque = e.message; }
  if ((!blob || !await esPdf(blob)) && tabId) {   // desde la propia página (algunas webs solo lo dan así)
    try {
      const [{result}] = await B.scripting.executeScript({target: {tabId}, args: [url], func: async u => {
        const r = await fetch(u, {credentials: 'include'}); if (!r.ok) return {error: 'error ' + r.status}; const b = await r.blob(); if (b.size > 100 * 1048576) return {error: 'mide más de 100 MB'};
        return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok({data: f.result}); f.onerror = () => ok({error: 'no se pudo leer'}); f.readAsDataURL(b); }); }});
      if (result?.data) blob = await (await fetch(result.data)).blob(); else if (result?.error) porque = result.error;
    } catch (e) {}
  }
  if (!blob) throw Error('No se pudo bajar el PDF' + (porque ? ` (${porque})` : '') + '.');
  if (!await esPdf(blob)) throw Error('El enlace no lleva a un PDF (puede que la web pida entrar o pasar una comprobación). Ábrelo y guárdalo desde la pestaña del PDF.');
  if (blob.size > GP.pdfMax) throw Error('El PDF mide más de 100 MB.');
  return new Blob([blob], {type: 'application/pdf'});
}
const esPdf = async b => new TextDecoder().decode(await b.slice(0, 1024).arrayBuffer()).includes('%PDF');
function nombrePdf(it) {
  const c = it.ref?.csl, a = c ? (c.author?.[0]?.family || c.author?.[0]?.literal || '') : '', y = c ? cslAnio(c) : '', t = (c?.title || it.titulo || '').replace(/<[^>]+>/g, '');
  let n = [a, y].filter(Boolean).join(' ') + (t ? (a || y ? ' - ' : '') + t : '');
  if (!n) try { n = decodeURIComponent(new URL(it.pdf).pathname.split('/').pop()).replace(/\.pdf$/i, ''); } catch (e) {}
  return (n.replace(/\.pdf$/i, '') || 'documento').replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf';
}

/* ---- Registro de consultas: un .txt en tu Google Drive con lo que guardas, lo que apuntas y lo que buscas, con fecha y hora.
   Se apunta primero aquí (por si no hay conexión) y se sube en orden; GPaper lo enseña y lo copia a tu carpeta «GPapers» ---- */
const REG = 'gpapers-consultas.txt', REG_CAB = 'Registro de consultas de GPaper (lo apunta la extensión del navegador)\nFecha y hora | Qué | Título o búsqueda | Dirección | Proyecto\n';
const fechaHora = (d = new Date()) => d.toLocaleString('es-ES', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}).replace(',', '');
const limpio = t => String(t || '').replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
let regCola = Promise.resolve();
async function registra(L) {   // L: [[qué, título, dirección], …]
  const {registro = true, regPend = [], pj = 'main', proyectos: P = []} = await B.storage.local.get(['registro', 'regPend', 'pj', 'proyectos']); if (!registro || !L.length) return;
  const pjN = (P.find(x => x.id === pj) || {}).name || (pj === 'main' ? 'Proyecto principal' : pj), f = fechaHora();
  await B.storage.local.set({regPend: [...regPend, ...L.map(x => [f, ...x.map(limpio), limpio(x[3] ?? pjN)].slice(0, 5).join(' | '))].slice(-5000)});
  return regSube();
}
function regSube() { return regCola = regCola.then(regSube1).catch(() => {}); }
async function regSube1() {
  const {regPend = []} = await B.storage.local.get('regPend'); if (!regPend.length) return;
  const tok = await token(); if (!tok) return;   // sin conexión: se queda apuntado y se sube la próxima vez
  const [f] = await drvLs(tok, `name = '${REG}'`);
  const antes = f ? await (await drv(tok, `/drive/v3/files/${f.id}?alt=media`)).text() : REG_CAB, body = antes.replace(/\n*$/, '\n') + regPend.join('\n') + '\n';
  if (f) await drv(tok, `/upload/drive/v3/files/${f.id}?uploadType=media`, {method: 'PATCH', headers: {'Content-Type': 'text/plain; charset=UTF-8'}, body});
  else await drvSube(tok, REG, new Blob([body]), 'text/plain; charset=UTF-8');
  const {regPend: ya = []} = await B.storage.local.get('regPend'); await B.storage.local.set({regPend: ya.slice(regPend.length)});
}
async function regTexto() {
  const tok = await token(), {regPend = []} = await B.storage.local.get('regPend');
  let t = REG_CAB; if (tok) { const [f] = await drvLs(tok, `name = '${REG}'`); if (f) t = await (await drv(tok, `/drive/v3/files/${f.id}?alt=media`)).text(); }
  return t.replace(/\n*$/, '\n') + (regPend.length ? regPend.join('\n') + '\n' : '');
}
const tipoTxt = c => c ? (TIPOS[c.type] || 'Paper') : 'PDF';

/* ---- v1.3: entrega directa a GPaper abierto en este navegador (app-puente.js), además de Drive. Lo guardado espera aquí (IndexedDB de la extensión)
   hasta que GPaper lo recoge; con copia en Drive, como mucho 2 días (después lo trae Drive) ---- */
const colaDb = () => new Promise((ok, ko) => { const r = indexedDB.open('gpapers-cola', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
async function colaOp(modo, f) { const db = await colaDb(); return new Promise((ok, ko) => { const t = db.transaction('items', modo), st = t.objectStore('items'); let r; Promise.resolve(f(st)).then(x => r = x); t.oncomplete = () => { db.close(); ok(r?.result ?? r); }; t.onerror = () => { db.close(); ko(t.error); }; }); }
const colaPon = it => colaOp('readwrite', st => st.put({...it, at: Date.now()})).catch(() => {});
async function colaDe(pj) {
  const L = await colaOp('readonly', st => st.getAll()).catch(() => []) || [], viejo = Date.now() - 2 * 864e5;
  const caducos = L.filter(x => x.drive && x.at < viejo); if (caducos.length) await colaOp('readwrite', st => caducos.forEach(x => st.delete(x.id))).catch(() => {});
  return L.filter(x => x.pj === pj && !(x.drive && x.at < viejo)).sort((a, b) => a.at - b.at);
}
const aUrl = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); });
async function colaPara(pj, max = 30) {   // para la pestaña de GPaper: los archivos en data: URL (los mensajes de la extensión no llevan Blob)
  const L = (await colaDe(pj)).slice(0, max), out = [];
  for (const x of L) { const files = {drive: !!x.drive}; for (const k of ['pdf', 'shotPng', 'shotPdf', 'shotHtml']) if (x.files?.[k] instanceof Blob && x.files[k].size < 40 * 1048576) files[k] = await aUrl(x.files[k]); out.push({id: x.id, pj: x.pj, j: x.j, files}); }
  return out;
}
async function colaEntrega() {   // avisa a las pestañas de GPaper abiertas de que hay algo para recoger
  const T = await B.tabs.query({url: GP.apps}).catch(() => []);
  for (const t of T) B.tabs.sendMessage(t.id, {tipo: 'appRecoge'}).catch(() => {});
}
async function deApp(m) {   // pregunta a una pestaña de GPaper abierta (resumen de la biblioteca, proyectos)
  const T = await B.tabs.query({url: GP.apps}).catch(() => []);
  for (const t of T) { try { const r = await B.tabs.sendMessage(t.id, m); if (r) return r; } catch (e) {} }
  return null;
}

const capNombre = (it, d = new Date()) => `Captura ${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()} - ` + String(it.titulo || it.ref?.csl?.title || (it.url || '').replace(/^https?:\/\//, '')).replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110);
/* ---- Guardar: un archivo por paper en la carpeta privada; GPaper lo añade al sincronizar ---- */
async function guardar(trabajo, progreso = () => {}) {
  const tok = await token();   // v1.3: sin Drive conectado, se guarda solo en este navegador (GPaper lo recoge al abrirlo aquí)
  const sube = (nombre, blob, tipo) => tok ? drvSube(tok, nombre, blob, tipo) : null, dnd = tok ? 'tu Google Drive' : 'este navegador';
  const pj = trabajo.pj || 'main', P = pfx(pj), hechos = [], avisos = [], reg = [];
  for (const [i, it] of trabajo.items.entries()) {
    const id = uid(), n = trabajo.items.length > 1 ? ` (${i + 1} de ${trabajo.items.length})` : '';
    if (it.buscar && !it.doi && !it.pmid && !it.ref) {   // v1.6: un resultado de una lista sin DOI: se busca por título en CrossRef; si no, valen los datos de la lista
      progreso('Buscando el DOI por el título' + n + '…'); it.doi = await doiDeTitulo(it.buscar.titulo, it.buscar.autor, it.buscar.anio).catch(() => '');
      if (!it.doi) it.ref = {csl: it.buscar.csl};
    }
    if (it.pmid && !it.doi && !it.ref) try { progreso('Buscando los datos en PubMed' + n + '…'); it.ref = {csl: await cslDePmid(it.pmid)}; } catch (e) { avisos.push(`PMID ${it.pmid}: ${e.message}`); continue; }
    if (it.doi && !it.ref) try { progreso('Buscando los datos del DOI' + n + '…'); it.ref = {csl: await cslDeDoi(it.doi)}; } catch (e) { avisos.push(`${it.doi}: ${e.message}`); continue; }
    const doiIt = normDoi(it.ref?.csl?.DOI || it.doi);
    if (!it.pdf && doiIt && trabajo.oa) { progreso('Buscando un PDF gratuito' + n + '…'); it.pdf = (await oaInfo(doiIt)).pdf || ''; }   // OpenAlex (los datos de Unpaywall)
    let pdf = null, shot = null, img = ''; const F = {};   // los archivos, también para entregarlos a GPaper en este navegador
    if (it.captura && it.tabId) try {   // la página entera, como archivo aparte (no ocupa los PDF del paper): PDF y PNG, y una miniatura para la ficha
      const c = await capturaPagina(it.tabId, t => progreso(t + n)), base = capNombre(it);
      progreso(`Guardando la captura en ${dnd} (${((c.pdf.size + c.png.size) / 1048576).toFixed(1)} MB)${n}…`);
      await sube(`${P}shot-${id}.pdf`, c.pdf, 'application/pdf'); await sube(`${P}shot-${id}.png`, c.png, 'image/png'); F.shotPdf = c.pdf; F.shotPng = c.png;
      shot = {name: base, key: id, url: it.url || ''};
      img = c.mini.length < 300000 ? c.mini : ''; if (c.cortada) avisos.push('La página es muy larga: la captura solo llega hasta una parte (unos 20 000 píxeles).');
    } catch (e) { if (e.estado === 401) throw e; avisos.push(e.message); if (it.enlace && !it.html) continue; }
    if (it.html && it.tabId) try {   // v1.7: el HTML de la página, en un solo archivo (va con la captura: se abre desde 🖼 en GPaper)
      progreso('Guardando el HTML de la página' + n + '…'); const h = await capturaHtml(it.tabId, t => progreso(t + n));
      progreso(`Guardando el HTML en ${dnd} (${(h.size / 1048576).toFixed(1)} MB)${n}…`);
      await sube(`${P}shot-${id}.html`, h, 'text/html'); F.shotHtml = h;
      if (!shot) shot = {name: capNombre(it), key: id, url: it.url || ''};
      shot.f = [...(F.shotPng ? ['png', 'pdf'] : []), 'html'];
    } catch (e) { if (e.estado === 401) throw e; avisos.push(e.message); }
    if (it.enlace && !shot) continue;
    if (it.legible && it.tabId && !it.enlace && !it.pdf) try {   // v1.3: la versión para leer (EPUB con el texto del artículo): es el documento de la web en GPaper
      progreso('Preparando la versión para leer' + n + '…'); const e = await capturaLegible(it.tabId);
      await sube(`${P}pdf-w-${id}`, e, 'application/epub+zip'); F.pdf = e; pdf = {name: nombrePdf(it).replace(/\.pdf$/, '') + ' (web para leer).epub', key: 'w-' + id, size: e.size};
    } catch (e) { if (e.estado === 401) throw e; avisos.push(e.message); }
    if (it.enlace) {   // solo la captura, para un paper que ya está en GPaper
      progreso('Enlazando la captura' + n + '…');
      const jl = {app: 'gpapers', kind: 'web', v: 1, id, link: String(it.enlace.id), shot, ...(img ? {img} : {}), url: it.url || '', from: 'Navegador', at: new Date().toISOString()};
      await sube(`${P}web-${id}.json`, JSON.stringify(jl), 'application/json'); await colaPon({id, pj, j: jl, files: F, drive: !!tok});
      hechos.push(it.enlace.title); reg.push(['Captura enlazada a «' + String(it.enlace.title).slice(0, 120) + '»', it.titulo || it.url || '', it.url || '', ...(trabajo.pjN ? [trabajo.pjN] : [])]); continue;
    }
    if (it.pdf) try {
      progreso('Bajando el PDF' + n + '…'); const blob = await bajarPdf(it.pdf, it.tabId);
      progreso(`Guardando el PDF en ${dnd} (${(blob.size / 1048576).toFixed(1)} MB)${n}…`);
      await sube(`${P}pdf-w-${id}`, blob, 'application/pdf'); F.pdf = blob; pdf = {name: nombrePdf(it), key: 'w-' + id, size: blob.size};
    } catch (e) { if (e.estado === 401) throw e; avisos.push(e.message); if (!it.ref) continue; }
    progreso('Guardando en GPaper' + n + '…');
    const j = {app: 'gpapers', kind: 'web', v: 1, id, ...(it.ref?.csl ? {csl: it.ref.csl} : {}), ...(it.ref?.bib ? {bib: it.ref.bib} : {}), ...(it.ref?.ris ? {ris: it.ref.ris} : {}), pdf, ...(shot ? {shot} : {}), ...(img ? {img} : {}), note: String(it.nota || '').slice(0, 20000),
      sec: trabajo.sec || '', tag: trabajo.tag || '', ...(trabajo.tags?.length ? {tags: trabajo.tags.slice(0, 30).map(String)} : {}), ...(trabajo.tagsNew?.length ? {tagsNew: trabajo.tagsNew.slice(0, 30).map(x => String(x).slice(0, 60))} : {}), reading: trabajo.lectura || '', url: it.url || '', from: 'Navegador', at: new Date().toISOString()};
    await sube(`${P}web-${id}.json`, JSON.stringify(j), 'application/json'); await colaPon({id, pj, j, files: F, drive: !!tok});
    hechos.push(it.ref?.csl?.title || it.titulo || pdf?.name || 'PDF');
    reg.push(['Guardado (' + tipoTxt(it.ref?.csl) + (shot ? (shot.f?.includes('html') ? (shot.f.includes('png') ? ', con captura y HTML' : ', con el HTML') : ', con captura') : pdf ? ', con PDF' : '') + ')', hechos.at(-1), it.ref?.csl?.URL || it.url || it.pdf || '', ...(trabajo.pjN ? [trabajo.pjN] : [])]);
  }
  if (!hechos.length) throw Error(avisos.join(' ') || 'No se guardó nada.');
  indiceAnade(pj, trabajo.items.filter(i => !i.enlace)).catch(() => {}); registra(reg).catch(() => {}); colaEntrega();
  const ult = await B.storage.local.get('hechos'); await B.storage.local.set({hechos: [...hechos.map(t => ({t, pj, at: Date.now()})), ...(ult.hechos || [])].slice(0, 30)});
  return {n: hechos.length, avisos, texto: (trabajo.items.length === 1 && trabajo.items[0].enlace ? `Captura enlazada a «${hechos[0].slice(0, 80)}»` : hechos.length === 1 ? `Guardado «${hechos[0].slice(0, 80)}»` : `Guardados ${hechos.length} papers`) + (tok ? '. GPaper lo añade al sincronizar.' : '. Guardado en este navegador (sin Google Drive): GPaper lo recoge al abrirlo aquí.') + (avisos.length ? ' ⚠ ' + avisos.join(' ') : '')};
}

/* ---- v1.6: la cesta de resultados de cada pestaña (en la memoria de la sesión: se borra al cerrar la pestaña o el navegador). Los cambios van en fila ---- */
const CESTA_MAX = 2000;
let cestaFila = Promise.resolve();
const cestaDe = async tabId => (await ses.get('cesta-' + tabId))['cesta-' + tabId] || null;
const cestaNueva = r => ({clave: r.clave, fuente: r.fuente, nombre: r.nombre, aviso: r.aviso || '', modo: r.modo, total: r.total || '', hayMas: !!r.hayMas, items: [], fuera: [], hechos: [], pags: 1, maxPag: 0, va: false, motivo: '', at: Date.now()});
function cestaMete(c, L) { const ya = new Set(c.items.map(i => i.k)); for (const it of L) if (it?.k && !ya.has(it.k) && c.items.length < CESTA_MAX) { ya.add(it.k); c.items.push(it); } return c; }
function cestaCambia(tabId, f) {
  const r = cestaFila.then(async () => { const c = await f(await cestaDe(tabId)); if (c) await ses.set({['cesta-' + tabId]: c}); return c; });
  cestaFila = r.catch(() => {}); return r;
}
function resAviso(tabId) { B.runtime.sendMessage({tipo: 'resCambio', tabId}).catch(() => {}); return true; }   // a la ventana, si está abierta
B.tabs.onRemoved.addListener(tabId => { ses.remove('cesta-' + tabId).catch(() => {}); });

/* ---- Órdenes desde la ventana de la extensión y la de conectar ---- */
const ORDENES = {
  async leer(m) {   // los datos del paper de la pestaña
    const tabId = m.tabId;
    const tarde = (ms, que) => new Promise((_, ko) => setTimeout(() => ko(Object.assign(Error(que), {lento: true})), ms));   // una página que no contesta no deja la ventana «leyendo» para siempre
    try { const lee = (async () => { await B.scripting.executeScript({target: {tabId}, files: ['leer.js']}); const [{result}] = await B.scripting.executeScript({target: {tabId}, func: () => GPLeer()}); return result; })();
      return await Promise.race([lee, tarde(12000, 'lenta')]); }
    catch (e) { const t = await B.tabs.get(tabId).catch(() => null); if (e.lento) return {url: t?.url || '', titulo: t?.title || '', csl: null, otros: [], lenta: true};
      return {url: t?.url || '', titulo: t?.title || '', csl: null, otros: [], sinAcceso: true, esPdf: /\.pdf(?:$|[?#])/i.test(t?.url || ''), pdf: /\.pdf(?:$|[?#])/i.test(t?.url || '') ? t.url : ''}; }
  },
  csl: m => m.doi ? cslDeDoi(m.doi) : cslDePmid(m.pmid),
  doiDeTitulo: m => doiDeTitulo(m.titulo, m.autor, m.anio),
  cita: m => citaTexto(m.csl, m.estilo),
  oa: m => oaInfo(m.doi),
  async texto(m) { const r = await fetch(m.url, {credentials: 'include'}); if (!r.ok) { const e = Error('error ' + r.status); e.estado = r.status; throw e; } return {url: r.url, texto: await r.text()}; },   // para Google Scholar
  async registra(m) { await registra(m.lineas || []); return {ok: true}; },
  async ajGp(m) {   // ⚙ → En GPaper: el botón 🌐 Webs y mostrar las webs; GPaper lo aplica al sincronizar
    const tok = await token(); if (!tok) { const e = Error('Conecta antes la extensión con tu Google Drive.'); e.estado = 401; throw e; }
    const body = JSON.stringify({app: 'gpapers', kind: 'extaj', v: 1, webBtn: !!m.webBtn, showWebs: !!m.showWebs, at: new Date().toISOString()}), [f] = await drvLs(tok, "name = 'gpapers-ext-ajustes.json'");
    if (f) await drv(tok, `/upload/drive/v3/files/${f.id}?uploadType=media`, {method: 'PATCH', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body});
    else await drvSube(tok, 'gpapers-ext-ajustes.json', body, 'application/json');
    return {ok: true};
  },
  async registro() { return {texto: await regTexto()}; },
  async estado() { const t = await token(); return {conectado: !!t}; },
  async proyectos() { const t = await token(); if (!t) { const a = await deApp({tipo: 'appResumen'}); return a?.proyectos || null; } const L = await proyectos(t); await B.storage.local.set({proyectos: L}); return L; },
  async biblioteca(m) { const t = await token(); if (t) return biblioteca(t, m.pj); const a = await deApp({tipo: 'appResumen'}); return a && a.pj === (m.pj || 'main') ? {papers: a.papers, sections: a.sections, tags: a.tags} : null; },   // sin Drive: lo que dice GPaper abierto aquí
  async appLista(m) { return colaPara(m.pj || 'main'); },   // de app-puente.js
  async appHecho(m) { const ids = (m.ids || []).map(String); if (ids.length) await colaOp('readwrite', st => ids.forEach(id => st.delete(id))); return true; },
  async guardar(m) {
    return guardar(m.trabajo, texto => B.runtime.sendMessage({tipo: 'progreso', texto}).catch(() => {}));
  },
  /* v1.6: listas de resultados (resultados.js en la pestaña) y la cesta de cada pestaña */
  async resultados(m) {
    const tabId = m.tabId; let r = null;
    try { await B.scripting.executeScript({target: {tabId}, files: ['resultados.js']}); [{result: r}] = await B.scripting.executeScript({target: {tabId}, func: () => typeof GPRes === 'object' ? GPRes.leer() : null}); } catch (e) {}
    const c = await cestaDe(tabId);
    if (!r) return c && c.items.length ? {cesta: c} : null;
    return {pag: r, cesta: await cestaCambia(tabId, c => { if (!c || c.clave !== r.clave) c = cestaNueva(r); else Object.assign(c, {hayMas: r.hayMas, total: r.total || c.total}); cestaMete(c, r.items); if (!r.va && c.va && Date.now() - c.at > 15000) c.va = false; return c; })};
  },
  async resRecoger(m) {
    const tabId = m.tabId, max = Math.max(1, Math.min(+m.max || 10, 100));
    await cestaCambia(tabId, c => c && Object.assign(c, {va: true, motivo: '', maxPag: max, at: Date.now()}));
    await B.scripting.executeScript({target: {tabId}, files: ['resultados.js']});
    await B.scripting.executeScript({target: {tabId}, func: (max, tabId) => { GPRes.recoger(max, tabId); return true; }, args: [max, tabId]});   // sin esperar: lo hace la pestaña
    return true;
  },
  async resParar(m) { await B.scripting.executeScript({target: {tabId: m.tabId}, func: () => typeof GPRes === 'object' && GPRes.parar()}).catch(() => {}); return true; },
  resAnade(m, s) { const tabId = s.tab?.id ?? m.tabId; return cestaCambia(tabId, c => { if (!c || c.clave !== m.clave) return c; cestaMete(c, m.items || []); c.pags = Math.max(c.pags, m.pag || 1); c.at = Date.now(); c.va = true; return c; }).then(() => resAviso(tabId)); },
  resFin(m, s) { const tabId = s.tab?.id ?? m.tabId; return cestaCambia(tabId, c => { if (!c || c.clave !== m.clave) return c; Object.assign(c, {va: false, motivo: m.motivo || 'fin', pags: Math.max(c.pags, m.pag || 1), at: Date.now()}); if (m.motivo === 'fin') c.hayMas = false; return c; }).then(() => resAviso(tabId)); },
  resCesta: m => cestaDe(m.tabId),
  resQuita(m) { return cestaCambia(m.tabId, c => c && Object.assign(c, {fuera: [...new Set((m.fuera || []).map(String))]})); },   // los desmarcados
  resHechos(m) { return cestaCambia(m.tabId, c => c && Object.assign(c, {hechos: [...new Set([...c.hechos, ...(m.claves || []).map(String)])]})); },
  async resVaciar(m) { await B.scripting.executeScript({target: {tabId: m.tabId}, func: () => typeof GPRes === 'object' && GPRes.olvidar()}).catch(() => {}); await cestaCambia(m.tabId, () => null); await ses.remove('cesta-' + m.tabId); return true; },
  conectar: () => conectar(null),
  async tokenWeb(m, s) {   // llega de la ventana de conectar (puente.js)
    if (!m.t) return; await tokPon(m.t, m.segs);
    const r = await hacerPendiente(s.tab?.id).catch(() => null);
    setTimeout(async () => { const {ventana} = await ses.get('ventana'); if (ventana && s.tab?.windowId === ventana) B.windows.remove(ventana).catch(() => {}); }, r ? 2500 : 1200);
    return {pendiente: !!r};
  },
  async desconectar() { await ses.remove(['tok', 'pendiente']); await B.storage.local.remove(['proyectos', 'cache', 'sid']); return true; },
};

/* ---- Menú del clic derecho ----
   En cualquier sitio: Abrir GPaper. En la página: guardarla, copiar su DOI y buscar su título en Scholar. Sobre un enlace: guardar el PDF o el DOI.
   Sobre un texto: guardarlo (si es un DOI o un título) y buscarlo en Google Scholar y en los buscadores especializados. En el icono: Abrir GPaper. */
const MENU_BUSCA = ['scholar', 'pubmed', 'europepmc', 'semantic', 'openalex', 'crossref', 'arxiv', 'doaj', 'dialnet', 'scielo', 'redalyc', 'base', 'core', 'books', 'researchgate'];
function menus() {
  return Promise.resolve(B.contextMenus.removeAll()).then(() => {
    const m = o => B.contextMenus.create(o);
    m({id: 'abrir', title: '📚 Abrir GPaper', contexts: ['page', 'frame', 'selection', 'link', 'image', 'action']});
    m({id: 's1', type: 'separator', contexts: ['page', 'frame', 'selection', 'link', 'image']});
    m({id: 'guardarPag', title: '＋ Guardar esta página en GPaper', contexts: ['page', 'frame']});
    m({id: 'copiarDoi', title: 'Copiar el DOI de esta página', contexts: ['page', 'frame']});
    m({id: 'copiarCita', title: 'Copiar la cita de esta página', contexts: ['page', 'frame']});
    m({id: 'apuntar', title: '📒 Apuntar esta página en el registro de consultas (sin guardarla)', contexts: ['page', 'frame']});
    m({id: 'proxyPag', title: '🔓 Abrir esta página con la biblioteca (proxy)', contexts: ['page', 'frame']});
    m({id: 'proxyEnl', title: '🔓 Abrir este enlace con la biblioteca (proxy)', contexts: ['link']});
    m({id: 'importar', title: '＋ Importar a GPaper este archivo .bib / .ris', contexts: ['link'], targetUrlPatterns: ['*://*/*.bib', '*://*/*.bib?*', '*://*/*.ris', '*://*/*.ris?*', '*://*/*scholar.bib*', '*://*/*scholar.ris*']});
    m({id: 'selNota', title: '📝 Mandar a GPaper «%s» como nota del paper de esta página', contexts: ['selection']});
    m({id: 'tituloScholar', title: 'Buscar el título de esta página en Google Scholar', contexts: ['page', 'frame']});
    m({id: 'pdf', title: '＋ Guardar este PDF en GPaper', contexts: ['link'], targetUrlPatterns: ['*://*/*.pdf', '*://*/*.pdf?*', '*://*/*/pdf/*', '*://*/*/pdf']});
    m({id: 'enlaceDoi', title: '＋ Guardar en GPaper el paper de este enlace (DOI)', contexts: ['link'], targetUrlPatterns: ['*://doi.org/*', '*://dx.doi.org/*', '*://*/doi/*', '*://arxiv.org/abs/*', '*://pubmed.ncbi.nlm.nih.gov/*']});
    m({id: 'selGuardar', title: '＋ Guardar en GPaper «%s» (DOI o título)', contexts: ['selection']});
    m({id: 'scholar', title: 'Buscar «%s» en Google Scholar', contexts: ['selection']});
    m({id: 'buscarEn', title: 'Buscar «%s» en…', contexts: ['selection']});
    for (const k of MENU_BUSCA.slice(1)) m({id: 'b:' + k, parentId: 'buscarEn', title: WEBS[k][0], contexts: ['selection']});
    m({id: 'scholarAct', title: 'Abrir Google Scholar', contexts: ['action']});
  });
}
B.runtime.onInstalled.addListener(menus);
B.runtime.onStartup?.addListener(menus);
async function marca(tabId, ok, texto) {
  if (!tabId) return; B.action.setBadgeText({tabId, text: ok ? '✓' : '!'}).catch(() => {}); B.action.setBadgeBackgroundColor({tabId, color: ok ? '#2f9e44' : '#e03131'}).catch(() => {});
  B.action.setTitle({tabId, title: 'GPaper: ' + texto}).catch(() => {});
}
async function guardarRapido(trabajo, tabId) {   // desde el menú: sin la ventana; el icono dice cómo fue
  try { const r = await guardar(trabajo); marca(tabId, true, r.texto); } catch (e) { marca(tabId, false, e.message); }
}
async function itemDePestana(tab) {   // lo mismo que la ventana: los datos de la página, completados con el DOI
  const r = await ORDENES.leer({tabId: tab.id});
  if (r.doi || r.pmid) { let c = null; try { c = r.doi ? await cslDeDoi(r.doi) : await cslDePmid(r.pmid); } catch (e) {} return {ref: {csl: cslUne(r.csl, c)}, pdf: r.pdf || '', tabId: tab.id, url: r.url, titulo: r.titulo}; }
  if (r.academico && r.csl) return {ref: {csl: r.csl}, pdf: r.pdf || '', tabId: tab.id, url: r.url, titulo: r.titulo};
  if (r.esPdf) return {pdf: r.url, tabId: tab.id, url: r.url, titulo: r.titulo};
  return r.csl ? {ref: {csl: r.csl}, tabId: tab.id, url: r.url, titulo: r.titulo, web: true} : null;   // una web cualquiera
}
const DOI_SEL = /10\.\d{4,9}\/[^\s"'<>]+/;
async function alMenu(info, tab) {
  const id = String(info.menuItemId), nueva = url => B.tabs.create({url, index: tab ? tab.index + 1 : undefined});
  const {pj = 'main', lectura = 'por_leer', aPdf = true, web, estilo = 'apa', proxy = '', aCap = true, aHtml = true, aLeg = true} = await B.storage.local.get(['pj', 'lectura', 'aPdf', 'web', 'estilo', 'proxy', 'aCap', 'aHtml', 'aLeg']);
  const copia = (t, txt) => B.scripting.executeScript({target: {tabId: t}, args: [txt], func: d => navigator.clipboard.writeText(d).catch(() => { const a = document.createElement('textarea'); a.value = d; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); })}).catch(() => {});
  if (id === 'abrir') return nueva(web || GP.web);
  if (id === 'scholarAct') return nueva('https://scholar.google.com/?hl=es');
  if (id === 'scholar' || id.startsWith('b:')) { const k = id === 'scholar' ? 'scholar' : id.slice(2), q = info.selectionText || '', u = WEBS[k][1](q);
    registra([['Búsqueda en ' + WEBS[k][0].replace(/\s*\(.*\)$/, ''), '«' + q + '»', u]]).catch(() => {}); return nueva(u); }
  if (id === 'tituloScholar') { const r = await ORDENES.leer({tabId: tab.id}); return nueva(WEBS.scholar[1]((r.csl?.title || r.titulo || '').slice(0, 250))); }
  if (id === 'copiarDoi') {
    const r = await ORDENES.leer({tabId: tab.id}); if (!r.doi) return marca(tab.id, false, 'Esta página no tiene DOI.');
    await B.scripting.executeScript({target: {tabId: tab.id}, args: [r.doi], func: d => navigator.clipboard.writeText(d).catch(() => { const t = document.createElement('textarea'); t.value = d; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); })}).catch(() => {});
    return marca(tab.id, true, 'DOI copiado: ' + r.doi);
  }
  if (id === 'guardarPag') { const it = await itemDePestana(tab); if (!it) return marca(tab.id, false, 'No hay nada que guardar en esta página.'); if (!aPdf && it.ref) it.pdf = ''; if (it.web && aCap) it.captura = true; if (it.web && aHtml) it.html = true; if (it.web && aLeg) it.legible = true; return guardarRapido({pj, lectura, oa: aPdf, items: [it]}, tab.id); }
  if (id === 'pdf') return guardarRapido({pj, lectura, items: [{pdf: info.linkUrl, tabId: tab?.id, url: info.pageUrl, titulo: ''}]}, tab?.id);
  if (id === 'enlaceDoi') {
    const u = info.linkUrl || '', ax = (u.match(/arxiv\.org\/abs\/([^?#v]+)/) || [])[1], pm = (u.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/) || [])[1], d = ax ? '10.48550/arxiv.' + ax.toLowerCase() : normDoi((decodeURIComponent(u).match(DOI_SEL) || [''])[0]).replace(/[.,;)]+$/, '');
    if (!d && !pm) return marca(tab?.id, false, 'El enlace no lleva un DOI.');
    return guardarRapido({pj, lectura, oa: aPdf, items: [{...(d ? {doi: d} : {pmid: pm}), url: u, tabId: tab?.id, ...(ax && aPdf ? {pdf: `https://arxiv.org/pdf/${ax}`} : {})}]}, tab?.id);
  }
  if (id === 'apuntar') { await registra([['Consultada', tab.title || tab.url, tab.url]]); return marca(tab.id, true, 'Apuntada en el registro de consultas: ' + (tab.title || tab.url)); }
  if (id === 'copiarCita') {
    const it = await itemDePestana(tab); if (!it?.ref?.csl) return marca(tab.id, false, 'Esta página no tiene datos de un paper.');
    const t = await citaTexto(it.ref.csl, estilo); await copia(tab.id, t); return marca(tab.id, true, 'Cita copiada: ' + t.slice(0, 120));
  }
  if (id === 'proxyPag' || id === 'proxyEnl') { if (!proxy) return marca(tab?.id, false, 'Pon el proxy de tu biblioteca en los ajustes de la extensión (⚙).'); const u = id === 'proxyEnl' ? info.linkUrl : tab.url; return id === 'proxyPag' ? B.tabs.update(tab.id, {url: conProxy(proxy, u)}) : nueva(conProxy(proxy, u)); }
  if (id === 'importar') {
    try { const r = await fetch(info.linkUrl, {credentials: 'include'}), txt = await r.text(), ti = tipoFichero(info.linkUrl, txt); if (!ti) return marca(tab?.id, false, 'El enlace no es un archivo .bib ni .ris.');
      const L = trocear(txt, ti).slice(0, 500); return guardarRapido({pj, lectura, oa: false, items: L.map(x => ({ref: {[ti]: x}, url: info.linkUrl, titulo: ''}))}, tab?.id); }
    catch (e) { return marca(tab?.id, false, 'No se pudo leer el archivo: ' + e.message); }
  }
  if (id === 'selNota') {
    const it = await itemDePestana(tab); if (!it?.ref) return marca(tab.id, false, 'Esta página no tiene datos de un paper al que poner la nota.');
    it.nota = `«${(info.selectionText || '').trim()}»\n\n— Subrayado en ${info.pageUrl || tab.url || it.url}`; if (!aPdf) it.pdf = '';
    return guardarRapido({pj, lectura, oa: aPdf, items: [it]}, tab.id);
  }
  if (id === 'selGuardar') {
    const s = (info.selectionText || '').trim(), m = s.match(DOI_SEL);
    let d = m ? normDoi(m[0]).replace(/[.,;)]+$/, '') : ''; if (!d && s.length > 12) d = await doiDeTitulo(s.slice(0, 300)).catch(() => '');
    if (!d) return marca(tab?.id, false, 'No encuentro un DOI para «' + s.slice(0, 60) + '». Prueba a buscarlo en Scholar.');
    return guardarRapido({pj, lectura, oa: aPdf, items: [{doi: d, url: 'https://doi.org/' + d, tabId: tab?.id}]}, tab?.id);
  }
}
B.contextMenus.onClicked.addListener(alMenu);
B.tabs.onUpdated.addListener(async (id, ch, tab) => {   // v1.3: si entras a una revista por el proxy de tu biblioteca, la extensión lo aprende (te pregunta en la ventana antes de usarlo)
  if (ch.status !== 'complete' || !tab.url) return; const p = proxyDe(tab.url); if (!p) return;
  const {proxy = '', proxyNo = [], proxyAuto = true} = await B.storage.local.get(['proxy', 'proxyNo', 'proxyAuto']); if (!proxyAuto || proxy === p || proxyNo.includes(p)) return;
  await B.storage.local.set({proxySug: p});
});
async function alAtajo(c, tab) {   // v1.3: Alt+Mayús+S guarda la página sin abrir la ventana (como «Guardar esta página» del clic derecho)
  if (c !== 'guardar-pagina') return; tab ||= (await B.tabs.query({active: true, lastFocusedWindow: true}))[0]; if (tab?.id && /^https?:/.test(tab.url || '')) return alMenu({menuItemId: 'guardarPag'}, tab);
}
B.commands?.onCommand.addListener(alAtajo);

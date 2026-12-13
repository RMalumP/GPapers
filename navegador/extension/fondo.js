/* GPapers para el navegador: proceso de fondo. Lleva el acceso a Google, guarda en Drive, baja los PDF y enciende el icono. */
if (typeof importScripts === 'function' && typeof GP === 'undefined') importScripts('comun.js');   // Chrome (service worker); en Firefox, comun.js va antes en el manifiesto

/* ---- Icono: «+» verde si la página tiene un paper, «PDF» si es un PDF ---- */
B.runtime.onMessage.addListener((m, s, responder) => {
  if (m?.tipo === 'aviso' && s.tab) {
    const t = m.paper ? '+' : m.pdf ? 'PDF' : m.otros > 1 ? String(Math.min(m.otros, 99)) : '';
    B.action.setBadgeText({tabId: s.tab.id, text: t}).catch(() => {});
    if (t) B.action.setBadgeBackgroundColor({tabId: s.tab.id, color: m.paper ? '#2f9e44' : m.pdf ? '#c92a2a' : '#868e96'}).catch(() => {});
    B.action.setTitle({tabId: s.tab.id, title: m.paper ? 'Guardar este paper en GPapers' : m.pdf ? 'Guardar este PDF en GPapers' : m.otros ? `GPapers: ${m.otros} DOI en esta página` : 'GPapers'}).catch(() => {});
    return;
  }
  const f = ORDENES[m?.tipo]; if (!f) return;
  Promise.resolve().then(() => f(m, s)).then(r => responder({ok: true, r}), e => responder({ok: false, error: e?.message || String(e), estado: e?.estado}));
  return true;   // la respuesta llega después
});

/* ---- Acceso a Google ----
   1) El acceso de la última hora, guardado en esta sesión del navegador.
   2) Si en Google Cloud se añadió la dirección de la extensión (ver LEEME), se renueva solo, sin ventanas (identity.launchWebAuthFlow).
   3) Si no, se abre una ventanita de GPapers (navegador/conectar.html): toma el acceso que ya tenga GPapers en este navegador o pide «Entrar con Google». */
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
async function token() { return await tokGuardado() || await tokFlujo(false); }
async function conectar(trabajo) {   // abre la ventanita para entrar; el trabajo pendiente se hace en cuanto llegue el acceso
  if (trabajo) await ses.set({pendiente: trabajo});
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
  const {pendiente} = await ses.get('pendiente'); if (!pendiente) return null;
  await ses.remove('pendiente');
  const aviso = m => tabId && B.tabs.sendMessage(tabId, {tipo: 'estado', ...m}).catch(() => {});
  const marca = async (txt, titulo) => { const [t] = await B.tabs.query({active: true, lastFocusedWindow: true}).catch(() => []); const id = pendiente.items[0]?.tabId || t?.id;
    if (id) { B.action.setBadgeText({tabId: id, text: txt}).catch(() => {}); B.action.setTitle({tabId: id, title: 'GPapers: ' + titulo}).catch(() => {}); } };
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
  const P = pfx(pj), sn = snapName(pj), files = await drvLs(tok, `name = '${sn}' or name = 'gpapers-sync.json' or name contains '${P}d-'`);
  const sf = files.find(f => f.name === sn), lf = !sf && (!pj || pj === 'main') && files.find(f => f.name === 'gpapers-sync.json');
  const {cache = {}} = await B.storage.local.get('cache'), c = cache[pj] || {};
  let w = null, inc = [];
  if (sf) { if (c.ver !== (sf.md5Checksum || sf.modifiedTime)) { const j = await drvJson(tok, sf.id); c.ver = sf.md5Checksum || sf.modifiedTime; c.w = resumen(j.db); c.inc = j.inc || []; } w = c.w; inc = c.inc || []; }
  else if (lf) { const j = await drvJson(tok, lf.id); w = resumen(j.db); }
  let full = w && {papers: w.papers, sections: w.sections, tags: w.tags};
  const ds = files.filter(f => f.name.startsWith(P + 'd-') && !inc.includes(f.name)).sort((a, b) => a.name < b.name ? -1 : 1);
  for (const f of ds) try { const j = await drvJson(tok, f.id); if (j?.patch) full = resumen(syPatch(full || {papers: [], sections: [], tags: []}, j.patch)); } catch (e) {}
  cache[pj] = c; for (const k of Object.keys(cache)) if (k !== pj && Object.keys(cache).length > 6) delete cache[k];
  await B.storage.local.set({cache});
  return full || {papers: [], sections: [], tags: []};
}
const resumen = d => ({papers: (d?.papers || []).map(p => ({id: p.id, doi: normDoi(p.doi), title: p.title || '', pdf: !!p.pdf})),   // solo lo necesario
  sections: (d?.sections || []).map(s => ({id: s.id, name: s.name})), tags: (d?.tags || []).map(t => ({id: t.id, name: t.name}))});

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

/* ---- Guardar: un archivo por paper en la carpeta privada; GPapers lo añade al sincronizar ---- */
async function guardar(trabajo, progreso = () => {}) {
  const tok = await token(); if (!tok) { const e = Error('sin acceso'); e.estado = 401; throw e; }
  const pj = trabajo.pj || 'main', P = pfx(pj), hechos = [], avisos = [];
  for (const [i, it] of trabajo.items.entries()) {
    const id = uid(), n = trabajo.items.length > 1 ? ` (${i + 1} de ${trabajo.items.length})` : '';
    if (it.doi && !it.ref) try { progreso('Buscando los datos del DOI' + n + '…'); it.ref = {csl: await cslDeDoi(it.doi)}; } catch (e) { avisos.push(`${it.doi}: ${e.message}`); continue; }
    let pdf = null;
    if (it.pdf) try {
      progreso('Bajando el PDF' + n + '…'); const blob = await bajarPdf(it.pdf, it.tabId);
      progreso(`Subiendo el PDF a tu Google Drive (${(blob.size / 1048576).toFixed(1)} MB)${n}…`);
      await drvSube(tok, `${P}pdf-w-${id}`, blob, 'application/pdf'); pdf = {name: nombrePdf(it), key: 'w-' + id, size: blob.size};
    } catch (e) { if (e.estado === 401) throw e; avisos.push(e.message); if (!it.ref) continue; }
    progreso('Guardando en GPapers' + n + '…');
    const j = {app: 'gpapers', kind: 'web', v: 1, id, ...(it.ref?.csl ? {csl: it.ref.csl} : {}), ...(it.ref?.bib ? {bib: it.ref.bib} : {}), pdf, note: String(it.nota || '').slice(0, 20000),
      sec: trabajo.sec || '', tag: trabajo.tag || '', reading: trabajo.lectura || '', url: it.url || '', from: 'Navegador', at: new Date().toISOString()};
    await drvSube(tok, `${P}web-${id}.json`, JSON.stringify(j), 'application/json');
    hechos.push(it.ref?.csl?.title || it.titulo || pdf?.name || 'PDF');
  }
  if (!hechos.length) throw Error(avisos.join(' ') || 'No se guardó nada.');
  const ult = await B.storage.local.get('hechos'); await B.storage.local.set({hechos: [...hechos.map(t => ({t, pj, at: Date.now()})), ...(ult.hechos || [])].slice(0, 30)});
  return {n: hechos.length, avisos, texto: (hechos.length === 1 ? `Guardado «${hechos[0].slice(0, 80)}»` : `Guardados ${hechos.length} papers`) + '. GPapers lo añade al sincronizar.' + (avisos.length ? ' ⚠ ' + avisos.join(' ') : '')};
}

/* ---- Órdenes desde la ventana de la extensión y la de conectar ---- */
const ORDENES = {
  async leer(m) {   // los datos del paper de la pestaña
    const tabId = m.tabId;
    try { await B.scripting.executeScript({target: {tabId}, files: ['leer.js']}); const [{result}] = await B.scripting.executeScript({target: {tabId}, func: () => GPLeer()}); return result; }
    catch (e) { const t = await B.tabs.get(tabId).catch(() => null); return {url: t?.url || '', titulo: t?.title || '', csl: null, otros: [], sinAcceso: true, esPdf: /\.pdf(?:$|[?#])/i.test(t?.url || ''), pdf: /\.pdf(?:$|[?#])/i.test(t?.url || '') ? t.url : ''}; }
  },
  csl: m => m.doi ? cslDeDoi(m.doi) : cslDePmid(m.pmid),
  doiDeTitulo: m => doiDeTitulo(m.titulo, m.autor, m.anio),
  async texto(m) { const r = await fetch(m.url, {credentials: 'include'}); if (!r.ok) { const e = Error('error ' + r.status); e.estado = r.status; throw e; } return {url: r.url, texto: await r.text()}; },   // para Google Scholar
  async estado() { const t = await token(); return {conectado: !!t}; },
  async proyectos() { const t = await token(); if (!t) return null; const L = await proyectos(t); await B.storage.local.set({proyectos: L}); return L; },
  async biblioteca(m) { const t = await token(); return t ? biblioteca(t, m.pj) : null; },
  async guardar(m) {
    const t = await token(); if (!t) { await conectar(m.trabajo); return {esperando: true}; }
    return guardar(m.trabajo, texto => B.runtime.sendMessage({tipo: 'progreso', texto}).catch(() => {}));
  },
  conectar: () => conectar(null),
  async tokenWeb(m, s) {   // llega de la ventana de conectar (puente.js)
    if (!m.t) return; await tokPon(m.t, m.segs);
    const r = await hacerPendiente(s.tab?.id).catch(() => null);
    setTimeout(async () => { const {ventana} = await ses.get('ventana'); if (ventana && s.tab?.windowId === ventana) B.windows.remove(ventana).catch(() => {}); }, r ? 2500 : 1200);
    return {pendiente: !!r};
  },
  async desconectar() { await ses.remove(['tok', 'pendiente']); await B.storage.local.remove(['proyectos', 'cache']); return true; },
};

/* ---- Menú del clic derecho: buscar en Google Scholar lo seleccionado ---- */
B.runtime.onInstalled.addListener(() => {
  Promise.resolve(B.contextMenus.removeAll()).then(() => {
    B.contextMenus.create({id: 'scholar', title: 'Buscar «%s» en Google Scholar', contexts: ['selection']});
    B.contextMenus.create({id: 'pdf', title: 'Guardar este PDF en GPapers', contexts: ['link'], targetUrlPatterns: ['*://*/*.pdf', '*://*/*.pdf?*', '*://*/*/pdf/*']});
  });
});
B.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'scholar') B.tabs.create({url: 'https://scholar.google.com/scholar?hl=es&q=' + encodeURIComponent(info.selectionText || ''), index: tab ? tab.index + 1 : undefined});
  if (info.menuItemId === 'pdf') {
    const {pj = 'main'} = await B.storage.local.get('pj'), trabajo = {pj, items: [{pdf: info.linkUrl, tabId: tab?.id, url: info.pageUrl, titulo: ''}]};
    const t = await token(); if (!t) return conectar(trabajo);
    try { await guardar(trabajo); B.action.setBadgeText({tabId: tab.id, text: '✓'}); } catch (e) { B.action.setBadgeText({tabId: tab.id, text: '!'}); B.action.setTitle({tabId: tab.id, title: 'GPapers: ' + e.message}); }
  }
});

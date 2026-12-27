/* GPaper para el navegador: lo que comparten la ventana de la extensión (popup.js) y el proceso de fondo (fondo.js).
   La extensión guarda en la misma carpeta privada de Google Drive que GPaper (appDataFolder, permiso drive.appdata),
   igual que el complemento de Word: deja un archivo por paper (gpapers-web-<id>.json, y el PDF en gpapers-pdf-w-<id>)
   y GPaper lo añade a la biblioteca al sincronizar (js/bandeja.js → webLoad). */
const B = globalThis.browser ?? globalThis.chrome;
const GP = {
  web: 'https://gpaper.es/',   // dónde está GPaper (la página para entrar con Google es <web>navegador/conectar.html)
  apps: ['https://gpaper.es/*', 'https://rmalump.github.io/GPapers/*'],   // pestañas de GPaper: la dirección nueva y la antigua (v1.5.0)
  clientId: '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com',   // el mismo ID de cliente que la app: así se ve la misma carpeta privada
  scope: 'https://www.googleapis.com/auth/drive.appdata',
  // servidor de sesión (el mismo que la app, js/drive.js → SY_CFG.server): entrar una vez y el acceso se renueva solo, sin ventanas. '' = sin servidor
  server: 'https://sesion.gpaper.es',
  idx: 'gpapers-projects.json', pdfMax: 100 * 1048576,
};
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const pfx = pj => !pj || pj === 'main' ? 'gpapers-' : `gpapers-p-${pj}-`;
const snapName = pj => !pj || pj === 'main' ? 'gpapers-snap.json' : `gpapers-p-${pj}-snap.json`;
const normDoi = s => String(s || '').trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').trim().toLowerCase();
const normTit = s => String(s || '').replace(/<[^>]+>/g, '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* ---- Datos de un DOI (cualquier agencia) en CSL-JSON, con doi.org; arXiv y PubMed también ---- */
async function cslDeDoi(doi) {
  const r = await fetch('https://doi.org/' + encodeURI(doi), {headers: {Accept: 'application/vnd.citationstyles.csl+json'}});
  if (!r.ok) throw Error(r.status === 404 ? 'Ese DOI no existe.' : 'doi.org respondió con un error (' + r.status + ').');
  const j = await r.json(); j.DOI = normDoi(j.DOI || doi); delete j.reference; return j;
}
async function cslDePmid(pmid) {
  const r = await fetch(`https://api.ncbi.nlm.nih.gov/lit/ctxp/v1/pubmed/?format=csl&id=${encodeURIComponent(pmid)}`);
  if (!r.ok) throw Error('PubMed respondió con un error (' + r.status + ').'); return r.json();
}
/* Une los datos de la página con los del DOI: mandan los del DOI, la página rellena lo que falta (resumen, PDF, palabras clave) */
function cslUne(pag, doi) {
  if (!doi) return pag; if (!pag) return doi;
  const o = {...pag, ...Object.fromEntries(Object.entries(doi).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)))};
  if (!doi.abstract && pag.abstract) o.abstract = pag.abstract;
  if (pag.type === 'webpage' && doi.type) o.type = doi.type;
  delete o.accessed; if (o.type === 'webpage') o.accessed = pag.accessed;
  return o;
}
/* Busca por título en CrossRef (para lo que no trae DOI, como los resultados de Google Scholar) */
async function doiDeTitulo(titulo, autor, anio) {
  const q = new URLSearchParams({'query.bibliographic': [titulo, autor, anio].filter(Boolean).join(' '), rows: '5', select: 'DOI,title,issued,author,type'});
  const r = await fetch('https://api.crossref.org/works?' + q); if (!r.ok) return '';
  const t = normTit(titulo), ap = normTit(String(autor || '').split(',')[0]), L = (await r.json()).message?.items || [];
  /* Que el título sea igual no basta («Introducción», «Editorial», una reseña que se llama como el libro): si se sabe el autor o el año, tienen que casar; si no, solo un título largo y sin otro igual */
  const casa = x => { const u = normTit(x.title?.[0]), A = (x.author || []).map(a => normTit(a.family || a.name)).filter(Boolean), y = x.issued?.['date-parts']?.[0]?.[0];
    if (!u) return false; const ref = !ap && t.length > u.length + 10 && u.length > 25 && t.includes(u) && A.some(a => t.includes(a));   // lo seleccionado es la referencia entera
    if (!(u === t || (u.length > 20 && t.length > 20 && (u.startsWith(t) || t.startsWith(u))) || ref)) return false;
    if (ap && A.length && !A.some(a => a === ap || a.endsWith(' ' + ap) || ap.endsWith(' ' + a))) return false; if (+anio && y && Math.abs(+anio - y) > 1) return false;
    return ap && A.length ? true : u.length > 20; };
  const ok = L.filter(casa), pre = x => x.type === 'posted-content', art = ok.filter(x => !pre(x)), C = art.length ? art : ok;   // el artículo, antes que su preprint
  return C.length === 1 || C.length && ap ? normDoi(C[0].DOI) : '';
}
/* Texto corto para mostrar una referencia: «García, López y Pérez (2021)» */
function cslAutores(c) {
  const a = (c.author || []).map(x => x.family || x.literal || x.given || '').filter(Boolean);
  return a.length > 3 ? a.slice(0, 2).join(', ') + yOtros() : a.length > 1 ? a.slice(0, -1).join(', ') + (uiEn() ? ' and ' : ' y ') + a.at(-1) : a[0] || '';
}
const yOtros = () => uiEn() ? ' et al.' : ' y otros';
const cslAnio = c => c?.issued?.['date-parts']?.[0]?.[0] || (String(c?.issued?.raw || '').match(/\d{4}/) || [''])[0] || '';
const TIPOS = {'article-journal': 'Artículo', article: 'Preprint', 'paper-conference': 'Congreso', chapter: 'Capítulo', book: 'Libro', thesis: 'Tesis', report: 'Informe', dataset: 'Datos',
  webpage: 'Página web', 'post-weblog': 'Blog', 'article-newspaper': 'Prensa', 'article-magazine': 'Revista', standard: 'Norma', patent: 'Patente', software: 'Software'};

/* ---- Google Drive (carpeta privada de la app) ---- */
async function drv(tok, ruta, o = {}) {
  const r = await fetch('https://www.googleapis.com' + ruta, {...o, cache: 'no-store', headers: {Authorization: 'Bearer ' + tok, ...o.headers}});
  if (!r.ok) { const e = Error('Google Drive respondió con un error (' + r.status + ').'); e.estado = r.status; throw e; }
  return r;
}
async function drvLs(tok, q) {
  const out = []; let pt = '';
  do { const j = await (await drv(tok, '/drive/v3/files?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,size,md5Checksum,modifiedTime)&q=' + encodeURIComponent(q) + (pt ? '&pageToken=' + encodeURIComponent(pt) : ''))).json();
    out.push(...(j.files || [])); pt = j.nextPageToken; } while (pt);
  return out;
}
async function drvJson(tok, id) {
  const b = new Uint8Array(await (await drv(tok, `/drive/v3/files/${id}?alt=media`)).arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());   // la copia completa va comprimida
  return JSON.parse(new TextDecoder().decode(b));
}
async function drvSube(tok, name, body, type) {   // archivo nuevo en la carpeta privada; los grandes (PDF), con subida reanudable
  if (body instanceof Blob && body.size > 4 * 1048576) {
    const r = await drv(tok, '/upload/drive/v3/files?uploadType=resumable&fields=id', {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type}, body: JSON.stringify({name, parents: ['appDataFolder']})});
    const loc = r.headers.get('Location'); if (!loc) throw Error('Google Drive no dio dónde subir el archivo.');
    const u = await fetch(loc, {method: 'PUT', headers: {'Content-Type': type}, body}); if (!u.ok) { const e = Error('No se pudo subir el PDF (' + u.status + ').'); e.estado = u.status; throw e; }
    return u.json();
  }
  const bd = 'gp' + uid(), meta = JSON.stringify({name, parents: ['appDataFolder']});
  const cuerpo = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${bd}\r\nContent-Type: ${type}\r\n\r\n`, body, `\r\n--${bd}--`]);
  return (await drv(tok, '/upload/drive/v3/files?uploadType=multipart&fields=id', {method: 'POST', headers: {'Content-Type': 'multipart/related; boundary=' + bd}, body: cuerpo})).json();
}
/* Los parches de la sincronización (copia de syPatch, js/drive.js), para leer la biblioteca al día: copia completa + cambios sueltos */
const SY_KEY = {papers: e => e.id, ann: e => e.id, inbox: e => e.id, tags: e => e.id, sections: e => e.id, orders: e => e.id, posSaves: e => e.id, notes: e => e.id, customTypes: e => e.id, customStyles: e => e.id, templates: e => e.id, trash: t => t.paper && t.paper.id};
const syIsObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function syPatch(a, p, f) {
  if ('$' in p) return structuredClone(p.$);
  if (p.l) {
    const key = SY_KEY[f] || (e => e.id), M = new Map((Array.isArray(a) ? a : []).filter(e => e && key(e)).map(e => [key(e), e])), order = [...M.keys()];
    for (const [k, d] of Object.entries(p.l)) { if (d.x) M.delete(k); else if (M.has(k)) M.set(k, syPatch(M.get(k), d)); else if ('$' in d) { M.set(k, structuredClone(d.$)); order.push(k); } }
    return [...new Set([...(p.ord || []), ...order])].filter(k => M.has(k)).map(k => M.get(k));
  }
  if (p.o) { const o = syIsObj(a) ? {...a} : {}; for (const [k, d] of Object.entries(p.o)) { if (d.x) delete o[k]; else o[k] = syPatch(o[k], d, k); } return o; }
  return a;
}

/* ---- Buscadores: la búsqueda en la web de cada uno (clic derecho «Buscar … en» y los que no tienen API abierta) ---- */
const WEBS = {
  scholar: ['Google Scholar', q => `https://scholar.google.com/scholar?hl=${uiEn() ? 'en' : 'es'}&q=` + encodeURIComponent(q)],
  pubmed: ['PubMed', q => 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(q)],
  europepmc: ['Europe PMC', q => 'https://europepmc.org/search?query=' + encodeURIComponent(q)],
  semantic: ['Semantic Scholar', q => 'https://www.semanticscholar.org/search?q=' + encodeURIComponent(q)],
  openalex: ['OpenAlex', q => 'https://openalex.org/works?search=' + encodeURIComponent(q)],
  crossref: ['CrossRef', q => 'https://search.crossref.org/search/works?from_ui=yes&q=' + encodeURIComponent(q)],
  arxiv: ['arXiv', q => 'https://arxiv.org/search/?searchtype=all&query=' + encodeURIComponent(q)],
  doaj: ['DOAJ (acceso abierto)', q => 'https://doaj.org/search/articles?source=' + encodeURIComponent(JSON.stringify({query: {query_string: {query: q, default_operator: 'AND'}}}))],
  dialnet: ['Dialnet', q => 'https://dialnet.unirioja.es/buscar/documentos?querysDismax.DOCUMENTAL_TODO=' + encodeURIComponent(q)],
  scielo: ['SciELO', q => `https://search.scielo.org/?lang=${uiEn() ? 'en' : 'es'}&q=` + encodeURIComponent(q)],
  redalyc: ['Redalyc', q => 'https://www.redalyc.org/busquedaArticuloFiltros.oa?q=' + encodeURIComponent(q)],
  base: ['BASE', q => 'https://www.base-search.net/Search/Results?lookfor=' + encodeURIComponent(q)],
  core: ['CORE', q => 'https://core.ac.uk/search?q=' + encodeURIComponent(q)],
  books: ['Google Libros', q => 'https://www.google.com/search?tbm=bks&q=' + encodeURIComponent(q)],
  researchgate: ['ResearchGate', q => 'https://www.researchgate.net/search/publication?q=' + encodeURIComponent(q)],
};

/* ---- OpenAlex: el PDF gratuito (los datos de Unpaywall) y si el paper está retractado ---- */
async function oaInfo(doi) {
  try { const r = await fetch(`https://api.openalex.org/works/doi:${encodeURIComponent(normDoi(doi))}?select=best_oa_location,locations,is_retracted`); if (!r.ok) return {};
    const j = await r.json(), pdf = j.best_oa_location?.pdf_url || (j.locations || []).find(l => l.is_oa && l.pdf_url)?.pdf_url || '';
    return {pdf, retractado: !!j.is_retracted}; } catch (e) { return {}; }
}
/* ---- La cita con formato (v1.8): la hace el motor de GPaper (motor.js), con tu estilo principal y sus Detalles. Los ajustes llegan de GPaper
   (abierto en este navegador o por Drive) y se guardan aquí en «cit». Harvard no está en GPaper: ese lo sigue dando doi.org ---- */
const ESTILOS_DOI = {'doi:harvard-cite-them-right': 'Harvard (de doi.org)'};
const ESTILOS_ANTES = {'modern-language-association': 'mla', 'chicago-author-date': 'chicago_af', 'harvard-cite-them-right': 'doi:harvard-cite-them-right', 'iso690-author-date-es': 'une_nf'};   // los nombres de la 1.7 y anteriores
const estiloDe = e => ESTILOS_ANTES[e] || e || '';   // '' = el estilo principal de GPaper
const citAjustes = d => { const s = d || {}; return {mainStyle: s.mainStyle || '', export: s.export || {}, customStyles: s.customStyles || [], customTypes: s.customTypes || [], citeFmt: s.citeFmt || 'word', citePg: s.citePg !== false}; };
async function motorAlDia() { const {cit} = await B.storage.local.get('cit'); GPMotor.pon({...cit, export: {lang: uiEn() ? 'en' : 'es', ...cit?.export}}); }   // sin ajustes de GPaper, las citas en el idioma de la extensión
async function citaDe(c, estilo = '') {   // → {texto, html}
  await motorAlDia(); const e = estiloDe(estilo);
  if (ESTILOS_DOI[e]) {
    if (!c?.DOI) throw Error('Harvard lo da doi.org y esta referencia no tiene DOI. Elige otro estilo.');
    const r = await fetch('https://doi.org/' + encodeURI(c.DOI), {headers: {Accept: `text/x-bibliography; style=${e.slice(4)}; locale=${uiEn() ? 'en-GB' : 'es-ES'}`}}), t = r.ok ? (await r.text()).replace(/\s+/g, ' ').trim() : '';
    if (!t || /^</.test(t)) throw Error('doi.org no ha dado la cita en Harvard.'); return {texto: t, html: esc(t)};
  }
  return GPMotor.cita(c || {}, e);
}
const opcionesEstilo = e => { e = estiloDe(e); const p = GPMotor.principal(); return `<option value=""${e ? '' : ' selected'}>El de GPaper: ${esc(GPMotor.nombre(p))}</option>` + GPMotor.opciones(e || p).replace(/ selected/g, m => e && !ESTILOS_DOI[e] ? m : '') + `<optgroup label="Otros">${Object.entries(ESTILOS_DOI).map(([k, v]) => `<option value="${k}"${k === e ? ' selected' : ''}>${v}</option>`).join('')}</optgroup>`; };
/* ---- v1.8: GPaper en este ordenador: abierto desde un archivo (file://…/index.html) o desde localhost. Solo cuenta si lo has aceptado en la ventana ---- */
const esLocal = u => /^(file:\/\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/)/i.test(u || '');
const sinCola = u => String(u || '').split(/[?#]/)[0];
const esOficial = u => /^https:\/\/(gpaper\.es|rmalump\.github\.io\/GPapers)\//.test(u || '');
async function esMiApp(u) { if (esOficial(u)) return true; if (!esLocal(u)) return false; const {locales = []} = await B.storage.local.get('locales'); return locales.includes(sinCola(u)); }

/* ---- v1.8: ¿hay una versión nueva? La extensión se instala a mano: lo mira como mucho una vez al día, al abrir la ventana (⚙ para quitarlo) ---- */
const masNueva = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function versionNueva() {
  const m = B.runtime.getManifest(), {verVista = {}, verAviso = true} = await B.storage.local.get(['verVista', 'verAviso']); if (!verAviso || m.update_url) return '';   // de una tienda: se actualiza sola
  let v = verVista.v || ''; if (Date.now() - (verVista.at || 0) > 864e5) { try { const r = await fetch(GP.web + 'versiones.json', {cache: 'no-store'}); if (r.ok) v = String((await r.json()).extension || ''); } catch (e) {} await B.storage.local.set({verVista: {v, at: Date.now()}}); }
  return /^\d+(\.\d+){1,2}$/.test(v) && masNueva(v, m.version) ? v : '';
}
/* ---- Proxy de la biblioteca (EZproxy y parecidos): https://proxy.uni.es/login?url=  o con {url} donde va la dirección ---- */
const conProxy = (p, u) => {
  if (p.includes('{host}')) { try { const x = new URL(u); return p.replace('{host}', x.hostname.replace(/-/g, '--').replace(/\./g, '-')) + x.pathname + x.search + x.hash; } catch (e) { return u; } }   // proxy que reescribe el nombre (www-revista-com.proxy.uni.es)
  return p.includes('{url}') ? p.replace('{url}', encodeURIComponent(u)) : p + u;
};
/* v1.3: reconocer el proxy de la biblioteca en una dirección que visitas (EZproxy, OpenAthens y parecidos): «…/login?url=» o el nombre reescrito */
function proxyDe(u) {
  let x; try { x = new URL(u); } catch (e) { return ''; } if (x.protocol !== 'https:' && x.protocol !== 'http:') return '';
  const h = x.hostname, esProxy = /(^|[.-])(ez)?proxy|ezp|openathens|\.idm\.oclc\.org$|biblioproxy|bibproxy|accesobib|recursos/i;
  if (/\/login$/i.test(x.pathname) && /^https?:/i.test(x.searchParams.get('url') || x.searchParams.get('qurl') || '') && esProxy.test(h)) return `${x.origin}${x.pathname}?url=`;
  const m = h.match(/^((?:[a-z0-9]+-)+[a-z]{2,})\.((?:[a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,})$/i);
  if (m && esProxy.test(m[2]) && m[1].includes('-')) return `${x.protocol}//{host}.${m[2]}`;
  return '';
}

/* ---- Un .bib o un .ris con varias referencias → una por elemento ---- */
function trocear(texto, tipo) {
  if (tipo === 'bib') { const P = [...texto.matchAll(/@(\w+)\s*\{/g)].filter(m => !/^(comment|preamble|string)$/i.test(m[1])).map(m => m.index); return P.map((p, i) => texto.slice(p, P[i + 1] ?? texto.length).trim()).filter(Boolean); }
  return texto.split(/^ER  -.*$/m).map(x => x.trim()).filter(x => /^TY  - /m.test(x)).map(x => x + '\nER  - ');
}
const tipoFichero = (url, texto) => /^\s*@\w+\s*\{/.test(texto) ? 'bib' : /^\s*TY  - /m.test(texto) ? 'ris' : '';
/* Secciones de GPaper en árbol (desde la v40.59 una sección puede estar dentro de otra, hasta 5 niveles): [{id, name, d}], cada nivel por orden alfabético.
   Sin las ocultas en toda la app (GPaper 40.60) ni lo que tienen dentro */
function arbolSecs(L) {
  const S = Array.isArray(L) ? L : [], by = new Map(S.map(s => [s.id, s])), kids = new Map(), out = [], vistos = new Set();
  for (const s of S) { const p = s.parentId && by.has(s.parentId) && s.parentId !== s.id ? s.parentId : ''; (kids.get(p) || kids.set(p, []).get(p)).push(s); }
  const ord = a => [...a].sort((x, y) => String(x.name).localeCompare(String(y.name), 'es'));
  const va = (p, d) => { for (const s of ord(kids.get(p) || [])) { if (vistos.has(s.id)) continue; vistos.add(s.id); if (s.hide === 'all') { secDescV(s.id); continue; } out.push({id: s.id, name: s.name, d: Math.min(d, 4)}); va(s.id, d + 1); } };
  const secDescV = id => { for (const k of kids.get(id) || []) if (!vistos.has(k.id)) { vistos.add(k.id); secDescV(k.id); } };   // lo de dentro de una oculta, tampoco
  va('', 0); for (const s of ord(S)) if (!vistos.has(s.id)) { vistos.add(s.id); out.push({id: s.id, name: s.name, d: 0}); va(s.id, 1); }   // en un bucle: arriba
  return out;
}

/* v1.10.2: lo seleccionado en la pestaña, esté donde esté: en la página, en un marco (iframe), en un campo de texto o en el visor de PDF de Chrome y Edge */
function selLee() {   // se ejecuta dentro de la página: no puede usar nada de fuera
  const limpia = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
  if (document.contentType === 'application/pdf') return new Promise(ok => {   // el visor de Chrome va en un marco dentro de un shadow root cerrado; responde con su selección si se le pide
    let raiz = null; try { raiz = chrome.dom.openOrClosedShadowRoot(document.body); } catch (e) {}
    const v = raiz?.querySelector('iframe, embed') || document.querySelector('embed'), fin = t => { clearTimeout(reloj); removeEventListener('message', oye); ok(limpia(t)); };
    const oye = e => { if (typeof e.data?.selectedText === 'string') fin(e.data.selectedText); }, reloj = setTimeout(fin, 800, '');
    addEventListener('message', oye);
    try { (v.contentWindow || v).postMessage({type: 'getSelectedText'}, '*'); } catch (e) { fin(''); }
  });
  let a = document.activeElement, s = getSelection?.();
  while (a?.shadowRoot?.activeElement) { s = a.shadowRoot.getSelection?.() || s; a = a.shadowRoot.activeElement; }
  if (a?.type === 'password') return '';
  if (/^(TEXTAREA|INPUT)$/.test(a?.tagName)) try { const t = limpia(a.value.slice(a.selectionStart, a.selectionEnd)); if (a.selectionStart !== null && t) return t; } catch (e) {}
  return limpia(s) || (s?.rangeCount && !s.isCollapsed ? limpia(s.getRangeAt(0)) : '');   // con user-select:none (el visor de GPaper en el móvil), la selección da '' pero su rango no
}
async function seleccionDe(tabId) {
  const lee = todos => Promise.race([B.scripting.executeScript({target: {tabId, ...(todos ? {allFrames: true} : {})}, func: selLee}), new Promise(ok => setTimeout(ok, 1500, []))]).then(L => (L || []).map(x => x?.result).find(Boolean) || '').catch(() => '');
  const marcos = lee(true); return await lee(false) || marcos;   // manda la página; un marco que no contesta no la retrasa
}

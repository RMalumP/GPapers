/* GPapers para el navegador: lo que comparten la ventana de la extensión (popup.js) y el proceso de fondo (fondo.js).
   La extensión guarda en la misma carpeta privada de Google Drive que GPapers (appDataFolder, permiso drive.appdata),
   igual que el complemento de Word: deja un archivo por paper (gpapers-web-<id>.json, y el PDF en gpapers-pdf-w-<id>)
   y GPapers lo añade a la biblioteca al sincronizar (js/bandeja.js → webLoad). */
const B = globalThis.browser ?? globalThis.chrome;
const GP = {
  web: 'https://rmalump.github.io/GPapers/',   // dónde está GPapers (la página para entrar con Google es <web>navegador/conectar.html)
  clientId: '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com',   // el mismo ID de cliente que la app: así se ve la misma carpeta privada
  scope: 'https://www.googleapis.com/auth/drive.appdata',
  idx: 'gpapers-projects.json', pdfMax: 100 * 1048576,
};
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const pfx = pj => !pj || pj === 'main' ? 'gpapers-' : `gpapers-p-${pj}-`;
const snapName = pj => !pj || pj === 'main' ? 'gpapers-snap.json' : `gpapers-p-${pj}-snap.json`;
const normDoi = s => String(s || '').trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').trim().toLowerCase();
const normTit = s => String(s || '').replace(/<[^>]+>/g, '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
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
  const q = new URLSearchParams({'query.bibliographic': [titulo, autor, anio].filter(Boolean).join(' '), rows: '3', select: 'DOI,title,issued'});
  const r = await fetch('https://api.crossref.org/works?' + q); if (!r.ok) return '';
  const t = normTit(titulo), L = (await r.json()).message?.items || [];
  const it = L.find(x => { const u = normTit(x.title?.[0]); return u && (u === t || (u.length > 20 && (u.startsWith(t) || t.startsWith(u)))); });
  return it ? normDoi(it.DOI) : '';
}
/* Texto corto para mostrar una referencia: «García, López y Pérez (2021)» */
function cslAutores(c) {
  const a = (c.author || []).map(x => x.family || x.literal || x.given || '').filter(Boolean);
  return a.length > 3 ? a.slice(0, 2).join(', ') + ' y otros' : a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a.at(-1) : a[0] || '';
}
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
  scholar: ['Google Scholar', q => 'https://scholar.google.com/scholar?hl=es&q=' + encodeURIComponent(q)],
  pubmed: ['PubMed', q => 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(q)],
  europepmc: ['Europe PMC', q => 'https://europepmc.org/search?query=' + encodeURIComponent(q)],
  semantic: ['Semantic Scholar', q => 'https://www.semanticscholar.org/search?q=' + encodeURIComponent(q)],
  openalex: ['OpenAlex', q => 'https://openalex.org/works?search=' + encodeURIComponent(q)],
  crossref: ['CrossRef', q => 'https://search.crossref.org/search/works?from_ui=yes&q=' + encodeURIComponent(q)],
  arxiv: ['arXiv', q => 'https://arxiv.org/search/?searchtype=all&query=' + encodeURIComponent(q)],
  doaj: ['DOAJ (acceso abierto)', q => 'https://doaj.org/search/articles?source=' + encodeURIComponent(JSON.stringify({query: {query_string: {query: q, default_operator: 'AND'}}}))],
  dialnet: ['Dialnet', q => 'https://dialnet.unirioja.es/buscar/documentos?querysDismax.DOCUMENTAL_TODO=' + encodeURIComponent(q)],
  scielo: ['SciELO', q => 'https://search.scielo.org/?lang=es&q=' + encodeURIComponent(q)],
  redalyc: ['Redalyc', q => 'https://www.redalyc.org/busquedaArticuloFiltros.oa?q=' + encodeURIComponent(q)],
  base: ['BASE', q => 'https://www.base-search.net/Search/Results?lookfor=' + encodeURIComponent(q)],
  core: ['CORE', q => 'https://core.ac.uk/search?q=' + encodeURIComponent(q)],
  books: ['Google Libros', q => 'https://www.google.com/search?tbm=bks&q=' + encodeURIComponent(q)],
  researchgate: ['ResearchGate', q => 'https://www.researchgate.net/search/publication?q=' + encodeURIComponent(q)],
};

'use strict';
/* ===== Relaciones automáticas y con contenido (v0.41) =====
   1 · Datos de cada relación (p.relMeta, ver relMetaClean en js/modelo.js): de dónde salió (a mano, del PDF, de OpenAlex, de Word o una sugerencia),
       si el emparejamiento es dudoso, el tipo («amplía», «critica»…, o «versiones del mismo trabajo» en relacionados), una nota y las páginas
       donde el PDF lo cita. Las propuestas que descartas quedan en p.relNo y no vuelven a salir.
   2 · Emparejar una referencia escrita (la bibliografía de un PDF) con un paper de la biblioteca, con nivel de confianza (relMatch).
   3 · La bibliografía de cada PDF se lee una vez y se guarda en este navegador (IndexedDB «lcbib:<clave del PDF>», con la huella del PDF):
       al abrirlo en el visor completo, o con «Buscar en tus PDF» para toda la biblioteca. Con ella: «cita a» propuestas (o puestas solas),
       el enlace al revés al añadir un paper que tus PDF ya citaban y «Lo que te falta» sin OpenAlex. Opcional: copia en la carpeta oculta de
       Google Drive, en un archivo aparte (gpapers-bibs.json), para no releer los PDF en otro dispositivo.
   4 · Sugerencias de «relacionado» sin internet: referencias en común, citados juntos, mismos autores, palabras en común, citados en el mismo
       documento de Word y versiones del mismo trabajo (preprint y publicado).
   Todo sale en la misma ventana de propuestas (prpOpen): las seguras marcadas, las dudosas sin marcar y con el motivo. */

/* ---- 1 · Datos de cada relación ---- */
const REL_O = {manual: ['✍', 'A mano'], pdf: ['📄', 'Desde el PDF'], oa: ['🌐', 'OpenAlex'], word: ['📝', 'Word'], sug: ['💡', 'Sugerencia']};
const rmKey = (k, id) => (k === 'rel' ? 'r:' : 'c:') + id;
const rmGet = (p, k, id) => p?.relMeta?.[rmKey(k, id)] || null;
const rmToday = () => dayISO();
function rmSet(p, k, id, o) {   // o: campos que cambian (vacío = se quita); null = quita todo. «Relacionado» va en los dos papers
  const put = (x, y) => {
    if (!x) return; const key = rmKey(k, y), cur = x.relMeta?.[key] || {};
    const m = o === null ? {} : {...cur, ...o}; for (const f of Object.keys(m)) if (m[f] === '' || m[f] == null || Array.isArray(m[f]) && !m[f].length) delete m[f];
    if (Object.keys(m).length) (x.relMeta ||= {})[key] = m; else if (x.relMeta) { delete x.relMeta[key]; if (!Object.keys(x.relMeta).length) delete x.relMeta; }
  };
  put(p, id); if (k === 'rel') put(db.papers.find(q => q.id === id), p.id);
}
function rmPrune(p) {   // sin datos de relaciones que ya no existen
  if (p.relMeta) { for (const k of Object.keys(p.relMeta)) { const id = k.slice(2); if (!(k[0] === 'r' ? p.related : p.refTo || []).includes(id)) delete p.relMeta[k]; } if (!Object.keys(p.relMeta).length) delete p.relMeta; }
}
const rnHas = (p, k, id) => !!p?.relNo?.includes(rmKey(k, id));
function rnAdd(p, k, id) { const key = rmKey(k, id); (p.relNo ||= []); if (!p.relNo.includes(key)) p.relNo.push(key); if (p.relNo.length > 300) p.relNo.splice(0, p.relNo.length - 300); }
const rmHas = (a, b) => !!a && !!b && (a.related.includes(b.id) || (a.refTo || []).includes(b.id) || (b.refTo || []).includes(a.id));   // ¿ya hay alguna relación entre los dos?
function relLink(a, b, k, meta) {   // a cita a b (k 'ref') o a y b relacionados (k 'rel'); devuelve true si es nueva. meta: {o, cf, pg, t}
  const p = db.papers.find(x => x.id === a), q = db.papers.find(x => x.id === b); if (!p || !q || a === b) return false;
  const now = new Date().toISOString();
  if (k === 'ref') { if ((p.refTo ||= []).includes(b)) { if (meta?.pg?.length && !rmGet(p, k, b)?.pg) rmSet(p, k, b, {pg: meta.pg}); return false; } p.refTo.push(b); }
  else { if (p.related.includes(b)) return false; p.related.push(b); if (!q.related.includes(a)) q.related.push(a); q.modified = now; logChange(q, 'Relacionado con: ' + shortTxt(p.title)); }
  if (meta) rmSet(p, k, b, {o: meta.o && meta.o !== 'manual' ? meta.o : '', cf: meta.cf === 'media' ? 'media' : '', pg: meta.pg?.slice(0, 50), t: meta.t || '', at: rmToday()});
  p.modified = now; logChange(p, (k === 'ref' ? 'Cita a: ' : 'Relacionado con: ') + shortTxt(q.title) + (meta?.o && REL_O[meta.o] ? ` (${REL_O[meta.o][1].toLowerCase()})` : ''));
  return true;
}
function relUnlink(a, b, k) {   // quita la relación y sus datos
  const p = db.papers.find(x => x.id === a), q = db.papers.find(x => x.id === b); if (!p) return false;
  rmSet(p, k, b, null);
  if (k === 'ref') { if (!(p.refTo || []).includes(b)) return false; p.refTo = p.refTo.filter(x => x !== b); }
  else { if (!p.related.includes(b)) return false; p.related = p.related.filter(x => x !== b); if (q) { q.related = q.related.filter(x => x !== a); q.modified = new Date().toISOString(); logChange(q, 'Relación quitada: ' + shortTxt(p.title)); } }
  p.modified = new Date().toISOString(); logChange(p, 'Relación quitada: ' + shortTxt(q?.title)); return true;
}

/* ---- 2 · Emparejar una referencia con la biblioteca ---- */
const RM_SW = new Set('the and for with from that this into over under between within without about their there these those which while when where what using based study studies analysis effect effects review through toward towards among some more than also other only such both each into upon los las del con por para una unos unas como sobre entre desde hacia hasta segun sin que sus este esta estos estas otro otra otros otras mas muy cuando donde analisis estudio estudios efecto efectos revision nuevo nueva nuevas nuevos'.split(' '));
const rmToks = s => normTitle(s).split(' ').filter(w => w.length > 3 && !RM_SW.has(w) && !/^\d+$/.test(w));
const rmSurOf = a => { const s = String(a || '').trim(); const part = s.includes(',') ? s.split(',')[0] : s.split(/\s+/).pop(); const W = normTitle(part).split(' ').sort((x, y) => y.length - x.length); return W[0]?.length > 1 || /[^\u0000-\u024f]/.test(W[0] || '') ? W[0] : ''; };
const rmArx = s => (/arxiv[.:\s/]*(?:abs\/)?(\d{4}\.\d{4,5})/i.exec(String(s || '')) || [])[1] || '';
const RM_INFO = new WeakMap();
function rmInfo(p) {   // lo que hace falta de un paper para emparejarlo (se rehace si cambia)
  const sig = [p.title, p.authors[0], p.year, p.doi, p.url, p.type].join('\u0001'), c = RM_INFO.get(p); if (c && c.sig === sig) return c;
  const t = normTitle(p.title), mainRaw = String(p.title || '').split(/[:.?!]\s/)[0], main = normTitle(mainRaw), law = /legislacion|jurisprudencia/.test(p.type) && (/(\d{1,5})\s*\/\s*(\d{4})/.exec(p.title || '') || [])[0];
  const o = {sig, t, main: main !== t && main.split(' ').length >= 3 ? main : '', few: t.length < 40 && t.split(' ').length < 5, rx: t && t.length < 40 && t.split(' ').length < 5 ? new RegExp('(?:^|[.,;:?!)(\\]"“”«»。，、：；（）《》]\\s*)' + rxEsc(norm(cleanText(p.title)).replace(/\s+/g, ' ').replace(/[.?!]+$/, '').trim()) + '\\s*(?:$|[.,;:?!(\\["“”«»。，、：；（）《》])') : null, tok: [...new Set(rmToks(p.title))], sur: rmSurOf(p.authors[0]), y: p.year ? String(p.year) : '', doi: normDoi(p.doi), ax: rmArx(p.doi + ' ' + p.url), law: law ? ' ' + normTitle(law) + ' ' : ''};
  RM_INFO.set(p, o); return o;
}
function relMatch(s, L = db.papers) {   // {p, cf: 'alta' | 'media', why} o null
  s = String(s || ''); const n = ' ' + normTitle(s) + ' ', W = new Set(n.trim().split(' ')), d = vxDoiIn(s), ns = d || /10\s?\./.test(s) ? s.toLowerCase().replace(/\s+/g, '') : '', nj = n.replace(/ /g, ''), ax = rmArx(s), yrs = new Set((s.match(/(?<!\d)(1[5-9]|20)\d{2}(?!\d)/g) || [])), raw = norm(cleanText(s)).replace(/\s+/g, ' ');
  let best = null;
  for (const p of L) {
    const x = rmInfo(p); let sc = 0, why = '';
    if (d && x.doi === d || ns && x.doi.length > 10 && (at => at >= 0 && !/[a-z\d]/.test(ns[at + x.doi.length] || ''))(ns.indexOf(x.doi))) { sc = 10; why = 'mismo DOI'; }
    else if (ax && x.ax === ax) { sc = 10; why = 'mismo arXiv'; }
    else if (x.law && n.includes(x.law)) { sc = 8; why = 'mismo número y año'; }
    else if (x.rx && x.t.length < 15) {   // un título muy corto («Memoria», «心理学»): entre signos, con su autor y su año
      if (x.sur && W.has(x.sur) && x.y && yrs.has(x.y) && x.rx.test(raw)) { sc = 6; why = 'título corto, autor y año'; } }
    else if (x.t.length >= 12) {
      const sur = !!x.sur && W.has(x.sur), yr = !!x.y && yrs.has(x.y);
      if (x.few && n.includes(' ' + x.t + ' ')) { const at = n.indexOf(' ' + x.t + ' '), pre = sur && n.lastIndexOf(' ' + x.sur + ' ', at) >= 0; sc = pre && yr ? 9 : pre ? 6 : 0; why = 'título, autor' + (yr ? ' y año' : '');
        if (!x.sur && x.rx.test(raw)) { sc = yr ? 6 : 5; why = yr ? 'título, año' : 'solo el título'; } }   // pocas palabras: puede ser el nombre de la revista («Cognitive Neuroscience»); hace falta su autor delante
      else if (x.t.length >= 15 && n.includes(' ' + x.t + ' ') || x.t.length >= 25 && nj.includes(x.t.replace(/ /g, ''))) { sc = sur && yr ? 9 : sur || yr ? 8.5 : 6; why = sur || yr ? 'título, ' + (sur ? 'autor' : 'año') : 'solo el título'; }
      else if (x.main.length >= 20 && n.includes(' ' + x.main + ' ')) { sc = sur && yr ? 8 : sur || yr ? 6 : 0; why = 'título sin el subtítulo' + (sur && yr ? ', autor y año' : ''); }
      else if (x.tok.length >= 4) { const hit = x.tok.filter(w => W.has(w)).length / x.tok.length;
        if (hit >= .8 && sur && yr) { sc = 7; why = 'casi todo el título, autor y año'; } else if (hit >= .7 && sur && yr) { sc = 6; why = 'buena parte del título, autor y año'; } else if (hit >= .85 && (sur || yr)) { sc = 5; why = 'casi todo el título y ' + (sur ? 'el autor' : 'el año'); } }
    }
    if (sc && (!best || sc > best.sc || sc === best.sc && x.t.length > best.l)) best = {p, sc, why, l: x.t.length};   // a igualdad, el título más largo: el corto puede ser solo una parte del otro
  }
  return best && best.sc >= 5 ? {p: best.p, cf: best.sc >= 7 ? 'alta' : 'media', why: best.why} : null;
}

/* ---- 3 · Bibliografías de los PDF, guardadas en este navegador ---- */
const RB_RANGE = () => IDBKeyRange.bound('lcbib:', 'lcbib:\uffff');
const rbKeyOf = src => src?.kind === 'paper' ? pdfKey(src.id, src.n || 1) : null;
const rbOk = e => !!e && e.v === 1 && typeof e.pid === 'string' && Array.isArray(e.refs);
const RB_RV = 5;   // versión del lector de bibliografías (sube cuando lee mejor: las guardadas con una anterior se releen al abrir el PDF)
async function rbCached(src, doc) {   // la bibliografía ya leída de ese PDF (misma huella), o null
  const k = rbKeyOf(src); if (!k) return null;
  const r = await idb('readonly', st => st.get('lcbib:' + k)).catch(() => null), fp = doc?.fingerprints?.[0] || '';
  return rbOk(r) && (r.rv || 1) >= RB_RV && (!fp || !r.fp || r.fp === fp) ? r : null;   // v0.42: leída con el lector de antes (sin columnas múltiples): se vuelve a leer
}
async function rbPut(src, name, fp, refs) {
  const k = rbKeyOf(src); if (!k) return;
  const e = {v: 1, rv: RB_RV, pid: src.id, n: src.n || 1, name: String(name || ''), fp: fp || '', at: new Date().toISOString(),
    refs: refs.slice(0, 600).map(r => ({...(r.n != null ? {n: r.n} : {}), s: String(r.s).slice(0, 900), i: r.i | 0, y: Math.round(r.y) || 0, ...(r.x != null ? {x: Math.round(r.x) || 0} : {}), ...(r.pg?.length ? {pg: r.pg.slice(0, 50)} : {})}))};
  await idb('readwrite', st => st.put(e, 'lcbib:' + k)).catch(() => {});
}
async function rbAll(any) {   // Map clave → bibliografía guardada (solo de los papers de este proyecto, salvo any)
  const M = new Map(), ids = new Set(db.papers.map(p => p.id));
  try { const [ks, vs] = await Promise.all([idb('readonly', st => st.getAllKeys(RB_RANGE())), idb('readonly', st => st.getAll(RB_RANGE()))]);
    ks.forEach((k, i) => { const e = vs[i]; if (rbOk(e) && (any || ids.has(e.pid))) M.set(k.slice(6), e); }); } catch (e) {}
  return M;
}
function rbCalls(refs, pages, upTo) {   // en qué páginas se cita cada referencia: «[12]», «[3, 5–7]» o «García (2020)», «(García et al., 2020)»
  const P = pages.slice(0, Math.max(1, upTo ?? pages.length)), numd = refs.filter(r => r.n != null).length >= 3, by = new Map();
  refs.forEach(r => { r.pg = []; });
  if (numd) {
    refs.forEach(r => by.set(r.n, r));
    P.forEach((t, i) => { for (const m of String(t).matchAll(/\[(\d{1,4}(?:\s*[,;–-]\s*\d{1,4})*)\]/g)) {
      const ns = new Set(); for (const part of m[1].split(/[,;]/)) { const [a, b] = part.split(/[–-]/).map(x => +x.trim()); if (b && b > a && b - a <= 30) for (let k = a; k <= b; k++) ns.add(k); else if (a) ns.add(a); }
      for (const k of ns) { const r = by.get(k); if (r && !r.pg.includes(i + 1)) r.pg.push(i + 1); } } });
  } else {
    const N = P.map(t => norm(String(t)));
    refs.forEach(r => {
      const s = r.s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''), sur = norm(s.split(/[,(]/)[0]).trim().split(/\s+/).pop()?.replace(/[^a-z'’-]/g, ''), y = (/\b(1[5-9]|20)\d{2}[a-z]?\b/.exec(s) || [])[0];
      if (!sur || sur.length < 3 || !y) return;
      const rx = new RegExp(`\\b${rxEsc(sur)}\\b[^.;()]{0,60}?\\(?\\s*${y}\\b`);
      N.forEach((t, i) => { if (rx.test(t)) r.pg.push(i + 1); });
    });
  }
  refs.forEach(r => { if (!r.pg.length) delete r.pg; });
  return refs;
}
async function rbPagesOf(key, name, doc, alive) {   // el texto de cada página: el guardado para buscar (js/textos.js) o se saca ahora (y se guarda)
  const r = await idb('readonly', st => st.get('pdftx:' + key)).catch(() => null); if (r?.name === name && Array.isArray(r.pages)) return r.pages;
  const pages = await txFromPdfDoc(doc, alive); txPut(key, name, pages); return pages;
}
async function rbFromDoc(doc) {   // un PDF abierto con PDF.js (sin el visor) → su bibliografía
  const colsAt = async i => { const pg = await doc.getPage(i + 1), v = pg.getViewport({scale: 1}), tc = await pg.getTextContent(); const B = vxColsOf(vxLinesTc(tc, v), v.width); pg.cleanup(); return B; };
  const C = new Map(), cols = async i => { if (!C.has(i)) C.set(i, await colsAt(i)); return C.get(i); }, links = await lcLinksOf(doc, doc.numPages), refs = await lcBibRead(doc.numPages, cols, () => true, links);
  if (refs.length) { const c = await lcCitesRead(doc.numPages, cols, refs, {links}).catch(() => null); if (c) for (const [k, v] of lcBy(c.pages)) refs[k].cp = [...new Set(v.map(x => x.i + 1))]; }   // en qué páginas se cita (con los enlaces, los volados y las partidas entre líneas)
  return refs;
}
function rbProps(pid, refs) {   // «cita a» que faltan: lo que el PDF de pid cita y está en tu biblioteca
  const P = db.papers.find(p => p.id === pid); if (!P) return [];
  const out = new Map();
  for (const r of refs) { const m = relMatch(r.s); if (!m || m.p.id === pid || (P.refTo || []).includes(m.p.id) || rnHas(P, 'ref', m.p.id)) continue;
    const o = out.get(m.p.id); if (!o || o.cf === 'media' && m.cf === 'alta') out.set(m.p.id, {a: pid, b: m.p.id, k: 'ref', o: 'pdf', cf: m.cf, why: m.why, pg: r.pg, s: r.s}); }
  return [...out.values()];
}
const relPdfMode = () => ['ask', 'auto', 'off'].includes(db.settings.relPdf) ? db.settings.relPdf : 'ask';
function rbOffer(props, title, intro, what) {   // según Configuración: preguntar, enlazar solas las seguras o nada
  if (!props.length || relPdfMode() === 'off') return;
  const hi = props.filter(x => x.cf === 'alta'), lo = props.filter(x => x.cf !== 'alta');
  if (relPdfMode() === 'auto' && hi.length) {
    relApply(hi); toast(tr(`${hi.length === 1 ? 'Enlazada 1 relación' : `Enlazadas ${hi.length} relaciones`} «cita a» ${what}.`) + (lo.length ? ' ' + tr(lo.length === 1 ? 'Hay 1 dudosa por revisar.' : `Hay ${lo.length} dudosas por revisar.`) : ''),
      [{t: 'Deshacer', fn: undo}, ...lo.length ? [{t: 'Revisar', fn: () => prpOpen(lo, title, intro)}] : []], 9000);
    return;
  }
  toast(intro, [{t: 'Revisar', fn: () => prpOpen(props, title, intro)}, ...hi.length ? [{t: hi.length === props.length ? 'Enlazar' : `Enlazar las seguras (${hi.length})`, fn: () => { relApply(hi); toast(`${hi.length === 1 ? 'Enlazada 1 relación' : `Enlazadas ${hi.length} relaciones`}.`, [{t: 'Deshacer', fn: undo}], 6000); }}] : []], 14000);
}
function rbAfterOpen(gen) {   // el visor completo acaba de abrir el PDF de un paper: su bibliografía (una vez) y las «cita a» que faltan
  const src = VW.src; if (src?.kind !== 'paper' || !vfOn('relpdf')) return;
  setTimeout(async () => {
    if (gen !== VW.gen || !VW.doc) return; const alive = () => gen === VW.gen;
    let c = await rbCached(src, VW.doc); if (!alive()) return;
    if (!c) { const refs = await lcBib(); await LC.pgP; if (!alive()) return; c = {refs}; }   // lcBib lee la bibliografía, lcBibPages las páginas y la guarda
    const props = rbProps(src.id, c.refs), n = props.length;
    rbOffer(props, 'Relaciones «cita a» desde el PDF', `Este PDF cita ${n === 1 ? '1 paper' : n + ' papers'} de tu biblioteca aún sin enlazar.`, 'desde este PDF');
  }, 4000);
}
async function rbNewPapers(ids) {   // papers nuevos: ¿los citaban ya las bibliografías guardadas de tus PDF? (el enlace al revés)
  const N = db.papers.filter(p => ids.includes(p.id)); if (!N.length || relPdfMode() === 'off') return;
  const E = await rbAll(), props = [];
  for (const e of E.values()) { const P = db.papers.find(p => p.id === e.pid); if (!P || ids.includes(P.id)) continue;
    for (const r of e.refs) { const m = relMatch(r.s, N); if (m && !(P.refTo || []).includes(m.p.id) && !rnHas(P, 'ref', m.p.id) && !props.some(x => x.a === P.id && x.b === m.p.id)) props.push({a: P.id, b: m.p.id, k: 'ref', o: 'pdf', cf: m.cf, why: m.why, pg: r.pg, s: r.s}); } }
  if (!props.length) return; const n = new Set(props.map(x => x.a)).size;
  rbOffer(props, 'Tus PDF ya lo citaban', `${n === 1 ? '1 de tus papers cita' : n + ' de tus papers citan'} ${N.length === 1 ? `a «${shortTxt(N[0].alias || N[0].title)}»` : 'a los que acabas de añadir'} en su PDF.`, 'desde tus PDF');
}
let RB_STOP = false;
async function rbScanAll() {   // «Buscar en tus PDF»: la bibliografía de todos los PDF que este navegador tiene (las ya leídas no se releen)
  const L = []; for (const p of db.papers) for (const n of pdfsOf(p)) if (!isEpub(p[pdfF(n)].name)) L.push({p, n, key: pdfKey(p.id, n), pf: p[pdfF(n)]});
  if (!L.length) return say('Ningún paper tiene PDF.');
  const E = await rbAll(); let done = 0, miss = 0, bad = 0; RB_STOP = false;
  const todo = L.filter(x => E.get(x.key)?.name !== x.pf.name);
  for (const x of todo) {
    if (RB_STOP) break;
    toast(`Leyendo la bibliografía de tus PDF… ${done + miss + bad + 1} de ${todo.length}`, [{t: 'Parar', fn: () => { RB_STOP = true; }}], 60000);
    const file = await pdfHere(x.key, x.pf);
    if (!file) { miss++; continue; }
    try {
      const doc = await pdfDoc(file);
      try { const refs = await rbFromDoc(doc); if (refs.length) rbCalls(refs, await rbPagesOf(x.key, x.pf.name, doc), Math.min(...refs.map(r => r.i)));
        refs.forEach(r => { if (r.cp) r.pg = [...new Set([...(r.pg || []), ...r.cp])].sort((a, b) => a - b); });
        await rbPut({kind: 'paper', id: x.p.id, n: x.n}, x.pf.name, doc.fingerprints?.[0], refs); } finally { doc.destroy(); }
      done++;
    } catch (e) { bad++; }
  }
  const A = await rbAll(), props = []; for (const e of A.values()) props.push(...rbProps(e.pid, e.refs));
  const read = [...A.values()].filter(e => e.refs.length).length;
  toast([tr(`Bibliografías leídas: ${read} de ${L.length} PDF.`), miss ? tr(`${miss} sin copia en este navegador (se leerán al abrirlos).`) : '', bad ? tr(`${bad} no se pudieron leer.`) : '', RB_STOP ? tr('Parado a medias.') : ''].filter(Boolean).join(' '), [], 6000);
  if (props.length) prpOpen(props, 'Relaciones «cita a» desde tus PDF', `Lo que citan tus PDF y está en tu biblioteca sin enlazar (${props.length}). Las seguras van marcadas; las dudosas, sin marcar y con el motivo.`);
  else if (!RB_STOP) say(read ? 'Tus PDF no citan ningún otro paper de tu biblioteca que no esté ya enlazado.' : 'No he encontrado la bibliografía de ningún PDF (busco un título como «References» o «Bibliografía» en las últimas páginas).');
}
/* «Lo que te falta», desde tus PDF: las obras que citan dos o más de tus PDF y no están en la biblioteca (agrupadas aunque se escriban distinto) */
async function relMissPdf() {
  const E = await rbAll(), G = new Map(), all = [];
  for (const e of E.values()) for (const r of e.refs) {
    if (relMatch(r.s)) continue;
    const s = r.s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''), d = vxDoiIn(s), sur = norm(s.split(/[,(]/)[0]).trim().split(/\s+/).pop()?.replace(/[^a-z]/g, '') || '', y = (/\b(1[5-9]|20)\d{2}\b/.exec(s) || [])[0] || '', tok = new Set(rmToks(s));
    const k = d || sur + '|' + y; let g = (G.get(k) || []).find(g => d || [...tok].filter(w => g.tok.has(w)).length / Math.max(1, Math.min(tok.size, g.tok.size)) >= .6);
    if (!g) { g = {s, tok, by: new Set(), d}; G.set(k, [...(G.get(k) || []), g]); all.push(g); }
    g.by.add(e.pid); if (s.length > g.s.length) g.s = s;
  }
  const L = all.filter(g => g.by.size >= 2).sort((a, b) => b.by.size - a.by.size).slice(0, 40);
  if (!E.size) return say('Aún no hay bibliografías leídas: abre tus PDF en el visor completo o pulsa «📄 Buscar en tus PDF».');
  RMISS = L; rmissDraw(); if (!$('#imp').open) $('#imp').showModal();
}
let RMISS = [];
function rmissDraw() {
  $('#imp').innerHTML = `<div class="dh"><h2>Lo que te falta, según tus PDF</h2><div class="dbtn"><button data-onclick="$('#imp').close()">Cerrar ✕</button></div></div><p class="empty" style="margin-top:0">Obras que citan dos o más de tus PDF y aún no están en tu biblioteca. Sale de las bibliografías leídas en este navegador, sin consultar internet.</p>`
    + (RMISS.length ? `<div class="ilist">${RMISS.map((g, i) => `<div class="irow rmiss"><span><small>Citada por ${g.by.size} de tus papers</small><br>${esc(g.s.length > 320 ? g.s.slice(0, 320) + '…' : g.s)}</span><button class="sm" style="margin-left:auto" data-onclick="rmissAdd(${i})" title="Buscarla en CrossRef y añadirla; quedará como citada por esos papers">➕</button></div>`).join('')}</div>`
      : '<p>Ninguna obra la citan dos o más de tus PDF sin estar ya en la biblioteca.</p>')
    + `<div class="row" style="margin-top:12px"><button style="margin-left:auto" data-onclick="$('#imp').close()">Cerrar</button></div>`;
}
function rmissAdd(i) { const g = RMISS[i]; if (g) rmRefAdd(g.d && !vxDoiIn(g.s) ? g.s + ' https://doi.org/' + g.d : g.s, [...g.by]); }
function rmRefAdd(s, from) { return vxRefImp(s, 'Desde la bibliografía de tus PDF', {fromMany: from}); }   // buscar una referencia escrita y añadirla: los papers de from quedan citándola

/* ---- Copia de las bibliografías en Google Drive (Configuración → Datos y Drive), en un archivo aparte de la carpeta oculta ---- */
function relBibDriveSet(on) { setCfg('relBibDrive', !!on); if (on && syOn()) sySoon(500); }
const rbDriveName = pj => pj === 'main' ? 'gpapers-bibs.json' : `gpapers-p-${pj}-bibs.json`;
async function rbDriveSync(tok, pj, ls) {
  if (!db.settings.relBibDrive || PJ.cur !== pj) return;
  const name = rbDriveName(pj), f = (ls || []).find(x => x.name === name), st = await idb('readonly', s => s.get('lcbibsy:' + pj)).catch(() => null) || {};
  const E = await rbAll(), fresh = !!f && st.ver !== syVer(f); let R = null;
  if (fresh) { try { const j = await syGet(tok, f.id); if (j && j.kind === 'gpapers-bibs' && j.bibs && typeof j.bibs === 'object') R = j.bibs; } catch (e) { if (e.estado === 401) throw e; } }
  if (R) for (const [k, e] of Object.entries(R)) { if (!rbOk(e) || !db.papers.some(p => p.id === e.pid) || pdfKey(e.pid, e.n || 1) !== k) continue; const l = E.get(k);
    if (!l || String(e.at) > String(l.at)) { await idb('readwrite', s => s.put(e, 'lcbib:' + k)).catch(() => {}); E.set(k, e); } }
  if (PJ.cur !== pj) return;
  const maxAt = [...E.values()].reduce((m, e) => String(e.at) > m ? String(e.at) : m, ''), out = {...st};
  const need = !f ? E.size > 0 : maxAt > (st.at || '') || !!R && [...E].some(([k, e]) => !R[k] || String(e.at) > String(R[k].at));
  if (need) {
    const body = JSON.stringify({app: 'gpapers', kind: 'gpapers-bibs', v: 1, at: new Date().toISOString(), bibs: Object.fromEntries(E)});
    const r = await syUpload(tok, f?.id || null, name, SY_GZ ? await syGz(body) : body, SY_GZ ? 'application/gzip' : 'application/json');
    out.ver = syVer(r); out.at = maxAt;
  } else if (fresh) { out.ver = syVer(f); out.at = out.at || maxAt; }
  if (out.ver !== st.ver || out.at !== st.at) await idb('readwrite', s => s.put(out, 'lcbibsy:' + pj)).catch(() => {});
}

/* ---- 4 · Sugerencias de «relacionado» (sin internet) ---- */
let RSG = {rev: -1, only: null, L: null};
function relSugs(only) {   // [{a, b, sc, why: [...], t}] de más a menos parecido; only: solo las de ese paper
  if (RSG.rev === DB_REV && RSG.only === (only || null) && RSG.L) return RSG.L;
  const P = db.papers, S = new Map(), by = new Map(P.map(p => [p.id, p]));
  const add = (a, b, sc, why, t) => { if (a === b) return; const [x, y] = a < b ? [a, b] : [b, a]; if (only && x !== only && y !== only) return;
    let o = S.get(x + '|' + y); if (!o) S.set(x + '|' + y, o = {a: x, b: y, sc: 0, why: []}); o.sc += sc; if (why && !o.why.includes(why) && o.why.length < 4) o.why.push(why); if (t) o.t = t; };
  const pairs = (ids, f) => { const L = [...new Set(ids)]; if (L.length > 40) return; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) f(L[i], L[j]); };
  const cnt = (M, a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; M.set(k, (M.get(k) || 0) + 1); };
  // citados juntos por varios de tus papers (cocitación) y papers que citan lo mismo (acoplamiento)
  const co = new Map(), cp = new Map(), citers = new Map();
  for (const p of P) { pairs(p.refTo || [], (a, b) => cnt(co, a, b)); for (const t of new Set(p.refTo || [])) (citers.get(t) || citers.set(t, []).get(t)).push(p.id); }
  for (const L of citers.values()) pairs(L, (a, b) => cnt(cp, a, b));
  co.forEach((n, k) => { if (n >= 2) { const [a, b] = k.split('|'); add(a, b, 1.5 * n, `citados juntos por ${n} de tus papers`); } });
  cp.forEach((n, k) => { if (n >= 2) { const [a, b] = k.split('|'); add(a, b, 1.2 * n, `citan ${n} papers en común`); } });
  // mismos autores
  const au = new Map(); for (const p of P) for (const a of p.authors.slice(0, 8)) { const s = rmSurOf(a), ini = norm(String(a).split(',')[1] || '').trim()[0] || ''; if (s.length > 2) { const k = s + ' ' + ini; (au.get(k) || au.set(k, {n: String(a).split(',')[0].trim(), L: []}).get(k)).L.push(p.id); } }
  for (const {n, L} of au.values()) pairs(L, (a, b) => add(a, b, 2, 'mismo autor: ' + n));
  // citados en el mismo documento de Word
  if (typeof WC !== 'undefined') { if (WC.pj !== PJ.cur) wcCache(); for (const d of WC.docs || []) pairs(Object.keys(d.cites || {}).filter(id => by.has(id)), (a, b) => add(a, b, 1, `citados en «${shortTxt(d.name)}»`)); }
  // palabras en común (título, resumen y etiquetas) y versiones del mismo trabajo
  const T = new Map(), df = new Map();
  for (const p of P) { const w = new Set([...rmToks(p.title), ...rmToks(String(p.general || '').slice(0, 600)), ...p.tagIds.map(t => db.tags.find(x => x.id === t)?.name).filter(Boolean).flatMap(rmToks)]); T.set(p.id, w); for (const x of w) df.set(x, (df.get(x) || 0) + 1); }
  const idf = x => Math.log(1 + P.length / (df.get(x) || 1)), inv = new Map(), lim = Math.max(4, Math.min(50, P.length * .15));
  for (const [id, w] of T) for (const x of w) if (df.get(x) >= 2 && df.get(x) <= lim) (inv.get(x) || inv.set(x, []).get(x)).push(id);
  const nrm = new Map([...T].map(([id, w]) => [id, Math.sqrt([...w].reduce((s, x) => s + idf(x) ** 2, 0)) || 1])), sh = new Map();
  for (const [x, L] of inv) pairs(L, (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; const o = sh.get(k) || sh.set(k, {s: 0, w: []}).get(k); o.s += idf(x) ** 2; if (o.w.length < 4) o.w.push(x); });
  sh.forEach((o, k) => { const [a, b] = k.split('|'), c = o.s / (nrm.get(a) * nrm.get(b)); if (c >= .22 && o.w.length >= 2) add(a, b, 7 * c, 'palabras en común: ' + o.w.join(', ')); });
  const tt = new Map(); for (const p of P) { const x = rmInfo(p), k = x.main.length >= 20 ? x.main : x.t; if (k.length >= 20) (tt.get(k) || tt.set(k, []).get(k)).push(p.id); }
  for (const L of tt.values()) pairs(L, (a, b) => add(a, b, 10, 'mismo título: versiones del mismo trabajo', 'version'));
  const out = [...S.values()].filter(o => o.sc >= 3 && !rmHas(by.get(o.a), by.get(o.b)) && !rnHas(by.get(o.a), 'rel', o.b) && !rnHas(by.get(o.b), 'rel', o.a))
    .sort((x, y) => y.sc - x.sc).slice(0, only ? 15 : 60);
  RSG = {rev: DB_REV, only: only || null, L: out}; return out;
}
function relSugOpen(only) {
  const L = relSugs(only), P = only && db.papers.find(p => p.id === only);
  if (!L.length) return say(P ? `No encuentro papers parecidos a «${shortTxt(P.alias || P.title)}» que no estén ya relacionados.` : 'No encuentro papers parecidos que no estén ya relacionados.');
  prpOpen(L.map(o => ({a: o.a, b: o.b, k: 'rel', o: 'sug', t: o.t || '', why: o.why.join(' · '), on: o.sc >= 6})), P ? `Sugerencias para «${shortTxt(P.alias || P.title)}»` : 'Sugerencias de relacionados',
    'Papers que parecen ir juntos y aún no están relacionados: comparten referencias o autores, se citan juntos, tienen palabras en común o son versiones del mismo trabajo. Sale de tu biblioteca, sin internet.');
}

/* ---- La ventana de propuestas (PDF, papers nuevos, sugerencias) ---- */
let PRP = null;   // {title, intro, L: [{a, b, k, o, cf, why, pg, s, t, on}], no: recordar las desmarcadas}
function prpOpen(L, title, intro) { PRP = {title, intro, no: true, L: L.map(x => ({...x, on: x.on ?? x.cf !== 'media'}))}; prpDraw(); if (!$('#imp').open) $('#imp').showModal(); }
function prpDraw() {
  const t = id => esc(shortTxt((x => x ? x.alias || x.title : '?')(db.papers.find(p => p.id === id))));
  const typ = (x, i) => x.k === 'rel' ? `<select class="rptype" aria-label="Tipo" data-onchange="prpType(${i},this.value)">${Object.entries(REL_TR).map(([k, v]) => `<option value="${k}" ${(x.t || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select>` : '';
  $('#imp').innerHTML = `<div class="dh"><h2>${esc(PRP.title)}</h2><div class="dbtn"><button data-onclick="$('#imp').close()">Cerrar ✕</button></div></div><p class="empty" style="margin-top:0">${esc(PRP.intro)}</p>
    <div class="row" style="gap:6px;margin-bottom:6px"><button class="sm" data-onclick="prpAll(true)">Marcar todas</button><button class="sm" data-onclick="prpAll(false)">Ninguna</button><small style="margin-left:auto">${plu(PRP.L.length, 'propuesta', 'propuestas')}</small></div>
    <div class="ilist rplist">${PRP.L.map((x, i) => `<label class="irow rprow${x.cf === 'media' ? ' rpdud' : ''}"><input type="checkbox" ${x.on ? 'checked' : ''} data-onchange="prpOn(${i},this.checked)"><span>«${t(x.a)}» <b>${x.k === 'ref' ? 'cita a' : 'y'}</b> «${t(x.b)}»${x.k === 'rel' ? ' <b>relacionados</b>' : ''}
      <br><small>${REL_O[x.o]?.[0] || ''} ${x.cf === 'media' ? '<b class="rpq">dudosa</b> · ' : ''}${esc(x.why || '')}${x.pg?.length ? ` · lo cita en p. ${x.pg.slice(0, 8).join(', ')}${x.pg.length > 8 ? '…' : ''}` : ''}</small>${x.s ? `<small class="rps" title="${esc(x.s)}">${esc(x.s.length > 160 ? x.s.slice(0, 160) + '…' : x.s)}</small>` : ''}</span>${typ(x, i)}</label>`).join('')}</div>
    <label class="row cchk" style="margin-top:8px"><input type="checkbox" ${PRP.no ? 'checked' : ''} data-onchange="prpNo(this.checked)"> <span>No volver a proponer las que deje sin marcar</span></label>
    <div class="row" id="prpF" style="margin-top:10px">${prpFoot()}</div>`;
}
function prpFoot() { const on = PRP.L.filter(x => x.on).length; return `<button class="pri" data-onclick="prpGo()" ${on ? '' : 'disabled'}>Añadir ${on === 1 ? '1 relación' : on + ' relaciones'}</button>${PRP.no && PRP.L.length > on ? `<button data-onclick="prpGo()" ${on ? 'hidden' : ''}>Descartarlas</button>` : ''}<button style="margin-left:auto" data-onclick="$('#imp').close()">Cerrar</button>`; }
const prpFootDraw = () => { $('#prpF').innerHTML = prpFoot(); };   // al marcar solo cambian los botones de abajo: la lista no se mueve ni pierde el foco
function prpOn(i, v) { PRP.L[i].on = v; prpFootDraw(); }
function prpAll(v) { PRP.L.forEach(x => { x.on = v; }); document.querySelectorAll('#imp .rprow input[type=checkbox]').forEach(c => { c.checked = v; }); prpFootDraw(); }
function prpType(i, v) { PRP.L[i].t = v; }
function prpNo(v) { PRP.no = v; prpFootDraw(); }
function relApply(L) { let n = 0; for (const x of L) if (relLink(x.a, x.b, x.k, {o: x.o, cf: x.cf, pg: x.pg, t: x.t})) n++; if (n) { markDirty(); render(); relRefresh(); } return n; }
function relRefresh() { if ($('#gr').open) grDraw(); if ($('#rv').open) rvDraw(); if (typeof VW !== 'undefined' && VW.open && VW.side && VW.tab === 'refs') vwSideDraw(); }
function prpGo() {
  const on = PRP.L.filter(x => x.on), off = PRP.L.filter(x => !x.on); let k = 0;
  if (PRP.no) for (const x of off) { const p = db.papers.find(q => q.id === x.a); if (p && !rnHas(p, x.k, x.b)) { rnAdd(p, x.k, x.b); k++; } }
  const n = relApply(on); if (!n && k) markDirty();
  $('#imp').close(); if (n || k) toast(`${n ? `${n === 1 ? 'Se añadió 1 relación' : `Se añadieron ${n} relaciones`}.` : ''}${k ? ` ${k === 1 ? '1 descartada' : k + ' descartadas'}: no se volverán a proponer.` : ''}`.trim(), [{t: 'Deshacer', fn: undo}], 6000);
}

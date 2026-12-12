'use strict';
/* ===== GPapers para Word (v40.15) =====
   Panel lateral de Word que lee la biblioteca de GPapers desde la carpeta oculta de Google Drive (el mismo ID de cliente y el mismo
   permiso drive.appdata que la app, servido desde el mismo origen) y usa los mismos archivos de la app (js/modelo.js, js/citas.js,
   js/persistencia.js, js/drive.js): las citas salen idénticas a las de GPapers, con los estilos propios incluidos.
   · Cada cita es un control de contenido de Word con la etiqueta «gp:<id>»; lo que cita (papers, páginas y forma) va en los ajustes
     del propio documento (Office settings, dentro del .docx), así que viaja con él a cualquier ordenador.
   · «Actualizar» vuelve a leer la biblioteca y rehace todas las citas y la bibliografía (control «gp:bib»): autores corregidos en
     GPapers, cambio de estilo, letras 2020a/2020b y la numeración de los estilos numéricos (por orden de primera cita).
   · Ajustes del documento: proyecto, estilo y «actualizar al abrir» (gp_pj, gp_style, gp_auto) y su identificador (gp_doc).
   Todo lo que toca Word pasa por WD (abajo): las pruebas lo sustituyen por un Word falso. */

const GPW = {v: '40.15', tok: null, idx: null, files: null, pj: 'main', lib: null, at: '', group: [], hlPid: ''};
const $$ = s => [...document.querySelectorAll(s)];
let TOAST_T;
function toast(msg, ms = 2500) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(TOAST_T); TOAST_T = setTimeout(() => t.hidden = true, ms); }
const stSet = h => { $('#st').innerHTML = h; };

/* ---- Ajustes del documento (dentro del .docx) ---- */
const DS = {
  get: k => { try { return Office.context.document.settings.get(k); } catch (e) { return DS.mem[k]; } },
  set: k => v => { try { Office.context.document.settings.set(k, v); } catch (e) { DS.mem[k] = v; } },
  put(k, v) { this.set(k)(v); this.save(); },
  save: () => new Promise(ok => { try { Office.context.document.settings.saveAsync(() => ok()); } catch (e) { ok(); } }),
  mem: {}};
const docCites = () => DS.get('gpc') || {};   // id de la cita → {ids: [...], locs: [...], m: 'p' | 'n' | 'y'}
const docStyle = () => { const s = DS.get('gp_style'); return STYLES[s] ? s : (STYLES[db.settings.mainStyle] ? db.settings.mainStyle : 'apa'); };
const docOpts = () => ({...defSettings().export, ...db.settings.export, style: docStyle()});
function docId() { let d = DS.get('gp_doc'); if (!d) { d = uid(); DS.put('gp_doc', d); } return d; }

/* ---- Word: todo lo que toca el documento ---- */
const segs = t => String(t).replace(/\\\*/g, '\u0001').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map(s => /^\*\*.+\*\*$/.test(s) ? {t: s.slice(2, -2), b: 1} : /^\*.+\*$/.test(s) ? {t: s.slice(1, -1), i: 1} : {t: s}).map(x => ({...x, t: x.t.replace(/\u0001/g, '*')}));
const WD = {
  async insertCite(tag, t) {
    await Word.run(async ctx => {
      const sel = ctx.document.getSelection(), cc = sel.insertContentControl(); cc.tag = tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox';
      WD.fill(cc, t); cc.getRange('After').select(); await ctx.sync(); });
  },
  fill(cc, t) {   // texto con *cursiva* y **negrita** dentro del control
    cc.insertText('', 'Replace');
    for (const s of segs(t)) { const r = cc.insertText(s.t, 'End'); r.font.italic = !!s.i; r.font.bold = !!s.b; }
  },
  async list() {   // controles de GPapers, en el orden del documento
    return Word.run(async ctx => { const C = ctx.document.contentControls; C.load('items/tag,items/text'); await ctx.sync(); return C.items.filter(c => /^gp:/.test(c.tag || '')).map(c => ({tag: c.tag, text: c.text})); });
  },
  async setCites(map) {   // tag → texto (con marcas)
    await Word.run(async ctx => { const C = ctx.document.contentControls; C.load('items/tag'); await ctx.sync();
      for (const c of C.items) if (map.has(c.tag)) WD.fill(c, map.get(c.tag)); await ctx.sync(); });
  },
  async setBib(html, insert) {   // la bibliografía: se rehace en su control; si no hay, se crea donde esté el cursor (solo si insert)
    return Word.run(async ctx => {
      const C = ctx.document.contentControls; C.load('items/tag'); await ctx.sync(); let cc = C.items.find(c => c.tag === 'gp:bib');
      if (!cc) { if (!insert) return false; const p = ctx.document.getSelection().insertParagraph('', 'After'); cc = p.getRange('Whole').insertContentControl(); cc.tag = 'gp:bib'; cc.title = 'Bibliografía de GPapers'; cc.appearance = 'BoundingBox'; }
      cc.insertHtml(html, 'Replace'); await ctx.sync(); return true; });
  },
  async goTo(tag, n = 0) { await Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); if (C.items[n]) C.items[n].select(); await ctx.sync(); }); },
  async headings() {   // [{text, level}] de los títulos, para saber en qué capítulo y apartado está cada cita (fase 6)
    return Word.run(async ctx => { const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn,items/outlineLevel'); await ctx.sync(); return P.items.map(p => ({text: p.text, lv: /^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] | 0})); });
  },
  async unlink() { await Word.run(async ctx => { const C = ctx.document.contentControls; C.load('items/tag'); await ctx.sync(); let n = 0; for (const c of C.items) if (/^gp:/.test(c.tag || '')) { c.delete(true); n++; } await ctx.sync(); return n; }); },
};

/* ---- Google y Drive ---- */
const TOK_K = 'gpw-tok';
function tokGet() { try { const t = JSON.parse(localStorage.getItem(TOK_K)); if (t && t.exp > Date.now()) return t.t; } catch (e) {} return null; }
function tokAsk(inter) {
  const t = tokGet(); if (t) return Promise.resolve(t);
  return syGis().then(() => new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({client_id: SY_CFG.clientId, scope: 'https://www.googleapis.com/auth/drive.appdata',
    callback: r => { if (r && r.access_token) { try { localStorage.setItem(TOK_K, JSON.stringify({t: r.access_token, exp: Date.now() + (+r.expires_in - 60) * 1000})); } catch (e) {} ok(r.access_token); } else ko(Error((r && r.error) || 'denegado')); },
    error_callback: e => ko(Error((e && e.type) || 'cerrada'))}).requestAccessToken({prompt: inter ? '' : 'none'})));
}
async function libFromDrive(inter) {   // índice de proyectos + el proyecto del documento (copia completa y cambios sueltos, como la app)
  const tok = GPW.tok = await tokAsk(inter);
  const files = GPW.files = await syLs(tok), fi = files.find(f => f.name === SY_IDX);
  if (fi) { const j = await syGet(tok, fi.id); if (syOk(j) && j.idx) GPW.idx = j.idx; }
  const pj = GPW.pj = DS.get('gp_pj') || 'main', R = await syRemote(tok, files, syNames(pj));
  if (!R.w) throw Error('No hay biblioteca en Drive con esta cuenta. ¿Está activada la sincronización en GPapers?');
  libSet(R.w); idb('readwrite', st => st.put({w: R.w, idx: GPW.idx, at: GPW.at}, 'gpw-lib:' + pj)).catch(() => {});
}
async function libFromCache() { const c = await idb('readonly', st => st.get('gpw-lib:' + (DS.get('gp_pj') || 'main'))).catch(() => null); if (c && c.w) { GPW.idx = c.idx; libSet(c.w, c.at); return true; } return false; }
function libSet(w, at) {
  const S = GPW.idx?.settings || {};
  db = {...w, papers: (w.papers || []).map(p => NEWF({tagIds: [], sectionIds: [], notes: [], cites: {}, authors: [], ...p})), settings: {...defSettings(), ...S, export: {...defSettings().export, ...(S.export || {})}}};
  syncTypes(db.settings.customTypes || []); syncStyles(db.settings.customStyles || [], db.settings.export);
  GPW.lib = new Map(db.papers.map(p => [p.id, p])); GPW.at = at || new Date().toISOString();
  drawAll();
}
async function connect(inter) {
  stSet('Leyendo tu biblioteca…');
  try { await libFromDrive(inter); toast('Biblioteca al día.'); if (DS.get('gp_auto') && GPW.autoPend) { GPW.autoPend = false; await updateAll(); } }
  catch (e) { const had = GPW.lib || await libFromCache(); stInfo(had ? 'Sin conexión con Drive: uso lo último guardado.' : ''); if (!had) stSet(`<button class="pri" id="bConn">Conectar con Google</button> <small>${esc(e.message === 'immediate_failed' || e.message === 'interaction_required' ? 'Entra con la cuenta que usas en GPapers.' : e.message)}</small>`), $('#bConn').onclick = () => connect(true); }
}
function stInfo(extra = '') {
  const pj = GPW.idx?.projects?.find(p => p.id === GPW.pj)?.name || 'Proyecto principal', n = db.papers.length, h = new Date(GPW.at).toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'});
  stSet(`<b>${esc(pj)}</b> · ${n} papers · ${esc(STYLES[docStyle()]?.name || '')} · ${h} <button class="lnk" id="bRe" title="Volver a leer la biblioteca">↻</button>${extra ? `<br><small>${esc(extra)}</small>` : ''}`);
  $('#bRe').onclick = () => connect(true);
}

/* ---- Textos de las citas ---- */
const pName = p => { const a = (p.authors || [])[0]; return a ? String(a).split(',')[0].trim() : (p.alias || p.title || ''); };
const sortK = p => p.sortKey?.trim() || pAuth((p.authors || []).slice(0, 1), p.authorType)[0]?.l || p.title || '';
const COLLW = new Intl.Collator('es');
function citeCtx(C) {   // lo que hace falta para escribir todas las citas: estilo, letras 2020a/2020b y números por orden de primera cita
  const o = docOpts(), seen = [], cited = new Set();
  for (const c of C) for (const id of c.ids) if (GPW.lib.has(id) && !cited.has(id)) { cited.add(id); seen.push(id); }
  const L = seen.map(id => GPW.lib.get(id)), sx = STYLES[o.style]?.dis ? yearSuffixes(L, o) : new Map(), num = new Map(seen.map((id, i) => [id, i + 1]));
  return {o, sx, num, L};
}
function citeText(c, X) {   // c = {ids, locs, m}
  const st = X.o.style, numSt = isNum(X.o) || STYLES[st].order === 'list';
  let P = c.ids.map((id, i) => ({p: GPW.lib.get(id), loc: c.locs?.[i] || ''}));
  if (P.some(x => !x.p)) return '[paper que ya no está en GPapers]';
  if (P.length > 1) P.sort(numSt ? (a, b) => X.num.get(a.p.id) - X.num.get(b.p.id) : (a, b) => COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0));   // en un grupo: por orden alfabético (APA 8.12) o por número
  const one = ({p, loc}) => {
    const o = {...X.o, ys: X.sx.get(p.id) || ''}, V = STYLES[st].inText(p, o, loc);
    let t = c.m === 'n' ? (V.find(v => /Narrativa|Creador|mencionado/.test(v.k)) || V[0]).t : V[0].t;
    if (c.m === 'y' && !numSt) t = `(${p.year || (o.lang === 'en' ? 'n.d.' : 's. f.')}${o.ys || ''}${loc ? ', ' + locLbl(loc) : ''})`;
    return t.replace(/([[(])n\b/, '$1' + X.num.get(p.id)).replace(/^ⁿ$/, String(X.num.get(p.id)));
  };
  const T = P.map(one);
  if (T.length === 1) return T[0];
  if (c.m === 'n') return T.join('; ');
  if (/^\[/.test(T[0])) return T.join(', ');   // IEEE: [1], [2]
  const inner = T.map(t => t.replace(/^\((.*)\)$/, '$1'));
  return '(' + inner.join(/^\d/.test(inner[0]) ? ',' : '; ') + ')';
}
function bibHtml(X) {
  const o = X.o, st = o.style, S = STYLES[st], en = o.lang === 'en', F = "font-family:'Times New Roman',serif;font-size:12pt";
  let L = X.L.filter(p => !(S.omit && S.omit(p)));
  const num = isNum(o) || S.order === 'list';
  if (!num) L = [...L].sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0) || String(X.sx.get(a.id) || '').localeCompare(X.sx.get(b.id) || '') || COLLW.compare(a.title, b.title));
  const entry = (p, i) => `<p style="${F};margin:0 0 6pt 36pt;text-indent:-36pt">${num ? esc(numLbl(i + 1, o)) : ''}${citeHtml(p.cites?.[st] ?? S.fn(p, X.sx.get(p.id) ? {...o, ys: X.sx.get(p.id)} : o))}</p>`;
  const head = h => `<p style="${F};font-weight:bold;font-size:14pt;margin:12pt 0 6pt 0">${esc(h)}</p>`;
  if (S.sections) return S.sections(L, o).map(s => head(s.h) + (s.lines ? s.lines.map(l => `<p style="${F}">${citeHtml(l)}</p>`).join('') : s.L.map(entry).join(''))).join('');
  return head(en ? 'References' : 'Referencias') + L.map(entry).join('');
}

/* ---- Insertar y actualizar ---- */
async function insertCite(ids, locs, m) {
  const cid = uid(), C = docCites(); C[cid] = {ids, locs, m}; DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([C[cid]]), X = citeCtx(all);
  await WD.insertCite('gp:' + cid, citeText(C[cid], X)); await DS.save();
  toast('Cita insertada.'); afterChange();
}
async function updateAll(quiet) {
  if (!GPW.lib) return;
  const C = docCites(), on = (await WD.list()).filter(x => x.tag !== 'gp:bib' && C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  await WD.setCites(new Map(on.map(x => [x.tag, citeText(C[x.tag.slice(3)], X)])));
  const bib = await WD.setBib(bibHtml(X), false);
  if (!quiet) toast(`${on.length} ${on.length === 1 ? 'cita actualizada' : 'citas actualizadas'}${bib ? ' y la bibliografía' : ''}.`);
  afterChange();
}
async function insertBib() {
  const C = docCites(), on = (await WD.list()).filter(x => C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  if (!X.L.length) return toast('Aún no hay citas en el documento.');
  await WD.setBib(bibHtml(X), true); toast('Bibliografía insertada. «Actualizar todo» la rehace.'); afterChange();
}
function afterChange() { if (typeof docReport === 'function') docReport(); }   // fase 6: dónde se cita cada paper, a Drive

/* ---- Pestaña Citar ---- */
const tagName = id => db.tags.find(t => t.id === id)?.name || '';
function matches(p, q) {
  if (!q) return true; const h = [p.title, p.alias, p.year, p.venue, p.key, ...(p.authors || []), ...p.tagIds.map(tagName)].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every(w => h.includes(w));
}
function drawCite() {
  const q = $('#q').value.trim(), s = $('#fSec').value, t = $('#fTag').value, X = citeCtx([]);
  const L = db.papers.filter(p => matches(p, q) && (!s || p.sectionIds.includes(s)) && (!t || p.tagIds.includes(t))).sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0));
  const R = {leido: '✔', leyendo: '📖', por_leer: ''};
  $('#list').innerHTML = L.slice(0, 80).map(p => `<div class="it${p.cited ? ' cit' : ''}" data-id="${esc(p.id)}" tabindex="0" title="Clic: insertar la cita · Mayús+clic o ＋: añadirla a un grupo"><div class="itx"><b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b> <small>${R[p.reading] || ''}${p.retracted ? ' ⚠' : ''}</small><br><span>${esc(p.alias || p.title)}</span></div><button class="add" data-add="${esc(p.id)}" title="Añadir al grupo">＋</button></div>`).join('')
    + (L.length > 80 ? `<p class="small">${L.length - 80} más: afina la búsqueda.</p>` : '') + (!L.length ? '<p class="small">Nada con esa búsqueda.</p>' : '');
}
function drawGroup() {
  const g = $('#grp'); g.hidden = !GPW.group.length;
  g.innerHTML = GPW.group.map((x, i) => `<span class="chip">${esc(pName(GPW.lib.get(x.id)))}${x.loc ? ', ' + esc(x.loc) : ''} <button data-rm="${i}" aria-label="Quitar">✕</button></span>`).join('') + `<button class="pri" id="bGrp">Insertar grupo (${GPW.group.length})</button>`;
}
const modeNow = () => document.querySelector('input[name=mode]:checked').value;
function pick(id, add) {
  const loc = $('#loc').value.trim();
  if (add) { GPW.group.push({id, loc}); $('#loc').value = ''; drawGroup(); return; }
  if (GPW.group.length) { GPW.group.push({id, loc}); return insertGroup(); }
  insertCite([id], [loc], modeNow()).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); $('#loc').value = '';
}
function insertGroup() { const G = GPW.group; GPW.group = []; drawGroup(); $('#loc').value = ''; insertCite(G.map(x => x.id), G.map(x => x.loc), modeNow()).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); }

/* ---- Ajustes ---- */
function drawCfg() {
  const P = GPW.idx?.projects?.length ? GPW.idx.projects : [{id: 'main', name: 'Proyecto principal'}];
  $('#cPj').innerHTML = P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.pj ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const st = docStyle(); $('#cSty').innerHTML = Object.entries(STYLES).map(([k, s]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  $('#cAuto').checked = !!DS.get('gp_auto'); $('#ver').textContent = 'GPapers para Word ' + GPW.v;
  $('#acct').innerHTML = GPW.tok ? '<p class="small">Conectado con Google Drive.</p>' : '<p class="small">Sin conectar.</p>';
}
function drawFilters() {
  $('#fSec').innerHTML = '<option value="">Todas las secciones</option>' + db.sections.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('#fTag').innerHTML = '<option value="">Todas las etiquetas</option>' + db.tags.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
}
function drawAll() { drawFilters(); drawCite(); drawCfg(); stInfo(); if (typeof drawHl === 'function') drawHl(); if (typeof drawDoc === 'function') drawDoc(); }

/* ---- Arranque ---- */
function wire() {
  $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + b.dataset.tab)); if (b.dataset.tab === 'doc' && typeof drawDoc === 'function') drawDoc(); });
  $('#q').oninput = drawCite; $('#fSec').onchange = drawCite; $('#fTag').onchange = drawCite;
  $('#list').onclick = e => { const a = e.target.closest('[data-add]'); if (a) return pick(a.dataset.add, true); const it = e.target.closest('.it'); if (it) pick(it.dataset.id, e.shiftKey); };
  $('#list').onkeydown = e => { const it = e.target.closest('.it'); if (it && e.key === 'Enter') pick(it.dataset.id, e.shiftKey); };
  $('#grp').onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { GPW.group.splice(+r.dataset.rm, 1); drawGroup(); } else if (e.target.id === 'bGrp') insertGroup(); };
  $('#bUpd').onclick = () => connect(false).then(() => updateAll()).catch(e => toast(e.message, 4000));
  $('#bBib').onclick = () => insertBib().catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#cPj').onchange = e => { DS.put('gp_pj', e.target.value); GPW.pj = e.target.value; connect(true); };
  $('#cSty').onchange = e => { DS.put('gp_style', e.target.value); drawCite(); stInfo(); updateAll().catch(() => {}); };
  $('#cAuto').onchange = e => DS.put('gp_auto', e.target.checked);
  $('#bUnlink').onclick = async () => { if (!confirm('¿Dejar todas las citas y la bibliografía como texto normal? El panel ya no podrá actualizarlas.')) return; const n = await WD.unlink(); DS.put('gpc', {}); toast(`Listo: ${n || 'todas las'} citas quedan como texto.`, 4000); };
}
function start() { wire(); docId(); GPW.pj = DS.get('gp_pj') || 'main'; GPW.autoPend = !!DS.get('gp_auto'); libFromCache().finally(() => connect(false)); }
if (window.Office && Office.onReady) Office.onReady(() => start()); else document.addEventListener('DOMContentLoaded', start);

'use strict';
/* ===== GPapers para Word (v40.15; v40.16: subrayados, documento y lo citado a Drive; v40.19: Enter, lo seleccionado, solo en la bibliografía y @claves; v40.20: sugerencias al escribir @, atajos y ventana de búsqueda) =====
   Panel lateral de Word que lee la biblioteca de GPapers desde la carpeta oculta de Google Drive (el mismo ID de cliente y el mismo
   permiso drive.appdata que la app, servido desde el mismo origen) y usa los mismos archivos de la app (js/modelo.js, js/citas.js,
   js/persistencia.js, js/drive.js): las citas salen idénticas a las de GPapers, con los estilos propios incluidos.
   · Cada cita es un control de contenido de Word con la etiqueta «gp:<id>»; lo que cita (papers, páginas y forma) va en los ajustes
     del propio documento (Office settings, dentro del .docx), así que viaja con él a cualquier ordenador.
   · «Actualizar» vuelve a leer la biblioteca y rehace todas las citas y la bibliografía (control «gp:bib»): autores corregidos en
     GPapers, cambio de estilo, letras 2020a/2020b y la numeración de los estilos numéricos (por orden de primera cita).
   · Ajustes del documento: proyecto, estilo y «actualizar al abrir» (gp_pj, gp_style, gp_auto) y su identificador (gp_doc).
   Todo lo que toca Word pasa por WD (abajo): las pruebas lo sustituyen por un Word falso. */

const GPW = {v: '40.20', docIds: new Set(), only: '', tok: null, idx: null, files: null, pj: 'main', lib: null, at: '', group: [], hlPid: ''};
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
const docNoCite = () => (DS.get('gpn') || []).filter(id => GPW.lib?.has(id));   // v40.19: obras solo en la bibliografía (sin cita en el texto)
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
  async insertQuote(text, block) {   // el texto citado, antes de su cita: entre comillas en la línea, o en un párrafo con sangría (bloque)
    await Word.run(async ctx => { const sel = ctx.document.getSelection();
      if (block) { const p = sel.insertParagraph(text, 'After'); p.leftIndent = 36; p.getRange('End').select(); } else sel.insertText(text, 'End').getRange('After').select();
      await ctx.sync(); });
  },
  async where() {   // [{tag, h: 'Capítulo › Apartado'}] de cada control de GPapers, en el orden del documento
    return Word.run(async ctx => {
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag'); return c; }); await ctx.sync();
      const out = [], H = [];
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0);
        if (lv) { H.length = lv - 1; H[lv - 1] = p.text.trim(); return; }
        for (const c of CC[i].items) if (/^gp:/.test(c.tag || '') && c.tag !== 'gp:bib') out.push({tag: c.tag, h: H.filter(Boolean).join(' › ')}); });
      return out; });
  },
  async selection() {   // v40.19: el texto seleccionado; sin selección, el párrafo donde está el cursor (p. ej. una entrada de la bibliografía)
    return Word.run(async ctx => { const sel = ctx.document.getSelection(); sel.load('text'); const par = sel.paragraphs.getFirst(); par.load('text'); await ctx.sync();
      return (sel.text || '').trim() || (par.text || '').trim(); });
  },
  async bibParas() {   // v40.19: los párrafos de la bibliografía: la de GPapers (control gp:bib) y una escrita a mano bajo un título «Referencias», «Bibliografía»…
    return Word.run(async ctx => {
      const B = ctx.document.contentControls.getByTag('gp:bib'); B.load('items'); await ctx.sync();
      const BP = B.items.map(c => { const q = c.paragraphs; q.load('items/text'); return q; });
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag'); return c; }); await ctx.sync();
      const out = BP.flatMap(q => q.items.map(x => ({t: (x.text || '').trim(), gp: true}))), inGp = new Set(out.map(x => x.t)); let lvB = 0;
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0), t = (p.text || '').trim();
        if (lv) { lvB = /^(referencias|bibliograf|references|bibliography|obras citadas|works cited|fuentes)/i.test(t) ? lv : (lvB && lv <= lvB ? 0 : lvB); return; }
        if (lvB && t && !inGp.has(t) && !CC[i].items.some(c => c.tag === 'gp:bib')) out.push({t, gp: false}); });
      return out.filter(x => x.t.length > 25); });
  },
  async beforeCursor() {   // v40.20: el texto del párrafo desde su principio hasta el cursor
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')); r.load('text'); await ctx.sync(); return r.text || ''; });
  },
  async replaceBefore(tok, tag, t) {   // v40.20: cambia el último «tok» antes del cursor por una cita; si no lo encuentra, la pone en el cursor
    return Word.run(async ctx => {
      const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), M = r.search(tok, {matchCase: false}); M.load('items'); await ctx.sync();
      const cc = M.items.length ? M.items[M.items.length - 1].insertContentControl() : sel.insertContentControl(); cc.tag = tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox';
      WD.fill(cc, t); cc.getRange('After').select(); await ctx.sync(); return M.items.length > 0; });
  },
  async replaceKeys(conv) {   // v40.19: @claves y [@clave, p. 45] escritos en el texto → citas de GPapers. conv(texto, 'b' | 'a') → {tag, t} o nada
    return Word.run(async ctx => {
      const out = [];
      for (const [pat, kind] of [['\\[\\@*\\]', 'b'], ['\\[-\\@*\\]', 'b'], ['\\@[-A-Za-z0-9_:]{2,}', 'a']]) {
        const R = ctx.document.body.search(pat, {matchWildcards: true}); R.load('items/text'); await ctx.sync();
        for (const r of R.items) { const x = conv(r.text, kind); if (!x) continue; const cc = r.insertContentControl(); cc.tag = x.tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox'; WD.fill(cc, x.t); out.push(x); }
        await ctx.sync();
      }
      return out; });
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
  for (const id of docNoCite()) if (!cited.has(id)) { cited.add(id); seen.push(id); }   // las de solo bibliografía, detrás (en los numéricos, los últimos números)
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
async function docIdsLoad() {   // papers que ya están en el documento (citados o solo en la bibliografía), para «Solo los del documento»
  const C = docCites(), S = new Set(docNoCite());
  for (const x of await WD.list().catch(() => [])) for (const id of C[x.tag.slice(3)]?.ids || []) S.add(id);
  GPW.docIds = S; return S;
}
function afterChange() { docIdsLoad().then(() => { if (GPW.only === 'doc') drawCite(); }); clearTimeout(GPW.repT); GPW.repT = setTimeout(() => docReport().catch(e => console.debug('[word]', e)), 2500); if ($('#t-doc').classList.contains('on')) drawDoc(); if ($('#t-hl').classList.contains('on')) drawHl(); }

/* ---- Pestaña Subrayados (v40.16) ---- */
const annsOf = p => ['pdf', 'pdf2'].flatMap(k => (p?.[k]?.ann || []).filter(a => a.t).map(a => ({...a, ep: isEpub(p[k].name)}))).sort((a, b) => a.p - b.p || Math.max(...b.q.filter((_, i) => i % 2)) - Math.max(...a.q.filter((_, i) => i % 2)));
function drawHl() {
  const P = db.papers.filter(p => annsOf(p).length).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  if (!P.some(p => p.id === GPW.hlPid)) GPW.hlPid = P[0]?.id || '';
  $('#hlP').innerHTML = P.length ? P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.hlPid ? 'selected' : ''}>${esc(pName(p))} (${esc(p.year || 's. f.')}) · ${esc(shortT(p.alias || p.title, 6))}</option>`).join('') : '<option value="">Ningún paper tiene subrayados</option>';
  const p = GPW.lib?.get(GPW.hlPid), used = DS.get('gpq') || {};
  $('#hlList').innerHTML = p ? annsOf(p).map(a => `<div class="hl${used[a.id] ? ' used' : ''}" style="--c:${esc(a.c)}" data-a="${esc(a.id)}" tabindex="0" title="Clic: insertar entre comillas con su cita y página"><q>${esc(a.t)}</q><small>${a.ep ? 'cap.' : 'p.'} ${a.p + 1}${a.m ? ' · ' + esc(a.m) : ''}</small></div>`).join('') : '';
}
async function insertHl(aid) {
  const p = GPW.lib.get(GPW.hlPid), a = annsOf(p).find(x => x.id === aid); if (!a) return;
  const o = docOpts(), en = o.lang === 'en', t = String(a.t).replace(/\s+/g, ' ').trim(), block = /^apa|^derecho/.test(o.style) && t.split(' ').length >= 40;
  await WD.insertQuote(block ? (/[.!?…]$/.test(t) ? t : t + '.') + ' ' : (en ? `“${t}” ` : `«${t}» `), block);
  const U = DS.get('gpq') || {}; U[aid] = 1; DS.set('gpq')(U);
  await insertCite([p.id], [(a.ep ? 'cap. ' : '') + (a.p + 1)], 'p');
}

/* ---- Pestaña Documento (v40.16): lo citado, dónde y avisos ---- */
async function docState() {
  const C = docCites(), W = await WD.where().catch(() => []), by = new Map();
  for (const w of W) { const c = C[w.tag.slice(3)]; if (!c) continue; c.ids.forEach((id, i) => { if (!by.has(id)) by.set(id, []); by.get(id).push({tag: w.tag, h: w.h, loc: c.locs?.[i] || ''}); }); }
  return by;
}
async function drawDoc() {
  if (!GPW.lib) { $('#docInfo').innerHTML = ''; return; }
  const by = await docState(), ids = [...by.keys()], gone = ids.filter(id => !GPW.lib.has(id)), ok = ids.filter(id => GPW.lib.has(id)).map(id => GPW.lib.get(id)).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  const X = citeCtx(ok.map(p => ({ids: [p.id]}))), lb = p => citeTxt(citeText({ids: [p.id], locs: [''], m: 'n'}, X));
  const retr = ok.filter(p => p.retracted), nolc = ok.filter(p => by.get(p.id).every(x => !x.loc));
  const sec = GPW.docSec || '', S = db.sections, miss = sec ? db.papers.filter(p => p.sectionIds.includes(sec) && !by.has(p.id)) : [];
  let h = `<p><b>${ok.length}</b> ${ok.length === 1 ? 'paper citado' : 'papers citados'} · ${new Set([...by.values()].flat().map(x => x.tag)).size} citas</p>`;
  if (gone.length) h += `<div class="warn">⚠ ${gone.length} ${gone.length === 1 ? 'cita es de un paper que ya no está' : 'citas son de papers que ya no están'} en GPapers (borrados o fusionados). Salen como «[paper que ya no está en GPapers]».</div>`;
  if (retr.length) h += `<div class="warn">⚠ Retractado según OpenAlex: ${retr.map(p => esc(lb(p))).join(', ')}.</div>`;
  h += ok.map(p => { const L = by.get(p.id); return `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo otra vez donde está el cursor">❝</button> <b data-go="${esc(L[0].tag)}" title="Ir a la primera cita">${esc(lb(p))}</b> · ${L.length} ${L.length === 1 ? 'vez' : 'veces'}${nolc.includes(p) ? ' · <small>sin página</small>' : ''}<br><small>${L.map((x, i) => `<a href="#" data-go="${esc(x.tag)}" data-n="${i}">${esc(x.h || 'Sin título')}${x.loc ? ', ' + esc(locLbl(x.loc)) : ''}</a>`).join(' · ')}</small></div>`; }).join('');
  const BP = await WD.bibParas().catch(() => []), NCs = new Set(docNoCite()), stale = [], unk = [];   // v40.19: obras de la bibliografía sin cita en el texto
  for (const x of BP) { const p = paperFromText(x.t); if (p) { if (!by.has(p.id) && !NCs.has(p.id) && !stale.includes(p)) stale.push(p); } else if (!x.gp) unk.push(x.t); }
  if (stale.length) h += `<div class="warn">⚠ En la bibliografía pero <b>sin cita en el texto</b>: ${stale.map(p => `<a href="#" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">${esc(pName(p))} (${esc(p.year || 's. f.')})</a>`).join(', ')}. Cítalos (clic) o pulsa «Actualizar todo» para quitarlos de la bibliografía de GPapers.</div>`;
  if (unk.length) h += `<div class="warn">⚠ ${unk.length} ${unk.length === 1 ? 'referencia escrita a mano no está' : 'referencias escritas a mano no están'} en GPapers, así que no puedo comprobar si se citan: ${unk.slice(0, 3).map(t => '«' + esc(shortT(t, 8)) + '»').join(', ')}${unk.length > 3 ? '…' : ''}</div>`;
  const NC = docNoCite().filter(id => !by.has(id)).map(id => GPW.lib.get(id));
  if (NC.length) h += `<p class="small"><b>Solo en la bibliografía</b> (a propósito, sin cita en el texto):</p>` + NC.map(p => `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">❝</button> ${esc(lb(p))} <button class="lnk" data-nc="${esc(p.id)}" title="Quitarlo de la bibliografía">✕</button></div>`).join('');
  h += `<label>Papers de una sección aún sin citar <select id="dSec"><option value="">Elige una sección…</option>${S.map(s => `<option value="${esc(s.id)}" ${s.id === sec ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`
    + (sec ? (miss.length ? miss.map(p => `<div class="dl">${esc(pName(p))} (${esc(p.year || 's. f.')}) · <small>${esc(p.alias || p.title)}</small></div>`).join('') : '<p class="small">Todos los de esa sección están citados.</p>') : '');
  $('#docInfo').innerHTML = h;
  $('#dSec').onchange = e => { GPW.docSec = e.target.value; drawDoc(); };
}

/* ---- Lo citado, a Drive (v40.16): GPapers lo enseña en la ficha de cada paper («Citado en…») ---- */
const repName = () => (GPW.pj === 'main' ? 'gpapers-word-' : `gpapers-p-${GPW.pj}-word-`) + docId() + '.json';
function docName() { try { const u = Office.context.document.url || ''; return decodeURIComponent(u.split(/[\\/]/).pop() || '') || 'Documento de Word'; } catch (e) { return 'Documento de Word'; } }
async function docReport() {
  if (!GPW.tok || !GPW.lib) return;
  const by = await docState(), cites = {};
  for (const [id, L] of by) if (GPW.lib.has(id)) cites[id] = {n: L.length, at: [...new Set(L.map(x => x.h).filter(Boolean))].slice(0, 30), locs: L.map(x => x.loc).filter(Boolean).slice(0, 30)};
  const body = JSON.stringify({app: 'gpapers', kind: 'word', v: 1, doc: {id: docId(), name: docName()}, pj: GPW.pj, at: new Date().toISOString(), cites}), sig = syHash(body.replace(/"at":"[^"]*"/, ''));
  if (sig === GPW.repSig) return;
  const name = repName(), f = (GPW.files || []).find(x => x.name === name) || (await syLs(GPW.tok, `name = '${name}'`))[0];
  const r = await syUpload(GPW.tok, f?.id, name, body, 'application/json'); GPW.repSig = sig; if (!f && r?.id) (GPW.files ||= []).push({id: r.id, name});
}

/* ---- v40.19: solo en la bibliografía, lo seleccionado y @claves ---- */
function toggleNoCite(id) {
  const N = DS.get('gpn') || [], i = N.indexOf(id); if (i >= 0) N.splice(i, 1); else N.push(id); DS.put('gpn', N);
  const p = GPW.lib.get(id); toast(i >= 0 ? 'Ya no va en la bibliografía sin cita.' : `${pName(p)} (${p.year || 's. f.'}) irá en la bibliografía aunque no lo cites en el texto.`, 3500);
  drawCite(); updateAll(true).catch(() => {});
}
const nrm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function paperFromText(t) {   // la entrada de la bibliografía (o un trozo con el título) → su paper
  const T = ' ' + nrm(t) + ' '; if (T.length < 6) return null;
  const H = db.papers.map(p => ({p, k: nrm(p.title).split(' ').slice(0, 8).join(' ')})).filter(x => x.k.length > 8 && T.includes(' ' + x.k));
  return H.length ? H.sort((a, b) => b.k.length - a.k.length)[0].p : null;
}
async function fromSelection() {
  const t = await WD.selection(); if (!t) return toast('Selecciona en Word un texto o pon el cursor en una entrada de la bibliografía.', 4000);
  const p = paperFromText(t);
  if (p) { GPW.only = p.id; $('#q').value = ''; drawCite(); toast('Pon el cursor donde va la cita y haz clic en el paper.', 4000); return p.id; }
  GPW.only = ''; $('#q').value = t.split(/\s+/).slice(0, 6).join(' '); drawCite(); return '';
}
const keyGuess = p => { const a = pAuthP(p)[0]?.l || 'anon'; return nrm(a).replace(/ /g, '') + (p.year || '') + (nrm(p.title).split(' ').find(w => w.length > 3 && !['the', 'and', 'for', 'del', 'los', 'las', 'una', 'con', 'por', 'que'].includes(w)) || ''); };
function keyResolve(k) {   // la clave escrita → su paper: la clave fija de GPapers; si no tiene, la que le daría GPapers; o el principio, si solo hay uno
  const q = String(k).toLowerCase(), P = db.papers;
  const ex = P.filter(p => (p.key || '').toLowerCase() === q); if (ex.length === 1) return ex[0];
  const g = P.filter(p => !p.key && keyGuess(p) === q); if (g.length === 1) return g[0];
  if (q.length < 4) return null;
  const pre = P.filter(p => (p.key || '').toLowerCase().startsWith(q) || keyGuess(p).startsWith(q)); return pre.length === 1 ? pre[0] : null;
}
function parseKeys(t, kind) {   // «[@a, p. 45; -@b]» o «@a» → {ids, locs, m} o {bad: [claves]}
  if (kind === 'a') { const p = keyResolve(t.slice(1)); return p ? {ids: [p.id], locs: [''], m: 'n'} : {bad: [t]}; }
  const m = /^\[(.{1,300})\]$/s.exec(t); if (!m) return null;
  const parts = m[1].split(';').map(x => x.trim()).filter(Boolean), ids = [], locs = [], bad = []; let y = false;
  for (const x of parts) { const r = /^(-?)@([-A-Za-z0-9_:]+)\s*(?:,\s*(.*))?$/.exec(x); if (!r) { bad.push(x); continue; }
    const p = keyResolve(r[2]); if (!p) { bad.push('@' + r[2]); continue; } ids.push(p.id); locs.push((r[3] || '').replace(/^(pp?\.|p[aá]gs?\.)\s*/i, '').trim()); if (r[1]) y = true; }
  return bad.length ? {bad} : {ids, locs, m: y && ids.length === 1 ? 'y' : 'p'};
}
async function convertKeys(quiet) {
  if (!GPW.lib) return 0;
  const C = docCites(), bad = [], failed = new Set();
  const out = await WD.replaceKeys((t, kind) => {
    if (kind === 'a' && failed.has(t.toLowerCase())) return null;
    const c = parseKeys(t, kind); if (!c) return null;
    if (c.bad) { if (kind === 'b') { (t.match(/@[-A-Za-z0-9_:]+/g) || []).forEach(k => failed.add(k.toLowerCase())); bad.push(...c.bad); } else if (keyResolve(t.slice(1)) === null && /^@[a-z]/i.test(t) && t.length > 4) bad.push(t); return null; }
    const cid = uid(); C[cid] = c; return {tag: 'gp:' + cid, t: citeText(c, citeCtx([c]))};
  });
  if (out.length) { DS.set('gpc')(C); await DS.save(); }
  if (!quiet || out.length || bad.length) toast((out.length ? `${out.length} ${out.length === 1 ? 'clave convertida' : 'claves convertidas'} en cita.` : 'No hay @claves que convertir.') + (bad.length ? ` Sin encontrar: ${[...new Set(bad)].slice(0, 5).join(', ')}.` : ''), 4500);
  return out.length;
}

/* ---- v40.20: sugerencias al escribir @ en el documento ----
   Word no deja poner nada junto al cursor: al escribir «@gar» el panel lo ve (cada vez que se mueve el cursor) y propone los papers;
   clic en uno, o Ctrl+Alt+Mayús+1…5 sin salir del texto (Word 2408 o posterior), y «@gar» se cambia por la cita. */
const SUG = {tok: '', q: '', y: false, L: [], t: 0};
function sugFind(q) {
  const qq = q.toLowerCase(), sur = qq.replace(/\d.*$/, ''), yr = (/\d{1,4}/.exec(qq) || [''])[0];
  return db.papers.map(p => { const k = (p.key || keyGuess(p)).toLowerCase(), a = nrm(pAuthP(p)[0]?.l || p.title).replace(/ /g, '');
      const sc = !qq ? 1 : k.startsWith(qq) ? 4 : (sur && a.startsWith(sur) && (!yr || String(p.year || '').startsWith(yr))) ? 3 : (sur.length > 2 && nrm(p.title).includes(nrm(sur))) ? 1 : 0;
      return {p, sc: sc + (sc && GPW.docIds.has(p.id) ? .5 : 0)}; })
    .filter(x => x.sc).filter((x, _, A) => !A.some(y => y.sc >= 4) || x.sc >= 4).sort((a, b) => b.sc - a.sc || COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0)).slice(0, 5).map(x => x.p);
}
async function sugCheck() {
  if (!GPW.lib) return sugHide();
  const before = await WD.beforeCursor().catch(() => ''), m = /(^|[\s(\[;])(\[?)(-?)@([-A-Za-z0-9_:]*)$/.exec(before);
  if (!m) return sugHide();
  SUG.tok = m[2] + m[3] + '@' + m[4]; SUG.q = m[4]; SUG.y = !!m[3]; SUG.L = sugFind(m[4]); drawSug();
}
function sugHide() { SUG.tok = ''; SUG.L = []; const b = $('#sug'); if (b) b.hidden = true; }
function drawSug() {
  const b = $('#sug'), X = citeCtx([]);
  b.hidden = false;
  b.innerHTML = `<small>${esc(SUG.tok)} · clic o <b>Ctrl+Alt+Mayús+número</b></small>` + (SUG.L.length ? SUG.L.map((p, i) => `<div class="sg" data-sg="${i}" title="${esc(p.title)}"><kbd>${i + 1}</kbd> <b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b> <span>${esc(shortT(p.alias || p.title, 6))}</span></div>`).join('') : '<p class="small">Ningún paper empieza así.</p>');
}
async function sugPick(i) {
  if (!SUG.tok) await sugCheck();
  const p = SUG.L[i]; if (!p) return toast(SUG.tok ? 'No hay sugerencia ' + (i + 1) + '.' : 'Escribe @ y el principio del autor o de la clave.');
  const cid = uid(), C = docCites(), c = C[cid] = {ids: [p.id], locs: [$('#loc').value.trim()], m: SUG.y ? 'y' : modeNow()}; DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
  await WD.replaceBefore(SUG.tok, 'gp:' + cid, citeText(c, citeCtx(all))); await DS.save();
  $('#loc').value = ''; sugHide(); toast('Cita insertada.'); afterChange();
}
const sugSoon = () => { clearTimeout(SUG.t); SUG.t = setTimeout(() => sugCheck().catch(() => {}), 250); };

/* ---- v40.20: ventana de búsqueda (buscar.html), como una ventanita aparte: escribes, flechas y Enter ---- */
function openFinder() {
  if (!Office.context?.ui?.displayDialogAsync) return toast('Este Word no abre ventanas de complementos.');
  const u = new URL('buscar.html', location.href); u.searchParams.set('pj', GPW.pj); u.searchParams.set('st', docStyle()); u.searchParams.set('m', modeNow());
  return new Promise(ok => Office.context.ui.displayDialogAsync(u.href, {height: 55, width: 32, displayInIframe: false}, r => {
    if (r.status !== 'succeeded') { toast('No se pudo abrir la ventana: ' + (r.error?.message || ''), 4000); return ok(false); }
    const d = r.value;
    d.addEventHandler(Office.EventType.DialogMessageReceived, a => { let m = {}; try { m = JSON.parse(a.message); } catch (e) {} d.close();
      if (m.ids?.length) insertCite(m.ids.filter(id => GPW.lib.has(id)), m.locs || [], ['p', 'n', 'y'].includes(m.m) ? m.m : 'p').catch(e => toast('No se pudo insertar: ' + e.message, 4000)); });
    ok(true); }));
}
function wireShortcuts() {   // atajos de teclado (atajos.json): solo con el panel en «tiempo de ejecución compartido» (Word 2408 o posterior)
  const A = Office.actions; if (!A?.associate) return false;
  for (let i = 0; i < 5; i++) A.associate('gpSug' + (i + 1), () => sugPick(i).catch(e => toast(e.message, 4000)));
  A.associate('gpBuscar', () => openFinder());
  A.associate('gpPanel', () => Office.addin?.showAsTaskpane?.());
  return true;
}
function watchTyping() {
  try { Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, sugSoon); } catch (e) {}
  try { if (Office.context.requirements?.isSetSupported?.('WordApi', '1.6')) Word.run(async ctx => { ctx.document.onParagraphChanged.add(async () => sugSoon()); await ctx.sync(); }).catch(() => {}); } catch (e) {}
}

/* ---- Pestaña Citar ---- */
const tagName = id => db.tags.find(t => t.id === id)?.name || '';
function matches(p, q) {
  if (!q) return true; const h = [p.title, p.alias, p.year, p.venue, p.key, ...(p.authors || []), ...p.tagIds.map(tagName)].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every(w => h.includes(w));
}
function drawCite() {
  const q = $('#q').value.trim(), s = $('#fSec').value, t = $('#fTag').value, X = citeCtx([]);
  const only = GPW.only, N = new Set(docNoCite());
  $('#onlyBar').hidden = !only; if (only) $('#onlyBar').innerHTML = (only === 'doc' ? 'Solo los papers de este documento' : 'El paper de lo seleccionado') + ' <button class="lnk" id="bAllP">Ver todos</button>';
  $('#fDoc').checked = only === 'doc';
  const L = db.papers.filter(p => (only === 'doc' ? GPW.docIds.has(p.id) : !only || p.id === only) && matches(p, q) && (!s || p.sectionIds.includes(s)) && (!t || p.tagIds.includes(t))).sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0));
  const R = {leido: '✔', leyendo: '📖', por_leer: ''};
  $('#list').innerHTML = L.slice(0, 80).map(p => `<div class="it${p.cited ? ' cit' : ''}" data-id="${esc(p.id)}" tabindex="0" title="Clic: insertar la cita · Mayús+clic o ＋: añadirla a un grupo"><div class="itx"><b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b> <small>${R[p.reading] || ''}${p.retracted ? ' ⚠' : ''}</small><br><span>${esc(p.alias || p.title)}</span></div><button class="add" data-add="${esc(p.id)}" title="Añadir al grupo">＋</button><button class="add nc${N.has(p.id) ? ' on' : ''}" data-nc="${esc(p.id)}" title="${N.has(p.id) ? 'Va en la bibliografía sin cita: clic para quitarlo' : 'Ponerlo en la bibliografía sin citarlo en el texto'}">📚</button></div>`).join('')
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
  if (GPW.only && GPW.only !== 'doc') { GPW.only = ''; drawCite(); }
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
function drawAll() { docIdsLoad().then(() => GPW.only === 'doc' && drawCite()); drawFilters(); drawCite(); drawCfg(); stInfo(); drawHl(); drawDoc(); }

/* ---- Arranque ---- */
function wire() {
  $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + b.dataset.tab)); if (b.dataset.tab === 'doc') drawDoc(); if (b.dataset.tab === 'hl') drawHl(); });
  $('#q').oninput = drawCite;
  $('#sug').onclick = e => { const g = e.target.closest('[data-sg]'); if (g) sugPick(+g.dataset.sg).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#bFind').onclick = () => openFinder();
  $('#q').onkeydown = e => { const f = $('#list .it'); if (!f) return; if (e.key === 'Enter') { e.preventDefault(); pick(f.dataset.id, e.shiftKey); } else if (e.key === 'ArrowDown') { e.preventDefault(); f.focus(); } };   // v40.19: Enter = el primero
  $('#fDoc').onchange = e => { GPW.only = e.target.checked ? 'doc' : ''; docIdsLoad().then(drawCite); };
  $('#onlyBar').onclick = e => { if (e.target.id === 'bAllP') { GPW.only = ''; drawCite(); } };
  $('#bSel').onclick = () => fromSelection().catch(er => toast('No se pudo leer la selección: ' + er.message, 4000));
  $('#bKeys').onclick = () => convertKeys().then(n => n && updateAll(true)).catch(er => toast('No se pudo: ' + er.message, 4000)); $('#fSec').onchange = drawCite; $('#fTag').onchange = drawCite;
  $('#list').onclick = e => { const nc = e.target.closest('[data-nc]'); if (nc) return toggleNoCite(nc.dataset.nc); const a = e.target.closest('[data-add]'); if (a) return pick(a.dataset.add, true); const it = e.target.closest('.it'); if (it) pick(it.dataset.id, e.shiftKey); };
  $('#list').onkeydown = e => { const it = e.target.closest('.it'); if (!it) return; if (e.key === 'Enter') { e.preventDefault(); pick(it.dataset.id, e.shiftKey); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = e.key === 'ArrowDown' ? it.nextElementSibling : it.previousElementSibling; if (n?.classList.contains('it')) n.focus(); else if (e.key === 'ArrowUp') $('#q').focus(); } };
  $('#grp').onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { GPW.group.splice(+r.dataset.rm, 1); drawGroup(); } else if (e.target.id === 'bGrp') insertGroup(); };
  $('#bUpd').onclick = () => connect(false).then(() => convertKeys(true)).then(() => updateAll()).catch(e => toast(e.message, 4000));
  $('#hlP').onchange = e => { GPW.hlPid = e.target.value; drawHl(); };
  $('#hlList').onclick = e => { const a = e.target.closest('[data-a]'); if (a) insertHl(a.dataset.a).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#docInfo').onclick = e => { const c = e.target.closest('[data-cite]'); if (c) return insertCite([c.dataset.cite], [$('#loc').value.trim()], modeNow()).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); const n = e.target.closest('[data-nc]'); if (n) return toggleNoCite(n.dataset.nc), drawDoc(); const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); WD.goTo(g.dataset.go, 0).catch(() => {}); } };
  $('#bBib').onclick = () => insertBib().catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#cPj').onchange = e => { DS.put('gp_pj', e.target.value); GPW.pj = e.target.value; connect(true); };
  $('#cSty').onchange = e => { DS.put('gp_style', e.target.value); drawCite(); stInfo(); updateAll().catch(() => {}); };
  $('#cAuto').onchange = e => DS.put('gp_auto', e.target.checked);
  $('#bUnlink').onclick = async () => { if (!confirm('¿Dejar todas las citas y la bibliografía como texto normal? El panel ya no podrá actualizarlas.')) return; const n = await WD.unlink(); DS.put('gpc', {}); toast(`Listo: ${n || 'todas las'} citas quedan como texto.`, 4000); };
}
function start() { wire(); wireShortcuts(); watchTyping(); docId(); GPW.pj = DS.get('gp_pj') || 'main'; GPW.autoPend = !!DS.get('gp_auto'); libFromCache().finally(() => connect(false)); }
if (window.Office && Office.onReady) Office.onReady(() => start()); else document.addEventListener('DOMContentLoaded', start);

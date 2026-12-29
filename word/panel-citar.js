'use strict';
/* GPaper para Word: citar (pestaña Citar, localizador, prefijo y sufijo), solo en la bibliografía, @claves, sugerencias al escribir @ y la ventana de búsqueda.
   Se carga después de panel-documento.js (el mapa está en la cabecera de panel.js). */
/* ---- v40.19: solo en la bibliografía, lo seleccionado y @claves ---- */
async function editAtCursor() {   // «Editar cita» de la cinta
  const tag = await WD.citeAtCursor().catch(() => '');
  if (!tag || isBibTag(tag) || !docCites()[tag.slice(3)]) return toast('Pon el cursor dentro de una cita de GPaper y pulsa otra vez «Editar cita».', 4000);
  edOpen(tag);
}
async function addBib(ids) {   // obras a la bibliografía sin citarlas (las que ya están, se quedan como están)
  const N = DS.get('gpn') || [], X = DS.get('gpx') || [], add = [], back = [], was = [];
  for (const id of ids) { if (!GPW.lib.has(id)) continue;
    if (X.includes(id)) { X.splice(X.indexOf(id), 1); back.push(id); } else if (GPW.docIds.has(id) || N.includes(id)) was.push(id); else { N.push(id); add.push(id); } }
  if (!add.length && !back.length) return toast(was.length ? `${pName(GPW.lib.get(was[0]))} ya está en la bibliografía.` : 'No hay nada que añadir.', 3500);
  DS.put('gpn', N); DS.put('gpx', X); await DS.save();
  const C = docCites(), on = (await WD.list()).filter(x => C[x.tag.slice(3)]);
  await updateAll(true, on.length || docNoCite().length ? 'end' : false);
  const p = GPW.lib.get([...add, ...back][0]), n = add.length + back.length;
  toast(n === 1 ? `${pName(p)} (${p.year || sinA()}) añadido a la bibliografía.` : `${n} obras añadidas a la bibliografía.`, 3500, async () => { const N2 = (DS.get('gpn') || []).filter(id => !add.includes(id)), X2 = [...(DS.get('gpx') || []), ...back]; DS.put('gpn', N2); DS.put('gpx', X2); await DS.save(); await updateAll(true); afterChange(); });
  afterChange();
}
async function addBibAsk() {   // «Añadir a bibliografía» de la cinta: lo seleccionado, si es el título de un paper; si no, la ventana de búsqueda
  await docIdsLoad();
  const t = await WD.selection(true).catch(() => ''), p = t && paperFromText(t);
  if (p) return addBib([p.id]);
  return openFinder('', true);
}
async function bibBoxGo(sel, msg) {   // los botones de la cinta abren el recuadro de las bibliografías y ponen el foco donde toca
  GPW.bbOpen = true; await drawDoc(); const d = $('#bibBox'), el = d && d.querySelector(sel); if (!el) return false;
  d.open = true; el.scrollIntoView({block: 'center'}); el.focus(); if (msg) toast(msg, 4500); return true;
}
async function bibEditOpen() {   // «Editar bibliografía» de la cinta
  GPW.bbOpen = true; await drawDoc(); const d = $('#bibBox'); if (d) { d.open = true; d.scrollIntoView({block: 'start'}); } else toast('Aún no hay obras en el documento.');
}
function bbFind() {   // buscar obras para añadirlas a la bibliografía sin citarlas
  const q = $('#bbQ').value.trim(), N = new Set(docNoCite()), L = q.length < 2 ? [] : db.papers.filter(p => matches(p, q) && !GPW.docIds.has(p.id) && !N.has(p.id)).slice(0, 8);
  $('#bbR').innerHTML = L.map(p => `<div class="dl"><button class="add" data-bba="${esc(p.id)}" title="Añadirla a la bibliografía sin cita">＋</button> ${nt(`${pName(p)} (${p.year || sinA()})`)} ${nt(shortT(p.title, 8), 'small')}</div>`).join('') || (q.length >= 2 ? '<p class="small">Nada que añadir con eso.</p>' : '');
}
async function bibExclude(id) {   // una obra citada sale o no de la bibliografía
  const X = DS.get('gpx') || [], i = X.indexOf(id); if (i >= 0) X.splice(i, 1); else X.push(id); DS.put('gpx', X);
  await updateAll(true); const p = GPW.lib.get(id); toast(i >= 0 ? `${pName(p)} vuelve a la bibliografía.` : `${pName(p)} ya no sale en la bibliografía (la cita sigue en el texto).`, 3500, () => bibExclude(id)); drawDoc();
}
function toggleNoCite(id) {
  const N = DS.get('gpn') || [], i = N.indexOf(id); if (i >= 0) N.splice(i, 1); else N.push(id); DS.put('gpn', N);
  const p = GPW.lib.get(id); toast(i >= 0 ? 'Ya no va en la bibliografía sin cita.' : `${pName(p)} (${p.year || sinA()}) irá en la bibliografía aunque no lo cites en el texto.`, 3500, () => toggleNoCite(id));
  drawCite(); updateAll(true, autoBib() && i < 0 ? 'end' : false).catch(() => {});
}
const nrm = t => norm(t || '').replace(/[^a-z0-9]+/g, ' ').trim();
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
function keyResolve(k) {   // la clave escrita → su paper: la clave fija de GPaper; si no tiene, la que le daría GPaper; o el principio, si solo hay uno
  const q = String(k).toLowerCase(), P = db.papers;
  const ex = P.filter(p => (p.key || '').toLowerCase() === q); if (ex.length === 1) return ex[0];
  const g = P.filter(p => !p.key && keyGuess(p) === q); if (g.length === 1) return g[0];
  if (q.length < 4) return null;
  const pre = P.filter(p => (p.key || '').toLowerCase().startsWith(q) || keyGuess(p).startsWith(q)); return pre.length === 1 ? pre[0] : null;
}
function parseKeys(t, kind) {   // «[@a, p. 45; -@b]» o «@a» → {ids, locs, m, sec} o {bad: [claves]}
  if (kind === 'a') { const p = keyResolve(t.slice(1)); return p ? {ids: [p.id], locs: [''], m: 'n'} : {bad: [t]}; }
  const m = /^\[(.{1,300})\]$/s.exec(t); if (!m) return null;
  const parts = m[1].split(';').map(x => x.trim()).filter(Boolean), ids = [], locs = [], sec = [], bad = []; let y = false;
  for (let x of parts) { const s = /^([^@]{2,200}?)(?:,\s*([^,@]{1,20}?))?,?\s+(?:(?:como se )?cit(?:ado|ó) (?:en|por)|(?:as )?cited in|quoted in|qtd\. in)\s+(?=@)/i.exec(x); if (s) x = x.slice(s[0].length);   // [Smith, 2010, citado en @garcia2020, p. 45]: lo que copia GPaper en Markdown
    const r = /^(-?)@([-A-Za-z0-9_:]+)\s*(?:,\s*(.*))?$/.exec(x); if (!r) { bad.push(x); continue; }
    const p = keyResolve(r[2]); if (!p) { bad.push('@' + r[2]); continue; } ids.push(p.id); sec.push(s ? secParse(s[1], s[2]) : 0); locs.push((r[3] || '').replace(/^(pp?\.|p[aá]gs?\.)\s*/i, '').trim()); if (r[1]) y = true; }
  return bad.length ? {bad} : {ids, locs, ...(sec.some(Boolean) ? {sec} : {}), m: y && ids.length === 1 ? 'y' : 'p'};
}
async function convertKeys(quiet) {
  if (!GPW.lib) return 0;
  const C = docCites(), bad = [], failed = new Set();
  const out = await WD.replaceKeys((t, kind) => {
    if (kind === 'a' && failed.has(t.toLowerCase())) return null;
    const c = parseKeys(t, kind); if (!c || kind === 's' && (c.bad || !c.sec)) return null; if (!c.bad) citeSecFix(c);
    if (c.bad) { if (kind === 'b') { (t.match(/@[-A-Za-z0-9_:]+/g) || []).forEach(k => failed.add(k.toLowerCase())); bad.push(...c.bad); } else if (keyResolve(t.slice(1)) === null && /^@[a-z]/i.test(t) && t.length > 4) bad.push(t); return null; }
    const cid = uid(), t0 = citeText(c, citeCtx([c])); c.tx = citeTxt(t0); C[cid] = blMark(c); DS.set('gp_last')(c.ids); return {tag: 'gp:' + cid, t: t0};
  });
  if (out.length) { DS.set('gpc')(C); await DS.save(); }
  const undo = out.length ? () => undoCites(out.map(x => x.tag), new Map(out.map(x => [x.tag, x.orig]))) : null;
  if (!quiet || out.length || bad.length) toast((out.length ? `${out.length} ${out.length === 1 ? 'clave convertida' : 'claves convertidas'} en cita.` : 'No hay @claves que convertir.') + (bad.length ? ` Sin encontrar: ${[...new Set(bad)].slice(0, 5).join(', ')}.` : ''), 4500, undo);
  return out.length;
}

/* ---- v40.20: sugerencias al escribir @ en el documento ----
   Word no deja poner nada junto al cursor: al escribir «@gar» el panel lo ve (cada vez que se mueve el cursor) y propone los papers;
   clic en uno, o Ctrl+Alt+Mayús+1…5 sin salir del texto (Word 2408 o posterior), y «@gar» se cambia por la cita. */
const SUG = {tok: '', q: '', join: '', y: false, L: [], t: 0};
function sugFind(q) {
  if (isIbid(q)) return lastIds().map(id => GPW.lib.get(id)).slice(0, 5);   // @ibid → lo último que citaste
  const qq = q.toLowerCase(), sur = qq.replace(/\d.*$/, ''), yr = (/\d{1,4}/.exec(qq) || [''])[0];
  return db.papers.map(p => { const k = (p.key || keyGuess(p)).toLowerCase(), a = nrm(pAuthP(p)[0]?.l || p.title).replace(/ /g, '');
      const sc = !qq ? 1 : k.startsWith(qq) ? 4 : (sur && a.startsWith(sur) && (!yr || String(p.year || '').startsWith(yr))) ? 3 : (sur.length > 2 && nrm(p.title).includes(nrm(sur))) ? 1 : 0;
      return {p, sc: sc + (sc && GPW.docIds.has(p.id) ? .5 : 0)}; })
    .filter(x => x.sc).filter((x, _, A) => !A.some(y => y.sc >= 4) || x.sc >= 4).sort((a, b) => b.sc - a.sc || COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0)).slice(0, 5).map(x => x.p);
}
const autoKey = () => DS.get('gp_autok') !== false;   // «@clave» seguida de espacio o signo se convierte sola en cita
/* preferencias de quien escribe (en este ordenador): el símbolo que lanza las sugerencias, cómo se ven y el color */
const PREF = k => { try { return localStorage.getItem('gpw-' + k); } catch (e) { return null; } };
const prefSet = (k, v) => { try { localStorage.setItem('gpw-' + k, v); } catch (e) {} };
const trig = () => ['@', '@@', '#', '+', '\\'].includes(PREF('trig')) ? PREF('trig') : '@';
const sMode = () => ['ghost', 'win', 'panel'].includes(PREF('smode')) ? PREF('smode') : 'ghost';   // gris en el texto, ventana que se abre sola, o solo el panel
const sColor = () => PREF('scolor') !== '0';
async function sugCheck() {
  if (!GPW.lib || SUG.busy || GPW.finTok) return;
  SUG.busy = true; try { await citeExit('', false); } finally { SUG.busy = false; }   // v0.67: lo escrito detrás de una cita, fuera de ella
  const T = rxEsc(trig()), before = await WD.beforeCursor().catch(() => '');
  const jm = new RegExp('(;?)' + T + '([-A-Za-z0-9_:]*)([\\t\\s,.;:)]?)$').exec(before), nr = jm && await WD.near(jm[0]).catch(() => null);
  if (nr) {   // v0.67: @ o ;@ pegado a una cita: la obra se une a ella
    const join = joinable(nr) ? nr.tag : '', tok = (join ? jm[1] : '') + trig() + jm[2], end = jm[3];
    if (end === '\t' && sMode() !== 'win' && SUG.L.length && SUG.tok === tok) return sugPick(0, true);
    if (end) { const p = autoKey() && /^[A-Za-z][-A-Za-z0-9_:]{2,}$/.test(jm[2]) && keyResolve(jm[2]);
      return p && (/\d/.test(jm[2]) || (p.key || '').toLowerCase() === jm[2].toLowerCase()) ? keyAuto(p, tok, false, join) : sugHide(); }
    return sugShow(tok, jm[2], false, join);
  }
  const tb = sMode() !== 'win' && new RegExp('(^|[\\s(\\[;])(\\[?)(-?)' + T + '([-A-Za-z0-9_:]*)\\t$').exec(before);   // Tab acepta la primera sugerencia
  if (tb && SUG.L.length && SUG.q === tb[4]) return sugPick(0, true);
  const m = new RegExp('(^|[\\s(\\[;])(\\[?)(-?)' + T + '([-A-Za-z0-9_:]*)$').exec(before);
  const k = !m && autoKey() && new RegExp('(^|[\\s(;])(-?)' + T + '([A-Za-z][-A-Za-z0-9_:]{2,})[\\s,.;:)]$').exec(before);
  if (k) { const p = keyResolve(k[3]); if (p && (/\d/.test(k[3]) || (p.key || '').toLowerCase() === k[3].toLowerCase())) return keyAuto(p, k[2] + trig() + k[3], !!k[2]); }
  if (!m) return sugHide();
  return sugShow(m[2] + m[3] + trig() + m[4], m[4], !!m[3], '');
}
async function sugShow(tok, q, y, join) {   // join = la cita a la que se une
  const fresh = tok !== SUG.tok;
  SUG.tok = tok; SUG.q = q; SUG.y = y; SUG.join = join; SUG.L = sugFind(q); drawSug();
  if (sMode() === 'win' && !q && fresh) return openFinder(tok);   // la ventanita, en cuanto escribes el símbolo
  if (fresh || sMode() === 'ghost') await sugUI().catch(e => console.debug('[sug]', e));
}
function ghostText() {   // lo que falta de la clave, en gris, y a qué cita lleva
  const p = SUG.L[0]; if (!p) return '';
  const k = (p.key || keyGuess(p)), q = SUG.q.toLowerCase(), X = citeCtx([]), lab = citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p));
  return (q && k.toLowerCase().startsWith(q) ? k.slice(q.length) : '') + ' → ' + lab + ' (Tab)';
}
async function sugUI() {   // el color de la clave y el gris, solo si cambian
  const st = {tok: SUG.tok, ghost: sMode() === 'ghost' ? ghostText() : '', color: sColor()}, sig = JSON.stringify(st);
  if (sig === SUG.ui) return; const prev = SUG.ghost; SUG.ui = sig; SUG.ghost = st.ghost;
  SUG.busy = true; try { await WD.typeUI(st.ghost || st.color ? st : null, prev); } finally { SUG.busy = false; }
}
async function sugClear() { if (!SUG.ui) return; const prev = SUG.ghost; SUG.ui = ''; SUG.ghost = ''; SUG.busy = true; try { await WD.typeUI(null, prev); } catch (e) { console.debug('[sug]', e); } finally { SUG.busy = false; } }
async function keyAuto(p, tok, y, join) {   // la @clave escrita entera pasa a cita sin tocar nada; el cursor sigue donde estaba
  SUG.busy = true;
  try { SUG.busy = false; await sugClear(); SUG.busy = true;
    if (join && await joinCite(join, [p.id], [''], tok, {stay: true})) return sugHide(true);
    const cid = uid(), C = docCites(), c = C[cid] = blMark({ids: [p.id], locs: [''], m: y ? 'y' : 'n'}); DS.set('gpc')(C);
    const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
    const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok, 'gp:' + cid, t0, true); await DS.save(); sugHide(true);
    const bib = await bibAfter(); toast(`${tok} → cita${bib ? ' y a la bibliografía' : ''}.`, 3000, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange(); }
  finally { SUG.busy = false; }
}
function sugHide(done) { const had = SUG.tok; SUG.tok = ''; SUG.q = ''; SUG.join = ''; SUG.L = []; const b = $('#sug'); if (b) b.hidden = true; if (had && !done) sugClear(); }
function drawSug() {
  const b = $('#sug'), X = citeCtx([]), A = shortcutLbl('gpSug1');
  b.hidden = false;
  b.innerHTML = `<small>${esc(SUG.tok)} · ${SUG.join ? '<b>se une a la cita de al lado</b> · ' : ''}${sMode() === 'ghost' ? '<b>Tab</b> acepta la primera · ' : ''}clic o <b>${esc(A.replace(/1$/, tr('número')))}</b></small>` + (SUG.L.length ? SUG.L.map((p, i) => `<div class="sg" data-sg="${i}" title="${esc(p.title)}"${NT}><kbd>${i + 1}</kbd> <b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b> <span>${esc(shortT(p.alias || p.title, 6))}</span></div>`).join('') : '<p class="small">Ningún paper empieza así.</p>');
}
async function sugPick(i, tab) {
  if (!SUG.tok) await sugCheck();
  const p = SUG.L[i]; if (!p) return toast(SUG.tok ? 'No hay sugerencia ' + (i + 1) + '.' : `Escribe ${trig()} y el principio del autor o de la clave.`);
  SUG.busy = true;
  try { const tok = SUG.tok, join = SUG.join; SUG.busy = false; await sugClear(); SUG.busy = true;
    if (join && await joinCite(join, [p.id], [locNow()], tok + (tab ? '\t' : ''))) { locClear(); return sugHide(true); }
    const cid = uid(), C = docCites(), c = C[cid] = blMark({ids: [p.id], locs: [locNow()], m: SUG.y ? 'y' : modeNow()}); DS.set('gpc')(C);
    const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
    const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok + (tab ? '\t' : ''), 'gp:' + cid, t0); await DS.save();
    locClear(); sugHide(true); const bib = await bibAfter(); await citeExit('gp:' + cid); toast('Cita insertada' + (bib ? ' y añadida a la bibliografía.' : '.'), 2500, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange(); }
  finally { SUG.busy = false; }
}
const sugSoon = () => { clearTimeout(SUG.t); SUG.t = setTimeout(() => sugCheck().catch(() => {}).then(() => edCheck()).catch(() => {}), 250); };

/* ---- v40.20: ventana de búsqueda (buscar.html), como una ventanita aparte: escribes, flechas y Enter ---- */
function openFinder(tok, nc) {   // con tok (al escribir el símbolo), lo elegido sustituye a lo escrito
  if (!Office.context?.ui?.displayDialogAsync) return toast('Este Word no abre ventanas de complementos.');
  const u = new URL('buscar.html', location.href); u.searchParams.set('pj', GPW.pj); u.searchParams.set('st', docStyle()); u.searchParams.set('m', modeNow()); if (nc) u.searchParams.set('nc', '1');
  if (tok) { GPW.finTok = tok; GPW.finJoin = SUG.join; }
  return new Promise(ok => Office.context.ui.displayDialogAsync(u.href, {height: 55, width: 32, displayInIframe: false}, r => {
    if (r.status !== 'succeeded') { GPW.finTok = ''; toast('No se pudo abrir la ventana: ' + (r.error?.message || ''), 4000); return ok(false); }
    const d = r.value, end = () => { const t = GPW.finTok; GPW.finTok = ''; return t; };
    d.addEventHandler(Office.EventType.DialogEventReceived, () => { end(); });   // la cerraste con la X
    d.addEventHandler(Office.EventType.DialogMessageReceived, a => { let m = {}; try { m = JSON.parse(a.message); } catch (e) {} d.close(); const t = end();
      const ids = (m.ids || []).filter(id => GPW.lib.has(id)), mm = ['p', 'n', 'y'].includes(m.m) ? m.m : 'p';
      if (!ids.length) return;
      if (nc) return addBib(ids).catch(e => toast('No se pudo añadir: ' + e.message, 4000));
      (t ? citeFromTok(t, ids, m.locs || [], mm) : insertCite(ids, m.locs || [], mm)).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); });
    ok(true); }));
}
async function citeFromTok(tok, ids, locs, m) {   // lo que devuelve la ventana, en el sitio del símbolo escrito
  await sugClear();
  if (GPW.finJoin && await joinCite(GPW.finJoin, ids, locs, tok)) return sugHide(true);
  const cid = uid(), C = docCites(), c = C[cid] = blMark({ids, locs, m: tok.includes('-') && ids.length === 1 ? 'y' : m}); DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
  const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok, 'gp:' + cid, t0); await DS.save(); sugHide(true);
  const bib = await bibAfter(); await citeExit('gp:' + cid); toast('Cita insertada' + (bib ? ' y añadida a la bibliografía.' : '.'), 2500, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange();
}
/* atajos que se pueden cambiar en Ajustes (Office.actions.replaceShortcuts, Word de Microsoft 365) */
const SCW_DEF = {gpSug1: 'Ctrl+Alt+Shift+1', gpBuscar: 'Ctrl+Alt+Shift+C', gpPdf: 'Ctrl+Alt+Shift+P'};
const scGet = () => { try { return {...SCW_DEF, ...JSON.parse(PREF('atajos') || '{}')}; } catch (e) { return {...SCW_DEF}; } };
const shortcutLbl = id => (scGet()[id] || '').replace(/Shift/g, isEn() ? 'Shift' : 'Mayús');
async function scSave(M) {   // M = {acción: 'Alt+1'}; los atajos 2…5 siguen al 1 (Alt+1 → Alt+2…)
  const A = Office.actions; if (!A?.replaceShortcuts) throw Error('tu Word no deja cambiar los atajos (hace falta Microsoft 365 reciente)');
  const S = {...scGet(), ...M}, base = S.gpSug1.replace(/\d$/, ''), all = {gpBuscar: S.gpBuscar, gpPdf: S.gpPdf};
  for (let i = 1; i <= 5; i++) all['gpSug' + i] = /\d$/.test(S.gpSug1) ? base + i : (i === 1 ? S.gpSug1 : SCW_DEF.gpSug1.replace(/1$/, i));
  await A.replaceShortcuts(all); prefSet('atajos', JSON.stringify(S)); return all;
}
const RIB_ST = {apa: 'apa', ieee: 'ieee', chicago_af: 'chicago_af', chicago_nb: 'chicago_nb', mla: 'mla', vancouver: 'vancouver', une_nf: 'une_nf'};   // el menú Estilo de la cinta
function wireShortcuts() {   // atajos de teclado (atajos.json) y, v40.27, los botones de la pestaña GPaper de la cinta: solo con el panel en «tiempo de ejecución compartido» (Word 2408 o posterior)
  const A = Office.actions; if (!A?.associate) return false;
  const act = (id, fn) => A.associate(id, async ev => { try { await fn(); } catch (e) { toast(e.message, 4000); } finally { try { ev?.completed?.(); } catch (e) {} } });   // un botón de la cinta espera completed()
  const show = tab => { try { Office.addin?.showAsTaskpane?.(); } catch (e) {} if (tab) tabGo(tab); };
  for (let i = 0; i < 5; i++) A.associate('gpSug' + (i + 1), () => sugPick(i).catch(e => toast(e.message, 4000)));
  A.associate('gpBuscar', ev => { openFinder(); try { ev?.completed?.(); } catch (e) {} });
  A.associate('gpPdf', ev => { pdfAtCursor(); try { ev?.completed?.(); } catch (e) {} });
  A.associate('gpPanel', ev => { show('cite'); try { ev?.completed?.(); } catch (e) {} });
  act('gpUpd', () => connect(false).then(() => convertKeys(true)).then(() => updateAll()));
  act('gpBib', () => insertBib());
  act('gpKeys', async () => { const n = await convertKeys(); if (n) await updateAll(true); });
  act('gpRev', async () => { show('doc'); await review(); });
  act('gpEdit', async () => { show('cite'); await editAtCursor(); });   // botones nuevos de la cinta
  act('gpAddBib', async () => { await addBibAsk(); });
  act('gpBibEdit', async () => { show('doc'); await bibEditOpen(); });
  act('gpHl', async () => show('hl'));
  act('gpExp', async () => show('exp'));
  act('gpBibHere', async () => { await insertBib(true); });   // lo de la bibliografía y las herramientas, también en la cinta
  act('gpBibNew', async () => { const t = await WD.selection(true).catch(() => ''); if (t && t.length <= 80) return insertBib(true, 'gp:bib:' + uid(), '', t); show('doc'); await bibBoxGo('#bbNew', 'Escribe su título y pulsa «＋ Añadir aquí» (o selecciona tu título en Word y vuelve a pulsar el botón).'); });
  act('gpBibSub', async () => { const t = await WD.selection(true).catch(() => ''), BT = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag)).map(x => x.tag);
    if (t && t.length <= 80 && BT.length <= 1) return bibSub(BT[0] || 'gp:bib', t); show('doc'); await bibBoxGo('[data-bsn]', 'Escribe el título del apartado y pulsa «＋ Apartado».'); });
  act('gpDestPick', async () => { show('doc'); await bibBoxGo('#bbTo', 'Elige a qué lista van las citas nuevas.') || toast('Primero crea un apartado u otra bibliografía (botones de al lado).', 4500); });
  act('gpDestAll', async () => { await blSet(''); });
  act('gpTbl', async () => { show('doc'); await drawDoc(); GPW.tbOpen = true; const d = $('#tbBox'); if (d) { d.open = true; d.scrollIntoView({block: 'start'}); } });
  act('gpOut', async () => { await insertOutline(); });
  act('gpCopy', async () => { await exportClean(); });
  act('gpCfg', async () => show('cfg'));
  for (const [v] of BIB_O) act('gpO_' + v, async () => bibOrd('*', 'o', v));   // orden, números y autor repetido (regla general)
  for (const [k, v] of [['yes', 'yes'], ['no', 'no'], ['style', 'style']]) act('gpN_' + k, async () => bibOrd('*', 'n', v));
  for (const [k, v] of [['off', 'off'], ['long', '———'], ['em', '—'], ['hy', '-']]) act('gpD_' + k, async () => bibOrd('*', 'd', v));
  act('gpOrdList', async () => { show('doc'); await bibBoxGo('.bbd summary', 'Cada lista y apartado tiene su «Orden y números»; la regla general vale para las que no lo cambien.'); const d = $('#bibBox .bbd'); if (d) d.open = true; });
  for (const [k, v] of Object.entries(RIB_ST)) act('gpSt_' + k, async () => { if (STYLES[v]) await setStyle(v); });
  if (PREF('atajos')) scSave({}).catch(e => console.debug('[atajos]', e));   // los atajos que elegiste
  return true;
}
function watchTyping() {
  try { Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, sugSoon); } catch (e) {}
  try { if (Office.context.requirements?.isSetSupported?.('WordApi', '1.6')) Word.run(async ctx => { ctx.document.onParagraphChanged.add(async () => sugSoon()); await ctx.sync(); }).catch(() => {}); } catch (e) {}
}

/* ---- Pestaña Citar ---- */
const tagName = id => db.tags.find(t => t.id === id)?.name || '';
function matches(p, q) {
  if (!q) return true; const h = [p.title, p.alias, p.year, p.venue, p.key, ...(p.authors || []), ...p.tagIds.map(tagName)].join(' '), H = norm(h);
  return norm(q).split(/\s+/).every(w => H.includes(w));   // v0.58: sin mirar acentos, como la lista de GPaper
}
/* v0.53: tras citar un paper, los que tienes relacionados con él en GPaper (relacionados, los que cita y los que lo citan) y aún no están en el documento */
function relDraw() {
  const p = GPW.lib.get(GPW.relOf), el = $('#relB'); if (!el) return;
  const L = p ? [...new Set([...(p.related || []), ...(p.refTo || []), ...db.papers.filter(q => (q.refTo || []).includes(p.id) || (q.related || []).includes(p.id)).map(q => q.id)])].filter(id => id !== p.id && GPW.lib.has(id) && !GPW.docIds.has(id)).slice(0, 6) : [];
  el.hidden = !L.length; if (L.length) el.innerHTML = `<small>Relacionados con ${esc(pName(p))} (${esc(p.year || sinA())}) y sin citar:</small> ` + L.map(id => { const q = GPW.lib.get(id); return `<button class="lnk" data-id="${esc(id)}" title="${esc(q.title)} · ${tr('Clic: citarlo')}"${NT}>${esc(pName(q))} (${esc(q.year || sinA())})</button>`; }).join(' · ') + ' <button class="lnk" data-x="1" aria-label="Quitar">✕</button>';
}
function drawCite() {
  if (!GPW.lib) return; relDraw();
  { const b = blNow(), el = $('#blInfo'); if (el) { el.hidden = !b; if (b) el.innerHTML = `Las citas nuevas van a ${nt(bibLbl(b), 'b')} <button class="lnk" id="blOff" title="Volver a que cada obra vaya según lo que lleve cada lista">✕ quitar</button>`; } }   // v40.36
  const q = $('#q').value.trim(), s = $('#fSec').value, t = $('#fTag').value, X = citeCtx([]);
  const only = GPW.only, N = new Set(docNoCite()), nf = (s ? 1 : 0) + (t ? 1 : 0) + (only === 'doc' ? 1 : 0);
  $('#bFlt').textContent = '⚲ Filtros' + (nf ? ` (${nf})` : '') + ($('#flt').hidden ? ' ▾' : ' ▴');
  $('#onlyBar').hidden = !only; if (only) $('#onlyBar').innerHTML = (only === 'doc' ? 'Solo los papers de este documento' : 'El paper de lo seleccionado') + ' <button class="lnk" id="bAllP">Ver todos</button>';
  $('#fDoc').checked = only === 'doc';
  const IB = isIbid(q) ? new Set(lastIds()) : null, L = IB ? [...IB].map(id => GPW.lib.get(id)) : db.papers.filter(p => (only === 'doc' ? GPW.docIds.has(p.id) : !only || p.id === only) && matches(p, q) && (!s || secHas(p, s)) && (!t || p.tagIds.includes(t))).sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0));
  const R = {leido: 'Leído', leyendo: 'Leyendo', por_leer: 'Por leer'}, ty = p => TYPES[p.type] || CTYPES.get(p.type)?.name || '';
  const chips = p => { const n = GPW.docCnt.get(p.id) || 0, A = annsOf(p).length, pdf = p.pdf || p.pdf2 || p.pdf3;
    return [n ? `<i class="c" title="Veces que lo citas en este documento">❝ ${n === 1 ? 'citado 1 vez' : `citado ${n} veces`}</i>` : '', N.has(p.id) ? '<i class="n">📚 solo bibliografía</i>' : '', p.retracted ? '<i class="w">⚠ Retractado</i>' : '',
      ty(p) ? `<i>${esc(ty(p))}</i>` : '', R[p.reading] ? `<i>${R[p.reading]}</i>` : '', pdf ? `<i title="Tiene PDF${A ? ' con subrayados (pestaña Lecturas)' : ''}">📄 PDF${A ? ` · ${A} ${A === 1 ? 'subrayado' : 'subrayados'}` : ''}</i>` : ''].join(''); };
  $('#list').innerHTML = L.slice(0, 80).map(p => `<div class="it${p.cited ? ' cit' : ''}" data-id="${esc(p.id)}" tabindex="0" title="Clic: insertar la cita · Mayús+clic o ＋: añadirla a un grupo"><div class="itx"><b${NT}>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b><div class="tt"${NT}>${esc(p.alias || p.title)}</div><div class="tg">${chips(p)}</div></div><div class="acts"><button class="add" data-add="${esc(p.id)}" title="Añadir al grupo (para citar varios juntos)">＋</button><button class="add nc${N.has(p.id) ? ' on' : ''}" data-nc="${esc(p.id)}" title="${N.has(p.id) ? 'Va en la bibliografía sin cita: clic para quitarlo' : 'Ponerlo en la bibliografía sin citarlo en el texto'}">📚</button>${annsOf(p).length || notesOf(p).length ? `<button class="add" data-hl="${esc(p.id)}" title="Ver sus subrayados y notas">🖍</button>` : ''}</div></div>`).join('')
    + (L.length > 80 ? `<p class="small">${L.length - 80} más: afina la búsqueda.</p>` : '') + (!L.length ? '<p class="small">Nada con esa búsqueda.</p>' : '');
  if (!L.some(p => p.id === GPW.prevId)) GPW.prevId = L[0]?.id || '';
  drawPrev(); drawFirst();
}
function drawPrev() {   // «Se insertará: (García, 2021, p. 45)», con la forma, la página y el grupo de ahora
  const b = $('#prev'), id = GPW.prevId; if (!GPW.lib || !id || !GPW.lib.has(id)) { b.hidden = true; return; }
  const G = [...GPW.group, {id, loc: locNow(), pre: $('#pre').value.trim(), suf: $('#suf').value.trim(), sec: secNow()}], fn = fnMode() && FN_OK(), c = {ids: G.map(x => x.id), locs: G.map(x => x.loc), pre: G.map(x => x.pre || ''), suf: G.map(x => x.suf || ''), sec: G.map(x => x.sec || 0), m: fn ? 'p' : modeNow(), ...(fn ? {fn: true} : {})};
  let t = ''; try { t = citeTxt(citeText(c, citeCtx([...GPW.docAll, c]))); } catch (e) { b.hidden = true; return; }
  b.hidden = false; b.innerHTML = `Se insertará${fn ? ' como nota al pie' : ''}${G.length > 1 ? ` (grupo de ${G.length})` : ''}: ${nt(t, 'b')}`;
}
function drawFirst() {   // los primeros pasos, la primera vez que se usa en un documento
  const f = $('#first'), show = GPW.lib && !DS.get('gp_ok') && !Object.keys(docCites()).length; f.hidden = !show; if (!show) return;
  const pj = GPW.idx?.projects?.find(p => p.id === GPW.pj)?.name || tr('Proyecto principal');
  f.innerHTML = `<b>✔ Conectado.</b> Este documento usa el proyecto ${nt(pj, 'b')} y el estilo <b>${esc(styName(docStyle()))}</b> (cámbialo arriba).<ol><li>Pon el cursor en Word donde va la cita.</li><li>Busca el paper aquí y haz clic, o escribe <b>@</b> y el autor en el texto.</li><li>La bibliografía se hace sola al final (o donde pongas 📍 en Documento).</li></ol><button class="pri" id="bOk">Entendido</button> <button class="lnk" id="bOkH">Ver la ayuda</button>`;
  $('#bOk').onclick = () => { DS.put('gp_ok', true); f.hidden = true; }; $('#bOkH').onclick = () => helpShow(true);
}
function drawGroup() {
  const g = $('#grp'); g.hidden = !GPW.group.length;
  g.innerHTML = 'Grupo: ' + GPW.group.map((x, i) => `<span class="chip"${NT}>${x.sec ? esc(x.sec.w) + (isEn() ? ' in ' : ' en ') : x.pre ? esc(x.pre) + ' ' : ''}${esc(pName(GPW.lib.get(x.id)))}${x.loc ? ', ' + esc(x.loc) : ''} <button data-rm="${i}" aria-label="${tr('Quitar')}">✕</button></span>`).join('') + `<button class="pri" id="bGrp">Insertar grupo (${GPW.group.length})</button>`;
  drawPrev();
}
const modeNow = () => document.querySelector('input[name=mode]:checked').value;
function pick(id, add) {
  if (GPW.ed && GPW.edAdd) return edAddPaper(id);   // añadir una obra a la cita que estás editando
  const it = {id, loc: locNow(), pre: $('#pre').value.trim(), suf: $('#suf').value.trim(), sec: secNow()};
  if (add) { GPW.group.push(it); locClear(); drawGroup(); return; }
  if (GPW.group.length) { GPW.group.push(it); return insertGroup(); }
  insertCite([id], [it.loc], modeNow(), {pre: [it.pre], suf: [it.suf], sec: [it.sec]}).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); locClear();
  if (GPW.only && GPW.only !== 'doc') { GPW.only = ''; drawCite(); }
}
function insertGroup() { const G = GPW.group; GPW.group = []; drawGroup(); locClear(); insertCite(G.map(x => x.id), G.map(x => x.loc), modeNow(), {pre: G.map(x => x.pre || ''), suf: G.map(x => x.suf || ''), sec: G.map(x => x.sec || 0)}).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); }

/* ---- v40.29: tipo de localizador, prefijo y sufijo, y editar una cita ya puesta ---- */
const LOCT = [['', 'Página'], ['cap.', 'Capítulo'], ['sec.', 'Sección'], ['párr.', 'Párrafo'], ['fig.', 'Figura'], ['tabla', 'Tabla'], ['vol.', 'Volumen'], ['art.', 'Artículo']];
const locOpts = v => LOCT.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('');
const locJoin = (t, v) => { v = String(v || '').trim(); return v ? (t ? t + ' ' : '') + v : ''; };
const locSplit = loc => { const m = /^(cap\.|sec\.|párr\.|fig\.|tabla|vol\.|art\.)\s*(.*)$/i.exec(String(loc || '').trim()); return m ? [m[1].toLowerCase(), m[2]] : ['', String(loc || '').trim()]; };
const locNow = () => locJoin($('#locT').value, $('#loc').value);
function locClear() { $('#loc').value = ''; $('#pre').value = ''; $('#suf').value = ''; $('#secW').value = ''; $('#secY').value = ''; }
const secNow = () => { const S = secParse($('#secW').value, $('#secY').value); return S.w ? S : null; };   // v0.45: «citado en»
async function edCheck() {   // el cursor está dentro de una cita de GPaper: el panel la ofrece para editarla
  if (!GPW.lib || GPW.edAdd) return;
  const tag = await WD.citeAtCursor().catch(() => ''), c = tag && docCites()[tag.slice(3)];
  if (!c || !/^gp:/.test(tag) || isBibTag(tag)) { if (GPW.ed && !GPW.edDirty) { GPW.ed = null; drawEd(); } return; }
  if (GPW.ed?.tag === tag) return;
  if (GPW.ed && GPW.edDirty) return;   // estás cambiando otra: no la pisa
  GPW.bibL = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag));   // las bibliografías, para «Va en la bibliografía»
  GPW.ed = {tag, c: JSON.parse(JSON.stringify(c))}; GPW.edDirty = false; drawEd();
}
async function edOpen(tag) { const c = docCites()[tag.slice(3)]; if (!c) return; GPW.bibL = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag)); GPW.ed = {tag, c: JSON.parse(JSON.stringify(c))}; GPW.edDirty = false; tabGo('cite'); drawEd(); }
function drawEd() {
  const b = $('#edit'), E = GPW.ed; b.hidden = !E; $('#citeMain').hidden = !!E && !GPW.edAdd; if (!E) return;
  const c = E.c, X = citeCtx([...GPW.docAll.filter(x => x !== docCites()[E.tag.slice(3)]), c]), pv = citeTxt(citeText(c, X)), mod = c.keep || (c.tx && GPW.mods?.some(m => m.tag === E.tag));
  b.innerHTML = `<div class="edh"><b>✎ Cita donde está el cursor</b><button class="ico x" data-ed="close" aria-label="Cerrar">✕</button></div><button class="lnk" data-ed="out" title="Pone el cursor detrás de la cita, fuera de ella, para seguir escribiendo">↦ Seguir escribiendo detrás</button><div class="prev">Quedará así: ${nt(pv, 'b')}</div>`
    + (mod ? '<p class="small">✎ Esta cita la cambiaste a mano. Al guardar, GPaper la vuelve a hacer.</p>' : '')
    + c.ids.map((id, i) => { const p = GPW.lib.get(id), [t, v] = locSplit(c.locs?.[i]); return `<div class="edi"><div class="ch"><b${p ? NT : ''}>${p ? esc(pName(p)) + ' (' + esc(p.year || sinA()) + ')' : '[ya no está en GPaper]'}</b>${c.ids.length > 1 ? `<button class="lnk" data-ed="rm" data-i="${i}" title="Quitar esta obra de la cita">✕ quitar</button>` : ''}</div>
      <div class="row"><select data-edf="lt" data-i="${i}" aria-label="Tipo">${locOpts(t)}</select><input data-edf="loc" data-i="${i}" value="${esc(v)}" placeholder="45" size="6" aria-label="Número"></div>
      <div class="row">${c.sec?.[i] ? '' : `<input data-edf="pre" data-i="${i}" value="${esc(c.pre?.[i] || '')}" placeholder="Prefijo (véase…)">`}<input data-edf="suf" data-i="${i}" value="${esc(c.suf?.[i] || '')}" placeholder="Sufijo (cursiva añadida…)"></div>
      <label class="chk"><input type="checkbox" data-edf="sec" data-i="${i}"${c.sec?.[i] ? ' checked' : ''}> Cita a otro autor (citado en)</label>${c.sec?.[i] ? `<div class="row"><input data-edf="sw" data-i="${i}" maxlength="200" value="${esc(c.sec[i].w || '')}" placeholder="Smith y Jones" aria-label="Autor citado en el texto"><input data-edf="sy" data-i="${i}" size="6" maxlength="20" value="${esc(c.sec[i].y || '')}" placeholder="2010" aria-label="Año del autor citado"></div>` : ''}</div>`; }).join('')
    + (c.fn ? '<p class="small">Va como nota al pie.</p>' : `<div class="seg">${[['p', '(Autor, año)'], ['n', 'Autor (año)'], ['y', '(año)']].map(([k, n]) => `<label><input type="radio" name="edm" value="${k}"${c.m === k ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>`)
    + (() => { const SL = bibSlots(GPW.bibL || []); return SL.length > 1 ? `<label class="bbt">Va en la bibliografía <select data-edf="bl"><option value="">Según lo que lleve cada lista</option>${SL.map(t => `<option value="${esc(t)}"${c.bl === t ? ' selected' : ''}${NT}>${esc(bibLbl(t))}</option>`).join('')}</select></label>${c.bl && (bibCfg()[c.bl]?.sec || SL.some(k => bibCfg()[k]?.sec)) ? `<label class="small" title="Cambia también la sección de bibliografía de sus obras en GPaper (para todos los documentos)"><input type="checkbox" data-edf="blg"${GPW.ed?.blg ? ' checked' : ''}> También en GPaper</label>` : ''}` : ''; })()   // mover esta cita a otra lista
    + `<p>${GPW.edAdd ? '<b>Haz clic en el paper que quieres añadir (abajo).</b> <button class="lnk" data-ed="addno">Cancelar</button>' : '<button class="lnk" data-ed="add">＋ Añadir otra obra a esta cita</button>'}</p>`
    + `<div class="acts2"><button class="pri" data-ed="ok">Guardar</button><button data-ed="close">Cancelar</button><button class="danger" data-ed="del">Quitar la cita</button></div>`;
}
function edField(e) {   // cambios en el editor (sin guardar todavía)
  const E = GPW.ed, f = e.target.dataset.edf, i = +e.target.dataset.i; if (!E) return;
  if (e.target.name === 'edm') { E.c.m = e.target.value; GPW.edDirty = true; return drawEd(); }
  if (!f) return; const c = E.c, n = c.ids.length;
  if (f === 'bl') { if (e.target.value) c.bl = e.target.value; else delete c.bl; GPW.edDirty = true; return drawEd(); }
  if (f === 'blg') { E.blg = e.target.checked; return; }   // v40.40
  if (f === 'sec') { (c.sec ||= Array(n).fill(0))[i] = e.target.checked ? {w: '', y: ''} : 0; if (c.pre) c.pre[i] = ''; GPW.edDirty = true; drawEd(); return $(`#edit [data-edf=sw][data-i="${i}"]`)?.focus(); }
  if (f === 'sw' || f === 'sy') { const S = c.sec[i] = {...c.sec[i], [f === 'sw' ? 'w' : 'y']: e.target.value.trim()}; delete S.r; }   // escrito a mano: la referencia guardada ya no es la suya
  else if (f === 'lt' || f === 'loc') { const row = e.target.closest('.edi'); (c.locs ||= Array(n).fill(''))[i] = locJoin(row.querySelector('[data-edf=lt]').value, row.querySelector('[data-edf=loc]').value); }
  else (c[f] ||= Array(n).fill(''))[i] = e.target.value;
  GPW.edDirty = true; const pv = $('#edit .prev b'); if (pv) { const X = citeCtx([...GPW.docAll, c]); pv.textContent = citeTxt(citeText(c, X)); }
}
function edAddPaper(id) { const c = GPW.ed.c, n = c.ids.length; c.ids.push(id); (c.locs ||= Array(n).fill('')).push(''); if (c.pre) c.pre.push(''); if (c.suf) c.suf.push(''); if (c.sec) c.sec.push(0); GPW.edAdd = false; GPW.edDirty = true; drawEd(); }
async function citeBack(tag, c, cur, n) {   // v0.58: deshacer «Quitar la cita»: la misma cita (su lista, su nota y tu texto, si la cambiaste a mano) en el sitio donde estaba
  clearTimeout(GPW.markT); const C = docCites(), hand = cur && (c.keep || (c.tx && cur !== c.tx)); C[tag.slice(3)] = c; DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]), t = hand ? cur.replace(/\*/g, '\\*') : citeText(c, citeCtx(all)); if (!hand) c.tx = citeTxt(t);
  const sitio = !!n && await WD.putBack(tag, t).catch(() => 0) > 0; if (!sitio) await (c.fn && FN_OK() ? WD.insertNote : WD.insertCite)(tag, t);   // sin marcador (Word antiguo, o borraste ese trozo): donde esté el cursor
  DS.set('gpc')(C); await DS.save(); await bibAfter(); toast(sitio ? 'La cita vuelve a su sitio.' : 'La cita vuelve, donde está el cursor.'); afterChange();
}
async function edDo(a, i) {
  const E = GPW.ed; if (!E) return;
  if (a === 'close') { GPW.ed = null; GPW.edAdd = false; GPW.edDirty = false; return drawEd(); }
  if (a === 'out') { const t = E.tag; if (GPW.edDirty) await edDo('ok'); else await edDo('close'); await citeExit(t); return; }   // v0.67
  if (a === 'add') { GPW.edAdd = true; drawEd(); return $('#q').focus(); }
  if (a === 'addno') { GPW.edAdd = false; return drawEd(); }
  if (a === 'rm') { for (const k of ['ids', 'locs', 'pre', 'suf', 'sec']) E.c[k]?.splice(i, 1); GPW.edDirty = true; return drawEd(); }
  const C = docCites(), cid = E.tag.slice(3);
  if (a === 'del') { const old = C[cid], cur = (await WD.list().catch(() => [])).find(x => x.tag === E.tag)?.text, n = await WD.mark(E.tag); await WD.removeCc(E.tag); delete C[cid]; DS.set('gpc')(C); await DS.save(); GPW.ed = null; drawEd(); if (autoBib()) await updateAll(true);
    toast('Cita quitada.', 3000, () => citeBack(E.tag, old, cur, n)); clearTimeout(GPW.markT); GPW.markT = setTimeout(() => WD.unmark().catch(() => {}), 12000); return afterChange(); }
  if (a === 'ok') { const c = {...E.c}; delete c.tx; delete c.keep; citeSecFix(c); for (const k of ['pre', 'suf']) if (c[k] && !c[k].some(Boolean)) delete c[k];
    const old = C[cid]; C[cid] = c; DS.set('gpc')(C); await DS.save(); const blg = E.blg && c.bl; GPW.ed = null; GPW.edDirty = false; drawEd();
    if (blg) { const n = await secMove(c.ids, bibCfg()[c.bl]?.sec || ''); if (n) toast(`${n === 1 ? 'Su obra cambia' : n + ' obras cambian'} también de sección de bibliografía en GPaper.`, 4000); }   // v40.40
    await updateAll(true, autoBib() ? 'end' : false); toast('Cita cambiada.', 3000, async () => { const D = docCites(); D[cid] = {...old}; delete D[cid].tx; DS.set('gpc')(D); await DS.save(); await updateAll(true); }); }
}

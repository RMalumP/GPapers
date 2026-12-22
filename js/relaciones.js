'use strict';
/* Papelera, historial de cambios y relaciones de cada paper (el gráfico, en js/grafo.js; lo automático, en js/relaciones-auto.js). Se carga justo después de js/edicion.js. */
/* El gráfico de relaciones está en js/grafo.js (v0.41) */

/* ===== Papelera ===== */
function trashPaper(id) {   // el paper sale de la lista pero se guarda en el JSON, con quién lo citaba, hasta que caduque
  edDrop(id); const p = db.papers.find(x => x.id === id); if (!p) return;
  const by = db.papers.filter(q => (q.refTo || []).includes(id)).map(q => q.id);
  db.papers = db.papers.filter(x => x.id !== id);
  db.papers.forEach(q => { q.related = (q.related || []).filter(x => x !== id); q.refTo = (q.refTo || []).filter(x => x !== id); });
  db.trash.push({paper: p, at: new Date().toISOString(), by}); SEL.delete(id); EXP.delete(id);
}
function trOpen() { db.trash = db.trash.filter(t => trashLeft(t) > 0); trDraw(); $('#tr').showModal(); }
function trDraw() {
  $('#tr').innerHTML = `<div class="dh"><h2>Papelera</h2><div class="dbtn"><button data-onclick="$('#tr').close()">Cerrar ✕</button></div></div><p class="empty">Los papers eliminados se borran definitivamente a los ${trashDays()} días.</p><label class="row trdays">Guardar en la papelera <select data-onchange="trashDaysSet(this.value)">${TRASH_OPT.map(n => `<option value="${n}" ${n === trashDays() ? 'selected' : ''}>${n} días</option>`).join('')}</select></label>` + (db.trash.length ? [...db.trash].reverse().map(t => `<div class="irow"><span><b>${esc(t.paper.alias || t.paper.title)}</b><br><small>${esc(svAuth(t.paper))} · ${trashLeft(t) === 1 ? 'queda 1 día' : `quedan ${trashLeft(t)} días`}</small></span><span class="row" style="margin-left:auto;flex-wrap:nowrap"><button class="sm" data-onclick="trashRestore('${t.paper.id}')">Restaurar</button><button class="sm" title="Borrar definitivamente" data-onclick="trashDelete('${t.paper.id}')">✕</button></span></div>`).join('') : '<p class="empty">La papelera está vacía.</p>')
    + `<div class="row" style="margin-top:12px">${db.trash.length ? '<button data-onclick="trashEmpty()">Vaciar papelera</button>' : ''}<button style="margin-left:auto" data-onclick="$('#tr').close()">Cerrar</button></div>`;
}
async function trashDaysSet(v) {   // menos días: si algún paper caduca ya con el plazo nuevo, se avisa antes
  const d = TRASH_OPT.includes(+v) ? +v : TRASH_OPT[0], n = db.trash.filter(t => trashLeft(t, d) <= 0).length, re = () => { if ($('#tr').open) trDraw(); if ($('#cfg').open) drawCfg(); };
  if (n && !await askOk(`Con ${d} días, ${n === 1 ? 'se borra ya 1 paper' : `se borran ya ${n} papers`} de la papelera. No se ${n === 1 ? 'podrá' : 'podrán'} recuperar.`, {ok: 'Cambiar y borrar', danger: true})) return re();
  db.settings.trashDays = d; db.trash = db.trash.filter(t => trashLeft(t) > 0); foldSnap(); dirty = true; touch(); re();
}
function trashRestore(id) {
  const i = db.trash.findIndex(t => t.paper.id === id); if (i < 0) return;
  const {paper: p, by = []} = db.trash[i]; db.trash.splice(i, 1);
  p.tagIds = (p.tagIds || []).filter(t => db.tags.some(x => x.id === t)); p.sectionIds = (p.sectionIds || []).filter(x => db.sections.some(y => y.id === x));
  if (p.bibIds) { p.bibIds = p.bibIds.filter(x => bibL().some(y => y.id === x)); if (!p.bibIds.length) delete p.bibIds; }
  p.notes ??= []; p.cites ??= {}; p.history ??= []; NEWF(p); p.related = (p.related || []).filter(r => db.papers.some(x => x.id === r)); p.refTo = (p.refTo || []).filter(r => db.papers.some(x => x.id === r));
  p.related.forEach(r => { const q = db.papers.find(x => x.id === r); if (!q.related.includes(p.id)) q.related.push(p.id); });
  by.forEach(r => { const q = db.papers.find(x => x.id === r); if (q && !(q.refTo ??= []).includes(p.id)) q.refTo.push(p.id); });   // vuelve a estar citado por quien lo citaba
  logChange(p, 'Restaurado desde la papelera'); db.papers.push(p); markDirty(); render(); trDraw();
}
async function trashDelete(id) { if (!await askOk('¿Borrar definitivamente este paper? No se podrá recuperar.', {ok: 'Borrar', danger: 1})) return; db.trash = db.trash.filter(t => t.paper.id !== id); markDirty(); render(); trDraw(); }
async function trashEmpty() { if (!await askOk('¿Vaciar la papelera? Los papers que contiene no se podrán recuperar.', {ok: 'Vaciar', danger: 1})) return; db.trash = []; markDirty(); render(); trDraw(); }
function setView(v) { db.settings.view = v; foldSnap(); dirty = true; touch(); render(); }   // la vista se recuerda en el JSON sin crear pasos de deshacer

/* ===== Historial de cambios y relaciones ===== */
const shortTxt = v => { v = String(v ?? '').replace(/\s+/g, ' ').trim(); return !v ? '—' : v.length > 60 ? v.slice(0, 57) + '…' : v; };
const HMAX = () => 50;   // el historial no se guarda en el JSON: solo vive en memoria durante el día
const dbJSON = () => JSON.stringify(db, (k, v) => k === 'history' ? undefined : v, db.settings.jsonPretty ? 2 : undefined);   // en el JSON solo queda la fecha de creación (created); compacto salvo que se pida con sangría (v40: ~35 % más pequeño y más rápido)
const isToday = t => new Date(t).toDateString() === new Date().toDateString();
function logChange(p, ...msgs) {
  const t = new Date().toISOString(); p.history ??= [];
  msgs.filter(Boolean).forEach(s => p.history.push({t, s}));
  if (p.history.length > HMAX()) p.history.splice(0, p.history.length - HMAX());
}
const DIFF_F = {origYear: 'Año original', subtype: 'Designación', authorRole: 'Función del autor', userHandle: 'Usuario (@)', title: 'Título', alias: 'Título personalizado', year: 'Año', venue: 'Revista/editorial', doi: 'DOI', url: 'URL', type: 'Tipo', accessed: 'Fecha de consulta', reading: 'Lectura', rating: 'Valoración', sortKey: 'Clave de orden', volume: 'Volumen', issue: 'Número', pages: 'Páginas', edition: 'Edición', publisher: 'Editorial', place: 'Lugar', pubDate: 'Fecha de publicación', thesisType: 'Tipo de trabajo', isbn: 'ISBN', issn: 'ISSN', series: 'Serie', seriesNumber: 'Número en la serie', institution: 'Institución', docNumber: 'Número de documento', conferenceName: 'Congreso', conferencePlace: 'Lugar del congreso', conferenceDates: 'Fechas del congreso', articleNum: 'Número de artículo', advisor: 'Director de la tesis', about: 'Obra reseñada o entrevistador', status: 'Estado de publicación', dateEnd: 'Último día del congreso', authorType: 'Tipo de autor', linkMode: 'Enlace en la cita'};
function diffPaper(a, b) {   // a = versión guardada, b = borrador; solo guarda «antes → después» en campos cortos
  const out = [], show = (k, v) => shortTxt(k === 'reading' ? READ[v] : k === 'type' ? TYPES[v] : k === 'authorType' ? AUTH_T[v] : k === 'linkMode' ? LINK_MODES[v] : k === 'status' ? STATUS[v || ''] : v), same = k => JSON.stringify(a[k]) === JSON.stringify(b[k]);
  for (const [k, n] of Object.entries(DIFF_F)) if (String(a[k] ?? '') !== String(b[k] ?? '')) out.push(`${n}: ${show(k, a[k])} → ${show(k, b[k])}`);
  if (!same('authors')) out.push('Autores modificados');
  if (!same('editors')) out.push('Editores modificados');
  if (JSON.stringify(a.translators || []) !== JSON.stringify(b.translators || [])) out.push('Traductores modificados');
  if (!!a.hideAccessed !== !!b.hideAccessed) out.push(`Fecha de consulta en la cita: ${b.hideAccessed ? 'omitida' : 'incluida'}`);
  if ((a.general || '') !== (b.general || '')) out.push('Notas generales modificadas');
  if (JSON.stringify(a.image || null) !== JSON.stringify(b.image || null)) out.push(b.image ? 'Imagen cambiada' : 'Imagen quitada');
  if (!same('notes')) out.push('Notas por sección editadas');
  if (JSON.stringify(a.bibIds || []) !== JSON.stringify(b.bibIds || [])) { const n = x => bibL().find(s => s.id === x?.[0])?.name || 'ninguna'; out.push(`Bibliografía: ${n(a.bibIds)} → ${n(b.bibIds)}`); }   // v40.40
  if (!same('cites')) out.push('Citas editadas a mano');
  const lst = (label, x, y, name) => { const add = y.filter(i => !x.includes(i)).map(name), del = x.filter(i => !y.includes(i)).map(name);
    if (add.length || del.length) out.push(`${label}: ${[...add.map(n => '+' + n), ...del.map(n => '−' + n)].join(', ')}`); };
  lst('Etiquetas', a.tagIds, b.tagIds, i => db.tags.find(t => t.id === i)?.name || '?');
  lst('Secciones', a.sectionIds, b.sectionIds, i => secName(i));
  lst('Relacionados', a.related, b.related, i => shortTxt(db.papers.find(p => p.id === i)?.title));
  lst('Cita a', a.refTo || [], b.refTo || [], i => shortTxt(db.papers.find(p => p.id === i)?.title));
  return out;
}
function syncRelated(before, p) {   // mantiene la relación simétrica: añade o quita este paper en la lista del otro extremo
  const now = new Set(p.related);
  for (const id of new Set([...before, ...now])) { const q = db.papers.find(x => x.id === id); if (!q || q.id === p.id) continue;
    const has = q.related.includes(p.id);
    if (now.has(id) && !has) { q.related.push(p.id); logChange(q, 'Relacionado con: ' + shortTxt(p.title)); }
    if (!now.has(id) && has) { q.related = q.related.filter(x => x !== p.id); rmPrune(q); logChange(q, 'Relación quitada: ' + shortTxt(p.title)); } }
}
let RELT = 'rel';   // tipo de relación que se está añadiendo: rel (simétrica) o ref (este paper cita a…)
function relSearch() {
  const q = norm($('#relQ').value.trim()); if (!q) { $('#relRes').innerHTML = ''; return; }
  const list = RELT === 'ref' ? D.refTo : D.related;
  const L = db.papers.filter(p => p.id !== D.id && !list.includes(p.id) && norm([p.title, p.alias, p.year, ...p.authors].join(' ')).includes(q)).slice(0, 8);
  $('#relRes').innerHTML = L.map(p => `<button class="relr" data-onclick="relAdd('${p.id}')">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></button>`).join('') || '<small>Sin resultados.</small>';
}
function relAdd(id) { (RELT === 'ref' ? D.refTo : D.related).push(id); drawD(); }
function relDel(id) { D.related = D.related.filter(x => x !== id); drawD(); }
function refDel(id) { D.refTo = D.refTo.filter(x => x !== id); drawD(); }
let CITED = null;   // id → cuántos papers lo citan; se calcula una vez por pintado (antes, cada tarjeta recorría toda la biblioteca) y se tira con cada cambio
const citedBy = () => { if (!CITED) { CITED = new Map(); for (const q of db.papers) for (const i of new Set(q.refTo || [])) CITED.set(i, (CITED.get(i) || 0) + 1); } return CITED; };
const relCount = p => p.related.length + (p.refTo || []).length + (citedBy().get(p.id) || 0);
/* ---- «Relaciones de…» (v0.41): cada relación con su origen, su tipo, una nota y las páginas donde la cita el PDF ---- */
let RV = null;
function viewRel(id) { RV = id; rvDraw(); if (!$('#rv').open) $('#rv').showModal(); }
function rvDraw() {
  const p = db.papers.find(x => x.id === RV); if (!p) { $('#rv').close(); return; }
  const by = db.papers.filter(q => (q.refTo || []).includes(p.id));
  const row = (k, q) => {
    const holder = k === 'by' ? q : p, tgt = k === 'by' ? p.id : q.id, kk = k === 'rel' ? 'rel' : 'ref', m = rmGet(holder, kk, tgt) || {}, o = REL_O[m.o || 'manual'], T = kk === 'rel' ? REL_TR : REL_TC;
    const pg = (m.pg || []).map(n => `<button class="rvpg" data-onclick="rmPdfGo('${holder.id}',${n})" title="Abrir el PDF de «${esc(shortTxt(holder.alias || holder.title))}» en la página ${n}">${n}</button>`).join('');
    return `<div class="rvr"><div class="rvt"><b>${esc(q.alias || q.title)}</b><small>${esc(q.authors.join('; '))}${q.year ? ' · ' + esc(q.year) : ''}</small></div>
      <div class="rvm"><span class="rvo" title="${esc(o[1])}${m.at ? ' · ' + m.at : ''}">${o[0]} ${esc(o[1])}${m.cf === 'media' ? ' · <b>dudosa</b>' : ''}</span><select aria-label="Tipo de relación" data-onchange="rvSet('${k}','${q.id}','t',this.value)">${Object.entries(T).map(([v, t]) => `<option value="${v}" ${(m.t || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${pg ? `<span class="rvpgs">Lo cita en p. ${pg}</span>` : ''}
        <span class="rvb">${m.cf === 'media' ? `<button class="sm" data-onclick="rvSet('${k}','${q.id}','cf','')" title="El emparejamiento es correcto: deja de marcarla como dudosa">✓ Es correcta</button>` : ''}<button class="sm" data-onclick="$('#rv').close();openPaper('${q.id}')">Abrir</button><button class="sm" title="Quitar esta relación" aria-label="Quitar esta relación" data-onclick="rvDel('${k}','${q.id}')">✕</button></span></div>
      <input class="rvn" placeholder="Nota sobre esta relación (por qué van juntos, qué toma uno del otro…)" maxlength="500" value="${esc(m.n || '')}" data-onchange="rvSet('${k}','${q.id}','n',this.value)"></div>`;
  };
  const sec = (t, k, ids) => { const L = ids.map(i => db.papers.find(x => x.id === i)).filter(Boolean); return L.length ? `<h3 style="margin:12px 0 4px">${t} <small>(${L.length})</small></h3>` + L.map(q => row(k, q)).join('') : ''; };
  const body = sec('Relacionados', 'rel', p.related) + sec('Cita a', 'ref', p.refTo || []) + sec('Citado por', 'by', by.map(q => q.id));
  $('#rv').innerHTML = `<div class="dh"><h2>Relaciones de «${esc(shortTxt(p.alias || p.title))}»</h2><div class="dbtn"><button data-onclick="$('#rv').close()">Cerrar ✕</button></div></div><div class="row rvtop"><button class="sm" data-onclick="$('#rv').close();grOpen('${p.id}')">🕸 Ver en el gráfico</button><button class="sm" data-onclick="relSugOpen('${p.id}')">💡 Sugerencias</button></div>`
    + (body || '<p class="empty">Este paper aún no tiene relaciones.</p>') + `<div class="row" style="margin-top:12px"><button style="margin-left:auto" data-onclick="$('#rv').close()">Cerrar</button></div>`;
}
function rvSet(k, qid, f, v) {   // tipo (t), nota (n) o «es correcta» (cf) de una relación
  const p = db.papers.find(x => x.id === RV), q = db.papers.find(x => x.id === qid); if (!p || !q) return;
  const holder = k === 'by' ? q : p, tgt = k === 'by' ? p.id : q.id; rmSet(holder, k === 'rel' ? 'rel' : 'ref', tgt, {[f]: typeof v === 'string' ? v.trim().slice(0, 500) : v});
  holder.modified = new Date().toISOString(); logChange(holder, f === 't' ? 'Tipo de relación: ' + ((k === 'rel' ? REL_TR : REL_TC)[v] || 'sin tipo') : f === 'n' ? 'Nota de relación editada' : 'Relación confirmada');
  markDirty(); if (f !== 'n') rvDraw(); if ($('#gr').open) grDraw();
}
function rvDel(k, qid) {
  const p = db.papers.find(x => x.id === RV); if (!p) return;
  const ok = k === 'by' ? relUnlink(qid, p.id, 'ref') : relUnlink(p.id, qid, k);
  if (!ok) return; markDirty(); render(); rvDraw(); if ($('#gr').open) grDraw(); toast('Relación quitada.', [{t: 'Deshacer', fn: undo}], 5000);
}
async function rmPdfGo(id, pg) {   // el PDF de un paper, en esa página
  const p = db.papers.find(q => q.id === id), n = p && pdfsOf(p).find(n => !isEpub(p[pdfF(n)].name)); if (!n) return say('Ese paper ya no tiene PDF.');
  let file; try { file = await pdfFile(pdfKey(id, n), p[pdfF(n)]); } catch (e) { return; } if (!file) return;
  if ($('#rv').open) $('#rv').close(); if ($('#gr').open) $('#gr').close();
  if (!vwCan()) return pdfNative(file, pg);
  await vwOpen({kind: 'paper', id, n}, file);
  for (let t = 0; t < 80 && !(VW.open && VW.pages.length); t++) await new Promise(r => setTimeout(r, 100));
  vwGo(pg - 1, true);
}
const dragIds = id => SEL.has(id) ? [id, ...db.papers.filter(p => p.id !== id && SEL.has(p.id)).map(p => p.id)] : [id];   // al arrastrar un paper seleccionado van todos los seleccionados
function movePaper(id, from, to) {   // arrastrar un paper de una sección a otra (a '' = Sin sección); si está seleccionado, se mueven todos los seleccionados
  if (from === to) return;
  const ids = dragIds(id), L = [];
  ids.forEach(pid => { const p = db.papers.find(x => x.id === pid); if (!p) return;
    const own = p.sectionIds.filter(secById);   // de dónde sale cada uno: de la sección de origen si está en ella; si no, de su única sección
    const f = pid === id || (from ? own.includes(from) : !own.length) ? from : own.length === 1 ? own[0] : null;
    if (f === to || (f === null && (!to || p.sectionIds.includes(to)))) return;
    if (f === null) { p.sectionIds.push(to); logChange(p, 'Sección añadida: ' + secName(to)); L.push(p); return; }   // estaba en varias: se le añade la de destino
    p.sectionIds = p.sectionIds.filter(x => x !== f);
    if (to && !p.sectionIds.includes(to)) p.sectionIds.push(to);
    logChange(p, 'Sección: ' + (f ? secName(f) : 'Sin sección') + ' → ' + (to ? secName(to) : 'Sin sección'));
    if (f && to) p.notes.forEach(x => { if (x.sectionId === f) x.sectionId = to; });   // sus notas se mueven con él
    L.push(p); });
  const n = L.length; if (!n) return; pDone(L, ['sectionIds']); render();
  if (ids.length > 1) toast(`${n === 1 ? '1 paper movido' : n + ' papers movidos'} a «${to ? secName(to) : 'Sin sección'}».`, [], 3000);
}
function addTag(id, tid) { const p = db.papers.find(x => x.id === id); if (p && !p.tagIds.includes(tid)) { p.tagIds.push(tid); logChange(p, 'Etiqueta añadida: ' + (db.tags.find(t => t.id === tid)?.name || '?')); pDone(p, ['tagIds']); } render(); }
const clearOver = () => document.querySelectorAll('.over,.insA,.insB').forEach(x => x.classList.remove('over', 'insA', 'insB'));
document.addEventListener('dragstart', e => {
  const t = e.target.closest?.('.chip[data-tag], .card[draggable=true], .rw[draggable=true]'); if (!t) return;
  if (t.dataset.tag) { e.dataTransfer.setData('application/x-tag', t.dataset.tag); e.dataTransfer.effectAllowed = 'copy'; }
  else { e.dataTransfer.setData('application/x-paper', JSON.stringify({id: t.dataset.id, from: t.dataset.from || ''})); e.dataTransfer.effectAllowed = 'move'; t.classList.add('drag');
    if (SEL.has(t.dataset.id)) document.querySelectorAll('#list [data-id]').forEach(x => SEL.has(x.dataset.id) && x.classList.add('drag')); }   // se ve que van todos los seleccionados
});
document.addEventListener('dragend', () => { clearOver(); document.querySelectorAll('.drag').forEach(x => x.classList.remove('drag')); });
const insAfter = (e, el) => { const r = el.getBoundingClientRect(), wide = el.tagName === 'TR' || r.width > el.parentElement.getBoundingClientRect().width * .6; return wide ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2; };   // ¿antes o después? (en fila: arriba/abajo; en rejilla: izquierda/derecha)
$('#list').addEventListener('dragover', e => {   // etiqueta -> tarjeta; paper -> otro paper (colocarlo antes o después: orden manual) o grupo de sección
  const ty = [...e.dataTransfer.types];
  if (ty.includes('application/x-paper')) {
    const c = e.target.closest('.card[data-id], .rw[data-id]'), g = e.target.closest('.gbox'); if (!c && !g) return;
    e.preventDefault(); clearOver();
    if (c && !c.classList.contains('drag')) c.classList.add('over', insAfter(e, c) ? 'insA' : 'insB'); else if (g && !c) g.classList.add('over');
    return;
  }
  const tgt = ty.includes('application/x-tag') ? e.target.closest('.card, .rw') : null;
  if (!tgt) return; e.preventDefault(); clearOver(); tgt.classList.add('over');
});
$('#list').addEventListener('drop', e => {
  const tag = e.dataTransfer.getData('application/x-tag'), pap = e.dataTransfer.getData('application/x-paper'), c = e.target.closest('.card[data-id], .rw[data-id]'), g = e.target.closest('.gbox');
  clearOver();
  if (tag && c) { e.preventDefault(); addTag(c.dataset.id, tag); }
  else if (pap && c) { e.preventDefault(); const d = JSON.parse(pap); if (c.dataset.id !== d.id) paperPlace(d.id, d.from, g ? g.dataset.sec : null, c.dataset.id, insAfter(e, c)); }
  else if (pap && g) { e.preventDefault(); const d = JSON.parse(pap); movePaper(d.id, d.from, g.dataset.sec); }
});
const sbDropT = e => [...e.dataTransfer.types].includes('application/x-paper') && e.target.closest?.('#secF .cw[data-sec], #tagF .chip[data-tag], #bibF .cw[data-bib]');
$('#side').addEventListener('dragover', e => { const t = sbDropT(e); if (!t) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; clearOver(); t.classList.add('over'); });
$('#side').addEventListener('drop', e => {   // paper -> sección o etiqueta de la barra: se la añade (a todos los seleccionados si el paper lo está)
  const t = sbDropT(e); clearOver(); if (!t) return; e.preventDefault();
  const {id} = JSON.parse(e.dataTransfer.getData('application/x-paper')), ids = SEL.has(id) ? [...SEL] : [id], sec = t.dataset.sec, tag = t.dataset.tag;
  if (t.dataset.bib) return bulkBib(t.dataset.bib, ids);   // a una sección de bibliografía (la cambia: va en una sola)
  if (sec && e.altKey) {   // v40.59: con Alt, a una sección del árbol: se mueven (salen de la sección de la que vienen)
    const d = JSON.parse(e.dataTransfer.getData('application/x-paper')), own = db.papers.find(x => x.id === id)?.sectionIds.filter(secById) || [], one = F.secs.size === 1 ? [...F.secs][0] : '';
    return movePaper(id, d.from || (own.includes(one) ? one : own.length === 1 ? own[0] : ''), sec);
  }
  const name = sec ? secName(sec) : db.tags.find(x => x.id === tag)?.name || '?', L = new Set();
  ids.forEach(pid => { const p = db.papers.find(x => x.id === pid); if (!p) return;
    if (sec && !p.sectionIds.includes(sec)) { p.sectionIds.push(sec); logChange(p, 'Sección añadida: ' + name); L.add(p); }
    if (tag && !p.tagIds.includes(tag)) { p.tagIds.push(tag); logChange(p, 'Etiqueta añadida: ' + name); L.add(p); } });
  const n = L.size; if (n) { pDone([...L], ['sectionIds', 'tagIds']); render(); } toast(n ? `«${name}» añadida a ${n === 1 ? '1 paper' : n + ' papers'}.` : `Ya la tenía${ids.length > 1 ? 'n' : ''}.`, [], 3000);
});
function toggleS(id) { const i = D.sectionIds.indexOf(id); i < 0 ? D.sectionIds.push(id) : D.sectionIds.splice(i, 1); drawD(); }
/* ---- v40.40: secciones de bibliografía en la ficha: una por paper, en gris; apagadas, solo el botón para crearlas ---- */
function bibBlk() {
  const L = bibL(), cur = D.bibIds?.[0] || '';
  if (!bibOn() || !L.length) return `<button class="bibnew" data-onclick="bibStart()">＋ Secciones de bibliografía</button>`;
  return `<div class="bibch" role="radiogroup" aria-label="Sección de bibliografía">${[{id: '', name: 'Ninguna'}, ...L].map(s => `<span role="radio" aria-checked="${s.id === cur}" tabindex="0" data-onkeydown="bibKey(event,this)">${chip({name: s.name, color: BIB_GRAY}, s.id === cur, `bibPick('${s.id}')`).replace('tabindex="0"', 'tabindex="-1"')}</span>`).join('')}</div>
    <div class="row" style="margin-top:6px"><button class="sm" data-onclick="openMg('bibSecs')">✎ Gestionar</button></div>${uiSimple() ? '' : bibDocs()}`;
}
function bibDocs() {   // en cada documento con varias listas, en cuál va el paper; se cambia solo para ese documento (modo Completo)
  const W = wcOf(D.id).filter(w => w.slots?.length > 1); if (!W.length) return '';
  return '<div class="bibdocs">' + W.map(w => { const pend = WMV.get(w.did + '|' + D.id), cur = pend ?? w.bm ?? '';
    return `<label class="bibdoc">En <b>${esc(w.doc)}</b> va en <select data-onchange="wordMove('${esc(w.did)}','${D.id}',this.value)"><option value="">${esc(pend == null && w.bl?.length ? (w.bm ? 'Según su sección' : w.bl.map(k => w.slots.find(s => s.k === k)?.n || '').filter(Boolean).join(', ')) : 'Según su sección')}</option>${w.slots.map(s => `<option value="${esc(s.k)}"${cur === s.k ? ' selected' : ''}>Solo en: ${esc(s.n)}</option>`).join('')}</select>${pend != null ? ' <small>(pendiente de abrir el documento)</small>' : ''}</label>`; }).join('') + '</div>';
}
function bibKey(e, el) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.querySelector('.chip')?.click(); } }
function bibPick(id) { if (id) D.bibIds = [id]; else delete D.bibIds; drawD(); }
function bibStart() { if (bibL().length && !bibOn()) { db.settings.bibSecs = true; markDirty(); render(); } openMg('bibSecs'); $('#mg').addEventListener('close', () => { if ($('#dlg').open && D) drawD(); }, {once: true}); }   // con secciones ya creadas, la enciende; si no, al crear la primera
function mgClose() { $('#mg').close(); }   // la lista se repinta al cerrarse, sea como sea (js/gestor.js)
function toggleT(id) { const i = D.tagIds.indexOf(id); i < 0 ? D.tagIds.push(id) : D.tagIds.splice(i, 1); drawD(); }
let CLOC = '';   // página o parte citada que se usa en la cita en el texto (no se guarda)
const itHtml = k => STYLES[k].inText(D, ex(), CLOC).map((x, i) => `<div class="row" style="align-items:center"><small>${esc(x.k)}:</small> <span>${citeHtml(x.t)}</span><button data-onclick="copyIT('${k}',${i},0,this)">Copiar</button><button data-onclick="copyIT('${k}',${i},1,this)" title="Con cursiva, para pegar en Word o Docs">Copiar con formato</button></div>`).join('');
function drawIT() { for (const k of Object.keys(STYLES)) { const e = $('#it_' + k); if (e) e.innerHTML = itHtml(k); } }
async function copyIT(k, i, rich, b) {   // copia la cita en el texto (texto plano o con cursiva real)
  const t = STYLES[k].inText(D, ex(), CLOC)[i].t, host = $('#dlg');
  const ok = rich ? await clipHtml(`<p style="font-family:'Times New Roman',serif;font-size:12pt">${citeHtml(t)}</p>`, citeTxt(t), host) : await clipText(citeTxt(t), host);
  if (b) { const o = b.textContent; b.textContent = ok ? 'Copiado ✓' : 'No se pudo copiar'; setTimeout(() => b.textContent = o, 1400); }
}
async function copyC(k, rich, b) {   // copia la cita sin marcas (texto) o con cursiva real (formato)
  const raw = citeRaw(k), host = $('#dlg');
  const ok = rich ? await clipHtml(`<p style="font-family:'Times New Roman',serif;font-size:12pt">${citeHtml(raw)}</p>`, citeTxt(raw), host) : await clipText(citeTxt(raw), host);
  if (b) { const t = b.textContent; b.textContent = ok ? 'Copiado ✓' : 'No se pudo copiar'; setTimeout(() => b.textContent = t, 1400); }
}
async function keyCopy(kind) {   // copia \cite{clave} o [@clave] y fija la clave (en la ficha y, si el paper ya existe, en la biblioteca)
  let k = String(D.key || '').trim(); if (k && !KEY_RX.test(k)) return say('La clave de cita solo admite letras sin tilde, números y _ : . + - (sin espacios).');
  if (k && keysUsed(D.id).has(k.toLowerCase())) return say(`Otro paper ya usa la clave «${k}».`);
  if (!k) k = keyNew(D); D.key = k; const i = $('#dKey'); if (i) i.value = k;
  const p = db.papers.find(x => x.id === D.id); if (p && p.key !== k) { p.key = k; if (D0?.id === p.id) D0.key = k; markDirty(); }
  const t = kind === 'tex' ? `\\cite{${k}}` : `[@${k}]`; copyOk(await copyText(t, $('#dlg')), `Copiado: ${t}`, 2500);
}
function paperFix(p) {   // comprueba y arregla los datos de un paper antes de guardarlo; lo usan el editor (commit) y la ficha del panel (js/panel.js). Devuelve null o {k: campo, msg}
  if (!p.title.trim()) return {k: 'title', msg: 'El título es obligatorio.'};
  if (p.key) { p.key = String(p.key).trim(); if (!KEY_RX.test(p.key)) return {k: 'key', msg: 'La clave de cita solo admite letras sin tilde, números y _ : . + - (sin espacios).'};
    if (keysUsed(p.id).has(p.key.toLowerCase())) return {k: 'key', msg: `Otro paper ya usa la clave «${p.key}».`}; } else delete p.key;
  if (p.url && !/^https?:\/\//i.test(p.url)) return {k: 'url', msg: 'La URL debe empezar por http:// o https://'};
  p.year = p.year ? +p.year : '';
  const nameFix = x => { x = x.trim(); if (x.includes(',') || isEnt(x, p.authorType, p.auKind)) return x; const y = nameInv(x); if (p.auKind?.[x]) { p.auKind[y] = p.auKind[x]; delete p.auKind[x]; } return y; };   // «Nombre Apellidos» → «Apellidos, Nombre»
  if (!['entidad', 'sin_autor'].includes(p.authorType || 'auto')) p.authors = p.authors.map(nameFix);
  const edFix = x => x.includes(',') || isOrg(x) ? x : nameInv(x);
  p.editors = (p.editors || []).map(edFix); p.translators = (p.translators || []).map(edFix);
  if (p.auKind) { for (const k of Object.keys(p.auKind)) if (!p.authors.includes(k)) delete p.auKind[k]; if (!Object.keys(p.auKind).length) delete p.auKind; }
  return null;
}
function pDone(ps, ks) {   // tras un cambio rápido fuera del editor (lista, menús, arrastrar): fecha de modificación, aviso de cambios y el borrador al día
  ps = [].concat(ps); const t = new Date().toISOString(); ps.forEach(p => p.modified = t); markDirty(); ps.forEach(p => dSync(p.id, ks));
}
/* ---- El borrador (D) y lo que cambia fuera mientras se edita ----
   D0 es el paper tal como estaba al abrir el editor (o al ponerse al día por última vez); null en un paper nuevo. Con las tres versiones se sabe quién cambió
   qué: lo cambiado fuera se queda, lo escrito en el editor también y, si los dos cambiaron lo mismo, gana el editor. */
let D0 = null;
const dSet = (x, y, z) => {   // listas de ids: lo que añade o quita cada lado
  if (!x && !y) return undefined; const X = new Set(x || []), Y = new Set(y || []), Z = new Set(z || []);
  const r = [...X].filter(i => Y.has(i) || !Z.has(i)).concat([...Y].filter(i => !X.has(i) && !Z.has(i))); return r.length || x && y ? r : undefined;
};
function dMerge(d, c, b, out = []) {   // d: borrador, c: el paper ahora, b: el de partida; out: campos en los que manda lo de fuera (acaba de cambiarse ahí)
  const mine = k => !out.includes(k), sub = Object.fromEntries(out.map(k => [k, (x, y, z, h) => syVal(x, y, z, h, false)]));
  for (const k of ['tagIds', 'sectionIds', 'related', 'refTo', 'relNo']) sub[k] = dSet;
  sub.notes = syLst(syGen); sub.shots = syLst(syGen, s => s.key); sub.relMeta = syMap(); sub.cites = (x, y, z, h) => syObj(x, y, h ? z || {} : null, true);
  for (const n of PDF_N) sub[pdfF(n)] = syPdf(mine(pdfF(n))); sub.history = sub.modified = (x, y) => y;
  return structuredClone(syObj(d, c, b, true, sub));
}
function dPut(o) { for (const k of Object.keys(D)) if (!(k in o)) delete D[k]; Object.assign(D, o); }   // sin cambiar de objeto: otros sitios tienen D a mano
const dSame = () => !!D0 && [...new Set([...Object.keys(D), ...Object.keys(D0)])].every(k => k === 'modified' || k === 'history' || syS(D[k] ?? null) === syS(D0[k] ?? null));   // ¿sin nada que guardar?
const dBlank = () => !D0 && !D.title.trim() && !D.authors.length && !D.url && !D.doi && !D.notes.length && !D.general && !PDF_N.some(n => D[pdfF(n)]);   // paper nuevo en el que no se ha escrito nada
function dSync(id, ks = []) {   // un dato cambiado fuera del editor (la ficha, la lista) pasa también al borrador si ese paper está abierto; ks: los campos que se acaban de cambiar
  if (D?.id !== id || !$('#dlg').open) return; const p = db.papers.find(x => x.id === id); if (!p || D === p) return;
  if (D0?.id === id) { dPut(dMerge(D, p, D0, ks)); D0 = structuredClone(p); }
  else { for (const k of ks) if (p[k] === undefined) delete D[k]; else D[k] = structuredClone(p[k]); D.history = structuredClone(p.history || []); }
  drawD();
}
function dRebase() {   // la biblioteca entera ha cambiado (Google Drive, deshacer). Mientras se escribe en el editor no se repinta: commit() lo junta igual
  const a = document.activeElement; if (!D0 || !$('#dlg').open || $('#dlg').contains(a) && a.matches('input, textarea, select, [contenteditable]')) return;
  dSync(D.id);
}
function pendPut() {   // enlaces a archivos de este navegador elegidos en el borrador (imagen y PDF)
  if (PEND.has(D.id)) idb('readwrite', st => st.put(PEND.get(D.id), 'img:' + D.id)).catch(() => {});
  for (const n of PDF_N) { const k = pdfKey(D.id, n); if (PEND_PDF.has(k)) idb('readwrite', st => st.put(PEND_PDF.get(k), 'pdf:' + k)).catch(() => {}); }
}
/* Salir del editor guarda, se salga como se salga (Esc, «atrás», pulsar fuera, la ✕ de la pestaña, otro paper, otro proyecto). Para no guardar está «Descartar». */
function dExit() { dBlank() ? $('#dlg').close() : commit(); }
function edLeave() { if ($('#dlg').open) dExit(); return !$('#dlg').open; }   // false: no se puede guardar aún (falta el título…) y el editor sigue abierto
function edDrop(id) {   // el paper va a la papelera con su editor abierto: lo escrito se guarda en él y el editor se cierra
  if (!$('#dlg').open || D?.id !== id || !db.papers.some(p => p.id === id)) return;
  for (let bad, n = 3; D0 && n-- && (bad = paperFix(D));) D[bad.k] = structuredClone(D0[bad.k]);   // un dato que no vale (el título vacío) vuelve a ser el de antes
  if (!dSame()) { commit(); recFlush(); lastRecAt = 0; }   // en su propio paso: «Deshacer» devuelve el paper con lo escrito
  if ($('#dlg').open) $('#dlg').close();
}
function dDiscard() {   // «Descartar»: cierra sin guardar; se puede deshacer
  const c = $('#dlg').classList, S = {d: D, b: D0, tab, at: c.contains('rpdock') ? 'rp' : c.contains('vwdock') ? 'vw' : ''}, had = !(D0 ? dSame() : dBlank()), pj = PJ.cur;
  $('#dlg').close(); if (had) toast('Cambios descartados.', [{t: 'Deshacer', fn: () => PJ.cur === pj && dBack(S)}], 8000);
}
function dBack(S) {   // vuelve a abrir un borrador descartado, donde estaba
  if (!edLeave()) return;
  setTimeout(() => {   // cuando el editor que hubiera abierto ya ha vuelto a su sitio
    const live = db.papers.some(p => p.id === S.d.id);
    if (live && S.at === 'rp' && rpCan()) rpNotes(S.d.id, S.tab); else if (live && S.at === 'vw' && VW.open && vwPaper()?.id === S.d.id) vwNotes();
    D = S.d; D0 = S.b; tab = S.tab; drawD(); if (!$('#dlg').open) $('#dlg').showModal();
  });
}
let GONE_ASK = false;
async function dGone() {   // al guardar, el paper ya no está en la lista (se borró en otro dispositivo, o al deshacer)
  if (GONE_ASK) return; if (dSame()) return $('#dlg').close(); const id = D.id; GONE_ASK = true; let ok = false;
  try { ok = await askOk('Este paper se ha borrado mientras lo editabas. ¿Recuperarlo con lo que has escrito?', {ok: 'Recuperar', no: 'Descartar lo escrito'}); } finally { GONE_ASK = false; }
  if (!$('#dlg').open || D?.id !== id) return; if (!ok) return dDiscard();
  if (!db.papers.some(p => p.id === id)) { if (!db.trash.some(t => t.paper.id === id)) db.trash.push({paper: structuredClone(D0), at: new Date().toISOString(), by: []}); trashRestore(id); }
  commit();
}
function commit() {
  const i = db.papers.findIndex(p => p.id === D.id), old = i < 0 ? null : db.papers[i], base = D0?.id === D.id ? D0 : null;
  if (!old && base) return void dGone();
  if (old && base && dSame()) { pendPut(); return $('#dlg').close(); }   // sin cambios: no cuenta como modificación
  const bad = paperFix(D); if (bad) { tab = 'data'; if (bad.k === 'url') DATA_FOLD.delete('links'); drawD(); $(`#dlg [data-k="${bad.k}"]`)?.focus(); return say(bad.msg); }
  if (old && base && old !== D) dPut(dMerge(D, old, base));   // con lo que haya cambiado fuera
  if (D.bibIds) { D.bibIds = D.bibIds.filter(x => bibL().some(y => y.id === x)).slice(0, 1); if (!D.bibIds.length) delete D.bibIds; }   // sin secciones de bibliografía borradas mientras estaba abierta
  D.modified = new Date().toISOString();
  logChange(D, ...(old ? diffPaper(old, D) : ['Creado']));
  pendPut();
  for (const n of PDF_N) { const k = pdfKey(D.id, n);
    if (old && old[pdfF(n)]?.name !== D[pdfF(n)]?.name) { covForget(k); if (D[pdfF(n)] && !PEND_PDF.has(k)) idb('readwrite', st => st.delete('pdf:' + k)).catch(() => {}); } }   // otro PDF: su portada se vuelve a sacar, y sin el enlace del anterior. Quitarlo no borra el archivo: lo puede usar la copia del paper en otro proyecto, y «Deshacer» lo devuelve; lo que sobre lo limpia pdfGc
  syncRelated(old ? old.related : [], D); rmPrune(D);
  if (i < 0 && !D.bibIds) bibRulesApply([D]);   // un paper nuevo sin sección de bibliografía, por las reglas
  i < 0 ? db.papers.push(D) : db.papers[i] = D;
  markDirty(); $('#dlg').close(); render();
  if (i < 0) rbNewPapers([D.id]);   // v0.41: ¿ya lo citaban tus PDF?
}

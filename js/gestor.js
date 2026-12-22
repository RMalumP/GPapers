'use strict';
/* Gestor de etiquetas, secciones y secciones de bibliografía. Se carga justo después de js/edicion.js. */
/* ===== Gestor de etiquetas y secciones ===== */
function openMg(k) { if (k === 'bibSecs') bibL(); MG = k; MGO_FORM = null; if (!ordOf(k).some(o => o.id === MGO)) MGO = ''; drawMg(); $('#mg').showModal(); }
$('#mg').addEventListener('close', () => render());   // también al salir con Esc o con un clic fuera: la barra y la lista, al día
function mgManual(from, to) {   // el orden manual (y las posiciones guardadas) de una sección que se borra o se junta con otra
  for (const M of [db.manual, ...(db.posSaves || []).map(x => x.manual)]) { if (!M?.[from]) continue; if (to) M[to] = [...new Set([...(M[to] || []), ...M[from]])]; delete M[from]; }
  if (db.manual && !Object.keys(db.manual).length) delete db.manual;
}
function mgRules(fn) { if (!db.bibRules) return; db.bibRules = db.bibRules.filter(fn); if (!db.bibRules.length) delete db.bibRules; }   // reglas de bibliografía sin lo que ya no existe
let MGO = '', MGO_FORM = null;   // clasificación elegida en el gestor · formulario de crear o editar una ({id, name, fmt})
function mgOrdHTML() {   // barra de clasificaciones del gestor: elegir, crear, editar, borrar y aplicar
  const L = ordOf(MG), o = L.find(x => x.id === MGO), w = MG === 'tags' ? 'etiqueta' : 'sección';
  if (MGO_FORM) return `<div class="mgo mgof"><b>${MGO_FORM.id ? 'Editar la clasificación' : 'Nueva clasificación'}</b>
    <label>Nombre<input id="mgoName" value="${esc(MGO_FORM.name)}" placeholder="p. ej. Días de la semana" data-onkeydown="mgoKey(event)"></label>
    <label>Valores<select id="mgoFmt">${Object.entries(ORD_FMT).map(([k, v]) => `<option value="${k}" ${MGO_FORM.fmt === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="row"><button class="pri" data-onclick="mgOrdSave()">Guardar</button><button data-onclick="mgOrdCancel()">Cancelar</button></div></div>`;
  return `<div class="mgo"><label>Clasificación para ordenar<select data-onchange="mgOrdSel(this.value)"><option value="">Ninguna (solo el orden de esta lista)</option>${L.map((x, j) => `<option value="${x.id}" ${x.id === MGO ? 'selected' : ''}>${L.length > 1 ? j + 1 + '. ' : ''}${esc(x.name)} · ${ORD_FMT[x.fmt].split(' (')[0].toLowerCase()}</option>`).join('')}</select></label>
    <div class="row"><button data-onclick="mgOrdNew()">＋ Nueva clasificación</button>${o ? `${L.indexOf(o) > 0 ? `<button data-onclick="mgOrdUp()" title="Al ordenar por la columna ${MG === 'tags' ? 'Etiquetas' : 'Secciones'}, la clasificación de más arriba manda y las de debajo desempatan">⬆ Subir</button>` : ''}<button data-onclick="mgOrdEdit()">✎ Editar</button><button class="danger" data-onclick="mgOrdDel()">🗑 Borrar</button>` : ''}</div>
    ${o ? `<small>Pon a cada ${w} su valor (${ORD_FMT[o.fmt].replace(/^[^(]*\(|\)$/g, '')}). En «Ordenar», elige «${MG === 'tags' ? '🏷️' : '📁'} ${esc(o.name)}» para ordenar los papers así; los que no tengan ninguna ${w} con valor van al final.</small>
    <div class="row"><button data-onclick="mgOrdSortPapers()">⇅ Ordenar los papers por «${esc(o.name)}»</button><button data-onclick="mgOrdSortList()">Ordenar también esta lista</button></div>` : ''}</div>`;
}
function mgoKey(e) { if (e.key === 'Enter') { e.preventDefault(); mgOrdSave(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mgOrdCancel(); } }
function mgOrdSel(id) { MGO = id; drawMg(); }
function mgOrdNew() { MGO_FORM = {id: '', name: '', fmt: 'num'}; drawMg(); $('#mgoName')?.focus(); }
function mgOrdEdit() { const o = ordOf(MG).find(x => x.id === MGO); if (o) { MGO_FORM = {id: o.id, name: o.name, fmt: o.fmt}; drawMg(); $('#mgoName')?.focus(); } }
function mgOrdUp() {   // sube la clasificación elegida un puesto entre las de su tipo (la de arriba manda al ordenar por la columna)
  const L = ordOf(MG), i = L.findIndex(x => x.id === MGO); if (i < 1) return;
  const a = db.orders.indexOf(L[i]), b = db.orders.indexOf(L[i - 1]); [db.orders[a], db.orders[b]] = [db.orders[b], db.orders[a]]; markDirty(); drawMg(); render();
}
function mgOrdCancel() { MGO_FORM = null; drawMg(); }
function mgOrdSave() {
  const name = $('#mgoName').value.trim(), fmt = $('#mgoFmt').value; if (!name) return $('#mgoName').focus();
  db.orders ||= []; const o = MGO_FORM.id && db.orders.find(x => x.id === MGO_FORM.id);
  if (o) Object.assign(o, {name, fmt}); else { const id = uid(); db.orders.push({id, name, of: MG, fmt}); MGO = id; }
  MGO_FORM = null; markDirty(); drawMg(); render();
}
async function mgOrdDel() {
  const o = ordOf(MG).find(x => x.id === MGO); if (!o || !await askOk(`¿Borrar la clasificación «${o.name}»? Se quitan sus valores de ${MG === 'tags' ? 'las etiquetas' : 'las secciones'}; las ${MG === 'tags' ? 'etiquetas' : 'secciones'} no se tocan.`, {ok: 'Borrar clasificación', danger: true})) return;
  db.orders = db.orders.filter(x => x.id !== o.id); db[MG].forEach(x => { if (x.rk) { delete x.rk[o.id]; if (!Object.keys(x.rk).length) delete x.rk; } });
  MGO = ''; markDirty(); drawMg(); render();
}
function mgRk(id, el) {   // valor de una etiqueta o sección en la clasificación elegida; se marca si no se entiende (p. ej. «IIII» no, «IV» sí)
  const x = db[MG].find(y => y.id === id), o = ordOf(MG).find(y => y.id === MGO), v = el.value.trim(); if (!x || !o) return;
  if (v) (x.rk ||= {})[o.id] = v; else if (x.rk) { delete x.rk[o.id]; if (!Object.keys(x.rk).length) delete x.rk; }
  el.classList.toggle('bad', !!v && ordVal(o, v) == null); markDirty();
}
function mgOrdSortPapers() { F.sorts = [{k: 'o:' + MGO, d: 1}]; $('#mg').close(); render(); toast('Papers ordenados por la clasificación. Se cambia en «Ordenar».', [], 3000); }
function mgOrdSortList() {   // reordena las etiquetas o secciones según sus valores (las que no tienen, al final, en su orden)
  const o = ordOf(MG).find(y => y.id === MGO); if (!o) return; const v = x => ordVal(o, x.rk?.[o.id]);
  db[MG] = db[MG].map((x, i) => ({x, i, v: v(x)})).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : typeof a.v === 'number' ? a.v - b.v : COLL.compare(a.v, b.v)) || a.i - b.i).map(e => e.x);
  markDirty(); drawMg(); render();
}
function drawMg() {   // una fila por línea (color, nombre, descripción, cuántos papers, ↑ ↓, fusionar y 🗑); las clasificaciones, abajo y plegadas
  const B = MG === 'bibSecs', o = !B && !MGO_FORM && ordOf(MG).find(x => x.id === MGO), kv = x => x.rk?.[o.id] || '', T = MG === 'tags', w = T ? 'etiqueta' : B ? 'sección de bibliografía' : 'sección', fld = mgFld();   // B = secciones de bibliografía (grises, sin descripción ni clasificaciones)
  const cnt = id => db.papers.reduce((n, p) => n + ((p[fld] || []).includes(id) ? 1 : 0), 0);
  const ordOpen = !!(MGO || MGO_FORM || CFG_OPEN.has('mgo') || ordOf(MG).length), ordOn = !B && (!uiSimple() || MGO || MGO_FORM);
  $('#mg').innerHTML = `<div class="dh"><h2>${T ? 'Etiquetas' : B ? '📚 Secciones de bibliografía' : 'Secciones'}</h2><div class="dbtn"><button data-onclick="mgClose()">Cerrar ✕</button></div></div>` + (B && !db[MG].length ? '<p class="empty">Aún no hay ninguna. Crea la primera (p. ej. «Fuentes primarias»).</p>' : '') + (T || B ? db[MG].map(x => ({s: x, d: 0})) : secTree()).map(({s: x, d}) => `<div class="mgr ${T || B ? 'mgt' : 'mgs'}${B ? ' mgbib' : ''}${o ? ' mgkon' : ''}${d ? ' mgsub' : ''}${!T && !B && secHid(x.id) ? ' mgoff' : ''}"${B ? ` draggable="true" data-mgid="${x.id}" title="Arrastra para cambiar el orden"` : ''}${T || B ? '' : ` data-secid="${x.id}" style="--d:${d}"`}>
    ${o ? `<input class="mgk${kv(x) && ordVal(o, kv(x)) == null ? ' bad' : ''}" value="${esc(kv(x))}" placeholder="${ORD_PH[o.fmt]}" aria-label="Valor en «${esc(o.name)}»" title="Valor en «${esc(o.name)}»" data-oninput="mgRk('${x.id}',this)">` : ''}
    ${B ? '<span class="mgc mgcb" aria-hidden="true"></span>' : `<input class="mgc" type="color" value="${esc(x.color || '#888888')}" aria-label="Color" data-oninput="upd('${x.id}','color',this.value)">`}<input class="mgn" value="${esc(x.name)}" aria-label="Nombre" data-oninput="upd('${x.id}','name',this.value)">
    ${T || B ? '' : `<input class="mgd" placeholder="Descripción (opcional)" aria-label="Descripción" value="${esc(x.description || '')}" data-oninput="upd('${x.id}','description',this.value)">`}
    <small class="mgn2" title="Papers con esta ${w}">${cnt(x.id)} ${cnt(x.id) === 1 ? 'paper' : 'papers'}</small>
    <span class="mgb">${T || B ? '' : mgTreeBtns(x.id, d)}<button class="mgu" title="Subir" aria-label="Subir" data-onclick="moveM('${x.id}',-1)">↑</button><button class="mgw" title="Bajar" aria-label="Bajar" data-onclick="moveM('${x.id}',1)">↓</button>${db[MG].length > 1 ? `<button class="mgm" title="Fusionar con otra ${w}" aria-label="Fusionar con otra ${w}" data-onclick="mgMergeMenu(event,'${x.id}')">⤵</button>` : ''}<button class="danger mgx" title="Eliminar" aria-label="Eliminar" data-onclick="delM('${x.id}')">🗑</button></span></div>`).join('') +
    (B ? bibMgExtra() : '') + (!T && !B && secNested() ? `<label class="mgsub1"><input type="checkbox" ${secSub() ? 'checked' : ''} data-onchange="secSubSet(this.checked)"> Al filtrar por una sección, ver también los papers de sus subsecciones</label>` : '') + `<div class="row mgadd"><button class="pri" data-onclick="mgAdd('${uid()}')">+ Añadir ${w}</button>${MG === 'sections' && bibOn() ? `<button data-onclick="openMg('bibSecs')">📚 Secciones de bibliografía…</button>` : B ? `<button data-onclick="openMg('sections')">Secciones de tema…</button>` : ''}</div>` +
    (ordOn ? `<details class="cs mgod" ${ordOpen ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'mgo',this.open)"><summary>Clasificaciones para ordenar <small class="dgn">(avanzado)</small></summary><div class="csb"><small class="mgoh">Para ordenar los papers por un valor de cada ${w} (p. ej. un número o un día de la semana).</small>${mgOrdHTML()}</div></details>` : '');
}
function mgMergeMenu(e, id) {   // juntar dos etiquetas o secciones en una
  const x = db[MG].find(y => y.id === id); if (!x) return;
  ctxShow(e, `<div class="ctxh">Juntar «${esc(x.name)}» con…</div>` + db[MG].filter(y => y.id !== id).map(y => `<button data-onclick="ctxClose();mgMerge('${id}','${y.id}')"><span class="ndot" style="background:${esc(y.color || '#888')}"></span> ${esc(y.name)}</button>`).join(''));
}
async function mgMerge(from, to) {
  const T = MG === 'tags', B = MG === 'bibSecs', fld = mgFld(), a = db[MG].find(y => y.id === from), b = db[MG].find(y => y.id === to); if (!a || !b) return;
  if (!await askOk(`¿Juntar «${a.name}» con «${b.name}»? Los papers ${T ? 'con' : 'de'} «${a.name}» pasan a «${b.name}»${T || B ? '' : ', con sus notas'}, y «${a.name}» desaparece. Se puede deshacer.`, {ok: 'Juntar', danger: true})) return;
  let n = 0;
  for (const p of db.papers.concat(db.trash.map(t => t.paper))) {   // también las notas de esa sección en papers que no la tienen marcada, y los de la papelera
    const L = p[fld] || [], has = L.includes(from), hasN = !T && !B && p.notes.some(q => q.sectionId === from); if (!has && !hasN) continue;
    if (has) p[fld] = [...new Set(L.map(i => i === from ? to : i))];
    if (hasN) p.notes.forEach(q => { if (q.sectionId === from) q.sectionId = to; });
    if (!T && !B) p.notes.forEach(q => { if (q.also?.includes(from)) q.also = [...new Set(q.also.map(i => i === from ? to : i))]; });   // v40.61
    if (db.papers.includes(p)) { n++; logChange(p, `${T ? 'Etiqueta' : B ? 'Bibliografía' : 'Sección'}: ${a.name} → ${b.name}`); } }
  if (T) { db.sections.forEach(s => { if (s.tagIds.includes(from)) s.tagIds = [...new Set(s.tagIds.map(i => i === from ? to : i))]; }); if (F.tags.delete(from)) F.tags.add(to); F.exTags.delete(from); }
  else if (B && F.bibs.delete(from)) F.bibs.add(to);
  else if (!B && F.secs.delete(from)) F.secs.add(to);
  if (T || B) { const seen = new Set(); mgRules(r => { if (T && r.k === 't' && r.v === from) r.v = to; if (B && r.sec === from) r.sec = to; const k = r.k + ':' + r.v; return !seen.has(k) && !!seen.add(k); }); } else mgManual(from, to);   // de dos reglas para lo mismo vale la primera
  if (!T && !B) { db.sections.forEach(s => { if (s.parentId !== from) return; if (s.id !== to) s.parentId = to; else if (a.parentId) s.parentId = a.parentId; else delete s.parentId; }); }   // v40.59: las subsecciones de la que desaparece pasan a la otra
  db[MG] = db[MG].filter(y => y.id !== from); if (!T && !B) secFix(db.sections); markDirty(); drawMg(); render();
  toast(`«${a.name}» se ha juntado con «${b.name}» (${n === 1 ? '1 paper' : n + ' papers'}).`, [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}], 6000);
}
/* ---- v40.40: plantillas, reglas automáticas y orden arrastrando de las secciones de bibliografía ---- */
const BIB_TPL = [['Primarias / Secundarias', ['Fuentes primarias', 'Fuentes secundarias']], ['Legislación / Jurisprudencia / Doctrina', ['Legislación', 'Jurisprudencia', 'Doctrina']], ['Libros / Artículos / Webs', ['Libros', 'Artículos', 'Recursos web']], ['Por capítulo', ['Capítulo 1', 'Capítulo 2', 'Capítulo 3']]];
const BIB_TPL_RULES = {Legislación: ['y', 'legislacion'], Jurisprudencia: ['y', 'jurisprudencia'], Libros: ['y', 'libro'], Artículos: ['y', 'articulo'], 'Recursos web': ['y', 'web']};   // plantillas que ya traen su regla por tipo
function bibTpl(i) {
  const [, names] = BIB_TPL[i] || [], L = bibL(), low = s => s.trim().toLowerCase(); if (!names) return; let n = 0;
  for (const name of names) { let s = L.find(x => low(x.name) === low(name)); if (!s) { s = {id: uid(), name}; L.push(s); n++; }
    const r = BIB_TPL_RULES[name]; if (r && !uiSimple() && !bibRules().some(x => x.k === r[0] && x.v === r[1])) bibRules().push({id: uid(), k: r[0], v: r[1], sec: s.id}); }
  db.settings.bibSecs = true; const a = bibRulesApply(); markDirty(); drawMg(); render();
  toast(`${n ? (n === 1 ? 'Una sección creada' : n + ' secciones creadas') : 'Ya las tenías'}${a ? `; ${nPap(a)} colocados por su tipo` : ''}.`, [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}], 5000);
}
const bibRules = () => db.bibRules || (db.bibRules = []);
const bibRuleFit = (r, p) => r.k === 'y' ? baseT(p.type) === r.v || p.type === r.v : r.k === 't' ? (p.tagIds || []).includes(r.v) : false;
function bibRulesApply(L = db.papers) {   // a los papers sin sección de bibliografía, la de la primera regla que cumplan; devuelve cuántos
  const R = bibRules().filter(r => bibL().some(s => s.id === r.sec)); if (!R.length || !bibOn()) return 0; let n = 0;
  for (const p of L) { if (bibOf(p)) continue; const r = R.find(x => bibRuleFit(x, p)); if (!r) continue; p.bibIds = [r.sec]; if (db.papers.includes(p)) { logChange(p, 'Bibliografía (regla): ' + bibL().find(s => s.id === r.sec).name); p.modified = new Date().toISOString(); } n++; }
  return n;
}
function bibMgExtra() {
  const L = bibL(), tpl = `<div class="mgtpl"><small>Plantillas:</small> ${BIB_TPL.map(([t], i) => `<button class="sm" data-onclick="bibTpl(${i})">${esc(t)}</button>`).join('')}</div>`;
  if (uiSimple() || !L.length) return tpl;
  const R = bibRules(), TY = [...new Set(db.papers.map(p => p.type).filter(Boolean))].sort(), tyName = t => TYPES[t] || t;
  const what = r => r.k === 'y' ? 'Tipo: ' + tyName(r.v) : 'Etiqueta: ' + (db.tags.find(t => t.id === r.v)?.name || '?');
  const opts = `<optgroup label="Tipo">${[...new Set([...TY, 'articulo', 'libro', 'capitulo', 'web', 'legislacion', 'jurisprudencia'])].map(t => `<option value="y:${t}">${esc(tyName(t))}</option>`).join('')}</optgroup>${db.tags.length ? `<optgroup label="Etiqueta">${db.tags.map(t => `<option value="t:${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>` : ''}`;
  return tpl + `<details class="cs mgrules" ${R.length || CFG_OPEN.has('bibr') ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'bibr',this.open)"><summary>Reglas automáticas <small class="dgn">(${R.length})</small></summary><div class="csb">
    <small>Los papers sin sección de bibliografía van a la de la primera regla que cumplan. Se aplican al crearlas, al guardar un paper nuevo y con «Aplicar ahora»; lo que pongas a mano manda.</small>
    ${R.map((r, i) => `<div class="row mgrule"><span>${esc(what(r))} → <b>${esc(L.find(s => s.id === r.sec)?.name || '—')}</b></span><button class="sm danger" title="Quitar la regla" aria-label="Quitar la regla" data-onclick="bibRuleDel(${i})">✕</button></div>`).join('')}
    <div class="row mgrule"><select id="brW" aria-label="Si el paper es de">${opts}</select><span>→</span><select id="brS" aria-label="Va en">${L.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><button class="sm" data-onclick="bibRuleAdd()">＋ Regla</button></div>
    ${R.length ? '<div class="row"><button class="sm" data-onclick="bibRulesNow()">Aplicar ahora</button></div>' : ''}</div></details>`;
}
function bibRuleAdd() { const w = $('#brW')?.value || '', s = $('#brS')?.value || ''; if (!w || !s) return; const [k, ...v] = w.split(':'); bibRules().push({id: uid(), k, v: v.join(':'), sec: s}); bibRulesNow(); }
function bibRuleDel(i) { bibRules().splice(i, 1); if (!bibRules().length) delete db.bibRules; markDirty(); drawMg(); }
function bibRulesNow() { const n = bibRulesApply(); markDirty(); drawMg(); render(); toast(n ? `${nPap(n)} colocados por las reglas.` : 'Ningún paper sin sección cumple las reglas.', n ? [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}] : [], 4000); }
let MG_DRAG = '';
$('#mg').addEventListener('dragstart', e => { const r = e.target.closest?.('.mgr[data-mgid]'); if (!r || MG !== 'bibSecs') return; MG_DRAG = r.dataset.mgid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', MG_DRAG); });
$('#mg').addEventListener('dragover', e => { if (MG_DRAG && e.target.closest?.('.mgr[data-mgid]')) e.preventDefault(); });
$('#mg').addEventListener('drop', e => { const r = e.target.closest?.('.mgr[data-mgid]'); if (!MG_DRAG || !r) return; e.preventDefault(); const L = bibL(), a = L.findIndex(x => x.id === MG_DRAG), b = L.findIndex(x => x.id === r.dataset.mgid); MG_DRAG = '';
  if (a < 0 || b < 0 || a === b) return; L.splice(b, 0, L.splice(a, 1)[0]); markDirty(); drawMg(); render(); });
$('#mg').addEventListener('dragend', () => { MG_DRAG = ''; });
const mgFld = () => MG === 'tags' ? 'tagIds' : MG === 'bibSecs' ? 'bibIds' : 'sectionIds';   // el campo del paper que lleva lo que se gestiona
function upd(id, k, v) { db[MG].find(x => x.id === id)[k] = v; markDirty(); }
function moveM(id, d) {   // sube o baja un puesto; una sección, entre sus hermanas (con todo lo que tiene dentro)
  const a = db[MG], i = a.findIndex(x => x.id === id); if (i < 0) return;
  if (MG === 'sections') { const sib = secKids(secParent(id)), k = sib.findIndex(x => x.id === id), o = sib[k + d]; if (!o) return; const j = a.indexOf(o); [a[i], a[j]] = [a[j], a[i]]; }
  else { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; }
  markDirty(); drawMg(); }
function secHideMenu(e, id) {   // v40.60: dónde se ve una sección (gestor y clic derecho en el árbol)
  const s = secById(id); if (!s) return; const h = s.hide || '';
  ctxShow(e, `<div class="ctxh">Dónde se ve «${esc(s.name)}»</div>` + Object.entries(SEC_HIDE).map(([k, t]) => `<button data-onclick="ctxClose();secHideSet('${id}','${k}')">${tick(h === k)}${k ? '⊘ ' : '◉ '}${t}${k === 'chips' ? ' <small>(en árbol, sí)</small>' : k === 'all' ? ' <small>(sigue en Gestionar)</small>' : ''}</button>`).join('')
    + '<div class="ctxh ctxn">Lo que tiene dentro se oculta con ella. Sus papers no cambian.</div>');
}
function secHideSet(id, v) {
  const s = secById(id); if (!s) return; if (v && SEC_HIDE[v]) s.hide = v; else delete s.hide;
  if (v === 'side' || v === 'all' || v === 'chips' && secView() === 'chips') { let n = 0; secDesc(id).forEach(x => n += F.secs.delete(x)); if (n) toast('Se ha quitado del filtro de secciones.', [], 2500); }   // si estaba elegida, el filtro no se queda escondido
  markDirty(); render(); if ($('#mg').open) drawMg();
}
function secSubSet(on) { setCfg('secSub', !!on); render(); if ($('#mg').open) drawMg(); }
/* ---- v40.59: subsecciones en el gestor: → meter dentro de la de arriba, ← sacar un nivel, ＋ subsección ---- */
function mgTreeBtns(id, d) {
  const s = secById(id), h = s?.hide || '', anc = secAnc(id).map(secById).find(a => a?.hide);   // v40.60: ⊘ oculta (también si lo está una de sus madres)
  const hb = `<button class="mgh${h ? ' on' : ''}" title="${h ? esc(SEC_HIDE[h]) : anc ? `Oculta con «${esc(anc.name)}» (${esc(SEC_HIDE[anc.hide].toLowerCase())})` : 'Visible'}. Clic: dónde se ve" aria-label="Dónde se ve: ${h ? esc(SEC_HIDE[h]) : 'visible'}" data-onclick="secHideMenu(event,'${id}')">${h || anc ? '⊘' : '◉'}</button>`;
  return hb + mgTreeBtns2(id, d);
}
function mgTreeBtns2(id, d) {
  const sib = secKids(secParent(id)), k = sib.findIndex(x => x.id === id), up = sib[k - 1], canIn = up && secCanIn(id, up.id);
  return (d < SEC_MAX - 1 ? `<button class="mgsa" title="Añadir una subsección dentro" aria-label="Añadir una subsección dentro" data-onclick="mgAdd('${uid()}','${id}')">＋</button>` : '')
    + `<button class="mgout" title="Sacar un nivel" aria-label="Sacar un nivel" data-onclick="secMove('${id}','out')"${d ? '' : ' disabled'}>←</button>`
    + `<button class="mgin" title="${canIn ? `Meter dentro de «${esc(up.name)}»` : up ? `No cabe dentro de «${esc(up.name)}» (máximo ${SEC_MAX} niveles)` : 'Meter dentro de la sección de arriba'}" aria-label="Meter dentro de la sección de arriba" data-onclick="secMove('${id}','in')"${canIn ? '' : ' disabled'}>→</button>`;
}
function secSetParent(id, to, before) {   // mueve una sección (con sus subsecciones) dentro de «to» ('' = primer nivel), al final o delante de «before»
  const a = db.sections, s = a.find(x => x.id === id); if (!s || !secCanIn(id, to)) return false;
  if (to) s.parentId = to; else delete s.parentId;
  a.splice(a.indexOf(s), 1); const b = before && a.findIndex(x => x.id === before);
  if (before && b >= 0) a.splice(b, 0, s); else { const sib = secKids(to).filter(x => x !== s), last = sib.at(-1); a.splice(last ? a.indexOf(last) + 1 : a.length, 0, s); }
  SECT.k = null; return true;
}
function secMove(id, how) {
  const p = secParent(id), sib = secKids(p), k = sib.findIndex(x => x.id === id);
  if (how === 'in') { const up = sib[k - 1]; if (!up || !secSetParent(id, up.id)) return; }
  else if (how === 'out') { if (!p) return; const pp = secParent(p), next = secKids(pp)[secKids(pp).findIndex(x => x.id === p) + 1]; if (!secSetParent(id, pp, next?.id)) return; }
  markDirty(); if ($('#mg').open) drawMg(); render();
}
async function delM(id) {
  const x = db[MG].find(y => y.id === id);
  if (!await askOk(MG === 'tags' ? `¿Eliminar la etiqueta «${x.name}»? Se quitará de todos los papers y secciones.` : MG === 'bibSecs' ? `¿Eliminar la sección de bibliografía «${x.name}»? Sus papers se quedan sin sección de bibliografía.` : `¿Eliminar la sección «${x.name}»? Se borrarán las notas asociadas a ella.${secKids(id).length ? ' Sus subsecciones no se borran: suben un nivel.' : ''}`, {ok: MG === 'tags' ? 'Eliminar etiqueta' : 'Eliminar sección', danger: true})) return;
  db[MG] = db[MG].filter(y => y.id !== id);
  const trash = db.trash.map(t => t.paper);
  if (MG === 'tags') { db.papers.concat(trash).forEach(p => p.tagIds = (p.tagIds || []).filter(t => t !== id)); mgRules(r => r.k !== 't' || r.v !== id); F.tags.delete(id); F.exTags.delete(id); db.sections.forEach(s => s.tagIds = s.tagIds.filter(t => t !== id)); }
  else if (MG === 'bibSecs') { mgRules(r => r.sec !== id); F.bibs.delete(id); db.papers.concat(trash).forEach(p => { if (p.bibIds) { p.bibIds = p.bibIds.filter(x => x !== id); if (!p.bibIds.length) delete p.bibIds; } }); }   // v40.40
  else { db.papers.forEach(p => { p.notes = p.notes.filter(n => n.sectionId !== id); p.sectionIds = p.sectionIds.filter(x => x !== id); }); F.secs.delete(id); mgManual(id);
    trash.forEach(p => { p.sectionIds = (p.sectionIds || []).filter(x => x !== id); (p.notes || []).forEach(n => { if (n.sectionId === id) n.sectionId = ''; }); });   // en la papelera la nota se queda, sin sección
    db.papers.concat(trash).forEach(p => (p.notes || []).forEach(n => { if (n.also) { n.also = n.also.filter(x => x !== id); if (!n.also.length) delete n.also; } }));
    db.sections.forEach(s => { if (s.parentId === id) { if (x.parentId) s.parentId = x.parentId; else delete s.parentId; } }); }   // v40.59: sus subsecciones suben un nivel
  markDirty(); drawMg(); render();
}

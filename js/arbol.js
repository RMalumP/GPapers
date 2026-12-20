'use strict';
/* ===== v40.59: árbol de secciones de la barra lateral (como las colecciones de Zotero) y modo «Carpetas» de la barra =====
   El árbol se pinta en #secF, dentro del bloque «📁 Secciones» (#fs-sec). Clic: ver esa sección (Ctrl/⌘ + clic: añadir o quitar otra);
   ▸/▾ pliega; doble clic o F2: cambiar el nombre; clic derecho: menú; arrastrar una sección sobre otra: meterla dentro (por el borde de arriba
   o de abajo: ponerla delante o detrás); soltar papers en una sección: se la pone (con Alt: los mueve). Con el teclado, como un árbol: ↑ ↓ ← →.
   Modo Carpetas (Configuración → Apariencia, o el ⋯ del árbol; solo en el ordenador): el bloque de secciones sube arriba de la barra (#sg-tree)
   y ocupa la mayor parte; lo demás va debajo (#sbBot), con un separador (#stSplit) que reparte el alto. Se elige qué se ve abajo. */
const ST = {focus: '', fold: new Set((() => { try { return JSON.parse(localStorage.getItem('gp-stfold') || '[]'); } catch (e) { return []; } })())};   // secciones plegadas en el árbol (de cada dispositivo)
const stFoldSave = () => { try { localStorage.setItem('gp-stfold', JSON.stringify([...ST.fold])); } catch (e) {} };
function stDraw(cS, nS, N) {   // cS: papers de cada sección (con sus subsecciones); nS: sin sección; N: todos
  const el = $('#secF'); if (!el) return; const had = el.contains(document.activeElement);
  const vis = secTreeV(1, id => F.secs.has(id)).filter(({s}) => !secAnc(s.id).some(a => ST.fold.has(a)));   // v40.60: sin las ocultas en la barra
  if (ST.focus && !vis.some(x => x.s.id === ST.focus) && ST.focus !== '_all' && ST.focus !== '_none') ST.focus = '';
  const fx = ST.focus || '_all', ti = k => k === fx ? '0' : '-1';
  const row = ({s, d}) => { const k = secKids(s.id).length, fo = ST.fold.has(s.id), on = F.secs.has(s.id);
    return `<div class="str cw${on ? ' on' : ''}" role="treeitem" aria-level="${d + 1}" aria-selected="${on}"${k ? ` aria-expanded="${!fo}"` : ''} tabindex="${ti(s.id)}" data-sec="${s.id}" draggable="true" style="--d:${d};--c:${esc(s.color || '#888888')}" title="${esc(secPath(s.id))}${s.description ? ' — ' + esc(s.description) : ''}"><span class="stc"${k ? ` title="${fo ? 'Desplegar' : 'Plegar'}"` : ''}>${k ? (fo ? '▸' : '▾') : ''}</span><span class="sdot"></span><span class="stn" translate="no">${esc(s.name)}</span><small class="cn">${cS.get(s.id) || 0}</small></div>`; };
  const all = !F.secs.size && !F.noSec;
  el.setAttribute('role', 'tree'); el.setAttribute('aria-label', 'Secciones'); el.setAttribute('aria-multiselectable', 'true');
  el.innerHTML = `<div class="str strx${all ? ' on' : ''}" role="treeitem" aria-level="1" aria-selected="${all}" tabindex="${ti('_all')}" data-st="_all" title="Todos los papers (quita el filtro de secciones)"><span class="stc"></span><span class="sico">📚</span><span class="stn">Todos los papers</span><small class="cn">${N}</small></div>`
    + vis.map(row).join('')
    + (db.sections.length ? `<div class="str strx${F.noSec ? ' on' : ''}" role="treeitem" aria-level="1" aria-selected="${F.noSec}" tabindex="${ti('_none')}" data-st="_none" title="Los papers que no están en ninguna sección"><span class="stc"></span><span class="sico">○</span><span class="stn">Sin sección</span><small class="cn">${nS}</small></div>`
      : `<p class="stempty">Aún no hay secciones. <button class="lnk" data-onclick="stNew('')">＋ Crear la primera</button></p>`);
  if (had) stFocus(fx);
}
const stRows = () => [...document.querySelectorAll('#secF .str')];
const stKey = r => r.dataset.sec || r.dataset.st;
function stFocus(k) { ST.focus = k; const R = stRows(); R.forEach(r => r.tabIndex = stKey(r) === k ? 0 : -1); R.find(r => stKey(r) === k)?.focus(); }
function stFold(id, fold) { if (!secKids(id).length) return; (fold ?? !ST.fold.has(id)) ? ST.fold.add(id) : ST.fold.delete(id); stFoldSave(); filtDraw(); }
function stFoldAll(on) { ctxClose(); ST.fold.clear(); if (on) secTree().forEach(({s}) => secKids(s.id).length && ST.fold.add(s.id)); stFoldSave(); filtDraw(); }
function stPick(k, add) {   // elegir en el árbol: una sección (con add, se suma o se quita de las elegidas), «Todos» o «Sin sección»
  ST.focus = k;
  if (k === '_all') return setSecF('');
  if (k === '_none') { if (!F.noSec) noSecF(); return; }
  if (add) return setSecF(k);
  if (F.secs.size === 1 && F.secs.has(k) && !F.noSec) return filtDraw();
  F.secs.clear(); F.secs.add(k); F.noSec = false; render();
}
/* ---- crear, cambiar el nombre, color, borrar ---- */
function stNew(par) {   // una sección nueva ('' = primer nivel) o una subsección; el nombre, listo para escribir
  ctxClose(); if (par && secDepth(par) >= SEC_MAX - 1) return toast(`No caben más niveles (como mucho ${SEC_MAX}).`, [], 3000);
  const id = uid(), p = par && secById(par); db.sections.push({id, name: 'Nueva sección', color: p?.color || '#2457c5', tagIds: [], ...(p ? {parentId: par} : {})});
  if (p) { ST.fold.delete(par); stFoldSave(); } markDirty(); render(); stRename(id, true);
}
function stRename(id, fresh) {
  ctxClose(); const r = document.querySelector(`#secF .str[data-sec="${id}"]`), s = secById(id); if (!r || !s) return;
  const n = r.querySelector('.stn'), inp = document.createElement('input'); inp.className = 'stin'; inp.value = s.name; inp.setAttribute('aria-label', 'Nombre de la sección');
  n.replaceWith(inp); r.draggable = false; inp.focus(); inp.select(); let done = false;
  const end = ok => { if (done) return; done = true; const v = inp.value.trim();
    if (ok && v && v !== s.name) { s.name = v; markDirty(); } else if (fresh && !ok) { db.sections = db.sections.filter(x => x.id !== id); markDirty(); }   // Esc en una recién creada: no se crea
    ST.focus = secById(id) ? id : ''; render(); if (ST.focus) stFocus(id); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } });
  inp.addEventListener('blur', () => end(true)); inp.addEventListener('click', e => e.stopPropagation()); inp.addEventListener('dblclick', e => e.stopPropagation());
}
function stColor(id) {
  ctxClose(); const s = secById(id); if (!s) return; const i = document.createElement('input'); i.type = 'color'; i.value = s.color || '#888888';
  i.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.append(i);
  i.addEventListener('input', () => { s.color = i.value; markDirty(); render(); }); i.addEventListener('change', () => i.remove()); i.addEventListener('blur', () => setTimeout(() => i.remove(), 500));
  i.click();
}
async function stDel(id) { ctxClose(); MG = 'sections'; await delM(id); render(); }
function stMerge(e, id) { MG = 'sections'; mgMergeMenu(e, id); }
function stMv(id, d) { ctxClose(); MG = 'sections'; moveM(id, d); render(); }
function stMenu(e, id) {   // clic derecho en una sección del árbol
  const s = secById(id); if (!s) return; ST.focus = id;
  const d = secDepth(id), sib = secKids(secParent(id)), k = sib.findIndex(x => x.id === id), up = sib[k - 1], kids = secKids(id).length;
  ctxShow(e, `<div class="ctxh">${esc(secPath(id))}</div>`
    + (d < SEC_MAX - 1 ? `<button data-onclick="stNew('${id}')">＋ Nueva subsección</button>` : '')
    + `<button data-onclick="stRename('${id}')">✏️ Cambiar el nombre <small>F2</small></button><button data-onclick="stColor('${id}')">🎨 Color…</button>`
    + `<hr><button data-onclick="stMv('${id}',-1)"${k > 0 ? '' : ' disabled'}>↑ Subir</button><button data-onclick="stMv('${id}',1)"${k < sib.length - 1 ? '' : ' disabled'}>↓ Bajar</button>`
    + `<button data-onclick="ctxClose();secMove('${id}','out')"${d ? '' : ' disabled'}>← Sacar un nivel</button>`
    + `<button data-onclick="ctxClose();secMove('${id}','in')"${up && secCanIn(id, up.id) ? '' : ' disabled'}>→ Meter dentro de ${up ? '«' + esc(up.name) + '»' : 'la de arriba'}</button>`
    + (db.sections.length > 1 ? `<button data-onclick="stMerge(event,'${id}')">⤵ Juntar con…</button>` : '')
    + `<hr><button data-onclick="ctxClose();svOpen('${id}')">📄 Ver sus notas</button>`
    + (kids ? `<button data-onclick="ctxClose();stFold('${id}')">${ST.fold.has(id) ? '▾ Desplegar' : '▸ Plegar'}</button>` : '')
    + `<button data-onclick="secHideMenu(event,'${id}')">⊘ Ocultar…</button>`
    + `<button data-onclick="ctxClose();openMg('sections')">✎ Descripción y más… <small>(Gestionar)</small></button>`
    + `<hr><button class="danger" data-onclick="stDel('${id}')">🗑 Eliminar <small>Supr</small></button>`);
}
function stMore(e) {   // el ⋯ del bloque de secciones: opciones del árbol y de la barra
  const f = sbMode() === 'folders', mv = document.documentElement.classList.contains('mv');
  ctxShow(e, '<div class="ctxh">Secciones</div>'
    + `<button data-onclick="ctxClose();stNew('')">＋ Nueva sección</button>`
    + `<button data-onclick="ctxClose();secSubSet(${!secSub()})">${tick(secSub())}Incluir los papers de las subsecciones</button>`
    + (secNested() && secView() === 'tree' ? '<button data-onclick="stFoldAll(1)">▸ Plegar todas</button><button data-onclick="stFoldAll(0)">▾ Desplegar todas</button>' : '')
    + `<hr><div class="ctxh">Cómo se ven</div><button data-onclick="ctxClose();secViewSet('tree')">${tick(secView() === 'tree')}En árbol</button><button data-onclick="ctxClose();secViewSet('chips')">${tick(secView() === 'chips')}En chips <small>(circulito y ↳)</small></button><hr>`
    + `<button data-onclick="ctxClose();openMg('sections')">✎ Gestionar secciones…</button>`
    + (mv ? '' : `<hr><div class="ctxh">Barra lateral</div><button data-onclick="ctxClose();sbModeSet('classic')">${tick(!f)}Clásica</button><button data-onclick="ctxClose();sbModeSet('folders')">${tick(f)}Carpetas <small>(las secciones arriba)</small></button>`
      + (f ? `<button data-onclick="ctxClose();sbTreePosSet('top')">${tick(!sbTreeDown())}Secciones arriba</button><button data-onclick="ctxClose();sbTreePosSet('bottom')">${tick(sbTreeDown())}Secciones abajo</button><button data-onclick="sbBotMenu(event)">⚙ Qué se ve debajo…</button>` : '')));
}
/* ---- ratón y teclado (un solo escuchador para todo el árbol) ---- */
{ const T = $('#side');
  T.addEventListener('click', e => { const r = e.target.closest?.('#secF .str'); if (!r || e.target.closest('input')) return;
    const k = stKey(r); if (e.target.closest('.stc') && r.dataset.sec && secKids(k).length) return stFold(k);
    stPick(k, (e.ctrlKey || e.metaKey) && !!r.dataset.sec); });
  T.addEventListener('dblclick', e => { const r = e.target.closest?.('#secF .str[data-sec]'); if (r && !e.target.closest('.stc')) { e.preventDefault(); stRename(r.dataset.sec); } });
  T.addEventListener('contextmenu', e => { const r = e.target.closest?.('#secF .str'); if (!r) return; if (r.dataset.sec) stMenu(e, r.dataset.sec); else stMore(e); });
  T.addEventListener('keydown', e => { const r = e.target.closest?.('#secF .str'); if (!r || e.target.closest('input') || e.altKey) return;
    const R = stRows(), i = R.indexOf(r), k = stKey(r), sec = r.dataset.sec, go = j => { const x = R[Math.max(0, Math.min(R.length - 1, j))]; if (x) stFocus(stKey(x)); };
    const K = {ArrowDown: () => go(i + 1), ArrowUp: () => go(i - 1), Home: () => go(0), End: () => go(R.length - 1),
      ArrowRight: () => { if (!sec || !secKids(sec).length) return; if (ST.fold.has(sec)) { stFold(sec, false); stFocus(sec); } else go(i + 1); },
      ArrowLeft: () => { if (sec && secKids(sec).length && !ST.fold.has(sec)) { stFold(sec, true); stFocus(sec); } else if (sec && secParent(sec)) stFocus(secParent(sec)); },
      Enter: () => stPick(k, (e.ctrlKey || e.metaKey) && !!sec), ' ': () => stPick(k, (e.ctrlKey || e.metaKey) && !!sec),
      F2: () => sec && stRename(sec), Delete: () => sec && stDel(sec), ContextMenu: () => { const b = r.getBoundingClientRect(); sec ? stMenu(new MouseEvent('contextmenu', {clientX: b.left + 30, clientY: b.bottom}), sec) : 0; }}[e.key];
    if (!K) return; e.preventDefault(); e.stopPropagation(); K(); if (e.key === 'Enter' || e.key === ' ') stFocus(k); });
  /* arrastrar una sección: arriba o abajo de otra (delante o detrás, a su nivel) o en medio (dentro) */
  let drag = '';
  const where = (e, r) => { const b = r.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; return !r.dataset.sec ? 'root' : y < .28 ? 'before' : y > .72 ? 'after' : 'in'; };
  const okTo = (id, r, w) => { const t = r.dataset.sec; if (!t) return r.dataset.st === '_all'; if (t === id) return false; const par = w === 'in' ? t : secParent(t); return secCanIn(id, par); };
  const clr = () => document.querySelectorAll('#secF .str.dbef, #secF .str.daft, #secF .str.din').forEach(x => x.classList.remove('dbef', 'daft', 'din'));
  T.addEventListener('dragstart', e => { const r = e.target.closest?.('#secF .str[data-sec]'); if (!r) return; drag = r.dataset.sec; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-sec', drag); r.classList.add('drg'); });
  T.addEventListener('dragend', () => { drag = ''; clr(); document.querySelector('#secF .str.drg')?.classList.remove('drg'); });
  T.addEventListener('dragover', e => { if (!drag) return; const r = e.target.closest?.('#secF .str'); clr(); if (!r) return; const w = where(e, r); if (!okTo(drag, r, w)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move'; r.classList.add(w === 'before' ? 'dbef' : w === 'after' ? 'daft' : 'din'); });
  T.addEventListener('drop', e => { if (!drag) return; const r = e.target.closest?.('#secF .str'), id = drag; drag = ''; clr(); if (!r) return; const w = where(e, r); if (!okTo(id, r, w)) return; e.preventDefault();
    const t = r.dataset.sec; let ok;
    if (w === 'root') ok = secSetParent(id, '');
    else if (w === 'in') { ok = secSetParent(id, t); if (ok) { ST.fold.delete(t); stFoldSave(); } }
    else { const par = secParent(t), sib = secKids(par).filter(x => x.id !== id), j = sib.findIndex(x => x.id === t); ok = secSetParent(id, par, w === 'before' ? t : sib[j + 1]?.id); }
    if (ok) { markDirty(); ST.focus = id; render(); toast(`«${secById(id).name}» ${w === 'in' ? `ahora está dentro de «${secById(t).name}»` : w === 'root' ? 'ahora está en el primer nivel' : 'se ha movido'}.`, [{t: 'Deshacer', fn: undo}], 4000); }
  });
}
/* ===== Modo Carpetas de la barra lateral ===== */
const SB_BOT = [['sort', 'Ordenar'], ['tag', 'Etiquetas'], ['read', 'Lectura'], ['rat', 'Valoración y años'], ['fav', 'Vistas'], ['rec', 'Recientes'], ['rev', 'Repaso de subrayados'], ['rl', 'Estadísticas de lectura']];
const SB_BOT_DEF = {sort: true, tag: true, read: true, rat: true, fav: true, rec: false, rev: false, rl: false};
/* v0.40.92: «Repaso de subrayados» y «Estadísticas de lectura» son la misma casilla aquí y en Configuración (showRev, showStats) */
const SB_CFG = {rev: 'showRev', rl: 'showStats'};
const sbBotOn = k => { if (SB_CFG[k]) return !!db.settings[SB_CFG[k]]; const o = db.settings.sbBot; return o && typeof o[k] === 'boolean' ? o[k] : SB_BOT_DEF[k]; };
const sbMode = () => db.settings.sbMode === 'folders' && !document.documentElement.classList.contains('mv') ? 'folders' : 'classic';
function secViewSet(v) { db.settings.secView = v === 'chips' ? 'chips' : 'tree'; markDirty(); render(); if ($('#cfg')?.open) drawCfg(); }   // v40.60: secciones de la barra en árbol o en chips
function sbModeSet(m) { db.settings.sbMode = m === 'folders' ? 'folders' : 'classic'; markDirty(); sbModeApply(); if ($('#cfg')?.open) drawCfg(); }
function sbBotSet(k, on) { if (SB_CFG[k]) { if (k === 'rl') rlCfgShow(!!on); else setCfg(SB_CFG[k], !!on); revDraw0(); rlDraw0(); sbModeApply(); if ($('#cfg')?.open) drawCfg(); return; }
  db.settings.sbBot = {...SB_BOT_DEF, ...(db.settings.sbBot || {}), [k]: !!on}; markDirty(); sbModeApply(); }
function sbBotMenu(e) {   // v0.40.92: siempre pegado al botón ⋯ de la barra (al marcar una opción ya no salta a donde se hizo clic)
  const b = $('#sbTabs .sbm'); if (b?.offsetParent) { const r = b.getBoundingClientRect(), sr = $('#side').getBoundingClientRect(); const e0 = e; e = {preventDefault: () => e0?.preventDefault?.(), stopPropagation: () => e0?.stopPropagation?.(), clientX: sr.right + 6, clientY: r.top}; }   // a la derecha de la barra, a la altura de ⋯
  ctxShow(e, `<div class="ctxh">${sbTreeDown() ? 'Encima de las secciones' : 'Debajo de las secciones'}</div>` + SB_BOT.map(([k, t]) => `<button data-onclick="sbBotSet('${k}',${!sbBotOn(k)});sbBotMenu(event)">${tick(sbBotOn(k))}${t}</button>`).join('')
    + `<hr><div class="ctxh">Las secciones</div><button data-onclick="ctxClose();sbTreePosSet('top')">${tick(!sbTreeDown())}Arriba</button><button data-onclick="ctxClose();sbTreePosSet('bottom')">${tick(sbTreeDown())}Abajo</button>`);
}
const SB_MOVE = ['#sg-sel', '#sg-sort', '#sg-filt', '#sbMain > hr.sbsep', '#sg-fav', '#sg-rec', '#sg-rev', '#sg-rl'];
/* v40.61: lo de abajo, en pestañas (Filtros · Orden · Vistas · Recientes): solo se ve una cada vez, sin un desplazamiento largo */
const SB_TABS = [['filt', '🎚️', 'Filtros', () => ['tag', 'read', 'rat'].some(sbBotOn)], ['sort', '⇅', 'Orden', () => sbBotOn('sort')], ['fav', '⭐', 'Vistas', () => sbBotOn('fav')], ['rec', '🕘', 'Recientes', () => sbBotOn('rec')]];
const sbTreeDown = () => db.settings.sbTreePos === 'bottom';
function sbTreePosSet(v) { db.settings.sbTreePos = v === 'bottom' ? 'bottom' : 'top'; markDirty(); sbModeApply(); if ($('#cfg')?.open) drawCfg(); }
function sbSwSet(on) { db.settings.sbSwHide = !on; markDirty(); sbTabsDraw(); }   // v40.62: el botón ⤓/⤒ de la barra, a la vista o no
function sbTreeFlip() { sbTreePosSet(sbTreeDown() ? 'top' : 'bottom'); }
function sbTab(k) { const a = $('#side'); if (a?.classList.contains('min')) { a.classList.remove('min'); uiSoon(); }   // v40.62: con la barra plegada, un icono la despliega en esa pestaña
  try { localStorage.setItem('gp-sbtab', k); } catch (e) {} sbTabsDraw(); sbBotFit(); const b = $(`#sbTabs [data-t="${k}"]`); if (b && document.activeElement?.closest?.('#sbTabs')) b.focus(); }
function sbTabKey(e) { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; const B = [...document.querySelectorAll('#sbTabs .sbt:not([hidden])')], i = B.indexOf(e.target.closest('.sbt')); if (i < 0) return; e.preventDefault();
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? B.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + B.length) % B.length; sbTab(B[j].dataset.t); }
function sbTabsDraw() {
  const a = $('#side'), bar = $('#sbTabs'); if (!a || !bar) return;
  if (!a.classList.contains('fmode')) { bar.hidden = true; return; } bar.hidden = false;
  const on = SB_TABS.filter(t => t[3]()).map(t => t[0]); let cur = ''; try { cur = localStorage.getItem('gp-sbtab') || ''; } catch (e) {}
  if (!on.includes(cur)) cur = on[0] || '';
  for (const [k] of SB_TABS) { a.classList.toggle('ft-' + k, k === cur); const b = bar.querySelector(`[data-t="${k}"]`); if (b) { b.hidden = !on.includes(k); b.classList.toggle('on', k === cur); b.setAttribute('aria-selected', String(k === cur)); b.tabIndex = k === cur ? 0 : -1; } }
  const dot = bar.querySelector('[data-t="filt"] .dot'); if (dot) dot.hidden = $('#d-filt')?.hidden ?? true;
  const so = bar.querySelector('[data-t="sort"]'); if (so) so.title = 'Orden: ' + ($('#sortSum')?.textContent || '');
  const rec = $('#recE'); if (rec) rec.hidden = !!$('#recL')?.children.length;
  for (const k of ['rev', 'rl']) { const x = bar.querySelector(`.sbx[data-x="${k}"]`); if (x) { x.hidden = !sbBotOn(k) || !!$('#sg-' + k)?.hidden; const n = $(k === 'rev' ? '#revN' : '#rlN'); x.querySelector('small').textContent = n?.textContent || ''; } }
  const sw = bar.querySelector('.sbsw'); if (sw) { sw.hidden = !!db.settings.sbSwHide; const d = sbTreeDown(); sw.textContent = d ? '⤒' : '⤓'; sw.title = d ? 'Poner las secciones arriba' : 'Poner las secciones abajo'; sw.setAttribute('aria-label', sw.title); }
}
function sbTabsMake() {   // la fila de pestañas, una vez
  if ($('#sbTabs')) return; const bot = $('#sbBot'); if (!bot) return;
  const d = document.createElement('div'); d.id = 'sbTabs'; d.hidden = true;
  d.innerHTML = '<div class="sbtl" role="tablist" aria-label="Debajo de las secciones">' + SB_TABS.map(([k, ic, t]) => `<button class="sbt" role="tab" data-t="${k}" data-onclick="sbTab('${k}')" data-onkeydown="sbTabKey(event)" title="${t}"><span class="ic">${ic}</span><span class="sbtn">${t}</span>${k === 'filt' ? '<span class="dot" hidden></span>' : ''}</button>`).join('') + '</div>'
    + '<button class="sbx" data-x="rev" data-onclick="revOpen()" title="Repaso de subrayados" hidden>🧠<small></small></button><button class="sbx" data-x="rl" data-onclick="rlOpen()" title="Estadísticas de lectura" hidden>📊<small></small></button>'
    + '<button class="sbx sbsw" data-onclick="sbTreeFlip()"></button><button class="sbx sbm" data-onclick="sbBotMenu(event)" title="Qué se ve debajo de las secciones" aria-label="Qué se ve debajo de las secciones">⋯</button>';
  bot.prepend(d);
  $('#recL')?.insertAdjacentHTML('afterend', '<p class="empty" id="recE" hidden>Aún no has abierto ningún paper.</p>');
}
function sbModeApply() {
  const a = $('#side'), tree = $('#sg-tree'), bot = $('#sbBot'), fs = $('#fs-sec'), home = $('#sg-filt .sb'); if (!a || !tree || !bot || !fs || !home) return;
  const f = sbMode() === 'folders';
  if (f) { if (fs.parentElement !== tree) tree.append(fs); for (const s of SB_MOVE) { const el = document.querySelector(s) || bot.querySelector(s.replace('#sbMain > ', '')); if (el && el.parentElement !== bot) bot.append(el); } }
  else { if (fs.parentElement !== home) home.prepend(fs); let at = bot; for (const s of SB_MOVE) { const el = bot.querySelector(s.replace('#sbMain > ', '')); if (el) { at.after(el); at = el; } } }
  sbTabsMake(); a.classList.toggle('fmode', f); a.classList.toggle('fdown', f && sbTreeDown()); tree.hidden = !f; $('#stSplit').hidden = !f; bot.hidden = !f;
  for (const [k] of SB_BOT) a.classList.toggle('fbh-' + k, f && !sbBotOn(k));
  const r = +localStorage.getItem('gp-sth'); a.style.setProperty('--sth', r >= SB_R0 && r <= SB_R1 ? String(r) : '.6');
  sbTabsDraw(); if (typeof sbFootFit === 'function') sbFootFit(); sbBotFit();
}
/* v0.40.92: el separador va a la par del ratón y llega casi de arriba abajo: --sth es la parte de las secciones en el alto que comparten con lo de
   abajo (antes era una parte de toda la barra, con el menú y el buscador: pasada la mitad ya no se movía). */
const SB_R0 = .06, SB_R1 = .94;
function stSplitDown(e) {   // el separador entre las secciones y lo de abajo: arrastrar reparte el alto; doble clic: 60/40
  if (e.button !== 0) return; e.preventDefault(); const a = $('#side'), sp = $('#stSplit'), t = $('#sg-tree').getBoundingClientRect(), b = $('#sbBot').getBoundingClientRect(); sp.classList.add('on');
  const dn = a.classList.contains('fdown'), top = Math.min(t.top, b.top), bot = Math.max(t.bottom, b.bottom), h = bot - top - sp.offsetHeight, off = dn ? bot - e.clientY - t.height : e.clientY - top - t.height;   // off: dónde se cogió la raya
  const set = r => a.style.setProperty('--sth', Math.max(SB_R0, Math.min(SB_R1, r)).toFixed(3)), at = () => $('#sg-tree').getBoundingClientRect().height;
  const mv = ev => { const want = (dn ? bot - ev.clientY : ev.clientY - top) - off; set(want / h); set(+a.style.getPropertyValue('--sth') + (want - at()) / h); };   // y se corrige lo que falte (márgenes de dentro)
  const up = () => { sp.classList.remove('on'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); try { localStorage.setItem('gp-sth', a.style.getPropertyValue('--sth')); } catch (er) {} };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
/* v0.40.92: si a lo de abajo (Filtros, Orden, Vistas…) le queda poco alto, primero se compacta (c1: más apretado; c2: chips más pequeños y sin
   el número; c3: las etiquetas y la lectura en una fila que se desliza de lado) y solo si aun así no cabe sale la barra de desplazamiento */
let SBB_RO = null, SBB_MO = null, SBB_T = 0;
function sbBotFit() {
  const b = $('#sbBot'); if (!b) return;
  if (!SBB_RO && window.ResizeObserver) { SBB_RO = new ResizeObserver(() => sbBotFit()); SBB_RO.observe(b); SBB_MO = new MutationObserver(() => { cancelAnimationFrame(SBB_T); SBB_T = requestAnimationFrame(sbBotFit); }); SBB_MO.observe(b, {childList: true, subtree: true}); }
  b.classList.remove('c1', 'c2', 'c3'); if (b.hidden || !$('#side')?.classList.contains('fmode') || !b.clientHeight) return;
  const over = () => b.scrollHeight > b.clientHeight + 1;
  for (const c of ['c1', 'c2', 'c3']) { if (!over()) break; b.classList.add(c); }
}
function stSplitReset() { try { localStorage.removeItem('gp-sth'); } catch (e) {} $('#side').style.setProperty('--sth', '.6'); }
function stSplitKey(e) { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); const a = $('#side'), r = Math.max(SB_R0, Math.min(SB_R1, (+a.style.getPropertyValue('--sth') || .6) + ((e.key === 'ArrowUp') !== a.classList.contains('fdown') ? -.05 : .05))); a.style.setProperty('--sth', r.toFixed(3)); try { localStorage.setItem('gp-sth', r.toFixed(3)); } catch (er) {} }

'use strict';
/* ===== Panel derecho (ordenador): la ficha del paper elegido y, en el mismo sitio, el visor de PDF =====
   · Se abre y se cierra con «▥ Ficha» (fila de «Nuevo paper»). Con el panel abierto, un clic en una tarjeta o una fila (fuera de sus botones y enlaces)
     la elige, como ↑/↓ con el teclado (KCUR, js/lista.js): el panel sigue al paper elegido.
   · La ficha: la vista previa de la primera página del PDF (arriba, abajo o sin ella: Configuración → Apariencia → Qué se ve, o ⋯ del panel; con 📌 se queda fija al desplazar el resto),
     la información del paper (tipo, autores, revista, DOI…; un clic en un dato lo edita ahí mismo), su cita, lectura, valoración, secciones y etiquetas, el resumen o las notas generales, los adjuntos y los papers relacionados.
   · «📄 Ver aquí» (o un clic en la vista previa) abre el visor de PDF de siempre dentro del panel, con todas sus herramientas, sin tapar la lista
     (VW.dock, js/visor.js). «← Ficha» vuelve a la ficha; «⤢» lo pasa a toda la pantalla y «⇥», desde la pantalla completa, de vuelta al panel.
   · El ancho se cambia arrastrando el borde izquierdo (doble clic: el de siempre). Abierto o cerrado, el ancho y los bloques plegados se recuerdan
     con el estado de la interfaz (app.js → uiState). En el móvil no hay panel. */
const RP = {on: false, w: 0, id: '', sig: '', gen: 0, fold: new Set(), tab: 'info', back: 'info', allN: '', pin: false};
const RP_W0 = 380;   // ancho de serie
const RP_PV = new Map();   // <clave>|<nombre> → vista previa grande (JPEG) de la primera página; solo en esta sesión
let RP_Q = Promise.resolve();   // se pintan de una en una
const rpCan = () => !document.documentElement.classList.contains('mv') && !(typeof VW_TAB !== 'undefined' && VW_TAB);
const rpPrevPos = () => ['top', 'bottom', 'off'].includes(db.settings.rpPrev) ? db.settings.rpPrev : 'top';
const rpVwOn = () => typeof VW !== 'undefined' && VW.open && VW.dock;
const rpNtOn = () => $('#dlg').open && $('#dlg').classList.contains('rpdock');   // el editor del paper (todas sus pestañas o solo las notas), en el panel
const rpSvOn = () => typeof SV !== 'undefined' && !!SV.dock;   // todas las notas (js/notas.js), en el panel
/* v40.61: pestañas del panel: 📋 Ficha · ✎ el editor del paper · 📄 el PDF · 📝 todas las notas. Lo que está abierto sigue abierto al cambiar de pestaña
   (p. ej. el PDF en una y los datos del paper en otra). Solo sale la fila de pestañas cuando hay más de una. */
const rpTabsOn = () => ['info', ...rpNtOn() ? ['ed'] : [], ...rpVwOn() ? ['vw'] : [], ...rpSvOn() ? ['sv'] : []];
const rpAct = () => rpTabsOn().includes(RP.tab) ? RP.tab : 'info';
function rpTab(k) {
  if (!rpTabsOn().includes(k)) k = 'info'; const was = rpAct(); RP.tab = k; if (k !== was && was !== 'info' || k === 'info') RP.back = was === k ? RP.back : was;
  rpShow(); if (k === 'info') rpDraw(true); if (k === 'vw') requestAnimationFrame(() => { vwPaneFit(); if (VW.fit) vwFitW(true); });
  if (k === 'ed') setTimeout(() => $('#dlg .ned, #dlg input')?.focus({preventScroll: true}), 0);
}
function rpGo(k) { const was = rpAct(); if (was !== k) RP.back = was; RP.tab = k; }   // al abrir algo en el panel: su pestaña pasa a ser la de delante
function rpBack() { RP.tab = rpTabsOn().includes(RP.back) && RP.back !== RP.tab ? RP.back : 'info'; RP.back = 'info'; }   // al cerrarlo: la que estaba antes
const rpTabLbl = t => `<span class="rptn">${esc(t)}</span>`;   // v40.62: solo el nombre (los iconos se veían distintos en cada sistema)
function rpTabsDraw() {
  const bar = $('#rpTabs'); if (!bar) return; const L = rpTabsOn(), a = rpAct(); bar.hidden = L.length < 2 || !RP.on; if (bar.hidden) { bar.innerHTML = ''; return; }
  const vp = VW.src?.kind === 'paper' ? db.papers.find(p => p.id === VW.src.id) : null;
  const T = {info: ['', 'Ficha', 'La ficha del paper elegido'], ed: ['', 'Editar', 'El editor del paper: ' + (D?.alias || D?.title || '')], vw: ['', 'PDF', 'El PDF: ' + (vp ? vp.alias || vp.title : vwTitle?.() || '')], sv: ['', 'Notas', 'Todas las notas']};
  const X = {ed: ['rpTabX(\'ed\')', 'Guardar y cerrar el editor'], vw: ['rpTabX(\'vw\')', 'Cerrar el PDF'], sv: ['rpTabX(\'sv\')', 'Cerrar las notas']};
  bar.innerHTML = `<div class="rptl" role="tablist" aria-label="Pestañas del panel">${L.map(k => `<span class="rptab${k === a ? ' on' : ''}"><button role="tab" aria-selected="${k === a}" data-onclick="rpTab('${k}')" title="${esc(T[k][2])}">${rpTabLbl(T[k][1])}</button>${X[k] ? `<button class="rptx" data-onclick="${X[k][0]}" title="${X[k][1]}" aria-label="${X[k][1]}">✕</button>` : ''}</span>`).join('')}</div>`
    + (a === 'vw' ? `<span class="rptb"><button class="sm" data-onclick="rpVwDock(false)" title="Abrir el visor completo, a toda la pantalla (en la misma página)">⤢<span class="bl"> Completo</span></button>${VW.src && !VW_TAB ? `<button class="sm" data-onclick="rpVwTab()" title="Abrir el PDF en una pestaña nueva del navegador (en la misma página)">↗<span class="bl"> Pestaña</span></button>` : ''}</span>` : '');
}
function rpTabX(k) {   // ✕ de una pestaña
  if (k === 'ed') { if (rpNtOn()) commit(); return; }   // se guarda (si falta el título, avisa y sigue abierto)
  if (k === 'vw') { if (rpVwOn()) vwClose(); return; }
  if (k === 'sv') rpSvEnd();
}
async function rpVwTab() {   // el PDF del panel, a una pestaña nueva del navegador, en la misma página
  if (!rpVwOn() || !VW.src || !VW.file) return; const src = VW.src, file = VW.file, pg = +$('#vwPg')?.value || 0;
  await vwClose(); VW.pgNext = pg; vwTabOpen(src, file);
}
function rpAllNotes(sec) {   // «📝 Abrir todas las notas» de la ficha vacía: la vista de notas, en el panel
  if (!rpCan()) return svOpen(sec || '');
  if (!RP.on) rpToggle(true); if (!rpSvOn()) SV.fo = false; SV.sec = sec || ''; SV.dock = true; rpGo('sv'); svDraw(); rpShow();
}
function rpSvEnd() { if (!SV.dock) return; SV.dock = false; $('#rpSv').innerHTML = ''; rpBack(); rpShow(); rpDraw(true); }
function svPop() { const sec = SV.sec; rpSvEnd(); svOpen(sec); }   // ⤢ de las notas del panel: a la ventana grande
function rpToggle(on) {
  on = on == null ? !RP.on : !!on; if (on && !rpCan()) return;
  if (!on && rpNtOn()) { commit(); if (rpNtOn()) return; rpNtEnd(); }   // al cerrar el panel, las notas se guardan (si falta el título, avisa y sigue abierto)
  if (!on && rpVwOn()) vwClose();   // al cerrar el panel se cierra también el PDF que había en él
  if (!on && rpSvOn()) { SV.dock = false; $('#rpSv').innerHTML = ''; }
  RP.on = on; rpShow(); if (on) { if (!RP.id && KCUR) RP.id = KCUR; rpDraw(true); kMark(); } uiSoon();
}
function rpShow() {
  const a = $('#rp'), b = $('#tbRp'); if (!a) return; const on = RP.on && rpCan();
  const t = rpAct(); a.hidden = !on; a.classList.toggle('vw', on && t === 'vw'); a.classList.toggle('nt', on && t === 'ed'); a.classList.toggle('sv', on && t === 'sv'); document.body.classList.toggle('rpon', on);
  rpTabsDraw();
  if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  const sd = $('#side');   // v0.43: en pantallas estrechas (tableta), la barra lateral se pliega en iconos mientras el panel está abierto: si no, la lista quedaba en 214 px
  if (on && !RP.was && innerWidth < 1000 && !sd.classList.contains('min')) { sd.classList.add('min'); RP.sbm = true; sbFootFit(); }
  else if (!on && RP.sbm) { sd.classList.remove('min'); RP.sbm = false; sbFootFit(); }
  RP.was = on;
  rpWidth(RP.w, true); sbFit();
}
const rpMax = () => Math.max(300, Math.min(1400, innerWidth - ($('#side')?.getBoundingClientRect().width || 0) - 460));   // siempre quedan unos 400 px para la lista
function rpWidth(w, quiet) {
  const a = $('#rp'); if (!a) return; RP.w = w ? Math.round(w) : 0;
  a.style.setProperty('--rpw', Math.max(260, Math.min(rpMax(), RP.w || RP_W0)) + 'px');
  if (!quiet) uiSoon();
}
function rpWidthReset() { rpWidth(0); }
function rpGripDown(e) {   // arrastrar el borde izquierdo cambia el ancho
  if (e.button !== 0) return; e.preventDefault();
  const a = $('#rp'), x0 = e.clientX, w0 = a.getBoundingClientRect().width; a.classList.add('rs'); document.body.classList.add('rprs');
  const mv = ev => rpWidth(w0 - (ev.clientX - x0), true), up = () => { a.classList.remove('rs'); document.body.classList.remove('rprs'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); uiSoon(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function rpGripKey(e) {   // ← → con el foco en el borde
  const d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0; if (!d) return;
  e.preventDefault(); rpWidth($('#rp').getBoundingClientRect().width + d);
}
addEventListener('resize', () => { if (rpVwOn() && !rpCan()) rpVwDock(false); if (RP.on) { rpWidth(RP.w, true); rpShow(); } });   // la ventana pasa a ser de móvil: el PDF, a toda la pantalla
/* El paper elegido: el del cursor de la lista (KCUR). kMark (js/lista.js) avisa aquí cada vez que cambia o se repinta la lista */
function rpFollow() {
  if (!RP.on || !rpCan()) return;
  if (KCUR && KCUR !== RP.id && db.papers.some(p => p.id === KCUR)) { RP.id = KCUR; uiSoon();
    if (rpAct() === 'ed' && rpNtOn() && D?.id !== KCUR) rpNotes(KCUR, tab); }   // v40.61: con el editor delante, pasa al paper elegido (guardando el que había)
  rpDraw();
}
document.addEventListener('click', e => {   // un clic en una tarjeta o fila (no en sus botones, casillas, enlaces o etiquetas) la elige
  if (!RP.on || !rpCan() || e.button || viewOf() === 'list') return;   // v0.67.3: en la vista Lista la elige js/vista-lista.js; si lo hacían los dos, el segundo la soltaba
  const el = e.target.closest?.('#list .card[data-id], #list tr.rw[data-id]'); if (!el) return;
  if (e.target.closest('button,a,input,label,select,textarea,summary,.chip,[contenteditable],[data-onclick],[data-oncontextmenu],.ntx')) return;
  if (String(getSelection?.() || '').trim()) return;   // estaba seleccionando texto
  if (el.dataset.id === RP.id && e.detail === 1 && rpAct() === 'info') return rpClear();   // v0.40.82: otro clic en la elegida la suelta (no el segundo de un doble clic)
  KCUR = el.dataset.id; kMark();
});
function rpAllN(id) { RP.allN = RP.allN === id ? '' : id; rpDraw(true); }
function rpClear() { RP.id = ''; KCUR = ''; kMark(); rpDraw(true); uiSoon(); }   // ← de la ficha, Esc en la lista u otro clic en la tarjeta elegida: vuelve el resumen de la biblioteca
/* ---- La ficha ---- */
const rpLbl = (p, k) => { const raw = (CTYPES.has(p.type) ? CTYPES.get(p.type).labels?.[k] : null) || FLBL[k]?.[baseT(p.type)] || FNAME[k] || k;
  return lblSplit(raw).l.replace(/\s\*$/, ''); };
const rpType = p => CTYPES.has(p.type) ? CTYPES.get(p.type).name : TYPES[p.type] || p.type || '';
const rpDate = s => { const d = s ? new Date(s) : null; return d && !isNaN(d) ? d.toLocaleString(uiLoc(), {dateStyle: 'short', timeStyle: 'short'}) : ''; };
const RP_F = ['origYear', 'subtype', 'authorRole', 'userHandle', 'abbr', 'volume', 'issue', 'pages', 'articleNum', 'about', 'edition', 'publisher', 'place', 'institution', 'thesisType', 'advisor', 'series', 'seriesNumber', 'docNumber', 'conferenceName', 'conferencePlace', 'conferenceDates', 'dateEnd', 'isbn', 'issn', 'ecli'];
function rpRows(p) {   // [etiqueta, html, campo] de lo que tiene datos, en el orden de la ficha; con campo, se edita ahí mismo (rpEd)
  const R = [], add = (l, h, k) => { if (h) R.push([l, h, k]); }, tx = v => v == null || v === '' ? '' : `<span translate="no">${esc(String(v))}</span>`;
  const ls = v => v?.length ? `<span translate="no">${(Array.isArray(v) ? v : [v]).map(a => esc(a)).join('<br>')}</span>` : '';
  add('Tipo', esc(rpType(p)), 'type');
  add('Título', tx(p.title), 'title'); add('Título personalizado', tx(p.alias), 'alias');
  add(p.authors.length > 1 ? 'Autores' : 'Autor', ls(p.authors), 'authors');
  add('Editores', ls(p.editors), 'editors'); add('Traductores', ls(p.translators), 'translators');
  add('Año', tx(p.year), 'year'); if (p.status) add('Estado', esc(STATUS[p.status] || ''), 'status'); if (p.pubDate) add(rpLbl(p, 'pubDate'), tx(p.pubDate), 'pubDate');
  add(rpLbl(p, 'venue'), tx(p.venue), 'venue');
  for (const k of RP_F) add(rpLbl(p, k), tx(p[k]), k);
  if (p.doi) add('DOI', `<a href="https://doi.org/${esc(encodeURI(p.doi))}" target="_blank" rel="noopener noreferrer" translate="no">${esc(p.doi)}</a>`, 'doi');
  add('URL', /^https?:/i.test(p.url || '') ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(p.url)}</a>` : tx(p.url), 'url');   // sin «http» no es un enlace, pero se ve y se edita
  add('Consultado', tx(p.accessed), 'accessed');
  if (p.key) add('Clave de cita', tx(p.key), 'key');
  add('Añadido', esc(rpDate(p.created))); add('Modificado', esc(rpDate(p.modified)));
  return R;
}
/* v0.47: editar un dato en la propia ficha. Un clic en el dato (o en su ✎) lo cambia por un cuadro; Intro o salir del cuadro guarda y Esc cancela.
   Guarda en el mismo paper que el editor y con sus mismas comprobaciones (paperFix, js/relaciones.js); si el editor está abierto con ese paper, su borrador recibe el cambio (dSync). */
RP.ed = null;    // el dato que se edita: {id, k, v0: lo que ponía al abrirlo}
RP.job = null;   // lo escrito, a la espera de que acabe el clic que sacó el foco del cuadro (guardar repinta la lista y ese clic se perdería)
RP.secs = '';    // el paper cuyas secciones se están eligiendo
RP.tags = '';    // … y el que tiene abiertas las etiquetas (RP.tq: lo que se busca entre ellas)
RP.tq = '';
RP.oa = null;    // «Buscar PDF en abierto»: {id, busy} mientras busca y {id, url, title, byDoi} con lo que encontró
RP.pd = false;   // hay un botón del ratón (o un dedo) apretado
const RP_LS = new Set(['authors', 'editors', 'translators']), RP_DT = new Set(['pubDate', 'accessed', 'dateEnd']);
const RP_LB = {type: 'Tipo', title: 'Título', alias: 'Título personalizado', authors: 'Autores', editors: 'Editores', translators: 'Traductores', year: 'Año', status: 'Estado', doi: 'DOI', url: 'URL', accessed: 'Consultado', key: 'Clave de cita'};
const rpEdI = () => $('#rpEdI') || $('#ed_rpgen'), rpEdV = i => i.isContentEditable ? serEd(i) : i.value;   // el cuadro abierto (un campo o, en las notas generales, el editor con formato) y lo que hay escrito
const rpELbl = (p, k) => RP_LB[k] || rpLbl(p, k);
const rpHas = (p, k) => Array.isArray(p[k]) ? p[k].length > 0 : p[k] != null && p[k] !== '';
const rpAddL = p => ['authors', 'year', 'alias', 'editors', 'translators', 'status', 'pubDate', 'venue', ...RP_F, 'doi', 'url', 'accessed', 'key'].filter(k => !rpHas(p, k) && (['authors', 'year', 'alias', 'key', ...ALWAYS_F].includes(k) || shows(k, p.type)));   // lo que le falta, según su tipo
const rpDl = p => `<dl class="rpdl">${rpRows(p).map(([l, h, k]) => `<dt>${esc(l)}</dt>` + (k ? `<dd class="rpe1" data-rpk="${k}" data-onclick="rpEdClick(event,'${k}')">${h}<button class="rpeb" title="Cambiar este dato" aria-label="${esc(tr('Cambiar') + ': ' + tr(l))}" data-onclick="rpEd('${k}')">✎</button></dd>` : `<dd>${h}</dd>`)).join('')}</dl>`
  + (rpAddL(p).length ? `<button class="sm" data-rpk="+" data-onclick="rpAddMenu(event)" title="Rellenar un dato que este paper no tiene">+ Añadir un dato</button>` : '');
function rpAddMenu(e) {
  rpEdFlush(); const p = db.papers.find(x => x.id === RP.id); if (!p) return;
  ctxShow(e, `<div class="ctxh">Añadir un dato</div>${rpAddL(p).map(k => `<button data-onclick="ctxClose();rpEd('${k}')">${esc(rpELbl(p, k))}</button>`).join('')}`);
}
function rpEdClick(e, k) {   // clic en el dato: ni en su enlace ni al seleccionar texto para copiarlo
  if (RP.ed?.k === k || e.target.closest('a,button') || String(getSelection?.() || '').trim()) return; rpEd(k);
}
function rpEdHTML(p, k) {
  if (k === 'general') return edBox('rpgen', p.general) + `<div class="rpgb"><button class="sm pri" data-onclick="rpEdOk()" title="Guardar (Esc o Ctrl+Intro)">Guardar</button><button class="sm" data-onclick="rpEdOff(true)" title="Cerrar sin guardar">Cancelar</button></div>`;
  const v = p[k], lb = `id="rpEdI" aria-label="${esc(tr(rpELbl(p, k)))}"`, opt = (x, t) => `<option value="${esc(x)}" ${String(v ?? '') === x ? 'selected' : ''}>${esc(t)}</option>`;
  const sel = o => `<select ${lb} data-onchange="rpEdOk()">${o}</select>`;
  if (k === 'type') return sel(Object.entries(TYPES).filter(([x]) => !CTYPES.has(x)).map(([x, t]) => opt(x, t)).join('') + (CTYPES.size ? `<optgroup label="Tipos propios">${[...CTYPES].map(([x, t]) => opt(x, t.name)).join('')}</optgroup>` : ''));
  if (k === 'status') return sel(Object.entries(STATUS).map(([x, t]) => opt(x, t)).join(''));
  if (k === 'thesisType') return sel(opt('', '(sin especificar)') + [...new Set([...THESIS, ...v ? [v] : []])].map(x => opt(x, x)).join(''));
  return (RP_LS.has(k) ? `<textarea ${lb} rows="${Math.min(8, Math.max(2, (v?.length || 0) + 1))}" placeholder="Uno por línea: Apellidos, Nombre">${esc((v || []).join('\n'))}</textarea>`
    : `<input ${lb} type="${k === 'year' ? 'number' : RP_DT.has(k) ? 'date' : 'text'}" value="${esc(v ?? '')}" ${k === 'url' ? 'placeholder="https://…"' : k === 'doi' ? 'placeholder="p. ej. 10.1038/nature14539"' : ''} autocomplete="off">`)
    + `<span class="rpeo"><button class="sm" data-onclick="rpEdOk()" title="${RP_LS.has(k) ? 'Guardar (Ctrl+Intro)' : 'Guardar (Intro)'}" aria-label="Guardar">✓</button><button class="sm" data-onclick="rpEdOff(true)" title="Cancelar (Esc)" aria-label="Cancelar">✕</button></span>`;
}
function rpEd(k) {   // abre el cuadro de un dato
  rpEdFlush(); if (RP.ed) { if (RP.ed.k !== k) rpEdOk(); if (RP.ed) return rpEdI()?.focus(); }   // el que estaba abierto se guarda antes; si no vale, sigue abierto
  const p = db.papers.find(x => x.id === RP.id); if (!p) return;
  if (k === 'general' && $('#dlg').open && D !== p && D?.id === p.id && (D.general || '') !== (p.general || '')) {   // el editor tiene otra versión sin guardar: se sigue en ella
    toast('El editor abierto tiene cambios sin guardar en estas notas: sigue ahí.', [], 5000); return rpNtOn() ? rpNotes(p.id, 'notes') : undefined; }
  let dd = $(`#rpIn dd[data-rpk="${k}"], #rpIn div[data-rpk="${k}"]`);
  if (!dd) { const dl = $('#rpIn .rpdl'); if (!dl) return; dl.insertAdjacentHTML('beforeend', `<dt>${esc(rpELbl(p, k))}</dt><dd class="rpe1" data-rpk="${k}"></dd>`); dd = dl.lastElementChild; }
  dd.classList.add('rped'); dd.innerHTML = rpEdHTML(p, k); const i = rpEdI();
  RP.ed = {id: p.id, k, v0: rpEdV(i)}; i.focus(); if (i.tagName === 'INPUT') i.select(); dd.scrollIntoView({block: 'nearest'});
}
function rpEdOff(back, k = RP.ed?.k) {   // cierra el cuadro y vuelve a pintar la ficha; back: el foco, al ✎ del dato
  RP.ed = RP.job = null; rpDraw(true); if (back && k) $(`#rpIn [data-rpk="${k}"] .rpeb, #rpIn button[data-rpk="${k}"]`)?.focus({preventScroll: true});
}
function rpEdFlush() { const j = RP.job; RP.job = null; if (j) rpEdSave(j); }
function rpEdOk() { const i = rpEdI(); RP.job = null; if (RP.ed && i) rpEdSave({...RP.ed, v: rpEdV(i)}, RP.ed.k); }
function rpEdSave(j, focusK) {   // j: {id, k, v0, v}
  const {id, k} = j, here = RP.ed && RP.ed.id === id && RP.ed.k === k, end = () => { if (here) rpEdOff(!!focusK, focusK); else rpDraw(true); };
  const i = db.papers.findIndex(x => x.id === id); if (i < 0 || j.v === j.v0) return end();
  const old = db.papers[i], p = structuredClone(old), ks = [k];
  if (k === 'type') { typeMove(baseT(p.type), baseT(j.v), p); p.type = j.v; ks.push('venue', 'publisher'); }
  else p[k] = RP_LS.has(k) ? lines(j.v) : k === 'general' ? j.v : j.v.trim();
  if (k === 'authors') ks.push('auKind');
  if (k === 'pubDate' && okDate(p.pubDate) && !p.year) { p.year = +p.pubDate.slice(0, 4); ks.push('year'); }   // como en el editor (pubSync)
  const bad = k === 'general' ? null : paperFix(p);   // unas notas se guardan siempre, aunque otro dato no valga
  if (bad) { toast(bad.msg, [], 6000); const el = here && $('#rpEdI'); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } return; }
  p.modified = new Date().toISOString(); logChange(p, ...diffPaper(old, p));
  db.papers[i] = p; if (here) RP.ed = null; markDirty(); dSync(id, ks); render(); end();
}
for (const [t, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(t, () => { RP.pd = on; if (!on && RP.job) setTimeout(rpEdFlush, 0); }, true);
$('#rpIn').addEventListener('focusout', e => {   // salir del cuadro guarda (cambiar de ventana, no)
  const dd = e.target.closest?.('.rped'), i = rpEdI(), to = e.relatedTarget; if (!dd || !i || !RP.ed || dd.contains(to) || !document.hasFocus()) return;
  if (RP.ed.k === 'general' && (to?.closest?.('#ctx,dialog') || document.querySelector('dialog:modal'))) return;   // Plantilla ▾ y 🔗 escriben en estas notas
  const j = {...RP.ed, v: rpEdV(i)}; if (RP.pd) RP.job = j; else rpEdSave(j, e.relatedTarget?.closest?.('#rpIn [data-rpk]')?.dataset.rpk);
});
$('#rpIn').addEventListener('keydown', e => {
  if (e.target !== rpEdI() || e.isComposing) return; const gen = e.target.isContentEditable;
  if (e.key === 'Escape') { if (gen && $('#ctx') && !$('#ctx').hidden) return; e.preventDefault(); e.stopPropagation(); gen ? rpEdOk() : rpEdOff(true); }   // en las notas, Esc guarda, como en el editor del panel
  else if (e.key === 'Enter' && e.target.tagName !== 'SELECT' && (e.target.tagName !== 'TEXTAREA' && !gen || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); rpEdOk(); }
});
/* v0.50: las secciones (un clic en cada una la pone o la quita, y se guarda) y las notas generales, también en la ficha */
function rpSecs(p) {
  if (RP.secs === p.id) return `<div class="rpsec">${secChips(id => p.sectionIds.includes(id), id => `rpSecT('${id}')`) || '<small class="empty">No hay secciones. Créalas con «Gestionar secciones».</small>'}<div class="rpgb"><button class="sm" data-rpk="secs" data-onclick="rpSecEd(false)">Listo</button></div></div>`;
  return (p.sectionIds.map(secById).filter(s => s && !secHid(s.id)).map(s => chip(s, 1)).join('') || '<small class="empty">Sin secciones.</small>') + ` <button class="sm" data-rpk="secs" data-onclick="rpSecEd(true)" title="Poner o quitar secciones de este paper">✎ Secciones</button>`;
}
function rpSecEd(on) { rpEdFlush(); RP.secs = on ? RP.id : ''; rpDraw(true); $('#rpIn button[data-rpk="secs"]')?.focus({preventScroll: true}); }
function rpSecT(id) {
  rpEdFlush(); const p = db.papers.find(x => x.id === RP.id); if (!p || !secById(id)) return; const i = p.sectionIds.indexOf(id);
  i < 0 ? p.sectionIds.push(id) : p.sectionIds.splice(i, 1); logChange(p, `Sección ${i < 0 ? 'añadida' : 'quitada'}: ${secName(id)}`);
  pDone(p, ['sectionIds']); render(); rpDraw(true);
}
/* v0.62: las etiquetas se ponen y se quitan como las secciones */
const rpTagL = p => { const q = norm(RP.tq); return db.tags.filter(t => !q || norm(t.name).includes(q)).map(t => chip(t, p.tagIds.includes(t.id), `rpTagT('${t.id}')`)).join('') || `<small class="empty">${db.tags.length ? 'Ninguna etiqueta coincide.' : 'Aún no hay etiquetas.'}</small>`; };
function rpTags(p) {
  if (RP.tags === p.id) return `<div class="rptg rptge">${db.tags.length > 8 ? `<input id="rpTq" type="search" placeholder="Buscar etiqueta" aria-label="Buscar etiqueta" value="${esc(RP.tq)}" data-oninput="rpTagQ(this.value)">` : ''}<div class="rptl">${rpTagL(p)}</div><div class="rpgb"><button class="sm" data-rpk="tags" data-onclick="rpTagEd(false)">Listo</button><button class="sm" data-onclick="openMg('tags')">✎ Gestionar etiquetas</button></div></div>`;
  return `<div class="rptg">${tagsOf(p) || '<small class="empty">Sin etiquetas.</small>'} <button class="sm" data-rpk="tags" data-onclick="rpTagEd(true)" title="Poner o quitar etiquetas de este paper">✎ Etiquetas</button></div>`;
}
function rpTagEd(on) { rpEdFlush(); RP.tags = on ? RP.id : ''; RP.tq = ''; rpDraw(true); ($('#rpTq') || $('#rpIn button[data-rpk="tags"]'))?.focus({preventScroll: true}); }
function rpTagQ(v) { RP.tq = v; const p = db.papers.find(x => x.id === RP.id), l = $('#rpIn .rptl'); if (p && l) l.innerHTML = rpTagL(p); }
function rpTagT(id) {
  rpEdFlush(); const p = db.papers.find(x => x.id === RP.id), t = tagById(id); if (!p || !t) return; const i = p.tagIds.indexOf(id);
  i < 0 ? p.tagIds.push(id) : p.tagIds.splice(i, 1); logChange(p, `Etiqueta ${i < 0 ? 'añadida' : 'quitada'}: ${t.name}`);
  pDone(p, ['tagIds']); render(); rpDraw(true);
}
/* v0.62: la cita en el estilo principal, con lo que más se copia */
function rpCite(p) {
  const s = mainSty(); let c = ''; try { c = cite(p, {...ex(), style: s}) || ''; } catch (e) {}
  return (c ? `<div class="rpct" translate="no">${citeHtml(c)}</div>` : '<small class="empty">Este estilo no da una cita para este paper.</small>')
    + `<small class="rpcs"><span translate="no">${esc(styName(s))}</span>${p.cites[s] != null ? ' <span>(editada a mano)</span>' : ''}</small><div class="rpgb">${c ? `<button class="sm" data-onclick="rpCopy('cite')" title="Copiar la cita, con cursiva al pegar en Word">Copiar cita</button>` : ''}${p.doi ? `<button class="sm" data-onclick="rpCopy('doi')" title="Copiar el DOI como enlace">Copiar DOI</button>` : ''}<button class="sm" data-onclick="rpCopy('key')" title="Copiar la clave de cita (LaTeX, Typst, Pandoc). Si aún no tiene, se crea y queda fija">Copiar clave</button></div>`;
}
async function rpCopy(k) {
  rpEdFlush(); const p = db.papers.find(x => x.id === RP.id); if (!p) return;
  if (k === 'doi') return pmCopyLink(p.id);
  if (k === 'cite') { const c = cite(p, {...ex(), style: mainSty()}); return copyOk(await copyCite(c, true, document.body), 'Cita copiada.', 1800); }
  const had = p.key, key = keyFix(p.id); if (!had) { dSync(p.id, ['key']); rpDraw(true); }
  copyOk(await copyText(key, document.body), `Clave copiada: ${key}`, 2500);
}
/* v0.62: los papers relacionados; un clic pasa a su ficha */
const RP_RELN = 6;   // cuántos se ven de cada clase; los demás, en «Relaciones de…»
function rpRel(p) {
  const get = L => [...new Set(L || [])].map(id => byId(db.papers).get(id)).filter(q => q && q !== p), by = db.papers.filter(q => q !== p && (q.refTo || []).includes(p.id));
  const G = [['Cita a', get(p.refTo)], ['Citado por', by], ['Relacionados', get(p.related)]].filter(([, L]) => L.length), n = G.reduce((s, [, L]) => s + L.length, 0);
  const row = q => `<button class="rprl" data-onclick="rpRelGo('${q.id}')" title="${esc(q.title)}" translate="no"><span>${esc(q.alias || q.title) || '—'}</span><small>${esc([zlAu(q), q.year].filter(Boolean).join(' · '))}</small></button>`;
  return {n, h: (G.map(([t, L]) => `<h4 class="rprh"><span>${t}</span> <small>(${L.length})</small></h4>${L.slice(0, RP_RELN).map(row).join('')}${L.length > RP_RELN ? `<button class="sm" data-onclick="viewRel('${p.id}')">Ver todos (${L.length})</button>` : ''}`).join('') || '<small class="empty">Sin relaciones todavía.</small>')
    + `<div class="rpgb">${n ? `<button class="sm" data-onclick="viewRel('${p.id}')" title="Tipo, nota y páginas de cada relación">Tipo, nota y páginas…</button>` : ''}<button class="sm" data-onclick="rpNotes('${p.id}','cls')" title="Añadir o quitar relaciones en el editor, aquí en el panel">✎ Relaciones</button></div>`};
}
function rpRelGo(id) { rpEdFlush(); rpPick(id); $('#rpIn').scrollTop = 0; }
/* v0.62: ¿hay una versión en abierto? Solo al pulsarlo: envía a OpenAlex el DOI (o el título). El archivo no se puede bajar desde aquí (es otra web): se abre y luego se sube. */
function rpOa(p) {
  if (pdfsOf(p).length || !p.doi && String(p.title || '').trim().length <= 5) return '';
  const o = RP.oa?.id === p.id ? RP.oa : null;
  if (!o || o.busy) return `<button class="sm" data-onclick="rpOaFind()" ${o ? 'disabled' : ''} title="Pregunta a OpenAlex si hay una versión gratuita (envía el DOI o el título)">${o ? 'Buscando…' : 'Buscar PDF en abierto'}</button>`;
  if (!o.url) return '<small class="empty">OpenAlex no conoce ninguna versión en abierto de este trabajo.</small>';
  let host = o.url; try { host = new URL(o.url).hostname.replace(/^www\./, ''); } catch (e) {}
  return `<div class="rpoa"><div><b>Versión en abierto:</b> <a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(host)} ↗</a>${p.url ? '' : ` <button class="sm" data-onclick="rpOaUrl()" title="Guardar este enlace en el campo URL del paper">Guardar como URL</button>`}</div>${o.byDoi ? '' : `<small>⚠ <span>Encontrado por el título. Comprueba que es el mismo trabajo:</span> <span translate="no">${esc(o.title)}</span></small>`}<small>Ábrela, guarda el PDF y súbelo con «+ Subir PDF o EPUB».</small></div>`;
}
async function rpOaFind() {
  rpEdFlush(); const p = db.papers.find(x => x.id === RP.id); if (!p || RP.oa?.busy && RP.oa.id === p.id) return;
  const job = RP.oa = {id: p.id, busy: true}; rpDraw(true); let r = null;
  try { const o = await fetchOpenAlex(p.doi, p.title); r = {id: p.id, url: o.pdf, title: o.title, byDoi: o.byDoi}; } catch (e) { toast(e.message, [], 6000); }
  if (RP.oa === job) { RP.oa = r; if (RP.id === p.id) rpDraw(true); }   // si mientras tanto se ha buscado otro, manda el último
}
function rpOaUrl() { rpEdFlush(); const p = db.papers.find(x => x.id === RP.id), o = RP.oa; if (p && !p.url && o?.id === p.id && o.url) rpEdSave({id: p.id, k: 'url', v0: '', v: o.url}); }
function rpGen(p, ab) {   // el resumen y las notas generales; si el resumen está dentro de ellas, un solo bloque
  const g = String(p.general || '').trim(), inG = ab?.abs && !ab.note, b = t => `<button class="sm rpeb" data-onclick="rpEd('general')" title="Editar las notas generales aquí mismo">${t}</button>`;
  const txt = t => `<div class="ntx md rpab" translate="no" data-onclick="rpEdClick(event,'general')">${md(t)}</div>`, box = h => `<div class="rpgen" data-rpk="general">${h}</div>`;
  return (ab?.note ? rpBlk('abs', 'Resumen', `<div class="ntx md rpab" translate="no">${md(ab.t)}</div>`) : '')
    + (inG ? rpBlk('abs', 'Resumen', box(txt(ab.t) + b('✎ Notas generales'))) : rpBlk('gen', 'Notas generales', box(g ? txt(g) + b('✎ Editar') : b('+ Escribir'))));
}
function rpAbs(p) {   // el resumen («**Resumen:** …», en la nota de la plantilla «Resumen y palabras clave» o como lo trae OpenAlex a las notas generales) o, si no hay, las notas generales
  const rx = /(?:^|\n)\s*\**(?:Resumen|Abstract)\s*:?\**\s*:?\s*([\s\S]*?)(?=\n\s*\n|\n\s*\*\*[^*\n]+:\*\*|$)/i;
  const n = (p.notes || []).find(x => x.tpl === 't_abs'), a = n && rx.exec(String(n.content || ''));   // v40.59
  if (a && a[1].trim()) return {abs: true, note: true, t: a[1].trim()};
  const g = String(p.general || '').trim(); if (!g) return null;
  const m = rx.exec(g);
  return m && m[1].trim() ? {abs: true, t: m[1].trim()} : {abs: false, t: g};
}
const rpBlk = (id, t, body, open = true) => `<details class="rpb" data-b="${id}" ${RP.fold.has(id) === open ? '' : 'open'} data-ontoggle="rpFold('${id}',this.open,${open})"><summary>${t}</summary><div class="rpbb">${body}</div></details>`;
function rpFold(id, isOpen, def) { setHas(RP.fold, id, isOpen !== def); uiSoon(); }
function rpPrevHTML(p) {
  const c = covOf(p); if (!c || rpPrevPos() === 'off') return '';
  const ep = isEpub(c.pf.name), d = RP_PV.get(c.key + '|' + c.pf.name) || covCached(p);
  return `<div class="rppw"><div class="rppv${ep ? ' ep' : ''}" data-pv="${p.id}" role="button" tabindex="0" data-onclick="rpPrevGo('${p.id}',${c.n})" title="${ep ? 'Abrir el EPUB' : 'Ver el PDF aquí, en el panel'}: ${esc(c.pf.name)}">${d ? `<img src="${d}" alt="">` : `<span class="rppv0">${ep ? '📘' : '📄'}</span>`}</div><button class="sm pin rppin${RP.pin ? ' on' : ''}" aria-pressed="${RP.pin}" data-onclick="rpPinSet()" title="${rpPinT()}" aria-label="${rpPinT()}">📌</button></div>`;
}
const rpPinT = () => RP.pin ? 'Soltar la vista previa: se desplaza con la ficha' : 'Fijar la vista previa: no se mueve al desplazar la ficha';
function rpPinSet(on) {   // v0.48: 📌 fija la vista previa (arriba, con la cabecera; o abajo). Sin volver a pintar la ficha: no se pierden ni el foco ni la posición
  RP.pin = on == null ? !RP.pin : !!on; $('#rpIn .rpfx')?.classList.toggle('on', RP.pin);
  const b = $('#rpIn .rppin'); if (b) { b.classList.toggle('on', RP.pin); b.setAttribute('aria-pressed', RP.pin); b.title = rpPinT(); b.setAttribute('aria-label', rpPinT()); }
  uiSoon();
}
function rpDocs(p) {
  const L = pdfsOf(p).map(n => { const pf = p[pdfF(n)], a = annN(pf), at = leePos(p.id, n, pf), ep = at.ep, go = at.pg > 1 && at.pg !== at.of;   // go: a medias, así que se ofrece «Seguir» (los botones ya abren por esa página)
    return `<div class="rpdoc"><span class="rpdi">${ep ? '📘' : '📄'}</span><span class="rpdw"><span class="rpdn" translate="no" title="${esc(pf.name)}">${esc(pf.name)}</span>${at.pg > 1 ? `<small class="rpdp">${leePosT(at)}</small>` : ''}</span>${a ? `<small class="rpda" title="Subrayados y notas">${a} ✎</small>` : ''}<span class="rpdb">${ep ? '' : `<button class="sm" data-onclick="rpPdf('${p.id}',${n})" title="${go ? 'Seguir leyendo aquí, en el panel, donde lo dejaste' : 'Ver el PDF aquí, en el panel, con todas las herramientas del visor'}">${go ? 'Seguir' : 'Ver aquí'}</button>`}<button class="sm" data-onclick="pdfOpen('${p.id}',${n},event)" title="Abrir el ${ep ? 'EPUB' : 'PDF'} como siempre (Ctrl + clic: lo contrario de lo elegido en Configuración)">${ep && go ? 'Seguir' : 'Abrir'}</button><button class="sm" data-onclick="docDel('${p.id}',${n})" title="Quitar este adjunto del paper" aria-label="Quitar este adjunto del paper">✕</button></span></div>`; });
  (p.shots || []).forEach((s, i) => { const f = shotF(s); L.push(`<div class="rpdoc"><span class="rpdi">🖼</span><span class="rpdn" title="${esc(s.url || '')}">${esc(s.name)}</span><span class="rpdb"><button class="sm" data-onclick="shotOpen('${p.id}',${i},'${f.includes('png') ? 'png' : f[0]}')">Ver</button><button class="sm" data-onclick="shotDel('${p.id}','${s.key}')" title="Quitar esta captura del paper" aria-label="Quitar esta captura del paper">✕</button></span></div>`); });
  if (p.shots?.length > 1) L.push(shotRepB(p));
  return `<div class="rpdcs" data-id="${p.id}">${L.join('') || '<small class="empty">Sin PDF ni EPUB.</small>'}${pdfsOf(p).length < PDF_N.length ? `<div class="rpgb"><button class="sm" data-onclick="docAdd('${p.id}')" title="Elegir un PDF o EPUB (hasta tres por paper). También puedes soltarlo aquí">+ Subir PDF o EPUB</button>${rpOa(p)}</div>` : ''}</div>`;
}
function rpDraw(force) {
  const a = $('#rp'), box = $('#rpIn'); if (!a || !box || a.hidden) return;
  { const t = rpAct(); a.classList.toggle('vw', t === 'vw'); a.classList.toggle('nt', t === 'ed'); a.classList.toggle('sv', t === 'sv'); }   // v40.62: la pestaña elegida (antes, lo abierto tapaba la ficha)
  const p = RP.id && db.papers.find(x => x.id === RP.id), pos = rpPrevPos();
  if (RP.secs && RP.secs !== RP.id) RP.secs = '';
  if (RP.tags && RP.tags !== RP.id) RP.tags = RP.tq = '';
  if (RP.ed) { const i = rpEdI(); if (p && RP.ed.id === p.id && i) return; const j = i && {...RP.ed, v: rpEdV(i)}; RP.ed = RP.job = null; if (j) return rpEdSave(j); }   // al pasar a otro paper se guarda lo escrito   // se está editando un dato: la ficha se repinta al terminar
  const home = p ? '' : rpHome(), ct = p ? rpCite(p) : '', rl = p && rpRel(p), sig = p ? JSON.stringify(p) + ct + rl.h + RP.allN + pos + RP.on + db.settings.showImg + (covCached(p) ? 1 : 0) + UI_LANG : 'H' + home;
  if (!force && sig === RP.sig) return; RP.sig = sig;
  const st = box.scrollTop, head = t => `<div class="rph">${p ? `<button class="sm rpbk" data-onclick="rpClear()" title="Soltar este paper y volver al resumen de la biblioteca (también Esc o un segundo clic en su tarjeta)" aria-label="Soltar el paper elegido">←</button>` : ''}<b class="rpt">${t}</b><span class="rphb">${p ? `<button class="sm" data-onclick="rpEdit('${p.id}')" title="Editar el paper aquí, en el panel (todas las pestañas: datos, cita, notas…)">✎<span class="bl"> Editar</span></button><button class="sm" data-onclick="rpNotes('${p.id}')" title="Solo las notas del paper (generales y por sección), aquí en el panel, con todas las opciones del editor">📝<span class="bl"> Notas</span></button>${pdfsOf(p).some(n => !isEpub(p[pdfF(n)].name)) ? `<button class="sm" data-onclick="rpPdf('${p.id}')" title="Ver el PDF aquí, en el panel, con todas las herramientas del visor">📄<span class="bl"> Ver aquí</span></button>` : ''}` : ''}<button class="sm" data-onclick="rpMenu(event)" title="Opciones del panel" aria-label="Opciones del panel">⋯</button><button class="sm" data-onclick="rpToggle(false)" title="Cerrar el panel" aria-label="Cerrar el panel">✕</button></span></div>`;
  if (!p) { box.innerHTML = head('Tu biblioteca') + home; return; }
  const ab = rpAbs(p), nn = pNotes(p).length, pv = rpPrevHTML(p);
  const fx = h => `<div class="rpfx ${pos}${RP.pin ? ' on' : ''}">${h}</div>`;   // lo que fija 📌: arriba, la cabecera y la vista previa; abajo, solo la vista previa
  box.innerHTML = (pv && pos === 'top' ? fx(head('Ficha') + pv) : head('Ficha'))
    + `<h3 class="rptt" translate="no">${retrB(p)}${esc(p.alias || p.title) || '—'}</h3>`
    + `<div class="rprd">${rdHTML(p)}${bibTag(p)}</div>`
    + rpBlk('info', 'Información', rpDl(p))
    + rpBlk('cite', 'Cita', ct)
    + rpBlk('cls', 'Secciones y etiquetas', rpSecs(p) + rpTags(p))
    + rpGen(p, ab)
    + rpBlk('docs', `${pdfsOf(p).length + (p.shots?.length || 0) === 1 ? '1 adjunto' : `${pdfsOf(p).length + (p.shots?.length || 0)} adjuntos`}`, rpDocs(p))
    + rpBlk('rel', rl.n ? `Relaciones (${rl.n})` : 'Relaciones', rl.h)
    + rpBlk('notes', `Notas (${nn})`, nn ? `<div class="rpnts${nn > 3 && RP.allN !== p.id ? ' cut' : ''}">${notesHTML(p)}</div><div class="rpntb">${nn > 3 ? `<button class="sm" data-onclick="rpAllN('${p.id}')">${RP.allN === p.id ? 'Ver solo las 3 primeras' : `Ver todas (${nn})`}</button>` : ''}<button class="sm" data-onclick="rpNotes('${p.id}')" title="Las notas del paper en el editor, aquí en el panel">📝 Editar las notas</button></div>` : '<small class="empty">Este paper no tiene notas.</small>', false)   // v0.40.84: las 3 primeras
    + (pv && pos === 'bottom' ? fx(pv) : '');
  box.scrollTop = st; hydrateImgs(); rpPrevFill(p);
}
/* v40.61: sin paper elegido, la ficha cuenta cómo va el proyecto y abre todas las notas */
function rpHome() {
  const P = db.papers, N = P.length, cR = {por_leer: 0, leyendo: 0, leido: 0}; let nN = 0, nPdf = 0, nNo = 0;
  for (const x of P) { cR[x.reading in cR ? x.reading : 'por_leer']++; const k = pNotes(x).length; nN += k; if (!k) nNo++; if (pdfsOf(x).length) nPdf++; }
  const nt = ntagsAll().length, sel = F.secs.size === 1 ? sec1() : '', rec = REC.map(id => P.find(x => x.id === id)).filter(Boolean).slice(0, 5);
  const st = (n, t) => `<div class="rphs"><b>${n}</b><small>${t}</small></div>`;
  return `<p class="empty rpe">Elige un paper de la lista (un clic o ↑/↓) para ver aquí su ficha.</p>`
    + `<div class="rphg">${st(N, N === 1 ? 'paper' : 'papers')}${st(db.sections.length, db.sections.length === 1 ? 'sección' : 'secciones')}${st(db.tags.length, db.tags.length === 1 ? 'etiqueta' : 'etiquetas')}${st(nN, nN === 1 ? 'nota' : 'notas')}</div>`
    + (N ? `<div class="rphr" title="Lectura"><div class="rphbar">${['leido', 'leyendo'].map(k => `<i style="width:${cR[k] / N * 100}%;background:${READ_C[k]}"></i>`).join('')}</div>${Object.entries(READ).map(([k, v]) => `<span><span class="ndot" style="background:${READ_C[k]}"></span> ${v}: <b>${cR[k]}</b></span>`).join('')}</div>` : '')
    + (nN ? `<div class="rphn"><h4 class="rph4">Notas</h4><div class="rphq"><input type="search" id="rphQ" placeholder="Buscar en todas las notas…" aria-label="Buscar en todas las notas" data-onkeydown="rpHomeQKey(event)"><button class="sm" data-onclick="rpHomeQ()" title="Buscar">🔍</button></div>`
      + `<div class="rphb2"><button class="pri" data-onclick="rpAllNotes()" title="Todas las notas del proyecto, aquí en el panel: con filtros, agrupadas como quieras, para copiar o guardar">📝 Abrir todas las notas</button>${sel ? `<button data-onclick="rpAllNotes('${sel}')" title="Las notas de la sección elegida en la barra">📄 Notas de «${esc(secName(sel))}»</button>` : ''}</div>`
      + `<div class="rphv"><small>Verlas</small>${[['sec', 'por sección'], ['ptag', 'por etiqueta'], ['ntag', 'por etiqueta de nota'], ['read', 'por lectura'], ['year', 'por año']].filter(([g]) => g !== 'ntag' || nt).map(([g, t]) => `<button class="sm" data-onclick="rpAllNotesBy('${g}')">${t}</button>`).join('')}</div>`
      + (rpSecN().length ? `<ul class="rphsl">${rpSecN().map(([sc, k]) => `<li><button data-onclick="rpAllNotes('${sc.id}')" title="Las notas de «${esc(secPath(sc.id))}»"><span class="ndot" style="background:${esc(sc.color || '#888')}"></span><span class="rphsn">${esc(secPath(sc.id))}</span><small>${k}</small></button></li>`).join('')}</ul>` : '') + '</div>'
      : `<div class="rphb2"><button class="pri" data-onclick="rpAllNotes()" title="Todas las notas del proyecto">📝 Abrir todas las notas</button></div>`)
    + `<ul class="rphl">${N ? `<li>${nPdf} con PDF o EPUB · ${N - nPdf} sin él</li><li>${nNo} sin ninguna nota</li>` : ''}${nt ? `<li>${nt} ${nt === 1 ? 'etiqueta' : 'etiquetas'} de notas</li>` : ''}${db.trash.length ? `<li>${db.trash.length} en la papelera</li>` : ''}</ul>`
    + (rec.length ? `<h4 class="rph4">Abiertos hace poco</h4><div class="rphrec">${rec.map(x => `<button class="rec" data-onclick="rpPick('${x.id}')" title="${esc(x.title)}" translate="no">${esc(shortTxt(x.alias || x.title) || '(sin título)')}</button>`).join('')}</div>` : '');
}
/* v0.40.86: buscar en todas las notas desde aquí, verlas agrupadas de otra forma con un clic y, por sección, cuántas notas tiene cada una */
function rpSecN() { const C = new Map(); for (const p of db.papers) for (const n of p.notes) if (n.content.trim()) for (const id of noteSecs(n)) C.set(id, (C.get(id) || 0) + 1);
  return secTreeV(0).map(({s}) => [s, C.get(s.id) || 0]).filter(([, k]) => k); }
function rpHomeQ() { const v = $('#rphQ')?.value || ''; SV.q = v; rpAllNotes(); }
function rpHomeQKey(e) { if (e.key === 'Enter') { e.preventDefault(); rpHomeQ(); } }
function rpAllNotesBy(g) { if (SV_G[g]) { SV.group = g; uiSoon(); } rpAllNotes(); }
function rpPick(id) { if (!db.papers.some(x => x.id === id)) return; KCUR = id; kMark(); rpFollow(); document.querySelector(`#list [data-id="${id}"]`)?.scrollIntoView({block: 'nearest'}); }
function rpPrevGo(id, n) { const p = db.papers.find(x => x.id === id), pf = p?.[pdfF(n)]; if (!pf) return; isEpub(pf.name) ? pdfOpen(id, n) : rpPdf(id, n); }
/* La vista previa: la primera página a lo ancho del panel, del archivo si se puede leer sin preguntar nada; si no, la portada guardada (la miniatura de la lista) */
async function rpPrevFill(p) {
  const c = covOf(p); if (!c || rpPrevPos() === 'off') return; const ck = c.key + '|' + c.pf.name, gen = ++RP.gen;
  if (RP_PV.has(ck)) return;
  const d = await (RP_Q = RP_Q.then(() => gen === RP.gen ? rpPrevMake(p, c) : '', () => '')).catch(() => '');
  if (!d || gen !== RP.gen) return; RP_PV.set(ck, d); while (RP_PV.size > 16) RP_PV.delete(RP_PV.keys().next().value);
  const el = $(`#rpIn .rppv[data-pv="${p.id}"]`); if (el) el.innerHTML = `<img src="${d}" alt="">`;
}
async function rpPrevMake(p, c) {
  if (!isEpub(c.pf.name) && vwCan()) {
    const file = await covQuiet(c.key, c.pf).catch(() => null);
    if (file) { let doc; try { doc = await pdfDoc(file);
      const pg = await doc.getPage(1), v = pg.getViewport({scale: 1}), s = Math.min(3, 900 / v.width), vp = pg.getViewport({scale: s}), cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); await pg.render({canvasContext: cv.getContext('2d', {alpha: false}), viewport: vp}).promise;
      return cv.toDataURL('image/jpeg', .85); } catch (e) {} finally { try { doc?.destroy(); } catch (e) {} } }
  }
  return await covGet(p).catch(() => '') || '';   // la portada de siempre (o la del EPUB)
}
function rpMenu(e) {
  const P = rpPrevPos(), o = (v, t) => `<button data-onclick="ctxClose();rpPrevSet('${v}')">${tick(P === v)}${t}</button>`;
  ctxShow(e, `<div class="ctxh">Vista previa del PDF</div>${o('top', 'Arriba')}${o('bottom', 'Abajo')}${o('off', 'No mostrar')}<hr><button data-onclick="ctxClose();rpWidthReset()">↔ Ancho normal</button><hr><button data-onclick="ctxClose();rpAllNotes()">📝 Todas las notas</button>${RP.id ? '<button data-onclick="ctxClose();rpClear()">← Soltar el paper elegido</button>' : ''}`);
}
function rpPrevSet(v) { setCfg('rpPrev', ['top', 'bottom', 'off'].includes(v) ? v : 'top'); rpDraw(true); if ($('#cfg')?.open) drawCfg(); }
/* ---- El visor de PDF dentro del panel (js/visor.js: VW.dock) ---- */
/* ---- Solo las notas, en el panel: el editor de la ficha (#dlg) en modo notas, como al lado del PDF (vwNotes, js/visor-menu.js), sin tapar la lista.
   💾 Guardar (o Esc, o la ✕ de la pestaña) guarda y vuelve a la ficha; «Descartar» cierra sin guardar. */
function rpNotes(id, tab0) {   // tab0: la pestaña del editor ('notes' de entrada; 'all' desde ✎ Editar)
  id = id || RP.id; if (!db.papers.some(x => x.id === id)) return; const d = $('#dlg');
  if (d.open) { if (rpNtOn() && D?.id === id) { rpGo('ed'); rpShow(); if (tab0 && tab0 !== tab) tabSet(tab0); return (d.querySelector('.ned') || d.querySelector('input'))?.focus(); }
    if (!rpNtOn()) return; commit(); if (!d.open) setTimeout(() => rpNotes(id, tab0), 0); return; }   // las de otro paper: se guardan y, cuando el editor ha vuelto a su sitio, se abre el nuevo
  if (!RP.on) rpToggle(true); RP.id = id; KCUR = id; kMark();
  d.classList.add('vwdock', 'rpdock'); $('#rpNt').append(d); rpGo('ed'); openPaper(id, true, tab0 || 'notes'); rpShow();
  setTimeout(() => (tab === 'notes' ? d.querySelector('.ned') : null)?.focus(), 0);
}
function rpEdit(id) { rpNotes(id, 'all'); }   // ✎ Editar de la ficha (y Editar o doble clic en la lista, con el panel abierto): el editor entero, en el panel
function rpNtEnd() {   // el editor del panel se cerró (guardado o no): vuelve a su sitio y, al panel, la pestaña que había antes
  const d = $('#dlg'); if (!d.classList.contains('rpdock')) return;
  d.classList.remove('rpdock'); vwUndock(); if (RP.tab === 'ed') rpBack(); rpShow(); rpDraw(true);
}
$('#dlg').addEventListener('close', rpNtEnd);
$('#dlg').addEventListener('keydown', e => {   // Esc en las notas del panel: guarda y vuelve a la ficha (con un menú abierto, solo lo cierra)
  if (e.key !== 'Escape' || !rpNtOn() || e.defaultPrevented || ($('#ctx') && !$('#ctx').hidden)) return; e.preventDefault(); e.stopPropagation(); commit(); });
async function rpPdf(id, n) {
  const p = db.papers.find(x => x.id === id); if (!p) return;
  n = n || pdfsOf(p).find(k => !isEpub(p[pdfF(k)].name)); const pf = n && p[pdfF(n)]; if (!pf) return;
  if (isEpub(pf.name) || !vwCan()) return pdfOpen(id, n);   // el EPUB (y sin PDF.js) se abren como siempre
  if (!RP.on) rpToggle(true); RP.id = id; KCUR = id; kMark(); rpGo('vw');   // v40.61: el editor del panel, si lo hay, sigue en su pestaña
  vwLib().catch(() => {});
  try {
    const file = await pdfFile(pdfKey(id, n), pf); if (!file) return;
    VW.dockNext = true; await vwOpen({kind: 'paper', id, n}, file); covFromOpen(id, n, file); contSet(id, n);
  } catch (e) { VW.dockNext = false; if (e.name !== 'AbortError') say(`No se pudo abrir el PDF: ` + e.message); }
}
function rpVwHost() { return $('#rpVw'); }
document.addEventListener('keydown', e => {   // Esc en el visor del panel: una ventana no modal no recibe «cancel» del navegador
  if (e.key !== 'Escape' || e.defaultPrevented || !rpVwOn() || !e.target.closest?.('#vw')) return;
  e.preventDefault(); vwEsc();
});
function rpAfterVw() { if (RP.tab === 'vw') rpBack(); rpShow(); rpDraw(true); vwPaneFit(); }   // el visor del panel se cerró: vuelve la pestaña de antes
/* Del panel a toda la pantalla y al revés, sin volver a abrir el PDF (se queda en la misma página) */
function rpVwDock(on) {
  if (!VW.open || !!VW.dock === !!on) return; if (on && !rpCan()) return;
  const d = $('#vw'), an = vwAnchor(); if (VW.fs) vwFs(false);
  if (on && !RP.on) { RP.on = true; rpShow(); uiSoon(); }
  if (on) rpGo('vw');
  VW.skipClose = (VW.skipClose || 0) + 1; d.close();
  if (on) {
    rpVwHost().append(d); d.classList.add('vwpane'); VW.dock = true; d.show();
    if (VW.pushed) { VW.pushed = false; VW.fsSkip = true; history.back(); }
    if (RENDER_VW) { RENDER_VW = false; render(); }
    if (VW.src?.kind === 'paper') { RP.id = VW.src.id; KCUR = VW.src.id; kMark(); }
  } else {
    document.body.append(d); d.classList.remove('vwpane'); VW.dock = false; d.showModal();
    if (!VW_TAB) { try { history.pushState({vw: 1}, ''); VW.pushed = true; } catch (e) {} }
  }
  rpShow(); rpDraw(true); vwDockBtns(); vwPaneFit();
  requestAnimationFrame(() => { if (VW.fit) vwFitW(true); vwAnchorSet(an); vwOnScroll(); });
}
function vwDockBtns() {   // ⤢ y ⇥ (visor.css), y lo que dice «←» en cada sitio
  const d = $('#vw'); if (!d) return; d.classList.toggle('vwrpok', rpCan());
  const b = d.querySelector('.vwh > .vwib'); if (b) b.title = VW.dock ? 'Volver a la ficha (Esc)' : 'Volver a la lista (Esc)';
}
/* La barra del visor en el panel, siempre en una línea: primero se pliega la paleta en el color elegido; si aún no cabe, las herramientas
   del final pasan a «»» (también con el botón derecho del ratón sobre la barra). Se vuelve a medir al cambiar el ancho del panel. */
function vwPaneFit() {
  const d = $('#vw'); if (!d) return; const tb = d.querySelector('.vwtb'), cs = tb?.querySelector('.vwcs'); if (!tb) return;
  const on = VW.open && VW.dock, w = on ? $('#rpVw').clientWidth : 0;
  d.classList.toggle('pnw', on && w < 900); d.classList.toggle('pnxs', on && w < 520);
  tb.querySelectorAll('.vwovf').forEach(e => e.classList.remove('vwovf')); cs?.classList.remove('fold'); tb.classList.remove('ovf');
  if (!on || !w) return; const over = () => tb.scrollWidth > tb.clientWidth + 1;
  if (over() && cs) cs.classList.add('fold');
  if (!over()) return; tb.classList.add('ovf');
  for (const e of [...tb.children].filter(e => e.matches('.vwm:not(.vwsb):not(.vwtbm):not([data-m=sel]):not(.vwun)') && e.offsetParent).reverse()) { if (!over()) break; e.classList.add('vwovf'); }
}
const RP_RO = 'ResizeObserver' in window ? new ResizeObserver(() => { if (rpVwOn()) vwPaneFit(); }) : null;
RP_RO?.observe($('#rpVw'));
function vwTbMenu(e) {   // «»» y el botón derecho sobre la barra del visor del panel: los colores y las herramientas que no caben
  const tb = $('#vw .vwtb'); if (!tb) return; e?.preventDefault?.();
  const hid = [...tb.querySelectorAll('.vwm.vwovf')].map(b => `<button data-onclick="ctxClose();${esc(b.dataset.onclick || '')}" title="${esc(b.title)}">${esc(b.querySelector('span')?.textContent || '')} ${esc(b.querySelector('small')?.textContent || b.title)}</button>`).join('');
  const cols = `<div class="ctxh">Color</div><div class="vwtbmc">${VW_COLORS.map(([c, t], i) => `<button class="vwc${VW.color === i ? ' on' : ''}" style="--c:${c}" title="${t}" aria-label="Color ${t}" data-onclick="ctxClose();vwColor(${i})"></button>`).join('')}</div>`;
  const ev = e && e.clientX != null ? e : (r => ({clientX: r.left, clientY: r.bottom, preventDefault() {}, stopPropagation() {}}))((e?.target?.closest?.('button') || tb).getBoundingClientRect());
  ctxShow(ev, cols + (hid ? '<hr><div class="ctxh">Más herramientas</div>' + hid : ''));
}
document.addEventListener('contextmenu', e => { if (rpVwOn() && e.target.closest?.('#vw .vwtb')) vwTbMenu(e); });

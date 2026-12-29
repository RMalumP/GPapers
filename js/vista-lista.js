'use strict';
/* ===== v40.65: vista «Lista», compacta, al estilo de un gestor de referencias de escritorio =====
   · Una fila baja por paper, en bandas alternas: ▸ (si tiene notas o documentos) · icono del tipo · título · autor abreviado · año · 📎.
     Las columnas se eligen y se mueven como en la tabla (menú «Columnas» o clic derecho en la cabecera), aparte de las de la tabla (db.settings.lstCols).
   · ▸ (o → / ← con el teclado; + / − todas) despliega debajo sus notas, sus PDF y EPUB y sus capturas; un clic en una la abre.
   · Clic: elige la fila (el panel derecho la sigue) · doble clic: editar · Ctrl/⌘ + clic o Mayús + clic: seleccionar varias (la selección de siempre).
   · Agrupada por sección, cada sección (y subsección, con sangría) es una fila de grupo plegable; arrastrar y el orden manual, como en las otras vistas.
   Las filas son tr.rw como las de la tabla: el teclado, arrastrar, soltar archivos, el panel derecho y «Mostrar más» las tratan igual. */
const viewOf = () => { const v = db.settings.view; return v === 'table' || v === 'list' ? v : v === 'grid' && !document.documentElement.classList.contains('mv') ? 'grid' : 'cards'; };   // v40.77: «Dos columnas», solo en el ordenador (en el móvil, Tarjetas)
const VIEWS = [['cards', '▦', 'Tarjetas'], ['grid', '⊞', 'Dos columnas'], ['table', '☰', 'Tabla'], ['list', '≣', 'Lista']];
const viewsOn = () => document.documentElement.classList.contains('mv') ? VIEWS.filter(v => v[0] !== 'grid') : VIEWS;
function viewDraw() {   // un botón por vista, con la actual marcada; se crean una vez (en el móvil, sin «Dos columnas») y así no pierden el foco
  const el = $('#tbView'), V = viewsOn(), k = V.map(v => v[0]).join(); if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = V.map(([v, ic, t]) => `<button data-v="${v}" data-onclick="setView('${v}')" title="${t}" aria-label="${t}">${ic}</button>`).join(''); }
  for (const b of el.children) { const on = b.dataset.v === viewOf(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
}
const ZX = new Set();   // papers desplegados en la lista (sus notas y documentos debajo)
const LST_HID0 = ['venue', 'reading', 'rating', 'sections', 'tags', 'notes', 'bib'];   // columnas ocultas de serie: título, autor, año y 📎
const ZL_W = {author: '22%', year: '58px', att: '38px', venue: '16%', reading: '86px', rating: '92px', sections: '12%', tags: '12%', bib: '12%', notes: '62px'};
const ZL_IC = {preprint: '📝', magacin: '🗞️', resena: '🧐', entrevista: '🎙️', articulo: '📄', libro: '📕', capitulo: '📑', congreso: '🎤', tesis: '🎓', web: '🌐', prensa: '📰', blog: '✍️', informe: '📋', norma: '📏', patente: '💡', mapa: '🗺️', dataset: '🗃️', software: '💿',
  basedatos: '🗄️', audiovisual: '🎬', audio: '🎧', redsocial: '💬', ia: '🤖', diccionario: '📖', presentacion: '📊', personal: '✉️', legislacion: '⚖️', jurisprudencia: '⚖️'};
const zlIcon = p => ZL_IC[p.type] || '📄';
function zlAu(p) {   // como en los gestores de escritorio: «Bader», «Weir y Kessler», «Hare et al.»
  const a = p.authors.map(x => String(x).split(',')[0].trim()).filter(Boolean);
  return a.length > 2 ? `${a[0]} et al.` : a.length === 2 ? `${a[0]} ${isEn() ? 'and' : 'y'} ${a[1]}` : a[0] || '';
}
const zlKids = p => pNotes(p).length + pdfsOf(p).length + (p.shots?.length ? 1 : 0);
const zlCols = C => `<colgroup>${C.map(k => `<col class="z-${k}"${ZL_W[k] ? ` style="width:${ZL_W[k]}"` : ''}>`).join('')}</colgroup>`;
const ZCELL = {
  title: p => { const k = zlKids(p), o = k && ZX.has(p.id), a = zlAu(p);
    return `<td class="c-title zt">${k ? `<button class="ztw" data-onclick="zlTw('${p.id}')" aria-expanded="${!!o}" title="${o ? 'Plegar' : 'Desplegar'} sus notas y documentos (→ / ←)" aria-label="${o ? 'Plegar' : 'Desplegar'}">${o ? '▾' : '▸'}</button>` : '<span class="ztw"></span>'}<span class="zic" title="${esc(TYPES[p.type] || '')}" aria-hidden="true">${zlIcon(p)}</span>${retrB(p)}<span class="ztl" role="link" tabindex="0" translate="no" title="${esc(p.alias || p.title)}">${hl(p.alias || p.title, HL.t)}</span>${a || p.year ? `<small class="zmv" translate="no">${esc([a, p.year].filter(Boolean).join(' · '))}</small>` : ''}</td>`; },
  author: p => `<td class="c-author" translate="no" title="${esc(p.authors.join('; '))}">${hl(zlAu(p), HL.a)}</td>`,
  att: p => { const D = pdfsOf(p), n = D[0], pf = n && p[pdfF(n)], ep = pf && isEpub(pf.name), a = D.reduce((s, i) => s + annN(p[pdfF(i)]), 0);
    return `<td class="c-att">${n ? `<button class="zat" data-onclick="pdfOpen('${p.id}',${n},event)" title="Abrir: ${esc(D.map(i => p[pdfF(i)].name).join(' · '))}${a ? ` · ${a} ${a === 1 ? 'anotación' : 'anotaciones'}` : ''}" aria-label="Abrir el documento">${ep ? '📘' : '📄'}${a ? '<i class="zan"></i>' : ''}</button>` : ''}</td>`; },
  notes: p => { const n = pNotes(p).length; return `<td class="c-notes">${n ? `<button class="zat" data-onclick="showNotes('${p.id}')" title="Ver sus notas">📝 ${n}</button>` : ''}</td>`; }};
const zlNoteTxt = n => String(n.content || '').replace(/[#>*_`~[\]]/g, '').split('\n').map(s => s.trim()).find(Boolean)?.slice(0, 140) || '';
function zlKidsHTML(p, span) {   // lo que cuelga de un paper: notas, documentos y capturas
  const N = pNotes(p).map(n => `<button class="zki" data-onclick="showNotes('${p.id}','${n.id}')" title="Abrir la nota"><span class="zic" aria-hidden="true">📝</span><span class="zkt">${esc(zlNoteTxt(n))}</span><small>${esc(noteLabel(n) || '')}</small></button>`);
  const Dd = pdfsOf(p).map(n => { const pf = p[pdfF(n)], a = annN(pf); return `<button class="zki" data-onclick="pdfOpen('${p.id}',${n},event)" title="Abrir el documento"><span class="zic" aria-hidden="true">${isEpub(pf.name) ? '📘' : '📄'}</span><span class="zkt" translate="no">${esc(pf.name)}</span>${a ? `<small>🖍 ${a} ${a === 1 ? 'anotación' : 'anotaciones'}</small>` : ''}</button>`; });
  const S = p.shots?.length ? [`<button class="zki" data-onclick="shotMenu(event,'${p.id}')" title="Capturas de páginas web"><span class="zic" aria-hidden="true">🖼</span><span class="zkt">${p.shots.length === 1 ? 'Captura' : `${p.shots.length} capturas`}</span></button>`] : [];
  return `<tr class="rn zk"><td colspan="${span}"><div class="zkl">${[...Dd, ...S, ...N].join('')}</div></td></tr>`;
}
const zlRow = (p, from, C = tblCols().vis) => `<tr class="rw zr${SEL.has(p.id) ? ' zsel' : ''}" data-id="${p.id}" draggable="true" ${F.group ? `data-from="${from || ''}"` : ''}>${C.map(k => (ZCELL[k] || CELL[k])(p)).join('')}</tr>${ZX.has(p.id) && zlKids(p) ? zlKidsHTML(p, C.length) : ''}`;
const zlHead = () => { const C = tblCols().vis; return `<div class="zhw"><table class="tbl zl zhd">${zlCols(C)}<thead><tr>${C.map(thHTML).join('')}</tr></thead></table></div>`; };
const zlTable = (L, from) => { const C = tblCols().vis; return `<table class="tbl zl">${zlCols(C)}<tbody>${L.map(p => zlRow(p, from, C)).join('')}</tbody></table>`; };
function zlTw(id, on) { if (on === undefined) on = !ZX.has(id); const was = ZX.has(id); on ? ZX.add(id) : ZX.delete(id); if (was !== on) renderPaper(id); }
function zlAll(on) { if (on) LIST.L.forEach(p => zlKids(p) && ZX.add(p.id)); else ZX.clear(); listDraw(); }
const zlSelMark = () => document.querySelectorAll('#list tr.zr').forEach(r => r.classList.toggle('zsel', SEL.has(r.dataset.id)));
/* clic: elegir la fila; Ctrl/⌘ + clic: añadirla o quitarla de la selección; Mayús + clic: seleccionar desde la elegida hasta esta */
document.addEventListener('click', e => {
  if (e.button || viewOf() !== 'list') return;
  const el = e.target.closest?.('#list tr.zr[data-id]'); if (!el || e.target.closest('button,a,input,label,select,.chip,[data-onclick],[data-oncontextmenu]')) return;
  const id = el.dataset.id;
  if (mvOn() && !e.ctrlKey && !e.metaKey && !e.shiftKey) { KCUR = id; return openPaper(id); }   // en el móvil, un toque abre el paper (como la tarjeta)
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); toggleSel(id); }
  else if (e.shiftKey) { e.preventDefault(); getSelection?.()?.removeAllRanges?.(); const L = kItems().map(x => x.dataset.id), a = L.indexOf(KCUR), b = L.indexOf(id);
    if (a < 0) SEL.add(id); else L.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => SEL.add(i)); selDraw(); }
  else if (RP.on && rpCan() && id === RP.id && e.detail === 1 && rpAct() === 'info') return rpClear();   // con el panel derecho, otro clic en la elegida la suelta (como en las tarjetas)
  zlSelMark(); KCUR = id; kMark();
});
/* v0.67.3: si el ratón se mueve un poco al hacer clic, el navegador lo toma por un arrastre y no hay clic: soltar la fila sobre sí misma también la elige */
$('#list').addEventListener('drop', e => {
  const el = e.target.closest?.('tr.zr.drag[data-id]'); if (!el || viewOf() !== 'list' || ![...e.dataTransfer.types].includes('application/x-paper')) return;
  KCUR = el.dataset.id; kMark();
});
document.addEventListener('dblclick', e => {
  if (viewOf() !== 'list') return; const el = e.target.closest?.('#list tr.zr[data-id]');
  if (!el || e.target.closest('button,a,input,select,.chip,[data-onclick]')) return;
  getSelection?.()?.removeAllRanges?.(); openPaper(el.dataset.id);
});
/* con el tabulador, la fila cuyo título toma el foco pasa a ser la elegida: Intro la abre, como con las flechas */
document.addEventListener('focusin', e => { const t = e.target; if (!t.matches?.('#list .ztl') || !t.matches(':focus-visible')) return; const id = t.closest('[data-id]').dataset.id; if (KCUR !== id) { KCUR = id; kMark(); } });

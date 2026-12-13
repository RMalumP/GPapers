'use strict';
/* ===== GPapers para Word · ventana de búsqueda (v40.20) =====
   La abre el panel (botón «🔎 Ventana de búsqueda» o Ctrl+Alt+Mayús+C). Lee la biblioteca que el panel dejó guardada en este mismo
   origen (IndexedDB «gpw-lib:<proyecto>»), así que no necesita Google. Devuelve al panel {ids, locs, m} y el panel inserta la cita. */
const FD = {L: [], i: 0, group: [], m: 'p', st: 'apa'};
const send = o => { try { Office.context.ui.messageParent(JSON.stringify(o)); } catch (e) { console.debug('[buscar]', o); } };
const nrmF = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function parseQ() {   // «garcia 2021, 45» → texto y página
  const v = $('#q').value, i = v.lastIndexOf(','); return i > 0 && /\d/.test(v.slice(i + 1)) ? {q: v.slice(0, i).trim(), loc: v.slice(i + 1).trim().replace(/^(pp?\.|p[aá]gs?\.)\s*/i, '')} : {q: v.trim(), loc: ''};
}
function label(p) { const o = {...defSettings().export, ...db.settings.export, style: FD.st}; return citeTxt(STYLES[FD.st].inText(p, o, '').slice(-1)[0]?.t || (p.authors[0] || p.title)); }
function draw() {
  const {q} = parseQ(), W = nrmF(q).split(/\s+/).filter(Boolean);
  FD.L = db.papers.filter(p => { const h = nrmF([p.title, p.alias, p.year, p.key, ...(p.authors || [])].join(' ')); return W.every(w => h.includes(w)); })
    .sort((a, b) => (b.cited ? 1 : 0) - (a.cited ? 1 : 0) || String(a.authors[0] || a.title).localeCompare(String(b.authors[0] || b.title), 'es') || (+a.year || 0) - (+b.year || 0)).slice(0, 40);
  FD.i = Math.min(FD.i, Math.max(0, FD.L.length - 1));
  $('#list').innerHTML = FD.L.map((p, i) => `<div class="it${i === FD.i ? ' sel' : ''}" data-i="${i}"><div class="itx"><b>${esc(label(p))}</b><br><span>${esc(p.alias || p.title)}</span></div></div>`).join('') || '<p class="small">Nada con esa búsqueda.</p>';
  $('#list .sel')?.scrollIntoView({block: 'nearest'});
  const g = $('#grp'); g.hidden = !FD.group.length; g.innerHTML = FD.group.map(x => `<span class="chip">${esc(label(db.papers.find(p => p.id === x.id)))}${x.loc ? ', ' + esc(x.loc) : ''}</span>`).join(' ') + ' <small>Enter inserta el grupo</small>';
}
function pick(i, add) {
  const p = FD.L[i]; if (!p && !FD.group.length) return;
  const {loc} = parseQ(); if (p) FD.group.push({id: p.id, loc});
  if (add) { $('#q').value = ''; FD.i = 0; draw(); return; }
  const G = FD.group; FD.group = [];
  send({ids: G.map(x => x.id), locs: G.map(x => x.loc), m: document.querySelector('input[name=mode]:checked').value});
}
function start() {
  const U = new URLSearchParams(location.search), pj = U.get('pj') || 'main'; FD.m = U.get('m') || 'p';
  try { const t = localStorage.getItem('gpw-theme') || ''; document.body.classList.toggle('dark', t === 'dark' || (!t && !!matchMedia('(prefers-color-scheme: dark)').matches)); } catch (e) {}   // v40.27: como el panel
  const r = document.querySelector(`input[name=mode][value="${FD.m}"]`); if (r) r.checked = true;
  if (U.get('nc')) { document.title = 'Añadir a la bibliografía · GPapers'; $('#q').placeholder = 'Busca la obra que quieres en la bibliografía (sin citarla)'; document.querySelector('.seg').hidden = true; const h = document.querySelector('main > p.small'); if (h) h.innerHTML = '↑↓ elegir · <b>Enter</b> añadir a la bibliografía · <b>Mayús+Enter</b> elegir varias · <b>Esc</b> cerrar'; }   // v40.30
  idb('readonly', st => st.get('gpw-lib:' + pj)).catch(() => null).then(c => {
    if (!c?.w) { $('#list').innerHTML = '<p class="small">Abre primero el panel de GPapers para que lea tu biblioteca.</p>'; return; }
    const S = c.idx?.settings || {};
    db = {...c.w, papers: (c.w.papers || []).map(p => NEWF({tagIds: [], sectionIds: [], notes: [], cites: {}, authors: [], ...p})), settings: {...defSettings(), ...S, export: {...defSettings().export, ...(S.export || {})}}};
    syncTypes(db.settings.customTypes || []); syncStyles(db.settings.customStyles || [], db.settings.export);
    FD.st = STYLES[U.get('st')] ? U.get('st') : 'apa'; draw();
  });
  $('#q').oninput = () => { FD.i = 0; draw(); };
  document.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); FD.i = Math.max(0, Math.min(FD.L.length - 1, FD.i + (e.key === 'ArrowDown' ? 1 : -1))); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(FD.i, e.shiftKey); }
    else if (e.key === 'Escape') { e.preventDefault(); send({close: 1}); }
    else if (e.key === 'Tab') { e.preventDefault(); const R = [...document.querySelectorAll('input[name=mode]')], k = R.findIndex(x => x.checked); R[(k + (e.shiftKey ? R.length - 1 : 1)) % R.length].checked = true; $('#q').focus(); }
  };
  $('#list').onclick = e => { const it = e.target.closest('[data-i]'); if (it) pick(+it.dataset.i, e.shiftKey); };
  $('#q').focus();
}
if (window.Office && Office.onReady) Office.onReady(() => start()); else document.addEventListener('DOMContentLoaded', start);

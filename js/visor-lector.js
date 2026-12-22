'use strict';
/* ===== Visor de PDF como lector de papers (solo en el visor completo, de serie apagadas en el sencillo) =====
   1 · 🪪 Tarjeta de la referencia al pasar el ratón por una cita: «[12]», «[3, 5]» o un enlace a la bibliografía. Enseña la referencia y, si
       OpenAlex la reconoce (por su DOI o porque su título está en la referencia), el título, los autores, el año, la revista, las veces que se ha
       citado y el principio del resumen. «✓ Ya en tu biblioteca» con «📝 Abrir», o «➕ Añadir a GPaper»; «➜ Ir» lleva a la bibliografía.
   2 · 📑 Índice sacado del texto: si el PDF no trae índice, se arma con los títulos de sección (numerados, más grandes o los de siempre:
       Introducción, Métodos, Resultados…). Tocar uno lleva a su sitio.
   3 · 📚 Pestaña Referencias: la bibliografía del PDF, una a una, con «✓» si ya está en tu biblioteca y «➕» para añadirla.
   La bibliografía se lee una vez por PDF (las últimas páginas, desde «References», «Referencias», «Bibliografía»…). Nada se guarda. */
const LC = {gen: -1};
function lcReset() { if (LC.gen !== VW.gen) { clearTimeout(LC.hT); clearTimeout(LC.xT); Object.assign(LC, {gen: VW.gen, bib: null, bibP: null, pgP: null, toc: null, tocP: null, meta: LC.meta || new Map(), key: null, hT: 0, xT: 0, cit: null, citP: null, lkP: null, pnP: null, pn: null, many: null, stepK: null, curK: null}); lcHide(); } }
/* ---- La bibliografía del PDF: [{n, s, i, y, x}] ---- */
function lcLinks() {   // los enlaces internos del PDF (las citas que ya enlazó la revista), una vez por PDF
  lcReset(); const gen = VW.gen; return LC.lkP ||= lcLinksOf(VW.doc, VW.pages.length, async i => { const p = VW.pages[i]; p.proxy ||= await VW.doc.getPage(i + 1); return vwVp(p); }, () => gen === VW.gen).catch(() => new Map());
}
function lcBib() {
  lcReset(); if (LC.bib) return Promise.resolve(LC.bib); if (LC.bibP) return LC.bibP;
  if (!VW.doc || !VW.pages.length) return Promise.resolve([]);   // el PDF aún se está abriendo (el panel se pinta antes): sin guardar nada
  const gen = VW.gen;
  return LC.bibP = (async () => {
    const c = await rbCached(VW.src, VW.doc); if (gen !== VW.gen) return [];   // ya leída antes (js/relaciones-auto.js): mismo PDF, misma huella
    if (c) return LC.bib = c.refs;
    const links = await lcLinks(); if (gen !== VW.gen) return [];
    const L = await lcBibRead(VW.pages.length, i => vxCols(VW.pages[i]), () => gen === VW.gen, links);
    if (gen !== VW.gen) return [];
    LC.pgP = lcBibPages(L, gen);   // después, sin esperar: en qué páginas se cita cada una, y se guarda (js/relaciones-auto.js)
    return LC.bib = L;
  })();
}
async function lcBibPages(L, gen) {
  const src = VW.src, doc = VW.doc, alive = () => gen === VW.gen; if (src?.kind !== 'paper' || !doc) return;
  const name = vwHolders()[0]?.name || '';
  if (L.length) { const pages = await rbPagesOf(pdfKey(src.id, src.n || 1), name, doc, alive).catch(() => null); if (!alive() || !pages) return; rbCalls(L, pages, Math.min(...L.map(r => r.i))); }
  await rbPut(src, name, doc.fingerprints?.[0], L);
  if (alive() && VW.tab === 'refs' && VW.side) vwSideDraw();
}
function lcMissing(L) {   // en una bibliografía numerada, los números que faltan (hasta el último)
  const ns = L.map(r => r.n).filter(n => n != null); if (ns.length < 3) return []; const have = new Set(ns), max = Math.max(...ns), out = [];
  for (let k = 1; k <= max && out.length < 50; k++) if (!have.has(k)) out.push(k); return out;
}

/* ---- Lo que sabe OpenAlex de una referencia (solo si es la misma: su DOI, o su título está dentro de la referencia) ---- */
async function lcMeta(s) {
  const k = s.slice(0, 300); if (LC.meta.has(k)) return LC.meta.get(k);
  const d = vxDoiIn(s), q = s.replace(/https?:\/\/\S+/g, ' ').replace(/^\s*(\[\d+\]|\d+\.)\s*/, '').slice(0, 260);
  const P = (async () => {
    try {
      const r = await fetch(d ? `https://api.openalex.org/works/doi:${encodeURIComponent(d)}` : `https://api.openalex.org/works?per_page=3&search=${encodeURIComponent(q)}`); if (!r.ok) return null;
      const j = await r.json(), n = ' ' + normTitle(s) + ' ';
      const w = d ? j : (j.results || []).find(x => { const t = normTitle(x.display_name || x.title || ''); return t.length >= 12 && n.includes(' ' + t + ' '); });
      if (!w || !(w.display_name || w.title)) return null;
      let ab = ''; const ii = w.abstract_inverted_index;
      if (ii && typeof ii === 'object') { const A = []; for (const [word, pos] of Object.entries(ii)) for (const p of pos || []) if (p < 120) A[p] = word; ab = A.filter(Boolean).join(' '); }
      return {t: String(w.display_name || w.title), au: (w.authorships || []).map(a => a.author?.display_name).filter(Boolean), y: w.publication_year || '', v: w.primary_location?.source?.display_name || '',
        c: +w.cited_by_count || 0, oa: !!w.open_access?.is_oa, doi: normDoi(w.doi), ab};
    } catch (e) { return null; }
  })();
  LC.meta.set(k, P); return P;
}

/* ===== 1 · Tarjeta al pasar el ratón ===== */
function lcHover(e) {
  if (e.pointerType !== 'mouse' || e.buttons || VW.mode !== 'sel' || !vfOn('card') || !VW.doc) return;
  clearTimeout(LC.hT); const x = e.clientX, y = e.clientY; LC.hT = setTimeout(() => lcHoverAt(x, y), 420);
}
/* La tarjeta y la pestaña Referencias sirven para el PDF y para el EPUB (js/epub-citas.js): de cuál de los dos es lo que se ve */
const lcX = () => EP.open ? {ep: true, bib: EC.gen === EP.gen ? EC.bib : null, by: EC.by, n: EC.n, src: EP.src, side: '#epSide', draw: epSideDraw} : {ep: false, bib: LC.bib, by: LC.cit?.by, n: LC.cit?.n || 0, src: VW.src, side: '#vwSide', draw: vwSideDraw};
const lcHost = () => $(EP.open ? '#ep' : '#vw');
function lcCardEl() {
  let c = $('#lcCard'); if (c) { if (c.parentElement !== lcHost()) lcHost().append(c); return c; }
  c = document.createElement('div'); c.id = 'lcCard'; c.className = 'vwfloat vwpop lccard'; c.hidden = true; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Referencia');
  c.addEventListener('pointerenter', () => clearTimeout(LC.xT)); c.addEventListener('pointerleave', () => lcHideSoon());
  lcHost().append(c); return c;
}
function lcHide() { const c = $('#lcCard'); if (c && !c.hidden) { c.hidden = true; c.innerHTML = ''; } LC.key = null; LC.cur = null; }
function lcHideSoon() { clearTimeout(LC.xT); LC.xT = setTimeout(lcHide, 350); }
function lcBracketAt(x, y) {   // «[12]» o «[3, 5–7]» bajo el ratón, en la capa de texto: {n, R}
  const el = document.elementFromPoint(x, y); if (!el || !el.closest?.('#vw .textLayer')) return null;
  let node = null, off = 0;
  if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(x, y); node = c?.offsetNode; off = c?.offset || 0; }
  else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); node = r?.startContainer; off = r?.startOffset || 0; }
  if (!node || node.nodeType !== 3) return null; const s = node.textContent || '';
  for (const m of s.matchAll(/\[(\d{1,4}(?:\s*[,;–-]\s*\d{1,4})*)\]/g)) {
    if (off < m.index || off > m.index + m[0].length) continue;
    let n = null; for (const k of m[1].matchAll(/\d{1,4}/g)) { const a = m.index + 1 + k.index; if (n == null || off >= a) n = +k[0]; }   // el número bajo el ratón (o el primero)
    const rg = document.createRange(); rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length); return {n, R: rg.getBoundingClientRect()};
  }
  return null;
}
function lcAuthYearAt(x, y) {   // v0.41: «García (2020)», «(García y López, 2020)», «García et al., 2020a» bajo el ratón: {sur, y, lbl, R}
  const el = document.elementFromPoint(x, y), sp = el?.closest?.('#vw .textLayer span'); if (!sp) return null;
  const sib = [sp.previousElementSibling?.previousElementSibling, sp.previousElementSibling, sp, sp.nextElementSibling, sp.nextElementSibling?.nextElementSibling].filter(Boolean);
  let s = '', a = 0; for (const e of sib) { if (e === sp) a = s.length; s += (e.textContent || '') + ' '; }
  const z = a + (sp.textContent || '').length, rx = /([\p{Lu}][\p{L}'’-]{2,})(?:\s+(?:et\s+al\.?|y\s+col\.?|(?:y|and|&|e)\s+[\p{Lu}][\p{L}'’-]+))?,?\s*\(?\s*((?:1[5-9]|20)\d{2})[a-z]?\)?/gu;
  for (const m of s.matchAll(rx)) { if (m.index + m[0].length < a || m.index > z) continue;
    return {sur: norm(m[1]).replace(/[^a-z'’-]/g, ''), y: m[2], lbl: m[0].replace(/[()]/g, '').trim(), R: sp.getBoundingClientRect()}; }
  return null;
}
function lcAuthYearRef(L, ay) {   // la entrada de la bibliografía con ese primer autor y ese año
  return L.find(r => { const t = r.s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''), first = norm(t.split(/[,(]/)[0]).trim().split(/\s+/).pop()?.replace(/[^a-z'’-]/g, ''); return first === ay.sur && new RegExp('\\b' + ay.y + '[a-z]?\\b').test(t); }) || null;
}
async function lcHoverAt(x, y, force) {
  lcReset(); const c = $('#lcCard'); if (!force && c && !c.hidden && c.matches(':hover')) return;
  let s = '', go = null, R = null, lbl = '';
  const ct = lcCiteAt(x, y); if (ct) { const k = 'C' + ct.p.i + ':' + Math.round(ct.c.x0) + ':' + Math.round(ct.c.y0); if (LC.key === k && c && !c.hidden) { clearTimeout(LC.xT); return; } return lcCiteCard(ct); }   // v0.42: las citas ya encontradas (también los volados)
  const h = lnAt(x, y);
  if (h?.l.dest) {
    const t = await lnDest(h.l.dest); if (!t) return;
    const k = 'L' + t.i + ':' + Math.round(t.y); if (LC.key === k) return;
    try { s = await vxRefText(VW.pages[t.i], t); } catch (e) { return; }
    if (!vxIsRef(s)) return; go = t; R = lnRect(h.p, h.l.r); LC.key = k; const n = lcNum(s); lbl = n != null ? `[${n}]` : '';
  } else {
    const b = lcBracketAt(x, y), ay = !b && lcAuthYearAt(x, y); if (!b && !ay) { if (c && !c.hidden) lcHideSoon(); return; }
    const k = b ? 'N' + b.n : 'A' + ay.sur + ay.y; if (LC.key === k && c && !c.hidden) { clearTimeout(LC.xT); return; }
    const L = await lcBib(), r = b ? L.find(e => e.n === b.n) : lcAuthYearRef(L, ay); if (!r) return;
    s = r.s; go = {i: r.i, x: r.x, y: Math.max(0, r.y - 4)}; R = (b || ay).R; LC.key = k; lbl = b ? `[${b.n}]` : `(${ay.lbl})`;
  }
  clearTimeout(LC.xT); lcShow(s, go, R, lbl);
}
function lcShow(s, go, R, lbl) {
  const c = lcCardEl(), key = LC.key, have = vxRefHave(s); LC.cur = {s, go, have: have?.id || null};
  const body = `<p class="lcraw">${esc(s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''))}</p>`;
  c.innerHTML = `<div class="vwpoph"><span class="vwk">❝ Referencia ${esc(lbl)}</span><button class="vwib" data-onclick="lcHide()" aria-label="Cerrar">✕</button></div>
    <div class="lcb">${body}</div><div class="row vwpopb">${have ? `<span class="vxrefok" title="${esc(have.title || '')}">✓ Ya en tu biblioteca</span><button data-onclick="lcOpen()">📝 Abrir</button>`
      : vfOn('refadd') ? `<button data-onclick="lcAdd()">➕ Añadir a GPaper</button>` : ''}<button data-onclick="lcGo()" title="Ir a la referencia en la bibliografía">➜ Ir</button></div>
    <div class="row vwpopb lcweb"><span>🔎</span>${lcWebHtml('lcCardWeb')}${vxDoiIn(s) ? `<button data-onclick="lcCardWeb('doi')">↗ DOI</button>` : ''}<button data-onclick="lcCardWeb('copy')" title="Copiar la referencia">📋</button></div>`;
  c.hidden = false; lnPlace(c, R, lcHost());
  lcMeta(s).then(m => {
    if (!m || LC.key !== key || c.hidden) return; LC.cur.doi = m.doi;
    const au = m.au.length > 3 ? m.au.slice(0, 3).join(', ') + ' y otros' : m.au.join(', ');
    c.querySelector('.lcb').innerHTML = `<b class="lct">${esc(m.t)}</b><div class="lca">${esc([au, m.y, m.v].filter(Boolean).join(' · '))}</div>`
      + (m.ab ? `<p class="lcab">${esc(m.ab.length > 300 ? m.ab.slice(0, 300).replace(/\s+\S*$/, '') + '…' : m.ab)}</p>` : '')
      + `<small class="lcm">${[m.c ? `Citado ${m.c.toLocaleString(uiLoc())} ${m.c === 1 ? 'vez' : 'veces'}` : '', m.oa ? '🔓 Acceso abierto' : ''].filter(Boolean).join(' · ') || 'Datos de OpenAlex'}</small>`;
    lnPlace(c, R, lcHost());
  });
}
function lcOpen() { const id = LC.cur?.have; lcHide(); if (id && db.papers.some(p => p.id === id)) openPaper(id); }
function lcAdd() { const r = LC.cur; if (!r) return; VX.ref = {s: r.doi && !vxDoiIn(r.s) ? r.s + ' https://doi.org/' + r.doi : r.s, have: null}; lcHide(); vxRefAdd(); }
function lcGo() { const g = LC.cur?.go; lcHide(); if (g?.el) ecGo(g.el); else if (g) lnGo(g); }

/* ===== 2 · Índice sacado del texto (PDF sin índice) ===== */
const LC_SEC = /^(abstract|resumen|summary|introduc|background|antecedentes|related work|trabajos? relacionados|methods?\b|methodology|metodolog|m[eé]todos?|materials?|materiales|results?\b|resultados|discussion|discusi[oó]n|conclusi|acknowledg|agradecim|references?|bibliograf|referencias|appendix|ap[eé]ndice|anexo|limitations|limitaciones|future work)/i;
function lcToc() {
  lcReset(); if (LC.toc) return Promise.resolve(LC.toc); if (LC.tocP) return LC.tocP;
  const gen = VW.gen;
  return LC.tocP = (async () => {
    const N = Math.min(VW.pages.length, 80), all = [];
    for (let i = 0; i < N; i++) { const L = await vxLines(VW.pages[i]); if (gen !== VW.gen) return []; L.forEach(l => all.push({...l, i})); if (i % 4 === 3) await vxSleep(); }
    if (!all.length) return LC.toc = [];
    const H = all.map(l => l.h).sort((a, b) => a - b), med = H[Math.floor(H.length / 2)] || 10;
    const seen = new Map(); for (const l of all) { const k = l.s.toLowerCase(); seen.set(k, (seen.get(k) || new Set()).add(l.i)); }   // cabeceras y pies que se repiten: fuera
    const out = []; let inRefs = false;
    for (const l of all) {
      const s = l.s, w = s.split(/\s+/).length; if (s.length < 3 || s.length > 90 || !/\p{L}{2}/u.test(s) || seen.get(s.toLowerCase()).size > 2) continue;
      const num = /^(\d{1,2}(?:\.\d{1,2}){0,3}|[IVX]{1,4})\.?\s+\p{Lu}/u.exec(s), named = LC_SEC.test(s.replace(/^(\d+(\.\d+)*|[IVX]+)\.?\s+/, '')) && w <= 6, big = l.h >= med * 1.25 && w <= 14;
      const ok = (num && !inRefs && w <= 10 && !/[,;]|\(\d{4}/.test(s) && !/[.:]$/.test(s) && l.h >= med * .95) || (named && l.h >= med * .95 && !/[.,;]$/.test(s)) || (big && !/[,;]$/.test(s));
      if (!ok) continue;
      if (out.length && out.at(-1).i === l.i && Math.abs(out.at(-1).y - l.y0) < l.h * 1.6 && out.at(-1).h === Math.round(l.h)) { out.at(-1).t += ' ' + s; continue; }   // un título en dos líneas
      if (LC_REFH.test(s.replace(/^(\d+|[IVX]+)\.?\s+/, ''))) inRefs = true; else if (LC_END.test(s)) inRefs = false;
      out.push({t: s, i: l.i, y: Math.max(0, l.y0 - 6), h: Math.round(l.h), d: num && /\./.test(num[1]) ? num[1].split('.').filter(Boolean).length - 1 : 0});
      if (out.length >= 200) break;
    }
    return LC.toc = out;
  })();
}
async function lcTocDraw(box) {
  box.innerHTML = '<p class="empty">Este PDF no trae índice: buscando los títulos de sección…</p>';
  const L = await lcToc(); if (!box.isConnected) return;
  box.innerHTML = L.length ? `<p class="lcnote">Sacado de los títulos del texto (el PDF no trae índice).</p><ul>${L.map((x, k) => `<li><button class="vwtl" style="--d:${Math.min(3, x.d)}" data-onclick="lcTocGo(${k})"><span>${esc(x.t)}</span><small>${x.i + 1}</small></button></li>`).join('')}</ul>`
    : `<p class="empty">Este PDF no trae índice ni he encontrado títulos de sección. <button data-onclick="vwTab('th')">▦ Ver las páginas</button></p>`;
}
function lcTocGo(k) { const x = LC.toc?.[k]; if (!x) return; vxShowH(x.i, x.y); if (vwMv()) vwSide(false); }

/* ===== 3 · Pestaña Referencias ===== */
VW_TABS.push(['refs', '📚 Referencias']);
async function lcRefsDraw(s, head) {
  s.innerHTML = `${head}<div class="vwsl lcrefs"><p class="empty">Leyendo la bibliografía…</p></div>`;
  const ep = EP.open;
  if (!ep && VW.open && (!VW.doc || !VW.pages.length)) { const gen = VW.gen; setTimeout(() => { if (gen === VW.gen && VW.side && VW.tab === 'refs') vwSideDraw(); }, 700); return; }   // el PDF aún se está abriendo
  if (ep) { const gen = EP.gen; if (!EP.secs.length) return; await ecCitesP(); if (gen !== EP.gen) return; }
  const L = ep ? EC.bib || [] : await lcBib(), box = s.querySelector('.lcrefs'), X = lcX(); if (!box || X.ep !== ep || (ep ? EP : VW).tab !== 'refs') return;
  if (!L.length) { box.innerHTML = ep ? '<p class="empty">No he encontrado la bibliografía de este EPUB (busco un título como «References», «Referencias» o «Bibliografía»).</p>' : '<p class="empty">No he encontrado la bibliografía de este PDF (busco un título como «References», «Referencias» o «Bibliografía» en las últimas páginas).</p>'; return; }
  if (!ep && vfOn('cites') && !LC.cit && !LC.citP) lcCitesSoon();
  const H = L.map(r => relMatch(r.s)), nH = H.filter(Boolean).length, P = vfOn('relpdf') && X.src?.kind === 'paper' ? db.papers.find(p => p.id === X.src.id) : null;   // v0.41: con «Relaciones desde el PDF», cada una se enlaza como «cita a»
  const lk = h => !!P && !!h && (P.refTo || []).includes(h.p.id), can = h => !!P && !!h && h.p.id !== P.id, nNot = new Set(H.filter(h => can(h) && !lk(h)).map(h => h.p.id)).size;
  const miss = ep && new Set(L.map(r => r.z)).size > 1 ? [] : lcMissing(L), by = X.by, tot = miss.length ? L.length + miss.length : 0;
  box.innerHTML = `<div class="lcq"><input type="search" placeholder="Filtrar: autor, año, palabra…" aria-label="Filtrar las referencias" value="${esc(LC.q || '')}" data-oninput="lcRefQ(this.value)"><small class="lcqn"></small></div>`
    + `<p class="lcnote">${tot ? `${L.length} de ${tot} referencias · <span class="lcmiss" title="Números que no he sabido leer: siguen en el documento, pero no aquí">faltan ${miss.length > 8 ? miss.slice(0, 8).join(', ') + '…' : miss.join(', ').replace(/, (\d+)$/, `${isEn() ? ' and' : ' y'} $1`)}</span>` : `${L.length} referencias`} · ${nH} ya en tu biblioteca${P && nH ? nNot ? ` · <button class="lclinkall" data-onclick="lcLinkAll()" title="Este paper «cita a» los de tu biblioteca que están en su bibliografía (Relaciones)">🔗 Enlazar ${nNot === 1 ? '1' : nNot} como «cita a»</button>` : ' · todas enlazadas 🔗' : ''}${X.n ? ` · ${X.n} citas en el texto · <button class="lclinkall" data-onclick="lcMarkSet(${lcMarkOn() ? 0 : 1})" title="Sin marcar siguen funcionando: clic para ir a la referencia, clic derecho para verla">${lcMarkOn() ? '🔵 Quitar el azul' : '🔵 Marcarlas en azul'}</button>` : ''}</p>` + L.map((r, k) => { const h = H[k], v = by?.get(k);
    return `<div class="vwi lcref" data-k="${k}" style="--c:${h ? h.cf === 'alta' ? '#5fd068' : '#e0b400' : 'var(--bd)'}">
      <button class="lcrt" data-onclick="lcRefGo(${k})" title="Ir a la referencia"><small>${r.n != null ? `[${r.n}] · ` : ''}${ep ? 'cap.' : 'p.'} ${r.i + 1}${r.pg?.length ? ` · citada en ${ep ? 'cap.' : 'p.'} ${r.pg.slice(0, 6).join(', ')}${r.pg.length > 6 ? '…' : ''}` : ''}</small><span class="vwit">${esc(r.s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''))}</span></button>
      <div class="lcrb">${v?.length ? `<span class="lcsteps"><button class="lcra" data-onclick="lcCiteStep(${k},-1)" title="Cita anterior en el texto" aria-label="Cita anterior">‹</button><small class="lcst" title="Veces que se cita en el texto">${v.length}×</small><button class="lcra" data-onclick="lcCiteStep(${k},1)" title="Siguiente cita en el texto" aria-label="Siguiente cita">›</button></span>` : ''}<button class="lcra" data-onclick="lcRefWeb(event,${k})" title="Búsqueda rápida: Google Académico, PubMed, Google, CrossRef…" aria-label="Buscar la referencia">🔎</button>
      ${h ? `<button class="lcra ok" data-onclick="lcRefOpen(${k})" title="${esc(h.p.title || '')}${h.cf === 'media' ? ` · emparejamiento dudoso (${esc(h.why)})` : ''}">✓${h.cf === 'media' ? '?' : ''} Abrir</button>${can(h) ? `<button class="lcra lcl${lk(h) ? ' on' : ''}" aria-pressed="${lk(h)}" data-onclick="lcLink(${k})" title="${lk(h) ? 'Enlazado: este paper «cita a» ese. Pulsa para quitarlo' : 'Enlazar: este paper «cita a» ese (Relaciones)'}">🔗</button>` : ''}` : vfOn('refadd') ? `<button class="lcra" data-onclick="lcRefAdd(${k})" title="Buscarla y añadirla a GPaper">➕</button>` : ''}</div></div>`; }).join('');
  if (LC.q) lcRefQ(LC.q);
}
function lcLink(k) {   // enlazar o quitar «cita a» desde la pestaña Referencias (lo quitado no se vuelve a proponer)
  const X = lcX(), r = X.bib?.[k], h = r && relMatch(r.s), P = X.src?.kind === 'paper' && db.papers.find(p => p.id === X.src.id); if (!h || !P || h.p.id === P.id) return;
  if ((P.refTo || []).includes(h.p.id)) { relUnlink(P.id, h.p.id, 'ref'); rnAdd(P, 'ref', h.p.id); toast('Relación quitada.', [{t: 'Deshacer', fn: undo}], 4000); }
  else relLink(P.id, h.p.id, 'ref', {o: 'pdf', cf: h.cf, pg: r.pg});
  markDirty(); if (VW.dock) render(); else RENDER_VW = true; X.draw();
}
function lcLinkAll() {
  const X = lcX(), P = X.src?.kind === 'paper' && db.papers.find(p => p.id === X.src.id); if (!P || !X.bib) return; let n = 0;
  for (const r of X.bib) { const h = relMatch(r.s); if (h && h.p.id !== P.id && relLink(P.id, h.p.id, 'ref', {o: 'pdf', cf: h.cf, pg: r.pg})) n++; }
  if (!n) return; markDirty(); if (VW.dock) render(); else RENDER_VW = true; X.draw(); toast(`${n === 1 ? 'Enlazada 1 relación' : `Enlazadas ${n} relaciones`} «cita a».`, [{t: 'Deshacer', fn: undo}], 6000);
}
function lcRefGo(k) { const X = lcX(), r = X.bib?.[k]; if (!r) return; if (X.ep) { ecGo(r.el); if (vwMv()) epSideClose(); return; } vxShowH(r.i, Math.max(0, r.y - 4)); if (vwMv()) vwSide(false); }
function lcRefOpen(k) { const r = lcX().bib?.[k], p = r && vxRefHave(r.s); if (p) openPaper(p.id); }
function lcRefAdd(k) { const r = lcX().bib?.[k]; if (!r) return; VX.ref = {s: r.s, have: null}; vxRefAdd(); }

/* ===== 4 · Citas del texto como enlaces (v0.42; v0.45: con los enlaces del propio PDF y citas partidas entre dos líneas) =====
   Se buscan con lcCitesRead (js/visor-citas.js). Solo cuenta lo que lleva a una entrada de la bibliografía.
   Clic: va a la referencia (con «↩ Volver»). Clic derecho o, con el dedo, un toque: la tarjeta de la referencia. */
function lcCitReset() { LC.cit = null; LC.citP = null; LC.lkP = null; document.querySelectorAll('#vw .lccites').forEach(e => e.remove()); }
async function lcCites() {   // todas las citas del texto: {pages: Map(i → [{x0, y0, x1, y1, ks: [índices en LC.bib], lbl, kd}]), by: Map(k → [{i, y}])}
  lcReset(); if (LC.cit) return LC.cit; if (LC.citP) return LC.citP; if (!VW.doc || !VW.pages.length) return null;
  const gen = VW.gen;
  return LC.citP = (async () => {
    const L = await lcBib(); if (gen !== VW.gen) return null;
    const links = await lcLinks(); if (gen !== VW.gen) return null;
    const C = await lcCitesRead(VW.pages.length, i => vxCols(VW.pages[i]), L, {links, alive: () => gen === VW.gen, sleep: vxSleep}); if (!C) return null;
    const pages = C.pages, by = lcBy(pages);
    await LC.pgP; if (gen !== VW.gen) return null;   // las páginas de «[n]» (rbCalls) primero: luego se suman las de aquí
    for (const [k, v] of by) { v.sort((a, b) => a.i - b.i || a.y - b.y); const r = L[k]; if (r) r.pg = [...new Set([...(r.pg || []), ...v.map(x => x.i + 1)])].sort((a, b) => a - b); }
    return LC.cit = {pages, by, kinds: C.kinds, n: [...pages.values()].reduce((s, x) => s + x.filter(c => !c.cont).length, 0)};
  })();
}
function lcCitesSoon() {   // al abrir el PDF (visor completo): buscar las citas sin estorbar y pintarlas
  if (!VW.doc || !vfOn('cites') && !vfOn('cite')) return; const gen = VW.gen;
  setTimeout(async () => { if (gen !== VW.gen) return; const C = await lcCites().catch(e => { console.debug('[citas]', e); return null; }); if (!C || gen !== VW.gen) return; lcPagesP(); lcFullSoon(gen); if (vfOn('cite')) citarJs().catch(() => {}); if (!vfOn('cites')) return;
    for (const p of VW.pages) if (p.tl) lcPaint(p); if (VW.side && VW.tab === 'refs') vwSideDraw();
    await LC.pgP; if (C.n && VW.src?.kind === 'paper' && gen === VW.gen) rbPut(VW.src, vwHolders()[0]?.name || '', VW.doc.fingerprints?.[0], LC.bib);   // con las páginas de los volados y «(n)»
  }, 1500);
}
/* ---- Para «❝ Copiar con su cita» (js/citar.js): la página impresa y los autores que cita un trozo del texto (v0.45) ---- */
function lcPagesP() {   // los números de página impresos, una vez por PDF: las etiquetas del propio PDF o los que salen arriba o abajo de cada página
  lcReset(); const gen = VW.gen; return LC.pnP ||= (async () => {
    let lab = null; try { lab = await VW.doc.getPageLabels(); } catch (e) {} if (lab && lab.every((x, i) => x === String(i + 1))) lab = null;
    const off = await lcPageOff(VW.pages.length, i => vxCols(VW.pages[i]), vwPaper()?.pages).catch(() => null); if (gen === VW.gen) LC.pn = {lab, off};
  })();
}
async function lcFullSoon(gen) {   // con las citas y las páginas ya leídas: la lista de anotaciones y el menú abierto, al día (las antiguas no llevaban la página impresa ni a quién citan)
  await lcPagesP(); for (const i of new Set(vwAnns().filter(a => a.k === 'hl' && a.t && !a.sc).map(a => a.p))) { const p = VW.pages[i]; if (gen !== VW.gen) return; if (p && !p.proxy) { vwAnnFetch(p); await p.annGet; } }
  if (gen !== VW.gen || !vwAnns().length) return; if (VW.side && VW.tab === 'ann') vwSideDraw(); if (rdFloat(VW)) rdCite(VW);
}
function lcPg(i) {   // la página que se cita: la impresa, si se sabe; si no, la del archivo
  const n = LC.gen === VW.gen && LC.pn, l = n && n.lab?.[i]; if (n && n.off != null && i + 1 + n.off > 0) return String(i + 1 + n.off);
  return l && /^(\d{1,6}|[ivxlcdm]{1,8}|[A-Z]?-?\d{1,5})$/i.test(l) ? l : String(i + 1);
}
function lcInside(parts) {   // las citas que caen dentro de unos rectángulos [{p, q}] (o justo detrás del último) → [{w, y, r, lbl, kd, bf, gt, ks, after}]
  const C = LC.gen === VW.gen && LC.cit; if (!C) return []; const out = [], add = (c, after) => { for (const k of c.ks) out.push({...lcRefWho(LC.bib[k], c), lbl: c.lbl, kd: c.kd, k, ...(c.gt ? {bf: c.bf, gt: c.gt} : {}), ...(after ? {after: true} : {})}); };
  parts.forEach((x, n) => { const p = VW.pages[x.p], v = p && vwVp(p); if (!v) return; const R = [];
    for (let j = 0; j + 3 < x.q.length; j += 4) { const [a, b, c, d] = v.convertToViewportRectangle(x.q.slice(j, j + 4)); R.push({x0: Math.min(a, c), y0: Math.min(b, d), x1: Math.max(a, c), y1: Math.max(b, d)}); }
    const L = (C.pages.get(x.p) || []).filter(c => !c.cont), ins = c => { const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2; return R.some(r => cx > r.x0 - 1 && cx < r.x1 + 1 && cy > r.y0 - 3 && cy < r.y1 + 3); }, IN = L.filter(ins); IN.forEach(c => add(c));
    if (n < parts.length - 1 || !R.length) return;
    let r = R.reduce((a, b) => b.y0 > a.y0 + 3 || Math.abs(b.y0 - a.y0) <= 3 && b.x1 > a.x1 ? b : a), h = r.y1 - r.y0;   // detrás: «…mejora (Smith, 2010)», «…mejora.¹²», si empieza justo donde acaba el subrayado
    const col = VX.cols.get(x.p)?.find(b => b.lines.some(l => l.y0 < r.y1 - 2 && l.y1 > r.y0 + 2 && l.x0 < r.x1 && l.x1 > r.x0)), li = col ? col.lines.findIndex(l => l.y0 < r.y1 - 2 && l.y1 > r.y0 + 2 && l.x0 < r.x1 && l.x1 > r.x0) : -1, nx = li >= 0 && r.x1 > col.lines[li].x1 - h * 1.2 ? col.lines[li + 1] : null;
    for (let k = 0, x1 = r.x1; k < 6; k++) { const c = L.find(c => !IN.includes(c) && (c.y0 < r.y1 - 1 && c.y1 > r.y0 - 2 && c.x0 > x1 - 2 && c.x0 - x1 < h * 1.1 || nx && !k && c.y0 < nx.y1 - 1 && c.y1 > nx.y0 && c.x0 - nx.x0 < h && c.x0 > nx.x0 - 2)); if (!c || c.kd === 'ay' && /\(/.test(c.lbl)) break; IN.push(c); add(c, true); x1 = c.x1; if (c.y0 > r.y1 - 1) r = {...r, y0: c.y0, y1: c.y1}; }
  });
  return out;
}
const lcRefWho = (r, c) => { const W = lcWho(r.s), l = c?.kd === 'ay' && !/^\d{4}/.test(c.lbl) ? lcWhoLbl(c.lbl) : null, h = c?.kd === 'ay' ? null : vxRefHave(r.s), L = h ? pAuthP(h).map(a => a.l) : [];   // el nombre: como está en el texto, el de tu biblioteca o el de la referencia
  return {w: l?.w || (L.length ? L.length > 2 ? L[0] + ' et al.' : L.join(' y ') : W.w), y: l?.y || W.y || String(h?.year || ''), r: W.r}; };
function lcFill(parts) {   // lo que se guarda con un subrayado nuevo, si las citas ya están leídas: la página impresa y el autor al que cita (lo usan «❝», las notas y el complemento de Word)
  if (LC.gen !== VW.gen || !LC.cit || !vfOn('cite')) return () => ({}); const L = lcInside(parts), c = L.find(x => !x.after) || L[0], sc = c?.w ? {w: c.w.slice(0, 200), y: c.y, ...(c.r ? {r: c.r} : {})} : null;
  return x => { const pg = lcPg(x.p); return {...(pg !== String(x.p + 1) ? {pg} : {}), ...(sc ? {sc} : {})}; };
}
const LC_MARK_K = 'gp-vw-cites';   // v0.42.1: marcar las citas en azul ('1', de serie) o no ('0'); en este dispositivo
const lcMarkOn = () => { try { return localStorage.getItem(LC_MARK_K) !== '0'; } catch (e) { return true; } };
function lcMarkSet(on) { try { localStorage.setItem(LC_MARK_K, on ? '1' : '0'); } catch (e) {} lcMarkApply(); if (EP.open ? EP.side && EP.tab === 'refs' : VW.side && VW.tab === 'refs') lcX().draw(); toast(on ? 'Citas marcadas en azul.' : 'Citas sin marcar (siguen funcionando).', [], 1600); }
function lcMarkApply() { for (const d of ['#vw', '#ep']) $(d)?.classList.toggle('lcoff', !lcMarkOn()); }
function lcPaint(p) {   // las citas de una página, subrayadas (no reciben el ratón: el clic se mira por coordenadas)
  lcMarkApply(); p.el.querySelector('.lccites')?.remove(); const L = vfOn('cites') && LC.gen === VW.gen && LC.cit?.pages.get(p.i); if (!L?.length) return;
  const d = document.createElement('div'); d.className = 'lccites'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = L.map(c => { const st = `left:${vwPx(c.x0)};top:${vwPx(c.y0)};width:${vwPx(c.x1 - c.x0)};height:${vwPx(c.y1 - c.y0)}`; return `<i class="lcciteu" style="${st}"></i><i class="lccite ${c.kd}" style="${st}"></i>`; }).join('');   // el fondo y la raya, y encima el azul del texto
  p.el.append(d);
}
function lcCiteAt(x, y) {   // la cita del texto bajo un punto de la pantalla: {p, c}
  if (!vfOn('cites') || LC.gen !== VW.gen || !LC.cit) return null; const p = vwPageAt(x, y), L = p && LC.cit.pages.get(p.i); if (!L) return null;
  const b = p.el.getBoundingClientRect(), k = b.width / p.w, px = (x - b.left) / k, py = (y - b.top) / k, m = (tsWant() ? 5 : 1.5) / Math.max(.3, k);
  const c = L.filter(c => px >= c.x0 - m && px <= c.x1 + m && py >= c.y0 - m && py <= c.y1 + m).sort((a, c2) => Math.abs((a.x0 + a.x1) / 2 - px) - Math.abs((c2.x0 + c2.x1) / 2 - px))[0];
  return c ? {p, c} : null;
}
function lcCiteR(h) { const b = h.p.el.getBoundingClientRect(), k = b.width / h.p.w, c = h.c; return {left: b.left + c.x0 * k, top: b.top + c.y0 * k, right: b.left + c.x1 * k, bottom: b.top + c.y1 * k, width: (c.x1 - c.x0) * k, height: (c.y1 - c.y0) * k}; }
function lcCiteGo(h) { const r = LC.bib?.[h.c.ks[0]]; if (!r) return; lcHide(); lnGo({i: r.i, x: r.x, y: Math.max(0, r.y - 4)}); }
async function lcCiteCard(h) {   // la tarjeta de una cita (una referencia o varias: «10–14»)
  const L = await lcBib(), R = lcCiteR(h), ks = h.c.ks.filter(k => L[k]); if (!ks.length) return;
  LC.key = 'C' + h.p.i + ':' + Math.round(h.c.x0) + ':' + Math.round(h.c.y0); clearTimeout(LC.xT);
  const lbl = h.c.kd === 'ay' ? `(${h.c.lbl.replace(/[()]/g, '').trim()})` : `[${h.c.lbl}]`;
  if (ks.length === 1) { const r = L[ks[0]]; LC.curK = ks[0]; return lcShow(r.s, {i: r.i, x: r.x, y: Math.max(0, r.y - 4)}, R, lbl); }
  lcShowMany(L, ks, R, lbl);
}
function lcShowMany(L, ks, R, lbl) {   // varias referencias en una cita: «10–14»
  const c = lcCardEl(); LC.cur = null; LC.many = ks;
  c.innerHTML = `<div class="vwpoph"><span class="vwk">❝ ${ks.length} referencias ${esc(lbl)}</span><button class="vwib" data-onclick="lcHide()" aria-label="Cerrar">✕</button></div>
    <div class="lcb lcmany">${ks.map((k, j) => `<button class="lcmr" data-onclick="lcManyGo(${j})" title="Ir a la referencia"><b>${L[k].n != null ? L[k].n + '.' : ''}</b> ${esc(L[k].s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, '').slice(0, 220))}</button>`).join('')}</div>`;
  c.hidden = false; lnPlace(c, R, lcHost());
}
function lcManyGo(j) { const k = LC.many?.[j], X = lcX(), r = k != null && X.bib?.[k]; lcHide(); if (r && X.ep) ecGo(r.el); else if (r) lnGo({i: r.i, x: r.x, y: Math.max(0, r.y - 4)}); }
function lcTap(x, y, kind) {   // un clic o un toque en la página: si cae en una cita, la usa (devuelve true)
  const h = lcCiteAt(x, y); if (!h) return false;
  if (VW.auto && !VW.autoPaused) vwAutoPause(true);
  if (kind === 'mouse') lcCiteGo(h); else lcCiteCard(h);
  return true;
}
function lcCtx(e) {   // clic derecho: la tarjeta de la cita o del enlace a la bibliografía
  if (VW.mode !== 'sel' || !VW.doc || e.target.closest?.('input, textarea')) return;
  const h = lcCiteAt(e.clientX, e.clientY); if (h) { e.preventDefault(); clearTimeout(LC.hT); return lcCiteCard(h); }
  if (lnAt(e.clientX, e.clientY)?.l.dest || lcBracketAt(e.clientX, e.clientY) || lcAuthYearAt(e.clientX, e.clientY)) { e.preventDefault(); clearTimeout(LC.hT); LC.key = null; lcHoverAt(e.clientX, e.clientY, true); }
}
/* ---- Búsqueda rápida de una referencia (tarjeta y pestaña Referencias) ---- */
const LC_WEB = [['sch', '🎓 Google Académico', q => 'https://scholar.google.com/scholar?q=' + encodeURIComponent(q)], ['pm', '🩺 PubMed', q => 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(q)],
  ['g', '🌐 Google', q => 'https://www.google.com/search?q=' + encodeURIComponent(q)], ['cr', '🔗 CrossRef', q => 'https://search.crossref.org/search/works?from_ui=yes&q=' + encodeURIComponent(q)]];
const lcQ = s => s.replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, '').replace(/https?:\/\/\S+/g, ' ').replace(/\[(erratum|submitted)[^\]]*\]/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
function lcWebHtml(fn) { return LC_WEB.map(([k, n]) => `<button data-onclick="${fn}('${k}')">${n}</button>`).join(''); }
function lcWebOpen(s, k) { if (!s) return; const d = vxDoiIn(s), f = LC_WEB.find(x => x[0] === k); if (k === 'doi' && d) return window.open('https://doi.org/' + d, '_blank', 'noopener'); if (f) window.open(f[2](lcQ(s)), '_blank', 'noopener'); }
async function lcCopy(s) { if (!s) return; copyOk(await clipText(lcQ(s), lcHost()), 'Referencia copiada.'); }
function lcCardWeb(k) { const s = LC.cur?.s; if (k === 'copy') lcCopy(s); else lcWebOpen(s, k); }
function lcRefWeb(e, k) {   // el menú 🔎 de una fila de la pestaña Referencias
  const r = lcX().bib?.[k]; if (!r) return; LC.webK = k; const d = vxDoiIn(r.s);
  ctxShow(e, `<div class="ctxh">Buscar esta referencia</div>${lcWebHtml('lcRefWebGo')}${d ? `<button data-onclick="lcRefWebGo('doi')">↗ Abrir el DOI</button>` : ''}<hr><button data-onclick="lcRefWebGo('copy')">📋 Copiar la referencia</button>`);
}
function lcRefWebGo(k) { const r = lcX().bib?.[LC.webK]; ctxClose(); if (!r) return; if (k === 'copy') lcCopy(r.s); else lcWebOpen(r.s, k); }
function lcRefQ(v) {   // filtrar la pestaña Referencias (sin repintarla, para no perder lo escrito)
  LC.q = v; const W = norm(v).split(/\s+/).filter(Boolean), X = lcX(), box = $(X.side + ' .lcrefs'); if (!box) return; let n = 0;
  box.querySelectorAll('.lcref').forEach(el => { const r = X.bib?.[+el.dataset.k], ok = !!r && W.every(w => norm(r.s).includes(w)); el.hidden = !ok; if (ok) n++; });
  const c = box.querySelector('.lcqn'); if (c) c.textContent = W.length ? `${n} de ${X.bib?.length || 0}` : '';
}
function lcCiteStep(k, d) {   // ‹ › en una fila: de cita en cita por el texto
  const X = lcX(), v = X.by?.get(k); if (!v?.length) return; const j = ((LC.stepK === k ? LC.stepJ : d > 0 ? -1 : 0) + d + v.length) % v.length; LC.stepK = k; LC.stepJ = j;
  const x = v[j]; if (X.ep) ecStep(x); else lnGo({i: x.i, x: x.x, y: x.y + 24}); if (vwMv() && !X.ep) vwSide(false);
  const el = $(`${X.side} .lcref[data-k="${k}"] .lcst`); if (el) el.textContent = `${j + 1}/${v.length}`;
}

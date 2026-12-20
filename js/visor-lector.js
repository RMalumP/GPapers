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
function lcReset() { if (LC.gen !== VW.gen) { clearTimeout(LC.hT); clearTimeout(LC.xT); Object.assign(LC, {gen: VW.gen, bib: null, bibP: null, pgP: null, toc: null, tocP: null, meta: LC.meta || new Map(), key: null, hT: 0, xT: 0, cit: null, citP: null, many: null, stepK: null, curK: null}); lcHide(); } }
const LC_REFH = /^(references?|bibliography|referencias(\s+bibliogr[aá]ficas)?|bibliograf[ií]a|works\s+cited|literature\s+cited|cited\s+literature|refer[eê]ncias(\s+bibliogr[aá]ficas)?|r[eé]f[eé]rences)\s*:?$/i;
const LC_END = /^(appendix|appendices|ap[eé]ndices?|anexos?|supplementary|supporting information|annexe)\b/i;
const lcNum = s => { const m = /^\s*(?:\[(\d{1,4})\]|(\d{1,4})\.\s|\((\d{1,4})\)\s|(\d{1,4})\)\s)/.exec(s); return m ? +(m[1] || m[2] || m[3] || m[4]) : null; };
const lcNumLoose = s => { const m = /^\s*(\d{1,3})\.?\s+(?=[\p{Lu}\p{Ll}])/u.exec(s); return m ? +m[1] : null; };   // «12 Smith J…» (sin punto): solo si van seguidos
const lcKey = s => s.toLowerCase().replace(/\d+/g, '').replace(/[^\p{L}]+/gu, ' ').trim();   // para reconocer cabeceras y pies que se repiten
const LC_JUNK = /^(copyright|©|\(c\)\s*\d{4}|downloaded from|this article is protected|all rights reserved)/i;

/* ---- La bibliografía del PDF: [{n, s, i, y, x}] ---- */
function lcBib() {
  lcReset(); if (LC.bib) return Promise.resolve(LC.bib); if (LC.bibP) return LC.bibP;
  if (!VW.doc || !VW.pages.length) return Promise.resolve([]);   // el PDF aún se está abriendo (el panel se pinta antes): sin guardar nada
  const gen = VW.gen;
  return LC.bibP = (async () => {
    const c = await rbCached(VW.src, VW.doc); if (gen !== VW.gen) return [];   // ya leída antes (js/relaciones-auto.js): mismo PDF, misma huella
    if (c) return LC.bib = c.refs;
    const L = await lcBibRead(VW.pages.length, i => vxCols(VW.pages[i]), () => gen === VW.gen);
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
async function lcBibRead(N, colsAt, alive = () => true) {   // la bibliografía de un PDF de N páginas; colsAt(i) da los bloques de la página i (con el visor o sin él)
  const C = new Map(), cols = async i => { if (!C.has(i)) C.set(i, await colsAt(i)); return C.get(i); };
  const keys = async i => { const B = i >= 0 && i < N ? await cols(i) : []; return B.flatMap(b => b.lines.map(l => [lcKey(l.s), l.y0])).filter(k => k[0].length >= 4); };
  let st = null;
  for (let i = N - 1; i >= Math.max(0, N - 30) && !st; i--) {
    const B = await cols(i); if (!alive()) return [];
    for (let bi = 0; bi < B.length && !st; bi++) { const k = B[bi].lines.findIndex(l => LC_REFH.test(l.s.replace(/^(\d+|[IVX]+)\.?\s+/, ''))); if (k >= 0) st = {i, bi, k}; }
  }
  const out = []; if (!st) return out;
  const L = [], refLike = l => lcNum(l.s) != null || lcNumLoose(l.s) != null || /^[\p{Lu}][\p{L}'’-]+,\s+\p{Lu}/u.test(l.s);
  for (let i = st.i; i < N && L.length < 6000; i++) {
    const B = await cols(i); if (!alive()) return [];
    const near = [...await keys(i - 2), ...await keys(i - 1), ...await keys(i + 1), ...await keys(i + 2)], all = B.flatMap(b => b.lines), top = Math.min(...all.map(l => l.y0)), bot = Math.max(...all.map(l => l.y1)), band = (bot - top) * .1;
    const furn = l => (l.y1 < top + band || l.y0 > bot - band) && (/^\W*\d{0,4}\W*$/.test(l.s) || near.some(([k, y]) => k === lcKey(l.s) && Math.abs(y - l.y0) < 20));   // arriba o abajo del todo: número de página, cabecera o pie que se repite
    let fin = false;
    B.forEach((b, bi) => { if (fin || i === st.i && bi < st.bi) return;
      const ls = b.lines.filter(l => !furn(l)); if (!ls.length) return;
      if (!(i === st.i && bi === st.bi) && !ls.some(refLike) && !(ls.length <= 3 && L.length && i > st.i && bi === B.findIndex(x => x.lines.some(l => !furn(l))))) { fin = true; return; }   // un bloque sin ninguna referencia: se acabó (salvo el final de una que sigue en la página siguiente)
      ls.forEach(l => { if (fin || i === st.i && bi === st.bi && b.lines.indexOf(l) <= st.k) return;
        if ((LC_END.test(l.s) || LC_JUNK.test(l.s)) && l.s.length < 90) { fin = LC_END.test(l.s); return; } L.push({...l, i, bx: b.x0}); }); });
    if (fin) break;
  }
  // numeradas: «1.», «[1]», «(1)», «1)» al principio; o sin signo («1 Smith…»), si van seguidas
  const strict = L.filter(l => lcNum(l.s) != null).length, loose = !strict && L.filter(l => lcNumLoose(l.s) != null).length >= 5, num = l => strict ? lcNum(l.s) : loose ? lcNumLoose(l.s) : null;
  const numd = strict >= 3 || loose;
  const hang = !numd && L.filter(l => l.x0 > l.bx + 4).length > L.length * .25;
  let cur = null, prev = null, last = 0;
  for (const l of L) {
    const n = numd ? num(l) : null, seq = n != null && (last === 0 ? n <= 3 : n > last && n <= last + 12 || n === 1 && last > 5);   // el número que toca (o un salto pequeño; 1 otra vez: notas que empiezan de nuevo)
    const gap = prev && prev.i === l.i && prev.bx === l.bx && l.y0 - prev.y1 > Math.max(prev.h, l.h) * .9;
    const nuevo = !cur || (numd ? seq : hang ? l.x0 <= l.bx + 3 : gap || /[.]$/.test(prev.s) && /^[\p{Lu}][\p{L}'’-]+,\s/u.test(l.s));
    if (nuevo) { if (cur) out.push(cur); cur = {n: numd ? n : null, t: [l.s], i: l.i, y: l.y0, x: l.x0}; if (numd) last = n; }
    else cur.t.push(l.s);
    prev = l; if (out.length >= 900) break;
  }
  if (cur) out.push(cur);
  return out.map(r => ({n: r.n, i: r.i, y: Math.round(r.y), x: Math.round(r.x), s: r.t.join('\n').replace(/-\n(?=\p{Ll})/gu, '').replace(/-\n(?=\d)/g, '-').replace(/\s+/g, ' ').trim().slice(0, 900)})).filter(r => r.n != null || vxIsRef(r.s));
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
function lcCardEl() {
  let c = $('#lcCard'); if (c) return c;
  c = document.createElement('div'); c.id = 'lcCard'; c.className = 'vwfloat vwpop lccard'; c.hidden = true; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Referencia');
  c.addEventListener('pointerenter', () => clearTimeout(LC.xT)); c.addEventListener('pointerleave', () => lcHideSoon());
  $('#vw').append(c); return c;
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
  c.hidden = false; lnPlace(c, R, $('#vw'));
  lcMeta(s).then(m => {
    if (!m || LC.key !== key || c.hidden) return; LC.cur.doi = m.doi;
    const au = m.au.length > 3 ? m.au.slice(0, 3).join(', ') + ' y otros' : m.au.join(', ');
    c.querySelector('.lcb').innerHTML = `<b class="lct">${esc(m.t)}</b><div class="lca">${esc([au, m.y, m.v].filter(Boolean).join(' · '))}</div>`
      + (m.ab ? `<p class="lcab">${esc(m.ab.length > 300 ? m.ab.slice(0, 300).replace(/\s+\S*$/, '') + '…' : m.ab)}</p>` : '')
      + `<small class="lcm">${[m.c ? `Citado ${m.c.toLocaleString('es-ES')} ${m.c === 1 ? 'vez' : 'veces'}` : '', m.oa ? '🔓 Acceso abierto' : ''].filter(Boolean).join(' · ') || 'Datos de OpenAlex'}</small>`;
    lnPlace(c, R, $('#vw'));
  });
}
function lcOpen() { const id = LC.cur?.have; lcHide(); if (id && db.papers.some(p => p.id === id)) openPaper(id); }
function lcAdd() { const r = LC.cur; if (!r) return; VX.ref = {s: r.doi && !vxDoiIn(r.s) ? r.s + ' https://doi.org/' + r.doi : r.s, have: null}; lcHide(); vxRefAdd(); }
function lcGo() { const g = LC.cur?.go; lcHide(); if (g) lnGo(g); }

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
  if (VW.open && (!VW.doc || !VW.pages.length)) { const gen = VW.gen; setTimeout(() => { if (gen === VW.gen && VW.side && VW.tab === 'refs') vwSideDraw(); }, 700); return; }   // el PDF aún se está abriendo
  const L = await lcBib(), box = s.querySelector('.lcrefs'); if (!box || VW.tab !== 'refs') return;
  if (!L.length) { box.innerHTML = '<p class="empty">No he encontrado la bibliografía de este PDF (busco un título como «References», «Referencias» o «Bibliografía» en las últimas páginas).</p>'; return; }
  if (vfOn('cites') && !LC.cit && !LC.citP) lcCitesSoon();
  const H = L.map(r => relMatch(r.s)), nH = H.filter(Boolean).length, P = vfOn('relpdf') && VW.src?.kind === 'paper' ? db.papers.find(p => p.id === VW.src.id) : null;   // v0.41: con «Relaciones desde el PDF», cada una se enlaza como «cita a»
  const lk = h => !!P && !!h && (P.refTo || []).includes(h.p.id), can = h => !!P && !!h && h.p.id !== P.id, nNot = new Set(H.filter(h => can(h) && !lk(h)).map(h => h.p.id)).size;
  const miss = lcMissing(L), by = LC.cit?.by, tot = miss.length ? L.length + miss.length : 0;
  box.innerHTML = `<div class="lcq"><input type="search" placeholder="Filtrar: autor, año, palabra…" aria-label="Filtrar las referencias" value="${esc(LC.q || '')}" data-oninput="lcRefQ(this.value)"><small class="lcqn"></small></div>`
    + `<p class="lcnote">${tot ? `${L.length} de ${tot} referencias · <span class="lcmiss" title="Números que no he sabido leer: siguen en el PDF, pero no aquí">faltan ${miss.length > 8 ? miss.slice(0, 8).join(', ') + '…' : miss.join(', ').replace(/, (\d+)$/, ' y $1')}</span>` : `${L.length} referencias`} · ${nH} ya en tu biblioteca${P && nH ? nNot ? ` · <button class="lclinkall" data-onclick="lcLinkAll()" title="Este paper «cita a» los de tu biblioteca que están en su bibliografía (Relaciones)">🔗 Enlazar ${nNot === 1 ? '1' : nNot} como «cita a»</button>` : ' · todas enlazadas 🔗' : ''}${LC.cit?.n ? ` · ${LC.cit.n} citas en el texto · <button class="lclinkall" data-onclick="lcMarkSet(${lcMarkOn() ? 0 : 1})" title="Sin marcar siguen funcionando: clic para ir a la referencia, clic derecho para verla">${lcMarkOn() ? '🔵 Quitar el azul' : '🔵 Marcarlas en azul'}</button>` : ''}</p>` + L.map((r, k) => { const h = H[k], v = by?.get(k);
    return `<div class="vwi lcref" data-k="${k}" style="--c:${h ? h.cf === 'alta' ? '#5fd068' : '#e0b400' : 'var(--bd)'}">
      <button class="lcrt" data-onclick="lcRefGo(${k})" title="Ir a la referencia"><small>${r.n != null ? `[${r.n}] · ` : ''}p. ${r.i + 1}${r.pg?.length ? ` · citada en p. ${r.pg.slice(0, 6).join(', ')}${r.pg.length > 6 ? '…' : ''}` : ''}</small><span class="vwit">${esc(r.s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''))}</span></button>
      <div class="lcrb">${v?.length ? `<span class="lcsteps"><button class="lcra" data-onclick="lcCiteStep(${k},-1)" title="Cita anterior en el texto" aria-label="Cita anterior">‹</button><small class="lcst" title="Veces que se cita en el texto">${v.length}×</small><button class="lcra" data-onclick="lcCiteStep(${k},1)" title="Siguiente cita en el texto" aria-label="Siguiente cita">›</button></span>` : ''}<button class="lcra" data-onclick="lcRefWeb(event,${k})" title="Búsqueda rápida: Google Académico, PubMed, Google, CrossRef…" aria-label="Buscar la referencia">🔎</button>
      ${h ? `<button class="lcra ok" data-onclick="lcRefOpen(${k})" title="${esc(h.p.title || '')}${h.cf === 'media' ? ` · emparejamiento dudoso (${esc(h.why)})` : ''}">✓${h.cf === 'media' ? '?' : ''} Abrir</button>${can(h) ? `<button class="lcra lcl${lk(h) ? ' on' : ''}" aria-pressed="${lk(h)}" data-onclick="lcLink(${k})" title="${lk(h) ? 'Enlazado: este paper «cita a» ese. Pulsa para quitarlo' : 'Enlazar: este paper «cita a» ese (Relaciones)'}">🔗</button>` : ''}` : vfOn('refadd') ? `<button class="lcra" data-onclick="lcRefAdd(${k})" title="Buscarla y añadirla a GPaper">➕</button>` : ''}</div></div>`; }).join('');
  if (LC.q) lcRefQ(LC.q);
}
function lcLink(k) {   // enlazar o quitar «cita a» desde la pestaña Referencias (lo quitado no se vuelve a proponer)
  const r = LC.bib?.[k], h = r && relMatch(r.s), P = VW.src?.kind === 'paper' && db.papers.find(p => p.id === VW.src.id); if (!h || !P || h.p.id === P.id) return;
  if ((P.refTo || []).includes(h.p.id)) { relUnlink(P.id, h.p.id, 'ref'); rnAdd(P, 'ref', h.p.id); toast('Relación quitada.', [{t: 'Deshacer', fn: undo}], 4000); }
  else relLink(P.id, h.p.id, 'ref', {o: 'pdf', cf: h.cf, pg: r.pg});
  markDirty(); if (VW.dock) render(); else RENDER_VW = true; vwSideDraw();
}
function lcLinkAll() {
  const P = VW.src?.kind === 'paper' && db.papers.find(p => p.id === VW.src.id); if (!P || !LC.bib) return; let n = 0;
  for (const r of LC.bib) { const h = relMatch(r.s); if (h && h.p.id !== P.id && relLink(P.id, h.p.id, 'ref', {o: 'pdf', cf: h.cf, pg: r.pg})) n++; }
  if (!n) return; markDirty(); if (VW.dock) render(); else RENDER_VW = true; vwSideDraw(); toast(`${n === 1 ? 'Enlazada 1 relación' : `Enlazadas ${n} relaciones`} «cita a».`, [{t: 'Deshacer', fn: undo}], 6000);
}
function lcRefGo(k) { const r = LC.bib?.[k]; if (!r) return; vxShowH(r.i, Math.max(0, r.y - 4)); if (vwMv()) vwSide(false); }
function lcRefOpen(k) { const r = LC.bib?.[k], p = r && vxRefHave(r.s); if (p) openPaper(p.id); }
function lcRefAdd(k) { const r = LC.bib?.[k]; if (!r) return; VX.ref = {s: r.s, have: null}; vxRefAdd(); }

/* ===== 4 · Citas del texto como enlaces (v0.42) =====
   Se buscan en las páginas antes de la bibliografía: números volados («¹», «¹⁰⁻¹⁴», «¹·²·¹⁷»), «[12]», «[3, 5–7]», «(4)» y, en las bibliografías sin
   números, «(García, 2020)», «García y López (2020)», «Smith et al., 2020a». Solo cuenta lo que lleva a una entrada de la bibliografía.
   Para no confundirlas con otras cosas (ideas del lector de Zotero, sin su código):
   · Volado: más pequeño y más alto que el texto de al lado; no si va pegado a otro número (10², un exponente), al principio de línea, delante de una
     letra o en una línea con muchas comas y números (autores y afiliaciones).
   · «(n)»: no detrás de «Fig.», «Tabla», «Ec.», «Sección»…, ni pegado a una palabra («f(1)»), ni al principio de línea (listas «(1) …»).
   · El estilo de cada documento: volados, corchetes o paréntesis, según lo que más aparece; los demás solo si salen casi tanto.
   · Notas que empiezan otra vez en 1 en cada capítulo: un número va a la entrada con ese número que está más cerca después de la cita.
   Clic: va a la referencia (con «↩ Volver»). Clic derecho o, con el dedo, un toque: la tarjeta de la referencia. */
const LC_STRUCT = /(?:^|[^\p{L}])(fig|figs|figure|figures|figura|figuras|tab|table|tables|tabla|tablas|eq|eqs|equation|equations|ec|ecuaci[oó]n|ecuaciones|sec|section|sections|secci[oó]n|chapter|cap[ií]tulo|cap|appendix|ap[eé]ndice|step|paso|lemma|theorem|teorema|scheme|esquema|algorithm|algoritmo|example|ejemplo|line|l[ií]nea|item|nota|note|p|pp|vol|no)\.?\s*$/iu;
const LC_PART = new Set(['van', 'von', 'de', 'der', 'den', 'del', 'della', 'di', 'da', 'du', 'dos', 'das', 'la', 'le', 'ten', 'ter', 'af']);
const LC_NOTNAME = new Set(['and', 'et', 'al', 'in', 'eds', 'ed', 'the', 'y', 'e', 'und', 'with', 'from', 'for', 'of', 'on', 'see', 'available', 'retrieved', 'journal', 'press', 'university', 'vol', 'no', 'pp']);
const LC_DASH = /[-–—−‐‑‒]/;
function lcCitReset() { LC.cit = null; LC.citP = null; document.querySelectorAll('#vw .lccites').forEach(e => e.remove()); }
function lcNumsIn(t, base = 0, max = 1e9) {   // «1,2,17» o «10–14» → [{a, b, ns}] (posiciones en t + base); un rango, todos sus números
  const out = [];
  for (const m of t.matchAll(/(\d{1,4})(?:\s*[-–—−‐‑‒]\s*(\d{1,4}))?/g)) {
    const a = +m[1], b = m[2] ? +m[2] : a; if (!a || b < a || b - a > 60 || b > max) continue;
    const ns = []; for (let k = a; k <= b; k++) ns.push(k); out.push({a: base + m.index, b: base + m.index + m[0].length, ns});
  }
  return out;
}
function lcMap(sg) {   // los trozos de una línea → su texto y dónde empieza cada trozo (para sacar el rectángulo de un pedazo del texto)
  const S = [...sg].sort((a, b) => a.x0 - b.x0), M = []; let t = '', x1 = -1e9;
  for (const b of S) { const s = String(b.s).replace(/\s+/g, ' '); if (t && (b.x0 - x1 > b.h * .15 || b.x0 < x1 - 1) && !/[\s-]$/.test(t)) t += ' '; M.push({a: t.length, b: t.length + s.length, g: b}); t += s; x1 = Math.max(x1, b.x1); }
  return {t, M};
}
function lcRect(map, a, b) {   // el rectángulo (en puntos de la página) de las letras [a, b) del texto de lcMap
  let r = null;
  for (const m of map.M) { if (m.b <= a || m.a >= b) continue; const n = Math.max(1, m.b - m.a), w = m.g.x1 - m.g.x0, x0 = m.g.x0 + w * (Math.max(a, m.a) - m.a) / n, x1 = m.g.x0 + w * (Math.min(b, m.b) - m.a) / n;
    r = r ? {x0: Math.min(r.x0, x0), y0: Math.min(r.y0, m.g.y0), x1: Math.max(r.x1, x1), y1: Math.max(r.y1, m.g.y1)} : {x0, y0: m.g.y0, x1, y1: m.g.y1}; }
  return r;
}
function lcAuthors(s) {   // los apellidos (normalizados) y el año de una referencia: {sur: ['garcia', 'lopez'], y: '2020', sx: 'a'}
  const t = s.replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, ''), m = /(?<!\d)(1[5-9]\d{2}|20\d{2})([a-z])?(?!\d)/.exec(t); if (!m) return null;
  const pre = t.slice(0, Math.min(m.index, 260)), sur = [];
  for (const w of pre.match(/[\p{Lu}][\p{L}'’-]+/gu) || []) { const n = norm(w).replace(/[^a-z'’-]/g, ''); if (n.length < 2 || LC_NOTNAME.has(n) || LC_PART.has(n) || w.length <= 3 && w === w.toUpperCase() && sur.length) continue; sur.push(n); if (sur.length >= 12) break; }
  return sur.length ? {sur, y: m[1], sx: m[2] || ''} : null;
}
function lcPickN(L, n, i) {   // la entrada con el número n: si hay varias (notas que empiezan otra vez en cada capítulo), la más cercana después de la página i
  let best = -1; L.forEach((r, k) => { if (r.n !== n) return; if (best < 0 || (r.i >= i && (L[best].i < i || r.i < L[best].i))) best = k; }); return best;
}
function lcPickAY(A, n1, n2, etal, y, sx) {   // la entrada autor-año que encaja
  const C = []; A.forEach((a, k) => { if (!a || a.y !== y || sx && a.sx && a.sx !== sx) return; const f = a.sur[0]; if (f === n1 || f.split('-')[0] === n1 || n1.split('-')[0] === f) C.push(k); });
  if (C.length < 2) return C[0] ?? -1;
  const sc = k => { const a = A[k]; return (n2 && a.sur.includes(n2) ? 4 : 0) + (etal && a.sur.length >= 3 ? 1 : 0) + (!etal && !n2 && a.sur.length <= 2 ? 1 : 0) + (sx && a.sx === sx ? 2 : 0); };
  return C.sort((a, b) => sc(b) - sc(a))[0];
}
async function lcCites() {   // todas las citas del texto: {pages: Map(i → [{x0, y0, x1, y1, ks: [índices en LC.bib], lbl, kd}]), by: Map(k → [{i, y}])}
  lcReset(); if (LC.cit) return LC.cit; if (LC.citP) return LC.citP; if (!VW.doc || !VW.pages.length) return null;
  const gen = VW.gen;
  return LC.citP = (async () => {
    const L = await lcBib(); if (gen !== VW.gen) return null;
    const empty = {pages: new Map(), by: new Map(), kinds: {}}; if (!L.length) return LC.cit = empty;
    const numd = L.filter(r => r.n != null).length >= Math.max(3, L.length * .5), maxN = numd ? Math.max(...L.map(r => r.n || 0)) : 0;
    const A = numd ? null : L.map(r => lcAuthors(r.s)), first = L.reduce((a, r) => r.i < a.i || r.i === a.i && r.y < a.y ? r : a, L[0]);
    const N = Math.min(VW.pages.length, first.i + 1, 150), cand = [];   // [{i, r, ns|k, kd}]
    for (let i = 0; i < N; i++) {
      let B = []; try { B = await vxCols(VW.pages[i]); } catch (e) {} if (gen !== VW.gen) return null;
      for (const b of B) for (const l of b.lines) {
        if (i === first.i && l.y0 >= first.y - 6 && l.x1 >= first.x - 4) continue;   // la propia bibliografía
        const sg = l.sg || [l], map = lcMap(sg), t = map.t, dense = (t.match(/,/g) || []).length >= 4 && /[\p{L}]\d+\s*[,*†‡]/u.test(t);
        if (numd) {
          // volados: trozos de solo números, más pequeños y más altos que lo de al lado
          const S = [...sg].sort((a, c) => a.x0 - c.x0), isNum = g => /^[\s\d,;.–\-−‐‑‒]*\d[\s\d,;.–\-−‐‑‒]*$/.test(g.s);
          for (let j = 0; j < S.length; j++) {
            const g = S[j]; if (!isNum(g) || dense) continue;
            const prev = S.slice(0, j).reverse().find(x => !isNum(x)), next = S.slice(j + 1).find(x => !isNum(x)), nb = prev && g.x0 - prev.x1 < prev.h * 1.5 ? prev : next && next.x0 - g.x1 < next.h * .6 ? next : null;
            if (!nb || !prev || g.h > nb.h * .82 || (g.y0 + g.y1) / 2 > (nb.y0 + nb.y1) / 2 - nb.h * .1) continue;
            if (/\d$/.test(prev.s) && g.x0 - prev.x1 < 1.2) continue;   // 10², un exponente
            if (next && /^\p{L}/u.test(next.s) && next.x0 - g.x1 < .8) continue;
            let k = j; while (k + 1 < S.length && isNum(S[k + 1]) && S[k + 1].x0 - S[k].x1 < 2 && S[k + 1].h <= nb.h * .82) k++;   // «1», «,», «2» en trozos
            const grp = S.slice(j, k + 1), gm = lcMap(grp); j = k;
            for (const x of lcNumsIn(gm.t, 0, maxN)) { const r = lcRect(gm, x.a, x.b); if (r) cand.push({i, r, ns: x.ns, kd: 'sup', lbl: gm.t.slice(x.a, x.b)}); }
          }
          for (const m of t.matchAll(/\[(\s*\d{1,4}(?:\s*[-–—−‐‑‒,;]\s*\d{1,4})*\s*)\]/g)) {
            for (const x of lcNumsIn(m[1], m.index + 1, maxN)) { const r = lcRect(map, x.a, x.b); if (r) cand.push({i, r, ns: x.ns, kd: 'brk', lbl: t.slice(x.a, x.b)}); }
          }
          for (const m of t.matchAll(/\((\s*\d{1,3}(?:\s*[-–—−‐‑‒,;]\s*\d{1,3})*\s*)\)/g)) {
            const before = t.slice(0, m.index); if (!before.trim() || /[\p{L}\d]$/u.test(before) || LC_STRUCT.test(before) || /\d[.,]\d|%/.test(m[1])) continue;
            for (const x of lcNumsIn(m[1], m.index + 1, maxN)) { const r = lcRect(map, x.a, x.b); if (r) cand.push({i, r, ns: x.ns, kd: 'par', lbl: t.slice(x.a, x.b)}); }
          }
        } else {
          const rx = /(?<![\p{L}])([\p{Lu}][\p{L}'’-]+)(\s+et\s+al\.?|\s+y\s+cols?\.?|\s+y\s+otros|\s+(?:and|&|y|e|und|et)\s+([\p{Lu}][\p{L}'’-]+))?(?:['’]s)?,?\s*\(?\s*((?:1[5-9]|20)\d{2})([a-z])?(?!\d)/gu;
          for (const m of t.matchAll(rx)) {
            const n1 = norm(m[1]).replace(/[^a-z'’-]/g, ''), n2 = m[3] ? norm(m[3]).replace(/[^a-z'’-]/g, '') : '', etal = !!m[2] && !m[3];
            let k = lcPickAY(A, n1, n2, etal, m[4], m[5] || ''), a0 = m.index;
            if (k < 0) {   // «Smith, Jones y Lee (2010)»: el primero va antes
              const back = t.slice(Math.max(0, m.index - 80), m.index);
              for (const w of back.matchAll(/[\p{Lu}][\p{L}'’-]+/gu)) { const kk = lcPickAY(A, norm(w[0]).replace(/[^a-z'’-]/g, ''), n1, false, m[4], m[5] || ''); if (kk >= 0 && A[kk].sur.includes(n1)) { k = kk; a0 = Math.max(0, m.index - 80) + w.index; break; } }
            }
            if (k < 0) continue;
            let end = m.index + m[0].length; if (t[end] === ')' && t.slice(a0, end).includes('(')) end++;
            const r = lcRect(map, a0, end); if (r) cand.push({i, r, k, kd: 'ay', lbl: t.slice(a0, end)});
            let rest = t.slice(m.index + m[0].length), off = m.index + m[0].length, mm, yy = m[4];   // «Smith (2010, 2012a)», «2020a, b»
            while ((mm = /^(\s*[,;]\s*)(?:((?:1[5-9]|20)\d{2})([a-z])?|([a-z]))(?![\p{L}\d])/u.exec(rest))) {
              const y2 = mm[2] || yy, sx = mm[3] || mm[4] || '', k2 = lcPickAY(A, n1, n2, etal, y2, sx); yy = y2;
              const a = off + mm[1].length, b = off + mm[0].length; if (k2 >= 0) { const r2 = lcRect(map, a, b); if (r2) cand.push({i, r: r2, k: k2, kd: 'ay', lbl: t.slice(a, b)}); }
              rest = rest.slice(mm[0].length); off = b;
            }
          }
        }
      }
      if (i % 3 === 2) await vxSleep();
    }
    // el estilo del documento: el que más sale; los demás, solo si salen casi tanto
    const cnt = {}; cand.forEach(c => { cnt[c.kd] = (cnt[c.kd] || 0) + 1; }); const mx = Math.max(0, ...Object.values(cnt));
    const on = Object.fromEntries(Object.entries(cnt).map(([k, v]) => [k, k === 'ay' ? v >= 1 : v >= (k === 'par' ? 3 : 2) && v >= mx * .5]));
    const pages = new Map(), by = new Map();
    for (const c of cand) {
      if (!on[c.kd]) continue; const ks = c.k != null ? [c.k] : c.ns.map(n => lcPickN(L, n, c.i)).filter(k => k >= 0); if (!ks.length) continue;
      if (!pages.has(c.i)) pages.set(c.i, []); pages.get(c.i).push({...c.r, ks, lbl: c.lbl, kd: c.kd});
      for (const k of ks) { if (!by.has(k)) by.set(k, []); by.get(k).push({i: c.i, y: Math.max(0, c.r.y0 - 30), x: c.r.x0}); }
    }
    await LC.pgP; if (gen !== VW.gen) return null;   // las páginas de «[n]» (rbCalls) primero: luego se suman las de aquí
    for (const [k, v] of by) { v.sort((a, b) => a.i - b.i || a.y - b.y); const r = L[k]; if (r) r.pg = [...new Set([...(r.pg || []), ...v.map(x => x.i + 1)])].sort((a, b) => a - b); }
    return LC.cit = {pages, by, kinds: on, n: [...pages.values()].reduce((s, x) => s + x.length, 0)};
  })();
}
function lcCitesSoon() {   // al abrir el PDF (visor completo): buscar las citas sin estorbar y pintarlas
  if (!vfOn('cites') || !VW.doc) return; const gen = VW.gen;
  setTimeout(async () => { if (gen !== VW.gen) return; const C = await lcCites().catch(e => { console.debug('[citas]', e); return null; }); if (!C || gen !== VW.gen) return;
    for (const p of VW.pages) if (p.tl) lcPaint(p); if (VW.side && VW.tab === 'refs') vwSideDraw();
    await LC.pgP; if (C.n && VW.src?.kind === 'paper' && gen === VW.gen) rbPut(VW.src, vwHolders()[0]?.name || '', VW.doc.fingerprints?.[0], LC.bib);   // con las páginas de los volados y «(n)»
  }, 1500);
}
const LC_MARK_K = 'gp-vw-cites';   // v0.42.1: marcar las citas en azul ('1', de serie) o no ('0'); en este dispositivo
const lcMarkOn = () => { try { return localStorage.getItem(LC_MARK_K) !== '0'; } catch (e) { return true; } };
function lcMarkSet(on) { try { localStorage.setItem(LC_MARK_K, on ? '1' : '0'); } catch (e) {} lcMarkApply(); if (VW.side && VW.tab === 'refs') vwSideDraw(); toast(on ? 'Citas marcadas en azul.' : 'Citas sin marcar (siguen funcionando).', [], 1600); }
function lcMarkApply() { $('#vw')?.classList.toggle('lcoff', !lcMarkOn()); }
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
  const c = lcCardEl(); LC.cur = null; LC.many = ks;
  c.innerHTML = `<div class="vwpoph"><span class="vwk">❝ ${ks.length} referencias ${esc(lbl)}</span><button class="vwib" data-onclick="lcHide()" aria-label="Cerrar">✕</button></div>
    <div class="lcb lcmany">${ks.map((k, j) => `<button class="lcmr" data-onclick="lcManyGo(${j})" title="Ir a la referencia"><b>${L[k].n != null ? L[k].n + '.' : ''}</b> ${esc(L[k].s.replace(/^\s*(\[\d+\]|\d+\.)\s*/, '').slice(0, 220))}</button>`).join('')}</div>`;
  c.hidden = false; lnPlace(c, R, $('#vw'));
}
function lcManyGo(j) { const k = LC.many?.[j], r = k != null && LC.bib?.[k]; lcHide(); if (r) lnGo({i: r.i, x: r.x, y: Math.max(0, r.y - 4)}); }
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
async function lcCopy(s) { if (!s) return; await clipText(lcQ(s), $('#vw')); toast('Referencia copiada.', [], 1500); }
function lcCardWeb(k) { const s = LC.cur?.s; if (k === 'copy') lcCopy(s); else lcWebOpen(s, k); }
function lcRefWeb(e, k) {   // el menú 🔎 de una fila de la pestaña Referencias
  const r = LC.bib?.[k]; if (!r) return; LC.webK = k; const d = vxDoiIn(r.s);
  ctxShow(e, `<div class="ctxh">Buscar esta referencia</div>${lcWebHtml('lcRefWebGo')}${d ? `<button data-onclick="lcRefWebGo('doi')">↗ Abrir el DOI</button>` : ''}<hr><button data-onclick="lcRefWebGo('copy')">📋 Copiar la referencia</button>`);
}
function lcRefWebGo(k) { const r = LC.bib?.[LC.webK]; ctxClose(); if (!r) return; if (k === 'copy') lcCopy(r.s); else lcWebOpen(r.s, k); }
function lcRefQ(v) {   // filtrar la pestaña Referencias (sin repintarla, para no perder lo escrito)
  LC.q = v; const W = norm(v).split(/\s+/).filter(Boolean), box = $('#vwSide .lcrefs'); if (!box) return; let n = 0;
  box.querySelectorAll('.lcref').forEach(el => { const r = LC.bib?.[+el.dataset.k], ok = !!r && W.every(w => norm(r.s).includes(w)); el.hidden = !ok; if (ok) n++; });
  const c = box.querySelector('.lcqn'); if (c) c.textContent = W.length ? `${n} de ${LC.bib?.length || 0}` : '';
}
function lcCiteStep(k, d) {   // ‹ › en una fila: de cita en cita por el texto
  const v = LC.cit?.by.get(k); if (!v?.length) return; const j = ((LC.stepK === k ? LC.stepJ : d > 0 ? -1 : 0) + d + v.length) % v.length; LC.stepK = k; LC.stepJ = j;
  const x = v[j]; lnGo({i: x.i, x: x.x, y: x.y + 24}); if (vwMv()) vwSide(false);
  const el = $(`#vwSide .lcref[data-k="${k}"] .lcst`); if (el) el.textContent = `${j + 1}/${v.length}`;
}

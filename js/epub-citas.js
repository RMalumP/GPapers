'use strict';
/* ===== Las citas de un EPUB (v0.45): la bibliografía, las citas del texto, su tarjeta y la pestaña Referencias =====
   Como en el PDF (js/visor-citas.js y js/visor-lector.js), pero con el texto ya limpio de cada capítulo (js/epub.js):
   1 · La bibliografía: lo que va detrás de un título «Referencias», «Bibliography»… (una por capítulo, si las hay) o, sin título, los párrafos con
       pinta de referencia a los que llevan los enlaces del texto. EC.bib = [{n, s, i: capítulo, el, id}].
   2 · Las citas: los enlaces del libro que llevan a una de esas entradas (también «2–5» con dos enlaces: entran el 3 y el 4) y las escritas sin
       enlace: [n], (n), volados y (Autor, año). EC.cits = Map(capítulo → [{a, b: posiciones en el texto del capítulo, ks, lbl, kd}]).
   3 · Las de sin enlace se envuelven en <span class="epcit"> (no cambia el texto: los subrayados, que van por posición, siguen en su sitio).
   Se lee al abrir el libro, por trozos para no estorbar. La bibliografía se guarda como la de los PDF, para las relaciones «cita a». */
const EC = {gen: -1, bib: null, cits: null, by: null, n: 0, P: null};
function ecReset() { if (EC.gen !== EP.gen) Object.assign(EC, {gen: EP.gen, bib: null, cits: null, by: null, n: 0, P: null}); }
const EC_BLK = 'p,li,dd,dt,div,aside,blockquote,td,th,h1,h2,h3,h4,h5,h6,figcaption,section,article,pre,summary';
const ecLeaf = el => !el.querySelector(EC_BLK);
const ecTxt = el => el.textContent.replace(/\s+/g, ' ').trim();
const ecRest = () => new Promise(r => setTimeout(r));
function ecItems(root) {   // los párrafos de una zona, en orden: un <li> con sus <p> dentro cuenta como uno
  const out = []; for (const el of root) { if (el.matches('li') || ecLeaf(el)) { if (!out.some(x => x.contains(el))) out.push(el); } } return out;
}
function ecNum(el, s) { const n = lcNum(s) ?? lcNumLoose(s); if (n != null) return n; const li = el.closest('ol > li'); return li ? (+li.parentElement.getAttribute('start') || 1) + [...li.parentElement.children].filter(x => x.nodeName === 'LI').indexOf(li) : null; }
function ecZone(sec, h) {   // lo que hay detrás del título de la bibliografía, hasta el siguiente título de su nivel o «Apéndice», «Notas»…
  const lv = +(/^H([1-6])$/.exec(h.nodeName) || [])[1] || 9, all = [...sec.querySelectorAll(EC_BLK)].filter(el => h.compareDocumentPosition(el) & 4 && !h.contains(el)), out = [];
  for (const el of all) {
    const hl = +(/^H([1-6])$/.exec(el.nodeName) || [])[1] || 0, short = (hl || ecLeaf(el)) && el.textContent.length < 90 ? ecTxt(el) : '';
    if (hl && hl <= lv || short && LC_END.test(short) && (hl || el.querySelector('b,strong') || short.length < 40)) break; if (!hl) out.push(el);
  }
  return ecItems(out);
}
function ecRead() {   // → [{n, s, i, el, z: zona}]
  const L = [], done = new Set(), push = (els, i, z) => { let num = 0; const R = [];
    for (const el of els) { if (done.has(el)) continue; const s = lcAcc(ecTxt(el)); if (!s || s.length > 1500) continue; const n = ecNum(el, s); if (!vxIsRef(s) && (n == null || s.length < 12)) { if (R.length && R.at(-1).n == null && s.length < 25) continue; continue; } if (n != null) num++; R.push({n, s: s.slice(0, 900), i, el, z}); }
    if (R.length && num < R.length * .5) R.forEach(r => { r.n = null; });
    R.forEach(r => { done.add(r.el); L.push(r); }); return R.length; };
  EP.secs.forEach((sec, i) => {
    for (const h of sec.querySelectorAll('h1,h2,h3,h4,h5,h6,p,div,header')) { if (h.textContent.length > 90 || !/^H/.test(h.nodeName) && !ecLeaf(h)) continue; if (!lcIsHead(ecTxt(h))) continue; const z = i + ':' + L.length; push(ecZone(sec, h), i, z); }
  });
  if (L.length < 3) {   // sin título: los párrafos a los que llevan los enlaces, si parecen referencias
    const T = new Map(); for (const a of $('#epDoc').querySelectorAll('a[data-go]')) { const t = ecTarget(a); const el = t && (t.closest('li') || t.closest('p,dd,div,aside')); if (el && !T.has(el) && el.nodeName !== 'SECTION' && el.textContent.length < 1500) T.set(el, LC_START.test(ecTxt(el).replace(/^\W*\d*[.\])]?\s*/, '')) && vxIsRef(ecTxt(el))); }
    const G = [...T].filter(x => x[1]).map(x => x[0]); if (G.length >= 5) for (const i of new Set(G.map(el => +el.closest('section.epc').dataset.i))) { const S = new Set(); for (const el of G) if (+el.closest('section.epc').dataset.i === i) for (const s of el.parentElement.children) if (s.nodeName === el.nodeName) S.add(s); push([...S], i, i + ':l'); }
  }
  return L.slice(0, 6000);
}
const ecTarget = a => { const [i, f] = a.dataset.go.split('#'); return f ? document.getElementById('ep' + i + '-' + f) : null; };
function ecCites(sec, i, L, X) {   // las citas de un capítulo → [{a, b, ks, lbl, kd, bf, gt, el}]
  const inB = X.els.get(i), texts = epTexts(sec), T = sec.textContent, out = [], numd = X.numd, Z = L.some(r => r.i === i) ? L.map(r => r.i === i ? r : null) : L, off = new Map(texts.map(([n, o]) => [n, o]));
  const start = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n = w.nextNode(); return n ? off.get(n) : null; };
  const pickN = n => { let b = -1; Z.forEach((r, k) => { if (r && r.n === n && (b < 0 || r.i >= i && L[b].i < i)) b = k; }); return b; }, skip = el => inB && inB.some(b => b.contains(el));
  // 1 · los enlaces del libro
  const A = []; for (const a of sec.querySelectorAll('a[data-go]')) { const s = a.textContent; if (!s.trim() || s.length > 160 || skip(a)) continue; const t = ecTarget(a), k = t ? X.at(t) : -1, o = start(a); if (o == null) continue; const lead = s.length - s.trimStart().length; A.push({a: o + lead, b: o + s.trimEnd().length, k, el: a, s: s.trim()}); }
  const used = []; let prev = null;
  for (const x of A) {
    if (x.k < 0) { used.push(x); prev = null; continue; }
    const ks = new Set([x.k]), ns = numd ? lcNumsIn(x.s) : [], isN = ns.length > 0 && /^[\s\d,;.()[\]–—\-−‐‑‒]+$/.test(x.s); if (isN) ns.flatMap(q => q.ns).forEach(n => { const k = pickN(n); if (k >= 0) ks.add(k); });
    const mid = prev ? T.slice(prev.b, x.a) : ''; if (prev && isN && prev.isN && /^\s*[-–—−‐‑‒]\s*$/.test(mid)) { const a = L[prev.k].n, b = L[x.k].n; if (a && b > a && b - a < 60) for (let n = a + 1; n < b; n++) { const k = pickN(n); if (k >= 0) ks.add(k); } }
    const g = x.el.closest('sup'), before = T.slice(Math.max(0, x.a - 14), x.a), sup = !!g || !!x.el.querySelector('sup') || x.el.classList.contains('epnr');
    const kd = !isN ? 'ay' : sup ? 'sup' : /\[[\d\s,;–—-]*$/.test(before) || /^\[/.test(x.s) ? 'brk' : /\([\d\s,;–—-]*$/.test(before) || /^\(/.test(x.s) ? 'par' : 'sup';
    const c = {a: x.a, b: x.b, ks: [...ks], lbl: x.s.replace(/^[[(]+|[\])]+$/g, kd === 'ay' ? '$&' : ''), kd, el: x.el}; if (kd === 'ay' && !/\d{4}/.test(x.s) && prev && prev.kd === 'ay' && prev.k === x.k && /^[\s,(]*$/.test(mid)) { const p = out.at(-1); p.b = x.b; p.lbl = T.slice(p.a, p.b); used.push(x); continue; }
    if (kd === 'ay' && prev?.kd === 'ay' && prev.k === x.k && /^[\s,(]*$/.test(mid)) { const p = out.at(-1); p.b = x.b; p.lbl = T.slice(p.a, p.b); used.push(x); prev = {...x, isN, kd}; continue; }   // «Smith» y «2010», cada uno con su enlace
    if (kd === 'sup') { const w = g || x.el, o = start(w); c.gt = w.textContent.trim(); c.bf = T.slice(Math.max(0, o - 12), o).trimEnd(); }
    out.push(c); used.push(x); prev = {...x, isN, kd};
  }
  // 2 · las escritas sin enlace, párrafo a párrafo
  const free = (a, b) => !used.some(u => u.a < b && u.b > a) && !out.some(u => u.a < b && u.b > a), nl = out.length, cand = [];
  if (numd) for (const s of sec.querySelectorAll('sup')) { const t = s.textContent, o = start(s); if (o == null || !lcIsNums(t) || skip(s) || s.querySelector('a')) continue; const bf = T.slice(Math.max(0, o - 12), o); if (!bf.trim() || /\d$/.test(bf) || /(^|[^\p{L}])(m|cm|mm|km|kg|µm|nm|s|h|R|χ|p|r|I)$/u.test(bf) && /^\s*[1-4]\s*$/.test(t)) continue;
    for (const x of lcNumsIn(t, 0)) if (free(o + x.a, o + x.b)) cand.push({a: o + x.a, b: o + x.b, ns: x.ns, kd: 'sup', lbl: t.slice(x.a, x.b), bf: bf.trimEnd(), gt: t.trim()}); }
  const AU = numd ? null : X.A.map((a, k) => Z[k] ? a : null);
  for (const el of sec.querySelectorAll(EC_BLK)) {
    if (!ecLeaf(el) || skip(el) || /^H\d$/.test(el.nodeName)) continue; const t = el.textContent, o = start(el); if (o == null || t.length < 4 || !/\d/.test(t)) continue;
    if (!numd) { for (const x of lcAyIn(t, AU)) if (free(o + x.a, o + x.b)) cand.push({a: o + x.a, b: o + x.b, k: x.k, kd: 'ay', lbl: t.slice(x.a, x.b)}); continue; }
    for (const m of t.matchAll(/\[((?:(?:see|cf\.|e\.g\.,?|ver|véase)\s+)?\s*\d{1,4}(?:\s*[-–—−‐‑‒,;]\s*\d{1,4})*\s*)(?:,\s*pp?\.[^\]]{1,20})?\]/g)) for (const x of lcNumsIn(m[1], m.index + 1)) if (free(o + x.a, o + x.b)) cand.push({a: o + x.a, b: o + x.b, ns: x.ns, kd: 'brk', lbl: t.slice(x.a, x.b)});
    for (const m of t.matchAll(/\((\s*\d{1,3}(?:\s*[-–—−‐‑‒,;]\s*\d{1,3})*\s*)\)/g)) { const b = t.slice(Math.max(0, m.index - 40), m.index); if (!b.trim() || /[\p{L}\d]$/u.test(b) || LC_STRUCT.test(b)) continue; for (const x of lcNumsIn(m[1], m.index + 1)) if (free(o + x.a, o + x.b)) cand.push({a: o + x.a, b: o + x.b, ns: x.ns, kd: 'par', lbl: t.slice(x.a, x.b)}); }
  }
  for (const c of cand) { const ks = c.k != null ? [c.k] : c.ns.map(pickN).filter(k => k >= 0); if (ks.length) { delete c.ns; delete c.k; out.push({...c, ks, txt: true}); } }
  return {L: out.sort((a, b) => a.a - b.a), nl};
}
function ecCitesP() {   // la bibliografía y las citas del libro abierto, una vez
  ecReset(); if (EC.P) return EC.P; const gen = EP.gen, ok = () => gen === EP.gen && EP.open;
  return EC.P = (async () => {
    const L = ecRead(); await ecRest(); if (!ok()) return null; EC.bib = L; EC.by = new Map(); EC.cits = new Map(); if (!L.length) return EC;
    const els = new Map(); for (const r of L) (els.get(r.i) || els.set(r.i, []).get(r.i)).push(r.el);
    const idx = new Map(L.map((r, k) => [r.el, k])), at = t => { for (let e = t; e && e.nodeName !== 'SECTION'; e = e.parentElement) if (idx.has(e)) return idx.get(e); const q = t.querySelector && [...idx.keys()].find(el => t.contains(el) && ecTxt(t).length < ecTxt(el).length + 20); return q ? idx.get(q) : -1; };
    const numd = L.filter(r => r.n != null).length >= Math.max(3, L.length * .5), X = {els, at, numd, A: numd ? null : L.map(r => lcAuthors(r.s))}, R = [], cnt = {}, lk = {};
    for (let i = 0; i < EP.secs.length; i++) { const r = ecCites(EP.secs[i], i, L, X); R.push(r); for (const c of r.L) { const o = c.txt ? cnt : lk; o[c.kd] = (o[c.kd] || 0) + 1; } if (i % 3 === 2) { await ecRest(); if (!ok()) return null; } }
    const nl = Object.values(lk).reduce((a, b) => a + b, 0), mx = Math.max(0, ...Object.values(cnt)), on = k => k === 'ay' || (nl >= 5 ? !!lk[k] : cnt[k] >= (k === 'par' ? 3 : 2) && cnt[k] >= mx * .5);   // el estilo del libro: el de sus enlaces o el que más sale
    for (let i = 0; i < R.length; i++) { const S = R[i].L.filter(c => !c.txt || on(c.kd)); EC.cits.set(i, S); for (const c of S) for (const k of c.ks) (EC.by.get(k) || EC.by.set(k, []).get(k)).push({i, a: c.a}); EC.n += S.length; }
    for (const [k, v] of EC.by) L[k].pg = [...new Set(v.map(x => x.i + 1))];
    if (vfOn('cites')) for (let i = 0; i < R.length; i++) { if (!getSelection().isCollapsed && epSelRange()) await new Promise(r => setTimeout(r, 1500)); if (!ok()) return null; ecPaint(i); if (i % 5 === 4) await ecRest(); }
    return EC;
  })().catch(e => { console.debug('[citas del EPUB]', e); return null; });
}
function ecPaint(i) {   // las citas de un capítulo, marcadas para poder tocarlas (de atrás adelante: partir un texto no mueve lo de antes)
  const S = EC.cits.get(i) || [], T = epTexts(EP.secs[i]); let j = T.length - 1;
  for (let q = S.length - 1; q >= 0; q--) { const c = S[q]; if (c.el) { c.el.classList.add('epcit'); c.el.dataset.c = i + ':' + q; continue; }
    while (j > 0 && T[j][1] >= c.b) j--;
    for (let z = j; z >= 0 && T[z][1] + T[z][0].length > c.a; z--) { const [n, o] = T[z], s = Math.max(c.a, o) - o, e = Math.min(c.b, o + n.length) - o; if (s >= e || EP_NOWRAP.test(n.parentNode.nodeName)) continue; let t = n; if (e < n.length) n.splitText(e); if (s > 0) t = n.splitText(s);
      const m = document.createElement('span'); m.className = 'epcit'; m.dataset.c = i + ':' + q; t.parentNode.insertBefore(m, t); m.appendChild(t); } }
}
function ecSoon(src) {   // al abrir el libro, sin estorbar
  const gen = EP.gen; if (!vfOn('cites') && !vfOn('cite') && !vfOn('refs')) return;
  setTimeout(async () => { if (gen !== EP.gen || !EP.open) return; const C = await ecCitesP(); if (!C || gen !== EP.gen) return; if (vfOn('cite')) citarJs().catch(() => {}); if (EP.side) epSideDraw(); if (rdFloat(EP)) rdCite(EP);
    if (src?.kind !== 'paper' || !C.bib.length) return; await rbPut(src, epHolders()[0]?.name || '', '', C.bib);
    if (!vfOn('relpdf') || gen !== EP.gen) return; const props = rbProps(src.id, C.bib), n = props.length; rbOffer(props, 'Relaciones «cita a» desde el EPUB', `Este EPUB cita ${n === 1 ? '1 paper' : n + ' papers'} de tu biblioteca aún sin enlazar.`, 'desde este EPUB'); }, 1200);
}

/* ---- Tocar una cita: la tarjeta de su referencia (la misma del PDF) o, si así lo eliges para los enlaces, directo a ella ---- */
function ecTap(el, force) {
  const [i, q] = el.dataset.c.split(':').map(Number), c = EC.gen === EP.gen && EC.cits?.get(i)?.[q]; if (!c) return false;
  const ks = c.ks.filter(k => EC.bib[k]); if (!ks.length) return false; if (!force && lnPref() !== 'prev') { ecGo(EC.bib[ks[0]].el); return true; }
  lnClose(); LC.key = 'E' + el.dataset.c; const R = el.getBoundingClientRect(), lbl = c.kd === 'ay' ? `(${c.lbl.replace(/[()]/g, '').trim()})` : `[${c.lbl}]`;
  if (ks.length === 1) lcShow(EC.bib[ks[0]].s, {el: EC.bib[ks[0]].el}, R, lbl); else lcShowMany(EC.bib, ks, R, lbl);
  return true;
}
function ecGo(el, y) { if (!el) return; LN.ep.push(epLoc()); if (LN.ep.length > 30) LN.ep.shift(); epShow(el); el.classList.remove('epcitf'); void el.offsetWidth; el.classList.add('epcitf'); setTimeout(() => el.classList.remove('epcitf'), 1600); lnEpBackShow(); }
function ecStep(x) {   // una cita del texto, por su posición (‹ › en la pestaña Referencias)
  const sec = EP.secs[x.i], h = sec && epTexts(sec).find(([n, o]) => o + n.length > x.a); if (h) ecGo(h[0].parentElement);
}

/* ---- Para «❝ Copiar con su cita» (js/citar.js) ---- */
function epRangeAt(r) {   // una selección → {i: capítulo, a, b: posiciones}; si cruza capítulos, lo del primero
  const secOf = n => (n.nodeType === 1 ? n : n.parentElement)?.closest('section.epc'), s0 = secOf(r.startContainer), s1 = secOf(r.endContainer); if (!s0) return null;
  return {i: +s0.dataset.i, a: epOff(s0, r.startContainer, r.startOffset), b: s0 === s1 ? epOff(s0, r.endContainer, r.endOffset) : EP.len[+s0.dataset.i]};
}
function ecInside(q) {   // las citas de ese trozo, o justo detrás → [{w, y, r, lbl, kd…}]
  const S = EC.gen === EP.gen && EC.cits?.get(q.i); if (!S) return []; const T = EP.secs[q.i].textContent, out = [], add = (c, after) => { for (const k of c.ks) out.push({...lcRefWho(EC.bib[k], c), lbl: c.lbl, kd: c.kd, k, ...(c.gt ? {bf: c.bf, gt: c.gt} : {}), ...(after ? {after: true} : {})}); };
  S.filter(c => c.a >= q.a && c.b <= q.b).forEach(c => add(c)); let e = q.b; while (/\s/.test(T[e - 1] || '') && e > q.a) e--;
  for (const c of S.filter(c => c.a >= e)) { const mid = T.slice(e, c.a); if (mid.length > 4 || !/^[\s.,;:)”»"([–-]*$/.test(mid) || c.kd === 'ay' && (/\(/.test(c.lbl) || !/\(/.test(mid) && !/;/.test(mid))) break; add(c, true); e = c.b; }
  return out;
}
function ecPg(q) {   // la página de la edición impresa, si el EPUB la trae marcada (page-list, doc-pagebreak)
  const L = EP.secs[q.i]?.querySelectorAll('[data-pg]') || [], at = o => { let v = ''; for (const el of L) { if (ecAt(EP.secs[q.i], el) > o) break; v = el.dataset.pg; } return v; }, first = EP.pgs ||= new Map();
  if (!first.has(q.i)) { let v = ''; for (let i = q.i - 1; i >= 0 && !v; i--) v = [...EP.secs[i].querySelectorAll('[data-pg]')].at(-1)?.dataset.pg || ''; first.set(q.i, v); }
  const a = at(q.a) || first.get(q.i), b = at(q.b - 1) || a; return !a ? '' : a === b || !b ? a : a + '-' + b;
}
const ecAt = (sec, el) => { const r = document.createRange(); r.setStart(sec, 0); r.setEndBefore(el); return r.toString().length; };
function ecFill(q) {   // lo que se guarda con un subrayado nuevo: la página impresa y el autor al que cita
  if (!vfOn('cite')) return {}; const L = ecInside(q), c = L.find(x => !x.after) || L[0], pg = ecPg(q);
  return {...(/^[\w-]{1,12}$/.test(pg) ? {pg} : {}), ...(c?.w ? {sc: {w: c.w.slice(0, 200), y: c.y, ...(c.r ? {r: c.r} : {})}} : {})};
}

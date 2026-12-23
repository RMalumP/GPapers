'use strict';
/* ===== Leer la bibliografía y las citas de un PDF (sin pantalla) =====
   Trabaja con los bloques de texto de cada página (vxColsOf, js/visor-herramientas.js) y con los enlaces internos del PDF, así que sirve igual con el
   visor abierto, al leer todos los PDF de golpe (js/relaciones-auto.js) y en las pruebas. Lo que se ve está en js/visor-lector.js.
   · lcBibRead: la bibliografía, [{n, s, i, y, x}]. Dónde empieza: su título («References», «R E F E R E N C E S», «■ REFERENCES», «Literatur»…); si hay varios,
     el que da más referencias; sin título, una lista numerada al final o el sitio al que llevan los enlaces de las citas.
     Dónde empieza cada referencia: los enlaces de las citas («va a este punto»), los números si los hay (también en una columna aparte), la sangría, el hueco
     entre referencias o, sin nada de eso, el texto: «Apellido, N.» cuando la anterior ya tiene su año.
   · lcCitesRead: las citas del texto. Primero los enlaces que ya trae el PDF (la mayoría de las revistas los ponen) y, con ellos o sin ellos, lo escrito:
     volados, «[12]», «(4)» y «(García, 2020)», también las que empiezan en una línea y acaban en la siguiente (v0.45). */
const LC_REFH = /^(references?|references and notes|references cited|bibliography|bibliografie|referencias(\s+(bibliogr[aá]f[ií]cas|citadas|consultadas))?|(fuentes\s+y\s+)?bibliograf[ií]a(\s+(citada|consultada|utilizada|esencial|b[aá]sica|general|selecta|final|y\s+fuentes))?|works\s+cited|literature(\s+cited)?|cited\s+literature|refer[eê]ncias(\s+bibliogr[aá]ficas)?|r[eé]f[eé]rences(\s+bibliographiques)?|riferimenti(\s+bibliografici)?|literatur(verzeichnis)?|quellenverzeichnis|literatura(\s+citada)?|obras\s+citadas)\s*[:.*]?$/i;
const LC_REFH1 = /^(references(andnotes|cited)?|bibliography|referenciasbibliograficas|referencias|bibliografia|workscited|literaturecited)$/;   // escrito con las letras separadas o con tildes sueltas
const LC_END = /^(appendix|appendices|ap[eé]ndices?|anexos?|supplementary|supporting information|annexe|publisher['’]?s note|publisher['’]s disclaimer|author biograph|about the authors?|open peer review)\b/i;
const LC_TAIL = /^(?:(?:conflicts?|declarations?|statements?) of (?:competing |conflicting )?interests?|(?:competing|conflicting|financial) interests?|conflictos? de inter[eé]s(?:es)?|acknowledge?ments?|agradecimientos?|funding(?: information| sources?)?|financiaci[oó]n|disclosures?|author(?:s['’]?|['’]s)? (?:contributions?|information|details)|contribuci[oó]n de los autores|ethic(?:s|al)(?: \w+)*|consent for publication|data availability(?: statement)?|abbreviations|correspondence(?: to)?|keywords)(?: statements?)?\s*(?:[:.]|$)|^(?:received|recibido|citation|how to cite(?: this article)?|(?:to )?cite this (?:article|paper)(?: as)?|submit your (?:next )?manuscript|publish with bio ?med central|edited by|reviewed by|corresponding author)\b/i;   // apartados y avisos que a veces van detrás de la bibliografía
const LC_JUNK = /^(author manuscript$|view article online$|page \d+ of \d+$|\d+ of \d+$|copyright|©|\(c\)\s*\d{4}|downloaded from|this article is protected|all rights reserved)/i;
const lcNum = s => { const m = /^\s*(?:\[(\d{1,4})\]|(\d{1,4})\.(?=\s|$|\p{Lu})|\((\d{1,4})\)(?=\s|$)|(\d{1,4})\)(?=\s|$))/u.exec(s); return m ? +(m[1] || m[2] || m[3] || m[4]) : null; };
const lcNumLoose = s => { const m = /^\s*(\d{1,3})\.?(?:\s+(?=[\p{Lu}\p{Ll}])|\s*$)/u.exec(s); return m ? +m[1] : null; };   // «12 Smith J…» (sin punto): solo si van seguidos
const lcKey = s => s.toLowerCase().replace(/\d+/g, '').replace(/[^\p{L}]+/gu, ' ').trim();   // para reconocer cabeceras y pies que se repiten
const lcIsHead = s => { const t = s.replace(/^[^\p{L}\d]+/u, '').replace(/^(\d+(\.\d+)*|[IVX]+)[.)]?\s+/, '').trim(); if (!t || t.length > 60) return false;
  return LC_REFH.test(t) || t.length <= 45 && !/\d/.test(t) && LC_REFH1.test(norm(t).replace(/[^a-z]/g, '')); };
const LC_YR = /(?<!\d)(1[5-9]\d{2}|20\d{2})[a-z]?(?!\d)/;
const LC_SURN = String.raw`(?:(?:van|von|de|der|den|del|della|di|da|du|dos|das|la|le|el|al|ten|ter|af|bin|ibn|st\.?)[\s'’]+)*[\p{Lu}][\p{L}'’\u00ad‐-]*(?:\s+(?:(?:van|von|de|der|den|del|da|dos|y|e|la)\s+)*[\p{Lu}][\p{L}'’-]+){0,3}`;
const LC_START = new RegExp(String.raw`^(?:["“«(]?\s*)?(?:${LC_SURN}(?:,\s*(?:\p{Lu}[\p{L}'’-]*\.?|Jr\.?|eds?\.)|\s+\p{Lu}{1,3}\b[,.;:]?|\s*[,.]?\s*\((?:1[5-9]|20)\d{2})|(?:\p{Lu}\.[\s-]?){1,3}\s*${LC_SURN}[,\s]|[\p{Lu}'’-]{3,}(?:\s+[\p{Lu}'’-]+){0,4},\s*\p{Ll}\.|—\s*[«“"(\p{Lu}]|(?:_{3,}|[—–]{2,}|-{3,})[\s,.:(])`, 'u');   // así empieza una referencia: «García, A.», «García López AB,», «OMS (2020)», «A. B. García,», «____ (1994)»
const LC_AYT = /\(\s*(?:v[ée]ase|vid\.?|cfr?\.?|see)?\s*\p{Lu}[^()\d]{2,60}(?:19|20)\d{2}|\p{Lu}\p{Ll}+ \((?:19|20)\d{2}[a-z]?[:,;)]/u;   // el texto cita con autor y año
const LC_AF = new RegExp(String.raw`^[-–•*\s]*\(?(?:1[5-9]|20)\d{2}[a-z]?\)?\s*[,.:]?\s+(?=${LC_SURN}(?:,|;|\.|\s+\p{Lu}{1,3}\b))`, 'u');   // listas con el año delante: «(2002) ADORNO, Theodor…», «2010 ALONSO, Luis…»
const lcRefish = s => lcNum(s) != null || lcNumLoose(s) != null || LC_START.test(s) || LC_AF.test(s);

/* Los trozos de una misma línea que quedaron sueltos: el apellido en versalitas (letra más pequeña), las palabras muy separadas de una línea justificada o el
   número volado de una nota. El apellido en versalitas pasa a mayúsculas («anCHel , R.» → «ANCHEL, R.»): el PDF guarda la letra que no se ve */
const lcVers = s => s.replace(/^[\p{L}'’ .-]{3,60}?(?=,\s*\p{L})/u, a => a.split(' ').some(w => /\p{Ll}\p{Lu}/u.test(w.replace(/^(?:Mc|Mac|De|Di|La|Le|Van|Von|Fitz|O['’]|D['’]|L['’])(?=\p{Lu}\p{Ll})/u, ''))) || /^\p{Ll}/u.test(a) && /^.{0,60},\s*\p{L}\.[\s,-]/u.test(s) && !/[.-]/.test(a) ? a.toUpperCase() : a);
function lcRow(L) {
  const out = [], cy = l => (l.y0 + l.y1) / 2;
  for (const l of [...L].sort((a, b) => a.y0 - b.y0)) { const r = out.slice(-6).find(o => Math.abs(cy(o[0]) - cy(l)) < Math.max(o[0].h, l.h) * .45); if (r) r.push(l); else out.push([l]); }
  return out.flatMap(R => {
    if (R.length > 1) { const S = R.flatMap(l => l.sg || [l]).sort((a, b) => a.x0 - b.x0), max = R.length > 2 ? 2.2 : 1.2, G = [[S[0]]]; let pisa = false;
      for (let k = 1; k < S.length; k++) { const p = S[k - 1], b = S[k], gap = b.x0 - p.x1, h = Math.max(b.h, p.h); if (gap < -h * .3) pisa = true; gap < h * (k === 1 && /^\W?\d{1,3}\W?$/.test(p.s) ? 3 : max) ? G.at(-1).push(b) : G.push([b]); }
      if (!pisa) R = G.map(vxLineOf); }
    return R.map(l => ({...l, s: lcVers(l.s.replace(/\s+([,;])/g, '$1'))}));
  }).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}
/* Las líneas de una página en orden de lectura, con el número que va en una columna aparte («12.» y, a su derecha, la referencia) junto a su texto */
function lcJoinNums(B) {
  const out = B.map(b => ({...b, lines: lcRow(b.lines).map(l => ({...l, bx: b.x0, bx1: b.x1}))})), all = out.flatMap(b => b.lines);
  const only = all.filter(l => /^[[(]?\d{1,4}[\].)]*$/.test(l.s)); if (only.length < 3) return out;
  const gone = new Set();
  for (const n of only) {
    const cy = (n.y0 + n.y1) / 2, r = all.filter(l => l !== n && !gone.has(l) && !only.includes(l) && l.x0 >= n.x1 - 2 && l.x0 - n.x1 < 60 && cy > l.y0 - 2 && cy < l.y1 + 2).sort((a, b) => Math.abs((a.y0 + a.y1) / 2 - cy) - Math.abs((b.y0 + b.y1) / 2 - cy) || a.x0 - b.x0)[0];
    if (!r || lcNum(r.s) != null) continue; r.s = n.s + ' ' + r.s; r.nx = r.x0; r.x0 = n.x0; r.sg = [...(n.sg || [n]), ...(r.sg || [r])]; gone.add(n);
  }
  return out.map(b => ({...b, lines: b.lines.filter(l => !gone.has(l))})).filter(b => b.lines.length);
}
function lcDests(links) {   // los puntos a los que llevan los enlaces del PDF, por página: Map(i → [{x, y, c: cuántos}])
  const M = new Map(); for (const [i, L] of links) for (const l of L) { const t = l.t; if (!t || t.y == null || t.i < i) continue; const A = M.get(t.i) || M.set(t.i, []).get(t.i), o = A.find(d => Math.abs(d.y - t.y) < 1 && Math.abs((d.x || 0) - (t.x || 0)) < 1); if (o) o.c++; else A.push({x: t.x, y: t.y, c: 1}); }
  return M;
}
function lcDestLine(B, d) {   // la línea a la que lleva un enlace: la primera a esa altura o justo debajo, en su columna
  const S = B.filter(b => b.lines.length), inX = d.x != null && d.x > 1 ? S.filter(b => d.x >= b.x0 - 16 && d.x <= b.x1 + 4) : [], C = [];
  for (const b of inX.length ? inX : S) { const l = b.lines.filter(l => l.y1 > d.y + 3 && l.y0 < d.y + 26).sort((a, c) => a.y0 - c.y0)[0]; if (l) C.push(l); }
  return C.sort((a, b) => (lcRefish(b.s) ? 1 : 0) - (lcRefish(a.s) ? 1 : 0) || a.y0 - b.y0)[0] || null;
}

async function lcBibRead(N, colsAt, alive = () => true, links = null) {   // links: Map(página → [{x0, y0, x1, y1, t: {i, x, y}}]) con los enlaces internos, o null
  const C = new Map(), cols = async i => { if (!C.has(i)) C.set(i, lcJoinNums(await colsAt(i))); return C.get(i); };
  const K = new Map(), keys = async i => { if (i < 0 || i >= N) return []; if (!K.has(i)) K.set(i, (await cols(i)).flatMap(b => b.lines.map(l => [lcKey(l.s), l.y0])).filter(k => k[0].length >= 4)); return K.get(i); };
  const D = links ? lcDests(links) : new Map(), mark = new Set();   // las líneas donde empieza una referencia según los enlaces
  const lo = Math.max(0, N - 40), heads = [];
  for (let i = N - 1; i >= lo && heads.length < 8; i--) { const B = await cols(i); if (!alive()) return [];
    for (let bi = B.length - 1; bi >= 0; bi--) for (let k = B[bi].lines.length - 1; k >= 0; k--) if (lcIsHead(B[bi].lines[k].s)) heads.push({i, bi, k}); }
  for (const [i, A] of D) { if (i < lo) continue; const B = await cols(i); if (!alive()) return []; for (const d of A) { const l = lcDestLine(B, d); if (l) mark.add(l); } }
  let best = [], bq = 0;
  const tryAt = async st => { const r = await lcBibFrom(st, N, cols, keys, alive, mark), q = r.filter(x => LC_YR.test(x.s) && x.s.length > 25 && x.s.length < 890).length; if (q > bq * 1.15 || !best.length && r.length) { best = r; bq = q; } };
  for (const h of heads) { await tryAt(h); if (!alive()) return []; }
  if (bq < 5) { const nt = await lcNotesRead(N, cols, alive); if (nt.length) return nt; }   // derecho y humanidades: sin bibliografía, las obras van en las notas al pie
  else if (best.every(r => r.n == null)) {   // con las dos cosas (una lista final sin números y notas numeradas), las llamadas del texto van a las notas: se leen también, salvo si el texto cita con «(García, 2020)»
    const b0 = best[0]; let ay = 0; for (let i = 0; i < Math.min(b0.i + 1, 60) && ay < 6; i++) { for (const b of await cols(i)) for (const l of b.lines) if (LC_AYT.test(l.s)) ay++; if (!alive()) return []; }
    const nt = ay < 6 ? await lcNotesRead(N, cols, alive) : []; if (nt.length >= 8) { const L = [...nt, ...best]; L.pie = nt.pie; for (const r of best) L.pie.set(r.i, r.i === b0.i ? Math.min(L.pie.get(r.i) ?? 1e9, b0.y - 2) : 0); return L; } }
  if (bq < 5) {   // sin título: una lista numerada (1, 2, 3, 4…) o, con enlaces, desde la primera referencia enlazada
    let run = null;
    for (let i = N - 1; i >= lo && !run; i--) { const B = await cols(i); if (!alive()) return [];
      const after = [...B.flatMap((b, bi) => b.lines.map((l, k) => ({l, i, bi, k}))), ...(i + 1 < N ? (await cols(i + 1)).flatMap(b => b.lines.map(l => ({l}))) : [])];
      for (let a = 0; a < after.length && !run; a++) { if (after[a].i !== i) break; for (const f of [lcNum, lcNumLoose]) { if (f(after[a].l.s) !== 1) continue; let want = 2, yr = LC_YR.test(after[a].l.s) ? 1 : 0;
        for (let b = a + 1; b < Math.min(after.length, a + 60) && want < 7; b++) { if (LC_YR.test(after[b].l.s)) yr++; if (f(after[b].l.s) === want) want++; } if (want >= 6 && yr >= 3) { run = {i, bi: after[a].bi, k: after[a].k - 1}; break; } } } }
    if (run) await tryAt(run);
    if (bq < 5 && mark.size >= 5) { const P = []; for (let i = lo; i < N; i++) { const B = await cols(i); B.forEach((b, bi) => b.lines.forEach((l, k) => { if (mark.has(l) && LC_START.test(l.s) || mark.has(l) && lcNum(l.s) === 1) P.push({i, bi, k: k - 1}); })); } if (P.length >= 5) await tryAt(P[0]); }
  }
  return best;
}
/* Las notas al pie, si van numeradas de corrido en todo el artículo: [{n, s, i, y, x}], como la bibliografía; pie: Map(página → la y donde empiezan) */
async function lcNotesRead(N, cols, alive = () => true) {
  const end = Math.min(N, 200), P = [], H = new Map(), K = new Map();
  for (let i = 0; i < end; i++) { const B = await cols(i); if (!alive()) return []; const ls = B.flatMap((b, bi) => b.lines.map(l => ({l, bi}))); P.push(ls);
    for (const {l} of ls) { const h = Math.round(l.h * 2) / 2; H.set(h, (H.get(h) || 0) + l.s.length); } for (const {l} of ls) { const k = lcKey(l.s); if (k.length >= 4) (K.get(k) || K.set(k, []).get(k)).push(l.y0); } }
  if (!H.size) return []; const todo = [...H.values()].reduce((a, b) => a + b, 0), body = Math.max(...[...H].filter(x => x[1] >= todo * .2).map(x => x[0]), [...H].sort((a, b) => b[1] - a[1])[0][0]), out = [], pie = new Map(); let last = 0, cur = null;
  for (const [i, ls] of P.entries()) {
    if (!ls.length) continue; const top = Math.min(...ls.map(x => x.l.y0)), bot = Math.max(...ls.map(x => x.l.y1)), T = ls.filter(({l}) => !(/^\W*\d{0,4}\W*$/.test(l.s) && l.sg?.length < 2 || (K.get(lcKey(l.s)) || []).filter(y => Math.abs(y - l.y0) < 3).length >= 3) && l.y0 > top + (bot - top) * .08);
    const S = [];   // el texto repetido a la misma altura de varias páginas es la cabecera o el pie; a distinta altura («Ibídem», la misma obra) es una nota
    for (const bi of new Set(T.map(x => x.bi))) { const b = T.filter(x => x.bi === bi).map(x => x.l); let k = b.length; while (k > 0 && lcLetra(b[k - 1]) <= body * .93) k--; S.push(...b.slice(k)); }   // el final de cada columna, en letra más pequeña que el texto
    cur = null;
    for (const l of S) { const m = /^\s*[[(]?(\d{1,3})[\])]?\.?\s*(?=[\p{L}"“«‘'(¿¡])/u.exec(l.s), n = m ? +m[1] : 0;
      if (n && (last ? n > last && n <= last + 3 : n <= 2)) { last = n; out.push(cur = {n, i, y: Math.round(l.y0), x: Math.round(l.x0), L: [l.s]}); if (!pie.has(i) || l.y0 < pie.get(i)) pie.set(i, l.y0); }
      else if (cur || out.length && i === out.at(-1).p + 1 && l === S[0]) { (cur || out.at(-1)).L.push(l.s); if (!cur) cur = out.at(-1); if (!pie.has(i) || l.y0 < pie.get(i)) pie.set(i, l.y0); } if (cur) cur.p = i; }
  }
  const L = out.map(({n, i, y, x, L}) => ({n, i, y, x, s: lcAcc(L.join('\n').replace(/-\n(?=\p{Ll})/gu, '').replace(/\s+/g, ' ')).trim().slice(0, 900)}));
  const pg = new Set(L.map(r => r.i)), alto = i => { const ys = P[i].map(x => x.l.y0), a = Math.min(...ys); return (pie.get(i) - a) / (Math.max(...ys) - a || 1); };   // en qué parte de la página empiezan
  if (L.length < 5 || pg.size < Math.max(3, end * .2) || L[0].i > end * .3 || [...pie.keys()].filter(i => alto(i) > .2).length < pie.size * (L.length >= 15 && pg.size >= end * .25 ? .3 : .6) || L[L.length >> 2].i > end * .7 || L.length < last * .7 || L.filter(r => LC_YR.test(r.s)).length < L.length * .25) return [];   // unas pocas llamadas sueltas (afiliaciones, tablas) no son las notas de un artículo
  L.pie = pie; return L;
}
const lcLetra = l => { const M = new Map(); for (const g of l.sg || [l]) M.set(g.h, (M.get(g.h) || 0) + g.s.length); return [...M].sort((a, b) => b[1] - a[1])[0][0]; };   // la letra de una línea, sin contar los volados
const lcEnds = s => /[.!?\d)\]"”»]$/.test(s) || /(?:https?:|doi)\S*$/i.test(s);   // la línea anterior puede ser el final de una referencia
/* En la página donde empieza la lista, a veces la columna derecha sale antes (la izquierda baja más y queda en otra franja): si ahí sigue la numeración, o hay
   referencias, va justo después de la columna del título */
function lcOrder(B, st) {
  const b = B[st.bi], h = b?.lines[st.k] || b?.lines[0]; if (!h) return {L: B, at: st.bi, b};
  const own = B.filter((x, j) => j >= st.bi && (j === st.bi || Math.abs(x.lines[0].x0 - h.x0) < 40)), txt = own.flatMap((x, j) => j ? x.lines : x.lines.slice(st.k + 1)), last = txt.reduce((m, l) => { const n = lcNum(l.s) ?? lcNumLoose(l.s); return n === m + 1 ? n : m; }, 0);
  const before = B.slice(0, st.bi).filter(x => Math.min(...x.lines.map(l => l.x0)) > h.x0 + 100 && (last >= 1 ? x.lines.some(l => (lcNum(l.s) ?? lcNumLoose(l.s)) === last + 1) : txt.filter(l => LC_START.test(l.s)).length >= 2 && x.lines.filter(l => LC_START.test(l.s)).length >= 3 && x.lines.filter(l => LC_YR.test(l.s)).length >= 3));
  if (!before.length) return {L: B, at: st.bi, b};
  const rest = B.filter((x, j) => j > st.bi && !own.includes(x)), pre = B.slice(0, st.bi).filter(x => !before.includes(x));
  return {L: [...pre, ...own, ...before, ...rest], at: pre.length, b};
}
async function lcBibFrom(st, N, cols, keys, alive, mark) {   // la bibliografía que empieza después de la línea st.k del bloque st.bi de la página st.i
  const L = []; let mute = 0, lastN = 0, numd = 0;   // mute: dentro de otro apartado, hasta que la lista siga (el número que toca o una referencia enlazada)
  for (let i = st.i; i < N && L.length < 6000; i++) {
    let B = await cols(i); if (!alive()) return []; if (i === st.i) { B = lcOrder(B, st); st = {...st, bi: B.at, b: B.b}; B = B.L; }
    const near = [...await keys(i - 2), ...await keys(i - 1), ...await keys(i + 1), ...await keys(i + 2)], all = B.flatMap(b => b.lines), top = Math.min(...all.map(l => l.y0)), bot = Math.max(...all.map(l => l.y1)), band = (bot - top) * .1;
    const furn = l => (l.y1 < top + band || l.y0 > bot - band) && (/^\W*\d{0,4}\W*$/.test(l.s) || near.some(([k, y]) => k === lcKey(l.s) && Math.abs(y - l.y0) < 20));   // arriba o abajo del todo: número de página, cabecera o pie que se repite
    const first = B.findIndex(x => x.lines.some(l => !furn(l))); let fin = false, got = 0;
    B.forEach((b, bi) => { if (fin || i === st.i && bi < st.bi) return;
      const ls = b.lines.filter(l => !furn(l)); if (!ls.length) return;
      const same = i === st.i && bi === st.bi, use = same ? ls.filter(l => b.lines.indexOf(l) > st.k) : ls; if (!use.length) return;
      const ok = use.some(l => lcRefish(l.s) || mark.has(l)) && (use.length < 4 || LC_YR.test(use.map(l => l.s).join(' ')) || use.some(l => mark.has(l) || lcNum(l.s) != null));
      if (!same && !ok) { if (use.length <= 3 && L.length && (i > st.i && bi === first || LC_YR.test(use.map(l => l.s).join(' ')) || /10\.\d{4}|https?:/.test(use.map(l => l.s).join(' ')))) { /* el final de una que sigue en la columna o la página siguiente */ } else { if (L.length && got && use.length > 4) fin = true; return; } }   // un bloque largo sin ninguna referencia: se acabó
      for (const l of use) { const n = lcNum(l.s) ?? lcNumLoose(l.s), mk = mark.has(l), sig = n != null && (lastN ? n === lastN + 1 : n === 1);
        if (mute) { if (sig && numd >= 3 || mk) mute = 0; else continue; }
        if (!mk && l.s.length < 90 && LC_JUNK.test(l.s)) continue;
        if (!mk && (l.s.length < 90 && LC_END.test(l.s) && !/[»”]/.test(l.s) && !(L.length && l.x0 > b.x0 + 20 && L.at(-1).bi === bi && Math.abs(L.at(-1).x0 - l.x0) < 2) || L.length > 3 && LC_TAIL.test(l.s) && lcEnds(L.at(-1).s))) { mute = i + 1; continue; }
        if (sig) { lastN = n; numd++; } L.push({...l, i, mk, bi}); got++; } });
    if (mute && i > mute || fin || !got && i > st.i + 1) break;
  }
  const S = lcSplit(L), out = [];
  for (const g of S) { if (out.length >= 900) break; if (g.n != null) lcTrim(g); out.push({n: g.n, i: g.L[0].i, y: Math.round(g.L[0].y0), x: Math.round(g.L[0].x0), s: lcAcc(g.L.map(l => l.s).join('\n').replace(/-\n(?=\p{Ll})/gu, '').replace(/-\n(?=\d)/g, '-').replace(/([/_.=?&])\n(?!https?:|(?:1[5-9]|20)\d{2}[a-z]?\s)(?=\S*[/\d])/g, '$1').replace(/\s+/g, ' ')).trim().slice(0, 900)}); }
  return out.filter(r => r.n != null || vxIsRef(r.s));
}
function lcChain(L, f) {   // las líneas que llevan el número de la lista: la serie que más avanza de uno en uno (un «37.» suelto dentro de la 25 no la corta) → {m: Map(línea → número), sc, uno}
  const C = []; L.forEach((l, k) => { const n = f(l.s); if (n != null && !/^\W*\d+\W*\s*(?:doi\b|10\.\s?\d{4}|\d{4}\s?\/|https?:)/i.test(l.s)) C.push({k, n, s: n <= 3 ? 1.1 - n * .1 : -1e9, p: -1, u: 0}); });
  for (let j = 1; j < C.length; j++) for (let i = j - 1; i >= Math.max(0, j - 300); i--) { const d = C[j].n - C[i].n, v = d === 1 ? 1 : d > 1 && d <= 12 ? .3 - d * .02 : C[j].n === 1 && C[i].n > 5 ? .3 : 0; if (v && C[i].s + v > C[j].s) { C[j].s = C[i].s + v; C[j].p = i; C[j].u = d === 1 ? 1 : 0; } }
  let e = -1; C.forEach((x, j) => { if (x.s > 0 && (e < 0 || x.s > C[e].s)) e = j; }); const m = new Map(); let uno = 0; const sc = e < 0 ? 0 : C[e].s; for (; e >= 0; e = C[e].p) { m.set(C[e].k, C[e].n); uno += C[e].u; }
  return {m, sc, uno};
}
function lcTrim(g) {   // la última de una columna o de la lista: lo que queda detrás de un hueco grande y ya no es suyo
  for (let k = 1; k < g.L.length; k++) { const a = g.L[k - 1], b = g.L[k]; if (a.i === b.i && a.bi === b.bi && b.y0 - a.y1 > Math.max(a.h, b.h) * 1.6 && lcEnds(a.s) && LC_YR.test(g.L.slice(0, k).map(l => l.s).join(' '))) { g.L.length = k; return; } }
}
function lcSplit(L) {   // las líneas de la bibliografía → [{n, L: [líneas]}]
  if (!L.length) return [];
  const a = lcChain(L, lcNum), b = lcChain(L, lcNumLoose), loose = b.m.size >= 5 && b.uno >= b.m.size * .7 && b.sc > a.sc * 1.5 + 1, c = loose ? b : a;   // «12. Smith» o, si así salen más seguidos, «12 Smith» («2139.» al final de una línea no es un número de la lista)
  if (c.m.size >= 3 && c.m.size >= L.length / 40) { const out = []; L.forEach((l, k) => { if (c.m.has(k) || !out.length) out.push({n: c.m.get(k) ?? null, L: [l]}); else out.at(-1).L.push(l); }); return out; }
  const AF = L.filter(l => LC_AF.test(l.s)); if (AF.length >= 3 && AF.length >= L.filter(l => LC_START.test(l.s)).length * .7) { const out = []; for (const l of L) if (!out.length || LC_AF.test(l.s)) out.push({n: null, L: [l]}); else out.at(-1).L.push(l); return out; }   // el año, delante
  // sin números: ¿sangría francesa?, ¿hueco entre referencias?, ¿enlaces?
  const col = l => l.i + '|' + l.bi, byC = new Map(); L.forEach(l => (byC.get(col(l)) || byC.set(col(l), []).get(col(l))).push(l));
  let nl = 0, ni = 0, il = 0; for (const ls of byC.values()) { const x = Math.min(...ls.map(l => l.x0)); for (const l of ls) { l.ind = l.x0 - x; if (l.ind > 4 && l.ind < 45) ni++; else { nl++; if (LC_START.test(l.s)) il++; } } }
  const hang = ni > L.length * .25 && nl > L.length * .08 && il > nl * .5;
  const P = []; for (const ls of byC.values()) for (let k = 1; k < ls.length; k++) { ls[k].dy = ls[k].y0 - ls[k - 1].y0; if (ls[k].dy > 0) P.push(ls[k].dy); }
  P.sort((a, b) => a - b); const med = P[Math.floor(P.length * .3)] || 10, big = l => l.dy > med * 1.18, G = L.filter(big), gap = G.length > L.length * .08 && G.length < L.length * .6 && G.filter(l => LC_START.test(l.s)).length > G.length * .6;
  const wide = new Map([...byC].map(([k, ls]) => [k, Math.max(...ls.map(l => l.x1))])), out = [];
  let txt = '', prev = null, fst = '';
  const key = s => norm(s).replace(/^[^a-z]+/, '').slice(0, 3);
  for (const l of L) {
    const st = LC_START.test(l.s), top = prev && col(prev) !== col(l), yr = LC_YR.test(txt), ends = prev && (/([.!?]|\d|\))["”»]?$/.test(prev.s) || /(https?:|doi|10\.\d{4})\S*\s*\S*$/i.test(prev.s) || prev.x1 < wide.get(col(prev)) - 25);
    const alpha = !fst || key(l.s) >= fst && l.s[0].localeCompare(fst[0]) >= 0;   // en una lista alfabética, la siguiente no va antes
    const word = st && yr && ends && alpha;
    let nuevo = !prev || (l.mk && yr && (st || lcRefish(l.s)) ? true : hang && !(top && l.ind <= 4 && !byC.get(col(l)).some(x => x.ind > 4)) ? l.ind <= 4 && (st || yr && ends || yr && /^[\p{Lu}\d“"«(]/u.test(l.s)) : gap ? top ? st && yr : big(l) && (st || yr) : word);
    if (nuevo && prev && !l.mk && /\b(and|y|&|et al\.?|,)$/.test(prev.s.trim()) && !LC_YR.test(txt)) nuevo = false;   // la lista de autores sigue
    if (nuevo) { out.push({n: null, L: [l]}); txt = l.s; if (st) fst = key(l.s); } else { out.at(-1).L.push(l); txt += ' ' + l.s; }
    prev = l;
  }
  return lcAnios(out);
}
function lcAnios(S) {   // «ASCHERO, Carlos / 1975 «Ensayo…» / 1983 «Revisiones…»»: el autor en su línea y debajo sus obras, cada una con su año → una entrada por obra, con el autor delante
  const Y = /^(?:1[5-9]|20)\d{2}[a-z]?\s+\S/, de = g => { const k = g.L.findIndex(l => Y.test(l.s)); return k > 0 && k < 4 && !LC_YR.test(g.L.slice(0, k).map(l => l.s).join(' ')) ? k : 0; }; if (S.filter(de).length < Math.max(3, S.length * .5)) return S;
  const izq = new Map(); for (const g of S) for (const l of g.L) izq.set(l.i + '|' + l.bi, Math.min(izq.get(l.i + '|' + l.bi) ?? 1e9, l.x0)); const margen = l => l.x0 - izq.get(l.i + '|' + l.bi) < 3;
  return S.flatMap(g => { if (!de(g)) return [g]; let au = [], obra = false; const out = [];
    for (const l of g.L) { if (Y.test(l.s) && au.length && !margen(l)) { out.push({n: null, L: [...(obra ? au.map(a => ({...a, i: l.i, y0: l.y0, x0: l.x0})) : au), l]}); obra = true; } else if (margen(l) && (obra || !au.length)) { au = [l]; obra = false; } else if (!obra) au.push(l); else out.at(-1).L.push(l); }   // una línea en el margen es otro autor, aunque no se reconozca su nombre
    return out.length ? out : [g]; });
}

async function lcLinksOf(doc, N, vpOf = null, alive = () => true) {   // los enlaces internos de un PDF abierto con PDF.js: Map(página → [{x0, y0, x1, y1, t: {i, x, y}}]), en puntos de la página como se ve
  const M = new Map(), memo = new Map(), vps = new Map(), num = n => typeof n === 'number' && Number.isFinite(n);
  const vp = async i => { if (!vps.has(i)) vps.set(i, vpOf ? await vpOf(i) : (await doc.getPage(i + 1)).getViewport({scale: 1})); return vps.get(i); };
  const dest = async d => { try { if (typeof d === 'string') d = await doc.getDestination(d); if (!Array.isArray(d)) return null; const i = d[0] && typeof d[0] === 'object' ? await doc.getPageIndex(d[0]) : d[0]; if (!Number.isInteger(i) || i < 0 || i >= doc.numPages) return null;
    const v = await vp(i), k = d[1]?.name; let X = null, Y = null; if (k === 'XYZ') { X = d[2]; Y = d[3]; } else if (k === 'FitH' || k === 'FitBH') Y = d[2]; else if (k === 'FitR') { X = d[2]; Y = d[5]; }
    const [x, y] = v.convertToViewportPoint(num(X) ? X : 0, num(Y) ? Y : v.viewBox[3]); return {i, x: num(X) ? x : null, y: num(Y) ? y : null}; } catch (e) { return null; } };
  for (let i = 0; i < Math.min(N, 200); i++) {
    let A = []; try { A = (await (await doc.getPage(i + 1)).getAnnotations({intent: 'display'})).filter(a => a.subtype === 'Link' && a.rect && a.dest); } catch (e) {} if (!alive()) return M; if (!A.length) continue;
    const v = await vp(i), L = [];
    for (const a of A.slice(0, 600)) { const k = JSON.stringify(a.dest); if (!memo.has(k)) memo.set(k, await dest(a.dest)); const t = memo.get(k); if (!t) continue; const [x0, y0, x1, y1] = v.convertToViewportRectangle(a.rect); L.push({x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), t}); }
    if (L.length) M.set(i, L);
  }
  return M;
}
function lcBy(pages) {   // dónde se cita cada referencia: Map(índice → [{i, y, x}]) (el trozo que sigue en otra línea no cuenta como otra cita)
  const by = new Map(); for (const [i, v] of pages) for (const c of v) if (!c.cont) for (const k of c.ks) (by.get(k) || by.set(k, []).get(k)).push({i, y: Math.max(0, c.y0 - 30), x: c.x0}); return by;
}

/* ===== Las citas del texto =====
   Para no confundirlas con otras cosas (ideas del lector de Zotero, sin su código):
   · Volado: más pequeño y más alto que el texto de al lado; no si va pegado a otro número (10², un exponente), al principio de línea, delante de una
     letra o en una línea con muchas comas y números (autores y afiliaciones).
   · «(n)»: no detrás de «Fig.», «Tabla», «Ec.», «Sección»…, ni pegado a una palabra («f(1)»), ni al principio de un párrafo (listas «(1) …»).
   · El estilo de cada documento: volados, corchetes o paréntesis, según lo que más aparece; si el PDF trae enlaces en las citas, el de los enlaces.
   · Notas que empiezan otra vez en 1 en cada capítulo: un número va a la entrada con ese número que está más cerca después de la cita. */
const LC_STRUCT = /(?:^|[^\p{L}])(fig|figs|figure|figures|figura|figuras|tab|table|tables|tabla|tablas|eq|eqs|equation|equations|ec|ecuaci[oó]n|ecuaciones|sec|section|sections|secci[oó]n|chapter|cap[ií]tulo|cap|appendix|ap[eé]ndice|step|paso|lemma|theorem|teorema|scheme|esquema|algorithm|algoritmo|example|ejemplo|line|l[ií]nea|item|nota|note|p|pp|vol|no|n)\.?\s*$/iu;
const LC_PART = new Set(['van', 'von', 'de', 'der', 'den', 'del', 'della', 'di', 'da', 'du', 'dos', 'das', 'la', 'le', 'ten', 'ter', 'af']);
const LC_NOTNAME = new Set(['and', 'et', 'al', 'in', 'eds', 'ed', 'the', 'y', 'e', 'und', 'with', 'from', 'for', 'of', 'on', 'see', 'available', 'retrieved', 'journal', 'press', 'university', 'vol', 'no', 'pp']);
const lcNam = w => norm(w).replace(/[^a-z'’-]/g, '');
function lcNumsIn(t, base = 0, max = 1e9) {   // «1,2,17» o «10–14» → [{a, b, ns}] (posiciones en t + base); un rango, todos sus números
  const out = [];
  for (const m of t.matchAll(/(\d{1,4})(?:\s*[-–—−‐‑‒]\s*(\d{1,4}))?/g)) {
    if (/^0/.test(m[1])) continue; const a = +m[1], b = m[2] ? +m[2] : a; if (!a || b < a || b - a > 60 || b > max) continue;
    const ns = []; for (let k = a; k <= b; k++) ns.push(k); out.push({a: base + m.index, b: base + m.index + m[0].length, ns});
  }
  return out;
}
function lcMap(sg) {   // los trozos de una línea → su texto y dónde empieza cada trozo (para sacar el rectángulo de un pedazo del texto)
  const S = [...sg].sort((a, b) => a.x0 - b.x0), M = []; let t = '', x1 = -1e9;
  for (const b of S) { const s = String(b.s).replace(/\s+/g, ' '); if (t && (b.x0 - x1 > b.h * .15 || b.x0 < x1 - 1) && !/[\s-]$/.test(t)) t += ' '; M.push({a: t.length, b: t.length + s.length, g: b}); t += s; x1 = Math.max(x1, b.x1); }
  return {t, M};
}
const lcW = c => /[iljI.,;:'’|!]/.test(c) ? .27 : /[frt()[\]\s\-–"“”*]/.test(c) ? .34 : /[mwMW—%&@]/.test(c) ? .84 : /\p{Lu}/u.test(c) ? .68 : .55;
function lcAdv(g, s) {   // hasta dónde llega cada letra dentro de su trozo, de 0 a 1: el PDF solo da el ancho del trozo entero, y una «i» no ocupa lo que una «m»
  if (g.adv?.s === s) return g.adv.L; const L = [0]; for (let k = 0; k < s.length; k++) L.push(L[k] + lcW(s[k])); const t = L.at(-1) || 1; for (let k = 0; k < L.length; k++) L[k] /= t; g.adv = {s, L}; return L;
}
function lcRect(map, a, b) {   // el rectángulo (en puntos de la página) de las letras [a, b) del texto de lcMap
  let r = null;
  for (const m of map.M) { if (m.b <= a || m.a >= b) continue; const L = lcAdv(m.g, map.t.slice(m.a, m.b)), w = m.g.x1 - m.g.x0, x0 = m.g.x0 + w * L[Math.max(a, m.a) - m.a], x1 = m.g.x0 + w * L[Math.min(b, m.b) - m.a];
    r = r ? {x0: Math.min(r.x0, x0), y0: Math.min(r.y0, m.g.y0), x1: Math.max(r.x1, x1), y1: Math.max(r.y1, m.g.y1)} : {x0, y0: m.g.y0, x1, y1: m.g.y1}; }
  return r;
}
function lcFlow(lines) {   // varias líneas seguidas → un solo texto {t, P: [{a, b, m}]}, con las palabras partidas por un guion unidas
  let t = ''; const P = [];
  for (const l of lines) { const m = l.m ||= lcMap(l.sg || [l]); let s = m.t.replace(/\s+$/, ''); if (!s) continue; if (t && !/-$/.test(t)) t += ' '; else if (t && /\p{L}-$/u.test(t) && /^\p{Ll}/u.test(s)) { t = t.slice(0, -1); P.at(-1).b--; } P.push({a: t.length, b: t.length + s.length, m, l}); t += s; }
  return {t, P};
}
function lcRects(F, a, b) { return F.P.filter(p => p.b > a && p.a < b).map(p => lcRect(p.m, Math.max(a, p.a) - p.a, Math.min(b, p.b) - p.a)).filter(Boolean); }   // un rectángulo por línea
function lcAuthors(s) {   // los apellidos (normalizados) y el año de una referencia: {sur: ['garcia', 'lopez'], fs: palabras del primer apellido, y: '2020', sx: 'a'}
  const t = s.replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, ''), ms = [...t.matchAll(/(?<![\d/.-])(1[5-9]\d{2}|20\d{2})([a-z])?(?![\d/])/g)]; if (!ms.length) return null;
  const m = ms.find(x => /\(\s*$/.test(t.slice(0, x.index)) && x.index < 400) || ms[0], pre = t.slice(0, Math.min(m.index, 400)), sur = [];
  for (const w of pre.match(/[\p{Lu}][\p{L}'’-]+/gu) || []) { const n = lcNam(w); if (n.length < 2 || LC_NOTNAME.has(n) || LC_PART.has(n) || w.length <= 3 && w === w.toUpperCase() && sur.length) continue; sur.push(n); if (sur.length >= 14) break; }
  const f0 = pre.split(/,|\s(?=\p{Lu}{1,3}\b[,.;\s])|\s(?=\p{Lu}\.)|\(/u)[0], fs = f0.split(/\s+/).map(lcNam).filter(w => w.length > 1 && !LC_PART.has(w)).slice(0, 6);
  const org = (f0.match(/\(?\b\p{Lu}{2,}\b/gu) || []).concat(pre.match(/\(\p{Lu}{2,}\)/gu) || []).map(w => lcNam(w)), ini = f0.split(/\s+/).length > 2 ? lcNam((f0.match(/\b\p{Lu}/gu) || []).join('')) : '';
  return sur.length || fs.length ? {sur: sur.length ? sur : fs, fs: fs.length ? fs : [sur[0]], ac: [...org, ini].filter(w => w.length > 1), y: m[1], sx: m[2] || '', n: ms.length} : null;
}
function lcPickN(L, n, i) {   // la entrada con el número n: si hay varias (notas que empiezan otra vez en cada capítulo), la más cercana después de la página i
  let best = -1; L.forEach((r, k) => { if (r.n !== n) return; if (best < 0 || (r.i >= i && (L[best].i < i || r.i < L[best].i))) best = k; }); return best;
}
function lcPickAY(A, n1, n2, etal, y, sx) {   // la entrada autor-año que encaja
  const C = []; A.forEach((a, k) => { if (!a || a.y !== y || sx && a.sx && a.sx !== sx) return; const f = a.sur[0]; if (f === n1 || a.fs.includes(n1) || f.split('-')[0] === n1 || n1.split('-')[0] === f || a.ac.includes(n1)) C.push(k); });
  if (C.length < 2) return C[0] ?? -1;
  const sc = k => { const a = A[k]; return (n2 && a.sur.includes(n2) ? 4 : 0) + (a.sur[0] === n1 ? 1 : 0) + (etal && a.sur.length >= 3 ? 1 : 0) + (!etal && !n2 && a.sur.length <= 2 ? 1 : 0) + (sx && a.sx === sx ? 2 : 0); };
  return C.sort((a, b) => sc(b) - sc(a) || a - b)[0];
}
const LC_AY = /(?<![\p{L}])([\p{Lu}][\p{L}'’‐-]+)((?:,\s+[\p{Lu}][\p{L}'’-]+){1,4},?\s+(?:and|&|y|e|und)\s+[\p{Lu}][\p{L}'’-]+|\s+et\s+al\b\.?|\s+y\s+cols?\b\.?|\s+(?:y|and)\s+(?:otros|others|colleagues|colaboradores)|\s+(?:and|&|y|e|und|et)\s+(?:(?:van|von|de|der|den|del|la|di|da)\s+)*([\p{Lu}][\p{L}'’-]+)(?:\s+et\s+al\b\.?)?)?(?:['’]s)?\s*(?:\[[\p{Lu}]{2,}\]\s*)?[,;]?\s*[([]?\s*((?:1[5-9]|20)\d{2})([a-z])?(?![\d\p{L}])/gu;
function lcAyIn(t, A) {   // las citas autor-año de un texto → [{a, b, k}] (posiciones en t); sirve para el PDF y para el EPUB
  const out = [];
  for (const m of t.matchAll(LC_AY)) {
    const n1 = lcNam(m[1]), tail = m[2] || '', n2 = m[3] ? lcNam(m[3]) : /^,/.test(tail) ? lcNam(tail.match(/[\p{Lu}][\p{L}'’-]+/u)[0]) : '', etal = /al\b|cols?|otros|others|colleagues|colaboradores/.test(tail);
    let k = lcPickAY(A, n1, n2, etal, m[4], m[5] || ''), a0 = m.index;
    if (k < 0 || !out.length || out.at(-1).b < m.index) {   // «García López et al.», «Smith, Jones y Lee (2010)», «World Health Organization, 2020»: el primero va antes
      const w0 = Math.max(0, m.index - 90), back = t.slice(w0, m.index); let cut = 0; for (const x of back.matchAll(/[;()[\].:?!]\s|\d/g)) cut = x.index + x[0].length;
      for (const w of back.slice(cut).matchAll(/[\p{Lu}][\p{L}'’-]+/gu)) { const nw = lcNam(w[0]); if (LC_NOTNAME.has(nw)) continue; const kk = lcPickAY(A, nw, n1, etal, m[4], m[5] || ''); if (kk >= 0 && (k < 0 || kk === k) && (A[kk].fs.includes(n1) || A[kk].sur.includes(n1))) { k = kk; a0 = w0 + cut + w.index; break; } }
    }
    if (k < 0) continue;
    let end = m.index + m[0].length; if (t[end] === ')' && t.slice(a0, end).includes('(')) end++;
    out.push({a: a0, b: end, k, yr: m[4] + (m[5] || '')});
    let rest = t.slice(m.index + m[0].length), off = m.index + m[0].length, mm, yy = m[4];   // «Smith (2010, 2012a)», «2020a, b»
    while ((mm = /^(\s*(?:[,;]|and|y|&)\s*)(?:((?:1[5-9]|20)\d{2})([a-z])?|([a-z]))(?![\p{L}\d])/u.exec(rest))) {
      const y2 = mm[2] || yy, sx = mm[3] || mm[4] || '', k2 = lcPickAY(A, n1, n2, etal, y2, sx); yy = y2; const a = off + mm[1].length, b = off + mm[0].length;
      if (k2 >= 0) out.push({a, b, k: k2, yr: y2 + sx, more: true}); rest = rest.slice(mm[0].length); off = b;
    }
  }
  return out;
}
const lcIsNums = s => /^[\s\d,;.–\-−‐‑‒]*\d[\s\d,;.–\-−‐‑‒]*$/.test(s);
function lcSups(B) {   // los volados que el PDF dejó en una línea suelta («8,9» encima de la línea) vuelven a la suya
  const all = B.flatMap(b => b.lines);
  const small = all.filter(l => lcIsNums(l.s) && l.s.length <= 30); if (!small.length) return B;
  const gone = new Set(), add = new Map();
  for (const n of small) { const cy = (n.y0 + n.y1) / 2;
    let best = null; for (const l of all) { if (l === n || lcIsNums(l.s) || l.y1 < cy || l.y0 > n.y1 + 2) continue;
      for (const g of l.sg || [l]) { if (n.h > g.h * .82 || g.y0 > n.y1 || cy > (g.y0 + g.y1) / 2 - g.h * .05 || n.y0 < g.y0 - g.h * .7) continue; const d = Math.min(Math.abs(n.x0 - g.x1), n.x0 > g.x0 && n.x1 < g.x1 ? 0 : 1e9); if (d < g.h * .9 && (!best || d < best.d)) best = {l, d}; } }
    if (best) { gone.add(n); (add.get(best.l) || add.set(best.l, []).get(best.l)).push(...(n.sg || [n])); } }
  if (!gone.size) return B;
  return B.map(b => ({...b, lines: b.lines.filter(l => !gone.has(l)).map(l => add.has(l) ? {...l, m: null, sg: [...(l.sg || [l]), ...add.get(l)].sort((a, c) => a.x0 - c.x0)} : l)}));
}
async function lcCitesRead(N, colsAt, L, {links = null, alive = () => true, sleep = null} = {}) {   // → {pages: Map(i → [{x0, y0, x1, y1, ks: [índices en L], lbl, kd, cont}]), kinds}
  const out = {pages: new Map(), kinds: {}}; if (!L.length) return out;
  const numd = !!L.pie || L.filter(r => r.n != null).length >= Math.max(3, L.length * .5), maxN = numd ? Math.max(...L.map(r => r.n || 0)) : 0;
  const A = numd ? null : L.map(r => lcAuthors(r.s)), first = L.reduce((a, r) => r.i < a.i || r.i === a.i && r.y < a.y ? r : a, L[0]), last = L.at(-1);
  const cand = [], inBib = (i, l) => L.pie ? L.pie.has(i) && l.y0 >= L.pie.get(i) - 2 : i > first.i && i < last.i || i === first.i && (l.y0 >= first.y - 6 && l.x1 >= first.x - 4 || l.x0 > first.x + 60 && L.some(r => r.i === i && Math.abs(r.x - l.x0) < 40 && r.y <= l.y0 + 4)) || i === last.i && i > first.i && L.some(r => r.i === i && l.y0 >= r.y - 3 && Math.abs(l.x0 - r.x) < 60);
  const end = Math.min(N, 200);
  for (let i = 0; i < end; i++) {
    let B = []; try { B = lcSups(await colsAt(i)); } catch (e) {} if (!alive()) return null;
    let bo = 0; const put = (rs, o) => rs.forEach((r, j) => cand.push({i, r, bo, ...o, ...(j ? {cont: true} : {})})), all = [];
    for (const [bi, b] of B.entries()) {
      const ls = b.lines.filter(l => !inBib(i, l)); if (!ls.length) continue; bo = bi; ls.forEach(l => { l.bo = bi; }); all.push(...ls);
      if (numd) for (const l of ls) {   // volados: trozos de solo números, más pequeños y más altos que lo de al lado
        const map = l.m ||= lcMap(l.sg || [l]), t = map.t; if ((t.match(/,/g) || []).length >= 4 && (t.match(/\p{L}\.?\s?\d+\s*[,*†‡]/gu) || []).length >= 2 && !/\p{Ll}{3,}\s+\p{Ll}{2,}\s+\p{Ll}{2,}/u.test(t)) continue;   // autores y afiliaciones
        const S = [...(l.sg || [l])].sort((a, c) => a.x0 - c.x0), isNum = g => lcIsNums(g.s);
        for (let j = 0; j < S.length; j++) {
          const g = S[j]; if (!isNum(g)) continue;
          const prev = S.slice(0, j).reverse().find(x => !isNum(x) && x.s.trim()), next = S.slice(j + 1).find(x => !isNum(x) && x.s.trim()), nb = prev && g.x0 - prev.x1 < prev.h * 1.5 ? prev : next && next.x0 - g.x1 < next.h * .6 ? next : null;
          if (!nb || !prev || g.h > nb.h * .82 || (g.y0 + g.y1) / 2 > (nb.y0 + nb.y1) / 2 - nb.h * (g.h < nb.h * .78 && /[\p{L}.,)\]”»]\s*$/u.test(prev.s) ? .04 : .1)) continue;
          if (/\d$/.test(prev.s) && g.x0 - prev.x1 < 1.2 && !/[a-z]{3}.*\d{4}$/.test(prev.s)) continue;   // 10², un exponente
          if (/(^|[^\p{L}])(m|cm|mm|km|kg|µm|nm|s|h|R|χ|p|r|I)$/u.test(prev.s.trim()) && /^\s*[−-]?[1-4]\s*$/.test(g.s)) continue;   // m², cm³, R²
          if (next && /^\p{L}/u.test(next.s) && next.x0 - g.x1 < .8) continue;
          let k = j; while (k + 1 < S.length && isNum(S[k + 1]) && S[k + 1].x0 - S[k].x1 < 2 && S[k + 1].h <= nb.h * .82) k++;   // «1», «,», «2» en trozos
          const gm = lcMap(S.slice(j, k + 1)); j = k; if (/^\s*[−-]|\d\.\d/.test(gm.t)) continue;
          for (const x of lcNumsIn(gm.t, 0, maxN)) { const r = lcRect(gm, x.a, x.b); if (r) put([r], {ns: x.ns, kd: 'sup', lbl: gm.t.slice(x.a, x.b), bf: prev.s.trimEnd().slice(-12), gt: gm.t.trim()}); }
        }
      }
      const F = lcFlow(ls), t = F.t;
      if (numd) {
        for (const m of t.matchAll(/\[((?:(?:see|cf\.|e\.g\.,?|ver|véase)\s+)?\s*\d{1,4}(?:\s*[-–—−‐‑‒,;]\s*\d{1,4})*\s*)(?:,\s*pp?\.[^\]]{1,20})?\]/g)) for (const x of lcNumsIn(m[1], m.index + 1, maxN)) put(lcRects(F, x.a, x.b), {ns: x.ns, kd: 'brk', lbl: t.slice(x.a, x.b)});
        for (const m of t.matchAll(/\((\s*\d{1,3}(?:\s*[-–—−‐‑‒,;]\s*\d{1,3})*\s*)\)/g)) {
          const before = t.slice(Math.max(0, m.index - 40), m.index); if (!before.trim() || !L.pie && /[\p{L}\d]$/u.test(before) || LC_STRUCT.test(before) || /\d[.,]\d{2}|%/.test(m[1]) || F.P.some(p => p.a === m.index) && /[.:;]\s*$/.test(before)) continue;
          for (const x of lcNumsIn(m[1], m.index + 1, maxN)) put(lcRects(F, x.a, x.b), {ns: x.ns, kd: 'par', lbl: t.slice(x.a, x.b)});
        }
      } else for (const x of lcAyIn(t, A)) put(lcRects(F, x.a, x.b), {k: x.k, kd: 'ay', lbl: t.slice(x.a, x.b)});
    }
    // los enlaces del propio PDF que llevan a una entrada de la bibliografía
    const lk = links?.get(i); if (lk?.length) {
      let prev = null; const seg = all.flatMap(l => (l.m ||= lcMap(l.sg || [l])) && l.m.M.map(m => ({m, l})));
      for (const a of [...lk].sort((a, b) => Math.abs(a.y0 - b.y0) < 4 ? a.x0 - b.x0 : a.y0 - b.y0)) {
        if (!a.t || a.t.i < first.i || a.t.i > last.i) { prev = null; continue; }
        let s = ''; const H = []; for (const {m, l} of seg) { const g = m.g, gy = (g.y0 + g.y1) / 2; if (gy < a.y0 - 2 || gy > a.y1 + 2 || g.x1 <= a.x0 + .3 || g.x0 >= a.x1 - .3) continue; const n = m.b - m.a, w = g.x1 - g.x0 || 1, V = lcAdv(g, l.m.t.slice(m.a, m.b)), near = x => { const f = (x - g.x0) / w; let k = 0; while (k < n && Math.abs(V[k + 1] - f) <= Math.abs(V[k] - f)) k++; return k; }, p0 = near(a.x0), p1 = near(a.x1); if (p1 > p0) { s += l.m.t.slice(m.a + p0, m.a + p1); H.push(l); } }
        s = s.trim(); if (!s) { prev = null; continue; }
        if (numd) { const ns = lcNumsIn(s, 0, maxN); if (!ns.length || !/^[\s\d,;.()[\]–—\-−‐‑‒]+$/.test(s)) continue; cand.push({i, r: a, bo: H[0].bo, ns: [...new Set(ns.flatMap(x => x.ns))], kd: 'lnk', lbl: s.replace(/^[\s,;([]+|[\s,;)\]]+$/g, '')}); continue; }
        let k = -1, bd = 1e9; if (a.t.y != null) L.forEach((r, q) => { if (r.i !== a.t.i || a.t.x > 1 && Math.abs(r.x - a.t.x) > 60) return; const d = r.y - a.t.y; if (d > -6 && d < 26 && Math.abs(d) < bd) { bd = Math.abs(d); k = q; } });
        const yr = (/(?<!\d)((?:1[5-9]|20)\d{2})[a-z]?(?!\d)/.exec(s) || [])[1], nms = (s.match(/[\p{Lu}][\p{L}'’-]+/gu) || []).map(lcNam);
        if (k >= 0 && yr && A[k] && !L[k].s.includes(yr)) k = -1; if (k < 0 && yr && nms.length) k = lcPickAY(A, nms[0], nms[1] || '', /al\b/.test(s), yr, ''); if (k < 0 || !yr && !nms.length && !/al\b/.test(s)) { prev = null; continue; }
        const cont = !!prev && prev.k === k && (!prev.yr || !yr) && (Math.abs(a.y0 - prev.a.y0) > 4 ? a.x0 < prev.a.x0 || a.y0 < prev.a.y0 : a.x0 - prev.a.x1 < 12);
        cand.push({i, r: a, bo: H[0].bo, k, kd: 'lnk', lbl: s.replace(/^[\s,;(]+|[\s,;]+$/g, '').replace(/^([^(]*)\)$/, '$1'), ...(cont ? {cont: true} : {})}); prev = {k, a, yr: cont ? prev.yr || yr : yr};
      }
    }
    if (sleep && i % 3 === 2) await sleep();
  }
  // con enlaces: el estilo del documento es el de lo escrito que cae sobre los enlaces, y lo escrito solo añade lo que los enlaces no traen (el 6 de «5–7»)
  const nl = cand.filter(c => c.kd === 'lnk').length, over = (a, b) => a.i === b.i && a.r.x0 < b.r.x1 - .5 && a.r.x1 > b.r.x0 + .5 && a.r.y0 < b.r.y1 - 1.5 && a.r.y1 > b.r.y0 + 1.5, byP = new Map(), cnt = {}, hit = {};
  cand.forEach(c => { cnt[c.kd] = (cnt[c.kd] || 0) + 1; if (c.kd === 'lnk') (byP.get(c.i) || byP.set(c.i, []).get(c.i)).push(c); });
  if (nl) for (const c of cand) if (c.kd !== 'lnk' && (c.ov = (byP.get(c.i) || []).filter(l => over(c, l))).length && nl >= 3) hit[c.kd] = (hit[c.kd] || 0) + 1;
  delete cnt.lnk; const mx = Math.max(0, ...Object.values(cnt)), hx = Math.max(0, ...Object.values(hit)), on = {};
  for (const [k, v] of Object.entries(cnt)) on[k] = hx >= 3 ? (hit[k] || 0) >= hx * .3 : k === 'ay' ? v >= 1 : v >= (k === 'par' ? 3 : 2) && v >= mx * .5;
  const ksOf = c => c.k != null ? [c.k] : c.ns.map(n => lcPickN(L, n, c.i)).filter(k => k >= 0), drop = new Set();
  for (const c of cand) { if (c.kd === 'lnk' || !c.ov?.length) continue; const ks = new Set(ksOf(c)), lks = new Set(c.ov.flatMap(ksOf));
    if (on[c.kd] && ks.size && (numd || ks.size > lks.size && [...lks].every(k => ks.has(k)))) c.ov.forEach(l => drop.add(l)); else drop.add(c); }   // con números, lo escrito es más fiable; con autores, el enlace (2020a o 2020b)
  for (const c of cand.sort((a, b) => a.i - b.i || a.bo - b.bo || (Math.abs(a.r.y1 - b.r.y1) < 5 ? a.r.x0 - b.r.x0 : a.r.y1 - b.r.y1))) {   // en orden de lectura
    if (drop.has(c) || c.kd !== 'lnk' && !on[c.kd]) continue; const ks = ksOf(c); if (!ks.length) continue;
    if (!out.pages.has(c.i)) out.pages.set(c.i, []); const r = c.r; out.pages.get(c.i).push({x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, ks, lbl: c.lbl, kd: c.kd === 'lnk' ? numd ? hx >= 3 ? Object.keys(hit).sort((a, b) => hit[b] - hit[a])[0] : 'brk' : 'ay' : c.kd, ...(c.gt ? {bf: c.bf, gt: c.gt} : {}), ...(c.cont ? {cont: true} : {})});
  }
  out.kinds = on; return out;
}

async function lcPageOff(N, colsAt, pages = '') {   // el número impreso en la página menos el del archivo (página 3 del PDF = 47 de la revista → 44); null si no se sabe. pages: el campo «Páginas» del paper
  const V = new Map(), I = [...Array(N).keys()], S = N > 24 ? I.filter(i => i % Math.ceil(N / 24) === 0) : I; let seen = 0;
  for (const i of S) {
    let L = []; try { L = (await colsAt(i)).flatMap(b => b.lines).filter(l => l.s.trim()).sort((a, b) => a.y0 - b.y0); } catch (e) {} if (L.length < 3) continue; seen++;
    const top = L[0].y0, bot = L.at(-1).y1, E = L.filter(l => l.y0 < top + 26 || l.y1 > bot - 26), ns = new Set();   // solo la cabecera y el pie
    for (const l of E) for (const g of [l.s, ...(l.sg || []).map(x => x.s)]) { const t = g.trim(), a = /^\W*(\d{1,5})(?=$|[\s|·•])(?!\s*(?:of|de|\/)\s)/.exec(t), b = /(?:^|[\s|·•–-])(?:p\.\s*)?(\d{1,5})\W*$/.exec(t); for (const m of [a, b]) if (m && +m[1] > 0) ns.add(+m[1] - i - 1); }
    for (const d of ns) V.set(d, (V.get(d) || 0) + 1);
  }
  const fl = /^\s*(\d{1,6})\s*[-–—]\s*(\d{1,6})/.exec(String(pages || '')), a = fl ? +fl[1] : 0; let z = fl ? +fl[2] : 0; if (fl && z < a) z = +(fl[1].slice(0, fl[1].length - fl[2].length) + fl[2]);   // «1245-52»
  const [d, v] = [...V].sort((x, y) => y[1] - x[1] || Math.abs(x[0]) - Math.abs(y[0]))[0] || [0, 0];
  if (v >= Math.max(3, seen * .4)) return d;
  if (a && z - a + 1 === N) return a - 1; if (a && z > a && z - a + 2 === N) return a - 2;   // con una portada del repositorio delante
  return a && v >= 1 && V.has(a - 1) ? a - 1 : null;
}

/* ===== Citas dentro de un texto copiado (v0.45) =====
   Para «❝ Copiar con su cita»: qué autores cita el propio subrayado, cómo se llaman y qué marcas ([12], volados, «(Smith, 2010)») sobran al copiarlo.
   Una cita de segunda mano es {w: 'Smith y Jones', y: '2010', r: 'la referencia entera, si se sabe'}. También lo usa el complemento de Word. */
const LC_WHO_AP = String.raw`(?:(?:[Vv]an|[Vv]on|[Dd]e|[Ee]l|[Aa]l|der|den|[Dd]el|della|[Dd]i|[Dd]a|du|dos|das|la|[Ll]e|[Tt]en|ter|af|bin|ibn|St\.?|[Mm]c|[Oo]['’])\s*)*\p{Lu}[\p{L}'’‐-]*\p{Ll}[\p{L}'’‐-]*(?:\s+(?:(?:de|del|la|las|los|y|da|dos)\s+)*\p{Lu}[\p{L}'’‐-]*\p{Ll}[\p{L}'’‐-]*){0,2}`;
const LC_WHO_RX = [new RegExp(String.raw`^(${LC_WHO_AP}),\s*(?:\p{Lu}\.?[\s-]*){1,4}(?:(?:Jr|Sr|II|III)\.?)?(?=[,;:.&(\s]|$)(?!\p{Ll})`, 'u'),   // García, J. M.
  new RegExp(String.raw`^(${LC_WHO_AP})\s+\p{Lu}(?:-?\p{Lu}){0,3}(?:\s+(?:Jr|Sr|II|III)\b)?(?=[,.;:\s(]|$)`, 'u'),   // García JM
  new RegExp(String.raw`^(?:\p{Lu}\p{Ll}?\.[\s-]*){1,4}(${LC_WHO_AP})`, 'u'),   // J. M. García
  new RegExp(String.raw`^(${LC_WHO_AP}),\s+\p{Lu}\p{Ll}+(?:\s+\p{Lu}(?:\.|\p{Ll}+))?(?=[,;.&(\s]|$)`, 'u')];   // García, Juan
const LC_ACC = {'´': '\u0301', '`': '\u0300', '¨': '\u0308', '˜': '\u0303', 'ˆ': '\u0302', 'ˇ': '\u030c', '¸': '\u0327', '˚': '\u030a'};
const lcAcc = s => !/[´¨˜ˆˇ¸˚]/.test(s) ? s : s.replace(/ı\s?([´`¨ˆ])/g, (m, a) => 'i' + LC_ACC[a]).replace(/([aeiouncszyAEIOUNCSZYı])\s([´`¨˜ˆˇ¸˚])\s?(?=\p{L}|[\s,.;-]|$)/gu, (m, l, a) => (l === 'ı' ? 'i' : l) + LC_ACC[a]).replace(/([´`¨˜ˆˇ¸˚])\s?([\p{L}])/gu, (m, a, l) => (l === 'ı' ? 'i' : l) + LC_ACC[a]).normalize('NFC');   // tildes que el PDF escribe sueltas: «Garcı ´a» → «García»
const LC_WHO_2 = /^\p{Lu}\p{Ll}+(?:\s+\p{Lu}\.)?\s+(\p{Lu}[\p{L}'’-]+(?:-\p{Lu}[\p{L}'’-]+)?)/u;   // «…, and Mary Jones»
function lcWho(s) {   // quién y cuándo, de una referencia entera: {w, y, r}
  const t = lcAcc(String(s || '')).replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, '').replace(/\s+/g, ' ').trim(), ys = [...t.matchAll(/(?<![\d/–—-]|\d[.:]\s?|:\s?)(1[5-9]\d{2}|20\d{2})([a-z])?(?![\d/]|\s?[–—-]\s?\d)/g)].filter(x => +x[1] <= new Date().getFullYear() + 1);
  const ym = ys.find(x => /\(\s*$/.test(t.slice(0, x.index)) && x.index < 400) || ys.find(x => /^\s?;/.test(t.slice(x.index + x[0].length))) || ys.find(x => x.index < 300 && /[.,]\s*$/.test(t.slice(0, x.index)) && /^\.\s/.test(t.slice(x.index + x[0].length))) || ys.at(-1), y = ym ? ym[1] + (ym[2] || '') : '';
  let r = t, A = [], etal = false, sep = '';
  for (let k = 0; k < 40; k++) {
    let m = null; for (const rx of LC_WHO_RX) { m = rx.exec(r); if (m) break; } if (!m && /and|y|e|&|und/.test(sep)) m = LC_WHO_2.exec(r); if (!m) break;
    A.push(m[1].trim()); r = r.slice(m[0].length); if (/et$/.test(A.at(-1)) && /^\s*al\b/.test(r)) { A[A.length - 1] = A.at(-1).slice(0, -2); etal = true; break; } const q = /^\.?\s*(?:[,;]\s*)?(?:(?:&|and|y|e|und)\s+)?/u.exec(r); if (/^\s*[,;.]?\s*(?:&\s*|and\s+|y\s+)?(?:et\.?\s+al|\.\.\.|…|y\s+otros)/i.test(r)) { etal = true; break; }
    sep = q[0]; if (!/[,;&]|and|und|\by\b|\be\b/.test(sep) || !r.slice(sep.length)) break; r = r.slice(sep.length);
  }
  let w = A.length > 2 || etal ? A[0] + ' et al.' : A.length === 2 ? `${A[0]} y ${A[1]}` : A[0] || '';
  if (!w) { const c = ym && ym.index < 160 && /\(\s*$/.test(t.slice(0, ym.index)) ? t.slice(0, ym.index) : (t.split(/\.\s/)[0] || ''); w = c.replace(/[\s.,;(]+$/, '').slice(0, 90); }   // una entidad: «World Health Organization»
  return {w, y, r: t.slice(0, 800)};
}
const lcWhoLbl = l => { const m = /(?<!\d)((?:1[5-9]|20)\d{2}[a-z]?)(?![\d])/.exec(l); return {w: l.slice(0, m ? m.index : undefined).replace(/['’]s\s*[(,]*\s*$/, '').replace(/[\s,;()[\]]+$/g, '').replace(/^[\s,;()[\]]+/, '').replace(/\s*(?:&|\band\b|\bund\b)\s*/g, ' y ').replace(/,\s+y\s+/g, ' y ').replace(/\s+/g, ' ').trim(), y: m ? m[1] : ''}; };   // de lo escrito en el texto: «Smith & Jones, 2010»
const LC_NOTAU = new Set('en in on at by for from of the a an el la los las un una since during until after before between desde hasta entre durante segun según como as see also and y e o or table tabla figure figura fig january february march april may june july august september october november december enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre jan feb mar apr jun jul aug sep sept oct nov dec spring summer autumn fall winter primavera verano otoño invierno covid copyright vol volume ley law act directive directiva'.split(' '));
function lcSecIn(t) {   // sin la bibliografía a mano: las citas autor-año escritas en un texto → [{w, y, lbl, kd: 'ay'}]
  const out = [], seen = new Set(); t = String(t || '');
  for (const m of t.matchAll(LC_AY)) {
    const mid = m[0].slice((m[1] + (m[2] || '')).length); if (!/[,(]/.test(mid) || LC_NOTAU.has(m[1].toLowerCase())) continue;
    const o = t.lastIndexOf('(', m.index), par = o >= 0 && !t.slice(o, m.index).includes(')'); if (!par && !/\(/.test(mid)) continue;   // «(Smith, 2010)» o «Smith (2010)»
    let a = m.index; const b = /((?:(?:(?:de|del|la|las|los|van|von|der|den|di|da|du|dos)|\p{Lu}[\p{L}'’-]+)\s+)+)$/u.exec(t.slice(par ? o + 1 : 0, m.index));
    if (b) { const W = b[1].trim().split(/\s+/); while (W.length && (LC_NOTAU.has(W[0].toLowerCase()) && !LC_PART.has(W[0]) || !par && /^\p{Lu}/u.test(W[0]) && (a = m.index - W.join(' ').length - 1, a <= 0 || /[.:;?!]\s*$/.test(t.slice(0, a))) && LC_NOTNAME.has(W[0].toLowerCase()))) W.shift(); a = W.length ? m.index - W.join(' ').length - 1 : m.index; }
    let end = m.index + m[0].length; if (t[end] === ')' && t.slice(a, end).includes('(')) end++;
    const lbl = t.slice(Math.max(0, a), end), S = lcWhoLbl(lbl), k = norm(S.w) + S.y; if (!S.w || seen.has(k)) continue; seen.add(k); out.push({...S, lbl, kd: 'ay'});
  }
  return out;
}
function lcSecRaw(t) {   // lo mismo sin saber qué citas tiene (en Word, de un subrayado que se sabe que cita a otros): «[12]» y los números volados pegados a la palabra
  const N = String.raw`\d{1,3}(?:\s?[,–—-]\s?\d{1,3})*`;
  return String(t || '').replace(new RegExp(String.raw`\s*\[${N}\]`, 'g'), '').replace(new RegExp(String.raw`([\p{L}]+)([.,;:)”»]*)${N}(?=[\s.,;:)]|$)`, 'gu'), (m, w, p) => w.length > 3 && /\p{Ll}$/u.test(w) || p && w.length > 1 && !/^(figs?|tabs?|eqs?|secs?|pp|cap|vol|nos?|núm|art|n)$/i.test(w) ? w + p : m).replace(/\s+([.,;:)])/g, '$1').trim();
}
function lcSecStrip(t, cs, sel = null) {   // el texto sin las marcas de sus citas: los números siempre (fuera del artículo no dicen nada); «(Smith, 2010)», solo si es la que se pone detrás (sel)
  t = String(t || ''); const num = cs.filter(c => c.kd !== 'ay'), nset = new Set(num.flatMap(c => lcNumsIn(c.lbl).flatMap(x => x.ns))), all = g => { const L = lcNumsIn(g).flatMap(x => x.ns); return L.length > 0 && L.every(n => nset.has(n)); };
  const done = new Set();
  for (const c of num) if (c.kd === 'sup' && c.gt && !done.has(c.bf + '|' + c.gt)) {
    done.add(c.bf + '|' + c.gt); const g = rxEsc(c.gt).replace(/\s+/g, '').replace(/([,;–—‐‑‒−-])/g, '\\s*$1\\s*');
    for (let n = c.bf.length; n >= 1; n = n > 4 ? n - 3 : n - 1) { const b = c.bf.slice(-n), rx = new RegExp((n === c.bf.length || t.startsWith(b) ? '' : '^') + '(' + rxEsc(b).replace(/\s+/g, '\\s+') + ')\\s*' + g + '(?!\\d)', 'u'); if (rx.test(t)) { t = t.replace(rx, '$1'); break; } }
  }
  if (num.some(c => c.kd === 'brk')) t = t.replace(/\s*\[([\d\s,;–—‐‑‒−-]+)\]/g, (m, g) => all(g) ? '' : m).replace(/\s*\[[\d\s,;–—-]*$/, '');
  if (num.some(c => c.kd === 'par')) t = t.replace(/\s*\(([\d\s,;–—‐‑‒−-]+)\)/g, (m, g) => all(g) ? '' : m);
  if (sel?.lbl && sel.kd === 'ay') { const L = rxEsc(sel.lbl.replace(/^[(\s]+|[)\s]+$/g, '')).replace(/\s+/g, '\\s+');
    t = t.replace(new RegExp(String.raw`\s*\((?:see|e\.g\.,?|cf\.|véase|ver|p\. ej\.,?)?\s*${L}(?:,?\s*(?:pp?\.|p[aá]gs?\.)\s*[\d–-]+)?\s*(?:\)|$)`, 'u'), ''); }
  return t.replace(/\s+([.,;:)])/g, '$1').replace(/\s+/g, ' ').trim();
}

'use strict';
/* ===== Importar referencias (BibTeX, RIS y DOI vía CrossRef) ===== */
const TAG_RX = /<\/?[a-z][\w:.-]*(\s+[\w:.-]+\s*=\s*("[^"]*"|'[^']*'|[^\s"'<>]+))*\s*\/?>|<!--[\s\S]*?-->|<!\[CDATA\[|\]\]>|<[!?][a-z][^<>]*>/gi;   // solo etiquetas de verdad (<jats:p>, <sub>, <i class="x">…): «p < 0.05 y r > 0.3» no lo es
const cleanText = s => { const t = document.createElement('textarea'); t.innerHTML = String(s || '').replace(TAG_RX, ''); return t.value.replace(/\s+/g, ' ').trim(); };
/* ---- v40.59: el resumen y las palabras clave de lo importado, en una nota con la plantilla «Resumen y palabras clave» (t_abs) ---- */
const absClean = s => String(s || '').replace(/<\/?(jats:)?(p|sec|title)\b[^>]*>/gi, ' ').replace(TAG_RX, '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, m => ({'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' '}[m])).replace(/^\s*(abstract|resumen|summary)(\s*[:.]\s*|\s{2,})/i, '').replace(/\s+/g, ' ').trim().slice(0, 20000);   // sin etiquetas (JATS de CrossRef) ni «Abstract» delante; también en el worker (sin document)
function kwList(...vals) {   // palabras clave de uno o varios campos («a; b», «a, b» o una por línea) → lista sin repetidas
  const out = [], seen = new Set();
  for (const v of vals.flat()) { const s = String(v || '').replace(/[{}]/g, '').trim(); if (!s) continue;
    for (const w of s.split(/;|\n|\s+·\s+/.test(s) || !s.includes(',') ? /\s*(?:;|\n|\s·\s)\s*/ : /\s*,\s*/)) { const k = w.replace(/\s+/g, ' ').replace(/[.;,]+$/, '').trim(), l = k.toLowerCase(); if (k && k.length < 120 && !seen.has(l)) { seen.add(l); out.push(k); } } }
  return out.slice(0, 80);
}
const tplAbs = () => db.settings.templates.find(t => t.id === 't_abs')?.text || TPL_ABS().text;
function absFill(text, abs, kw) {   // pone el resumen y las palabras clave detrás de sus etiquetas («**Resumen:**», «**Palabras clave:**»); si no están, al final. Solo lo que esté vacío
  const L = String(text || '').split('\n'), put = (rx, v) => { if (!v) return; const i = L.findIndex(l => rx.test(l)); if (i < 0) L.push((rx === ABS_RX ? '**Resumen:** ' : '**Palabras clave:** ') + v); else if (!L[i].replace(rx, '').replace(/^[\s*:]+/, '').trim()) L[i] = L[i].replace(/\s*$/, '') + ' ' + v; };
  put(ABS_RX, abs); put(KW_RX, kw.join('; ')); return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const ABS_RX = /^\s*\*{0,2}\s*(resumen|abstract|summary)\b[^*\n]*?:?\s*\*{0,2}\s*:?/i, KW_RX = /^\s*\*{0,2}\s*(palabras clave|keywords|key words|descriptores)\b[^*\n]*?:?\s*\*{0,2}\s*:?/i;
function absNoteAdd(p, abs, kw = []) {   // una sola nota por paper (marcada con tpl: 't_abs'); si ya está, solo rellena lo que le falte. → ¿ha cambiado?
  abs = absClean(abs); kw = kwList(kw); if (!abs && !kw.length) return false;
  const n = p.notes.find(x => x.tpl === 't_abs');
  if (n) { const c = absFill(n.content, abs, kw); if (c === n.content) return false; n.content = c; return true; }
  const nid = 'abs-' + p.id;   // el mismo en todos los dispositivos: si el paper entra a la vez en dos, al sincronizar queda una sola nota
  p.notes.push({id: ID_RX.test(nid) && !p.notes.some(x => x.id === nid) ? nid : uid(), sectionId: p.sectionIds?.find(i => db.sections.some(s => s.id === i)) || '', content: absFill(tplAbs(), abs, kw), tpl: 't_abs'}); return true;
}
function absUne(p) {   // v0.67.1: notas de resumen repetidas (de dos dispositivos o de fusionar duplicados): queda una, con la sección y lo que le falte. Si has cambiado el texto de alguna, se quedan las dos
  const L = (p.notes || []).filter(n => n?.tpl === 't_abs'); if (L.length < 2) return false;
  const parte = (n, rx) => { const l = String(n.content || '').split('\n').find(l => rx.test(l)); return l ? l.replace(rx, '').replace(/^[\s*:]+/, '').trim() : ''; }, limpio = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const solo = n => !n.also?.length && !n.tags?.length && String(n.content || '').split('\n').every(l => !l.trim() || ABS_RX.test(l) || KW_RX.test(l));   // tal como la puso GPaper
  const igual = (a, b) => [ABS_RX, KW_RX].every(rx => { const x = limpio(parte(a, rx)), y = limpio(parte(b, rx)); return !x || !y || x === y; });
  L.sort((a, b) => !!b.sectionId - !!a.sectionId || (a.id < b.id ? -1 : 1)); const fuera = new Set();   // el mismo orden en todos los dispositivos
  for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k]; if (fuera.has(a) || fuera.has(b) || !solo(b) || !igual(a, b)) continue;
    a.content = absFill(a.content, parte(b, ABS_RX), kwList(parte(b, KW_RX))); fuera.add(b); }
  if (fuera.size) p.notes = p.notes.filter(n => !fuera.has(n)); return fuera.size > 0;
}
const normTitle = s => norm(cleanText(s)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();   // en cualquier alfabeto (antes, un título en chino o en ruso quedaba vacío y contaba como igual a otro)
/* LaTeX → texto: los acentos y las letras, con la misma tabla que la extensión de VS Code (typst/vscode/extension.js, «acentos»); además, las órdenes de formato (\emph{x} → x) y los espacios */
const TEX_AC = {"'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', '=': '\u0304', '.': '\u0307', c: '\u0327', v: '\u030c', u: '\u0306', H: '\u030b', k: '\u0328', r: '\u030a'};
const TEX_LT = {ss: 'ß', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', o: 'ø', O: 'Ø', aa: 'å', AA: 'Å', l: 'ł', L: 'Ł', i: 'i', j: 'j'};
const TEX_SG = {textbackslash: '\u0001', textasciitilde: '\u0002', textasciicircum: '^'};
/* Símbolos de LaTeX que no son letras con tilde: guiones, comillas, puntos suspensivos y lo que va entre $…$ (griego, subíndices…) */
const TEX_SY = {ldots: '…', dots: '…', textellipsis: '…', textendash: '–', textemdash: '—', textquotedblleft: '“', textquotedblright: '”', textquoteleft: '‘', textquoteright: '’', guillemotleft: '«', guillemotright: '»', textregistered: '®', textcopyright: '©', copyright: '©', texttrademark: '™', textdegree: '°', degree: '°', textmu: 'µ', texteuro: '€', euro: '€', pounds: '£', textperiodcentered: '·', textbullet: '•', textexclamdown: '¡', textquestiondown: '¿',
  times: '×', pm: '±', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', approx: '≈', sim: '~', to: '→', rightarrow: '→', leftarrow: '←', infty: '∞', cdot: '·', circ: '°', partial: '∂', nabla: '∇', ell: 'ℓ',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'};
const texSym = s => s.replace(/(?<!\\)\$([^$]+?)(?<!\\)\$/g, (m, x) => /[\\^_]/.test(x) || /^\s*[A-Za-z]\s*$/.test(x) ? x.replace(/(?<!\\)[_^]\s*(?:\{([^{}]*)\}|(\w))/g, '$1$2') : m)   // «H$_2$O» → «H2O», como lo da CrossRef; «$5 y $10» se queda
  .replace(/\\([A-Za-z]+)(?![A-Za-z])\s?(?:\{\})?/g, (m, x) => Object.hasOwn(TEX_SY, x) ? TEX_SY[x] + (/^(l?dots|textendash|textemdash)$/.test(x) && /\s$/.test(m) ? ' ' : '') : m).replace(/``/g, '“').replace(/(?<!\\)''/g, '”');
const untex = s => texSym(s).replace(/\\(textbackslash|textasciitilde|textasciicircum)(?![A-Za-z])\s*(?:\{\})?/g, (_, x) => TEX_SG[x])
  .replace(/\\(['`^"~=.])\s*(?:\{\s*(\\[ij](?![A-Za-z])|[A-Za-z])\s*\}|(\\[ij](?![A-Za-z])|[A-Za-z]))|\\([cvuHkr])(?:\s*\{\s*([A-Za-z])\s*\}|\s+([A-Za-z]))/g, (_, a, x, y, b, z, w) => ((x || y || z || w).replace('\\', '') + TEX_AC[a || b]).normalize('NFC'))
  .replace(/\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i|j)(?![A-Za-z])(?:\{\}|\s)?/g, (_, x) => TEX_LT[x])
  .replace(/\\(?:emph|text(?:it|bf|sc|sl|rm|sf|tt|up|md|normal|superscript|subscript)?|mbox|math(?:rm|it|bf|sf|cal|bb)|ensuremath|underline|em|it|bf|sc|sl|rm|sf|tt|itshape|bfseries|scshape)(?![A-Za-z])\s*/g, '')
  .replace(/\\([&%$#_{}])/g, (_, c) => c === '{' || c === '}' ? '' : c).replace(/\\[-\/]/g, '').replace(/\\[ ,;:]|~/g, ' ').replace(/---/g, '—').replace(/--/g, '–')
  .replace(/[{}]/g, '').replace(/\u0001/g, '\\').replace(/\u0002/g, '~').replace(/\s+/g, ' ').trim();
const untexUrl = s => s.replace(/\\url(?![A-Za-z])\s*/g, '').replace(/\\(?:textasciitilde(?![A-Za-z])|~)\s*(?:\{\})?/g, '~').replace(/\\([&%$#_])/g, '$1').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();   // en un enlace o un DOI, «~» y «--» son parte de la dirección
const fixAuthor = a => { a = a.trim(); if (/,.*,/.test(a)) { const n = parse([a])[0]; if (n.s) return nameInv(a); } if (a.includes(',')) return a.replace(/\s*,\s*/, ', '); if (isOrg(a)) return a; const j = /^(\S+\s.*\S)\s+(jr\.?|sr\.?|iii|iv)$/i.exec(a); if (j) return `${fixAuthor(j[1])}, ${j[2]}`; const w = a.split(/\s+/); return w.length > 1 ? `${w.at(-1)}, ${w.slice(0, -1).join(' ')}` : a; };   // → «Apellido, Nombre»
const BIBT = {collection: 'libro', mvbook: 'libro', mvcollection: 'libro', bookinbook: 'capitulo', suppbook: 'capitulo', suppcollection: 'capitulo', booklet: 'libro', manual: 'libro', reference: 'libro', mvreference: 'libro', inreference: 'diccionario', mvproceedings: 'congreso', manuscript: 'preprint', preprint: 'preprint', letter: 'personal', artwork: 'audiovisual', image: 'audiovisual', performance: 'audiovisual', film: 'audiovisual', podcast: 'audio', newspaper: 'prensa', newsarticle: 'prensa', magazine: 'magacin', map: 'mapa', legal: 'legislacion', bill: 'legislacion', statute: 'legislacion', legmaterial: 'legislacion', webpage: 'web', www: 'web', blog: 'blog', presentation: 'presentacion', slides: 'presentacion', poster: 'presentacion', unpublished: 'preprint', review: 'resena', suppperiodical: 'articulo', periodical: 'magacin', thesis: 'tesis', article: 'articulo', book: 'libro', incollection: 'capitulo', inbook: 'capitulo', inproceedings: 'congreso', conference: 'congreso', proceedings: 'congreso', phdthesis: 'tesis', mastersthesis: 'tesis', techreport: 'informe', report: 'informe', standard: 'norma', patent: 'patente', dataset: 'dataset', software: 'software', legislation: 'legislacion', jurisdiction: 'jurisprudencia', movie: 'audiovisual', video: 'audiovisual', music: 'audio', audio: 'audio', misc: 'web', online: 'web', electronic: 'web'};
const RIST = {GOVDOC: 'informe', GRANT: 'informe', MANSCPT: 'preprint', SER: 'libro', CTLG: 'libro', ANCIENT: 'libro', CLSWK: 'libro', PAMP: 'libro', ART: 'audiovisual', CHART: 'audiovisual', FIGURE: 'audiovisual', MULTI: 'audiovisual', PODCST: 'audio', HEAR: 'legislacion', UNBILL: 'legislacion', AGGR: 'dataset', ICOMM: 'personal', INTV: 'entrevista', ABST: 'articulo', JFULL: 'articulo', RPRT: 'informe', STAND: 'norma', PAT: 'patente', MAP: 'mapa', DATA: 'dataset', COMP: 'software', DBASE: 'basedatos', VIDEO: 'audiovisual', MPCT: 'audiovisual', ADVS: 'audiovisual', SOUND: 'audio', MUSIC: 'audio', PCOMM: 'personal', SLIDE: 'presentacion', DICT: 'diccionario', ENCYC: 'diccionario', STAT: 'legislacion', BILL: 'legislacion', LEGAL: 'legislacion', CASE: 'jurisprudencia', NEWS: 'prensa', MGZN: 'magacin', UNPB: 'preprint', INPR: 'articulo', EJOUR: 'articulo', EBOOK: 'libro', EDBOOK: 'libro', ECHAP: 'capitulo', BLOG: 'blog', JOUR: 'articulo', BOOK: 'libro', CHAP: 'capitulo', CONF: 'congreso', CPAPER: 'congreso', THES: 'tesis', ELEC: 'web', WEB: 'web'};
const CRT = {'reference-book': 'libro', 'book-set': 'libro', 'book-series': 'libro', proceedings: 'libro', 'proceedings-series': 'libro', 'book-part': 'capitulo', 'book-section': 'capitulo', 'book-track': 'capitulo', 'standard-series': 'norma', journal: 'articulo', 'journal-volume': 'articulo', 'journal-issue': 'articulo', 'peer-review': 'resena', database: 'basedatos', component: 'dataset', grant: 'informe', 'posted-content': 'preprint', dataset: 'dataset', report: 'informe', 'report-component': 'informe', 'report-series': 'informe', standard: 'norma', 'journal-article': 'articulo', book: 'libro', monograph: 'libro', 'edited-book': 'libro', 'book-chapter': 'capitulo', 'reference-entry': 'capitulo', 'proceedings-article': 'congreso', dissertation: 'tesis'};
const P2_F = ['isbn', 'issn', 'series', 'seriesNumber', 'institution', 'docNumber', 'conferenceName', 'conferencePlace', 'conferenceDates'];
const P3_F = ['subtype', 'authorRole', 'userHandle', 'abbr', 'ecli', 'articleNum', 'advisor', 'about', 'status', 'dateEnd'];   // F3d–F3e · abreviatura y ECLI (Derecho)
const IMP_F = ['volume', 'issue', 'pages', 'publisher', 'place', 'edition', 'pubDate', 'origYear', 'thesisType', ...P2_F, ...P3_F, 'editors', 'translators', 'authorType', 'auKind', 'accessed'];   // campos que traen los importadores además de los básicos
const MON = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, ene: 1, abr: 4, ago: 8, dic: 12};
const monNum = m => { m = String(m ?? '').trim().toLowerCase(); return /^\d{1,2}$/.test(m) ? (+m >= 1 && +m <= 12 ? +m : 0) : MON[m.slice(0, 3)] || 0; };
const isoDate = (y, m, d) => { y = String(y ?? '').match(/\d{4}/)?.[0]; m = monNum(m); d = +(String(d ?? '').match(/\d{1,2}/)?.[0] || 0);   // solo si hay año, mes y día
  return y && m && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : ''; };
const origOf = v => String(v ?? '').trim().match(/^(\d{1,4})(?!\d)/)?.[1] || '';   // año de la publicación original (origdate de biblatex, original-date de CSL, OP de RIS)
const normPages = s => String(s ?? '').replace(/\s*(--|–|—)\s*/g, '-').replace(/\s+/g, ' ').trim();
const thesisFrom = (kind, bib) => { const k = String(kind ?? '').toLowerCase();   // texto libre → uno de THESIS
  if (/doctor|ph\.?d|dissert/.test(k)) return 'Tesis doctoral'; if (/grado|bachelor|undergrad|tfg/.test(k)) return 'Trabajo fin de grado';
  if (/m[aá]ster|master|tfm/.test(k)) return 'Trabajo fin de máster'; if (/carrera|pfc/.test(k)) return 'Proyecto fin de carrera';
  return bib === 'phdthesis' ? 'Tesis doctoral' : bib === 'mastersthesis' ? 'Trabajo fin de máster' : ''; };
const RXIV = /^(\w*rxiv)(?:\s+preprint)?[\s,]*(arxiv:\S+)?/i;   // «arXiv preprint arXiv:1706.03762» (así lo da Google Académico)
const kindsOf = L => { const e = L.filter(([, org]) => org); return e.length && e.length < L.length ? Object.fromEntries(e.map(([n]) => [n, 'entidad'])) : null; };   // [[autor, ¿entidad?]…] mezclados → p.auKind
const refFields = (ty, o) => {   // deja solo los campos que el tipo usa (FLD_T) y rellena el resto con valores vacíos
  const r = {volume: '', issue: '', pages: '', publisher: '', place: '', edition: '', pubDate: '', origYear: '', thesisType: '', ...Object.fromEntries([...P2_F, ...P3_F].map(k => [k, ''])), editors: [], translators: [], authorType: 'auto', accessed: ''};
  for (const k of IMP_F) if (o[k] != null && o[k] !== '' && (!FLD_T[k] || shows(k, ty))) r[k] = o[k];
  return r; };

function bibBody(t, i, cl = '}') {   // i = posición tras la llave (o el paréntesis) de apertura; devuelve [contenido, posición siguiente, ¿estaba cerrado?]
  let d = cl === '}' ? 1 : 0, j = i;
  for (; j < t.length; j++) { if (cl === ')' && !d && t[j] === ')') return [t.slice(i, j), j + 1, true]; if (t[j] === '{') d++; else if (t[j] === '}' && !--d && cl === '}') return [t.slice(i, j), j + 1, true]; }
  return [t.slice(i), j, false];
}
/* Una entrada mal escrita (una llave de más o de menos) no se lleva por delante a las siguientes: se corta donde empieza otra, se salva lo que se
   pueda y queda marcada con su motivo (r.why). Lo que no se puede leer sale como «No legible», con su texto (r.raw), en vez de desaparecer. */
const BIB_HEAD = /(?:^|\n)[ \t]*@[A-Za-z]+\s*[{(]\s*[^\s,{}()="]+\s*,/g;   // así empieza una entrada: «@article{clave,» a principio de línea
const BIB_FIELD = /(?:\n[ \t]*,?|[}\"][ \t]*,)[ \t]*[A-Za-z][\w-]*[ \t]*=[ \t]*["{\w]/;       // y así un campo
const badRef = (raw, why) => ({key: '', title: '', year: '', venue: '', doi: '', url: '', type: 'articulo', authors: [], ...refFields('articulo', {}), raw: String(raw).replace(/\s+/g, ' ').trim().slice(0, 300), why});
const BAD_BRACE = 'Le falta o le sobra una llave: revísala', BAD_READ = 'No se ha podido leer';
function bibSplit(t) {   // el texto → [{type, body, bad}], una por entrada
  const out = [], re = /@([A-Za-z]\w*)\s*([{(])/g; let m;
  while ((m = re.exec(t))) {
    const from = re.lastIndex, type = m[1].toLowerCase(), cl = m[2] === '(' ? ')' : '}';
    if (cl === ')' && !/^\s*(?:[^\s,(){}="]+\s*,|\w+\s*=|["{])/.test(t.slice(from, from + 200))) continue;   // «@algo (texto)» fuera de una entrada
    let [body, next, ok] = bibBody(t, from, cl), bad = !ok;
    BIB_HEAD.lastIndex = 0; const cut = BIB_HEAD.exec(body); if (cut) { body = body.slice(0, cut.index); next = from + cut.index; bad = true; }
    if (!bad && type !== 'comment') { const rest = /^\s*,\s*[A-Za-z][\w-]*\s*=\s*["{\w]/.test(t.slice(next, next + 200));   // se cerró antes de tiempo: detrás siguen sus campos
      if (rest) { BIB_HEAD.lastIndex = next; const h = BIB_HEAD.exec(t), end = h ? h.index : t.length, tail = t.slice(next, end); body += tail.replace(/[})]\s*$/, ''); next = end; bad = true; } }
    re.lastIndex = next; out.push({type, body, bad});
  }
  return out;
}
function bibFields(body, k, S, mal) {   // los campos de una entrada, desde la posición k; S: las abreviaturas (@string); mal: a la entrada le falta o le sobra una llave
  const f = {}; let bad = false;
  const one = () => {   // un trozo del valor: {…}, "…", una abreviatura o un número
    if (body[k] === '{') { const [v, n, ok] = bibBody(body, k + 1); if (ok && !(mal && BIB_FIELD.test(v))) { k = n; return v; }
      bad = true; const e = BIB_FIELD.exec(v), end = e ? e.index : v.length, x = v.slice(0, end).replace(/[},\s]+$/, ''); k += 1 + end; return x + '}'.repeat(Math.max(0, x.split('{').length - x.split('}').length)); }   // sin cerrar: hasta el campo siguiente
    if (body[k] === '"') { let d = 0, j = k + 1; for (; j < body.length; j++) { if (body[j] === '{') d++; else if (body[j] === '}') d--; else if (body[j] === '"' && d <= 0) break; } const v = body.slice(k + 1, j); k = j + 1; return v; }
    const m = /[^,#\n]*/y; m.lastIndex = k; const v = m.exec(body)[0].trim(); k = m.lastIndex; return S.get(v.toLowerCase()) ?? v;
  };
  while (k < body.length) {
    const nm = /[\s,]*([\w-]+)\s*=\s*/y; nm.lastIndex = k; const mm = nm.exec(body);
    if (!mm) { const e = BIB_FIELD.exec(body.slice(k)); if (/^[\s,}]*$/.test(body.slice(k))) break; bad = true; if (!e) break; k += e.index + 1; continue; }   // algo raro en medio: se sigue en el campo siguiente
    k = nm.lastIndex; let v = one(); for (let h; (h = /\s*#\s*/y, h.lastIndex = k, h.exec(body)) && h.lastIndex > k;) { k = h.lastIndex; v += one(); }   // «abreviatura # " y más"»
    const n = mm[1].toLowerCase(); if (!(n in f) || !f[n]) f[n] = v;
  }
  return [f, bad];
}
const bibNames = v => {   // los autores van separados por «and» (fuera de llaves). Sin ningún «and»: por «;», o por comas si está claro que son varias personas
  v = String(v || ''); const L = []; let d = 0, a = 0;
  for (let i = 0; i < v.length; i++) { if (v[i] === '{') d++; else if (v[i] === '}') d--; else if (!d && /\s/.test(v[i])) { const m = /^\s+and(?=\s)/i.exec(v.slice(i, i + 12)); if (m) { L.push(v.slice(a, i)); i += m[0].length - 1; a = i + 1; } } }
  L.push(v.slice(a)); const N = L.map(x => x.trim()).filter(x => x && !/^others$/i.test(x));
  if (N.length !== 1 || /[{}]/.test(N[0])) return N;
  const S = N[0].split(/\s*;\s*/).filter(Boolean); if (S.length > 1) return S;
  const C = N[0].split(/\s*,\s*/).filter(Boolean), van = x => /^\p{Lu}[\p{L}'’-]+(?:\s[\p{L}'’-]+){0,3}\s\p{Lu}{1,3}$/u.exec(x);
  if (C.length > 1 && C.every(van)) return C.map(x => { const i = x.lastIndexOf(' '); return `${x.slice(0, i)}, ${[...x.slice(i + 1)].join('. ')}.`; });   // «García A, López B»
  return C.length > 2 && C.every(x => /^\p{Lu}\S*(?:\s+\S+)+$/u.test(x)) ? C : N;   // «Juan García, Ana López, Luis Ruiz»
};
const BIB_IN = {inproceedings: 'booktitle', incollection: 'booktitle', inbook: 'booktitle', conference: 'booktitle', suppbook: 'booktitle', suppcollection: 'booktitle', bookinbook: 'booktitle', inreference: 'booktitle', article: 'journal'};
function bibHeredar(E) {   // «crossref» (y «xdata»): lo que le falta a una entrada, de la que nombra
  const K = new Map(E.filter(e => e.key).map(e => [e.key.toLowerCase(), e])), no = new Set(['title', 'subtitle', 'titleaddon', 'author', 'doi', 'url', 'abstract', 'keywords', 'note', 'annote', 'pages', 'crossref', 'xdata', 'shorttitle', 'shorthand', 'entrysubtype', 'type', 'eprint']), seen = new Set();
  const go = e => { if (seen.has(e)) return; seen.add(e);
    for (const k of [...String(e.f.xdata || '').split(','), e.f.crossref || '']) { const q = K.get(k.trim().toLowerCase()); if (!q || q === e) continue; go(q); const x = q.type === 'xdata';
      const bt = BIB_IN[e.type]; if (!x && bt && !e.f[bt] && !(bt === 'journal' && e.f.journaltitle)) { const t = q.f.booktitle || [q.f.title, q.f.subtitle].filter(Boolean).join(': ') || q.f.journal || q.f.journaltitle; if (t) e.f[bt] = t; }
      for (const [n, v] of Object.entries(q.f)) if (v && !e.f[n] && (x || !no.has(n))) e.f[n] = v; } };
  E.forEach(go);
}
function parseBib(t) {   // recorrido propio: las expresiones regulares fallan con llaves anidadas
  const out = [], S = new Map(), E = [];
  for (const {type, body, bad} of bibSplit(t)) {
    if (type === 'comment' || type === 'preamble') continue;
    if (type === 'string') { const [f] = bibFields(body, 0, S); for (const [k, v] of Object.entries(f)) S.set(k, v); continue; }
    const c = body.indexOf(','), e = body.indexOf('='), k = c >= 0 && (e < 0 || c < e) ? c + 1 : 0;   // sin clave: «@article{title = …»
    if (!k && e < 0) { if (Object.hasOwn(BIBT, type)) E.push({type, key: '', f: null, body}); continue; }
    const [f, b2] = bibFields(body, k, S, bad); E.push({type, key: k ? body.slice(0, k - 1).trim() : '', f, body, bad: bad || b2});
  }
  bibHeredar(E.filter(e => e.f));
  for (const {type, key: bkey, f, body, bad} of E) {
    if (type === 'xdata') continue;
    if (!f || !Object.keys(f).length) { out.push(badRef(body, BAD_READ)); continue; }
    if (!f.journal && f.journaltitle && f.journalsubtitle) f.journal = f.journaltitle + ': ' + f.journalsubtitle; if (f.booktitle && f.booksubtitle) f.booktitle += ': ' + f.booksubtitle;
    const g = key => untex(f[key] || ''), pick = (...ks) => ks.map(g).find(Boolean) || '', how = g('howpublished'), sub = g('entrysubtype').toLowerCase(), ty0 = BIBT[type] || 'articulo',
      ty = Object.hasOwn(TYPES, sub) ? sub : ty0 === 'articulo' && sub === 'magazine' ? 'magacin' : ty0 === 'articulo' && RXIV.test(g('journal')) ? 'preprint' : ty0 === 'articulo' && sub === 'newspaper' ? 'prensa' : ty0 === 'articulo' && /^review$/.test(sub) ? 'resena' : ty0 === 'articulo' && /^interview$/.test(sub) ? 'entrevista' : ty0 === 'web' && (sub === 'blog' || /^blog$/i.test(how.trim())) ? 'blog' : /^(web|preprint)$/.test(ty0) && (f.eprint || f.archiveprefix || /^10\.48550\//.test(normDoi(f.doi || ''))) ? 'preprint' : ty0 === 'preprint' && !/arxiv|rxiv|ssrn|preprint/i.test(how + g('publisher') + g('note') + g('url')) ? 'web' : ty0;   // F3b: prensa = @article + entrysubtype newspaper/magazine; blog = @online/@misc + entrysubtype blog
    const names = bibNames, join2 = (a, b, c) => [[a, b].filter(Boolean).join(/[?!:.]$/.test(a) ? ' ' : ': '), c].filter(Boolean).join('. ');
    const nm = a => /^\{.*\}$/.test(a) ? untex(a) : fixAuthor(untex(a)), raw = names(f.author);
    const GV = pick('organization', 'institution', 'publisher', 'journal', 'journaltitle', 'booktitle') || (/https?:|\\url|^(blog|norma|standard)$/i.test(how.trim()) ? '' : how);   // venue de los tipos F3c–F3e
    const ax = ty === 'preprint' ? (g('archiveprefix') || g('eprinttype') || (/^10\.48550\//.test(normDoi(g('doi'))) ? 'arXiv' : '')) : '', rx = RXIV.exec(g('journal')) || [], axId = g('eprint') || rx[2] || '', ev = g('eventdate').split('/'), ps = g('pubstate').toLowerCase();
    const V = {preprint: /^arxiv$/i.test(ax) ? 'arXiv' : ax || rx[1] || GV, magacin: pick('journal', 'journaltitle'), resena: pick('journal', 'journaltitle'), entrevista: pick('journal', 'journaltitle'), prensa: pick('journal', 'journaltitle'), informe: pick('institution', 'publisher', 'organization'), norma: pick('organization', 'institution', 'publisher'), patente: GV, mapa: GV, dataset: GV, software: GV, basedatos: GV, audiovisual: GV, audio: GV, redsocial: GV, ia: GV, diccionario: GV, presentacion: GV, personal: GV, legislacion: GV, jurisprudencia: pick('institution', 'organization'),
      blog: pick('journal', 'journaltitle', 'booktitle', 'organization', 'publisher') || (/https?:|\\url|^blog$/i.test(how.trim()) ? '' : how), articulo: pick('journal', 'journaltitle'), libro: pick('publisher'), capitulo: pick('booktitle'), congreso: pick('booktitle'), tesis: pick('school', 'institution'),
      web: pick('journal', 'booktitle', 'publisher', 'organization') || (/https?:|\\url/i.test(how) ? '' : how)}[ty];
    const venue = V || pick('journal', 'journaltitle', 'booktitle', 'publisher', 'school', 'institution');
    const dt = g('date'), pub = pick('publisher');
    const st = /^(in press|en prensa|forthcoming)$/i.test(g('note')), nota = [st ? '' : g('note'), g('annote') || g('annotation')].filter(Boolean).join('\n\n');
    out.push({key: KEY_RX.test(bkey) ? bkey : '', title: join2(g('title'), g('subtitle'), g('titleaddon')), year: (g('year') || dt).match(/\d{4}/)?.[0] || '', venue, doi: normDoi(untexUrl(f.doi || '')), url: untexUrl(f.url || '') || (/^\d+$/.test(g('pmid')) && !f.doi ? 'https://pubmed.ncbi.nlm.nih.gov/' + g('pmid') + '/' : ''), type: ty, authors: raw.map(nm), ...(nota ? {nota} : {}), ...(bad ? {why: BAD_BRACE, raw: body.replace(/\s+/g, ' ').trim().slice(0, 300)} : {}),
      ...refFields(ty, {volume: g('volume'), issue: pick('issue', 'number'), pages: normPages(g('pages')), publisher: pub && pub !== venue ? pub : '', place: pick('address', 'location'), edition: g('edition'),
        pubDate: ty === 'congreso' && okDate(ev[0]) ? ev[0] : /^\d{4}-\d{2}-\d{2}$/.test(dt) ? dt : isoDate(g('year'), g('month'), g('day')), origYear: origOf(g('origdate') || g('origyear')), thesisType: ty === 'tesis' ? thesisFrom(g('type'), type) : '', editors: names(f.editor).map(nm), translators: names(f.translator).map(nm), auKind: kindsOf(raw.map(a => [nm(a), /^\{[^,]*\}$/.test(a)])),
        isbn: g('isbn'), issn: g('issn'), series: g('series'), seriesNumber: g('seriesnumber'), institution: g('institution') !== venue ? g('institution') : '',
        docNumber: g('docnumber') || (ty === 'legislacion' ? '' : ty === 'preprint' && axId ? (/^arxiv$/i.test(ax) && !/^arxiv/i.test(axId) ? 'arXiv:' : '') + axId : g('number')),
        articleNum: pick('eid', 'articleno', 'article-number'), advisor: g('advisor'), about: g('about'), status: /in\s?press|forthcoming/.test(ps) || (!ps && /^(in press|en prensa|forthcoming)$/i.test(g('note'))) ? 'prensa' : ps === 'prepublished' ? 'online' : '', dateEnd: ty === 'congreso' && okDate(ev[1]) ? ev[1] : '', subtype: g('type'), authorRole: g('authorrole'), userHandle: g('userhandle'), abbr: g('shorthand'), ecli: g('ecli'), conferenceName: ty === 'congreso' || ty === 'capitulo' ? '' : g('booktitle'), conferencePlace: '', conferenceDates: '',
        authorType: raw.length && raw.every(a => /^\{[^,]*\}$/.test(a)) ? 'entidad' : 'auto', accessed: /^\d{4}-\d{2}-\d{2}$/.test(g('urldate')) ? g('urldate') : ''}),
      abs: absClean(g('abstract')), kw: kwList(g('author_keywords'), g('keywords'), g('keywords-plus'), g('keywords_plus'))});   // v40.59: resumen y palabras clave (Scopus: author_keywords y keywords; WoS: Keywords y Keywords-Plus)
  }
  return out;
}
const risDat = v => { const m = /^gestor-datos:(\{.*\})$/.exec(v || ''); try { return m ? JSON.parse(m[1]) : {}; } catch (e) { return {}; } };   // lo que RIS no tiene dónde poner (ver ris() en js/lista.js)
function finRis(r) {   // convierte los campos RIS acumulados (r.raw) en una referencia de la app
  const R = r.raw, N = r.notes, gk = /gestor:(\w+)/.exec([R.U1, ...N].join(' ')), gd = risDat(R.U2), ty = gk && Object.hasOwn(TYPES, gk[1]) ? gk[1] : r.type || (R.JO || R.JF || R.J2 || R.VL ? 'articulo' : R.BT ? 'capitulo' : R.PB || R.SN ? 'libro' : R.UR ? 'web' : 'articulo'), f = (...ks) => ks.map(k => R[k]).find(Boolean) || '';
  const GV = f('PB', 'T2', 'JO');
  const V = {preprint: GV, magacin: f('JO', 'JF', 'T2', 'J2'), resena: f('JO', 'JF', 'T2', 'J2'), entrevista: f('JO', 'JF', 'T2', 'J2'), informe: GV, norma: GV, patente: GV, mapa: GV, dataset: GV, software: GV, basedatos: GV, audiovisual: GV, audio: GV, redsocial: GV, ia: GV, presentacion: GV, personal: GV, legislacion: GV, jurisprudencia: GV, diccionario: f('T2', 'BT', 'PB'), prensa: f('JO', 'JF', 'J2', 'T2'), blog: f('T2', 'JO', 'PB'), articulo: f('JO', 'JF', 'J2', 'T2'), libro: f('PB', 'T2'), capitulo: f('T2', 'BT', 'JO'), congreso: f('T2', 'JO', 'BT'), tesis: f('PB', 'T2'), web: f('T2', 'JO', 'PB')}[ty];
  const venue = V || f('JO', 'JF', 'J2', 'T2', 'PB'), da = (R.DA || '').split('/'), y2 = (R.Y2 || '').split('/');
  const pages = R.SP && R.EP ? (R.SP === R.EP ? R.SP : expPages(`${R.SP}-${R.EP}`)) : normPages(R.SP || '');
  if (!R.DO) R.DO = r.urls.map(doiEn).find(Boolean) || '';
  if (/doi\.org\//i.test(R.UR || '')) R.UR = r.urls.find(u => !/doi\.org\//i.test(u)) || R.UR;
  const nota = [...N.filter(x => !/^gestor:/.test(x) && !/^(export date|cited by|\d+ cited by)\b/i.test(x)).map(x => absClean(x)), ...r.urls.filter(u => u !== R.UR && !/doi\.org\//i.test(u))].filter(Boolean).join('\n\n');   // las notas y las demás direcciones
  return {title: f('TI', 'T1', 'CT'), authors: r.authors, year: f('PY', 'Y1', 'DA').match(/\d{4}/)?.[0] || '', venue, doi: normDoi(R.DO || ''), url: R.UR || '', type: ty, ...(nota ? {nota} : {}),
    ...refFields(ty, {volume: R.VL, issue: R.IS, pages, publisher: ty === 'jurisprudencia' ? R.DB : R.PB && R.PB !== venue ? R.PB : '', place: R.CY, edition: R.ET, pubDate: isoDate(...da), origYear: origOf(R.OP), thesisType: ty === 'tesis' ? thesisFrom(R.M3, '') : '',
      editors: r.editors, translators: r.trs, accessed: isoDate(...y2), articleNum: ty === 'articulo' ? R.C7 : '', about: R.C4, dateEnd: okDate(R.C5) ? R.C5 : '', advisor: R.A3, status: r.press ? 'prensa' : gd.status || '', institution: gd.institution || '',
      isbn: shows('issn', ty) ? '' : R.SN, issn: shows('issn', ty) ? R.SN : '', series: R.T3, seriesNumber: shows('issue', ty) ? '' : R.IS, conferencePlace: R.AD, docNumber: R.M1, subtype: R.M3, authorRole: R.C1, userHandle: R.C2, abbr: R.J2, ecli: R.C3}), abs: absClean(R.AB || R.N2 || ''), kw: kwList(...(r.kw || []))};
}
const RIS_TAG = new Set('A1 A2 A3 A4 AB AD AN AU AV BT C1 C2 C3 C4 C5 C6 C7 C8 CA CN CP CT CY DA DB DE DI DO DP ED EP ER ET ID IS J1 J2 JA JF JO KW L1 L2 L3 L4 LA LB LK M1 M2 M3 N1 N2 NV OP PB PP PY RI RN RP SE SN SP ST T1 T2 T3 TA TI TT TY U1 U2 U3 U4 U5 UR VL VO Y1 Y2'.split(' '));
const RIS_RX = /^\s*TY\s{1,2}-/m;
function parseRis(t) {
  const out = []; let r = null, cur = '';   // cur: el campo de la línea anterior, por si sigue en la siguiente
  for (const line of t.split(/\r\n?|\n/)) {
    const m = /^\s*([A-Z][A-Z0-9])\s{1,2}-(?:\s(.*))?$/.exec(line);
    if (!m || !RIS_TAG.has(m[1])) { const v = line.trim(); if (!r || !v || !cur) continue;   // una línea sin etiqueta: sigue la de antes (resúmenes y notas de varias líneas)
      if (cur === 'KW') r.kw.push(v); else if (cur === 'N1') r.notes[r.notes.length - 1] += '\n' + v; else r.raw[cur] += ' ' + v; continue; }
    const k = m[1] === 'DI' ? 'DO' : m[1], v = (m[2] || '').trim(); cur = '';
    if (k === 'TY') { if (r) out.push(finRis(r)); r = {type: v === 'GEN' ? '' : RIST[v] || 'articulo', authors: [], editors: [], trs: [], press: /^INPR/.test(v), raw: {}, kw: [], notes: [], urls: []}; }
    else if (!r) continue;
    else if (k === 'ER') { out.push(finRis(r)); r = null; }
    else if (!v) continue;
    else if (k === 'AU' || k === 'A1') r.authors.push(fixAuthor(v));
    else if (k === 'A2' || k === 'ED') r.editors.push(fixAuthor(v));
    else if (k === 'A4') r.trs.push(fixAuthor(v));
    else if (k === 'KW' || k === 'DE' || k === 'ID') { r.kw.push(v); cur = 'KW'; }   // v40.59: palabras clave (una por línea; DE e ID: las de Web of Science)
    else if (k === 'N1') { r.notes.push(v); cur = 'N1'; }
    else { if (k === 'UR') r.urls.push(...v.split(/\s*;\s*(?=https?:)/)); if (!r.raw[k]) { r.raw[k] = k === 'UR' ? r.urls[0] : v; if (k !== 'UR') cur = k; } }
  }
  if (r) out.push(finRis(r));
  return out;
}
/* ---- PubMed (.nbib) y EndNote (.enw): se pasan a las mismas etiquetas que RIS ---- */
const NBIB_RX = /^PMID-\s*\d+/m, ENW_RX = /^%0\s+\S/m;
const NBIB_T = [[/review of|book review/i, 'JOUR'], [/preprint/i, 'UNPB'], [/^(books?|book chapter)/i, 'CHAP'], [/newspaper/i, 'NEWS']];
function nbibRis(t) {
  const out = []; let r = null, last = null;
  for (const line of t.split(/\r\n?|\n/)) {
    const m = /^([A-Z]{2,4})\s*-\s?(.*)$/.exec(line);
    if (m) { if (m[1] === 'PMID') out.push(r = {}); if (r) (r[m[1]] ||= []).push(m[2].trim()), last = r[m[1]]; else last = null; }
    else if (/^\s{4,}\S/.test(line) && last) last[last.length - 1] += ' ' + line.trim();
  }
  return out.map(r => { const g = k => r[k]?.[0] || '', id = [...(r.LID || []), ...(r.AID || [])], doi = (id.find(x => /\[doi\]/.test(x)) || '').replace(/\s*\[doi\]/, ''), dp = /^(\d{4})(?:\s+([A-Za-z]{3}))?(?:\s+(\d{1,2}))?/.exec(g('DP')) || [], pii = (id.find(x => /\[pii\]/.test(x)) || '').replace(/\s*\[pii\]/, ''), pg = g('PG');
    const ty = NBIB_T.find(([rx]) => (r.PT || []).some(p => rx.test(p)))?.[1] || (r.BTI ? 'CHAP' : 'JOUR'), d = dp[2] && dp[3] ? `${dp[1]}/${monNum(dp[2])}/${dp[3]}/` : '';
    return [`TY  - ${ty}`, ...(r.FAU || r.AU || []).map(a => 'AU  - ' + a), ...(r.CN || []).map(a => 'AU  - ' + a), 'TI  - ' + (g('TI') || g('BTI')).replace(/([^.])\.$/, '$1'), 'JO  - ' + (g('JT') || g('TA')), r.BTI && r.TI && 'T2  - ' + g('BTI'), dp[1] && 'PY  - ' + dp[1], d && 'DA  - ' + d, 'VL  - ' + g('VI'), 'IS  - ' + g('IP'),
      /^\d+\s*-/.test(pg) || pg && !/^e/i.test(pg) ? 'SP  - ' + pg : pg && 'C7  - ' + pg, !pg && pii && /^e?\d{1,7}$/i.test(pii) && 'C7  - ' + pii, 'SN  - ' + g('IS').replace(/\s*\(.*$/, ''), 'AB  - ' + g('AB'), ...(r.OT || r.MH || []).map(k => 'KW  - ' + k.replace(/\*/g, '')), 'DO  - ' + doi, `UR  - https://pubmed.ncbi.nlm.nih.gov/${g('PMID')}/`, 'ER  - '].filter(Boolean).join('\n'); }).join('\n');
}
const ENW_T = [[/journal article|electronic article/i, 'JOUR'], [/book section|chapter/i, 'CHAP'], [/book/i, 'BOOK'], [/conference/i, 'CONF'], [/thesis/i, 'THES'], [/report|government/i, 'RPRT'], [/newspaper/i, 'NEWS'], [/magazine/i, 'MGZN'], [/web|blog|online/i, 'ELEC'], [/patent/i, 'PAT'], [/statute|bill|legal/i, 'STAT'], [/case/i, 'CASE'], [/film|broadcast|audiovisual/i, 'VIDEO'], [/computer/i, 'COMP'], [/dataset/i, 'DATA'], [/manuscript|unpublished/i, 'UNPB'], [/map/i, 'MAP'], [/personal/i, 'PCOMM']];
const ENW_F = {A: 'AU', E: 'A2', Y: 'A4', T: 'TI', J: 'JO', B: 'T2', D: 'PY', V: 'VL', N: 'IS', P: 'SP', I: 'PB', C: 'CY', R: 'DO', U: 'UR', X: 'AB', K: 'KW', Z: 'N1', S: 'T3', '7': 'ET', '@': 'SN', '9': 'M3', '6': 'M1'};
function enwRis(t) {
  const out = []; let n = 0;
  for (const line of t.split(/\r\n?|\n/)) { const m = /^%(\S)\s+(.*)$/.exec(line);
    if (!m) { if (line.trim()) out.push(line.trim()); continue; }   // sigue la línea anterior
    if (m[1] === '0') { if (n++) out.push('ER  - '); out.push('TY  - ' + (ENW_T.find(([rx]) => rx.test(m[2]))?.[1] || 'GEN')); }
    else if (ENW_F[m[1]]) out.push(`${ENW_F[m[1]]}  - ${m[2]}`); else if (n) out.push('U5  - ' + m[2]); }
  return out.join('\n') + '\nER  - ';
}
/* Algunas revistas mandan a CrossRef los nombres en mayúsculas («SMITH, JOHN»): se ponen como un nombre. Los títulos, solo si son largos y van enteros en mayúsculas. */
const noShoutN = s => { s = cleanText(s); return s.length > 3 && s === s.toUpperCase() && /^[\p{Lu}\s'’-]+$/u.test(s) ? s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s; };
const noShout = s => s === s.toUpperCase() && s !== s.toLowerCase() && s.split(/\s+/).length >= 5 ? s.toLowerCase().replace(/^([^\p{L}]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase()).replace(/([.:?!]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(dna|rna|mrna|hiv|aids|covid|usa|uk|eu|who|ii|iii|iv|vi|vii|viii|ix)\b/g, x => x === 'mrna' ? 'mRNA' : x.toUpperCase()) : s;
function fromCrossref(m, doi) {   // mensaje de la API de CrossRef → referencia de la app
  const ty = CRT[m.type] || 'web', nm = a => { let f = cleanText(a.family), g = cleanText(a.given); if (!/\p{L}/u.test(f)) f = g, g = '';   // hay revistas que mandan «?» o repiten el apellido en el nombre
    if (g.includes(',') && norm(g).startsWith(norm(f) + ',')) g = g.slice(g.indexOf(',') + 1).trim(); f = f.replace(/,\s*(?:\p{Lu}\.\s*)+$/u, ''); return f ? noShoutN(f) + (g ? ', ' + noShoutN(g) : '') + (a.suffix ? ', ' + a.suffix : '') : cleanText(a.name); }, au = m.author || [], pr = m['published-print']?.['date-parts']?.[0], dp = pr?.[0] && (m.volume || m.issue) ? pr : m.issued?.['date-parts']?.[0] || [];   // con volumen, el año es el de la revista impresa (el que se cita), no el del adelanto en línea
  const sub = cleanText(m.subtitle?.[0]), t0 = cleanText(m.title?.[0]), title = noShout(sub && !normTitle(t0).includes(normTitle(sub)) ? t0 + (/[?!:.]$/.test(t0) ? ' ' : ': ') + sub : t0).replace(/^(\p{Ll})(?=\p{Ll}+\s)/u, x => x.toUpperCase());
  const tits = [...(m.title || []).slice(1), ...(m['original-title'] || [])].map(t => noShout(cleanText(t))).filter(Boolean);   // el mismo título en otros idiomas (revistas en castellano)
  const venue = cleanText(m['container-title']?.[0] || (ty === 'tesis' && m.institution?.[0]?.name) || (ty === 'preprint' && (m.institution?.[0]?.name || m['group-title'])) || m.publisher), pub = cleanText(m.publisher);
  return {title, ...(tits.length ? {tits} : {}), ...(m.abstract ? {abs: absClean(m.abstract)} : {}), authors: au.map(nm).filter(Boolean), year: String(dp[0] || ''), venue, doi, url: 'https://doi.org/' + doi, type: ty,
    ...refFields(ty, {volume: cleanText(m.volume), issue: cleanText(m.issue), pages: normPages(m.page), publisher: pub !== venue ? pub : '', place: cleanText(m['publisher-location']),
      edition: cleanText(m['edition-number']), pubDate: dp.length === 3 ? isoDate(...dp) : '', isbn: cleanText(m.ISBN?.[0]), issn: cleanText(m.ISSN?.[0]), editors: (m.editor || []).map(nm).filter(Boolean), translators: (m.translator || []).map(nm).filter(Boolean), articleNum: cleanText(m['article-number']), auKind: kindsOf(au.map(a => [nm(a), !a.family && !!a.name])),
      authorType: au.length && au.every(a => !a.family && a.name) ? 'entidad' : 'auto'})};
}
/* DOI de cualquier agencia, arXiv y PubMed. CrossRef solo conoce sus DOI: los de DataCite (arXiv, Zenodo, Figshare…), mEDRA o JaLC daban 404.
   Si CrossRef no lo tiene, se pide a doi.org en CSL-JSON (negociación de contenido; vale para todas las agencias). Un identificador de arXiv
   (2401.12345, arXiv:2401.12345v2, arxiv.org/abs/…) se convierte en su DOI (10.48550/arXiv.…); un PMID se pide a PubMed en CSL-JSON. */
const DOI_RE = /\b10\.\d{4,9}\/[^\s"<>]+/;
const doiFin = d => {   // lo que sobra detrás de un DOI: puntuación, un paréntesis que no se abrió, la vista de la revista (/full, /pdf…) o los parámetros de la dirección
  let x = String(d || '').replace(/[?#].*$|&(?:amp;)?[a-z_]+=.*$|\/-\/.*$|(?<=\d)(?:[ep]-?)?issn\b.*$/i, ''), y; do { y = x; x = x.replace(/[.,;:\]}>'"»”’]+$/, '').replace(/\/(?:full|abstract|pdf|epdf|pdfdirect|html?|meta|summary|fulltext)(?:\/.*)?$/i, '').replace(/(?<=\d)\.pdf$/i, ''); if (/\)$/.test(x) && x.split(')').length > x.split('(').length) x = x.slice(0, -1); } while (x !== y); return x; };
const DOI_NO = /^10\.\d+\/[nx.]+$|\/issn(?:[.:]?\d{4}-?\d{3}[\dx])?$|\/\(issn\)|^10\.13039\//i;   // ejemplos de plantillas (10.1145/nnnnnnn.nnnnnnn) el DOI de la revista entera y los de las entidades que financian (10.13039/…)
const doiEn = s => { let t = String(s || ''); try { t = decodeURIComponent(t); } catch (e) {} const d = normDoi(doiFin((t.match(DOI_RE) || [''])[0])); return d && !DOI_NO.test(d) ? d : ''; };   // el DOI que haya dentro de un texto o una dirección
const arxivId = raw => { const s = String(raw || '').trim(), m = s.match(/^(?:arxiv:\s*|https?:\/\/(?:www\.|export\.)?arxiv\.org\/(?:abs|pdf)\/)?(\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i);
  return m && (/^\d{4}\.\d{4,5}$/.test(m[1]) || /^(arxiv:|https?:)/i.test(s)) ? m[1] : ''; };
const pmcOf = raw => (String(raw || '').trim().match(/^(?:pmcid:?\s*)?(?:https?:\/\/(?:www\.ncbi\.nlm\.nih\.gov\/pmc\/articles|pmc\.ncbi\.nlm\.nih\.gov\/articles)\/)?PMC(\d{3,9})\/?(?:pdf\/.*)?$/i) || [, ''])[1];
const pmidOf = raw => (String(raw || '').trim().match(/^(?:pmid:?\s*|https?:\/\/(?:pubmed\.ncbi\.nlm\.nih\.gov|www\.ncbi\.nlm\.nih\.gov\/pubmed)\/)(\d{1,9})\/?$/i) || [, ''])[1];
const ARXIV_RE = /\barxiv:\s*(\d{4}\.\d{4,5}|[a-z-]{2,12}(?:\.[a-z]{2})?\/\d{7})(?:v\d+)?/i;   // el sello del margen de los PDF de arXiv
/* ---- CrossRef, en una cola única ----
   Sin identificarse, CrossRef admite una petición a la vez y pocas por segundo (menos aún en las búsquedas); si se pasa, responde 429. Aquí van de una en una,
   con un respiro entre ellas, y si dice «espera» (429) o falla un momento (5xx, sin respuesta) se vuelve a intentar dos veces. Un error que no es «no existe»
   lleva e.red = true: los datos pueden estar, solo que no se han podido consultar. */
const CR = {q: Promise.resolve(), at: 0, wait: [1500, 5000]};
const redErr = m => Object.assign(Error(m), {red: true}), pausa = ms => new Promise(r => setTimeout(r, ms));
function crJson(url) {   // → la respuesta de la API de CrossRef; null si no existe (404)
  const list = /\/works\?/.test(url), go = async () => {
    for (let i = 0; ; i++) {
      const gap = CR.at - Date.now(); if (gap > 0) await pausa(gap);
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000); let err, more = 0;
      try {
        const r = await fetch(url, {signal: ac.signal});
        if (r.ok) return await r.json(); if (r.status === 404) return null;
        err = redErr('CrossRef respondió con un error (' + r.status + ').'); err.muchas = r.status === 429; if (r.status !== 429 && r.status < 500) throw err; more = Math.min(20000, (+r.headers.get('Retry-After') || 0) * 1000);
      } catch (e) { if (e === err) throw e; if (e instanceof TypeError) throw redErr('No se pudo conectar con CrossRef (¿sin conexión, o abierta desde file://?).'); err = redErr(e.name === 'AbortError' ? 'CrossRef tardó demasiado en responder.' : e.message); }
      finally { clearTimeout(tm); CR.at = Date.now() + (list ? 1000 : 150); }
      if (i >= (err.muchas ? CR.wait.length : 1)) throw err; await pausa(Math.max(CR.wait[i], more));
    }
  };
  const p = CR.q.then(go); CR.q = p.catch(() => {}); return p;
}
async function fetchDoi(raw) {
  const ax = arxivId(raw), doi = ax ? '10.48550/arxiv.' + ax.toLowerCase() : normDoi(raw); if (!doi) throw Error('Escribe un DOI.');
  if (/^10\.48550\//.test(doi)) return fetchDoiCsl(doi);   // los de arXiv son de DataCite: CrossRef no los tiene
  let j; try { j = await crJson('https://api.crossref.org/works/' + encodeURI(doi)); }
  catch (e) { try { return await fetchDoiCsl(doi); } catch (e2) { throw e; } }   // CrossRef no responde: doi.org suele tenerlo; si tampoco, el aviso es el primero
  return j ? fromCrossref(j.message, doi) : fetchDoiCsl(doi);
}
function fromCslOne(j, doi) {   // un registro CSL-JSON (doi.org, PubMed) → referencia de la app
  const r = parseCsl(JSON.stringify([j]))[0]; if (!r || !r.title) throw Error('No se encontraron datos para ese identificador.');
  if (doi) r.doi = doi; if (!r.venue) r.venue = cleanText(j.publisher || j['container-title'] || (r.doi && /^10\.48550\//.test(r.doi) ? 'arXiv' : ''));
  if (r.publisher === r.venue) r.publisher = '';
  if (!r.url && r.doi) r.url = 'https://doi.org/' + r.doi; r.general = ''; delete r.nota; return r;
}
async function fetchDoiCsl(doi) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch('https://doi.org/' + encodeURI(doi), {signal: ac.signal, headers: {Accept: 'application/vnd.citationstyles.csl+json'}});
    if (r.status === 404) throw Error('No existe ese DOI (ni en CrossRef ni en DataCite).');
    if (!r.ok) throw redErr('doi.org respondió con un error (' + r.status + ').');
    return fromCslOne(await r.json(), doi);
  } catch (e) { if (e.red) throw e; throw (e.name === 'AbortError' || e instanceof TypeError ? redErr : Error)(e.name === 'AbortError' ? 'doi.org tardó demasiado en responder.' : e instanceof TypeError ? 'No se pudo conectar con doi.org (¿sin conexión, o abierta desde file://?).' : e instanceof SyntaxError ? 'doi.org no devolvió datos de ese DOI.' : e.message); }
  finally { clearTimeout(tm); }
}
async function fetchPmid(raw) {   // un PMID o un PMC, en PubMed
  const id = pmidOf(raw), pmc = id ? '' : pmcOf(raw); if (!id && !pmc) throw Error('Ese PMID no es válido.');
  const j = await apiJson(`https://api.ncbi.nlm.nih.gov/lit/ctxp/v1/${pmc ? 'pmc' : 'pubmed'}/?format=csl&id=${id || pmc}`, 'PubMed');
  const r = fromCslOne(Array.isArray(j) ? j[0] : j, normDoi(j?.DOI)); r.url = r.url || (pmc ? `https://pmc.ncbi.nlm.nih.gov/articles/PMC${pmc}/` : 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/'); return r;
}
/* ---- CSL-JSON (Zotero, Pandoc…) ---- */
const CSLR = {'article-journal': 'articulo', article: 'preprint', 'article-magazine': 'magacin', review: 'resena', 'review-book': 'resena', interview: 'entrevista', book: 'libro', chapter: 'capitulo', 'paper-conference': 'congreso', thesis: 'tesis', webpage: 'web',
  'article-newspaper': 'prensa', 'post-weblog': 'blog', report: 'informe', standard: 'norma', patent: 'patente', map: 'mapa', dataset: 'dataset', software: 'software', motion_picture: 'audiovisual', broadcast: 'audiovisual',
  song: 'audio', post: 'redsocial', 'entry-dictionary': 'diccionario', 'entry-encyclopedia': 'diccionario', speech: 'presentacion', personal_communication: 'personal', legislation: 'legislacion', bill: 'legislacion', legal_case: 'jurisprudencia'};
const cslArr = j => Array.isArray(j) ? j : Array.isArray(j?.items) ? j.items : j && typeof j.type === 'string' && 'title' in j && !Array.isArray(j.papers) ? [j] : null;
const isCsl = t => { try { const a = cslArr(JSON.parse(t)); return !!a && a.length > 0 && a.every(x => x && typeof x === 'object') && a.some(x => typeof x.type === 'string' && 'title' in x); } catch (e) { return false; } };   // una sin título o sin tipo no echa atrás el archivo entero
const cslFecha = d => {   // date-parts, o escrita: «2019-03-05», «12 March 2019», «marzo de 2019»
  const p = d?.['date-parts']?.[0]; if (p?.length) return p.map(Number); const s = String(d?.raw || d?.literal || (typeof d === 'string' ? d : '')); if (!s) return [];
  let m; if ((m = /(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?/.exec(s))) return [+m[1], +m[2], ...(m[3] ? [+m[3]] : [])];
  const y = +(s.match(/\b\d{4}\b/) || [])[0]; if (!y) return []; const mo = (s.match(/\p{L}{3,}/gu) || []).map(monNum).find(Boolean), da = +(s.replace(/\d{4}/, ' ').match(/\b\d{1,2}\b/) || [])[0]; return [y, ...(mo ? [mo, ...(da ? [da] : [])] : [])]; };
const CSL_G = ['subtype', 'authorRole', 'userHandle', 'advisor', 'institution', 'ecli', 'series', 'place', 'docNumber'];   // lo que CSL no tiene: va en custom.gestor (ver cslItem en js/lista.js)
const str = v => v == null ? '' : cleanText(Array.isArray(v) ? v[0] : v);
function parseCsl(t) {
  const a = cslArr(JSON.parse(t)), nm = n => n.literal || [[n['non-dropping-particle'], n.family].filter(Boolean).join(' '), [n.given, n['dropping-particle']].filter(Boolean).join(' '), n.suffix].filter(Boolean).join(', ') || n.given || '';
  const dt = cslFecha;
  return a.map(x => { const G = x.custom?.gestor || {}, ty = Object.hasOwn(TYPES, G.type || '') ? G.type : x.type === 'article' && x['container-title'] && !/rxiv|preprint|ssrn/i.test(String(x['container-title'])) ? 'articulo' : CSLR[x.type] || 'articulo', ev = x['event-date']?.['date-parts'] || [], prs = String(x.status || ''), is = dt(x.issued), ac = dt(x.accessed), ent = (x.author || []).length && x.author.every(n => n.literal), juz = ty === 'jurisprudencia', aut = str(x.authority), nota = G.v ? '' : cleanText(x.note || '');
    const pub = CSL_PUB.has(ty);
    return {...(nota ? {nota} : {}), ...(!cleanText(x.title) ? {why: BAD_READ, raw: JSON.stringify(x).slice(0, 300)} : {}), title: cleanText(x.title), authors: (x.author || []).map(nm).filter(Boolean), year: is[0] ? String(is[0]) : '', venue: cleanText(pub ? x.publisher || x['container-title'] : x['container-title'] || (juz && !/^ECLI/i.test(aut) ? aut : '') || ''), doi: normDoi(x.DOI), url: x.URL || '', type: ty,
      ...refFields(ty, {volume: str(x.volume), issue: str(x.issue), pages: normPages(x.page), publisher: pub ? '' : cleanText(x.publisher), place: str(x['publisher-place']), edition: str(x.edition), editors: (x.editor || []).map(nm).filter(Boolean), translators: (x.translator || []).map(nm).filter(Boolean), auKind: kindsOf((x.author || []).map(n => [nm(n), !!n.literal])),
        articleNum: str(x['article-number'] || (ty === 'articulo' ? x.number : '')), docNumber: str(x.number), series: str(x['collection-title']), seriesNumber: str(x['collection-number']), status: /press|forthcoming/i.test(prs) ? 'prensa' : /advance|ahead/i.test(prs) ? 'online' : '', about: str(x['reviewed-title']) || (x.interviewer || []).map(n => nm(n).split(', ').reverse().join(' ')).join(', '), thesisType: ty === 'tesis' ? thesisFrom(x.genre, '') : '', dateEnd: ev[1]?.length === 3 ? isoDate(...ev[1]) : '',
        abbr: str(x['title-short']), pubDate: ty === 'congreso' && ev[0]?.length === 3 ? isoDate(...ev[0]) : is.length === 3 ? isoDate(...is) : '', origYear: origOf(dt(x['original-date'])[0]), accessed: ac.length === 3 ? isoDate(...ac) : '', isbn: str(x.ISBN), issn: str(x.ISSN), ecli: juz && /^ECLI/i.test(aut) ? aut : '', authorType: ent ? 'entidad' : 'auto', ...Object.fromEntries(CSL_G.filter(k => typeof G[k] === 'string').map(k => [k, G[k]]))}),
      general: cleanText(x.abstract || ''), abs: absClean(x.abstract || ''), kw: kwList(...[].concat(x.keyword || [])), genAbs: true}; });   // genAbs: lo de general es el resumen (con la nota de la plantilla, no se repite)
}
/* ---- Buscar por ISBN (Open Library) o por título (CrossRef) ---- */
const isbnTxt = s => { const d = String(s || '').replace(/^isbn(?:-1[03])?[:\s]*/i, '').replace(/[\s-]/g, '').toUpperCase(); return /^(97[89]\d{10}|\d{9}[\dX])$/.test(d) ? d : ''; };   // parece un ISBN
const isbnOk = d => d.length === 13 ? [...d].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0) % 10 === 0 : [...d].reduce((a, c, i) => a + (c === 'X' ? 10 : +c) * (10 - i), 0) % 11 === 0;   // su dígito de control
const isIsbn = s => { const d = isbnTxt(s); return d && isbnOk(d) ? d : ''; };
const isDoi = s => /^10\.\d{4,9}\/\S+$/.test(normDoi(s));
async function apiJson(url, who) {   // GET con 10 s de espera y mensajes claros
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 10000);
  try { const r = await fetch(url, {signal: ac.signal}); if (!r.ok) throw Error(`${who} respondió con un error (${r.status}).`); return await r.json(); }
  catch (e) { throw (e.name === 'AbortError' || e instanceof TypeError || /\((429|5\d\d)\)/.test(e.message) ? redErr : Error)(e.name === 'AbortError' ? `${who} tardó demasiado en responder.` : e instanceof TypeError ? `No se pudo conectar con ${who} (¿sin conexión, o abierta desde file://?).` : e.message); }
  finally { clearTimeout(tm); }
}
function fromOpenLibrary(b, isbn) {   // libro de la API de Open Library → referencia de la app
  const pub = cleanText(b.publishers?.[0]?.name), pg = b.number_of_pages ? String(b.number_of_pages) : '';
  return {title: cleanText(b.title + (b.subtitle ? ': ' + b.subtitle : '')), authors: (b.authors || []).map(a => fixAuthor(cleanText(a.name))).filter(Boolean), year: (String(b.publish_date || '').match(/\d{4}/) || [''])[0],
    venue: pub, doi: '', url: b.url || '', type: 'libro', ...refFields('libro', {publisher: '', place: cleanText(b.publish_places?.[0]?.name), isbn, pages: pg})};
}
async function fetchIsbn(raw) {
  const i = isIsbn(raw); if (!i) throw Error(isbnTxt(raw) ? 'Ese ISBN tiene un dígito mal: compruébalo.' : 'Ese ISBN no es válido.');
  const j = await apiJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${i}&format=json&jscmd=data`, 'Open Library'), b = j['ISBN:' + i];
  if (!b) throw Error('Open Library no encuentra ese ISBN.');
  return fromOpenLibrary(b, i);
}
async function crTitle(q) {   // lo que CrossRef encuentra con ese título (hasta 6; puede no haber nada)
  const j = await crJson('https://api.crossref.org/works?rows=6&query.bibliographic=' + encodeURIComponent(q));
  return (j?.message?.items || []).filter(m => m.DOI && m.title?.[0]).map(m => fromCrossref(m, normDoi(m.DOI)));
}
async function searchTitle(q) {   // hasta 6 resultados de CrossRef para elegir
  q = String(q || '').trim(); if (q.length < 4) throw Error('Escribe un DOI, un ISBN o al menos unas palabras del título.');
  const L = await crTitle(q);
  if (!L.length) throw Error('CrossRef no encuentra nada con ese título.');
  return L;
}
/* ---- Texto de ScienceDirect (.txt «Export citation → Text») y citas copiadas de Google Scholar (APA, MLA, Chicago, Harvard, Vancouver) ---- */
const isSdTxt = t => /^\s*(Volume|ISSN|ISBN|Pages)\s.+,\s*$/m.test(t) && /\n\s*\(https?:\/\/[^)]+\)\s*$|https?:\/\/doi\.org\/\S+\.\s*$/m.test(t);
const sdAuthors = l => l.replace(/,\s*$/, '').split(/,\s*|\s+and\s+/).map(a => a.trim()).filter(Boolean).map(fixAuthor);
function parseSd(t) {   // un registro por bloque separado por una línea en blanco: autores, título, revista, Volume, Issue, año, páginas o número de artículo, ISSN, DOI, (URL), Abstract, Keywords
  return t.split(/\n\s*\n/).map(b => b.split(/\r?\n/).map(l => l.trim()).filter(Boolean)).filter(L => L.length >= 3 && L.some(l => /^(Volume|ISSN|ISBN|Pages)\s|doi\.org/.test(l))).map(L => {
    const r = {authors: sdAuthors(L[0]), title: L[1].replace(/,\s*$/, ''), year: '', venue: '', doi: '', url: '', type: 'articulo', general: ''}, o = {}, notes = [];
    for (const raw of L.slice(2)) { const l = raw.replace(/[,.]\s*$/, ''); let m;
      if ((m = /^Abstract:\s*(.*)$/i.exec(raw))) { notes.push('**Resumen:** ' + m[1]); r.abs = absClean(m[1]); }
      else if ((m = /^Keywords:\s*(.*)$/i.exec(raw))) { notes.push('**Palabras clave:** ' + m[1]); r.kw = kwList(m[1]); }
      else if ((m = /^Volume\s+(.+)$/i.exec(l))) o.volume = m[1];
      else if ((m = /^(?:Issue|Number)\s+(.+)$/i.exec(l))) o.issue = m[1];
      else if ((m = /^Pages?\s+(.+)$/i.exec(l))) o.pages = normPages(m[1]);
      else if ((m = /^ISSN\s+(.+)$/i.exec(l))) o.issn = m[1];
      else if ((m = /^ISBN\s+(.+)$/i.exec(l))) o.isbn = m[1];
      else if ((m = /^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i.exec(l))) r.doi = normDoi(m[1]);
      else if ((m = /^\((https?:\/\/[^)]+)\)$/.exec(l))) r.url = m[1];
      else if (/^\d{4}$/.test(l) && !r.year) r.year = l;
      else if (/^[A-Za-z]?\d+$/.test(l) && !o.pages) o.pages = l;   // número de artículo (eLocator)
      else if (!r.venue) r.venue = l;
    }
    if (o.isbn && !o.volume) r.type = 'libro';
    if (notes.length) { r.general = notes.join('\n\n'); r.genAbs = true; }
    return {...r, ...refFields(r.type, o)};
  });
}
const expPages = p => { const m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(p = normPages(p)); return m && m[2].length < m[1].length ? `${m[1]}-${m[1].slice(0, m[1].length - m[2].length)}${m[2]}` : p; };   // 129-46 → 129-146
const vipp = s => {   // «Revista, 22(1), 129-146» / «Revista 22.1 (2019): 129-146» / «Revista 22, no. 1 (2019)» → partes
  let m = /^(.*?),?\s+(\d+)(?:\(([^)]+)\)|\.(\w+)|,\s*no\.\s*(\w+))?(?:\s*\((\d{4})\))?(?:\s*[,:]\s*(?:pp?\.\s*)?([A-Za-z]?\d+(?:\s*[-–]\s*\d+)?))?\.?$/.exec(s.trim());
  return m && m[1] ? {venue: m[1].replace(/[.,]$/, ''), volume: m[2], issue: m[3] || m[4] || m[5] || '', year: m[6] || '', pages: m[7] ? expPages(m[7]) : ''} : null;
};
const splitTitle = s => { const m = /^(.+?[?!]|.+?)\.\s+(.+)$/.exec(s) || /^(.+?[?!])\s+(.+)$/.exec(s); return m ? [m[1], m[2]] : [s.replace(/\.$/, ''), '']; };
const initAuthors = s => {   // «Iyengar, S., Lelkes, Y., & Westwood, S. J.» / «Wagner, M. and Smith, J.» → pares Apellido, Iniciales
  const p = s.replace(/,?\s*(&|and|y)\s+/g, ', ').replace(/\s*…\s*|\.\.\./g, ', ').split(/,\s*/).map(x => x.trim()).filter(Boolean), out = [];
  for (let i = 0; i < p.length; i++) { if (/^([A-ZÀ-Ý]\.\s*-?)+$/.test(p[i + 1] || '')) { out.push(`${p[i]}, ${p[i + 1].replace(/\.(?=[A-ZÀ-Ý])/g, '. ')}`); i++; } else out.push(fixAuthor(p[i])); }
  return out; };
const fullAuthors = s => {   // MLA y Chicago: «Iyengar, Shanto, Yphtach Lelkes, and Sean J. Westwood» / «Iyengar, Shanto, et al.»
  s = s.replace(/,?\s*et al\.?$/, ''); const [last, first, ...rest] = s.split(/,\s*/); if (first == null) return [fixAuthor(last)];
  return [`${last}, ${first.replace(/^and\s+/, '')}`, ...rest.join(', ').split(/,\s*(?:and\s+)?|\s+and\s+/).map(a => a.replace(/^and\s+/, '').trim()).filter(Boolean).map(fixAuthor)]; };
function parseCite(c) {   // una cita con formato → referencia; null si no se reconoce
  c = c.trim().replace(/\s+/g, ' ').replace(/[“”«»]/g, '"'); let m, r = null;
  const ref = (authors, year, title, rest, book) => { const v = !book && vipp(rest), ty = v ? 'articulo' : 'libro';
    const o = v ? {volume: v.volume, issue: v.issue, pages: v.pages} : {publisher: ''};
    return {authors, year: year || v?.year || (/(\d{4})\.?$/.exec(rest)?.[1] ?? ''), title: title.replace(/[.,]$/, ''), venue: v ? v.venue : rest.replace(/,?\s*\d{4}\.?$/, '').replace(/\.$/, ''), doi: '', url: '', type: ty, ...refFields(ty, o)}; };
  if ((m = /^(.+?)\s\((\d{4})[a-z]?\)\.\s(.+)$/.exec(c))) { const [t, rest] = splitTitle(m[3]); r = ref(initAuthors(m[1]), m[2], t, rest); }   // APA
  else if ((m = /^(.+?)\.\s"(.+?)"\s*(.*)$/.exec(c))) r = ref(fullAuthors(m[1]), '', m[2], m[3]);   // MLA y Chicago (título entre comillas)
  else if ((m = /^(.+?),\s(\d{4})[a-z]?\.\s(.+)$/.exec(c))) { const [t, rest] = splitTitle(m[3]); r = ref(initAuthors(m[1]), m[2], t, rest); }   // Harvard
  else if ((m = /^(.+?)\.\s(.+?)\.\s(.+?)\.\s(\d{4})[^;]*;\s*(\d+)(?:\(([^)]+)\))?(?::\s*([A-Za-z]?\d+(?:-\d+)?))?\.?$/.exec(c)))   // Vancouver
    r = {authors: m[1].split(/,\s*/).map(a => { const x = /^(.+?)\s([A-Z]{1,3})$/.exec(a.trim()); return x ? `${x[1]}, ${[...x[2]].join('. ')}.` : fixAuthor(a); }), year: m[4], title: m[2], venue: m[3], doi: '', url: '', type: 'articulo',
      ...refFields('articulo', {volume: m[5], issue: m[6] || '', pages: m[7] ? expPages(m[7]) : ''})};
  else if ((m = /^(.+?)\.\s(.+?)\.\s(.+?),\s(\d{4})\.?$/.exec(c))) r = ref(fullAuthors(m[1]), m[4], m[2], m[3], true);   // libro en MLA o Chicago: Autor. Título. Editorial, año.
  if (!r || !r.title || !r.authors.length) return null;
  if (r.type === 'libro') r.venue = r.venue.replace(/,?\s*\d{4}$/, '');
  return r;
}
const parseCites = t => t.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(parseCite).filter(Boolean);
/* ---- Títulos casi iguales (una errata, un subtítulo de más): parecido de bigramas (Dice) ≥ 0,9, años a ±1 como mucho.
   Solo se comparan títulos que comparten la primera o la última palabra larga, así con miles de papers sigue siendo rápido. */
const bigr = t => { const s = new Set(); for (let i = 0; i < t.length - 1; i++) s.add(t.slice(i, i + 2)); return s; };
function titleSim(a, b, G = bigr) {   // a y b ya pasados por normTitle; G: los bigramas de un título (dpGroups los guarda: calcularlos era casi todo el trabajo)
  if (!a || !b) return 0; if (a === b) return 1;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (s.length >= 20 && l.startsWith(s + ' ')) return 0.95;   // el mismo título con subtítulo
  const A = G(a), B = G(b); let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return 2 * n / (A.size + B.size || 1);
}
const SIM_MIN = 0.9;
const nearKeys = t => { const w = t.split(' ').filter(x => x.length > 3 || /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(x)); return t.length < 12 ? [] : [...new Set([w[0], w.at(-1)].filter(Boolean))]; };
const yearsNear = (a, b) => !+a || !+b || Math.abs(+a - +b) <= 1;
const nums = t => (t.match(/\d+/g) || []).join(' ');   // «Parte 1» y «Parte 2» no son el mismo trabajo
const isNear = (t1, y1, t2, y2, G) => t1 !== t2 && yearsNear(y1, y2) && nums(t1) === nums(t2) && titleSim(t1, t2, G) >= SIM_MIN;
function nearIndex(L) {   // índice para buscar títulos parecidos: palabra → [{t, y, p}]
  const m = new Map(); L.forEach(p => { const t = normTitle(p.title); nearKeys(t).forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push({t, y: p.year, p}); }); }); return m;
}
const nearFind = (idx, t, y) => { for (const k of nearKeys(t)) for (const e of idx.get(k) || []) if (isNear(t, y, e.t, e.y)) return e.p; return null; };
/* ¿El mismo trabajo? Llamarse igual no basta («Editorial», «Introducción», «Reseña»): con DOI distintos, no; si se sabe el autor o el año de los dos, tienen que casar. */
const surs = L => (L || []).map(a => normTitle(String(a).includes(',') ? String(a).split(',')[0] : fixAuthor(String(a)).split(',')[0])).filter(Boolean);
function sameWork(a, b) {   // a y b ya tienen el mismo título
  const da = normDoi(a.doi), dd = normDoi(b.doi); if (da && dd) return da === dd;
  const A = surs(a.authors), B = surs(b.authors), au = A.length && B.length ? A.some(x => B.includes(x)) : null, yr = +a.year && +b.year ? yearsNear(a.year, b.year) : null;
  if (au === false || yr === false) return false; if (au || a.url && a.url === b.url) return true;
  return !(a.type === 'web' && a.url && b.url) && (normTitle(a.title).length >= 20 || !!yr && normTitle(a.venue) === normTitle(b.venue));
}
function impPrepare(refs) {   // marca duplicados (mismo DOI o mismo trabajo) frente al archivo y dentro del propio lote
  const dois = new Set(db.papers.map(p => normDoi(p.doi)).filter(Boolean)), tits = new Map(), idx = nearIndex(db.papers);
  const put = (t, p) => { if (t) (tits.get(t) || tits.set(t, []).get(t)).push(p); }; db.papers.forEach(p => put(normTitle(p.title), p));
  refs.forEach(r => { const t = normTitle(r.title), eq = t && tits.get(t) || []; r.bad = !r.title;
    r.dup = !r.bad && !!((r.doi && dois.has(normDoi(r.doi))) || eq.some(p => sameWork(r, p)));
    const like = !r.bad && !r.dup ? eq.find(p => t.length >= 20 && (!surs(p.authors).length || !surs(r.authors).length || surs(p.authors).some(x => surs(r.authors).includes(x)))) || (t && !eq.length ? nearFind(idx, t, r.year) : null) : null;   // el mismo título con otro DOI o de otro año (un preprint y su artículo): parecido, no duplicado
    r.near = like ? like.title : ''; r.on = !r.bad && !r.dup && !like;
    if (r.doi) dois.add(normDoi(r.doi)); if (t) { put(t, r); nearKeys(t).forEach(k => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push({t, y: r.year, p: r}); }); } });
  return refs;
}
const FLD = [['title', 'Título'], ['authors', 'Autores'], ['year', 'Año'], ['venue', 'Revista / editorial'], ['url', 'URL'], ['type', 'Tipo'], ['volume', 'Volumen'], ['issue', 'Número'], ['pages', 'Páginas'], ['publisher', 'Editorial'], ['place', 'Lugar'], ['edition', 'Edición'], ['articleNum', 'Número de artículo'], ['editors', 'Editores'], ['translators', 'Traductores'], ['pubDate', 'Fecha de publicación'], ['isbn', 'ISBN'], ['issn', 'ISSN']];
/* El texto de un archivo, aunque no esté en UTF-8 (programas antiguos de Windows guardan en Windows-1252, y otros, en UTF-16): antes salía «Educaci�n» */
async function fileText(f) {
  const b = new Uint8Array(await f.arrayBuffer()), dec = (e, o) => new TextDecoder(e, o).decode(b);
  if (b[0] === 0xff && b[1] === 0xfe) return dec('utf-16le'); if (b[0] === 0xfe && b[1] === 0xff) return dec('utf-16be');
  const n = Math.min(b.length, 2000); let z0 = 0, z1 = 0; for (let i = 0; i + 1 < n; i += 2) { if (!b[i]) z0++; if (!b[i + 1]) z1++; } if (z1 > n / 6) return dec('utf-16le'); if (z0 > n / 6) return dec('utf-16be');
  try { return dec('utf-8', {fatal: true}); } catch (e) { return dec('windows-1252'); }
}
/* Una hoja de cálculo (.csv) con una fila de títulos: la que exporta GPaper, o las de Zotero y Scopus */
const CSV_H = {title: ['título', 'title'], authors: ['autores', 'authors', 'author', 'autor'], year: ['año', 'year', 'publication year'], type: ['tipo', 'type', 'item type', 'document type'], venue: ['revista / editorial', 'journal / publisher', 'publication title', 'source title', 'revista', 'journal'], volume: ['volumen', 'volume'], issue: ['número', 'issue'], pages: ['páginas', 'pages'], publisher: ['editorial', 'publisher'],
  doi: ['doi'], url: ['url', 'link'], key: ['clave de cita', 'citation key'], tags: ['etiquetas', 'tags', 'manual tags'], nota: ['notas', 'notes'], abs: ['abstract note', 'abstract', 'resumen'], rating: ['valoración', 'rating'], isbn: ['isbn'], issn: ['issn']};
const CSV_T = {journalarticle: 'articulo', article: 'articulo', review: 'articulo', booksection: 'capitulo', 'book chapter': 'capitulo', book: 'libro', conferencepaper: 'congreso', 'conference paper': 'congreso', thesis: 'tesis', webpage: 'web', newspaperarticle: 'prensa', magazinearticle: 'magacin', blogpost: 'blog', report: 'informe', preprint: 'preprint', computerprogram: 'software'};
function csvRows(t) {   // texto → filas, con las comillas bien leídas; el separador es el que más se repite en la primera línea
  const h = t.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '"'), sep = [';', ',', '\t'].sort((a, b) => h.split(b).length - h.split(a).length)[0], R = [[]]; let v = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c !== '"') v += c; else if (t[i + 1] === '"') { v += '"'; i++; } else q = false; }
    else if (c === '"' && !v) q = true; else if (c === sep) { R.at(-1).push(v); v = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; R.at(-1).push(v); v = ''; R.push([]); } else v += c; }
  R.at(-1).push(v); return R.filter(r => r.some(x => x.trim()));
}
const csvHead = r => { const M = {}; r.forEach((x, i) => { const k = Object.keys(CSV_H).find(k => CSV_H[k].includes(x.replace(/^\ufeff/, '').trim().toLowerCase())); if (k && !(k in M)) M[k] = i; }); return M; };
const isCsv = t => { const l = t.split(/\r?\n/, 1)[0]; if (!/[;,\t]/.test(l) || l.length > 6000) return false; const M = csvHead(csvRows(l)[0] || []); return 'title' in M && 'authors' in M && Object.keys(M).length >= 3; };
function parseCsv(t) {
  const [h, ...R] = csvRows(t), M = csvHead(h);
  return R.map(r => { const g = k => k in M ? String(r[M[k]] ?? '').trim().replace(/^'(?=[=+\-@\t])/, '') : '', t0 = g('type'), ty = Object.keys(TYPES).find(k => TYPES[k] === t0 || tr(TYPES[k]) === t0) || CSV_TEN[t0] || CSV_T[t0.toLowerCase()] || 'articulo', key = g('key'), pub = g('publisher');
    const au = g('authors'), A = au.includes(';') ? au.split(/\s*;\s*/) : bibNames(au), venue = g('venue') || pub, tags = g('tags').split(/\s*;\s*/).filter(Boolean);
    const o = {key: KEY_RX.test(key) ? key : '', title: g('title'), authors: A.filter(Boolean).map(fixAuthor), year: (g('year').match(/\d{4}/) || [''])[0], venue, doi: doiEn(g('doi')) || normDoi(g('doi')), url: g('url'), type: ty, ...refFields(ty, {volume: g('volume'), issue: g('issue'), pages: normPages(g('pages')), publisher: pub !== venue ? pub : '', isbn: g('isbn'), issn: g('issn')}), abs: absClean(g('abs')), kw: []};
    if (g('nota')) o.nota = g('nota'); if (tags.length) o.tags = tags; if (/^[1-5]$/.test(g('rating'))) o.rating = +g('rating'); return o; });
}
const CSV_TEN = {'Journal article': 'articulo', Book: 'libro', Chapter: 'capitulo', Conference: 'congreso', Thesis: 'tesis', 'Web page': 'web', Report: 'informe', Patent: 'patente', Map: 'mapa', Dataset: 'dataset', Database: 'basedatos', Legislation: 'legislacion', Presentation: 'presentacion', 'Blog post': 'blog'};   // un CSV hecho con la app en inglés, abierto en español
/* Una lista de identificadores, uno por línea (DOI, arXiv, PMID, PMC o ISBN): se busca cada uno */
const idDe = s => { s = String(s || '').trim(); if (!s || s.length > 400) return ''; if (isDoi(s) && !/[?#]/.test(s)) { const d = normDoi(s); return /<|;2-/.test(d) ? d : doiEn(s) || d; } return doiEn(s) || (arxivId(s) && 'arXiv:' + arxivId(s)) || (x => x && 'arXiv:' + x)((ARXIV_RE.exec(s) || /arxiv\.org\/(?:abs|pdf|html)\/([\w.-]+\/\d{7}|\d{4}\.\d{4,5})/i.exec(s) || [])[1]) || (pmidOf(s) && 'PMID ' + pmidOf(s)) || (pmcOf(s) && 'PMC' + pmcOf(s)) || (/^10\./.test(normDoi(s)) ? '' : isIsbn(s)); };
const idRef = id => isDoi(id) || arxivId(id) ? fetchDoi(id) : pmidOf(id) || pmcOf(id) ? fetchPmid(id) : fetchIsbn(id);
const idList = t => { const L = t.split(/\r?\n|\s*;\s*/).map(x => x.trim()).filter(Boolean); if (!L.length) return []; const I = L.map(l => l.replace(/^(?:[-•*]|\d+[.)])\s+/, '')).map(l => l.length < 160 && l.replace(/https?:\/\/\S+|\b10\.\d{4,9}\/\S+|\b(?:doi|pmid|pmcid|isbn|arxiv)\b:?|[\d\s.-]+/gi, '').length < 12 ? idDe(l) : ''); return I.filter(Boolean).length >= L.length * .8 ? [...new Set(I.filter(Boolean))] : []; };
async function impIds(ids) {
  const refs = [], g = IMP_G = {}; let k = 0;
  for (const id of ids) { if (IMP_G !== g) return null; toast(`Buscando ${++k} de ${ids.length}…`, ids.length > 1 ? [{t: 'Parar', fn: () => { IMP_G = null; }}] : [], 60000); try { refs.push(await idRef(id)); } catch (e) { refs.push(badRef(id, e.message)); } }
  toast('Listo.', [], 600); return refs;
}
let IMP_G = null;
let IMP = {mode: '', refs: []};
function openImport(mode) {   // desde el menú del clic derecho en 📂 (o el atajo)
  ctxClose();
  if (mode === 'file') return impFile();
  IMP = {mode, refs: []}; impDraw(); $('#imp').showModal();
}
async function impFile() {
  try {
    let text;
    if (FSA) { const [h] = await showOpenFilePicker({types: [{description: 'Referencias (BibTeX, RIS o texto)', accept: {'text/plain': ['.bib', '.ris', '.nbib', '.enw', '.txt'], 'text/csv': ['.csv'], 'application/json': ['.json']}}]}); text = await fileText(await h.getFile()); }
    else { const r = await pickFile('.bib,.ris,.nbib,.enw,.txt,.csv,.json'); if (!r) return; text = r.text; }
    impText(text);
  } catch (e) { if (e.name !== 'AbortError') say('No se pudo leer el archivo: ' + e.message); }
}
const impParse = t => isCsl(t) ? parseCsl(t) : RIS_RX.test(t) ? parseRis(t) : NBIB_RX.test(t) ? parseRis(nbibRis(t)) : ENW_RX.test(t) ? parseRis(enwRis(t)) : /@\w+\s*[{(]/.test(t) ? parseBib(t) : isSdTxt(t) ? parseSd(t) : isCsv(t) ? parseCsv(t) : parseCites(t);
async function impText(t) {
  t = t.replace(/^\uFEFF/, '');
  if (/^\s*[[{]/.test(t) && !isCsl(t)) { try { if (Array.isArray(JSON.parse(t).papers)) return say('Este JSON es un proyecto de la aplicación: ábrelo con Archivo ▾ → «Abrir un archivo JSON…».'); } catch (e) {} }
  const ids = t.length < 60000 && !/@\w+\s*[{(]/.test(t) ? idList(t) : [];
  let refs; if (ids.length) { refs = await impIds(ids); if (!refs) return; }
  else if (t.length > 300000) { toast('Leyendo las referencias…', [], 30000); try { refs = await wk('parse', {t}); } catch (e) { refs = impParse(t); } toast('Listo.', [], 600); }   // un archivo grande, en segundo plano
  else refs = impParse(t);
  if (!refs.length) return say('No se reconoce ninguna referencia. Usa BibTeX (.bib), RIS (.ris), PubMed (.nbib), EndNote (.enw), CSL-JSON (.json), una hoja de cálculo (.csv) con sus títulos, el texto (.txt) de ScienceDirect, citas copiadas de Google Scholar o una lista de DOI, uno por línea.');
  IMP = {mode: 'prev', refs: impPrepare(refs)}; impDraw(); if (!$('#imp').open) $('#imp').showModal();
}
async function impDoi() {   // un DOI, un ISBN o un título (este da varios resultados para elegir)
  const v = $('#iDoi').value; $('#iMsg').textContent = 'Buscando…';
  try {
    const id = idDe(v);
    if (id) IMP = {mode: 'prev', refs: impPrepare([await idRef(id)])};
    else if (isbnTxt(v)) throw Error('Ese ISBN tiene un dígito mal: compruébalo.');
    else IMP = {mode: 'pick', q: v, refs: impPrepare(await searchTitle(v))};
    impDraw();
  } catch (e) { $('#iMsg').textContent = e.message; }
}
function impPick(i) { const r = IMP.refs[i]; if (!r) return; r.on = !r.bad; IMP = {mode: 'prev', refs: [r], from: IMP.from, fromMany: IMP.fromMany, intro: IMP.intro}; impDraw(); }   // from: desde una cita del visor; fromMany: desde «Lo que te falta» de tus PDF
function impDraw() {
  const m = IMP.mode, close = `<button data-onclick="$('#imp').close()">Cancelar</button>`;
  let h = `<div class="dh"><h2>${m === 'fill' ? 'Datos de CrossRef' : m === 'oa' ? 'Datos de OpenAlex' : 'Importar referencias'}</h2><div class="dbtn"><button data-onclick="$('#imp').close()">Cerrar ✕</button></div></div>`;
  if (m === 'oa') { const o = IMP.oa, row = (id, on, t, v) => `<label class="irow"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${t}</b><br><small>${v}</small></span></label>`;
    const L = [o.abstract && row('oa_abs', !/resumen/i.test(D.general || ''), 'Resumen → a las notas generales', esc(o.abstract.length > 400 ? o.abstract.slice(0, 400) + '…' : o.abstract)),
      o.cites != null && row('oa_cit', false, 'Número de citas → a las notas generales', `Citado ${o.cites} ${o.cites === 1 ? 'vez' : 'veces'} según OpenAlex`),
      o.pdf && row('oa_pdf', !D.url, D.url ? 'PDF en abierto → a las notas generales (ya hay URL)' : 'PDF en abierto → como URL', `<a href="${esc(o.pdf)}" target="_blank" rel="noopener noreferrer">${esc(o.pdf)}</a>`)].filter(Boolean);
    h += (o.retracted ? `<p class="retrw">⚠ <b>Este trabajo está retractado</b> según OpenAlex: la revista lo retiró. Al pulsar «Añadir» (o «Marcar») se marca en la biblioteca.</p>` : '')
      + (o.byDoi ? '' : `<p class="empty">Encontrado por el título: «${esc(o.title)}»${o.year ? ` (${esc(o.year)})` : ''}. Comprueba que es el mismo trabajo.</p>`)
      + (L.length ? '<p>Marca lo que quieras añadir:</p>' + L.join('') : '<p>OpenAlex no tiene resumen, citas ni PDF en abierto de este trabajo.</p>')
      + `<div class="row" style="margin-top:12px">${L.length || o.retracted ? `<button class="pri" data-onclick="oaGo()">${L.length ? 'Añadir' : 'Marcar como retractado'}</button>` : ''}<button data-onclick="$('#imp').close()">Cancelar</button></div>`;
    $('#imp').innerHTML = h; return; }
  if (m === 'text') h += `<textarea id="iTxt" autofocus style="min-height:220px" placeholder="Pega aquí BibTeX, RIS, el texto de ScienceDirect, una lista de DOI (uno por línea) o citas de Google Scholar (una por línea, en APA, MLA, Chicago, Harvard o Vancouver)"></textarea><div class="row" style="margin-top:10px"><button class="pri" data-onclick="impText($('#iTxt').value)">Analizar</button>${close}</div>`;
  else if (m === 'pick') h += `<p>Resultados de CrossRef para «${esc(IMP.q)}». Elige el que buscas:</p><div class="ilist">${IMP.refs.map((r, i) => `<div class="irow"><span><b>${esc(r.title)}</b>${r.dup ? ' <span class="tag-dup">Duplicado</span>' : r.near ? ` <span class="tag-dup" title="Parecido a «${esc(r.near)}»">Parecido</span>` : ''}<br><small>${esc(r.authors.slice(0, 3).join('; '))}${r.authors.length > 3 ? ' et al.' : ''}${r.year ? ' (' + esc(r.year) + ')' : ''}${r.venue ? ' · ' + esc(r.venue) : ''}</small></span><button class="sm" style="margin-left:auto" data-onclick="impPick(${i})">Elegir</button></div>`).join('')}</div><div class="row" style="margin-top:10px"><button data-onclick="openImport('doi')">← Buscar otra cosa</button>${close}</div>`;
  else if (m === 'doi') h += `<p class="empty" style="margin-top:0">Escribe un DOI (de cualquier agencia: CrossRef, DataCite, Zenodo…), un identificador de arXiv (2401.12345), un PMID (PMID 12345678) o un PMC, un ISBN (libros, en Open Library) o el título (CrossRef te propone varios resultados).</p><div class="row"><input id="iDoi" autofocus style="flex:1" placeholder="DOI, arXiv, PMID, ISBN o título" aria-label="DOI, arXiv, PMID, ISBN o título" data-onkeydown="onEnter(event,impDoi)"><button class="pri" data-onclick="impDoi()">Buscar</button></div><p id="iMsg" class="empty"></p>${close}`;
  else if (m === 'fill') {
    const j = v => Array.isArray(v) ? v.join('; ') : String(v ?? ''), r = IMP.ref, cur = k => j(D[k]), nw = k => j(r[k]), L = FLD.filter(([k]) => nw(k) && nw(k) !== cur(k) && (!FLD_T[k] || shows(k, r.type)));
    h += (L.length ? '<p>Marca los datos que quieras aplicar (por defecto, solo los campos vacíos):</p>' + L.map(([k, t]) => `<label class="irow"><input type="checkbox" id="f_${k}" ${cur(k) ? '' : 'checked'}><span><b>${t}</b><br><small>Ahora: ${esc(cur(k)) || '—'}</small><br><small>CrossRef: ${esc(nw(k))}</small></span></label>`).join('') : '<p>CrossRef no aporta datos nuevos.</p>')
      + `<div class="row" style="margin-top:12px"><button class="pri" data-onclick="fillGo()">Aplicar</button>${close}</div>`;
  } else {
    const R = IMP.refs, nd = R.filter(r => r.dup || r.near).length, nb = R.filter(r => r.bad).length, nw = R.filter(r => !r.bad && r.raw).length;
    h += (IMP.intro ? `<p class="empty" style="margin-top:0">${esc(IMP.intro)}</p>` : '') + `<p>${R.length} encontrados${nd ? ` · ${nd} posibles duplicados (desmarcados)` : ''}</p>${nb ? `<p class="impbad">⚠ ${nb === 1 ? '1 no se ha podido leer' : `${nb} no se han podido leer`}: está${nb === 1 ? '' : 'n'} en la lista, con su texto.</p>` : ''}${nw ? `<p class="impbad">⚠ ${nw === 1 ? '1 está mal escrita en el archivo' : `${nw} están mal escritas en el archivo`} y puede faltarle${nw === 1 ? '' : 's'} algo: revísala${nw === 1 ? '' : 's'}.</p>` : ''}${R.length > 1 ? `<div class="row iall" role="group" aria-label="Marcar referencias"><small>Marcar:</small><button class="sm" data-onclick="impAll('all')">Todos</button><button class="sm" data-onclick="impAll('none')">Ninguno</button>${nd ? '<button class="sm" data-onclick="impAll(\'new\')" title="Todas menos los posibles duplicados">Solo los nuevos</button>' : ''}</div>` : ''}<div class="ilist">${R.map((r, i) => `<label class="irow"><input type="checkbox" ${r.on ? 'checked' : ''} ${r.bad ? 'disabled' : ''} data-onchange="impOn(${i},this.checked)"><span><b>${esc(r.title || '(sin título)')}</b>${r.dup ? ' <span class="tag-dup">Duplicado</span>' : r.near ? ` <span class="tag-dup" title="Parecido a «${esc(r.near)}»">Parecido</span>` : ''}${r.bad ? ' <span class="tag-dup">No legible</span>' : ''}<br><small>${esc(r.authors.join('; '))}${r.year ? ' · ' + esc(r.year) : ''}${r.venue ? ' · ' + esc(r.venue) : ''}${r.why ? ' · <b>' + esc(tr(r.why)) + '</b>' + (r.raw ? `<br><span translate="no">${esc(r.raw.slice(0, 160))}${r.raw.length > 160 ? '…' : ''}</span>` : '') : r.cites != null ? ' · citado ' + r.cites + (r.cites === 1 ? ' vez' : ' veces') : ''}</small></span></label>`).join('')}</div>
      <div class="grid" style="margin-top:10px"><label>Sección<select id="iSec"><option value="">(ninguna)</option>${secOpts(sec1())}</select></label>
      <label>Etiqueta<select id="iTag"><option value="">(ninguna)</option>${db.tags.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
      <label>Estado de lectura<select id="iRd">${Object.entries(READ).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
      ${(n => n ? `<label class="qinc iabs"><input type="checkbox" id="iAbs" ${db.settings.impAbs === false ? '' : 'checked'}> Añadir el resumen y las palabras clave como nota <small>(plantilla «${esc(db.settings.templates.find(t => t.id === 't_abs')?.name || TPL_ABS().name)}»; ${n === 1 ? 'lo trae 1 referencia' : `lo traen ${n} referencias`})</small></label>` : '')(R.filter(r => r.abs || r.kw?.length).length)}
      <div class="row" style="margin-top:12px"><button class="pri" id="iGo" data-onclick="impGo()"></button>${close}</div>`;
  }
  $('#imp').innerHTML = h;
  if (m === 'doi') $('#iDoi').focus(); if (m === 'prev') impCount();
}
function impAll(k) {   // «Todos», «Ninguno» y «Solo los nuevos» (sin los posibles duplicados); las no legibles nunca. Sin repintar: la lista no se mueve
  IMP.refs.forEach(r => { r.on = !r.bad && (k === 'all' || k === 'new' && !r.dup && !r.near); });
  document.querySelectorAll('#imp .ilist input[type=checkbox]').forEach((c, i) => { c.checked = !!IMP.refs[i]?.on; }); impCount();
}
const impCount = () => $('#iGo').textContent = 'Importar ' + IMP.refs.filter(r => r.on).length;
function impGo() {
  const L = IMP.refs.filter(r => r.on); if (!L.length) return say('No hay ninguna referencia marcada.');
  const sec = $('#iSec').value, tag = $('#iTag').value, rd = $('#iRd').value, now = new Date().toISOString(), ab = $('#iAbs');
  if (ab && (db.settings.impAbs !== false) !== ab.checked) db.settings.impAbs = ab.checked;   // v40.59: se recuerda
  const useAbs = !!ab?.checked;
  const used = keysUsed();
  const n0 = db.papers.length, tg = r => [...new Set([...(tag ? [tag] : []), ...(r.tags?.length ? webTags({tagsNew: r.tags}) : [])])]; L.forEach(r => db.papers.push(NEWF({id: uid(), created: now, ...(r.key && !used.has(r.key.toLowerCase()) && used.add(r.key.toLowerCase()) ? {key: r.key} : {}), title: r.title, alias: '', reading: rd, rating: r.rating || 0, sectionIds: sec ? [sec] : [], authors: r.authors, year: r.year ? +r.year : '', url: r.url || '', type: r.type,
    venue: r.venue || '', doi: r.doi || '', ...Object.fromEntries(IMP_F.filter(k => r[k] != null).map(k => [k, r[k]])), general: [useAbs && r.genAbs && (r.abs || r.kw?.length) ? '' : r.general, r.nota].filter(Boolean).join('\n\n'), tagIds: tg(r), notes: [], cites: {}, related: [], refTo: [], history: [{t: now, s: 'Importado'}]})));
  if (useAbs) L.forEach((r, i) => absNoteAdd(db.papers[n0 + i], r.abs, r.kw));   // v40.59: el resumen y las palabras clave, en una nota con su plantilla
  bibRulesApply(db.papers.slice(n0));   // las reglas de Gestionar → Bibliografía, también a lo importado
  const rel = typeof vxRefLink === 'function' ? vxRefLink(db.papers.slice(n0).map(p => p.id)) : 0;   // desde una cita del visor, queda en Relaciones
  markDirty(); $('#imp').close(); if (VW.open && !VW.dock) RENDER_VW = true; else render(); toast(`Se añadieron ${L.length === 1 ? "1 paper" : L.length + " papers"}.${rel ? ' En Relaciones, como citado por el que lees.' : ''}`, [{t: "Deshacer", fn: undo}], 6000);   // una sola operación: un único Ctrl+Z la deshace
  const nw = db.papers.slice(n0).map(p => p.id); if (!rel) setTimeout(() => rbNewPapers(nw), 1500);   // v0.41: ¿ya los citaban tus PDF?
}
async function doiFill() {   // botón «Buscar» junto al DOI en la ventana de editar
  try { IMP = {mode: 'fill', ref: await fetchDoi(D.doi)}; impDraw(); $('#imp').showModal(); } catch (e) { say(e.message); }
}
/* ---- Completar con OpenAlex (gratuito, sin clave): resumen, número de citas y PDF en abierto ---- */
const oaAbstract = ix => { if (!ix || typeof ix !== 'object') return ''; const w = []; for (const [t, ps] of Object.entries(ix)) for (const i of ps) w[i] = t; return cleanText(w.filter(Boolean).join(' ')); };
async function fetchOpenAlex(doi, title) {
  const d = normDoi(doi), sel = 'select=id,doi,title,publication_year,cited_by_count,abstract_inverted_index,open_access,best_oa_location,is_retracted,related_works';
  let w;
  if (d) { try { w = await apiJson(`https://api.openalex.org/works/doi:${encodeURIComponent(d)}?${sel}`, 'OpenAlex'); } catch (e) { if (!/\(404\)/.test(e.message)) throw e; } }
  if (!w && String(title || '').trim().length > 5) w = (await apiJson(`https://api.openalex.org/works?per-page=1&${sel}&search=${encodeURIComponent(title)}`, 'OpenAlex')).results?.[0];
  if (!w) throw Error(d ? 'OpenAlex no encuentra ese DOI.' : 'OpenAlex no encuentra ese título.');
  const pdf = w.best_oa_location?.pdf_url || w.open_access?.oa_url || '';
  return {title: cleanText(w.title), year: w.publication_year || '', cites: Number.isInteger(w.cited_by_count) ? w.cited_by_count : null, abstract: oaAbstract(w.abstract_inverted_index), pdf: /^https?:/i.test(pdf) ? pdf : '', byDoi: !!d && normDoi(w.doi) === d, retracted: w.is_retracted === true, related: Array.isArray(w.related_works) ? w.related_works : []};
}
/* ---- OpenAlex, más allá de un paper: relaciones «cita a» entre tus papers, lo que te falta y papers parecidos (F3 y F9). Solo al pulsarlo. ---- */
const oaWid = s => (String(s || '').match(/W\d+$/) || [''])[0];
const OA_TY = {book: 'libro', 'book-chapter': 'capitulo', dissertation: 'tesis', 'proceedings-article': 'congreso', dataset: 'dataset', report: 'informe', standard: 'norma', preprint: 'articulo', article: 'articulo', review: 'articulo'};
function fromOpenAlex(w) {   // obra de OpenAlex → referencia de la app (para importarla)
  const ty = OA_TY[w.type] || 'articulo', b = w.biblio || {}, doi = normDoi(w.doi);
  return {title: cleanText(w.title || w.display_name), authors: (w.authorships || []).map(a => fixAuthor(cleanText(a.author?.display_name || ''))).filter(Boolean), year: w.publication_year ? String(w.publication_year) : '',
    venue: cleanText(w.primary_location?.source?.display_name || ''), doi, url: doi ? 'https://doi.org/' + doi : '', type: ty,
    ...refFields(ty, {volume: cleanText(b.volume), issue: cleanText(b.issue), pages: b.first_page ? normPages(b.first_page + (b.last_page && b.last_page !== b.first_page ? '-' + b.last_page : '')) : ''}),
    cites: Number.isInteger(w.cited_by_count) ? w.cited_by_count : null};
}
const OA_REF = 'id,doi,title,display_name,type,publication_year,authorships,primary_location,biblio,cited_by_count';
async function oaByIds(ids) {   // obras por su id de OpenAlex (W…), hasta 50 por petición, en el orden pedido
  const L = [...new Set(ids.map(oaWid).filter(Boolean))], M = new Map(), parts = []; for (let i = 0; i < L.length; i += 50) parts.push(L.slice(i, i + 50));
  await syPool(parts, async P => { const j = await apiJson(`https://api.openalex.org/works?per-page=50&select=${OA_REF}&filter=openalex:${P.join('|')}`, 'OpenAlex'); for (const w of j.results || []) M.set(oaWid(w.id), w); }, 2);
  return L.map(i => M.get(i)).filter(Boolean);
}
function oaSuggest(works, intro) {   // obras sugeridas → la vista previa de Importar, todas desmarcadas: se eligen a mano
  const refs = impPrepare(works.map(fromOpenAlex).filter(r => r.title)); refs.forEach(r => { r.on = false; });
  if (!refs.length) return say('OpenAlex no devolvió ninguna obra.');
  IMP = {mode: 'prev', refs, intro}; impDraw(); if (!$('#imp').open) $('#imp').showModal();
}
let REL = null;   // propuestas de relaciones y lo que te falta
async function relFind() {
  const P = db.papers.filter(p => normDoi(p.doi)); if (P.length < 2) return say('Hacen falta al menos dos papers con DOI: OpenAlex busca sus referencias por el DOI.');
  toast(`Buscando en OpenAlex las referencias de ${P.length} papers…`, [], 60000);
  let M; try { M = await oaByDois(P.map(p => p.doi), 'id,referenced_works'); } catch (e) { return toast(e.message, [], 6000); }
  const byW = new Map(), wOf = new Map(); for (const p of P) { const w = M.get(normDoi(p.doi)); if (w) { byW.set(oaWid(w.id), p); wOf.set(p.id, w); } }
  const props = [], miss = new Map();
  for (const p of P) { const w = wOf.get(p.id); if (!w) continue;
    for (const r of new Set(w.referenced_works || [])) { const id = oaWid(r), q = byW.get(id); if (q) { if (q !== p && !(p.refTo || []).includes(q.id)) props.push({a: p.id, b: q.id, on: true}); } else if (id) miss.set(id, (miss.get(id) || 0) + 1); } }
  REL = {props, miss: [...miss].sort((x, y) => y[1] - x[1]).filter(([, n]) => n >= 2).slice(0, 25), found: wOf.size, n: P.length};
  toast('Listo.', [], 800); relDraw(); if (!$('#imp').open) $('#imp').showModal();
}
function relDraw() {
  const R = REL, t = id => esc(shortTxt((x => x ? x.alias || x.title : '')(db.papers.find(p => p.id === id)))), on = R.props.filter(x => x.on).length;
  $('#imp').innerHTML = `<div class="dh"><h2>Relaciones con OpenAlex</h2><div class="dbtn"><button data-onclick="$('#imp').close()">Cerrar ✕</button></div></div><p class="empty" style="margin-top:0">${R.found} de tus ${R.n} papers con DOI están en OpenAlex. Se comparan sus listas de referencias entre sí.</p>
    <h3>«Cita a» entre tus papers</h3>${R.props.length ? `<div class="ilist">${R.props.map((x, i) => `<label class="irow"><input type="checkbox" ${x.on ? 'checked' : ''} data-onchange="relOn(${i},this.checked)"><span>«${t(x.a)}» <b>cita a</b> «${t(x.b)}»</span></label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="pri" data-onclick="relGo()" ${on ? '' : 'disabled'}>Añadir ${on === 1 ? '1 relación' : on + ' relaciones'}</button></div>` : '<p>No hay relaciones nuevas: las que OpenAlex conoce ya están puestas (o tus papers no se citan entre sí).</p>'}
    <h3>Lo que te falta</h3>${R.miss.length ? `<p>Obras que citan al menos dos de tus papers y aún no tienes (${R.miss.length}).</p><div class="row"><button data-onclick="relMiss()">Ver cuáles son y elegir…</button></div>` : '<p>Ninguna obra la citan dos o más de tus papers sin estar en la biblioteca.</p>'}
    <div class="row" style="margin-top:12px"><button style="margin-left:auto" data-onclick="$('#imp').close()">Cerrar</button></div>`;
}
function relOn(i, v) { REL.props[i].on = v; relDraw(); }
function relGo() {
  const L = REL.props.filter(x => x.on); let n = 0;
  for (const x of L) { const p = db.papers.find(q => q.id === x.a); if (p && db.papers.some(q => q.id === x.b) && !(p.refTo ||= []).includes(x.b)) { p.refTo.push(x.b); rmSet(p, 'ref', x.b, {o: 'oa', at: rmToday()}); logChange(p, 'Relación «cita a» desde OpenAlex'); n++; } }
  if (!n) return; markDirty(); $('#imp').close(); render(); if ($('#gr').open) grDraw();
  toast(`${n === 1 ? 'Se añadió 1 relación' : `Se añadieron ${n} relaciones`} «cita a».`, [{t: 'Deshacer', fn: undo}], 6000);
}
async function relMiss() {
  const cnt = new Map(REL.miss); $('#imp').querySelector('h3:last-of-type + p')?.append(' Cargando…');
  let W; try { W = await oaByIds(REL.miss.map(([id]) => id)); } catch (e) { return say(e.message); }
  W.forEach(w => { w.__n = cnt.get(oaWid(w.id)) || 0; });
  oaSuggest(W, 'Obras que citan varios de tus papers y aún no están en la biblioteca. Marca las que quieras importar.');
  IMP.refs.forEach((r, i) => { r.why = `citada por ${W[i]?.__n || 0} de tus papers`; }); impDraw();
}
async function oaRelated() {   // ficha → «Parecidos»: los related_works de OpenAlex, para importar los que quieras (F9)
  let o; try { o = await fetchOpenAlex(D.doi, D.title); } catch (e) { return say(e.message); }
  if (!o.related.length) return say('OpenAlex no tiene papers parecidos para este trabajo.');
  let W; try { W = await oaByIds(o.related.slice(0, 15)); } catch (e) { return say(e.message); }
  oaSuggest(W, `Papers parecidos a «${shortTxt(D.alias || D.title)}» según OpenAlex${o.byDoi ? '' : ' (encontrado por el título: compruébalo)'}. Marca los que quieras importar.`);
}
/* Varios DOI a la vez en OpenAlex: hasta 50 por petición con el filtro doi:a|b|c; devuelve un Map doi → obra (solo con los campos pedidos) */
async function oaByDois(dois, fields, onStep) {
  const L = [...new Set(dois.map(normDoi).filter(d => /^10\.\d{4,9}\//.test(d)))], out = new Map(), parts = [];
  for (let i = 0; i < L.length; i += 50) parts.push(L.slice(i, i + 50));
  let done = 0;
  await syPool(parts, async P => {
    const j = await apiJson(`https://api.openalex.org/works?per-page=50&select=doi,${fields}&filter=doi:${P.map(encodeURIComponent).join('|')}`, 'OpenAlex');
    for (const w of j.results || []) { const d = normDoi(w.doi); if (d) out.set(d, w); } done += P.length; onStep?.(done, L.length);
  }, 2);
  return out;
}
/* ---- ¿Algún paper retractado? (F4): OpenAlex marca las obras retiradas por la revista (is_retracted). Solo al pulsarlo: envía los DOI. ---- */
/* Cada mes, si se marcó en Configuración → Datos (envía los DOI a OpenAlex, así que hace falta decirlo antes): solo avisa de los nuevos */
const retrK = () => 'gp-retr-' + PJ.cur;
async function retrDaily() {
  if (!db.settings.retrMes || TAB.passive || document.hidden || !navigator.onLine) return; let t = 0; try { t = +localStorage.getItem(retrK()) || 0; } catch (e) { return; } if (Date.now() - t < 30 * 864e5) return;
  const pj = PJ.cur, P = db.papers.filter(p => normDoi(p.doi)); if (!P.length) return; const k = retrK(); try { localStorage.setItem(k, Date.now() - 29 * 864e5); } catch (e) { return; }   // si falla, se vuelve a intentar mañana
  let M; try { M = await oaByDois(P.map(p => p.doi), 'is_retracted'); } catch (e) { return console.debug('[retractados]', e); } if (PJ.cur !== pj) return; try { localStorage.setItem(k, Date.now()); } catch (e) {}
  const nw = db.papers.filter(p => !p.retracted && M.get(normDoi(p.doi))?.is_retracted === true); if (!nw.length) return;
  for (const p of nw) p.retracted = true; markDirty(); render();
  toast(`⚠ ${nw.length === 1 ? 'Se ha retractado 1 paper' : `Se han retractado ${nw.length} papers`} de tu biblioteca: ${nw.slice(0, 3).map(p => '«' + shortTxt(p.alias || p.title) + '»').join(', ')}${nw.length > 3 ? '…' : ''}.`, [{t: 'Ver', fn: () => { F.retr = true; render(); }}], 0);
}
function retrMesSet(on) { setCfg('retrMes', on); if (on) { try { localStorage.removeItem(retrK()); } catch (e) {} retrDaily(); } }
async function retrCheck(ids) {
  const P = (ids ? db.papers.filter(p => ids.includes(p.id)) : db.papers).filter(p => normDoi(p.doi));
  if (!P.length) return toast('Ningún paper tiene DOI: OpenAlex los busca por el DOI.', [], 4000);
  toast(`Comprobando ${P.length} papers en OpenAlex…`, [], 60000);
  let M; try { M = await oaByDois(P.map(p => p.doi), 'is_retracted'); } catch (e) { return toast(e.message, [], 6000); }
  let ch = 0; const bad = [];
  for (const p of P) { const w = M.get(normDoi(p.doi)); if (!w) continue; const r = w.is_retracted === true; if (r) bad.push(p); if (!!p.retracted !== r) { if (r) p.retracted = true; else delete p.retracted; ch++; } }
  if (ch) { markDirty(); render(); }
  toast(bad.length ? `⚠ ${bad.length === 1 ? 'Hay 1 paper retractado' : `Hay ${bad.length} papers retractados`}: ${bad.slice(0, 3).map(p => '«' + shortTxt(p.alias || p.title) + '»').join(', ')}${bad.length > 3 ? '…' : ''}.` : `Ninguno de los ${M.size} papers encontrados en OpenAlex está retractado.`,
    bad.length ? [{t: 'Ver', fn: () => { F.retr = true; render(); }}] : [], 8000);
}
/* ---- Varios papers a la vez (v0.63): completar los datos que faltan y encontrar la versión publicada de los preprints ----
   mfFill() busca cada paper en CrossRef (o doi.org) por su DOI y, sin DOI, por el título; solo propone los campos vacíos. mfPub() busca la versión publicada:
   por la relación «is-preprint-of» de CrossRef y, si no la hay (arXiv), por el mismo título con algún autor en común. Todo se revisa antes de aplicarlo y se deshace de una vez. */
let MF = {g: 0};   // {g, kind: 'fill' | 'pub', L: [{id, r, by, on, ks: [{k, on}], have}], n, no, err}
const MF_F = [...FLD.filter(([k]) => !['title', 'type', 'url'].includes(k)), ['doi', 'DOI']], MF_L = {...Object.fromEntries(FLD), doi: 'DOI'};
const mfTxt = (k, v) => k === 'type' ? TYPES[v] || '' : Array.isArray(v) ? v.join('; ') : String(v ?? '');
const mfSur = L => (L || []).map(a => norm(fixAuthor(String(a)).split(',')[0]).trim()).filter(Boolean);
const mfSame = (p, r) => { const t = normTitle(p.title), A = mfSur(p.authors), B = mfSur(r.authors); return !!t && t === normTitle(r.title) && (!A.length || !B.length || A.some(a => B.includes(a))); };   // el mismo título y algún autor en común
const PREP_RX = /^10\.(48550|21203|2139|31234|31219|26434|20944|36227)\/|^10\.1101\/\d/;   // arXiv, Research Square, SSRN, OSF, ChemRxiv, Preprints.org, TechRxiv y bioRxiv/medRxiv
const isPrep = p => p.type === 'preprint' || PREP_RX.test(normDoi(p.doi));
async function mfRun(kind, P, one) {   // busca cada paper (de 3 en 3) con el avance en la ventana; al cerrarla se para
  const g = MF.g + 1; MF = {g, kind, L: [], n: P.length, no: 0, err: 0, msg: ''}; let k = 0; const live = () => MF.g === g && $('#imp').open;
  $('#imp').innerHTML = `<h2>${kind === 'pub' ? 'Preprints ya publicados' : 'Completar datos'}</h2><p id="mfP" role="status">Buscando en CrossRef: 0 de ${P.length}…</p><div class="row"><button data-onclick="$('#imp').close()">Cancelar</button></div>`; if (!$('#imp').open) $('#imp').showModal();
  await syPool(P.map((p, i) => ({p, i})), async ({p, i}) => { if (!live()) return;
    try { const x = await one(p); if (x) MF.g === g && MF.L.push({id: p.id, i, ...x}); else if (MF.g === g) MF.no++; } catch (e) { if (MF.g === g) { MF.err++; MF.msg = e.message; } }
    if (live()) $('#mfP').textContent = `Buscando en CrossRef: ${++k} de ${P.length}…`; }, 3);
  if (!live()) return; MF.L.sort((a, b) => a.i - b.i); mfDraw();
}
function mfFill(ids) {
  ctxClose(); const S = new Set(ids || SEL), P = (S.size ? db.papers.filter(p => S.has(p.id)) : visible()).filter(p => normDoi(p.doi) || normTitle(p.title).length > 9);
  if (!P.length) return toast('No hay papers con DOI o título que buscar.', [], 4000);
  return mfRun('fill', P, async p => {
    const d = normDoi(p.doi), r = d ? await fetchDoi(d) : (await crTitle(p.title)).find(r => mfSame(p, r) && (r.type === 'preprint') === (p.type === 'preprint') && (!+p.year || !+r.year || Math.abs(p.year - r.year) < 2));
    if (!r) return null; const ks = MF_F.filter(([k]) => !mfTxt(k, p[k]).trim() && mfTxt(k, r[k]).trim() && (!FLD_T[k] || shows(k, p.type))).map(([k]) => ({k, on: true}));
    return ks.length ? {r, ks, by: d ? '' : 'title'} : null;
  });
}
function mfPub(ids) {
  ctxClose(); const P = db.papers.filter(p => isPrep(p) && (!ids || ids.includes(p.id))); if ($('#cfg').open) $('#cfg').close();
  if (!P.length) return toast('No hay ningún preprint en este proyecto.', [], 4000);
  return mfRun('pub', P, async p => {
    const d = normDoi(p.doi); let to = '', r = null;
    if (d && !/^10\.48550\//.test(d)) to = normDoi((await crJson('https://api.crossref.org/works/' + encodeURI(d)))?.message?.relation?.['is-preprint-of']?.find(x => x['id-type'] === 'doi')?.id);
    if (to && to !== d) r = await fetchDoi(to);
    else r = (await crTitle(p.title)).find(r => ['articulo', 'congreso', 'capitulo'].includes(r.type) && r.doi !== d && !PREP_RX.test(r.doi) && mfSame(p, r) && (!+p.year || !+r.year || r.year >= p.year - 1));
    if (!r || !r.title) return null; const have = db.papers.find(q => q.id !== p.id && normDoi(q.doi) === r.doi), ks = [...FLD, ['doi']].filter(([k]) => mfTxt(k, r[k]).trim() && mfTxt(k, r[k]) !== mfTxt(k, p[k]) && (k !== 'url' || !p.url || /doi\.org|arxiv|rxiv/i.test(p.url))).map(([k]) => ({k, on: true}));
    return {r, ks, by: to ? '' : 'title', on: !!to && !have, have: have?.id};
  });
}
const mfN = () => MF.kind === 'pub' ? MF.L.filter(x => x.on).length : MF.L.reduce((s, x) => s + x.ks.filter(k => k.on).length, 0);
function mfDraw() {
  const pub = MF.kind === 'pub', P = id => db.papers.find(p => p.id === id) || {title: ''}, rest = [MF.no && (pub ? `${MF.no} sin versión publicada en CrossRef` : `${MF.no} sin datos nuevos`), MF.err && `${MF.err} sin poder consultar (${MF.msg})`].filter(Boolean).join(' · ');
  const val = (x, k) => pub ? `<small translate="no">${esc(mfTxt(k, P(x.id)[k])) || '—'} → <b>${esc(mfTxt(k, x.r[k]))}</b></small>` : `<small translate="no">${esc(mfTxt(k, x.r[k]))}</small>`;
  $('#imp').innerHTML = `<h2>${pub ? 'Preprints ya publicados' : 'Completar datos'}</h2>${MF.L.length ? `<p>${pub ? 'Marca los que quieras pasar a su versión publicada. Las notas, los PDF y las etiquetas no cambian.' : 'Solo se rellenan campos vacíos. Desmarca lo que no quieras.'}</p>
    <div class="row iall" role="group" aria-label="Marcar"><small>Marcar:</small><button class="sm" data-onclick="mfAll(true)">Todos</button><button class="sm" data-onclick="mfAll(false)">Ninguno</button></div>
    <div class="ilist mfl">${MF.L.map((x, i) => { const p = P(x.id), t = `<b translate="no">${esc(p.alias || p.title)}</b>`, by = x.by ? ' <span class="tag-dup">Encontrado por el título: compruébalo</span>' : '';
      return `<div class="mfp">${pub ? `<label class="irow"><input type="checkbox" ${x.on ? 'checked' : ''} data-onchange="mfOn(${i},-1,this.checked)"><span>${t}${by}${x.have ? ' <span class="tag-dup">La versión publicada ya está en tu biblioteca</span>' : ''}</span></label>` : `<div class="mft">${t}${by}</div>`}${x.ks.map(({k, on}, j) => pub ? `<div class="mfk"><span>${MF_L[k]}</span> ${val(x, k)}</div>` : `<label class="mfk"><input type="checkbox" ${on ? 'checked' : ''} data-onchange="mfOn(${i},${j},this.checked)"><span>${MF_L[k]}</span> ${val(x, k)}</label>`).join('')}</div>`; }).join('')}</div>`
    : `<p>${pub ? 'No se ha encontrado la versión publicada de ningún preprint.' : 'No hay datos nuevos que añadir.'}</p>`}${rest ? `<p class="empty">${esc(rest)}</p>` : ''}
    <div class="row" style="margin-top:12px">${MF.L.length ? '<button class="pri" id="mfGo" data-onclick="mfGo()"></button>' : ''}<button data-onclick="$('#imp').close()">${MF.L.length ? 'Cancelar' : 'Cerrar'}</button></div>`;
  mfCount();
}
function mfCount() { const b = $('#mfGo'), n = mfN(); if (!b) return; b.disabled = !n; b.textContent = MF.kind === 'pub' ? `Actualizar ${n === 1 ? '1 paper' : n + ' papers'}` : `Añadir ${n === 1 ? '1 dato' : n + ' datos'}`; }
function mfOn(i, j, v) { const x = MF.L[i]; if (j < 0) x.on = v; else x.ks[j].on = v; mfCount(); }
function mfAll(v) { MF.L.forEach(x => { x.on = v; x.ks.forEach(k => { k.on = MF.kind === 'pub' || v; }); }); document.querySelectorAll('#imp .mfl input').forEach(c => { c.checked = v; }); mfCount(); }
function mfGo() {
  const pub = MF.kind === 'pub', ch = []; recFlush();
  for (const x of MF.L) { const p = db.papers.find(q => q.id === x.id); if (!p || pub && !x.on) continue;
    const ks = x.ks.filter(({k, on}) => on && (pub || !mfTxt(k, p[k]).trim())).map(y => y.k); if (!ks.length) continue;
    for (const k of ks) p[k] = k === 'year' ? +x.r.year || '' : structuredClone(x.r[k]);
    if (ks.includes('authors')) { if (x.r.authorType === 'entidad' && p.authorType === 'auto') { p.authorType = 'entidad'; ks.push('authorType'); } if (x.r.auKind) p.auKind = {...x.r.auKind}; else delete p.auKind; ks.push('auKind'); }
    p.modified = new Date().toISOString(); logChange(p, pub ? `Pasa a la versión publicada: ${x.r.doi}` : `Datos completados: ${ks.map(k => MF_L[k]).filter(Boolean).join(', ')}`); ch.push([p.id, [...ks, 'modified']]); }
  $('#imp').close(); if (!ch.length) return; lastRecAt = 0; markDirty(); ch.forEach(([id, ks]) => dSync(id, ks)); render();
  toast(pub ? `${nPap(ch.length)}: con los datos de la versión publicada.` : `Datos completados en ${nPap(ch.length)}.`, [{t: 'Deshacer', fn: undo}], 8000);
}
async function oaFill() {   // botón «OpenAlex» junto al DOI en la ventana de editar
  try { IMP = {mode: 'oa', oa: await fetchOpenAlex(D.doi, D.title)}; impDraw(); $('#imp').showModal(); } catch (e) { say(e.message); }
}
function oaGo() {
  const o = IMP.oa, add = s => { D.general = D.general ? D.general.replace(/\s+$/, '') + '\n\n' + s : s; };
  if ($('#oa_abs')?.checked) add('**Resumen:** ' + o.abstract);
  if ($('#oa_cit')?.checked) add(`**Citas** (OpenAlex, ${dayISO()}): ${o.cites}`);
  if ($('#oa_pdf')?.checked) { if (!D.url) D.url = o.pdf; else add('**PDF en abierto:** ' + o.pdf); }
  if (o.retracted && o.byDoi) D.retracted = true;
  $('#imp').close(); drawD();
}
function fillGo() {
  const r = IMP.ref;
  for (const [k] of FLD) if ($('#f_' + k)?.checked) D[k] = k === 'year' ? +r.year || '' : r[k];
  if ($('#f_authors')?.checked && r.authorType === 'entidad' && D.authorType === 'auto') D.authorType = 'entidad';
  if ($('#f_authors')?.checked && r.auKind) D.auKind = {...r.auKind};
  D.doi = r.doi; $('#imp').close(); drawD();
}
function openMenu(e) { ctxShow(e, `<div class="ctxh">Importar referencias</div><button data-onclick="openImport('file')">📄 Desde archivo (.bib, .ris, .nbib, .enw, .csv, .txt o CSL-JSON)</button><button data-onclick="openImport('text')">📋 Pegar BibTeX, RIS o citas de Google Scholar</button><button data-onclick="openImport('doi')">🔎 Buscar por DOI, ISBN o título</button><button data-onclick="ctxClose();inboxPick()">🗃️ PDF o EPUB sin cita (bandeja «PDF por citar»)</button>`); }
/* ---- Compartir con GPaper (Android: «Compartir» desde el navegador o la app de la revista; ver share_target en manifest.json) ----
   Llega como index.html?title=…&text=…&url=…: se busca un DOI (o un ISBN) en lo compartido y, si no hay, el título de la página. */
function shareIn() {
  let P; try { P = new URL(location.href).searchParams; } catch (e) { return; }
  const ac = P.get('accion'), sh = P.get('share');
  if (ac || sh) { try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  if (ac) return appAction(ac);   // accesos directos del icono de la app (manifest.json → shortcuts)
  if (sh === 'error') toast('No se pudo recibir lo compartido.', [], 5000);
  const files = sh && sh !== 'error' ? shareFiles() : null;
  const t = P.get('title') || '', x = P.get('text') || '', l = P.get('url') || ''; if (!t && !x && !l) return !!files;
  if (files && !/10\.\d{4,9}\/|arxiv|pubmed/i.test([t, x, l].join(' '))) return true;   // con archivos, el texto solo cuenta si trae un identificador
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  let all = [l, x, t].join(' '); try { all = decodeURIComponent(all); } catch (e) {}
  const doi = doiEn(all);
  const isbn = [x, t].map(isIsbn).find(Boolean), ax = (all.match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})/i) || all.match(ARXIV_RE) || [])[1], pm = (all.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{1,9})/i) || [])[1];
  const q = doi || (ax && 'arXiv:' + ax) || (pm && 'PMID ' + pm) || isbn || (t || x.replace(/https?:\/\/\S+/g, '')).trim() || l;
  openImport('doi'); $('#iDoi').value = q; if (q) impDoi();
  return true;
}
/* PDF y EPUB compartidos desde otra app: el service worker los deja en la caché «gp-share»; aquí pasan a la bandeja «PDF por citar» */
async function shareFiles() {
  try {
    const c = await caches.open('gp-share'), ks = await c.keys(), L = [];
    for (const k of ks) { const r = await c.match(k); if (r) { const b = await r.blob(), n = decodeURIComponent(r.headers.get('X-Name') || 'documento.pdf'); if (isDoc({name: n, type: b.type})) L.push({file: new File([b], n, {type: b.type})}); } await c.delete(k); }
    if (L.length) { await inboxAdd(L); toast(`${L.length === 1 ? '1 documento recibido' : L.length + ' documentos recibidos'}: están en la bandeja «PDF por citar».`, [{t: 'Ver', fn: inboxShow}], 6000); }
    else toast('Lo compartido no es un PDF ni un EPUB.', [], 5000);
    return L.length;
  } catch (e) { toast('No se pudo leer lo compartido: ' + e.message, [], 5000); return 0; }
}
/* Accesos directos del icono (manifest.json → shortcuts): nuevo paper, buscar por DOI y seguir leyendo */
function appAction(a) {
  if (a === 'nuevo') { openPaper(); return true; }
  if (a === 'doi') { openImport('doi'); return true; }
  if (a === 'leer') { contRead(); return true; }
  return false;
}
/* Abrir con GPaper (ordenador: manifest.json → file_handlers): PDF y EPUB a la bandeja, .bib y .ris a Importar, .json como proyecto */
if ('launchQueue' in window) launchQueue.setConsumer(async lp => {
  if (!lp.files?.length) return;
  const docs = [], other = [];
  for (const h of lp.files) { try { const f = await h.getFile(); (isDoc(f) ? docs : other).push({file: f, h}); } catch (e) {} }
  if (docs.length) await inboxAdd(docs);
  for (const {file, h} of other) { const text = await fileText(file).catch(() => ''); if (/\.json$/i.test(file.name) && !isCsl(text)) await pjOpenFile(text, file.name, h); else if (text) impText(text); }
});
/* ---- Soltar archivos en la ventana: .bib, .ris, .txt o CSL-JSON → Importar; un JSON de la aplicación → se abre como proyecto ---- */
const fileDrag = e => [...(e.dataTransfer?.types || [])].includes('Files');
/* PDF y EPUB: soltados sobre una tarjeta o una fila de la tabla, se enlazan a ese paper; sobre la ficha abierta, a su borrador (en la fila del
   PDF 1, 2 o 3 sobre la que caigan, o en el primer hueco libre); en cualquier otro sitio, a la bandeja «PDF por citar». */
const docDrag = e => [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file' && /^application\/(pdf|epub\+zip)$/.test(i.type));
const docMaybe = e => [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file' && !i.type);   // sin tipo (algunos navegadores con los EPUB): puede serlo
const FDROP = {over: null};
const fdOver = el => { if (FDROP.over === el) return; FDROP.over?.classList.remove('fover'); FDROP.over = el; el?.classList.add('fover'); };
const fdClear = () => { fdOver(null); document.body.classList.remove('fdrop', 'fdoc'); document.querySelectorAll('.fover').forEach(x => x.classList.remove('fover')); };
const fdTarget = e => { const top = dlgTop(); if (D && (top?.id === 'dlg' || e.target.closest?.('#dlg'))) return e.target.closest?.('#dlg .pdfrow') || $('#dlg'); if (top) return undefined; return e.target.closest?.('#list .card[data-id], #list .rw[data-id], #rpIn .rpdcs[data-id]') || null; };   // .rpdcs: los adjuntos de la ficha del panel
document.addEventListener('dragover', e => {
  if (!fileDrag(e)) return; const t = fdTarget(e); if (t === undefined) return;   // otra ventana abierta encima: nada
  const doc = docDrag(e), may = doc || docMaybe(e), dlg = t?.id === 'dlg' || !!t?.classList.contains('pdfrow'); if (dlg && !may) return;   // en la ficha solo se sueltan PDF o EPUB
  e.preventDefault(); e.dataTransfer.dropEffect = may && t ? 'link' : 'copy';
  document.body.classList.toggle('fdoc', doc && !dlg); document.body.classList.toggle('fdrop', !doc && !(may && t) && !dlg);
  fdOver(may ? t : null);
});
document.addEventListener('dragleave', e => { if (!e.relatedTarget || e.relatedTarget === document.documentElement) fdClear(); });
document.addEventListener('dragend', fdClear);
document.addEventListener('drop', async e => {
  const t = fileDrag(e) ? fdTarget(e) : undefined; fdClear();
  if (!fileDrag(e) || t === undefined || TAB.passive) return; e.preventDefault();
  const its = [...e.dataTransfer.items].filter(i => i.kind === 'file'), hps = its.map(i => FSA ? i.getAsFileSystemHandle?.() : null), hp = hps[0], f = e.dataTransfer.files[0]; if (!f) return;   // el enlace al archivo se pide antes de cualquier await
  const name = f.name, ext = (name.match(/\.(\w+)$/) || [, ''])[1].toLowerCase();
  const pdfs = [...e.dataTransfer.files].map((file, i) => ({file, hp: hps[i]})).filter(x => isDoc(x.file));
  const hOf = async x => { let h = null; try { h = await x.hp; if (h && h.kind !== 'file') h = null; } catch (err) {} return h; };
  if (t && t.id === 'dlg' || t?.classList?.contains('pdfrow')) { if (!pdfs.length) return toast('En la ficha se puede soltar un PDF o un EPUB, para enlazarlo.', [], 4000); return docDraft(pdfs[0].file, await hOf(pdfs[0]), +t.dataset.pdf || 0); }
  if (t && pdfs.length) { if (pdfs.length > 1) toast('Se enlaza el primero; para varios, suéltalos fuera de los papers (van a la bandeja).', [], 4000); return docAttach(t.dataset.id, pdfs[0].file, await hOf(pdfs[0])); }
  if (pdfs.length) return inboxAdd(await Promise.all(pdfs.map(async x => ({file: x.file, h: await hOf(x)}))));   // PDF o EPUB soltados fuera de los papers: a la bandeja «PDF por citar»
  if (!['json', 'bib', 'ris', 'txt', 'nbib', 'enw', 'csv'].includes(ext)) return toast('Suelta un PDF o un EPUB (sobre un paper para enlazarlo), o un archivo .bib, .ris, .nbib, .enw, .csv, .txt, CSL-JSON o un proyecto .json.', [], 5000);
  let text; try { text = await fileText(f); } catch (err) { return say('No se pudo leer el archivo: ' + err.message); }
  if (ext === 'json' && !isCsl(text)) { let h = null; try { h = FSA ? await hp : null; if (h && h.kind !== 'file') h = null; } catch (err) {} return pjOpenFile(text, name, h); }
  impText(text);
});

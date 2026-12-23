/* Leer un PDF sin abrirlo en el visor: su DOI, su título, sus autores, su año y, en los libros, su ISBN; y la ficha que le corresponde.
   Lo usan la bandeja (js/bandeja.js) y las fichas al enlazar un PDF (js/extras.js). */
/* El DOI y el título de un PDF, de sus dos primeras páginas, sus enlaces y sus metadatos. En esas páginas suele haber más de un DOI (el de la revista, el de un artículo
   citado, el de un comentario), así que se devuelven todos los candidatos («dois», el más probable primero) y, al citar, se compara el título de cada uno (doiBest). */
const PDF_JUNK = /^(?:microsoft word|untitled|sin t[ií]tulo|doi\b|\S+\.(?:docx?|pdf|tex)\b)|\d+\.\.\d+\s*$|\.(?:fm|indd|tiff?|eps|dvi|qxd|ps|cdr|ai|docx?|pdf|tex)$/i;   // metadatos que son el nombre de un archivo de maquetación: «gkq1234 1..9», «paper.indd»
const PDF_COVER = /Elsevier has created a COVID|resource centre with free information/i;   // una portada que la editorial pone delante del artículo
/* ---- Las líneas de una página ----
   PDF.js da trozos sueltos (una palabra, media palabra o la inicial de una versalita): se juntan los de la misma línea, sin espacio si van pegados. */
const dobles = s => { const W = s.split(' '), D = W.filter(w => w.length % 2 === 0 && /^(?:(.)\1)+$/u.test(w)); return s.length > 9 && D.join('').length >= s.replace(/ /g, '').length * .9 ? W.map(w => D.includes(w) ? w.replace(/(.)\1/gu, '$1') : w).join(' ') : s; };   // la negrita simulada escribe cada letra dos veces: «LLAA CCOONNSSTTIITTUUCCIIÓÓNN»
function pdfText(items) {   // el texto de una página: lo pegado, junto (un cambio de letra a mitad de palabra parte el trozo: «10.5209/rev_F» + «oro»), y los saltos de línea
  let out = '', p = null;
  for (const t of items) { const s = t.str || '', [, , , , x, y] = t.transform, h = Math.abs(t.height || t.transform[3]) || 0;
    if (s) { const junto = p && !p.eol && p.w > 0 && Math.abs(y - p.y) < 1 && Math.abs(x - p.x1) < Math.min(p.h || h, h || p.h) * .05 && !(h < p.h * .8 && /^\d/.test(s)); out += (junto || !p || p.eol ? '' : ' ') + s; if (s.trim() || !p) p = {x1: x + t.width, y, h, w: t.width}; else p = {...p, eol: false, x1: NaN}; }
    if (t.hasEOL) { out += '\n'; p = {...(p || {}), eol: true}; } }
  return out.replace(/ {2,}/g, ' ');
}
const PDF_CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
function pdfLines(items) {   // [{s, h, y, f, caps}], de arriba abajo según el orden del archivo; h: el tamaño de la letra; f: su fuente
  const out = []; let L = null;
  for (const t of items) {
    const s = typeof t.str === 'string' ? t.str : ''; if (!s.trim() || Math.abs(t.transform[1]) > .01) { if (L && s && !s.trim()) L.bl = true; continue; }   // sin el texto girado (el sello de arXiv en el margen)
    const h = Math.hypot(t.transform[2], t.transform[3]), x = t.transform[4], y = t.transform[5]; if (L && h < Math.min(L.h, L.ph) * .8 && /^[\d*†‡§,\s]+$/.test(s) && Math.abs(y - L.y) < L.h) continue;   // las llamadas a nota
    if (!L || Math.abs(y - L.y) > Math.max(2, L.h * .35) || x < L.x1 - L.h * 3) out.push(L = {s: '', y, x, x1: x, h, H: new Map(), F: new Map(), sp: false, bl: false});
    const gap = x - L.x1, junto = !L.s || !L.sp && !(L.bl && Math.abs(gap) > Math.min(L.h, h) * .05) && !/\s$/.test(L.s) && !/^\s/.test(s) && L.w && gap > -L.h && gap < Math.min(L.h, h) * .12;
    L.s += (junto ? '' : ' ') + s.trim(); L.sp = /\s$/.test(s); L.bl = false; L.ph = h; L.w = t.width > 0; L.x1 = x + (t.width || 0); const n = s.trim().length, k = Math.round(h * 2) / 2;
    L.H.set(k, (L.H.get(k) || 0) + n); L.F.set(t.fontName || '', (L.F.get(t.fontName || '') || 0) + n);
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return out.map(l => { const s = dobles(l.s.replace(/\s+/g, ' ').trim()); return {s, y: l.y, h: top(l.H), f: top(l.F), caps: s.toUpperCase() === s && /\p{Lu}{2}/u.test(s)}; });
}
/* La cabecera de la revista («Anuario de Derecho Civil», «Revista Española de…») va a menudo en letra más grande que el título */
const JOUR_RX = /^(?:\d{1,4}\s+)?(?:(?:nueva |new |the )?(?:anuario|revista|bolet[ií]n|anales|cuadernos|gaceta|archivos?|annals|annales|bulletin|journal|proceedings|zeitschrift|archiv|rivista|revue|jahrbuch|memorias|actas|acta|studia|quaderni)\b|(?:documentos?|documentaci[oó]n) administrativ)/i;
const isJour = s => JOUR_RX.test(s) && s.split(' ').length <= 12 && !/[?!¿¡«"]/.test(s);
const words3 = s => s.split(' ').filter(w => /\p{L}{2}/u.test(w)).length >= 3 || new RegExp(`(?:${PDF_CJK.source}){5}`, 'u').test(s);
const PDF_NOTIT = /HHS Public Access|Author manuscript|^arxiv:/i;
const PDF_SECC = /^(?:bibliograf[ií]a|libros|estudios?(?: monogr[aá]ficos)?|art[ií]culos?|doctrina|jurisprudencia|comentarios?|recensiones|rese[ñn]as?|notas?|letters? to the editor|cartas? al (?:director|editor)|case reports?|original papers?|cr[oó]nica(?: de .*)?|varia|original(?: article| research)?|research article|review(?: article)?|editorial|resumen|abstract|sumario|summary|[ií]ndice)$/i;
const dehyph = (s, txt) => s.replace(/(\p{Ll}{2,})[-\u00ad\u2010] (\p{Ll}{2,})/gu, (m, a, b) => new RegExp(`(?<!\\p{L})${a}${b}(?!\\p{L})`, 'iu').test(txt) ? a + b : a + '-' + b);   // «pro- fessional»: junto si la palabra sale entera en la página
const RARA = /\p{Ll}\p{Lu}/u, rara = w => RARA.test(w.replace(/^(?:Mc|Mac|De|Di|La|Le|Van|Von|Fitz)(?=\p{Lu}\p{Ll})/u, ''));   // «HiLda», «transFOrMación»
const fixCase = s => { s = s.replace(/^\p{Ll}(?=\p{Ll}*\s)/u, x => x.toUpperCase()); const W = s.split(' ').filter(w => /\p{L}{4}/u.test(w)); return W.length >= 3 && W.filter(rara).length >= W.length * .4 ? s.toLowerCase().replace(/^([^\p{L}]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase()) : s; };   // versalitas mal codificadas: «transFOrMación dEL dErEcHO»
const idioma = s => { const e = (s.match(ES_RX) || []).length, n = (s.match(EN_RX) || []).length; return e > n ? 'es' : n > e ? 'en' : ''; };
function titCut(B, L, rec) {   // el título acaba donde empieza su traducción (otra letra, otro hueco u otra parte de la página) o el nombre del autor (rec: en lo reconocido, donde el tamaño no los separa)
  for (let i = 1; i < B.length; i++) { const a = B.slice(0, i), s = a.map(l => l.s).join(' '), z = B.slice(i).map(l => l.s).join(' '); if (!words3(s)) continue;
    const salto = L.indexOf(B[i]) - L.indexOf(B[i - 1]) > 3, hueco = i > 1 ? Math.abs(B[i - 1].y - B[i].y) > Math.abs(B[i - 2].y - B[i - 1].y) * 1.4 : Math.abs(B[i - 1].y - B[i].y) > B[i].h * 1.6, x = idioma(s), y = idioma(z);
    if (salto || (hueco || B[i].f !== B[i - 1].f) && x && y && x !== y) return a;
    if (!rec && i === B.length - 1 && idioma(s) === 'es' && !/(?:[:,]|\s(?:de|del|la|en|y|e|a|al|el|los|las|sobre|por|para|con|seg[uú]n|entre))$/i.test(s)) { const [n, c] = B[i].s.split(/\.\s+(?=\p{Lu}\p{Ll}{3})/u); if (NOM_PILA.has(norm(n.split(' ')[0])) && nomLine(n).length && (!c || NOM_NO.test(c)) && !L.slice(L.indexOf(B[i]) + 1, L.indexOf(B[i]) + 5).some(l => nomLine(l.s).length)) return a; }   // «… en la villa de Umbrete / Francisco Amores Martínez. Doctor en Historia del Arte»
    if (rec && nomLine(B[i].s).length && !/(?:^|\s)(?:de|del|la|en|y|e|a|al|el|los|las|of|the|in|and|on|sobre|por|para|con|seg[uú]n)$/i.test(s) && (B[i].caps || !B[i - 1].caps)) return a; }
  return B;
}
function pdfTitleL(L, tol = .5) {   // el título y las líneas que ocupa: {t, a, z}. tol: cuánto puede variar el tamaño de una letra a otra (más en lo reconocido)
  const M = L.filter(l => !/^[\d\W]+$/.test(l.s) || PDF_CJK.test(l.s)); if (!M.length) return null; const txt = L.map(l => l.s).join('\n');
  const G = []; for (const l of [...M].sort((a, b) => b.h - a.h)) { const g = G.at(-1); if (g && g.h - l.h <= (tol < 1 ? .01 : g.h * .16)) g.L.push(l); else G.push({h: l.h, L: [l]}); }
  const N = new Map(); for (const l of M) N.set(l.h, (N.get(l.h) || 0) + l.s.length); const body = [...N].sort((a, b) => b[1] - a[1])[0][0], fuente = [...M.reduce((m, l) => m.set(l.f, (m.get(l.f) || 0) + l.s.length), new Map())].sort((a, b) => b[1] - a[1])[0][0];
  const ok = s => words3(s) && !/[,\-\u00ad]$/.test(s) && !(tol >= 1 && /^\p{Ll}/u.test(s)) && s.length < 420 && !PDF_NOTIT.test(s) && !isJour(s) && !PDF_SECC.test(s) && !/^[^,]{4,40}, (?:MD|PhD|M\.D\.|Ph\.D\.)/.test(s), fin = B => ({t: fixCase(dehyph(B.map(l => l.s).join(' ').replace(/\s+/g, ' ').trim(), txt)), a: L.indexOf(B[0]), z: L.indexOf(B.at(-1))});
  const chico = M.reduce((n, l) => n + l.s.length, 0) < 900;   // una portada: no hay cuerpo del texto con el que comparar
  for (const g of G) {
    if (!chico && g.h < body * (tol < 1 ? 1 : 1.1) - .01) break;
    const B = g.L.sort((a, b) => L.indexOf(a) - L.indexOf(b)).filter((l, i, A) => !(isJour(l.s) && !(i && L.indexOf(l) - L.indexOf(A[i - 1]) === 1 && /\s(?:de|del|la|las|los|el|en|y|e|a|al|un|una|sobre|of|the|and|in)$/i.test(A[i - 1].s))) && !(PDF_SECC.test(l.s) && !(i && L.indexOf(l) - L.indexOf(A[i - 1]) === 1))); if (!B.length) continue;
    if (chico || g.h > body + .01) { const s = B.map(l => l.s).join(' '); if (ok(s) && tol < 1) return fin(titCut(B, L)); }
    const bl = []; for (const l of B) { const p = bl.at(-1), u = p?.at(-1); if (u && L.indexOf(l) - L.indexOf(u) <= 1 && Math.abs(u.y - l.y) < Math.max(u.h, l.h) * 2.3 && (g.h > body + .01 || u.caps === l.caps && u.f === l.f)) p.push(l); else bl.push([l]); }   // por bloques seguidos
    const alto = Math.max(...L.map(l => l.y)), bajo = Math.min(...L.map(l => l.y)), arriba = b => alto - b[0].y < (alto - bajo) * .55;
    const r = bl.find(b => { const s = b.map(l => l.s).join(' '); return ok(s) && arriba(b) && (chico || g.h > body + .01 || (b[0].caps || b[0].f !== fuente) && s.length < 300 && !nomLine(s).length); }); if (r) return fin(titCut(r, L, tol >= 1));
  }
  return null;
}
const pdfTitle = items => pdfTitleL(pdfLines(items))?.t || '';
/* Los autores: las líneas de detrás del título (o la de delante) que solo tienen nombres de persona */
const NOM_NO = /universi|c[aá]tedr|profes|escuela|t[eé]cnic|fundaci|desarrollo|regi[oó]n |\bdep\.|\bdpto|abogad|magistrad|doctor|departament|facultad|institut|revista|department|school|college|ministeri|tribunal|academ|resumen|abstract|sumario|summary|keywords|palabras|derecho|introduc|health|journal|science|medicin|association|society|publish|edici[oó]n|editorial|bolet[ií]n|anuario|volumen|tomo|cap[ií]tulo|colecci|estado|gobierno|consejo|centro|centre|center|hospital|research|law|court|justic|espa[ñn]a|madrid|barcelona|recib|acept|acad[eé]mic|recensi|noticia|libro|reflexi|penar|received|accepted|open access|copyright|publica|director|coordinador|presidente|investigador|letrad|fiscal|notari|registrador/i;
const NOM_EN = /(?<!\p{L})(?:the|of|for|in|to|with|on|at|from|by|as|is|an|its|their|when|into|una?|para|por|sobre|como|entre|desde|que|con|sus?|al|T(?:he|HE)|O(?:f|F)|F(?:or|OR|rom|ROM)|W(?:ith|ITH|hen|HEN)|I(?:nto|NTO)|P(?:ara|ARA)|S(?:obre|OBRE)|C(?:on|ON)|E(?:ntre|NTRE))(?![\p{L}'’-])/u;   // palabras de un título (o de su traducción), no de un nombre
const NOM_UNI = /^(?:cardenal herrera|san pablo|rey juan carlos|juan carlos i|carlos iii|pompeu fabra|miguel hern[aá]ndez|pablo de olavide|rovira i virgili|jaume i|camilo jos[eé] cela|francisco de vitoria|alfonso x)\W*$/i;   // el final de «Universidad…», en otra línea
const NOM_PART = /^(?:de|del|la|las|los|el|y|i|e|van|von|der|den|di|da|do|dos|das|du|le|san|santa)$/i;
const NOM_PILA = new Set('maria jose luis carlos antonio manuel angel angeles javier jesus miguel fernando francisco juan pedro alberto enrique eduardo ignacio pablo ramon isabel teresa carmen pilar luisa elena victoria dolores cruz rosa ana jorge andres alejandro felipe rafael vicente joaquin agustin santiago tomas daniel david gabriel julio cesar mario oscar ricardo roberto sebastian dolors josep joan lluis marta cristina beatriz mercedes concepcion eugenia fernanda soledad paz belen rocio lucia sofia emilio alfonso xavier inmaculada'.split(' '));
function nomLine(s) {   // los nombres de una línea; [] si hay algo que no es un nombre
  s = String(s).replace(/\([^)]*\)|\[[^\]]*\]|https?:\S+|\S+@\S+/g, ' ').replace(/[*†‡§¶\d⁰¹²³⁴-⁹ªº∗✉]+/g, ' ').replace(/\s+/g, ' ').replace(/^(?:por|by|autor(?:es|a)?:?|authors?:?)\s+/i, '').replace(/\s+([,;.])/g, '$1').trim(); if (!s || s.length > 160 || NOM_NO.test(s) || /[?!¿¡:«»"%/]/.test(s)) return [];
  if ((s.match(/(?:^|\s)\p{Lu} (?=\p{Lu}{2})/gu) || []).length > 1) s = s.replace(/(^|\s)(\p{Lu}) (?=\p{Lu}{2})/gu, '$1$2');   // versalitas con la inicial suelta: «R OCÍO S AHÚN»
  if (NOM_NO.test(s)) return []; if (s.split(' ').some(rara)) s = s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  s = s.replace(/(?:Excm[oa]|Ilm[oa]|Sra?|Dra?|D[ñn]a|Prof|D)\.\s*(?=\p{Lu})/gu, ''); if (/^\p{Ll}/u.test(s) || NOM_EN.test(s) || NOM_UNI.test(s)) return [];
  { const W = s.split(' '); if (W.length <= 5 && NOM_PILA.has(norm(W[0])) && W.filter(w => /^\p{Lu}/u.test(w)).length >= 2 && W.filter(w => /^\p{Ll}/u.test(w) && !NOM_PART.test(w)).length === 1) s = W.map(w => NOM_PART.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' '); }   // «José maría Carabante»: la versalita, escrita en minúscula
  const parte = rx => { const L = s.split(rx).map(x => x.replace(/^[,.\s]+|[,\s]+$/g, '')).filter(Boolean); return L.length && L.every(x => { const W = x.split(' '), P = W.filter(w => !NOM_PART.test(w)); return P.length >= 2 && W.length <= 8 && P.length <= 6 && P.every(w => /^\p{Lu}[\p{L}'’.\-]*$/u.test(w)) && P.some(w => w.replace(/\W/g, '').length > 2) && !NOM_PART.test(W.at(-1)); }) ? L : []; };
  const a = /\sY\s/.test(s) ? parte(/\s*;\s*|,\s*(?=\p{Lu}\S*\s+\S)|,?\s+(?:Y|E|AND|&|I)\s+(?=\p{Lu})/u) : []; return a.length ? a : parte(/\s*;\s*|,\s*(?=\p{Lu}\S*\s+\S)|,?\s+(?:y|e|and|&|i)\s+(?=\p{Lu})/u);   // «JUAN GÓMEZ Y ANA RUIZ» son dos; «JOSÉ ORTEGA Y GASSET», uno
}
function nomAp(n, es) {   // «Alma María RODRÍGUEZ GUITIÁN» → «Rodríguez Guitián, Alma María»; es: con dos apellidos
  const W = n.split(' '), may = w => w.length > 1 && w === w.toUpperCase() && !/\.$/.test(w), T = w => noShoutN(w), i = W.findIndex(may);
  if (i > 0 && !W.slice(0, i).some(w => may(w)) && W.slice(i).every(w => may(w) || NOM_PART.test(w))) { let k = i; while (k > 1 && NOM_PART.test(W[k - 1])) k--; return `${W.slice(k).map(w => NOM_PART.test(w) ? w.toLowerCase() : T(w)).join(' ')}, ${W.slice(0, k).join(' ')}`; }
  const V = W.map(w => NOM_PART.test(w) ? w.toLowerCase() : W.some(x => !may(x) && !NOM_PART.test(x)) ? w : T(w)); if (!es) return fixAuthor(V.join(' '));
  const U = []; let pre = ''; for (const w of V) { if (NOM_PART.test(w) && U.length) pre += w + ' '; else { U.push(pre + w); pre = ''; } }   // las partículas van con el apellido que sigue
  let k = U.length <= 2 ? 1 : 2; if (U.length === 3 && (NOM_PILA.has(norm(U[1])) || /^\p{Lu}\.$/u.test(U[1]))) k = 1; return `${U.slice(-k).join(' ')}, ${U.slice(0, -k).join(' ')}`;
}
function pdfAuthors(L, T, es) {
  if (!T) return []; const out = [], trad = new Set(), tt = normTitle(T.t), afil = s => /@|orcid|https?:/i.test(s) || NOM_NO.test(s) && s.length < 90, de = i => { const l = L[i]; return l && !trad.has(i) && !tt.includes(normTitle(l.s)) && !isJour(l.s) && !PDF_SECC.test(l.s) ? (n => n.length || !/\.\s+\p{Lu}/u.test(l.s) ? n : NOM_NO.test(l.s.replace(/^.*?\p{Ll}\.\s+/u, '')) ? nomLine(l.s.replace(/(\p{Ll})\.\s+\p{Lu}.*$/u, '$1')) : [])(nomLine(l.s)) : []; };
  if (idioma(T.t) !== 'en') for (let i = T.z + 1; i < L.length && i <= T.z + 12;) {   // la traducción del título va en su propio bloque (misma letra): ninguna de sus líneas es un nombre, aunque lo parezca («Heroic Profiles»)
    let j = i + 1; while (j < L.length && L[j].h === L[i].h && L[j].f === L[i].f && Math.abs(L[j - 1].y - L[j].y) < L[i].h * 1.8) j++; if (L.slice(i, j).some(l => NOM_EN.test(l.s) && !NOM_NO.test(l.s) && l.s.length < 90)) for (let k = i; k < j; k++) trad.add(k); i = j; }
  for (let i = T.z + 1, no = 0; i < L.length && i <= T.z + 14 + trad.size + out.length * 5 && out.length < 12; i++) { if (trad.has(i)) continue; if (out.length && /^(?:I|1)\.\s*\p{Lu}/u.test(L[i].s)) break; const n = de(i); if (n.length) { out.push(...n); no = 0; } else if (/^(?:resumen|abstract|sumario|summary|[ií]ndice|palabras clave|key ?words|introducci|1\.)/i.test(L[i].s) || L[i].s.length > 90) break; else if (out.length && !afil(L[i].s) && ++no > 2) break; else if (!out.length && ++no > 4) break; }
  if (!out.length && T.a > 0) out.push(...de(T.a - 1));   // el autor, encima del título
  return [...new Set(out)].slice(0, 12).map(n => nomAp(n, es || idioma(T.t) === 'es'));
}
const ES_RX = /(?<!\p{L})(?:de|la|el|los|las|del|que|en|una?|por|con|para)(?!\p{L})/giu, EN_RX = /(?<!\p{L})(?:the|of|and|in|to|is|that|for|with|by)(?!\p{L})/giu;
function pdfYear(txt, libro) {   // el año de la revista («ADC, tomo LXXIII, 2020, fasc. IV», «AFDUAM 25 (2021)») o del libro («Primera edición: marzo de 2021»)
  const Y = '(1[6-9]\\d\\d|20\\d\\d)(?!\\d)', top = new Date().getFullYear() + 1, R = libro ? [`(?:edici[oó]n|edition)\\b[^\\n]{0,40}?${Y}`, `(?:©|copyright)[^\\n]{0,40}?${Y}`, `(?:madrid|barcelona|valencia|sevilla|granada|m[eé]xico|bogot[aá]|buenos aires|santiago|lima|london|new york|oxford|cambridge|paris|berlin),? *${Y}`]
    : [`^[^\\n]{3,70} \\(${Y}\\) \\d{1,4}(?:[:,(]|$)`, `(?:vol(?:umen|ume)?\\.?|tomo|t\\.|n[uú]m(?:ero)?s?\\.?|n\\.?[ºo°]|no\\.|fasc\\.|issue)[^\\n]{0,60}?(?<![\\d\\-–])${Y}`, `^[^\\n]{3,70}?\\b\\d{1,4} \\(${Y}\\)`, `^[^\\n]{2,40}, ${Y} \\([ivxlcdm]+\\)`, `^[^\\n]{0,60}(?<![\\d/])${Y}[^\\n]{0,60}issn`, `(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:[ -]\\p{L}+)?(?: de)? ${Y}[^\\n]{0,40}(?:issn|pp\\.|p[aá]gs)`, `\\(${Y}(?:\\.\\d|-[ivx]+)\\)`, `(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|primavera|verano|oto[ñn]o|invierno),? ?(?:de )?${Y}[^\\n]{0,20}(?:vol|n[uú]m|\\)|$)`, `^[^\\n]{3,70}, ${Y}, (?:vol|n[uú]m|t\\.|n\\.)`, `n[uú]m\\.? ?\\d+/${Y}`, `^${Y}, \\d{1,3}(?:[ :,(]|$)`, `^\\W*(?:a[ñn]o )?${Y}\\W*$`];
  txt = txt.replace(/issn[^\n\d]{0,14}\d{4}\s*[-–]\s*\d{3}[\dx]/gi, 'issn').replace(/10\.\d{4,9}\/\S+/g, '');
  for (const r of R) { const m = new RegExp(r, 'imu').exec(txt); if (m && +m[1] <= top) return m[1]; }
  return '';
}
const pdfJour = L => { const y = L.map(l => l.y), a = Math.max(...y), b = Math.min(...y), l = L.find(l => isJour(l.s) && (a - l.y < (a - b) * .15 || l.y - b < (a - b) * .1)); return l ? noShout(l.s.replace(/^\d{1,4}\s+/, '').replace(/[,.;]?\s*(?:vol|n[uú]m|n[ºo°]|tomo|\(?\d).*$/i, '').trim()) : ''; };
const textIsbns = t => [...new Set([...String(t).matchAll(/ISBN(?:-1[03])?(?:\s*\([^)]*\))?\s*:?\s*((?:97[89][\s-]?)?\d[\d\s-]{7,15}[\dXx])/gi)].map(m => isIsbn(m[1])).filter(Boolean))];
function textDois(t) {   // los DOI de un texto con sus saltos de línea; el que se cortó al final de una línea se une con la siguiente
  t = String(t).replace(/[\u2010\u2011](?=\d)/g, '-'); const out = [], put = s => { const d = doiEn(s); if (d) out.push(d); }; let m;
  for (const rx = /\b10\.\d{4,9}\/[^\s"<>]+/g; (m = rx.exec(t));) { const gu = /\/(?:\S*issn\.)?\d{4}$/.test(m[0]) && /^ *[-\u2010-\u2013] *(\d[\d ]*\S*)/.exec(t.slice(rx.lastIndex, rx.lastIndex + 40))?.[1]; if (gu) put(m[0] + '-' + gu.replace(/ /g, ''));   // «10.4103/1793 - 5482.92166»: el guion, suelto
    const s = m[0], sig = /^ *\n *([^\s"<>]+)/.exec(t.slice(rx.lastIndex, rx.lastIndex + 120))?.[1], suf = s.slice(s.indexOf('/') + 1);
    put(sig && (/[-_/]$/.test(s) || /\D\.$/.test(s) && !/^\p{Lu}\p{Ll}+\W*$/u.test(sig) || /\d\.$/.test(s) && /^(?:\d|[a-z]{1,4}\d)/.test(sig) || !/\d/.test(suf)) ? s + sig : s); }
  for (const x of t.matchAll(/\b(10\.\d{4,9}\/) *\n? *([^\s"<>]+)/g)) if (x[0] !== x[1] + x[2]) put(x[1] + x[2]);
  return out;
}
const metaOk = (m, txt) => {   // ¿el título de los metadatos es el del PDF? No, si es el de la revista, una sección, una plantilla («Maquetación 1») o el de otro artículo: sus palabras tienen que estar en la página
  if (isJour(m) || PDF_SECC.test(m) || /^\d+\.\s*\p{Lu}[\p{L} ]+, \p{Lu}[\p{L} ]+$/u.test(m)) return false; const W = [...new Set(normTitle(m).split(' ').filter(w => w.length > 3))], t = ` ${normTitle(txt)} `; return W.length > 1 && W.filter(w => t.includes(` ${w}`)).length >= W.length * .6; };
async function pdfSniffDoc(doc, key) {   // lo que se lee de un PDF ya abierto con PDF.js: {doi, dois, title, authors, year, venue, isbns, libro, scan, head}. head: el texto de las dos primeras páginas, para comprobar una ficha; key: dónde guardar lo reconocido si es un escaneado
  let txt = '', title = '', L1 = null, T = null; const links = [], cross = [];
  const meta = await doc.getMetadata().catch(() => null), mt = String(meta?.info?.Title || '').replace(/\s+/g, ' ').trim(), mok = mt.length > 8 && !PDF_JUNK.test(mt) && (/\s/.test(mt) || /[^\u0000-\u024f]{5}/.test(mt));
  const np = Math.min(2, doc.numPages), libro = doc.numPages >= 60, P = []; if (mok) title = mt;
  for (let i = 1; i <= np; i++) {
    const pg = await doc.getPage(i), its = (await pg.getTextContent()).items.filter(t => typeof t.str === 'string'); P.push(its);
    if (i === 1) for (const a of await pg.getAnnotations().catch(() => [])) { const u = String(a.url || a.unsafeUrl || ''), d = /10\.\d{4,9}(?:\/|%2f)/i.test(u) && doiEn(u); if (d) (/crossmark|check_update/i.test(u) ? cross : links).push(d); }
  }
  let scan = P.every(its => its.reduce((n, t) => n + t.str.trim().length, 0) < 40), tol = .5;   // sin texto: es un escaneado
  if (scan && key !== undefined) { const O = await ocrHead(doc, key).catch(e => { console.debug('[ocr]', e); return null; }); if (O) { P.splice(0, P.length, ...O); tol = 1; } }
  for (const its of P) { const s = pdfText(its); txt += s + '\n'; if (T || PDF_COVER.test(s)) continue;
    const L = pdfLines(its); T = pdfTitleL(L, tol); if (T || !L1) L1 = L; }
  const es = (txt.match(ES_RX) || []).length > (txt.match(EN_RX) || []).length;
  const title2 = title && T && !/^\[/.test(T.t) && titSim(title, T.t) < .5 ? T.t.slice(0, 400) : '', titleM = title2 ? title.slice(0, 400) : '';
  if (title2 && !metaOk(title, txt)) title = title2;
  if (!title) title = T?.t || ''; else if (T && titSim(title, T.t) < .5 && L1) { const j = L1.findIndex(l => normTitle(l.s).length > 12 && normTitle(title).startsWith(normTitle(l.s))); T = j < 0 ? null : {t: title, a: j, z: j + Math.max(0, L1.slice(j + 1, j + 6).findLastIndex(l => normTitle(title).includes(normTitle(l.s)))) }; }
  const authors = L1 && T ? pdfAuthors(L1, T, es) : [], mdA = String(meta?.info?.Author || '').trim(); let isbns = [], year = '';
  if (libro) { let t = txt; for (let i = 3; i <= Math.min(10, doc.numPages); i++) t += pdfText((await (await doc.getPage(i)).getTextContent()).items.filter(x => typeof x.str === 'string')) + '\n'; isbns = textIsbns(t).slice(0, 4); year = pdfYear(t, true); } else if (L1) { const y = L1.map(l => l.y), a = Math.max(...y), b = Math.min(...y); year = pdfYear(L1.filter(l => l.s.length < 130 && (l.y === a || l.y === b || l.y > a - 14 && a - b > 300 || l.y < b + 24 && (/issn|©|doi\.org/i.test(l.s) || /^\p{Lu}[^,]{3,60}, ?(?:(?:19|20)\d\d, (?:vol|n[uú]m)|\d{1,4} \((?:19|20)\d\d\): [\d\-–]+$)|^\p{Lu}[^,(]{2,60} \d{1,4} \((?:19|20)\d\d\)(?:, pp?\.|: \d)/iu.test(l.s))) && !(l.s.length > 45 && /^\W*\d{1,3}\W? +\p{L}/u.test(l.s))).map(l => l.s).join('\n')); }
  let md = []; try { const M = meta?.metadata, all = [JSON.stringify(meta?.info || {}), M ? JSON.stringify(M.getAll ? M.getAll() : [...M]) : ''].join(' ').replace(/\\[nrt]/g, ' ').replace(/\\"/g, '"'); md = (all.match(/\b10\.\d{4,9}\/[^\s"<>]+/g) || []).map(doiEn).filter(Boolean); } catch (e) {}
  const ax = (txt.replace(/\s*\n\s*/g, ' ').match(ARXIV_RE) || [])[1], tx = textDois(txt), C = [...new Set([...md, ...cross, ...tx, ...links])];   // sin DOI, el sello «arXiv:2401.12345» del margen da el suyo
  if (ax && !md.length && !cross.length) { const d = '10.48550/arxiv.' + ax.toLowerCase(); C.includes(d) || (tx.length ? C.push(d) : C.unshift(d)); }
  let doi = C[0] || ''; for (const d of C) if (doi && !/\d$/.test(doi) && d.length > doi.length && d.startsWith(doi)) doi = d;   // «10.1016/j.cell» y, en otro sitio, el DOI entero
  year ||= !libro && (/[._]((?:19|20)\d\d)\./.exec(doi) || [])[1] || '';
  return {doi, dois: [...new Set([doi, ...C])].filter(Boolean).slice(0, 6), title: title.slice(0, 400), title2, titleM, authors: authors.length ? authors : normTitle(title).includes(normTitle(mdA)) ? [] : nomLine(mdA).map(n => nomAp(n, es)), year, venue: L1 && !libro ? pdfJour(L1) : '', isbns, libro, scan, head: txt};
}
/* ---- Los escaneados: el texto de la primera página se reconoce en el dispositivo (Tesseract, como 🔠 en el visor) ----
   De uno en uno y en segundo plano. Lo reconocido se guarda con el del visor («pdfocr:<clave>»), así que no se repite al citar ni al abrirlo. */
const OCRH = {q: Promise.resolve(), n: 0, on: new Set()};   // on: las claves de los que se están leyendo o esperan (la bandeja lo dice)
const ocrItems = W => W.map(w => { const [x1, y1, x2, y2] = w.q, h = w.h || (y2 - y1) / 1.05; return {str: w.t, transform: [h, 0, 0, h, x1, w.b ?? y1 + h * .2], width: x2 - x1, hasEOL: !!w.eol}; });
function ocrHead(doc, key) {   // las dos primeras páginas como trozos de texto de PDF.js (la segunda, solo si la primera casi no tiene)
  if (db.settings.ocrIn === false || !vwCan()) return Promise.resolve(null);
  if (key) { OCRH.on.add(key); inboxDraw(); } OCRH.n++;
  const go = async () => {
    try {
      const k = key && 'pdfocr:' + key, sz = (await doc.getDownloadInfo().catch(() => null))?.length || 0, old = k && await idb('readonly', st => st.get(k)).catch(() => null), pages = old && old.n === doc.numPages && old.size === sz ? {...old.pages} : {}, out = []; let nuevo = false;
      for (let i = 0; i < Math.min(2, doc.numPages); i++) { if (!pages[i]?.length) { pages[i] = await ocrPage(doc, i + 1, await vxOcrWorker()); nuevo = true; } out.push(ocrItems(pages[i])); if (pages[i].reduce((n, w) => n + w.t.length, 0) > 200) break; }
      if (k && nuevo && sz) await idb('readwrite', st => st.put({size: sz, n: doc.numPages, pages}, k)).catch(() => {});
      return out;
    } finally { OCRH.on.delete(key); if (!--OCRH.n) setTimeout(() => { if (!OCRH.n && !VX.ocrBusy && !VW.open) { VX.ocrW?.terminate?.(); VX.ocrW = VX.ocrWP = null; } }, 15000); } };
  const p = OCRH.q.then(go); OCRH.q = p.catch(() => {}); return p;
}
async function ocrPage(doc, n, wk) {   // las palabras de una página: {t, q: su caja, h: el tamaño de la letra de su línea, b: su línea de base, eol}
  const pg = await doc.getPage(n), v = pg.getViewport({scale: 1}); return ocrWords(pg, v, s => pg.getViewport({scale: s}), wk);
}
async function ocrWords(pg, v, vpOf, wk) {
  const s = Math.min(4, 3080 / Math.max(v.width, v.height)), cv = document.createElement('canvas'), vp = vpOf(s), out = [], r = n => Math.round(n * 10) / 10; cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
  await pg.render({canvasContext: cv.getContext('2d', {alpha: false}), viewport: vp}).promise;
  const {data} = await wk.recognize(cv, {}, {blocks: true, text: true}); cv.width = cv.height = 0;
  for (const b of data.blocks || []) for (const pa of b.paragraphs || []) for (const ln of pa.lines || []) {
    const ws = (ln.words || []).filter(w => w.text?.trim() && w.confidence > 20), hs = ws.map(w => (w.bbox.y1 - w.bbox.y0) / s).sort((a, b) => a - b), t = ws.map(w => w.text).join(''), may = t === t.toUpperCase();
    const h = r(hs[hs.length >> 1] / (may ? .74 : .88) || 0), base = Math.max(...ws.map(w => w.bbox.y1), 0);
    ws.forEach((w, j) => { const a = v.convertToPdfPoint(w.bbox.x0 / s, w.bbox.y0 / s), c = v.convertToPdfPoint(w.bbox.x1 / s, w.bbox.y1 / s), y = v.convertToPdfPoint(0, base / s)[1];
      out.push({t: w.text.trim(), q: [r(Math.min(a[0], c[0])), r(Math.min(a[1], c[1])), r(Math.max(a[0], c[0])), r(Math.max(a[1], c[1]))], h, b: r(y), ...(j === ws.length - 1 ? {eol: 1} : {})}); }); }
  return out;
}
/* ¿La ficha de un DOI es la de este PDF? Se compara con el título del PDF: que el título de la ficha salga en el texto no basta (un artículo cita a otros y una corrección nombra al suyo) */
const RECT_RX = /^\W*(?:author |publisher )?(?:correction|corrigend|erratum|errata|retract|withdrawn|expression of concern|correcci[oó]n|fe de erratas|retracci[oó]n)/i;
function titSim(a0, b0) {   // de 0 a 1: 1, el mismo (o uno es el principio o un trozo del otro); si no, cuántas palabras comparten
  const a = normTitle(a0), b = normTitle(b0); if (!a || !b || RECT_RX.test(a0) !== RECT_RX.test(b0)) return 0; if (a === b) return 1;
  const [s, l] = a.length < b.length ? [a, b] : [b, a]; if (s.length >= 20 && l.includes(s)) return 1;
  const W = x => new Set(x.split(' ').filter(w => w.length > 2)), A = W(a), B = W(b), n = [...A].filter(w => B.has(w)).length; return n >= 3 ? Math.min(.99, n / (A.size + B.size - n)) : 0;
}
const titleSame = (a, b) => titSim(a, b) >= .5;
const headHas = (r, head) => { const t = normTitle(r.title); return t.length >= 12 && !RECT_RX.test(r.title) && normTitle(head).includes(t); };
/* La ficha del PDF entre sus DOI candidatos: {r, ok} (ok: su título casa con el del PDF), {red} (no se pudo consultar) o {} (ninguno existe) */
const ART_RX = /^(?:el|la|los|las|un|una|the|an?|le|les|l'|o|os|as) /i;
function titPdf(r, guess) {   // cuánto se parece el título del PDF al de la ficha, que puede venir en varios idiomas o sin su artículo inicial («[La] pasarela digital única»); la ficha se queda con el que lleva el PDF
  let best = titSim(guess, r.title), t = r.title; for (const x of r.tits || []) { const n = titSim(guess, x); if (n > best) { best = n; t = x; } }
  if (t !== r.title) { r.tits = [r.title, ...r.tits.filter(x => x !== t)]; r.title = t; }
  const a = ART_RX.exec(guess); if (a && best >= .5 && !ART_RX.test(r.title) && normTitle(guess.slice(a[0].length)).startsWith(normTitle(r.title).slice(0, 25))) r.title = a[0].charAt(0).toUpperCase() + a[0].slice(1).toLowerCase() + r.title.charAt(0).toLowerCase() + r.title.slice(1);
  return best;
}
async function doiBest(s) {   // s: {doi, dois, title, head}
  const guess = String(s.titleM || s.title || '').trim(), L = [...new Set([s.doi, ...(s.dois || [])])].filter(Boolean).slice(0, 5), got = []; let red = null, best = null, sb = .5;
  for (const d of L) { let r; try { r = await fetchDoi(d); } catch (e) { if (e.red) { red = e; break; } continue; }
    if (s.title2 && titSim(s.title2, r.title) >= .8) { titPdf(r, s.title2); return {r, ok: true}; }   // los metadatos son los del volumen entero y este DOI es el del artículo que se lee en la página
    const n = titPdf(r, guess); if (n === 1 && !s.title2) return {r, ok: true}; if (n >= sb) { best = r; sb = n + .001; } got.push(r); }   // parecido, pero no igual: puede haber otro que se parezca más (el artículo y su comentario)
  if (best && !red) return {r: best, ok: true};
  const vago = !guess || normTitle(guess).split(' ').length < 3 || got.some(r => normTitle(r.venue) === normTitle(guess));   // no se leyó un título de verdad (o es el nombre de la revista): vale con que el de la ficha esté en la página
  if (vago && s.head) { const r = got.find(r => headHas(r, s.head)); if (r) return {r, ok: true}; }
  if (red) return {red}; return got.length ? {r: (s.head && got.find(r => headHas(r, s.head))) || got[0], ok: false} : {};
}
/* Sin DOI: la ficha que CrossRef tiene con ese título, solo si no hay duda (mismo título y su primer autor escrito en el PDF). El artículo, antes que su preprint */
async function titleBest(s) {
  const guess = String(s.title || '').trim(), t = normTitle(guess); if (t.length < 15 || t.split(' ').length < 3 && !/[^\u0000-\u024f]/.test(t)) return null;
  const L = (await crTitle(guess.slice(0, 300))).filter(r => { titPdf(r, guess); const a = normTitle(r.title), sur = surs(r.authors); if (RECT_RX.test(r.title) !== RECT_RX.test(guess)) return false;
    return (a === t || a.length >= 25 && (t.startsWith(a) || a.startsWith(t) && t.length >= 25)) && sur.length && (!s.head || ` ${normTitle(s.head)} `.includes(` ${sur[0]} `)); });
  return L.find(r => r.type !== 'preprint') || L[0] || null;
}
async function isbnBest(s) {   // el libro que Open Library tiene con uno de los ISBN del PDF (papel, PDF, ePub…), si su título no es otro
  for (const i of s.isbns.slice(0, 3)) { let r; try { r = await fetchIsbn(i); } catch (e) { if (e.red) return null; continue; } if (!s.title || titSim(s.title, r.title) >= .3 || headHas(r, s.head || '')) return r; }
  return null;
}

'use strict';
/* ===== Claves de cita, BibTeX y .zip =====
   Compartido por la aplicación y el complemento de Word (word/panel.html): así la clave de un paper es la misma en el .bib de Drive,
   en «Copiar como cita» y en lo que exporta Word a Typst. Necesita js/modelo.js y js/citas.js (effP, parse, isOrg, okDate, shows). */
const normDoi = s => String(s || '').trim().replace(/^((https?:\/\/)?((dx|www)\.)?doi\.org\/|doi(:\s*|\s+))/i, '').trim().toLowerCase();
const ascii = s => norm(s).replace(/[^a-z0-9]/g, '');
const BIBK = {articulo: 'article', libro: 'book', capitulo: 'incollection', congreso: 'inproceedings', tesis: 'phdthesis', web: 'misc', prensa: 'article', blog: 'online', preprint: 'misc', magacin: 'article', resena: 'article', entrevista: 'article', informe: 'techreport', norma: 'standard', patente: 'patent', dataset: 'dataset', software: 'software', audiovisual: 'video', audio: 'audio', legislacion: 'legislation', jurisprudencia: 'jurisdiction', mapa: 'misc', basedatos: 'misc', redsocial: 'misc', ia: 'misc', diccionario: 'misc', presentacion: 'misc', personal: 'misc'};
const BIBV = {preprint: 'organization', magacin: 'journal', resena: 'journal', entrevista: 'journal', informe: 'institution', norma: 'organization', patente: 'organization', mapa: 'organization', dataset: 'organization', software: 'organization', basedatos: 'organization', audiovisual: 'organization', audio: 'organization', redsocial: 'organization', ia: 'organization', diccionario: 'organization', presentacion: 'organization', personal: 'organization', legislacion: 'organization', jurisprudencia: 'institution', prensa: 'journal', blog: 'journal', articulo: 'journal', capitulo: 'booktitle', congreso: 'booktitle', tesis: 'school', libro: 'publisher'};
const STOPW = new Set(('para sobre entre desde hasta hacia contra ante bajo tras segun durante mediante como cuando donde quien cual cuales cuyo cuya porque pero sino aunque cada este esta esto estos estas estan sera unos unas otro otra otros otras ellos ellas nosotros '
  + 'with from into onto upon about over under between among through during within without toward towards against after before beyond across that this these those their them they there then than what when where which while whose whom does have been being were will would could should some such only also your ours '
  + 'pour avec dans sans leur leurs cette entre vers quand comme pela pelo pelas pelos').split(' '));   // palabras vacías de 4 letras o más (sin tildes): las de 3 o menos ya se saltan
const TEX_C = {'\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}'};
const texBal = s => { let d = 0; for (const c of s) { if (c === '{') d++; else if (c === '}' && --d < 0) return false; } return !d; };   // llaves bien emparejadas: se respetan (protegen mayúsculas)
const texEsc = s => { s = String(s); return s.replace(texBal(s) ? /[\\~^&%$#_]/g : /[\\~^&%$#_{}]/g, c => TEX_C[c] || '\\' + c); };   // una llave suelta o una barra invertida rompían el archivo .bib
const bibSuf = n => n ? abcLetters(n - 1) : '';   // a…z, aa, ab… (antes, la 27.ª clave repetida salía con «{»)
const bibName = (p, x) => { x = x.trim(); if (isEnt(x, p.authorType, p.auKind)) return `{${texEsc(x)}}`; const a = parse([x])[0]; return texEsc(a.s ? `${a.l}, ${a.s}, ${a.g}` : x); };   // entidades entre llaves
/* ---- Clave de cita fija: ver js/lista.js (keyFix, keysFix) ---- */
const bibBase = p => { const au = p.authorType === 'sin_autor' ? [] : p.authors;
  return (ascii(au.length ? parse(au.slice(0, 1))[0]?.l : edAu(p) ? parse(p.editors.slice(0, 1))[0]?.l : 'anon') + (p.year || '') + (p.title.split(/\s+/).map(ascii).find(w => w.length > 3 && !STOPW.has(w)) || '')) || 'ref'; };
const keysUsed = (skip) => new Set(db.papers.filter(p => p.key && p.id !== skip).map(p => p.key.toLowerCase()));
function keyNew(p, used = keysUsed(p.id)) { const b = bibBase(effP(p)); let n = 0, k; do k = b + bibSuf(n++); while (used.has(k.toLowerCase())); return k; }
let BIB_KEYS = new Map();   // id → clave de la última exportación a BibTeX (la vista previa): al copiarla o guardarla, esas claves se fijan
function bibtex(L, extra) {   // extra(p): campos que se añaden al final ([[campo, texto]]): etiquetas, resumen y notas, si se piden al exportar
  L = L.map(effP);
  const used = new Map(), fixed = keysUsed(), out = new Set(); BIB_KEYS = new Map();
  return L.map(p => {
    const au = p.authorType === 'sin_autor' ? [] : p.authors, ty = p.type;
    let key = p.key && !out.has(p.key.toLowerCase()) ? p.key : '';
    if (!key) { const base = bibBase(p); let n = used.get(base) || 0; do key = base + bibSuf(n++); while (fixed.has(key.toLowerCase()) || out.has(key.toLowerCase())); used.set(base, n); }
    out.add(key.toLowerCase()); BIB_KEYS.set(p.id, key);
    let bk = BIBK[ty] || 'misc'; const tf = [];
    if (ty === 'tesis' && p.thesisType && p.thesisType !== 'Tesis doctoral') { bk = 'mastersthesis'; tf.push(['type', texEsc(p.thesisType)]); }
    const dp = okDate(p.pubDate) ? p.pubDate.split('-') : [], pg = String(p.pages || '').replace(/(\d)\s*[-–—]+\s*(\d)/g, '$1--$2');
    const f = [['author', au.map(a => bibName(p, a)).join(' and ')], ['editor', (p.editors || []).map(a => bibName({}, a)).join(' and ')], ['translator', (p.translators || []).map(a => bibName({}, a)).join(' and ')], ['title', `{${texEsc(p.title)}}`], ['year', p.year], ['origdate', texEsc(String(p.origYear || '').trim())], ['month', dp[1] && +dp[1]], ['day', dp[2] && +dp[2]],
      [BIBV[ty] || 'howpublished', texEsc(p.venue || '')], ['publisher', ['capitulo', 'congreso', 'jurisprudencia'].includes(ty) ? texEsc(p.publisher || '') : ''], ['address', shows('place', ty) ? texEsc(p.place || '') : ''], ['edition', shows('edition', ty) ? texEsc(p.edition || '') : ''],
      ['volume', shows('volume', ty) ? texEsc(p.volume || '') : ''], ['number', shows('issue', ty) ? texEsc(p.issue || '') : ''], ['pages', shows('pages', ty) ? pg : ''], ['entrysubtype', ty === 'prensa' ? 'newspaper' : ty === 'blog' ? 'blog' : ['magacin', 'resena', 'entrevista'].includes(ty) ? ty : BIBK[ty] === 'misc' && ty !== 'web' ? ty : ''], ...tf,
      ...[['subtype', 'type'], ['authorRole', 'authorrole'], ['userHandle', 'userhandle'], ['seriesNumber', 'seriesnumber'], ['isbn', 'isbn'], ['issn', 'issn'], ['series', 'series'], ['institution', 'institution'], ['docNumber', ty === 'legislacion' ? 'docnumber' : 'number'], ['abbr', 'shorthand'], ['ecli', 'ecli'], ['articleNum', 'eid'], ['advisor', 'advisor'], ['about', 'about']].filter(([k]) => shows(k, ty) && !(k === 'institution' && ty === 'tesis' && !p.institution)).map(([k, b]) => [b, texEsc(p[k] || '')]),
      ['pubstate', shows('status', ty) ? {prensa: 'inpress', online: 'prepublished'}[p.status] : ''], ['eventdate', ty === 'congreso' && okDate(p.dateEnd) && okDate(p.pubDate) ? `${p.pubDate}/${p.dateEnd}` : ''],
      ['doi', normDoi(p.doi)], ['url', String(p.url || '').replace(/[{}]/g, c => c === '{' ? '%7B' : '%7D')], ['urldate', p.accessed], ...(extra ? extra(p).map(([k, v]) => [k, texEsc(v)]) : [])].filter(([, v]) => v);
    return `@${bk}{${key},\n${f.map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`;
  }).join('\n\n');
}

/* ---- .zip sin comprimir (exportaciones: Word, Obsidian, complemento, Typst) ---- */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {   // [[nombre, texto o Uint8Array]] → Uint8Array (método 0 = almacenado; nombres UTF-8)
  const enc = new TextEncoder(), u16 = v => [v & 255, v >> 8 & 255], u32 = v => [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255], loc = [], cen = []; let off = 0;
  for (const [name, txt] of files) {
    const nb = enc.encode(name), d = typeof txt === 'string' ? enc.encode(txt) : txt, crc = crc32(d), common = [...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(nb.length), ...u16(0)];
    const lh = [0x50, 0x4b, 3, 4, ...u16(20), ...common]; loc.push(new Uint8Array(lh), nb, d);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += lh.length + nb.length + d.length; }
  const cdSize = cen.reduce((a, b) => a + b.length, 0), end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), 0, 0]);
  const all = [...loc, ...cen, end], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const b of all) { out.set(b, p); p += b.length; } return out;
}

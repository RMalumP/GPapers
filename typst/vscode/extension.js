'use strict';
/* GPaper para VS Code: Typst, LaTeX y Markdown (v0.5.0: en inglés, con sus textos en textos.js; v0.4.0: subrayados y notas, PDF por la página citada, cambiar una cita, revisar el documento; v40.26; v40.41: varias bibliografías y apartados como en Word, «las citas nuevas van a…» y mover citas de lista): citas desde los .bib que escribe GPaper (refs.bib de cada documento, gpapers-biblioteca.bib con toda la
   biblioteca, o los que pongas en Ajustes → GPaper). Sin dependencias ni compilación: se instala tal cual (.vsix). */
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const https = require('https');
const {T} = require('./textos.js');

/* ---- BibTeX: lo justo para sacar clave, autores, año y título ---- */
function bibParse(txt) {
  const out = [], s = String(txt || '');
  const re = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g; let m;
  while ((m = re.exec(s))) {
    const ty = m[1].toLowerCase(); if (ty === 'comment' || ty === 'string' || ty === 'preamble') continue;
    let i = re.lastIndex, d = 1; const f = {};
    while (i < s.length && d > 0) {
      const km = /^\s*([\w-]+)\s*=\s*/.exec(s.slice(i, i + 200));
      if (!km) { if (s[i] === '}') d--; i++; continue; }
      i += km[0].length; const k = km[1].toLowerCase(); let v = '';
      if (s[i] === '{') { let e = 1, j = i + 1; while (j < s.length && e) { if (s[j] === '{') e++; else if (s[j] === '}') e--; j++; } v = s.slice(i + 1, j - 1); i = j; }
      else if (s[i] === '"') { const j = s.indexOf('"', i + 1); v = s.slice(i + 1, j < 0 ? s.length : j); i = j < 0 ? s.length : j + 1; }
      else { const j = s.slice(i).search(/[,}]/); v = s.slice(i, j < 0 ? s.length : i + j).trim(); i = j < 0 ? s.length : i + j; }
      if (k === 'author' || k === 'editor') v = v.replace(/\{([^{}]*)\}/g, (_, x) => x.replace(/ /g, '\u0001'));   // {Organización Mundial} es un solo nombre
      f[k] = limpiar(v);
      while (i < s.length && /[\s,]/.test(s[i])) i++;
      if (s[i] === '}') { d--; i++; }
    }
    re.lastIndex = i;
    if (!f.year && f.date) f.year = (/\d{4}/.exec(f.date) || [''])[0];   // biblatex: date = {2021-03-04}
    out.push({key: m[2], type: ty, ...f, txt: [f.author, f.editor].filter(Boolean).join(' ').replace(/\u0001/g, ' ')});
  }
  return out;
}
const TEX = {'\\&': '&', '\\%': '%', '\\$': '$', '\\#': '#', '\\_': '_', '\\textasciitilde{}': '~', '\\textasciicircum{}': '^', '\\textbackslash{}': '\\'};
/* v0.4.0: acentos de LaTeX (Garc{\'\i}a, Mu{\~n}oz, \c{c}), que usan los .bib de fuera de GPaper */
const TILDE = {"'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', '=': '\u0304', '.': '\u0307', c: '\u0327', v: '\u030c', u: '\u0306', H: '\u030b', k: '\u0328', r: '\u030a'};
const LETRA = {ss: 'ß', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', o: 'ø', O: 'Ø', aa: 'å', AA: 'Å', l: 'ł', L: 'Ł', i: 'i', j: 'j'};
const acentos = v => String(v).replace(/\\(['`^"~=.])\s*(?:\{\s*(\\[ij](?![A-Za-z])|[A-Za-z])\s*\}|(\\[ij](?![A-Za-z])|[A-Za-z]))|\\([cvuHkr])(?:\s*\{\s*([A-Za-z])\s*\}|\s+([A-Za-z]))/g, (_, a, x, y, b, z, w) => ((x || y || z || w).replace('\\', '') + TILDE[a || b]).normalize('NFC'))
  .replace(/\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i|j)(?![A-Za-z])(?:\{\}|\s)?/g, (_, x) => LETRA[x]).replace(/(^|[^\\])~/g, '$1 ').replace(/---/g, '—').replace(/--/g, '–');
function limpiar(v) { return acentos(v).replace(/\\textasciitilde\{\}|\\textasciicircum\{\}|\\textbackslash\{\}|\\[&%$#_]/g, x => TEX[x]).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim(); }
function apellidos(a) {
  const L = String(a || '').split(/\s+and\s+/).map(x => x.trim()).filter(Boolean).map(x => x.includes(',') ? x.split(',')[0].trim() : x.split(' ').pop());
  return (L.length > 2 ? L[0] + ' et al.' : L.join(T(' y '))).replace(/\u0001/g, ' ');
}
const etq = e => `${apellidos(e.author || e.editor) || e.organization || e.institution || T('Sin autor')} (${e.year || T('s. f.')})`;
const ref = e => `${apellidos(e.author || e.editor) || e.organization || e.institution || T('Sin autor')} (${e.year || T('s. f.')}). ${e.title || ''}.${e.journal || e.booktitle || e.publisher ? ' ' + (e.journal || e.booktitle || e.publisher) + '.' : ''}${e.doi ? ' https://doi.org/' + e.doi : ''}`;

/* ---- Las referencias: los .bib de la carpeta abierta y los de Ajustes ---- */
let REFS = new Map(), CARGA = null, LECT = new Map(), ETQS = new Set();   // LECT: clave → sus lecturas (gpapers-lecturas.json); ETQS: etiquetas <…> de los demás .typ de la carpeta
async function cargar() {
  const M = new Map(), leer = (txt, origen) => { for (const e of bibParse(txt)) if (!M.has(e.key)) M.set(e.key, {...e, origen}); };
  const files = await vscode.workspace.findFiles('**/*.bib', '**/node_modules/**', 200);
  files.sort((a, b) => (/refs\.bib$/i.test(b.fsPath) ? 1 : 0) - (/refs\.bib$/i.test(a.fsPath) ? 1 : 0));
  for (const u of files) try { leer(Buffer.from(await vscode.workspace.fs.readFile(u)).toString('utf8'), u.fsPath); } catch (e) {}
  for (const p of vscode.workspace.getConfiguration('gpapers').get('archivosBib') || []) try { leer(fs.readFileSync(p, 'utf8'), p); } catch (e) {}
  const V = new Map(); for (const u of await vscode.workspace.findFiles('**/gpapers-lecturas.json', '**/node_modules/**', 50)) try {
    const j = JSON.parse(Buffer.from(await vscode.workspace.fs.readFile(u)).toString('utf8')); if (j.app !== 'gpapers' || !j.papers) continue;
    for (const [k, x] of Object.entries(j.papers)) if (!V.has(k)) V.set(k, {...x, ann: x.ann || [], notas: x.notas || [], falta: x.falta || [], web: /^(https?|file):\/\//.test(j.web || '') ? j.web : 'https://gpaper.es/', pj: j.pj || 'main', estilo: j.estilo || ''});
  } catch (e) {}
  const T = new Set(); for (const u of await vscode.workspace.findFiles('**/*.typ', '**/node_modules/**', 200)) try { for (const x of etiquetas(Buffer.from(await vscode.workspace.fs.readFile(u)).toString('utf8'))) T.add(x); } catch (e) {}
  LECT = V; ETQS = T; REFS = M; return M;
}
const refs = () => CARGA || (CARGA = cargar().finally(() => setTimeout(() => { CARGA = null; }, 0)));

/* ---- v0.4.0: Typst, LaTeX y Markdown (Pandoc, Quarto): cómo se escribe una cita en cada uno ---- */
const leng = doc => { const f = doc?.fileName || doc?.uri?.path || '', id = doc?.languageId || ''; return /\.(tex|ltx)$/i.test(f) || /^(la)?tex$/.test(id) ? 'tex' : /\.(md|qmd|rmd|markdown)$/i.test(f) || /^(markdown|quarto|rmd)$/.test(id) ? 'md' : 'typ'; };
const nuestro = doc => !!doc && (leng(doc) !== 'typ' || doc.languageId === 'typst' || /\.typ$/i.test(doc.fileName || ''));
const RX_TEX = /\\([A-Za-z]*cite[A-Za-z]*\*?)((?:\[[^\]]*\]){0,2})\{([^{}]*)\}/g;
const soloNum = p => /^\d+(\s*[-–]+\s*\d+)?$/.test(p);
const pagTxt = p => !p ? '' : soloNum(p) ? (/^\d+$/.test(p) ? `p. ${p}` : `pp. ${p.replace(/\s*[-–]+\s*/, '–')}`) : p;   // 45 → p. 45
const pagSin = p => String(p || '').replace(/\\([\[\]\\])/g, '$1').replace(/^pp?\.[\s~]*/, '').trim();   // p. 45 → 45
function citaEn(txt, col) {   // la cita que hay en esa columna de la línea: {ini, fin, key, pag, con(key, pag) → texto nuevo}
  return (l) => {
    if (l === 'tex') { for (const m of txt.matchAll(RX_TEX)) { if (col < m.index || col > m.index + m[0].length) continue;
      const ks = m[3].split(',').map(x => x.trim()).filter(Boolean); if (!ks.length) return null; let p = m.index + m[0].length - 1 - m[3].length, key = ks[0];
      for (const x of m[3].split(',')) { if (col >= p && col <= p + x.length && x.trim()) key = x.trim(); p += x.length + 1; }
      const o = [...m[2].matchAll(/\[([^\]]*)\]/g)].map(x => x[1]);
      return {ini: m.index, fin: m.index + m[0].length, key, pag: pagSin(o.at(-1)), con: (k, pg) => `\\${m[1]}${o.length > 1 ? `[${o[0]}]` : ''}${pg ? `[${pg.replace(/–/g, '--')}]` : o.length > 1 ? '[]' : ''}{${ks.map(x => x === key ? k : x).filter(Boolean).join(', ')}}`}; } return null; }
    if (l === 'md') { for (const m of txt.matchAll(/\[([^\[\]]*(?<![\w])@[^\[\]]*)\](?!\()/g)) { if (col < m.index || col > m.index + m[0].length) continue;
      let p = m.index + 1; const L = m[1].split(';').map(x => { const r = {x, a: p, b: p + x.length, m: /^([^@]*@)([\w:.#$%&+?<>~/-]*\w)(?:\s*,\s*(.*))?/.exec(x)}; p += x.length + 1; return r; }), c = L.find(x => x.m && col >= x.a && col <= x.b) || L.find(x => x.m); if (!c) return null;
      return {ini: m.index, fin: m.index + m[0].length, key: c.m[2], pag: pagSin(c.m[3]), con: (k, pg) => { const T = L.map(x => x !== c ? x.x : k ? x.m[1] + k + (pg ? ', ' + pg : '') : '').filter(x => x.trim()); return T.length ? '[' + T.join(';').trim() + ']' : ''; }}; } }
    for (const m of txt.matchAll(l === 'md' ? /(?<![\w@\\])@([\w:.-]*\w)(?: \[([^\[\]@]*)\])?/g : /(?<![\w@\\])@([\w:.-]*\w)(?:\[((?:\\.|[^\]\\])*)\])?/g)) { if (col < m.index || col > m.index + m[0].length) continue;
      return {ini: m.index, fin: m.index + m[0].length, key: m[1], pag: pagSin(m[2]), con: (k, pg) => k ? '@' + k + (pg ? (l === 'md' ? ' ' : '') + `[${l === 'md' ? pg : pg.replace(/[\[\]\\]/g, '\\$&')}]` : '') : ''}; }
    return null;
  };
}
const citaCursor = (doc, pos) => citaEn(doc.lineAt(pos.line).text, pos.character)(leng(doc));
/* el texto sin comentarios ni código, con las mismas posiciones (se cambia por espacios) */
const hueco = x => x.replace(/[^\n]/g, ' ');
function limpio(txt, l = 'typ') {
  const t = String(txt);
  if (l === 'tex') return t.replace(/\\begin\{(verbatim|lstlisting|minted|comment)\*?\}[\s\S]*?\\end\{\1\*?\}/g, hueco).replace(/(^|[^\\])%[^\n]*/g, (m, a) => a + hueco(m.slice(a.length)));
  if (l === 'md') return t.replace(/^---\n[\s\S]*?\n---(?=\n|$)/, hueco).replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?(\n\1[`~]*[ \t]*(?=\n|$)|$(?![\s\S]))/gm, hueco).replace(/<!--[\s\S]*?-->/g, hueco).replace(/`[^`\n]+`/g, hueco);
  return t.replace(/(`{3,})[\s\S]*?\1|`[^`]*`|\/\*[\s\S]*?\*\/|https?:\/\/[^\s\])>\x22]+|(?<!\\)\/\/[^\n]*/g, hueco);
}
const etiquetas = t => [...limpio(t).matchAll(/(?<!cite\()<([\w:.-]+)>/g)].map(m => m[1]);
function citadas(txt, l = 'typ') {   // las citas del documento: [{k, ini}]
  const t = limpio(txt, l), out = [];
  if (l === 'tex') { for (const m of t.matchAll(RX_TEX)) { let p = m.index + m[0].length - 1 - m[3].length; for (const x of m[3].split(',')) { const k = x.trim(); if (k && k !== '*') out.push({k, ini: p + x.indexOf(k)}); p += x.length + 1; } } return out; }
  if (l === 'md') { for (const m of t.matchAll(/\[([^\[\]]*(?<!\w)@[^\[\]]*)\](?!\()/g)) for (const x of m[1].matchAll(/(?<!\w)@([\w:.-]*\w)/g)) out.push({k: x[1], ini: m.index + 1 + x.index + 1}); return out; }   // entre corchetes: una @ suelta puede ser otra cosa (un usuario)
  for (const m of t.matchAll(/(^|[^\w@\\])@([\w:.-]*\w)|cite\(<([\w:.-]+)>/gm)) { const k = m[2] || m[3]; out.push({k, ini: m.index + (m[2] ? m[1].length + 1 : 6)}); }
  return out;
}

/* ---- Sugerencias al escribir @ ---- */
const completar = {
  async provideCompletionItems(doc, pos) {
    const l = leng(doc), antes = doc.lineAt(pos.line).text.slice(0, pos.character), cl = l !== 'typ' ? null : /claves:\s*\([^)]*"([\w:.-]*)$/.exec(antes), m = cl ? [, '', cl[1]] : l === 'tex' ? /()\\[A-Za-z]*cite[A-Za-z]*\*?(?:\[[^\]]*\]){0,2}\{(?:[^{}]*,)?\s*([\w:.-]*)$/.exec(antes) : /(^|[^\w@])@([\w:.-]*)$/.exec(antes);   // v40.41: también dentro de claves: ("…")
    if (!m) return;
    await refs(); const q = m[2].toLowerCase(), rango = new vscode.Range(pos.line, pos.character - m[2].length, pos.line, pos.character);
    return [...REFS.values()].filter(e => !q || (e.key + ' ' + e.txt + ' ' + (e.title || '') + ' ' + (e.year || '')).toLowerCase().includes(q)).slice(0, 200).map((e, i) => {
      const it = new vscode.CompletionItem({label: e.key, description: etq(e)}, vscode.CompletionItemKind.Reference);
      it.detail = etq(e); it.documentation = new vscode.MarkdownString(ref(e)); it.range = rango; it.insertText = e.key;
      it.filterText = `${e.key} ${e.txt} ${e.title || ''} ${e.year || ''}`; it.sortText = String(i).padStart(4, '0');
      if (!cl) it.command = {command: 'gpapers.alDestino', title: '', arguments: [e.key]};   // v40.41: la cita va a la lista elegida
      return it; });
  }
};
const hover = {
  async provideHover(doc, pos) {
    const c = citaCursor(doc, pos), r = c ? new vscode.Range(pos.line, c.ini, pos.line, c.fin) : leng(doc) === 'typ' ? doc.getWordRangeAtPosition(pos, /<[\w:.-]+>/) : null; if (!r) return;
    await refs(); const k = c ? c.key : doc.getText(r).replace(/^[@<]|>$/g, ''), e = REFS.get(k) || REFS.get(k.replace(/[.:]+$/, '')); if (!e) return;
    const L = LECT.get(e.key), pg = c?.pag, A = L ? [...L.ann.filter(a => pg && a.pg === pg), ...L.ann.filter(a => !pg || a.pg !== pg)].slice(0, 3) : [];
    return new vscode.Hover(new vscode.MarkdownString(`**GPaper** · ${ref(e)}` + (L ? (L.ret ? '\n\n⛔ **' + T('Retractado') + '**' : '') + (A.length ? '\n\n' + A.map(a => `> «${a.t.length > 220 ? a.t.slice(0, 220) + '…' : a.t}» (${pagTxt(a.pg)})`).join('\n>\n') : '')
      + '\n\n' + [L.pdf && `[📄 PDF${pg ? ', ' + pagTxt(pg) : ''}](${urlPdf(e.key, pg)})`, `[${T('Abrir en GPaper')}](${urlPaper(e.key)})`].filter(Boolean).join(' · ') : '')), r);
  }
};

/* ---- GPaper: citar (buscador) ---- */
async function citar(segunda) {   // segunda: {w, y}, el autor al que cita la obra (cita de segunda mano, v0.3.0)
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs(); if (!REFS.size) return vscode.window.showWarningMessage(T('No hay referencias: pon el refs.bib de GPaper en la carpeta, o añade tu .bib en Ajustes → GPaper.'));
  const items = [...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e}));
  const dos = !!(segunda && segunda.w), r = await vscode.window.showQuickPick(items, {canPickMany: !dos, matchOnDescription: true, matchOnDetail: true, placeHolder: dos ? T('¿Dónde has leído lo que dice {0}?', segunda.w) : T('Busca por autor, año, título o clave (puedes marcar varias)')});
  const sel = r && !Array.isArray(r) ? [r] : r; if (!sel || !sel.length) return;
  let pag = '';
  if (sel.length === 1 && vscode.workspace.getConfiguration('gpapers').get('pagina') !== false) {
    pag = await vscode.window.showInputBox({prompt: T('Página (opcional): 45, 45-47, cap. 3…'), placeHolder: T('Enter sin nada: sin página')});
    if (pag === undefined) return;
  }
  const l = leng(ed.document), t = (dos ? textoSegunda(segunda, l) : '') + textoCita(sel.map(x => x.e.key), pag, l, ed.document); await ed.edit(b => ed.selections.forEach(s => b.replace(s, t)));
  for (const x of sel) await alDestino(x.e.key);
}
/* v0.3.0: cita de segunda mano: lo dice Smith (2010), pero lo has leído en García (2021) → Smith (2010), citado en @garcia2021[p. 45]
   Es lo mismo que copia GPaper con el formato Typst; en la bibliografía solo va lo leído. */
async function citarSegunda() {
  if (!vscode.window.activeTextEditor) return;
  const w = await vscode.window.showInputBox({prompt: T('Autor citado en el texto (el que lo dice)'), placeHolder: T('Smith y Jones')}); if (!w || !w.trim()) return;
  const y = await vscode.window.showInputBox({prompt: T('Año de ese autor'), placeHolder: T('2010 (Enter sin nada: s. f.)')}); if (y === undefined) return;
  return citar({w: w.trim(), y: y.trim()});
}
const escTyp = t => String(t).replace(/[\\#*_`$<>@\[\]~]/g, '\\$&');
const escTex = t => String(t).replace(/\\/g, '\\textbackslash{}').replace(/[&%$#_{}]/g, '\\$&').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}').replace(/\\textbackslash\\\{\\\}/g, '\\textbackslash{}');
const escMd = t => String(t).replace(/[\\`*_\[\]<>@]/g, '\\$&');
const escDe = l => l === 'tex' ? escTex : l === 'md' ? escMd : escTyp;
function textoSegunda(s, l = 'typ') { const escTyp = escDe(l); const c = vscode.workspace.getConfiguration('gpapers').get('citadoEn'), en = typeof c === 'string' && c.trim() || 'citado en'; return `${escTyp(s.w)} (${escTyp(s.y || (/cited|quoted/.test(en) ? 'n.d.' : 's. f.'))}), ${escTyp(en)} `; }
function textoCita(keys, pag, l = 'typ', doc = null) {
  pag = String(pag || '').trim();
  if (l === 'tex') { const c = vscode.workspace.getConfiguration('gpapers').get('citaLatex'), cmd = (typeof c === 'string' && /^\\?[A-Za-z]+$/.exec(c.trim()) || ['cite'])[0].replace(/^\\/, ''), bl = doc && /\\usepackage(\[[^\]]*\])?\{biblatex/.test(doc.getText());
    return `\\${cmd}${pag ? `[${bl && soloNum(pag) ? pag.replace(/\s*[-–]+\s*/, '--') : pagTxt(pag).replace(/^(pp?\.) /, '$1~').replace(/–/g, '--')}]` : ''}{${keys.join(',')}}`; }   // con biblatex, el número solo: él pone «p.»
  if (l === 'md') return '[' + keys.map((k, i) => '@' + k + (i === keys.length - 1 && pag ? ', ' + pagTxt(pag) : '')).join('; ') + ']';
  const loc = !pag ? '' : /^\d+$/.test(pag) ? `p. ${pag}` : /^\d+\s*[-–]\s*\d+$/.test(pag) ? `pp. ${pag.replace(/\s*[-–]\s*/, '–')}` : pag;
  return keys.map((k, i) => '@' + k + (i === keys.length - 1 && loc ? `[${loc.replace(/[\[\]\\]/g, '\\$&')}]` : '')).join(' ');
}

/* ---- GPaper: nuevo main.typ desde un documento de Word (paquete gpapers, en vivo) ---- */
function mainTyp(docx, plantilla) {
  return `${T('// Tu documento de Word maquetado con Typst. Guarda en Word y la vista previa se rehace.')}
${T('// refs.bib lo escribe GPaper (Configuración → Notas y citas → Typst): las citas salen con el estilo del documento.')}
#import "@local/gpapers:0.1.0": *
#let doc = read("${docx.replace(/"/g, '\\"')}", encoding: none)
#show: ${plantilla}.with(
  ..metadatos(doc),
${plantilla === 'tesis' ? T('  // universidad: [Universidad de …], facultad: [Facultad de …], director: [Dra. …], lugar: [Madrid],') + '\n' + T('  // indice: false,   // si tu Word ya tiene índice') + '\n' : T('  // afiliacion: [Universidad de …], resumen: […], palabras-clave: (…),') + '\n'})
#docx(doc, bib: read("refs.bib"))   ${T('// sin refs.bib: #docx(doc). Las bibliografías y apartados de Word salen igual (Typst 0.15 o posterior).')}
`;
}
async function nuevo() {
  const docs = await vscode.workspace.findFiles('**/*.docx', '**/~$*', 50);
  if (!docs.length) return vscode.window.showWarningMessage(T('No hay ningún .docx en la carpeta abierta. Abre la carpeta donde guardas tu documento de Word.'));
  const d = docs.length === 1 ? docs[0] : (await vscode.window.showQuickPick(docs.map(u => ({label: vscode.workspace.asRelativePath(u), u})), {placeHolder: T('Elige el documento de Word')}))?.u;
  if (!d) return;
  const pl = await vscode.window.showQuickPick([{label: 'tesis', description: T('Portada, índice, capítulos')}, {label: 'articulo', description: T('Título, resumen, palabras clave')}], {placeHolder: T('Plantilla')});
  if (!pl) return;
  const dir = vscode.Uri.joinPath(d, '..'), name = d.path.split('/').pop(), dest = vscode.Uri.joinPath(dir, 'main.typ');
  try { await vscode.workspace.fs.stat(dest); const ok = await vscode.window.showWarningMessage(T('Ya hay un main.typ en esa carpeta. ¿Sustituirlo?'), {modal: true}, T('Sustituir')); if (ok !== T('Sustituir')) return; } catch (e) {}
  await vscode.workspace.fs.writeFile(dest, Buffer.from(mainTyp(name, pl.label), 'utf8'));
  await vscode.window.showTextDocument(dest);
  try { await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, 'refs.bib')); } catch (e) { vscode.window.showInformationMessage(T('Falta refs.bib: en Word pulsa «🔗 En vivo con Typst» y en GPaper elige esta carpeta en Configuración → Notas y citas → Typst.')); }
}

/* ---- v40.26: avisos de citas cuya clave no está en ningún .bib (ni es una etiqueta <…> del propio documento) ---- */
let DIAG = null;
function faltan(txt, l = 'typ') {
  const t = limpio(txt, l), out = [], propias = new Set(l === 'tex' ? [...t.matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^{}]+)\}/g)].map(m => m[1].trim()) : l === 'md' ? [] : [...etiquetas(txt), ...ETQS]);
  for (const {k, ini} of citadas(txt, l)) if (!REFS.has(k) && !propias.has(k) && !(l === 'md' && /^(fig|tbl|sec|eq|lst|thm)-/.test(k))) out.push({k, ini});   // Quarto: @fig-…, @tbl-… son referencias cruzadas
  if (l === 'typ') for (const c of t.matchAll(/claves:\s*\(([^)]*)\)?/g)) for (const m of c[1].matchAll(/"([^"]+)"/g)) if (!REFS.has(m[1])) out.push({k: m[1], ini: c.index + c[0].indexOf(c[1]) + m.index + 1});   // v40.41: las claves de una lista
  return out.sort((x, y) => x.ini - y.ini).map(f => { const L = t.slice(0, f.ini).split('\n'), ini = L.at(-1).length; return {k: f.k, linea: L.length - 1, ini, fin: ini + f.k.length}; });
}
async function revisar(doc) {
  if (!DIAG || !nuestro(doc)) return;
  await refs();
  if (!REFS.size) return DIAG.set(doc.uri, []);
  DIAG.set(doc.uri, faltan(doc.getText(), leng(doc)).map(f => {
    const d = new vscode.Diagnostic(new vscode.Range(f.linea, f.ini, f.linea, f.fin), 'GPaper: ' + T('«{0}» no está en tus .bib. Cítalo desde GPaper o revisa la clave.', f.k), vscode.DiagnosticSeverity.Warning);
    d.source = 'GPaper'; return d; }));
  if (REVISADOS.has(String(doc.uri))) pintaRev(doc);
}
/* ---- v0.4.0: revisar el documento antes de entregar, como en Word ---- */
const REVISADOS = new Set();   // los documentos revisados: sus avisos se rehacen al escribir
let DIAGR = null;
const MISS_N = {authors: 'autores', year: 'año', venue: 'revista, editorial o sitio', volume: 'volumen', pages: 'páginas', editors: 'editores', publisher: 'editorial del libro', place: 'lugar', url: 'URL', pubDate: 'fecha completa', docNumber: 'número de documento', thesisType: 'tipo de trabajo', about: 'obra reseñada o entrevistador'};
const RX_LIT = {typ: /(?:«[^»]*»|“[^”]*”|"[^"\n]*")[.,;]?\s*(@[\w:.-]*\w)(?![\w\[])/g, tex: /(?:«[^»]*»|“[^”]*”|``[^]*?''|\\enquote\{[^{}]*\})[.,;]?[\s~]*(\\[A-Za-z]*cite[A-Za-z]*\*?\{[^{}]*\})/g, md: /(?:«[^»]*»|“[^”]*”|"[^"\n]*")[.,;]?\s*(\[-?@[\w:.-]*\w\])/g};
function repasa(txt, l = 'typ') {   // [{ini, fin, m, k: 'e' | 'w'}]
  const t = limpio(txt, l), out = [], C = citadas(txt, l).filter(c => REFS.has(c.k)), una = new Map(); for (const c of C) if (!una.has(c.k)) una.set(c.k, c);
  for (const m of t.matchAll(RX_LIT[l])) { if (m[0].slice(0, m[0].length - m[1].length).trim().split(/\s+/).length < 4 || (l === 'typ' && !REFS.has(m[1].slice(1)))) continue; const f = m.index + m[0].length; out.push({ini: f - m[1].length, fin: f, m: T('Cita literal (entre comillas) sin página.'), k: 'w'}); }   // de 4 palabras en adelante: menos suele ser un término
  const D = new Map();
  for (const [k, c] of una) { const e = REFS.get(k), L = LECT.get(k), a = (m, s = 'w') => out.push({ini: c.ini, fin: c.ini + k.length, m, k: s});
    if (L?.ret) a(T('{0} está retractado.', etq(e)), 'e');
    const F = L ? L.falta : [!(e.author || e.editor || e.organization || e.institution) && 'authors', !e.year && 'year'].filter(Boolean); if (F.length) { const N = F.map(x => MISS_N[x] ? T(MISS_N[x]) : x).join(', '); a(L?.estilo ? T('{0}: para {1} falta {2}.', etq(e), L.estilo, N) : T('{0}: falta {1}.', etq(e), N)); }
    const id = e.doi ? 'd' + e.doi.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '', ti = 't' + String(e.title || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    for (const x of [id, ti.length > 12 ? ti + e.year : ''].filter(Boolean)) { if (D.has(x) && D.get(x) !== k) { a(T('Citado dos veces con claves distintas: «{0}» y «{1}».', D.get(x), k)); break; } D.set(x, k); } }
  return out.sort((a, b) => a.ini - b.ini);
}
function pintaRev(doc) {
  const t = doc.getText(), L = repasa(t, leng(doc)), pos = i => { const A = t.slice(0, i).split('\n'); return [A.length - 1, A.at(-1).length]; };
  DIAGR?.set(doc.uri, L.map(x => { const d = new vscode.Diagnostic(new vscode.Range(...pos(x.ini), ...pos(x.fin)), 'GPaper: ' + x.m, x.k === 'e' ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning); d.source = 'GPaper'; return d; })); return L;
}
async function revisarDoc() {
  const doc = vscode.window.activeTextEditor?.document; if (!nuestro(doc)) return vscode.window.showInformationMessage(T('Abre un documento de Typst, LaTeX o Markdown.'));
  await refs(); REVISADOS.add(String(doc.uri)); await revisar(doc); const n = pintaRev(doc).length + faltan(doc.getText(), leng(doc)).length;
  if (!n) return vscode.window.showInformationMessage('GPaper: ' + T('no he encontrado nada que corregir.') + (LECT.size ? '' : ' ' + T('(Sin gpapers-lecturas.json no puedo saber si algo está retractado.)')));
  const r = await vscode.window.showWarningMessage('GPaper: ' + (n === 1 ? T('1 aviso en este documento.') : T('{0} avisos en este documento.', n)), T('Ver')); if (r === T('Ver')) vscode.commands.executeCommand('workbench.actions.view.problems');
}

/* ---- v0.4.0: subrayados y notas de GPaper, el PDF por la página citada y cambiar una cita ya puesta ---- */
const conQ = (web, k, o) => { const u = new URL(web); u.searchParams.set(k, JSON.stringify(o)); return u.href.replace(/[()]/g, c => c === '(' ? '%28' : '%29'); };
const urlPaper = key => { const L = LECT.get(key); return L ? conQ(L.web, 'abre', {pj: L.pj, id: L.id}) : ''; };
function urlPdf(key, pag) {   // la cita lleva la página impresa; el PDF se abre por la del archivo (se sabe por los subrayados)
  const L = LECT.get(key); if (!L?.pdf) return ''; const pc = /cap|sec|fig|tab|párr/i.test(pag || '') ? 0 : +(/\d+/.exec(pag || '') || [0])[0]; let pg = pc;
  const A = L.ann.filter(a => a.n === L.pdf && /^\d+$/.test(a.pg)); if (pc && A.length) { const c = A.reduce((x, a) => Math.abs(a.pg - pc) < Math.abs(x.pg - pc) ? a : x); pg = Math.max(1, c.fp + pc - c.pg); }
  return conQ(L.web, 'vw', {pj: L.pj, kind: 'paper', id: L.id, n: L.pdf, ...(pg ? {pg} : {})});
}
const SIN_LECT = () => T('Faltan tus lecturas: en GPaper, Configuración → Notas y citas → Typst, elige esta carpeta. GPaper escribe ahí gpapers-lecturas.json con tus subrayados y notas.');
async function deCursor() {   // la cita del cursor o, si no hay, la que se elija
  const ed = vscode.window.activeTextEditor; await refs(); const c = ed && nuestro(ed.document) ? citaCursor(ed.document, ed.selection.active) : null; if (c && REFS.has(c.key)) return c;
  const s = await vscode.window.showQuickPick([...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e})), {matchOnDescription: true, matchOnDetail: true, placeHolder: T('¿Qué paper?')}); return s ? {key: s.e.key, pag: ''} : null;
}
const abre = u => vscode.env.openExternal(vscode.Uri.parse(u, true));
async function abrirPdf() { const c = await deCursor(); if (!c) return; if (!LECT.has(c.key)) return vscode.window.showInformationMessage(SIN_LECT()); const u = urlPdf(c.key, c.pag); return u ? abre(u) : vscode.window.showInformationMessage(T('Ese paper no tiene PDF en GPaper.')); }
async function abrirPaper() { const c = await deCursor(); if (!c) return; return LECT.has(c.key) ? abre(urlPaper(c.key)) : vscode.window.showInformationMessage(SIN_LECT()); }
async function subrayado() {   // uno o varios subrayados (con su cita y página) o notas; primero, los del paper de la cita del cursor
  const ed = vscode.window.activeTextEditor; if (!ed) return; await refs(); const l = leng(ed.document), c = citaCursor(ed.document, ed.selection.active);
  const L = [...LECT].filter(([k]) => REFS.has(k)).sort(([a], [b]) => (b === c?.key) - (a === c?.key)); if (!L.some(([, x]) => x.ann.length + x.notas.length)) return vscode.window.showInformationMessage(LECT.size ? T('Tus papers aún no tienen subrayados ni notas.') : SIN_LECT());
  const items = L.flatMap(([k, x]) => [...x.ann.map(a => ({label: '🖍 ' + a.t, description: `${etq(REFS.get(k))}, ${pagTxt(a.pg)}`, detail: [a.l, a.m].filter(Boolean).join(' · '), k, a})), ...x.notas.map(n => ({label: '📝 ' + n.t.replace(/\s+/g, ' ').slice(0, 200), description: etq(REFS.get(k)), detail: n.s, k, n}))]);
  const s = await vscode.window.showQuickPick(items, {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: T('Busca en tus subrayados y notas (puedes marcar varios)')}); if (!s || !s.length) return;
  const E = escDe(l), t = s.map(x => x.a ? `«${E(x.a.t.replace(/^[«“"]|[»”"]$/g, ''))}» ${textoCita([x.k], x.a.pg, l, ed.document)}` : `${E(x.n.t)} ${textoCita([x.k], '', l, ed.document)}`).join('\n\n');
  await ed.edit(b => b.replace(ed.selection, t)); for (const k of new Set(s.map(x => x.k))) await alDestino(k);
}
async function editarCita() {   // la cita del cursor: su página, cambiarla por otra obra o quitarla
  const ed = vscode.window.activeTextEditor; if (!ed || !nuestro(ed.document)) return; await refs(); const doc = ed.document, pos = ed.selection.active, c = citaCursor(doc, pos); if (!c) return vscode.window.showInformationMessage(T('Pon el cursor en una cita.'));
  const l = leng(doc), e = REFS.get(c.key), que = await vscode.window.showQuickPick([{label: '$(edit) ' + T('Cambiar la página'), description: c.pag ? pagTxt(c.pag) : T('ahora sin página'), v: 'pag'}, {label: '$(arrow-swap) ' + T('Cambiar por otra obra'), v: 'obra'}, ...LECT.get(c.key)?.pdf ? [{label: '$(file-pdf) ' + T('Abrir el PDF'), v: 'pdf'}] : [], {label: '$(trash) ' + T('Quitar la cita'), v: 'no'}], {placeHolder: e ? etq(e) : c.key}); if (!que) return;
  if (que.v === 'pdf') return abre(urlPdf(c.key, c.pag)); let k = c.key, p = c.pag;
  if (que.v === 'pag') { p = await vscode.window.showInputBox({prompt: T('Página: 45, 45-47, cap. 3… (vacío: sin página)'), value: c.pag}); if (p === undefined) return; p = p.trim(); }
  if (que.v === 'obra') { const s = await vscode.window.showQuickPick([...REFS.values()].map(x => ({label: etq(x), description: x.key, detail: x.title || '', e: x})), {matchOnDescription: true, matchOnDetail: true, placeHolder: T('La obra nueva')}); if (!s) return; k = s.e.key; p = ''; }
  if (que.v === 'no') { k = ''; p = ''; }
  const bl = l === 'tex' && /\\usepackage(\[[^\]]*\])?\{biblatex/.test(doc.getText()), pg = bl && soloNum(p) ? p : l === 'tex' ? pagTxt(p).replace(/^(pp?\.) /, '$1~') : pagTxt(p);
  await ed.edit(b => b.replace(new vscode.Range(pos.line, c.ini, pos.line, c.fin), c.con(k, pg))); if (que.v === 'obra') await alDestino(k);
}

/* ---- v0.4.0: ¿hay una versión nueva? Una vez al día lee https://gpaper.es/versiones.json (se quita en Ajustes → GPaper) ---- */
const masNueva = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
function versionNueva(ctx) {
  if (!ctx.globalState || vscode.workspace.getConfiguration('gpapers').get('avisarVersion') === false || Date.now() - (ctx.globalState.get('gpapers.verAt') || 0) < 864e5) return;
  ctx.globalState.update('gpapers.verAt', Date.now());
  https.get('https://gpaper.es/versiones.json', {timeout: 8000}, r => { let t = ''; if (r.statusCode !== 200) return r.resume(); r.on('data', d => { if (t.length < 5000) t += d; }); r.on('end', async () => { let v = ''; try { v = String(JSON.parse(t).vscode || ''); } catch (e) {}
    if (!/^\d+(\.\d+){1,2}$/.test(v) || !masNueva(v, ctx.extension?.packageJSON?.version || '99')) return;
    const x = await vscode.window.showInformationMessage(T('Hay una versión nueva de GPaper para VS Code: {0}. Está en GPaper, en Instalar → Typst.', v), T('Abrir GPaper')); if (x) abre('https://gpaper.es/'); }); }).on('error', () => {}).on('timeout', function () { this.destroy(); });
}
const revisarTodo = () => (vscode.workspace.textDocuments || []).forEach(d => revisar(d).catch(() => {}));

/* ---- v40.41: varias bibliografías y apartados, como en el complemento de Word. En Typst (0.15 o posterior) cada lista es
   #referencias(read("refs.bib"), claves: (…), title: […]) del paquete gpapers: con claves, esas obras (citadas o no); sin claves, las citadas
   que no van en otra lista. «Las citas nuevas van a…» añade cada cita nueva a las claves de una lista, y «mover» la cambia de lista. ---- */
const ESTILOS = [['apa', 'APA 7'], ['ieee', 'IEEE'], ['chicago-author-date', 'Chicago autor-fecha'], ['chicago-notes', 'Chicago notas'], ['mla', 'MLA'], ['vancouver', 'Vancouver'], ['iso-690-author-date', 'UNE/ISO 690 autor-fecha'], ['iso-690-numeric', 'UNE/ISO 690 numérico']];
function cierre(t, i) {   // el paréntesis que cierra el que abre en i (saltando cadenas y corchetes de contenido)
  let d = 0;
  for (let j = i; j < t.length; j++) {
    const c = t[j];
    if (c === '"') { j++; while (j < t.length && t[j] !== '"') { if (t[j] === '\\') j++; j++; } continue; }
    if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') { d--; if (!d) return j; }
  }
  return -1;
}
function listas(txt) {   // las listas del documento, en orden: {ini, fin, titulo, claves: [...] | null, cl: [ini, fin] del paréntesis de claves}
  const out = [], t = String(txt);
  for (const m of t.matchAll(/#(?:referencias|gpbib)\(/g)) {
    const a = m.index + m[0].length - 1, b = cierre(t, a); if (b < 0) continue;
    const args = t.slice(a + 1, b), ti = /title:\s*(\[((?:[^\[\]]|\[[^\]]*\])*)\]|none|auto|"([^"]*)")/.exec(args), c = /claves:\s*\(/.exec(args);
    let cl = null, claves = null;
    if (c) { const ci = a + 1 + c.index + c[0].length - 1, cf = cierre(t, ci); if (cf > 0) { cl = [ci, cf]; claves = [...t.slice(ci + 1, cf).matchAll(/"([^"]+)"/g)].map(x => x[1]); } }
    const linea = t.slice(0, m.index).split('\n').length, oculta = /oculta:\s*true/.test(args);
    const h = /#heading\([^)]*\)\[((?:\\.|[^\]\\])*)\]\s*$/.exec(t.slice(Math.max(0, m.index - 200), m.index));   // un apartado: su título justo encima
    const titulo = ti ? (ti[2] ?? ti[3] ?? (ti[1] === 'none' ? '' : 'Referencias')) : 'Referencias';
    out.push({ini: m.index, fin: b + 1, linea, titulo: (titulo || (h ? h[1] : '')).replace(/\\(.)/g, '$1'), claves, cl, oculta});
  }
  return out.filter(l => !l.oculta);
}
const nombreLista = l => (l.titulo ? `«${l.titulo}»` : T('Sin título')) + ' ' + T('(línea {0})', l.linea);
const tupla = ks => '(' + ks.map(k => `"${k}"`).join(', ') + (ks.length === 1 ? ',' : '') + ')';
let ESTADO = null, BARRA = null;
const destinoKey = doc => 'gpapers.destino:' + (doc?.uri?.toString?.() || doc?.fileName || '');
function destino(doc) { const d = ESTADO?.get(destinoKey(doc)); if (!d) return null; return listas(doc.getText()).find(l => l.linea === d.linea && l.titulo === d.titulo) || listas(doc.getText()).find(l => l.titulo && l.titulo === d.titulo) || null; }
function pintarBarra() {
  if (!BARRA) return; const ed = vscode.window.activeTextEditor, doc = ed?.document;
  if (!doc || leng(doc) !== 'typ' || !nuestro(doc) || listas(doc.getText()).filter(l => l.claves).length === 0) { BARRA.hide(); return; }
  const d = destino(doc); BARRA.text = '$(book) ' + T('Citas → {0}', d ? d.titulo || T('sin título') : T('según cada lista')); BARRA.show();
}
async function cambiarClaves(ed, cambios) {   // cambios: [[lista, nuevas claves]]; de atrás adelante para no mover posiciones
  const doc = ed.document, t = doc.getText();
  const L = cambios.filter(([l]) => l).sort((a, b) => b[0].ini - a[0].ini);
  if (!L.length) return;
  await ed.edit(b => { for (const [l, ks] of L) {
    if (l.cl) b.replace(new vscode.Range(doc.positionAt(l.cl[0]), doc.positionAt(l.cl[1] + 1)), tupla(ks));
    else { const a = t.indexOf('(', l.ini); b.insert(doc.positionAt(a + 1), `claves: ${tupla(ks)}, `); }
  } });
}
async function alDestino(key) {   // la cita recién puesta va a la lista elegida (si hay una)
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  const d = destino(ed.document); if (!d || !d.claves || d.claves.includes(key)) return;
  await cambiarClaves(ed, [[d, [...d.claves, key]]]);
}
async function elegirDestino() {
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  const L = listas(ed.document.getText()).filter(l => l.claves);
  if (!L.length) return vscode.window.showInformationMessage(T('Este documento no tiene listas con obras propias. Crea una con «GPaper: nueva bibliografía» o «GPaper: añadir apartado».'));
  const sel = await vscode.window.showQuickPick([{label: T('Según cada lista'), description: T('Las citas nuevas van a la bibliografía general'), l: null}, ...L.map(l => ({label: nombreLista(l), description: l.claves.length === 1 ? T('1 obra') : T('{0} obras', l.claves.length), l}))], {placeHolder: T('Las citas nuevas van a…')});
  if (!sel) return;
  await ESTADO?.update(destinoKey(ed.document), sel.l ? {linea: sel.l.linea, titulo: sel.l.titulo} : undefined); pintarBarra();
  vscode.window.showInformationMessage(sel.l ? T('Las citas nuevas irán a {0} hasta que lo cambies.', nombreLista(sel.l)) : T('Las citas nuevas van según lo que lleve cada lista.'));
}
async function mover() {   // la cita bajo el cursor (o las claves seleccionadas) a otra lista
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  const doc = ed.document, r = doc.getWordRangeAtPosition(ed.selection.active, /@[\w:.-]+|<[\w:.-]+>/);
  const sel = ed.selection && !ed.selection.isEmpty ? doc.getText(ed.selection) : '';
  const keys = r ? [doc.getText(r).replace(/^[@<]|>$/g, '').replace(/[.:]+$/, '')] : [...new Set([...sel.matchAll(/@([\w:.-]*\w)/g)].map(m => m[1]))];
  if (!keys.length) return vscode.window.showInformationMessage(T('Pon el cursor en una cita (@clave) o selecciona varias.'));
  const L = listas(doc.getText()), con = L.filter(l => l.claves);
  if (!L.length) return vscode.window.showInformationMessage(T('Este documento no tiene bibliografías del paquete gpapers. Crea una con «GPaper: nueva bibliografía».'));
  const aqui = con.filter(l => keys.some(k => l.claves.includes(k)));
  const ops = [...con.map(l => ({label: (aqui.includes(l) ? '$(check) ' : '') + nombreLista(l), description: l.claves.length === 1 ? T('1 obra') : T('{0} obras', l.claves.length), l})), {label: T('Ninguna en concreto'), description: T('Sale en la lista general (la que no tiene claves)'), l: null}];
  const s = await vscode.window.showQuickPick(ops, {placeHolder: keys.length === 1 ? T('Mover «{0}» a…', keys[0]) : T('Mover {0} citas a…', keys.length)});
  if (!s) return;
  await cambiarClaves(ed, con.map(l => [l, l === s.l ? [...l.claves, ...keys.filter(k => !l.claves.includes(k))] : l.claves.filter(k => !keys.includes(k))]).filter(([l, ks]) => ks.length !== l.claves.length || l === s.l));
  vscode.window.showInformationMessage(s.l ? T('Movida a {0}.', nombreLista(s.l)) : T('Ahora sale en la lista general.'));
}
function rutaBib(doc) {   // el .bib para read(): refs.bib junto al documento, o el primero de la carpeta, relativo al documento
  const dir = path.dirname(doc.fileName || doc.uri?.fsPath || '.'), uno = [...REFS.values()].map(e => e.origen).filter(o => o && /\.bib$/i.test(o));
  const cerca = uno.find(o => path.dirname(o) === dir && /refs\.bib$/i.test(o)) || uno.find(o => path.dirname(o) === dir) || uno[0];
  return cerca ? path.relative(dir, cerca).split(path.sep).join('/') : 'refs.bib';
}
function conImport(t) { return /#import\s+"@local\/gpapers:[^"]+"\s*:\s*(\*|[^\n]*\breferencias\b)/.test(t) || /#import\s+"[^"]*(lib|plantilla)\.typ"\s*:\s*(\*|[^\n]*\breferencias\b)/.test(t); }
async function insertar(ed, texto) {
  const doc = ed.document, imp = conImport(doc.getText()) ? '' : '#import "@local/gpapers:0.1.0": referencias\n';
  await ed.edit(b => { if (imp) b.insert(doc.positionAt(0), imp); b.replace(ed.selection, texto); });
}
async function nuevaBib() {
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs(); const doc = ed.document, L = listas(doc.getText());
  const t = await vscode.window.showQuickPick([{label: 'Referencias'}, {label: 'Bibliografía'}, {label: T('Sin título'), description: T('Ya tienes tu título encima: la lista va debajo, sin otro'), v: ''}, {label: T('Otro título…'), otro: true}], {placeHolder: T('Título de la bibliografía')});
  if (!t) return;
  let titulo = t.v ?? t.label; if (t.otro) { titulo = await vscode.window.showInputBox({prompt: T('Título de la bibliografía'), placeHolder: T('Fuentes primarias, Legislación…')}); if (!titulo) return; }
  const general = !L.some(l => !l.claves);
  const q = await vscode.window.showQuickPick([
    ...(general ? [{label: T('Las citadas que no van en otra lista'), description: T('La bibliografía general'), v: 'resto'}] : []),
    {label: T('Solo las que le asignes'), description: T('Empieza vacía: elige obras ahora, o haz que las citas nuevas vayan a ella'), v: 'man'},
    {label: T('Elegir obras ahora…'), v: 'elegir'}], {placeHolder: T('Qué obras lleva')});
  if (!q) return;
  let ks = [];
  if (q.v === 'elegir') { const s = await vscode.window.showQuickPick([...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e})), {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: T('Marca las obras de esta lista (citadas o no)')}); if (!s) return; ks = s.map(x => x.e.key); }
  const st = L.length ? null : await vscode.window.showQuickPick(ESTILOS.map(([v, label]) => ({label: T(label), description: v, v})), {placeHolder: T('Estilo (el de tu documento en GPaper)')});
  if (!L.length && !st) return;
  const tt = titulo ? `[${titulo.replace(/[\[\]\\#]/g, '\\$&')}]` : 'none';
  const txt = `#referencias(read("${rutaBib(doc)}")${q.v === 'resto' ? '' : `, claves: ${tupla(ks)}`}, title: ${tt})`;
  await insertar(ed, (st ? `#set bibliography(style: "${st.v}")\n` : '') + txt + '\n');
  if (q.v === 'man') vscode.window.showInformationMessage(T('Lista creada. Para llenarla: «GPaper: las citas nuevas van a…», o pon el cursor en una cita y «GPaper: mover la cita a otra lista».'));
  pintarBarra();
}
async function apartado() {
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs();
  const nombre = await vscode.window.showInputBox({prompt: T('Título del apartado'), placeHolder: T('Fuentes primarias, Doctrina, Legislación…')}); if (!nombre) return;
  const s = await vscode.window.showQuickPick([...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e})), {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: T('Obras del apartado (puedes dejarlo vacío y llenarlo después)')});
  if (s === undefined) return;
  const ks = s.map(x => x.e.key), esc = nombre.replace(/[\[\]\\#]/g, '\\$&');
  await insertar(ed, `#heading(level: 2, numbering: none, outlined: false)[${esc}]\n#referencias(read("${rutaBib(ed.document)}"), claves: ${tupla(ks)}, title: none)\n`);
  pintarBarra();
}

function activate(ctx) {
  const sel = [{language: 'typst'}, {pattern: '**/*.typ'}], tex = [{language: 'latex'}, {pattern: '**/*.tex'}], md = [{language: 'markdown'}, {language: 'quarto'}, {pattern: '**/*.{md,qmd,Rmd}'}];
  ctx.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(tex, completar, '{', ','), vscode.languages.registerCompletionItemProvider(md, completar, '@'),
    vscode.languages.registerCompletionItemProvider(sel, completar, '@'),
    vscode.languages.registerHoverProvider([...sel, ...tex, ...md], hover),
    vscode.commands.registerCommand('gpapers.subrayado', subrayado),
    vscode.commands.registerCommand('gpapers.editarCita', editarCita),
    vscode.commands.registerCommand('gpapers.abrirPdf', abrirPdf),
    vscode.commands.registerCommand('gpapers.abrirPaper', abrirPaper),
    vscode.commands.registerCommand('gpapers.revisarDoc', revisarDoc),
    vscode.commands.registerCommand('gpapers.citar', () => citar()),
    vscode.commands.registerCommand('gpapers.citarSegunda', citarSegunda),
    vscode.commands.registerCommand('gpapers.nuevo', nuevo),
    vscode.commands.registerCommand('gpapers.bibliografia', nuevaBib),
    vscode.commands.registerCommand('gpapers.apartado', apartado),
    vscode.commands.registerCommand('gpapers.destino', elegirDestino),
    vscode.commands.registerCommand('gpapers.mover', mover),
    vscode.commands.registerCommand('gpapers.alDestino', k => alDestino(k)),
    vscode.commands.registerCommand('gpapers.recargar', async () => { CARGA = null; const M = await refs(); vscode.window.showInformationMessage('GPaper: ' + T('{0} referencias.', M.size)); }));
  DIAG = vscode.languages.createDiagnosticCollection('gpapers'); ctx.subscriptions.push(DIAG); DIAGR = vscode.languages.createDiagnosticCollection('gpapers-revision'); ctx.subscriptions.push(DIAGR); versionNueva(ctx);
  ESTADO = ctx.workspaceState || null;
  if (vscode.window.createStatusBarItem) { BARRA = vscode.window.createStatusBarItem(vscode.StatusBarAlignment?.Right, 100); BARRA.command = 'gpapers.destino'; BARRA.tooltip = 'GPaper: ' + T('a qué lista van las citas nuevas'); ctx.subscriptions.push(BARRA);
    if (vscode.window.onDidChangeActiveTextEditor) ctx.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(pintarBarra)); }
  let espera = null;
  ctx.subscriptions.push(vscode.workspace.onDidOpenTextDocument(d => revisar(d).catch(() => {})),
    vscode.workspace.onDidChangeTextDocument(e => { clearTimeout(espera); espera = setTimeout(() => { revisar(e.document).catch(() => {}); pintarBarra(); }, 400); }),
    vscode.workspace.onDidCloseTextDocument(d => { DIAG.delete(d.uri); DIAGR.delete(d.uri); REVISADOS.delete(String(d.uri)); }));
  const w = vscode.workspace.createFileSystemWatcher('**/{*.bib,gpapers-lecturas.json}'), re = () => { CARGA = null; refs().then(revisarTodo); };
  w.onDidChange(re); w.onDidCreate(re); w.onDidDelete(re); ctx.subscriptions.push(w, vscode.workspace.onDidChangeConfiguration(e => e.affectsConfiguration('gpapers') && re()));
  refs().then(revisarTodo); pintarBarra();
}
function deactivate() {}
module.exports = {activate, deactivate, _prueba: {listas, tupla, rutaBib, destino, faltan, revisar, etq, ref, textoCita, textoSegunda, mainTyp, limpiar, citaEn, limpio, citadas, repasa, urlPdf, urlPaper, masNueva, lect: () => LECT, completar, hover, refs: () => REFS, cargar}};

'use strict';
/* GPaper para Typst (v40.26; v40.41: varias bibliografías y apartados como en Word, «las citas nuevas van a…» y mover citas de lista): citas desde los .bib que escribe GPaper (refs.bib de cada documento, gpapers-biblioteca.bib con toda la
   biblioteca, o los que pongas en Ajustes → GPaper). Sin dependencias ni compilación: se instala tal cual (.vsix). */
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');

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
    out.push({key: m[2], type: ty, ...f, txt: [f.author, f.editor].filter(Boolean).join(' ').replace(/\u0001/g, ' ')});
  }
  return out;
}
const TEX = {'\\&': '&', '\\%': '%', '\\$': '$', '\\#': '#', '\\_': '_', '\\textasciitilde{}': '~', '\\textasciicircum{}': '^', '\\textbackslash{}': '\\'};
function limpiar(v) { return String(v).replace(/\\textasciitilde\{\}|\\textasciicircum\{\}|\\textbackslash\{\}|\\[&%$#_]/g, x => TEX[x]).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim(); }
function apellidos(a) {
  const L = String(a || '').split(/\s+and\s+/).map(x => x.trim()).filter(Boolean).map(x => x.includes(',') ? x.split(',')[0].trim() : x.split(' ').pop());
  return (L.length > 2 ? L[0] + ' et al.' : L.join(' y ')).replace(/\u0001/g, ' ');
}
const etq = e => `${apellidos(e.author || e.editor) || e.organization || e.institution || 'Sin autor'} (${e.year || 's. f.'})`;
const ref = e => `${apellidos(e.author || e.editor) || e.organization || e.institution || 'Sin autor'} (${e.year || 's. f.'}). ${e.title || ''}.${e.journal || e.booktitle || e.publisher ? ' ' + (e.journal || e.booktitle || e.publisher) + '.' : ''}${e.doi ? ' https://doi.org/' + e.doi : ''}`;

/* ---- Las referencias: los .bib de la carpeta abierta y los de Ajustes ---- */
let REFS = new Map(), CARGA = null;
async function cargar() {
  const M = new Map(), leer = (txt, origen) => { for (const e of bibParse(txt)) if (!M.has(e.key)) M.set(e.key, {...e, origen}); };
  const files = await vscode.workspace.findFiles('**/*.bib', '**/node_modules/**', 200);
  files.sort((a, b) => (/refs\.bib$/i.test(b.fsPath) ? 1 : 0) - (/refs\.bib$/i.test(a.fsPath) ? 1 : 0));
  for (const u of files) try { leer(Buffer.from(await vscode.workspace.fs.readFile(u)).toString('utf8'), u.fsPath); } catch (e) {}
  for (const p of vscode.workspace.getConfiguration('gpapers').get('archivosBib') || []) try { leer(fs.readFileSync(p, 'utf8'), p); } catch (e) {}
  REFS = M; return M;
}
const refs = () => CARGA || (CARGA = cargar().finally(() => setTimeout(() => { CARGA = null; }, 0)));

/* ---- Sugerencias al escribir @ ---- */
const completar = {
  async provideCompletionItems(doc, pos) {
    const antes = doc.lineAt(pos.line).text.slice(0, pos.character), cl = /claves:\s*\([^)]*"([\w:.-]*)$/.exec(antes), m = cl ? [, '', cl[1]] : /(^|[^\w@])@([\w:.-]*)$/.exec(antes);   // v40.41: también dentro de claves: ("…")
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
    const r = doc.getWordRangeAtPosition(pos, /@[\w:.-]+|<[\w:.-]+>/); if (!r) return;
    await refs(); const k = doc.getText(r).replace(/^[@<]|>$/g, ''), e = REFS.get(k) || REFS.get(k.replace(/[.:]+$/, ''));
    return e ? new vscode.Hover(new vscode.MarkdownString(`**GPaper** · ${ref(e)}`), r) : undefined;
  }
};

/* ---- GPaper: citar (buscador) ---- */
async function citar(segunda) {   // segunda: {w, y}, el autor al que cita la obra (cita de segunda mano, v0.3.0)
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs(); if (!REFS.size) return vscode.window.showWarningMessage('No hay referencias: pon el refs.bib de GPaper en la carpeta, o añade tu .bib en Ajustes → GPaper.');
  const items = [...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e}));
  const dos = !!(segunda && segunda.w), r = await vscode.window.showQuickPick(items, {canPickMany: !dos, matchOnDescription: true, matchOnDetail: true, placeHolder: dos ? `¿Dónde has leído lo que dice ${segunda.w}?` : 'Busca por autor, año, título o clave (puedes marcar varias)'});
  const sel = r && !Array.isArray(r) ? [r] : r; if (!sel || !sel.length) return;
  let pag = '';
  if (sel.length === 1 && vscode.workspace.getConfiguration('gpapers').get('pagina') !== false) {
    pag = await vscode.window.showInputBox({prompt: 'Página (opcional): 45, 45-47, cap. 3…', placeHolder: 'Enter sin nada: sin página'});
    if (pag === undefined) return;
  }
  const t = (dos ? textoSegunda(segunda) : '') + textoCita(sel.map(x => x.e.key), pag); await ed.edit(b => ed.selections.forEach(s => b.replace(s, t)));
  for (const x of sel) await alDestino(x.e.key);
}
/* v0.3.0: cita de segunda mano: lo dice Smith (2010), pero lo has leído en García (2021) → Smith (2010), citado en @garcia2021[p. 45]
   Es lo mismo que copia GPaper con el formato Typst; en la bibliografía solo va lo leído. */
async function citarSegunda() {
  if (!vscode.window.activeTextEditor) return;
  const w = await vscode.window.showInputBox({prompt: 'Autor citado en el texto (el que lo dice)', placeHolder: 'Smith y Jones'}); if (!w || !w.trim()) return;
  const y = await vscode.window.showInputBox({prompt: 'Año de ese autor', placeHolder: '2010 (Enter sin nada: s. f.)'}); if (y === undefined) return;
  return citar({w: w.trim(), y: y.trim()});
}
const escTyp = t => String(t).replace(/[\\#*_`$<>@\[\]~]/g, '\\$&');
function textoSegunda(s) { const c = vscode.workspace.getConfiguration('gpapers').get('citadoEn'), en = typeof c === 'string' && c.trim() || 'citado en'; return `${escTyp(s.w)} (${escTyp(s.y || (/cited|quoted/.test(en) ? 'n.d.' : 's. f.'))}), ${escTyp(en)} `; }
function textoCita(keys, pag) {
  pag = String(pag || '').trim();
  const loc = !pag ? '' : /^\d+$/.test(pag) ? `p. ${pag}` : /^\d+\s*[-–]\s*\d+$/.test(pag) ? `pp. ${pag.replace(/\s*[-–]\s*/, '–')}` : pag;
  return keys.map((k, i) => '@' + k + (i === keys.length - 1 && loc ? `[${loc.replace(/[\[\]\\]/g, '\\$&')}]` : '')).join(' ');
}

/* ---- GPaper: nuevo main.typ desde un documento de Word (paquete gpapers, en vivo) ---- */
function mainTyp(docx, plantilla) {
  return `// Tu documento de Word maquetado con Typst. Guarda en Word y la vista previa se rehace.
// refs.bib lo escribe GPaper (Configuración → Notas y citas → Typst): las citas salen con el estilo del documento.
#import "@local/gpapers:0.1.0": *
#let doc = read("${docx.replace(/"/g, '\\"')}", encoding: none)
#show: ${plantilla}.with(
  ..metadatos(doc),
${plantilla === 'tesis' ? '  // universidad: [Universidad de …], facultad: [Facultad de …], director: [Dra. …], lugar: [Madrid],\n  // indice: false,   // si tu Word ya tiene índice\n' : '  // afiliacion: [Universidad de …], resumen: […], palabras-clave: (…),\n'})
#docx(doc, bib: read("refs.bib"))   // sin refs.bib: #docx(doc). Las bibliografías y apartados de Word salen igual (Typst 0.15 o posterior).
`;
}
async function nuevo() {
  const docs = await vscode.workspace.findFiles('**/*.docx', '**/~$*', 50);
  if (!docs.length) return vscode.window.showWarningMessage('No hay ningún .docx en la carpeta abierta. Abre la carpeta donde guardas tu documento de Word.');
  const d = docs.length === 1 ? docs[0] : (await vscode.window.showQuickPick(docs.map(u => ({label: vscode.workspace.asRelativePath(u), u})), {placeHolder: 'Elige el documento de Word'}))?.u;
  if (!d) return;
  const pl = await vscode.window.showQuickPick([{label: 'tesis', description: 'Portada, índice, capítulos'}, {label: 'articulo', description: 'Título, resumen, palabras clave'}], {placeHolder: 'Plantilla'});
  if (!pl) return;
  const dir = vscode.Uri.joinPath(d, '..'), name = d.path.split('/').pop(), dest = vscode.Uri.joinPath(dir, 'main.typ');
  try { await vscode.workspace.fs.stat(dest); const ok = await vscode.window.showWarningMessage('Ya hay un main.typ en esa carpeta. ¿Sustituirlo?', {modal: true}, 'Sustituir'); if (ok !== 'Sustituir') return; } catch (e) {}
  await vscode.workspace.fs.writeFile(dest, Buffer.from(mainTyp(name, pl.label), 'utf8'));
  await vscode.window.showTextDocument(dest);
  try { await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, 'refs.bib')); } catch (e) { vscode.window.showInformationMessage('Falta refs.bib: en Word pulsa «🔗 En vivo con Typst» y en GPaper elige esta carpeta en Configuración → Notas y citas → Typst.'); }
}

/* ---- v40.26: avisos de citas cuya clave no está en ningún .bib (ni es una etiqueta <…> del propio documento) ---- */
let DIAG = null;
function faltan(txt) {
  const out = [], lineas = String(txt).split('\n'), propias = new Set();
  for (const m of String(txt).matchAll(/(?<!cite\()<([\w:.-]+)>/g)) propias.add(m[1]);
  lineas.forEach((l, i) => {
    if (/^\s*\/\//.test(l)) return;
    for (const m of l.matchAll(/(^|[^\w@\\])@([\w:.-]*\w)|cite\(<([\w:.-]+)>/g)) {
      const k = m[2] || m[3], ini = m.index + (m[2] ? m[1].length + 1 : 6);
      if (!REFS.has(k) && !propias.has(k)) out.push({k, linea: i, ini, fin: ini + k.length});
    }
    const c = /claves:\s*\(([^)]*)\)?/.exec(l);   // v40.41: las claves de una lista
    if (c) for (const m of c[1].matchAll(/"([^"]+)"/g)) if (!REFS.has(m[1])) { const ini = c.index + c[0].indexOf(c[1]) + m.index + 1; out.push({k: m[1], linea: i, ini, fin: ini + m[1].length}); }
  });
  return out;
}
async function revisar(doc) {
  if (!DIAG || !doc || !(doc.languageId === 'typst' || /\.typ$/i.test(doc.fileName || ''))) return;
  await refs();
  if (!REFS.size) return DIAG.set(doc.uri, []);
  DIAG.set(doc.uri, faltan(doc.getText()).map(f => {
    const d = new vscode.Diagnostic(new vscode.Range(f.linea, f.ini, f.linea, f.fin), `GPaper: «${f.k}» no está en tus .bib. Cítalo desde GPaper o revisa la clave.`, vscode.DiagnosticSeverity.Warning);
    d.source = 'GPaper'; return d; }));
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
const nombreLista = l => (l.titulo ? `«${l.titulo}»` : 'Sin título') + ` (línea ${l.linea})`;
const tupla = ks => '(' + ks.map(k => `"${k}"`).join(', ') + (ks.length === 1 ? ',' : '') + ')';
let ESTADO = null, BARRA = null;
const destinoKey = doc => 'gpapers.destino:' + (doc?.uri?.toString?.() || doc?.fileName || '');
function destino(doc) { const d = ESTADO?.get(destinoKey(doc)); if (!d) return null; return listas(doc.getText()).find(l => l.linea === d.linea && l.titulo === d.titulo) || listas(doc.getText()).find(l => l.titulo && l.titulo === d.titulo) || null; }
function pintarBarra() {
  if (!BARRA) return; const ed = vscode.window.activeTextEditor, doc = ed?.document;
  if (!doc || !(doc.languageId === 'typst' || /\.typ$/i.test(doc.fileName || '')) || listas(doc.getText()).filter(l => l.claves).length === 0) { BARRA.hide(); return; }
  const d = destino(doc); BARRA.text = d ? `$(book) Citas → ${d.titulo || 'sin título'}` : '$(book) Citas → según cada lista'; BARRA.show();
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
  if (!L.length) return vscode.window.showInformationMessage('Este documento no tiene listas con obras propias. Crea una con «GPaper: nueva bibliografía» o «GPaper: añadir apartado».');
  const sel = await vscode.window.showQuickPick([{label: 'Según cada lista', description: 'Las citas nuevas van a la bibliografía general', l: null}, ...L.map(l => ({label: nombreLista(l), description: `${l.claves.length} obras`, l}))], {placeHolder: 'Las citas nuevas van a…'});
  if (!sel) return;
  await ESTADO?.update(destinoKey(ed.document), sel.l ? {linea: sel.l.linea, titulo: sel.l.titulo} : undefined); pintarBarra();
  vscode.window.showInformationMessage(sel.l ? `Las citas nuevas irán a ${nombreLista(sel.l)} hasta que lo cambies.` : 'Las citas nuevas van según lo que lleve cada lista.');
}
async function mover() {   // la cita bajo el cursor (o las claves seleccionadas) a otra lista
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  const doc = ed.document, r = doc.getWordRangeAtPosition(ed.selection.active, /@[\w:.-]+|<[\w:.-]+>/);
  const sel = ed.selection && !ed.selection.isEmpty ? doc.getText(ed.selection) : '';
  const keys = r ? [doc.getText(r).replace(/^[@<]|>$/g, '').replace(/[.:]+$/, '')] : [...new Set([...sel.matchAll(/@([\w:.-]*\w)/g)].map(m => m[1]))];
  if (!keys.length) return vscode.window.showInformationMessage('Pon el cursor en una cita (@clave) o selecciona varias.');
  const L = listas(doc.getText()), con = L.filter(l => l.claves);
  if (!L.length) return vscode.window.showInformationMessage('Este documento no tiene bibliografías del paquete gpapers. Crea una con «GPaper: nueva bibliografía».');
  const aqui = con.filter(l => keys.some(k => l.claves.includes(k)));
  const ops = [...con.map(l => ({label: (aqui.includes(l) ? '$(check) ' : '') + nombreLista(l), description: `${l.claves.length} obras`, l})), {label: 'Ninguna en concreto', description: 'Sale en la lista general (la que no tiene claves)', l: null}];
  const s = await vscode.window.showQuickPick(ops, {placeHolder: `Mover ${keys.length === 1 ? '«' + keys[0] + '»' : keys.length + ' citas'} a…`});
  if (!s) return;
  await cambiarClaves(ed, con.map(l => [l, l === s.l ? [...l.claves, ...keys.filter(k => !l.claves.includes(k))] : l.claves.filter(k => !keys.includes(k))]).filter(([l, ks]) => ks.length !== l.claves.length || l === s.l));
  vscode.window.showInformationMessage(s.l ? `Movida a ${nombreLista(s.l)}.` : 'Ahora sale en la lista general.');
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
  const t = await vscode.window.showQuickPick([{label: 'Referencias'}, {label: 'Bibliografía'}, {label: 'Sin título', description: 'Ya tienes tu título encima: la lista va debajo, sin otro', v: ''}, {label: 'Otro título…', otro: true}], {placeHolder: 'Título de la bibliografía'});
  if (!t) return;
  let titulo = t.v ?? t.label; if (t.otro) { titulo = await vscode.window.showInputBox({prompt: 'Título de la bibliografía', placeHolder: 'Fuentes primarias, Legislación…'}); if (!titulo) return; }
  const general = !L.some(l => !l.claves);
  const q = await vscode.window.showQuickPick([
    ...(general ? [{label: 'Las citadas que no van en otra lista', description: 'La bibliografía general', v: 'resto'}] : []),
    {label: 'Solo las que le asignes', description: 'Empieza vacía: elige obras ahora, o haz que las citas nuevas vayan a ella', v: 'man'},
    {label: 'Elegir obras ahora…', v: 'elegir'}], {placeHolder: 'Qué obras lleva'});
  if (!q) return;
  let ks = [];
  if (q.v === 'elegir') { const s = await vscode.window.showQuickPick([...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e})), {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: 'Marca las obras de esta lista (citadas o no)'}); if (!s) return; ks = s.map(x => x.e.key); }
  const st = L.length ? null : await vscode.window.showQuickPick(ESTILOS.map(([v, label]) => ({label, description: v, v})), {placeHolder: 'Estilo (el de tu documento en GPaper)'});
  if (!L.length && !st) return;
  const tt = titulo ? `[${titulo.replace(/[\[\]\\#]/g, '\\$&')}]` : 'none';
  const txt = `#referencias(read("${rutaBib(doc)}")${q.v === 'resto' ? '' : `, claves: ${tupla(ks)}`}, title: ${tt})`;
  await insertar(ed, (st ? `#set bibliography(style: "${st.v}")\n` : '') + txt + '\n');
  if (q.v === 'man') vscode.window.showInformationMessage('Lista creada. Para llenarla: «GPaper: las citas nuevas van a…», o pon el cursor en una cita y «GPaper: mover la cita a otra lista».');
  pintarBarra();
}
async function apartado() {
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs();
  const nombre = await vscode.window.showInputBox({prompt: 'Título del apartado', placeHolder: 'Fuentes primarias, Doctrina, Legislación…'}); if (!nombre) return;
  const s = await vscode.window.showQuickPick([...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e})), {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: 'Obras del apartado (puedes dejarlo vacío y llenarlo después)'});
  if (s === undefined) return;
  const ks = s.map(x => x.e.key), esc = nombre.replace(/[\[\]\\#]/g, '\\$&');
  await insertar(ed, `#heading(level: 2, numbering: none, outlined: false)[${esc}]\n#referencias(read("${rutaBib(ed.document)}"), claves: ${tupla(ks)}, title: none)\n`);
  pintarBarra();
}

function activate(ctx) {
  const sel = [{language: 'typst'}, {pattern: '**/*.typ'}];
  ctx.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(sel, completar, '@'),
    vscode.languages.registerHoverProvider(sel, hover),
    vscode.commands.registerCommand('gpapers.citar', () => citar()),
    vscode.commands.registerCommand('gpapers.citarSegunda', citarSegunda),
    vscode.commands.registerCommand('gpapers.nuevo', nuevo),
    vscode.commands.registerCommand('gpapers.bibliografia', nuevaBib),
    vscode.commands.registerCommand('gpapers.apartado', apartado),
    vscode.commands.registerCommand('gpapers.destino', elegirDestino),
    vscode.commands.registerCommand('gpapers.mover', mover),
    vscode.commands.registerCommand('gpapers.alDestino', k => alDestino(k)),
    vscode.commands.registerCommand('gpapers.recargar', async () => { CARGA = null; const M = await refs(); vscode.window.showInformationMessage(`GPaper: ${M.size} referencias.`); }));
  DIAG = vscode.languages.createDiagnosticCollection('gpapers'); ctx.subscriptions.push(DIAG);
  ESTADO = ctx.workspaceState || null;
  if (vscode.window.createStatusBarItem) { BARRA = vscode.window.createStatusBarItem(vscode.StatusBarAlignment?.Right, 100); BARRA.command = 'gpapers.destino'; BARRA.tooltip = 'GPaper: a qué lista van las citas nuevas'; ctx.subscriptions.push(BARRA);
    if (vscode.window.onDidChangeActiveTextEditor) ctx.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(pintarBarra)); }
  let espera = null;
  ctx.subscriptions.push(vscode.workspace.onDidOpenTextDocument(d => revisar(d).catch(() => {})),
    vscode.workspace.onDidChangeTextDocument(e => { clearTimeout(espera); espera = setTimeout(() => { revisar(e.document).catch(() => {}); pintarBarra(); }, 400); }),
    vscode.workspace.onDidCloseTextDocument(d => DIAG.delete(d.uri)));
  const w = vscode.workspace.createFileSystemWatcher('**/*.bib'), re = () => { CARGA = null; refs().then(revisarTodo); };
  w.onDidChange(re); w.onDidCreate(re); w.onDidDelete(re); ctx.subscriptions.push(w, vscode.workspace.onDidChangeConfiguration(e => e.affectsConfiguration('gpapers') && re()));
  refs().then(revisarTodo); pintarBarra();
}
function deactivate() {}
module.exports = {activate, deactivate, _prueba: {listas, tupla, rutaBib, destino, faltan, revisar, etq, ref, textoCita, textoSegunda, mainTyp, completar, hover, refs: () => REFS, cargar}};

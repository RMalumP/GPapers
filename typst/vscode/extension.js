'use strict';
/* GPapers para Typst (v40.26): citas desde los .bib que escribe GPapers (refs.bib de cada documento, gpapers-biblioteca.bib con toda la
   biblioteca, o los que pongas en Ajustes → GPapers). Sin dependencias ni compilación: se instala tal cual (.vsix). */
const vscode = require('vscode');
const fs = require('fs');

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
    const antes = doc.lineAt(pos.line).text.slice(0, pos.character), m = /(^|[^\w@])@([\w:.-]*)$/.exec(antes);
    if (!m) return;
    await refs(); const q = m[2].toLowerCase(), rango = new vscode.Range(pos.line, pos.character - m[2].length, pos.line, pos.character);
    return [...REFS.values()].filter(e => !q || (e.key + ' ' + e.txt + ' ' + (e.title || '') + ' ' + (e.year || '')).toLowerCase().includes(q)).slice(0, 200).map((e, i) => {
      const it = new vscode.CompletionItem({label: e.key, description: etq(e)}, vscode.CompletionItemKind.Reference);
      it.detail = etq(e); it.documentation = new vscode.MarkdownString(ref(e)); it.range = rango; it.insertText = e.key;
      it.filterText = `${e.key} ${e.txt} ${e.title || ''} ${e.year || ''}`; it.sortText = String(i).padStart(4, '0');
      return it; });
  }
};
const hover = {
  async provideHover(doc, pos) {
    const r = doc.getWordRangeAtPosition(pos, /@[\w:.-]+|<[\w:.-]+>/); if (!r) return;
    await refs(); const k = doc.getText(r).replace(/^[@<]|>$/g, ''), e = REFS.get(k) || REFS.get(k.replace(/[.:]+$/, ''));
    return e ? new vscode.Hover(new vscode.MarkdownString(`**GPapers** · ${ref(e)}`), r) : undefined;
  }
};

/* ---- GPapers: citar (buscador) ---- */
async function citar() {
  const ed = vscode.window.activeTextEditor; if (!ed) return;
  await refs(); if (!REFS.size) return vscode.window.showWarningMessage('No hay referencias: pon el refs.bib de GPapers en la carpeta, o añade tu .bib en Ajustes → GPapers.');
  const items = [...REFS.values()].map(e => ({label: etq(e), description: e.key, detail: e.title || '', e}));
  const sel = await vscode.window.showQuickPick(items, {canPickMany: true, matchOnDescription: true, matchOnDetail: true, placeHolder: 'Busca por autor, año, título o clave (puedes marcar varias)'});
  if (!sel || !sel.length) return;
  let pag = '';
  if (sel.length === 1 && vscode.workspace.getConfiguration('gpapers').get('pagina') !== false) {
    pag = await vscode.window.showInputBox({prompt: 'Página (opcional): 45, 45-47, cap. 3…', placeHolder: 'Enter sin nada: sin página'});
    if (pag === undefined) return;
  }
  const t = textoCita(sel.map(x => x.e.key), pag); await ed.edit(b => ed.selections.forEach(s => b.replace(s, t)));
}
function textoCita(keys, pag) {
  pag = String(pag || '').trim();
  const loc = !pag ? '' : /^\d+$/.test(pag) ? `p. ${pag}` : /^\d+\s*[-–]\s*\d+$/.test(pag) ? `pp. ${pag.replace(/\s*[-–]\s*/, '–')}` : pag;
  return keys.map((k, i) => '@' + k + (i === keys.length - 1 && loc ? `[${loc.replace(/[\[\]\\]/g, '\\$&')}]` : '')).join(' ');
}

/* ---- GPapers: nuevo main.typ desde un documento de Word (paquete gpapers, en vivo) ---- */
function mainTyp(docx, plantilla) {
  return `// Tu documento de Word maquetado con Typst. Guarda en Word y la vista previa se rehace.
// refs.bib lo escribe GPapers (Configuración → Notas y citas → Typst): las citas salen con el estilo del documento.
#import "@local/gpapers:0.1.0": *
#let doc = read("${docx.replace(/"/g, '\\"')}", encoding: none)
#show: ${plantilla}.with(
  ..metadatos(doc),
${plantilla === 'tesis' ? '  // universidad: [Universidad de …], facultad: [Facultad de …], director: [Dra. …], lugar: [Madrid],\n  // indice: false,   // si tu Word ya tiene índice\n' : '  // afiliacion: [Universidad de …], resumen: […], palabras-clave: (…),\n'})
#docx(doc, bib: read("refs.bib"))   // sin refs.bib: #docx(doc)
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
  try { await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, 'refs.bib')); } catch (e) { vscode.window.showInformationMessage('Falta refs.bib: en Word pulsa «🔗 En vivo con Typst» y en GPapers elige esta carpeta en Configuración → Notas y citas → Typst.'); }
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
  });
  return out;
}
async function revisar(doc) {
  if (!DIAG || !doc || !(doc.languageId === 'typst' || /\.typ$/i.test(doc.fileName || ''))) return;
  await refs();
  if (!REFS.size) return DIAG.set(doc.uri, []);
  DIAG.set(doc.uri, faltan(doc.getText()).map(f => {
    const d = new vscode.Diagnostic(new vscode.Range(f.linea, f.ini, f.linea, f.fin), `GPapers: «${f.k}» no está en tus .bib. Cítalo desde GPapers o revisa la clave.`, vscode.DiagnosticSeverity.Warning);
    d.source = 'GPapers'; return d; }));
}
const revisarTodo = () => (vscode.workspace.textDocuments || []).forEach(d => revisar(d).catch(() => {}));

function activate(ctx) {
  const sel = [{language: 'typst'}, {pattern: '**/*.typ'}];
  ctx.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(sel, completar, '@'),
    vscode.languages.registerHoverProvider(sel, hover),
    vscode.commands.registerCommand('gpapers.citar', citar),
    vscode.commands.registerCommand('gpapers.nuevo', nuevo),
    vscode.commands.registerCommand('gpapers.recargar', async () => { CARGA = null; const M = await refs(); vscode.window.showInformationMessage(`GPapers: ${M.size} referencias.`); }));
  DIAG = vscode.languages.createDiagnosticCollection('gpapers'); ctx.subscriptions.push(DIAG);
  let espera = null;
  ctx.subscriptions.push(vscode.workspace.onDidOpenTextDocument(d => revisar(d).catch(() => {})),
    vscode.workspace.onDidChangeTextDocument(e => { clearTimeout(espera); espera = setTimeout(() => revisar(e.document).catch(() => {}), 400); }),
    vscode.workspace.onDidCloseTextDocument(d => DIAG.delete(d.uri)));
  const w = vscode.workspace.createFileSystemWatcher('**/*.bib'), re = () => { CARGA = null; refs().then(revisarTodo); };
  w.onDidChange(re); w.onDidCreate(re); w.onDidDelete(re); ctx.subscriptions.push(w, vscode.workspace.onDidChangeConfiguration(e => e.affectsConfiguration('gpapers') && re()));
  refs().then(revisarTodo);
}
function deactivate() {}
module.exports = {activate, deactivate, _prueba: {faltan, revisar, etq, ref, textoCita, mainTyp, completar, hover, refs: () => REFS, cargar}};

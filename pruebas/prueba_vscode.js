// v40.25 (v40.26: avisos de claves que faltan): la extensión de VS Code (typst/vscode/extension.js) con un VS Code falso: .bib, sugerencias al escribir @, ratón, buscador y nuevo main.typ.
// Uso: node pruebas/prueba_vscode.js .
const path = require('path'), fs = require('fs'), os = require('os'), Module = require('module');
const root = path.resolve(process.argv[2] || '.');
let n = 0, fail = 0;
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log('FALLA', name, '\n  got :', JSON.stringify(got), '\n  want:', JSON.stringify(want)); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gpv-'));
fs.writeFileSync(path.join(tmp, 'refs.bib'), `@article{garcia2021memoria,
  author = {García, Ana and López, Luis},
  title = {{Memoria de trabajo \\& aprendizaje}},
  journal = {Revista de Psicología},
  year = {2021},
  doi = {10.1/x}
}
@book{wolf2018lectura, author = {Wolf, Maryanne}, title = {Lectura profunda}, publisher = {Deusto}, year = 2018}
@misc{oms2020, author = {{Organización Mundial de la Salud}}, title = "Informe", year = {2020}}
`);
fs.writeFileSync(path.join(tmp, 'Tesis.docx'), 'x');
const REG = {cmd: {}, comp: null, hover: null, diag: {}}, OUT = {edits: [], files: {}, info: []}, Q = {pick: [], input: []};
class Range { constructor(a, b, c, d) { Object.assign(this, {a, b, c, d}); } }
const Uri = {file: p => ({fsPath: p, path: p}), joinPath: (u, ...x) => { const p = path.join(u.fsPath, ...x); return {fsPath: p, path: p}; }};
const vscode = {
  Range, Uri, CompletionItemKind: {Reference: 17}, MarkdownString: class { constructor(v) { this.value = v; } }, Hover: class { constructor(c, r) { this.c = c; this.r = r; } },
  CompletionItem: class { constructor(l, k) { this.label = l; this.kind = k; } },
  Diagnostic: class { constructor(r, m, s) { Object.assign(this, {range: r, message: m, severity: s}); } }, DiagnosticSeverity: {Warning: 1},
  workspace: {
    findFiles: async glob => { const ext = glob.split('.').pop(); return fs.readdirSync(tmp).filter(f => f.endsWith('.' + ext)).map(f => Uri.file(path.join(tmp, f))); },
    fs: {readFile: async u => fs.readFileSync(u.fsPath), writeFile: async (u, b) => { fs.writeFileSync(u.fsPath, b); OUT.files[path.basename(u.fsPath)] = String(b); }, stat: async u => fs.statSync(u.fsPath)},
    getConfiguration: () => ({get: k => k === 'archivosBib' ? [] : true}), asRelativePath: u => path.basename(u.fsPath),
    createFileSystemWatcher: () => ({onDidChange() {}, onDidCreate() {}, onDidDelete() {}, dispose() {}}), onDidChangeConfiguration: () => ({dispose() {}}),
    textDocuments: [], onDidOpenTextDocument: () => ({}), onDidChangeTextDocument: () => ({}), onDidCloseTextDocument: () => ({})},
  languages: {createDiagnosticCollection: () => ({set: (u, d) => { REG.diag[u] = d; }, delete() {}, dispose() {}}), registerCompletionItemProvider: (s, p) => (REG.comp = p, {}), registerHoverProvider: (s, p) => (REG.hover = p, {})},
  commands: {registerCommand: (k, f) => (REG.cmd[k] = f, {})},
  window: {activeTextEditor: null, showQuickPick: async (items, o) => { const f = Q.pick.shift(); return f && f(items, o); }, showInputBox: async () => Q.input.shift(),
    showWarningMessage: async (...a) => (OUT.info.push(a[0]), undefined), showInformationMessage: async m => OUT.info.push(m), showTextDocument: async () => {}}
};
const load = Module._load; Module._load = (r, ...a) => r === 'vscode' ? vscode : load(r, ...a);
const ext = require(path.join(root, 'typst/vscode/extension.js'));
const doc = line => ({lineAt: () => ({text: line}), getWordRangeAtPosition: (p, re) => { const m = [...line.matchAll(new RegExp(re.source, 'g'))].find(m => m.index <= p.character && p.character <= m.index + m[0].length); return m && new Range(0, m.index, 0, m.index + m[0].length); }, getText: r => line.slice(r.b, r.d)});
(async () => {
  ext.activate({subscriptions: []});
  const T = ext._prueba, M = await T.cargar();
  eq('lee el refs.bib: claves, autores (también entidades), año y título sin llaves ni \\&', [...M.keys()], ['garcia2021memoria', 'wolf2018lectura', 'oms2020']);
  eq('etiquetas Autor (año)', [...M.values()].map(T.etq), ['García y López (2021)', 'Wolf (2018)', 'Organización Mundial de la Salud (2020)']);
  eq('referencia al pasar el ratón', T.ref(M.get('garcia2021memoria')), 'García y López (2021). Memoria de trabajo & aprendizaje. Revista de Psicología. https://doi.org/10.1/x');
  let L = await REG.comp.provideCompletionItems(doc('Como dice @wol'), {line: 0, character: 14});
  eq('al escribir @wol sugiere a Wolf, con su autor y año', L.map(i => [i.insertText, i.detail]), [['wolf2018lectura', 'Wolf (2018)']]);
  L = await REG.comp.provideCompletionItems(doc('Según @'), {line: 0, character: 7});
  eq('con @ solo, todas', L.length, 3);
  L = await REG.comp.provideCompletionItems(doc('correo a@b'), {line: 0, character: 10});
  eq('un correo no es una cita', L, undefined);
  L = await REG.comp.provideCompletionItems(doc('lo dice @memoria'), {line: 0, character: 16});
  eq('busca también por título', L.map(i => i.insertText), ['garcia2021memoria']);
  const h = await REG.hover.provideHover(doc('ver @garcia2021memoria[p. 4].'), {line: 0, character: 8});
  eq('ratón sobre @clave: la referencia', h.c.value.startsWith('**GPapers** · García y López (2021)'), true);
  let txt = ''; vscode.window.activeTextEditor = {selections: [0], edit: async f => f({replace: (s, t) => { txt = t; }})};
  Q.pick.push(items => [items.find(i => i.description === 'wolf2018lectura')]); Q.input.push('45-47');
  await REG.cmd['gpapers.citar'](); eq('buscador: una referencia y su página', txt, '@wolf2018lectura[pp. 45–47]');
  Q.pick.push(items => items.slice(0, 2)); await REG.cmd['gpapers.citar'](); eq('buscador: varias a la vez (grupo), sin preguntar página', txt, '@garcia2021memoria @wolf2018lectura');
  Q.pick.push(items => [items[0]]); Q.input.push('cap. 3'); await REG.cmd['gpapers.citar'](); eq('página con texto', txt, '@garcia2021memoria[cap. 3]');
  Q.pick.push(items => items[0]); await REG.cmd['gpapers.nuevo']();
  const m = OUT.files['main.typ'] || '';
  eq('nuevo main.typ: paquete, el .docx, la plantilla elegida y refs.bib', [m.includes('#import "@local/gpapers:0.1.0": *'), m.includes('read("Tesis.docx", encoding: none)'), m.includes('#show: tesis.with('), m.includes('#docx(doc, bib: read("refs.bib"))')], [true, true, true, true]);
  const F = T.faltan('Según @garcia2021memoria y @nadie2020[p. 3].\n// @comentario2019\n#figure(x) <fig1>\nVer @fig1, a@b.com y #cite(<otro2018>).');
  eq('avisos: solo las claves que no están en los .bib ni son etiquetas del documento', F.map(f => [f.k, f.linea, f.ini]), [['nadie2020', 0, 28], ['otro2018', 3, 28]]);
  await T.revisar({languageId: 'typst', uri: 'u1', getText: () => 'Hola @wolf2018lectura y @falta2000.'});
  eq('avisos en VS Code: un aviso amarillo por clave que falta', (REG.diag.u1 || []).map(d => [d.message.includes('«falta2000»'), d.severity, d.range.b, d.range.d]), [[true, 1, 25, 34]]);
  fs.rmSync(tmp, {recursive: true});
  console.log(`${n - fail}/${n} pruebas bien`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERROR', e); process.exit(1); });

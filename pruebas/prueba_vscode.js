// v40.25 (v40.26: avisos de claves que faltan; v40.41: varias bibliografías, apartados, «las citas nuevas van a…» y mover): la extensión de VS Code (typst/vscode/extension.js) con un VS Code falso: .bib, sugerencias al escribir @, ratón, buscador y nuevo main.typ.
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
  StatusBarAlignment: {Right: 2},
  window: {activeTextEditor: null, createStatusBarItem: () => (REG.barra = {text: '', shown: false, show() { this.shown = true; }, hide() { this.shown = false; }, dispose() {}}), onDidChangeActiveTextEditor: () => ({}), showQuickPick: async (items, o) => { const f = Q.pick.shift(); return f && f(items, o); }, showInputBox: async () => Q.input.shift(),
    showWarningMessage: async (...a) => (OUT.info.push(a[0]), undefined), showInformationMessage: async m => OUT.info.push(m), showTextDocument: async () => {}}
};
const load = Module._load; Module._load = (r, ...a) => r === 'vscode' ? vscode : load(r, ...a);
const ext = require(path.join(root, 'typst/vscode/extension.js'));
const doc = line => ({lineAt: () => ({text: line}), getWordRangeAtPosition: (p, re) => { const m = [...line.matchAll(new RegExp(re.source, 'g'))].find(m => m.index <= p.character && p.character <= m.index + m[0].length); return m && new Range(0, m.index, 0, m.index + m[0].length); }, getText: r => line.slice(r.b, r.d)});
(async () => {
  const MEM = {}; ext.activate({subscriptions: [], workspaceState: {get: k => MEM[k], update: async (k, v) => { MEM[k] = v; }}});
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
  eq('ratón sobre @clave: la referencia', h.c.value.startsWith('**GPaper** · García y López (2021)'), true);
  let txt = ''; vscode.window.activeTextEditor = {selections: [0], edit: async f => f({replace: (s, t) => { txt = t; }})};
  Q.pick.push(items => [items.find(i => i.description === 'wolf2018lectura')]); Q.input.push('45-47');
  await REG.cmd['gpapers.citar'](); eq('buscador: una referencia y su página', txt, '@wolf2018lectura[pp. 45–47]');
  Q.pick.push(items => items.slice(0, 2)); await REG.cmd['gpapers.citar'](); eq('buscador: varias a la vez (grupo), sin preguntar página', txt, '@garcia2021memoria @wolf2018lectura');
  // v0.3.0: cita de segunda mano
  Q.input.push('Smith_y Jones', '2010', '45'); Q.pick.push(items => items.find(i => i.description === 'garcia2021memoria'));
  await REG.cmd['gpapers.citarSegunda'](); eq('segunda mano: autor, año, dónde lo has leído y página', txt, 'Smith\\_y Jones (2010), citado en @garcia2021memoria[p. 45]');
  Q.input.push('OMS', '', ''); Q.pick.push(items => items.find(i => i.description === 'wolf2018lectura')); await REG.cmd['gpapers.citarSegunda'](); eq('segunda mano: sin año y sin página', txt, 'OMS (s. f.), citado en @wolf2018lectura');
  txt = '-'; Q.input.push(undefined); await REG.cmd['gpapers.citarSegunda'](); eq('segunda mano: cancelar no escribe nada', txt, '-');
  Q.pick.push(items => [items[0]]); Q.input.push('cap. 3'); await REG.cmd['gpapers.citar'](); eq('página con texto', txt, '@garcia2021memoria[cap. 3]');
  Q.pick.push(items => items[0]); await REG.cmd['gpapers.nuevo']();
  const m = OUT.files['main.typ'] || '';
  eq('nuevo main.typ: paquete, el .docx, la plantilla elegida y refs.bib', [m.includes('#import "@local/gpapers:0.1.0": *'), m.includes('read("Tesis.docx", encoding: none)'), m.includes('#show: tesis.with('), m.includes('#docx(doc, bib: read("refs.bib"))')], [true, true, true, true]);
  const F = T.faltan('Según @garcia2021memoria y @nadie2020[p. 3].\n// @comentario2019\n#figure(x) <fig1>\nVer @fig1, a@b.com y #cite(<otro2018>).');
  eq('avisos: solo las claves que no están en los .bib ni son etiquetas del documento', F.map(f => [f.k, f.linea, f.ini]), [['nadie2020', 0, 28], ['otro2018', 3, 28]]);
  await T.revisar({languageId: 'typst', uri: 'u1', getText: () => 'Hola @wolf2018lectura y @falta2000.'});
  eq('avisos en VS Code: un aviso amarillo por clave que falta', (REG.diag.u1 || []).map(d => [d.message.includes('«falta2000»'), d.severity, d.range.b, d.range.d]), [[true, 1, 25, 34]]);
  // ---- v40.41: varias bibliografías y apartados ----
  const ED = txt => {   // un editor falso con su texto: edit() aplica replace/insert de atrás adelante
    const d = {languageId: 'typst', fileName: path.join(tmp, 'main.typ'), uri: 'main', t: txt, getText(r) { return r ? this.t.slice(this.off(r.s), this.off(r.e)) : this.t; },
      positionAt(o) { const a = this.t.slice(0, o).split('\n'); return {line: a.length - 1, character: a.at(-1).length}; },
      off(p) { return this.t.split('\n').slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character; },
      lineAt(n) { return {text: this.t.split('\n')[typeof n === 'number' ? n : n.line]}; },
      getWordRangeAtPosition(p, re) { const L = this.t.split('\n')[p.line]; const m = [...L.matchAll(new RegExp(re.source, 'g'))].find(m => m.index <= p.character && p.character <= m.index + m[0].length); return m && {s: {line: p.line, character: m.index}, e: {line: p.line, character: m.index + m[0].length}}; }};
    const e = {document: d, selection: {active: {line: 0, character: 0}, isEmpty: true, s: {line: 0, character: 0}, e: {line: 0, character: 0}}, get selections() { return [this.selection]; },
      edit: async f => { const ops = []; f({replace: (r, t) => ops.push([d.off(r.s || {line: r.a, character: r.b}), d.off(r.e || {line: r.c, character: r.d}), t]), insert: (p, t) => ops.push([d.off(p), d.off(p), t])}); ops.sort((a, b) => b[0] - a[0]); for (const [a, b, t] of ops) d.t = d.t.slice(0, a) + t + d.t.slice(b); return true; }};
    return e; };
  vscode.Range = class { constructor(a, b, c, d) { if (typeof a === 'object') { this.s = a; this.e = b; } else Object.assign(this, {a, b, c, d}); } };
  let E1 = ED('#import "@local/gpapers:0.1.0": *\nTexto @wolf2018lectura.\n#referencias(read("refs.bib"), title: [Bibliografía])\n#heading(level: 2, numbering: none, outlined: false)[Fuentes primarias]\n#referencias(read("refs.bib"), claves: ("oms2020",), title: none)\n#referencias(read("refs.bib"), claves: (), title: [Legislación])\n');
  const LS = T.listas(E1.document.getText());
  eq('las listas del documento: título (el apartado, el de encima) y sus claves (la general, sin claves)', LS.map(l => [l.titulo, l.claves, l.linea]), [['Bibliografía', null, 3], ['Fuentes primarias', ['oms2020'], 5], ['Legislación', [], 6]]);
  vscode.window.activeTextEditor = E1;
  Q.pick.push(items => items.find(i => i.label.includes('Legislación'))); await REG.cmd['gpapers.destino']();
  eq('las citas nuevas van a una lista: lo dice la barra de abajo', [REG.barra.shown, REG.barra.text.includes('Legislación')], [true, true]);
  Q.pick.push(items => [items.find(i => i.description === 'garcia2021memoria')]); Q.input.push(''); await REG.cmd['gpapers.citar']();
  eq('al citar con el buscador, la clave entra en esa lista', T.listas(E1.document.getText())[2].claves, ['garcia2021memoria']);
  await REG.cmd['gpapers.alDestino']('wolf2018lectura');
  eq('al aceptar una sugerencia de @, también', T.listas(E1.document.getText())[2].claves, ['garcia2021memoria', 'wolf2018lectura']);
  L = await REG.comp.provideCompletionItems(doc('@wol'), {line: 0, character: 4});
  eq('la sugerencia lleva la orden de ir a su lista', L[0].command && L[0].command.arguments, ['wolf2018lectura']);
  const linea = E1.document.getText().split('\n')[1]; E1.selection = {active: {line: 1, character: linea.indexOf('@wolf') + 2}, isEmpty: true};
  Q.pick.push(items => items.find(i => i.label.includes('Fuentes primarias'))); await REG.cmd['gpapers.mover']();
  eq('mover la cita del cursor a otra lista: sale de la suya y entra en la nueva', T.listas(E1.document.getText()).map(l => l.claves), [null, ['oms2020', 'wolf2018lectura'], ['garcia2021memoria']]);
  Q.pick.push(items => items.find(i => i.l === null)); await REG.cmd['gpapers.mover']();
  eq('mover a «ninguna en concreto»: vuelve a la general', T.listas(E1.document.getText()).map(l => l.claves), [null, ['oms2020'], ['garcia2021memoria']]);
  L = await REG.comp.provideCompletionItems(doc('#referencias(read("refs.bib"), claves: ("oms2020", "wol'), {line: 0, character: 55});
  eq('dentro de claves: ("…") sugiere claves, sin @', L.map(i => [i.insertText, !!i.command]), [['wolf2018lectura', false]]);
  eq('avisos: una clave de una lista que no está en los .bib', T.faltan('#referencias(read("refs.bib"), claves: ("oms2020", "nadie1999"))').map(f => [f.k, f.ini]), [['nadie1999', 52]]);
  let E2 = ED('= Introducción\n'); E2.selection = {s: {line: 1, character: 0}, e: {line: 1, character: 0}, active: {line: 1, character: 0}, isEmpty: true}; vscode.window.activeTextEditor = E2;
  Q.pick.push(items => items.find(i => i.label === 'Bibliografía'), items => items.find(i => i.v === 'resto'), items => items.find(i => i.v === 'iso-690-author-date'));
  await REG.cmd['gpapers.bibliografia']();
  eq('nueva bibliografía (la general): importa el paquete, estilo y lista sin claves', E2.document.getText(), '#import "@local/gpapers:0.1.0": referencias\n= Introducción\n#set bibliography(style: "iso-690-author-date")\n#referencias(read("refs.bib"), title: [Bibliografía])\n');
  E2.selection = {s: {line: 5, character: 0}, e: {line: 5, character: 0}, active: {line: 5, character: 0}, isEmpty: true};
  Q.pick.push(items => items.find(i => i.v === ''), items => items.find(i => i.v === 'elegir'), items => items.filter(i => i.description === 'oms2020'));
  await REG.cmd['gpapers.bibliografia']();
  eq('otra sin título con obras elegidas (sin preguntar otra vez el estilo; ya no ofrece «la general»)', E2.document.getText().split('\n').slice(4).join('\n'), '#referencias(read("refs.bib"), claves: ("oms2020",), title: none)\n');
  Q.input.push('Fuentes [primarias]'); Q.pick.push(items => []);
  E2.selection = {s: {line: 5, character: 0}, e: {line: 5, character: 0}, active: {line: 5, character: 0}, isEmpty: true};
  await REG.cmd['gpapers.apartado']();
  eq('añadir apartado: su título y una lista vacía para llenar', E2.document.getText().split('\n').slice(5, 7), ['#heading(level: 2, numbering: none, outlined: false)[Fuentes \\[primarias\\]]', '#referencias(read("refs.bib"), claves: (), title: none)']);
  eq('apartado: su título sale en la lista de listas', T.listas(E2.document.getText()).map(l => l.titulo), ['Bibliografía', '', 'Fuentes [primarias]']);
  fs.rmSync(tmp, {recursive: true});
  console.log(`${n - fail}/${n} pruebas bien`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERROR', e); process.exit(1); });

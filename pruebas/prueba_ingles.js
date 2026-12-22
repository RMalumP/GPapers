// v0.66.0: la interfaz en inglés de Word, la extensión del navegador y VS Code, sin abrir ningún programa: que cada texto escrito en su HTML esté en su
// diccionario, que cada T('…') de VS Code tenga inglés y que los manifiestos digan todo en los dos idiomas.   Uso: node pruebas/prueba_ingles.js [carpeta]
// (Con los programas abiertos: prueba_word_ingles.py, prueba_extension_ingles.js y el caso en inglés de prueba_vscode.js.)
const fs = require('fs'), path = require('path'), Module = require('module');
const dir = path.resolve(process.argv[2] || '.'), rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
let n = 0, fail = 0;
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log('FALLA', name, '\n  got :', JSON.stringify(got), '\n  want:', JSON.stringify(want)); } };

/* ---- El motor de js/i18n.js, sin página, con los diccionarios que se le den ---- */
function motor(...dic) {
  const E = new Function('navigator', 'localStorage', rd('js/i18n.js') + ';return {i18nLoad, i18nTr, I18N};')({languages: ['es']}, {getItem: () => null});   // en español no carga nada solo
  for (const d of dic) new Function('i18nLoad', 'i18nStart', 'I18N', rd(d))(E.i18nLoad, () => {}, E.I18N);
  return E;
}
const quita = (h, re) => h.replace(re, ' ');
function textos(f) {   // los textos y atributos visibles de un HTML, sin lo que lleva translate="no"
  let h = quita(rd(f), /<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<(\w+)[^>]*translate="no"[^>]*>[\s\S]*?<\/\1>/g);
  const sin = x => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return [...[...h.matchAll(/\s(?:title|placeholder|aria-label|alt)="([^"]*)"/g)].map(m => m[1]), ...h.split(/<[^>]*>/)].map(sin).filter(x => /\p{L}{2}/u.test(x));
}
/* Lo que se escribe igual en inglés: nombres propios, teclas, ejemplos y los nombres de los idiomas en su idioma */
const IGUAL = /^(GPaper|Paper|Papers|Español|English|Català|Português|Français|Deutsch|Italiano|Tab|Enter|Esc|DOI|IEEE|MLA|APA 7|Vancouver|Scholar|Google Scholar|BibTeX|EndNote|RefMan|RefWorks|refs\.bib|main\.(typ|tex)|plantilla\.typ|imagenes\/|LaTeX \/ Overleaf|LaTeX|Typst|(CORE|BASE|Dialnet|SciELO|Redalyc|ResearchGate) ↗|Semantic Scholar|CrossRef \(DOI\)|arXiv \(preprints\)|ibid|\.bib \/ \.ris)$|^https?:|^(Ctrl|Alt|Shift)\+|^(→ )?\(?García|^\[?-?@|^file:|^chrome:/;
for (const [nombre, dic, F] of [
  ['Word', ['js/i18n-en.js', 'word/i18n-en.js'], ['word/panel.html', 'word/buscar.html', 'word/sesion.html']],
  ['la extensión', ['navegador/extension/i18n-en.js'], ['navegador/extension/popup.html', 'navegador/conectar.html']]]) {
  const E = motor(...dic);
  for (const f of F) eq(`${nombre}: cada texto de ${f} tiene inglés`, [...new Set(textos(f))].filter(x => !IGUAL.test(x) && E.i18nTr(x) === x && !E.I18N.D.has(x)), []);
  for (const f of F) eq(`${f} carga el motor y su diccionario`, /<script src="[^"]*i18n\.js" data-dict="[^"]*i18n-en\.js"/.test(rd(f)), true);
}
eq('en español el motor no cambia nada', (() => { const E = new Function('navigator', 'localStorage', rd('js/i18n.js') + ';return {tr};')({languages: ['es']}, {getItem: () => null}); return E.tr('Ajustes'); })(), 'Ajustes');
const W = motor('js/i18n-en.js', 'word/i18n-en.js');
eq('dos diccionarios: manda el último, y lo que no trae sale del primero', [W.i18nTr('Copiar'), W.i18nTr('Citar'), W.i18nTr('3 citas actualizadas.')], ['Copy', 'Cite', '3 citations updated.']);
/* Las fechas y los números siguen el idioma del programa: nada de «es-ES» fijo */
for (const f of ['word/panel.js', 'word/panel-documento.js', 'word/panel-citar.js', 'word/panel-ajustes.js', 'navegador/extension/fondo.js', 'navegador/extension/popup.js', 'navegador/extension/comun.js'])
  eq(`${f}: sin fechas fijas en español`, [...rd(f).matchAll(/toLocale\w*\(\s*'es(-ES)?'/g)].length, 0);

/* ---- La cinta de Word ---- */
for (const f of ['word/manifest.xml', 'word/manifest-basico.xml']) {
  const x = rd(f), S = [...x.matchAll(/<bt:String id="([^"]+)" DefaultValue="([^"]*)"(\/>|>([\s\S]*?)<\/bt:String>)/g)];
  eq(`${f}: cada texto, en inglés (Estados Unidos y Reino Unido)`, S.filter(m => !IGUAL.test(m[2]) && !['en-US', 'en-GB'].every(l => (m[4] || '').includes(`Locale="${l}"`))).map(m => m[1]), []);
  eq(`${f}: la descripción, en inglés`, /<Description DefaultValue="[^"]*"><Override Locale="en-US" Value="[^"]+"\/>/.test(x), true);
  eq(`${f}: dentro del máximo de Office`, [...x.matchAll(/<bt:String id="([^"]+)"[\s\S]*?(?:\/>|<\/bt:String>)/g)].filter(m => [...m[0].matchAll(/Value="([^"]*)"/g)].some(v => v[1].length > (/^(T\.|Button\.Tooltip|GetStarted\.D)/.test(m[1]) ? 250 : 125))).map(m => m[1]), []);
}

/* ---- VS Code ---- */
const carga = Module._load; Module._load = (r, ...a) => r === 'vscode' ? {workspace: {getConfiguration: () => ({get: () => 'en'})}} : carga(r, ...a);
const {EN, T} = require(path.join(dir, 'typst/vscode/textos.js')); Module._load = carga;
const js = rd('typst/vscode/extension.js'), usa = [...js.matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
const dentro = (linea, re) => [...(js.split('\n').find(l => l.startsWith(linea)) || '').matchAll(re)].map(m => m[1]);
eq('VS Code: cada T(…) tiene su inglés', [usa.length > 60, usa.filter(k => !EN[k])], [true, []]);
eq('VS Code: los datos que faltan y los estilos, también', [dentro('const MISS_N', /: '([^']*)'/g).filter(k => !EN[k]), dentro('const ESTILOS', /, '([^']*)'\]/g).filter(k => !EN[k])], [['URL'], ['APA 7', 'IEEE', 'MLA', 'Vancouver']]);
eq('VS Code: ningún texto en inglés de más', Object.keys(EN).filter(k => !js.includes(k.replace(/^.*\n/, ''))), []);
eq('VS Code: los huecos {0} son los mismos', Object.entries(EN).filter(([a, b]) => [a, b].map(x => [...x.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join()).reduce((p, q) => p !== q)), []);
eq('VS Code: T rellena los huecos', T('{0}: para {1} falta {2}.', 'Wolf (2018)', 'APA 7', 'volume'), 'Wolf (2018): APA 7 needs volume.');
const nls = JSON.parse(rd('typst/vscode/package.nls.json')), nes = JSON.parse(rd('typst/vscode/package.nls.es.json')), pide = [...new Set([...rd('typst/vscode/package.json').matchAll(/"%([^%"]+)%"/g)].map(m => m[1]))].sort();
eq('VS Code: comandos y ajustes en los dos idiomas', [Object.keys(nls).sort(), Object.keys(nes).sort()], [pide, pide]);
eq('VS Code: la descarga (.vsix) lleva los archivos nuevos', ['textos.js', 'package.nls.json', 'package.nls.es.json'].filter(f => !rd('js/extras.js').includes(`'${f}'`)), []);
console.log(`${n - fail}/${n} pruebas bien`); process.exit(fail ? 1 : 0);

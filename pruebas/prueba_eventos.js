// Comprueba que no quedan manejadores en línea (on…="…") y que cada data-on…="…" se puede leer con el minilenguaje de js/eventos.js. Uso: node pruebas/prueba_eventos.js [carpeta]
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || '.', rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const html = rd('index.html'), files = ['index.html', 'privacidad.html', ...[...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1])];
const mod = rd('js/eventos.js'), cut = mod.slice(mod.indexOf('const ON_AST'), mod.indexOf('function onEval'));
const onParse = new Function(cut + '; return onParse;')();
let fail = 0, n = 0;
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log('FALLA', name, '\n  got :', JSON.stringify(got), '\n  want:', JSON.stringify(want)); } };
function attrs(src) {   // valores de data-on…="…"; cada ${…} de las plantillas se sustituye por algo neutro
  const out = [], rx = /data-on([a-z]+)="/g; let m;
  while ((m = rx.exec(src))) {
    let i = rx.lastIndex, v = '';
    while (i < src.length && src[i] !== '"') {
      if (src[i] === '$' && src[i + 1] === '{') { let d = 0, j = i + 1; do { if (src[j] === '{') d++; else if (src[j] === '}') d--; j++; } while (d && j < src.length);
        v += src[j] === '(' ? 'fnX' : '0'; i = j; } else v += src[i++];
    }
    out.push({ev: m[1], v: v.replace(/\\'/g, "'").replace(/\\\\/g, '\\').replace(/&quot;/g, '"')});
  }
  return out;
}
const inline = [], broken = [], evs = new Set(), roots = new Set();
for (const f of files) {
  const src = rd(f);
  for (const m of src.matchAll(/[\s`'"]on([a-z]{3,})="/g)) inline.push(`${f}: on${m[1]}`);
  for (const a of attrs(src)) { evs.add(a.ev); try { const walk = x => { if (x.t === 'ref') { roots.add(x.root); x.ops.forEach(o => o.a && o.a.forEach(walk)); } else if (x.e) walk(x.e); else if (x.a) x.a.forEach(walk); }; onParse(a.v).forEach(walk); } catch (e) { broken.push(`${f}: ${a.v}`); } }
}
eq('no quedan manejadores en línea', inline, []);
eq('todos los data-on se pueden leer', broken, []);
const ON_EV = eval(mod.match(/const ON_EV = (\[[^\]]*\])/)[1]);
eq('cada evento usado está en ON_EV', [...evs].filter(e => !ON_EV.includes(e)), []);
eq('el minilenguaje lee llamadas, textos, listas y negaciones', onParse("a.b('x', \"y\", [1, -2], !c.d(), +this.value);e()").length, 2);
let threw = 0; for (const s of ["alert(1)+1", "a=1", "x => x", "(() => 1)()", "a['b']"]) { try { onParse(s); } catch (e) { threw++; } }
eq('y rechaza todo lo demás (asignaciones, funciones, operadores)', threw, 5);
// Un data-on solo ve las funciones normales (están en window) y lo que da ON_VARS: una const/let de primer nivel que no esté en ON_VARS daría «no existe» al pulsar.
const app = rd('js/eventos.js'), onVars = new Set([...app.slice(app.indexOf('const ON_VARS'), app.indexOf('};', app.indexOf('const ON_VARS'))).matchAll(/get ([\w$]+)\(\)/g)].map(m => m[1]));
function declNames(src, at) {   // nombres de «const a = …, b = …» desde la posición at (sigue paréntesis, llaves, corchetes y textos; para en «;» o fin de línea)
  const out = []; let d = 0, i = at, want = true;
  while (i < src.length) {
    const c = src[i];
    if (want && d === 0) { const m = /^\s*([A-Za-z_$][\w$]*)/.exec(src.slice(i, i + 80)); if (m) { out.push(m[1]); i += m[0].length; want = false; continue; } }
    if (c === "'" || c === '"' || c === '`') { const q = c; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; else if (q === '`' && src[i] === '$' && src[i + 1] === '{') { let k = 1; i += 2; while (i < src.length && k) { if (src[i] === '{') k++; else if (src[i] === '}') k--; i++; } continue; } i++; } i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; }
    if (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]|^$/.test(src.slice(at, i).trimEnd().slice(-1))) {   // una expresión regular: /…/ (con sus [clases])
      i++; let k = false; while (i < src.length && (src[i] !== '/' || k)) { if (src[i] === '\\') i++; else if (src[i] === '[') k = true; else if (src[i] === ']') k = false; i++; } i++; continue; }
    if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--;
    else if (d === 0 && c === ',') want = true;
    else if (d === 0 && (c === ';' || c === '\n' && !/[,=(\[{]\s*$/.test(src.slice(at, i)))) break;
    i++;
  }
  return out;
}
const lexical = new Set(); for (const f of files.filter(f => f.endsWith('.js'))) { const src = rd(f); for (const m of src.matchAll(/^(?:const|let)\s/gm)) declNames(src, m.index + m[0].length).forEach(k => lexical.add(k)); }
eq('cada const/let que usa un data-on está en ON_VARS', [...roots].filter(r => lexical.has(r) && !onVars.has(r)).sort(), []);
// Todos los archivos comparten un mismo ámbito: un nombre de primer nivel repetido en dos archivos rompe la carga (const/let) o, peor, una función tapa a la otra sin avisar.
const seen = new Map(), dup = [];
for (const f of files.filter(f => f.endsWith('.js'))) { const src = rd(f), names = [...src.matchAll(/^(?:async\s+)?function\s*\*?\s*([\w$]+)/gm)].map(m => m[1]);
  for (const m of src.matchAll(/^(?:const|let|var)\s/gm)) names.push(...declNames(src, m.index + m[0].length));
  for (const k of names) { if (seen.has(k) && seen.get(k) !== f) dup.push(`${k}: ${seen.get(k)} y ${f}`); else if (seen.has(k)) dup.push(`${k}: dos veces en ${f}`); seen.set(k, f); } }
eq('ningún nombre de primer nivel está definido dos veces', dup, []);
console.log(`${n - fail}/${n} pruebas correctas`); process.exit(fail ? 1 : 0);

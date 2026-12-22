// v0.45: el lector de citas y bibliografías (js/visor-citas.js), sin navegador: páginas inventadas con sus bloques y líneas, una por cada causa de fallo
// encontrada al medirlo con 95 artículos reales. Uso: node pruebas/prueba_citas_motor.js .
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.resolve(process.argv[2] || '.'), rd = f => fs.readFileSync(path.join(dir, 'js', f), 'utf8');
const ctx = vm.createContext({console, setTimeout}), all = fs.readdirSync(path.join(dir, 'js')).filter(f => f.endsWith('.js')).map(rd).join('\n');
const isRef = /^const vxIsRef = .*$/m.exec(all)[0], N0 = /^const noAcc .*$/m.exec(all)[0], N1 = /^const norm .*$/m.exec(all)[0], N2 = /^const rxEsc .*$/m.exec(all)[0];
vm.runInContext(`${N0}\n${N1}\n${N2}\n${isRef}\n${rd('visor-citas.js')}\n;globalThis.E = {lcBibRead, lcCitesRead, lcPageOff, lcWho, lcWhoLbl, lcSecIn, lcSecStrip, lcSecRaw, lcAcc, lcNumsIn};`, ctx);
const E = ctx.E; let n = 0, fail = 0;
const eq = (name, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { fail++; console.log('FALLA', name, '\n  got :', g, '\n  want:', w); } };

// ---- páginas inventadas: P.t(x, y, texto | [trozos; {s: '1', up: 1} va volado]) y P.b() abre otro bloque
const cw = c => /[iljI.,;:'’|!]/.test(c) ? .27 : /[frt()[\]\s\-–"“”*]/.test(c) ? .34 : /[mwMW—%&@]/.test(c) ? .84 : /\p{Lu}/u.test(c) ? .68 : .55, wid = (s, h) => [...s].reduce((a, c) => a + cw(c) * h * .92, 0);
function page() {
  const B = [[]];
  return {b() { B.push([]); return this; }, t(x, y, s, h = 10) { let q = x; const sg = [].concat(s).map(g => { const up = !!g.up, t = up ? g.s : g, hh = up ? h * .6 : h, w = wid(t, hh), o = {x0: q + wid(/^\s*/.exec(t)[0], hh), y0: y + (up ? -h * .1 : 0), x1: q + w, y1: y + (up ? h * .5 : h * 1.1), h: hh, s: t.trim()}; q += w; return o; });
      B.at(-1).push({x0: x, y0: y, x1: q, y1: y + h * 1.1, h, s: sg.map(g => g.s).join(' '), sg}); return this; },
    out() { return B.filter(L => L.length).map(L => ({x0: Math.min(...L.map(l => l.x0)), y0: L[0].y0, x1: Math.max(...L.map(l => l.x1)), y1: L.at(-1).y1, lines: L})); }};
}
const up = s => ({s, up: 1}), copy = x => JSON.parse(JSON.stringify(x));
async function read(P, links = null) {
  const O = P.map(p => p.out()), at = async i => copy(O[i]), M = links && new Map(links);
  const L = await E.lcBibRead(P.length, at, () => true, M), C = await E.lcCitesRead(P.length, at, L, {links: M});
  return {L, C, refs: L.map(r => r.s), cits: [...C.pages].flatMap(([i, v]) => v.filter(c => !c.cont).map(c => [i, c.lbl, c.ks.map(k => L[k].n ?? L[k].s.split(/[,.]/)[0])]))};
}
const REF = [['Adams, J., & Baker, K. (2001). Practice makes progress in medical training and beyond.', 'Journal of Test Education, 3(1), 1-5.'], ['Brown, A. B., Green, C., & White, D. (2020a). Large groups and spaced practice in the', 'classroom. Journal of Tests, 12(1), 1-20.'],
  ['Brown, A. B., Green, C., & White, D. (2020b). Schools and spaced practice in several', 'countries. Journal of Tests, 12(2), 21-40.'], ['García López, M. (2018). Memoria y aula en la escuela primaria. Revista de Pruebas,', '3(1), 5-19.'],
  ['Smith, J., & Jones, K. L. (2010). Spaced practice and memory. Memory Review, 7(2),', '100-120.'], ['World Health Organization. (2015). Learning report for schools of the world. WHO', 'Press.']];
const hang = (p, y = 80, R = REF, x = 50) => { for (const [a, b] of R) { p.t(x, y, a, 9); if (b) p.t(x + 22, y + 12, b, 9); y += 25; } return p; };
const NUM = ['Adams J, Baker K. Practice makes progress. J Test Educ 2001;3:1-5.', 'Clark L. Feedback from experts and novices. Med Test 2002;4:10-19.', 'Davis M, Evans N. Expert feedback in practice. Test Trials 2003;5:20-9.', 'Green P. Agreement among studies on practice. Rev Test 2004;6:30-39.', 'Hall Q, Irwin R. Practice and time: a cohort. Cohort J 2005;7:40-49.'];

(async () => {
  // ---- autor y año
  let r = await read([page().t(50, 60, 'Spaced practice improves memory (Smith & Jones, 2010) and it also').t(50, 75, 'helps in larger groups, as shown before (Brown et al., 2020a; Brown et al.,').t(50, 90, '2020b). García López (2018) adds that schools (World Health Organization,').t(50, 105, '2015) agree with it, and so do Adams and Baker (2001) in training.'),
    hang(page().t(50, 60, 'References', 12))]);
  eq('sangría francesa sin números: una referencia por entrada', r.refs.map(s => s.slice(0, 12)), REF.map(x => x[0].slice(0, 12)));
  eq('sangría: las dos líneas de cada una, unidas', r.refs[4], REF[4].join(' '));
  eq('2020a y 2020b, dos obras; citas partidas entre dos líneas; narrativas y entidades', r.cits.map(c => c[1]), ['Smith & Jones, 2010', 'Brown et al., 2020a', 'Brown et al., 2020b', 'García López (2018)', 'World Health Organization, 2015', 'Adams and Baker (2001)']);
  eq('cada una, a la suya', r.C.pages.get(0).filter(c => !c.cont).map(c => c.ks), [[4], [1], [2], [3], [5], [0]]);
  eq('la cita partida deja un trozo en cada línea', r.C.pages.get(0).filter(c => c.cont).length, 2);
  r = await read([page().t(50, 60, 'Practice helps (Smith & Jones, 2010).'), hang(page().t(50, 60, 'R E F E R E N C E S', 12)), page().t(50, 60, 'Appendix A. Materials', 12).t(50, 80, 'The word lists come from an earlier study (García López, 2018) and').t(50, 95, 'were checked by two teachers before the first session.')]);
  eq('título con las letras separadas, y un apéndice detrás con su cita', [r.refs.length, r.cits.map(c => [c[0], c[1]])], [6, [[0, 'Smith & Jones, 2010'], [2, 'García López, 2018']]]);

  // ---- enlaces del PDF: dicen dónde empieza cada referencia y a cuál va cada cita (aunque lo escrito no baste)
  { const T1 = 'As Adams and Baker said, and then the group of Brown, or García López,', T2 = 'and again in the study of Smith and Jones on memory.', p1 = page().t(50, 60, T1).t(50, 75, T2), p2 = page().t(50, 60, 'References', 12); let y = 80; const d = []; for (const [a, b] of REF) { p2.t(50, y, a, 9).t(50, y + 11, b, 9); d.push(y - 2); y += 22; }
    const lk = (s, k) => { const T = T1.includes(s) ? T1 : T2, x = 50 + wid(T.slice(0, T.indexOf(s)), 10), yy = T === T1 ? 60 : 75; return {x0: x, y0: yy, x1: x + wid(s, 10), y1: yy + 11, t: {i: 1, x: 50, y: d[k]}}; };
    r = await read([p1, p2], [[0, [lk('Adams and Baker', 0), lk('Brown', 1), lk('García López', 3), lk('Smith and Jones', 4)]]]);
    eq('sin sangría ni números: los enlaces separan las referencias', r.refs.map(s => s.slice(0, 5)), REF.map(x => x[0].slice(0, 5)));
    eq('citas enlazadas, sin el año escrito: a su referencia', r.C.pages.get(0).map(c => [c.lbl, ...c.ks]), [['Adams and Baker', 0], ['Brown', 1], ['García López', 3], ['Smith and Jones', 4]]); }

  // ---- números
  const num = (p, x = 50) => { NUM.forEach((s, k) => p.t(x, 80 + k * 14, `${k + 1}. ${s}`, 9)); return p; };
  r = await read([page().t(50, 60, ['Learning depends on practice', up('1'), ' and on feedback.', up('2,3')]).t(50, 75, ['Several agree.', up('2–4'), ' The dose was 10', up('2'), ' units in all.']).t(50, 90, ['Time matters too', up('5'), ' in the end of it all.']), num(page().t(50, 60, 'References', 12))]);
  eq('volados: listas y rangos (un exponente no es una cita)', r.cits.map(c => [c[1], c[2]]), [['1', [1]], ['2', [2]], ['3', [3]], ['2–4', [2, 3, 4]], ['5', [5]]]);
  r = await read([page().t(50, 60, 'It works [1] and it lasts [2, 3], as in others [2–5].'), (() => { const p = page().t(50, 60, 'References', 12); NUM.forEach((s, k) => p.t(50, 80 + k * 14, String(k + 1), 9)); p.b(); NUM.forEach((s, k) => p.t(72, 80 + k * 14, s, 9)); return p; })()]);
  eq('los números de la bibliografía en su propia columna', r.L.map(x => [x.n, x.s.replace(/^\d+\.?\s*/, '').slice(0, 5)]), NUM.map((s, k) => [k + 1, s.slice(0, 5)]));
  eq('citas entre corchetes', r.cits.map(c => c[2]), [[1], [2], [3], [2, 3, 4, 5]]);
  r = await read([page().t(50, 60, 'Practice helps (1) and lasts (2, 3), as in 2019 (2019).').t(50, 75, 'See Fig. (2) and f(1). It also helps (4) and (5).'), num(page().t(50, 60, 'Referencias bibliográficas', 12))]);
  eq('«(n)»: ni el año ni «Fig. (2)» ni «f(1)»', r.cits.map(c => c[2]), [[1], [2], [3], [4], [5]]);
  eq('un artículo sin bibliografía: nada', (await read([page().t(50, 60, 'A short note without any list (Smith, 2010).')])).L, []);

  // ---- página impresa
  const pg = (f, k) => page().t(50, 20, f(k), 8).t(50, 60, 'Some text of the page that is here').t(50, 75, 'and some more text of the same page.').t(50, 90, 'The last line of the page.'), off = async (f, N = 6, pages = '') => { const P = [...Array(N).keys()].map(k => pg(f, k).out()); return E.lcPageOff(N, async i => copy(P[i]), pages); };
  eq('página impresa: el número de la cabecera', await off(k => `Journal of Tests 12(3) ${45 + k}`), 44);
  eq('sin número en la página: el campo «Páginas», si cuadra', [await off(() => 'Journal of Tests', 6, '45-50'), await off(() => 'Journal of Tests', 6, '45-90'), await off(() => 'Journal of Tests', 8, '1245-52')], [44, null, 1244]);

  // ---- quién y cuándo, de una referencia
  const W = s => { const w = E.lcWho(s); return `${w.w} · ${w.y}`; };
  for (const [s, w] of [['García, J. M., & López, L. (2020). Memoria. Revista, 3(1), 1-9.', 'García y López · 2020'], ['12. Adams J, Baker K, Cole L. Practice. J Test. 2001;3:1-5.', 'Adams et al. · 2001'], ['[3] J. Smith and K. L. Jones, “Spaced practice,” Mem. Rev., vol. 7, 2010.', 'Smith y Jones · 2010'],
    ['Brown, A. B., Green, C., & White, D. (2020a). Large groups of 1999. Journal, 12.', 'Brown et al. · 2020a'], ['World Health Organization. (2015). Learning report. WHO.', 'World Health Organization · 2015'], ['van der Berg, H. (1998). Old work. Press.', 'van der Berg · 1998'], ['Garcı´a, P., Mu˜noz, R. (2011). Algo. Revista, 2.', 'García y Muñoz · 2011']]) eq('lcWho: ' + s.slice(0, 30), W(s), w);

  // ---- a quién cita un texto, sin bibliografía, y quitarle las marcas
  const S = t => E.lcSecIn(t).map(x => `${x.w} · ${x.y}`);
  eq('lcSecIn: entre paréntesis, narrativas y grupos', [S('La práctica mejora (Smith & Jones, 2010) mucho'), S('Según García López et al. (2020), sí'), S('cae (véase García López y Ruiz, 2019a; Lee et al., 2012).')], [['Smith y Jones · 2010'], ['García López et al. · 2020'], ['García López y Ruiz · 2019a', 'Lee et al. · 2012']]);
  eq('lcSecIn: lo que no son citas', S('In 2010 and March, 2010 and (Table, 2010) and (Vol. 3, 2011) en Madrid, 2012'), []);
  const c = E.lcSecIn('La práctica mejora (Smith, 2010) mucho')[0];
  eq('quitar «(Smith, 2010)» si es la que va detrás; en un grupo o en la frase, no', [E.lcSecStrip('La práctica mejora (Smith, 2010) mucho', [c], c), E.lcSecStrip('mejora (Smith, 2010; Lee, 2012).', [c], c), E.lcSecStrip('Smith (2010) lo dice', [c], {kd: 'ay', lbl: 'Smith (2010)'}), E.lcSecStrip('mejora (Smith, 2010)', [c], null)],
    ['La práctica mejora mucho', 'mejora (Smith, 2010; Lee, 2012).', 'Smith (2010) lo dice', 'mejora (Smith, 2010)']);
  eq('quitar volados y corchetes: solo los de las citas', [E.lcSecStrip('Learning depends on practice1 and on feedback from experts.2,3 Several in 10 cases', [{kd: 'sup', lbl: '1', bf: 'on practice', gt: '1'}, {kd: 'sup', lbl: '2', bf: 'rom experts.', gt: '2,3'}, {kd: 'sup', lbl: '3', bf: 'rom experts.', gt: '2,3'}]), E.lcSecStrip('it works [2, 3] and [12–14]; see [a] and [99].', [{kd: 'brk', lbl: '2'}, {kd: 'brk', lbl: '3'}, {kd: 'brk', lbl: '12–14'}])],
    ['Learning depends on practice and on feedback from experts. Several in 10 cases', 'it works and; see [a] and [99].']);
  eq('en Word, sin saber sus citas: volados y corchetes, no «COVID-19», «fig.2» ni «mg/m2»', [E.lcSecRaw('Depende de la práctica.1,2 Y del tiempo [12].'), E.lcSecRaw('COVID-19 and H2O in fig.2 and p.45, at 10 mg/m2 of IL6')], ['Depende de la práctica. Y del tiempo.', 'COVID-19 and H2O in fig.2 and p.45, at 10 mg/m2 of IL6']);
  console.log(`${n - fail}/${n} pruebas correctas`); process.exit(fail ? 1 : 0);
})();

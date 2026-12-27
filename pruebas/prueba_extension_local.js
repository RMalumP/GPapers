// Pruebas de la extensión en local (v1.8): sin Google Drive, con GPaper abierto en este ordenador (localhost y un archivo), con GPaper cerrado,
// y las citas con el motor de GPaper.   node pruebas/prueba_extension_local.js [carpeta-de-capturas]
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), {pathToFileURL} = require('url'), {execSync} = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), CAP = process.argv[2] || '', DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'gpextl-'));
let fallos = 0, n = 0; const errs = [], esp = ms => new Promise(r => setTimeout(r, ms));
const eq = (nombre, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fallos++; console.log((ok ? '  ok  ' : '  MAL ') + nombre + (ok ? '' : `\n        sale:   ${JSON.stringify(got)}\n        espera: ${JSON.stringify(want)}`)); };
const hasta = async (f, ms = 15000) => { const t = Date.now(); let v; do { v = await f().catch(() => null); if (v) return v; await esp(150); } while (Date.now() - t < ms); return v; };
const tipos = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.pdf': 'application/pdf', '.wasm': 'application/wasm'};
const ARTI = (doi, t, extra = '') => `<!DOCTYPE html><html><head><title>${t}</title><meta name="citation_title" content="${t}"><meta name="citation_author" content="García, Ana"><meta name="citation_author" content="Smith, Bob"><meta name="citation_publication_date" content="2021"><meta name="citation_journal_title" content="Journal of Sleep Research"><meta name="citation_doi" content="${doi}">${extra}</head><body><h1>${t}</h1><p id="p">El sueño ayuda a la memoria.</p></body></html>`;
const PAGS = {'/uno': ARTI('10.1234/uno', 'Memory consolidation during sleep'), '/dos': ARTI('10.1234/dos', 'Second paper about naps'), '/tres': ARTI('10.1234/tres', 'Third paper about dreams'),
  '/ojs': `<!DOCTYPE html><html><head><title>Vista de Colombia en las exposiciones | Revista</title></head><body style="margin:0"><header><a href="/articulo">Volver</a></header><iframe src="/visor/pdf.js/web/viewer.html?file=${encodeURIComponent('https://revista.ejemplo.org/descarga/7')}" style="width:100%;height:80vh"></iframe></body></html>`,
  '/blogpdf': '<title>Mi blog</title><h1>Una entrada</h1><embed src="/hoja.pdf" type="application/pdf" width="150" height="100">', '/visor/pdf.js/web/viewer.html': '<p>visor</p>',
  '/lento': ARTI('10.1234/lento', 'Slow paper about exhibitions', '<meta name="citation_pdf_url" content="https://revista.ejemplo.org/lento.pdf"><meta name="citation_abstract" content="In the context of the Fourth Centenary.">'),
  '/sel': '<p id="a">texto de la página</p>', '/marco': '<iframe src="/sel"></iframe>', '/campo': '<textarea id="a">texto de un campo</textarea>', '/clave': '<input type="password" id="a" value="secreto">'};

(async () => {
  execSync(`python3 ${path.join(RAIZ, 'navegador/empaquetar.py')} --salida ${DIST}`, {stdio: 'ignore'});
  const ext = path.join(DIST, 'chrome'); fs.mkdirSync(ext); execSync(`cd ${ext} && python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall('.')" ${path.join(DIST, 'gpapers-chrome.zip')}`);
  const srv = http.createServer((q, r) => { let f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith(path.sep)) f += 'index.html'; try { const b = fs.readFileSync(f); r.writeHead(200, {'content-type': tipos[path.extname(f)] || 'application/octet-stream'}); r.end(b); } catch (e) { r.writeHead(404); r.end(); } });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const LOC = `http://localhost:${srv.address().port}/`;
  const ctx = await chromium.launchPersistentContext('', {channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], locale: 'es-ES', viewport: {width: 1100, height: 800}, deviceScaleFactor: CAP ? 2 : 1});
  await ctx.route(/^https:\/\//, r => { const u = new URL(r.request().url());
    if (u.hostname === 'revista.ejemplo.org' && PAGS[u.pathname]) return r.fulfill({contentType: 'text/html; charset=utf-8', body: PAGS[u.pathname]});
    if (/^\/(lento\.pdf|descarga\/7|doi\/pdf\/)/.test(u.pathname) && u.hostname === 'revista.ejemplo.org') return (u.pathname === '/lento.pdf' ? esp(4000) : Promise.resolve()).then(() => r.fulfill({contentType: 'application/pdf', body: fs.readFileSync(path.join(__dirname, 'prueba.pdf'))}));
    if (u.hostname === 'gpaper.es' && u.pathname === '/versiones.json') return r.fulfill({headers: {'access-control-allow-origin': '*'}, contentType: 'application/json', body: '{"extension": "9.1.0"}'});
    return r.fulfill({status: 404, headers: {'access-control-allow-origin': '*'}, body: ''}); });
  ctx.on('page', p => p.on('pageerror', e => errs.push(p.url() + ': ' + e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  await sw.evaluate(() => chrome.storage.local.set({srv: '', aAuto: false}));
  const ventana = async ruta => { const a = await ctx.newPage(); await a.goto('https://revista.ejemplo.org' + ruta); await esp(300);
    const t = await sw.evaluate(async u => (await chrome.tabs.query({url: u}))[0].id, 'https://revista.ejemplo.org' + ruta), p = await ctx.newPage(); await p.setViewportSize({width: 400, height: 600});
    await p.goto(`chrome-extension://${id}/popup.html?tab=${t}`); await p.waitForSelector('#leerB:not([hidden]), #ficha:not([hidden])'); if (await p.isVisible('#bLeer')) await p.click('#bLeer'); await p.waitForSelector('#ficha:not([hidden])'); await esp(500); p.art = a; p.tid = t; return p; };
  const guarda = async p => { await p.click('#bGuardar'); await p.waitForFunction(() => /Guardado|⚠/.test($('estado').textContent), null, {timeout: 15000}); return p.textContent('#estado'); };

  // ---- 1. GPaper en localhost: no se usa hasta aceptarlo
  const app = await ctx.newPage(); await app.goto(LOC + 'index.html'); await app.waitForFunction(() => typeof db !== 'undefined' && typeof extResumen === 'function');
  const otra = await ctx.newPage(); await otra.goto(LOC + 'versiones.json'); await otra.close();
  await hasta(() => sw.evaluate(async () => (await chrome.storage.local.get('locSug')).locSug));
  eq('GPaper en localhost: se apunta para preguntar, sin usarlo aún', await sw.evaluate(async () => { const s = await chrome.storage.local.get(['locSug', 'locales', 'locLib']); return [s.locSug, s.locales || [], !!s.locLib, (await appTabs()).length]; }), [LOC + 'index.html', [], false, 0]);
  let pop = await ventana('/uno');
  eq('la ventana lo pregunta', await pop.evaluate(() => [!$('locAv').hidden, $('locTxt').textContent.includes('localhost')]), [true, true]);
  eq('avisa de una versión nueva', await hasta(() => pop.evaluate(() => !$('verAv').hidden && $('verTxt').textContent)), 'Hay una versión nueva de la extensión: 9.1.0.');
  await app.evaluate(() => { db.settings.mainStyle = 'mla'; db.sections.push({id: 'sx', name: 'Capítulo 1', parent: ''}); markDirty(); });
  if (CAP) await pop.screenshot({path: path.join(CAP, 'local_aviso.png')});
  await pop.click('#locSi'); await hasta(() => sw.evaluate(async () => !!(await chrome.storage.local.get('locLib')).locLib));
  await pop.reload(); await pop.waitForSelector('#leerB:not([hidden]), #ficha:not([hidden])'); if (await pop.isVisible('#bLeer')) await pop.click('#bLeer'); await pop.waitForSelector('#ficha:not([hidden])'); await esp(600);
  eq('aceptado: llegan las secciones y el estilo principal de GPaper', await pop.evaluate(() => [[...$('fSec').options].some(o => /Capítulo 1/.test(o.textContent)), $('fEst').options[0].textContent, $('locAv').hidden]), [true, 'El de GPaper: MLA', true]);

  // ---- 2. Citas, datos que faltan y corregirlos
  const falta = await pop.textContent('#fFalta'); eq('dice qué datos echa en falta el estilo', /^⚠ Para MLA falta: /.test(falta), true);
  await pop.click('#fEdD summary'); await pop.fill('#eVol', '30'); await pop.dispatchEvent('#eVol', 'change'); await pop.fill('#ePag', '101-118'); await pop.dispatchEvent('#ePag', 'change');
  await pop.fill('#eAut', 'García López, Ana\nUniversidad de Ejemplo'); await pop.dispatchEvent('#eAut', 'change');
  if (CAP) await pop.screenshot({path: path.join(CAP, 'local_corregir.png')});
  await pop.evaluate(() => { navigator.clipboard.write = async L => { window.__cb = await (await L[0].getType('text/plain')).text(); window.__cbH = await (await L[0].getType('text/html')).text(); }; });
  await pop.click('#bCopiar'); await pop.waitForFunction(() => window.__cb);
  eq('📋 la cita sale en el estilo de GPaper, con lo corregido y con cursiva', await pop.evaluate(() => [/García López, Ana/.test(__cb), /30/.test(__cb) && /101-118/.test(__cb), /<i>/.test(__cbH)]), [true, true, true]);
  const cita = await pop.evaluate(() => __cb);
  await app.waitForTimeout(100); await pop.selectOption('#fSec', 'sx'); const txt = await guarda(pop);
  eq('guarda', /^✓ Guardado/.test(txt), true);
  const p1 = await hasta(() => app.evaluate(() => { const p = db.papers.find(x => x.doi === '10.1234/uno'); return p && [p.volume, p.pages, p.sectionIds.includes('sx'), /García López/.test(JSON.stringify(p.authors))]; }));
  eq('llega a GPaper en localhost, en su sección y con los datos corregidos', p1, ['30', '101-118', true, true]);

  eq('… y la cita copiada es la misma que da GPaper', cita, await app.evaluate(() => { return citeTxt(cite(db.papers.find(x => x.doi === '10.1234/uno'), {...ex(), style: mainSty()})); }));

  // ---- 3. Deshacer
  await hasta(() => sw.evaluate(async () => !(await colaDe('main')).length)); await pop.click('.desh'); await pop.waitForFunction(() => /Deshecho|⚠|recogido/.test($('estado').textContent));
  eq('Deshacer: GPaper lo manda a su papelera', [await pop.textContent('#estado'), await app.evaluate(() => [db.papers.some(x => x.doi === '10.1234/uno'), db.trash.length])], ['Deshecho.', [false, 1]]);

  // ---- 4. HTML guardado y un archivo de más de 40 MB, directos a GPaper
  await sw.evaluate(async () => { const g = new Uint8Array(43 * 1048576); g.set(new TextEncoder().encode('%PDF-1.4')); g[g.length - 1] = 7;
    await colaPon({id: 'grande', pj: 'main', j: {app: 'gpapers', kind: 'web', v: 1, id: 'grande', csl: {type: 'webpage', title: 'Página con copia'}, pdf: {name: 'grande.pdf', key: 'w-grande', size: g.length}, shot: {name: 'copia', key: 'copia1', f: ['html']}, at: new Date().toISOString()}, files: {pdf: new Blob([g], {type: 'application/pdf'}), shotHtml: new Blob(['<!DOCTYPE html><p>copia</p>'], {type: 'text/html'})}, drive: false}, true); colaEntrega(); });
  await hasta(() => app.evaluate(() => db.papers.some(x => x.id === 'grande')), 40000);
  eq('la copia en HTML y el PDF de 43 MB llegan enteros, y salen de la cola', [await hasta(() => app.evaluate(async () => { const p = db.papers.find(x => x.id === 'grande'), h = await shotLocal('copia1', 'html'), b = await pdfFile('grande', p.pdf, false); return !!p.pdf && await h.text() === '<!DOCTYPE html><p>copia</p>' && b.size === 43 * 1048576 && new Uint8Array(await b.slice(-1).arrayBuffer())[0] === 7; })), await hasta(() => sw.evaluate(async () => !(await colaDe('main')).length))], [true, true]);

  // ---- 5. Abrir en GPaper
  await app.evaluate(() => { window.__ab = []; const f = extAbre; extAbre = async m => { const r = await f(m); __ab.push([m.id, r]); return r; }; });
  await sw.evaluate(() => abreApp({pj: 'main', id: 'grande'}));
  eq('«Abrir en GPaper» lo abre allí', await hasta(() => app.evaluate(() => __ab[0])), ['grande', true]);

  // ---- 6. GPaper cerrado: lo recuerda, cuenta lo que espera y lo entrega al abrirlo
  await app.close(); const pop2 = await ventana('/dos'); await guarda(pop2); await pop2.reload(); await pop2.waitForSelector('#leerB:not([hidden]), #ficha:not([hidden])'); if (await pop2.isVisible('#bLeer')) await pop2.click('#bLeer'); await pop2.waitForSelector('#ficha:not([hidden])'); await esp(600);
  eq('con GPaper cerrado: secciones de la última vez, «ya guardado» y lo que espera', await pop2.evaluate(() => [[...$('fSec').options].some(o => /Capítulo 1/.test(o.textContent)), $('fYa').hidden, /espera/.test($('fYaT').textContent), $('espAv').hidden, $('espTxt').textContent]), [true, false, true, false, '1 guardado espera en la extensión a que abras GPaper.']);
  if (CAP) await pop2.screenshot({path: path.join(CAP, 'local_cerrado.png')});
  const [app2] = await Promise.all([ctx.waitForEvent('page'), pop2.click('#espB').catch(() => {})]); await app2.waitForLoadState();
  eq('«Abrir GPaper» abre el de este ordenador y lo entrega', [app2.url().startsWith(LOC), !!await hasta(() => app2.evaluate(() => db.papers.some(x => x.doi === '10.1234/dos')))], [true, true]);

  // ---- 7. Copiar lo seleccionado con su cita
  const a3 = await ctx.newPage(); await a3.goto('https://revista.ejemplo.org/tres'); await esp(300); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: 'https://revista.ejemplo.org'}); await a3.bringToFront();
  const t3 = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/tres'}))[0].id);
  await sw.evaluate(t => alMenu({menuItemId: 'selCita', selectionText: 'El sueño ayuda a la memoria.', pageUrl: 'https://revista.ejemplo.org/tres'}, {id: t, index: 0, url: 'https://revista.ejemplo.org/tres'}), t3);
  eq('❝ Copiar con su cita', await a3.evaluate(() => navigator.clipboard.readText()), '«El sueño ayuda a la memoria.» (García y Smith)');

  // ---- 8. GPaper abierto desde un archivo
  await app2.close(); const F = pathToFileURL(path.join(RAIZ, 'index.html')).href, ap = await ctx.newPage(); await ap.goto(F); await ap.waitForFunction(() => typeof extResumen === 'function');
  eq('GPaper desde un archivo: también lo pregunta', await hasta(() => sw.evaluate(async () => (await chrome.storage.local.get('locSug')).locSug)), F);
  const pop4 = await ventana('/tres'); await pop4.click('#locSi'); await esp(500); await guarda(pop4);
  eq('… y le llega lo guardado', !!await hasta(() => ap.evaluate(() => db.papers.some(x => x.doi === '10.1234/tres'))), true);

  // ---- 9. v1.10.2: lo seleccionado, esté donde esté, y pegar sin tener el cursor en un campo
  const lista = p => p.waitForFunction(() => !$('leerB').hidden || !$('pScholar').hidden);
  const buscador = async (url, elige, ini) => { const a = await ctx.newPage(); await a.goto(url); await esp(300); await elige?.(a); const t = await sw.evaluate(async u => (await chrome.tabs.query({})).filter(x => x.url === u).pop().id, url), p = await ctx.newPage(); p.art = a; if (ini) await p.addInitScript(ini);
    await p.goto(`chrome-extension://${id}/popup.html?tab=${t}`); await lista(p); return p; };
  const todo = f => f.evaluate(() => { const e = document.getElementById('a'); if (e.select) { e.focus(); e.select(); } else getSelection().selectAllChildren(e); });
  const queBusca = async p => { await esp(1300); const r = await p.evaluate(() => [$('iGs').value, $('pScholar').hidden]); await p.art.close(); await p.close(); return r; };
  const REV = 'https://revista.ejemplo.org';
  eq('lo seleccionado en la página se busca en Scholar', await queBusca(await buscador(REV + '/sel', todo)), ['texto de la página', false]);
  eq('… en un marco (iframe)', await queBusca(await buscador(REV + '/marco', a => todo(a.frames()[1]))), ['texto de la página', false]);
  eq('… en un campo de texto', await queBusca(await buscador(REV + '/campo', todo)), ['texto de un campo', false]);
  eq('… una contraseña, nunca', await queBusca(await buscador(REV + '/clave', todo)), ['', true]);
  const enPdf = await queBusca(await buscador(LOC + 'pruebas/prueba.pdf', async a => { await esp(2500); await a.mouse.click(500, 400); await a.keyboard.press('Control+a'); await esp(300); }));
  eq('… y en un PDF abierto en el visor de Chrome', [enPdf[0].slice(0, 41), enPdf[1]], ['Un estudio de prueba sobre visores de PDF', false]);
  eq('un PDF sin nada seleccionado no cambia de pestaña', await queBusca(await buscador(LOC + 'pruebas/prueba.pdf', () => esp(2000))), ['', true]);
  const pega = async (p, t) => { await p.bringToFront(); await p.evaluate(x => navigator.clipboard.writeText(x), t); await p.keyboard.press('Control+v'); };
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  let pg = await buscador(REV + '/sel'); await pega(pg, 'Siesta y\nmemoria');
  eq('Ctrl+V nada más abrir la ventana: va al buscador, con el cursor en él', await pg.evaluate(() => [$('iGs').value, $('pScholar').hidden, document.activeElement.id]), ['Siesta y memoria', false, 'iGs']);
  await pg.evaluate(() => $('iGs').select()); await pega(pg, 'una sola vez'); eq('dentro del campo, pega el navegador (una vez)', await pg.inputValue('#iGs'), 'una sola vez');
  await pg.click('#bAjustes'); await pega(pg, 'nada'); eq('en ⚙ no salta al buscador', await pg.evaluate(() => [$('iGs').value, $('pAjustes').hidden]), ['una sola vez', false]);
  await pg.art.close(); await pg.close();
  pg = await buscador(REV + '/sel', todo, () => { const f = chrome.scripting.executeScript.bind(chrome.scripting); chrome.scripting.executeScript = async o => { await new Promise(ok => setTimeout(ok, 900)); return f(o); }; });
  await pg.click('#tScholar'); await pega(pg, 'lo que pego yo');
  eq('lo pegado no lo pisa la selección de la página, que llega después', await queBusca(pg), ['lo que pego yo', false]);

  // ---- 10. La referencia, al momento; el PDF, después
  const g = ap;   // la pestaña de GPaper de antes
  const lee = await buscador(REV + '/lento'); if (await lee.isVisible('#bLeer')) await lee.click('#bLeer'); await lee.waitForSelector('#ficha:not([hidden])'); await esp(400);
  const t0 = Date.now(); await lee.click('#bGuardar'); const suyo = () => g.evaluate(() => { const p = db.papers.find(x => x.doi === '10.1234/lento'); return p && [$('#list').textContent.includes('Slow paper about exhibitions'), p.pdf?.name || '', p.notes.length]; });
  const pronto = await hasta(suyo), ms = Date.now() - t0;
  eq('la referencia sale en la lista sin esperar al PDF (que tarda 4 s)', [pronto, ms < 2500], [[true, '', 1], true]);
  eq('… y el PDF se le añade después, sin repetir el paper ni la nota del resumen', [await hasta(async () => (await suyo())?.[1] && suyo()), await g.evaluate(() => db.papers.filter(x => x.doi === '10.1234/lento').length)], [[true, 'García 2021 - Slow paper about exhibitions.pdf', 1], 1]);
  eq('… no queda nada esperando en la extensión', await hasta(async () => !(await sw.evaluate(async () => (await colaDe('main')).length))), true);
  eq('si lo borras mientras se baja el PDF, no vuelve', await g.evaluate(async () => { const j = {kind: 'web', id: 'borrado1', csl: {type: 'article-journal', title: 'Paper de paso'}}; await extLocal([{id: 'borrado1-r', pj: PJ.cur, j: {...j, parcial: true}, files: {}}]); trashPaper('borrado1'); await extLocal([{id: 'borrado1', pj: PJ.cur, j, files: {}}]); return db.papers.some(p => p.id === 'borrado1'); }), false);
  eq('«Deshacer» en el aviso, con el PDF ya puesto, quita el paper y no solo el PDF', await g.evaluate(async () => { const j = {kind: 'web', id: 'avisado1', csl: {type: 'article-journal', title: 'Paper avisado'}}, T = toast; let bt = null; toast = (t, b) => { bt ||= b; };
    await extLocal([{id: 'avisado1-r', pj: PJ.cur, j: {...j, parcial: true}, files: {}}]); await new Promise(r => setTimeout(r, 1700)); await extLocal([{id: 'avisado1', pj: PJ.cur, j: {...j, pdf: {name: 'a.pdf', key: 'w-avisado1'}}, files: {pdf: new Blob(['%PDF'])}}]); recFlush(); toast = T;
    const con = db.papers.find(p => p.id === 'avisado1')?.pdf?.name; bt.at(-1).fn(); return [con, db.papers.some(p => p.id === 'avisado1')]; }), ['a.pdf', false]);
  await esp(1700);   // para que el paso siguiente no se junte con este al deshacer
  eq('… ni si pulsas «Deshacer»', await g.evaluate(async () => { recFlush?.(); const j = {kind: 'web', id: 'deshecho1', csl: {type: 'article-journal', title: 'Paper deshecho'}}; await extLocal([{id: 'deshecho1-r', pj: PJ.cur, j: {...j, parcial: true}, files: {}}]); const a = db.papers.some(p => p.id === 'deshecho1'); await undo(); await extLocal([{id: 'deshecho1', pj: PJ.cur, j, files: {}}]); return [a, db.papers.some(p => p.title === 'Paper deshecho')]; }), [true, false]);
  eq('uno que ya tenías: el PDF va al tuyo, y lo que quites mientras se baja no vuelve', await g.evaluate(async () => { const j = {kind: 'web', id: 'otravez1', note: 'Una nota', csl: {type: 'article-journal', title: 'Slow paper about exhibitions', DOI: '10.1234/lento'}}, p = () => db.papers.find(x => x.doi === '10.1234/lento'), n = db.papers.length;
    await extLocal([{id: 'otravez1-r', pj: PJ.cur, j: {...j, parcial: true}, files: {}}]); const con = p().notes.length; p().notes = p().notes.filter(x => x.content !== 'Una nota'); await extLocal([{id: 'otravez1', pj: PJ.cur, j: {...j, pdf: {name: 'otro.pdf', key: 'w-otravez1'}}, files: {pdf: new Blob(['%PDF'])}}]);
    return [db.papers.length - n, con, p().notes.length, pdfsOf(p()).map(i => p()[pdfF(i)].name)]; }), [0, 2, 1, ['García 2021 - Slow paper about exhibitions.pdf', 'otro.pdf']]);
  await g.evaluate(() => { const f = extResumen; extResumen = () => { const r = f(); delete r.partes; return r; }; });
  await sw.evaluate(async () => { const j = {kind: 'web', id: 'viejo1', csl: {type: 'article-journal', title: 'Para un GPaper viejo'}}; await colaPon({id: 'viejo1-r', pj: 'main', j: {...j, parcial: true}, files: {}}); await colaEntrega(); }); await esp(1200);
  eq('a un GPaper anterior, que no sabe añadir el PDF después, no se le da a medias', [await g.evaluate(() => db.papers.some(p => p.id === 'viejo1')), await sw.evaluate(async () => { const n = (await colaDe('main')).length; await colaQuita(['viejo1-r']); return n; })], [false, 1]);
  await lee.art.close(); await lee.close();

  // ---- 11. Un PDF no es una página web, y lo oculto se dice
  const leida = async (u, ini) => { const p = await buscador(REV + u, () => esp(ini || 0)); if (await p.isVisible('#bLeer')) await p.click('#bLeer'); await p.waitForSelector('#ficha:not([hidden])'); await esp(600); const r = await p.evaluate(() => [$('fTipo').textContent, S.csl?.type || '', S.pag.pdf]); await p.art.close(); await p.close(); return r; };
  eq('el PDF que una revista enseña en un visor es un PDF', await leida('/ojs'), ['PDF', '', REV + '/descarga/7']);
  eq('… una entrada de blog con un PDF pequeño sigue siendo una web', (await leida('/blogpdf')).slice(0, 2), ['Página web', 'webpage']);
  eq('un PDF con el DOI en su dirección, sin respuesta de doi.org: artículo', await leida('/doi/pdf/10.1234/nohay', 1500), ['Artículo', 'article-journal', REV + '/doi/pdf/10.1234/nohay']);
  eq('una web oculta: la lista lo dice y la enseña; con PDF, sale siempre', await g.evaluate(async () => { db.settings.showWebs = false; const n = db.papers.length;
    await extLocal([{id: 'w1', pj: PJ.cur, j: {kind: 'web', id: 'web00001', csl: {type: 'webpage', title: 'Una web cualquiera'}}, files: {}}, {id: 'w2', pj: PJ.cur, j: {kind: 'web', id: 'web00002', csl: {type: 'webpage', title: 'Un paper mal leído'}, pdf: {name: 'paper.pdf', key: 'w-web00002'}}, files: {drive: true, pdf: new Blob(['%PDF'])}}]);
    const t = $('#list').textContent, r = [db.papers.length - n, t.includes('Una web cualquiera'), t.includes('Un paper mal leído'), $('#list .webhid span').textContent]; $('#list .webhid button').click(); return [...r, $('#list').textContent.includes('Una web cualquiera'), !!$('#list .webhid')]; }), [2, false, true, '🌐 1 página web oculta', true, false]);

  eq('de página web a artículo, por la ficha y por el editor: cambia el tipo, sale en la lista y la dirección no queda de revista', await g.evaluate(async () => { db.settings.showWebs = false; const r = [];
    for (const via of ['ficha', 'editor']) { const id = 'cambia' + via; await extLocal([{id, pj: PJ.cur, j: {kind: 'web', id, csl: {type: 'webpage', title: 'Mal leído ' + via, 'container-title': 'revistas.ejemplo.org'}}, files: {}}]); const antes = visible().some(p => p.id === id);
      if (via === 'ficha') rpEdSave({id, k: 'type', v0: 'web', v: 'articulo'}); else { openPaper(id); typeChange('articulo'); commit(); }
      const p = db.papers.find(x => x.id === id); r.push([antes, p.type, p.venue, $('#list').textContent.includes('Mal leído ' + via)]); } return r; }), [[false, 'articulo', '', true], [false, 'articulo', '', true]]);
  eq('capturas: ✕ en el editor y «Quitar la repetida», que deja la última', await g.evaluate(() => { const S = k => ({name: 'Captura 1 - X', key: k, pj: 'main', url: 'https://x.org/', at: ''}), p = db.papers.find(x => x.id === 'cambiaficha'); p.shots = [S('aaaa1'), S('aaaa2'), {...S('aaaa3'), name: 'Captura 2 - X'}];
    openPaper(p.id); const n = document.querySelectorAll('#dlg .shotrow [aria-label="Quitar esta captura del paper"], #dlg .shotrow [aria-label="Remove this capture from the paper"]').length; shotRepDel(p.id); const a = [p.shots.map(s => s.key), D.shots.map(s => s.key)]; shotDel(p.id, 'aaaa3'); commit(); return [n, ...a, db.papers.find(x => x.id === p.id).shots.map(s => s.key)]; }), [3, ['aaaa2', 'aaaa3'], ['aaaa2', 'aaaa3'], ['aaaa2']]);

  // ---- 12. La nota del resumen, una sola
  eq('notas de resumen repetidas: queda una, con su sección y las palabras clave', await g.evaluate(() => { const N = (id, sectionId, content, x) => ({id, sectionId, content, tpl: 't_abs', ...x}), una = notes => { const p = {notes}; absUne(p); return p.notes.map(n => [n.id, n.content]); };
    return [una([N('b', '', '**Resumen:** Uno, dos.\n**Palabras clave:** x; y'), N('a', 's1', '**Resumen:** Uno dos\n**Palabras clave:** ')]), una([N('a', '', '**Resumen:** Uno'), N('b', '', '**Resumen:** Uno\nLo mío')]).length, una([N('a', '', '**Resumen:** Uno'), N('b', '', '**Resumen:** Otro')]).length]; }),
    [[['a', '**Resumen:** Uno dos\n**Palabras clave:** x; y']], 2, 2]);
  eq('el mismo paper recogido en dos dispositivos: al sincronizar, una sola nota', await g.evaluate(() => { const de = sec => { const p = {id: 'pp1', sectionIds: sec ? ['s1'] : [], notes: []}; absNoteAdd(p, 'El resumen', ['a']); return p; }, m = syMerge({papers: [de(0)], sections: [{id: 's1', name: 'A'}], tags: []}, {papers: [de(1)], sections: [{id: 's1', name: 'A'}], tags: []}, null); return m.papers[0].notes.length; }), 1);
  eq('sin errores de JavaScript', errs, []);
  console.log(`\n${n - fallos} de ${n} pruebas bien.`); await ctx.close(); srv.close(); fs.rmSync(DIST, {recursive: true, force: true}); process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e, errs); process.exit(1); });

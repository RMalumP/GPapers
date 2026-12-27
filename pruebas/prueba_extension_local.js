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
  '/sel': '<p id="a">texto de la página</p>', '/marco': '<iframe src="/sel"></iframe>', '/campo': '<textarea id="a">texto de un campo</textarea>', '/clave': '<input type="password" id="a" value="secreto">'};

(async () => {
  execSync(`python3 ${path.join(RAIZ, 'navegador/empaquetar.py')} --salida ${DIST}`, {stdio: 'ignore'});
  const ext = path.join(DIST, 'chrome'); fs.mkdirSync(ext); execSync(`cd ${ext} && python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall('.')" ${path.join(DIST, 'gpapers-chrome.zip')}`);
  const srv = http.createServer((q, r) => { let f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith(path.sep)) f += 'index.html'; try { const b = fs.readFileSync(f); r.writeHead(200, {'content-type': tipos[path.extname(f)] || 'application/octet-stream'}); r.end(b); } catch (e) { r.writeHead(404); r.end(); } });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const LOC = `http://localhost:${srv.address().port}/`;
  const ctx = await chromium.launchPersistentContext('', {channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], locale: 'es-ES', viewport: {width: 1100, height: 800}, deviceScaleFactor: CAP ? 2 : 1});
  await ctx.route(/^https:\/\//, r => { const u = new URL(r.request().url());
    if (u.hostname === 'revista.ejemplo.org' && PAGS[u.pathname]) return r.fulfill({contentType: 'text/html; charset=utf-8', body: PAGS[u.pathname]});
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
  eq('sin errores de JavaScript', errs, []);
  console.log(`\n${n - fallos} de ${n} pruebas bien.`); await ctx.close(); srv.close(); fs.rmSync(DIST, {recursive: true, force: true}); process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e, errs); process.exit(1); });

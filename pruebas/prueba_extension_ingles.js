// v0.66.0: la extensión del navegador en inglés (1.10.0): la ventana, el menú del clic derecho, el icono, el idioma en ⚙ y navegador/conectar.html, en un
// Chromium en inglés.   node pruebas/prueba_extension_ingles.js [carpeta-de-capturas]
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), {execSync} = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), CAP = process.argv[2] || '', DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'gpexti-'));
let fallos = 0, n = 0; const errs = [], esp = ms => new Promise(r => setTimeout(r, ms));
const eq = (nombre, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fallos++; console.log((ok ? '  ok  ' : '  MAL ') + nombre + (ok ? '' : `\n        sale:   ${JSON.stringify(got)}\n        espera: ${JSON.stringify(want)}`)); };
const ARTI = '<!DOCTYPE html><html><head><title>Sueño</title><meta name="citation_title" content="Sueño y memoria"><meta name="citation_author" content="García, Ana"><meta name="citation_author" content="Smith, Bob"><meta name="citation_journal_title" content="Revista"><meta name="citation_publication_date" content="2021"><meta name="citation_doi" content="10.1234/uno"></head><body><h1>Sueño y memoria</h1></body></html>';
/* Lo que se ve en español en la página, sin lo que lleva translate="no" (tus datos) */
const espanol = p => p.evaluate(() => { const W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; let x; while (x = W.nextNode()) { const e = x.parentElement; if (e.closest('script,style,code,[translate="no"],[contenteditable],option')) continue; if (e.getClientRects().length && /[áéíóúñ¿¡]|(^|[ («])(el|los|las|una|que|para|con|guardar|página|buscar|ajustes)(?=[ ).,:…]|$)/i.test(x.data)) o.push(x.data.trim()); }
  for (const e of document.querySelectorAll('[title],[placeholder],[aria-label]')) if (!e.closest('[translate="no"]')) for (const a of ['title', 'placeholder', 'aria-label']) { const v = e.getAttribute(a); if (v && /[áéíóúñ¿¡]|(^| )(el|los|las|una|que|para|con|guardar|buscar)( |$)/i.test(v)) o.push(v); } return [...new Set(o)]; });
(async () => {
  execSync(`python3 ${path.join(RAIZ, 'navegador/empaquetar.py')} --salida ${DIST}`, {stdio: 'ignore'});
  const ext = path.join(DIST, 'chrome'); fs.mkdirSync(ext); execSync(`cd ${ext} && python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall('.')" ${path.join(DIST, 'gpapers-chrome.zip')}`);
  const loc = l => JSON.parse(fs.readFileSync(path.join(ext, '_locales', l, 'messages.json'), 'utf8')), man = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
  const pide = [...new Set([...JSON.stringify(man).matchAll(/__MSG_(\w+)__/g)].map(m => m[1]))].sort();
  eq('nombre y descripción de la extensión: cada idioma lleva todos los textos que pide el manifiesto', [man.default_locale, ...['en', 'es', 'ca', 'gl', 'eu'].map(l => pide.every(k => loc(l)[k]?.message))], ['en', true, true, true, true, true]);
  const ctx = await chromium.launchPersistentContext('', {channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--lang=en-US'], env: {...process.env, LANGUAGE: 'en_US', LANG: 'en_US.UTF-8'}, locale: 'en-US', viewport: {width: 1000, height: 800}, deviceScaleFactor: CAP ? 2 : 1});
  const tipos = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png'};
  await ctx.route(/^https:\/\//, r => { const u = new URL(r.request().url());
    if (u.hostname === 'revista.ejemplo.org') return r.fulfill({contentType: 'text/html; charset=utf-8', body: ARTI});
    if (u.hostname === 'gpaper.es' && u.pathname === '/versiones.json') return r.fulfill({headers: {'access-control-allow-origin': '*'}, contentType: 'application/json', body: '{"extension": "99.0.0"}'});
    if (u.hostname === 'gpaper.es') { const f = path.join(RAIZ, u.pathname); if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({contentType: (tipos[path.extname(f)] || 'text/plain') + '; charset=utf-8', body: fs.readFileSync(f)}); }
    return r.fulfill({status: 404, headers: {'access-control-allow-origin': '*'}, body: ''}); });
  ctx.on('page', p => p.on('pageerror', e => errs.push(p.url() + ': ' + e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  await sw.evaluate(() => idiomaListo); eq('el proceso de fondo, en inglés', await sw.evaluate(() => [uiEn(), tx('Guardar este artículo en GPaper')]), [true, 'Save this article to GPaper']);
  const a = await ctx.newPage(); await a.goto('https://revista.ejemplo.org/uno'); await esp(300);
  const t = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/uno'}))[0].id), p = await ctx.newPage(); await p.setViewportSize({width: 400, height: 600});
  const foto = async x => { if (CAP) await p.screenshot({path: path.join(CAP, `extension_${x}.png`)}); };
  await p.goto(`chrome-extension://${id}/popup.html?tab=${t}`); await p.waitForSelector('#leerB:not([hidden]), #ficha:not([hidden])');
  eq('la ventana, antes de leer', [await p.evaluate(() => document.documentElement.lang), await espanol(p)], ['en', []]);
  if (await p.isVisible('#bLeer')) await p.click('#bLeer'); await p.waitForSelector('#ficha:not([hidden])'); await esp(600);
  eq('un paper: en inglés, y su título sin tocar', [await p.textContent('#fTit'), await p.textContent('#bGuardar'), await espanol(p)], ['Sueño y memoria', 'Save to GPaper', []]); await foto('guardar');
  await p.click('#fEdD summary'); eq('corregir los datos', await espanol(p), []);
  await p.click('#tOtros'); await esp(200); eq('otros buscadores', await espanol(p), []); await foto('buscadores');
  await p.click('#tScholar'); await esp(200); eq('Scholar', await espanol(p), []);
  await p.click('#bAjustes'); await esp(300); await p.evaluate(() => document.querySelectorAll('#pAjustes details').forEach(d => d.open = true));
  eq('⚙: todo en inglés, con el idioma en automático', [await p.inputValue('#aIdi'), await espanol(p)], ['auto', []]); await foto('ajustes');
  eq('nada sin traducir', await p.evaluate(() => i18nMissing()), []);
  // El idioma se cambia en ⚙ y llega a la ventana y al proceso de fondo
  await Promise.all([p.waitForEvent('load'), p.selectOption('#aIdi', 'es')]); await esp(400);
  eq('⚙ → Español: la ventana y el proceso de fondo', [await p.evaluate(() => [isEn(), $('bAjustes').title]), await sw.evaluate(() => [uiEn(), tx('Guardar este artículo en GPaper')])], [[false, 'Ajustes'], [false, 'Guardar este artículo en GPaper']]);
  // La página para conectar con Google
  const c = await ctx.newPage(); await c.goto('https://gpaper.es/navegador/conectar.html'); await esp(400);
  eq('conectar.html', [await c.evaluate(() => document.documentElement.lang), await espanol(c)], ['en', []]); if (CAP) await c.screenshot({path: path.join(CAP, 'extension_conectar.png')});
  eq('sin errores de JavaScript', errs, []);
  console.log(`\n${n - fallos} de ${n} pruebas bien.`); await ctx.close(); fs.rmSync(DIST, {recursive: true, force: true}); process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e, errs); process.exit(1); });

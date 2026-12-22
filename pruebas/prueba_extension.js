// Pruebas de la extensión del navegador (navegador/): leer un paper, guardarlo con su PDF en un Google Drive simulado,
// buscar en Google Scholar y que GPaper lo recoja al sincronizar.   node pruebas/prueba_extension.js [carpeta-de-capturas]
// Todo lo de fuera (la revista, doi.org, CrossRef, Scholar, Google y Drive) está simulado: no hace falta conexión.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), {execSync} = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), CAP = process.argv[2] || '', DIST = fs.mkdtempSync(path.join(os.tmpdir(), 'gpext-'));
let fallos = 0, n = 0; const errs = [];
const eq = (nombre, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fallos++; console.log((ok ? '  ok  ' : '  MAL ') + nombre + (ok ? '' : `\n        sale:   ${JSON.stringify(got)}\n        espera: ${JSON.stringify(want)}`)); };

/* ---- Google Drive simulado (carpeta privada) ---- */
const STORE = new Map(); let SEQ = 1; const UPS = new Map();
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-upload-content-type', 'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE', 'access-control-expose-headers': 'Location'};
const meta = id => { const f = STORE.get(id); return {id, name: f.name, md5Checksum: require('crypto').createHash('md5').update(f.body).digest('hex'), modifiedTime: f.mt, size: String(f.body.length)}; };
const nuevo = (name, body) => { const id = 'f' + SEQ++; STORE.set(id, {name, body: Buffer.from(body), mt: new Date().toISOString()}); return id; };
const nombres = pre => [...STORE.values()].map(f => f.name).filter(x => x.startsWith(pre)).sort();
async function drive(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname, q = u.searchParams, ok = (j, h = {}) => route.fulfill({status: 200, headers: {...CORS, 'content-type': 'application/json', ...h}, body: JSON.stringify(j)});
  if (m === 'OPTIONS') return route.fulfill({status: 204, headers: CORS});
  if (m === 'PUT' && q.get('upload_id')) { const up = UPS.get(q.get('upload_id')); const id = nuevo(up.name, req.postDataBuffer()); return ok(meta(id)); }
  if (req.headers().authorization !== 'Bearer tok') return route.fulfill({status: 401, headers: CORS, body: '{}'});
  if (m === 'GET' && p === '/drive/v3/files') {
    const qs = q.get('q') || '', ts = [...qs.matchAll(/name (=|contains) '([^']*)'/g)];
    return ok({files: [...STORE.keys()].filter(id => !ts.length || ts.some(([, o, v]) => o === '=' ? STORE.get(id).name === v : STORE.get(id).name.includes(v))).map(meta)});
  }
  if (m === 'GET' && p.startsWith('/drive/v3/files/') && q.get('alt') === 'media') { const f = STORE.get(p.split('/').pop()); return f ? route.fulfill({status: 200, headers: CORS, body: f.gz ? require('zlib').gzipSync(f.body) : f.body}) : route.fulfill({status: 404, headers: CORS, body: '{}'}); }
  if (q.get('uploadType') === 'resumable') { const md = JSON.parse(req.postData() || '{}'), k = String(SEQ++); UPS.set(k, md); return ok({}, {location: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=' + k}); }
  if (m === 'POST' && p === '/upload/drive/v3/files') {
    const bd = req.headers()['content-type'].split('boundary=')[1], raw = req.postDataBuffer().toString('latin1'), parts = raw.split('--' + bd).filter(x => x.includes('\r\n\r\n')).map(x => x.split('\r\n\r\n').slice(1).join('\r\n\r\n'));
    const md = JSON.parse(parts[0].trim()), body = parts[1].replace(/\r\n$/, ''); return ok(meta(nuevo(md.name, Buffer.from(body, 'latin1'))));
  }
  if (m === 'PATCH' && q.get('uploadType') === 'media') { const id = p.split('/').pop(), f = STORE.get(id); if (!f) return route.fulfill({status: 404, headers: CORS, body: '{}'}); f.body = req.postDataBuffer(); f.mt = new Date().toISOString(); return ok(meta(id)); }
  if (m === 'DELETE') { STORE.delete(p.split('/').pop()); return route.fulfill({status: 204, headers: CORS}); }
  return route.fulfill({status: 404, headers: CORS, body: '{}'});
}
const GIS = `window.google = {accounts: {oauth2: {initTokenClient: c => ({requestAccessToken: o => { window.__pedido = c.client_id; setTimeout(() => c.callback({access_token: 'tok', expires_in: 3600}), 5); }})}}};`;

/* ---- La revista, doi.org, CrossRef y Google Scholar simulados ---- */
const ARTICULO = `<!DOCTYPE html><html lang="en"><head><title>Memory and sleep | Revista</title>
<meta name="citation_title" content="Memory consolidation during sleep"><meta name="citation_author" content="García, Ana"><meta name="citation_author" content="Bob Smith">
<meta name="citation_publication_date" content="2021/03/15"><meta name="citation_journal_title" content="Journal of Sleep Research"><meta name="citation_volume" content="30">
<meta name="citation_issue" content="2"><meta name="citation_firstpage" content="101"><meta name="citation_lastpage" content="118"><meta name="citation_doi" content="10.1234/jsr.2021.77">
<meta name="citation_pdf_url" content="https://revista.ejemplo.org/articulo.pdf"><meta name="citation_abstract" content="We study how sleep consolidates memory."><meta name="citation_keywords" content="sleep; memory consolidation"><meta name="citation_keywords" content="Sleep"></head>
<body><h1>Memory consolidation during sleep</h1><p>References</p><ol><li>Walker M. Why we sleep. <a href="https://doi.org/10.5555/walker.2017">https://doi.org/10.5555/walker.2017</a></li><li>Stickgold R. Sleep-dependent memory. doi:10.5555/stick.2005.</li></ol></body></html>`;
const LISTA = `<!DOCTYPE html><html><head><title>Resultados</title></head><body><ul><li>Primer resultado <a href="https://doi.org/10.5555/uno">doi</a></li><li>Segundo resultado <a href="https://doi.org/10.5555/dos">doi</a></li></ul></body></html>`;
const SINPDF = `<!DOCTYPE html><html><head><title>Stickgold</title><meta name="citation_title" content="Sleep-dependent memory consolidation"><meta name="citation_author" content="Stickgold, Robert"><meta name="citation_doi" content="10.5555/stick.2005"></head><body><h1>Sleep-dependent memory consolidation</h1></body></html>`;
const BLOG = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cómo dormir mejor | Blog del sueño</title><meta property="og:title" content="Cómo dormir mejor"><meta property="og:site_name" content="Blog del sueño"><meta name="author" content="Laura Sanz"><link rel="stylesheet" href="https://cdn.ejemplo.net/estilo.css"><style>article h1{color:#123456}</style><script>window.gpMalo = 1</script></head><body><header style="position:fixed;top:0;left:0;right:0;height:40px;background:#c33">Menú</header><nav><a href="/">Inicio</a> · Menú del blog</nav><article><h1>Cómo dormir mejor</h1><p>Consejos para descansar mejor cada noche: acostarse a la misma hora, evitar las pantallas una hora antes y mantener el dormitorio fresco y oscuro.</p><h2>La luz por la mañana</h2><p>Salir a la luz del día al despertar ayuda a ajustar el reloj interno, según varios estudios sobre los ritmos circadianos y el sueño.</p><ul><li>Café solo por la mañana</li><li>Cenar ligero</li></ul><p><img src="/blog/foto.png" alt="Foto del dormitorio" onerror="window.gpMalo = 2"></p><p><a href="javascript:alert(1)" onclick="alert(2)">Enlace raro</a> <input id="gpIn" value=""></p></article><aside>Anuncio que no debe salir</aside><div style="height:2600px;background:linear-gradient(#fff,#9cf)"></div><p>Fin.</p></body></html>`;
const RETR = `<!DOCTYPE html><html><head><title>Walker</title><meta name="citation_title" content="Why we sleep"><meta name="citation_author" content="Walker, Matthew"><meta name="citation_doi" content="10.5555/walker.2017"></head><body><h1>Why we sleep</h1></body></html>`;
const BIB2 = `@article{alba2015,\n  title={Siesta y memoria},\n  author={Alba, Eva},\n  year={2015},\n  journal={Revista del Sueño}\n}\n\n@article{bravo2016,\n  title={Ritmos circadianos},\n  author={Bravo, Iker},\n  year={2016},\n  journal={Cronobiología}\n}\n`;
const RIS = `TY  - JOUR\nTI  - Dreams and memory\nAU  - Soto, Luis\nPY  - 2018\nJO  - Sleep Medicine\nER  - \n`;
const CSL = {'10.1234/jsr.2021.77': {type: 'article-journal', title: 'Memory consolidation during sleep', author: [{family: 'García', given: 'Ana'}, {family: 'Smith', given: 'Bob'}], issued: {'date-parts': [[2021, 3, 15]]}, 'container-title': 'Journal of Sleep Research', volume: '30', issue: '2', page: '101-118', DOI: '10.1234/JSR.2021.77', publisher: 'Wiley'},
  '10.5555/walker.2017': {type: 'book', title: 'Why we sleep', author: [{family: 'Walker', given: 'Matthew'}], issued: {'date-parts': [[2017]]}, publisher: 'Scribner', DOI: '10.5555/walker.2017'},
  '10.5555/stick.2005': {type: 'article-journal', title: 'Sleep-dependent memory consolidation', author: [{family: 'Stickgold', given: 'Robert'}], issued: {'date-parts': [[2005]]}, 'container-title': 'Nature', DOI: '10.5555/stick.2005'},
  '10.5555/neuro.2019': {type: 'article-journal', title: 'Neural replay in hippocampus', author: [{family: 'Lee', given: 'Kim'}], issued: {'date-parts': [[2019]]}, 'container-title': 'Neuron', DOI: '10.5555/neuro.2019'}};
const GS_HTML = `<html><body><div id="gs_ab_md"><div class="gs_ab_mdw">Aproximadamente 2 resultados (0,05 s)</div></div><div id="gs_res_ccl_mid">
<div class="gs_r gs_or gs_scl" data-cid="CID1"><div class="gs_ggs gs_fl"><div class="gs_ggsd"><div class="gs_or_ggsm"><a href="https://repo.ejemplo.org/neuro.pdf"><span class="gs_ctg2">[PDF]</span> ejemplo.org</a></div><div class="gs_or_ggsm"><a href="https://biblioteca.uni.es/findit?id=1">Find it@Mi Universidad</a></div></div></div>
<div class="gs_ri"><h3 class="gs_rt"><a id="CID1" href="https://revista.ejemplo.org/neuro">Neural replay in hippocampus</a></h3><div class="gs_a">K Lee, J Park - Neuron, 2019 - cell.com</div><div class="gs_rs">Replay of place cell sequences during sleep…</div>
<div class="gs_fl gs_flb"><a href="javascript:void(0)" class="gs_or_sav">Guardar</a><a href="javascript:void(0)" class="gs_or_cit">Citar</a><a href="/scholar?cites=111&as_sdt=2005&sciodt=0,5&hl=es">Citado por 250</a><a href="/scholar?q=related:CID1:scholar.google.com/&hl=es">Artículos relacionados</a><a href="/scholar?cluster=111&hl=es">Las 4 versiones</a></div></div></div>
<div class="gs_r gs_or gs_scl" data-cid="CID2"><div class="gs_ri"><h3 class="gs_rt"><span class="gs_ctc"><span class="gs_ct1">[LIBRO]</span></span> <a id="CID2" href="https://libros.ejemplo.org/suenos">El libro de los sueños</a></h3><div class="gs_a">M Pérez - 2010 - Editorial Ejemplo</div><div class="gs_rs">Un libro.</div>
<div class="gs_fl gs_flb"><a class="gs_or_cit">Citar</a></div></div></div></div><div id="gs_n"><table><tr><td><a href="/scholar?start=10&q=x">Siguiente</a></td></tr></table></div></body></html>`;
const GS_CITA = cid => `<div id="gs_citt"><table><tr><th class="gs_cith">MLA</th><td><div class="gs_citr">Lee, K. "<i>Neural replay</i>." 2019.</div></td></tr><tr><th class="gs_cith">APA</th><td><div class="gs_citr">Lee, K. (2019). Neural replay. <i>Neuron</i>.</div></td></tr></table></div>
<div id="gs_citi"><a class="gs_citi" href="https://scholar.googleusercontent.com/scholar.bib?q=info:${cid}:scholar.google.com/&output=citation&hl=es">BibTeX</a><a class="gs_citi" href="https://scholar.googleusercontent.com/scholar.enw?q=info:${cid}">EndNote</a></div>`;
/* v1.6: listas de resultados de varias páginas (Scholar: 3 páginas de 2; «robot»: la 2.ª pide el captcha) y PubMed (2 páginas) */
const GS_PAG = (q, start) => { const p = start / 10 + 1, R = {1: [['M1', 'Siesta y aprendizaje motor', 'A Rata, B Soto - Sleep, 2015 - academic.oup.com', 'https://revista.ejemplo.org/siesta'], ['M2', 'Dormir poco y la memoria', 'C Díaz - 2016 - Editorial Ejemplo', 'https://revista.ejemplo.org/dormir']],
  2: [['M3', 'Sueños lúcidos y memoria', 'D Mora - Dreaming, 2017', 'https://doi.org/10.5555/lucid.2017'], ['M4', 'Ritmo circadiano en ratas', 'E Gil, F Paz - Chronobiology, 2018', 'https://revista.ejemplo.org/ratas']],
  3: [['M5', 'El sueño en adolescentes', 'G Ruiz - 2019', 'https://revista.ejemplo.org/adol'], ['M6', 'Memoria y siesta en mayores', 'H Vela - Gerontology, 2020', 'https://revista.ejemplo.org/mayores']]}[p] || [];
  return `<html><head><meta charset="utf-8"></head><body><div id="gs_ab_md">Unos 6 resultados</div><div id="gs_res_ccl_mid">${R.map(([c, t, a, u]) => `<div class="gs_r gs_or gs_scl" data-cid="${c}"><div class="gs_ri"><h3 class="gs_rt"><a id="${c}" href="${u}">${t}</a></h3><div class="gs_a">${a}</div><div class="gs_fl gs_flb"><a class="gs_or_cit">Citar</a></div></div></div>`).join('')}</div>${p < 3 ? `<div id="gs_n"><table><tr><td><a href="/scholar?start=${start + 10}&q=${q}&hl=es">Siguiente</a></td></tr></table></div>` : ''}</body></html>`; };
const PM_PAG = p => `<html><body><div class="results-amount">4 results</div>${(p === 1 ? [['111', 'Sleep spindles'], ['222', 'REM and emotion']] : [['333', 'Naps in children'], ['444', 'Insomnia therapy']]).map(([id, t]) => `<article class="full-docsum"><a class="docsum-title" href="/${id}/">${t}</a><span class="full-authors">Smith JA, Lee K.</span><span class="full-journal-citation">Sleep Med. 2020 Jan;12:1-5. doi: 10.5555/pm${id}.</span><span class="docsum-pmid">${id}</span></article>`).join('')}${p === 1 ? '<button class="next-page-btn" data-next-page-url="/?term=sleep&page=2">Next</button>' : ''}</body></html>`;
const BIB = `@book{perez2010libro,\n  title={El libro de los sue{\\~n}os},\n  author={P{\\'e}rez, Mar{\\'\\i}a},\n  year={2010},\n  publisher={Editorial Ejemplo}\n}`;
const PDF = fs.readFileSync(path.join(__dirname, 'prueba.pdf'));
const tipos = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.pdf': 'application/pdf', '.mjs': 'text/javascript', '.wasm': 'application/wasm'};
async function rutas(ctx) {
  await ctx.route('https://www.googleapis.com/**', drive);
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({contentType: 'text/javascript', body: GIS}));
  await ctx.route('https://rmalump.github.io/GPapers/**', r => { const f = path.join(RAIZ, decodeURIComponent(new URL(r.request().url()).pathname.replace('/GPapers/', '')) || 'index.html'); try { r.fulfill({status: 200, contentType: tipos[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f)}); } catch (e) { r.fulfill({status: 404, body: ''}); } });
  await ctx.route('https://gpaper.es/**', r => { const f = path.join(RAIZ, decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\//, '')) || 'index.html'); try { r.fulfill({status: 200, contentType: tipos[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f)}); } catch (e) { r.fulfill({status: 404, body: ''}); } });
  await ctx.route('https://revista.ejemplo.org/**', r => { const p = new URL(r.request().url()).pathname; r.fulfill(p.endsWith('.pdf') ? {contentType: 'application/pdf', body: PDF} : p.endsWith('.bib') ? {contentType: 'text/plain', body: BIB2} : p.endsWith('.ris') ? {contentType: 'text/plain', body: RIS} : {contentType: 'text/html', body: {'/lista': LISTA, '/sinpdf': SINPDF, '/retractado': RETR, '/blog/dormir': BLOG}[p] || ARTICULO}); });
  await ctx.route('https://revista.ejemplo.org/blog/foto.png', r => r.fulfill({contentType: 'image/png', body: fs.readFileSync(path.join(__dirname, 'img_prueba.png'))}));
  await ctx.route('https://cdn.ejemplo.net/**', r => r.fulfill({contentType: 'text/css', body: '.gp-cdn{font-weight:bold} body{background:url(fondo.png)}'}));
  await ctx.route('https://repo.ejemplo.org/**', r => r.fulfill({contentType: 'application/pdf', body: PDF}));
  await ctx.route('https://doi.org/**', r => { const d = decodeURIComponent(new URL(r.request().url()).pathname.slice(1)).toLowerCase(), ac = r.request().headers().accept || '';
    if (/x-bibliography/.test(ac) && CSL[d]) return r.fulfill({status: 200, headers: CORS, contentType: 'text/plain', body: `Cita de ${d} en ${ac.match(/style=([\w-]+)/)[1]}`});
    r.fulfill(CSL[d] ? {status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(CSL[d])} : {status: 404, headers: CORS, body: ''}); });
  await ctx.route('https://api.crossref.org/**', r => { const u = new URL(r.request().url()), q = u.searchParams.get('query.bibliographic') || '';
    if (u.searchParams.get('filter')) return r.fulfill({headers: CORS, contentType: 'application/json', body: JSON.stringify({message: {items: [{DOI: '10.5555/UNO', title: ['Primer artículo de la lista'], author: [{family: 'Ruiz'}, {family: 'Gil'}], issued: {'date-parts': [[2020]]}}, {DOI: '10.5555/dos', title: ['Segundo artículo'], author: [{family: 'Mora'}], issued: {'date-parts': [[2021]]}}]}})});
    r.fulfill({headers: CORS, contentType: 'application/json', body: JSON.stringify({message: {items: /Neural replay/.test(q) ? [{DOI: '10.5555/neuro.2019', title: ['Neural replay in hippocampus']}] : [{DOI: '10.9999/otro', title: ['Algo distinto']}]}})}); });
  await ctx.route('https://pubmed.ncbi.nlm.nih.gov/**', r => { const u = new URL(r.request().url()); r.fulfill({contentType: 'text/html', body: PM_PAG(+(u.searchParams.get('page') || 1))}); });
  await ctx.route('https://scholar.google.com/**', r => { const u = new URL(r.request().url()), q = u.searchParams.get('q') || '', st = +(u.searchParams.get('start') || 0);
    if (/^(multi|robot1)$/.test(q)) return r.fulfill({contentType: 'text/html', body: q === 'robot1' && st ? '<html><body><div id="gs_captcha_ccl">Nuestros sistemas han detectado tráfico inusual</div></body></html>' : GS_PAG(q, st)});
    r.fulfill({contentType: 'text/html', body: u.searchParams.get('output') === 'cite' ? GS_CITA(u.searchParams.get('q').split(':')[1]) : u.searchParams.get('q') === 'robot' ? '<div id="gs_captcha_ccl">captcha</div>' : GS_HTML}); });
  await ctx.route('https://api.openalex.org/**', r => { const pa = decodeURIComponent(new URL(r.request().url()).pathname);
    if (pa.startsWith('/works/doi:')) { const d = pa.slice(11).toLowerCase(); return r.fulfill({headers: CORS, contentType: 'application/json', body: JSON.stringify({is_retracted: d === '10.5555/walker.2017', best_oa_location: d === '10.5555/stick.2005' ? {pdf_url: 'https://repo.ejemplo.org/stick.pdf'} : null, locations: []})}); }
    r.fulfill({headers: CORS, contentType: 'application/json', body: JSON.stringify({meta: {count: 1}, results: [{id: 'https://openalex.org/W1', display_name: 'Sleep-dependent memory consolidation', authorships: [{author: {display_name: 'Robert Stickgold'}}], publication_year: 2005, primary_location: {source: {display_name: 'Nature'}}, doi: 'https://doi.org/10.5555/stick.2005', cited_by_count: 3000, best_oa_location: {pdf_url: 'https://repo.ejemplo.org/stick.pdf'}}]})}); });
  await ctx.route('https://eutils.ncbi.nlm.nih.gov/**', r => { const u = r.request().url(); r.fulfill({headers: CORS, contentType: 'application/json', body: JSON.stringify(/esearch/.test(u) ? {esearchresult: {count: '1', idlist: ['123']}} : {result: {'123': {uid: '123', title: 'Sleep and memory in humans.', authors: [{name: 'Doe J'}], fulljournalname: 'Sleep', pubdate: '2020 Jan', articleids: [{idtype: 'doi', value: '10.5555/doe.2020'}]}}})}); });
  await ctx.route('https://scholar.googleusercontent.com/**', r => r.fulfill({contentType: 'text/plain', body: BIB}));
}

(async () => {
  execSync(`python3 ${path.join(RAIZ, 'navegador/empaquetar.py')} --salida ${DIST}`, {stdio: 'ignore'});
  const ext = path.join(DIST, 'chrome'); fs.mkdirSync(ext); execSync(`cd ${ext} && python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall('.')" ${path.join(DIST, 'gpapers-chrome.zip')}`);
  eq('se hacen el .zip de Chrome y el .xpi de Firefox', fs.readdirSync(DIST).filter(f => /\./.test(f)).sort(), ['gpapers-chrome.zip', 'gpapers-firefox.xpi']);
  const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'))), mff = JSON.parse(execSync(`python3 -c "import zipfile,sys; print(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())" ${path.join(DIST, 'gpapers-firefox.xpi')}`).toString());
  eq('manifiestos: Chrome con service worker y clave fija; Firefox con scripts e id', [mf.manifest_version, mf.background.service_worker, !!mf.key, mff.background.scripts, mff.browser_specific_settings.gecko.id, 'key' in mff], [3, 'fondo.js', true, ['i18n.js', 'i18n-en.js', 'idioma.js', 'comun.js', 'motor.js', 'captura.js', 'fondo.js'], 'gpapers@rmalump.github.io', false]);

  const ctx = await chromium.launchPersistentContext('', {channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], locale: 'es-ES', viewport: {width: 1100, height: 800}, deviceScaleFactor: CAP ? 2 : 1});
  await rutas(ctx);
  ctx.on('page', p => { p.on('pageerror', e => errs.push(p.url() + ': ' + e.message)); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2];
  eq('la extensión se carga con el identificador fijo', id, 'nhbadmkaafllgfbjnkbabkkjflgpjoob');
  await sw.evaluate(() => chrome.storage.local.set({srv: ''}));   // casi todo, sin servidor de sesión (la ventanita conectar.html); el servidor, en su apartado al final

  // ---- 1. Página de un artículo: datos, DOI y PDF
  const art = await ctx.newPage(); await art.goto('https://revista.ejemplo.org/articulo/77'); await art.waitForTimeout(600);
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/*'}))[0].id);
  eq('de entrada no lee la página sola (el icono no cambia)', await sw.evaluate(t => chrome.action.getBadgeText({tabId: t}), tabId), '');
  let pop = await ctx.newPage(); await pop.setViewportSize({width: 400, height: 600});
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#leerB:not([hidden])');
  eq('… y la ventana ofrece «📄 Leer esta página»', await pop.evaluate(() => [$('cargando').hidden, $('ficha').hidden, $('bLeer').textContent, $('aAuto').checked]), [true, true, '📄 Leer esta página', false]);
  await pop.click('#bLeer'); await pop.waitForSelector('#ficha:not([hidden])'); await pop.waitForTimeout(500);
  eq('lee título, autores, año, revista y DOI', await pop.evaluate(() => [$('fTit').textContent, $('fAut').textContent, $('fRev').textContent, $('fTipo').textContent, $('fDoi').textContent.includes('10.1234/jsr.2021.77')]),
    ['Memory consolidation during sleep', 'García y Smith (2021)', 'Journal of Sleep Research, vol. 30, n.º 2, pp. 101-118', 'Artículo', true]);
  eq('ve el PDF (marcado) y los otros DOI de la página', await pop.evaluate(() => [!$('fPdfF').hidden, $('fPdf').checked, $('fPdfN').textContent, $('otrosT').textContent]), [true, true, 'revista.ejemplo.org', 'Otros 2 DOI en esta página']);
  await pop.click('#bAjustes'); await pop.check('#aAuto'); await pop.click('#bVolver');
  await art.reload(); await art.waitForTimeout(600);
  eq('con «leer sin pulsar» en ⚙, el icono se enciende y dice el tipo (ART: artículo)', await sw.evaluate(async t => [await chrome.action.getBadgeText({tabId: t}), await chrome.action.getTitle({tabId: t})], tabId), ['ART', 'Guardar este artículo en GPaper']);
  eq('sin conectar, avisa y ofrece conectar', await pop.evaluate(() => [!$('aviso').hidden, $('aviso').textContent.includes('Conectar')]), [true, true]);
  await pop.evaluate(() => { window.__cb = []; navigator.clipboard.writeText = t => (window.__cb.push(t), Promise.resolve()); navigator.clipboard.write = async L => { window.__cbH = await (await L[0].getType('text/html')).text(); window.__cb.push(await (await L[0].getType('text/plain')).text()); }; });
  await pop.selectOption('#fEst', 'vancouver'); await pop.click('#bCopiar'); await pop.waitForFunction(() => window.__cb.length);
  eq('📋 Copiar cita en el estilo elegido (con el motor de GPaper)', await pop.evaluate(() => [window.__cb[0], $('bCopiar').textContent]), ['García A, Smith B. Memory consolidation during sleep. Journal of Sleep Research [Internet]. 2021 mar;30(2):101-118. Disponible en: https://doi.org/10.1234/jsr.2021.77', '✓ Copiada']);
  await pop.selectOption('#fEst', 'apa');
  if (CAP) await pop.screenshot({path: path.join(CAP, '1_guardar_paper.png')});
  await pop.click('#fNotaD summary'); await pop.fill('#fNota', 'Para el capítulo 2');
  const nPag = ctx.pages().length; await pop.click('#bGuardar'); await pop.waitForFunction(() => /Guardado/.test($('estado').textContent), null, {timeout: 15000});
  eq('sin Drive, guarda en este navegador (sin abrir ninguna ventana)', [(await pop.textContent('#estado')).includes('Guardado «Memory consolidation during sleep». Guardado en este navegador (sin Google Drive): GPaper lo recoge al abrirlo aquí.'), nombres('gpapers-web-').length, ctx.pages().length - nPag],
    [true, 0, 0]);
  eq('… y lo deja esperando en la extensión, con su PDF', await sw.evaluate(async () => (await colaDe('main')).map(x => [x.drive, x.j.csl.title, x.files.pdf.size > 0])), [[false, 'Memory consolidation during sleep', true]]);
  if (CAP) await pop.screenshot({path: path.join(CAP, '2_guardado_en_local.png')});
  const appL = await ctx.newPage(); appL.on('dialog', d => d.accept()); await appL.goto('https://rmalump.github.io/GPapers/index.html');
  await appL.waitForFunction(() => typeof db !== 'undefined' && db.papers.some(p => p.title === 'Memory consolidation during sleep'), null, {timeout: 15000}).catch(() => {});
  eq('GPaper abierto en este navegador lo recoge solo, con el PDF en su copia local', await appL.evaluate(async () => { const p = db.papers.find(x => x.title === 'Memory consolidation during sleep'); if (!p) return null; await new Promise(r => setTimeout(r, 300)); const f = await pdfKept(pdfKey(p.id, 1), p.pdf?.name); return [p.doi, p.pdf?.name, !!p.pdf?.from, f?.size, p.notes.map(n => n.content)]; }),
    ['10.1234/jsr.2021.77', 'García 2021 - Memory consolidation during sleep.pdf', false, PDF.length, ['Para el capítulo 2', '**Resumen:** We study how sleep consolidates memory.\n**Palabras clave:** sleep; memory consolidation']]);
  eq('… y la extensión lo da por entregado', await sw.evaluate(async () => (await colaDe('main')).length), 0);
  eq('con GPaper abierto, la ventana de la extensión ve sus proyectos aunque no haya Drive', await sw.evaluate(() => deApp({tipo: 'appResumen'}).then(r => r && [r.pj, r.proyectos.length > 0])), ['main', true]);
  await appL.close();
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#ficha:not([hidden])');
  const [ven] = await Promise.all([ctx.waitForEvent('page'), pop.click('#bCon')]);
  await ven.waitForLoadState(); await ven.waitForSelector('#entrar', {state: 'visible'});
  // gpaper.es (Cloudflare) quita «.html» de la dirección; en GitHub Actions la ventana puede llegar a la web de verdad: se compara sin «.html»
  eq('«Conectar» abre la ventanita de GPaper para entrar con Google', [new URL(ven.url()).pathname.replace(/\.html$/, ''), await ven.textContent('#entrar')], ['/navegador/conectar', 'Entrar con Google']);
  if (CAP) { await ven.setViewportSize({width: 440, height: 520}); await ven.screenshot({path: path.join(CAP, '2_entrar_con_google.png')}); }
  await ven.click('#entrar');
  await ven.waitForFunction(() => /Listo/.test(document.getElementById('est').textContent), null, {timeout: 8000}).catch(() => {});
  eq('al entrar, la extensión queda conectada', (await ven.textContent('#est').catch(() => '')).replace(/\s+/g, ' '), '✓ Listo. La extensión ya está conectada; puedes cerrar esta ventana.');
  await ven.close().catch(() => {});
  const pop2 = await ctx.newPage(); await pop2.setViewportSize({width: 400, height: 600});
  await pop2.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop2.waitForSelector('#ficha:not([hidden])'); await pop2.waitForTimeout(500);
  await pop2.click('#fNotaD summary'); await pop2.fill('#fNota', 'Para el capítulo 2');
  await pop2.click('#bGuardar'); await pop2.waitForFunction(() => /Guardado/.test($('estado').textContent), null, {timeout: 15000});
  eq('conectado, lo guarda en Drive (como siempre)', (await pop2.textContent('#estado')).includes('GPaper lo añade al sincronizar'), true);
  if (CAP) await pop2.screenshot({path: path.join(CAP, '3_guardado.png')});
  await pop.close().catch(() => {}); pop = pop2;
  const web = nombres('gpapers-web-'), pdfs = nombres('gpapers-pdf-w-');
  eq('en Drive: un archivo con el paper y el PDF aparte', [web.length, pdfs.length], [1, 1]);
  const J = JSON.parse([...STORE.values()].find(f => f.name === web[0]).body);
  eq('el archivo lleva la referencia (datos del DOI), la nota y el PDF', [J.app, J.kind, J.csl.title, J.csl.DOI, J.csl.publisher, J.csl.abstract, J.csl.keyword, J.note, J.pdf.name, J.pdf.key === 'w-' + J.id, pdfs[0] === 'gpapers-pdf-w-' + J.id],
    ['gpapers', 'web', 'Memory consolidation during sleep', '10.1234/jsr.2021.77', 'Wiley', 'We study how sleep consolidates memory.', 'sleep; memory consolidation', 'Para el capítulo 2', 'García 2021 - Memory consolidation during sleep.pdf', true, true]);
  eq('el PDF se sube entero', Buffer.compare([...STORE.values()].find(f => f.name === pdfs[0]).body, PDF), 0);

  // ---- 2. Ya conectado: proyectos, secciones y «ya está»; guardar varios DOI de una lista
  nuevo('gpapers-projects.json', JSON.stringify({app: 'gpapers', idx: {projects: [{id: 'main', name: 'Tesis'}, {id: 'p2', name: 'Artículo'}], settings: {}}}));
  const snap = nuevo('gpapers-snap.json', JSON.stringify({app: 'gpapers', db: {papers: [{id: 'x1', title: 'Neural replay in hippocampus', doi: '10.5555/neuro.2019'}], sections: [{id: 's1', name: 'Capítulo 1'}, {id: 's2', name: 'Capítulo 2'}, {id: 's3', name: 'Apartado', parentId: 's1'}], tags: [{id: 't1', name: 'sueño'}]}, inc: []}));
  STORE.get(snap).gz = true;
  const lista = await ctx.newPage(); await lista.goto('https://revista.ejemplo.org/lista'); await lista.waitForTimeout(400);
  const tab2 = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/lista'}))[0].id);
  eq('en una lista de resultados, el icono dice cuántos DOI hay', await sw.evaluate(t => chrome.action.getBadgeText({tabId: t}), tab2), '2');
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tab2}`); await pop.waitForSelector('#res:not([hidden])');   // «leer sin pulsar» está encendido desde la sección 1 await pop.waitForTimeout(700);
  eq('conectado: lee los proyectos de Drive', await pop.evaluate(() => [$('aviso').hidden, [...$('pj').options].map(o => o.textContent)]), [true, ['Tesis', 'Artículo']]);
  eq('v1.6: una lista con DOI → la lista de resultados, todos marcados (sin la de «Otros DOI»)', await pop.evaluate(() => [$('nada').hidden, $('otros').hidden, $('resL').querySelectorAll('input:checked').length, $('bGuardar').textContent, $('bResRec').disabled, $('resDonde').contains($('fSec'))]), [true, true, 2, 'Llevar 2 a GPaper', true, true]);
  await pop.waitForFunction(() => /Primer artículo/.test($('resL').textContent));
  eq('cada DOI de la lista, con su título, autor y año (de CrossRef)', await pop.evaluate(() => [...$('resL').querySelectorAll('li label')].map(d => d.textContent)), ['Primer artículo de la listaRuiz, Gil · 2020 · 10.5555/uno', 'Segundo artículoMora · 2021 · 10.5555/dos']);
  CSL['10.5555/uno'] = {type: 'article-journal', title: 'Primero', DOI: '10.5555/uno'}; CSL['10.5555/dos'] = {type: 'article-journal', title: 'Segundo', DOI: '10.5555/dos'};
  await pop.click('#bGuardar'); await pop.waitForFunction(() => /Guardados 2/.test(document.getElementById('estado').textContent), null, {timeout: 6000}).catch(() => {});
  eq('guarda los dos con los datos de sus DOI', [await pop.textContent('#estado'), nombres('gpapers-web-').length], ['✓ Guardados 2 papers. GPaper los añade al sincronizar. Deshacer', 3]);
  eq('… y quedan como «llevados» (no se marcan otra vez)', await pop.evaluate(() => [$('resL').querySelectorAll('input:disabled').length, $('resL').textContent.includes('✓ llevado a GPaper'), $('bGuardar').disabled]), [2, true, true]);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#ficha:not([hidden])'); await pop.waitForTimeout(900);
  eq('con la biblioteca leída, ofrece sus secciones y etiquetas', await pop.evaluate(() => [[...$('fSec').options].map(o => o.textContent), [...$('fTagL').options].map(o => o.value)]), [['Sin sección', 'Capítulo 1', '\u00a0\u00a0\u00a0↳ Apartado', 'Capítulo 2'], ['sueño']]);


  // ---- 2b. Mejoras: ya en la biblioteca, PDF gratuito, retractados, proxy
  await art.reload(); await art.waitForTimeout(700);
  eq('el icono se pone ✓ si el paper ya está en tu biblioteca', await sw.evaluate(t => chrome.action.getBadgeText({tabId: t}), tabId), '✓');
  const sp = await ctx.newPage(); await sp.goto('https://revista.ejemplo.org/sinpdf'); await sp.waitForTimeout(500);
  const tabSp = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/sinpdf'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabSp}`); await pop.waitForFunction(() => !document.getElementById('fPdfF').hidden, null, {timeout: 6000}).catch(() => {});
  eq('la página no da PDF: busca uno gratuito (OpenAlex / Unpaywall)', await pop.evaluate(() => [$('fPdfN').textContent, $('fPdfN').title, $('fPdf').checked]), ['gratuito · repo.ejemplo.org', 'https://repo.ejemplo.org/stick.pdf', true]);
  const rp = await ctx.newPage(); await rp.goto('https://revista.ejemplo.org/retractado'); await rp.waitForTimeout(500);
  const tabRp = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/retractado'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabRp}`); await pop.waitForFunction(() => !document.getElementById('fRet').hidden, null, {timeout: 6000}).catch(() => {});
  const wR = nombres('gpapers-web-').length; let dlg = ''; pop.once('dialog', d => { dlg = d.message(); d.dismiss(); });
  await pop.click('#bGuardar'); await pop.waitForTimeout(400);
  eq('avisa si el paper está retractado y pregunta antes de guardarlo', [await pop.textContent('#fRet'), dlg.startsWith('⚠ Este paper está retractado'), nombres('gpapers-web-').length - wR], ['⚠ Retractado', true, 0]);
  await sw.evaluate(() => chrome.storage.local.set({proxy: 'https://proxy.uni.es/login?url='}));
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#ficha:not([hidden])'); await pop.waitForTimeout(400);
  await pop.evaluate(() => { window.close = () => {}; B.tabs.update = (i, o) => (window.__up = o.url, Promise.resolve()); });
  await pop.click('#bProxy');
  eq('🔓 abre la página con el proxy de la biblioteca', await pop.evaluate(() => window.__up), 'https://proxy.uni.es/login?url=https://revista.ejemplo.org/articulo/77');
  const pxy = await sw.evaluate(async t => { const L = [], o = chrome.tabs.create; chrome.tabs.create = x => (L.push(x.url), Promise.resolve({})); await alMenu({menuItemId: 'proxyEnl', linkUrl: 'https://revista.ejemplo.org/otro'}, {id: t, index: 0}); chrome.tabs.create = o; return L; }, tabId);
  eq('… y desde el clic derecho, un enlace', pxy, ['https://proxy.uni.es/login?url=https://revista.ejemplo.org/otro']);
  await sw.evaluate(() => chrome.storage.local.set({proxy: ''}));
  eq('reconoce el proxy de la biblioteca en las direcciones (EZproxy con «login?url=» y con el nombre reescrito)', await sw.evaluate(() => [proxyDe('https://ezproxy.uni.es/login?url=https://www.jstor.org/x'), proxyDe('https://www-sciencedirect-com.ezproxy.uni.es/science/article/1'), proxyDe('https://www.sciencedirect.com/science/article/1'), proxyDe('https://mi-blog-personal.wordpress.com/x'), conProxy('https://{host}.ezproxy.uni.es', 'https://www.science-direct.com/a?b=1')]),
    ['https://ezproxy.uni.es/login?url=', 'https://{host}.ezproxy.uni.es', '', '', 'https://www-science--direct-com.ezproxy.uni.es/a?b=1']);
  await sw.evaluate(() => chrome.storage.local.set({proxySug: 'https://ezproxy.uni.es/login?url='}));
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#pxAv:not([hidden])', {timeout: 4000}).catch(() => {});
  eq('… y la ventana pregunta si usarlo', await pop.textContent('#pxTxt'), '🔓 Has entrado por el proxy de tu biblioteca (ezproxy.uni.es). ¿Lo uso para el botón «Con la biblioteca»?');
  await pop.click('#pxSi'); await pop.waitForTimeout(200);
  eq('«Usarlo» lo guarda', await sw.evaluate(async () => (await chrome.storage.local.get(['proxy', 'proxySug']))), {proxy: 'https://ezproxy.uni.es/login?url=', proxySug: ''});
  await sw.evaluate(() => chrome.storage.local.set({proxy: ''}));
  await sp.close(); await rp.close();
  const blog = await ctx.newPage(); await blog.goto('https://revista.ejemplo.org/blog/dormir'); await blog.waitForTimeout(500);
  const tabBl = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/blog/dormir'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabBl}`); await pop.waitForSelector('#ficha:not([hidden])', {timeout: 5000}).catch(() => {});
  const hoyD = new Date(), hoyT = `${hoyD.getDate()}/${hoyD.getMonth() + 1}/${hoyD.getFullYear()}`, hoyIso = `${hoyD.getFullYear()}-${String(hoyD.getMonth() + 1).padStart(2, '0')}-${String(hoyD.getDate()).padStart(2, '0')}`;
  eq('una web cualquiera: lista para guardar como página web, con su dirección y la fecha de consulta', await pop.evaluate(() => [$('fTipo').textContent, $('fTit').textContent, $('fRev').textContent, $('fDoi').textContent, !$('bApunta').hidden]), ['Página web', 'Cómo dormir mejor', 'Blog del sueño · Consultada el ' + hoyT, 'revista.ejemplo.org/blog/dormir', true]);
  eq('en una web, las casillas «📸 Guardar una captura» y «🌐 Guardar el HTML» salen marcadas', await pop.evaluate(() => [!$('fCapF').hidden, $('fCap').checked, !$('fHtmlF').hidden, $('fHtml').checked]), [true, true, true, true]);
  await blog.evaluate(() => { document.getElementById('gpIn').value = 'escrito a mano'; });
  await pop.click('#bApunta'); await pop.waitForTimeout(300);
  await pop.waitForFunction(() => !document.getElementById('fTagsF').hidden, null, {timeout: 5000}).catch(() => {});
  await pop.fill('#fTagI', 'Sueño'); await pop.press('#fTagI', 'Enter'); await pop.fill('#fTagI', 'divulgación'); await pop.press('#fTagI', 'Enter');
  eq('varias etiquetas: la tuya (aunque cambie la mayúscula) y una nueva', await pop.evaluate(() => [...document.querySelectorAll('#fTags .tg')].map(e => [e.firstChild.textContent, e.classList.contains('nueva')])), [['sueño', false], ['divulgación', true]]);
  if (CAP) await pop.screenshot({path: path.join(CAP, '7_pagina_web.png')});
  await pop.click('#bGuardar'); await pop.waitForFunction(() => /Guardado/.test(document.getElementById('estado').textContent), null, {timeout: 15000}).catch(() => {});
  const Jw = JSON.parse([...STORE.values()].filter(f => f.name.startsWith('gpapers-web-')).map(f => f.body.toString()).find(t => t.includes('Cómo dormir mejor')) || '{}');
  eq('… y se guarda con la dirección y la fecha de consulta', [Jw.csl?.type, Jw.csl?.URL, JSON.stringify(Jw.csl?.accessed?.['date-parts']?.[0]), Jw.csl?.author?.[0]?.literal || Jw.csl?.author?.[0]?.family], ['webpage', 'https://revista.ejemplo.org/blog/dormir', JSON.stringify([hoyD.getFullYear(), hoyD.getMonth() + 1, hoyD.getDate()]), 'Sanz']);
  eq('… con sus etiquetas (las tuyas por id y las nuevas por nombre)', [Jw.tags?.length, Jw.tag === Jw.tags?.[0], Jw.tagsNew], [1, true, ['divulgación']]);
  const cuerpo = n => [...STORE.values()].find(f => f.name === n)?.body || Buffer.alloc(0), pngW = cuerpo(`gpapers-shot-${Jw.shot?.key}.png`), pdfW = cuerpo(`gpapers-shot-${Jw.shot?.key}.pdf`);
  eq('… con la captura de la página entera aparte (no como PDF del paper): PNG y PDF en Drive y una miniatura', [Jw.shot?.name, pngW.subarray(1, 4).toString(), pdfW.subarray(0, 5).toString(), Jw.pdf, /^data:image\/jpeg;base64,/.test(Jw.img || '')],
    [`Captura ${hoyD.getDate()}-${hoyD.getMonth() + 1}-${hoyD.getFullYear()} - Cómo dormir mejor`, 'PNG', '%PDF-', {name: 'Sanz - Cómo dormir mejor (web para leer).epub', key: Jw.pdf?.key, size: Jw.pdf?.size}, true]);
  const epW = cuerpo(`gpapers-pdf-${Jw.pdf?.key}`), epT = epW.toString('utf8');
  eq('… y la versión para leer: un EPUB con el texto del artículo, sin menús ni anuncios', [epW.subarray(0, 4).toString('latin1'), epT.slice(30, 58), epT.includes('<h2>La luz por la mañana</h2>'), epT.includes('<li>Cenar ligero</li>'), epT.includes('Anuncio'), epT.includes('Menú del blog')], ['PK\u0003\u0004', 'mimetypeapplication/epub+zip', true, true, false, false]);
  eq('… la captura tiene la página entera (más alta que la ventana) y la página queda como estaba', [pngW.readUInt32BE(20) > 1500, await blog.evaluate(() => [scrollY, !!document.getElementById('gp-cap-estilo'), !!window.__gpCap])], [true, [0, false, false]]);
  if (CAP) fs.writeFileSync(path.join(CAP, '9_captura_web.png'), pngW);
  const htW = cuerpo(`gpapers-shot-${Jw.shot?.key}.html`).toString('utf8');
  eq('… y el HTML de la página en un solo archivo: con el texto, los estilos (también los de otro sitio) y la imagen dentro, sin scripts', [Jw.shot?.f, htW.startsWith('<!DOCTYPE html>'), htW.includes('<h2>La luz por la mañana</h2>'), htW.includes('.gp-cdn'), htW.includes('url("https://cdn.ejemplo.net/fondo.png")'), htW.includes('#123456') || htW.includes('rgb(18, 52, 86)'), /<img src="data:image\/png;base64,[^"]+" alt="Foto del dormitorio">/.test(htW), htW.includes('value="escrito a mano"')],
    [['png', 'pdf', 'html'], true, true, true, true, true, true, true]);
  eq('… sin nada que se ejecute (scripts, onerror, javascript:) y con una política que lo impide', [/<script/i.test(htW), /onerror|onclick|javascript:/i.test(htW), htW.includes("script-src 'none'")], [false, false, true]);
  // la captura sola, enlazada a un paper que ya está en GPaper
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabBl}`); await pop.waitForSelector('#ficha:not([hidden])', {timeout: 5000}).catch(() => {});
  await pop.waitForFunction(() => !document.getElementById('fModo').hidden, null, {timeout: 5000}).catch(() => {});
  eq('en una web: elegir entre nueva referencia o solo la captura (de entrada, nueva)', await pop.evaluate(() => [$('mNueva').checked, $('fEnlF').hidden, $('bGuardar').textContent]), [true, true, 'Guardar en GPaper']);
  await pop.click('#mCaptura');
  eq('«Solo la captura»: se elige el paper de GPaper (lista con los títulos)', await pop.evaluate(() => [!$('fEnlF').hidden, [...$('fEnlL').options].some(o => o.value === 'Memory consolidation during sleep')]), [true, true]);
  await pop.fill('#fEnl', 'Memory consolidation during sleep');
  eq('al elegirlo, el botón enlaza la captura', await pop.evaluate(() => [$('bGuardar').textContent, $('fEnlN').textContent.startsWith('✓')]), ['📸 Enlazar la captura al paper', true]);
  if (CAP) await pop.screenshot({path: path.join(CAP, '11_enlazar_captura.png')});
  const wE = nombres('gpapers-web-').length; await pop.click('#bGuardar'); await pop.waitForFunction(() => /enlazada/.test(document.getElementById('estado').textContent), null, {timeout: 15000}).catch(() => {});
  const Jl = JSON.parse([...STORE.values()].filter(f => f.name.startsWith('gpapers-web-')).map(f => f.body.toString()).find(t => t.includes('"link"')) || '{}');
  eq('… y sube solo la captura, con el paper al que va', [nombres('gpapers-web-').length - wE, !!Jl.link, Jl.csl, cuerpo(`gpapers-shot-${Jl.shot?.key}.pdf`).subarray(0, 5).toString(), await pop.textContent('#estado')], [1, true, undefined, '%PDF-', '✓ Captura enlazada a «Memory consolidation during sleep». GPaper lo añade al sincronizar.']);
  await blog.close();

  // ---- 3. Google Scholar
  eq('botón visible «Abrir GPaper» arriba', await pop.evaluate(() => [$('bAbrir').textContent, !!$('bAbrir').offsetWidth]), ['Abrir GPaper ↗', true]);
  await pop.click('#tScholar'); await pop.fill('#iGs', 'memory sleep'); await pop.press('#iGs', 'Enter'); await pop.waitForSelector('#gsL li');
  eq('Scholar: resultados con título, autores, acciones y enlaces (PDF y biblioteca)', await pop.evaluate(() => [...document.querySelectorAll('#gsL li')].map(li => [li.querySelector('.gsT').textContent, li.querySelector('.gsA').textContent, li.querySelector('.gsAcc').textContent.replace(/\s+/g, ' ').trim(), [...li.querySelectorAll('.gsDocs a')].map(a => a.textContent)])),
    [['Neural replay in hippocampus', 'K Lee, J Park - Neuron, 2019', '★ ❝ Citar Citado por 250 Artículos relacionados Las 4 versiones', ['[PDF] ejemplo.org', 'Find it@Mi Universidad']], ['[LIBRO]El libro de los sueños', 'M Pérez - Editorial Ejemplo, 2010', '☆ ❝ Citar', []]]);
  eq('barra de abajo como la oficial: ‹ › ⛶ ★ ⚙ (‹ apagado en la primera página)', await pop.evaluate(() => [!$('gsBarra').hidden, [...$('gsBarra').children].map(b => b.textContent), $('gsAnt').disabled, $('gsSig').disabled, $('gsMsg').textContent]), [true, ['‹', '›', '⛶', '★', '⚙'], true, false, 'Aproximadamente 2 resultados (0,05 s)']);
  await pop.click('#gsL li:first-child .gsT', {button: 'middle'}); await pop.waitForTimeout(300);   // se apunta sola en el registro
  await pop.click('#gsSig'); await pop.waitForSelector('#gsL li');
  eq('› pasa de página y ‹ se enciende', await pop.evaluate(() => [$('gsMsg').textContent, $('gsAnt').disabled]), ['Página 2', false]);
  await pop.click('#gsAnt'); await pop.waitForSelector('#gsL li');
  await pop.click('#gsAj');
  eq('⚙ abre los ajustes de Scholar: idioma, resultados por página, importar y biblioteca', await pop.evaluate(() => [!$('pAjustes').hidden, $('gsBarra').hidden, [...$('aHl').options].length, [...$('aNum').options].map(o => o.value), [...$('aImp').options].map(o => o.textContent).slice(1), !!$('aLib')]), [true, true, 7, ['10', '20'], ['BibTeX', 'EndNote', 'RefMan', 'RefWorks'], true]);
  await pop.selectOption('#aImp', 'BibTeX'); await pop.selectOption('#aNum', '20'); await pop.click('#tScholar'); await pop.press('#iGs', 'Enter'); await pop.waitForSelector('#gsL li');
  eq('con importar a BibTeX, cada resultado lo ofrece', await pop.evaluate(() => $('gsL').querySelector('.gsAcc').textContent.includes('Importar a BibTeX')), true);
  await pop.click('#gsL li:first-child [data-a="c"]'); await pop.waitForSelector('.gsCit');
  eq('❝ Citar muestra los estilos de Scholar y los enlaces', await pop.evaluate(() => [...document.querySelectorAll('.gsCit b')].map(b => b.textContent)), ['MLA', 'APA', 'Bajar']);
  if (CAP) await pop.screenshot({path: path.join(CAP, '4_scholar.png')});
  await pop.click('#gsL li:nth-child(2) [data-a="g"]'); await pop.waitForSelector('#gsL li:nth-child(2) .gsAcc .ok', {timeout: 6000}).catch(() => {});
  eq('☆ en un libro sin DOI: lo guarda (con el BibTeX de Scholar) y pasa a ★', await pop.evaluate(() => [...document.querySelectorAll('#gsL li:nth-child(2) .gsAcc span')].map(x => x.textContent)), ['★', 'Guardado']);
  const Jb = JSON.parse([...STORE.values()].filter(f => f.name.startsWith('gpapers-web-')).map(f => f.body.toString()).find(t => t.includes('perez2010')));
  eq('… con su BibTeX', [!!Jb.bib, Jb.csl, Jb.pdf], [true, undefined, null]);
  await pop.fill('#iGs', 'robot'); await pop.press('#iGs', 'Enter'); await pop.waitForSelector('#gsRob');
  eq('si Scholar pide comprobar que no eres un robot, lo dice y ofrece abrirlo', (await pop.textContent('#gsMsg')).startsWith('Google Scholar pide comprobar que no eres un robot'), true);

  // ---- 3b. Buscadores especializados
  eq('tres pestañas: Guardar, Google Scholar y Otros buscadores', await pop.evaluate(() => [...document.querySelectorAll('[role=tab]')].map(t => t.textContent.trim())), ['＋ Guardar', 'G Scholar', '🔎 Otros buscadores']);
  eq('en la de Scholar no hay que elegir buscador', await pop.evaluate(() => $('gsFL').hidden), true);
  await pop.click('#tOtros');
  eq('«Otros buscadores»: 7 con resultados aquí y 7 que abren su web (Scholar va aparte)', await pop.evaluate(() => [$('gsFL').hidden, $('gsF').querySelectorAll('optgroup')[0].children.length, $('gsF').querySelectorAll('optgroup')[1].children.length, !!$('gsF').querySelector('option[value=scholar]')]), [false, 7, 7, false]);
  await pop.selectOption('#gsF', 'openalex'); await pop.fill('#iGs', 'sleep memory'); await pop.press('#iGs', 'Enter'); await pop.waitForSelector('#gsL li');
  eq('OpenAlex: resultados con autores, citas, PDF y DOI', await pop.evaluate(() => { const li = $('gsL').firstElementChild; return [li.querySelector('.gsT').textContent, li.querySelector('.gsA').textContent, li.querySelector('.gsAcc').textContent.replace(/\s+/g, ' ').trim(), [...li.querySelectorAll('.gsDocs a')].map(a => a.textContent), $('gsMsg').textContent]; }),
    ['Sleep-dependent memory consolidation', 'Robert Stickgold - Nature, 2005', '☆ Citado por 3000', ['[PDF] repo.ejemplo.org', 'DOI'], '1 resultados en OpenAlex']);
  if (CAP) await pop.screenshot({path: path.join(CAP, '6_otros_buscadores.png')});
  await pop.click('#gsL li:first-child .gsT', {button: 'middle'}); await pop.waitForTimeout(300);
  const w0 = nombres('gpapers-web-').length; await pop.click('#gsL li [data-a="g"]'); await pop.waitForSelector('#gsL li .gsAcc .ok', {timeout: 6000}).catch(() => {});
  eq('☆ lo guarda por su DOI, con el PDF de acceso abierto', [nombres('gpapers-web-').length - w0, JSON.parse([...STORE.values()].filter(f => f.name.startsWith('gpapers-web-')).map(f => f.body.toString()).find(t => t.includes('Sleep-dependent'))).pdf?.name], [1, 'Stickgold 2005 - Sleep-dependent memory consolidation.pdf']);
  await pop.selectOption('#gsF', 'pubmed'); await pop.waitForFunction(() => /Sleep and memory/.test(document.getElementById('gsL').textContent));
  eq('PubMed también (cambiar de buscador repite la búsqueda)', await pop.evaluate(() => [$('gsL').firstElementChild.querySelector('.gsT').textContent, $('gsL').firstElementChild.querySelector('.gsA').textContent]), ['Sleep and memory in humans', 'Doe J - Sleep, 2020']);
  await pop.evaluate(() => { window.__ab = []; B.tabs.create = o => (window.__ab.push(o.url), Promise.resolve({})); });
  await pop.selectOption('#gsF', 'web:dialnet');
  eq('los que no tienen API (Dialnet…) abren su web con la búsqueda', await pop.evaluate(() => [window.__ab, $('gsMsg').textContent]), [['https://dialnet.unirioja.es/buscar/documentos?querysDismax.DOCUMENTAL_TODO=sleep%20memory'], 'Abierto Dialnet en una pestaña nueva.']);
  await pop.click('#tScholar');
  eq('al volver a Scholar, recupera su búsqueda', await pop.evaluate(() => [$('iGs').value, $('gsFL').hidden]), ['robot', true]);
  await pop.click('#tOtros');
  eq('y en Otros, la suya', await pop.evaluate(() => $('iGs').value), 'sleep memory');
  await pop.click('#tScholar');

  // ---- 3c. Clic derecho
  eq('menú del clic derecho: Abrir GPaper, guardar, copiar DOI, buscar en…', await sw.evaluate(() => typeof alMenu), 'function');
  const w1 = nombres('gpapers-web-').length;
  await sw.evaluate(t => alMenu({menuItemId: 'selGuardar', selectionText: 'doi: 10.5555/walker.2017.'}, {id: t, index: 0}), tabId); await new Promise(r => setTimeout(r, 800));
  eq('«Guardar en GPaper» un DOI seleccionado', nombres('gpapers-web-').length - w1, 1);
  await sw.evaluate(t => alMenu({menuItemId: 'guardarPag'}, {id: t, index: 0}), tabId); await new Promise(r => setTimeout(r, 1200));
  eq('«Guardar esta página» sin abrir la ventana (el icono se pone ✓)', [nombres('gpapers-web-').length - w1, await sw.evaluate(t => chrome.action.getBadgeText({tabId: t}), tabId)], [2, '✓']);
  await sw.evaluate(t => alMenu({menuItemId: 'selNota', selectionText: 'El sueño REM consolida la memoria', pageUrl: 'https://revista.ejemplo.org/articulo/77'}, {id: t, index: 0}), tabId); await new Promise(r => setTimeout(r, 1200));
  eq('📝 lo subrayado va como nota al paper de la página', [nombres('gpapers-web-').length - w1, [...STORE.values()].filter(f => f.name.startsWith('gpapers-web-')).some(f => f.body.toString().includes('El sueño REM consolida la memoria'))], [3, true]);
  eq('atajo Alt+Mayús+S en el manifiesto', await sw.evaluate(() => chrome.runtime.getManifest().commands['guardar-pagina']?.suggested_key?.default), 'Alt+Shift+S');
  await sw.evaluate(async t => alAtajo('guardar-pagina', await chrome.tabs.get(t)), tabId); await new Promise(r => setTimeout(r, 1200));
  eq('… y guarda la página sin abrir la ventana', nombres('gpapers-web-').length - w1, 4);
  await sw.evaluate(t => alMenu({menuItemId: 'importar', linkUrl: 'https://revista.ejemplo.org/refs.bib'}, {id: t, index: 0}), tabId); await new Promise(r => setTimeout(r, 1200));
  eq('＋ importar un enlace .bib (cada referencia, aparte)', nombres('gpapers-web-').length - w1, 6);
  await sw.evaluate(async t => { await chrome.scripting.executeScript({target: {tabId: t}, func: () => { navigator.clipboard.writeText = x => (window.__cb = x, Promise.resolve()); }}); await alMenu({menuItemId: 'copiarCita'}, {id: t, index: 0}); }, tabId); await new Promise(r => setTimeout(r, 600));
  eq('«Copiar la cita» desde el clic derecho', await sw.evaluate(t => chrome.action.getTitle({tabId: t}), tabId), 'GPaper: Cita copiada: García, A. y Smith, B. (2021). Memory consolidation during sleep. Journal of Sleep Research, 30(2), 101-118. https://doi');
  const ris = await ctx.newPage(); await ris.goto('https://revista.ejemplo.org/cita.ris'); await ris.waitForTimeout(500);
  const tabRis = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://revista.ejemplo.org/cita.ris'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabRis}`); await pop.waitForSelector('#bFich:not([hidden])', {timeout: 5000}).catch(() => {});
  eq('un .ris abierto en la pestaña: ofrece importarlo', await pop.evaluate(() => [$('nadaTxt').textContent, $('bFich').textContent]), ['Es un archivo RIS con 1 referencia.', 'Importar la referencia a GPaper']);
  await pop.click('#bFich'); await pop.waitForFunction(() => /Guardado/.test(document.getElementById('estado').textContent), null, {timeout: 6000}).catch(() => {});
  eq('… y lo importa', nombres('gpapers-web-').length - w1, 7); await ris.close();
  const abiertas = await sw.evaluate(async t => { const L = [], o = chrome.tabs.create; chrome.tabs.create = x => (L.push(x.url), Promise.resolve({}));
    await alMenu({menuItemId: 'abrir'}, {id: t, index: 0}); await alMenu({menuItemId: 'b:pubmed', selectionText: 'sleep'}, {id: t, index: 0}); await alMenu({menuItemId: 'b:dialnet', selectionText: 'sueño'}, {id: t, index: 0}); chrome.tabs.create = o; return L; }, tabId);
  eq('«Abrir GPaper» y «Buscar en… PubMed / Dialnet» lo seleccionado', abiertas, ['https://gpaper.es/', 'https://pubmed.ncbi.nlm.nih.gov/?term=sleep', 'https://dialnet.unirioja.es/buscar/documentos?querysDismax.DOCUMENTAL_TODO=sue%C3%B1o']);

  // ---- 4. Botón «＋ GPaper» en la página de resultados de Scholar
  const gsp = await ctx.newPage(); await gsp.goto('https://scholar.google.com/scholar?hl=es&q=memory'); await gsp.waitForSelector('.gp-bt');
  eq('Scholar: un «＋ GPaper» en cada resultado', await gsp.locator('.gp-bt').count(), 2);
  const antes = nombres('gpapers-pdf-w-').length;
  await gsp.click('.gs_r[data-cid="CID1"] .gp-bt'); await gsp.waitForSelector('.gs_r[data-cid="CID1"] .gp-ok', {timeout: 6000}).catch(() => {});
  eq('lo guarda con los datos del DOI (CrossRef) y el [PDF]', [await gsp.textContent('.gs_r[data-cid="CID1"] .gp-bt'), nombres('gpapers-pdf-w-').length - antes], ['✓ En GPaper', 1]);
  const tabGs = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://scholar.google.com/*'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabGs}`); await pop.waitForSelector('#leerB:not([hidden])', {timeout: 4000}).catch(() => {});
  eq('en Google Scholar no lee la página: explica que se guarda con «＋ GPaper»', await pop.evaluate(() => [!$('leerB').hidden, $('cargando').hidden, $('leerTxt').textContent.startsWith('Estás en Google Scholar')]), [true, true, true]);
  if (CAP) { await gsp.setViewportSize({width: 900, height: 420}); await gsp.screenshot({path: path.join(CAP, '5_scholar_pagina.png')}); }
  await gsp.click('#CID1', {button: 'middle'}); await gsp.waitForTimeout(400);   // abrir un resultado en la web de Scholar: se apunta solo

  // ---- 4b. v1.6: varias páginas de resultados (Scholar), desmarcar, la cesta sigue al cerrar la ventana; el robot de Scholar; PubMed; importar un .bib
  const gm = await ctx.newPage(); await gm.goto('https://scholar.google.com/scholar?hl=es&q=multi'); await gm.waitForSelector('.gp-bt');
  const tabM = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://scholar.google.com/scholar?hl=es&q=multi'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabM}`); await pop.waitForSelector('#leerB:not([hidden])');
  eq('Scholar: ofrece elegir varios resultados', await pop.evaluate(() => $('leerTxt').textContent.includes('elegir varios resultados')), true);
  await pop.click('#bLeer'); await pop.waitForSelector('#res:not([hidden])');
  eq('… la lista de esta página, todos marcados, y se pueden recoger las siguientes', await pop.evaluate(() => [$('resT').textContent, $('resL').querySelectorAll('input:checked').length, $('bResRec').disabled, $('resProg').textContent]), ['2 resultados de Google Scholar', 2, false, 'Esta página. «Recoger» añade los de las siguientes. (Unos 6 resultados)']);
  await sw.evaluate(t => chrome.scripting.executeScript({target: {tabId: t}, func: () => GPRes._rapido(true)}), tabM);
  await pop.selectOption('#resMax', '5'); await pop.click('#bResRec');
  await pop.waitForFunction(() => /No hay más/.test($('resProg').textContent), null, {timeout: 10000}).catch(() => {});
  eq('«Recoger» pasa por las páginas siguientes hasta la última', await pop.evaluate(() => [$('resT').textContent, $('resProg').textContent, $('resL').querySelectorAll('input:checked').length, $('bResRec').disabled]), ['6 resultados de Google Scholar (3 páginas)', '3 páginas recogidas. ✓ No hay más páginas.', 6, true]);
  if (CAP) await pop.screenshot({path: path.join(CAP, '5b_resultados.png')});
  await pop.fill('#resFil', 'rata'); await pop.dispatchEvent('#resFil', 'input');
  eq('el filtro deja ver solo los que coinciden (título o autor)', await pop.evaluate(() => [...$('resL').children].filter(li => !li.hidden).map(li => li.querySelector('.tt').textContent)), ['Siesta y aprendizaje motor', 'Ritmo circadiano en ratas']);
  await pop.click('#bResNing'); await pop.fill('#resFil', ''); await pop.dispatchEvent('#resFil', 'input');
  eq('«Ninguno» desmarca solo los que se ven', [await pop.evaluate(() => $('resL').querySelectorAll('input:checked').length), await pop.textContent('#bGuardar')], [4, 'Llevar 4 a GPaper']);
  await pop.goto('about:blank'); await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabM}`); await pop.waitForSelector('#res:not([hidden])');
  eq('al volver a abrir la ventana sigue la cesta, con lo desmarcado', await pop.evaluate(() => [$('resL').children.length, $('resL').querySelectorAll('input:checked').length]), [6, 4]);
  await pop.click('#bResInv'); await pop.click('#bResInv');
  eq('«Invertir» dos veces lo deja igual', await pop.evaluate(() => $('resL').querySelectorAll('input:checked').length), 4);
  eq('los nombres de la lista, como autores', await pop.evaluate(() => [nombreCsl('JA Smith'), nombreCsl('Smith JA'), nombreCsl('García, Ana'), nombreCsl('Juan Pérez García')]), [{family: 'Smith', given: 'JA'}, {family: 'Smith', given: 'JA'}, {family: 'García', given: 'Ana'}, {family: 'Pérez García', given: 'Juan'}]);
  const wM = nombres('gpapers-web-').length; CSL['10.5555/lucid.2017'] = {type: 'article-journal', title: 'Lucid dreams and memory', author: [{family: 'Mora', given: 'Diego'}], issued: {'date-parts': [[2017]]}, 'container-title': 'Dreaming', DOI: '10.5555/lucid.2017'};
  await pop.click('#bGuardar'); await pop.waitForFunction(() => /Guardados 4/.test(document.getElementById('estado').textContent), null, {timeout: 15000}).catch(() => {});
  eq('lleva los 4 marcados a GPaper', [await pop.textContent('#estado'), nombres('gpapers-web-').length - wM], ['✓ Guardados 4 papers. GPaper los añade al sincronizar. Deshacer', 4]);
  const jM = nombres('gpapers-web-').slice(-0).map(n => JSON.parse([...STORE.values()].find(f => f.name === n).body.toString())).filter(j => j.from === 'Navegador' && /ejemplo\.org\/(dormir|adol|mayores)|10\.5555\/lucid/.test(j.url));
  eq('sin DOI (ni en CrossRef por el título): con los datos de la lista; con DOI: los del DOI', jM.map(j => [j.csl.title, j.csl.author?.[0]?.family, j.csl.issued?.['date-parts']?.[0]?.[0], j.csl['container-title'] || j.csl.publisher || '']).sort(),
    [['Dormir poco y la memoria', 'Díaz', 2016, ''], ['El sueño en adolescentes', 'Ruiz', 2019, ''], ['Lucid dreams and memory', 'Mora', 2017, 'Dreaming'], ['Memoria y siesta en mayores', 'Vela', 2020, 'Gerontology']]);
  const gr = await ctx.newPage(); await gr.goto('https://scholar.google.com/scholar?hl=es&q=robot1'); await gr.waitForSelector('.gp-bt');
  const tabR = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://scholar.google.com/scholar?hl=es&q=robot1'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabR}`); await pop.click('#bLeer'); await pop.waitForSelector('#res:not([hidden])');
  await sw.evaluate(t => chrome.scripting.executeScript({target: {tabId: t}, func: () => GPRes._rapido(true)}), tabR);
  await pop.click('#bResRec'); await pop.waitForFunction(() => /robot/.test($('resProg').textContent), null, {timeout: 8000}).catch(() => {});
  eq('si Scholar pide el captcha, para y lo explica', await pop.evaluate(() => [$('resL').children.length, $('resProg').className, $('resProg').textContent.includes('no eres un robot'), $('bResRec').hidden]), [2, 'resProg mal', true, false]);
  await gr.close();
  const pm = await ctx.newPage(); await pm.goto('https://pubmed.ncbi.nlm.nih.gov/?term=sleep');
  const tabP = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://pubmed.ncbi.nlm.nih.gov/*'}))[0].id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabP}`); await pop.waitForSelector('#res:not([hidden])');   // fuera de Scholar la lee sola (⚙, desde la sección 1)
  await sw.evaluate(t => chrome.scripting.executeScript({target: {tabId: t}, func: () => GPRes._rapido(true)}), tabP);
  await pop.click('#bResRec'); await pop.waitForFunction(() => /No hay más/.test($('resProg').textContent), null, {timeout: 8000}).catch(() => {});
  eq('PubMed: las 2 páginas, con PMID, DOI, autores y año', await pop.evaluate(() => [S.res.items.map(x => x.pmid).join(','), S.res.items[0].doi, S.res.items[0].au, S.res.items[0].y, S.res.items[0].v]), ['111,222,333,444', '10.5555/pm111', ['Smith JA', 'Lee K'], '2020', 'Sleep Med']);
  const wF = nombres('gpapers-web-').length; pop.once('dialog', d => d.accept());
  await pop.setInputFiles('#resFich', {name: 'scopus.bib', mimeType: 'text/plain', buffer: Buffer.from(BIB2)});
  await pop.waitForFunction(() => /Guardados 2/.test(document.getElementById('estado').textContent), null, {timeout: 8000}).catch(() => {});
  eq('📂 Importar un archivo .bib: cada referencia aparte', [await pop.textContent('#estado'), nombres('gpapers-web-').length - wF], ['✓ Guardados 2 papers. GPaper los añade al sincronizar. Deshacer', 2]);
  pop.once('dialog', d => d.accept()); await pop.click('#bResVac'); await pop.waitForTimeout(500);
  eq('«Vaciar» empieza otra vez con lo que se ve', await pop.evaluate(() => [$('resL').children.length, $('resProg').textContent.startsWith('Esta página')]), [2, true]);
  await pm.close(); await gm.close();
  eq('la cesta se borra al cerrar la pestaña', await sw.evaluate(async t => !!(await chrome.storage.session.get('cesta-' + t))['cesta-' + t], tabM), false);

  // ---- 5. Un PDF suelto (sin datos): va a la bandeja
  const pdfTab = await ctx.newPage(); await pdfTab.goto('https://repo.ejemplo.org/suelto.pdf').catch(() => {}); await pdfTab.waitForTimeout(800);
  const tab3 = await sw.evaluate(async () => (await chrome.tabs.query({url: 'https://repo.ejemplo.org/*'}))[0]?.id);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tab3}`); await pop.waitForSelector('#ficha:not([hidden])'); await pop.waitForTimeout(300);
  eq('una pestaña con un PDF sin datos: irá a «PDF por citar»', await pop.evaluate(() => [$('fTipo').textContent, $('fRev').textContent.includes('PDF por citar')]), ['PDF', true]);
  await pop.click('#bGuardar'); await pop.waitForFunction(() => /Guardado/.test(document.getElementById('estado').textContent), null, {timeout: 6000}).catch(() => {});
  eq('y lo guarda', (await pop.textContent('#estado')).startsWith('✓ Guardado'), true);

  // ---- 5b. El registro de consultas en Drive
  await sw.evaluate(t => alMenu({menuItemId: 'apuntar'}, {id: t, index: 0, title: 'Una página leída', url: 'https://revista.ejemplo.org/leida'}), tabId); await new Promise(r => setTimeout(r, 1500));
  const regF = [...STORE.values()].filter(f => f.name === 'gpapers-consultas.txt'), REGT = regF[0]?.body.toString() || '', RL = REGT.split('\n').map(l => l.split(' | ').slice(1, 3).join(' | '));
  eq('un solo archivo de registro en Drive, con cabecera', [regF.length, REGT.split('\n')[0]], [1, 'Registro de consultas de GPaper (lo apunta la extensión del navegador)']);
  eq('cada línea empieza con la fecha y la hora', /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} \| /.test(REGT.split('\n')[2]), true);
  const tiene = x => RL.includes(x);
  eq('apunta lo guardado, lo buscado y lo marcado con «Solo apuntar»', ['Guardado (Artículo, con PDF) | Memory consolidation during sleep', 'Guardado (Página web, con captura y HTML) | Cómo dormir mejor', 'Captura enlazada a «Memory consolidation during sleep» | Cómo dormir mejor', 'Consultada (desde Google Scholar, en la extensión) | Neural replay in hippocampus', 'Consultada (desde OpenAlex, en la extensión) | Sleep-dependent memory consolidation', 'Consultada (desde la web de Google Scholar) | Neural replay in hippocampus', 'Consultada | Cómo dormir mejor', 'Búsqueda en Google Scholar (Aproximadamente 2 resultados) | «memory sleep»', 'Búsqueda en OpenAlex (1 resultados) | «sleep memory»', 'Búsqueda en Dialnet (en su web) | «sleep memory»', 'Búsqueda en PubMed | «sleep»', 'Consultada | Una página leída'].filter(x => !tiene(x)), []);
  await pop.goto(`chrome-extension://${id}/popup.html?tab=${tabId}`); await pop.waitForSelector('#ficha:not([hidden])'); await pop.click('#bAjustes');
  const [dlR] = await Promise.all([pop.waitForEvent('download'), pop.click('#aRegB')]);
  const regBajado = fs.readFileSync(await dlR.path()).toString();
  eq('⚙ «Descargar el registro» baja el .txt', [dlR.suggestedFilename(), regBajado.includes('Consultada | Una página leída')], ['GPaper - registro de consultas.txt', true]);

  eq('⚙ «En GPaper»: botón 🌐 Webs y mostrar las webs, apagados de entrada', await pop.evaluate(() => [$('aWebBtn').checked, $('aWebs').checked]), [false, false]);
  // ---- 6. GPaper recoge todo al sincronizar
  const app = await ctx.newPage(); app.on('dialog', d => d.accept()); await app.goto('https://rmalump.github.io/GPapers/index.html'); await app.waitForTimeout(1500);
  for (let i = 0; i < 40 && (await sw.evaluate(async () => (await colaDe('main')).length)); i++) await app.waitForTimeout(250);   // lo que la extensión le entrega directamente (aquí se prueba lo de Drive)
  await app.evaluate(() => { db.papers = [NEWF({id: 'x1', rating: 0, title: 'Neural replay in hippocampus', doi: '10.5555/neuro.2019', authors: ['Lee, Kim'], year: 2019, type: 'articulo', tagIds: [], sectionIds: [], notes: [], cites: {}, related: [], refTo: [], history: []})]; db.sections = [{id: 's1', name: 'Capítulo 1'}]; db.tags = [{id: 't1', name: 'sueño', color: '#2457c5', tagIds: []}]; db.inbox = []; });
  const nWeb = nombres('gpapers-web-').length;
  await app.evaluate(() => webLoad('tok', 'main'));
  const P = await app.evaluate(() => db.papers.map(p => ({t: p.title, doi: p.doi, au: p.authors, y: p.year, v: p.venue, ty: p.type, pdf: p.pdf, pdf2: p.pdf2 || null, notas: p.notes.map(n => n.content), lect: p.reading, h: p.history?.[0]?.s})));
  const by = t => P.find(p => p.t === t) || {};
  eq(`GPaper añade los ${nWeb} guardados y borra sus archivos`, [P.length, nombres('gpapers-web-').length], [15, 0]);
  const m = by('Memory consolidation during sleep');
  eq('el artículo, con sus datos, la nota, la del resumen y las palabras clave (v40.59, una sola aunque se guarde dos veces) y el PDF (desde Drive)', [m.doi, m.au, m.y, m.v, m.ty, m.notas, m.pdf?.name, /^w-/.test(m.pdf?.from || ''), m.lect, m.h], ['10.1234/jsr.2021.77', ['García, Ana', 'Smith, Bob'], 2021, 'Journal of Sleep Research', 'articulo', ['Para el capítulo 2', '**Resumen:** We study how sleep consolidates memory.\n**Palabras clave:** sleep; memory consolidation', '«El sueño REM consolida la memoria»\n\n— Subrayado en https://revista.ejemplo.org/articulo/77'], 'García 2021 - Memory consolidation during sleep.pdf', true, 'por_leer', 'Guardado desde el navegador']);
  eq('la página web, con su dirección y la fecha de consulta', [by('Cómo dormir mejor').ty, by('Cómo dormir mejor').v, await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Cómo dormir mejor'); return [p.url, p.accessed]; })], ['web', 'Blog del sueño', ['https://revista.ejemplo.org/blog/dormir', hoyIso]]);
  eq('… con su captura aparte, la miniatura y el botón 🖼 Captura; la versión para leer, como su documento', await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Cómo dormir mejor'); return [p.pdf?.name, p.shots?.length, p.shots?.[0].url, p.image?.kind, pdfBtns(p, true).includes('shotMenu(')]; }),
    ['Sanz - Cómo dormir mejor (web para leer).epub', 1, 'https://revista.ejemplo.org/blog/dormir', 'data', true]);
  eq('el lector de EPUB de GPaper abre la versión para leer', await app.evaluate(async () => { localStorage.setItem('gp-sync', JSON.stringify({on: true})); localStorage.setItem('gp-sync-token', JSON.stringify({t: 'tok', exp: Date.now() + 3e6, c: SY_CFG.clientId})); const p = db.papers.find(x => x.title === 'Cómo dormir mejor'), f = await pdfFile(pdfKey(p.id, 1), p.pdf), bk = await epBook(f); const t = await bk.z.text(bk.spine[0].path); return [bk.meta.title, bk.spine.length, t.includes('ritmos circadianos')]; }), ['Cómo dormir mejor', 1, true]);
  eq('guardar dos veces el mismo PDF no lo repite como 2.º PDF', await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Memory consolidation during sleep'); return [!!p.pdf, p.pdf2 || null]; }), [true, null]);
  eq('lo que ya llegó directamente a este navegador no se duplica al venir por Drive', await app.evaluate(async () => { const p = db.papers.find(x => x.title === 'Cómo dormir mejor'), n = db.papers.length; const ok = await extLocal([{id: 'q1', pj: PJ.cur, j: {kind: 'web', id: p.id, csl: {title: 'Otra cosa', type: 'webpage'}}, files: {drive: true}}]); return [ok, db.papers.length - n]; }), [['q1'], 0]);
  eq('las etiquetas de la extensión: la tuya y la nueva, creada en GPaper', await app.evaluate(() => db.papers.find(x => x.title === 'Cómo dormir mejor').tagIds.map(t => db.tags.find(x => x.id === t)?.name)), ['sueño', 'divulgación']);
  eq('la captura enlazada va al paper que ya tenías, junto a su PDF', await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Memory consolidation during sleep'); return [!!p.pdf, p.shots?.length, /^Captura .* - Cómo dormir mejor$/.test(p.shots?.[0]?.name || '')]; }), [true, 1, true]);
  await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Cómo dormir mejor'); shotMenu(new MouseEvent('click', {clientX: 50, clientY: 50}), p.id); });
  eq('🖼 abre un menú con la captura: imagen, PDF, la web y quitarla', await app.evaluate(() => [...document.querySelectorAll('#ctx button')].map(b => b.textContent)), ['🖼 Ver la imagen', '📄 Ver el PDF', '🌐 Abrir el HTML guardado', '⬇ Descargar el HTML', '↗ Abrir la web', '✕ Quitar del paper']);
  await app.evaluate(() => ctxClose());
  const [htP] = await Promise.all([ctx.waitForEvent('page', {timeout: 8000}).catch(() => null), app.evaluate(() => shotOpen(db.papers.find(x => x.title === 'Cómo dormir mejor').id, 0, 'html'))]);
  if (htP) await htP.waitForFunction(() => /^blob:/.test(location.href) && document.querySelector('h2'), null, {timeout: 8000}).catch(() => {});
  eq('«Abrir el HTML guardado» abre la página guardada en otra pestaña, con su imagen y sin que se ejecute nada', htP ? await htP.evaluate(async () => { const im = document.querySelector('img[alt="Foto del dormitorio"]'); await im?.decode().catch(() => {}); return [/^blob:/.test(location.href), document.querySelector('h2')?.textContent, im?.naturalWidth > 0, window.gpMalo, getComputedStyle(document.querySelector('article h1')).color]; }) : null,
    [true, 'La luz por la mañana', true, undefined, 'rgb(18, 52, 86)']);
  if (CAP && htP) await htP.screenshot({path: path.join(CAP, '13b_html_guardado.png')});
  await htP?.close();
  await app.evaluate(() => shotOpen(db.papers.find(x => x.title === 'Cómo dormir mejor').id, 0, 'png')); await app.waitForSelector('#shotDlg[open] .shs img', {timeout: 5000}).catch(() => {});
  eq('«Ver la imagen» abre la captura dentro de GPaper, ajustada al ancho, con «Tamaño real» y «Descargar»', await app.evaluate(async () => { const im = $('#shotDlg .shs img'); await im?.decode().catch(() => {}); return [!!$('#shotDlg').open, im?.naturalHeight > 1500, [...$('#shotDlg .shb').querySelectorAll('button,a')].map(b => b.textContent)]; }), [true, true, ['🔍 Tamaño real', '⬇ Descargar', '✕']]);
  if (CAP) await app.screenshot({path: path.join(CAP, '13_ver_captura.png')});
  await app.evaluate(() => $('#shotDlg').close());
  eq('ficha: ▲▼ cambian el orden de los apartados y 📌 lleva la cita arriba', await app.evaluate(() => { openPaper(db.papers.find(x => x.title === 'Cómo dormir mejor').id); dgMove(null, 'links', -1); citeTopSet(true);
    const r = [[...document.querySelectorAll('#dlg details.dg')].map(d => d.dataset.g), document.querySelector('#dlg .dprev')?.classList.contains('top'), !!document.querySelector('#dlg .dprev.top ~ .dmode')]; dgMove(null, 'links', 1); citeTopSet(false); $('#dlg').close(); return r; }),
    [['id', 'pub', 'links', 'dates', 'cfg'], true, true]);
  eq('en la ficha (Enlaces y archivos), las capturas con Ver, PDF y HTML', await app.evaluate(() => { openPaper(db.papers.find(x => x.title === 'Cómo dormir mejor').id); const r = $('#dlg .shotrow'); const t = r?.textContent; $('#dlg').close(); return t?.includes('Captura de la web') && t.includes('VerPDFHTML'); }), true);
  eq('🖍 Subrayados: se despliegan en la lista, con su página y el comentario', await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Memory consolidation during sleep'); p.pdf.ann = [{id: 'a2', k: 'hl', p: 4, q: [0, 0, 1, 1], c: '#a0e8a0', t: 'Segundo subrayado', m: 'Importante'}, {id: 'a1', k: 'hl', p: 1, q: [0, 0, 1, 1], c: '#ffd400', t: 'Primer subrayado'}, {id: 'a3', k: 'ink', p: 2}];
    render(); const sel = `.card[data-id="${p.id}"]`, b = [...document.querySelectorAll(sel + ' .row button')].find(x => x.textContent.startsWith('🖍')); const t0 = b?.textContent; toggleAnns(p.id);
    return [t0, [...document.querySelectorAll(sel + ' .anli')].map(x => x.textContent), document.querySelector(sel + ' .anli')?.dataset.onclick]; }),
    ['🖍 Subrayados (2) ▸', ['p. 2Primer subrayado', 'p. 5Segundo subrayado💬 Importante'], `pdfOpen('${await app.evaluate(() => db.papers.find(x => x.title === 'Memory consolidation during sleep').id)}',1,event,1)`]);
  eq('📄 y 🖼 de la tarjeta: discretos arriba, en el lateral, en los dos sitios u ocultos (solo si los tiene)', await app.evaluate(() => { const p = db.papers.find(x => x.title === 'Memory consolidation during sleep'), q = db.papers.find(x => x.title === 'Ritmos circadianos'), sel = id => `.card[data-id="${id}"]`, n = (id, s) => document.querySelectorAll(sel(id) + ' ' + s + ' button').length, r = [];
    for (const v of ['top', 'side', 'both', 'none']) { db.settings.docBtns = v; render(); r.push([v, n(p.id, '.docb'), n(p.id, '.docl'), n(q.id, '.docb') + n(q.id, '.docl')]); } db.settings.docBtns = 'top'; render();
    return [r, document.querySelector(sel(p.id) + ' .docb button')?.textContent]; }),
    [[['top', 2, 0, 0], ['side', 0, 2, 0], ['both', 2, 2, 0], ['none', 0, 0, 0]], '📄3']);
  if (CAP) { const pid = await app.evaluate(() => db.papers.find(x => x.title === 'Memory consolidation during sleep').id);
    for (const v of ['top', 'side']) { await app.evaluate(v => { db.settings.docBtns = v; render(); }, v); await app.locator(`.card[data-id="${pid}"]`).screenshot({path: path.join(CAP, `14_botones_${v}.png`)}); }
    await app.evaluate(() => { db.settings.docBtns = 'top'; render(); }); }
  if (CAP) { const pid = await app.evaluate(() => db.papers.find(x => x.title === 'Memory consolidation during sleep').id); await app.locator(`.card[data-id="${pid}"]`).screenshot({path: path.join(CAP, '12_subrayados_lista.png')}); }
  eq('las webs de la extensión no salen en la lista de entrada, ni el botón 🌐', await app.evaluate(() => { render(); return [visible().some(p => p.title === 'Cómo dormir mejor'), db.papers.filter(p => !visible().includes(p)).map(p => p.title + ':' + p.type + ':' + !!p.webExt), $('#webBtn').hidden]; }), [false, ['Cómo dormir mejor:web:true'], true]);
  await pop.check('#aWebBtn'); await pop.check('#aWebs'); await pop.waitForFunction(() => /Guardado/.test(document.getElementById('aGpEst').textContent), null, {timeout: 5000}).catch(() => {});
  await app.evaluate(() => extAjLoad('tok', 'main'));
  eq('activadas desde la extensión: GPaper las aplica al sincronizar', await app.evaluate(() => [db.settings.webBtn, db.settings.showWebs, !$('#webBtn').hidden, $('#webBtn').textContent, $('#webBtn').getAttribute('aria-pressed'), visible().some(p => p.title === 'Cómo dormir mejor')]), [true, true, true, '🌐1', 'true', true]);
  await app.click('#webBtn');
  eq('🌐 las vuelve a ocultar', await app.evaluate(() => [db.settings.showWebs, visible().some(p => p.title === 'Cómo dormir mejor'), $('#webBtn').getAttribute('aria-pressed')]), [false, false, 'false']);
  if (CAP) { await app.evaluate(() => { db.settings.showWebs = true; render(); }); await app.locator('header').screenshot({path: path.join(CAP, '8_boton_webs.png')});
    const wid = await app.evaluate(() => db.papers.find(x => x.title === 'Cómo dormir mejor').id); await app.locator(`.card[data-id="${wid}"]`).screenshot({path: path.join(CAP, '10_ficha_web.png')}).catch(e => console.log('sin ficha', e.message)); await app.evaluate(() => { db.settings.showWebs = false; render(); }); }
  eq('los importados del .bib y del .ris', [by('Siesta y memoria').au, by('Ritmos circadianos').y, by('Dreams and memory').au, by('Dreams and memory').v], [['Alba, Eva'], 2016, ['Soto, Luis'], 'Sleep Medicine']);
  eq('el libro de Scholar, desde el BibTeX', [by('El libro de los sueños').au, by('El libro de los sueños').ty, by('El libro de los sueños').y], [['Pérez, María'], 'libro', 2010]);
  eq('el que ya estaba no se duplica: se le pone el PDF', [P.filter(p => p.doi === '10.5555/neuro.2019').length, /^w-/.test(by('Neural replay in hippocampus').pdf?.from || '')], [1, true]);
  eq('el PDF suelto, a la bandeja «PDF por citar»', await app.evaluate(() => db.inbox.map(x => [x.name, /^w-/.test(x.from)])), [['suelto.pdf', true]]);
  eq('el PDF del paper se abre desde Drive', await app.evaluate(async () => { localStorage.setItem('gp-sync', JSON.stringify({on: true})); localStorage.setItem('gp-sync-token', JSON.stringify({t: 'tok', exp: Date.now() + 3e6, c: SY_CFG.clientId})); const p = db.papers.find(x => x.title.startsWith('Memory')); const f = await pdfFile(pdfKey(p.id, 1), p.pdf, false); return f ? [f.name, f.size] : null; }), ['García 2021 - Memory consolidation during sleep.pdf', PDF.length]);
  await app.evaluate(() => appInstall()); await app.waitForTimeout(200);
  eq('Instalar ofrece la extensión para Chrome y Firefox', await app.evaluate(() => [$('#sy').textContent.includes('GPaper para el navegador'), [...document.querySelectorAll('#sy button')].filter(b => /extBaja/.test(b.dataset.onclick || '')).length, [...document.querySelectorAll('#extSel option')].map(o => o.value)]), [true, 1, ['chrome.zip', 'chrome-crx.zip', 'firefox.xpi']]);
  for (const k of ['chrome.zip', 'firefox.xpi', 'chrome-crx.zip']) { await app.selectOption('#extSel', k); const [dl] = await Promise.all([app.waitForEvent('download'), app.click('#sy button[data-onclick="extBaja()"]')]); eq('descarga el elegido: ' + k, [dl.suggestedFilename(), /^https:\/\/(gpaper\.es|rmalump\.github\.io\/GPapers)\/navegador\/dist\//.test(dl.url()) && dl.url().endsWith('/gpapers-' + k)], ['gpapers-' + k, true]); eq('… y el archivo existe', fs.existsSync(path.join(RAIZ, 'navegador/dist/gpapers-' + k)), true); }   // la descarga, desde gpaper.es (con el CNAME) o desde la dirección de GitHub Pages
  // ---- Servidor de sesión: entrar una vez (launchWebAuthFlow a través del servidor) y el acceso se renueva solo
  const SRVU = 'https://sesion.ejemplo.org', SR = {entrar: [], token: 0, valida: true, caido: false};
  await ctx.route(SRVU + '/**', r => { if (SR.caido) return r.abort('connectionrefused'); const u = new URL(r.request().url()), b = JSON.parse(r.request().postData() || '{}'), js = (st, j) => r.fulfill({status: st, headers: CORS, contentType: 'application/json', body: JSON.stringify(j)});
    if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: CORS});
    if (u.pathname === '/canjear') return b.codigo === 'COD' ? js(200, {sid: 'SID1', access_token: 'tok', expires_in: 3600}) : js(400, {error: 'codigo'});
    if (u.pathname === '/token') { SR.token++; return SR.valida && b.sid === 'SID1' ? js(200, {access_token: 'tok', expires_in: 3600}) : js(401, {error: 'sesion'}); }
    js(404, {}); });
  const fl = await sw.evaluate(async u => { await chrome.storage.local.set({srv: u}); await chrome.storage.local.remove(['sid', 'waf']); await chrome.storage.session.remove('tok');
    // la ventana de Google, simulada: vuelve a la dirección de la extensión con el código (como haría el servidor)
    globalThis.__waf = []; chrome.identity.launchWebAuthFlow = async o => { const q = new URL(o.url).searchParams; __waf.push({url: o.url, inter: !!o.interactive});
      if (!o.interactive) throw Error('User interaction required.'); return chrome.identity.getRedirectURL() + '#gpsync=COD&estado=' + q.get('estado'); };
    const r = await ORDENES.conectar(); const q = new URL(__waf[0].url);
    return [r, q.origin + q.pathname, q.searchParams.get('app'), q.searchParams.get('volver'), (await chrome.storage.local.get('sid')).sid, !!(await tokGuardado())]; }, SRVU);
  eq('con servidor, «Conectar» entra por el servidor y guarda la llave de sesión', fl, [{ok: true}, SRVU + '/entrar', 'gpapers', 'https://nhbadmkaafllgfbjnkbabkkjflgpjoob.chromiumapp.org/', 'SID1', true]);
  const t0 = SR.token;
  eq('al caducar el acceso, se renueva con la llave, sin abrir Google', await sw.evaluate(async () => { const n = __waf.length; await chrome.storage.session.remove('tok'); return [await token(), __waf.length - n]; }), ['tok', 0]);
  eq('… pidiéndolo al servidor', SR.token - t0, 1);
  SR.valida = false;
  eq('si la llave ya no vale, se olvida y no abre Google sola', await sw.evaluate(async () => { const n = __waf.length; await chrome.storage.session.remove('tok'); const t = await token();
    return [t, (await chrome.storage.local.get('sid')).sid || null, __waf.slice(n).filter(x => x.inter).length]; }), [null, null, 0]);
  SR.valida = true;
  eq('«Desconectar» borra la llave', await sw.evaluate(async () => { await ORDENES.conectar(); const a = (await chrome.storage.local.get('sid')).sid; await ORDENES.desconectar(); return [a, (await chrome.storage.local.get('sid')).sid || null]; }), ['SID1', null]);
  SR.caido = true;
  const [venC] = await Promise.all([ctx.waitForEvent('page', {timeout: 8000}).catch(() => null), sw.evaluate(async () => { await chrome.storage.local.remove('sid'); await chrome.storage.session.remove(['tok', 'ventana']); globalThis.__n = __waf.length; return ORDENES.conectar(); })]);
  eq('servidor caído: «Conectar» abre la ventanita de antes y no la página del servidor', [venC && (await venC.waitForURL(/conectar/, {timeout: 8000}).catch(() => {}), new URL(venC.url()).pathname.replace(/\.html$/, '')), await sw.evaluate(() => __waf.slice(__n).filter(x => x.inter).length)], ['/navegador/conectar', 0]);
  if (venC) await venC.close().catch(() => {});
  SR.caido = false;
  await sw.evaluate(() => chrome.storage.local.set({srv: ''}));
  eq('sin errores en las páginas', errs.filter(e => !/favicon|ResizeObserver/.test(e)), []);
  await ctx.close();
  console.log(`\n${n - fallos} de ${n} pruebas bien.`); process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

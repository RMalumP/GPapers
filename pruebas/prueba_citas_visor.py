# v0.57.0: subrayado que cruza dos páginas, fórmulas y dibujos SVG en los EPUB, resumen en PDF con símbolos, menús del visor que se cierran al
# pulsar fuera, acentos de LaTeX al importar, la fecha de madrugada, la abreviatura en CSL-JSON y las palabras vacías de las claves de cita.
import sys, json, os, pathlib, subprocess, time, base64, io, zipfile
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
SHOTS = os.environ.get('CV_SHOTS')   # carpeta para capturas (opcional)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want: fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

def epub():
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w'); z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip')
    z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    z.writestr('c.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Fórmulas</dc:title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>')
    M = 'xmlns="http://www.w3.org/1998/Math/MathML"'
    z.writestr('a.xhtml', f'''<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>
<p id="p">La energía es <math {M} alttext="E=mc^2"><semantics><mrow><mi>E</mi><mo>=</mo><mi>m</mi><msup><mi>c</mi><mn>2</mn></msup></mrow><annotation encoding="application/x-tex">E=mc^2</annotation></semantics></math> según Einstein.</p>
<math {M} display="block"><mfrac onclick="window.PWNED=1" href="javascript:window.PWNED=1"><mi>a</mi><mfenced open="[" close="]"><mi>x</mi><mi>y</mi></mfenced></mfrac><script>window.PWNED=1</script></math>
<p><math {M} alttext="solo texto"></math></p>
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60" onload="window.PWNED=1"><title>Un círculo</title><script>window.PWNED=1</script><circle cx="60" cy="30" r="25" fill="#c00"/><text x="5" y="55">eje</text></svg>
</body></html>''')
    z.close(); return base64.b64encode(b.getvalue()).decode()
EPF = f"(() => {{ const b = Uint8Array.from(atob('{epub()}'), c => c.charCodeAt(0)); return new File([b], 'formulas.epub', {{type: 'application/epub+zip'}}); }})()"
PDF = "(async () => new File([await (await fetch('pruebas/prueba.pdf')).blob()], 'prueba.pdf', {type: 'application/pdf'}))()"
PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2024, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', ...o})"
PORT = 8823
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    c = b.new_context(locale='es-ES', timezone_id='Europe/Madrid', viewport={'width': 1280, 'height': 900}, service_workers='block', device_scale_factor=2 if SHOTS else 1)
    c.route('**/api.crossref.org/**', lambda r: r.abort())
    A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'")
    A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate(f"window.P = {PAPER}; 0")
    A.evaluate(f"""(async () => {{ db.settings.pdfTab = 'app'; db.papers.length = 0; db.papers.push(P('p1', 'Con PDF', {{pdf: {{name: 'prueba.pdf'}}}}), P('p2', 'Con EPUB', {{pdf: {{name: 'formulas.epub'}}}}));
      PDF_FILES.set('p1', await {PDF}); PDF_FILES.set('p2', {EPF}); markDirty(); render(); }})()""")
    # ---- B16: un subrayado que cruza dos páginas
    A.evaluate("pdfOpen('p1', 1)"); A.wait_for_timeout(1800); A.evaluate("vwScale(.6)" if A.evaluate("typeof vwScale === 'function'") else "0")
    A.evaluate("VW.pages[1].el.scrollIntoView({block: 'center'})"); A.wait_for_timeout(1200)
    r = A.evaluate("""(() => { const S = i => [...document.querySelectorAll(`#vw .vwp[data-i="${i}"] .textLayer span`)].filter(s => s.firstChild?.nodeType === 3 && s.textContent.trim()), a = S(0).at(-1), z = S(1)[0], r = document.createRange();
      r.setStart(a.firstChild, 0); r.setEnd(z.firstChild, z.textContent.length); getSelection().removeAllRanges(); getSelection().addRange(r); const w = [vwClean(a.textContent), vwClean(z.textContent)]; vwFromSel(0); return [w, db.papers[0].pdf.ann.map(x => [x.p, x.t])]; })()""")
    eq('un subrayado que cruza dos páginas: cada uno, con el texto de la suya', r[1], [[0, r[0][0]], [1, r[0][1]]])
    A.evaluate("vwUndo()")
    # ---- B19: el menú se cierra al pulsar fuera también después de escribir en su cuadro
    A.evaluate("vwMenu(null, '<input id=\"tx\"><button data-keep>x</button>')"); A.wait_for_timeout(50); A.click('#tx'); A.wait_for_timeout(50)
    eq('pulsar dentro del menú no lo cierra', A.evaluate("$('#vwMenu').hidden"), False)
    A.mouse.click(300, 700); A.wait_for_timeout(50); eq('y después, pulsar fuera sí (PDF)', A.evaluate("$('#vwMenu').hidden"), True)
    A.click('#vwMoreB'); A.wait_for_timeout(50); eq('⋯ lo vuelve a abrir', A.evaluate("$('#vwMenu').hidden"), False)
    A.evaluate("vwClose()"); A.wait_for_timeout(300)
    # ---- B17: fórmulas y dibujos en un EPUB
    A.evaluate("pdfOpen('p2', 1)"); A.wait_for_timeout(1500)
    eq('la fórmula se pinta, con su texto alternativo', A.evaluate("(s => [s.getAttribute('aria-label'), !!s.shadowRoot.querySelector('math msup'), s.shadowRoot.textContent, s.getBoundingClientRect().width > 20])($('#epDoc .epmath'))"), ['E=mc^2', True, 'E=mc2', True])
    eq('su texto no cuenta en el del capítulo: los subrayados ya hechos no se mueven', A.evaluate("$('#ep0-p').textContent"), 'La energía es  según Einstein.')
    eq('fórmula en su línea, solo con lo permitido', A.evaluate("(r => [r.querySelector('math').getAttribute('display'), r.textContent, r.querySelectorAll('script, [onclick], [href]').length])(document.querySelectorAll('#epDoc .epmath')[1].shadowRoot)"), ['block', 'a[x,y]', 0])
    eq('sin nada que pintar, sale el texto alternativo', A.evaluate("document.querySelectorAll('#epDoc .epmath')[2].shadowRoot.textContent"), 'solo texto')
    eq('el dibujo SVG sale como imagen', A.evaluate("(i => [i.src.startsWith('blob:'), i.naturalWidth, i.alt, Math.round(i.getBoundingClientRect().width)])($('#epDoc img.epsvg'))"), [True, 120, 'Un círculo', 120])
    eq('nada del libro se ejecuta', A.evaluate("typeof window.PWNED"), 'undefined')
    if SHOTS: A.screenshot(path=f'{SHOTS}/epub_formulas.png')
    A.evaluate("epMenu(null, '<input id=\"tx2\">')"); A.wait_for_timeout(50); A.click('#tx2'); A.mouse.click(300, 700); A.wait_for_timeout(50)
    eq('el menú del EPUB también se cierra', A.evaluate("$('#epMenu').hidden"), True)
    A.evaluate("epClose()"); A.wait_for_timeout(200)
    # ---- B18: el resumen en PDF
    TX = "σ ≥ 0,5 − ∑ ∈ Ω; Erdős, Łódź, Привет y ñ"
    r = A.evaluate("""async t => { const bad = new Set(), D = [{p: {}, cite: 'Erdős, P. (2020). *Teoría α-β*. **Łódź**.', pdfs: [{name: 'x', ep: false, L: [{k: 'hl', p: 0, q: [0, 0, 1, 1], c: '#ffd400', t, m: 'μ y 中😀'}]}]}], u = await sumPdf(D, bad);
      const L = await vwLib(), d = await L.getDocument({data: u.slice()}).promise, i = (await (await d.getPage(1)).getTextContent()).items.map(x => x.str).join(''); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192)); return [i, [...bad], btoa(s)]; }""", TX)
    eq('el resumen en PDF conserva los símbolos', [x in r[0] for x in ['«' + TX + '»', 'Erdős, P. (2020). Teoría α-β. Łódź.', 'μ y ??']], [True, True, True])
    eq('y dice cuáles no puede escribir', r[1], ['中', '😀'])
    if SHOTS: pathlib.Path(SHOTS, 'resumen.pdf').write_bytes(base64.b64decode(r[2]))
    eq('sin símbolos raros no se carga la otra fuente', A.evaluate("(async () => { let n = 0; const f = window.fetch; window.fetch = (...a) => { if (/Liberation/.test(a[0])) n++; return f(...a); }; await sumPdf([{p: {}, cite: 'Pérez, J. (2020).', pdfs: []}]); window.fetch = f; return n; })()"), 0)
    # ---- B21: LaTeX al importar
    BIB = r'''@article{k1, author = {Dvo{\v r}{\'a}k, Anton{\'\i}n and S{\o}ren~Kierkegaard and Wa{\l}{\k e}sa, Lech}, title = {\emph{Homo} {\it sapiens} \& 50\% of \textbf{{\AA}ngstr{\"o}m} {\ae}on -- A\_b C\textasciitilde{}D}, journal = {Rev}, year = 2020, pages = {1--9}, url = {https://a.b/~ana/x--y\_z}, doi = {10.1/a--b\_c}}'''
    r = A.evaluate("t => { const r = parseBib(t)[0]; return [r.authors, r.title, r.pages, r.url, r.doi]; }", BIB)
    eq('acentos, letras y órdenes de LaTeX', r, [['Dvořák, Antonín', 'Kierkegaard, Søren', 'Wałęsa, Lech'], 'Homo sapiens & 50% of Ångström æon – A_b C~D', '1-9', 'https://a.b/~ana/x--y_z', '10.1/a--b_c'])
    eq('ida y vuelta de los signos especiales', A.evaluate(r"parseBib(bibtex([P('z', '100% a_b & c#d $5 e^f ~g h\\i')]))[0].title"), r'100% a_b & c#d $5 e^f ~g h\i')
    # ---- C3 y C6
    eq('CSL-JSON lleva la abreviatura, y vuelve', A.evaluate("(j => [j['title-short'], parseCsl(JSON.stringify([j]))[0].abbr])(cslItem(P('l', 'Constitución Española', {type: 'legislacion', abbr: 'CE'})))"), ['CE', 'CE'])
    eq('claves de cita sin palabras vacías', A.evaluate("['Para una teoría', 'Sobre los mapas', 'With great power', 'Según Ortega', 'Pero que'].map(t => bibBase(P('x', t)))"), ['perez2024teoria', 'perez2024mapas', 'perez2024great', 'perez2024ortega', 'perez2024'])
    # ---- B22: de madrugada, la fecha de aquí
    A.clock.install(time='2026-07-10T23:30:00Z')
    eq('a la 1:30 de Madrid ya es día 11', A.evaluate("[dayISO(), rlDay(), rmToday(), sumFile('md'), (citarMark(db.papers[0]), db.papers[0].cited)]"), ['2026-07-11'] * 3 + ['Resumen de anotaciones 2026-07-11.md', '2026-07-11'])
    eq('sin errores de JavaScript', errs, [])
    srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

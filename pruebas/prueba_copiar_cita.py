# Pruebas de «❝ Copiar con su cita» y de las citas del EPUB (v0.45, Chromium):
#  · PDF (pruebas/prueba_citas_ay.pdf y prueba_citas.pdf, hechos con pruebas/hacer_pdf_citas.py): un clic en la barra de la selección copia «texto» (autor, año, página
#    impresa); si el texto cita a otro autor, sale como cita de segunda mano, sin la marca original; la tarjeta deja quitarlo, elegir otra referencia o escribirla, y
#    cambiar o quitar la página; en cada estilo y formato; un subrayado ya hecho guarda la página impresa y el autor citado, y se cambian en su menú,
#    en la ventanita o desplegado en el panel de Anotaciones, sin copiar nada hasta pulsar ❝.
#  · EPUB (se hace aquí): bibliografía por capítulo, citas enlazadas y sin enlazar, volados, la tarjeta, la pestaña Referencias, las relaciones y la página de la edición impresa.
import sys, json, os, io, base64, zipfile, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve(); SHOTS = os.environ.get('SHOTS')
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

def epub():
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w')
    z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip')
    z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="O/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    z.writestr('O/c.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">x</dc:identifier><dc:title>Libro de citas</dc:title><dc:language>es</dc:language></metadata><manifest>'
        + ''.join(f'<item id="c{k}" href="c{k}.xhtml" media-type="application/xhtml+xml"/>' for k in (1, 2, 3)) + '</manifest><spine>' + ''.join(f'<itemref idref="c{k}"/>' for k in (1, 2, 3)) + '</spine></package>')
    h = lambda s: f'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body>{s}</body></html>'
    # 1: autor y año; una enlazada, las demás escritas; páginas de la edición impresa
    z.writestr('O/c1.xhtml', h('<span epub:type="pagebreak" id="p10" title="10"></span><h1>Uno</h1><p>La práctica espaciada mejora la memoria (<a href="#r2">Smith &amp; Jones, 2010</a>). También en grupos grandes, según Brown et al. (2020a).</p>'
        '<p>En 2010 no había <em>más</em> datos.<span epub:type="pagebreak" id="p11" title="11"></span> El informe lo confirma (García López, 2018; <a href="#r2">Smith &amp; Jones, 2010</a>).</p><p>Un párrafo sin citas para copiar tal cual.</p>'
        '<h2>Referencias</h2><p id="r1">Brown, A. B., Green, C., &amp; White, D. (2020a). Large groups and spaced practice in the classroom. <i>Journal of Tests</i>, 12(1), 1-20.</p>'
        '<p id="r2">Smith, J., &amp; Jones, K. L. (2010). Spaced practice and memory. <i>Memory Review</i>, 7(2), 100-120.</p><p id="r3">García López, M. (2018). Memoria y aula en la escuela primaria. <i>Revista de Pruebas</i>, 3(1), 5-19.</p>'
        '<h2>Anexo</h2><p>Esto ya no es bibliografía, aunque diga 2019 y sea un párrafo largo.</p>'))
    z.writestr('O/c2.xhtml', h('<h1>Dos</h1>' + ''.join(f'<p>Relleno {k} del capítulo dos, sin ninguna cita.</p>' for k in range(30))))
    z.writestr('O/c3.xhtml', h('<h1>Tres</h1><p>Otro libro confirma lo dicho (Brown et al., 2020a).</p>'))
    z.close(); return base64.b64encode(b.getvalue()).decode()
def epub_num():   # numerado y con volados: <ol> sin números escritos, «2–4» con dos enlaces, un volado sin enlazar, una nota al pie y un exponente
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w')
    z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip')
    z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    z.writestr('c.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">y</dc:identifier><dc:title>Volados</dc:title><dc:language>es</dc:language></metadata><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>')
    R = ['Adams J, Baker K. Practice makes progress in medical training. J Test Educ. 2001;3:1-5.', 'Clark L. Feedback from experts and novices. Med Test. 2002;4:10-9.', 'Davis M, Evans N, Ford O. Expert feedback in practice. Test Trials. 2003;5:20-9.', 'Green P. Agreement among studies on practice. Rev Test. 2004;6:30-9.', 'Hall Q, Irwin R. Practice and time. Cohort J. 2005;7:40-9.']
    z.writestr('c1.xhtml', '<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body><h1>Volados</h1>'
        '<p>Aprender depende de la práctica<sup><a href="#b1">1</a></sup> y de los comentarios.<sup><a href="#b2">2</a>–<a href="#b4">4</a></sup> La dosis fue de 10<sup>2</sup> unidades.<sup><a epub:type="noteref" href="#n1">1</a></sup></p>'
        '<p>El efecto crece con el tiempo.<sup>5</sup> Y se mantiene<sup><a href="#b1">1</a>,<a href="#b3">3</a></sup> después.</p><p>Todo encaja<sup><a href="#b2">2</a></sup> y punto.</p>'
        '<h2>Bibliografía</h2><ol>' + ''.join(f'<li id="b{k + 1}"><p>{r}</p></li>' for k, r in enumerate(R)) + '</ol><aside epub:type="footnote" id="n1"><p>Una nota al pie cualquiera.</p></aside></body></html>')
    z.close(); return base64.b64encode(b.getvalue()).decode()

PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['García, Ana', 'Ruiz, Luis', 'Sanz, Eva'], year: 2024, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [db.sections[0]?.id].filter(Boolean), ...o})"
FILE = "(async f => new File([await (await fetch('pruebas/' + f)).blob()], f, {type: 'application/pdf'}))"
B64F = "((b, name) => new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, {type: 'application/epub+zip'}))"
SEL = """((root, a, b) => { const L = []; for (const l of document.querySelectorAll(root)) { const w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) L.push(n); }
  const f = (s, end) => { for (const n of L) { const i = n.data.indexOf(s); if (i >= 0) return [n, end ? i + s.length : i]; } throw Error('no está: ' + s); }; const r = document.createRange(), A = f(a), B = f(b, true); r.setStart(...A); r.setEnd(...B);
  const g = getSelection(); g.removeAllRanges(); g.addRange(r); })"""
PORT = 8805
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 800}, service_workers='block', permissions=['clipboard-read', 'clipboard-write'])
        c.route(lambda u: 'localhost' not in u, lambda r: r.fulfill(status=404, body='{}'))
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
        A.add_init_script("window.ASK_AUTO = 'accept'")
        A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate(f"window.P = {PAPER}; window.FILE = {FILE}; 0")
        A.evaluate("""(async () => { db.settings.pdfTab = 'app'; db.settings.vwMode = 'full'; db.papers.length = 0;
          db.papers.push(P('a', 'Aula', {pdf: {name: 'prueba_citas_ay.pdf'}}), P('v', 'Volados', {pdf: {name: 'prueba_citas.pdf'}}), P('e', 'Libro', {pdf: {name: 'libro.epub'}}), P('w', 'Volados EPUB', {pdf: {name: 'vol.epub'}}),
            P('sm', 'Spaced practice and memory', {authors: ['Smith, John', 'Jones, Kate L.'], year: 2010}));
          PDF_FILES.set('a', await FILE('prueba_citas_ay.pdf')); PDF_FILES.set('v', await FILE('prueba_citas.pdf')); markDirty(); render(); })()""")
        A.evaluate(f"(([x, y]) => {{ PDF_FILES.set('e', {B64F}(x, 'libro.epub')); PDF_FILES.set('w', {B64F}(y, 'vol.epub')); }})", [epub(), epub_num()])
        def until(js):   # la CSP no deja usar wait_for_function
            for _ in range(75):
                if A.evaluate(f'!!({js})'): return
                A.wait_for_timeout(200)
            raise TimeoutError(js)
        clip = lambda: A.evaluate('navigator.clipboard.readText()')
        def cp(x, y, ep=False, key=False):
            A.evaluate(f"({SEL})({json.dumps('#epDoc' if ep else '#vw .textLayer')}, {json.dumps(x)}, {json.dumps(y)})"); A.wait_for_timeout(350)
            if key: A.evaluate("$('#vwScroll').focus()"); A.keyboard.press('q')
            else: A.click('#epSel .vwselc' if ep else '#vwSel .vwselc')
            A.wait_for_selector('#citCard'); A.wait_for_timeout(120); return clip()
        # ===== PDF, autor y año
        A.evaluate("pdfOpen('a')"); until("LC.cit && LC.pn && typeof citarCopy === 'function'")
        eq('bibliografía sin números y con sangría francesa', A.evaluate("LC.bib.map(r => r.s.slice(0, 14))"), ['Brown, A. B., ', 'Brown, A. B., ', 'García López, ', 'Miller, T. (19', 'Smith, J., & J', 'World Health O'])
        eq('citas: 2020a y 2020b, la partida entre dos líneas (una sola), las enlazadas (sin repetir) y la del apéndice', A.evaluate("[...LC.cit.pages].flatMap(([i, v]) => v.map(c => [i, c.lbl, c.ks[0], !!c.cont]))"),
           [[0, 'Smith & Jones, 2010', 4, False], [0, 'Brown et al., 2020a', 0, False], [0, 'Brown et al., 2020b', 1, False], [0, 'Brown et al., 2020b', 1, True], [0, 'Miller (1999)', 3, False], [0, 'World Health Organization, 2015', 5, False], [2, 'García López, 2018', 2, False]])
        eq('cuántas veces se cita cada una', A.evaluate("[LC.cit.n, LC.bib[1].pg, LC.bib[2].pg]"), [6, [1], [3]])
        eq('página impresa: 45 a 47', A.evaluate("[lcPg(0), lcPg(2)]"), ['45', '47'])
        eq('un clic: texto, autor, año y página impresa', cp('This last', 'at all'), '«This last sentence of the page has no citation in it at all» (García et al., 2024, p. 45)')
        eq('la tarjeta: sin marcar «Cita a otro autor»', A.evaluate("[$('#citCard .vwk').textContent, ...[...document.querySelectorAll('#citCard input[type=checkbox]')].map(x => x.checked), $('#citP').value]"), ['✓ Copiado con su cita', False, True, '45'])
        eq('cita a otro, justo detrás de lo elegido', cp('Spaced practice', 'long term memory'), '«Spaced practice improves long term memory» (Smith y Jones, 2010, citado en García et al., 2024, p. 45)')
        if SHOTS: A.screenshot(path=SHOTS + '/citar_pdf.png')
        A.uncheck('#citCard .citck input >> nth=0'); A.wait_for_timeout(200)
        eq('sin la marca: vuelve a copiar la normal', clip(), '«Spaced practice improves long term memory» (García et al., 2024, p. 45)')
        A.check('#citCard .citck input >> nth=0'); A.wait_for_timeout(200); A.uncheck('#citCard .citpg input[type=checkbox]'); A.wait_for_timeout(200)
        eq('sin página', clip(), '«Spaced practice improves long term memory» (Smith y Jones, 2010, citado en García et al., 2024)')
        eq('sin página: se recuerda', cp('This last', 'at all'), '«This last sentence of the page has no citation in it at all» (García et al., 2024)')
        A.check('#citCard .citpg input[type=checkbox]'); A.wait_for_timeout(150); A.fill('#citP', '45-46'); A.wait_for_timeout(500)
        eq('otra página, escrita a mano', clip(), '«This last sentence of the page has no citation in it at all» (García et al., 2024, pp. 45-46)')
        eq('la cita va dentro del texto elegido: se quita y pasa detrás', cp('Spaced practice', '2010)'), '«Spaced practice improves long term memory» (Smith y Jones, 2010, citado en García et al., 2024, p. 45)')
        t = '«helps in larger groups, as shown before (Brown et al., 2020a; Brown et al., 2020b) and in schools of several countries» '
        eq('dos citas dentro: la primera, sin tocar el texto', cp('helps in larger', 'several countries'), t + '(Brown et al., 2020a, citado en García et al., 2024, p. 45)')
        A.select_option('#citCard select', 'i1'); A.wait_for_timeout(200); eq('elegir la segunda', clip(), t + '(Brown et al., 2020b, citado en García et al., 2024, p. 45)')
        A.select_option('#citCard select', 'b2'); A.wait_for_timeout(200); eq('elegir otra de la bibliografía', clip(), t + '(García López, 2018, citado en García et al., 2024, p. 45)')
        A.select_option('#citCard select', 'm'); A.fill('#citW', 'Pérez y Gil'); A.fill('#citY', '1987'); A.wait_for_timeout(500); eq('escribirla a mano', clip(), t + '(Pérez y Gil, 1987, citado en García et al., 2024, p. 45)')
        eq('el nombre dentro de la frase se queda', cp('similar, although', 'suspected it'), '«similar, although Miller (1999) already suspected it» (Miller, 1999, citado en García et al., 2024, p. 45)')
        A.keyboard.press('Escape'); A.wait_for_timeout(150); eq('Esc cierra la tarjeta, no el visor', A.evaluate("[!!$('#citCard'), VW.open]"), [False, True])
        eq('con la tecla Q', cp('This last', 'at all', key=True), '«This last sentence of the page has no citation in it at all» (García et al., 2024, p. 45)')
        W = {'mla': '(Smith y Jones citado en García et al. 45)', 'chicago_af': '(Smith y Jones 2010, citado en García y otros 2024, 45)', 'une_nf': '(Smith y Jones 2010, citado por García et al. 2024, p. 45)', 'derecho': '(Smith y Jones, 2010, citado en García et al., 2024, p. 45)',
             'une_num': 'Smith y Jones (2010), citado por [nº, p. 45]', 'vancouver': 'Smith y Jones (2010), citado en (nº, p. 45)', 'ieee': 'Smith and Jones (2010), as cited in [nº, p. 45]'}
        got = {}
        for k in W: A.evaluate(f"db.settings.mainStyle = '{k}'"); got[k] = cp('Spaced practice', '2010)').replace('«Spaced practice improves long term memory» ', '')
        eq('citado en, en cada estilo', got, W)
        A.evaluate("db.settings.mainStyle = 'chicago_nb'")
        eq('Chicago notas: la referencia entera, citado en la nota de lo leído', cp('Spaced practice', '2010)').split('Nota: ')[1], 'Smith, J., & Jones, K. L. (2010). Spaced practice and memory. Memory Review, 7(2), 100-120. https://doi.org/10.1000/smith, citado en Ana García et al., “Aula,” Revista (2024): 45.')
        A.evaluate("db.settings.mainStyle = 'apa'; ex().secPhr = 'como'"); eq('Detalles: «como se citó en»', cp('Spaced practice', '2010)').split('» ')[1], '(Smith y Jones, 2010, como se citó en García et al., 2024, p. 45)')
        A.evaluate("delete ex().secPhr; ex().lang = 'en'"); eq('en inglés', cp('Spaced practice', '2010)').split('” ')[1], '(Smith & Jones, 2010, as cited in García et al., 2024, p. 45)')
        A.evaluate("ex().lang = 'es'"); got = {}
        for f in ('tex', 'typst', 'md'): A.evaluate(f"db.settings.citeFmt = '{f}'"); got[f] = cp('Spaced practice', '2010)').split('» ')[1].replace(A.evaluate("db.papers[0].key"), 'CLAVE')
        eq('LaTeX, Typst y Markdown', got, {'tex': 'Smith y Jones (2010), citado en \\cite[p.~45]{CLAVE}', 'typst': 'Smith y Jones (2010), citado en @CLAVE[p. 45]', 'md': '[Smith y Jones, 2010, citado en @CLAVE, p. 45]'})
        A.evaluate("db.settings.citeFmt = 'word'")
        # ---- un subrayado: guarda la página impresa y a quién cita; desde su ventanita, lo mismo
        A.evaluate(f"({SEL})('#vw .textLayer', 'Spaced practice', 'long term memory')"); A.wait_for_timeout(350); A.click('#vwSel .vwc'); A.wait_for_timeout(200)
        eq('un subrayado nuevo guarda la página impresa y a quién cita', A.evaluate("(a => [a.pg, a.sc.w, a.sc.y, /^Smith, J/.test(a.sc.r)])(annClean(vwAnns())[0])"), ['45', 'Smith y Jones', '2010', True])
        A.evaluate("vwPopOpen(vwAnns()[0].id)"); A.wait_for_timeout(150); eq('la ventanita enseña cómo saldrá la cita', A.evaluate("$('#vwPop .citpv').textContent"), '(Smith y Jones, 2010, citado en García et al., 2024, p. 45)')
        A.click('#vwPop button:has-text("Con su cita")'); A.wait_for_timeout(200)
        eq('desde el subrayado: copia, sin tarjeta y sin cerrar el menú', [clip(), A.evaluate("[!!$('#citCard'), $('#vwPop').hidden]")], ['«Spaced practice improves long term memory» (Smith y Jones, 2010, citado en García et al., 2024, p. 45)', [False, False]])
        A.evaluate("navigator.clipboard.writeText('otra cosa')"); A.uncheck('#vwPop .citck input >> nth=0'); A.wait_for_timeout(200)
        eq('quitarlo se guarda en el subrayado, sin copiar nada', [clip(), A.evaluate("[vwAnns()[0].sc.w, annCite(db.papers[0], vwAnns()[0]), $('#vwPop .citpv').textContent]")], ['otra cosa', ['', '(García et al., 2024, p. 45)', '(García et al., 2024, p. 45)']])
        A.evaluate("vwPopOpen(vwAnns()[0].id); vwToNote()"); A.wait_for_timeout(400)
        eq('«A las notas»: con la página impresa, y su botón abre la del archivo', A.evaluate("(P => { const n = P.notes.at(-1); return [n.content, /svPg\\('a',1,1\\)[^>]*>p\\. 45</.test(svMd(P, n))]; })(db.papers.find(p => p.id === 'a'))"), ['«Spaced practice improves long term memory» (p. 45)', True])
        # ---- el panel de Anotaciones: el mismo menú, desplegado en la fila
        A.evaluate("vwPopClose()")
        for x, y in (('Miller (1999)', 'suspected it'), ('This last', 'at all')): A.evaluate(f"({SEL})('#vw .textLayer', {x!r}, {y!r})"); A.wait_for_timeout(350); A.click('#vwSel .vwc'); A.wait_for_timeout(200)
        A.evaluate("VW.tab = 'ann'; vwSide(true)"); A.wait_for_timeout(200); LIN = "[...document.querySelectorAll('#vwSide .vwiw')].map(r => r.querySelector('.vwic')?.textContent)"
        CARD = "[VW.popS, $('#vwPop').hidden, document.querySelectorAll('#vwSide .vwiw.open').length, document.querySelectorAll('#vwCm').length]"
        eq('panel: cada fila, con la página impresa y cómo se citará', [A.evaluate(LIN), A.evaluate("$('#vwSide .vwi small').textContent")], [['❝ García et al., 2024, p. 45', '❝ Miller, 1999, citado en García et al., 2024, p. 45', '❝ García et al., 2024, p. 45'], 'p. 45 · 🖍'])
        A.click('#vwSide .vwi >> nth=1'); A.wait_for_timeout(300)
        eq('panel: al pulsar una fila se despliega ahí, sin ventanita', A.evaluate(CARD), [True, True, 1, 1])
        if SHOTS: A.screenshot(path=SHOTS + '/panel_cita.png')
        A.focus('#vwSide .citsec select'); A.select_option('#vwSide .citsec select', 'b2'); A.wait_for_timeout(200)
        eq('panel: elegir otra referencia la guarda, sin copiar', [clip(), A.evaluate("[vwAnns()[1].sc.w, $('#vwSide .citpv').textContent, document.activeElement.tagName]")], ['otra cosa', ['García López', '(García López, 2018, citado en García et al., 2024, p. 45)', 'SELECT']])
        A.click('#vwSide .vwed .pri'); A.wait_for_timeout(200); eq('panel: ❝ copia con lo elegido', clip(), '«Miller (1999) already suspected it» (García López, 2018, citado en García et al., 2024, p. 45)')
        A.select_option('#vwSide .citsec select', 'm'); A.fill('#cedW', 'Pérez y Gil'); A.fill('#cedY', '1987'); A.fill('#cedP', '46'); A.click('#vwSide .vwix >> nth=1'); A.wait_for_timeout(200)
        eq('panel: plegar guarda lo que se estaba escribiendo', [A.evaluate("[vwAnns()[1].sc, vwAnns()[1].pg]"), A.evaluate(LIN)[1], A.evaluate(CARD)], [[{'w': 'Pérez y Gil', 'y': '1987'}, '46'], '❝ Pérez y Gil, 1987, citado en García et al., 2024, p. 46', [False, True, 0, 0]])
        A.click('#vwSide .vwix >> nth=1'); A.wait_for_timeout(150); A.click('#vwCm'); A.keyboard.type('Muy bueno '); A.click('#vwSide .vwed .vwc[style*="#ff6b6b"]'); A.wait_for_timeout(250)
        eq('panel: el color y el comentario, y el foco no se pierde', A.evaluate("[vwAnns()[1].c, vwAnns()[1].m.trim(), $('#vwCm').value.trim(), document.activeElement.dataset.onclick, VW.popS]"), ['#ff6b6b', 'Muy bueno', 'Muy bueno', 'vwPopColor(3)', True])
        A.focus('#vwCm'); A.keyboard.press('End'); A.keyboard.type('de verdad '); A.wait_for_timeout(900); A.evaluate("vwSideDraw()"); eq('panel: repintar la lista no quita lo escrito ni el cursor', A.evaluate("[$('#vwCm').value.endsWith('de verdad '), document.activeElement.id, $('#vwCm').selectionStart === $('#vwCm').value.length]"), [True, 'vwCm', True])
        A.evaluate("$('#vwScroll').focus()"); A.keyboard.press('1'); A.keyboard.press('Delete'); A.wait_for_timeout(150); eq('panel: con el foco en la página, las teclas de color y Supr no tocan el subrayado', A.evaluate("[vwAnns().length, vwAnns()[1].c]"), [3, '#ff6b6b'])
        A.keyboard.press('Escape'); A.wait_for_timeout(150); eq('panel: Esc lo pliega, no cierra el visor', A.evaluate("[VW.popS, VW.open, VW.side]"), [False, True, True])
        A.click('#vwSide .vwix >> nth=1'); A.wait_for_timeout(1600); A.uncheck('#vwSide .citck input >> nth=0'); A.wait_for_timeout(150); A.evaluate("vwUndo()"); A.wait_for_timeout(300)
        eq('panel: Deshacer devuelve la cita, también a la vista', A.evaluate("[vwAnns()[1].sc.w, $('#vwSide .citpv').textContent, vwAnns()[1].m.trim()]"), ['Pérez y Gil', '(Pérez y Gil, 1987, citado en García et al., 2024, p. 46)', 'Muy bueno de verdad'])
        A.evaluate("vwPopOpen(vwAnns()[2].id)"); A.wait_for_timeout(200); eq('al tocar en el texto, la ventanita; y el panel se pliega', A.evaluate(CARD), [False, False, 0, 1])
        A.check('#vwPop .citck input >> nth=0'); A.select_option('#vwPop .citsec select', 'b0'); A.wait_for_timeout(200); eq('lo que se cambia en la ventanita se ve en el panel', A.evaluate(LIN)[2], '❝ Brown et al., 2020a, citado en García et al., 2024, p. 45')
        A.evaluate("vwPopClose(); setCfg('annFmt', 'cite'); vwExpCopy()"); A.wait_for_timeout(200)
        eq('copiar todas, cada una con su cita', clip().split('\n\n'), ['«Spaced practice improves long term memory» (García et al., 2024, p. 45)', '«Miller (1999) already suspected it» (Pérez y Gil, 1987, citado en García et al., 2024, p. 46)\nMuy bueno de verdad', '«This last sentence of the page has no citation in it at all» (Brown et al., 2020a, citado en García et al., 2024, p. 45)'])
        A.evaluate("(h => { for (const a of h.ann) { delete a.sc; delete a.pg; } vwDrawAnn(); })(vwHolders()[0])"); A.wait_for_timeout(100)
        eq('los subrayados antiguos: la cita se saca al enseñarla', A.evaluate(LIN), ['❝ Smith y Jones, 2010, citado en García et al., 2024, p. 45', '❝ Miller, 1999, citado en García et al., 2024, p. 45', '❝ García et al., 2024, p. 45'])
        A.click('#vwSide .vwix >> nth=0'); A.wait_for_timeout(150); A.click('#vwSide .vwix >> nth=0'); A.evaluate("vwExpCopy()"); A.wait_for_timeout(150)
        eq('… y se copia igual, sin guardar nada', [A.evaluate("vwAnns().some(a => a.sc || a.pg)"), clip().split('\n\n')[0]], [False, '«Spaced practice improves long term memory» (Smith y Jones, 2010, citado en García et al., 2024, p. 45)'])
        A.click('#vwSide .vwix >> nth=0'); A.wait_for_timeout(100); A.uncheck('#vwSide .citck input >> nth=0'); A.wait_for_timeout(150); eq('… solo si cambias algo', A.evaluate("vwAnns().map(a => [a.sc?.w, a.pg])"), [['', '45'], [None, None], [None, None]])
        A.evaluate("vwClose()"); A.wait_for_timeout(400); eq('cerrar el visor no deja nada abierto', A.evaluate("[VW.pop, VW.popS, document.querySelectorAll('#vwCm').length]"), [None, False, 0])
        # ===== PDF con volados
        A.evaluate("pdfOpen('v')"); until("LC.cit && LC.pn && LC.gen === VW.gen")
        eq('volados: fuera los números, y el primero que cita', cp('Learning depends', 'experts.'), '«Learning depends on practice and on feedback from experts.» (Adams y Baker, 2001, citado en García et al., 2024, p. 1)')
        eq('para elegir, los tres', A.evaluate("[...document.querySelector('#citCard optgroup').children].map(o => o.textContent)"), ['Adams y Baker (2001)', 'Clark (2002)', 'Davis et al. (2003)'])
        A.evaluate("vwClose()"); A.wait_for_timeout(400)
        # ===== EPUB, autor y año
        A.evaluate("pdfOpen('e')"); until("EP.open && EC.gen === EP.gen && EC.n && document.querySelector('#epDoc .epcit') && typeof citarCopy === 'function'"); A.wait_for_timeout(300)
        eq('EPUB: la bibliografía, sin el anexo', A.evaluate("EC.bib.map(r => [r.i, r.s.slice(0, 12)])"), [[0, 'Brown, A. B.'], [0, 'Smith, J., &'], [0, 'García López']])
        eq('EPUB: citas enlazadas y escritas, también en otro capítulo', A.evaluate("[...EC.cits].flatMap(([i, v]) => v.map(c => [i, c.lbl, c.ks[0], c.kd]))"), [[0, 'Smith & Jones, 2010', 1, 'ay'], [0, 'Brown et al. (2020a)', 0, 'ay'], [0, 'García López, 2018', 2, 'ay'], [0, 'Smith & Jones, 2010', 1, 'ay'], [2, 'Brown et al., 2020a', 0, 'ay']])
        eq('EPUB: marcar las citas no cambia el texto', A.evaluate("EP.secs.every((s, i) => s.textContent.length === EP.len[i])"), True)
        A.click('#epDoc .epcit >> nth=1'); A.wait_for_timeout(250)
        eq('EPUB: tocar una cita, su tarjeta', A.evaluate("[$('#lcCard').hidden, $('#lcCard .vwk').textContent, $('#lcCard .lcraw').textContent.slice(0, 11), $('#lcCard').parentElement.id]"), [False, '❝ Referencia (Brown et al. 2020a)', 'Brown, A. B', 'ep'])
        if SHOTS: A.screenshot(path=SHOTS + '/epub_tarjeta.png')
        A.click('#lcCard button[data-onclick="lcGo()"]'); A.wait_for_timeout(250); eq('EPUB: «Ir» lleva a la referencia, con «Volver»', A.evaluate("[$('#lcCard').hidden, !!$('#epBack') && !$('#epBack').hidden, EC.bib[0].el.classList.contains('epcitf')]"), [True, True, True])
        A.evaluate("lnEpBack()"); A.evaluate("epPanel('refs')"); A.wait_for_timeout(300)
        eq('EPUB: pestaña Referencias', A.evaluate("[document.querySelectorAll('#epSide .lcref').length, $('#epSide .lcref small').textContent, $('#epSide .lcref .lcst').textContent, document.querySelectorAll('#epSide .lcra.ok').length]"), [3, 'cap. 1 · citada en cap. 1, 3', '2×', 1])
        if SHOTS: A.screenshot(path=SHOTS + '/epub_refs.png')
        A.click('#epSide .lcl'); A.wait_for_timeout(200); eq('EPUB: enlazar como «cita a»', A.evaluate("db.papers.find(p => p.id === 'e').refTo"), ['sm'])
        A.click('#epSide .lcref .lcra[aria-label="Siguiente cita"]'); A.wait_for_timeout(200); eq('EPUB: de cita en cita', A.evaluate("$('#epSide .lcref .lcst').textContent"), '1/2')
        A.fill('#epSide .lcq input', 'memory review'); eq('EPUB: filtrar', A.evaluate("[...document.querySelectorAll('#epSide .lcref')].filter(x => !x.hidden).length"), 1)
        A.evaluate("epSideClose(); epGoLoc({i: 0, f: 0})"); A.wait_for_timeout(200)
        eq('EPUB: copiar con su cita, con la página de la edición impresa', cp('La práctica espaciada', 'la memoria', ep=True), '«La práctica espaciada mejora la memoria» (Smith y Jones, 2010, citado en García et al., 2024, p. 10)')
        eq('EPUB: sin citas dentro', cp('Un párrafo sin', 'tal cual.', ep=True), '«Un párrafo sin citas para copiar tal cual.» (García et al., 2024, p. 11)')
        A.evaluate(f"({SEL})('#epDoc', 'El informe', 'lo confirma')"); A.wait_for_timeout(350); A.click('#epSel .vwc'); A.wait_for_timeout(250)
        eq('EPUB: un subrayado guarda la página y a quién cita', A.evaluate("(a => [a.t, a.pg, a.sc.w, a.sc.y])(annClean(epAnns())[0])"), ['El informe lo confirma', '11', 'García López', '2018'])
        A.evaluate("epPopOpen(epAnns()[0].id)"); A.click('#epPop button:has-text("Con su cita")'); A.wait_for_timeout(200)
        eq('EPUB: desde el subrayado', clip(), '«El informe lo confirma» (García López, 2018, citado en García et al., 2024, p. 11)')
        A.evaluate("epPopClose(); EP.tab = 'ann'; EP.side = true; epSideShow()"); A.wait_for_timeout(200); A.click('#epSide .vwi'); A.wait_for_timeout(250)
        eq('EPUB: el panel despliega el mismo menú', A.evaluate("[EP.popS, $('#epPop').hidden, $('#epSide .citpv').textContent, document.querySelectorAll('#epCm').length]"), [True, True, '(García López, 2018, citado en García et al., 2024, p. 11)', 1])
        A.fill('#cedP', '12'); A.fill('#epCm', 'Ojo'); A.wait_for_timeout(1000); eq('EPUB: la página y el comentario se guardan mientras se escribe', A.evaluate("[epAnns()[0].pg, epAnns()[0].m, document.activeElement.id, $('#epDoc mark.eph').classList.contains('cm')]"), ['12', 'Ojo', 'epCm', True])
        A.click('#epSide .vwix'); A.wait_for_timeout(150); eq('EPUB: plegado, con su cita y su comentario', A.evaluate("[EP.pop, $('#epSide .vwic').textContent, $('#epSide .vwim').textContent]"), [None, '❝ García López, 2018, citado en García et al., 2024, p. 12', '💬 Ojo'])
        eq('EPUB: se guarda para las relaciones', A.evaluate("rbAll().then(m => m.get('e')?.refs.length)"), 3)
        A.evaluate("epClose()"); A.wait_for_timeout(300)
        # ===== EPUB con volados
        A.evaluate("pdfOpen('w')"); until("EP.open && EC.gen === EP.gen && EC.n && document.querySelector('#epDoc .epcit')"); A.wait_for_timeout(300)
        eq('EPUB numerado: el <ol> da los números', A.evaluate("EC.bib.map(r => r.n)"), [1, 2, 3, 4, 5])
        eq('EPUB numerado: el rango entero, el volado sin enlace, y ni el exponente ni la nota', A.evaluate("EC.cits.get(0).map(c => [c.lbl, c.ks.map(k => EC.bib[k].n), c.kd])"), [['1', [1], 'sup'], ['2', [2], 'sup'], ['4', [4, 3], 'sup'], ['5', [5], 'sup'], ['1', [1], 'sup'], ['3', [3], 'sup'], ['2', [2], 'sup']])
        eq('EPUB numerado: copiar sin los volados', cp('Aprender depende', 'comentarios.', ep=True), '«Aprender depende de la práctica y de los comentarios.» (Adams y Baker, 2001, citado en García et al., 2024, cap. 1)')
        A.click('#epDoc sup .epnr'); A.wait_for_timeout(200); eq('EPUB: la nota al pie sigue abriéndose como nota', A.evaluate("$('#epPop .vwk').textContent"), 'Nota')
        A.evaluate("epClose()"); A.wait_for_timeout(300)
        # ===== una nota del paper
        A.evaluate("db.papers[0].notes.push({id: 'n1', sectionId: '', content: '«Lo dice otro (Lee & Park, 2012)» (p. 46)'}); openPaper('a'); tab = 'notes'; drawD()"); A.wait_for_timeout(300); A.evaluate("copyAsCite('note', D.notes.length - 1)"); A.wait_for_selector('#citCard'); A.wait_for_timeout(150)
        eq('una nota: sin bibliografía a mano, lo escrito en el texto', clip(), '«Lo dice otro» (Lee y Park, 2012, citado en García et al., 2024, p. 46)')
        c.close()
        # ===== en el móvil: la barra cabe, la tarjeta sale abajo y el panel del EPUB se ve
        c = b.new_context(locale='es-ES', viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True, service_workers='block', permissions=['clipboard-read', 'clipboard-write']); c.route(lambda u: 'localhost' not in u, lambda r: r.fulfill(status=404, body='{}'))
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'"); A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000)
        A.evaluate(f"window.P = {PAPER}; db.settings.pdfTab = 'app'; db.settings.vwMode = 'full'; db.papers.length = 0; db.papers.push(P('e', 'Libro', {{pdf: {{name: 'libro.epub'}}}})); 0"); A.evaluate(f"x => {{ PDF_FILES.set('e', {B64F}(x, 'libro.epub')); }}", epub())
        A.evaluate("pdfOpen('e')"); until("EP.open && EC.gen === EP.gen && EC.n && typeof citarCopy === 'function'"); A.wait_for_timeout(400)
        A.evaluate(f"({SEL})('#epDoc', 'El informe', 'lo confirma')"); A.wait_for_timeout(500)
        BOX = "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5 && r.width > 200; }"
        eq('móvil: la barra de la selección cabe entera', [A.evaluate(BOX, '#epSel'), A.evaluate("$('#epSel').scrollWidth <= $('#epSel').clientWidth + 1")], [True, True])
        A.tap('#epSel .vwselc'); A.wait_for_selector('#citCard'); A.wait_for_timeout(200)
        eq('móvil: copiado, y la tarjeta entera en pantalla', [clip(), A.evaluate(BOX, '#citCard')], ['«El informe lo confirma» (García López, 2018, citado en García et al., 2024, p. 11)', True])
        A.evaluate("citarClose(); epPanel('refs')"); A.wait_for_timeout(300); eq('móvil: el panel del EPUB se ve', [A.evaluate(BOX, '#epSide'), A.evaluate("document.querySelectorAll('#epSide .lcref').length")], [True, 3])
        A.evaluate(f"epSideClose(); ({SEL})('#epDoc', 'El informe', 'lo confirma')"); A.wait_for_timeout(400); A.evaluate("epSelColor(0); epPanel('ann')"); A.wait_for_timeout(300); A.tap('#epSide .vwix'); A.wait_for_timeout(300)
        eq('móvil: la flecha despliega el menú sin cerrar el panel', [A.evaluate(BOX, '#epSide'), A.evaluate("[EP.popS, EP.side, $('#epSide .vwed').getBoundingClientRect().bottom <= innerHeight]")], [True, [True, True, True]])
        if SHOTS: A.screenshot(path=SHOTS + '/movil_panel.png')
        A.tap('#epSide .vwi'); A.wait_for_timeout(300); eq('móvil: tocar la fila lleva al texto, con la ventanita y la cita plegada', A.evaluate("[EP.side, EP.popS, $('#epPop').hidden, $('#epPop .cited').classList.contains('cfold')]"), [False, False, False, True])
        A.tap('#epPop button.citpv'); A.wait_for_timeout(200); eq('móvil: … que se despliega al tocarla', [A.evaluate("!!$('#cedP')"), A.evaluate(BOX, '#epPop')], [True, True])
        eq('sin errores', errs, [])
    finally: srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

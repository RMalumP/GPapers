# Tabla de revisión (js/tabla.js): una fila por paper y una columna por sección o etiqueta de nota, con salida a Word y CSV.
import sys, json, os, pathlib, subprocess, time, base64, io, zipfile, csv
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
SHOT = os.environ.get('CAPTURAS')   # carpeta para guardar capturas (opcional)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """(() => { const P = (id, t, o = {}) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2024, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', ...o});
  db.sections = [{id: 's1', name: 'Método', color: '#2457c5', tagIds: []}, {id: 's2', name: 'Encuesta', color: '#2457c5', tagIds: [], parentId: 's1'}, {id: 's3', name: 'Resultados', color: '#1a7f4b', tagIds: []}, {id: 's4', name: 'Vacía', color: '#b3261e', tagIds: []}];
  db.papers.length = 0; db.papers.push(
    P('a', 'Aprender <leyendo>; con "comillas"', {authors: ['García, Ana', 'López, Luis'], year: 2020, venue: 'Revista de Educación', doi: '10.1/a', general: 'Muy útil', notes: [
      {id: 'n1', sectionId: 's1', content: 'Muestra de **120** alumnos & 4 centros\\n- grupo A\\n- grupo B'}, {id: 'n2', sectionId: 's3', content: '- Mejora del 12 %', tags: ['Clave']}, {id: 'n3', sectionId: 's2', also: ['s1'], content: '=1+1; no es una fórmula'}]}),
    P('b', '=HYPERLINK("http://x")', {authors: ['Uno, A', 'Dos, B', 'Tres, C', 'Cuatro, D'], year: 2018, notes: [{id: 'n4', sectionId: '', content: 'Nota suelta', tags: ['Clave', 'Duda']}, {id: 'annpdf1b', sectionId: 's3', content: 'Anotaciones del PDF\\n«Texto subrayado» (p. 3)'}]}),
    P('c', 'Sin notas', {year: 2022}));
  SEL.clear(); markDirty(); render(); })()"""
HEAD = "[...document.querySelectorAll('#rvt thead th')].map(t => t.textContent.trim())"
ROWS = "[...document.querySelectorAll('#rvt tbody tr')].map(r => [...r.children].map(c => c.querySelectorAll('.rvtn').length))"
w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8873', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        def page(locale='es-ES', **o):
            c = b.new_context(**{'locale': locale, 'viewport': {'width': 1280, 'height': 800}, 'service_workers': 'block', 'device_scale_factor': 2, **o}); p = c.new_page(); p.set_default_timeout(20000)
            p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
            p.add_init_script("window.ASK_AUTO = 'accept'; delete window.showSaveFilePicker"); p.goto('http://localhost:8873/index.html'); p.wait_for_timeout(1200); p.evaluate(SEED); p.wait_for_timeout(200); return p
        shot = lambda p, f: SHOT and p.screenshot(path=os.path.join(SHOT, f))
        A = page()
        # ---- se abre desde Exportar citas; columnas por sección, en el orden del árbol
        A.evaluate('openEx()'); A.click('#ex [data-onclick="rvtOpen()"]'); A.evaluate("rvtSet('order', 'alpha')"); A.wait_for_timeout(200)
        eq('columnas por sección (la que no tiene notas no sale)', A.evaluate(HEAD), ['Paper', 'Nota general', 'Método', 'Método › Encuesta', 'Resultados', 'Sin sección'])
        eq('una fila por paper; la nota que también va en la sección de arriba sale en las dos', A.evaluate(ROWS), [[0, 1, 2, 1, 1, 0], [0, 0, 0, 0, 1, 1]])
        eq('dice cuántos no tienen notas', A.evaluate("$('#rvt .rvtb small').textContent"), '2 papers · 1 sin notas')
        eq('las notas llevan su formato y el texto de las marcas no se pierde', A.evaluate("[$('#rvt td strong').textContent, $('#rvt tbody a.nl').textContent]"), ['120', 'Aprender <leyendo>; con "comillas"'])
        shot(A, 'tabla-secciones.png')
        A.click('#rvt .rvte input'); eq('con los papers sin notas', len(A.evaluate(ROWS)), 3); A.click('#rvt .rvte input')
        # ---- quitar una columna
        A.click('#rvt .rvtc summary'); A.click('#rvt .rvtk input[data-k="gen"]')
        eq('sin la columna quitada, y el desplegable sigue abierto', A.evaluate(f"[{HEAD}.length, $('#rvt .rvtc').open]"), [5, True])
        # ---- CSV
        def save(p, f):
            with p.expect_download() as d: p.click(f'#rvt [data-onclick="rvtSave(\'{f}\')"]')
            return d.value.suggested_filename, pathlib.Path(d.value.path()).read_bytes()
        name, raw = save(A, 'csv'); R = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'), newline=''), delimiter=';'))
        eq('CSV: nombre y BOM', [name.startswith('Tabla de revisión '), name[-4:], raw[:3] == b'\xef\xbb\xbf'], [True, '.csv', True])
        eq('CSV: cabecera', R[0], ['Autores', 'Año', 'Título', 'Revista / editorial', 'DOI', 'Método', 'Método › Encuesta', 'Resultados', 'Sin sección'])
        eq('CSV: comillas, punto y coma, saltos de línea y viñetas', R[1], ['García, Ana; López, Luis', '2020', 'Aprender <leyendo>; con "comillas"', 'Revista de Educación', '10.1/a', 'Muestra de 120 alumnos & 4 centros\n• grupo A\n• grupo B\n\n=1+1; no es una fórmula', "'=1+1; no es una fórmula", '• Mejora del 12 %', ''])
        eq('CSV: un título que parece una fórmula no se ejecuta', [R[2][2], len(R)], ['\'=HYPERLINK("http://x")', 3])
        # ---- Word
        name, raw = save(A, 'docx'); X = ET.fromstring(zipfile.ZipFile(io.BytesIO(raw)).read('word/document.xml')); T = X.findall(f'.//{w}tbl')
        if SHOT: pathlib.Path(SHOT, 'tabla.docx').write_bytes(raw)
        rows = [[''.join(t.text or '' for t in c.iter(f'{w}t')) for c in r.findall(f'{w}tc')] for r in T[0].findall(f'{w}tr')]
        eq('Word: una tabla con cabecera repetida, en apaisado', [len(T), T[0].find(f'{w}tr/{w}trPr/{w}tblHeader') is not None, X.find(f'.//{w}pgSz').get(f'{w}orient')], [1, True, 'landscape'])
        eq('Word: contenido', rows, [['Paper', 'Método', 'Método › Encuesta', 'Resultados', 'Sin sección'],
            ['García, Ana; López, Luis (2020)Aprender <leyendo>; con "comillas"', 'Muestra de 120 alumnos & 4 centros• grupo A• grupo B=1+1; no es una fórmula', '=1+1; no es una fórmula', '• Mejora del 12 %', ''],
            ['Uno, A et al. (2018)=HYPERLINK("http://x")', '', '', 'Anotaciones del PDF«Texto subrayado» (p. 3)', 'Nota suelta']])
        eq('los demás Word siguen en vertical', A.evaluate("new TextDecoder().decode(docxPack('')).includes('w:w=\"11906\" w:h=\"16838\"')"), True)
        # ---- tipo de nota y etiquetas de nota
        A.evaluate("rvtSet('kind', 'pdf')"); eq('solo las notas del PDF', A.evaluate(HEAD), ['Paper', 'Resultados'])
        A.evaluate("rvtSet('kind', 'mine'); rvtSet('by', 'ntag')")
        eq('columnas por etiqueta de nota (la general, quitada antes, sigue quitada)', A.evaluate(f"[{HEAD}, {ROWS}]"), [['Paper', '#Clave', '#Duda', 'Sin etiqueta de nota'], [[0, 1, 0, 2], [0, 1, 1, 0]]])
        shot(A, 'tabla-etiquetas.png')
        # ---- selección, muchas columnas y muchas filas
        A.evaluate("$('#rvt').close(); SEL.add('b'); rvtOpen()"); eq('con papers marcados, empieza en ellos', A.evaluate(f"[RVT.scope, {ROWS}.length]"), ['sel', 1])
        A.evaluate("""SEL.clear(); RVT.scope = 'all'; db.papers[2].notes = Array.from({length: 8}, (_, i) => ({id: 'm' + i, sectionId: '', content: 'x' + i, tags: ['T' + i]})); rvtDraw()""")
        eq('Word: más de 6 columnas, en varias tablas, y lo avisa', A.evaluate("[(new TextDecoder().decode(rvtDocx()).match(/<w:tbl>/g) || []).length, $('#rvt .rvtb').textContent.includes('varias tablas de 6')]"), [2, True])
        A.evaluate("""for (let i = 0; i < 100; i++) db.papers.push({...db.papers[1], id: 'z' + i, title: 'Paper ' + i, notes: [{id: 'zn' + i, sectionId: 's1', content: 'nota ' + i}]}); rvtSet('by', 'sec')""")
        eq('se pintan 60 filas y el CSV las lleva todas', A.evaluate(f"[{ROWS}.length, rvtCsv().split('\\r\\n').length - 2]"), [60, 103])
        A.click('#rvt .more button'); eq('«Mostrar más papers»', A.evaluate(ROWS + '.length'), 103)
        # ---- lo elegido se recuerda; ✎ abre el editor en esa nota
        eq('el estado se guarda y se recupera', A.evaluate("(() => { const s = JSON.parse(JSON.stringify(uiState().rvt)); RVT.by = 'ntag'; RVT.hide = new Set(); rvtLoad(s); return [RVT.by, [...RVT.hide]]; })()"), ['sec', ['gen']])
        A.click('#rvt [data-onclick="rvtEdit(\'a\',\'n1\')"]'); A.wait_for_timeout(500)
        eq('✎ cierra la tabla y abre el editor en su nota', A.evaluate("[$('#rvt').open, $('#ex').open, D?.id, document.activeElement.dataset.key]"), [False, False, 'a', 'n1'])
        # ---- inglés
        E = page('en-US'); E.evaluate("rvtOpen('all')"); E.wait_for_timeout(200)
        eq('en inglés', E.evaluate(f"[$('#rvt h2').textContent, {HEAD}, i18nMissing().filter(t => /tabla|column/i.test(t)), [...document.querySelectorAll('#rvt .rvtb small')].map(e => e.textContent)]"),
           ['▦ Review table', ['Paper', 'General note', 'Método', 'Método › Encuesta', 'Resultados', 'No section'], [], ['2 papers · 1 without notes']])
        eq('CSV en inglés: con comas', E.evaluate("rvtCsv().split('\\r\\n')[0]"), '\ufeffAuthors,Year,Title,Journal / publisher,DOI,General note,Método,Método › Encuesta,Resultados,No section')
        # ---- móvil y tema oscuro
        dv = dict(pw.devices['Pixel 7']); dv.pop('default_browser_type', None)
        M = page(**{**dv, 'color_scheme': 'dark'}); M.evaluate("rvtOpen('all')"); M.wait_for_timeout(300); shot(M, 'tabla-movil.png')
        eq('en el móvil, la ventana ocupa la pantalla y solo se desplaza la tabla', M.evaluate("(() => { const d = $('#rvt'), t = $('#rvt .rvtw'); return [d.offsetWidth === innerWidth, d.scrollWidth <= d.clientWidth, d.scrollHeight <= d.clientHeight + 1, t.scrollWidth > t.clientWidth]; })()"), [True, True, True, True])
        eq('sin errores en la página', errs, [])
    finally: srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

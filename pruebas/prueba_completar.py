# Pruebas de la v0.63 (Chromium, con CrossRef simulado): completar varios papers a la vez, la versión publicada de los preprints, exportar a CSV, «Deshacer» al borrar
# una copia de seguridad, marcar todos, ninguno o los nuevos al importar, las órdenes nuevas de Ctrl+K, los días de la papelera y el tercer PDF.
# Con CAPTURAS=<carpeta> guarda una captura de cada ventana.
import sys, json, csv, io, os, pathlib, subprocess, time, urllib.parse
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve(); SHOTS = os.environ.get('CAPTURAS', '')
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

PORT = 8821
def work(doi, title, au, year, ty='journal-article', **o):
    return {'DOI': doi, 'title': [title], 'type': ty, 'author': [{'family': f, 'given': g} for f, g in au], 'issued': {'date-parts': [[year]]}, 'container-title': [o.pop('venue', 'Revista de Pruebas')], **o}
W = {'10.1234/uno': work('10.1234/uno', 'El primer trabajo de prueba', [('García', 'Ana')], 2020, volume='12', issue='3', page='3-12', ISSN=['1234-5678']),
     '10.1234/dos': work('10.1234/dos', 'Un segundo trabajo sin DOI', [('López', 'Luis')], 2019, volume='7'),
     '10.1101/2020.01.01.123456': work('10.1101/2020.01.01.123456', 'Preprint con relación', [('Ruiz', 'Eva')], 2020, 'posted-content', relation={'is-preprint-of': [{'id-type': 'doi', 'id': '10.1234/pub', 'asserted-by': 'subject'}]}),
     '10.1234/pub': work('10.1234/pub', 'Preprint con relación', [('Ruiz', 'Eva'), ('Sanz', 'Leo')], 2021, volume='44', page='100-120', venue='Revista Final'),
     '10.1234/arx': work('10.1234/arx', 'Atención y redes: un estudio', [('Mora', 'Iris')], 2022, venue='Actas de Redes'),
     '10.1234/otro': work('10.1234/otro', 'Atención y redes: un estudio', [('Pérez', 'Juan')], 2022)}
CALLS = []
def crossref(r):
    u = urllib.parse.urlparse(r.request.url); CALLS.append(u.path); q = urllib.parse.parse_qs(u.query).get('query.bibliographic')
    ok = lambda m: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps({'message': m}))
    if q: return ok({'items': [w for d, w in reversed(W.items()) if w['title'][0] == q[0]]})
    d = urllib.parse.unquote(u.path.split('/works/')[1])
    if d == '10.1234/falla': return r.fulfill(status=500, headers={'Access-Control-Allow-Origin': '*'}, body='{}')
    return ok(W[d]) if d in W else r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}')
SETUP = """window.P = (id, o = {}) => NEWF({id, title: 'T ' + id, authors: ['García, Ana'], year: 2020, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {},
  related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', history: [], ...o}); window.PDF = name => new File(['%PDF-1.4 ' + name], name, {type: 'application/pdf'});
  window.get = k => idb('readonly', st => st.get(k)); window.G = id => db.papers.find(p => p.id === id); docOffer = async () => {};
  window.set = L => { db.papers = L; db.trash = []; db.inbox = []; db.sections = [{id: 's1', name: 'Uno', color: '#ff0000', tagIds: []}]; db.tags = [{id: 't1', name: 'Clave', color: '#0000ff'}]; SEL.clear(); UNDO.length = 0; lastSnap = snapDb(); render(); }; 0"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def page(loc='es-ES'):
        c = b.new_context(locale=loc, viewport={'width': 1360, 'height': 860}, device_scale_factor=2 if SHOTS else 1, service_workers='block', permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
        c.route(lambda u: 'localhost' not in u, lambda r: r.fulfill(status=404, body='{}')); c.route('https://api.crossref.org/**', crossref)
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.add_init_script("window.ASK_AUTO = 'accept'"); p.goto(f'http://localhost:{PORT}/index.html'); p.wait_for_timeout(1200); p.evaluate(SETUP); return p
    def until(p, js):   # wait_for_function no sirve con la CSP de la aplicación
        for _ in range(60):
            if p.evaluate(js): return
            p.wait_for_timeout(100)
        eq('espera: ' + js, False, True)
    shot = lambda p, name: SHOTS and p.screenshot(path=os.path.join(SHOTS, name + '.png'))
    try:
        A = page(); A.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        # ---- H6: completar varios
        FILL = """set([P('a', {title: 'El primer trabajo de prueba', doi: '10.1234/uno', volume: '99'}), P('b', {title: 'Un segundo trabajo sin DOI', authors: ['Luis López'], year: 2019}), P('c', {doi: '10.1234/falla'}), P('d', {title: 'Un segundo trabajo sin DOI', authors: ['Nadie, X'], year: 2019}), P('e', {doi: '10.1234/uno'})]); ['a', 'b', 'c', 'd'].forEach(i => SEL.add(i)); render(); mfFill(); 0"""
        A.evaluate(FILL); until(A, "!!$('#mfGo')"); shot(A, 'completar')
        eq('solo los seleccionados y solo los campos vacíos', A.evaluate("MF.L.map(x => [x.id, x.by, x.ks.map(k => k.k)])"), [['a', '', ['issue', 'pages', 'issn']], ['b', 'title', ['volume', 'doi']]])
        eq('uno falla y otro no es el mismo (otro autor)', A.evaluate("[MF.err, MF.no, $('#mfGo').textContent]"), [1, 1, 'Añadir 5 datos'])
        A.evaluate("document.querySelectorAll('#imp .mfl input')[2].click(); $('#mfGo').click()")
        eq('se aplica lo marcado; lo que había no cambia', A.evaluate("[G('a').volume, G('a').issue, G('a').pages, G('a').issn, G('b').doi, G('b').volume, G('e').issue]"), ['99', '3', '3-12', '', '10.1234/dos', '7', ''])
        A.wait_for_timeout(400); A.evaluate("undo()"); eq('un solo «Deshacer»', A.evaluate("[G('a').issue, G('b').doi]"), ['', ''])
        A.evaluate(FILL); until(A, "!!$('#mfGo')"); A.evaluate("$('#imp').close(); openPaper('a'); 0"); A.evaluate("mfGo()")
        eq('con el editor abierto, también cambia ahí', A.evaluate("[D.issue, D.pages]"), ['3', '3-12']); A.evaluate("$('#dlg').close()")
        A.evaluate(FILL + "; $('#imp').close()"); A.wait_for_timeout(600); eq('cerrar la ventana lo para', A.evaluate("$('#imp').open"), False)

        # ---- H9: preprints
        A.evaluate("""set([P('r', {type: 'preprint', title: 'Preprint con relación', authors: ['Ruiz, Eva'], doi: '10.1101/2020.01.01.123456', venue: 'bioRxiv', notes: [{id: 'n1', sectionId: 's1', content: 'mía'}]}),
          P('x', {type: 'preprint', title: 'Atención y redes: un estudio', authors: ['Mora, Iris'], year: 2021, doi: '10.48550/arxiv.2101.00001', url: 'https://arxiv.org/abs/2101.00001', venue: 'arXiv', docNumber: 'arXiv:2101.00001'}), P('z', {type: 'preprint', title: 'Aún sin publicar en ningún sitio'}), P('n')]); mfPub(); 0"""); until(A, "!!$('#mfGo')"); shot(A, 'preprints')
        eq('por la relación, marcado; por el título (con el mismo autor), sin marcar', A.evaluate("MF.L.map(x => [x.id, x.r.doi, x.by, x.on])"), [['r', '10.1234/pub', '', True], ['x', '10.1234/arx', 'title', False]])
        A.evaluate("mfAll(true); mfGo()")
        eq('pasa a la versión publicada y conserva las notas', A.evaluate("[G('r').type, G('r').doi, G('r').venue, G('r').year, G('r').pages, G('r').authors.length, G('r').notes.length, G('x').url]"), ['articulo', '10.1234/pub', 'Revista Final', 2021, '100-120', 2, 1, 'https://doi.org/10.1234/arx'])
        eq('la cita ya no nombra el repositorio', A.evaluate("/arxiv|biorxiv|preprint/i.test(citeTxt(STYLES.apa.fn(G('x'), ex())))"), False)

        # ---- H8: CSV
        A.evaluate("""set([P('a', {title: '=SUMA(1;2) "raro"', pages: '3-12', sectionIds: ['s1'], tagIds: ['t1'], rating: 4, reading: 'leido'}), P('b', {authors: ['Gil, Eva', 'Paz, Leo']})]); openEx(); exSet('fmt', 'csv'); 0"""); A.wait_for_timeout(200); shot(A, 'csv')
        A.evaluate("window.showSaveFilePicker = undefined; window.__t = null; writeTo = async (h, t) => { __t = t; }; showSaveFilePicker = async o => { window.__o = o.suggestedName; return {}; }; 0"); A.evaluate("exSave()"); A.wait_for_timeout(200)
        T = A.evaluate("__t"); L = list(csv.reader(io.StringIO(T[1:]), delimiter=';')); H = L[0]; R = dict(zip(H, L[1]))
        eq('con BOM, «;» y una fila por paper', [T[0], A.evaluate("__o"), len(L), H[0]], ['\ufeff', 'citas.csv', 3, 'Título'])
        eq('una fórmula no se ejecuta y las comillas se leen bien', L[1][0], '\'=SUMA(1;2) "raro"')
        eq('datos en su columna', [R[k] for k in ('Autores', 'Año', 'Tipo', 'Páginas', 'Lectura', 'Valoración', 'Secciones', 'Etiquetas')], ['García, Ana', '2020', 'Artículo de revista', '3–12', 'Leído', '4', 'Uno', 'Clave'])
        eq('claves de cita distintas', A.evaluate("G('a').key !== G('b').key && !!G('a').key"), True)
        A.evaluate("exCopy()"); A.wait_for_timeout(200); eq('«Copiar» separa con tabuladores', A.evaluate("navigator.clipboard.readText()").split('\n')[0].split('\t')[:2], ['Título', 'Autores']); A.evaluate("exSet('fmt', 'txt'); $('#ex').close()")

        # ---- H11: marcar al importar
        A.evaluate("""set([P('a', {title: 'El primer trabajo de prueba', doi: '10.1234/uno'})]); impText('@article{x, title={El primer trabajo de prueba}, doi={10.1234/uno}}\\n@article{y, title={Nuevo A de verdad}}\\n@article{z, title={Nuevo B distinto}}'); 0"""); A.wait_for_timeout(200)
        got = []
        for k in ('Todos', 'Ninguno', 'Solo los nuevos'):
            A.click(f"#imp .iall button:has-text('{k}')"); got.append([k, A.evaluate("[...document.querySelectorAll('#imp .ilist input')].map(c => c.checked)"), A.evaluate("$('#iGo').textContent")])
        shot(A, 'importar'); eq('Todos, Ninguno y Solo los nuevos', got, [['Todos', [True] * 3, 'Importar 3'], ['Ninguno', [False] * 3, 'Importar 0'], ['Solo los nuevos', [False, True, True], 'Importar 2']]); A.evaluate("$('#imp').close()")

        # ---- H10: deshacer al borrar una copia
        IMG = 'data:image/png;base64,iVBORw0KGgo='
        A.evaluate("i => { set([P('a', {image: {kind: 'data', data: i}})]); }", IMG); A.evaluate("bkTake('Una', true)"); A.evaluate("G('a').title = 'Otro'; bkTake('Dos', true)"); A.evaluate("bkOpen()"); k0 = A.evaluate("bkList().then(L => L.map(c => c.k))")
        A.evaluate("bkDelete(1)"); A.wait_for_timeout(300); eq('se borra', A.evaluate("bkList().then(L => L.length)"), len(k0) - 1); shot(A, 'copia')
        A.evaluate("idb('readwrite', st => st.delete('imgd:' + imgHash(G('a').image.data)))")
        A.evaluate("[...document.querySelectorAll('button')].find(b => b.textContent === 'Deshacer').click()"); A.wait_for_timeout(400)
        eq('vuelve a su sitio, con su imagen', [A.evaluate("bkList().then(L => L.map(c => c.k))"), A.evaluate("bkList().then(L => bkJSON(L[1])).then(s => JSON.parse(s).papers[0].image.data)")], [k0, IMG]); A.evaluate("$('#bk').close()")

        # ---- H12: Ctrl+K
        A.evaluate("PJ.list.push({id: 'pj2', name: 'Tesis', created: ''}); cmdOpen(); 0"); A.wait_for_timeout(100)
        eq('órdenes nuevas', A.evaluate("['Cambiar al proyecto «Tesis»', 'Tema oscuro', 'panel derecho', 'Abrir todas las notas'].map(q => { cmdSet(q); return CMD.L.length; })"), [1, 1, 1, 1]); A.evaluate("cmdSet('tema')"); shot(A, 'ordenes')
        A.evaluate("cmdSet('Tema oscuro'); cmdRun(0)"); eq('tema oscuro', A.evaluate("[themeGet(), isDark()]"), ['dark', True]); A.evaluate("setTheme('light')")
        r0 = A.evaluate("RP.on"); A.evaluate("cmdOpen(); cmdSet('panel derecho'); cmdRun(0)"); eq('panel derecho', A.evaluate("RP.on"), not r0)
        A.evaluate("cmdOpen(); cmdSet('Abrir todas las notas'); cmdRun(0)"); A.wait_for_timeout(200); eq('todas las notas', A.evaluate("rpSvOn()"), True); A.evaluate("rpSvEnd()")
        A.evaluate("cmdOpen(); cmdSet('Tesis'); cmdRun(0)"); until(A, "PJ.cur === 'pj2'"); A.evaluate("pjOpen('main')"); until(A, "PJ.cur === 'main'")

        # ---- H13: días de la papelera
        ago = "d => new Date(Date.now() - d * 864e5).toISOString()"
        A.evaluate(f"set([P('a')]); db.trash = [3, 10, 40].map(d => ({{paper: P('t' + d), at: ({ago})(d), by: []}})); db.settings.trashDays = 90; 0")
        eq('un archivo guardado con otros días no vacía la papelera de más', A.evaluate("(() => { const d = JSON.parse(dbJSON()); d.settings.trashDays = 5; return validate(d).trash.length; })()"), 3)
        eq('al abrirlo con un plazo largo guardado, tampoco', A.evaluate("(() => { const s = dbJSON(); db.settings.trashDays = 5; const n = validate(JSON.parse(s)).trash.length; db.settings.trashDays = 90; return n; })()"), 3)
        A.evaluate("trOpen()"); shot(A, 'papelera'); A.evaluate("trashDaysSet('15')"); A.wait_for_timeout(100)
        eq('menos días: caduca lo que toca', A.evaluate("[db.settings.trashDays, db.trash.map(t => t.paper.id), $('#tr select').value]"), [15, ['t3', 't10'], '15'])
        A.evaluate("window.ASK_AUTO = 'dismiss'; trashDaysSet('5')"); A.wait_for_timeout(100); eq('cancelar no cambia nada', A.evaluate("[db.settings.trashDays, db.trash.length, $('#tr select').value]"), [15, 2, '15'])
        A.evaluate("window.ASK_AUTO = 'accept'; $('#tr').close()"); eq('un valor raro vuelve a 5', A.evaluate("(() => { const d = JSON.parse(dbJSON()); d.settings.trashDays = 7; return validate(d).settings.trashDays; })()"), 5)

        # ---- H13: tercer PDF
        A.evaluate("set([P('a')])")
        for i in (1, 2, 3): A.evaluate("i => docAttach('a', PDF(`doc${i}.pdf`))", i)
        eq('tres huecos, cada uno con su archivo', [A.evaluate("['pdf', 'pdf2', 'pdf3'].map(k => G('a')[k]?.name)"), A.evaluate("Promise.all(['a', 'a~2', 'a~3'].map(k => get('pdfb:' + k).then(Boolean)))")], [['doc1.pdf', 'doc2.pdf', 'doc3.pdf'], [True] * 3])
        A.evaluate("docAttach('a', PDF('doc4.pdf'))"); eq('el cuarto sustituye al tercero', A.evaluate("['pdf', 'pdf2', 'pdf3'].map(k => G('a')[k]?.name)"), ['doc1.pdf', 'doc2.pdf', 'doc4.pdf'])
        eq('pasa por el JSON y la sincronización', A.evaluate("(() => { const a = JSON.parse(dbJSON()), b = JSON.parse(dbJSON()), z = JSON.parse(dbJSON()); b.papers[0].pdf3.ann = [{id: 's', k: 'hl', p: 0, q: [1, 1, 2, 2], c: '#ffd400', t: 'x', at: '2026-01-01', up: '2026-01-01'}]; a.papers[0].pdf3.page = 4; const m = validate(syMerge(a, b, z)).papers[0].pdf3; return [m.name, m.page, m.ann.length]; })()"), ['doc4.pdf', 4, 1])
        eq('quien no lo usa no lo lleva en el JSON', A.evaluate("'pdf3' in P('q')"), False)
        await_n = A.evaluate("pdfGc().then(() => get('pdfb:a~3')).then(Boolean)"); eq('la limpieza no se lleva el tercero', await_n, True)
        A.evaluate("if (!RP.on) rpToggle(true); rpPick('a'); 0"); A.wait_for_timeout(300); shot(A, 'tres_pdf')
        A.evaluate("openPaper('a')"); eq('tres filas en el editor', A.evaluate("document.querySelectorAll('#dlg .pdfrow[data-pdf]').length"), 3); eq('un botón por documento en la tarjeta', A.evaluate("[...document.querySelectorAll('#list [data-onclick^=pdfOpen]')].map(b => b.title.split(': ')[1])"), ['doc1.pdf', 'doc2.pdf', 'doc4.pdf']); A.evaluate("$('#dlg').close()")
        A.evaluate("docDel('a', 3)"); A.wait_for_timeout(200); eq('quitar el tercero', A.evaluate("[!!G('a').pdf2, !!G('a').pdf3]"), [True, False])

        # ---- En inglés, sin textos en español
        E = page('en-US'); E.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close()); I18N.miss.clear()")
        E.evaluate(FILL); until(E, "!!$('#mfGo')"); t1 = E.evaluate("$('#imp').innerText"); E.evaluate("mfGo()"); E.wait_for_timeout(200)
        E.evaluate("set([P('z', {type: 'preprint', title: 'Aún sin publicar en ningún sitio'})]); mfPub(); 0"); until(E, "/Close/.test($('#imp').innerText)"); E.evaluate("$('#imp').close(); trOpen()"); E.evaluate("$('#tr').close(); openEx(); exSet('fmt', 'csv'); 0"); E.wait_for_timeout(200)
        eq('cabecera del CSV en inglés', E.evaluate("$('#exText').value").split('\n')[0].split(',')[:3], ['Title', 'Authors', 'Year']); E.evaluate("exSet('fmt', 'txt'); $('#ex').close(); cmdOpen(); openHelp(); 0"); E.wait_for_timeout(200)
        eq('textos sin traducir', E.evaluate("i18nMissing().filter(s => /CrossRef|preprint|papelera|CSV|completar|hoja|cambiar al|tema |marcar|tercer|hasta tres/i.test(s))"), []); eq('sin errores de JavaScript', errs, [])
    finally: srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

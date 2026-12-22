# v0.53: complemento de Word (word/panel.html) con un Word falso: revisar los datos que pide el estilo y corregirlos sin salir de Word (y que GPaper los aplique),
# Lecturas (nombres de color, sin usar, elegir varios, sin repetir «Anotaciones del PDF»), relacionados, Detalles del documento, citas en notas al pie y abrir un paper por su dirección.
# Uso: python3 pruebas/prueba_word_datos.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8827; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
LIB = """{version: 1, tags: [], sections: [{id: 's1', name: 'Capítulo 1', color: '#2457c5', tagIds: []}], papers: [
  {id: 'p1', title: 'Memoria de trabajo', authors: ['García, Ana'], year: 2021, type: 'articulo', venue: 'Psicología', sectionIds: ['s1'], tagIds: [], reading: 'leido', cites: {}, related: ['p2'], refTo: [], notes: [{id: 'annpdf1p1', sectionId: 's1', content: 'Anotaciones del PDF «a.pdf»\\n\\n«Uno»'}, {id: 'n1', sectionId: 's1', content: 'Mi nota'}],
   pdf: {name: 'a.pdf', ann: [{id: 'a1', k: 'hl', p: 3, q: [1, 700, 2, 710], c: '#ffd400', t: 'Uno'}, {id: 'a2', k: 'hl', p: 4, q: [1, 700, 2, 710], c: '#7bd88f', t: 'Dos'}]}},
  {id: 'p2', title: 'Atención', authors: ['López, Marta'], year: 2019, type: 'articulo', venue: 'Cognición', volume: '3', pages: '1-9', sectionIds: [], tagIds: [], reading: 'leido', cites: {}, related: [], refTo: [], notes: []}]}"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://appsforoffice.microsoft.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        c.route('https://accounts.google.com/**', lambda r: r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1000)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa', annLbl: {{'#ffd400': 'Clave'}}}}}}; libSet({LIB}); DOCSET.gp_autob = false; localStorage.setItem('gpw-smode', 'panel')")
        A.evaluate("window.REQ = {'WordApi 1.5': true}; DOC.push({kind: 'h', lv: 1, text: 'Capítulo 1'})")
        # Relacionados tras citar
        A.evaluate("insertCite(['p1'], ['4'], 'p')"); A.wait_for_timeout(500)
        eq('tras citar, los relacionados sin citar', A.evaluate("[!$('#relB').hidden, $$('#relB [data-id]').map(x => x.dataset.id)]"), [True, ['p2']])
        A.click('#relB [data-id=p2]'); A.wait_for_timeout(500)
        eq('… un clic lo cita y deja de salir', A.evaluate("[DOC.filter(x => x.kind === 'cc').at(-1).text, $('#relB').hidden]"), ['(López, 2019)', True])
        # Citas en notas al pie: cuentan en Documento, con su capítulo
        A.evaluate("(async () => { DOCSET.gp_fn = true; await insertCite(['p2'], ['7'], 'p'); DOCSET.gp_fn = null; })()"); A.wait_for_timeout(500)
        eq('las citas de las notas al pie cuentan, con su capítulo', A.evaluate("docState().then(m => m.get('p2').map(x => [x.h, x.loc, x.fn]))"), [['Capítulo 1', '', False], ['Capítulo 1', '7', True]])
        # Lecturas
        A.click('.tabs button[data-tab=hl]')
        eq('Lecturas: nombre de los colores, y la nota de anotaciones no se repite', A.evaluate("[$$('#hlC button').map(x => x.textContent), $$('#hlList [data-nt]').map(x => x.dataset.nt), $('#hlList .nk').textContent]"), [['Todos', 'Clave', ''], ['n1'], 'Tuya'])
        A.click('#hlSel'); A.click('#hlList [data-a=a2]'); A.click('#hlList [data-a=a1]')
        if SHOTS: A.screenshot(path=SHOTS + '/word_lecturas.png')
        A.click('#hlIns'); A.wait_for_timeout(900)
        eq('elegir varios: cada uno con su cita, en el orden marcado', A.evaluate("DOC.slice(-4).map(x => x.text)"), ['«Dos» ', '(García, 2021, p. 5)', '«Uno» ', '(García, 2021, p. 4)'])
        A.check('#hlNew'); eq('sin usar en este documento: ninguno queda', A.evaluate("$$('#hlList [data-a]').length"), 0); A.uncheck('#hlNew')
        # Revisar y corregir
        A.evaluate("window.UP = []; GPW.tok = 't'; GPW.files = []; syLs = async () => []; syUpload = async (t, id, name, body) => { UP.push([name, JSON.parse(body)]); return {id: 'F' + UP.length}; }; void 0")
        A.click('.tabs button[data-tab=doc]'); A.click('#bRev'); A.wait_for_timeout(500)
        eq('Revisar: los datos que pide el estilo', A.evaluate("GPW.rev.map(x => [x.t, x.a]).filter(x => x[1].startsWith('ed:'))"), [['García (2021): para APA 7 falta volumen, páginas.', 'ed:p1']])
        A.click('[data-fix="ed:p1"]'); eq('Completar: la ficha, en lo primero que falta', A.evaluate("[!$('#ped').hidden, document.activeElement.dataset.pk, $$('#ped .falta [data-pk]').map(x => x.dataset.pk)]"), [True, 'volume', ['volume', 'pages']])
        if SHOTS: A.screenshot(path=SHOTS + '/word_datos.png')
        A.fill('#ped [data-pk=volume]', '12'); A.fill('#ped [data-pk=pages]', '4-20'); A.fill('#ped [data-pk=authors]', 'García Ruiz, Ana'); A.click('#ped [data-ped=ok]'); A.wait_for_timeout(700)
        J = A.evaluate("UP.find(x => x[1].kind === 'wordedit')")
        eq('… se manda a GPaper solo lo cambiado, con lo que había', [J[0].startswith('gpapers-word-e-'), J[1]['set'], J[1]['was']], [True, {'authors': 'García Ruiz, Ana', 'volume': '12', 'pages': '4-20'}, {'authors': 'García, Ana', 'volume': '', 'pages': ''}])
        eq('… y las citas del documento ya salen bien', A.evaluate("[DOC.find(x => x.kind === 'cc').text, GPW.rev.some(x => x.a.startsWith('ed:'))]"), ['(García Ruiz, 2021, p. 4)', False])
        eq('… y aguantan al volver a leer la biblioteca, mientras GPaper no lo recoja', A.evaluate(f"(async () => {{ const w = {LIB}; GPW.files = [{{id: 'F1', name: UP.find(x => x[1].kind === 'wordedit')[0]}}]; syGet = async () => UP.find(x => x[1].kind === 'wordedit')[1]; await edPend('t', w); return [w.papers[0].volume, w.papers[0].authors]; }})()"), ['12', ['García Ruiz, Ana']])
        # Detalles
        A.click('.tabs button[data-tab=cfg]'); A.click('#cDet summary'); A.select_option('#cDet [data-var]', 'apa2'); A.wait_for_timeout(400)
        eq('Detalles: la variante del estilo', A.evaluate("[DOCSET.gp_style, $('#cSty').value]"), ['apa2', 'apa2'])
        A.uncheck('#cDet [data-det=optLink]'); A.wait_for_timeout(400)
        eq('Detalles: se guardan solo en el documento', A.evaluate("[DOCSET.gp_det, docOpts().optLink, db.settings.export.optLink !== false]"), [{'optLink': False}, False, True])
        if SHOTS: A.screenshot(path=SHOTS + '/word_detalles.png')
        A.click('[data-det0]'); A.wait_for_timeout(400); eq('Detalles: volver a los de GPaper', A.evaluate("[DOCSET.gp_det, docOpts().optLink !== false]"), [{}, True])
        # Secciones estropeadas: el panel las repara al leer la biblioteca, como la app (word/*.js no puede tapar funciones de js/)
        MAL = '''validate({version: 1, tags: [], papers: [], sections: [{id: 'a', name: 'A', parentId: 'b'}, {id: 'b', name: 'B', parentId: 'a'}, {id: 'c', name: 'C', parentId: 'nada'},
          ...[1, 2, 3, 4, 5, 6, 7].map(i => ({id: 'h' + i, name: 'H' + i, ...(i > 1 ? {parentId: 'h' + (i - 1)} : {})}))]}).sections.map(s => [s.id, s.parentId || ''])'''
        SEC = A.evaluate(MAL); S = dict(SEC)
        eq('secciones en bucle, sin madre o demasiado hondas: reparadas', [S['a'] == 'b' and S['b'] == 'a', S['c'], S['h7'] != 'h6'], [False, '', True])
        eq('sin errores en el panel', errs, [])
        # GPaper aplica lo corregido y abre un paper por su dirección
        G = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 800}).new_page(); G.on('pageerror', lambda e: errs.append(str(e)))
        G.goto(f'http://localhost:{PORT}/index.html'); G.wait_for_timeout(1500)
        eq('… igual que en la app', SEC, G.evaluate(MAL))
        with G.expect_download() as dl: G.evaluate('wordZip()')
        eq('la descarga para Word se llama como dice el aviso', [dl.value.suggested_filename, G.evaluate("document.body.textContent.includes('Descargado GPaperWord.zip: ')")], ['GPaperWord.zip', True])
        pid = G.evaluate("db.papers.push({...structuredClone(db.papers[0]), id: 'zz1', doi: '', key: '', title: 'Prueba', volume: '', pages: '1-2'}), markDirty(), 'zz1'")
        eq('GPaper aplica lo corregido en Word, salvo lo que cambió entre medias', G.evaluate("[wordEdApply({pid: 'zz1', set: {volume: '12', pages: '5-9', id: 'x'}, was: {volume: '', pages: '3-4'}, doc: 'Tesis.docx'}), ...(p => [p.id, p.volume, p.pages, p.history.at(-1).s || p.history[0].s])(db.papers.find(x => x.title === 'Prueba'))].slice(0, 4)"), [True, 'zz1', '12', '1-2'])
        eq('… un dato no válido no entra', G.evaluate("[wordEdApply({pid: 'zz1', set: {title: ''}, was: {title: 'Prueba'}}), db.papers.find(x => x.id === 'zz1').title]"), [False, 'Prueba'])
        G.evaluate("openPaper('zz1')"); G.evaluate("wordEdApply({pid: 'zz1', set: {volume: '13'}, was: {volume: '12'}})"); eq('… y con el editor de cita abierto, también pasa a él', G.evaluate("D.volume"), '13')
        pid = G.evaluate("db.papers[0].id"); G.goto('about:blank'); G.goto(f'http://localhost:{PORT}/index.html?abre=' + json.dumps({'pj': 'main', 'id': pid})); G.wait_for_timeout(2500)
        eq('index.html?abre=… abre ese paper y limpia la dirección', G.evaluate("[RP.on ? RP.id : D?.id, location.search]"), [pid, ''])
        # VS Code: toda la biblioteca y las lecturas en la carpeta elegida (una carpeta falsa), sin Word ni Drive
        r = G.evaluate('''(async () => { const F = {}, dir = {name: 'Tesis', queryPermission: async () => 'granted', getFileHandle: async (n, o) => { if (!o?.create && !(n in F)) throw Error('no'); return {createWritable: async () => ({write: async t => { F[n] = t; }, close: async () => {}})}; }, getDirectoryHandle: async () => dir};
          tyDirH = async () => dir; const p = db.papers[0]; p.retracted = true; p.pdf = {name: 'a.pdf', ann: [{id: 'x1', k: 'hl', p: 4, pg: '45', q: [1, 700, 2, 710], c: '#ffd400', t: 'Uno  dos'}]}; p.notes = [{id: 'annpdf1' + p.id, sectionId: '', content: 'Anotaciones del PDF'}, {id: 'n9', sectionId: '', content: '**Mi** nota'}];
          await tyAllSet(true); const j = JSON.parse(F['gpapers-lecturas.json']), k = Object.keys(j.papers).find(k => j.papers[k].id === p.id), x = j.papers[k];
          return [Object.keys(F).sort(), F['gpapers-biblioteca.bib'].includes('{' + k + ','), x.pdf, x.ret, x.ann, x.notas, j.web.endsWith('/index.html')]; })()''')
        eq('carpeta para VS Code: la biblioteca y las lecturas, con las mismas claves', r, [['gpapers-biblioteca.bib', 'gpapers-lecturas.json'], True, 1, True, [{'t': 'Uno dos', 'pg': '45', 'fp': 5, 'n': 1}], [{'s': '', 't': 'Mi nota'}], True])
        eq('sin errores en GPaper', errs, [])
    finally: srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

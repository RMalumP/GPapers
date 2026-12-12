# v40.15: complemento de Word (word/panel.html) con un Word falso (pruebas/word_falso.js): buscar e insertar citas, grupos, formas,
# letras 2020a/2020b, bibliografía, cambio de estilo, actualizar tras cambiar la biblioteca y quitar el complemento.
# Uso: python3 pruebas/prueba_word.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8824; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
LIB = """{version: 1, tags: [{id: 't1', name: 'memoria', color: '#888888'}], sections: [{id: 's1', name: 'Capítulo 2', color: '#2457c5', tagIds: []}], papers: [
  {id: 'p1', title: 'Memoria de trabajo y aprendizaje', authors: ['García, Ana', 'López, Luis'], year: '2021', type: 'articulo', venue: 'Revista de Psicología', sectionIds: ['s1'], tagIds: ['t1'], reading: 'leido', cites: {}, notes: []},
  {id: 'p2', title: 'Atención sostenida', authors: ['López, Marta'], year: '2019', type: 'articulo', venue: 'Cognición', sectionIds: [], tagIds: [], reading: 'leyendo', cites: {}, notes: []},
  {id: 'p3', title: 'Carga cognitiva en el aula', authors: ['García, Ana', 'López, Luis'], year: '2021', type: 'libro', venue: 'Pirámide', sectionIds: ['s1'], tagIds: [], reading: 'por_leer', cites: {}, notes: []}]}"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://appsforoffice.microsoft.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        c.route('https://accounts.google.com/**', lambda r: r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1200)
        eq('sin Google, el panel ofrece conectar', A.evaluate("!!document.querySelector('#bConn')"), True)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa'}}}}; libSet({LIB})"); A.wait_for_timeout(200)
        eq('estado: proyecto, papers y estilo', A.evaluate("$('#st').textContent.includes('Tesis') && $('#st').textContent.includes('3 papers')"), True)
        eq('lista con los 3 papers', A.evaluate("document.querySelectorAll('#list .it').length"), 3)
        A.fill('#q', 'lópez 2019'); A.wait_for_timeout(100)
        eq('buscar por autor y año', A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"), ['p2'])
        A.fill('#q', 'memoria'); A.wait_for_timeout(100)
        eq('buscar por etiqueta o título', A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"), ['p1'])
        A.fill('#q', ''); A.select_option('#fSec', 's1'); A.wait_for_timeout(100)
        eq('filtrar por sección', A.evaluate("document.querySelectorAll('#list .it').length"), 2)
        A.select_option('#fSec', ''); A.wait_for_timeout(100)
        A.fill('#loc', '45'); A.click('#list .it[data-id=p1] .itx'); A.wait_for_timeout(300)
        cc = "DOC.filter(x => x.kind === 'cc' && x.tag !== 'gp:bib').map(x => x.text)"
        eq('insertar: (Autor, año, p.)', A.evaluate(cc), ['(García y López, 2021, p. 45)'])
        eq('la página se vacía tras insertar', A.input_value('#loc'), '')
        A.check('input[name=mode][value=n]'); A.click('#list .it[data-id=p2] .itx'); A.wait_for_timeout(300)
        eq('forma narrativa: Autor (año)', A.evaluate(cc)[1], 'López (2019)')
        A.check('input[name=mode][value=p]'); A.click('#list .it[data-id=p1] .add'); A.wait_for_timeout(100)
        eq('＋ añade al grupo', A.evaluate("!$('#grp').hidden && $('#grp').textContent.includes('Insertar grupo (1)')"), True)
        A.click('#list .it[data-id=p2] .itx'); A.wait_for_timeout(300)
        eq('grupo: en orden alfabético, separado por punto y coma', A.evaluate(cc)[2], '(García y López, 2021; López, 2019)')
        A.check('input[name=mode][value=y]'); A.click('#list .it[data-id=p3] .itx'); A.wait_for_timeout(300); A.check('input[name=mode][value=p]')
        eq('solo año (ya con la letra: Carga… va antes que Memoria… por el título)', A.evaluate(cc)[3], '(2021a)')
        A.evaluate("updateAll()"); A.wait_for_timeout(300)
        eq('actualizar: mismo autor y año → 2021a y 2021b (por el título, APA) en todas las citas', A.evaluate(cc), ['(García y López, 2021b, p. 45)', 'López (2019)', '(García y López, 2021b; López, 2019)', '(2021a)'])
        A.click('.tabs button[data-tab=doc]'); A.click('#bBib'); A.wait_for_timeout(300)
        bib = A.evaluate("DOC.find(x => x.tag === 'gp:bib')?.text || ''")
        eq('bibliografía: título y las 3 obras en orden', [bib.startswith('Referencias'), bib.index('Atención') > bib.index('Memoria') > 0, bib.index('Carga') < bib.index('Memoria'), '2021a' in bib and '2021b' in bib], [True, True, True, True])
        eq('la bibliografía lleva sangría francesa', A.evaluate("DOC.find(x => x.tag === 'gp:bib').html.includes('text-indent:-36pt')"), True)
        A.click('.tabs button[data-tab=cfg]'); A.select_option('#cSty', 'ieee'); A.wait_for_timeout(400)
        eq('cambiar a IEEE: números por orden de primera cita', A.evaluate(cc), ['[1, p. 45]', '[2]', '[1], [2]', '[3]'])
        eq('IEEE: bibliografía numerada', A.evaluate("/^\\[1\\]/.test(DOC.find(x => x.tag === 'gp:bib').text.replace(/^Referencias/, ''))"), True)
        eq('el estilo se guarda en el documento', A.evaluate("DOCSET.gp_style"), 'ieee')
        A.select_option('#cSty', 'apa'); A.wait_for_timeout(300)
        A.evaluate("db.papers.find(p => p.id === 'p2').authors = ['Lozano, Marta']; GPW.lib = new Map(db.papers.map(p => [p.id, p])); updateAll()"); A.wait_for_timeout(300)
        eq('un cambio en GPapers llega al documento al actualizar', A.evaluate(cc)[1], 'Lozano (2019)')
        eq('las citas viajan en el documento', A.evaluate("[Object.keys(DOCSET.gpc).length, !!DOCSET.gp_doc]"), [4, True])
        if SHOTS: A.click('.tabs button[data-tab=cite]'); A.screenshot(path=SHOTS + '/word_citar.png')
        A.evaluate("window.confirm = () => true"); A.click('.tabs button[data-tab=cfg]'); A.click('#bUnlink'); A.wait_for_timeout(300)
        eq('quitar el complemento: sin controles y el texto se queda', A.evaluate("[DOC.filter(x => x.kind === 'cc').length, DOC.filter(x => x.kind === 'text').length]"), [0, 5])
    finally:
        srv.terminate()
    eq('sin errores', [e for e in errs], [])
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

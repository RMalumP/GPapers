# v0.58: arreglos del complemento de Word, con un Word falso: buscar sin acentos, cambiar de proyecto sin conexión, nombres de documento con «%»,
# deshacer «Quitar la cita» en su sitio (con su lista y su nota) y la casilla de «Editar cita».
# Uso: python3 pruebas/prueba_word_arreglos.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8829; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
LIB = """{version: 1, tags: [], sections: [], papers: [
  {id: 'p1', title: 'Una revisión de la memoria', authors: ['García, Ana'], year: 2021, type: 'articulo', venue: 'Psicología', sectionIds: [], tagIds: [], cites: {}, notes: []},
  {id: 'p2', title: 'Atención', authors: ['López, Marta'], year: 2019, type: 'articulo', venue: 'Cognición', sectionIds: [], tagIds: [], cites: {}, notes: []}]}"""
OTRO = "{version: 1, tags: [], sections: [], papers: [{id: 'q1', title: 'Otro proyecto', authors: ['Ruiz, Eva'], year: 2020, type: 'articulo', sectionIds: [], tagIds: [], cites: {}, notes: []}]}"
IDX = "{projects: [{id: 'main', name: 'Tesis'}, {id: 'b', name: 'Artículo'}, {id: 'c', name: 'Libro'}], settings: {mainStyle: 'apa'}}"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://appsforoffice.microsoft.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        c.route('https://accounts.google.com/**', lambda r: r.abort())
        A = c.new_page(); A.set_default_timeout(5000); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1000)
        A.evaluate(f"GPW.idx = {IDX}; libSet({LIB}); DOCSET.gp_autob = false; localStorage.setItem('gpw-smode', 'panel')"); A.wait_for_timeout(200)
        ids = "[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"
        # B25: buscar sin acentos
        for q, w in (('garcia', ['p1']), ('GARCÍA revision', ['p1']), ('atencion 2019', ['p2'])):
            A.fill('#q', q); eq('B25: «' + q + '» encuentra sin mirar acentos', A.evaluate(ids), w)
        A.fill('#q', '')
        A.evaluate("addBib(['p2'])"); A.wait_for_timeout(300); A.evaluate("tabGo('doc')"); A.wait_for_timeout(300)
        A.evaluate("$('#bbQ').value = 'garcia'; bbFind()")
        eq('B25: y en «Añadir una obra sin citarla»', A.evaluate("[...document.querySelectorAll('#bbR [data-bba]')].map(e => e.dataset.bba)"), ['p1'])
        A.evaluate("DS.put('gpn', []); DOC.length = 0; tabGo('cite')")
        # B27: nombre del documento
        for u, w in (('C:\\\\Users\\\\Ana\\\\Tesis 100%.docx', 'Tesis 100%.docx'), ('https://d.docs.live.net/x/Tesis%20final%20100%25.docx', 'Tesis final 100%.docx'), ('', 'Documento de Word')):
            eq('B27: nombre de «' + u + '»', A.evaluate(f"(Office.context.document.url = '{u}', docName())"), w)
        # C21: deshacer «Quitar la cita»
        tx = "DOC.filter(x => x.kind !== 'bm').map(x => [x.text, !!x.fnote])"
        A.evaluate("window.REQ = {'WordApi 1.4': true, 'WordApi 1.5': true}; DOC.push({kind: 'text', text: 'Uno '})")
        A.evaluate("insertCite(['p1'], ['4'], 'p')"); A.wait_for_timeout(300)
        A.evaluate("(async () => { DOC.push({kind: 'text', text: ' dos '}); DOCSET.gp_fn = true; await insertCite(['p2'], ['7'], 'p'); DOCSET.gp_fn = null; DOC.push({kind: 'text', text: ' tres'}); })()"); A.wait_for_timeout(300)
        antes = A.evaluate(tx); tags = A.evaluate("DOC.filter(x => x.kind === 'cc').map(x => x.tag)")
        A.evaluate("(() => { const C = docCites(); for (const k in C) C[k].bl = 'gp:bib'; DS.put('gpc', C); })()")
        for i, t in enumerate(tags):
            A.evaluate(f"edOpen('{t}')"); A.wait_for_timeout(150); A.click('#edit [data-ed=del]'); A.wait_for_timeout(300)
            eq(f'C21: se quita la cita {i + 1}', A.evaluate(f"DOC.some(x => x.tag === '{t}')"), False)
            A.click('#toastU'); A.wait_for_timeout(400)
            eq(f'C21: deshacer la deja en su sitio, con su nota y su lista ({i + 1})', [A.evaluate(tx), A.evaluate("Object.values(docCites()).map(c => c.bl)")], [antes, ['gp:bib', 'gp:bib']])
        eq('C21: sin marcadores olvidados', A.evaluate("DOC.filter(x => x.kind === 'bm').length"), 0)
        A.evaluate(f"(() => {{ const x = DOC.find(x => x.tag === '{tags[0]}'); x.segs = [{{t: '(véase *García*)'}}]; }})()")
        A.evaluate(f"edOpen('{tags[0]}')"); A.wait_for_timeout(150); A.click('#edit [data-ed=del]'); A.wait_for_timeout(300); A.click('#toastU'); A.wait_for_timeout(400)
        eq('C21: una cita cambiada a mano vuelve con tu texto', A.evaluate(f"DOC.find(x => x.tag === '{tags[0]}').text"), '(véase *García*)')
        A.evaluate("window.REQ = {'WordApi 1.5': true}"); A.evaluate(f"edOpen('{tags[1]}')"); A.wait_for_timeout(150); A.click('#edit [data-ed=del]'); A.wait_for_timeout(300); A.click('#toastU'); A.wait_for_timeout(400)
        eq('C21: en un Word sin marcadores vuelve donde esté el cursor, como nota y con su lista', A.evaluate(f"(x => [x === DOC.at(-1), !!x.fnote, docCites()[x.tag.slice(3)].bl])(DOC.find(x => x.tag === '{tags[1]}'))"), [True, True, 'gp:bib'])
        # D20: la casilla de «Editar cita»
        A.evaluate(f"edOpen('{tags[0]}')"); A.wait_for_timeout(200)
        r = A.evaluate("(() => { const i = $('#edit .chk input').getBoundingClientRect(), l = $('#edit .chk').getBoundingClientRect(); return [i.left - l.left < 8, i.width < 20]; })()")
        eq('D20: la casilla, pequeña y a la izquierda', r, [True, True])
        if SHOTS: A.screenshot(path=SHOTS + '/word_editar_cita.png')
        A.click('#edit [data-ed=close]')
        # B26: cambiar de proyecto sin conexión
        A.evaluate(f"idb('readwrite', st => st.put({{w: {OTRO}, idx: {IDX}, at: new Date().toISOString()}}, 'gpw-lib:b'))")
        A.evaluate("libFromDrive = async () => { await new Promise(r => setTimeout(r, 300)); throw Error('sin red'); }; tokAsk = async () => { throw Error('sin red'); }; tabGo('cfg')")
        A.evaluate("GPW.group = [{id: 'p1', loc: ''}]")
        A.select_option('#cPj', 'b'); A.wait_for_timeout(1000)
        eq('B26: sin conexión, la copia guardada del proyecto nuevo', A.evaluate("[DOCSET.gp_pj, GPW.pj, [...GPW.lib.keys()], $('#bPj').textContent, GPW.group.length]"), ['b', 'b', ['q1'], 'Artículo', 0])
        A.evaluate("tabGo('cfg')"); A.select_option('#cPj', 'c'); A.wait_for_timeout(100)
        eq('B26: mientras se lee, no se puede citar del anterior', A.evaluate("[GPW.lib, getComputedStyle($('main')).display]"), [None, 'none'])
        A.wait_for_timeout(1000)
        eq('B26: sin copia guardada, sigue en el proyecto de antes y lo dice', A.evaluate("[DOCSET.gp_pj, GPW.pj, [...GPW.lib.keys()], $('#bPj').textContent, $('#cPj').value, $('#toast').textContent]"), ['b', 'b', ['q1'], 'Artículo', 'b', 'No se ha podido leer «Libro» y no hay copia guardada: sigues en «Artículo».'])
        eq('sin errores', errs, [])
    finally: srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

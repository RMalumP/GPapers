# v0.68 del complemento de Word: con varias bibliografías, cada una lleva solo lo citado encima de ella (desde la anterior); se puede desactivar y lo elegido a mano manda (con el Word falso).
# Uso: python3 pruebas/prueba_word_partes.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8874; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
P = lambda i, a, y, t: f"{{id: '{i}', title: '{t}', authors: ['{a}'], year: '{y}', type: 'articulo', venue: 'Revista', sectionIds: [], tagIds: [], cites: {{}}, notes: []}}"
LIB = '{version: 1, tags: [], sections: [], papers: [' + ', '.join([P('p1', 'García, Ana', 2021, 'Memoria de trabajo'), P('p2', 'López, Marta', 2019, 'Atención sostenida'), P('p3', 'Ruiz, Eva', 2015, 'Carga cognitiva'), P('p4', 'Soto, Luis', 2010, 'Lectura fácil')]) + ']}'
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://**/*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE) if 'appsforoffice' in r.request.url else r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(900)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa'}}}}; libSet({LIB}); localStorage.setItem('gpw-smode', 'panel')")
        run = lambda js: (A.evaluate(f'(async () => {{ {js} }})()'), A.wait_for_timeout(120))
        nuevo = lambda: run("DOC.length = 0; for (const k in DOCSET) delete DOCSET[k]; window.CUR = null; window.CURCC = null;")
        cita = lambda *ids: run(f"await insertCite({json.dumps(ids)}, {json.dumps([''] * len(ids))}, 'p')")
        bib = lambda tag, name: run(f"await insertBib(true, '{tag}', '{name}')")
        N = {'García': 'p1', 'López': 'p2', 'Ruiz': 'p3', 'Soto': 'p4'}
        L = lambda: [[v for k, v in N.items() if k in t] for t in A.evaluate("DOC.filter(x => /^gp:bib/.test(x.tag || '')).map(x => x.text)")]
        toast = lambda: A.evaluate("$('#toast').textContent")

        # Tres capítulos, cada uno con su bibliografía
        nuevo(); cita('p1'); eq('una sola bibliografía: todo', L(), [['p1']])
        cita('p2'); eq('una sola: también lo citado debajo', L(), [['p1', 'p2']])
        bib('gp:bib:b', 'Capítulo 2'); eq('al poner la segunda, lo de debajo de la primera pasa a la segunda', [L(), 'Lleva las obras citadas encima' in toast()], [[['p1'], ['p2']], True])
        cita('p3'); eq('lo citado debajo de la última no sube', [L(), toast()], [[['p1'], ['p2']], 'Cita insertada. Saldrá en la próxima bibliografía que pongas debajo.'])
        A.evaluate("tabGo('doc')"); run("GPW.bbOpen = true; await drawDoc()"); eq('y el panel lo dice', [A.evaluate("$('#bibBox').textContent.includes('Citadas debajo de la última bibliografía: Ruiz (2015)')"), A.evaluate("$('#bibBox').textContent.includes('No salen en ninguna')")], [True, False])
        eq('Revisar también', any('debajo de la última bibliografía' in t for t in A.evaluate("review()")), True)
        cita('p1'); bib('gp:bib:c', 'Capítulo 3'); eq('la tercera; una obra citada en dos partes sale en las dos', L(), [['p1'], ['p2'], ['p1', 'p3']])
        eq('las listas para Typst y LaTeX, igual', A.evaluate("DOCSET.gpbs.map(x => x.ids)"), [['p1'], ['p2'], ['p1', 'p3']])
        # A mano
        run("await bibAssign('p2', 'gp:bib')"); eq('una obra a mano a otra lista', L(), [['p1', 'p2'], [], ['p1', 'p3']]); run("await bibAssign('p2', '')")
        run("await bibSet('gp:bib:c', 'f', 'all')"); eq('una lista con todas, a mano', L(), [['p1'], ['p2'], ['p1', 'p2', 'p3']])
        run("await bibSet('gp:bib:c', 'f', '')"); eq('y otra vez automática', L(), [['p1'], ['p2'], ['p1', 'p3']])
        run("const C = docCites(), k = Object.keys(C).at(-1); C[k].bl = 'gp:bib:b'; DS.set('gpc')(C); await updateAll(true)"); eq('una cita a mano a otra lista: solo esa cita', L(), [['p1'], ['p1', 'p2'], ['p3']])
        run("const C = docCites(), k = Object.keys(C).at(-1); delete C[k].bl; DS.set('gpc')(C); await updateAll(true)")
        run("toggleNoCite('p4')"); eq('una obra sin citar entra en la última', L(), [['p1'], ['p2'], ['p1', 'p3', 'p4']])
        bib('gp:bib:d', 'Anexo'); eq('y se queda ahí al poner otra debajo', L(), [['p1'], ['p2'], ['p1', 'p3', 'p4'], []])
        run("await bibDrop('gp:bib:d')"); run("await drawDoc()"); A.wait_for_timeout(200)
        eq('la casilla, marcada', A.is_checked('#bbAuto'), True)
        if SHOTS: A.evaluate("$('#bibBox').scrollIntoView(); scrollBy(0, -150)"); A.wait_for_timeout(3000); A.evaluate("$('#toastBox').hidden = true"); A.screenshot(path=SHOTS + '/word_partes.png')
        A.click('#bbAuto'); A.wait_for_timeout(400); eq('desactivado: cada lista, todo', [L(), A.is_checked('#bbAuto')], [[['p1', 'p2', 'p3', 'p4']] * 3, False])
        bib('gp:bib:e', 'Otra'); eq('desactivado: una nueva nace vacía, como antes', L()[-1], []); run("await bibDrop('gp:bib:e')"); run("await drawDoc()"); A.wait_for_timeout(200)
        A.click('#bbAuto'); A.wait_for_timeout(400); eq('activado otra vez', [L()[0], L()[1], [x for x in L()[2] if x != 'p4']], [['p1'], ['p2'], ['p1', 'p3']])
        run("await bibDrop('gp:bib:c')"); run("await bibDrop('gp:bib:b')"); eq('si queda una sola, vuelve a llevar todo', L(), [['p1', 'p2', 'p3', 'p4']])
        # Apartados dentro de una parte
        nuevo(); cita('p1'); cita('p2'); run("await bibSub('gp:bib', 'Fuentes')"); s = A.evaluate("Object.keys(DOCSET.gpb).find(k => k.includes('#'))"); run(f"await bibAssign('p2', '{s}')")
        cita('p3'); bib('gp:bib:b', 'Capítulo 2'); t = A.evaluate("DOC.find(x => x.tag === 'gp:bib').text"); eq('con apartado: cada obra una vez y en su parte', [L(), t.count('López'), t.index('Fuentes') < t.index('López')], [[['p1', 'p2'], ['p3']], 1, True])
        # Un documento de antes, con dos bibliografías: no cambia hasta que se marca
        nuevo(); cita('p1'); run("DS.put('gp_bpart', false)"); bib('gp:bib:b', 'Dos'); run("delete DOCSET.gp_bpart"); cita('p2'); eq('documento de antes: igual', L(), [['p1', 'p2'], []])
        run("await drawDoc()"); A.wait_for_timeout(200); eq('y la casilla, sin marcar', A.is_checked('#bbAuto'), False)
        bib('gp:bib:c', 'Tres'); eq('al añadir otra, se reparte', L(), [['p1'], [], ['p2']])
        # Citas en notas: Word las da detrás de todo lo demás
        nuevo(); run("window.REQ = {'WordApi 1.5': 1}; DS.put('gp_fn', true)"); cita('p1'); bib('gp:bib:b', 'Dos'); cita('p2'); bib('gp:bib:c', 'Tres'); cita('p3')
        run("const all = Word.run; Word.run = f => all(async ctx => f(new Proxy(ctx, {get: (o, k) => k !== 'document' ? o[k] : new Proxy(o.document, {get: (d, j) => j !== 'contentControls' ? d[j] : {load() {}, get items() { return DOC.filter(x => x.kind === 'cc' && !x.fnote); }, getByTag: d.contentControls.getByTag}})}))); await updateAll(true)")
        eq('las notas van al final de la lista de Word', A.evaluate("WD.list().then(L => L.map(x => isBibTag(x.tag) ? 'B' : 'n').join(''))"), 'BBBnnn')
        eq('citas en notas al pie: cada una en la bibliografía de debajo de su llamada', L(), [['p1'], [], ['p2']])
        eq('sin errores de JavaScript', errs, [])
    finally:
        srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

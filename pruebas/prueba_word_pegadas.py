# v0.67 del complemento de Word: @ o ;@ pegado a una cita une la obra a su paréntesis, y lo escrito detrás de una cita queda fuera de ella (con el Word falso).
# Uso: python3 pruebas/prueba_word_pegadas.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8873; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
P = lambda i, a, y, t: f"{{id: '{i}', title: '{t}', authors: ['{a}'], year: '{y}', type: 'articulo', venue: 'Revista', sectionIds: [], tagIds: [], cites: {{}}, notes: []}}"
LIB = '{version: 1, tags: [], sections: [], papers: [' + ', '.join([P('p1', 'García, Ana', 2021, 'Memoria de trabajo'), P('p2', 'López, Marta', 2019, 'Atención sostenida'), P('p3', 'Ruiz, Eva', 2015, 'Carga cognitiva')]) + ']}'
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://**/*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE) if 'appsforoffice' in r.request.url else r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(900)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa'}}}}; libSet({LIB}); DOCSET.gp_autob = false; localStorage.setItem('gpw-smode', 'panel'); localStorage.setItem('gpw-scolor', '0')")
        run = lambda js: (A.evaluate(js), A.wait_for_timeout(350))
        doc = lambda: A.evaluate("DOC.filter(x => x.tag !== 'gp:bib').map(x => x.kind === 'cc' ? '{' + x.text + '}' : x.text).join('')")
        tras = "window.CUR = {kind: 'text', text: %s}; DOC.push(CUR); await sugCheck();"
        # Una cita y, detrás, lo que se escribe pegado a ella
        def empieza(m='p', ids="['p1']", locs="['']"): run(f"(async () => {{ sugHide(true); DOC.length = 0; DOCSET.gpc = {{}}; window.CURCC = null; window.CUR = null; window.TERCO = false; await insertCite({ids}, {locs}, '{m}'); }})()")
        escribe = lambda t: run("(async () => { %s })()" % (tras % json.dumps(t)))
        for t in ['@lop', ';@lop']:
            empieza(); escribe(t)
            eq(f'{t} pegado: sugiere y dice que se une', [A.evaluate("SUG.L.map(p => p.id)"), 'se une a la cita de al lado' in A.inner_text('#sug')], [['p2'], True])
            if SHOTS and t == '@lop': A.screenshot(path=SHOTS + '/word_pegada.png')
            run("sugPick(0)"); eq(f'{t} pegado: un solo paréntesis', doc(), '{(García, 2021; López, 2019)}')
        eq('el dato de la cita lleva las dos obras', A.evaluate("Object.values(DOCSET.gpc).map(c => [c.ids, c.locs, c.tx])"), [[['p1', 'p2'], ['', ''], '(García, 2021; López, 2019)']])
        run("CUR.text = '@rui'; sugCheck()"); run("CUR.text += '\\t'; sugCheck()"); eq('una tercera, con Tab', doc(), '{(García, 2021; López, 2019; Ruiz, 2015)}')
        run("UNDOW()"); eq('Deshacer quita solo la última', doc(), '{(García, 2021; López, 2019)}')
        run("CUR.text = ';@lopez2019atencion '; sugCheck()"); eq('una obra que ya está no se repite', [doc(), A.inner_text('#toast')], ['{(García, 2021; López, 2019)} ', 'Esa obra ya está en la cita.'])
        empieza(locs="['45']"); escribe(';@lopez2019atencion '); eq('la clave entera y un espacio: se une sola y el espacio se queda; la página, también', doc(), '{(García, 2021, p. 45; López, 2019)} ')
        # Lo que no se une
        empieza(); escribe(' @lop'); run('sugPick(0)'); eq('con un espacio, va aparte', doc(), '{(García, 2021)} {(López, 2019)}')
        empieza('y'); escribe(';@lop'); run('sugPick(0)'); eq('a (2021), solo el año, no se une', doc(), '{(2021)};{(López, 2019)}')
        empieza(); run("DOC[0].segs = [{t: '(García, en prensa)'}]"); escribe('@lop'); run('sugPick(0)'); eq('una cita cambiada a mano no se pisa', doc(), '{(García, en prensa)}{(López, 2019)}')
        empieza(); escribe('. Escribe a ana@lop'); eq('una @ en medio de una palabra no hace nada', A.evaluate("$('#sug').hidden"), True)
        # Copiada en otro sitio: solo cambia esta
        empieza(); run("(() => { const o = DOC[0]; DOC.push({kind: 'text', text: ' y '}); Word.run(async x => { const k = x.document.getSelection().insertContentControl(); k.tag = o.tag; k.insertText(o.text, 'Replace'); }); })()"); escribe('@lop'); run('sugPick(0)')
        eq('copiada y pegada: la otra se queda igual', [doc(), A.evaluate("Object.keys(DOCSET.gpc).length")], ['{(García, 2021)} y {(García, 2021; López, 2019)}', 2])
        # Desde el panel y desde la ventana, con el cursor pegado
        empieza(); run("window.CUR = {kind: 'text', text: ''}; DOC.push(CUR); insertCite(['p2'], ['7'], 'p', {pre: ['véase']})"); eq('desde el panel, con página y prefijo', doc(), '{(García, 2021; véase López, 2019, p. 7)}')
        empieza(); run("window.CUR = {kind: 'text', text: ' '}; DOC.push(CUR); insertCite(['p2'], [''], 'p')"); eq('desde el panel, con un espacio: aparte', A.evaluate("DOC.filter(x => x.kind === 'cc').map(x => x.text)"), ['(García, 2021)', '(López, 2019)'])
        empieza(); run("window.CUR = {kind: 'text', text: ''}; DOC.push(CUR); insertCite(['p2'], [''], 'n')"); eq('desde el panel, con otra forma: aparte', A.evaluate("DOC.filter(x => x.kind === 'cc').map(x => x.text)"), ['(García, 2021)', 'López (2019)'])
        empieza(); run("localStorage.setItem('gpw-smode', 'win')"); escribe(';@'); run("DLG.h({message: JSON.stringify({ids: ['p2', 'p3'], locs: ['', '9'], m: 'n'})})"); eq('desde la ventana de búsqueda, dos a la vez', doc(), '{(García, 2021; López, 2019; Ruiz, 2015, p. 9)}')
        run("localStorage.setItem('gpw-smode', 'panel')")
        # Con la bibliografía automática y un estilo numérico
        empieza(); run("DOCSET.gp_autob = true; DOCSET.gp_style = 'ieee'; updateAll(true)"); escribe('@lop'); run('sugPick(0)')
        eq('IEEE: [1], [2], y a la bibliografía', [doc(), A.evaluate("DOC.find(x => x.tag === 'gp:bib').text.includes('Atención sostenida')")], ['{[1], [2]}', True]); run("DOCSET.gp_autob = false; DOCSET.gp_style = 'apa'")
        # Salir de la cita
        dentro = "DOC[0].segs.push({t: %s}); window.CURCC = DOC[0]; await sugCheck();"
        empieza(); run("(async () => { %s })()" % (dentro % "' y sigue el texto'")); eq('lo escrito detrás, dentro del control, sale fuera', [doc(), A.evaluate("window.CURCC")], ['{(García, 2021)} y sigue el texto', None])
        empieza(); run("(async () => { %s })()" % (dentro % "';@lop'")); run('sugPick(0)'); eq(';@lop escrito dentro de la cita: también se une', doc(), '{(García, 2021; López, 2019)}')
        empieza(); run("window.CURCC = DOC[0]; sugCheck()"); eq('poner el cursor en la cita para editarla no te echa', A.evaluate("!!window.CURCC"), True)
        empieza(); run("DOC[0].segs = [{t: '(García, 2021) o así'}]; window.CURREST = ' así'; window.CURCC = DOC[0]; sugCheck()"); eq('con el cursor en medio, no se mueve nada', doc(), '{(García, 2021) o así}'); run("window.CURREST = ''")
        empieza(); run("window.CURCC = DOC[0]; edCheck()"); 
        if SHOTS: A.screenshot(path=SHOTS + '/word_salir.png')
        A.click('#edit [data-ed=out]'); A.wait_for_timeout(300); eq('botón «Seguir escribiendo detrás»', [doc(), A.evaluate("window.CURCC"), A.evaluate("$('#edit').hidden")], ['{(García, 2021)}', None, True])
        empieza(); run("window.TERCO = true; window.CURCC = DOC[0]; citeExit(DOC[0].tag)"); eq('si Word vuelve a meter el cursor en la cita, un espacio detrás', [doc(), A.evaluate("window.CURCC")], ['{(García, 2021)} ', None])
        eq('sin errores de JavaScript', errs, [])
    finally:
        srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

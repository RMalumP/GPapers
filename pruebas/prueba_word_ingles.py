# v0.66.0: el complemento de Word en inglés (word/i18n-en.js encima de js/i18n-en.js), con el Word falso: las pestañas, la ventana de búsqueda, los avisos,
# lo que se exporta y las fechas; que no quede español a la vista, que tus datos no se traduzcan y que el documento siga el idioma de las citas.
# Uso: python3 pruebas/prueba_word_ingles.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8871; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
# Datos con palabras que están en el diccionario (Capítulo 2, Revista, Notas): son tuyos y no se traducen
LIB = """{version: 1, tags: [{id: 't1', name: 'Notas', color: '#888888'}], sections: [{id: 's1', name: 'Capítulo 2', color: '#2457c5', tagIds: []}], papers: [
  {id: 'p1', title: 'Documento', authors: ['García, Ana', 'López, Luis'], year: '2021', type: 'articulo', venue: 'Revista', sectionIds: ['s1'], tagIds: ['t1'], reading: 'leido', cites: {}, notes: [{id: 'n1', sectionId: 's1', content: 'Resumen'}]},
  {id: 'p2', title: 'Atención sostenida', authors: ['López, Marta'], year: '2019', type: 'articulo', venue: 'Cognición', sectionIds: [], tagIds: [], reading: 'leyendo', cites: {}, notes: [], retracted: true, pdf: {name: 'a.pdf', ann: [{id: 'a1', k: 'hl', p: 5, q: [1, 700, 2, 710], c: '#ffd400', t: 'Página', m: 'Buscar'}, {id: 'a2', k: 'hl', p: 6, q: [1, 600, 2, 610], c: '#4caf50', t: 'Otro subrayado'}]}},
  {id: 'p3', title: 'Carga cognitiva', authors: ['García, Ana'], year: '', type: 'libro', venue: '', sectionIds: ['s1'], tagIds: [], reading: 'por_leer', cites: {}, notes: []}]}"""
VISTO = """() => { const W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; let x; while (x = W.nextNode()) { const e = x.parentElement; if (!e.closest('script,style,[translate="no"]') && e.getClientRects().length) o.push(x.data); } return o.join(' ').replace(/\\s+/g, ' '); }"""
ES = r"[áéíóúñ¿¡]|\b(?:el|los|las|una|que|para|con|cita|citas|bibliografía|documento|buscar|ajustes)\b"
import re
def espanol(p): return sorted(set(re.findall(r"[^ ]* ?[^ ]*(?:" + ES + r")[^ ]* ?[^ ]*", re.sub(r'\bEspañol\b|García|López', '', p.evaluate(VISTO)), re.I)))
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='en-US', viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://**/*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE) if 'appsforoffice' in r.request.url else r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1000)
        foto = lambda x: SHOTS and A.screenshot(path=f'{SHOTS}/word_{x}.png')
        tab = lambda t: (A.click(f'.tabs button[data-tab={t}]'), A.wait_for_timeout(400))
        tip = lambda: A.evaluate("$('#toast').textContent")
        eq('la bienvenida, en inglés', [A.evaluate("document.documentElement.lang"), A.evaluate("$('#wel').textContent.includes('Welcome to GPaper')"), espanol(A)], ['en', True, []]); foto('bienvenida')
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Ajustes'}}], settings: {{mainStyle: 'apa'}}}}; libSet({LIB}); DOCSET.gp_autob = false; localStorage.setItem('gpw-smode', 'panel')"); A.wait_for_timeout(300)
        eq('tus nombres no se traducen (proyecto, secciones, etiquetas, títulos)', A.evaluate("[$('#bPj').textContent, $('#fSec').options[1].textContent, [...$('#fTag').options].at(-1).textContent, $('#list .it[data-id=p1] .tt').textContent.includes('Documento')]"), ['Ajustes', 'Capítulo 2', 'Notas', True])
        A.fill('#loc', '45'); A.wait_for_timeout(100); eq('vista previa', A.evaluate("$('#prev').textContent"), 'Will insert: (García, n.d., p. 45)'); foto('citar')
        A.click('#list .it[data-id=p1] .itx'); A.wait_for_timeout(300); eq('aviso al citar', tip(), 'Citation inserted.')
        eq('el nombre del control en el documento', A.evaluate("DOC[0].title"), 'GPaper citation')
        A.click('#list .it[data-id=p2] .add'); A.click('#list .it[data-id=p3] .add'); A.wait_for_timeout(100)
        eq('Citar, con un grupo', [A.evaluate("$('#grp').textContent.includes('Insert group (2)')"), espanol(A)], [True, []])
        A.click('#grp .pri'); A.wait_for_timeout(300); eq('sin año: n.d.', A.evaluate("DOC[1].text"), '(García, n.d.; López, 2019)')
        A.evaluate("DOC.push({kind: 'h', lv: 1, text: 'Capítulo 2'}, {kind: 'text', text: 'Dice «la memoria es muy limitada» y @nadie1 '})")
        eq('narrativa sin año: García (n.d.), no «(3.d.)»', A.evaluate("citeTxt(citeText({ids: ['p3'], locs: [''], m: 'n'}, citeCtx([{ids: ['p1']}, {ids: ['p2']}, {ids: ['p3']}])))"), 'García (n.d.)')
        tab('doc'); A.click('#bBib'); A.wait_for_timeout(400); eq('la bibliografía sigue el idioma de las citas', A.evaluate("DOC.find(x => x.tag === 'gp:bib').text.slice(0, 10)"), 'References')
        A.click('#bRev'); A.wait_for_timeout(500); A.evaluate("document.querySelectorAll('#pDoc details, #docInfo details').forEach(d => d.open = true)"); A.wait_for_timeout(300)
        eq('Documento: revisión, resumen y herramientas', [A.evaluate("/Check · \\d+ notices/.test($('#docInfo').textContent)"), espanol(A)], [True, []]); foto('documento')
        A.click('#bBibE'); A.wait_for_timeout(500); eq('editar la bibliografía', espanol(A), [])
        tab('hl'); A.evaluate("GPW.hlPid = 'p2'; drawHl()"); A.wait_for_timeout(200)
        eq('Lecturas', [A.evaluate("$('#hlList q').textContent"), espanol(A)], ['Página', []]); foto('lecturas')
        A.click('#hlList .hl[data-a=a1]'); A.wait_for_timeout(400); A.evaluate("drawHl()"); A.wait_for_timeout(200)
        eq('subrayado ya usado: la marca del CSS', A.evaluate("getComputedStyle($('#hlList .hl.used'), '::after').content"), '"✓ already in the document"')
        tab('exp'); A.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); A.wait_for_timeout(200); eq('Exportar', espanol(A), []); foto('exportar')
        A.evaluate("expDone('Typst')"); eq('última exportación: la hora en inglés', bool(re.search(r'Last export: Typst, at \d\d:\d\d', A.evaluate("drawExp() || document.body.textContent"))), True)
        eq('fechas y números', A.evaluate("[new Date(2026, 11, 22).toLocaleDateString(uiLoc()), (12345).toLocaleString(uiLoc())]"), ['22/12/2026', '12,345'])
        tab('cfg'); eq('Ajustes', [A.input_value('#cUi'), espanol(A)], ['auto', []]); foto('ajustes')
        A.click('#bHelp'); A.wait_for_timeout(200); eq('Ayuda', espanol(A), []); foto('ayuda'); A.click('#bHelpX')
        # Tus datos pueden salir aquí (el motor los apunta por si acaso); lo demás es un texto sin traducir
        eq('nada sin traducir', [x for x in A.evaluate("i18nMissing()") if 'nadie1' not in x], [])
        B = c.new_page(); B.on('pageerror', lambda e: errs.append(str(e))); A.evaluate("idb('readwrite', st => st.put({w: {...db, papers: db.papers}, idx: GPW.idx, at: ''}, 'gpw-lib:main'))"); A.wait_for_timeout(200)
        B.goto(f'http://localhost:{PORT}/word/buscar.html?pj=main&st=apa'); B.wait_for_timeout(600)
        eq('la ventana de búsqueda', [B.title(), espanol(B)], ['Cite · GPaper', []])
        if SHOTS: B.set_viewport_size({'width': 520, 'height': 420}); B.screenshot(path=SHOTS + '/word_buscar.png')
        B.goto(f'http://localhost:{PORT}/word/sesion.html'); B.wait_for_timeout(500); eq('la ventana de entrar', espanol(B), []); B.close()
        # El selector: español aunque el sistema esté en inglés, y se recuerda
        with A.expect_navigation(): A.select_option('#cUi', 'es')
        A.wait_for_timeout(800); eq('Ajustes → Idioma del panel → Español', [A.evaluate("localStorage.getItem('gp-lang')"), A.evaluate("$('#wel').textContent.includes('Bienvenido')"), A.evaluate("tr('Citar')")], ['es', True, 'Citar'])
        A.evaluate("localStorage.removeItem('gp-lang')")
    finally:
        srv.terminate(); b.close()
    eq('sin errores', errs, [])
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

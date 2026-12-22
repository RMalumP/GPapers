# v0.58 (extensión 1.9.0): la versión para leer con tablas y texto suelto, «%» sueltos en un DOI, filtros que cada buscador no tiene, el nombre del buscador que falla
# y la ventana con avisos largos. Los archivos de la extensión se cargan en páginas normales, con un chrome.* simulado.
# Uso: python3 pruebas/prueba_extension_arreglos.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, importlib.util
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve(); EXT = folder / 'navegador' / 'extension'
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SHOTS = os.environ.get('SHOTS')
sp = importlib.util.spec_from_file_location('empaquetar', folder / 'navegador' / 'empaquetar.py'); emp = importlib.util.module_from_spec(sp); sp.loader.exec_module(emp)
LARGO = 'Dormir bien ayuda a fijar lo aprendido durante el día y a olvidar lo que sobra. ' * 3
ARTICULO = f'''<!DOCTYPE html><html lang="es"><head><title>Sueño</title></head><body><nav>Menú</nav><article><h1>Sueño</h1>
<div>Texto <b>suelto</b> en un div, con <a href="/x">enlace</a>.<br>Otra línea.<p>{LARGO}</p>Cola del div</div>
<section>Texto en una sección <button>Compartir</button><span style="display:none">oculto</span></section><p>{LARGO}</p>
<table><caption>Tabla 1. Horas</caption><thead><tr><th>Grupo</th><th colspan="2">Horas &amp; error</th></tr></thead><tbody><tr><td>A</td><td>7 &lt; 8</td><td>0,5</td></tr></tbody></table>
<table role="presentation"><tr><td><p>Dentro de una tabla de maquetación</p></td></tr></table><ul><li>Punto</li></ul></article><aside>Anuncio</aside></body></html>'''
SOLODIV = f'<!DOCTYPE html><html><head><title>Div</title></head><body><nav>Menú</nav><main><div>{LARGO}</div><div>{LARGO}</div></main><div class="ads"><p>{LARGO}</p></div></body></html>'
DOI = '<!DOCTYPE html><html><head><title>x</title><meta name="citation_title" content="Con porcentaje"><meta name="citation_doi" content="10.1234/abc%-x"></head><body><a href="https://doi.org/10.1234/otro%-y">otro</a></body></html>'
STUB = '''window.MSG = []; window.chrome = {runtime: {sendMessage: async m => { MSG.push(m); return {ok: true, r: m.tipo === 'estado' ? {conectado: false} : m.tipo === 'versionNueva' ? '' : null}; }, onMessage: {addListener() {}}, getURL: x => 'chrome-extension://x/' + x},
  storage: {local: {get: async () => ({}), set: async () => {}}}, tabs: {query: async () => [{id: 1, url: 'https://ejemplo.org/', title: 'x'}], create() {}}, scripting: {executeScript: async () => [{result: ''}]}};'''
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []; red = {'falla': False, 'urls': []}
    def ruta(r):
        u = r.request.url; path = u.split('/', 3)[3].split('?')[0]
        if u.startswith('http://ext.prueba/'):
            if path == 'motor.js': return r.fulfill(status=200, content_type='application/javascript', body=emp.motor())
            if path == 'i18n.js': return r.fulfill(status=200, content_type='application/javascript', body=emp.i18n())
            f = EXT / path; tipo = {'.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png'}.get(f.suffix, 'text/plain')
            return r.fulfill(status=200, content_type=tipo, body=f.read_bytes()) if f.is_file() else r.fulfill(status=404, body='')
        if u.startswith('http://web.prueba/'): return r.fulfill(status=200, content_type='text/html; charset=utf-8', body={'articulo': ARTICULO, 'div': SOLODIV, 'doi': DOI}.get(path, ''))
        red['urls'].append(u); H = {'access-control-allow-origin': '*'}
        if red['falla']: return r.fulfill(status=503, headers=H, body='')
        if 'arxiv' in u: return r.fulfill(status=200, headers=H, content_type='application/xml', body='<feed xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/"><opensearch:totalResults>0</opensearch:totalResults></feed>')
        return r.fulfill(status=200, headers=H, content_type='application/json', body='{}')
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 400, 'height': 600}, device_scale_factor=2 if SHOTS else 1); c.route('**/*', ruta)
        # B28: la versión para leer
        P = c.new_page(); P.on('pageerror', lambda e: errs.append(str(e)))
        def lee(q): P.goto('http://web.prueba/' + q); P.add_script_tag(content='const uiEn = () => false;'); P.add_script_tag(path=str(EXT / 'captura.js')); return P.evaluate("capLegible().bloques")
        B = lee('articulo'); T = [x.get('x', '').strip() for x in B]; L = LARGO.strip()
        eq('B28: el texto suelto de un <div> y de una <section>, en su orden y sin botones ni lo oculto', T[:6], ['Sueño', 'Texto suelto en un div, con enlace.\nOtra línea.', L, 'Cola del div', 'Texto en una sección', L])
        eq('B28: la tabla, con su título, sus cabeceras y las celdas unidas', [(T + [''] * 7)[6], [x.get('filas') for x in B if x['t'] == 'tabla']], ['Tabla 1. Horas', [[[{'x': 'Grupo', 'h': 1, 'c': 1, 'r': 1}, {'x': 'Horas & error', 'h': 1, 'c': 2, 'r': 1}], [{'x': 'A', 'h': 0, 'c': 1, 'r': 1}, {'x': '7 < 8', 'h': 0, 'c': 1, 'r': 1}, {'x': '0,5', 'h': 0, 'c': 1, 'r': 1}]]]])
        eq('B28: una tabla de maquetación se lee como texto', T[-2:], ['Dentro de una tabla de maquetación', 'Punto'])
        P.evaluate("window.B = {scripting: {executeScript: async o => [{result: o.func()}]}}")
        X = P.evaluate("capturaLegible(1).then(b => b.text())")
        eq('B28: la tabla llega al EPUB', '<table><tr><th>Grupo</th><th colspan="2">Horas &amp; error</th></tr><tr><td>A</td><td>7 &lt; 8</td><td>0,5</td></tr></table>' in X, True)
        eq('B28: … que sigue siendo XHTML válido', P.evaluate("x => !new DOMParser().parseFromString(x, 'application/xhtml+xml').querySelector('parsererror')", '<html' + X.split('<html')[-1].split('</html>')[0] + '</html>'), True)
        eq('B28: un artículo escrito solo con <div>', [x.get('x', '').strip() for x in lee('div')], [L, L])
        # B29: «%» suelto en un DOI
        P.goto('http://web.prueba/doi'); P.add_script_tag(path=str(EXT / 'leer.js')); P.add_script_tag(path=str(EXT / 'resultados.js'))
        def intenta(js):
            try: return P.evaluate(js)
            except Exception as e: return str(e).split('\n')[0]
        eq('B29: la página se lee', intenta("(r => [r.doi, r.csl.title, r.otros.map(x => x.doi)])(GPLeer())"), ['10.1234/abc%-x', 'Con porcentaje', ['10.1234/otro%-y']])
        eq('B29: y como lista de resultados no falla', 'URI' in str(intenta("JSON.stringify(GPRes.leer() || null)")), False)
        # La ventana
        V = c.new_page(); V.set_default_timeout(5000); V.on('pageerror', lambda e: errs.append(str(e))); V.add_init_script(STUB); V.goto('http://ext.prueba/popup.html'); V.wait_for_timeout(600)
        # B30: filtros
        def busca(f):
            V.evaluate("MSG.length = 0"); red['urls'].clear(); V.select_option('#gsF', f); V.wait_for_timeout(300)
            if not V.evaluate("MSG.some(m => m.tipo === 'registra')"): V.press('#iGs', 'Enter'); V.wait_for_timeout(300)
            return V.evaluate("[$('gsDesde').disabled, $('gsRev').disabled, $('gsDesde').value, $('gsRev').checked, MSG.filter(m => m.tipo === 'registra').at(-1)?.lineas[0][1]]")
        V.click('#tOtros'); V.fill('#iGs', 'sueño'); y = V.evaluate("$('gsDesde').options[2].value"); V.select_option('#gsDesde', y); V.check('#gsRev'); V.wait_for_timeout(300)
        eq('B30: Europe PMC tiene los dos filtros', busca('europepmc'), [False, False, y, True, f'«sueño» (desde {y}, solo revisiones)'])
        eq('B30: arXiv no tiene ninguno: apagados y sin apuntar', busca('arxiv'), [True, True, '', False, '«sueño»'])
        eq('B30: … y lo dice', V.evaluate("$('gsNoFil').hidden ? '' : $('gsNoFil').textContent"), 'arXiv no filtra aquí por año ni por revisiones.')
        if SHOTS: V.screenshot(path=SHOTS + '/ext_filtros.png')
        eq('B30: DOAJ, tampoco', busca('doaj'), [True, True, '', False, '«sueño»'])
        eq('B30: CrossRef, solo el año', busca('crossref'), [False, True, y, False, f'«sueño» (desde {y})'])
        eq('B30: … que sí se envía', any(f'from-pub-date%3A{y}' in u for u in red['urls']), True)
        eq('B30: al volver a uno que los tiene, se recuperan', busca('openalex'), [False, False, y, True, f'«sueño» (desde {y}, solo revisiones)'])
        # B31: el buscador que falla
        red['falla'] = True
        for f, w in (('pubmed', 'PubMed'), ('openalex', 'OpenAlex'), ('doaj', 'DOAJ')): V.select_option('#gsF', f); V.wait_for_timeout(300); eq('B31: falla ' + w, V.text_content('#gsMsg'), f'⚠ No se pudo buscar en {w} (respondió con un error (503)).')
        # D21: textos cortados y avisos largos
        V.click('#tGuardar'); V.evaluate("""(() => { AJ.proxy = ''; S.pag = {url: 'https://ejemplo.org/', titulo: 'x', otros: []}; S.csl = {type: 'webpage', title: 'Una página web', accessed: {'date-parts': [[2026, 1, 2]]}, URL: 'https://ejemplo.org/'}; $('leerB').hidden = true; fichaDibuja();
          $('locTxt').textContent = 'Has abierto GPaper en este ordenador (C:/Users/Ana/Documentos/Universidad/GPapers/index.html). ¿Guardo ahí lo que añadas?'; $('locAv').hidden = false; })()"""); V.wait_for_timeout(200)
        r = V.evaluate("""(() => { const s = $('fHtmlF').querySelector('small'); return {corte: s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).textOverflow === 'ellipsis' && getComputedStyle(s).overflow === 'hidden', alto: document.documentElement.scrollHeight <= 600, cuerpo: document.body.scrollHeight <= document.body.clientHeight, botones: $('locNo').getBoundingClientRect().right <= 400, cab: document.querySelector('header').getBoundingClientRect().top, pie: $('bGuardar').getBoundingClientRect().bottom <= 590}; })()""")
        eq('D21: el texto del HTML entero y, con avisos largos, la cabecera y el botón a la vista', r, {'corte': False, 'alto': True, 'cuerpo': True, 'botones': True, 'cab': 0, 'pie': True})
        if SHOTS: V.screenshot(path=SHOTS + '/ext_guardar.png'); V.evaluate("$('pGuardar').scrollTop = 220"); V.screenshot(path=SHOTS + '/ext_guardar2.png')
        eq('sin errores', errs, [])
    finally: b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

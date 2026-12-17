# v40.49: «Llevar mis datos» de la dirección antigua (rmalump.github.io/GPapers) a gpaper.es.
# Dos direcciones de verdad distintas: http://127.0.0.1:8796 hace de la antigua y http://localhost:8796 de gpaper.es.
import sys, os, json, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
VIEJA, NUEVA = 'http://127.0.0.1:8796', 'http://localhost:8796'
INIT = f"window.MD_VIEJA = '{VIEJA}'; window.MD_NUEVA = '{NUEVA}'; window.SY_SERVER = '';"
srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8796', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as pw:
        kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
        b = pw.chromium.launch(**kw); c = b.new_context(locale='es-ES', service_workers='block'); c.add_init_script(INIT); errs = []
        c.on('page', lambda p: p.on('pageerror', lambda e: errs.append(str(e))))
        A = c.new_page(); A.on('dialog', lambda d: d.accept()); A.goto(VIEJA + '/index.html'); A.wait_for_timeout(1500)
        # datos en la dirección antigua: un paper nuevo, una preferencia y un PDF guardado en el navegador
        A.evaluate("""(async () => { db.papers.push(NEWF({id: 'mudado1', title: 'Paper que se muda', authors: [], year: 2024, type: 'articulo', tagIds: [], notes: [], sectionIds: []})); touch(); render();
          localStorage.setItem('gp-theme', 'dark'); await idb('readwrite', st => st.put(new Blob(['%PDF-1.4 prueba'], {type: 'application/pdf'}), 'pdfb:mudado1:1')); await sessionNow(); })()""")
        A.wait_for_timeout(7500)
        eq('en la dirección antigua sale el aviso con «Llevar mis datos»', A.evaluate("[!$('#toast').hidden, $('#toast').dataset.tag, [...$('#toast').querySelectorAll('button')].map(b => b.textContent)]"), [True, 'md', ['Llevar mis datos', 'Ahora no', '✕']])
        with c.expect_page() as nv:
            A.click('#toast button[data-i="0"]')
        B = nv.value; B.on('dialog', lambda d: d.accept())
        B.wait_for_url(NUEVA + '/', timeout=20000); B.wait_for_load_state(); B.wait_for_timeout(2000)
        A.wait_for_timeout(500)
        eq('la antigua dice que ha terminado', (A.evaluate("$('#sy').open"), '✅' in A.inner_text('#sy h2')), (True, True))
        eq('la nueva se ha recargado sin #mudanza y tiene el paper', (B.url, B.evaluate("db.papers.some(p => p.id === 'mudado1')")), (NUEVA + '/', True))
        eq('llegan las preferencias y el PDF guardado', B.evaluate("(async () => [localStorage.getItem('gp-theme'), await (await idb('readonly', st => st.get('pdfb:mudado1:1'))).text()])()"), ['dark', '%PDF-1.4 prueba'])
        eq('en la nueva no sale el aviso de mudanza', B.evaluate("!$('#toast') || $('#toast').hidden || $('#toast').dataset.tag !== 'md'"), True)
        eq('la antigua conserva sus datos y lo apunta', A.evaluate("[db.papers.some(p => p.id === 'mudado1'), !!localStorage.getItem('gp-mudado')]"), [True, True])
        A.reload(); A.wait_for_timeout(8000)
        eq('después, el aviso de la antigua ofrece abrir gpaper.es', A.evaluate("[$('#toast').dataset.tag, [...$('#toast').querySelectorAll('button')].map(b => b.textContent)[0]]"), ['md', 'Abrir gpaper.es'])
        # una página que llega con #mudanza pero sin quien la abriera: arranca normal
        C = c.new_page(); C.goto(NUEVA + '/#mudanza'); C.wait_for_timeout(1500)
        eq('sin ventana de origen, #mudanza no hace nada', (C.evaluate("!!document.getElementById('mdCapa')"), C.evaluate("db.papers.some(p => p.id === 'mudado1')")), (False, True))
        eq('sin errores', [e for e in errs if 'favicon' not in e], [])
        b.close()
finally: srv.kill()
print(f'{n - fail}/{n} pruebas correctas')
sys.exit(1 if fail else 0)

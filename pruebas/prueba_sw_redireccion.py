# v40.49: la app servida como en Cloudflare Pages (gpaper.es), que redirige «/index.html» → «/» y «/x.html» → «/x»:
# el service worker guarda copias limpias y la app abre igual sin conexión.
import sys, os, json, pathlib, threading, http.server, functools
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

class Pages(http.server.SimpleHTTPRequestHandler):   # como Cloudflare Pages: sin «.html» en las direcciones
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path.split('?')[0]
        if p.endswith('/index.html'): return self.redir(p[:-len('index.html')])
        if p.endswith('.html'): return self.redir(p[:-5])
        if p == '/' : self.path = '/index.html' + self.path[1:]
        elif '.' not in p.rsplit('/', 1)[-1] and os.path.exists(str(folder) + p + '.html'): self.path = p + '.html'
        return super().do_GET()
    def redir(self, to):
        self.send_response(308); self.send_header('Location', to); self.end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8794), functools.partial(Pages, directory=str(folder)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    with sync_playwright() as pw:
        kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
        b = pw.chromium.launch(**kw); c = b.new_context(locale='es-ES'); p = c.new_page(); errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.goto('http://127.0.0.1:8794/'); p.evaluate("""() => new Promise(r => { if (navigator.serviceWorker.controller) r(); else navigator.serviceWorker.addEventListener('controllerchange', r); })""")
        p.wait_for_timeout(1500)
        eq('la caché guarda la página principal como respuesta no redirigida', p.evaluate("""(async () => { const r = await caches.match('index.html', {ignoreSearch: true}); return [!!r, r && r.redirected, r && (await r.text()).includes('Gestor de papers')]; })()"""), [True, False, True])
        c.set_offline(True)
        for url in ['http://127.0.0.1:8794/', 'http://127.0.0.1:8794/index.html']:
            try: p.goto(url); ok = p.evaluate("!!document.querySelector('#appName')")
            except Exception as e: ok = str(e)[:80]
            eq('sin conexión abre ' + url, ok, True)
        c.set_offline(False)
        eq('sin errores', errs, [])
        b.close()
finally: srv.shutdown()
print(f'{n - fail}/{n} pruebas correctas')
sys.exit(1 if fail else 0)

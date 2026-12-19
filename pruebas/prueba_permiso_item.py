# Permiso drive.item (en pruebas, solo con #prueba1): cuándo se pide a Google y qué pasa si falla.
# Con la ventana de Google (sin servidor) y con el servidor de sesión (/entrar y la vuelta #gpsync…), en Chromium con Google simulado.
import sys, json, os, pathlib, subprocess, time, re, urllib.parse
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
CID = re.search(r"clientId: '([^']+)'", (folder / 'js/drive.js').read_text(encoding='utf-8')).group(1)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

FILE, ITEM, APPD = 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/drive.item', 'https://www.googleapis.com/auth/drive.appdata'
# Google simulado: anota cada petición de permiso y contesta según window.__resp (por defecto, da todo lo pedido)
GOOGLE = """window.__req = []; window.__resp = sc => ({access_token: 'tok' + __req.length, expires_in: 3599, scope: sc});
window.google = {accounts: {oauth2: {initTokenClient: o => ({requestAccessToken: a => { __req.push([o.scope, a && a.prompt, o.include_granted_scopes]); const r = __resp(o.scope); setTimeout(() => o.callback(r), 0); }})}}};"""
def start(srv, prueba, extra=None):
    st = {'on': True, 'auto': False, 'cid': CID, 'who': 'ana@example.com', 'dev': 'd1', **({'itemNo': False} if prueba else {})}; st.update(extra or {})
    return (f"window.SY_SERVER = {json.dumps(srv)};\n" + GOOGLE +
            f"\nif (!sessionStorage.getItem('ini')) {{ sessionStorage.setItem('ini', '1'); localStorage.setItem('gp-sync', {json.dumps(json.dumps(st))}); "
            + ("localStorage.setItem('gp-prueba1', '1'); " if prueba else "localStorage.removeItem('gp-prueba1'); ") + "}")

with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8813', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    URL = 'http://localhost:8813/index.html'
    ENTRAR = []
    def server(route, req):   # servidor de sesión simulado: anota /entrar (los permisos pedidos) y contesta lo justo
        u = urllib.parse.urlparse(req.url); H = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST'}
        if req.method == 'OPTIONS': return route.fulfill(status=204, headers=H)
        if u.path == '/entrar': ENTRAR.append(urllib.parse.parse_qs(u.query)); return route.fulfill(status=200, body='<p>google</p>', content_type='text/html')
        if u.path == '/token': return route.fulfill(status=200, body=json.dumps({'access_token': 'T', 'expires_in': 3599, 'scope': SCOPE[0]}), content_type='application/json', headers=H)
        return route.fulfill(status=200, body='ok', headers=H)
    SCOPE = ['']
    def device(srv_url, prueba, extra=None, hash=''):
        c = b.new_context(locale='es-ES', viewport={'width': 1200, 'height': 800}, service_workers='block'); c.add_init_script(start(srv_url, prueba, extra))
        c.route('https://sesion.gpaper.es/**', server); c.route('https://www.googleapis.com/**', lambda r, q: r.fulfill(status=200, body='{"files": []}', content_type='application/json', headers={'access-control-allow-origin': '*'}))
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
        p.goto(URL + hash); p.wait_for_timeout(1200); return c, p
    st = lambda p: p.evaluate("(({fileScope, itemScope, itemNo}) => ({fileScope: !!fileScope, itemScope: !!itemScope, itemNo: !!itemNo}))(syP())")
    req = lambda p: p.evaluate("__req.map(r => r[0])")
    R = lambda p, js: p.evaluate("js => { window.__resp = (0, eval)(js); }", js)   # cambia la respuesta de Google
    grant = lambda p: (p.evaluate("syGrantFile()"), p.wait_for_timeout(300))

    # ---- Sin servidor (ventana de Google)
    c, p = device('', True, {'itemNo': None})
    grant(p)
    eq('v40.72: con #prueba1 pero sin #conitem, drive.item no se pide', req(p), [f'{APPD} {FILE}'])
    eq('la ventana de Google da solo lo pedido (no arrastra permisos de antes)', p.evaluate("__req.map(r => r[2])"), [False])
    p.evaluate("localStorage.removeItem('gp-sync-token'); syTokAsk(false)"); p.wait_for_timeout(300)
    eq('tampoco al renovar sin ventana', p.evaluate("__req.map(r => r[2])"), [False, False])
    c.close()
    c, p = device('', False)
    eq('sin #prueba1: el permiso de la carpeta no pide drive.item', p.evaluate("syScopes(true)"), f'{APPD} {FILE}')
    grant(p)
    eq('sin #prueba1: Google recibe solo appdata + file', req(p), [f'{APPD} {FILE}'])
    eq('sin #prueba1: queda file, no item', st(p), {'fileScope': True, 'itemScope': False, 'itemNo': False})
    c.close()

    c, p = device('', True)
    eq('#prueba1: las renovaciones sin ventana no piden drive.item (aún no dado)', p.evaluate("syScopes()"), APPD)
    grant(p)
    eq('#prueba1: dar permiso pide appdata + file + item', req(p), [f'{APPD} {FILE} {ITEM}'])
    eq('#prueba1: Google lo da todo → se anota item', st(p), {'fileScope': True, 'itemScope': True, 'itemNo': False})
    p.evaluate("localStorage.removeItem('gp-sync-token'); syTokAsk(false)"); p.wait_for_timeout(300)
    eq('ya dado: la renovación sin ventana lo mantiene', req(p)[-1], f'{APPD} {FILE} {ITEM}')
    R(p, "sc => ({access_token: 'x', expires_in: 3599, scope: '" + APPD + " " + FILE + "'})"); p.evaluate("localStorage.removeItem('gp-sync-token'); syTokAsk(false)"); p.wait_for_timeout(300)
    eq('si Google lo retira, se deja de contar con él', st(p), {'fileScope': True, 'itemScope': False, 'itemNo': False})
    c.close()

    c, p = device('', True)
    R(p, "sc => sc.includes('drive.item') ? {error: 'invalid_scope'} : {access_token: 'ok', expires_in: 3599, scope: sc}")
    grant(p)
    eq('FALLO Google rechaza drive.item: se repite una vez sin él', req(p), [f'{APPD} {FILE} {ITEM}', f'{APPD} {FILE}'])
    eq('FALLO rechazo: drive.file sigue concedido, item marcado como no válido', st(p), {'fileScope': True, 'itemScope': False, 'itemNo': True})
    grant(p)
    eq('FALLO rechazo: después ya no se pide drive.item', req(p)[-1], f'{APPD} {FILE}')
    c.close()

    c, p = device('', True)
    R(p, "sc => ({error: 'invalid_scope'})")   # el fallo no es de drive.item: no hay bucle
    grant(p); p.wait_for_timeout(300)
    eq('FALLO Google lo rechaza todo: solo un reintento, sin bucle', len(req(p)), 2)
    eq('FALLO rechazo total: no queda drive.file', st(p)['fileScope'], False)
    c.close()

    c, p = device('', True)
    R(p, "sc => ({access_token: 'ok', expires_in: 3599, scope: '" + APPD + " " + FILE + "'})")   # el usuario desmarca drive.item en la pantalla de Google
    grant(p)
    eq('FALLO el usuario no marca drive.item: file sí, item no, sin reintentos', [st(p), len(req(p))], [{'fileScope': True, 'itemScope': False, 'itemNo': False}, 1])
    c.close()

    c, p = device('', True)
    R(p, "sc => ({error: 'access_denied'})")
    grant(p)
    eq('FALLO el usuario cancela: no se marca item como no válido ni se repite', [st(p), len(req(p))], [{'fileScope': False, 'itemScope': False, 'itemNo': False}, 1])
    c.close()

    c, p = device('', True, {'fileScope': True})
    R(p, "sc => sc.includes('drive.item') ? {error: 'invalid_scope'} : {access_token: 'ok', expires_in: 3599, scope: sc}")
    p.evaluate("sySet({itemScope: true}); localStorage.removeItem('gp-sync-token'); syTokAsk(false).then(t => window.__t = t)"); p.wait_for_timeout(400)
    eq('FALLO renovación sin ventana con drive.item rechazado: se repite sin él y da acceso', [req(p), p.evaluate("window.__t"), st(p)['itemNo']], [[f'{APPD} {FILE} {ITEM}', f'{APPD} {FILE}'], 'ok', True])
    c.close()

    c, p = device('', True, {'itemScope': True})
    p.goto(URL + '#sinitem'); p.reload(); p.wait_for_timeout(2600)
    eq('#sinitem: se apaga drive.item, se quita de la dirección y avisa', [st(p)['itemNo'], st(p)['itemScope'], p.evaluate("location.hash"), p.evaluate("$('#toast').textContent.includes('ya no pedirá ni usará drive.item')")], [True, False, '', True])
    grant(p)
    eq('#sinitem: dar permiso ya no pide drive.item', req(p)[-1], f'{APPD} {FILE}')
    p.goto(URL + '#conitem'); p.reload(); p.wait_for_timeout(2600); grant(p)
    eq('#conitem: vuelve a pedirlo', [st(p)['itemNo'], req(p)[-1]], [False, f'{APPD} {FILE} {ITEM}'])
    c.close()

    # ---- Con servidor de sesión
    def entrar(p):
        ENTRAR.clear(); p.evaluate("syGo(true)"); p.wait_for_timeout(1500)
        return [e.get('alcance', [''])[0] for e in ENTRAR]
    c, p = device('https://sesion.gpaper.es', False)
    eq('servidor sin #prueba1: /entrar pide solo drive.file', entrar(p), [FILE])
    c.close()
    c, p = device('https://sesion.gpaper.es', True)
    eq('servidor con #prueba1: /entrar pide drive.file y drive.item', entrar(p), [f'{FILE} {ITEM}'])
    c.close()

    def back(err, prueba=True):   # vuelta de Google con un error, tras pedir drive.item
        c, p = device('https://sesion.gpaper.es', prueba)
        p.evaluate("localStorage.setItem('gp-sync-est', JSON.stringify({est: 'abcdefgh12', file: true, item: true}))")
        ENTRAR.clear(); p.goto(URL + '#gpsync_error=' + err + '&estado=abcdefgh12'); p.reload(); p.wait_for_timeout(3000)   # solo cambia el # → hay que recargar
        return c, p
    c, p = back('invalid_scope')
    al = [e.get('alcance', [''])[0] for e in ENTRAR]; p.goto(URL); p.wait_for_timeout(800)
    eq('FALLO servidor: Google rechaza drive.item → se marca y se vuelve a pedir sin él', [al, st(p)['itemNo'], json.loads(p.evaluate("localStorage.getItem('gp-sync-est')") or '{}').get('item')], [[FILE], True, False])
    c.close()
    c, p = back('access_denied')
    eq('FALLO servidor: el usuario cancela → no se marca item ni se repite', [st(p), ENTRAR, p.evaluate("$('#toast').textContent.includes('carpeta oculta')")], [{'fileScope': False, 'itemScope': False, 'itemNo': False}, [], True])
    c.close()

    c, p = device('https://sesion.gpaper.es', True, {'sid': 'S', 'fileScope': True})
    SCOPE[0] = f'{APPD} {FILE} {ITEM}'; p.evaluate("localStorage.removeItem('gp-sync-token'); sySrvTok()"); p.wait_for_timeout(500)
    eq('servidor: /token con drive.item lo anota', st(p)['itemScope'], True)
    ENTRAR.clear(); p.evaluate("syGo(false)"); p.wait_for_timeout(1500)
    eq('servidor: ya dado, reconectar lo sigue pidiendo (si no, Google lo quitaría)', [e.get('alcance', [''])[0] for e in ENTRAR], [f'{FILE} {ITEM}'])
    c.close()
    c, p = device('https://sesion.gpaper.es', True, {'sid': 'S', 'fileScope': True, 'itemScope': True})
    SCOPE[0] = f'{APPD} {FILE}'; p.evaluate("localStorage.removeItem('gp-sync-token'); sySrvTok()"); p.wait_for_timeout(500)
    eq('servidor: /token sin drive.item lo quita', st(p), {'fileScope': True, 'itemScope': False, 'itemNo': False})
    SCOPE[0] = ''; p.evaluate("localStorage.removeItem('gp-sync-token'); sySrvTok()"); p.wait_for_timeout(500)
    eq('servidor: un /token sin lista de permisos no cambia nada', st(p)['fileScope'], True)
    c.close()

    eq('sin errores de JavaScript', errs, [])
    b.close(); srv.terminate()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

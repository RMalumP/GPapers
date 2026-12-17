# Pruebas de la sincronización con servidor de sesión (Chromium): entrar va a la página de Google y vuelve con un código, la llave de sesión
# renueva el acceso sin ventanas ni clics (también al abrir la app con el acceso caducado), una llave que ya no vale pide «Conectar»,
# el permiso de la carpeta «GPapers» (drive.file) y cerrar sesión. El servidor y Google Drive están simulados.
import sys, json, os, pathlib, subprocess, time, urllib.parse
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

from drive_falso import *   # Drive simulado (STORE, CALLS, drive, names)
CID = '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com'
APPDATA, FILE = 'https://www.googleapis.com/auth/drive.appdata', 'https://www.googleapis.com/auth/drive.file'
SRV = {'entrar': [], 'token': 0, 'valida': True, 'alcance': '', 'caido': False}
CORS_S = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
def servidor(route, req):   # el servidor de sesión simulado
    u = urllib.parse.urlparse(req.url); q = urllib.parse.parse_qs(u.query)
    if SRV['caido']: return route.abort('connectionrefused')   # servidor caído: no contesta nada
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS_S)
    js = lambda st, j: route.fulfill(status=st, headers={**CORS_S, 'content-type': 'application/json'}, body=json.dumps(j))
    if u.path == '/entrar':
        SRV['entrar'].append(q); SRV['alcance'] = q.get('alcance', [''])[0]
        return route.fulfill(status=302, headers={'location': q['volver'][0] + '#gpsync=COD&estado=' + q['estado'][0]})
    b = json.loads(req.post_data or '{}')
    if u.path == '/canjear': return js(200, {'sid': 'SID1', 'access_token': 'tok', 'expires_in': 3600, 'scope': ' '.join([APPDATA] + ([SRV['alcance']] if SRV['alcance'] else []))}) if b.get('codigo') == 'COD' else js(400, {'error': 'codigo'})
    if u.path == '/token':
        SRV['token'] += 1
        return js(200, {'access_token': 'tok', 'expires_in': 3600, 'scope': APPDATA}) if SRV['valida'] and b.get('sid') == 'SID1' else js(401, {'error': 'sesion'})
    return js(404, {})
SRV_URL = 'https://supuestosc1-sesion.raul110082.workers.dev'   # la dirección real (simulada): también comprueba que la CSP de index.html la deja pasar
INIT = """window.__gis = 0; window.google = {accounts: {oauth2: {initTokenClient: () => ({requestAccessToken: () => { window.__gis++; }}), revoke: (t, cb) => cb && cb()}}};"""

with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8793', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def device(init=''):
        c = b.new_context(viewport={'width': 1200, 'height': 800}, service_workers='block'); c.add_init_script(INIT)
        if init: c.add_init_script(init)
        c.route('https://www.googleapis.com/**', drive); c.route(SRV_URL + '/**', servidor)
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept()); p.add_init_script("window.ASK_AUTO = 'accept'")
        p.goto('http://localhost:8793/index.html'); p.wait_for_timeout(1200); return c, p
    try:
        # ---- Conectar: a Google y vuelta
        cA, A = device()
        A.click('#syncBtn'); A.wait_for_timeout(300)
        eq('la explicación dice que se va a la página de Google y que la sesión no se corta', ('irás a la página de Google' in A.inner_text('#sy'), 'no se corta' in A.inner_text('#sy')), (True, True))
        A.click('#sy button:has-text("Continuar")'); A.wait_for_url('**/index.html', timeout=8000); A.wait_for_timeout(2500)
        e = SRV['entrar'][-1] if SRV['entrar'] else {}
        eq('va al servidor como GPapers, con la vuelta a esta página y sin pedir drive.file', (e.get('app'), e.get('volver'), 'alcance' in e), (['gpapers'], ['http://localhost:8793/index.html'], False))
        eq('vuelve, guarda la llave y sincroniza', ('Sincronizado' in A.inner_text('#sy'), A.evaluate("[syP().sid, syOn(), syAuto(), location.hash]")), (True, ['SID1', True, True, '']))
        eq('la copia está en Drive y no se ha usado la ventana de Google', ('gpapers-snap.json' in names() or bool(names()), A.evaluate("window.__gis")), (True, 0))
        A.click('#sy button:has-text("Aceptar")')
        # ---- Acceso caducado con la app abierta: se renueva solo, sin clic
        t0 = SRV['token']; A.evaluate("syTokDel()"); A.evaluate("syRun(false)"); A.wait_for_timeout(1200)
        eq('al caducar se pide otro acceso al servidor, sin ventana ni clic', (SRV['token'] - t0 >= 1, A.evaluate("[!!syTokGet(), $('#syncBtn').dataset.st, window.__gis]")), (True, [True, 'ok', 0]))
        cA.close()
        # ---- Abrir la app con el acceso caducado: sincroniza sin esperar a ningún clic
        cB, B = device("localStorage.setItem('gp-sync', JSON.stringify({on: true, auto: true, cid: '%s', sid: 'SID1'}))" % CID)
        B.wait_for_timeout(1500)
        eq('al abrir con el acceso caducado sincroniza solo', B.evaluate("[!!syTokGet(), $('#syncBtn').dataset.st, window.__gis, !!SY.consent]"), [True, 'ok', 0, False])
        # ---- La llave ya no vale (permiso retirado)
        SRV['valida'] = False; B.evaluate("syTokDel()"); B.evaluate("syRun(false)"); B.wait_for_timeout(1200)
        eq('llave retirada: se olvida, pide «Conectar» y no abre Google sola', (B.evaluate("[syP().sid || null, $('#syncBtn').dataset.st, window.__gis]"), 'Conectar' in B.inner_text('#toast')), ([None, 'reconnect', 0], True))
        SRV['valida'] = True; n0 = len(SRV['entrar'])
        B.evaluate("syConnect()"); B.wait_for_url('**/index.html', timeout=8000); B.wait_for_timeout(2500)
        eq('«Conectar» vuelve a entrar y recupera la sesión', (len(SRV['entrar']) - n0, B.evaluate("[syP().sid, $('#syncBtn').dataset.st]")), (1, ['SID1', 'ok']))
        B.evaluate("$('#sy').open && $('#sy').close()")
        # ---- Permiso de la carpeta «GPapers» del Drive normal
        B.evaluate("syGrantFile()"); B.wait_for_url('**/index.html', timeout=8000); B.wait_for_timeout(1500)
        e = SRV['entrar'][-1]
        eq('el permiso de la carpeta «GPapers» pide drive.file y queda concedido', (e.get('alcance'), B.evaluate("[syP().fileScope, syP().sid]"), 'Permiso concedido' in B.inner_text('#toast')), ([FILE], [True, 'SID1'], True))
        # ---- Cerrar sesión borra la llave
        B.evaluate("syLogout(true)"); B.wait_for_timeout(400)
        eq('cerrar sesión borra la llave', B.evaluate("[syOn(), syP().sid || null, syTokGet()]"), [False, None, None])
        cB.close()
        # ---- Servidor caído: la ventana de Google de antes (acceso de una hora), sin perder nada
        GIS_OK = "window.google = {accounts: {oauth2: {initTokenClient: c => ({requestAccessToken: o => { window.__gis++; setTimeout(() => c.callback({access_token: 'tok', expires_in: 3600, scope: c.scope}), 5); }}), revoke: (t, cb) => cb && cb()}}};"
        SRV['caido'] = True
        cE, E = device("localStorage.setItem('gp-sync', JSON.stringify({on: true, auto: true, cid: '%s', sid: 'SID1'}));" % CID + GIS_OK); E.wait_for_timeout(1500)
        E.evaluate("syTokDel(); syRun(false, true)"); E.wait_for_timeout(1500)
        eq('servidor caído con llave: sincroniza con la ventana de Google de antes y conserva la llave', E.evaluate("[!!syTokGet(), $('#syncBtn').dataset.st, window.__gis > 0, syP().sid]"), [True, 'ok', True, 'SID1'])
        cE.close()
        n0 = len(SRV['entrar']); cF, F = device(GIS_OK)
        F.click('#syncBtn'); F.wait_for_timeout(300); F.click('#sy button:has-text("Continuar")'); F.wait_for_timeout(2500)
        eq('servidor caído sin llave: «Conectar» usa la ventana de Google y no va a una página que no carga', ('Sincronizado' in F.inner_text('#sy'), F.url, len(SRV['entrar']) - n0, F.evaluate("[syOn(), window.__gis > 0]")),
           (True, 'http://localhost:8793/index.html', 0, [True, True]))
        cF.close(); SRV['caido'] = False
        # ---- Una vuelta que no corresponde (sin estado guardado) no conecta
        cC, C = device(); C.goto('about:blank'); C.goto('http://localhost:8793/index.html#gpsync=COD&estado=otro'); C.wait_for_timeout(1500)
        eq('una vuelta ajena no conecta', ('no corresponde' in C.inner_text('#sy'), C.evaluate("[syOn(), syP().sid || null]")), (True, [False, None]))
        cC.close()
        eq('sin errores de JavaScript', [x for x in errs if 'favicon' not in x], [])
    finally:
        srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas')
sys.exit(1 if fail else 0)

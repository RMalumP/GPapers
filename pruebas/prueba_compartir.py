# Proyectos compartidos entre cuentas de Google (js/compartir.js), en Chromium con un Google Drive simulado de varias cuentas:
# compartir un proyecto (pasa a un archivo del Drive normal), invitar por correo, unirse con el selector de Google (Picker), cambios de las dos
# personas, dos escrituras a la vez (la segunda pisa a la primera y no se pierde nada), solo lectura, cambiar el nombre, salir y quitar el acceso.
# Y el permiso drive.item: cuándo se pide a Google y qué pasa si falla.
import sys, json, os, pathlib, subprocess, time, re, hashlib, itertools, urllib.parse
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
CID = re.search(r"clientId: '([^']+)'", (folder / 'js/drive.js').read_text(encoding='utf-8')).group(1)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

# ---- Google Drive simulado con varias cuentas. Carpeta oculta: de cada cuenta. Drive normal: drive.file (la app solo ve lo que creó esa cuenta o lo que eligió en el Picker)
USERS = {'tokA': 'ana', 'tokB': 'luis', 'tokC': 'bea'}; MAIL = {u: u + '@example.com' for u in USERS.values()}; BYMAIL = {v: k for k, v in MAIL.items()}
F = {}; GRANT = {u: set() for u in USERS.values()}; LAG = [0]; LAGN = {}; DOWN = [False]; UPS = {}; SEQ = itertools.count(1); CALLS = []
# LAG: veces que Google aún dice «no existe» justo después de elegir en el Picker (LAGN: lo que queda de cada archivo)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-upload-content-type', 'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE', 'access-control-expose-headers': 'Location'}
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime())
import gzip
def put(i, content):   # la copia completa de la carpeta oculta llega comprimida: se guarda descomprimida y se sirve comprimida
    f = F[i]; gz = isinstance(content, (bytes, bytearray)) and content[:2] == b'\x1f\x8b'; f['gz'] = gz
    f['content'] = gzip.decompress(content).decode('utf-8') if gz else content.decode('utf-8') if isinstance(content, (bytes, bytearray)) else content; f['mt'] = now(); f['ver'] = f.get('ver', 0) + 1
def meta(i, u):
    f = F[i]; c = f['content'].encode()
    m = {'id': i, 'name': f['name'], 'parents': f.get('parents') or [], 'md5Checksum': hashlib.md5(c).hexdigest(), 'modifiedTime': f['mt'], 'size': str(len(c)), 'version': str(f.get('ver', 1)), 'trashed': False}
    if not f['app']: role = 'owner' if f['owner'] == u else f['perms'].get(u); m.update(ownedByMe=f['owner'] == u, capabilities={'canEdit': role in ('owner', 'writer'), 'canShare': role in ('owner', 'writer')})
    return m
def sees(i, u):   # ¿la app, con la cuenta u, puede abrir el archivo i?
    f = F.get(i)
    if not f: return False
    if f['app']: return f['owner'] == u
    if LAGN.get((u, i), 0) > 0: LAGN[(u, i)] -= 1; return False
    return f['owner'] == u or (u in f['perms'] and i in GRANT[u])
def drive(route, req):
    url = urllib.parse.urlparse(req.url); m = req.method; p = url.path; q = urllib.parse.parse_qs(url.query)
    ok = lambda j, h={}: route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json', **h}, body=json.dumps(j))
    no = lambda s: route.fulfill(status=s, headers=CORS, body='{}')
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if m == 'PUT' and 'upload_id' in q:
        up = UPS.pop(q['upload_id'][0]); i = up['id'] or 'f%d' % next(SEQ); u = up['u']
        if not up['id']: F[i] = {'name': up['name'], 'parents': up['parents'], 'owner': u, 'app': up['parents'] == ['appDataFolder'], 'perms': {}}
        elif up.get('name'): F[i]['name'] = up['name']
        put(i, req.post_data_buffer); CALLS.append(('subida', u, F[i]['name'])); return ok(meta(i, u))
    if DOWN[0]: return no(500)
    u = USERS.get((req.headers.get('authorization') or '').replace('Bearer ', ''))
    if not u: return no(401)
    if p.startswith('/__grant/'): GRANT[u].add(p.split('/')[-1]); LAGN[(u, p.split('/')[-1])] = LAG[0]; return ok({})   # lo que hace el Picker al elegir un archivo
    if m == 'GET' and p == '/drive/v3/about': return ok({'user': {'emailAddress': MAIL[u]}})
    if m == 'GET' and p == '/drive/v3/files':
        qs = q.get('q', [''])[0]
        if 'appDataFolder' in q.get('spaces', []):
            mine = [i for i in F if F[i]['app'] and F[i]['owner'] == u]
            ts = re.findall(r"name (=|contains) '([^']*)'", qs)
            return ok({'files': [meta(i, u) for i in mine if not ts or any(F[i]['name'] == v if o == '=' else v in F[i]['name'] for o, v in ts)]})
        if "'me' in owners" in qs:   # los archivos de proyectos compartidos de esta cuenta (lista de «sin usar»)
            return ok({'files': [{**meta(i, u), 'permissions': [{'emailAddress': MAIL[F[i]['owner']], 'role': 'owner', 'type': 'user'}] + [{'emailAddress': MAIL[x], 'role': r, 'type': 'user'} for x, r in F[i]['perms'].items()]}
                                 for i in F if not F[i]['app'] and not F[i].get('folder') and F[i]['owner'] == u]})
        nm = re.search(r"name='((?:[^'\\]|\\.)*)'", qs); par = re.search(r"'([^']+)' in parents", qs); nm = nm and re.sub(r"\\(.)", r'\1', nm.group(1))
        return ok({'files': [{'id': i, 'name': F[i]['name']} for i in F if F[i].get('folder') and F[i]['owner'] == u and F[i]['name'] == nm and (not par or par.group(1) in F[i]['parents'])]})   # «GPapers» y sus subcarpetas
    if m == 'POST' and p == '/drive/v3/files':
        md = json.loads(req.post_data or '{}'); i = 'd%d' % next(SEQ); F[i] = {'name': md['name'], 'content': '', 'parents': md.get('parents') or ['root'], 'owner': u, 'app': False, 'perms': {}, 'folder': True, 'mt': now()}; GRANT[u].add(i); return ok({'id': i})
    mp = re.match(r'^/drive/v3/files/([^/]+)/permissions(?:/([^/]+))?$', p)
    if mp:
        i, pid = mp.groups()
        if not sees(i, u): return no(404)
        f = F[i]
        if m == 'GET': return ok({'permissions': [{'id': 'p-' + f['owner'], 'type': 'user', 'role': 'owner', 'emailAddress': MAIL[f['owner']], 'displayName': f['owner'].title()}] + [{'id': 'p-' + x, 'type': 'user', 'role': r, 'emailAddress': MAIL[x], 'displayName': x.title()} for x, r in f['perms'].items()]})
        if f['owner'] != u and f['perms'].get(u) != 'writer': return no(403)
        if m == 'POST':
            b = json.loads(req.post_data); x = BYMAIL.get(b['emailAddress'])
            if not x: return no(400)
            f['perms'][x] = b['role']; CALLS.append(('compartir', u, x, b['role'], q.get('sendNotificationEmail', [''])[0], q.get('emailMessage', [''])[0])); return ok({'id': 'p-' + x})
        if m == 'DELETE': f['perms'].pop(pid[2:], None); return route.fulfill(status=204, headers=CORS)
    mf = re.match(r'^/(upload/)?drive/v3/files/([^/]+)$', p)
    if mf and not sees(mf.group(2), u) and not F.get(mf.group(2), {}).get('folder'): return no(404)
    if m == 'GET' and mf and not mf.group(1):
        i = mf.group(2)
        if 'alt' in q: return route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=gzip.compress(F[i]['content'].encode()) if F[i].get('gz') else F[i]['content'])
        return ok(meta(i, u) if not F[i].get('folder') else {'id': i, 'trashed': False})
    if m == 'DELETE' and mf:
        i = mf.group(2)
        if F[i]['owner'] != u: return no(403)
        F.pop(i); return route.fulfill(status=204, headers=CORS)
    if q.get('uploadType') == ['resumable']:
        i = mf.group(2) if mf else None
        if i and not F[i]['app'] and F[i]['owner'] != u and F[i]['perms'].get(u) != 'writer': return no(403)
        md = json.loads(req.post_data or '{}'); k = str(next(SEQ)); UPS[k] = {'id': i, 'name': md.get('name'), 'parents': md.get('parents'), 'u': u}
        return ok({}, {'location': 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=' + k})
    if m == 'PATCH' and mf and mf.group(1): i = mf.group(2); put(i, req.post_data_buffer); return ok(meta(i, u))
    if m == 'PATCH' and mf and 'addParents' in q:   # mover a otra carpeta
        f = F[mf.group(2)]; f['parents'] = [x for x in f['parents'] if x not in q.get('removeParents', [''])[0].split(',')] + q['addParents'][0].split(','); CALLS.append(('mover', u, f['name'])); return ok({'id': mf.group(2)})
    if m == 'POST' and p == '/upload/drive/v3/files':
        bnd = req.headers['content-type'].split('boundary=')[1]
        parts = [x.split('\r\n\r\n', 1)[1] for x in req.post_data.split('--' + bnd) if '\r\n\r\n' in x]
        md = json.loads(parts[0].strip()); i = 'f%d' % next(SEQ); F[i] = {'name': md['name'], 'parents': md['parents'], 'owner': u, 'app': md['parents'] == ['appDataFolder'], 'perms': {}}
        put(i, parts[1][:-2] if parts[1].endswith('\r\n') else parts[1]); return ok(meta(i, u))
    return no(404)
shared = lambda: [i for i in F if not F[i]['app'] and not F[i].get('folder')]
def path(i):   # las carpetas donde está el archivo, de fuera adentro
    out, x = [], (F[i].get('parents') or [None])[0]
    while x in F: out.append(F[x]['name']); x = (F[x].get('parents') or [None])[0]
    return '/'.join(reversed(out))
doc = lambda i: json.loads(F[i]['content'])
GOOGLE = """window.SY_SERVER = ''; window.SY_PICKER_KEY = 'clave-de-prueba';
window.google = {accounts: {oauth2: {initTokenClient: c => ({requestAccessToken: o => setTimeout(() => c.callback({access_token: window.__tokv, expires_in: 3600, scope: c.scope}), 5)}), revoke: (t, cb) => cb && cb()}},
  picker: {ViewId: {DOCS: 'docs'}, DocsViewMode: {LIST: 'list'}, Response: {ACTION: 'action', DOCUMENTS: 'docs'}, Action: {PICKED: 'picked'}, Document: {ID: 'id'},
    DocsView: class { constructor() { window.__pv = {}; } setMimeTypes(m) { __pv.mime = m; return this; } setMode() { return this; } setIncludeFolders() { return this; } setFileIds(f) { __pv.ids = f; return this; } setQuery(q) { __pv.q = q; return this; } },
    PickerBuilder: class { constructor() { this.o = {}; } setAuthUser(u) { window.__pkUser = u; return this; } setOAuthToken(t) { this.o.tok = t; return this; } setDeveloperKey(k) { this.o.key = k; return this; } setAppId(a) { this.o.app = a; return this; } setLocale() { return this; } addView() { return this; } setTitle() { return this; }
      setCallback(c) { this.o.cb = c; return this; } build() { const o = this.o; window.__pk = {key: o.key, app: o.app};
        return {setVisible: () => { const id = window.__pickId || __pv.ids; fetch('https://www.googleapis.com/__grant/' + id, {headers: {Authorization: 'Bearer ' + o.tok}}).then(() => o.cb({action: 'picked', docs: [{id}]})); }}; } }}};"""
def login(tok, who): return f"""if (!sessionStorage.getItem('nologin')) {{ window.__tokv = '{tok}';
if (!localStorage.getItem('gp-sync')) localStorage.setItem('gp-sync', JSON.stringify({{on: true, auto: true, cid: '{CID}', fileScope: true, who: '{who}', dev: '{tok}'}}));
localStorage.setItem('gp-sync-token', JSON.stringify({{t: '{tok}', exp: Date.now() + 3e6, c: '{CID}'}})); }}"""
PAPER = "(id, t) => NEWF({id, title: t, authors: [], year: 2024, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z'})"
SYNC = "(async () => { await syRun(false); for (let i = 0; i < 4 && (SY.tm || SY.again); i++) { clearTimeout(SY.tm); SY.tm = 0; SY.again = false; await syRun(false); } })()"
def edit(pg, pid, field, val): pg.evaluate(f"(() => {{ const p = db.papers.find(x => x.id === {json.dumps(pid)}); p[{json.dumps(field)}] = {json.dumps(val)}; p.modified = new Date().toISOString(); markDirty(); }})()")
titles = lambda pg: pg.evaluate("Object.fromEntries(db.papers.map(p => [p.id, p.title]))")

# ---- Permiso drive.item (antes prueba_permiso_item.py; en pruebas, solo con #prueba1): cuándo se pide a Google y qué pasa si falla,
# con la ventana de Google (sin servidor) y con el servidor de sesión (/entrar y la vuelta #gpsync…)
FILE, ITEM, APPD = 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/drive.item', 'https://www.googleapis.com/auth/drive.appdata'
# Google simulado: anota cada petición de permiso y contesta según window.__resp (por defecto, da todo lo pedido)
GOOGLE_IT = """window.__req = []; window.__resp = sc => ({access_token: 'tok' + __req.length, expires_in: 3599, scope: sc});
window.google = {accounts: {oauth2: {initTokenClient: o => ({requestAccessToken: a => { __req.push([o.scope, a && a.prompt, o.include_granted_scopes]); const r = __resp(o.scope); setTimeout(() => o.callback(r), 0); }})}}};"""
def it_start(srv, prueba, extra=None):
    st = {'on': True, 'auto': False, 'cid': CID, 'who': 'ana@example.com', 'dev': 'd1', **({'itemNo': False} if prueba else {})}; st.update(extra or {})
    return (f"window.SY_SERVER = {json.dumps(srv)};\n" + GOOGLE_IT +
            f"\nif (!sessionStorage.getItem('ini')) {{ sessionStorage.setItem('ini', '1'); localStorage.setItem('gp-sync', {json.dumps(json.dumps(st))}); "
            + ("localStorage.setItem('gp-prueba1', '1'); " if prueba else "localStorage.removeItem('gp-prueba1'); ") + "}")
def pruebas_permiso_item(b, errs, URL):
    ENTRAR = []
    def server(route, req):   # servidor de sesión simulado: anota /entrar (los permisos pedidos) y contesta lo justo
        u = urllib.parse.urlparse(req.url); H = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST'}
        if DOWN[0]: return route.abort('connectionrefused')   # servidor caído (p. ej. bloqueado por LaLiga)
        if req.method == 'OPTIONS': return route.fulfill(status=204, headers=H)
        if u.path == '/entrar': ENTRAR.append(urllib.parse.parse_qs(u.query)); return route.fulfill(status=200, body='<p>google</p>', content_type='text/html')
        if u.path == '/token': return route.fulfill(status=200, body=json.dumps({'access_token': 'T', 'expires_in': 3599, 'scope': SCOPE[0]}), content_type='application/json', headers=H)
        return route.fulfill(status=200, body='ok', headers=H)
    SCOPE = ['']; DOWN = [False]
    def device(srv_url, prueba, extra=None, hash=''):
        c = b.new_context(locale='es-ES', viewport={'width': 1200, 'height': 800}, service_workers='block'); c.add_init_script(it_start(srv_url, prueba, extra))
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

    # v0.40.87: con la llave guardada y el servidor sin contestar, no se pide reconectar ni se abre la ventana de Google: se espera
    c, p = device('https://sesion.gpaper.es', False, {'sid': 'S', 'fileScope': True}); SCOPE[0] = APPD
    DOWN[0] = True; p.evaluate("localStorage.removeItem('gp-sync-token'); window.__req.length = 0; SY.srvDown = 0"); p.evaluate("syRun(false)"); p.wait_for_timeout(800)
    eq('servidor caído: sin ventana de Google, esperando, y sin aviso de «Conectar»', p.evaluate("[__req.length, SY.st, $('#syncBtn').dataset.st, !!SY.consent, !$('#toast') || $('#toast').hidden || !$('#toast').textContent.includes('Conectar')]"), [0, 'srv', 'srv', False, True])
    p.mouse.click(600, 400); p.keyboard.press('a'); p.wait_for_timeout(500)
    eq('ni con un clic o una tecla se abre la ventana de Google', p.evaluate("[__req.length, SY.st]"), [0, 'srv'])
    eq('y se volverá a probar solo (hay un reintento puesto)', p.evaluate("!!SY.tm"), True)
    p.evaluate("syClick({stopPropagation() {}, currentTarget: $('#syncBtn')})"); p.wait_for_timeout(100)
    eq('el menú de 🔄 lo explica y ofrece volver a probar el servidor', p.evaluate("[$('#ctx').textContent.includes('LaLiga'), $('#ctx').textContent.includes('Sincronizar ahora» usa la ventana de Google'), [...document.querySelectorAll('#ctx button')].some(b => b.textContent.includes('Volver a probar el servidor'))]"), [True, True, True])
    p.evaluate("ctxClose(); syNow()"); p.wait_for_timeout(800)
    eq('«Sincronizar ahora» con el servidor caído usa la ventana de Google de antes, sin volver a probar el servidor', p.evaluate("[__req.length, SY.st !== 'srv', !!syTokGet(), !!SY.gisOk]"), [1, True, True, False])
    p.evaluate("localStorage.removeItem('gp-sync-token'); SY.srvDown = 0; window.__req.length = 0; syRun(false)"); p.wait_for_timeout(800)
    eq('y el autoguardado de después vuelve a esperar sin abrir nada', p.evaluate("[__req.length, SY.st]"), [0, 'srv'])
    p.evaluate("localStorage.removeItem('gp-sync-token'); SY.srvDown = 0; window.__req.length = 0; syNow()"); p.wait_for_timeout(1500)
    eq('«Sincronizar ahora» sin saber aún que el servidor está caído: lo prueba y, al no contestar, la ventana de Google', p.evaluate("[__req.length, !!syTokGet(), SY.st !== 'srv']"), [1, True, True])
    p.evaluate("window.__req.length = 0")
    DOWN[0] = False; p.evaluate("localStorage.removeItem('gp-sync-token'); sySrvRetry()"); p.wait_for_timeout(800)
    eq('cuando el servidor vuelve, se usa otra vez (y se deja la ventana de Google)', p.evaluate("[__req.length, !!syTokGet(), !!SY.gisOk, SY.st !== 'srv']"), [0, True, False, True])
    c.close()

with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8811', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def device(tok, who, hash=''):
        c = b.new_context(locale='es-ES', viewport={'width': 1200, 'height': 800}, service_workers='block'); c.add_init_script(GOOGLE); c.add_init_script(login(tok, who)); c.route('https://www.googleapis.com/**', drive)
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'Failed to load resource' not in m.text else None)
        p.on('dialog', lambda d: d.accept()); p.add_init_script("window.ASK_AUTO = 'accept'")
        p.goto('http://localhost:8811/index.html' + hash); p.wait_for_timeout(1500); p.evaluate(f"window.P = {PAPER}"); p.evaluate(SYNC); return c, p

    # ---- Ana crea «Tesis» y lo comparte
    cA, A = device('tokA', 'ana@example.com')
    A.click('#pjBtn')
    eq('sin #prueba1 no se ve compartir', A.evaluate("[...document.querySelectorAll('#ctx button')].some(b => /🤝|📥/.test(b.textContent))"), False)
    A.evaluate("ctxClose()"); A.goto('http://localhost:8811/index.html#prueba1'); A.reload(); A.wait_for_timeout(2500); A.evaluate(f"window.P = {PAPER}")
    eq('#prueba1 lo activa en este navegador y se quita de la dirección', A.evaluate("[localStorage.getItem('gp-prueba1'), location.hash, $('#toast').textContent.includes('Modo de prueba activado')]"), ['1', '', True])
    A.evaluate("pjNew()"); A.wait_for_timeout(400); A.evaluate("pjRename('Tesis')")
    A.evaluate("db.papers.push(P('t1', 'Uno'), P('t2', 'Dos')); markDirty(); render()"); A.evaluate(SYNC)
    pid = A.evaluate("PJ.cur")
    eq('antes de compartir: el proyecto está en la carpeta oculta de Ana', any(F[i]['name'] == f'gpapers-p-{pid}-snap.json' for i in F), True)
    A.click('#pjBtn')
    eq('menú: compartir y unirse', A.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent).filter(t => /🤝|📥/.test(t))"), ['🤝 Compartir este proyecto…', '📥 Unirse a un proyecto compartido…'])
    A.click('#ctx button:has-text("Compartir este proyecto")'); A.wait_for_timeout(1500)
    S = shared(); fid = S[0] if S else None
    eq('compartir: un archivo en «GPapers/Proyectos compartidos» del Drive normal de Ana', [(F[i]['name'], F[i]['owner'], path(i)) for i in S], [('Tesis (GPapers).json', 'ana', 'GPapers/Proyectos compartidos')])
    j = doc(fid)
    eq('el archivo: proyecto compartido con sus papers, su rev y sin lo personal', [j['kind'], j['pid'], j['name'], sorted(p['id'] for p in j['db']['papers']), bool(j['rev']), j['hist'], sorted(j['db']['settings'].keys()), 'readLog' in j['db']], ['shared', pid, 'Tesis', ['t1', 't2'], True, [], ['customStyles', 'customTypes'], False])
    eq('el proyecto apunta al archivo y deja la carpeta oculta', [A.evaluate("pjCur().sh"), A.evaluate("pjCur().shOwn"), any(F[i]['name'].startswith(f'gpapers-p-{pid}-') for i in F if F[i]['app'])], [fid, True, False])
    eq('se abre la ventana de compartir', A.evaluate("[$('#sh').open, $('#shLink').value.endsWith('#gpshare=' + pjCur().sh)]"), [True, True])
    A.fill('#shEmail', 'luis@example.com'); A.click('#sh button:has-text("Compartir")'); A.wait_for_timeout(800)
    c = [x for x in CALLS if x[0] == 'compartir']
    eq('invitar a Luis: editor, con correo de Google y el enlace dentro', [(x[2], x[3], x[4], '#gpshare=' + fid in x[5]) for x in c], [('luis', 'writer', 'true', True)])
    eq('la lista de personas', A.evaluate("[...document.querySelectorAll('#sh .shpl li')].map(l => [...l.children].map(c => c.textContent).join(' | '))"), ['Ana ana@example.com | Propietario', 'Luis luis@example.com | Editor | ✕'])
    A.evaluate("$('#sh').close()"); A.evaluate(SYNC)
    idx = next(json.loads(F[i]['content']) for i in F if F[i]['app'] and F[i]['owner'] == 'ana' and F[i]['name'] == 'gpapers-projects.json')
    eq('el índice de Ana lleva el archivo compartido (para sus otros dispositivos)', [e.get('sh') for e in idx['idx']['projects'] if e['id'] == pid], [fid])
    # ---- v40.74: un archivo compartido de antes, suelto en «GPapers», pasa a «Proyectos compartidos»; si lo moviste tú a otro sitio, no se toca
    gp = next(i for i in F if F[i].get('folder') and F[i]['name'] == 'GPapers' and F[i]['owner'] == 'ana'); sub = F[fid]['parents'][0]
    F[fid]['parents'] = [gp]; A.evaluate(f"idb('readwrite', st => st.delete('visPlaced:{fid}')).then(() => 0)"); edit(A, 't1', 'year', 2025); A.evaluate(SYNC); A.wait_for_timeout(600)
    eq('el de antes, suelto en «GPapers»: a «Proyectos compartidos» (la misma carpeta, sin crear otra)', [path(fid), F[fid]['parents'], sum(1 for i in F if F[i].get('folder') and F[i]['owner'] == 'ana')], ['GPapers/Proyectos compartidos', [sub], 2])
    nm = len([c for c in CALLS if c[0] == 'mover']); edit(A, 't1', 'year', 2024); A.evaluate(SYNC); A.wait_for_timeout(400)
    eq('ya colocado: no se vuelve a mirar', len([c for c in CALLS if c[0] == 'mover']), nm)
    F[fid]['parents'] = ['otra-carpeta']; A.evaluate(f"idb('readwrite', st => st.delete('visPlaced:{fid}')).then(() => 0)"); edit(A, 't1', 'year', 2025); A.evaluate(SYNC); A.wait_for_timeout(600)
    eq('si lo moviste tú a otra carpeta, se queda ahí', F[fid]['parents'], ['otra-carpeta'])
    F[fid]['parents'] = [sub]

    # ---- Luis abre el enlace de invitación y elige el archivo en el Picker
    cB, B = device('tokB', 'luis@example.com', '#gpshare=' + fid)
    eq('sin elegirlo en el Picker, la app de Luis no ve el archivo', B.evaluate(f"shRemote(syTokGet(), null, '{fid}').then(r => !!r.lost)"), True)
    eq('el enlace abre «Unirse» sin quitar nada más', B.evaluate("[$('#sh').open, location.hash, PJ.list.length]"), [True, '', 1])
    LAG[0] = 2; B.click('#sh button:has-text("Elegir en Google Drive")'); B.wait_for_timeout(4000); LAG[0] = 0; B.evaluate(SYNC)   # Google tarda: dos «no existe» justo después de elegirlo
    eq('el Picker: solo ese archivo, con la clave y el número del proyecto', B.evaluate("[__pv.ids, __pv.mime, __pk.key, __pk.app]"), [fid, 'application/json', 'clave-de-prueba', CID.split('-')[0]])
    eq('Luis se une: el proyecto, sus papers y el mismo id', B.evaluate("[pjCur().name, PJ.cur, pjCur().sh, pjCur().shRo, pjCur().shOwn]") + [titles(B)], ['Tesis', pid, fid, False, False, {'t1': 'Uno', 't2': 'Dos'}])
    eq('con varias cuentas abiertas: el selector usa la cuenta de la app', B.evaluate("window.__pkUser"), 'luis@example.com')
    eq('la invitación activa la función para Luis', B.evaluate("localStorage.getItem('gp-prueba1')"), '1')
    eq('el proyecto de Luis no va a su carpeta oculta', any(F[i]['name'].startswith(f'gpapers-p-{pid}-') for i in F if F[i]['app']), False)
    B.click('#pjBtn')
    eq('menú de Luis: compartido y «Salir»', B.evaluate("[[...document.querySelectorAll('#ctx .pji')].map(b => b.textContent.trim()).find(t => t.includes('Tesis')), [...document.querySelectorAll('#ctx button.danger')].map(b => b.textContent)]"), ['✓ Tesis 🤝 compartido · 2 papers', ['🚪 Salir de este proyecto compartido…']])
    B.evaluate("ctxClose()")

    # ---- Cambios de los dos
    edit(B, 't1', 'title', 'Uno (Luis)'); B.evaluate(SYNC)
    edit(A, 't2', 'title', 'Dos (Ana)'); A.evaluate(SYNC); B.evaluate(SYNC)
    eq('los cambios de cada uno llegan al otro', [titles(A), titles(B)], [{'t1': 'Uno (Luis)', 't2': 'Dos (Ana)'}] * 2)
    eq('cada escritura recuerda la anterior', doc(fid)['hist'][:1] != [] and len(doc(fid)['hist']) >= 2, True)

    # ---- Dos escrituras a la vez: Luis escribe sin haber visto lo último de Ana (pisa su versión)
    X = F[fid]['content']; jx = json.loads(X)
    edit(A, 't1', 'venue', 'Revista de Ana'); A.evaluate(SYNC)
    eq('Ana escribió', doc(fid)['db']['papers'][0]['venue'], 'Revista de Ana')
    jl = json.loads(X); next(p for p in jl['db']['papers'] if p['id'] == 't2')['year'] = 1999
    jl['db']['papers'].append({**jl['db']['papers'][0], 'id': 't3', 'title': 'Tres (Luis)'}); jl.update(rev='luispisa', hist=[jx['rev']] + jx['hist'])
    put(fid, json.dumps(jl))   # lo que habría escrito la app de Luis partiendo de X
    A.evaluate(SYNC)
    t1 = A.evaluate("db.papers.find(p => p.id === 't1').venue"); y2 = A.evaluate("db.papers.find(p => p.id === 't2').year")
    eq('Ana no pierde lo suyo y recibe lo de Luis', [t1, y2, A.evaluate("db.papers.some(p => p.id === 't3')")], ['Revista de Ana', 1999, True])
    d = doc(fid); eq('y lo vuelve a escribir, después de la versión de Luis', [next(p['venue'] for p in d['db']['papers'] if p['id'] == 't1'), d['hist'][0]], ['Revista de Ana', 'luispisa'])
    B.evaluate(SYNC)
    eq('Luis también lo tiene todo', [B.evaluate("db.papers.find(p => p.id === 't1').venue"), B.evaluate("db.papers.find(p => p.id === 't2').year"), B.evaluate("db.papers.length")], ['Revista de Ana', 1999, 3])
    # comprobación justo antes de escribir: si el archivo cambió desde que se leyó, no se escribe
    A.evaluate(f"shRemote(syTokGet(), '{pid}', '{fid}').then(r => window.__R = r)")
    v0 = F[fid]['ver']; jz = json.loads(F[fid]['content']); jz['rev'] = 'otra'; put(fid, json.dumps(jz))
    eq('si el archivo cambió desde que se leyó, no se escribe', [A.evaluate("shWrite(syTokGet(), __R, JSON.parse(syNormS(JSON.parse(syTokS(db)))), pjCur().name)"), F[fid]['ver']], [False, v0 + 1])
    A.evaluate(SYNC)

    # ---- Bea, solo lectura (se une desde el menú, sin enlace)
    A.evaluate("shDlg()"); A.wait_for_timeout(500); A.fill('#shEmail', 'bea@example.com'); A.select_option('#shRole', 'reader'); A.click('#sh button:has-text("Compartir")'); A.wait_for_timeout(600); A.evaluate("$('#sh').close()")
    cC, C = device('tokC', 'bea@example.com')
    C.evaluate(f"window.__pickId = '{fid}'"); C.evaluate("shJoinDlg('')"); C.click('#sh button:has-text("Elegir en Google Drive")'); C.wait_for_timeout(1500); C.evaluate(SYNC)
    n0 = C.evaluate("PJ.list.length"); C.evaluate("window.__said = []; { const o = askDlg; askDlg = (m, b) => (__said.push(m), o(m, b)); } 0")
    C.evaluate("shJoin('noexiste1')"); C.wait_for_timeout(10500)
    eq('si Google nunca da acceso: reintenta y dice con qué cuenta', [C.evaluate("__said.filter(m => m.startsWith('Google no ha dado a la app acceso a ese archivo') && m.includes('bea@example.com')).length"), C.evaluate("PJ.list.length")], [1, n0])
    eq('un error de Drive enseña el motivo que da Google', C.evaluate("syHttpErr(new Response(JSON.stringify({error: {code: 400, message: 'Invalid Value', errors: [{reason: 'invalid'}]}}), {status: 400})).then(e => [e.message, e.estado, syErr(e)])"),
       ['drive 400', 400, 'No se ha podido sincronizar. Vuelve a intentarlo en unos minutos. (Detalle: drive 400 · invalid: Invalid Value)'])
    eq('sin cuerpo legible, como antes', C.evaluate("syHttpErr(new Response('x', {status: 500})).then(e => syErr(e))"), 'No se ha podido sincronizar. Vuelve a intentarlo en unos minutos. (Detalle: drive 500)')
    eq('Bea se une en solo lectura', [C.evaluate("pjCur().name"), C.evaluate("pjCur().shRo"), C.evaluate("__pv.q"), C.evaluate("db.papers.length")], ['Tesis', True, 'GPapers', 3])
    v = F[fid]['ver']; edit(C, 't1', 'title', 'Cambio de Bea'); C.evaluate(SYNC)
    eq('solo lectura: no se sube nada y se queda lo del archivo', [F[fid]['ver'], C.evaluate("db.papers.find(p => p.id === 't1').title")], [v, 'Uno (Luis)'])

    # ---- Cambiar el nombre
    B.evaluate("pjRename('Tesis doctoral')"); B.evaluate(SYNC); A.evaluate(SYNC)
    eq('Luis cambia el nombre: el archivo y el proyecto de Ana también', [F[fid]['name'], doc(fid)['name'], A.evaluate("pjCur().name")], ['Tesis doctoral (GPapers).json', 'Tesis doctoral', 'Tesis doctoral'])

    # ---- Luis sale; Ana quita el acceso a Bea
    B.evaluate("pjDel()"); B.wait_for_timeout(800); B.evaluate(SYNC)
    eq('Luis sale: desaparece de su lista y el archivo sigue', [B.evaluate("PJ.list.some(p => p.id === '%s')" % pid), fid in F, A.evaluate("db.papers.length")], [False, True, 3])
    A.evaluate("shDlg()"); A.wait_for_timeout(500); A.evaluate("window.ASK_AUTO = 'accept'"); A.click('#sh .shpl li:has-text("Bea") button'); A.wait_for_timeout(600); A.evaluate("$('#sh').close()")
    eq('quitar el acceso a Bea', sorted(F[fid]['perms']), ['luis'])
    C.evaluate(SYNC)
    eq('Bea: el proyecto ya no está disponible, con aviso', [C.evaluate("pjCur().shLost"), C.evaluate("$('#toast').textContent.includes('ya no está disponible')")], [True, True])
    C.evaluate(f"shUnlink('{pid}')"); C.evaluate(SYNC)
    eq('Bea se queda con una copia personal, en su carpeta oculta', [C.evaluate("!!pjCur().sh"), C.evaluate("db.papers.length"), any(F[i]['name'] == f'gpapers-p-{pid}-snap.json' and F[i]['owner'] == 'bea' for i in F)], [False, 3, True])

    # ---- Ana borra el proyecto: se borra también el archivo
    A.evaluate("pjDel()"); A.wait_for_timeout(800)
    eq('Ana borra el proyecto compartido: también su archivo', [fid in F, A.evaluate("PJ.list.some(p => p.id === '%s')" % pid)], [False, False])
    # ---- El primer proyecto («main») no cambia de sitio: se comparte una copia como proyecto nuevo
    A.evaluate("pjOpen('main')"); A.wait_for_timeout(800); nMain = A.evaluate("db.papers.length"); antes = len(shared())
    A.evaluate("shShare()"); A.wait_for_timeout(1800); A.evaluate("$('#sh').open && $('#sh').close()"); A.evaluate(SYNC)
    eq('compartir el primero: una copia compartida, y el primero sigue siendo personal', [A.evaluate("PJ.cur !== 'main'"), A.evaluate("pjCur().name"), A.evaluate("!!pjCur().sh"), A.evaluate("db.papers.length"), A.evaluate("!!PJ.list.find(p => p.id === 'main').sh"), len(shared()) - antes],
       [True, 'Ejemplo (compartido)', True, nMain, False, 1])
    copia = A.evaluate("PJ.cur"); cfid = A.evaluate("pjCur().sh")
    idx = next(json.loads(F[i]['content']) for i in F if F[i]['app'] and F[i]['owner'] == 'ana' and F[i]['name'] == 'gpapers-projects.json')
    eq('la copia recuerda que es la de «Ejemplo» (también en el índice)', [A.evaluate("pjCur().shFrom"), [e.get('shFrom') for e in idx['idx']['projects'] if e['id'] == copia]], ['main', ['main']])
    A.evaluate("pjOpen('main')"); A.wait_for_timeout(800); antes = len(shared())
    A.evaluate("shShare()"); A.wait_for_timeout(1500)
    eq('compartir «Ejemplo» otra vez: abre su copia, no hace otra', [len(shared()) - antes, A.evaluate("PJ.cur") == copia, A.evaluate("$('#sh').open"), A.evaluate("$('#toast').textContent.includes('ya tiene su copia compartida')")], [0, True, True, True])
    A.evaluate("$('#sh').close()")
    A.evaluate(f"(() => {{ const p = PJ.list.find(x => x.id === '{copia}'); delete p.shFrom; }})()"); A.evaluate("pjOpen('main')"); A.wait_for_timeout(800); A.evaluate("shShare()"); A.wait_for_timeout(1500)
    eq('las copias de antes (sin la marca) se reconocen por el nombre', [len(shared()) - antes, A.evaluate("PJ.cur") == copia], [0, True])
    A.evaluate("$('#sh').open && $('#sh').close()")
    # ---- v40.74: «Archivos compartidos sin usar»: los tuyos que ya no son de ningún proyecto de tu lista
    for k, (nmf, per) in {'viejo1': ('Ejemplo (compartido) (GPapers).json', {'luis': 'writer'}), 'viejo2': ('Ejemplo (compartido) (GPapers).json', {})}.items():
        F[k] = {'name': nmf, 'content': '{}', 'parents': [F[cfid]['parents'][0]], 'owner': 'ana', 'app': False, 'perms': per, 'mt': now()}
    F['otrojson'] = {'name': 'notas.json', 'content': '{}', 'parents': ['root'], 'owner': 'ana', 'app': False, 'perms': {}, 'mt': now()}
    F['deluis'] = {'name': 'Otro (GPapers).json', 'content': '{}', 'parents': ['root'], 'owner': 'luis', 'app': False, 'perms': {'ana': 'writer'}, 'mt': now()}
    A.click('#pjBtn'); A.click('#ctx button:has-text("Archivos compartidos sin usar")'); A.wait_for_timeout(1000)
    eq('la lista: solo los tuyos sin proyecto, con quién están compartidos', A.evaluate("[...document.querySelectorAll('#sh .shpl li')].map(l => l.querySelector('span').textContent + ' | ' + l.querySelector('small').textContent.split(' · ')[0])"),
       ['Ejemplo (compartido) (GPapers).json | Compartido con luis@example.com', 'Ejemplo (compartido) (GPapers).json | Sin compartir con nadie'])
    A.click('#sh .shpl li:nth-child(2) button:has-text("Borrar")'); A.wait_for_timeout(1000)
    eq('borrar uno: desaparece de Drive y de la lista; lo demás sigue', ['viejo1' in F, 'viejo2' in F, cfid in F, 'deluis' in F, A.evaluate("document.querySelectorAll('#sh .shpl li').length")], [True, False, True, True, 1])
    A.click('#sh .shpl li button:has-text("Borrar")'); A.wait_for_timeout(1000)
    eq('sin ninguno: lo dice', A.evaluate("$('#sh .empty')?.textContent"), 'No hay archivos compartidos sin usar.')
    A.evaluate("$('#sh').close()"); F.pop('deluis'); F.pop('otrojson')
    # ---- Un enlace ajeno no puede colar nada en la ventana de «Unirse»
    C.close(); C = cC.new_page(); C.on('pageerror', lambda e: errs.append(str(e))); C.add_init_script("window.ASK_AUTO = 'accept'")
    C.goto('http://localhost:8811/index.html#gpshare=' + urllib.parse.quote("x');pjDel();('")); C.wait_for_timeout(2000)
    eq('enlace de invitación no válido: no se abre nada', C.evaluate("[$('#sh').open, location.hash, PJ.list.length]"), [False, '', 2])
    # ---- Cerrar sesión y borrar este dispositivo
    A.evaluate("pjOpen('main')"); A.wait_for_timeout(800); A.evaluate(SYNC)
    edit(A, A.evaluate("db.papers[0].id"), 'title', 'Último cambio antes de irse'); DOWN[0] = True
    A.evaluate("syLeaveWipe()"); A.wait_for_timeout(1500); DOWN[0] = False
    eq('borrar este dispositivo con Drive caído: no se borra nada', [A.evaluate("syOn()"), A.evaluate("db.papers.some(p => p.title === 'Último cambio antes de irse')"), A.evaluate("idb('readonly', st => st.getAllKeys()).then(k => k.some(x => String(x).startsWith('proj:')))")], [True, True, True])
    A.evaluate("sessionStorage.setItem('nologin', '1')")
    with A.expect_navigation(): A.evaluate("syLeaveWipe()")
    A.wait_for_timeout(1500)
    eq('antes de borrar, lo último se subió a Drive (copia o cambio suelto)', any('ltimo cambio antes de irse' in F[i]['content'] for i in F if F[i]['app'] and F[i]['owner'] == 'ana'), True)
    eq('después: sin sesión ni datos de GPapers en este navegador', [A.evaluate("syOn()"), A.evaluate("Object.keys(localStorage).filter(k => /^gp-(sync|prueba1|vis-folder|sh-pend)/.test(k))"), A.evaluate("db.papers.some(p => p.title === 'Último cambio antes de irse')"), A.evaluate("PJ.list.some(p => p.sh)")], [False, [], False, False])
    pruebas_permiso_item(b, errs, 'http://localhost:8811/index.html')
    eq('sin errores en la consola', errs, [])
    srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

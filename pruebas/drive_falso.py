import re
# Google Drive y acceso de Google simulados para las pruebas (prueba_sync.py y prueba_proyectos.py)
import json, time, urllib.parse
import hashlib, itertools
STORE = {'otra': {'name': 'supc1-sync.json', 'content': '{}', 'parents': ['appDataFolder'], 'mt': '2026-01-01T00:00:00.000Z'}}   # Drive simulado: id -> archivo (uno de otra web del mismo proyecto)
CALLS = []; UPS = {}; SEQ = itertools.count(1)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-upload-content-type', 'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE', 'access-control-expose-headers': 'Location'}
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime())
_b = lambda c: c if isinstance(c, (bytes, bytearray)) else (c or '').encode()
import gzip
def _gz(i, raw):   # v40: la copia completa llega comprimida (gzip); se guarda descomprimida (así las pruebas la leen igual) y se sirve comprimida
    if isinstance(raw, (bytes, bytearray)) and raw[:2] == b'\x1f\x8b': STORE[i]['gz'] = True; return gzip.decompress(raw).decode('utf-8')
    STORE[i].pop('gz', None); return raw.decode('utf-8') if isinstance(raw, (bytes, bytearray)) else raw
meta = lambda i: {'id': i, 'name': STORE[i]['name'], 'md5Checksum': hashlib.md5(_b(STORE[i]['content'])).hexdigest(), 'modifiedTime': STORE[i]['mt'], 'size': str(len(_b(STORE[i]['content'])))}
def drive(route, req):
    u = urllib.parse.urlparse(req.url); m = req.method; p = u.path; q = urllib.parse.parse_qs(u.query)
    ok = lambda j, h={}: route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json', **h}, body=json.dumps(j))
    if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if m == 'PUT' and 'upload_id' in q:   # segunda mitad de la subida reanudable (la dirección ya va autorizada)
        up = UPS.pop(q['upload_id'][0]); i = up['id'] or 'f%d' % next(SEQ)
        if not up['id']: STORE[i] = {'name': up['name'], 'parents': up['parents']}
        body = req.post_data_buffer; body = body.decode('latin-1') if up.get('type') == 'application/pdf' else _gz(i, body)   # los PDF, byte a byte (latin-1)
        STORE[i].update(content=body, mt=now()); CALLS.append(('PUT-reanudable', STORE[i]['name'])); return ok(meta(i))
    if req.headers.get('authorization') != 'Bearer tok': return route.fulfill(status=401, headers=CORS, body='{}')
    CALLS.append((m, p, q.get('uploadType', [''])[0], q.get('alt', [''])[0]))
    if m == 'GET' and p == '/drive/v3/files':
        qs = q['q'][0] if 'q' in q else ''
        if ' or ' in qs:   # varios nombres: «name = 'x'» exacto o «name contains 'y'»
            ts = re.findall(r"name (=|contains) '([^']*)'", qs)
            return ok({'files': [meta(i) for i in STORE if any(STORE[i]['name'] == v if o == '=' else v in STORE[i]['name'] for o, v in ts)]})
        if "mimeType='application/vnd.google-apps.folder'" in qs:   # una carpeta del Drive normal: por su nombre exacto (y dentro de cuál, si se dice)
            nm = re.sub(r"\\(.)", r'\1', re.search(r"name='((?:[^'\\]|\\.)*)'", qs).group(1)); par = re.search(r"'([^']+)' in parents", qs)
            return ok({'files': [meta(i) for i in STORE if STORE[i].get('mime') == 'application/vnd.google-apps.folder' and STORE[i]['name'] == nm and (not par or par.group(1) in STORE[i]['parents'])]})
        sub = qs.split("'")[1] if qs else ''
        return ok({'files': [meta(i) for i in STORE if sub in STORE[i]['name']]})
    if m == 'GET' and p == '/drive/v3/about': return ok({'user': {'emailAddress': 'yo@example.com'}})
    if m == 'GET' and p.startswith('/drive/v3/files/') and 'alt' not in q:   # metadatos (carpeta «GPapers» del Drive normal)
        i = p.split('/')[-1]; return ok({**meta(i), 'trashed': False, 'parents': STORE[i].get('parents') or []}) if i in STORE else route.fulfill(status=404, headers=CORS, body='{}')
    if m == 'PATCH' and p.startswith('/drive/v3/files/') and p.split('/')[-1] in STORE:   # cambiar el nombre o mover de carpeta
        i = p.split('/')[-1]; STORE[i].update({k: v for k, v in json.loads(req.post_data or '{}').items() if k == 'name'})
        STORE[i]['parents'] = [x for x in STORE[i].get('parents') or [] if x not in q.get('removeParents', [])] + q.get('addParents', []); return ok({'id': i})
    if m == 'POST' and p == '/drive/v3/files':   # crear una carpeta (Drive normal)
        md = json.loads(req.post_data or '{}'); i = 'f%d' % next(SEQ); STORE[i] = {'name': md['name'], 'content': '', 'parents': md.get('parents', ['root']), 'mt': now(), 'mime': md.get('mimeType')}; CALLS.append(('POST-carpeta', md['name'])); return ok({'id': i})
    if m == 'GET' and p.startswith('/drive/v3/files/'):
        f = STORE[p.split('/')[-1]]
        return route.fulfill(status=200, headers={**CORS, 'content-type': 'application/json'}, body=gzip.compress(_b(f['content'])) if f.get('gz') else f['content'])
    if q.get('uploadType') == ['resumable']:
        i = p.split('/')[-1] if m == 'PATCH' else None; md = json.loads(req.post_data or '{}'); k = str(next(SEQ))
        UPS[k] = {'id': i, 'name': md.get('name'), 'parents': md.get('parents'), 'type': req.headers.get('x-upload-content-type')}
        return ok({}, {'location': 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=' + k})
    if m == 'PATCH' and p.startswith('/upload/drive/v3/files/'): i = p.split('/')[-1]; STORE[i].update(content=_gz(i, req.post_data_buffer), mt=now()); return ok(meta(i))
    if m == 'POST' and p == '/upload/drive/v3/files':
        bnd = req.headers['content-type'].split('boundary=')[1]
        parts = [x.split('\r\n\r\n', 1)[1] for x in req.post_data.split('--' + bnd) if '\r\n\r\n' in x]
        md = json.loads(parts[0].strip()); i = 'f%d' % next(SEQ); STORE[i] = {'name': md['name'], 'content': parts[1][:-2] if parts[1].endswith('\r\n') else parts[1], 'parents': md['parents'], 'mt': now()}; return ok(meta(i))
    if m == 'DELETE' and p.startswith('/drive/v3/files/'): STORE.pop(p.split('/')[-1], None); return route.fulfill(status=204, headers=CORS)
    return route.fulfill(status=404, headers=CORS, body='{}')
GOOGLE = """window.SY_SERVER = '';   // estas pruebas simulan la ventana de Google (sin servidor de sesión; ese modo, en prueba_servidor_sesion.py)
// permiso del navegador para abrir ventanas, como en un móvil de verdad: lo da levantar el dedo (o pulsar con el ratón, o una tecla), no apoyarlo
['pointerdown', 'pointerup', 'keydown'].forEach(t => window.addEventListener(t, e => { if (t === 'pointerdown' && e.pointerType !== 'mouse') return; window.__act = true; setTimeout(() => window.__act = false, 1000); }, true));
window.google = {accounts: {oauth2: {initTokenClient: c => ({requestAccessToken: o => { window.__tok = (window.__tok || 0) + 1; window.__cid = c.client_id; window.__hint = c.hint;
  const blocked = window.__needGesture && !window.__act; window.__blocked = (window.__blocked || 0) + (blocked ? 1 : 0);
  setTimeout(() => window.__deny || blocked ? c.error_callback({type: 'popup_failed_to_open'}) : c.callback({access_token: 'tok', expires_in: 3600, scope: c.scope}), 5); }}), revoke: (t, cb) => cb && cb()}}};"""
names = lambda pre='gpapers-': sorted(f['name'] for f in STORE.values() if f['name'].startswith(pre))
deltas = lambda: [f for f in STORE.values() if f['name'].startswith('gpapers-d-')]
PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

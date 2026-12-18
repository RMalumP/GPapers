# Pruebas (v40.54): la portada de un paper cuyo PDF no está en este dispositivo.
# Antes, la portada (la primera página como imagen de la tarjeta) solo salía si el PDF se podía leer aquí sin preguntar (enlace con permiso
# o copia del navegador); un PDF que solo estaba en Google Drive (subido desde otro dispositivo) dejaba la tarjeta con 📄 hasta abrirlo.
# Ahora, al terminar la sincronización, se descargan de uno en uno los PDF de las tarjetas que se ven y se saca su portada, sin guardar el PDF.
# Se comprueba: que sale la portada, que empieza después de terminar la vuelta (y no la retrasa), que no se reintenta en bucle ni se descarga
# lo que no está en Drive o pasa del tope, y que no hay errores. Uso: python3 pruebas/prueba_portadas.py [carpeta] [carpeta de capturas]
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
shots = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
sys.path.insert(0, str(folder / 'pruebas'))
from drive_falso import *   # Drive simulado (STORE, CALLS, drive, GOOGLE)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PDF = (folder / 'pruebas' / 'prueba.pdf').read_bytes()
CID = '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com'
# registro de la red (con hora) y descargas de PDF que se pueden hacer lentas (__slow ms), para ver qué pasa mientras tanto
INIT = GOOGLE + """
window.__net = []; window.__st = []; const of = window.fetch.bind(window);
window.fetch = async (u, o = {}) => { const s = String(u);
  if (s.includes('googleapis.com')) { const p = new URL(s), media = p.searchParams.get('alt') === 'media', id = p.pathname.split('/').pop();
    const e = {t: performance.now(), k: media ? 'media:' + id : (o.method || 'GET') + ' ' + p.pathname}; __net.push(e);
    if (media && window.__slow && /^pdf/.test(id)) await new Promise(r => setTimeout(r, window.__slow));
    try { return await of(u, o); } finally { e.end = performance.now(); } }
  return of(u, o); };
new MutationObserver(() => { const b = document.querySelector('#syncBtn'); if (b && __st.at(-1)?.st !== b.dataset.st) __st.push({t: performance.now(), st: b.dataset.st}); })
  .observe(document, {subtree: true, attributes: true, attributeFilter: ['data-st']});"""
import socket
with socket.socket() as _s: _s.bind(('127.0.0.1', 0)); PORT = _s.getsockname()[1]   # un puerto libre (otras pruebas pueden estar usando los fijos)
def wait(p, js, timeout=12000):   # como wait_for_function (que la CSP de la app no deja usar con texto)
    end = time.time() + timeout / 1000
    while time.time() < end:
        if p.evaluate(js): return True
        time.sleep(.1)
    return False
def media(p, fid): return [e for e in p.evaluate("__net") if e['k'] == 'media:' + fid]
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        # ---- la biblioteca de «otro dispositivo», ya en Drive: p1 con su PDF en Drive, p2 con PDF solo en el otro dispositivo, p3 con un PDF roto en Drive
        c0 = b.new_context(locale='es-ES', service_workers='block'); g = c0.new_page(); g.goto(f'http://localhost:{PORT}/index.html'); g.wait_for_timeout(800)
        snap = g.evaluate("""(() => { const P = (id, pdf) => NEWF({id, title: 'Paper ' + id, authors: ['Autor, A.'], year: 2024, type: 'articulo', tagIds: [], notes: [], cites: {}, related: [], refTo: [], sectionIds: [], pdf: {name: pdf}, created: '2026-01-01T00:00:00.000Z'});
          return JSON.stringify({app: 'gpapers', v: 2, at: new Date().toISOString(), inc: [], db: syPlain(validate({version: 1, sections: [], tags: [], papers: [P('p1', 'uno.pdf'), P('p2', 'dos.pdf'), P('p3', 'roto.pdf')], trash: [], settings: defSettings()}))}); })()""")
        c0.close()
        t = now()
        STORE.update({'snap': {'name': 'gpapers-snap.json', 'content': snap, 'parents': ['appDataFolder'], 'mt': t},
                      'pdf1': {'name': 'gpapers-pdf-p1', 'content': PDF, 'parents': ['appDataFolder'], 'mt': t},
                      'pdf3': {'name': 'gpapers-pdf-p3', 'content': b'esto no es un PDF' * 50, 'parents': ['appDataFolder'], 'mt': t}})
        # ---- este dispositivo: sesión de Drive recordada y autoguardado (la vuelta empieza sola al abrir)
        c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 860}, service_workers='block')
        c.add_init_script(f"""if (!sessionStorage.getItem('__ini')) {{ sessionStorage.setItem('__ini', '1'); localStorage.setItem('gp-sync', JSON.stringify({{on: true, auto: true, cid: '{CID}'}}));
          localStorage.setItem('gp-sync-token', JSON.stringify({{t: 'tok', exp: Date.now() + 3e6, c: '{CID}'}})); }}""" + INIT)
        c.route('https://www.googleapis.com/**', drive)
        p = c.new_page(); errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        p.add_init_script("window.__slow = 1500")   # la descarga del PDF tarda 1,5 s
        p.goto(f'http://localhost:{PORT}/index.html')
        wait(p, "db.papers.some(x => x.id === 'p1') && __st.some(s => s.st === 'busy') && __st.at(-1).st !== 'busy'", 15000)
        sync_end = p.evaluate("__st.find((s, i) => i && __st[i - 1].st === 'busy').t")
        ms = p.evaluate("SY.ms")
        print(f'  vuelta de sincronización: {ms} ms')
        eq('la vuelta trae los tres papers del otro dispositivo, con 📄 de momento', p.evaluate("['p1', 'p2', 'p3'].map(id => !!document.querySelector(`#list .card[data-id=${id}] .pimg.pcov`))"), [True, True, True])
        # la portada sale sola, después de la vuelta
        wait(p, "!!document.querySelector('#list .card[data-id=p1] .pimg.pcov img')", 12000)
        if shots: shots.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(shots / ('despues.png' if p.evaluate("typeof covDrive === 'function'") else 'antes.png')))
        eq('p1 (PDF solo en Drive): sale su portada sin abrirlo', p.evaluate("(i => !!i && i.src.startsWith('data:image/jpeg'))(document.querySelector('#list .card[data-id=p1] .pimg.pcov img'))"), True)
        m1 = media(p, 'pdf1')
        eq('el PDF se descarga una sola vez', len(m1), 1)
        if m1: print(f"  fin de la vuelta: {sync_end:.0f} ms · empieza la descarga de la portada: {m1[0]['t']:.0f} ms · descarga terminada: {m1[0].get('end', 0):.0f} ms (desde que se abre la página)"); eq('y no empieza hasta que la vuelta ha terminado', m1[0]['t'] > sync_end, True)
        eq('la portada queda guardada en este navegador (con el nombre del PDF)', p.evaluate("idb('readonly', st => st.get('pdft:p1')).then(t => [t?.n, (t?.d || '').slice(0, 15)])"), ['uno.pdf', 'data:image/jpeg'])
        eq('el PDF no se guarda entero (solo la portada)', p.evaluate("pdfKept('p1', 'uno.pdf').then(f => !!f)"), False)
        eq('p2 (sin copia en Drive): sigue con 📄 y no se pide nada a Drive', [p.evaluate("!document.querySelector('#list .card[data-id=p2] .pimg img')"), [e['k'] for e in p.evaluate("__net") if 'p2' in e['k']]], [True, []])
        p.wait_for_timeout(2500)
        eq('p3 (PDF roto en Drive): se intenta una vez y se queda con 📄', [len(media(p, 'pdf3')), p.evaluate("!document.querySelector('#list .card[data-id=p3] .pimg img')")], [1, True])
        if not p.evaluate("typeof covDrive === 'function'"): raise SystemExit(print(f'SIN EL ARREGLO: {n - fail}/{n} correctas; errores: {errs}') or 1)
        # ---- otra vuelta mientras se descarga una portada: no espera a la portada
        p.evaluate("""(async () => { await idb('readwrite', st => st.delete('pdft:p1')); COV.delete('p1|uno.pdf'); for (const k of [...COVD.tried]) if (k.startsWith('p1|')) COVD.tried.delete(k); render(); })()""")
        p.evaluate("window.__slow = 4000; __net.length = 0; syRun(false); 0")
        wait(p, "__net.some(e => e.k === 'media:pdf1')", 12000)
        r = p.evaluate("(async () => { const t = performance.now(); await syRun(false); return performance.now() - t; })()")
        eq('una vuelta durante la descarga de una portada no la espera (< 3 s con la descarga en 4 s)', r < 3000, True)
        eq('…y la descarga seguía en marcha al terminar la vuelta', p.evaluate("__net.filter(e => e.k === 'media:pdf1').every(e => !e.end)"), True)
        wait(p, "!!document.querySelector('#list .card[data-id=p1] .pimg.pcov img')", 12000)
        # ---- sin bucles: más vueltas no repiten lo que no se pudo (p2 sin copia, p3 roto) ni lo ya hecho (p1)
        p.evaluate("window.__slow = 0; __net.length = 0")
        for _ in range(3): p.evaluate("syRun(false)"); p.wait_for_timeout(1500)
        eq('tres vueltas más: ninguna descarga de PDF', [e['k'] for e in p.evaluate("__net") if e['k'].startswith('media:pdf')], [])
        # ---- tope de tamaño: un PDF más grande que SY_CFG.covMax no se descarga
        # (llega de otro dispositivo un paper nuevo, p4, con su PDF en Drive)
        S = json.loads(STORE['snap']['content']); q4 = json.loads(json.dumps(S['db']['papers'][0])); q4.update(id='p4', title='Paper p4', pdf={'name': 'cuatro.pdf'}); S['db']['papers'].append(q4)
        STORE['snap'].update(content=json.dumps(S), mt=now()); STORE['pdf4'] = {'name': 'gpapers-pdf-p4', 'content': PDF, 'parents': ['appDataFolder'], 'mt': now()}
        p.evaluate("SY_CFG.covMax = 1000; syRun(false); 0")
        p.wait_for_timeout(4000)
        eq('el paper nuevo llega con 📄', p.evaluate("!!document.querySelector('#list .card[data-id=p4] .pimg[data-cov]')"), True)
        eq('más grande que el tope: no se descarga', len(media(p, 'pdf4')), 0)
        p.evaluate("SY_CFG.covMax = 20 * 1048576; syRun(false); 0")
        wait(p, "!!document.querySelector('#list .card[data-id=p4] .pimg.pcov img')", 12000)
        eq('con el tope normal, en la vuelta siguiente sí sale', len(media(p, 'pdf4')), 1)
        eq('sin errores en la consola', errs, [])
        c.close()
        # ---- móvil con 25 papers con su PDF en Drive: solo se descargan los que se ven (o están a punto); al bajar, los demás
        for k in [k for k in STORE if k != 'otra']: del STORE[k]
        g = b.new_context(locale='es-ES', service_workers='block').new_page(); g.goto(f'http://localhost:{PORT}/index.html'); g.wait_for_timeout(800)
        STORE['snap'] = {'name': 'gpapers-snap.json', 'parents': ['appDataFolder'], 'mt': now(), 'content': g.evaluate("""(() => { const P = i => NEWF({id: 'm' + i, title: 'Paper ' + String(i).padStart(2, '0'), authors: ['Autor, A.'], year: 2024, type: 'articulo', tagIds: [], notes: [], cites: {}, related: [], refTo: [], sectionIds: [], pdf: {name: 'm' + i + '.pdf'}, created: '2026-01-01T00:00:00.000Z'});
          return JSON.stringify({app: 'gpapers', v: 2, at: new Date().toISOString(), inc: [], db: syPlain(validate({version: 1, sections: [], tags: [], papers: Array.from({length: 25}, (_, i) => P(i + 1)), trash: [], settings: defSettings()}))}); })()""")}
        g.context.close()
        for i in range(1, 26): STORE[f'pdfm{i}'] = {'name': f'gpapers-pdf-m{i}', 'content': PDF, 'parents': ['appDataFolder'], 'mt': now()}
        m = b.new_context(locale='es-ES', viewport={'width': 360, 'height': 640}, is_mobile=True, has_touch=True, service_workers='block')
        m.add_init_script(f"""if (!sessionStorage.getItem('__ini')) {{ sessionStorage.setItem('__ini', '1'); localStorage.setItem('gp-sync', JSON.stringify({{on: true, auto: true, cid: '{CID}'}}));
          localStorage.setItem('gp-sync-token', JSON.stringify({{t: 'tok', exp: Date.now() + 3e6, c: '{CID}'}})); }}""" + INIT)
        m.route('https://www.googleapis.com/**', drive)
        q = m.new_page(); errs = []
        q.on('pageerror', lambda e: errs.append(str(e))); q.on('console', lambda x: x.type == 'error' and errs.append(x.text))
        q.goto(f'http://localhost:{PORT}/index.html')
        wait(q, "db.papers.length === 25 && __st.some(s => s.st === 'busy') && __st.at(-1).st !== 'busy'", 15000)
        q.wait_for_timeout(6000)
        dl = lambda: len([e for e in q.evaluate("__net") if e['k'].startswith('media:pdfm')])
        shown = q.evaluate("document.querySelectorAll('#list .card .pimg.pcov img').length")
        print(f'  móvil: {dl()} de 25 PDF descargados sin bajar; {shown} portadas puestas')
        eq('móvil: solo se descargan los de las tarjetas que se ven (ni todos ni ninguno)', [0 < dl() < 25, shown == dl()], [True, True])
        if shots: q.screenshot(path=str(shots / 'despues-movil.png'))
        eq('móvil: la primera tarjeta ya tiene su portada', q.evaluate("!!document.querySelector('#list .card .pimg.pcov img')"), True)
        # (lo que se pasa de largo sin llegar a verse no se descarga: sale al volver a verlo; por eso se baja despacio y luego se sube)
        for dy in [500] * 10 + [-500] * 10:
            q.mouse.wheel(0, dy); q.wait_for_timeout(900)
            if q.evaluate("document.querySelectorAll('#list .card .pimg.pcov img').length === 25"): break
        eq('móvil: al bajar salen las demás, una descarga por PDF', [q.evaluate("document.querySelectorAll('#list .card .pimg.pcov img').length"), dl()], [25, 25])
        eq('móvil: sin errores en la consola', errs, [])
        m.close()
    finally:
        srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas correctas' if fail else f'{n}/{n} pruebas OK'); sys.exit(1 if fail else 0)

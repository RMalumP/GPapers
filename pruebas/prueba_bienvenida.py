# Bienvenida de la primera carga (js/bienvenida.js): sale solo la primera vez, los pasos, Drive con error y con éxito, los ajustes de verdad,
# que no vuelve a salir, que no sale si ya hay datos, el inglés y el móvil. Con una carpeta como segundo argumento guarda allí las capturas.
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
shots = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
if shots: shots.mkdir(parents=True, exist_ok=True)
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8823; URL = f'http://localhost:{PORT}/index.html'
# El selector de archivos de Chrome no se puede pulsar en una prueba: uno falso que «guarda» sin preguntar
FAKE_FS = """window.GP_BV_TEST = 1; window.SY_SERVER = '';
window.showSaveFilePicker = async o => ({name: o?.suggestedName || 'x.json', kind: 'file', createWritable: async () => ({write: async () => {}, close: async () => {}}), queryPermission: async () => 'granted', requestPermission: async () => 'granted'});"""
STEP = "(($('#bv') && $('#bv').open) ? [$('#bv h2').textContent, [...$('#bv').querySelectorAll('.bvdots i')].findIndex(i => i.classList.contains('on'))] : [null])"
def shot(p, name):
    if shots: p.screenshot(path=str(shots / name))
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def ctx(locale='es-ES', test=True, **o):
        o.setdefault('viewport', {'width': 1280, 'height': 800})
        c = b.new_context(locale=locale, service_workers='block', **o); errs = []
        c.route('**/accounts.google.com/**', lambda r: r.abort()); c.route('**/*.googleapis.com/**', lambda r: r.abort())   # sin Google: la conexión falla
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
        if test: p.add_init_script(FAKE_FS)
        return c, p, errs
    def go(p, ms=1800): p.goto(URL); p.wait_for_timeout(ms)
    try:
        # ---- 1. Primera carga en el ordenador: el asistente entero
        c, p, errs = ctx(device_scale_factor=1.5); go(p)
        eq('primera carga: sale la bienvenida', p.evaluate(STEP), ['Te damos la bienvenida a GPaper', 0])
        eq('ventana accesible: role=dialog, aria-modal y con título', p.evaluate("[$('#bv').getAttribute('role'), $('#bv').getAttribute('aria-modal'), $('#'+$('#bv').getAttribute('aria-labelledby')).textContent, $('#bv').matches(':modal')]"), ['dialog', 'true', 'Te damos la bienvenida a GPaper', True])
        eq('debajo, un proyecto vacío («Empieza tu biblioteca») y aparte «Mi proyecto Prueba» con el ejemplo', p.evaluate("[db.papers.length, pjCur().name, !!$('#list').textContent.match(/Empieza tu biblioteca/), PJ.list.map(x => [x.name, x.n || 0])]"), [0, 'Mi biblioteca', True, [['Mi biblioteca', 0], ['Mi proyecto Prueba', 2]]])
        eq('fondo semitransparente sin desenfoque', p.evaluate("(s => [s.backgroundColor, s.backdropFilter])(getComputedStyle($('#bv'), '::backdrop'))"), ['rgba(22, 26, 34, 0.22)', 'none'])
        eq('selector de idioma discreto: ES marcado', p.evaluate("[...$('#bv .bvlang').querySelectorAll('button')].map(x => [x.textContent, x.getAttribute('aria-pressed')])"), [['ES', 'true'], ['EN', 'false']])
        shot(p, '01-bienvenida.png')
        p.keyboard.press('Enter'); p.wait_for_timeout(200)   # Enter = «Empezar»
        eq('Enter avanza a «Guardar»', p.evaluate(STEP), ['Guardar', 1])
        eq('Guardar: Archivo · Ambos · Drive; Ambos en medio y elegido; dos «Recomendado»', p.evaluate("[...document.querySelectorAll('#bv .bvc')].map(x => [x.querySelector('b').textContent, x.getAttribute('aria-checked'), x.querySelector('.bvtag')?.textContent || ''])"),
           [['Archivo en este equipo', 'false', ''], ['Ambos', 'true', 'Recomendado'], ['Google Drive', 'false', 'Recomendado']])
        eq('el foco está en la opción elegida', p.evaluate("document.activeElement.dataset.v"), 'both')
        shot(p, '02-donde-guardar.png')
        p.keyboard.press('ArrowLeft'); p.wait_for_timeout(150)
        eq('← cambia de opción', p.evaluate("[BV.store, document.activeElement.dataset.v]"), ['file', 'file'])
        p.keyboard.press('ArrowRight'); p.wait_for_timeout(150)
        p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Tab')
        eq('Tab no sale de la ventana', p.evaluate("!!document.activeElement.closest('#bv')"), True)
        p.click('#bv .bvbtn'); p.wait_for_timeout(200)
        eq('Ambos → «Conecta tu Google Drive»', p.evaluate(STEP), ['Conecta tu Google Drive', 2])
        shot(p, '03-conectar-drive.png')
        p.click('#bv .bvbtn'); p.wait_for_timeout(2500)   # la conexión de siempre (syConnect): sin Google, falla
        eq('Drive falla → pantalla de error, sin tocar nada', p.evaluate(STEP + ".concat([$('#bv').classList.contains('warn'), !!$('#sy').open, syOn()])"), ['No pudimos conectar con Drive', 2, True, False, False])
        eq('error: «Reintentar» elegido y botón naranja', p.evaluate("[$('#bv .bvc.sel b').textContent, $('#bv .bvbtn').textContent, getComputedStyle($('#bv .bvbtn')).backgroundColor]"), ['Reintentar', 'Reintentar conexión', 'rgb(224, 138, 30)'])
        shot(p, '07-error-drive.png')
        p.click('#bv .bvf .bvlk'); p.wait_for_timeout(100)
        eq('«Ver detalles» muestra el motivo', p.evaluate("$('#bv .bvdet')?.textContent.length > 10"), True)
        p.click('#bv .bvc[data-v=local]'); p.click('#bv .bvbtn'); p.wait_for_timeout(300)
        eq('«Seguir solo con archivo local» → «Tu primer proyecto»', p.evaluate(STEP + ".concat([BV.store])"), ['Tu primer proyecto', 3, 'file'])
        eq('proyecto: «Proyecto nuevo» a la izquierda y elegido; «Mi proyecto Prueba» con 2 papers', p.evaluate("[...document.querySelectorAll('#bv .bvc')].map(x => [x.querySelector('b').textContent, x.getAttribute('aria-checked'), x.querySelector('.bvd').textContent.slice(0, 19)])"),
           [['Proyecto nuevo', 'true', 'Biblioteca vacía li'], ['Mi proyecto Prueba', 'false', '2 papers de ejemplo']])
        eq('la lista de proyectos de muestra', p.evaluate("[...document.querySelectorAll('#bv .bvmini li')].map(x => x.textContent)"), ['✓ Mi bibliotecaproyecto nuevo · 0 papers', 'Mi proyecto Prueba2 papers de ejemplo', '＋ Nuevo proyecto…'])
        shot(p, '04-como-empezar.png')
        p.click('#bv .bvbtn'); p.wait_for_timeout(400)
        eq('«Crear y entrar» → «Configuración rápida», en el proyecto nuevo', p.evaluate(STEP + ".concat([pjCur().name])"), ['Configuración rápida', 4, 'Mi biblioteca'])
        eq('ajustes: lo que hay ahora', p.evaluate("[...document.querySelectorAll('#bv .bvch.on, #bv .bvsw')].map(x => x.tagName === 'SELECT' ? x.value : x.textContent)"), ['Automático', 'Auto', 'apa', 'Tarjetas', 'Activado'])
        shot(p, '05-config-rapida.png')
        p.click('#bv [data-k="cfg.view"][data-v=table]'); p.select_option('#bvSty', 'vancouver'); p.click('#bv .bvbtn'); p.wait_for_timeout(600)
        eq('«Terminar» aplica los ajustes de verdad (vista, estilo, autoguardado en el archivo)', p.evaluate("[db.settings.view, db.settings.mainStyle, auto, !!handle, path, $('#auto').checked]"), ['table', 'vancouver', True, True, 'Mi biblioteca.json', True])
        eq('«¡Todo listo!» con el resumen', p.evaluate(STEP + ".concat([[...document.querySelectorAll('#bv .bvres > div')].map(x => x.textContent)])"),
           ['¡Todo listo!', -1, ['Guardado enEste equipo', 'ArchivoMi biblioteca.json', 'ProyectoMi biblioteca (nuevo)', 'AutoguardadoActivado', 'Idioma · temaEspañol · Auto']])
        shot(p, '06-listo.png')
        p.click('#bv .bvbtn'); p.wait_for_timeout(400)
        eq('«Añadir mi primer paper» cierra y abre la ficha nueva', p.evaluate("[!!$('#bv'), $('#dlg').open, !!localStorage.getItem('gp-onboarded'), localStorage.getItem('gp-onboard')]"), [False, True, True, None])
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        go(p)
        eq('segundo arranque: no sale', p.evaluate("[!!$('#bv'), PJ.list.map(x => x.name).sort()]"), [False, ['Mi biblioteca', 'Mi proyecto Prueba']])
        p.evaluate("pjNew()"); p.wait_for_timeout(400)
        eq('«Mi proyecto Prueba» sigue aunque se creen otros', p.evaluate("PJ.list.map(x => x.name).sort()"), ['Mi biblioteca', 'Mi proyecto Prueba', 'Proyecto nuevo'])
        eq('sin errores (ordenador)', errs, []); c.close()
        # ---- 2. Esc = «Decidir más tarde»: queda «Empieza tu biblioteca»
        c, p, errs = ctx(); go(p)
        p.click('#bv .bvf .bvlk'); p.wait_for_timeout(200)
        eq('«Ya tengo un archivo o una copia»: abrir un JSON, importar o traer la copia de Drive', p.evaluate("[$('#bv h2').textContent, [...document.querySelectorAll('#bv .bvc b')].map(x => x.textContent)]"), ['Abrir lo que ya tienes', ['Un archivo de GPaper', 'Referencias de otro gestor', 'Mi copia de Google Drive']])
        p.click('#bv .bvgh'); p.wait_for_timeout(150)
        eq('«Atrás» vuelve a la bienvenida', p.evaluate(STEP), ['Te damos la bienvenida a GPaper', 0])
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        eq('Esc cierra y lo marca como visto', p.evaluate("[!!$('#bv'), !!localStorage.getItem('gp-onboarded'), !!$('#list').textContent.match(/Empieza tu biblioteca/)]"), [False, True, True])
        go(p); eq('y no vuelve a salir', p.evaluate("!!$('#bv')"), False)
        eq('sin errores (Esc)', errs, []); c.close()
        # ---- 3. Con datos guardados no sale (aunque no se haya marcado): primero un arranque normal, luego con la bienvenida activada
        c, p, errs = ctx(test=False); go(p)
        eq('las pruebas automáticas arrancan como siempre (con el ejemplo)', p.evaluate("[!!$('#bv'), db.papers.length > 0, path]"), [False, True, 'ejemplo_papers.json'])
        p.add_init_script(FAKE_FS); go(p)
        eq('con datos en este navegador: no sale', p.evaluate("!!$('#bv')"), False); c.close()
        c, p, errs = ctx(); p.add_init_script("localStorage.setItem('gp-sync', JSON.stringify({on: true, auto: true}))"); go(p)
        eq('con sesión de Google Drive: no sale', p.evaluate("!!$('#bv')"), False); c.close()
        # ---- 4. Drive conectado (la conexión simulada) y «Mi proyecto Prueba»; tema oscuro
        c, p, errs = ctx(color_scheme='dark'); go(p)
        p.evaluate("window.syConnect = async () => sySet({on: true, auto: true, cid: SY_CFG.clientId}); window.syRun = async () => null")
        p.click('#bv .bvbtn'); p.click('#bv .bvc[data-v=drive]'); p.click('#bv .bvbtn'); p.click('#bv .bvbtn'); p.wait_for_timeout(400)
        eq('Drive conectado → «Tu primer proyecto»', p.evaluate(STEP + ".concat([syOn()])"), ['Tu primer proyecto', 3, True])
        eq('tema oscuro: la ventana usa los colores de la app', p.evaluate("[getComputedStyle($('#bv')).backgroundColor, getComputedStyle($('#bv h2')).color]"), ['rgb(31, 36, 48)', 'rgb(230, 233, 240)'])
        if shots: p.screenshot(path=str(shots / 'oscuro-04-proyecto.png'))
        p.click('#bv .bvc[data-v=prueba]'); p.click('#bv .bvbtn'); p.wait_for_timeout(800)
        eq('«Abrir y entrar» abre «Mi proyecto Prueba» con el ejemplo', p.evaluate("[pjCur().name, db.papers.length]"), ['Mi proyecto Prueba', 2])
        p.click('#bv [data-k="cfg.theme"][data-v=light]'); p.click('#bv .bvbtn'); p.wait_for_timeout(400)
        eq('resumen con Drive y tema claro aplicado', p.evaluate("[localStorage.getItem('gp-theme'), syAuto(), [...document.querySelectorAll('#bv .bvres em')].map(x => x.textContent)]"),
           ['light', True, ['Google Drive', 'Mi proyecto Prueba (ejemplo)', 'Activado', 'Español · Claro']])
        eq('sin errores (Drive)', errs, []); c.close()
        # ---- 5. Inglés: cambiar el idioma en la bienvenida recarga y sigue en el mismo paso, todo traducido
        c, p, errs = ctx(device_scale_factor=1.5); go(p)
        p.click('#bv .bvlang button:text("EN")'); p.wait_for_timeout(2200)
        eq('EN: sigue la bienvenida, en inglés', p.evaluate(STEP + ".concat([UI_LANG, pjCur().name, PJ.list.map(x => x.name).sort()])"), ['Welcome to GPaper', 0, 'en', 'My library', ['My library', 'My test project']])
        shot(p, 'en-01-welcome.png')
        miss = set()
        def m(): miss.update(p.evaluate("i18nMissing().filter(s => /bv|GPaper|Drive|papers?|proyecto|Proyecto|Guardar|Archivo|Ambos|Paso|Idioma|Tema|Vista|Autoguardado|Activado|Omitir|Terminar|listo|Añadir|ayuda|Reintentar|conectar|equipo/.test(s))"))
        m(); p.click('#bv .bvbtn'); p.wait_for_timeout(200); m(); shot(p, 'en-02-save.png')
        p.click('#bv .bvbtn'); p.wait_for_timeout(200); m(); shot(p, 'en-03-drive.png')
        p.click('#bv .bvbtn'); p.wait_for_timeout(2500); m(); p.click('#bv .bvf .bvlk'); m(); shot(p, 'en-07-error.png')
        p.click('#bv .bvc[data-v=local]'); p.click('#bv .bvbtn'); p.wait_for_timeout(300); m(); shot(p, 'en-04-project.png')
        eq('EN: el proyecto de prueba, con el ejemplo en inglés', p.evaluate("[...document.querySelectorAll('#bv .bvc b')].map(x => x.textContent)"), ['New project', 'My test project'])
        p.click('#bv .bvbtn'); p.wait_for_timeout(400); m(); shot(p, 'en-05-quick-settings.png')
        p.click('#bv .bvsw'); p.click('#bv .bvbtn'); p.wait_for_timeout(400); m(); shot(p, 'en-06-ready.png')
        eq('EN: «All set!»', p.evaluate("[$('#bv h2').textContent, $('#bv .bvbtn').textContent, $('#bv .bvsub').textContent]"), ['All set!', 'Add my first paper', 'Save your changes with 💾 (Ctrl+S).'])
        eq('EN: ningún texto de la bienvenida sin traducir', sorted(miss), [])
        p.evaluate("bvBack(); BV.cfg.lang = 'es'"); p.wait_for_timeout(100); p.click('#bv .bvbtn'); p.wait_for_timeout(2500)
        eq('volver al español desde «Configuración rápida» recarga y acaba en «¡Todo listo!»', p.evaluate(STEP + ".concat([UI_LANG])"), ['¡Todo listo!', -1, 'es'])
        eq('sin errores (inglés)', errs, []); c.close()
        # ---- 6. Móvil: ventana flotante (se ve la app detrás), opciones una debajo de otra, sin desplazamiento horizontal, ✕ para cerrar
        c, p, errs = ctx(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2); go(p)
        eq('móvil: modo mv y sale la bienvenida', p.evaluate("[document.documentElement.classList.contains('mv'), " + STEP + "]"), [True, ['Te damos la bienvenida a GPaper', 0]])
        geo = "(r => [Math.round(r.left), Math.round(innerWidth - r.right), r.height < innerHeight, $('#bv').scrollWidth <= $('#bv').clientWidth])($('#bv').getBoundingClientRect())"
        eq('móvil: flotante con márgenes y sin desplazamiento horizontal', p.evaluate(geo), [10, 10, True, True])
        shot(p, 'movil-01-bienvenida.png')
        p.tap('#bv .bvbtn'); p.wait_for_timeout(200)
        eq('móvil: opciones una debajo de otra', p.evaluate("(L => L[1].getBoundingClientRect().top > L[0].getBoundingClientRect().bottom)([...document.querySelectorAll('#bv .bvc')])"), True)
        shot(p, 'movil-02-guardar.png')
        p.tap('#bv .bvc[data-v=file]'); p.tap('#bv .bvbtn'); p.wait_for_timeout(300); shot(p, 'movil-04-proyecto.png')
        p.tap('#bv .bvbtn'); p.wait_for_timeout(300)
        eq('móvil: ajustes sin desbordar', p.evaluate(STEP + ".concat([$('#bv').scrollWidth <= $('#bv').clientWidth])"), ['Configuración rápida', 4, True])
        shot(p, 'movil-05-ajustes.png')
        p.tap('#bv .bvx'); p.wait_for_timeout(200)
        eq('móvil: ✕ cierra y lo marca como visto', p.evaluate("[!!$('#bv'), !!localStorage.getItem('gp-onboarded')]"), [False, True])
        eq('sin errores (móvil)', errs, []); c.close()
    finally:
        srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

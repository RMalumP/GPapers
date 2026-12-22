# Idioma de la interfaz (js/i18n.js): por defecto el del sistema (español o inglés), el ajuste de Configuración y que el contenido del usuario no se traduce.
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8798', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def page(locale):
        c = b.new_context(locale=locale, viewport={'width': 1200, 'height': 800}, service_workers='block'); p = c.new_page()
        p.on('pageerror', lambda e: errs.append(str(e))); p.add_init_script("window.ASK_AUTO = 'accept'")
        p.goto('http://localhost:8798/index.html'); p.wait_for_timeout(1500); return c, p
    HEAD = "[document.documentElement.lang, UI_LANG, langPref(), $('main .pri').textContent.trim(), $('[data-onclick=\"save(false)\"]').title, $('#q').placeholder, document.title]"
    # ---- sistema en español: todo igual que siempre
    cE, E = page('es-ES')
    eq('sistema en español: la interfaz en español', E.evaluate(HEAD), ['es', 'es', 'auto', '+ Nuevo paper', 'Guardar (Ctrl+S)', 'Palabras, autor:, año:, #etiqueta', 'Ejemplo · Gestor de papers'])
    eq('en español no se carga el diccionario', E.evaluate("[!!document.querySelector('script[src*=\"i18n-en\"]'), I18N.D]"), [False, None])
    eq('el ejemplo, en español', E.evaluate("db.papers[0].title"), 'Ejemplo de título de paper')
    # ---- sistema en inglés: interfaz en inglés
    cI, I = page('en-US')
    eq('sistema en inglés: la interfaz en inglés', I.evaluate(HEAD), ['en', 'en', 'auto', '+ New paper', 'Save (Ctrl+S)', 'Words, author:, year:, #tag', 'Example · Paper manager'])
    eq('el ejemplo, en inglés (y las citas en inglés por defecto)', I.evaluate("[db.papers[0].title, pjCur().name, db.settings.export.lang]"), ['Example paper title', 'Example', 'en'])
    I.evaluate("openCfg('ge')"); I.wait_for_timeout(300)
    eq('Configuración en inglés, con el ajuste de idioma', I.evaluate("[$('#cfg h2').textContent, [...document.querySelectorAll('#cfg .ctabs .cft')].map(b => b.textContent), [...$('#cfgLang').options].map(o => [o.value, o.textContent, o.selected])]"),
       ['Settings', ['General', 'Appearance', 'Reading and PDF', 'Notes and citations', 'Shortcuts', 'Data and Drive'], [['auto', 'Automatic (system: English)', True], ['es', 'Español', False], ['en', 'English', False]]])
    I.fill('#cfgQ', 'language'); I.wait_for_timeout(200)
    eq('el buscador de ajustes busca en inglés', I.evaluate("!$('#cfgLang').closest('.ci').hidden"), True)
    I.keyboard.press('Escape')
    # textos con números, nombres y avisos
    I.evaluate("toast(`Se añadieron 3 papers.`)"); I.wait_for_timeout(100)
    eq('patrones con números', I.evaluate("[...document.querySelectorAll('#toast, .toast')].map(t => t.textContent).join(' ')").count('3 papers were added.') > 0, True)
    eq('tr() traduce textos sueltos (con «#», adornos y « · »)', I.evaluate("[tr('¿Borrar la vista «Mi tesis 2»?'), tr('Título ▲'), tr('✓ 🤏 Pellizcar con dos dedos'), tr('Automático · Español · fecha de consulta larga'), tr('algo que no está')]"),
       ['Delete the view «Mi tesis 2»?', 'Title ▲', '✓ 🤏 Pinch with two fingers', 'Automatic · Spanish · access date long', 'algo que no está'])
    I.evaluate("() => { window.ASK_AUTO = null; askDlg('¿Cerrar la sesión de Google Drive en este dispositivo?\\nTus datos se quedan aquí y en tu Drive; los demás dispositivos siguen sincronizando.', [{t: 'Aceptar', v: 1}]); }"); I.wait_for_timeout(200)
    eq('un aviso de varias líneas sale traducido y con su salto', I.evaluate("$('dialog.ask p').innerHTML"), 'Sign out of Google Drive on this device?<br>Your data stays here and in your Drive; the other devices keep syncing.')
    I.click('dialog.ask button'); I.evaluate("() => { window.ASK_AUTO = 'accept'; }")
    # el contenido del usuario no se traduce (aunque coincida con un texto de la app)
    I.evaluate("db.papers[0].title = 'Configuración'; db.papers[0].authors = ['Ayuda, Ana']; db.papers[0].notes[0].content = 'Guardar'; EXP.add(db.papers[0].id); render()"); I.wait_for_timeout(200)
    eq('títulos, autores y notas del usuario se quedan como están', I.evaluate("[$('#list .card h3 a.ctl').textContent, $('#list .card .au span').textContent.trim().split(' (')[0], [...document.querySelectorAll('#list .card .ntx')].map(e => e.textContent.trim()).includes('Guardar')]"), ['Configuración', 'Ayuda, Ana', True])
    I.evaluate("openPaper(db.papers[0].id)"); I.wait_for_timeout(300)
    eq('en la ficha, los campos conservan lo escrito', I.evaluate("$('#dlg input[data-k=title], #dlg #fTitle, #dlg input[maxlength]')?.value || [...document.querySelectorAll('#dlg input')].map(i => i.value).find(v => v === 'Configuración')"), 'Configuración')
    I.keyboard.press('Escape')
    # ---- el ajuste manda sobre el sistema y se recuerda (solo en este navegador)
    I.evaluate("langSet('es')"); I.wait_for_timeout(1800)
    eq('elegir Español recarga en español aunque el sistema esté en inglés', I.evaluate(HEAD)[:4], ['es', 'es', 'es', '+ Nuevo paper'])
    E.evaluate("langSet('en')"); E.wait_for_timeout(1800)
    eq('elegir English en un sistema en español', E.evaluate(HEAD)[:4], ['en', 'en', 'en', '+ New paper'])
    E.evaluate("langSet('auto')"); E.wait_for_timeout(1800)
    eq('Automático vuelve al idioma del sistema', E.evaluate(HEAD)[:3], ['es', 'es', 'auto'])
    # ---- móvil: los textos que pone el CSS
    cM = b.new_context(locale='en-US', service_workers='block', **pw.devices['Pixel 7']); M = cM.new_page(); M.on('pageerror', lambda e: errs.append(str(e)))
    M.goto('http://localhost:8798/index.html'); M.wait_for_timeout(1500)
    eq('móvil en inglés: la barra de abajo y Guardar', M.evaluate("[getComputedStyle($('#mvNav [data-mv=cfg] .mvl'), '::after').content, getComputedStyle($('#mvHdrRow [data-onclick=\"save(false)\"]'), '::after').content]"), ['"Settings"', '"Save"'])
    cM2 = b.new_context(locale='es-ES', service_workers='block', **pw.devices['Pixel 7']); M2 = cM2.new_page(); M2.goto('http://localhost:8798/index.html'); M2.wait_for_timeout(1500)
    eq('móvil en español: como siempre', M2.evaluate("[getComputedStyle($('#mvNav [data-mv=cfg] .mvl'), '::after').content, getComputedStyle($('#mvHdrRow [data-onclick=\"save(false)\"]'), '::after').content]"), ['"Configuración"', '"Guardar"'])
    eq('sin errores', errs, [])
    srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

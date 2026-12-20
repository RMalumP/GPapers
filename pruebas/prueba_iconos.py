# Iconos propios (js/iconos.js): los emojis de la interfaz pasan a dibujos propios, en los cinco estilos (ya sin «Emojis del sistema»);
# no se tocan los cuadros de texto, las <option> ni los textos del usuario marcados; en inglés se traduce igual. Uso: python3 pruebas/prueba_iconos.py [carpeta]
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
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', '8797', '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def page(locale='es-ES', test=True, style=None):
        c = b.new_context(locale=locale, viewport={'width': 1300, 'height': 800}, service_workers='block'); p = c.new_page()
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.add_init_script("window.ASK_AUTO = 'accept';" + ("window.GP_GI_TEST = 1;" if test else '') + (f"localStorage.setItem('gp-icons', '{style}');" if style else ''))
        p.goto('http://localhost:8797/index.html'); p.wait_for_timeout(1500); return c, p
    LEFT = "[...new Set((document.body.innerText.match(/\\p{Extended_Pictographic}/gu) || []))].filter(e => (GI_RE.lastIndex = 0, GI_RE.test(e)))"
    # ---- las pruebas automáticas, sin GP_GI_TEST, ven los emojis de siempre
    c0, P = page(test=False)
    eq('sin GP_GI_TEST: emojis del sistema', P.evaluate("[giStyle(), document.querySelectorAll('svg.gi').length, !!document.getElementById('giSprite')]"), ['sys', 0, False])
    c0.close()
    # ---- de serie: «Tipo emoji»
    c1, A = page()
    eq('de serie, «Tipo emoji»', A.evaluate("[giStyle(), $('#giSprite').dataset.st]"), ['emoji', 'emoji'])
    eq('cada icono tiene su dibujo en los cuatro estilos', A.evaluate("[...new Set(Object.values(GI_K))].filter(k => !GI_E[k] || !GI_L[k])"), [])
    eq('el sprite tiene un símbolo por icono', A.evaluate("document.querySelectorAll('#giSprite symbol').length === Object.keys(GI_L).length"), True)
    eq('la cabecera y la barra lateral, con dibujos', A.evaluate("['[data-onclick=\"save(false)\"]', '#syncBtn .syi', '#side .trb .ic', '#side .cfgb .ic'].map(s => $(s).querySelector('svg.gi use')?.getAttribute('href'))"),
       ['#gi-save', '#gi-sync', '#gi-trash', '#gi-gear'])
    eq('no quedan en la página emojis que tengan dibujo', A.evaluate(LEFT), [])
    eq('el svg recuerda su emoji', A.evaluate("$('[data-onclick=\"save(false)\"] svg.gi').dataset.e"), '💾')
    # lo que se pinta después también cambia (y los textos con varios emojis)
    A.evaluate("const d = document.createElement('div'); d.id = 'giT'; d.textContent = 'a 📁 b ⚠️ c 📌'; document.body.append(d)"); A.wait_for_timeout(50)
    eq('un texto nuevo: cada emoji, un dibujo, y el texto entre ellos intacto', A.evaluate("[[...$('#giT').querySelectorAll('svg.gi')].map(s => s.querySelector('use').getAttribute('href')), $('#giT').textContent]"),
       [['#gi-folder', '#gi-warn', '#gi-pin'], 'a  b  c '])
    # lo que no admite dibujos o es del usuario, no se toca
    A.evaluate("""document.body.insertAdjacentHTML('beforeend', '<div id="giN"><select><option>📚 Bibliografía</option></select><textarea>📁</textarea><span translate="no">📁</span><div contenteditable>📁</div><span class="nogi">📁</span></div>')"""); A.wait_for_timeout(50)
    eq('<option>, cuadros de texto, translate="no", notas y .nogi: sin tocar', A.evaluate("$('#giN').querySelectorAll('svg.gi').length"), 0)
    eq('el © de un texto se queda; el de Créditos (con FE0F), no', A.evaluate("const d = document.createElement('p'); d.textContent = '© 2026 · ©\\uFE0F'; document.body.append(d); new Promise(r => setTimeout(() => r([d.querySelectorAll('svg.gi').length, d.textContent]), 30))"), [1, '© 2026 · '])
    # tamaño: como el emoji (1.2em)
    eq('del tamaño del texto', A.evaluate("Math.round($('#side .trb .ic svg.gi').getBoundingClientRect().width / parseFloat(getComputedStyle($('#side .trb .ic')).fontSize) * 10) / 10"), 1.2)
    # cambiar de estilo: solo cambia el sprite
    for st in ['color', 'duo', 'line', 'soft', 'emoji']:
        A.evaluate(f"giSet('{st}')"); A.wait_for_timeout(30)
        eq(f'estilo {st}', A.evaluate("[localStorage.getItem('gp-icons'), $('#giSprite').dataset.st, document.querySelectorAll('svg.gi').length > 20]"), [st, st, True])
    eq('Contorno y Color suave siguen al color del texto (currentColor)', A.evaluate("giSet('line'); $('#giSprite symbol#gi-folder').getAttribute('stroke')"), 'currentColor')
    eq('«Color»: cuerpo relleno con su color y borde más oscuro', A.evaluate("giSet('color'); (s => [s.getAttribute('stroke-width'), /fill:#/.test(s.innerHTML), /color-mix/.test(s.getAttribute('style'))])($('#giSprite symbol#gi-folder'))"), ['1.5', True, True])
    eq('un valor guardado que ya no existe («sys») vuelve a «Tipo emoji»', A.evaluate("localStorage.setItem('gp-icons', 'sys'); [giStyle(), GI_STYLES.sys]"), ['emoji', None])
    A.evaluate("giSet('emoji')"); A.wait_for_timeout(50)
    eq('y otra vez a «Tipo emoji»', A.evaluate("[$('#giSprite').dataset.st, $('[data-onclick=\"save(false)\"] svg.gi use').getAttribute('href')]"), ['emoji', '#gi-save'])
    # Configuración → Apariencia → Iconos
    A.evaluate("openCfg('ap')"); A.wait_for_timeout(300)
    eq('el ajuste en Apariencia, con los cinco estilos', A.evaluate("[...$('#cfg select[aria-label=\"Estilo de los iconos\"]').options].map(o => [o.value, o.selected])"),
       [['emoji', True], ['color', False], ['duo', False], ['line', False], ['soft', False]])
    A.select_option('#cfg select[aria-label="Estilo de los iconos"]', 'soft'); A.wait_for_timeout(200)
    eq('elegirlo lo cambia y se guarda en el dispositivo', A.evaluate("[localStorage.getItem('gp-icons'), $('#giSprite').dataset.st, $('#cfg select[aria-label=\"Estilo de los iconos\"]').value]"), ['soft', 'soft', 'soft'])
    c1.close()
    # ---- el estilo elegido se mantiene al volver a abrir
    c2, B = page(style='line')
    eq('al abrir, el estilo guardado', B.evaluate("[giStyle(), $('#giSprite').dataset.st]"), ['line', 'line'])
    c2.close()
    # ---- en inglés: se traduce igual (el diccionario lleva los emojis) y quedan los dibujos
    c3, E = page('en-US')
    eq('en inglés, traducido y con dibujos', E.evaluate("[$('main .pri').textContent.trim(), $('[data-onclick=\"openMenu(event)\"]').textContent.trim(), !!$('[data-onclick=\"openMenu(event)\"] svg.gi')]"), ['+ New paper', 'Import', True])
    eq('en inglés, sin emojis con dibujo en la página', E.evaluate(LEFT), [])
    E.evaluate("openCfg('ap')"); E.wait_for_timeout(300)
    eq('el ajuste, en inglés', E.evaluate("[...$('#cfg select[aria-label=\"Icon style\"]').options].map(o => o.textContent)"), ["Emoji-like", "Color", "Duotone", "Outline", "Soft color"])
    c3.close()
    # ---- móvil
    c4 = b.new_context(locale='es-ES', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block'); M = c4.new_page()
    M.on('pageerror', lambda e: errs.append(str(e))); M.add_init_script("window.GP_GI_TEST = 1"); M.goto('http://localhost:8797/index.html'); M.wait_for_timeout(1500)
    eq('móvil: la barra inferior con dibujos', M.evaluate("[...document.querySelectorAll('#mvNav button .ic')].filter(e => e.offsetParent).every(e => e.querySelector('svg.gi') || /[+＋⋯]/.test(e.textContent))"), True)
    c4.close()
    eq('sin errores en la página', errs, [])
    srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

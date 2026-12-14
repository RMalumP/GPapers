# Pruebas (v40.34): el panel del visor de PDF (Anotaciones, Índice, Páginas…) a la derecha, a la izquierda, abajo o arriba, y su tamaño se arrastra.
# Ordenador, ventana estrecha y tablet; en el móvil sigue siendo la hoja de abajo y no se ofrece. Uso: python3 pruebas/prueba_visor_panel_lado.py .  (PANEL_SHOTS=carpeta)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
SHOTS = os.environ.get('PANEL_SHOTS')
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want: fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
    else: print('ok  ', name)
src = (pathlib.Path(__file__).parent / 'prueba_visor_zonas.py').read_text(encoding='utf-8')
G = {}; exec(src[src.index('PAPER = '):src.index('def epub')], G); PAPER, FILE = G['PAPER'], G['FILE']
SEED = f"""(async () => {{ window.P = {PAPER}; db.settings.pdfTab = 'app'; db.papers.length = 0; db.papers.push(P('p1', 'Paper con PDF', {{pdf: {{name: 'ocho.pdf'}}}}));
  PDF_FILES.set('p1', await {FILE}); markDirty(); render(); }})()"""
ANN = "(() => { const h = vwHolders()[0]; h.ann ||= []; for (let i = 0; i < 9; i++) h.ann.push({id: 'a' + i, p: i % 3, k: 'hl', c: '#ffd400', q: [[0.1, 0.1 + i * .05, 0.5, 0.13 + i * .05]], t: 'Subrayado número ' + i}); vwCount(); vwSideDraw(); })()"
GEO = """(() => { const r = e => { const b = $(e).getBoundingClientRect(); return {l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height)}; };
  return {s: r('#vwSide'), p: r('#vwScroll'), w: r('#vw .vwwrap'), side: !$('#vwSide').hidden}; })()"""
PORT = 8871
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        def page(**ctx):
            c = b.new_context(service_workers='block', **ctx); A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'")
            A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate("pdfOpen('p1', 1)"); A.wait_for_timeout(1500); return A
        # ---- ordenador
        A = page(viewport={'width': 1280, 'height': 800}, device_scale_factor=2 if SHOTS else 1)
        A.evaluate("vwSide(true)"); A.evaluate(ANN); A.wait_for_timeout(200)
        g = A.evaluate(GEO)
        eq('de serie, a la derecha (como siempre), 320 px', [g['side'], g['s']['r'] == g['w']['r'], g['s']['w'], g['p']['r'] <= g['s']['l']], [True, True, 320, True])
        eq('⇄ en la cabecera del panel', A.evaluate("!!$('#vwSide .vwspb') && $('#vwSide .vwspb').offsetParent !== null"), True)
        A.click('#vwSide .vwspb'); A.wait_for_timeout(200)
        eq('⇄ abre el menú con los cuatro lados', A.evaluate("[...$('#vwMenu').querySelectorAll('button')].map(b => b.textContent.trim())"), ['✓ ◨ A la derecha', '◧ A la izquierda', '⬓ Abajo', '⬒ Arriba'])
        A.click('#vwMenu button:has-text("A la izquierda")'); A.wait_for_timeout(300)
        g = A.evaluate(GEO)
        eq('a la izquierda: pegado a la izquierda y el PDF a su derecha', [g['s']['l'] == g['w']['l'], g['p']['l'] >= g['s']['r'] - 1, g['s']['h'] == g['w']['h']], [True, True, True])
        eq('se recuerda y el menú se cierra', A.evaluate("[localStorage.getItem('gp-vw-sidepos'), $('#vwMenu').hidden]"), ['l', True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/2_izquierda.png')
        # arrastrar el borde
        gr = A.evaluate("(() => { const b = $('#vw .vwsgrip').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()")
        A.mouse.move(*gr); A.mouse.down(); A.mouse.move(gr[0] + 120, gr[1], steps=5); A.mouse.up(); A.wait_for_timeout(200)
        eq('arrastrar el borde lo ensancha y se recuerda', [A.evaluate(GEO)['s']['w'], A.evaluate("vwSideSz().w")], [440, 440])
        A.mouse.move(gr[0] + 120, gr[1]); A.mouse.down(); A.mouse.move(1270, gr[1], steps=5); A.mouse.up(); A.wait_for_timeout(200)
        eq('… pero no más del 60 % (el PDF siempre se ve)', A.evaluate(GEO)['s']['w'], round(1280 * .6))
        A.dblclick('#vw .vwsgrip'); A.wait_for_timeout(200)
        eq('doble clic: vuelve a 320', A.evaluate(GEO)['s']['w'], 320)
        A.evaluate("vwSidePosSet('b')"); A.wait_for_timeout(300); g = A.evaluate(GEO)
        eq('abajo: a todo el ancho, debajo del PDF, 280 px de alto', [g['s']['w'] == g['w']['w'], g['s']['b'] == g['w']['b'], g['p']['b'] <= g['s']['t'] + 1, g['s']['h']], [True, True, True, 280])
        eq('… y las anotaciones, en columnas', A.evaluate("(() => { const L = [...document.querySelectorAll('#vwSide .vwsl .vwi')].map(e => Math.round(e.getBoundingClientRect().left)); return new Set(L).size > 1; })()"), True)
        if SHOTS: A.screenshot(path=f'{SHOTS}/3_abajo.png')
        gr = A.evaluate("(() => { const b = $('#vw .vwsgrip').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()")
        A.mouse.move(*gr); A.mouse.down(); A.mouse.move(gr[0], gr[1] - 100, steps=5); A.mouse.up(); A.wait_for_timeout(200)
        eq('abajo, el borde de arriba se arrastra (alto aparte del ancho)', [A.evaluate(GEO)['s']['h'], A.evaluate("[vwSideSz().h, vwSideSz().w]")], [380, [380, None]])
        A.evaluate("vwSidePosSet('t')"); A.evaluate("vwPanel('th')"); A.wait_for_timeout(500); g = A.evaluate(GEO)
        eq('arriba: pegado arriba y el PDF debajo', [g['s']['t'] == g['w']['t'], g['p']['t'] >= g['s']['b'] - 1, g['s']['w'] == g['w']['w']], [True, True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/4_arriba_paginas.png')
        A.click('#vwSide .vwspb'); A.wait_for_timeout(200)
        eq('el menú ⇄ cabe en la pantalla', A.evaluate("(() => { const r = $('#vwMenu').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()"), True)
        A.keyboard.press('Escape'); A.mouse.click(600, 700); A.wait_for_timeout(100)
        A.evaluate("vwSidePosSet('b')"); A.evaluate("vwSide(false)"); A.evaluate("vwNotes()"); A.wait_for_timeout(600)
        A.evaluate("vwPanel('ann')"); A.wait_for_timeout(300)
        eq('con las notas al lado, el panel abajo va debajo de los dos', A.evaluate("(() => { const s = $('#vwSide').getBoundingClientRect(), d = $('#dlg').getBoundingClientRect(), p = $('#vwScroll').getBoundingClientRect(); return [$('#dlg').classList.contains('vwdock'), d.bottom <= s.top + 1, p.bottom <= s.top + 1, d.left >= p.right - 6]; })()"), [True, True, True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/5_abajo_con_notas.png')
        A.evaluate("vwNotesClose(true)"); A.wait_for_timeout(300)
        A.evaluate("vwCfgMenu()"); A.wait_for_timeout(200)
        eq('en ⋯ → ⚙ Ajustes también se elige', A.evaluate("$('#vwMenu').innerText.includes('Panel de anotaciones, índice y páginas') && $('#vwMenu').innerText.includes('⬒ Arriba')"), True)
        A.click('#vwMenu button[data-onclick^="vwSidePosSet(\'r\')"]'); A.wait_for_timeout(200)
        eq('… y se aplica', [A.evaluate("vwSidePos()"), A.evaluate("$('#vw').className.split(' ').filter(c => /^sd/.test(c))")], ['r', []])
        A.context.close()
        # ---- ventana estrecha del ordenador: el panel tapa el PDF por su lado
        A = page(viewport={'width': 800, 'height': 700})
        A.evaluate("vwSidePosSet('l'); vwSide(true)"); A.wait_for_timeout(300); g = A.evaluate(GEO)
        eq('estrecha, izquierda: encima del PDF, por la izquierda', [g['s']['l'] == g['w']['l'], A.evaluate("getComputedStyle($('#vwSide')).position"), A.evaluate("getComputedStyle($('#vw .vwsgrip')).display")], [True, 'absolute', 'none'])
        A.evaluate("vwSidePosSet('t')"); A.wait_for_timeout(200); g = A.evaluate(GEO)
        eq('estrecha, arriba: a todo el ancho, por arriba', [g['s']['t'] == g['w']['t'], g['s']['w'] == g['w']['w']], [True, True])
        A.context.close()
        # ---- tablet (táctil, sin el modo móvil)
        A = page(**pw.devices['Galaxy Tab S4 landscape'])
        eq('tablet: sin modo móvil', A.evaluate("document.documentElement.classList.contains('mv')"), False)
        A.evaluate("vwSidePosSet('b'); vwSide(true)"); A.evaluate(ANN); A.wait_for_timeout(300); g = A.evaluate(GEO)
        eq('tablet, abajo: a todo el ancho y el PDF encima', [g['s']['w'] == g['w']['w'], g['p']['b'] <= g['s']['t'] + 1, A.evaluate("!!$('#vwSide .vwspb')")], [True, True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/6_tablet_abajo.png')
        A.context.close()
        # ---- móvil: no se ofrece y sigue siendo la hoja de abajo
        A = page(**pw.devices['Pixel 7'])
        A.evaluate("localStorage.setItem('gp-vw-sidepos', 'l'); vwSidePosApply(); vwSide(true)"); A.wait_for_timeout(300)
        eq('móvil: sin ⇄ ni borde, la hoja abajo de siempre', A.evaluate("(() => { const s = $('#vwSide').getBoundingClientRect(); return [document.documentElement.classList.contains('mv'), !!$('#vwSide .vwspb'), getComputedStyle($('#vw .vwsgrip')).display, Math.round(s.left), Math.round(s.right) === innerWidth, Math.round(s.bottom) === innerHeight]; })()"), [True, False, 'none', 0, True, True])
        A.evaluate("vwCfgMenu()"); A.wait_for_timeout(200)
        eq('móvil: en ⚙ no sale', A.evaluate("$('#vwMenu').innerText.includes('Panel de anotaciones, índice y páginas')"), False)
        A.context.close()
    finally:
        srv.terminate(); b.close()
eq('sin errores', errs, [])
print(f'{n - fail}/{n}')
sys.exit(1 if fail else 0)

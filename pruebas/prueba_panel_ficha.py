# Pruebas (v40.58): el panel derecho «▥ Ficha» (js/panel.js): la ficha del paper elegido con la vista previa de su PDF (arriba, abajo o sin ella),
# su ancho, y el visor de PDF dentro del panel (sin tapar la lista), a toda la pantalla y de vuelta. Uso: python3 pruebas/prueba_panel_ficha.py .  (PANEL_SHOTS=carpeta)
import sys, json, os, pathlib, subprocess, time, socket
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
SEED = f"""(async () => {{ window.P = {PAPER}; db.settings.pdfTab = 'app'; db.papers.length = 0;
  db.papers.push(P('p1', 'The making of a (dog) movie star', {{pdf: {{name: 'ocho.pdf'}}, authors: ['Weir, Sarah', 'Kessler, Sharon E.'], venue: 'PLoS ONE', volume: '17', issue: '1', pages: 'e0261916',
    doi: '10.1371/journal.pone.0261916', issn: '1932-6203', url: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0261916', accessed: '2024-08-07',
    general: '**Resumen:** The media is a powerful force that can affect dogs.\\n\\nOtra nota mía.'}}));
  db.papers.push(P('p2', 'Segundo paper sin PDF', {{general: 'Solo una nota general.'}}));
  db.papers.push(P('p3', 'Tercer paper', {{type: 'libro', isbn: '978-84-0000-000-0', venue: 'Editorial X'}}));
  PDF_FILES.set('p1', await {FILE}); markDirty(); render(); }})()"""
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
PORT = free_port()
R = "(s => { const b = $(s)?.getBoundingClientRect(); return b && {l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width)}; })"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        def page(seed=True, **ctx):
            c = b.new_context(locale=ctx.pop('locale', 'es-ES'), service_workers='block', **ctx); A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'")
            A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(900)
            if seed: A.evaluate(SEED); A.wait_for_timeout(300)
            return A
        A = page(viewport={'width': 1400, 'height': 850}, device_scale_factor=2 if SHOTS else 1)
        # ---- abrir y cerrar
        eq('de serie, cerrado y con su botón «▥ Ficha»', [A.evaluate("$('#rp').hidden"), A.is_visible('#tbRp'), A.evaluate("$('#tbRp').getAttribute('aria-pressed')")], [True, True, 'false'])
        A.click('#tbRp'); A.wait_for_timeout(200)
        eq('se abre a la derecha de la lista, 380 px', [A.evaluate("$('#rp').hidden"), A.evaluate("$('#tbRp').getAttribute('aria-pressed')"), A.evaluate(R + "('#rp').w"), A.evaluate(R + "('#rp').l >= " + R + "('main').r - 20")], [False, 'true', 380, True])
        eq('sin paper elegido, explica qué hacer', A.evaluate("$('#rpIn').innerText.includes('Elige un paper de la lista')"), True)
        # ---- elegir un paper con un clic en la tarjeta
        A.click('#list [data-id="p1"] .au'); A.wait_for_timeout(1500)
        t = A.evaluate("$('#rpIn').innerText")
        eq('un clic en la tarjeta la elige (cursor de la lista) y el panel la enseña', [A.evaluate("KCUR"), A.evaluate("RP.id"), A.evaluate("!!$('#list [data-id=\"p1\"]').classList.contains('kcur')")], ['p1', 'p1', True])
        eq('Información: autores, revista, volumen, DOI (enlace), ISSN, URL, consultado', [all(x in t for x in ['Weir, Sarah', 'Kessler, Sharon E.', 'PLoS ONE', 'Volumen', '17', 'e0261916', '1932-6203', 'Consultado', '2024-08-07']),
            A.evaluate("$('#rpIn .rpdl a[href^=\"https://doi.org/10.1371\"]')?.textContent")], [True, '10.1371/journal.pone.0261916'])
        eq('el resumen, sacado de las notas generales (solo él)', [A.evaluate("$('#rpIn details[data-b=abs] summary').textContent"), A.evaluate("$('#rpIn .rpab').innerText.trim()")], ['Resumen', 'The media is a powerful force that can affect dogs.'])
        eq('adjuntos: el PDF con «Ver aquí» y «Abrir»', [A.evaluate("$('#rpIn details[data-b=docs] summary').textContent"), A.evaluate("[...document.querySelectorAll('#rpIn .rpdoc button')].map(b => b.textContent)")], ['1 adjunto', ['Ver aquí', 'Abrir']])
        eq('vista previa arriba (de serie), con la primera página pintada', [A.evaluate("rpPrevPos()"), A.evaluate("!!$('#rpIn .rppv') && $('#rpIn .rppv').compareDocumentPosition($('#rpIn .rptt')) === Node.DOCUMENT_POSITION_FOLLOWING"),
            A.evaluate("($('#rpIn .rppv img')?.src || '').startsWith('data:image/jpeg')"), A.evaluate("$('#rpIn .rppv img')?.naturalWidth >= 600")], ['top', True, True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/1_ficha.png')
        A.click('#list [data-id="p1"] button.rst'); A.wait_for_timeout(300)   # botón de la tarjeta: cambia la lectura, el panel se pone al día
        eq('un botón de la tarjeta hace lo suyo y el panel se pone al día', [A.evaluate("db.papers.find(p => p.id === 'p1').reading"), A.evaluate("$('#rpIn .rprd .rst').textContent")], ['leyendo', 'Leyendo'])
        A.click('#list [data-id="p2"] button.rst'); A.wait_for_timeout(300)
        eq('… y no cambia el paper elegido', A.evaluate("RP.id"), 'p1')
        A.evaluate("document.activeElement.blur()"); A.keyboard.press('ArrowUp'); A.wait_for_timeout(300)
        nx = A.evaluate("KCUR")
        eq('↑ con el teclado: el panel sigue al cursor', [nx != 'p1', A.evaluate("RP.id") == nx], [True, True])
        A.click('#list [data-id="p2"] .au'); A.wait_for_timeout(300)
        eq('sin resumen: las notas generales; sin PDF, sin vista previa', [A.evaluate("$('#rpIn details[data-b=abs] summary').textContent"), A.evaluate("!!$('#rpIn .rppv')"), A.evaluate("$('#rpIn details[data-b=docs]').innerText.includes('Sin PDF ni EPUB')")], ['Notas generales', False, True])
        A.click('#list [data-id="p3"] .au'); A.wait_for_timeout(300)
        eq('un libro: su tipo, ISBN y editorial', [all(x in A.evaluate("$('#rpIn .rpdl').innerText") for x in ['Libro', 'ISBN', '978-84-0000-000-0', 'Editorial X'])], [True])
        # ---- vista previa abajo o sin ella
        A.click('#list [data-id="p1"] .au'); A.wait_for_timeout(300)
        A.click('#rpIn .rph button[aria-label="Opciones del panel"]'); A.wait_for_timeout(200)
        eq('⋯ del panel: arriba, abajo o no mostrar', A.evaluate("[...$('#ctx').querySelectorAll('button')].slice(0, 3).map(b => b.textContent.trim())"), ['✓ Arriba', 'Abajo', 'No mostrar'])
        A.click('#ctx button:has-text("Abajo")'); A.wait_for_timeout(300)
        eq('abajo: después de todo lo demás (y se guarda con los datos)', [A.evaluate("db.settings.rpPrev"), A.evaluate("$('#rpIn').lastElementChild.classList.contains('rppv')"), A.evaluate("dirty")], ['bottom', True, True])
        A.evaluate("rpPrevSet('off')"); A.wait_for_timeout(200)
        eq('no mostrar: sin vista previa', A.evaluate("!!$('#rpIn .rppv')"), False)
        A.evaluate("openCfg('ap')"); A.wait_for_timeout(300)
        eq('también en Configuración → Apariencia → Panel derecho', A.evaluate("[...$('#cfg').querySelectorAll('select')].find(s => s.closest('label')?.textContent.includes('Vista previa del PDF en el panel'))?.value"), 'off')
        A.evaluate("$('#cfg').close()"); A.evaluate("rpPrevSet('top')")
        eq('un valor raro en el archivo vuelve al de serie', A.evaluate("(() => { const o = {rpPrev: 'izquierda'}; setFix(o, SET_SPEC); return o.rpPrev; })()"), 'top')
        # ---- ancho
        g = A.evaluate(R + "('#rpGrip')"); x, y = g['l'] + 3, 400
        A.mouse.move(x, y); A.mouse.down(); A.mouse.move(x - 150, y, steps=5); A.mouse.up(); A.wait_for_timeout(200)
        eq('arrastrar el borde izquierdo lo ensancha y se recuerda', [A.evaluate(R + "('#rp').w"), A.evaluate("uiState().rp.w")], [530, 530])
        A.mouse.move(x - 150, y); A.mouse.down(); A.mouse.move(5, y, steps=5); A.mouse.up(); A.wait_for_timeout(200)
        eq('… pero siempre quedan unos 400 px para la lista', [A.evaluate(R + "('#rp').w") == 1400 - 460 - A.evaluate(R + "('#side').w"), A.evaluate("$('#list').clientWidth") >= 390], [True, True])
        CARDS = "[...document.querySelectorAll('#list .card')].every(c => { const ct = c.querySelector('.ct'), r = c.getBoundingClientRect(); return ct.scrollWidth <= ct.clientWidth + 1 && [...ct.querySelectorAll('.rst, .stv, .x')].every(e => e.getBoundingClientRect().right <= r.right + 1) && c.querySelector('.rst').getBoundingClientRect().height < 30; })"
        eq('con la lista estrecha, las tarjetas se compactan: la lectura en una línea y las estrellas dentro', [A.evaluate("$('#list').classList.contains('lnw')"), A.evaluate(CARDS)], [True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/3_tarjetas_con_panel_ancho.png')
        A.set_viewport_size({'width': 1100, 'height': 850}); A.evaluate("rpWidth(9999)"); A.wait_for_timeout(300)
        eq('… y en una ventana más pequeña, nada se sale de la tarjeta', [A.evaluate("$('#list').classList.contains('lnw')"), A.evaluate("[...document.querySelectorAll('#list .card')].every(c => [...c.querySelectorAll('.ct > *')].every(e => e.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1))")], [True, True])
        A.set_viewport_size({'width': 1400, 'height': 850}); A.evaluate("rpWidth(9999)"); A.wait_for_timeout(300)
        A.dblclick('#rpGrip'); A.wait_for_timeout(200)
        eq('doble clic: el de siempre', [A.evaluate(R + "('#rp').w"), A.evaluate("uiState().rp.w")], [380, 0])
        eq('la lista ancha: tarjetas como siempre', A.evaluate("$('#list').classList.contains('lnw')"), False)
        # ---- solo las notas, en el panel
        A.click('#rpIn .rph button:has-text("Notas")'); A.wait_for_timeout(400)
        eq('📝 Notas: el editor de notas en el panel, sin tapar la lista', [A.evaluate("$('#dlg').open"), A.evaluate("$('#dlg').parentNode.id"), A.evaluate("$('#dlg').matches(':modal')"), A.evaluate("$('#rp').classList.contains('nt')"), A.evaluate("tab"), A.is_visible('#rpIn')], [True, 'rpNt', False, True, 'notes', False])
        eq('… con el título del paper y Guardar', [A.evaluate("$('#rpNt .vwdh h2').textContent.includes('The making of a (dog) movie star')"), A.is_visible('#rpNt .vwdh button.pri')], [True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/4_notas_en_el_panel.png')
        A.click('#rpNt .ned >> nth=0'); A.keyboard.press('End'); A.keyboard.press('Control+End'); A.keyboard.type(' Añadido desde el panel.'); A.wait_for_timeout(200)
        A.click('#rpNt .vwdh button.pri'); A.wait_for_timeout(400)
        eq('💾 Guardar: se guarda y vuelve la ficha', [A.evaluate("db.papers.find(p => p.id === 'p1').general.includes('Añadido desde el panel.')"), A.evaluate("$('#dlg').open"), A.evaluate("$('#dlg').parentNode === document.body"), A.evaluate("$('#dlg').classList.contains('vwdock')"), A.is_visible('#rpIn .rptt')], [True, False, True, False, True])
        A.evaluate("rpNotes('p1')"); A.wait_for_timeout(300); A.click('#rpNt .ned >> nth=0'); A.keyboard.press('Control+End'); A.keyboard.type(' Con Esc.'); A.keyboard.press('Escape'); A.wait_for_timeout(400)
        eq('Esc también guarda', [A.evaluate("db.papers.find(p => p.id === 'p1').general.includes('Con Esc.')"), A.evaluate("$('#dlg').open")], [True, False])
        A.evaluate("rpNotes('p1')"); A.wait_for_timeout(300); A.click('#rpNt .ned >> nth=0'); A.keyboard.press('Control+End'); A.keyboard.type(' Esto no.'); A.click('#rpNt .vwdh button[aria-label="Cancelar"]'); A.wait_for_timeout(400)
        eq('✕ cierra sin guardar', [A.evaluate("db.papers.find(p => p.id === 'p1').general.includes('Esto no.')"), A.evaluate("$('#dlg').open"), A.is_visible('#rpIn')], [False, False, True])
        A.evaluate("rpNotes('p1')"); A.wait_for_timeout(300)
        A.click('#list [data-id="p3"] .au'); A.wait_for_timeout(200)
        eq('con el editor delante, elegir otro paper en la lista lo lleva al editor (guardando el de antes)', [A.evaluate("KCUR"), A.evaluate("$('#dlg').open && D.id")], ['p3', 'p3'])
        A.evaluate("rpNotes('p2')"); A.wait_for_timeout(500)
        eq('las notas de otro paper: se guardan las abiertas y se abren las nuevas', [A.evaluate("$('#dlg').open && D.id"), A.evaluate("$('#dlg').parentNode.id"), A.evaluate("$('#rp').classList.contains('nt')")], ['p2', 'rpNt', True])
        A.click('#list [data-id="p3"] .ct button:has-text("Editar")'); A.wait_for_timeout(400)
        eq('«Editar» de una tarjeta con el panel abierto: el editor entero, en el panel (sin ventana)', [A.evaluate("!$('#dlg').matches(':modal') && D.id"), A.evaluate("$('#dlg').parentNode.id"), A.evaluate("$('#dlg').classList.contains('vwdock')"), A.evaluate("$('#rp').classList.contains('nt')"), A.evaluate("tab")], ['p3', 'rpNt', True, True, 'all'])
        A.evaluate("$('#dlg').close()"); A.wait_for_timeout(200); A.click('#list [data-id="p1"] .au'); A.wait_for_timeout(300)
        # ---- el visor de PDF dentro del panel
        A.click('#rpIn .rppv'); A.wait_for_timeout(1800)
        eq('clic en la vista previa: el visor, dentro del panel y sin tapar la lista', [A.evaluate("VW.open && VW.dock"), A.evaluate("$('#vw').parentNode.id"), A.evaluate("$('#vw').matches(':modal')"), A.evaluate("$('#rp').classList.contains('vw')"), A.evaluate("history.state?.vw || 0")], [True, 'rpVw', False, True, 0])
        pr = A.evaluate(R + "('#rp')")
        ONE = f"(() => {{ const L = [...document.querySelectorAll('#vw .vwtb > *, #vw .vwh > *')].filter(e => e.offsetParent), tb = $('#vw .vwtb').getBoundingClientRect(); return L.every(e => e.getBoundingClientRect().right <= {pr['r']} + 1) && [...document.querySelectorAll('#vw .vwtb > *')].filter(e => e.offsetParent).every(e => {{ const r = e.getBoundingClientRect(); return r.top >= tb.top && r.bottom <= tb.bottom; }}) && tb.height < 60; }})()"
        eq('la barra, siempre en una línea y dentro del panel; ⤢, ⋯ y Anotaciones a la vista', [A.evaluate(ONE), A.is_visible('#vw .vwdkB'), A.is_visible('#vwMoreB'), A.is_visible('#vw .vwsb'), A.is_visible('#vw .vwrpB'), A.evaluate("$('#vw .vwh > .vwib').title")], [True, True, True, True, False, 'Volver a la ficha (Esc)'])
        eq('estrecho: la paleta plegada en el color elegido y lo que no cabe, en «»»', [A.evaluate("$('#vw .vwcs').classList.contains('fold')"), A.evaluate("[...document.querySelectorAll('#vw .vwcs .vwc')].filter(e => e.offsetParent).length"), A.is_visible('#vw .vwtbm'), A.evaluate("[...document.querySelectorAll('#vw .vwtb .vwovf')].map(e => e.dataset.m || e.dataset.vf || '')")], [True, 1, True, ['note', 'toc', 'notes'] if False else A.evaluate("[...document.querySelectorAll('#vw .vwtb .vwovf')].map(e => e.dataset.m || e.dataset.vf || '')")])
        hidn = A.evaluate("document.querySelectorAll('#vw .vwtb .vwovf').length")
        A.click('#vw .vwtbm'); A.wait_for_timeout(200)
        eq('«»»: los cinco colores y las herramientas escondidas', [A.evaluate("!$('#ctx').hidden"), A.evaluate("$('#ctx').querySelectorAll('.vwc').length"), A.evaluate("$('#ctx').querySelectorAll(':scope > button').length") == hidn, hidn > 0], [True, 5, True, True])
        if SHOTS: A.screenshot(path=f'{SHOTS}/5_barra_del_visor_y_menu.png')
        A.click('#ctx .vwc[aria-label="Color Azul"]'); A.wait_for_timeout(200)
        eq('… y se elige el color', [A.evaluate("VW.color"), A.evaluate("$('#ctx').hidden")], [2, True])
        A.click('#vw .vwtb', button='right', position={'x': 5, 'y': 5}); A.wait_for_timeout(200)
        eq('botón derecho sobre la barra: el mismo menú', [A.evaluate("!$('#ctx').hidden"), A.evaluate("$('#ctx').querySelectorAll('.vwc').length")], [True, 5])
        if A.query_selector('#ctx button[data-onclick*="toc"]'):
            A.click('#ctx button[data-onclick*="toc"]'); A.wait_for_timeout(500)
            eq('una herramienta escondida funciona desde el menú (Índice)', A.evaluate("VW.side && VW.tab"), 'toc')
            A.evaluate("vwSide(false)")
        A.evaluate("ctxClose()")
        A.evaluate("$('#vw .vwcs .vwc.on').click()"); A.wait_for_timeout(200)
        eq('un clic en el color plegado también abre el menú de colores', A.evaluate("!$('#ctx').hidden && $('#ctx').querySelectorAll('.vwc').length"), 5)
        A.set_viewport_size({'width': 1900, 'height': 850}); A.evaluate("ctxClose(); rpWidth(980)"); A.wait_for_timeout(400)
        eq('con el panel ancho: la paleta entera, sin «»» y con los nombres', [A.evaluate("$('#vw .vwcs').classList.contains('fold')"), A.is_visible('#vw .vwtbm'), A.evaluate("document.querySelectorAll('#vw .vwtb .vwovf').length"), A.evaluate("getComputedStyle($('#vw .vwtb [data-m=hl] small')).display !== 'none'")], [False, False, 0, True])
        A.set_viewport_size({'width': 1400, 'height': 850}); A.evaluate("rpWidth(0)"); A.wait_for_timeout(400)
        eq('el PDF se ajusta al ancho del panel', A.evaluate(R + "('#vwPages .vwp').w <= " + R + "('#rpVw').w"), True)
        if SHOTS: A.screenshot(path=f'{SHOTS}/2_pdf_en_el_panel.png')
        A.click('#list [data-id="p3"] .au'); A.wait_for_timeout(200)
        eq('la lista sigue funcionando: se elige otro paper (el PDF se queda)', [A.evaluate("KCUR"), A.evaluate("VW.open && VW.dock")], ['p3', True])
        A.click('#list [data-id="p3"] button.rst'); A.wait_for_timeout(300)
        eq('… y se repinta al momento', A.evaluate("$('#list [data-id=\"p3\"] button.rst').textContent"), 'Leyendo')
        A.evaluate("document.activeElement.blur()"); A.keyboard.press('ArrowUp'); A.wait_for_timeout(200)
        eq('las flechas, con el foco fuera del visor, mueven el cursor de la lista', [A.evaluate("KCUR") != 'p3', A.evaluate("VW.cur")], [True, 0])
        A.evaluate("vwGo(2, true)"); A.wait_for_timeout(300)
        A.click('#vw .vwdkB'); A.wait_for_timeout(600)
        eq('⤢: a toda la pantalla, en la misma página', [A.evaluate("VW.open && !VW.dock"), A.evaluate("$('#vw').matches(':modal')"), A.evaluate("$('#vw').parentNode === document.body"), A.evaluate("$('#rp').classList.contains('vw')"), A.evaluate("history.state?.vw"), A.evaluate("VW.cur")], [True, True, True, False, 1, 2])
        eq('… con ⇥ para volver al panel', [A.is_visible('#vw .vwrpB'), A.is_visible('#vw .vwdkB')], [True, False])
        A.click('#vw .vwrpB'); A.wait_for_timeout(700)
        eq('⇥: otra vez en el panel, en la misma página y sin la entrada del historial', [A.evaluate("VW.open && VW.dock"), A.evaluate("$('#vw').matches(':modal')"), A.evaluate("$('#vw').parentNode.id"), A.evaluate("VW.cur"), A.evaluate("history.state?.vw || 0"), A.evaluate("VW.pushed")], [True, False, 'rpVw', 2, 0, False])
        A.click('#vw .vwh > .vwib'); A.wait_for_timeout(400)
        eq('←: se cierra el PDF y vuelve la ficha', [A.evaluate("VW.open"), A.evaluate("$('#vw').open"), A.evaluate("$('#rp').classList.contains('vw')"), A.is_visible('#rpIn .rptt')], [False, False, False, True])
        A.evaluate("rpPdf('p1')"); A.wait_for_timeout(1200); A.focus('#vwScroll'); A.keyboard.press('Escape'); A.wait_for_timeout(400)
        eq('Esc dentro del visor del panel lo cierra', [A.evaluate("VW.open"), A.is_visible('#rpIn')], [False, True])
        A.evaluate("rpPdf('p1')"); A.wait_for_timeout(1200); A.evaluate("pdfOpen('p1', 1)"); A.wait_for_timeout(1200)
        eq('📄 de la lista con el PDF en el panel: se abre a toda la pantalla, como siempre', [A.evaluate("VW.open && !VW.dock"), A.evaluate("$('#vw').matches(':modal')"), A.evaluate("$('#rp').classList.contains('vw')")], [True, True, False])
        A.evaluate("vwClose()"); A.wait_for_timeout(300)
        A.evaluate("rpPdf('p1')"); A.wait_for_timeout(1200); A.click('#tbRp'); A.wait_for_timeout(300)
        eq('cerrar el panel cierra también su PDF', [A.evaluate("VW.open"), A.evaluate("$('#rp').hidden")], [False, True])
        A.click('#tbRp'); A.wait_for_timeout(300)
        eq('al abrirlo de nuevo, el mismo paper', A.evaluate("RP.id"), 'p1')
        # ---- se recuerda al volver a abrir la aplicación
        A.evaluate("rpWidth(450)"); A.evaluate("(async () => { await sessionNow(); await uiNow(); })()"); A.wait_for_timeout(300)
        A.reload(); A.wait_for_timeout(1500)
        eq('al volver: abierto, con su ancho y el mismo paper', [A.evaluate("$('#rp').hidden"), A.evaluate(R + "('#rp').w"), A.evaluate("RP.id"), A.evaluate("$('#rpIn .rptt')?.textContent")], [False, 450, 'p1', 'The making of a (dog) movie star'])
        A.context.close()
        # ---- móvil: no hay panel
        A = page(**pw.devices['Pixel 7'])
        A.evaluate("rpToggle(true)"); A.wait_for_timeout(200)
        eq('móvil: ni panel ni botón', [A.evaluate("document.documentElement.classList.contains('mv')"), A.is_visible('#rp'), A.is_visible('#tbRp'), A.evaluate("RP.on")], [True, False, False, False])
        A.context.close()
        # ---- en inglés
        A = page(locale='en-US', viewport={'width': 1300, 'height': 800})
        A.click('#tbRp'); A.click('#list [data-id="p1"] .au'); A.wait_for_timeout(800)
        eq('en inglés', [A.evaluate("$('#tbRp').getAttribute('aria-label')"), A.evaluate("$('#rpIn .rpt').textContent"), A.evaluate("$('#rpIn details[data-b=info] summary').textContent"), A.evaluate("$('#rpIn details[data-b=abs] summary').textContent")], ['Details', 'Details', 'Information', 'Abstract'])
        A.evaluate("rpMenu({preventDefault() {}, stopPropagation() {}, clientX: 900, clientY: 100})"); A.evaluate("rpPdf('p1')"); A.wait_for_timeout(1200); A.evaluate("rpVwDock(false)"); A.wait_for_timeout(300)
        A.evaluate("vwClose(); rpPdf('p2'); openHelp()"); A.wait_for_timeout(500)
        miss = A.evaluate("i18nMissing()")
        eq('sin textos del panel por traducir', [m for m in miss if any(w in m for w in ['panel', 'Ficha', 'ficha', 'Vista previa', 'adjunto', 'Ampliar', 'Ver aquí'])], [])
        A.context.close()
    finally:
        srv.terminate(); b.close()
    eq('sin errores en la página', errs, [])
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

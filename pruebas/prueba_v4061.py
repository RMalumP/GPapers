# Pruebas (v40.61): la barra Carpetas en pestañas y con las secciones arriba o abajo; notas en la sección del paper, en las secciones de arriba
# y con etiquetas propias; la vista de notas con sus filtros; el panel derecho con pestañas (editor, PDF y notas a la vez) y la ficha sin paper.
# Uso: python3 pruebas/prueba_v4061.py .
import sys, json, os, pathlib, subprocess, time, socket
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want: fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
    else: print('ok  ', name)
src = (pathlib.Path(__file__).parent / 'prueba_visor_zonas.py').read_text(encoding='utf-8')
G = {}; exec(src[src.index('PAPER = '):src.index('def epub')], G); PAPER, FILE = G['PAPER'], G['FILE']
SEED = f"""(async () => {{ window.P = {PAPER}; db.settings.pdfTab = 'app'; db.papers.length = 0; db.sections.length = 0; db.tags.length = 0; F.secs.clear(); F.ntags.clear();
  db.sections.push({{id: 'sa', name: 'Marco', color: '#2457c5', tagIds: []}}, {{id: 'sa1', name: 'Teorías', color: '#2457c5', tagIds: [], parentId: 'sa'}}, {{id: 'sb', name: 'Métodos', color: '#c52457', tagIds: []}});
  db.tags.push({{id: 't1', name: 'Clave', color: '#27ae60'}});
  db.papers.push(P('p1', 'Uno con PDF', {{pdf: {{name: 'ocho.pdf'}}, sectionIds: ['sa1'], tagIds: ['t1'], notes: [{{id: 'n1', sectionId: 'sa1', content: 'Nota de teorías'}}]}}));
  db.papers.push(P('p2', 'Dos en dos secciones', {{sectionIds: ['sa', 'sb'], notes: [{{id: 'n2', sectionId: 'sb', content: 'Nota de métodos'}}]}}));
  db.papers.push(P('p3', 'Tres sin sección', {{general: 'Idea general.'}}));
  PDF_FILES.set('p1', await {FILE}); markDirty(); render(); }})()"""
EV = "({clientX: 300, clientY: 300, preventDefault() {}, stopPropagation() {}})"
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
PORT = free_port()
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 1500, 'height': 900}, service_workers='block'); A = c.new_page()
        A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'")
        A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(900); A.evaluate(SEED); A.wait_for_timeout(300)
        # ---------- barra Carpetas: pestañas
        A.evaluate("localStorage.removeItem('gp-sbtab'); sbModeSet('folders')"); A.wait_for_timeout(150)
        vis = "['#sg-filt', '#sg-sort', '#sg-fav', '#sg-rec'].map(s => getComputedStyle($(s)).display !== 'none')"
        eq('Carpetas: fila de pestañas, de entrada Filtros', [A.is_visible('#sbTabs'), A.evaluate("[...document.querySelectorAll('#sbTabs .sbt:not([hidden])')].map(b => b.dataset.t)"), A.evaluate(vis)],
           [True, ['filt', 'sort', 'fav'], [True, False, False, False]])
        A.click('#sbTabs .sbt[data-t="fav"]'); A.wait_for_timeout(100)
        eq('pestaña Vistas: solo se ve ella y se recuerda', [A.evaluate(vis), A.evaluate("localStorage.getItem('gp-sbtab')"), A.evaluate("$('#sbTabs .sbt.on').getAttribute('aria-selected')")], [[False, False, True, False], 'fav', 'true'])
        A.locator('#sbTabs .sbt[data-t="fav"]').focus(); A.keyboard.press('ArrowLeft'); A.wait_for_timeout(100)
        eq('con el teclado, ← → entre pestañas', A.evaluate("$('#sbTabs .sbt.on').dataset.t"), 'sort')
        eq('v40.62: Recientes desactivada no se ve', A.evaluate("getComputedStyle($('#sbTabs .sbt[data-t=rec]')).display"), 'none')
        A.evaluate("sbToggle()"); A.wait_for_timeout(200)
        eq('v40.62: barra plegada: las pestañas, en columna de iconos que caben', A.evaluate("(r => [r.height > r.width, r.width <= $('#side').getBoundingClientRect().width])($('#sbTabs .sbtl').getBoundingClientRect())"), [True, True])
        A.click('#sbTabs .sbt[data-t="sort"]'); A.wait_for_timeout(200)
        eq('…y un icono despliega la barra en esa pestaña', [A.evaluate("$('#side').classList.contains('min')"), A.evaluate("$('#sbTabs .sbt.on').dataset.t")], [False, 'sort'])
        A.evaluate("sbBotSet('rec', true)"); A.wait_for_timeout(100)
        eq('«Qué se ve debajo»: Recientes sale como pestaña (sin papers abiertos, lo dice)', [A.evaluate("!$('#sbTabs .sbt[data-t=rec]').hidden"), A.evaluate("sbTab('rec'); !$('#recE').hidden")], [True, True])
        A.evaluate("sbTab('filt'); F.read = 'leido'; render()"); A.wait_for_timeout(100)
        eq('un filtro puesto: punto en la pestaña Filtros', A.evaluate("!$('#sbTabs .sbt[data-t=filt] .dot').hidden"), True)
        A.evaluate("F.read = ''; render()")
        # ---------- secciones arriba o abajo
        pos = "(() => { const t = $('#sg-tree').getBoundingClientRect(), b = $('#sbBot').getBoundingClientRect(); return t.top < b.top ? 'arriba' : 'abajo'; })()"
        eq('de entrada, las secciones arriba', [A.evaluate(pos), A.evaluate("$('#sbTabs .sbsw').textContent")], ['arriba', '⤓'])
        A.click('#sbTabs .sbsw'); A.wait_for_timeout(150)
        eq('⤓: las secciones abajo (se guarda en el proyecto)', [A.evaluate(pos), A.evaluate("db.settings.sbTreePos"), A.evaluate("$('#side').classList.contains('fdown')"), A.evaluate("$('#sbTabs .sbsw').textContent")], ['abajo', 'bottom', True, '⤒'])
        A.evaluate(f"stMore({EV})"); A.wait_for_timeout(100)
        eq('⋯ de Secciones: Secciones arriba o abajo', A.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent.trim()).filter(t => /Secciones (arriba|abajo)/.test(t))"), ['Secciones arriba', '✓ Secciones abajo'])
        A.evaluate("ctxClose(); openCfg('ap')"); A.wait_for_timeout(200)
        eq('Configuración → Barra lateral: Secciones arriba o abajo', A.evaluate("[...document.querySelectorAll('#cfg [aria-label=\"Secciones arriba o abajo\"] button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : ''))"), ['Secciones arriba', 'Secciones abajo*'])
        A.locator('#cfg label.cchk:has-text("Botón ⤓/⤒") input').uncheck(); A.wait_for_timeout(150)
        eq('v40.62: Configuración puede quitar el botón ⤓/⤒ de la barra', [A.evaluate("db.settings.sbSwHide"), A.evaluate("getComputedStyle($('#sbTabs .sbsw')).display")], [True, 'none'])
        A.evaluate("sbSwSet(true)")
        eq('sin Zotero en la Barra lateral', A.evaluate("$('#cfg').textContent.includes('Zotero')"), False)
        A.evaluate("$('#cfg').close(); sbTreePosSet('top'); sbModeSet('classic')"); A.wait_for_timeout(100)
        eq('Clásica: sin pestañas', A.evaluate("$('#sbTabs').hidden"), True)
        A.evaluate("openCfg('ap')"); A.wait_for_timeout(200)
        eq('v40.63: en Clásica, «Secciones arriba o abajo» no sale (solo con Carpetas)', A.evaluate("document.querySelectorAll('#cfg [aria-label=\"Secciones arriba o abajo\"] button').length"), 0)
        A.evaluate("$('#cfg').close()")
        # ---------- notas: la sección del paper por defecto
        A.evaluate("openPaper('p1'); tabSet('notes'); addNotePick(" + EV + ")"); A.wait_for_timeout(150)
        eq('nota nueva en un paper de una sección: en esa', A.evaluate("D.notes.at(-1).sectionId"), 'sa1')
        A.evaluate("$('#dlg').close(); openPaper('p2'); tabSet('notes'); addNotePick(" + EV + ")"); A.wait_for_timeout(150)
        eq('en dos secciones sin elegir ninguna: pregunta, primero las del paper', A.evaluate("[...document.querySelectorAll('#ctx button')].slice(0, 2).map(b => b.textContent.trim())"), ['Marco', 'Métodos'])
        A.evaluate("ctxClose(); $('#dlg').close(); F.secs.add('sb'); openPaper('p2'); tabSet('notes'); addNotePick(" + EV + ")"); A.wait_for_timeout(150)
        eq('…y con una elegida en la barra: en esa, sin preguntar', A.evaluate("D.notes.at(-1).sectionId"), 'sb')
        A.evaluate("$('#dlg').close(); F.secs.clear(); render()")
        # ---------- notas en las secciones de arriba
        A.evaluate("openPaper('p1'); tabSet('notes'); noteMenu(" + EV + ", 0)"); A.wait_for_timeout(100)
        eq('⋯ de una nota en una subsección: «También en las secciones de arriba»', A.evaluate("[...document.querySelectorAll('#ctx .ctxh')].map(h => h.textContent).includes('También en las secciones de arriba') && [...document.querySelectorAll('#ctx button')].some(b => b.textContent.includes('Marco') && b.dataset.onclick.includes('noteAlsoT'))"), True)
        A.evaluate("ctxClose(); noteAlsoT(0, 'sa')"); A.wait_for_timeout(100)
        eq('marcada en «Marco»: lo dice en la nota', [A.evaluate("D.notes[0].also"), A.evaluate("$('#dlg .nfold summary .nalso')?.textContent")], [['sa'], '+ Marco'])
        A.evaluate("commit()"); A.wait_for_timeout(200)
        A.evaluate("db.settings.secSub = false; svOpen('sa')"); A.wait_for_timeout(150)
        eq('vista de notas de «Marco» (sin subsecciones): sale la nota marcada', A.evaluate("svData().map(r => r.ns.map(x => x.id)).flat()"), ['n1'])
        A.evaluate("$('#sv').close(); delete db.settings.secSub; openPaper('p1'); noteSec(0, 'sb')"); A.wait_for_timeout(100)
        eq('al moverla a otra sección, las de arriba que ya no lo son se quitan', A.evaluate("D.notes[0].also ?? null"), None)
        A.evaluate("$('#dlg').close()")
        # ---------- etiquetas de notas
        A.evaluate("openPaper('p1'); tabSet('notes'); ntagMenu(" + EV + ", 0)"); A.wait_for_timeout(100)
        A.fill('#ntQ', 'duda'); A.press('#ntQ', 'Enter'); A.wait_for_timeout(200)
        eq('🏷: etiqueta nueva en la nota, y el menú sigue abierto con ella marcada', [A.evaluate("D.notes[0].tags"), A.evaluate("!$('#ctx').hidden && [...document.querySelectorAll('#ctx .ntagl button')].map(b => b.textContent.replace(/\\s+/g, ' ').trim())")], [['duda'], ['✓ duda']])
        A.evaluate("ctxClose()")
        eq('…y como chip en la nota', A.evaluate("$('#dlg .nfold summary .chip.ntag')?.textContent"), '#duda')
        A.evaluate("commit()"); A.wait_for_timeout(200)
        eq('de entrada, no salen en el filtro de etiquetas', A.evaluate("!!$('#tagF .ntagf')"), False)
        A.evaluate("ntagsShowSet(true)"); A.wait_for_timeout(150)
        eq('«Mostrarlas en las etiquetas de la barra»: salen aparte, con cuántos papers', A.evaluate("[...document.querySelectorAll('#tagF .ntagf .chip')].map(c => c.textContent)"), ['#duda 1'])
        A.click('#tagF .ntagf .chip'); A.wait_for_timeout(150)
        eq('elegir una: los papers con alguna nota que la lleve, y sale en Filtros', [A.evaluate("visible().map(p => p.id)"), A.evaluate("actList().map(a => a[0])")], [['p1'], ['📝 #duda']])
        A.evaluate("fClrAll()"); A.wait_for_timeout(100)
        eq('Limpiar todo la quita', A.evaluate("F.ntags.size"), 0)
        # ---------- vista de notas: filtros y por sección
        A.evaluate("svOpen(''); put(SV, 'ntag', 'duda', svDraw)"); A.wait_for_timeout(100)
        eq('vista de notas: por etiqueta de la nota', A.evaluate("svData().map(r => r.p.id)"), ['p1'])
        A.evaluate("put(SV, 'ntag', '', svDraw); put(SV, 'ptag', 't1', svDraw)")
        eq('…por etiqueta del paper', A.evaluate("svData().map(r => r.p.id)"), ['p1'])
        A.evaluate("put(SV, 'ptag', '', svDraw); put(SV, 'group', 'sec', svDraw)"); A.wait_for_timeout(100)
        eq('…agrupada por sección, en árbol (la nota marcada en «Marco» sale también allí), con la general aparte', A.evaluate("svGroups().map(g => [g.s.name, g.it.length])"), [['Marco', 1], ['Teorías', 1], ['Métodos', 1], ['Nota general', 1]])
        eq('…y el Markdown sigue la agrupación', A.evaluate("svMarkdown().split('\\n').filter(l => l.startsWith('## '))"), ['## Marco', '## Marco › Teorías', '## Métodos', '## Nota general'])
        A.evaluate("F.q = 'Tres'; svListSet(true)"); A.wait_for_timeout(100)
        eq('«Solo los papers de la lista actual»', A.evaluate("svData().map(r => r.p.id)"), ['p3'])
        A.evaluate("F.q = ''; SV.list = false; SV.group = 'paper'; $('#sv').close(); render()")
        # ---------- el panel derecho: la ficha sin paper
        A.evaluate("rpToggle(true); rpClear()"); A.wait_for_timeout(200)
        eq('ficha sin paper: cómo va el proyecto', [A.evaluate("$('#rpIn .rpt').textContent"), A.evaluate("[...document.querySelectorAll('#rpIn .rphs')].map(x => x.textContent)")], ['Tu biblioteca', ['3papers', '3secciones', '1etiqueta', '3notas']])
        A.click('#rpIn .rphb2 button.pri'); A.wait_for_timeout(200)
        eq('«📝 Abrir todas las notas»: en el panel, en su pestaña', [A.evaluate("$('#rp').classList.contains('sv')"), A.evaluate("rpTabsOn()"), A.is_visible('#rpSv #svB'), A.evaluate("$('#sv').open")], [True, ['info', 'sv'], True, False])
        A.click('#rpTabs .rptab:not(.on) button[role=tab]'); A.wait_for_timeout(150)
        eq('pestaña Ficha: vuelve la ficha y las notas siguen en la suya', [A.evaluate("$('#rp').classList.contains('sv')"), A.is_visible('#rpIn'), A.evaluate("rpTabsOn()")], [False, True, ['info', 'sv']])
        A.evaluate("rpTab('sv'); svPop()"); A.wait_for_timeout(150)
        eq('⤢: las notas pasan a la ventana grande', [A.evaluate("$('#sv').open"), A.evaluate("rpTabsOn()")], [True, ['info']])
        A.evaluate("$('#sv').close()")
        # ---------- el editor y el PDF en el panel, a la vez
        A.evaluate("KCUR = 'p1'; kMark()"); A.wait_for_timeout(200)
        A.click('#rpIn .rphb button:has-text("Editar")'); A.wait_for_timeout(300)
        eq('✎ Editar: el editor entero en el panel, sin ventana, en «Ver todo»', [A.evaluate("$('#dlg').parentNode.id"), A.evaluate("$('#dlg').matches(':modal')"), A.evaluate("tab"), A.evaluate("[...document.querySelectorAll('#dlg .dtabs button')].length >= 5")], ['rpNt', False, 'all', True])
        A.click('#dlg .dtabs button:has-text("Cita")'); A.wait_for_timeout(150)
        eq('sus pestañas, en una fila con nombres cortos', [A.evaluate("tab"), A.evaluate("[...document.querySelectorAll('#dlg .dtabs button')].map(b => b.textContent)")], ['cite', ['Todo', 'Datos', 'Cita', 'Notas', 'Clasificar', 'Historial']])
        eq('pestañas del panel: Ficha y Editar', A.evaluate("[...document.querySelectorAll('#rpTabs button[role=tab]')].map(b => b.textContent)"), ['Ficha', 'Editar'])
        A.click('#rpTabs button[role=tab]:has-text("Ficha")'); A.wait_for_timeout(200)
        eq('v40.62: «Ficha» vuelve de verdad a la ficha (el editor sigue abierto en su pestaña)', [A.is_visible('#rpIn .rptt'), A.is_visible('#rpNt'), A.evaluate("$('#rp').className"), A.evaluate("$('#dlg').open")], [True, False, '', True])
        A.click('#rpTabs button[role=tab]:has-text("Editar")'); A.wait_for_timeout(200)
        eq('…y «Editar» vuelve al editor, como estaba', [A.is_visible('#rpNt'), A.evaluate("tab")], [True, 'cite'])
        A.evaluate("rpPdf('p1')"); A.wait_for_timeout(1500)
        eq('📄 con el editor abierto: el PDF en otra pestaña, el editor sigue', [A.evaluate("rpTabsOn()"), A.evaluate("rpAct()"), A.evaluate("$('#dlg').open && D.id"), A.evaluate("VW.open && VW.dock")], [['info', 'ed', 'vw'], 'vw', 'p1', True])
        eq('en la pestaña del PDF: ⤢ Completo y ↗ Pestaña', A.evaluate("[...document.querySelectorAll('#rpTabs .rptb button')].map(b => b.textContent)"), ['⤢ Completo', '↗ Pestaña'])
        A.evaluate("vwNotes()"); A.wait_for_timeout(200)
        eq('📝 del visor del panel: el editor, en su pestaña', [A.evaluate("rpAct()"), A.evaluate("$('#dlg').parentNode.id")], ['ed', 'rpNt'])
        A.evaluate("D.title = 'Uno con PDF (editado)'")
        A.click('#list [data-id="p2"] .au'); A.wait_for_timeout(400)
        eq('con el editor delante, elegir otro paper: guarda el de antes y lo abre', [A.evaluate("db.papers.find(p => p.id === 'p1').title"), A.evaluate("$('#dlg').open && D.id"), A.evaluate("tab")], ['Uno con PDF (editado)', 'p2', 'cite'])
        A.click('#rpTabs .rptab.on .rptx'); A.wait_for_timeout(300)
        eq('✕ de la pestaña del editor: guarda y cierra; queda el PDF', [A.evaluate("$('#dlg').open"), A.evaluate("rpTabsOn()"), A.evaluate("rpAct()")], [False, ['info', 'vw'], 'vw'])
        A.evaluate("rpTabX('vw')"); A.wait_for_timeout(400)
        eq('✕ del PDF: vuelve la ficha', [A.evaluate("VW.open"), A.evaluate("rpTabsOn()"), A.is_visible('#rpIn')], [False, ['info'], True])
        A.dblclick('#list [data-id="p3"] h3'); A.wait_for_timeout(300)
        eq('doble clic en la lista con el panel abierto: al panel', [A.evaluate("$('#dlg').open && $('#dlg').parentNode.id"), A.evaluate("D.id")], ['rpNt', 'p3'])
        A.evaluate("$('#dlg').close(); rpToggle(false)"); A.wait_for_timeout(200)
        A.evaluate("openPaper('p3')"); A.wait_for_timeout(200)
        eq('con el panel cerrado, la ventana de siempre', A.evaluate("$('#dlg').matches(':modal')"), True)
        A.evaluate("$('#dlg').close()")
        # ---------- el editor al lado del PDF a pantalla completa: con todas las pestañas
        A.evaluate("pdfOpen('p1', 1)"); A.wait_for_timeout(1500); A.evaluate("vwNotes()"); A.wait_for_timeout(300)
        eq('al lado del PDF: se abre en Notas, con las demás pestañas', [A.evaluate("tab"), A.evaluate("[...document.querySelectorAll('#vw #dlg .dtabs button')].length >= 5")], ['notes', True])
        A.evaluate("tabSet('data')"); A.wait_for_timeout(100)
        eq('…y se pasa a Datos sin salir del visor', [A.evaluate("tab"), A.evaluate("!!$('#vw #dlg input[data-k]')")], ['data', True])
        A.evaluate("$('#dlg').close(); vwClose()"); A.wait_for_timeout(300)
        # ---------- v40.62: la fila de «Nuevo paper», fija al bajar
        A.evaluate("for (let i = 0; i < 25; i++) db.papers.push(NEWF({...structuredClone(db.papers[1]), id: 'z' + i, title: 'Relleno ' + i})); render()"); A.wait_for_timeout(200)
        A.mouse.move(700, 500); A.mouse.wheel(0, 1500); A.wait_for_timeout(300)
        eq('v40.62: la cabecera se queda arriba al bajar (de serie), con la barra lateral y el panel debajo', A.evaluate("[Math.round($('header').getBoundingClientRect().top), Math.round($('#side').getBoundingClientRect().top) >= Math.round($('header').getBoundingClientRect().bottom) - 1]"), [0, True])
        A.evaluate("setCfg('stickyBar', false)"); A.wait_for_timeout(200)
        eq('…y con el ajuste quitado, se va con la lista', A.evaluate("$('header').getBoundingClientRect().bottom <= 0"), True)
        A.evaluate("setCfg('stickyBar', true); scrollTo(0, 0)")
        # ---------- archivo: also y tags se limpian al abrir
        eq('al abrir un archivo: secciones de arriba y etiquetas de notas, limpias', A.evaluate("""(() => { const d = validate({papers: [{id: 'x', title: 'X', authors: ['Pérez, Ana'], notes: [{id: 'a', sectionId: 's1', content: 'c', also: 'mal', tags: ['  uno ', 'UNO', 3, '', 'dos']}]}], tags: [], sections: [{id: 's1', name: 'S'}]}); const n = d.papers[0].notes[0]; return [n.also ?? null, n.tags]; })()"""), [None, ['uno', 'dos']])
        eq('sin errores', errs, [])
    finally:
        srv.terminate(); b.close()
print(f'{n - fail}/{n} pruebas de la v40.61 OK')
sys.exit(1 if fail else 0)

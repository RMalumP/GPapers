# Pruebas de protección de datos (v0.55, Chromium): textos con «<» y «>», archivos y subrayados de los PDF (cambiarlos, fusionar duplicados, quitarlos con
# una copia en otro proyecto), las preguntas de borrar, borrar los datos de este navegador, la limpieza diaria, el autoguardado sin permiso y, con el Drive
# simulado de drive_falso.py, los avisos de error, la carpeta de un proyecto que cambia de nombre y dos dispositivos que rehacen a la vez la copia completa.
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

from drive_falso import *   # Drive simulado (STORE, CALLS, drive, GOOGLE, names)
PORT = 8813
P = """(id, o = {}) => NEWF({id, title: 'T ' + id, authors: ['García, Ana'], year: 2020, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {},
  related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', history: [], ...o})"""
SETUP = f"""window.P = {P}; window.PDF = (name, t = name) => new File(['%PDF-1.4 ' + t], name, {{type: 'application/pdf'}}); window.SUB = (id, t = 'x') => ({{id, k: 'hl', p: 0, q: [1, 1, 2, 2], c: '#ffd400', t, at: '2026-01-01', up: '2026-01-01'}});
  window.put = (k, v) => idb('readwrite', st => st.put(v, k)); window.get = k => idb('readonly', st => st.get(k)); window.keys = () => idb('readonly', st => st.getAllKeys());
  window.txt = async f => f ? (await f.text()).replace('%PDF-1.4 ', '') : null;
  window.set = L => {{ db.papers = L; db.trash = []; db.inbox = []; db.sections = [{{id: 's1', name: 'Uno', color: '#ff0000', tagIds: []}}]; UNDO.length = 0; lastSnap = snapDb(); render(); }}; docOffer = async () => {{}}; 0"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    def device(auto='accept', google=False, sync=None):
        c = b.new_context(locale='es-ES', viewport={'width': 1200, 'height': 800}, service_workers='block', permissions=['clipboard-read', 'clipboard-write'])
        c.route(lambda u: 'localhost' not in u, lambda r: r.fulfill(status=404, body='{}'))
        if google: c.add_init_script(GOOGLE); c.route('https://www.googleapis.com/**', drive)
        if sync: c.add_init_script(f"if (!localStorage.getItem('gp-sync') && !sessionStorage.getItem('x-gp')) {{ localStorage.setItem('gp-sync', JSON.stringify({json.dumps(sync)})); sessionStorage.setItem('x-gp', '1'); }}")
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
        if auto: p.add_init_script(f"window.ASK_AUTO = '{auto}'")
        p.goto(f'http://localhost:{PORT}/index.html'); p.wait_for_timeout(1200); p.evaluate(SETUP); return c, p
    def until(p, js):   # wait_for_function no sirve con la CSP de la aplicación
        for _ in range(60):
            try:
                if p.evaluate(js): return
            except Exception: pass   # la página se está recargando
            p.wait_for_timeout(100)
        eq('espera: ' + js, False, True)
    asks = lambda p: p.evaluate("window.__q = []; { const o = askDlg; askDlg = (m, b) => { __q.push(m); return o(m, b); }; } 0")
    try:
        # ---- Textos con «<» y «>» (A4)
        c, A = device()
        T = 'Con p < 0,05 y r > 0,3 los grupos difieren'
        A.evaluate("t => { set([P('a', {general: t, notes: [{id: 'n1', sectionId: 's1', content: t}, {id: 'n2', sectionId: 's1', content: 'Si a<b y c>d, **fin**'}]})]); openPaper('a'); tab = 'notes'; drawD(); }", T)
        eq('vista previa de una nota plegada: la frase entera', A.evaluate("[...document.querySelectorAll('#dlg .npv')].map(e => e.textContent)"), [T, 'Si a<b y c>d, fin'])
        A.evaluate("copyAsCite('note', 0)"); A.wait_for_timeout(300)
        eq('la nota copiada con su cita: la frase entera', A.evaluate("navigator.clipboard.readText()").startswith(T + ' ('), True)
        A.evaluate("$('#dlg').close(); pmCopyNotes('a')"); A.wait_for_timeout(200)
        eq('«Copiar notas» del menú de la tarjeta', A.evaluate("navigator.clipboard.readText()"), f'T a\n\nNotas generales\n{T}\n\nUno\n{T}\n\nUno\nSi a<b y c>d, fin')
        eq('al importar se quitan las etiquetas y no lo que hay entre «<» y «>»', A.evaluate("""[cleanText, absClean].map(f => ['H<sub>2</sub>O con <i>p</i> < 0.05 y r > 0.3', 'a<b y c>d', 'x &lt; 3 <mml:mi mathvariant="normal">k</mml:mi><br/>fin<!-- no -->', '<jats:p>Uno</jats:p>'].map(f))"""),
           [['H2O con p < 0.05 y r > 0.3', 'a<b y c>d', 'x < 3 kfin', 'Uno']] * 2)
        A4 = 'Effect with p < 0.05 and r > 0.3 found'
        eq('resúmenes de RIS, BibTeX y CSL-JSON, y títulos de CSL-JSON', A.evaluate("""t => [impParse('TY  - JOUR\\nTI  - Uno\\nAB  - ' + t + '\\nER  - \\n'), impParse('@article{x, title={Uno}, abstract={' + t + '}}'), parseCsl(JSON.stringify([{type: 'article-journal', title: t, abstract: '<p>' + t + '</p>'}]))].map(L => (L.refs || L)[0]).map(r => r.abs).concat(parseCsl(JSON.stringify([{type: 'book', title: t}]))[0].title)""", A4), [A4] * 4)
        for f, ini, fn in (('word/panel-documento.js', 'const mdPlain =', 'mdPlain'), ('navegador/extension/fuentes.js', 'const txtL =', 'txtL')):
            ln = next(l for l in (folder / f).read_text(encoding='utf-8').splitlines() if l.startswith(ini))
            eq(f'{f}: la frase entera', A.evaluate("([l, f, t]) => (0, eval)(`(() => { ${l}\\n return ${f}; })()`)(t)", [ln, fn, T]), T)

        # ---- Otro archivo en un hueco con subrayados (A5)
        asks(A); PICK = "file => { docPick = async () => ({file: PDF(file)}); return pdfPick(1); }"
        A.evaluate("set([P('a', {pdf: {name: 'uno.pdf', page: 4, ann: [SUB('h1'), SUB('h2')]}})]); PDF_FILES.set('a', PDF('uno.pdf')); openPaper('a')")
        A.evaluate("ASK_AUTO = 'dismiss'"); A.evaluate(PICK, 'otro.pdf')
        eq('con subrayados pregunta, y al cancelar no cambia nada', A.evaluate("(async () => [__q.length, /2 anotaciones, que se perderán/.test(__q[0]), D.pdf.name, D.pdf.ann.length, await txt(PDF_FILES.get('a')), await txt(await pdfKept('a'))])()"), [1, True, 'uno.pdf', 2, 'uno.pdf', None])
        A.evaluate(PICK, 'uno.pdf')
        eq('el mismo archivo (movido) no pregunta y conserva los subrayados', A.evaluate("[__q.length, D.pdf.ann.length, D.pdf.page]"), [1, 2, 4])
        A.evaluate("docDraft(PDF('soltado.pdf'), null, 1)")
        eq('soltar otro archivo en ese hueco también pregunta', A.evaluate("[__q.length, D.pdf.name]"), [2, 'uno.pdf'])
        A.evaluate("ASK_AUTO = 'accept'"); A.evaluate(PICK, 'otro.pdf')
        eq('al aceptar, el archivo nuevo sin los subrayados', A.evaluate("(async () => [D.pdf, await txt(PDF_FILES.get('a'))])()"), [{'name': 'otro.pdf', 'page': 4}, 'otro.pdf'])
        A.evaluate("D.pdf.ann = null; __q.length = 0"); A.evaluate(PICK, 'tres.pdf'); eq('sin subrayados no pregunta', A.evaluate("[__q.length, D.pdf.name]"), [0, 'tres.pdf']); A.evaluate("$('#dlg').close()")

        # ---- Fusionar duplicados (A6)
        SH = lambda k: f"{{name: 'web {k}', key: '{k}', pj: 'main', url: '', at: ''}}"
        A.evaluate(f"""(async () => {{ set([P('k', {{doi: '10.1/x', pdf: {{name: 'k.pdf', ann: [SUB('hk')]}}, shots: [{SH('aaaa1')}]}}), P('q', {{doi: '10.1/x', pdf: {{name: 'q.pdf', ann: [SUB('hq', 'suyo')], page: 3}}, shots: [{SH('aaaa1')}, {SH('bbbb1')}]}})]);
          PDF_FILES.clear(); await put('pdfb:k', PDF('k.pdf')); await put('pdfb:q', PDF('q.pdf')); await put('pdfb:k~2', PDF('viejo.pdf')); __q.length = 0; dpOpen(); }})()"""); A.wait_for_timeout(200)
        A.click('#dp button:has-text("Quedarme con este")'); A.wait_for_timeout(400)
        eq('el PDF del descartado pasa al hueco libre, con sus subrayados; las capturas se juntan', A.evaluate("(p => [db.papers.length, p.pdf.name, p.pdf.ann.map(a => a.id), p.pdf2?.name, p.pdf2?.ann.map(a => a.id), p.pdf2?.page, p.shots.map(s => s.key), __q.length])(db.papers[0])"), [1, 'k.pdf', ['hk'], 'q.pdf', ['hq'], 3, ['aaaa1', 'bbbb1'], 0])
        eq('y se abre su archivo, no uno antiguo de ese hueco', A.evaluate("(async () => txt(await pdfFile('k~2', db.papers[0].pdf2, false)))()"), 'q.pdf')
        eq('un aviso con «Deshacer», a la vista en la ventana', A.evaluate("[$('#dp').contains($('#toast')), $('#toast').getClientRects().length > 0, /Deshacer/.test($('#toast').textContent)]"), [True, True, True])
        A.click('#toast button:has-text("Deshacer")'); A.wait_for_timeout(300)
        eq('deshacer devuelve los dos papers', A.evaluate("[db.papers.map(p => p.id).sort(), !!db.papers.find(p => p.id === 'k').pdf2, document.querySelectorAll('#dp .irow').length]"), [['k', 'q'], False, 2])
        A.evaluate("db.papers.find(p => p.id === 'k').pdf2 = {name: 'k2.pdf'}; db.papers.find(p => p.id === 'k').pdf3 = {name: 'k3.pdf'}; ASK_AUTO = 'dismiss'; dpMerge('k', ['k', 'q'])"); A.wait_for_timeout(200)
        eq('con los tres huecos ocupados lo dice antes; al cancelar no fusiona', A.evaluate("[__q.length, __q[0]?.includes('q.pdf'), db.papers.length]"), [1, True, 2])
        A.evaluate("ASK_AUTO = 'accept'; dpMerge('k', ['k', 'q'])"); A.wait_for_timeout(200)
        eq('y al aceptar, sí', A.evaluate("[db.papers.length, db.papers[0].pdf2.name, db.trash[0].paper.pdf.name]"), [1, 'k2.pdf', 'q.pdf'])
        A.evaluate("set([P('k', {doi: '10.1/x', pdf: {name: 'art.pdf'}}), P('q', {doi: '10.1/x', pdf: {name: 'art.pdf'}})]); dpMerge('k', ['k', 'q'])"); A.wait_for_timeout(200)
        eq('el mismo archivo en los dos, sin subrayados: no se repite', A.evaluate("[db.papers[0].pdf.name, db.papers[0].pdf2 ?? null]"), ['art.pdf', None]); A.evaluate("$('#dp').close()")

        # ---- Quitar un PDF que también usa la copia de otro proyecto (A7)
        A.evaluate("""(async () => { set([P('a', {pdf: {name: 'uno.pdf', ann: [SUB('h1')]}})]); PDF_FILES.clear(); await put('pdfb:a', PDF('uno.pdf')); recFlush();
          PJ.list.push({id: 'otro', name: 'Otro', n: 1}); await put('proj:otro', {v: 1, json: JSON.stringify({...db, papers: [P('a', {pdf: {name: 'uno.pdf'}})]}), at: ''}); openPaper('a'); await pdfClear(1); commit(); })()"""); A.wait_for_timeout(400)
        eq('al quitarlo y guardar, el archivo sigue (lo usa el otro proyecto)', A.evaluate("(async () => [db.papers[0].pdf ?? null, await txt(await pdfKept('a'))])()"), [None, 'uno.pdf'])
        A.evaluate("undo()"); eq('Ctrl+Z devuelve el enlace y el archivo se abre', A.evaluate("(async () => txt(await pdfFile('a', db.papers[0].pdf, false)))()"), 'uno.pdf'); A.evaluate("redo()")
        A.evaluate("pdfGc()"); eq('la limpieza no lo borra mientras lo use otro proyecto', A.evaluate("(async () => txt(await pdfKept('a')))()"), 'uno.pdf')
        A.evaluate("(async () => { await put('pdf:a', {viejo: 1}); await put('pdfb:in-i1', PDF('bandeja.pdf')); db.inbox = [{id: 'i1', name: 'bandeja.pdf', at: '', up: ''}]; inboxAssign('i1'); await ibpGo('i1', 'a'); })()"); A.wait_for_timeout(300)
        eq('un PDF de la bandeja en ese hueco: se abre el suyo, no el que se quitó', A.evaluate("(async () => [db.papers[0].pdf.name, await txt(await pdfFile('a', db.papers[0].pdf, false)), await get('pdf:a') ?? null])()"), ['bandeja.pdf', 'bandeja.pdf', None])
        A.evaluate("(async () => { await put('pdf:a', {viejo: 1}); openPaper('a'); await pdfClear(1); commit(); openPaper('a'); await docDraft(PDF('pegado.pdf'), null, 1); commit(); })()"); A.wait_for_timeout(400)
        eq('un PDF pegado en ese hueco: sin el enlace del anterior', A.evaluate("(async () => [db.papers[0].pdf.name, await get('pdf:a') ?? null, await txt(await pdfKept('a'))])()"), ['pegado.pdf', None, 'pegado.pdf'])

        # ---- Limpieza diaria y espacio usado (B24)
        A.evaluate(f"""(async () => {{ set([P('a', {{pdf: {{name: 'uno.pdf'}}, shots: [{SH('aaaa1')}]}})]); db.trash = [{{paper: P('t', {{shots: [{SH('tttt1')}]}}), at: new Date().toISOString(), by: []}}]; db.inbox = [{{id: 'i1', name: 'b.pdf', at: '', up: ''}}];
          for (const k of ['pdfocr:a', 'pdfocr:in-i1', 'pdfocr:z', 'lcbib:a', 'lcbib:a~2', 'lcbib:z', 'lcbib:z~2', 'shotb:aaaa1.png', 'shotb:tttt1.html', 'shotb:zzzz1.png', 'shCache:otro', 'shCache:zz', 'shHist:otro', 'shHist:zz']) await put(k, {{v: 1}}); await pdfGc(); }})()""")
        eq('se limpia lo que ya no usa ningún proyecto y se queda lo demás', A.evaluate("(async () => (await keys()).filter(k => /^(pdfocr|lcbib|shotb|shCache|shHist):/.test(k)).sort())()"), ['lcbib:a', 'lcbib:a~2', 'pdfocr:a', 'pdfocr:in-i1', 'shCache:otro', 'shHist:otro', 'shotb:aaaa1.png', 'shotb:tttt1.html'])
        A.evaluate("(async () => { await put('proj:roto', {v: 1, json: '{'}); await put('pdfocr:z', {v: 1}); await pdfGc(); })()"); eq('con una copia ilegible no se borra nada', A.evaluate("(async () => (await keys()).includes('pdfocr:z'))()"), True)
        A.evaluate("(async () => { await stoScan(); const d = document.createElement('div'); d.id = 'stoT'; d.innerHTML = stoHTML(); document.body.append(d); })()"); A.wait_for_timeout(200)
        eq('Configuración → Datos enseña el texto reconocido y las capturas', A.evaluate("(t => ['Texto reconocido (OCR)', 'Capturas de páginas web'].map(x => t.includes(x)))($('#stoT').textContent)"), [True, True])

        # ---- Autoguardado del archivo sin permiso (C24)
        A.evaluate("""window.__h = {perm: 'prompt', req: 0, wr: 0, name: 'x.json', queryPermission: async () => __h.perm, requestPermission: async () => { __h.req++; if (!window.__clic) throw new DOMException('User activation is required to request permissions.', 'SecurityError'); return __h.perm = 'granted'; },
          createWritable: async () => ({write: async () => {}, close: async () => { __h.wr++; }})}; addEventListener('click', () => { window.__clic = 1; setTimeout(() => window.__clic = 0, 1000); }, true); __q.length = 0; handle = __h; auto = true; db.papers[0].title = 'c1'; markDirty(); 0"""); A.wait_for_timeout(1400)
        A.evaluate("db.papers[0].title = 'c2'; markDirty()"); A.wait_for_timeout(1400)
        eq('sin permiso, el temporizador no lo pide ni da error; un aviso con un botón', A.evaluate("[__h.req, __h.wr, __q.length, !!handle, auto, dirty, /Dar permiso/.test($('#toast').textContent) && !$('#toast').hidden]"), [0, 0, 0, True, True, True, True])
        A.click('#toast button:has-text("Dar permiso")'); A.wait_for_timeout(400)
        eq('al pulsarlo se pide y se guarda', A.evaluate("[__h.req, __h.wr, dirty]"), [1, 1, False])
        A.evaluate("db.papers[0].title = 'c3'; markDirty()"); A.wait_for_timeout(1400); eq('y el autoguardado sigue solo', A.evaluate("[__h.req, __h.wr, dirty]"), [1, 2, False])
        A.evaluate("handle = null; auto = false"); c.close()

        # ---- Preguntas de borrar (A8)
        c, A = device(auto=None)
        A.evaluate("set([P('a', {sectionIds: ['s1'], notes: [{id: 'n1', sectionId: 's1', content: 'x'}]})]); db.sections.push({id: 's2', name: 'Dos', color: '#00ff00', tagIds: []}); db.tags = [{id: 't1', name: 'E', color: '#000000'}, {id: 't2', name: 'F', color: '#000000'}]; openMg('sections')")
        ask = lambda js: (A.evaluate(f"void ({js}); 0"), A.wait_for_selector('dialog.ask[open]'), A.evaluate("[document.activeElement.textContent, $('dialog.ask .danger')?.textContent]"), A.keyboard.press('Enter'), A.wait_for_timeout(150))[2]
        eq('eliminar una sección: «Cancelar» elegido y el botón rojo dice qué hace', ask("delM('s1')"), ['Cancelar', 'Eliminar sección'])
        eq('Intro no la borra', A.evaluate("[db.sections.length, db.papers[0].notes.length]"), [2, 1])
        eq('juntar secciones', ask("mgMerge('s1', 's2')"), ['Cancelar', 'Juntar'])
        A.evaluate("$('#mg').close(); openMg('tags')"); eq('eliminar una etiqueta', ask("delM('t1')"), ['Cancelar', 'Eliminar etiqueta'])
        A.evaluate("db.orders = [{id: 'o1', name: 'O', of: 'tags', fmt: 'num'}]; MGO = 'o1'"); eq('borrar una clasificación', ask("mgOrdDel()"), ['Cancelar', 'Borrar clasificación']); A.evaluate("$('#mg').close()")
        A.evaluate("FAV = [{name: 'V'}]; db.posSaves = [{id: 'p1', name: 'Q', manual: {}}]; PJ.list.push({id: 'otro', name: 'Otro'}); 0")
        eq('vista, posiciones, plantillas, proyecto y datos del navegador', [ask(x) for x in ("favDel(0)", "posDelAsk('p1')", "resetTpl()", "pjDel()", "forgetAppData()", "syWipe()")],
           [['Cancelar', 'Borrar vista'], ['Cancelar', 'Borrar posiciones'], ['Cancelar', 'Restablecer plantillas'], ['Cancelar', 'Borrar proyecto'], ['Cancelar', 'Borrar los datos'], ['Cancelar', 'Borrar de Google Drive']])
        A.evaluate("bkNow()"); A.wait_for_timeout(500)
        eq('restaurar y borrar una copia de seguridad (antes no preguntaba)', [ask("bkRestore(0)"), ask("bkDelete(0)"), A.evaluate("bkList().then(L => L.length)") >= 1], [['Cancelar', 'Restaurar copia'], ['Cancelar', 'Borrar copia'], True])
        A.evaluate("$('#bk').close(); void say('Hola')"); A.wait_for_selector('dialog.ask[open]'); eq('un aviso normal sigue con «Aceptar» elegido', A.evaluate("document.activeElement.textContent"), 'Aceptar'); A.keyboard.press('Enter'); c.close()

        # ---- Borrar los datos de este navegador (A10)
        c, A = device(google=True, sync={'on': True, 'auto': False, 'cid': '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com', 'who': 'yo@example.com', 'dev': 'aaa'})
        A.evaluate("(async () => { for (const k of ['pdftx:a', 'pdfocr:a', 'lcbib:a', 'shCache:x', 'shHist:x', 'shotb:x.png', 'wc:main', 'ty:main', 'tyDir', 'nueva:x']) await put(k, 'MARCA'); syTokPut('tok', 3600); localStorage.setItem('gp-vis-folder', 'f1'); localStorage.setItem('ajena', '1'); window.__antes = 1; })()")
        A.evaluate("void forgetAppData()"); until(A, "!window.__antes"); A.wait_for_timeout(1500)
        eq('no queda nada de antes, ni la cuenta de Google; lo que no es de GPaper no se toca', A.evaluate("""(async () => { const r = await new Promise(ok => { const q = indexedDB.open('gestor-papers', 1); q.onsuccess = () => { const s = q.result.transaction('k').objectStore('k').getAll(); s.onsuccess = () => ok(s.result); }; });
          return [r.filter(v => v === 'MARCA').length, syOn(), syP().who ?? null, localStorage.getItem('gp-sync-token'), localStorage.getItem('gp-vis-folder'), localStorage.getItem('ajena')]; })()"""), [0, False, None, None, None, '1']); c.close()

        # ---- Google Drive: avisos de error (B23)
        c, A = device()
        eq('«red» solo como palabra suelta', A.evaluate("['red', 'Failed to fetch', 'interaction_required', 'token expired', 'shared'].map(m => syErr(Error(m)).startsWith('No hay conexión'))"), [True, True, False, False, False]); c.close()

        # ---- Un proyecto que cambia de nombre: su carpeta de Drive también (C22)
        S = {'on': True, 'auto': False, 'cid': '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com', 'fileScope': True}
        c, A = device(google=True, sync={**S, 'dev': 'aaa'}); fold = lambda: sorted(f['name'] for f in STORE.values() if f.get('mime') == 'application/vnd.google-apps.folder')
        A.evaluate("PJ.list = [{id: 'main', name: 'Tesis'}, {id: 'dos', name: 'Dos'}]; syTokPut('tok', 3600)")
        f1 = A.evaluate("syVisPj('tok', 'main')"); f2 = A.evaluate("PJ.list[0].name = 'Tesis nueva', VIS_SUB.clear(), syVisPj('tok', 'main')")
        eq('la misma carpeta, con el nombre nuevo', [f1 == f2, fold()], [True, ['GPapers', 'Tesis nueva']])
        STORE[f1]['name'] = 'A mi gusto'; f3 = A.evaluate("PJ.list[0].name = 'Tercera', VIS_SUB.clear(), syVisPj('tok', 'main')")
        eq('si le cambiaste tú el nombre en Drive, se respeta', [f3 == f1, fold()], [True, ['A mi gusto', 'GPapers']])
        STORE.pop(f1); f4 = A.evaluate("VIS_SUB.clear(), syVisPj('tok', 'main')"); eq('si la borraste, se crea otra', [f4 != f1, fold()], [True, ['GPapers', 'Tercera']])
        A.evaluate("PJ.list[1].name = VIS_SHARED, syVisPj('tok', 'dos')"); A.evaluate("PJ.list[1].name = 'Cuatro', VIS_SUB.clear(), syVisPj('tok', 'dos')")
        eq('la de los proyectos compartidos nunca cambia de nombre', fold(), ['Cuatro', 'GPapers', 'Proyectos compartidos', 'Tercera']); c.close()

        # ---- Dos dispositivos rehacen a la vez la copia completa (C23)
        for k in list(STORE): STORE.pop(k)
        S.pop('fileScope'); cA, A = device(google=True, sync={**S, 'dev': 'aaa'}); cB, B = device(google=True, sync={**S, 'dev': 'bbb'})
        run = "syRun(false).then(r => !!r?.again)"
        for p in (A, B): p.evaluate("syTokPut('tok', 3600); 0")
        A.evaluate("set([P('a')]); markDirty()"); A.evaluate("syRun(false)"); B.evaluate("db.papers = []; db.trash = []; 0"); B.evaluate("syRun(false)"); B.wait_for_timeout(300)
        eq('los dos parten de lo mismo', B.evaluate("db.papers.map(p => p.id)"), ['a'])
        A.evaluate("clearTimeout(SY.tm); SY_CFG.maxDeltas = 0; db.papers.push(P('deA')); markDirty()"); B.evaluate("clearTimeout(SY.tm); SY_CFG.maxDeltas = 0; db.papers.push(P('deB')); markDirty()")
        B.evaluate("{ window.__pasa = new Promise(r => window.__sigue = r); const l = syRemote; syRemote = async (...a) => { const r = await l(...a); window.__leido = 1; await __pasa; return r; }; } window.__r = syRun(false); 0"); until(B, "!!window.__leido")
        A.evaluate("syRun(false)"); B.evaluate("__sigue()"); B.evaluate("__r"); B.evaluate("clearTimeout(SY.tm); syRun(false)"); A.evaluate("clearTimeout(SY.tm); syRun(false)")
        eq('no se pierde lo de ninguno', [sorted(p.evaluate("db.papers.map(p => p.id)")) for p in (A, B)], [['a', 'deA', 'deB']] * 2)
        cA.close(); cB.close()
        eq('sin errores de JavaScript', errs, [])
    finally: srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

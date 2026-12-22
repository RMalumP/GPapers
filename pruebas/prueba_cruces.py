# Pruebas de los cruces entre funciones (Chromium): el editor abierto mientras se cambia lo mismo desde la ficha, los duplicados, el gestor,
# «Completar datos» o la tabla de revisión; y los textos con «<» y «>» en todas las salidas.
import sys, json, os, pathlib
from urllib.parse import quote
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { if ($('#dlg').open) $('#dlg').close(); document.querySelectorAll('dialog:modal').forEach(d => d.close()); ctxClose(); db.papers.length = 0; db.trash.length = 0; db.sections.length = 0; db.tags.length = 0;
  db.tags.push({id: 't1', name: 'Uno', color: '#2457c5', tagIds: []}); db.sections.push({id: 's1', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 's2', name: 'Método', color: '#1f7a4d', tagIds: []});
  const P = o => NEWF({id: o.id, title: '', alias: '', sortKey: '', authors: [], year: '', venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2020-01-01T00:00:00.000Z', modified: '2020-01-01T00:00:00.000Z', ...o});
  db.papers.push(P({id: 'a1', title: 'Paper uno', authors: ['Uno, Ana'], year: 2015, sectionIds: ['s1'], notes: [{id: 'n1', sectionId: 's1', content: 'Con p < 0,05 y r > 0,3 los grupos difieren'}], pdf: {name: 'uno.pdf'}, pdf2: {name: 'dos.pdf'}, pdf3: {name: 'tres.pdf', ann: [{id: 'x1', k: 'hl', p: 1, t: 'primero', q: [0, 0, 1, 1]}]}}),
    P({id: 'a2', title: 'Paper dos', authors: ['Dos, Eva'], year: 2016}), P({id: 'a3', title: 'Paper dos', authors: ['Dos, Eva'], year: 2016, pdf: {name: 'otro.pdf'}}));
  UNDO.length = 0; REDO.length = 0; lastSnap = snapDb(); F.sorts = [{k: 'title', d: 1}]; SEL.clear(); KCUR = ''; if (!RP.on) rpToggle(true); RP.id = 'a1'; render(); rpShow(); rpDraw(true); }"""
P = "db.papers.find(p => p.id === 'a1')"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); ctx = b.new_context(locale='es-ES', viewport={'width': 1440, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(400)
    def ev(js, *a): r = pg.evaluate(js, *a); pg.wait_for_timeout(80); return r
    def seed(): ev(SEED)
    def edit(i='a1'): ev(f"rpEdit('{i}')")
    save = "$('#dlg').open && commit()"
    # ---- el tercer PDF, igual que los otros dos
    seed(); edit(); ev(f"D.pdf3.ann.push({{id: 'x2', k: 'hl', p: 2, t: 'del borrador', q: [0, 0, 1, 1]}}); {P}.pdf3.ann.push({{id: 'x3', k: 'hl', p: 3, t: 'del visor', q: [0, 0, 1, 1]}}); commit()")
    eq('tercer PDF: los subrayados de los dos lados se juntan', ev(f"{P}.pdf3.ann.map(a => a.id).sort()"), ['x1', 'x2', 'x3'])
    seed(); ev("openPaper()"); eq('un paper nuevo con solo un tercer PDF no se da por vacío', ev("(D.pdf3 = {name: 'x.pdf'}, dBlank())"), False); ev("delete D.pdf3; $('#dlg').close()")
    # ---- la ficha y el editor a la vez
    seed(); edit(); ev("put(D, 'general', 'Mías'); rpGo('info'); rpShow(); rpDraw(true); rpEd('accessed')"); ev("$('#rpEdI').value = '2020-02-03'; rpEdOk()"); ev("commit()")
    eq('dato de la ficha con el editor abierto: quedan los dos', ev(f"[{P}.accessed, {P}.general]"), ['2020-02-03', 'Mías'])
    seed(); ev(f"{P}.url = 'www.boe.es/x'; rpDraw(true)"); edit(); ev("put(D, 'title', 'T'); DATA_FOLD.add('links'); commit()")
    eq('URL sin «http»: al guardar, el editor lleva a su campo', ev("[$('#dlg').open, document.activeElement?.dataset.k]"), [True, 'url']); ev("put(D, 'url', ''); commit()")
    # ---- quitar un PDF desde la ficha con el editor abierto
    seed(); edit(); ev("put(D, 'title', 'T')"); ev("docDel('a1', 3)"); ev(save)
    eq('PDF quitado en la ficha: no vuelve al guardar el editor', ev(f"[{P}.title, {P}.pdf3 || null]"), ['T', None])
    # ---- fusionar duplicados
    seed(); edit('a2'); ev("put(D, 'general', 'Escrito')"); ev("dpMerge('a2', ['a2', 'a3'])"); ev(save)
    eq('fusionar con el que se queda abierto: su texto y el PDF del otro', ev("(p => [p.general, p.pdf?.name, db.papers.length])(db.papers.find(p => p.id === 'a2'))"), ['Escrito', 'otro.pdf', 2])
    seed(); edit('a3'); ev("put(D, 'general', 'Escrito')"); ev("dpMerge('a2', ['a2', 'a3'])")
    eq('fusionar con el que se va abierto: lo escrito pasa y el editor se cierra', ev("[db.papers.find(p => p.id === 'a2').general, $('#dlg').open, db.papers.length]"), ['Escrito', False, 2])
    # ---- borrar una sección con el editor abierto
    seed(); edit(); ev("put(D, 'title', 'T'); MG = 'sections'"); ev("delM('s1')"); ev(save)
    eq('sección borrada en el gestor: no vuelve al guardar', ev(f"[{P}.title, {P}.sectionIds, {P}.notes.length]"), ['T', [], 0])
    # ---- completar datos con el editor abierto
    seed(); edit(); ev("put(D, 'general', 'Mías'); MF = {g: 9, kind: 'fill', L: [{id: 'a1', r: {venue: 'Revista X', authors: [], title: 'x'}, ks: [{k: 'venue', on: true}]}]}; mfGo()"); ev(save)
    eq('completar datos: quedan el dato y lo escrito', ev(f"[{P}.venue, {P}.general, {P}.modified > '2021']"), ['Revista X', 'Mías', True])
    # ---- la tabla de revisión con el editor abierto
    seed(); edit('a2'); ev("put(D, 'general', 'Mías'); rvtOpen('all')"); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    eq('Esc cierra la tabla y no el editor del panel', ev("[$('#rvt').open, $('#dlg').open]"), [False, True])
    ev("rvtOpen('all')"); ev("rvtEdit('a1', 'n1')"); pg.wait_for_timeout(300)
    eq('✎ de la tabla: guarda el editor abierto y pasa al otro paper', ev("[db.papers.find(p => p.id === 'a2').general, D.id]"), ['Mías', 'a1'])
    # ---- textos con «<» y «>» en todas las salidas
    seed(); T = 'p < 0,05 y r > 0,3'; ev("RVT.scope = 'all'")
    eq('«<» en el CSV de la tabla de revisión', ev("t => [rvtCsv().includes(t), rvtData().rows.length]", T), [True, 1])
    eq('«<» en el CSV de la lista', ev("t => csvText(exRows(db.papers, {...ex(), notes: true})).includes(t)", T), True)
    ev("rvtOpen('all')"); eq('«<» en la ventana de la tabla', ev("t => $('#rvt td').textContent.includes(t)", T), True); ev("$('#rvt').close()")
    eq('«<» en la ficha', ev("t => $('#rpIn').textContent.includes(t)", T), True)
    # ---- etiquetas, cita y clave de la ficha
    seed(); ev("db.tags.push({id: 'tz', name: 'Zeta', color: '#3366cc'}); rpPick('a1')"); edit(); ev("put(D, 'general', 'Mías'); rpGo('info'); rpShow(); rpTagEd(true); rpTagT('tz')"); ev("commit()")
    eq('etiqueta puesta en la ficha con el editor abierto: quedan las dos cosas', ev(f"[{P}.tagIds.includes('tz'), {P}.general, {P}.modified > '2021']"), [True, 'Mías', True])
    seed(); ev("rpPick('a1'); window.CT0 = copyText; window.CH0 = copyRich; copyText = async () => false; copyRich = async () => false")
    for k in ('cite', 'key'):
        ev(f"rpCopy('{k}')"); eq(f'ficha, copiar {k}: si falla, no dice «copiada»', ev("[document.body.textContent.includes('No se pudo copiar.'), /copiada[.:]/.test($('#toast')?.textContent || '')]"), [True, False])
    ev("copyText = CT0; copyRich = CH0; localStorage.setItem('gp-vw-sz', JSON.stringify({[pdfKey('a1', 3)]: {n: 30}}))"); ev(f"{P}.pdf3.page = 12; rpDraw(true)")
    eq('tercer PDF en la ficha: por dónde vas y «Seguir»', ev("(t => [t.includes('p. 12 de 30'), t.includes('Seguir')])($('#rpIn .rpdcs').textContent)"), [True, True])
    eq('cita de la tarjeta en otro estilo: la función compartida sigue bien', ev("(async () => { let r; const o = copyRich; copyRich = async (h, t) => (r = t, true); await copyCardCite('a1', null, 'ieee'); copyRich = o; return r === citeTxt(cite(db.papers.find(p => p.id === 'a1'), {...ex(), style: 'ieee'})); })()"), True)
    # ---- el PDF en una pestaña nueva: el tercero y la página
    seed(); ev("window.URLS = []; window.OP0 = window.open; window.open = u => (URLS.push(JSON.parse(new URL(u, 'https://x.y/').searchParams.get('vw'))), true); 0"); ev("(async () => { VW.pgNext = 7; await vwTabOpen({kind: 'paper', id: 'a1', n: 3}, new File(['x'], 'c.pdf')); })()")
    u = ev("URLS[0]"); q = ctx.new_page(); lee = lambda o: (q.goto('file://' + str(folder / 'index.html') + '?vw=' + quote(json.dumps(o))), q.evaluate("[VW_TAB.n, VW_TAB.pg, VW_TAB.app]"))[1]
    eq('pestaña nueva desde la app: el tercer PDF, su página y no «citada en Word»', lee(u), [3, 7, True]); del u['app']
    eq('… y desde Word sí', lee(u), [3, 7, False]); q.close(); ev("window.open = OP0")
    eq('sin errores de JavaScript', errs, []); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

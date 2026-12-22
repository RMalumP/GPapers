# Pruebas del guardado en el editor (Chromium): lo cambiado fuera con el editor abierto, PDF soltados, papers borrados, formas de cerrar, menús con el teclado
# y fecha de modificación de los cambios rápidos.
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
shots = os.environ.get('SHOTS')   # carpeta opcional para guardar capturas
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { if ($('#dlg').open) $('#dlg').close(); ctxClose(); db.papers.length = 0; db.trash.length = 0; db.sections.length = 0; db.tags.length = 0; db.bibSecs = [{id: 'b1', name: 'Primarias'}]; db.settings.bibSecs = true;
  db.tags.push({id: 't1', name: 'Uno', color: '#2457c5', tagIds: []}, {id: 't2', name: 'Dos', color: '#c25b0a', tagIds: []}); db.sections.push({id: 's1', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 's2', name: 'Método', color: '#1f7a4d', tagIds: []});
  const P = o => NEWF({id: o.id, title: '', alias: '', sortKey: '', authors: [], year: '', venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2020-01-01T00:00:00.000Z', modified: '2020-01-01T00:00:00.000Z', ...o});
  db.papers.push(P({id: 'a1', title: 'Paper uno', authors: ['Uno, Ana'], year: 2015, sectionIds: ['s1'], notes: [{id: 'n1', sectionId: 's1', content: 'Nota inicial'}]}), P({id: 'a2', title: 'Paper dos', authors: ['Dos, Eva'], year: 2016}), P({id: 'a3', title: 'Paper tres', authors: ['Tres, Leo'], year: 2017}));
  UNDO.length = 0; REDO.length = 0; lastSnap = snapDb(); F.sorts = [{k: 'title', d: 1}]; SEL.clear(); KCUR = ''; if (!RP.on) rpToggle(true); RP.id = 'a1'; render(); rpShow(); rpDraw(true); }"""
P = "db.papers.find(p => p.id === 'a1')"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); ctx = b.new_context(locale='es-ES', viewport={'width': 1440, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept()); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(400)
    ev = pg.evaluate
    def seed(): ev(SEED); pg.wait_for_timeout(120)
    def shot(name):
        if shots: pg.wait_for_timeout(150); pg.screenshot(path=os.path.join(shots, name + '.png'))
    def edit(): ev("rpEdit('a1')"); pg.wait_for_timeout(80)
    # ---- A1: lo cambiado fuera con el editor abierto sigue ahí al guardar
    def out(name, js, read, want):
        seed(); edit(); ev("put(D, 'title', 'Título del editor')"); ev(js); pg.wait_for_timeout(60); ev("commit()"); pg.wait_for_timeout(80)
        eq('A1 ' + name, ev(f"[{P}.title, {read}]"), ['Título del editor', want])
    out('etiqueta desde la tabla', "TPK = 'a1'; tagPickT('t1')", P + '.tagIds', ['t1'])
    out('etiqueta arrastrada', "addTag('a1', 't1')", P + '.tagIds', ['t1'])
    out('sección al arrastrar', "movePaper('a1', 's1', 's2')", P + '.sectionIds', ['s2'])
    out('sección de bibliografía', "bibSetP('a1', 'b1')", P + '.bibIds', ['b1'])
    out('acciones en bloque', "SEL.add('a1'); bulkTag('t1', true); bulkRate(4); bulkSec('s2', true)", f"[{P}.tagIds, {P}.rating, {P}.sectionIds]", [['t1'], 4, ['s1', 's2']])
    out('menú de la tarjeta', "PM = 'a1'; pmRead('leido'); pmRate(3); pmSec('s2')", f"[{P}.reading, {P}.rating, {P}.sectionIds]", ['leido', 3, ['s1', 's2']])
    out('relación', "relLink('a1', 'a2', 'rel', {t: 'amplia'}); relLink('a1', 'a3', 'ref'); markDirty()", f"[{P}.related, {P}.refTo, Object.keys({P}.relMeta || {{}}), db.papers.find(p => p.id === 'a2').related]", [['a2'], ['a3'], ['r:a2'], ['a1']])
    out('relación quitada', "0", P + '.related', [])
    out('nota, etiqueta y sección de la extensión', "const p = " + P + "; p.notes.push({id: 'nx', sectionId: 's2', content: 'De la web'}); p.tagIds.push('t2'); p.sectionIds.push('s2'); markDirty()", f"[{P}.notes.map(x => x.id), {P}.tagIds, {P}.sectionIds]", [['n1', 'nx'], ['t2'], ['s1', 's2']])
    seed(); ev(f"{P}.shots = [{{name: 'x', key: 'k1'}}, {{name: 'y', key: 'k2'}}]"); edit(); ev("put(D, 'title', 'T'); shotDel('a1', 0); commit()")
    eq('A1 captura borrada', ev(P + '.shots.map(s => s.key)'), ['k2'])
    seed(); edit(); ev(f"toggleT('t1'); D.notes[0].content = 'Nota del editor'; {P}.tagIds.push('t2'); {P}.notes.push({{id: 'nx', sectionId: 's1', content: 'Fuera'}}); commit()")
    eq('A1 cambios en los dos lados: se juntan', ev(f"[[...{P}.tagIds].sort(), {P}.notes.map(x => x.content)]"), [['t1', 't2'], ['Nota del editor', 'Fuera']])
    seed(); edit(); ev("addTag('a1', 't1')"); on = ev("D.tagIds"); ev("toggleT('t1'); commit()")
    eq('A1 lo de fuera se ve en el editor y se puede quitar ahí', [on, ev(P + '.tagIds')], [['t1'], []])
    seed(); ev("addTag('a1', 't1')"); edit(); ev(f"put(D, 'title', 'T'); {P}.tagIds = []; commit()")
    eq('A1 una etiqueta quitada fuera no vuelve', ev(P + '.tagIds'), [])
    seed(); edit(); ev("put(D, 'title', 'Del editor'); put(D, 'general', 'Mías')"); ev("setRating('a1', 5)")
    eq('A1 al ponerse al día, el borrador no se pierde', ev("[D.title, D.general, D.rating]"), ['Del editor', 'Mías', 5])
    # ---- A2: el editor del panel no es una ventana abierta
    DROP = """async ([sel, name]) => { const el = $(sel), r = el.getBoundingClientRect(), dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4'], name, {type: 'application/pdf'}));
      for (const t of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(t, {bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 9, clientY: r.top + 9})); await new Promise(r => setTimeout(r, 400)); }"""
    seed(); edit(); ev(DROP, ['#list [data-id="a3"]', 'tres.pdf'])
    eq('A2 un PDF soltado en otra tarjeta va a su paper', ev("[D.pdf?.name || null, db.papers.find(p => p.id === 'a3').pdf?.name || null]"), [None, 'tres.pdf'])
    ev(DROP, ['#dlg .dh', 'uno.pdf']); eq('A2 y soltado en el editor, al del editor', ev("D.pdf?.name"), 'uno.pdf')
    ev("$('#dlg').close(); openPaper()") ; pg.wait_for_timeout(80); ev("RP.on && 0")
    ev("if (!$('#dlg').matches(':modal')) { $('#dlg').close(); $('#dlg').showModal(); }"); ev(DROP, ['#list [data-id="a2"]', 'otro.pdf'])
    eq('A2 en su ventana sigue yendo al borrador', ev("[D.pdf?.name, db.papers.find(p => p.id === 'a2').pdf || null]"), ['otro.pdf', None])
    seed(); edit(); eq('A2 no para la sincronización', ev("syBlocked()"), False)
    ev("openMg('tags')"); eq('A2 una ventana de verdad, sí', ev("syBlocked()"), True); ev("$('#mg').close()")
    ev("addTag('a1', 't1'); recFlush(); document.activeElement.blur()"); pg.keyboard.press('Control+z'); pg.wait_for_timeout(60)
    eq('A2 Ctrl+Z responde, y el editor se entera', ev(f"[{P}.tagIds, D.tagIds]"), [[], []])
    pg.keyboard.press('Control+k'); pg.wait_for_timeout(60); eq('A2 Ctrl+K responde', ev("$('#cmdk').open"), True); ev("$('#cmdk').close()")
    seed(); edit(); ev("document.activeElement.blur(); put(D, 'title', 'Mío'); const d = JSON.parse(JSON.stringify(db)); Object.assign(d.papers.find(p => p.id === 'a1'), {year: 1999, tagIds: ['t2']}); syApply(d)"); y = ev("[D.title, D.year, D.tagIds]"); ev("commit()")
    eq('A2 lo que llega de Drive con el editor abierto se junta', [y, ev(f"[{P}.title, {P}.year, {P}.tagIds]")], [['Mío', 1999, ['t2']], ['Mío', 1999, ['t2']]])
    # ---- A3: borrar un paper con su editor abierto
    seed(); edit(); ev("put(D, 'title', 'Último título'); delPaper('a1')"); pg.wait_for_timeout(100)
    eq('A3 al borrarlo se cierra el editor, con lo escrito guardado', ev("[$('#dlg').open, db.papers.length, db.trash.map(t => t.paper.title)]"), [False, 2, ['Último título']])
    ev("undo()"); eq('A3 y «Deshacer» lo devuelve con lo escrito', ev(f"[{P}?.title, db.papers.length, db.trash.length]"), ['Último título', 3, 0])
    GONE = "const i = db.papers.findIndex(p => p.id === 'a1'); db.trash.push({paper: db.papers[i], at: new Date().toISOString(), by: []}); db.papers.splice(i, 1); markDirty(); render()"   # como al llegar de otro dispositivo
    seed(); edit(); ev("put(D, 'title', 'Mío')"); ev(GONE); ev("commit()"); pg.wait_for_timeout(200)
    eq('A3 borrado en otro dispositivo: «Recuperar» lo deja una sola vez', ev("[$('#dlg').open, db.papers.filter(p => p.id === 'a1').map(p => p.title), db.trash.length]"), [False, ['Mío'], 0])
    seed(); ev("window.ASK_AUTO = 'dismiss'"); edit(); ev("put(D, 'title', 'Mío')"); ev(GONE); ev("commit()"); pg.wait_for_timeout(200)
    eq('A3 o se descarta el borrador', ev("[$('#dlg').open, db.papers.length, db.trash.length]"), [False, 2, 1]); ev("window.ASK_AUTO = 'accept'")
    # ---- A9: salir guarda; descartar es un botón, y se puede deshacer
    def win(): ev("RP.on && rpToggle(false); openPaper('a1')"); pg.wait_for_timeout(80)
    T = P + '.title'
    seed(); win(); ev("put(D, 'title', 'Con Esc')"); pg.keyboard.press('Escape'); pg.wait_for_timeout(80); eq('A9 ventana: Esc guarda', ev(f"[$('#dlg').open, {T}]"), [False, 'Con Esc'])
    seed(); win(); ev("put(D, 'title', 'Atrás'); const d = $('#dlg'); if (d.dispatchEvent(new Event('cancel', {cancelable: true}))) d.close()"); pg.wait_for_timeout(80); eq('A9 ventana: «atrás» guarda', ev(T), 'Atrás')
    seed(); win(); ev("put(D, 'title', 'Fuera')"); pg.mouse.click(5, 5); pg.wait_for_timeout(80); eq('A9 ventana: pulsar fuera guarda', ev(f"[$('#dlg').open, {T}]"), [False, 'Fuera'])
    for where, op in (('ventana', win), ('panel', edit)):
        seed(); op(); ev("put(D, 'title', 'No quiero')"); shot('editor_' + where); pg.click('#dlg .dh button:has-text("Descartar")'); pg.wait_for_timeout(100)
        eq(f'A9 {where}: «Descartar» no guarda', ev(f"[$('#dlg').open, {T}]"), [False, 'Paper uno'])
        shot('descartado_' + where); pg.click('#toast button:has-text("Deshacer")'); pg.wait_for_timeout(100)
        eq(f'A9 {where}: «Deshacer» devuelve el borrador', ev("[$('#dlg').open, D.title, $('#dlg').classList.contains('rpdock')]"), [True, 'No quiero', where == 'panel'])
        ev("commit()"); pg.wait_for_timeout(80); eq(f'A9 {where}: y se puede guardar', ev(T), 'No quiero')
    seed(); edit(); ev("$('#dlg input').focus()"); pg.keyboard.press('Escape'); pg.wait_for_timeout(80); eq('A9 cerrar sin cambios no cuenta como modificación', ev(f"[$('#dlg').open, {P}.modified, UNDO.length]"), [False, '2020-01-01T00:00:00.000Z', 0])
    seed(); ev("RP.on && rpToggle(false); openPaper()"); pg.wait_for_timeout(60); pg.keyboard.press('Escape'); pg.wait_for_timeout(60); eq('A9 un paper nuevo en blanco solo se cierra', ev("[$('#dlg').open, db.papers.length]"), [False, 3])
    seed(); edit(); ev("put(D, 'title', 'Antes de irme'); window.__ok = edLeave()"); eq('A9 cambiar de proyecto guarda antes', ev(f"[window.__ok, {T}]"), [True, 'Antes de irme'])
    # ---- B2: los menús, delante de la ventana
    seed(); edit(); ev("grOpen('a1')"); pg.wait_for_timeout(300)
    ev("ctxShow({preventDefault() {}, stopPropagation() {}, clientX: 300, clientY: 300}, '<button>Opción</button>')")
    eq('B2 el menú se cuelga de la ventana de delante y se puede pulsar', ev("(r => [$('#ctx').parentElement.id, !!document.elementFromPoint(r.left + 5, r.top + 5)?.closest('#ctx')])($('#ctx').getBoundingClientRect())"), ['gr', True]); ev("ctxClose(); $('#gr').close()")
    # ---- B3: menús con el teclado
    seed(); ev("RP.on || rpToggle(true)"); pg.wait_for_timeout(50); ev("$('#rpIn button[data-onclick^=\"rpMenu\"]').focus()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(60)
    eq('B3 con Intro sale junto al botón, con el foco en la primera opción', ev("(b => { const r = b.getBoundingClientRect(), m = $('#ctx').getBoundingClientRect(); return [Math.abs(m.top - r.bottom) < 12 || Math.abs(r.top - m.bottom) < 12, m.right > r.left - 5, document.activeElement === $('#ctx button')]; })($('#rpIn button[data-onclick^=\"rpMenu\"]'))"), [True, True, True]); shot('menu_teclado')
    pg.keyboard.press('ArrowDown'); a = ev("[...document.querySelectorAll('#ctx button')].indexOf(document.activeElement)"); pg.keyboard.press('End'); pg.keyboard.press('ArrowDown'); c = ev("[...document.querySelectorAll('#ctx button')].indexOf(document.activeElement)")
    eq('B3 las flechas lo recorren y dan la vuelta', [a, c], [1, 0])
    pg.keyboard.press('Escape'); eq('B3 Esc lo cierra y devuelve el foco', ev("[$('#ctx').hidden, document.activeElement?.dataset.onclick?.startsWith('rpMenu')]"), [True, True])
    seed(); ev("RP.on && rpToggle(false); openPaper('a1')"); pg.wait_for_timeout(60); ev("$('#dlg .ntb, #dlg .naddb button').focus()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(60); m = ev("!$('#ctx').hidden"); pg.keyboard.press('Escape'); pg.wait_for_timeout(60)
    eq('B3 en la ventana del editor, Esc cierra solo el menú', [m, ev("[$('#ctx').hidden, $('#dlg').open]")], [True, [True, True]])
    # ---- B8: los cambios rápidos cuentan como modificación
    for name, js in (('lectura', "cycleRead('a1')"), ('estrellas', "setRating('a1', 3)"), ('etiqueta en la tabla', "TPK = 'a1'; tagPickT('t1')"), ('etiqueta quitada', "delTagFrom('a1', 't1')"), ('etiqueta arrastrada', "addTag('a1', 't1')"), ('sección', "movePaper('a1', 's1', 's2')")):
        seed()
        if name == 'etiqueta quitada': ev(P + ".tagIds = ['t1']")
        ev(js); eq('B8 ' + name, ev(P + ".modified > '2021'"), True)
    eq('sin errores de JavaScript', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

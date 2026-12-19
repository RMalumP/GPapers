# Pruebas de v40.59: árbol de secciones de la barra lateral (como las colecciones de Zotero) y modo «Carpetas» de la barra.
# Elegir (clic, Ctrl+clic, «Todos», «Sin sección»), plegar, teclado, cambiar el nombre, crear, arrastrar secciones y papers (Alt: mover),
# menú del clic derecho y el modo Carpetas (dónde va cada bloque, qué se ve debajo, el separador y que en el móvil no se usa).
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { db.papers.length = 0; db.tags.length = 0; db.sections.length = 0; db.manual = {}; SEL.clear(); delete db.settings.secSub; db.settings.sbMode = 'classic';
  db.sections.push({id: 'sa', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 'sb', name: 'Métodos', color: '#c52457', tagIds: []},
    {id: 'sa1', name: 'Teorías', color: '#2457c5', tagIds: [], parentId: 'sa'}, {id: 'sa2', name: 'Recientes', color: '#2457c5', tagIds: [], parentId: 'sa'});
  const P = (id, t, secs) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2020, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: secs.length ? [{id: 'n' + id, sectionId: secs[0], content: 'nota ' + id}] : [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: secs});
  db.papers.push(P('p1', 'A uno', ['sa']), P('p2', 'B dos', ['sa1']), P('p3', 'C tres', ['sa2']), P('p4', 'D cuatro', ['sb']), P('p5', 'E cinco', []));
  ST.fold.clear(); ST.focus = ''; F.group = false; F.secs.clear(); F.noSec = false; F.sorts = [{k: 'title', d: 1}]; setView('cards'); sbModeApply(); render(); }"""
ids = "[...document.querySelectorAll('#list .card[data-id]')].map(c => c.dataset.id)"
rows = "[...document.querySelectorAll('#secF .str')].map(r => (r.dataset.sec || r.dataset.st) + (r.classList.contains('on') ? '*' : ''))"
tree = "secTree().map(x => '-'.repeat(x.d) + x.s.id)"
DRAG = """([src, dst, y, alt, type]) => { const a = document.querySelector(src), b = document.querySelector(dst), bx = b.getBoundingClientRect(), dt = new DataTransfer();
  if (type === 'paper') dt.setData('application/x-paper', JSON.stringify({id: a.dataset.id, from: ''}));
  else a.dispatchEvent(new DragEvent('dragstart', {dataTransfer: dt, bubbles: true}));
  const at = {dataTransfer: dt, bubbles: true, cancelable: true, clientX: bx.left + 20, clientY: bx.top + bx.height * y, altKey: !!alt};
  const o = new DragEvent('dragover', at); b.dispatchEvent(o); b.dispatchEvent(new DragEvent('drop', at));
  if (type !== 'paper') a.dispatchEvent(new DragEvent('dragend', {dataTransfer: dt, bubbles: true})); return o.defaultPrevented; }"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    c = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500); pg.evaluate(SEED); pg.wait_for_timeout(100)
    # ---------- elegir
    eq('el árbol: Todos, cada sección seguida de las suyas, Sin sección', pg.evaluate(rows), ['_all*', 'sa', 'sa1', 'sa2', 'sb', '_none'])
    eq('aria: un árbol con niveles', pg.evaluate("[$('#secF').getAttribute('role'), [...document.querySelectorAll('#secF .str')].map(r => r.getAttribute('aria-level'))]"), ['tree', ['1', '1', '2', '2', '1', '1']])
    pg.locator('#secF .str[data-sec=sa1] .stn').click(); pg.wait_for_timeout(100)
    eq('clic: solo esa sección', [pg.evaluate(rows), pg.evaluate(ids)], [['_all', 'sa', 'sa1*', 'sa2', 'sb', '_none'], ['p2']])
    pg.locator('#secF .str[data-sec=sb] .stn').click(modifiers=['Control']); pg.wait_for_timeout(100)
    eq('Ctrl+clic: añade otra', [pg.evaluate("[...F.secs]"), pg.evaluate(ids)], [['sa1', 'sb'], ['p2', 'p4']])
    pg.locator('#secF .str[data-sec=sa] .stn').click(); pg.wait_for_timeout(100)
    eq('clic en la madre: ella y sus subsecciones', [pg.evaluate("[...F.secs]"), pg.evaluate(ids)], [['sa'], ['p1', 'p2', 'p3']])
    pg.locator('#secF .str[data-st=_none]').click(); pg.wait_for_timeout(100)
    eq('«Sin sección»', [pg.evaluate(rows)[-1], pg.evaluate(ids)], ['_none*', ['p5']])
    pg.locator('#secF .str[data-st=_all]').click(); pg.wait_for_timeout(100)
    eq('«Todos los papers» quita el filtro', [pg.evaluate("[F.secs.size, F.noSec]"), len(pg.evaluate(ids))], [[0, False], 5])
    # ---------- plegar
    pg.locator('#secF .str[data-sec=sa] .stc').click(); pg.wait_for_timeout(100)
    eq('▾ pliega (y no elige)', [pg.evaluate(rows), pg.evaluate("$('#secF .str[data-sec=sa]').getAttribute('aria-expanded')"), pg.evaluate("F.secs.size")], [['_all*', 'sa', 'sb', '_none'], 'false', 0])
    eq('se recuerda en este dispositivo', pg.evaluate("JSON.parse(localStorage.getItem('gp-stfold'))"), ['sa'])
    pg.locator('#secF .str[data-sec=sa] .stc').click(); pg.wait_for_timeout(100)
    # ---------- teclado
    pg.locator('#secF .str[data-st=_all]').focus(); pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowLeft')
    eq('← pliega la sección con subsecciones', pg.evaluate(rows), ['_all*', 'sa', 'sb', '_none'])
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowRight')
    eq('→ despliega y luego baja a la primera subsección', [pg.evaluate(rows), pg.evaluate("document.activeElement.dataset.sec")], [['_all*', 'sa', 'sa1', 'sa2', 'sb', '_none'], 'sa1'])
    pg.keyboard.press('ArrowLeft')
    eq('← en una subsección: a su madre', pg.evaluate("document.activeElement.dataset.sec"), 'sa')
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    eq('Enter la elige y el foco sigue en ella', [pg.evaluate("[...F.secs]"), pg.evaluate("document.activeElement.dataset.sec")], [['sa1'], 'sa1'])
    pg.keyboard.press('F2'); pg.keyboard.type('Teoría clásica'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    eq('F2: cambiar el nombre ahí mismo', [pg.evaluate("secById('sa1').name"), pg.evaluate("document.activeElement.dataset.sec")], ['Teoría clásica', 'sa1'])
    pg.locator('#secF .str[data-sec=sb] .stn').dblclick(); pg.keyboard.type('XX'); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    eq('doble clic y Esc: no cambia', pg.evaluate("secById('sb').name"), 'Métodos')
    # ---------- crear
    pg.locator('#fs-sec .fh2 button[aria-label="Nueva sección"]').click(); pg.wait_for_timeout(100)
    eq('＋: una sección nueva, con el nombre listo para escribir', pg.evaluate("[document.activeElement.className, document.activeElement.value, db.sections.length]"), ['stin', 'Nueva sección', 5])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    eq('Esc en la recién creada: no se crea', pg.evaluate("db.sections.length"), 4)
    pg.evaluate("stNew('sb')"); pg.keyboard.type('Encuestas'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    nid = pg.evaluate("db.sections.at(-1).id")
    eq('subsección nueva dentro de Métodos', [pg.evaluate(tree), pg.evaluate("db.sections.at(-1).name")], [['sa', '-sa1', '-sa2', 'sb', '-' + nid], 'Encuestas'])
    # ---------- arrastrar secciones
    eq('soltar en medio de otra: dentro', pg.evaluate(DRAG, ['#secF .str[data-sec=sa2]', '#secF .str[data-sec=sb]', .5, False, 'sec']), True)
    eq('Recientes ahora está dentro de Métodos, al final', pg.evaluate(tree), ['sa', '-sa1', 'sb', '-' + nid, '-sa2'])
    pg.evaluate(DRAG, ['#secF .str[data-sec=sa2]', '#secF .str[data-sec=sa1]', .1, False, 'sec']); pg.wait_for_timeout(50)
    eq('soltar en el borde de arriba: delante, a su nivel', pg.evaluate(tree), ['sa', '-sa2', '-sa1', 'sb', '-' + nid])
    pg.evaluate(DRAG, ['#secF .str[data-sec=sb]', '#secF .str[data-sec=sa]', .9, False, 'sec']); pg.wait_for_timeout(50)
    eq('en el borde de abajo: detrás (aunque sea la madre)', pg.evaluate(tree)[:1] + pg.evaluate(tree)[-3:], ['sa', '-sa1', 'sb', '-' + nid])
    eq('no se puede soltar una sección dentro de una suya', pg.evaluate(DRAG, ['#secF .str[data-sec=sb]', f'#secF .str[data-sec="{nid}"]', .5, False, 'sec']), False)
    pg.wait_for_timeout(1700)   # Deshacer junta los cambios de menos de 1,5 s
    pg.evaluate(DRAG, ['#secF .str[data-sec=sa2]', '#secF .str[data-st=_all]', .5, False, 'sec']); pg.wait_for_timeout(50)
    eq('soltar en «Todos los papers»: al primer nivel', pg.evaluate("secParent('sa2')"), '')
    pg.evaluate("undo()"); pg.wait_for_timeout(100)
    eq('Deshacer', pg.evaluate("secParent('sa2')"), 'sa')
    # ---------- soltar papers
    pg.evaluate("F.secs.clear(); render()"); pg.wait_for_timeout(50)
    pg.evaluate(DRAG, ['#list .card[data-id=p5]', '#secF .str[data-sec=sa1] .stn', .5, False, 'paper']); pg.wait_for_timeout(50)
    eq('soltar un paper en una sección: se la pone', pg.evaluate("db.papers.find(p => p.id === 'p5').sectionIds"), ['sa1'])
    pg.evaluate(DRAG, ['#list .card[data-id=p5]', '#secF .str[data-sec=sb] .stn', .5, True, 'paper']); pg.wait_for_timeout(50)
    eq('con Alt: se mueve (sale de la que tenía)', [pg.evaluate("db.papers.find(p => p.id === 'p5').sectionIds"), pg.evaluate("db.papers.find(p => p.id === 'p5').notes.length")], [['sb'], 0])
    # ---------- menús
    pg.locator('#secF .str[data-sec=sa1]').click(button='right'); pg.wait_for_timeout(100)
    m = pg.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent.trim().replace(/\\s+/g, ' ') + (b.disabled ? ' (no)' : ''))")
    eq('clic derecho: lo que se puede hacer con la sección', m[:8], ['＋ Nueva subsección', '✏️ Cambiar el nombre F2', '🎨 Color…', '↑ Subir', '↓ Bajar (no)', '← Sacar un nivel', '→ Meter dentro de «Recientes»', '⤵ Juntar con…'])
    eq('y abajo, notas, Gestionar y Eliminar', m[8:], ['📄 Ver sus notas', '⊘ Ocultar…', '✎ Descripción y más… (Gestionar)', '🗑 Eliminar Supr'])
    pg.evaluate("ctxClose()")
    pg.locator('#fs-sec .fh2 button[aria-label="Más opciones de las secciones"]').click(); pg.wait_for_timeout(100)
    eq('⋯: opciones del árbol y de la barra', pg.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent.trim())"),
       ['＋ Nueva sección', '✓ Incluir los papers de las subsecciones', '▸ Plegar todas', '▾ Desplegar todas', '✓ En árbol', 'En chips (circulito y ↳)', '✎ Gestionar secciones…', '✓ Clásica', 'Carpetas (las secciones arriba)'])
    pg.locator('#ctx button', has_text='▸ Plegar todas').click(); pg.wait_for_timeout(100)
    eq('plegar todas', pg.evaluate(rows), ['_all*', 'sa', 'sb', '_none'])
    pg.evaluate("stFoldAll(0)")
    pg.evaluate("ctxClose(); stDel('sa2')"); pg.wait_for_timeout(200)
    eq('eliminar desde el árbol', pg.evaluate(tree), ['sa', '-sa1', 'sb', '-' + nid])
    # ---------- modo Carpetas
    pg.locator('#fs-sec .fh2 button[aria-label="Más opciones de las secciones"]').click(); pg.locator('#ctx button', has_text='Carpetas').click(); pg.wait_for_timeout(200)
    place = "['#fs-sec', '#sg-sort', '#sg-filt', '#sg-fav'].map(s => $(s).parentElement.id || $(s).parentElement.className)"
    eq('Carpetas: las secciones arriba y lo demás debajo', [pg.evaluate("db.settings.sbMode"), pg.evaluate(place), pg.evaluate("$('#side').classList.contains('fmode')")], ['folders', ['sg-tree', 'sbBot', 'sbBot', 'sbBot'], True])
    eq('el bloque de secciones va arriba y ocupa lo que necesita, hasta el 60 %', pg.evaluate("(m => { const t = $('#sg-tree').getBoundingClientRect(), b = $('#sbBot').getBoundingClientRect(); return [t.top < b.top, t.height / m.getBoundingClientRect().height < .62]; })($('#sbMain'))"), [True, True])
    eq('el pie, en iconos', pg.evaluate("$('#sbFoot').classList.contains('cmp')"), True)
    eq('debajo, de entrada: sin Recientes, Repaso ni Estadísticas', pg.evaluate("['rec', 'rev', 'rl', 'fav'].map(k => $('#side').classList.contains('fbh-' + k))"), [True, True, True, False])
    pg.evaluate("sbBotSet('fav', false)"); pg.wait_for_timeout(100)
    eq('«Qué se ve debajo»: quitar Vistas', [pg.evaluate("getComputedStyle($('#sg-fav')).display"), pg.evaluate("db.settings.sbBot.fav")], ['none', False])
    pg.locator('#stSplit').focus(); pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowUp')
    eq('el separador con el teclado: menos alto para las secciones', pg.evaluate("[$('#side').style.getPropertyValue('--sth'), localStorage.getItem('gp-sth')]"), ['0.500', '0.500'])
    pg.evaluate("stSplitReset()")
    eq('el árbol sigue funcionando', [pg.evaluate("setSecF('sa1'); " + ids), pg.evaluate("[...document.querySelectorAll('#secF .str.on')].map(r => r.dataset.sec)")], [['p2'], ['sa1']])
    pg.evaluate("sbModeSet('classic')"); pg.wait_for_timeout(100)
    eq('Clásica: todo vuelve a su sitio, en su orden', [pg.evaluate("$('#fs-sec').parentElement === $('#sg-filt .sb') && $('#sg-filt .sb').firstElementChild.id"), pg.evaluate("[...$('#sbMain').children].map(e => e.id || e.tagName.toLowerCase()).filter(x => x !== 'button')")],
       ['fs-sec', ['sg-search', 'sg-tree', 'stSplit', 'sbBot', 'sg-sel', 'sg-sort', 'sg-filt', 'hr', 'sg-fav', 'sg-rec', 'sg-rev', 'sg-rl']])
    pg.evaluate("openCfg && openCfg()"); pg.wait_for_timeout(200)
    eq('Configuración → Apariencia: Barra lateral Clásica o Carpetas', pg.evaluate("[...document.querySelectorAll('#cfg [aria-label=\"Barra lateral\"] button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : ''))"), ['Clásica*', 'Carpetas'])
    pg.evaluate("$('#cfg').close()")
    pg.screenshot(path=str(folder / 'pruebas' / '_arbol.png')) if os.environ.get('SHOT') else None
    eq('sin errores', errs, [])
    c.close()
    # ---------- en el móvil, la barra de siempre
    c = b.new_context(locale='es-ES', viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500); pg.evaluate(SEED); pg.evaluate("sbModeSet('folders')"); pg.wait_for_timeout(100)
    eq('móvil: aunque esté elegido Carpetas, la barra es la de siempre', [pg.evaluate("sbMode()"), pg.evaluate("$('#fs-sec').parentElement === $('#sg-filt .sb')"), pg.evaluate("$('#side').classList.contains('fmode')")], ['classic', True, False])
    eq('móvil sin errores', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas del árbol de secciones OK')
sys.exit(1 if fail else 0)

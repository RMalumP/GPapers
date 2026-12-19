# Pruebas de v40.60: las secciones de la barra en chips (circulito y «↳») o en árbol, y las secciones ocultas (gestor y clic derecho):
# ocultas en la barra solo con chips, en la barra siempre, o en toda la app; lo de dentro se oculta con ellas; los papers no cambian.
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { db.papers.length = 0; db.tags.length = 0; db.sections.length = 0; db.manual = {}; SEL.clear(); delete db.settings.secSub; delete db.settings.secView; delete db.settings.sbMode;
  db.sections.push({id: 'sa', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 'sb', name: 'Métodos', color: '#c52457', tagIds: []},
    {id: 'sa1', name: 'Teorías', color: '#2457c5', tagIds: [], parentId: 'sa'}, {id: 'sa11', name: 'Weber', color: '#2457c5', tagIds: [], parentId: 'sa1'},
    {id: 'sa2', name: 'Recientes', color: '#2457c5', tagIds: [], parentId: 'sa'});
  const P = (id, t, secs) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2020, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: secs});
  db.papers.push(P('p1', 'A uno', ['sa']), P('p2', 'B dos', ['sa1']), P('p3', 'C tres', ['sa11']), P('p4', 'D cuatro', ['sa2']), P('p5', 'E cinco', ['sb']));
  F.group = false; F.secs.clear(); F.noSec = false; F.tbSec = true; F.sorts = [{k: 'title', d: 1}]; FOLD.clear(); setView('cards'); render(); }"""
side = "[...document.querySelectorAll('#secF [data-sec]')].map(e => e.dataset.sec)"
top = "[...document.querySelectorAll('#secF2 [data-sec]')].map(e => e.dataset.sec)"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    c = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500); pg.evaluate(SEED); pg.wait_for_timeout(100)
    # ---------- árbol o chips
    eq('de entrada, el árbol', pg.evaluate("[secView(), !!document.querySelector('#secF .str[data-sec]'), $('#secF').getAttribute('role')]"), ['tree', True, 'tree'])
    pg.evaluate("secViewSet('chips')")
    eq('en chips: cada sección con su circulito y las subsecciones con ↳ (y su ruta)', pg.evaluate("""[document.querySelectorAll('#secF .str').length, $('#secF').getAttribute('role'), ...[...document.querySelectorAll('#secF .cw[data-sec]')].map(e => e.dataset.sec + (e.classList.contains('csub') ? '↳' + e.style.getPropertyValue('--d') : '')),
      $('#secF .cw.csub[data-sec="sa11"]').title, getComputedStyle($('#secF .cw.csub[data-sec="sa11"] .chip'), '::before').content]"""), [0, None, 'sa', 'sa1↳1', 'sa11↳2', 'sa2↳1', 'sb', 'Marco › Teorías › Weber', '"↳ "'])
    pg.click('#secF .cw[data-sec="sa1"] .chip'); pg.wait_for_timeout(100)
    eq('un clic en un chip filtra por esa sección (con sus subsecciones)', pg.evaluate("[[...F.secs], visible().map(p => p.id).sort()]"), [['sa1'], ['p2', 'p3']])
    eq('se guarda en el proyecto y se elige en Configuración', pg.evaluate("(() => { const r = [db.settings.secView]; openCfg('ap'); r.push([...document.querySelectorAll('#cfg [aria-label=\"Secciones de la barra\"] button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : ''))); $('#cfg').close(); return r; })()"),
       ['chips', ['Secciones en árbol', 'En chips*']])
    pg.evaluate("F.secs.clear(); render(); stMore(new MouseEvent('click', {clientX: 40, clientY: 40}))")
    eq('⋯ de Secciones: «En árbol» / «En chips»', pg.evaluate("[...document.querySelectorAll('#ctx button')].filter(b => /En árbol|En chips/.test(b.textContent)).map(b => b.textContent.trim())"), ['En árbol', '✓ En chips (circulito y ↳)'])
    pg.evaluate("ctxClose()")
    # ---------- ocultar: solo con chips
    pg.evaluate("secHideSet('sa1', 'chips')")
    eq('«Oculta en la barra con chips»: no sale en los chips de la barra, ni lo de dentro', pg.evaluate(side), ['sa', 'sa2', 'sb'])
    eq('… pero sí en la fila de arriba y en la ficha', pg.evaluate(f"[{top}, secOpts('').includes('Teorías')]"), [['sa', 'sa1', 'sa11', 'sa2', 'sb'], True])
    pg.evaluate("secViewSet('tree')")
    eq('… y en árbol sí sale', pg.evaluate(side), ['sa', 'sa1', 'sa11', 'sa2', 'sb'])
    # ---------- oculta en la barra (siempre)
    pg.evaluate("F.secs.add('sa11'); render(); secHideSet('sa1', 'side')")
    eq('«Oculta en la barra lateral»: ni en árbol ni en chips; si estaba en el filtro, se quita', pg.evaluate(f"(() => {{ const a = {side}; secViewSet('chips'); const b = {side}; secViewSet('tree'); return [a, b, [...F.secs]]; }})()"),
       [['sa', 'sa2', 'sb'], ['sa', 'sa2', 'sb'], []])
    eq('los contadores de la madre siguen contando sus papers', pg.evaluate("$('#secF .str[data-sec=\"sa\"] .cn').textContent"), '4')
    eq('en la fila de arriba y en las listas para elegir, sí', pg.evaluate(f"[{top}.includes('sa1'), secOpts('').includes('Weber')]"), [True, True])
    # ---------- oculta en toda la app
    pg.evaluate("secHideSet('sa1', 'all')")
    eq('«Oculta en toda la app»: ni barra, ni fila de arriba, ni listas para elegir, ni menús de notas, ni Selección', pg.evaluate(f"""[{side}, {top}, secOpts('').includes('Teorías'), secOpts('').includes('Weber'), secBtns(() => '').includes('Teorías'), secTreeV(0).map(x => x.s.id)]"""),
       [['sa', 'sa2', 'sb'], ['sa', 'sa2', 'sb'], False, False, False, ['sa', 'sa2', 'sb']])
    eq('… pero si un paper la tiene, en su ficha se ve (para quitarla) y el <select> que la tiene elegida también', pg.evaluate("[secChips(id => id === 'sa1', id => '').includes('Teorías'), secChips(() => false, id => '').includes('Teorías'), secOpts('sa1').includes('Teorías')]"), [True, False, True])
    eq('los papers no cambian: siguen en ella y se ven en la lista', pg.evaluate("[db.papers.find(p => p.id === 'p2').sectionIds, visible().length]"), [['sa1'], 5])
    pg.evaluate("F.group = true; render()")
    eq('vista agrupada: sin sus grupos; sus papers, en «Sin sección»', pg.evaluate("[...document.querySelectorAll('#list .gbox')].map(g => g.dataset.sec + ':' + [...g.querySelectorAll('[data-id]')].map(c => c.dataset.id).join(','))"),
       ['sa:p1', 'sa2:p4', 'sb:p5', ':p2,p3'])
    pg.evaluate("F.group = false; render(); setView('table'); render()")
    eq('tabla: la columna de secciones no la enseña', pg.evaluate("tdSecs(db.papers.find(p => p.id === 'p2')).length + ':' + tdSecs(db.papers.find(p => p.id === 'p1')).map(s => s.name).join()"), '0:Marco')
    pg.evaluate("setView('cards'); render()")
    eq('la extensión del navegador no la recibe (ni lo de dentro)', pg.evaluate("extResumen().sections.filter(s => s.hide).map(s => s.id)"), ['sa1'])
    # ---------- el gestor
    pg.evaluate("openMg('sections')"); pg.wait_for_timeout(100)
    eq('gestor: todas, la oculta en gris con ⊘ y la de dentro con ⊘ (heredado)', pg.evaluate("""[...document.querySelectorAll('#mg .mgr[data-secid]')].map(r => r.dataset.secid + ':' + r.querySelector('.mgh').textContent + (r.classList.contains('mgoff') ? ':gris' : ''))"""),
       ['sa:◉', 'sa1:⊘:gris', 'sa11:⊘:gris', 'sa2:◉', 'sb:◉'])
    eq('… el título explica por qué', pg.evaluate("$('#mg .mgr[data-secid=\"sa11\"] .mgh').title"), 'Oculta con «Teorías» (oculta en toda la app). Clic: dónde se ve')
    pg.click('#mg .mgr[data-secid="sa1"] .mgh'); pg.wait_for_timeout(100)
    eq('⊘ abre el menú con las 4 opciones', pg.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent.trim())"),
       ['◉ Visible', '⊘ Oculta en la barra lateral con chips (en árbol, sí)', '⊘ Oculta en la barra lateral', '✓ ⊘ Oculta en toda la app (sigue en Gestionar)'])
    pg.click('#ctx button:first-of-type'); pg.wait_for_timeout(100)
    eq('«Visible» la vuelve a enseñar', pg.evaluate(f"['hide' in secById('sa1'), {side}, $('#mg .mgr[data-secid=\"sa1\"] .mgh').textContent]"), [False, ['sa', 'sa1', 'sa11', 'sa2', 'sb'], '◉'])
    pg.evaluate("$('#mg').close()")
    pg.evaluate("stMenu(new MouseEvent('click', {clientX: 40, clientY: 40}), 'sb')")
    eq('clic derecho en el árbol: «⊘ Ocultar…»', pg.evaluate("[...document.querySelectorAll('#ctx button')].some(b => b.textContent.trim() === '⊘ Ocultar…')"), True)
    pg.evaluate("ctxClose()")
    # ---------- archivo
    eq('al abrir un archivo, un valor raro se quita', pg.evaluate("(() => { const d = {papers: [], tags: [], sections: [{id: 'a', name: 'A', hide: 'all'}, {id: 'b', name: 'B', hide: 'nada'}]}; validate(d); return d.sections.map(s => s.id + ':' + (s.hide || '')); })()"), ['a:all', 'b:'])
    eq('deshacer', pg.evaluate("(() => { secHideSet('sb', 'side'); const a = secById('sb').hide; undo(); return [a, secById('sb')?.hide ?? null]; })()"), ['side', None])
    # ---------- inglés
    pg.evaluate("langSet('en')"); pg.wait_for_timeout(300); pg.evaluate("openMg('sections')"); pg.click('#mg .mgr[data-secid="sa1"] .mgh'); pg.wait_for_timeout(100)
    eq('en inglés, sin textos sin traducir', pg.evaluate("i18nMissing ? i18nMissing().filter(s => /chips|Oculta|ocult|Dónde se ve|Secciones en|árbol|circulito|Visible|toda la app|madres|Sus papers/i.test(s)) : []"), [])
    pg.evaluate("$('#mg').close(); langSet('es')"); pg.wait_for_timeout(300)
    if len(sys.argv) > 2:
        pg.evaluate("secHideSet('sa1', ''); secHideSet('sa2', 'all'); secViewSet('chips'); F.secs.clear(); render()"); pg.wait_for_timeout(150)
        pg.locator('#fs-sec').screenshot(path=sys.argv[2] + '/chips.png')
        pg.evaluate("openMg('sections')"); pg.wait_for_timeout(150); pg.locator('#mg').screenshot(path=sys.argv[2] + '/gestor.png')
    eq('sin errores', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

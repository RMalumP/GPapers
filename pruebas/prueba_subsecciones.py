# Pruebas de v40.59: subsecciones (una sección dentro de otra, hasta 5 niveles).
# El árbol (madres que no existen, bucles, demasiados niveles), filtrar por una sección con sus subsecciones, la vista agrupada,
# el gestor (→ meter dentro, ← sacar, ＋ subsección, ↑ ↓ entre hermanas, borrar y juntar), los menús de notas y copiar a otro proyecto.
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { db.papers.length = 0; db.tags.length = 0; db.sections.length = 0; db.manual = {}; SEL.clear(); delete db.settings.secSub;
  db.sections.push({id: 'sa', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 'sb', name: 'Métodos', color: '#c52457', tagIds: []},
    {id: 'sa1', name: 'Teorías', color: '#2457c5', tagIds: [], parentId: 'sa'}, {id: 'sa11', name: 'Weber', color: '#2457c5', tagIds: [], parentId: 'sa1'},
    {id: 'sa2', name: 'Recientes', color: '#2457c5', tagIds: [], parentId: 'sa'});
  const P = (id, t, secs) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2020, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: secs.length ? [{id: 'n' + id, sectionId: secs[0], content: 'nota ' + id}] : [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: secs});
  db.papers.push(P('p1', 'A uno', ['sa']), P('p2', 'B dos', ['sa1']), P('p3', 'C tres', ['sa11']), P('p4', 'D cuatro', ['sa2']), P('p5', 'E cinco', ['sb']), P('p6', 'F seis', []));
  F.group = false; F.secs.clear(); F.noSec = false; F.tbSec = true; F.sorts = [{k: 'title', d: 1}]; FOLD.clear(); setView('cards'); render(); }"""
ids = "[...document.querySelectorAll('#list .card[data-id]')].map(c => c.dataset.id)"
order = "[...document.querySelectorAll('#list .gbox')].map(g => g.dataset.sec + ':' + [...g.querySelectorAll('[data-id]')].map(c => c.dataset.id).join(','))"
tree = "secTree().map(x => '-'.repeat(x.d) + x.s.id)"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    c = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500); pg.evaluate(SEED); pg.wait_for_timeout(100)
    # ---------- el árbol
    eq('orden de árbol: cada sección seguida de las suyas', pg.evaluate(tree), ['sa', '-sa1', '--sa11', '-sa2', 'sb'])
    eq('ruta, madres, nivel y descendientes', pg.evaluate("[secPath('sa11'), secAnc('sa11'), secDepth('sa11'), secDesc('sa').sort(), secHeight('sa'), secNested()]"),
       ['Marco › Teorías › Weber', ['sa', 'sa1'], 2, ['sa', 'sa1', 'sa11', 'sa2'], 2, True])
    eq('no se puede meter una sección dentro de sí misma ni de una suya', pg.evaluate("[secCanIn('sa', 'sa'), secCanIn('sa', 'sa11'), secCanIn('sb', 'sa11'), secCanIn('sa2', 'sb')]"), [False, False, True, True])
    eq('secFix: madre que no existe, bucle y más de 5 niveles', pg.evaluate("""(() => {
      const S = [{id: 'a', name: 'a', parentId: 'nada'}, {id: 'b', name: 'b', parentId: 'c'}, {id: 'c', name: 'c', parentId: 'b'}, {id: 'y', name: 'y', parentId: 'y'},
        {id: 'l1', name: '1'}, {id: 'l2', name: '2', parentId: 'l1'}, {id: 'l3', name: '3', parentId: 'l2'}, {id: 'l4', name: '4', parentId: 'l3'}, {id: 'l5', name: '5', parentId: 'l4'}, {id: 'l6', name: '6', parentId: 'l5'}, {id: 'l7', name: '7', parentId: 'l6'}];
      secFix(S); return S.map(s => s.id + '<' + (s.parentId || '')); })()"""),
       ['a<', 'b<', 'c<b', 'y<', 'l1<', 'l2<l1', 'l3<l2', 'l4<l3', 'l5<l4', 'l6<l4', 'l7<l4'])
    eq('al cargar un archivo se repara el árbol y no se pierde ninguna sección', pg.evaluate("""(() => { const d = {papers: [], tags: [], sections: [{id: 'a', name: 'A', parentId: 'b'}, {id: 'b', name: 'B', parentId: 'a'}, {id: 'c', name: 'C', parentId: 'zz'}]};
      validate(d); return d.sections.map(s => s.id + '<' + (s.parentId || '')); })()"""), ['a<', 'b<a', 'c<'])
    # ---------- filtrar
    pg.evaluate("setSecF('sa')"); pg.wait_for_timeout(100)
    eq('filtrar por una sección incluye sus subsecciones', pg.evaluate(ids), ['p1', 'p2', 'p3', 'p4'])
    pg.evaluate("setSecF('sa'); setSecF('sa1')"); pg.wait_for_timeout(100)
    eq('por una subsección: ella y las suyas', pg.evaluate(ids), ['p2', 'p3'])
    pg.evaluate("secSubSet(false)"); pg.wait_for_timeout(100)
    eq('sin «ver también las subsecciones»: solo la elegida', pg.evaluate(ids), ['p2'])
    pg.evaluate("secSubSet(true); setSecF('sa1')"); pg.wait_for_timeout(100)
    eq('contadores del árbol de la barra lateral: con sus subsecciones', pg.evaluate("[...document.querySelectorAll('#secF .cw')].map(w => w.dataset.sec + ':' + w.querySelector('.cn').textContent)"), ['sa:4', 'sa1:2', 'sa11:1', 'sa2:1', 'sb:1'])
    eq('las subsecciones llevan su ruta de título', pg.evaluate("$('#secF .cw[data-sec=sa11]').title"), 'Marco › Teorías › Weber')
    eq('buscar section:marco encuentra también las subsecciones', pg.evaluate("$('#q').value = 'section:marco'; F.q = 'section:marco'; render(); " + ids), ['p1', 'p2', 'p3', 'p4'])
    pg.evaluate("$('#q').value = ''; F.q = ''; render()")
    # ---------- vista agrupada
    pg.evaluate("F.group = true; render()"); pg.wait_for_timeout(100)
    eq('agrupado: en orden de árbol, cada grupo con sus propios papers', pg.evaluate(order), ['sa:p1', 'sa1:p2', 'sa11:p3', 'sa2:p4', 'sb:p5', ':p6'])
    eq('los grupos de subsecciones van con sangría', pg.evaluate("[...document.querySelectorAll('#list .gbox')].map(g => g.classList.contains('gsub'))"), [False, True, True, True, False, False])
    pg.evaluate("gFold('sa1')"); pg.wait_for_timeout(100)
    eq('plegar una sección oculta también sus subsecciones', pg.evaluate(order), ['sa:p1', 'sa1:', 'sa2:p4', 'sb:p5', ':p6'])
    pg.evaluate("gFold('sa1')"); pg.evaluate("setSecF('sa')"); pg.wait_for_timeout(100)
    eq('agrupado y filtrado por la madre: sus grupos', pg.evaluate(order), ['sa:p1', 'sa1:p2', 'sa11:p3', 'sa2:p4'])
    pg.evaluate("F.secs.clear(); F.group = false; render()")
    # ---------- gestor
    pg.evaluate("openMg('sections')"); pg.wait_for_timeout(100)
    eq('el gestor muestra el árbol con sangría', pg.evaluate("[...document.querySelectorAll('#mg .mgr.mgs')].map(r => r.dataset.secid + ':' + getComputedStyle(r).getPropertyValue('--d').trim())"), ['sa:0', 'sa1:1', 'sa11:2', 'sa2:1', 'sb:0'])
    eq('→ desactivado si no hay hermana arriba; ← desactivado en el primer nivel', pg.evaluate("['sa', 'sa1', 'sa2'].map(i => { const r = $(`#mg .mgr[data-secid=${i}]`); return [r.querySelector('.mgin').disabled, r.querySelector('.mgout').disabled]; })"), [[True, True], [True, False], [False, False]])
    pg.locator('#mg .mgr[data-secid=sb] .mgin').click(); pg.wait_for_timeout(100)
    eq('→ mete Métodos dentro de Marco (la de arriba), al final', pg.evaluate(tree), ['sa', '-sa1', '--sa11', '-sa2', '-sb'])
    pg.locator('#mg .mgr[data-secid=sb] .mgu').click(); pg.wait_for_timeout(100)
    eq('↑ sube entre hermanas, con todo lo que tienen dentro', pg.evaluate(tree), ['sa', '-sa1', '--sa11', '-sb', '-sa2'])
    pg.locator('#mg .mgr[data-secid=sb] .mgu').click(); pg.wait_for_timeout(100)
    eq('↑ otra vez', pg.evaluate(tree), ['sa', '-sb', '-sa1', '--sa11', '-sa2'])
    pg.locator('#mg .mgr[data-secid=sb] .mgout').click(); pg.wait_for_timeout(100)
    eq('← saca un nivel: justo detrás de su madre', pg.evaluate(tree), ['sa', '-sa1', '--sa11', '-sa2', 'sb'])
    pg.locator('#mg .mgr[data-secid=sa11] .mgsa').click(); pg.wait_for_timeout(100)
    nid = pg.evaluate("db.sections.at(-1).id")
    eq('＋ crea una subsección dentro, con el color de la madre y el nombre listo para escribir',
       [pg.evaluate(tree)[3], pg.evaluate("db.sections.at(-1).color"), pg.evaluate("document.activeElement.closest('.mgr')?.dataset.secid")], ['---' + nid, '#2457c5', nid])
    pg.locator(f'#mg .mgr[data-secid="{nid}"] .mgsa').click(); pg.wait_for_timeout(100)
    deep = pg.evaluate("db.sections.at(-1).id")
    eq('el 5.º nivel no tiene ＋ (máximo 5 niveles)', [pg.evaluate(f"secDepth('{deep}')"), pg.locator(f'#mg .mgr[data-secid="{deep}"] .mgsa').count()], [4, 0])
    eq('no se puede meter una rama dentro si pasaría de 5 niveles', pg.evaluate("secCanIn('sa1', 'sa2')"), False)
    pg.locator('#mg .mgr[data-secid=sa1] .mgx').click(); pg.wait_for_timeout(150)
    eq('borrar una sección: sus subsecciones suben un nivel y sus papers siguen', [pg.evaluate(tree)[:4], pg.evaluate("db.papers.find(p => p.id === 'p3').sectionIds")], [['sa', '-sa11', f'--{nid}', f'---{deep}'], ['sa11']])
    pg.evaluate("mgMerge('sa11', 'sb')"); pg.wait_for_timeout(150)
    eq('juntar: las subsecciones de la que desaparece pasan a la otra', [pg.evaluate(tree), pg.evaluate("db.papers.find(p => p.id === 'p3').sectionIds")], [['sa', '-sa2', 'sb', f'-{nid}', f'--{deep}'], ['sb']])
    pg.evaluate("$('#mg').close()")
    # ---------- menús de notas, ficha, importar
    pg.evaluate(SEED); pg.wait_for_timeout(100)
    pg.evaluate("openPaper('p1')"); pg.wait_for_timeout(150)
    eq('ficha: las secciones en árbol, cada rama en su línea', pg.evaluate("[...document.querySelectorAll('#dlg .secrow')].map(r => [...r.querySelectorAll('.chip')].map(c => c.textContent))"),
       [['Marco', 'Teorías', 'Weber', 'Recientes'], ['Métodos']])
    pg.evaluate("D.notes.push({id: 'nx', sectionId: 'sa11', content: 'x'}); drawD()"); pg.wait_for_timeout(100)
    eq('la nota dice la ruta de su sección', pg.evaluate("[...document.querySelectorAll('#dlg .nfold summary b')].map(x => x.textContent)"), ['Marco', 'Marco › Teorías › Weber'])
    pg.evaluate("addNotePick(new MouseEvent('click', {clientX: 300, clientY: 300}))"); pg.wait_for_timeout(100)
    eq('v40.61: «+ Añadir nota» en un paper de una sola sección: la nota va a esa sección, sin preguntar', [pg.evaluate("D.notes.at(-1).sectionId"), pg.evaluate("$('#ctx').hidden")], ['sa', True])
    pg.evaluate("D.notes.pop(); D.sectionIds = []; drawD(); addNotePick(new MouseEvent('click', {clientX: 300, clientY: 300}))"); pg.wait_for_timeout(100)
    eq('«¿En qué sección?» (paper sin sección) en árbol, con sangría', pg.evaluate("[...document.querySelectorAll('#ctx button')].map(x => x.textContent.trim() + (x.classList.contains('ssub') ? '·' + x.style.getPropertyValue('--d') : ''))"),
       ['Marco', 'Teorías·1', 'Weber·2', 'Recientes·1', 'Métodos'])
    pg.evaluate("ctxClose(); $('#dlg').close()")
    eq('opciones de sección (importar, notas por sección): en árbol', pg.evaluate("[...new DOMParser().parseFromString('<select>' + secOpts('sa11') + '</select>', 'text/html').querySelectorAll('option')].map(o => o.textContent.replace(/\\u00a0/g, '_') + (o.selected ? '*' : ''))"),
       ['Marco', '___↳ Teorías', '______↳ Weber*', '___↳ Recientes', 'Métodos'])
    pg.evaluate("svOpen('sa1')"); pg.wait_for_timeout(100)
    eq('notas de una sección: con las de sus subsecciones', pg.evaluate("svData().map(r => r.p.id)"), ['p2', 'p3'])
    eq('título con la ruta', pg.evaluate("svTitle()"), 'Notas – Marco › Teorías'); pg.evaluate("$('#sv').close()")
    eq('ordenar por sección sigue el árbol', pg.evaluate("F.sorts = [{k: 'sections', d: 1}]; render(); " + ids), ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'])
    eq('resumen para la extensión: con la madre', pg.evaluate("extResumen().sections.find(s => s.id === 'sa11')"), {'id': 'sa11', 'name': 'Weber', 'parentId': 'sa1'})
    eq('sin errores', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas de subsecciones OK')
sys.exit(1 if fail else 0)

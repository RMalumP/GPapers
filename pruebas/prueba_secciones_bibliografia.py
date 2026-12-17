# Pruebas de las secciones de bibliografía (v40.40, fase 1): apagadas de entrada, el botón de la ficha siempre visible,
# crearlas desde la ficha (enciende la función), una por paper, siempre grises, Gestionar (renombrar, fusionar, borrar),
# el JSON (validar, guardar, compatibilidad), la fusión con Google Drive y juntar papers repetidos.
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SEED = """() => { db.papers.length = 0; db.tags.length = 0; db.sections.length = 0; delete db.bibSecs; db.settings.bibSecs = false;
  db.sections.push({id: 's0', name: 'Tema A', color: '#2457c5', tagIds: []});
  const P = (id, t) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2020, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: ['s0']});
  db.papers.push(P('p1', 'Uno'), P('p2', 'Dos')); render(); }"""
BLK = "document.querySelector('#dlg details.cs:has(.bibch), #dlg details.cs:has(.bibnew)')"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); ctx = b.new_context(locale='es-ES', viewport={'width': 1200, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(400); pg.evaluate(SEED)
    eq('apagada de entrada', pg.evaluate("[defSettings().bibSecs, bibOn()]"), [False, False])
    # ---- ficha con la función apagada: el bloque y el botón, sin texto de explicación
    pg.evaluate("openPaper('p1')"); pg.wait_for_timeout(150)
    eq('bloque 📚 Bibliografía debajo de Relacionados', pg.evaluate("(() => { const S = [...document.querySelectorAll('#dlg details.cs > summary')].map(s => s.textContent.trim()); const i = S.findIndex(t => t.startsWith('Relacionados')); return S[i + 1]; })()"), '📚 Bibliografía')
    eq('apagada: solo el botón, sin texto al lado', pg.evaluate(f"(() => {{ const b = {BLK}.querySelector('.csb'); return [b.querySelectorAll('button').length, b.textContent.trim()]; }})()"), [1, '＋ Secciones de bibliografía'])
    eq('el bloque no nombra ningún editor', pg.evaluate(f"/word|vs ?code/i.test({BLK}.textContent)"), False)
    # ---- crear desde la ficha
    pg.click('#dlg .bibnew'); pg.wait_for_timeout(100)
    eq('abre el gestor de secciones de bibliografía, vacío', pg.evaluate("[document.querySelector('#mg').open, MG, document.querySelectorAll('#mg .mgr').length]"), [True, 'bibSecs', 0])
    pg.click('#mg .mgadd button.pri'); pg.wait_for_timeout(50); pg.keyboard.type('Fuentes primarias'); pg.wait_for_timeout(50)
    pg.click('#mg .mgadd button.pri'); pg.wait_for_timeout(50); pg.keyboard.type('Fuentes secundarias'); pg.wait_for_timeout(50)
    eq('se crean con su nombre y sin color; la función se enciende', pg.evaluate("[db.bibSecs.map(s => s.name), db.bibSecs.some(s => 'color' in s), bibOn()]"), [['Fuentes primarias', 'Fuentes secundarias'], False, True])
    eq('en el gestor: punto gris, sin color, descripción ni clasificaciones', pg.evaluate("[document.querySelectorAll('#mg .mgcb').length, document.querySelectorAll('#mg input[type=color], #mg .mgd, #mg .mgod').length]"), [2, 0])
    pg.click('#mg .dh button'); pg.wait_for_timeout(150)
    eq('al cerrar, la ficha enseña las opciones: Ninguna + las dos', pg.evaluate(f"[...{BLK}.querySelectorAll('.bibch .chip')].map(c => c.textContent)"), ['Ninguna', 'Fuentes primarias', 'Fuentes secundarias'])
    eq('todas grises', pg.evaluate(f"[...new Set([...{BLK}.querySelectorAll('.bibch .chip')].map(c => c.style.getPropertyValue('--c')))]"), ['#8a8a8a'])
    eq('las secciones de bibliografía no salen entre las de tema', pg.evaluate("[...document.querySelectorAll('#dlg details.cs')].find(d => d.querySelector('summary').textContent.trim() === 'Secciones').textContent.includes('primarias')"), False)
    # ---- una por paper
    pg.click(f"#dlg .bibch .chip:has-text('Fuentes primarias')"); pg.click(f"#dlg .bibch .chip:has-text('Fuentes secundarias')")
    eq('una sola a la vez', pg.evaluate("[D.bibIds.length, bibL().find(s => s.id === D.bibIds[0]).name]"), [1, 'Fuentes secundarias'])
    eq('marcada como elegida (radio)', pg.evaluate("[...document.querySelectorAll('#dlg .bibch [role=radio]')].map(r => r.getAttribute('aria-checked'))"), ['false', 'false', 'true'])
    pg.click('#dlg .dsave'); pg.wait_for_timeout(100)
    eq('se guarda en el paper y en el historial', pg.evaluate("[db.papers[0].bibIds.length, db.papers[0].history.some(h => h.s.includes('Bibliografía: ninguna → Fuentes secundarias'))]"), [1, True])
    eq('va en el JSON', pg.evaluate("(() => { const j = JSON.parse(dbJSON()); return [j.bibSecs.length, j.papers[0].bibIds.length, j.settings.bibSecs]; })()"), [2, 1, True])
    pg.evaluate("openPaper('p1')"); pg.click("#dlg .bibch .chip:has-text('Ninguna')"); pg.click('#dlg .dsave'); pg.wait_for_timeout(100)
    eq('Ninguna la quita', pg.evaluate("'bibIds' in db.papers[0]"), False)
    # ---- Gestionar: fusionar y borrar
    pg.evaluate("db.papers[0].bibIds = [db.bibSecs[0].id]; db.papers[1].bibIds = [db.bibSecs[1].id]")
    pg.evaluate("openMg('bibSecs')"); eq('cuenta los papers', pg.evaluate("[...document.querySelectorAll('#mg .mgn2')].map(x => x.textContent)"), ['1 paper', '1 paper'])
    pg.evaluate("mgMerge(db.bibSecs[1].id, db.bibSecs[0].id)"); pg.wait_for_timeout(100)
    eq('fusionar: los papers pasan a la otra', pg.evaluate("[db.bibSecs.length, db.papers.map(p => p.bibIds?.[0] === db.bibSecs[0].id)]"), [1, [True, True]])
    pg.evaluate("delM(db.bibSecs[0].id)"); pg.wait_for_timeout(100)
    eq('borrar: los papers se quedan sin ella; las secciones de tema y las notas, intactas', pg.evaluate("[db.bibSecs.length, db.papers.some(p => 'bibIds' in p), db.papers.every(p => p.sectionIds[0] === 's0')]"), [0, False, True])
    pg.evaluate("$('#mg').close()")
    # ---- apagada otra vez: los datos se conservan, la ficha vuelve al botón
    pg.evaluate("bibL().push({id: 'b1', name: 'Primarias'}); db.papers[0].bibIds = ['b1']; setCfg('bibSecs', false); openPaper('p1')"); pg.wait_for_timeout(100)
    eq('apagada con datos: solo el botón y lo asignado sigue', pg.evaluate(f"[{BLK}.querySelectorAll('.bibch').length, !!{BLK}.querySelector('.bibnew'), db.papers[0].bibIds[0]]"), [0, True, 'b1'])
    pg.click('#dlg .bibnew'); pg.wait_for_timeout(100)
    eq('el botón, con secciones ya creadas, la vuelve a encender', pg.evaluate("[bibOn(), MG]"), [True, 'bibSecs'])
    pg.evaluate("$('#mg').close(); $('#dlg').close()")
    # ---- validar el JSON
    V = pg.evaluate("""(() => { const d = validate({papers: [{id: 'a', title: 'A', authors: [], bibIds: ['x', 'x', 'nada', 'y']}, {id: 'b', title: 'B', authors: [], bibIds: ['nada']}], tags: [], sections: [],
      bibSecs: [{id: 'x', name: 'X', color: '#ff0000'}, {id: 'y', name: 'Y'}, {id: 'x', name: 'repetida'}, {name: 5}]}); return [d.bibSecs, d.papers[0].bibIds, 'bibIds' in d.papers[1]]; })()""")
    eq('validar: sin repetidas ni rotas, sin color, una por paper', V, [[{'id': 'x', 'name': 'X'}, {'id': 'y', 'name': 'Y'}], ['x'], False])
    eq('un JSON antiguo no gana bibSecs', pg.evaluate("'bibSecs' in validate({papers: [], tags: [], sections: []})"), False)
    # ---- fusión con Google Drive
    M = pg.evaluate("""(() => { const L = {papers: [{id: 'a', title: 'A', authors: [], bibIds: ['x']}], tags: [], sections: [], bibSecs: [{id: 'x', name: 'X'}, {id: 'y', name: 'Y'}]};
      const B = structuredClone(L), R = structuredClone(L); R.bibSecs = [{id: 'y', name: 'Y2'}];
      const r = syMerge(L, R, B); return [r.bibSecs.map(s => s.name), 'bibIds' in r.papers[0]]; })()""")
    eq('Drive: borrada y renombrada en el otro lado', M, [['Y2'], False])
    # ---- juntar papers repetidos
    eq('fusionar papers repetidos: se queda la del otro si el primero no tenía', pg.evaluate("(() => { db.papers[0].bibIds = undefined; delete db.papers[0].bibIds; db.papers[1].bibIds = ['b1']; dpMerge('p1', ['p1', 'p2']); return db.papers.find(p => p.id === 'p1').bibIds; })()"), ['b1'])
    # ---- fase 2: etiqueta visual, filtros, barra lateral, columna, selección y arrastrar
    pg.evaluate(SEED); pg.evaluate("db.papers.push(NEWF({...structuredClone(db.papers[0]), id: 'p3', title: 'Tres', type: 'legislacion'})); render()")
    eq('apagada: sin botón 📚 ni grupo en la barra', pg.evaluate("[$('#bibBtn').hidden, !$('#fs-bib')]"), [True, True])
    pg.evaluate("db.settings.bibSecs = true; bibL().push({id: 'b1', name: 'Primarias'}, {id: 'b2', name: 'Secundarias'}); db.papers[0].bibIds = ['b1']; db.settings.bibShow = false; render()")
    eq('con secciones: el botón sale (con cuántos papers tienen una), pero la etiqueta no', pg.evaluate("[$('#bibBtn').hidden, $('#bibBtn').textContent, document.querySelectorAll('.bibt').length]"), [False, '📚1', 0])
    pg.click('#bibBtn'); pg.wait_for_timeout(100)
    eq('al pulsarlo, chip gris en la tarjeta', pg.evaluate("[document.querySelectorAll('.card .bibt').length, document.querySelector('.card .bibt .chip').style.getPropertyValue('--c'), $('#bibBtn').getAttribute('aria-pressed')]"), [1, '#8a8a8a', 'true'])
    eq('el botón 📚 no se sincroniza (es de cada dispositivo)', pg.evaluate("SY_LOCALSET.includes('bibShow')"), True)
    pg.evaluate("setView('table')"); pg.wait_for_timeout(100)
    eq('tabla: columna 📚 Bibliografía', pg.evaluate("[...document.querySelectorAll('th')].some(t => t.textContent.startsWith('📚 Bibliografía'))"), True)
    pg.click('#bibBtn'); pg.wait_for_timeout(100)
    eq('pulsado otra vez: sin columna', pg.evaluate("[...document.querySelectorAll('th')].some(t => t.textContent.startsWith('📚'))"), False)
    pg.click('#bibBtn'); pg.evaluate("setView('cards')")
    eq('barra lateral: Todas, cada una y Sin apartado, en gris', pg.evaluate("[!!$('#fs-bib'), [...document.querySelectorAll('#bibF .chip')].map(c => c.textContent)]"), [True, ['Todas 3', 'Primarias 1', 'Secundarias 0', 'Sin apartado 2']])
    pg.evaluate("bibNoF()"); eq('filtro Sin apartado', pg.evaluate("visible().map(p => p.id)"), ['p2', 'p3'])
    pg.evaluate("bibFSet('b1')"); eq('filtro por sección', pg.evaluate("visible().map(p => p.id)"), ['p1'])
    eq('el filtro sale en lo aplicado', pg.evaluate("actList().some(a => a[0] === '📚 Primarias')"), True)
    pg.evaluate("bibFSet('')")
    pg.evaluate("SEL.add('p2'); SEL.add('p3'); render(); selMenu(new MouseEvent('contextmenu', {clientX: 300, clientY: 200}))")
    eq('selección: bloque 📚 con Ninguna + las secciones', pg.evaluate("[...document.querySelectorAll('#ctx .sml')].map(x => x.firstChild.textContent.trim()).includes('📚 Bibliografía')"), True)
    pg.evaluate("ctxClose(); bulkBib('b2')"); eq('mover en bloque', pg.evaluate("db.papers.map(p => p.bibIds?.[0] || '')"), ['b1', 'b2', 'b2'])
    pg.evaluate("SEL.clear(); thSort('bib')"); eq('ordenar por la sección de bibliografía', pg.evaluate("visible().map(p => p.id)"), ['p1', 'p2', 'p3'])
    pg.evaluate("bibMenu(new MouseEvent('contextmenu', {clientX: 300, clientY: 200}), 'p1')"); pg.click("#ctx button:has-text('Secundarias')"); pg.wait_for_timeout(100)
    eq('menú de la etiqueta: la cambia', pg.evaluate("db.papers[0].bibIds[0]"), 'b2')
    # ---- fase 4: órdenes de Word
    eq('Word crea una sección', pg.evaluate("[wordSecApply({op: 'new', id: 'w1', name: 'Doctrina'}), bibL().at(-1).name, wordSecApply({op: 'new', id: 'w1', name: 'Doctrina'})]"), [True, 'Doctrina', False])
    eq('Word cambia la de un paper (y queda en su historial)', pg.evaluate("[wordSecApply({op: 'set', pid: 'p1', sec: 'w1', doc: 'Tesis.docx'}), db.papers[0].bibIds[0], db.papers[0].history.at(-1).s]"), [True, 'w1', 'Bibliografía (desde Tesis.docx): Secundarias → Doctrina'])
    eq('una sección que no existe se ignora; vacío la quita', pg.evaluate("[wordSecApply({op: 'set', pid: 'p1', sec: 'nada'}), wordSecApply({op: 'set', pid: 'p1', sec: ''}), 'bibIds' in db.papers[0]]"), [False, True, False])
    # ---- fase 5: mover en un documento desde la ficha
    pg.evaluate("WC.pj = PJ.cur; WC.docs = [{id: 'd1', name: 'Tesis.docx', at: '', slots: [{k: 'gp:bib', n: 'Referencias'}, {k: 'gp:bib#x', n: 'Referencias › Primarias'}], cites: {p2: {n: 2, bl: ['gp:bib']}}}]; openPaper('p2')"); pg.wait_for_timeout(150)
    eq('la ficha dice en qué lista va en cada documento', pg.evaluate("[document.querySelector('.bibdoc b').textContent, [...document.querySelectorAll('.bibdoc option')].map(o => o.textContent)]"), ['Tesis.docx', ['Referencias', 'Solo en: Referencias', 'Solo en: Referencias › Primarias']])
    pg.evaluate("$('#dlg').close()")
    # ---- fase 6: plantillas, reglas, exportar con apartados, orden
    pg.evaluate(SEED); pg.evaluate("db.papers.push(NEWF({...structuredClone(db.papers[0]), id: 'p3', title: 'Ley 1/2000', type: 'legislacion'})); openMg('bibSecs')")
    pg.click("#mg .mgtpl button:has-text('Legislación')"); pg.wait_for_timeout(100)
    eq('plantilla: crea las secciones, enciende la función y trae su regla por tipo', pg.evaluate("[bibL().map(s => s.name), bibOn(), db.bibRules.length, bibOf(db.papers.find(p => p.id === 'p3'))?.name]"), [['Legislación', 'Jurisprudencia', 'Doctrina'], True, 2, 'Legislación'])
    pg.click("#mg .mgtpl button:has-text('Legislación')"); pg.wait_for_timeout(100)
    eq('la misma plantilla otra vez no repite', pg.evaluate("[bibL().length, db.bibRules.length]"), [3, 2])
    pg.select_option('#brW', 'y:articulo'); pg.select_option('#brS', label='Doctrina'); pg.click("#mg button:has-text('＋ Regla')"); pg.wait_for_timeout(100)
    eq('regla nueva: se aplica a los que no tienen', pg.evaluate("db.papers.map(p => bibOf(p)?.name || '')"), ['Doctrina', 'Doctrina', 'Legislación'])
    pg.evaluate("$('#mg').close(); openPaper(''); D.title = 'Nuevo'; D.type = 'articulo'; commit()"); pg.wait_for_timeout(100)
    eq('un paper nuevo entra por las reglas', pg.evaluate("bibOf(db.papers.at(-1))?.name"), 'Doctrina')
    pg.evaluate("db.papers[0].bibIds = ['x']; delete db.papers[0].bibIds; openMg('bibSecs')")
    pg.drag_and_drop('#mg .mgr[draggable=true] >> nth=2', '#mg .mgr[draggable=true] >> nth=0'); pg.wait_for_timeout(100)
    eq('orden arrastrando', pg.evaluate("bibL().map(s => s.name)"), ['Doctrina', 'Legislación', 'Jurisprudencia'])
    pg.evaluate("delM(bibL().find(s => s.name === 'Doctrina').id)"); pg.wait_for_timeout(100)
    eq('borrar una sección quita sus reglas', pg.evaluate("db.bibRules.map(r => r.v)"), ['legislacion', 'jurisprudencia'])
    pg.evaluate("$('#mg').close()")
    T = pg.evaluate("(() => { const o = {...ex(), fmt: 'txt', style: 'apa', title: 'Referencias', bibGroup: true, notes: false}; return exText(db.papers, o); })()")
    eq('exportar separado: el título, lo que no va en ninguna y cada sección con su subtítulo', [T.startswith('Referencias'), T.index('Legislación') > T.index('Uno'), 'Jurisprudencia' in T], [True, True, False])
    eq('el grupo bibliográfico no cambia el export sin la casilla', pg.evaluate("(() => { const o = {...ex(), fmt: 'txt', style: 'apa', title: 'Referencias', bibGroup: false}; return exText(db.papers, o).includes('Legislación\\n'); })()"), False)
    eq('validar: reglas sin sección fuera', pg.evaluate("(() => { const d = validate({papers: [], tags: [], sections: [], bibSecs: [{id: 'a', name: 'A'}], bibRules: [{id: 'r', k: 'y', v: 'libro', sec: 'a'}, {k: 'y', v: 'x', sec: 'nada'}, {k: 'z', v: 'x', sec: 'a'}]}); return d.bibRules.map(r => r.v); })()"), ['libro'])
    eq('sin errores en la consola', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas correctas')
sys.exit(1 if fail else 0)

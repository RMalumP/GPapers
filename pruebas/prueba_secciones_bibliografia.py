# Pruebas de las secciones de bibliografía (v40.39, fase 1): apagadas de entrada, el botón de la ficha siempre visible,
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
    b = pw.chromium.launch(**kw); ctx = b.new_context(viewport={'width': 1200, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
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
    eq('sin errores en la consola', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas correctas')
sys.exit(1 if fail else 0)

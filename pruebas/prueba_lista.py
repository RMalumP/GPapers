# Pruebas de interfaz (Chromium): lista, filtros, gestor de etiquetas y secciones, propuestas, teclado y copiar (v0.56).
# Uso: python pruebas/prueba_lista.py [carpeta]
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
SEED = """() => { db.papers.length = 0; db.trash.length = 0; db.inbox = []; fClrAll();
  db.sections.splice(0, 9, {id: 's1', name: 'Marco', color: '#2457c5', tagIds: []}, {id: 's2', name: 'Método', color: '#a33', tagIds: []}, {id: 's3', name: 'Dentro', color: '#3a3', tagIds: [], parentId: 's1'});
  db.tags.splice(0, 9, {id: 't1', name: 'clave', color: '#c60'}, {id: 't2', name: 'dudosa', color: '#06c'});
  db.bibSecs = [{id: 'b1', name: 'Primarias'}, {id: 'b2', name: 'Secundarias'}]; db.settings.bibSecs = true; db.settings.ntagsInTags = true; db.settings.view = 'cards'; delete db.bibRules; delete db.manual; delete db.posSaves;
  const P = (id, o) => NEWF({id, title: 'Paper ' + id, authors: ['García, Ana'], year: 2020, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: [], ...o});
  db.papers.push(P('p1', {cited: '2026-01-01', tagIds: ['t1'], sectionIds: ['s1'], bibIds: ['b1'], notes: [{id: 'n1', sectionId: 's3', also: ['s1'], content: 'uno', tags: ['idea']}]}), P('p2', {retracted: true, tagIds: ['t1', 't2']}), P('p3', {related: ['p4']}), P('p4', {related: ['p3']}), P('p5', {}));
  F.group = false; F.sorts = [{k: 'title', d: 1}]; FAV = []; UNDO.length = 0; REDO.length = 0; lastSnap = snapDb(); render(); }"""
IDS = "() => visible().map(p => p.id)"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); ctx = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'data-on' in m.text else None); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500); pg.evaluate(SEED)

    # ---- B6: las vistas guardadas llevan todos los filtros
    for nm, js, want in [('citados', "F.cited = 'si'", ['p1']), ('sin citar', "F.cited = 'no'", ['p2', 'p3', 'p4', 'p5']), ('retractados', 'F.retr = true', ['p2']), ('sin relaciones', 'F.norel = true', ['p1', 'p2', 'p5']), ('etiqueta de nota', "F.ntags.add('idea')", ['p1']), ('bibliografía', "F.bibs.add('b1')", ['p1'])]:
        got = pg.evaluate("""([nm, js]) => { fClrAll(); new Function('F', js)(F); render(); const a = visible().map(p => p.id); favSave(nm); fClrAll(); const on0 = !!document.querySelector('#favL .fav.on'); favApply(FAV.length - 1); return [a, on0, visible().map(p => p.id), document.querySelector('#favL .fav.on .fva')?.textContent] }""", [nm, js])
        eq('B6: la vista «' + nm + '» vuelve igual y sale marcada solo cuando toca', got, [want, False, want, '⭐' + nm])
    eq('B6: «dentro de los PDF» también, con su casilla', pg.evaluate("() => { fClrAll(); F.inPdf = true; favSave('pdf'); F.inPdf = false; render(); favApply(FAV.length - 1); const r = [F.inPdf, $('#qPdf').checked]; favApply(0); return [...r, F.inPdf, $('#qPdf').checked] }"), [True, True, False, False])
    eq('B6: dos secciones no son la misma vista que una', pg.evaluate("() => favKey({...favNow(), secs: ['s1', 's2'], sec: 's1'}) === favKey({...favNow(), secs: ['s1'], sec: 's1'})"), False)
    eq('B6: una vista de antes (sin esos datos) sigue marcándose', pg.evaluate("() => { fClrAll(); F.tags.add('t1'); render(); const f = favNow(); for (const k of ['cited', 'retr', 'norel', 'ntags', 'inPdf']) delete f[k]; FAV = [{name: 'vieja', ...f}]; fClrAll(); favApply(0); return [visible().map(p => p.id), !!document.querySelector('#favL .fav.on')] }"), [['p1', 'p2'], True])
    eq('B6: lo guardado se valida', pg.evaluate("() => { fExtraLoad({cited: 'x', ntags: [1, 'idea'], retr: 1}); const r = [F.cited, [...F.ntags], F.retr]; fClrAll(); return r }"), ['', ['idea'], True])
    # ---- B7
    eq('B7: «Limpiar todo» quita también la bibliografía', pg.evaluate("() => { F.bibs.add('b1'); render(); fClrAll(); const a = [F.bibs.size, visible().length]; F.noBib = true; render(); fClrAll(); return [...a, F.noBib, $('#actF').hidden] }"), [0, 5, False, True])

    # ---- B9: borrar o juntar no deja restos
    pg.evaluate(SEED); pg.evaluate("""() => { db.bibRules = [{id: 'r1', k: 't', v: 't1', sec: 'b1'}, {id: 'r2', k: 't', v: 't2', sec: 'b2'}]; db.trash.push({paper: structuredClone(db.papers[0]), at: new Date().toISOString(), by: []}); db.trash[0].paper.id = 'x1';
      db.manual = {s1: ['p1', 'p2'], s2: ['p3'], '*': ['p1']}; db.posSaves = [{id: 'z1', name: 'A', manual: {s1: ['p1'], _: ['p2']}}]; openMg('tags'); }""")
    pg.evaluate("delM('t1')"); pg.wait_for_timeout(50)
    eq('B9: borrar una etiqueta quita sus reglas y la limpia de la papelera', pg.evaluate("() => [db.bibRules.map(r => r.id), db.trash[0].paper.tagIds, db.papers.some(p => p.tagIds.includes('t1'))]"), [['r2'], [], False])
    pg.evaluate("() => { $('#mg').close(); openMg('sections'); F.secs.add('s1'); }"); pg.evaluate("delM('s1')"); pg.wait_for_timeout(50); pg.keyboard.press('Escape'); pg.wait_for_timeout(80)
    eq('B9: una sección borrada desaparece de la barra aunque se cierre con Esc', pg.evaluate("() => [$('#mg').open, !!document.querySelector('#secF [data-sec=s1]'), F.secs.size]"), [False, False, 0])
    eq('B9: … y no queda en las notas, las posiciones ni la papelera', pg.evaluate("() => [db.papers[0].notes[0].also ?? null, Object.keys(db.manual), Object.keys(db.posSaves[0].manual), db.trash[0].paper.sectionIds, db.trash[0].paper.notes[0].also ?? null, db.trash[0].paper.notes.length]"), [None, ['s2', '*'], ['_'], [], None, 1])
    pg.evaluate("() => { openMg('sections'); const i = document.querySelector('#mg .mgr[data-secid=s2] .mgn'); i.value = 'Diseño'; i.dispatchEvent(new Event('input', {bubbles: true})); }"); pg.keyboard.press('Escape'); pg.wait_for_timeout(80)
    eq('B9: cambiar un nombre y cerrar con Esc lo pone al día en la barra', pg.evaluate("document.querySelector('#secF [data-sec=s2] .stn').textContent"), 'Diseño')
    pg.evaluate(SEED); pg.evaluate("() => { db.bibRules = [{id: 'r1', k: 't', v: 't1', sec: 'b1'}, {id: 'r2', k: 't', v: 't2', sec: 'b1'}, {id: 'r3', k: 'y', v: 'libro', sec: 'b1'}]; db.manual = {s1: ['p1', 'p2'], s2: ['p3', 'p1']}; F.bibs.add('b1'); MG = 'tags'; }")
    pg.evaluate("mgMerge('t1', 't2')"); pg.evaluate("() => { MG = 'bibSecs' }"); pg.evaluate("mgMerge('b1', 'b2')"); pg.evaluate("() => { MG = 'sections' }"); pg.evaluate("mgMerge('s1', 's2')")
    eq('B9: juntar pasa las reglas, el filtro y el orden manual a la que queda', pg.evaluate("() => [db.bibRules.map(r => [r.k, r.v, r.sec]), [...F.bibs], db.manual]"), [[['t', 't2', 'b2'], ['y', 'libro', 'b2']], ['b2'], {'s2': ['p3', 'p1', 'p2']}])
    eq('B9: las reglas del gestor no enseñan «?»', pg.evaluate("() => { openMg('bibSecs'); const t = $('#mg').textContent; $('#mg').close(); return /Etiqueta: \\?/.test(t) }"), False)
    pg.evaluate("() => { fClrAll(); MG = 'bibSecs'; F.bibs.add('b2'); }"); pg.evaluate("delM('b2')"); eq('B9: borrar la sección de bibliografía elegida quita su filtro', pg.evaluate("[F.bibs.size, visible().length]"), [0, 5])

    # ---- B10
    pg.evaluate(SEED); pg.evaluate("qSet('clave', 1)"); a = pg.evaluate(IDS); pg.evaluate("delTagFrom('p1', 't1')")
    eq('B10: al quitar la etiqueta buscada (sin «#»), la tarjeta sale de la lista', [a, pg.evaluate("[...document.querySelectorAll('#list [data-id]')].map(e => e.dataset.id)")], [['p1', 'p2'], ['p2']])
    eq('B10: si el paper sigue en la búsqueda, solo se repinta él', pg.evaluate("() => { qSet('Paper', 1); const e = document.querySelector('#list [data-id=p5]'); toggleNotes('p2'); return [e.isConnected, !!document.querySelector('#list [data-id=p2] .nts')] }"), [True, True])

    # ---- B11
    pg.evaluate("""() => { fClrAll(); for (let i = 0; i < 40; i++) db.papers.push(NEWF({...structuredClone(db.papers[4]), id: 'q' + i, title: 'Largo ' + i})); prpOpen([...Array(40)].map((_, i) => ({a: 'p1', b: 'q' + i, k: 'rel', o: 'sug', why: 'x', on: true})), 'Propuestas', 'intro'); }""")
    pg.locator('#imp .rprow input[type=checkbox]').nth(35).scroll_into_view_if_needed(); top = pg.evaluate("[$('#imp').scrollTop, $('#imp .rplist').scrollTop]")
    pg.locator('#imp .rprow input[type=checkbox]').nth(35).click()
    eq('B11: desmarcar una propuesta no mueve la lista ni quita el foco', [pg.evaluate("[$('#imp').scrollTop, $('#imp .rplist').scrollTop]") == top and sum(top) > 0, pg.evaluate("[...document.querySelectorAll('#imp .rprow input[type=checkbox]')].indexOf(document.activeElement)"), pg.evaluate("[PRP.L[35].on, $('#imp .pri').textContent]")], [True, 35, [False, 'Añadir 39 relaciones']])
    eq('B11: «Ninguna», y una sola marcada', pg.evaluate("() => { prpAll(false); const a = [document.querySelectorAll('#imp .rprow input:checked').length, $('#imp .pri').disabled]; prpAll(false); prpOn(0, true); return [...a, $('#imp .pri').textContent] }"), [0, True, 'Añadir 1 relación'])
    pg.evaluate("() => { $('#imp').close(); }")

    # ---- B12: teclado y nombres
    pg.evaluate(SEED); foc = "s => { const e = document.querySelector(s); e?.focus(); return document.activeElement === e }"
    eq('B12: el título de la tarjeta toma el foco', pg.evaluate(foc, '#list [data-id=p2] a.ctl'), True); pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
    eq('B12: … e Intro abre el paper', pg.evaluate("[$('#dlg').open, D?.id]"), [True, 'p2']); pg.evaluate("$('#dlg').close()")
    eq('B12: un filtro de etiqueta toma el foco', pg.evaluate(foc, '#tagF .chip[data-tag=t2]'), True); pg.keyboard.press('Enter')
    eq('B12: … Intro lo pone y el foco sigue en él', pg.evaluate("[[...F.tags], document.activeElement?.dataset.tag, document.activeElement?.getAttribute('aria-pressed')]"), [['t2'], 't2', 'true']); pg.keyboard.press(' ')
    eq('B12: … y Espacio lo quita', pg.evaluate("[[...F.tags], document.activeElement?.getAttribute('aria-pressed')]"), [[], 'false'])
    pg.evaluate("setView('table')")
    eq('B12: la cabecera «Año» toma el foco', pg.evaluate(foc, '#list th[data-col=year]'), True); pg.keyboard.press('Enter'); s1 = pg.evaluate("[F.sorts[0].k, F.sorts[0].d, document.activeElement?.dataset.col, document.activeElement?.getAttribute('aria-sort')]"); pg.keyboard.press('Enter')
    eq('B12: … Intro ordena y otro Intro invierte', [s1, pg.evaluate("[F.sorts[0].d, document.activeElement?.getAttribute('aria-sort')]")], [['year', 1, 'year', 'ascending'], [-1, 'descending']])
    pg.evaluate("setView('list')"); pg.evaluate(foc, '#list th[data-col=title]'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.wait_for_timeout(50)
    k = pg.evaluate(foc, '#list tr[data-id=p3] .ztl'); pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
    eq('B12: en la vista «Lista», el título también', [k, pg.evaluate("[KCUR, $('#dlg').open, D?.id]")], [True, ['p3', True, 'p3']])
    ax = """() => { const nm = c => c.getAttribute('aria-label') || [...(c.labels || [])].map(l => { const k = l.cloneNode(true); k.querySelectorAll('input,select,textarea,button').forEach(x => x.remove()); return k.textContent }).join(' ').trim(); return [...document.querySelectorAll('dialog[open] input:not([type=hidden]), dialog[open] select, dialog[open] textarea')].filter(c => !nm(c)).map(c => c.outerHTML.slice(0, 160)) }"""
    pg.evaluate("() => { $('#dlg').close(); DATA_ALL = true; openPaper('p3'); tabSet('data'); }"); pg.wait_for_timeout(100)
    eq('B12: en Datos, todos los campos tienen nombre', pg.evaluate(ax), [])
    eq('B12: … y es el del campo', pg.evaluate("['alias', 'accessed', 'pubDate'].map(k => document.querySelector(`#dlg [data-k=${k}]`)?.getAttribute('aria-label'))"), ['Título personalizado', 'Fecha de consulta', 'Fecha de publicación'])
    pg.click('#dlg label:has([data-k=alias]) .lt', position={'x': 5, 'y': 8}); eq('B12: pulsar el nombre lleva a su campo', pg.evaluate("document.activeElement?.dataset.k"), 'alias')
    pg.evaluate("() => { $('#dlg').close(); DATA_ALL = false; openCfg(); }"); pg.wait_for_timeout(100); eq('B12: el idioma, en Configuración', pg.evaluate("$('#cfgLang').getAttribute('aria-label').startsWith('Idioma · Language')"), True)
    pg.evaluate("() => { $('#cfg').close(); db.settings.export.fmt = 'txt'; openEx(); }"); pg.wait_for_timeout(100); eq('B12: y el estilo, en Exportar', pg.evaluate("[...document.querySelectorAll('#exOpts select')].find(s => /style/.test(s.dataset.onchange)).getAttribute('aria-label')"), 'Estilo de cita')

    # ---- B13: copiar dice la verdad, y «Copiar con formato» usa lo corregido
    pg.evaluate("() => { window.CLIP = []; window.CLIP_OK = true; Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async t => { if (!CLIP_OK) throw Error('no'); CLIP.push(t) }, write: async L => { if (!CLIP_OK) throw Error('no'); CLIP.push(await (await L[0].getType('text/html')).text()) }}}); const ec = document.execCommand.bind(document); document.execCommand = (c, ...a) => c === 'copy' ? CLIP_OK : ec(c, ...a); }")
    msg = "async f => { await window[f](); return $('#exMsg').textContent }"
    eq('B13: Exportar, cuando se copia', [pg.evaluate(msg, 'exCopy'), pg.evaluate(msg, 'exCopyRich')], ['Copiado ✓', 'Copiado con formato ✓'])
    pg.evaluate("CLIP_OK = false"); eq('B13: Exportar, cuando no', [pg.evaluate(msg, 'exCopy'), pg.evaluate(msg, 'exCopyRich')], ['No se pudo copiar', 'No se pudo copiar'])
    pg.evaluate("CLIP_OK = true"); r = pg.evaluate("async () => { const L = exList(), o = ex(), t = $('#exText'), it = exHtml(L, o).includes('<i>'); t.value = t.value.replace('Paper p1', 'Título <b> corregido'); CLIP.length = 0; await exCopyRich(); const h = CLIP[0]; return [it, h.includes('Título &lt;b&gt; corregido'), h.includes('Paper p1'), h.includes('Paper p2'), (h.match(/<i>/g) || []).length === (exHtml(L, o).match(/<i>/g) || []).length] }")
    eq('B13: «Copiar con formato» lleva lo corregido, y conserva la cursiva del resto', r, [True, True, False, True, True])
    pg.evaluate("() => { $('#ex').close(); CLIP_OK = false; setView('cards'); }"); pg.evaluate("copyCardCite('p1', document.querySelector('#list [data-id=p1] .cpb'))"); pg.wait_for_timeout(50)
    eq('B13: la cita de la tarjeta', pg.evaluate("[document.querySelector('#list [data-id=p1] .cpb').textContent, $('#toast span').textContent]"), ['📋', 'No se pudo copiar.'])
    pg.evaluate("() => { openPaper('p1'); tabSet('cite'); }"); eq('B13: la cita en el editor', pg.evaluate("async () => { const b = $('#dlg .cbtns button'), r = []; await copyC(mainSty(), 0, b); r.push(b.textContent); CLIP_OK = true; b.textContent = 'Copiar'; await copyC(mainSty(), 1, b); return [...r, b.textContent] }"), ['No se pudo copiar', 'Copiado ✓'])
    eq('B13: y las anotaciones', pg.evaluate("async () => { const a = await copyText('x'); CLIP_OK = false; const z = await copyText('x'); CLIP_OK = true; return [a, z] }"), [True, False]); pg.evaluate("$('#dlg').close()")

    # ---- C1
    pg.evaluate(SEED)
    eq('C1: singulares', pg.evaluate("""() => { const r = []; db.trash.push({paper: structuredClone(db.papers[4]), at: new Date(Date.now() - 4.5 * 864e5).toISOString(), by: []}); trOpen(); r.push(/queda 1 día(?!s)/.test($('#tr').textContent)); $('#tr').close();
      SEL.add('p1'); openEx(); r.push($('#exMsg').textContent); $('#ex').close(); SEL.clear();
      db.papers[4].title = db.papers[0].title; db.papers[4].notes = [{id: 'k', sectionId: '', content: 'x'}]; dpOpen(); r.push(/1 nota · 1 etiqueta · 0 relaciones/.test($('#dp').textContent)); $('#dp').close();
      grOpen(); r.push(/· 1 relación/.test($('#grInfo').textContent)); $('#gr').close(); return r }"""), [True, '1 paper', True, True])
    # ---- C2
    pg.evaluate("() => { openPaper('p2'); tabSet('notes'); D.url = 'ejemplo.com'; DATA_FOLD.add('links'); commit(); }"); pg.wait_for_timeout(80)
    eq('C2: con la URL mal escrita, Guardar lleva a su campo', pg.evaluate("[tab, $('#dlg').open, $('#dlg [data-k=url]').offsetParent !== null, document.activeElement?.dataset.k]"), ['data', True, True, 'url']); pg.evaluate("$('#dlg').close()")
    # ---- D5
    eq('D5: el texto de ayuda del buscador cabe', pg.evaluate("() => { const q = $('#q'), s = getComputedStyle(q), c = document.createElement('canvas').getContext('2d'); c.font = s.font; return [q.placeholder, c.measureText(q.placeholder).width <= q.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)] }"), ['Buscar, autor:, año:, #…', True])
    # ---- D6
    pg.evaluate("setView('cards')"); seen = []
    for i in range(4): pg.locator('#tbView button').nth(i).click(); seen.append(pg.evaluate("[viewOf(), [...document.querySelectorAll('#tbView button')].map(b => b.getAttribute('aria-pressed') === 'true' && b.classList.contains('on')).indexOf(true)]"))
    eq('D6: un botón por vista, con la actual marcada', seen, [['cards', 0], ['grid', 1], ['table', 2], ['list', 3]])
    if shots: pg.screenshot(path=shots + '/lista_vistas.png')
    # ---- D7
    pg.evaluate("() => { setView('cards'); for (let i = 0; i < 40; i++) db.papers.push(NEWF({...structuredClone(db.papers[4]), id: 'q' + i, title: 'Largo ' + i})); render(); scrollTo(0, 0); ibFoldSet(true); }")
    vis = "() => { const r = $('#inbox').getBoundingClientRect(); return !$('#inbox').hidden && r.bottom > 0 && r.top >= 0 && r.top < innerHeight - 60 }"
    pg.evaluate("inboxAdd([{file: new File(['%PDF-1.4'], 'nuevo.pdf', {type: 'application/pdf'})}])"); pg.wait_for_timeout(200); antes = pg.evaluate(vis); T = pg.evaluate("[...document.querySelectorAll('#toast button')].map(x => x.textContent)")
    if 'Ver' in T: pg.click('#toast button:has-text("Ver")')
    pg.wait_for_timeout(700)
    eq('D7: el aviso ofrece «Ver», que lleva a la bandeja abierta y deja libres sus botones', [antes, T, pg.evaluate(vis), pg.evaluate("[$('#toast').hidden, !!$('#inbox .ibb')]")], [False, ['Ver', 'Deshacer', '✕'], True, [True, True]])
    if shots: pg.screenshot(path=shots + '/bandeja_ver.png')
    pg.evaluate("() => { db.settings.inboxBtn = true; IB.shown = false; scrollTo(0, 0); render(); inboxShow(); }"); pg.wait_for_timeout(700); eq('D7: también si la bandeja se abre con su botón', pg.evaluate(vis), True)

    # ---- v0.67.2: rendimiento y retoques visuales
    eq('buscar duplicados calcula una sola vez los fragmentos de cada título', pg.evaluate("""() => { const o = titleSim; let n = 0, otra = 0; titleSim = (a, b, G) => { n++; if (!G || G(a) !== G(a)) otra++; return o(a, b, G); };
        try { db.papers = Array.from({length: 60}, (_, i) => NEWF({...structuredClone(db.papers[4]), id: 'd' + i, doi: '', title: 'Exposiciones ' + [1, 2, 3, 4, 5].map(k => (Math.imul(i * 31 + k, 2654435761) >>> 0).toString(36).replace(/\\d/g, d => 'qwrtypsdfg'[d])).join(' ')}));
          db.papers[1].title = db.papers[0].title + ' ampliada'; const g = dpGroups(); return [g.length, g[0].map(p => p.id).sort(), n > 0, otra]; } finally { titleSim = o; } }"""), [1, ['d0', 'd1'], True, 0])
    pg.evaluate("() => { db.papers.forEach(p => { p.title = 'Un título bastante largo que ocupa más de una línea en la tarjeta de dos columnas y aún sigue'; p.pdf = {name: 'x.pdf'}; }); F.group = false; setView('grid'); }"); pg.wait_for_timeout(300)
    eq('el título va al lado de la portada, no debajo', pg.evaluate("() => { const c = [...document.querySelectorAll('#list .card')].find(c => c.querySelector('.th .pimg')), i = c.querySelector('.pimg').getBoundingClientRect(), h = c.querySelector('h3').getBoundingClientRect(); return h.left >= i.right && h.top < i.bottom; }"), True)
    pg.evaluate("db.settings.inboxBtn = false; db.inbox = []; render(); $('#ibBtn').hidden = true; $('#pjName').value = 'Tesis doctoral'; pjSize($('#pjName')); path = 'biblioteca_de_la_tesis.json'; hdr()")
    for w in (700, 768, 850, 1000, 1300):
        pg.set_viewport_size({'width': w, 'height': 900}); pg.evaluate("$('#syncBtn').hidden = false; fitBars()"); pg.wait_for_timeout(120)
        eq(f'cabecera a {w} px: el proyecto no queda debajo de los botones', pg.evaluate("() => $('#pjBtn').getBoundingClientRect().right <= $('header > .row').getBoundingClientRect().left && document.documentElement.scrollWidth <= innerWidth"), True)

    # ---- v0.67.3: elegir con el ratón en la vista Lista, con el panel derecho abierto
    pg.evaluate("() => { $('#toast').hidden = true; }"); pg.evaluate(SEED); pg.evaluate("() => { setView('list'); rpToggle(true); rpClear(); scrollTo(0, 0); }"); pg.wait_for_timeout(200)
    def clic(i, dx=0, mods=()):
        r = pg.locator(f'#list tr[data-id={i}] td.c-author').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        for m in mods: pg.keyboard.down(m)
        pg.mouse.move(x, y); pg.mouse.down()
        if dx: pg.mouse.move(x + dx, y + 1, steps=4)
        pg.mouse.up()
        for m in mods: pg.keyboard.up(m)
        pg.wait_for_timeout(600)   # que dos clics seguidos no cuenten como uno doble
        return pg.evaluate("[KCUR, RP.id, document.querySelector('#list .kcur')?.dataset.id ?? '']")
    eq('Lista con panel: cada clic elige el paper y la ficha lo sigue', [clic('p1'), clic('p2'), clic('p3')], [['p1'] * 3, ['p2'] * 3, ['p3'] * 3])
    eq('… también si el ratón se mueve un poco al pulsar', [clic('p1', 8), clic('p2', 8)], [['p1'] * 3, ['p2'] * 3])
    eq('… otro clic en el elegido lo suelta', clic('p2'), ['', '', ''])
    clic('p1'); eq('… y Ctrl + clic selecciona varios sin soltar la ficha', [clic('p1', 0, ['Control']), clic('p3', 0, ['Control']), pg.evaluate('[...SEL].sort()')], [['p1'] * 3, ['p3'] * 3, ['p1', 'p3']])
    pg.evaluate("selClear?.()") if pg.evaluate("typeof selClear === 'function'") else pg.evaluate("SEL.clear()")
    pg.locator('#list tr[data-id=p2] td.c-author').dblclick(); pg.wait_for_timeout(200); eq('… y el doble clic abre el editor', pg.evaluate("[$('#dlg').open, D?.id]"), [True, 'p2'])
    eq('sin errores de JavaScript', errs, [])
    b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

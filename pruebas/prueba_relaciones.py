# Pruebas de las relaciones entre papers (v0.41, Chromium): la bibliografía del PDF (pestaña Referencias, 🔗 «cita a», propuestas al abrir,
# «Buscar en tus PDF», «Citas que faltan»), tipos, notas y páginas de cada relación, sugerencias, el filtro y el orden, y el gráfico nuevo
# (sin amontonarse, vistas, foco, búsqueda). Usa pruebas/prueba_rel_a.pdf (referencias numeradas) y pruebas/prueba_rel_b.pdf (autor-año).
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
sys.path.insert(0, str(folder / 'pruebas'))
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2024, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', ...o})"
FILE = "(async f => new File([await (await fetch('pruebas/' + f)).blob()], f, {type: 'application/pdf'}))"
PORT = 8797
from drive_falso import STORE, drive
SEED = """(async () => { db.settings.pdfTab = 'app'; db.settings.vwMode = 'full'; db.papers.length = 0;
  db.papers.push(P('pa', 'Paper A: memoria y aprendizaje', {pdf: {name: 'prueba_rel_a.pdf'}}), P('pb', 'Paper B: atención', {pdf: {name: 'prueba_rel_b.pdf'}}),
    P('g', 'Working memory limits learning', {authors: ['Garcia, Ana'], year: 2020, doi: '10.1234/wm.2020.1'}),
    P('l', 'Attention and cognitive load in the classroom: a field study', {authors: ['Lopez, María', 'Ruiz, Pedro'], year: 2018}),
    P('c', 'Spaced repetition and long term memory consolidation', {authors: ['Chen, Li'], year: 2015}),
    P('x', 'Something completely different about plants', {authors: ['Otro, Uno'], year: 2001}));
  PDF_FILES.set('pa', await FILE('prueba_rel_a.pdf')); PDF_FILES.set('pb', await FILE('prueba_rel_b.pdf')); markDirty(); render(); })()"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 800}, service_workers='block')
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        A.add_init_script("window.ASK_AUTO = 'accept'")
        A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate(f"window.P = {PAPER}; window.FILE = {FILE}; 0")
        A.evaluate(SEED); A.wait_for_timeout(300)
        ref = lambda pid: A.evaluate(f"db.papers.find(p => p.id === '{pid}').refTo")
        # ---- emparejar una referencia con la biblioteca
        M = lambda s: A.evaluate(f"(h => h ? [h.p.id, h.cf] : null)(relMatch({json.dumps(s)}))")
        eq('por DOI', M('Garcia, A. (2020). Something else. https://doi.org/10.1234/wm.2020.1'), ['g', 'alta'])
        eq('por título completo', M('Lopez, M., & Ruiz, P. (2018). Attention and cognitive load in the classroom: a field study. Learning, 5.'), ['l', 'alta'])
        eq('un título que no está no empareja', M('Nobody, Z. (2019). A missing classic of memory research. Old Journal, 1, 1-2.'), None)
        eq('palabras sueltas no bastan', M('Smith (2010). Memory and learning in plants.'), None)
        # ---- el visor completo: la pestaña Referencias con ✓ Abrir y 🔗
        A.evaluate("pdfOpen('pa')"); A.wait_for_timeout(2000)
        eq('el visor está abierto en modo completo', A.evaluate("[$('#vw').open, vfMode(), vfOn('relpdf')]"), [True, 'full', True])
        A.evaluate("VW.tab = 'refs'; vwSide(true); vwSideDraw()"); A.wait_for_timeout(2500)
        rows = A.evaluate("[...document.querySelectorAll('#vw .lcref')].map(r => [r.querySelector('.ok') ? r.querySelector('.ok').textContent : '', !!r.querySelector('.lcl'), r.querySelector('small').textContent])")
        eq('4 referencias, 3 en la biblioteca con ✓ Abrir y 🔗', [[r[0], r[1]] for r in rows], [['✓ Abrir', True], ['✓ Abrir', True], ['✓ Abrir', True], ['', False]])
        eq('cada referencia dice en qué páginas se cita', [r[2] for r in rows], ['[1] · p. 3 · citada en p. 1, 2', '[2] · p. 3 · citada en p. 1', '[3] · p. 3 · citada en p. 1, 2', '[4] · p. 3 · citada en p. 2'])
        eq('botón para enlazar todas', A.evaluate("$('#vw .lclinkall')?.textContent"), '🔗 Enlazar 3 como «cita a»')
        A.click('#vw .lcref:nth-child(2) .lcl'); A.wait_for_timeout(300)
        eq('🔗 enlaza «cita a» con origen PDF y páginas', [ref('pa'), A.evaluate("rmGet(db.papers[0], 'ref', 'g')")], [['g'], {'o': 'pdf', 'pg': [1, 2], 'at': A.evaluate('rmToday()')}])
        A.click('#vw .lclinkall'); A.wait_for_timeout(300)
        eq('enlazar todas', sorted(ref('pa')), ['c', 'g', 'l'])
        eq('ya no ofrece enlazar', A.evaluate("$('#vw .lcnote').textContent.includes('todas enlazadas')"), True)
        A.click('#vw .lcref:nth-child(2) .lcl.on'); A.wait_for_timeout(300)
        eq('quitar una la recuerda para no proponerla otra vez', [sorted(ref('pa')), A.evaluate("rnHas(db.papers[0], 'ref', 'g')")], [['c', 'l'], True])
        A.click('#vw .lcref:nth-child(2) .ok'); A.wait_for_timeout(500)
        eq('✓ Abrir sigue abriendo el paper citado', A.evaluate("$('#dlg').open && $('#dlg').textContent.includes('Working memory limits learning')"), True)
        A.evaluate("$('#dlg').open && $('#dlg').close(); vwClose()"); A.wait_for_timeout(300)
        eq('la bibliografía queda guardada en este navegador', A.evaluate("(async () => (await rbAll()).size)()"), 1)
        # ---- al abrir: propone las que faltan (preguntar) o las enlaza solas (auto)
        A.evaluate(SEED); A.evaluate("(async () => { for (const k of (await rbAll()).keys()) await idb('readwrite', st => st.delete('lcbib:' + k)); })()"); A.wait_for_timeout(300)
        A.evaluate("db.settings.relPdf = 'auto'; pdfOpen('pa')"); A.wait_for_timeout(7000)
        eq('en «enlazar solas» se enlazan las seguras al abrir', sorted(ref('pa') or []), ['c', 'g', 'l'])
        eq('y avisa con Deshacer', A.evaluate("(t => !t.hidden && t.textContent.includes('Enlazadas 3') && t.textContent.includes('Deshacer'))($('#toast'))"), True)
        A.evaluate("vwClose()"); A.wait_for_timeout(300)
        A.evaluate(SEED); A.wait_for_timeout(200)
        A.evaluate("db.settings.relPdf = 'ask'; pdfOpen('pa')"); A.wait_for_timeout(7000)
        eq('en «preguntar» no enlaza y ofrece Revisar', [ref('pa'), A.evaluate("(t => !t.hidden && t.textContent.includes('3 papers de tu biblioteca') && t.textContent.includes('Revisar'))($('#toast'))")], [[], True])
        A.evaluate("vwClose()"); A.wait_for_timeout(300)
        # ---- «Buscar en tus PDF» y la ventana de propuestas
        A.evaluate("rbScanAll()"); A.wait_for_timeout(6000)
        eq('la ventana de propuestas sale con las seguras marcadas', A.evaluate("[$('#imp').open, [...document.querySelectorAll('#imp .rprow')].map(r => r.querySelector('input').checked)]"), [True, [True, True, True, True]])
        eq('propone A→Garcia, A→Lopez, A→Chen y B→Lopez', sorted(A.evaluate("PRP.L.map(x => x.a + '>' + x.b)")), ['pa>c', 'pa>g', 'pa>l', 'pb>l'])
        A.evaluate("prpOn(3, false); prpGo()"); A.wait_for_timeout(300)
        eq('se añaden las marcadas', [len(ref('pa')) + len(ref('pb')), A.evaluate("PRP.L.filter(x => !x.on).map(x => x.a + '>' + x.b)")], [3, A.evaluate("PRP.L.filter(x => !x.on).map(x => x.a + '>' + x.b)")])
        nos = A.evaluate("db.papers.filter(p => p.relNo).map(p => [p.id, p.relNo])")
        eq('la desmarcada no se vuelve a proponer', len(nos), 1)
        # ---- citas que faltan (Nobody 2019 lo citan los dos PDF)
        A.evaluate("relMissPdf()"); A.wait_for_timeout(1500)
        eq('«Citas que faltan» lista la que citan los dos', A.evaluate("$('#imp').open && $('#imp').textContent.includes('A missing classic') && $('#imp').textContent.includes('2 ')"), True)
        A.evaluate("$('#imp').close()")
        bb = A.evaluate("(async () => [...(await rbAll()).values()].find(e => e.pid === 'pb').refs.map(r => [r.s.slice(0, 6), r.pg]))()")
        eq('autor-año: la bibliografía del PDF B y dónde se cita cada una', bb, [['Lopez,', [1]], ['Nobody', [1]]])
        # ---- autor-año: «Lopez y Ruiz (2018)» bajo el ratón lleva a su referencia
        A.evaluate("pdfOpen('pb')"); A.wait_for_timeout(2200)
        ay = A.evaluate("""(async () => { const sp = [...document.querySelectorAll('#vw .vwp[data-i="0"] .textLayer span')].find(s => s.textContent.includes('Lopez')); if (!sp) return 'sin texto';
          const r = sp.getBoundingClientRect(), a = lcAuthYearAt(r.left + 3, r.top + r.height / 2); if (!a) return null; const L = await lcBib(), e = lcAuthYearRef(L, a); return [a.sur, a.y, e && e.s.slice(0, 6)]; })()""")
        eq('autor-año bajo el ratón: se reconoce y se encuentra en la bibliografía', ay, ['lopez', '2018', 'Lopez,'])
        A.evaluate("vwClose()"); A.wait_for_timeout(300)
        # ---- un paper nuevo que ya citaban tus PDF: propone el enlace al revés
        A.evaluate("db.settings.relPdf = 'ask'; db.papers.push(P('nb', 'A missing classic of memory research', {authors: ['Nobody, Zoe'], year: 2019})); markDirty(); rbNewPapers(['nb'])"); A.wait_for_timeout(800)
        eq('al añadir un paper avisa de que tus PDF ya lo citaban', A.evaluate("(t => !t.hidden && t.textContent.includes('2 de tus papers citan'))($('#toast'))"), True)
        A.evaluate("db.settings.relPdf = 'auto'; rbNewPapers(['nb'])"); A.wait_for_timeout(800)
        eq('en «enlazar solas» se enlazan A→nuevo y B→nuevo', [('nb' in ref('pa')), ('nb' in ref('pb'))], [True, True])
        A.evaluate("db.settings.relPdf = 'ask'")
        # ---- tipo, nota y páginas de una relación
        A.evaluate("relLink('g', 'c', 'rel', {o: 'sug'}); openPaper('g')"); A.wait_for_timeout(400)
        A.evaluate("viewRel('g')"); A.wait_for_timeout(400)
        eq('la ventana de relaciones lista las del paper', A.evaluate("document.querySelectorAll('#rv .rvr').length >= 1"), True)
        A.evaluate("rvSet('rel', 'c', 't', 'contradice')"); A.evaluate("rvSet('rel', 'c', 'n', 'lo contradice')"); A.wait_for_timeout(200)
        eq('tipo y nota se guardan y valen en los dos sentidos', [A.evaluate("rmGet(db.papers.find(p => p.id === 'g'), 'rel', 'c').t"), A.evaluate("rmGet(db.papers.find(p => p.id === 'c'), 'rel', 'g').t"), A.evaluate("rmGet(db.papers.find(p => p.id === 'g'), 'rel', 'c').n")], ['contradice', 'contradice', 'lo contradice'])
        A.evaluate("['#rv', '#dlg', '#imp'].forEach(s => $(s)?.open && $(s).close())")
        # ---- sugerencias: dos papers con los mismos autores y versión del mismo título
        A.evaluate("db.papers.push(P('v1', 'Deep habits of learners', {authors: ['Zeta, Ana', 'Beta, Bo']}), P('v2', 'Deep habits of learners', {authors: ['Zeta, Ana', 'Beta, Bo'], year: 2025})); markDirty()")
        s = A.evaluate("relSugs().filter(o => [o.a, o.b].sort().join() === 'v1,v2')[0]")
        eq('sugiere los de mismo título y autores como versión', [bool(s), s and s.get('t')], [True, 'version'])
        # ---- lista: filtro «sin relaciones» y orden «más citado en tu biblioteca»
        A.evaluate("F.norel = true; render()"); A.wait_for_timeout(200)
        eq('filtro sin relaciones', sorted(A.evaluate("[...document.querySelectorAll('.card[data-id]')].map(c => c.dataset.id)")), sorted(A.evaluate("db.papers.filter(p => !relCount(p)).map(p => p.id)")))
        A.evaluate("F.norel = false; render()")
        # ---- el gráfico
        A.evaluate("GR.all = true; grOpen()"); A.wait_for_timeout(800)
        eq('el gráfico se abre con un punto por paper', A.evaluate("[$('#gr').open, document.querySelectorAll('#grSvg .nd').length]"), [True, A.evaluate('db.papers.length')])
        pos = A.evaluate("[...document.querySelectorAll('#grSvg .nd')].map(n => n.getAttribute('transform'))")
        eq('ningún punto encima de otro', len(set(pos)), len(pos))
        for v in ['time', 'cols', 'matrix', 'force']:
            A.evaluate(f"grSet('view', '{v}')"); A.wait_for_timeout(300)
            eq(f'vista {v} se dibuja', A.evaluate("!!document.querySelector('#grSvg, .grmx')"), True)
        A.evaluate("grFocus('pa')"); A.wait_for_timeout(300)
        eq('foco en un paper muestra sus vecinos', A.evaluate("document.querySelectorAll('#grSvg .nd').length < db.papers.length"), True)
        # ---- las bibliografías a Drive (opcional, en un JSON aparte en la carpeta oculta) y de vuelta en otro dispositivo
        c.route('https://www.googleapis.com/**', drive)
        A.evaluate("(async () => { db.settings.relBibDrive = false; await rbDriveSync('tok', PJ.cur, await syLs('tok')); })()"); A.wait_for_timeout(500)
        eq('apagado: no sube nada', [v['name'] for v in STORE.values() if 'bibs' in v['name']], [])
        A.evaluate("(async () => { db.settings.relBibDrive = true; await rbDriveSync('tok', PJ.cur, await syLs('tok')); })()"); A.wait_for_timeout(800)
        f = [v for v in STORE.values() if v['name'] == 'gpapers-bibs.json']
        eq('encendido: sube un solo gpapers-bibs.json', len(f), 1)
        eq('el JSON lleva las referencias de los dos PDF', f and sorted(e['pid'] for e in json.loads(f[0]['content'])['bibs'].values()), ['pa', 'pb'])
        c2 = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 800}, service_workers='block'); c2.route('https://www.googleapis.com/**', drive)
        B = c2.new_page(); B.on('pageerror', lambda e: errs.append(str(e))); B.goto(f'http://localhost:{PORT}/index.html'); B.wait_for_timeout(1000); B.evaluate(f"window.P = {PAPER}; window.FILE = {FILE}; 0")
        B.evaluate(SEED); B.wait_for_timeout(300)
        B.evaluate("(async () => { db.settings.relBibDrive = true; await rbDriveSync('tok', PJ.cur, await syLs('tok')); })()"); B.wait_for_timeout(800)
        eq('otro dispositivo las recibe sin leer los PDF', B.evaluate("(async () => [...(await rbAll()).values()].map(e => e.pid).sort())()"), ['pa', 'pb'])
        c2.close()
        eq('sin errores', errs, [])
    finally:
        srv.terminate()
    b.close()
print(f'{n - fail}/{n} pruebas pasan')
sys.exit(1 if fail else 0)

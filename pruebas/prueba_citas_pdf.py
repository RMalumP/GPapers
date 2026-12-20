# Pruebas de las citas del texto en el visor de PDF (v0.42, Chromium): bibliografía a tres columnas con cabecera y pie repetidos, columnas con un
# hueco estrecho, citas con números volados (rangos, listas) sin confundir exponentes ni afiliaciones, citas «(n)» sin confundir «Fig. (2)», «f(1)»,
# listas ni años, el clic (ir a la referencia), el clic derecho (la tarjeta con la búsqueda rápida), y la pestaña Referencias (filtro, ‹ ›, 🔎, «faltan»).
# Usa pruebas/prueba_citas.pdf y pruebas/prueba_citas_par.pdf (se hacen con pruebas/hacer_pdf_citas.py).
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2024, venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', ...o})"
FILE = "(async f => new File([await (await fetch('pruebas/' + f)).blob()], f, {type: 'application/pdf'}))"
PORT = 8798
SEED = """(async () => { db.settings.pdfTab = 'app'; db.settings.vwMode = 'full'; db.papers.length = 0;
  db.papers.push(P('s', 'Volados', {pdf: {name: 'prueba_citas.pdf'}}), P('q', 'Paréntesis', {pdf: {name: 'prueba_citas_par.pdf'}}));
  PDF_FILES.set('s', await FILE('prueba_citas.pdf')); PDF_FILES.set('q', await FILE('prueba_citas_par.pdf')); markDirty(); render(); })()"""
CITES = "LC.cit && [...LC.cit.pages].flatMap(([i, v]) => v.map(c => [i, c.lbl, c.ks.map(k => LC.bib[k].n)]))"
CENTER = """(sel => { const el = document.querySelectorAll('#vw .vwp[data-i="0"] .lccite')[sel]; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 800}, service_workers='block')
        c.route('https://api.openalex.org/**', lambda r: r.fulfill(status=404, body='{}'))
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
        A.add_init_script("window.ASK_AUTO = 'accept'")
        A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate(f"window.P = {PAPER}; window.FILE = {FILE}; 0")
        A.evaluate(SEED); A.wait_for_timeout(300)
        # ---- columnas: tres en la bibliografía, sin cabecera ni pie
        eq('bloques de la bibliografía: título, tres columnas, cabecera y pie aparte', A.evaluate("""(async () => { const doc = await (await vwLib()).getDocument({data: await (await fetch('pruebas/prueba_citas.pdf')).arrayBuffer()}).promise;
            const pg = await doc.getPage(2), v = pg.getViewport({scale: 1}); return vxColsOf(vxLinesTc(await pg.getTextContent(), v), v.width).map(b => b.lines[0].s.slice(0, 12)); })()"""),
           ['Revista de P', '1. Adams J, ', '5. Hall Q, I', 'data in educ', 'Downloaded f'])
        A.evaluate("pdfOpen('s')"); A.wait_for_timeout(5000)
        eq('el visor está abierto en modo completo con las citas', A.evaluate("[$('#vw').open, vfMode(), vfOn('cites')]"), [True, 'full', True])
        bib = A.evaluate("LC.bib.map(r => [r.n, r.s])")
        eq('las 12 referencias, en orden', [r[0] for r in bib], list(range(1, 13)))
        eq('una referencia que pasa a la columna siguiente sale entera', bib[8][1], '9. Nash W, Owen X. Claims and data in education research today. Data Educ 2009;11:80-89.')
        eq('el pie de página no se mete en la última', bib[11][1], '12. Scott B. The last reference of the list. Last Ref 2012;14:110-119.')
        eq('no falta ninguna', A.evaluate("lcMissing(LC.bib)"), [])
        eq('citas voladas: rangos y listas, sin el exponente 10² ni las afiliaciones', A.evaluate(CITES),
           [[0, '1', [1]], [0, '2', [2]], [0, '3', [3]], [0, '4-6', [4, 5, 6]], [0, '7', [7]], [0, '8', [8]], [0, '9', [9]], [0, '10', [10]], [0, '11', [11]], [0, '12', [12]]])
        eq('el estilo del documento: volados', A.evaluate("LC.cit.kinds"), {'sup': True})
        eq('subrayadas en la página', A.evaluate("document.querySelectorAll('#vw .vwp[data-i=\"0\"] .lccite').length"), 10)
        A.evaluate("lcMarkSet(0)"); A.wait_for_timeout(200)
        eq('quitar el azul: no se ven, pero siguen ahí', A.evaluate("[getComputedStyle(document.querySelector('#vw .lccites')).display, !!lcCiteAt(...(r => [r.left + r.width / 2, r.top + r.height / 2])(lcCiteR({p: VW.pages[0], c: LC.cit.pages.get(0)[0]})))]"), ['none', True])
        A.evaluate("lcMarkSet(1)"); A.wait_for_timeout(200)
        eq('volver a marcarlas', A.evaluate("getComputedStyle(document.querySelector('#vw .lccites')).display"), 'block')
        eq('«citada en p.» con los volados', A.evaluate("LC.bib[4].pg"), [1])
        # ---- clic derecho: la tarjeta; clic: a la referencia, con «↩ Volver»
        x, y = A.evaluate(CENTER + '(1)')
        A.mouse.click(x, y, button='right'); A.wait_for_timeout(500)
        eq('clic derecho: tarjeta con la referencia [2]', A.evaluate("!$('#lcCard').hidden && $('#lcCard .vwk').textContent"), '❝ Referencia [2]')
        eq('la tarjeta trae la búsqueda rápida', A.evaluate("[...document.querySelectorAll('#lcCard .lcweb button')].map(b => b.textContent)"), ['🎓 Google Académico', '🩺 PubMed', '🌐 Google', '🔗 CrossRef', '📋'])
        A.evaluate("lcHide()"); x, y = A.evaluate(CENTER + '(3)')
        A.mouse.click(x, y, button='right'); A.wait_for_timeout(500)
        eq('un rango: la tarjeta con las tres', A.evaluate("[$('#lcCard .vwk').textContent, document.querySelectorAll('#lcCard .lcmr').length]"), ['❝ 3 referencias [4-6]', 3])
        A.evaluate("lcHide()"); A.mouse.move(2, 2); A.wait_for_timeout(200)
        x, y = A.evaluate(CENTER + '(0)')
        A.mouse.click(x, y); A.wait_for_timeout(700)
        eq('clic: va a la bibliografía y deja volver', A.evaluate("[VW.cur, LN.back.length, $('#vwBack .lnbk').textContent]"), [1, 1, '↩ Volver a la p. 1'])
        A.evaluate("lnBack()"); A.wait_for_timeout(300)
        # ---- pestaña Referencias
        A.evaluate("VW.tab = 'refs'; vwSide(true); vwSideDraw()"); A.wait_for_timeout(800)
        eq('cuenta las citas del texto', A.evaluate("$('#vw .lcnote').textContent"), '12 referencias · 0 ya en tu biblioteca · 10 citas en el texto · 🔵 Quitar el azul')
        A.fill('#vw .lcq input', 'practice'); A.wait_for_timeout(200)
        eq('filtrar por palabra', [A.evaluate("$('#vw .lcqn').textContent"), A.evaluate("[...document.querySelectorAll('#vw .lcref:not([hidden])')].map(r => +r.dataset.k + 1)")], ['6 de 12', [1, 3, 4, 5, 7, 11]])
        A.fill('#vw .lcq input', ''); A.wait_for_timeout(200)
        eq('sin filtro, todas', A.evaluate("document.querySelectorAll('#vw .lcref:not([hidden])').length"), 12)
        A.click('#vw .lcref[data-k="4"] .lcsteps .lcra:last-child'); A.wait_for_timeout(400)
        eq('› lleva a donde se cita', A.evaluate("[VW.cur, $('#vw .lcref[data-k=\"4\"] .lcst').textContent]"), [0, '1/1'])
        A.click('#vw .lcref[data-k="1"] button[aria-label="Buscar la referencia"]'); A.wait_for_timeout(300)
        eq('🔎 abre el menú de búsqueda', A.evaluate("[...document.querySelectorAll('#ctx button')].map(b => b.textContent)"), ['🎓 Google Académico', '🩺 PubMed', '🌐 Google', '🔗 CrossRef', '📋 Copiar la referencia'])
        eq('la búsqueda va sin el número', A.evaluate("lcQ(LC.bib[1].s)"), 'Clark L. Feedback from experts and novices. Med Test 2002;4:10-19.')
        A.evaluate("ctxClose()")
        # ---- apagar la función quita los subrayados
        A.evaluate("db.settings.vwFeat = {f: {cites: false}}; vfChanged()"); A.wait_for_timeout(300)
        eq('función apagada: sin subrayados ni clic', A.evaluate("[document.querySelectorAll('#vw .lccite').length, lcCiteAt(10, 10)]"), [0, None])
        A.evaluate("db.settings.vwFeat = {}; vfChanged(); vwClose()"); A.wait_for_timeout(400)
        # ---- citas «(n)»
        A.evaluate("pdfOpen('q')"); A.wait_for_timeout(5000)
        eq('«(n)»: sin Fig. (2), f(1), listas ni años', A.evaluate(CITES), [[0, '1', [1]], [0, '2', [2]], [0, '3', [3]], [0, '4-5', [4, 5]], [0, '3', [3]]])
        eq('el estilo del documento: paréntesis', A.evaluate("LC.cit.kinds"), {'par': True})
        # ---- una bibliografía con huecos: lo dice
        eq('faltan: los números que no se leyeron', A.evaluate("lcMissing([{n: 1}, {n: 2}, {n: 4}, {n: 7}])"), [3, 5, 6])
        A.evaluate("vwClose()"); A.wait_for_timeout(300)
        eq('sin errores', errs, [])
    finally:
        srv.terminate()
    b.close()
print(f'{n - fail}/{n} pruebas pasan')
sys.exit(1 if fail else 0)

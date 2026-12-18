# Pruebas (v40.33): el visor de PDF como lector de papers, solo en el visor completo. Tarjeta de la referencia al pasar el ratón por una cita
# (con enlace o «[1]» en el texto), índice sacado del texto en un PDF sin índice y pestaña Referencias para añadirlas a GPaper.
# Reutiliza el «paper» de prueba de prueba_visor_v408.py. Uso: python3 pruebas/prueba_visor_lector.py .   (LECTOR_SHOTS=carpeta para capturas)
import sys, json, os, pathlib, subprocess, time, re
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
SHOTS = os.environ.get('LECTOR_SHOTS')
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want: fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
    else: print('ok  ', name)
src = (pathlib.Path(__file__).parent / 'prueba_visor_v408.py').read_text(encoding='utf-8')
G = {}; exec(src[src.index('PAPER = '):src.index('PORT = ')], G)   # PAPER, MAKE, FILE, FILE2, CR_WORK y CR_OLD
PAPER, MAKE, FILE, FILE2, CR_WORK, CR_OLD = G['PAPER'], G['MAKE'], G['FILE'], G['FILE2'], G['CR_WORK'], G['CR_OLD']
OA_DEEP = {'display_name': 'Deep models of attention in reading', 'doi': 'https://doi.org/10.1234/abcd.5678', 'publication_year': 2019, 'cited_by_count': 42, 'open_access': {'is_oa': True},
           'authorships': [{'author': {'display_name': 'Lucía García'}}], 'primary_location': {'source': {'display_name': 'Cognitive Science'}},
           'abstract_inverted_index': {'We': [0], 'model': [1], 'attention': [2], 'while': [3], 'reading.': [4]}}
OA_OLD = {'display_name': 'Old reading habits of scientists', 'publication_year': 2020, 'cited_by_count': 3, 'authorships': [{'author': {'display_name': 'John Smith'}}], 'primary_location': {'source': {'display_name': 'Journal of Tests'}}}
def openalex(r):
    u = r.request.url
    body = OA_DEEP if '/works/doi:' in u else {'results': [{'display_name': 'Something else entirely'}, OA_OLD] if 'Old' in u or 'Smith' in u else []}
    r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
PORT = 8854
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 800}, service_workers='block', device_scale_factor=2 if SHOTS else 1)
        c.route('https://api.crossref.org/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'message': CR_WORK} if '/works/' in r.request.url else {'message': {'items': [CR_OLD, CR_WORK]}})))
        c.route('https://api.openalex.org/**', openalex)
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept'")
        A.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
        A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate(f"window.P = {PAPER}; {MAKE}; 0")
        A.evaluate(f"""(async () => {{ db.settings.pdfTab = 'app'; db.settings.vwMode = 'full'; db.papers.length = 0;
          db.papers.push(P('p1', 'A study of reading tools', {{pdf: {{name: 'paper.pdf'}}, pdf2: {{name: 'paper-v2.pdf'}}}}), P('p2', 'Eye movements in reading and information processing', {{authors: ['Rayner, Keith'], year: 1998}}));
          PDF_FILES.set('p1', await {FILE}); PDF_FILES.set(pdfKey('p1', 2), await {FILE2}); db.papers.push(P('p3', 'Versión sin enlaces', {{pdf: {{name: 'paper-v2.pdf'}}}})); PDF_FILES.set('p3', await {FILE2}); markDirty(); render(); }})()""")
        eq('las tres funciones nuevas: en el completo sí, en el sencillo no', A.evaluate("['card', 'refs', 'tocgen'].map(k => [vfOnIn('full', k), vfOnIn('simple', k)])"), [[True, False]] * 3)
        A.evaluate("pdfOpen('p1', 1)"); A.wait_for_timeout(2200)
        eq('el PDF se abre', A.evaluate("VW.pages.length"), 3)

        def pos(sub, page=0):
            return A.evaluate(f"""(async () => {{ const p = VW.pages[{page}]; p.proxy ||= await VW.doc.getPage({page + 1}); const tc = await p.proxy.getTextContent(); const it = tc.items.find(i => i.str.includes('{sub}')); const v = vwVp(p);
              const w = it.width / it.str.length, x = it.transform[4] + w * (it.str.indexOf('{sub}') + 1), [vx, vy] = v.convertToViewportPoint(x, it.transform[5] + 3); const R = p.el.getBoundingClientRect(), k = R.width / p.w; return [R.left + vx * k, R.top + vy * k]; }})()""")
        def hover(sub, wait=1200):
            x, y = pos(sub); A.mouse.move(x - 40, y + 60); A.wait_for_timeout(150); A.mouse.move(x, y, steps=4); A.wait_for_timeout(wait)
        card = "(() => { const c = $('#lcCard'); return c && !c.hidden ? c.innerText.replace(/\\s+/g, ' ').trim() : ''; })()"

        # ---- 1 · tarjeta al pasar el ratón por una cita con enlace
        hover('[2]')
        t = A.evaluate(card)
        eq('[2]: tarjeta con el título, autores, año y revista de OpenAlex', all(s in t for s in ['❝ Referencia [2]', 'Deep models of attention in reading', 'Lucía García · 2019 · Cognitive Science']), True)
        eq('… el principio del resumen, las citas y el acceso abierto', all(s in t for s in ['We model attention while reading.', 'Citado 42 veces', '🔓 Acceso abierto']), True)
        eq('… y «➕ Añadir a GPaper» y «➜ Ir»', ['➕ Añadir a GPaper' in t, '➜ Ir' in t, '✓ Ya en tu biblioteca' in t], [True, True, False])
        eq('no se abre la vista previa grande (solo con un clic)', A.evaluate("!$('#vwLk') || $('#vwLk').hidden"), True)
        if SHOTS: A.screenshot(path=f'{SHOTS}/1_tarjeta_cita.png')
        A.mouse.move(1200, 700); A.wait_for_timeout(700)
        eq('al apartar el ratón, la tarjeta se va', A.evaluate(card), '')
        hover('[3]')
        t = A.evaluate(card)
        eq('[3] ya está en la biblioteca: «✓» y «📝 Abrir»', ['✓ Ya en tu biblioteca' in t, '📝 Abrir' in t, 'Añadir' in t], [True, True, False])
        A.evaluate("lcGo()"); A.wait_for_timeout(500)
        eq('«➜ Ir» lleva a la bibliografía (p. 3) y deja «↩ Volver»', A.evaluate("[VW.cur, LN.back.length > 0, $('#lcCard').hidden]"), [2, True, True])
        A.evaluate("lnBackClear(); vwGo(0, true)"); A.wait_for_timeout(400)
        hover('[2]'); A.evaluate("lcAdd()"); A.wait_for_timeout(1200)
        eq('➕ desde la tarjeta abre importar con ese trabajo', A.evaluate("[$('#imp').open, IMP.mode, IMP.refs[0]?.title, IMP.from]"), [True, 'prev', 'Deep models of attention in reading', 'p1'])
        A.evaluate("$('#imp').close()")

        # ---- 2 · índice sacado del texto
        A.evaluate("vwPanel('toc')"); A.wait_for_timeout(1500)
        eq('el PDF no trae índice: lo saca de los títulos (el del paper y References)', A.evaluate("[$('#vwSide .lcnote')?.textContent, [...document.querySelectorAll('#vwSide .vwtoc .vwtl span')].map(s => s.textContent)]"),
           ['Sacado de los títulos del texto (el PDF no trae índice).', ['A study of reading tools and comprehension', 'References']])
        if SHOTS: A.screenshot(path=f'{SHOTS}/2_indice_sacado.png')
        A.evaluate("lcTocGo(1)"); A.wait_for_timeout(500)
        eq('tocar «References» lleva a la p. 3', A.evaluate("VW.cur"), 2)

        # ---- 3 · pestaña Referencias
        A.evaluate("vwTab('refs')"); A.wait_for_timeout(1200)
        eq('📚 Referencias: las tres, con su número y página; una ya en la biblioteca', A.evaluate("[$('#vwSide .lcnote').textContent, [...document.querySelectorAll('#vwSide .lcref small')].map(s => s.textContent), [...document.querySelectorAll('#vwSide .lcref .lcra')].map(b => b.textContent)]"),
           ['3 referencias · 1 ya en tu biblioteca', ['[1] · p. 3', '[2] · p. 3', '[3] · p. 3'], ['➕', '➕', '✓ Abrir']])
        eq('… con el texto entero de cada una', A.evaluate("LC.bib.map(r => r.s)"), ['[1] Smith, J. (2020). Old reading habits of scientists. Journal of Tests, 3(2), 1-10.', '[2] García, L. (2019). Deep models of attention in reading. Cognitive Science, 43(1), 1-20. https://doi.org/10.1234/abcd.5678', '[3] Rayner, K. (1998). Eye movements in reading and information processing. Psychological Bulletin, 124(3), 372-422.'])
        if SHOTS: A.screenshot(path=f'{SHOTS}/3_pestana_referencias.png')
        A.evaluate("lcRefAdd(0)"); A.wait_for_timeout(1200)
        eq('➕ de [1] (sin DOI): CrossRef para elegir', A.evaluate("[$('#imp').open, IMP.mode, IMP.refs.length]"), [True, 'pick', 2])
        A.evaluate("$('#imp').close(); vwSide(false)")

        # ---- 4 · «[1]» en el texto, sin enlace (el PDF 2 no lleva enlaces)
        A.evaluate("vwClose()"); A.wait_for_timeout(600); A.evaluate("pdfOpen('p3', 1)"); A.wait_for_timeout(2500)
        hover('[1]', 1600)
        t = A.evaluate(card)
        eq('«[1]» sin enlace: la tarjeta sale igual (busca la [1] en la bibliografía)', all(s in t for s in ['❝ Referencia [1]', 'Old reading habits of scientists', 'John Smith · 2020 · Journal of Tests', 'Citado 3 veces']), True)
        if SHOTS: A.screenshot(path=f'{SHOTS}/4_tarjeta_sin_enlace.png')

        # ---- 5 · en el visor sencillo, nada de esto
        A.mouse.move(1200, 700); A.wait_for_timeout(600)
        A.evaluate("vfModeSet('simple')"); A.wait_for_timeout(300)
        hover('[1]', 1200)
        eq('sencillo: sin tarjeta', A.evaluate(card), '')
        A.evaluate("vwPanel('toc')"); A.wait_for_timeout(1200)
        eq('sencillo: ni pestaña Referencias ni índice sacado del texto', A.evaluate("[[...document.querySelectorAll('#vwSide [role=tab]')].some(b => b.textContent.includes('Referencias')), !!$('#vwSide .lcnote'), $('#vwSide .vwtoc').textContent.includes('no trae índice')]"), [False, False, True])
        eq('sin errores', [e for e in errs if 'favicon' not in e], [])
    finally:
        srv.terminate(); b.close()
print(f'\n{n - fail} de {n} pruebas bien'); sys.exit(1 if fail else 0)

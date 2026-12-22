# Pruebas de la ficha del panel derecho (Chromium): la cita y lo que se copia, los relacionados, las etiquetas, el PDF en abierto (OpenAlex simulado) y «Seguir».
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
SEED = """() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); db.papers.length = 0; db.sections.length = 0; db.tags.length = 0;
  const P = o => NEWF({id: o.id, title: '', authors: [], year: '', venue: '', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: [], ...o});
  for (let i = 1; i <= 9; i++) db.tags.push({id: 't' + i, name: 'Etiqueta ' + i, color: '#2457c5', tagIds: []});
  db.papers.push(
    P({id: 'a1', title: 'Deep learning', authors: ['LeCun, Yann', 'Bengio, Yoshua'], year: 2015, venue: 'Nature', volume: '521', issue: '7553', pages: '436-444', doi: '10.1038/nature14539', tagIds: ['t1'], refTo: ['a2'], related: ['a3']}),
    P({id: 'a2', title: 'Backpropagation', authors: ['Rumelhart, David'], year: 1986}),
    P({id: 'a3', title: 'Redes <b>profundas</b>', authors: ['Pérez, Ana'], year: 2020, related: ['a1']}),
    ...[1, 2, 3, 4, 5, 6, 7].map(i => P({id: 'c' + i, title: 'Cita número ' + i, authors: ['Gil, Eva'], year: 2020 + i, refTo: ['a1']})),
    P({id: 'd1', title: 'Con documentos', authors: ['Sanz, Leo'], year: 2021, pdf: {name: 'uno.pdf', page: 12}, pdf2: {name: 'libro.epub', page: 3}}));
  localStorage.setItem('gp-vw-sz', JSON.stringify({d1: {n: 30, s: 1, t: []}}));
  UNDO.length = 0; REDO.length = 0; lastSnap = JSON.stringify(db); render(); rpToggle(true); rpWidth(420); rpPick('a1'); }"""
P1 = "db.papers.find(p => p.id === 'a1')"
OA = {'id': 'https://openalex.org/W1', 'doi': 'https://doi.org/10.1038/nature14539', 'title': 'Deep learning', 'publication_year': 2015, 'cited_by_count': 1, 'is_retracted': False, 'related_works': []}
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []; oa = {'status': 200, 'body': {}}; urls = []
    def openalex(r):
        urls.append(r.request.url); r.fulfill(status=oa['status'], json=oa['body'], headers={'Access-Control-Allow-Origin': '*'})
    def page(locale):
        c = b.new_context(locale=locale, viewport={'width': 1200, 'height': 900}, service_workers='block', device_scale_factor=2 if shots else 1); p = c.new_page()
        p.on('pageerror', lambda e: errs.append(str(e))); p.add_init_script("window.ASK_AUTO = 'accept'"); c.route('https://api.openalex.org/**', openalex)
        p.goto('file://' + str(folder / 'index.html')); p.wait_for_timeout(500); p.evaluate(SEED); p.wait_for_timeout(200); return p
    pg = page('es-ES')
    blk = lambda k: f'#rpIn .rpb[data-b={k}]'
    def shot(name, k):
        if shots: pg.evaluate("s => { $(s).scrollIntoView({block: 'start'}); $('#rpIn').scrollTop -= 60; }", blk(k)); pg.wait_for_timeout(150); pg.locator('#rp').screenshot(path=os.path.join(shots, name + '.png'))
    # ---- la cita y lo que se copia
    pg.evaluate("window.CLIP = []; clipHtml = async (h, t) => { CLIP.push(['html', h, t]); }; clipText = async t => { CLIP.push(['text', t]); }; annCopy = async t => { CLIP.push(['text', t]); }; 0")
    eq('la cita sale en el estilo principal, igual que en el editor', pg.evaluate(f"[$('#rpIn .rpct').textContent, $('#rpIn .rpct i').textContent, $('#rpIn .rpcs').textContent]"), [pg.evaluate(f"citeTxt(cite({P1}, {{...ex(), style: 'apa'}}))"), 'Nature', pg.evaluate("STYLES.apa.name")])
    shot('ficha_cita', 'cite')
    pg.evaluate("db.settings.mainStyle = 'vancouver'; db.settings.export.style = 'apa'; render()"); van = pg.evaluate(f"citeTxt(cite({P1}, {{...ex(), style: mainSty()}}))")
    eq('al cambiar el estilo principal, la ficha cambia sola', pg.evaluate("$('#rpIn .rpct').textContent"), van)
    pg.click(blk('cite') + ' button:text-is("Copiar cita")'); pg.wait_for_timeout(50); pg.click(blk('cite') + ' button:text-is("Copiar DOI")'); pg.wait_for_timeout(50)
    eq('«Copiar cita» copia la del estilo principal, no la de Exportar; «Copiar DOI», el enlace', pg.evaluate("[CLIP[0][2], CLIP[1]]"), [van, ['text', 'https://doi.org/10.1038/nature14539']])
    pg.evaluate("db.settings.mainStyle = 'apa'; render(); rpEdit('a1')"); pg.wait_for_timeout(200); pg.evaluate("rpTab('info')")
    pg.click(blk('cite') + ' button:text-is("Copiar clave")'); pg.wait_for_timeout(100)
    eq('«Copiar clave» la crea si no había, la fija y pasa al editor', pg.evaluate(f"[!!{P1}.key, CLIP[2][1] === {P1}.key, D.key === {P1}.key, $('#rpIn dd[data-rpk=key] span').textContent === {P1}.key]"), [True] * 4)
    pg.click(blk('cite') + ' button:text-is("Copiar clave")'); pg.wait_for_timeout(50)
    eq('y la segunda vez es la misma', pg.evaluate("CLIP[3][1] === CLIP[2][1]"), True)
    pg.evaluate(f"{P1}.cites.apa = 'Cita *mía*'; rpDraw()")
    eq('una cita editada a mano sale tal cual y lo dice', pg.evaluate("[$('#rpIn .rpct').innerHTML, $('#rpIn .rpcs').textContent.includes('(editada a mano)')]"), ['Cita <i>mía</i>', True])
    pg.evaluate(f"delete {P1}.cites.apa; rpDraw()")
    # ---- etiquetas (con el editor abierto detrás)
    eq('de entrada, solo las suyas', pg.evaluate("[...document.querySelectorAll('#rpIn .rptg .chip')].map(c => c.textContent)"), ['Etiqueta 1'])
    pg.click('#rpIn button[data-rpk=tags]'); pg.fill('#rpTq', 'etiqueta 2'); pg.wait_for_timeout(50)
    eq('«✎ Etiquetas» las enseña todas, con buscador si son más de ocho', pg.evaluate("[...document.querySelectorAll('#rpIn .rptl .chip')].map(c => c.textContent)"), ['Etiqueta 2'])
    pg.click('#rpIn .rptl .chip'); pg.wait_for_timeout(100)
    eq('un clic la pone, también en el borrador del editor, y la búsqueda sigue', pg.evaluate(f"[{P1}.tagIds, D !== {P1}, D.tagIds, $('#rpTq').value, $('#rpIn .rptl .chip').classList.contains('on'), {P1}.history.at(-1).s]"), [['t1', 't2'], True, ['t1', 't2'], 'etiqueta 2', True, 'Etiqueta añadida: Etiqueta 2'])
    pg.fill('#rpTq', ''); shot('ficha_etiquetas', 'cls')
    pg.click('#rpIn .rptl .chip >> nth=0'); pg.wait_for_timeout(100); pg.click('#rpIn button[data-rpk=tags]'); pg.wait_for_timeout(50)
    eq('otro clic la quita, y «Listo» vuelve a enseñar solo las suyas', pg.evaluate(f"[{P1}.tagIds, D.tagIds, [...document.querySelectorAll('#rpIn .rptg .chip')].map(c => c.textContent)]"), [['t2'], ['t2'], ['Etiqueta 2']])
    pg.evaluate("commit()"); pg.wait_for_timeout(150)
    eq('guardar el editor no devuelve las de antes', pg.evaluate(f"{P1}.tagIds"), ['t2'])
    pg.evaluate("undo()"); pg.wait_for_timeout(150); pg.evaluate("rpPick('a1')")
    # ---- relacionados
    REL = "[...document.querySelectorAll('#rpIn .rpb[data-b=rel] .rprh')].map(h => h.textContent.trim())"
    eq('las tres listas, con su número', pg.evaluate(f"[$('{blk('rel')} summary').textContent, {REL}]"), ['Relaciones (9)', ['Cita a (1)', 'Citado por (7)', 'Relacionados (1)']])
    eq('de cada una se ven seis; «Ver todos» abre las relaciones', pg.evaluate(f"[document.querySelectorAll('{blk('rel')} .rprl').length, $('{blk('rel')} > .rpbb > .sm').textContent]"), [8, 'Ver todos (7)'])
    shot('ficha_relacionados', 'rel')
    eq('un título con «<b>» sale como texto', pg.evaluate(f"[...document.querySelectorAll('{blk('rel')} .rprl span')].at(-1).textContent"), 'Redes <b>profundas</b>')
    pg.click(blk('rel') + ' .rprl >> nth=0'); pg.wait_for_timeout(150)
    eq('un clic pasa a su ficha, desde arriba, y lo marca en la lista', pg.evaluate(f"[RP.id, KCUR, $('#rpIn').scrollTop, $('#list .kcur')?.dataset.id, {REL}]"), ['a2', 'a2', 0, 'a2', ['Citado por (1)']])
    pg.evaluate("db.papers.find(p => p.id === 'a1').title = 'Otro título'; render()"); pg.wait_for_timeout(100)
    eq('si cambia el otro paper, la lista se pone al día', pg.evaluate(f"$('{blk('rel')} .rprl span').textContent"), 'Otro título')
    pg.evaluate("db.papers.find(p => p.id === 'a1').title = 'Deep learning'; render(); rpPick('c1')")
    pg.click(blk('rel') + ' button:text-is("✎ Relaciones")'); pg.wait_for_timeout(200)
    eq('«✎ Relaciones» abre el editor del panel en su pestaña', pg.evaluate("[rpNtOn(), D.id, tab, !!$('#dlg #relQ')]"), [True, 'c1', 'cls', True])
    pg.evaluate("$('#dlg').close()"); pg.wait_for_timeout(100)
    # ---- PDF en abierto
    OAB = blk('docs') + ' button:text-is("Buscar PDF en abierto")'
    pg.evaluate("rpPick('a1')"); oa['body'] = {**OA, 'best_oa_location': {'pdf_url': 'https://www.repositorio.org/dl.pdf'}}
    eq('nada sale a internet hasta pulsarlo', urls, [])
    pg.click(OAB); pg.wait_for_selector('#rpIn .rpoa')
    eq('PDF en abierto: enlace a la web que lo tiene, buscado por el DOI', pg.evaluate("[$('#rpIn .rpoa a').textContent, $('#rpIn .rpoa a').href, $('#rpIn .rpoa').textContent.includes('por el título')]") + [len(urls), '10.1038' in urls[0]], ['repositorio.org ↗', 'https://www.repositorio.org/dl.pdf', False, 1, True])
    shot('ficha_pdf_abierto', 'docs')
    pg.click('#rpIn .rpoa button'); pg.wait_for_timeout(100)
    eq('«Guardar como URL» rellena el campo y el botón se va', pg.evaluate(f"[{P1}.url, !!$('#rpIn .rpoa button'), !!$('#rpIn .rpoa a')]"), ['https://www.repositorio.org/dl.pdf', False, True])
    pg.evaluate("rpPick('a2')"); oa['body'] = {'results': [{**OA, 'doi': None, 'title': 'Back-propagation <i>x</i>', 'open_access': {'oa_url': 'https://b.org/x'}}]}
    pg.click(OAB); pg.wait_for_selector('#rpIn .rpoa')
    eq('sin DOI busca por el título y avisa de que hay que comprobarlo', pg.evaluate("$('#rpIn .rpoa small').textContent.startsWith('⚠ Encontrado por el título')"), True)
    pg.evaluate("rpPick('a3')"); oa['body'] = {'results': [{**OA, 'doi': None}]}; pg.click(OAB); pg.wait_for_timeout(300)
    eq('si no hay ninguna, lo dice', pg.evaluate(f"$('{blk('docs')}').textContent.includes('OpenAlex no conoce ninguna versión en abierto')"), True)
    pg.evaluate("rpPick('c2')"); oa['status'] = 500; pg.click(OAB); pg.wait_for_timeout(300)
    eq('si OpenAlex falla, avisa y se puede repetir', [pg.evaluate("[...document.querySelectorAll('#toast, .toast')].map(t => t.textContent).join(' ').includes('OpenAlex respondió con un error (500)')"), pg.is_enabled(OAB)], [True, True])
    # ---- por dónde vas en cada documento
    pg.evaluate("rpPick('d1')"); pg.wait_for_timeout(100)
    DOC = "[...document.querySelectorAll('#rpIn .rpdoc')].map(d => [d.querySelector('.rpdp')?.textContent.split(' · ')[0], [...d.querySelectorAll('.rpdb button')].map(b => b.textContent)])"
    eq('cada documento dice por dónde vas y ofrece «Seguir»', pg.evaluate(DOC), [['p. 12 de 30', ['Seguir', 'Abrir', '✕']], ['cap. 3', ['Seguir', '✕']]])
    eq('con documentos no se ofrece buscar otro en abierto', pg.locator(OAB).count(), 0)
    shot('ficha_seguir', 'docs')
    eq('en un panel estrecho nada se sale por la derecha', pg.evaluate("(rpWidth(280), [...document.querySelectorAll('#rpIn .rpb *')].filter(e => e.getBoundingClientRect().width && e.getBoundingClientRect().right > $('#rp').getBoundingClientRect().right + 1).map(e => e.outerHTML.slice(0, 80)))"), [])
    pg.evaluate("const p = db.papers.find(p => p.id === 'd1'); p.pdf = {name: 'uno.pdf'}; p.pdf2 = {name: 'dos.pdf', page: 30}; localStorage.setItem('gp-vw-sz', JSON.stringify({'d1~2': {n: 30, s: 1, t: []}})); rpDraw(true)")
    eq('sin empezar o ya terminado: «Ver aquí»', pg.evaluate(DOC), [[None, ['Ver aquí', 'Abrir', '✕']], ['p. 30 de 30', ['Ver aquí', 'Abrir', '✕']]])
    pg.context.close()
    # ---- en inglés
    en = page('en-US'); oa.update(status=200, body={**OA, 'best_oa_location': {'pdf_url': 'https://www.repositorio.org/dl.pdf'}}); en.click(blk('docs') + ' button:text-is("Find open-access PDF")'); en.wait_for_selector('#rpIn .rpoa'); en.click('#rpIn button[data-rpk=tags]')
    eq('en inglés, sin textos en español en los bloques nuevos', en.evaluate("[[...document.querySelectorAll('#rpIn .rpb > summary')].map(s => s.textContent), [...document.querySelectorAll('#rpIn .rpb[data-b=cite] button, #rpIn .rprh span, #rpIn .rpoa b, #rpIn .rpoa button')].map(e => e.textContent), i18nMissing().filter(t => /cita|etiqueta|abierto|relaci|PDF|trabajo/i.test(t))]"),
       [['Information', 'Citation', 'Sections and tags', 'General notes', '0 attachments', 'Relations (9)', 'Notes (0)'], ['Copy citation', 'Copy DOI', 'Copy key', 'Open-access version:', 'Save as URL', 'Cites', 'Cited by', 'Related'], []])
    eq('sin errores', errs, []); b.close()
print(f'{n - fail}/{n} comprobaciones de la ficha')
sys.exit(1 if fail else 0)

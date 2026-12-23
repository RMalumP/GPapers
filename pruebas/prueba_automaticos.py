# Pruebas de la v0.67 (Chromium, con CrossRef, doi.org y Open Library simulados): los procesos automáticos. Elegir el DOI de un PDF comparando su título, leer
# título, autores, año e ISBN de un PDF sin DOI, reconocer el texto de un escaneado, las notas al pie como bibliografía, la bandeja «PDF por citar», los
# formatos y codificaciones al importar, no mezclar trabajos distintos, no guardar encima de un archivo cambiado fuera y la comprobación mensual de retractados.
# Los PDF se hacen aquí mismo con Chromium (page.pdf). Con CAPTURAS=<carpeta> guarda una captura de la bandeja y otra de la importación.
import sys, json, os, pathlib, subprocess, time, urllib.parse, base64
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve(); SHOTS = os.environ.get('CAPTURAS', '')
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))

PORT = 8883
def work(doi, title, au, year, ty='journal-article', **o):
    return {'DOI': doi, 'title': title if isinstance(title, list) else [title], 'type': ty, 'author': [{'family': f, 'given': g} for f, g in au], 'issued': {'date-parts': [[year]]}, 'container-title': [o.pop('venue', 'Revista de Pruebas')], **o}
W = {w['DOI']: w for w in [
    work('10.1234/art.21', 'La responsabilidad civil de las personas mayores', [('Rodríguez Guitián', 'Alma')], 2021, volume='25'),
    work('10.1234/cit.10', 'Otro trabajo que solo se cita en la primera página', [('Pérez', 'Juan')], 2010),
    work('10.1234/tomo', 'Fundamentos del Derecho contemporáneo. Tomo XI', [('Varios', 'Autores')], 2021),
    work('10.1234/idiomas', ['The composite violence against children in Mexico', 'Violencia compuesta contra los infantes mexicanos'], [('CASTELLANOS VILLARRUEL', 'Ma. Soledad'), ('Zavala Ruiz', 'Zavala Ruiz, Zarela')], 2024),
    work('10.1234/sinarticulo', 'pasarela digital única de la UE y el sistema técnico', [('Delgado', 'José María')], 2022)]}
CALLS = []
def crossref(r):
    u = urllib.parse.urlparse(r.request.url); CALLS.append(u.path); q = urllib.parse.parse_qs(u.query).get('query.bibliographic'); H = {'Access-Control-Allow-Origin': '*'}
    if q: return r.fulfill(status=200, headers=H, content_type='application/json', body=json.dumps({'message': {'items': []}}))
    d = urllib.parse.unquote(u.path.split('/works/')[1]).lower()
    if d == '10.1234/caido': return r.abort()
    return r.fulfill(status=200, headers=H, content_type='application/json', body=json.dumps({'message': W[d]})) if d in W else r.fulfill(status=404, headers=H, body='{}')
def openlibrary(r):
    k = urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query)['bibkeys'][0]
    b = {k: {'title': 'El delito de trato degradante', 'authors': [{'name': 'David Miras'}], 'publish_date': '2025', 'publishers': [{'name': 'BOE'}]}} if k.endswith('9788434030817') else {}
    r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps(b))
CSS = '<style>@page{size:A4;margin:15mm 25mm}body{font:11pt serif;margin:0}h1{font-size:16pt;font-weight:normal;margin:20pt 0 10pt}.cab{font-size:8pt}.au{font-size:11pt}.nota{font-size:7.5pt;line-height:9.5pt}p{margin:6pt 0;text-align:justify}sup{font-size:6.5pt}.pg{break-after:page;height:255mm;position:relative}.pie{position:absolute;bottom:0;left:0;right:0}</style>'
REL = 'El ordenamiento jurídico regula esta cuestión de una forma que la doctrina ha discutido durante años y que todavía no tiene una respuesta clara en la jurisprudencia. '
ART = CSS + f'<div class="cab">Anuario de Derecho Civil, tomo LXXIV, 2021, fasc. IV (octubre-diciembre), pp. 1261-1288</div><h1>La tentativa de reconocimiento del matrimonio<br>humanista por la vía jurisprudencial</h1><div class="au">José Ramón POLO SABAU</div><div class="cab">Catedrático de Derecho eclesiástico del Estado</div><p><b>RESUMEN</b></p><p>{REL * 6}</p>'
DOI2 = CSS + f'<div class="cab">Comentario a https://doi.org/10.1234/cit.10</div><h1>La responsabilidad civil de las personas mayores</h1><div class="au">Alma María RODRÍGUEZ GUITIÁN</div><p>{REL * 5}</p><div class="cab">Financiado por 10.13039/501100011033. https://doi.org/10.1234/art.21</div>'
TOMO = '<title>Fundamentos del Derecho contemporáneo. Tomo XI</title>' + CSS + f'<h1>La responsabilidad civil de las personas mayores</h1><div class="au">Alma María Rodríguez Guitián</div><p>{REL * 5}</p><div class="cab">https://doi.org/10.1234/tomo · https://doi.org/10.1234/art.21</div>'
MAL = CSS + f'<h1>Un estudio de la nobleza castellana en el siglo XVII</h1><div class="au">Antonio Domínguez Ortiz</div><p>{REL * 5}</p><div class="cab">https://doi.org/10.1234/cit.10</div>'
LIBRO = CSS + '<div class="pg"><h1 style="font-size:26pt">El delito de trato<br>degradante</h1><div style="font-size:15pt">David Miras Estévez</div></div><div class="pg"><p>Primera edición: julio de 2025</p><p>ISBN: 978-84-340-3081-7</p></div>' + ''.join(f'<div class="pg"><p>{REL * 2}</p></div>' for _ in range(60))
OBRAS = ['García López, A., «La prueba en el proceso»', 'Kagan, R., <i>Pleitos y pleiteantes en Castilla</i>', 'Alonso Romero, M. P., «El solemne orden de los juicios»', 'Heras Santos, J. L., <i>La justicia penal de los Austrias</i>', 'Tomás y Valiente, F., <i>El derecho penal de la monarquía</i>']
nota = lambda k: f'{k} {OBRAS[k % 5]}, {1990 + k}, pp. {k}-{k + 9}.' if k % 4 else f'{k} Ibídem, p. {k + 30}.'
PIES = CSS + '<div class="cab">Revista de Historia del Derecho, núm. 4, 2020</div><h1>El proceso civil en la Edad Moderna castellana</h1>' + ''.join(f'<div class="pg" style="height:{235 if p == 0 else 255}mm"><p>' + ''.join(f'{REL}<sup>{3 * p + j}</sup> ' for j in (1, 2, 3)) + REL * 5 + '</p><div class="pie">' + ''.join(f'<div class="nota">{nota(3 * p + j)}</div>' for j in (1, 2, 3)) + '</div></div>' for p in range(5))
# como las revistas de la Complutense: la negrita simulada escribe cada letra dos veces, el DOI cambia de letra a mitad y el ISSN empieza por algo que parece un año
dos = lambda s: ''.join(c * 2 if c != ' ' else c for c in s)
UCM = '<title>Maquetación 1</title>' + CSS + f'<div class="cab">Nómadas. Revista Crítica de Ciencias Sociales y Jurídicas | 33 (2012.1)</div><h1>{dos("LA MEMORIA DE LOS ARCHIVOS JUDICIALES")}</h1><div class="au"><b>The Memory of the</b></div><div class="au"><b>Judicial Archives</b></div><p>Pedro Andrés PORRAS ARBOLEDAS</p><p>{REL * 5}</p><div class="cab">http://dx.doi.org/10.1234/art<i>.21</i> | ISSN 1889-7231</div>'
def lista(L, tit='Bibliografía'): return CSS + '<h1>Un artículo</h1>' + ''.join(f'<div class="pg"><p>{REL * 6}</p></div>' for _ in range(3)) + f'<h1>{tit}</h1><div style="font-size:10pt">' + ''.join(L) + '</div>'
sang = lambda s: f'<div style="padding-left:18pt;text-indent:-18pt">{s}</div>'
ANIO = lista([f'<p>({y}) {a}, {t}, Editorial Universitaria de la Capital y sus Provincias, Colección Mayor de Estudios, Madrid.</p>' for y, a, t in [(2002, 'ADORNO, Theodor', 'Dialéctica negativa'), (1998, 'BATAILLE, Georges', 'El erotismo'), (1989, 'DERRIDA, Jacques', 'La escritura y la diferencia'), (1983, 'GIRARD, René', 'La violencia y lo sagrado'), (1998, 'LUHMANN, Niklas', 'Sistemas sociales')]], 'Bibliografía consultada')
VERS = lista([sang(f'<span style="font-size:6.7pt">{a}</span>, {i}., <i>{t}</i>, Colección de Estudios Jurídicos y Sociales de la Universidad, volumen segundo, Madrid, {y}.') for a, i, t, y in [('anCHel', 'R', 'Crimes et châtiments', 1933), ('BeiGnier', 'B', 'L’honneur et le droit', 1995), ('CarBasse', 'J', 'Histoire du droit pénal', 2000), ('lainGui', 'A', 'La sanction pénale', 1986), ('Muyart', 'P', 'Institutes au droit criminel', 1757)]], 'IV. BIBLIOGRAFÍA CITADA')
OBRA = lista([f'<div>{a}</div>' + ''.join(f'<div style="padding-left:36pt;text-indent:-24pt">{y} «{t}». <i>Relaciones de la Sociedad Argentina de Antropología</i> 20: 205-238. Buenos Aires: Sociedad Argentina.</div>' for y, t in O) for a, O in [('ASCHERO, Carlos', [(1975, 'Ensayo para una clasificación'), (1983, 'Apéndices A y B')]), ('bellelli, Cristina', [(1991, 'Los desechos de talla')]), ('CARBONELLI, Juan Pablo', [(2009, 'La tecnología lítica')]), ('HOCSMAN, Salomón', [(2006, 'Producción lítica')])]], 'Referencias bibliográficas')
SETUP = """window.P = (id, o = {}) => NEWF({id, title: 'T ' + id, authors: ['García, Ana'], year: 2020, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {},
  related: [], refTo: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2026-01-01T00:00:00.000Z', history: [], ...o}); window.G = id => db.papers.find(p => p.id === id); CR.wait = [50, 50];
  window.F_ = (b, name, t = 'application/pdf') => new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, {type: t}); window.bib = async (n, citas) => { const d = await pdfDoc(F_(PDFS[n], n + '.pdf')), C = new Map(), cols = async i => { if (!C.has(i)) { const g = await d.getPage(i + 1), v = g.getViewport({scale: 1}); C.set(i, vxColsOf(vxLinesTc(await g.getTextContent(), v), v.width)); } return C.get(i); };
    const L = await lcBibRead(d.numPages, cols), c = citas && await lcCitesRead(d.numPages, cols, L), k = c ? [...c.pages.values()].flat().filter(x => !x.cont).flatMap(x => x.ks.map(j => L[j].n)).sort((a, b) => a - b) : []; d.destroy(); return [L, k]; };
  window.sn = async (n, key) => { const d = await pdfDoc(F_(PDFS[n], n + '.pdf')), s = await pdfSniffDoc(d, key); d.destroy(); return s; };
  window.set = L => { db.papers = L; db.trash = []; db.inbox = []; db.sections = []; db.tags = []; SEL.clear(); UNDO.length = 0; lastSnap = snapDb(); render(); }; 0"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    q = b.new_page(viewport={'width': 794, 'height': 1123}, device_scale_factor=2); PDFS = {}
    for k, h in {'art': ART, 'doi2': DOI2, 'tomo': TOMO, 'mal': MAL, 'libro': LIBRO, 'pies': PIES, 'ucm': UCM, 'anio': ANIO, 'vers': VERS, 'obra': OBRA}.items():
        q.set_content(h if '<title>' in h else '<title></title>' + h); PDFS[k] = base64.b64encode(q.pdf(prefer_css_page_size=True)).decode()
    q.set_content(ART); im = base64.b64encode(q.screenshot()).decode(); q.set_content(f'<title></title><style>@page{{size:A4;margin:0}}body{{margin:0}}img{{width:100%}}</style><img src="data:image/png;base64,{im}">'); PDFS['escan'] = base64.b64encode(q.pdf(prefer_css_page_size=True)).decode(); q.close()
    def page(loc='es-ES'):
        c = b.new_context(locale=loc, viewport={'width': 1360, 'height': 860}, device_scale_factor=2 if SHOTS else 1, service_workers='block')
        c.route(lambda u: 'localhost' not in u, lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}')); c.route('https://api.crossref.org/**', crossref); c.route('https://openlibrary.org/**', openlibrary)
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.add_init_script("window.ASK_AUTO = 'accept'"); p.goto(f'http://localhost:{PORT}/index.html'); p.wait_for_timeout(1200); p.evaluate(SETUP); p.evaluate('P => { window.PDFS = P; }', PDFS)
        p.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())"); return p
    def until(p, js, k=100):
        for _ in range(k):
            if p.evaluate(js): return
            p.wait_for_timeout(100)
        eq('espera: ' + js, False, True)
    shot = lambda p, name: SHOTS and p.screenshot(path=os.path.join(SHOTS, name + '.png'))
    try:
        A = page(); ev = A.evaluate
        # ---- los DOI escritos en la página
        eq('DOI de revistas en castellano', ev(r"""[textDois('DOI: 10.11606/issn.1984-1124.v0i10p1-13\nRecibido: 1/2/2021'), textDois('https://doi.org/10.26422/ripi.2025.2300.mar.\nResumen'), textDois('https://doi.org/10.18566/rfdcp.v47n126.\na10'), textDois('10.5354/0719-2584.2021.64228ISSN: 0719-2584')]"""),
           [['10.11606/issn.1984-1124.v0i10p1-13'], ['10.26422/ripi.2025.2300.mar'], ['10.18566/rfdcp.v47n126.a10'], ['10.5354/0719-2584.2021.64228']])
        eq('ni el de quien financia ni el de la revista entera', ev("[doiEn('10.13039/501100011033'), doiEn('10.26784/issn.1886-1881'), doiEn('https://onlinelibrary.wiley.com/doi/10.1002/(ISSN)1097-0258')]"), ['', '', ''])
        eq('DOI con espacios en una referencia', ev("""['Reichman NE. Am J Public Health. 1997. https:// doi. org/ 10. 2105/ AJPH. 87.5. 879.', 'Smith J. Nature, doi:10.1007/s00431-013-2242-x (2014).', 'Ruiz A. 2016, 27:71-8.10.5830/CVJA_2016_009', 'Lancet 2020;5:e475. https:// doi. org/ 10.1016/ S2468- 2667(20) 30164-X.', 'Sin DOI, 2019'].map(vxDoiIn)"""),
           ['10.2105/ajph.87.5.879', '10.1007/s00431-013-2242-x', '10.5830/cvja_2016_009', '10.1016/s2468-2667(20)30164-x', ''])
        # ---- qué ficha es la del PDF
        s = ev("sn('doi2')"); eq('un PDF con dos DOI: los dos, sin el de la financiación', sorted(s['dois']), ['10.1234/art.21', '10.1234/cit.10'])
        eq('se queda con el del título', ev("sn('doi2').then(doiBest).then(b => [b.ok, b.r.doi])"), [True, '10.1234/art.21'])
        eq('metadatos del tomo entero: gana el artículo que se lee', ev("sn('tomo').then(doiBest).then(b => [b.ok, b.r.doi])"), [True, '10.1234/art.21'])
        eq('DOI de otro trabajo: no se da por bueno', ev("sn('mal').then(doiBest).then(b => [b.ok, b.r.doi])"), [False, '10.1234/cit.10'])
        eq('título en varios idiomas: el del PDF, y los autores limpios', ev("doiBest({doi: '10.1234/idiomas', title: 'Violencia compuesta contra los infantes mexicanos'}).then(b => [b.ok, b.r.title, b.r.authors])"), [True, 'Violencia compuesta contra los infantes mexicanos', ['Castellanos Villarruel, Ma. Soledad', 'Zavala Ruiz, Zarela']])
        eq('le falta el artículo inicial: se recupera', ev("doiBest({doi: '10.1234/sinarticulo', title: 'La pasarela digital única de la UE y el sistema técnico'}).then(b => b.r.title)"), 'La pasarela digital única de la UE y el sistema técnico')
        eq('una corrección no es el artículo que corrige', ev("titleSame('Corrección: La responsabilidad civil de las personas mayores', 'La responsabilidad civil de las personas mayores')"), False)
        # ---- sin DOI: lo que se lee del PDF
        ks = "s => [s.title, s.authors, s.year, s.venue, s.libro, s.scan]"
        eq('artículo de derecho: título, autor, año y revista', ev(f"sn('art').then({ks})"), ['La tentativa de reconocimiento del matrimonio humanista por la vía jurisprudencial', ['Polo Sabau, José Ramón'], '2021', 'Anuario de Derecho Civil', False, False])
        eq('letras dobles, título de plantilla, DOI con dos letras, año e ISSN', ev("sn('ucm').then(s => [s.title, s.doi, s.authors, s.year])"), ['LA MEMORIA DE LOS ARCHIVOS JUDICIALES', '10.1234/art.21', ['Porras Arboledas, Pedro Andrés'], '2012'])
        eq('un libro: portada, año e ISBN', ev("sn('libro').then(s => [s.title, s.authors, s.year, s.libro, s.isbns])"), ['El delito de trato degradante', ['Miras Estévez, David'], '2025', True, ['9788434030817']])
        eq('y por el ISBN, su ficha', ev("sn('libro').then(isbnBest).then(r => [r.type, r.title, r.isbn])"), ['libro', 'El delito de trato degradante', '9788434030817'])
        eq('escaneado, sin pedirlo: nada', ev(f"sn('escan').then(s => [s.title, s.scan])"), ['', True])
        eq('escaneado: se reconoce su primera página', ev("sn('escan', '').then(s => [normTitle(s.title), s.authors.map(a => norm(a)), s.scan])"), ['la tentativa de reconocimiento del matrimonio humanista por la via jurisprudencial', ['polo sabau, jose ramon'], True])
        eq('y se puede apagar', ev("(async () => { db.settings.ocrIn = false; const s = await sn('escan', ''); db.settings.ocrIn = true; return s.title; })()"), '')
        eq('nombres: versalitas, dos apellidos y lo que no lo es', ev("[nomLine('Por HiLda Garrido sUÁreZ'), nomLine('R OCÍO S AHÚN P ACHECO'), nomLine('Universidad de Málaga'), nomLine('Catedrático de Derecho Civil'), nomAp('Carmen Jordá Sanz', true), nomAp('José Luis Martínez', true), nomAp('Lars Veldmeijer', false)]"),
           [['Hilda Garrido Suárez'], ['ROCÍO SAHÚN PACHECO'], [], [], 'Jordá Sanz, Carmen', 'Martínez, José Luis', 'Veldmeijer, Lars'])
        # ---- las notas al pie, como bibliografía
        r = ev("bib('pies', true).then(([L, k]) => [L.map(x => x.n), L[4]?.s, k])")
        eq('las quince notas', r[0], list(range(1, 16))); eq('con su texto', (r[1] or '')[:62], '5 García López, A., «La prueba en el proceso», 1995, pp. 5-14.'); eq('y sus quince llamadas', r[2], list(range(1, 16)))
        # ---- las listas de las revistas en castellano
        eq('el año delante: «(2002) ADORNO, Theodor…»', ev("bib('anio').then(([L]) => L.map(x => x.s.slice(0, 22)))"), ['(2002) ADORNO, Theodor', '(1998) BATAILLE, Georg', '(1989) DERRIDA, Jacque', '(1983) GIRARD, René, L', '(1998) LUHMANN, Niklas'])
        eq('apellidos en versalitas', ev("bib('vers').then(([L]) => L.map(x => x.s.split('.,')[0]))"), ['ANCHEL, R', 'BEIGNIER, B', 'CARBASSE, J', 'LAINGUI, A', 'Muyart, P'])
        eq('el autor en una línea y sus obras debajo', ev("bib('obra').then(([L]) => L.map(x => x.s.split('».')[0]))"), ['ASCHERO, Carlos 1975 «Ensayo para una clasificación', 'ASCHERO, Carlos 1983 «Apéndices A y B', 'bellelli, Cristina 1991 «Los desechos de talla', 'CARBONELLI, Juan Pablo 2009 «La tecnología lítica', 'HOCSMAN, Salomón 2006 «Producción lítica'])
        # ---- la bandeja
        ADD = "names => Promise.all(names.map(n => inboxAdd([{file: F_(PDFS[n], n + '.pdf')}])))"
        ev("set([])"); ev(ADD, ['art']); until(A, "!!db.inbox[0]?.guess"); shot(A, 'bandeja')
        ev("inboxCite(db.inbox[0].id); inboxCite(db.inbox[0].id); 0"); until(A, "db.papers.length > 0"); A.wait_for_timeout(700)
        eq('sin DOI: la cita, con lo leído; un doble clic no crea dos', ev("db.papers.map(p => [p.title, p.authors, p.year, p.venue, p.pdf?.name])"), [['La tentativa de reconocimiento del matrimonio humanista por la vía jurisprudencial', ['Polo Sabau, José Ramón'], 2021, 'Anuario de Derecho Civil', 'art.pdf']])
        eq('y avisa de que se revise', 'Los datos se han leído del PDF: revísalos.' in A.inner_text('#toast'), True)
        ev("document.querySelectorAll('dialog[open]').forEach(d => d.close()); set([])"); ev(ADD, ['doi2']); ev(ADD, ['tomo']); ev(ADD, ['mal']); until(A, "db.inbox.length === 3 && db.inbox.every(x => x.doi)")
        ev("inboxCiteAll()"); until(A, "!IB.all && db.papers.length > 0"); A.wait_for_timeout(500)
        eq('todas a la vez: dos PDF del mismo DOI, una cita; la dudosa se queda', ev("[db.papers.map(p => [p.doi, !!p.pdf, !!p.pdf2]), db.inbox.map(x => [x.name, x.duda])]"), [[['10.1234/art.21', True, True]], [['mal.pdf', 'Otro trabajo que solo se cita en la primera página']]])
        ev("set([P('x', {doi: '10.1234/caido'})]); db.inbox = []"); eq('sin conexión no se da por inexistente', ev("doiBest({doi: '10.1234/caido', title: 'Algo'}).then(b => !!b.red)"), True)
        # ---- importar
        T = "t => impParse(t).map(r => [r.title, r.authors, String(r.year), !!r.why])"
        eq('BibTeX con una llave sin cerrar: no arrastra a las siguientes', ev(T, '@article{a1,title={Uno},author={G, A},year=2020}\n@article{a2,title={Dos {roto},author={B, C},year=2021}\n@article{a3,title={Tres},author={C, C},year=2022}'), [['Uno', ['G, A'], '2020', False], ['Dos roto', ['B, C'], '2021', True], ['Tres', ['C, C'], '2022', False]])
        eq('PubMed (.nbib)', ev(T, 'PMID- 12345678\nTI  - A title here\n      continues.\nFAU - Garcia, Ana\nDP  - 2020 May\nJT  - Journal\nLID - 10.1/x [doi]\n'), [['A title here continues', ['Garcia, Ana'], '2020', False]])
        eq('EndNote (.enw)', ev(T, '%0 Journal Article\n%T Un título\n%A García, Ana\n%D 2020\n%J Rev\n'), [['Un título', ['García, Ana'], '2020', False]])
        eq('hoja de cálculo (.csv)', ev(T, 'Título;Autores;Año\n"Uno; con punto y coma";García, Ana;2020\n'), [['Uno; con punto y coma', ['García, Ana'], '2020', False]])
        eq('un archivo en latin-1 no pierde las tildes', ev("fileText(new File([Uint8Array.from('@article{a,title={Canción de otoño},year=2020}', c => c.charCodeAt(0))], 'a.bib')).then(t => impParse(t)[0].title)"), 'Canción de otoño')
        ev("set([P('a', {title: 'Editorial', authors: ['Soto, Eva'], year: 2010, doi: '10.1/a'}), P('b', {title: 'Un título bastante largo de prueba', year: 2020})])")
        eq('mismo título, otro trabajo: no es un duplicado', ev("impPrepare(impParse('@article{x,title={Editorial},author={Otro, X},year=2021,doi={10.1/z}}\\n@article{y,title={Un título bastante largo de prueba},author={García, Ana},year=2020}')).map(r => [!!r.dup, r.on])"), [[False, True], [True, False]])
        ev("openImport('text'); impText('@article{a1,title={Uno},year=2020}\\n@article{a2,title={Dos {roto},year=2021}'); 0"); until(A, "!!$('#iGo')"); shot(A, 'importar'); eq('lo mal escrito se avisa', '1 está mal escrita en el archivo' in A.inner_text('#imp .impbad'), True); ev("$('#imp').close()")
        # ---- ida y vuelta
        ev("""set([P('r', {title: 'Ida y vuelta', doi: '10.1234/IDA', volume: '3', issue: '2', pages: '10-20', tagIds: ['t1']})]); db.tags = [{id: 't1', name: 'Clave', color: '#00f'}]; 0""")
        eq('RIS y BibTeX: ningún dato por el camino', ev("[ris(db.papers, {exTags: true}), bibtex(db.papers, bibX({exTags: true}))].map(t => (r => [r.title, r.doi, r.volume, r.issue, r.pages, r.kw?.includes('Clave')])(impParse(t)[0]))"), [['Ida y vuelta', '10.1234/ida', '3', '2', '10-20', True]] * 2)
        # ---- el archivo cambiado fuera
        r = ev("""(async () => { let t = 'mío', at = 1; const h = {name: 'p.json', getFile: async () => new File([t], 'p.json', {lastModified: at})}; await fmSet(h, t); const a = await fmOut(h); at = 5; const b = await fmOut(h); t = 'de otro'; at = 9; return [a, b, await fmOut(h)]; })()""")
        eq('cambiado fuera: se nota, y solo si cambia el texto', r, [None, None, 'de otro'])
        eq('los retractados no se consultan solos si no lo eliges', ev("defSettings().retrMes"), False)
        # ---- en inglés
        E = page('en-US'); E.evaluate("I18N.miss.clear(); set([])"); E.evaluate(ADD, ['art']); until(E, "!!db.inbox[0]?.guess"); E.evaluate("openCfg(); ['ap', 'da', 'rd'].forEach(cfgTab); 0"); E.wait_for_timeout(300); E.evaluate("$('#cfg').close(); inboxCite(db.inbox[0].id); 0"); until(E, "db.papers.length > 0"); E.wait_for_timeout(600)
        eq('el aviso, en inglés', 'The data was read from the PDF: check it.' in E.inner_text('#toast'), True)
        E.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close()); openImport('doi'); openImport('text'); impText('@article{a1,title={One},year=2020}\\n@article{a2,title={Two {broken},year=2021}'); openHelp(); 0"); E.wait_for_timeout(600)
        eq('textos sin traducir', E.evaluate("i18nMissing().filter(s => /DOI|PDF|escanead|retractad|importar|archivo|llave|bandeja|ISBN|notas al pie/i.test(s) && /[áéíóúñ]|\\b(el|la|los|de|que)\\b/i.test(s) && !/\\b(the|of|and)\\b|humanista|ordenamiento/.test(s))"), []); eq('sin errores de JavaScript', errs, [])
    finally: srv.kill(); b.close()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

# v40.41: de Word a Typst de punta a punta, con todos los estilos de GPaper y todos los tipos de obra.
# El complemento (word/panel.html, con el Word falso) escribe un documento con citas de todas las formas (Autor, año; Autor (año); (año);
# páginas; grupos; prefijo y sufijo; notas al pie con Chicago notas) y su bibliografía (una, o varias con apartados, sin título y con orden propio).
# Ese documento se pasa a un .docx de verdad, «⬇ Typst (.zip)» lo exporta y Typst lo compila. Se comprueba que compila sin avisos,
# que cada cita es una cita de Typst (o el texto de Word si el estilo no tiene equivalente) y que cada obra sale en su lista.
# Necesita typst 0.15 o posterior (PATH o TYPST=ruta) y pdftotext; sin typst solo comprueba el .zip.
# Uso: python3 pruebas/prueba_typst_completo.py .
import sys, os, json, pathlib, subprocess, time, base64, zipfile, io, re, shutil, tempfile, html
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False)[:1500], '\n  want:', json.dumps(want, ensure_ascii=False)[:600])
PORT = 8831
DXS = []
TY = os.environ.get('TYPST') or shutil.which('typst')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
_B = zipfile.ZipFile(folder / 'pruebas' / 'prueba_typst.docx'); BASE = [(i, _B.read(i.filename)) for i in _B.infolist()]

# una obra de cada tipo, con lo que suele llevar
T = ['articulo', 'libro', 'capitulo', 'congreso', 'tesis', 'web', 'prensa', 'blog', 'informe', 'norma', 'patente', 'mapa', 'dataset', 'software', 'basedatos',
     'audiovisual', 'audio', 'redsocial', 'ia', 'diccionario', 'presentacion', 'personal', 'legislacion', 'jurisprudencia']
AUT = [['García, Ana', 'López, Luis'], ['Wolf, Maryanne'], ['Pérez, Juan'], ['Smith, John', 'Doe, Jane', 'Roe, Rick'], ['Martín, Eva'], ['Organización Mundial de la Salud']]
papers = []
for i, t in enumerate(T):
    p = {'id': f'p{i}', 'type': t, 'title': f'Obra de tipo {t} número {i}', 'authors': AUT[i % len(AUT)], 'year': str(1990 + i), 'venue': f'Fuente {i}', 'publisher': 'Editorial X', 'place': 'Madrid',
         'url': f'https://ejemplo.org/{t}', 'doi': f'10.1000/{t}' if t in ('articulo', 'libro', 'dataset') else '', 'pages': '10-20' if t in ('articulo', 'capitulo', 'congreso') else '', 'volume': '3', 'issue': '2',
         'sectionIds': [], 'tagIds': [], 'reading': 'leido', 'cites': {}, 'notes': []}
    if i % len(AUT) == 5: p['authorType'] = 'entidad'
    if t == 'legislacion': p.update(authors=[], authorType='sin_autor', title='Ley 15/1999, de protección de datos', docNumber='15/1999')
    if t == 'jurisprudencia': p.update(authors=[], authorType='sin_autor', title='STS 123/2020', ecli='ECLI:ES:TS:2020:123')
    if t in ('legislacion', 'jurisprudencia', 'norma'): p['bibIds'] = ['b1']
    papers.append(p)
papers.append({'id': 'pz', 'type': 'libro', 'title': 'Otra obra de Wolf', 'authors': ['Wolf, Maryanne'], 'year': '2001', 'venue': 'Deusto', 'sectionIds': [], 'tagIds': [], 'reading': 'leido', 'cites': {}, 'notes': []})
LIB = {'version': 1, 'tags': [], 'sections': [], 'bibSecs': [{'id': 'b1', 'name': 'Fuentes legales'}], 'settings': {'bibSecs': True}, 'papers': papers}

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
def x(t): return html.escape(t, quote=False)
def run(t): return f'<w:r><w:t xml:space="preserve">{x(t)}</w:t></w:r>'
def docx_de(D, S):
    """el documento del Word falso (lista de trozos) y sus ajustes → un .docx"""
    body, notes, cur = [], [], []
    def cierra():
        if cur: body.append('<w:p>' + ''.join(cur) + '</w:p>'); cur.clear()
    for it in D:
        k = it.get('kind')
        if k == 'h': cierra(); body.append(f'<w:p><w:pPr><w:pStyle w:val="Heading{it["lv"]}"/></w:pPr>{run(it["text"])}</w:p>')
        elif k == 'p': cierra(); body.append('<w:p>' + run(it['text']) + '</w:p>')
        elif k == 'text': cur.append(run(it['text']))
        elif k == 'cc' and re.match(r'^gp:bib(:|$)', it['tag']):
            cierra(); ps = [html.unescape(re.sub(r'<[^>]+>', '', h)) for h in (it.get('html') or '').split('</p>')]
            body.append(f'<w:sdt><w:sdtPr><w:tag w:val="{x(it["tag"])}"/></w:sdtPr><w:sdtContent>' + ''.join('<w:p>' + run(p) + '</w:p>' for p in ps if p.strip()) + '</w:sdtContent></w:sdt>')
        elif k == 'cc':
            sd = f'<w:sdt><w:sdtPr><w:tag w:val="{x(it["tag"])}"/></w:sdtPr><w:sdtContent>{run(it["text"])}</w:sdtContent></w:sdt>'
            if it.get('fnote'): nid = len(notes) + 1; notes.append(f'<w:footnote w:id="{nid}"><w:p>{sd}</w:p></w:footnote>'); cur.append(f'<w:r><w:footnoteReference w:id="{nid}"/></w:r>')
            else: cur.append(sd)
    cierra()
    doc = dict((i.filename, d) for i, d in BASE)['word/document.xml'].decode()
    a = doc.index('<w:body>') + 8; b = doc.index('<w:sectPr')
    doc = doc[:a] + ''.join(body) + doc[b:]
    fn = f'<w:footnotes {W}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>' + ''.join(notes) + '</w:footnotes>'
    props = ''.join('<we:property name="%s" value="%s"/>' % (k, html.escape(json.dumps(v, ensure_ascii=False), quote=True)) for k, v in S.items() if v is not None)
    we = '<we:webextension xmlns:we="http://schemas.microsoft.com/office/webextensions/webextension/2010/11" id="{X}"><we:reference id="x" version="1.0.0.0" store="x" storeType="Registry"/><we:properties>' + props + '</we:properties></we:webextension>'
    zo = io.BytesIO(); z = zipfile.ZipFile(zo, 'w')
    for it, d in BASE:
        if it.filename == 'word/document.xml': d = doc.encode()
        elif it.filename == 'word/footnotes.xml': d = fn.encode()
        elif it.filename == 'word/webextensions/webextension1.xml': d = we.encode()
        z.writestr(it, d)
    z.close(); return zo.getvalue()

def compila(Z):
    if not TY: return None
    with tempfile.TemporaryDirectory() as td:
        Z.extractall(td); m = [f for f in Z.namelist() if f.endswith('/main.typ')][0]
        r = subprocess.run([TY, 'compile', os.path.join(td, m)], capture_output=True, text=True)
        pdf = os.path.join(td, m[:-4] + '.pdf')
        t = subprocess.run(['pdftotext', pdf, '-'], capture_output=True, text=True).stdout if r.returncode == 0 and shutil.which('pdftotext') else ''
        return r.returncode, r.stderr.strip(), re.sub(r'\s+', ' ', t)

with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(locale='es-ES', viewport={'width': 340, 'height': 760})
        c.route('https://appsforoffice.microsoft.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        c.route('https://accounts.google.com/**', lambda r: r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1200)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa'}}}}; libSet({json.dumps(LIB)}); DOCSET.gp_autob = false; window.REQ = {{'WordApi 1.5': true}};"
                   "Office.FileType = {Compressed: 'compressed'}; window.ZIPS = []; const co = URL.createObjectURL; URL.createObjectURL = o => { if (o instanceof Blob && o.type === 'application/zip') ZIPS.push(o); return co(o); };"
                   "GPW.tok = null; window.syLs = async () => []; window.syUpload = async () => ({id: 'T'});"); A.wait_for_timeout(300)

        def escribe(st, listas):
            """el documento: un capítulo con todas las citas y la bibliografía (listas: una o varias con apartados)"""
            A.evaluate("""async ([st, listas, n]) => { DOC.length = 0; for (const k of Object.keys(DOCSET)) if (/^gp(c|b|bm|bs|bt|k|n|x|_bl|_bo|_fn)$/.test(k)) delete DOCSET[k];
              DOCSET.gp_style = st; DOCSET.gp_autob = false; DOCSET.gp_man = true;
              const t = s => DOC.push({kind: 'text', text: s});
              DOC.push({kind: 'h', lv: 1, text: 'Introducción'});
              const F = ['p', 'n', 'y'], L = ['', '45', '45-47', 'cap. 3'];
              for (let i = 0; i < n; i++) { t(` Frase ${i} `); await insertCite(['p' + i], [L[i % 4]], F[i % 3]); }
              t(' Un grupo '); await insertCite(['p0', 'p1', 'pz'], ['', '12', ''], 'p');
              t(' Con prefijo y sufijo '); await insertCite(['p2'], ['8'], 'p', {pre: ['véase'], suf: ['cursiva añadida']});
              t('. Fin.');
              if (listas) {
                await insertBib(true, 'gp:bib', 'Bibliografía'); await bibSub('gp:bib', 'Obras de Wolf'); const sub = Object.keys(bibCfg()).find(k => k.includes('#'));
                await bibAssign('p1', sub); await bibAssign('pz', sub);
                await bibUseSecs('gp:bib');
                DOC.push({kind: 'h', lv: 1, text: 'Anexo: fuentes de internet'});
                await insertBib(true, 'gp:bib:x', '', 'Anexo: fuentes de internet'); await bibSet('gp:bib:x', 'f', 'y:web');
                await bibOrd(sub, 'o', 'new');
              } else await updateAll(true, 'end');
              await updateAll(true); await DS.save(); }""", [st, listas, len(T)])
            D = A.evaluate("DOC.map(x => ({kind: x.kind, lv: x.lv, text: x.text, tag: x.tag, html: x.html, fnote: !!x.fnote}))")
            S = A.evaluate("JSON.parse(JSON.stringify(DOCSET))")
            return D, S

        def exporta(D, S, pl='tesis'):
            DXS.append(docx_de(D, S)); dx = base64.b64encode(DXS[-1]).decode()
            A.evaluate("""DX => { const b = Uint8Array.from(atob(DX), c => c.charCodeAt(0)); ZIPS.length = 0;
              Office.context.document.getFileAsync = (t, o, cb) => cb({status: 'succeeded', value: {sliceCount: 1, getSliceAsync: (i, cb2) => cb2({status: 'succeeded', value: {data: [...b]}}), closeAsync() {}}}); }""", dx)
            A.evaluate("tabGo('exp')"); A.wait_for_timeout(200)
            if not A.evaluate("$('#tyBox').open"): A.click('#tyBox summary')
            if A.evaluate("!!$('#tyCit option[value=typst]')"): A.select_option('#tyCit', 'typst')
            A.select_option('#tyPl', pl)
            j = A.evaluate("exportTypst().then(r => r.j)")
            zb = bytes(A.evaluate("ZIPS.length ? ZIPS[0].arrayBuffer().then(b => [...new Uint8Array(b)]) : []"))
            DXS.append(docx_de(D, A.evaluate("JSON.parse(JSON.stringify(DOCSET))")))   # para leerlo en vivo: con las claves que guarda «En vivo con Typst»
            return j, zipfile.ZipFile(io.BytesIO(zb))

        STY = A.evaluate("Object.keys(STYLES)")
        eq('todos los estilos de GPaper', len(STY) >= 11, True)
        for st in STY:
            for listas in (False, True):
                nom = f'{st}{" (varias listas)" if listas else ""}'
                D, S = escribe(st, listas)
                j, Z = exporta(D, S)
                mt = Z.read([f for f in Z.namelist() if f.endswith('/main.typ')][0]).decode()
                ks = S.get('gpk') or {}
                tiene = j.get('estilo') is not None
                citas = [x for x in D if x['kind'] == 'cc' and not x['tag'].startswith('gp:bib')]
                S = A.evaluate("JSON.parse(JSON.stringify(DOCSET))")
                eq(f'{nom}: sin avisos al convertir', [a for a in j['avisos'] if 'Google' not in a], [])
                if tiene:
                    cuerpo = re.split(r'#import "plantilla.typ": referencias|#bibliography\(|#gpbib\(|#heading\(level: 1, numbering: none\)|#set par\(hanging-indent', mt)[0]   # el texto, sin las listas (las de orden propio son el texto de Word)
                    falta = [x['text'] for x in citas if x['text'] in cuerpo and re.search(r'[A-ZÁÉÍÓÚ]|\d{4}|\[\d', x['text']) and not S['gpc'][x['tag'][3:]].get('pre')]   # «(45)» de MLA puede salir igual
                    eq(f'{nom}: prefijo y sufijo', ['cursiva añadida' in mt, 'véase' in mt.lower()], [True, True])
                    eq(f'{nom}: cada cita es una cita de Typst (no el texto de Word)', falta, [])
                    eq(f'{nom}: cada obra citada, con su clave en el texto', sorted(set(ks.values()) - set(re.findall(r'(?:@|<)([\w:.-]+?)(?:>|\b)', mt))), [])
                else:
                    eq(f'{nom}: sin estilo de Typst, las citas como en Word', [x['text'] for x in citas if x['text'].replace('[', '\\[').replace(']', '\\]') not in mt.replace('\\', '\\') and x['text'] not in mt], [])
                # LaTeX con el mismo documento: prefijo y sufijo de biblatex y una categoría por lista
                A.evaluate("ZIPS.length = 0"); 
                if not A.evaluate("$('#txBox').open"): A.click('#txBox summary')
                jl = A.evaluate("exportLatex().then(r => r && r.j)") or {}
                zl = bytes(A.evaluate("ZIPS.length ? ZIPS[0].arrayBuffer().then(b => [...new Uint8Array(b)]) : []"))
                tx = zipfile.ZipFile(io.BytesIO(zl)).read([f for f in zipfile.ZipFile(io.BytesIO(zl)).namelist() if f.endswith('/main.tex')][0]).decode() if zl else ''
                if A.evaluate("!!TEX_ST[docStyle()]"):
                    eq(f'{nom}: LaTeX: prefijo y sufijo, y cada lista con su categoría', ['véase' in tx.lower(), 'cursiva añadida' in tx, ('\\DeclareBibliographyCategory' in tx) == bool(S.get('gpbs')) or 'heading=subbibliography' in tx or not listas], [True, True, True])
                r = compila(Z)
                if r is None: continue
                c, e, t = r
                eq(f'{nom}: compila con Typst sin errores ni avisos', [c, e[:600]], [0, ''])
                if not t: continue
                bibs = '|'.join(x.get('html') or '' for x in D if x['kind'] == 'cc' and x['tag'].startswith('gp:bib'))
                en_bib = [p for p in papers if p['title'][:20] in bibs]
                eq(f'{nom}: sin «(2006,)» del APA de Typst', re.findall(r'\(\d{4}[a-z]?,\)', t), [])
                eq(f'{nom}: cada obra de la bibliografía de Word sale en el PDF', [p['title'] for p in en_bib if p['title'][:18] not in t], [])
                if listas:
                    eq(f'{nom}: los títulos de las listas', ['Bibliografía' in t, 'Obras de Wolf' in t, 'Fuentes legales' in t, t.count('Anexo: fuentes de internet') >= 1], [True] * 4)
                # el mismo documento leído en vivo con el paquete gpapers (#docx), como lo deja «GPaper: nuevo main.typ»
                with tempfile.TemporaryDirectory() as td:
                    td = pathlib.Path(td); ver = re.search(r'version = "([^"]+)"', (folder / 'typst/gpapers/typst.toml').read_text()).group(1)
                    shutil.copytree(folder / 'typst/gpapers', td / 'pk/local/gpapers' / ver)
                    (td / 'Tesis.docx').write_bytes(DXS[-1]); (td / 'refs.bib').write_bytes(Z.read([f for f in Z.namelist() if f.endswith('/refs.bib')][0]))
                    (td / 'main.typ').write_text(f'#import "@local/gpapers:{ver}": *\n#let doc = read("Tesis.docx", encoding: none)\n#show: tesis.with(..metadatos(doc))\n#docx(doc, bib: read("refs.bib"))\n', encoding='utf-8')
                    r2 = subprocess.run([TY, 'compile', '--package-path', str(td / 'pk'), str(td / 'main.typ')], capture_output=True, text=True)
                    t2 = re.sub(r'\s+', ' ', subprocess.run(['pdftotext', str(td / 'main.pdf'), '-'], capture_output=True, text=True).stdout) if r2.returncode == 0 else ''
                    if os.environ.get('DIF'):
                        a, b2 = t[t.rfind('Introducción'):], t2[t2.rfind('Introducción'):]; k = next((i for i in range(min(len(a), len(b2))) if a[i] != b2[i]), None); print(nom, k, '\nZIP:', a[max(0, (k or 0)-80):(k or 0)+150], '\nVIVO:', b2[max(0, (k or 0)-80):(k or 0)+150])
                    eq(f'{nom}: en vivo con el paquete: compila y sale lo mismo que el .zip', [r2.returncode, r2.stderr.strip()[:400], t2[t2.rfind('Introducción'):] == t[t.rfind('Introducción'):]], [0, '', True])
                if os.environ.get('VER'): print('====', nom, '\n', mt[-1500:], '\n---\n', t[-1800:])
    finally:
        srv.terminate(); b.close()
eq('sin errores de JavaScript', errs, [])
print(f'{n - fail}/{n} pruebas bien'); sys.exit(1 if fail else 0)

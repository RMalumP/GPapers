# Cada nombre que usa un data-on existe de verdad para el manejador (js/eventos.js: onHas = ON_VARS o una función normal de la aplicación).
# Un nombre que no existe solo falla al pulsar (así pasó con instShow y con «Girar la página»), así que aquí se miran todos:
# 1) los data-on escritos en el código (index.html y los js que carga), 2) los que hay en la página al abrir cada ventana
# y 3) las órdenes de los menús del visor de PDF y del lector de EPUB (las que lista Ctrl+K).
import sys, json, os, re, pathlib, subprocess, time, base64, io, zipfile
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want: fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False)[:3000], '\n  want:', json.dumps(want, ensure_ascii=False))

def attrs(src):   # valores de data-on…="…" del código; cada ${…} se cambia por algo neutro (como pruebas/prueba_eventos.js)
    out = []
    for m in re.finditer(r'data-on([a-z]+)="', src):
        i, v = m.end(), ''
        while i < len(src) and src[i] != '"':
            if src[i] == '$' and src[i + 1:i + 2] == '{':
                d, j = 0, i + 1
                while True:
                    if src[j] == '{': d += 1
                    elif src[j] == '}': d -= 1
                    j += 1
                    if not d or j >= len(src): break
                v += 'fnX' if src[j:j + 1] == '(' else '0'; i = j
            else: v += src[i]; i += 1
        out.append(v.replace("\\'", "'").replace('\\\\', '\\').replace('&quot;', '"'))
    return out
html = (folder / 'index.html').read_text(encoding='utf8')
files = ['index.html'] + [f for f in re.findall(r'<script src="([^"]+)"', html) if not f.startswith('lib/')] + ['js/citar.js']
SRC = sorted({v for f in files for v in attrs((folder / f).read_text(encoding='utf8'))})
# y los textos del código con forma de llamada («setCfg('x', 1); instShow()»): muchos data-on se arman con un manejador que llega como texto
CALL = re.compile(r'^!?[A-Za-z_$][\w$.]*\(.*\)(\s*;\s*!?[A-Za-z_$][\w$.]*\(.*\))*$')
LIT = re.compile(r'"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'')
CODE = sorted({(m.group(1) if m.group(1) is not None else m.group(2)).replace("\\'", "'").replace('\\"', '"') for f in files if f.endswith('.js') for m in LIT.finditer((folder / f).read_text(encoding='utf8'))} - set(SRC))
CODE = [v for v in CODE if CALL.match(v) and '${' not in v and not re.search(r'\$\d', v)]   # $1: textos de reemplazo de expresiones regulares

CHECK = """vals => { const bad = [];
  const walk = (x, v) => { if (x.t === 'ref') { if (x.root !== 'fnX' && !onHas(x.root)) bad.push(x.root + ' ← ' + v); x.ops.forEach(o => o.a && o.a.forEach(y => walk(y, v))); } else if (x.e) walk(x.e, v); else if (x.a) x.a.forEach(y => walk(y, v)); };
  for (const v of vals) { try { onParse(v).forEach(x => walk(x, v)); } catch (e) { bad.push(String(e)); } }
  return [...new Set(bad)]; }"""
DOM = "() => [...document.querySelectorAll('*')].flatMap(el => [...el.attributes].filter(a => a.name.startsWith('data-on')).map(a => a.value))"
PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['Pérez, Juan'], year: 2024, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: 'nota', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: [], created: '2024-01-01T00:00:00.000Z', ...o})"
MKPDF = """async NP => { const L = await vwPdfLib(), d = await L.PDFDocument.create(), f = await d.embedFont(L.StandardFonts.Helvetica);
  for (let i = 0; i < NP; i++) { const p = d.addPage([595, 842]); for (let y = 700; y > 160; y -= 24) p.drawText(`Pagina ${i + 1} linea ${y} ballena blanca`, {x: 120, y, size: 14, font: f}); }
  return new File([await d.save()], 'nombres.pdf', {type: 'application/pdf'}); }"""
def epub():
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w')
    z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip')
    z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    z.writestr('OEBPS/content.opf', '<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Libro</dc:title><dc:identifier id="uid">x</dc:identifier><dc:language>es</dc:language></metadata><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>')
    z.writestr('OEBPS/c1.xhtml', '<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body><h1>Uno</h1>' + ''.join(f'<p>Parrafo {k} con ballenas.</p>' for k in range(20)) + '</body></html>')
    z.close(); return base64.b64encode(b.getvalue()).decode()
EPF = f"(() => {{ const b = Uint8Array.from(atob('{epub()}'), c => c.charCodeAt(0)); return new File([b], 'libro.epub', {{type: 'application/epub+zip'}}); }})()"
PORT = 8861
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    c = b.new_context(locale='es-ES', viewport={'width': 1280, 'height': 900}, service_workers='block')
    A = c.new_page(); A.set_default_timeout(20000); A.on('pageerror', lambda e: errs.append(str(e))); A.add_init_script("window.ASK_AUTO = 'accept';")
    A.goto(f'http://localhost:{PORT}/index.html'); A.wait_for_timeout(1000); A.evaluate('citarJs()')   # js/citar.js no va en index.html: se carga la primera vez que hace falta
    # ---- 1. Los data-on del código
    eq(f'los {len(SRC)} data-on del código usan nombres que existen', A.evaluate(CHECK, SRC), [])
    eq(f'y los {len(CODE)} manejadores que se pasan como texto', A.evaluate(CHECK.replace('catch (e) { bad.push(String(e)); }', 'catch (e) {}'), CODE), [])
    # ---- 2. Los de la página, ventana a ventana
    A.evaluate(f"window.P = {PAPER}; window.MKPDF = {MKPDF}; 0")
    A.evaluate("""async () => { db.settings.pdfTab = 'app'; db.tags.push({id: 't1', name: 'Etiqueta', color: '#2457c5'}); db.sections.push({id: 's1', name: 'Sección', color: '#2457c5', tagIds: ['t1']});
      db.papers.length = 0; db.papers.push(P('p1', 'Uno', {pdf: {name: 'nombres.pdf'}, tagIds: ['t1'], sectionIds: ['s1'], notes: [{id: 'n1', sectionId: 's1', content: 'Nota **uno**'}]}), P('p2', 'Dos', {pdf: {name: 'libro.epub'}, related: ['p1']}));
      PDF_FILES.set('p1', await MKPDF(2)); PDF_FILES.set('p2', """ + EPF + """); markDirty(); render(); }""")
    views = ["render()", "setView('table')", "setView('cards'); F.group = true; render()", "F.group = false; selVisible()", "selMenu({preventDefault() {}, stopPropagation() {}, clientX: 10, clientY: 10})", "ctxClose(); selNone()",
      "openPaper('p1'); tab = 'data'; drawD()", "DATA_ALL = true; drawD()", "tab = 'notes'; drawD()", "tab = 'cite'; drawD()", "tab = 'rel'; drawD()", "tab = 'hist'; drawD()", "$('#dlg').close()",
      "openCfg()", "document.querySelectorAll('#cfg details').forEach(d => d.open = true)", "$('#cfg').close()", "openEx()", "$('#ex').close()", "openHelp()", "$('#help').close()",
      "openMg('tags')", "$('#mg').close()", "openMg('sections')", "$('#mg').close()", "openImport('text')", "$('#imp').close()", "trOpen()", "$('#tr').close()", "grOpen()", "$('#gr').close()",
      "svOpen('')", "$('#sv').close()", "openCred()", "$('#cr').close()", "openPriv()", "$('#pv').close()"]
    vals = set(); skipped = []
    for v in views:
        try: A.evaluate(v); A.wait_for_timeout(60); vals.update(A.evaluate(DOM))
        except Exception as e: skipped.append(v + ' → ' + str(e).split(chr(10))[0])
    eq('todas las ventanas se abren', skipped, [])
    # ---- 3. Visor de PDF y lector de EPUB: la página y todas las órdenes de sus menús
    for pid, lab in (('p1', 'PDF'), ('p2', 'EPUB')):
        A.evaluate(f"pdfOpen('{pid}', 1)"); A.wait_for_timeout(2200)
        cmds = A.evaluate("rdCmds().map(o => o.on)"); vals.update(A.evaluate(DOM)); vals.update(cmds)
        eq(f'el menú ⋯ del visor ({lab}) tiene órdenes', len(cmds) > 20, True)
        A.evaluate("VW.open ? vwClose() : epClose()"); A.wait_for_timeout(400)
    eq(f'los {len(vals)} data-on de la página y de los menús usan nombres que existen', A.evaluate(CHECK, sorted(vals)), [])
    eq('sin errores en la página', errs, [])
    b.close(); srv.terminate()
print(f'{n - fail}/{n} pruebas correctas'); sys.exit(1 if fail else 0)

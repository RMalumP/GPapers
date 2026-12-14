# v40.25: el paquete gpapers de Typst (typst/gpapers) lee el .docx de prueba en vivo: con refs.bib (citas de Typst), sin él (texto de Word),
# plantillas tesis y artículo, metadatos e imágenes. Necesita el programa typst (PATH o TYPST=ruta); sin él solo comprueba versiones.
# Uso: python3 pruebas/prueba_paquete_typst.py .
import sys, os, json, pathlib, shutil, subprocess, tempfile, re
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
G = folder / 'typst' / 'gpapers'
ver = re.search(r'version = "([^"]+)"', (G / 'typst.toml').read_text()).group(1)
eq('la versión del paquete es la del instalador, la extensión y las instrucciones', [f'gpapers\\{ver}' in (folder / 'typst/instalar.cmd').read_text(), f'@local/gpapers:{ver}' in (folder / 'typst/vscode/extension.js').read_text(), f"gpapers/{ver}/" in (folder / 'js/extras.js').read_text()], [True, True, True])
eq('el conversor del paquete es el que usa Word', '../typst/gpapers/conversor.wasm' in (folder / 'word/panel-documento.js').read_text(), True)
TY = os.environ.get('TYPST') or shutil.which('typst') or next((p for p in ['/tmp/typst/typst-x86_64-unknown-linux-musl/typst'] if os.path.exists(p)), None)
if TY:
    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td); pk = td / 'pk' / 'local' / 'gpapers' / ver; shutil.copytree(G, pk)
        w = td / 'w'; w.mkdir(); shutil.copy(folder / 'pruebas' / 'prueba_typst.docx', w / 'Tesis.docx')
        (w / 'refs.bib').write_text('@article{garcia2021,\n author={García, Ana and López, Luis}, title={Memoria}, journal={Rev}, year={2021}}\n@article{lopez2019,\n author={López, Marta}, title={Atención}, journal={Cog}, year={2019}}\n', encoding='utf-8')
        def run(src, name):
            (w / (name + '.typ')).write_text(src, encoding='utf-8')
            r = subprocess.run([TY, 'compile', '--package-path', str(td / 'pk'), str(w / (name + '.typ'))], capture_output=True, text=True)
            t = subprocess.run(['pdftotext', str(w / (name + '.pdf')), '-'], capture_output=True, text=True).stdout if r.returncode == 0 and shutil.which('pdftotext') else ''
            if os.environ.get('DBG'): print(name, r.stderr[:500], re.sub(r'\s+', ' ', t)[-900:])
            return r.returncode, r.stderr.strip()[:400], re.sub(r'\s+', ' ', t)
        H = f'#import "@local/gpapers:{ver}": *\n#let doc = read("Tesis.docx", encoding: none)\n'
        c, e, t = run(H + '#show: tesis.with(..metadatos(doc), universidad: [U])\n#docx(doc, bib: read("refs.bib"))\n', 'a')
        eq('tesis con refs.bib: compila', [c, e], [0, ''])
        if t: eq('tesis: portada con el título de Word, capítulos, citas de Typst y bibliografía', ['Mi tesis doctoral' in t, 'Capítulo 1' in t, '(García & López, 2021, p. 45)' in t, 'López (2019)' in t, 'García, A., & López, L. (2021). Memoria. Rev.' in t, 'Figura 1: Un cuadro rojo' in t], [True] * 6)
        c, e, t = run(H + '#show: articulo.with(..metadatos(doc))\n#docx(doc)\n', 'b')
        eq('artículo sin refs.bib: compila', [c, e], [0, ''])
        if t: eq('sin refs.bib: las citas y la bibliografía tal como están en Word', ['(García y López, 2021, p. 45)' in t, 'García, A., y López, L. (2021). Memoria. Rev.' in t], [True, True])
        # v40.41: varias bibliografías y apartados, como los hace Word (ajuste gpbs): cada lista con sus obras; la segunda, sin título
        import zipfile, io
        def listas(gpbs, extra=''):
            zi = zipfile.ZipFile(folder / 'pruebas' / 'prueba_typst.docx'); zo = io.BytesIO(); z = zipfile.ZipFile(zo, 'w')
            P = lambda t: f'<w:p><w:r><w:t>{t}</w:t></w:r></w:p>'
            for it in zi.infolist():
                d = zi.read(it.filename)
                if it.filename == 'word/document.xml':
                    d = d.decode()
                    a = d.index('<w:sdt><w:sdtPr><w:tag w:val="gp:bib"/>'); b = d.index('</w:sdt>', a) + 8
                    d = (d[:a] + '<w:sdt><w:sdtPr><w:tag w:val="gp:bib"/></w:sdtPr><w:sdtContent>' + P('Bibliografía') + P('García, A., y López, L. (2021). Memoria. Rev.') + P('Fuentes primarias') + P('López, M. (2019). Atención. Cog.') + P('Wolf, M. (2018). Lectura. Deusto.') + '</w:sdtContent></w:sdt>'
                         + P('Leyes y otras cosas') + '<w:sdt><w:sdtPr><w:tag w:val="gp:bib:x2"/></w:sdtPr><w:sdtContent>' + P('López, M. (2019). Atención. Cog.') + '</w:sdtContent></w:sdt>' + d[b:]).encode()
                if it.filename == 'word/webextensions/webextension1.xml':
                    v = json.dumps(json.dumps(gpbs, ensure_ascii=False), ensure_ascii=False)[1:-1].replace('\\"', '&quot;').replace('"', '&quot;')
                    d = d.decode().replace('<we:property name="gpk" value="{', '<we:property name="gpbs" value="' + v + '"/><we:property name="gpk" value="{', 1).replace('&quot;p2&quot;: &quot;lopez2019&quot;', '&quot;p2&quot;: &quot;lopez2019&quot;, &quot;p3&quot;: &quot;wolf2018&quot;').encode()
                z.writestr(it, d)
            z.close(); (w / 'Listas.docx').write_bytes(zo.getvalue())
        with open(w / 'refs.bib', 'a', encoding='utf-8') as f: f.write('@book{wolf2018,\n author={Wolf, Maryanne}, title={Lectura}, publisher={Deusto}, year={2018}}\n')
        L = [{'t': 'gp:bib', 'h': 'Bibliografía', 'ids': ['p1']}, {'t': 'gp:bib#a', 'p': 'gp:bib', 'h': 'Fuentes primarias', 'ids': ['p2', 'p3']}, {'t': 'gp:bib:x2', 'h': '', 'ids': ['p2']}]
        listas(L)
        HL = H.replace('Tesis.docx', 'Listas.docx')
        c, e, t = run(HL + '#show: articulo.with(..metadatos(doc))\n#docx(doc, bib: read("refs.bib"))\n', 'l1')
        eq('varias bibliografías: compila (Typst 0.15)', [c, e], [0, ''])
        if t: eq('varias bibliografías: cada lista con sus obras, el apartado con su título y la obra sin citar; la segunda, sin otro título', [t.count('Bibliografía') == 1, 'Fuentes primarias' in t, t.count('Wolf, M. (2018). Lectura. Deusto.') == 1, t.count('López, M. (2019). Atención. Cog.') == 2, t.count('García, A., & López, L. (2021). Memoria. Rev.') == 1, 'Leyes y otras cosas' in t, 'References' not in t and 'Referencias' not in t], [True] * 7)
        L[1]['fx'] = 1; listas(L)
        c, e, t = run(HL + '#docx(doc, bib: read("refs.bib"))\n', 'l2')
        eq('con orden propio (fx): compila', [c, e], [0, ''])
        if t: eq('con orden propio: la lista copiada de Word y las citas siguen siendo de Typst', ['Wolf, M. (2018). Lectura. Deusto.' in t, 'López, M. (2019). Atención. Cog.' in t, '(García & López, 2021, p. 45)' in t, t.count('Fuentes primarias') == 1], [True] * 4)
        c, e, t = run(H + '#set bibliography(style: "apa")\n#referencias(read("refs.bib"), claves: ("wolf2018",), title: [Libros])\nTexto @garcia2021 y @wolf2018.\n#referencias(read("refs.bib"), title: [El resto])\n', 'l3')
        eq('referencias() a mano: compila', [c, e], [0, ''])
        if t: eq('referencias(): una lista con sus claves y otra con las citadas que no van en otra', [t.index('Libros') < t.index('Wolf, M.') < t.index('El resto') < t.index('García, A.'), t.count('Wolf, M.') == 1, 'López, M.' not in t], [True] * 3)
        c, e, t = run(H + '#avisos(doc).len()\n', 'c')
        eq('avisos(): una lista', c, 0)
else:
    print('(sin typst: no se compila)')
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

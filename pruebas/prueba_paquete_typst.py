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
eq('el conversor del paquete es el que usa Word', '../typst/gpapers/conversor.wasm' in (folder / 'word/panel.js').read_text(), True)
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
            return r.returncode, r.stderr.strip()[:400], re.sub(r'\s+', ' ', t)
        H = f'#import "@local/gpapers:{ver}": *\n#let doc = read("Tesis.docx", encoding: none)\n'
        c, e, t = run(H + '#show: tesis.with(..metadatos(doc), universidad: [U])\n#docx(doc, bib: read("refs.bib"))\n', 'a')
        eq('tesis con refs.bib: compila', [c, e], [0, ''])
        if t: eq('tesis: portada con el título de Word, capítulos, citas de Typst y bibliografía', ['Mi tesis doctoral' in t, 'Capítulo 1' in t, '(García & López, 2021, p. 45)' in t, 'López (2019)' in t, 'García, A., & López, L. (2021). Memoria. Rev.' in t, 'Figura 1: Un cuadro rojo' in t], [True] * 6)
        c, e, t = run(H + '#show: articulo.with(..metadatos(doc))\n#docx(doc)\n', 'b')
        eq('artículo sin refs.bib: compila', [c, e], [0, ''])
        if t: eq('sin refs.bib: las citas y la bibliografía tal como están en Word', ['(García y López, 2021, p. 45)' in t, 'García, A., y López, L. (2021). Memoria. Rev.' in t], [True, True])
        c, e, t = run(H + '#avisos(doc).len()\n', 'c')
        eq('avisos(): una lista', c, 0)
else:
    print('(sin typst: no se compila)')
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

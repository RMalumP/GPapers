# v40.23: genera pruebas/prueba_typst.docx (python3 pruebas/hacer_docx_typst.py pruebas/prueba_typst.docx). Un .docx de prueba con python-docx: títulos, formato, listas, tabla, nota al pie (a mano), imagen, cita gp:, bibliografía gp:bib, ajustes del complemento
import docx, io, zipfile, json, re, sys
from docx.shared import Cm
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
d = docx.Document()
d.add_paragraph('Mi tesis doctoral', style='Title')
d.add_paragraph('Subtítulo de prueba', style='Subtitle')
d.add_heading('Introducción', 1)
p = d.add_paragraph('Texto con '); r = p.add_run('negrita'); r.bold = True; p.add_run(' y '); r = p.add_run('cursiva'); r.italic = True; p.add_run(' y símbolos # * _ @ [x] 1/2 http://a.b -- fin.')
def sdt(par, tag, text):
    s = OxmlElement('w:sdt'); pr = OxmlElement('w:sdtPr'); t = OxmlElement('w:tag'); t.set(qn('w:val'), tag); pr.append(t); s.append(pr)
    c = OxmlElement('w:sdtContent'); r = OxmlElement('w:r'); tt = OxmlElement('w:t'); tt.text = text; tt.set(qn('xml:space'), 'preserve'); r.append(tt); c.append(r); s.append(c); par._p.append(s)
p = d.add_paragraph('Según '); sdt(p, 'gp:c1', '(García y López, 2021, p. 45)'); p.add_run(', y ')
sdt(p, 'gp:c2', 'López (2019)'); p.add_run('. Grupo '); sdt(p, 'gp:c3', '(García y López, 2021; López, 2019)'); p.add_run('. Año '); sdt(p, 'gp:c4', '(2019)'); p.add_run('.')
d.add_heading('Método', 2)
d.add_paragraph('uno', style='List Bullet'); d.add_paragraph('dos', style='List Bullet 2'); d.add_paragraph('primero', style='List Number')
d.add_paragraph('- esto no es una lista')
q = d.add_paragraph('Una cita larga en bloque.'); q.paragraph_format.left_indent = Cm(1.27)
t = d.add_table(rows=2, cols=2); t.rows[0].cells[0].text = 'A'; t.rows[0].cells[1].text = 'B'; t.rows[1].cells[0].text = 'c'; t.rows[1].cells[1].text = 'd'
# imagen
from PIL import Image
im = Image.new('RGB', (20, 10), 'red'); b = io.BytesIO(); im.save(b, 'PNG'); b.seek(0)
d.add_picture(b, width=Cm(5)); d.add_paragraph('Figura 1. Un cuadro rojo', style='Caption')
bp = d.add_paragraph()
s = OxmlElement('w:sdt'); pr = OxmlElement('w:sdtPr'); tg = OxmlElement('w:tag'); tg.set(qn('w:val'), 'gp:bib'); pr.append(tg); s.append(pr)
c = OxmlElement('w:sdtContent')
for txt in ['Referencias', 'García, A., y López, L. (2021). Memoria. Rev.', 'López, M. (2019). Atención. Cog.']:
    pp = OxmlElement('w:p'); r = OxmlElement('w:r'); tt = OxmlElement('w:t'); tt.text = txt; r.append(tt); pp.append(r); c.append(pp)
s.append(c); bp._p.addprevious(s); bp._p.getparent().remove(bp._p)
out = io.BytesIO(); d.save(out)
# nota al pie a mano y ajustes del complemento (webextension)
zin = zipfile.ZipFile(io.BytesIO(out.getvalue())); zo = io.BytesIO(); z = zipfile.ZipFile(zo, 'w', zipfile.ZIP_DEFLATED)
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
fn = f'<w:footnotes {W}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1"><w:p><w:r><w:t xml:space="preserve">Nota con </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>cursiva</w:t></w:r><w:r><w:t>.</w:t></w:r></w:p></w:footnote></w:footnotes>'
gpc = {'c1': {'ids': ['p1'], 'locs': ['45'], 'm': 'p'}, 'c2': {'ids': ['p2'], 'locs': [''], 'm': 'n'}, 'c3': {'ids': ['p1', 'p2'], 'locs': ['', ''], 'm': 'p'}, 'c4': {'ids': ['p2'], 'locs': [''], 'm': 'y'}}
gpk = {'p1': 'garcia2021', 'p2': 'lopez2019'}
def prop(k, v): return '<we:property name="%s" value="%s"/>' % (k, json.dumps(json.dumps(v))[1:-1].replace('\\"', '&quot;').replace('"', '&quot;'))
we = '<we:webextension xmlns:we="http://schemas.microsoft.com/office/webextensions/webextension/2010/11" id="{X}"><we:reference id="x" version="1.0.0.0" store="x" storeType="Registry"/><we:properties>' + prop('gpc', gpc) + prop('gpk', gpk) + prop('gp_style', 'apa') + '</we:properties></we:webextension>'
for it in zin.infolist():
    data = zin.read(it.filename)
    if it.filename == 'word/document.xml':
        data = data.decode().replace('<w:t xml:space="preserve">Texto con </w:t></w:r>', '<w:t xml:space="preserve">Texto con </w:t></w:r><w:r><w:footnoteReference w:id="1"/></w:r>', 1).encode()
    if it.filename == 'word/_rels/document.xml.rels':
        data = data.decode().replace('</Relationships>', '<Relationship Id="rIdFn" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/></Relationships>').encode()
    z.writestr(it, data)
z.writestr('word/footnotes.xml', fn); z.writestr('word/webextensions/webextension1.xml', we); z.close()
open(sys.argv[1], 'wb').write(zo.getvalue())

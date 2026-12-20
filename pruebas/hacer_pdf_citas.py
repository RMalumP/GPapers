# v0.42: genera los PDF de prueba de las citas del texto (python3 pruebas/hacer_pdf_citas.py pruebas), con reportlab.
#  · prueba_citas.pdf: cuerpo a dos columnas con un hueco estrecho (9 pt) y citas con números volados (rangos, listas, un exponente 10² y una línea
#    de afiliaciones que no son citas), y la bibliografía a TRES columnas (12 referencias, algunas pasan de una columna a la siguiente), con cabecera
#    y pie que se repiten en las dos páginas.
#  · prueba_citas_par.pdf: citas «(n)» en una sola columna, con trampas: «Fig. (2)», «f(1)», una lista «(1) …» y un año «(2019)».
import sys, os
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
out = sys.argv[1] if len(sys.argv) > 1 else 'pruebas'
W, H = A4

def runs(c, x, y, parts, size=10):   # parts: textos; ('^', '12') va volado
    for p in parts:
        if isinstance(p, tuple):
            c.setFont('Helvetica', size * .62); c.drawString(x, y + size * .38, p[1]); x += c.stringWidth(p[1], 'Helvetica', size * .62)
        else:
            c.setFont('Helvetica', size); c.drawString(x, y, p); x += c.stringWidth(p, 'Helvetica', size)
    return x

def furniture(c, n):
    c.setFont('Helvetica', 8); c.drawCentredString(W / 2, H - 30, 'Revista de Pruebas · vol. 3 · 2026'); c.drawCentredString(W / 2, 28, f'Downloaded from pruebas.example.org on May 1, 2026 · page {n}')

c = canvas.Canvas(os.path.join(out, 'prueba_citas.pdf'), pagesize=A4)
furniture(c, 1)
c.setFont('Helvetica-Bold', 16); c.drawString(50, H - 70, 'Citation detection in a two column paper')
runs(c, 50, H - 92, ['Ana Perez', ('^', '1,2'), ', Luis Gomez', ('^', '2'), ', Eva Ruiz', ('^', '3'), ', Juan Sanz', ('^', '1,3'), ', Marta Gil', ('^', '2')], 9)
L = [['Learning depends on practice', ('^', '1'), ' and on'], ['feedback from experts.', ('^', '2,3'), ' Several'], ['studies agree on this point.', ('^', '4-6')],
     ['The effect grows with time,', ('^', '7'), ' and the'], ['dose was 10', ('^', '2'), ' units per day in'], ['every group of the trial.'],
     ['Other reviews disagree', ('^', '8'), ' with it.'], ['Methods are described later.'], ['More text without citations.'], ['Even more plain text here.'],
     ['Still more plain text here.'], ['The end of the first column.']]
R = [['The second column starts', ('^', '9'), ' here'], ['with more claims and data.', ('^', '10')], ['Yet another sentence here.'], ['Background is in Table 1.'],
     ['A final claim is made.', ('^', '11,12')], ['Some text in the column.'], ['Some more text in it here.'], ['Plain words fill the line.'], ['And another line of it.'],
     ['Again plain words here.'], ['Second column goes on.'], ['Last line of the page.']]
for k, l in enumerate(L): runs(c, 50, H - 130 - k * 14, l)
for k, l in enumerate(R): runs(c, 50 + 240 + 9, H - 130 - k * 14, l)   # columnas de 240 pt con un hueco de 9 pt (el texto no llega al borde)
c.showPage()
furniture(c, 2)
c.setFont('Helvetica-Bold', 11); c.drawString(50, H - 70, 'References')
refs = [
 '1. Adams J, Baker K. Practice makes progress in medical training and beyond. J Test Educ 2001;3:1-5.',
 '2. Clark L. Feedback from experts and novices. Med Test 2002;4:10-19.',
 '3. Davis M, Evans N, Ford O. Expert feedback in practice: a randomised trial. Test Trials 2003;5:20-29.',
 '4. Green P. Agreement among studies on practice. Rev Test 2004;6:30-39.',
 '5. Hall Q, Irwin R. Practice and time: a cohort study of many students. Cohort J 2005;7:40-49.',
 '6. Jones S. Time effects in learning. J Time 2006;8:50-59.',
 '7. King T, Lewis U. Long term effects of practice in large groups of learners. Long J 2007;9:60-69.',
 '8. Moore V. A dissenting review. Diss Rev 2008;10:70-79.',
 '9. Nash W, Owen X. Claims and data in education research today. Data Educ 2009;11:80-89.',
 '10. Price Y. More claims and more data. Claims 2010;12:90-99.',
 '11. Quinn Z, Reed A. Final claims about learning and practice in schools. Final J 2011;13:100-109.',
 '12. Scott B. The last reference of the list. Last Ref 2012;14:110-119.']
import textwrap
lines = []
for r in refs: lines += textwrap.wrap(r, 30)
x0s = [50, 50 + 165, 50 + 330]; per = (len(lines) + 2) // 3
for k, ln in enumerate(lines):
    col, row = divmod(k, per); c.setFont('Helvetica', 8.5); c.drawString(x0s[col], H - 90 - row * 11, ln)
c.showPage(); c.save()

c = canvas.Canvas(os.path.join(out, 'prueba_citas_par.pdf'), pagesize=A4)
P = ['Practice improves learning (1) and so does feedback (2, 3).', 'As shown in Fig. (2), the curve rises; the model f(1) is linear.',
     '(1) This line is a list item, not a citation.', 'Results agree with earlier work (4-5) from 2019 (2019).', 'Spacing also helps (3).']
for k, t in enumerate(P): c.setFont('Helvetica', 10); c.drawString(50, H - 60 - k * 16, t)
c.setFont('Helvetica-Bold', 11); c.drawString(50, H - 200, 'References')
for k, t in enumerate(['1. Adams J. Practice and learning. J Test 2001;1:1-2.', '2. Baker K. Feedback. J Test 2002;2:3-4.', '3. Clark L. Spacing. J Test 2003;3:5-6.',
                       '4. Davis M. Earlier work. J Test 2004;4:7-8.', '5. Evans N. More earlier work. J Test 2005;5:9-10.']):
    c.setFont('Helvetica', 9); c.drawString(50, H - 220 - k * 13, t)
c.showPage(); c.save()

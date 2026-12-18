# Pruebas de v40.59: el resumen y las palabras clave de lo importado (BibTeX de Scopus y de Web of Science, RIS, CSL-JSON y el .txt de ScienceDirect)
# van a una nota con la plantilla nueva «Resumen y palabras clave» (sin repetirse al volver a importar), y la plantilla llega a quien ya tenía las suyas.
import sys, json, os, pathlib
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
SCOPUS = r"""@ARTICLE{Smith2020123,
	author = {Smith, John and Doe, Jane},
	title = {Deep learning for things},
	year = {2020},
	journal = {Journal of Things},
	volume = {12},
	number = {3},
	pages = {100 – 120},
	doi = {10.1000/xyz123},
	abstract = {This paper studies   things in depth. © 2020 Elsevier B.V.},
	author_keywords = {deep learning; things; neural networks},
	keywords = {Learning systems; Neural networks; Deep learning},
	publisher = {Elsevier B.V.},
	type = {Article},
	source = {Scopus},
	note = {Cited by: 5}
}
"""
WOS = r"""@article{ WOS:000123456700001,
Author = {Garcia, Ana and Lopez, Luis},
Title = {{Sleep and memory}},
Journal = {{NEUROSCIENCE}},
Year = {{2019}},
Volume = {{10}},
Pages = {{1-10}},
Abstract = {{Sleep helps memory.
   It really does.}},
DOI = {{10.1000/sleep}},
Keywords = {{sleep; memory}},
Keywords-Plus = {{HIPPOCAMPUS; CONSOLIDATION; Sleep}},
}
"""
RIS = """TY  - JOUR
AU  - Smith, J.
TI  - Ris paper
T2  - Journal of Things
PY  - 2021
AB  - An abstract from RIS.
KW  - alpha
KW  - beta
KW  - Alpha
DO  - 10.1000/ris1
ER  -
"""
CSL = json.dumps([{'type': 'article-journal', 'title': 'Csl paper', 'author': [{'family': 'Ruiz', 'given': 'Eva'}], 'issued': {'date-parts': [[2018]]}, 'abstract': '<jats:p>Abstract with <jats:italic>tags</jats:italic>.</jats:p>', 'keyword': 'one, two'}])
NOTHING = """@article{k1, author = {A, B}, title = {Sin resumen}, journal = {J}, year = {2000}}"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw)
    c = b.new_context(locale='es-ES', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("window.ASK_AUTO = 'accept'")
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500)
    pg.evaluate("db.papers.length = 0; db.sections.length = 0; db.sections.push({id: 'sx', name: 'Tema', color: '#123456', tagIds: []}); F.secs.clear(); render()")
    # ---------- la plantilla
    eq('la plantilla nueva está entre las de serie', pg.evaluate("db.settings.templates.map(t => t.id)"), ['t_res', 't_cit', 't_ide', 't_abs'])
    eq('su texto', pg.evaluate("db.settings.templates.find(t => t.id === 't_abs')"), {'id': 't_abs', 'name': 'Resumen y palabras clave', 'text': '**Resumen:** \n**Palabras clave:** '})
    eq('llega una vez a un archivo con plantillas propias (sin tocarlas) y no vuelve si se borra', pg.evaluate("""(() => {
      const d = {papers: [], tags: [], sections: [], settings: {templates: [{id: 'm1', name: 'Mía', text: 'x'}]}}; validate(d); const a = d.settings.templates.map(t => t.id);
      const e = {papers: [], tags: [], sections: [], settings: {templates: [{id: 'm1', name: 'Mía', text: 'x'}], tplAbs: 1}}; validate(e); return [a, d.settings.tplAbs, e.settings.templates.map(t => t.id)]; })()"""),
       [['m1', 't_abs'], 1, ['m1']])
    # ---------- leer los campos
    r = pg.evaluate(f"(t => parseBib(t).map(r => [r.title, r.abs, r.kw]))({json.dumps(SCOPUS)})")
    eq('BibTeX de Scopus: resumen y palabras clave (las del autor primero, sin repetir)', r, [['Deep learning for things', 'This paper studies things in depth. © 2020 Elsevier B.V.', ['deep learning', 'things', 'neural networks', 'Learning systems']]])
    r = pg.evaluate(f"(t => parseBib(t).map(r => [r.title, r.abs, r.kw]))({json.dumps(WOS)})")
    eq('BibTeX de Web of Science: Keywords y Keywords-Plus', r, [['Sleep and memory', 'Sleep helps memory. It really does.', ['sleep', 'memory', 'HIPPOCAMPUS', 'CONSOLIDATION']]])
    r = pg.evaluate(f"(t => parseRis(t).map(r => [r.title, r.abs, r.kw]))({json.dumps(RIS)})")
    eq('RIS: AB y cada KW', r, [['Ris paper', 'An abstract from RIS.', ['alpha', 'beta']]])
    r = pg.evaluate(f"(t => parseCsl(t).map(r => [r.abs, r.kw, r.genAbs]))({json.dumps(CSL)})")
    eq('CSL-JSON: abstract (sin las etiquetas JATS) y keyword', r, [['Abstract with tags.', ['one', 'two'], True]])
    eq('palabras clave separadas por comas, punto y coma o líneas', pg.evaluate("[kwList('a, b ,c'), kwList('x; y, z'), kwList('p\\nq'), kwList(['m', 'M', 'n'])]"), [['a', 'b', 'c'], ['x', 'y, z'], ['p', 'q'], ['m', 'n']])
    # ---------- importar
    def imp(text, sec='sx', on=True):
        pg.evaluate(f"impText({json.dumps(text)})"); pg.wait_for_timeout(200)
        if sec: pg.select_option('#iSec', sec)
        if pg.locator('#iAbs').count() and pg.locator('#iAbs').is_checked() != on: pg.click('#iAbs')
        pg.click('#iGo'); pg.wait_for_timeout(200)
    pg.evaluate(f"impText({json.dumps(SCOPUS)})"); pg.wait_for_timeout(200)
    eq('el diálogo ofrece la casilla, marcada', [pg.locator('#iAbs').is_checked(), 'lo trae 1 referencia' in pg.inner_text('#imp')], [True, True])
    pg.select_option('#iSec', 'sx'); pg.click('#iGo'); pg.wait_for_timeout(200)
    p = pg.evaluate("db.papers.find(p => p.title === 'Deep learning for things')")
    eq('una nota con la plantilla, en la sección elegida', [len(p['notes']), p['notes'][0]['tpl'], p['notes'][0]['sectionId'], p['notes'][0]['content']],
       [1, 't_abs', 'sx', '**Resumen:** This paper studies things in depth. © 2020 Elsevier B.V.\n**Palabras clave:** deep learning; things; neural networks; Learning systems'])
    eq('la nota se ve con formato', pg.evaluate("md(db.papers.find(p => p.title === 'Deep learning for things').notes[0].content).startsWith('<p><strong>Resumen:</strong> This paper')"), True)
    imp(RIS, sec='')
    p = pg.evaluate("db.papers.find(p => p.title === 'Ris paper')")
    eq('sin sección: la nota queda en «Sin sección»', [p['notes'][0]['sectionId'], p['notes'][0]['content']], ['', '**Resumen:** An abstract from RIS.\n**Palabras clave:** alpha; beta'])
    imp(CSL)
    p = pg.evaluate("db.papers.find(p => p.title === 'Csl paper')")
    eq('CSL: el resumen va a la nota y no se repite en las notas generales', [p['general'], p['notes'][0]['content']], ['', '**Resumen:** Abstract with tags.\n**Palabras clave:** one; two'])
    imp(WOS, on=False)
    p = pg.evaluate("db.papers.find(p => p.title === 'Sleep and memory')")
    eq('con la casilla quitada: sin nota', p['notes'], [])
    eq('y se recuerda', [pg.evaluate("db.settings.impAbs"), pg.evaluate(f"impText({json.dumps(RIS)}).then(() => $('#iAbs').checked)")], [False, False])
    pg.evaluate("$('#imp').close(); db.settings.impAbs = true")
    pg.evaluate(f"impText({json.dumps(NOTHING)})"); pg.wait_for_timeout(200)
    eq('si ninguna trae resumen ni palabras clave, no sale la casilla', pg.locator('#iAbs').count(), 0); pg.evaluate("$('#imp').close()")
    sd = (folder / 'pruebas' / 'ejemplo_sciencedirect.txt').read_text(encoding='utf-8')
    imp(sd)
    eq('ScienceDirect: el resumen y las palabras clave en la nota, no en las generales', pg.evaluate("(p => [p.general, p.notes.length, p.notes[0].content.startsWith('**Resumen:** ')])(db.papers.at(-1))"), ['', 1, True])
    # ---------- sin repetir
    eq('absNoteAdd: con la nota ya hecha no se repite; solo rellena lo que falte', pg.evaluate("""(() => { const p = NEWF({id: 'z', title: 'z', authors: [], sectionIds: [], notes: [], tagIds: [], cites: {}, related: [], refTo: [], history: []});
      const a = absNoteAdd(p, 'Uno', []), b = absNoteAdd(p, 'Otro', ['k1', 'k2']), c = absNoteAdd(p, 'Otro más', ['k3']);
      return [a, b, c, p.notes.length, p.notes[0].content]; })()"""), [True, True, False, 1, '**Resumen:** Uno\n**Palabras clave:** k1; k2'])
    eq('con la plantilla cambiada por el usuario, se usan sus etiquetas', pg.evaluate("""(() => { db.settings.templates.find(t => t.id === 't_abs').text = '**Abstract:** \\n**Keywords:** \\n**Mi comentario:** ';
      const p = NEWF({id: 'y', title: 'y', authors: [], sectionIds: [], notes: [], tagIds: [], cites: {}, related: [], refTo: [], history: []}); absNoteAdd(p, 'Texto', ['a']); return p.notes[0].content; })()"""),
       '**Abstract:** Texto\n**Keywords:** a\n**Mi comentario:**')
    eq('se puede usar a mano como las demás', pg.evaluate("openPaper(db.papers[0].id); addNoteMenu(new MouseEvent('click', {clientX: 300, clientY: 300})); [...document.querySelectorAll('#ctx button')].map(b => b.textContent)"),
       ['Resumen del paper', 'Cita textual', 'Idea propia', 'Resumen y palabras clave'])
    pg.evaluate("ctxClose(); $('#dlg').close()")
    eq('el panel ▥ Ficha muestra el resumen de la nota', pg.evaluate("rpAbs(db.papers.find(p => p.title === 'Ris paper'))"), {'abs': True, 't': 'An abstract from RIS.'})
    eq('sin errores', errs, [])
    c.close()
    # ---------- en inglés, la plantilla en inglés
    c = b.new_context(locale='en-US', viewport={'width': 1300, 'height': 900}, service_workers='block'); pg = c.new_page()
    pg.goto('file://' + str(folder / 'index.html')); pg.wait_for_timeout(500)
    eq('en inglés: «Abstract and keywords»', pg.evaluate("TPL_ABS()"), {'id': 't_abs', 'name': 'Abstract and keywords', 'text': '**Abstract:** \n**Keywords:** '})
    b.close()
print(f'{n - fail}/{n} pruebas del resumen y las palabras clave OK')
sys.exit(1 if fail else 0)

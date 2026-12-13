# v40.15 y v40.16: complemento de Word (word/panel.html) con un Word falso (pruebas/word_falso.js): buscar e insertar citas, grupos, formas,
# letras 2020a/2020b, bibliografía, cambio de estilo, actualizar tras cambiar la biblioteca, subrayados, documento, informe a Drive y quitar el complemento. v40.23: exportar a Typst. v40.25: en vivo con el paquete de Typst. v40.26: exportar a LaTeX.
# Uso: python3 pruebas/prueba_word.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
PORT = 8824; SHOTS = os.environ.get('SHOTS')
FAKE = (folder / 'pruebas' / 'word_falso.js').read_text(encoding='utf-8')
LIB = """{version: 1, tags: [{id: 't1', name: 'memoria', color: '#888888'}], sections: [{id: 's1', name: 'Capítulo 2', color: '#2457c5', tagIds: []}], papers: [
  {id: 'p1', title: 'Memoria de trabajo y aprendizaje', authors: ['García, Ana', 'López, Luis'], year: '2021', type: 'articulo', venue: 'Revista de Psicología', sectionIds: ['s1'], tagIds: ['t1'], reading: 'leido', cites: {}, notes: []},
  {id: 'p2', title: 'Atención sostenida', authors: ['López, Marta'], year: '2019', type: 'articulo', venue: 'Cognición', sectionIds: [], tagIds: [], reading: 'leyendo', cites: {}, notes: [], retracted: true, pdf: {name: 'a.pdf', ann: [{id: 'a1', k: 'hl', p: 4, q: [1, 700, 2, 710], c: '#ffd400', t: 'La atención\\ncae a los veinte minutos', m: 'clave'}, {id: 'a2', k: 'hl', p: 1, q: [1, 600, 2, 610], c: '#4caf50', t: 'Primera idea'}]}},
  {id: 'p3', title: 'Carga cognitiva en el aula', authors: ['García, Ana', 'López, Luis'], year: '2021', type: 'libro', venue: 'Pirámide', sectionIds: ['s1'], tagIds: [], reading: 'por_leer', cites: {}, notes: []}]}"""
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        c = b.new_context(viewport={'width': 340, 'height': 760}, device_scale_factor=2 if SHOTS else 1)
        c.route('https://appsforoffice.microsoft.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        c.route('https://accounts.google.com/**', lambda r: r.abort())
        A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
        A.goto(f'http://localhost:{PORT}/word/panel.html'); A.wait_for_timeout(1200)
        eq('sin Google, el panel ofrece conectar', A.evaluate("!!document.querySelector('#bConn')"), True)
        A.evaluate(f"GPW.idx = {{projects: [{{id: 'main', name: 'Tesis'}}], settings: {{mainStyle: 'apa'}}}}; libSet({LIB})"); A.wait_for_timeout(200)
        eq('estado: proyecto, papers y estilo', A.evaluate("$('#st').textContent.includes('Tesis') && $('#st').textContent.includes('3 papers')"), True)
        eq('lista con los 3 papers', A.evaluate("document.querySelectorAll('#list .it').length"), 3)
        A.fill('#q', 'lópez 2019'); A.wait_for_timeout(100)
        eq('buscar por autor y año', A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"), ['p2'])
        A.fill('#q', 'memoria'); A.wait_for_timeout(100)
        eq('buscar por etiqueta o título', A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"), ['p1'])
        A.fill('#q', ''); A.select_option('#fSec', 's1'); A.wait_for_timeout(100)
        eq('filtrar por sección', A.evaluate("document.querySelectorAll('#list .it').length"), 2)
        A.select_option('#fSec', ''); A.wait_for_timeout(100)
        A.evaluate("DOC.push({kind: 'h', lv: 1, text: 'Capítulo 2'}, {kind: 'h', lv: 2, text: '2.3 Memoria'})")
        A.fill('#loc', '45'); A.click('#list .it[data-id=p1] .itx'); A.wait_for_timeout(300)
        cc = "DOC.filter(x => x.kind === 'cc' && x.tag !== 'gp:bib').map(x => x.text)"
        eq('insertar: (Autor, año, p.)', A.evaluate(cc), ['(García y López, 2021, p. 45)'])
        eq('la página se vacía tras insertar', A.input_value('#loc'), '')
        A.check('input[name=mode][value=n]'); A.click('#list .it[data-id=p2] .itx'); A.wait_for_timeout(300)
        eq('forma narrativa: Autor (año)', A.evaluate(cc)[1], 'López (2019)')
        A.check('input[name=mode][value=p]'); A.click('#list .it[data-id=p1] .add'); A.wait_for_timeout(100)
        eq('＋ añade al grupo', A.evaluate("!$('#grp').hidden && $('#grp').textContent.includes('Insertar grupo (1)')"), True)
        A.click('#list .it[data-id=p2] .itx'); A.wait_for_timeout(300)
        eq('grupo: en orden alfabético, separado por punto y coma', A.evaluate(cc)[2], '(García y López, 2021; López, 2019)')
        A.check('input[name=mode][value=y]'); A.click('#list .it[data-id=p3] .itx'); A.wait_for_timeout(300); A.check('input[name=mode][value=p]')
        eq('solo año (ya con la letra: Carga… va antes que Memoria… por el título)', A.evaluate(cc)[3], '(2021a)')
        A.evaluate("updateAll()"); A.wait_for_timeout(300)
        eq('actualizar: mismo autor y año → 2021a y 2021b (por el título, APA) en todas las citas', A.evaluate(cc), ['(García y López, 2021b, p. 45)', 'López (2019)', '(García y López, 2021b; López, 2019)', '(2021a)'])
        A.click('.tabs button[data-tab=doc]'); A.click('#bBib'); A.wait_for_timeout(300)
        bib = A.evaluate("DOC.find(x => x.tag === 'gp:bib')?.text || ''")
        eq('bibliografía: título y las 3 obras en orden', [bib.startswith('Referencias'), bib.index('Atención') > bib.index('Memoria') > 0, bib.index('Carga') < bib.index('Memoria'), '2021a' in bib and '2021b' in bib], [True, True, True, True])
        eq('la bibliografía lleva sangría francesa', A.evaluate("DOC.find(x => x.tag === 'gp:bib').html.includes('text-indent:-36pt')"), True)
        A.click('.tabs button[data-tab=cfg]'); A.select_option('#cSty', 'ieee'); A.wait_for_timeout(400)
        eq('cambiar a IEEE: números por orden de primera cita', A.evaluate(cc), ['[1, p. 45]', '[2]', '[1], [2]', '[3]'])
        eq('IEEE: bibliografía numerada', A.evaluate("/^\\[1\\]/.test(DOC.find(x => x.tag === 'gp:bib').text.replace(/^Referencias/, ''))"), True)
        eq('el estilo se guarda en el documento', A.evaluate("DOCSET.gp_style"), 'ieee')
        A.select_option('#cSty', 'apa'); A.wait_for_timeout(300)
        A.evaluate("db.papers.find(p => p.id === 'p2').authors = ['Lozano, Marta']; GPW.lib = new Map(db.papers.map(p => [p.id, p])); updateAll()"); A.wait_for_timeout(300)
        eq('un cambio en GPapers llega al documento al actualizar', A.evaluate(cc)[1], 'Lozano (2019)')
        eq('las citas viajan en el documento', A.evaluate("[Object.keys(DOCSET.gpc).length, !!DOCSET.gp_doc]"), [4, True])
        # ---- v40.16: subrayados, documento e informe
        A.evaluate("DOC.push({kind: 'h', lv: 1, text: 'Capítulo 3'})")
        A.click('.tabs button[data-tab=hl]'); A.wait_for_timeout(200)
        eq('subrayados: solo papers con subrayados, en orden de página', [A.evaluate("[...$('#hlP').options].map(o => o.value)"), A.evaluate("[...document.querySelectorAll('#hlList .hl')].map(e => e.dataset.a)")], [['p2'], ['a2', 'a1']])
        A.click('#hlList .hl[data-a=a1]'); A.wait_for_timeout(300)
        eq('subrayado: el texto entre comillas y detrás su cita con la página', A.evaluate("[DOC[DOC.length - 2].text, DOC[DOC.length - 1].text]"), ['«La atención cae a los veinte minutos» ', '(Lozano, 2019, p. 5)'])
        eq('el subrayado usado queda marcado', A.evaluate("$('#hlList .hl[data-a=a1]').classList.contains('used')"), True)
        A.click('.tabs button[data-tab=doc]'); A.wait_for_timeout(300)
        d = A.evaluate("$('#docInfo').textContent")
        eq('documento: cuántos, cuántas veces, dónde y avisos', ['3 papers citados · 5 citas' in d, 'Lozano (2019) · 3 veces' in d and 'García y López (2021a)' in d, 'Capítulo 2 › 2.3 Memoria, p. 45' in d, 'Capítulo 3, p. 5' in d, 'Retractado' in d], [True, True, True, True, True])
        A.select_option('#dSec', 's1'); A.wait_for_timeout(300)
        eq('sin citar de una sección: todos citados', A.evaluate("$('#docInfo').textContent.includes('Todos los de esa sección están citados')"), True)
        r = A.evaluate("""(async () => { const UP = []; GPW.tok = 't'; GPW.files = []; window.syLs = async () => []; window.syUpload = async (tok, id, name, body, type) => { UP.push([id, name, JSON.parse(body)]); return {id: 'W1'}; };
          await docReport(); await docReport(); const j = UP[0][2]; return [UP.length, UP[0][1] === 'gpapers-word-' + DOCSET.gp_doc + '.json', j.kind, j.cites.p2.n, j.cites.p1.at, j.cites.p2.locs]; })()""")
        eq('informe a Drive: un archivo por documento, sin subir dos veces lo mismo', r, [1, True, 'word', 3, ['Capítulo 2 › 2.3 Memoria'], ['5']])
        if SHOTS: A.screenshot(path=SHOTS + '/word_documento.png')
        if SHOTS: A.click('.tabs button[data-tab=cite]'); A.screenshot(path=SHOTS + '/word_citar.png')
        A.evaluate("window.confirm = () => true"); A.click('.tabs button[data-tab=cfg]'); A.click('#bUnlink'); A.wait_for_timeout(300)
        eq('quitar el complemento: sin controles y el texto se queda', A.evaluate("[DOC.filter(x => x.kind === 'cc').length, DOC.filter(x => x.kind === 'text').length]"), [0, 7])
        # ---- v40.19: Enter, lo seleccionado, solo en la bibliografía, avisos y @claves
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}"); A.click('.tabs button[data-tab=cite]')
        A.fill('#q', 'atención'); A.press('#q', 'Enter'); A.wait_for_timeout(300)
        eq('Enter en el buscador inserta el primero', A.evaluate(cc), ['(Lozano, 2019)'])
        A.fill('#q', ''); A.press('#q', 'ArrowDown')
        eq('flecha abajo pasa a la lista', A.evaluate("document.activeElement.classList.contains('it')"), True)
        A.evaluate("db.papers.push(NEWF({id: 'p4', title: 'Lectura profunda en pantallas', authors: ['Wolf, Maryanne'], year: '2018', type: 'libro', venue: 'Deusto', sectionIds: [], tagIds: [], notes: [], cites: {}, authors: ['Wolf, Maryanne']})); GPW.lib = new Map(db.papers.map(p => [p.id, p])); drawCite()")
        A.click('#list .it[data-id=p4] [data-nc]'); A.wait_for_timeout(300)
        eq('📚 la pone en la bibliografía sin cita', [A.evaluate("DOCSET.gpn"), A.evaluate("$('#list .it[data-id=p4] .nc').classList.contains('on')")], [['p4'], True])
        A.click('.tabs button[data-tab=doc]'); A.click('#bBib'); A.wait_for_timeout(300)
        bib = A.evaluate("DOC.find(x => x.tag === 'gp:bib').text")
        eq('la bibliografía lleva la citada y la de solo bibliografía', ['Lozano' in bib, 'Wolf' in bib, 'García' in bib], [True, True, False])
        d = A.evaluate("$('#docInfo').textContent")
        eq('documento: «Solo en la bibliografía» y sin aviso por ella', ['Solo en la bibliografía' in d, 'sin cita en el texto:' in d.replace('(a propósito, sin cita en el texto):', '')], [True, False])
        A.evaluate("DOCSET.gpn = []; DOC.push({kind: 'h', lv: 1, text: 'Referencias'}, {kind: 'p', text: 'Pérez, J. (2020). Un libro que no está en la biblioteca de nadie. Editorial.'}, {kind: 'p', text: 'García, A., y López, L. (2021). Carga cognitiva en el aula. Pirámide.'}); drawDoc()"); A.wait_for_timeout(300)
        d = A.evaluate("$('#docInfo').textContent")
        eq('aviso: obras en la bibliografía sin cita en el texto (la de GPapers y la escrita a mano)', ['sin cita en el texto: Wolf (2018), García (2021)' in d, '1 referencia escrita a mano no está en GPapers' in d], [True, True])
        A.click('#docInfo .warn a[data-cite=p3]'); A.wait_for_timeout(300); A.evaluate("drawDoc()"); A.wait_for_timeout(300)
        eq('clic en el aviso la cita y deja de avisar', ['García (2021)' in A.evaluate("$('#docInfo .warn')?.textContent || ''"), A.evaluate(cc)[-1]], [False, '(García y López, 2021)'])
        A.evaluate("window.SELPARA = 'Wolf, M. (2018). Lectura profunda en pantallas. Deusto.'"); A.click('.tabs button[data-tab=cite]'); A.click('#bSel'); A.wait_for_timeout(300)
        eq('⤵ lo seleccionado (una entrada de la bibliografía) encuentra su paper', [A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id)"), A.evaluate("!$('#onlyBar').hidden")], [['p4'], True])
        A.click('#list .it[data-id=p4] .itx'); A.wait_for_timeout(300)
        eq('al citarlo vuelve a toda la lista', [A.evaluate(cc)[-1], A.evaluate("document.querySelectorAll('#list .it').length")], ['(Wolf, 2018)', 4])
        A.check('#fDoc'); A.wait_for_timeout(300)
        eq('solo los de este documento', A.evaluate("[...document.querySelectorAll('#list .it')].map(e => e.dataset.id).sort()"), ['p2', 'p3', 'p4'])
        A.uncheck('#fDoc'); A.wait_for_timeout(100)
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}; DOC.push({kind: 'text', text: 'Como dice @garcia2021carga, y también [@lozano2019, p. 12; @garcia2021memoria] y [-@lozano2019]; escribe a ana@uni.es o a @nadie99.'})")
        A.click('.tabs button[data-tab=doc]'); A.click('#bKeys'); A.wait_for_timeout(500)
        eq('@claves → citas: narrativa, grupo con página y solo año; lo demás no se toca', [A.evaluate(cc), A.evaluate("DOC.filter(x => x.kind === 'text').map(x => x.text).join('|')")],
           [['García y López (2021a)', '(García y López, 2021b; Lozano, 2019, p. 12)', '(2019)'], 'Como dice |, y también | y |; escribe a ana@uni.es o a @nadie99.'])
        eq('avisa de las claves que no encuentra', A.evaluate("$('#toast').textContent"), '3 claves convertidas en cita. Sin encontrar: @nadie99.')
        # ---- v40.20: sugerencias al escribir @, atajos y ventana de búsqueda
        eq('atajos registrados', A.evaluate("Object.keys(window.ACT || {}).sort()"), ['gpBuscar', 'gpPanel', 'gpPdf', 'gpSug1', 'gpSug2', 'gpSug3', 'gpSug4', 'gpSug5'])
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}; window.CUR = {kind: 'text', text: 'Como señala @gar'}; DOC.push(CUR); sugCheck()"); A.wait_for_timeout(300)
        eq('al escribir @gar el panel sugiere los García', [A.evaluate("!$('#sug').hidden"), A.evaluate("SUG.L.map(p => p.id).sort()")], [True, ['p1', 'p3']])
        A.evaluate("CUR.text = 'Como señala @garcia2021mem'; sugCheck()"); A.wait_for_timeout(300)
        eq('con más letras, solo uno', A.evaluate("SUG.L.map(p => p.id)"), ['p1'])
        A.evaluate("ACT.gpSug1()"); A.wait_for_timeout(400)
        eq('el atajo 1 cambia «@garcia2021mem» por la cita', [A.evaluate(cc), A.evaluate("DOC.filter(x => x.kind === 'text').map(x => x.text).join('|')"), A.evaluate("$('#sug').hidden")], [['(García y López, 2021)'], 'Como señala |', True])
        A.evaluate("CUR.text = ', como en [-@loz'; sugCheck()"); A.wait_for_timeout(300)
        A.click('#sug .sg[data-sg="0"]'); A.wait_for_timeout(400)
        eq('clic en la sugerencia; con [-@ va solo el año y se lleva el corchete', [A.evaluate(cc)[-1], A.evaluate("DOC.filter(x => x.kind === 'text').map(x => x.text).join('|')")], ['(2019)', 'Como señala |, como en |'])
        A.evaluate("CUR.text = 'sin arroba'; sugCheck()"); A.wait_for_timeout(300)
        eq('sin @ no sugiere nada', A.evaluate("$('#sug').hidden"), True)
        A.evaluate("idb('readwrite', st => st.put({w: {...db, papers: db.papers}, idx: GPW.idx, at: ''}, 'gpw-lib:main'))"); A.wait_for_timeout(200)
        A.evaluate("ACT.gpBuscar()"); A.wait_for_timeout(200)
        eq('el atajo abre la ventana de búsqueda', A.evaluate("DLG.url.includes('buscar.html?pj=main&st=apa')"), True)
        Bp = c.new_page(); Bp.on('pageerror', lambda e: errs.append(str(e)))
        Bp.goto(f'http://localhost:{PORT}/word/buscar.html?pj=main&st=apa&m=p'); Bp.wait_for_timeout(800)
        eq('ventana: lee la biblioteca guardada', Bp.evaluate("document.querySelectorAll('#list .it').length"), 4)
        Bp.keyboard.type('wolf, 12'); Bp.wait_for_timeout(100); Bp.keyboard.press('Enter'); Bp.wait_for_timeout(100)
        eq('ventana: escribir con «, página» y Enter devuelve la cita', Bp.evaluate("JSON.parse(MSG[0])"), {'ids': ['p4'], 'locs': ['12'], 'm': 'p'})
        Bp.fill('#q', 'lozano'); Bp.keyboard.press('Shift+Enter'); Bp.keyboard.type('carga'); Bp.keyboard.press('Tab'); Bp.keyboard.press('Enter'); Bp.wait_for_timeout(100)
        eq('ventana: grupo con Mayús+Enter y Tab cambia la forma', Bp.evaluate("JSON.parse(MSG[1])"), {'ids': ['p2', 'p3'], 'locs': ['', ''], 'm': 'n'})
        Bp.close()
        A.evaluate("""DLG.h({message: JSON.stringify({ids: ['p4'], locs: ['12'], m: 'p'})})"""); A.wait_for_timeout(400)
        eq('el panel inserta lo que devuelve la ventana y la cierra', [A.evaluate(cc)[-1], A.evaluate("DLG.closed")], ['(Wolf, 2018, p. 12)', True])
        # ---- v40.21: PDF, revisar, notas, tabla, notas al pie, esquema y progreso
        A.evaluate("window.OPEN = []; window.open = u => OPEN.push(u)")
        u = A.evaluate("OPEN.length = 0, openPdf('p2', '45')")
        eq('📄 abre GPapers con el PDF en la página citada', [u.split('?')[0].endswith('/index.html'), A.evaluate("JSON.parse(new URL(OPEN[0]).searchParams.get('vw'))")], [True, {'pj': 'main', 'kind': 'paper', 'id': 'p2', 'n': 1, 'pg': 45}])
        eq('sin PDF, avisa', [A.evaluate("openPdf('p1', '3')"), A.evaluate("OPEN.length")], [None, 1])
        A.evaluate("window.CURCC = DOC.find(x => x.kind === 'cc' && DOCSET.gpc[x.tag.slice(3)]?.ids[0] === 'p4'); pdfAtCursor()")
        eq('la cita del cursor: sin PDF en ese paper', A.evaluate("OPEN.length"), 1)
        A.evaluate("db.papers.find(p => p.id === 'p4').pdf = {name: 'w.pdf', ann: []}; pdfAtCursor()")
        eq('la cita del cursor abre su PDF en su página', A.evaluate("JSON.parse(new URL(OPEN[1]).searchParams.get('vw')).pg"), 12)
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}; DOC.push({kind: 'text', text: 'Dice «la memoria es limitada» '})")
        A.evaluate("insertCite(['p2'], [''], 'p')"); A.wait_for_timeout(200)
        A.evaluate("insertCite(['p1'], ['3'], 'p')"); A.wait_for_timeout(200)
        A.evaluate("DOC.push({kind: 'text', text: ' y falta @foo1 por convertir.'})")
        r = A.evaluate("review()"); A.wait_for_timeout(300)
        eq('revisar: cita literal sin página, sin DOI, retractado, falta bibliografía y @claves', [any(x.startswith('Cita literal (entre comillas) sin página: Lozano (2019)') for x in r), any('Artículo sin DOI' in x and 'García y López (2021)' in x for x in r), any(x.startswith('Retractado') for x in r), 'Falta la bibliografía: pulsa «Insertar bibliografía».' in r, any('@foo1' in x for x in r)], [True, True, True, True, True])
        A.evaluate("insertBib()"); A.wait_for_timeout(300); r = A.evaluate("review()"); A.wait_for_timeout(200)
        eq('con la bibliografía al día no avisa de ella', any('bibliograf' in x for x in r), False)
        A.evaluate("insertCite(['p3'], ['8'], 'p')"); A.wait_for_timeout(300); r = A.evaluate("review()"); A.wait_for_timeout(200)
        eq('tras citar otro, la bibliografía ya no está al día', 'La bibliografía no está al día: pulsa «Actualizar todo».' in r, True)
        eq('la revisión sale en Documento', A.evaluate("$('#docInfo .warn').textContent.includes('Revisión')"), True)
        A.evaluate("const q = db.papers.find(p => p.id === 'p3'); q.notes = [{id: 'n1', sectionId: 's1', content: '**Idea** central del libro.'}]; q.general = ''; GPW.lib = new Map(db.papers.map(p => [p.id, p])); GPW.hlPid = 'p3'; DOC.length = 0; DOCSET.gpc = {}")
        A.click('.tabs button[data-tab=hl]'); A.wait_for_timeout(200)
        eq('Subrayados y notas: salen los papers con notas', A.evaluate("[...$('#hlP').options].map(o => o.value).includes('p3')"), True)
        A.click('#hlList .nt[data-nt=n1]'); A.wait_for_timeout(300)
        eq('una nota entra como borrador con su cita', [A.evaluate("DOC[0].text"), A.evaluate(cc)], ['Idea central del libro ', ['(García y López, 2021)']])
        r = A.evaluate("""(async () => { const UP = []; GPW.tok = 't'; window.syUpload = async (tok, id, name, body) => { UP.push([id, name, JSON.parse(body)]); return {id: 'N1'}; }; window.SELTEXT = 'Esto lo escribí en Word'; await sendNote(); return [UP[0][0], /^gpapers-word-n-.+\\.json$/.test(UP[0][1]), UP[0][2].kind, UP[0][2].pid, UP[0][2].text]; })()""")
        eq('lo seleccionado va a Drive como nota del paper', r, [None, True, 'wordnote', 'p3', 'Esto lo escribí en Word'])
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}"); A.click('.tabs button[data-tab=doc]'); A.wait_for_timeout(300)
        A.click('#docInfo .tbf:not(.tyf) summary'); A.select_option('#tbSrc', 's:s1'); A.click('#bTbl'); A.wait_for_timeout(400)
        t = A.evaluate("DOC.find(x => x.kind === 'table')")
        eq('tabla de síntesis: cabecera, filas y citas vivas', [t['V'][0], [r[1] for r in t['V'][1:]], [r[2] for r in t['V'][1:]], A.evaluate(cc)], [['Autor (año)', 'Revista o editorial', 'Notas de la sección'], ['Pirámide', 'Revista de Psicología'], ['Idea central del libro.', ''], ['García y López (2021a)', 'García y López (2021b)']])
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}; window.REQ = {'WordApi 1.5': true}"); A.click('.tabs button[data-tab=cfg]'); A.select_option('#cSty', 'chicago_nb'); A.wait_for_timeout(300)
        eq('Chicago notas: «notas al pie» se marca solo', A.evaluate("$('#cFn').checked"), True)
        A.evaluate("insertCite(['p2'], ['5'], 'p')"); A.wait_for_timeout(200); A.evaluate("insertCite(['p2'], ['7'], 'p')"); A.wait_for_timeout(200); A.evaluate("updateAll()"); A.wait_for_timeout(300)
        fnn = A.evaluate("DOC.filter(x => x.fnote).map(x => x.text)")
        eq('notas al pie: completa la primera vez, abreviada después', [len(fnn), fnn[0].startswith('Marta Lozano') and fnn[0].endswith('5.'), len(fnn[1]) < len(fnn[0]) and fnn[1].endswith('7.')], [2, True, True])
        A.evaluate("window.REQ = {}; DOCSET.gp_fn = null"); A.select_option('#cSty', 'apa'); A.wait_for_timeout(300)
        A.evaluate("DOC.length = 0; DOCSET.gpc = {}; DOCSET.gp_goal = 10; DOCSET.gp_day = {d: today(), w0: 0}; insertOutline()"); A.wait_for_timeout(300)
        eq('▤ un título 1 por sección', A.evaluate("DOC.filter(x => x.kind === 'h').map(x => [x.lv, x.text])"), [[1, 'Capítulo 2']])
        A.evaluate("DOC.push({kind: 'text', text: 'Uno dos tres cuatro cinco seis '}); insertCite(['p1'], [''], 'p')"); A.wait_for_timeout(300)
        A.click('.tabs button[data-tab=doc]'); A.wait_for_timeout(400)
        d = A.evaluate("$('#docInfo').textContent")
        eq('por capítulo: palabras y lo que falta de su sección; progreso del día', ['Capítulo 2 · 10 palabras' in d, 'faltan por citar García (2021)' in d, 'Hoy: 10 palabras de 10' in d, A.evaluate("$('#docInfo .prog i').style.width")], [True, True, True, '100%'])
        # ---- v40.23: exportar a Typst (lector en Rust → word/conversor.wasm) con un .docx de prueba (pruebas/hacer_docx_typst.py)
        import base64, zipfile, io, shutil
        DX = base64.b64encode((folder / 'pruebas' / 'prueba_typst.docx').read_bytes()).decode()
        A.evaluate("""DX => { const b = Uint8Array.from(atob(DX), c => c.charCodeAt(0)); Office.FileType = {Compressed: 'compressed'};
          Office.context.document.getFileAsync = (t, o, cb) => { const n = 3, sz = Math.ceil(b.length / n); cb({status: 'succeeded', value: {sliceCount: n, getSliceAsync: (i, cb2) => cb2({status: 'succeeded', value: {data: [...b.slice(i * sz, (i + 1) * sz)]}}), closeAsync() {}}}); };
          window.ZIPS = []; const co = URL.createObjectURL; URL.createObjectURL = o => { if (o instanceof Blob && o.type === 'application/zip') ZIPS.push(o); return co(o); };
          DOC.length = 0; DOCSET.gpc = {c1: {ids: ['p1'], locs: ['45'], m: 'p'}, c2: {ids: ['p2'], locs: [''], m: 'n'}, c3: {ids: ['p1', 'p2'], locs: ['', ''], m: 'p'}, c4: {ids: ['p2'], locs: [''], m: 'y'}}; DOCSET.gpn = [];
          for (const c of ['c1', 'c2', 'c3', 'c4']) DOC.push({kind: 'cc', tag: 'gp:' + c, text: c});
          window.TYUP = []; GPW.tok = 't'; GPW.files = []; window.syLs = async () => []; window.syUpload = async (tok, id, name, body) => { TYUP.push([id, name, JSON.parse(body)]); return {id: 'T1'}; }; }""", DX)
        A.click('.tabs button[data-tab=doc]'); A.wait_for_timeout(300); A.click('#tyBox summary'); A.select_option('#tyPl', 'tesis'); A.click('#bTyp'); A.wait_for_timeout(1500)
        zb = bytes(A.evaluate("ZIPS.length ? ZIPS[0].arrayBuffer().then(b => [...new Uint8Array(b)]) : []"))
        Z = zipfile.ZipFile(io.BytesIO(zb)) if zb else None
        names = sorted(Z.namelist()) if Z else []
        eq('Typst: el zip lleva main.typ, plantilla, refs.bib y la imagen', [len(names) == 5, any(x.endswith('/main.typ') for x in names), any(x.endswith('/plantilla.typ') for x in names), any(x.endswith('/refs.bib') for x in names), any(x.endswith('.png') for x in names)], [True] * 5)
        mt = Z.read([x for x in names if x.endswith('/main.typ')][0]).decode() if Z else ''
        rb = Z.read([x for x in names if x.endswith('/refs.bib')][0]).decode() if Z else ''
        ks = A.evaluate("DOCSET.gpk || {}")
        eq('Typst: plantilla tesis, títulos, citas con las claves del .bib y bibliografía', ['#import "plantilla.typ": tesis' in mt, '= Introducción' in mt, ('@' + ks.get('p1', '?') + '[p. 45]') in mt, ('@' + ks.get('p1', '?')) in rb.replace('{', '@', 1) or ('{' + ks.get('p1', '?') + ',') in rb, '#bibliography("refs.bib"' in mt, 'style: "apa"' in mt], [True] * 6)
        eq('Typst: las claves quedan guardadas en el documento', sorted(ks.keys()), ['p1', 'p2'])
        u = A.evaluate("TYUP.filter(x => x[2].kind === 'typst')")
        eq('Typst: el .bib, las claves y los papers van a la carpeta privada de Drive', [len(u), u and u[0][1].startswith('gpapers-typst-'), u and u[0][2]['keys'] == ks, u and sorted(u[0][2]['ids']), u and u[0][2]['bib'] == rb.rstrip('\n') + '' or u and u[0][2]['bib'].strip() == rb.strip()], [1, True, True, ['p1', 'p2'], True])
        eq('Typst: el zip lleva LEEME.txt con typst.app y VS Code', [any(x.endswith('/LEEME.txt') for x in names)] + (lambda t: ['typst.app' in t, 'VS Code' in t])(Z.read([x for x in names if x.endswith('/LEEME.txt')][0]).decode() if Z else ''), [True, True, True])
        A.evaluate("db.papers.find(p => p.id === 'p1').key = ''; ZIPS.length = 0"); A.click('#bTyp'); A.wait_for_timeout(1500)
        eq('Typst: al exportar otra vez se mantienen las claves y se sustituye el mismo archivo de Drive', A.evaluate("[JSON.stringify(TYUP.filter(x => x[2].kind === 'typst').at(-1)[2].keys) === JSON.stringify(DOCSET.gpk), TYUP.filter(x => x[2].kind === 'typst').every((x, i) => i === 0 || x[0] === 'T1')].every(Boolean)") and A.evaluate("DOCSET.gpk") == ks, True)
        r = A.evaluate("""(async () => { const n0 = TYUP.filter(x => x[2].kind === 'typst').length; GPW.repSig = null; DOCSET.gpc.c5 = {ids: ['p3'], locs: [''], m: 'p'}; DOC.push({kind: 'cc', tag: 'gp:c5', text: 'c5'}); await docReport();
          const u = TYUP.filter(x => x[2].kind === 'typst').at(-1)[2]; await docReport(); return [TYUP.filter(x => x[2].kind === 'typst').length - n0 >= 1, u.ids.sort(), !!DOCSET.gpk.p3, u.keys.p1 === DOCSET.gpk.p1, TYUP.filter(x => x[2].kind === 'typst').at(-1)[2] === u || TYUP.filter(x => x[2].kind === 'typst').length]; })()""")
        eq('en vivo: tras citar otro, el .bib de Drive y las claves del documento se ponen al día solos', r[:4], [True, ['p1', 'p2', 'p3'], True, True])
        r = A.evaluate("""(async () => { const n0 = TYUP.length; await docReport(); return TYUP.length - n0; })()""")
        eq('en vivo: sin cambios no vuelve a subir', r, 0)
        r = A.evaluate("""(async () => { DOCSET.gpk = null; GPW.tySig = null; const n0 = TYUP.length; await docReport(); const sin = TYUP.length - n0; $('#bTyV').click(); await new Promise(r => setTimeout(r, 500)); return [sin, TYUP.length - n0, !!DOCSET.gpk?.p1]; })()""")
        eq('un documento que no usa Typst no sube nada; «🔗 En vivo con Typst» lo activa', r, [0, 1, True])
        TY = shutil.which('typst') or ('/tmp/typst/typst-x86_64-unknown-linux-musl/typst' if os.path.exists('/tmp/typst/typst-x86_64-unknown-linux-musl/typst') else None)
        if TY and Z:
            import tempfile
            with tempfile.TemporaryDirectory() as td:
                Z.extractall(td); m = [x for x in names if x.endswith('/main.typ')][0]
                r = subprocess.run([TY, 'compile', os.path.join(td, m)], capture_output=True, text=True)
                eq('Typst: main.typ compila', [r.returncode, r.stderr.strip()[:300]], [0, ''])
        # ---- v40.26: exportar a LaTeX con el mismo lector
        A.evaluate("ZIPS.length = 0"); A.click('#txBox summary'); A.select_option('#txPl', 'articulo'); A.click('#bTex'); A.wait_for_timeout(1500)
        zb = bytes(A.evaluate("ZIPS.length ? ZIPS[0].arrayBuffer().then(b => [...new Uint8Array(b)]) : []"))
        ZL = zipfile.ZipFile(io.BytesIO(zb)) if zb else None
        nl = sorted(ZL.namelist()) if ZL else []
        eq('LaTeX: el zip lleva main.tex, refs.bib, LEEME.txt y la imagen', [len(nl), any(x.endswith('/main.tex') for x in nl), any(x.endswith('/refs.bib') for x in nl), any(x.endswith('/LEEME.txt') for x in nl), any(x.endswith('.png') for x in nl)], [4, True, True, True, True])
        tx = ZL.read([x for x in nl if x.endswith('/main.tex')][0]).decode() if ZL else ''
        ks = A.evaluate("DOCSET.gpk || {}")
        eq('LaTeX: clase article, biblatex APA, secciones, citas con las claves y bibliografía', ['\\documentclass[12pt,a4paper]{article}' in tx, '\\usepackage[style=apa,backend=biber]{biblatex}' in tx, '\\section{Introducción}' in tx, ('\\parencite[45]{' + ks.get('p1', '?') + '}') in tx, ('\\textcite{' + ks.get('p2', '?') + '}') in tx, '\\printbibliography' in tx, '\\includegraphics' in tx], [True] * 7)
        A.select_option('#txCit', 'texto'); A.evaluate("ZIPS.length = 0"); A.click('#bTex'); A.wait_for_timeout(1500)
        zb = bytes(A.evaluate("ZIPS.length ? ZIPS[0].arrayBuffer().then(b => [...new Uint8Array(b)]) : []"))
        ZT = zipfile.ZipFile(io.BytesIO(zb)) if zb else None
        tt = ZT.read([x for x in ZT.namelist() if x.endswith('/main.tex')][0]).decode() if ZT else ''
        eq('LaTeX con «Igual que en Word»: sin biblatex ni refs.bib', ['biblatex' in tt, any(x.endswith('/refs.bib') for x in (ZT.namelist() if ZT else [])), 'c1' in tt or '\\parencite' not in tt], [False, False, True])
        if shutil.which('pdflatex') and shutil.which('biber') and ZL:
            import tempfile
            with tempfile.TemporaryDirectory() as td:
                ZL.extractall(td); d = os.path.dirname(os.path.join(td, [x for x in nl if x.endswith('/main.tex')][0]))
                rs = [subprocess.run(c, cwd=d, capture_output=True, text=True).returncode for c in (['pdflatex', '-interaction=nonstopmode', 'main.tex'], ['biber', 'main'], ['pdflatex', '-interaction=nonstopmode', 'main.tex'])]
                eq('LaTeX: main.tex compila con pdfLaTeX y Biber', rs, [0, 0, 0])
    finally:
        srv.terminate()
    eq('sin errores', [e for e in errs], [])
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

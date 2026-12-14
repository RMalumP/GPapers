# v40.11 a v40.17: «Copiar como cita» papers citados , borrador en Word, .bib en Drive y «Citado en Word» (js/citar.js): subrayados del visor y notas del paper, en los cuatro formatos; el archivo solo se carga al usarlo.
# v40.25: zip de GPapers para Typst. v40.24: refs.bib de Typst rehecho y escrito en la carpeta elegida.
# Uso: python3 pruebas/prueba_citar.py .   (SHOTS=carpeta guarda capturas)
import sys, json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
n = fail = 0
def eq(name, got, want):
    global n, fail
    n += 1
    if got != want:
        fail += 1; print('FALLA', name, '\n  got :', json.dumps(got, ensure_ascii=False), '\n  want:', json.dumps(want, ensure_ascii=False))
LONG = ' '.join(['palabra'] * 45)
PAPER = "(id, t, o = {}) => NEWF({id, title: t, authors: ['García, Ana', 'López, Luis'], year: 2021, venue: 'Revista', type: 'articulo', doi: '', url: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], reading: 'leyendo', rating: 0, sectionIds: ['s1'], history: [], ...o})"
FILE = "(async () => new File([await (await fetch('pruebas/prueba.pdf')).blob()], 'prueba.pdf', {type: 'application/pdf'}))()"
PORT = 8823
SHOTS = os.environ.get('SHOTS')
CAP = "window.CLIP = []; window.clipHtml = async (h, t) => { CLIP.push(['html', h, t]); }; window.clipText = async t => { CLIP.push(['text', t]); }; 0"
with sync_playwright() as pw:
    kw = {'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}
    b = pw.chromium.launch(**kw); errs = []; b.on('disconnected', lambda *_: print('DIAG navegador desconectado', flush=True))
    srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORT), '-d', str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        def device(mobile=False):
            c = b.new_context(**pw.devices['Pixel 7'], service_workers='block') if mobile else b.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block', device_scale_factor=2 if SHOTS else 1)
            p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('crash', lambda *_: print('DIAG pagina caida', flush=True)); p.on('close', lambda *_: print('DIAG pagina cerrada', flush=True)); p.on('console', lambda m: print('DIAG', m.text, flush=True) if m.text.startswith('[paso]') else None); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None); p.add_init_script("window.ASK_AUTO = 'accept'")
            p.goto(f'http://localhost:{PORT}/index.html'); p.wait_for_timeout(1000); p.evaluate(f"window.P = {PAPER}; 0")
            p.evaluate(f"""(async () => {{ db.settings.pdfTab = 'app'; db.settings.mainStyle = 'apa'; db.papers.length = 0; db.sections.length = 0; db.sections.push({{id: 's1', name: 'Método', color: '#2457c5', tagIds: []}});
              db.papers.push(P('p1', 'Memoria de trabajo y aprendizaje', {{pdf: {{name: 'prueba.pdf', ann: [{{id: 'a1', k: 'hl', p: 0, q: [72, 700, 300, 712], c: '#ffd400', t: 'La memoria de trabajo limita\\nel aprendizaje', at: '', up: ''}}]}},
                notes: [{{id: 'n1', sectionId: 's1', content: '«Una frase citada» (p. 12)\\n\\nMi comentario'}}, {{id: 'n2', sectionId: 's1', content: 'Idea *propia* sobre el tema'}}, {{id: 'n3', sectionId: 's1', content: '«{LONG}» (p. 3)'}}]}}));
              PDF_FILES.set('p1', await {FILE}); markDirty(); render(); }})()""")
            p.evaluate(CAP); return c, p
        c, A = device()
        eq('js/citar.js no se carga al abrir la app', A.evaluate("[typeof citarBuild, !!document.querySelector('script[src=\"js/citar.js\"]')]"), ['undefined', False])
        eq('formato por defecto: Word', A.evaluate("db.settings.citeFmt"), 'word')
        # ---- notas de la ficha
        A.evaluate("openPaper('p1')"); A.wait_for_timeout(300)
        A.evaluate("copyAsCite('note', 0)"); A.wait_for_timeout(500)
        eq('se carga al usarlo', A.evaluate("typeof citarBuild"), 'function')
        eq('nota del visor («…» (p. 12)): cita textual con su página (Word)', A.evaluate("[CLIP[0][0], CLIP[0][2]]"), ['html', '«Una frase citada» (García y López, 2021, p. 12)'])
        A.evaluate("copyAsCite('note', 1)"); A.wait_for_timeout(200)
        eq('nota propia: paráfrasis sin comillas y con cursiva real', A.evaluate("[CLIP[1][2], CLIP[1][1].includes('<i>propia</i>')]"), ['Idea propia sobre el tema (García y López, 2021)', True])
        A.evaluate("copyAsCite('note', 2)"); A.wait_for_timeout(200)
        eq('APA: 40 palabras o más, en bloque con sangría, sin comillas y con la cita tras el punto', A.evaluate("[CLIP[2][1].includes('margin-left:1.27cm'), CLIP[2][2].startsWith('palabra'), CLIP[2][2].endsWith('palabra. (García y López, 2021, p. 3)')]"), [True, True, True])
        for fmt, want in [('tex', '«Una frase citada» \\cite[p.~12]{garcia2021memoria}'), ('typst', '«Una frase citada» @garcia2021memoria[p. 12]'), ('md', '«Una frase citada» [@garcia2021memoria, p. 12]')]:
            A.evaluate(f"db.settings.citeFmt = '{fmt}'; CLIP.length = 0; copyAsCite('note', 0)"); A.wait_for_timeout(200)
            eq(f'formato {fmt}', A.evaluate("CLIP[0]"), ['text', want])
        eq('la clave se fija en la biblioteca y en la ficha', A.evaluate("[db.papers[0].key, D.key]"), ['garcia2021memoria', 'garcia2021memoria'])
        A.evaluate("db.settings.mainStyle = 'mla'; db.settings.citeFmt = 'word'; CLIP.length = 0; copyAsCite('note', 0)"); A.wait_for_timeout(200)
        eq('MLA: autor y página', A.evaluate("/\\(García y López 12\\)$/.test(CLIP[0][2])"), True)
        A.evaluate("db.settings.mainStyle = 'apa'")
        eq('copiar como cita marca el paper como citado (y en la ficha abierta)', A.evaluate("[/^\\d{4}-\\d\\d-\\d\\d$/.test(db.papers[0].cited), D.cited === db.papers[0].cited]"), [True, True])
        A.evaluate("commit()"); A.wait_for_timeout(200)
        eq('al guardar la ficha la marca se queda', A.evaluate("!!db.papers[0].cited"), True)
        A.evaluate("openPaper('p1')"); A.wait_for_timeout(200)
        A.click('#dlg .nmore >> nth=0'); A.wait_for_timeout(200)
        eq('el menú ⋯ de la nota tiene «Copiar como cita»', A.evaluate("[...document.querySelectorAll('#ctx button')].some(b => b.textContent.includes('Copiar como cita'))"), True)
        A.keyboard.press('Escape'); A.evaluate("$('#dlg').close()"); A.wait_for_timeout(200)
        # ---- visor de PDF
        A.click('.card[data-id=p1] button[data-onclick*=pdfOpen]'); A.wait_for_timeout(1800)
        A.evaluate("vwPopOpen('a1')"); A.wait_for_timeout(200)
        eq('la ventanita del subrayado tiene «❝ Como cita»', A.is_visible('#vwPop button:has-text("Como cita")'), True)
        if SHOTS: A.screenshot(path=SHOTS + '/citar_pc.png')
        A.evaluate("CLIP.length = 0"); A.click('#vwPop button:has-text("Como cita")'); A.wait_for_timeout(300)
        eq('subrayado del PDF: texto en una línea, con la cita y la página', A.evaluate("CLIP[0] && CLIP[0][2]"), '«La memoria de trabajo limita el aprendizaje» (García y López, 2021, p. 1)')
        c.close()
        # ---- v40.12: citados
        c, A = device()
        A.evaluate("db.papers.push(P('p2', 'Otro paper', {})); db.papers.push(P('p3', 'Tercero', {})); db.papers[0].cited = '2026-12-01'; render()"); A.wait_for_timeout(200)
        eq('chips «❝ Citados» y «Sin citar» con sus números', A.evaluate("[...document.querySelectorAll('#readF .chip')].map(c => c.textContent.replace(/\\s+/g, ' ').trim()).filter(t => /Citados|Sin citar/.test(t))"), ['❝ Citados 1', 'Sin citar 2'])
        A.evaluate("citedF('si')"); A.wait_for_timeout(100)
        eq('filtro «Citados»', A.evaluate("visible().map(p => p.id)"), ['p1'])
        A.evaluate("citedF('no')"); A.wait_for_timeout(100)
        eq('filtro «Sin citar»', A.evaluate("visible().map(p => p.id).sort()"), ['p2', 'p3'])
        eq('sale en los filtros activos y se quita', A.evaluate("fClr('cited'); visible().length"), 3)
        eq('la tarjeta lleva la marca ❝', A.evaluate("[!!document.querySelector('.card[data-id=p1] .citd'), !!document.querySelector('.card[data-id=p2] .citd')]"), [True, False])
        A.evaluate("SEL.clear(); SEL.add('p2'); SEL.add('p3'); bulkCited(1, 1)"); A.wait_for_timeout(100)
        eq('selección: marcar como citados', A.evaluate("db.papers.map(p => !!p.cited)"), [True, True, True])
        A.evaluate("SEL.clear(); SEL.add('p3'); bulkCited(0, 1); SEL.clear(); render()"); A.wait_for_timeout(100)
        eq('selección: quitar la marca', A.evaluate("db.papers.map(p => !!p.cited)"), [True, True, False])
        A.evaluate("SEL.add('p1'); selMenu({clientX: 200, clientY: 200, preventDefault(){}, stopPropagation(){}})"); A.wait_for_timeout(200)
        eq('el panel de selección tiene «Citado en tu trabajo»', A.evaluate("$('#ctx').textContent.includes('Citado en tu trabajo')"), True)
        A.evaluate("ctxClose(); SEL.clear(); openEx()"); A.wait_for_timeout(300)
        eq('Exportar: opción «Solo los citados»', A.evaluate("[...document.querySelectorAll('select option')].some(o => o.value === 'cit' && o.textContent.includes('(2)'))"), True)
        A.evaluate("exsSet('cit')"); A.wait_for_timeout(200)
        eq('Exportar solo los citados', A.evaluate("exList().map(p => p.id).sort()"), ['p1', 'p2'])
        eq('JSON: la fecha se guarda; un valor raro se descarta', A.evaluate("[NEWF({cited: '2026-12-01'}).cited, 'cited' in NEWF({cited: true}), 'cited' in NEWF({})]"), ['2026-12-01', False, False])
        eq('sincronización: la marca de un dispositivo llega al otro', A.evaluate("""(() => { const b = {papers: [{id: 'x', title: 'T', authors: [], modified: '1'}], tags: [], sections: []};
          const l = JSON.parse(JSON.stringify(b)); l.papers[0].cited = '2026-12-02'; l.papers[0].modified = '2'; const r = JSON.parse(JSON.stringify(b));
          return syMerge(l, r, b).papers[0].cited; })()"""), '2026-12-02')
        # ---- v40.14: .bib en Drive
        r = A.evaluate("""(async () => { localStorage.setItem('gp-sync', JSON.stringify({fileScope: true})); db.settings.bibDrive = true; const UP = [];
          window.syVisFolder = async () => 'F1'; window.syBibUp = async (tok, id, folder, name, text) => { UP.push([id, folder, name, text]); return {id: 'B1'}; };
          await syBibVis('t'); await syBibVis('t'); const n1 = UP.length; db.papers[1].title = 'Otro paper cambiado'; await syBibVis('t');
          db.settings.bibDrive = false; await syBibVis('t');
          return [n1, UP.length, UP[0][1], UP[0][2], db.papers.every(p => !!p.key), UP[1][0], /@article\\{garcia2021memoria,/.test(UP[0][3])]; })()""")
        eq('.bib en Drive: sube una vez, no repite si no cambia, actualiza el mismo archivo, fija las claves y se apaga', r, [1, 2, 'F1', A.evaluate('bibVisName()'), True, 'B1', True])
        # ---- v40.17: lo que cuenta el complemento de Word
        r = A.evaluate("""(async () => { db.papers[2].cited && delete db.papers[2].cited; const F = [{id: 'w1', name: 'gpapers-word-abc.json', md5Checksum: 'x1'}, {id: 'w2', name: 'gpapers-p-otro-word-zz.json', md5Checksum: 'x2'}];
          window.syLs = async () => F; let gets = 0; window.syGet = async (tok, id) => { gets++; return {app: 'gpapers', kind: 'word', v: 1, doc: {id: 'abc', name: 'Tesis.docx'}, at: '2026-12-12T10:00:00Z', cites: {p1: {n: 4, at: ['Capítulo 2 › 2.3 Memoria', 'Capítulo 5'], locs: ['45', '46']}, p3: {n: 1, at: ['Capítulo 4'], locs: []}}}; };
          await wordCitesLoad('t'); await wordCitesLoad('t');
          return [gets, wcOf('p1').map(x => [x.doc, x.n, x.at.length]), !!db.papers[2].cited, wcOf('p2').length]; })()""")
        eq('Citado en Word: lee solo los archivos de este proyecto, una vez, y marca como citados', r, [1, [['Tesis.docx', 4, 2]], True, 0])
        A.wait_for_timeout(200)
        eq('la marca ❝ de la tarjeta lleva las veces que se cita en Word', A.evaluate("document.querySelector('.card[data-id=p1] .citd').textContent.trim()"), '❝ 4')
        A.evaluate("openPaper('p1'); tab = 'cite'; drawD()"); A.wait_for_timeout(300)
        t = A.evaluate("$('#dlg').textContent")
        eq('la ficha muestra «Citado en Word» con el documento, las veces y dónde', ['Citado en Word' in t, 'Tesis.docx' in t, '4 veces' in t, 'Capítulo 2 › 2.3 Memoria' in t, 'Páginas citadas: 45, 46' in t], [True, True, True, True, True])
        A.evaluate("$('#dlg').close()")
        r = A.evaluate("""(async () => { const F = [{id: 'w1', name: 'gpapers-word-abc.json', md5Checksum: 'x1'}, {id: 'n9', name: 'gpapers-word-n-zz9.json', md5Checksum: 'y'}, {id: 'n8', name: 'gpapers-p-otro-word-n-q.json', md5Checksum: 'y'}];
          window.syLs = async () => F; const DEL = []; window.syDel = async (tok, id) => DEL.push(id);
          window.syGet = async (tok, id) => id === 'n9' ? {app: 'gpapers', kind: 'wordnote', v: 1, id: 'zz9', pid: 'p2', text: 'Escrito en Word', doc: 'Tesis.docx', at: '2026-12-13T00:00:00Z'} : {app: 'gpapers', kind: 'word', v: 1, doc: {id: 'abc', name: 'Tesis.docx'}, at: '', cites: {}};
          const p = db.papers[1], n0 = p.notes.length; await wordCitesLoad('t'); await wordCitesLoad('t');
          const nn = p.notes.filter(x => x.id === 'zz9'); return [p.notes.length - n0, nn[0]?.content, DEL]; })()""")
        eq('nota mandada desde Word: entra en las notas del paper una vez y su archivo se borra', r, [1, 'Escrito en Word\n\n— Desde Word: Tesis.docx', ['n9', 'n9']])
        # ---- v40.24: Typst. El complemento deja en Drive las claves y los papers de cada documento exportado; GPapers rehace refs.bib y lo escribe en la carpeta elegida
        r = A.evaluate("""(async () => { const F = [{id: 'y1', name: 'gpapers-typst-abc.json', md5Checksum: 't1'}, {id: 'y2', name: 'gpapers-p-otro-typst-q.json', md5Checksum: 't2'}];
          window.syLs = async () => F; let gets = 0; window.syGet = async (tok, id) => { gets++; return {app: 'gpapers', kind: 'typst', v: 1, doc: {id: 'abc', name: 'Tesis.docx', dir: 'Tesis'}, keys: {p1: 'clavefija2021', p2: 'otra2021'}, ids: ['p1', 'p2'], bib: '@misc{viejo}'}; };
          console.log('[paso] 1'); const root = await navigator.storage.getDirectory(); console.log('[paso] 2'); await idb('readwrite', st => st.put(root, 'tyDir')); console.log('[paso] 3');
          const hh = await idb('readonly', st => st.get('tyDir')); console.log('[paso] 4', String(hh)); console.log('[paso] 5', await hh.queryPermission?.({mode: 'readwrite'}));
          const dd = await hh.getDirectoryHandle('Tesis', {create: true}); console.log('[paso] 6'); const ff = await dd.getFileHandle('refs.bib', {create: true}); console.log('[paso] 7'); const ww = await ff.createWritable(); console.log('[paso] 8'); await ww.write('x'); await ww.close(); console.log('[paso] 9');
          await tyLoad('t'); console.log('[paso] 10'); await tyLoad('t'); console.log('[paso] 11');
          const rd = async () => (await (await (await root.getDirectoryHandle('Tesis')).getFileHandle('refs.bib')).getFile()).text();
          const b1 = await rd(); db.papers[0].authors = ['Gómez, Ana']; const n = await tyWrite(false); const b2 = await rd(); const n2 = await tyWrite(false); db.papers[0].authors = ['García, Ana', 'López, Luis'];
          return [gets, TY.docs.map(d => [d.name, d.dir, d.ids.length]), /@article\\{clavefija2021,/.test(b1) && /@article\\{otra2021,/.test(b1), n, /Gómez/.test(b2) && /clavefija2021/.test(b2), n2]; })()""")
        eq('Typst: lee los de este proyecto, escribe <carpeta>/Tesis/refs.bib con las claves del documento y lo rehace si cambia un paper', r, [1, [['Tesis.docx', 'Tesis', 2]], True, 1, True, 0])
        r = A.evaluate("""(async () => { const root = await navigator.storage.getDirectory(); await (await root.getFileHandle('Tesis.docx', {create: true})).createWritable().then(w => w.close());
          await tyWrite(true); const t = await (await (await root.getFileHandle('refs.bib')).getFile()).text(); return /clavefija2021/.test(t); })()""")
        eq('Typst en vivo: si el .docx está en la carpeta elegida, refs.bib va a su lado', r, True)
        A.evaluate("CFG_OPEN.add('ty'); openCfg('no')"); A.wait_for_timeout(400)
        eq('Configuración → Citas → Typst: el documento, su botón refs.bib y la carpeta', A.evaluate("[$('#tyCfg').textContent.includes('Tesis.docx'), !!$('#tyCfg button[data-onclick^=tyGet]'), $('#tyCfg').textContent.includes('Cambiar carpeta')]"), [True, True, True])
        A.evaluate("window.DL0 = []; window.download = (d, n) => DL0.push([d, n]); 0"); A.click('#tyCfg button[data-onclick^=tyGet]'); A.wait_for_timeout(300)
        eq('⬇ refs.bib (para typst.app) lo baja al día', A.evaluate("[DL0[0]?.[1], /clavefija2021/.test(DL0[0]?.[0] || '')]"), ['refs.bib', True])
        A.evaluate("$('#cfg').close(); idb('readwrite', st => st.delete('tyDir'))")
        # ---- v40.13: borrador en Word
        A.evaluate("window.DL = []; window.download = (d, n, t) => DL.push([d, n]); EXS = 'all'; db.papers[1].notes.push({id: 'nx', sectionId: 's1', content: 'Idea **clave** del segundo'}); sumOpen()"); A.wait_for_timeout(300)
        eq('el resumen ofrece el borrador en Word', A.evaluate("[!!$('#sum button[data-onclick=\"drSave()\"]'), $('#sum').textContent.includes('2 papers con subrayados o notas')]"), [True, True])
        A.evaluate("drSave()"); A.wait_for_timeout(300)
        x = A.evaluate("""(async () => { const b = DL[0][0]; const u = b instanceof Uint8Array ? b : new Uint8Array(await new Blob([b]).arrayBuffer());
          const s = new TextDecoder().decode(u), i = s.indexOf('<w:document'), j = s.indexOf('</w:document>') + 13, xml = s.slice(i, j);
          const ok = !new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror'); const txt = xml.replace(/<[^>]+>/g, '');
          return [DL[0][1].startsWith('Borrador'), ok, txt.includes('«La memoria de trabajo limita el aprendizaje» (García y López, 2021, p. 1)'), txt.includes('Idea clave del segundo'), txt.includes('Referencias'), xml.includes('Heading2')]; })()""")
        eq('borrador: Word válido con la cita textual, las notas, apartados y la bibliografía', x, [True, True, True, True, True, True])
        A.evaluate("$('#sum').close()")
        if SHOTS: A.evaluate("$('#ex').close?.(); render()"); A.screenshot(path=SHOTS + '/citados_pc.png')
        c.close()
        # ---- configuración
        c, A = device()
        A.evaluate("openCfg('no')"); A.wait_for_timeout(300)
        eq('Configuración → Citas tiene el formato de «Como cita»', A.evaluate("[...document.querySelectorAll('select')].some(s => [...s.options].some(o => o.value === 'typst'))"), True)
        c.close()
        # ---- móvil
        # ---- v40.22: botón Instalar (app y complemento de Word)
        c, A = device()
        eq('el botón Instalar se ve desde la web', A.evaluate("!$('#instBtn').hidden && $('#instBtn').textContent.includes('Instalar')"), True)
        A.evaluate("appInstall()"); A.wait_for_timeout(200)
        t = A.evaluate("$('#sy').textContent")
        eq('la ventana ofrece la aplicación y el complemento de Word', ['La aplicación' in t, 'GPapers para Word' in t, 'instalar.cmd' in t], [True, True, True])
        with A.expect_download() as dl: A.click('#sy button[data-onclick="wordZip()"]')
        import zipfile, io
        z = zipfile.ZipFile(dl.value.path()); names = sorted(z.namelist()); cmd = z.read('GPapersWord/instalar.cmd').decode()
        eq('el zip lleva el manifiesto, el instalador y las instrucciones', [names, '\r\n' in cmd, 'WEF\\Developer' in cmd, '6f0c2a4e-8d1b-4b7e-9a35-3c2f1e9d7a10' in cmd, b'<OfficeApp' in z.read('GPapersWord/manifest.xml')],
           [['GPapersWord/LEEME.txt', 'GPapersWord/desinstalar.cmd', 'GPapersWord/instalar.cmd', 'GPapersWord/manifest-basico.xml', 'GPapersWord/manifest.xml'], True, True, True, True])
        # ---- v40.25: GPapers para Typst (paquete, extensión de VS Code e instalador)
        eq('la ventana ofrece también GPapers para Typst', 'GPapers para Typst' in A.evaluate("$('#sy').textContent"), True)
        with A.expect_download() as dl: A.click('#sy button[data-onclick="typstZip()"]')
        z = zipfile.ZipFile(dl.value.path()); names = sorted(z.namelist())
        eq('el zip de Typst: paquete, .vsix, instalador e instrucciones', names, ['GPapersTypst/LEEME.txt', 'GPapersTypst/desinstalar.cmd', 'GPapersTypst/gpapers-typst.vsix', 'GPapersTypst/gpapers/0.1.0/conversor.wasm', 'GPapersTypst/gpapers/0.1.0/lib.typ', 'GPapersTypst/gpapers/0.1.0/plantilla.typ', 'GPapersTypst/gpapers/0.1.0/typst.toml', 'GPapersTypst/instalar.cmd'])
        eq('el paquete va tal cual (el .wasm sin estropear)', [z.read('GPapersTypst/gpapers/0.1.0/conversor.wasm') == (folder / 'typst/gpapers/conversor.wasm').read_bytes(), z.read('GPapersTypst/gpapers/0.1.0/lib.typ') == (folder / 'typst/gpapers/lib.typ').read_bytes()], [True, True])
        v = zipfile.ZipFile(io.BytesIO(z.read('GPapersTypst/gpapers-typst.vsix'))); vn = sorted(v.namelist()); pj = json.loads(v.read('extension/package.json'))
        eq('el .vsix como lo hace vsce: manifiesto, tipos y la extensión', [vn, f'Version="{pj["version"]}"' in v.read('extension.vsixmanifest').decode(), f'Id="{pj["name"]}"' in v.read('extension.vsixmanifest').decode() and f'Publisher="{pj["publisher"]}"' in v.read('extension.vsixmanifest').decode()],
           [['[Content_Types].xml', 'extension.vsixmanifest', 'extension/LICENSE.txt', 'extension/extension.js', 'extension/package.json', 'extension/readme.md'], True, True])
        cmd = z.read('GPapersTypst/instalar.cmd').decode()
        eq('instalar.cmd: paquete local de Typst y extensiones de VS Code', ['\r\n' in cmd, '%APPDATA%\\typst\\packages\\local\\gpapers\\0.1.0' in cmd, 'gpapers-typst.vsix' in cmd, 'tinymist' in cmd], [True, True, True, True])
        A.evaluate("$('#sy').close(); setCfg('hideInstall', true); instShow()"); A.wait_for_timeout(200)
        eq('se oculta desde Configuración y se guarda en los datos', [A.evaluate("$('#instBtn').hidden"), A.evaluate("JSON.parse(dbJSON()).settings.hideInstall")], [True, True])
        A.evaluate("const d = JSON.parse(dbJSON()); delete d.settings.hideInstall; validate(d); window.HI = d.settings.hideInstall")
        eq('un JSON sin el ajuste lo deja visible', A.evaluate("HI"), False)
        c.close()
        c, M = device(mobile=True)
        M.click('.card[data-id=p1] button[data-onclick*=pdfOpen]'); M.wait_for_timeout(2000)
        M.evaluate("vwPopOpen('a1')"); M.wait_for_timeout(300)
        r = M.evaluate("(() => { const b = [...document.querySelectorAll('#vwPop button')].find(x => x.textContent.includes('Como cita')); if (!b) return null; const r = b.getBoundingClientRect(); return [r.width > 0, r.right <= innerWidth + 1, r.bottom <= innerHeight + 1]; })()")
        eq('móvil: el botón se ve entero en la hoja del subrayado', r, [True, True, True])
        if SHOTS: M.screenshot(path=SHOTS + '/citar_movil.png')
        c.close()
    finally:
        srv.terminate()
    eq('sin errores', errs, [])
print(f'{n - fail}/{n} pruebas bien')
sys.exit(1 if fail else 0)

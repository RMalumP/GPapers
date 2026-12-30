'use strict';
/* GPaper para Word: pestañas Subrayados, Documento y Exportar (Typst, LaTeX, .bib), ir al PDF, revisar, síntesis, esquema y lo citado a Drive.
   Se carga justo después de panel.js (el mapa está en su cabecera). */
/* ---- Pestaña Subrayados ---- */
const annsOf = p => PDF_N.map(pdfF).flatMap(k => (p?.[k]?.ann || []).filter(a => a.t).map(a => ({...a, ep: isEpub(p[k].name)}))).sort((a, b) => a.p - b.p || Math.max(...b.q.filter((_, i) => i % 2)) - Math.max(...a.q.filter((_, i) => i % 2)));
const mdPlain = t => String(t || '').replace(/^#+\s*/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/^>\s?/gm, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
/* v0.53: la nota «Anotaciones del PDF» (la hace GPaper con tus subrayados) no se repite aquí si ya salen los subrayados, uno a uno, con su cita */
const isAnnNote = n => /^annpdf\d/.test(n.id || '') || /^\W*Anotaciones del (PDF|EPUB)\b/.test(n.content || '');
const notesOf = p => [...(String(p?.general || '').trim() ? [{id: 'gen', k: 'Tuya', t: mdPlain(p.general), s: tr('Notas generales')}] : []), ...(p?.notes || []).filter(n => mdPlain(n.content) && !(isAnnNote(n) && annsOf(p).length)).map(n => ({id: n.id, k: isAnnNote(n) ? 'Del PDF' : 'Tuya', t: mdPlain(n.content), s: db.sections.find(x => x.id === n.sectionId)?.name || tr('Sin sección')}))];
function drawHl() {   // buscar en todos los subrayados y notas, filtrar por color, y los papers en un desplegable
  const P = db.papers.filter(p => annsOf(p).length || notesOf(p).length).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  if (!P.some(p => p.id === GPW.hlPid)) GPW.hlPid = P[0]?.id || '';
  $('#hlP').innerHTML = P.length ? P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.hlPid ? 'selected' : ''}${NT}>${esc(pName(p))} (${esc(p.year || sinA())}) · ${esc(shortT(p.alias || p.title, 6))}${GPW.docIds.has(p.id) ? ' ❝' : ''}</option>`).join('') : '<option value="">Ningún paper tiene subrayados ni notas</option>';
  const q = nrm($('#hlQ').value), col = GPW.hlCol, used = DS.get('gpq') || {}, W = q.split(' ').filter(Boolean), hit = t => W.every(w => nrm(t).includes(w));
  const mark = t => { let h = esc(t); for (const w of W) if (w.length > 2) h = h.replace(new RegExp('(' + rxEsc(w) + ')', 'ig'), '<mark>$1</mark>'); return h; };
  const one = (p, all) => { const A = annsOf(p).filter(a => (!col || a.c === col) && !(GPW.hlNew && used[a.id]) && (!W.length || hit(a.t + ' ' + (a.m || '')))), N = col ? [] : notesOf(p).filter(n => !W.length || hit(n.t + ' ' + n.s));
    if (all && !A.length && !N.length) return '';
    return (all ? `<div class="hlh"${NT}>${esc(pName(p))} (${esc(p.year || sinA())}) · ${esc(shortT(p.alias || p.title, 6))}</div>` : '')
      + A.map(a => `<div class="hl${used[a.id] ? ' used' : ''}" style="--c:${esc(a.c)}" data-a="${esc(a.id)}" data-p="${esc(p.id)}" tabindex="0" title="${GPW.hlPick ? 'Clic: elegir' : 'Clic: insertar entre comillas con su cita y página'}">${GPW.hlPick ? `<input type="checkbox" class="hlck" aria-label="Elegir"${GPW.hlPick.has(a.id) ? ' checked' : ''}>` : ''}<q${NT}>${mark(a.t)}</q><small${NT}>${a.ep && !a.pg ? isEn() ? 'ch.' : 'cap.' : 'p.'} ${esc(annPp(a))}${a.m ? ' · ' + esc(a.m) : ''}</small>${hlSecRow(a)}</div>`).join('')
      + (N.length ? (all ? '' : '<h4>Notas</h4>') + N.map(n => `<div class="hl nt" data-nt="${esc(n.id)}" data-p="${esc(p.id)}" tabindex="0" title="Clic: insertar la nota como párrafo de borrador, con su cita al final"><small><b class="nk">${esc(n.k)}</b> ${nt(n.s)}</small><span${NT}>${mark(shortTxtW(n.t, 60))}</span></div>`).join('') : ''); };
  const cur = GPW.lib?.get(GPW.hlPid), C = [...new Set((W.length ? P.flatMap(annsOf) : annsOf(cur)).map(a => a.c).filter(Boolean))];
  $('#hlP').hidden = !!W.length;
  $('#hlC').innerHTML = C.length > 1 ? `<button class="all${col ? '' : ' on'}" data-col="">Todos</button>` + C.map(c => `<button style="--c:${esc(c)}" class="${annLblW(c) ? 'nom' : ''}${c === col ? ' on' : ''}" data-col="${esc(c)}" title="${esc((annLblW(c) ? '«' + annLblW(c) + '»: ' : '') + tr('Solo los de este color'))}"${NT}>${esc(annLblW(c))}</button>`).join('') : '';
  const h = W.length ? P.map(p => one(p, true)).join('') : cur ? one(cur, false) : '';
  $('#hlT').innerHTML = `<label class="chk"><input type="checkbox" id="hlNew"${GPW.hlNew ? ' checked' : ''}> Sin usar en este documento</label><span class="grow"></span>`
    + (GPW.hlPick ? `<button class="mini pri" id="hlIns"${GPW.hlPick.size ? '' : ' disabled'}>Insertar ${GPW.hlPick.size || ''}</button><button class="lnk" id="hlNo">Cancelar</button>` : '<button class="lnk" id="hlSel" title="Marca varios subrayados y ponlos de una vez, cada uno con su cita">☑ Elegir varios</button>');
  $('#hlList').innerHTML = h || (W.length || col || GPW.hlNew && annsOf(cur).length ? '<p class="small">Nada con esa búsqueda.</p>' : P.length ? '' : '<p class="small">Cuando subrayes PDF o escribas notas en GPaper, salen aquí para insertarlos con su cita.</p>');
  $('#bSendN').hidden = !cur || !!W.length;
}
/* v0.45: si el subrayado cita a otro autor, entra como cita de segunda mano (Smith, 2010, citado en García, 2020, p. 45); se quita con su casilla.
   El autor viene de GPaper (sc, que lo guarda al subrayar) o, si no, de lo escrito en el propio texto. */
const hlSec = a => a.sc ? a.sc.w ? a.sc : null : lcSecIn(a.t)[0] || null;
const hlSecOn = a => !(GPW.hlNoSec ||= new Set()).has(a.id) && hlSec(a);
const hlSecRow = a => { const S = hlSec(a), o = docOpts(); return S ? `<label class="hlsec" title="Este subrayado cita a otro autor. Desmárcalo para citar solo el paper."><input type="checkbox" data-sec="${esc(a.id)}"${hlSecOn(a) ? ' checked' : ''}> ${nt(`${citeTxt(secLead(S, o, o.style))}, ${secPhr(o, o.style)}…`)}</label>` : ''; };
const shortTxtW = (t, n) => { const w = String(t).split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : t; };
async function insertNoteW(nid, pid) {   // una nota del paper como borrador, con su cita al final
  const p = GPW.lib.get(pid || GPW.hlPid), n = notesOf(p).find(x => x.id === nid); if (!n) return;
  await WD.insertQuote(n.t.replace(/[.\s]+$/, '') + ' ', false); await insertCite([p.id], [''], 'p');
}
async function sendNote() {   // lo seleccionado en Word, como nota del paper en GPaper (un archivo por nota; GPaper lo recoge al sincronizar y lo borra)
  const p = GPW.lib?.get(GPW.hlPid); if (!p) return toast('Elige primero el paper.');
  const t = await WD.selection(); if (!t) return toast('Selecciona en Word el texto que quieres mandar.');
  if (!GPW.tok) return toast('Conecta con Google para mandar notas.', 4000);
  const id = uid(), name = (GPW.pj === 'main' ? 'gpapers-word-n-' : `gpapers-p-${GPW.pj}-word-n-`) + id + '.json';
  await syUpload(GPW.tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordnote', v: 1, id, pid: p.id, text: t.slice(0, 20000), doc: docName(), at: new Date().toISOString()}), 'application/json');
  toast(`Mandado a las notas de ${pName(p)} (${p.year || sinA()}). GPaper lo añade al sincronizar.`, 4000);
}
const annLblW = c => { const L = db.settings.annLbl; return L && typeof L === 'object' ? String(L[c] || '') : ''; };   // el nombre que diste a cada color en GPaper
async function insertHls() {   // los elegidos, uno por párrafo y en el orden en que se marcaron
  const L = [...(GPW.hlPick || [])]; GPW.hlPick = null; let n = 0;
  for (const [aid, pid] of L) { await insertHl(aid, pid); if (++n < L.length) await WD.newPara(); }
  toast(`${n} ${n === 1 ? 'subrayado insertado' : 'subrayados insertados'}, cada uno con su cita.`, 3500); drawHl();
}
async function insertHl(aid, pid) {
  const p = GPW.lib.get(pid || GPW.hlPid), a = annsOf(p).find(x => x.id === aid); if (!a) return;
  const o = docOpts(), en = o.lang === 'en', S = hlSecOn(a), raw = String(a.t).replace(/\s+/g, ' ').trim(), cs = lcSecIn(raw), t = lcSecStrip(a.sc ? lcSecRaw(raw) : raw, cs, S ? cs.find(x => nrm(x.w) === nrm(S.w) && x.y === S.y) : null), block = /^apa|^derecho/.test(o.style) && t.split(' ').length >= 40;
  await WD.insertQuote(block ? (/[.!?…]$/.test(t) ? t : t + '.') + ' ' : (en ? `“${t}” ` : `«${t}» `), block);
  const U = DS.get('gpq') || {}; U[aid] = 1; DS.set('gpq')(U);
  await insertCite([p.id], [a.ep && !a.pg ? 'cap. ' + (a.p + 1) : annPp(a)], 'p', S ? {sec: [{w: S.w, y: S.y || '', ...(S.r ? {r: S.r} : {})}]} : {});
}

/* ---- v40.23: exportar a Typst. El lector del documento está en Rust (typst/conversor) compilado a WebAssembly (typst/gpapers/conversor.wasm):
   el mismo archivo lo usará Typst como plugin para leer el .docx directamente. Aquí se le habla con el protocolo de plugins de Typst. ---- */
let CONV = null;
async function conv() {
  if (CONV) return CONV;
  let mem = null, args = [], res = null;
  const env = {typst_env: {
    wasm_minimal_protocol_write_args_to_buffer: ptr => { const m = new Uint8Array(mem.buffer); let o = ptr; for (const a of args) { m.set(a, o); o += a.length; } },
    wasm_minimal_protocol_send_result_to_host: (ptr, len) => { res = new Uint8Array(mem.buffer, ptr, len).slice(); }}};
  const r = await fetch(new URL('../typst/gpapers/conversor.wasm', location.href)); if (!r.ok) throw Error('no se pudo cargar el conversor');
  const {instance: I} = await WebAssembly.instantiate(await r.arrayBuffer(), env); mem = I.exports.memory;
  const enc = new TextEncoder();
  const call = (fn, ...A) => { args = A.map(a => typeof a === 'string' ? enc.encode(a) : a); res = null; const c = I.exports[fn](...args.map(a => a.length)); const out = res || new Uint8Array(); if (c !== 0) throw Error(new TextDecoder().decode(out)); return out; };
  return CONV = {call};
}
const typEsc = t => String(t || '').replace(/[\\#*_`$<>@\[\]~]/g, '\\$&');
async function exportTypst() {
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  const st = $('#tyCit').value, pl = $('#tyPl').value, C = docCites(), {bib, gpk} = await tyKeys();
  const [docx, cv, plant] = await Promise.all([WD.docx(), conv(), fetch(new URL('../typst/gpapers/plantilla.typ', location.href)).then(r => { if (!r.ok) throw Error('plantilla'); return r.text(); })]);
  const o = {gpc: C, gpk, gpn: docNoCite(), gpbs: DS.get('gpbs'), gp_style: docStyle(), bib: 'refs.bib', en: docOpts().lang === 'en', ...(st === 'texto' ? {estilo: 'texto'} : {})};
  const j = JSON.parse(new TextDecoder().decode(cv.call('convertir', docx, JSON.stringify(o))));
  const nom = docName().replace(/\.docx?$/i, '') || 'documento', lang = o.en ? 'en' : 'es';
  const head = `// ${isEn() ? 'Exported from Word with GPaper' : 'Exportado de Word con GPaper'} (${new Date().toLocaleDateString(uiLoc())}). ${isEn() ? 'The design is in plantilla.typ.' : 'El diseño está en plantilla.typ.'}\n#import "plantilla.typ": ${pl}\n#show: ${pl}.with(\n  titulo: [${j.titulo || typEsc(nom)}],\n` + (j.subtitulo ? `  subtitulo: [${j.subtitulo}],\n` : '') + (j.autor ? `  autor: [${typEsc(j.autor)}],\n` : '') + (pl === 'tesis' ? `  indice: ${!j.typ.includes('#outline()')},\n` : '') + `  lang: "${lang}",\n)\n\n`;
  const files = [[nom + '/main.typ', head + j.typ + '\n'], [nom + '/plantilla.typ', plant]];
  files.push([nom + (isEn() ? '/README.txt' : '/LEEME.txt'), (isEn() ? TY_README : TY_LEEME).replace(/\n/g, '\r\n')]);
  if (bib) files.push([nom + '/refs.bib', bib + '\n']);
  for (const im of j.imagenes) { try { files.push([nom + '/' + im.archivo, cv.call('parte', docx, im.parte)]); } catch (e) { j.avisos.push('No se pudo sacar la imagen ' + im.parte); } }
  download(zipStore(files), nom + '-typst.zip', 'application/zip');
  let dr = '';
  if (GPW.tok) try { await tySync(true); dr = ' El .bib queda en tu Drive.'; } catch (e) { j.avisos.push('No se pudo guardar el .bib en Drive: ' + e.message); }
  else j.avisos.push('Sin conectar con Google, el .bib no se ha guardado en Drive.');
  GPW.tyAv = j.avisos; expDone('Typst'); toast(`Descargado ${nom}-typst.zip: ábrelo en typst.app o en VS Code.` + dr + (j.avisos.length ? ` ${j.avisos.length} avisos en Exportar.` : ''), 5000);
  if ($('#t-exp').classList.contains('on')) drawExp();
  return {files: files.map(f => f[0]), j};
}

/* ---- v40.26: exportar a LaTeX con el mismo lector (formato «latex»): main.tex completo (biblatex con el estilo equivalente), refs.bib e imágenes ---- */
const TEX_ST = {apa: 'apa', apa2: 'apa', ieee: 'ieee', chicago_af: 'authoryear', chicago_nb: 'verbose-note', mla: 'mla', vancouver: 'numeric-comp', vancouver2: 'numeric-comp', une_nf: 'iso-authoryear', une_num: 'iso-numeric'};
async function exportLatex() {
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  const st = $('#txCit').value, pl = $('#txPl').value, C = docCites(), {bib, gpk} = await tyKeys();
  const [docx, cv] = await Promise.all([WD.docx(), conv()]);
  const o = {formato: 'latex', plantilla: pl, gpc: C, gpk, gpn: docNoCite(), gpbs: DS.get('gpbs'), gp_style: docStyle(), bib: 'refs.bib', en: docOpts().lang === 'en', ...(st === 'texto' ? {estilo: 'texto'} : {})};
  const j = JSON.parse(new TextDecoder().decode(cv.call('convertir', docx, JSON.stringify(o))));
  const nom = docName().replace(/\.docx?$/i, '') || 'documento';
  const files = [[nom + '/main.tex', j.tex], [nom + (isEn() ? '/README.txt' : '/LEEME.txt'), (isEn() ? TX_README : TX_LEEME).replace(/\n/g, '\r\n')]];
  if (bib && j.estilo) files.push([nom + '/refs.bib', bib + '\n']);
  for (const im of j.imagenes) { try { files.push([nom + '/' + im.archivo, cv.call('parte', docx, im.parte)]); } catch (e) { j.avisos.push('No se pudo sacar la imagen ' + im.parte); } }
  download(zipStore(files), nom + '-latex.zip', 'application/zip');
  GPW.tyAv = j.avisos; expDone('LaTeX'); toast(`Descargado ${nom}-latex.zip: súbelo a Overleaf o compílalo con pdfLaTeX y Biber.` + (j.avisos.length ? ` ${j.avisos.length} avisos en Exportar.` : ''), 5000);
  if ($('#t-exp').classList.contains('on')) drawExp();
  return {files: files.map(f => f[0]), j};
}
const TX_LEEME = `Exportado de Word con GPaper. main.tex es tu documento, refs.bib las referencias e imagenes/ las figuras.

EN OVERLEAF (en el navegador)
1. Entra en overleaf.com > New Project > Upload Project y sube este .zip tal cual.
2. Abre main.tex y pulsa Recompile. Overleaf ya usa Biber para la bibliografía.
Si cambias datos de un paper en GPaper, vuelve a exportar y sustituye refs.bib.

EN TU ORDENADOR (TeX Live o MiKTeX)
pdflatex main
biber main
pdflatex main
pdflatex main

Las citas usan biblatex con el estilo más parecido al de GPaper (se cambia en la línea \\usepackage[style=...]{biblatex}).
Con «Igual que en Word», las citas y la bibliografía se copian como texto y no hace falta Biber.
`;
const TX_README = `Exported from Word with GPaper. main.tex is your document, refs.bib the references and imagenes/ the figures.

IN OVERLEAF (in the browser)
1. Go to overleaf.com > New Project > Upload Project and upload this .zip as it is.
2. Open main.tex and press Recompile. Overleaf already uses Biber for the bibliography.
If you change a paper's details in GPaper, export again and replace refs.bib.

ON YOUR COMPUTER (TeX Live or MiKTeX)
pdflatex main
biber main
pdflatex main
pdflatex main

Citations use biblatex with the style closest to GPaper's (change it in the line \\usepackage[style=...]{biblatex}).
With «Same as in Word», citations and bibliography are copied as text and Biber is not needed.
`;

/* ---- v40.24: el .bib de cada documento exportado, en la carpeta privada de Drive (solo lo ve GPaper). GPaper lo rehace con la biblioteca
   al día (mismas claves) y lo escribe en la carpeta del ordenador que elijas para VS Code, o lo baja para typst.app. ---- */
async function tyKeys() {   // los papers del documento (citados y solo en la bibliografía), su BibTeX y sus claves; las claves ya usadas se mantienen
  const C = docCites(), L = await WD.list().catch(() => []), ids = new Set(docNoCite());
  for (const x of L) for (const id of C[x.tag.slice(3)]?.ids || []) ids.add(id);
  const K0 = DS.get('gpk') || {}, P = [...ids].map(id => GPW.lib.get(id)).filter(Boolean), bib = P.length ? bibtex(P.map(p => K0[p.id] ? {...p, key: K0[p.id]} : p)) : '';
  const gpk = P.length ? Object.fromEntries(BIB_KEYS) : {};
  if (JSON.stringify(gpk) !== JSON.stringify(K0)) { DS.put('gpk', gpk); await DS.save().catch(() => {}); }   // las claves van en el documento: el paquete de Typst las lee de ahí
  return {P, bib, gpk};
}
/* con el paquete de Typst (leer el .docx en vivo), el .bib se mantiene al día sin exportar: tras cada cambio, si el documento ya usa Typst */
async function tySync(force) {
  if (!GPW.tok || !GPW.lib || !(force || DS.get('gpk'))) return false;
  const {P, bib, gpk} = await tyKeys(), o = {doc: {id: docId(), name: docName(), dir: docName().replace(/\.docx?$/i, '') || 'documento'}, keys: gpk, ids: P.map(p => p.id), bib}, sig = syHash(JSON.stringify(o));
  if (sig !== GPW.tySig) { await tyDrive(o); GPW.tySig = sig; }
  return true;
}
async function tyLive() {
  if (!GPW.tok) return toast('Conecta primero con Google (arriba): el .bib va a tu Drive y GPaper lo escribe en tu carpeta.', 5000);
  await tySync(true); toast('Listo: GPaper mantendrá refs.bib al día. En main.typ: #docx(read("' + docName() + '", encoding: none), bib: read("refs.bib")).', 8000);
}
const tyName = () => (GPW.pj === 'main' ? 'gpapers-typst-' : `gpapers-p-${GPW.pj}-typst-`) + docId() + '.json';
async function tyDrive(o) {
  const name = tyName(), body = JSON.stringify({app: 'gpapers', kind: 'typst', v: 1, pj: GPW.pj, at: new Date().toISOString(), ...o});
  const f = (GPW.files || []).find(x => x.name === name) || (await syLs(GPW.tok, `name = '${name}'`))[0];
  const r = await syUpload(GPW.tok, f?.id, name, body, 'application/json'); if (!f && r?.id) (GPW.files ||= []).push({id: r.id, name});
}
const TY_LEEME = `Exportado de Word con GPaper. main.typ es tu texto, plantilla.typ el diseño y refs.bib las referencias.

EN TYPST.APP (en el navegador)
1. Entra en typst.app y crea un proyecto vacío.
2. Arrastra todos los archivos de esta carpeta al panel de archivos (izquierda).
3. Abre main.typ: la vista previa sale a la derecha.
Si cambias datos de un paper en GPaper: GPaper > Configuración > Citas > Typst > «refs.bib» y sube el archivo otra vez (sustituye al anterior).

EN VS CODE (en tu ordenador)
1. Descomprime esta carpeta donde quieras (por ejemplo, en Documentos).
2. En VS Code instala la extensión «Tinymist Typst».
3. Archivo > Abrir carpeta, abre main.typ y pulsa el icono de vista previa (arriba a la derecha).
Para que refs.bib se actualice solo: GPaper > Configuración > Citas > Typst > «Carpeta para VS Code» y elige la carpeta que CONTIENE esta (GPaper escribe <esta carpeta>/refs.bib al sincronizar).

Los datos de la portada (universidad, director, fecha...) se escriben en la cabecera de main.typ.
`;
const TY_README = `Exported from Word with GPaper. main.typ is your text, plantilla.typ the design and refs.bib the references.

IN TYPST.APP (in the browser)
1. Go to typst.app and create an empty project.
2. Drag all the files in this folder to the file panel (on the left).
3. Open main.typ: the preview appears on the right.
If you change a paper's details in GPaper: GPaper > Settings > Citations > Typst > «refs.bib» and upload the file again (it replaces the old one).

IN VS CODE (on your computer)
1. Unzip this folder wherever you like (for example, in Documents).
2. In VS Code, install the «Tinymist Typst» extension.
3. File > Open Folder, open main.typ and click the preview icon (top right).
To keep refs.bib up to date by itself: GPaper > Settings > Citations > Typst > «Folder for VS Code» and choose the folder that CONTAINS this one (GPaper writes <this folder>/refs.bib when it syncs).

The cover details (university, supervisor, date...) go in the header of main.typ.
`;

/* ---- v40.21: ir al PDF en la página citada ---- */
function openPdf(pid, loc) {
  const p = GPW.lib?.get(pid); if (!p) return;
  const n = p.pdf ? 1 : p.pdf2 ? 2 : p.pdf3 ? 3 : 0; if (!n) return toast('Este paper no tiene PDF en GPaper.');
  const pc = /cap|párr|sec|fig|tabla/i.test(loc || '') ? 0 : +(/\d+/.exec(loc || '') || [0])[0], pg = pc && annFilePg(p[pdfF(n)].ann || [], pc);   // la cita lleva la página impresa; el PDF se abre por la del archivo
  const u = new URL('../index.html', location.href); u.searchParams.set('vw', JSON.stringify({pj: GPW.pj, kind: 'paper', id: pid, n, ...(pg ? {pg} : {})}));
  window.open(u.href, '_blank'); return u.href;
}
async function pdfAtCursor() {
  const tag = await WD.citeAtCursor().catch(() => ''), c = tag && docCites()[tag.slice(3)];
  if (!c) return toast('Pon el cursor dentro de una cita de GPaper.');
  return openPdf(c.ids[0], c.locs?.[0] || '');
}

/* ---- v40.21: revisar antes de entregar ---- */
async function review() {   // cada aviso lleva qué hacer (Ir a la cita, Insertar, Actualizar o Convertir); devuelve los textos
  const by = await docState(), C = docCites(), out = [], X = citeCtx([...by.keys()].filter(id => GPW.lib.has(id)).map(id => ({ids: [id]}))), lb = p => citeTxt(citeText({ids: [p.id], locs: [''], m: 'n'}, X));
  const ok = [...by.keys()].filter(id => GPW.lib.has(id)).map(id => GPW.lib.get(id)), add = (t, L, k = 'w', a = '') => L.length && out.push({t: t + ': ' + L.join(', ') + '.', k, a});
  const lit = [...by.entries()].filter(([id]) => GPW.lib.has(id)).flatMap(([id, L]) => L.filter(x => !x.loc && /[»”"]\s?$/.test(x.pre)).map(x => ({x, p: GPW.lib.get(id)})));
  add('Cita literal (entre comillas) sin página', lit.map(({x, p}) => `${lb(p)}${x.h ? ' (' + x.h + ')' : ''}`), 'w', lit[0] ? 'go:' + lit[0].x.tag : '');
  { const F = new Map(ok.map(p => [p, styMiss(p, docStyle()).filter(k => !['authors', 'year'].includes(k))]).filter(([, M]) => M.length));   // v0.53: lo que pide el estilo del documento
    for (const [p, M] of [...F].slice(0, 12)) out.push({t: `${lb(p)}: para ${styName(docStyle())} falta ${M.map(k => MISS_N[k] || k).join(', ')}.`, k: 'w', a: 'ed:' + p.id});
    if (F.size > 12) out.push({t: `Y otras ${F.size - 12} obras con datos que faltan: completa estas y vuelve a revisar.`, k: 'w', a: ''}); }
  add('Sin año', ok.filter(p => !String(p.year || '').trim()).map(lb), 'w', 'ed:' + ok.find(p => !String(p.year || '').trim())?.id);
  add('Sin autor', ok.filter(p => !(p.authors || []).length && p.authorType !== 'sin_autor').map(p => shortT(p.title, 6)), 'w', 'ed:' + ok.find(p => !(p.authors || []).length && p.authorType !== 'sin_autor')?.id);
  add('Artículo sin DOI', ok.filter(p => p.type === 'articulo' && !p.doi).map(lb));
  const R = ok.filter(p => p.retracted); add('Retractado según OpenAlex', R.map(lb), 'e', R[0] ? 'go:' + by.get(R[0].id)[0].tag : '');
  const gone = [...by.keys()].filter(id => !GPW.lib.has(id)); if (gone.length) out.push({t: `${gone.length} ${gone.length === 1 ? 'cita es de un paper borrado' : 'citas son de papers borrados'}.`, k: 'e', a: 'go:' + by.get(gone[0])[0].tag});
  const T = new Map(); for (const p of ok) { const k = nrm(p.title); if (T.has(k)) out.push({t: `Posible duplicado: ${lb(T.get(k))} y ${lb(p)} (mismo título).`, k: 'w', a: ''}); else T.set(k, p); }
  const L = await WD.list().catch(() => []), BB = L.filter(x => isBibTag(x.tag));
  if (ok.length && !BB.length) out.push({t: 'Falta la bibliografía: pulsa «Insertar bibliografía».', k: 'w', a: 'bib'});
  else if (BB.length) { const Xb = citeCtx(L.filter(x => C[x.tag.slice(3)]).map(x => C[x.tag.slice(3)])), SP = bibSplit(Xb, L), d = document.createElement('div');
    if (BB.some(bib => { d.innerHTML = bibHtml(Xb, bib.tag, SP); return d.textContent.replace(/\s+/g, '') !== String(bib.text || '').replace(/\s+/g, ''); })) out.push({t: 'La bibliografía no está al día: pulsa «Actualizar todo».', k: 'w', a: 'upd'});
    if (SP.late.length) out.push({t: `Hay obras citadas debajo de la última bibliografía: ${SP.late.slice(0, 4).map(lb).join(', ')}. Pon otra bibliografía al final para que salgan.`, k: 'w', a: ''});
    SP.lost = SP.lost.filter(p => !SP.late.includes(p)); if (SP.lost.length) out.push({t: `${SP.lost.length === 1 ? 'Una obra no sale' : SP.lost.length + ' obras no salen'} en ninguna bibliografía: ${SP.lost.slice(0, 4).map(lb).join(', ')} (Documento → Bibliografías).`, k: 'w', a: ''}); }
  const keys = ((await WD.bodyText().catch(() => '')).match(/(^|[\s(\[;])-?@[A-Za-z][-\w:]*/g) || []).map(x => x.trim());
  if (keys.length) out.push({t: `@claves sin convertir: ${[...new Set(keys)].slice(0, 6).join(', ')} (pulsa «@ Convertir claves»).`, k: 'w', a: 'keys'});
  GPW.rev = out; await drawDoc(); return out.map(x => x.t);
}
const MISS_N = {venue: 'revista, editorial o sitio', volume: 'volumen', pages: 'páginas', editors: 'editores', publisher: 'editorial del libro', place: 'lugar', url: 'URL', pubDate: 'fecha completa', docNumber: 'número de documento', thesisType: 'tipo de trabajo', about: 'obra reseñada o entrevistador'};
/* v0.53: corregir los datos de un paper sin salir de Word */
function pedOpen(id) {
  const p = GPW.lib?.get(id); if (!p) return; GPW.ped = id; const M = new Set(styMiss(p, docStyle()));
  $('#ped').innerHTML = `<div class="helpin"><button class="ico x" data-ped="x" aria-label="Cerrar">✕</button><h3>Datos de ${nt(`${pName(p)} (${p.year || sinA()})`)}</h3>
    ${PED.filter(([k]) => M.has(k) || pedV(p, k) || !FLD_T[k] || FLD_T[k].includes(baseT(p.type))).map(([k, l]) => `<label class="${M.has(k) ? 'falta' : ''}">${esc(l)}${M.has(k) ? ' <b>· falta</b>' : ''}${k === 'authors' || k === 'editors' ? `<textarea data-pk="${k}" rows="2">${esc(pedV(p, k))}</textarea>` : `<input data-pk="${k}" value="${esc(pedV(p, k))}" autocomplete="off">`}</label>`).join('')}
    <div class="acts2"><button class="pri" data-ped="ok">Guardar</button><button data-ped="gp" title="Para lo demás: tipo, traductores, notas…">Abrir en GPaper ↗</button></div><p class="small">Se corrige ya en este documento, y en GPaper la próxima vez que sincronice.</p></div>`;
  $('#ped').hidden = false; ($('#ped .falta input') || $('#ped .falta textarea') || $('#ped input')).focus();
}
async function pedDo(a) {
  if (a === 'gp') return openGp(GPW.ped); if (a === 'x') { $('#ped').hidden = true; return; }
  const set = Object.fromEntries($$('#ped [data-pk]').map(i => [i.dataset.pk, i.value.trim()])); if (!await pedSave(GPW.ped, set)) return;
  $('#ped').hidden = true; toast('Datos corregidos. GPaper los recoge al sincronizar.', 4000); drawAll(); if (GPW.rev) await review();
}
function openGp(id) { const u = new URL('../index.html', location.href); u.searchParams.set('abre', JSON.stringify({pj: GPW.pj, id})); window.open(u.href, '_blank'); return u.href; }
async function revFix(a) {   // el botón de cada aviso de la revisión
  if (a.startsWith('go:')) return WD.goTo(a.slice(3), 0);
  if (a.startsWith('ed:')) return pedOpen(a.slice(3));
  if (a === 'bib') await insertBib(); else if (a === 'upd') await updateAll(); else if (a === 'keys') { const n = await convertKeys(); if (n) await updateAll(true); }
  await review();
}

/* ---- v40.21: tabla de síntesis ---- */
async function insertTable() {
  const src = $('#tbSrc').value, [k, id] = src.split(':'), cols = $$('#tbCols input:checked').map(x => x.value);
  const P = (k === 's' ? db.papers.filter(p => secHas(p, id)) : k === 't' ? db.papers.filter(p => p.tagIds.includes(id)) : $$('#list .it').map(e => GPW.lib.get(e.dataset.id)).filter(Boolean))
    .sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0) || COLLW.compare(a.title, b.title)).slice(0, 60);
  if (!P.length) return toast('No hay papers con esa elección.');
  const en = docOpts().lang === 'en', H = en ? {venue: 'Journal or publisher', type: 'Type', tags: 'Tags', snotes: 'Section notes', gen: 'General notes'} : {venue: 'Revista o editorial', type: 'Tipo', tags: 'Etiquetas', snotes: 'Notas de la sección', gen: 'Notas generales'};   // la tabla, en el idioma de las citas del documento
  const C = docCites(), cell = (p, c) => c === 'venue' ? p.venue || '' : c === 'type' ? (en && tr(TYPES[p.type]) || TYPES[p.type] || CTYPES.get(p.type)?.name || p.type || '') : c === 'tags' ? p.tagIds.map(tagName).filter(Boolean).join(', ')
    : c === 'snotes' ? shortTxtW(p.notes.filter(n => k === 's' ? n.sectionId === id || (n.also || []).includes(id) : true).map(n => mdPlain(n.content)).join(' · '), 80) : shortTxtW(mdPlain(p.general), 80);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean), rows = P.map(p => { const cid = uid(); C[cid] = {ids: [p.id], locs: [''], m: 'n'}; all.push(C[cid]); return [{tag: 'gp:' + cid, cid}, ...cols.map(c => cell(p, c))]; });
  const X = citeCtx(all); rows.forEach(r => { r[0].t = citeText(C[r[0].cid], X); delete r[0].cid; });
  DS.set('gpc')(C); await WD.insertTable([en ? 'Author (year)' : 'Autor (año)', ...cols.map(c => H[c])], rows); await DS.save(); await bibAfter();
  toast(`Tabla con ${P.length} papers.`); afterChange();
}

/* ---- v40.21: esquema desde las secciones y progreso de escritura ---- */
async function insertOutline() {
  if (!db.sections.length) return toast('No tienes secciones en GPaper.');
  const L = secTree(), deep = L.some(x => x.d);   // v40.59: cada subsección, un nivel de título más (Título 1 a Título 5)
  await WD.insertHeadings(L.map(x => ({t: x.s.name, l: x.d + 1}))); toast(`${L.length} títulos insertados (${deep ? 'Título 1 a ' + (Math.max(...L.map(x => x.d)) + 1) : 'Título 1'}).`); afterChange();
}
const today = () => dayISO();
async function progress() {
  const W = await WD.words().catch(() => []), tot = W.reduce((a, x) => a + x.n, 0);
  let d = DS.get('gp_day'); if (!d || d.d !== today()) { d = {d: today(), w0: tot}; DS.put('gp_day', d); }
  return {W, tot, hoy: Math.max(0, tot - d.w0), goal: +DS.get('gp_goal') || 0};
}

/* ---- Pestaña Documento: lo citado, dónde y avisos ---- */
async function docState() {
  const C = docCites(), W = await WD.where().catch(() => []), by = new Map();
  for (const w of W) { const c = C[w.tag.slice(3)]; if (!c) continue; c.ids.forEach((id, i) => { if (!by.has(id)) by.set(id, []); by.get(id).push({tag: w.tag, h: w.h, h1: w.h1 || '', pre: w.pre || '', loc: c.locs?.[i] || '', fn: !!c.fn}); }); }
  return by;
}
async function drawDoc() {   // revisión con botones, cifras, avisos, lo citado, por capítulo y herramientas
  if (!GPW.lib) { $('#docInfo').innerHTML = ''; return; }
  const by = await docState(), ids = [...by.keys()], gone = ids.filter(id => !GPW.lib.has(id)), ok = ids.filter(id => GPW.lib.has(id)).map(id => GPW.lib.get(id)).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  const X = citeCtx(ok.map(p => ({ids: [p.id]}))), lb = p => citeTxt(citeText({ids: [p.id], locs: [''], m: 'n'}, X));
  const retr = ok.filter(p => p.retracted), nolc = ok.filter(p => by.get(p.id).every(x => !x.loc));
  const sec = GPW.docSec || '', S = db.sections, miss = sec ? db.papers.filter(p => secHas(p, sec) && !by.has(p.id)) : [];
  const R = GPW.rev;
  let h = R ? (R.length ? `<div class="warn rev"><b>Revisión · ${R.length} ${R.length === 1 ? 'aviso' : 'avisos'}</b>${R.map(x => `<div class="ri ${x.k}"><span>${esc(x.t)}</span>${x.a ? `<button class="mini" data-fix="${esc(x.a)}">${x.a.startsWith('go:') ? 'Ir' : x.a.startsWith('ed:') ? 'Completar' : x.a === 'bib' ? 'Insertar' : x.a === 'keys' ? 'Convertir' : 'Arreglar'}</button>` : ''}</div>`).join('')}</div>` : '<div class="okb">✔ Revisión: no he encontrado nada que corregir.</div>') : '';
  const G = await progress(), nC = new Set([...by.values()].flat().map(x => x.tag)).size;
  h += `<h5>Resumen</h5><div class="stats" id="dStats"><div><b>${ok.length}</b><small>${ok.length === 1 ? 'paper citado' : 'papers citados'}</small></div><div><b>${nC}</b><small>${nC === 1 ? 'cita' : 'citas'}</small></div><div><b>${G.tot.toLocaleString(uiLoc())}</b><small>palabras</small></div></div>`;
  h += `<div class="prog" style="margin-top:8px"><small>Hoy: <b>${G.hoy.toLocaleString(uiLoc())}</b> palabras${G.goal ? ` de ${G.goal.toLocaleString(uiLoc())}` : ' (pon un objetivo diario en Ajustes)'}</small>${G.goal ? `<div class="bar"><i style="width:${Math.min(100, Math.round(G.hoy / G.goal * 100))}%"></i></div>` : ''}</div>`;
  if (gone.length) h += `<div class="err">⛔ ${gone.length} ${gone.length === 1 ? 'cita es de un paper que ya no está' : 'citas son de papers que ya no están'} en GPaper (borrados o fusionados). Salen como «[paper que ya no está en GPaper]».</div>`;
  if (retr.length) h += `<div class="err">⛔ Retractado según OpenAlex: ${nt(retr.map(p => lb(p)).join(', '))}.</div>`;
  const BP = await WD.bibParas().catch(() => []), NCs = new Set(docNoCite()), stale = [], unk = [];   // obras de la bibliografía sin cita en el texto
  for (const x of BP) { const p = paperFromText(x.t); if (p) { if (!by.has(p.id) && !NCs.has(p.id) && !stale.includes(p)) stale.push(p); } else if (!x.gp) unk.push(x.t); }
  if (stale.length) h += `<div class="warn">⚠ En la bibliografía pero <b>sin cita en el texto</b>: ${stale.map(p => `<a href="#" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">${nt(`${pName(p)} (${p.year || sinA()})`)}</a>`).join(', ')}. Cítalos (clic) o pulsa «Actualizar» para quitarlos de la bibliografía de GPaper.</div>`;
  if (unk.length) h += `<div class="warn">⚠ ${unk.length} ${unk.length === 1 ? 'referencia escrita a mano no está' : 'referencias escritas a mano no están'} en GPaper, así que no puedo comprobar si se citan: ${nt(unk.slice(0, 3).map(t => '«' + shortT(t, 8) + '»').join(', '))}${unk.length > 3 ? '…' : ''}</div>`;
  if (ok.length) h += `<details class="tbf" id="citBox"${GPW.citOpen !== false ? ' open' : ''}><summary>❝ Papers citados (${ok.length})</summary>` + ok.map(p => { const L = by.get(p.id); return `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo otra vez donde está el cursor">❝</button> <b data-go="${esc(L[0].tag)}" title="Ir a la primera cita">${nt(lb(p))}</b> · ${L.length} ${L.length === 1 ? 'vez' : 'veces'}${nolc.includes(p) ? ' · <small>sin página</small>' : ''} <button class="lnk" data-ed="${esc(p.id)}" title="Corregir sus datos">✎</button><br><small>${L.map((x, i) => `<a href="#" data-go="${esc(x.tag)}" data-n="${i}"${NT}>${esc(x.h || tr('Sin título'))}${x.loc ? ', ' + esc(locLbl(x.loc)) : ''}</a>${x.loc ? ` <a href="#" class="pdfl" data-pdf="${esc(p.id)}" data-loc="${esc(x.loc)}" title="Abrir el PDF en esta página">📄</a>` : ''}`).join(' · ')}</small></div>`; }).join('') + '</details>';
  else h += '<p class="small">Aún no hay citas. Ve a <b>❝ Citar</b> o escribe <b>@</b> y el autor en el texto.</p>';
  const NC = docNoCite().filter(id => !by.has(id)).map(id => GPW.lib.get(id));
  if (NC.length) h += `<p class="small"><b>Solo en la bibliografía</b> (a propósito, sin cita en el texto):</p>` + NC.map(p => `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">❝</button> ${nt(lb(p))} <button class="lnk" data-nc="${esc(p.id)}" title="Quitarlo de la bibliografía">✕</button></div>`).join('');
  const W1 = G.W.filter(x => x.h), secOf = t => db.sections.find(s => nrm(s.name) === nrm(t) || (nrm(t).includes(nrm(s.name)) && nrm(s.name).length > 3));
  if (W1.length) h += '<h5>Por capítulo</h5>' + W1.map(x => { const s = secOf(x.h), cited = new Set([...by.entries()].filter(([, L]) => L.some(y => y.h1 === x.h)).map(([id]) => id)), M = s ? db.papers.filter(p => secHas(p, s.id) && !cited.has(p.id)) : [];
    return `<div class="dl">${nt(x.h, 'b')} · ${x.n.toLocaleString(uiLoc())} palabras${s ? ` · <small>sección ${nt(`«${s.name}»`)}: ${M.length ? 'faltan por citar ' + M.slice(0, 8).map(p => `<a href="#" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">${nt(`${pName(p)} (${p.year || sinA()})`)}</a>`).join(', ') + (M.length > 8 ? '…' : '') : 'todos citados ✔'}</small>` : ''}</div>`; }).join('');
  { const EX = new Set(DS.get('gpx') || []), NCb = docNoCite().filter(id => !by.has(id)).map(id => GPW.lib.get(id));   // editar qué obras salen en la bibliografía
    const LL = await WD.list().catch(() => []), BT = LL.filter(x => isBibTag(x.tag)).map(x => x.tag), cfg = bibCfg(), XL = citeCtx(LL.filter(x => docCites()[x.tag.slice(3)]).map(x => docCites()[x.tag.slice(3)])), SP = bibSplit(XL, LL), BM = DS.get('gpbm') || {}, lostN = SP.lost.filter(p => !SP.late.includes(p));
    if (!BT.length) BT.push('gp:bib');   // las bibliografías del documento: título y qué obras lleva cada una; y sus apartados
    const SL = SP.slots, many = SL.length > 1, FO = BIB_F(), nO = n => n === 1 ? '1 obra' : n + ' obras', cnt = t => nO(SP.get(t).filter(p => !EX.has(p.id)).length), bl = blNow();
    const asg = p => many ? ` <select class="bbm" data-bm="${esc(p.id)}" title="En qué lista va"><option value="">${BM[p.id] && SL.includes(BM[p.id]) ? 'Según su cita o cada lista' : tr('Va en') + ': ' + esc(SL.filter(t => SP.get(t).includes(p)).map(bibLbl).join(', ') || tr('ninguna'))}</option>${SL.map(t => `<option value="${esc(t)}"${BM[p.id] === t ? ' selected' : ''}${NT}>${tr('Solo en')}: ${esc(bibLbl(t))}</option>`).join('')}</select>` : '';
    const aut = bibAuto() && BT.length > 1, lleva = t => `<label>Lleva <select data-bf="${esc(t)}">${aut && BT.includes(t) ? `<option value=""${cfg[t]?.f ? '' : ' selected'}>Automático: las citadas encima de ella</option>` : ''}${FO.map(([v, l]) => `<option value="${esc(v)}"${(aut && BT.includes(t) ? cfg[t]?.f : bibF(t, BT.length)) === v ? ' selected' : ''}${NT}>${esc(l)}</option>`).join('')}</select></label>`;
    h += `<details class="tbf" id="bibBox"${GPW.bbOpen ? ' open' : ''}><summary>📚 Bibliografías y sus obras (${ok.filter(p => !EX.has(p.id)).length + NCb.length} obras)</summary>`
      + `<label class="chk" title="Lo que elijas a mano en una lista, una obra o una cita se respeta"><input type="checkbox" id="bbAuto"${bibAutoUI(BT.length > 1) ? ' checked' : ''}> Con varias bibliografías, cada una lleva solo lo citado encima de ella (desde la anterior)</label>`
      + ordBox('*', true)
      + (many ? `<label class="bbt">Las citas nuevas van a <select id="bbTo"><option value="">Según lo que lleve cada lista</option>${SL.map(t => `<option value="${esc(t)}"${bl === t ? ' selected' : ''}${NT}>${esc(bibLbl(t))}</option>`).join('')}</select></label>` : '')
      + BT.map((t, i) => `<div class="bbl"><label>${BT.length > 1 ? `Bibliografía ${i + 1}: título` : 'Título de la bibliografía'} <input data-bh="${esc(t)}" value="${esc(bibHead(t))}" placeholder="${cfg[t]?.ha ? 'Sin título: usa el tuyo de encima' : 'Sin título'}" autocomplete="off"></label>`
        + (many ? lleva(t) : '')
        + ordBox(t)
        + `<small>${cnt(t)} · <a href="#" data-bgo="${esc(t)}">Ir</a>${BT.length > 1 ? ` · <a href="#" data-bdel="${esc(t)}">Quitarla</a>` : ''}</small>`
        + bibKids(t).map(k => `<div class="bbs"><label>Apartado <input data-bh="${esc(k)}" value="${esc(bibHead(k))}" placeholder="Sin título" autocomplete="off"></label>${lleva(k)}${ordBox(k)}<small>${cnt(k)} · <a href="#" data-bdel="${esc(k)}">Quitar el apartado</a></small></div>`).join('')
        + `<div class="bbs bbn"><input data-bsn="${esc(t)}" placeholder="Apartado dentro, p. ej. Fuentes primarias" autocomplete="off"><button class="mini" data-bsa="${esc(t)}">＋ Apartado</button><label class="small" title="Crea también la sección de bibliografía en GPaper y enlaza el apartado a ella"><input type="checkbox" data-bsg="${esc(t)}"> también en GPaper</label></div>`
        + (bibL().length ? `<div class="bbs bbn"><button class="mini" data-bus="${esc(t)}" title="Un apartado por cada sección de bibliografía de GPaper; mover un paper de sección allí lo mueve aquí">📚 Usar las secciones de GPaper</button></div>` : '') + '</div>').join('')
      + (bibGone().length ? `<div class="warn">⚠ ${nt(bibGone().map(k => '«' + bibHead(k) + '»').join(', '))}: su sección de bibliografía ya no está en GPaper. Lleva solo las obras que le asignes; cámbialo en «Lleva» o quita el apartado.</div>` : '')
      + `<p class="small">Déjalo vacío si ya tienes tu propio título encima. Con 📍 en un título del documento, se usa ese y no se pone otro. Los <b>apartados</b> van dentro, con su subtítulo.</p>`
      + `<div class="bbl"><label>Otra bibliografía donde está el cursor <input id="bbNew" placeholder="Su título, p. ej. Fuentes primarias" autocomplete="off"></label><button class="mini" id="bbAdd">＋ Añadir aquí</button></div>`
      + (SP.late.length ? `<div class="warn">Citadas debajo de la última bibliografía: ${nt(SP.late.map(p => lb(p)).join(', '))}. Saldrán en la próxima que pongas debajo.</div>` : '')
      + (lostN.length ? `<div class="warn">⚠ No salen en ninguna bibliografía: ${nt(lostN.map(p => lb(p)).join(', '))}. Asígnalas abajo o pon una lista con «Las que no van en ninguna otra».</div>` : '')
      + `<p class="small"><b>Obras</b>: desmarca una citada para que no salga. Las añadidas sin cita llevan 📚.${many ? ' Con el desplegable, una obra va solo en la lista que elijas; para mover una sola cita, pon el cursor en ella (Editar cita).' : ''}</p>`
      + ok.map(p => `<div class="bbo"><label class="chk"><input type="checkbox" data-bbx="${esc(p.id)}"${EX.has(p.id) ? '' : ' checked'}> ${nt(lb(p))}</label>${asg(p)}</div>`).join('')
      + NCb.map(p => `<div class="bbo"><label class="chk"><input type="checkbox" data-nc="${esc(p.id)}" checked> 📚 ${nt(lb(p))}</label>${asg(p)}</div>`).join('')
      + `<input id="bbQ" type="search" placeholder="＋ Añadir una obra sin citarla: busca autor o título" autocomplete="off"><div id="bbR"></div></details>`; }
  h += `<h5>Herramientas</h5><details class="tbf" id="tbBox"${GPW.tbOpen ? ' open' : ''}><summary>▦ Tabla de síntesis</summary><p class="small">Una tabla donde está el cursor, con una fila por paper y su cita viva.</p><label>Papers <select id="tbSrc"><option value="l">Los de la lista de Citar</option>${secTree().map(({s}) => `<option value="s:${esc(s.id)}"${NT}>${tr('Sección')}: ${esc(secPath(s.id))}</option>`).join('')}${db.tags.map(t => `<option value="t:${esc(t.id)}"${NT}>${tr('Etiqueta')}: ${esc(t.name)}</option>`).join('')}</select></label>
    <div id="tbCols" class="opts"><label><input type="checkbox" value="venue" checked> Revista</label> <label><input type="checkbox" value="type"> Tipo</label> <label><input type="checkbox" value="tags"> Etiquetas</label> <label><input type="checkbox" value="snotes" checked> Notas de la sección</label> <label><input type="checkbox" value="gen"> Notas generales</label></div>
    <button id="bTbl" class="pri">Insertar tabla donde está el cursor</button></details>`;
  h += `<label>Papers de una sección aún sin citar <select id="dSec"><option value="">Elige una sección…</option>${S.map(s => `<option value="${esc(s.id)}" ${s.id === sec ? 'selected' : ''}${NT}>${esc(s.name)}</option>`).join('')}</select></label>`
    + (sec ? (miss.length ? miss.map(p => `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">❝</button> <span${NT}>${esc(pName(p))} (${esc(p.year || sinA())}) · <small>${esc(p.alias || p.title)}</small></span></div>`).join('') : '<p class="small">Todos los de esa sección están citados.</p>') : '');
  $('#docInfo').innerHTML = h;
  $('#tbBox').ontoggle = e => { GPW.tbOpen = e.target.open; };
  if ($('#bibBox')) { $('#bibBox').ontoggle = e => { GPW.bbOpen = e.target.open; }; $('#bbQ').oninput = bbFind; }
  if ($('#citBox')) $('#citBox').ontoggle = e => { GPW.citOpen = e.target.open; };
  $('#dSec').onchange = e => { GPW.docSec = e.target.value; drawDoc(); };
}

/* ---- v40.27: pestaña Exportar: copia para entregar, Typst, LaTeX y solo la bibliografía ---- */
function drawExp() {
  if (!GPW.lib) { $('#expInfo').innerHTML = ''; return; }
  const tySt = ({apa: 'APA', apa2: 'APA', ieee: 'IEEE', chicago_af: 'Chicago autor-fecha', chicago_nb: 'Chicago notas', mla: 'MLA', vancouver: 'Vancouver', vancouver2: 'Vancouver', une_nf: 'ISO 690 autor-fecha', une_num: 'ISO 690 numérico'})[docStyle()], txSt = TEX_ST[docStyle()], O = GPW.expO || {};
  const sel = (id, v) => (O[id] === v ? ' selected' : '');
  let h = `<div class="xc"><div class="xh"><i>📝</i><div><b>Copia para entregar</b><small>Un .docx con las citas y la bibliografía como texto normal, para quien no tiene GPaper. Tu documento sigue vivo.</small></div><button class="pri" id="bCopy">Crear</button></div></div>`;
  h += `<details class="xc tyf" id="tyBox"${GPW.tyOpen ? ' open' : ''}><summary><i>T</i><div><b>Typst</b><small>Un .zip para typst.app o VS Code</small></div></summary><p class="small"><code>main.typ</code> (el texto, con títulos, listas, tablas, notas, figuras y citas), <code>plantilla.typ</code> (el diseño), <code>refs.bib</code> y las imágenes.</p>
    <label>Plantilla <select id="tyPl"><option value="tesis">Tesis o TFG (portada, índice, capítulos)</option><option value="articulo"${sel('tyPl', 'articulo')}>Artículo</option></select></label>
    <label>Citas <select id="tyCit">${tySt ? `<option value="typst">De Typst (@clave), estilo ${tySt}</option>` : ''}<option value="texto"${sel('tyCit', 'texto')}>Igual que en Word (texto fijo)</option></select></label>
    ${tySt ? '' : '<p class="small">Tu estilo no tiene equivalente en Typst: las citas y la bibliografía salen tal como están en Word.</p>'}
    <div class="acts2"><button id="bTyp" class="pri">⬇ Typst (.zip)</button><button id="bTyV" title="Para el paquete gpapers de Typst, que lee este .docx directamente: guarda las claves en el documento y mantiene refs.bib al día en tu Drive">🔗 En vivo con Typst${DS.get('gpk') ? ' ✔' : ''}</button></div></details>`;
  h += `<details class="xc tyf" id="txBox"${GPW.txOpen ? ' open' : ''}><summary><i>∑</i><div><b>LaTeX / Overleaf</b><small>Un .zip que se sube tal cual a Overleaf</small></div></summary><p class="small"><code>main.tex</code> (el documento completo, con citas de biblatex), <code>refs.bib</code> y las imágenes.</p>
    <label>Clase <select id="txPl"><option value="tesis">Tesis o TFG (report, con capítulos)</option><option value="articulo"${sel('txPl', 'articulo')}>Artículo (article)</option></select></label>
    <label>Citas <select id="txCit">${txSt ? `<option value="latex">De biblatex (\\cite), estilo ${txSt}</option>` : ''}<option value="texto"${sel('txCit', 'texto')}>Igual que en Word (texto fijo)</option></select></label>
    ${txSt ? '' : '<p class="small">Tu estilo no tiene equivalente en biblatex: las citas y la bibliografía salen tal como están en Word.</p>'}
    <div class="acts2"><button id="bTex" class="pri">⬇ LaTeX (.zip)</button></div></details>`;
  h += `<details class="xc" id="bbBox"${GPW.bbOpen ? ' open' : ''}><summary><i>📖</i><div><b>Solo la bibliografía</b><small>Las obras de este documento, en BibTeX o en texto</small></div></summary>
    <label>Formato <select id="bbF"><option value="txt">Texto con el estilo del documento (.txt)</option><option value="bib"${sel('bbF', 'bib')}>BibTeX (.bib), para Zotero, Mendeley o LaTeX</option></select></label>
    <div class="acts2"><button id="bBbD" class="pri">⬇ Descargar</button><button id="bBbC" title="Copiar al portapapeles, con cursivas, para pegar en un correo o en otro documento">📋 Copiar</button></div></details>`;
  if (GPW.tyAv?.length) h += `<div class="warn"><b>Avisos de la última exportación</b><ul>${GPW.tyAv.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  if (GPW.lastExp) h += `<div class="okb">✔ Última exportación: ${nt(GPW.lastExp)}</div>`;
  $('#expInfo').innerHTML = h;
  for (const [id, k] of [['tyBox', 'tyOpen'], ['txBox', 'txOpen'], ['bbBox', 'bbOpen']]) $('#' + id).ontoggle = e => { GPW[k] = e.target.open; };
  $('#expInfo').onchange = e => { if (e.target.tagName === 'SELECT') (GPW.expO ||= {})[e.target.id] = e.target.value; };
}
const expDone = what => { GPW.lastExp = tr(what) + (isEn() ? ', at ' : ', a las ') + new Date().toLocaleTimeString(uiLoc(), {hour: '2-digit', minute: '2-digit'}); if ($('#t-exp').classList.contains('on')) drawExp(); };
function zipNames(b) {   // los nombres de las partes de un .docx (directorio central del zip)
  const u16 = i => b[i] | b[i + 1] << 8, u32 = i => (u16(i) | u16(i + 2) << 16) >>> 0; let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw Error('el documento no es un .docx');
  const n = u16(e + 10), dec = new TextDecoder(), out = []; let p = u32(e + 16);
  for (let k = 0; k < n; k++) { const nl = u16(p + 28), xl = u16(p + 30), cl = u16(p + 32); out.push(dec.decode(b.subarray(p + 46, p + 46 + nl))); p += 46 + nl + xl + cl; }
  return out.filter(x => !x.endsWith('/'));
}
function unwrapGp(xml) {   // quita los controles de contenido de GPaper (w:sdt con etiqueta gp:…) y deja su contenido como texto normal
  const decl = (/^<\?xml[^>]*\?>/.exec(xml) || [''])[0], d = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  if (d.getElementsByTagName('parsererror').length) return xml;
  const L = [...d.getElementsByTagNameNS(W, 'sdt')].reverse(); let n = 0;   // de dentro afuera
  for (const s of L) { const pr = [...s.children].find(x => x.localName === 'sdtPr'), tg = pr && [...pr.children].find(x => x.localName === 'tag'), v = tg?.getAttributeNS(W, 'val') || tg?.getAttribute('w:val') || '';
    if (!/^gp:/.test(v)) continue; if (v === 'gp:ghost') { s.remove(); n++; continue; } const c = [...s.children].find(x => x.localName === 'sdtContent');
    if (c) while (c.firstChild) s.parentNode.insertBefore(c.firstChild, s); s.remove(); n++; }
  return n ? decl + new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>/, '') : xml;
}
async function exportClean() {   // copia para entregar: el .docx de ahora, sin controles de GPaper ni el complemento; el documento abierto no cambia
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  if (autoBib()) await updateAll(true).catch(() => {});
  const [docx, cv] = await Promise.all([WD.docx(), conv()]);
  if (docx[0] !== 0x50 || docx[1] !== 0x4b) return toast('Este Word no deja leer el archivo completo. Usa Ajustes → Quitar el complemento sobre una copia guardada con otro nombre.', 7000);
  const dec = new TextDecoder(), files = [];
  for (const n of zipNames(docx)) {
    if (/^word\/webextensions\//i.test(n)) continue;   // el complemento y sus datos (las citas) no van en la copia
    let b = cv.call('parte', docx, n), t = null;
    if (/^word\/(document|footnotes|endnotes|header\d*|footer\d*)\.xml$/i.test(n)) t = unwrapGp(dec.decode(b));
    else if (n === '_rels/.rels') t = dec.decode(b).replace(/<Relationship\b[^>]*webextensiontaskpanes[^>]*\/>/gi, '');
    else if (n === '[Content_Types].xml') t = dec.decode(b).replace(/<Override\b[^>]*PartName="\/word\/webextensions\/[^"]*"[^>]*\/>/gi, '');
    files.push([n, t ?? b]);
  }
  const nom = (docName().replace(/\.docx?$/i, '') || 'documento') + (isEn() ? ' (to hand in).docx' : ' (para entregar).docx');
  download(zipStore(files), nom, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  toast(`Descargado «${nom}»: las citas y la bibliografía van como texto normal.`, 5000); expDone('copia para entregar');
  return files;
}
async function bibOnly(copy) {   // solo la bibliografía de este documento: texto con el estilo, BibTeX o al portapapeles
  const C = docCites(), on = (await WD.list()).filter(x => C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  if (!X.L.length) return toast('Aún no hay obras citadas en este documento.');
  const html = bibHtml(X), d = document.createElement('div'); d.innerHTML = html; const txt = [...d.querySelectorAll('p')].map(p => p.textContent.trim()).join('\r\n\r\n'), nom = docName().replace(/\.docx?$/i, '') || 'documento';
  if (copy) { try { await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([txt], {type: 'text/plain'})})]); } catch (e) { await navigator.clipboard.writeText(txt); }
    return toast(`${X.L.length} obras copiadas: pégalas donde quieras.`); }
  if ($('#bbF').value === 'bib') { const {bib} = await tyKeys(); download(bib + '\n', nom + '.bib', 'application/x-bibtex'); expDone('BibTeX'); return bib; }
  download('﻿' + txt + '\r\n', nom + (isEn() ? ' - bibliography.txt' : ' - bibliografía.txt'), 'text/plain;charset=utf-8'); expDone('bibliografía en texto'); return txt;
}

/* ---- Lo citado, a Drive: GPaper lo enseña en la ficha de cada paper («Citado en…») ---- */
const repName = () => (GPW.pj === 'main' ? 'gpapers-word-' : `gpapers-p-${GPW.pj}-word-`) + docId() + '.json';
function docName() { try { const u = Office.context.document.url || '';   // v0.58: solo se traducen los %XX que lo son: «Tesis 100%.docx» es un nombre válido
  return (u.split(/[\\/]/).pop() || '').replace(/(%[0-9a-f]{2})+/gi, x => { try { return decodeURIComponent(x); } catch (e) { return x; } }) || 'Documento de Word'; } catch (e) { return 'Documento de Word'; } }
async function docMoves() {   // lo que se movió desde GPaper solo en este documento (gpapers-word-m-<doc>-…): pasa a las obras asignadas a mano (gpbm) y el archivo se borra
  const pre = (GPW.pj === 'main' ? 'gpapers-word-m-' : `gpapers-p-${GPW.pj}-word-m-`) + docId() + '-', F = (await syLs(GPW.tok, `name contains '${pre}'`)).filter(f => f.name.startsWith(pre)); if (!F.length) return;
  const M = DS.get('gpbm') || {}, J = []; for (const f of F) { try { const j = await syGet(GPW.tok, f.id); if (syOk(j) && j.kind === 'wordmove' && typeof j.pid === 'string') J.push(j); await syDel(GPW.tok, f.id); } catch (e) { console.debug('[move]', e); } }
  let n = 0; for (const j of J.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))) { const t = typeof j.slot === 'string' ? j.slot : ''; if (t && !(t === 'gp:bib' || isBibTag(t) || bibCfg()[t])) continue; if (t) M[j.pid] = t; else delete M[j.pid]; n++; }
  if (!n) return; DS.put('gpbm', M); await DS.save(); await updateAll(true); toast(`${n === 1 ? 'Una obra cambiada' : n + ' obras cambiadas'} de lista desde GPaper.`, 4000); drawDoc();
}
async function docReport() {
  if (!GPW.tok || !GPW.lib) return;
  await docMoves().catch(e => console.debug('[move]', e));   // v40.40
  const by = await docState(), cites = {};
  for (const [id, L] of by) if (GPW.lib.has(id)) cites[id] = {n: L.length, at: [...new Set(L.map(x => x.h).filter(Boolean))].slice(0, 30), locs: L.map(x => x.loc).filter(Boolean).slice(0, 30)};
  let slots;   // con varias listas, en cuál va cada obra (para moverla desde la ficha de GPaper solo en este documento)
  try { const L0 = await WD.list(), C = docCites(), on = L0.filter(x => !isBibTag(x.tag) && C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)])), SP = bibSplit(X, L0), M = DS.get('gpbm') || {};
    if (SP.slots.length > 1) { slots = SP.slots.map(k => ({k, n: bibLbl(k)})); for (const t of SP.slots) for (const p of SP.get(t)) if (cites[p.id]) (cites[p.id].bl ||= []).push(t); for (const id of Object.keys(cites)) if (M[id]) cites[id].bm = M[id]; } } catch (e) { console.debug('[rep]', e); }
  const body = JSON.stringify({app: 'gpapers', kind: 'word', v: 1, doc: {id: docId(), name: docName()}, pj: GPW.pj, at: new Date().toISOString(), cites, ...slots ? {slots} : {}}), sig = syHash(body.replace(/"at":"[^"]*"/, ''));
  await tySync().catch(e => console.debug('[typst]', e));   // el .bib para el paquete de Typst
  if (sig === GPW.repSig) return;
  const name = repName(), f = (GPW.files || []).find(x => x.name === name) || (await syLs(GPW.tok, `name = '${name}'`))[0];
  { const r = await syUpload(GPW.tok, f?.id, name, body, 'application/json'); GPW.repSig = sig; if (!f && r?.id) (GPW.files ||= []).push({id: r.id, name}); }
}

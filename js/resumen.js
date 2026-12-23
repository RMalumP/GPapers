/* ===== Resumen de anotaciones (Exportar → «🖍 Resumen de anotaciones…») =====
   Para los papers del alcance de Exportar (seleccionados, los visibles con los filtros o todos), en su orden: la cita completa
   en el estilo elegido y debajo sus subrayados, zonas y notas, por página y de arriba abajo. Se descarga en Word (.docx), PDF o Markdown. */
const annKind = a => a.k === 'note' ? 'Nota' : a.k === 'area' ? 'Zona' : a.k === 'ink' ? 'Trazo a mano' : a.s === 'x' ? 'Tachado' : a.s === 'u' ? 'Línea' : 'Subrayado';   // el nombre de cada anotación, para todo lo que se exporta
function sumData() {
  const o = ex(), L = exList();
  return L.map(p => ({p, cite: cite(p, o), pdfs: PDF_N.map(n => p[pdfF(n)]).filter(pf => pf && Array.isArray(pf.ann) && pf.ann.length).map(pf => ({name: pf.name || 'PDF', ep: isEpub(pf.name), L: annSorted(pf.ann)}))}))
    .filter(x => x.pdfs.length);
}
const sumOne = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
const sumFile = ext => `Resumen de anotaciones ${dayISO()}.${ext}`;
function sumOpen() {
  let d = $('#sum'); if (!d) { d = document.createElement('dialog'); d.id = 'sum'; document.body.append(d); }
  sumDraw(); if (!d.open) d.showModal();
}
function sumDraw() {
  const d = $('#sum'), o = ex(), D = sumData(), n = D.reduce((s, x) => s + x.pdfs.reduce((t, f) => t + f.L.length, 0), 0), all = exList().length;
  d.innerHTML = `<div class="dh"><h2>🖍 Resumen de anotaciones</h2><div class="dbtn"><button data-onclick="$('#sum').close()">Cerrar ✕</button></div></div>
    <p>La cita completa de cada paper (${esc(styName(o.style) || o.style)}, el estilo de Exportar) y debajo sus subrayados, comentarios y notas, por página.</p>
    <label>Papers <select data-onchange="exsSet(this.value); sumDraw()"><option value="sel" ${EXS === 'sel' ? 'selected' : ''} ${SEL.size ? '' : 'disabled'}>Seleccionados (${SEL.size})</option><option value="vis" ${EXS === 'vis' ? 'selected' : ''}>Visibles con los filtros (${visible().length})</option><option value="all" ${EXS === 'all' ? 'selected' : ''}>Todos (${db.papers.length})</option>${citOpt()}</select></label>
    <p class="sumn">${D.length ? `<b>${D.length}</b> ${D.length === 1 ? 'paper' : 'papers'} con anotaciones (${n} en total)${all > D.length ? `; los otros ${all - D.length} no tienen y no salen` : ''}.` : 'Ninguno de estos papers tiene anotaciones en sus PDF.'}</p>
    <div class="row"><button class="pri" data-onclick="sumSave('docx')" ${D.length ? '' : 'disabled'}>⬇ Word (.docx)</button><button data-onclick="sumSave('pdf')" ${D.length ? '' : 'disabled'}>⬇ PDF</button><button data-onclick="sumSave('md')" ${D.length ? '' : 'disabled'}>⬇ Markdown (.md)</button></div>
    <h3>📝 Borrador para escribir</h3><p>Un Word para empezar a escribir encima: un apartado por paper con cada subrayado entre comillas y su cita en el texto (${esc(styName(mainSty()))}, el estilo principal) y la página, tus comentarios y las notas del paper debajo, y la bibliografía al final.</p>
    <div class="row"><button class="pri" data-onclick="drSave()" ${drData().length ? '' : 'disabled'}>⬇ Borrador en Word (.docx)</button><small>${drData().length} ${drData().length === 1 ? 'paper' : 'papers'} con subrayados o notas</small></div>`;
}
async function sumSave(fmt) {
  const D = sumData(); if (!D.length) return;
  try {
    if (fmt === 'md') download(sumMd(D), sumFile('md'), 'text/markdown');
    else if (fmt === 'docx') download(sumDocx(D), sumFile('docx'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    else { toast('Preparando el PDF…', [], 2000); const bad = new Set(); download(await sumPdf(D, bad), sumFile('pdf'), 'application/pdf');
      if (bad.size) toast(`El PDF no puede escribir estos caracteres y pone «?»: ${[...bad].slice(0, 12).join(' ')}${bad.size > 12 ? '…' : ''}. En Word salen bien.`, [{t: '⬇ Word (.docx)', fn: () => sumSave('docx')}], 9000); }
  } catch (e) { say('No se pudo crear el resumen: ' + e.message); }
}
function sumMd(D) {
  const out = [`# Resumen de anotaciones`, '', `_${D.length} ${D.length === 1 ? 'paper' : 'papers'} · ${new Date().toLocaleDateString(uiLoc())}_`];
  for (const x of D) {
    out.push('', `## ${x.cite}`);
    for (const f of x.pdfs) {
      if (x.pdfs.length > 1) out.push('', `### ${f.name}`);
      out.push('');
      for (const a of f.L) out.push(`- **${annPg(a, f.ep)}** · ${annKind(a)}${a.t ? `: «${sumOne(a.t)}»` : ''}${a.m ? `\n  ${a.k === 'note' ? '' : '*Comentario:* '}${a.m.trim().replace(/\n/g, '\n  ')}` : ''}`);
    }
  }
  return out.join('\n') + '\n';
}
function sumDocx(D) {
  const P = (inner, ppr = '') => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${inner}</w:p>`, R = (t, rpr = '') => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  const body = [P(R('Resumen de anotaciones'), '<w:pStyle w:val="Heading1"/>'), P(R(`${D.length} ${D.length === 1 ? 'paper' : 'papers'} · ${new Date().toLocaleDateString(uiLoc())}`, '<w:i/><w:sz w:val="20"/>'), '<w:spacing w:after="240"/>')];
  for (const x of D) {
    body.push(P(docxRuns(x.cite), '<w:keepNext/><w:spacing w:before="280" w:after="100"/><w:ind w:left="720" w:hanging="720"/>'));
    for (const f of x.pdfs) {
      if (x.pdfs.length > 1) body.push(P(R(f.name, '<w:b/><w:sz w:val="20"/>'), '<w:keepNext/><w:spacing w:before="80" w:after="40"/><w:ind w:left="360"/>'));
      for (const a of f.L) {
        const col = /^#[0-9a-f]{6}$/i.test(a.c) ? a.c.slice(1) : 'FFD400';
        body.push(P(R('■ ', `<w:color w:val="${col}"/><w:sz w:val="20"/>`) + R(`${annPg(a, f.ep)}  `, '<w:b/><w:sz w:val="22"/>') + (a.t ? R(`«${sumOne(a.t)}»`, '<w:sz w:val="22"/>') : R(annKind(a), '<w:i/><w:sz w:val="22"/>')), '<w:spacing w:after="40"/><w:ind w:left="360"/>'));
        if (a.m) a.m.trim().split('\n').forEach(l => body.push(P(R(l, '<w:i/><w:sz w:val="21"/>'), '<w:spacing w:after="40"/><w:ind w:left="720"/>')));
      }
    }
  }
  return docxPack(body.join(''));
}
/* ---- Borrador para escribir: los subrayados como citas textuales y las notas, para empezar a escribir encima en Word ---- */
function drData() {
  return exList().map(p => ({p, pdfs: PDF_N.map(n => p[pdfF(n)]).filter(pf => pf && Array.isArray(pf.ann) && pf.ann.some(a => a.t || a.m)).map(pf => ({name: pf.name || 'PDF', ep: isEpub(pf.name), L: annSorted(pf.ann).filter(a => a.t || a.m)})), notes: pNotes(p)}))
    .filter(x => x.pdfs.length || x.notes.length);
}
function drQuote(p, a, ep) {   // [texto, cita, bloque]: «subrayado» (Autor, año, p. N); en APA, 40 palabras o más en bloque
  const st = mainSty(), o = ex(), loc = ep && !a.pg ? 'cap. ' + (a.p + 1) : annPp(a), ci = secCite(STYLES[st].inText(p, o, loc)[0]?.t || '', a.sc?.w ? a.sc : null, o, st), t = sumOne(a.t), en = o.lang === 'en';
  const block = /^apa|^derecho/.test(st) && t.split(/\s+/).length >= 40;
  return [block ? (/[.!?…]$/.test(t) ? t : t + '.') : en ? `“${t}”` : `«${t}»`, ci, block];
}
function drSave() {
  const X = drData(); if (!X.length) return;
  const P = (inner, ppr = '') => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${inner}</w:p>`, R = (t, rpr = '') => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  const o = ex(), st = mainSty(), body = [P(R('Borrador'), '<w:pStyle w:val="Heading1"/>'), P(R(`${X.length} ${X.length === 1 ? 'paper' : 'papers'} · ${new Date().toLocaleDateString(uiLoc())} · citas en ${styName(st) || st}`, '<w:i/><w:sz w:val="20"/>'), '<w:spacing w:after="240"/>')];
  for (const x of X) {
    const head = STYLES[st].inText(x.p, o, '').slice(-1)[0]?.t || '';   // la forma narrativa (García y López (2021)) como título del apartado
    body.push(P(R(citeTxt(head) + ' · ') + docxRuns(x.p.alias || x.p.title), '<w:pStyle w:val="Heading2"/>'));
    for (const f of x.pdfs) for (const a of f.L) {
      if (a.t) { const [t, ci, block] = drQuote(x.p, a, f.ep); body.push(P(docxRuns(t) + R(' ') + docxRuns(ci), block ? '<w:ind w:left="720"/>' : '')); }
      if (a.m) a.m.trim().split('\n').filter(l => l.trim()).forEach((l, i) => body.push(P((i ? '' : R(a.t ? 'Comentario: ' : `Nota (${annPg(a, f.ep)}): `, '<w:b/><w:i/><w:color w:val="555555"/>')) + R(l, '<w:i/><w:color w:val="555555"/>'), '<w:ind w:left="360"/>')));
    }
    for (const n of x.notes) String(n.content).trim().split('\n').forEach((l, i) => body.push(P((i ? '' : R(`[${noteLabel(n)}] `, '<w:b/><w:color w:val="555555"/>')) + noteRuns(l), '<w:ind w:left="360"/>')));
  }
  const Ls = X.map(x => x.p), sx = yearSuffixes(Ls, o);
  body.push(P(R(o.lang === 'en' ? 'References' : 'Referencias'), '<w:pStyle w:val="Heading1"/><w:pageBreakBefore/>'));
  [...Ls].sort((a, b) => COLL.compare(sortKeyOf(a, o.particles), sortKeyOf(b, o.particles)) || (+a.year || 0) - (+b.year || 0))
    .forEach(p => body.push(P(docxRuns(cite(p, o, sx.get(p.id))), '<w:ind w:left="720" w:hanging="720"/>')));
  download(docxPack(body.join('')), `Borrador ${dayISO()}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
/* Letras que Times estándar no tiene (griego, cirílico, ő, ł, ≥, −…): Liberation Sans, que ya viene con PDF.js (lib/pdfjs/standard_fonts). pdf-lib solo mete fuentes
   propias con otra librería (fontkit); aquí se hace a mano: el .ttf entero, con sus anchos y su tabla para copiar y buscar el texto (ToUnicode). */
function ttfRead(b) {   // lo justo de un .ttf: qué dibujo es cada carácter (cmap, formatos 4 y 12) y cuánto mide (hmtx)
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), T = {}; for (let i = 0; i < v.getUint16(4); i++) { const o = 12 + i * 16; T[String.fromCharCode(...b.subarray(o, o + 4))] = v.getUint32(o + 8); }
  const em = v.getUint16(T.head + 18), box = [36, 38, 40, 42].map(k => v.getInt16(T.head + k) * 1000 / em), asc = v.getInt16(T.hhea + 4) * 1000 / em, desc = v.getInt16(T.hhea + 6) * 1000 / em, nh = v.getUint16(T.hhea + 34), n = v.getUint16(T.maxp + 4), G = new Map();
  const wd = g => v.getUint16(T.hmtx + Math.min(g, nh - 1) * 4) * 1000 / em, put = (c, g) => { if (g && !G.has(c)) G.set(c, g); };
  for (let i = 0; i < v.getUint16(T.cmap + 2); i++) {
    const o = T.cmap + 4 + i * 8, pl = v.getUint16(o), en = v.getUint16(o + 2), s = T.cmap + v.getUint32(o + 4), f = v.getUint16(s); if (pl !== 0 && !(pl === 3 && (en === 1 || en === 10))) continue;   // solo las tablas Unicode
    if (f === 12) for (let k = 0; k < v.getUint32(s + 12); k++) { const q = s + 16 + k * 12, a = v.getUint32(q), z = v.getUint32(q + 4), g = v.getUint32(q + 8); for (let c = a; c <= z; c++) put(c, g + c - a); }
    if (f === 4) { const x = v.getUint16(s + 6), E = s + 14, S = E + x + 2, Dl = S + x, R = Dl + x;
      for (let k = 0; k < x; k += 2) { const z = v.getUint16(E + k), a = v.getUint16(S + k), d = v.getUint16(Dl + k), r = v.getUint16(R + k);
        for (let c = a; c <= z && c < 0xFFFF; c++) { let g = c; if (r) { g = v.getUint16(R + k + r + (c - a) * 2); if (!g) continue; } put(c, (g + d) & 0xFFFF); } } }
  }
  return {G, wd, n, box, asc, desc};
}
const hex4 = n => n.toString(16).toUpperCase().padStart(4, '0');
async function pdfTtf(L, doc, file) {   // → {has(código), width(texto, tamaño), draw(página, texto, x, y, tamaño)}
  const r = await fetch(vwUrl('standard_fonts/' + file)); if (!r.ok) throw Error('sin ' + file);
  const b = new Uint8Array(await r.arrayBuffer()), F = ttfRead(b), used = new Map(), ref = doc.context.nextRef(), gl = t => [...t].map(ch => { const c = ch.codePointAt(0), g = F.G.get(c) || 0; used.set(g, ch); return g; });
  return {has: c => F.G.has(c), width: (t, size) => [...t].reduce((s, ch) => s + F.wd(F.G.get(ch.codePointAt(0)) || 0), 0) * size / 1000,
    draw(pg, t, x, y, size, col) { const k = pg.node.newFontDictionary('GPU', ref); pg.pushOperators(L.pushGraphicsState(), L.beginText(), L.setFillingRgbColor(col, col, col), L.setFontAndSize(k, size), L.setTextMatrix(1, 0, 0, 1, x, y), L.showText(L.PDFHexString.of(gl(t).map(hex4).join(''))), L.endText(), L.popGraphicsState()); },
    end() {   // al final, cuando ya se sabe qué letras se han usado
      if (!used.size) return; const c = doc.context, name = file.replace(/\.ttf$/, ''), S = [...used].sort((x, y) => x[0] - y[0]), u16 = ch => Array.from({length: ch.length}, (_, i) => hex4(ch.charCodeAt(i))).join('');
      const ff = c.register(c.flateStream(b, {Length1: b.length})), ds = c.register(c.obj({Type: 'FontDescriptor', FontName: name, Flags: 32, FontBBox: F.box, ItalicAngle: /Italic/.test(file) ? -12 : 0, Ascent: F.asc, Descent: F.desc, CapHeight: F.asc, StemV: 80, FontFile2: ff}));
      const chunks = []; for (let i = 0; i < S.length; i += 100) chunks.push(S.slice(i, i + 100));
      const tu = c.register(c.flateStream(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${chunks.map(C => `${C.length} beginbfchar\n${C.map(([g, ch]) => `<${hex4(g)}> <${u16(ch)}>`).join('\n')}\nendbfchar`).join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
      const cid = c.register(c.obj({Type: 'Font', Subtype: 'CIDFontType2', BaseFont: name, CIDSystemInfo: {Registry: L.PDFString.of('Adobe'), Ordering: L.PDFString.of('Identity'), Supplement: 0}, FontDescriptor: ds, CIDToGIDMap: 'Identity', DW: 1000, W: S.flatMap(([g]) => [g, [F.wd(g)]])}));
      c.assign(ref, c.obj({Type: 'Font', Subtype: 'Type0', BaseFont: name, Encoding: 'Identity-H', DescendantFonts: [cid], ToUnicode: tu})); }};
}
async function sumPdf(D, bad = new Set()) {   // PDF con pdf-lib y Times estándar; lo que Times no tiene, con Liberation Sans o Symbol, y lo que tampoco esté ahí (chino, emojis…) sale como «?» y queda en «bad», para avisar
  const PL = await vwPdfLib(), {PDFDocument, StandardFonts, rgb} = PL, doc = await PDFDocument.create();
  const F = {r: await doc.embedFont(StandardFonts.TimesRoman), b: await doc.embedFont(StandardFonts.TimesRomanBold), i: await doc.embedFont(StandardFonts.TimesRomanItalic)};
  const OK = new Set(F.r.getCharacterSet()), nfc = s => String(s).normalize('NFC').replace(/[\u00ad\u200b-\u200d\u2060\ufe0e\ufe0f\ufeff]/g, ''), U = {};
  if ([...nfc(JSON.stringify(D.map(x => [x.cite, x.pdfs])))].some(ch => !OK.has(ch.codePointAt(0)))) {   // la fuente solo se carga si hace falta
    for (const [k, f] of [['r', 'Regular'], ['b', 'Bold'], ['i', 'Italic']]) U[k] = await pdfTtf(PL, doc, `LiberationSans-${f}.ttf`).catch(() => null);
    U.s = await doc.embedFont(StandardFonts.Symbol); U.sOk = new Set(U.s.getCharacterSet()); }
  const std = f => ({width: (t, z) => f.widthOfTextAtSize(t, z), draw: (p, t, x, y, z, c) => p.drawText(t, {x, y, size: z, font: f, color: rgb(c, c, c)})}), Q = {r: std(F.r), b: std(F.b), i: std(F.i), s: U.s && std(U.s)};
  const split = (t, k) => {   // «σ ≥ 5» → [{t, q}]: cada trozo con la letra que lo tiene
    const out = []; for (let ch of t) { const c = ch.codePointAt(0); let q = Q[k]; if (/\s/.test(ch)) ch = ' '; else if (!OK.has(c)) { if (U[k]?.has(c)) q = U[k]; else if (U.sOk?.has(c)) q = Q.s; else { bad.add(ch); ch = '?'; } }
      const l = out.at(-1); if (l && l.q === q) l.t += ch; else out.push({t: ch, q}); } return out; };
  const W = 595.28, H = 841.89, M = 64; let pg = null, y = 0;
  const newPage = () => { pg = doc.addPage([W, H]); y = H - M; };
  const runs = (s, f = 'r') => String(s).replace(/\\\*/g, '\u0001').split(/(\*\*.+?\*\*|\*.+?\*)/).filter(Boolean).map(part => { const b = /^\*\*.+\*\*$/.test(part), i = !b && /^\*.+\*$/.test(part); return {t: (b ? part.slice(2, -2) : i ? part.slice(1, -1) : part).replace(/\u0001/g, '*'), f: b ? 'b' : i ? 'i' : f}; });
  const para = (R, {size = 11, left = 0, hang = 0, before = 0, after = 4, mark = null} = {}) => {   // R: [{t, f}]; hang: la primera línea empieza más a la izquierda
    const words = []; for (const r of R) for (const w of nfc(r.t).split(/(\s+)/)) if (w) words.push({w: /^\s+$/.test(w) ? ' ' : w, P: split(/^\s+$/.test(w) ? ' ' : w, r.f)});
    const lines = []; let line = [], x = 0;
    for (const wd of words) {
      const max = W - 2 * M - left + (lines.length ? 0 : hang), wl = wd.P.reduce((s, p) => s + p.q.width(p.t, size), 0);
      if (wd.w === ' ' && !line.length) continue;
      if (x + wl > max && line.length && wd.w !== ' ') { lines.push(line); line = []; x = 0; }
      if (wd.w === ' ' && !line.length) continue;
      line.push({...wd, x}); x += wl;
    }
    if (line.length) lines.push(line);
    if (!pg || y - before - size * 1.25 < M) newPage(); else y -= before;
    lines.forEach((L, k) => {
      if (y - size * 1.25 < M) newPage();
      y -= size * 1.25; const x0 = M + left - (k ? 0 : hang);
      if (!k && mark) pg.drawRectangle({x: x0 - 12, y: y + 1, width: 7, height: 7, color: mark});
      while (L.length && L[L.length - 1].w === ' ') L.pop();
      const R1 = []; for (const w of L) { let x = w.x; for (const p of w.P) { const l = R1.at(-1); if (l && l.q === p.q) l.t += p.t; else R1.push({...p, x}); x += p.q.width(p.t, size); } }   // cada trozo con la misma letra, de una vez (al copiar del PDF sale el texto seguido)
      for (const p of R1) p.q.draw(pg, p.t, x0 + p.x, y, size, .1);
    });
    y -= after;
  };
  const hex = c => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || ''); return m ? rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : rgb(1, .83, 0); };
  newPage();
  para([{t: 'Resumen de anotaciones', f: 'b'}], {size: 18, after: 2});
  para([{t: `${D.length} ${D.length === 1 ? 'paper' : 'papers'} · ${new Date().toLocaleDateString(uiLoc())}`, f: 'i'}], {size: 10, after: 10});
  for (const x of D) {
    para(runs(x.cite), {size: 12, left: 36, hang: 36, before: 14, after: 5});
    for (const f of x.pdfs) {
      if (x.pdfs.length > 1) para([{t: f.name, f: 'b'}], {size: 10, left: 18, before: 4, after: 2});
      for (const a of f.L) {
        para([{t: `${annPg(a, f.ep)}  `, f: 'b'}, a.t ? {t: `«${sumOne(a.t)}»`, f: 'r'} : {t: annKind(a), f: 'i'}], {size: 11, left: 36, after: a.m ? 1 : 4, mark: hex(a.c)});
        if (a.m) para([{t: sumOne(a.m), f: 'i'}], {size: 10.5, left: 54, after: 4});
      }
    }
  }
  for (const k of 'rbi') U[k]?.end();
  doc.setTitle('Resumen de anotaciones'); doc.setCreator('GPaper');
  return await doc.save();
}
/* ---- Repaso de subrayados (F7): cada día unos pocos subrayados al azar, para no olvidar lo leído ----
   Salen primero los que hace más que no ves y, entre ellos, los de colores con significado (⚙ del visor → 🏷). «Ya lo sé» lo aparta 30 días.
   Lo visto se recuerda en este dispositivo (gp-rev:<proyecto>: {s: {id: día}, k: {id: día}}). «Ir a la página» abre el PDF o EPUB en ese subrayado. */
const REV_N = 5, revDay = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const revK = () => 'gp-rev:' + PJ.cur;
const revSt = () => { try { const o = JSON.parse(localStorage.getItem(revK()) || '{}'); return {s: o.s && typeof o.s === 'object' ? o.s : {}, k: o.k && typeof o.k === 'object' ? o.k : {}}; } catch (e) { return {s: {}, k: {}}; } };
const revPut = st => { try { localStorage.setItem(revK(), JSON.stringify(st)); } catch (e) {} };
function revAll() {   // todos los subrayados con texto: [{p, n, a, ep}]
  const L = []; for (const p of db.papers) for (const n of pdfsOf(p)) { const pf = p[pdfF(n)], ep = isEpub(pf.name); for (const a of pf.ann || []) if (a.k === 'hl' && String(a.t || '').trim().length > 2) L.push({p, n, a, ep}); }
  return L;
}
const revHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function revToday() {   // los de hoy: siempre los mismos durante el día
  const st = revSt(), d = revDay(), L = revAll().filter(x => !(st.k[x.a.id] > d - 30)), lbl = annLbls();
  return L.map(x => ({x, w: [st.s[x.a.id] ?? -1, lbl[x.a.c] ? 0 : 1, revHash(x.a.id + ':' + d)]})).sort((A, B) => A.w[0] - B.w[0] || A.w[1] - B.w[1] || A.w[2] - B.w[2]).slice(0, REV_N).map(y => y.x);
}
let REV = {L: [], i: 0};
function revDraw0() {   // la entrada de la barra lateral: si está activado (v0.40.92: también sin subrayados aún; al abrirla lo explica)
  const g = $('#sg-rev'); if (!g) return; const on = !!db.settings.showRev, n = on ? revAll().length : 0; g.hidden = !on; if (!n) { $('#revN').textContent = ''; return sbTabsDraw(); }
  const st = revSt(), d = revDay(), left = revToday().filter(x => st.s[x.a.id] !== d).length;
  $('#revN').textContent = left ? `(${left})` : '✓'; $('#revN').title = left ? `${left} por repasar hoy` : 'Repaso de hoy hecho'; sbTabsDraw();
}
function revOpen() {
  REV = {L: revToday(), i: 0}; if (!REV.L.length) return toast(revAll().length ? 'Ya conoces todos tus subrayados: vuelven dentro de un tiempo.' : 'Aún no hay subrayados con texto en los PDF o EPUB de este proyecto.', [], 4000);
  let d = $('#rev'); if (!d) { d = document.createElement('dialog'); d.id = 'rev'; document.body.append(d); }
  revDraw(); if (!d.open) d.showModal();
}
function revDraw() {
  const d = $('#rev'), x = REV.L[REV.i]; if (!d || !x) return; const {p, a, ep} = x, lb = annLbl(a.c), st = revSt(); st.s[a.id] = revDay(); revPut(st);
  d.innerHTML = `<div class="dh"><h2>🧠 Repaso de subrayados</h2><div class="dbtn"><button data-onclick="$('#rev').close();revDraw0()">Cerrar ✕</button></div></div>
    <p class="revc"><small>${REV.i + 1} de ${REV.L.length} de hoy</small></p>
    <blockquote class="revq" style="--c:${esc(a.c || '#ffd400')}">${esc(sumOne(a.t))}</blockquote>
    ${a.m ? `<p class="revm"><b>Tu comentario:</b> ${esc(a.m.trim())}</p>` : ''}
    <p class="revs">${lb ? `<span class="chip on" style="--c:${esc(a.c)}">${esc(lb)}</span> ` : ''}<b>${esc(shortTxt(p.alias || p.title))}</b> · ${esc(shortTxt(p.authors.slice(0, 2).map(s => s.split(',')[0]).join(', ')))}${p.year ? ' ' + esc(p.year) : ''} · ${annPg(a, ep)}</p>
    <div class="row"><button data-onclick="revGo()">📖 Ir al subrayado</button><button data-onclick="revKnow()" title="No volverá a salir en 30 días">✓ Ya lo sé</button>
      <span style="flex:1"></span>${REV.i > 0 ? '<button data-onclick="revStep(-1)">‹ Anterior</button>' : ''}${REV.i < REV.L.length - 1 ? '<button class="pri" data-onclick="revStep(1)">Siguiente ›</button>' : '<button class="pri" data-onclick="$(\'#rev\').close();revDraw0()">Terminar</button>'}</div>`;
}
function revStep(k) { REV.i = Math.max(0, Math.min(REV.L.length - 1, REV.i + k)); revDraw(); }
function revKnow() { const x = REV.L[REV.i]; if (!x) return; const st = revSt(); st.k[x.a.id] = revDay(); revPut(st); toast('No saldrá en 30 días.', [], 1500); if (REV.i < REV.L.length - 1) revStep(1); else { $('#rev').close(); revDraw0(); } }
async function revGo() {   // abre el documento dentro de la aplicación y salta al subrayado
  const x = REV.L[REV.i]; if (!x) return; $('#rev').close(); await docAt(x.p.id, x.n, x.a.id);
}
async function docAt(id, n, annId) {   // abrir el PDF o EPUB de un paper en una anotación (dentro de la aplicación)
  const p = db.papers.find(q => q.id === id), pf = p && p[pdfF(n)]; if (!pf) return;
  let file; try { file = await pdfFile(pdfKey(id, n), pf); } catch (e) { return; } if (!file) return;
  const src = {kind: 'paper', id, n}, ep = isEpub(pf.name);
  if (ep) await epOpen(src, file); else if (vwCan()) await vwOpen(src, file); else return pdfNative(file, (pf.ann.find(a => a.id === annId)?.p || 0) + 1);
  for (let t = 0; t < 60; t++) {   // espera a que el documento esté listo (hasta 6 s)
    if (ep ? EP.open && EP.secs.length : VW.open && VW.pages.length) break; await new Promise(r => setTimeout(r, 100)); }
  if (ep) { const a = epAnns().find(q => q.id === annId); if (a) { epGoLoc({i: a.p, f: 0}); setTimeout(() => epPopOpen(annId), 300); } } else vwJump(annId);
}
/* ---- Exportar a Obsidian, Logseq o Notion (F8): un .md por paper (metadatos en YAML, clave de cita, notas y subrayados por página) en un ZIP ---- */
const obsName = p => (((p.authors[0] || '').split(',')[0].trim() + ' ' + (p.year || '')).trim() + ' - ' + (p.alias || p.title)).replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'paper';
const yq = v => JSON.stringify(String(v ?? ''));   // cadena YAML segura (JSON es YAML)
const obsU = s => plainLinks(s).replace(/(^|[^\w\\_])__([^\s_](?:[^_\n]*?[^\s_\\])?)__(?![\w_])/g, '$1<u>$2</u>');   // en Markdown «__x__» es negrita
function obsMd(p, o) {
  const tags = p.tagIds.map(tagById).filter(Boolean).map(t => t.name), secs = p.sectionIds.map(secById).filter(Boolean).map(s => s.name);
  const y = ['---', `title: ${yq(p.title)}`, p.alias && `aliases: [${yq(p.alias)}]`, `authors: [${p.authors.map(yq).join(', ')}]`, p.year && `year: ${+p.year || yq(p.year)}`, p.venue && `venue: ${yq(p.venue)}`,
    p.doi && `doi: ${yq(normDoi(p.doi))}`, p.url && `url: ${yq(p.url)}`, `citekey: ${yq(p.key || keyNew(p))}`, `type: ${yq(TYPES[p.type] || p.type)}`, `reading: ${yq(READ[p.reading] || p.reading)}`, p.rating && `rating: ${p.rating}`,
    tags.length && `tags: [${tags.map(t => yq(t.replace(/\s+/g, '-'))).join(', ')}]`, secs.length && `sections: [${secs.map(yq).join(', ')}]`, p.retracted && 'retracted: true', '---'].filter(Boolean);
  const out = [...y, '', `# ${p.alias || p.title}`, '', `> ${cite(p, o).replace(/\n/g, ' ')}`];
  if (String(p.general || '').trim()) out.push('', '## Notas', '', obsU(p.general.trim()));
  for (const n of p.notes) if (String(n.content || '').trim()) out.push('', `### ${noteLabel(n)}`, '', obsU(n.content.trim()));
  for (const k of pdfsOf(p)) { const pf = p[pdfF(k)], ep = isEpub(pf.name), L = annSorted(pf.ann || []); if (!L.length) continue;
    out.push('', `## Anotaciones${pdfsOf(p).length > 1 ? ' · ' + pf.name : ''}`, '');
    for (const a of L) out.push(`- **${annPg(a, ep)}**${annLbl(a.c) ? ` · ${annLbl(a.c)}` : ''} · ${annKind(a)}${a.t ? `: «${sumOne(a.t)}»` : ''}${a.m ? `\n  ${a.k === 'note' ? '' : '*Comentario:* '}${a.m.trim().replace(/\n/g, '\n  ')}` : ''}`); }
  return out.join('\n') + '\n';
}
function obsZip(L) {
  const o = ex(), used = new Set(), k = s => s.normalize('NFC').toLowerCase();   // Windows y macOS no distinguen mayúsculas: «Uno.md» y «uno.md» son el mismo archivo
  return zipStore(L.map(p => { const b = obsName(p); let f = b; for (let n = 2; used.has(k(f)); n++) f = `${b} (${n})`; used.add(k(f)); return [f + '.md', obsMd(p, o)]; }));
}
function obsSave() {
  const L = exList(); if (!L.length) return say('No hay papers que exportar.');
  download(obsZip(L), `GPaper ${pjCur().name} ${dayISO()} (Markdown).zip`.replace(/[\\/:*?"<>|]+/g, ' '), 'application/zip');
  toast(`${L.length === 1 ? '1 paper exportado' : L.length + ' papers exportados'}: un .md por paper, listo para Obsidian, Logseq o Notion.`, [], 5000);
}

/* ---- Estadísticas de lectura (F10): lo que guarda visor-lectura.js en db.readLog, sumando todos los dispositivos ---- */
const rlFmt = s => { const m = Math.round(s / 60); return m < 1 ? (s > 0 ? '<1 min' : '0 min') : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`; };
function rlAgg() {   // día → {s, p, d: Set}, con lo que aún no se ha guardado de esta sesión
  const A = new Map(), add = (day, s, p, ids) => { const e = A.get(day) || A.set(day, {s: 0, p: 0, d: new Set()}).get(day); e.s += s; e.p += p; ids.forEach(i => e.d.add(String(i))); };
  for (const [day, devs] of Object.entries(db.readLog || {})) for (const e of Object.values(devs)) add(day, e.s || 0, e.p || 0, e.d || []);
  if (typeof RL !== 'undefined' && (RL.s || RL.p >= 1)) add(rlDay(), RL.s, Math.floor(RL.p), [...RL.ids]);
  return A;
}
const rlBack = n => { const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - n); return t; };
function rlSum(A, n) { const o = {s: 0, p: 0, d: new Set(), days: 0}; for (let i = 0; i < n; i++) { const e = A.get(rlDay(rlBack(i))); if (!e) continue; o.s += e.s; o.p += e.p; e.d.forEach(x => o.d.add(x)); if (e.s >= 60) o.days++; } return o; }
function rlStreak(A) {   // días seguidos con al menos un minuto de lectura, hasta hoy (o hasta ayer, si hoy aún no has leído)
  const ok = i => (A.get(rlDay(rlBack(i)))?.s || 0) >= 60; let i = ok(0) ? 0 : 1, n = 0; while (ok(i)) { n++; i++; } return n;
}
function rlDraw0() {   // la entrada de la barra lateral: si está activado (v0.40.92: también antes de leer nada; se ven a cero)
  const g = $('#sg-rl'); if (!g) return; const on = !!db.settings.showStats, has = on && !!db.readLog && Object.keys(db.readLog).length > 0; g.hidden = !on; if (!has) { $('#rlN').textContent = ''; return sbTabsDraw(); }
  const t = rlSum(rlAgg(), 1); $('#rlN').textContent = t.s >= 60 ? `(${rlFmt(t.s)} hoy)` : ''; sbTabsDraw();
}
function rlOpen() {
  let d = $('#rl'); if (!d) { d = document.createElement('dialog'); d.id = 'rl'; document.body.append(d); }
  rlDraw(); if (!d.open) d.showModal();
}
function rlDraw() {
  const d = $('#rl'); if (!d) return; const A = rlAgg(), T = rlSum(A, 1), W = rlSum(A, 7), M = rlSum(A, 30), streak = rlStreak(A);
  const tile = (lbl, o, extra = '') => `<div class="rlt"><small>${lbl}</small><b>${rlFmt(o.s)}</b><span>${o.p} pág. · ${o.d.size} ${o.d.size === 1 ? 'paper' : 'papers'}${extra}</span></div>`;
  const days = [...Array(30)].map((_, i) => { const t = rlBack(29 - i), e = A.get(rlDay(t)); return {t, s: e?.s || 0, p: e?.p || 0, n: e?.d.size || 0}; });
  const max = Math.max(600, ...days.map(x => x.s)), fd = t => t.toLocaleDateString(uiLoc(), {day: 'numeric', month: 'short'});
  const bars = days.map(x => { const tip = `${fd(x.t)}: ${x.s ? `${rlFmt(x.s)} · ${x.p} pág.` : 'sin lectura'}`;
    return `<div class="rlb" title="${esc(tip)}" aria-label="${esc(tip)}" role="img"><i style="height:${x.s ? Math.max(3, Math.round(x.s / max * 100)) : 0}%"></i></div>`; }).join('');
  const cnt = new Map(); for (let i = 0; i < 30; i++) A.get(rlDay(rlBack(i)))?.d.forEach(id => cnt.set(id, (cnt.get(id) || 0) + 1));
  const top = [...cnt].map(([id, n]) => [db.papers.find(p => String(p.id) === id), n]).filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const empty = !A.size, mon = [...Array(6)].map((_, i) => { const t = new Date(); t.setDate(1); t.setMonth(t.getMonth() - 5 + i); return t; }), byM = new Map();
  for (const [day, e] of A) { const k = day.slice(0, 7); const S = byM.get(k) || byM.set(k, new Set()).get(k); e.d.forEach(x => S.add(x)); }
  const mk = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`, mMax = Math.max(1, ...mon.map(t => byM.get(mk(t))?.size || 0));
  const months = `<h3 class="rlh">Papers leídos cada mes</h3><div class="rlm">${mon.map(t => { const v = byM.get(mk(t))?.size || 0, lb = t.toLocaleDateString(uiLoc(), {month: 'short'});
    return `<div title="${esc(lb)}: ${v} ${v === 1 ? 'paper' : 'papers'}"><span>${esc(lb)}</span><i style="width:${v / mMax * 100}%"></i><b>${v}</b></div>`; }).join('')}</div>`;
  const secs = secTreeV(0).map(x => x.s).map(sc => {   // v40.59: cada sección con sus subsecciones
    const D2 = new Set(secDesc(sc.id)), L = db.papers.filter(p => p.sectionIds.some(i => D2.has(i))); return [sc, L.length, L.filter(p => p.reading === 'leido').length]; }).filter(x => x[1]);
  const prog = secs.length ? `<h3 class="rlh">Avance por sección (papers leídos)</h3><div class="rlm rlp2">${secs.map(([sc, n, r]) => `<div title="${esc(secPath(sc.id))}: ${r} de ${n} leídos"><span>${secDepth(sc.id) ? '↳ ' : ''}${esc(shortTxt(sc.name))}</span><s><i style="width:${r / n * 100}%"></i></s><b>${r}/${n}</b></div>`).join('')}</div>` : '';
  d.innerHTML = `<div class="dh"><h2>📊 Estadísticas de lectura</h2><div class="dbtn"><button data-onclick="$('#rl').close()">Cerrar ✕</button></div></div>
    ${db.settings.rlLog ? '' : `<p class="hint rloff">⏸ Ahora no se guarda lo que lees. <button class="sm" data-onclick="setCfg('rlLog',true);rlDraw()">⏱ Empezar a guardar</button></p>`}
    ${empty ? '<p class="hint">Aún no hay lectura guardada. Cuenta el tiempo que lees PDF y EPUB en el visor de la app (de todos tus dispositivos, si usas Google Drive).</p>' + prog : `
    <div class="rlts">${tile('Hoy', T)}${tile('Últimos 7 días', W)}${tile('Últimos 30 días', M)}<div class="rlt"><small>Racha</small><b>${streak} ${streak === 1 ? 'día' : 'días'}</b><span>seguidos leyendo (≥ 1 min)</span></div></div>
    <h3 class="rlh">Minutos de lectura al día · últimos 30 días</h3>
    <div class="rlc" role="group" aria-label="Minutos de lectura de cada día de los últimos 30">${bars}</div>
    <div class="rlx"><span>${esc(fd(days[0].t))}</span><span>máx. ${rlFmt(Math.max(...days.map(x => x.s)))}</span><span>hoy</span></div>
    ${top.length ? `<h3 class="rlh">Lo que más has leído (30 días)</h3><ol class="rlp">${top.map(([p, n]) => `<li><button class="lnk" data-onclick="$('#rl').close();openPaper('${p.id}')">${esc(shortTxt(p.alias || p.title))}</button> <small>${n} ${n === 1 ? 'día' : 'días'}</small></li>`).join('')}</ol>` : ''}
    ${months}${prog}
    <p class="hint">Solo cuenta el tiempo que lees de verdad en el visor (con actividad en los últimos 2 minutos o con el avance automático). En el EPUB, una página son unas 2000 letras.</p>`}`;
}

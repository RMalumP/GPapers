'use strict';
/* ===== Tabla de revisión (v0.64) =====
   La tabla de una revisión bibliográfica con lo que ya hay en las notas: una fila por paper y una columna por sección o por etiqueta de nota.
   Se abre desde «Todas las notas» → Exportar, desde Exportar citas y con Ctrl+K; se guarda en Word (.docx, en apaisado) o en CSV.
   RVT.hide guarda las columnas quitadas: 'gen' (nota general), 'none' (sin sección o etiqueta), 's:id' (sección) o 't:nombre' (etiqueta de nota). */
const RVT = {scope: 'vis', by: 'sec', order: 'list', kind: '', empty: false, hide: new Set(), max: 0};
const RVT_BY = {sec: 'Secciones de las notas', ntag: 'Etiquetas de las notas'};
const RVT_PAGE = 60, RVT_WCOLS = 6;   // filas que se pintan de una vez · columnas de notas que caben en cada tabla de Word
const rvtState = () => ({scope: RVT.scope, by: RVT.by, order: RVT.order, kind: RVT.kind, empty: RVT.empty, hide: [...RVT.hide]});
function rvtLoad(s) {   // lo elegido la última vez (app.js → uiState); la selección no se recuerda
  if (!s) return; if (['vis', 'all', 'cit'].includes(s.scope)) RVT.scope = s.scope; if (Object.hasOwn(RVT_BY, s.by)) RVT.by = s.by; if (Object.hasOwn(SV_O, s.order)) RVT.order = s.order;
  if (Object.hasOwn(SV_KIND, s.kind)) RVT.kind = s.kind; RVT.empty = s.empty === true; if (Array.isArray(s.hide)) RVT.hide = new Set(s.hide.filter(k => typeof k === 'string'));
}
const rvtPapers = () => orderBy(RVT.scope === 'sel' ? db.papers.filter(p => SEL.has(p.id)) : RVT.scope === 'cit' ? db.papers.filter(p => p.cited) : RVT.scope === 'all' ? db.papers : visible(), RVT.order);
function rvtKeys(n) {   // las columnas en las que va una nota (las secciones «también en» cuentan)
  if (RVT.by === 'ntag') return ntagsOf(n).length ? ntagsOf(n).map(t => 't:' + norm(t)) : [n.gen ? 'gen' : 'none'];
  if (n.gen) return ['gen']; const S = noteSecs(n).filter(id => secById(id)); return S.length ? [...new Set(S)].map(id => 's:' + id) : ['none'];
}
function rvtData() {   // {all: columnas con alguna nota, cols: las que se ven, rows: [{p, m: clave → notas}], skip: papers sin nada en esas columnas}
  const T = rvtPapers().map(p => { const m = new Map(); for (const n of pNotes(p)) if (!RVT.kind || (RVT.kind === 'pdf') === ntAnn(n)) for (const k of rvtKeys(n)) m.has(k) ? m.get(k).push(n) : m.set(k, [n]); return {p, m}; });
  const cnt = new Map(); for (const r of T) for (const k of r.m.keys()) cnt.set(k, (cnt.get(k) || 0) + 1);
  const all = [{k: 'gen', name: tr(GEN_N.name), color: GEN_N.color},
    ...RVT.by === 'sec' ? secTree().map(({s}) => ({k: 's:' + s.id, name: secPath(s.id), color: s.color, own: 1})) : ntagsAll().map(t => ({k: 't:' + norm(t), name: '#' + t, color: ntagColor(t), own: 1})),
    {k: 'none', name: tr(RVT.by === 'sec' ? 'Sin sección' : 'Sin etiqueta de nota'), color: '#888888'}].filter(c => cnt.has(c.k)).map(c => ({...c, n: cnt.get(c.k)}));
  const cols = all.filter(c => !RVT.hide.has(c.k)), rows = RVT.empty ? T : T.filter(r => cols.some(c => r.m.has(c.k)));
  return {all, cols, rows, skip: T.length - rows.length};
}
const rvtAuth = p => p.authors.length > 3 ? p.authors[0] + ' et al.' : p.authors.join('; ');
const rvtName = p => citeTxt(p.title || p.alias || '');
/* ---- Ventana ---- */
function rvtOpen(scope) {
  RVT.scope = scope || (SEL.size ? 'sel' : RVT.scope === 'sel' ? 'vis' : RVT.scope); RVT.max = RVT_PAGE;
  rvtDraw(); if (!$('#rvt').open) $('#rvt').showModal();
}
function rvtSet(k, v) { RVT[k] = v; RVT.max = RVT_PAGE; uiSoon(); rvtDraw(); }
function rvtCol(k, on) { on ? RVT.hide.delete(k) : RVT.hide.add(k); uiSoon(); rvtDraw(); }
function rvtMore() { RVT.max += RVT_PAGE; const w = $('#rvt .rvtw'), y = w.scrollTop, x = w.scrollLeft; rvtDraw(); const v = $('#rvt .rvtw'); v.scrollTop = y; v.scrollLeft = x; }
function rvtEdit(pid, nid) { $('#rvt').close(); if ($('#ex').open) $('#ex').close(); svEdit(pid, nid); }
$('#rvt').addEventListener('close', () => { if (!$('#rvt').open) $('#rvt').innerHTML = ''; });
function rvtCell(p, L) {
  return (L || []).map(n => `<div class="rvtn"><button class="sm" data-onclick="rvtEdit('${p.id}','${n.id}')" title="Editar esta nota" aria-label="Editar esta nota">✎</button><div class="md" translate="no">${md(n.content.trim())}</div></div>`).join('');
}
function rvtDraw() {
  const d = $('#rvt'), nc = db.papers.filter(p => p.cited).length; if (RVT.scope === 'cit' && !nc) RVT.scope = 'vis';
  const foc = d.contains(document.activeElement) ? document.activeElement.dataset.f : '', open = !!d.querySelector('.rvtc')?.open;
  const D = rvtData(), opt = (k, v, cur) => `<option value="${esc(k)}" ${k === cur ? 'selected' : ''}>${esc(v)}</option>`, sel = (k, O) => `<select data-f="${k}" data-onchange="rvtSet('${k}',this.value)">${O.map(([v, t]) => opt(v, t, RVT[k])).join('')}</select>`;
  const none = !D.rows.length || !D.cols.length;
  d.innerHTML = `<div class="dh"><h2>▦ Tabla de revisión</h2><div class="dbtn"><button data-onclick="$('#rvt').close()" aria-label="Cerrar">Cerrar ✕</button></div></div>
    <div class="rvto"><label>Papers${sel('scope', [['sel', `Seleccionados (${SEL.size})`], ['vis', `Visibles con los filtros (${visible().length})`], ['all', `Todos (${db.papers.length})`], ...nc ? [['cit', `❝ Solo los citados (${nc})`]] : []])}</label>
      <label>Columnas${sel('by', Object.entries(RVT_BY))}</label><label>Orden de los papers${sel('order', Object.entries(SV_O))}</label><label>Tipo de nota${sel('kind', [['', 'Todas'], ...Object.entries(SV_KIND)])}</label></div>
    ${D.all.length ? `<details class="rvtc" ${open ? 'open' : ''}><summary>Elegir columnas <small>${D.cols.length} de ${D.all.length}</small></summary><div class="rvtk">${D.all.map((c, i) => `<label><input type="checkbox" data-f="c${i}" ${RVT.hide.has(c.k) ? '' : 'checked'} data-k="${esc(c.k)}" data-onchange="rvtCol(this.dataset.k,this.checked)"><span class="ndot" style="background:${esc(c.color || '#888')}"></span><span translate="no">${esc(c.name)}</span> <small>${c.n}</small></label>`).join('')}</div></details>` : ''}
    <label class="rvte"><input type="checkbox" data-f="empty" ${RVT.empty ? 'checked' : ''} data-onchange="rvtSet('empty',this.checked)"> Incluir los papers sin notas en estas columnas</label>
    ${none ? `<p class="empty">${D.all.length && !D.cols.length ? 'Marca alguna columna para ver la tabla.' : 'No hay notas que poner en la tabla. Se escriben en «📝 Notas» de cada paper.'}</p>`
      : `<div class="rvtw" tabindex="0" role="region" aria-label="Tabla de revisión"><table><thead><tr><th scope="col">Paper</th>${D.cols.map(c => `<th scope="col" translate="no"><span class="ndot" style="background:${esc(c.color || '#888')}"></span> ${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${D.rows.slice(0, RVT.max).map(({p, m}) =>
        `<tr><th scope="row" translate="no"><a class="nl" data-t="p" data-id="${p.id}">${esc(rvtName(p) || '—')}</a><small>${esc(rvtAuth(p) + (p.year ? ` (${p.year})` : ''))}</small></th>${D.cols.map(c => `<td>${rvtCell(p, m.get(c.k))}</td>`).join('')}</tr>`).join('')}</tbody></table>
        ${D.rows.length > RVT.max ? `<p class="more"><button data-onclick="rvtMore()">Mostrar más papers</button></p>` : ''}</div>`}
    <div class="row rvtb"><button class="pri" data-onclick="rvtSave('docx')" ${none ? 'disabled' : ''}>⬇ Word (.docx)</button><button data-onclick="rvtSave('csv')" ${none ? 'disabled' : ''} title="Para Excel, Hojas de cálculo de Google o LibreOffice">⬇ CSV</button>
      <small aria-live="polite">${D.rows.length} ${D.rows.length === 1 ? 'paper' : 'papers'}${D.skip ? ` · ${D.skip} sin notas` : ''}</small>${!none && D.cols.length > RVT_WCOLS ? `<small>En Word, las columnas se reparten en varias tablas de ${RVT_WCOLS}.</small>` : ''}</div>`;
  if (foc) d.querySelector(`[data-f="${foc}"]`)?.focus();
}
/* ---- Salidas: todas las filas, aunque en pantalla se vean por partes ---- */
const rvtLine = l => l.replace(/^(\s*)-\s+/, '$1• ');   // las viñetas, con «•» (en una hoja de cálculo, un «-» al principio parece una fórmula)
const rvtTxt = L => (L || []).map(n => mdPlain(n.content.trim().split(/\r?\n/).map(rvtLine).join('\n'))).join('\n\n');
function rvtCsv(D = rvtData()) {
  return csvText([[...['Autores', 'Año', 'Título', 'Revista / editorial', 'DOI'].map(tr), ...D.cols.map(c => c.name)],
    ...D.rows.map(({p, m}) => [p.authors.join('; '), p.year, rvtName(p), p.venue, p.doi, ...D.cols.map(c => rvtTxt(m.get(c.k)))])]);
}
function rvtDocx(D = rvtData()) {
  const P = (inner, ppr = '') => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${inner}</w:p>`, R = (t, rpr = '') => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  const sp = '<w:spacing w:before="0" w:after="40" w:line="240" w:lineRule="auto"/>', W = 14570, n0 = D.rows.length;   // ancho útil del A4 apaisado con márgenes de 2 cm (en veinteavos de punto)
  const cell = (w, inner, head) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8ECF4"/>' : ''}</w:tcPr>${inner || P('', sp)}</w:tc>`;
  const table = cols => {
    const w0 = 3200, w = Math.floor((W - w0) / cols.length), b = 'w:val="single" w:sz="4" w:space="0" w:color="9AA3B5"';
    return `<w:tbl><w:tblPr><w:tblW w:w="${w0 + w * cols.length}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(x => `<w:${x} ${b}/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${w0}"/>${cols.map(() => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
      + `<w:tr><w:trPr><w:tblHeader/></w:trPr>${cell(w0, P(R('Paper', '<w:b/><w:sz w:val="18"/>'), sp), 1)}${cols.map(c => cell(w, P(R(c.name, '<w:b/><w:sz w:val="18"/>'), sp), 1)).join('')}</w:tr>`   // la cabecera se repite en cada página
      + D.rows.map(({p, m}) => `<w:tr>${cell(w0, P(R(rvtAuth(p) + (p.year ? ` (${p.year})` : ''), '<w:b/><w:sz w:val="18"/>'), sp) + P(R(rvtName(p), '<w:i/><w:sz w:val="18"/>'), sp))}${cols.map(c =>
        cell(w, (m.get(c.k) || []).map(n => n.content.trim().split(/\r?\n/).filter(l => l.trim()).map(l => P(noteRuns(rvtLine(l), 18), sp)).join('')).join(''))).join('')}</w:tr>`).join('') + '</w:tbl>'; };
  const body = [P(R(tr('Tabla de revisión')), '<w:pStyle w:val="Heading1"/>'), P(R(`${n0} ${n0 === 1 ? 'paper' : 'papers'} · ${new Date().toLocaleDateString(isEn() ? 'en-GB' : 'es-ES')}`, '<w:i/><w:sz w:val="20"/>'), '<w:spacing w:after="160"/>')];
  for (let i = 0; i < D.cols.length; i += RVT_WCOLS) body.push(table(D.cols.slice(i, i + RVT_WCOLS)), P('', '<w:spacing w:after="160"/>'));
  return docxPack(body.join(''), true);
}
async function rvtSave(fmt) {
  const D = rvtData(), name = `${tr('Tabla de revisión')} ${new Date().toISOString().slice(0, 10)}.${fmt}`; if (!D.rows.length || !D.cols.length) return;
  if (fmt === 'csv') return saveText(rvtCsv(D), name, 'text/csv', 'csv', 'CSV');
  return saveText(rvtDocx(D), name, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx', 'Word');
}

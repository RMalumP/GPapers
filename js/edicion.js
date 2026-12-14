'use strict';
/* ===== Edición de paper (trabaja sobre un borrador D) ===== */
function openPaper(id, dock) {   // dock: dentro del visor de PDF, en un panel al lado del PDF (se abre en «Notas»)
  D = id ? structuredClone(db.papers.find(p => p.id === id)) : {id: uid(), created: new Date().toISOString(), title: '', alias: '', sortKey: '', related: [], refTo: [], history: [], reading: 'por_leer', rating: 0, sectionIds: secsSel(), authors: [], year: '', url: '', type: 'articulo', venue: '', doi: '', accessed: '', general: '', tagIds: [], notes: [], cites: {}}; if (!id) NEWF(D);
  tab = dock ? 'notes' : 'all'; CITE_ALL = false; drawD(); dock ? $('#dlg').show() : $('#dlg').showModal(); if (id) recPush(id);
}
const lbl = (k, def) => (CTYPES.has(D.type) ? CTYPES.get(D.type).labels[k] : null) || FLBL[k]?.[baseT(D.type)] || def;   // un tipo propio usa sus etiquetas y, si no tiene, las del tipo en que se basa   // etiqueta del campo según el tipo del borrador
const inp = (k, lbl, type = 'text', cls = '') => `<label class="${cls}">${lbl}<input type="${type}" data-k="${k}" value="${esc(D[k])}" data-oninput="put(D,'${k}',this.value)"></label>`;
const pdWarn = () => okDate(D.pubDate) && D.year && D.pubDate.slice(0, 4) !== String(D.year) ? `⚠ El año de la fecha (${D.pubDate.slice(0, 4)}) no coincide con «Año» (${D.year}): las citas usarán solo el año.` : '';
function pubSync() {   // fecha de publicación → rellena «Año» si está vacío y avisa si no coinciden (sin redibujar el formulario)
  if (okDate(D.pubDate) && !D.year) { D.year = +D.pubDate.slice(0, 4); const y = $('#dlg input[data-k="year"]'); if (y) y.value = D.year; }
  const w = $('#pdWarn'); if (w) w.textContent = pdWarn(); }
const TAB_SHORT = {all: 'Todo', cls: 'Clasificar'};   // nombres cortos de las pestañas en el móvil: así caben todas sin desplazarlas
function drawD() {
  if (!TYPES[D.type]) D.type = 'articulo';
  const T = {all: 'Ver todo', data: 'Datos', cite: 'Cita', notes: 'Notas', cls: 'Secciones, etiquetas y relacionados', ...uiSimple() ? {} : {hist: 'Historial'}}; if (!T[tab] && tab !== 'notes') tab = 'all';   // v40.6: en el modo Sencillo de la app no hay Historial
  const blk = (id, t, body, always) => tab === 'all' || tab === 'cls' ? `<details class="cs" ${ALL_FOLD.has(id) ? '' : 'open'} data-ontoggle="setHas(ALL_FOLD,'${id}',!this.open)"><summary>${t}</summary><div class="csb">${body}</div></details>`   // en «Ver todo» cada bloque lleva su título y se pliega
    : (always ? `<h2 class="grp">${t}</h2>` : '') + body;
  const dock = $('#dlg').classList.contains('vwdock'); if (dock) tab = 'notes';   // al lado del PDF: solo las notas, con una cabecera corta que cabe en un panel estrecho
  let h = dock ? `<div class="dh vwdh"><h2 title="${esc(D.alias || D.title)}">📝 ${esc(D.alias || D.title) || 'Notas'}</h2><div class="dbtn"><button class="pri" data-onclick="commit()" title="Guardar las notas">💾<span> Guardar</span></button><button data-onclick="$('#dlg').close()" title="Cancelar: cerrar sin guardar" aria-label="Cancelar">✕</button><button data-onclick="vwNotesHide()" title="Ver el PDF; lo escrito se queda aquí sin guardar hasta que vuelvas con «📝 Notas»" class="vwdpdf">📄<span> Ver el PDF</span></button></div></div>`
    : `<div class="dh dhp"><h2>${esc(D.alias || D.title) || 'Nuevo paper'}</h2><div class="dbtn"><button class="pri dsave mvs" data-short="Guardar" data-onclick="commit()">Guardar paper</button><button class="dcan mvs" data-short="✕" aria-label="Cancelar" title="Cancelar: cerrar sin guardar" data-onclick="$('#dlg').close()">Cancelar</button></div></div><div class="tabs">${Object.entries(T).map(([k, v]) => `<button class="${tab === k ? 'on' : ''}${TAB_SHORT[k] ? ' mvs' : ''}"${TAB_SHORT[k] ? ` data-short="${TAB_SHORT[k]}"` : ''} data-onclick="tabSet('${k}')">${v}</button>`).join('')}</div>`;   // v40.9: en el móvil (movil.css) los botones y pestañas largos enseñan su nombre corto (data-short)
  if (tab === 'data' || tab === 'all') h += blk('data', 'Datos', dataHTML());
  if (tab === 'notes' || tab === 'all') h += blk('gen', 'Notas generales', edBox('gen', D.general), true);
  
  if (tab === 'notes' || tab === 'all') h += blk('notes', 'Notas por sección', (db.sections.length ? '' : '<p class="empty">Crea primero una sección con «Gestionar secciones».</p>') +
    D.notes.map((n, i) => { const sc = db.sections.find(x => x.id === n.sectionId), pv = shortTxt(String(n.content || '').replace(/<[^>]*>/g, ' ').replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim(), 60);
      return `<details class="card nfold" ${NOTE_FOLD.has(n.id) ? '' : 'open'} data-ontoggle="setHas(NOTE_FOLD,'${n.id}',!this.open)"><summary><span class="ndot" style="background:${esc(sc?.color || '#888')}"></span><b>${esc(sc?.name || 'Sin sección')}</b><small class="npv">${esc(pv)}</small><button class="sm nmore" title="Más: cambiar de sección o quitar la nota" aria-label="Más opciones de la nota" data-onclick="event.preventDefault();noteMenu(event,${i})">⋯</button></summary>${edBox(n.id, n.content)}</details>`; }).join('') +
    (db.sections.length ? `<button data-onclick="addNotePick(event)" data-oncontextmenu="addNoteMenu(event)" title="Nueva nota: elige su sección · Clic derecho: con plantilla">+ Añadir nota</button><button data-onclick="addNoteMenu(event)" title="Nueva nota con plantilla">▾</button>${PDF_N.filter(n => annN(D[pdfF(n)])).map(n => `<button data-onclick="annFromDraft(${n})" title="Una nota con los subrayados y comentarios del PDF (si ya existe, se pone al día)">📄 Traer anotaciones del PDF${n === 2 ? ' 2' : ''}</button>`).join('')}` : ''), true);
  const citeOne = (k, s) => `<h3>${s.name}${D.cites[k] != null ? ' (editada a mano)' : ''}</h3>${typeWarn(k, D.type) ? `<small>⚠ ${esc(typeWarn(k, D.type))}</small>` : ''}
    <div class="ced" id="c_${k}" data-k="${k}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Cita ${esc(s.name)}" data-oninput="put(D.cites,'${k}',ceVal(this))">${ceHtml(D.cites[k] ?? s.fn(D))}</div>
    <div class="row cbtns"><button class="${k === mainSty() ? 'pri' : ''}" data-onclick="copyC('${k}',0,this)">Copiar</button><button data-onclick="copyC('${k}',1,this)" title="Con cursiva, para pegar en Word o Docs">Copiar con formato</button>${k === mainSty() ? `<button data-onclick="keyCopy('tex')" title="Copiar \\cite{clave} para LaTeX">\\cite{}</button><button data-onclick="keyCopy('md')" title="Copiar [@clave] para Pandoc o Markdown">[@]</button>` : ''}${D.cites[k] != null ? `<button data-onclick="citeDel('${k}')" title="Quitar los cambios hechos a mano y volver a la cita hecha con los datos">↺ Volver a la cita automática</button>` : ''}</div>${ex().inText ? `<div class="itx" id="it_${k}">${itHtml(k)}</div>` : ''}`;
  const fold = tab === 'all' || tab === 'cls';   // «Ver todo» y la pestaña de clasificación comparten diseño: bloques plegables
  if (tab === 'cite' || tab === 'all') {
    const M = mainSty(), only = (db.settings.citeOnlyMain || uiSimple()) && !CITE_ALL;
    h += blk('cite', 'Cita', citeBar() + (ex().inText ? `<label>Página o parte citada (opcional, para la cita en el texto y las notas)<input id="locIn" value="${esc(CLOC)}" placeholder="${LAW_T.has(baseT(D.type)) ? 'p. ej. 22.1 (artículo) o 3 (FJ, FD o apartado)' : 'p. ej. 87 o 87-90'}" data-oninput="clocSet(this.value)"></label>` : '')
      + (tab === 'all' ? `<label>Estilo<select data-onchange="citeSelSet(this.value)">${styOpts(citeSel())}</select></label>` + citeOne(citeSel(), STYLES[citeSel()])
        : `<h2 class="grp">Estilo principal</h2>` + citeOne(M, STYLES[M]) + (only ? `<p><button data-onclick="citeAllOn()">Ver todos los estilos</button> <small>${uiSimple() ? 'Modo Sencillo de la app (Configuración → Apariencia).' : 'Configuración → Notas y citas: «En “Cita”, solo el estilo principal».'}</small></p>`
          : STY_G.map(([g, t]) => { const E = Object.entries(STYLES).filter(([k, s]) => k !== M && styGroup(s) === g), id = g || 'gen';   // el resto, en secciones plegables (cerradas salvo que las abras)
            return E.length ? `<details class="cs cgrp" data-g="${id}" ${CITE_OPEN.has(id) ? 'open' : ''} data-ontoggle="setHas(CITE_OPEN,'${id}',this.open)"><summary>${t} <small>(${E.length})</small></summary><div class="csb">${E.map(([k, s]) => citeOne(k, s)).join('')}</div></details>` : ''; }).join(''))), false);
  }
  if ((tab === 'cite' || tab === 'all') && wcOf(D.id).length) h += blk('wc', '📄 Citado en Word', wcHTML(D.id), true);   // v40.17: lo que cuenta el complemento de Word
  if (fold) {   // Secciones justo después de la cita y antes de Etiquetas
    h += blk('secs', 'Secciones', db.sections.map(s => chip(s, D.sectionIds.includes(s.id), `toggleS('${s.id}')`)).join('') || '<p class="empty">No hay secciones. Créalas con «Gestionar secciones».</p>', true);
    h += blk('tags', 'Etiquetas', db.tags.map(t => chip(t, D.tagIds.includes(t.id), `toggleT('${t.id}')`)).join('') || '<p class="empty">No hay etiquetas. Créalas con «Gestionar etiquetas».</p>', true);
  }
  if (fold) {
    const chips = (ids, color, del) => ids.map(id => db.papers.find(p => p.id === id)).filter(Boolean).map(p => chip({name: shortTxt(p.alias || p.title) + (del ? ' ✕' : ''), color}, 1, del ? `${del}('${p.id}')` : '')).join('');
    const by = db.papers.filter(q => (q.refTo || []).includes(D.id)).map(q => q.id);
    const RK = {rel: ['Relacionado', '#6b45c2', 'relDel'], ref: ['Cita a', '#0f8b8d', 'refDel'], by: ['Citado por', '#888888', '']};   // v40.6: una sola lista, con el tipo de cada relación
    const rows = [...D.related.map(id => ['rel', id]), ...D.refTo.map(id => ['ref', id]), ...by.map(id => ['by', id])].map(([k, id]) => [k, db.papers.find(p => p.id === id)]).filter(x => x[1]);
    h += blk('rel', `Relacionados${rows.length ? ` <small class="dgn">(${rows.length})</small>` : ''}`, `<div class="rell">${rows.map(([k, p]) => `<div class="relrow"><span class="relk" style="--rc:${RK[k][1]}">${RK[k][0]}</span><span class="relt">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></span>${RK[k][2] ? `<button class="sm" title="Quitar esta relación" aria-label="Quitar esta relación" data-onclick="${RK[k][2]}('${p.id}')">✕</button>` : `<small class="relh" title="Se quita desde la ficha del otro paper">desde el otro paper</small>`}</div>`).join('') || '<small class="empty">Sin relaciones todavía.</small>'}</div>
      <div class="row relad" style="margin-top:8px;flex-wrap:nowrap"><select style="width:auto" aria-label="Tipo de relación" data-onchange="reltSet(this.value)"><option value="rel" ${RELT === 'rel' ? 'selected' : ''}>＋ Relacionar con</option><option value="ref" ${RELT === 'ref' ? 'selected' : ''}>＋ Este paper cita a</option></select><input id="relQ" placeholder="Buscar un paper…" data-oninput="relSearch()" style="flex:1;min-width:0"></div><div id="relRes"></div>`);
    h += blk('bib', '📚 Bibliografía', bibBlk(), true);   // v40.40: siempre, aunque la función esté apagada (el botón es la entrada)
  }
  if (tab === 'hist') h += `<div class="hist">${D.history.filter(e => isToday(e.t)).reverse().map(e => `<div class="he"><small>${new Date(e.t).toLocaleString('es-ES')}</small> ${esc(e.s)}</div>`).join('') || '<small>Sin cambios hoy.</small>'}</div><small>Solo lectura. Solo muestra los cambios de hoy y no se guarda en el archivo. Creado el ${D.created ? new Date(D.created).toLocaleDateString('es-ES') : '—'}.</small>`;
  $('#dlg').innerHTML = h; hydrateImgs(); dPrevPaint();
}
/* ===== Pestaña «Datos» (v40.5): bloques con título y dos modos =====
   Sencillo (por defecto): lo básico + los campos que usa el estilo principal para ese tipo + los que ya tienen datos; cada bloque dice qué campos esconde y se abren con un clic.
   Avanzado: todos los campos, cada uno en su bloque. Las etiquetas son cortas: el ejemplo va de texto de fondo y la explicación, en ⓘ. */
const DGRP = [['id', 'Identificación'], ['pub', 'Publicación'], ['dates', 'Fechas'], ['links', 'Enlaces y archivos'], ['cfg', 'Ajustes de la cita']];
const DATA_FOLD = new Set(), DATA_GRP = new Set();   // bloques plegados (se recuerdan) y bloques abiertos a mano en modo Sencillo (solo mientras está abierta la app)
const FNAME = {url: 'URL', venue: 'Revista o editorial', accessed: 'Fecha de consulta', volume: 'Volumen', issue: 'Número', pages: 'Páginas', edition: 'Edición', origYear: 'Año original', publisher: 'Editorial', place: 'Lugar',
  editors: 'Editores', subtype: 'Designación', authorRole: 'Función del autor', userHandle: 'Usuario', pubDate: 'Fecha completa', thesisType: 'Tipo de trabajo', isbn: 'ISBN', issn: 'ISSN', institution: 'Institución', docNumber: 'Número de documento',
  series: 'Serie', seriesNumber: 'Número en la serie', conferenceName: 'Congreso', conferencePlace: 'Lugar del congreso', conferenceDates: 'Fechas del congreso', abbr: 'Abreviatura', ecli: 'ECLI', sortKey: 'Clave de orden', key: 'Clave de cita',
  linkMode: 'Enlace en la cita', hideAccessed: 'Omitir «consultado»', authorType: 'Tipo de autor', alias: 'Título personalizado', pdf2: 'Segundo PDF'};
function lblSplit(s) {   // «Etiqueta * (opcional; p. ej. X)» → etiqueta corta, texto de fondo X y el resto como ayuda
  s = String(s || ''); const star = /\s\*(\s|$)/.test(s) ? ' *' : ''; s = s.replace(/\s\*(?=\s|$)/, '');
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(s); if (!m) return {l: s + star, ph: '', help: ''};
  const pe = /(?:^|[;,]\s*)p\. ?ej\.\s*(.*)$/.exec(m[2]), help = (pe ? m[2].slice(0, pe.index) : m[2]).replace(/[;,:]\s*$/, '').trim();
  return {l: m[1] + star, ph: pe ? pe[1].replace(/^«(.*)»$/, '$1') : '', help: help ? help[0].toUpperCase() + help.slice(1) + (/[.…]$/.test(help) ? '' : '.') : ''};
}
const hlpB = t => t ? `<button type="button" class="hlp" title="${esc(t)}" aria-label="Ayuda: ${esc(t)}" data-onclick="hlpTog(this)">ⓘ</button>` : '', hlpT = t => t ? `<small class="hlpt">${esc(t)}</small>` : '';
const hlp = t => hlpB(t) + hlpT(t);   // ⓘ: la explicación se abre debajo al pulsarlo (en el móvil no hay «title»)
function hlpTog(b) { const n = b.nextElementSibling?.classList.contains('hlpt') ? b.nextElementSibling : b.parentElement.nextElementSibling; n?.classList.toggle('on'); }
const lt = (l, help) => `<span class="lt">${l}${hlpB(help)}</span>${hlpT(help)}`;   // texto de la etiqueta con su ⓘ
const fin = (k, def, o = {}) => { const s = lblSplit(lbl(k, def)), ph = o.ph ?? s.ph, help = o.help ?? s.help;   // campo de texto con etiqueta corta
  return `<label class="${o.cls || ''}">${lt(esc(s.l), help)}<input type="${o.type || 'text'}" data-k="${k}" value="${esc(D[k])}" ${ph ? `placeholder="${esc(ph)}"` : ''} data-oninput="put(D,'${k}',this.value${o.then ? ',' + o.then : ''})"></label>`; };
function dataGrp(id, v) { setHas(DATA_GRP, id, v); drawD(); }
let dPrevT = 0;
function dPrevPaint() {   // vista previa de la cita en el estilo principal, al pie de «Datos»
  const el = $('#dPrev'); if (!el || !D) return; const M = mainSty(); let t = '';
  try { t = D.cites[M] ?? STYLES[M].fn(D) ?? ''; } catch { t = ''; }
  el.innerHTML = t ? ceHtml(t) : '<i>Rellena el título y los autores para ver la cita.</i>';
}
$('#dlg').addEventListener('input', () => { clearTimeout(dPrevT); dPrevT = setTimeout(dPrevPaint, 120); });
$('#dlg').addEventListener('change', () => { clearTimeout(dPrevT); dPrevT = setTimeout(dPrevPaint, 120); });
function dataHTML() {
  const R = relFields(D), M = mainSty(), SN = esc(STYLES[M].name), has = k => Array.isArray(D[k]) ? D[k].length > 0 : D[k] != null && D[k] !== '';
  const G = Object.fromEntries(DGRP.map(([g]) => [g, {on: [], off: []}]));
  const add = (g, k, on, html) => html && G[g][on ? 'on' : 'off'].push([k, html]);
  const rel = (g, k) => add(g, k, R.has(k) || has(k), ALWAYS_F.includes(k) || shows(k, D.type) ? fh(k) : '');
  const fh = k => ({url: fin('url', 'URL', {type: 'url', cls: 'w', ph: 'https://…'}), venue: fin('venue', 'Revista, editorial o sitio web', {cls: baseT(D.type) === 'capitulo' ? 'w' : ''}),
    accessed: fin('accessed', 'Fecha de consulta', {type: 'date', help: 'Cuándo consultaste la página web; algunos estilos la piden.'}),
    volume: fin('volume', 'Volumen'), issue: fin('issue', 'Número'), pages: fin('pages', 'Páginas (p. ej. 73-98)'), edition: fin('edition', 'Edición (desde la 2.ª; p. ej. 2.ª)'),
    origYear: fin('origYear', 'Año de la publicación original', {ph: 'p. ej. 1995', help: 'Opcional, para reediciones y traducciones: sale entre corchetes tras el año, p. ej. (2018) [1995].'}),
    publisher: fin('publisher', 'Editorial (del libro o actas)'), place: fin('place', 'Lugar de edición (p. ej. Madrid)'),
    editors: `<label class="w">${lt('Editores del libro', 'Uno por línea: «Apellidos, Nombre» o «Nombre Apellidos».')}<textarea placeholder="Uno por línea: Apellidos, Nombre" data-oninput="put(D,'editors',lines(this.value))">${esc(D.editors.join('\n'))}</textarea></label>`,
    subtype: (s => `<label>${lt(esc(s.l), s.help)}<input type="text" data-k="subtype" list="dl_sub" value="${esc(D.subtype)}" placeholder="${esc(s.ph)}" data-oninput="put(D,'subtype',this.value)"><datalist id="dl_sub">${(FSUB[baseT(D.type)] || []).map(v => `<option value="${esc(v)}">`).join('')}</datalist></label>`)(lblSplit(lbl('subtype', `Designación (opcional; p. ej. «${(FSUB[baseT(D.type)] || [''])[0]}»)`))),
    authorRole: fin('authorRole', 'Función del autor (p. ej. Director, Presentador)'), userHandle: fin('userHandle', 'Usuario', {ph: 'sin @'}),
    pubDate: (s => `<label>${lt(esc(s.l), s.help)}<input type="date" data-k="pubDate" value="${esc(D.pubDate)}" data-oninput="put(D,'pubDate',this.value,pubSync)"><small id="pdWarn">${pdWarn()}</small></label>`)(lblSplit(lbl('pubDate', 'Fecha de publicación completa'))),
    thesisType: `<label>${lt('Tipo de trabajo')}<select data-onchange="put(D,'thesisType',this.value)"><option value="">(sin especificar)</option>${THESIS.map(v => `<option ${D.thesisType === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`,
    ...Object.fromEntries([['isbn', 'ISBN'], ['issn', 'ISSN'], ['institution', 'Institución (facultad, departamento…)'], ['docNumber', 'Número de documento'], ['series', 'Serie o colección'], ['seriesNumber', 'Número en la serie'], ['conferenceName', 'Nombre del congreso'], ['conferencePlace', 'Lugar del congreso'], ['conferenceDates', 'Fechas del congreso (p. ej. 1-3 de junio)'], ['abbr', 'Abreviatura'], ['ecli', 'ECLI (p. ej. ECLI:ES:TS:2017:1229 o EU:C:2005:446)']].map(([k, l]) => [k, fin(k, l)]))})[k];
  const isCap = baseT(D.type) === 'capitulo';
  // Identificación: siempre a la vista
  const aliasOn = !db.settings.aliasInMore || has('alias');
  const alias = fin('alias', 'Título personalizado', {help: 'Opcional: solo para mostrarlo en la lista; la cita usa el título original.'});
  add('id', 'alias', aliasOn, alias);
  // Publicación
  const book = isCap ? fh('venue') + (shows('editors', D.type) ? fh('editors') : '') : '';   // capítulo: el libro y sus editores, justo debajo de los autores
  [...isCap ? [] : ['venue', 'editors'], 'volume', 'issue', 'pages', 'edition', 'publisher', 'place', 'isbn', 'issn', 'institution', 'docNumber', 'series', 'seriesNumber', 'conferenceName', 'conferencePlace', 'conferenceDates', 'abbr', 'ecli', 'subtype', 'authorRole', 'userHandle', 'thesisType'].forEach(k => rel('pub', k));
  // Fechas (el año va en Identificación)
  ['origYear', 'pubDate', 'accessed'].forEach(k => rel('dates', k));
  add('dates', 'hideAccessed', !!D.hideAccessed, `<label class="chk"><input type="checkbox" ${D.hideAccessed ? 'checked' : ''} data-onchange="put(D,'hideAccessed',this.checked)"> Omitir «[consultado …]» en la cita aunque la fecha esté rellena</label>`);
  // Enlaces y archivos
  rel('links', 'url');
  for (const n of PDF_N) {   // el segundo hueco aparece cuando ya hay un PDF enlazado
    const P = D[pdfF(n)], ep = isEpub(P?.name), L = (P ? docKind(P.name) : 'PDF o EPUB') + (n === 2 ? ' 2' : ''); if (n === 2 && !D.pdf && !P) continue;   // v39.42: también EPUB; la fila del primero se ve siempre
    add('links', n === 2 ? 'pdf2' : 'pdf', !!P || n === 1, `<div class="w pdfrow" data-pdf="${n}"><span>${ep ? '📘' : '📄'} ${L}: ${P ? `<b>${esc(P.name)}</b>` : `<i>ninguno</i> <small class="pdfdz">(o suéltalo aquí)</small>`}</span><button data-onclick="pdfPick(${n})">${P ? 'Cambiar…' : n === 2 ? 'Enlazar un segundo PDF o EPUB…' : 'Enlazar un PDF o EPUB…'}</button>${P ? `<button data-onclick="pdfOpen('${D.id}',${n})">Abrir</button>${ep ? '' : `<label>Página <input type="number" min="1" style="width:5em" value="${P.page || ''}" data-oninput="pdfSetPage(this.value,${n})" placeholder="1"></label>`}${annN(P) ? `<span class="annc" title="Subrayados, notas y comentarios">${annN(P)}</span><button data-onclick="annFromDraft(${n})" title="Escribe (o pone al día) una nota «Anotaciones del PDF» con los subrayados y comentarios, sin abrir el PDF">📝 A las notas</button>` : ''}<select data-onchange="pdfSetVis(this.value,${n})" title="¿Guardar también una copia, con los subrayados, en tu Drive normal (carpeta «GPapers»)?" aria-label="Copia en el Drive normal"><option value="">Drive normal: ${db.settings.pdfVis ? 'sí' : 'no'} (Configuración)</option><option value="si" ${P.vis === 'si' ? 'selected' : ''}>También en mi Drive normal</option><option value="no" ${P.vis === 'no' ? 'selected' : ''}>Solo en la carpeta oculta</option></select><button class="x" data-onclick="pdfClear(${n})" title="Quitar el enlace al ${L}">✕</button>` : ''}${n === 1 ? hlp(`${db.settings.pdfDrive ? 'El archivo se copia a tu Google Drive privado (Configuración).' : 'El archivo no se sube a ningún sitio: solo se recuerda su nombre.'} Puedes enlazar hasta dos por paper (PDF o EPUB), también soltándolos aquí o pegándolos (Ctrl+V).`) : ''}</div>`);
  }
  if (D.shots?.length) add('links', 'shots', true, `<div class="w pdfrow shotrow"><span>🖼 ${D.shots.length === 1 ? 'Captura de la web' : D.shots.length + ' capturas de webs'} <small>(no cuentan como PDF)</small></span>${D.shots.map((s, i) => `<span class="shi" title="${esc(s.url || '')}">${esc(s.name)} <button data-onclick="shotOpen('${D.id}',${i},'png')">Ver</button><button data-onclick="shotOpen('${D.id}',${i},'pdf')">PDF</button></span>`).join('')}</div>`);   // v40.41
  add('links', 'linkMode', (D.linkMode || 'auto') !== 'auto', `<label>${lt('Enlace en la cita', 'Qué enlace sale en la cita cuando el paper tiene DOI y URL.')}<select data-onchange="put(D,'linkMode',this.value)">${Object.entries(LINK_MODES).map(([k, v]) => `<option value="${k}" ${D.linkMode === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`);
  // Ajustes de la cita
  add('cfg', 'key', has('key'), `<label class="w">${lt('Clave de cita', 'Para BibTeX, LaTeX y Pandoc. Se fija al copiarla o al exportar a BibTeX.')}<span class="row" style="flex-wrap:nowrap"><input id="dKey" style="flex:1;min-width:0" value="${esc(D.key || '')}" placeholder="${esc(keyNew(D))}" spellcheck="false" autocomplete="off" data-oninput="put(D,'key',this.value.trim())"><button data-onclick="keyCopy('tex')" title="Copiar \\cite{clave} para LaTeX">\\cite{}</button><button data-onclick="keyCopy('md')" title="Copiar [@clave] para Pandoc o Markdown">[@…]</button></span></label>`);
  add('cfg', 'sortKey', has('sortKey'), fin('sortKey', 'Clave de orden', {ph: 'p. ej. Torre', help: 'Opcional: cómo se ordena en la bibliografía, p. ej. «Torre» para «de la Torre, Ana».'}));
  add('cfg', 'authorType', (D.authorType || 'auto') !== 'auto', `<label>${lt('Tipo de autor', 'Persona u organización; en automático se deduce del nombre.')}<select data-onchange="put(D,'authorType',this.value)">${Object.entries(AUTH_T).map(([k, v]) => `<option value="${k}" ${D.authorType === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`);
  const grp = (id, t, head = '', foot = '') => {   // un bloque plegable; en Sencillo, lo escondido se nombra al pie y se abre con un clic
    const {on, off} = G[id], open = DATA_ALL || DATA_GRP.has(id), vis = (open ? [...on, ...off] : on).map(x => x[1]);
    if (!head && !foot && !vis.length && !off.length) return '';
    const nm = off.map(x => FNAME[x[0]] || x[0]), more = DATA_ALL || !off.length ? '' : DATA_GRP.has(id)
      ? `<div class="w dmore"><button class="lnk" data-onclick="dataGrp('${id}',false)">Ocultar los campos que no usa ${SN} ▴</button></div>`
      : `<div class="w dmore"><button class="lnk" data-onclick="dataGrp('${id}',true)" title="Campos que no usa tu estilo principal (${SN}) para este tipo">+ ${off.length === 1 ? 'Añadir' : `${off.length} campos más`}: ${esc(nm.join(', '))}</button></div>`;
    return `<details class="dg" data-g="${id}" ${DATA_FOLD.has(id) ? '' : 'open'} data-ontoggle="setHas(DATA_FOLD,'${id}',!this.open)"><summary>${t}<span class="dgmv"><button class="lnk" data-onclick="dgMove(event,'${id}',-1)" title="Subir este apartado" aria-label="Subir">▲</button><button class="lnk" data-onclick="dgMove(event,'${id}',1)" title="Bajar este apartado" aria-label="Bajar">▼</button></span>${!open && off.length && !on.length && !head ? ` <small class="dgn">(sin rellenar)</small>` : ''}</summary><div class="grid">${head}${vis.join('')}${foot}${more}</div></details>`;
  };
  const idHead = `<div class="w titlerow"><div class="pimgbox">${pimgHTML(D, 'big', `role="button" tabindex="0" data-onclick="imgOpen()" title="Imagen del paper (opcional): pulsa para poner una URL o un archivo, o pega una imagen copiada con Ctrl+V"`)}</div><div class="titlecol">${(s => `<label>${lt(esc(s.l), s.help)}<input type="text" data-k="title" value="${esc(D.title)}" ${s.ph ? `placeholder="${esc(s.ph)}"` : ''} data-oninput="put(D,'title',this.value)"></label>`)(lblSplit(lbl('title', 'Título *')))}${G.id.on.map(x => x[1]).join('')}${DATA_ALL || DATA_GRP.has('id') ? G.id.off.map(x => x[1]).join('') : ''}</div></div>
    <label class="w">${lt('Autores', 'Uno por línea: «Apellidos, Nombre» o «Nombre Apellidos».')}<textarea placeholder="Uno por línea: Apellidos, Nombre" data-oninput="put(D,'authors',lines(this.value))">${esc(D.authors.join('\n'))}</textarea></label>${book}
    <label>Año<input type="number" data-k="year" value="${esc(D.year)}" data-oninput="put(D,'year',this.value,pubSync)"></label><label>Tipo<select data-onchange="typeChange(this.value)">${Object.entries(TYPES).filter(([k]) => !CTYPES.has(k)).map(([k, v]) => `<option value="${k}" ${D.type === k ? 'selected' : ''}>${v}</option>`).join('')}${CTYPES.size ? `<optgroup label="Tipos propios">${[...CTYPES].map(([k, t]) => `<option value="${k}" ${D.type === k ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>` : ''}<option value="__new">➕ Crear un tipo propio…</option></select></label>
    <div class="w drate"><div><small>Lectura</small><div class="seg">${Object.entries(READ).map(([k, v]) => `<button class="${D.reading === k ? 'on' : ''}" data-onclick="put(D,'reading','${k}',drawD)">${v}</button>`).join('')}</div></div>
    <div><small>Valoración</small><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button class="${D.rating >= n ? 'on' : ''}" aria-label="Valorar con ${n} de 5" data-onclick="dRate(${n})">★</button>`).join('')}</div></div></div>`;
  const idOff = G.id.off; G.id.off = DATA_ALL || DATA_GRP.has('id') ? [] : idOff; G.id.on = [];   // el título personalizado va en la columna del título
  const auto = `<div class="w dauto"><label>${lt('DOI', 'Pega el DOI (sin https://doi.org/) y pulsa «Rellenar» para traer los datos de CrossRef.')}<span class="row" style="flex-wrap:nowrap"><input style="flex:1;min-width:0" value="${esc(D.doi)}" placeholder="p. ej. 10.1038/nature14539" data-oninput="put(D,'doi',this.value)"><button class="pri" data-onclick="doiFill()" title="Rellenar con los datos de CrossRef">Rellenar</button><button data-onclick="oaFill()" title="OpenAlex: resumen, número de citas y PDF en abierto (por el DOI o, sin DOI, por el título)">OpenAlex</button><button data-onclick="oaRelated()" title="Papers parecidos según OpenAlex, para importar los que quieras">Parecidos</button></span></label></div>`;
  const mode = `<div class="dmode"><div class="seg" role="group" aria-label="Campos que se ven"><button class="${DATA_ALL ? '' : 'on'}" aria-pressed="${!DATA_ALL}" data-onclick="dataAllSet(false)">Sencillo</button><button class="${DATA_ALL ? 'on' : ''}" aria-pressed="${DATA_ALL}" data-onclick="dataAllSet(true)">Avanzado</button></div><small>${DATA_ALL ? 'Todos los campos, cada uno en su bloque.' : `Los campos que usa <b>${SN}</b> y los que tienen datos.`}${hlp(`Sencillo muestra lo básico, los campos que usa tu estilo de cita principal (${STYLES[M].name}, se cambia en Configuración → Notas y citas) para este tipo y los que ya tienen datos; los demás se abren desde cada bloque. Avanzado muestra todos los campos. La app recuerda tu elección.`)}</small></div>`;
  const top = !!db.settings.citeTop, prev = `<div class="dprev${top ? ' top' : ''}"><div class="dprevh"><small>Así queda la cita en <b>${SN}</b>${D.cites[M] != null ? ' (editada a mano en «Cita»)' : ''}</small><button class="lnk" data-onclick="citeTopSet(${!top})" title="${top ? 'Llevar la cita al final de la ficha' : 'Ver la cita arriba de la ficha, lista para copiar'}">${top ? '📌 Abajo' : '📌 Arriba'}</button><button class="lnk" data-onclick="tabSet('cite')">Ver todas las citas →</button></div><div id="dPrev" class="dprevc"></div></div>`;
  const ord = dgOrd(), blocks = ord.map(g => g === 'id' ? grp('id', 'Identificación', idHead) : grp(g, DGRP.find(x => x[0] === g)[1])).join('');   // v40.41: apartados en el orden que elijas (▲▼)
  return (top ? prev : '') + mode + auto + blocks + (top ? '' : prev);
}
/* v40.41: orden de los apartados de la ficha (▲▼ en cada uno) y la cita arriba o abajo; se guardan en los ajustes */
function dgOrd() { const ks = DGRP.map(x => x[0]), o = (db.settings.dgOrder || []).filter(k => ks.includes(k)); return [...new Set([...o, ...ks])]; }
function dgMove(e, id, d) { e?.preventDefault(); e?.stopPropagation(); const o = dgOrd(), i = o.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; db.settings.dgOrder = o; markDirty(); drawD(); }
function citeTopSet(on) { db.settings.citeTop = !!on; markDirty(); drawD(); }
let bdDown = false;   // clic fuera del cuadro de edición = guardar y salir (un paper nuevo en blanco solo se cierra)
const outside = (e, el) => { if (e.target !== el) return false; const r = el.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };   // en el fondo, no en un menú (#ctx) que asome por fuera
$('#dlg').addEventListener('mousedown', e => bdDown = outside(e, e.currentTarget));   // evita cerrar al arrastrar una selección de texto hacia fuera
$('#dlg').addEventListener('click', e => { if (!bdDown || !outside(e, e.currentTarget)) return; bdDown = false;
  !D.title.trim() && !db.papers.some(p => p.id === D.id) && !D.authors.length && !D.url && !D.notes.length ? $('#dlg').close() : commit(); });
/* ===== Notas: formato (Markdown limitado) y plantillas ===== */
/* Marcas de las notas: **negrita**, *cursiva*, ~~tachado~~, __subrayado__ (anidables); \* \_ \~ \\ \[ son literales.
   La nota se guarda como texto con marcas; el editor (contenteditable) las muestra ya aplicadas y las vuelve a escribir al guardar. */
const MK = {'**': 'strong', '__': 'u', '~~': 's', '*': 'em'}, MK_ORDER = ['**', '__', '~~', '*'];
function mdParse(s, i = 0, stop = '', memo = new Map()) {   // → [nodos, posición]; null si falta el cierre de `stop`
  // memo: lo que da cada (posición, marca) se calcula una sola vez; sin esto, una línea con muchas marcas sin cerrar («* * * …» pegado de otro sitio) tardaba el doble por cada una
  const mk = i + stop; if (memo.has(mk)) return memo.get(mk);
  const r = mdParse1(s, i, stop, memo); memo.set(mk, r); return r;
}
function mdParse1(s, i, stop, memo) {
  const out = [], st = i; let txt = '';
  const flush = () => { if (txt) { out.push({t: 'x', v: txt}); txt = ''; } };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && /[*_~\\[]/.test(s[i + 1] || '')) { txt += s[i + 1]; i += 2; continue; }
    if (c === '\u200b') { i++; continue; }
    if (stop && s.startsWith(stop, i) && i > st && !/\s/.test(s[i - 1])) { flush(); return [out, i + stop.length]; }
    if (c === '[') { const m = /^\[\[([pn]):([\w-]+)\]\]/.exec(s.slice(i, i + 80)); if (m) { flush(); out.push({t: 'l', k: m[1], id: m[2]}); i += m[0].length; continue; } }
    let hit = false;
    for (const d of MK_ORDER) {
      const nx = s[i + d.length];
      if (!s.startsWith(d, i) || !nx || /\s/.test(nx) || (d === '*' && nx === '*') || (d !== '~~' && /\w/.test(s[i - 1] || ' '))) continue;
      const r = mdParse(s, i + d.length, d, memo);
      if (r) { flush(); out.push({t: MK[d], c: r[0]}); i = r[1]; hit = true; break; }
    }
    if (hit) continue;
    txt += c; i++;
  }
  if (stop) return null;
  flush(); return [out, i];
}
const mdNodes = t => mdParse(String(t ?? ''))[0];
const nodesHtml = (ns, edit) => ns.map(n => n.t === 'x' ? esc(n.v) : n.t === 'l' ? (h => edit ? h.replace(/^<(a|span) /, '<$1 contenteditable="false" ') : h)(linkHTML(n.k, n.id)) : `<${n.t}>${nodesHtml(n.c, edit)}</${n.t}>`).join('');
const mdInline = (t, edit) => nodesHtml(mdNodes(t), edit);
const nodesPlain = ns => ns.map(n => n.t === 'x' ? n.v : n.t === 'l' ? '[' + (linkInfo(n.k, n.id)?.label || '⚠ enlace roto') + ']' : nodesPlain(n.c)).join('');
const mdPlain = t => String(t ?? '').split('\n').map(l => nodesPlain(mdNodes(l))).join('\n');   // sin marcas (exportar a texto)
const noteRuns = (s, sz) => {   // marcas de nota → runs de Word (orden del esquema: b, i, strike, sz, u)
  const run = (ns, f) => ns.map(n => n.t === 'x' || n.t === 'l' ? (t => `<w:r><w:rPr>${f.b ? '<w:b/>' : ''}${f.i ? '<w:i/>' : ''}${f.s ? '<w:strike/>' : ''}${sz ? `<w:sz w:val="${sz}"/>` : ''}${f.u ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`)(n.t === 'x' ? n.v : nodesPlain([n]))
    : run(n.c, {...f, [{strong: 'b', em: 'i', s: 's', u: 'u'}[n.t]]: 1})).join('');
  return run(mdNodes(s), {});
};
function md(text) {   // se escapa todo el HTML antes de aplicar el formato; la nota se guarda siempre como texto plano
  const out = []; let list = null, para = [];
  const fl = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
  const fp = () => { if (para.length) { out.push(`<p>${para.join('<br>')}</p>`); para = []; } };
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const b = /^\s*[-•]\s+(.*)$/.exec(line), n = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (b || n) { fp(); const tag = b ? 'ul' : 'ol'; if (list && list.tag !== tag) fl(); (list ??= {tag, items: []}).items.push(mdInline((b || n)[1])); }
    else if (!line.trim()) { fl(); fp(); }
    else { fl(); para.push(mdInline(line)); }
  }
  fl(); fp();
  return out.join('');
}
/* ---- Editor de notas (contenteditable): texto con marcas ⇄ DOM ---- */
function mdEdit(text) {   // una línea del texto = un <div> (o un <li>), para que ida y vuelta no cambie nada
  const out = []; let list = null;
  const fl = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const b = /^\s*[-•]\s+(.*)$/.exec(line), n = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (b || n) { const tag = b ? 'ul' : 'ol'; if (list && list.tag !== tag) fl(); (list ??= {tag, items: []}).items.push(mdInline((b || n)[1], 1) || '<br>'); }
    else { fl(); out.push(`<div>${mdInline(line, 1) || '<br>'}</div>`); }
  }
  fl(); return out.join('') || '<div><br></div>';
}
const escMd = t => t.replace(/\u200b/g, '').replace(/\u00a0/g, ' ').replace(/\\(?=[*_~\\[])/g, '\\\\').replace(/\*/g, '\\*').replace(/__/g, '\\_\\_').replace(/~~/g, '\\~\\~').replace(/\[\[/g, '\\[[');
function serInline(el) {
  let o = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { o += escMd(n.data); continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName;
    if (tg === 'BR') { if (n.nextSibling) o += '\n'; continue; }
    if (n.dataset?.t && n.dataset?.id && /^(A|SPAN)$/.test(tg)) { o += `[[${n.dataset.t}:${n.dataset.id}]]`; continue; }
    const inner = serInline(n), css = n.style || {};
    const mk = /^(STRONG|B)$/.test(tg) || /^(bold|[6-9]00)$/.test(css.fontWeight) ? '**' : /^(EM|I)$/.test(tg) || css.fontStyle === 'italic' ? '*'
      : /^(S|STRIKE|DEL)$/.test(tg) || /line-through/.test(css.textDecoration || css.textDecorationLine) ? '~~' : tg === 'U' || /underline/.test(css.textDecoration || css.textDecorationLine) ? '__' : '';
    if (!mk) { o += inner; continue; }
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner); o += m[2] ? m[1] + mk + m[2] + mk + m[3] : inner;   // los espacios de los bordes quedan fuera de la marca
  }
  return o;
}
function serEd(root) {   // DOM del editor → texto con marcas
  const out = [], BLK = /^(DIV|P|UL|OL|LI|H[1-6]|BLOCKQUOTE|PRE)$/, lines = el => serInline(el).split('\n');
  const walk = par => {
    let run = []; const flush = () => { if (run.length) { const d = document.createElement('div'); run.forEach(x => d.appendChild(x.cloneNode(true))); out.push(...lines(d)); run = []; } };
    for (const n of par.childNodes) {
      if (n.nodeType === 1 && BLK.test(n.tagName)) { flush();
        if (/^(UL|OL)$/.test(n.tagName)) [...n.children].forEach((li, k) => out.push(...lines(li).map((l, j) => j ? l : (n.tagName === 'UL' ? '- ' : (k + 1) + '. ') + l)));
        else if (n.querySelector('div,ul,ol,p')) walk(n); else out.push(...lines(n)); }
      else run.push(n);
    }
    flush();
  };
  walk(root); while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.join('\n');
}
const noteVal = key => key === 'gen' ? D.general : D.notes.find(n => n.id === key)?.content ?? '';
const setNoteVal = (key, v) => { if (key === 'gen') D.general = v; else { const n = D.notes.find(x => x.id === key); if (n) n.content = v; } };
const edEl = key => document.getElementById('ed_' + key);
const ED_RANGE = {};   // última selección de cada editor (para insertar plantillas y enlaces tras abrir un menú o ventana)
document.addEventListener('selectionchange', () => { const s = getSelection(); if (!s.rangeCount) return;
  const el = (s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode)?.closest?.('.ned'); if (el) ED_RANGE[el.dataset.key] = s.getRangeAt(0).cloneRange(); });
function edFocus(key) {
  const el = edEl(key); if (!el) return null; const r = ED_RANGE[key], s = getSelection();
  if (!(s.rangeCount && el.contains(s.anchorNode))) { el.focus(); if (r && el.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); } }
  return el;
}
function edSync(el) { setNoteVal(el.dataset.key, serEd(el)); }
function edCmd(key, cmd) { const el = edFocus(key); if (!el) return; document.execCommand('styleWithCSS', false, false); document.execCommand(cmd); edSync(el); }
function edInsert(key, text, link) { const el = edFocus(key); if (!el) return; document.execCommand('insertHTML', false, link ? mdInline(text, 1) + '\u200b' : mdEdit(text)); edSync(el); }
const MK_RX = {'**': /(^|[^\w\\*])\*\*([^\s*](?:[^*]*?[^\s*])?)\*\*$/, '__': /(^|[^\w\\_])__([^\s_](?:[^_]*?[^\s_])?)__$/, '~~': /(^|[^\\~])~~([^\s~](?:[^~]*?[^\s~])?)~~$/, '*': /(^|[^\w\\*])\*([^\s*](?:[^*]*?[^\s*])?)\*$/};
function edAuto(ch) {   // como en WhatsApp: al cerrar una marca el texto toma el formato; «- » o «1. » al empezar línea crea una lista
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return; const nd = s.anchorNode; if (nd.nodeType !== 3 || nd.parentElement.closest('a.nl')) return;
  const off = s.anchorOffset, txt = nd.data.slice(0, off);
  if (ch === ' ') {
    const blk = nd.parentElement.closest('div,li'); if (!blk || blk.tagName === 'LI' || blk.classList.contains('ned')) return;
    const r = document.createRange(); r.setStart(blk, 0); r.setEnd(nd, off); const pre = r.toString().replace(/\u00a0/g, ' ');
    if (/^(?:[-•]|\d+\.) $/.test(pre)) { r.deleteContents(); document.execCommand(/^\d/.test(pre) ? 'insertOrderedList' : 'insertUnorderedList'); }
    return;
  }
  for (const d of MK_ORDER) {
    const m = MK_RX[d].exec(txt); if (!m) continue;
    const start = m.index + m[1].length, r = document.createRange(); r.setStart(nd, start); r.setEnd(nd, off); r.deleteContents();
    const el = document.createElement(MK[d]); el.textContent = m[2]; r.insertNode(el);
    const z = document.createTextNode('\u200b'); el.after(z);
    const c = document.createRange(); c.setStart(z, 1); c.collapse(true); s.removeAllRanges(); s.addRange(c); return;
  }
}
$('#dlg').addEventListener('input', e => { const el = e.target.closest?.('.ned'); if (!el) return;
  if (e.inputType === 'insertText' && e.data && '*_~ '.includes(e.data)) edAuto(e.data); edSync(el); });
$('#dlg').addEventListener('paste', e => { const el = e.target.closest?.('.ned'); if (!el) return; e.preventDefault();
  const t = e.clipboardData.getData('text/plain'); document.execCommand('insertHTML', false, /\n/.test(t) ? mdEdit(t) : mdInline(t, 1)); edSync(el); });
['copy', 'cut'].forEach(ev => $('#dlg').addEventListener(ev, e => {   // al copiar, el texto lleva las marcas; el HTML, el formato
  const el = e.target.closest?.('.ned'), s = getSelection(); if (!el || !s.rangeCount || s.isCollapsed) return;
  const w = document.createElement('div'); w.appendChild(s.getRangeAt(0).cloneContents());
  e.clipboardData.setData('text/plain', serEd(w)); e.clipboardData.setData('text/html', w.innerHTML); e.preventDefault();
  if (ev === 'cut') { document.execCommand('delete'); edSync(el); } }));
const edBox = (key, text) => `<div class="nbox" data-key="${key}">
  <div class="fmtw ${fmtPinned || FMT_OPEN.has(key) ? 'open' : ''}" data-id="${key}" data-onmousedown="event.preventDefault()"><button class="fmth" title="Mostrar u ocultar la barra de formato" data-onclick="toggleFmt('${key}')">Aa</button><div class="fmtc"><div class="fmt">
    <button title="Negrita (${db.settings.shortcuts.bold})" data-onclick="edCmd('${key}','bold')"><b>N</b></button><button title="Cursiva (${db.settings.shortcuts.italic})" data-onclick="edCmd('${key}','italic')"><i>K</i></button><button title="Tachado" data-onclick="edCmd('${key}','strikeThrough')"><s>T</s></button><button title="Subrayado" data-onclick="edCmd('${key}','underline')"><u>S</u></button>
    <button title="Lista con viñetas" data-onclick="edCmd('${key}','insertUnorderedList')">•</button><button title="Lista numerada" data-onclick="edCmd('${key}','insertOrderedList')">1.</button><button data-onclick="tplMenu(event,'${key}')">Plantilla ▾</button><button title="Insertar enlace a un paper o a una nota" data-onclick="lkOpen('${key}')">🔗</button>
    <button class="pin ${fmtPinned ? 'on' : ''}" title="Chincheta: mantiene la barra desplegada en todas las notas" data-onclick="togglePin()">📌</button></div></div></div><div class="ned md" id="ed_${key}" data-key="${key}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${key === 'gen' ? 'Notas generales' : 'Texto de la nota'}">${mdEdit(text)}</div></div>`;

let fmtPinned = false;   // chincheta: barras desplegadas en TODAS las notas (valor inicial: Configuración)
const FMT_OPEN = new Set();   // notas cuya barra se desplegó una a una, sin chincheta
function paintFmt() {   // cambia solo las clases, sin redibujar la ventana, para que la animación se vea
  document.querySelectorAll('#dlg .fmtw').forEach(el => el.classList.toggle('open', fmtPinned || FMT_OPEN.has(el.dataset.id)));
  document.querySelectorAll('#dlg .pin').forEach(b => b.classList.toggle('on', fmtPinned));
}
function toggleFmt(id) { if (fmtPinned) return; FMT_OPEN.has(id) ? FMT_OPEN.delete(id) : FMT_OPEN.add(id); paintFmt(); }
function togglePin() { fmtPinned = !fmtPinned; paintFmt(); }
function setFmtDefault(v) { setCfg('fmtOpen', v); fmtPinned = v; paintFmt(); }
const ALL_FOLD = new Set();   // bloques plegados en «Ver todo»
let CITE_SEL = '';   // estilo de cita mostrado en «Ver todo»
const mainSty = () => STYLES[db.settings.mainStyle] ? db.settings.mainStyle : 'apa';   // estilo de cita principal (Configuración); si se borró un estilo propio, APA
const citeSel = () => STYLES[CITE_SEL] ? CITE_SEL : mainSty();
const ALWAYS_F = ['url', 'venue', 'doi', 'accessed'];   // campos de «Datos» que salen en todos los tipos (los demás, según shows)
const PROBE_V = {url: 'https://ejemplo.org/a', doi: '10.1234/abc', accessed: '2024-05-06', pubDate: '2020-03-04', editors: ['Gómez, Luis'], thesisType: THESIS[0], pages: '11-22', volume: '7', issue: '3', edition: '2.ª', place: 'Madrid', conferenceDates: '1-3 de junio'};
function relFields(p, st = mainSty()) {   // campos que el estilo usa para el tipo de p: se prueba la cita vaciando cada uno en un paper completo y rellenándolo en uno mínimo
  const S = STYLES[st], F = [...ALWAYS_F, ...STR_F, 'editors'].filter(k => k !== 'origYear' && (ALWAYS_F.includes(k) || shows(k, p.type)));   // el año original sale en todos los estilos: se queda en «Mostrar todos los campos» salvo que tenga datos
  const val = k => PROBE_V[k] ?? 'Zq' + k, nil = k => k === 'editors' ? [] : '';
  const cite = x => { try { return (S.fn(x, ex()) || '') + JSON.stringify(S.inText?.(x, ex(), '') || []); } catch { return ''; } };   // también la cita en el texto (abreviaturas)
  const min = {...p, cites: {}, linkMode: 'auto', hideAccessed: false, authorType: 'auto', title: 'Título de prueba', authors: ['Pérez, Ana'], year: 2020, ...Object.fromEntries(F.map(k => [k, nil(k)]))};
  const full = {...min, ...Object.fromEntries(F.map(k => [k, val(k)]))}, c0 = cite(min), c1 = cite(full);
  const R = new Set(F.filter(k => cite({...full, [k]: nil(k)}) !== c1 || cite({...min, [k]: val(k)}) !== c0));
  return R.size ? R : new Set(F);   // si el estilo no da cita para este tipo, se ve todo
}
const CITE_OPEN = new Set();   // secciones de estilos abiertas en la pestaña Cita
let CITE_ALL = false, DATA_ALL = false;   // «Ver todos los estilos» puntual (con «solo el principal») y Datos desplegado (se recuerda en la sesión)
let CITE_TA = '';   // última cita con el foco: la barra de formato de la pestaña Cita actúa sobre ella
/* Cada cita se edita ya con su formato (cursiva y negrita reales) y se guarda con las marcas de siempre: *cursiva*, **negrita**, \* literal. */
const ceHtml = t => citeHtml(t).replace(/\n/g, '<br>');
function ceVal(el) {   // DOM del cuadro de cita → texto con marcas
  const run = (n, f) => [...n.childNodes].map(c => { if (c.nodeType === 3) return c.data.replace(/\u00a0/g, ' ').replace(/\*/g, '\\*'); if (c.nodeType !== 1) return '';
    if (c.tagName === 'BR') return c.nextSibling ? '\n' : ''; const st = c.style || {}, blk = /^(DIV|P)$/.test(c.tagName) && c.previousSibling ? '\n' : '';
    const b = /^(B|STRONG)$/.test(c.tagName) || /^(bold|[6-9]00)$/.test(st.fontWeight), i = /^(I|EM)$/.test(c.tagName) || st.fontStyle === 'italic';
    const nf = {b: f.b || b, i: f.i || i}, inner = run(c, nf), mk = (b && !f.b ? '**' : '') + (i && !f.i ? '*' : ''), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    return blk + (mk && m[2] ? m[1] + mk + m[2] + [...mk].reverse().join('') + m[3] : inner); }).join('');   // los espacios de los bordes quedan fuera de la marca
  return run(el, {});
}
const citeRaw = k => { const e = document.getElementById('c_' + k); return e ? ceVal(e) : D.cites[k] ?? STYLES[k].fn(D); };
const citeBar = () => { const o = ex(), sel = (k, opts, tt) => `<select title="${tt}" data-onchange="citeOpt('${k}',this.value)">${Object.entries(opts).map(([v, t]) => `<option value="${v}" ${v === o[k] ? 'selected' : ''}>${t}</option>`).join('')}</select>`;   // v40.6: una línea; idioma y fecha, plegados
  const LG = {es: 'Español', en: 'English'}, DF = dfOpts();
  return `<div class="cbar" data-onmousedown="noBtnFocus(event)"><div class="cbg"><button data-onclick="citeCmd('italic')" title="Cursiva en lo seleccionado de la cita (${esc(db.settings.shortcuts.italic)})" ><i>K</i> Cursiva</button><button data-onclick="citeCmd('bold')" title="Negrita en lo seleccionado de la cita"><b>N</b> Negrita</button></div>
    <details class="cbopt" ${CFG_OPEN.has('citeopt') ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'citeopt',this.open)"><summary>Opciones <span class="cbsum">${LG[o.lang] || ''} · fecha ${DF_NAME[o.dateFmt] || ''}</span></summary><div class="cbg"><span class="cbt">Idioma</span>${sel('lang', {es: 'Español (y, En, consultado)', en: 'English (&, In, cited)'}, 'Idioma de los conectores de la cita')}<span class="cbt">Fecha de consulta</span>${sel('dateFmt', DF, 'Cómo se escribe la fecha de consulta (el «[consultado el …]» de las páginas web)')}</div></details>
    </div>`; };
document.addEventListener('focusin', e => { if (e.target.classList?.contains('ced')) CITE_TA = e.target.id; });
document.addEventListener('paste', e => { const el = e.target.closest?.('.ced'); if (!el) return;   // se pega como texto, sin el formato de otra página
  e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); });
function citeCmd(cmd) {   // Cursiva o negrita en la cita con el foco (o en la primera)
  const el = document.getElementById(CITE_TA) || $('#dlg .ced'); if (!el) return;
  if (!el.contains(getSelection().anchorNode)) el.focus();
  document.execCommand('styleWithCSS', false, false); document.execCommand(cmd); el.dispatchEvent(new Event('input'));
}
function citeOpt(k, v) { CFG_OPEN.add('citeopt'); ex()[k] = v; foldSnap(); dirty = true; touch(); drawD(); }   // mismo ajuste que en Exportar (sin pasos de deshacer)
const tplText = t => t.text.replace(/\{fecha\}/g, new Date().toLocaleDateString('es-ES')).replace(/\{paper\}/g, D?.title || '');
function tplMenu(e, key) {
  ctxShow(e, '<div class="ctxh">Insertar plantilla</div>' + (db.settings.templates.map(t => `<button data-onclick="tplInsert('${key}','${t.id}')">${esc(t.name)}</button>`).join('') || '<div class="ctxh">No hay plantillas (créalas en Configuración)</div>'));
}
function tplInsert(key, id) { const t = db.settings.templates.find(x => x.id === id); ctxClose(); if (t) edInsert(key, tplText(t)); }
function addNote(tid, sid) { const t = tid && db.settings.templates.find(x => x.id === tid); D.notes.push({id: uid(), sectionId: sid || sec1() || db.sections[0].id, content: t ? tplText(t) : ''}); drawD(); }
const NOTE_FOLD = new Set();   // notas plegadas en la ficha (se recuerdan)
function addNotePick(e) {   // v40.6: «+ Añadir nota» pregunta la sección (si hay más de una)
  if (db.sections.length < 2) return addNote();
  ctxShow(e, '<div class="ctxh">¿En qué sección?</div>' + db.sections.map(s => `<button data-onclick="ctxClose();addNote('','${s.id}')"><span class="ndot" style="background:${esc(s.color)}"></span> ${esc(s.name)}</button>`).join(''));
}
function noteMenu(e, i) {
  const n = D.notes[i]; if (!n) return;
  ctxShow(e, '<div class="ctxh">Mover a la sección</div>' + db.sections.map(s => `<button class="${s.id === n.sectionId ? 'on' : ''}" data-onclick="ctxClose();noteSec(${i},'${s.id}')"><span class="ndot" style="background:${esc(s.color)}"></span> ${esc(s.name)}</button>`).join('') + `<hr><button data-onclick="ctxClose();copyAsCite('note',${i})" title="Con la cita del paper en el formato de Configuración → Citas">❝ Copiar como cita</button><button class="danger" data-onclick="ctxClose();noteDelU(${i})">🗑 Quitar esta nota</button>`);
}
function noteDelU(i) { const n = D.notes[i]; if (!n) return; D.notes.splice(i, 1); drawD(); toast('Nota quitada (se borra al guardar el paper).', [{t: 'Deshacer', fn: () => { D.notes.splice(Math.min(i, D.notes.length), 0, n); drawD(); }}], 6000); }
function addNoteMenu(e) {
  ctxShow(e, '<div class="ctxh">Nueva nota con plantilla</div>' + (db.settings.templates.map(t => `<button data-onclick="ctxClose();addNote('${t.id}')">${esc(t.name)}</button>`).join('') || '<div class="ctxh">No hay plantillas (créalas en Configuración)</div>'));
}
const tplUI = () => `<div class="sct"><small>({fecha} y {paper} se sustituyen al insertar)</small>${db.settings.templates.map(t => `<div class="tplr"><div class="row" style="flex-wrap:nowrap"><input style="flex:1;min-width:0" value="${esc(t.name)}" data-oninput="setTpl('${t.id}','name',this.value)"><button title="Borrar" data-onclick="delTpl('${t.id}')">✕</button></div><textarea rows="3" data-oninput="setTpl('${t.id}','text',this.value)">${esc(t.text)}</textarea></div>`).join('')}<div class="row"><button data-onclick="addTpl()">+ Nueva plantilla</button><button data-onclick="resetTpl()">Restablecer las de serie</button></div></div>`;
function setTpl(id, k, v) { const t = db.settings.templates.find(x => x.id === id); if (t) { t[k] = v; markDirty(); } }
function addTpl() { db.settings.templates.push({id: uid(), name: 'Nueva plantilla', text: ''}); markDirty(); drawCfg(); }
async function delTpl(id) { if (!await askOk('¿Borrar esta plantilla?', {ok: 'Borrar', danger: 1})) return; db.settings.templates = db.settings.templates.filter(x => x.id !== id); markDirty(); drawCfg(); }
async function resetTpl() { if (!await askOk('Se restablecerán las plantillas de serie y se perderán las que hayas creado o modificado. ¿Continuar?')) return; db.settings.templates = TPL_DEF.map(t => ({...t})); markDirty(); drawCfg(); }

/* ===== Enlaces entre notas ([[p:id]] = paper, [[n:id]] = nota) ===== */
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();   // búsquedas sin distinguir tildes ni mayúsculas
const LINK_RX = /\[\[([pn]):([\w-]+)\]\]/g;
function linkInfo(t, id) {   // destino del enlace; null si ya no existe
  if (t === 'p') { const p = db.papers.find(x => x.id === id); return p && {label: shortTxt(p.alias || p.title), pid: p.id}; }
  for (const p of db.papers) { const n = p.notes.find(x => x.id === id); if (n) return {label: `${secName(n.sectionId)} · ${shortTxt(n.content.replace(/\[\[[^\]]*\]\]|[*]/g, '').trim()).slice(0, 30)}`, pid: p.id}; }
  return null;
}
const linkHTML = (t, id) => { const i = linkInfo(t, id); return i ? `<a class="nl" data-t="${t}" data-id="${id}" data-p="${i.pid}">${esc(i.label)}</a>` : `<span class="nl broken" data-t="${t}" data-id="${id}">⚠ enlace roto</span>`; };
const plainLinks = s => s.replace(LINK_RX, (_, t, id) => '[' + (linkInfo(t, id)?.label || '⚠ enlace roto') + ']');
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.nl[data-id]'); if (!a) return;
  e.preventDefault(); if (a.closest('#dlg')) return;   // en la edición no se navega: así no se pierde el borrador
  ['nv', 'sv', 'rv'].forEach(d => { const el = $('#' + d); if (el.open) el.close(); });
  if (a.dataset.t === 'p') openPaper(a.dataset.id); else showNotes(a.dataset.p, a.dataset.id);
});
function showNotes(id, hl) {   // visor de notas de un paper (clic derecho en «Notas» o enlace a una nota)
  const p = db.papers.find(x => x.id === id); if (!p) return;
  $('#nv').innerHTML = `<h2>${esc(p.alias || p.title)}</h2>${notesHTML(p, hl)}<div class="row" style="margin-top:12px"><button data-onclick="$('#nv').close()">Cerrar</button></div>`;
  if (!$('#nv').open) $('#nv').showModal();
  $('#nv .hl')?.scrollIntoView({block: 'center'});
}
function viewNotes(e, id) { e.preventDefault(); showNotes(id); }
let LK = {key: '', pid: ''};
function lkOpen(key) { LK = {key, pid: ''}; lkDraw(); $('#lk').showModal(); $('#lkQ')?.focus(); }
function lkDraw() {
  const p = LK.pid && db.papers.find(x => x.id === LK.pid);
  if (!p) { $('#lk').innerHTML = `<h2>Insertar enlace</h2><input id="lkQ" placeholder="Buscar un paper por título, autor o año…" data-oninput="lkSearch()" style="width:100%"><div id="lkR"></div><div class="row" style="margin-top:12px"><button data-onclick="$('#lk').close()">Cancelar</button></div>`; lkSearch(); return; }
  $('#lk').innerHTML = `<h2>${esc(shortTxt(p.alias || p.title))}</h2><button class="pri lkr" data-onclick="lkInsert('[[p:${p.id}]]')">🔗 Enlazar al paper</button><div class="ctxh">…o a una de sus notas:</div>${p.notes.filter(n => n.content.trim()).map(n => `<button class="lkr" data-onclick="lkInsert('[[n:${n.id}]]')"><b>${esc(secName(n.sectionId))}</b> · ${esc(shortTxt(n.content.replace(LINK_RX, '')).slice(0, 60))}</button>`).join('') || '<small>Este paper no tiene notas.</small>'}<div class="row" style="margin-top:12px"><button data-onclick="put(LK,'pid','',lkDraw)">← Volver</button><button data-onclick="$('#lk').close()">Cancelar</button></div>`;
}
function lkSearch() {
  const q = norm($('#lkQ').value), L = db.papers.filter(p => p.id !== D.id && (!q || norm([p.title, p.alias, p.year, ...p.authors].join(' ')).includes(q))).slice(0, 10);
  $('#lkR').innerHTML = L.map(p => `<button class="lkr" data-onclick="put(LK,'pid','${p.id}',lkDraw)">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></button>`).join('') || '<small>Sin resultados.</small>';
}
function lkInsert(code) { $('#lk').close(); edInsert(LK.key, code, true); }
/* ===== Vista de notas por sección ===== */
let SV = {sec: '', q: '', order: 'list'};
function orderBy(L, ord) {
  const key = p => sortKeyOf(p, ex().particles), cmp = (a, b) => COLL.compare(key(a), key(b)), yr = p => +p.year || 0;
  return ord === 'alpha' ? [...L].sort((a, b) => cmp(a, b) || yr(a) - yr(b)) : ord === 'year' ? [...L].sort((a, b) => yr(a) - yr(b) || cmp(a, b)) : sortList(L);
}
function svData() {   // papers con notas (de la sección elegida, o de todas más la general) que cumplen el filtro
  const q = norm(SV.q), rows = [];
  for (const p of orderBy(db.papers, SV.order)) {
    const ns = pNotes(p).filter(n => (SV.sec ? n.sectionId === SV.sec : true) && (!q || norm([n.content, p.title, p.alias, ...p.authors].join(' ')).includes(q)));
    if (ns.length) rows.push({p, ns});
  }
  return rows;
}
const svTitle = () => 'Notas' + (SV.sec ? ' – ' + secName(SV.sec) : ' por sección');
const svAuth = p => p.authors.join('; ') + (p.year ? ' (' + p.year + ')' : '');
function svOpen(sec, e) { if (e) e.preventDefault(); SV.sec = sec || ''; svDraw(); if (!$('#sv').open) $('#sv').showModal(); }
function svDraw() {
  const opt = (k, v, cur) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(v)}</option>`;
  $('#sv').innerHTML = `<h2>${esc(svTitle())}</h2><div class="grid">
    <label>Sección<select data-onchange="put(SV,'sec',this.value,svDraw)">${opt('', 'Todas', SV.sec)}${db.sections.map(s => opt(s.id, s.name, SV.sec)).join('')}</select></label>
    <label>Orden de los papers<select data-onchange="put(SV,'order',this.value,svDraw)">${opt('list', 'Como en la lista', SV.order)}${opt('alpha', 'Alfabético', SV.order)}${opt('year', 'Por año', SV.order)}</select></label>
    <label class="w">Filtrar<input id="svQ" value="${esc(SV.q)}" placeholder="Texto en las notas, título o autor" data-oninput="put(SV,'q',this.value,svBody)"></label></div>
    <div id="svB"></div><div class="row" style="margin-top:12px"><button class="pri" data-onclick="svCopy()">Copiar (Markdown)</button><button data-onclick="svCopyRich()">Copiar con formato</button><button data-onclick="svSave()">Guardar .md</button><small id="svMsg"></small><button style="margin-left:auto" data-onclick="$('#sv').close()">Cerrar</button></div>`;
  svBody();
}
function svBody() {
  const rows = svData();
  $('#svB').innerHTML = rows.map(({p, ns}) => `<div class="svp"><h3><a class="nl" data-t="p" data-id="${p.id}">${esc(p.alias || p.title)}</a> <small>${esc(svAuth(p))}</small></h3>${ns.map(n => `<div class="nt">${SV.sec ? '' : chip(n.gen ? GEN_N : db.sections.find(s => s.id === n.sectionId) || {name: 'Sin sección', color: '#888888'}, 1)}<div class="ntx md">${md(n.content)}</div></div>`).join('')}</div>`).join('') || '<p class="empty">No hay notas que coincidan.</p>';
  $('#svMsg').textContent = `${rows.length} papers · ${rows.reduce((a, r) => a + r.ns.length, 0)} notas`;
}
const svMarkdown = () => `# ${svTitle()}\n\n` + svData().map(({p, ns}) => `## ${p.alias || p.title}\n*${svAuth(p)}*\n\n` + ns.map(n => (SV.sec ? '' : `**[${noteLabel(n)}]** `) + plainLinks(n.content.trim())).join('\n\n')).join('\n\n');
const svHtml = () => `<div style="font-family:'Times New Roman',serif;font-size:12pt"><h1 style="font-size:16pt">${esc(svTitle())}</h1>${svData().map(({p, ns}) => `<h2 style="font-size:13pt;margin-bottom:0">${esc(p.alias || p.title)}</h2><p style="margin-top:0"><i>${esc(svAuth(p))}</i></p>${ns.map(n => `<div>${SV.sec ? '' : `<b>[${esc(noteLabel(n))}]</b>`}${md(n.content)}</div>`).join('')}`).join('')}</div>`;
async function copyText(text, host) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-9999px'; (host || document.body).appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
}
async function copyRich(html, text, host) {   // HTML + texto: al pegar en Word o Docs conserva el formato
  try { await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([text], {type: 'text/plain'})})]); return true; } catch {}
  const d = document.createElement('div'); d.contentEditable = true; d.style.cssText = 'position:fixed;left:-9999px;top:0'; d.innerHTML = html; host.appendChild(d);
  const r = document.createRange(); r.selectNodeContents(d); const g = getSelection(); g.removeAllRanges(); g.addRange(r); const ok = document.execCommand('copy'); g.removeAllRanges(); d.remove(); return ok;
}
async function saveText(text, name, mime, ext, label) {
  try { if (FSA) { const h = await showSaveFilePicker({suggestedName: name, types: [{description: label, accept: {[mime]: ['.' + ext]}}]}); await writeTo(h, text); } else download(text, name, mime); }
  catch (e) { if (e.name !== 'AbortError') say('Error al guardar: ' + e.message); }
}
async function svCopy() { $('#svMsg').textContent = (await copyText(svMarkdown(), $('#sv'))) ? 'Copiado ✓' : 'No se pudo copiar'; }
async function svCopyRich() { $('#svMsg').textContent = (await copyRich(svHtml(), svMarkdown(), $('#sv'))) ? 'Copiado con formato ✓' : 'No se pudo copiar'; }
const svSave = () => saveText(svMarkdown(), 'notas.md', 'text/markdown', 'md', 'Markdown');

/* ===== Gráfico de relaciones ===== */
let GR = {all: false, vis: false, help: false};   // help: explicación desplegada con relaciones (la primera vez que se abre y con el botón ❓)
function grLayout(n, edges, W, H) {   // disposición de fuerzas determinista: repulsión entre nodos, muelles en las aristas y gravedad al centro
  const P = Array.from({length: n}, (_, i) => ({x: W / 2 + Math.cos(2 * Math.PI * i / Math.max(n, 1)) * W * .35, y: H / 2 + Math.sin(2 * Math.PI * i / Math.max(n, 1)) * H * .35, vx: 0, vy: 0}));
  const REP = 40000, LEN = W < 600 ? 150 : 200;   // v40.7: un poco más separados, para que quepan los títulos (en el móvil el gráfico mide lo que la pantalla)
  const its = n <= 200 ? 300 : Math.max(40, Math.round(300 * 4e4 / (n * n)));   // cada pasada compara todos los nodos entre sí: con muchos, menos pasadas (1000 nodos tardaban 2,5 s)
  for (let it = 0; it < its; it++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = Math.max(dx * dx + dy * dy, 1), d = Math.sqrt(d2), f = REP / d2; P[i].vx += dx / d * f; P[i].vy += dy / d * f; P[j].vx -= dx / d * f; P[j].vy -= dy / d * f; }
    for (const [a, b] of edges) { const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y, d = Math.max(Math.hypot(dx, dy), 1), f = (d - LEN) * .02; P[a].vx += dx / d * f; P[a].vy += dy / d * f; P[b].vx -= dx / d * f; P[b].vy -= dy / d * f; }
    for (const q of P) { q.vx += (W / 2 - q.x) * .004; q.vy += (H / 2 - q.y) * .004; q.x = Math.min(W - 40, Math.max(40, q.x + q.vx * .5)); q.y = Math.min(H - 30, Math.max(30, q.y + q.vy * .5)); q.vx *= .8; q.vy *= .8; }
  }
  return P;
}
function grData() {   // nodos y aristas del ámbito elegido (todos o solo los visibles con los filtros actuales)
  const base = GR.vis ? visible() : db.papers, ids = new Set(base.map(p => p.id)), E = [];
  for (const p of base) { for (const r of p.related || []) if (ids.has(r) && p.id < r) E.push({a: p.id, b: r, dir: false}); for (const r of p.refTo || []) if (ids.has(r)) E.push({a: p.id, b: r, dir: true}); }
  const linked = new Set(E.flatMap(e => [e.a, e.b])), nodes = base.filter(p => GR.all || linked.has(p.id));
  return {nodes, E};
}
function grOpen() {
  let seen = false; try { seen = !!localStorage.getItem('gp-gr-seen'); localStorage.setItem('gp-gr-seen', '1'); } catch (e) {}
  GR.help = !seen; grDraw(); $('#gr').showModal();   // quien lo abre por primera vez ve la explicación (v40.6: debajo del gráfico); después, solo el gráfico
}
function grDraw() {
  const W = Math.min(880, Math.max(300, Math.round(Math.min(920, innerWidth * .96) - 36))), H = W >= 600 ? 560 : Math.round(W * 1.25);   // v40.7: el dibujo, del ancho de la ventana (en el móvil, a tamaño real)
  const {nodes, E} = grData(), ix = new Map(nodes.map((p, i) => [p.id, i])), P = grLayout(nodes.length, E.map(e => [ix.get(e.a), ix.get(e.b)]), W, H);
  const cut = (t, k) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1).trimEnd() + '…' : t; };   // v40.7: de verdad corto (shortTxt dejaba hasta 60 letras)
  const lbl = p => esc(cut(p.alias || p.title, W < 600 ? 22 : 28)) + (p.year ? ' · ' + p.year : '');
  $('#gr').innerHTML = `<h2>Relaciones entre papers</h2>
    <div class="row"><label class="row"><input type="checkbox" ${GR.vis ? 'checked' : ''} data-onchange="put(GR,'vis',this.checked,grDraw)"> Solo los papers visibles con los filtros actuales</label><label class="row"><input type="checkbox" ${GR.all ? 'checked' : ''} data-onchange="put(GR,'all',this.checked,grDraw)"> Incluir los que no tienen relaciones</label><button class="sm" style="margin-left:auto" data-onclick="put(GR,'help',!GR.help,grDraw)" aria-expanded="${GR.help}">${GR.help ? 'Ocultar la explicación' : '❓ ¿Para qué sirve?'}</button></div>
    <small id="grInfo">${nodes.length} papers · ${E.length} relaciones · <span style="color:#7c5cc4">━ relacionado</span> · <span style="color:#0f8b8d">➜ cita a</span> · clic en un paper para abrirlo</small>
    ${E.length ? '' : grHelp()}
    ${nodes.length ? `<svg id="grSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de relaciones"><defs><marker id="grAr" viewBox="0 0 10 10" refX="17" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#0f8b8d"/></marker></defs>
      ${E.map(e => { const a = P[ix.get(e.a)], b = P[ix.get(e.b)]; return `<line class="ed" data-a="${e.a}" data-b="${e.b}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${e.dir ? '#0f8b8d' : '#7c5cc4'}" stroke-width="1.6" ${e.dir ? 'marker-end="url(#grAr)"' : ''}/>`; }).join('')}
      ${nodes.map((p, i) => `<g class="nd" data-id="${p.id}" data-onclick="grGo('${p.id}')" tabindex="0" data-onkeydown="onEnter(event,grGo,'${p.id}')"><title>${esc(p.title)}</title><circle cx="${P[i].x.toFixed(1)}" cy="${P[i].y.toFixed(1)}" r="8" fill="var(--pri)" stroke="var(--card)" stroke-width="2"/><text x="${(P[i].x + 12).toFixed(1)}" y="${(P[i].y + 4).toFixed(1)}">${lbl(p)}</text></g>`).join('')}</svg>` : ''}${E.length && GR.help ? grHelp(true) : ''}
    <div class="row" style="margin-top:12px"><button data-onclick="relFind()" title="Envía a OpenAlex los DOI de tus papers: propone las relaciones «cita a» entre ellos y te dice qué obras citan varios de ellos y aún no tienes">🔗 Buscar relaciones con OpenAlex</button><button style="margin-left:auto" data-onclick="$('#gr').close()">Cerrar</button></div>`;
  requestAnimationFrame(() => grFit(W));
}
function grFit(W) {   // v40.7: cada título con su fondo (las líneas ya no lo tachan); si se sale por la derecha, al otro lado del punto; si pisa a otro, un poco más arriba o abajo
  const done = [], hit = b => done.some(d => b.x < d.x + d.width && d.x < b.x + b.width && b.y < d.y + d.height && d.y < b.y + b.height);
  for (const t of document.querySelectorAll('#grSvg .nd text')) {
    let b; try { b = t.getBBox(); } catch (e) { return; } if (!b.width) return;
    const c = t.previousElementSibling, cx = +c.getAttribute('cx');
    if (b.x + b.width > W - 4) {   // no cabe a la derecha: al otro lado si hay sitio; si no, en el lado con más sitio y acortado
      const left = cx - 16 > W - cx - 16; if (left) { t.setAttribute('x', (cx - 12).toFixed(1)); t.setAttribute('text-anchor', 'end'); }
      const room = left ? cx - 16 : W - cx - 16; for (let s = t.textContent; t.getComputedTextLength() > room && s.length > 4;) { s = s.slice(0, -2).trimEnd(); t.textContent = s + '…'; }
      b = t.getBBox(); }
    if (done.length < 300 && hit(b)) { const y0 = +t.getAttribute('y'), h = b.height + 2;
      for (const dy of [h, -h, 2 * h, -2 * h]) { t.setAttribute('y', (y0 + dy).toFixed(1)); const c2 = t.getBBox(); if (!hit(c2)) { b = c2; break; } t.setAttribute('y', y0.toFixed(1)); } b = t.getBBox(); }
    done.push(b);
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'grbg');
    [['x', b.x - 3], ['y', b.y - 1], ['width', b.width + 6], ['height', b.height + 2]].forEach(([k, v]) => r.setAttribute(k, v.toFixed(1))); r.setAttribute('rx', 3); t.before(r);
  }
}
function grGo(id) { $('#gr').close(); openPaper(id); }
function grHelp(on) {   // sin relaciones: qué es esta función y cómo empezar, atenuado porque es un texto provisional; on = pedido con el botón ❓ (con relaciones), sin atenuar
  const any = db.papers.some(p => (p.related || []).length || (p.refTo || []).length);
  if (any && !on) return '<div class="grhelp"><p>Con los filtros actuales no se ve ninguna relación. Desmarca «Solo los papers visibles con los filtros actuales» o cambia los filtros de la barra lateral.</p></div>';
  return `<div class="grhelp${on ? ' on' : ''}"><h3>¿Para qué sirve?</h3>
    <p>Este gráfico dibuja cómo se conectan tus papers: cada punto es un paper y cada línea, una relación entre dos. Así ves de un vistazo qué trabajos van juntos, cuáles sirven de base a otros y qué grupos de lectura se forman en tu bibliografía.</p>
    <h3>Dos tipos de relación</h3>
    <ul><li><b style="color:#7c5cc4">━ Relacionado</b>: tratan el mismo tema o se complementan. Es mutua: aparece en los dos papers.</li>
    <li><b style="color:#0f8b8d">➜ Cita a</b>: un paper cita al otro. Tiene dirección: la flecha va del que cita al citado, y el citado lo muestra en «Citado por».</li></ul>
    <h3>Cómo añadir la primera relación</h3>
    <ol><li>Cierra esta ventana y pulsa <b>Editar</b> en un paper.</li>
    <li>Ve a la pestaña <b>«Secciones, etiquetas y relacionados»</b> y abre el bloque <b>«Relacionados»</b>.</li>
    <li>En el desplegable elige <b>«Relacionar con»</b> o <b>«Cita a»</b>, escribe parte del título del otro paper en «Buscar un paper…» y pulsa sobre él.</li>
    <li>Pulsa <b>«Guardar paper»</b> y vuelve a <b>🕸️ Relaciones</b>: verás los dos papers unidos por una línea.</li></ol>
    <h3>En el gráfico</h3>
    <ul><li>Pulsa un paper para abrirlo y editarlo.</li>
    <li><b>«Solo los papers visibles con los filtros actuales»</b> limita el gráfico a lo que muestran tus filtros (búsqueda, sección, etiquetas, lectura…).</li>
    <li><b>«Incluir los que no tienen relaciones»</b> muestra también los papers sueltos, para ver cuáles faltan por conectar.</li></ul>
    <p class="grtmp">${on ? 'Puedes volver a verlo cuando quieras con «❓ ¿Para qué sirve?».' : 'Este texto desaparece en cuanto añadas la primera relación.'}</p></div>`;
}

/* ===== Papelera ===== */
function trashPaper(id) {   // el paper sale de la lista pero se guarda en el JSON, con quién lo citaba, hasta que caduque
  const p = db.papers.find(x => x.id === id); if (!p) return;
  const by = db.papers.filter(q => (q.refTo || []).includes(id)).map(q => q.id);
  db.papers = db.papers.filter(x => x.id !== id);
  db.papers.forEach(q => { q.related = (q.related || []).filter(x => x !== id); q.refTo = (q.refTo || []).filter(x => x !== id); });
  db.trash.push({paper: p, at: new Date().toISOString(), by}); SEL.delete(id); EXP.delete(id);
}
function trOpen() { db.trash = db.trash.filter(t => trashLeft(t) > 0); trDraw(); $('#tr').showModal(); }
function trDraw() {
  $('#tr').innerHTML = `<h2>Papelera</h2><p class="empty">Los papers eliminados se borran definitivamente a los ${TRASH_DAYS} días.</p>` + (db.trash.length ? [...db.trash].reverse().map(t => `<div class="irow"><span><b>${esc(t.paper.alias || t.paper.title)}</b><br><small>${esc(svAuth(t.paper))} · quedan ${trashLeft(t)} días</small></span><span class="row" style="margin-left:auto;flex-wrap:nowrap"><button class="sm" data-onclick="trashRestore('${t.paper.id}')">Restaurar</button><button class="sm" title="Borrar definitivamente" data-onclick="trashDelete('${t.paper.id}')">✕</button></span></div>`).join('') : '<p class="empty">La papelera está vacía.</p>')
    + `<div class="row" style="margin-top:12px">${db.trash.length ? '<button data-onclick="trashEmpty()">Vaciar papelera</button>' : ''}<button style="margin-left:auto" data-onclick="$('#tr').close()">Cerrar</button></div>`;
}
function trashRestore(id) {
  const i = db.trash.findIndex(t => t.paper.id === id); if (i < 0) return;
  const {paper: p, by = []} = db.trash[i]; db.trash.splice(i, 1);
  p.tagIds = (p.tagIds || []).filter(t => db.tags.some(x => x.id === t)); p.sectionIds = (p.sectionIds || []).filter(x => db.sections.some(y => y.id === x));
  if (p.bibIds) { p.bibIds = p.bibIds.filter(x => bibL().some(y => y.id === x)); if (!p.bibIds.length) delete p.bibIds; }
  p.notes ??= []; p.cites ??= {}; p.history ??= []; NEWF(p); p.related = (p.related || []).filter(r => db.papers.some(x => x.id === r)); p.refTo = (p.refTo || []).filter(r => db.papers.some(x => x.id === r));
  p.related.forEach(r => { const q = db.papers.find(x => x.id === r); if (!q.related.includes(p.id)) q.related.push(p.id); });
  by.forEach(r => { const q = db.papers.find(x => x.id === r); if (q && !(q.refTo ??= []).includes(p.id)) q.refTo.push(p.id); });   // vuelve a estar citado por quien lo citaba
  logChange(p, 'Restaurado desde la papelera'); db.papers.push(p); markDirty(); render(); trDraw();
}
async function trashDelete(id) { if (!await askOk('¿Borrar definitivamente este paper? No se podrá recuperar.', {ok: 'Borrar', danger: 1})) return; db.trash = db.trash.filter(t => t.paper.id !== id); markDirty(); render(); trDraw(); }
async function trashEmpty() { if (!await askOk('¿Vaciar la papelera? Los papers que contiene no se podrán recuperar.', {ok: 'Vaciar', danger: 1})) return; db.trash = []; markDirty(); render(); trDraw(); }
function setView(v) { db.settings.view = v; foldSnap(); dirty = true; touch(); render(); }   // la vista se recuerda en el JSON sin crear pasos de deshacer

/* ===== Historial de cambios y relaciones ===== */
const shortTxt = v => { v = String(v ?? '').replace(/\s+/g, ' ').trim(); return !v ? '—' : v.length > 60 ? v.slice(0, 57) + '…' : v; };
const HMAX = () => 50;   // el historial no se guarda en el JSON: solo vive en memoria durante el día
const dbJSON = () => JSON.stringify(db, (k, v) => k === 'history' ? undefined : v, db.settings.jsonPretty ? 2 : undefined);   // en el JSON solo queda la fecha de creación (created); compacto salvo que se pida con sangría (v40: ~35 % más pequeño y más rápido)
const isToday = t => new Date(t).toDateString() === new Date().toDateString();
function logChange(p, ...msgs) {
  const t = new Date().toISOString(); p.history ??= [];
  msgs.filter(Boolean).forEach(s => p.history.push({t, s}));
  if (p.history.length > HMAX()) p.history.splice(0, p.history.length - HMAX());
}
const DIFF_F = {origYear: 'Año original', subtype: 'Designación', authorRole: 'Función del autor', userHandle: 'Usuario (@)', title: 'Título', alias: 'Título personalizado', year: 'Año', venue: 'Revista/editorial', doi: 'DOI', url: 'URL', type: 'Tipo', accessed: 'Fecha de consulta', reading: 'Lectura', rating: 'Valoración', sortKey: 'Clave de orden', volume: 'Volumen', issue: 'Número', pages: 'Páginas', edition: 'Edición', publisher: 'Editorial', place: 'Lugar', pubDate: 'Fecha de publicación', thesisType: 'Tipo de trabajo', isbn: 'ISBN', issn: 'ISSN', series: 'Serie', seriesNumber: 'Número en la serie', institution: 'Institución', docNumber: 'Número de documento', conferenceName: 'Congreso', conferencePlace: 'Lugar del congreso', conferenceDates: 'Fechas del congreso', authorType: 'Tipo de autor', linkMode: 'Enlace en la cita'};
function diffPaper(a, b) {   // a = versión guardada, b = borrador; solo guarda «antes → después» en campos cortos
  const out = [], show = (k, v) => shortTxt(k === 'reading' ? READ[v] : k === 'type' ? TYPES[v] : k === 'authorType' ? AUTH_T[v] : k === 'linkMode' ? LINK_MODES[v] : v), same = k => JSON.stringify(a[k]) === JSON.stringify(b[k]);
  for (const [k, n] of Object.entries(DIFF_F)) if (String(a[k] ?? '') !== String(b[k] ?? '')) out.push(`${n}: ${show(k, a[k])} → ${show(k, b[k])}`);
  if (!same('authors')) out.push('Autores modificados');
  if (!same('editors')) out.push('Editores modificados');
  if (!!a.hideAccessed !== !!b.hideAccessed) out.push(`Fecha de consulta en la cita: ${b.hideAccessed ? 'omitida' : 'incluida'}`);
  if ((a.general || '') !== (b.general || '')) out.push('Notas generales modificadas');
  if (JSON.stringify(a.image || null) !== JSON.stringify(b.image || null)) out.push(b.image ? 'Imagen cambiada' : 'Imagen quitada');
  if (!same('notes')) out.push('Notas por sección editadas');
  if (JSON.stringify(a.bibIds || []) !== JSON.stringify(b.bibIds || [])) { const n = x => bibL().find(s => s.id === x?.[0])?.name || 'ninguna'; out.push(`Bibliografía: ${n(a.bibIds)} → ${n(b.bibIds)}`); }   // v40.40
  if (!same('cites')) out.push('Citas editadas a mano');
  const lst = (label, x, y, name) => { const add = y.filter(i => !x.includes(i)).map(name), del = x.filter(i => !y.includes(i)).map(name);
    if (add.length || del.length) out.push(`${label}: ${[...add.map(n => '+' + n), ...del.map(n => '−' + n)].join(', ')}`); };
  lst('Etiquetas', a.tagIds, b.tagIds, i => db.tags.find(t => t.id === i)?.name || '?');
  lst('Secciones', a.sectionIds, b.sectionIds, i => secName(i));
  lst('Relacionados', a.related, b.related, i => shortTxt(db.papers.find(p => p.id === i)?.title));
  lst('Cita a', a.refTo || [], b.refTo || [], i => shortTxt(db.papers.find(p => p.id === i)?.title));
  return out;
}
function syncRelated(before, p) {   // mantiene la relación simétrica: añade o quita este paper en la lista del otro extremo
  const now = new Set(p.related);
  for (const id of new Set([...before, ...now])) { const q = db.papers.find(x => x.id === id); if (!q || q.id === p.id) continue;
    const has = q.related.includes(p.id);
    if (now.has(id) && !has) { q.related.push(p.id); logChange(q, 'Relacionado con: ' + shortTxt(p.title)); }
    if (!now.has(id) && has) { q.related = q.related.filter(x => x !== p.id); logChange(q, 'Relación quitada: ' + shortTxt(p.title)); } }
}
let RELT = 'rel';   // tipo de relación que se está añadiendo: rel (simétrica) o ref (este paper cita a…)
function relSearch() {
  const q = norm($('#relQ').value.trim()); if (!q) { $('#relRes').innerHTML = ''; return; }
  const list = RELT === 'ref' ? D.refTo : D.related;
  const L = db.papers.filter(p => p.id !== D.id && !list.includes(p.id) && norm([p.title, p.alias, p.year, ...p.authors].join(' ')).includes(q)).slice(0, 8);
  $('#relRes').innerHTML = L.map(p => `<button class="relr" data-onclick="relAdd('${p.id}')">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></button>`).join('') || '<small>Sin resultados.</small>';
}
function relAdd(id) { (RELT === 'ref' ? D.refTo : D.related).push(id); drawD(); }
function relDel(id) { D.related = D.related.filter(x => x !== id); drawD(); }
function refDel(id) { D.refTo = D.refTo.filter(x => x !== id); drawD(); }
let CITED = null;   // id → cuántos papers lo citan; se calcula una vez por pintado (antes, cada tarjeta recorría toda la biblioteca) y se tira con cada cambio
const citedBy = () => { if (!CITED) { CITED = new Map(); for (const q of db.papers) for (const i of new Set(q.refTo || [])) CITED.set(i, (CITED.get(i) || 0) + 1); } return CITED; };
const relCount = p => p.related.length + (p.refTo || []).length + (citedBy().get(p.id) || 0);
function viewRel(id) {   // relaciones de un paper: relacionados, cita a y citado por; se cierra con un clic fuera
  const p = db.papers.find(x => x.id === id); if (!p) return;
  const sec = (t, ids) => { const L = ids.map(i => db.papers.find(x => x.id === i)).filter(Boolean);
    return L.length ? `<h3 style="margin:10px 0 2px">${t}</h3>` + L.map(q => `<div class="irow"><span><b>${esc(q.alias || q.title)}</b><br><small>${esc(q.authors.join('; '))}${q.year ? ' · ' + esc(q.year) : ''}</small></span><button class="sm" style="margin-left:auto" data-onclick="$('#rv').close();openPaper('${q.id}')">Editar</button></div>`).join('') : ''; };
  $('#rv').innerHTML = `<h2>Relaciones de «${esc(shortTxt(p.alias || p.title))}»</h2>${sec('Relacionados', p.related)}${sec('Cita a', p.refTo || [])}${sec('Citado por', db.papers.filter(q => (q.refTo || []).includes(id)).map(q => q.id))}<div class="row" style="margin-top:12px"><button data-onclick="$('#rv').close()">Cerrar</button></div>`;
  $('#rv').showModal();
}
const dragIds = id => SEL.has(id) ? [id, ...db.papers.filter(p => p.id !== id && SEL.has(p.id)).map(p => p.id)] : [id];   // al arrastrar un paper seleccionado van todos los seleccionados
function movePaper(id, from, to) {   // arrastrar un paper de una sección a otra (a '' = Sin sección); si está seleccionado, se mueven todos los seleccionados
  if (from === to) return;
  const ids = dragIds(id); let n = 0;
  ids.forEach(pid => { const p = db.papers.find(x => x.id === pid); if (!p) return;
    const own = p.sectionIds.filter(secById);   // de dónde sale cada uno: de la sección de origen si está en ella; si no, de su única sección
    const f = pid === id || (from ? own.includes(from) : !own.length) ? from : own.length === 1 ? own[0] : null;
    if (f === to || (f === null && (!to || p.sectionIds.includes(to)))) return;
    if (f === null) { p.sectionIds.push(to); logChange(p, 'Sección añadida: ' + secName(to)); n++; return; }   // estaba en varias: se le añade la de destino
    p.sectionIds = p.sectionIds.filter(x => x !== f);
    if (to && !p.sectionIds.includes(to)) p.sectionIds.push(to);
    logChange(p, 'Sección: ' + (f ? secName(f) : 'Sin sección') + ' → ' + (to ? secName(to) : 'Sin sección'));
    if (f && to) p.notes.forEach(x => { if (x.sectionId === f) x.sectionId = to; });   // sus notas se mueven con él
    n++; });
  if (!n) return; markDirty(); render();
  if (ids.length > 1) toast(`${n === 1 ? '1 paper movido' : n + ' papers movidos'} a «${to ? secName(to) : 'Sin sección'}».`, [], 3000);
}
function addTag(id, tid) { const p = db.papers.find(x => x.id === id); if (p && !p.tagIds.includes(tid)) { p.tagIds.push(tid); logChange(p, 'Etiqueta añadida: ' + (db.tags.find(t => t.id === tid)?.name || '?')); markDirty(); } render(); }
const clearOver = () => document.querySelectorAll('.over,.insA,.insB').forEach(x => x.classList.remove('over', 'insA', 'insB'));
document.addEventListener('dragstart', e => {
  const t = e.target.closest?.('.chip[data-tag], .card[draggable=true], .rw[draggable=true]'); if (!t) return;
  if (t.dataset.tag) { e.dataTransfer.setData('application/x-tag', t.dataset.tag); e.dataTransfer.effectAllowed = 'copy'; }
  else { e.dataTransfer.setData('application/x-paper', JSON.stringify({id: t.dataset.id, from: t.dataset.from || ''})); e.dataTransfer.effectAllowed = 'move'; t.classList.add('drag');
    if (SEL.has(t.dataset.id)) document.querySelectorAll('#list [data-id]').forEach(x => SEL.has(x.dataset.id) && x.classList.add('drag')); }   // se ve que van todos los seleccionados
});
document.addEventListener('dragend', () => { clearOver(); document.querySelectorAll('.drag').forEach(x => x.classList.remove('drag')); });
const insAfter = (e, el) => { const r = el.getBoundingClientRect(), wide = el.tagName === 'TR' || r.width > el.parentElement.getBoundingClientRect().width * .6; return wide ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2; };   // ¿antes o después? (en fila: arriba/abajo; en rejilla: izquierda/derecha)
$('#list').addEventListener('dragover', e => {   // etiqueta -> tarjeta; paper -> otro paper (colocarlo antes o después: orden manual) o grupo de sección
  const ty = [...e.dataTransfer.types];
  if (ty.includes('application/x-paper')) {
    const c = e.target.closest('.card[data-id], .rw[data-id]'), g = e.target.closest('.gbox'); if (!c && !g) return;
    e.preventDefault(); clearOver();
    if (c && !c.classList.contains('drag')) c.classList.add('over', insAfter(e, c) ? 'insA' : 'insB'); else if (g && !c) g.classList.add('over');
    return;
  }
  const tgt = ty.includes('application/x-tag') ? e.target.closest('.card, .rw') : null;
  if (!tgt) return; e.preventDefault(); clearOver(); tgt.classList.add('over');
});
$('#list').addEventListener('drop', e => {
  const tag = e.dataTransfer.getData('application/x-tag'), pap = e.dataTransfer.getData('application/x-paper'), c = e.target.closest('.card[data-id], .rw[data-id]'), g = e.target.closest('.gbox');
  clearOver();
  if (tag && c) { e.preventDefault(); addTag(c.dataset.id, tag); }
  else if (pap && c) { e.preventDefault(); const d = JSON.parse(pap); if (c.dataset.id !== d.id) paperPlace(d.id, d.from, g ? g.dataset.sec : null, c.dataset.id, insAfter(e, c)); }
  else if (pap && g) { e.preventDefault(); const d = JSON.parse(pap); movePaper(d.id, d.from, g.dataset.sec); }
});
const sbDropT = e => [...e.dataTransfer.types].includes('application/x-paper') && e.target.closest?.('#secF .cw[data-sec], #tagF .chip[data-tag], #bibF .cw[data-bib]');
$('#side').addEventListener('dragover', e => { const t = sbDropT(e); if (!t) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; clearOver(); t.classList.add('over'); });
$('#side').addEventListener('drop', e => {   // paper -> sección o etiqueta de la barra: se la añade (a todos los seleccionados si el paper lo está)
  const t = sbDropT(e); clearOver(); if (!t) return; e.preventDefault();
  const {id} = JSON.parse(e.dataTransfer.getData('application/x-paper')), ids = SEL.has(id) ? [...SEL] : [id], sec = t.dataset.sec, tag = t.dataset.tag;
  if (t.dataset.bib) return bulkBib(t.dataset.bib, ids);   // v40.40: a una sección de bibliografía (la cambia: va en una sola)
  const name = sec ? secName(sec) : db.tags.find(x => x.id === tag)?.name || '?'; let n = 0;
  ids.forEach(pid => { const p = db.papers.find(x => x.id === pid); if (!p) return;
    if (sec && !p.sectionIds.includes(sec)) { p.sectionIds.push(sec); logChange(p, 'Sección añadida: ' + name); n++; }
    if (tag && !p.tagIds.includes(tag)) { p.tagIds.push(tag); logChange(p, 'Etiqueta añadida: ' + name); n++; } });
  if (n) { markDirty(); render(); } toast(n ? `«${name}» añadida a ${n === 1 ? '1 paper' : n + ' papers'}.` : `Ya la tenía${ids.length > 1 ? 'n' : ''}.`, [], 3000);
});
function toggleS(id) { const i = D.sectionIds.indexOf(id); i < 0 ? D.sectionIds.push(id) : D.sectionIds.splice(i, 1); drawD(); }
/* ---- v40.40: secciones de bibliografía en la ficha: una por paper, en gris; apagadas, solo el botón para crearlas ---- */
function bibBlk() {
  const L = bibL(), cur = D.bibIds?.[0] || '';
  if (!bibOn() || !L.length) return `<button class="bibnew" data-onclick="bibStart()">＋ Secciones de bibliografía</button>`;
  return `<div class="bibch" role="radiogroup" aria-label="Sección de bibliografía">${[{id: '', name: 'Ninguna'}, ...L].map(s => `<span role="radio" aria-checked="${s.id === cur}" tabindex="0" data-onkeydown="bibKey(event,this)">${chip({name: s.name, color: BIB_GRAY}, s.id === cur, `bibPick('${s.id}')`)}</span>`).join('')}</div>
    <div class="row" style="margin-top:6px"><button class="sm" data-onclick="openMg('bibSecs')">✎ Gestionar</button></div>${uiSimple() ? '' : bibDocs()}`;
}
function bibDocs() {   // v40.40: en cada documento con varias listas, en cuál va el paper; se cambia solo para ese documento (modo Completo)
  const W = wcOf(D.id).filter(w => w.slots?.length > 1); if (!W.length) return '';
  return '<div class="bibdocs">' + W.map(w => { const pend = WMV.get(w.did + '|' + D.id), cur = pend ?? w.bm ?? '';
    return `<label class="bibdoc">En <b>${esc(w.doc)}</b> va en <select data-onchange="wordMove('${esc(w.did)}','${D.id}',this.value)"><option value="">${esc(pend == null && w.bl?.length ? (w.bm ? 'Según su sección' : w.bl.map(k => w.slots.find(s => s.k === k)?.n || '').filter(Boolean).join(', ')) : 'Según su sección')}</option>${w.slots.map(s => `<option value="${esc(s.k)}"${cur === s.k ? ' selected' : ''}>Solo en: ${esc(s.n)}</option>`).join('')}</select>${pend != null ? ' <small>(pendiente de abrir el documento)</small>' : ''}</label>`; }).join('') + '</div>';
}
function bibKey(e, el) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.querySelector('.chip')?.click(); } }
function bibPick(id) { if (id) D.bibIds = [id]; else delete D.bibIds; drawD(); }
function bibStart() { if (bibL().length && !bibOn()) { db.settings.bibSecs = true; markDirty(); render(); } openMg('bibSecs'); $('#mg').addEventListener('close', () => { if ($('#dlg').open && D) drawD(); }, {once: true}); }   // con secciones ya creadas, la enciende; si no, al crear la primera
function mgClose() { $('#mg').close(); render(); }
function toggleT(id) { const i = D.tagIds.indexOf(id); i < 0 ? D.tagIds.push(id) : D.tagIds.splice(i, 1); drawD(); }
let CLOC = '';   // página o parte citada que se usa en la cita en el texto (no se guarda)
const itHtml = k => STYLES[k].inText(D, ex(), CLOC).map((x, i) => `<div class="row" style="align-items:center"><small>${esc(x.k)}:</small> <span>${citeHtml(x.t)}</span><button data-onclick="copyIT('${k}',${i},0,this)">Copiar</button><button data-onclick="copyIT('${k}',${i},1,this)" title="Con cursiva, para pegar en Word o Docs">Copiar con formato</button></div>`).join('');
function drawIT() { for (const k of Object.keys(STYLES)) { const e = $('#it_' + k); if (e) e.innerHTML = itHtml(k); } }
async function copyIT(k, i, rich, b) {   // copia la cita en el texto (texto plano o con cursiva real)
  const t = STYLES[k].inText(D, ex(), CLOC)[i].t, host = $('#dlg');
  if (rich) await clipHtml(`<p style="font-family:'Times New Roman',serif;font-size:12pt">${citeHtml(t)}</p>`, citeTxt(t), host); else await clipText(citeTxt(t), host);
  if (b) { const o = b.textContent; b.textContent = 'Copiado ✓'; setTimeout(() => b.textContent = o, 1400); }
}
async function copyC(k, rich, b) {   // copia la cita sin marcas (texto) o con cursiva real (formato)
  const raw = citeRaw(k), host = $('#dlg');
  if (rich) await clipHtml(`<p style="font-family:'Times New Roman',serif;font-size:12pt">${citeHtml(raw)}</p>`, citeTxt(raw), host); else await clipText(citeTxt(raw), host);
  if (b) { const t = b.textContent; b.textContent = 'Copiado ✓'; setTimeout(() => b.textContent = t, 1400); }
}
async function keyCopy(kind) {   // copia \cite{clave} o [@clave] y fija la clave (en la ficha y, si el paper ya existe, en la biblioteca)
  let k = String(D.key || '').trim(); if (k && !KEY_RX.test(k)) return say('La clave de cita solo admite letras sin tilde, números y _ : . + - (sin espacios).');
  if (k && keysUsed(D.id).has(k.toLowerCase())) return say(`Otro paper ya usa la clave «${k}».`);
  if (!k) k = keyNew(D); D.key = k; const i = $('#dKey'); if (i) i.value = k;
  const p = db.papers.find(x => x.id === D.id); if (p && p.key !== k) { p.key = k; markDirty(); }
  const t = kind === 'tex' ? `\\cite{${k}}` : `[@${k}]`; await copyText(t, $('#dlg')); toast(`Copiado: ${t}`, [], 2500);
}
function commit() {
  if (!D.title.trim()) { tab = 'data'; drawD(); return say('El título es obligatorio.'); }
  if (D.key) { D.key = String(D.key).trim(); if (!KEY_RX.test(D.key)) { tab = 'data'; drawD(); return say('La clave de cita solo admite letras sin tilde, números y _ : . + - (sin espacios).'); }
    if (keysUsed(D.id).has(D.key.toLowerCase())) { tab = 'data'; drawD(); return say(`Otro paper ya usa la clave «${D.key}».`); } } else delete D.key;
  if (D.url && !/^https?:\/\//i.test(D.url)) return say('La URL debe empezar por http:// o https://');
  D.year = D.year ? +D.year : '';
  if (D.bibIds) { D.bibIds = D.bibIds.filter(x => bibL().some(y => y.id === x)).slice(0, 1); if (!D.bibIds.length) delete D.bibIds; }   // v40.40: sin secciones de bibliografía borradas mientras estaba abierta
  const nameFix = x => { if (x.includes(',') || isOrg(x)) return x; const w = x.trim().split(/\s+/); return w.length < 2 ? x : `${w.slice(1).join(' ')}, ${w[0]}`; };   // «Nombre Apellidos» → «Apellidos, Nombre»
  if (!['entidad', 'sin_autor'].includes(D.authorType || 'auto')) D.authors = D.authors.map(nameFix);
  D.editors = (D.editors || []).map(nameFix);
  D.modified = new Date().toISOString();
  const i = db.papers.findIndex(p => p.id === D.id), old = i < 0 ? null : db.papers[i];
  logChange(D, ...(old ? diffPaper(old, D) : ['Creado']));
  if (PEND.has(D.id)) idb('readwrite', st => st.put(PEND.get(D.id), 'img:' + D.id)).catch(() => {});
  for (const n of PDF_N) { const k = pdfKey(D.id, n);   // enlaces de los PDF en este navegador
    if (PEND_PDF.has(k)) idb('readwrite', st => st.put(PEND_PDF.get(k), 'pdf:' + k)).catch(() => {});
    if (!D[pdfF(n)]) pdfForget(k); else if (old && old[pdfF(n)]?.name !== D[pdfF(n)].name) covForget(k); }   // otro PDF: su portada se vuelve a sacar
  syncRelated(old ? old.related : [], D);
  if (i < 0 && !D.bibIds) bibRulesApply([D]);   // v40.40: un paper nuevo sin sección de bibliografía, por las reglas
  i < 0 ? db.papers.push(D) : db.papers[i] = D;
  markDirty(); $('#dlg').close(); render();
}

/* ===== Gestor de etiquetas y secciones ===== */
function openMg(k) { if (k === 'bibSecs') bibL(); MG = k; MGO_FORM = null; if (!ordOf(k).some(o => o.id === MGO)) MGO = ''; drawMg(); $('#mg').showModal(); }
let MGO = '', MGO_FORM = null;   // clasificación elegida en el gestor · formulario de crear o editar una ({id, name, fmt})
function mgOrdHTML() {   // barra de clasificaciones del gestor: elegir, crear, editar, borrar y aplicar
  const L = ordOf(MG), o = L.find(x => x.id === MGO), w = MG === 'tags' ? 'etiqueta' : 'sección';
  if (MGO_FORM) return `<div class="mgo mgof"><b>${MGO_FORM.id ? 'Editar la clasificación' : 'Nueva clasificación'}</b>
    <label>Nombre<input id="mgoName" value="${esc(MGO_FORM.name)}" placeholder="p. ej. Días de la semana" data-onkeydown="mgoKey(event)"></label>
    <label>Valores<select id="mgoFmt">${Object.entries(ORD_FMT).map(([k, v]) => `<option value="${k}" ${MGO_FORM.fmt === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="row"><button class="pri" data-onclick="mgOrdSave()">Guardar</button><button data-onclick="mgOrdCancel()">Cancelar</button></div></div>`;
  return `<div class="mgo"><label>Clasificación para ordenar<select data-onchange="mgOrdSel(this.value)"><option value="">Ninguna (solo el orden de esta lista)</option>${L.map((x, j) => `<option value="${x.id}" ${x.id === MGO ? 'selected' : ''}>${L.length > 1 ? j + 1 + '. ' : ''}${esc(x.name)} · ${ORD_FMT[x.fmt].split(' (')[0].toLowerCase()}</option>`).join('')}</select></label>
    <div class="row"><button data-onclick="mgOrdNew()">＋ Nueva clasificación</button>${o ? `${L.indexOf(o) > 0 ? `<button data-onclick="mgOrdUp()" title="Al ordenar por la columna ${MG === 'tags' ? 'Etiquetas' : 'Secciones'}, la clasificación de más arriba manda y las de debajo desempatan">⬆ Subir</button>` : ''}<button data-onclick="mgOrdEdit()">✎ Editar</button><button class="danger" data-onclick="mgOrdDel()">🗑 Borrar</button>` : ''}</div>
    ${o ? `<small>Pon a cada ${w} su valor (${ORD_FMT[o.fmt].replace(/^[^(]*\(|\)$/g, '')}). En «Ordenar», elige «${MG === 'tags' ? '🏷️' : '📁'} ${esc(o.name)}» para ordenar los papers así; los que no tengan ninguna ${w} con valor van al final.</small>
    <div class="row"><button data-onclick="mgOrdSortPapers()">⇅ Ordenar los papers por «${esc(o.name)}»</button><button data-onclick="mgOrdSortList()">Ordenar también esta lista</button></div>` : ''}</div>`;
}
function mgoKey(e) { if (e.key === 'Enter') { e.preventDefault(); mgOrdSave(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mgOrdCancel(); } }
function mgOrdSel(id) { MGO = id; drawMg(); }
function mgOrdNew() { MGO_FORM = {id: '', name: '', fmt: 'num'}; drawMg(); $('#mgoName')?.focus(); }
function mgOrdEdit() { const o = ordOf(MG).find(x => x.id === MGO); if (o) { MGO_FORM = {id: o.id, name: o.name, fmt: o.fmt}; drawMg(); $('#mgoName')?.focus(); } }
function mgOrdUp() {   // sube la clasificación elegida un puesto entre las de su tipo (la de arriba manda al ordenar por la columna)
  const L = ordOf(MG), i = L.findIndex(x => x.id === MGO); if (i < 1) return;
  const a = db.orders.indexOf(L[i]), b = db.orders.indexOf(L[i - 1]); [db.orders[a], db.orders[b]] = [db.orders[b], db.orders[a]]; markDirty(); drawMg(); render();
}
function mgOrdCancel() { MGO_FORM = null; drawMg(); }
function mgOrdSave() {
  const name = $('#mgoName').value.trim(), fmt = $('#mgoFmt').value; if (!name) return $('#mgoName').focus();
  db.orders ||= []; const o = MGO_FORM.id && db.orders.find(x => x.id === MGO_FORM.id);
  if (o) Object.assign(o, {name, fmt}); else { const id = uid(); db.orders.push({id, name, of: MG, fmt}); MGO = id; }
  MGO_FORM = null; markDirty(); drawMg(); render();
}
async function mgOrdDel() {
  const o = ordOf(MG).find(x => x.id === MGO); if (!o || !await askOk(`¿Borrar la clasificación «${o.name}»? Se quitan sus valores de ${MG === 'tags' ? 'las etiquetas' : 'las secciones'}; las ${MG === 'tags' ? 'etiquetas' : 'secciones'} no se tocan.`)) return;
  db.orders = db.orders.filter(x => x.id !== o.id); db[MG].forEach(x => { if (x.rk) { delete x.rk[o.id]; if (!Object.keys(x.rk).length) delete x.rk; } });
  MGO = ''; markDirty(); drawMg(); render();
}
function mgRk(id, el) {   // valor de una etiqueta o sección en la clasificación elegida; se marca si no se entiende (p. ej. «IIII» no, «IV» sí)
  const x = db[MG].find(y => y.id === id), o = ordOf(MG).find(y => y.id === MGO), v = el.value.trim(); if (!x || !o) return;
  if (v) (x.rk ||= {})[o.id] = v; else if (x.rk) { delete x.rk[o.id]; if (!Object.keys(x.rk).length) delete x.rk; }
  el.classList.toggle('bad', !!v && ordVal(o, v) == null); markDirty();
}
function mgOrdSortPapers() { F.sorts = [{k: 'o:' + MGO, d: 1}]; $('#mg').close(); render(); toast('Papers ordenados por la clasificación. Se cambia en «Ordenar».', [], 3000); }
function mgOrdSortList() {   // reordena las etiquetas o secciones según sus valores (las que no tienen, al final, en su orden)
  const o = ordOf(MG).find(y => y.id === MGO); if (!o) return; const v = x => ordVal(o, x.rk?.[o.id]);
  db[MG] = db[MG].map((x, i) => ({x, i, v: v(x)})).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : typeof a.v === 'number' ? a.v - b.v : COLL.compare(a.v, b.v)) || a.i - b.i).map(e => e.x);
  markDirty(); drawMg(); render();
}
function drawMg() {   // v40.6: una fila por línea (color, nombre, descripción, cuántos papers, ↑ ↓, fusionar y 🗑); las clasificaciones, abajo y plegadas
  const B = MG === 'bibSecs', o = !B && !MGO_FORM && ordOf(MG).find(x => x.id === MGO), kv = x => x.rk?.[o.id] || '', T = MG === 'tags', w = T ? 'etiqueta' : B ? 'sección de bibliografía' : 'sección', fld = mgFld();   // v40.40: B = secciones de bibliografía (grises, sin descripción ni clasificaciones)
  const cnt = id => db.papers.reduce((n, p) => n + ((p[fld] || []).includes(id) ? 1 : 0), 0);
  const ordOpen = !!(MGO || MGO_FORM || CFG_OPEN.has('mgo') || ordOf(MG).length), ordOn = !B && (!uiSimple() || MGO || MGO_FORM);
  $('#mg').innerHTML = `<div class="dh"><h2>${T ? 'Etiquetas' : B ? '📚 Secciones de bibliografía' : 'Secciones'}</h2><div class="dbtn"><button data-onclick="mgClose()">Cerrar ✕</button></div></div>` + (B && !db[MG].length ? '<p class="empty">Aún no hay ninguna. Crea la primera (p. ej. «Fuentes primarias»).</p>' : '') + db[MG].map(x => `<div class="mgr ${T || B ? 'mgt' : 'mgs'}${B ? ' mgbib' : ''}${o ? ' mgkon' : ''}"${B ? ` draggable="true" data-mgid="${x.id}" title="Arrastra para cambiar el orden"` : ''}>
    ${o ? `<input class="mgk${kv(x) && ordVal(o, kv(x)) == null ? ' bad' : ''}" value="${esc(kv(x))}" placeholder="${ORD_PH[o.fmt]}" aria-label="Valor en «${esc(o.name)}»" title="Valor en «${esc(o.name)}»" data-oninput="mgRk('${x.id}',this)">` : ''}
    ${B ? '<span class="mgc mgcb" aria-hidden="true"></span>' : `<input class="mgc" type="color" value="${esc(x.color || '#888888')}" aria-label="Color" data-oninput="upd('${x.id}','color',this.value)">`}<input class="mgn" value="${esc(x.name)}" aria-label="Nombre" data-oninput="upd('${x.id}','name',this.value)">
    ${T || B ? '' : `<input class="mgd" placeholder="Descripción (opcional)" aria-label="Descripción" value="${esc(x.description || '')}" data-oninput="upd('${x.id}','description',this.value)">`}
    <small class="mgn2" title="Papers con esta ${w}">${cnt(x.id)} ${cnt(x.id) === 1 ? 'paper' : 'papers'}</small>
    <span class="mgb"><button class="mgu" title="Subir" aria-label="Subir" data-onclick="moveM('${x.id}',-1)">↑</button><button class="mgw" title="Bajar" aria-label="Bajar" data-onclick="moveM('${x.id}',1)">↓</button>${db[MG].length > 1 ? `<button class="mgm" title="Fusionar con otra ${w}" aria-label="Fusionar con otra ${w}" data-onclick="mgMergeMenu(event,'${x.id}')">⤵</button>` : ''}<button class="danger mgx" title="Eliminar" aria-label="Eliminar" data-onclick="delM('${x.id}')">🗑</button></span></div>`).join('') +
    (B ? bibMgExtra() : '') + `<div class="row mgadd"><button class="pri" data-onclick="mgAdd('${uid()}')">+ Añadir ${w}</button>${MG === 'sections' && bibOn() ? `<button data-onclick="openMg('bibSecs')">📚 Secciones de bibliografía…</button>` : B ? `<button data-onclick="openMg('sections')">Secciones de tema…</button>` : ''}</div>` +
    (ordOn ? `<details class="cs mgod" ${ordOpen ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'mgo',this.open)"><summary>Clasificaciones para ordenar <small class="dgn">(avanzado)</small></summary><div class="csb"><small class="mgoh">Para ordenar los papers por un valor de cada ${w} (p. ej. un número o un día de la semana).</small>${mgOrdHTML()}</div></details>` : '');
}
function mgMergeMenu(e, id) {   // v40.6: juntar dos etiquetas o secciones en una
  const x = db[MG].find(y => y.id === id); if (!x) return;
  ctxShow(e, `<div class="ctxh">Juntar «${esc(x.name)}» con…</div>` + db[MG].filter(y => y.id !== id).map(y => `<button data-onclick="ctxClose();mgMerge('${id}','${y.id}')"><span class="ndot" style="background:${esc(y.color || '#888')}"></span> ${esc(y.name)}</button>`).join(''));
}
async function mgMerge(from, to) {
  const T = MG === 'tags', B = MG === 'bibSecs', fld = mgFld(), a = db[MG].find(y => y.id === from), b = db[MG].find(y => y.id === to); if (!a || !b) return;
  if (!await askOk(`¿Juntar «${a.name}» con «${b.name}»? Los papers ${T ? 'con' : 'de'} «${a.name}» pasan a «${b.name}»${T || B ? '' : ', con sus notas'}, y «${a.name}» desaparece. Se puede deshacer.`, {ok: 'Juntar'})) return;
  let n = 0;
  for (const p of db.papers.concat(db.trash.map(t => t.paper))) {   // v40.7: también las notas de esa sección en papers que no la tienen marcada, y los de la papelera
    const L = p[fld] || [], has = L.includes(from), hasN = !T && !B && p.notes.some(q => q.sectionId === from); if (!has && !hasN) continue;
    if (has) p[fld] = [...new Set(L.map(i => i === from ? to : i))];
    if (hasN) p.notes.forEach(q => { if (q.sectionId === from) q.sectionId = to; });
    if (db.papers.includes(p)) { n++; logChange(p, `${T ? 'Etiqueta' : B ? 'Bibliografía' : 'Sección'}: ${a.name} → ${b.name}`); } }
  if (T) { db.sections.forEach(s => { if (s.tagIds.includes(from)) s.tagIds = [...new Set(s.tagIds.map(i => i === from ? to : i))]; }); if (F.tags.delete(from)) F.tags.add(to); F.exTags.delete(from); }
  else if (!B && F.secs.delete(from)) F.secs.add(to);
  db[MG] = db[MG].filter(y => y.id !== from); markDirty(); drawMg(); render();
  toast(`«${a.name}» se ha juntado con «${b.name}» (${n === 1 ? '1 paper' : n + ' papers'}).`, [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}], 6000);
}
/* ---- v40.40: plantillas, reglas automáticas y orden arrastrando de las secciones de bibliografía ---- */
const BIB_TPL = [['Primarias / Secundarias', ['Fuentes primarias', 'Fuentes secundarias']], ['Legislación / Jurisprudencia / Doctrina', ['Legislación', 'Jurisprudencia', 'Doctrina']], ['Libros / Artículos / Webs', ['Libros', 'Artículos', 'Recursos web']], ['Por capítulo', ['Capítulo 1', 'Capítulo 2', 'Capítulo 3']]];
const BIB_TPL_RULES = {Legislación: ['y', 'legislacion'], Jurisprudencia: ['y', 'jurisprudencia'], Libros: ['y', 'libro'], Artículos: ['y', 'articulo'], 'Recursos web': ['y', 'web']};   // plantillas que ya traen su regla por tipo
function bibTpl(i) {
  const [, names] = BIB_TPL[i] || [], L = bibL(), low = s => s.trim().toLowerCase(); if (!names) return; let n = 0;
  for (const name of names) { let s = L.find(x => low(x.name) === low(name)); if (!s) { s = {id: uid(), name}; L.push(s); n++; }
    const r = BIB_TPL_RULES[name]; if (r && !uiSimple() && !bibRules().some(x => x.k === r[0] && x.v === r[1])) bibRules().push({id: uid(), k: r[0], v: r[1], sec: s.id}); }
  db.settings.bibSecs = true; const a = bibRulesApply(); markDirty(); drawMg(); render();
  toast(`${n ? (n === 1 ? 'Una sección creada' : n + ' secciones creadas') : 'Ya las tenías'}${a ? `; ${nPap(a)} colocados por su tipo` : ''}.`, [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}], 5000);
}
const bibRules = () => db.bibRules || (db.bibRules = []);
const bibRuleFit = (r, p) => r.k === 'y' ? baseT(p.type) === r.v || p.type === r.v : r.k === 't' ? (p.tagIds || []).includes(r.v) : false;
function bibRulesApply(L = db.papers) {   // a los papers sin sección de bibliografía, la de la primera regla que cumplan; devuelve cuántos
  const R = bibRules().filter(r => bibL().some(s => s.id === r.sec)); if (!R.length || !bibOn()) return 0; let n = 0;
  for (const p of L) { if (bibOf(p)) continue; const r = R.find(x => bibRuleFit(x, p)); if (!r) continue; p.bibIds = [r.sec]; if (db.papers.includes(p)) { logChange(p, 'Bibliografía (regla): ' + bibL().find(s => s.id === r.sec).name); p.modified = new Date().toISOString(); } n++; }
  return n;
}
function bibMgExtra() {
  const L = bibL(), tpl = `<div class="mgtpl"><small>Plantillas:</small> ${BIB_TPL.map(([t], i) => `<button class="sm" data-onclick="bibTpl(${i})">${esc(t)}</button>`).join('')}</div>`;
  if (uiSimple() || !L.length) return tpl;
  const R = bibRules(), TY = [...new Set(db.papers.map(p => p.type).filter(Boolean))].sort(), tyName = t => TYPES[t] || t;
  const what = r => r.k === 'y' ? 'Tipo: ' + tyName(r.v) : 'Etiqueta: ' + (db.tags.find(t => t.id === r.v)?.name || '?');
  const opts = `<optgroup label="Tipo">${[...new Set([...TY, 'articulo', 'libro', 'capitulo', 'web', 'legislacion', 'jurisprudencia'])].map(t => `<option value="y:${t}">${esc(tyName(t))}</option>`).join('')}</optgroup>${db.tags.length ? `<optgroup label="Etiqueta">${db.tags.map(t => `<option value="t:${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>` : ''}`;
  return tpl + `<details class="cs mgrules" ${R.length || CFG_OPEN.has('bibr') ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'bibr',this.open)"><summary>Reglas automáticas <small class="dgn">(${R.length})</small></summary><div class="csb">
    <small>Los papers sin sección de bibliografía van a la de la primera regla que cumplan. Se aplican al crearlas, al guardar un paper nuevo y con «Aplicar ahora»; lo que pongas a mano manda.</small>
    ${R.map((r, i) => `<div class="row mgrule"><span>${esc(what(r))} → <b>${esc(L.find(s => s.id === r.sec)?.name || '—')}</b></span><button class="sm danger" title="Quitar la regla" aria-label="Quitar la regla" data-onclick="bibRuleDel(${i})">✕</button></div>`).join('')}
    <div class="row mgrule"><select id="brW" aria-label="Si el paper es de">${opts}</select><span>→</span><select id="brS" aria-label="Va en">${L.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><button class="sm" data-onclick="bibRuleAdd()">＋ Regla</button></div>
    ${R.length ? '<div class="row"><button class="sm" data-onclick="bibRulesNow()">Aplicar ahora</button></div>' : ''}</div></details>`;
}
function bibRuleAdd() { const w = $('#brW')?.value || '', s = $('#brS')?.value || ''; if (!w || !s) return; const [k, ...v] = w.split(':'); bibRules().push({id: uid(), k, v: v.join(':'), sec: s}); bibRulesNow(); }
function bibRuleDel(i) { bibRules().splice(i, 1); if (!bibRules().length) delete db.bibRules; markDirty(); drawMg(); }
function bibRulesNow() { const n = bibRulesApply(); markDirty(); drawMg(); render(); toast(n ? `${nPap(n)} colocados por las reglas.` : 'Ningún paper sin sección cumple las reglas.', n ? [{t: 'Deshacer', fn: () => { undo(); if ($('#mg').open) drawMg(); }}] : [], 4000); }
let MG_DRAG = '';
$('#mg').addEventListener('dragstart', e => { const r = e.target.closest?.('.mgr[data-mgid]'); if (!r || MG !== 'bibSecs') return; MG_DRAG = r.dataset.mgid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', MG_DRAG); });
$('#mg').addEventListener('dragover', e => { if (MG_DRAG && e.target.closest?.('.mgr[data-mgid]')) e.preventDefault(); });
$('#mg').addEventListener('drop', e => { const r = e.target.closest?.('.mgr[data-mgid]'); if (!MG_DRAG || !r) return; e.preventDefault(); const L = bibL(), a = L.findIndex(x => x.id === MG_DRAG), b = L.findIndex(x => x.id === r.dataset.mgid); MG_DRAG = '';
  if (a < 0 || b < 0 || a === b) return; L.splice(b, 0, L.splice(a, 1)[0]); markDirty(); drawMg(); render(); });
$('#mg').addEventListener('dragend', () => { MG_DRAG = ''; });
const mgFld = () => MG === 'tags' ? 'tagIds' : MG === 'bibSecs' ? 'bibIds' : 'sectionIds';   // v40.40: el campo del paper que lleva lo que se gestiona
function upd(id, k, v) { db[MG].find(x => x.id === id)[k] = v; markDirty(); }
function moveM(id, d) { const a = db[MG], i = a.findIndex(x => x.id === id), j = i + d;
  if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; markDirty(); drawMg(); }
function toggleST(sid, tid) { const s = db.sections.find(x => x.id === sid), i = s.tagIds.indexOf(tid);
  i < 0 ? s.tagIds.push(tid) : s.tagIds.splice(i, 1); markDirty(); drawMg(); }
async function delM(id) {
  const x = db[MG].find(y => y.id === id);
  if (!await askOk(MG === 'tags' ? `¿Eliminar la etiqueta «${x.name}»? Se quitará de todos los papers y secciones.` : MG === 'bibSecs' ? `¿Eliminar la sección de bibliografía «${x.name}»? Sus papers se quedan sin sección de bibliografía.` : `¿Eliminar la sección «${x.name}»? Se borrarán las notas asociadas a ella.`)) return;
  db[MG] = db[MG].filter(y => y.id !== id);
  if (MG === 'tags') { db.papers.forEach(p => p.tagIds = p.tagIds.filter(t => t !== id)); F.tags.delete(id); F.exTags.delete(id); db.sections.forEach(s => s.tagIds = s.tagIds.filter(t => t !== id)); }
  else if (MG === 'bibSecs') { if (db.bibRules) { db.bibRules = db.bibRules.filter(r => r.sec !== id); if (!db.bibRules.length) delete db.bibRules; } db.papers.concat(db.trash.map(t => t.paper)).forEach(p => { if (p.bibIds) { p.bibIds = p.bibIds.filter(x => x !== id); if (!p.bibIds.length) delete p.bibIds; } }); }   // v40.40
  else { db.papers.forEach(p => { p.notes = p.notes.filter(n => n.sectionId !== id); p.sectionIds = p.sectionIds.filter(x => x !== id); }); F.secs.delete(id); }
  markDirty(); drawMg();
}

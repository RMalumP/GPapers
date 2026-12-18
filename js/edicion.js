'use strict';
/* ===== Edición de paper (trabaja sobre un borrador D) ===== */
function openPaper(id, dock) {   // dock: dentro del visor de PDF, en un panel al lado del PDF (se abre en «Notas»)
  if ($('#dlg').open && $('#dlg').classList.contains('rpdock')) { commit(); if ($('#dlg').open) return; rpNtEnd(); }   // las notas del panel derecho se guardan antes de abrir otra ficha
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
  const T = {all: 'Ver todo', data: 'Datos', cite: 'Cita', notes: 'Notas', cls: 'Secciones, etiquetas y relacionados', ...uiSimple() ? {} : {hist: 'Historial'}}; if (!T[tab] && tab !== 'notes') tab = 'all';   // en el modo Sencillo de la app no hay Historial
  const blk = (id, t, body, always) => tab === 'all' || tab === 'cls' ? `<details class="cs" ${ALL_FOLD.has(id) ? '' : 'open'} data-ontoggle="setHas(ALL_FOLD,'${id}',!this.open)"><summary>${t}</summary><div class="csb">${body}</div></details>`   // en «Ver todo» cada bloque lleva su título y se pliega
    : (always ? `<h2 class="grp">${t}</h2>` : '') + body;
  const dock = $('#dlg').classList.contains('vwdock'); if (dock) tab = 'notes';   // al lado del PDF: solo las notas, con una cabecera corta que cabe en un panel estrecho
  let h = dock ? `<div class="dh vwdh"><h2 title="${esc(D.alias || D.title)}">📝 ${esc(D.alias || D.title) || 'Notas'}</h2><div class="dbtn"><button class="pri" data-onclick="commit()" title="Guardar las notas">💾<span> Guardar</span></button><button data-onclick="$('#dlg').close()" title="Cancelar: cerrar sin guardar" aria-label="Cancelar">✕</button><button data-onclick="vwNotesHide()" title="Ver el PDF; lo escrito se queda aquí sin guardar hasta que vuelvas con «📝 Notas»" class="vwdpdf">📄<span> Ver el PDF</span></button></div></div>`
    : `<div class="dh dhp"><h2>${esc(D.alias || D.title) || 'Nuevo paper'}</h2><div class="dbtn"><button class="pri dsave mvs" data-short="Guardar" data-onclick="commit()">Guardar paper</button><button class="dcan mvs" data-short="✕" aria-label="Cancelar" title="Cancelar: cerrar sin guardar" data-onclick="$('#dlg').close()">Cancelar</button></div></div><div class="tabs">${Object.entries(T).map(([k, v]) => `<button class="${tab === k ? 'on' : ''}${TAB_SHORT[k] ? ' mvs' : ''}"${TAB_SHORT[k] ? ` data-short="${TAB_SHORT[k]}"` : ''} data-onclick="tabSet('${k}')">${v}</button>`).join('')}</div>`;   // en el móvil (movil.css) los botones y pestañas largos enseñan su nombre corto (data-short)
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
  if ((tab === 'cite' || tab === 'all') && wcOf(D.id).length) h += blk('wc', '📄 Citado en Word', wcHTML(D.id), true);   // lo que cuenta el complemento de Word
  if (fold) {   // Secciones justo después de la cita y antes de Etiquetas
    h += blk('secs', 'Secciones', db.sections.map(s => chip(s, D.sectionIds.includes(s.id), `toggleS('${s.id}')`)).join('') || '<p class="empty">No hay secciones. Créalas con «Gestionar secciones».</p>', true);
    h += blk('tags', 'Etiquetas', db.tags.map(t => chip(t, D.tagIds.includes(t.id), `toggleT('${t.id}')`)).join('') || '<p class="empty">No hay etiquetas. Créalas con «Gestionar etiquetas».</p>', true);
  }
  if (fold) {
    const chips = (ids, color, del) => ids.map(id => db.papers.find(p => p.id === id)).filter(Boolean).map(p => chip({name: shortTxt(p.alias || p.title) + (del ? ' ✕' : ''), color}, 1, del ? `${del}('${p.id}')` : '')).join('');
    const by = db.papers.filter(q => (q.refTo || []).includes(D.id)).map(q => q.id);
    const RK = {rel: ['Relacionado', '#6b45c2', 'relDel'], ref: ['Cita a', '#0f8b8d', 'refDel'], by: ['Citado por', '#888888', '']};   // una sola lista, con el tipo de cada relación
    const rows = [...D.related.map(id => ['rel', id]), ...D.refTo.map(id => ['ref', id]), ...by.map(id => ['by', id])].map(([k, id]) => [k, db.papers.find(p => p.id === id)]).filter(x => x[1]);
    h += blk('rel', `Relacionados${rows.length ? ` <small class="dgn">(${rows.length})</small>` : ''}`, `<div class="rell">${rows.map(([k, p]) => `<div class="relrow"><span class="relk" style="--rc:${RK[k][1]}">${RK[k][0]}</span><span class="relt">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></span>${RK[k][2] ? `<button class="sm" title="Quitar esta relación" aria-label="Quitar esta relación" data-onclick="${RK[k][2]}('${p.id}')">✕</button>` : `<small class="relh" title="Se quita desde la ficha del otro paper">desde el otro paper</small>`}</div>`).join('') || '<small class="empty">Sin relaciones todavía.</small>'}</div>
      <div class="row relad" style="margin-top:8px;flex-wrap:nowrap"><select style="width:auto" aria-label="Tipo de relación" data-onchange="reltSet(this.value)"><option value="rel" ${RELT === 'rel' ? 'selected' : ''}>＋ Relacionar con</option><option value="ref" ${RELT === 'ref' ? 'selected' : ''}>＋ Este paper cita a</option></select><input id="relQ" placeholder="Buscar un paper…" data-oninput="relSearch()" style="flex:1;min-width:0"></div><div id="relRes"></div>`);
    h += blk('bib', '📚 Bibliografía', bibBlk(), true);   // siempre, aunque la función esté apagada (el botón es la entrada)
  }
  if (tab === 'hist') h += `<div class="hist">${D.history.filter(e => isToday(e.t)).reverse().map(e => `<div class="he"><small>${new Date(e.t).toLocaleString('es-ES')}</small> ${esc(e.s)}</div>`).join('') || '<small>Sin cambios hoy.</small>'}</div><small>Solo lectura. Solo muestra los cambios de hoy y no se guarda en el archivo. Creado el ${D.created ? new Date(D.created).toLocaleDateString('es-ES') : '—'}.</small>`;
  $('#dlg').innerHTML = h; hydrateImgs(); dPrevPaint();
}
/* ===== Pestaña «Datos»: bloques con título y dos modos =====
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
    const P = D[pdfF(n)], ep = isEpub(P?.name), L = (P ? docKind(P.name) : 'PDF o EPUB') + (n === 2 ? ' 2' : ''); if (n === 2 && !D.pdf && !P) continue;   // también EPUB; la fila del primero se ve siempre
    add('links', pdfF(n), !!P || n === 1, `<div class="w pdfrow" data-pdf="${n}"><span>${ep ? '📘' : '📄'} ${L}: ${P ? `<b>${esc(P.name)}</b>` : `<i>ninguno</i> <small class="pdfdz">(o suéltalo aquí)</small>`}</span><button data-onclick="pdfPick(${n})">${P ? 'Cambiar…' : n === 2 ? 'Enlazar un segundo PDF o EPUB…' : 'Enlazar un PDF o EPUB…'}</button>${P ? `<button data-onclick="pdfOpen('${D.id}',${n})">Abrir</button>${ep ? '' : `<label>Página <input type="number" min="1" style="width:5em" value="${P.page || ''}" data-oninput="pdfSetPage(this.value,${n})" placeholder="1"></label>`}${annN(P) ? `<span class="annc" title="Subrayados, notas y comentarios">${annN(P)}</span><button data-onclick="annFromDraft(${n})" title="Escribe (o pone al día) una nota «Anotaciones del PDF» con los subrayados y comentarios, sin abrir el PDF">📝 A las notas</button>` : ''}<select data-onchange="pdfSetVis(this.value,${n})" title="¿Guardar también una copia, con los subrayados, en tu Drive normal (carpeta «GPapers»)?" aria-label="Copia en el Drive normal"><option value="">Drive normal: ${db.settings.pdfVis ? 'sí' : 'no'} (Configuración)</option><option value="si" ${P.vis === 'si' ? 'selected' : ''}>También en mi Drive normal</option><option value="no" ${P.vis === 'no' ? 'selected' : ''}>Solo en la carpeta oculta</option></select><button class="x" data-onclick="pdfClear(${n})" title="Quitar el enlace al ${L}">✕</button>` : ''}${n === 1 ? hlp(`${db.settings.pdfDrive ? 'El archivo se copia a tu Google Drive privado (Configuración).' : 'El archivo no se sube a ningún sitio: solo se recuerda su nombre.'} Puedes enlazar hasta dos por paper (PDF o EPUB), también soltándolos aquí o pegándolos (Ctrl+V).`) : ''}</div>`);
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
  const ord = dgOrd(), blocks = ord.map(g => g === 'id' ? grp('id', 'Identificación', idHead) : grp(g, DGRP.find(x => x[0] === g)[1])).join('');   // apartados en el orden que elijas (▲▼)
  return (top ? prev : '') + mode + auto + blocks + (top ? '' : prev);
}
/* orden de los apartados de la ficha (▲▼ en cada uno) y la cita arriba o abajo; se guardan en los ajustes */
function dgOrd() { const ks = DGRP.map(x => x[0]), o = (db.settings.dgOrder || []).filter(k => ks.includes(k)); return [...new Set([...o, ...ks])]; }
function dgMove(e, id, d) { e?.preventDefault(); e?.stopPropagation(); const o = dgOrd(), i = o.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; db.settings.dgOrder = o; markDirty(); drawD(); }
function citeTopSet(on) { db.settings.citeTop = !!on; markDirty(); drawD(); }
let bdDown = false;   // clic fuera del cuadro de edición = guardar y salir (un paper nuevo en blanco solo se cierra)
const outside = (e, el) => { if (e.target !== el) return false; const r = el.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };   // en el fondo, no en un menú (#ctx) que asome por fuera
$('#dlg').addEventListener('mousedown', e => bdDown = outside(e, e.currentTarget));   // evita cerrar al arrastrar una selección de texto hacia fuera
$('#dlg').addEventListener('click', e => { if (!bdDown || !outside(e, e.currentTarget)) return; bdDown = false;
  !D.title.trim() && !db.papers.some(p => p.id === D.id) && !D.authors.length && !D.url && !D.notes.length ? $('#dlg').close() : commit(); });

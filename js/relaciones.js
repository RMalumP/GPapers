'use strict';
/* Gráfico de relaciones, papelera e historial de cambios. Se carga justo después de js/edicion.js. */
/* ===== Gráfico de relaciones ===== */
let GR = {all: false, vis: false, help: false};   // help: explicación desplegada con relaciones (la primera vez que se abre y con el botón ❓)
function grLayout(n, edges, W, H) {   // disposición de fuerzas determinista: repulsión entre nodos, muelles en las aristas y gravedad al centro
  const P = Array.from({length: n}, (_, i) => ({x: W / 2 + Math.cos(2 * Math.PI * i / Math.max(n, 1)) * W * .35, y: H / 2 + Math.sin(2 * Math.PI * i / Math.max(n, 1)) * H * .35, vx: 0, vy: 0}));
  const REP = 40000, LEN = W < 600 ? 150 : 200;   // un poco más separados, para que quepan los títulos (en el móvil el gráfico mide lo que la pantalla)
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
  const W = Math.min(880, Math.max(300, Math.round(Math.min(920, innerWidth * .96) - 36))), H = W >= 600 ? 560 : Math.round(W * 1.25);   // el dibujo, del ancho de la ventana (en el móvil, a tamaño real)
  const {nodes, E} = grData(), ix = new Map(nodes.map((p, i) => [p.id, i])), P = grLayout(nodes.length, E.map(e => [ix.get(e.a), ix.get(e.b)]), W, H);
  const cut = (t, k) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1).trimEnd() + '…' : t; };   // de verdad corto (shortTxt dejaba hasta 60 letras)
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
function grFit(W) {   // cada título con su fondo (las líneas ya no lo tachan); si se sale por la derecha, al otro lado del punto; si pisa a otro, un poco más arriba o abajo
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
  if (t.dataset.bib) return bulkBib(t.dataset.bib, ids);   // a una sección de bibliografía (la cambia: va en una sola)
  if (sec && e.altKey) {   // v40.59: con Alt, a una sección del árbol: se mueven (salen de la sección de la que vienen)
    const d = JSON.parse(e.dataTransfer.getData('application/x-paper')), own = db.papers.find(x => x.id === id)?.sectionIds.filter(secById) || [], one = F.secs.size === 1 ? [...F.secs][0] : '';
    return movePaper(id, d.from || (own.includes(one) ? one : own.length === 1 ? own[0] : ''), sec);
  }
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
function bibDocs() {   // en cada documento con varias listas, en cuál va el paper; se cambia solo para ese documento (modo Completo)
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
  if (D.bibIds) { D.bibIds = D.bibIds.filter(x => bibL().some(y => y.id === x)).slice(0, 1); if (!D.bibIds.length) delete D.bibIds; }   // sin secciones de bibliografía borradas mientras estaba abierta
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
  if (i < 0 && !D.bibIds) bibRulesApply([D]);   // un paper nuevo sin sección de bibliografía, por las reglas
  i < 0 ? db.papers.push(D) : db.papers[i] = D;
  markDirty(); $('#dlg').close(); render();
}

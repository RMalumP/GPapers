'use strict';
/* ===== Gráfico de relaciones (v0.41) =====
   Cada grupo de papers conectados se coloca aparte (fuerzas de Fruchterman-Reingold: la repulsión y la longitud de las líneas dependen del sitio
   que toca a cada paper, así no se apilan en los bordes) y los grupos se empaquetan, el mayor primero. Los papers sin relaciones van aparte, en una
   rejilla por grupo debajo, y el lienzo crece con la biblioteca: se mira con zoom (rueda, pellizco, + y −), arrastrando el fondo y con «Encajar».
   Color por sección, etiqueta o lectura (la leyenda filtra), tamaño por las veces que lo citan tus papers, títulos solo en los importantes
   hasta acercarse, y al pasar el ratón el paper y sus vecinos resaltados con una tarjeta. Clic: panel lateral con su ficha y sus relaciones;
   doble clic: la ficha. Se puede mover un paper, soltarlo sobre otro para relacionarlos, buscar, ver solo el vecindario de uno, cuatro vistas
   (fuerzas, línea temporal, columnas por grupo y matriz) y exportar la imagen (PNG o SVG). */
let GR = {all: false, vis: false, help: false, view: 'force', color: 'sec', kinds: 'all', orig: 'all', focus: null, depth: 1, q: '', sel: null, hide: new Set(), opts: false, full: false, z: null, pos: new Map()};
const GR_PAL = ['#2457c5', '#c0392b', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#b7950b', '#c2185b', '#5d6d7e', '#00838f', '#6d4c41', '#7cb342'];
const GR_V = {force: 'Fuerzas', time: 'Línea temporal', cols: 'Columnas por grupo', matrix: 'Matriz'};
const GR_C = {sec: 'Sección', tag: 'Etiqueta', read: 'Lectura', none: 'Sin color'};
const GR_O = {all: 'Todos los orígenes', manual: '✍ Puestas a mano', pdf: '📄 Desde el PDF', oa: '🌐 OpenAlex', word: '📝 Word', sug: '💡 Sugerencias'};
let GRD = null;   // lo dibujado: {nodes, E, P: Map id → {x, y, r}, adj, bb, n}
function grGroup(p) {   // grupo de color de un paper
  const pal = (L, i) => L[i]?.color && HEX_RX.test(L[i].color) ? L[i].color : GR_PAL[i % GR_PAL.length];
  if (GR.color === 'sec') { const id = p.sectionIds.find(secById), i = db.sections.findIndex(s => s.id === id); return i < 0 ? {k: '_', name: 'Sin sección', c: '#9aa0a6'} : {k: id, name: secName(id), c: pal(db.sections, i)}; }
  if (GR.color === 'tag') { const id = p.tagIds.find(tagById), i = db.tags.findIndex(t => t.id === id); return i < 0 ? {k: '_', name: 'Sin etiquetas', c: '#9aa0a6'} : {k: id, name: db.tags[i].name, c: pal(db.tags, i)}; }
  if (GR.color === 'read') return {k: p.reading, name: READ[p.reading] || '', c: READ_C[p.reading] || '#888888'};
  return {k: '*', name: '', c: 'var(--pri)'};
}
function grData() {   // nodos y aristas del ámbito elegido
  const base = GR.vis ? visible() : db.papers, ids = new Set(base.map(p => p.id)); let E = [];
  const okO = m => GR.orig === 'all' || (m?.o || 'manual') === GR.orig;
  for (const p of base) {
    if (GR.kinds !== 'ref') for (const r of p.related || []) if (ids.has(r) && p.id < r) { const m = rmGet(p, 'rel', r); if (okO(m)) E.push({a: p.id, b: r, dir: false, m}); }
    if (GR.kinds !== 'rel') for (const r of new Set(p.refTo || [])) if (ids.has(r) && r !== p.id) { const m = rmGet(p, 'ref', r); if (okO(m)) E.push({a: p.id, b: r, dir: true, m}); }
  }
  let keep = null;
  if (GR.focus && ids.has(GR.focus)) {   // vecindario de un paper, a 1, 2 o 3 saltos
    const nb = new Map(); for (const e of E) { (nb.get(e.a) || nb.set(e.a, []).get(e.a)).push(e.b); (nb.get(e.b) || nb.set(e.b, []).get(e.b)).push(e.a); }
    keep = new Set([GR.focus]); let fr = [GR.focus];
    for (let d = 0; d < GR.depth; d++) { const nx = []; for (const x of fr) for (const y of nb.get(x) || []) if (!keep.has(y)) { keep.add(y); nx.push(y); } fr = nx; }
    E = E.filter(e => keep.has(e.a) && keep.has(e.b));
  } else GR.focus = GR.focus && db.papers.some(p => p.id === GR.focus) ? GR.focus : null;
  const linked = new Set(E.flatMap(e => [e.a, e.b]));
  const all = base.filter(p => keep ? keep.has(p.id) : GR.all || linked.has(p.id)), groups = new Map();
  for (const p of all) { const g = grGroup(p); (groups.get(g.k) || groups.set(g.k, {...g, n: 0}).get(g.k)).n++; }
  const nodes = all.filter(p => !GR.hide.has(grGroup(p).k)), nid = new Set(nodes.map(p => p.id));
  return {nodes, E: E.filter(e => nid.has(e.a) && nid.has(e.b)), groups: [...groups.values()].sort((a, b) => b.n - a.n), base};
}
/* ---- Disposición ---- */
function grFR(n, edges, k = 90) {   // Fruchterman-Reingold, determinista; con muchos nodos, la repulsión solo con los cercanos (rejilla)
  const P = Array.from({length: n}, (_, i) => { const a = i * 2.39996, r = k * .6 * Math.sqrt(i + .5); return {x: Math.cos(a) * r, y: Math.sin(a) * r, dx: 0, dy: 0}; });
  if (n < 2) return P;
  const its = n < 60 ? 320 : n < 400 ? 220 : 140, k2 = k * k, big = n > 220;
  let t = k * Math.sqrt(n) * .35;
  for (let it = 0; it < its; it++) {
    for (const q of P) { q.dx = 0; q.dy = 0; }
    const rep = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, d2 = Math.max(dx * dx + dy * dy, .01), f = k2 / d2; a.dx += dx * f; a.dy += dy * f; b.dx -= dx * f; b.dy -= dy * f; };
    if (!big) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) rep(P[i], P[j]); }
    else { const c = 2.5 * k, G = new Map(), W = 1e5; P.forEach((q, i) => { const key = Math.floor(q.x / c) * W + Math.floor(q.y / c), L = G.get(key); if (L) L.push(i); else G.set(key, [i]); });   // celda = un número (columna · W + fila)
      for (const [key, L] of G) { for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) rep(P[L[a]], P[L[b]]);
        for (const o of [W - 1, W, W + 1, 1]) { const M = G.get(key + o); if (M) for (const i of L) for (const j of M) rep(P[i], P[j]); } } }   // cada pareja de celdas vecinas, una sola vez
    for (const [a, b] of edges) { const A = P[a], B = P[b], dx = A.x - B.x, dy = A.y - B.y, d = Math.max(Math.hypot(dx, dy), .01), f = d / k; A.dx -= dx * f; A.dy -= dy * f; B.dx += dx * f; B.dy += dy * f; }
    for (const q of P) { q.dx -= q.x * .01; q.dy -= q.y * .01; const d = Math.hypot(q.dx, q.dy) || 1, m = Math.min(d, t); q.x += q.dx / d * m; q.y += q.dy / d * m; }
    t = Math.max(t * .985, k * .02);
  }
  return P;
}
/* v0.43: la colocación de cada grupo conectado se recuerda: abrir Opciones, cambiar el color o volver a mostrar un grupo de la leyenda
   ya no la calcula otra vez (era casi todo lo que tardaba cada clic con muchos papers). La clave son sus papers y sus relaciones. */
const GR_FR = new Map();
function grFRc(C, ed) {
  const key = C.join() + '|' + ed.map(e => e[0] + '-' + e[1]).join(); let Q = GR_FR.get(key);
  if (!Q) { if (GR_FR.size > 400) GR_FR.clear(); GR_FR.set(key, Q = grFR(C.length, ed)); } return Q;
}
function grLayout(D) {   // posiciones en el mundo (unidades = píxeles con zoom 1)
  const P = new Map(), nodes = D.nodes, idx = new Map(nodes.map((p, i) => [p.id, i])), adj = new Map(nodes.map(p => [p.id, new Set()]));
  for (const e of D.E) { adj.get(e.a).add(e.b); adj.get(e.b).add(e.a); }
  const cited = citedBy(), rOf = p => Math.min(18, 6 + 2.2 * Math.sqrt(cited.get(p.id) || 0)), heads = [];
  const lone = nodes.filter(p => !adj.get(p.id).size && p.id !== GR.focus);
  if (GR.view === 'time' || GR.view === 'cols') {
    const key = GR.view === 'time' ? p => +p.year || 0 : p => grGroup(p).k, cols = new Map();
    for (const p of nodes) (cols.get(key(p)) || cols.set(key(p), []).get(key(p))).push(p);
    const order = [...cols.keys()].sort((a, b) => GR.view === 'time' ? (a || 1e9) - (b || 1e9) : (D.groups.findIndex(g => g.k === a) - D.groups.findIndex(g => g.k === b)));
    const cw = GR.view === 'time' ? 150 : 240; let x = 0;
    for (const k of order) {
      const L = cols.get(k).sort((a, b) => GR.view === 'time' ? COLL.compare(grGroup(a).name, grGroup(b).name) || COLL.compare(a.title, b.title) : (+a.year || 0) - (+b.year || 0) || COLL.compare(a.title, b.title));
      heads.push({x, y: -34, t: GR.view === 'time' ? (k ? String(k) : 'Sin año') : (L[0] ? grGroup(L[0]).name || 'Todos' : '')});
      L.forEach((p, i) => P.set(p.id, {x, y: i * 34, r: rOf(p)})); x += cw;
    }
  } else {
    const comp = [], seen = new Set(lone.map(p => p.id));   // grupos conectados
    for (const p of nodes) { if (seen.has(p.id)) continue; const C = [], st = [p.id]; seen.add(p.id);
      while (st.length) { const x = st.pop(); C.push(x); for (const y of adj.get(x)) if (!seen.has(y)) { seen.add(y); st.push(y); } } comp.push(C); }
    const boxes = comp.map(C => { const li = new Map(C.map((id, i) => [id, i])), ed = []; for (const id of C) for (const y of adj.get(id)) if (id < y) ed.push([li.get(id), li.get(y)]);
      const Q = grFRc(C, ed); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      Q.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
      return {C, Q, x0, y0, w: x1 - x0 + 170, h: y1 - y0 + 60}; }).sort((a, b) => b.C.length - a.C.length);
    const area = boxes.reduce((s, b) => s + b.w * b.h, 0), maxW = Math.max(boxes[0]?.w || 0, Math.sqrt(area) * 1.5, 700);
    let cx = 0, cy = 0, rowH = 0;
    for (const b of boxes) { if (cx > 0 && cx + b.w > maxW) { cx = 0; cy += rowH + 30; rowH = 0; }
      b.C.forEach((id, i) => P.set(id, {x: cx + b.Q[i].x - b.x0 + 20, y: cy + b.Q[i].y - b.y0 + 24, r: rOf(nodes[idx.get(id)])})); cx += b.w + 30; rowH = Math.max(rowH, b.h); }
    if (lone.length) {   // los sueltos, en una rejilla por grupo, debajo
      let y = boxes.length ? cy + rowH + 70 : 0; const per = Math.max(6, Math.floor(maxW / 40));
      heads.push({x: 0, y: y - 30, t: `Sin relaciones (${lone.length})`, big: true});
      const byG = new Map(); for (const p of lone) { const g = grGroup(p); (byG.get(g.k) || byG.set(g.k, {g, L: []}).get(g.k)).L.push(p); }
      for (const {g, L} of [...byG.values()].sort((a, b) => b.L.length - a.L.length)) {
        if (GR.color !== 'none') { heads.push({x: 0, y, t: `${g.name} · ${L.length}`, c: g.c}); y += 28; }
        L.sort((a, b) => COLL.compare(a.alias || a.title, b.alias || b.title)).forEach((p, i) => P.set(p.id, {x: (i % per) * 40 + 8, y: y + Math.floor(i / per) * 36, r: 6, lone: true}));
        y += Math.ceil(L.length / per) * 36 + 22;
      }
    }
  }
  for (const [id, q] of P) { const m = GR.pos.get(GR.view + ':' + id); if (m) { q.x = m.x; q.y = m.y; } }   // lo movido a mano en esta sesión
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of P.values()) { x0 = Math.min(x0, q.x - 20); y0 = Math.min(y0, q.y - 20); x1 = Math.max(x1, q.x + 160); y1 = Math.max(y1, q.y + 20); }
  for (const h of heads) { y0 = Math.min(y0, h.y - 16); x1 = Math.max(x1, h.x + 200); }
  return {P, adj, heads, bb: P.size ? {x: x0, y: y0, w: x1 - x0, h: y1 - y0} : {x: 0, y: 0, w: 1, h: 1}};
}
/* ---- Dibujo ---- */
function grOpen(id) {
  let seen = false; try { seen = !!localStorage.getItem('gp-gr-seen'); localStorage.setItem('gp-gr-seen', '1'); } catch (e) {}
  GR.help = !seen; GR.focus = typeof id === 'string' ? id : null; GR.sel = GR.focus; GR.z = null; GR.hide.clear(); grDraw(); $('#gr').showModal();   // quien lo abre por primera vez ve la explicación (debajo del gráfico); después, solo el gráfico
}
$('#gr').addEventListener('close', () => { if (!$('#gr').open) $('#gr').innerHTML = ''; });   // v0.43: cerrado, no deja miles de elementos en la página
function grEdgePath(a, b, dir, curve) {   // línea (o curva) del borde de un punto al del otro, para que la flecha no quede debajo
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const x1 = a.x + ux * (a.r + 1), y1 = a.y + uy * (a.r + 1), x2 = b.x - ux * (b.r + (dir ? 3 : 1)), y2 = b.y - uy * (b.r + (dir ? 3 : 1));
  if (!curve) return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  const mx = (x1 + x2) / 2 - uy * d * .18 * curve, my = (y1 + y2) / 2 + ux * d * .18 * curve;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
const grCut = (t, k) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1).trimEnd() + '…' : t; };
const grSel = (v, o, ch, lbl) => `<label class="grsl"><span>${lbl}</span><select data-onchange="${ch}">${Object.entries(o).map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
function grDraw() {
  const D = grData(), L = grLayout(D), {P, adj} = L, mob = innerWidth < 700, cited = citedBy();
  GRD = {...D, ...L};
  const deg = p => adj.get(p.id)?.size || 0, rank = [...D.nodes].filter(p => deg(p)).sort((a, b) => (deg(b) + 2 * (cited.get(b.id) || 0)) - (deg(a) + 2 * (cited.get(a.id) || 0)));
  const imp = new Set(D.nodes.length <= 30 ? D.nodes.map(p => p.id) : rank.slice(0, Math.max(12, Math.round(D.nodes.length * .1))).map(p => p.id));
  if (GR.focus) imp.add(GR.focus);
  const pair = new Set(D.E.map(e => e.a + '>' + e.b)), rel = new Set(D.E.filter(e => !e.dir).flatMap(e => [e.a + '>' + e.b, e.b + '>' + e.a])), T = new Map(D.nodes.map(p => [p.id, esc(shortTxt(p.alias || p.title))])), lbl = p => esc(grCut(p.alias || p.title, mob ? 24 : 34)) + (p.year ? ' · ' + p.year : '');
  const edge = e => { const a = P.get(e.a), b = P.get(e.b); if (!a || !b) return '';
    const back = e.dir ? pair.has(e.b + '>' + e.a) || rel.has(e.a + '>' + e.b) : pair.has(e.a + '>' + e.b) || pair.has(e.b + '>' + e.a);   // ida y vuelta, o relacionados y además «cita a»: en curva
    const cls = 'ed' + (e.dir ? ' ref' : ' rel') + (e.m?.cf === 'media' ? ' dud' : '') + (e.m?.o === 'sug' ? ' sug' : '') + (e.m?.o && e.m.o !== 'manual' ? ' auto' : '');
    const t = T.get(e.a) + (e.dir ? ' cita a ' : ' y ') + T.get(e.b) + (e.dir ? '' : ': relacionados')
      + (e.m?.t ? ' · ' + esc((e.dir ? REL_TC : REL_TR)[e.m.t] || '') : '') + (e.m?.o ? ' · ' + REL_O[e.m.o]?.[1] : '') + (e.m?.cf === 'media' ? ' (dudosa)' : '');
    return `<path class="${cls}" data-a="${e.a}" data-b="${e.b}" d="${grEdgePath(a, b, e.dir, back || GR.view !== 'force' ? (e.dir ? 1 : -1) : 0)}" ${e.dir ? 'marker-end="url(#grAr)"' : ''}><title>${t}</title></path>`; };
  const node = p => { const q = P.get(p.id), g = grGroup(p), n = deg(p), c = cited.get(p.id) || 0;
    return `<g class="nd${imp.has(p.id) ? ' imp' : ''}${GR.sel === p.id ? ' sel' : ''}${GR.focus === p.id ? ' foc' : ''}" data-id="${p.id}" transform="translate(${q.x.toFixed(1)},${q.y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(p.alias || p.title)}" data-onkeydown="grKey(event,'${p.id}')"><circle r="${q.r.toFixed(1)}" style="fill:${g.c}"/><text x="${(q.r + 4).toFixed(1)}" y="4">${lbl(p)}</text><desc>${n} · ${c}</desc></g>`; };
  const legend = GR.color === 'none' ? '' : `<div class="grleg" role="group" aria-label="Leyenda: pulsa para ocultar o mostrar">${D.groups.slice(0, 24).map(g => `<button class="grlg${GR.hide.has(g.k) ? ' off' : ''}" style="--c:${g.c}" aria-pressed="${!GR.hide.has(g.k)}" data-onclick="grLeg('${esc(g.k)}')" title="Pulsa para ${GR.hide.has(g.k) ? 'mostrar' : 'ocultar'} este grupo"><i></i>${esc(grCut(g.name, 22))} <small>${g.n}</small></button>`).join('')}</div>`;
  const fp = GR.focus && db.papers.find(p => p.id === GR.focus), nLone = [...P.values()].filter(q => q.lone).length;
  const W = $('#gr'); W.classList.toggle('grfull', GR.full);
  W.innerHTML = `<div class="grhd"><h2>Relaciones entre papers</h2><button class="sm" data-onclick="put(GR,'help',!GR.help,grDraw)" aria-expanded="${GR.help}">${GR.help ? 'Ocultar la explicación' : '❓ ¿Para qué sirve?'}</button><button class="grb" data-onclick="grFull()" title="${GR.full ? 'Salir de pantalla completa' : 'Pantalla completa'}" aria-label="Pantalla completa">${GR.full ? '🗗' : '⛶'}</button><button class="grb" data-onclick="$('#gr').close()" aria-label="Cerrar">✕</button></div>
    <div class="grbar">${grSel(GR.view, GR_V, "grSet('view',this.value)", 'Vista')}${grSel(GR.color, GR_C, "grSet('color',this.value)", 'Color')}
      <span class="grq"><input id="grQ" type="search" placeholder="Buscar en el gráfico" aria-label="Buscar en el gráfico" value="${esc(GR.q)}" data-oninput="grSearch(this.value)" data-onkeydown="grSearchKey(event)"><small id="grQn"></small></span>
      <button class="grb${GR.opts ? ' on' : ''}" data-onclick="put(GR,'opts',!GR.opts,grDraw)" aria-expanded="${GR.opts}">⚙ Opciones ${GR.opts ? '▴' : '▾'}</button></div>
    <div class="grop" ${GR.opts || !mob ? '' : 'hidden'}><label class="row"><input type="checkbox" ${GR.vis ? 'checked' : ''} data-onchange="put(GR,'vis',this.checked,grDraw)"> Solo los papers visibles con los filtros actuales</label><label class="row"><input type="checkbox" ${GR.all ? 'checked' : ''} data-onchange="put(GR,'all',this.checked,grDraw)"> Incluir los que no tienen relaciones</label>
      ${GR.opts ? grSel(GR.kinds, {all: 'Las dos', rel: '━ Solo relacionados', ref: '➜ Solo «cita a»'}, "grSet('kinds',this.value)", 'Relaciones') + grSel(GR.orig, GR_O, "grSet('orig',this.value)", 'Origen') : ''}</div>
    ${fp ? `<div class="grfoc">🕸 Vecindario de «${esc(shortTxt(fp.alias || fp.title))}» ${grSel(String(GR.depth), {1: 'a 1 salto', 2: 'a 2 saltos', 3: 'a 3 saltos'}, "grSet('depth',+this.value)", '')}<button class="grb" data-onclick="grFocus(null)">✕ Ver todos</button></div>` : ''}
    <small id="grInfo">${nPap(D.nodes.length)} · ${plu(D.E.length, 'relación', 'relaciones')}${nLone ? ` (${nLone} sin relaciones, aparte)` : ''} · <span class="grk rel">━ relacionado</span> · <span class="grk ref">➜ cita a</span> · <span class="grk dud">┅ dudosa</span> · ${mob ? 'toca un paper para ver su ficha' : 'clic: ficha al lado · doble clic: abrirla · arrastra para mover o soltar sobre otro'}</small>
    ${legend}${D.E.length ? '' : grHelp()}
    ${D.nodes.length ? GR.view === 'matrix' ? grMatrix(D) : `<div class="grwrap"><svg id="grSvg" role="img" aria-label="Gráfico de relaciones"><defs><marker id="grAr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="grah"/></marker></defs>
      <g id="grW">${L.heads.map(h => `<text class="grgh${h.big ? ' big' : ''}" x="${h.x}" y="${h.y}" ${h.c ? `style="fill:${h.c}"` : ''}>${esc(h.t)}</text>`).join('')}<g class="eds">${D.E.map(edge).join('')}</g><g class="nds">${D.nodes.map(node).join('')}</g></g></svg>
      <div class="grzm"><button class="grb" data-onclick="grZoom(1.25)" title="Acercar" aria-label="Acercar">＋</button><button class="grb" data-onclick="grZoom(0.8)" title="Alejar" aria-label="Alejar">−</button><button class="grb" data-onclick="grFit()" title="Encajar todo" aria-label="Encajar todo">⤢</button></div>
      <div id="grTip" class="grtip" hidden></div><div id="grSide" class="grside" hidden></div></div>` : ''}${D.E.length && GR.help ? grHelp(true) : ''}
    <div class="row grfoot"><button data-onclick="relFind()" title="Envía a OpenAlex los DOI de tus papers: propone las relaciones «cita a» entre ellos y te dice qué obras citan varios de ellos y aún no tienes">🔗 Buscar relaciones con OpenAlex</button><button data-onclick="rbScanAll()" title="Lee la bibliografía de los PDF que este navegador tiene (una vez cada uno) y propone las «cita a» que faltan, sin internet">📄 Buscar en tus PDF</button><button data-onclick="relMissPdf()" title="Obras que citan dos o más de tus PDF y no están en la biblioteca">📚 Lo que te falta</button><button data-onclick="relSugOpen()" title="Papers que parecen ir juntos y aún no están relacionados">💡 Sugerencias</button>${D.nodes.length && GR.view !== 'matrix' ? `<button data-onclick="grExpMenu(event)" title="Guardar el gráfico como imagen">⬇ Imagen</button>` : ''}<button style="margin-left:auto" data-onclick="$('#gr').close()">Cerrar</button></div>`;
  GRD.order = [...rank.map(p => p.id), ...D.nodes.filter(p => !deg(p)).map(p => p.id)]; GRD.lw = new Map(D.nodes.map(p => [p.id, (grCut(p.alias || p.title, mob ? 24 : 34).length + (p.year ? 7 : 0)) * 6.1 + 4]));
  GRD.el = new Map([...document.querySelectorAll('#grSvg .nd')].map(g => [g.dataset.id, g]));
  if ($('#grSvg')) { grWire(); requestAnimationFrame(() => { if (GR.z) grApply(); else grFit(); if (GR.q) grSearch(GR.q); if (GR.sel) grSide(GR.sel); }); }
}
function grSet(k, v) { GR[k] = v; if (k === 'view' || k === 'color' || k === 'depth') GR.z = null; if (k === 'color') GR.hide.clear(); grDraw(); }
function grLeg(k) { GR.hide.has(k) ? GR.hide.delete(k) : GR.hide.add(k); grDraw(); }
function grFocus(id) { GR.focus = id; GR.sel = id; GR.z = null; grDraw(); }
function grFull() { GR.full = !GR.full; GR.z = null; grDraw(); }
function grGo(id) { $('#gr').close(); openPaper(id); }
function grKey(e, id) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); grSide(id); } }
/* ---- Zoom y desplazamiento ---- */
function grApply() {
  const g = $('#grW'), s = $('#grSvg'); if (!g || !GR.z) return; const {x, y, k} = GR.z;
  g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${k.toFixed(4)})`);
  s.style.setProperty('--k', k.toFixed(4));   // los títulos y las líneas, del mismo tamaño en la pantalla con cualquier zoom
  cancelAnimationFrame(GR.lbT); GR.lbT = requestAnimationFrame(grLabels);
}
function grLabels() {   // qué títulos caben sin pisarse, de los más importantes (elegido, buscados, más conectados y citados) a los demás
  const s = $('#grSvg'); if (!s || !GRD?.order || !GR.z) return; const {k, x, y} = GR.z, R = s.getBoundingClientRect(), G = new Map(), C = 80, fz = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fz')) || 1;
  const over = b => { for (let gx = Math.floor(b.x0 / C); gx <= Math.floor(b.x1 / C); gx++) for (let gy = Math.floor(b.y0 / C); gy <= Math.floor(b.y1 / C); gy++) for (const o of G.get(gx + ',' + gy) || []) if (b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1) return true; return false; };
  const put = b => { for (let gx = Math.floor(b.x0 / C); gx <= Math.floor(b.x1 / C); gx++) for (let gy = Math.floor(b.y0 / C); gy <= Math.floor(b.y1 / C); gy++) (G.get(gx + ',' + gy) || G.set(gx + ',' + gy, []).get(gx + ',' + gy)).push(b); };
  const first = [GR.sel, GR.focus, ...[...s.querySelectorAll('.nd.hit')].map(g => g.dataset.id)].filter(Boolean);
  for (const [, q] of GRD.P) { const sx = q.x * k + x, sy = q.y * k + y, r = Math.max(2, q.r * k); if (sx > -20 && sx < R.width + 20 && sy > -20 && sy < R.height + 20) put({x0: sx - r, y0: sy - r, x1: sx + r, y1: sy + r}); }   // los puntos no se tapan
  for (const h of GRD.heads || []) { const sx = h.x * k + x, sy = h.y * k + y; put({x0: sx, y0: sy - 14, x1: sx + h.t.length * 7.5, y1: sy + 3}); }
  for (const id of [...new Set([...first, ...GRD.order])]) {
    const q = GRD.P.get(id), el = GRD.el?.get(id); if (!q || !el) continue;
    const sx = q.x * k + x, sy = q.y * k + y, r = Math.max(2, q.r * k), w = (GRD.lw.get(id) || 60) * fz, b = {x0: sx + r + 2, y0: sy - 8 * fz, x1: sx + r + 4 + w, y1: sy + 7 * fz};
    const on = sx > -w && sx < R.width + 20 && sy > -20 && sy < R.height + 20 && (first.includes(id) || !(q.lone && k < .9) && !over(b));   // los sueltos, con su título al acercarse
    if (on) put(b); if (el.classList.contains('lb') !== on) el.classList.toggle('lb', on);
  }
}
function grFit() {
  const s = $('#grSvg'); if (!s || !GRD) return; const R = s.getBoundingClientRect(), b = GRD.bb, W = R.width || 800, H = R.height || 500;
  const k = Math.min(2, Math.max(.05, Math.min(W / b.w, H / b.h) * .95)); GR.z = {k, x: (W - b.w * k) / 2 - b.x * k, y: (H - b.h * k) / 2 - b.y * k}; grApply();
}
function grZoom(f, cx, cy) {
  const s = $('#grSvg'); if (!s || !GR.z) return; const R = s.getBoundingClientRect(); cx ??= R.width / 2; cy ??= R.height / 2;
  const k = Math.min(6, Math.max(.03, GR.z.k * f)), r = k / GR.z.k; GR.z = {k, x: cx - (cx - GR.z.x) * r, y: cy - (cy - GR.z.y) * r}; grApply();
}
function grCenter(id) { const s = $('#grSvg'), q = GRD?.P.get(id); if (!s || !q || !GR.z) return; const R = s.getBoundingClientRect(), k = Math.max(GR.z.k, 1); GR.z = {k, x: R.width / 2 - q.x * k, y: R.height / 2 - q.y * k}; grApply(); grSideFree(id); }
function grWire() {   // ratón, dedo y teclado sobre el gráfico (no son data-on: necesitan arrastrar)
  const s = $('#grSvg'), ptr = new Map(); let drag = null, pinch = null;
  const world = (cx, cy) => { const R = s.getBoundingClientRect(); return {x: (cx - R.left - GR.z.x) / GR.z.k, y: (cy - R.top - GR.z.y) / GR.z.k}; };
  s.addEventListener('wheel', e => { e.preventDefault(); const R = s.getBoundingClientRect(); grZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - R.left, e.clientY - R.top); }, {passive: false});
  s.addEventListener('pointerdown', e => {
    ptr.set(e.pointerId, {x: e.clientX, y: e.clientY}); s.setPointerCapture?.(e.pointerId); grTip(null);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y), k: GR.z.k}; drag = null; return; }
    const nd = e.target.closest('.nd'); drag = {id: nd?.dataset.id || null, x: e.clientX, y: e.clientY, z: {...GR.z}, moved: false};
  });
  s.addEventListener('pointermove', e => {
    if (ptr.has(e.pointerId)) ptr.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()], R = s.getBoundingClientRect(); grZoom(pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d / GR.z.k, (a.x + b.x) / 2 - R.left, (a.y + b.y) / 2 - R.top); return; }
    if (!drag) { const nd = e.target.closest?.('.nd'); if (e.pointerType === 'mouse') { grHl(nd?.dataset.id || null); grTip(nd ? nd.dataset.id : null, e); } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true;
    if (drag.id) { const q = GRD.P.get(drag.id), w = world(e.clientX, e.clientY); q.x = w.x; q.y = w.y; grMoveNode(drag.id); grDropHint(drag.id); }
    else { GR.z.x = drag.z.x + dx; GR.z.y = drag.z.y + dy; grApply(); }
  });
  const up = e => {
    ptr.delete(e.pointerId); if (pinch) { if (ptr.size < 2) pinch = null; return; }
    const d = drag; drag = null; if (!d) return;
    if (d.id && d.moved) { const q = GRD.P.get(d.id); GR.pos.set(GR.view + ':' + d.id, {x: q.x, y: q.y}); const t = grDropTarget(d.id); grDropHint(null); if (t) grLinkMenu(e, d.id, t); return; }
    if (!d.moved) { if (d.id) grSide(d.id); else grSide(null); }
  };
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  s.addEventListener('pointerleave', () => { if (!drag) { grHl(null); grTip(null); } });
  s.addEventListener('dblclick', e => { const nd = e.target.closest('.nd'); if (nd) grGo(nd.dataset.id); });
}
function grMoveNode(id) {
  const q = GRD.P.get(id), g = document.querySelector(`#grSvg .nd[data-id="${id}"]`); g?.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)})`);
  for (const el of document.querySelectorAll(`#grSvg .ed[data-a="${id}"], #grSvg .ed[data-b="${id}"]`)) { const a = GRD.P.get(el.dataset.a), b = GRD.P.get(el.dataset.b), dir = el.classList.contains('ref'); el.setAttribute('d', grEdgePath(a, b, dir, /Q/.test(el.getAttribute('d')) ? (dir ? 1 : -1) : 0)); }
}
function grDropTarget(id) { const q = GRD.P.get(id); let best = null, bd = Infinity; for (const [k, o] of GRD.P) { if (k === id) continue; const d = Math.hypot(o.x - q.x, o.y - q.y); if (d < o.r + q.r + 6 && d < bd) { bd = d; best = k; } } return best; }
function grDropHint(id) { document.querySelectorAll('#grSvg .nd.drop').forEach(x => x.classList.remove('drop')); const t = id && grDropTarget(id); if (t) document.querySelector(`#grSvg .nd[data-id="${t}"]`)?.classList.add('drop'); }
function grLinkMenu(e, a, b) {   // un paper soltado sobre otro: ¿qué relación?
  const A = db.papers.find(p => p.id === a), B = db.papers.find(p => p.id === b); if (!A || !B) return; const t = p => esc(shortTxt(p.alias || p.title));
  ctxShow(e, `<div class="ctxh">Relacionar los dos papers</div>${A.related.includes(b) ? '' : `<button data-onclick="ctxClose();grLink('${a}','${b}','rel')">━ «${t(A)}» y «${t(B)}»: relacionados</button>`}
    ${(A.refTo || []).includes(b) ? '' : `<button data-onclick="ctxClose();grLink('${a}','${b}','ref')">➜ «${t(A)}» cita a «${t(B)}»</button>`}${(B.refTo || []).includes(a) ? '' : `<button data-onclick="ctxClose();grLink('${b}','${a}','ref')">➜ «${t(B)}» cita a «${t(A)}»</button>`}<button data-onclick="ctxClose()">Cancelar</button>`);
}
function grLink(a, b, k) { if (relLink(a, b, k, null)) { markDirty(); render(); grDraw(); toast('Relación añadida.', [{t: 'Deshacer', fn: undo}], 5000); } }
/* ---- Resaltar, tarjeta y panel lateral ---- */
function grHl(id) {
  const s = $('#grSvg'); if (!s || s.dataset.hl === (id || '')) return; s.dataset.hl = id || '';
  s.querySelectorAll('.hl').forEach(x => x.classList.remove('hl')); s.classList.toggle('hov', !!id); if (!id) return;
  const nb = GRD.adj.get(id) || new Set(); for (const x of [id, ...nb]) s.querySelector(`.nd[data-id="${x}"]`)?.classList.add('hl');
  s.querySelectorAll(`.ed[data-a="${id}"], .ed[data-b="${id}"]`).forEach(x => x.classList.add('hl'));
}
function grTip(id, e) {
  const t = $('#grTip'); if (!t) return; if (!id) { t.hidden = true; t.dataset.id = ''; return; }
  const p = db.papers.find(x => x.id === id); if (!p) return; const w = t.parentElement.getBoundingClientRect();
  if (t.dataset.id !== id) { const g = grGroup(p), n = GRD.adj.get(id)?.size || 0, c = citedBy().get(id) || 0;
    t.innerHTML = `<b>${esc(p.alias || p.title)}</b><small>${esc(svAuth(p))}</small><small>${g.name ? `<i style="background:${g.c}"></i>${esc(g.name)} · ` : ''}${n === 1 ? '1 relación' : n + ' relaciones'}${c ? ` · citado por ${c === 1 ? '1 de tus papers' : c + ' de tus papers'}` : ''}</small>`; t.dataset.id = id; }
  t.hidden = false; t.style.left = Math.min(w.width - t.offsetWidth - 6, e.clientX - w.left + 14) + 'px'; t.style.top = Math.min(w.height - t.offsetHeight - 6, e.clientY - w.top + 14) + 'px';
}
function grSide(id) {
  const s = $('#grSide'); GR.sel = id || null; document.querySelectorAll('#grSvg .nd.sel').forEach(x => x.classList.remove('sel'));
  if (!s) return; if (!id) { s.hidden = true; return; }
  const p = db.papers.find(x => x.id === id); if (!p) { s.hidden = true; return; }
  document.querySelector(`#grSvg .nd[data-id="${id}"]`)?.classList.add('sel'); grLabels();
  const by = db.papers.filter(q => (q.refTo || []).includes(id)), g = grGroup(p);
  const lst = (t, L) => L.length ? `<h4>${t} <small>${L.length}</small></h4>${L.slice(0, 30).map(q => `<button class="grsi" data-onclick="grPick('${q.id}')">${esc(shortTxt(q.alias || q.title))}${q.year ? ` <small>${esc(q.year)}</small>` : ''}</button>`).join('')}` : '';
  const ids = L => L.map(i => db.papers.find(q => q.id === i)).filter(Boolean);
  s.innerHTML = `<div class="grsh"><b>${esc(p.alias || p.title)}</b><button class="grb" data-onclick="grSide(null)" aria-label="Cerrar">✕</button></div>
    <small>${esc(svAuth(p))}${p.venue ? ' · ' + esc(p.venue) : ''}</small>${g.name ? `<div><span class="grlg" style="--c:${g.c}"><i></i>${esc(g.name)}</span> <small>${esc(READ[p.reading] || '')}</small></div>` : ''}
    <div class="row grsb"><button class="grb pri" data-onclick="grGo('${id}')">📝 Ficha</button><button class="grb" data-onclick="viewRel('${id}')">🔗 Relaciones…</button>${GR.focus === id ? '' : `<button class="grb" data-onclick="grFocus('${id}')">🕸 Vecindario</button>`}<button class="grb" data-onclick="relSugOpen('${id}')">💡</button></div>
    ${lst('Relacionados', ids(p.related))}${lst('Cita a', ids(p.refTo || []))}${lst('Citado por', by)}${!p.related.length && !(p.refTo || []).length && !by.length ? '<p class="empty">Sin relaciones. Arrastra el punto sobre otro paper para relacionarlos.</p>' : ''}`;
  s.hidden = false; grSideFree(id);
}
function grSideFree(id) {   // v0.43: si la ficha tapa el paper elegido, el gráfico se aparta lo justo
  const s = $('#grSide'), v = $('#grSvg'), q = GRD?.P.get(id); if (!s || s.hidden || !v || !q || !GR.z || GR.view === 'matrix') return;
  const S = s.getBoundingClientRect(), V = v.getBoundingClientRect(), x = V.left + GR.z.x + q.x * GR.z.k, y = V.top + GR.z.y + q.y * GR.z.k, m = 24;
  if (x < S.left - m || x > S.right + m || y < S.top - m || y > S.bottom + m) return;
  if (S.width > V.width * .8) GR.z.y -= y - (S.top - 40); else GR.z.x -= x - (S.left - 60);
  grApply();
}
function grPick(id) { if (!GRD?.P.has(id)) { GR.focus = id; GR.sel = id; GR.z = null; return grDraw(); } grSide(id); grCenter(id); }
/* ---- Buscar ---- */
function grSearch(v) {
  GR.q = v; const q = norm(v.trim()), s = $('#grSvg'); if (!s) return; let n = 0;
  s.classList.toggle('srch', !!q);
  for (const g of s.querySelectorAll('.nd')) { const p = db.papers.find(x => x.id === g.dataset.id), on = !!q && !!p && norm([p.title, p.alias, p.year, ...p.authors].join(' ')).includes(q); g.classList.toggle('hit', on); if (on) n++; }
  const c = $('#grQn'); if (c) c.textContent = q ? (n === 1 ? '1' : String(n)) : ''; grLabels();
}
function grSearchKey(e) { if (e.key !== 'Enter') return; const g = document.querySelector('#grSvg .nd.hit'); if (g) { grSide(g.dataset.id); grCenter(g.dataset.id); } }
/* ---- Matriz (bibliotecas densas): fila = el que cita o relaciona, columna = el otro ---- */
function grMatrix(D) {
  const deg = new Map(); for (const e of D.E) { deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1); }
  const N = D.nodes.filter(p => deg.get(p.id)).sort((a, b) => COLL.compare(grGroup(a).name, grGroup(b).name) || (deg.get(b.id) - deg.get(a.id))).slice(0, 120);
  if (!N.length) return '<p class="empty">Sin relaciones que mostrar en la matriz.</p>';
  const ix = new Map(N.map((p, i) => [p.id, i])), c = 14, m = 190, Z = m + N.length * c;
  const cells = D.E.filter(e => ix.has(e.a) && ix.has(e.b)).flatMap(e => { const a = ix.get(e.a), b = ix.get(e.b), t = `${esc(shortTxt(N[a].alias || N[a].title))} ${e.dir ? 'cita a' : 'y'} ${esc(shortTxt(N[b].alias || N[b].title))}`;
    const r = (i, j) => `<rect class="mc ${e.dir ? 'ref' : 'rel'}${e.m?.cf === 'media' ? ' dud' : ''}" x="${m + j * c}" y="${m + i * c}" width="${c - 1}" height="${c - 1}"><title>${t}</title></rect>`; return e.dir ? [r(a, b)] : [r(a, b), r(b, a)]; });
  const fit = Z <= (innerWidth - 60) * 1.25;   // v0.43: a su tamaño (antes se estiraba hasta llenar el ancho: con pocos papers, letras enormes y una sola fila a la vista); si casi cabe, se ajusta
  return `<div class="grwrap grmx"><svg id="grSvg" class="mx" style="width:${Z + 80}px${fit ? ';max-width:100%' : ''}" viewBox="0 0 ${Z + 80} ${Z}" role="img" aria-label="Matriz de relaciones">${N.map((p, i) => `<circle cx="${m - 8}" cy="${m + i * c + 6.5}" r="4" style="fill:${grGroup(p).c}"/><text x="${m - 16}" y="${m + i * c + 10}" text-anchor="end">${esc(grCut(p.alias || p.title, 28))}</text><circle cx="${m + i * c + 6.5}" cy="${m - 8}" r="4" style="fill:${grGroup(p).c}"/><text transform="translate(${m + i * c + 9},${m - 15}) rotate(-60)">${esc(grCut(p.alias || p.title, 28))}</text>`).join('')}
    <rect x="${m}" y="${m}" width="${N.length * c}" height="${N.length * c}" class="mxbg"/>${cells.join('')}</svg>${D.nodes.length > N.length ? `<small>Se ven los ${N.length} papers con más relaciones.</small>` : ''}</div>`;
}
/* ---- Exportar la imagen ---- */
function grExpMenu(e) { ctxShow(e, `<div class="ctxh">Guardar el gráfico</div><button data-onclick="ctxClose();grExport('png')">🖼 Imagen PNG</button><button data-onclick="ctxClose();grExport('svg')">✒ SVG (se puede editar)</button>`); }
function grExport(fmt) {
  const s = $('#grSvg'); if (!s || !GRD) return; const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim(), b = GRD.bb;
  const c = s.cloneNode(true); c.querySelector('#grW')?.removeAttribute('transform'); c.classList.remove('hov', 'srch'); c.querySelectorAll('.hl,.hit,.sel').forEach(x => x.classList.remove('hl', 'hit', 'sel'));
  c.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`); c.setAttribute('width', Math.round(b.w)); c.setAttribute('height', Math.round(b.h)); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const css = `text{font:11px system-ui,sans-serif;fill:${v('--fg')};paint-order:stroke;stroke:${v('--card')};stroke-width:4px;stroke-linejoin:round}.grgh{font-weight:600;font-size:13px}.grgh.big{font-size:15px}
    .ed{fill:none;stroke-width:1.6}.ed.rel{stroke:#7c5cc4}.ed.ref{stroke:#0f8b8d}.ed.dud{stroke-dasharray:5 4}.ed.sug{stroke-dasharray:2 4}.grah{fill:#0f8b8d}circle{stroke:${v('--card')};stroke-width:2}`;
  c.insertAdjacentHTML('afterbegin', `<style>${css}</style><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${v('--card')}"/>`);
  let txt = new XMLSerializer().serializeToString(c).replace(/var\(--pri\)/g, v('--pri'));
  if (fmt === 'svg') return download(txt, 'relaciones.svg', 'image/svg+xml');
  const sc = Math.min(2, 8000 / Math.max(b.w, b.h)), img = new Image(), url = URL.createObjectURL(new Blob([txt], {type: 'image/svg+xml'}));
  img.onload = () => { const cv = document.createElement('canvas'); cv.width = Math.round(b.w * sc); cv.height = Math.round(b.h * sc); const x = cv.getContext('2d'); x.scale(sc, sc); x.drawImage(img, 0, 0, b.w, b.h); URL.revokeObjectURL(url);
    cv.toBlob(bl => { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'relaciones.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); };
  img.onerror = () => { URL.revokeObjectURL(url); say('No se pudo preparar la imagen.'); }; img.src = url;
}
function grHelp(on) {   // sin relaciones: qué es esta función y cómo empezar, atenuado porque es un texto provisional; on = pedido con el botón ❓ (con relaciones), sin atenuar
  const any = db.papers.some(p => (p.related || []).length || (p.refTo || []).length);
  if (any && !on) return '<div class="grhelp"><p>Con los filtros actuales no se ve ninguna relación. Desmarca «Solo los papers visibles con los filtros actuales» o cambia los filtros de la barra lateral.</p></div>';
  return `<div class="grhelp${on ? ' on' : ''}"><h3>¿Para qué sirve?</h3>
    <p>Este gráfico dibuja cómo se conectan tus papers: cada punto es un paper y cada línea, una relación entre dos. Así ves de un vistazo qué trabajos van juntos, cuáles sirven de base a otros y qué grupos de lectura se forman en tu bibliografía.</p>
    <h3>Dos tipos de relación</h3>
    <ul><li><b style="color:#7c5cc4">━ Relacionado</b>: tratan el mismo tema o se complementan. Es mutua: aparece en los dos papers.</li>
    <li><b style="color:#0f8b8d">➜ Cita a</b>: un paper cita al otro. Tiene dirección: la flecha va del que cita al citado, y el citado lo muestra en «Citado por».</li>
    <li>Las <b>dudosas</b> (puestas solas desde un PDF con un emparejamiento no del todo seguro) van en línea discontinua.</li></ul>
    <h3>Cómo añadir la primera relación</h3>
    <ol><li>Cierra esta ventana y pulsa <b>Editar</b> en un paper.</li>
    <li>Ve a la pestaña <b>«Secciones, etiquetas y relacionados»</b> y abre el bloque <b>«Relacionados»</b>.</li>
    <li>En el desplegable elige <b>«Relacionar con»</b> o <b>«Cita a»</b>, escribe parte del título del otro paper en «Buscar un paper…» y pulsa sobre él.</li>
    <li>Pulsa <b>«Guardar paper»</b> y vuelve a <b>🕸️ Relaciones</b>: verás los dos papers unidos por una línea.</li></ol>
    <p>O deja que GPaper las busque: <b>📄 Buscar en tus PDF</b> lee la bibliografía de tus PDF, <b>🔗 OpenAlex</b> compara las referencias por el DOI y <b>💡 Sugerencias</b> propone papers que parecen ir juntos.</p>
    <h3>En el gráfico</h3>
    <ul><li><b>Clic</b> en un paper: su ficha y sus relaciones al lado; <b>doble clic</b>: abrirla. Al pasar el ratón se resaltan sus vecinos.</li>
    <li>La <b>rueda</b> (o dos dedos) acerca y aleja; arrastra el fondo para moverte y <b>⤢</b> lo encaja todo. Los títulos de los papers menos conectados salen al acercarte.</li>
    <li><b>Arrastra un paper</b> para moverlo; suéltalo encima de otro para relacionarlos.</li>
    <li><b>Vista</b>: fuerzas, línea temporal (por año), columnas por grupo o matriz. <b>Color</b>: por sección, etiqueta o lectura; la leyenda oculta o muestra cada grupo. El tamaño dice cuántos de tus papers lo citan.</li>
    <li><b>«Incluir los que no tienen relaciones»</b> los pone aparte, debajo, agrupados, para ver cuáles faltan por conectar.</li></ul>
    <p class="grtmp">${on ? 'Puedes volver a verlo cuando quieras con «❓ ¿Para qué sirve?».' : 'Este texto desaparece en cuanto añadas la primera relación.'}</p></div>`;
}

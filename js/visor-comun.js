'use strict';
/* ===== Lo común al visor de PDF (VW, js/visor*.js) y al lector de EPUB (EP, js/epub.js) =====
   Las dos ventanas tienen su estado (VW o EP) y sus funciones con prefijo (vwX y epX), porque cada data-on llama a una por su nombre.
   Cuando el trabajo es el mismo, esas funciones son cortas y llaman a una de aquí con el estado como primer argumento. */
function rdStore(S, hs, fn) {   // un cambio del PDF o EPUB abierto, en todos sus sitios (hs: los «holders» del archivo); y el paper queda como modificado
  for (const h of hs) { fn(h); if (S.src.kind === 'inbox') h.up = vwNow(); }
  const P = S.src.kind === 'paper' && db.papers.find(p => p.id === S.src.id); if (P && hs.includes(P[pdfF(S.src.n)])) P.modified = vwNow();
}
const rdAnnPut = fn => h => { if (!Array.isArray(h.ann)) h.ann = []; fn(h.ann); };   // para rdStore: cambia la lista de anotaciones
const rdBmPut = L => h => { if (L.length) h.bm = [...L]; else delete h.bm; };   // para rdStore: pone los marcadores
function rdPopStyle(S, mut, s) {   // estilo del subrayado abierto: '' resaltado, 'u' línea debajo, 'x' tachado
  const id = S.pop; if (!id) return null; mut(l => { const a = l.find(x => x.id === id); if (!a) return; if (s) a.s = s; else delete a.s; a.up = vwNow(); }); return id;
}
/* ---- Una anotación abierta: el mismo menú en la ventanita (sobre el texto) y desplegado en su fila del panel de Anotaciones ----
   S.pop es la anotación abierta y S.popS dice si lo está en el panel. Solo hay un menú a la vez, así sus campos pueden llevar siempre el mismo id.
   La parte de la cita (a quién cita, qué página) la pinta js/citar.js en el hueco «.cited». */
const rdK = S => S === VW ? 'vw' : 'ep', rdAnns = S => S === VW ? vwAnns() : epAnns(), rdPaper = S => S === VW ? vwPaper() : epPaperOf(), rdSideEl = S => $(`#${rdK(S)}Side`), rdPopEl = S => $(`#${rdK(S)}Pop`);
const rdOn = (S, fn, ...a) => `${rdK(S)}${fn}(${a.map(x => typeof x === 'number' ? x : `'${x}'`).join(',')})`;   // la función de cada ventana para un data-on: vwPopColor(2), epPick('id')
const rdFloat = S => !!S.pop && !S.popS;   // abierta en la ventanita
const RD_KIND = {note: '🗒 Nota', area: '▭ Zona', ink: '✏ Trazo'};
function rdPg(S, a) {   // dónde está: la página impresa, si se sabe, o el capítulo
  return S === EP ? `cap. ${a.p + 1}` : `p. ${esc(LC.gen === VW.gen && LC.pn ? lcPg(a.p) : annPp(a))}`;
}
const rdPgT = (S, a) => S === VW && rdPg(S, a) !== `p. ${a.p + 1}` ? ` title="Página ${a.p + 1} del archivo"` : '';
function rdMenu(S, a) {
  const k = rdK(S), P = rdPaper(S), sd = S.popS, cit = !!(a.t && P), sty = a.k === 'hl' ? lnStyRow(a, k + 'PopStyle') : '', area = S === VW ? vxAreaBtns(a) : '';
  const cs = `<span class="vwcs">${VW_COLORS.map(([c, t], i) => `<button class="vwc${a.c === c ? ' on' : ''}" style="--c:${c}" title="${t}" aria-label="Color ${t}" data-onclick="${rdOn(S, 'PopColor', i)}"></button>`).join('')}</span>`;
  const cm = `<textarea id="${k}Cm" rows="${sd && a.k !== 'note' ? 1 : 3}" placeholder="${a.k === 'note' ? 'Escribe la nota…' : 'Comentario (opcional)…'}" data-oninput="${rdOn(S, 'CmIn')}">${esc(a.m || '')}</textarea>${cit && vfOn('cite') ? '<div class="cited"></div>' : ''}`;
  const b = (fn, i, t, ti, c = '') => `<button${c ? ` class="${c}"` : ''} data-onclick="${fn}" title="${ti}">${i} <span>${t}</span></button>`;
  const cp = a.t ? b(rdOn(S, 'PopCopy'), '📋', 'Copiar', 'Copiar el texto subrayado') : '', ci = cit ? b(`copyAsCite('${k}')`, '❝', 'Copiar con su cita', 'Copiar el texto entre comillas con su cita, en el formato de Configuración → Notas y citas (tecla Q)', 'pri') : '';
  const nt = P ? b(rdOn(S, 'ToNote'), '📝', 'A las notas', 'Añadir a las notas del paper, con la página, para citarlo') : '', del = b(rdOn(S, 'PopDel'), '🗑', 'Borrar', 'Borrar la anotación', 'danger');
  if (sd) return `<div class="vwedh">${cs}${sty}${del}</div>${cm}${ci || cp || nt || area ? `<div class="row vwpopb${ci ? ' edc' : ''}">${ci}${cp}${nt}${area}</div>` : ''}`;
  const lb = annLbl(a.c);
  return `<div class="vwpoph"><span class="vwk"${rdPgT(S, a)}>${a.k === 'hl' ? '🖍 Subrayado' : a.k === 'ink' ? '✏ Trazo a mano' : RD_KIND[a.k]} · ${rdPg(S, a)}${lb ? ' · ' + esc(lb) : ''}</span>${cs}<button class="vwib" data-onclick="${rdOn(S, 'PopClose')}" aria-label="Cerrar">✕</button></div>
    ${a.t ? `<blockquote class="vwq">${esc(a.t.length > 400 ? a.t.slice(0, 400) + '…' : a.t)}</blockquote>` : ''}${cm}<div class="row vwpopb">${sty}${area}${cp}${ci}${nt}${del}</div>`;
}
function rdDrop(S, r, html) {   // menú desplegable dentro del visor (el de la aplicación queda debajo del visor); r: el botón que lo abre
  const k = rdK(S); let m = $(`#${k}Menu`);
  if (!m) { m = document.createElement('div'); m.id = k + 'Menu'; m.className = 'vwfloat vwmenu'; $('#' + k).append(m); m.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && !b.hasAttribute('data-keep')) setTimeout(() => m.hidden = true); }); menuOut(m); }   // data-keep: abre un submenú
  r ||= S.menuR = menuAnchor(`#${k}MoreB`);   // abierto desde Ctrl+K (sin pasar por ⋯), debajo de ⋯ y no en la esquina
  m.innerHTML = html; m.hidden = false; const w = m.offsetWidth; m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; m.style.top = (r.bottom + 4) + 'px';
  m.style.maxHeight = `calc(100dvh - ${Math.round(r.bottom + 12)}px)`; m.style.overflow = 'auto';   // los menús largos (⚙ Ajustes) se desplazan
}
/* La lista del panel: cada fila lleva a su sitio y, con la flecha, despliega el menú */
function rdRow(S, a, P = rdPaper(S)) {   // lo que se lee en una fila: dónde, el texto, el comentario y cómo se citará
  const pk = S.pick, op = S.popS && S.pop === a.id, cut = (t, n) => esc(t.length > n ? t.slice(0, n) + '…' : t), ch = S === EP && epChTitle(a.p);
  return `<small${rdPgT(S, a)}>${pk ? (pk.has(a.id) ? '☑ ' : '☐ ') : ''}${rdPg(S, a)}${S === VW ? ' · ' + (RD_KIND[a.k] || '🖍') : ch ? ' · ' + esc(shortTxt(ch).slice(0, 60)) : ''}</small>${a.t ? `<span class="vwit">${cut(a.t, op ? 400 : 220)}</span>` : ''}${a.m && !op ? `<span class="vwim">💬 ${cut(a.m, 300)}</span>` : ''}`
    + (P && a.t && !op && vfOn('cite') ? `<span class="vwic" translate="no">❝ ${esc(annCite(P, rdFull(S, a), S === EP, db.settings.citePg === false).replace(/^\((.*)\)$/s, '$1'))}</span>` : '');
}
function rdItem(S, a, P) {
  const pk = S.pick, op = S.popS && S.pop === a.id;
  return `<div class="vwiw${op ? ' open' : ''}" data-r="${a.id}" style="--c:${a.c}"><button class="vwi${S.pop === a.id && !op || pk?.has(a.id) ? ' on' : ''}" data-onclick="${rdOn(S, 'Pick', a.id)}"${pk ? ` aria-pressed="${pk.has(a.id)}"` : ''}>${rdRow(S, a, P)}</button>`
    + (pk ? '' : `<button class="vwix" data-onclick="${rdOn(S, 'Unf', a.id)}" aria-expanded="${op}" aria-label="Opciones" title="${op ? 'Plegar' : 'Color, comentario y cita'}"></button>`) + (op ? `<div class="vwed">${rdMenu(S, a)}</div>` : '') + '</div>';
}
const rdRowEl = (S, id) => rdSideEl(S)?.querySelector(`.vwiw[data-r="${id}"]`);
function rdRowPut(S, id) { const r = rdRowEl(S, id), a = r && rdAnns(S).find(x => x.id === id); if (a) r.querySelector('.vwi').innerHTML = rdRow(S, a); }   // una fila, sin repintar la lista
function rdRowOn(S) { if (!S.pick) rdSideEl(S)?.querySelectorAll('.vwiw>.vwi').forEach(b => b.classList.toggle('on', b.parentNode.dataset.r === S.pop && !S.popS)); }
const rdUned = S => rdSideEl(S)?.querySelectorAll('.vwed').forEach(e => e.remove());   // sin el menú del panel (aunque el panel esté cerrado: sus campos no pueden quedar repetidos)
function rdSee(S) {   // la fila de la anotación abierta, a la vista (moviendo solo la lista)
  const r = rdRowEl(S, S.pop), l = r?.closest('.vwsl'); if (!l) return; const R = r.getBoundingClientRect(), L = l.getBoundingClientRect(); if (!L.height) return;
  if (R.top < L.top + 4) l.scrollTop += R.top - L.top - 6; else if (R.bottom > L.bottom - 4) l.scrollTop += Math.min(R.bottom - L.bottom + 8, R.top - L.top - 6);
}
function rdKeep(s, tag, draw) {   // repinta la lista sin perder por dónde iba, el foco ni lo que se está escribiendo
  const l0 = s.querySelector('.vwsl'), y = l0?.dataset.t === tag ? l0.scrollTop : 0, f = s.contains(document.activeElement) ? document.activeElement : null, at = f && ['id', 'data-onclick', 'data-onchange'].find(k => f.getAttribute(k));
  const key = at && f.getAttribute(at), txt = f && (f.tagName === 'TEXTAREA' || f.type === 'text') ? {v: f.value, a: f.selectionStart, b: f.selectionEnd} : null;
  draw(); const l = s.querySelector('.vwsl'); if (l) { l.dataset.t = tag; l.scrollTop = y; }
  return () => { const n = key && [...s.querySelectorAll(`[${at}]`)].find(x => x.getAttribute(at) === key); if (!n || n.disabled) return; n.focus({preventScroll: true});
    if (txt && n.value !== undefined) { if (n.value.trim() === txt.v.trim()) n.value = txt.v; try { n.setSelectionRange(txt.a, txt.b); } catch (e) {} } };
}
function rdCite(S) {   // la parte de la cita del menú abierto (la primera vez hay que cargar js/citar.js)
  const id = S.pop, el = id && (S.popS ? rdRowEl(S, id) : rdPopEl(S))?.querySelector('.cited'); if (!el) return;
  const go = () => { if (S.pop !== id || !el.isConnected) return; citarEd(S, el); };
  if (typeof citarEd === 'function') return go();
  citarJs().then(() => { go(); if (S.popS) rdSee(S); else S === VW ? vwPopPlace() : epPopPlace(); }).catch(() => el.remove());
}
function rdFull(S, a) {   // las de antes de la v0.45 no llevan la página impresa ni a quién citan: con las citas del documento ya leídas, se ponen aquí (para enseñarlas y copiarlas; no se guardan)
  const hl = a.k === 'hl' && !!a.t; if (a.pg && (a.sc || !hl)) return a; const ep = S === EP; if (ep ? EC.gen !== EP.gen || !EC.cits : LC.gen !== VW.gen || !LC.cit || !LC.pn || hl && !(VW.pages[a.p] && vwVp(VW.pages[a.p]))) return a;
  const M = S.full?.gen === S.gen ? S.full : S.full = Object.assign(new Map(), {gen: S.gen}), q = a.q.join(); let x = M.get(a.id);
  if (x?.q !== q) M.set(a.id, x = {q, ...(ep ? ecFill({i: a.p, a: epAQ(a)[0], b: epAQ(a)[1]}) : lcFill(hl ? [a] : [])(a))});
  return {...a, ...(!a.pg && x.pg ? {pg: x.pg} : {}), ...(hl && !a.sc && x.sc ? {sc: x.sc} : {})};
}
const rdFullOf = (src, L) => { const S = [VW, EP].find(S => S.open && S.src?.kind === src.kind && S.src.id === src.id && (S.src.n || 1) === (src.n || 1)); return S ? L.map(a => rdFull(S, a)) : L; };
function rdPgSave(S, L) {   // lo que va a una nota lleva la página impresa: se guarda también en la anotación, para que la nota sepa a qué página del archivo volver
  const M = new Map(L.map(a => [a.id, a.pg])), miss = rdAnns(S).filter(a => !a.pg && M.get(a.id)); if (!miss.length) return;
  (S === VW ? vwMut : epMut)(l => { for (const a of l) if (!a.pg && M.get(a.id)) a.pg = M.get(a.id); }, true);
}
function rdBmClear(n, set) { if (!n) return; set([]); toast(`${n} ${n === 1 ? 'marcador quitado' : 'marcadores quitados'}.`, [{t: 'Deshacer', fn: () => undo()}], 4000); }
/* Desplazamiento automático: la velocidad (1 a 20) se recuerda en este dispositivo y es la misma para PDF y EPUB */
function rdAutoPause(S, sc, on) {   // pausa o sigue; al final del documento se queda en pausa. Devuelve si hay que repintar la barra
  if (!S.auto) return false; S.autoPaused = on ?? !S.autoPaused;
  if (!S.autoPaused) { S.autoY = sc.scrollTop; S.autoT = 0; if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1) S.autoPaused = true; }   // al final no hay nada más
  return true;
}
function rdAutoSet(S, v) { S.autoLv = vwAutoR(v); try { localStorage.setItem(VW_AUTO_K, S.autoLv); } catch (e) {} }
function rdAutoSpeed(S, set, d) { set((S.auto ? S.autoLv : vwAutoLv()) + d / 2); toast(`Velocidad ${vwAutoFmt(S.autoLv)} de 20`, [], 900); }   // cada paso, medio punto
function rdAutoBar(S, b, id) {   // la barra del automático: velocidad, en pausa o no (id: 'vw' o 'ep', el prefijo de sus elementos)
  b.querySelector('.vwcb').classList.toggle('on', vwConcOn()); $(`#${id}AutoR`).value = S.autoLv; $(`#${id}AutoV`).textContent = vwAutoFmt(S.autoLv); b.classList.toggle('paused', !!S.autoPaused);
  const p = b.querySelector('.vwap'); p.textContent = S.autoPaused ? '▶' : '⏸'; p.title = (S.autoPaused ? 'Seguir' : 'Pausa') + ' (barra espaciadora, o toque en el centro de la página)'; p.ariaLabel = S.autoPaused ? 'Seguir' : 'Pausa';
}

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

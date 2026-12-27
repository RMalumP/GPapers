'use strict';
/* ===== Bandeja «PDF por citar» y copia de los PDF en el Drive normal =====
   La bandeja guarda PDF que aún no tienen cita (db.inbox, ver inboxClean en js/modelo.js): se abren en el mismo visor, con subrayados y comentarios,
   y salen de uno en uno encima de la lista para crear su cita (por el DOI de la primera página) o asignarlos a un paper que ya existe.
   El archivo vive como el de cualquier PDF enlazado, con la clave «in-<id>»: copia en este navegador («pdfb:»), miniatura («pdft:») y, si se
   activa, copia en la carpeta oculta de Drive (gpapers-pdf-in-<id>).
   Drive normal: con «Guardar también en mi Drive normal» (Configuración, o en cada PDF), cada PDF se copia ya anotado a la carpeta «GPapers»
   del Drive de la persona, para abrirlo desde Drive, Acrobat o Foxit. Usa el permiso drive.file (no sensible: la app solo ve los archivos que
   ella crea), que se pide la primera vez que se activa. La copia del Drive normal es solo de salida: GPaper nunca la lee ni la borra. */
const inKey = id => 'in-' + id;
const pdfVisOf = pf => !!pf && (pf.vis === 'si' || pf.vis !== 'no' && !!db.settings.pdfVis);
const IB = {i: 0};
const ibFold = () => { try { return localStorage.getItem('gp-ib-fold') === '1'; } catch (e) { return false; } };
function ibFoldSet(v) { try { localStorage.setItem('gp-ib-fold', v ? '1' : '0'); } catch (e) {} inboxDraw(); }
async function inboxDraw() {
  const box = $('#inbox'); if (!box) return; const L = db.inbox || [], s = db.settings, list = $('#list'), btn = $('#ibBtn');
  if (list && (s.inboxPos === 'top' ? box.nextElementSibling !== list : list.nextElementSibling !== box)) s.inboxPos === 'top' ? list.before(box) : list.after(box);   // abajo (por defecto) o arriba de la lista
  const off = !L.length || s.showInbox === false;
  if (btn) { btn.hidden = off || !s.inboxBtn; btn.querySelector('b').textContent = L.length; btn.setAttribute('aria-expanded', String(!!IB.shown)); btn.classList.toggle('on', !!IB.shown); }
  const mb = $('#mvIb'); if (mb) { mb.hidden = off; mb.querySelector('b').textContent = L.length; const on = s.inboxBtn ? !!IB.shown : !ibFold(); mb.setAttribute('aria-pressed', String(on)); mb.classList.toggle('on', on); }   // móvil: 🗃️ en la barra inferior siempre que haya PDF por citar
  box.hidden = off || s.inboxBtn && !IB.shown; if (box.hidden) { box.innerHTML = ''; return; }
  IB.i = Math.max(0, Math.min(IB.i, L.length - 1)); const it = L[IB.i], a = annN(it), fold = ibFold(), dup = ibDup(it);
  box.innerHTML = `<div class="ibh"><button class="ibf" data-onclick="ibFoldSet(${!fold})" aria-expanded="${!fold}" title="Plegar o desplegar"><span class="car">${fold ? '▸' : '▾'}</span><b>🗃️ PDF por citar</b><span class="ibn">${L.length}</span></button>
    ${fold ? '' : `<span class="ibnav"><button data-onclick="inboxGo(-1)" aria-label="Anterior" ${L.length < 2 ? 'disabled' : ''}>‹</button><span>${IB.i + 1} de ${L.length}</span><button data-onclick="inboxGo(1)" aria-label="Siguiente" ${L.length < 2 ? 'disabled' : ''}>›</button></span>`}
    ${!fold && L.filter(x => x.doi && !ibDup(x)).length > 1 ? `<button class="sm ibadd" data-onclick="inboxCiteAll()" title="Crea a la vez la cita de cada PDF con DOI (con los datos de CrossRef); los que fallen o no casen con su título se quedan en la bandeja">＋ Crear todas las citas</button>` : ''}
    <button class="sm ibadd" data-onclick="inboxPick()" title="Añadir PDF a la bandeja (también puedes soltarlos en la ventana)">＋ PDF</button></div>
    ${fold ? '' : `<div class="ibc" data-id="${it.id}"><button class="ibt" data-onclick="inboxOpen('${it.id}',event)" title="Abrir en el visor"><span class="ibi">${isEpub(it.name) ? '📘' : '📄'}</span></button>
      <div class="ibd"><b class="ibname" title="${esc(it.name)}">${esc(it.name)}</b>
        ${it.guess ? `<small title="Título que se ha leído del PDF">${esc(it.guess)}</small>` : ''}${it.doi ? `<small>DOI: ${esc(it.doi)}</small>` : (isEpub(it.name) ? '<small class="ibno">EPUB sin DOI: la cita se crea como libro con sus datos (título, autores, editorial, ISBN).</small>' : (OCRH.on.has(inKey(it.id)) ? '<small class="ibno">🔠 Es un escaneado: reconociendo el texto de su primera página…</small>' : '<small class="ibno">Sin DOI en la primera página: la cita se crea con lo que se ha leído del PDF y la completas tú.</small>'))}
        ${it.duda && !dup ? `<div class="ibdup">⚠ Por revisar: su DOI es de otro título, <b>${esc(shortTxt(it.duda))}</b>. Pulsa «Crear cita» para decidir.</div>` : ''}
        ${dup ? `<div class="ibdup">⚠ Ya tienes este paper: <b>${esc(shortTxt(dup.alias || dup.title) || '(sin título)')}</b>${!pdfFree(dup) ? ' (ya tiene tres PDF)' : ` <button class="sm" data-onclick="ibpGo('${it.id}','${dup.id}')" title="El PDF (y sus anotaciones) pasa a ese paper">🔗 Enlazar a ese paper</button>`}</div>` : ''}
        ${a ? `<button class="ibann" data-onclick="inboxOpenSide('${it.id}',event)" title="Abrir el PDF con la lista de subrayados y comentarios">🖍 ${a} ${a === 1 ? 'anotación' : 'anotaciones'} · ver</button>` : ''}
        <div class="row ibb"><button class="pri" data-onclick="inboxCite('${it.id}')" title="${it.doi ? 'Crea la cita con los datos de CrossRef y abre su ficha para revisarla' : 'Crea la cita con el título y abre su ficha para completarla'}">＋ Crear cita</button>
          <button data-onclick="inboxAssign('${it.id}')" title="La cita ya existe: el PDF pasa a ese paper">🔗 Asignar a un paper</button>
          <button data-onclick="inboxOpen('${it.id}',event)">📖 Abrir</button>${L.length > 1 ? `<button data-onclick="inboxGo(1)" title="Dejarlo para luego y ver el siguiente">Después ›</button>` : ''}
          <button class="x" data-onclick="inboxDel('${it.id}')" title="Quitar de la bandeja">✕</button></div></div></div>`}`;
  if (!fold) { const th = await idb('readonly', st => st.get('pdft:' + inKey(it.id))).catch(() => null), b = box.querySelector(`.ibc[data-id="${it.id}"] .ibt`);
    if (b && typeof th === 'string' && th.startsWith('data:image/')) b.innerHTML = `<img src="${th}" alt="">`; }
}
function inboxGo(d) { const n = (db.inbox || []).length; if (!n) return; IB.i = (IB.i + d + n) % n; inboxDraw(); }
async function inboxPick() {
  try {
    if (FSA) { const hs = await showOpenFilePicker({types: PDF_T, multiple: true}); return inboxAdd(await Promise.all(hs.map(async h => ({file: await h.getFile(), h})))); }
    const fs = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = DOC_ACC; i.multiple = true; i.onchange = () => res([...i.files]); i.oncancel = () => res([]); i.click(); });
    if (fs.length) inboxAdd(fs.map(file => ({file})));
  } catch (e) { if (e.name !== 'AbortError') say('No se pudo elegir el archivo: ' + e.message); }
}
async function inboxAdd(L) {   // L: [{file, h?}]
  L = L.filter(x => isDoc(x.file)); if (!L.length) return;   // PDF o EPUB
  const now = new Date().toISOString(), add = [];
  for (const {file, h} of L) {
    const it = {id: uid(), name: file.name.slice(0, 260), at: now, up: now}, key = inKey(it.id);
    PDF_FILES.set(key, file); pdfKeep(key, file); if (h) idb('readwrite', st => st.put(h, 'pdf:' + key)).catch(() => {});
    add.push(it);
  }
  db.inbox = [...(db.inbox || []), ...add]; markDirty(); IB.i = db.inbox.length - add.length; inboxDraw();
  toast(`${add.length === 1 ? '1 ' + docKind(add[0].name) : add.length + ' archivos'} en la bandeja «PDF por citar».`, [{t: 'Ver', fn: inboxShow}, {t: 'Deshacer', fn: undo}], 6000);
  if (db.settings.showInbox === false) toast('La sección «PDF por citar» está oculta: actívala en Configuración → Apariencia.', [], 5000);
  for (const it of add) if (vwCan() || isEpub(it.name)) await inboxScan(it.id, PDF_FILES.get(inKey(it.id)));   // el EPUB se lee sin PDF.js (también desde file://)
}
async function pdfPage1(doc) {   // miniatura de la primera página (180 px de ancho, JPEG)
  const pg = await doc.getPage(1), v = pg.getViewport({scale: 1}), s = 180 / v.width, vp = pg.getViewport({scale: s}), cv = document.createElement('canvas');
  cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); await pg.render({canvasContext: cv.getContext('2d', {alpha: false}), viewport: vp}).promise;
  return cv.toDataURL('image/jpeg', .72);
}
/* ---- Portada del PDF como imagen del paper: un paper sin imagen y con PDF muestra en la lista la primera página de su primer PDF,
   como la bandeja. La miniatura se guarda en este navegador («pdft:<clave>», con el nombre del PDF) y se saca sin pedir nada: del archivo
   enlazado si ya hay permiso o de la copia del navegador. Si no se puede leer aquí pero está en Google Drive, de esa copia, después de
   sincronizar (covDrive, más abajo). Si no, se saca la primera vez que abres ese PDF. */
const COV = new Map();   // <clave>|<nombre> → miniatura ('' = no se pudo leer el archivo sin pedir permiso)
let COV_Q = Promise.resolve();   // se sacan de una en una, sin frenar la lista
const covOf = p => { const n = pdfsOf(p)[0], pf = n && p[pdfF(n)]; return pf ? {n, pf, key: pdfKey(p.id, n)} : null; };
const covCached = p => { const c = covOf(p); return c && COV.get(c.key + '|' + c.pf.name) || ''; };   // ya sacada en esta sesión: se pinta directamente, sin parpadeo
const covForget = key => { for (const k of COV.keys()) if (k.startsWith(key + '|')) COV.delete(k); return idb('readwrite', st => st.delete('pdft:' + key)).catch(() => {}); };
async function covStored(key, name) { const t = await idb('readonly', st => st.get('pdft:' + key)).catch(() => null); return typeof t === 'string' ? t : t && t.n === name ? t.d : ''; }   // texto: la de la bandeja
async function covQuiet(key, pf) {   // el archivo, solo si se puede leer sin preguntar nada
  let file = PDF_FILES.get(key);
  if (!file && FSA) { const h = await idb('readonly', st => st.get('pdf:' + key)).catch(() => null); try { if (h && await h.queryPermission({mode: 'read'}) === 'granted') file = await h.getFile(); } catch (e) {} }
  return file || await pdfKept(key, pf.name) || (pf.from ? await pdfKept(pf.from, pf.name) : null);
}
async function covMake(key, pf, file) {
  if (file && isEpub(pf.name)) { const bk = await epBook(file).catch(() => null), d = bk ? await epThumb(bk) : ''; if (d) await idb('readwrite', st => st.put({n: pf.name, d}, 'pdft:' + key)).catch(() => {}); return d; }   // EPUB: su portada
  if (!vwCan() || !file) return ''; let doc;
  try { doc = await pdfDoc(file);
    const d = await pdfPage1(doc); await idb('readwrite', st => st.put({n: pf.name, d}, 'pdft:' + key)).catch(() => {}); return d; }
  catch (e) { return ''; } finally { doc?.destroy(); }
}
function covGet(p) {
  const c = covOf(p); if (!c) return Promise.resolve(''); const ck = c.key + '|' + c.pf.name;
  if (COV.has(ck)) return Promise.resolve(COV.get(ck));
  const pr = COV_Q = COV_Q.then(async () => { if (COV.has(ck)) return COV.get(ck); const d = await covStored(c.key, c.pf.name) || await covMake(c.key, c.pf, await covQuiet(c.key, c.pf)); COV.set(ck, d); return d; });
  return pr;
}
const covPaint = (el, p, d) => { el.innerHTML = `<img src="${d}" alt="">`; el.title = 'Portada del PDF: ' + covOf(p)?.pf.name; };
function covHydrate(root) {   // pone la portada en los huecos de imagen de los papers sin imagen y con PDF
  if (!root) COV_IO?.disconnect();   // la lista entera se ha pintado de nuevo: se vuelven a vigilar solo los huecos de ahora
  const E = [...(root || document).querySelectorAll('.pimg[data-cov]')]; if (!E.length) return; const ids = new Set(E.map(el => el.dataset.cov)), M = new Map(); for (const p of db.papers) if (ids.has(p.id)) M.set(p.id, p);   // de una pasada
  E.forEach(el => { const p = M.get(el.dataset.cov); if (!p) return;
    covGet(p).then(d => { if (!el.isConnected) return; if (d) covPaint(el, p, d); else covWatch(el); }); });
}
async function covFromOpen(id, n, file) {   // al abrir un PDF: si el paper aún no tenía portada, se saca ahora
  const p = db.papers.find(x => x.id === id), c = p && !p.image && covOf(p); if (!c || c.n !== n) return;
  const ck = c.key + '|' + c.pf.name; if (COV.get(ck)) return;
  const d = await covStored(c.key, c.pf.name) || await covMake(c.key, c.pf, file); if (!d) return; COV.set(ck, d); covHydrate();
}
/* ---- v40.54: la portada de un PDF que solo está en Google Drive ----
   Un PDF que este dispositivo no puede leer sin preguntar (subido desde otro dispositivo y aún sin descargar, o enlazado pero sin permiso todavía)
   dejaba la tarjeta con 📄 hasta abrirlo. Si el PDF tiene su copia en la carpeta oculta de Drive (gpapers-pdf-<clave>, «Subir a mi Google Drive
   los PDF enlazados»), la portada se saca de esa copia: se descarga, se pinta la primera página y se guarda solo la miniatura (el PDF no se queda:
   al abrirlo se descarga como siempre). Para no frenar la sincronización:
   · solo después de una vuelta terminada y de lo que esta sube en segundo plano (SY_PDF), y nunca durante otra vuelta ni con la app en segundo plano;
   · de una en una, solo de las tarjetas que se ven o están a punto de verse (IntersectionObserver), y hasta SY_CFG.covMax por PDF;
   · nada con el ahorro de datos del navegador activado.
   Sin bucles: lo que no está en Drive no pide nada a la red (la lista de Drive ya la trae cada vuelta) y cada copia de Drive (su id y su tamaño)
   se intenta una sola vez por sesión, salga o no; solo un fallo de red se vuelve a intentar, tras la siguiente vuelta. */
const COVD = {q: new Map(), tried: new Set(), ready: false, run: false, tm: 0};   // q: <clave>|<nombre> → paper · ready: ya terminó una vuelta en esta sesión
const COV_IO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { COV_IO.unobserve(e.target); covSeen(e.target); } }, {rootMargin: '400px'}) : null;
const covWatch = el => { if (!syOn()) return; COV_IO ? COV_IO.observe(el) : covSeen(el); };   // sin portada aquí: se mira en Drive cuando se vea
function covSeen(el) {
  const p = el.isConnected && db.papers.find(x => x.id === el.dataset.cov), c = p && !p.image && covOf(p); if (!c) return;
  const ck = c.key + '|' + c.pf.name; if (COV.get(ck) || COV.get(ck) === undefined) return;   // ya tiene portada, o aún no se ha mirado aquí
  COVD.q.set(ck, p.id); covKick();
}
function covKick(ms = 600) {   // se procesa la cola cuando la página está libre
  if (!COVD.ready || COVD.run || COVD.tm || !COVD.q.size) return;
  COVD.tm = setTimeout(() => { const go = () => { COVD.tm = 0; covDrive(); }; window.requestIdleCallback ? requestIdleCallback(go, {timeout: 3000}) : go(); }, ms);
}
function covAfterSync() {   // al terminar una vuelta (js/drive.js → syRun): después de lo que se sube en segundo plano, los huecos sin portada que se ven
  COVD.ready = true;
  SY_PDF.then(() => { document.querySelectorAll('.pimg[data-cov]').forEach(el => { if (!el.querySelector('img')) covWatch(el); }); covKick(); }).catch(() => {});
}
async function covDrive() {
  if (COVD.run) return; COVD.run = true;
  try {
    while (COVD.q.size) {
      if (SY.busy || document.hidden || !syOn() || navigator.connection?.saveData) break;   // durante una vuelta o en segundo plano: luego (covAfterSync o al volver)
      const [ck, id] = COVD.q.entries().next().value; COVD.q.delete(ck);
      try { await covDriveOne(ck, id); } catch (e) { console.debug('[portadas]', e); }
      await new Promise(r => setTimeout(r, 200));   // respiro entre una y otra
    }
  } finally { COVD.run = false; }
}
async function covDriveOne(ck, id) {
  const p = db.papers.find(x => x.id === id), c = p && !p.image && covOf(p); if (!c || c.key + '|' + c.pf.name !== ck || COV.get(ck)) return;   // cambió mientras esperaba, o ya la tiene
  const els = [...document.querySelectorAll(`.pimg[data-cov="${id}"]`)].filter(e => !e.querySelector('img')); if (!els.length) return;
  if (!els.some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > -600 && r.top < innerHeight + 600; })) return els.forEach(covWatch);   // ya no se ve: cuando vuelva a verse
  if (!isEpub(c.pf.name) && !vwCan()) return;   // sin PDF.js (file://) no se podría pintar: no se descarga
  const nm = syNames(PJ.cur).pdf, k = [c.key, c.pf.from].find(x => x && SY_FID.has(nm + x)); if (!k) return;   // sin copia en Drive (o aún no se ha visto al listar)
  const f = SY_FID.get(nm + k), sig = `${ck}|${f.id}|${f.size}`; if (COVD.tried.has(sig) || !(+f.size <= SY_CFG.covMax)) return;
  const tok = syTokGet(); if (!tok) return;   // sin acceso vigente: tras la siguiente vuelta
  COVD.tried.add(sig);
  const ac = new AbortController(), lim = setTimeout(() => ac.abort(), 120000); let blob;
  try { blob = await (await syDrive(tok, `/drive/v3/files/${f.id}?alt=media`, {signal: ac.signal})).blob(); }
  catch (e) { if (e.estado === 404) SY_FID.delete(nm + k); else COVD.tried.delete(sig); return; }   // borrado en Drive / fallo de red o acceso caducado: tras la siguiente vuelta
  finally { clearTimeout(lim); }
  const now = db.papers.find(x => x.id === id), c2 = now && !now.image && covOf(now); if (!c2 || c2.key + '|' + c2.pf.name !== ck || COV.get(ck)) return;
  const d = await covMake(c2.key, c2.pf, new File([blob], c2.pf.name, {type: docMime(c2.pf.name)})); if (!d) return;   // no se pudo leer (PDF dañado): se queda con 📄
  COV.set(ck, d); document.querySelectorAll(`.pimg[data-cov="${id}"]`).forEach(el => covPaint(el, now, d));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) covKick(); });
/* Lee la primera página: miniatura, DOI y título probable (metadatos del PDF o la línea de letra más grande). Solo con http(s): PDF.js no se carga desde file://. */
async function ibSniff(it) {   // lo leído al entrar en la bandeja y, si el archivo está a mano, el texto de sus primeras páginas
  const s = {doi: it.doi || '', dois: it.dois || [], title: (it.guess || '').split(' · ')[0], head: ''}; if (isEpub(it.name) || !vwCan()) return s;
  let doc; try { const f = await covQuiet(inKey(it.id), it); if (f) { doc = await pdfDoc(f); const x = await pdfSniffDoc(doc, inKey(it.id)); return {...x, doi: x.dois.includes(it.doi) ? x.doi : it.doi || x.doi, dois: [...new Set([...(it.doi ? [it.doi] : []), ...x.dois])]}; } } catch (e) {} finally { try { doc?.destroy(); } catch (e) {} }
  return s;
}
async function inboxScan(id, file) {   // miniatura, DOI y título probable de lo que entra en la bandeja (EPUB: de sus metadatos y su portada)
  let doc; try {
    let doi, guess, dois;
    if (isEpub(file.name)) { const m = await epMeta(file); if (!m) return; if (m.thumb) await idb('readwrite', st => st.put(m.thumb, 'pdft:' + inKey(id))).catch(() => {}); doi = m.doi; guess = [m.title, m.authors.map(a => a.split(',')[0]).slice(0, 3).join(', ')].filter(Boolean).join(' · ').slice(0, 400); }
    else { doc = await pdfDoc(file);
      const th = await pdfPage1(doc); await idb('readwrite', st => st.put(th, 'pdft:' + inKey(id))).catch(() => {}); ({doi, dois, title: guess} = await pdfSniffDoc(doc, inKey(id))); }
    const it = (db.inbox || []).find(x => x.id === id); if (!it) return;
    if ((doi && it.doi !== doi) || (guess && it.guess !== guess)) { if (doi) it.doi = doi; if (guess) it.guess = guess; if (dois?.length > 1) it.dois = dois; else delete it.dois; delete it.duda; it.up = new Date().toISOString(); markDirty(); }
    inboxDraw();
  } catch (e) { console.debug('[bandeja]', e); } finally { try { doc?.destroy(); } catch (e) {} }
}
async function inboxOpen(id, ev) {
  const it = (db.inbox || []).find(x => x.id === id); if (!it) return;
  try { const file = await pdfFile(inKey(id), it); if (!file) return; vwOpenAny({kind: 'inbox', id}, file, ev, it.page); }
  catch (e) { if (e.name !== 'AbortError') say(`No se pudo abrir el ${docKind(it.name)}: ` + e.message); }
}
function inboxOpenSide(id, ev) { VW.sideNext = true; return inboxOpen(id, ev); }   // con el panel de anotaciones abierto
function inboxShow() {   // «Ver» del aviso: abre la bandeja y la pone a la vista, esté arriba o al final de la lista
  if (db.settings.inboxBtn) IB.shown = true; ibFoldSet(false); setTimeout(() => $('#inbox')?.scrollIntoView({block: 'center', behavior: 'smooth'}), 30);
}
function ibToggle() { IB.shown = !IB.shown; inboxDraw(); if (IB.shown) setTimeout(() => $('#inbox')?.scrollIntoView({block: 'nearest', behavior: 'smooth'}), 30); }
async function inboxDel(id) {
  const it = (db.inbox || []).find(x => x.id === id); if (!it) return;
  if (annN(it) && !await askOk(`«${it.name}» tiene ${annN(it)} ${annN(it) === 1 ? 'anotación' : 'anotaciones'}. ¿Quitarlo de la bandeja?`, {ok: 'Quitar', danger: true})) return;
  db.inbox = db.inbox.filter(x => x !== it); markDirty(); inboxDraw(); toast(`«${shortTxt(it.name)}» quitado de la bandeja.`, [{t: 'Deshacer', fn: undo}], 5000);
}
async function ibMove(it, pid, n) {   // el archivo de la bandeja pasa al hueco de un paper: se copian el enlace y la miniatura; la copia del navegador se queda con la clave de la bandeja
  // (pdfFile la encuentra por «from»). Nada se borra aquí: así «Deshacer» devuelve el PDF a la bandeja con su archivo; lo que sobre lo quita pdfGc
  const from = inKey(it.id), to = pdfKey(pid, n);
  await pdfCopy(from, to);
  return {name: it.name, ...(it.page ? {page: it.page} : {}), ...(it.ann?.length ? {ann: structuredClone(it.ann)} : {}), ...(it.bm?.length ? {bm: [...it.bm]} : {}), ...(it.vis ? {vis: it.vis} : {}), ...(it.vid ? {vid: it.vid} : {}), from};   // from: la copia de Drive sigue con el nombre de la bandeja
}
const pdfFree = p => PDF_N.find(n => !p[pdfF(n)]) || 0;   // el primer hueco libre para un PDF (0: ya tiene tres)
const ibDup = it => { const d = it && normDoi(it.doi); return d ? db.papers.find(p => normDoi(p.doi) === d) || null : null; };   // ese DOI ya es un paper de la biblioteca
const ibGet = id => (db.inbox || []).find(x => x.id === id), ibTit = it => (it.guess || '').split(' · ')[0] || it.name.replace(/\.(pdf|epub)$/i, '').replace(/[_]+/g, ' ');
const ibRef = (it, doi = '', s = {}) => ({title: noShout(s.title || ibTit(it)), authors: s.authors || [], year: s.year || '', venue: s.venue || '', type: isEpub(it.name) || s.libro ? 'libro' : 'articulo', doi, url: doi ? 'https://doi.org/' + doi : '', ...(s.isbns?.length ? {isbn: s.isbns[0]} : {})});   // sin ficha en ningún sitio: lo que se ha leído del PDF
async function inboxCite(id, solo) {   // solo: con su título, sin consultar nada
  if (IB.busy?.has(id) || IB.all) return; (IB.busy ||= new Set()).add(id);   // un doble clic creaba dos citas
  try { await inboxCite1(id, solo); } finally { IB.busy.delete(id); }
}
async function inboxCite1(id, solo) {
  let it = ibGet(id); if (!it) return;
  const pj = PJ.cur, dupAsk = async dup => !dup || await askOk(`Ya tienes este paper: «${shortTxt(dup.alias || dup.title)}». ¿Crear otra cita igualmente? (Con «🔗 Enlazar a ese paper» el PDF pasa al que ya tienes.)`, {ok: 'Crear otra'});
  const d0 = ibDup(it); if (!await dupAsk(d0)) return;
  let r = null, msg = ''; const s = await ibSniff(it);
  if (!solo) {
    if (s.doi) { toast('Buscando los datos del DOI…', [], 2500); const b = await doiBest(s);
      if (b.red && isEpub(it.name)) msg = b.red.message + ' La cita se ha creado con los datos del EPUB.';
      else if (b.red) return toast(`${b.red.message} El PDF sigue en la bandeja.`, [{t: 'Reintentar', fn: () => inboxCite(id)}, {t: 'Crear con su título', fn: () => inboxCite(id, true)}], 0);
      else if (b.ok) r = b.r;
      else if (b.r) { if (await askOk(`El DOI que trae el PDF (${b.r.doi}) es de «${shortTxt(b.r.title, 160)}»${b.r.authors?.length ? ` (${b.r.authors[0]}${b.r.year ? ', ' + b.r.year : ''})` : ''}, pero en el PDF se lee «${shortTxt(s.title || it.name, 160)}». ¿Es el mismo trabajo?`, {ok: 'Sí, usar esos datos', no: 'No, son distintos'})) r = b.r; }
      else msg = `El DOI ${s.doi} no existe en CrossRef ni en DataCite: compruébalo.`; }
    if (!r && s.isbns?.length) { toast('Buscando por el ISBN…', [], 2500); r = await isbnBest(s); if (r) msg = 'Encontrado por su ISBN: revisa que sea ese.'; }
    if (!r && !isEpub(it.name) && s.title) { toast('Buscando por el título…', [], 2500); try { r = await titleBest(s); if (r) msg = 'Encontrado por su título: revisa que sea ese.'; } catch (e) { msg ||= e.message; } }
    if (!r && s.doi && !msg) s.doi = '';   // «no, son distintos»: ese DOI no se pone
    if (!r && !isEpub(it.name)) r = ibRef(it, s.doi, s);
  }
  if (!r && isEpub(it.name)) { const f = await pdfFile(inKey(id), it, false).catch(() => null), m = f && await epMeta(f);   // EPUB: un libro, con sus metadatos
    if (m) r = {title: m.title || it.name.replace(/\.epub$/i, ''), authors: m.authors, year: m.year, type: 'libro', publisher: m.publisher, isbn: m.isbn, doi: it.doi || '', url: it.doi ? 'https://doi.org/' + it.doi : ''}; }
  if (!r) r = ibRef(it, it.doi || '', s); if (!msg && !solo && !isEpub(it.name) && !r.volume && s.authors?.length && r.authors === s.authors) msg = 'Los datos se han leído del PDF: revísalos.'; it = ibGet(id); if (!it || PJ.cur !== pj) return;   // mientras se buscaba, se quitó o cambiaste de proyecto
  const d1 = ibDup(r); if (d1 && d1 !== d0 && !await dupAsk(d1)) return; if (!ibGet(id)) return;
  const p = await ibMake(it, r); render();
  toast(`Cita creada${r.authors?.length ? '' : ': complétala en su ficha'}.${msg ? ' ' + tr(msg) : ''}`, [{t: 'Deshacer', fn: undo}], msg ? 9000 : 6000); openPaper(p.id);
}
async function inboxCiteAll() {   // todas las de la bandeja con DOI; las que ya tienes, las dudosas y las que no se pudieron consultar se quedan
  if (IB.all) return; const pj = PJ.cur, L = (db.inbox || []).filter(x => x.doi), todo = L.filter(x => !ibDup(x)); if (!todo.length) return;
  IB.all = true; const got = [], bad = [], duda = []; let red = null, dup = L.length - todo.length, k = 0;
  try {
    for (const it of todo) { toast(`Buscando en CrossRef: ${++k} de ${todo.length}…`, [{t: 'Parar', fn: () => { IB.all = false; }}], 0); if (!IB.all || PJ.cur !== pj) break;
      const b = await doiBest(await ibSniff(it)); if (!IB.all || PJ.cur !== pj) break; if (b.red) { red = b.red; break; } if (b.ok) got.push([it, b.r]); else if (b.r) duda.push([it, b.r.title]); else bad.push(it); }   // sin conexión no se sigue con el resto
  } finally { IB.all = false; }
  if (PJ.cur !== pj) return; let n = 0, junto = 0; const nw = [];
  for (const [it0, r] of got) { const it = ibGet(it0.id); if (!it) continue; const ya = ibDup(r);
    if (ya && nw.includes(ya.id) && pdfFree(ya)) { const h = pdfFree(ya); ya[pdfF(h)] = await ibMove(it, ya.id, h); db.inbox = db.inbox.filter(x => x !== it); junto++; continue; }   // dos PDF del mismo DOI: una sola cita con los dos
    if (ya) { it.doi = normDoi(r.doi); dup++; continue; } nw.push((await ibMake(it, r, true)).id); n++; }
  for (const [it0, t] of duda) { const it = ibGet(it0.id); if (it) { it.duda = t.slice(0, 300); it.up = new Date().toISOString(); } }
  if (n || duda.length) markDirty(); render(); inboxDraw(); if (nw.length) setTimeout(() => rbNewPapers(nw), 1500);
  const why = [bad.length ? `${bad.length} sin datos en CrossRef (${bad.map(x => shortTxt(x.name)).join(', ')})` : '', duda.length ? `${duda.length} por revisar (su DOI es de otro título)` : '', red ? `${todo.length - got.length - duda.length - bad.length} sin consultar: ${red.message}` : '', dup ? `${dup} ya ${dup === 1 ? 'estaba' : 'estaban'} en la biblioteca` : '', (db.inbox || []).some(x => !x.doi) ? 'los que no tienen DOI' : ''].filter(Boolean);
  toast(`${n} ${n === 1 ? 'cita creada' : 'citas creadas'}.${junto ? ` ${junto === 1 ? '1 PDF va' : junto + ' PDF van'} con otro del mismo DOI.` : ''}${why.length ? ' Siguen en la bandeja: ' + why.join('; ') + '.' : ''}`, [...(red ? [{t: 'Reintentar', fn: inboxCiteAll}] : []), ...(n ? [{t: 'Deshacer', fn: undo}] : [])], why.length ? 0 : 6000);
}
async function ibMake(it, r, batch) {   // crea el paper de un PDF de la bandeja (sin abrir su ficha); batch: el deshacer va al final, una vez
  const now = new Date().toISOString(), pid = uid();
  const p = NEWF({id: pid, created: now, title: r.title || it.name, alias: '', reading: 'por_leer', rating: 0, sectionIds: secsSel(), authors: r.authors || [], year: r.year ? +r.year : '', url: r.url || '', type: r.type || 'articulo',
    venue: r.venue || '', doi: r.doi || '', ...Object.fromEntries(IMP_F.filter(k => r[k] != null).map(k => [k, r[k]])), general: '', tagIds: [], notes: [], cites: {}, related: [], refTo: [], history: [{t: now, s: 'Creado desde la bandeja «PDF por citar»'}]});
  p.pdf = await ibMove(it, pid, 1);
  if (db.settings.impAbs !== false) absNoteAdd(p, r.abs, r.kw);
  db.inbox = db.inbox.filter(x => x !== it); db.papers.push(p); bibRulesApply([p]); if (!batch) { markDirty(); setTimeout(() => rbNewPapers([pid]), 1500); } return p;   // también las reglas de la bibliografía y «tus PDF ya lo citaban»
}
function inboxAssign(id) {
  const it = (db.inbox || []).find(x => x.id === id); if (!it) return;
  let d = $('#ibp'); if (!d) { d = document.createElement('dialog'); d.id = 'ibp'; document.body.append(d); }
  d.innerHTML = `<div class="dh"><h2>Asignar «${esc(shortTxt(it.name))}» a un paper</h2><div class="dbtn"><button data-onclick="$('#ibp').close()">Cerrar ✕</button></div></div>
    <input id="ibpQ" type="search" placeholder="Busca por título, autor o año…" style="width:100%" data-oninput="ibpList('${id}',this.value)"><div id="ibpL" class="ibpl"></div>`;
  d.showModal(); ibpList(id, ''); $('#ibpQ').focus();
}
function ibpList(id, q) {
  const n = norm(q || '').split(/\s+/).filter(Boolean), L = db.papers.filter(pdfFree).map(p => ({p, s: norm([p.title, p.alias, p.year, ...p.authors].join(' '))}))
    .filter(x => !q || n.every(w => x.s.includes(w))).slice(0, 60);
  $('#ibpL').innerHTML = L.length ? L.map(({p}) => `<button data-onclick="ibpGo('${id}','${p.id}')"><b>${esc(shortTxt(p.alias || p.title) || '(sin título)')}</b><small>${esc(p.authors.slice(0, 3).join('; '))}${p.year ? ' (' + esc(p.year) + ')' : ''}${pdfsOf(p).length ? ` · ya tiene PDF: será el PDF ${pdfFree(p)}` : ''}</small></button>`).join('')
    : '<p class="empty">Ningún paper coincide (o todos tienen ya tres PDF).</p>';
}
async function ibpGo(id, pid) {
  const it = (db.inbox || []).find(x => x.id === id), p = db.papers.find(x => x.id === pid); if (!it || !p) return; const n = pdfFree(p); if (!n) return toast('Ese paper ya tiene tres PDF.', [], 4000);
  p[pdfF(n)] = await ibMove(it, pid, n); p.modified = new Date().toISOString(); logChange(p, `PDF${n > 1 ? ' ' + n : ''} desde la bandeja: ${it.name}`);
  db.inbox = db.inbox.filter(x => x !== it); markDirty(); $('#ibp')?.close(); render(); toast(`PDF asignado a «${shortTxt(p.alias || p.title)}».`, [{t: 'Deshacer', fn: undo}], 5000);
}

/* ---- Copia en el Drive normal (carpeta «GPapers») ---- */
function pdfVisAsk() {   // al activar la copia en el Drive normal: el permiso de Google, si aún no se ha dado
  if (!syAvail()) return;
  if (!syOn()) return toast('Para copiar los PDF a tu Drive normal, conecta antes Google Drive (botón 🔄 de la cabecera).', [], 6000);
  if (syP().fileScope) { if (syAuto()) sySoon(800); return; }
  toast('Google te pedirá permiso para crear la carpeta «GPapers» en tu Drive (la app solo verá lo que ella crea).', [{t: 'Dar permiso', fn: syGrantFile}], 0, 'vis');
}
function syGrantFile() {
  if (sySrv()) return syAlive().then(ok => ok ? syGo(true) : syGrantFile());   // con servidor: a la página de permiso de Google y vuelta (syBack); caído: la ventana de antes
  const sc = syScopes(true);
  return syGis().then(() => new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({client_id: SY_CFG.clientId, scope: sc, include_granted_scopes: false,
    callback: r => { if (r && !r.access_token && syItemBad(r.error, sc)) return syGrantFile().then(ok, ko);   // Google no acepta drive.item (modo de pruebas): se pide otra vez sin él
      if (r && r.access_token && String(r.scope || '').includes('drive.file')) { sySet({fileScope: true}); syScopeSeen(r.scope); syTokPut(r.access_token, +r.expires_in); toast('Permiso concedido: los PDF se copiarán a la carpeta «GPapers» de tu Drive.', [], 4000); if (syAuto()) sySoon(500); ok(); }
      else { toast('Sin ese permiso los PDF se quedan solo en la carpeta oculta.', [], 5000); ko(Error('denegado')); } },
    error_callback: e => ko(Error(e && e.type || 'cerrada'))}).requestAccessToken({prompt: 'consent'}))).catch(() => {});
}
async function syVisFolder(tok) {
  let id = null; try { id = localStorage.getItem('gp-vis-folder'); } catch (e) {}
  if (id) { try { const j = await (await syDrive(tok, `/drive/v3/files/${id}?fields=id,trashed`)).json(); if (j.id && !j.trashed) return id; } catch (e) { if (e.estado === 401) throw e; } }
  const q = "name='GPapers' and mimeType='application/vnd.google-apps.folder' and trashed=false";
  const j = await (await syDrive(tok, '/drive/v3/files?pageSize=10&fields=files(id,name)&q=' + encodeURIComponent(q))).json();
  id = j.files?.[0]?.id || (await (await syDrive(tok, '/drive/v3/files?fields=id', {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: JSON.stringify({name: 'GPapers', mimeType: 'application/vnd.google-apps.folder'})})).json()).id;
  try { localStorage.setItem('gp-vis-folder', id); } catch (e) {} return id;
}
/* v40.74: la carpeta «GPapers» por dentro: una subcarpeta por proyecto (sus PDF, su .bib y sus capturas) y «Proyectos compartidos»
   (los archivos de los proyectos que compartes). Lo que estaba suelto en «GPapers» se mueve a su sitio la primera vez que se toca;
   lo que hayas movido tú a otra carpeta no se toca. */
const VIS_SHARED = 'Proyectos compartidos', VIS_SUB = new Map();   // subcarpeta → su id (en esta sesión)
const visSafe = (n, max = 120) => String(n || '').replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const visPjName = pj => visSafe(PJ.list.find(p => p.id === pj)?.name) || (pj === 'main' ? 'Mi biblioteca' : 'Proyecto');
async function syVisSub(tok, name) {   // la subcarpeta «name» de «GPapers» (la busca o la crea)
  const root = await syVisFolder(tok), k = root + '/' + name; if (VIS_SUB.has(k)) return VIS_SUB.get(k);
  const q = `name='${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and '${root}' in parents and trashed=false`;
  const j = await (await syDrive(tok, '/drive/v3/files?pageSize=10&fields=files(id)&q=' + encodeURIComponent(q))).json();
  const id = j.files?.[0]?.id || (await (await syDrive(tok, '/drive/v3/files?fields=id', {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: JSON.stringify({name, mimeType: 'application/vnd.google-apps.folder', parents: [root]})})).json()).id;
  VIS_SUB.set(k, id); return id;
}
/* La subcarpeta de un proyecto se recuerda («gp-vis-pj-<proyecto>»: su id y el nombre que le puso la aplicación): si el proyecto cambia de nombre, se le cambia
   también a ella, en vez de crear otra y dejar lo de antes en la vieja. Si el nombre se lo cambiaste tú en Drive, se queda como la dejaste. */
const visPjK = pj => 'gp-vis-pj-' + pj, visPjGet = pj => { try { return JSON.parse(localStorage.getItem(visPjK(pj))) || null; } catch (e) { return null; } };
async function syVisPj(tok, pj) {
  const name = visPjName(pj), r = visPjGet(pj), put = id => { VIS_SUB.set('pj:' + pj, name); try { localStorage.setItem(visPjK(pj), JSON.stringify({id, name})); } catch (e) {} return id; };
  const forget = () => { for (const [k, v] of VIS_SUB) if (v === r.id) VIS_SUB.delete(k); };   // su nombre de antes ya no lleva a ella
  if (r?.id && VIS_SUB.get('pj:' + pj) === name) return r.id;   // ya comprobada en esta sesión
  if (r?.id && r.name !== VIS_SHARED && !PJ.list.some(p => p.id !== pj && visPjGet(p.id)?.id === r.id)) {
    let j = null; try { j = await (await syDrive(tok, `/drive/v3/files/${encodeURIComponent(r.id)}?fields=id,name,trashed`)).json(); } catch (e) { if (e.estado !== 404) throw e; }   // 404: la borraste
    if (j?.id && !j.trashed) {
      if (j.name === r.name && r.name !== name) await syDrive(tok, `/drive/v3/files/${encodeURIComponent(r.id)}?fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: JSON.stringify({name})});
      forget(); return put(r.id);
    }
    forget();
  }
  return put(await syVisSub(tok, name));
}
async function syVisPlace(tok, id, to) {   // si el archivo está suelto en «GPapers», a su subcarpeta (una vez por archivo y dispositivo); to: el id o una función que lo da
  if (!id || !to) return; const k = 'visPlaced:' + id;
  if (await idb('readonly', st => st.get(k)).catch(() => null)) return;
  try { if (typeof to === 'function') to = await to();
    const root = await syVisFolder(tok), {parents = []} = await (await syDrive(tok, `/drive/v3/files/${encodeURIComponent(id)}?fields=parents&supportsAllDrives=true`)).json();
    if (parents.includes(root) && !parents.includes(to)) await syDrive(tok, `/drive/v3/files/${encodeURIComponent(id)}?addParents=${encodeURIComponent(to)}&removeParents=${encodeURIComponent(root)}&supportsAllDrives=true&fields=id`, {method: 'PATCH', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: '{}'});
    await idb('readwrite', st => st.put(to, k)).catch(() => {});
  } catch (e) { if (e.estado === 401) throw e; }   // si no se puede, se queda donde está
}
async function syVisUp(tok, id, folder, name, bytes) {
  const mt = docMime(name), r = await syDrive(tok, `/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=resumable&fields=id`, {method: id ? 'PATCH' : 'POST',
    headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mt}, body: JSON.stringify(id ? {name} : {name, parents: [folder], mimeType: mt})});
  const loc = r.headers.get('Location'); if (!loc) throw Error('reanudable');
  const u = await fetch(loc, {method: 'PUT', headers: {'Content-Type': mt}, body: bytes, cache: 'no-store'});
  if (!u.ok) throw await syHttpErr(u);
  return u.json();
}
const visName = s => { if (s.it) return s.it.name; const p = s.p, a = (p.authors[0] || '').split(',')[0].trim();
  return visSafe(`${[a, p.year].filter(Boolean).join(' ')}${a || p.year ? ' - ' : ''}${p.alias || p.title}`, 140) + (s.n > 1 ? ` (${s.n})` : '') + (isEpub(s.pf.name) ? '.epub' : '.pdf'); };
let VIS_RUN = null; const VIS_IDS = new Map();   // una sola subida a la vez; el id de lo ya creado en esta sesión (para no duplicar si la ficha aún no lo tiene)
function syPdfsVis(tok, m, pj = PJ.cur) { const run = (VIS_RUN || Promise.resolve()).then(() => syPdfsVis1(tok, m, pj)); VIS_RUN = run.catch(() => {}); return run; }
async function syPdfsVis1(tok, m, pj) {   // cada PDF con «también en mi Drive normal», ya anotado, si cambió desde la última vez (y no está abierto en el visor)
  if (!syP().fileScope) return; const vf = visPjGet(pj); if (vf && vf.name !== visPjName(pj)) try { await syVisPj(tok, pj); } catch (e) { if (e.estado === 401) throw e; }   // el proyecto cambió de nombre
  if (!vwCan()) return; const L = pdfSlots(m, false).filter(s => pdfVisOf(s.pf)); if (!L.length) return;
  const openKey = VW.open && VW.src ? (VW.src.kind === 'inbox' ? inKey(VW.src.id) : pdfKey(VW.src.id, VW.src.n)) : '';
  let folder = null;
  for (const s of L) {
    if (PJ.cur !== pj) return; if (s.key === openKey) continue;
    try {
      const file = await pdfLocal(s.key) || (s.pf.from && await pdfLocal(s.pf.from)) || await pdfFromDrive(s.key, s.pf.name, true); if (!file || file.size > SY_CFG.pdfMax) continue;
      const name = visName(s), sig = syHash(JSON.stringify(s.pf.ann || []) + '|' + file.size + '|' + name), k = `pdfVis:${pj}:${s.key}`, rec = await idb('readonly', st => st.get(k)).catch(() => null);
      const vid = s.pf.vid || VIS_IDS.get(pj + ':' + s.key); if (rec === sig && vid) { await syVisPlace(tok, vid, async () => folder ||= await syVisPj(tok, pj)); continue; }
      let bytes; try { if (isEpub(s.pf.name)) throw 0; bytes = await vwPdfOut(file, s.pf.ann || []); } catch (e) { bytes = new Uint8Array(await file.arrayBuffer()); }   // cifrado (o EPUB): se sube tal cual
      folder ||= await syVisPj(tok, pj);
      let r; try { r = await syVisUp(tok, vid, folder, name, bytes); } catch (e) { if (vid && e.estado === 404) r = await syVisUp(tok, null, folder, name, bytes); else throw e; }   // la borraste de Drive: se crea otra
      if (r.id) VIS_IDS.set(pj + ':' + s.key, r.id); await idb('readwrite', st => st.put(sig, k)).catch(() => {}); if (vid && r.id) await syVisPlace(tok, r.id, folder);
      if (r.id && r.id !== s.pf.vid) { const live = PJ.cur === pj && pdfSlots(db, false).find(x => x.key === s.key); if (live && live.pf.vid !== r.id) { live.pf.vid = r.id; if (live.it) live.it.up = new Date().toISOString(); else live.p.modified = new Date().toISOString(); markDirty(); } }
    } catch (e) { if (e.estado === 401) throw e; if (e.estado === 403 && !SY.visWarned) { SY.visWarned = true; toast('No se pudo copiar un PDF a tu Drive normal: falta el permiso o el Drive está lleno.', [{t: 'Dar permiso', fn: syGrantFile}], 8000); } console.debug('[visible]', e); }
  }
}
/* ---- v40.14: «<proyecto>.bib» siempre al día en la carpeta «GPapers» del Drive normal (Configuración → Citas) ----
   Para Overleaf, Typst o TeXstudio con Google Drive para ordenador: en cada vuelta de la sincronización, si cambió algo, se rehace el BibTeX
   de todo el proyecto y se sube (un archivo por proyecto). Antes se fijan las claves de cita que falten, para que \cite{clave} no cambie nunca. */
function setBibDrive(on) {
  setCfg('bibDrive', on); if (!on || !syAvail()) return;
  if (!syOn()) return toast('Para guardar el .bib en tu Drive, conecta antes Google Drive (botón 🔄 de la cabecera).', [], 6000);
  if (syP().fileScope) { if (syAuto()) sySoon(800); return; }
  toast('Google te pedirá permiso para crear la carpeta «GPapers» en tu Drive (la app solo verá lo que ella crea).', [{t: 'Dar permiso', fn: syGrantFile}], 0, 'vis');
}
const bibVisName = () => visSafe(pjCur()?.name || 'Mi biblioteca') + '.bib';
function bibVisText() {   // fija las claves que falten (una vez por paper) y devuelve el BibTeX del proyecto
  let n = 0; const used = keysUsed(); for (const p of db.papers) if (!p.key) { const k = keyNew(p, used); p.key = k; used.add(k.toLowerCase()); n++; }
  if (n) markDirty(); return bibtex(db.papers);
}
async function syBibUp(tok, id, folder, name, text) {
  const mt = 'text/plain', r = await syDrive(tok, `/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=resumable&fields=id`, {method: id ? 'PATCH' : 'POST',
    headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mt}, body: JSON.stringify(id ? {name} : {name, parents: [folder], mimeType: mt})});
  const loc = r.headers.get('Location'); if (!loc) throw Error('reanudable');
  const u = await fetch(loc, {method: 'PUT', headers: {'Content-Type': mt + '; charset=UTF-8'}, body: text, cache: 'no-store'});
  if (!u.ok) throw await syHttpErr(u);
  return u.json();
}
async function syBibVis(tok, pj = PJ.cur) {
  if (!db.settings.bibDrive || !syP().fileScope || PJ.cur !== pj) return;
  try {
    const text = bibVisText(), name = bibVisName(), sig = syHash(text + '|' + name), k = 'bibVis:' + pj, lk = 'gp-bib-' + pj;
    let id = null; try { id = localStorage.getItem(lk); } catch (e) {}
    const rec = await idb('readonly', st => st.get(k)).catch(() => null); if (rec === sig && id) return syVisPlace(tok, id, () => syVisPj(tok, pj));
    const folder = await syVisPj(tok, pj);
    let r; try { r = await syBibUp(tok, id, folder, name, text); } catch (e) { if (id && e.estado === 404) r = await syBibUp(tok, null, folder, name, text); else throw e; }   // lo borraste de Drive: se crea otro
    if (r.id) try { localStorage.setItem(lk, r.id); } catch (e) {}
    if (id && r.id) await syVisPlace(tok, r.id, folder);
    await idb('readwrite', st => st.put(sig, k)).catch(() => {});
  } catch (e) { if (e.estado === 401) throw e; console.debug('[bib]', e); }
}
/* ---- v40.17: lo que cuenta el complemento de Word (word/panel.js): qué papers cita cada documento, cuántas veces y dónde ----
   El complemento deja un archivo por documento en la carpeta oculta de Drive (gpapers-word-<id>.json; en los demás proyectos, gpapers-p-<proyecto>-word-<id>.json).
   Se leen en cada vuelta de la sincronización (solo los que cambiaron) y se guardan en el navegador, no en el JSON del proyecto.
   Un paper citado en Word pasa a «❝ citado» si aún no lo estaba. */
const WC = {pj: null, docs: []};   // docs: [{id, name, at, cites: {pid: {n, at: [...], locs: [...]}}}]
const wcPre = pj => pj === 'main' ? 'gpapers-word-' : `gpapers-p-${pj}-word-`;
function wcOf(id) { if (WC.pj !== PJ.cur) wcCache(); return WC.docs.filter(d => d.cites[id]).map(d => ({doc: d.name, did: d.id, slots: d.slots, when: d.at, ...d.cites[id]})); }
const WMV = new Map();   // movimientos mandados a un documento y aún no aplicados (doc|paper → lista)
async function wordMove(did, pid, slot) {   // mover un paper solo en un documento (lo aplica el documento al abrirse)
  const tok = syTokGet(); if (!tok) return say('Para mover un paper en un documento hace falta la sincronización con Google Drive conectada.');
  const name = (PJ.cur === 'main' ? 'gpapers-word-m-' : `gpapers-p-${PJ.cur}-word-m-`) + did + '-' + uid() + '.json';
  try { await syUpload(tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordmove', v: 1, pid, slot, at: new Date().toISOString()}), 'application/json'); }
  catch (e) { return say('No se pudo mandar el cambio: ' + (e.message || e)); }
  WMV.set(did + '|' + pid, slot); if ($('#dlg').open && D) drawD(); toast('Se aplicará la próxima vez que se abra ese documento.', [], 4000);
}
function wcCache() { WC.pj = PJ.cur; WC.docs = []; idb('readonly', st => st.get('wc:' + PJ.cur)).then(v => { if (v && WC.pj === PJ.cur && !WC.docs.length && v.length) { WC.docs = v; render(); } }).catch(() => {}); }
async function wordCitesLoad(tok, pj = PJ.cur, ls) {   // ls: el listado ya hecho (syPdfJob)
  if (PJ.cur !== pj) return;
  const pre = wcPre(pj), files = (ls || await syLs(tok, `name contains '-word-'`)).filter(f => f.name.startsWith(pre) && (pj !== 'main' || !/^gpapers-p-/.test(f.name)));
  const old = await idb('readonly', st => st.get('wc:' + pj)).catch(() => null) || [], docs = [], notes = [], secs = [], eds = [];
  for (const f of files) {
    const prev = old.find(d => d.fid === f.id && d.ver === syVer(f));
    if (prev) { docs.push(prev); continue; }
    if (/-word-n-/.test(f.name)) { notes.push(f); continue; }
    if (/-word-s-/.test(f.name)) { secs.push(f); continue; }
    if (/-word-e-/.test(f.name)) { eds.push(f); continue; }   // v0.53: datos de un paper corregidos desde Word
    if (/-word-m-/.test(f.name)) continue;   // los que manda GPaper a un documento (los lee Word)   // órdenes de Word para las secciones de bibliografía (crear una, cambiar la de un paper)   // notas mandadas desde Word (un archivo por nota)
    try { const j = await syGet(tok, f.id); if (syOk(j) && j.kind === 'word' && j.cites && typeof j.cites === 'object') docs.push({fid: f.id, ver: syVer(f), id: String(j.doc?.id || f.id), name: String(j.doc?.name || 'Documento de Word').slice(0, 120), at: String(j.at || ''), cites: j.cites, ...Array.isArray(j.slots) ? {slots: j.slots.filter(s => s && typeof s.k === 'string').slice(0, 40).map(s => ({k: s.k, n: String(s.n || '').slice(0, 120)}))} : {}}); } catch (e) { if (e.estado === 401) throw e; }
  }
  if (PJ.cur !== pj) return;
  WC.pj = pj; WC.docs = docs; await idb('readwrite', st => st.put(docs, 'wc:' + pj)).catch(() => {});
  const d = dayISO(); let n = 0;
  for (const p of db.papers) if (!p.cited && docs.some(x => x.cites[p.id])) { p.cited = d; logChange(p, 'Citado en Word'); n++; }
  for (const f of notes) {   // cada nota de Word pasa a las notas de su paper y su archivo se borra (así no entra dos veces, tampoco en otro dispositivo)
    try { const j = await syGet(tok, f.id), p = syOk(j) && j.kind === 'wordnote' && db.papers.find(x => x.id === j.pid);
      if (p && typeof j.text === 'string' && j.text.trim() && !p.notes.some(x => x.id === j.id)) {
        const note = {id: typeof j.id === 'string' && j.id ? j.id.slice(0, 40) : uid(), sectionId: db.sections.some(s => s.id === j.sec) ? j.sec : p.sectionIds?.[0] || '', content: j.text.slice(0, 20000) + (j.doc ? `\n\n— Desde Word: ${String(j.doc).slice(0, 120)}` : '')};
        p.notes.push(note); if (D && D.id === p.id && D !== p && Array.isArray(D.notes)) D.notes.push({...note}); p.modified = new Date().toISOString(); logChange(p, 'Nota desde Word'); n++; }
      await syDel(tok, f.id); } catch (e) { if (e.estado === 401) throw e; } }
  const SJ = []; for (const f of secs) try { const j = await syGet(tok, f.id); SJ.push([f, syOk(j) && j.kind === 'wordsec' ? j : null]); } catch (e) { if (e.estado === 401) throw e; }
  for (const [f, j] of SJ.sort((a, b) => String(a[1]?.at || '').localeCompare(String(b[1]?.at || '')))) {   // en el orden en que se mandaron; cada archivo se aplica una vez y se borra
    try { if (j && wordSecApply(j)) n++; await syDel(tok, f.id); } catch (e) { if (e.estado === 401) throw e; } }
  const EJ = []; for (const f of eds) try { const j = await syGet(tok, f.id); EJ.push([f, syOk(j) && j.kind === 'wordedit' ? j : null]); } catch (e) { if (e.estado === 401) throw e; }
  for (const [f, j] of EJ.sort((a, b) => String(a[1]?.at || '').localeCompare(String(b[1]?.at || '')))) { try { if (j && wordEdApply(j)) n++; await syDel(tok, f.id); } catch (e) { if (e.estado === 401) throw e; } }
  if (n) markDirty();
  if (n || docs.length !== old.length || docs.some((x, i) => x.ver !== old[i]?.ver)) { render(); if ($('#dlg')?.open && D && wcOf(D.id).length) drawD(); }
}
const WED = {title: 1, authors: 2, editors: 2, year: 1, pubDate: 1, venue: 1, volume: 1, issue: 1, pages: 1, publisher: 1, place: 1, doi: 1, url: 1};
function wordEdApply(j) {   // {pid, set, was}: solo cambia los datos que siguen como estaban cuando se corrigieron en Word; se comprueban como en el editor (paperFix)
  const i = db.papers.findIndex(x => x.id === j.pid); if (i < 0 || !j.set || typeof j.set !== 'object') return false;
  const old = db.papers[i], p = structuredClone(old), tx = v => Array.isArray(v) ? v.join('\n') : String(v ?? ''), ks = Object.keys(j.set).filter(k => Object.hasOwn(WED, k) && typeof j.set[k] === 'string' && tx(old[k]) === String(j.was?.[k] ?? '')); if (!ks.length) return false;
  for (const k of ks) p[k] = WED[k] === 2 ? lines(j.set[k].slice(0, 20000)) : j.set[k].trim().slice(0, 4000);
  if (paperFix(p)) return false;
  p.modified = new Date().toISOString(); logChange(p, `Datos corregidos desde ${String(j.doc || 'Word').slice(0, 60)}`, ...diffPaper(old, p)); db.papers[i] = p; dSync(p.id, [...ks, ...ks.includes('authors') ? ['auKind'] : []]); return true;
}
function wordSecApply(j) {   // {op: 'new', id, name} crea la sección de bibliografía (y enciende la función); {op: 'set', pid, sec} cambia la de un paper ('' = ninguna)
  const L = bibL(), name = typeof j.name === 'string' ? j.name.trim().slice(0, 120) : '', id = typeof j.id === 'string' ? idFix(j.id) : '';
  if (j.op === 'new') { if (!id || !name || L.some(s => s.id === id)) return false; L.push({id, name}); db.settings.bibSecs = true; return true; }
  if (j.op === 'set') { const sec = typeof j.sec === 'string' ? j.sec : ''; if (sec && !L.some(s => s.id === sec)) return false;
    const p = db.papers.find(x => x.id === j.pid); if (!p || (p.bibIds?.[0] || '') === sec) return false;
    const a = bibOf(p)?.name || 'ninguna'; if (sec) p.bibIds = [sec]; else delete p.bibIds; p.modified = new Date().toISOString(); logChange(p, `Bibliografía (desde ${String(j.doc || 'Word').slice(0, 60)}): ${a} → ${bibOf(p)?.name || 'ninguna'}`);
    if (D && D.id === p.id && D !== p) { if (sec) D.bibIds = [sec]; else delete D.bibIds; } return true; }
  return false;
}
/* ---- v40.30: lo que guarda la extensión del navegador (navegador/LEEME.md) ----
   La extensión deja en la carpeta oculta de Drive un archivo por paper (gpapers-web-<id>.json; en los demás proyectos, gpapers-p-<proyecto>-web-<id>.json)
   con la referencia en CSL-JSON (o en BibTeX o RIS), la sección, la etiqueta, el estado de lectura y una nota; el PDF va aparte (gpapers-pdf-w-<id>).
   En cada sincronización del proyecto, cada archivo pasa a la biblioteca y se borra. El PDF se queda en Drive y se abre desde ahí (pdf.from = 'w-<id>',
   como los de la bandeja). Si el paper ya estaba (mismo DOI o título), se le pone el PDF si no tenía y la nota; un PDF sin datos va a «PDF por citar». */
const webPre = pj => pj === 'main' ? 'gpapers-web-' : `gpapers-p-${pj}-web-`;
function webRef(j) {   // la referencia del archivo → referencia de la app (como al importar)
  let r = null;
  try { if (j.csl && typeof j.csl === 'object') { r = parseCsl(JSON.stringify([j.csl]))[0]; if (r) { if (!r.venue) r.venue = cleanText(j.csl.publisher || ''); if (r.publisher === r.venue) r.publisher = ''; if (!r.url && r.doi) r.url = 'https://doi.org/' + r.doi; } }
    else if (typeof j.bib === 'string') r = parseBib(j.bib.slice(0, 100000))[0] || null;
    else if (typeof j.ris === 'string') r = parseRis(j.ris.slice(0, 100000))[0] || null; } catch (e) { r = null; }
  return r && r.title ? r : null;
}
/* ---- v40.32: las páginas web guardadas con la extensión: ocultas de la lista salvo con «🌐 Webs» (botón opcional en la cabecera) ---- */
function webBtnDraw() {
  const b = $('#webBtn'); if (!b) return; const s = db.settings, n = db.papers.filter(webHid).length;
  b.hidden = !s.webBtn; b.querySelector('b').textContent = n || ''; b.setAttribute('aria-pressed', String(!!s.showWebs)); b.classList.toggle('on', !!s.showWebs);
  b.title = (s.showWebs ? 'Ocultar' : 'Mostrar') + ` en la lista las páginas web guardadas con la extensión (${n})`;
}
function webToggle() { setCfg('showWebs', !db.settings.showWebs); render(); toast(db.settings.showWebs ? 'Se ven las páginas web guardadas con la extensión.' : 'Ocultas las páginas web guardadas con la extensión (siguen en tu biblioteca).', [], 3000); }
async function extAjLoad(tok, pj = PJ.cur, ls) {   // lo que cambias en la extensión (⚙ → En GPaper): el botón 🌐 y mostrar las webs, en cada proyecto la primera vez que lo ve
  try {
    const [f] = (ls || await syLs(tok, "name = 'gpapers-ext-ajustes.json'")).filter(x => x.name === 'gpapers-ext-ajustes.json'); if (!f || PJ.cur !== pj) return;
    const j = await syGet(tok, f.id), k = 'gp-extaj-' + pj; let ya = ''; try { ya = localStorage.getItem(k) || ''; } catch (e) {}
    if (!syOk(j) || j.kind !== 'extaj' || typeof j.at !== 'string' || j.at <= ya) return;
    let ch = false; for (const c of ['webBtn', 'showWebs']) if (typeof j[c] === 'boolean' && db.settings[c] !== j[c]) { db.settings[c] = j[c]; ch = true; }
    try { localStorage.setItem(k, j.at); } catch (e) {} if (ch) { markDirty(); render(); }
  } catch (e) { if (e.estado === 401) throw e; }
}
/* ---- v40.32: el registro de consultas de la extensión (gpapers-consultas.txt en la carpeta oculta: lo que guardas, apuntas y buscas, con fecha y hora).
   Se baja desde Instalar → «GPaper para el navegador» y, con la copia en el Drive normal activada, se copia a la carpeta «GPapers» al sincronizar ---- */
const REG_TXT = 'gpapers-consultas.txt', REG_VIS = 'Registro de consultas web.txt';
async function regVis(tok) {
  if (!syP().fileScope) return;
  try {
    const [f] = await syLs(tok, `name = '${REG_TXT}'`); if (!f) return;
    let mt = null, id = null; try { mt = localStorage.getItem('gp-reg-mt'); id = localStorage.getItem('gp-reg-vid'); } catch (e) {}
    if (mt === syVer(f) && id) return;
    const text = await (await syDrive(tok, `/drive/v3/files/${f.id}?alt=media`)).text(), folder = await syVisFolder(tok);
    let r; try { r = await syBibUp(tok, id, folder, REG_VIS, text); } catch (e) { if (id && e.estado === 404) r = await syBibUp(tok, null, folder, REG_VIS, text); else throw e; }   // lo borraste de Drive: se crea otro
    try { if (r.id) localStorage.setItem('gp-reg-vid', r.id); localStorage.setItem('gp-reg-mt', syVer(f)); } catch (e) {}
  } catch (e) { if (e.estado === 401) throw e; console.debug('[registro]', e); }
}
/* ---- v40.41: capturas de páginas web que hace la extensión: gpapers-shot-<id>.pdf y .png en la carpeta oculta. Son archivos aparte (no ocupan los dos PDF del paper)
   y se pueden enlazar a cualquier paper (desde la extensión). 🖼 abre un menú con cada captura: imagen, PDF, la web y quitarla. Con la copia en el Drive normal, se copian a «GPapers» ---- */
const shotPre = pj => pj === 'main' ? 'gpapers-shot-' : `gpapers-p-${pj}-shot-`;
const shotF = s => s?.f?.length ? s.f : ['png', 'pdf'];   // v40.93: qué tiene cada captura (las de antes, imagen y PDF; ahora también el HTML de la página, o solo el HTML)
const SHOT_MT = {png: 'image/png', pdf: 'application/pdf', html: 'text/html'};
const shotRepB = p => { const n = shotRep(p).length; return n ? `<button class="sm" data-onclick="ctxClose();shotRepDel('${p.id}')" title="Deja solo la última captura de cada web y día">✕ ${n === 1 ? 'Quitar la captura repetida' : `Quitar las ${n} capturas repetidas`}</button>` : ''; };
function shotMenu(e, id) {
  const p = db.papers.find(x => x.id === id); if (!p?.shots?.length) return;
  ctxShow(e, `<div class="ctxh">🖼 Capturas de páginas web</div>` + p.shots.map((s, i) => `<div class="ctxh" style="font-weight:normal">${esc(s.name)}</div>`
    + (shotF(s).includes('png') ? `<button data-onclick="ctxClose();shotOpen('${id}',${i},'png')">🖼 Ver la imagen</button>` : '')
    + (shotF(s).includes('pdf') ? `<button data-onclick="ctxClose();shotOpen('${id}',${i},'pdf')">📄 Ver el PDF</button>` : '')
    + (shotF(s).includes('html') ? `<button data-onclick="ctxClose();shotOpen('${id}',${i},'html')" title="La página tal como la guardaste, con sus estilos e imágenes y sin scripts">🌐 Abrir el HTML guardado</button><button data-onclick="ctxClose();shotOpen('${id}',${i},'html',1)">⬇ Descargar el HTML</button>` : '')
    + (s.url ? `<button data-onclick="ctxClose();shotWeb('${id}',${i})">↗ Abrir la web</button>` : '')
    + `<button data-onclick="ctxClose();shotDel('${id}',${i})">✕ Quitar del paper</button>`).join('') + shotRepB(p));
}
async function shotOpen(id, i = 0, ext = 'png', bajar = 0) {   // la imagen, dentro de GPaper (ajustada al ancho o a tamaño real); el PDF y el HTML, en otra pestaña (o se descargan)
  const s = db.papers.find(x => x.id === id)?.shots?.[i]; if (!s) return;
  const w = ext !== 'png' && !bajar ? window.open('', '_blank') : null; if (w) w.document.title = 'Captura…';
  const blob = async b => ext === 'html' ? new Blob([shotHtmlSafe(await b.text())], {type: 'text/html;charset=utf-8'}) : new Blob([b], {type: SHOT_MT[ext]});
  const dar = u => { if (ext === 'png') return shotView(s, u); if (w) w.location.href = u; else dlUrl(u, `${s.name}.${ext}`); setTimeout(() => URL.revokeObjectURL(u), 120000); };
  const loc = await shotLocal(s.key, ext);   // guardada sin Drive, en este navegador
  if (loc) return dar(URL.createObjectURL(await blob(loc)));
  if (!syAvail() || !syOn()) { w?.close(); return toast('Para ver la captura, conecta antes Google Drive (botón 🔄 de la cabecera).', [], 6000); }
  try {
    if (ext === 'png') shotView(s, null);
    const tok = await syToken(true), [f] = await syLs(tok, `name = '${shotPre(s.pj)}${s.key}.${ext}'`);
    if (!f) { w?.close(); $('#shotDlg')?.close(); return toast('No se encontró la captura en Google Drive.', [], 6000); }
    dar(URL.createObjectURL(await blob(await (await syDrive(tok, `/drive/v3/files/${f.id}?alt=media`)).blob())));
  } catch (e) { w?.close(); $('#shotDlg')?.close(); toast('No se pudo abrir la captura de Google Drive.', [], 6000); }
}
/* el HTML guardado se abre en una pestaña de GPaper (blob:), así que se limpia otra vez aquí aunque la extensión ya lo deja sin scripts:
   fuera scripts, marcos, objetos, formularios que envían, atributos on* y enlaces javascript:, y una política que no deja ejecutar nada */
function shotHtmlSafe(t) {
  const d = new DOMParser().parseFromString(String(t || ''), 'text/html');
  d.querySelectorAll('script,noscript,iframe,frame,frameset,object,embed,applet,portal,base,meta[http-equiv]').forEach(e => e.remove());
  for (const e of d.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name) || a.name === 'srcdoc' || /^\s*(javascript|vbscript|data:text\/html)/i.test(a.value) && /^(href|src|action|formaction|xlink:href|data|poster)$/i.test(a.name)) e.removeAttribute(a.name);
  d.querySelectorAll('form').forEach(f => f.setAttribute('action', '#'));
  const m = d.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = "script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"; d.head.prepend(m);
  const c = d.createElement('meta'); c.setAttribute('charset', 'utf-8'); d.head.prepend(c);
  return '<!DOCTYPE html>\n' + d.documentElement.outerHTML;
}
function shotView(s, u) {   // visor de la captura dentro de GPaper
  let d = $('#shotDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'shotDlg'; d.className = 'shotdlg'; document.body.appendChild(d); d.addEventListener('close', () => { const im = d.querySelector('img'); if (im?.src.startsWith('blob:')) URL.revokeObjectURL(im.src); d.innerHTML = ''; }); }
  d.innerHTML = `<div class="shb"><b title="${esc(s.name)}">🖼 ${esc(s.name)}</b><button data-onclick="shotZoom()" title="Ajustar al ancho o ver a tamaño real">🔍 Tamaño real</button>${u ? `<a class="btn" href="${u}" download="${esc(s.name)}.png">⬇ Descargar</a>` : ''}<button data-onclick="$('#shotDlg').close()" aria-label="Cerrar">✕</button></div><div class="shs">${u ? `<img src="${u}" alt="Captura de la página">` : '<p class="empty">Bajando la captura de Google Drive…</p>'}</div>`;
  if (!d.open) d.showModal();
}
function shotZoom() { const d = $('#shotDlg'), on = d.classList.toggle('real'); d.querySelector('.shb button').textContent = on ? '🔍 Ajustar al ancho' : '🔍 Tamaño real'; }
function shotWeb(id, i) { const u = db.papers.find(x => x.id === id)?.shots?.[i]?.url; if (u) window.open(u, '_blank', 'noopener'); }
const shotRep = p => { const V = new Set(); return [...(p.shots || [])].reverse().filter(s => { const k = (s.url || '') + '|' + s.name; return V.has(k) || !V.add(k); }); };   // las repetidas: misma web y mismo nombre (que lleva el día); vale la última
function shotRepDel(id) {
  const p = db.papers.find(x => x.id === id), R = new Set(p ? shotRep(p) : []); if (!R.size) return;
  p.shots = p.shots.filter(s => !R.has(s)); logChange(p, 'Capturas repetidas quitadas'); pDone(p, ['shots']); render();
  toast(R.size === 1 ? '1 captura repetida quitada (sigue en tu Drive).' : `${R.size} capturas repetidas quitadas (siguen en tu Drive).`, [{t: 'Deshacer', fn: undo}], 6000);
}
function shotDel(id, k) {   // k: su posición o su clave
  const p = db.papers.find(x => x.id === id), i = typeof k === 'number' ? k : (p?.shots || []).findIndex(x => x.key === k), s = p?.shots?.[i]; if (!s) return;
  p.shots.splice(i, 1); if (!p.shots.length) delete p.shots; logChange(p, 'Captura quitada'); pDone(p, ['shots']); render();
  toast(`Captura quitada de «${shortTxt(p.title)}» (sigue en tu Drive).`, [{t: 'Deshacer', fn: undo}], 6000);
}
async function shotVis(tok, pj = PJ.cur) {
  if (!syP().fileScope || PJ.cur !== pj) return;
  for (const s of db.papers.flatMap(x => x.shots || []).filter(s => s.pj === pj)) {
    const k = 'gp-shotvis-' + s.key; try { if (localStorage.getItem(k)) continue; } catch (e) { continue; }
    try {
      let n = 0;
      for (const ext of shotF(s)) { const mt = SHOT_MT[ext];
        const [f] = await syLs(tok, `name = '${shotPre(pj)}${s.key}.${ext}'`); if (!f) continue;
        const bytes = await (await syDrive(tok, `/drive/v3/files/${f.id}?alt=media`)).blob(), folder = await syVisPj(tok, pj);
        const r = await syDrive(tok, '/upload/drive/v3/files?uploadType=resumable&fields=id', {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mt}, body: JSON.stringify({name: `${s.name}.${ext}`, parents: [folder], mimeType: mt})});
        const loc = r.headers.get('Location'); if (!loc) continue;
        if ((await fetch(loc, {method: 'PUT', headers: {'Content-Type': mt}, body: bytes, cache: 'no-store'})).ok) n++;
      }
      if (n) try { localStorage.setItem(k, '1'); } catch (e) {}
    } catch (e) { if (e.estado === 401) throw e; console.debug('[captura]', e); }
  }
}
async function regBaja() {
  if (!syAvail() || !syOn()) return toast('Para ver el registro, conecta antes Google Drive (botón 🔄 de la cabecera).', [], 6000);
  try {
    const tok = await syToken(true), [f] = await syLs(tok, `name = '${REG_TXT}'`);
    if (!f) return toast('Aún no hay registro: la extensión lo empieza al guardar, apuntar o buscar algo.', [], 6000);
    const text = await (await syDrive(tok, `/drive/v3/files/${f.id}?alt=media`)).text();
    download('\ufeff' + text, 'GPaper - registro de consultas.txt', 'text/plain;charset=utf-8');
    toast(`Descargado el registro de consultas (${Math.max(0, text.trim().split('\n').length - 2)} líneas).`, [], 5000);
  } catch (e) { toast('No se pudo leer el registro de consultas de Google Drive.', [], 6000); }
}
/* las etiquetas que llegan de la extensión: las tuyas (por id) y las nuevas (por nombre: se crean, o se usa la que ya se llame así) */
function webTags(j) {
  const ids = [j.tag, ...(Array.isArray(j.tags) ? j.tags : [])].filter(id => typeof id === 'string' && db.tags.some(t => t.id === id));
  for (const n0 of Array.isArray(j.tagsNew) ? j.tagsNew.slice(0, 30) : []) {
    const n = String(n0).replace(/\s+/g, ' ').trim().slice(0, 60); if (!n) continue;
    let t = db.tags.find(x => x.name.toLowerCase() === n.toLowerCase()); if (!t) { t = {id: uid(), name: n, color: '#2457c5', tagIds: []}; db.tags.push(t); }
    ids.push(t.id);
  }
  return [...new Set(ids)];
}
async function webLoad(tok, pj = PJ.cur, ls) {
  if (PJ.cur !== pj) return;
  const pre = webPre(pj), files = (ls || await syLs(tok, `name contains '-web-'`)).filter(f => f.name.startsWith(pre) && f.name.endsWith('.json') && (pj !== 'main' || !/^gpapers-p-/.test(f.name)))
    .sort((a, b) => a.modifiedTime < b.modifiedTime ? -1 : 1);
  if (!files.length) return;
  const got = [];
  for (const f of files) {   // primero se bajan todos; después se guardan de una vez, y solo entonces se borran de Drive: si se cierra la app a medias, no se pierde nada
    if (WEB_YA.has(f.id)) { got.push([f, null]); continue; }
    try { got.push([f, await syGet(tok, f.id)]); } catch (e) { if (e.estado === 401) throw e; }
  }
  if (PJ.cur !== pj) return;   // cambiaste de proyecto: sigue la próxima vez
  const C = webCtx(pj), ok = [];
  for (const [f, j] of got) { if (WEB_YA.has(f.id)) { ok.push(f); continue; }
    if (syOk(j) && j.kind === 'web') try { webIn(C, j, null); WEB_YA.add(f.id); ok.push(f); } catch (e) { console.debug('[extensión]', e); } }   // un archivo que no se entiende (de una versión más nueva) se deja donde está
  await webFin(C); if (await sessionNow() === false) return;   // no se pudo guardar en este navegador: los archivos siguen en Drive y se vuelve a intentar
  for (const f of ok) await syDel(tok, f.id);   // borrado: no entra dos veces (tampoco en otro dispositivo)
}
const WEB_FIN = new Set();   // papers que ya han llegado enteros en esta sesión
const WEB_REF = new Map();   // a qué paper fue cada referencia que ha llegado antes que sus archivos: id de la extensión → {id, av: si se avisó}
const WEB_LUEGO = new Set();   // papers a los que ya se les añadieron los archivos: «Deshacer» del aviso quita el paper, no solo el PDF, que es el último paso
const WEB_YA = new Set();   // archivos ya recogidos en esta sesión, aunque no se hayan podido borrar
/* Lo que llega de la extensión, por Drive (webLoad) o directamente a este navegador (extLocal): files = los archivos que trae consigo (sin Drive) */
const titPut = (M, p) => { const t = normTitle(p.title); if (t) (M.get(t) || M.set(t, []).get(t)).push(p); return M; };   // título → los papers que se llaman así
function webCtx(pj) {
  return {pj, now: new Date().toISOString(), used: keysUsed(), added: [], upd: [], inb: [], comp: 0,
    dois: new Map(db.papers.filter(p => p.doi).map(p => [normDoi(p.doi), p])), tits: db.papers.reduce((M, p) => titPut(M, p), new Map())};
}
function webIn(C, j, files) {
  const {pj, now, used, added, upd, inb, dois, tits} = C, nm = s => s.replace(/[\\/:*?"<>|\n\r]+/g, ' ').slice(0, 260);
  const pdf = j.pdf && typeof j.pdf.name === 'string' && /^w-[a-z0-9]{4,40}$/.test(j.pdf.key || '') && (!files || files.pdf) ? (files && !files.drive ? {name: nm(j.pdf.name)} : {name: nm(j.pdf.name), from: j.pdf.key}) : null;   // con Drive, también su copia allí
  const keep = (p, slot) => { if (files?.pdf) pdfKeep(slot === 'in' ? inKey(p) : pdfKey(p.id, slot), new File([files.pdf], pdf.name, {type: docMime(pdf.name)})); };   // sin Drive: el archivo, en la copia de este navegador
  const shot = j.shot && typeof j.shot.name === 'string' && /^[a-z0-9]{4,40}$/.test(j.shot.key || '') ? {name: nm(j.shot.name), key: j.shot.key, pj, url: typeof j.shot.url === 'string' && /^https?:\/\//.test(j.shot.url) ? j.shot.url.slice(0, 2000) : '', at: typeof j.at === 'string' ? j.at.slice(0, 30) : now, ...(Array.isArray(j.shot.f) && j.shot.f.some(x => SHOT_MT[x]) ? {f: [...new Set(j.shot.f.filter(x => SHOT_MT[x]))]} : {})} : null, img = imgOk({kind: 'data', data: j.img});   // captura de la página entera
  if (shot && files) shotKeep(shot.key, files);
  if (j.link) {   // solo la captura, enlazada a un paper que ya tenías (si lo borraste, se queda en Drive)
    const tgt = db.papers.find(p => p.id === j.link);
    if (tgt && shot && !(tgt.shots || []).some(x => x.key === shot.key)) { (tgt.shots ||= []).push(shot); if (img && !tgt.image) tgt.image = img; tgt.modified = now; logChange(tgt, 'Captura de una web, desde el navegador'); upd.push(tgt); }
    return;
  }
  /* v0.67.1: la extensión manda primero la referencia (j.parcial) y, cuando los tiene, el PDF y la captura: ya = el paper que llegó antes, al que solo se le añaden sus archivos */
  const ref = WEB_REF.get(j.id), ya = db.papers.find(p => p.id === (ref?.id || j.id)); if (ya && WEB_FIN.has(j.id) || ref && !ya || db.trash.some(t => t.paper?.id === j.id) || pdf?.from && (db.inbox || []).some(x => x.from === pdf.from)) return;   // ya entregado, o borrado o deshecho mientras tanto
  if (!j.parcial && typeof j.id === 'string') WEB_FIN.add(j.id);
  const useAbs = db.settings.impAbs !== false, r = webRef(j), note = typeof j.note === 'string' && j.note.trim() ? j.note.slice(0, 20000) : '', sec = db.sections.some(s => s.id === j.sec) ? j.sec : '', tags = webTags(j);
  const nNote = p => note && !p.notes.some(x => x.content === note) && p.notes.push({id: uid(), sectionId: sec || p.sectionIds?.[0] || '', content: note});
  if (!r) { if (pdf) { const it = {id: uid(), ...pdf, at: now, up: now}; inb.push(it); keep(it.id, 'in'); } return; }
  const ex = ya || (r.doi && dois.get(normDoi(r.doi))) || (tits.get(normTitle(r.title)) || []).find(p => sameWork(r, p));   // llamarse igual no basta («Editorial», «Reseña»): con otro DOI, otro autor u otro año es otro trabajo
  if (ex) {   // ya estaba: el PDF si no tenía, la nota, la sección y la etiqueta
    let ch = false; if (shot && !(ex.shots || []).some(x => x.key === shot.key)) { (ex.shots ||= []).push(shot); ch = true; } if (img && !ex.image) { ex.image = img; ch = true; }
    if (pdf && !pdfsOf(ex).some(n => ex[pdfF(n)].name === pdf.name || pdf.from && ex[pdfF(n)].from === pdf.from)) { const n = pdfFree(ex);
      if (n) { ex[pdfF(n)] = pdf; keep(ex, n); ch = true; } else { const it = {id: uid(), ...pdf, ...(r.doi ? {doi: normDoi(r.doi)} : {}), guess: r.title.slice(0, 400), at: now, up: now}; inb.push(it); keep(it.id, 'in'); } }   // con los tres huecos llenos, a la bandeja
    if (ya) { if (ch) { ya.modified = now; if (ref && !ref.av) { logChange(ya, 'Desde el navegador'); upd.push(ya); } else { WEB_LUEGO.add(ya.id); C.comp++; } } return; }   // la nota, la sección y las etiquetas ya vinieron con la referencia
    if (nNote(ex)) ch = true; if (sec && !ex.sectionIds.includes(sec)) { ex.sectionIds.push(sec); ch = true; } for (const t of tags) if (!ex.tagIds.includes(t)) { ex.tagIds.push(t); ch = true; }
    if (useAbs && absNoteAdd(ex, r.abs, r.kw)) ch = true;   // v40.59: el resumen y las palabras clave, en su nota (solo lo que le falte)
    if (ch) { ex.modified = now; logChange(ex, 'Desde el navegador'); upd.push(ex); }
    if (j.parcial) WEB_REF.set(j.id, {id: ex.id, av: ch}); return;
  }
  const p = NEWF({id: /^[a-z0-9]{4,40}$/.test(j.id || '') && !db.papers.some(x => x.id === j.id) ? j.id : uid(), created: now, ...(r.key && !used.has(r.key.toLowerCase()) && used.add(r.key.toLowerCase()) ? {key: r.key} : {}), title: r.title, alias: '', reading: Object.hasOwn(READ, j.reading) ? j.reading : 'por_leer', rating: 0,
    sectionIds: sec ? [sec] : [], authors: r.authors || [], year: r.year ? +r.year : '', url: r.url || (typeof j.url === 'string' && /^https?:\/\//.test(j.url) ? j.url.slice(0, 2000) : ''), type: r.type, venue: r.venue || '', doi: r.doi || '',
    ...Object.fromEntries(IMP_F.filter(k => r[k] != null).map(k => [k, r[k]])), general: useAbs && r.genAbs && (r.abs || r.kw?.length) ? '' : r.general || '', tagIds: tags, notes: [], cites: {}, related: [], refTo: [], history: [{t: now, s: 'Guardado desde el navegador'}], ...(pdf ? {pdf} : {}), ...(shot ? {shots: [shot]} : {}), ...(img ? {image: img} : {}), ...(r.type === 'web' ? {webExt: true} : {})});
  if (pdf) keep(p, 1);
  nNote(p); if (useAbs) absNoteAdd(p, r.abs, r.kw); db.papers.push(p); added.push(p); if (j.parcial) WEB_REF.set(j.id, {id: p.id, av: true}); if (p.doi) dois.set(normDoi(p.doi), p); titPut(tits, p);
}
async function webFin(C) {
  const {added, upd, inb} = C;
  if (added.length) { bibRulesApply(added); const ids = added.map(p => p.id); setTimeout(() => rbNewPapers(ids), 1500); }   // lo mismo que al añadirlos a mano: reglas de la bibliografía y «tus PDF ya lo citaban»
  if (inb.length) { db.inbox = [...(db.inbox || []), ...inb]; inboxDraw(); }
  if (!added.length && !upd.length && !inb.length && !C.comp) return;
  markDirty(); if (VW.open && !VW.dock) RENDER_VW = true; else render();
  if (!added.length && !upd.length && !inb.length) return;   // solo los archivos de lo que ya se avisó
  const t = [added.length ? (added.length === 1 ? `«${shortTxt(added[0].title)}»` : `${added.length} papers`) : '', upd.length ? `${upd.length === 1 ? '1 que ya tenías' : upd.length + ' que ya tenías'} (con lo nuevo)` : '', inb.length ? `${inb.length} PDF a «PDF por citar»` : ''].filter(Boolean);
  const oc = !db.settings.showWebs && added.some(webHid);   // una página web, con las webs ocultas: se dice, para que no parezca perdida
  toast('Desde el navegador: ' + t.join(', ') + '.' + (oc ? ' ' + tr('Las páginas web están ocultas en la lista.') : ''), [...(oc ? [{t: 'Mostrar las webs', fn: () => { if (!db.settings.showWebs) webToggle(); }}] : []), {t: 'Deshacer', fn: () => { const ids = added.map(p => p.id); ids.some(id => WEB_LUEGO.has(id)) ? extDeshaz({pj: PJ.cur, ids}) : undo(); }}], oc ? 12000 : 7000);
  for (const it of inb) if (vwCan()) try { const file = await pdfFile(inKey(it.id), it, false); if (file) await inboxScan(it.id, file); } catch (e) {}   // busca el DOI dentro del PDF
}
/* ---- v40.41: la extensión también funciona sin Google Drive: con GPaper abierto en este navegador, le entrega lo guardado directamente
   (por navegador/extension/app-puente.js, con window.postMessage). Lo de otro proyecto espera en la extensión hasta que abras ese proyecto ---- */
const shotKeep = (key, f) => idb('readwrite', st => { if (f.shotPng) st.put(f.shotPng, 'shotb:' + key + '.png'); if (f.shotPdf) st.put(f.shotPdf, 'shotb:' + key + '.pdf'); if (f.shotHtml) st.put(f.shotHtml, 'shotb:' + key + '.html'); }).catch(() => {});
const shotLocal = (key, ext) => idb('readonly', st => st.get('shotb:' + key + '.' + ext)).then(b => b instanceof Blob ? b : null, () => null);
function extResumen() {   // para la ventana de la extensión: tus proyectos, y del abierto sus secciones, etiquetas y papers
  return {pj: PJ.cur, partes: 1, proyectos: PJ.list.map(p => ({id: p.id, name: p.name || (p.id === 'main' ? 'Proyecto principal' : p.id)})),
    papers: db.papers.map(p => ({id: p.id, doi: normDoi(p.doi || ''), title: p.title || '', pdf: !!p.pdf, ...(p.key ? {key: p.key} : {})})), sections: db.sections.map(s => ({id: s.id, name: s.name, ...(s.parentId ? {parentId: s.parentId} : {}), ...(s.hide === 'all' ? {hide: 'all'} : {})})), tags: db.tags.map(t => ({id: t.id, name: t.name})),
    cit: {mainStyle: mainSty(), export: db.settings.export, customStyles: db.settings.customStyles, customTypes: db.settings.customTypes, citeFmt: db.settings.citeFmt, citePg: db.settings.citePg}};   // v0.53: las citas de la extensión, con tu estilo y sus Detalles
}
/* v0.53: index.html?abre={"pj":…,"id":…} abre ese paper (desde el complemento de Word y VS Code) */
addEventListener('load', () => { let o; try { const q = new URLSearchParams(location.search).get('abre'); if (!q) return; o = JSON.parse(q); history.replaceState(null, '', location.pathname); } catch (e) { return; }
  if (typeof o?.id !== 'string') return; const t = setInterval(() => { if (RENDER_HOLD) return; clearInterval(t); extAbre({pj: typeof o.pj === 'string' ? o.pj : 'main', id: o.id}).catch(() => {}); }, 200); });
async function extAbre(m) {   // v0.53: «Abrir en GPaper» de la extensión: el paper, en su proyecto
  if (m.pj !== PJ.cur) await pjOpen(m.pj); if (m.pj !== PJ.cur || !db.papers.some(p => p.id === m.id)) { toast('Ese paper ya no está en este proyecto.', [], 4000); return false; }
  if (rpCan()) { if (!RP.on) rpToggle(true); rpPick(m.id); } else openPaper(m.id); return true;
}
function extDeshaz(m) {   // «Deshacer» de la extensión: lo que acaba de guardar, a la papelera
  if (m.pj !== PJ.cur) return []; const L = (Array.isArray(m.ids) ? m.ids : []).filter(id => db.papers.some(p => p.id === id)); if (!L.length) return [];
  lastRecAt = 0; L.forEach(trashPaper); markDirty(); render(); toast(`${L.length === 1 ? 'Un paper' : L.length + ' papers'} a la papelera, desde la extensión.`, [{t: 'Deshacer', fn: undo}], 6000); return L;
}
function extAjustes(m) { for (const c of ['webBtn', 'showWebs']) if (typeof m[c] === 'boolean') db.settings[c] = m[c]; markDirty(); render(); return true; }   // sin Drive, los ajustes «En GPaper» llegan directos
async function extLocal(items) {   // [{pj, j, files: {pdf, shotPng, shotPdf, shotHtml}}] → los ids que se han recogido
  const C = webCtx(PJ.cur), ok = [];
  for (const it of items) { if (!it || it.pj !== PJ.cur || !it.j || it.j.kind !== 'web') continue; try { webIn(C, it.j, it.files || {}); ok.push(it.id); } catch (e) { console.debug('[extensión]', e); } }
  await webFin(C); return await sessionNow() === false ? [] : ok;   // solo se da por recogido lo que ya está guardado: la extensión borra su copia
}
window.addEventListener('message', async e => {
  const arch = location.protocol === 'file:'; if (e.source !== window || (!arch && e.origin !== location.origin) || !e.data || e.data.gpExt !== 1) return;
  const m = e.data, di = r => window.postMessage({gpApp: 1, re: m.n, ...r}, arch ? '*' : location.origin);   // abierta desde un archivo no hay origen: el mensaje va a esta misma ventana
  if (TAB.passive) return di({error: 'pasiva'});   // una pestaña satélite (PDF en otra pestaña) no recoge nada
  if (m.q === 'hola' || m.q === 'resumen') return di({r: extResumen()});
  if (m.q === 'abre') return di({r: await extAbre(m)});
  if (m.q === 'deshaz') return di({r: extDeshaz(m)});
  if (m.q === 'ajustes') return di({r: extAjustes(m)});
  if (m.q === 'entrega') return di({r: await extLocal(Array.isArray(m.items) ? m.items : [])});
});
/* ---- v40.24: Typst. Al exportar a Typst, el complemento deja en la carpeta privada de Drive un archivo por documento
   (gpapers-typst-<id>.json: las claves de cita y los papers del documento). En cada sincronización GPaper rehace su refs.bib con la biblioteca
   al día y las mismas claves, y si elegiste una carpeta del ordenador (para VS Code) lo escribe en <carpeta>/<documento>/refs.bib
   (v40.25: o en <carpeta>/refs.bib si el .docx está en esa misma carpeta, para el paquete gpapers que lee el .docx en vivo).
   La carpeta se recuerda en este dispositivo (no va en el JSON); para typst.app, el botón «refs.bib» lo descarga. */
const TY = {pj: null, docs: [], note: ''};
const tyPre = pj => pj === 'main' ? 'gpapers-typst-' : `gpapers-p-${pj}-typst-`;
const tyDirOk = s => String(s || '').replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 120) || 'documento';
function tyBib(d) { const P = d.ids.map(id => db.papers.find(p => p.id === id)).filter(Boolean); return P.length ? bibtex(P.map(p => d.keys[p.id] ? {...p, key: d.keys[p.id]} : p)) + '\n' : d.bib || ''; }
async function tyLoad(tok, pj = PJ.cur, ls) {
  if (PJ.cur !== pj) return;
  const pre = tyPre(pj), files = (ls || await syLs(tok, `name contains '-typst-'`)).filter(f => f.name.startsWith(pre) && (pj !== 'main' || !/^gpapers-p-/.test(f.name)));
  const old = await idb('readonly', st => st.get('ty:' + pj)).catch(() => null) || [], docs = [];
  for (const f of files) {
    const prev = old.find(d => d.fid === f.id && d.ver === syVer(f)); if (prev) { docs.push(prev); continue; }
    try { const j = await syGet(tok, f.id); if (syOk(j) && j.kind === 'typst' && j.keys && typeof j.keys === 'object' && Array.isArray(j.ids))
      docs.push({fid: f.id, ver: syVer(f), id: String(j.doc?.id || f.id), name: String(j.doc?.name || 'Documento de Word').slice(0, 120), dir: tyDirOk(j.doc?.dir || j.doc?.name), at: String(j.at || ''), keys: j.keys, ids: j.ids.map(String), bib: typeof j.bib === 'string' ? j.bib : ''}); } catch (e) { if (e.estado === 401) throw e; }
  }
  if (PJ.cur !== pj) return;
  TY.pj = pj; TY.docs = docs; await idb('readwrite', st => st.put(docs, 'ty:' + pj)).catch(() => {});
  await tyWrite(false);
}
async function tyCache() { if (TY.pj !== PJ.cur) { TY.pj = PJ.cur; TY.docs = await idb('readonly', st => st.get('ty:' + PJ.cur)).catch(() => null) || []; } return TY.docs; }
function tyDirH() { return idb('readonly', st => st.get('tyDir')).catch(() => null); }   // la carpeta elegida (función aparte: las pruebas le dan otra)
/* v0.53: al lado de cada refs.bib, gpapers-lecturas.json: los subrayados y las notas de esos papers, la página de su PDF, si están retractados y lo que les falta. Lo lee la
   extensión de VS Code (typst/vscode) para insertar un subrayado con su cita, abrir el PDF por la página citada y revisar el documento.
   Con «Toda la biblioteca» (por proyecto, en este dispositivo), también gpapers-biblioteca.bib y sus lecturas, sin pasar por Word ni por Google Drive. */
function tyLect(P, keyOf) {
  const st = mainSty(), out = {};
  for (const p of P) { const k = keyOf(p); if (!k) continue; const L = PDF_N.flatMap(n => (p[pdfF(n)]?.ann || []).filter(a => a.t).map(a => ({t: String(a.t).replace(/\s+/g, ' ').trim(), ...a.m ? {m: String(a.m)} : {}, pg: isEpub(p[pdfF(n)].name) && !a.pg ? 'cap. ' + (a.p + 1) : annPp(a), fp: a.p + 1, n, ...annLbl(a.c) ? {l: annLbl(a.c)} : {}})));
    const N = p.notes.filter(x => String(x.content || '').trim() && !/^annpdf\d/.test(x.id || '')).map(x => ({s: db.sections.find(s => s.id === x.sectionId)?.name || '', t: mdPlain(x.content).trim().slice(0, 4000)}));
    out[k] = {id: p.id, ...p.pdf ? {pdf: 1} : p.pdf2 ? {pdf: 2} : p.pdf3 ? {pdf: 3} : {}, ...p.retracted ? {ret: true} : {}, falta: styMiss(p, st), ann: L, notas: N}; }
  return JSON.stringify({app: 'gpapers', kind: 'lecturas', v: 1, web: location.href.split(/[?#]/)[0], pj: PJ.cur, estilo: styName(st), papers: out}, null, 1);
}
const tyAllK = () => 'tyAll:' + PJ.cur, tyAll = () => idb('readonly', st => st.get(tyAllK())).then(v => !!v, () => false);
async function tyAllSet(on) { await idb('readwrite', st => on ? st.put(true, tyAllK()) : st.delete(tyAllK())).catch(() => {}); if (on) await tyNow(); else tyDraw(); }
const tyPut = async (dir, name, text) => { const w = await (await dir.getFileHandle(name, {create: true})).createWritable(); await w.write(text); await w.close(); };
let TY_SIG = '';
setInterval(async () => {   // sin Google Drive no hay sincronización que lo dispare: cada minuto, si algo ha cambiado
  if (TAB.passive || !PJ.cur) return; const s = PJ.cur + db.papers.length + db.papers.reduce((a, p) => p.modified > a ? p.modified : a, ''); if (s === TY_SIG) return; TY_SIG = s;
  if (await tyAll()) tyWrite(false).catch(e => console.debug('[typst]', e)); }, 60000);
async function tyWrite(ask) {   // escribe los refs.bib en la carpeta elegida; ask: viene de un clic (puede pedir permiso al navegador)
  const h = await tyDirH(); if (!h) return 0;
  let perm = await h.queryPermission?.({mode: 'readwrite'}).catch(() => 'denied');
  if (perm !== 'granted' && ask) perm = await h.requestPermission?.({mode: 'readwrite'}).catch(() => 'denied');
  if (perm !== 'granted') { TY.note = 'Pulsa «Escribir ahora» para dar permiso a la carpeta.'; return 0; }
  let n = 0;
  if (await tyAll()) { const text = bibtex(db.papers) + '\n', K = new Map(BIB_KEYS), lec = tyLect(db.papers, p => K.get(p.id)), sig = syHash(text + lec), k = 'tyW:' + PJ.cur + ':*:' + h.name;
    if (ask || await idb('readonly', st => st.get(k)).catch(() => null) !== sig) try { await tyPut(h, 'gpapers-biblioteca.bib', text); await tyPut(h, 'gpapers-lecturas.json', lec); await idb('readwrite', st => st.put(sig, k)).catch(() => {}); n++; }
      catch (e) { console.debug('[typst]', e); TY.note = 'No se pudo escribir en la carpeta: ' + e.message; } }
  for (const d of await tyCache()) {
    const text = tyBib(d), lec = tyLect(d.ids.map(id => db.papers.find(p => p.id === id)).filter(Boolean), p => d.keys[p.id]), sig = syHash(text + lec), k = 'tyW:' + PJ.cur + ':' + d.id + ':' + h.name + '/' + d.dir;
    if (!ask && await idb('readonly', st => st.get(k)).catch(() => null) === sig) continue;
    try { const dir = await h.getFileHandle(d.name).then(() => h, () => h.getDirectoryHandle(d.dir, {create: true})); await tyPut(dir, 'refs.bib', text); if (dir !== h || !await tyAll()) await tyPut(dir, 'gpapers-lecturas.json', lec);
      await idb('readwrite', st => st.put(sig, k)).catch(() => {}); n++; } catch (e) { console.debug('[typst]', e); TY.note = 'No se pudo escribir en la carpeta: ' + e.message; }
  }
  if (n) TY.note = ''; return n;
}
async function tyPick() {
  if (!window.showDirectoryPicker) return toast('Este navegador no deja elegir carpetas. Usa Chrome o Edge (mejor con GPaper instalado) o baja el refs.bib con su botón.', [], 6000);
  let h; try { h = await showDirectoryPicker({id: 'gpapers-typst', mode: 'readwrite'}); } catch (e) { return; }
  await idb('readwrite', st => st.put(h, 'tyDir')).catch(() => {});
  const n = await tyWrite(true); toast(`Carpeta «${h.name}»: ${n} refs.bib escritos. Se actualizan solos al sincronizar.`, [], 5000); tyDraw();
}
async function tyNow() { const n = await tyWrite(true); toast(TY.note || `${n} refs.bib escritos.`, [], 4000); tyDraw(); }
async function tyForget() { await idb('readwrite', st => st.delete('tyDir')).catch(() => {}); tyDraw(); }
async function tyGet(id) { const d = (await tyCache()).find(x => x.id === id); if (d) download(tyBib(d), 'refs.bib', 'text/plain'); }
async function tyDraw() {   // el bloque «Typst» de Configuración → Citas
  const el = document.getElementById('tyCfg'); if (!el) return;
  const D = await tyCache(), h = await tyDirH(), all = await tyAll();
  el.innerHTML = !D.length ? '<p class="cfgnote2"><small>Aún no hay documentos. En Word, «⬇ Exportar a Typst» (pestaña Documento) con Google conectado; aparecen aquí al sincronizar.</small></p>'
    : `<p class="cfgnote2"><small>El refs.bib de cada documento se rehace con tus datos al día (mismas claves de cita). Para <b>typst.app</b>, bájalo y súbelo al proyecto; para <b>VS Code</b>, elige la carpeta donde descomprimiste los zip y se escribe solo al sincronizar.</small></p>`
    + D.map(d => `<p class="row"><span>📄 ${esc(d.name)} <small>(${d.ids.length} refs.)</small></span><button data-onclick="tyGet('${esc(d.id)}')">⬇ refs.bib</button></p>`).join('');
  el.innerHTML += (h ? `<label class="row"><input type="checkbox" ${all ? 'checked' : ''} data-onchange="tyAllSet(this.checked)"> <span>Toda la biblioteca en la carpeta <small>(gpapers-biblioteca.bib y tus lecturas, para citar en VS Code sin pasar por Word)</small></span></label>` : '')
    + `<p class="row"><button data-onclick="tyPick()">📁 ${h ? 'Cambiar carpeta' : 'Carpeta para VS Code'}</button>${h ? `<span><small>«${esc(h.name)}»</small></span><button data-onclick="tyNow()">Escribir ahora</button><button title="Olvidar la carpeta" data-onclick="tyForget()">✕</button>` : ''}</p>`
    + (TY.note ? `<p class="cfgnote2"><small>${esc(TY.note)}</small></p>` : '');
}
function wcHTML(id) {
  return wcOf(id).map(x => `<p><b>${esc(x.doc)}</b> · ${x.n} ${x.n === 1 ? 'vez' : 'veces'}${x.when ? ` <small>(${esc(new Date(x.when).toLocaleDateString(uiLoc()))})</small>` : ''}</p>`
    + (x.at?.length || x.locs?.length ? `<ul class="wcl">${(Array.isArray(x.at) ? x.at : []).map(h => `<li>${esc(h)}</li>`).join('')}${x.locs?.length ? `<li><small>Páginas citadas: ${esc([...new Set(x.locs)].join(', '))}</small></li>` : ''}</ul>` : '')).join('')
    + '<p><small>Lo cuenta el complemento GPaper para Word al actualizar el documento.</small></p>';
}
function setPdfVis(on) { setCfg('pdfVis', on); if (on) pdfVisAsk(); }
function setShowInbox(on) { setCfg('showInbox', on); inboxDraw(); }

/* ---- Del visor a las notas del paper ---- */
function vwToNote() {
  vwSaveComment(); const a0 = vwAnns().find(x => x.id === VW.pop), a = a0 && rdFull(VW, a0), p = vwPaper(); if (!a || !p) return; rdPgSave(VW, [a]);
  const content = [a.t ? `«${a.t}» (p. ${annPp(a)})` : `(p. ${annPp(a)})`, a.m].filter(Boolean).join('\n\n');
  const note = {id: uid(), sectionId: p.sectionIds?.[0] || '', content};
  if (TAB.sat) { p.notes.push(note); vwBc({t: 'note', pj: PJ.cur, pid: p.id, note, what: 'Nota desde el PDF (p. ' + (a.p + 1) + ')'}); return toast('Añadido a las notas del paper.', [], 3000); }   // pestaña aparte: lo guarda la principal
  if (p === D) { D.notes.push(note); drawD(); toast('Añadido a las notas del paper (se guarda al guardar la ficha).', [], 3000); return; }
  p.notes.push(note); p.modified = new Date().toISOString(); logChange(p, 'Nota desde el PDF (p. ' + (a.p + 1) + ')'); markDirty(); toast('Añadido a las notas del paper.', [{t: 'Deshacer', fn: undo}], 3000);
}

/* ---- Sacar los subrayados y comentarios: al portapapeles, a las notas del paper o en Markdown ----
   Formatos: texto («cita» (p. 3) y el comentario), Markdown, o con la cita en el texto («cita» (Pérez, 2024, p. 3)).
   «A las notas» con todas las anotaciones escribe una sola nota «Anotaciones del PDF» por PDF (id fijo: se actualiza, no se repite);
   con un filtro o una selección, añade una nota nueva. Con «Mantener al día» (Configuración) esa nota se rehace sola en cada cambio. */
const ANN_FMTS = [['txt', 'Texto'], ['md', 'Markdown'], ['cite', 'Con cita (autor, año, p.)']];
const annY = a => Math.max(...a.q.filter((_, i) => i % 2));
const annSorted = L => [...L].sort((a, b) => a.p - b.p || annY(b) - annY(a));   // por página y de arriba abajo
const annNoteId = (p, n) => `annpdf${n > 1 ? n : 1}${p.id}`;
function annCite(p, a, ep, nopg) {   // la cita de un subrayado, en el estilo principal; en los numéricos y de notas (aquí no hay lista ni pie de página), autor y año
  const m = mainSty(), o = ex(), loc = nopg ? '' : ep && !a.pg ? 'cap. ' + (a.p + 1) : annPp(a), t0 = STYLES[m].inText(p, o, loc)[0]?.t || '', st = m === 'chicago_nb' ? 'chicago_af' : /^\(.*\)$/s.test(t0) && !/^\(n(?=[\s,)])/.test(t0) ? m : 'apa';
  return citeTxt(secCite(st === m ? t0 : STYLES[st].inText(p, o, loc)[0]?.t || '', a.sc?.w ? a.sc : null, o, st));
}
function annText(p, L, fmt = db.settings.annFmt, ep = false) {   // ep: anotaciones de un EPUB (capítulos, no páginas)
  const G = typeof annLbls === 'function' && Object.keys(annLbls()).length && new Set(L.map(a => a.c)).size > 1;   // con colores con significado, agrupadas por significado
  if (G) return VW_COLORS.map(([c]) => c).concat([...new Set(L.map(a => a.c))].filter(c => !VW_COLORS.some(x => x[0] === c))).map(c => { const S = L.filter(a => a.c === c); return S.length ? (fmt === 'md' ? `### ${annColName(c)}\n\n` : `${annColName(c).toUpperCase()}\n\n`) + annText1(p, S, fmt, ep) : ''; }).filter(Boolean).join('\n\n');
  return annText1(p, L, fmt, ep);
}
function annText1(p, L, fmt, ep) {
  const name = new Proxy({}, {get: (_, c) => typeof annColName === 'function' ? annColName(c) : c}), one = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
  L = annSorted(L);
  if (fmt === 'md') return L.map(a => `- **${annPg(a, ep)}** · ${annKind(a)} (${name[a.c] || a.c})${a.t ? `\n  > ${one(a.t)}` : ''}${a.m ? `\n  ${a.m.trim().replace(/\n/g, '\n  ')}` : ''}`).join('\n');
  return L.map(a => { const ref = fmt === 'cite' && p ? annCite(p, a, ep) : `(${annPg(a, ep)})`;
    return (a.t ? `«${one(a.t)}» ${ref}` : ref) + (a.m ? '\n' + a.m.trim() : ''); }).join('\n\n');
}
function annNoteSet(P, n, L, fmt) {   // la nota «Anotaciones del PDF» de ese PDF (en el paper y, si su ficha está abierta, en el borrador)
  const id = annNoteId(P, n), pf = P[pdfF(n)], ep = isEpub(pf?.name), head = `Anotaciones del ${ep ? 'EPUB' : 'PDF'}${pf?.name ? ' «' + pf.name + '»' : ''}`;
  const content = L.length ? head + '\n\n' + annText(P, L, fmt, ep) : '';
  let changed = false;
  for (const p of new Set([P, D && D.id === P.id && $('#dlg').open ? D : null].filter(Boolean))) {
    const i = p.notes.findIndex(x => x.id === id);
    if (!content) { if (i >= 0) { p.notes.splice(i, 1); changed = true; } continue; }
    if (i >= 0) { if (p.notes[i].content !== content) { p.notes[i].content = content; changed = true; } }
    else { p.notes.push({id, sectionId: p.sectionIds?.[0] || db.sections[0]?.id || '', content}); changed = true; }
  }
  return changed;
}
function annAutoSync(src) {   // «Mantener al día»: tras cada cambio de las anotaciones de un paper
  if (!db.settings.annAuto || !src || src.kind !== 'paper' || TAB.sat) return false;
  const P = db.papers.find(p => p.id === src.id), pf = P && P[pdfF(src.n)]; if (!pf) return false;
  return annNoteSet(P, src.n || 1, rdFullOf(src, pf.ann || []));
}
/* en el visor */
function vwExpList() { vwSaveComment(); const all = vwAnns().map(a => rdFull(VW, a)); if (VW.pick?.size) return {L: all.filter(a => VW.pick.has(a.id)), part: true}; const f = VW.filt; return {L: f ? all.filter(a => f === 'cm' ? a.m : a.c === f) : all, part: !!f}; }
async function vwExpCopy() { const {L} = vwExpList(); if (!L.length) return; copyOk(await copyText(annText(vwPaper(), L)), `${L.length} ${L.length === 1 ? 'anotación copiada' : 'anotaciones copiadas'} al portapapeles.`, 2500); }
function vwExpNotes() {
  const {L, part} = vwExpList(), P = vwPaper(); if (!L.length) return; if (P) rdPgSave(VW, L);
  if (!P || VW.src.kind !== 'paper') return toast('Este PDF aún no tiene cita: créala primero (⋯ → Crear la cita) para tener sus notas.', [], 4500);
  if (part) {   // una parte: nota nueva
    const note = {id: uid(), sectionId: P.sectionIds?.[0] || db.sections[0]?.id || '', content: annText(P, L)};
    if (TAB.sat) { P.notes.push(note); vwBc({t: 'note', pj: PJ.cur, pid: P.id, note, what: 'Anotaciones del PDF a las notas'}); }
    else if (P === D) { D.notes.push(note); drawD(); }
    else { P.notes.push(note); P.modified = vwNow(); logChange(P, 'Anotaciones del PDF a las notas'); markDirty(); }
    return toast(`${L.length} ${L.length === 1 ? 'anotación añadida' : 'anotaciones añadidas'} a las notas del paper.`, TAB.sat ? [] : [{t: 'Deshacer', fn: undo}], 3500);
  }
  if (TAB.sat) { const Pd = db.papers.find(p => p.id === VW.src.id); if (Pd) annNoteSet(Pd, VW.src.n, L); vwBc({t: 'annnote', pj: PJ.cur, src: VW.src, fmt: db.settings.annFmt}); return toast('Nota «Anotaciones del PDF» al día.', [], 3000); }
  const Pd = db.papers.find(p => p.id === VW.src.id); if (Pd && annNoteSet(Pd, VW.src.n, L)) { Pd.modified = vwNow(); logChange(Pd, 'Nota «Anotaciones del PDF»'); markDirty(); if (P === D) drawD(); }
  toast('Nota «Anotaciones del PDF» al día en el paper (se actualiza, no se repite).', [{t: 'Deshacer', fn: undo}], 3500);
}
function vwExpMd() { const {L} = vwExpList(); if (!L.length) return; const P = vwPaper(), head = `# ${vwTitle()}\n\n${P?.authors?.length ? P.authors.join('; ') + (P.year ? ` (${P.year})` : '') + '\n\n' : ''}`;
  download(head + annText(P, L, 'md') + '\n', fileName(vwTitle(), 80, 'anotaciones') + ' - anotaciones.md', 'text/markdown'); }
function vwExpFmt(v) { setCfg('annFmt', v); }
function vwPickToggle() { if (VW.popS) vwPopClose(); VW.pick = VW.pick ? null : new Set(); vwSideDraw(); }
function vwPick(id) { if (!VW.pick) return vwJump(id, true); VW.pick.has(id) ? VW.pick.delete(id) : VW.pick.add(id); vwSideDraw(); }
/* en la ficha del paper, sin abrir el PDF */
async function annFromDraft(n) {   // v0.40.85: antes, vuelve a leer del PDF el texto de los subrayados (arregla palabras pegadas o cortadas)
  const pf = D && D[pdfF(n)]; if (!pf || !annN(pf)) return; const id = D.id;
  const fixed = await annRecollect(D, n).catch(() => 0); if (D?.id !== id) return;
  if (annNoteSet(D, n, pf.ann) || fixed) { drawD(); toast(`Nota «Anotaciones del PDF» al día${fixed ? ` (${fixed === 1 ? '1 subrayado con el texto arreglado' : fixed + ' subrayados con el texto arreglado'})` : ''}; se guarda al guardar la ficha.`, [], 4000); } else toast('La nota «Anotaciones del PDF» ya estaba al día.', [], 2500);
}

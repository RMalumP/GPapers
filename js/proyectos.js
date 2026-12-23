'use strict';
/* Proyectos: mover o copiar papers a otro, copias de seguridad de cada uno y varias pestañas abiertas a la vez.
   Se carga justo después de js/extras.js. */
/* ===== Mover o copiar papers a otro proyecto =====
   Los papers seleccionados (con sus notas, etiquetas, secciones y las relaciones entre ellos) pasan a la copia de trabajo del otro
   proyecto. Las etiquetas y secciones se buscan por nombre y, si no existen allí, se crean. Se ve al abrir ese proyecto. */
let PS_ONE = '';   // v40.80: un solo paper (menú ⋯ de la tarjeta) en lugar de la selección
function psOpen(one) {
  PS_ONE = typeof one === 'string' ? one : '';
  const ids = (PS_ONE ? [PS_ONE] : [...SEL]).filter(id => db.papers.some(p => p.id === id)), T = PJ.list.filter(p => p.id !== PJ.cur && !p.remote), R = PJ.list.filter(p => p.id !== PJ.cur && p.remote);
  if (!ids.length) return toast('Selecciona antes los papers que quieres mover o copiar (casilla «Seleccionar» de cada uno).', [], 4000);
  if (!T.length && R.length) return toast(`Tus otros proyectos solo están en Google Drive: abre una vez el de destino en este dispositivo (▾ junto al nombre) y vuelve a intentarlo.`, [], 6000);
  if (!T.length) return toast('Necesitas otro proyecto en este dispositivo: crea uno con ▾ junto al nombre del proyecto.', [], 4500);
  $('#ps').innerHTML = `<div class="dh"><h2>Mover o copiar ${ids.length} ${ids.length === 1 ? 'paper' : 'papers'}</h2><div class="dbtn"><button data-onclick="$('#ps').close()">Cerrar ✕</button></div></div>
    <p class="empty">Desde «${esc(pjCur().name)}» a otro proyecto. Se llevan las notas, etiquetas y secciones (se crean en el destino si no existen) y las relaciones entre los papers elegidos.</p>
    <label class="row"><input type="radio" name="psm" value="copy" checked> Copiar (se quedan también aquí)</label><label class="row"><input type="radio" name="psm" value="move"> Mover (dejan de estar aquí)</label>
    <h4>Proyecto de destino</h4>${T.map(p => `<button class="pji2" data-onclick="psGo('${p.id}')">${esc(p.name)} <small>${nPap(p.n || 0)}</small></button>`).join('')}${R.length ? `<p class="empty"><small>${R.map(p => '«' + esc(p.name) + '»').join(', ')}: solo ${R.length === 1 ? 'está' : 'están'} en Google Drive; ábrelo una vez en este dispositivo para poder copiar a él.</small></p>` : ''}
    <p class="empty"><small>Los PDF enlazados viajan con su paper, con sus subrayados y comentarios.</small></p>`;
  $('#ps').showModal();
}
async function psGo(tid) {
  const mode = document.querySelector('#ps input[name=psm]:checked')?.value || 'copy', ids = (PS_ONE ? [PS_ONE] : [...SEL]).filter(id => db.papers.some(p => p.id === id)), tp = PJ.list.find(p => p.id === tid);
  if (D && ids.includes(D.id) && !edLeave()) return;   // si está abierto en el editor, se lleva lo escrito
  const rec = await idb('readonly', st => st.get('proj:' + tid)).catch(() => null); let d; try { d = await projData(rec); if (!d) throw 0; } catch (e) { return say('No se pudo leer el proyecto de destino.'); }
  const src = ids.map(id => structuredClone(db.papers.find(p => p.id === id))), srcTags = new Map(db.tags.map(t => [t.id, t])), srcSecs = new Map(db.sections.map(s => [s.id, s])), srcBib = new Map(bibL().map(s => [s.id, s]));
  const low = s => String(s).trim().toLowerCase(), tagMap = new Map(), secMap = new Map(), have = new Set(d.papers.map(p => p.id).concat(d.trash.map(t => t.paper.id)));
  const mapTag = id => { const t = srcTags.get(id); if (!t) return null; if (!tagMap.has(id)) { let x = d.tags.find(y => low(y.name) === low(t.name)); if (!x) { x = {...t, id: have.has(t.id) || d.tags.some(y => y.id === t.id) ? uid() : t.id}; d.tags.push(x); } tagMap.set(id, x.id); } return tagMap.get(id); };
  const mapSec = id => { const s = srcSecs.get(id); if (!s) return null; if (!secMap.has(id)) { const par = s.parentId && srcSecs.has(s.parentId) ? mapSec(s.parentId) || '' : '';   // v40.59: con sus madres (la misma ruta en el destino)
    let x = d.sections.find(y => low(y.name) === low(s.name) && (y.parentId || '') === par); if (!x) { x = {...s, id: d.sections.some(y => y.id === s.id) ? uid() : s.id, tagIds: (s.tagIds || []).map(mapTag).filter(Boolean)}; if (par) x.parentId = par; else delete x.parentId; d.sections.push(x); } secMap.set(id, x.id); } return secMap.get(id); };
  const bibMap = new Map(), mapBib = id => { const s = srcBib.get(id); if (!s) return null; if (!bibMap.has(id)) { d.bibSecs ||= []; let x = d.bibSecs.find(y => low(y.name) === low(s.name)); if (!x) { x = {id: d.bibSecs.some(y => y.id === s.id) ? uid() : s.id, name: s.name}; d.bibSecs.push(x); } bibMap.set(id, x.id); } return bibMap.get(id); };   // v40.40
  const idMap = new Map(src.map(p => [p.id, mode === 'move' && !have.has(p.id) ? p.id : (have.has(p.id) ? uid() : p.id)])), uq = a => [...new Set(a)];
  for (const p of src) {
    const old = p.id; p.id = idMap.get(old); p.history = [];
    p.tagIds = uq(p.tagIds.map(mapTag).filter(Boolean)); p.sectionIds = uq((p.sectionIds || []).map(mapSec).filter(Boolean));
    if (p.bibIds) { p.bibIds = uq(p.bibIds.map(mapBib).filter(Boolean)).slice(0, 1); if (!p.bibIds.length) delete p.bibIds; }
    p.notes.forEach(n => { n.sectionId = n.sectionId ? mapSec(n.sectionId) || '' : ''; if (n.also) { n.also = uq(n.also.map(mapSec).filter(Boolean)); if (!n.also.length) delete n.also; } });
    p.related = uq(p.related.filter(x => idMap.has(x)).map(x => idMap.get(x))); p.refTo = uq((p.refTo || []).filter(x => idMap.has(x)).map(x => idMap.get(x)));
    const fix = t => [...idMap].reduce((s, [a, b]) => a === b ? s : s.split(`[[p:${a}]]`).join(`[[p:${b}]]`), String(t ?? '')); p.general = fix(p.general); p.notes.forEach(n => n.content = fix(n.content));
    for (const n of PDF_N) { const pf = p[pdfF(n)]; if (!pf) continue; const ok = pdfKey(old, n), nk = pdfKey(p.id, n);   // el PDF, también en el otro proyecto
      if (nk !== ok) delete pf.vid;   // copia: su propia copia en el Drive normal
      const f = await pdfLocal(ok, pf.name) || await pdfFromDrive(ok, pf.name, true); if (!f) continue;
      const h = FSA && await idb('readonly', st => st.get('pdf:' + ok)).catch(() => null);
      if (nk !== ok) { PDF_FILES.set(nk, f); if (h) await idb('readwrite', st => st.put(h, 'pdf:' + nk)).catch(() => {}); }
      if (!h && !await pdfKept(nk, pf.name)) pdfKeep(nk, f); }   // copia en el navegador: el otro proyecto la sube a su carpeta de Drive
    d.papers.push(p);
  }
  await bkTake('Antes de ' + (mode === 'move' ? 'mover' : 'copiar') + ' papers a «' + tp.name + '»', true);
  const [json, add] = projWire(d);
  await idb('readwrite', st => projPut(st, 'proj:' + tid, {...rec, dirty: true, at: new Date().toISOString(), json}, add)).then(() => projSaved(add)).catch(() => {});
  Object.assign(tp, {n: d.papers.length, dirty: true});
  if (mode === 'move') { const S = new Set(ids); db.papers = db.papers.filter(p => !S.has(p.id)); db.papers.forEach(q => { q.related = q.related.filter(x => !S.has(x)); q.refTo = (q.refTo || []).filter(x => !S.has(x)); }); PS_ONE ? SEL.delete(PS_ONE) : SEL.clear(); markDirty(); render(); } else { if (!PS_ONE) SEL.clear(); render(); }
  pjSave(); $('#ps').close();
  toast(`${ids.length} ${ids.length === 1 ? 'paper' : 'papers'} ${mode === 'move' ? 'movido' + (ids.length === 1 ? '' : 's') : 'copiado' + (ids.length === 1 ? '' : 's')} a «${tp.name}».`, [{t: 'Abrir ese proyecto', fn: () => pjOpen(tid)}], 8000);
}

/* ===== Copias de seguridad de cada proyecto =====
   Una copia al abrir cada día (y antes de restaurar o de sustituirlo todo por lo de Drive) en IndexedDB: las últimas 10 (4 si son muy grandes).
   «bk:<id>» es solo el índice (fecha, motivo, papers, tamaño y huella), así abrir la app no lee las copias enteras; cada copia va en
   «bkd:<id>:<k>», en el mismo formato compacto que la copia de trabajo (las imágenes incrustadas, una sola vez, en «imgd:<huella>»).
   Solo viven en este navegador; la papelera y Drive no las sustituyen. */
const BK_MAX = 10;
const bkList = (id = PJ.cur) => idb('readonly', st => st.get('bk:' + id)).then(L => Array.isArray(L) ? L.filter(c => c && c.k) : []).catch(() => []);
const bkKey = (id, k) => `bkd:${id}:${k}`;
const bkRange = id => IDBKeyRange.bound(`bkd:${id}:`, `bkd:${id}:\uffff`);
async function bkJSON(c, id = PJ.cur) {   // el JSON completo de una copia, con sus imágenes (como el archivo que se guarda)
  const d = await projData(await idb('readonly', st => st.get(bkKey(id, c.k))).catch(() => null));
  if (!d) throw Error('no se encuentra la copia');
  return JSON.stringify(d, null, 2);
}
async function bkPutList(id, L, add) {   // escribe el índice y lo que haga falta: copias nuevas y borrados
  const keep = new Set(L.map(c => c.k).filter(Boolean));
  const ks = await idb('readonly', st => st.getAllKeys(bkRange(id))).catch(() => []);
  await idb('readwrite', st => {
    (add || []).forEach(([k, rec, imgs]) => projPut(st, bkKey(id, k), rec, imgs));
    ks.filter(k => !keep.has(k.slice(`bkd:${id}:`.length))).forEach(k => st.delete(k));
    return st.put(L, 'bk:' + id);
  }).then(() => (add || []).forEach(([, , imgs]) => projSaved(imgs))).catch(() => {});
}
async function bkTake(why, force, id = PJ.cur) {   // la copia se hace del estado que hay al llamar (antes de cualquier await)
  if (!BOOTED || id !== PJ.cur) return; const n = db.papers.length, any = n + db.trash.length + db.sections.length + db.tags.length;
  if (!any && !force) return;
  const [json, imgs] = projWire(db), h = syHash(json), size = dbJSON().length;
  const L = await bkList(id); if (!force && L.length && L[0].h === h) return;   // sin cambios desde la última
  const k = uid(); L.unshift({at: new Date().toISOString(), why, n, size, h, k}); L.length = Math.min(L.length, size > 3e6 ? 4 : BK_MAX);
  await bkPutList(id, L, [[k, {v: 1, json}, imgs]]);
}
const bkDaily = async () => { if (TAB.passive) return; const L = await bkList(); if (!L.length || Date.now() - Date.parse(L[0].at) > 864e5) await bkTake('Automática'); };
/* con la app abierta días seguidos (instalada, o una pestaña que no se cierra), la copia del día se hace al volver a ella o, si está a la vista, cada hora */
document.addEventListener('visibilitychange', () => { if (!document.hidden && BOOTED) bkDaily(); });
setInterval(() => { if (!document.hidden && BOOTED) { bkDaily(); retrDaily(); } }, 36e5);
const bkFmt = c => new Date(c.at).toLocaleString(uiLoc(), {dateStyle: 'medium', timeStyle: 'short'});
async function bkOpen() {
  ctxClose(); const L = await bkList(), kb = x => x < 1024 ? x + ' B' : x < 1048576 ? Math.round(x / 1024) + ' KB' : (x / 1048576).toFixed(1) + ' MB';
  $('#bk').innerHTML = `<div class="dh"><h2>Copias de seguridad · ${esc(pjCur().name)}</h2><div class="dbtn"><button data-onclick="$('#bk').close()">Cerrar ✕</button></div></div>
    <p class="empty">Se guarda una copia cada día que usas la aplicación (las últimas ${BK_MAX}) y antes de restaurar o de sustituirlo todo por lo de Drive. Solo están en este navegador y se borran con el proyecto. Restaurar sustituye papers, notas, secciones, etiquetas y papelera de este proyecto (los ajustes no cambian) y se puede deshacer.</p>
    ${L.length ? L.map((c, i) => `<div class="irow"><span><b>${esc(bkFmt(c))}</b><br><small>${esc(c.why)} · ${nPap(c.n)} · ${kb(c.size)}</small></span><span class="row" style="margin-left:auto;flex-wrap:nowrap"><button class="sm" data-onclick="bkRestore(${i})">Restaurar</button><button class="sm" data-onclick="bkDownload(${i})" title="Descargar esta copia como JSON">⬇</button><button class="sm x" data-onclick="bkDelete(${i})" title="Borrar esta copia">✕</button></span></div>`).join('') : '<p class="empty">Todavía no hay copias.</p>'}
    <div class="row" style="margin-top:12px"><button class="pri" data-onclick="bkNow()">Crear copia ahora</button></div>`;
  if (!$('#bk').open) $('#bk').showModal();
}
async function bkNow() { await bkTake('Manual', true); bkOpen(); }
async function bkDownload(i) { const c = (await bkList())[i]; if (c) download(await bkJSON(c), `${pjCur().name} · copia ${c.at.slice(0, 10)}.json`, 'application/json'); }
async function bkDelete(i) {
  const c = (await bkList())[i]; if (!c || !await askOk(`¿Borrar la copia del ${bkFmt(c)} (${c.n} papers)?`, {ok: 'Borrar copia', danger: true})) return;
  const id = PJ.cur, old = await bkRead(id, c); await bkPutList(id, (await bkList(id)).filter(x => x.k !== c.k)); if ($('#bk').open) await bkOpen();   // antes que el aviso, que va dentro de la ventana
  toast(`Copia del ${bkFmt(c)} borrada.`, old ? [{t: 'Deshacer', fn: () => bkBack(id, c, old)}] : [], 8000);
}
async function bkRead(id, c) {   // lo guardado de una copia, con sus imágenes: [registro, huella → imagen]; null si no se puede leer
  try { const rec = await idb('readonly', st => st.get(bkKey(id, c.k))), imgs = new Map(); if (!rec) return null;
    for (const h of new Set([...String(rec.json).matchAll(/"ref":"([0-9a-f]+)"/g)].map(m => m[1]))) { const v = await idb('readonly', st => st.get('imgd:' + h)); if (typeof v === 'string') imgs.set(h, v); }
    return [rec, imgs]; } catch (e) { return null; }
}
async function bkBack(id, c, [rec, imgs]) {   // «Deshacer»: la copia vuelve a su sitio por fecha (undo() no sirve: las copias no están en db)
  if (!PJ.list.some(p => p.id === id)) return;
  const L = await bkList(id); if (!L.some(x => x.k === c.k)) { L.push(c); L.sort((a, b) => b.at.localeCompare(a.at)); await bkPutList(id, L, [[c.k, rec, imgs]]); }
  if ($('#bk').open) await bkOpen(); toast('Copia recuperada.', [], 2500);
}
async function bkRestore(i) {
  const c = (await bkList())[i]; if (!c) return;
  if (!await askOk(`¿Restaurar la copia del ${bkFmt(c)} (${nPap(c.n)})?\nSe sustituye lo que hay ahora en «${pjCur().name}»; antes se guarda una copia del estado actual y puedes deshacerlo (${db.settings.shortcuts.undo}).`, {ok: 'Restaurar copia', danger: true})) return;
  let d; try { d = JSON.parse(await bkJSON(c)); d.settings = structuredClone(db.settings); d = validate(d); } catch (e) { return say('La copia no es válida: ' + e.message); } finally { syncTypes(db.settings.customTypes); syncStyles(db.settings.customStyles, db.settings.export); }
  await bkTake('Antes de restaurar', true);
  recFlush(); const hist = new Map(db.papers.map(p => [p.id, p.history])); db = d; db.papers.forEach(p => p.history = hist.get(p.id) || []);
  for (const id of [...SEL]) if (!db.papers.some(p => p.id === id)) SEL.delete(id);
  lastRecAt = 0; record(); markDirty(); applySettings(); render(); bkOpen(); toast('Copia restaurada. Lo anterior sigue en las copias y se puede deshacer.', [], 5000);
}

/* ===== Proyectos =====
   Cada proyecto es una biblioteca aparte (papers, notas, secciones, etiquetas y papelera) con su propio archivo JSON, que se llama
   como el proyecto. Los ajustes (nombre de la aplicación, colores, atajos, tipos y estilos propios, plantillas, exportación) son
   comunes: viajan en db.settings y se quedan al cambiar de proyecto (también se guardan en cada JSON, para que el archivo sirva
   solo). En IndexedDB: «projects» (lista y proyecto abierto), «proj:<id>» (copia de trabajo de cada uno, con las imágenes incrustadas aparte en «imgd:<huella>») y «h:<id>» (su archivo).
   El primero es «main»: en Google Drive conserva los nombres de archivo de antes. */
const PJ = {cur: 'main', list: [{id: 'main', name: isEn() ? 'My library' : 'Mi biblioteca', created: ''}], gone: []};   // gone: borrados aquí cuyos archivos de Drive aún hay que borrar
const pjCur = () => PJ.list.find(p => p.id === PJ.cur);
const pjSafe = (n, alt) => String(n).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim() || alt;
const pjFile = n => pjSafe(n, 'papers') + '.json';   // nombre de su archivo JSON
const pjNameFor = f => { const b = String(f || '').split(/[\\/]/).pop().replace(/\.json$/i, '').trim(); return !b ? (isEn() ? 'My library' : 'Mi biblioteca') : b === 'ejemplo_papers' ? (isEn() ? 'Example' : 'Ejemplo') : b.slice(0, 60); };
const pjUnique = (n, skip) => { let o = n, i = 2; while (PJ.list.some(p => p.id !== skip && p.name.toLowerCase() === o.toLowerCase())) o = `${n} (${i++})`; return o; };
const pjSave = () => BOOTED && !TAB.sat ? idb('readwrite', st => st.put({v: 1, cur: PJ.cur, list: PJ.list, gone: PJ.gone}, 'projects')).catch(() => {}) : Promise.resolve();
const pjDrop = id => { const N = syNames(id); return idb('readwrite', st => { ['proj:' + id, 'projbad:' + id, 'h:' + id, 'bk:' + id, 'fav:' + id, 'rec:' + id, 'syncBase' + N.key, 'syncCache' + N.key, 'shHist' + N.key, 'shCache' + N.key].forEach(k => st.delete(k)); st.delete(bkRange(id)); return st.count(); }).catch(() => {}); };
function pjShow() {
  instShow();   // el botón Instalar depende del ajuste de cada proyecto
  const p = pjCur(), i = $('#pjName'); if (!p || !i) return;
  if (document.activeElement !== i) i.value = p.name; i.size = Math.max(6, i.value.length + 1); document.title = p.name + ' · GPaper';
}
const pjIdle = () => new Promise(ok => { const t = () => SY.busy ? setTimeout(t, 100) : ok(); t(); });   // espera a que termine la sincronización en curso
async function pjLeave() {   // antes de cambiar de proyecto: lo pendiente se guarda en su archivo (con autoguardado), se sube a Drive y queda su copia de trabajo
  clearTimeout(timer); if (auto && handle && dirty) await save(false);
  await pjIdle(); PJ.left = syAuto() && (dirty || SY.tm) ? PJ.cur : null;   // no se espera a Drive: se sube en segundo plano al abrir el otro
  clearTimeout(SY.tm); SY.tm = 0; await sessionNow();
  if (VWB.sats.size) { vwBc({t: 'bye', pj: PJ.cur}); VWB.sats.clear(); }   // el visor de otra pestaña pasa a guardar él mismo
}
async function pjLoad(id, text, file, h) {   // abre un proyecto: su copia de trabajo (o el texto de un archivo) con los ajustes comunes
  let r = null, bad = false; if (text == null) try { r = await idb('readonly', st => st.get('proj:' + id)); } catch (e) { bad = true; }
  let d = null; try { d = text != null ? JSON.parse(text) : await projData(r); } catch (e) { bad = true; }
  if (!d || typeof d !== 'object') { d = {version: 1, sections: [], tags: [], papers: [], trash: []}; bad ||= r != null;
    if (text == null) await syBaseSet(syNames(id), null); }   // sin copia de trabajo (o ilegible): lo que se abre no es lo último sincronizado; así Drive no entiende que se han borrado los papers
  if (bad && r != null) await idb('readwrite', st => st.put(r, 'projbad:' + id)).catch(() => {});   // la copia ilegible se aparta, no se pisa
  if (text == null || !d.settings) d.settings = structuredClone(db.settings);
  if ($('#dlg').open) $('#dlg').close();   // el borrador es del proyecto que se deja (antes de llegar aquí ya se ha guardado: edLeave)
  PJ.cur = id; pjShow();
  if (PJ.left && PJ.left !== id) { const l = PJ.left; setTimeout(() => syStoredSoon(l), 50); } PJ.left = null;
  if (!await loadText(JSON.stringify(d), text != null ? file : r && typeof r.path === 'string' ? r.path : null, true))
    await loadText(JSON.stringify({version: 1, sections: [], tags: [], papers: [], trash: [], settings: db.settings}), null, true);
  handle = h || null; FM_ASK = false; if (text == null) { dirty = !!(r && r.dirty); try { if (FSA) handle = await idb('readonly', st => st.get('h:' + id)) || null; } catch (e) {} }
  if (auto) { try { auto = !!handle && await handle.requestPermission({mode: 'readwrite'}) === 'granted'; } catch (e) { auto = false; } }   // el autoguardado sigue en el archivo de este proyecto
  if (!syOn()) $('#auto').checked = auto;
  if (h) rememberHandle(); hdr();
  if (bad) toast('No se pudo leer la copia de trabajo de este proyecto en este navegador. Se abre vacío' + (syOn() ? ' y se vuelve a traer de Google Drive.' : ': abre su archivo JSON o restaura una copia de seguridad.'), [], 0); else await sessionNow();
  if (text != null) syLoaded(); else if (syAuto()) sySoon(300);
  bkDaily(); favLoad(); tabHello();
}
async function pjOpen(id) {   // cambiar de proyecto (menú ▾ de la cabecera)
  ctxClose(); const p = PJ.list.find(x => x.id === id); if (!p || id === PJ.cur) return;
  if (p.remote && !syOn()) return toast('Este proyecto está en Google Drive: conecta 🔄 para abrirlo.');
  if (!edLeave()) return;
  await pjLeave(); await SY_BG.get(id); await pjLoad(id);   // si aún se estaba subiendo, se espera a que acabe
  toast(`Proyecto «${p.name}»${p.remote ? ': descargando de Google Drive…' : ''}`, [], 2500);
}
async function pjNew() {
  ctxClose(); if (!edLeave()) return; await pjLeave();
  const id = uid(); PJ.list.push({id, name: pjUnique('Proyecto nuevo'), created: new Date().toISOString()});
  await pjLoad(id); pjEdit();
}
function pjEdit() { const i = $('#pjName'); i.focus(); i.select(); }
async function pjOpenFile(text, name, h) {   // un archivo JSON se abre como proyecto: el suyo si ya lo es; si no, uno nuevo con el nombre del archivo
  try { validate(JSON.parse(text)); } catch (e) { say('Archivo no válido (se mantienen los datos actuales): ' + e.message); return false; }
  finally { syncTypes(db.settings.customTypes); syncStyles(db.settings.customStyles, db.settings.export); }   // validate() cambia los tipos y estilos globales
  if (!edLeave()) return false;
  const d = JSON.parse(text), ex = PJ.list.length === 1 && path === 'ejemplo_papers.json' && !dirty;   // solo está el ejemplo sin tocar: el archivo ocupa su lugar, con sus ajustes
  let id = ex ? PJ.cur : null;
  if (!id) for (const p of PJ.list) {
    if (h) { const k = await idb('readonly', st => st.get('h:' + p.id)).catch(() => null); if (k && await k.isSameEntry(h).catch(() => false)) { id = p.id; break; } }
    else if (p.id === PJ.cur ? path === name : p.file === name) { id = p.id; break; }
  }
  const p = PJ.list.find(x => x.id === id);
  if (p && !ex && (p.id === PJ.cur ? dirty : p.dirty) && !await askOk(`El proyecto «${p.name}» tiene cambios sin guardar. ¿Descartarlos y cargar el archivo?`)) return false;
  if (!ex) {   // ajustes comunes; del archivo solo se añaden los tipos, estilos y plantillas que no estén (los pueden usar sus papers)
    const o = structuredClone(db.settings);
    for (const k of ['customTypes', 'customStyles', 'templates']) { const have = new Set(o[k].map(x => x.id)); for (const x of Array.isArray(d.settings?.[k]) ? d.settings[k] : []) if (x && x.id && !have.has(x.id)) o[k].push(x); }
    d.settings = o;
  }
  if (id !== PJ.cur) await pjLeave();
  if (!id) { id = uid(); PJ.list.push({id, name: pjUnique(pjNameFor(name)), created: new Date().toISOString()}); }
  else if (ex) pjCur().name = pjUnique(pjNameFor(name), id);
  await pjLoad(id, JSON.stringify(d), name, h); if (h) await fmSet(h, text);
  return true;
}
async function pjRename(v) {   // el nombre se escribe en la cabecera; el archivo JSON pasa a llamarse igual
  const p = pjCur(), n = v.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!n || n === p.name) return pjShow();
  p.name = pjUnique(n, p.id); pjShow(); pjSave(); sessionSoon(); if (syAuto()) sySoon();
  if (!path || path === pjFile(p.name)) return;
  if (!FSA) { path = pjFile(p.name); return hdr(); }   // sin acceso directo a archivos, la próxima descarga ya sale con el nombre nuevo
  if (handle && handle.move) try { if (await handle.requestPermission({mode: 'readwrite'}) === 'granted') { await handle.move(pjFile(p.name)); path = handle.name; rememberHandle(); hdr(); sessionSoon(); return; } } catch (e) {}
  if (handle) { toast(`El archivo «${path}» se queda como estaba: al guardar se creará «${pjFile(p.name)}».`, [], 6000); handle = null; idb('readwrite', st => st.delete('h:' + p.id)).catch(() => {}); }
  path = null; hdr(); sessionSoon();
}
async function pjDel() {
  ctxClose(); const p = pjCur();
  if (PJ.list.length < 2) return say('Es el único proyecto: crea otro antes de borrar este.');
  if (p.sh) { if (!await shLeave(p)) return; }   // compartido: quien lo creó borra también su archivo; quien se unió, sale (js/compartir.js)
  else if (!await askOk(`¿Borrar el proyecto «${p.name}» de este navegador${syOn() ? ' y de tu Google Drive' : ''}?\nSus papers, notas, secciones y etiquetas desaparecen de la aplicación.${path ? `\nTu archivo «${path}» no se toca.` : '\nNo tiene archivo JSON: si quieres conservarlo, antes pulsa «Guardar como».'}`, {ok: 'Borrar proyecto', danger: true})) return;
  clearTimeout(timer); await pjIdle(); clearTimeout(SY.tm); SY.tm = 0;
  const id = p.id; PJ.list = PJ.list.filter(x => x.id !== id); PJ.gone.push(id);
  await pjLoad(PJ.list[0].id); await pjDrop(id); pjSave(); pdfGc(); if (syAuto()) sySoon(300);
  toast(p.sh && !p.shOwn ? `Has salido de «${p.name}».` : `Proyecto «${p.name}» borrado.`, [], 4000);
}
async function pjGone(id) {   // otro dispositivo borró el proyecto abierto
  const p = PJ.list.find(x => x.id === id); if (!p || PJ.cur !== id) return;
  PJ.list = PJ.list.filter(x => x.id !== id); await pjLoad(PJ.list[0].id); await pjDrop(id); pjSave(); pdfGc();
  toast(`El proyecto «${p.name}» se borró en otro dispositivo. Ahora estás en «${pjCur().name}».`, [], 8000);
}
function pjMenu(e) {
  e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(), L = [...PJ.list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  ctxShow({preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4}, '<div class="ctxh">Proyectos</div>'
    + L.map(p => `<button class="pji" data-onclick="pjOpen('${p.id}')">${tick(p.id === PJ.cur)}${esc(p.name)} <small>${p.sh ? (p.shRo ? '🤝 solo lectura · ' : '🤝 compartido · ') : ''}${p.remote ? '☁ en Google Drive' : (p.id === PJ.cur ? db.papers.length : p.n || 0) + ' papers'}</small></button>`).join('')
    + '<hr><button data-onclick="pjNew()">＋ Nuevo proyecto</button><button data-onclick="ctxClose();doOpen()">📂 Abrir un JSON como proyecto…</button><button data-onclick="ctxClose();pjEdit()">✏️ Cambiar el nombre</button>'
    + (syAvail() && shTry() ? `<button data-onclick="shShare()">🤝 ${pjCur()?.sh ? 'Compartido: personas y enlace…' : 'Compartir este proyecto…'}</button><button data-onclick="shJoinDlg('')">📥 Unirse a un proyecto compartido…</button><button data-onclick="shOrphans()">🧹 Archivos compartidos sin usar…</button>` : '') + (handle ? `<button data-onclick="pjReload()" title="Vuelve a leer «${esc(path || '')}» del disco (descarta lo que no hayas guardado)">↻ Volver a leer «${esc(path || '')}»</button>` : '') + (() => { const n = [...SEL].filter(id => db.papers.some(p => p.id === id)).length; return `<button data-onclick="ctxClose();psOpen()" title="${n ? 'Copiar o mover los papers seleccionados a otro de tus proyectos' : 'Primero marca papers con su casilla «Seleccionar»'}">📦 Copiar o mover ${n ? n + ' seleccionado' + (n === 1 ? '' : 's') : 'los seleccionados'} a otro proyecto…</button>`; })() + `<button data-onclick="ctxClose();dpOpen()">🧬 Buscar duplicados…</button><button data-onclick="bkOpen()">🛟 Copias de seguridad…</button><button class="danger" data-onclick="pjDel()">${pjCur()?.sh && !pjCur().shOwn ? '🚪 Salir de este proyecto compartido…' : '🗑 Borrar este proyecto…'}</button>`);
}
/* ===== Varias pestañas =====
   Dos pestañas con el mismo proyecto escribirían la misma copia de trabajo y el mismo archivo, y ganaría la última sin avisar.
   Cada pestaña dice qué proyecto abre (BroadcastChannel «gpapers»); si otra ya lo tiene, esta queda en pausa (sin guardar ni sincronizar)
   con un aviso y «Usar en esta pestaña»: la otra guarda lo pendiente, se pone en pausa y esta recarga con lo último. */
const TAB = {id: uid(), at: 0, passive: false, bc: 'BroadcastChannel' in window ? new BroadcastChannel('gpapers') : null, wait: null};
const tabSend = (t, x = {}) => { try { TAB.bc?.postMessage({t, from: TAB.id, proj: PJ.cur, ...x}); } catch (e) {} };
const tabHello = () => { if (!TAB.passive) { TAB.at = Date.now(); tabSend('hi', {at: TAB.at}); } };   // at: cuándo abrió el proyecto (si dos lo abren a la vez, se queda el primero)
function tabPause(by) {   // esta pestaña deja de escribir: el proyecto se usa en otra
  TAB.passive = true; clearTimeout(timer); clearTimeout(tSes); clearTimeout(SY.tm); SY.tm = 0;
  let o = $('#tabLock'); if (!o) { o = document.createElement('div'); o.id = 'tabLock'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true'); document.body.appendChild(o); }
  o.innerHTML = `<div class="tlb"><h2>Proyecto abierto en otra pestaña</h2><p>«${esc(pjCur()?.name || '')}» ${by ? 'se está usando' : 'ya está abierto'} en otra pestaña de este navegador. Para no pisar los cambios de una con los de la otra, esta pestaña queda en pausa: no guarda ni sincroniza.</p>`
    + `<div class="row"><button class="pri" data-onclick="tabTake()">Usar en esta pestaña</button></div><small>La otra pestaña guardará lo pendiente y quedará en pausa. También puedes cerrar esta.</small></div>`;
  o.hidden = false; o.querySelector('button').focus();
}
function tabTake() {   // pide el proyecto a la otra pestaña y recarga con lo que ella haya guardado (si no contesta, se recarga igual)
  const go = () => { clearTimeout(TAB.wait); RELOADING = true; location.reload(); };
  TAB.wait = setTimeout(go, 2000); TAB.go = go; tabSend('take');
}
if (TAB.bc) TAB.bc.onmessage = async ({data: m}) => {
  if (!m || m.from === TAB.id || !BOOTED) return;
  if (m.t === 'given' && m.to === TAB.id) return TAB.go?.();
  if (m.proj !== PJ.cur) return;
  if (m.t === 'hi' && TAB.wasSat && !TAB.passive) { await sessionNow(); return vwSatYield(); }   // vuelve la pestaña principal: el visor aparte le deja el proyecto
  if (m.t === 'hi' && !TAB.passive) { if (TAB.at < m.at || TAB.at === m.at && TAB.id < m.from) tabSend('here', {to: m.from}); else tabPause(false); }
  else if (m.t === 'here' && m.to === TAB.id && !TAB.passive) tabPause(false);
  else if (m.t === 'take' && !TAB.passive) {
    try { clearTimeout(timer); if (auto && handle && dirty) await saveAuto(); await sessionNow(); uiNow(); } catch (e) {}
    tabPause(true); tabSend('given', {to: m.from});
  }
};
document.addEventListener('keydown', e => { if (TAB.passive && !TAB.sat && !e.target.closest?.('#tabLock')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // en pausa, los atajos no cambian nada

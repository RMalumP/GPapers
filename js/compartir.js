'use strict';
/* ===== Proyectos compartidos con otras cuentas de Google (v40.66) =====
   Un proyecto compartido vive en UN archivo JSON del Drive normal de quien lo comparte (carpeta «GPapers», «<nombre> (GPapers).json»),
   no en la carpeta oculta: esa no se puede compartir. Lo comparte con otras cuentas (editor o lector) y cada una se une eligiéndolo una vez en
   el selector de Google (Picker). Así basta el permiso drive.file (no sensible): la app solo ve lo que ella crea o lo que cada persona elige.
   Un solo archivo a propósito: con drive.file, un archivo nuevo que crease otra persona no se vería sin volver a elegirlo.
   Sincronizar es la vuelta de siempre (js/drive.js → syOnce) con la fusión a tres bandas; solo cambia de dónde viene y adónde va:
   - Cada escritura lleva «rev» (su identificador) y «hist» (las rev anteriores, la más reciente primero). Este dispositivo recuerda las últimas
     versiones que sincronizó («shHist:<id>» en IndexedDB: rev, datos y nombre).
   - La base de la fusión es la más reciente de esas que está en la historia de lo que llega. Si dos personas escriben a la vez y la segunda pisa a
     la primera, la primera ve que su rev no está en la historia y fusiona contra la versión de la que partieron las dos: no se pierde nada.
   - Justo antes de escribir se comprueba que el archivo no ha cambiado desde que se leyó; si cambió, otra vuelta enseguida.
   - Lo personal no viaja: las estadísticas de lectura (readLog), la bandeja de PDF (inbox) ni los ajustes, salvo los tipos y estilos propios que
     usan los papers. Los PDF enlazados siguen siendo de cada persona (su carpeta oculta).
   - Con permiso de lector se descarga y no se sube nada: un cambio hecho aquí lo sustituye lo del archivo.
   En la lista de proyectos (y en el índice gpapers-projects.json) el proyecto lleva «sh»: el id del archivo compartido. */
const SH_HIST = 6, SH_REVS = 40;   // versiones recordadas aquí · rev guardadas en el archivo
const SH_MIME = 'application/json';
const shId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(v) ? v : '';   // id de un archivo o permiso de Drive: solo eso llega a un data-on (un enlace ajeno no puede colar nada)
const shOf = id => { const p = PJ.list.find(x => x.id === id); return p && p.sh || null; };   // id del archivo compartido del proyecto (o null)
const shP = id => PJ.list.find(x => x.id === id && x.sh);
const shOk = j => syOk(j) && j.kind === 'shared' && j.db && typeof j.db === 'object' && typeof j.pid === 'string' && /^[a-z0-9]+$/.test(j.pid);
const shFile = n => `${String(n).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim() || 'Proyecto'} (GPapers).json`;   // nombre del archivo en Drive
const shRev = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const shLink = fid => location.href.split('#')[0].split('?')[0] + '#gpshare=' + encodeURIComponent(fid);   // enlace de invitación
const shDriveUrl = fid => 'https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/view';
const shHistGet = id => idb('readonly', st => st.get('shHist:' + id)).then(h => Array.isArray(h) ? h : []).catch(() => []);
const shHistSet = (id, h) => idb('readwrite', st => st.put(h.slice(0, SH_HIST), 'shHist:' + id)).catch(() => {});
async function shHistPush(id, e) { const h = await shHistGet(id); if (h[0]?.rev === e.rev) h[0] = e; else h.unshift(e); await shHistSet(id, h); }
async function shMeta(tok, fid) {
  return (await syDrive(tok, `/drive/v3/files/${encodeURIComponent(fid)}?supportsAllDrives=true&fields=id,name,version,md5Checksum,modifiedTime,size,trashed,ownedByMe,capabilities(canEdit,canShare)`)).json();
}
/* Lo que hay en Drive: el archivo (de la copia descargada si no ha cambiado) con las imágenes como huellas (ver syTokS en js/drive.js).
   lost: ya no existe o esta cuenta ha perdido el acceso. */
async function shRemote(tok, id, fid) {
  let meta; try { meta = await shMeta(tok, fid); } catch (e) { if (e.estado === 404) return {lost: true, id, fid}; throw e; }
  if (meta.trashed) return {lost: true, id, fid};
  const ver = syVer(meta), c = id ? await idb('readonly', st => st.get('shCache:' + id)).catch(() => null) : null;
  let j = c && c.ver === ver ? c.j : null;
  if (!j) { j = await syGet(tok, fid); if (!shOk(j)) throw Error('formato'); if (id) await idb('readwrite', st => st.put({ver, j}, 'shCache:' + id)).catch(() => {}); }
  const can = meta.capabilities || {};
  return {sh: true, id: id || j.pid, fid, meta, ver, j, rev: j.rev || '', hist: Array.isArray(j.hist) ? j.hist : [], name: typeof j.name === 'string' ? j.name : '', w: syTokIn(structuredClone(j.db)),
    ro: can.canEdit === false, own: !!meta.ownedByMe, share: can.canShare !== false};
}
function shSet(L, R) {   // ajustes: los de aquí, con los tipos y estilos propios que traiga el archivo (los pueden usar sus papers)
  const o = structuredClone(L || {});
  for (const k of ['customTypes', 'customStyles']) { const a = Array.isArray(o[k]) ? o[k] : [], have = new Set(a.map(x => x && x.id)); for (const x of Array.isArray(R?.[k]) ? R[k] : []) if (x && x.id && !have.has(x.id)) a.push(x); o[k] = a; }
  return o;
}
function shPrep(w, local) {   // lo que llega del archivo, con lo personal de este dispositivo (así la fusión no lo toca)
  w.settings = shSet(local.settings, w.settings);
  for (const k of ['readLog', 'inbox']) if (local[k] !== undefined) w[k] = structuredClone(local[k]); else delete w[k];
  return w;
}
const shSame = (m, R) => syS(shWire(m)) === syS(R.j.db);   // ¿lo fusionado es ya lo que hay en el archivo?
function shWire(m) {   // lo que se escribe en el archivo: sin lo personal y con las imágenes enteras
  const d = syUntok(structuredClone(m)); delete d.readLog; delete d.inbox;
  const s = d.settings || {}; d.settings = {customTypes: s.customTypes || [], customStyles: s.customStyles || []};
  return d;
}
async function shBase(id, R) {   // base de la fusión: la última versión de aquí que conoce el archivo (undefined: sin historia aquí; null: ninguna en común)
  const h = await shHistGet(id); if (!h.length) return undefined;
  const e = h.find(x => x.rev === R.rev || R.hist.includes(x.rev));
  return e ? {d: e.d, name: e.name} : null;
}
async function shUpload(tok, fid, body, name, parent) {   // sin fid: lo crea (en la carpeta parent); name: también cambia el nombre del archivo
  const meta = fid ? (name ? {name} : {}) : {name, parents: [parent], mimeType: SH_MIME, description: 'Proyecto compartido de GPapers. Ábrelo desde la aplicación; no lo edites a mano.'};
  const r = await syDrive(tok, `/upload/drive/v3/files${fid ? '/' + encodeURIComponent(fid) : ''}?uploadType=resumable&supportsAllDrives=true&fields=id,md5Checksum,modifiedTime,size,version`, {method: fid ? 'PATCH' : 'POST',
    headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': SH_MIME}, body: JSON.stringify(meta)});
  const loc = r.headers.get('Location'); if (!loc) throw Error('reanudable');
  const u = await fetch(loc, {method: 'PUT', headers: {'Content-Type': SH_MIME}, body, cache: 'no-store'});
  if (!u.ok) throw await syHttpErr(u);
  return u.json();
}
/* Escribe el resultado de la fusión. false: el archivo cambió desde que se leyó (no se escribe; la próxima vuelta vuelve a fusionar). */
async function shWrite(tok, R, m, name) {
  const now = await shMeta(tok, R.fid); if (syVer(now) !== R.ver) return false;
  const rev = shRev(), j = {app: 'gpapers', v: 2, kind: 'shared', pid: R.id, name, at: new Date().toISOString(), rev, hist: [R.rev, ...R.hist].filter(Boolean).slice(0, SH_REVS), db: shWire(m)};
  const f = await shUpload(tok, R.fid, JSON.stringify(j), shFile(name) !== R.meta.name ? shFile(name) : null);
  await idb('readwrite', st => st.put({ver: syVer(f), j}, 'shCache:' + R.id)).catch(() => {});
  await shHistPush(R.id, {rev, d: m, name});
  return true;
}
/* Nombre: si solo lo cambió el archivo, se usa el del archivo; si lo cambiaste aquí, el de aquí (y se escribe). */
function shName(p, R, base) { if (R.name && p.name === (base?.name ?? p.name) && R.name !== p.name) { p.name = pjUnique(R.name, p.id); if (p.id === PJ.cur) pjShow(); return true; } return false; }
/* ---- Proyecto que no está abierto (al cambiar de proyecto, sus cambios se suben en segundo plano: ver syStored) ---- */
async function shStored(id) {
  const p = shP(id); if (!p || p.shLost || PJ.cur === id) return;
  const rec = await idb('readonly', st => st.get('proj:' + id)).catch(() => null); if (!rec) return;
  const h = await shHistGet(id); if (!h.length) return;
  const d = await projData(rec).catch(() => null); if (!d || PJ.cur === id) return;
  const local = JSON.parse(syTokS(d)), localS = syNormS(local);
  if (localS === syS(h[0].d) && p.name === h[0].name) return;   // nada que subir
  const tok = await syToken(false), R = await shRemote(tok, id, p.sh); if (R.lost || R.ro || PJ.cur === id) return;
  const base = await shBase(id, R), remoteS = syNormS(shPrep(R.w, local));
  shName(p, R, base);
  const mS = syNormS(syMerge(local, JSON.parse(remoteS), base ? base.d : null)), m = JSON.parse(mS);
  if (shSame(m, R) && p.name === R.name) await shHistPush(id, {rev: R.rev, d: m, name: p.name});   // ya estaba todo en el archivo
  else if (!await shWrite(tok, R, m, p.name)) return;
  if (PJ.cur === id) return;
  await syBaseSet(syNames(id), m);
  const now = await idb('readonly', st => st.get('proj:' + id)).catch(() => null); if (!now || now.at !== rec.at) return;
  const [json, add] = projWire(syUntok(structuredClone(m)));
  await idb('readwrite', st => projPut(st, 'proj:' + id, {...rec, dirty: false, at: new Date().toISOString(), json}, add)).then(() => projSaved(add)).catch(() => {});
  Object.assign(p, {n: m.papers.length, dirty: false}); pjSave();
}
/* ---- El archivo ya no está (lo borraron o te quitaron el acceso) ---- */
function shLostAsk(id) {
  const p = shP(id); if (!p || p.shWarned) return; p.shWarned = true;
  toast(`El proyecto compartido «${p.name}» ya no está disponible en Google Drive: lo borraron o te quitaron el acceso. Tus datos siguen aquí.`,
    [{t: 'Quedarme con una copia personal', fn: () => shUnlink(id)}, {t: 'Volver a elegirlo', fn: () => shJoinDlg()}], 0, 'sh');
}
function shScopeAsk(id) {   // en este dispositivo aún no se ha dado el permiso de la carpeta «GPapers» (drive.file)
  const p = shP(id); if (!p || SY.shAsked) return; SY.shAsked = true;
  toast(`«${p.name}» es un proyecto compartido: para sincronizarlo en este dispositivo, Google tiene que dar a la app permiso para la carpeta «GPapers» (solo ve lo que ella crea y lo que tú eliges).`,
    [{t: 'Dar permiso', fn: () => syGrantFile().then(() => { if (syP().fileScope && syAuto()) sySoon(300); })}], 0, 'sh');
}
async function shUnlink(id) {   // el proyecto deja de ser compartido: se queda como proyecto personal con lo que hay aquí
  const p = shP(id); if (!p) return; p.sh = ''; delete p.shLost;   // '' (no borrado): así el índice lo quita también en tus otros dispositivos (ver syIdxApply)
  delete p.shWarned; delete p.shRo; delete p.shOwn;
  await idb('readwrite', st => { st.delete('shHist:' + id); st.delete('shCache:' + id); return st.count(); }).catch(() => {});
  await syBaseSet(syNames(id), null); pjSave(); pjShow(); if (syAuto()) sySoon(300);
  toast(`«${p.name}» es ahora un proyecto personal (solo tuyo).`, [], 5000);
}

/* ---- Requisitos: Google Drive conectado y el permiso de la carpeta «GPapers» (drive.file) ---- */
const SH_PEND = 'gp-sh-pend';   // lo que se estaba haciendo al ir a la página de permiso de Google (con servidor de sesión se sale de la app)
const shPend = v => { try { if (v) localStorage.setItem(SH_PEND, JSON.stringify(v)); else localStorage.removeItem(SH_PEND); } catch (e) {} };
const shPendGet = () => { try { return JSON.parse(localStorage.getItem(SH_PEND)); } catch (e) { return null; } };
async function shReady(pend) {   // true si ya se puede; si no, pide lo que falta (y recuerda qué se iba a hacer)
  if (!syAvail()) { say('Compartir proyectos necesita abrir la aplicación desde su web (no desde un archivo en el ordenador).'); return false; }
  if (!syOn()) { shPend(pend); syIntro(); return false; }
  if (!syP().fileScope) {
    shPend(pend);
    if (!await askOk('Para compartir proyectos, Google te pedirá permiso para que la app use la carpeta «GPapers» de tu Drive.\nSolo verá los archivos que ella crea y los que tú elijas; nada más de tu Drive.', {ok: 'Dar permiso'})) { shPend(null); return false; }
    await syGrantFile(); if (!syP().fileScope) return false;   // con servidor de sesión se va a la página de Google y se vuelve con shResume
    shPend(null);
  }
  return true;
}
function shResume() {   // al volver de dar permiso (o al abrir un enlace de invitación): sigue con lo que se estaba haciendo
  const a = shPendGet(); if (!a || !syOn()) return; shPend(null);
  if (a.act === 'share') { if (PJ.list.some(p => p.id === a.id)) (a.id === PJ.cur ? shShare() : pjOpen(a.id).then(shShare)); }
  else if (a.act === 'join') shJoinDlg(a.fid || '');
}
/* ---- En pruebas (v40.66): compartir solo se ve tras abrir la app con #prueba1 (se recuerda en este navegador; #sinprueba lo quita),
   con un enlace de invitación o si ya tienes un proyecto compartido. Para los demás la app no cambia. ---- */
const SH_TRY = 'gp-prueba1';
const shTry = () => { try { if (localStorage.getItem(SH_TRY) === '1') return true; } catch (e) {} return PJ.list.some(p => p.sh); };
const shTrySet = on => { try { if (on) localStorage.setItem(SH_TRY, '1'); else localStorage.removeItem(SH_TRY); } catch (e) {} };
function shBoot() {   // al abrir la app: #prueba1 / #sinprueba, enlace de invitación (#gpshare=<archivo>) o algo pendiente de antes de ir a Google
  const it = /(?:^#|&)(sinitem|conitem)(?:&|$)/.exec(location.hash);   // en pruebas: no pedir (o volver a pedir) drive.item en este navegador
  if (it) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} sySet(it[1] === 'sinitem' ? {itemNo: true, itemScope: false} : {itemNo: false});
    toast(it[1] === 'sinitem' ? 'La app ya no pedirá ni usará drive.item en este navegador. Si Google ya lo dio, quítalo en tu cuenta de Google (Seguridad → Conexiones con terceros → GPapers) y vuelve a conectar.' : 'La app volverá a pedir drive.item la próxima vez que pidas el permiso de la carpeta «GPapers».', [], 12000); }
  const t = /(?:^#|&)(prueba1|sinprueba)(?:&|$)/.exec(location.hash);
  if (t) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} shTrySet(t[1] === 'prueba1');
    toast(t[1] === 'prueba1' ? 'Modo de prueba activado en este navegador: ya puedes compartir proyectos (▾ junto al nombre del proyecto).' : 'Modo de prueba desactivado en este navegador.', [], 6000); }
  const m = /(?:^#|&)gpshare=([^&]+)/.exec(location.hash);
  if (m) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} let fid = ''; try { fid = shId(decodeURIComponent(m[1])); } catch (e) {} if (!fid) return;
    const p = PJ.list.find(x => x.sh === fid); if (p) return p.id === PJ.cur ? toast(`Ya estás en «${p.name}».`, [], 3000) : pjOpen(p.id);
    shTrySet(true); return shJoinDlg(fid); }   // te han invitado: la función queda visible
  if (syOn() && syP().fileScope) shResume();
}

/* ---- Compartir el proyecto abierto ---- */
async function shShare() {
  ctxClose(); const p = pjCur(); if (!p) return;
  if (p.sh) return shDlg();
  if (TAB.passive) return;
  if (!await shReady({act: 'share', id: p.id})) return;
  const copy = p.id === 'main' && shMainCopy();
  if (copy) { if (copy.id !== PJ.cur) await pjOpen(copy.id); toast(`«${p.name}» ya tiene su copia compartida: «${copy.name}». Para darle acceso a más personas, compártela a ella.`, [], 6000); return shDlg(); }
  const main = p.id === 'main';   // el primero conserva sus archivos de siempre en la carpeta oculta (las versiones anteriores lo leen): se comparte una copia
  if (!await askOk(main
    ? `Se creará una copia compartida de «${p.name}» como proyecto nuevo y un archivo en la carpeta «GPapers» de tu Google Drive. «${p.name}» sigue siendo solo tuyo.\nDespués eliges con quién compartirlo.`
    : `«${p.name}» pasará a guardarse en un archivo de la carpeta «GPapers» de tu Google Drive, para compartirlo con otras cuentas de Google.\nTodo sigue igual para ti: el proyecto se sincroniza solo, como ahora. Después eliges con quién compartirlo.`, {ok: 'Compartir'})) return;
  clearTimeout(timer); await pjIdle(); clearTimeout(SY.tm); SY.tm = 0; SY.busy = true; syIcon();
  let paso = 'acceso';   // en qué paso falla (va en el aviso de error)
  try {
    const tok = await syToken(true); paso = 'carpeta'; const folder = await syVisSub(tok, VIS_SHARED); paso = 'archivo';
    const id = main ? uid() : p.id, name = main ? pjUnique(p.name + (isEn() ? ' (shared)' : ' (compartido)')) : p.name;
    const m = JSON.parse(syNormS(JSON.parse(syTokS(db)))), rev = shRev();
    const j = {app: 'gpapers', v: 2, kind: 'shared', pid: id, name, at: new Date().toISOString(), rev, hist: [], db: shWire(m)};
    const f = await shUpload(tok, null, JSON.stringify(j), shFile(name), folder);
    paso = 'guardar'; await idb('readwrite', st => st.put({ver: syVer(f), j}, 'shCache:' + id)).catch(() => {});
    await shHistSet(id, [{rev, d: m, name}]);
    if (main) {   // la copia: un proyecto nuevo con lo mismo
      const [json, add] = projWire(syUntok(structuredClone(m)));
      await idb('readwrite', st => projPut(st, 'proj:' + id, {v: 1, dirty: false, at: new Date().toISOString(), json}, add)).then(() => projSaved(add)).catch(() => {});
      PJ.list.push({id, name, created: new Date().toISOString(), sh: f.id, shOwn: true, shFrom: 'main', n: m.papers.length});
      await syBaseSet(syNames(id), m);
    } else {
      Object.assign(p, {sh: f.id, shOwn: true}); await syBaseSet(syNames(id), m);
      const N = syNames(id);   // su copia en la carpeta oculta ya no hace falta (los PDF se quedan: siguen siendo tuyos)
      syLsFor(tok, N).then(L => syPool(L.filter(x => x.name === N.snap || x.name.startsWith(N.d) || x.name.startsWith(N.img)), x => syDel(tok, x.id))).catch(() => {});
      await idb('readwrite', st => { st.delete('syncCache' + N.key); return st.count(); }).catch(() => {});
    }
    pjSave(); SY.busy = false;
    if (main) { await pjLeave(); await pjLoad(id); }
    if (syAuto()) sySoon(500);
    shDlg();
  } catch (e) { SY.busy = false; say(`No se pudo compartir el proyecto (paso: ${paso}${syP().itemScope ? ', con drive.item' : ''}). ` + syErr(e)); }
  finally { SY.busy = false; syIcon(); }
}
/* ---- Personas con acceso (lo que da Google Drive) ---- */
const SH_ROLES = {owner: 'Propietario', organizer: 'Propietario', fileOrganizer: 'Editor', writer: 'Editor', commenter: 'Lector', reader: 'Lector'};
async function shPeople(tok, fid) { return ((await (await syDrive(tok, `/drive/v3/files/${encodeURIComponent(fid)}/permissions?supportsAllDrives=true&fields=permissions(id,type,role,emailAddress,displayName)`)).json()).permissions || []); }
// la copia compartida de «Mi biblioteca» que ya tienes (las de antes de v40.74, sin shFrom: por el nombre)
const shMainCopy = () => { const mn = PJ.list.find(p => p.id === 'main')?.name || ''; return PJ.list.find(p => p.sh && p.shFrom === 'main')
  || PJ.list.find(p => p.sh && p.shOwn && mn && [' (compartido)', ' (shared)'].some(t => p.name === mn + t || p.name.startsWith(mn + t + ' ('))); };

/* ---- Punto 2 (v40.74): archivos de proyectos compartidos que creaste y que ya no son de ningún proyecto de tu lista (compartiste varias veces,
   saliste…). Se ven con quién están compartidos y se borran a mano: Google no dice si alguien se unió, así que no se borra nada solo. ---- */
async function shOrphans() {
  ctxClose(); const d = $('#sh');
  const head = `<div class="dh"><h2>🧹 Archivos compartidos sin usar</h2><div class="dbtn"><button data-onclick="$('#sh').close()">Cerrar ✕</button></div></div>`;
  d.innerHTML = head + '<p class="empty">Un momento…</p>'; if (!d.open) d.showModal();
  let L = [];
  try {
    const tok = await syToken(false), used = new Set(PJ.list.map(p => p.sh).filter(Boolean));
    const q = `mimeType='${SH_MIME}' and 'me' in owners and trashed=false`;   // con drive.file solo salen los que creó la app (o elegiste); «name contains» solo mira el principio de las palabras
    const j = await (await syDrive(tok, '/drive/v3/files?pageSize=200&supportsAllDrives=true&fields=files(id,name,modifiedTime,permissions(emailAddress,role,type))&q=' + encodeURIComponent(q))).json();
    L = (j.files || []).filter(f => shId(f.id) && !used.has(f.id) && / \(GPapers\)\.json$/.test(f.name || ''));
  } catch (e) { d.innerHTML = head + `<p>${esc(syErr(e))}</p>`; return; }
  if (!d.open) return;
  const who = f => { const o = (f.permissions || []).filter(x => x.role !== 'owner').map(x => x.emailAddress || (x.type === 'anyone' ? 'cualquiera con el enlace' : x.type)); return o.length ? 'Compartido con ' + o.join(', ') : 'Sin compartir con nadie'; };
  d.innerHTML = head + (L.length
    ? `<p class="sytx">Estos archivos de tu carpeta «GPapers» son de proyectos compartidos que ya no están en tu lista. Si nadie los usa, puedes borrarlos. Quien se hubiera unido se queda con una copia personal.</p>
       <ul class="shpl">${L.map(f => `<li><span>${esc(f.name)}</span><small>${esc(who(f))} · ${esc(new Date(f.modifiedTime).toLocaleDateString('es-ES'))}</small><button class="danger" data-onclick="shOrphanDel('${f.id}')">Borrar</button></li>`).join('')}</ul>`
    : '<p class="empty">No hay archivos compartidos sin usar.</p>');
}
async function shOrphanDel(fid) {
  fid = shId(fid); if (!fid || !await askOk('¿Borrar este archivo de tu Google Drive? Si alguien se había unido, se quedará con una copia personal de lo que tenga.', {ok: 'Borrar', danger: true})) return;
  try { const tok = await syToken(false); await syDrive(tok, '/drive/v3/files/' + encodeURIComponent(fid) + '?supportsAllDrives=true', {method: 'DELETE'}); toast('Archivo borrado.', [], 2500); }
  catch (e) { if (e.estado !== 404) return say(syErr(e)); }
  shOrphans();
}
async function shDlg() {
  ctxClose(); const p = pjCur(); if (!p || !p.sh) return;
  const d = $('#sh'), fid = p.sh, link = shLink(fid);
  const head = `<div class="dh"><h2>🤝 Proyecto compartido</h2><div class="dbtn"><button data-onclick="$('#sh').close()">Cerrar ✕</button></div></div>`;
  d.innerHTML = head + '<p class="empty">Un momento…</p>'; if (!d.open) d.showModal();
  let people = [], err = '';
  try { const tok = await syToken(false); people = await shPeople(tok, fid); } catch (e) { err = e.estado === 403 ? 'Solo quien puede compartir el archivo ve aquí la lista de personas.' : syErr(e); }
  if (!d.open || pjCur() !== p) return;
  const can = p.shOwn || !p.shRo && !err;
  d.innerHTML = head + `<p>${esc(p.shOwn ? `«${p.name}» se guarda en el archivo «${shFile(p.name)}» de la carpeta «GPapers» de tu Google Drive.` : `«${p.name}» se guarda en el archivo «${shFile(p.name)}», en el Google Drive de quien lo comparte.`)}</p>
    <p>Los cambios de cada persona llegan a las demás al sincronizar y se combinan paper a paper y campo a campo.</p>${p.shRo ? '<p><b>Lo tienes en solo lectura: lo que cambies aquí no se guarda en el proyecto compartido.</b></p>' : ''}`
    + `<h4>Personas con acceso</h4>${err ? `<p class="empty">${esc(err)}</p>` : `<ul class="shpl">${people.map(x => `<li><span>${esc(x.displayName || x.emailAddress || (x.type === 'anyone' ? 'Cualquiera con el enlace' : x.type))}${x.emailAddress && x.displayName ? ` <small>${esc(x.emailAddress)}</small>` : ''}</span><span class="shr">${esc(SH_ROLES[x.role] || x.role)}</span>${can && x.role !== 'owner' ? `<button class="danger" title="Quitarle el acceso" data-onclick="shRemove('${shId(x.id)}')">✕</button>` : ''}</li>`).join('')}</ul>`}`
    + (can ? `<h4>Compartir con otra persona</h4><div class="row shadd"><input id="shEmail" type="email" placeholder="nombre@gmail.com" autocomplete="email" data-onkeydown="shAddKey(event)"><select id="shRole"><option value="writer">Puede editar</option><option value="reader">Solo lectura</option></select><button class="pri" data-onclick="shAdd()">Compartir</button></div>
      <p class="empty"><small>Google le enviará un correo con el enlace de invitación. Necesita una cuenta de Google.</small></p>` : '')
    + `<h4>Enlace de invitación</h4><div class="row shadd"><input id="shLink" readonly value="${esc(link)}"><button data-onclick="shCopy()">Copiar</button></div>
    <p class="empty"><small>Solo sirve a quien ya tiene acceso al archivo. Al abrirlo, la aplicación le pide elegir el archivo en la ventana de Google (un clic) y el proyecto aparece en su lista.</small></p>
    <div class="row sybt"><a class="btn" href="${esc(shDriveUrl(fid))}" target="_blank" rel="noopener">Abrir en Google Drive</a></div>`;
}
function shAddKey(e) { if (e.key === 'Enter') { e.preventDefault(); shAdd(); } }
async function shAdd() {
  const p = pjCur(), em = ($('#shEmail')?.value || '').trim(), role = $('#shRole')?.value === 'reader' ? 'reader' : 'writer';
  if (!p?.sh) return; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return toast('Escribe un correo válido.', [], 3000);
  const msg = isEn() ? `I'm sharing the GPapers project «${p.name}» with you. To open it: ${shLink(p.sh)}` : `Te comparto el proyecto «${p.name}» de GPapers. Para abrirlo: ${shLink(p.sh)}`;
  try { const tok = await syToken(false);
    await syDrive(tok, `/drive/v3/files/${encodeURIComponent(p.sh)}/permissions?supportsAllDrives=true&sendNotificationEmail=true&emailMessage=${encodeURIComponent(msg)}&fields=id`, {method: 'POST', headers: {'Content-Type': 'application/json; charset=UTF-8'}, body: JSON.stringify({type: 'user', role, emailAddress: em})});
    toast(role === 'reader' ? `Compartido con ${em} (solo lectura).` : `Compartido con ${em}.`, [], 4000); shDlg();
  } catch (e) { toast(e.estado === 400 ? 'Google no ha aceptado ese correo: tiene que ser de una cuenta de Google.' : e.estado === 403 ? 'No tienes permiso para compartir este archivo.' : syErr(e), [], 6000); }
}
async function shRemove(pid) {
  const p = pjCur(); if (!p?.sh || !await askOk('¿Quitarle el acceso al proyecto compartido? Se quedará con una copia personal de lo que tenía.', {ok: 'Quitar acceso', danger: true})) return;
  try { const tok = await syToken(false); await syDrive(tok, `/drive/v3/files/${encodeURIComponent(p.sh)}/permissions/${encodeURIComponent(pid)}?supportsAllDrives=true`, {method: 'DELETE'}); shDlg(); }
  catch (e) { toast(syErr(e), [], 5000); }
}
async function shCopy() { const v = $('#shLink')?.value; if (v && await copyText(v, $('#sh'))) toast('Enlace copiado.', [], 2000); }

/* ---- Unirse a un proyecto que te han compartido: elegir su archivo en el selector de Google (Picker) ---- */
function shJoinDlg(fid) {
  fid = shId(fid); ctxClose(); const d = $('#sh'), who = syP().who;
  d.innerHTML = `<div class="dh"><h2>📥 Unirse a un proyecto compartido</h2><div class="dbtn"><button data-onclick="$('#sh').close()">Cerrar ✕</button></div></div>
    <ol class="sytx"><li>${esc(who ? `Pide a quien tiene el proyecto que lo comparta con tu cuenta ${who} (en su aplicación: ▾ del proyecto → «Compartir»).` : 'Pide a quien tiene el proyecto que lo comparta con tu cuenta de Google (en su aplicación: ▾ del proyecto → «Compartir»).')}</li>
    <li>${fid ? 'Pulsa «Elegir en Google Drive» y, en la ventana de Google, elige el archivo «… (GPapers).json» (ya viene marcado).' : 'Pulsa «Elegir en Google Drive» y, en la ventana de Google, elige el archivo «… (GPapers).json» (está en «Compartidos conmigo»).'}</li>
    <li>El proyecto aparece en tu lista y se sincroniza solo, como los tuyos. Solo hay que elegirlo una vez: sirve para todos tus dispositivos.</li></ol>
    <p class="empty"><small>La aplicación solo podrá abrir el archivo que elijas; nada más de tu Drive.</small></p>
    <p class="empty"><small>Si la ventana de Google pide iniciar sesión o luego dice que no hay acceso: con varias cuentas de Google abiertas en este navegador, usa un perfil o una ventana con solo la cuenta de la app; en una ventana de incógnito o con la protección contra rastreo de Firefox, abre la app en una ventana normal o desactiva la protección para esta web.</small></p>
    <div class="row sybt"><button class="pri" data-onclick="shPick('${esc(fid || '')}')">Elegir en Google Drive</button></div>`;
  if (!d.open) d.showModal();
}
const shPickerLoad = () => window.google?.picker ? Promise.resolve() : new Promise((ok, ko) => {
  const go = () => window.gapi.load('picker', {callback: ok, onerror: () => ko(Error('red'))});
  if (window.gapi?.load) return go();
  const s = document.createElement('script'); s.src = 'https://apis.google.com/js/api.js'; s.async = true; s.onload = go; s.onerror = () => ko(Error('red')); document.head.appendChild(s);
});
async function shPick(fid) {
  fid = shId(fid);
  if (!await shReady({act: 'join', fid})) return;
  if (!SY_CFG.pickerKey) return say('Falta configurar el selector de archivos de Google en esta instalación (clave de API del Picker: SY_CFG.pickerKey en js/drive.js).');
  let tok; try { tok = await syToken(true); await shPickerLoad(); } catch (e) { return say(syErr(e)); }
  const P = google.picker, v = new P.DocsView(P.ViewId.DOCS).setMimeTypes(SH_MIME).setMode(P.DocsViewMode.LIST).setIncludeFolders(false);
  if (fid && typeof v.setFileIds === 'function') v.setFileIds(fid);   // del enlace de invitación: solo ese archivo
  else if (typeof v.setQuery === 'function') v.setQuery('GPapers');
  if ($('#sh').open) $('#sh').close();
  const B = new P.PickerBuilder();
  // con varias cuentas de Google abiertas en el navegador, el selector usa la principal y no la de la app (pide iniciar sesión o da acceso a la otra):
  // setAuthUser (sin documentar; solo si existe) le dice cuál usar
  if (syP().who && typeof B.setAuthUser === 'function') try { B.setAuthUser(syP().who); } catch (e) {}
  B.setOAuthToken(tok).setDeveloperKey(SY_CFG.pickerKey).setAppId(SY_CFG.appId).setLocale(isEn() ? 'en' : 'es').addView(v)
    .setTitle(isEn() ? 'Choose the shared project (GPapers)' : 'Elige el proyecto compartido (GPapers)')
    .setCallback(r => { if (r[P.Response.ACTION] === P.Action.PICKED && r[P.Response.DOCUMENTS]?.[0]) shJoin(r[P.Response.DOCUMENTS][0][P.Document.ID]); })
    .build().setVisible(true);
}
const SH_JOIN_WAIT = [800, 1500, 2500, 4000];   // reintentos al unirse (ms)
async function shJoin(fid) {
  const had = PJ.list.find(x => x.sh === fid); if (had) return had.id === PJ.cur ? toast(`Ya tienes «${had.name}».`, [], 3000) : pjOpen(had.id);
  // Recién elegido en el selector, Google puede tardar unos segundos en dar a la app acceso al archivo (mientras, responde «no existe»): se reintenta
  let R; try { const tok = await syToken(false);
    for (const w of [0, ...SH_JOIN_WAIT]) { if (w) { if (w === SH_JOIN_WAIT[0]) toast('Esperando a que Google dé acceso al archivo…', [], 4000); await new Promise(r => setTimeout(r, w)); } R = await shRemote(tok, null, fid); if (!R.lost) break; }
  } catch (e) { return say(/formato/.test(e.message) ? 'Ese archivo no es un proyecto compartido de GPapers.' : syErr(e)); }
  if (R.lost) return say(`Google no ha dado a la app acceso a ese archivo. Comprueba que está compartido con la cuenta con la que usas GPapers${syP().who ? ` (${syP().who})` : ''} y vuelve a intentarlo.`);
  const id = R.j.pid, old = PJ.list.find(x => x.id === id);
  if (old) Object.assign(old, {sh: fid}); else PJ.list.push({id, name: pjUnique(R.name || (isEn() ? 'Shared project' : 'Proyecto compartido')), created: new Date().toISOString(), sh: fid});
  await idb('readwrite', st => st.put({ver: R.ver, j: R.j}, 'shCache:' + id)).catch(() => {});
  pjSave(); if (PJ.cur !== id) { await pjLeave(); await pjLoad(id); }
  toast(R.ro ? `Te has unido a «${pjCur().name}» (solo lectura).` : `Te has unido a «${pjCur().name}».`, [], 5000);
}
/* ---- Borrar un proyecto compartido: quien lo creó borra también el archivo (las demás personas se quedan con una copia personal); quien se unió, sale ---- */
async function shLeave(p) {
  if (!p.shOwn) return askOk(`¿Salir del proyecto compartido «${p.name}»?\nDesaparece de tu lista en todos tus dispositivos. El proyecto sigue en el Drive de quien lo comparte y las demás personas no notan nada.`, {ok: 'Salir', danger: true});
  if (!await askOk(`¿Borrar el proyecto compartido «${p.name}»?\nSe borra también su archivo de tu Google Drive: las demás personas dejarán de recibir cambios y se quedarán con una copia personal de lo que tengan.`, {ok: 'Borrar', danger: true})) return false;
  try { const tok = await syToken(false); await syDrive(tok, '/drive/v3/files/' + encodeURIComponent(p.sh) + '?supportsAllDrives=true', {method: 'DELETE'}); } catch (e) { if (e.estado !== 404) { say('No se pudo borrar el archivo de Google Drive. ' + syErr(e)); return false; } }
  return true;
}

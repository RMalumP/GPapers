'use strict';
/* GPapers para Word — prueba de conexión (v0.1).
   Comprueba lo que puede tumbar el complemento antes de construirlo: si Word deja entrar con Google (dentro del panel o en una
   ventana aparte) y leer la copia de la biblioteca que GPapers guarda en la carpeta oculta de Drive (permiso drive.appdata, el
   mismo ID de cliente que la app). Si no, prueba la vía de respaldo: abrir el JSON del proyecto.
   También prueba las citas «vivas»: cada una va en un control de contenido con la etiqueta gp:<id del paper>, y «Actualizar»
   las rehace con los datos que haya ahora en la biblioteca. Solo lee la copia completa (gpapers-snap.json), no los cambios
   sueltos más recientes: la versión de verdad los aplicará como la app. */
const CID = '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const $ = id => document.getElementById(id);
const S = {tok: null, papers: new Map(), how: ''};

function log(msg, cls) { const d = document.createElement('div'); d.textContent = msg; if (cls) d.className = cls; $('log').append(d); $('log').scrollTop = 1e9; }

/* ---- Google ---- */
const gis = () => window.google?.accounts?.oauth2 ? Promise.resolve() : new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => ko(Error('no carga accounts.google.com')); document.head.append(s); });

async function connectA() {   // A: ventana de Google abierta desde el propio panel
  log('Probando la conexión desde el panel…');
  try {
    await gis();
    const tok = await new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({client_id: CID, scope: SCOPE,
      callback: r => r && r.access_token ? ok(r.access_token) : ko(Error((r && r.error) || 'denegado')),
      error_callback: e => ko(Error((e && e.type) || 'ventana cerrada'))}).requestAccessToken({prompt: ''}));
    S.tok = tok; S.how = 'A (panel)'; log('Conectado con Google desde el panel ✔', 'ok'); await loadDrive();
  } catch (e) { log('Falló la conexión desde el panel: ' + e.message + '. Prueba el botón 1b.', 'ko'); }
}

function connectB() {   // B: ventana aparte de Office (displayDialogAsync) que pide el acceso y lo devuelve
  log('Abriendo la ventana aparte…');
  const url = new URL('login.html', location.href).href;
  Office.context.ui.displayDialogAsync(url, {height: 60, width: 30}, res => {
    if (res.status !== Office.AsyncResultStatus.Succeeded) return log('No se pudo abrir la ventana: ' + res.error.message, 'ko');
    const dlg = res.value;
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, async a => {
      dlg.close(); let m; try { m = JSON.parse(a.message); } catch (e) { return log('Respuesta rara de la ventana', 'ko'); }
      if (!m.tok) return log('Falló la conexión en la ventana aparte: ' + m.err + '. Prueba el botón 1c.', 'ko');
      S.tok = m.tok; S.how = 'B (ventana aparte)'; log('Conectado con Google desde la ventana aparte ✔', 'ok'); await loadDrive();
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, a => log('La ventana se cerró (código ' + a.error + ')', 'ko'));
  });
}

async function drive(path) {
  const r = await fetch('https://www.googleapis.com' + path, {headers: {Authorization: 'Bearer ' + S.tok}, cache: 'no-store'});
  if (!r.ok) throw Error('Drive respondió ' + r.status); return r;
}
async function readJson(r) {   // la copia completa puede ir en gzip
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  return JSON.parse(new TextDecoder().decode(b));
}

async function loadDrive() {
  try {
    const q = encodeURIComponent("name contains 'gpapers-' and trashed = false");
    const L = (await (await drive(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,size,modifiedTime)&pageSize=1000`)).json()).files || [];
    log(`Drive: ${L.length} archivos de GPapers en la carpeta oculta.`);
    const idx = L.find(f => f.name === 'gpapers-projects.json'); let names = {};
    if (idx) { try { const j = await readJson(await drive(`/drive/v3/files/${idx.id}?alt=media`)); for (const p of j.idx?.projects || []) names[p.id] = p.name; } catch (e) { log('No se pudo leer el índice de proyectos: ' + e.message, 'ko'); } }
    const snaps = L.filter(f => f.name === 'gpapers-snap.json' || /^gpapers-p-[a-z0-9]+-snap\.json$/.test(f.name));
    if (!snaps.length) return log('No hay ninguna copia de la biblioteca en Drive. ¿Está activada la sincronización con Drive en GPapers con esta misma cuenta?', 'ko');
    const sel = $('sel'); sel.innerHTML = '';
    for (const f of snaps) { const id = /^gpapers-p-([a-z0-9]+)-/.exec(f.name)?.[1] || 'main'; const o = document.createElement('option'); o.value = f.id; o.textContent = names[id] || (id === 'main' ? 'Proyecto principal' : id); sel.append(o); }
    sel.hidden = false; sel.onchange = () => loadSnap(sel.value); await loadSnap(sel.value);
  } catch (e) { log('Falló la lectura de Drive: ' + e.message, 'ko'); }
}
async function loadSnap(fileId) {
  try { const j = await readJson(await drive(`/drive/v3/files/${fileId}?alt=media`)); setLib(j.db || j, 'Drive'); }
  catch (e) { log('No se pudo leer el proyecto: ' + e.message, 'ko'); }
}

/* ---- C: archivo JSON ---- */
function connectC() { $('file').click(); }
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { S.how = 'C (archivo)'; setLib(JSON.parse(await f.text()), f.name); } catch (err) { log('No se pudo leer el archivo: ' + err.message, 'ko'); }
};

function setLib(db, from) {
  const P = Array.isArray(db?.papers) ? db.papers : [];
  S.papers = new Map(P.map(p => [p.id, p]));
  log(`Biblioteca leída desde ${from}: ${P.length} papers ✔`, 'ok');
  if (P[0]) log('Primero: ' + cite(P[0]) + ' ' + (P[0].title || ''));
  $('bIns').disabled = !P.length; $('bUpd').disabled = !P.length;
}

/* ---- Citas de prueba (la versión de verdad usará js/citas.js, el mismo código de la app) ---- */
function cite(p) {
  const A = Array.isArray(p.authors) ? p.authors : [], sur = a => String(a).split(',')[0].trim();
  const who = !A.length ? (p.title || 'Anónimo') : A.length === 1 ? sur(A[0]) : A.length === 2 ? `${sur(A[0])} y ${sur(A[1])}` : `${sur(A[0])} et al.`;
  return `(${who}, ${p.year || 's. f.'})`;
}

async function insertCite() {
  const P = [...S.papers.values()], p = P[Math.floor(Math.random() * P.length)];
  try {
    await Word.run(async ctx => {
      const r = ctx.document.getSelection().insertText(cite(p), Word.InsertLocation.end);
      const cc = r.insertContentControl(); cc.tag = 'gp:' + p.id; cc.title = 'GPapers: ' + (p.title || '').slice(0, 60); cc.appearance = 'BoundingBox';
      await ctx.sync();
    });
    log('Cita insertada: ' + cite(p) + ' ✔', 'ok');
  } catch (e) { log('No se pudo insertar la cita: ' + e.message, 'ko'); }
}

async function updateCites() {
  try {
    await Word.run(async ctx => {
      const ccs = ctx.document.contentControls; ccs.load('items/tag'); await ctx.sync();
      let n = 0, gone = 0;
      for (const cc of ccs.items) {
        if (!cc.tag?.startsWith('gp:')) continue;
        const p = S.papers.get(cc.tag.slice(3));
        if (p) { cc.insertText(cite(p), Word.InsertLocation.replace); n++; } else gone++;
      }
      await ctx.sync(); log(`Citas actualizadas: ${n}` + (gone ? ` · ${gone} de papers que ya no están en la biblioteca` : '') + ' ✔', 'ok');
    });
  } catch (e) { log('No se pudieron actualizar: ' + e.message, 'ko'); }
}

Office.onReady(info => {
  log(`Word listo (${info.host || 'sin Word'} · ${info.platform || '?'}). Conexión con Word ✔`, 'ok');
  $('bA').onclick = connectA; $('bB').onclick = connectB; $('bC').onclick = connectC;
  $('bIns').onclick = insertCite; $('bUpd').onclick = updateCites;
});

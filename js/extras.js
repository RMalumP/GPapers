'use strict';
/* ===== Instalar: la aplicación (PWA), el complemento de Word, GPaper para Typst y la extensión del navegador =====
   «Instalar» (Información, en la barra lateral) se ve siempre que la aplicación se abre desde la web, salvo que se oculte en Configuración
   (ajuste «hideInstall», que va en el JSON). Abre una ventana con las dos instalaciones: la aplicación (Chrome y Edge la ofrecen con
   beforeinstallprompt; en los demás navegadores se explica cómo) y GPaper para Word (un .zip con el manifiesto e instalar.cmd). */
let INST = null, INSTALLED = false;   // instalación ofrecida por el navegador · instalada en esta sesión
const isInstalled = () => ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
function instShow() { const b = $('#instBtn'); if (b) b.hidden = !location.protocol.startsWith('http') || !!db?.settings?.hideInstall; }   // función normal: la llama un data-on (Configuración)
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INST = e; instShow(); });
addEventListener('appinstalled', () => { INST = null; INSTALLED = true; instShow(); toast('Aplicación instalada: ábrela desde tu escritorio o tu pantalla de inicio.', [], 6000); });
['standalone', 'window-controls-overlay'].forEach(m => matchMedia(`(display-mode: ${m})`).addEventListener('change', instShow));
function appInstall() {
  const app = INSTALLED || isInstalled() ? '<p>✔ La aplicación ya está instalada en este dispositivo.</p>'
    : `<p>Instalada, se abre en su propia ventana, desde tu escritorio o tu pantalla de inicio, y funciona sin conexión.</p><div class="row"><button class="pri" data-onclick="pwaInstall()">⬇️ Instalar la aplicación</button></div>`;
  syDlg('Instalar', `<h4>📱 La aplicación</h4>${app}
    <h4>🤖 App para Android (.apk, opcional)</h4><p><b>No hace falta</b>: en Android, la aplicación instalada desde el navegador (botón de arriba, o en Chrome ⋮ → «Instalar aplicación») funciona igual y se actualiza sola. La .apk es la misma aplicación empaquetada para quien prefiera instalarla como una app más.</p>
    <ol><li>Descarga el archivo <b>.apk</b> desde la página de descargas.</li><li>Ábrelo en el móvil. Si Android avisa, permite «Instalar apps de origen desconocido» para tu navegador.</li></ol>
    <div class="row"><button class="pri" data-onclick="apkBaja()">⬇️ Descargar la app para Android (.apk)</button></div>
    <h4>📄 GPaper para Word (Windows)</h4><p>Un panel en Word para citar desde tu biblioteca, con bibliografía, subrayados y notas. Lee tus datos de Google Drive, así que necesita la sincronización activada.</p>
    <ol><li>Descarga el zip y descomprímelo (clic derecho → «Extraer todo»).</li><li>Doble clic en <b>instalar.cmd</b>. Si Windows avisa, «Más información» → «Ejecutar de todas formas».</li><li>Cierra Word y vuelve a abrirlo: aparece la pestaña <b>GPaper</b> en la cinta (y el botón GPaper en Inicio). Si ya lo tenías, vuelve a ejecutar <b>instalar.cmd</b> para ver la pestaña nueva.</li></ol>
    <div class="row"><button class="pri" data-onclick="wordZip()">⬇️ Descargar el complemento (.zip)</button></div>
    <p><small>Necesita Word de Microsoft 365, 2016 o posterior. Para quitarlo, <b>desinstalar.cmd</b>.</small></p>
    <h4>🧩 GPaper para el navegador (Chrome, Edge, Brave y Firefox)</h4><p>Como el conector de Zotero: guarda con un clic el paper de la página que lees (sus datos, el DOI y el PDF si lo encuentra) y busca en Google Scholar sin salir de la página. Lo guardado llega a GPaper al sincronizar con Google Drive.</p>
    <ol><li><b>Chrome, Edge o Brave</b>: descarga el zip y descomprímelo en una carpeta que no vayas a borrar. Abre <code>chrome://extensions</code>, activa «Modo de desarrollador» (arriba a la derecha), pulsa «Cargar descomprimida» y elige esa carpeta.</li>
      <li><b>Firefox</b>: descarga el .xpi. Mientras no esté firmado por Mozilla, se carga en <code>about:debugging</code> → «Este Firefox» → «Cargar complemento temporal…» (se quita al cerrar Firefox).</li><li>Fija el icono de GPaper en la barra (🧩 → 📌). La primera vez te pedirá entrar con tu cuenta de Google.</li></ol>
    <div class="row"><label>Navegador y archivo <select id="extSel" aria-label="Qué archivo de la extensión descargar">
      <option value="chrome.zip">Chrome, Edge, Brave u Opera (.zip, para «Cargar descomprimida»)</option>
      <option value="chrome-crx.zip">Chrome firmado (.crx dentro de un .zip, solo con política de empresa)</option>
      <option value="firefox.xpi">Firefox (.xpi; también para firmarlo en addons.mozilla.org)</option></select></label>
      <button class="pri" data-onclick="extBaja()">⬇️ Descargar</button></div>
    <p>📒 <b>Registro de consultas</b>: la extensión apunta, con fecha y hora, lo que guardas, lo que buscas y las páginas que marcas con «Solo apuntar». <button data-onclick="regBaja()">⬇️ Descargar el registro (.txt)</button><br><small>Si copias los PDF a tu Drive normal, también está en la carpeta «GPapers» como «Registro de consultas web.txt».</small></p>
    <p><small>Más detalles en <a href="https://github.com/rmalump/gpapers/blob/main/navegador/LEEME.md" target="_blank" rel="noopener">navegador/LEEME.md</a>.</small></p>
    <h4>📐 GPaper para Typst (VS Code)</h4><p>Maqueta tu documento de Word con Typst (plantillas de tesis y artículo), en vivo: guardas en Word y la vista previa se rehace. Y para escribir en Typst, tus referencias al escribir @.</p>
    <ol><li>Descarga el zip y descomprímelo.</li><li>Doble clic en <b>instalar.cmd</b>: instala el paquete de Typst y, si tienes VS Code, sus extensiones.</li><li>Sigue los pasos de <b>LEEME.txt</b> (también para typst.app, Mac y Linux).</li></ol>
    <div class="row"><button class="pri" data-onclick="typstZip()">⬇️ Descargar para Typst (.zip)</button></div>
    <p><small>Puedes ocultar el botón «Instalar» en Configuración → General; desde ahí se sigue abriendo esta ventana.</small></p>`, [['Cerrar', null, false]]);
}
function apkBaja() { window.open('https://github.com/RMalumP/GPapers/releases/latest', '_blank', 'noopener'); }   // la .apk la publica .github/workflows/apk.yml en Releases
function extBaja() {   // la extensión del navegador que elijas, ya empaquetada (navegador/empaquetar.py → navegador/dist)
  const k = $('#extSel')?.value || 'chrome.zip', f = 'gpapers-' + k; dlUrl('navegador/dist/' + f, f);
  toast({'chrome.zip': 'Descargado ' + f + ': descomprímelo y cárgalo en chrome://extensions («Cargar descomprimida»).', 'chrome-crx.zip': 'Descargado ' + f + ': dentro está gpapers-chrome.crx.', 'firefox.xpi': 'Descargado ' + f + ': cárgalo en about:debugging → Este Firefox, o súbelo a addons.mozilla.org para que lo firmen y arrástralo firmado a Firefox.'}[k], [], 7000);
}
async function wordZip() {   // el complemento de Word en un .zip, con los archivos tal como están publicados (GitHub Pages)
  try {
    const N = ['manifest.xml', 'manifest-basico.xml', 'instalar.cmd', 'desinstalar.cmd', 'LEEME.txt'];
    const T = await Promise.all(N.map(async n => { const r = await fetch('word/' + n, {cache: 'no-store'}); if (!r.ok) throw Error(n); return r.text(); }));
    const z = zipStore(N.map((n, i) => ['GPaperWord/' + n, T[i]]));
    download(z, 'GPaperWord.zip', 'application/zip');
    toast('Descargado GPaperWord.zip: descomprímelo y haz doble clic en instalar.cmd.', [], 6000);
  } catch (e) { toast('No se pudo preparar el zip (¿sin conexión?): ' + e.message, [], 5000); }
}
async function typstZip() {   // el paquete gpapers de Typst, la extensión de VS Code (.vsix, montada aquí) y el instalador, tal como están publicados
  try {
    const get = async (n, bin) => { const r = await fetch('typst/' + n, {cache: 'no-store'}); if (!r.ok) throw Error(n); return bin ? new Uint8Array(await r.arrayBuffer()) : r.text(); };
    const PK = ['typst.toml', 'lib.typ', 'plantilla.typ', 'conversor.wasm'], VX = [['package.json', 'package.json'], ['extension.js', 'extension.js'], ['textos.js', 'textos.js'], ['package.nls.json', 'package.nls.json'], ...['es', 'ca', 'gl', 'eu'].map(l => ['package.nls.es.json', `package.nls.${l}.json`]), ['README.md', 'readme.md'], ['LICENSE', 'LICENSE.txt']];
    const [pk, vx, man, ct, T] = await Promise.all([Promise.all(PK.map(n => get('gpapers/' + n, n.endsWith('.wasm')))), Promise.all(VX.map(([n]) => get('vscode/' + n))), get('vscode/extension.vsixmanifest'), get('vscode/content-types.xml'), Promise.all(['instalar.cmd', 'desinstalar.cmd', 'LEEME.txt'].map(n => get(n)))]);
    const vsix = zipStore([['[Content_Types].xml', ct], ['extension.vsixmanifest', man], ...VX.map(([, as], i) => ['extension/' + as, vx[i]])]);
    const z = zipStore([...PK.map((n, i) => ['GPapersTypst/gpapers/0.1.0/' + n, pk[i]]), ['GPapersTypst/gpapers-typst.vsix', vsix], ...['instalar.cmd', 'desinstalar.cmd', 'LEEME.txt'].map((n, i) => ['GPapersTypst/' + n, T[i]])]);
    download(z, 'GPapersTypst.zip', 'application/zip');
    toast('Descargado GPapersTypst.zip: descomprímelo y haz doble clic en instalar.cmd.', [], 6000);
    return z;
  } catch (e) { toast('No se pudo preparar el zip (¿sin conexión?): ' + e.message, [], 5000); }
}
async function pwaInstall() {
  if (INST) { const e = INST; INST = null; try { await e.prompt(); await e.userChoice; } catch (x) {} return instShow(); }   // el navegador pide confirmar
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), li = t => `<li>${t}</li>`;
  syDlg('Añadir la aplicación', `<p>Instalada, la aplicación se abre en su propia ventana, desde tu escritorio o tu pantalla de inicio, y funciona sin conexión.</p>
    <ul>${(ios ? [li('<b>iPhone o iPad (Safari)</b>: botón Compartir → «Añadir a pantalla de inicio».')] : []).join('')}
    ${li('<b>Chrome o Edge (ordenador)</b>: el icono de instalar de la barra de direcciones, o el menú ⋮ → «Guardar y compartir» → «Instalar…» (Edge: ⋯ → «Aplicaciones» → «Instalar este sitio como aplicación»).')}
    ${li('<b>Chrome en Android</b>: menú ⋮ → «Instalar aplicación» o «Añadir a la pantalla de inicio».')}
    ${ios ? '' : li('<b>Safari en iPhone o iPad</b>: botón Compartir → «Añadir a pantalla de inicio». <b>Safari en Mac</b>: Archivo → «Añadir al Dock».')}
    ${li('<b>Firefox</b> en ordenador no permite instalarla; en Android, menú ⋮ → «Instalar».')}</ul>
    <p>Si ya la tienes instalada, ábrela desde su icono.</p>`, [['Volver', () => appInstall(), false], ['Entendido', null, true]]);
}

/* ===== Privacidad ===== */
function privHTML() {
  const on = syOn(), p = syP();
  return `<div class="dh"><h2>Privacidad</h2><div class="dbtn"><button data-onclick="$('#pv').close()">Cerrar ✕</button></div></div><div class="sytx">
    <h4>Qué datos se tratan y dónde</h4><p>Tus proyectos (papers, notas, secciones, etiquetas y papelera) y tus ajustes se guardan <b>en tu navegador</b> (copia de trabajo de cada proyecto en el almacenamiento de la aplicación) y en los <b>archivos JSON</b> que tú eliges. No se envían a ningún servidor de quien mantiene la aplicación: no hay cuentas, ni analíticas, ni publicidad, ni cookies de seguimiento.</p>
    <h4>Cuándo sale algo a internet</h4><ul><li><b>Buscar por DOI, ISBN, arXiv, PMID o título</b>: se envía el DOI o el título a CrossRef (api.crossref.org); si CrossRef no conoce el DOI (arXiv, Zenodo…), a doi.org, que lo pasa a su agencia (DataCite, mEDRA…); el PMID a PubMed (api.ncbi.nlm.nih.gov) y el ISBN a Open Library (openlibrary.org), para traer los datos.</li><li><b>Completar con OpenAlex</b> (botones «OpenAlex» y «Parecidos» en Datos, y «Buscar PDF en abierto» en la ficha): se envía el DOI o el título a OpenAlex (api.openalex.org) para traer el resumen, las citas, el enlace al PDF en abierto, si está retractado y papers parecidos.</li><li><b>Relaciones y retractados con OpenAlex</b> (botón «Buscar relaciones con OpenAlex» en Relaciones, y «Comprobar si algún paper está retractado» en Configuración): se envían a OpenAlex los DOI de los papers del proyecto, solo al pulsarlos.</li>
    <li><b>Imágenes por URL</b>: tu navegador las descarga de la web donde están.</li>
    <li><b>Texto elegido en el visor</b>, solo al pulsar esa orden: se abre en otra pestaña el Traductor de Google (translate.google.com), el diccionario de la RAE (dle.rae.es), Cambridge (dictionary.cambridge.org) o Google Académico (scholar.google.com) con el texto seleccionado.</li>
    <li><b>Sincronización con Google Drive</b>, solo si la activas (abajo).</li></ul>
    <h4>Sincronización con Google Drive (opcional)</h4><p>Si pulsas 🔄 y das permiso, la aplicación guarda una copia de tus proyectos (archivos <code>gpapers-…</code>: la lista de proyectos con los ajustes, cada proyecto, los cambios de cada autoguardado y las imágenes incrustadas) en una <b>carpeta privada y oculta de tu propio Google Drive</b>. Usa el permiso <code>drive.appdata</code>, que solo deja ver, crear y borrar esa carpeta concreta: la aplicación <b>no puede leer ni modificar ningún otro archivo de tu Drive</b>.</p>
    <ul><li>La conexión va directamente de tu navegador a Google. Quien mantiene la aplicación no tiene acceso a tu cuenta ni a tus datos; no se usan para publicidad, ni se venden ni se comparten con terceros.</li>
    <li>El acceso que da Google (token) se guarda en este navegador, caduca en una hora y se borra al cerrar sesión. Para no tener que reconectar cada hora, el permiso duradero de Google se guarda también aquí, <b>cifrado</b> («llave de sesión»), y un pequeño servidor de sesión (Cloudflare) lo usa para pedir a Google cada acceso nuevo. Ese servidor no guarda nada y no ve tus datos: tus proyectos van directamente de tu navegador a tu Drive. La llave se borra al cerrar sesión, y puedes retirar el permiso cuando quieras en tu cuenta de Google → Seguridad → «Conexiones con aplicaciones y servicios de terceros».</li>
    <li>En este dispositivo se recuerda que la sesión está iniciada, el correo de la cuenta (para mostrarlo), la fecha de la última sincronización, la última versión sincronizada (para combinar bien los cambios) y lo ya descargado de Drive (para no volver a descargarlo).</li></ul>
    <h4>Cómo retirar el permiso o borrar los datos</h4><ul><li><b>Cerrar sesión</b> (menú del icono 🔄): deja de sincronizar en este dispositivo y olvida lo anterior. Tus datos siguen aquí y en tu Drive.</li>
    <li><b>Cerrar sesión y borrar este dispositivo</b> (menú del icono 🔄 o Configuración → Google Drive): sube lo pendiente a tu Drive, cierra la sesión y borra de este navegador todo lo de GPaper. Para ordenadores que no son tuyos.</li>
    <li><b>Borrar la copia de Google Drive</b>: menú del icono 🔄 → «Borrar mis datos de Google Drive», o el botón de abajo (con la sesión iniciada).</li>
    <li><b>Quitar el permiso a la aplicación</b> en todos tus dispositivos: <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">myaccount.google.com/permissions</a>.</li>
    <li><b>Datos de este navegador</b>: Ayuda → «Aplicación instalada» → «Olvidar la copia de sesión», o borra los datos del sitio desde el navegador. Tus archivos JSON solo los borras tú.</li>
    <li><b>Copias de seguridad y filtros guardados</b> se guardan solo en este navegador (nunca en Google Drive). <b>Bibliografías de los PDF:</b> el visor lee la lista de referencias de tus PDF para proponer relaciones; se guarda en este navegador y solo va a tu carpeta oculta de Google Drive (archivo <code>gpapers-bibs.json</code>, aparte de tu biblioteca) si activas «Guardar en mi Google Drive las bibliografías leídas de los PDF». Los <b>PDF enlazados</b> no se envían a ningún sitio, salvo que actives en Configuración «Subir a mi Google Drive los PDF enlazados»: entonces cada PDF se copia a la carpeta privada y oculta de tu Google Drive (mismo permiso <code>drive.appdata</code>), solo para que puedas abrirlo desde tus otros dispositivos. Se borra de allí si quitas el enlace, y con «Borrar mis datos de Google Drive». <b>Visor de PDF:</b> los PDF se abren y se anotan dentro de este navegador; los subrayados y comentarios se guardan en tu biblioteca (y viajan con ella a tu carpeta oculta si sincronizas). <b>Copia en tu Drive normal (opcional):</b> si activas «Guardar también los PDF en mi Drive normal», Google te pide además el permiso <code>drive.file</code>, que solo deja ver y cambiar los archivos que crea la propia aplicación: una carpeta «GPapers» con una copia de cada PDF con sus anotaciones. La aplicación sigue sin poder leer ningún otro archivo de tu Drive, y esa carpeta es tuya: no se borra al quitar el enlace ni con «Borrar mis datos de Google Drive».</li></ul>
    ${syAvail() ? `<p class="sypv">${on ? `Google Drive: <b>sesión iniciada</b>${p.who ? ' como ' + esc(p.who) : ''}${p.last ? ' · última sincronización ' + syAgo(p.last) : ''}.</p><p class="row"><button data-onclick="syLogout()">🚪 Cerrar sesión</button><button class="danger" data-onclick="syWipe()">🗑 Borrar mi copia de Google Drive</button>` : 'Google Drive: <b>sin conectar</b>. <button data-onclick="$(\'#pv\').close();syIntro()">🔄 Sincronizar…</button>'}</p>` : ''}
    <h4>Contacto</h4><p>Dudas sobre esta política: <a href="mailto:r.malumbresp@gmail.com">r.malumbresp@gmail.com</a> o <a href="mailto:rmalum01@ucm.es">rmalum01@ucm.es</a>. Versión para enlazar: <a href="privacidad.html" target="_blank" rel="noopener">privacidad.html</a>.</p></div>`;
}
function openPriv() { $('#pv').innerHTML = privHTML(); if (!$('#pv').open) $('#pv').showModal(); }

/* ===== Créditos ===== */
function openCred() {
  $('#cr').innerHTML = `<div class="dh"><h2>Créditos</h2><div class="dbtn"><button data-onclick="$('#cr').close()">Cerrar ✕</button></div></div>
    <dl class="cred"><dt>Dirección:</dt><dd>R.M.P.</dd><dt>Desarrollo:</dt><dd>Vibe Coding con Claude</dd>
    <dt>Derechos:</dt><dd><a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener">Licencia CC BY-SA</a></dd><dt>Versión:</dt><dd>v${APP_V}</dd></dl>
    <p class="empty" style="font-size:12px">Visor de PDF: <a href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noopener">PDF.js</a> (Apache 2.0) y <a href="https://pdf-lib.js.org/" target="_blank" rel="noopener">pdf-lib</a> (MIT).</p>`;
  if (!$('#cr').open) $('#cr').showModal();
}

/* ===== Buscar duplicados y fusionar =====
   Dos papers son posibles duplicados si comparten DOI o título (sin tildes ni signos). Al fusionar, el elegido conserva sus datos,
   completa los campos vacíos con los del otro, une etiquetas, secciones, notas y relaciones (también en las notas que enlazan
   con él) y el otro va a la papelera, por si acaso. Sus PDF pasan a los huecos libres, con sus anotaciones; si no caben, se avisa antes. */
const DP_IGN = new Set();   // grupos marcados «no son duplicados» (hasta cerrar la aplicación)
function dpGroups() {
  const P = db.papers, par = P.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i])), u = (a, b) => { par[f(a)] = f(b); }, byD = new Map(), byT = new Map();
  P.forEach((p, i) => { const d = normDoi(p.doi), t = normTitle(p.title); if (d) byD.has(d) ? u(i, byD.get(d)) : byD.set(d, i); if (t) byT.has(t) ? u(i, byT.get(t)) : byT.set(t, i); });
  const T = P.map(p => normTitle(p.title)), K = new Map();   // títulos casi iguales (ver titleSim en js/importar.js)
  T.forEach((t, i) => nearKeys(t).forEach(k => { if (!K.has(k)) K.set(k, []); K.get(k).push(i); }));
  const BG = new Map(), G = t => { let s = BG.get(t); if (!s) BG.set(t, s = bigr(t)); return s; };
  K.forEach(L => { for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const i = L[a], j = L[b]; if (f(i) !== f(j) && isNear(T[i], P[i].year, T[j], P[j].year, G)) u(i, j); } });
  const g = new Map(); P.forEach((p, i) => { const r = f(i); if (!g.has(r)) g.set(r, []); g.get(r).push(p); });
  return [...g.values()].filter(a => a.length > 1 && !DP_IGN.has(a.map(p => p.id).sort().join()));
}
const dpEmpty = v => v == null || v === '' || v === false || v === 'auto' || (Array.isArray(v) && !v.length);
const dpSame = (a, b) => a.name === b.name && !annN(b) && !b.bm?.length;   // el mismo archivo y b no añade nada
async function dpMerge(keepId, ids) {
  ids.forEach(i => i !== keepId && edDrop(i));   // si uno de los que se van está abierto en el editor, antes se guarda y se cierra
  const k = db.papers.find(p => p.id === keepId), gone = ids.filter(i => i !== keepId).map(i => db.papers.find(p => p.id === i)).filter(Boolean); if (!k || !gone.length) return;
  const slots = PDF_N.map(n => k[pdfF(n)]).filter(Boolean), out = [], docs = [];   // docs: [paper, hueco] de cada PDF que pasa · out: los que no caben
  for (const q of gone) for (const n of pdfsOf(q)) { const pf = q[pdfF(n)]; if (slots.some(x => dpSame(x, pf))) continue; if (slots.length < PDF_N.length) { slots.push(pf); docs.push([q, n]); } else out.push(pf); }
  if (out.length && !await askOk(`«${shortTxt(k.alias || k.title)}» no tiene sitio para ${out.map(pf => `«${pf.name}»${annN(pf) ? ` (${annN(pf)} ${annN(pf) === 1 ? 'anotación' : 'anotaciones'})` : ''}`).join(', ')}: cada paper admite tres documentos. Si sigues, se ${out.length === 1 ? 'queda' : 'quedan'} en la papelera, que se vacía a los ${trashDays()} días.`, {ok: 'Fusionar igualmente', danger: true})) return;
  if (!db.papers.includes(k) || gone.some(q => !db.papers.includes(q))) return;   // cambió algo mientras se preguntaba
  recFlush(); lastRecAt = 0;
  const SKIP = new Set(['id', 'history', 'created', 'modified', 'notes', 'tagIds', 'sectionIds', 'bibIds', 'related', 'refTo', 'cites', 'general', 'rating', 'reading', 'pdf', 'pdf2', 'pdf3', 'shots']), G = new Set(gone.map(q => q.id)), uniq = a => [...new Set(a)], moved = [];
  for (const q of gone) {
    for (const key of Object.keys(q)) if (!SKIP.has(key) && dpEmpty(k[key]) && !dpEmpty(q[key])) { k[key] = structuredClone(q[key]);
      if (key === 'image' && q.image.kind === 'file') moved.push(['img:' + q.id, 'img:' + k.id]); }
    if (q.shots?.length) k.shots = [...(k.shots || []), ...q.shots.filter(s => !(k.shots || []).some(x => x.key === s.key)).map(s => ({...s}))];
    k.tagIds = uniq([...k.tagIds, ...q.tagIds]); k.sectionIds = uniq([...(k.sectionIds || []), ...(q.sectionIds || [])]); k.notes.push(...q.notes.map(n => ({...n})));
    if (!k.bibIds?.length && q.bibIds?.length) k.bibIds = [...q.bibIds];   // su sección de bibliografía, si el que se queda no tenía
    for (const [s, v] of Object.entries(q.cites || {})) if (!(s in k.cites)) k.cites[s] = v;
    if (q.general && q.general.trim() && q.general.trim() !== (k.general || '').trim()) k.general = (k.general ? k.general + '\n\n' : '') + q.general;
    k.rating = Math.max(k.rating || 0, q.rating || 0); if ((READ_N[q.reading] || 0) > (READ_N[k.reading] || 0)) k.reading = q.reading;
    if (q.created && (!k.created || q.created < k.created)) k.created = q.created;
    k.related = uniq([...k.related, ...q.related]); k.refTo = uniq([...(k.refTo || []), ...(q.refTo || [])]);
  }
  for (const [q, m] of docs) { const n = PDF_N.find(x => !k[pdfF(x)]), from = pdfKey(q.id, m), pf = k[pdfF(n)] = structuredClone(q[pdfF(m)]); pdfCopy(from, pdfKey(k.id, n), !!pf.from); pf.from ||= from; }   // el archivo del PDF va con sus datos (como al citar desde la bandeja)
  const map = a => uniq((a || []).map(x => G.has(x) ? k.id : x));
  for (const p of db.papers) {
    p.related = map(p.related).filter(x => x !== p.id && !G.has(x)); p.refTo = map(p.refTo).filter(x => x !== p.id && !G.has(x));
    const fix = t => gone.reduce((s, q) => s.split(`[[p:${q.id}]]`).join(`[[p:${k.id}]]`), String(t ?? '')); p.general = fix(p.general); p.notes.forEach(n => n.content = fix(n.content));
  }
  absUne(k); k.related.forEach(r => { const q = db.papers.find(x => x.id === r); if (q && !q.related.includes(k.id)) q.related.push(k.id); });
  logChange(k, 'Fusionado con: ' + gone.map(q => '«' + shortTxt(q.title) + '»').join(', ')); k.modified = new Date().toISOString();
  gone.forEach(q => trashPaper(q.id)); markDirty(); render();
  if (moved.length) {   // la imagen enlazada se copia (no se mueve: el paper descartado sigue en la papelera con la suya)
    for (const [a, b] of moved) if (PEND.has(a.slice(4))) PEND.set(b.slice(4), PEND.get(a.slice(4)));
    idb('readwrite', st => { for (const [a, b] of moved) { const g = st.get(a); g.onsuccess = () => { if (g.result != null) st.put(g.result, b); }; } return null; }).catch(() => {});
  }
  const draw = () => { if ($('#dp').open) dpDraw(); }; draw();
  toast(gone.length === 1 ? 'Papers fusionados: el otro está en la papelera.' : 'Papers fusionados: los demás están en la papelera.', [{t: 'Deshacer', fn: () => { undo(); draw(); }}], 8000);
}
function dpOpen() { dpDraw(); if (!$('#dp').open) $('#dp').showModal(); }
function dpDraw() {
  const G = dpGroups();
  $('#dp').innerHTML = `<div class="dh"><h2>Posibles duplicados</h2><div class="dbtn"><button data-onclick="$('#dp').close()">Cerrar ✕</button></div></div>
    <p class="empty">Papers con el mismo DOI, el mismo título o un título casi igual (una errata, un subtítulo de más). «Quedarme con este» lo conserva, le añade lo que falte de los otros (campos vacíos, PDF con sus subrayados, etiquetas, secciones, notas, relaciones) y manda los demás a la papelera.</p>
    ${G.length ? G.map((g, gi) => `<div class="dpg"><div class="dpt">${nPap(g.length)} · ${g.some((p, i) => g.some((q, j) => i < j && normDoi(p.doi) && normDoi(p.doi) === normDoi(q.doi))) ? 'mismo DOI' : g.some((p, i) => g.some((q, j) => i < j && normTitle(p.title) === normTitle(q.title))) ? 'mismo título' : 'título parecido'}</div>
      ${g.map(p => `<div class="irow"><span><b>${esc(p.alias || p.title)}</b><br><small>${esc(svAuth(p))}${p.venue ? ' · ' + esc(p.venue) : ''}${p.doi ? ' · ' + esc(p.doi) : ''}<br>${plu(p.notes.length, 'nota', 'notas')} · ${plu(p.tagIds.length, 'etiqueta', 'etiquetas')} · ${plu(p.related.length, 'relación', 'relaciones')}</small></span><button class="sm" style="margin-left:auto" data-onclick="dpMerge('${p.id}', ${esc(JSON.stringify(g.map(x => x.id)))})">Quedarme con este</button></div>`).join('')}
      <div class="row"><button class="sm" data-onclick="DP_IGN.add('${g.map(p => p.id).sort().join()}');dpDraw()">No son duplicados</button></div></div>`).join('') : '<p class="empty">No hay papers duplicados.</p>'}`;
}

/* ===== Extras: copiar cita, filtros guardados y progreso del proyecto ===== */
async function copyCardCite(id, b, sty) {   // la cita del paper en el estilo elegido en Exportar (o en sty), con cursiva real al pegar en Word o Docs
  const p = db.papers.find(x => x.id === id); if (!p) return; const raw = cite(p, sty ? {...ex(), style: sty} : ex());
  if (!await copyCite(raw, true, document.body)) return copyOk(false);
  if (b) { const t = b.textContent; b.textContent = '✓'; setTimeout(() => b.textContent = t, 1200); }
}
let FAV = [];   // filtros guardados de este proyecto (solo en este navegador): [{name, q, sorts, group, sec, tags, read, minRating, inNotes, mode, y lo de fExtra()}]
const favLoad = async () => { const arr = k => idb('readonly', st => st.get(k + PJ.cur)).then(a => Array.isArray(a) ? a : []).catch(() => []);   // también los recientes del proyecto
  FAV = await arr('fav:'); REC = (await arr('rec:')).filter(x => typeof x === 'string'); favDraw(); recDraw(); };
const favPut = () => idb('readwrite', st => st.put(FAV, 'fav:' + PJ.cur)).catch(() => {});
const favNow = () => ({q: F.q, sorts: F.sorts.map(s => ({...s})), group: F.group, secs: secsSel(), sec: sec1(), tags: [...F.tags], read: F.read, minRating: F.minRating, inNotes: F.inNotes, mode: F.mode, ...fExtra()});
const FAV_K = ['q', 'sorts', 'group', 'secs', 'tags', 'read', 'minRating', 'inNotes', 'mode', 'exTags', 'noTag', 'noSec', 'yFrom', 'yTo', 'adv', 'cited', 'retr', 'norel', 'ntags', 'inPdf', 'bibs', 'noBib'];
const favKey = f => JSON.stringify(FAV_K.map(k => { const v = k === 'secs' ? f.secs || (f.sec ? [f.sec] : []) : f[k]; return Array.isArray(v) && !v.length ? null : v || null; }));   // sin poner, vacío o de una vista antigua: lo mismo
function favDraw() {   // «Vistas»: las vistas (⭐, un clic las aplica; la que coincide con los filtros actuales sale marcada) y, debajo, las posiciones guardadas (📌)
  const el = $('#favL'); if (!el) return; const now = favKey(favNow()), P = db.posSaves || [];
  el.innerHTML = FAV.map((f, i) => `<div class="fav${favKey(f) === now ? ' on' : ''}"><button class="fva" data-onclick="favApply(${i})" title="Aplicar esta vista"><span class="fvi">⭐</span>${esc(f.name)}</button><button class="x" data-onclick="favDel(${i})" title="Borrar esta vista" aria-label="Borrar la vista ${esc(f.name)}">✕</button></div>`).join('')
    + P.map(x => `<div class="fav pos"><button class="fva" data-onclick="posLoad('${x.id}')" title="Volver a estas posiciones (orden manual)"><span class="fvi">📌</span>${esc(x.name)}</button><button class="x" data-onclick="posDelAsk('${x.id}')" title="Borrar estas posiciones" aria-label="Borrar las posiciones ${esc(x.name)}">✕</button></div>`).join('')
    || ($('#favN').hidden ? '<small>Aún no hay nada guardado. Con «＋ Guardar» guardas la búsqueda y los filtros (⭐ vista) o cómo están colocados los papers (📌 posiciones).</small>' : '');
}
let FAVK = 'fav';   // qué se guarda con el formulario: una vista o unas posiciones
function favKind(k) {
  FAVK = k === 'pos' ? 'pos' : 'fav'; $('#favK1').classList.toggle('on', FAVK === 'fav'); $('#favK2').classList.toggle('on', FAVK === 'pos');
  $('#favName').placeholder = FAVK === 'pos' ? 'Nombre (p. ej. Para el capítulo 2)' : 'Nombre de la vista';
  $('#favH').textContent = FAVK === 'pos' ? 'Guarda cómo están colocados ahora los papers (en cada sección) para volver a ese orden.' : 'Guarda la búsqueda, el orden y los filtros que uses a menudo.'; $('#favName').focus();
}
function favNew(k) {   // «＋ Guardar»: pide el nombre en la propia barra; arriba se elige vista o posiciones
  $('#side').classList.remove('min'); $('#sg-fav').classList.remove('fold'); $('#favN').hidden = false; favDraw(); const i = $('#favName'); i.value = ''; favKind(k || 'fav'); i.focus(); uiSoon();
}
function favCancel() { $('#favN').hidden = true; favDraw(); }
function favSaveForm() { const n = $('#favName').value.trim(); if (!n) return $('#favName').focus(); FAVK === 'pos' ? posSaveAs(n) : favSave(n); favCancel(); }
function favKeyDown(e) { if (e.key === 'Enter') { e.preventDefault(); favSaveForm(); } else if (e.key === 'Escape') { e.stopPropagation(); favCancel(); } }
function favSave(nm) {
  const name = String(nm || '').trim().slice(0, 40); if (!name) return;
  const f = {name, ...favNow()}, i = FAV.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
  if (i >= 0) FAV[i] = f; else FAV.push(f); favPut(); favDraw();
}
function favApply(v) {
  const f = FAV[+v]; if (!f) return;
  F.q = typeof f.q === 'string' ? f.q : ''; $('#q').value = F.q; F.group = !!f.group; F.secs = secsLoad(f);   // lo que ya no existe se ignora
  F.tags = new Set((f.tags || []).filter(id => db.tags.some(t => t.id === id))); F.read = Object.hasOwn(READ, f.read) ? f.read : ''; F.minRating = Number.isInteger(f.minRating) && f.minRating >= 0 && f.minRating <= 5 ? f.minRating : 0;
  F.inNotes = !!f.inNotes; F.mode = f.mode === 'all' ? 'all' : 'any'; fExtraLoad(f); const so = (f.sorts || []).filter(x => x && Object.hasOwn(sortOpts(), x.k) && (x.d === 1 || x.d === -1)).slice(0, 3); if (so.length) F.sorts = so.map(x => ({k: x.k, d: x.d}));
  render();
}
async function favDel(i) { if (!FAV[i] || !await askOk(`¿Borrar la vista «${FAV[i].name}»?`, {ok: 'Borrar vista', danger: true})) return; FAV.splice(i, 1); favPut(); favDraw(); }
let REC = [];   // papers abiertos hace poco en este proyecto (solo en este navegador), el último primero
const recPut = () => idb('readwrite', st => st.put(REC, 'rec:' + PJ.cur)).catch(() => {});
function recPush(id) { REC = [id, ...REC.filter(x => x !== id)].slice(0, 20); recPut(); recDraw(); }
function recDraw() {
  const L = REC.map(id => db.papers.find(p => p.id === id)).filter(Boolean).slice(0, 5), g = $('#sg-rec'); if (!g) return; g.hidden = !L.length;
  $('#recL').innerHTML = L.map(p => `<button class="rec" data-onclick="openPaper('${p.id}')" title="${esc(p.title)}">${esc(shortTxt(p.alias || p.title) || '(sin título)')}</button>`).join('');
  if (typeof sbTabsDraw === 'function') sbTabsDraw();   // v40.61: la pestaña Recientes del modo Carpetas
}
/* ---- Seguir leyendo (I2): una franja sobre la lista con el último PDF o EPUB abierto de este proyecto, su página y el tiempo que falta.
   Se recuerda en el dispositivo (gp-cont:<proyecto>); ✕ la oculta hasta que abras otro documento. ---- */
const contK = () => 'gp-cont:' + PJ.cur;
const contGet = () => { try { const o = JSON.parse(localStorage.getItem(contK()) || 'null'); return o && typeof o.id === 'string' ? o : null; } catch (e) { return null; } };
function contSet(id, n) { try { localStorage.setItem(contK(), JSON.stringify({id, n, at: Date.now()})); } catch (e) {} }
function contInfo() {   // {p, n, pf, ep, pg, of, left} del último documento, si sigue existiendo
  const c = contGet(); if (!c || c.off) return null; const p = db.papers.find(x => x.id === c.id), pf = p && p[pdfF(c.n)]; if (!pf) return null;
  return {p, n: c.n, pf, ...leePos(c.id, c.n, pf)};
}
function leePos(id, n, pf) {   // por dónde vas en un documento: {ep, pg, of, left}
  const ep = isEpub(pf.name), pg = pdfPage(pf.page) || 1;   // en el EPUB, «page» es el capítulo (desde 1)
  let of = 0; try { of = JSON.parse(localStorage.getItem('gp-vw-sz') || '{}')[pdfKey(id, n)]?.n || 0; } catch (e) {}
  const left = !ep && of > pg ? lnFmtMin((of - pg) * lnNum('gp-vw-pace', 75, 5, 1800) / 60) : '';
  return {ep, pg, of, left};
}
const leePosT = i =>(i.ep ? `cap. ${i.pg}` : `p. ${i.pg}${i.of ? ` de ${i.of}` : ''}`) + (i.left ? ' · ' + i.left : '');
function contDraw() {
  const el = $('#cont'); if (!el) return; const i = !dlgTop() && contInfo(); el.hidden = !i; if (!i) return;
  el.innerHTML = `<button class="cmain" data-onclick="contRead()" title="Abrir donde lo dejaste">${i.ep ? '📘' : '📖'} <span>Seguir leyendo</span> <b>${esc(shortTxt(i.p.alias || i.p.title))}</b> <small>${leePosT(i)}</small></button><button class="cx" data-onclick="contOff()" title="Ocultar hasta que abras otro documento" aria-label="Ocultar">✕</button>`;
}
function contRead() { const i = contInfo(); if (!i) return toast('Aún no has abierto ningún PDF o EPUB en este proyecto.', [], 3500); pdfOpen(i.p.id, i.n); }
function contOff() { const c = contGet(); if (c) { c.off = 1; try { localStorage.setItem(contK(), JSON.stringify(c)); } catch (e) {} } contDraw(); }
function progDraw() {   // barra de progreso de lectura del proyecto, en la cabecera
  const el = $('#pjProg'), n = db.papers.length; el.hidden = !n || !db.settings.showProgress; if (el.hidden) return;
  const c = {leido: 0, leyendo: 0, por_leer: 0}; db.papers.forEach(p => c[p.reading in c ? p.reading : 'por_leer']++);
  el.querySelector('.pjb').innerHTML = ['leido', 'leyendo'].map(k => `<i style="width:${c[k] / n * 100}%;background:${READ_C[k]}"></i>`).join('');
  el.querySelector('small').textContent = `${c.leido}/${n} leídos`; el.title = `${READ.leido}: ${c.leido} · ${READ.leyendo}: ${c.leyendo} · ${READ.por_leer}: ${c.por_leer} (de ${n} papers)`;
}

/* ===== PDF enlazados (hasta tres por paper: «pdf», «pdf2» y «pdf3», p. ej. el artículo y su material suplementario) =====
   Como la imagen enlazada: en el JSON solo va el nombre (y la página donde abrir, si se indica) y el enlace al archivo vive en este
   navegador (IndexedDB). En otro dispositivo, o si el archivo se movió, al abrirlo se pide elegirlo de nuevo.
   En navegadores sin acceso a archivos hay que elegir el PDF cada vez que se abre.
   Cada hueco tiene su clave (pdfKey): la del primero es el id del paper, como siempre; las de los otros, <id>~2 y <id>~3. Con ella se nombran el enlace
   en IndexedDB («pdf:<clave>») y la copia en Google Drive («gpapers-pdf-<clave>»). */
const PDF_T = [{description: 'PDF o EPUB', accept: {'application/pdf': ['.pdf'], 'application/epub+zip': ['.epub']}}], DOC_ACC = '.pdf,.epub,application/pdf,application/epub+zip', PEND_PDF = new Map(), PDF_FILES = new Map();   // PEND_PDF: elegidos en el borrador · PDF_FILES: archivos de esta sesión (sin acceso a archivos); ambos por clave
const pdfsOf = p => PDF_N.filter(n => p[pdfF(n)]);   // huecos con PDF de un paper
async function docPick() {   // elige un PDF o EPUB, sin guardarlo aún en ningún sitio: {file, h}
  if (FSA) { const [h] = await showOpenFilePicker({types: PDF_T}); return {file: await h.getFile(), h}; }
  const file = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = DOC_ACC; i.onchange = () => res(i.files[0] || null); i.oncancel = () => res(null); i.click(); });
  if (!file) throw Object.assign(Error('cancelado'), {name: 'AbortError'}); return {file};
}
async function pdfChoose(key) {   // elige el archivo de un hueco (guardándolo en el borrador o en el paper); devuelve el File
  const r = await docPick(); if (r.h) PEND_PDF.set(key, r.h); else { PDF_FILES.set(key, r.file); pdfKeep(key, r.file); } return r;
}
/* Sin acceso a archivos (móvil, Safari, Firefox) el navegador no puede volver a leer un PDF elegido: se guarda una copia en este navegador
   («pdfb:<clave>», hasta 100 MB), igual que la que se descarga de Google Drive, para no tener que elegirlo ni descargarlo cada vez. */
const PDF_KEEP = 100 * 1048576;
/* guardar la copia ya no falla en silencio. Si no se puede (sin espacio, más de 100 MB), se avisa; y se apunta de qué PDF hay copia («gp-kept»),
   para que, si al abrirlo ya no está, se sepa que la borró el navegador y no que nunca se guardó. */
const KEPT_LS = 'gp-kept';
const keptGet = () => { try { return new Set(JSON.parse(localStorage.getItem(KEPT_LS)) || []); } catch (e) { return new Set(); } };
const keptMark = (keys, on) => { try { const s = keptGet(); [].concat(keys).forEach(k => on ? s.add(k) : s.delete(k)); localStorage.setItem(KEPT_LS, JSON.stringify([...s].slice(-3000))); } catch (e) {} };
let KEEP_WARNED = false;
const pdfKeepWarn = why => { if (KEEP_WARNED) return; KEEP_WARNED = true; toast(`No se pudo guardar una copia del PDF en este dispositivo (${why}), así que la próxima vez habrá que descargarlo otra vez.`, [], 9000); };
const pdfKeep = (key, file) => { if (!file) return;
  if (file.size > PDF_KEEP) return pdfKeepWarn('mide más de 100 MB');
  idb('readwrite', st => st.put(new Blob([file], {type: docMime(file.name)}), 'pdfb:' + key)).then(() => keptMark(key, true),
    e => pdfKeepWarn(e?.name === 'QuotaExceededError' ? 'no le queda espacio a la app' : 'error ' + (e?.name || e?.message || 'desconocido'))); };
const pdfKept = async (key, name) => { const b = await idb('readonly', st => st.get('pdfb:' + key)).catch(() => null); return b instanceof Blob ? new File([b], name || 'documento.pdf', {type: docMime(name)}) : null; };
const pdfHere = async (key, pf) => await pdfKept(key, pf.name).catch(() => null) || (pf.from && await pdfKept(pf.from, pf.name).catch(() => null)) || PDF_FILES.get(key);   // el que ya está en este navegador, sin pedir nada
function pdfCopy(from, to, all) {   // el archivo de un hueco (o de la bandeja) pasa a otro: se copian el enlace y la portada y se quita lo que quedara allí de un PDF anterior; la copia del navegador se encuentra por «from» (all: ese campo ya lleva a otro sitio, así que se copia también)
  if (PDF_FILES.has(from)) PDF_FILES.set(to, PDF_FILES.get(from)); else PDF_FILES.delete(to);
  if (PEND_PDF.has(from)) PEND_PDF.set(to, PEND_PDF.get(from)); else PEND_PDF.delete(to);
  keptMark(to, false);
  return idb('readwrite', st => { if (!all) st.delete('pdfb:' + to); for (const pre of ['pdf:', 'pdft:', ...(all ? ['pdfb:'] : [])]) { const q = st.get(pre + from); q.onsuccess = () => q.result != null ? st.put(q.result, pre + to) : st.delete(pre + to); } return null; }).catch(() => {});
}
async function pdfPick(n = 1) {
  try { const {file, h} = await docPick(); await docDraft(file, h, n); }
  catch (e) { if (e.name !== 'AbortError') say('No se pudo elegir el archivo: ' + e.message); }
}
const pdfRmAsk = async o => !o?.ann?.length || await askOk(`Este PDF tiene ${o.ann.length} ${o.ann.length === 1 ? 'anotación' : 'anotaciones'} (subrayados, notas y comentarios). Si quitas el enlace, se pierden.`, {ok: 'Quitar el PDF', danger: true});   // con anotaciones, se pregunta antes de quitarlo
async function pdfClear(n = 1) {
  const k = pdfKey(D.id, n), o = D[pdfF(n)]; if (!await pdfRmAsk(o)) return;
  PEND_PDF.delete(k); PDF_FILES.delete(k); D[pdfF(n)] = null; drawD();
}
function pdfSetPage(v, n = 1) { const p = D[pdfF(n)]; if (p) { const x = pdfPage(v); x ? p.page = x : delete p.page; } }
function pdfSetVis(v, n = 1) { const p = D[pdfF(n)]; if (!p) return; PDF_VIS.has(v) ? p.vis = v : delete p.vis; if (v === 'si') pdfVisAsk(); }
async function pdfFile(key, pf, ask = true) {   // el archivo de un PDF enlazado: de esta sesión, del enlace guardado, de la copia del navegador, de Google Drive o, si no, se pide
  let file = PDF_FILES.get(key);
  if (!file && FSA) {
    const h = PEND_PDF.get(key) || await idb('readonly', st => st.get('pdf:' + key)).catch(() => null);
    if (h) try { if (await h.queryPermission({mode: 'read'}) === 'granted' || await h.requestPermission({mode: 'read'}) === 'granted') file = await h.getFile(); else { toast('Sin permiso para leer el PDF.'); return null; } } catch (e) { toast(`No se encuentra «${pf.name}»: elígelo de nuevo.`, [], 4000); }
  }
  if (!file) file = await pdfKept(key, pf.name) || (pf.from && await pdfKept(pf.from, pf.name));
  if (!file) {   // subido por otro dispositivo (o desde la bandeja)
    const K = keptGet(), lost = K.has(key) || !!pf.from && K.has(pf.from), ui = dlwNew(); try { file = await pdfFromDrive(key, pf.name, false, ui) || (pf.from && await pdfFromDrive(pf.from, pf.name, false, ui)); } finally { ui.end(); }
    if (ui.signal.aborted) throw new DOMException('cancelado', 'AbortError'); if (file) pdfKeep(key, file);
    if (file && lost) pdfLostSay();
  }
  if (!file && ask) {   // archivo movido o sin copia en Drive: se vuelve a enlazar
    const r = await pdfChoose(key); file = r.file; if (r.h) idb('readwrite', st => st.put(r.h, 'pdf:' + key)).catch(() => {});
    if (file.name !== pf.name) toast(`Has elegido «${file.name}», distinto de «${pf.name}».`, [], 4000);
  }
  return file;
}
/* ---- v40.2: la ventana de descarga ----
   Un PDF que solo está en Google Drive tardaba en abrirse sin que se viera nada (salvo un aviso de 3 segundos). Ahora, en cuanto se va a Drive,
   sale una ventana con el nombre, la barra de progreso (porcentaje y MB) y Cancelar; se cierra al abrirse el visor. */
const szStr = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toLocaleString(uiLoc(), {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' MB';
function dlwNew() {
  const ac = new AbortController(); let d = null;
  const ui = {signal: ac.signal,
    show(name) {
      if (d || ac.signal.aborted) return; d = document.createElement('dialog'); d.id = 'dlw'; d.setAttribute('aria-labelledby', 'dlwT');
      d.innerHTML = `<p id="dlwT"></p><div class="dlwb ind" role="progressbar" aria-label="Progreso de la descarga" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="dlwn" aria-live="polite">Buscando el archivo…</p><div class="row dlwa"><button type="button">Cancelar</button></div>`;
      d.querySelector('#dlwT').textContent = `Descargando «${name}» de tu Google Drive`;
      d.querySelector('button').addEventListener('click', () => ac.abort()); d.addEventListener('cancel', e => { e.preventDefault(); ac.abort(); });
      document.body.appendChild(d); d.showModal();
    },
    prog(got, tot) {
      if (!d) return; const b = d.querySelector('.dlwb'), pc = tot ? Math.min(100, Math.round(got * 100 / tot)) : null;
      b.classList.toggle('ind', pc === null); b.firstChild.style.width = (pc ?? 100) + '%'; pc === null ? b.removeAttribute('aria-valuenow') : b.setAttribute('aria-valuenow', pc);
      d.querySelector('.dlwn').textContent = pc === null ? szStr(got) : `${pc} % · ${szStr(got)} de ${szStr(tot)}`;
    },
    end() { if (d) { d.close(); d.remove(); d = null; } }};
  ac.signal.addEventListener('abort', () => ui.end()); return ui;
}
async function pdfLostSay() {   // la copia estaba guardada y ya no: la borró el navegador (o el sistema, al liberar espacio)
  let per = null; try { per = await navigator.storage?.persisted?.(); } catch (e) {}
  setTimeout(() => toast(`Este PDF tenía una copia en el dispositivo, pero el navegador la ha borrado${per === false ? ' (suele hacerlo cuando falta espacio en el móvil)' : ''}, así que se ha descargado de nuevo.`, [], 9000), 3500);
}
function pdfNative(file, page) {   // el visor del navegador, en otra pestaña (desde file:// o si se pide)
  if (isEpub(file.name)) return;   // un EPUB no tiene visor del navegador: se abre siempre en el lector propio
  const url = URL.createObjectURL(file.type === 'application/pdf' ? file : new Blob([file], {type: 'application/pdf'})) + (pdfPage(page) ? '#page=' + pdfPage(page) : '');
  window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url.split('#')[0]), 120000);
}
async function pdfOpen(id, n = 1, ev, page) {
  const p = D && D.id === id && $('#dlg').open ? D : db.papers.find(x => x.id === id), pf = p && p[pdfF(n)], key = pdfKey(id, n); if (!pf) return;   // con el editor abierto, el borrador
  if (vwCan() && !isEpub(pf.name)) vwLib().catch(() => {});   // PDF.js se va cargando mientras se busca o se descarga el archivo
  try {
    const file = await pdfFile(key, pf); if (!file) return;
    const pg = typeof page === 'number' ? page + 1 : 0; if (pg) VW.goPage = VW.pgNext = pg;   // desde un subrayado de la lista, en su página
    vwOpenAny({kind: 'paper', id, n}, file, ev, pg || pf.page); VW.pgNext = 0; covFromOpen(id, n, file); contSet(id, n);
  } catch (e) { if (e.name !== 'AbortError') say(`No se pudo abrir el ${docKind(pf.name)}: ` + e.message); }
}
const annN = pf => pf?.ann?.length || 0;
const pdfBtns = (p, full) => pdfsOf(p).map(n => { const pf = p[pdfF(n)], a = annN(pf);
  const ep = isEpub(pf.name); return `<button class="sm" data-onclick="pdfOpen('${p.id}',${n},event)" title="Abrir el ${ep ? 'EPUB' : 'PDF'}: ${esc(pf.name)}${a ? ` · ${a} ${a === 1 ? 'anotación' : 'anotaciones'} (subrayados y notas)` : ''}">${ep ? '📘' : '📄'}${full ? (ep ? ' EPUB' : ' PDF') : ''}${n === 2 ? ' 2' : ''}${a ? `<span class="annc">${a}</span>` : ''}</button>`; }).join('')
  + (p.shots?.length ? `<button class="sm" data-onclick="shotMenu(event,'${p.id}')" title="Capturas de páginas web enlazadas (${p.shots.length}): verlas como imagen o PDF">🖼${full ? (p.shots.length > 1 ? ` ${p.shots.length} capturas` : ' Captura') : (p.shots.length > 1 ? ' ' + p.shots.length : '')}</button>` : '');   // botones de la tarjeta (full) y de la tabla, con cuántas anotaciones tiene

/* ---- Insertar PDF y EPUB ----
   · Soltar un archivo sobre una tarjeta o una fila (docAttach) lo enlaza a ese paper; sobre la ficha abierta, o pegarlo con Ctrl+V (docDraft), al borrador.
   · Al enlazarlo se lee lo que trae (docSniff: DOI y título de la primera página del PDF; título, autores, año, editorial e ISBN del EPUB) y, si falta en
     la ficha, se ofrece completarla (solo los campos vacíos; con DOI, con los datos de CrossRef). Nada sale a internet sin pulsar el botón. */
async function docSniff(file, ocr) {   // ocr: si es un escaneado, se reconoce su primera página
  if (isEpub(file.name)) { const m = await epMeta(file); return m && {...m, ep: true}; }
  if (!vwCan()) return null; let doc;
  try { doc = await pdfDoc(file);
    return await pdfSniffDoc(doc, ocr ? '' : undefined); } catch (e) { return null; } finally { try { doc?.destroy(); } catch (e) {} }
}
const docRef = s => s.ep ? {title: s.title, authors: s.authors, year: s.year, publisher: s.publisher, isbn: s.isbn, type: 'libro'} : {title: noShout(s.title || ''), authors: s.authors || [], year: s.year || '', venue: s.venue || '', ...(s.isbns?.length ? {isbn: s.isbns[0]} : {}), ...(s.libro ? {type: 'libro'} : {})};
const DOC_FL = {title: 'título', authors: 'autores', year: 'año', publisher: 'editorial', isbn: 'ISBN', venue: 'revista', volume: 'volumen', issue: 'número', pages: 'páginas', url: 'URL', articleNum: 'número de artículo', issn: 'ISSN', pubDate: 'fecha de publicación', place: 'lugar', edition: 'edición', editors: 'editores', translators: 'traductores'};   // los mismos campos que «Completar datos» (MF_F)
const docKs = ks => ks.map(k => k === 'abs' ? 'resumen' : DOC_FL[k] || k.toUpperCase()).join(', ');
const docEmpty = (p, k) => Array.isArray(p[k]) ? !p[k].length : !String(p[k] ?? '').trim();
const docMissing = (p, r, ty = p.type) => Object.keys(DOC_FL).filter(k => docEmpty(p, k) && !docEmpty(r, k) && (!FLD_T[k] || shows(k, ty) || k === 'publisher' || k === 'isbn'));
function docFill(p, r) {   // pone en el paper (o el borrador) los datos que le faltan; devuelve cuáles
  const was = !String(p.title || '').trim(), ty = was && r.type && (!p.type || p.type === 'articulo') ? r.type : p.type, ks = docMissing(p, r, ty);
  for (const k of ks) p[k] = k === 'year' ? +r.year || '' : Array.isArray(r[k]) ? [...r[k]] : r[k];
  p.type = ty; if (r.auKind && ks.includes('authors')) p.auKind = r.auKind; if (r.authorType && ks.includes('authors')) p.authorType = r.authorType;
  if (r.doi && !normDoi(p.doi)) { p.doi = r.doi; ks.push('doi'); }
  if (db.settings.impAbs !== false && absNoteAdd(p, r.abs, r.kw)) ks.push('abs');
  return ks;
}
async function docFillDoi(id, s) {   // s: lo leído del PDF (docSniff)
  toast('Buscando los datos del DOI…', [], 2500); const p0 = db.papers.find(x => x.id === id) || (D?.id === id ? D : null), T = String(p0?.title || '').trim(), b = await doiBest({...s, title: T || s.title});
  if (b.red) return toast(b.red.message, [{t: 'Reintentar', fn: () => docFillDoi(id, s)}], 0);
  if (!b.r) return toast(`El DOI ${s.doi} no existe en CrossRef ni en DataCite: compruébalo.`, [], 7000);
  if (!b.ok && !await askOk(`El DOI que trae el PDF (${b.r.doi}) es de «${shortTxt(b.r.title, 160)}», pero ${T ? 'la ficha es de' : 'en el PDF se lee'} «${shortTxt(T || s.title, 160)}». ¿Es el mismo trabajo?`, {ok: 'Sí, usar esos datos', no: 'No, son distintos'})) return;
  if (D?.id !== id || !$('#dlg').open) openPaper(id); if (D?.id !== id) return;
  const ks = docFill(D, b.r); drawD(); toast(ks.length ? `Completado: ${docKs(ks)}. Revísalo y guarda la ficha.` : 'La ficha ya tenía esos datos.', [], 5000);
}
function docFillDraft(id, r) { if (D?.id !== id || !$('#dlg').open) openPaper(id); if (D?.id !== id) return; const ks = docFill(D, r); drawD(); toast(ks.length ? `Completado: ${docKs(ks)}. Revísalo y guarda la ficha.` : 'La ficha ya tenía esos datos.', [], 5000); }
async function docOffer(file, pid) {   // pid: paper ya guardado (si no, el borrador de la ficha abierta)
  const id = pid || D?.id, p0 = pid ? db.papers.find(x => x.id === pid) : D, s = id && await docSniff(file, !String(p0?.title || '').trim()); if (!s) return;
  const p = pid ? db.papers.find(x => x.id === pid) : D?.id === id && $('#dlg').open ? D : null; if (!p) return;
  const K = docKind(file.name);
  if (s.doi && !normDoi(p.doi)) return toast(`El ${K} trae el DOI ${s.doi}.`, [{t: 'Completar con sus datos', fn: () => docFillDoi(id, s)}], 10000);
  if (s.doi && String(p.title || '').trim() && ![s.doi, ...(s.dois || [])].includes(normDoi(p.doi)) && !headHas(p, s.head || '') && !titleSame(p.title, s.title || ''))   // otro DOI y otro título (si solo cambia el DOI, es otra versión del mismo trabajo)
    return toast(`Comprueba el archivo: el ${K} trae el DOI ${s.doi}${s.title ? ` («${shortTxt(s.title)}»)` : ''} y la ficha, ${normDoi(p.doi)}. Puede ser otro trabajo.`, [], 0);
  const r = docRef(s), miss = docMissing(p, r); if (!miss.length || !s.ep && String(p.title || '').trim()) return;   // de un PDF sin DOI solo se ofrece el título, si falta
  toast(`El ${K} trae ${miss.map(k => DOC_FL[k]).join(', ')}, que faltan en la ficha.`, [{t: 'Completar', fn: () => docFillDraft(id, r)}], 10000);
}
async function docAdd(pid) {   // «+ Subir PDF o EPUB» de la ficha del panel
  try { const {file, h} = await docPick(); await docAttach(pid, file, h); } catch (e) { if (e.name !== 'AbortError') say('No se pudo elegir el archivo: ' + e.message); }
}
async function docDel(pid, n) {   // ✕ de un adjunto en la ficha. El archivo guardado no se borra aquí: así «Deshacer» lo devuelve con sus anotaciones; lo que sobre lo quita pdfGc
  const o = db.papers.find(p => p.id === pid)?.[pdfF(n)]; if (!o || !await pdfRmAsk(o)) return;
  if (VW.open && VW.src?.kind === 'paper' && VW.src.id === pid && VW.src.n === n) await vwClose();
  const P = db.papers.find(p => p.id === pid); if (!P?.[pdfF(n)]) return; const K = docKind(o.name);
  recFlush(); lastRecAt = 0; P[pdfF(n)] = null; P.modified = new Date().toISOString(); logChange(P, `${K}${n > 1 ? ' ' + n : ''} quitado: ${o.name}`); covForget(pdfKey(pid, n)); markDirty(); dSync(pid, [pdfF(n)]); render(); rpDraw(true);
  toast(`${K} quitado: ${o.name}`, [{t: 'Deshacer', fn: undo}], 6000);
}
async function docAttach(pid, file, h) {   // soltado sobre una tarjeta o una fila, o elegido en la ficha del panel: al primer hueco libre del paper
  const P = db.papers.find(p => p.id === pid); if (!P || !isDoc(file)) return; const T = shortTxt(P.alias || P.title), K = docKind(file.name);
  const same = PDF_N.find(x => P[pdfF(x)]?.name === file.name); if (same) return toast(`«${T}» ya tiene enlazado «${file.name}».`, [{t: 'Abrir', fn: () => pdfOpen(pid, same)}], 4000);
  let n = PDF_N.find(x => !P[pdfF(x)]) || 0;
  if (!n) { const o = P.pdf3, a = annN(o); if (!await askOk(`«${T}» ya tiene tres documentos. ¿Sustituir el tercero, «${o.name}», por «${file.name}»?${a ? ` Tiene ${a} ${a === 1 ? 'anotación, que se perderá' : 'anotaciones, que se perderán'}.` : ''}`, {ok: 'Sustituir', danger: !!a})) return; n = 3; }
  const key = pdfKey(pid, n); PDF_FILES.set(key, file); covForget(key);
  await idb('readwrite', st => { if (!h) return st.delete('pdf:' + key); st.delete('pdfb:' + key); return st.put(h, 'pdf:' + key); }).catch(() => {}); if (!h) pdfKeep(key, file);
  P[pdfF(n)] = {name: file.name.slice(0, 260)}; P.modified = new Date().toISOString(); logChange(P, `${K}${n > 1 ? ' ' + n : ''} enlazado: ${file.name}`); markDirty(); dSync(pid, [pdfF(n)]); render();
  toast(`${K} enlazado a «${T}».`, [{t: 'Abrir', fn: () => pdfOpen(pid, n)}, {t: 'Deshacer', fn: undo}], 6000);
  setTimeout(() => docOffer(file, pid), 1500);
}
async function docDraft(file, h, n) {   // soltado o pegado en la ficha abierta: en ese hueco o en el primero libre del borrador
  if (!D || !$('#dlg').open || !isDoc(file)) return; n = PDF_N.includes(n) ? n : PDF_N.find(x => !D[pdfF(x)]) || 0;
  if (!n) { const a = annN(D.pdf3); if (!await askOk(`Este paper ya tiene tres documentos. ¿Sustituir el tercero, «${D.pdf3.name}»?${a ? ` Tiene ${a} ${a === 1 ? 'anotación' : 'anotaciones'}.` : ''}`, {ok: 'Sustituir', danger: !!a})) return; n = 3; }
  else { const o = D[pdfF(n)], a = o && o.name !== file.name ? annN(o) : 0, id = D.id;   // un hueco concreto, ya ocupado; el mismo archivo (movido) conserva sus anotaciones
    if (a && (!await askOk(`¿Sustituir «${o.name}» por «${file.name}»? Tiene ${a} ${a === 1 ? 'anotación, que se perderá' : 'anotaciones, que se perderán'}.`, {ok: 'Sustituir', danger: true}) || D?.id !== id)) return; }
  if (!D[pdfF(n)]) n = PDF_N.find(x => !D[pdfF(x)]);
  const key = pdfKey(D.id, n), o = D[pdfF(n)]; PDF_FILES.set(key, file); if (h) PEND_PDF.set(key, h); else { PEND_PDF.delete(key); pdfKeep(key, file); }
  D[pdfF(n)] = o && o.name === file.name ? {...o} : {name: file.name.slice(0, 260), ...(pdfPage(o?.page) ? {page: o.page} : {}), ...(o?.vis ? {vis: o.vis} : {})}; drawD();
  toast(`${docKind(file.name)} enlazado: se guarda al guardar la ficha.`, [], 3000); docOffer(file);
}
document.addEventListener('paste', e => {   // Ctrl+V con un PDF o EPUB copiado, con la ficha abierta
  if (!$('#dlg')?.open || !D || TAB.passive) return; const f = [...(e.clipboardData?.files || [])].find(isDoc); if (!f) return;
  e.preventDefault(); docDraft(f, null, 0);
});

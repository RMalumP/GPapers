/* v40.49: mudanza a gpaper.es. Cada navegador guarda los datos de cada dirección por separado, así que en gpaper.es se empezaría vacío.
   En la dirección antigua (rmalump.github.io/GPapers) sale un aviso con «Llevar mis datos»: abre gpaper.es en una ventana nueva y le pasa,
   por mensajes entre las dos ventanas (postMessage, solo entre estas dos direcciones), todo lo que GPaper guarda en este navegador:
   la base de datos «gestor-papers» (proyectos, copias de trabajo, PDF guardados, copias de seguridad…) y las preferencias «gp-…».
   Los PDF enlazados desde el ordenador (un permiso de archivo, que no se puede pasar a otra web) se copian si este navegador puede leerlos
   ahora sin preguntar; si no, en gpaper.es se vuelven a enlazar (o llegan por Google Drive). Las dos direcciones siguen funcionando. */
const MD = {nueva: window.MD_NUEVA || 'https://gpaper.es', vieja: window.MD_VIEJA || 'https://rmalump.github.io', on: true};
const MD_HECHO = 'gp-mudado';
const mdEnVieja = () => MD.on && location.origin === MD.vieja;
const mdEsHandle = v => typeof FileSystemHandle !== 'undefined' && v instanceof FileSystemHandle;
const mdLsKeys = () => { const r = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('gp-') && k !== MD_HECHO) r.push(k); } } catch (e) {} return r; };

/* ---- En gpaper.es: recibe los datos (se abre con #mudanza desde la dirección antigua) ---- */
function mdRecibir() {   // true: esta página está recibiendo una mudanza (no arranca la app hasta terminar)
  if (location.origin !== MD.nueva || !/(^#|&)mudanza\b/.test(location.hash) || !window.opener) return false;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  const capa = document.createElement('div'); capa.id = 'mdCapa';
  capa.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg,#f7f8fa);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:16px system-ui,sans-serif';
  capa.innerHTML = '<div><h2>📦 Trayendo tus datos…</h2><p id="mdTx">Esperando a la dirección antigua de GPaper.</p></div>';
  document.body.appendChild(capa);
  const tx = t => { const p = document.getElementById('mdTx'); if (p) p.textContent = t; };
  const abrir = () => location.replace(location.pathname);
  const fallo = t => { capa.querySelector('div').innerHTML = `<h2>No se han podido traer los datos</h2><p>${esc(t)}</p><p><button class="pri" id="mdAbrir">Abrir GPaper</button></p>`; document.getElementById('mdAbrir').onclick = abrir; };
  let llegó = false, n = 0;
  (async () => {
    const pj = await idb('readonly', st => st.get('projects')).catch(() => null);
    if (pj && Array.isArray(pj.list) && pj.list.length && !confirm('En gpaper.es ya tienes datos en este navegador.\n¿Sustituirlos por los de la dirección antigua de GPaper?')) return abrir();
    addEventListener('message', async e => {
      const m = e.data; if (e.origin !== MD.vieja || e.source !== window.opener || !m || m.gp !== 'mudanza') return;
      llegó = true;
      try {
        if (m.t === 'inicio') { for (const k of mdLsKeys()) localStorage.removeItem(k); await idb('readwrite', st => st.clear()); tx('Recibiendo…'); }
        else if (m.t === 'idb') { await idb('readwrite', st => st.put(m.v, m.k)); if (++n % 10 === 0) tx(`Recibidos ${n} elementos…`); }
        else if (m.t === 'ls') { for (const [k, v] of Object.entries(m.ls || {})) if (typeof k === 'string' && k.startsWith('gp-') && typeof v === 'string') localStorage.setItem(k, v); }
        e.source.postMessage({gp: 'mudanza', t: 'ok', id: m.id}, MD.vieja);
        if (m.t === 'fin') { tx('¡Listo! Abriendo GPaper…'); setTimeout(abrir, 400); }
      } catch (err) { e.source.postMessage({gp: 'mudanza', t: 'error', id: m.id, msg: String(err?.name === 'QuotaExceededError' ? 'No queda espacio en este navegador.' : err?.message || err)}, MD.vieja); fallo('Se ha producido un error al guardarlos: ' + (err?.message || err)); }
    });
    window.opener.postMessage({gp: 'mudanza', t: 'listo'}, MD.vieja);
    setTimeout(() => { if (!llegó) fallo('La dirección antigua no ha contestado. Ciérrala, vuelve a abrirla y pulsa otra vez «Llevar mis datos».'); }, 30000);
  })();
  return true;
}

/* ---- En la dirección antigua: el aviso y el envío ---- */
function mdAviso() {
  if (!mdEnVieja() || VW_TAB) return;
  let hecho = null; try { hecho = localStorage.getItem(MD_HECHO); } catch (e) {}
  if (hecho) toast('Ya usas GPaper en gpaper.es: esta dirección antigua sigue funcionando, pero lo nuevo está allí.', [{t: 'Abrir gpaper.es', fn: () => location.href = MD.nueva + '/'}], 0, 'md');
  else toast('GPaper se ha mudado a gpaper.es. Lleva allí tus datos de este navegador con un clic (también los PDF guardados).', [{t: 'Llevar mis datos', fn: mdLlevar}, {t: 'Ahora no', fn: () => {}}], 0, 'md');
}
async function mdLlevar() {
  const w = window.open(MD.nueva + '/#mudanza', 'gp-mudanza');
  if (!w) return toast('El navegador ha bloqueado la ventana nueva: permite las ventanas emergentes de esta web y vuelve a pulsar «Llevar mis datos».', [], 8000);
  const estado = t => syDlg('📦 Llevando tus datos a gpaper.es', `<p>${t}</p><p class="small">No cierres esta ventana ni la de gpaper.es hasta que termine.</p>`, []);
  estado('Esperando a gpaper.es…');
  try { await sessionNow(); } catch (e) {}   // lo último que hayas cambiado, guardado antes de copiar
  let id = 0; const esperan = new Map();
  let listo; const yaListo = new Promise(r => listo = r);
  const oir = e => { const m = e.data; if (e.origin !== MD.nueva || e.source !== w || !m || m.gp !== 'mudanza') return;
    if (m.t === 'listo') listo();
    else if (esperan.has(m.id)) { const [ok, ko] = esperan.get(m.id); esperan.delete(m.id); m.t === 'ok' ? ok() : ko(Error(m.msg || 'error')); } };
  addEventListener('message', oir);
  const enviar = m => new Promise((ok, ko) => { const i = ++id; esperan.set(i, [ok, ko]); w.postMessage({gp: 'mudanza', ...m, id: i}, MD.nueva);
    setTimeout(() => { if (esperan.delete(i)) ko(Error('gpaper.es no contesta')); }, 120000); });
  try {
    const t = await Promise.race([yaListo.then(() => true), new Promise(r => setTimeout(() => r(false), 60000))]);
    if (!t) throw Error('gpaper.es no ha contestado. Comprueba tu conexión y vuelve a intentarlo.');
    await enviar({t: 'inicio'});
    const keys = await idb('readonly', st => st.getAllKeys()), hay = new Set(keys), kept = keptGet();
    let n = 0, sin = 0;
    for (const k of keys) {
      let v = await idb('readonly', st => st.get(k)).catch(() => undefined); if (v === undefined) continue;
      if (mdEsHandle(v)) {   // un permiso de archivo del ordenador: no se puede pasar a otra web; los PDF se copian si se pueden leer ya
        const key = typeof k === 'string' && k.startsWith('pdf:') ? k.slice(4) : null;
        if (key && !hay.has('pdfb:' + key)) try { if (await v.queryPermission({mode: 'read'}) === 'granted') { const f = await v.getFile(); await enviar({t: 'idb', k: 'pdfb:' + key, v: new Blob([f], {type: f.type || 'application/pdf'})}); kept.add(key); n++; continue; } } catch (e) {}
        sin++; continue;
      }
      if (v && typeof v === 'object' && !(v instanceof Blob) && Object.values(v).some(mdEsHandle)) { sin++; continue; }
      await enviar({t: 'idb', k, v}); if (++n % 10 === 0) estado(`Copiados ${n} de ${keys.length} elementos…`);
    }
    const ls = {}; for (const k of mdLsKeys()) ls[k] = localStorage.getItem(k);
    ls[KEPT_LS] = JSON.stringify([...kept].slice(-3000));
    await enviar({t: 'ls', ls});
    await enviar({t: 'fin'});
    try { localStorage.setItem(MD_HECHO, String(Date.now())); } catch (e) {}
    syDlg('✅ Tus datos ya están en gpaper.es', `<p>Se han copiado ${n} elementos.${sin ? ` ${sin} ${sin === 1 ? 'archivo enlazado desde el ordenador no se ha podido copiar' : 'archivos enlazados desde el ordenador no se han podido copiar'}: en gpaper.es, vuelve a enlazarlos desde la ficha (o llegan por Google Drive si los tenías allí).` : ''}</p><p>A partir de ahora usa <b>gpaper.es</b>. Esta dirección sigue funcionando y no se ha borrado nada.</p>${syOn() ? '<p>Google Drive sigue conectado en gpaper.es.</p>' : ''}`,
      [['Ir a gpaper.es', () => { $('#sy').close(); try { w.focus(); } catch (e) { location.href = MD.nueva + '/'; } }, true], ['Cerrar']]);
    const t2 = $('#toast'); if (t2 && t2.dataset.tag === 'md') t2.hidden = true;
  } catch (e) {
    syDlg('No se han podido llevar los datos', `<p>${esc(e.message || String(e))}</p><p>No se ha borrado nada: tus datos siguen aquí.</p>`, [['Cerrar']]);
  } finally { removeEventListener('message', oir); }
}

/* GPapers para el navegador: esta página consigue el acceso a la carpeta privada de Google Drive para la extensión.
   Vive en la web de GPapers porque Google solo da el acceso a las direcciones autorizadas (las de la app y el complemento de Word).
   Si GPapers ya está conectado en este navegador, usa ese acceso sin preguntar; si no, pide «Entrar con Google» (un clic).
   La extensión (puente.js) recoge el acceso, guarda lo que estaba pendiente y cierra esta ventana. */
(() => {
  const CLIENT = '143923429984-45e8m3bmn1315r9ceet2sb19iuq4f9qj.apps.googleusercontent.com', SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const $ = id => document.getElementById(id), est = (t, c = '') => { $('est').className = 'est ' + c; $('est').innerHTML = t; };
  let ext = !!document.documentElement.dataset.gpapersExt, enviado = false;
  const leer = (k, cl) => { try { const t = JSON.parse(localStorage.getItem(k)); if (t && t.t && t.exp > Date.now() + 5 * 60000 && (!cl || t.c === CLIENT)) return t; } catch (e) {} return null; };
  const guardado = () => leer('gp-sync-token', true) || leer('gpw-tok');   // el de GPapers o el del complemento de Word (mismo sitio, mismo permiso)
  function mandar(t) {
    enviado = true; $('btn').hidden = true;
    $('txt').textContent = 'Conectado con tu Google Drive.';
    est('<span class="spin"></span>Guardando…');
    postMessage({gpapersWeb: 'token', t: t.t, segs: Math.round((t.exp - Date.now()) / 1000)}, location.origin);
  }
  function pedir() {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => google.accounts.oauth2.initTokenClient({client_id: CLIENT, scope: SCOPE,
      callback: r => { if (!r || !r.access_token) return est('Google no dio el permiso. Prueba otra vez.', 'mal');
        const t = {t: r.access_token, exp: Date.now() + (+r.expires_in - 60) * 1000};
        try { localStorage.setItem('gpw-tok', JSON.stringify(t)); } catch (e) {}
        mandar(t); },
      error_callback: e => est(e && e.type === 'popup_closed' ? 'Se cerró la ventana de Google. Pulsa otra vez «Entrar con Google».' : 'No se pudo abrir la ventana de Google (' + esc(e && e.type || 'error') + ').', 'mal')}).requestAccessToken({prompt: ''});
    s.onerror = () => est('No se pudo conectar con Google. ¿Hay conexión?', 'mal');
    document.head.appendChild(s);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  addEventListener('message', e => {
    if (e.source !== window || !e.data || !e.data.gpapersExt) return;
    if (e.data.gpapersExt === 'hola') { ext = true; empezar(); }
    if (e.data.gpapersExt === 'recibido' && !e.data.pendiente) est('✓ Listo. La extensión ya está conectada; puedes cerrar esta ventana.', 'ok');
    if (e.data.gpapersExt === 'estado') est(e.data.hecho ? '✓ ' + esc(e.data.texto) : e.data.error ? '⚠ ' + esc(e.data.texto) : '<span class="spin"></span>' + esc(e.data.texto), e.data.hecho ? 'ok' : e.data.error ? 'mal' : '');
  });
  let empezado = false;
  function empezar() {
    if (empezado) return; empezado = true;
    const t = guardado(); if (t) return mandar(t);
    $('txt').textContent = 'Entra con la misma cuenta de Google que usas en GPapers. Solo hace falta una vez cada hora.';
    $('btn').hidden = false; $('entrar').focus();
  }
  $('entrar').onclick = pedir;
  setTimeout(() => { if (ext) return empezar();
    $('tit').textContent = 'GPapers para el navegador';
    $('txt').innerHTML = 'Esta página la abre la extensión de GPapers para conectarse con tu Google Drive. Instala la extensión desde GPapers (⬇️ Instalar) o abre su ventana con el icono de GPapers del navegador.'; }, 800);
  if (ext) empezar();
})();

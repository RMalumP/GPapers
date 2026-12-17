/* GPapers para Word: la ventana de diálogo de Office para entrar con Google a través del servidor de sesión (ver js/drive.js → SY_CFG.server).
   El panel (panel.js → srvDialog) la abre con ?estado=…; desde aquí se va a la página de permiso de Google (por el servidor) y se vuelve a esta misma
   página con un código de un solo uso en la dirección (#gpsync=…), que se devuelve al panel (messageParent). El panel lo canjea por la llave de sesión. */
(() => {
  const SERVIDOR = 'https://supuestosc1-sesion.raul110082.workers.dev';   // el mismo que SY_CFG.server en js/drive.js
  const t = document.getElementById('t'), h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search);
  const enviar = o => { const go = () => { try { Office.context.ui.messageParent(JSON.stringify(o)); } catch (e) { t.textContent = 'No se pudo avisar a Word. Cierra esta ventana y prueba otra vez.'; } };
    if (window.Office && Office.onReady) Office.onReady(go); else go(); };
  if (h.has('gpsync') || h.has('gpsync_error')) { t.textContent = 'Conectado. Volviendo a Word…'; return enviar({estado: h.get('estado'), codigo: h.get('gpsync'), error: h.get('gpsync_error')}); }
  const est = q.get('estado') || '';
  if (!/^[\w-]{8,100}$/.test(est)) { t.textContent = 'Abre esta ventana desde el panel de GPapers en Word.'; return; }
  const u = new URLSearchParams({app: 'gpapers', estado: est, volver: location.origin + location.pathname});
  if (q.get('cuenta')) u.set('cuenta', q.get('cuenta'));
  location.replace(SERVIDOR + '/entrar?' + u);
})();

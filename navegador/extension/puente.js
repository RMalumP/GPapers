/* GPapers para el navegador: puente con la página para entrar con Google (navegador/conectar.html en la web de GPapers).
   La página consigue el acceso a Drive (como GPapers y el complemento de Word) y lo pasa aquí; la extensión lo usa durante una hora. */
(() => {
  const B = globalThis.browser ?? globalThis.chrome;
  addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin || !e.data || e.data.gpapersWeb !== 'token') return;
    B.runtime.sendMessage({tipo: 'tokenWeb', t: String(e.data.t || ''), segs: +e.data.segs || 3600}).then(r => postMessage({gpapersExt: 'recibido', pendiente: !!r?.r?.pendiente}, location.origin)).catch(() => {});
  });
  B.runtime.onMessage.addListener(m => { if (m?.tipo === 'estado') postMessage({gpapersExt: 'estado', texto: m.texto, hecho: !!m.hecho, error: !!m.error}, location.origin); });
  postMessage({gpapersExt: 'hola'}, location.origin);
  document.documentElement.dataset.gpapersExt = '1';
})();

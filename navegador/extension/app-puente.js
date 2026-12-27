/* GPaper para el navegador: puente con GPaper abierto en este navegador. Le entrega lo guardado con la extensión directamente (además de Drive, o en
   lugar de Drive si no está conectado) y cuenta a la extensión los proyectos, secciones, etiquetas y papers, que ella recuerda para cuando GPaper esté cerrado.
   Habla con la página por window.postMessage (js/bandeja.js: extLocal, extResumen) y con la extensión por runtime.sendMessage.
   v1.8: también con GPaper abierto desde un archivo o desde localhost, si lo has aceptado en la ventana de la extensión. */
(() => {
  const B = globalThis.browser ?? globalThis.chrome;
  if (window.top !== window || /\/navegador\//.test(location.pathname) || document.documentElement.dataset.gpapersExtApp) return;
  if (!/^(gpaper\.es|rmalump\.github\.io)$/.test(location.hostname) && !document.querySelector('script[src$="js/bandeja.js"]')) return;   // otra página de este ordenador
  const DEST = location.protocol === 'file:' ? '*' : location.origin;   // un archivo no tiene origen; el mensaje va a esta misma ventana
  let n = 0, pj = null, va = false, otra = false, firma = '';
  const pide = (q, extra = {}, ms = 4000) => new Promise(ok => {
    const k = ++n, f = e => { if (e.source === window && e.data?.gpApp === 1 && e.data.re === k) { removeEventListener('message', f); clearTimeout(t); ok(e.data); } }, t = setTimeout(() => { removeEventListener('message', f); ok(null); }, ms);
    addEventListener('message', f); postMessage({gpExt: 1, q, n: k, ...extra}, DEST);
  });
  const orden = m => B.runtime.sendMessage(m).then(r => r?.ok ? r.r : null, () => null);
  const deUrl = u => { const [c, d] = u.split(','), b = atob(d || ''), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };   // sin fetch: la política de la página podría no dejar data:
  async function archivo(id, k, f) {   // un archivo, a trozos; null si no llega entero (se queda en la extensión)
    const P = []; let tam = 0;
    for (let i = 0; tam < f.size; i++) { const u = await orden({tipo: 'appTrozo', id, k, i}); if (!u) return null; const a = deUrl(u); if (!a.length) return null; P.push(a); tam += a.length; }
    return new Blob(P, {type: f.type || ''});
  }
  async function dice(r) { const s = JSON.stringify(r); if (s !== firma && await orden({tipo: 'appDice', r}) !== null) firma = s; }   // solo si ha cambiado algo
  async function recoge() {
    if (va) { otra = true; return; } va = true;
    try {
      const h = await pide('hola'); if (!h?.r) return; pj = h.r.pj; await dice(h.r); let nuevos = 0;
      const L = await orden({tipo: 'appLista', pj}) || [];
      for (const x of L) {   // de uno en uno: si uno falla, los demás llegan
        if (x.j?.parcial && !h.r.partes) continue;   // un GPaper de antes de la v0.67.1 no sabe añadir después el PDF: espera a tenerlo todo
        const files = {drive: !!x.files?.drive}; let mal = false;
        for (const k of ['pdf', 'shotPng', 'shotPdf', 'shotHtml']) if (x.files?.[k]) { files[k] = await archivo(x.id, k, x.files[k]); if (!files[k]) mal = true; }
        if (mal) continue;
        const r = await pide('entrega', {items: [{id: x.id, pj: x.pj, j: x.j, files}]}, 60000);
        if (r?.r?.includes(x.id)) { await orden({tipo: 'appHecho', ids: [x.id]}); nuevos++; }
      }
      if (nuevos) { if (L.length >= 30) otra = true; const r = await pide('resumen'); if (r?.r) await dice(r.r); }
      const a = await orden({tipo: 'appAbrir'}); if (a) await pide('abre', {pj: a.pj, id: a.id}, 15000);
    } finally { va = false; if (otra) { otra = false; recoge(); } }
  }
  B.runtime.onMessage.addListener((m, s, responder) => {
    if (m?.tipo === 'appRecoge') { recoge(); return; }
    const q = {appResumen: ['resumen'], appDeshaz: ['deshaz', {pj: m?.pj, ids: m?.ids}], appAjustes: ['ajustes', {webBtn: m?.webBtn, showWebs: m?.showWebs}]}[m?.tipo];
    if (q) { pide(...q).then(r => responder(r?.r || null)); return true; }
  });
  document.documentElement.dataset.gpapersExtApp = '1';
  setTimeout(recoge, 1500);
  let vez = 0; setInterval(async () => { if (document.hidden) return; const h = await pide('hola', {}, 1500); if (!h?.r) return; if (h.r.pj !== pj) recoge(); else if (++vez % 6 === 0) dice(h.r); }, 5000);   // al cambiar de proyecto, lo que esperaba para ese
})();

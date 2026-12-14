/* GPapers para el navegador (v1.3): puente con GPapers abierto en este navegador. Le entrega lo guardado con la extensión directamente
   (además de Drive, o en lugar de Drive si no está conectado), y le pregunta sus proyectos, secciones, etiquetas y papers para la ventana.
   Habla con la página por window.postMessage (js/bandeja.js: extLocal, extResumen) y con la extensión por runtime.sendMessage. */
(() => {
  const B = globalThis.browser ?? globalThis.chrome;
  if (window.top !== window || /\/navegador\//.test(location.pathname)) return;
  let n = 0, pj = null, va = false;
  const pide = (q, extra = {}, ms = 4000) => new Promise(ok => {
    const k = ++n, f = e => { if (e.source === window && e.data?.gpApp === 1 && e.data.re === k) { removeEventListener('message', f); clearTimeout(t); ok(e.data); } }, t = setTimeout(() => { removeEventListener('message', f); ok(null); }, ms);
    addEventListener('message', f); postMessage({gpExt: 1, q, n: k, ...extra}, location.origin);
  });
  const aBlob = async u => { try { return await (await fetch(u)).blob(); } catch (e) { return null; } };
  async function recoge() {
    if (va) return; va = true;
    try {
      const h = await pide('hola'); if (!h?.r) return; pj = h.r.pj;
      for (let vuelta = 0; vuelta < 20; vuelta++) {
        const L = await B.runtime.sendMessage({tipo: 'appLista', pj}).then(r => r?.ok ? r.r : []).catch(() => []); if (!L?.length) break;
        const items = [];
        for (const x of L) { const files = {drive: !!x.files?.drive}; for (const k of ['pdf', 'shotPng', 'shotPdf']) if (x.files?.[k]) files[k] = await aBlob(x.files[k]); items.push({id: x.id, pj: x.pj, j: x.j, files}); }
        const r = await pide('entrega', {items}, 30000), ids = r?.r || [];
        await B.runtime.sendMessage({tipo: 'appHecho', ids: L.map(x => x.id).filter(id => ids.includes(id))}).catch(() => {});
        if (ids.length < L.length) break;   // lo de otro proyecto (o lo que no entró) sigue esperando
      }
    } finally { va = false; }
  }
  B.runtime.onMessage.addListener((m, s, responder) => {
    if (m?.tipo === 'appRecoge') { recoge(); return; }
    if (m?.tipo === 'appResumen') { pide('resumen').then(r => responder(r?.r || null)); return true; }
  });
  document.documentElement.dataset.gpapersExtApp = '1';
  setTimeout(recoge, 1500);
  setInterval(async () => { const h = await pide('hola', {}, 1500); if (h?.r && h.r.pj !== pj) recoge(); }, 5000);   // al cambiar de proyecto, lo que esperaba para ese
})();

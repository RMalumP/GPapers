/* GPapers para el navegador: captura de la página entera (versión simplificada de la de OneTab Drive, del mismo autor).
   Se desplaza sola por la página, hace una foto de cada tramo (tabs.captureVisibleTab) y las une; desde el segundo tramo esconde lo fijo
   (cabeceras, menús, avisos de cookies) para que no se repita. Sale un PNG con la página entera, un PDF con ella en páginas de proporción A4
   (para leerla y subrayarla en GPapers) y una miniatura para la ficha. Hasta 20 000 px de alto: lo que pase se corta (y se dice). */
const CAP_MAX_H = 20000, CAP_GAP = 560;   // Chrome deja hacer dos capturas por segundo
let capUlt = 0;
const capDuerme = ms => new Promise(r => setTimeout(r, ms));
async function capVisible(windowId) {
  for (let i = 0; ; i++) {
    const w = capUlt + CAP_GAP - Date.now(); if (w > 0) await capDuerme(w);
    try { return await B.tabs.captureVisibleTab(windowId, {format: 'png'}); }
    catch (e) { if (i < 3 && /MAX_CAPTURE|per second/i.test(e.message)) { await capDuerme(700); continue; } throw Error('No se pudo hacer la captura: ' + e.message); }
    finally { capUlt = Date.now(); }
  }
}
/* En la página: prepara (sin barras ni animaciones), desplaza, esconde lo fijo y lo deja todo como estaba */
function capPrepara() {
  const de = document.scrollingElement || document.documentElement, vw = innerWidth, vh = innerHeight;
  if (!document.getElementById('gp-cap-estilo')) { const st = document.createElement('style'); st.id = 'gp-cap-estilo';
    st.textContent = 'html,body{scroll-behavior:auto!important}*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}*,*::before,*::after{transition-duration:0s!important;animation-play-state:paused!important}';
    document.documentElement.appendChild(st); }
  window.__gpCap = {x: scrollX, y: scrollY, ocultos: []};
  return {w: de.clientWidth || vw, h: vh, total: Math.max(de.scrollHeight, document.body?.scrollHeight || 0, vh), dpr: devicePixelRatio || 1};
}
function capVa(y, esconder) {
  window.scrollTo(0, y);
  const s = window.__gpCap;
  if (esconder && !s.hechos) { s.hechos = true;   // desde el segundo tramo: fuera cabeceras y avisos fijos
    for (const el of document.querySelectorAll('body *')) { const p = getComputedStyle(el).position;
      if ((p === 'fixed' || p === 'sticky') && el.offsetWidth * el.offsetHeight > 0) { s.ocultos.push([el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]); el.style.setProperty('visibility', 'hidden', 'important'); } } }
  return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(scrollY))));
}
function capDeja() {
  const s = window.__gpCap; if (!s) return;
  for (const [el, v, p] of s.ocultos) { if (v) el.style.setProperty('visibility', v, p); else el.style.removeProperty('visibility'); }
  document.getElementById('gp-cap-estilo')?.remove(); window.scrollTo(s.x, s.y); delete window.__gpCap;
}

async function capturaPagina(tabId, progreso = () => {}) {
  const tab = await B.tabs.get(tabId); if (!/^https?:/i.test(tab.url || '')) throw Error('Esta página no se puede capturar.');
  if (!tab.active) { await B.tabs.update(tabId, {active: true}); await capDuerme(300); }
  const ej = (func, args = []) => B.scripting.executeScript({target: {tabId}, func, args}).then(([r]) => r?.result);
  const m = await ej(capPrepara), H = Math.min(m.total, CAP_MAX_H, Math.floor(30000 / m.dpr)), cortada = m.total > H;   // un lienzo no pasa de unos 32 000 px
  let lienzo = null, ctx = null, k = 1;
  try {
    const n = Math.ceil(H / m.h);
    for (let i = 0; i < n; i++) {
      progreso(`Haciendo la captura de la página (${i + 1} de ${n})…`);
      const y = await ej(capVa, [Math.min(i * m.h, Math.max(0, H - m.h)), i > 0]);
      await capDuerme(i ? 180 : 60);
      const bm = await createImageBitmap(await (await fetch(await capVisible(tab.windowId))).blob());
      if (!lienzo) { k = bm.width / m.w; lienzo = new OffscreenCanvas(bm.width, Math.round(H * k)); ctx = lienzo.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, lienzo.width, lienzo.height); }
      ctx.drawImage(bm, 0, Math.round(y * k)); bm.close?.();
      if (y + m.h >= H) break;
    }
  } finally { await ej(capDeja).catch(() => {}); }
  progreso('Preparando el PDF y el PNG de la captura…');
  const png = await lienzo.convertToBlob({type: 'image/png'});
  /* PDF: la página en hojas de proporción A4 (al ancho de la captura), cada una en JPEG */
  const W = lienzo.width, hoja = Math.round(W * 1.4142), hojas = [];
  for (let y0 = 0; y0 < lienzo.height; y0 += hoja) {
    const h = Math.min(hoja, lienzo.height - y0), c = new OffscreenCanvas(W, h); c.getContext('2d').drawImage(lienzo, 0, y0, W, h, 0, 0, W, h);
    const jpeg = new Uint8Array(await (await c.convertToBlob({type: 'image/jpeg', quality: .88})).arrayBuffer()), pw = 595.28, ph = pw * h / W;
    hojas.push({w: pw, h: ph, images: [{jpeg, pxW: W, pxH: h, x: 0, y: 0, dw: pw, dh: ph}]});
  }
  const pdf = new Blob([capPdf(hojas)], {type: 'application/pdf'});
  /* Miniatura para la ficha de GPapers: lo de arriba de la página, 480 px de ancho, en JPEG */
  const mw = 480, mh = Math.round(Math.min(lienzo.height, W * .75) * mw / W), mc = new OffscreenCanvas(mw, mh);
  mc.getContext('2d').drawImage(lienzo, 0, 0, W, Math.round(mh * W / mw), 0, 0, mw, mh);
  const mb = await mc.convertToBlob({type: 'image/jpeg', quality: .8}), mini = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(mb); });
  return {png, pdf, mini, cortada, ancho: W, alto: lienzo.height};
}

/* PDF mínimo con imágenes JPEG (de lib/shot/pdf.js de OneTab Drive): pages = [{w, h, images: [{jpeg, pxW, pxH, x, y, dw, dh}]}] en puntos */
function capPdf(pages) {
  const enc = new TextEncoder(), num = n => (Math.round(n * 100) / 100).toString(), chunks = [], offs = []; let len = 0;
  const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); len += b.length; };
  const obj = (n, body, stream = null) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'); let next = 3; const kids = [];
  const plan = pages.map(p => { const page = next++, content = next++, imgs = p.images.map(() => next++); kids.push(`${page} 0 R`); return {page, content, imgs}; });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`);
  pages.forEach((p, i) => { const {page, content, imgs} = plan[i];
    obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(p.w)} ${num(p.h)}] /Resources << /XObject << ${imgs.map((n, k) => `/Im${k} ${n} 0 R`).join(' ')} >> >> /Contents ${content} 0 R >>`);
    const ops = enc.encode(p.images.map((im, k) => `q ${num(im.dw)} 0 0 ${num(im.dh)} ${num(im.x)} ${num(im.y)} cm /Im${k} Do Q`).join('\n'));
    obj(content, `<< /Length ${ops.length} >>`, ops);
    p.images.forEach((im, k) => obj(imgs[k], `<< /Type /XObject /Subtype /Image /Width ${im.pxW} /Height ${im.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>`, im.jpeg)); });
  const xref = len; let t = `xref\n0 ${next}\n0000000000 65535 f \n`; for (let n = 1; n < next; n++) t += `${String(offs[n] || 0).padStart(10, '0')} 00000 n \n`;
  push(t); push(`trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let pos = 0; for (const c of chunks) { out.set(c, pos); pos += c.length; } return out;
}

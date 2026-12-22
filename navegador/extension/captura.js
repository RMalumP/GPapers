/* GPaper para el navegador: captura de la página entera (versión simplificada de la de OneTab Drive, del mismo autor).
   Se desplaza sola por la página, hace una foto de cada tramo (tabs.captureVisibleTab) y las une; desde el segundo tramo esconde lo fijo
   (cabeceras, menús, avisos de cookies) para que no se repita. Sale un PNG con la página entera, un PDF con ella en páginas de proporción A4
   (para leerla y subrayarla en GPaper) y una miniatura para la ficha. Hasta 20 000 px de alto: lo que pase se corta (y se dice). */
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
  /* Miniatura para la ficha de GPaper: lo de arriba de la página, 480 px de ancho, en JPEG */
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

/* ---- v1.3: la versión para leer de una web (como el «modo lectura» de las instantáneas de Zotero): el texto del artículo, sin menús ni anuncios,
   en un EPUB pequeño que GPaper abre en su lector de EPUB (se busca, se subraya y se comenta). Las imágenes del artículo van dentro (hasta 30). ---- */
function capLegible() {   // en la página: los bloques de texto del artículo, en orden
  const malo = 'nav,header,footer,aside,form,script,style,noscript,button,iframe,svg,[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true],.share,.social,.comments,#comments,.advert,.ads,.cookie,.newsletter';
  const largo = el => [...el.querySelectorAll('p')].filter(p => !p.closest(malo)).reduce((n, p) => n + p.textContent.trim().length, 0);
  const cand = [...document.querySelectorAll('article,main,[role=main],[itemprop=articleBody],.post-content,.entry-content,.article-body,#content,.content')];
  let raiz = cand.sort((a, b) => largo(b) - largo(a))[0];
  if (!raiz || largo(raiz) < 400) { const ps = [...document.querySelectorAll('p')].filter(p => p.textContent.trim().length > 80 && !p.closest(malo)), cuenta = new Map();
    for (const p of ps) { const pa = p.parentElement; cuenta.set(pa, (cuenta.get(pa) || 0) + p.textContent.trim().length); }
    const [mejor, n = 0] = [...cuenta].sort((a, b) => b[1] - a[1])[0] || [];
    const todo = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) if (!w.currentNode.parentElement.closest(malo)) n += w.currentNode.data.trim().length; return n; };
    const [suelto, m = 0] = cand.map(el => [el, todo(el)]).sort((a, b) => b[1] - a[1])[0] || [];   // v1.9: un artículo escrito con <div>, sin apenas <p>
    raiz = m >= 400 && m > 2 * n ? suelto : mejor || document.body; }
  const B = [], visto = new Set(), txt = el => (el.innerText || el.textContent || '').replace(/[ \t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const oculto = el => { const s = getComputedStyle(el); return s.display === 'none' || s.visibility === 'hidden'; };
  /* v1.9: el texto que va directamente en un <div> o una <section> (con sus negritas, enlaces…) es un párrafo más; y las tablas de datos, con sus celdas */
  const BLOQUE = 'address,article,blockquote,dd,details,div,dl,dt,fieldset,figure,h1,h2,h3,h4,h5,h6,hr,img,li,main,ol,p,pre,section,table,ul';
  const enLinea = c => /^(inline|contents|ruby)/.test(getComputedStyle(c).display) && !c.querySelector(BLOQUE);
  const linea = c => c.localName === 'br' ? '\n' : [...c.childNodes].map(n => n.nodeType === 3 ? n.data.replace(/\s+/g, ' ') : n.nodeType === 1 && !n.matches(malo) && !oculto(n) ? linea(n) : '').join('');
  const maqueta = t => /^(presentation|none)$/.test(t.getAttribute('role') || '') || !!t.querySelector('table,h1,h2,h3,h4,h5,h6') || [...t.rows].every(r => r.cells.length < 2) || [...t.rows].some(r => [...r.cells].some(c => c.textContent.trim().length > 1500));   // la tabla solo coloca cosas: se lee como texto
  const tabla = t => {
    const cap = t.caption && !oculto(t.caption) && txt(t.caption); if (cap) B.push({t: 'cap', x: cap});
    const filas = [...t.rows].filter(r => !oculto(r)).map(r => [...r.cells].filter(c => !oculto(c)).map(c => ({x: txt(c), h: c.localName === 'th' ? 1 : 0, c: c.colSpan, r: c.rowSpan}))).filter(f => f.length);
    const x = filas.map(f => f.map(c => c.x).join(' ')).join('\n'); if (x.trim()) B.push({t: 'tabla', x, filas}); t.querySelectorAll('img').forEach(im => img(im));
  };
  const anda = el => {
    let suelto = ''; const cierra = () => { const x = suelto.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); suelto = ''; if (/[\p{L}\p{N}]/u.test(x)) B.push({t: 'p', x}); };
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { suelto += c.data.replace(/\s+/g, ' '); continue; }
      if (c.nodeType !== 1 || c.matches(malo) || oculto(c)) continue;
      const t = c.localName;
      if (t === 'br' || !/^(p|h[1-6]|li|dd|dt|figcaption|blockquote|pre|img|table)$/.test(t) && enLinea(c)) { suelto += linea(c); continue; }
      cierra();
      if (/^h[1-6]$/.test(t)) { const x = txt(c); if (x) B.push({t: 'h' + Math.min(4, Math.max(2, +t[1])), x}); }
      else if (t === 'p' || t === 'figcaption' || t === 'dd' || t === 'dt') { const x = txt(c); if (x) B.push({t: t === 'figcaption' ? 'cap' : 'p', x}); c.querySelectorAll('img').forEach(im => img(im)); }
      else if (t === 'li') { const x = txt(c); if (x) B.push({t: 'li', x}); }
      else if (t === 'blockquote') { const x = txt(c); if (x) B.push({t: 'q', x}); }
      else if (t === 'pre') { const x = c.textContent; if (x.trim()) B.push({t: 'pre', x: x.slice(0, 20000)}); }
      else if (t === 'img') img(c);
      else if (t === 'table' && !maqueta(c)) tabla(c);
      else anda(c);
      if (B.length > 3000) return;
    }
    cierra();
  };
  const img = im => { const u = im.currentSrc || im.src; if (!/^https?:/.test(u) || visto.has(u) || (im.naturalWidth && im.naturalWidth < 120)) return; visto.add(u); B.push({t: 'img', src: u, alt: (im.alt || '').slice(0, 300)}); };
  anda(raiz);
  const meta = n => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || '';
  return {titulo: meta('og:title') || document.title, autor: meta('author') || meta('article:author'), sitio: meta('og:site_name') || location.hostname, lang: document.documentElement.lang || 'es', url: location.href, bloques: B};
}
const capX = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
async function capturaLegible(tabId) {
  const [{result: L}] = await B.scripting.executeScript({target: {tabId}, func: capLegible});
  if (!L || L.bloques.filter(b => b.t !== 'img').reduce((n, b) => n + b.x.length, 0) < 200) throw Error('No encuentro el texto del artículo en esta página.');
  const imgs = [], tipos = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp'};
  for (const b of L.bloques.filter(b => b.t === 'img').slice(0, 30)) try {
    const r = await fetch(b.src, {credentials: 'include'}), t = (r.headers.get('content-type') || '').split(';')[0], ext = tipos[t];
    const d = r.ok && ext && new Uint8Array(await r.arrayBuffer()); if (d && d.length < 3 * 1048576) { b.f = `img${imgs.length + 1}.${ext}`; imgs.push({f: b.f, t, d}); }
  } catch (e) {}
  const hoy = new Date(), cuerpo = [];
  let lista = false;
  for (const b of L.bloques) {
    if (b.t === 'li' && !lista) { cuerpo.push('<ul>'); lista = true; } else if (b.t !== 'li' && lista) { cuerpo.push('</ul>'); lista = false; }
    if (b.t === 'img') { if (b.f) cuerpo.push(`<p><img src="${b.f}" alt="${capX(b.alt)}"/></p>`); continue; }
    if (b.t === 'tabla') { const at = (k, v) => v > 1 ? ` ${k}="${v}"` : ''; cuerpo.push('<table>' + b.filas.map(f => '<tr>' + f.map(c => { const e = c.h ? 'th' : 'td'; return `<${e}${at('colspan', c.c)}${at('rowspan', c.r)}>${capX(c.x).replace(/\n/g, '<br/>')}</${e}>`; }).join('') + '</tr>').join('') + '</table>'); continue; }
    const x = capX(b.x).replace(/\n/g, '<br/>');
    cuerpo.push(b.t === 'li' ? `<li>${x}</li>` : b.t === 'q' ? `<blockquote><p>${x}</p></blockquote>` : b.t === 'pre' ? `<pre>${capX(b.x)}</pre>` : b.t === 'cap' ? `<p><small>${x}</small></p>` : /^h\d$/.test(b.t) ? `<${b.t}>${x}</${b.t}>` : `<p>${x}</p>`);
  }
  if (lista) cuerpo.push('</ul>');
  const tit = capX(L.titulo.trim() || L.url), id = 'urn:gpapers:web:' + Date.now().toString(36);
  const xhtml = `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" lang="${capX(L.lang)}"><head><meta charset="utf-8"/><title>${tit}</title></head><body>`
    + `<h1>${tit}</h1><p><small>${[L.autor, L.sitio].filter(Boolean).map(capX).join(' · ')}<br/>${capX(L.url)}<br/>${uiEn() ? 'Accessed on' : 'Consultada el'} ${hoy.getDate()}/${hoy.getMonth() + 1}/${hoy.getFullYear()}</small></p>${cuerpo.join('\n')}</body></html>`;
  const nav = `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${uiEn() ? 'Contents' : 'Índice'}</title></head><body><nav epub:type="toc"><ol><li><a href="texto.xhtml">${tit}</a></li></ol></nav></body></html>`;
  const opf = `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title>${tit}</dc:title><dc:language>${capX(L.lang)}</dc:language>${L.autor ? `<dc:creator>${capX(L.autor)}</dc:creator>` : ''}<dc:source>${capX(L.url)}</dc:source><meta property="dcterms:modified">${hoy.toISOString().slice(0, 19)}Z</meta></metadata>`
    + `<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="texto" href="texto.xhtml" media-type="application/xhtml+xml"/>${imgs.map((m, i) => `<item id="i${i + 1}" href="${m.f}" media-type="${m.t}"/>`).join('')}</manifest><spine><itemref idref="texto"/></spine></package>`;
  const cont = '<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
  const enc = new TextEncoder();
  return new Blob([capZip([['mimetype', enc.encode('application/epub+zip')], ['META-INF/container.xml', enc.encode(cont)], ['OEBPS/content.opf', enc.encode(opf)], ['OEBPS/nav.xhtml', enc.encode(nav)], ['OEBPS/texto.xhtml', enc.encode(xhtml)], ...imgs.map(m => ['OEBPS/' + m.f, m.d])])], {type: 'application/epub+zip'});
}
/* ZIP sin comprimir (lo justo para un EPUB): cabeceras locales, directorio central y CRC-32 */
const CAP_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const capCrc = d => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CAP_CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function capZip(files) {
  const enc = new TextEncoder(), partes = [], dir = []; let off = 0;
  for (const [nombre, d] of files) {
    const n = enc.encode(nombre), crc = capCrc(d), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    partes.push(new Uint8Array(h.buffer), n, d);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    dir.push(new Uint8Array(c.buffer), n); off += 30 + n.length + d.length;
  }
  const tam = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, tam, true); e.setUint32(16, off, true);
  return new Blob([...partes, ...dir, new Uint8Array(e.buffer)]);
}

/* ---- v1.7: el HTML de la página, en un solo archivo (como las instantáneas de Zotero): la página tal como se ve (con lo que ha dibujado su JavaScript),
   con sus estilos dentro y sus imágenes dentro (data:), sin scripts, para abrirla sin conexión aunque la web cambie o desaparezca.
   Las fuentes y los fondos de las hojas de estilo se quedan con su dirección (si no hay conexión, se ven con las fuentes de siempre). ---- */
function capHtmlPagina() {   // en la página: el HTML ya preparado, con marcas para lo que se baja desde la extensión (hojas de otro sitio e imágenes)
  const abs = (u, base) => { try { return new URL(u, base || location.href).href; } catch (e) { return u; } };
  const cssAbs = (t, base) => t.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (m, q, u) => !u.trim() || /^(data:|#|about:)/i.test(u.trim()) ? m : `url("${abs(u.trim(), base).replace(/"/g, '%22')}")`)
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => `@import "${abs(u, base)}"`);
  const hojas = new Map(), fuera = [];   // nodo <style>/<link> de la página → su CSS (o una marca si es de otro sitio y no se puede leer aquí)
  for (const s of document.styleSheets) { if (!s.ownerNode) continue; let t = null; try { t = [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) {}
    if (t != null) hojas.set(s.ownerNode, cssAbs(t, s.href || location.href)); else if (s.href) { hojas.set(s.ownerNode, `/*gpcss:${fuera.length}*/`); fuera.push(s.href); } }
  let adopt = ''; try { adopt = (document.adoptedStyleSheets || []).map(s => [...s.cssRules].map(r => r.cssText).join('\n')).join('\n'); } catch (e) {}
  const orig = [...document.documentElement.querySelectorAll('*')], clon = document.documentElement.cloneNode(true), copia = [...clon.querySelectorAll('*')], imgs = [], quitar = [];
  const img = u => { if (!/^(https?|blob):/i.test(u)) return u; let i = imgs.indexOf(u); if (i < 0) { if (imgs.length >= 400) return u; i = imgs.push(u) - 1; } return `gpimg:${i}`; };
  const ATTR_URL = ['href', 'src', 'poster', 'action', 'cite', 'background', 'data', 'formaction', 'xlink:href'];
  orig.forEach((o, i) => {
    const c = copia[i]; if (!c) return; const t = c.localName;
    if (/^(script|noscript|iframe|frame|frameset|object|embed|applet|portal|template|base)$/.test(t) || (t === 'link' && !hojas.has(o) && !/icon/i.test(o.rel)) || (t === 'meta' && /refresh|content-security-policy|content-type|charset/i.test((o.httpEquiv || '') + (o.getAttribute('charset') != null ? 'charset' : '')))) {
      if (/^i?frame$/.test(t) && o.src && /^https?:/.test(o.src)) { const a = document.createElement('a'); a.href = o.src; a.textContent = '[contenido incrustado: ' + o.src + ']'; a.style.cssText = 'display:block;padding:8px;border:1px dashed #999'; quitar.push([c, a]); }
      else quitar.push([c, null]); return;
    }
    if (hojas.has(o)) { const st = document.createElement('style'); if (o.media?.mediaText || o.getAttribute('media')) st.setAttribute('media', o.getAttribute('media')); st.textContent = hojas.get(o); quitar.push([c, st]); return; }
    for (const a of [...c.attributes]) {
      const n = a.name.toLowerCase(), v = a.value;
      if (n.startsWith('on') || /^\s*(javascript|vbscript):/i.test(v) || n === 'srcdoc' || n === 'nonce' || n === 'integrity') { c.removeAttribute(a.name); continue; }
      if (ATTR_URL.includes(n) && v && !v.startsWith('#') && !/^(data|mailto|tel):/i.test(v)) c.setAttribute(a.name, abs(v));
      if (n === 'style' && /url\(/i.test(v)) c.setAttribute('style', cssAbs(v, location.href));
    }
    if (t === 'img') { const u = o.currentSrc || o.src; if (u) c.setAttribute('src', img(u)); c.removeAttribute('srcset'); c.removeAttribute('sizes'); c.removeAttribute('loading'); c.removeAttribute('decoding'); }
    else if (t === 'source' && o.parentElement?.localName === 'picture') quitar.push([c, null]);
    else if (t === 'source' || t === 'video' || t === 'audio' || t === 'track') { c.removeAttribute('srcset'); if (t === 'video' && o.poster) c.setAttribute('poster', img(o.poster)); }
    else if (t === 'input') { if (/^(checkbox|radio)$/i.test(o.type)) { if (o.checked) c.setAttribute('checked', ''); else c.removeAttribute('checked'); } else if (!/^(password|file|hidden)$/i.test(o.type)) c.setAttribute('value', o.value); else if (/password/i.test(o.type)) c.removeAttribute('value'); }
    else if (t === 'textarea') c.textContent = o.value;
    else if (t === 'select') [...c.options].forEach((op, k) => { if (o.options[k]?.selected) op.setAttribute('selected', ''); else op.removeAttribute('selected'); });
    else if (t === 'canvas') try { const im = document.createElement('img'); im.src = o.toDataURL(); im.width = o.width; im.height = o.height; im.style.cssText = o.style.cssText; im.className = o.className; quitar.push([c, im]); } catch (e) {}
    else if (t === 'details' && o.open) c.setAttribute('open', '');
  });
  for (const [c, n] of quitar) if (n) c.replaceWith(n); else c.remove();
  const head = clon.querySelector('head') || clon.insertBefore(document.createElement('head'), clon.firstChild), hoy = new Date();
  const meta = (k, v) => { const m = document.createElement('meta'); m.setAttribute(k, v); return m; };
  const csp = meta('http-equiv', 'Content-Security-Policy'); csp.setAttribute('content', "script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'");
  const extra = document.createElement('style'); extra.textContent = adopt;
  head.prepend(meta('charset', 'utf-8'), csp, meta('name', 'gpaper-guardada'), ...(adopt ? [extra] : []));
  head.querySelector('meta[name="gpaper-guardada"]').setAttribute('content', `${location.href} · ${hoy.toISOString()}`);
  const html = `<!DOCTYPE html>\n<!-- Guardada con GPaper desde ${location.href.replace(/--/g, '%2D%2D')} el ${hoy.getDate()}/${hoy.getMonth() + 1}/${hoy.getFullYear()} -->\n` + clon.outerHTML;
  return {html, imgs, fuera, url: location.href, titulo: document.title};
}
const CAP_HTML_MAX = 40 * 1048576;   // como mucho unos 40 MB (las imágenes que no caben se quedan con su dirección)
async function capturaHtml(tabId, progreso = () => {}) {
  const tab = await B.tabs.get(tabId); if (!/^https?:/i.test(tab.url || '')) throw Error('El HTML de esta página no se puede guardar.');
  const [{result: R} = {}] = await B.scripting.executeScript({target: {tabId}, func: capHtmlPagina});
  if (!R?.html) throw Error('No se pudo leer el HTML de esta página.');
  let html = R.html, total = html.length;
  const baja = async (u, ms = 15000) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); try { const r = await fetch(u, {credentials: 'include', signal: ac.signal}); if (!r.ok) throw Error(r.status); return r; } finally { clearTimeout(t); } };
  for (const [i, href] of R.fuera.entries()) {   // hojas de estilo de otro sitio (la página no las deja leer; la extensión, sí)
    progreso(`Guardando el HTML de la página: estilos (${i + 1} de ${R.fuera.length})…`);
    let css = ''; try { css = (await (await baja(href)).text()).replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (m, q, u) => { u = u.trim(); if (!u || /^(data:|#|about:)/i.test(u)) return m; try { return `url("${new URL(u, href).href.replace(/"/g, '%22')}")`; } catch (e) { return m; } }).replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => { try { return `@import "${new URL(u, href).href}"`; } catch (e) { return m; } }); } catch (e) { css = `@import url("${href}");`; }
    html = html.replace(`/*gpcss:${i}*/`, () => css.replace(/<\/style/gi, '<\\/style')); total += css.length;
  }
  const datos = [];
  for (const [i, u] of R.imgs.entries()) {
    if (i % 5 === 0) progreso(`Guardando el HTML de la página: imágenes (${i + 1} de ${R.imgs.length})…`);
    let d = u;
    try { const b = await (await baja(u)).blob(); if (/^image\//.test(b.type) && b.size < 8 * 1048576 && total + b.size * 1.37 < CAP_HTML_MAX) { d = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(u); f.readAsDataURL(b); }); total += d.length; } } catch (e) {}
    datos.push(/^blob:/i.test(d) ? '' : d);
  }
  html = html.replace(/gpimg:(\d+)/g, (m, i) => (datos[+i] ?? m).replace(/"/g, '%22'));
  return new Blob([html], {type: 'text/html;charset=utf-8'});
}

// Service worker: caché primero. La app sale al instante desde la caché de su versión, aunque la red sea lenta o no haya.
// Cada versión (V) se guarda completa al instalarse y no se mezcla con otra: una versión nueva llega por detrás y la app avisa con «Recargar ahora».
// Por eso hay que subir la versión (aquí y APP_V en app.js) en cada publicación: si no cambia, el navegador no ve nada nuevo.
// v40.76: solo se descarga lo que ha cambiado. H lleva la huella de cada archivo (SHA-256, 8 cifras); lo que tiene la misma huella en la caché
// de la versión anterior se copia de ahí. Tras cambiar cualquier archivo de FILES: node .github/scripts/sw-huellas.js (lo comprueba prueba_version.js).
// Solo toca sus cachés: los datos de la aplicación (copia de sesión, estado de la interfaz) viven en IndexedDB y sobreviven a las actualizaciones.
const V = 'papers-v0.41.0', FILES = ['./', 'index.html', 'js/citar.js', 'style.css', 'movil.css', 'visor.css', 'bienvenida.css', 'js/i18n.js', 'js/i18n-en.js', 'js/movil.js', 'js/iconos.js', 'js/modelo.js', 'js/eventos.js', 'js/citas.js', 'js/bib.js', 'js/persistencia.js', 'js/importar.js', 'js/config.js', 'js/ayuda.js', 'js/lista.js', 'js/vista-lista.js', 'js/menu-tarjeta.js', 'js/edicion.js', 'js/notas.js', 'js/relaciones.js', 'js/grafo.js', 'js/relaciones-auto.js', 'js/gestor.js', 'js/arbol.js', 'js/drive.js', 'js/extras.js', 'js/proyectos.js', 'js/visor-funciones.js', 'js/visor-comun.js', 'js/visor.js', 'js/visor-anotar.js', 'js/visor-menu.js', 'js/visor-modos.js', 'js/bandeja.js', 'js/compartir.js', 'js/epub.js', 'js/visor-lectura.js', 'js/visor-herramientas.js', 'js/visor-lector.js', 'js/resumen.js', 'js/textos.js', 'js/trabajo.js', 'js/mudanza.js', 'js/panel.js', 'js/bienvenida.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'ejemplo_papers.json', 'ejemplo_papers_en.json', 'privacidad.html', 'condiciones.html'];
const H = {'index.html': '646e559c', 'js/citar.js': '3fecb9f9', 'style.css': '99e661f2', 'movil.css': 'dac85906', 'visor.css': 'daa11f03', 'bienvenida.css': 'd2682a4f', 'js/i18n.js': '6faa60b5', 'js/i18n-en.js': 'b27c8775', 'js/movil.js': '8f69985e', 'js/iconos.js': 'd7b0bc38', 'js/modelo.js': '5fad3dfb', 'js/eventos.js': '68cc7a72', 'js/citas.js': '2ad1f9c7', 'js/bib.js': 'a0339a01', 'js/persistencia.js': '7c9ef44c', 'js/importar.js': 'bfab4526', 'js/config.js': '2bea11f2', 'js/ayuda.js': 'cab1e60e', 'js/lista.js': 'e9fcbe6a', 'js/vista-lista.js': '4a9a74f0', 'js/menu-tarjeta.js': 'fae0ca53', 'js/edicion.js': '2285e791', 'js/notas.js': '49b73c1f', 'js/relaciones.js': 'f5586af6', 'js/grafo.js': 'b1b2e7cc', 'js/relaciones-auto.js': '12ca9f23', 'js/gestor.js': 'df836493', 'js/arbol.js': 'f9fe6229', 'js/drive.js': 'ea0d2a1b', 'js/extras.js': 'ee39f848', 'js/proyectos.js': '31e4ca30', 'js/visor-funciones.js': 'eea03620', 'js/visor-comun.js': 'b4a86453', 'js/visor.js': '34e90937', 'js/visor-anotar.js': '6539b43b', 'js/visor-menu.js': 'e4570ec8', 'js/visor-modos.js': '7b8550dd', 'js/bandeja.js': 'ff3bb8b6', 'js/compartir.js': '5b7089e5', 'js/epub.js': '73266112', 'js/visor-lectura.js': '6644da19', 'js/visor-herramientas.js': '79c2819c', 'js/visor-lector.js': '1749b0c8', 'js/resumen.js': '6bf2ae21', 'js/textos.js': '34402091', 'js/trabajo.js': '31870420', 'js/mudanza.js': '3f97490e', 'js/panel.js': '81017d8c', 'js/bienvenida.js': '079939b7', 'app.js': 'aff7283f', 'manifest.json': '0120755a', 'icon-192.png': '72f7a703', 'icon-512.png': 'e434beb0', 'icon-maskable-192.png': '85740841', 'icon-maskable-512.png': '5d09e98a', 'ejemplo_papers.json': '055c29bd', 'ejemplo_papers_en.json': '6a65a485', 'privacidad.html': '456cf189', 'condiciones.html': '4737f7f3'};
/* v40.49: una respuesta que llegó redirigida (en gpaper.es, Cloudflare Pages manda «index.html» a «/») no se puede usar para abrir la página:
   se guarda una copia limpia. Sin esto, la app no abriría sin conexión. */
const clean = r => r.redirected ? r.blob().then(b => new Response(b, {status: r.status, statusText: r.statusText, headers: r.headers})) : Promise.resolve(r);
const HK = f => f === './' ? 'index.html' : f;   // «./» es la misma página que index.html
const huella = b => crypto.subtle.digest('SHA-256', b).then(d => [...new Uint8Array(d).slice(0, 4)].map(x => x.toString(16).padStart(2, '0')).join(''));
async function getFile(f, olds) {   // de una versión anterior si no ha cambiado; si no, de la red (sin la caché HTTP)
  const h = H[HK(f)];
  if (h) for (const o of olds) { const r = await o.match(f); if (r && r.headers.get('X-GP-H') === h) return r; }
  const r = await fetch(new Request(f, {cache: 'reload'})); if (!r.ok) throw Error('sin ' + f);
  const b = await r.arrayBuffer(), hd = new Headers(r.headers); hd.delete('Content-Encoding'); hd.delete('Content-Length');
  if (h && await huella(b) === h) hd.set('X-GP-H', h);   // solo se marca si es de verdad lo de esta versión (una caché intermedia podría dar lo de antes)
  return new Response(b, {status: r.status, statusText: r.statusText, headers: hd});   // copia limpia, aunque llegara redirigida (v40.49)
}
self.addEventListener('install', e => { e.waitUntil((async () => {
  const olds = await Promise.all((await caches.keys()).filter(k => /^papers-v/.test(k) && k !== V).map(k => caches.open(k))), c = await caches.open(V);
  await Promise.all(FILES.map(f => getFile(f, olds).then(r => c.put(f, r))));
})()); self.skipWaiting(); });
// Las librerías del visor de PDF (lib/: PDF.js y pdf-lib, unos 5 MB) no se descargan al instalar: solo la primera vez que se abre un PDF.
// Van en su propia caché, que no se borra con cada versión de la app (solo cambia si cambian las librerías: subir LIBV).
const LIBV = 'papers-lib-pdfjs-4.10.38';
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== LIBV && k !== SHARE && k !== EXT).map(k => caches.delete(k)))).then(() => clients.claim())));
const net = req => fetch(req, {cache: 'no-cache'}).then(clean).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(ca => ca.put(req, c)); } return r; });
/* v40.7: de otras webs solo se guardan las imágenes (portadas), en su propia caché y como mucho las EXT_MAX últimas. Antes se guardaba todo lo de fuera
   (cada consulta a CrossRef, OpenAlex, doi.org…) en la caché de la versión, y las respuestas «opacas» ocupan unos 7 MB cada una en la cuota de Chrome. */
const EXT = 'gp-ext', EXT_MAX = 80;
const extImg = req => fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(EXT).then(async ca => { await ca.put(req, c); const ks = await ca.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - EXT_MAX))) await ca.delete(k); }).catch(() => {}); } return r; });
/* «Compartir → GPaper» (v40): Android manda lo compartido por POST a ./compartir (share_target de manifest.json, también desde la app Android).
   Los PDF y EPUB se dejan en la caché «gp-share» y se abre la app con ?share=1&title=…&text=…&url=…; la app los lleva a la bandeja (shareIn). */
const SHARE = 'gp-share';
async function shareTake(req) {
  const back = new URL('./index.html', self.registration.scope);
  try {
    const fd = await req.formData(), files = fd.getAll('docs').filter(f => f && typeof f === 'object' && f.size), c = await caches.open(SHARE);
    await Promise.all(files.map((f, i) => c.put(new Request(`./compartido/${Date.now()}-${i}`), new Response(f, {headers: {'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || 'documento')}}))));
    back.searchParams.set('share', String(files.length));
    for (const k of ['title', 'text', 'url']) { const v = fd.get(k); if (typeof v === 'string' && v) back.searchParams.set(k, v.slice(0, 2000)); }
  } catch (e) { back.searchParams.set('share', 'error'); }
  return Response.redirect(back.href, 303);
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method === 'POST' && u.origin === location.origin && /\/compartir$/.test(u.pathname)) return e.respondWith(shareTake(req));
  if (req.method !== 'GET' || /(^|\.)google(apis)?\.com$/.test(u.hostname)) return;   // Google (acceso y Drive) va siempre directo: nunca se guarda en caché
  if (u.origin !== location.origin) { if (req.destination === 'image') e.respondWith(extImg(req).catch(() => caches.match(req, {cacheName: EXT}).then(r => r || Response.error()))); return; }   // las consultas a las API van siempre a la red, sin guardarse
  if (/\/lib\//.test(u.pathname)) return e.respondWith(caches.open(LIBV).then(c => c.match(req).then(r => r || fetch(req).then(x => { if (x.ok) c.put(req, x.clone()); return x; }))));   // PDF.js y pdf-lib: de su caché (se descargan la primera vez)
  // archivos de la aplicación: de la caché de esta versión (la página principal, con o sin ?parámetros); si falta algo, de la red
  const key = req.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname) ? 'index.html' : req;
  e.respondWith(caches.open(V).then(c => c.match(key, {ignoreSearch: true})).then(r => r || net(req)).catch(() => caches.match(key, {ignoreSearch: true})));
});

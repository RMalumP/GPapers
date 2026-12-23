// Service worker: caché primero. La app sale al instante desde la caché de su versión, aunque la red sea lenta o no haya.
// Cada versión (V) se guarda completa al instalarse y no se mezcla con otra: una versión nueva llega por detrás y la app avisa con «Recargar ahora».
// Por eso hay que subir la versión (aquí y APP_V en app.js) en cada publicación: si no cambia, el navegador no ve nada nuevo.
// v40.76: solo se descarga lo que ha cambiado. H lleva la huella de cada archivo (SHA-256, 8 cifras); lo que tiene la misma huella en la caché
// de la versión anterior se copia de ahí. Tras cambiar cualquier archivo de FILES: node .github/scripts/sw-huellas.js (lo comprueba prueba_version.js).
// Solo toca sus cachés: los datos de la aplicación (copia de sesión, estado de la interfaz) viven en IndexedDB y sobreviven a las actualizaciones.
const V = 'papers-v0.67.0', FILES = ['./', 'index.html', 'js/citar.js', 'style.css', 'movil.css', 'visor.css', 'bienvenida.css', 'js/i18n.js', 'js/i18n-en.js', 'js/movil.js', 'js/iconos.js', 'js/modelo.js', 'js/eventos.js', 'js/citas.js', 'js/bib.js', 'js/persistencia.js', 'js/importar.js', 'js/config.js', 'js/ayuda.js', 'js/lista.js', 'js/vista-lista.js', 'js/menu-tarjeta.js', 'js/edicion.js', 'js/notas.js', 'js/relaciones.js', 'js/grafo.js', 'js/relaciones-auto.js', 'js/gestor.js', 'js/arbol.js', 'js/drive.js', 'js/extras.js', 'js/proyectos.js', 'js/visor-funciones.js', 'js/visor-comun.js', 'js/visor.js', 'js/visor-anotar.js', 'js/visor-menu.js', 'js/visor-modos.js', 'js/leer-pdf.js', 'js/bandeja.js', 'js/compartir.js', 'js/epub.js', 'js/epub-citas.js', 'js/visor-lectura.js', 'js/visor-herramientas.js', 'js/visor-citas.js', 'js/visor-lector.js', 'js/resumen.js', 'js/tabla.js', 'js/textos.js', 'js/trabajo.js', 'js/mudanza.js', 'js/panel.js', 'js/bienvenida.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'icon-atajo-nuevo-96.png', 'icon-atajo-nuevo-192.png', 'icon-atajo-doi-96.png', 'icon-atajo-doi-192.png', 'icon-atajo-leer-96.png', 'icon-atajo-leer-192.png', 'ejemplo_papers.json', 'ejemplo_papers_en.json', 'privacidad.html', 'condiciones.html'];
const H = {'index.html': 'a6167885', 'js/citar.js': '87e37516', 'style.css': 'dad23e28', 'movil.css': 'a60be462', 'visor.css': '4591710a', 'bienvenida.css': 'c0f976d3', 'js/i18n.js': '91760bfe', 'js/i18n-en.js': '8be4b339', 'js/movil.js': '086d44c3', 'js/iconos.js': 'bdf01636', 'js/modelo.js': 'f19dd893', 'js/eventos.js': 'e246a60d', 'js/citas.js': '647071ee', 'js/bib.js': '8332d283', 'js/persistencia.js': '9152234c', 'js/importar.js': 'e5466021', 'js/config.js': '1e2d06e8', 'js/ayuda.js': 'ba97df81', 'js/lista.js': 'b961fd48', 'js/vista-lista.js': '7dbe37f4', 'js/menu-tarjeta.js': '5fc9b397', 'js/edicion.js': '607630ae', 'js/notas.js': 'f08e87ba', 'js/relaciones.js': '65c09287', 'js/grafo.js': 'ece329dc', 'js/relaciones-auto.js': '219736a5', 'js/gestor.js': '445c00e7', 'js/arbol.js': '817ae3b5', 'js/drive.js': '1fd5e131', 'js/extras.js': 'e0e0b68f', 'js/proyectos.js': 'c6551714', 'js/visor-funciones.js': 'f89c8c34', 'js/visor-comun.js': 'f0b1a5d0', 'js/visor.js': '4737bf7c', 'js/visor-anotar.js': 'ca4aeca7', 'js/visor-menu.js': '761065cc', 'js/visor-modos.js': '88105556', 'js/leer-pdf.js': '47d9bbe6', 'js/bandeja.js': 'd73b96fb', 'js/compartir.js': 'bb0c5678', 'js/epub.js': 'b6b8445a', 'js/epub-citas.js': 'c7f6f769', 'js/visor-lectura.js': '57a16324', 'js/visor-herramientas.js': '40163df2', 'js/visor-citas.js': 'afd4795e', 'js/visor-lector.js': 'a0bea29b', 'js/resumen.js': 'ad5e87e9', 'js/tabla.js': '323aaede', 'js/textos.js': '5049b45f', 'js/trabajo.js': '1bdd5370', 'js/mudanza.js': '3f97490e', 'js/panel.js': '9a36aa52', 'js/bienvenida.js': '6a048cf3', 'app.js': '1b265fae', 'manifest.json': '062f4728', 'icon-192.png': '72f7a703', 'icon-512.png': 'e434beb0', 'icon-maskable-192.png': '85740841', 'icon-maskable-512.png': '5d09e98a', 'icon-atajo-nuevo-96.png': '5d6f9734', 'icon-atajo-nuevo-192.png': '1ac6af37', 'icon-atajo-doi-96.png': '4069af75', 'icon-atajo-doi-192.png': '021e64e0', 'icon-atajo-leer-96.png': '1fdbf0d1', 'icon-atajo-leer-192.png': 'eea1adcc', 'ejemplo_papers.json': '055c29bd', 'ejemplo_papers_en.json': '6a65a485', 'privacidad.html': 'c578a06e', 'condiciones.html': '4737f7f3'};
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
/* «Compartir → GPapers» (v40): Android manda lo compartido por POST a ./compartir (share_target de manifest.json, también desde la app Android).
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

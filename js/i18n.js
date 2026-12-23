'use strict';
/* ===== Idioma de la interfaz: español o inglés =====
   El ajuste vive solo en este navegador (localStorage «gp-lang»: 'auto', 'es' o 'en'); se cambia en Configuración → Apariencia → Idioma.
   «Automático» sigue al sistema: español si el primer idioma del navegador es español (o catalán, gallego o euskera), inglés en los demás casos.
   Los textos de la app están escritos en español dentro del código. En inglés, este archivo carga el diccionario (js/i18n-en.js) y traduce
   la página al vuelo: el texto, los títulos (title), los placeholder, aria-label y alt, y los avisos nativos (alert, confirm, prompt).
   - Se traduce lo que se escribe con innerHTML, insertAdjacentHTML o textContent en el momento (así lo que se lee justo después ya está en inglés),
     y lo demás (elementos creados a mano, title= …) con un MutationObserver.
   - Cada texto se busca entero en el diccionario; las claves con «#» son patrones (el «#» vale por un número o un nombre). Con «#1», «#2»…
     la traducción puede cambiar el orden de lo que va en cada «#».
   - Nunca se tocan las notas editables, los cuadros de texto, el texto de los PDF ni el de los EPUB (I18N_SKIP), ni lo que lleve translate="no".
   - Las citas exportadas tienen su propio idioma (en cada estilo): esto no las cambia.
   También lo usan el complemento de Word, la extensión del navegador (navegador/empaquetar.py copia este archivo dentro) y su página de conectar:
   cada uno dice su diccionario con data-dict en su <script> (varios, separados por espacios; el último manda; vacío = ninguno). */
const LANG_KEY = 'gp-lang';
const langPref = () => { try { const v = localStorage.getItem(LANG_KEY); return v === 'es' || v === 'en' ? v : 'auto'; } catch (e) { return 'auto'; } };
const langSys = () => { const L = navigator.languages?.length ? navigator.languages : [navigator.language || 'es']; return /^(es|ca|gl|eu)\b/i.test(L[0] || '') ? 'es' : 'en'; };
const UI_LANG = langPref() === 'auto' ? langSys() : langPref();
const isEn = () => UI_LANG === 'en';
const uiLoc = () => isEn() ? 'en-GB' : 'es-ES';   // fechas y números de la interfaz, en su idioma
function langSet(v) {   // cambia el idioma y recarga (la copia de trabajo se guarda antes)
  try { if (v === 'es' || v === 'en') localStorage.setItem(LANG_KEY, v); else localStorage.removeItem(LANG_KEY); } catch (e) {}
  if ((v === 'auto' ? langSys() : v) === UI_LANG) { if (typeof drawCfg === 'function' && document.querySelector('#cfg')?.open) drawCfg(); return; }
  const go = () => location.reload();
  try { (typeof sessionNow === 'function' ? sessionNow() : Promise.resolve()).then(go, go); } catch (e) { go(); }
}
const I18N_SKIP = 'script,style,textarea,[contenteditable],.textLayer,#epDoc,[translate="no"]';   // su contenido no se toca (en los cuadros de texto, sí su placeholder y su title)
const I18N_SKIPA = '.textLayer,#epDoc,[translate="no"],[contenteditable] *';   // aquí no se tocan ni los atributos
const I18N_ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'data-short'];   // data-short: el nombre corto que pone el CSS en el móvil
const I18N = {D: null, P: new Map(), cache: new Map(), miss: new Set()};
const i18nMissing = () => [...I18N.miss];   // textos en español que se han visto sin traducción (pueden ser datos del usuario)
const tr = s => I18N.D ? i18nTr(s) : s;   // para el código: traduce un texto suelto (en español no hace nada)
function trLines(s) {   // un aviso de varias líneas: se traduce entero y los saltos se ponen tras las mismas frases
  const t = tr(s); if (t === s || !s.includes('\n') || t.includes('\n')) return t;
  const ends = x => (x.match(/[.?!](?=\s|$)/g) || []).length, cut = s.split('\n').slice(0, -1).map((_, i, a) => ends(a.slice(0, i + 1).join(' ')));
  let n = 0; return t.replace(/([.?!])\s+/g, (m, p) => cut.includes(++n) ? p + '\n' : m);
}
function i18nTr(s, deep) {
  if (typeof s !== 'string' || !s || !/[A-Za-zÀ-ÿ]{2}/.test(s) && !I18N.D.has(s.trim())) return s;
  let r = I18N.cache.get(s); if (r !== undefined) return r;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2].replace(/\s+/g, ' ');
  const t = (deep || 0) > 3 ? I18N.D.get(core) : i18nCore(core, (deep || 0) + 1);
  r = t === undefined ? s : m[1] + t + m[3];
  if (t === undefined && !deep && I18N.miss.size < 500 && I18N_ES.test(core)) I18N.miss.add(core);   // para el mantenimiento: i18nMissing() en la consola
  if (I18N.cache.size > 30000) I18N.cache.clear(); I18N.cache.set(s, r); return r;
}
function i18nCore(s, d) {   // el texto entero; si no, sin adornos (iconos delante, flechas o «:» detrás); si no, un patrón; si no, cada trozo entre « · »
  let t = I18N.D.get(s); if (t !== undefined) return t;
  const a = /^([^\p{L}\p{N}«"'(¿¡\[]*)(.*?)([\s:.…▲▼▸▾▴›‹→]*)$/u.exec(s), dec = a && (a[1] || a[3]) && a[2];
  if (dec && a[1] && a[3]) { t = I18N.D.get(a[2] + a[3]); if (t !== undefined) return a[1] + t; }   // «⚠ … Verificar.»: la clave lleva su punto
  if (dec) { t = I18N.D.get(a[2]); if (t !== undefined) return a[1] + t + a[3];
    for (let i = 1; i < a[1].length; i++) if (a[1][i - 1] === ' ') { t = I18N.D.get(a[1].slice(i) + a[2]); if (t !== undefined) return a[1].slice(0, i) + t + a[3]; } }   // «✓ 🤏 Pellizcar…»: la clave lleva su icono
  t = i18nPat(s, d); if (t !== undefined) return t;
  if (dec) { t = i18nPat(a[2], d); if (t !== undefined) return a[1] + t + a[3]; }
  if (s.includes(' · ')) { const P = s.split(' · '), Q = P.map(x => i18nTr(x, d)); if (Q.some((x, i) => x !== P[i])) return Q.join(' · '); }
  t = i18nPat(s, d, true); if (t !== undefined) return t;
  if (dec) { t = i18nPat(a[2], d, true); if (t !== undefined) return a[1] + t + a[3]; }
}
function i18nCap(x, d) {   // lo que va en un «#»: se traduce si se puede (también una lista «a, b, c»)
  const k = x.trim(); if (!k) return x;
  let v = i18nTr(k, d); if (v === k && k.includes(', ')) { const P = k.split(', '), Q = P.map(y => i18nTr(y, d)); if (Q.some((y, i) => y !== P[i])) v = Q.join(', '); }
  return v === k ? x : x.replace(k, v);
}
const I18N_ES = /(^|[\s(«])(de|del|la|las|los|el|que|en|con|para|por|una|se|sin|al|lo|su|sus|más|también|está|están)(?=[\s,.:;)»]|$)/i;
function i18nPat(s, d, any) {   // claves con «#»: se prueban las que comparten alguna palabra con el texto, de la más concreta (más texto fijo) a la menos
  if (s.length > 1500) return;
  const seen = new Set(), ok = [];
  for (const w of new Set(s.toLowerCase().match(/[a-záéíóúüñ]{2,}/g) || [])) for (const p of I18N.P.get(w) || []) {
    if (seen.has(p)) continue; seen.add(p); const m = p.re.exec(s); if (m) ok.push([p, m]);
  }
  ok.sort((x, y) => y[0].n - x[0].n);
  for (const [p, m] of ok) {   // sin «any», no vale un patrón que deja en español lo que va en sus «#» (sería un patrón demasiado general)
    if (p.n < 6 && !m.slice(1).every(x => /^[\d\s.,:%/–-]*$/.test(x))) continue;   // «de #», «# y #»…: solo con números
    const g = m.slice(1).map(x => i18nCap(x, d)); if (!any && g.some(x => I18N_ES.test(x))) continue;
    let i = 0; return p.v.replace(/#(\d)?/g, (_, n) => n ? g[n - 1] ?? '' : g[i++] ?? '');
  }
}
function i18nLoad(dict) {   // se puede llamar varias veces: lo último manda (el diccionario de Word va encima del de la app)
  const mas = !!I18N.D; if (mas) I18N.cache.clear(); else I18N.D = new Map();
  for (const [k, v] of Object.entries(dict)) {
    if (!k.includes('#') || /^#[^\s#]/.test(k) && !/\s/.test(k)) { I18N.D.set(k, v); continue; }
    const lit = k.split('#').join(' ').toLowerCase().match(/[a-záéíóúüñ]{2,}/g); if (!lit) continue;
    const re = new RegExp('^' + k.split('#').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
    const p = {re, v, n: k.replace(/#/g, '').length}; let best = lit[0]; for (const w of lit) if (w.length > best.length) best = w;
    if (!I18N.P.has(best)) I18N.P.set(best, []); I18N.P.get(best)[mas ? 'unshift' : 'push'](p);
  }
}
/* ---- Traducir el DOM ---- */
const i18nSkip = el => !!el.closest?.(I18N_SKIP), i18nSkipA = el => !!el.closest?.(I18N_SKIPA);
function i18nAttrs(el) {
  for (const a of I18N_ATTRS) { const v = el.getAttribute(a); if (v) { const t = i18nTr(v); if (t !== v) el.setAttribute(a, t); } }
  if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) { const t = i18nTr(el.value); if (t !== el.value) el.value = t; }
}
function i18nText(n) { const v = n.data, t = i18nTr(v); if (t !== v) n.data = t; }
function i18nTree(root) {
  if (!I18N.D || !root) return;
  if (root.nodeType === 3) { if (!root.parentElement || !i18nSkip(root.parentElement)) i18nText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1) { if (!i18nSkipA(root)) i18nAttrs(root); if (i18nSkip(root)) return; }
  const w = document.createTreeWalker(root, 5, {acceptNode: n => n.nodeType === 1 && n.matches(I18N_SKIP) ? (n.matches(I18N_SKIPA) ? 2 : (i18nAttrs(n), 2)) : 1});
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? i18nText(n) : i18nAttrs(n);
}
const I18N_CSS = `body.fdoc::after{content:"Drop the PDF or EPUB onto a paper to link it, or elsewhere for the «PDFs to cite» tray"}
body.fdrop::after{content:"Drop here to import (.bib, .ris, .nbib, .enw, .csv, .txt, CSL-JSON) or open a project (.json)"}
html.mv #mvHdrRow>button[data-onclick="save(false)"]::after{content:"Save"}
html.mv #mvNav [data-mv=cfg] .mvl::after,html.mv #mvNav #mvIb:not([hidden])~[data-mv=cfg] .mvl::after{content:"Settings"}
@media (max-width:339px){html.mv #mvNav [data-mv=cfg] .mvl::after{content:"Settings"}}
html.mv #sg-search .sgh .sh::after{content:"Search"}`;   // los textos que pone el CSS (content:"…" en style.css y movil.css)
function i18nStart() {
  document.documentElement.lang = 'en';
  const st = document.createElement('style'); st.textContent = I18N_CSS; document.head.appendChild(st);
  const O = (proto, prop, after) => { const d = Object.getOwnPropertyDescriptor(proto, prop); if (!d?.set) return;
    Object.defineProperty(proto, prop, {...d, set(v) { d.set.call(this, v); if (this.isConnected) after(this); }}); };   // lo que aún no está en la página (p. ej. la capa de texto de PDF.js) se mira al insertarlo
  O(Element.prototype, 'innerHTML', el => i18nTree(el));
  O(Node.prototype, 'textContent', el => i18nTree(el));
  const iah = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function (pos, html) {
    const p = /^(beforebegin|afterend)$/i.test(pos) ? this.parentNode : this; if (!p || !p.isConnected) return iah.call(this, pos, html);
    const before = new Set(p.childNodes); iah.call(this, pos, html);
    for (const n of p.childNodes) if (!before.has(n)) i18nTree(n);
  };
  for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f]; if (o) window[f] = function (m, ...a) { return o.call(this, tr(m == null ? m : String(m)), ...a); }; }
  const mo = new MutationObserver(L => { for (const r of L) {
    if (r.type === 'childList') r.addedNodes.forEach(i18nTree);
    else if (r.type === 'characterData') { if (r.target.parentElement && !i18nSkip(r.target.parentElement)) i18nText(r.target); }
    else if (!i18nSkipA(r.target)) { const v = r.target.getAttribute(r.attributeName); if (v) { const t = i18nTr(v); if (t !== v) r.target.setAttribute(r.attributeName, t); } }
  } });
  mo.observe(document.documentElement, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS});
  i18nTree(document.documentElement);
}
/* El diccionario (solo en inglés); al cargarse llama a i18nLoad e i18nStart. En el proceso de fondo de la extensión y dentro de una página ajena no hay <script> propio: lo carga navegador/extension/idioma.js */
if (isEn() && typeof document !== 'undefined' && document.currentScript) for (const d of (document.currentScript.dataset.dict ?? 'js/i18n-en.js').split(' ').filter(Boolean)) document.write(`<script src="${d}"><\/script>`);

'use strict';
/* ===== Eventos de la interfaz =====
   El HTML no lleva onclick en línea (la CSP de index.html los bloquea): cada elemento dice qué hacer en data-on<evento>, p. ej. data-onclick="openPaper('p1')".
   Ese texto no se evalúa como JavaScript: lo lee onParse, un minilenguaje de llamadas y lecturas separadas por «;» (a.b(args).c(), 'texto', "texto",
   números, true/false/null, [listas], this = el elemento, event = el evento, y ! o + delante). Los nombres se buscan en ON_VARS (más abajo) y, si no, entre las funciones de la aplicación (ver onFn). */
const ON_EV = ['click', 'change', 'input', 'keydown', 'contextmenu', 'mousedown', 'pointerdown', 'dblclick', 'toggle', 'error'], ON_CAPT = new Set(['toggle', 'error']);   // toggle y error no burbujean
const ON_AST = new Map();
function onParse(src) {
  let i = 0; const s = src, bad = () => { throw new SyntaxError(`data-on no válido (posición ${i}): ${s}`); };
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; }, eat = c => { ws(); if (s[i] === c) { i++; return true; } return false; };
  const str = () => { const q = s[i++]; let o = ''; while (i < s.length && s[i] !== q) { if (s[i] === '\\') { i++; o += {n: '\n', t: '\t'}[s[i]] ?? s[i]; } else o += s[i]; i++; } if (s[i++] !== q) bad(); return o; };
  const id = () => { ws(); const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; return m[0]; };
  const args = () => { const a = []; if (eat(')')) return a; do a.push(expr()); while (eat(',')); if (!eat(')')) bad(); return a; };
  function expr() {
    ws(); const c = s[i];
    if (c === '!') { i++; return {t: 'not', e: expr()}; }
    if (c === '+') { i++; return {t: 'num', e: expr()}; }
    if (c === '-' || /\d/.test(c)) { const m = /^-?\d+(\.\d+)?/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; return {t: 'lit', v: +m[0]}; }
    if (c === "'" || c === '"') return {t: 'lit', v: str()};
    if (c === '[') { i++; const a = []; if (!eat(']')) { do a.push(expr()); while (eat(',')); if (!eat(']')) bad(); } return {t: 'arr', a}; }
    const root = id(); if (root === 'true' || root === 'false' || root === 'null') return {t: 'lit', v: root === 'null' ? null : root === 'true'};
    const ops = []; for (;;) { if (eat('.')) ops.push({p: id()}); else if (eat('(')) ops.push({a: args()}); else break; }
    return {t: 'ref', root, ops};
  }
  const out = []; do { ws(); if (i < s.length) out.push(expr()); } while (eat(';')); ws(); if (i < s.length) bad();
  return out;
}
/* Defensa en profundidad: un data-on solo llama a funciones de la aplicación (o a lo que da ON_VARS). Ni window, ni document, ni el almacenamiento,
   ni funciones del navegador (fetch, eval…): aunque un texto ajeno llegara a un data-on, no podría leer la sesión ni enviar nada fuera. */
const ON_NAT = /\{\s*\[native code\]\s*\}\s*$/;
const onHas = k => k === 'this' || k === 'event' || Object.hasOwn(ON_VARS, k) || !!onFn(k);   // ¿un data-on puede usar este nombre? (lo comprueban las pruebas)
const onFn = k => { const f = Object.hasOwn(window, k) ? window[k] : undefined; return typeof f === 'function' && !ON_NAT.test(Function.prototype.toString.call(f)) ? f : undefined; };
const onBad = v => v === window || v === document || v === Function || typeof Storage === 'function' && v instanceof Storage || typeof Window === 'function' && v instanceof Window || typeof Document === 'function' && v instanceof Document;
function onEval(n, el, ev) {
  if (n.t === 'lit') return n.v;
  if (n.t === 'not') return !onEval(n.e, el, ev);
  if (n.t === 'num') return +onEval(n.e, el, ev);
  if (n.t === 'arr') return n.a.map(x => onEval(x, el, ev));
  let self, v = n.root === 'this' ? el : n.root === 'event' ? ev : Object.hasOwn(ON_VARS, n.root) ? ON_VARS[n.root] : onFn(n.root);
  if (v === undefined && n.root !== 'this') throw new ReferenceError(`data-on: «${n.root}» no existe`);
  for (const o of n.ops) { if (o.p) { self = v; v = v[o.p]; if (onBad(v)) throw new ReferenceError(`data-on: «${o.p}» no se puede usar`); } else { v = v.apply(self, o.a.map(x => onEval(x, el, ev))); self = undefined; if (onBad(v)) throw new ReferenceError('data-on: resultado no permitido'); } }
  return v;
}
const onRun = (src, el, ev) => { let a = ON_AST.get(src); if (!a) ON_AST.set(src, a = onParse(src)); for (const n of a) onEval(n, el, ev); };
for (const type of ON_EV) document.addEventListener(type, e => {   // se registra antes que ningún otro: así va primero, como iban los onclick en línea
  const at = 'data-on' + type;
  for (let el = e.target instanceof Element ? e.target : e.target?.parentElement; el; el = ON_CAPT.has(type) ? null : el.parentElement) {
    const src = el.getAttribute(at); if (src === null) continue;
    const ev = new Proxy(e, {get: (t, k) => k === 'currentTarget' ? el : typeof t[k] === 'function' ? t[k].bind(t) : t[k]});   // como en línea: currentTarget es el elemento
    try { TYPING = type === 'input'; onRun(src, el, ev); } catch (x) { console.error(x); } finally { TYPING = false; }
    if (e.cancelBubble) { e.stopImmediatePropagation(); break; }   // stopPropagation() en un manejador también para a los demás oyentes del documento
  }
}, ON_CAPT.has(type));
/* Teclado: lo que se pulsa con el ratón sin ser un botón de verdad (títulos, filtros, cabeceras de la tabla) lleva tabindex y responde a Intro y, salvo los enlaces, a Espacio.
   Si al pulsarlo se repinta, el foco vuelve al mismo sitio. */
document.addEventListener('keydown', e => {
  const el = e.target; if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.key !== 'Enter' && e.key !== ' ' || !el.matches?.('[data-onclick][tabindex]:not(button,input,select,textarea,summary,a[href])')) return;
  if (e.key === ' ' && el.getAttribute('role') === 'link') return;
  e.preventDefault(); const box = el.closest('[id]'), src = el.getAttribute('data-onclick'); el.click();
  if (el.isConnected) { if (el.matches('.chip[aria-pressed]:not(.ex)')) el.setAttribute('aria-pressed', String(el.classList.contains('on'))); }
  else if (box?.isConnected && (!document.activeElement || document.activeElement === document.body)) [...box.querySelectorAll('[data-onclick][tabindex]')].find(x => x.getAttribute('data-onclick') === src)?.focus();
});

/* ===== Eventos: lo que usan los data-on… del HTML (arriba, «Eventos de la interfaz») =====
   ON_VARS da acceso a las variables y funciones flecha (const/let no están en window); las funciones normales se encuentran solas. */
const ON_VARS = {
  get $() { return $; }, get F() { return F; }, get D() { return D; }, get GR() { return GR; }, get LK() { return LK; }, get SV() { return SV; },
  get CU() { return CU; }, get CTS() { return CTS; }, get DP_IGN() { return DP_IGN; }, get ALL_FOLD() { return ALL_FOLD; }, get DATA_FOLD() { return DATA_FOLD; }, get CITE_OPEN() { return CITE_OPEN; },
  get HELP_OPEN() { return HELP_OPEN; }, get CFG_OPEN() { return CFG_OPEN; }, get NOTE_FOLD() { return NOTE_FOLD; }, get ctxClose() { return ctxClose; }, get fmClose() { return fmClose; }, get svSave() { return svSave; }, get syAuto() { return syAuto; },
};
/* La ventana modal que está delante, o null. El editor y el visor del panel derecho también son «dialog[open]», pero no tapan nada: no cuentan. */
(() => { let z = 0; const sm = HTMLDialogElement.prototype.showModal; HTMLDialogElement.prototype.showModal = function () { sm.call(this); this._z = ++z; }; })();
const dlgTop = () => [...document.querySelectorAll('dialog:modal')].sort((a, b) => (a._z || 0) - (b._z || 0)).pop() || null;
function put(o, k, v, then) { o[k] = v; if (then) then(); }   // asigna y, si se pide, redibuja: put(F,'mode',this.value,render)
function setHas(S, id, on) { on ? S.add(id) : S.delete(id); uiSoon(); }   // bloques plegables que se recuerdan
function onEnter(e, fn, ...a) { if (e.key === 'Enter') fn(...a); }
function lines(v) { return v.split('\n').map(s => s.trim()).filter(Boolean); }
function noBtnFocus(e) { if (e.target.tagName === 'BUTTON') e.preventDefault(); }   // los botones de la barra de formato no quitan el foco al texto
function imgErr(el) { el.outerHTML = '<span class="imgx" title="No se pudo cargar la imagen">⚠</span>'; }
function pjSize(el) { el.size = Math.max(6, el.value.length + 1); }
function pjKey(e, el) { if (e.key === 'Enter') el.blur(); else if (e.key === 'Escape') { el.value = pjCur().name; el.blur(); } }
function sortSet(i, k) { F.sorts[i].k = k; render(); }
function sortFlip(i) { F.sorts[i].d *= -1; render(); }
function sortDel(i) { F.sorts.splice(i, 1); render(); }
function sortAdd(k) { F.sorts.push({k, d: 1}); render(); }
function exsSet(v) { EXS = v; drawEx(); }
function tabSet(k) { tab = k; drawD(); }
function dataAllSet(v) { DATA_ALL = v; uiSoon(); drawD(); }
function dRate(n) { D.rating = D.rating === n ? 0 : n; drawD(); }
function noteSec(i, v) { const n = D.notes[i]; n.sectionId = v; if (n.also) { n.also = noteAlso(n); if (!n.also.length) delete n.also; } drawD(); }   // v40.61: las de arriba que ya no lo son, fuera
function citeDel(k) { delete D.cites[k]; drawD(); }
function clocSet(v) { CLOC = v; drawIT(); }
function citeSelSet(v) { CITE_SEL = v; drawD(); }
function citeAllOn() { CITE_ALL = true; drawD(); }
function reltSet(v) { RELT = v; relSearch(); }
function recActSet(a) { recAct = a; drawCfg(); }
function cuPick(id) { CU.id = id; CU.type = '*'; drawCfg(); }
function impOn(i, on) { IMP.refs[i].on = on; impCount(); }
function mgAdd(id, par) {   // par: la sección madre (v40.59: «＋» de una sección crea una subsección dentro, al final de las suyas, con su color)
  if (MG === 'bibSecs') { bibL().push({id, name: 'Nueva'}); db.settings.bibSecs = true; }
  else if (MG === 'sections' && par && secById(par) && secDepth(par) < SEC_MAX - 1) db.sections.push({id, name: 'Nueva', color: secById(par).color || '#2457c5', tagIds: [], parentId: par});   // al final de la lista = la última de sus hermanas
  else db[MG].push({id, name: 'Nueva', color: '#2457c5', tagIds: []});
  markDirty(); drawMg(); setTimeout(() => { const i = document.querySelector(`#mg .mgr[data-secid="${id}"] .mgn`) || [...document.querySelectorAll('#mg .mgn')].pop(); i?.focus(); i?.select(); }); }   // la primera de bibliografía enciende la función; el nombre, listo para escribir

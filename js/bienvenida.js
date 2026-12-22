'use strict';
/* ===== Bienvenida: asistente de la primera carga (v40.54) =====
   Sale solo la primera vez de verdad: sin proyectos en este navegador (IndexedDB «projects»), sin sesión de Google Drive y sin haberlo
   terminado o descartado antes (localStorage «gp-onboarded»). Solo desde la web (http/https), como el ejemplo de siempre; las pruebas
   automáticas (navigator.webdriver) no lo ven salvo que lo pidan con window.GP_BV_TEST, para que arranquen como siempre.
   Esa primera vez el proyecto abierto («Mi biblioteca») queda vacío —se ve la pantalla «Empieza tu biblioteca» debajo— y se crea aparte
   «Mi proyecto Prueba» con los papers de ejemplo, que sigue en la lista de proyectos aunque se creen otros.
   Pasos: hola → guardar → (drive | error) → proyecto → ajustes → listo; «abrir» es el atajo «Ya tengo un archivo o una copia».
   El paso en curso se guarda en localStorage «gp-onboard» para seguir tras recargar (cambio de idioma o vuelta de la página de Google).
   Lo que hace cada opción usa las funciones de siempre: syConnect (Drive), save/setAuto (archivo), pjOpen, setTheme, setView,
   setMainStyle, langSet, doOpen y openImport. Su CSS (bienvenida.css) solo se carga si hace falta. */
const BV_DONE = 'gp-onboarded', BV_KEY = 'gp-onboard', BV_PID = 'gp-prueba';   // BV_PID: id del proyecto de prueba (para poder recuperarlo desde Configuración si se borró)
let BV = null, BV_EX = null;   // BV: estado del asistente (se guarda en BV_KEY) · BV_EX: el JSON del ejemplo, leído al arrancar
const BV_DOT = {hola: 0, abrir: 0, guardar: 1, drive: 2, error: 2, proyecto: 3, ajustes: 4, listo: -1};
const bvGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const bvSave = () => { try { if (BV) localStorage.setItem(BV_KEY, JSON.stringify(BV)); } catch (e) {} };
const bvPrName = () => isEn() ? 'My test project' : 'Mi proyecto Prueba';
const bvMainName = () => isEn() ? 'My library' : 'Mi biblioteca';
/* ¿Primera carga de verdad? (lo llama bootApp cuando no hay proyectos guardados en este navegador) */
function bvFirst() {
  if (!/^https?:$/.test(location.protocol) || navigator.webdriver && !window.GP_BV_TEST || bvGet(BV_DONE)) return false;
  if (syOn() || VW_TAB || /(^#|&)gpsync/.test(location.hash) || new URLSearchParams(location.search).has('share')) return false;   // Drive conectado, visor aparte, vuelta de Google o algo compartido
  return true;
}
/* Primer arranque con el asistente: el proyecto abierto empieza vacío (con los ajustes del ejemplo: plantillas e idioma de las citas) */
async function bvBase(exText) {
  BV_EX = exText; let s = null; try { s = JSON.parse(exText).settings; } catch (e) {}
  await loadText(JSON.stringify({version: 1, sections: [], tags: [], papers: [], trash: [], ...(s ? {settings: s} : {})}), null, true);
}
async function bvPrueba(id) {   // crea (o rehace en el idioma actual) «Mi proyecto Prueba» con los papers de ejemplo, sin abrirlo
  let d = null; try { if (!BV_EX || id) { const r = await fetch(isEn() ? 'ejemplo_papers_en.json' : 'ejemplo_papers.json'); if (r.ok) BV_EX = await r.text(); } d = JSON.parse(BV_EX); } catch (e) { return id || null; }
  d.settings = structuredClone(db.settings); id ||= uid();
  let p = PJ.list.find(x => x.id === id); if (!p) PJ.list.push(p = {id, name: '', created: new Date().toISOString()});
  p.name = pjUnique(bvPrName(), id); p.n = (d.papers || []).length;
  const [json, add] = projWire(d);
  await idb('readwrite', st => projPut(st, 'proj:' + id, {v: 1, path: null, dirty: false, at: new Date().toISOString(), json}, add)).then(() => projSaved(add)).catch(() => {});
  try { localStorage.setItem(BV_PID, id); } catch (e) {}
  await pjSave(); return id;
}
/* Configuración → Datos y Drive → «Recuperar el proyecto de prueba»: si ya está en la lista, lo abre; si se borró, lo vuelve a crear (con sus papers de ejemplo) y lo abre */
async function bvRestore() {
  const id = bvGet(BV_PID), names = ['Mi proyecto Prueba', 'My test project'];
  const ex = PJ.list.find(p => p.id === id) || PJ.list.find(p => names.some(n => p.name.toLowerCase().startsWith(n.toLowerCase())));
  const cfg = $('#cfg'); if (cfg?.open) cfg.close();
  if (ex) { if (ex.id === PJ.cur) return toast(`«${ex.name}» ya está abierto.`); return pjOpen(ex.id); }
  const nid = await bvPrueba();
  if (!nid || !PJ.list.some(p => p.id === nid)) return toast('No se pudo preparar el proyecto de prueba (hace falta conexión con la web de GPapers).');
  pjShow(); sessionSoon(); await pjOpen(nid);
}
async function bvPrepare() {   // al final de bootApp, la primera vez
  BV = {step: 'hola', hist: [], main: PJ.cur, store: syAvail() ? 'both' : 'file', proj: 'new', lang: UI_LANG};
  BV.prueba = await bvPrueba(); bvSave();
}
/* Al terminar el arranque (back: la vuelta de la página de Google, si la hay) */
async function bvStart(back) {
  if (!BV) { try { BV = JSON.parse(bvGet(BV_KEY)); } catch (e) {} }
  if (!BV || typeof BV !== 'object' || !BV_DOT.hasOwnProperty(BV.step) || bvGet(BV_DONE) || TAB.passive) { BV = null; return; }
  BV.hist = Array.isArray(BV.hist) ? BV.hist.filter(s => BV_DOT.hasOwnProperty(s)) : [];
  if (BV.lang !== UI_LANG) await bvRelang();
  const t = $('#toast'); if (t && !t.hidden && /^(Sesión recuperada|Session recovered)/.test(t.textContent)) t.hidden = true;   // tras recargar a mitad (idioma, Google): el aviso de siempre sobra
  if (back) { BV.step = 'drive'; bvShow(); BV.busy = true; bvDraw(); await Promise.resolve(back).catch(() => {}); return bvDriveDone(); }
  if (BV.step === 'drive' && !syOn() && BV.going) { BV.going = false; BV.step = 'error'; BV.err = ''; }   // se fue a Google y no volvió con permiso
  bvShow();
}
async function bvRelang() {   // se cambió el idioma a mitad: los nombres de serie y el proyecto de prueba (si no se ha abierto), en el idioma nuevo
  const other = {'Mi biblioteca': 'My library', 'My library': 'Mi biblioteca'};
  const m = PJ.list.find(p => p.id === BV.main); if (m && other[m.name] === bvMainName()) { m.name = pjUnique(bvMainName(), m.id); pjShow(); }
  if (BV.prueba && PJ.list.some(p => p.id === BV.prueba)) { if (PJ.cur !== BV.prueba) { BV_EX = null; await bvPrueba(BV.prueba); } }
  BV.lang = UI_LANG; await pjSave(); sessionSoon(); bvSave();
}
function bvCss() {
  if ($('link[href="bienvenida.css"]')) return Promise.resolve();
  return new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'bienvenida.css'; l.onload = l.onerror = () => ok(); document.head.appendChild(l); });
}
async function bvShow() {
  await bvCss();
  let d = $('#bv'); if (!d) {
    d = document.createElement('dialog'); d.id = 'bv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'bvT'); d.setAttribute('aria-describedby', 'bvS');
    document.body.appendChild(d);
    d.addEventListener('cancel', e => { e.preventDefault(); if (!BV?.busy) bvLater(); });   // Esc = «Decidir más tarde»
    d.addEventListener('keydown', bvKey);
    d.addEventListener('close', () => { if (BV && !RELOADING) bvEnd(); });   // cerrada de otra forma (Esc repetido): también cuenta como vista
  }
  bvDraw(); if (!d.open) d.showModal(); bvFocus();
}
function bvFocus() {
  const d = $('#bv'); if (!d) return;
  const f = ['.bvc[aria-checked=true]:not(:disabled)', '.bvf .bvbtn:not(:disabled)', '.bvf button:not(:disabled)'].reduce((x, q) => x || d.querySelector(q), null); (f || d).focus({preventScroll: true});
}
function bvGo(step, noHist) {
  if (!noHist && BV.step !== step && !['error', 'abrir'].includes(BV.step)) BV.hist.push(BV.step);
  BV.step = step; BV.det = false; bvSave(); bvDraw(); bvFocus();
}
function bvBack() {
  let s = BV.hist.pop() || 'hola'; if (s === 'drive' && syOn()) s = BV.hist.pop() || 'guardar';   // ya conectado: no se vuelve a la pantalla de conectar
  BV.step = s; bvSave(); bvDraw(); bvFocus();
}
function bvLater() { bvEnd(); }
function bvEnd() {   // fin del asistente (terminado o descartado): no vuelve a salir
  try { localStorage.setItem(BV_DONE, new Date().toISOString()); localStorage.removeItem(BV_KEY); } catch (e) {}
  BV = null; const d = $('#bv'); if (d?.open) d.close(); d?.remove();
}
function bvPick(k, v) {   // elegir una opción; el foco se queda en lo que se acaba de pulsar (se vuelve a pintar la ventana)
  if (!BV) return; if (k.startsWith('cfg.')) BV.cfg[k.slice(4)] = v; else BV[k] = v; bvSave();
  const a = document.activeElement, q = a?.id ? '#' + a.id : a?.dataset?.k ? `[data-k="${a.dataset.k}"][data-v="${a.dataset.v}"]` : a?.classList?.contains('bvsw') ? '.bvsw' : null;
  bvDraw(); const n = q && $('#bv ' + q); if (n) n.focus({preventScroll: true}); else bvFocus();
}
function bvLang(v) { if (v === UI_LANG) return; BV.lang = UI_LANG; bvSave(); langSet(v); }   // recarga en el otro idioma y sigue en este paso
/* ---- Teclado: Enter avanza, ← → cambian de opción, Tab no sale de la ventana ---- */
function bvKey(e) {
  const d = $('#bv'); if (!d || !BV) return;
  if (e.key === 'Tab') {
    const F = [...d.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null || x === document.activeElement);
    if (!F.length) return; const i = F.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); F[F.length - 1].focus(); } else if (!e.shiftKey && i === F.length - 1) { e.preventDefault(); F[0].focus(); }
    return;
  }
  const t = e.target, card = t.closest?.('.bvc[role=radio]'), grp = t.closest?.('[role=radiogroup]');
  if (grp && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
    const L = [...grp.querySelectorAll('[role=radio]:not(:disabled)')], i = L.indexOf(t.closest('[role=radio]')); if (i < 0) return;
    e.preventDefault(); const n = L[(i + (/Left|Up/.test(e.key) ? L.length - 1 : 1)) % L.length]; n.click(); setTimeout(() => d.querySelector(`[role=radio][data-v="${n.dataset.v}"][data-k="${n.dataset.k}"]`)?.focus());
    return;
  }
  if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || BV.busy) return;
  if (t.tagName === 'SELECT' || t.tagName === 'A' || t.tagName === 'BUTTON' && !card) return;   // un botón, una opción pequeña o un enlace hacen lo suyo
  e.preventDefault(); if (card) card.click(); const b = d.querySelector('.bvf .bvbtn'); if (b && !b.disabled) b.click();
}
/* ---- Pasos ---- */
const bvDots = () => { const k = BV_DOT[BV.step], w = BV.step === 'error'; return `<div class="bvdots" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i class="${i === k ? 'on' : ''}${i === k && w ? ' w' : ''}"></i>`).join('')}</div><p class="bvsr" id="bvP">${k >= 0 ? `Paso ${k + 1} de 5` : 'Terminado'}</p>`; };
const bvHead = (ic, t, s) => `${ic ? `<div class="bvic" aria-hidden="true">${ic}</div>` : ''}<h2 id="bvT">${t}</h2><p class="bvsub" id="bvS">${s}</p>`;
const bvOpt = (k, v, cur, ic, t, s, o = {}) => `<button type="button" class="bvc${cur === v ? ' sel' : ''}${o.cls ? ' ' + o.cls : ''}" role="radio" aria-checked="${cur === v}" data-k="${k}" data-v="${v}" data-onclick="bvPick('${k}','${v}')"${o.off ? ' disabled' : ''}>${o.tag ? `<span class="bvtag">${o.tag}</span>` : ''}<span class="bve" aria-hidden="true">${ic}</span><b>${t}</b><span class="bvd">${s}</span>${o.off ? `<span class="bvoff">${o.off}</span>` : ''}</button>`;
const bvChip = (k, v, cur, t, tn) => `<button type="button" class="bvch${cur === v ? ' on' : ''}" role="radio" aria-checked="${cur === v}" data-k="${k}" data-v="${v}" data-onclick="bvPick('${k}','${v}')"${tn ? ' translate="no"' : ''}>${t}</button>`;
const bvBackB = () => `<button type="button" class="bvgh" data-onclick="bvBack()">← Atrás</button>`;
const bvFoot = (l, r) => `<div class="bvf">${l || '<span></span>'}<div class="bvfr">${r}</div></div>`;
function bvDraw() {
  const d = $('#bv'); if (!d || !BV) return; const s = BV.step, dr = syAvail();
  d.classList.toggle('warn', s === 'error'); let h = '';
  if (s === 'hola') h = `<div class="bvlang" role="group" aria-label="Idioma · Language" translate="no">🌐 <button type="button" class="${UI_LANG === 'es' ? 'on' : ''}" aria-pressed="${UI_LANG === 'es'}" data-onclick="bvLang('es')" title="Español">ES</button> · <button type="button" class="${UI_LANG === 'en' ? 'on' : ''}" aria-pressed="${UI_LANG === 'en'}" data-onclick="bvLang('en')" title="English">EN</button></div>`
    + bvDots() + bvHead('📚', 'Te damos la bienvenida a GPapers', 'GPapers es tu gestor de papers académicos: reúne lecturas, notas y citas en proyectos, sin cuenta y con tus datos siempre en tus manos.')
    + `<div class="bvrow"><div class="bvc bvi"><span class="bve" aria-hidden="true">🔎</span><b>Añade papers</b><span class="bvd">Por DOI, arXiv, PubMed, ISBN, título, PDF, EPUB, BibTeX o RIS.</span></div>
      <div class="bvc bvi"><span class="bve" aria-hidden="true">📝</span><b>Organiza y lee</b><span class="bvd">Secciones, etiquetas, notas, subrayados y visor de PDF integrado.</span></div>
      <div class="bvc bvi"><span class="bve" aria-hidden="true">❝</span><b>Cita en un clic</b><span class="bvd">APA, Vancouver, MLA, IEEE… y exporta a Word, BibTeX u Obsidian.</span></div></div>`
    + bvFoot(`<button type="button" class="bvlk" data-onclick="bvGo('abrir')">Ya tengo un archivo o una copia</button>`, `<button type="button" class="bvbtn" data-onclick="bvGo('guardar')">Empezar</button>`);
  else if (s === 'abrir') h = bvDots() + bvHead('📂', 'Abrir lo que ya tienes', 'Elige de dónde viene. Lo que abras se queda como un proyecto más.')
    + `<div class="bvrow"><button type="button" class="bvc" data-onclick="bvOpenFile()"><span class="bve" aria-hidden="true">📂</span><b>Un archivo de GPapers</b><span class="bvd">El JSON de un proyecto (o una copia de seguridad descargada).</span></button>
      <button type="button" class="bvc" data-onclick="bvImport()"><span class="bve" aria-hidden="true">📥</span><b>Referencias de otro gestor</b><span class="bvd">BibTeX, RIS, CSL-JSON o texto de ScienceDirect (Zotero, Mendeley…).</span></button>
      <button type="button" class="bvc" data-onclick="bvFromDrive()"${dr ? '' : ' disabled'}><span class="bve" aria-hidden="true">☁️</span><b>Mi copia de Google Drive</b><span class="bvd">Conecta tu cuenta y trae tus proyectos.</span></button></div>`
    + bvFoot(bvBackB(), '');
  else if (s === 'guardar') { const off = dr ? '' : 'Solo desde la web (gpaper.es)';
    h = bvDots() + bvHead('', 'Guardar', 'Elige dónde se guardan tus proyectos. Lo más seguro es combinar archivo y Drive.')
    + `<div class="bvrow bvtop" role="radiogroup" aria-label="Dónde guardar">${bvOpt('store', 'file', BV.store, '💾', 'Archivo en este equipo', FSA ? 'Un JSON por proyecto con autoguardado (Chrome/Edge). Privacidad máxima.' : 'Un JSON por proyecto que descargas con 💾. Privacidad máxima.')}
      ${bvOpt('store', 'both', BV.store, '💾 + ☁️', 'Ambos', 'Archivo local como base y Drive como copia de respaldo y sincronización.', {tag: 'Recomendado', off})}
      ${bvOpt('store', 'drive', BV.store, '☁️', 'Google Drive', 'Carpeta privada de la app. Para usarla en varios dispositivos y en el móvil.', {off})}</div>`
    + bvFoot(bvBackB(), `<button type="button" class="bvlk" data-onclick="bvLater()">Decidir más tarde</button><button type="button" class="bvbtn" data-onclick="bvStoreNext()">Continuar</button>`); }
  else if (s === 'drive') h = bvDots() + bvHead('☁️', 'Conecta tu Google Drive', 'Se abrirá la ventana de Google para que autorices el acceso. Nunca vemos tu contraseña.')
    + `<ul class="bvck"><li>Solo se usa la carpeta privada de la app, no el resto de tu Drive</li><li>Se guarda sola tras cada cambio, en cualquier navegador</li><li>Los PDF en Drive son opcionales y se activan aparte</li><li>Puedes desconectar cuando quieras</li></ul>`
    + bvFoot(bvBackB(), `<button type="button" class="bvlk" data-onclick="bvLocal()"${BV.busy ? ' disabled' : ''}>Mejor solo con archivo local</button><button type="button" class="bvbtn bvg" data-onclick="bvDrive()"${BV.busy ? ' disabled' : ''}>${BV.busy ? '⏳ Conectando…' : '<span aria-hidden="true">🔵</span> Continuar con Google'}</button>`);
  else if (s === 'error') { const r = BV.fix !== 'local';
    h = bvDots() + bvHead('⚠️', 'No pudimos conectar con Drive', 'Puede ser la red, un bloqueador de ventanas emergentes o un permiso denegado. No se ha tocado ningún dato.')
    + `<div class="bvrow" role="radiogroup" aria-label="Qué hacer">${bvOpt('fix', 'retry', r ? 'retry' : 'local', '🔄', 'Reintentar', 'Volver a abrir la ventana de Google.')}${bvOpt('fix', 'local', r ? 'retry' : 'local', '💾', 'Seguir solo con archivo local', 'Podrás conectar Drive después, desde Configuración.')}</div>`
    + (BV.det ? `<p class="bvdet" role="note">${esc(BV.err || 'Google no devolvió ningún detalle (la ventana se cerró o no llegó a abrirse).')}</p>` : '')
    + bvFoot(`<button type="button" class="bvlk" aria-expanded="${!!BV.det}" data-onclick="bvDet()">${BV.det ? 'Ocultar detalles' : 'Ver detalles'}</button>`, `<button type="button" class="bvbtn" data-onclick="bvFix()">${r ? 'Reintentar conexión' : 'Seguir con archivo local'}</button>`); }
  else if (s === 'proyecto') { const pr = PJ.list.find(p => p.id === BV.prueba), mn = PJ.list.find(p => p.id === BV.main) || pjCur(), cur = pr ? BV.proj : 'new';
    h = bvDots() + bvHead('', 'Tu primer proyecto', 'Empieza con un proyecto nuevo o explora GPapers con uno de prueba.')
    + `<div class="bvrow" role="radiogroup" aria-label="Proyecto">${bvOpt('proj', 'new', cur, '✨', 'Proyecto nuevo', 'Biblioteca vacía lista para tus papers. Podrás ponerle nombre arriba.')}
      ${bvOpt('proj', 'prueba', cur, '🧪', esc(pr ? pr.name : bvPrName()), `${pr?.n || 2} papers de ejemplo para probar etiquetas, notas y citas.`, {off: pr ? '' : 'No se pudo preparar (sin conexión)'})}</div>`
    + (pr ? `<div class="bvnote"><span aria-hidden="true">💡</span> <b>${esc(pr.name)}</b> seguirá apareciendo en la lista de proyectos aunque crees otros desde el menú ▾ de la cabecera.</div>` : '')
    + `<ul class="bvmini" aria-label="Tus proyectos"><li class="${cur === 'new' ? 'a' : ''}"><span>${cur === 'new' ? '✓ ' : ''}<span translate="no">${esc(mn.name)}</span></span><span>proyecto nuevo · 0 papers</span></li>`
    + (pr ? `<li class="${cur === 'prueba' ? 'a' : ''}"><span>${cur === 'prueba' ? '✓ ' : ''}<span translate="no">${esc(pr.name)}</span></span><span>${pr.n || 2} papers de ejemplo</span></li>` : '') + `<li class="nw"><span>＋ Nuevo proyecto…</span><span></span></li></ul>`
    + bvFoot(bvBackB(), `<button type="button" class="bvbtn" data-onclick="bvProj()">${cur === 'prueba' ? 'Abrir y entrar' : 'Crear y entrar'}</button>`); }
  else if (s === 'ajustes') { const c = BV.cfg ||= bvCfg0(), can = syOn() || FSA;
    h = bvDots() + bvHead('', 'Configuración rápida', 'Ajusta lo básico ahora. Todo se puede cambiar luego en Configuración.')
    + `<div class="bvsum bvcfg">
      <div><span id="bvL1"><span aria-hidden="true">🌐</span> Idioma</span><span class="bvchs" role="radiogroup" aria-labelledby="bvL1">${bvChip('cfg.lang', 'es', c.lang, 'Español', 1)}${bvChip('cfg.lang', 'en', c.lang, 'English', 1)}${bvChip('cfg.lang', 'auto', c.lang, 'Automático')}</span></div>
      <div><span id="bvL2"><span aria-hidden="true">🎨</span> Tema</span><span class="bvchs" role="radiogroup" aria-labelledby="bvL2">${bvChip('cfg.theme', 'light', c.theme, '☀️ Claro')}${bvChip('cfg.theme', 'dark', c.theme, '🌙 Oscuro')}${bvChip('cfg.theme', 'auto', c.theme, 'Auto')}</span></div>
      <div><label for="bvSty"><span aria-hidden="true">❝</span> Estilo de cita</label><select id="bvSty" class="bvch on" data-onchange="bvPick('cfg.style',this.value)">${styOpts(c.style)}</select></div>
      <div><span id="bvL4"><span aria-hidden="true">🗂️</span> Vista de la lista</span><span class="bvchs" role="radiogroup" aria-labelledby="bvL4">${viewsOn().map(([k, , t]) => bvChip('cfg.view', k, c.view, t)).join('')}</span></div>
      <div><span id="bvL5"><span aria-hidden="true">💾</span> Autoguardado</span><button type="button" class="bvsw${c.auto ? ' on' : ''}" role="switch" aria-checked="${!!c.auto}" aria-labelledby="bvL5" data-onclick="bvPick('cfg.auto',${!c.auto})"${can ? '' : ' disabled title="Solo en Chrome o Edge de escritorio, o con Google Drive"'}>${c.auto ? 'Activado' : 'Desactivado'}</button></div></div>`
    + bvFoot(bvBackB(), `<button type="button" class="bvlk" data-onclick="bvGo('listo')">Omitir</button><button type="button" class="bvbtn" data-onclick="bvCfgApply()"${BV.busy ? ' disabled' : ''}>Terminar</button>`); }
  else if (s === 'listo') { const on = auto || syAuto(), where = syOn() ? (BV.store === 'drive' && !handle ? 'Google Drive' : 'Equipo + Google Drive') : 'Este equipo';
    const p = pjCur(), pk = PJ.cur === BV.prueba ? 'ejemplo' : BV.fromDrive && db.papers.length ? 'de Google Drive' : !db.papers.length ? 'nuevo' : '';
    h = bvDots() + bvHead('✅', '¡Todo listo!', on ? 'GPapers guardará tus cambios automáticamente.' : 'Guarda tus cambios con 💾 (Ctrl+S).')
    + `<div class="bvsum bvres"><div><span>Guardado en</span><em>${where}</em></div>${handle && path ? `<div><span>Archivo</span><em translate="no">${esc(path)}</em></div>` : ''}<div><span>Proyecto</span><em><span translate="no">${esc(p.name)}</span>${pk ? ` (${pk})` : ''}</em></div><div><span>Autoguardado</span><em>${on ? 'Activado' : 'Desactivado'}</em></div>${BV.noFile && !handle && !on ? '<p class="bvdet" role="note">No elegiste ningún archivo, y el autoguardado necesita uno. <button type="button" class="bvlk" data-onclick="bvPickFile()">Elegir archivo</button></p>' : ''}<div><span>Idioma · tema</span><em>${UI_LANG === 'en' ? 'English' : 'Español'} · ${{auto: 'Auto', light: 'Claro', dark: 'Oscuro'}[themeGet()]}</em></div></div>`
    + bvFoot(`<button type="button" class="bvlk" data-onclick="bvHelp()">Ver ayuda rápida</button>`, `<button type="button" class="bvbtn" data-onclick="bvAdd()">Añadir mi primer paper</button>`); }
  d.innerHTML = `<button type="button" class="bvx" data-onclick="bvLater()" title="Decidir más tarde" aria-label="Cerrar: decidir más tarde">✕</button><div class="bvm">${h}</div>`;
}
/* ---- Acciones ---- */
function bvStoreNext() { if (!syAvail() && BV.store !== 'file') BV.store = 'file'; if (BV.store === 'file' || syOn()) bvGo(bvAfterStore()); else bvGo('drive'); }
const bvAfterStore = () => BV.fromDrive && (db.papers.length || PJ.list.some(p => p.remote)) ? 'ajustes' : 'proyecto';
function bvLocal() { BV.store = 'file'; BV.err = ''; bvGo('proyecto'); }
function bvDet() { BV.det = !BV.det; bvDraw(); $('#bv .bvf .bvlk')?.focus(); }
function bvFix() { if (BV.fix === 'local') bvLocal(); else { BV.step = 'drive'; bvDrive(); } }
function bvFromDrive() { BV.store = 'both'; BV.fromDrive = true; bvGo('drive'); }
async function bvDrive() {   // la conexión de siempre (js/drive.js): ventana de Google o, con servidor de sesión, su página y vuelta
  if (BV.busy) return; BV.busy = true; BV.going = true; BV.fix = 'retry'; bvSave(); bvDraw();
  try { localStorage.removeItem('gp-sync-est'); } catch (e) {}
  try { await syConnect(); } catch (e) {}
  if (bvGet('gp-sync-est')) return;   // se va a la página de Google: al volver sigue aquí (bvStart)
  bvDriveDone();
}
function bvDriveDone() {   // ¿conectado? cierra el aviso de drive.js y sigue; si no, la pantalla de error con el detalle
  if (!BV) return; BV.busy = false; BV.going = false;
  const sy = $('#sy'), txt = sy?.open ? (sy.querySelector('p')?.textContent || '').trim() : ''; if (sy?.open) sy.close();
  if (syOn()) { BV.err = ''; bvGo(bvAfterStore(), true); }
  else { BV.err = txt; BV.fix = 'retry'; bvGo('error', true); }
}
async function bvProj() {
  const want = BV.proj === 'prueba' && PJ.list.some(p => p.id === BV.prueba) ? BV.prueba : BV.main;
  if (want !== PJ.cur && PJ.list.some(p => p.id === want)) { BV.busy = true; bvDraw(); try { await pjOpen(want); } catch (e) {} BV.busy = false; }
  bvGo('ajustes');
}
const bvCfg0 = () => ({lang: langPref(), theme: themeGet(), style: mainSty(), view: viewOf(), auto: syOn() || FSA});
async function bvPickFile() {   // se canceló la ventana del archivo: elegirlo ahora y activar el autoguardado
  await save(true); if (handle) { auto = true; BV.noFile = false; $('#auto').checked = true; } bvDraw();
}
async function bvCfgApply() {   // «Terminar»: los ajustes de verdad; el idioma, el último (recarga y sigue en «¡Todo listo!»)
  const c = BV.cfg ||= bvCfg0(); if (BV.busy) return; BV.busy = true; BV.noFile = false; bvDraw();
  try {
    if (c.auto) {
      if (FSA && BV.store !== 'drive' && !handle) { await save(true); if (handle) auto = true; else BV.noFile = true; }   // el archivo de este proyecto (pide dónde guardarlo: hace falta el clic)
      else if (handle) auto = true;
      if (syOn()) syAutoSet(true);
    } else { auto = false; clearTimeout(timer); if (syOn()) syAutoSet(false); }
    $('#auto').checked = auto || syAuto();
    if (c.theme !== themeGet()) setTheme(c.theme);
    if (c.view !== viewOf()) setView(c.view);
    if (STYLES[c.style] && c.style !== mainSty()) setMainStyle(c.style);
  } catch (e) { console.warn('bienvenida', e); }
  BV.busy = false; BV.hist.push('ajustes'); BV.step = 'listo'; bvSave();
  if (c.lang !== langPref()) { const eff = c.lang === 'auto' ? langSys() : c.lang; if (eff !== UI_LANG) { BV.lang = UI_LANG; bvSave(); return langSet(c.lang); } langSet(c.lang); }
  bvDraw(); bvFocus();
}
function bvAdd() { bvEnd(); openPaper(); }
function bvHelp() { bvEnd(); openHelp(); }
function bvOpenFile() { bvEnd(); doOpen(); }
function bvImport() { bvEnd(); openImport('file'); }

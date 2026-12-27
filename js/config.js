'use strict';
/* ===== Atajos de teclado (editables en Configuración; se guardan en settings.shortcuts) ===== */
let recAct = null;   // acción cuyo atajo se está grabando
function comboOf(e) {   // p. ej. «Ctrl+Shift+Z»; null si solo se ha pulsado un modificador
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl'); if (e.altKey) parts.push('Alt'); if (e.shiftKey) parts.push('Shift');
  parts.push(e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return parts.join('+');
}
const SC_KEY = {Shift: 'Mayús', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', Enter: 'Intro', Escape: 'Esc', Delete: 'Supr', Backspace: 'Retroceso', PageUp: 'Re Pág', PageDown: 'Av Pág', Home: 'Inicio', End: 'Fin'};
const scTxt = c => String(c || '').split(/\+(?=.)/).map(k => k === 'Shift' && isEn() ? k : SC_KEY[k] || k).join('+');   // cómo se lee un atajo (por dentro sigue «Alt+Shift+ArrowUp»)
const SC_ACT = {
  open: () => doOpen(), save: () => save(false), newPaper: () => openPaper(), undo, redo, exportCites: () => openEx(), import: () => openImport('file'), side: () => sbToggle(), palette: () => cmdOpen(), uiBig: () => uiFzStep(1), uiSmall: () => uiFzStep(-1),
  find: () => { if (!$('#side').classList.contains('min')) $('#sg-search').classList.remove('fold'); $('#q').focus(); }   // con la barra plegada, la búsqueda ya está en la fila de «Nuevo paper»
};
document.addEventListener('keydown', e => {
  if (recAct) return;
  const combo = comboOf(e); if (!combo) return;
  const act = Object.keys(SC_DEF).find(a => db.settings.shortcuts[a] === combo); if (!act) return;
  if (act === 'bold' || act === 'italic') { const ed = e.target.closest?.('.ned'), ce = e.target.closest?.('.ced'); if (ed || ce) { e.preventDefault(); ed ? edCmd(ed.dataset.key, act) : citeCmd(act); } return; }   // solo dentro de una nota o de una cita
  const inText = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  // Dentro de campos de texto o con una ventana abierta, solo funciona Guardar; lo demás es el comportamiento nativo (p. ej. Ctrl+Z en una nota)
  if (act === 'palette' && !inText && typeof rdOpen === 'function' && rdOpen() && !$('#cmdk').open) { e.preventDefault(); return vfOn('cmdk') ? cmdOpen(true) : undefined; }   // en el visor: sus órdenes
  if (act !== 'save' && (inText || (dlgTop() || e.target.closest?.('#vw')) && !act.startsWith('ui'))) return;   // el tamaño del texto también con una ventana o el visor abiertos
  e.preventDefault(); SC_ACT[act]();
});
window.addEventListener('keydown', e => {   // modo grabación: captura la siguiente combinación antes que el resto de atajos
  if (!recAct) return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Escape') { recAct = null; drawCfg(); return; }
  if (['Backspace', 'Delete'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) return setSC(recAct, '');
  const combo = comboOf(e); if (!combo) return;
  const other = Object.keys(SC_DEF).find(a => a !== recAct && db.settings.shortcuts[a] === combo);
  if (other) return say(`«${combo}» ya está asignado a «${SC_NAMES[other]}». Quítalo de esa acción o elige otra combinación.`);
  setSC(recAct, combo);
}, true);
function setSC(a, combo) { db.settings.shortcuts[a] = combo; recAct = null; markDirty(); drawCfg(); }
function resetSC() { recAct = null; db.settings.shortcuts = {...SC_DEF}; markDirty(); drawCfg(); }

/* ===== Configuración (paleta, nombre de la app, mostrar archivo) ===== */
const PAL = {   // l = modo claro, d = modo oscuro, c = color de muestra; «azul» usa los colores base del CSS
  azul: {n: 'Azul', c: '#2457c5', l: {}, d: {}},
  verde: {n: 'Verde', c: '#1f7a4d', l: {pri: '#1f7a4d', bg: '#f5f9f6', card: '#ffffff', bd: '#cfdcd3', fg: '#1b2a21'}, d: {pri: '#5fcf94', bg: '#141b17', card: '#1c2520', bd: '#34443b', fg: '#e4eee8'}},
  morado: {n: 'Morado', c: '#6b45c2', l: {pri: '#6b45c2', bg: '#f8f6fc', card: '#ffffff', bd: '#d9d3e8', fg: '#241d33'}, d: {pri: '#a78bf0', bg: '#18141f', card: '#211c2b', bd: '#3d3552', fg: '#ebe6f5'}},
  ambar: {n: 'Ámbar', c: '#c25b0a', l: {pri: '#c25b0a', bg: '#fbf8f4', card: '#ffffff', bd: '#e3d7c7', fg: '#2b2218'}, d: {pri: '#f0a45c', bg: '#1a1612', card: '#241e18', bd: '#4a3e31', fg: '#f1e9de'}},
  grafito: {n: 'Grafito', c: '#3d4655', l: {pri: '#3d4655', bg: '#f4f4f5', card: '#ffffff', bd: '#d4d4d8', fg: '#18181b'}, d: {pri: '#a1a9b8', bg: '#121214', card: '#1c1c20', bd: '#3a3a40', fg: '#ececf0'}}
};
const VARS = ['pri', 'bg', 'card', 'bd', 'fg', 'red'];
const LAB = [['pri', 'Acento (botones y selección)'], ['bg', 'Fondo'], ['card', 'Tarjetas y ventanas'], ['bd', 'Bordes'], ['fg', 'Texto'], ['red', 'Eliminar y avisos']];
/* Tema claro u oscuro: de cada dispositivo (localStorage «gp-theme»: auto, light o dark); «auto» sigue al sistema. js/movil.js lo aplica antes de pintar. */
const THEMES = {auto: 'Automático (como el sistema)', light: 'Claro', dark: 'Oscuro'};
const themeGet = () => { try { const t = localStorage.getItem('gp-theme'); return THEMES[t] ? t : 'auto'; } catch (e) { return 'auto'; } };
const isDark = () => themeGet() === 'dark' || themeGet() === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches;
function setTheme(t) { try { localStorage.setItem('gp-theme', THEMES[t] ? t : 'auto'); } catch (e) {} applySettings(); if ($('#cfg').open) drawCfg(); }
function applySettings() {
  if (typeof sbModeApply === 'function') sbModeApply();   // v40.59: barra lateral Clásica o Carpetas
  document.documentElement.classList.toggle('stk', db.settings.stickyBar !== false);   // v40.62: la cabecera, fija al bajar por la lista
  const t = themeGet(); if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const c = db.settings, root = document.documentElement.style, dark = isDark(), v = c.palette === 'custom' && c.custom ? c.custom : (PAL[c.palette] || PAL.azul)[dark ? 'd' : 'l'];
  VARS.forEach(k => v[k] ? root.setProperty('--' + k, v[k]) : root.removeProperty('--' + k));
  $('#appName').textContent = c.appName || 'GPaper';   // solo cambia la cabecera; el título de la pestaña no se toca
  document.documentElement.classList.toggle('simple', c.uiMode === 'simple');   // modo Sencillo de toda la app (lo esconde movil/style.css)
  vfApply();   // funciones del visor (sigue al modo de la app mientras no se elige otro)
  const si = $('.sbinfo'); if (si) si.hidden = !!c.hideInfo;   // la línea de qué es la app, privacidad y condiciones (se oculta en Configuración)
  hdr(); progDraw();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
function pickCustom() {   // «Personalizada» parte de los colores que se ven ahora
  const c = db.settings;
  if (!c.custom) { const st = getComputedStyle(document.documentElement); c.custom = {};
    VARS.forEach(k => { let v = st.getPropertyValue('--' + k).trim(); if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(x => x + x).join(''); c.custom[k] = v; }); }
  c.palette = 'custom'; applySettings(); markDirty(); drawCfg();
}
function setCustom(k, v) { db.settings.custom[k] = v; applySettings(); markDirty(); }
function resetPal() { delete db.settings.custom; setCfg('palette', 'azul'); drawCfg(); }
function setInText(v) { db.settings.export.inText = !!v; markDirty(); }   // ajuste opcional (F4): por defecto oculto
function setMainStyle(v) { db.settings.mainStyle = v; ex().style = v; CITE_SEL = ''; markDirty(); uiSoon(); }   // también pasa a ser el estilo de Exportar
/* Tamaño del texto de la interfaz (accesibilidad): en este dispositivo (gp-ui-fz). Todos los font-size de los CSS van multiplicados por --fz,
   así que crece el texto y, con él, botones, menús y barras; las páginas del PDF no cambian (tienen su propio zoom). Se aplica antes de pintar (js/movil.js). */
const UI_FZ = [.9, 1, 1.1, 1.25, 1.4, 1.6];
function uiFz() { try { const z = +localStorage.getItem('gp-ui-fz'); return UI_FZ.includes(z) ? z : 1; } catch (e) { return 1; } }
function uiFzSet(z) {
  z = UI_FZ.includes(+z) ? +z : 1; try { z === 1 ? localStorage.removeItem('gp-ui-fz') : localStorage.setItem('gp-ui-fz', z); } catch (e) {}
  if (z === 1) document.documentElement.style.removeProperty('--fz'); else document.documentElement.style.setProperty('--fz', z);
  if ($('#cfg')?.open) drawCfg(); if (typeof fitBars === 'function') requestAnimationFrame(() => fitBars());
  if (VW.open && VW.fit) setTimeout(() => vwFitW(true), 60);   // las barras del visor cambian de alto
}
function uiFzStep(d) { const i = UI_FZ.indexOf(uiFz()), z = UI_FZ[Math.max(0, Math.min(UI_FZ.length - 1, i + d))]; uiFzSet(z); toast(`Texto de la interfaz: ${Math.round(z * 100)} %`, [], 1200); }
function bibCfgSet(on) { setCfg('bibSecs', on); render(); if ($('#dlg').open && D) drawD(); }   // v40.40
function infoOkSet(on) { const b = $('#infoHide'); if (b) b.disabled = !on; }   // «Ocultar» la línea de privacidad y condiciones: solo tras marcar que se ha leído
function infoHide() { if (!$('#infoOk')?.checked) return; setCfg('hideInfo', true); drawCfg(); }
function rlCfgShow(on) { setCfg('showStats', on); if (on && !db.settings.rlLog && !(db.readLog && Object.keys(db.readLog).length)) { setCfg('rlLog', true); drawCfg(); } rlDraw0(); }   // v0.40.92: al enseñar el botón por primera vez, también se empieza a guardar
function setCfg(k, v) { db.settings[k] = v; applySettings(); markDirty(); }
let CFG_TAB = 'ge';   // pestaña abierta de Configuración
/* v40.63: seis apartados en un menú a la izquierda (en pantallas estrechas, una fila arriba). Las claves viejas siguen valiendo: 'vw' lleva a Lectura y PDF */
const CFG_TABS = [['ge', 'General', '⚙️'], ['ap', 'Apariencia', '🎨'], ['rd', 'Lectura y PDF', '📖'], ['no', 'Notas y citas', '📝'], ['sc', 'Atajos', '⌨️'], ['da', 'Datos y Drive', '☁️']];
const cfgTabHtml = (i, n) => `<span class="cfi" aria-hidden="true">${CFG_TABS[i][2]}</span><span class="cft">${esc(CFG_TABS[i][1])}</span>${n == null ? '' : ` <small class="cfgn">${n}</small>`}`;
function cfgTab(t) { CFG_TAB = CFG_TABS.some(x => x[0] === t) ? t : 'ge'; drawCfg(); $('#cfgB').scrollTop = 0; }
function openCfg(tab) { if (tab) CFG_TAB = CFG_TABS.some(x => x[0] === tab) ? tab : tab === 'vw' ? 'rd' : 'ge'; CFG_Q = ''; drawCfg(); $('#cfg').showModal(); cfgTabSee(); }
function cfgTabSee() { const b = $('#cfg .cnav .on'), n = b?.parentElement; if (n) n.scrollLeft = Math.max(0, b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2); }   // v40.64: en pantallas estrechas, la pestaña elegida, centrada en la fila
/* Configuración más clara. Cada ajuste va en un «.ci» (así el buscador de arriba puede filtrarlos), «Datos y Drive» va en bloques plegables, las explicaciones largas en ⓘ
   y lo que vale solo en este dispositivo lleva la marca «este dispositivo». Arriba de «Apariencia», el modo general de la app (Sencillo o Completo), que se guarda en el JSON. */
let CFG_Q = '';
const ci = h => `<div class="ci">${h}</div>`, cDev = '<span class="cdev" title="Se guarda solo en este navegador, no en el JSON">este dispositivo</span>';
const cfgBlk = (id, title, body) => `<details class="cs cblk" ${CFG_OPEN.has('-' + id) ? '' : 'open'} data-ontoggle="setHas(CFG_OPEN,'-${id}',!this.open)"><summary>${title}</summary><div class="csb">${body}</div></details>`;
const cChk = (on, ch, t, help) => ci(`<label class="row cchk"><input type="checkbox" ${on ? 'checked' : ''} data-onchange="${ch}"> <span>${t}</span>${hlpB(help)}</label>${hlpT(help)}`);
const UI_SIMPLE_HIDES = 'Vistas guardadas, Búsqueda avanzada, Relaciones, Columnas de la tabla, Historial de la ficha, las clasificaciones de Secciones y Etiquetas, y los demás estilos en «Cita»';
const uiSimple = () => db.settings.uiMode === 'simple';
function uiModeSet(m) { db.settings.uiMode = m === 'simple' ? 'simple' : 'full'; applySettings(); markDirty(); render(); drawCfg(); }
function cfgBodies() {
  const c = db.settings, on = syOn(), p = syP(), fo = c.sbMode === 'folders';
  const sel = (lbl, help, ch, opts, cur) => ci(`<label><span class="lt">${lbl}${hlpB(help)}</span>${hlpT(help)}<select data-onchange="${ch}">${opts.map(([v, t]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`);
  return {
    ge: cfgBlk('mode', 'Modo de la app', ci(`<div class="dmode cmode"><div class="seg" role="group" aria-label="Modo de la app"><button class="${uiSimple() ? 'on' : ''}" aria-pressed="${uiSimple()}" data-onclick="uiModeSet('simple')">Sencillo</button><button class="${uiSimple() ? '' : 'on'}" aria-pressed="${!uiSimple()}" data-onclick="uiModeSet('full')">Completo</button></div>
      <small>${uiSimple() ? `Se esconde lo que menos se usa: ${UI_SIMPLE_HIDES}.` : 'Se ve todo.'}${hlp(`Sencillo esconde ${UI_SIMPLE_HIDES}. No se borra nada ni cambia ningún dato: con «Completo» vuelve a verse todo, y Relaciones sigue en Ctrl+K. La elección se guarda en el JSON del proyecto y llega a tus otros dispositivos.`)}</small></div>`))
    + cfgBlk('look', 'Idioma y texto', ci(`<label><span class="lt"><span translate="no">Idioma · Language</span> ${cDev}${hlpB('«Automático» usa el idioma del sistema: español si está en español y, si no, inglés. Las citas tienen su propio idioma en cada estilo.')}</span>${hlpT('«Automático» usa el idioma del sistema: español si está en español y, si no, inglés. Las citas tienen su propio idioma en cada estilo.')}<select id="cfgLang" data-onchange="langSet(this.value)">${[['auto', `Automático (sistema: ${langSys() === 'es' ? 'Español' : 'English'})`], ['es', 'Español'], ['en', 'English']].map(([v, t]) => `<option value="${v}" ${langPref() === v ? 'selected' : ''} ${v === 'auto' ? '' : 'translate="no"'}>${t}</option>`).join('')}</select></label>`)
    + ci(`<label><span class="lt">Nombre de la aplicación</span><input value="${esc(c.appName)}" maxlength="30" data-oninput="setCfg('appName', this.value)"></label>`)
    + ci(`<div class="row uifz"><span>Tamaño del texto de la interfaz ${cDev}${hlpB(`También con ${scTxt(c.shortcuts.uiBig) || '—'} y ${scTxt(c.shortcuts.uiSmall) || '—'}.`)}</span><span class="row" role="group" aria-label="Tamaño del texto de la interfaz">${UI_FZ.map(z => `<button class="${uiFz() === z ? 'pri' : ''}" aria-pressed="${uiFz() === z}" data-onclick="uiFzSet(${z})" style="font-size:${Math.round(13 * z)}px">${Math.round(z * 100)} %</button>`).join('')}</span>${hlpT(`También con ${scTxt(c.shortcuts.uiBig) || '—'} y ${scTxt(c.shortcuts.uiSmall) || '—'}.`)}</div>`))
    + cfgBlk('inst', 'Instalar y avisos', cChk(!c.hideInstall, "setCfg('hideInstall', !this.checked); instShow()", 'Botón «Instalar» en la barra lateral', 'Instala la aplicación, la app para Android, el complemento de Word, la extensión del navegador y GPaper para Typst. Se guarda con tus datos. Aunque lo ocultes, se abre con el botón de aquí al lado.')
    + ci(`<div class="row cfgact"><button data-onclick="appInstall()">⬇️ Abrir «Instalar»</button><small>La aplicación, Android, Word, el navegador y Typst, también con el botón oculto.</small></div>`)
    + ci(c.hideInfo
      ? `<div class="row cchk"><span>Privacidad y condiciones en la barra lateral: <b>ocultas</b></span> <button data-onclick="setCfg('hideInfo', false);drawCfg()">Mostrar de nuevo</button></div>`
      : `<div class="cinfo"><span>Ocultar la línea de la barra lateral con «GPaper: organiza…», la <a href="privacidad.html" data-onclick="event.preventDefault();openPriv()">política de privacidad</a> y las <a href="condiciones.html" target="_blank" rel="noopener">condiciones del servicio</a>. Siguen aquí y en Ayuda.</span>
        <div class="row cinfor"><label class="row cchk"><input type="checkbox" id="infoOk" data-onchange="infoOkSet(this.checked)"> <span>He leído y entiendo la política de privacidad y las condiciones del servicio</span></label>
        <button id="infoHide" disabled data-onclick="infoHide()">Ocultar</button></div></div>`)),
    ap: cfgBlk('pal', 'Colores', ci(`<div class="cpal"><label class="row thm">Tema <select data-onchange="setTheme(this.value)" aria-label="Tema">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}" ${themeGet() === k ? 'selected' : ''}>${v}</option>`).join('')}</select> ${cDev}</label><div class="cpalc">${Object.entries(PAL).map(([k, p]) => chip({name: p.n, color: p.c}, c.palette === k, `setCfg('palette','${k}');drawCfg()`)).join('')}${chip({name: 'Personalizada', color: c.custom?.pri || '#888888'}, c.palette === 'custom', 'pickCustom()')}</div>${c.palette === 'custom' && c.custom ? `<div class="cpick">${LAB.map(([k, t]) => `<label class="row"><input type="color" value="${c.custom[k]}" data-oninput="setCustom('${k}', this.value)"> ${t}</label>`).join('')}<button data-onclick="resetPal()">Restablecer a Azul</button></div>` : ''}</div>`))
    + cfgBlk('ico', 'Iconos', ci(`<div class="cgi"><label class="row">Estilo de los iconos <select data-onchange="giSet(this.value);drawCfg()" aria-label="Estilo de los iconos">${Object.entries(GI_STYLES).map(([k, v]) => `<option value="${k}" ${giStyle() === k ? 'selected' : ''}>${v}</option>`).join('')}</select> ${cDev}</label><span class="gip">${giPreview()}</span></div><small class="empty">«Color», cada icono plano con su color; «Tipo emoji» dibuja los emojis de siempre, iguales en todos los sistemas; «Duotono», «Contorno» y «Color suave» son más sobrios.</small>`))
    + cfgBlk('head', 'Cabecera', cChk(c.stickyBar !== false, "setCfg('stickyBar', this.checked)", 'Cabecera fija arriba al bajar por la lista', 'La cabecera (nombre del proyecto, Google Drive, Guardar, Importar, Exportar citas, Archivo…) se queda a la vista al desplazarte por los papers. Solo en el ordenador.')
    + cChk(c.showFile, "setCfg('showFile', this.checked)", 'Archivo abierto en la cabecera')
    + cChk(c.showProgress, "setCfg('showProgress', this.checked)", 'Progreso de lectura junto al nombre del proyecto', 'Una barrita con los papers leídos.')
    + cChk(c.webBtn, "setCfg('webBtn', this.checked);render()", 'Botón «🌐 Webs» en la cabecera', 'Muestra u oculta en la lista las páginas web guardadas con la extensión del navegador. También se cambia desde la extensión (⚙).'))
    + cfgBlk('sbm', 'Barra lateral', ci(`<div class="dmode cmode"><div class="seg" role="group" aria-label="Barra lateral"><button class="${fo ? '' : 'on'}" aria-pressed="${!fo}" data-onclick="sbModeSet('classic')">Clásica</button><button class="${fo ? 'on' : ''}" aria-pressed="${fo}" data-onclick="sbModeSet('folders')">Carpetas</button></div>
      <small>${fo ? (c.sbTreePos === 'bottom' ? 'Las secciones van en árbol en la parte de abajo de la barra; lo demás, encima, en pestañas.' : 'Las secciones ocupan la parte de arriba de la barra, en árbol; lo demás va debajo, en pestañas.') : 'La barra de siempre: las secciones van en Filtros.'}${hlp('Carpetas: el árbol de secciones a un lado y, al otro, separado por una raya que se arrastra para repartir el alto, Filtros, Orden, Vistas y Recientes en pestañas (se ve una cada vez). Las secciones pueden ir arriba o abajo. Qué pestañas salen se elige en el ⋯ de las pestañas o del árbol. Solo en el ordenador; en el móvil la barra es siempre la misma. Se guarda en el JSON del proyecto.')}</small></div>`)
    + (fo ? ci(`<div class="dmode cmode csub"><div class="seg" role="group" aria-label="Secciones arriba o abajo"><button class="${c.sbTreePos === 'bottom' ? '' : 'on'}" aria-pressed="${c.sbTreePos !== 'bottom'}" data-onclick="sbTreePosSet('top')">Secciones arriba</button><button class="${c.sbTreePos === 'bottom' ? 'on' : ''}" aria-pressed="${c.sbTreePos === 'bottom'}" data-onclick="sbTreePosSet('bottom')">Secciones abajo</button></div>
      <small>Dónde van las secciones en la barra Carpetas.</small></div>`)
      + cChk(!c.sbSwHide, 'sbSwSet(this.checked)', 'Botón ⤓/⤒ en la barra para cambiarlo', 'Junto a las pestañas de la barra Carpetas, un botón pone las secciones arriba o abajo. Si lo quitas, se cambia aquí o en el ⋯ de Secciones.') : '')
    + ci(`<div class="dmode cmode"><div class="seg" role="group" aria-label="Secciones de la barra"><button class="${secView() === 'tree' ? 'on' : ''}" aria-pressed="${secView() === 'tree'}" data-onclick="secViewSet('tree')">Secciones en árbol</button><button class="${secView() === 'chips' ? 'on' : ''}" aria-pressed="${secView() === 'chips'}" data-onclick="secViewSet('chips')">En chips</button></div>
      <small>${secView() === 'chips' ? 'Cada sección es un chip redondo de su color; las subsecciones, con «↳».' : 'Se pliegan, se arrastran y se eligen con el teclado.'}${hlp('Las dos formas de ver las secciones en la barra lateral. En chips, cada subsección va con «↳» y su ruta sale al pasar el ratón; un clic elige la sección y se pueden soltar papers encima. Las secciones ocultas se eligen en Gestionar secciones. Se guarda en el JSON del proyecto.')}</small></div>`))
    + cfgBlk('list', 'Lista, tarjetas y ficha', sel('Vista de la lista', 'También con el botón de la fila de «Nuevo paper» (clic: la siguiente; clic derecho: elegir). La lista es compacta, una fila por paper, con sus notas y documentos desplegables.', "setView(this.value)", viewsOn().map(([k, , t]) => [k, t]), viewOf()) + cChk(c.showImg !== false, "setCfg('showImg', this.checked);render()", 'Imagen del paper en las tarjetas y la tabla', 'Si el paper no tiene imagen, sale la portada de su PDF.')
    + sel('Botones 📄 PDF y 🖼 Captura de las tarjetas', 'Solo salen en los papers que tienen PDF, EPUB o captura. «Arriba»: iconos pequeños en la barra de la tarjeta. «En el lateral»: una columna de iconos a la derecha de la tarjeta. Siguen en la ficha y en la tabla.', "setCfg('docBtns', this.value); render()", [['top', 'Arriba, discretos'], ['side', 'En el lateral'], ['both', 'Arriba y en el lateral'], ['none', 'Ocultos']], c.docBtns || 'top')
    + cChk(c.showWebs, "setCfg('showWebs', this.checked);render()", 'Mostrar en la lista las páginas web guardadas con la extensión', 'Apagado, no salen en la lista pero siguen en tu biblioteca y se pueden citar.')
    + cChk(c.bibSecs, "bibCfgSet(this.checked)", 'Secciones de bibliografía', 'Apartados de la bibliografía (fuentes primarias, secundarias…). Apagadas, la ficha sigue mostrando el botón para crearlas; lo ya asignado se conserva.')
    + cChk(c.aliasInMore, "setCfg('aliasInMore', this.checked)", 'En «Datos», esconder el «Título personalizado» vacío en modo Sencillo', 'Si no, sale siempre bajo el título; si tiene texto, se ve igualmente.'))
    + cfgBlk('rpn', 'Panel derecho', sel('Vista previa del PDF en el panel «▥ Ficha»', 'El panel de la derecha (botón ▥, arriba a la derecha junto a «Archivo») enseña los datos del paper elegido y la primera página de su PDF. Solo en el ordenador.', 'rpPrevSet(this.value)', [['top', 'Arriba'], ['bottom', 'Abajo'], ['off', 'No mostrar']], rpPrevPos()))
    + cfgBlk('inbox', 'PDF por citar', cChk(c.showInbox !== false, 'setShowInbox(this.checked)', 'Mostrar la sección «PDF por citar» en la página principal')
      + cChk(c.ocrIn !== false, "setCfg('ocrIn', this.checked)", 'Leer también los PDF escaneados', 'Si un PDF no tiene texto, se reconoce el de su primera página para sacar el título, el autor y el DOI. Se hace en este dispositivo; la primera vez se descargan unos 9 MB.')
    + sel('Dónde', '', "setCfg('inboxPos', this.value); inboxDraw()", [['bottom', 'Debajo de la lista'], ['top', 'Encima de la lista']], c.inboxPos === 'top' ? 'top' : 'bottom')
    + cChk(c.inboxBtn, "setCfg('inboxBtn', this.checked); inboxDraw()", 'Mostrarla solo al pulsar 🗃️ en la cabecera', 'El botón 🗃️ aparece cuando hay PDF por citar.')),
    rd: cfgBlk('vwf', 'Visor de PDF y EPUB', vfCfgHtml())
    + cfgBlk('pdf', 'Abrir los PDF', sel('Abrir los PDF en el ordenador', 'Ctrl + clic en 📄 hace lo contrario. En el móvil y la tableta se abren siempre dentro. Lo que anotes en la pestaña nueva se guarda en esta.', "setCfg('pdfTab', this.value)", [['tab', 'En una pestaña nueva'], ['app', 'Dentro de la aplicación']], c.pdfTab === 'app' ? 'app' : 'tab')
    + cChk(c.annAuto, "setCfg('annAuto', this.checked)", 'Nota «Anotaciones del PDF» al día en cada paper', 'Una nota con los subrayados y comentarios del PDF, que se pone al día sola.')
    + ci(`<div class="row cfgact"><button data-onclick="txBuild()">🔎 Preparar la búsqueda en el texto</button><small>Saca el texto de los PDF y EPUB que este navegador ya tiene copiados, para poder buscar dentro de ellos.</small></div>`))
    + cfgBlk('rel', 'Relaciones entre papers', sel('Cuando un PDF cita papers de tu biblioteca', 'Al abrir un PDF en el visor completo (con «🔗 Relaciones «cita a» desde la bibliografía del PDF» encendida en Visor de PDF y EPUB) y al añadir un paper que ya citaban tus PDF. «Seguras»: mismo DOI, o título con el autor o el año. Las dudosas siempre se preguntan.', "setCfg('relPdf', this.value)", [['ask', 'Preguntar (y enlazar las seguras con un clic)'], ['auto', 'Enlazar solas las seguras'], ['off', 'No hacer nada']], relPdfMode())
    + ci(`<div class="row cfgact"><button data-onclick="rbScanAll()">📄 Buscar relaciones en tus PDF</button><small>Lee la bibliografía de los PDF que este navegador tiene (una vez cada uno) y propone las «cita a» que faltan. No sale nada a internet.</small></div>`))
    + cfgBlk('read', 'Repaso y estadísticas', cChk(c.showRev, "setCfg('showRev', this.checked);revDraw0()", '🧠 Repaso de subrayados en la barra lateral', 'Unos pocos subrayados al día, para no olvidarlos.')
    + cChk(c.showStats, "rlCfgShow(this.checked)", '📊 Botón de estadísticas de lectura', 'En la barra lateral (y en ⋯ de la barra en modo Carpetas). Solo enseña lo guardado.')
    + cChk(c.rlLog, "setCfg('rlLog', this.checked)", '⏱ Guardar el tiempo y las páginas que lees', 'Se puede guardar aunque el botón esté oculto. Apagado, no se guarda nada mientras lees.')),
    no: cfgBlk('cite', 'Citas', sel('Estilo de cita principal', 'También es el de «Exportar» al elegirlo aquí, y decide qué campos salen en el modo Sencillo de «Datos».', 'setMainStyle(this.value)', [], '').replace('</select>', styOpts(mainSty()) + '</select>')
    + ci(detUI(mainSty(), 'cfg'))
    + sel('Formato de «❝ Copiar con su cita»', 'Al copiar lo seleccionado en el visor, un subrayado o una nota: el texto entre comillas con la cita en el texto del estilo principal y la página. Para LaTeX, Typst y Markdown se usa la clave de cita (se fija al copiar).', "setCfg('citeFmt', this.value)", CITE_FMTS.map(([k, t]) => [k, esc(t)]), c.citeFmt)
    + cChk(c.citeOnlyMain, "setCfg('citeOnlyMain', this.checked)", 'En «Cita», solo el estilo principal', 'Si no, salen todos, con el principal primero.')
    + cChk(c.export.inText, 'setInText(this.checked)', 'En «Cita», también la cita en el texto y las notas (Chicago)')
    + cChk(c.bibDrive, 'setBibDrive(this.checked)', 'Mantener mis referencias (.bib) en mi Drive', 'Un archivo «<proyecto>.bib» en la carpeta «GPapers» de tu Drive, que se rehace solo al sincronizar. Para Overleaf, Typst o TeXstudio con Google Drive para ordenador: las claves de cita no cambian.')
    + ci(cfgSec('ty', 'Typst (desde Word)', '<div id="tyCfg"></div>')))
    + cfgBlk('nts', 'Notas', cChk(c.fmtOpen, 'setFmtDefault(this.checked)', 'Barra de formato de las notas desplegada por defecto')
    + cChk(c.ntagsInTags, 'ntagsShowSet(this.checked)', 'Etiquetas de las notas también en «Etiquetas» de la barra', 'Cada nota puede llevar etiquetas propias (🏷 en la nota). Con esto, salen también en el filtro de etiquetas de la barra lateral, aparte: al elegir una, se ven los papers con alguna nota que la lleve.')
    + ci(cfgSec('tpl', 'Plantillas de nota', tplUI())))
    + cfgBlk('own', 'Tipos y estilos propios', ci(cfgSec('ct', 'Tipos de documento propios', ctUI())) + ci(cfgSec('cu', 'Estilos de cita personalizados', cuUI()))),
    sc: cfgBlk('sc', 'Atajos de teclado', `<div class="sct"><p class="cfgnote2"><small>Clic en una combinación para cambiarla; Retroceso la quita.</small></p>${Object.keys(SC_NAMES).map(a => ci(`<div class="scr"><span>${SC_NAMES[a]}</span><span class="scb"><button class="${recAct === a ? 'rec' : ''}" data-onclick="recActSet('${a}')">${recAct === a ? 'Pulsa una tecla… (Esc cancela)' : esc(scTxt(c.shortcuts[a])) || 'Sin asignar'}</button>${c.shortcuts[a] ? `<button title="Quitar" data-onclick="setSC('${a}','')">✕</button>` : ''}</span></div>`)).join('')}<p class="row"><button data-onclick="resetSC()">Restablecer atajos</button></p></div>`),
    da: cfgBlk('drive', 'Google Drive', ci(`<p class="cfgnote2">${on ? `<b>Sesión iniciada</b>${p.who ? ' como ' + esc(p.who) : ''}.${hlp('Sincronizar ahora, autoguardado, cerrar sesión y borrar tus datos de Drive también están en el botón 🔄 de la cabecera.')}` : '<b>Sin conectar.</b> Conéctalo para sincronizar tus proyectos con tu Google Drive.'}</p>
      ${on ? `<p class="row cfgdr"><button data-onclick="syNow()">🔄 Sincronizar ahora</button><button data-onclick="syLogout()">🚪 Cerrar sesión</button><button class="danger" data-onclick="$('#cfg').close();syLeaveWipe()">🧹 Cerrar sesión y borrar este dispositivo</button></p>` : syAvail() ? `<p class="row cfgdr"><button data-onclick="$('#cfg').close();syIntro()">🔄 Conectar con Google Drive</button></p>` : ''}`)
    + cChk(c.pdfDrive, 'setPdfDrive(this.checked)', 'Subir a mi Google Drive los PDF enlazados', syOn() ? 'Cada PDF enlazado se copia solo a la carpeta privada y oculta de tu Google Drive (la misma de la sincronización) y se puede abrir desde otros dispositivos. Nadie más lo ve. Máx. 100 MB por PDF.' : 'Necesita la sesión de Google Drive iniciada (botón 🔄 de la cabecera).')
    + cChk(c.relBibDrive, 'relBibDriveSet(this.checked)', 'Guardar en mi Google Drive las bibliografías leídas de los PDF', 'Un archivo aparte en la carpeta oculta de la sincronización (gpapers-bibs.json, uno por proyecto), no dentro de tu biblioteca. Así otro dispositivo no tiene que volver a leer cada PDF para proponer relaciones o «Lo que te falta». Apagado, se quedan solo en este navegador.')
    + cChk(c.pdfVis, 'setPdfVis(this.checked)', 'Guardar también los PDF en mi Drive normal, con los subrayados dentro (carpeta «GPapers»)', `Vale para todos los PDF, con cita o sin ella; cada uno puede cambiarlo en su ficha (Datos) o en el visor (⋯). La copia se puede abrir desde Drive, Acrobat o Foxit; GPaper la actualiza al cambiar las anotaciones y nunca la borra. ${syP().fileScope ? 'Permiso de Google concedido.' : 'Google pedirá un permiso más la primera vez (solo para los archivos que crea la app, no ve el resto de tu Drive).'}`))
    + cfgBlk('tools', 'Espacio y herramientas', ci(`<details class="cs" ${CFG_OPEN.has('sto') ? 'open' : ''} data-ontoggle="stoToggle(this.open)"><summary>Espacio usado en este navegador</summary><div class="csb" id="cfgSto">${(CFG_TAB === 'da' || CFG_Q) && CFG_OPEN.has('sto') ? stoHTML() : ''}</div></details>`)
    + (mdEnVieja() ? ci(`<div class="row cfgact"><button data-onclick="$('#cfg').close();mdLlevar()">📦 Llevar mis datos a gpaper.es</button><small>Copia a gpaper.es lo que GPaper guarda en este navegador (proyectos, PDF guardados, copias y ajustes). Aquí no se borra nada.</small></div>`) : '')
    + ci(`<div class="row cfgact"><button data-onclick="bvRestore()">🧪 Recuperar el proyecto de prueba</button><small>Si borraste «Mi proyecto Prueba», con los papers de ejemplo, lo vuelve a crear y lo abre.</small></div>`)
    + ci(`<div class="row cfgact"><button data-onclick="retrCheck()">⚠ Comprobar retractados</button><small>Envía a OpenAlex los DOI de los papers de este proyecto y marca los que la revista retiró.</small></div>`)
    + cChk(c.retrMes, 'retrMesSet(this.checked)', 'Comprobar los retractados una vez al mes', 'Envía a OpenAlex, sin tu nombre ni tus notas, los DOI de los papers de este proyecto. Solo avisa si encuentra alguno nuevo.')
    + ci(`<div class="row cfgact"><button data-onclick="mfPub()">📰 Buscar preprints ya publicados</button><small>Pregunta a CrossRef, por el DOI o el título, si tus preprints tienen ya versión publicada, y ofrece sus datos.</small></div>`)
    + sel('Días en la papelera', 'Los papers eliminados se borran definitivamente al pasar estos días.', 'trashDaysSet(this.value)', TRASH_OPT.map(n => [n, n + ' días']), trashDays())
    + cChk(c.jsonPretty, "setCfg('jsonPretty', this.checked)", 'Guardar el archivo JSON con sangría', 'Más fácil de leer a mano, pero más grande y algo más lento.'))};
}
function cfgBody() {   // con texto en el buscador: los ajustes de todas las pestañas que coinciden, con los bloques abiertos
  queueMicrotask(() => typeof tyDraw === "function" && tyDraw().catch(() => {}));   // el bloque Typst se rellena aparte (lee el navegador)
  const B = cfgBodies(), q = norm(CFG_Q).trim();
  if (!q) return B[CFG_TAB] + `<p class="cfgfoot"><small>Estos ajustes son comunes a todos los proyectos y se guardan en el JSON de cada uno, salvo los que llevan ${cDev}.</small></p>`;
  return CFG_TABS.map(([k, t]) => `<section class="cfgsr" data-t="${k}"><h3>${t}</h3>${B[k]}</section>`).join('') + '<p class="empty cfgnone" hidden>Ningún ajuste coincide.</p>';
}
function cfgFilter() {
  const q = norm(CFG_Q).trim().split(/\s+/).filter(Boolean), box = $('#cfgB'); if (!q.length || !box) return;
  const ok = el => { const t = norm(el.textContent); return q.every(w => t.includes(w)); };
  box.querySelectorAll('details').forEach(d => { d.open = true; d.removeAttribute('data-ontoggle'); });
  const top = [...box.querySelectorAll('.ci')].filter(e => !e.parentElement.closest('.ci'));
  top.forEach(e => { const blk = e.closest('details.cblk'); e.hidden = !(ok(e) || (blk && ok(blk.querySelector(':scope>summary')))); });
  const vis = el => top.filter(e => el.contains(e)).some(e => !e.hidden);
  box.querySelectorAll('details').forEach(d => { if (!d.closest('.ci') && top.some(e => d.contains(e))) d.hidden = !vis(d); });
  box.querySelectorAll('.cfgsr').forEach(s => s.hidden = !vis(s));
  box.querySelector('.cfgnone').hidden = [...box.querySelectorAll('.cfgsr')].some(s => !s.hidden);
  if (mvOn()) return;   // en el ordenador, las pestañas siguen: cada una dice cuántos ajustes coinciden y se ve solo la elegida
  const n = Object.fromEntries([...box.querySelectorAll('.cfgsr')].map(s => [s.dataset.t, top.filter(e => s.contains(e) && !e.hidden).length]));
  if (!n[CFG_TAB]) { const k = CFG_TABS.map(([k]) => k).find(k => n[k]); if (k) CFG_TAB = k; }
  document.querySelectorAll('#cfg .ctabs button').forEach((b, i) => { const k = CFG_TABS[i][0]; b.classList.toggle('on', k === CFG_TAB); b.setAttribute('aria-selected', k === CFG_TAB); b.classList.toggle('cfg0', !n[k]); b.innerHTML = cfgTabHtml(i, n[k]); });
  box.querySelectorAll('.cfgsr').forEach(s => { s.hidden = s.dataset.t !== CFG_TAB || !n[s.dataset.t]; s.querySelector('h3').hidden = true; });
}
function cfgQSet(v) { CFG_Q = v; $('#cfgB').innerHTML = cfgBody(); $('#cfg .ctabs').hidden = mvOn() && !!norm(v).trim(); if (norm(v).trim()) return cfgFilter();
  document.querySelectorAll('#cfg .ctabs button').forEach((b, i) => { const k = CFG_TABS[i][0]; b.innerHTML = cfgTabHtml(i); b.classList.remove('cfg0'); b.classList.toggle('on', k === CFG_TAB); b.setAttribute('aria-selected', k === CFG_TAB); }); }
function drawCfg() {
  const q = !!norm(CFG_Q).trim();
  $('#cfg').innerHTML = `<div class="dh"><h2>Configuración</h2><div class="dbtn"><button data-onclick="$('#cfg').close()">Cerrar ✕</button></div></div>
    <input id="cfgQ" type="search" placeholder="Buscar un ajuste (p. ej. PDF, color, Drive)" aria-label="Buscar un ajuste" value="${esc(CFG_Q)}" data-oninput="cfgQSet(this.value)">
    <div class="cfgw"><nav class="ctabs cnav" role="tablist" aria-label="Apartados de la configuración" ${q && mvOn() ? 'hidden' : ''}>${CFG_TABS.map(([k], i) => `<button role="tab" aria-selected="${CFG_TAB === k}" class="${CFG_TAB === k ? 'on' : ''}" data-onclick="cfgTab('${k}')">${cfgTabHtml(i)}</button>`).join('')}</nav>
    <div id="cfgB">${cfgBody()}</div></div>`;
  cfgFilter();
  cfgTabSee();
}
/* ---- Editor de estilos personalizados (Configuración) ---- */
const CU_BASE = (() => {   // estilos de serie como punto de partida: plantillas aproximadas (en español, salvo IEEE) que se ajustan a mano
  const cg = t => ({...t, congreso: t.congreso ?? t.capitulo});   // el congreso se escribe como un capítulo de actas
  const CONS = '[ \\[Consulta: {accessed}\\].]', CONSM = '[ \\[consultado {accessed}\\]]';
  return {
    apa: {name: 'APA 7', order: 'alpha', dis: true, dateFmt: 'long', lang: 'es', au: {fmt: 'ap_ini', last: 'auto'}, inText: '({authorsShort}, {year|s.f.}[ {origYear:br}][, {loc:pp}])',
      tpl: {'*': '{authors} ({year|s.f.})[ {origYear:br}]. {title}. {venue:i}[, {volume:i}][({issue})][, {pages}]. {link}',
        libro: '{authors} ({year|s.f.})[ {origYear:br}]. {title:i}[ ({edition})]. {venue}. {link}',
        capitulo: '{authors} ({year|s.f.})[ {origYear:br}]. {title}. En [{editors:fmt=ini_ap} (Ed.), ]{venue:i}[ ({pages:pp})]. [{publisher}. ]{link}',
        congreso: '{authors} ({year|s.f.})[ {origYear:br}]. {title:i} \\[Comunicación en congreso\\]. {venue}[, {place}]. {link}',
        tesis: '{authors} ({year|s.f.})[ {origYear:br}]. {title:i} \\[{thesisType}[, {venue}]\\]. {link}',
        web: '{authors} ({datey:pat=D de MMMM, YYYY|s.f.})[ {origYear:br}]. {title:i}. {venue}. {link}',
        prensa: '{authors} ({datey:pat=D de MMMM, YYYY|s.f.})[ {origYear:br}]. {title}. {venue:i}. {link}'}},
    vancouver: {name: 'Vancouver', order: 'list', dis: false, dateFmt: 'long', lang: 'es', au: {fmt: 'ap_ini_sp', last: ', ', max: 6, show: 6, etAl: ', et al.'}, inText: '',
      tpl: cg({'*': '{authors}. {title}. {venue} \\[Internet\\]. {year}[ {origYear:br}]' + CONSM + '[; {volume}[({issue})][:{pages}]]. [Disponible en: {link}]',
        libro: '{authors}. {title} \\[Internet\\]. [{edition} ][{place}: ]{venue}; {year}[ {origYear:br}]' + CONSM + '. [Disponible en: {link}]',
        capitulo: '{authors}. {title}. [En: {editors}, editor. ]{venue} \\[Internet\\]. [{place}: ]{publisher}; {year}[ {origYear:br}]' + CONSM + '. [p. {pages}. ][Disponible en: {link}]',
        tesis: '{authors}. {title} \\[{thesisType:low} en Internet\\]. [{place}: ]{venue}; {year}[ {origYear:br}]' + CONSM + '. [Disponible en: {link}]',
        web: '{authors}. {title} \\[Internet\\]. [{place}: ]{venue}; {datey}[ {origYear:br}]' + CONSM + '. [Disponible en: {link}]',
        prensa: '{authors}. {title}. {venue} \\[Internet\\]. {datey}[ {origYear:br}]' + CONSM + '[; {volume}[({issue})][:{pages}]]. [Disponible en: {link}]'})},
    mla: {name: 'MLA', order: 'alpha', dis: false, dateFmt: 'long', lang: 'es', au: {fmt: 'ap_nom', last: 'auto', firstOnly: true, max: 2, show: 1, etAl: ', et al.'}, inText: '({authorsShort}[ {loc}])',
      tpl: cg({'*': '{authors}. “{title}”. {venue:i}[, vol. {volume}][, núm. {issue}], {year}[ {origYear:br}][, {pages:pp}][, {link}]. [Consultado el {accessed}.]',
        libro: '{authors}. {title:i}. [{edition}, ]{venue}, {year}[ {origYear:br}][, {link}]. [Consultado el {accessed}.]',
        capitulo: '{authors}. “{title}”. {venue:i}[, editado por {editors:fmt=nom_ap}], {publisher}, {year}[ {origYear:br}][, {pages:pp}][, {link}]. [Consultado el {accessed}.]',
        tesis: '{authors}. {title:i}. [{thesisType}, ]{venue}, {year}[ {origYear:br}][, {link}]. [Consultado el {accessed}.]',
        web: '{authors}. “{title}”. {venue:i}, {datey:pat=D MMM YYYY}[ {origYear:br}][, {link}]. [Consultado el {accessed}.]',
        prensa: '{authors}. “{title}”. {venue:i}[, vol. {volume}][, núm. {issue}], {datey}[ {origYear:br}][, {pages:pp}][, {link}]. [Consultado el {accessed}.]'})},
    ieee: {name: 'IEEE', order: 'list', numbered: true, numFmt: 'br', dis: false, dateFmt: 'long', lang: 'en', au: {fmt: 'ini_ap', last: ', and '}, inText: '',
      tpl: {'*': '{authors}, “{title},” {venue:i}[, vol. {volume}][, no. {issue}][, pp. {pages}][, {date:pat=MMMM YYYY}[ {origYear:br}]]. \\[Online\\]. Available: {link}',
        libro: '{authors}, {title:i}[, {edition}]. [{place}: ]{venue}[, {date:pat=MMMM YYYY}[ {origYear:br}]]. \\[Online\\]. Available: {link}',
        capitulo: '{authors}, “{title},” in {venue:i}[, {editors:fmt=ini_ap}, Ed]. [{place}: ]{publisher}[, {date:pat=MMMM YYYY}[ {origYear:br}]][, pp. {pages}]. \\[Online\\]. Available: {link}',
        congreso: '{authors}, “{title},” in {venue}[, {place}][, {date:pat=MMMM YYYY}[ {origYear:br}]][, pp. {pages}]. \\[Online\\]. Available: {link}',
        tesis: '{authors}, “{title},” Ph.D. dissertation, {venue}[, {place}][, {date:pat=MMMM YYYY}[ {origYear:br}]]. \\[Online\\]. Available: {link}',
        web: '{authors}. ({datey:pat=YYYY, MMMM D})[ {origYear:br}]. {title}. {venue} \\[Online\\]. Available: {link}',
        prensa: '{authors}, “{title},” {venue:i}, {datey:pat=MMMM D, YYYY}[ {origYear:br}][, pp. {pages}]. \\[Online\\]. Available: {link}'}},
    chicago_af: {name: 'Chicago autor-fecha', order: 'alpha', dis: true, dateFmt: 'long', lang: 'es', au: {fmt: 'ap_nom', last: 'auto', firstOnly: true}, inText: '({authorsShort} {year|s.f.}[ {origYear:br}][, {loc}])',
      tpl: cg({'*': '{authors}. {year|s.f.}[ {origYear:br}]. “{title}”. {venue:i}[ {volume}][, n.º {issue}][ ({date:pat=MMMM})][: {pages}]. [{link}.]',
        libro: '{authors}. {year|s.f.}[ {origYear:br}]. {title:i}. [{edition}. ][{place}: ]{venue}. [{link}.]',
        capitulo: '{authors}. {year|s.f.}[ {origYear:br}]. “{title}”. En {venue:i}[, editado por {editors:fmt=nom_ap}][, {pages}]. [{place}: ]{publisher}. [{link}.]',
        tesis: '{authors}. {year|s.f.}[ {origYear:br}]. “{title}”. {thesisType}, {venue}. [{link}.]',
        web: '{authors}. {year|s.f.}[ {origYear:br}]. “{title}”. {venue}. [{link}.]',
        prensa: '{authors}. {year|s.f.}[ {origYear:br}]. “{title}”. {venue:i}, {date:pat=D de MMMM de YYYY}. [{link}.]'})},
    chicago_nb: {name: 'Chicago notas y bibliografía', order: 'alpha', dis: false, dateFmt: 'long', lang: 'es', au: {fmt: 'ap_nom', last: 'auto', firstOnly: true}, inText: '',
      tpl: cg({'*': '{authors}. “{title}”. {venue:i}[ {volume}][, n.º {issue}][ ({datey:pat=MMMM YYYY}[ {origYear:br}])][: {pages}]. [{link}.]',
        libro: '{authors}. {title:i}. [{edition}. ][{place}: ]{venue}, {year|s.f.}[ {origYear:br}]. [{link}.]',
        capitulo: '{authors}. “{title}”. En {venue:i}[, editado por {editors:fmt=nom_ap}][, {pages}]. [{place}: ]{publisher}, {year|s.f.}[ {origYear:br}]. [{link}.]',
        tesis: '{authors}. “{title}”. {thesisType}, {venue}, {year|s.f.}[ {origYear:br}]. [{link}.]',
        web: '{authors}. “{title}”. {venue}, {year|s.f.}[ {origYear:br}]. [{link}.]',
        prensa: '{authors}. “{title}”. {venue:i}, {date:pat=D de MMMM de YYYY}[ {origYear:br}]. [{link}.]'})},
    une_nf: {name: 'UNE-ISO 690 nombre-fecha', order: 'alpha', dis: true, dateFmt: 'dmy', lang: 'es', au: {fmt: 'ap_nom', last: 'auto', first: '{L}, {g}', each: '{g} {L}'}, inText: '',
      tpl: cg({'*': '{authors}, {year|s.f.}[ {origYear:br}]. {title}. En línea. {venue:i}[, {volume:b}][({issue})][, pp. {pages}]. Disponible en: {link}.' + CONS,
        libro: '{authors}, {year|s.f.}[ {origYear:br}]. {title:i}. En línea. [{edition}. ][{place}: ]{venue}. Disponible en: {link}.' + CONS,
        capitulo: '{authors}, {year|s.f.}[ {origYear:br}]. {title}. En línea. En: {editors:fmt=nom_ap:upper=1} (ed.). {venue:i}. [{place}: ]{publisher}[, pp. {pages}]. Disponible en: {link}.' + CONS,
        tesis: '{authors}, {year|s.f.}[ {origYear:br}]. {title:i}. En línea. {thesisType}. [{place}: ]{venue}. Disponible en: {link}.' + CONS,
        web: '{authors}, {year|s.f.}[ {origYear:br}]. {title}. {venue}. En línea. {date}. Disponible en: {link}.' + CONS,
        prensa: '{authors}, {year|s.f.}[ {origYear:br}]. {title}. En línea. {venue:i}. {date}[, pp. {pages}]. Disponible en: {link}.' + CONS})},
    une_num: {name: 'UNE-ISO 690 numérico', order: 'list', numbered: true, numFmt: 'br', dis: false, dateFmt: 'dmy', lang: 'es', au: {fmt: 'ap_nom', last: 'auto', first: '{L}, {g}', each: '{g} {L}'}, inText: '',
      tpl: cg({'*': '{authors}. {title}. En línea. {venue:i}. {year}[ {origYear:br}][, {volume:b}][({issue})][, pp. {pages}]. Disponible en: {link}.' + CONS,
        libro: '{authors}. {title:i}. En línea. [{edition}. ][{place}: ]{venue}, {year}[ {origYear:br}]. Disponible en: {link}.' + CONS,
        capitulo: '{authors}. {title}. En línea. En: {editors:fmt=nom_ap:upper=1} (ed.). {venue:i}. [{place}: ]{publisher}, {year}[ {origYear:br}][, pp. {pages}]. Disponible en: {link}.' + CONS,
        tesis: '{authors}. {title:i}. En línea. {thesisType}. [{place}: ]{venue}, {year}[ {origYear:br}]. Disponible en: {link}.' + CONS,
        web: '{authors}. {title}. {venue}. En línea. {date}[ {origYear:br}]. Disponible en: {link}.' + CONS,
        prensa: '{authors}. {title}. En línea. {venue:i}. {date}[ {origYear:br}][, pp. {pages}]. Disponible en: {link}.' + CONS})}
  };
})();
CU_BASE.derecho = {...CU_BASE.apa, name: 'Derecho y jurisprudencia', group: 'law', tpl: {...CU_BASE.apa.tpl,   // doctrina en APA; legislación y jurisprudencia como en los anexos
  legislacion: '[{place}. ]{title}. [{venue}][, {date:pat=D de MMMM de YYYY}][, núm. {issue}][, {pages:pp}]. [\\[consultado {accessed}\\]. ][Disponible en: {url}]',
  jurisprudencia: '[{place}. ]{venue}[ ({series})]. [Caso {title}[ ({seriesNumber})]. ]{subtype|Sentencia}[ núm. {docNumber}][, de {date:pat=D de MMMM de YYYY}][, {ecli}]. [\\[Versión electrónica. Base de datos de {publisher}\\] ][\\[consultado {accessed}\\]. ][Disponible en: {url}]'}};
/* ---- Botón derecho sobre un campo de la plantilla: opciones propias de ese campo ---- */
let CUF = null;   // {s, e}: posición del {campo…} que se edita dentro del textarea
function cuCtx(e) {
  const t = $('#cuT'), a = t.selectionStart, b = t.selectionEnd, m = [...t.value.matchAll(/\{[^{}]*\}/g)].find(x => a === b ? a > x.index && a < x.index + x[0].length : a < x.index + x[0].length && b > x.index); if (!m) return;   // fuera de un campo: menú normal
  CUF = {s: m.index, e: m.index + m[0].length}; cufShow(e);
}
function cuCtxChip(e, k) {   // botón derecho en la lista de campos: lo inserta y abre sus opciones
  const t = $('#cuT'); if (!t) return; t.focus(); const s = t.selectionStart; t.setRangeText(`{${k}}`, s, t.selectionEnd, 'end'); cuTpl(t.value); CUF = {s, e: s + k.length + 2}; cufShow(e);
}
function cufShow(e) {
  const t = $('#cuT'), n = cuParse(t.value.slice(CUF.s, CUF.e))[0][0]; if (!n || n.t !== 'f') return;
  const [mods, op] = cuSplit(n.m), k = n.k, lab = CU_F.find(f => f[0] === k)?.[1] || k, has = m => mods.includes(m);
  const chk = (m, l) => `<label class="row"><input type="checkbox" data-m="${m}" ${has(m) ? 'checked' : ''} data-onchange="cufApply()"> ${l}</label>`;
  const sel = (key, o, v, attr = 'data-o') => `<select ${attr}="${key}" data-onchange="cufApply()">${Object.entries(o).map(([a, b]) => `<option value="${esc(a)}" ${String(v ?? '') === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  const txt = (key, v, ph = '') => `<input data-o="${key}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" data-oninput="cufApply()">`;
  const num = (key, v) => `<input data-o="${key}" type="number" min="0" max="99" value="${esc(v ?? '')}" placeholder="—" data-oninput="cufApply()">`;
  const fld = (l, c) => `<label>${l}${c}</label>`, TRI = {'': 'Como el estilo', 1: 'Sí', 0: 'No'}, ST = o => ({'': 'Como el estilo', ...o});
  const pick = (list, v) => Object.fromEntries([['', '—'], ...list.map(x => [x, CU_M[x]])]);
  let h = `<div class="cuf2"><div class="ctxh">Campo «${esc(lab)}»</div>`;
  if (CUF_PERSON.includes(k)) h += `<div class="cuh2">Cómo se escribe cada persona</div>${fld('Formato', sel('fmt', ST(CU_AU), op.fmt))}
    ${fld('Personalizado: primer autor', txt('first', op.first, '{L}, {g}'))}${fld('Personalizado: resto de autores', txt('each', op.each, '{g} {L}'))}
    <small>Para el personalizado: <code>{l}</code> apellido · <code>{L}</code> APELLIDO · <code>{g}</code> nombre · <code>{i}</code> iniciales con punto · <code>{n}</code> iniciales sin punto. Si solo rellenas el del resto, el primero usa el mismo.</small>
    ${fld('Entre autores', txt('sep', op.sep, 'como el estilo'))}${fld('Antes del último', sel('last', ST(CU_LAST), op.last))}
    <div class="cugrid2">${fld('Más de N autores', num('max', op.max))}${fld('Mostrar', num('show', op.show))}</div>${fld('Texto de «y otros»', txt('etal', op.etal, 'et al.'))}
    ${fld('Apellidos en mayúsculas', sel('upper', TRI, op.upper))}${fld('Solo el primero invertido', sel('fo', TRI, op.fo))}`;
  if (CUF_DATE.includes(k)) h += `<div class="cuh2">Fecha</div>${fld('Formato', sel('fmt', ST(CU_DATE), op.fmt))}${fld('Patrón propio', txt('pat', op.pat, 'D de MMMM de YYYY'))}
    <small>Letras: <code>YYYY</code> <code>YY</code> año · <code>MMMM</code> mes completo · <code>MMM</code> mes abreviado · <code>MM</code> <code>M</code> mes en número · <code>DD</code> <code>D</code> día. El patrón manda sobre el formato.</small>`;
  if (k === 'pages' || k === 'loc') h += `<div class="cuh2">Páginas</div>${chk('pp', 'Con «p.» / «pp.»')}${chk('dash', 'Raya en el rango (45–67)')}${chk('first', 'Solo la primera página')}`;
  if (k === 'edition') h += `<div class="cuh2">Edición</div>${chk('raw', 'Tal como se escribe (sin «.ª ed.»)')}`;
  h += `<div class="cuh2">Formato del texto</div><div class="row">${chk('i', 'Cursiva')}${chk('b', 'Negrita')}</div>
    ${fld('Mayúsculas', sel('case', pick(['up', 'low', 'cap', 'sent', 'title']), mods.find(m => ['up', 'low', 'cap', 'sent', 'title'].includes(m)), 'data-case'))}
    ${fld('Rodear con', sel('wrap', pick(['q', 'qq', 'par', 'br']), mods.find(m => ['q', 'qq', 'par', 'br'].includes(m)), 'data-wrap'))}
    ${fld('Punto final', sel('dot', pick(['nodot', 'dot']), mods.find(m => ['nodot', 'dot'].includes(m)), 'data-dot'))}
    <div class="cuh2">Solo si el campo tiene valor</div>${fld('Texto antes', txt('pre', op.pre))}${fld('Texto después', txt('suf', op.suf))}${fld('Si está vacío, poner', `<input data-fb value="${esc(n.fb)}" data-oninput="cufApply()">`)}
    <div class="row" style="margin-top:6px"><button data-onclick="cufReset()">Quitar todo el formato</button><button data-onclick="ctxClose()">Cerrar</button></div></div>`;
  ctxShow(e, h);
}
const CUF_PERSON = ['authors', 'author1', 'editors'], CUF_DATE = ['date', 'datey', 'accessed'];
function cufApply() {
  const t = $('#cuT'), box = $('#ctx'); if (!t || !box || !CUF) return;
  const k = /\{([^:|}]*)/.exec(t.value.slice(CUF.s, CUF.e))?.[1] || '', parts = [k], pick = a => box.querySelector(`[${a}]`)?.value;
  const on = m => box.querySelector(`[data-m="${m}"]`)?.checked;
  for (const m of ['pp', 'dash', 'first', 'raw']) if (on(m)) parts.push(m);
  if (pick('data-case')) parts.push(pick('data-case')); if (pick('data-dot')) parts.push(pick('data-dot'));
  for (const m of ['i', 'b']) if (on(m)) parts.push(m);
  if (pick('data-wrap')) parts.push(pick('data-wrap'));
  box.querySelectorAll('[data-o]').forEach(el => { if (el.value !== '') parts.push(el.dataset.o + '=' + cuEnc(el.value)); });
  const fb = box.querySelector('[data-fb]')?.value, text = '{' + parts.join(':') + (fb ? '|' + fb : '') + '}';
  t.setRangeText(text, CUF.s, CUF.e, 'preserve'); CUF.e = CUF.s + text.length; cuTpl(t.value);
}
function cufReset() { const t = $('#cuT'), k = /\{([^:|}]*)/.exec(t.value.slice(CUF.s, CUF.e))?.[1] || ''; t.setRangeText(`{${k}}`, CUF.s, CUF.e, 'preserve'); cuTpl(t.value); ctxClose(); }
function cuFromBase(k) {   // estilo propio a partir de uno de serie: plantillas de partida que se ajustan a mano
  const B = CU_BASE[k]; if (!B) return; const c = cuClean({name: B.name + ' (personalizado)', order: B.order, numbered: B.numbered, numFmt: B.numFmt, dis: B.dis, dateFmt: B.dateFmt, lang: B.lang, au: B.au, tpl: B.tpl, inText: B.inText}); c.id = uid();
  db.settings.customStyles.push(c); CU = {id: c.id, type: '*', prev: 'ej'}; cuTouch(); drawCfg();
}
let CU = {id: '', type: '*', prev: 'ej'};
const cuCur = () => db.settings.customStyles.find(c => c.id === CU.id) || db.settings.customStyles[0] || null;
const cuSample = ty => NEWF({id: 'ej', title: 'Ejemplo de título del documento', authors: ['Pérez, Juan Carlos', 'Gómez Ruiz, Ana', 'Lee, Min-ho'], editors: ['Martín, Luis'], year: 2021, type: ty, venue: 'Revista de Ejemplo', publisher: 'Editorial Ejemplo',
  place: 'Madrid', edition: '2', origYear: '1998', volume: '12', issue: '3', pages: '45-67', doi: '10.1000/xyz123', url: 'https://example.org/doc', accessed: '2026-01-15', pubDate: '2021-03-09', isbn: '978-3-16-148410-0', issn: '1234-5678', institution: 'Universidad de Ejemplo',
  docNumber: 'ABC-123', series: 'Serie Ejemplo', seriesNumber: '7', conferenceName: 'Congreso de Ejemplo', conferencePlace: 'Sevilla', conferenceDates: '3-5 de mayo de 2021', subtype: 'Informe técnico', authorRole: 'Director', userHandle: 'ejemplo', abbr: 'EJ', ecli: 'ECLI:ES:TS:2021:123',
  thesisType: 'Tesis doctoral', notes: [], tagIds: [], cites: {}, sectionIds: [], related: [], refTo: [], history: [], general: ''});
function cuPrev() {
  const el = $('#cuPrev'), c = cuCur(), st = c && STYLES['cu_' + c.id]; if (!el || !st) return;
  const o = {...ex(), ys: ''}, real = CU.prev !== 'ej' && db.papers.find(p => p.id === CU.prev), line = (p, lab) => `<div class="culn">${lab ? `<small>${esc(lab)}</small> ` : ''}${citeHtml(st.fn(p, o)) || '<small>(vacío)</small>'}</div>`;
  const p = real || cuSample(CU.type === '*' ? 'articulo' : CU.type), it = st.inText(p, o, '24');
  el.innerHTML = line(p, real ? '' : TYPES[p.type]) + (it.length ? `<div class="culn"><small>En el texto:</small> ${citeHtml(it[0].t)}</div>` : '')
    + (real ? '' : `<details><summary>Ver el ejemplo en todos los tipos</summary>${Object.entries(TYPES).map(([k, v]) => line(cuSample(k), v)).join('')}</details>`);
}
function cuUI() {
  const L = db.settings.customStyles, c = cuCur(); if (c) CU.id = c.id;
  let h = `<small>Crea tu propio estilo: una plantilla por tipo de documento con los campos de los papers. Sale en Exportar y en la pestaña Cita, y se guarda en el JSON. <a data-onclick="openHelp('estilos')">Ver la ayuda</a></small>
    <div class="row" style="margin:8px 0">${L.length ? `<select data-onchange="cuPick(this.value)">${L.map(x => `<option value="${x.id}" ${c.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
      <button data-onclick="cuAdd()">+ Nuevo estilo</button><select data-onchange="cuFromBase(this.value);put(this,'value','')" title="Empieza con las plantillas de uno de los estilos de serie y modifícalas"><option value="">+ Nuevo a partir de…</option>${STY_G.slice(0, 2).map(([g, t]) => `<optgroup label="${t}">${Object.entries(CU_BASE).filter(([, b]) => (b.group || '') === g).map(([k, b]) => `<option value="${k}">${esc(b.name)}</option>`).join('')}</optgroup>`).join('')}</select>${c ? '<button data-onclick="cuDup()">Duplicar</button><button class="danger" data-onclick="cuDel()">Eliminar</button>' : ''}</div>`;
  if (!c) return h + '<p class="empty">Aún no hay estilos personalizados.</p>';
  const sel = (k, o, v, f) => `<select data-onchange="${f}('${k}',this.value)">${Object.entries(o).map(([a, b]) => `<option value="${esc(a)}" ${String(v) === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  const au = c.au, tpl = c.tpl[CU.type] ?? c.tpl['*'] ?? '', over = CU.type !== '*' && c.tpl[CU.type] != null;
  h += `<div class="cugrid">
    <label>Nombre<input value="${esc(c.name)}" maxlength="60" data-oninput="cuSet('name',this.value)"></label>
    <label>Orden de la bibliografía${sel('order', {alpha: 'Alfabético por autor', list: 'Orden de la lista'}, c.order, 'cuSet')}</label>
    <label class="row"><input type="checkbox" ${c.numbered ? 'checked' : ''} data-onchange="cuSet('numbered',this.checked)"> Numerada</label>
    <label>Formato del número${sel('numFmt', {dot: '1.', br: '[1]', par: '(1)'}, c.numFmt, 'cuSet')}</label>
    <label class="row"><input type="checkbox" ${c.dis ? 'checked' : ''} data-onchange="cuSet('dis',this.checked)"> Distinguir 2020a / 2020b</label>
    <label>Formato de fechas${sel('dateFmt', CU_DATE, c.dateFmt, 'cuSet')}</label>
    <label>Idioma de conectores y fechas${sel('lang', {export: 'El de Exportar', es: 'Español', en: 'English'}, c.lang, 'cuSet')}</label></div>
    <div class="cuh">Autores y editores</div><div class="cugrid">
    <label>Cada autor${sel('fmt', CU_AU, au.fmt, 'cuAu')}</label><label>Entre autores<input value="${esc(au.sep)}" maxlength="10" data-oninput="cuAu('sep',this.value)"></label>
    <label>Antes del último${sel('last', CU_LAST, au.last, 'cuAu')}</label><label>Más de N autores (0 = todos)<input type="number" min="0" max="99" value="${au.max}" data-oninput="cuAu('max',+this.value)"></label>
    <label>Autores que se muestran<input type="number" min="1" max="99" value="${au.show}" data-oninput="cuAu('show',+this.value)"></label><label>Texto de «y otros»<input value="${esc(au.etAl)}" maxlength="20" data-oninput="cuAu('etAl',this.value)"></label>
    <label class="row"><input type="checkbox" ${au.upper ? 'checked' : ''} data-onchange="cuAu('upper',this.checked)"> Apellidos en mayúsculas</label><label class="row"><input type="checkbox" ${au.firstOnly ? 'checked' : ''} data-onchange="cuAu('firstOnly',this.checked)"> Solo el primero va «Apellido, …»</label></div>
    <div class="cuh">Plantilla</div>
    <label>Tipo de documento<select data-onchange="put(CU,'type',this.value,drawCfg)"><option value="*" ${CU.type === '*' ? 'selected' : ''}>Por defecto (todos los tipos)</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${CU.type === k ? 'selected' : ''}>${esc(v)}${c.tpl[k] != null ? ' ✎' : ''}</option>`).join('')}</select></label>
    <textarea id="cuT" rows="4" spellcheck="false" data-oninput="cuTpl(this.value)" data-oncontextmenu="cuCtx(event)" placeholder="p. ej. [{authors}. ]({year|s.f.}). {title:i}.">${esc(tpl)}</textarea>
    ${CU.type !== '*' ? `<small>${over ? 'Plantilla propia de este tipo.' : 'Este tipo usa la plantilla por defecto; si la editas aquí, se crea una propia.'}</small>${over ? '<button data-onclick="cuTplClear()">Quitar la de este tipo</button>' : ''}` : ''}
    <div class="cuh">Campos <small>(clic para insertar; clic derecho sobre un campo, aquí o dentro de la plantilla, para darle formato propio)</small></div><div class="cuf">${CU_F.map(([k, l]) => `<button title="{${k}} · clic derecho: insertar con opciones" data-onclick="cuIns('{${k}}')" data-oncontextmenu="cuCtxChip(event,'${k}')">${esc(l)}</button>`).join('')}</div>
    <div class="row" style="margin:6px 0"><button data-onclick="cuGroup()" title="Lo de dentro solo sale si todos sus campos tienen valor">[ ] Grupo opcional</button>
      <select data-onchange="cuModIns(this.value);put(this,'value','')" title="Se aplica al campo bajo el cursor"><option value="">Formato del campo…</option>${Object.entries(CU_M).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
    <details class="cuhelp"><summary>Cómo se escribe</summary><small>El texto va tal cual. <code>{campo}</code> inserta un dato; <code>{campo:i}</code> lo pone en cursiva (se pueden encadenar: <code>{title:i:q}</code>); <code>{year|s.f.}</code> usa «s.f.» si está vacío.
      <code>[ … ]</code> es un grupo opcional: solo sale si todos los campos de dentro tienen valor. <code>\\</code> escapa el siguiente carácter (<code>\\[</code>). Los puntos y espacios repetidos se limpian solos. Con el <b>botón derecho sobre un campo</b> de la plantilla eliges su formato (autores, fechas, páginas, cursiva, texto antes y después…) y se escribe solo. Los corchetes literales, como en <code>\\[Internet\\]</code>, se escapan con barra.</small></details>
    <label>Cita en el texto (opcional)<input value="${esc(c.inText)}" maxlength="500" data-oninput="cuSet('inText',this.value)" placeholder="({authorsShort}, {year})"></label>
    <div class="cuh">Vista previa</div><label>Con<select data-onchange="put(CU,'prev',this.value,cuPrev)"><option value="ej" ${CU.prev === 'ej' ? 'selected' : ''}>Un ejemplo</option>${db.papers.map(p => `<option value="${p.id}" ${CU.prev === p.id ? 'selected' : ''}>${esc(shortTxt(p.alias || p.title))}</option>`).join('')}</select></label>
    <div id="cuPrev" class="cuprev"></div>`;
  setTimeout(cuPrev); return h;
}
const cuTouch = () => { markDirty(); syncStyles(db.settings.customStyles, db.settings.export); cuPrev(); };
function cuSet(k, v) { const c = cuCur(); if (!c) return; c[k] = v; cuTouch(); }
function cuAu(k, v) { const c = cuCur(); if (!c) return; c.au[k] = v; cuTouch(); }
function cuTpl(v) { const c = cuCur(); if (!c) return; c.tpl[CU.type] = v; cuTouch(); }
function cuTplClear() { const c = cuCur(); delete c.tpl[CU.type]; cuTouch(); drawCfg(); }
function cuAdd() { const c = cuNew('Mi estilo ' + (db.settings.customStyles.length + 1)); db.settings.customStyles.push(c); CU = {id: c.id, type: '*', prev: 'ej'}; cuTouch(); drawCfg(); }
function cuDup() { const c = cuCur(), d = structuredClone(c); d.id = uid(); d.name += ' (copia)'; db.settings.customStyles.push(d); CU.id = d.id; cuTouch(); drawCfg(); }
async function cuDel() {
  const c = cuCur(); if (!c || !await askOk(`¿Eliminar el estilo «${c.name}»? Las citas que lo usen en Exportar volverán a APA.`, {ok: 'Eliminar', danger: 1})) return;
  db.settings.customStyles = db.settings.customStyles.filter(x => x.id !== c.id); CU.id = ''; cuTouch(); drawCfg();
}
function cuEdit(f) {   // aplica f(textarea) sobre la plantilla y guarda el resultado
  const t = $('#cuT'); if (!t) return; t.focus(); f(t); cuTpl(t.value);
}
function cuIns(txt) { cuEdit(t => { const s = t.selectionStart; t.setRangeText(txt, s, t.selectionEnd, 'end'); }); }
function cuGroup() { cuEdit(t => { const s = t.selectionStart, e = t.selectionEnd; t.setRangeText('[' + t.value.slice(s, e) + ']', s, e, 'end'); if (s === e) t.setSelectionRange(s + 1, s + 1); }); }
function cuModIns(m) {
  if (!m) return; cuEdit(t => { const v = t.value, s = t.selectionStart, o = v.lastIndexOf('{', s - 1), c = o < 0 ? -1 : v.indexOf('}', o);
    if (o < 0 || c < s - 1 || v.slice(o, s).includes('}')) return say('Coloca el cursor dentro de un campo, p. ej. {title}.');
    const bar = v.indexOf('|', o), at = bar > 0 && bar < c ? bar : c; t.setRangeText(':' + m, at, at, 'end'); });
}
/* ---- Editor de tipos propios (Configuración) ---- */
let CTS = {id: ''};
const ctCur = () => db.settings.customTypes.find(c => c.id === CTS.id) || db.settings.customTypes[0] || null;
const ctTouch = () => { markDirty(); syncTypes(db.settings.customTypes); };
function ctNew(name = 'Tipo propio') {
  const c = ctClean({name: name + (db.settings.customTypes.length ? ' ' + (db.settings.customTypes.length + 1) : ''), like: 'articulo'}); db.settings.customTypes.push(c); CTS.id = c.id; ctTouch(); return c;
}
function ctUI() {
  const L = db.settings.customTypes, c = ctCur(); if (c) CTS.id = c.id;
  let h = `<small>Crea tipos de documento para lo que los predefinidos no contemplan. Eliges qué campos muestra el formulario y cómo se llaman, y aparecen en el desplegable «Tipo» de cada paper. <a data-onclick="openHelp('tipos')">Ver la ayuda</a></small>
    <div class="row" style="margin:8px 0">${L.length ? `<select data-onchange="put(CTS,'id',this.value,drawCfg)">${L.map(x => `<option value="${x.id}" ${c.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
    <button data-onclick="ctNew();drawCfg()">+ Nuevo tipo</button>${c ? '<button data-onclick="ctDup()">Duplicar</button><button class="danger" data-onclick="ctDel()">Eliminar</button>' : ''}</div>`;
  if (!c) return h + '<p class="empty">Aún no hay tipos propios.</p>';
  const inUse = db.papers.filter(p => p.type === 'ct_' + c.id).length;
  h += `<div class="cugrid"><label>Nombre<input value="${esc(c.name)}" maxlength="60" data-oninput="ctSet('name',this.value)"></label>
    <label>Se cita como (para los estilos de serie)<select data-onchange="ctSet('like',this.value);drawCfg()">${Object.entries(TYPES).filter(([k]) => !CTYPES.has(k)).map(([k, v]) => `<option value="${k}" ${c.like === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label></div>
    <div class="row" style="margin:6px 0"><small>${inUse ? `${inUse} paper${inUse > 1 ? 's usan' : ' usa'} este tipo.` : 'Ningún paper usa este tipo todavía.'}</small><button data-onclick="ctReset()" title="Marca los campos que muestra el tipo «${esc(TYPES[c.like])}»">Usar los campos de «${esc(TYPES[c.like])}»</button></div>
    <div class="cuh">Campos del formulario <small>(siempre están título, autores, año, URL, DOI y fecha de consulta)</small></div>
    <div class="ctf"><div class="ctr"><span>Revista / editorial / sitio</span><input value="${esc(c.labels.venue || '')}" placeholder="Etiqueta propia (p. ej. Medio, Canal, Emisora)" data-oninput="ctLabel('venue',this.value)"></div>
    ${Object.entries(CT_NAMES).map(([k, n]) => `<div class="ctr"><label class="row"><input type="checkbox" ${c.fields.includes(k) ? 'checked' : ''} data-onchange="ctField('${k}',this.checked)"> ${esc(n)}</label><input value="${esc(c.labels[k] || '')}" placeholder="Etiqueta propia" ${c.fields.includes(k) ? '' : 'disabled'} data-oninput="ctLabel('${k}',this.value)"></div>`).join('')}</div>
    <small>En un estilo propio puedes usar todos los campos con <code>{campo}</code> y darle a este tipo su plantilla (Configuración → Estilos de cita personalizados → «Tipo de documento»).</small>`;
  return h;
}
function ctSet(k, v) { const c = ctCur(); if (!c) return; c[k] = v; ctTouch(); }
function ctField(k, on) { const c = ctCur(); c.fields = on ? [...new Set([...c.fields, k])] : c.fields.filter(x => x !== k); ctTouch(); drawCfg(); }
function ctLabel(k, v) { const c = ctCur(); if (v.trim()) c.labels[k] = v; else delete c.labels[k]; ctTouch(); }
function ctReset() { const c = ctCur(); c.fields = ctFieldsOf(c.like); ctTouch(); drawCfg(); }
function ctDup() { const c = structuredClone(ctCur()); c.id = uid(); c.name += ' (copia)'; db.settings.customTypes.push(c); CTS.id = c.id; ctTouch(); drawCfg(); }
async function ctDel() {
  const c = ctCur(), k = 'ct_' + c.id, n = db.papers.filter(p => p.type === k).length;
  if (!c || !await askOk(`¿Eliminar el tipo «${c.name}»?${n ? ` ${n} paper${n > 1 ? 's pasarán' : ' pasará'} a «${TYPES[c.like]}».` : ''}`, {ok: 'Eliminar tipo', danger: true})) return;
  for (const p of db.papers.concat(db.trash.map(t => t.paper))) if (p.type === k) p.type = c.like;
  for (const s of db.settings.customStyles) delete s.tpl[k];
  db.settings.customTypes = db.settings.customTypes.filter(x => x.id !== c.id); CTS.id = ''; ctTouch(); syncStyles(db.settings.customStyles, db.settings.export); render(); drawCfg();
}
const TY_KEEP = {id: '', venue: ''};   // el título del libro, por si se vuelve de «Libro» a «Capítulo»
const TY_PUB = new Set(['articulo', 'libro', 'capitulo', 'congreso', 'tesis', 'preprint', 'informe', 'resena', 'magacin']);
function typeMove(a, b, d = D) {   // «venue» es la editorial en un libro y el título del libro en un capítulo: al cambiar de tipo, cada dato va a su campo
  /* v0.67.1: de página web a publicación, la dirección del sitio («revistas.ejemplo.org») no es la revista ni la editorial: fuera, para que no salga en la cita (vuelve si vuelves a «Página web») */
  if (a === 'web' && TY_PUB.has(b) && /^([\w-]+\.)+[a-z]{2,}$/i.test(String(d.venue || '').trim())) { TY_KEEP.web = {id: d.id, v: d.venue}; d.venue = ''; }
  else if (b === 'web' && !d.venue && TY_KEEP.web?.id === d.id) d.venue = TY_KEEP.web.v;
  const part = t => t === 'capitulo' || t === 'congreso';
  if (a === 'libro' && part(b) && d.venue && !d.publisher) { d.publisher = d.venue; d.venue = TY_KEEP.id === d.id ? TY_KEEP.venue : ''; }
  else if (part(a) && b === 'libro' && d.publisher) { TY_KEEP.id = d.id; TY_KEEP.venue = d.venue; d.venue = d.publisher; d.publisher = ''; } }
function typeChange(v) {   // desplegable «Tipo» del paper; la última opción crea un tipo propio al vuelo
  if (v === '__new') { const c = ctNew(); D.type = 'ct_' + c.id; CFG_OPEN.add('ct'); drawD(); openCfg('no'); return; }
  typeMove(baseT(D.type), baseT(v)); D.type = v; drawD();
}
$('#cfg').addEventListener('close', () => { if ($('#dlg').open) drawD(); });   // al volver del editor de tipos, el formulario se pone al día
const CFG_OPEN = new Set();   // apartados de Configuración desplegados (se conservan al redibujar)
const cfgSec = (id, title, body) => `<details class="cs" ${CFG_OPEN.has(id) ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'${id}',this.open)"><summary>${title}</summary><div class="csb">${body}</div></details>`;

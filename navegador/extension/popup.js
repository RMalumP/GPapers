/* GPaper para el navegador: la ventana de la extensión (Guardar, Google Scholar y Ajustes). */
const $ = id => document.getElementById(id);
const pide = m => B.runtime.sendMessage(m).then(r => { if (!r?.ok) { const e = Error(r?.error || 'error'); e.estado = r?.estado; throw e; } return r.r; });
const AJ = {resMax: 5, resPdf: false, pj: 'main', lectura: 'por_leer', aPdf: true, aSel: true, registro: true, apAuto: true, autoLeer: false, aCap: true, aHtml: true, aLeg: true, webBtn: false, showWebs: false, web: '', proyectos: [], hechos: [], gsHl: isEn() ? 'en' : 'es', gsNum: 10, gsImp: '', fuente: 'pubmed', estilo: '', verAviso: true, proxy: '', proxyAuto: true, idioma: 'auto'};
const S = {tab: null, pag: null, csl: null, lib: null, con: false, gs: {q: '', start: 0, url: '', extra: {}}, ya: false};
const estado = (t, c = '') => { const e = $('estado'); e.className = 'estado ' + c; e.innerHTML = t; };
const NT = ' translate="no"', loc = () => isEn() ? 'en-GB' : 'es-ES';   // NT: datos tuyos o de la página, que no se traducen; loc: fechas y números
const fmtTipo = c => TIPOS[c?.type] || 'Documento';

/* ---- Arranque ---- */
(async () => {
  Object.assign(AJ, await B.storage.local.get(Object.keys(AJ)));
  if (AJ.idioma !== langPref()) langSet(AJ.idioma);   // manda lo guardado en la extensión
  await estDibuja(); avisosV18();
  GS.hl = AJ.gsHl; GS.num = +AJ.gsNum || 10; $('gsF').value = AJ.fuente; if ($('gsF').selectedIndex < 0) $('gsF').value = 'pubmed'; gsPlace(); pjDibuja(); ajustesDibuja(); pxDibuja();
  const tid = +new URLSearchParams(location.search).get('tab');   // ?tab=<id>: la ventana abierta en una pestaña (pruebas)
  S.tab = tid ? await B.tabs.get(tid) : (await B.tabs.query({active: true, currentWindow: true}))[0];
  const cesta = await pide({tipo: 'resCesta', tabId: S.tab.id}).catch(() => null);   // v1.6: esta pestaña ya tiene resultados recogidos: se sigue con ellos
  if (cesta?.items?.length || AJ.autoLeer && !esScholar()) leerPagina(); else leerBoton();
  pide({tipo: 'estado'}).then(r => { S.con = r.conectado; conDibuja(); pide({tipo: 'proyectos'}).then(L => { if (L) { AJ.proyectos = L; pjDibuja(); } estDibuja(); }).catch(() => {}); libCarga(); }).catch(() => {});
})();
B.runtime.onMessage.addListener(m => { if (m?.tipo === 'progreso') estado('<span class="spin"></span>' + esc((S.resPre || '') + m.texto)); else if (m?.tipo === 'resCambio' && m.tabId === S.tab?.id) resCarga(); });

/* ---- Proyecto, secciones y etiquetas ---- */
function pjDibuja() {
  const L = AJ.proyectos.length ? AJ.proyectos : [{id: 'main', name: 'Proyecto principal'}];
  if (!L.some(p => p.id === AJ.pj)) AJ.pj = L[0].id;
  $('pj').innerHTML = L.map(p => `<option value="${esc(p.id)}"${p.id === AJ.pj ? ' selected' : ''}${p.name === 'Proyecto principal' ? '' : NT}>${esc(p.name)}</option>`).join('');
}
$('pj').onchange = () => { AJ.pj = $('pj').value; B.storage.local.set({pj: AJ.pj}); S.lib = null; libDibuja(); libCarga(); };
/* v1.8: «Dónde» (proyecto, sección y etiquetas) es un solo bloque: en Guardar, en la lista de resultados o, en los buscadores, sobre ellos (los ☆ guardan ahí) */
$('dondePj').appendChild(document.querySelector('label.pj'));
function dondeSitio(busca = false) { const d = $('donde'); if (busca) $('gsDondeC').appendChild(d); else if (S.res) $('resDonde').appendChild(d); else $('qgNada').after(d); dondeTxt(); }
function dondeTxt() { const s = $('fSec').selectedOptions[0], p = $('pj').selectedOptions[0]; $('gsDondeT').textContent = [$('pj').options.length > 1 ? p?.textContent : '', $('fSec').value ? s.textContent.replace(/^[\s\u00a0↳]+/, '') : tr('sin sección'), ...S.tags].filter(Boolean).join(' · '); }
$('donde').addEventListener('change', () => setTimeout(dondeTxt, 0));

/* ---- v1.8: avisos de arriba: GPaper en este ordenador, lo que espera a que lo abras y una versión nueva ---- */
async function avisosV18() {
  const {locSug = ''} = await B.storage.local.get('locSug');
  if (locSug) { $('locTxt').textContent = `Has abierto GPaper en este ordenador (${locSug.replace(/^file:\/\/\//, '').slice(-60)}). ¿Guardo ahí lo que añadas?`; $('locAv').hidden = false;
    $('locSi').onclick = async () => { await pide({tipo: 'localSi', url: locSug}); AJ.web = $('aWeb').value = locSug; $('locAv').hidden = true; estado('GPaper de este ordenador, conectado.', 'ok'); setTimeout(() => { espDibuja(); libCarga(); }, 1500); };
    $('locNo').onclick = async () => { await pide({tipo: 'localNo', url: locSug}); $('locAv').hidden = true; }; }
  espDibuja();
  const v = await pide({tipo: 'versionNueva'}).catch(() => ''); if (v) { $('verTxt').textContent = `Hay una versión nueva de la extensión: ${v}.`; $('verAv').hidden = false; $('verB').onclick = () => B.tabs.create({url: GP.web + 'navegador/dist/gpapers-' + (B.runtime.getURL('').startsWith('moz') ? 'firefox.xpi' : 'chrome.zip')}); }
}
async function espDibuja() { const e = await pide({tipo: 'espera'}).catch(() => null), ver = !!e?.n && !e.abierta; $('espAv').hidden = !ver; if (ver) $('espTxt').textContent = e.n === 1 ? '1 guardado espera en la extensión a que abras GPaper.' : `${e.n} guardados esperan en la extensión a que abras GPaper.`; }
$('espB').onclick = () => pide({tipo: 'abre'}).then(() => window.close());
$('bVer').onclick = () => { const p = S.csl && enLib(S.csl.DOI, S.csl.title); if (p) pide({tipo: 'abre', pj: AJ.pj, id: p.id}).then(() => window.close()); };

/* ---- v1.8: las citas, con el motor de GPaper; corregir los datos antes de guardar; deshacer ---- */
async function estDibuja() { await motorAlDia(); AJ.estilo = estiloDe(AJ.estilo); if (AJ.estilo && !ESTILOS_DOI[AJ.estilo] && !GPMotor.hay(AJ.estilo)) AJ.estilo = ''; for (const s of ['fEst', 'aEst']) $(s).innerHTML = opcionesEstilo(AJ.estilo); if (S.csl) faltaDibuja(); }
const copiaHtml = c => navigator.clipboard.write([new ClipboardItem({'text/plain': new Blob([c.texto], {type: 'text/plain'}), 'text/html': new Blob([c.html], {type: 'text/html'})})]).catch(() => navigator.clipboard.writeText(c.texto));
const cslFinal = () => ({...S.csl, title: $('fTit').textContent.trim() || S.csl.title});
function faltaDibuja() {   // lo que echa en falta el estilo elegido, como en GPaper
  const c = S.csl, e = ESTILOS_DOI[AJ.estilo] ? '' : AJ.estilo; let L = []; try { if (c) L = GPMotor.falta(cslFinal(), e); } catch (x) {}
  $('fFalta').hidden = !L.length; $('fFalta').textContent = L.length ? `⚠ Para ${GPMotor.nombre(e)} falta: ${L.join(', ')}.` : '';
}
const E_LIB = new Set(['book', 'thesis', 'report', 'standard', 'patent', 'software']);   // en estos, el dato es la editorial o la institución
function edDibuja() {
  if (document.activeElement?.closest?.('#fEdD')) return; const c = S.csl;
  $('eTipo').innerHTML = Object.entries({...TIPOS, ...(TIPOS[c.type] ? {} : {[c.type]: c.type})}).map(([k, v]) => `<option value="${esc(k)}"${k === c.type ? ' selected' : ''}${TIPOS[k] ? '' : NT}>${esc(v)}</option>`).join('');
  $('eAut').value = (c.author || []).map(a => a.literal || [a.family, a.given].filter(Boolean).join(', ')).join('\n'); $('eAnio').value = cslAnio(c);
  $('eRevT').textContent = E_LIB.has(c.type) ? 'Editorial o institución' : c.type === 'webpage' ? 'Sitio web' : 'Revista o libro'; $('eRev').value = (E_LIB.has(c.type) ? c.publisher || c['container-title'] : c['container-title']) || '';
  $('eVol').value = c.volume || ''; $('eNum').value = c.issue || ''; $('ePag').value = c.page || ''; $('eDoi').value = c.DOI || '';
}
$('fEdD').addEventListener('change', e => {
  const c = S.csl, k = e.target.id, v = e.target.value.trim(), o = {}; if (!c) return;
  if (k === 'eTipo') { o.type = v; const de = E_LIB.has(c.type) ? 'publisher' : 'container-title', a = E_LIB.has(v) ? 'publisher' : 'container-title'; if (de !== a && c[de] && !c[a]) { o[a] = c[de]; o[de] = ''; } }
  if (k === 'eAnio') { const y = (v.match(/\d{4}/) || [''])[0]; o.issued = y ? {'date-parts': [String(cslAnio(c)) === y && c.issued?.['date-parts']?.[0] || [+y]]} : {}; }
  if (k === 'eAut') { const antes = c.author || []; o.author = v.split('\n').map(x => x.trim()).filter(Boolean).map(x => antes.find(a => (a.literal || [a.family, a.given].filter(Boolean).join(', ')) === x) || (x.includes(',') ? {family: x.split(',')[0].trim(), given: x.slice(x.indexOf(',') + 1).trim()} : {literal: x})); }   // sin coma: una entidad
  if (k === 'eRev') o[E_LIB.has(c.type) ? 'publisher' : 'container-title'] = v; if (k === 'eVol') o.volume = v; if (k === 'eNum') o.issue = v; if (k === 'ePag') o.page = v; if (k === 'eDoi') o.DOI = normDoi(v);
  const t = $('fTit').textContent; S.ed = {...S.ed, ...o}; S.csl = {...c, ...o}; e.target.blur(); fichaDibuja(); $('fTit').textContent = t; $('fRet').hidden = !S.retractado;
});
$('fTit').addEventListener('input', () => { const t = $('fTit').textContent.trim(); if (S.csl && t) { S.ed = {...S.ed, title: t}; S.csl.title = t; } });   // lo que llegue después del DOI no lo pisa
function deshPon(h, boton) {
  if (!h?.ids?.length) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'peq desh'; b.textContent = 'Deshacer'; $('estado').append(' ', b);
  b.onclick = async () => { b.disabled = true; try { const r = await pide({tipo: 'deshacer', h}); estado(!r.faltan ? 'Deshecho.' : r.n ? `Deshechos ${r.n}. ${r.faltan} ya estaban en GPaper: quítalos allí.` : 'GPaper ya lo ha recogido o lo ha unido a un paper que tenías. Quítalo allí.', r.faltan ? '' : 'ok');
    if (boton) { boton.disabled = false; boton.textContent = 'Guardar en GPaper'; } espDibuja(); libCarga(); } catch (e) { estado('⚠ ' + esc(e.message), 'mal'); } };
}
const qgAct = () => { $('qgNada').hidden = !($('fPdfF').hidden && $('fCapF').hidden && $('fHtmlF').hidden && $('fEnlF').hidden && $('fLegF').hidden); };
$('bTitEd').onclick = () => { const t = $('fTit'); if (t.contentEditable === 'false') return; t.focus(); const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r); };
/* v1.3: proxy de la biblioteca reconocido en una dirección que visitaste */
async function pxDibuja() {
  const {proxySug = ''} = await B.storage.local.get('proxySug'), ver = !!proxySug && proxySug !== AJ.proxy; $('pxAv').hidden = !ver; if (!ver) return;
  let h = proxySug; try { h = new URL(proxySug.replace('{host}', 'x')).hostname.replace(/^x\./, ''); } catch (e) {}
  $('pxTxt').textContent = `🔓 Has entrado por el proxy de tu biblioteca (${h}). ¿Lo uso para el botón «Con la biblioteca»?`;
  $('pxSi').onclick = async () => { AJ.proxy = proxySug; await B.storage.local.set({proxy: proxySug, proxySug: ''}); $('pxAv').hidden = true; if ($('aProxy')) $('aProxy').value = proxySug; if (S.pag) $('bProxy').hidden = !/^https?:/.test(S.pag.url || ''); estado('Proxy guardado: ' + esc(h), 'ok'); };
  $('pxNo').onclick = async () => { const {proxyNo = []} = await B.storage.local.get('proxyNo'); await B.storage.local.set({proxyNo: [...proxyNo, proxySug].slice(-20), proxySug: ''}); $('pxAv').hidden = true; };
}
async function libCarga() {
  try { S.lib = await pide({tipo: 'biblioteca', pj: AJ.pj}); } catch (e) { S.lib = null; }
  libDibuja();
}
function libDibuja() {
  const L = S.lib, opt = (v, l) => `<option value="${esc(v)}"${v ? NT : ''}>${esc(l)}</option>`, ord = a => [...a].sort((x, y) => x.name.localeCompare(y.name, 'es'));
  const sec = $('fSec').value;
  $('fSec').innerHTML = opt('', 'Sin sección') + (L ? arbolSecs(L.sections).map(s => opt(s.id, '\u00a0\u00a0\u00a0'.repeat(s.d) + (s.d ? '↳ ' : '') + s.name)).join('') : '');   // con subsecciones (GPaper 40.59), en árbol
  $('fTagL').innerHTML = L ? ord(L.tags).map(s => `<option value="${esc(s.name)}"></option>`).join('') : '';
  $('fSec').value = sec; if ($('fSec').selectedIndex < 0) $('fSec').value = '';
  $('fSec').parentElement.parentElement.hidden = !L || !L.sections.length; $('fTagsF').hidden = !L; tagsDibuja();
  yaDibuja(); otrosDibuja(); enlDibuja(); if (S.res) resDibuja(); dondeTxt();
}
/* v1.3: varias etiquetas al guardar, con autocompletado de las tuyas y nuevas (GPaper las crea al recogerlo) */
S.tags = [];
const tagBusca = n => (S.lib?.tags || []).find(t => t.name.toLowerCase() === n.trim().toLowerCase());
function tagsDibuja() {
  $('fTags').querySelectorAll('.tg').forEach(x => x.remove());
  S.tags.forEach((n, i) => { const t = tagBusca(n), e = document.createElement('span'); e.className = 'tg' + (t ? '' : ' nueva'); e.title = t ? 'Etiqueta de tu biblioteca' : 'Etiqueta nueva: GPaper la creará';
    e.innerHTML = `<span${NT}>${esc(t ? t.name : n)}</span>${t ? '' : '<small>&nbsp;(nueva)</small>'}<button type="button" aria-label="Quitar">×</button>`; e.querySelector('button').onclick = () => { S.tags.splice(i, 1); tagsDibuja(); }; $('fTagI').before(e); });
}
function tagAnade() { const v = $('fTagI').value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); if (v && !S.tags.some(x => x.toLowerCase() === v.toLowerCase())) S.tags.push(v); $('fTagI').value = ''; tagsDibuja(); }
$('fTagI').onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); tagAnade(); } else if (e.key === 'Backspace' && !$('fTagI').value && S.tags.length) { S.tags.pop(); tagsDibuja(); } };
$('fTagI').oninput = () => { if ((S.lib?.tags || []).some(t => t.name === $('fTagI').value)) tagAnade(); };   // elegida de la lista
$('fTagI').onblur = () => { if ($('fTagI').value.trim()) tagAnade(); };
const tagsTrabajo = () => { if ($('fTagI').value.trim()) tagAnade(); const ids = [], nuevas = []; for (const n of S.tags) { const t = tagBusca(n); if (t) ids.push(t.id); else nuevas.push(n); } return {tag: ids[0] || '', tags: ids, tagsNew: nuevas}; };
const enLib = (doi, tit) => { const L = S.lib?.papers; if (!L) return null; const d = normDoi(doi), t = normTit(tit); return L.find(p => (d && p.doi === d) || (t && t.length > 12 && normTit(p.title) === t)) || null; };
function yaDibuja() {
  const p = S.csl && enLib(S.csl.DOI, S.csl.title); S.ya = !!p; $('fYa').hidden = !p;
  if (p) $('fYaT').textContent = p.espera ? '✓ Guardado: espera a que abras GPaper en este navegador.' : p.pdf || !S.pag?.pdf ? '✓ Ya está en tu biblioteca. Si guardas, te preguntará antes de repetirlo.' : '✓ Ya está en tu biblioteca, sin PDF: al guardar se le añadirá.';
}

/* ---- Conexión con Google ---- */
function conDibuja() {
  const a = $('aviso');
  a.hidden = S.con; if (!S.con) a.innerHTML = '<span>En local: lo que guardes va a GPaper en este navegador, sin Google Drive. Conecta Drive solo si lo quieres en otros dispositivos.</span><button type="button" id="bCon" class="pri peq">Conectar</button>';
  if (!S.con) $('bCon').onclick = () => pide({tipo: 'conectar'}).then(() => window.close());
  $('cuenta').innerHTML = S.con ? '<span>✓ Conectado con tu Google Drive</span><button type="button" id="bDes">Desconectar</button>' : '<span>Sin conectar con Google Drive</span><button type="button" id="bCon2" class="pri peq">Conectar</button>';
  if (S.con) $('bDes').onclick = async () => { await pide({tipo: 'desconectar'}); S.con = false; AJ.proyectos = []; S.lib = null; pjDibuja(); libDibuja(); conDibuja(); libCarga(); };
  else $('bCon2').onclick = () => pide({tipo: 'conectar'}).then(() => window.close());
}

/* ---- Guardar: lo que hay en la pestaña (solo al pulsar «Leer esta página», salvo que en ⚙ se pida leerla sola) ---- */
const esScholar = () => /^https:\/\/scholar\.google\.[a-z.]+\//.test(S.tab?.url || '');
async function leerBoton() {
  $('cargando').hidden = true; $('leerB').hidden = false; $('ficha').hidden = $('nada').hidden = true;
  if (esScholar()) $('leerTxt').textContent = 'Estás en Google Scholar: pulsa el botón para elegir varios resultados de esta búsqueda (también de las páginas siguientes) y llevarlos a GPaper. Uno a uno: con su botón «＋ GPaper» de la página.';
  else if (esLista()) $('leerTxt').textContent = 'Parece una lista de resultados: pulsa el botón para elegir varios (también de las páginas siguientes) y llevarlos a GPaper.';
  if (AJ.aSel) {   // lo seleccionado sí se mira (es inmediato): con texto seleccionado, se busca en Scholar como en la extensión oficial
    const t = await seleccionDe(S.tab.id); if (t && !S.escrito) { $('iGs').value = t; tab('Scholar'); }
  }
}
/* v1.10.2: lo escrito o pegado por ti manda: la selección de la página, que llega un momento después, no lo pisa. Y pegar sin tener el cursor en
   un campo (al abrir la ventana no hay ninguno) lleva el texto al buscador: antes no hacía nada */
S.escrito = false;
document.addEventListener('input', e => { if (['iGs', 'iBus'].includes(e.target.id)) S.escrito = true; });
document.addEventListener('paste', e => {
  if (e.target.closest?.('input:not([type=checkbox], [type=radio], [type=file]), textarea, [contenteditable]:not([contenteditable=false])') || !$('pAjustes').hidden) return;
  const t = (e.clipboardData?.getData('text/plain') || '').replace(/\s+/g, ' ').trim().slice(0, 2000); if (!t) return;
  e.preventDefault(); S.escrito = true;
  const i = !$('pGuardar').hidden && !$('nada').hidden && !$('fBus').hidden ? $('iBus') : $('iGs');
  if (i === $('iGs') && $('pScholar').hidden) { i.value = ''; tab(S.modo === 'otros' ? 'Otros' : 'Scholar'); }
  i.value = t; i.focus();
});
$('bLeer').onclick = () => leerPagina();
async function leerPagina() {
  $('leerB').hidden = true; $('cargando').hidden = false;
  const [r, rs, sel] = await Promise.all([pide({tipo: 'leer', tabId: S.tab.id}).catch(() => null), pide({tipo: 'resultados', tabId: S.tab.id}).catch(() => null), seleccionDe(S.tab.id)]);
  S.pag = r || {url: S.tab.url, titulo: S.tab.title, otros: []}; S.pag.sel = sel; $('cargando').hidden = true;
  if (resMostrar(rs, S.pag)) return;
  if (S.pag.lenta) { $('leerB').hidden = false; $('leerTxt').textContent = 'Esta página tarda demasiado en leerse. Espera a que termine de cargar y pulsa otra vez, o guarda el paper desde un resultado de búsqueda.'; return; }
  if (S.pag.sel && AJ.aSel && !S.escrito) $('iGs').value = S.pag.sel;
  const r2 = S.pag;
  if (r2.academico || r2.doi || r2.pmid) { S.csl = r2.csl || {type: 'article-journal', title: r2.titulo}; fichaDibuja(); completar(); }
  else if (r2.esPdf) { S.csl = null; fichaPdf(); }
  else if (r2.csl && !r2.fichero && !r2.otros?.length && !esScholar()) { S.csl = r2.csl; fichaDibuja(); }   // una web cualquiera: como referencia de página web, con su dirección y la fecha de consulta
  else nadaDibuja();
  otrosDibuja();
  if (S.pag.sel && AJ.aSel && !S.csl && !S.escrito) tab('Scholar');   // como la extensión de Scholar: con texto seleccionado, se busca
}
async function completar() {   // con DOI o PMID, los datos buenos vienen de doi.org / PubMed; los de la página rellenan lo que falte
  const {doi, pmid} = S.pag; if (!doi && !pmid) return;
  $('fDoi').innerHTML = (doi ? `DOI <a href="https://doi.org/${esc(doi)}" target="_blank">${esc(doi)}</a>` : 'PMID ' + esc(pmid)) + ' <span class="spin" style="margin-left:6px"></span>';
  try { const c = await pide({tipo: 'csl', doi, pmid}); S.csl = {...cslUne(S.csl, c), ...S.ed}; } catch (e) { /* se queda con los de la página */ }
  fichaDibuja();
  const d = S.csl?.DOI || doi; if (!d) return;
  const oa = await pide({tipo: 'oa', doi: d}).catch(() => ({}));   // el PDF gratuito (si la página no da uno) y si está retractado
  if (oa.pdf && !S.pag.pdf) { S.pag.pdf = oa.pdf; S.pag.pdfOa = true; pdfDibuja(); }
  S.retractado = !!oa.retractado; $('fRet').hidden = !S.retractado;
}
function fichaDibuja() {
  if (S.edDe !== S.pag) { S.ed = {}; S.edDe = S.pag; }   // otra página: lo corregido era de la anterior
  resFuera(); const c = S.csl; $('ficha').hidden = false; $('nada').hidden = true; $('qgNada').textContent = 'Solo los datos de la referencia.';
  $('fTipo').textContent = fmtTipo(c); $('fTit').textContent = (c.title || '').replace(/<[^>]+>/g, '');
  const au = cslAutores(c), y = cslAnio(c); $('fAut').innerHTML = `<span${NT}>${esc([au, y && `(${y})`].filter(Boolean).join(' '))}</span>`;
  const rev = t => { $('fRev').innerHTML = `<span${NT}>${esc(t)}</span>`; }; rev([c['container-title'], c.volume && `vol. ${c.volume}`, c.issue && `${isEn() ? 'no.' : 'n.º'} ${c.issue}`, c.page && `pp. ${c.page}`].filter(Boolean).join(', '));
  const ac = c.accessed?.['date-parts']?.[0]; if (ac && !c.DOI) rev([c['container-title'], `${isEn() ? 'Accessed on' : 'Consultada el'} ${ac[2]}/${ac[1]}/${ac[0]}`].filter(Boolean).join(' · '));
  $('fDoi').innerHTML = c.DOI ? `DOI <a href="https://doi.org/${esc(c.DOI)}" target="_blank">${esc(c.DOI)}</a> · <button class="ico" style="font-size:12px;color:var(--ac);padding:0" id="bGsT" type="button">Buscar en Scholar</button>` : `<button class="ico" style="font-size:12px;color:var(--ac);padding:0" id="bGsT" type="button">Buscar en Scholar</button>`;
  $('bGsT').onclick = () => { $('iGs').value = $('fTit').textContent; S.mem.scholar.q = $('iGs').value; tab('Scholar'); if (S.gs.q !== $('iGs').value.trim()) gsBuscar(); };
  pdfDibuja(); yaDibuja(); $('bApunta').hidden = !AJ.registro;
  S.esWeb = !!(c.accessed && !c.DOI && !S.pag?.esPdf && /^https?:/.test(S.pag?.url || '')); $('fCapF').hidden = $('fHtmlF').hidden = !S.esWeb; $('fCap').checked = AJ.aCap; $('fHtml').checked = AJ.aHtml; $('fLeg').checked = AJ.aLeg; enlDibuja();
  if (c.accessed && !c.DOI) $('fDoi').innerHTML = `<a href="${esc(c.URL || S.pag.url)}" target="_blank" class="url">${esc((c.URL || S.pag.url).replace(/^https?:\/\/(www\.)?/, '').slice(0, 70))}</a>`;
  edDibuja(); faltaDibuja(); $('bProxy').hidden = !AJ.proxy || !/^https?:/.test(S.pag?.url || '');
  if (S.pag?.sel && !$('fNota').value) { $('fNota').value = `«${S.pag.sel}»`; $('fNotaD').open = true; }   // lo subrayado en la página, como nota
}
$('fEst').onchange = () => { AJ.estilo = $('fEst').value; B.storage.local.set({estilo: AJ.estilo}); $('aEst').value = AJ.estilo; faltaDibuja(); };
$('bCopiar').onclick = async () => {
  const b = $('bCopiar'); b.disabled = true; b.textContent = '…';
  try { const t = await pide({tipo: 'cita', csl: cslFinal(), estilo: $('fEst').value}); await copiaHtml(t); b.textContent = '✓ Copiada'; b.title = t.texto; estado(`<span${NT}>${t.html}</span>`); }
  catch (e) { b.textContent = '⚠ No se pudo'; estado('⚠ ' + esc(e.message), 'mal'); }
  setTimeout(() => { b.disabled = false; b.textContent = '📋 Copiar cita'; }, 2000);
};
$('bApunta').onclick = async () => { const b = $('bApunta'); b.disabled = true; await pide({tipo: 'registra', lineas: [['Consultada', $('fTit').textContent.trim() || S.pag.titulo, S.pag.url]]}).catch(() => {}); b.textContent = '✓ Apuntada'; estado('Apuntada en tu registro de consultas.', 'ok'); };
const apunta = L => AJ.registro && pide({tipo: 'registra', lineas: L}).catch(() => {});
$('bProxy').onclick = () => { B.tabs.update(S.tab.id, {url: conProxy(AJ.proxy, S.pag.url)}); window.close(); };
function pdfDibuja() {
  const u = S.pag?.pdf; $('fPdfF').hidden = !u; qgAct(); if (!u) return;
  $('fPdf').checked = AJ.aPdf; let n = ''; try { const x = new URL(u); n = (S.pag.pdfOa ? 'gratuito · ' : '') + x.hostname.replace(/^www\./, '') + (S.pag.esPdf ? ' · esta pestaña' : ''); } catch (e) {}
  $('fPdfN').textContent = n; $('fPdfN').title = u;
}
function fichaPdf() {   // un PDF sin datos: va a la bandeja «PDF por citar» de GPaper, que busca el DOI dentro
  $('ficha').hidden = false; $('nada').hidden = true;
  $('fTipo').textContent = 'PDF'; let n = ''; try { n = decodeURIComponent(new URL(S.pag.url).pathname.split('/').pop()); } catch (e) {}
  $('fTit').textContent = S.pag.titulo && !/^https?:/.test(S.pag.titulo) ? S.pag.titulo : n || tr('Documento PDF'); $('fTit').contentEditable = 'false';
  $('fAut').textContent = 'No he encontrado el DOI en la página.'; $('fRev').textContent = 'Se guardará en la bandeja «PDF por citar» de GPaper, que busca el DOI dentro del PDF.';
  $('fDoi').textContent = ''; $('fPdfF').hidden = true; $('fSec').parentElement.parentElement.hidden = true;
  $('fCapF').hidden = $('fHtmlF').hidden = $('fModo').hidden = $('fEnlF').hidden = $('fLegF').hidden = true; $('qgNada').textContent = '📄 El PDF de esta pestaña.'; $('qgNada').hidden = false;
}
function nadaDibuja() {
  resFuera(); $('ficha').hidden = true; $('nada').hidden = false;
  $('nadaTxt').textContent = S.pag.sinAcceso ? 'Esta página no se puede leer (páginas internas del navegador o la tienda de extensiones).' : S.pag.otros?.length ? 'Esta página no es un paper, pero tiene DOI: mira abajo.' : 'No encuentro los datos de un paper en esta página.';
  $('bWeb').hidden = !!S.pag.sinAcceso || !S.pag.csl || !!S.pag.fichero;
  if (S.pag.fichero) {   // un .bib o un .ris abierto en la pestaña
    const L = trocear(S.pag.texto, S.pag.fichero); $('nadaTxt').textContent = `Es un archivo ${S.pag.fichero === 'bib' ? 'BibTeX' : 'RIS'} con ${L.length} ${L.length === 1 ? 'referencia' : 'referencias'}.`;
    $('fBus').hidden = true; $('bFich').hidden = !L.length; $('bFich').textContent = `Importar ${L.length === 1 ? 'la referencia' : 'las ' + L.length + ' referencias'} a GPaper`;
    $('bFich').onclick = () => mandar(L.slice(0, 500).map(x => ({ref: {[S.pag.fichero]: x}, url: S.pag.url, titulo: ''})), $('bFich'));
  }
}
$('bWeb').onclick = () => { S.csl = S.pag.csl; fichaDibuja(); };
/* Buscar a mano: DOI, arXiv, PubMed o título (CrossRef) */
$('fBus').onsubmit = async e => {
  e.preventDefault(); const q = $('iBus').value.trim(); if (!q) return; const R = $('busRes'); R.innerHTML = '<div class="cargando"><span class="spin"></span>Buscando…</div>';
  const doi = (q.match(/10\.\d{4,9}\/\S+/) || [])[0], ax = (q.match(/^(?:arxiv:\s*)?(\d{4}\.\d{4,5})(v\d+)?$/i) || [])[1], pm = (q.match(/^(?:pmid:?\s*)?(\d{5,9})$/i) || [])[1];
  try {
    if (doi || ax || pm) { const d = doi ? normDoi(doi).replace(/[.,;]+$/, '') : ax ? '10.48550/arxiv.' + ax : ''; S.pag = {...S.pag, doi: d, pmid: pm || '', pdf: ax ? `https://arxiv.org/pdf/${ax}` : ''}; S.csl = await pide({tipo: 'csl', doi: d, pmid: pm}); R.innerHTML = ''; return fichaDibuja(); }
    const r = await fetch('https://api.crossref.org/works?' + new URLSearchParams({'query.bibliographic': q, rows: '5', select: 'DOI,title,author,issued,container-title'}));
    const L = (await r.json()).message?.items || []; if (!L.length) { R.innerHTML = '<p>Sin resultados en CrossRef. Prueba en la pestaña Google Scholar.</p>'; return; }
    R.innerHTML = L.map((x, i) => `<div class="r"><div${NT}><b>${esc(x.title?.[0] || '')}</b><br><small>${esc((x.author || []).slice(0, 3).map(a => a.family || a.name).join(', '))} ${x.issued?.['date-parts']?.[0]?.[0] ? '(' + x.issued['date-parts'][0][0] + ')' : ''} · ${esc(x['container-title']?.[0] || '')}</small></div><button type="button" data-i="${i}">Elegir</button></div>`).join('');
    R.querySelectorAll('button').forEach(b => b.onclick = async () => { const x = L[+b.dataset.i]; S.pag = {...S.pag, doi: normDoi(x.DOI), pdf: ''}; R.innerHTML = '<div class="cargando"><span class="spin"></span></div>'; S.csl = await pide({tipo: 'csl', doi: normDoi(x.DOI)}); R.innerHTML = ''; fichaDibuja(); });
  } catch (err) { R.innerHTML = `<p class="estado mal">${esc(err.message)}</p>`; }
};

async function mandar(items, boton) {
  boton.disabled = true; estado('<span class="spin"></span>Guardando…');
  const trabajo = {pj: AJ.pj, sec: $('fSec').value, ...tagsTrabajo(), lectura: AJ.lectura, oa: AJ.aPdf, items};
  try {
    const r = await pide({tipo: 'guardar', trabajo});
    if (r.esperando) { estado('Se ha abierto una ventana para entrar con Google. En cuanto entres, se guarda solo.'); return; }
    estado('✓ ' + esc(r.texto), r.avisos?.length ? '' : 'ok'); deshPon(r.deshacer, boton); espDibuja(); if (!S.con) libCarga(); AJ.hechos = (await B.storage.local.get('hechos')).hechos || []; ajustesDibuja();
    boton.textContent = '✓ Guardado'; return r;
  } catch (e) { estado('⚠ ' + esc(e.message), 'mal'); boton.disabled = false; }
}
/* ---- v1.3: la captura, como archivo aparte (no cuenta como PDF); se puede enlazar a un paper que ya está en GPaper ---- */
function enlDibuja() {
  const L = S.lib?.papers?.filter(p => p.title) || [], puede = !!S.esWeb && L.length > 0, cap = puede && $('mCaptura').checked;
  $('fModo').hidden = !puede; if (!puede) $('mNueva').checked = true;
  $('fCapF').hidden = $('fHtmlF').hidden = !S.esWeb; $('fLegF').hidden = !S.esWeb || cap;
  $('fEnlF').hidden = !cap; if (!cap) { S.enlace = null; }
  $('fNotaD').hidden = cap; $('fSec').closest('.dos').classList.toggle('apagado', cap);
  qgAct();
  $('fEnlL').innerHTML = L.slice(0, 3000).map(p => `<option value="${esc(p.title.slice(0, 200))}"></option>`).join('');
  enlElige();
}
function enlElige() {
  const t = normTit($('fEnl').value), p = t ? (S.lib?.papers || []).find(x => x.title && normTit(x.title.slice(0, 200)) === t) : null;
  S.enlace = p ? {id: p.id, title: p.title} : null;
  $('fEnlN').textContent = p ? '✓ La captura irá a este paper; la página no se guarda como referencia.' : $('fEnl').value.trim() ? 'Elige un título de la lista.' : '';
  const cap = !$('fEnlF').hidden; if (cap) $('fYa').hidden = true; else $('fYa').hidden = !S.ya;
  $('bGuardar').textContent = cap ? '📸 Enlazar la captura al paper' : 'Guardar en GPaper'; $('bGuardar').disabled = cap && (!p || !$('fCap').checked && !$('fHtml').checked);
  $('fSec').disabled = cap; $('fTagsF').classList.toggle('apagado', cap);
}
$('fEnl').oninput = enlElige;
$('fCap').onchange = $('fHtml').onchange = enlDibuja; $('mNueva').onchange = $('mCaptura').onchange = () => { enlDibuja(); if ($('mCaptura').checked) $('fEnl').focus(); };
$('bGuardar').onclick = () => {
  if (S.res) return resLlevar();
  if (!$('fEnlF').hidden && S.enlace) return mandar([{tabId: S.tab.id, url: S.pag.url, titulo: $('fTit').textContent.trim() || S.pag.titulo, captura: $('fCap').checked, html: $('fHtml').checked, enlace: S.enlace, nota: $('fNota').value.trim()}], $('bGuardar'));
  const it = {tabId: S.tab.id, url: S.pag.url, titulo: $('fTit').textContent.trim(), nota: $('fNota').value.trim(), pdf: !$('fPdfF').hidden && $('fPdf').checked ? S.pag.pdf : (S.csl ? '' : S.pag.pdf || S.pag.url)};
  if (S.csl) it.ref = {csl: cslFinal()};
  if (S.esWeb && $('fCap').checked) it.captura = true;
  if (S.esWeb && $('fHtml').checked) it.html = true;
  if (S.esWeb && !$('fLegF').hidden && $('fLeg').checked) it.legible = true;
  if (S.retractado && !confirm('⚠ Este paper está retractado (según OpenAlex). ¿Guardarlo igualmente?')) return;
  if (S.ya && !(it.pdf && !enLib(S.csl.DOI, S.csl.title).pdf) && !confirm('Este paper ya está en tu biblioteca. ¿Guardarlo otra vez?')) return;
  mandar([it], $('bGuardar'));
};

/* ---- Otros DOI de la página (listas de resultados, referencias) ---- */
function otrosDibuja() {
  const L = S.pag?.otros || []; $('otros').hidden = !L.length || !!S.res; if (!L.length || S.res) return;
  $('otrosT').textContent = `${S.csl ? 'Otros ' : ''}${L.length} DOI en esta página`;
  if (!S.csl && !S.pag.esPdf) $('otros').open = true;
  $('otrosL').innerHTML = L.map((x, i) => { const ya = enLib(x.doi, ''); return `<li><input type="checkbox" data-i="${i}" aria-label="${esc(x.doi)}"${ya ? ' disabled' : ''}><div>${x.t ? `<span${NT}>${esc(x.t).slice(0, 160)}</span>` : '<i>sin texto</i>'}<small>${esc(x.doi)}${ya ? ' · <span class="ya">✓ ya está</span>' : ''}</small></div></li>`; }).join('');
  const marcar = () => { const n = $('otrosL').querySelectorAll('input:checked').length; $('bOtros').disabled = !n; $('bOtros').textContent = n ? `Guardar ${n}` : 'Guardar los marcados'; };
  $('otrosL').querySelectorAll('input').forEach(c => c.onchange = marcar);
  $('oTodos').onchange = () => { $('otrosL').querySelectorAll('input:not(:disabled)').forEach(c => c.checked = $('oTodos').checked); marcar(); };
  otrosTitulos(L);
  $('bOtros').onclick = () => mandar([...$('otrosL').querySelectorAll('input:checked')].map(c => ({doi: L[+c.dataset.i].doi, url: 'https://doi.org/' + L[+c.dataset.i].doi})), $('bOtros'));
}

/* ---- v1.6: listas de resultados (Google Scholar, PubMed, Web of Science, Scopus, Dialnet, catálogos de bibliotecas…): todos marcados, se quitan los que no,
   y «Recoger» pasa por las páginas siguientes. Lo recogido se guarda en la cesta de la pestaña (fondo.js): sigue aunque se cierre esta ventana ---- */
const LISTAS = /scholar\.google\.[a-z.]+\/scholar|pubmed\.ncbi\.nlm\.nih\.gov\/\?|webofscience\.com\/.*\/summary\/|scopus\.com\/(results|search)|dialnet\.unirioja\.es\/(buscar|metabuscador)|primo|discovery|ebsco|summon|worldcat\.org\/search|\/(search|buscar|busqueda|results)\b/i;
const esLista = () => LISTAS.test(S.tab?.url || '');
S.res = null;
function resMostrar(rs, pag) {   // ¿la página es una lista? (las que son un paper con referencias, no: para eso está «Otros DOI»)
  const p = rs?.pag, c = rs?.cesta; if (!c || !c.items.length) return false;
  if (p && /^(dois|coins)$/.test(p.fuente) && (pag?.academico || pag?.doi || pag?.pmid) && c.pags < 2) return false;
  if (!p && !c.va) return false;   // la pestaña ya no está en la lista (has abierto un resultado): se guarda ese paper; la cesta sigue al volver
  S.res = c; $('leerB').hidden = $('ficha').hidden = $('nada').hidden = $('otros').hidden = true; $('res').hidden = false; $('fYa').hidden = true;
  $('resDonde').appendChild($('donde')); $('resMax').value = String(AJ.resMax); if ($('resMax').selectedIndex < 0) $('resMax').value = '5'; $('resPdf').checked = !!AJ.resPdf;
  resDibuja(); return true;
}
function resFuera() { if (!S.res) return; S.res = null; $('res').hidden = true; dondeSitio(); $('bGuardar').disabled = false; $('bGuardar').textContent = 'Guardar en GPaper'; }
async function resCarga() {
  if (!S.res) return; const c = await pide({tipo: 'resCesta', tabId: S.tab.id}).catch(() => null); if (!c || !S.res) return;
  const viejos = new Map(S.res.items.filter(x => x.cr).map(x => [x.k, x])); c.items = c.items.map(x => viejos.get(x.k) || x);   // los títulos ya traídos de CrossRef
  S.res = c; resDibuja();
}
const resYa = x => !!enLib(x.doi, x.t);
const resTexto = x => [x.t, (x.au || []).join(' '), x.y, x.v, x.doi].join(' ').toLowerCase();
function resDibuja() { resPinta(); resTitulos(); }
function resPinta() {
  const c = S.res, fuera = new Set(c.fuera), hechos = new Set(c.hechos), L = $('resL'), top = L.scrollTop;
  $('resT').textContent = `${c.items.length} ${c.items.length === 1 ? 'resultado' : 'resultados'} de ${c.nombre}` + (c.pags > 1 ? ` (${c.pags} páginas)` : '');
  $('resAv').hidden = !c.aviso; $('resAv').textContent = c.aviso;
  L.innerHTML = c.items.map((x, i) => { const ya = resYa(x), he = hechos.has(x.k), off = ya || he;
    const sub = [(x.au || []).slice(0, 3).join(', ') + ((x.au || []).length > 3 ? yOtros() : ''), x.y, x.v].filter(Boolean).join(' · ');
    return `<li class="${off ? 'ya' : ''}" data-i="${i}"><label><input type="checkbox" data-k="${esc(x.k)}"${off ? ' disabled' : fuera.has(x.k) ? '' : ' checked'}><span><span class="tt"${NT}>${esc(x.t.slice(0, 220))}</span><small><span${NT}>${esc(sub)}</span>${x.doi ? ' · ' + esc(x.doi) : ''}${he ? ' · <span class="ya">✓ llevado a GPaper</span>' : ya ? ' · <span class="ya">✓ ya está</span>' : ''}</small></span></label></li>`; }).join('');
  L.scrollTop = top; resFiltra(); resProg();
}
async function resTitulos() {   // en una lista cualquiera (solo DOI enlazados), el título, los autores y el año, de CrossRef (de 20 en 20)
  const c = S.res; if (!c || c.fuente !== 'dois' || resTitulos.va) return; resTitulos.va = true;
  try { let T;
    while (S.res === c && (T = c.items.filter(x => x.doi && !x.cr).slice(0, 20)).length) {
      T.forEach(x => x.cr = true); let it;
      try { const r = await fetch('https://api.crossref.org/works?' + new URLSearchParams({filter: T.map(x => 'doi:' + x.doi).join(','), rows: '20', select: 'DOI,title,author,issued,container-title'})); it = (await r.json()).message?.items || []; } catch (e) { break; }
      for (const y of it) { const x = T.find(o => o.doi === normDoi(y.DOI)); if (!x || !y.title?.[0]) continue;
        Object.assign(x, {t: y.title[0], au: (y.author || []).map(a => a.family ? a.family + (a.given ? ', ' + a.given : '') : a.name || '').filter(Boolean).slice(0, 30), y: String(y.issued?.['date-parts']?.[0]?.[0] || x.y || ''), v: y['container-title']?.[0] || x.v || ''}); }
      if (S.res === c) resPinta();
    }
  } finally { resTitulos.va = false; }
}
function resFiltra() {
  const q = $('resFil').value.trim().toLowerCase(), W = q.split(/\s+/).filter(Boolean); let n = 0;
  for (const li of $('resL').children) { const x = S.res.items[+li.dataset.i], ok = !W.length || W.every(w => resTexto(x).includes(w)); li.hidden = !ok; n += ok; }
  $('resL').querySelector('.vacia')?.remove(); if (!n) $('resL').insertAdjacentHTML('beforeend', '<li class="vacia">Ninguno coincide con el filtro.</li>');
  resCuenta();
}
const resMarcados = () => [...$('resL').querySelectorAll('input:checked')].map(c => S.res.items.find(x => x.k === c.dataset.k)).filter(Boolean);
function resCuenta() {
  const n = resMarcados().length, va = !!S.resVa; $('bGuardar').disabled = !n || va;
  if (!va) $('bGuardar').textContent = n ? `Llevar ${n} a GPaper` : 'Marca los que quieras llevar a GPaper';
}
function resGuardaFuera() {   // los desmarcados se recuerdan (al volver a abrir la ventana siguen desmarcados)
  const no = [...$('resL').querySelectorAll('input:not(:checked):not(:disabled)')].map(c => c.dataset.k);
  S.res.fuera = no; pide({tipo: 'resQuita', tabId: S.tab.id, fuera: no}).catch(() => {});
}
$('resL').onchange = () => { resGuardaFuera(); resCuenta(); };
$('resFil').oninput = resFiltra;
const resVisibles = () => [...$('resL').querySelectorAll('li:not([hidden]) input:not(:disabled)')];
$('bResTodos').onclick = () => { resVisibles().forEach(c => c.checked = true); resGuardaFuera(); resCuenta(); };
$('bResNing').onclick = () => { resVisibles().forEach(c => c.checked = false); resGuardaFuera(); resCuenta(); };
$('bResInv').onclick = () => { resVisibles().forEach(c => c.checked = !c.checked); resGuardaFuera(); resCuenta(); };
$('resMax').onchange = () => { AJ.resMax = +$('resMax').value; B.storage.local.set({resMax: AJ.resMax}); };
$('resPdf').onchange = () => { AJ.resPdf = $('resPdf').checked; B.storage.local.set({resPdf: AJ.resPdf}); };
const RES_FIN = {fin: '✓ No hay más páginas.', max: 'Puedes seguir con «Recoger».', parado: 'Parado.', error: '⚠ Una página no se pudo leer. Prueba otra vez en un momento.',
  robot: '⚠ Google Scholar pide comprobar que no eres un robot: abre la pestaña, resuélvelo y vuelve a pulsar «Recoger». (Pocas páginas cada vez lo evita.)'};
function resProg() {
  const c = S.res, P = $('resProg'); $('bResPar').hidden = !c.va; $('bResRec').hidden = !!c.va; $('resMax').disabled = !!c.va;
  $('bResRec').disabled = !c.hayMas; $('bResRec').title = c.hayMas ? 'Pasar por las páginas siguientes de esta búsqueda y añadir sus resultados (marcados)' : 'No hay más páginas';
  if (c.va) { P.className = 'resProg'; P.innerHTML = `<span class="spin"></span>Recogiendo… página ${c.pags}${c.total ? ' · ' + esc(c.total) : ''}`; return; }
  P.className = 'resProg' + (c.motivo === 'robot' || c.motivo === 'error' ? ' mal' : c.motivo === 'fin' ? ' ok' : '');
  P.textContent = c.motivo ? `${c.pags} ${c.pags === 1 ? 'página' : 'páginas'} recogidas. ${RES_FIN[c.motivo] || ''}` : c.hayMas ? 'Esta página. «Recoger» añade los de las siguientes.' + (c.total ? ' (' + c.total + ')' : '') : '';
}
$('bResRec').onclick = async () => {
  S.res.va = true; S.res.motivo = ''; resProg();
  try { await pide({tipo: 'resRecoger', tabId: S.tab.id, max: +$('resMax').value}); } catch (e) { S.res.va = false; resProg(); $('resProg').textContent = '⚠ ' + e.message; }
};
$('bResPar').onclick = () => pide({tipo: 'resParar', tabId: S.tab.id}).catch(() => {});
$('bResVac').onclick = async () => {
  if (S.res.items.length > 20 && !confirm(`¿Olvidar los ${S.res.items.length} resultados recogidos? Lo ya llevado a GPaper se queda allí.`)) return;
  await pide({tipo: 'resVaciar', tabId: S.tab.id}).catch(() => {}); S.res = null; $('resFil').value = '';
  const rs = await pide({tipo: 'resultados', tabId: S.tab.id}).catch(() => null); if (!resMostrar(rs, S.pag)) { resFuera(); S.res = null; leerBoton(); }
};
/* un resultado → lo que guarda fondo.js: con DOI o PMID, sus datos buenos; sin ellos, se busca el DOI por el título y, si no, valen los de la lista */
function nombreCsl(n) {
  n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n) return null;
  if (n.includes(',')) { const [f, g] = n.split(/\s*,\s*/); return {family: f, given: g || ''}; }
  const P = n.split(' '), ini = w => /^[\p{Lu}]{1,3}$|^([\p{Lu}]\.\s?)+$/u.test(w);
  if (P.length < 2) return {family: n, given: ''};
  if (ini(P.at(-1))) return {family: P.slice(0, -1).join(' '), given: P.at(-1)};   // «Smith JA» (PubMed)
  if (ini(P[0])) return {family: P.slice(1).join(' '), given: P[0]};   // «JA Smith» (Google Scholar)
  return {family: P.slice(1).join(' '), given: P[0]};   // «Juan Pérez García»
}
const RES_TIPO = {book: 'book', thesis: 'thesis', chapter: 'chapter'};
function cslRes(x) {
  const c = {type: RES_TIPO[x.tipo] || 'article-journal', title: x.t, author: (x.au || []).map(nombreCsl).filter(Boolean)};
  if (x.y) c.issued = {'date-parts': [[+x.y]]}; if (x.v) c[c.type === 'book' ? 'publisher' : 'container-title'] = x.v; if (x.url) c.URL = x.url; if (x.doi) c.DOI = x.doi;
  return c;
}
const resItem = (x, pdf) => x.doi ? {doi: x.doi, url: x.url || 'https://doi.org/' + x.doi, titulo: x.t, pdf: pdf && x.pdf || ''}
  : x.pmid ? {pmid: x.pmid, url: x.url || '', titulo: x.t} : {url: x.url || '', titulo: x.t, pdf: pdf && x.pdf || '', buscar: {titulo: x.t, autor: nombreCsl(x.au?.[0])?.family || '', anio: x.y || '', csl: cslRes(x)}};
/* llevar a GPaper de 15 en 15 (cada parte, un mensaje al fondo; si se cierra la ventana, lo ya llevado queda marcado y se sigue después) */
async function porPartes(items, boton, {tam = 15, alGuardar} = {}) {
  const total = items.length, avisos = [], des = {pj: AJ.pj, ids: [], subidos: []}; let n = 0, err = '';
  S.resVa = true; boton.disabled = true;
  for (let i = 0; i < total; i += tam) {
    const parte = items.slice(i, i + tam); S.resPre = total > tam ? `${Math.min(i + tam, total)} de ${total} · ` : '';
    estado('<span class="spin"></span>' + esc(S.resPre) + 'Guardando…');
    try {
      const r = await pide({tipo: 'guardar', trabajo: {pj: AJ.pj, sec: $('fSec').value, ...tagsTrabajo(), lectura: AJ.lectura, oa: !!$('resPdf').checked && !$('res').hidden, items: parte.map(p => p.it)}});
      if (r.esperando) { estado('Se ha abierto una ventana para entrar con Google. Cuando entres, vuelve a pulsar el botón.'); err = 'x'; break; }
      n += r.n; avisos.push(...(r.avisos || [])); if (r.deshacer) { des.ids.push(...r.deshacer.ids); des.subidos.push(...r.deshacer.subidos); } await alGuardar?.(parte);
    } catch (e) { err = e.message; break; }
  }
  S.resVa = false; S.resPre = ''; boton.disabled = false;
  AJ.hechos = (await B.storage.local.get('hechos')).hechos || []; ajustesDibuja();
  if (err && err !== 'x') estado(`${n ? `✓ Guardados ${n}. ` : ''}⚠ ${esc(err)}`, 'mal');
  else if (!err) estado(`✓ ${n === 1 ? 'Guardado 1 paper' : `Guardados ${n} papers`}. ${S.con ? 'GPaper los añade al sincronizar.' : 'GPaper los recoge al abrirlo en este navegador.'}` + (avisos.length ? ` ⚠ ${avisos.length} con avisos: ` + esc(avisos.slice(0, 3).join(' ')) + (avisos.length > 3 ? '…' : '') : ''), avisos.length ? '' : 'ok');
  deshPon(des.ids.length ? des : null, null); espDibuja(); return n;
}
async function resLlevar() {
  const L = resMarcados(); if (!L.length) return;
  if (L.length > 300 && !confirm(`¿Llevar ${L.length} papers a GPaper? Tardará un rato (se buscan sus datos uno a uno).`)) return;
  const pdf = $('resPdf').checked;
  await porPartes(L.map(x => ({k: x.k, it: resItem(x, pdf)})), $('bGuardar'), {alGuardar: async parte => { const K = parte.map(p => p.k); S.res.hechos = [...S.res.hechos, ...K]; await pide({tipo: 'resHechos', tabId: S.tab.id, claves: K}).catch(() => {}); resDibuja(); }});
  resCuenta();
}
/* importar un .bib o un .ris (lo que exportan Web of Science, Scopus, los catálogos…): una referencia por paper, con su resumen y palabras clave */
async function fichImporta(inp) {
  const f = inp.files?.[0]; inp.value = ''; if (!f) return;
  if (f.size > 30 * 1048576) return estado('⚠ El archivo es demasiado grande (más de 30 MB).', 'mal');
  const t = await f.text(), ti = tipoFichero(f.name, t); if (!ti) return estado('⚠ No es un archivo BibTeX (.bib) ni RIS (.ris).', 'mal');
  const L = trocear(t, ti); if (!L.length) return estado('⚠ El archivo no tiene referencias.', 'mal');
  if (!confirm(`¿Importar a GPaper las ${L.length} referencias de «${f.name}»?`)) return;
  await porPartes(L.slice(0, 5000).map(x => ({it: {ref: {[ti]: x}, url: '', titulo: ''}})), $('bGuardar'), {tam: 40});
  if (S.res) resCuenta();
}
$('resFich').onchange = e => fichImporta(e.target); $('nadaFich').onchange = e => fichImporta(e.target);

async function otrosTitulos(L) {   // el título, el autor y el año de cada DOI (CrossRef, de 20 en 20), para elegir por el título
  for (let i = 0; i < L.length; i += 20) {
    const T = L.slice(i, i + 20); let it = [];
    try { const r = await fetch('https://api.crossref.org/works?' + new URLSearchParams({filter: T.map(x => 'doi:' + x.doi).join(','), rows: '20', select: 'DOI,title,author,issued'})); it = (await r.json()).message?.items || []; } catch (e) { return; }
    for (const x of it) { const k = L.findIndex(o => o.doi === normDoi(x.DOI)), li = $('otrosL').children[k]; if (!li || !x.title?.[0]) continue;
      L[k].titulo = x.title[0]; const a = x.author?.[0]?.family || '', y = x.issued?.['date-parts']?.[0]?.[0] || '';
      li.querySelector('div').innerHTML = `<span class="tt"${NT}>${esc(x.title[0])}</span><small><span${NT}>${esc([a + (x.author?.length > 1 ? yOtros() : ''), y].filter(Boolean).join(', '))}</span> · ${esc(L[k].doi)}${enLib(L[k].doi, x.title[0]) ? ' · <span class="ya">✓ ya está</span>' : ''}</small>`; }
  }
}

/* ---- Pestañas: Guardar, Google Scholar y Otros buscadores (las dos últimas comparten la lista; cada una recuerda su búsqueda) ---- */
S.modo = 'scholar'; S.mem = {scholar: {}, otros: {}};
/* v1.3: lo que abres desde los resultados (Scholar y los otros buscadores) se apunta solo en el registro de consultas (⚙, activado de entrada) */
const apAbre = e => {
  const a = e.target.closest?.('a[href^="http"]'); if (!a || (e.type === 'auxclick' && e.button !== 1) || !AJ.apAuto) return;
  const li = a.closest('li'), t = (li?.querySelector('.gsT')?.textContent || a.textContent || '').replace(/\s+/g, ' ').trim(), f = S.modo === 'scholar' ? 'Google Scholar' : ($('gsF').selectedOptions[0]?.textContent || 'un buscador').replace(/ *\(.*$|\s*↗/g, '');
  apunta([[`Consultada (desde ${f}, en la extensión)`, t || a.href, a.href]]);
};
$('gsL').addEventListener('click', apAbre); $('gsL').addEventListener('auxclick', apAbre);
const fuenteActual = () => S.modo === 'scholar' ? 'scholar' : $('gsF').value;
function tab(n) {
  const busca = n === 'Scholar' || n === 'Otros', modo = n === 'Otros' ? 'otros' : 'scholar';
  for (const k of ['Guardar', 'Scholar', 'Otros']) $('t' + k).setAttribute('aria-selected', String(k === n));
  $('pGuardar').hidden = n !== 'Guardar'; $('pScholar').hidden = !busca; $('pAjustes').hidden = true; dondeSitio(busca);
  if (busca && modo !== S.modo) {   // cambia de buscador: guarda lo de este y recupera lo del otro
    S.mem[S.modo] = {q: $('iGs').value, start: S.gs.start, url: S.gs.url, titulo: S.gs.titulo, hecho: !!S.gs.q || !!S.gs.url};
    S.modo = modo; const m = S.mem[modo]; $('iGs').value = m.q ?? $('iGs').value; S.gs = {q: '', start: 0, url: '', extra: {}, titulo: m.titulo || ''};
    $('gsL').innerHTML = ''; $('gsMsg').textContent = ''; $('gsFL').hidden = modo === 'scholar'; gsPlace();
    if (m.hecho || $('iGs').value.trim()) gsBuscar(m.start || 0, m.url || '');
  }
  $('gsFL').hidden = S.modo === 'scholar';
  $('gsBarra').hidden = !busca || !S.gs.q && !S.gs.url;
  if (busca) { gsPlace(); $('iGs').focus(); if ($('iGs').value && !S.gs.q && !S.gs.url) gsBuscar(); }
}
$('tGuardar').onclick = () => tab('Guardar'); $('tScholar').onclick = () => tab('Scholar'); $('tOtros').onclick = () => tab('Otros');
function ajustesAbre() { $('pGuardar').hidden = $('pScholar').hidden = true; $('gsBarra').hidden = true; $('pAjustes').hidden = false; }
$('bAjustes').onclick = () => $('pAjustes').hidden ? ajustesAbre() : tab('Guardar');
$('bVolver').onclick = () => tab('Guardar');

/* ---- Google Scholar (como la extensión oficial: buscador, resultados con ☆ Guardar, Citar, Citado por, Relacionados y Versiones,
   el [PDF] y los enlaces de tu biblioteca, y abajo ‹ › ⛶ ★ ⚙) ---- */
const anioAct = new Date().getFullYear();
$('gsDesde').innerHTML += [anioAct, anioAct - 1, anioAct - 4, anioAct - 9].map(y => `<option value="${y}">Desde ${y}</option>`).join('');
$('fGs').onsubmit = e => { e.preventDefault(); gsBuscar(); };
function gsPlace() { const v = fuenteActual(), w = v.startsWith('web:'); $('iGs').placeholder = v === 'scholar' ? 'Buscar en Google Scholar' : 'Buscar en ' + $('gsF').selectedOptions[0].textContent.replace(/\s*\(.*|\s*↗/g, '') + (w ? ' (se abre su web)' : ''); gsFiltros(v); }
S.fil = {desde: '', rev: false};   // lo elegido: vuelve al pasar a un buscador que lo tenga
function gsFiltros(v) {
  const F = FILTROS[v] || [], d = F.includes('desde'), r = F.includes('rev'), n = $('gsNoFil');
  $('gsDesde').disabled = !d; $('gsRev').disabled = !r; $('gsDesde').value = d ? S.fil.desde : ''; $('gsRev').checked = r && S.fil.rev;
  n.hidden = d && r; if (!n.hidden) n.textContent = `${gsNombre(v)} no filtra aquí ${d ? 'por revisiones' : r ? 'por año' : 'por año ni por revisiones'}.`;
}
const gsNombre = f => (WEBS[f.replace(/^web:/, '')]?.[0] || f).replace(/\s*\(.*\)$/, '');
$('gsF').onchange = () => { gsPlace(); if (!$('gsF').value.startsWith('web:')) { AJ.fuente = $('gsF').value; B.storage.local.set({fuente: AJ.fuente}); } if ($('iGs').value.trim()) gsBuscar(); else $('iGs').focus(); };
$('bAbrir').onclick = () => B.tabs.create({url: AJ.web || GP.web});
$('gsDesde').onchange = $('gsRev').onchange = e => { if (e.target.id === 'gsDesde') S.fil.desde = $('gsDesde').value; else S.fil.rev = $('gsRev').checked; if ($('iGs').value.trim()) gsBuscar(); };
async function gsBuscar(start = 0, url = S.gs.url && start ? S.gs.url : '') {
  const q = $('iGs').value.trim(); if (!q && !url) return;
  const extra = {...($('gsDesde').value ? {as_ylo: $('gsDesde').value} : {}), ...($('gsRev').checked ? {as_rr: '1'} : {})};
  S.gs = {q, start, url, extra, hayMas: false, titulo: url ? S.gs.titulo : '', cursores: start ? S.gs.cursores : {}}; $('gsL').innerHTML = ''; $('gsBarra').hidden = false; gsBarra();
  const f = fuenteActual(), yo = S.gsN = (S.gsN || 0) + 1;   // si llega tarde una búsqueda anterior, no pisa a la nueva
  $('gsMsg').innerHTML = `<span class="spin"></span>Buscando en ${esc(f.startsWith('web:') || f === 'scholar' ? 'Google Scholar' : WEBS[f]?.[0] || f)}…`;
  if (f.startsWith('web:') && !url) { B.tabs.create({url: WEBS[f.slice(4)][1](q)}); apunta([[`Búsqueda en ${WEBS[f.slice(4)][0].replace(/\s*\(.*\)$/, '')} (en su web)`, `«${q}»`, WEBS[f.slice(4)][1](q)]]); $('gsMsg').textContent = `Abierto ${WEBS[f.slice(4)][0]} en una pestaña nueva.`; $('gsBarra').hidden = true; return; }
  S.gs.fuente = url ? 'scholar' : f;
  try {
    let R;
    if (S.gs.fuente === 'scholar') R = url ? await GS.abrir(url + (start ? (url.includes('?') ? '&' : '?') + 'start=' + start : '')) : await GS.buscar(q, start, extra);
    else { const o = {desde: $('gsDesde').value, rev: $('gsRev').checked, cursor: S.gs.cursores?.[start]}; R = await FUENTES[f](q, start, GS.num, o);
      S.gs.cursores = {...(S.gs.cursores || {}), [start + GS.num]: R.cursor}; R.items.forEach(it => it.docs = docsDe(it)); R.n = R.total; R.total = R.total ? `${R.total.toLocaleString(loc())} ${R.total === 1 ? 'resultado' : 'resultados'} en ${WEBS[f][0]}` : ''; R.url = WEBS[f][1](q); }
    if (yo !== S.gsN) return;
    if (!start && !url) { const fil = [extra.as_ylo && tr('desde ' + extra.as_ylo), extra.as_rr && tr('solo revisiones')].filter(Boolean).join(', ');
      apunta([[`Búsqueda en ${S.gs.fuente === 'scholar' ? 'Google Scholar' : WEBS[f][0].replace(/\s*\(.*\)$/, '')} (${!R.items.length ? 'sin resultados' : R.n ? (+R.n).toLocaleString(loc()) + (+R.n === 1 ? ' resultado' : ' resultados') : String(R.total || '').replace(/\s*\(.*\)$/, '') || R.items.length + (R.items.length === 1 ? ' resultado' : ' resultados')})`, `«${q}»${fil ? ' (' + fil + ')' : ''}`, R.url || GS.url(q, 0, extra)]]); }
    S.gs.hayMas = R.hayMas; S.gs.verUrl = R.url;
    const pag = start ? `Página ${Math.floor(start / GS.num) + 1}` : esc(R.total || '');
    $('gsMsg').innerHTML = (S.gs.titulo ? `<span${NT}>${esc(S.gs.titulo)}</span><br>` : '') + (R.items.length ? pag + (R.quiza ? ` · Quizá quisiste decir: <a href="#" id="gsQ"${NT}>${esc(R.quiza)}</a>` : '') : 'Sin resultados.' + (R.quiza ? ` ¿Quisiste decir <a href="#" id="gsQ"${NT}>${esc(R.quiza)}</a>?` : ''));
    if (R.quiza) $('gsQ').onclick = e => { e.preventDefault(); $('iGs').value = R.quiza; S.gs.titulo = ''; gsBuscar(); };
    $('gsL').innerHTML = R.items.map(gsItem).join('');
    R.items.forEach((it, i) => gsActiva($('gsL').children[i], it));
    $('pScholar').scrollTop = 0;
  } catch (e) {
    if (yo !== S.gsN) return;
    if (e.robot) { $('gsMsg').innerHTML = 'Google Scholar pide comprobar que no eres un robot. <br><button type="button" id="gsRob" class="pri peq">Abrir Google Scholar</button> y, cuando te deje buscar, vuelve aquí.'; $('gsRob').onclick = () => B.tabs.create({url: e.url || GS.url(q)}); }
    else $('gsMsg').textContent = '⚠ No se pudo buscar en ' + gsNombre(S.gs.fuente) + ' (' + e.message + ').';
  }
  gsBarra();
}
function gsBarra() { $('gsAnt').disabled = !S.gs.start; $('gsSig').disabled = !S.gs.hayMas; $('gsAbrir').disabled = !S.gs.verUrl && !S.gs.q; }
$('gsAnt').onclick = () => gsBuscar(Math.max(0, S.gs.start - GS.num));
$('gsSig').onclick = () => gsBuscar(S.gs.start + GS.num);
$('gsAbrir').onclick = () => B.tabs.create({url: S.gs.verUrl || GS.url(S.gs.q || $('iGs').value)});
$('gsBib').onclick = () => B.tabs.create({url: AJ.web || GP.web});
$('gsAj').onclick = () => { ajustesAbre(); $('aGs').scrollIntoView(); };
function gsItem(it) {
  const ya = enLib(it.doi || '', it.titulo);
  return `<li><a class="gsT"${NT} href="${esc(it.url || GS.url(it.titulo))}" target="_blank">${it.tipo ? `<span class="gsTipo">[${esc(it.tipo)}]</span>` : ''}${esc(it.titulo)}</a>
    <div class="gsA"${NT}>${esc(it.autores)}${it.fuente ? ' - ' + esc(it.fuente) : ''}${it.anio ? ', ' + esc(it.anio) : ''}</div>
    ${it.resumen ? `<div class="gsR"${NT}>${esc(it.resumen)}</div>` : ''}
    <div class="gsAcc">${ya ? '<span class="est si" title="Ya está en tu biblioteca de GPaper">★</span>' : `<button type="button" class="est" data-a="g" title="${it.pdf ? 'Guardar en GPaper con el PDF' : 'Guardar en GPaper'}" aria-label="Guardar en GPaper">☆</button>`}
      ${it.cid ? '<button type="button" data-a="c">❝ Citar</button>' : ''}
      ${it.citadoPor ? (it.citadoUrl ? `<button type="button" data-a="p">Citado por ${it.citadoPor}</button>` : `<span class="small">Citado por ${it.citadoPor}</span>`) : ''}
      ${it.relUrl ? '<button type="button" data-a="r">Artículos relacionados</button>' : ''}
      ${it.versiones > 1 ? `<button type="button" data-a="v">Las ${it.versiones} versiones</button>` : ''}
      ${AJ.gsImp && it.cid ? `<button type="button" data-a="i">Importar a ${esc(AJ.gsImp)}</button>` : ''}</div>
    ${it.docs?.length ? `<div class="gsDocs">${it.docs.map(d => `<a href="${esc(d.url)}" target="_blank" title="${esc(d.url)}"${d.txt ? NT : ''}>${esc(d.txt || 'Enlace')}</a>`).join('')}</div>` : ''}</li>`;
}
function gsActiva(li, it) {
  li.querySelectorAll('a[target]').forEach(a => a.onclick = e => { e.preventDefault(); B.tabs.create({url: a.href}); });
  const ver = (u, t) => { $('iGs').value = ''; S.gs.titulo = t; gsBuscar(0, u); };
  li.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'p') { if (!it.cid) return B.tabs.create({url: it.citadoUrl}); return ver(it.citadoUrl, tr('Citan a') + ' «' + it.titulo + '»'); }
    if (a === 'r') return ver(it.relUrl, tr('Parecidos a') + ' «' + it.titulo + '»');
    if (a === 'v') return ver(it.versionesUrl, tr('Versiones de') + ' «' + it.titulo + '»');
    if (a === 'i') { b.disabled = true; try { const c = await GS.citar(it.cid), l = c.enlaces.find(x => x.nombre.toLowerCase() === AJ.gsImp.toLowerCase()); if (l) B.tabs.create({url: l.url, active: false}); else b.textContent = 'Scholar no lo da'; } catch (e) { b.textContent = e.robot ? 'Scholar pide comprobar que no eres un robot' : '⚠ ' + e.message; } b.disabled = false; return; }
    if (a === 'c') {
      const v = li.querySelector('.gsCit'); if (v) return v.remove();
      b.disabled = true;
      try { const c = await GS.citar(it.cid); li.insertAdjacentHTML('beforeend', `<div class="gsCit">${c.estilos.map((x, i) => `<div><b${NT}>${esc(x.nombre)}</b><span${NT}>${x.html.replace(/<(?!\/?i>)[^>]*>/g, '')}</span><button type="button" data-k="${i}">Copiar</button></div>`).join('')}
          <div><b>Bajar</b><span>${c.enlaces.map(l => `<a href="${esc(l.url)}" target="_blank">${esc(l.nombre)}</a>`).join(' · ')}</span></div></div>`);
        li.querySelectorAll('.gsCit [data-k]').forEach(k => k.onclick = () => { const x = c.estilos[+k.dataset.k]; navigator.clipboard.write([new ClipboardItem({'text/plain': new Blob([x.texto], {type: 'text/plain'}), 'text/html': new Blob([x.html], {type: 'text/html'})})]).catch(() => navigator.clipboard.writeText(x.texto)); k.textContent = '✓'; });
        li.querySelectorAll('.gsCit a').forEach(x => x.onclick = e => { e.preventDefault(); B.tabs.create({url: x.href}); });
      } catch (e) { li.insertAdjacentHTML('beforeend', `<div class="gsCit">${e.robot ? 'Google Scholar pide comprobar que no eres un robot: ábrelo en una pestaña.' : '⚠ ' + esc(e.message)}</div>`); }
      b.disabled = false; return;
    }
    if (a === 'g') {
      b.disabled = true; b.insertAdjacentHTML('afterend', '<span class="est-txt"> <span class="spin"></span></span>'); const t = b.nextElementSibling;
      try {
        const item = it.cid ? await GS.aGuardar(it, AJ.aPdf) : fuenteAGuardar(it, AJ.aPdf);
        const r = await pide({tipo: 'guardar', trabajo: {pj: AJ.pj, sec: $('fSec').value, ...tagsTrabajo(), lectura: AJ.lectura, oa: AJ.aPdf, items: [item]}});
        t.remove(); b.outerHTML = r.esperando ? '<span>Entra con Google en la ventana que se ha abierto</span>' : `<span class="est si" title="${esc(r.texto)}">★</span><span class="${r.avisos?.length ? 'mal' : 'ok'}">${r.avisos?.length ? 'Guardado (sin PDF)' : 'Guardado'}</span>`;
      } catch (e) { t.remove(); b.disabled = false; b.insertAdjacentHTML('afterend', `<span class="mal">${e.robot ? 'Scholar pide comprobar que no eres un robot' : esc(e.message)}</span>`); }
    }
  });
}

/* ---- Ajustes ---- */
function ajustesDibuja() {
  $('aIdi').value = AJ.idioma; $('aVer').checked = AJ.verAviso; $('aProxy').value = AJ.proxy; $('aPxAuto').checked = AJ.proxyAuto;
  $('aHl').value = AJ.gsHl; $('aNum').value = String(AJ.gsNum); $('aImp').value = AJ.gsImp;
  $('aAuto').checked = AJ.autoLeer; $('aCap').checked = AJ.aCap; $('aHtml').checked = AJ.aHtml; $('aLeg').checked = AJ.aLeg; $('aReg').checked = AJ.registro; $('aApAuto').checked = AJ.apAuto; $('aWebBtn').checked = AJ.webBtn; $('aWebs').checked = AJ.showWebs; $('aLect').value = AJ.lectura; $('aPdf').checked = AJ.aPdf; $('aSel').checked = AJ.aSel; $('aWeb').value = AJ.web;
  $('aHechos').innerHTML = (AJ.hechos || []).slice(0, 8).map(h => `<li><span${NT}>${esc(h.t.slice(0, 90))}</span> <small>· ${new Date(h.at).toLocaleString(loc(), {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}</small></li>`).join('') || '<li>Nada todavía.</li>';
  try { $('aRedir').textContent = B.identity?.getRedirectURL?.() || '—'; } catch (e) { $('aRedir').textContent = '—'; }
  B.commands?.getAll?.().then(L => { const c = L.find(x => x.name === '_execute_action' || x.name === '_execute_browser_action'); if (c?.shortcut) $('aAtajo').textContent = c.shortcut; }).catch(() => {});
}
$('aIdi').onchange = async () => { AJ.idioma = $('aIdi').value; await B.storage.local.set({idioma: AJ.idioma}); langSet(AJ.idioma); };
$('aEst').onchange = () => { AJ.estilo = $('aEst').value; B.storage.local.set({estilo: AJ.estilo}); $('fEst').value = AJ.estilo; faltaDibuja(); };
$('aVer').onchange = () => { AJ.verAviso = $('aVer').checked; B.storage.local.set({verAviso: AJ.verAviso}); if (!AJ.verAviso) $('verAv').hidden = true; };
$('aPxAuto').onchange = () => { AJ.proxyAuto = $('aPxAuto').checked; B.storage.local.set({proxyAuto: AJ.proxyAuto}); };
$('aProxy').onchange = () => { const v = $('aProxy').value.trim(); if (v && !/^https?:\/\//.test(v)) { $('aProxy').setCustomValidity(tr('Tiene que empezar por https://')); $('aProxy').reportValidity(); return; } $('aProxy').setCustomValidity(''); AJ.proxy = v; B.storage.local.set({proxy: v}); };
$('aHl').onchange = () => { AJ.gsHl = GS.hl = $('aHl').value; B.storage.local.set({gsHl: AJ.gsHl}); };
$('aNum').onchange = () => { AJ.gsNum = GS.num = +$('aNum').value; B.storage.local.set({gsNum: AJ.gsNum}); };
$('aImp').onchange = () => { AJ.gsImp = $('aImp').value; B.storage.local.set({gsImp: AJ.gsImp}); };
$('aLib').onclick = () => B.tabs.create({url: GS.base + '/scholar_settings?hl=' + GS.hl + '#2'});
$('aLect').onchange = () => { AJ.lectura = $('aLect').value; B.storage.local.set({lectura: AJ.lectura}); };
$('aPdf').onchange = () => { AJ.aPdf = $('aPdf').checked; B.storage.local.set({aPdf: AJ.aPdf}); };
$('aWebBtn').onchange = $('aWebs').onchange = async () => {
  AJ.webBtn = $('aWebBtn').checked; AJ.showWebs = $('aWebs').checked; B.storage.local.set({webBtn: AJ.webBtn, showWebs: AJ.showWebs});
  $('aGpEst').textContent = '…'; try { const r = await pide({tipo: 'ajGp', webBtn: AJ.webBtn, showWebs: AJ.showWebs}); $('aGpEst').textContent = r.local ? '✓ Aplicado en GPaper.' : '✓ Guardado: GPaper lo aplica al sincronizar.'; } catch (e) { $('aGpEst').textContent = '⚠ ' + e.message; }
};
$('aCap').onchange = () => { AJ.aCap = $('aCap').checked; B.storage.local.set({aCap: AJ.aCap}); };
$('aHtml').onchange = () => { AJ.aHtml = $('aHtml').checked; B.storage.local.set({aHtml: AJ.aHtml}); };
$('aLeg').onchange = () => { AJ.aLeg = $('aLeg').checked; B.storage.local.set({aLeg: AJ.aLeg}); };
$('aAuto').onchange = () => { AJ.autoLeer = $('aAuto').checked; B.storage.local.set({autoLeer: AJ.autoLeer}); };
$('aReg').onchange = () => { AJ.registro = $('aReg').checked; B.storage.local.set({registro: AJ.registro}); };
$('aApAuto').onchange = () => { AJ.apAuto = $('aApAuto').checked; B.storage.local.set({apAuto: AJ.apAuto}); };
$('aRegB').onclick = async () => { const b = $('aRegB'); b.disabled = true;
  try { const {texto} = await pide({tipo: 'registro'}); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], {type: 'text/plain;charset=utf-8'})); a.download = isEn() ? 'GPaper - reading log.txt' : 'GPaper - registro de consultas.txt'; document.body.appendChild(a); a.click(); a.remove(); }
  catch (e) { estado('⚠ No se pudo leer el registro: ' + esc(e.message), 'mal'); } b.disabled = false; };
$('aSel').onchange = () => { AJ.aSel = $('aSel').checked; B.storage.local.set({aSel: AJ.aSel}); };
$('aWeb').onchange = async () => {   // v1.8: también la de este ordenador (un archivo o localhost)
  let v = $('aWeb').value.trim(); if (v && !/\/$|\.html?$/i.test(v)) v += '/'; const i = $('aWeb'), ok = !v || /^https:\/\//.test(v) || esLocal(v);
  i.setCustomValidity(ok ? '' : tr('Tiene que empezar por https://, http://localhost o file:///')); if (!ok) return i.reportValidity();
  AJ.web = i.value = v; if (esLocal(v)) await pide({tipo: 'localSi', url: v}); else await B.storage.local.set({web: v}); };
$('aAbrir').onclick = e => { e.preventDefault(); B.tabs.create({url: AJ.web || GP.web}); };

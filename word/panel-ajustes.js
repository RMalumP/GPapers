'use strict';
/* GPaper para Word: ajustes del panel y arranque. Es el último archivo del panel (el mapa está en la cabecera de panel.js). */
/* ---- Ajustes ---- */
function drawCfg() {
  const P = GPW.idx?.projects?.length ? GPW.idx.projects : [{id: 'main', name: tr('Proyecto principal')}];
  $('#cPj').innerHTML = P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.pj ? 'selected' : ''}${NT}>${esc(p.name)}</option>`).join('');
  drawSty();
  $('#cAuto').checked = !!DS.get('gp_auto'); $('#cAutoB').checked = autoBib(); $('#cFn').checked = fnMode(); $('#cGoal').value = +DS.get('gp_goal') || ''; $('#ver').textContent = tr('GPaper para Word') + ' ' + GPW.v;
  $('#cTheme').value = themeGet(); $('#cUi').value = langPref();
  $('#cBo').innerHTML = `<b>Bibliografía</b> (regla general; cada lista puede cambiarla en Documento)<label>Orden ${ordSel('*', 'o', true)}</label><label>Números ${ordSel('*', 'n', true)}</label><label>Varias obras del mismo autor ${ordSel('*', 'd', true)}</label>`;   // v40.38
  $('#cLang').value = ['es', 'en'].includes(DS.get('gp_lang')) ? DS.get('gp_lang') : ''; $('#cFnK').value = DS.get('gp_fnk') === 'end' ? 'end' : ''; $('#cIbid').checked = ibidOn(); $('#cSort').checked = keepSorted(); $('#cMan').checked = manualUpd();
  $('#cTrig').value = trig(); $('#cSMode').value = sMode(); $('#cSColor').checked = sColor(); $('#cAutoK').checked = autoKey();
  const S = scGet(); $('#scSug').value = S.gpSug1; $('#scBus').value = S.gpBuscar; $('#scPdf').value = S.gpPdf;
  $('#acct').innerHTML = GPW.tok ? '<p class="small"><span class="dot"></span>Conectado con Google Drive.</p>' : '<p class="small"><span class="dot off"></span>Sin conectar con Google. <button class="lnk" id="bConn2">Entrar con Google</button></p>';
  if ($('#bConn2')) $('#bConn2').onclick = () => connect(true);
}
function drawSty() { const O = styOpts(docStyle()); $('#cSty').innerHTML = O; $('#tSty').innerHTML = O; drawDet(); }   // v0.53: los mismos grupos que en GPaper; las variantes (APA con nombre completo, Chicago notas…), en Detalles
/* v0.53: 🎛 Detalles del estilo, como en GPaper, pero solo para este documento (gp_det); lo que no se toque sale como en GPaper */
function drawDet() {
  const st = docStyle(), o = docOpts(), V = styVar(st), D = docDet(), n = Object.keys(D).length;
  $('#cDet').innerHTML = `<summary>🎛 Detalles de ${esc(styName(st))}${n ? ` <small>(${n} solo aquí)</small>` : ''}</summary>`
    + (V ? `<label>Variante <select data-var>${Object.entries(V[1]).map(([k, t]) => `<option value="${k}"${k === st ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '')
    + styOptsOf(st, o).map(x => typeof x.t === 'string' ? `<label class="chk" title="${esc(x.h || '')}"><input type="checkbox" data-det="${x.k}"${so(o, x.k) ? ' checked' : ''}> ${esc(x.l)}</label>` : `<label title="${esc(x.h || '')}">${esc(x.l)} <select data-det="${x.k}">${Object.entries(x.t).map(([v, t]) => `<option value="${v}"${v === so(o, x.k) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')
    + `<p class="small">Valen solo para este documento.${n ? ' <button class="lnk" data-det0>Volver a los de GPaper</button>' : ''}</p>`;
}
function detPut(k, v) { const D = docDet(); if (k) { D[k] = v; if (so(docOptsGp(), k) === v) delete D[k]; } DS.put('gp_det', k ? D : {}); drawDet(); drawCite(); return updateAll(true).then(() => toast('Citas y bibliografía rehechas.')).catch(er => toast('No se pudo: ' + er.message, 4000)); }
const docOptsGp = () => ({...defSettings().export, ...db.settings.export});
async function setStyle(v) {   // el estilo del documento, desde la barra de arriba, Ajustes o la cinta
  DS.put('gp_style', v); drawSty(); $('#cFn').checked = fnMode(); drawCite(); stInfo();
  await updateAll().catch(() => {}); toast('Estilo: ' + (styName(v) || v) + '. Citas y bibliografía rehechas.');
}
function drawFilters() {
  $('#fSec').innerHTML = '<option value="">Todas las secciones</option>' + secOpts();   // en árbol: una sección incluye sus subsecciones
  $('#fTag').innerHTML = '<option value="">Todas las etiquetas</option>' + db.tags.map(t => `<option value="${esc(t.id)}"${NT}>${esc(t.name)}</option>`).join('');
}
function drawAll() { docIdsLoad().then(() => drawCite()); drawFilters(); drawCfg(); stInfo(); drawCite(); drawHl(); drawDoc(); drawExp(); }
function tabGo(tab) {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === tab)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + tab));
  if (tab === 'doc') drawDoc(); if (tab === 'hl') drawHl(); if (tab === 'exp') drawExp(); if (tab === 'cite') docIdsLoad().then(drawCite);
}
/* claro u oscuro: automático según el tema de Office (o del sistema), o el que elijas en Ajustes */
const themeGet = () => { try { return localStorage.getItem('gpw-theme') || ''; } catch (e) { return ''; } };
function themeApply() {
  const t = themeGet(); let dark = t === 'dark';
  if (!t) { const bg = (() => { try { return Office.context.officeTheme?.bodyBackgroundColor; } catch (e) { return ''; } })();
    if (bg && /^#?[0-9a-f]{6}$/i.test(bg)) { const n = parseInt(bg.replace('#', ''), 16), l = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; dark = l < .5; }
    else dark = !!window.matchMedia?.('(prefers-color-scheme: dark)').matches; }
  document.body.classList.toggle('dark', dark);
}
async function pjGo(id) {   // v0.58: cambiar de proyecto: se suelta el anterior antes de leer el nuevo (primero su copia guardada), para no citar del que no es
  const pj = GPW.pj, w = GPW.lib && db, at = GPW.at, nom = x => GPW.idx?.projects?.find(p => p.id === x)?.name || tr('Proyecto principal');
  DS.put('gp_pj', id); GPW.pj = id; GPW.lib = null; GPW.group = []; GPW.ed = null; GPW.edAdd = GPW.edDirty = false; GPW.only = ''; GPW.relOf = ''; GPW.hlPick = null; sugHide(); drawGroup(); drawEd();
  document.body.classList.add('nolib'); stSet('<span class="dot busy"></span>Leyendo tu biblioteca…');
  await libFromCache(); await connect(true);
  if (GPW.lib || GPW.pj !== id || !w) return;   // ni Drive ni copia guardada: se vuelve al de antes
  DS.put('gp_pj', pj); GPW.pj = pj; libSet(w, at); stInfo('Sin conexión con Drive: uso lo último guardado.');
  toast(`No se ha podido leer «${nom(id)}» y no hay copia guardada: sigues en «${nom(pj)}».`, 6000);
}
function helpShow(on) { $('#help').hidden = !on; }

/* ---- Arranque ---- */
function wire() {
  $$('.tabs button').forEach(b => b.onclick = () => tabGo(b.dataset.tab));
  $('#q').oninput = drawCite;
  $('#sug').onclick = e => { const g = e.target.closest('[data-sg]'); if (g) sugPick(+g.dataset.sg).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#bFind').onclick = () => openFinder();
  $('#bFlt').onclick = () => { $('#flt').hidden = !$('#flt').hidden; $('#bFlt').setAttribute('aria-expanded', String(!$('#flt').hidden)); drawCite(); };
  $('#q').onkeydown = e => { const f = $('#list .it'); if (!f) return; if (e.key === 'Enter') { e.preventDefault(); pick(f.dataset.id, e.shiftKey); } else if (e.key === 'ArrowDown') { e.preventDefault(); f.focus(); } };   // Enter = el primero
  $('#fDoc').onchange = e => { GPW.only = e.target.checked ? 'doc' : ''; docIdsLoad().then(drawCite); };
  $('#onlyBar').onclick = e => { if (e.target.id === 'bAllP') { GPW.only = ''; drawCite(); } };
  $('#bSel').onclick = () => fromSelection().catch(er => toast('No se pudo leer la selección: ' + er.message, 4000));
  $('#bKeys').onclick = () => convertKeys().then(n => n && updateAll(true)).catch(er => toast('No se pudo: ' + er.message, 4000)); $('#fSec').onchange = drawCite; $('#fTag').onchange = drawCite;
  $('#list').onclick = e => { const hl = e.target.closest('[data-hl]'); if (hl) { GPW.hlPid = hl.dataset.hl; $('#hlQ').value = ''; return tabGo('hl'); } const nc = e.target.closest('[data-nc]'); if (nc) return toggleNoCite(nc.dataset.nc); const a = e.target.closest('[data-add]'); if (a) return pick(a.dataset.add, true); const it = e.target.closest('.it'); if (it) pick(it.dataset.id, e.shiftKey); };
  const prevOn = e => { const it = e.target.closest?.('.it'); if (it && it.dataset.id !== GPW.prevId) { GPW.prevId = it.dataset.id; drawPrev(); } };
  $('#list').onmouseover = prevOn; $('#list').addEventListener('focusin', prevOn);
  $('#locT').innerHTML = locOpts(''); $('#locT').onchange = drawPrev; $('#pre').oninput = drawPrev; $('#suf').oninput = drawPrev; $('#secW').oninput = drawPrev; $('#secY').oninput = drawPrev;
  $('#bAff').onclick = () => { const a = $('#aff'); a.hidden = !a.hidden; $('#aff2').hidden = a.hidden; $('#bAff').setAttribute('aria-expanded', String(!a.hidden)); if (!a.hidden) $('#pre').focus(); };
  $('#edit').onclick = e => { const b = e.target.closest('[data-ed]'); if (b) edDo(b.dataset.ed, +b.dataset.i).catch(er => toast('No se pudo: ' + er.message, 4000)); };
  $('#edit').oninput = edField; $('#edit').onchange = e => { if (e.target.name === 'edm' || e.target.dataset.edf === 'lt') edField(e); };
  $('#modb').onclick = e => { const b = e.target.closest('[data-mod]'); if (b) modDo(b.dataset.mod).catch(er => toast('No se pudo: ' + er.message, 4000)); };
  $('#loc').oninput = drawPrev; $$('input[name=mode]').forEach(r => r.onchange = drawPrev);
  $('#list').onkeydown = e => { const it = e.target.closest('.it'); if (!it) return; if (e.key === 'Enter') { e.preventDefault(); pick(it.dataset.id, e.shiftKey); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = e.key === 'ArrowDown' ? it.nextElementSibling : it.previousElementSibling; if (n?.classList.contains('it')) n.focus(); else if (e.key === 'ArrowUp') $('#q').focus(); } };
  $('#grp').onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { GPW.group.splice(+r.dataset.rm, 1); drawGroup(); } else if (e.target.id === 'bGrp') insertGroup(); };
  $('#bUpd').onclick = () => connect(false).then(() => convertKeys(true)).then(() => updateAll()).catch(e => toast(e.message, 4000));
  $('#tSty').onchange = e => setStyle(e.target.value);
  $('#bHelp').onclick = () => helpShow(true); $('#bHelp2').onclick = () => helpShow(true); $('#bHelpX').onclick = () => helpShow(false);
  $('#help').onclick = e => { if (e.target.id === 'help') helpShow(false); };
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#ped').hidden) $('#ped').hidden = true; else if (!$('#help').hidden) helpShow(false); });
  $('#toastU').onclick = () => { const u = UNDOW; $('#toastBox').hidden = true; UNDOW = null; if (u) Promise.resolve(u()).catch(er => toast('No se pudo deshacer: ' + er.message + '. Prueba con Ctrl+Z en Word.', 5000)); };
  $('#hlP').onchange = e => { GPW.hlPid = e.target.value; GPW.hlCol = ''; drawHl(); };
  $('#hlQ').oninput = () => drawHl();
  $('#hlT').onclick = e => { const id = e.target.id; if (id === 'hlSel') GPW.hlPick = new Map(); else if (id === 'hlNo') GPW.hlPick = null; else if (id === 'hlIns') return insertHls().catch(er => toast('No se pudo insertar: ' + er.message, 4000)); else return; drawHl(); };
  $('#hlT').onchange = e => { if (e.target.id === 'hlNew') { GPW.hlNew = e.target.checked; drawHl(); } };
  $('#relB').onclick = e => { const b = e.target.closest('[data-id]'); if (b) return insertCite([b.dataset.id], [''], modeNow()).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); if (e.target.dataset.x) { GPW.relOf = ''; relDraw(); } };
  $('#ped').onclick = e => { const b = e.target.closest('[data-ped]'); if (b || e.target.id === 'ped') pedDo(b ? b.dataset.ped : 'x').catch(er => toast('No se pudo guardar: ' + er.message, 5000)); };
  $('#docInfo').addEventListener('click', e => { const b = e.target.closest('[data-ed]'); if (b) pedOpen(b.dataset.ed); });
  $('#cDet').onchange = e => { const t = e.target; if (t.dataset.var != null) return setStyle(t.value); if (t.dataset.det) detPut(t.dataset.det, t.type === 'checkbox' ? t.checked : t.value); };
  $('#cDet').onclick = e => { if (e.target.dataset.det0 != null) detPut(''); };
  $('#hlC').onclick = e => { const b = e.target.closest('[data-col]'); if (b) { GPW.hlCol = b.dataset.col; drawHl(); } };
  $('#hlList').onchange = e => { const id = e.target.dataset.sec; if (id) (GPW.hlNoSec ||= new Set())[e.target.checked ? 'delete' : 'add'](id); };
  $('#hlList').onclick = e => { if (e.target.closest('.hlsec')) return; const nt = e.target.closest('[data-nt]'); if (nt) return insertNoteW(nt.dataset.nt, nt.dataset.p).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); const a = e.target.closest('[data-a]'); if (a && GPW.hlPick) { const k = a.dataset.a; if (!GPW.hlPick.delete(k)) GPW.hlPick.set(k, a.dataset.p); return drawHl(); } if (a) insertHl(a.dataset.a, a.dataset.p).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#hlList').onkeydown = e => { if (e.key === 'Enter' && !e.target.closest('.hlsec') && e.target.closest('[data-a],[data-nt]')) { e.preventDefault(); e.target.click(); } };
  $('#blInfo').onclick = e => { if (e.target.id === 'blOff') blSet('').catch(() => {}); };
  $('#docInfo').onchange = e => { const t = e.target, E = er => toast('No se pudo: ' + er.message, 4000);   // título y obras de cada bibliografía
    if (t.id === 'bbTo') return blSet(t.value).catch(E); if (t.id === 'bbAuto') return bibAutoSet(t.checked).catch(E);
    if (t.dataset.bo) { const [k, x] = t.dataset.bo.split('|'); return bibOrd(k, x, t.value).catch(E); }
    if (t.dataset.bh != null) return bibSet(t.dataset.bh, 'h', t.value.trim()).catch(E); if (t.dataset.bf != null) return bibSet(t.dataset.bf, 'f', t.value).catch(E); if (t.dataset.bm != null) return bibAssign(t.dataset.bm, t.value).catch(E); };
  $('#docInfo').addEventListener('click', e => { const E = er => toast('No se pudo: ' + er.message, 4000), g = e.target.closest('[data-bgo]'), d = e.target.closest('[data-bdel]');
    if (g) { e.preventDefault(); WD.goTo(g.dataset.bgo, 0).catch(E); } else if (d) { e.preventDefault(); bibDrop(d.dataset.bdel).catch(E); }
    else if (e.target.dataset.bus) bibUseSecs(e.target.dataset.bus).catch(E);   // v40.40
    else if (e.target.dataset.bsa) { const t = e.target.dataset.bsa; bibSub(t, (e.target.parentNode.querySelector('[data-bsn]')?.value || '').trim(), !!e.target.parentNode.querySelector('[data-bsg]')?.checked).catch(E); }
    else if (e.target.id === 'bbAdd') { const n = $('#bbNew').value.trim(); insertBib(true, 'gp:bib:' + uid(), n).catch(E); } });
  $('#docInfo').onclick = e => { const fx = e.target.closest('[data-fix]'); if (fx) return revFix(fx.dataset.fix).catch(er => toast('No se pudo: ' + er.message, 4000)); const pf = e.target.closest('[data-pdf]'); if (pf) { e.preventDefault(); return openPdf(pf.dataset.pdf, pf.dataset.loc); } if (e.target.id === 'bTbl') return insertTable().catch(er => toast('No se pudo: ' + er.message, 4000)); const c = e.target.closest('[data-cite]'); if (c) { e.preventDefault(); return insertCite([c.dataset.cite], [$('#loc').value.trim()], modeNow()).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); } const bx = e.target.closest('[data-bbx]'); if (bx) return bibExclude(bx.dataset.bbx).catch(er => toast('No se pudo: ' + er.message, 4000)); const ba = e.target.closest('[data-bba]'); if (ba) { GPW.bbOpen = true; toggleNoCite(ba.dataset.bba); return setTimeout(drawDoc, 300); } const n = e.target.closest('[data-nc]'); if (n) return toggleNoCite(n.dataset.nc), drawDoc(); const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); WD.goTo(g.dataset.go, 0).catch(() => {}); } };
  $('#expInfo').onclick = e => { const id = e.target.closest('button')?.id, E = er => toast('No se pudo exportar: ' + er.message, 5000);
    if (id === 'bCopy') return exportClean().catch(E); if (id === 'bTyV') return tyLive().catch(E); if (id === 'bTyp') return exportTypst().catch(E); if (id === 'bTex') return exportLatex().catch(E); if (id === 'bBbD') return bibOnly(false).catch(E); if (id === 'bBbC') return bibOnly(true).catch(E); };
  $('#bRev').onclick = () => review().catch(e => toast('No se pudo revisar: ' + e.message, 4000));
  $('#bTblO').onclick = () => { GPW.tbOpen = true; const d = $('#tbBox'); if (d) { d.open = true; d.scrollIntoView({behavior: 'smooth', block: 'start'}); } };
  $('#bBibE').onclick = () => { GPW.bbOpen = true; const d = $('#bibBox'); if (d) { d.open = true; d.scrollIntoView({behavior: 'smooth', block: 'start'}); } else toast('Aún no hay obras en el documento.'); };
  $('#cLang').onchange = e => { DS.put('gp_lang', e.target.value); updateAll(true).then(() => toast('Idioma cambiado: citas y bibliografía rehechas.')).catch(() => {}); };
  $('#cFnK').onchange = e => { DS.put('gp_fnk', e.target.value); toast(e.target.value === 'end' ? 'Las próximas notas irán al final del documento.' : 'Las próximas notas irán al pie de la página.'); };
  $('#cIbid').onchange = e => { DS.put('gp_ibid', e.target.checked); updateAll(true).catch(() => {}); };
  $('#cSort').onchange = e => { DS.put('gp_sort', e.target.checked); updateAll(true).catch(() => {}); };
  $('#cMan').onchange = e => { DS.put('gp_man', e.target.checked); toast(e.target.checked ? 'Las citas nuevas se ponen, pero el resto y la bibliografía se rehacen al pulsar ↻ Actualizar.' : 'Todo al día cada vez que citas.', 4500); };
  $('#bMark').onclick = () => insertBib(true).catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#bOut').onclick = () => insertOutline().catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#bPdfC').onclick = () => pdfAtCursor();
  $('#bSendN').onclick = () => sendNote().catch(e => toast('No se pudo mandar: ' + e.message, 4000));
  $('#cFn').onchange = e => { DS.put('gp_fn', e.target.checked); drawPrev(); };
  $('#cBo').onchange = e => { const b = e.target.dataset.bo; if (b) { const [k, x] = b.split('|'); bibOrd(k, x, e.target.value).catch(er => toast('No se pudo: ' + er.message, 4000)); } };
  $('#cAutoB').onchange = e => { DS.put('gp_autob', e.target.checked); if (e.target.checked) bibAfter(); };
  $('#cGoal').onchange = e => { DS.put('gp_goal', Math.max(0, +e.target.value || 0)); };
  $('#cTrig').onchange = e => { prefSet('trig', e.target.value); sugHide(); toast(`Ahora las sugerencias salen al escribir ${e.target.value}.`); };
  $('#cSMode').onchange = e => { prefSet('smode', e.target.value); sugHide(); };
  $('#cSColor').onchange = e => { prefSet('scolor', e.target.checked ? '1' : '0'); sugHide(); };
  $('#cAutoK').onchange = e => DS.put('gp_autok', e.target.checked);
  $('#bSc').onclick = () => scSave({gpSug1: $('#scSug').value.trim() || SCW_DEF.gpSug1, gpBuscar: $('#scBus').value.trim() || SCW_DEF.gpBuscar, gpPdf: $('#scPdf').value.trim() || SCW_DEF.gpPdf}).then(() => toast('Atajos guardados.')).catch(er => toast('No se pudo: ' + er.message, 6000));
  $('#bScDef').onclick = () => { prefSet('atajos', '{}'); scSave({...SCW_DEF}).then(() => { drawCfg(); toast('Atajos de siempre.'); }).catch(er => { drawCfg(); toast('No se pudo: ' + er.message, 6000); }); };
  $('#cUi').onchange = e => { try { if (e.target.value === 'auto') localStorage.removeItem(LANG_KEY); else localStorage.setItem(LANG_KEY, e.target.value); } catch (er) {} location.reload(); };   // el documento y la biblioteca se vuelven a leer
  $('#cTheme').onchange = e => { try { localStorage.setItem('gpw-theme', e.target.value); } catch (er) {} themeApply(); };
  $('#bBib').onclick = () => insertBib().catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#cPj').onchange = e => { pjGo(e.target.value).catch(er => toast('No se pudo cambiar de proyecto: ' + er.message, 5000)); };
  $('#cSty').onchange = e => setStyle(e.target.value);
  $('#cAuto').onchange = e => DS.put('gp_auto', e.target.checked);
  let sure = 0; $('#bUnlink').onclick = async () => {   // v0.53: se confirma con un segundo clic (Word no siempre deja abrir un aviso del navegador)
    const b = $('#bUnlink'), off = () => { clearTimeout(sure); sure = 0; b.textContent = 'Quitar el complemento de este documento…'; };
    if (!sure) { b.textContent = '¿Seguro? Todas las citas quedarán como texto. Pulsa otra vez para hacerlo'; sure = setTimeout(off, 8000); return; } off(); const n = await WD.unlink(); DS.put('gpc', {}); toast(n ? `Listo: ${n} citas quedan como texto.` : 'Listo: todas las citas quedan como texto.', 4000); };
  try { Office.context.officeTheme && Office.context.document.addHandlerAsync?.(Office.EventType?.OfficeThemeChanged || 'officeThemeChanged', themeApply); } catch (e) {}
  try { window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', themeApply); } catch (e) {}
}
function start() { themeApply(); wire(); wireShortcuts(); watchTyping(); docId(); GPW.pj = DS.get('gp_pj') || 'main'; GPW.autoPend = !!DS.get('gp_auto'); libFromCache().finally(() => connect(false)); }
if (window.Office && Office.onReady) Office.onReady(() => start()); else document.addEventListener('DOMContentLoaded', start);

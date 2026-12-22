'use strict';
/* ===== Copiar con su cita =====
   Un trozo elegido del visor (PDF o EPUB), un subrayado o una nota del paper se copian listos para pegar en el texto: entre comillas, con la cita en
   el texto del estilo principal y la página impresa (o el capítulo, en un EPUB). Formato en Configuración → Notas y citas (settings.citeFmt):
   · word: con formato (cursivas reales al pegar en Word o Google Docs) y texto sin marcas como respaldo. Con estilos de la familia APA,
     una cita de 40 palabras o más va en bloque, con sangría y sin comillas, y la cita detrás del punto (APA 7, 8.27).
   · tex: «…» \cite[p.~45]{clave} · typst: «…» @clave[p. 45] · md (Pandoc): «…» [@clave, p. 45]. La clave se fija al copiar, como en «Cita».
   Una nota que empieza por «texto» (p. N) (lo que deja «📝 A las notas» del visor) se copia como cita textual con esa página; cualquier otra nota,
   como paráfrasis: el texto sin comillas y la cita detrás.
   v0.45: un clic copia y enseña una tarjeta con lo copiado. Si el trozo cita a otro autor («(Smith, 2010)», «[12]», un volado…), sale solo como cita de
   segunda mano (Smith, 2010, citado en García, 2020, p. 45), y sin la marca original. En la tarjeta se quita o se pone («Cita a otro autor»), se elige
   otra referencia de la bibliografía o se escribe a mano, y se cambia o se quita la página: cada cambio vuelve a copiar. La cita de cada estilo la hace secCite (js/citas.js).
   Este archivo no se carga al abrir la app: lo carga copyAsCite() (js/lista.js) la primera vez que se usa, o el visor al terminar de leer las citas. */

const CITAR_RX = /^\s*«([\s\S]+?)»\s*\((p|pp|cap)\.\s*([^)]+)\)\s*([\s\S]*)$/;   // nota del visor: «texto» (p. 3) [y el comentario debajo]
const CT = {c: null, el: null, t: 0};   // lo último que se ha copiado y su tarjeta

const citarWait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(r, ms))]);   // sin pasarse: el navegador solo deja copiar un rato después del clic
async function citarCopy(src, i) {   // src: 'vws' y 'eps', lo elegido con el ratón o el dedo; 'vw' y 'ep', el subrayado abierto; 'note', la nota i de la ficha
  const c = {src, quote: true, ins: [], loc: '', a: null}; let R = null;
  if (src === 'vws' || src === 'vw') {
    c.p = vwPaper(); c.host = '#vw'; let parts;
    if (src === 'vws') { const r = vwSelRange(); if (!r) return; vwWordEdges(r); parts = vwRangeAnn(r); c.t = vwRangeText(r); R = [...r.getClientRects()].filter(x => x.width > 1).at(-1) || r.getBoundingClientRect(); if (!parts.length) return; }
    else { const a = c.a = vwAnns().find(x => x.id === VW.pop); if (!a?.t) return; c.t = a.t; parts = [a]; R = $('#vwPop').getBoundingClientRect(); }
    if (c.p) { await citarWait(Promise.all([lcCites(), lcPagesP()]), 2500); c.ins = lcInside(parts); c.loc = c.a?.pg || lcPg(parts[0].p); if (parts.length > 1 && !c.a) { const z = lcPg(parts.at(-1).p); if (z !== c.loc) c.loc += '-' + z; } }
    c.bib = () => LC.bib || [];
  } else if (src === 'eps' || src === 'ep') {
    c.p = epPaperOf(); c.host = '#ep'; let q;
    if (src === 'eps') { const r = epSelRange(); q = r && epRangeAt(r); if (!q) return; c.t = r.toString().replace(/\s+/g, ' ').trim(); R = [...r.getClientRects()].at(-1) || r.getBoundingClientRect(); }
    else { const a = c.a = epAnns().find(x => x.id === EP.pop); if (!a?.t) return; c.t = a.t; const [s, e] = epAQ(a); q = {i: a.p, a: s, b: e}; R = $('#epPop').getBoundingClientRect(); }
    c.ins = ecInside(q); c.loc = c.a?.pg || ecPg(q) || 'cap. ' + (q.i + 1); c.bib = () => EC.bib || [];
  } else if (src === 'note') {
    const n = D?.notes?.[i]; if (!n) return; c.p = D; c.host = '#dlg';
    const raw = String(n.content || '').replace(/<[^>]*>/g, ' ').trim(), m = CITAR_RX.exec(raw);
    if (m) { c.t = m[1]; c.loc = m[2] === 'cap' ? 'cap. ' + m[3].trim() : m[3].trim(); } else { c.t = raw; c.quote = false; }
    if (!c.t) return toast('La nota está vacía.', [], 2500);
  }
  if (!c.t) return;
  if (!c.p) return toast('Este documento no está enlazado a un paper: no hay cita que poner.', [], 3500);
  if (c.quote && !c.ins.some(x => x.kd === 'ay')) { const h = new Set(c.ins.map(x => norm(x.w) + x.y)); c.ins.push(...lcSecIn(c.t).filter(x => !h.has(norm(x.w) + x.y))); }   // sin bibliografía: lo escrito en el propio texto
  { const seen = new Set(); c.ins = c.ins.filter(x => { const k = (x.k ?? norm(x.w) + x.y) + '|' + x.lbl; return !seen.has(k) && seen.add(k); }); }
  const sc = c.a?.sc; c.sec = sc?.w ? {...sc, ...(c.ins.find(x => x.w === sc.w && x.y === sc.y) || {})} : c.ins.find(x => !x.after) || c.ins[0] || null; c.on = sc ? !!sc.w : !!c.sec;
  c.pg = db.settings.citePg !== false; CT.c = c;
  if (src === 'vws' || src === 'eps') { getSelection().removeAllRanges(); $(src === 'vws' ? '#vwSel' : '#epSel').hidden = true; } else if (src === 'vw') vwPopClose(); else if (src === 'ep') epPopClose();
  await citarDo(); citarCard(R);
}
const citarFmt = () => db.settings.citeFmt || 'word';
function citarMake(c) { const S = c.on && c.sec?.w ? c.sec : null; return citarBuild(c.p, lcSecStrip(c.t, c.ins.filter(x => !x.after), S), c.pg ? c.loc : '', c.quote, citarFmt(), S); }
async function citarDo() {   // hace la cita con lo elegido, la copia y la apunta en el subrayado
  const c = CT.c; if (!c) return; const r = c.r = citarMake(c), h = $(c.host);
  try { await (citarFmt() === 'word' ? clipHtml(r.html, r.text, h) : clipText(r.text, h)); c.ok = true; } catch (e) { c.ok = false; }
  if (c.ok && citarMark(c.p)) c.nw = true;
  const a = c.a; if (!a) return;
  const sc = c.on && c.sec?.w ? {w: c.sec.w, y: c.sec.y || '', ...(c.sec.r ? {r: c.sec.r} : {})} : c.ins.length || a.sc ? {w: '', y: ''} : null, pg = /^[\w-]{1,12}$/.test(c.loc) && c.loc !== String(a.p + 1) ? c.loc : '';
  if (JSON.stringify(sc) === JSON.stringify(a.sc || null) && pg === (a.pg || '')) return;
  const put = l => { const x = l.find(y => y.id === a.id); if (!x) return; if (sc) x.sc = sc; else delete x.sc; if (pg) x.pg = pg; else delete x.pg; x.up = vwNow(); Object.assign(a, {sc: x.sc, pg: x.pg}); };
  (c.src === 'vw' ? vwMut : epMut)(put, true);
}

/* ---- La tarjeta: lo que se ha copiado y lo que se puede cambiar ---- */
const citarLbl = x => `${citeTxt(secNom(x.w, ex(), mainSty()))} (${x.y || 's. f.'})`;
function citarCard(R) {
  citarClose(); const c = CT.c, h = $(c.host); if (!c || !h) return;
  const el = CT.el = document.createElement('div'); el.id = 'citCard'; el.className = 'vwfloat vwpop citcard' + (c.host === '#dlg' ? ' cfix' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Copiado con su cita');
  h.append(el); citarDraw(); if (R && c.host !== '#dlg') lnPlace(el, R, h);
  const stay = () => { clearTimeout(CT.t); }; el.addEventListener('pointerenter', stay); el.addEventListener('pointerdown', stay); el.addEventListener('focusin', stay);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); citarClose(); h.querySelector('#vwScroll, #epScroll')?.focus(); } });
  CT.t = setTimeout(citarClose, 12000); document.addEventListener('pointerdown', citarOut, true);
}
function citarOut(e) { if (CT.el && !CT.el.contains(e.target)) citarClose(); }
function citarClose() { clearTimeout(CT.t); clearTimeout(CT.tw); document.removeEventListener('pointerdown', citarOut, true); CT.el?.remove(); CT.el = null; }
function citarDraw() {
  const c = CT.c, el = CT.el; if (!el) return; const B = c.bib?.() || [], st = (STYLES[mainSty()]?.name || '').replace(/ · Variante 1$/, ''), man = c.man || c.on && !c.ins.length && !c.sec && !B.length;
  const opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${esc(shortTxt(t, 80))}</option>`, cur = c.sec, bk = cur && !c.ins.includes(cur) && !c.man ? B.findIndex(r => r === cur.ref) : -1, own = cur && !c.ins.includes(cur) && bk < 0 && !c.man;
  el.innerHTML = `<div class="vwpoph"><span class="vwk">${c.ok ? '✓ Copiado con su cita' : '⚠ No se pudo copiar'}</span><button class="vwib" data-onclick="citarClose()" aria-label="Cerrar">✕</button></div>
    <div class="citpv" aria-live="polite">${citarPv(c)}</div>
    <label class="citck"><input type="checkbox" data-onchange="citarSet('on',this.checked)"${c.on ? ' checked' : ''}> Cita a otro autor</label>
    ${c.on ? `<div class="citsec">${c.ins.length || B.length || own ? `<select data-onchange="citarSet('sec',this.value)" aria-label="A quién cita">${!cur && !c.man ? '<option value="">Elige a quién cita…</option>' : ''}${own ? opt('o', citarLbl(cur), true) : ''}${c.ins.length ? `<optgroup label="En este texto">${c.ins.map((x, k) => opt('i' + k, citarLbl(x), !c.man && x === cur)).join('')}</optgroup>` : ''}<option value="m"${c.man ? ' selected' : ''}>✏ Escribir el autor y el año…</option>${B.length ? `<optgroup label="Su bibliografía">${B.map((r, k) => opt('b' + k, (r.n != null ? `[${r.n}] ` : '') + r.s.replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, ''), k === bk)).join('')}</optgroup>` : ''}</select>` : ''}
      ${man ? `<div class="citman"><input type="text" id="citW" maxlength="200" placeholder="Autor en el texto (Smith y Jones)" value="${esc(cur?.w || '')}" data-oninput="citarSet('man')" aria-label="Autor en el texto"><input type="text" id="citY" maxlength="20" placeholder="Año" value="${esc(cur?.y || '')}" data-oninput="citarSet('man')" aria-label="Año"></div>` : ''}</div>` : ''}
    <div class="citpg"><label class="citck"><input type="checkbox" data-onchange="citarSet('pg',this.checked)"${c.pg ? ' checked' : ''}> Página</label><input type="text" id="citP" maxlength="40" value="${esc(c.loc)}" data-oninput="citarSet('loc',this.value)" aria-label="Página o capítulo"${c.pg ? '' : ' disabled'}><small>${esc(st)}</small></div>`;
}
function citarPv(c) {   // el final del texto copiado y la cita entera
  const t = citeTxt(c.r?.text || ''), k = t.lastIndexOf(c.quote ? '»' : ' ('), cut = k > 90 ? '…' + t.slice(k - 70) : t.length > 420 ? '…' + t.slice(-420) : t;
  return `<span translate="no">${esc(cut)}</span>` + (c.nw ? '<br><small>Marcado como citado.</small>' : '');
}
function citarSet(k, v) {
  const c = CT.c; if (!c) return; let full = true;
  if (k === 'on') { c.on = v; if (v && !c.sec) c.sec = c.ins[0] || null; if (v && !c.sec && !(c.bib?.() || []).length) c.man = true; }
  else if (k === 'pg') { c.pg = v; db.settings.citePg = v; markDirty(); }
  else if (k === 'loc') { c.loc = String(v).trim().replace(/^(pp?|p[aá]gs?)\.?\s*(?=\d)/i, ''); full = false; }
  else if (k === 'man') { c.sec = secParse($('#citW').value, $('#citY').value); if (!c.sec.w) c.sec = null; full = false; }
  else if (k === 'sec') { c.man = v === 'm'; if (v === 'm') c.sec = c.sec ? {w: c.sec.w, y: c.sec.y} : null; else if (v[0] === 'i') c.sec = c.ins[+v.slice(1)]; else if (v[0] === 'b') { const r = c.bib()[+v.slice(1)]; c.sec = {...lcRefWho(r), ref: r}; } }
  clearTimeout(CT.tw); if (full) return citarAgain(true); CT.tw = setTimeout(() => citarAgain(false), 350);   // al escribir, sin repintar los campos
}
async function citarAgain(full) {
  await citarDo(); const c = CT.c, el = CT.el; if (!el) return;
  if (full) { citarDraw(); if (c.man && !c.sec?.w) $('#citW')?.focus(); } else { el.querySelector('.citpv').innerHTML = citarPv(c); el.querySelector('.vwk').textContent = c.ok ? '✓ Copiado con su cita' : '⚠ No se pudo copiar'; }
}

function citarMark(p) {   // el paper pasa a «citado» (fecha de la primera vez); en la ficha abierta, también en el borrador para que no se pierda al guardar
  const sat = typeof TAB !== 'undefined' && TAB.sat, P = db.papers.find(x => x.id === p.id); if (sat || !P || P.cited) return false;
  P.cited = new Date().toISOString().slice(0, 10); if (D && D.id === P.id) D.cited = P.cited;
  logChange(P, 'Marcado como citado'); markDirty(); if (typeof renderPaper === 'function') renderPaper(P.id); return true;
}

function citarKey(p) {   // la clave de cita, fijándola si aún no tenía (en la ficha abierta, se guarda al guardar el paper)
  if (p.key) return p.key;
  const sat = typeof TAB !== 'undefined' && TAB.sat, inDb = db.papers.find(x => x.id === p.id);
  let k;
  if (inDb && !sat) { k = keyFix(p.id); if (D && D.id === p.id) D.key = k; }
  else { k = keyNew(p); if (p === D) D.key = k; }
  return k;
}

const citarNum = t => t.replace(/^([(\[])n(?= )/, '$1nº,').replace(/^([(\[])n(?=[,)\]])/, '$1nº');   // estilos numéricos: el número lo pone la lista final (en Word, el complemento)
const citarHtml = t => citeHtml(t).replace(/([(\[])nº/, '$1<span style="background:yellow">nº</span>');
function citarBuild(p, t, loc, quote, fmt, S) {   // → {html, text}; S: el autor citado por el texto (cita de segunda mano)
  const o = ex(), en = o.lang === 'en', q = s => quote ? (en ? `“${s}”` : `«${s}»`) : s;
  t = String(t).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const lc = String(loc || '').trim();
  if (fmt !== 'word') {
    const k = citarKey(p), pg = lc && !/^cap\./.test(lc) ? (/[-–]/.test(lc) ? 'pp. ' : 'p. ') + lc : lc;
    const plain = citeTxt(t);
    const c = fmt === 'tex' ? `\\cite${pg ? `[${pg.replace(/\. /g, '.~')}]` : ''}{${k}}` : fmt === 'typst' ? `@${k}${pg ? `[${pg}]` : ''}` : `[@${k}${pg ? ', ' + pg : ''}]`;
    if (S) { const o2 = {...o, lang: en ? 'en' : 'es'}, ph = secPhr(o2, 'apa'), y = S.y || (en ? 'n.d.' : 's. f.'), w = citeTxt(secNom(S.w, o2, 'une_nf')), E = fmt === 'tex' ? w.replace(/([&%$#_])/g, '\\$1') : w;
      return {text: `${q(plain)} ${fmt === 'md' ? c.replace('[@', `[${w}, ${y}, ${ph} @`) : `${E} (${y}), ${ph} ${c}`}`}; }   // Pandoc: dentro de los corchetes, y sale (Smith, 2010, citado en García, 2020, p. 45)
    return {text: `${q(plain)} ${c}`};
  }
  const st = mainSty(), V = STYLES[st].inText(p, o, lc), ci = secCite(citarNum((/^une_num/.test(st) && V[1] || V[0])?.t || ''), S, o, st);
  const apa = /^apa|^derecho/.test(st), words = citeTxt(t).split(/\s+/).length;
  const F = `font-family:'Times New Roman',serif;font-size:12pt`;
  if (/^chicago_nb/.test(st)) {   // notas: el texto y, debajo, la nota para el pie de página
    return {html: `<p style="${F}">${citeHtml(q(t))}</p><p style="${F}"><small>Nota: ${citarHtml(ci)}</small></p>`, text: `${citeTxt(q(t))}\n\nNota: ${citeTxt(ci)}`}; }
  if (apa && quote && words >= 40) {   // cita en bloque (APA): sin comillas, con sangría, la cita detrás del punto final
    const body = /[.!?…]$/.test(t) ? t : t + '.';
    return {html: `<p style="${F};margin-left:1.27cm">${citeHtml(body)} ${citarHtml(ci)}</p>`, text: `${citeTxt(body)} ${citeTxt(ci)}`}; }
  return {html: `<p style="${F}">${citeHtml(q(t))} ${citarHtml(ci)}</p>`, text: `${citeTxt(q(t))} ${citeTxt(ci)}`};
}

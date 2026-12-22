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
   otra referencia de la bibliografía o se escribe a mano, y se cambia o se quita la página: cada cambio vuelve a copiar. En un subrayado ya hecho no hace falta la tarjeta: su menú
   (en la ventanita y en el panel de Anotaciones) lleva esas mismas opciones. La cita de cada estilo la hace secCite (js/citas.js).
   Este archivo no se carga al abrir la app: lo carga copyAsCite() (js/lista.js) la primera vez que se usa, o el visor al terminar de leer las citas. */

const CITAR_RX = /^\s*«([\s\S]+?)»\s*\((p|pp|cap)\.\s*([^)]+)\)\s*([\s\S]*)$/;   // nota del visor: «texto» (p. 3) [y el comentario debajo]
const CT = {c: null, el: null, t: 0, e: null, open: false};   // c, el, t: lo último que se ha copiado y su tarjeta; e: la cita del subrayado abierto; open: en la ventanita, con las opciones desplegadas

const citarWait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(r, ms))]);   // sin pasarse: el navegador solo deja copiar un rato después del clic
async function citarCopy(src, i) {   // src: 'vws' y 'eps', lo elegido con el ratón o el dedo; 'vw' y 'ep', el subrayado abierto; 'note', la nota i de la ficha
  if (src === 'vw' || src === 'ep') return citarOpen(src === 'vw' ? VW : EP);
  const c = {src, quote: true, ins: [], loc: ''}; let R = null;
  if (src === 'vws') {
    c.p = vwPaper(); c.host = '#vw'; const r = vwSelRange(); if (!r) return; vwWordEdges(r); const parts = vwRangeAnn(r); if (!parts.length) return;
    c.t = vwRangeText(r); R = [...r.getClientRects()].filter(x => x.width > 1).at(-1) || r.getBoundingClientRect();
    if (c.p) { await citarWait(Promise.all([lcCites(), lcPagesP()]), 2500); c.ins = lcInside(parts); c.loc = lcPg(parts[0].p); if (parts.length > 1) { const z = lcPg(parts.at(-1).p); if (z !== c.loc) c.loc += '-' + z; } }
    c.bib = () => LC.bib || [];
  } else if (src === 'eps') {
    c.p = epPaperOf(); c.host = '#ep'; const r = epSelRange(), q = r && epRangeAt(r); if (!q) return;
    c.t = r.toString().replace(/\s+/g, ' ').trim(); R = [...r.getClientRects()].at(-1) || r.getBoundingClientRect(); c.ins = ecInside(q); c.loc = ecPg(q) || 'cap. ' + (q.i + 1); c.bib = () => EC.bib || [];
  } else if (src === 'note') {
    const n = D?.notes?.[i]; if (!n) return; c.p = D; c.host = '#dlg';
    const raw = String(n.content || '').replace(/<[^>]*>/g, ' ').trim(), m = CITAR_RX.exec(raw);
    if (m) { c.t = m[1]; c.loc = m[2] === 'cap' ? 'cap. ' + m[3].trim() : m[3].trim(); } else { c.t = raw; c.quote = false; }
    if (!c.t) return toast('La nota está vacía.', [], 2500);
  }
  if (!c.t) return;
  if (!c.p) return toast(CITAR_NOP, [], 3500);
  citarSec(c); CT.c = c;
  if (src !== 'note') { getSelection().removeAllRanges(); $(src === 'vws' ? '#vwSel' : '#epSel').hidden = true; }
  await citarDo(c); citarCard(R);
}
const CITAR_NOP = 'Este documento no está enlazado a un paper: no hay cita que poner.';
function citarSec(c, sc) {   // a quién cita: lo que se guardó con el subrayado (sc; con «w» vacío, a nadie) o la primera cita del trozo
  if (c.quote && !c.ins.some(x => x.kd === 'ay')) { const h = new Set(c.ins.map(x => norm(x.w) + x.y)); c.ins.push(...lcSecIn(c.t).filter(x => !h.has(norm(x.w) + x.y))); }   // sin bibliografía: lo escrito en el propio texto
  { const seen = new Set(); c.ins = c.ins.filter(x => { const k = (x.k ?? norm(x.w) + x.y) + '|' + x.lbl; return !seen.has(k) && seen.add(k); }); }
  c.sec = sc?.w ? c.ins.find(x => x.w === sc.w && x.y === sc.y) || {...sc} : c.ins.find(x => !x.after) || c.ins[0] || null; c.on = sc ? !!sc.w : !!c.sec; return c;
}
const citarFmt = () => db.settings.citeFmt || 'word';
function citarMake(c, dry) { const S = c.on && c.sec?.w ? c.sec : null; return citarBuild(c.p, lcSecStrip(c.t, c.ins.filter(x => !x.after), S), db.settings.citePg !== false ? c.loc : '', c.quote, citarFmt(), S, dry); }   // dry: solo para enseñarla
async function citarDo(c) {   // hace la cita con lo elegido y la copia
  const r = c.r = citarMake(c), h = $(c.host);
  try { await (citarFmt() === 'word' ? clipHtml(r.html, r.text, h) : clipText(r.text, h)); c.ok = true; } catch (e) { c.ok = false; }
  c.nw = c.ok && citarMark(c.p) || !!c.nw;
}

/* ---- Un subrayado ya hecho: la parte de la cita de su menú (rdMenu, en js/visor-comun.js), en la ventanita o en el panel de Anotaciones ----
   Enseña cómo saldrá la cita. Lo que se cambia se guarda en el subrayado (sc, pg) sin copiar nada: lo usan «❝ Copiar con su cita», la copia de varios, las notas, el resumen, Anki y Word. */
const citarHas = (S, a) => S === EP ? EC.gen === EP.gen && !!EC.cits : LC.gen === VW.gen && !!LC.cit && !!LC.pn && !!(VW.pages[a.p] && vwVp(VW.pages[a.p]));   // ¿ya se han leído las citas del documento?
const citarRead = (S, a) => S === EP ? ecCitesP() : Promise.all([lcCites(), lcPagesP(), VW.pages[a.p] && !VW.pages[a.p].proxy && (vwAnnFetch(VW.pages[a.p]), VW.pages[a.p].annGet)]);
const citarSig = (S, a) => JSON.stringify([a.id, a.t, a.q, a.sc || 0, a.pg || 0, citarHas(S, a), S.gen]);
function citarOf(S, a, p) {   // los datos de la cita de un subrayado; si no ha cambiado, los mismos de antes (con lo que se esté escribiendo)
  const sg = citarSig(S, a), c0 = CT.e; if (c0?.S === S && c0.sg === sg) return Object.assign(c0, {a, p});
  const c = {ed: true, S, a, p, sg, t: a.t, quote: true, ins: [], host: S === EP ? '#ep' : '#vw', man: c0?.S === S && c0.a.id === a.id && !!c0.man && !!a.sc?.w};
  if (S === EP) { const [s, e] = epAQ(a), q = {i: a.p, a: s, b: e}; c.ins = ecInside(q); c.pg0 = ecPg(q) || 'cap. ' + (a.p + 1); c.bib = () => EC.bib || []; }
  else { c.ins = lcInside([a]); c.pg0 = lcPg(a.p); c.bib = () => LC.bib || []; }
  c.loc = a.pg || c.pg0; return CT.e = citarSec(c, a.sc);
}
function citarEd(S, el) {   // pinta la parte de la cita del menú abierto en «el»
  const a = rdAnns(S).find(x => x.id === S.pop), p = rdPaper(S); if (!a?.t || !p) return el.remove();
  const c = citarOf(S, a, p); c.el = el; c.r = citarMake(c, true); citarBlock(c);
  if (!citarHas(S, a) && !c.wait) { c.wait = true; citarRead(S, a).then(() => { if (S.pop === a.id && citarHas(S, a)) { rdRowPut(S, a.id); rdCite(S); } }).catch(() => {}); }
}
function citarBlock(c) {   // en la ventanita, plegada si no cabe sin tapar el subrayado
  const S = c.S, el = c.el, put = fold => { el.classList.toggle('cfold', fold);
    el.innerHTML = fold ? `<button class="citpv" data-onclick="citarUnf()" aria-expanded="false" title="Cambiar la cita">${citarRef(c)}<i></i></button>` : `<div class="citpv" aria-live="polite">${citarRef(c)}</div>${citarOpts(c)}`; };
  if (S.popS || CT.open) return put(false); if (vwMv()) return put(true);
  put(false); if (!citarFits(S)) put(true);
}
function citarFits(S) {
  const pp = rdPopEl(S), m = $(S === VW ? '#vwPages' : '#epDoc').querySelector(`[data-a="${S.pop}"]`); if (!m) return true;
  const h = pp.offsetHeight + 16, r = m.getBoundingClientRect(), d = pp.parentNode.getBoundingClientRect(); return r.bottom + h < d.bottom || r.top - h > d.top + 56;
}
function citarUnf() { const c = CT.e; if (!c?.el?.isConnected) return; CT.open = true; citarBlock(c); c.S === VW ? vwPopPlace() : epPopPlace(); c.el.querySelector('input')?.focus({preventScroll: true}); }
const citarRef = c => `<span translate="no">${esc(c.r?.ref || '')}</span>`;
function citarSave(c) {   // lo elegido, en el subrayado
  const S = c.S, a = rdAnns(S).find(x => x.id === c.a.id); if (!a) return; c.a = a;
  const sc = c.on && c.sec?.w ? {w: c.sec.w, y: c.sec.y || '', ...(c.sec.r ? {r: c.sec.r} : {})} : c.ins.length || a.sc ? {w: '', y: ''} : null;
  const pg = /^[\w-]{1,12}$/.test(c.loc) && (S === EP || c.loc !== String(a.p + 1) || c.loc !== c.pg0) ? c.loc : '';
  if (JSON.stringify(sc) === JSON.stringify(a.sc || null) && pg === (a.pg || '')) return;
  (S === VW ? vwMut : epMut)(l => { const x = l.find(y => y.id === a.id); if (!x) return; if (sc) x.sc = {...sc}; else delete x.sc; if (pg) x.pg = pg; else delete x.pg; x.up = vwNow(); }, true);
  c.a = rdAnns(S).find(x => x.id === a.id) || a; c.sg = citarSig(S, c.a); rdRowPut(S, a.id);
}
function citarFlush() { const c = CT.e; if (c?.tw) { clearTimeout(c.tw); c.tw = 0; citarSave(c); } }   // lo que se estaba escribiendo, antes de cerrar el menú
async function citarOpen(S) {   // «❝ Copiar con su cita», del menú de un subrayado
  S === VW ? vwSaveComment() : epSaveComment(); const a = rdAnns(S).find(x => x.id === S.pop), p = rdPaper(S); if (!a?.t) return; if (!p) return toast(CITAR_NOP, [], 3500);
  if (!citarHas(S, a)) await citarWait(citarRead(S, a), 2500);
  const c = citarOf(S, a, p), nw = c.nw; await citarDo(c); if (c.el?.isConnected) citarBlock(c);
  toast(!c.ok ? 'No se pudo copiar.' : c.nw && !nw ? 'Copiado con su cita. Marcado como citado.' : 'Copiado con su cita.', [], 2000);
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
function citarClose() { clearTimeout(CT.t); clearTimeout(CT.c?.tw); document.removeEventListener('pointerdown', citarOut, true); CT.el?.remove(); CT.el = null; }
function citarDraw() {
  const c = CT.c, el = CT.el; if (!el) return;
  el.innerHTML = `<div class="vwpoph"><span class="vwk">${c.ok ? '✓ Copiado con su cita' : '⚠ No se pudo copiar'}</span><button class="vwib" data-onclick="citarClose()" aria-label="Cerrar">✕</button></div>
    <div class="citpv" aria-live="polite">${citarPv(c)}</div>${citarOpts(c)}`;
}
const citarId = c => c.ed ? 'ced' : 'cit';   // los campos de la tarjeta (#citW…) y los del menú de un subrayado (#cedW…)
function citarOpts(c) {   // «Cita a otro autor» y la página: lo mismo en la tarjeta que en el menú de un subrayado
  const B = c.bib?.() || [], st = (STYLES[mainSty()]?.name || '').replace(/ · Variante 1$/, ''), man = c.man || c.on && !c.ins.length && !c.sec && !B.length, I = citarId(c), on = (k, v) => `citarSet('${I}','${k}'${v ? ',' + v : ''})`, pg = db.settings.citePg !== false;
  const opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${esc(shortTxt(t, 80))}</option>`, cur = c.sec, bk = cur && !c.ins.includes(cur) && !c.man ? B.findIndex(r => r === cur.ref) : -1, own = cur && !c.ins.includes(cur) && bk < 0 && !c.man;
  return `<label class="citck"><input type="checkbox" data-onchange="${on('on', 'this.checked')}"${c.on ? ' checked' : ''}> Cita a otro autor</label>
    ${c.on ? `<div class="citsec">${c.ins.length || B.length || own ? `<select data-onchange="${on('sec', 'this.value')}" aria-label="A quién cita">${!cur && !c.man ? '<option value="">Elige a quién cita…</option>' : ''}${own ? opt('o', citarLbl(cur), true) : ''}${c.ins.length ? `<optgroup label="En este texto">${c.ins.map((x, k) => opt('i' + k, citarLbl(x), !c.man && x === cur)).join('')}</optgroup>` : ''}<option value="m"${c.man ? ' selected' : ''}>✏ Escribir el autor y el año…</option>${B.length ? `<optgroup label="Su bibliografía">${B.map((r, k) => opt('b' + k, (r.n != null ? `[${r.n}] ` : '') + r.s.replace(/^\s*(\[\d+\]|\(\d+\)|\d+[.)]?)\s+/, ''), k === bk)).join('')}</optgroup>` : ''}</select>` : ''}
      ${man ? `<div class="citman"><input type="text" id="${I}W" maxlength="200" placeholder="Autor en el texto (Smith y Jones)" value="${esc(cur?.w || '')}" data-oninput="${on('man')}" aria-label="Autor en el texto"><input type="text" id="${I}Y" maxlength="20" placeholder="Año" value="${esc(cur?.y || '')}" data-oninput="${on('man')}" aria-label="Año"></div>` : ''}</div>` : ''}
    <div class="citpg"><label class="citck"><input type="checkbox" data-onchange="${on('pg', 'this.checked')}"${pg ? ' checked' : ''}> Página</label><input type="text" id="${I}P" maxlength="40" value="${esc(c.loc)}" data-oninput="${on('loc', 'this.value')}" aria-label="Página o capítulo"${pg ? '' : ' disabled'}><small>${esc(st)}</small></div>`;
}
function citarPv(c) {   // el final del texto copiado y la cita entera
  const t = citeTxt(c.r?.text || ''), k = t.lastIndexOf(c.quote ? '»' : ' ('), cut = k > 90 ? '…' + t.slice(k - 70) : t.length > 420 ? '…' + t.slice(-420) : t;
  return `<span translate="no">${esc(cut)}</span>` + (c.nw ? '<br><small>Marcado como citado.</small>' : '');
}
function citarSet(I, k, v) {
  const c = I === 'ced' ? CT.e : CT.c; if (!c) return; let full = true;
  if (k === 'on') { c.on = v; if (v && !c.sec) c.sec = c.ins[0] || null; if (v && !c.sec && !(c.bib?.() || []).length) c.man = true; }
  else if (k === 'pg') { db.settings.citePg = v; markDirty(); }
  else if (k === 'loc') { c.loc = String(v).trim().replace(/^(pp?|p[aá]gs?)\.?\s*(?=\d)/i, ''); full = false; }
  else if (k === 'man') { c.sec = secParse($(`#${I}W`).value, $(`#${I}Y`).value); if (!c.sec.w) c.sec = null; full = false; }
  else if (k === 'sec') { c.man = v === 'm'; if (v === 'm') c.sec = c.sec ? {w: c.sec.w, y: c.sec.y} : null; else if (v[0] === 'i') c.sec = c.ins[+v.slice(1)]; else if (v[0] === 'b') { const r = c.bib()[+v.slice(1)]; c.sec = {...lcRefWho(r), ref: r}; } }
  clearTimeout(c.tw); c.tw = 0; if (full) return citarAgain(c, true); c.tw = setTimeout(() => { c.tw = 0; citarAgain(c, false); }, 350);   // al escribir, sin repintar los campos
}
async function citarAgain(c, full) {   // tras un cambio: la tarjeta vuelve a copiar; el menú de un subrayado, solo lo guarda
  if (c.ed) { citarSave(c); c.r = citarMake(c, true); if (!c.S.popS) CT.open = true; } else await citarDo(c);   // al usarla, ya no se pliega
  const el = c.ed ? c.el : CT.el; if (!el?.isConnected) return; const f = full && el.contains(document.activeElement) && document.activeElement.getAttribute('data-onchange');
  if (full) { c.ed ? citarBlock(c) : citarDraw(); if (c.man && !c.sec?.w) $(`#${citarId(c)}W`)?.focus(); else if (f) [...el.querySelectorAll('[data-onchange]')].find(x => x.getAttribute('data-onchange') === f)?.focus({preventScroll: true}); if (c.ed) c.S.popS ? rdSee(c.S) : c.S === VW ? vwPopPlace() : epPopPlace(); }
  else { el.querySelector('.citpv').innerHTML = c.ed ? citarRef(c) : citarPv(c); if (!c.ed) el.querySelector('.vwk').textContent = c.ok ? '✓ Copiado con su cita' : '⚠ No se pudo copiar'; }
}

function citarMark(p) {   // el paper pasa a «citado» (fecha de la primera vez); en la ficha abierta, también en el borrador para que no se pierda al guardar
  const sat = typeof TAB !== 'undefined' && TAB.sat, P = db.papers.find(x => x.id === p.id); if (sat || !P || P.cited) return false;
  P.cited = new Date().toISOString().slice(0, 10); if (D && D.id === P.id) D.cited = P.cited;
  logChange(P, 'Marcado como citado'); markDirty(); if (typeof renderPaper === 'function') renderPaper(P.id); return true;
}

function citarKey(p, dry) {   // la clave de cita, fijándola si aún no tenía (en la ficha abierta, se guarda al guardar el paper); dry: solo saber cuál sería
  if (p.key || dry) return p.key || keyNew(p);
  const sat = typeof TAB !== 'undefined' && TAB.sat, inDb = db.papers.find(x => x.id === p.id);
  let k;
  if (inDb && !sat) { k = keyFix(p.id); if (D && D.id === p.id) D.key = k; }
  else { k = keyNew(p); if (p === D) D.key = k; }
  return k;
}

const citarNum = t => t.replace(/^([(\[])n(?= )/, '$1nº,').replace(/^([(\[])n(?=[,)\]])/, '$1nº');   // estilos numéricos: el número lo pone la lista final (en Word, el complemento)
const citarHtml = t => citeHtml(t).replace(/([(\[])nº/, '$1<span style="background:yellow">nº</span>');
function citarBuild(p, t, loc, quote, fmt, S, dry) {   // → {html, text, ref: solo la cita}; S: el autor citado por el texto (cita de segunda mano)
  const o = ex(), en = o.lang === 'en', q = s => quote ? (en ? `“${s}”` : `«${s}»`) : s;
  t = String(t).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const lc = String(loc || '').trim();
  if (fmt !== 'word') {
    const k = citarKey(p, dry), pg = lc && !/^cap\./.test(lc) ? (/[-–]/.test(lc) ? 'pp. ' : 'p. ') + lc : lc;
    const plain = citeTxt(t);
    const c = fmt === 'tex' ? `\\cite${pg ? `[${pg.replace(/\. /g, '.~')}]` : ''}{${k}}` : fmt === 'typst' ? `@${k}${pg ? `[${pg}]` : ''}` : `[@${k}${pg ? ', ' + pg : ''}]`;
    if (S) { const o2 = {...o, lang: en ? 'en' : 'es'}, ph = secPhr(o2, 'apa'), y = S.y || (en ? 'n.d.' : 's. f.'), w = citeTxt(secNom(S.w, o2, 'une_nf')), E = fmt === 'tex' ? w.replace(/([&%$#_])/g, '\\$1') : w;
      const r = fmt === 'md' ? c.replace('[@', `[${w}, ${y}, ${ph} @`) : `${E} (${y}), ${ph} ${c}`; return {text: `${q(plain)} ${r}`, ref: r}; }   // Pandoc: dentro de los corchetes, y sale (Smith, 2010, citado en García, 2020, p. 45)
    return {text: `${q(plain)} ${c}`, ref: c};
  }
  const st = mainSty(), V = STYLES[st].inText(p, o, lc), ci = secCite(citarNum((/^une_num/.test(st) && V[1] || V[0])?.t || ''), S, o, st), ref = citeTxt(ci);
  const apa = /^apa|^derecho/.test(st), words = citeTxt(t).split(/\s+/).length;
  const F = `font-family:'Times New Roman',serif;font-size:12pt`;
  if (/^chicago_nb/.test(st)) {   // notas: el texto y, debajo, la nota para el pie de página
    return {html: `<p style="${F}">${citeHtml(q(t))}</p><p style="${F}"><small>Nota: ${citarHtml(ci)}</small></p>`, text: `${citeTxt(q(t))}\n\nNota: ${ref}`, ref}; }
  if (apa && quote && words >= 40) {   // cita en bloque (APA): sin comillas, con sangría, la cita detrás del punto final
    const body = /[.!?…]$/.test(t) ? t : t + '.';
    return {html: `<p style="${F};margin-left:1.27cm">${citeHtml(body)} ${citarHtml(ci)}</p>`, text: `${citeTxt(body)} ${ref}`, ref}; }
  return {html: `<p style="${F}">${citeHtml(q(t))} ${citarHtml(ci)}</p>`, text: `${citeTxt(q(t))} ${ref}`, ref};
}

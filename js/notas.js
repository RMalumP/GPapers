'use strict';
/* Notas del paper: formato (Markdown limitado), plantillas, enlaces entre notas ([[p:id]]) y la vista de notas por sección.
   Se carga justo después de js/edicion.js. */
/* ===== Notas: formato (Markdown limitado) y plantillas ===== */
/* Marcas de las notas: **negrita**, *cursiva*, ~~tachado~~, __subrayado__ (anidables); \* \_ \~ \\ \[ son literales.
   La nota se guarda como texto con marcas; el editor (contenteditable) las muestra ya aplicadas y las vuelve a escribir al guardar. */
const MK = {'**': 'strong', '__': 'u', '~~': 's', '*': 'em'}, MK_ORDER = ['**', '__', '~~', '*'];
function mdParse(s, i = 0, stop = '', memo = new Map()) {   // → [nodos, posición]; null si falta el cierre de `stop`
  // memo: lo que da cada (posición, marca) se calcula una sola vez; sin esto, una línea con muchas marcas sin cerrar («* * * …» pegado de otro sitio) tardaba el doble por cada una
  const mk = i + stop; if (memo.has(mk)) return memo.get(mk);
  const r = mdParse1(s, i, stop, memo); memo.set(mk, r); return r;
}
function mdParse1(s, i, stop, memo) {
  const out = [], st = i; let txt = '';
  const flush = () => { if (txt) { out.push({t: 'x', v: txt}); txt = ''; } };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && /[*_~\\[]/.test(s[i + 1] || '')) { txt += s[i + 1]; i += 2; continue; }
    if (c === '\u200b') { i++; continue; }
    if (stop && s.startsWith(stop, i) && i > st && !/\s/.test(s[i - 1])) { flush(); return [out, i + stop.length]; }
    if (c === '[') { const m = /^\[\[([pn]):([\w-]+)\]\]/.exec(s.slice(i, i + 80)); if (m) { flush(); out.push({t: 'l', k: m[1], id: m[2]}); i += m[0].length; continue; } }
    let hit = false;
    for (const d of MK_ORDER) {
      const nx = s[i + d.length];
      if (!s.startsWith(d, i) || !nx || /\s/.test(nx) || (d === '*' && nx === '*') || (d !== '~~' && /\w/.test(s[i - 1] || ' '))) continue;
      const r = mdParse(s, i + d.length, d, memo);
      if (r) { flush(); out.push({t: MK[d], c: r[0]}); i = r[1]; hit = true; break; }
    }
    if (hit) continue;
    txt += c; i++;
  }
  if (stop) return null;
  flush(); return [out, i];
}
const mdNodes = t => mdParse(String(t ?? ''))[0];
const nodesHtml = (ns, edit) => ns.map(n => n.t === 'x' ? esc(n.v) : n.t === 'l' ? (h => edit ? h.replace(/^<(a|span) /, '<$1 contenteditable="false" ') : h)(linkHTML(n.k, n.id)) : `<${n.t}>${nodesHtml(n.c, edit)}</${n.t}>`).join('');
const mdInline = (t, edit) => nodesHtml(mdNodes(t), edit);
const nodesPlain = ns => ns.map(n => n.t === 'x' ? n.v : n.t === 'l' ? '[' + (linkInfo(n.k, n.id)?.label || '⚠ enlace roto') + ']' : nodesPlain(n.c)).join('');
const mdPlain = t => String(t ?? '').split('\n').map(l => nodesPlain(mdNodes(l))).join('\n');   // sin marcas (exportar a texto)
const noteRuns = (s, sz) => {   // marcas de nota → runs de Word (orden del esquema: b, i, strike, sz, u)
  const run = (ns, f) => ns.map(n => n.t === 'x' || n.t === 'l' ? (t => `<w:r><w:rPr>${f.b ? '<w:b/>' : ''}${f.i ? '<w:i/>' : ''}${f.s ? '<w:strike/>' : ''}${sz ? `<w:sz w:val="${sz}"/>` : ''}${f.u ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`)(n.t === 'x' ? n.v : nodesPlain([n]))
    : run(n.c, {...f, [{strong: 'b', em: 'i', s: 's', u: 'u'}[n.t]]: 1})).join('');
  return run(mdNodes(s), {});
};
function md(text) {   // se escapa todo el HTML antes de aplicar el formato; la nota se guarda siempre como texto plano
  const out = []; let list = null, para = [];
  const fl = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
  const fp = () => { if (para.length) { out.push(`<p>${para.join('<br>')}</p>`); para = []; } };
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const b = /^\s*[-•]\s+(.*)$/.exec(line), n = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (b || n) { fp(); const tag = b ? 'ul' : 'ol'; if (list && list.tag !== tag) fl(); (list ??= {tag, items: []}).items.push(mdInline((b || n)[1])); }
    else if (!line.trim()) { fl(); fp(); }
    else { fl(); para.push(mdInline(line)); }
  }
  fl(); fp();
  return out.join('');
}
/* ---- Editor de notas (contenteditable): texto con marcas ⇄ DOM ---- */
function mdEdit(text) {   // una línea del texto = un <div> (o un <li>), para que ida y vuelta no cambie nada
  const out = []; let list = null;
  const fl = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const b = /^\s*[-•]\s+(.*)$/.exec(line), n = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (b || n) { const tag = b ? 'ul' : 'ol'; if (list && list.tag !== tag) fl(); (list ??= {tag, items: []}).items.push(mdInline((b || n)[1], 1) || '<br>'); }
    else { fl(); out.push(`<div>${mdInline(line, 1) || '<br>'}</div>`); }
  }
  fl(); return out.join('') || '<div><br></div>';
}
const escMd = t => t.replace(/\u200b/g, '').replace(/\u00a0/g, ' ').replace(/\\(?=[*_~\\[])/g, '\\\\').replace(/\*/g, '\\*').replace(/__/g, '\\_\\_').replace(/~~/g, '\\~\\~').replace(/\[\[/g, '\\[[');
function serInline(el) {
  let o = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { o += escMd(n.data); continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName;
    if (tg === 'BR') { if (n.nextSibling) o += '\n'; continue; }
    if (n.dataset?.t && n.dataset?.id && /^(A|SPAN)$/.test(tg)) { o += `[[${n.dataset.t}:${n.dataset.id}]]`; continue; }
    const inner = serInline(n), css = n.style || {};
    const mk = /^(STRONG|B)$/.test(tg) || /^(bold|[6-9]00)$/.test(css.fontWeight) ? '**' : /^(EM|I)$/.test(tg) || css.fontStyle === 'italic' ? '*'
      : /^(S|STRIKE|DEL)$/.test(tg) || /line-through/.test(css.textDecoration || css.textDecorationLine) ? '~~' : tg === 'U' || /underline/.test(css.textDecoration || css.textDecorationLine) ? '__' : '';
    if (!mk) { o += inner; continue; }
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner); o += m[2] ? m[1] + mk + m[2] + mk + m[3] : inner;   // los espacios de los bordes quedan fuera de la marca
  }
  return o;
}
function serEd(root) {   // DOM del editor → texto con marcas
  const out = [], BLK = /^(DIV|P|UL|OL|LI|H[1-6]|BLOCKQUOTE|PRE)$/, lines = el => serInline(el).split('\n');
  const walk = par => {
    let run = []; const flush = () => { if (run.length) { const d = document.createElement('div'); run.forEach(x => d.appendChild(x.cloneNode(true))); out.push(...lines(d)); run = []; } };
    for (const n of par.childNodes) {
      if (n.nodeType === 1 && BLK.test(n.tagName)) { flush();
        if (/^(UL|OL)$/.test(n.tagName)) [...n.children].forEach((li, k) => out.push(...lines(li).map((l, j) => j ? l : (n.tagName === 'UL' ? '- ' : (k + 1) + '. ') + l)));
        else if (n.querySelector('div,ul,ol,p')) walk(n); else out.push(...lines(n)); }
      else run.push(n);
    }
    flush();
  };
  walk(root); while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.join('\n');
}
const setNoteVal = (key, v) => { if (key === 'rpgen') return; if (key === 'gen') D.general = v; else { const n = D.notes.find(x => x.id === key); if (n) n.content = v; } };
// 'rpgen': las notas generales editadas en la ficha del panel (js/panel.js), que se guardan al terminar, sin borrador
const edP = key => key === 'rpgen' ? db.papers.find(p => p.id === RP.id) : D;   // el paper de la nota que se escribe
const edEl = key => document.getElementById('ed_' + key);
const ED_RANGE = {};   // última selección de cada editor (para insertar plantillas y enlaces tras abrir un menú o ventana)
document.addEventListener('selectionchange', () => { const s = getSelection(); if (!s.rangeCount) return;
  const el = (s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode)?.closest?.('.ned'); if (el) ED_RANGE[el.dataset.key] = s.getRangeAt(0).cloneRange(); });
function edFocus(key) {
  const el = edEl(key); if (!el) return null; const r = ED_RANGE[key], s = getSelection();
  if (!(s.rangeCount && el.contains(s.anchorNode))) { el.focus(); if (r && el.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); } }
  return el;
}
function edSync(el) { setNoteVal(el.dataset.key, serEd(el)); }
function edCmd(key, cmd) { const el = edFocus(key); if (!el) return; document.execCommand('styleWithCSS', false, false); document.execCommand(cmd); edSync(el); }
function edInsert(key, text, link) { const el = edFocus(key); if (!el) return; document.execCommand('insertHTML', false, link ? mdInline(text, 1) + '\u200b' : mdEdit(text)); edSync(el); }
const MK_RX = {'**': /(^|[^\w\\*])\*\*([^\s*](?:[^*]*?[^\s*])?)\*\*$/, '__': /(^|[^\w\\_])__([^\s_](?:[^_]*?[^\s_])?)__$/, '~~': /(^|[^\\~])~~([^\s~](?:[^~]*?[^\s~])?)~~$/, '*': /(^|[^\w\\*])\*([^\s*](?:[^*]*?[^\s*])?)\*$/};
function edAuto(ch) {   // como en WhatsApp: al cerrar una marca el texto toma el formato; «- » o «1. » al empezar línea crea una lista
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return; const nd = s.anchorNode; if (nd.nodeType !== 3 || nd.parentElement.closest('a.nl')) return;
  const off = s.anchorOffset, txt = nd.data.slice(0, off);
  if (ch === ' ') {
    const blk = nd.parentElement.closest('div,li'); if (!blk || blk.tagName === 'LI' || blk.classList.contains('ned')) return;
    const r = document.createRange(); r.setStart(blk, 0); r.setEnd(nd, off); const pre = r.toString().replace(/\u00a0/g, ' ');
    if (/^(?:[-•]|\d+\.) $/.test(pre)) { r.deleteContents(); document.execCommand(/^\d/.test(pre) ? 'insertOrderedList' : 'insertUnorderedList'); }
    return;
  }
  for (const d of MK_ORDER) {
    const m = MK_RX[d].exec(txt); if (!m) continue;
    const start = m.index + m[1].length, r = document.createRange(); r.setStart(nd, start); r.setEnd(nd, off); r.deleteContents();
    const el = document.createElement(MK[d]); el.textContent = m[2]; r.insertNode(el);
    const z = document.createTextNode('\u200b'); el.after(z);
    const c = document.createRange(); c.setStart(z, 1); c.collapse(true); s.removeAllRanges(); s.addRange(c); return;
  }
}
for (const box of [$('#dlg'), $('#rpIn')]) {   // el editor y la ficha del panel derecho
box.addEventListener('input', e => { const el = e.target.closest?.('.ned'); if (!el) return;
  if (e.inputType === 'insertText' && e.data && '*_~ '.includes(e.data)) edAuto(e.data); edSync(el); });
box.addEventListener('paste', e => { const el = e.target.closest?.('.ned'); if (!el) return; e.preventDefault();
  const t = e.clipboardData.getData('text/plain'); document.execCommand('insertHTML', false, /\n/.test(t) ? mdEdit(t) : mdInline(t, 1)); edSync(el); });
['copy', 'cut'].forEach(ev => box.addEventListener(ev, e => {   // al copiar, el texto lleva las marcas; el HTML, el formato
  const el = e.target.closest?.('.ned'), s = getSelection(); if (!el || !s.rangeCount || s.isCollapsed) return;
  const w = document.createElement('div'); w.appendChild(s.getRangeAt(0).cloneContents());
  e.clipboardData.setData('text/plain', serEd(w)); e.clipboardData.setData('text/html', w.innerHTML); e.preventDefault();
  if (ev === 'cut') { document.execCommand('delete'); edSync(el); } }));
}
const edBox = (key, text) => `<div class="nbox" data-key="${key}">
  <div class="fmtw ${fmtPinned || FMT_OPEN.has(key) ? 'open' : ''}" data-id="${key}" data-onmousedown="event.preventDefault()"><button class="fmth" title="Mostrar u ocultar la barra de formato" data-onclick="toggleFmt('${key}')">Aa</button><div class="fmtc"><div class="fmt">
    <button title="Negrita (${db.settings.shortcuts.bold})" data-onclick="edCmd('${key}','bold')"><b>N</b></button><button title="Cursiva (${db.settings.shortcuts.italic})" data-onclick="edCmd('${key}','italic')"><i>K</i></button><button title="Tachado" data-onclick="edCmd('${key}','strikeThrough')"><s>T</s></button><button title="Subrayado" data-onclick="edCmd('${key}','underline')"><u>S</u></button>
    <button title="Lista con viñetas" data-onclick="edCmd('${key}','insertUnorderedList')">•</button><button title="Lista numerada" data-onclick="edCmd('${key}','insertOrderedList')">1.</button><button data-onclick="tplMenu(event,'${key}')">Plantilla ▾</button><button title="Insertar enlace a un paper o a una nota" data-onclick="lkOpen('${key}')">🔗</button>
    <button class="pin ${fmtPinned ? 'on' : ''}" title="Chincheta: mantiene la barra desplegada en todas las notas" data-onclick="togglePin()">📌</button></div></div></div><div class="ned md" id="ed_${key}" data-key="${key}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${key === 'gen' || key === 'rpgen' ? 'Notas generales' : 'Texto de la nota'}">${mdEdit(text)}</div></div>`;

let fmtPinned = false;   // chincheta: barras desplegadas en TODAS las notas (valor inicial: Configuración)
const FMT_OPEN = new Set();   // notas cuya barra se desplegó una a una, sin chincheta
function paintFmt() {   // cambia solo las clases, sin redibujar la ventana, para que la animación se vea
  document.querySelectorAll('#dlg .fmtw, #rpIn .fmtw').forEach(el => el.classList.toggle('open', fmtPinned || FMT_OPEN.has(el.dataset.id)));
  document.querySelectorAll('#dlg .pin, #rpIn .fmt .pin').forEach(b => b.classList.toggle('on', fmtPinned));
}
function toggleFmt(id) { if (fmtPinned) return; FMT_OPEN.has(id) ? FMT_OPEN.delete(id) : FMT_OPEN.add(id); paintFmt(); }
function togglePin() { fmtPinned = !fmtPinned; paintFmt(); }
function setFmtDefault(v) { setCfg('fmtOpen', v); fmtPinned = v; paintFmt(); }
const ALL_FOLD = new Set();   // bloques plegados en «Ver todo»
let CITE_SEL = '';   // estilo de cita mostrado en «Ver todo»
const mainSty = () => STYLES[db.settings.mainStyle] ? db.settings.mainStyle : 'apa';   // estilo de cita principal (Configuración); si se borró un estilo propio, APA
const citeSel = () => STYLES[CITE_SEL] ? CITE_SEL : mainSty();
const ALWAYS_F = ['url', 'venue', 'doi', 'accessed'];   // campos de «Datos» que salen en todos los tipos (los demás, según shows)
const PROBE_V = {url: 'https://ejemplo.org/a', doi: '10.1234/abc', accessed: '2024-05-06', pubDate: '2020-03-04', dateEnd: '2020-03-06', status: 'online', editors: ['Gómez, Luis'], translators: ['Sanz, Leo'], thesisType: THESIS[0], pages: '11-22', volume: '7', issue: '3', edition: '2.ª', place: 'Madrid', conferenceDates: '1-3 de junio'};
function relFields(p, st = mainSty()) {   // campos que el estilo usa para el tipo de p: se prueba la cita vaciando cada uno en un paper completo y rellenándolo en uno mínimo
  const S = STYLES[st], F = [...ALWAYS_F, ...STR_F, 'editors', 'translators'].filter(k => k !== 'origYear' && (ALWAYS_F.includes(k) || shows(k, p.type)));   // el año original sale en todos los estilos: se queda en «Mostrar todos los campos» salvo que tenga datos
  const val = k => PROBE_V[k] ?? 'Zq' + k, nil = k => k === 'editors' || k === 'translators' ? [] : '';
  const cite = x => { try { return (S.fn(x, ex()) || '') + JSON.stringify(S.inText?.(x, ex(), '') || []); } catch { return ''; } };   // también la cita en el texto (abreviaturas)
  const min = {...p, cites: {}, linkMode: 'auto', hideAccessed: false, authorType: 'auto', title: 'Título de prueba', authors: ['Pérez, Ana'], year: 2020, ...Object.fromEntries(F.map(k => [k, nil(k)]))};
  const full = {...min, ...Object.fromEntries(F.map(k => [k, val(k)]))}, c0 = cite(min), c1 = cite(full);
  const R = new Set(F.filter(k => cite({...full, [k]: nil(k)}) !== c1 || cite({...min, [k]: val(k)}) !== c0 || (k === 'dateEnd' && cite({...min, pubDate: '2020-03-04', dateEnd: '2020-03-06'}) !== cite({...min, pubDate: '2020-03-04'}))));
  return R.size ? R : new Set(F);   // si el estilo no da cita para este tipo, se ve todo
}
const CITE_OPEN = new Set();   // secciones de estilos abiertas en la pestaña Cita
let CITE_ALL = false, DATA_ALL = false;   // «Ver todos los estilos» puntual (con «solo el principal») y Datos desplegado (se recuerda en la sesión)
let CITE_TA = '';   // última cita con el foco: la barra de formato de la pestaña Cita actúa sobre ella
/* Cada cita se edita ya con su formato (cursiva y negrita reales) y se guarda con las marcas de siempre: *cursiva*, **negrita**, \* literal. */
const ceHtml = t => citeHtml(t).replace(/\n/g, '<br>');
function ceVal(el) {   // DOM del cuadro de cita → texto con marcas
  const run = (n, f) => [...n.childNodes].map(c => { if (c.nodeType === 3) return c.data.replace(/\u00a0/g, ' ').replace(/\*/g, '\\*'); if (c.nodeType !== 1) return '';
    if (c.tagName === 'BR') return c.nextSibling ? '\n' : ''; const st = c.style || {}, blk = /^(DIV|P)$/.test(c.tagName) && c.previousSibling ? '\n' : '';
    const b = /^(B|STRONG)$/.test(c.tagName) || /^(bold|[6-9]00)$/.test(st.fontWeight), i = /^(I|EM)$/.test(c.tagName) || st.fontStyle === 'italic';
    const nf = {b: f.b || b, i: f.i || i}, inner = run(c, nf), mk = (b && !f.b ? '**' : '') + (i && !f.i ? '*' : ''), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    return blk + (mk && m[2] ? m[1] + mk + m[2] + [...mk].reverse().join('') + m[3] : inner); }).join('');   // los espacios de los bordes quedan fuera de la marca
  return run(el, {});
}
const citeRaw = k => { const e = document.getElementById('c_' + k); return e ? ceVal(e) : D.cites[k] ?? STYLES[k].fn(D); };
const citeBar = () => { const o = ex(), sel = (k, opts, tt) => `<select title="${tt}" data-onchange="citeOpt('${k}',this.value)">${Object.entries(opts).map(([v, t]) => `<option value="${v}" ${v === o[k] ? 'selected' : ''}>${t}</option>`).join('')}</select>`;   // una línea; idioma y fecha, plegados
  const LG = {es: 'Español', en: 'English'}, DF = dfOpts();
  return `<div class="cbar" data-onmousedown="noBtnFocus(event)"><div class="cbg"><button data-onclick="citeCmd('italic')" title="Cursiva en lo seleccionado de la cita (${esc(db.settings.shortcuts.italic)})" ><i>K</i> Cursiva</button><button data-onclick="citeCmd('bold')" title="Negrita en lo seleccionado de la cita"><b>N</b> Negrita</button></div>
    <details class="cbopt" ${CFG_OPEN.has('citeopt') ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'citeopt',this.open)"><summary>Opciones <span class="cbsum">${LG[o.lang] || ''} · fecha ${DF_NAME[o.dateFmt] || ''}</span></summary><div class="cbg"><span class="cbt">Idioma</span>${sel('lang', {es: 'Español (y, En, consultado)', en: 'English (&, In, cited)'}, 'Idioma de los conectores de la cita')}<span class="cbt">Fecha de consulta</span>${sel('dateFmt', DF, 'Cómo se escribe la fecha de consulta (el «[consultado el …]» de las páginas web)')}</div></details>
    </div>`; };
document.addEventListener('focusin', e => { if (e.target.classList?.contains('ced')) CITE_TA = e.target.id; });
document.addEventListener('paste', e => { const el = e.target.closest?.('.ced'); if (!el) return;   // se pega como texto, sin el formato de otra página
  e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); });
function citeCmd(cmd) {   // Cursiva o negrita en la cita con el foco (o en la primera)
  const el = document.getElementById(CITE_TA) || $('#dlg .ced'); if (!el) return;
  if (!el.contains(getSelection().anchorNode)) el.focus();
  document.execCommand('styleWithCSS', false, false); document.execCommand(cmd); el.dispatchEvent(new Event('input'));
}
/* ---- «Detalles»: lo que se puede poner, quitar o cambiar en cada estilo (STY_OPT, en js/citas.js). El mismo desplegable en la pestaña Cita (debajo de cada estilo),
   en Exportar › Más opciones y en Configuración; los cambios valen para toda la biblioteca y también para Word. w: dónde está ('cite', 'ex' o 'cfg') ---- */
const detN = (st, o = ex()) => styOptsOf(st, o).filter(x => so({ppChap: true, ...o}, x.k) !== detDef(x)).length;   // cuántas se han cambiado
const detDef = x => x.k === 'ppChap' ? true : x.t === 'b' ? false : x.t === 't' ? true : Object.keys(x.t)[0];
function detRows(st, w, variants = true) {
  const o = ex(), A = styOptsOf(st, o), V = variants && styVar(st), n = detN(st, o), own = A.filter(x => !x.k.startsWith('opt')), gen = A.filter(x => x.k.startsWith('opt'));
  const row = x => typeof x.t === 'string' ? `<label class="detr"><input type="checkbox" ${so({ppChap: true, ...o}, x.k) ? 'checked' : ''} data-onchange="detSet('${x.k}',this.checked,'${w}')"><span class="ckt">${x.l}${x.h ? hlpB(x.h) : ''}</span>${x.h ? hlpT(x.h) : ''}</label>`
    : `<label class="detr dets"><span>${x.l}</span><select data-onchange="detSet('${x.k}',this.value,'${w}')">${Object.entries(x.t).map(([v, t]) => `<option value="${v}" ${v === so(o, x.k) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  return `<div class="det">${V ? `<label class="detr dets"><span>Variante</span><select data-onchange="detVar(this.value,'${w}')">${Object.entries(V[1]).map(([k, t]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}${own.map(row).join('')}${gen.length ? `<div class="deth">En todos los estilos</div>${gen.map(row).join('')}` : ''}
    <div class="row detf"><button class="sm" ${n ? '' : 'disabled'} data-onclick="detReset('${st}','${w}')">↺ Volver a lo de serie</button><small>Se aplica a todas las citas de este estilo, también en Word.</small></div></div>`; }
const detSum = st => { const n = detN(st); return n ? (n === 1 ? '1 cambio' : `${n} cambios`) : 'como viene de serie'; };
const detUI = (st, w) => `<details class="cs cdet" ${CFG_OPEN.has('det_' + w) ? 'open' : ''} data-ontoggle="setHas(CFG_OPEN,'det_${w}',this.open)"><summary>🎛 Detalles de ${esc(styName(st))} <small class="exsum">${detSum(st)}</small></summary><div class="csb">${detRows(st, w)}</div></details>`;
function detDone(w) { foldSnap(); dirty = true; touch(); if (w === 'ex') { exUI(); drawEx(); } else if (w === 'cfg') drawCfg(); else drawD(); }
function detSet(k, v, w) { const x = STY_OK.get(k); if (!x) return; ex()[k] = v; detDone(w); }
function detVar(v, w) { if (!STYLES[v]) return; if (w === 'ex') return exSet('style', v); if (w === 'cite' && citeSel() !== mainSty()) CITE_SEL = v; else setMainStyle(v); w === 'cfg' ? drawCfg() : drawD(); }
function detReset(st, w) { const o = ex(); for (const x of styOptsOf(st, o)) o[x.k] = detDef(x); detDone(w); }
const DET_OPEN = new Set();   // estilos con los detalles abiertos en la pestaña Cita
function detTog(k) { setHas(DET_OPEN, k, !DET_OPEN.has(k)); drawD(); }
function citeOpt(k, v) { CFG_OPEN.add('citeopt'); ex()[k] = v; foldSnap(); dirty = true; touch(); drawD(); }   // mismo ajuste que en Exportar (sin pasos de deshacer)
const tplText = (t, p = D) => t.text.replace(/\{fecha\}/g, new Date().toLocaleDateString(uiLoc())).replace(/\{paper\}/g, p?.title || '');
function tplMenu(e, key) {
  ctxShow(e, '<div class="ctxh">Insertar plantilla</div>' + (db.settings.templates.map(t => `<button data-onclick="tplInsert('${key}','${t.id}')">${esc(t.name)}</button>`).join('') || '<div class="ctxh">No hay plantillas (créalas en Configuración)</div>'));
}
function tplInsert(key, id) { const t = db.settings.templates.find(x => x.id === id); ctxClose(); if (t) edInsert(key, tplText(t, edP(key))); }
/* v40.61: la sección de una nota nueva es la del paper (si está en varias, la elegida en la barra; si no, la primera). Si es una subsección,
   la nota puede marcar también sus secciones superiores (n.also) y sale en ellas. Y cada nota puede llevar etiquetas propias (n.tags, textos) */
const noteSecDef = p => { const S = (p?.sectionIds || []).filter(secById); return S.find(id => F.secs.has(id)) || S[0] || ''; };
const noteAlso = n => { const A = secAnc(n.sectionId || ''); return (n.also || []).filter(id => A.includes(id)); };
const noteSecs = n => n.gen ? [] : [n.sectionId, ...noteAlso(n)].filter(Boolean);
const noteInSecs = (n, S) => noteSecs(n).some(id => S.has(id));
const ntagsOf = n => Array.isArray(n?.tags) ? n.tags : [];
function ntagsAll(extra) {   // las etiquetas de notas del proyecto (y las del borrador abierto), por orden alfabético
  const m = new Map(); for (const L of [db.papers.map(p => p.notes), extra || []]) for (const ns of L) for (const n of ns || []) for (const t of ntagsOf(n)) if (!m.has(norm(t))) m.set(norm(t), t);
  return [...m.values()].sort((a, b) => COLL.compare(a, b));
}
const NT_C = ['#6a4fb3', '#00796b', '#b35c00', '#2457c5', '#ad1457', '#5d7a00', '#00838f', '#8d6e63'];
const ntagColor = t => { let h = 0; for (const c of norm(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return NT_C[h % NT_C.length]; };
const ntagChip = (t, on, click, n) => chip({name: '#' + t, color: ntagColor(t)}, on, click, 0, '', n).replace('class="chip', 'class="chip ntag');
const ntagsShow = () => !!db.settings.ntagsInTags;   // ¿las etiquetas de notas salen también en el filtro de etiquetas de la barra?
function ntagsShowSet(v) { setCfg('ntagsInTags', !!v); if (!v) F.ntags.clear(); render(); if ($('#cfg')?.open) drawCfg(); }
function ntagFx(j) { const t = [...F.ntags][j]; if (t != null) ntagF(t); }
function ntagF(t) { F.ntags.has(t) ? F.ntags.delete(t) : F.ntags.add(t); render(); }
const hasNtag = (p, t) => p.notes.some(n => ntagsOf(n).some(x => norm(x) === norm(t)));
function addNote(tid, sid) { const t = tid && db.settings.templates.find(x => x.id === tid); D.notes.push({id: uid(), sectionId: sid || noteSecDef(D) || sec1() || db.sections[0].id, content: t ? tplText(t) : ''}); drawD(); }
const NOTE_FOLD = new Set();   // notas plegadas en la ficha (se recuerdan)
function addNotePick(e) {   // «+ Añadir nota»: en la sección del paper; si está en varias (y no hay una elegida en la barra), o en ninguna, pregunta
  if (db.sections.length < 2) return addNote();
  const S = (D.sectionIds || []).filter(secById), sel = S.find(id => F.secs.has(id));
  if (sel || S.length === 1) return addNote('', sel || S[0]);
  const own = S.length ? '<div class="ctxh">Secciones del paper</div>' + S.map(id => `<button data-onclick="ctxClose();addNote('','${id}')"><span class="ndot" style="background:${esc(secById(id).color || '#888')}"></span> ${esc(secPath(id))}</button>`).join('') + '<hr><div class="ctxh">Otra sección</div>' : '<div class="ctxh">¿En qué sección?</div>';
  ctxShow(e, own + secBtns(id => `ctxClose();addNote('','${id}')`));
}
function noteAlsoT(i, id) { const n = D.notes[i]; if (!n) return; const L = noteAlso(n); n.also = L.includes(id) ? L.filter(x => x !== id) : [...L, id]; if (!n.also.length) delete n.also; drawD(); }
function noteMenu(e, i) {
  const n = D.notes[i]; if (!n) return; const A = secAnc(n.sectionId || ''), al = noteAlso(n);
  ctxShow(e, '<div class="ctxh">Mover a la sección</div>' + secBtns(id => `ctxClose();noteSec(${i},'${id}')`, id => id === n.sectionId)
    + (A.length ? '<hr><div class="ctxh">También en las secciones de arriba</div>' + A.map(id => `<button data-onclick="ctxClose();noteAlsoT(${i},'${id}')">${tick(al.includes(id))}<span class="ndot" style="background:${esc(secById(id)?.color || '#888')}"></span> ${esc(secName(id))}</button>`).join('') : '')
    + `<hr><button data-onclick="ntagMenu(event,${i})">🏷 Etiquetas de la nota…</button>` + `<hr><button data-onclick="ctxClose();copyAsCite('note',${i})" title="Con la cita del paper en el formato de Configuración → Citas">❝ Copiar como cita</button><button class="danger" data-onclick="ctxClose();noteDelU(${i})">🗑 Quitar esta nota</button>`);
}
let NTM = {x: 0, y: 0};   // dónde estaba el menú de etiquetas de la nota (vuelve a salir ahí tras cada cambio)
function ntagMenu(e, i) {   // etiquetas de una nota: las que ya hay en el proyecto (marcar o quitar) y una nueva
  NTM = {x: e.clientX, y: e.clientY}; const n = D.notes[i]; if (!n) return; const has = t => ntagsOf(n).some(x => norm(x) === norm(t)), all = ntagsAll([D.notes]);
  ctxShow(e, `<div class="ctxh">Etiquetas de la nota</div><div class="ntagin"><input id="ntQ" maxlength="40" placeholder="Nueva etiqueta y Enter" aria-label="Nueva etiqueta de la nota" data-onkeydown="ntagKey(event,${i})"></div>`
    + (all.length ? `<div class="ntagl">${all.map(t => `<button data-t="${esc(t)}" data-onclick="ntagT(${i},this.dataset.t)">${tick(has(t))}<span class="ndot" style="background:${ntagColor(t)}"></span> ${esc(t)}</button>`).join('')}</div>` : '<div class="ctxh">Aún no hay etiquetas de notas.</div>')
    + `<hr><small class="ctxh">Son solo de las notas: ${ntagsShow() ? 'también salen en Etiquetas de la barra.' : 'no salen en las etiquetas de los papers.'}</small><button data-onclick="ctxClose();ntagsShowSet(${!ntagsShow()})">${tick(ntagsShow())}Mostrarlas en las etiquetas de la barra</button>`);
  setTimeout(() => $('#ntQ')?.focus(), 0);
}
function ntagT(i, t, keep) {   // poner o quitar una etiqueta de la nota
  const n = D.notes[i]; t = String(t || '').replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!n || !t) return;
  const L = ntagsOf(n), j = L.findIndex(x => norm(x) === norm(t)); n.tags = j < 0 ? [...L, t] : L.filter((x, k) => k !== j); if (!n.tags.length) delete n.tags;
  drawD(); if (!keep) setTimeout(() => ntagMenu({clientX: NTM.x, clientY: NTM.y, preventDefault() {}, stopPropagation() {}}, i), 0);   // drawD rehace la ficha (y el menú, que va dentro)
}
function ntagKey(e, i) { if (e.key !== 'Enter') return; e.preventDefault(); const v = e.target.value; e.target.value = ''; ntagT(i, v); }
function noteDelU(i) { const n = D.notes[i]; if (!n) return; D.notes.splice(i, 1); drawD(); toast('Nota quitada (se borra al guardar el paper).', [{t: 'Deshacer', fn: () => { D.notes.splice(Math.min(i, D.notes.length), 0, n); drawD(); }}], 6000); }
function addNoteMenu(e) {
  ctxShow(e, '<div class="ctxh">Nueva nota con plantilla</div>' + (db.settings.templates.map(t => `<button data-onclick="ctxClose();addNote('${t.id}')">${esc(t.name)}</button>`).join('') || '<div class="ctxh">No hay plantillas (créalas en Configuración)</div>'));
}
const tplUI = () => `<div class="sct"><small>({fecha} y {paper} se sustituyen al insertar)</small>${db.settings.templates.map(t => `<div class="tplr"><div class="row" style="flex-wrap:nowrap"><input style="flex:1;min-width:0" value="${esc(t.name)}" data-oninput="setTpl('${t.id}','name',this.value)"><button title="Borrar" data-onclick="delTpl('${t.id}')">✕</button></div><textarea rows="3" data-oninput="setTpl('${t.id}','text',this.value)">${esc(t.text)}</textarea></div>`).join('')}<div class="row"><button data-onclick="addTpl()">+ Nueva plantilla</button><button data-onclick="resetTpl()">Restablecer las de serie</button></div></div>`;
function setTpl(id, k, v) { const t = db.settings.templates.find(x => x.id === id); if (t) { t[k] = v; markDirty(); } }
function addTpl() { db.settings.templates.push({id: uid(), name: 'Nueva plantilla', text: ''}); markDirty(); drawCfg(); }
async function delTpl(id) { if (!await askOk('¿Borrar esta plantilla?', {ok: 'Borrar', danger: 1})) return; db.settings.templates = db.settings.templates.filter(x => x.id !== id); markDirty(); drawCfg(); }
async function resetTpl() { if (!await askOk('Se restablecerán las plantillas de serie y se perderán las que hayas creado o modificado. ¿Continuar?', {ok: 'Restablecer plantillas', danger: true})) return; db.settings.templates = TPL_DEF.map(t => ({...t})); markDirty(); drawCfg(); }

/* ===== Enlaces entre notas ([[p:id]] = paper, [[n:id]] = nota) ===== */
const LINK_RX = /\[\[([pn]):([\w-]+)\]\]/g;
function linkInfo(t, id) {   // destino del enlace; null si ya no existe
  if (t === 'p') { const p = db.papers.find(x => x.id === id); return p && {label: shortTxt(p.alias || p.title), pid: p.id}; }
  for (const p of db.papers) { const n = p.notes.find(x => x.id === id); if (n) return {label: `${secName(n.sectionId)} · ${shortTxt(n.content.replace(/\[\[[^\]]*\]\]|[*]/g, '').trim()).slice(0, 30)}`, pid: p.id}; }
  return null;
}
const linkHTML = (t, id) => { const i = linkInfo(t, id); return i ? `<a class="nl" data-t="${t}" data-id="${id}" data-p="${i.pid}">${esc(i.label)}</a>` : `<span class="nl broken" data-t="${t}" data-id="${id}">⚠ enlace roto</span>`; };
const plainLinks = s => s.replace(LINK_RX, (_, t, id) => '[' + (linkInfo(t, id)?.label || '⚠ enlace roto') + ']');
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.nl[data-id]'); if (!a) return;
  e.preventDefault(); if (a.closest('#dlg')) return;   // en la edición no se navega: así no se pierde el borrador
  ['nv', 'sv', 'rv', 'rvt', 'ex'].forEach(d => { const el = $('#' + d); if (el.open) el.close(); });
  if (a.dataset.t === 'p') openPaper(a.dataset.id); else showNotes(a.dataset.p, a.dataset.id);
});
function showNotes(id, hl) {   // visor de notas de un paper (clic derecho en «Notas» o enlace a una nota)
  const p = db.papers.find(x => x.id === id); if (!p) return;
  $('#nv').innerHTML = `<div class="dh"><h2>${esc(p.alias || p.title)}</h2><div class="dbtn"><button data-onclick="$('#nv').close()">Cerrar ✕</button></div></div>${notesHTML(p, hl)}<div class="row" style="margin-top:12px"><button data-onclick="$('#nv').close()">Cerrar</button></div>`;
  if (!$('#nv').open) $('#nv').showModal();
  $('#nv .hl')?.scrollIntoView({block: 'center'});
}
function viewNotes(e, id) { e.preventDefault(); showNotes(id); }
let LK = {key: '', pid: ''};
function lkOpen(key) { LK = {key, pid: ''}; lkDraw(); $('#lk').showModal(); $('#lkQ')?.focus(); }
function lkDraw() {
  const p = LK.pid && db.papers.find(x => x.id === LK.pid);
  if (!p) { $('#lk').innerHTML = `<h2>Insertar enlace</h2><input id="lkQ" placeholder="Buscar un paper por título, autor o año…" data-oninput="lkSearch()" style="width:100%"><div id="lkR"></div><div class="row" style="margin-top:12px"><button data-onclick="$('#lk').close()">Cancelar</button></div>`; lkSearch(); return; }
  $('#lk').innerHTML = `<h2>${esc(shortTxt(p.alias || p.title))}</h2><button class="pri lkr" data-onclick="lkInsert('[[p:${p.id}]]')">🔗 Enlazar al paper</button><div class="ctxh">…o a una de sus notas:</div>${p.notes.filter(n => n.content.trim()).map(n => `<button class="lkr" data-onclick="lkInsert('[[n:${n.id}]]')"><b>${esc(secName(n.sectionId))}</b> · ${esc(shortTxt(n.content.replace(LINK_RX, '')).slice(0, 60))}</button>`).join('') || '<small>Este paper no tiene notas.</small>'}<div class="row" style="margin-top:12px"><button data-onclick="put(LK,'pid','',lkDraw)">← Volver</button><button data-onclick="$('#lk').close()">Cancelar</button></div>`;
}
function lkSearch() {
  const q = norm($('#lkQ').value), L = db.papers.filter(p => p.id !== edP(LK.key)?.id && (!q || norm([p.title, p.alias, p.year, ...p.authors].join(' ')).includes(q))).slice(0, 10);
  $('#lkR').innerHTML = L.map(p => `<button class="lkr" data-onclick="put(LK,'pid','${p.id}',lkDraw)">${esc(shortTxt(p.alias || p.title))} <small>${esc((p.authors[0] || '') + (p.year ? ' · ' + p.year : ''))}</small></button>`).join('') || '<small>Sin resultados.</small>';
}
/* ===== v0.40.84: la pestaña «Notas» del editor: una barra para buscar en las notas del paper, filtrar por sección y plegar o desplegar todo
   (sin redibujar: lo escrito y el cursor se quedan como están). Las notas «Anotaciones del PDF» se ven como lista de citas con su página
   (que abre el PDF en ella); «✎ Editar» pasa a su texto. «Aa» solo se ve al pasar el ratón o al escribir en la nota. ===== */
const NT = {q: '', sec: '', id: ''}, NT_ED = new Set();
const ntAnn = n => /^annpdf\d/.test(n.id || '') || /^Anotaciones del (PDF|EPUB)\b/.test(String(n.content || '').trim());
/* v0.40.88: de dónde sale cada nota: «📄 Del PDF» (las anotaciones traídas del PDF o EPUB) o «✍ Tuya» (escrita en la pestaña Notas) */
const ntSrc = n => ntAnn(n) ? `<small class="nsrc nsrc-pdf" title="Traída del ${/^Anotaciones del EPUB/.test(String(n.content || '').trim()) ? 'EPUB' : 'PDF'}: 🖍 subrayados, 💬 notas puestas en él y ▭ zonas o trazos">📄 Del ${/^Anotaciones del EPUB/.test(String(n.content || '').trim()) ? 'EPUB' : 'PDF'}</small>` : `<small class="nsrc" title="Nota escrita por ti en la pestaña Notas">✍ Tuya</small>`;
function ntBar() {
  if (D?.id !== NT.id) { NT.id = D?.id; NT.q = ''; NT.sec = ''; }   // otro paper: la búsqueda empieza de cero
  if (!D || !D.notes.length && !String(D.general || '').trim()) return '';
  const S = [...new Set(D.notes.map(n => n.sectionId || ''))]; if (NT.sec && !S.includes(NT.sec)) NT.sec = '';
  return `<div class="ntbar"><input type="search" class="ntq" value="${esc(NT.q)}" placeholder="Buscar en las notas…" aria-label="Buscar en las notas de este paper" data-oninput="ntFilt(this.value)">`
    + (S.length > 1 ? `<select class="ntsec" aria-label="Sección" data-onchange="ntSec(this.value)"><option value="">Todas las secciones</option>${S.map(id => `<option value="${esc(id)}" ${NT.sec === id ? 'selected' : ''}>${esc(id ? secPath(id) || secName(id) : 'Sin sección')}</option>`).join('')}</select>` : '')
    + (D.notes.length > 1 ? `<button class="sm" data-onclick="ntFoldAll(true)" title="Plegar todas las notas" aria-label="Plegar todas las notas">▸</button><button class="sm" data-onclick="ntFoldAll(false)" title="Desplegar todas las notas" aria-label="Desplegar todas las notas">▾</button>` : '')
    + `<small class="ntn" aria-live="polite"></small></div>`;
}
function ntFilt(v) { NT.q = v; ntApply(); }
function ntSec(v) { NT.sec = v; ntApply(); }
function ntApply() {   // muestra solo las notas que coinciden (texto y sección); las que coinciden y estaban plegadas se abren
  const d = $('#dlg'); if (!d?.open && !d?.innerHTML || tab !== 'notes') return; const q = norm(NT.q).trim(); let k = 0, all = 0;
  d.querySelectorAll('details.nfold[data-nid]').forEach(el => { const n = D.notes.find(x => x.id === el.dataset.nid); all++;
    const ok = (!NT.sec || el.dataset.sec === NT.sec) && (!q || norm(String(n?.content || '') + ' ' + ntagsOf(n).join(' ')).includes(q)); el.hidden = !ok; if (ok) { k++; if (q && !el.open) el.open = true; } });
  const g = d.querySelector('.nbox[data-key="gen"]'), gb = g?.previousElementSibling?.matches?.('h2.grp') ? g.previousElementSibling : null;
  const gok = !NT.sec && (!q || norm(D.general || '').includes(q)); if (g && (q || NT.sec)) { g.hidden = !gok; if (gb) gb.hidden = !gok; } else if (g) { g.hidden = false; if (gb) gb.hidden = false; }
  const m = d.querySelector('.ntbar .ntn'); if (m) m.textContent = q || NT.sec ? `${k} de ${all}` : '';
}
function ntFoldAll(on) { const d = $('#dlg'); d.querySelectorAll('details.nfold[data-nid]').forEach(el => { el.open = !on; setHas(NOTE_FOLD, el.dataset.nid, on); }); }
function ntEdit(id) { setHas(NT_ED, id, !NT_ED.has(id)); const el = $(`#dlg details.nfold[data-nid="${CSS.escape(id)}"]`); if (!el) return;
  const on = NT_ED.has(id), n = D.notes.find(x => x.id === id); el.classList.toggle('nedit', on); el.open = true;
  const b = el.querySelector('.ntedb'); if (b) { b.textContent = on ? '👁 Ver' : '✎ Editar'; b.title = on ? 'Volver a ver las citas, con sus páginas' : 'Editar el texto de esta nota'; }
  if (on) el.querySelector('.ned')?.focus(); else { const v = el.querySelector('.nview'); if (v && n) v.innerHTML = svMd(D, n); } }
function ntPg(id, n, pg) {   // p. N de una cita en el editor: en el visor que ya está abierto (editor al lado del PDF), en el panel o como siempre
  const d = $('#dlg');
  if (VW.open && VW.src?.kind === 'paper' && VW.src.id === id && VW.src.n === n) { if (rpVwOn()) { rpGo('vw'); rpShow(); } else if (d.classList.contains('vwdock') && !d.classList.contains('rpdock') && typeof vwNotesHide === 'function') vwNotesHide(); return vwGo(pg - 1); }
  if (d.open && !d.classList.contains('vwdock')) return pdfOpen(id, n, null, pg - 1);
  svPg(id, n, pg);
}
function lkInsert(code) { $('#lk').close(); edInsert(LK.key, code, true); }
/* ===== Vista de notas (📄): por sección, etiqueta del paper, etiqueta de la nota, lectura o solo la lista actual; agrupadas por paper, sección, etiqueta, lectura o año.
   v40.61: también se abre dentro del panel derecho (SV.dock: «Abrir todas las notas» de la ficha vacía) ===== */
let SV = {sec: '', q: '', order: 'list', ptag: '', ntag: '', read: '', kind: '', list: false, group: 'paper', dock: false, fo: false, dens: 'full'};
function orderBy(L, ord) {
  const key = p => sortKeyOf(p, ex().particles), cmp = (a, b) => COLL.compare(key(a), key(b)), yr = p => +p.year || 0;
  if (ord === 'new') return [...L].sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')) || cmp(a, b));   // v0.40.82: los añadidos hace poco, primero
  return ord === 'alpha' ? [...L].sort((a, b) => cmp(a, b) || yr(a) - yr(b)) : ord === 'year' ? [...L].sort((a, b) => yr(a) - yr(b) || cmp(a, b)) : ord === 'yearD' ? [...L].sort((a, b) => yr(b) - yr(a) || cmp(a, b)) : sortList(L);
}
const svSS = () => SV.sec ? new Set(secSub() ? secDesc(SV.sec) : [SV.sec]) : null;   // v40.59: con sus subsecciones
function svData() {   // papers con notas que cumplen los filtros (de la sección elegida, también las marcadas en ella como sección de arriba; o de todas más la general)
  const q = norm(SV.q), rows = [], SS = svSS(), nt = norm(SV.ntag);
  if (SV.ptag && !tagById(SV.ptag)) SV.ptag = ''; if (SV.read && !READ[SV.read]) SV.read = '';
  for (const p of orderBy(SV.list ? visible() : db.papers, SV.order)) {
    if (SV.ptag && !p.tagIds.includes(SV.ptag) || SV.read && p.reading !== SV.read) continue;
    const ns = pNotes(p).filter(n => (!SV.kind || (SV.kind === 'pdf') === ntAnn(n)) && (!SS || noteInSecs(n, SS)) && (!nt || ntagsOf(n).some(t => norm(t) === nt)) && (!q || norm([n.content, p.title, p.alias, ...p.authors, ...ntagsOf(n)].join(' ')).includes(q)));
    if (ns.length) rows.push({p, ns});
  }
  return rows;
}
/* v0.40.82: las notas se agrupan por paper, sección, etiqueta del paper, etiqueta de la nota, estado de lectura o año. Fuera de «por paper», una nota
   sale en cada grupo al que pertenece (una sección de arriba, varias etiquetas…); dentro de cada grupo, en el orden de los papers elegido. */
const SV_G = {paper: 'Por paper', sec: 'Por sección', ptag: 'Por etiqueta del paper', ntag: 'Por etiqueta de la nota', read: 'Por estado de lectura', year: 'Por año'};
const SV_O = {list: 'Como en la lista', alpha: 'Alfabético', year: 'Por año (antiguos primero)', yearD: 'Por año (recientes primero)', new: 'Añadidos hace poco'};
const SV_GT = {sec: 'por sección', ptag: 'por etiqueta del paper', ntag: 'por etiqueta de la nota', read: 'por estado de lectura', year: 'por año'};
function svGroups() {
  const all = svData().flatMap(({p, ns}) => ns.map(n => ({p, n}))), G = [], g = SV.group, add = (s, it) => { if (it.length) G.push({s, it}); }, none = name => ({name, color: '#888888'});
  if (g === 'sec') { const SS = svSS();
    for (const {s} of secTreeV(0)) { if (SS && !SS.has(s.id)) continue; add(s, all.filter(x => !x.n.gen && noteSecs(x.n).includes(s.id))); }
    add(GEN_N, all.filter(x => x.n.gen)); add(none('Sin sección'), all.filter(x => !x.n.gen && !secById(x.n.sectionId))); }
  else if (g === 'ptag') { for (const t of db.tags) add({name: t.name, color: t.color}, all.filter(x => x.p.tagIds.includes(t.id))); add(none('Sin etiqueta'), all.filter(x => !x.p.tagIds.some(id => tagById(id)))); }
  else if (g === 'ntag') { for (const t of ntagsAll()) add({name: '#' + t, color: ntagColor(t)}, all.filter(x => ntagsOf(x.n).some(y => norm(y) === norm(t)))); add(none('Sin etiqueta de nota'), all.filter(x => !ntagsOf(x.n).length)); }
  else if (g === 'read') for (const [k, v] of Object.entries(READ)) add({name: v, color: READ_C[k]}, all.filter(x => (x.p.reading in READ ? x.p.reading : 'por_leer') === k));
  else if (g === 'year') { const yv = y => parseInt(y) || -1, Y = [...new Set(all.map(x => String(x.p.year || '').trim()))].sort((a, b) => yv(b) - yv(a) || b.localeCompare(a));
    for (const y of Y) add(y ? {name: y, color: '#888888'} : none('Sin año'), all.filter(x => String(x.p.year || '').trim() === y)); }
  return G;
}
const svGName = s => s.id ? secPath(s.id) : s.name;
const svTitle = () => 'Notas' + (SV.sec ? ' – ' + (secPath(SV.sec) || secName(SV.sec)) : '') + (SV.group === 'paper' || SV.sec && SV.group === 'sec' ? '' : ' ' + SV_GT[SV.group]);
const svAuth = p => p.authors.join('; ') + (p.year ? ' (' + p.year + ')' : '');
const svHost = () => SV.dock ? $('#rpSv') : $('#sv');
function svOpen(sec, e) {
  if (e) e.preventDefault(); SV.sec = sec || '';
  if (SV.dock && rpSvOn()) return svDraw();
  SV.dock = false; svDraw(); if (!$('#sv').open) $('#sv').showModal();
}
function svClose() { if (SV.dock) rpSvEnd(); else $('#sv').close(); }
$('#sv').addEventListener('close', () => { if (!$('#sv').open) { SV.fo = false; SV_IO?.disconnect(); $('#sv').innerHTML = ''; } });   // v0.43: cerrada, no deja miles de elementos en la página
function svQSet(v) { SV.q = v; clearTimeout(SV.qT); SV.qT = setTimeout(svBody, 140); }   // v0.43: busca al parar de escribir, no en cada letra
function svListSet(v) { SV.list = !!v; svSet(); }
function svSet() { uiSoon(); svDraw(); }   // lo elegido se recuerda (app.js → uiState): agrupación, orden, filtros y cómo se muestran
/* v0.40.83: arriba, una sola fila: buscar · Filtros (n) · Ver ▾ · Exportar ▾. Los filtros se despliegan con su botón y los activos salen como
   chips con ✕; la cabecera y el buscador se quedan fijos y en el panel hay una sola barra de desplazamiento.
   v0.52: cada desplegable lleva su nombre dentro (sin etiqueta encima), el recuento va en la cabecera y los filtros empiezan siempre plegados. */
const SV_KIND = {mine: '✍ Escritas por mí', pdf: '📄 Traídas del PDF'};
const svNF = () => [SV.sec, SV.ptag, SV.ntag, SV.read, SV.kind, SV.list].filter(Boolean).length;
function svFo() { SV.fo = !SV.fo; svSet(); if (SV.fo) svHost()?.querySelector('.svf select')?.focus(); }
function svUnset(k) { if (k === 'all') { SV.sec = SV.ptag = SV.ntag = SV.read = SV.kind = ''; SV.list = false; } else SV[k] = k === 'list' ? false : ''; svSet(); }
function svActive() {   // los filtros puestos, como chips que se quitan con un clic (con los filtros desplegados ya se ven en ellos: solo «Quitar todos»)
  const c = (k, t, col) => `<button class="svx" data-onclick="svUnset('${k}')" title="Quitar este filtro">${col ? `<span class="ndot" style="background:${esc(col)}"></span>` : ''}${esc(t)} <span aria-hidden="true">✕</span></button>`;
  const L = [SV.sec && c('sec', secPath(SV.sec) || secName(SV.sec), secById(SV.sec)?.color), SV.ptag && c('ptag', tagById(SV.ptag)?.name || '', tagById(SV.ptag)?.color),
    SV.ntag && c('ntag', '#' + SV.ntag, ntagColor(SV.ntag)), SV.read && c('read', READ[SV.read], READ_C[SV.read]), SV.kind && c('kind', SV_KIND[SV.kind]), SV.list && c('list', 'Solo la lista actual')].filter(Boolean);
  return (SV.fo ? '' : L.join('')) + (L.length > 1 ? `<button class="svx svx0" data-onclick="svUnset('all')">Quitar todos</button>` : '');
}
function svDraw() {
  const h = svHost(); if (!h) return; if (!SV_G[SV.group]) SV.group = 'paper'; if (!SV_O[SV.order]) SV.order = 'list';
  const opt = (k, v, cur) => `<option value="${esc(k)}" ${cur === k ? 'selected' : ''}>${esc(v)}</option>`, nts = ntagsAll();
  if (SV.ntag && !nts.some(t => norm(t) === norm(SV.ntag))) SV.ntag = ''; if (SV.sec && !secById(SV.sec)) SV.sec = '';
  if (SV.ptag && !tagById(SV.ptag)) SV.ptag = ''; if (SV.read && !READ[SV.read]) SV.read = ''; if (!SV_KIND[SV.kind]) SV.kind = '';
  const nf = svNF(), q = h.querySelector('#svQ'), foc = q && document.activeElement === q;
  h.innerHTML = `<div class="svtop"><div class="svhd"><h2 title="${esc(svTitle())}">${esc(svTitle())}</h2><small id="svMsg" aria-live="polite"></small>${SV.dock ? `<button class="sm" data-onclick="svPop()" title="Abrir en una ventana grande" aria-label="Abrir en una ventana grande">⤢</button>` : ''}<button class="sm" data-onclick="svClose()" title="${SV.dock ? 'Cerrar y volver a la ficha' : 'Cerrar'}" aria-label="Cerrar">✕</button></div>
    <div class="svbar"><input type="search" id="svQ" class="svq" value="${esc(SV.q)}" placeholder="Buscar en las notas…" aria-label="Buscar en las notas, el título, el autor o las etiquetas" data-oninput="svQSet(this.value)">
      <button class="sm svfb${SV.fo ? ' on' : ''}${nf ? ' act' : ''}" aria-expanded="${!!SV.fo}" data-onclick="svFo()" title="${SV.fo ? 'Ocultar los filtros' : 'Mostrar los filtros: sección, etiquetas, lectura, tipo de nota o solo la lista actual'}">Filtros${nf ? ` <b>${nf}</b>` : ''} <span aria-hidden="true">${SV.fo ? '▴' : '▾'}</span></button>
      <button class="sm" data-onclick="svViewMenu(event)" title="Cómo se agrupan, ordenan y muestran las notas">Ver ▾</button>
      <button class="sm" data-onclick="svExpMenu(event)" title="Copiar o guardar estas notas" aria-label="Exportar"><span class="svxl">Exportar</span> ▾</button></div>
    ${SV.fo ? `<div class="svf">
      <label title="Sección"><select class="${SV.sec ? 'on' : ''}" aria-label="Sección" data-onchange="put(SV,'sec',this.value,svSet)">${opt('', 'Sección', SV.sec)}${secOpts(SV.sec)}</select></label>
      <label title="Etiqueta del paper"><select class="${SV.ptag ? 'on' : ''}" aria-label="Etiqueta del paper" data-onchange="put(SV,'ptag',this.value,svSet)">${opt('', 'Etiqueta del paper', SV.ptag)}${db.tags.map(t => opt(t.id, t.name, SV.ptag)).join('')}</select></label>
      <label title="Etiqueta de la nota"><select class="${SV.ntag ? 'on' : ''}" aria-label="Etiqueta de la nota" data-onchange="put(SV,'ntag',this.value,svSet)" ${nts.length ? '' : 'disabled title="Aún no hay etiquetas de notas: se ponen con 🏷 en cada nota"'}>${opt('', 'Etiqueta de la nota', SV.ntag)}${nts.map(t => opt(t, '#' + t, SV.ntag)).join('')}</select></label>
      <label title="Lectura"><select class="${SV.read ? 'on' : ''}" aria-label="Lectura" data-onchange="put(SV,'read',this.value,svSet)">${opt('', 'Lectura', SV.read)}${Object.entries(READ).map(([k, v]) => opt(k, v, SV.read)).join('')}</select></label>
      <label title="Tipo de nota"><select class="${SV.kind ? 'on' : ''}" aria-label="Tipo de nota" data-onchange="put(SV,'kind',this.value,svSet)">${opt('', 'Tipo de nota', SV.kind)}${Object.entries(SV_KIND).map(([k, v]) => opt(k, v, SV.kind)).join('')}</select></label>
      <label class="svsw" title="Solo los papers que se ven en la lista, con la búsqueda y los filtros de la barra"><input type="checkbox" ${SV.list ? 'checked' : ''} data-onchange="svListSet(this.checked)"> Solo la lista actual</label></div>` : ''}
    <div class="svact">${svActive()}</div></div>
    <div id="svB" class="${SV.dens === 'short' ? 'svcmp' : ''}"></div>`;
  if (foc) { const n = h.querySelector('#svQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  svBody();
}
function svViewMenu(e) {   // Ver ▾: agrupar, orden, cómo se muestran y plegar o desplegar todo
  const o = (k, v, cur, f) => `<button data-onclick="ctxClose();put(SV,'${f}','${k}',svSet)">${tick(cur === k)}${esc(v)}</button>`;
  ctxShow(e, `<div class="ctxh">Agrupar</div>${Object.entries(SV_G).map(([k, v]) => o(k, v, SV.group, 'group')).join('')}<hr><div class="ctxh">Orden de los papers</div>${Object.entries(SV_O).map(([k, v]) => o(k, v, SV.order, 'order')).join('')}`
    + `<hr><div class="ctxh">Mostrar</div>${o('full', 'Las notas enteras', SV.dens === 'short' ? 'short' : 'full', 'dens')}${o('short', 'Solo el principio de cada nota', SV.dens === 'short' ? 'short' : 'full', 'dens')}`
    + `<hr><button data-onclick="ctxClose();svFoldAll(true)">▸ Plegar todo</button><button data-onclick="ctxClose();svFoldAll(false)">▾ Desplegar todo</button>`);
}
function svExpMenu(e) {
  ctxShow(e, `<div class="ctxh">Lo que se ve, con su agrupación</div><button data-onclick="ctxClose();svCopy()">Copiar (Markdown)</button><button data-onclick="ctxClose();svCopyRich()">Copiar con formato (para Word o Docs)</button><button data-onclick="ctxClose();svSave()">Guardar .md</button><hr><button data-onclick="ctxClose();rvtOpen('${SV.list ? 'vis' : 'all'}')">▦ Tabla de revisión…</button>`);
}
/* v0.40.83: cada paper o grupo se pliega (▸); cada nota lleva arriba sus chips y, al pasar el ratón, ✎ editar y 📋 copiar; las citas del PDF
   «…» (p. N) salen como lista y su página abre el PDF en ella; lo buscado se resalta. «Solo el principio»: dos líneas por nota (un clic la abre). */
SV.shut = new Set();
function svTw(k) {
  setHas(SV.shut, k, !SV.shut.has(k)); const el = svHost()?.querySelector(`#svB [data-k="${CSS.escape(k)}"]`); if (!el) return;
  const on = SV.shut.has(k), pb = el.querySelector('.svpb'), g = SVG_L.find(x => x.k === k); el.classList.toggle('shut', on); el.querySelector('.svtw')?.setAttribute('aria-expanded', !on);
  if (!on && g && g.at < g.N.length && g !== SVG_L[SV_AT]) { svAdd(pb, g, g.N.length); svMarkQ(pb); }   // sus notas se pintan al desplegarlo
}
function svFoldAll(on) { SV.shut.clear(); if (on) SVG_L.forEach(g => SV.shut.add(g.k)); svBody(); }
const svPdfN = (p, n) => { const m = /^annpdf(\d)/.exec(n.id || ''), L = pdfsOf(p).filter(k => !isEpub(p[pdfF(k)].name)); return m && L.includes(+m[1]) ? +m[1] : L[0] || 0; };
const SV_QL = /^\s*«([\s\S]+)»\s*\((?:[^()]*?,\s*)?(p\.|cap\.)\s*(\d+)\)\s*$/;   // «cita» (p. 4) o «cita» (Autor, 2020, p. 4)
const SV_REF = /^\s*\((?:[^()]*?,\s*)?(p\.|cap\.)\s*(\d+)\)\s*$/;   // (p. 4) sola: una nota puesta en el PDF (o una zona o un trazo), sin texto subrayado
const SV_MDH = /^\s*- \*\*(p\.|cap\.)\s*(\d+)\*\* · (Nota|Zona|Trazo a mano|Subrayado) \(([^)]*)\)\s*$/;   // lo mismo, en el formato Markdown
/* v0.40.88: en las «Anotaciones del PDF» se distingue cada cosa: 🖍 subrayado (con su texto y, si lo tiene, 💬 su comentario), 💬 nota puesta
   en el PDF (su texto), ▭ zona y ✎ trazo a mano. En las notas escritas por ti, las citas «…» (p. N) siguen saliendo como lista, sin iconos. */
const SV_K = {hl: ['🖍', 'Subrayado del PDF'], nt: ['💬', 'Nota puesta en el PDF'], zn: ['▭', 'Zona o trazo marcado en el PDF'], ink: ['✎', 'Trazo a mano en el PDF']};
function svMd(p, n) {   // el texto de la nota: las citas y anotaciones del PDF van como lista; lo demás, como siempre
  const L = String(n.content || '').split(/\r?\n/), pn = svPdfN(p, n), an = ntAnn(n), out = []; let buf = [], qs = [], md1 = false, gap = false;
  const pgB = (cap, pg, q) => { const fp = pn && !an ? annFilePg(p[pdfF(pn)]?.ann || [], pg, q) : +pg; return cap === 'cap.' ? `<small>cap. ${pg}</small>` : pn ? `<button class="svpg" data-onclick="${p === D ? 'ntPg' : 'svPg'}('${p.id}',${pn},${fp})" title="Abrir el PDF en la página ${fp}">p. ${pg}</button>` : `<small>p. ${pg}</small>`; };
  const li = it => { const m = it.m.filter(x => x.trim()), k = !an ? '' : it.k === 'nt' && !m.length ? 'zn' : it.k, [ic, ti] = SV_K[k] || [];   // (p. N) sin texto: una zona o un trazo
    const body = it.q != null ? `<span class="svqt">${mdInline(it.q)}</span>` : k === 'nt' && m.length ? `<span class="svqt">${mdInline(m.shift())}</span>` : `<span class="svqe">${esc(ti || '')}</span>`;
    return `<li${k ? ` class="svk svk-${k}"` : ''}>${ic ? `<span class="svki" title="${esc(ti)}" aria-label="${esc(ti)}">${ic}</span>` : ''}${body} ${pgB(it.cap, it.pg, it.q)}${m.map(x => `<div class="svqm">${k === 'hl' ? '<span class="svki" aria-hidden="true">💬</span>' : ''}${mdInline(x.trim())}</div>`).join('')}</li>`; };
  const fb = () => { if (buf.length) out.push(md(buf.join('\n'))); buf = []; }, fq = () => { if (qs.length) out.push(`<ul class="svqs${an ? ' svqa' : ''}">${qs.map(li).join('')}</ul>`); qs = []; md1 = gap = false; };
  L.forEach((line, i) => {
    const h = i === 0 && /^Anotaciones del (PDF|EPUB)( «.*»)?$/.exec(line.trim()); if (h) { out.push(`<div class="svah">${esc(line.trim())}</div>`); return; }
    let m = SV_QL.exec(line);
    if (m) { fb(); if (md1) fq(); gap = false; qs.push({k: 'hl', q: m[1], cap: m[2], pg: m[3], m: []}); return; }
    if (an && (m = SV_MDH.exec(line))) { fb(); if (!md1) fq(); md1 = true; qs.push({k: {Nota: 'nt', Zona: 'zn', 'Trazo a mano': 'ink'}[m[3]] || 'hl', cap: m[1], pg: m[2], m: []}); return; }
    if (an && !md1 && (m = SV_REF.exec(line))) { fb(); gap = false; qs.push({k: 'nt', cap: m[1], pg: m[2], m: []}); return; }
    if (!line.trim()) { if (qs.length && !md1) { gap = true; return; } if (md1) fq(); buf.push(line); return; }
    const it = qs[qs.length - 1];
    if (md1 && /^\s{2}/.test(line)) { const t = line.trim(); if (t.startsWith('> ') && it.q == null) it.q = t.slice(2); else it.m.push(t); return; }   // Markdown: «  > texto» y el comentario, con sangría
    if (it && !md1 && !gap && !/^\s*«/.test(line)) { it.m.push(line); return; }   // el comentario de esa cita o el texto de esa nota
    fq(); buf.push(line);
  });
  fb(); fq(); return out.join('');
}
function svPg(id, n, pg) {   // p. N de una cita: el PDF en esa página (en el panel si se puede; si no, como siempre)
  if (!SV.dock && $('#sv').open) $('#sv').close();
  if (rpVwOn() && VW.src?.kind === 'paper' && VW.src.id === id && VW.src.n === n && typeof vwGo === 'function') { rpGo('vw'); rpShow(); return vwGo(pg - 1); }
  if (rpCan()) { VW.pgNext = pg; return rpPdf(id, n); }
  pdfOpen(id, n, null, pg - 1);
}
function svEdit(pid, nid) {   // ✎ de una nota: el editor de ese paper, en esa nota
  if (!db.papers.some(p => p.id === pid)) return;
  const go = () => { const f = $(`#dlg details.nfold[data-nid="${CSS.escape(nid)}"]`); if (f) { NT.q = ''; NT.sec = ''; const q = $('#dlg .ntq'); if (q) q.value = ''; ntApply(); f.open = true; if (f.classList.contains('nann') && !f.classList.contains('nedit')) ntEdit(nid); }   // las «Anotaciones del PDF», en su texto
    const b = $(`#dlg .nbox[data-key="${CSS.escape(nid)}"]`); if (!b) return; b.scrollIntoView({block: 'center'}); b.querySelector('.ned')?.focus(); };
  if (SV.dock || rpCan()) { if (!SV.dock) $('#sv').close(); rpNotes(pid); setTimeout(go, 60); return; }
  $('#sv').close(); openPaper(pid, false, 'notes'); setTimeout(go, 60);
}
async function svCopyN(pid, nid) {
  const p = db.papers.find(x => x.id === pid), n = p && pNotes(p).find(x => x.id === nid); if (!n) return;
  toast((await copyText(`${plainLinks(n.content.trim())}\n\n— ${p.alias || p.title} (${svAuth(p)})`)) ? 'Nota copiada.' : 'No se pudo copiar.', [], 2000);
}
function svMarkQ(root) {   // resalta lo buscado (sin distinguir mayúsculas ni tildes)
  const q = norm(SV.q).trim(); if (!q || !root) return;
  const W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: t => t.parentElement.closest('.svnx, .svpt2') && !t.parentElement.closest('mark') ? 1 : 2}), T = [];
  while (W.nextNode()) T.push(W.currentNode);
  for (const t of T) {
    const v = t.nodeValue, flat = [...v].map(c => norm(c) || c).join('');   // norm por letra: mismos índices que el texto
    if (flat.length !== v.length) continue; let i = flat.indexOf(q); if (i < 0) continue;
    const fr = document.createDocumentFragment(); let at = 0;
    while (i >= 0) { fr.append(v.slice(at, i)); const m = document.createElement('mark'); m.textContent = v.slice(i, i + q.length); fr.append(m); at = i + q.length; i = flat.indexOf(q, at); }
    fr.append(v.slice(at)); t.replaceWith(fr);
  }
}
document.addEventListener('click', e => {   // «Solo el principio»: un clic en una nota la abre entera (y otro la vuelve a recoger)
  const x = e.target.closest?.('#svB.svcmp .svnx'); if (!x || e.target.closest('a,button') || String(getSelection?.() || '').trim()) return; x.classList.toggle('open');
});
const svNoteChips = n => n.gen ? '' : noteAlso(n).map(id => `<small class="nalso" title="También en «${esc(secPath(id))}»">+ ${esc(secName(id))}</small>`).join('') + ntagsOf(n).map(t => ntagChip(t, 1)).join('');
const svSecChip = n => chip(n.gen ? GEN_N : secById(n.sectionId) || {name: 'Sin sección', color: '#888888'}, 1);
const svNote = (p, n, pre) => `<div class="nt svn${ntAnn(n) ? ' svnpdf' : ''}"><div class="svnm">${pre || ''}${ntSrc(n)}${svNoteChips(n)}<span class="svna"><button class="sm" data-onclick="svEdit('${p.id}','${n.id}')" title="Editar esta nota" aria-label="Editar esta nota">✎</button><button class="sm" data-onclick="svCopyN('${p.id}','${n.id}')" title="Copiar esta nota" aria-label="Copiar esta nota">📋</button></span></div><div class="ntx md svnx" translate="no">${svMd(p, n)}</div></div>`;
const svHead = (k, inner, cnt) => `<h3 class="svph"><button class="svtw" data-onclick="svTw('${esc(k)}')" aria-expanded="${!SV.shut.has(k)}" aria-label="Plegar o desplegar">▾</button>${inner} <small class="svc">${cnt}</small></h3>`;
/* v0.43: las notas se pintan por partes (SV_N de golpe y las demás al acercarse al final): con cientos de notas, pintarlas todas costaba segundos
   en el móvil al abrir la vista y en cada búsqueda. SVG_L: los grupos o papers {k, head, cls, N: [cada nota, sin pintar], at: cuántas van}; SV_AT: por cuál va. */
let SVG_L = [], SV_AT = 0;
const SV_N = 40;
const svAdd = (pb, g, n) => pb.insertAdjacentHTML('beforeend', g.N.slice(g.at, g.at = Math.min(g.N.length, g.at + n)).map(f => f()).join(''));
function svMore(b, n = SV_N) {   // la siguiente parte; un grupo plegado solo lleva su cabecera
  b.querySelector(':scope > .svmore')?.remove(); const from = b.children.length;
  while (n > 0 && SV_AT < SVG_L.length) {
    const g = SVG_L[SV_AT], shut = SV.shut.has(g.k);
    if (!g.on) { g.on = true; b.insertAdjacentHTML('beforeend', `<div class="svp${g.cls}${shut ? ' shut' : ''}" data-k="${esc(g.k)}">${g.head}<div class="svpb"></div></div>`); }
    if (shut) { SV_AT++; n--; continue; }
    const pb = b.lastElementChild.querySelector('.svpb'), at = g.at; svAdd(pb, g, n); n -= Math.max(1, g.at - at); if (g.at >= g.N.length) SV_AT++;
  }
  for (const el of [...b.children].slice(Math.max(0, from - 1))) svMarkQ(el);
  if (SV_AT < SVG_L.length) { b.insertAdjacentHTML('beforeend', '<p class="more svmore"><button data-onclick="svMoreGo()">Mostrar más notas</button></p>'); svWatch(b); }
}
function svMoreGo() { const b = svHost()?.querySelector('#svB'); if (b) svMore(b); }
let SV_IO = null;
function svWatch(b) {   // al acercarte al final, la siguiente parte se añade sola
  SV_IO?.disconnect(); const m = b.querySelector('.svmore'); if (!m || !('IntersectionObserver' in window)) return;
  let r = b; while (r && !/auto|scroll/.test(getComputedStyle(r).overflowY)) r = r.parentElement;
  SV_IO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && m.isConnected) svMore(b); }, {root: r === document.documentElement || r === document.body ? null : r, rootMargin: '600px'}); SV_IO.observe(m);
}
function svBody() {
  clearTimeout(SV.qT); const b = svHost()?.querySelector('#svB'); if (!b) return; const rows = svData();
  SVG_L = (SV.group !== 'paper'
    ? svGroups().map(({s, it}) => { const k = 'g:' + svGName(s).replace(/['"\\]/g, '_'); return {k, cls: ' svs', head: svHead(k, `<span class="ndot" style="background:${esc(s.color || '#888')}"></span> <span class="svgn">${esc(svGName(s))}</span>`, it.length),
      N: it.map(({p, n}) => () => svNote(p, n, `<a class="nl svpt" data-t="p" data-id="${p.id}" translate="no">${esc(shortTxt(p.alias || p.title) || '—')}</a><small class="svau">${esc(svAuth(p))}</small>${SV.group === 'sec' ? '' : svSecChip(n)}`))}; })
    : rows.map(({p, ns}) => { const k = 'p:' + p.id; return {k, cls: '', head: svHead(k, `<a class="nl svpt2" data-t="p" data-id="${p.id}" translate="no">${esc(p.alias || p.title)}</a> <small class="svau">${esc(svAuth(p))}</small>`, ns.length), N: ns.map(n => () => svNote(p, n, SV.sec ? '' : svSecChip(n)))}; }))
    .map(g => ({...g, at: 0}));
  SV_AT = 0; SV_IO?.disconnect(); b.innerHTML = SVG_L.length ? '' : `<p class="empty">${svNF() || SV.q ? 'No hay notas que coincidan.' : 'Aún no hay notas. Se escriben en «📝 Notas» de cada paper.'}</p>`;
  svMore(b);
  const m = svHost().querySelector('#svMsg'), nn = rows.reduce((a, r) => a + r.ns.length, 0); if (m) m.textContent = `${rows.length} ${rows.length === 1 ? 'paper' : 'papers'} · ${nn} ${nn === 1 ? 'nota' : 'notas'}`;
}
const svTagsTxt = n => ntagsOf(n).length ? ' ' + ntagsOf(n).map(t => '#' + t).join(' ') : '';
const svLblG = n => SV.group === 'sec' ? '' : ` [${noteLabel(n)}]`;
const svMarkdown = () => `# ${svTitle()}\n\n` + (SV.group !== 'paper'
  ? svGroups().map(({s, it}) => `## ${svGName(s)}\n\n` + it.map(({p, n}) => `**${p.alias || p.title}** (${svAuth(p)})${svLblG(n)}${svTagsTxt(n)}\n\n${plainLinks(n.content.trim())}`).join('\n\n')).join('\n\n')
  : svData().map(({p, ns}) => `## ${p.alias || p.title}\n*${svAuth(p)}*\n\n` + ns.map(n => (SV.sec ? '' : `**[${noteLabel(n)}]** `) + (svTagsTxt(n) ? svTagsTxt(n).trim() + ' ' : '') + plainLinks(n.content.trim())).join('\n\n')).join('\n\n'));
const svHtml = () => `<div style="font-family:'Times New Roman',serif;font-size:12pt"><h1 style="font-size:16pt">${esc(svTitle())}</h1>${SV.group !== 'paper'
  ? svGroups().map(({s, it}) => `<h2 style="font-size:13pt">${esc(svGName(s))}</h2>${it.map(({p, n}) => `<p style="margin-bottom:0"><b>${esc(p.alias || p.title)}</b> <i>(${esc(svAuth(p))})</i>${esc(svLblG(n) + svTagsTxt(n))}</p><div>${md(n.content)}</div>`).join('')}`).join('')
  : svData().map(({p, ns}) => `<h2 style="font-size:13pt;margin-bottom:0">${esc(p.alias || p.title)}</h2><p style="margin-top:0"><i>${esc(svAuth(p))}</i></p>${ns.map(n => `<div>${SV.sec ? '' : `<b>[${esc(noteLabel(n))}]</b>`}${esc(svTagsTxt(n))} ${md(n.content)}</div>`).join('')}`).join('')}</div>`;
async function copyText(text, host) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-9999px'; (host || document.body).appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
}
async function copyRich(html, text, host) {   // HTML + texto: al pegar en Word o Docs conserva el formato
  try { await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([text], {type: 'text/plain'})})]); return true; } catch {}
  const d = document.createElement('div'); d.contentEditable = true; d.style.cssText = 'position:fixed;left:-9999px;top:0'; d.innerHTML = html; host.appendChild(d);
  const r = document.createRange(); r.selectNodeContents(d); const g = getSelection(); g.removeAllRanges(); g.addRange(r); const ok = document.execCommand('copy'); g.removeAllRanges(); d.remove(); return ok;
}
async function saveText(text, name, mime, ext, label) {
  try { if (FSA) { const h = await showSaveFilePicker({suggestedName: name, types: [{description: label, accept: {[mime]: ['.' + ext]}}]}); await writeTo(h, text); } else download(text, name, mime); }
  catch (e) { if (e.name !== 'AbortError') say('Error al guardar: ' + e.message); }
}
async function svCopy() { const h = svHost(); h.querySelector('#svMsg').textContent = (await copyText(svMarkdown(), h)) ? 'Copiado ✓' : 'No se pudo copiar'; }
async function svCopyRich() { const h = svHost(); h.querySelector('#svMsg').textContent = (await copyRich(svHtml(), svMarkdown(), h)) ? 'Copiado con formato ✓' : 'No se pudo copiar'; }
const svSave = () => saveText(svMarkdown(), 'notas.md', 'text/markdown', 'md', 'Markdown');

'use strict';
/* ===== Copiar como cita (v40.11) =====
   Un subrayado del visor (PDF o EPUB) o una nota del paper se copian listos para pegar en el texto: entre comillas, con la cita en el texto
   del estilo principal y la página (o el capítulo, en un EPUB). Formato en Configuración → Citas (settings.citeFmt):
   · word: con formato (cursivas reales al pegar en Word o Google Docs) y texto sin marcas como respaldo. Con estilos de la familia APA,
     una cita de 40 palabras o más va en bloque, con sangría y sin comillas, y la cita detrás del punto (APA 7, 8.27).
   · tex: «…» \cite[p.~45]{clave} · typst: «…» @clave[p. 45] · md (Pandoc): «…» [@clave, p. 45]. La clave se fija al copiar, como en «Cita».
   Una nota que empieza por «texto» (p. N) (lo que deja «📝 A las notas» del visor) se copia como cita textual con esa página; cualquier otra nota,
   como paráfrasis: el texto sin comillas y la cita detrás.
   Este archivo no se carga al abrir la app: lo carga copyAsCite() (js/lista.js) la primera vez que se usa. */

const CITAR_RX = /^\s*«([\s\S]+?)»\s*\((p|pp|cap)\.\s*([^)]+)\)\s*([\s\S]*)$/;   // nota del visor: «texto» (p. 3) [y el comentario debajo]

function citarCopy(src, i) {
  let a, p, host, loc, txt, quote = true;
  if (src === 'vw') { a = vwAnns().find(x => x.id === VW.pop); p = vwPaper(); host = $('#vw'); if (a) loc = String(a.p + 1); }
  else if (src === 'ep') {
    a = epAnns().find(x => x.id === EP.pop); const s = EP.src; host = $('#ep');
    p = s?.kind === 'paper' ? (D && D.id === s.id && $('#dlg').open ? D : db.papers.find(x => x.id === s.id)) : null; if (a) loc = 'cap. ' + (a.p + 1);
  } else if (src === 'note') {
    const n = D?.notes?.[i]; if (!n) return; p = D; host = $('#dlg');
    const raw = String(n.content || '').replace(/<[^>]*>/g, ' ').trim(), m = CITAR_RX.exec(raw);
    if (m) { txt = m[1]; loc = m[2] === 'cap' ? 'cap. ' + m[3].trim() : m[3].trim(); }
    else { txt = raw; quote = false; }
    if (!txt) return toast('La nota está vacía.', [], 2500);
  }
  if (src !== 'note') { if (!a || !a.t) return; txt = a.t; }
  if (!p) return toast('Este documento no está enlazado a un paper: no hay cita que poner.', [], 3500);
  const fmt = db.settings.citeFmt || 'word', r = citarBuild(p, txt, loc, quote, fmt);
  (fmt === 'word' ? clipHtml(r.html, r.text, host) : clipText(r.text, host))
    .then(() => { const nw = citarMark(p); toast((fmt === 'word' ? 'Copiado como cita: pégalo en Word o Docs.' : `Copiado: ${shortTxt(r.text.replace(/\s+/g, ' '), 70)}`) + (nw ? ' Marcado como citado.' : ''), [], 2500); })
    .catch(() => toast('No se pudo copiar.', [], 2500));
}

function citarMark(p) {   // v40.12: el paper pasa a «citado» (fecha de la primera vez); en la ficha abierta, también en el borrador para que no se pierda al guardar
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

function citarBuild(p, t, loc, quote, fmt) {   // → {html, text}
  const o = ex(), en = o.lang === 'en', q = s => quote ? (en ? `“${s}”` : `«${s}»`) : s;
  t = String(t).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const lc = String(loc || '').trim();
  if (fmt !== 'word') {
    const k = citarKey(p), pg = lc && !/^cap\./.test(lc) ? (/[-–]/.test(lc) ? 'pp. ' : 'p. ') + lc : lc;
    const plain = citeTxt(t);
    const c = fmt === 'tex' ? `\\cite${pg ? `[${pg.replace(/\. /g, '.~')}]` : ''}{${k}}` : fmt === 'typst' ? `@${k}${pg ? `[${pg}]` : ''}` : `[@${k}${pg ? ', ' + pg : ''}]`;
    return {text: `${q(plain)} ${c}`};
  }
  const st = mainSty(), V = STYLES[st].inText(p, o, lc), ci = V[0]?.t || '';
  const apa = /^apa|^derecho/.test(st), words = citeTxt(t).split(/\s+/).length;
  const F = `font-family:'Times New Roman',serif;font-size:12pt`;
  if (/^chicago_nb/.test(st)) {   // notas: el texto y, debajo, la nota para el pie de página
    return {html: `<p style="${F}">${citeHtml(q(t))}</p><p style="${F}"><small>Nota: ${citeHtml(ci)}</small></p>`, text: `${citeTxt(q(t))}\n\nNota: ${citeTxt(ci)}`}; }
  if (apa && quote && words >= 40) {   // cita en bloque (APA): sin comillas, con sangría, la cita detrás del punto final
    const body = /[.!?…]$/.test(t) ? t : t + '.';
    return {html: `<p style="${F};margin-left:1.27cm">${citeHtml(body)} ${citeHtml(ci)}</p>`, text: `${citeTxt(body)} ${citeTxt(ci)}`}; }
  return {html: `<p style="${F}">${citeHtml(q(t))} ${citeHtml(ci)}</p>`, text: `${citeTxt(q(t))} ${citeTxt(ci)}`};
}

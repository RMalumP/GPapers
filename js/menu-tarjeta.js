'use strict';
/* ===== Menú ⋯ de cada tarjeta (v40.80) =====
   Todo lo que se puede hacer con un paper, en un sitio: arriba cuatro accesos (copiar la cita, editar, nueva nota y abrir el PDF, o
   adjuntarlo si no tiene), lectura y estrellas; después notas y documentos (solo si los tiene), copiar, organizar y, al final y en rojo,
   la papelera. La ✕ y los botones de la tarjeta siguen como estaban: el menú no quita nada.
   - En el ordenador sale bajo el botón ⋯, alineado a su derecha. En el móvil, como hoja que sube desde abajo.
   - «Sección» y «Etiquetas» se abren dentro del mismo menú (con «‹ Volver»), así funcionan igual con el dedo.
   - Lectura y estrellas cambian el paper sin cerrar el menú. */
let PM = '';   // id del paper del menú abierto
const pmP = () => db.papers.find(p => p.id === PM);
const pmWho = p => { const a = (p.authors || []).map(x => String(x).split(',')[0].trim()).filter(Boolean); return !a.length ? '' : a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} ${isEn() ? 'and' : 'y'} ${a[1]}` : `${a[0]} et al.`; };
function pmOpen(e, id) {
  const b = e.target.closest?.('button'); PM = id; ctxShow(e, pmHTML()); const m = $('#ctx'); m.classList.add('pm'); m.setAttribute('role', 'menu'); pmPlace(b);
  m.querySelector('button')?.focus({preventScroll: true});
}
function pmPlace(b) {   // bajo el botón y pegado a su derecha; si no cabe debajo, encima (en el móvil lo coloca el CSS)
  const m = $('#ctx'); if (!m || !b || document.documentElement.classList.contains('mv')) return;
  const r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
  m.style.top = (r.bottom + 6 + h <= innerHeight - 8 ? r.bottom + 6 : r.top - 6 - h >= 8 ? r.top - 6 - h : Math.max(8, innerHeight - h - 8)) + 'px';
}
function pmDraw(sub) {   // redibuja el menú abierto (sub: «sec» o «tags», el panel de dentro); después del clic, para que el clic
  setTimeout(() => pmDraw1(sub));   // que lo pide aún esté dentro de #ctx cuando lo mira el aviso que cierra los menús al pulsar fuera
}
function pmDraw1(sub) {
  const m = $('#ctx'); if (!m || m.hidden || !m.classList.contains('pm')) return;
  m.classList.toggle('tpk', sub === 'tags'); m.innerHTML = sub === 'sec' ? pmSecHTML() : sub === 'tags' ? pmTagsHTML() : pmHTML();
  if (sub === 'tags') $('#tpkQ')?.focus();
}
function pmHTML() {
  const p = pmP(); if (!p) return ''; const id = p.id, D = pdfsOf(p), b = (on, ic, t, k, cls) => `<button role="menuitem"${cls ? ` class="${cls}"` : ''} data-onclick="${on}">${ic} <span class="pmt">${t}</span>${k ? `<span class="k">${k}</span>` : ''}</button>`;
  const who = pmWho(p), ty = rpType(p), sub = [who && `<span translate="no">${esc(who)}</span>`, p.year && `<span translate="no">${esc(p.year)}</span>`, ty && `<span>${esc(ty)}</span>`].filter(Boolean).join(' · ');
  const pdf1 = D.length ? `<button data-onclick="ctxClose();pdfOpen('${id}',${D[0]},event)">${isEpub(p[pdfF(D[0])].name) ? '📘' : '📄'}<span>${isEpub(p[pdfF(D[0])].name) ? 'Abrir EPUB' : 'Abrir PDF'}</span></button>`
    : `<button data-onclick="pmAttach('${id}')">📎<span>Adjuntar PDF</span></button>`;
  let h = `<div class="pmh"><b translate="no">${esc(p.alias || p.title || 'Sin título')}</b>${sub ? `<small>${sub}</small>` : ''}</div>`
    + `<div class="pmq"><button data-onclick="copyCardCite('${id}');ctxClose();toast('Cita copiada.',[],1800)">📋<span>Copiar cita</span></button><button data-onclick="ctxClose();openPaper('${id}')">✏️<span>Editar</span></button><button data-onclick="pmNote('${id}')">📝<span>Nueva nota</span></button>${pdf1}</div>`
    + `<div class="pml">Lectura y valoración</div><div class="pmr"><div class="seg" role="group" aria-label="Estado de lectura">${Object.entries(READ).map(([k, t]) => `<button class="${p.reading === k ? 'on' : ''}" aria-pressed="${p.reading === k}" data-onclick="pmRead('${k}')">${t}</button>`).join('')}</div></div>`
    + `<div class="pmr pms" role="group" aria-label="Valoración">${[1, 2, 3, 4, 5].map(i => `<button class="${p.rating >= i ? 'on' : ''}" title="${i} de 5" aria-label="${i} de 5" data-onclick="pmRate(${i})">${p.rating >= i ? '★' : '☆'}</button>`).join('')}<small>${p.rating ? `${p.rating} de 5` : 'Sin valorar'}</small></div>`;
  const nN = p.notes.length + (String(p.general || '').trim() ? 1 : 0);
  if (nN) h += `<div class="pml">Notas · ${nN}</div><div class="pmg">${b(`ctxClose();showNotes('${id}')`, '📒', 'Ver las notas')}${b(`pmCopyNotes('${id}')`, '📋', 'Copiar todas las notas')}</div>`;
  if (D.length) {
    const ann = D.filter(n => annN(p[pdfF(n)]));
    h += `<div class="pml">Documentos · ${D.length}</div><div class="pmg">`
      + D.map(n => { const pf = p[pdfF(n)], a = annN(pf); return `<button role="menuitem" data-onclick="ctxClose();pdfOpen('${id}',${n},event)" title="${esc(pf.name)}">${isEpub(pf.name) ? '📘' : '📄'} <span class="pmt fn" translate="no">${esc(pf.name)}</span>${a ? `<span class="k">${a} anot.</span>` : ''}</button>`; }).join('')
      + (D.length < PDF_N.length ? b(`pmAttach('${id}')`, '📎', 'Adjuntar otro PDF o EPUB…') : '')
      + b(`ctxClose();openPaper('${id}')`, '✎', 'Cambiar o quitar un documento…')
      + (ann.length ? b(`pmCopyAnn('${id}')`, '🖍', 'Copiar subrayados y anotaciones') : '') + '</div>';
  }
  const S = (p.sectionIds || []).map(secById).filter(Boolean), T = p.tagIds.map(tagById).filter(Boolean), more = (L, f) => L.length ? `<span translate="no">${esc(L[0][f])}</span>${L.length > 1 ? ` +${L.length - 1}` : ''} ▸` : '▸';
  h += `<div class="pml">Copiar</div><div class="pmg">${b(`pmCopyBib('${id}')`, '🔤', 'Copiar como BibTeX')}${p.doi || p.url ? b(`pmCopyLink('${id}')`, '🔗', p.doi ? 'Copiar el DOI' : 'Copiar el enlace') : ''}</div>`
    + `<div class="pml">Organizar</div><div class="pmg">${b("pmDraw('sec')", '📁', 'Sección', more(S, 'name'))}${b("pmDraw('tags')", '🏷️', 'Etiquetas', more(T, 'name'))}`
    + b(`ctxClose();psOpen('${id}')`, '📚', 'Copiar o mover a otro proyecto…') + b(`pmTab('${id}','cls')`, '🕸', 'Relaciones con otros papers…')
    + (p.doi || p.title ? b(`pmOA('${id}')`, '🔎', 'Completar datos con OpenAlex') : '') + (p.doi ? b(`ctxClose();window.open('https://doi.org/${encodeURI(p.doi)}','_blank','noopener')`, '🌐', 'Abrir en la web', 'doi.org') : p.url ? b(`pmWeb('${id}')`, '🌐', 'Abrir en la web') : '') + '</div>'
    + `<hr>${b(`ctxClose();delPaper('${id}')`, '🗑️', 'Enviar a la papelera', '', 'del')}`;
  return h;
}
const pmBack = t => `<button class="pmb" data-onclick="pmDraw()">‹ Volver</button><div class="pml">${t}</div>`;
function pmSecHTML() {
  const p = pmP(); if (!p) return '';
  return pmBack('Secciones del paper') + `<div class="pmg">${secTreeV(0, id => p.sectionIds.includes(id)).map(({s, d}) => `<button role="menuitemcheckbox" aria-checked="${p.sectionIds.includes(s.id)}" style="--d:${d}" class="ssub" data-onclick="pmSec('${s.id}')">${tick(p.sectionIds.includes(s.id))}<span class="ndot" style="background:${esc(s.color || '#888')}"></span> <span class="pmt" translate="no">${esc(s.name)}</span></button>`).join('') || '<small class="empty">Aún no hay secciones.</small>'}`
    + `<hr><button data-onclick="ctxClose();openMg('sections')">✎ Gestionar secciones</button></div>`;
}
function pmTagsHTML() { TPK = PM; return pmBack('Etiquetas del paper') + tagPickHTML().replace(/^<div class="ctxh">.*?<\/div>/, ''); }
function pmSet(fn) { const p = pmP(); if (!p || !fn(p)) return; p.modified = new Date().toISOString(); markDirty(); renderPaper(p.id); }
function pmRead(k) { pmSet(p => { if (p.reading === k) return false; logChange(p, `Lectura: ${READ[p.reading]} → ${READ[k]}`); p.reading = k; return true; }); pmDraw(); }
function pmRate(n) { pmSet(p => { const v = p.rating === n ? 0 : n; logChange(p, `Valoración: ${p.rating || '—'} → ${v || '—'}`); p.rating = v; return true; }); pmDraw(); }   // la misma estrella otra vez: sin valorar
function pmSec(sid) {
  pmSet(p => { const i = p.sectionIds.indexOf(sid), n = secById(sid)?.name || '?'; i < 0 ? p.sectionIds.push(sid) : p.sectionIds.splice(i, 1); logChange(p, `Sección ${i < 0 ? 'añadida' : 'quitada'}: ${n}`); return true; });
  render(); pmDraw('sec');   // puede entrar o salir de la lista (secciones elegidas en la barra) y cambian las cuentas
}
async function pmCopy(text, msg) { ctxClose(); await annCopy(text); toast(msg, [], 1800); }
function pmCopyBib(id) { const p = db.papers.find(x => x.id === id); if (p) pmCopy(bibtex([p]), 'BibTeX copiado.'); }
function pmCopyLink(id) { const p = db.papers.find(x => x.id === id); if (p) pmCopy(p.doi ? `https://doi.org/${p.doi}` : p.url, p.doi ? 'DOI copiado.' : 'Enlace copiado.'); }
function pmWeb(id) { const p = db.papers.find(x => x.id === id); ctxClose(); if (p?.url && /^https?:\/\//i.test(p.url)) window.open(p.url, '_blank', 'noopener'); }
const pmPlain = s => { const d = document.createElement('div'); d.innerHTML = String(s || '').replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, '$&\n'); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); };
function pmCopyNotes(id) {
  const p = db.papers.find(x => x.id === id); if (!p) return;
  const t = [String(p.general || '').trim() && 'Notas generales\n' + pmPlain(p.general), ...p.notes.map(n => (secById(n.sectionId)?.name || 'Sin sección') + '\n' + pmPlain(n.content))].filter(Boolean).join('\n\n');
  pmCopy(`${p.alias || p.title}\n\n${t}`, 'Notas copiadas.');
}
function pmCopyAnn(id) {
  const p = db.papers.find(x => x.id === id); if (!p) return;
  const t = pdfsOf(p).filter(n => annN(p[pdfF(n)])).map(n => { const pf = p[pdfF(n)]; return `${pf.name}\n\n` + annText(p, pf.ann, db.settings.annFmt, isEpub(pf.name)); }).join('\n\n');
  pmCopy(t, 'Subrayados y anotaciones copiados.');
}
function pmEdit(id) { ctxClose(); openPaper(id); return $('#dlg').open && D?.id === id; }
function pmTab(id, t) { if (pmEdit(id)) { tab = t; drawD(); } }
function pmNote(id) { if (!pmEdit(id)) return; tab = 'notes'; drawD(); setTimeout(() => { const r = $('#dlg').getBoundingClientRect(); addNotePick({preventDefault() {}, stopPropagation() {}, clientX: r.left + 40, clientY: r.top + 120}); }); }   // si el paper está en varias secciones, pregunta en cuál (después del clic, como pmDraw)
function pmOA(id) { if (pmEdit(id)) oaFill(); }
async function pmAttach(id) {   // elegir un PDF o EPUB y enlazarlo al primer hueco libre (como al soltarlo sobre la tarjeta)
  ctxClose();
  try {
    let file, h;
    if (FSA) { [h] = await showOpenFilePicker({types: PDF_T}); file = await h.getFile(); }
    else file = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = DOC_ACC; i.onchange = () => res(i.files[0] || null); i.oncancel = () => res(null); i.click(); });
    if (file) await docAttach(id, file, h);
  } catch (e) { if (e.name !== 'AbortError') say(e.message); }
}

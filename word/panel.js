'use strict';
/* ===== GPaper para Word: el panel lateral =====
   Archivos del panel, en el orden en que se cargan (word/panel.html; comparten las variables globales):
     panel.js            este: ajustes del documento, todo lo que toca Word (WD), Google y Drive, textos de las citas, insertar y actualizar
     panel-documento.js  pestañas Subrayados, Documento y Exportar (Typst, LaTeX, .bib), ir al PDF, revisar, síntesis, esquema y lo citado a Drive
     panel-citar.js      pestaña Citar, localizador, solo en la bibliografía, @claves, sugerencias al escribir @ y ventana de búsqueda
     panel-ajustes.js    ajustes del panel y arranque
   Panel lateral de Word que lee la biblioteca de GPaper desde la carpeta oculta de Google Drive (el mismo ID de cliente y el mismo
   permiso drive.appdata que la app, servido desde el mismo origen) y usa los mismos archivos de la app (js/modelo.js, js/citas.js,
   js/persistencia.js, js/drive.js): las citas salen idénticas a las de GPaper, con los estilos propios incluidos.
   · Cada cita es un control de contenido de Word con la etiqueta «gp:<id>»; lo que cita (papers, páginas y forma) va en los ajustes
     del propio documento (Office settings, dentro del .docx), así que viaja con él a cualquier ordenador.
   · «Actualizar» vuelve a leer la biblioteca y rehace todas las citas y la bibliografía (control «gp:bib»): autores corregidos en
     GPaper, cambio de estilo, letras 2020a/2020b y la numeración de los estilos numéricos (por orden de primera cita).
   · Ajustes del documento: proyecto, estilo y «actualizar al abrir» (gp_pj, gp_style, gp_auto) y su identificador (gp_doc).
   Todo lo que toca Word pasa por WD (abajo): las pruebas lo sustituyen por un Word falso. */

const GPW = {v: '0.68', docAll: [], docCnt: new Map(), hlCol: '', prevId: '', rev: null, docIds: new Set(), only: '', tok: null, idx: null, files: null, pj: 'main', lib: null, at: '', group: [], hlPid: ''};
/* Idioma del panel (js/i18n.js): el panel se traduce solo, con el diccionario de la app y el suyo (i18n-en.js). Lo tuyo (títulos, citas, nombres de listas) va con NT.
   Lo que se escribe en el documento sigue el idioma de las citas del documento (docOpts().lang), no el del panel. */
const NT = ' translate="no"', sinA = () => isEn() ? 'n.d.' : 's. f.', nt = (x, t = 'span') => `<${t}${NT}>${esc(x)}</${t}>`;
const $$ = s => [...document.querySelectorAll(s)];
let TOAST_T, UNDOW = null;
function toast(msg, ms = 2500, undo) {   // aviso abajo; con «undo», un botón Deshacer mientras se ve
  const b = $('#toastBox'), u = $('#toastU'); $('#toast').textContent = msg; b.hidden = false; UNDOW = undo || null; u.hidden = !undo;
  clearTimeout(TOAST_T); TOAST_T = setTimeout(() => { b.hidden = true; UNDOW = null; }, undo ? Math.max(ms, 6000) : ms);
}
const stSet = h => { $('#st').innerHTML = h; };

/* ---- Ajustes del documento (dentro del .docx) ---- */
const DS = {
  get: k => { try { return Office.context.document.settings.get(k); } catch (e) { return DS.mem[k]; } },
  set: k => v => { try { Office.context.document.settings.set(k, v); } catch (e) { DS.mem[k] = v; } },
  put(k, v) { this.set(k)(v); this.save(); },
  save: () => new Promise(ok => { try { Office.context.document.settings.saveAsync(() => ok()); } catch (e) { ok(); } }),
  mem: {}};
const docCites = () => DS.get('gpc') || {};   // id de la cita → {ids: [...], locs: [...], m: 'p' | 'n' | 'y'}
const docNoCite = () => (DS.get('gpn') || []).filter(id => GPW.lib?.has(id));   // obras solo en la bibliografía (sin cita en el texto)
const isBibTag = t => /^gp:bib(:|$)/.test(t || '');   // la bibliografía principal (gp:bib) y las demás (gp:bib:<id>)
const isCiteTag = t => /^gp:/.test(t || '') && !isBibTag(t) && !/^gp:(ghost|tok)$/.test(t);   // una cita, no lo que se pone al escribir @
const BIB_RE = /^(referencias|bibliograf|references|bibliography|obras citadas|works cited|fuentes|literatura citada)/i;
const bibCfg = () => DS.get('gpb') || {};   // cada bibliografía (su etiqueta) → {h: título (sin h, el automático; '' = sin título), f: qué obras, ha: el título ya estaba en el documento}
const bibHead = tag => { const c = bibCfg()[tag], h = c?.h; if (h == null && c?.sec) { const s = bibL().find(x => x.id === c.sec); if (s) return s.name; if (c.hn) return c.hn; } return h != null ? h : (DS.get('gp_lang') || isEn() && docOpts().lang) === 'en' ? 'References' : 'Referencias'; };   // en español salvo que el documento esté en inglés (o, con el panel en inglés, que lo estén sus citas)
const docStyle = () => { const s = DS.get('gp_style'); return STYLES[s] ? s : (STYLES[db.settings.mainStyle] ? db.settings.mainStyle : 'apa'); };
const docDet = () => Object.fromEntries(Object.entries(DS.get('gp_det') || {}).filter(([k]) => STY_OK.has(k)));   // v0.53: 🎛 Detalles cambiados solo en este documento; lo demás, como en GPaper
const docOpts = () => ({...defSettings().export, ...db.settings.export, ...docDet(), style: docStyle(), ...(['es', 'en'].includes(DS.get('gp_lang')) ? {lang: DS.get('gp_lang')} : {})});   // idioma por documento
function docId() { let d = DS.get('gp_doc'); if (!d) { d = uid(); DS.put('gp_doc', d); } return d; }

/* ---- Word: todo lo que toca el documento ---- */
const segs = t => String(t).replace(/\\\*/g, '\u0001').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map(s => /^\*\*.+\*\*$/.test(s) ? {t: s.slice(2, -2), b: 1} : /^\*.+\*$/.test(s) ? {t: s.slice(1, -1), i: 1} : {t: s}).map(x => ({...x, t: x.t.replace(/\u0001/g, '*')}));
const FN_OK = () => { try { return !!Office.context.requirements?.isSetSupported?.('WordApi', '1.5'); } catch (e) { return false; } };   // notas al pie (Word 2019 o posterior)
async function ccAll(ctx, props = 'items/tag,items/text') {   // los controles del documento y, si Word no los cuenta ahí, los de las notas al pie
  const C = ctx.document.contentControls; C.load(props); let F = null;
  let E = null; if (FN_OK()) { F = ctx.document.body.footnotes; F.load('items'); E = ctx.document.body.endnotes; E?.load?.('items'); }   // y las notas al final
  await ctx.sync();
  const out = [...C.items], N = [...(F?.items || []), ...(E?.items || [])];
  if (N.length) { const L = N.map(f => { const c = f.body.contentControls; c.load(props); return c; }); await ctx.sync(); const seen = new Set(out.map(c => c.tag)); for (const c of L) for (const x of c.items) if (!seen.has(x.tag)) { seen.add(x.tag); out.push(x); } }
  return out;
}
const BM = '_gpaper_deshacer_';
const WD = {
  async insertCite(tag, t) {
    await Word.run(async ctx => {
      const sel = ctx.document.getSelection(), cc = sel.insertContentControl(); cc.tag = tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox';
      WD.fill(cc, t); cc.getRange('After').select(); await ctx.sync(); });
  },
  fill(cc, t) {   // texto con *cursiva* y **negrita** dentro del control
    cc.insertText('', 'Replace');
    for (const s of segs(t)) { const r = cc.insertText(s.t, 'End'); r.font.italic = !!s.i; r.font.bold = !!s.b; }
  },
  async list() {   // controles de GPaper, en el orden del documento
    return Word.run(async ctx => { const L = (await ccAll(ctx)).filter(c => /^gp:/.test(c.tag || '') && !/^gp:(ghost|tok)$/.test(c.tag)), B = L.filter(c => isBibTag(c.tag));
      const N = B.length > 1 && FN_OK() ? await WD.noteParts(ctx, B).catch(e => { console.debug('[notas]', e); return null; }) : null;
      return L.map(c => ({tag: c.tag, text: c.text, ...(N?.has(c.tag) ? {ks: N.get(c.tag)} : {})})); });
  },
  async noteParts(ctx, B) {   // las citas en notas no salen en su sitio en la lista: cuántas bibliografías (B) hay antes de la llamada de cada nota (etiqueta → [partes])
    const out = new Map(), doc = ctx.document.body;
    const G = ['footnotes', 'endnotes'].map(k => { const all = doc[k]; all.load('items'); return {k, all}; }); await ctx.sync();
    for (const g of G) if (g.all.items.length) {
      g.C = g.all.items.map(n => { const c = n.body.contentControls; c.load('items/tag'); return c; });
      g.pre = B.map(b => { const r = doc.getRange('Start').expandTo(b.getRange('Start'))[g.k]; r.load('items'); return r; }); }
    await ctx.sync();
    for (const g of G) (g.C || []).forEach((c, j) => { const k = g.pre.filter(r => r.items.length <= j).length; for (const x of c.items) if (isCiteTag(x.tag)) { if (!out.has(x.tag)) out.set(x.tag, []); out.get(x.tag).push(k); } });
    return out;
  },
  async setCites(map) {   // tag → texto (con marcas)
    await Word.run(async ctx => { for (const c of await ccAll(ctx, 'items/tag')) if (map.has(c.tag)) WD.fill(c, map.get(c.tag)); await ctx.sync(); });
  },
  async setBib(html, insert, tag = 'gp:bib') {   // la bibliografía: se rehace en su control; si no hay, se crea (insert: true = donde está el cursor, 'end' = al final del documento)
    return Word.run(async ctx => {
      const C = ctx.document.contentControls; C.load('items/tag'); await ctx.sync(); let cc = C.items.find(c => c.tag === tag);
      if (!cc) { if (!insert) return false; const p = insert === 'end' ? ctx.document.body.insertParagraph('', 'End') : ctx.document.getSelection().insertParagraph('', 'After'); cc = p.getRange('Whole').insertContentControl(); cc.tag = tag; cc.title = tr('Bibliografía de GPaper'); cc.appearance = 'BoundingBox'; }
      cc.insertHtml(html, 'Replace'); cc.load('text'); await ctx.sync(); bibMark(tag, cc.text); await DS.save(); return true; });   // se apunta lo escrito (ver bibMine)
  },
  async dropBib(tag = 'gp:bib') {   // quita la bibliografía de GPaper (para ponerla en otro sitio)
    return Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); C.items.forEach(c => c.delete(false)); await ctx.sync(); bibMark(tag, null); return C.items.length; });
  },
  async removeCc(tag) {   // Deshacer una cita recién puesta
    return Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); C.items.forEach(c => c.delete(false)); await ctx.sync(); });
  },
  /* v0.58: el sitio de una cita que se quita, con marcadores ocultos de Word (su nombre empieza por «_»), para que Deshacer la deje donde estaba. Una copiada y pegada está en varios sitios */
  async mark(tag) {   // cuántos sitios ha marcado (0: este Word no tiene marcadores)
    await WD.unmark().catch(() => {}); try { if (!Office.context.requirements?.isSetSupported?.('WordApi', '1.4')) return 0;
      return await Word.run(async ctx => { const L = (await ccAll(ctx, 'items/tag')).filter(c => c.tag === tag).slice(0, 9); L.forEach((c, i) => c.getRange('After').insertBookmark(BM + i)); await ctx.sync(); return GPW.marks = L.length; }); } catch (e) { console.debug('[marca]', e); return 0; }
  },
  async putBack(tag, t) {   // la cita, en los sitios marcados
    return Word.run(async ctx => { const R = Array.from({length: GPW.marks || 0}, (_, i) => ctx.document.getBookmarkRangeOrNullObject(BM + i)); R.forEach(r => r.load('isNullObject')); await ctx.sync(); let n = 0;
      R.forEach((r, i) => { if (r.isNullObject) return; const cc = r.insertContentControl(); cc.tag = tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox'; WD.fill(cc, t); ctx.document.deleteBookmark(BM + i); n++; });
      await ctx.sync(); GPW.marks = 0; return n; });
  },
  async unmark() { const n = GPW.marks || 0; GPW.marks = 0; if (n) await Word.run(async ctx => { for (let i = 0; i < n; i++) ctx.document.deleteBookmark(BM + i); await ctx.sync(); }); },
  async revertCc(map) {   // Deshacer «Convertir claves»: cada cita vuelve a ser el texto que había (tag → texto)
    await Word.run(async ctx => { for (const c of await ccAll(ctx, 'items/tag')) if (map.has(c.tag)) { c.insertText(map.get(c.tag), 'Replace'); c.delete(true); } await ctx.sync(); });
  },
  async goTo(tag, n = 0) { await Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); if (C.items[n]) C.items[n].select(); await ctx.sync(); }); },
  async headings() {   // [{text, level}] de los títulos, para saber en qué capítulo y apartado está cada cita (fase 6)
    return Word.run(async ctx => { const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn,items/outlineLevel'); await ctx.sync(); return P.items.map(p => ({text: p.text, lv: /^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] | 0})); });
  },
  async insertQuote(text, block) {   // el texto citado, antes de su cita: entre comillas en la línea, o en un párrafo con sangría (bloque)
    await Word.run(async ctx => { const sel = ctx.document.getSelection();
      if (block) { const p = sel.insertParagraph(text, 'After'); p.leftIndent = 36; p.getRange('End').select(); } else sel.insertText(text, 'End').getRange('After').select();
      await ctx.sync(); });
  },
  async where() {   // [{tag, h: 'Capítulo › Apartado'}] de cada control de GPaper, en el orden del documento
    return Word.run(async ctx => {
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag,items/text'); return c; }); await ctx.sync();
      const out = [], H = [], NT = new Map(), esCita = c => /^gp:/.test(c.tag || '') && !isBibTag(c.tag) && !/^gp:(ghost|tok)$/.test(c.tag);
      if (FN_OK()) try {   // v0.53: y las citas de las notas al pie y al final, con el capítulo del párrafo de su llamada
        const F = ctx.document.body.footnotes, E = ctx.document.body.endnotes; F.load('items'); E?.load?.('items'); await ctx.sync();
        if (F.items.length + (E?.items?.length || 0)) {
          const L = P.items.flatMap((p, i) => { const r = p.getRange('Whole'); return [r.footnotes, r.endnotes].filter(Boolean).map(n => { n.load('items'); return {i, n}; }); }); await ctx.sync();
          const B = L.flatMap(({i, n}) => n.items.map(x => { const c = x.body.contentControls; c.load('items/tag,items/text'); x.body.load('text'); return {i, c, b: x.body}; })); await ctx.sync();
          for (const {i, c, b} of B) for (const x of c.items) if (esCita(x)) { const t = b.text || '', k = x.text ? t.indexOf(x.text) : -1; if (!NT.has(i)) NT.set(i, []); NT.get(i).push({tag: x.tag, pre: k > 0 ? t.slice(Math.max(0, k - 3), k) : ''}); }
        }
      } catch (e) { console.debug('[notas]', e); }
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0);
        if (lv) { H.length = lv - 1; H[lv - 1] = p.text.trim(); return; }
        const ya = new Set(CC[i].items.map(c => c.tag)); let pos = 0; const t = p.text || '';
        for (const c of CC[i].items) if (esCita(c)) { const k = c.text ? t.indexOf(c.text, pos) : -1; out.push({tag: c.tag, h: H.filter(Boolean).join(' › '), h1: H[0] || '', pre: k > 0 ? t.slice(Math.max(0, k - 3), k) : ''}); if (k >= 0) pos = k + c.text.length; }
        for (const x of NT.get(i) || []) if (!ya.has(x.tag)) { ya.add(x.tag); out.push({tag: x.tag, h: H.filter(Boolean).join(' › '), h1: H[0] || '', pre: x.pre}); } });
      return out; });
  },
  async newPara() { await Word.run(async ctx => { ctx.document.getSelection().insertParagraph('', 'After').getRange('Start').select(); await ctx.sync(); }); },   // sigue en un párrafo nuevo
  async curParas() {   // el párrafo del cursor y el de antes (texto y nivel de título), para ver si ya hay un título de bibliografía
    return Word.run(async ctx => { const par = ctx.document.getSelection().paragraphs.getFirst(); par.load('text,styleBuiltIn'); const pv = par.getPreviousOrNullObject(); pv.load('text,styleBuiltIn'); await ctx.sync();
      const one = p => ({t: (p.text || '').trim(), lv: +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0)});
      return {cur: one(par), prev: pv.isNullObject ? null : one(pv)}; });
  },
  async selection(strict) {   // el texto seleccionado; sin selección, el párrafo donde está el cursor (p. ej. una entrada de la bibliografía)
    return Word.run(async ctx => { const sel = ctx.document.getSelection(); sel.load('text'); const par = sel.paragraphs.getFirst(); par.load('text'); await ctx.sync();
      return (sel.text || '').trim() || (strict ? '' : (par.text || '').trim()); });
  },
  async bibParas() {   // los párrafos de la bibliografía: la de GPaper (control gp:bib) y una escrita a mano bajo un título «Referencias», «Bibliografía»…
    return Word.run(async ctx => {
      const B = ctx.document.contentControls; B.load('items/tag'); await ctx.sync();
      const BP = B.items.filter(c => isBibTag(c.tag)).map(c => { const q = c.paragraphs; q.load('items/text'); return q; });
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag'); return c; }); await ctx.sync();
      const out = BP.flatMap(q => q.items.map(x => ({t: (x.text || '').trim(), gp: true}))), inGp = new Set(out.map(x => x.t)); let lvB = 0;
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0), t = (p.text || '').trim();
        if (lv) { lvB = BIB_RE.test(t) ? lv : (lvB && lv <= lvB ? 0 : lvB); return; }
        if (lvB && t && !inGp.has(t) && !CC[i].items.some(c => isBibTag(c.tag))) out.push({t, gp: false}); });
      return out.filter(x => x.t.length > 25); });
  },
  async insertNote(tag, t) {   // la cita como nota al pie (el control va dentro de la nota)
    await Word.run(async ctx => { const sel = ctx.document.getSelection(), fn = DS.get('gp_fnk') === 'end' ? sel.insertEndnote('·') : sel.insertFootnote('·'), M = fn.body.search('·'); M.load('items'); await ctx.sync();
      const cc = M.items[0].insertContentControl(); cc.tag = tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox'; WD.fill(cc, t); await ctx.sync(); });
  },
  async insertTable(head, rows) {   // tabla de síntesis; una celda {tag, t} lleva una cita viva
    await Word.run(async ctx => {
      const V = [head, ...rows.map(r => r.map(c => typeof c === 'string' ? c : ''))], tb = ctx.document.getSelection().insertTable(V.length, head.length, 'After', V); tb.headerRowCount = 1;
      rows.forEach((r, i) => r.forEach((c, j) => { if (typeof c === 'string') return; const cc = tb.getCell(i + 1, j).body.getRange('Whole').insertContentControl(); cc.tag = c.tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox'; WD.fill(cc, c.t); }));
      await ctx.sync(); });
  },
  async insertHeadings(names) {   // un título por sección (texto, o {t, l} con el nivel 1-5 de las subsecciones), cada uno con un párrafo vacío debajo
    await Word.run(async ctx => { let last = ctx.document.getSelection();
      for (const x of names) { const n = typeof x === 'string' ? x : x.t, l = typeof x === 'string' ? 1 : Math.min(5, Math.max(1, x.l || 1)), h = last.insertParagraph(n, 'After'); h.styleBuiltIn = 'Heading' + l; const q = h.insertParagraph('', 'After'); q.styleBuiltIn = 'Normal'; last = q; }
      await ctx.sync(); });
  },
  async words() {   // palabras por capítulo (título 1), sin la bibliografía de GPaper
    return Word.run(async ctx => {
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag'); return c; }); await ctx.sync();
      const out = []; let cur = {h: '', n: 0}; out.push(cur);
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0), t = (p.text || '').trim();
        if (lv === 1) { cur = {h: t, n: 0}; out.push(cur); return; }
        if (CC[i].items.some(c => isBibTag(c.tag))) return;
        cur.n += (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length; });
      return out.filter(x => x.h || x.n); });
  },
  async bodyText() { return Word.run(async ctx => { const b = ctx.document.body; b.load('text'); await ctx.sync(); return b.text || ''; }); },
  docx() {   // el documento entero (.docx, como está ahora); si este Word no lo da, el OOXML del cuerpo
    return new Promise((ok, ko) => {
      const plano = () => Word.run(async ctx => { const x = ctx.document.body.getOoxml(); await ctx.sync(); return new TextEncoder().encode(x.value); }).then(ok, ko);
      try {
        Office.context.document.getFileAsync(Office.FileType?.Compressed || 'compressed', {sliceSize: 4 << 20}, r => {
          if (r.status !== 'succeeded') return plano();
          const f = r.value, partes = []; let i = 0;
          const sig = () => f.getSliceAsync(i, s => {
            if (s.status !== 'succeeded') { f.closeAsync?.(); return plano(); }
            partes.push(new Uint8Array(s.value.data)); i++;
            if (i < f.sliceCount) return sig();
            f.closeAsync?.(); const n = partes.reduce((a, b) => a + b.length, 0), out = new Uint8Array(n); let p = 0; for (const b of partes) { out.set(b, p); p += b.length; } ok(out); });
          sig(); });
      } catch (e) { plano(); }
    });
  },
  async citeAtCursor() {   // la cita de GPaper donde está el cursor (su etiqueta)
    return Word.run(async ctx => { const c = ctx.document.getSelection().parentContentControlOrNullObject; c.load('tag'); await ctx.sync(); return c.isNullObject ? '' : c.tag || ''; });
  },
  async beforeCursor() {   // el texto del párrafo desde su principio hasta el cursor
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')); r.load('text'); await ctx.sync(); return r.text || ''; });
  },
  /* v0.67: citas pegadas y salir de la cita */
  async near(tok) {   // la cita de GPaper que está justo antes de «tok» (lo escrito hasta el cursor), pegada: {tag, text} o null
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), C = r.contentControls;
      sel.load('text'); r.load('text'); C.load('items/tag,items/text'); await ctx.sync(); if (sel.text) return null;   // con algo seleccionado, la cita lo sustituye
      const c = C.items.filter(c => isCiteTag(c.tag)).at(-1); return c && c.text && (r.text || '').endsWith(c.text + tok) ? {tag: c.tag, text: c.text} : null; });
  },
  async joinCite(tag, t, tok, stay, nt) {   // rehace la cita que está antes del cursor y quita «tok», lo escrito para unirle otra obra. nt = etiqueta nueva, si la cita estaba copiada en más sitios
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), C = r.contentControls, M = tok ? r.search(tok.replace(/\t$/, '^t'), {matchCase: false}) : null;
      C.load('items/tag'); M?.load('items'); await ctx.sync(); const cc = C.items.filter(c => c.tag === tag).at(-1); if (!cc || M && !M.items.length) return false;
      M?.items.at(-1).delete(); if (nt) cc.tag = nt; WD.fill(cc, t); if (stay) sel.select('End'); else cc.getRange('After').select(); await ctx.sync(); return true; });
  },
  async exit(txOf, force) {   // el cursor se ha quedado dentro de una cita: lo que hayas escrito detrás de su texto (txOf: etiqueta → el texto de GPaper) sale fuera, con el cursor. force = etiqueta de la cita de la que hay que salir aunque no hayas escrito nada
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), cc = sel.parentContentControlOrNullObject; cc.load('tag,text'); await ctx.sync(); if (cc.isNullObject || !isCiteTag(cc.tag)) return false;
      const tx = txOf(cc.tag), cur = cc.text || '', extra = tx && cur.startsWith(tx) ? cur.slice(tx.length) : '', ok = extra && extra.length <= 120 && !/[\r\n\v\f]/.test(extra), out = force === cc.tag; if (!ok && !out) return false;
      if (ok) { const rest = sel.getRange('End').expandTo(cc.getRange('End')), M = cc.search(extra.replace(/\^/g, '^^').replace(/\t/g, '^t'), {matchCase: true}); rest.load('text'); M.load('items'); await ctx.sync();
        if (M.items.length && (out || !rest.text)) { M.items.at(-1).delete(); cc.getRange('Whole').insertText(extra, 'After').select('End'); await ctx.sync(); return true; } }   // solo se borra lo que se saca: si sigues escribiendo entre medias, no se pierde
      if (!out) return false;
      cc.getRange('After').select(); await ctx.sync();
      const now = ctx.document.getSelection().parentContentControlOrNullObject; now.load('tag'); await ctx.sync();
      if (!now.isNullObject && now.tag === cc.tag) { cc.getRange('Whole').insertText(' ', 'After').select('End'); await ctx.sync(); }   // al final de un párrafo Word puede volver a meter el cursor en la cita: con un espacio detrás, ya no
      return true; });
  },
  async replaceBefore(tok, tag, t, stay) {   // cambia el último «tok» antes del cursor por una cita; si no lo encuentra, la pone en el cursor
    return Word.run(async ctx => {   // stay (al convertir sola una @clave): el cursor se queda donde estaba, detrás del espacio o la coma
      const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), M = r.search(tok.replace(/\t$/, '^t'), {matchCase: false}); M.load('items'); await ctx.sync();   // con Tab detrás (^t en la búsqueda de Word)
      const cc = M.items.length ? M.items[M.items.length - 1].insertContentControl() : sel.insertContentControl(); cc.tag = tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox';
      WD.fill(cc, t); if (stay && M.items.length) sel.select('End'); else cc.getRange('After').select(); await ctx.sync(); return M.items.length > 0; });
  },
  async replaceKeys(conv) {   // @claves y [@clave, p. 45] escritos en el texto → citas de GPaper. conv(texto, 'b' | 'a') → {tag, t} o nada
    const go = PK => Word.run(async ctx => {
      const out = [];
      for (const [pat, kind] of PK) {
        const R = ctx.document.body.search(pat, {matchWildcards: true}); R.load('items/text'); await ctx.sync();
        for (const r of R.items) { const x = conv(r.text, kind); if (!x) continue; const cc = r.insertContentControl(); cc.tag = x.tag; cc.title = tr('Cita de GPaper'); cc.appearance = 'BoundingBox'; WD.fill(cc, x.t); out.push({...x, orig: r.text}); }
        await ctx.sync();
      }
      return out; });
    let L = []; try { L = await go([['\\[[!\\[\\]\\@]@ \\@*\\]', 's']]); } catch (e) { console.debug('[claves]', e); }   // v0.45: [Smith, 2010, citado en @clave, p. 45]; aparte, para que un fallo no pare lo demás
    return L.concat(await go([['\\[\\@*\\]', 'b'], ['\\[-\\@*\\]', 'b'], ['\\@[-A-Za-z0-9_:]{2,}', 'a']]));
  },
  async typeUI(s, prev) {   // al escribir la clave: la clave en color (control «gp:tok») y la sugerencia en gris detrás del cursor (control «gp:ghost»)
    return Word.run(async ctx => {   // s = {tok, ghost, color} o null (quitarlo todo); prev = el gris que había, para no borrar lo que se haya escrito dentro
      const G = ctx.document.contentControls.getByTag('gp:ghost'), T = ctx.document.contentControls.getByTag('gp:tok'); G.load('items/text,items/title'); T.load('items/title'); await ctx.sync();
      const S = [];
      for (const c of G.items) { const g = (c.title.split('|')[1]) || prev || ''; if (!g || c.text === g) c.delete(false); else { const M = c.search(g, {matchCase: true}); M.load('items'); S.push([c, M]); } }
      for (const c of T.items) { const col = c.title.split('|')[1]; if (col) c.font.color = col; c.delete(true); }
      if (S.length) { await ctx.sync(); for (const [c, M] of S) { M.items.at(-1)?.delete(); c.font.color = '#000000'; c.font.italic = false; c.delete(true); } }
      if (!s) { await ctx.sync(); return; }
      const sel = ctx.document.getSelection();
      if (s.color) { const r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), M = r.search(s.tok, {matchCase: false}); M.load('items/font/color'); await ctx.sync();
        const t = M.items.at(-1); if (t) { const col = t.font.color || '#000000', cc = t.insertContentControl(); cc.tag = 'gp:tok'; cc.title = tr('Clave de GPaper') + '|' + col; cc.appearance = 'Hidden'; cc.font.color = '#D6336C'; } }
      if (s.ghost) { const g = sel.getRange('End').insertText(s.ghost, 'After'), cc = g.insertContentControl(); cc.tag = 'gp:ghost'; cc.title = tr('Sugerencia de GPaper (Tab la acepta)') + '|' + s.ghost; cc.appearance = 'Hidden';
        cc.font.color = '#9AA0A6'; cc.font.italic = true; cc.getRange('Before').select(); }
      await ctx.sync(); });
  },
  async unlink() { return Word.run(async ctx => { let n = 0; for (const c of await ccAll(ctx, 'items/tag')) if (c.tag === 'gp:ghost') c.delete(false); else if (/^gp:/.test(c.tag || '')) { c.delete(true); if (c.tag !== 'gp:tok') n++; } await ctx.sync(); return n; }); },
};

/* ---- Google y Drive ---- */
const TOK_K = 'gpw-tok';
function tokGet() { try { const t = JSON.parse(localStorage.getItem(TOK_K)); if (t && t.exp > Date.now()) return t.t; } catch (e) {} return null; }
const tokPut = (t, s) => { try { localStorage.setItem(TOK_K, JSON.stringify({t, exp: Date.now() + (+s - 60) * 1000})); } catch (e) {} };
/* Con servidor de sesión (SY_CFG.server, como la app): se entra una vez con la ventana de Office (sesion.html) y después cada acceso nuevo se pide al
   servidor con la llave de sesión (gpw-sid), sin ventanas. Word guarda sus datos aparte del navegador: por eso hace falta entrar una vez aquí. */
const SID_K = 'gpw-sid';
async function srvTok(inter) {
  const sid = localStorage.getItem(SID_K);
  if (sid) try { const j = await sySrvPost('/token', {sid}); tokPut(j.access_token, j.expires_in); return j.access_token; }
    catch (e) { if (!e.sesion) throw e; localStorage.removeItem(SID_K); }   // la llave ya no vale: hay que volver a entrar
  if (!inter) throw Error('interaction_required');
  if (!await syAlive()) { const e = Error('servidor caído'); e.caido = true; throw e; }   // no se abre una ventana que no cargaría
  const j = await sySrvPost('/canjear', {codigo: await srvDialog()});
  try { localStorage.setItem(SID_K, j.sid); } catch (e) {}
  tokPut(j.access_token, j.expires_in); return j.access_token;
}
function srvDialog() {   // la ventana de Office: va a Google por el servidor y devuelve el código de un solo uso
  if (!Office.context?.ui?.displayDialogAsync) return Promise.reject(Error('Este Word no abre ventanas de complementos.'));
  const est = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''), u = new URL('sesion.html', location.href);
  u.searchParams.set('estado', est);
  return new Promise((ok, ko) => Office.context.ui.displayDialogAsync(u.href, {height: 60, width: 30, displayInIframe: false}, r => {
    if (r.status !== 'succeeded') return ko(Error('No se pudo abrir la ventana de Google: ' + (r.error?.message || '')));
    const d = r.value;
    d.addEventHandler(Office.EventType.DialogEventReceived, () => ko(Error('cerrada')));   // la cerraste con la X
    d.addEventHandler(Office.EventType.DialogMessageReceived, a => { let m = {}; try { m = JSON.parse(a.message); } catch (e) {} d.close();
      if (m.estado !== est) return ko(Error('La vuelta desde Google no corresponde a esta conexión. Prueba otra vez.'));
      if (m.error || !m.codigo) return ko(Error(m.error === 'access_denied' ? 'no se dio el permiso de Google' : m.error || 'cerrada'));
      ok(m.codigo); });
  }));
}
function tokAsk(inter) {
  const t = tokGet(); if (t) return Promise.resolve(t);
  if (sySrv()) return srvTok(inter).catch(e => { if (!e.caido) throw e; return tokAsk(inter); });   // servidor caído: la ventana de Google de antes (js/drive.js → sySrv)
  return syGis().then(() => new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({client_id: SY_CFG.clientId, scope: 'https://www.googleapis.com/auth/drive.appdata',
    callback: r => { if (r && r.access_token) { try { localStorage.setItem(TOK_K, JSON.stringify({t: r.access_token, exp: Date.now() + (+r.expires_in - 60) * 1000})); } catch (e) {} ok(r.access_token); } else ko(Error((r && r.error) || 'denegado')); },
    error_callback: e => ko(Error((e && e.type) || 'cerrada'))}).requestAccessToken({prompt: inter ? '' : 'none'})));
}
async function libFromDrive(inter) {   // índice de proyectos + el proyecto del documento (copia completa y cambios sueltos, como la app)
  const tok = GPW.tok = await tokAsk(inter);
  const files = GPW.files = await syLs(tok), fi = files.find(f => f.name === SY_IDX);
  if (fi) { const j = await syGet(tok, fi.id); if (syOk(j) && j.idx) GPW.idx = j.idx; }
  const pj = GPW.pj = DS.get('gp_pj') || 'main', R = await syRemote(tok, files, syNames(pj));
  if (!R.w) throw Error('No hay biblioteca en Drive con esta cuenta. ¿Está activada la sincronización en GPaper?');
  await edPend(tok, R.w); if (pj !== GPW.pj) return false;   // v0.58: mientras se leía has cambiado de proyecto
  libSet(R.w); idb('readwrite', st => st.put({w: R.w, idx: GPW.idx, at: GPW.at}, 'gpw-lib:' + pj)).catch(() => {});
}
async function libFromCache() { const pj = DS.get('gp_pj') || 'main', c = await idb('readonly', st => st.get('gpw-lib:' + pj)).catch(() => null); if (c && c.w && pj === GPW.pj) { GPW.idx = c.idx; libSet(c.w, c.at); return true; } return false; }
function libSet(w, at) {
  const S = GPW.idx?.settings || {};
  db = {...w, papers: (w.papers || []).map(p => NEWF({tagIds: [], sectionIds: [], notes: [], cites: {}, authors: [], ...p})), settings: {...defSettings(), ...S, export: {...defSettings().export, ...(S.export || {})}}};
  syncTypes(db.settings.customTypes || []); syncStyles(db.settings.customStyles || [], db.settings.export);
  GPW.lib = new Map(db.papers.map(p => [p.id, p])); GPW.at = at || new Date().toISOString();
  drawAll();
}
async function connect(inter) {
  stSet('<span class="dot busy"></span>Leyendo tu biblioteca…');
  const pj = GPW.pj;
  try { if (await libFromDrive(inter) === false) return; toast('Biblioteca al día.'); if (DS.get('gp_auto') && GPW.autoPend) { GPW.autoPend = false; await updateAll(); } }
  catch (e) { if (pj !== GPW.pj) return;   // era del proyecto anterior
    const had = GPW.lib || await libFromCache(); if (had) return stInfo('Sin conexión con Drive: uso lo último guardado.');
    const why = e.message === 'immediate_failed' || e.message === 'interaction_required' ? '' : e.message;   // sin biblioteca, la bienvenida con los pasos
    stSet('<span class="dot off"></span>Sin conectar'); welcome(why); }
}
function welcome(why) {
  document.body.classList.toggle('nolib', !GPW.lib); $('#wel').hidden = !!GPW.lib; if (GPW.lib) return;
  $('#wConn').innerHTML = `<button class="pri" id="bConn">Entrar con Google</button>${why ? `<p class="small">⚠ No se pudo conectar (${esc(why)}). Prueba otra vez.</p>` : ''}`;
  $('#bConn').onclick = () => connect(true);
}
function stInfo(extra = '') {
  const pj = GPW.idx?.projects?.find(p => p.id === GPW.pj)?.name || tr('Proyecto principal'), n = db.papers.length, h = new Date(GPW.at).toLocaleTimeString(uiLoc(), {hour: '2-digit', minute: '2-digit'});
  stSet(`<span class="dot${extra || !GPW.tok ? ' off' : ''}" title="${extra ? esc(extra) : GPW.tok ? 'Conectado con Google Drive' : 'Sin conectar con Google: uso la última copia'}"></span><button class="lnk pj" id="bPj" title="Cambiar de proyecto (Ajustes)">${nt(pj)}</button> · ${n} papers · <span title="Biblioteca leída a las ${h}">${h}</span>${extra ? ' · <b>sin conexión</b>' : ''}`);
  $('#bPj').onclick = () => tabGo('cfg');
  welcome();
}

/* ---- Textos de las citas ---- */
const pName = p => { const a = (p.authors || [])[0]; return a ? String(a).split(',')[0].trim() : (p.alias || p.title || ''); };
const sortK = p => p.sortKey?.trim() || pAuthP(p)[0]?.l || p.title || '';
const COLLW = new Intl.Collator('es');
function citeCtx(C) {   // lo que hace falta para escribir todas las citas: estilo, letras 2020a/2020b y números por orden de primera cita
  const o = docOpts(), seen = [], cited = new Set();
  for (const c of C) for (const id of c.ids) if (GPW.lib.has(id) && !cited.has(id)) { cited.add(id); seen.push(id); }
  for (const id of docNoCite()) if (!cited.has(id)) { cited.add(id); seen.push(id); }   // las de solo bibliografía, detrás (en los numéricos, los últimos números)
  const L = seen.map(id => GPW.lib.get(id)), sx = STYLES[o.style]?.dis ? yearSuffixes(L, o) : new Map(), num = new Map(seen.map((id, i) => [id, i + 1]));
  return {o, sx, num, L, seen: new Set()};
}
const noteSt = () => docStyle() === 'chicago_nb';
const fnMode = () => { const v = DS.get('gp_fn'); return v == null ? noteSt() : !!v; };   // citas como notas al pie (por defecto, con Chicago notas)
const affix = (t, pre, suf) => {   // prefijo y sufijo de una obra dentro de su cita: (véase García, 2021, p. 4, cursiva añadida)
  pre = String(pre || '').trim(); suf = String(suf || '').trim(); if (!pre && !suf) return t;
  const m = /^([(\[])(.*)([)\]])$/s.exec(t);
  if (m) return m[1] + (pre ? pre + ' ' : '') + m[2] + (suf ? ', ' + suf : '') + m[3];
  const n = /^(.*)\(([^()]*)\)$/s.exec(t);   // narrativa: García (2021) → véase García (2021, cursiva añadida)
  if (n) return (pre ? pre + ' ' : '') + n[1] + '(' + n[2] + (suf ? ', ' + suf : '') + ')';
  return (pre ? pre + ' ' : '') + t + (suf ? ', ' + suf : '');
};
const items = c => c.ids.map((id, i) => ({p: GPW.lib.get(id), loc: c.locs?.[i] || '', pre: c.sec?.[i]?.w ? '' : c.pre?.[i] || '', suf: c.suf?.[i] || '', sec: c.sec?.[i]?.w ? c.sec[i] : null}));
/* v0.45: cita de segunda mano: sec[i] = {w: 'Smith y Jones', y: '2010', r: su referencia}, el autor al que cita la obra i → (Smith y Jones, 2010, citado en García, 2020, p. 45), según el estilo (secCite, js/citas.js).
   pre[i] lo escribe GPaper con lo mismo («Smith y Jones, 2010, citado en»), para el paquete de Typst y la exportación a Typst y LaTeX, que solo conocen el prefijo. */
function citeSecFix(c, o = docOpts()) {
  if (!c.sec) return c; const n = c.ids.length, L = c.sec.map(x => x?.w ? x : 0).slice(0, n); if (!L.some(Boolean)) { delete c.sec; return c; }
  c.sec = L; const pre = Array.from({length: n}, (_, i) => L[i] ? citeTxt(`${secLead(L[i], o, o.style)}${secFam(o.style) === 'mla' ? '' : ','} ${secPhr(o, o.style)}`) : c.pre?.[i] || ''); c.pre = pre; return c;
}
const noEsta = o => o.lang === 'en' ? '[paper no longer in GPaper]' : '[paper que ya no está en GPaper]';
function noteText(c, X) {   // la cita dentro de una nota al pie: Chicago, completa la primera vez y abreviada después; los demás estilos, sin paréntesis
  const P = items(c); if (P.some(x => !x.p)) return noEsta(X.o) + '.';
  const prev = X.lastN; X.lastN = P.length === 1 && !P[0].sec ? P[0].p.id + '|' + (P[0].loc || '') : '';
  if (X.o.style === 'chicago_nb' && ibidOn() && P.length === 1 && !P[0].sec && prev && prev.split('|')[0] === P[0].p.id && X.seen.has(P[0].p.id)) {   // Chicago: misma obra que la nota anterior
    const {loc, pre, suf} = P[0], same = (prev.split('|')[1] || '') === (loc || ''), t = (same || !loc ? 'Ibid' : `Ibid., ${locLbl(loc, true)}`).replace(/\.$/, '');
    return (pre ? pre + ' ' + t.toLowerCase() : t) + (suf ? ', ' + suf : '') + '.'; }
  const T = P.map(({p, loc, pre, suf, sec}) => { const o = {...X.o, ys: X.sx.get(p.id) || ''}, V = STYLES[X.o.style].inText(p, o, loc);
    let t; if (X.o.style === 'chicago_nb') { t = secCite((X.seen.has(p.id) ? V[1] || V[0] : V[0]).t, sec, o, X.o.style); X.seen.add(p.id); }
    else t = secCite(V[0].t, sec, o, X.o.style).replace(/^\((.*)\)$/, '$1').replace(/^\[(.*)\]$/, '$1');
    t = t.replace(/\.\s*$/, ''); return (pre ? pre + ' ' : '') + t + (suf ? ', ' + suf : ''); });
  const out = T.join('; ') + '.'; return out[0] ? out[0].toUpperCase() + out.slice(1) : out;
}
const lastIds = () => (DS.get('gp_last') || []).filter(id => GPW.lib?.has(id));   // lo último que citaste («ibid»)
const isIbid = q => { q = nrm(q).replace(/ /g, ''); return q.length >= 3 && 'ibid'.startsWith(q) && lastIds().length > 0; };
const ibidOn = () => DS.get('gp_ibid') !== false;   // notas: «Ibid.» si la nota es de la misma obra que la anterior
const keepSorted = () => DS.get('gp_sort') !== false;   // las obras de un grupo, ordenadas (APA 8.12); se puede apagar
function citeText(c, X) {   // c = {ids, locs, m, fn, pre, suf, sec}
  if (c.fn) return noteText(c, X);
  const st = X.o.style, numSt = isNum(X.o) || STYLES[st].order === 'list';
  let P = items(c);
  if (P.some(x => !x.p)) return noEsta(X.o);
  if (P.length > 1 && keepSorted()) P.sort(numSt ? (a, b) => X.num.get(a.p.id) - X.num.get(b.p.id) : (a, b) => COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0));   // en un grupo: por orden alfabético (APA 8.12) o por número
  const one = ({p, loc, pre, suf, sec}) => {
    const o = {...X.o, ys: X.sx.get(p.id) || ''}, V = STYLES[st].inText(p, o, loc);
    let t = c.m === 'n' ? (V.find(v => /Narrativa|Creador|mencionado/.test(v.k)) || V[0]).t : V[0].t;
    if (c.m === 'y' && !numSt && !sec) t = `(${p.year || (o.lang === 'en' ? 'n.d.' : 's. f.')}${o.ys || ''}${loc ? ', ' + locLbl(loc) : ''})`;
    return affix(secCite(t.replace(/([[(])n\b(?!\.d\.)/, '$1' + X.num.get(p.id)).replace(/^ⁿ$/, String(X.num.get(p.id))), sec, o, st), pre, suf);
  };
  const T = P.map(one);
  if (T.length === 1) return T[0];
  if (c.m === 'n') return T.join('; ');
  if (/^\[/.test(T[0]) || numSt && P.some(x => x.sec)) return T.join(', ');   // IEEE: [1], [2]
  const inner = T.map(t => t.replace(/^\((.*)\)$/, '$1'));
  return '(' + inner.join(/^\d/.test(inner[0]) ? ',' : '; ') + ')';
}
const BIB_O = [['style', 'Como manda el estilo'], ['az', 'Autor, de la A a la Z'], ['za', 'Autor, de la Z a la A'], ['cite', 'Por aparición en el texto'], ['old', 'Por año, del más antiguo al más reciente'], ['new', 'Por año, del más reciente al más antiguo'], ['title', 'Por título, de la A a la Z']];
const BIB_N = [['style', 'Como manda el estilo'], ['yes', 'Numerada (1., 2., 3.…)'], ['no', 'Sin números']];
const BIB_D = [['off', 'El nombre entero en cada obra'], ['———', 'Raya larga: ——— (2021)'], ['—', 'Raya: — (2021)'], ['-', 'Guion: - (2021)']];
async function bibOrd(k, x, v) {   // orden (o), números (n) y autor repetido (d) de una lista (k) o de la regla general (k = '*')
  if (k === '*') { const G = {...(DS.get('gp_bo') || {})}; if (v) G[x] = v; else delete G[x]; DS.put('gp_bo', G); }
  else { const cfg = bibCfg(), b = {...(cfg[k] || {})}; if (v) b[x] = v; else delete b[x]; cfg[k] = b; DS.put('gpb', cfg); }
  await DS.save(); await updateAll(true);
  const lb = {o: BIB_O, n: BIB_N, d: BIB_D}[x].find(z => z[0] === v)?.[1] || 'como la regla general';
  toast(`${k === '*' ? tr('Toda la bibliografía') : '«' + bibLbl(k) + '»'}: ${tr(lb).toLowerCase()}.`, 3500); drawDoc(); try { drawCfg(); } catch (e) {}
}
const ordSel = (k, x, glob) => { const v = k === '*' ? (DS.get('gp_bo') || {})[x] || '' : bibCfg()[k]?.[x] || '', O = {o: BIB_O, n: BIB_N, d: BIB_D}[x];
  return `<select data-bo="${esc(k)}|${x}">${glob ? '' : `<option value="">Como la regla general</option>`}${O.map(([a, l]) => `<option value="${esc(a)}"${v === a || (glob && !v && a === (x === 'd' ? 'off' : 'style')) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`; };
const ordBox = (k, glob) => `<details class="bbd"><summary>${glob ? 'Regla general: orden, números y autor repetido' : 'Orden y números'}</summary><label>Orden ${ordSel(k, 'o', glob)}</label><label>Números ${ordSel(k, 'n', glob)}</label><label>Varias obras del mismo autor ${ordSel(k, 'd', glob)}</label></details>`;
const bibOpt = (k, x) => { const v = bibCfg()[k]?.[x]; if (v != null && v !== '') return v; const g = (DS.get('gp_bo') || {})[x]; return g != null && g !== '' ? g : x === 'd' ? false : 'style'; };   // orden (o), numeración (n) y raya del autor repetido (d): de la lista, si no de la regla general
const sameAu = (a, b) => (a.authors || []).length > 0 && JSON.stringify(a.authors) === JSON.stringify(b.authors) && (a.authorType || '') === (b.authorType || '');
function dashAu(t, prev, g = '———') {   // la misma autoría que la entrada anterior → «———» en vez de los nombres (como en muchas revistas)
  let k = 0; while (k < t.length && k < prev.length && t[k] === prev[k]) k++;
  const c = t.slice(0, k), a = c.lastIndexOf(' ('), b = c.lastIndexOf('. '), cut = Math.max(a, b >= 0 ? b + 1 : -1);
  if (cut < 2) return t;
  const rest = t.slice(cut); return g + (rest.startsWith(' (') ? '' : '.') + rest;
}
function bibHtml(X, tag = 'gp:bib', SP = null) {   // tag = qué bibliografía (su título); SP = bibSplit (sus obras y las de sus apartados; sin SP, todas)
  const o = X.o, st = o.style, S = STYLES[st], F = "font-family:'Times New Roman',serif;font-size:12pt";
  const EX = new Set(DS.get('gpx') || []), keep = P => P.filter(p => !(S.omit && S.omit(p)) && !EX.has(p.id));   // obras quitadas a mano de la bibliografía
  const stNum = isNum(o) || S.order === 'list', az = (a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0) || String(X.sx.get(a.id) || '').localeCompare(X.sx.get(b.id) || '') || COLLW.compare(a.title, b.title);
  const srt = (L, k) => { const m = bibOpt(k, 'o'), y = p => +String(p.year || '').match(/\d{4}/)?.[0] || 0;   // el orden que elijas
    if (m === 'cite' || (m === 'style' && stNum)) return L;
    if (m === 'za') return [...L].sort((a, b) => -az(a, b));
    if (m === 'old') return [...L].sort((a, b) => y(a) - y(b) || az(a, b));
    if (m === 'new') return [...L].sort((a, b) => y(b) - y(a) || az(a, b));
    if (m === 'title') return [...L].sort((a, b) => COLLW.compare(nrm(a.title || ''), nrm(b.title || '')) || az(a, b));
    return [...L].sort(az); };
  const list = (L, k) => { const n = bibOpt(k, 'n'), d = bibOpt(k, 'd'), num = n === 'yes' || (n === 'style' && stNum); let prev = null;
    return srt(L, k).map((p, i) => { let t = p.cites?.[st] ?? S.fn(p, X.sx.get(p.id) ? {...o, ys: X.sx.get(p.id)} : o), raw = t;
      if (d && d !== 'off' && prev && sameAu(prev.p, p)) t = dashAu(t, prev.raw, d === true ? '———' : d); prev = {p, raw};
      const lbl = !num ? '' : stNum && n === 'style' ? numLbl(X.num.get(p.id) || i + 1, o) : stNum ? numLbl(i + 1, o) : `${i + 1}. `;
      return `<p style="${F};margin:0 0 6pt 36pt;text-indent:-36pt">${esc(lbl)}${citeHtml(t)}</p>`; }).join(''); };
  const L = keep(SP ? SP.get(tag) || [] : X.L);
  const head = h => `<p style="${F};font-weight:bold;font-size:14pt;margin:12pt 0 6pt 0">${esc(h)}</p>`;
  const own = bibCfg()[tag]?.h, H = bibHead(tag), sub = h => `<p style="${F};font-weight:bold;margin:10pt 0 6pt 0">${esc(h)}</p>`;
  const kids = SP ? bibKids(tag).map(k => { const h = bibHead(k); return (h ? sub(h) : '') + list(keep(SP.get(k) || []), k); }).join('') : '';   // los apartados, dentro
  if (kids) return (H ? head(H) : '') + list(L, tag) + kids;
  if (S.sections) return (own ? head(own) : '') + S.sections(srt(L, tag), o).map(s => head(s.h) + (s.lines ? s.lines.map(l => `<p style="${F}">${citeHtml(l)}</p>`).join('') : list(s.L, tag))).join('');
  return (H ? head(H) : '') + (L.length ? list(L, tag) : H ? '' : `<p style="${F};color:#888888">${o.lang === 'en' ? '[GPaper bibliography: no works yet]' : '[Bibliografía de GPaper: aún sin obras]'}</p>`);
}
function bibLay(X, SP) {   // para Typst y LaTeX (el paquete y la extensión de VS Code): cada lista (bibliografía o apartado), su título y sus obras, como en Word
  const o = X.o, S = STYLES[o.style], EX = new Set(DS.get('gpx') || []), stNum = isNum(o) || S.order === 'list';
  return SP.slots.map(t => { const c = bibCfg()[t] || {}, ob = bibOpt(t, 'o'), nb = bibOpt(t, 'n'), d = bibOpt(t, 'd');
    const fx = !!S.sections || !['style', stNum ? 'cite' : 'az'].includes(ob) || !['style', stNum ? 'yes' : 'no'].includes(nb) || (!!d && d !== 'off');   // orden, números o raya propios: Typst copia la lista de Word
    return {t, ...(c.p ? {p: c.p} : {}), h: bibHead(t) || '', ids: (SP.get(t) || []).filter(p => !(S.omit && S.omit(p)) && !EX.has(p.id)).map(p => p.id), ...(fx ? {fx: 1} : {})}; });
}
const BIB_F = () => [['all', tr('Todas las obras del documento')], ['none', tr('Ninguna (solo el título y sus apartados)')], ['part', tr('Las citadas en su parte (desde la bibliografía anterior)')], ['man', tr('Solo las que le asignes (sus citas u obras elegidas)')], ['rest', tr('Las que no van en ninguna otra')],
  ...bibL().map(s => ['b:' + s.id, tr('Sección de bibliografía') + ': ' + s.name]), ...secTree().map(({s}) => ['s:' + s.id, tr('Sección') + ': ' + secPath(s.id)]), ...db.tags.map(t => ['t:' + t.id, tr('Etiqueta') + ': ' + t.name]),
  ...[...new Set(db.papers.map(p => p.type).filter(Boolean))].map(t => ['y:' + t, tr('Tipo') + ': ' + tr(TYPES[t] || t)])];
const bibKids = tag => Object.keys(bibCfg()).filter(k => bibCfg()[k]?.p === tag);   // los apartados de una bibliografía (gp:bib#<id>), en el orden en que los creaste
function bibSlots(L) {   // cada bibliografía del documento y, detrás, sus apartados
  const tags = L.filter(x => isBibTag(x.tag)).map(x => x.tag); if (!tags.length) tags.push('gp:bib');
  return tags.flatMap(t => [t, ...bibKids(t)]);
}
/* v0.68: reparto automático: con varias bibliografías, cada una lleva las obras citadas entre la anterior y ella (gp_bpart). Lo que elijas a mano (qué lleva una lista, la lista de una obra o de una cita) manda.
   Un documento de antes con varias bibliografías sigue como estaba hasta que marques la casilla o añadas otra. */
const bibAuto = () => DS.get('gp_bpart') === true;
const bibAutoUI = many => DS.get('gp_bpart') ?? !many;   // la casilla: marcada también si aún no hay más que una
const bibF = (k, tops) => { const c = bibCfg()[k] || {}; return c.f || (c.p ? 'all' : bibAuto() && tops > 1 ? 'part' : bibKids(k).length ? 'rest' : 'all'); };   // qué obras lleva una lista
function bibAutoOn(tags) {   // activarlo: las listas que estaban como las deja GPaper al crearlas (sin elegir nada) pasan a automáticas
  const cfg = bibCfg(), used = new Set([...Object.values(DS.get('gpbm') || {}), ...Object.values(docCites()).map(c => c.bl), DS.get('gp_bl')]);
  for (const t of tags) { const c = cfg[t]; if (c && (c.f === 'man' && !used.has(t) || c.f === 'rest' && bibKids(t).length)) delete c.f; }
  DS.put('gpb', cfg); DS.put('gp_bpart', true);
}
async function bibAutoSet(on) {
  if (on) bibAutoOn((await WD.list()).filter(x => isBibTag(x.tag)).map(x => x.tag)); else DS.put('gp_bpart', false);
  await DS.save(); await updateAll(true); toast(on ? 'Cada bibliografía lleva solo las obras citadas encima de ella, desde la anterior.' : 'Reparto automático quitado: elige qué obras lleva cada bibliografía.', 4000); drawDoc();
}
const bibLbl = k => { const c = bibCfg()[k], n = bibHead(k) || tr(c?.ha ? 'tu título de encima' : 'sin título'); return c?.p ? (bibHead(c.p) || 'Bibliografía') + ' › ' + n : n; };
function bibSplit(X, L) {   // qué obras van en cada bibliografía del documento (L = los controles en orden: citas y bibliografías); y en cada apartado
  const C = docCites(), tags = L.filter(x => isBibTag(x.tag)).map(x => x.tag), cfg = bibCfg(), M = DS.get('gpbm') || {};
  if (!tags.length) tags.push('gp:bib');
  const slots = bibSlots(L), has = new Set(slots), top = k => cfg[k]?.p || k, F = new Map(slots.map(t => [t, bibF(t, tags.length)])), auto = bibAuto() && tags.length > 1, H = DS.get('gpnh') || {};
  const part = new Map(tags.map(t => [t, new Set()])), tg = new Map(), cited = new Set(), late = new Set(), partL = F.get(tags.at(-1)) === 'part'; let k = 0;   // las citas de cada parte: hasta su bibliografía. Las de después de la última: con el reparto automático, a la próxima que pongas (late); si no, a la última
  for (const x of L) { if (isBibTag(x.tag)) { k++; continue; } const c = C[x.tag.slice(3)]; if (!c) continue;
    for (const id of c.ids) { cited.add(id); const bl = c.bl && has.has(c.bl); if (bl) { if (!tg.has(id)) tg.set(id, new Set()); tg.get(id).add(c.bl); }   // la cita dice a qué lista va
      if (!(auto && bl)) for (const i of c.fn && x.ks || [k]) { if (auto && partL && i >= tags.length) late.add(id); else part.get(tags[Math.min(i, tags.length - 1)]).add(id); } } }
  const fit = (f, p, t) => !f || f === 'all' || (f === 'part' ? part.get(top(t))?.has(p.id) : f.startsWith('b:') ? (p.bibIds || []).includes(f.slice(2)) : f.startsWith('s:') ? secHas(p, f.slice(2)) : f.startsWith('t:') ? (p.tagIds || []).includes(f.slice(2)) : f.startsWith('y:') ? p.type === f.slice(2) : false);
  const out = new Map(slots.map(t => [t, []])), placed = new Set(), rest = slots.filter(t => F.get(t) === 'rest');
  const inPart = (p, t) => { const u = top(t); return !(auto && u !== t && F.get(u) === 'part') || part.get(u).has(p.id); };   // los apartados de una lista automática, solo con lo de su parte
  const fill = (p, L) => { const S = L.filter(t => F.get(t) !== 'rest' && inPart(p, t) && fit(F.get(t), p, t)); for (const t of S) if (!(auto && F.get(t) === 'part' && S.some(s => cfg[s]?.p === t)) && !out.get(t).includes(p)) { out.get(t).push(p); placed.add(p.id); } };   // lo que ya va en un apartado no se repite bajo el título
  for (const p of X.L) { const m = M[p.id]; if (m && out.has(m)) { out.get(m).push(p); placed.add(p.id); continue; }
    if (tg.has(p.id)) { for (const t of tg.get(p.id)) out.get(t).push(p); placed.add(p.id); if (auto) fill(p, slots.filter(t => F.get(t) === 'part')); continue; }   // y, en automático, donde la citen las demás citas
    fill(p, slots); }
  const lost = []; for (const p of X.L) if (!placed.has(p.id)) { const h = !cited.has(p.id) && auto && (F.get(H[p.id]) === 'part' ? H[p.id] : partL ? tags.at(-1) : '');   // añadida sin citarla: se queda en la lista donde entró (gpnh); si es nueva, en la última
    if (rest.length) { rest.forEach(t => out.get(t).push(p)); late.delete(p.id); } else if (h) out.get(h).push(p); else lost.push(p); }
  for (const id of late) if (M[id] && has.has(M[id])) late.delete(id);
  out.late = X.L.filter(p => late.has(p.id)); out.cited = cited; out.lost = lost; out.slots = slots; return out;
}

/* GPaper solo rehace una bibliografía si su texto es el que escribió la última vez (o ya es el nuevo). Si dentro hay texto que no puso GPaper
   (lo escribiste tú, o el documento llegó con un control «gp:bib» alrededor de otro texto), no se pisa: avisa y tú decides. */
const bibSig = t => { const d = document.createElement('textarea'); d.innerHTML = String(t || ''); return syHash(d.value.replace(/\s+/g, '')); };
function bibMark(tag, text) { const m = {...(DS.get('gpbt') || {})}; if (text == null) delete m[tag]; else m[tag] = bibSig(text); DS.set('gpbt')(m); }
const bibMine = (tag, cur, html) => { const c = String(cur || '').replace(/\s+/g, ''), s = bibSig(cur); return !c || s === (DS.get('gpbt') || {})[tag] || s === bibSig(html.replace(/<[^>]+>/g, '')); };

/* ---- Insertar y actualizar ---- */
const manualUpd = () => !!DS.get('gp_man');
const autoBib = () => DS.get('gp_autob') !== false;   // cada obra citada entra sola en la bibliografía (por defecto, sí)
async function insertCite(ids, locs, m, ex = {}) {   // ex = {pre: [...], suf: [...], sec: [...]}
  const fn = fnMode() && FN_OK(), nr = await WD.near('').catch(() => null);   // v0.67: con el cursor pegado a otra cita de la misma forma, se une a ella
  if (nr && joinable(nr) && (fn ? docCites()[nr.tag.slice(3)].fn : docCites()[nr.tag.slice(3)].m === m) && await joinCite(nr.tag, ids, locs, '', {ex})) return;
  const cid = uid(), C = docCites(), af = {...(ex.pre?.some(Boolean) ? {pre: ex.pre} : {}), ...(ex.suf?.some(Boolean) ? {suf: ex.suf} : {}), ...(ex.sec?.some(x => x?.w) ? {sec: ex.sec} : {})};
  C[cid] = citeSecFix(blMark(fn ? {ids, locs, m: 'p', fn: true, ...af} : {ids, locs, m, ...af})); DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([C[cid]]), X = citeCtx(all);
  if (fn) for (const o of all.slice(0, -1)) if (o.fn) noteText(o, X);   // las notas de antes: abreviada e «Ibid.» salen bien a la primera
  const t0 = citeText(C[cid], X); C[cid].tx = citeTxt(t0); DS.set('gp_last')(ids); DS.set('gpc')(C); await (fn ? WD.insertNote : WD.insertCite)('gp:' + cid, t0); await DS.save();
  const bib = await bibAfter(); if (!fn) await citeExit('gp:' + cid);
  GPW.relOf = ids.at(-1); toast('Cita insertada' + bibTx(bib, ' y añadida a la bibliografía.'), 2500, () => undoCites(['gp:' + cid])); afterChange();
}
/* v0.67: seguir escribiendo detrás de una cita y juntar varias obras en el mismo paréntesis */
const exitTx = tag => { const c = docCites()[tag.slice(3)]; return c && !c.keep && !c.fn ? c.tx || '' : ''; };
const citeExit = (tag, force = true) => WD.exit(exitTx, force ? tag : '').catch(e => { console.debug('[salir]', e); return false; });
const joinable = nr => { const c = docCites()[nr.tag.slice(3)]; return !!c && !c.keep && c.m !== 'y' && (!c.tx || c.tx === nr.text); };   // las cambiadas a mano y las de solo el año no se tocan: la nueva va aparte
async function joinCite(tag, ids, locs, tok, {ex = {}, stay} = {}) {   // más obras a la cita que está pegada antes del cursor: (García, 2021)@lopez → (García, 2021; López, 2019). false: no se ha podido
  const C = docCites(), cid = tag.slice(3), old = C[cid]; if (!old) return false;
  const L = await WD.list(), nid = L.filter(x => x.tag === tag).length > 1 ? uid() : '', c = JSON.parse(JSON.stringify(old)), was = old.ids.length;   // copiada y pegada en otro sitio: solo cambia esta
  const pad = k => { c[k] ||= []; while (c[k].length < c.ids.length) c[k].push(k === 'sec' ? 0 : ''); };
  for (const k of ['locs', 'pre', 'suf', 'sec']) if (k === 'locs' || c[k] || ex[k]?.some(Boolean)) pad(k);
  ids.forEach((id, i) => { if (c.ids.includes(id) && !locs[i] && !['pre', 'suf', 'sec'].some(k => ex[k]?.[i])) return;   // ya estaba, sin nada nuevo
    c.ids.push(id); c.locs.push(locs[i] || ''); for (const k of ['pre', 'suf', 'sec']) if (c[k]) c[k].push(ex[k]?.[i] || (k === 'sec' ? 0 : '')); });
  const added = c.ids.length > was; citeSecFix(c); delete c.tx;
  const txt = (x, D) => { const A = L.map(y => D[y.tag.slice(3)]).filter(Boolean); if (!A.includes(x)) A.push(x); const X = citeCtx(A); if (x.fn) for (const o of A.slice(0, A.indexOf(x))) if (o.fn) noteText(o, X); return citeText(x, X); };
  const t = txt(c, {...C, [nid || cid]: c}); c.tx = citeTxt(t);
  if (!await WD.joinCite(tag, t, tok, stay, nid && 'gp:' + nid)) return false;
  const D = docCites(); D[nid || cid] = c; DS.set('gpc')(D); DS.set('gp_last')(ids); await DS.save();
  const now = 'gp:' + (nid || cid), bib = await bibAfter(); if (!stay) await citeExit(now); GPW.relOf = ids.at(-1);
  if (!added) toast('Esa obra ya está en la cita.', 3000);
  else toast('Añadida a la cita de al lado' + bibTx(bib, ' y a la bibliografía.'), 3000, async () => { const E = docCites(), b = {...old}, t0 = txt(b, {...E, [nid || cid]: b}); b.tx = citeTxt(t0); E[nid || cid] = b; DS.set('gpc')(E); await WD.setCites(new Map([[now, t0]])); await DS.save(); if (autoBib()) await updateAll(true).catch(() => {}); toast('Deshecho.'); afterChange(); });
  afterChange(); return true;
}
const bibTx = (b, y) => b === 'late' ? '. Saldrá en la próxima bibliografía que pongas debajo.' : b ? y : '.';   // fin del aviso al citar
async function bibAfter() {   // tras citar, la bibliografía al día (y creada al final si aún no hay); las demás citas, también (letras y números)
  if (!autoBib() || !GPW.lib || manualUpd()) return false;   // en documentos largos, solo al pulsar Actualizar
  try { const r = await updateAll(true, 'end'), L = DS.get('gp_last') || []; return r && L.length && L.every(id => GPW.bibLate?.has(id)) ? 'late' : r; } catch (e) { console.debug('[bib]', e); return false; }
}
async function undoCites(tags, orig) {   // Deshacer: quita las citas recién puestas (o, con orig, vuelve a dejar el texto que había)
  if (orig) await WD.revertCc(orig); else for (const t of tags) await WD.removeCc(t);
  const C = docCites(); for (const t of tags) delete C[t.slice(3)]; DS.set('gpc')(C); await DS.save();
  if (autoBib()) await updateAll(true).catch(() => {});
  toast('Deshecho.'); afterChange();
}
async function updateAll(quiet, create, force) {   // no pisa las citas que cambiaste a mano (avisa); force = rehacerlas también
  if (!GPW.lib) return;
  const C = docCites(), L = await WD.list(), on = L.filter(x => !isBibTag(x.tag) && C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  const M = new Map(), mods = []; let dirty = false;
  for (const x of on) { const c = C[x.tag.slice(3)]; if (c.sec) { const a = JSON.stringify(c.pre); citeSecFix(c, X.o); if (a !== JSON.stringify(c.pre)) dirty = true; }
    const t = citeText(c, X), nt = citeTxt(t), cur = x.text ?? '';
    if (!force && (c.keep || (c.tx && cur !== c.tx && cur !== nt))) { if (!c.keep) mods.push({tag: x.tag, cur, nt}); continue; }   // tocada a mano
    if (nt !== cur) M.set(x.tag, t);
    if (c.tx !== nt || (force && c.keep)) { c.tx = nt; delete c.keep; dirty = true; } }
  if (M.size) await WD.setCites(M);
  if (dirty) { DS.set('gpc')(C); await DS.save(); }
  const BT = L.filter(x => isBibTag(x.tag)).map(x => x.tag); let bib = false, bm = [];   // cada bibliografía con sus obras y su título
  GPW.bibLate = null;
  if (BT.length) { const SP = bibSplit(X, L), H0 = DS.get('gpnh') || {}, H = Object.fromEntries(docNoCite().filter(id => !SP.cited.has(id)).map(id => [id, BT.includes(H0[id]) ? H0[id] : BT.find(t => SP.get(t).some(p => p.id === id))]).filter(x => x[1]));
    GPW.bibLate = new Set(SP.late.map(p => p.id)); if (JSON.stringify(H) !== JSON.stringify(H0)) { DS.set('gpnh')(H); await DS.save(); }
    const F = GPW.bibForce || new Set(); GPW.bibForce = null;
    const lay = bibLay(X, SP); if (JSON.stringify(lay) !== JSON.stringify(DS.get('gpbs') || null)) { DS.set('gpbs')(lay); await DS.save(); }   // las listas, para Typst y LaTeX
    for (const t of BT) { const h = bibHtml(X, t, SP); if (force || F.has(t) || bibMine(t, L.find(x => x.tag === t)?.text, h)) { await WD.setBib(h, false, t); bib = true; } else bm.push(t); } }   // no pisa texto ajeno
  else if (X.L.length && create) bib = await WD.setBib(bibHtml(X), create);
  GPW.mods = mods; GPW.bibMods = bm; drawMods();
  if (bm.length && quiet) toast(`${bm.length === 1 ? 'Una bibliografía tiene' : `${bm.length} bibliografías tienen`} texto que no escribió GPaper: no se ha tocado. Mira el aviso de arriba.`, 5000);
  if (!quiet) toast(`${on.length - mods.length} ${on.length - mods.length === 1 ? 'cita actualizada' : 'citas actualizadas'}${bib ? ' y la bibliografía' : ''}.` + (mods.length ? ` ${mods.length} cambiada${mods.length === 1 ? '' : 's'} a mano: mira el aviso de arriba.` : '') + (bm.length ? ' Una bibliografía tiene texto que no escribió GPaper: no se ha tocado.' : ''), mods.length || bm.length ? 5000 : 2500);
  afterChange(); return bib;
}
function drawMods() {   // aviso de citas cambiadas a mano: ir, mantener tu texto o volver a la de GPaper
  const b = $('#modb'), M = GPW.mods || [], B = GPW.bibMods || []; b.hidden = !M.length && !B.length; if (b.hidden) return;
  const bb = !B.length ? '' : `<b>✎ ${B.length === 1 ? 'La bibliografía tiene' : `${B.length} bibliografías tienen`} texto que no escribió GPaper</b><br><small>${nt(B.map(t => bibLbl(t)).join(', '))}: «Actualizar» no la toca, para no borrar ese texto. Si lo quieres, cópialo fuera antes de rehacerla.</small>
    <div class="acts2"><button class="mini" data-mod="bibgo">Ir</button><button class="mini" data-mod="bibredo" title="Borra lo que haya dentro y pone la lista de GPaper">Rehacer la bibliografía</button></div>`;   // bibliografías con texto ajeno
  b.innerHTML = (!M.length ? '' : `<b>✎ ${M.length === 1 ? 'Has cambiado a mano una cita' : `Has cambiado a mano ${M.length} citas`}</b><br><small>${M.slice(0, 2).map(m => nt(`«${m.cur}» (GPaper: «${m.nt}»)`)).join('<br>')}${M.length > 2 ? '…' : ''}</small>
    <div class="acts2"><button class="mini" data-mod="go">Ir</button><button class="mini" data-mod="keep" title="Actualizar no las tocará más">Mantener mi texto</button><button class="mini" data-mod="redo">Volver a la de GPaper</button></div>`) + (M.length && bb ? '<hr>' : '') + bb;
}
async function modDo(a) {
  if (a === 'bibgo' && GPW.bibMods?.length) return WD.goTo(GPW.bibMods[0], 0);
  if (a === 'bibredo' && GPW.bibMods?.length) { GPW.bibForce = new Set(GPW.bibMods); GPW.bibMods = []; await updateAll(true); return toast('Bibliografía rehecha. Si borró algo tuyo, Ctrl+Z en Word lo devuelve.', 5000); }
  const M = GPW.mods || []; if (!M.length) return;
  if (a === 'go') return WD.goTo(M[0].tag, 0);
  if (a === 'keep') { const C = docCites(); for (const m of M) if (C[m.tag.slice(3)]) C[m.tag.slice(3)].keep = true; DS.set('gpc')(C); await DS.save(); GPW.mods = []; drawMods(); return toast('Tu texto se queda. Para que GPaper la vuelva a hacer, edita la cita (cursor en ella).', 5000); }
  const C = docCites(); for (const m of M) if (C[m.tag.slice(3)]) delete C[m.tag.slice(3)].tx; DS.set('gpc')(C); await DS.save(); await updateAll(true);
  toast('Citas rehechas por GPaper.');
}
const ownTitle = P => { const ok = x => x && x.t && x.t.length <= 80 && (x.lv || BIB_RE.test(x.t)); return ok(P?.cur) ? P.cur.t : !P?.cur?.t && ok(P?.prev) ? P.prev.t : ''; };   // el cursor está en (o justo debajo de) un título
async function insertBib(here, tag = 'gp:bib', name, selT) {   // tag/name = otra bibliografía con su título; selT = el título que seleccionaste en Word (va debajo, sin otro)
  const C = docCites(), L0 = await WD.list(), on = L0.filter(x => C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  if (here) {   // «📍 La bibliografía va aquí»: se pone (o se mueve) donde está el cursor
    const own = selT || ownTitle(await WD.curParas().catch(() => null)), cfg = bibCfg(), b = {...(cfg[tag] || {})}, nw = tag !== 'gp:bib' && !L0.some(x => x.tag === tag);
    if (own) { b.h = ''; b.ha = 1; } else if (name != null) { b.h = name; delete b.ha; } else if (b.ha) { delete b.h; delete b.ha; }   // si ya tienes el título en el documento, la lista va sin otro
    const auto = nw && DS.get('gp_bpart') !== false; if (nw && !b.f && !auto) b.f = 'man';
    cfg[tag] = b; DS.put('gpb', cfg); if (auto) bibAutoOn(L0.filter(x => isBibTag(x.tag)).map(x => x.tag)); await DS.save();
    const had = await WD.dropBib(tag); await WD.setBib(bibHtml(X, tag, new Map()), true, tag); await updateAll(true);
    const tt = own ? ` Tu título «${own}» se queda y la lista va debajo, sin otro.` : '';
    toast(nw ? `Nueva bibliografía${b.h ? ` «${b.h}»` : ''}.${tt} ${auto && L0.some(x => isBibTag(x.tag)) ? 'Lleva las obras citadas encima, desde la anterior. Cámbialo' : 'Elige qué obras lleva'} en Documento → Bibliografías.` : (had ? 'Bibliografía movida aquí.' : X.L.length ? 'Bibliografía puesta aquí. Cada obra que cites entrará en ella.' : 'Aquí irá la bibliografía: cada obra que cites entrará en ella.') + tt, nw || own ? 6000 : 4000);
    if (nw) { GPW.bbOpen = true; drawDoc(); } afterChange(); return;
  }
  if (!X.L.length) return toast('Aún no hay citas en el documento.');
  if (L0.some(x => isBibTag(x.tag))) { await updateAll(true); return toast('Bibliografía rehecha.'); }
  await WD.setBib(bibHtml(X), true); toast('Bibliografía insertada. «Actualizar» la rehace.'); afterChange();
}
async function bibSet(tag, k, v) {   // el título (h) o qué obras (f) de una bibliografía
  const cfg = bibCfg(), b = {...(cfg[tag] || {})}; b[k] = v; if (k === 'f' && !v) delete b.f; if (k === 'h') delete b.ha; cfg[tag] = b; DS.put('gpb', cfg); await DS.save();
  await updateAll(true); toast(k === 'h' ? (v ? `Título: «${v}».` : 'Bibliografía sin título (deja el tuyo encima).') : 'Obras de la bibliografía cambiadas.'); drawDoc();
}
async function bibAssign(id, tag) {   // una obra va solo en esa bibliografía ('' = según lo que lleve cada una)
  const M = DS.get('gpbm') || {}; if (tag) M[id] = tag; else delete M[id]; DS.put('gpbm', M); await DS.save(); await updateAll(true); drawDoc();
}
async function bibDrop(tag) {   // quitar una bibliografía (no la principal si es la única); o un apartado
  const cfg = bibCfg(), sub = !!cfg[tag]?.p, gone = [tag, ...(sub ? [] : bibKids(tag))];
  if (!sub) await WD.dropBib(tag);
  for (const k of gone) delete cfg[k]; DS.put('gpb', cfg); const M = DS.get('gpbm') || {}; for (const k of Object.keys(M)) if (gone.includes(M[k])) delete M[k]; DS.put('gpbm', M);
  if (gone.includes(DS.get('gp_bl'))) DS.put('gp_bl', ''); await DS.save();
  await updateAll(true); toast((sub ? 'Apartado quitado.' : 'Bibliografía quitada.') + ' Sus obras siguen en las demás si les toca.', 4000); drawDoc(); drawCite();
}
async function bibUseSecs(tag) {   // un apartado por cada sección de bibliografía de GPaper (las que aún no tengan el suyo), enlazado: lleva sus papers y su nombre
  const L = bibL(); if (!L.length) return toast('En GPaper no hay secciones de bibliografía. Créalas en la ficha de un paper (📚 Bibliografía).', 5000);
  const cfg = bibCfg(), has = new Set(bibKids(tag).map(k => cfg[k]?.sec).filter(Boolean)), nw = L.filter(s => !has.has(s.id));
  if (!nw.length) return toast('Ya tiene un apartado por cada sección de bibliografía.', 3500);
  if (!bibKids(tag).length && (!cfg[tag]?.f && !bibAuto() || cfg[tag]?.f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};   // lo que no va en ninguna, directamente bajo el título
  for (const s of nw) cfg[tag + '#' + uid()] = {f: 'b:' + s.id, p: tag, sec: s.id};
  DS.put('gpb', cfg); await DS.save(); await updateAll(true);
  toast(`${nw.length === 1 ? 'Un apartado' : nw.length + ' apartados'} con las secciones de bibliografía de GPaper. Lo que cambies allí se verá aquí al actualizar.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite();
}
const bibGone = () => Object.entries(bibCfg()).filter(([, c]) => c?.sec && !c.hn && !bibL().some(s => s.id === c.sec)).map(([k]) => k);
async function secOrder(o) {   // una orden para GPaper (crear una sección de bibliografía o cambiar la de un paper): un archivo en la carpeta oculta de Drive que GPaper aplica y borra al sincronizar
  if (!GPW.tok) { toast('Sin conexión con Google: el cambio se queda en este documento y no llega a GPaper.', 5000); return false; }
  const id = uid(), name = (GPW.pj === 'main' ? 'gpapers-word-s-' : `gpapers-p-${GPW.pj}-word-s-`) + id + '.json';
  try { await syUpload(GPW.tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordsec', v: 1, ...o, doc: docName(), at: new Date().toISOString()}), 'application/json'); return true; }
  catch (e) { console.debug('[sec]', e); toast('No se pudo mandar a GPaper: ' + (e.message || e), 5000); return false; }
}
/* v0.53: corregir los datos de un paper desde Word. Va a GPaper en un archivo (gpapers-word-e-<id>.json) que aplica al sincronizar; hasta entonces, aquí se ve ya
   corregido (edPend vuelve a aplicar los que siguen esperando). Con cada dato va el que había: si en GPaper se cambió entre medias, se queda el de GPaper. */
const edPre = () => GPW.pj === 'main' ? 'gpapers-word-e-' : `gpapers-p-${GPW.pj}-word-e-`;
const PED = [['title', 'Título'], ['authors', 'Autores, uno por línea (Apellidos, Nombre)'], ['year', 'Año'], ['pubDate', 'Fecha completa (2020-03-04)'], ['venue', 'Revista, editorial o sitio'], ['volume', 'Volumen'], ['issue', 'Número'], ['pages', 'Páginas'], ['editors', 'Editores, uno por línea'], ['publisher', 'Editorial del libro'], ['place', 'Lugar'], ['doi', 'DOI'], ['url', 'URL']];
const pedV = (p, k) => Array.isArray(p[k]) ? p[k].join('\n') : String(p[k] ?? '');
function pedSet(p, set, was) { let n = 0; for (const [k, v] of Object.entries(set || {})) if (PED.some(x => x[0] === k) && (!was || pedV(p, k) === String(was[k] ?? ''))) { p[k] = k === 'authors' || k === 'editors' ? String(v).split('\n').map(x => x.trim()).filter(Boolean) : k === 'year' ? (+v || '') : String(v); n++; } return n; }
async function edPend(tok, w) {
  const L = []; for (const f of (GPW.files || []).filter(f => f.name.startsWith(edPre()))) try { const j = await syGet(tok, f.id); if (syOk(j) && j.kind === 'wordedit') L.push(j); } catch (e) { console.debug('[edit]', e); }
  for (const j of L.sort((a, b) => String(a.at).localeCompare(String(b.at)))) { const p = (w.papers || []).find(x => x.id === j.pid); if (p) pedSet(p, j.set, j.was); }
}
async function pedSave(id, set) {
  const p = GPW.lib?.get(id); if (!p) return; if (!GPW.tok) return toast('Conecta con Google para corregir datos desde aquí, o ábrelo en GPaper.', 5000);
  const ks = Object.keys(set).filter(k => set[k] !== pedV(p, k)); if (!ks.length) return true;
  if (ks.includes('title') && !set.title) return toast('El título es obligatorio.', 4000); if (set.year && !/^\d{1,4}$/.test(set.year)) return toast('El año va con números: 2021.', 4000); if (set.url && !/^https?:\/\//i.test(set.url)) return toast('La URL debe empezar por http:// o https://', 4000);
  const S = Object.fromEntries(ks.map(k => [k, set[k]])), was = Object.fromEntries(ks.map(k => [k, pedV(p, k)])), oid = uid(), name = edPre() + oid + '.json';
  const r = await syUpload(GPW.tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordedit', v: 1, id: oid, pid: id, set: S, was, doc: docName(), at: new Date().toISOString()}), 'application/json'); if (r?.id) (GPW.files ||= []).push({id: r.id, name});
  pedSet(p, S); idb('readwrite', st => st.put({w: db, idx: GPW.idx, at: GPW.at}, 'gpw-lib:' + GPW.pj)).catch(() => {}); await updateAll(true).catch(() => {}); return true;
}
async function secMove(ids, sec) {   // los papers pasan a esa sección de bibliografía en GPaper ('' = ninguna); aquí se ve ya
  let n = 0; for (const id of ids) { const p = GPW.lib?.get(id); if (!p || (p.bibIds?.[0] || '') === sec) continue; if (await secOrder({op: 'set', pid: id, sec})) { if (sec) p.bibIds = [sec]; else delete p.bibIds; n++; } }
  return n;
}   // apartados cuya sección se borró en GPaper
async function bibSub(tag, name, gp) {   // un apartado dentro de una bibliografía (p. ej. «Fuentes primarias» dentro de «Bibliografía»); gp = también como sección de bibliografía en GPaper
  if (!name) return toast('Escribe el título del apartado.', 3000);
  if (gp) { const L = bibL(), same = L.find(s => s.name.trim().toLowerCase() === name.trim().toLowerCase()), cfg = bibCfg();   // si ya hay una con ese nombre, se enlaza a ella
    let sid = same?.id; if (!sid) { sid = uid(); if (!await secOrder({op: 'new', id: sid, name})) return; L.push({id: sid, name}); }
    if (!bibKids(tag).length && (!cfg[tag]?.f && !bibAuto() || cfg[tag]?.f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};
    cfg[tag + '#' + uid()] = {f: 'b:' + sid, p: tag, sec: sid, ...same ? {} : {hn: name}}; DS.put('gpb', cfg); await DS.save(); await updateAll(true);
    toast(same ? `Apartado «${name}», enlazado a la sección de bibliografía que ya tenías en GPaper.` : `Apartado «${name}» creado. GPaper añade la sección de bibliografía al sincronizar.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite(); return; }
  const cfg = bibCfg(), k = tag + '#' + uid(); if (!bibKids(tag).length && (!cfg[tag]?.f && !bibAuto() || cfg[tag]?.f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};   // lo que no va en un apartado, directamente bajo el título
  cfg[k] = {h: name, f: 'man', p: tag}; DS.put('gpb', cfg); await DS.save(); await updateAll(true);
  toast(`Apartado «${name}» creado. Elige qué obras lleva, o haz que las citas nuevas vayan a él.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite();
}
const blNow = () => { const b = DS.get('gp_bl'); return b && (b === 'gp:bib' || bibCfg()[b]) ? b : ''; };   // a qué lista van las citas nuevas ('' = según cada lista)
const blMark = c => { const b = blNow(); if (b) c.bl = b; return c; };
async function blSet(v) { DS.put('gp_bl', v); await DS.save(); toast(v ? `Las citas nuevas irán a «${bibLbl(v)}» hasta que lo cambies.` : 'Las citas nuevas van según lo que lleve cada lista.', 4000); drawCite(); drawDoc(); }
async function docIdsLoad() {   // papers que ya están en el documento (citados o solo en la bibliografía), para «Solo los del documento», la vista previa y cuántas veces
  const C = docCites(), S = new Set(docNoCite()), all = [], cnt = new Map();
  for (const x of await WD.list().catch(() => [])) { const c = C[x.tag.slice(3)]; if (!c) continue; all.push(c); for (const id of c.ids) { S.add(id); cnt.set(id, (cnt.get(id) || 0) + 1); } }
  GPW.docIds = S; GPW.docAll = all; GPW.docCnt = cnt; return S;
}
function afterChange() { docIdsLoad().then(() => drawCite()); clearTimeout(GPW.repT); GPW.repT = setTimeout(() => docReport().catch(e => console.debug('[word]', e)), 2500); if ($('#t-doc').classList.contains('on')) drawDoc(); if ($('#t-hl').classList.contains('on')) drawHl(); }

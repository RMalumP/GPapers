'use strict';
/* ===== GPapers para Word (v40.15; v40.16: subrayados, documento y lo citado a Drive; v40.19: Enter, lo seleccionado, solo en la bibliografía y @claves; v40.20: sugerencias al escribir @, atajos y ventana de búsqueda;
   v40.21: ir al PDF, revisar, notas en los dos sentidos, tabla de síntesis, notas al pie, esquema desde las secciones y progreso) =====
   Panel lateral de Word que lee la biblioteca de GPapers desde la carpeta oculta de Google Drive (el mismo ID de cliente y el mismo
   permiso drive.appdata que la app, servido desde el mismo origen) y usa los mismos archivos de la app (js/modelo.js, js/citas.js,
   js/persistencia.js, js/drive.js): las citas salen idénticas a las de GPapers, con los estilos propios incluidos.
   · Cada cita es un control de contenido de Word con la etiqueta «gp:<id>»; lo que cita (papers, páginas y forma) va en los ajustes
     del propio documento (Office settings, dentro del .docx), así que viaja con él a cualquier ordenador.
   · «Actualizar» vuelve a leer la biblioteca y rehace todas las citas y la bibliografía (control «gp:bib»): autores corregidos en
     GPapers, cambio de estilo, letras 2020a/2020b y la numeración de los estilos numéricos (por orden de primera cita).
   · Ajustes del documento: proyecto, estilo y «actualizar al abrir» (gp_pj, gp_style, gp_auto) y su identificador (gp_doc).
   Todo lo que toca Word pasa por WD (abajo): las pruebas lo sustituyen por un Word falso. */

const GPW = {v: '40.41', docAll: [], docCnt: new Map(), hlCol: '', prevId: '', rev: null, docIds: new Set(), only: '', tok: null, idx: null, files: null, pj: 'main', lib: null, at: '', group: [], hlPid: ''};
const $$ = s => [...document.querySelectorAll(s)];
let TOAST_T, UNDOW = null;
function toast(msg, ms = 2500, undo) {   // v40.27: aviso abajo; con «undo», un botón Deshacer mientras se ve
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
const docNoCite = () => (DS.get('gpn') || []).filter(id => GPW.lib?.has(id));   // v40.19: obras solo en la bibliografía (sin cita en el texto)
const isBibTag = t => /^gp:bib(:|$)/.test(t || '');   // v40.34: la bibliografía principal (gp:bib) y las demás (gp:bib:<id>)
const BIB_RE = /^(referencias|bibliograf|references|bibliography|obras citadas|works cited|fuentes|literatura citada)/i;
const bibCfg = () => DS.get('gpb') || {};   // v40.34: cada bibliografía (su etiqueta) → {h: título (sin h, el automático; '' = sin título), f: qué obras, ha: el título ya estaba en el documento}
const bibHead = tag => { const c = bibCfg()[tag], h = c?.h; if (h == null && c?.sec) { const s = bibL().find(x => x.id === c.sec); if (s) return s.name; if (c.hn) return c.hn; } return h != null ? h : DS.get('gp_lang') === 'en' ? 'References' : 'Referencias'; };   // en español salvo que el documento esté en inglés
const docStyle = () => { const s = DS.get('gp_style'); return STYLES[s] ? s : (STYLES[db.settings.mainStyle] ? db.settings.mainStyle : 'apa'); };
const docOpts = () => ({...defSettings().export, ...db.settings.export, style: docStyle(), ...(['es', 'en'].includes(DS.get('gp_lang')) ? {lang: DS.get('gp_lang')} : {})});   // v40.29: idioma por documento
function docId() { let d = DS.get('gp_doc'); if (!d) { d = uid(); DS.put('gp_doc', d); } return d; }

/* ---- Word: todo lo que toca el documento ---- */
const segs = t => String(t).replace(/\\\*/g, '\u0001').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map(s => /^\*\*.+\*\*$/.test(s) ? {t: s.slice(2, -2), b: 1} : /^\*.+\*$/.test(s) ? {t: s.slice(1, -1), i: 1} : {t: s}).map(x => ({...x, t: x.t.replace(/\u0001/g, '*')}));
const FN_OK = () => { try { return !!Office.context.requirements?.isSetSupported?.('WordApi', '1.5'); } catch (e) { return false; } };   // notas al pie (Word 2019 o posterior)
async function ccAll(ctx, props = 'items/tag,items/text') {   // los controles del documento y, si Word no los cuenta ahí, los de las notas al pie
  const C = ctx.document.contentControls; C.load(props); let F = null;
  let E = null; if (FN_OK()) { F = ctx.document.body.footnotes; F.load('items'); E = ctx.document.body.endnotes; E?.load?.('items'); }   // v40.29: y las notas al final
  await ctx.sync();
  const out = [...C.items], N = [...(F?.items || []), ...(E?.items || [])];
  if (N.length) { const L = N.map(f => { const c = f.body.contentControls; c.load(props); return c; }); await ctx.sync(); const seen = new Set(out.map(c => c.tag)); for (const c of L) for (const x of c.items) if (!seen.has(x.tag)) { seen.add(x.tag); out.push(x); } }
  return out;
}
const WD = {
  async insertCite(tag, t) {
    await Word.run(async ctx => {
      const sel = ctx.document.getSelection(), cc = sel.insertContentControl(); cc.tag = tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox';
      WD.fill(cc, t); cc.getRange('After').select(); await ctx.sync(); });
  },
  fill(cc, t) {   // texto con *cursiva* y **negrita** dentro del control
    cc.insertText('', 'Replace');
    for (const s of segs(t)) { const r = cc.insertText(s.t, 'End'); r.font.italic = !!s.i; r.font.bold = !!s.b; }
  },
  async list() {   // controles de GPapers, en el orden del documento
    return Word.run(async ctx => (await ccAll(ctx)).filter(c => /^gp:/.test(c.tag || '') && !/^gp:(ghost|tok)$/.test(c.tag)).map(c => ({tag: c.tag, text: c.text})));
  },
  async setCites(map) {   // tag → texto (con marcas)
    await Word.run(async ctx => { for (const c of await ccAll(ctx, 'items/tag')) if (map.has(c.tag)) WD.fill(c, map.get(c.tag)); await ctx.sync(); });
  },
  async setBib(html, insert, tag = 'gp:bib') {   // la bibliografía: se rehace en su control; si no hay, se crea (insert: true = donde está el cursor, 'end' = al final del documento)
    return Word.run(async ctx => {
      const C = ctx.document.contentControls; C.load('items/tag'); await ctx.sync(); let cc = C.items.find(c => c.tag === tag);
      if (!cc) { if (!insert) return false; const p = insert === 'end' ? ctx.document.body.insertParagraph('', 'End') : ctx.document.getSelection().insertParagraph('', 'After'); cc = p.getRange('Whole').insertContentControl(); cc.tag = tag; cc.title = 'Bibliografía de GPapers'; cc.appearance = 'BoundingBox'; }
      cc.insertHtml(html, 'Replace'); cc.load('text'); await ctx.sync(); bibMark(tag, cc.text); await DS.save(); return true; });   // v40.39: se apunta lo escrito (ver bibMine)
  },
  async dropBib(tag = 'gp:bib') {   // v40.27: quita la bibliografía de GPapers (para ponerla en otro sitio)
    return Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); C.items.forEach(c => c.delete(false)); await ctx.sync(); bibMark(tag, null); return C.items.length; });
  },
  async removeCc(tag) {   // v40.27: Deshacer una cita recién puesta
    return Word.run(async ctx => { const C = ctx.document.contentControls.getByTag(tag); C.load('items'); await ctx.sync(); C.items.forEach(c => c.delete(false)); await ctx.sync(); });
  },
  async revertCc(map) {   // v40.27: Deshacer «Convertir claves»: cada cita vuelve a ser el texto que había (tag → texto)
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
  async where() {   // [{tag, h: 'Capítulo › Apartado'}] de cada control de GPapers, en el orden del documento
    return Word.run(async ctx => {
      const P = ctx.document.body.paragraphs; P.load('items/text,items/styleBuiltIn'); await ctx.sync();
      const CC = P.items.map(p => { const c = p.contentControls; c.load('items/tag,items/text'); return c; }); await ctx.sync();
      const out = [], H = [];
      P.items.forEach((p, i) => { const lv = +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0);
        if (lv) { H.length = lv - 1; H[lv - 1] = p.text.trim(); return; }
        let pos = 0; const t = p.text || '';
        for (const c of CC[i].items) if (/^gp:/.test(c.tag || '') && !isBibTag(c.tag) && !/^gp:(ghost|tok)$/.test(c.tag)) { const k = c.text ? t.indexOf(c.text, pos) : -1; out.push({tag: c.tag, h: H.filter(Boolean).join(' › '), h1: H[0] || '', pre: k > 0 ? t.slice(Math.max(0, k - 3), k) : ''}); if (k >= 0) pos = k + c.text.length; } });
      return out; });
  },
  async curParas() {   // v40.34: el párrafo del cursor y el de antes (texto y nivel de título), para ver si ya hay un título de bibliografía
    return Word.run(async ctx => { const par = ctx.document.getSelection().paragraphs.getFirst(); par.load('text,styleBuiltIn'); const pv = par.getPreviousOrNullObject(); pv.load('text,styleBuiltIn'); await ctx.sync();
      const one = p => ({t: (p.text || '').trim(), lv: +(/^Heading(\d)$/.exec(p.styleBuiltIn || '')?.[1] || 0)});
      return {cur: one(par), prev: pv.isNullObject ? null : one(pv)}; });
  },
  async selection(strict) {   // v40.19: el texto seleccionado; sin selección, el párrafo donde está el cursor (p. ej. una entrada de la bibliografía)
    return Word.run(async ctx => { const sel = ctx.document.getSelection(); sel.load('text'); const par = sel.paragraphs.getFirst(); par.load('text'); await ctx.sync();
      return (sel.text || '').trim() || (strict ? '' : (par.text || '').trim()); });
  },
  async bibParas() {   // v40.19: los párrafos de la bibliografía: la de GPapers (control gp:bib) y una escrita a mano bajo un título «Referencias», «Bibliografía»…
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
  async insertNote(tag, t) {   // v40.21: la cita como nota al pie (el control va dentro de la nota)
    await Word.run(async ctx => { const sel = ctx.document.getSelection(), fn = DS.get('gp_fnk') === 'end' ? sel.insertEndnote('·') : sel.insertFootnote('·'), M = fn.body.search('·'); M.load('items'); await ctx.sync();
      const cc = M.items[0].insertContentControl(); cc.tag = tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox'; WD.fill(cc, t); await ctx.sync(); });
  },
  async insertTable(head, rows) {   // v40.21: tabla de síntesis; una celda {tag, t} lleva una cita viva
    await Word.run(async ctx => {
      const V = [head, ...rows.map(r => r.map(c => typeof c === 'string' ? c : ''))], tb = ctx.document.getSelection().insertTable(V.length, head.length, 'After', V); tb.headerRowCount = 1;
      rows.forEach((r, i) => r.forEach((c, j) => { if (typeof c === 'string') return; const cc = tb.getCell(i + 1, j).body.getRange('Whole').insertContentControl(); cc.tag = c.tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox'; WD.fill(cc, c.t); }));
      await ctx.sync(); });
  },
  async insertHeadings(names) {   // v40.21: un título 1 por sección, cada uno con un párrafo vacío debajo
    await Word.run(async ctx => { let last = ctx.document.getSelection();
      for (const n of names) { const h = last.insertParagraph(n, 'After'); h.styleBuiltIn = 'Heading1'; const q = h.insertParagraph('', 'After'); q.styleBuiltIn = 'Normal'; last = q; }
      await ctx.sync(); });
  },
  async words() {   // v40.21: palabras por capítulo (título 1), sin la bibliografía de GPapers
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
  docx() {   // v40.23: el documento entero (.docx, como está ahora); si este Word no lo da, el OOXML del cuerpo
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
  async citeAtCursor() {   // v40.21: la cita de GPapers donde está el cursor (su etiqueta)
    return Word.run(async ctx => { const c = ctx.document.getSelection().parentContentControlOrNullObject; c.load('tag'); await ctx.sync(); return c.isNullObject ? '' : c.tag || ''; });
  },
  async beforeCursor() {   // v40.20: el texto del párrafo desde su principio hasta el cursor
    return Word.run(async ctx => { const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')); r.load('text'); await ctx.sync(); return r.text || ''; });
  },
  async replaceBefore(tok, tag, t, stay) {   // v40.20: cambia el último «tok» antes del cursor por una cita; si no lo encuentra, la pone en el cursor
    return Word.run(async ctx => {   // stay (v40.27, al convertir sola una @clave): el cursor se queda donde estaba, detrás del espacio o la coma
      const sel = ctx.document.getSelection(), r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), M = r.search(tok.replace(/\t$/, '^t'), {matchCase: false}); M.load('items'); await ctx.sync();   // v40.28: con Tab detrás (^t en la búsqueda de Word)
      const cc = M.items.length ? M.items[M.items.length - 1].insertContentControl() : sel.insertContentControl(); cc.tag = tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox';
      WD.fill(cc, t); if (stay && M.items.length) sel.select('End'); else cc.getRange('After').select(); await ctx.sync(); return M.items.length > 0; });
  },
  async replaceKeys(conv) {   // v40.19: @claves y [@clave, p. 45] escritos en el texto → citas de GPapers. conv(texto, 'b' | 'a') → {tag, t} o nada
    return Word.run(async ctx => {
      const out = [];
      for (const [pat, kind] of [['\\[\\@*\\]', 'b'], ['\\[-\\@*\\]', 'b'], ['\\@[-A-Za-z0-9_:]{2,}', 'a']]) {
        const R = ctx.document.body.search(pat, {matchWildcards: true}); R.load('items/text'); await ctx.sync();
        for (const r of R.items) { const x = conv(r.text, kind); if (!x) continue; const cc = r.insertContentControl(); cc.tag = x.tag; cc.title = 'Cita de GPapers'; cc.appearance = 'BoundingBox'; WD.fill(cc, x.t); out.push({...x, orig: r.text}); }
        await ctx.sync();
      }
      return out; });
  },
  async typeUI(s, prev) {   // v40.28: al escribir la clave: la clave en color (control «gp:tok») y la sugerencia en gris detrás del cursor (control «gp:ghost»)
    return Word.run(async ctx => {   // s = {tok, ghost, color} o null (quitarlo todo); prev = el gris que había, para no borrar lo que se haya escrito dentro
      const G = ctx.document.contentControls.getByTag('gp:ghost'), T = ctx.document.contentControls.getByTag('gp:tok'); G.load('items/text,items/title'); T.load('items/title'); await ctx.sync();
      const S = [];
      for (const c of G.items) { const g = (c.title.split('|')[1]) || prev || ''; if (!g || c.text === g) c.delete(false); else { const M = c.search(g, {matchCase: true}); M.load('items'); S.push([c, M]); } }
      for (const c of T.items) { const col = c.title.split('|')[1]; if (col) c.font.color = col; c.delete(true); }
      if (S.length) { await ctx.sync(); for (const [c, M] of S) { M.items.at(-1)?.delete(); c.font.color = '#000000'; c.font.italic = false; c.delete(true); } }
      if (!s) { await ctx.sync(); return; }
      const sel = ctx.document.getSelection();
      if (s.color) { const r = sel.paragraphs.getFirst().getRange('Start').expandTo(sel.getRange('Start')), M = r.search(s.tok, {matchCase: false}); M.load('items/font/color'); await ctx.sync();
        const t = M.items.at(-1); if (t) { const col = t.font.color || '#000000', cc = t.insertContentControl(); cc.tag = 'gp:tok'; cc.title = 'Clave de GPapers|' + col; cc.appearance = 'Hidden'; cc.font.color = '#D6336C'; } }
      if (s.ghost) { const g = sel.getRange('End').insertText(s.ghost, 'After'), cc = g.insertContentControl(); cc.tag = 'gp:ghost'; cc.title = 'Sugerencia de GPapers (Tab la acepta)|' + s.ghost; cc.appearance = 'Hidden';
        cc.font.color = '#9AA0A6'; cc.font.italic = true; cc.getRange('Before').select(); }
      await ctx.sync(); });
  },
  async unlink() { return Word.run(async ctx => { let n = 0; for (const c of await ccAll(ctx, 'items/tag')) if (c.tag === 'gp:ghost') c.delete(false); else if (/^gp:/.test(c.tag || '')) { c.delete(true); if (c.tag !== 'gp:tok') n++; } await ctx.sync(); return n; }); },
};

/* ---- Google y Drive ---- */
const TOK_K = 'gpw-tok';
function tokGet() { try { const t = JSON.parse(localStorage.getItem(TOK_K)); if (t && t.exp > Date.now()) return t.t; } catch (e) {} return null; }
function tokAsk(inter) {
  const t = tokGet(); if (t) return Promise.resolve(t);
  return syGis().then(() => new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({client_id: SY_CFG.clientId, scope: 'https://www.googleapis.com/auth/drive.appdata',
    callback: r => { if (r && r.access_token) { try { localStorage.setItem(TOK_K, JSON.stringify({t: r.access_token, exp: Date.now() + (+r.expires_in - 60) * 1000})); } catch (e) {} ok(r.access_token); } else ko(Error((r && r.error) || 'denegado')); },
    error_callback: e => ko(Error((e && e.type) || 'cerrada'))}).requestAccessToken({prompt: inter ? '' : 'none'})));
}
async function libFromDrive(inter) {   // índice de proyectos + el proyecto del documento (copia completa y cambios sueltos, como la app)
  const tok = GPW.tok = await tokAsk(inter);
  const files = GPW.files = await syLs(tok), fi = files.find(f => f.name === SY_IDX);
  if (fi) { const j = await syGet(tok, fi.id); if (syOk(j) && j.idx) GPW.idx = j.idx; }
  const pj = GPW.pj = DS.get('gp_pj') || 'main', R = await syRemote(tok, files, syNames(pj));
  if (!R.w) throw Error('No hay biblioteca en Drive con esta cuenta. ¿Está activada la sincronización en GPapers?');
  libSet(R.w); idb('readwrite', st => st.put({w: R.w, idx: GPW.idx, at: GPW.at}, 'gpw-lib:' + pj)).catch(() => {});
}
async function libFromCache() { const c = await idb('readonly', st => st.get('gpw-lib:' + (DS.get('gp_pj') || 'main'))).catch(() => null); if (c && c.w) { GPW.idx = c.idx; libSet(c.w, c.at); return true; } return false; }
function libSet(w, at) {
  const S = GPW.idx?.settings || {};
  db = {...w, papers: (w.papers || []).map(p => NEWF({tagIds: [], sectionIds: [], notes: [], cites: {}, authors: [], ...p})), settings: {...defSettings(), ...S, export: {...defSettings().export, ...(S.export || {})}}};
  syncTypes(db.settings.customTypes || []); syncStyles(db.settings.customStyles || [], db.settings.export);
  GPW.lib = new Map(db.papers.map(p => [p.id, p])); GPW.at = at || new Date().toISOString();
  drawAll();
}
async function connect(inter) {
  stSet('<span class="dot busy"></span>Leyendo tu biblioteca…');
  try { await libFromDrive(inter); toast('Biblioteca al día.'); if (DS.get('gp_auto') && GPW.autoPend) { GPW.autoPend = false; await updateAll(); } }
  catch (e) { const had = GPW.lib || await libFromCache(); if (had) return stInfo('Sin conexión con Drive: uso lo último guardado.');
    const why = e.message === 'immediate_failed' || e.message === 'interaction_required' ? '' : e.message;   // v40.27: sin biblioteca, la bienvenida con los pasos
    stSet('<span class="dot off"></span>Sin conectar'); welcome(why); }
}
function welcome(why) {
  document.body.classList.toggle('nolib', !GPW.lib); $('#wel').hidden = !!GPW.lib; if (GPW.lib) return;
  $('#wConn').innerHTML = `<button class="pri" id="bConn">Entrar con Google</button>${why ? `<p class="small">⚠ No se pudo conectar (${esc(why)}). Prueba otra vez.</p>` : ''}`;
  $('#bConn').onclick = () => connect(true);
}
function stInfo(extra = '') {
  const pj = GPW.idx?.projects?.find(p => p.id === GPW.pj)?.name || 'Proyecto principal', n = db.papers.length, h = new Date(GPW.at).toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'});
  stSet(`<span class="dot${extra || !GPW.tok ? ' off' : ''}" title="${extra ? esc(extra) : GPW.tok ? 'Conectado con Google Drive' : 'Sin conectar con Google: uso la última copia'}"></span><button class="lnk pj" id="bPj" title="Cambiar de proyecto (Ajustes)">${esc(pj)}</button> · ${n} papers · <span title="Biblioteca leída a las ${h}">${h}</span>${extra ? ' · <b>sin conexión</b>' : ''}`);
  $('#bPj').onclick = () => tabGo('cfg');
  welcome();
}

/* ---- Textos de las citas ---- */
const pName = p => { const a = (p.authors || [])[0]; return a ? String(a).split(',')[0].trim() : (p.alias || p.title || ''); };
const sortK = p => p.sortKey?.trim() || pAuth((p.authors || []).slice(0, 1), p.authorType)[0]?.l || p.title || '';
const COLLW = new Intl.Collator('es');
function citeCtx(C) {   // lo que hace falta para escribir todas las citas: estilo, letras 2020a/2020b y números por orden de primera cita
  const o = docOpts(), seen = [], cited = new Set();
  for (const c of C) for (const id of c.ids) if (GPW.lib.has(id) && !cited.has(id)) { cited.add(id); seen.push(id); }
  for (const id of docNoCite()) if (!cited.has(id)) { cited.add(id); seen.push(id); }   // las de solo bibliografía, detrás (en los numéricos, los últimos números)
  const L = seen.map(id => GPW.lib.get(id)), sx = STYLES[o.style]?.dis ? yearSuffixes(L, o) : new Map(), num = new Map(seen.map((id, i) => [id, i + 1]));
  return {o, sx, num, L, seen: new Set()};
}
const noteSt = () => docStyle() === 'chicago_nb';
const fnMode = () => { const v = DS.get('gp_fn'); return v == null ? noteSt() : !!v; };   // v40.21: citas como notas al pie (por defecto, con Chicago notas)
const affix = (t, pre, suf) => {   // v40.29: prefijo y sufijo de una obra dentro de su cita: (véase García, 2021, p. 4, cursiva añadida)
  pre = String(pre || '').trim(); suf = String(suf || '').trim(); if (!pre && !suf) return t;
  const m = /^([(\[])(.*)([)\]])$/s.exec(t);
  if (m) return m[1] + (pre ? pre + ' ' : '') + m[2] + (suf ? ', ' + suf : '') + m[3];
  const n = /^(.*)\(([^()]*)\)$/s.exec(t);   // narrativa: García (2021) → véase García (2021, cursiva añadida)
  if (n) return (pre ? pre + ' ' : '') + n[1] + '(' + n[2] + (suf ? ', ' + suf : '') + ')';
  return (pre ? pre + ' ' : '') + t + (suf ? ', ' + suf : '');
};
const items = c => c.ids.map((id, i) => ({p: GPW.lib.get(id), loc: c.locs?.[i] || '', pre: c.pre?.[i] || '', suf: c.suf?.[i] || ''}));
function noteText(c, X) {   // la cita dentro de una nota al pie: Chicago, completa la primera vez y abreviada después; los demás estilos, sin paréntesis
  const P = items(c); if (P.some(x => !x.p)) return '[paper que ya no está en GPapers].';
  const prev = X.lastN; X.lastN = P.length === 1 ? P[0].p.id + '|' + (P[0].loc || '') : '';
  if (X.o.style === 'chicago_nb' && ibidOn() && P.length === 1 && prev && prev.split('|')[0] === P[0].p.id && X.seen.has(P[0].p.id)) {   // Chicago: misma obra que la nota anterior
    const {loc, pre, suf} = P[0], same = (prev.split('|')[1] || '') === (loc || ''), t = (same || !loc ? 'Ibid' : `Ibid., ${locLbl(loc, true)}`).replace(/\.$/, '');
    return (pre ? pre + ' ' + t.toLowerCase() : t) + (suf ? ', ' + suf : '') + '.'; }
  const T = P.map(({p, loc, pre, suf}) => { const o = {...X.o, ys: X.sx.get(p.id) || ''}, V = STYLES[X.o.style].inText(p, o, loc);
    let t; if (X.o.style === 'chicago_nb') { t = (X.seen.has(p.id) ? V[1] || V[0] : V[0]).t; X.seen.add(p.id); }
    else t = V[0].t.replace(/^\((.*)\)$/, '$1').replace(/^\[(.*)\]$/, '$1');
    t = t.replace(/\.\s*$/, ''); return (pre ? pre + ' ' : '') + t + (suf ? ', ' + suf : ''); });
  const out = T.join('; ') + '.'; return out[0] ? out[0].toUpperCase() + out.slice(1) : out;
}
const lastIds = () => (DS.get('gp_last') || []).filter(id => GPW.lib?.has(id));   // v40.29: lo último que citaste («ibid»)
const isIbid = q => { q = nrm(q).replace(/ /g, ''); return q.length >= 3 && 'ibid'.startsWith(q) && lastIds().length > 0; };
const ibidOn = () => DS.get('gp_ibid') !== false;   // notas: «Ibid.» si la nota es de la misma obra que la anterior
const keepSorted = () => DS.get('gp_sort') !== false;   // v40.29: las obras de un grupo, ordenadas (APA 8.12); se puede apagar
function citeText(c, X) {   // c = {ids, locs, m, fn, pre, suf}
  if (c.fn) return noteText(c, X);
  const st = X.o.style, numSt = isNum(X.o) || STYLES[st].order === 'list';
  let P = items(c);
  if (P.some(x => !x.p)) return '[paper que ya no está en GPapers]';
  if (P.length > 1 && keepSorted()) P.sort(numSt ? (a, b) => X.num.get(a.p.id) - X.num.get(b.p.id) : (a, b) => COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0));   // en un grupo: por orden alfabético (APA 8.12) o por número
  const one = ({p, loc, pre, suf}) => {
    const o = {...X.o, ys: X.sx.get(p.id) || ''}, V = STYLES[st].inText(p, o, loc);
    let t = c.m === 'n' ? (V.find(v => /Narrativa|Creador|mencionado/.test(v.k)) || V[0]).t : V[0].t;
    if (c.m === 'y' && !numSt) t = `(${p.year || (o.lang === 'en' ? 'n.d.' : 's. f.')}${o.ys || ''}${loc ? ', ' + locLbl(loc) : ''})`;
    return affix(t.replace(/([[(])n\b/, '$1' + X.num.get(p.id)).replace(/^ⁿ$/, String(X.num.get(p.id))), pre, suf);
  };
  const T = P.map(one);
  if (T.length === 1) return T[0];
  if (c.m === 'n') return T.join('; ');
  if (/^\[/.test(T[0])) return T.join(', ');   // IEEE: [1], [2]
  const inner = T.map(t => t.replace(/^\((.*)\)$/, '$1'));
  return '(' + inner.join(/^\d/.test(inner[0]) ? ',' : '; ') + ')';
}
const BIB_O = [['style', 'Como manda el estilo'], ['az', 'Autor, de la A a la Z'], ['za', 'Autor, de la Z a la A'], ['cite', 'Por aparición en el texto'], ['old', 'Por año, del más antiguo al más reciente'], ['new', 'Por año, del más reciente al más antiguo'], ['title', 'Por título, de la A a la Z']];
const BIB_N = [['style', 'Como manda el estilo'], ['yes', 'Numerada (1., 2., 3.…)'], ['no', 'Sin números']];
const BIB_D = [['off', 'El nombre entero en cada obra'], ['———', 'Raya larga: ——— (2021)'], ['—', 'Raya: — (2021)'], ['-', 'Guion: - (2021)']];
async function bibOrd(k, x, v) {   // v40.38: orden (o), números (n) y autor repetido (d) de una lista (k) o de la regla general (k = '*')
  if (k === '*') { const G = {...(DS.get('gp_bo') || {})}; if (v) G[x] = v; else delete G[x]; DS.put('gp_bo', G); }
  else { const cfg = bibCfg(), b = {...(cfg[k] || {})}; if (v) b[x] = v; else delete b[x]; cfg[k] = b; DS.put('gpb', cfg); }
  await DS.save(); await updateAll(true);
  const lb = {o: BIB_O, n: BIB_N, d: BIB_D}[x].find(z => z[0] === v)?.[1] || 'como la regla general';
  toast(`${k === '*' ? 'Toda la bibliografía' : '«' + bibLbl(k) + '»'}: ${lb.toLowerCase()}.`, 3500); drawDoc(); try { drawCfg(); } catch (e) {}
}
const ordSel = (k, x, glob) => { const v = k === '*' ? (DS.get('gp_bo') || {})[x] || '' : bibCfg()[k]?.[x] || '', O = {o: BIB_O, n: BIB_N, d: BIB_D}[x];
  return `<select data-bo="${esc(k)}|${x}">${glob ? '' : `<option value="">Como la regla general</option>`}${O.map(([a, l]) => `<option value="${esc(a)}"${v === a || (glob && !v && a === (x === 'd' ? 'off' : 'style')) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`; };
const ordBox = (k, glob) => `<details class="bbd"><summary>${glob ? 'Regla general: orden, números y autor repetido' : 'Orden y números'}</summary><label>Orden ${ordSel(k, 'o', glob)}</label><label>Números ${ordSel(k, 'n', glob)}</label><label>Varias obras del mismo autor ${ordSel(k, 'd', glob)}</label></details>`;
const bibOpt = (k, x) => { const v = bibCfg()[k]?.[x]; if (v != null && v !== '') return v; const g = (DS.get('gp_bo') || {})[x]; return g != null && g !== '' ? g : x === 'd' ? false : 'style'; };   // v40.38: orden (o), numeración (n) y raya del autor repetido (d): de la lista, si no de la regla general
const sameAu = (a, b) => (a.authors || []).length > 0 && JSON.stringify(a.authors) === JSON.stringify(b.authors) && (a.authorType || '') === (b.authorType || '');
function dashAu(t, prev, g = '———') {   // v40.38: la misma autoría que la entrada anterior → «———» en vez de los nombres (como en muchas revistas)
  let k = 0; while (k < t.length && k < prev.length && t[k] === prev[k]) k++;
  const c = t.slice(0, k), a = c.lastIndexOf(' ('), b = c.lastIndexOf('. '), cut = Math.max(a, b >= 0 ? b + 1 : -1);
  if (cut < 2) return t;
  const rest = t.slice(cut); return g + (rest.startsWith(' (') ? '' : '.') + rest;
}
function bibHtml(X, tag = 'gp:bib', SP = null) {   // v40.34: tag = qué bibliografía (su título); SP = bibSplit (sus obras y las de sus apartados; sin SP, todas)
  const o = X.o, st = o.style, S = STYLES[st], F = "font-family:'Times New Roman',serif;font-size:12pt";
  const EX = new Set(DS.get('gpx') || []), keep = P => P.filter(p => !(S.omit && S.omit(p)) && !EX.has(p.id));   // v40.29: obras quitadas a mano de la bibliografía
  const stNum = isNum(o) || S.order === 'list', az = (a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0) || String(X.sx.get(a.id) || '').localeCompare(X.sx.get(b.id) || '') || COLLW.compare(a.title, b.title);
  const srt = (L, k) => { const m = bibOpt(k, 'o'), y = p => +String(p.year || '').match(/\d{4}/)?.[0] || 0;   // v40.38: el orden que elijas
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
  const kids = SP ? bibKids(tag).map(k => { const h = bibHead(k); return (h ? sub(h) : '') + list(keep(SP.get(k) || []), k); }).join('') : '';   // v40.36: los apartados, dentro
  if (kids) return (H ? head(H) : '') + list(L, tag) + kids;
  if (S.sections) return (own ? head(own) : '') + S.sections(srt(L, tag), o).map(s => head(s.h) + (s.lines ? s.lines.map(l => `<p style="${F}">${citeHtml(l)}</p>`).join('') : list(s.L, tag))).join('');
  return (H ? head(H) : '') + (L.length ? list(L, tag) : H ? '' : `<p style="${F};color:#888888">[Bibliografía de GPapers: aún sin obras]</p>`);
}
function bibLay(X, SP) {   // v40.41: para Typst y LaTeX (el paquete y la extensión de VS Code): cada lista (bibliografía o apartado), su título y sus obras, como en Word
  const o = X.o, S = STYLES[o.style], EX = new Set(DS.get('gpx') || []), stNum = isNum(o) || S.order === 'list';
  return SP.slots.map(t => { const c = bibCfg()[t] || {}, ob = bibOpt(t, 'o'), nb = bibOpt(t, 'n'), d = bibOpt(t, 'd');
    const fx = !!S.sections || !['style', stNum ? 'cite' : 'az'].includes(ob) || !['style', stNum ? 'yes' : 'no'].includes(nb) || (!!d && d !== 'off');   // orden, números o raya propios: Typst copia la lista de Word
    return {t, ...(c.p ? {p: c.p} : {}), h: bibHead(t) || '', ids: (SP.get(t) || []).filter(p => !(S.omit && S.omit(p)) && !EX.has(p.id)).map(p => p.id), ...(fx ? {fx: 1} : {})}; });
}
const BIB_F = () => [['all', 'Todas las obras del documento'], ['none', 'Ninguna (solo el título y sus apartados)'], ['part', 'Las citadas en su parte (desde la bibliografía anterior)'], ['man', 'Solo las que le asignes (sus citas u obras elegidas)'], ['rest', 'Las que no van en ninguna otra'],
  ...bibL().map(s => ['b:' + s.id, 'Sección de bibliografía: ' + s.name]), ...db.sections.map(s => ['s:' + s.id, 'Sección: ' + s.name]), ...db.tags.map(t => ['t:' + t.id, 'Etiqueta: ' + t.name]),
  ...[...new Set(db.papers.map(p => p.type).filter(Boolean))].map(t => ['y:' + t, 'Tipo: ' + (TYPES[t] || t)])];
const bibKids = tag => Object.keys(bibCfg()).filter(k => bibCfg()[k]?.p === tag);   // v40.36: los apartados de una bibliografía (gp:bib#<id>), en el orden en que los creaste
function bibSlots(L) {   // v40.36: cada bibliografía del documento y, detrás, sus apartados
  const tags = L.filter(x => isBibTag(x.tag)).map(x => x.tag); if (!tags.length) tags.push('gp:bib');
  return tags.flatMap(t => [t, ...bibKids(t)]);
}
const bibLbl = k => { const c = bibCfg()[k], n = bibHead(k) || (c?.ha ? 'tu título de encima' : 'sin título'); return c?.p ? (bibHead(c.p) || 'Bibliografía') + ' › ' + n : n; };
function bibSplit(X, L) {   // v40.34: qué obras van en cada bibliografía del documento (L = los controles en orden: citas y bibliografías); v40.36: y en cada apartado
  const C = docCites(), tags = L.filter(x => isBibTag(x.tag)).map(x => x.tag), cfg = bibCfg(), M = DS.get('gpbm') || {};
  if (!tags.length) tags.push('gp:bib');
  const slots = bibSlots(L), has = new Set(slots), top = k => cfg[k]?.p || k;
  const part = new Map(tags.map(t => [t, new Set()])), tg = new Map(); let k = 0;   // las citas de cada parte: hasta su bibliografía (las de después de la última, a la última)
  for (const x of L) { if (isBibTag(x.tag)) { k++; continue; } const c = C[x.tag.slice(3)]; if (!c) continue;
    for (const id of c.ids) { part.get(tags[Math.min(k, tags.length - 1)]).add(id); if (c.bl && has.has(c.bl)) { if (!tg.has(id)) tg.set(id, new Set()); tg.get(id).add(c.bl); } } }   // v40.36: la cita dice a qué lista va
  const fit = (f, p, t) => !f || f === 'all' || (f === 'part' ? part.get(top(t))?.has(p.id) : f.startsWith('b:') ? (p.bibIds || []).includes(f.slice(2)) : f.startsWith('s:') ? (p.sectionIds || []).includes(f.slice(2)) : f.startsWith('t:') ? (p.tagIds || []).includes(f.slice(2)) : f.startsWith('y:') ? p.type === f.slice(2) : false);
  const out = new Map(slots.map(t => [t, []])), placed = new Set(), rest = slots.filter(t => cfg[t]?.f === 'rest');
  for (const p of X.L) { const m = M[p.id]; if (m && out.has(m)) { out.get(m).push(p); placed.add(p.id); continue; }
    if (tg.has(p.id)) { for (const t of tg.get(p.id)) out.get(t).push(p); placed.add(p.id); continue; }
    for (const t of slots) if (cfg[t]?.f !== 'rest' && fit(cfg[t]?.f, p, t)) { out.get(t).push(p); placed.add(p.id); } }
  const lost = []; for (const p of X.L) if (!placed.has(p.id)) { if (rest.length) rest.forEach(t => out.get(t).push(p)); else lost.push(p); }
  out.lost = lost; out.slots = slots; return out;
}

/* v40.39: GPapers solo rehace una bibliografía si su texto es el que escribió la última vez (o ya es el nuevo). Si dentro hay texto que no puso GPapers
   (lo escribiste tú, o el documento llegó con un control «gp:bib» alrededor de otro texto), no se pisa: avisa y tú decides. */
const bibSig = t => { const d = document.createElement('textarea'); d.innerHTML = String(t || ''); return syHash(d.value.replace(/\s+/g, '')); };
function bibMark(tag, text) { const m = {...(DS.get('gpbt') || {})}; if (text == null) delete m[tag]; else m[tag] = bibSig(text); DS.set('gpbt')(m); }
const bibMine = (tag, cur, html) => { const c = String(cur || '').replace(/\s+/g, ''), s = bibSig(cur); return !c || s === (DS.get('gpbt') || {})[tag] || s === bibSig(html.replace(/<[^>]+>/g, '')); };

/* ---- Insertar y actualizar ---- */
const manualUpd = () => !!DS.get('gp_man');
const autoBib = () => DS.get('gp_autob') !== false;   // v40.27: cada obra citada entra sola en la bibliografía (por defecto, sí)
async function insertCite(ids, locs, m, ex = {}) {   // ex = {pre: [...], suf: [...]} (v40.29)
  const cid = uid(), C = docCites(), fn = fnMode() && FN_OK(), af = {...(ex.pre?.some(Boolean) ? {pre: ex.pre} : {}), ...(ex.suf?.some(Boolean) ? {suf: ex.suf} : {})};
  C[cid] = blMark(fn ? {ids, locs, m: 'p', fn: true, ...af} : {ids, locs, m, ...af}); DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([C[cid]]), X = citeCtx(all);
  if (fn) for (const o of all.slice(0, -1)) if (o.fn) noteText(o, X);   // las notas de antes: abreviada e «Ibid.» salen bien a la primera
  const t0 = citeText(C[cid], X); C[cid].tx = citeTxt(t0); DS.set('gp_last')(ids); DS.set('gpc')(C); await (fn ? WD.insertNote : WD.insertCite)('gp:' + cid, t0); await DS.save();
  const bib = await bibAfter();
  toast('Cita insertada' + (bib ? ' y añadida a la bibliografía.' : '.'), 2500, () => undoCites(['gp:' + cid])); afterChange();
}
async function bibAfter() {   // v40.27: tras citar, la bibliografía al día (y creada al final si aún no hay); las demás citas, también (letras y números)
  if (!autoBib() || !GPW.lib || manualUpd()) return false;   // v40.29: en documentos largos, solo al pulsar Actualizar
  try { return await updateAll(true, 'end'); } catch (e) { console.debug('[bib]', e); return false; }
}
async function undoCites(tags, orig) {   // v40.27: Deshacer: quita las citas recién puestas (o, con orig, vuelve a dejar el texto que había)
  if (orig) await WD.revertCc(orig); else for (const t of tags) await WD.removeCc(t);
  const C = docCites(); for (const t of tags) delete C[t.slice(3)]; DS.set('gpc')(C); await DS.save();
  if (autoBib()) await updateAll(true).catch(() => {});
  toast('Deshecho.'); afterChange();
}
async function updateAll(quiet, create, force) {   // v40.29: no pisa las citas que cambiaste a mano (avisa); force = rehacerlas también
  if (!GPW.lib) return;
  const C = docCites(), L = await WD.list(), on = L.filter(x => !isBibTag(x.tag) && C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  const M = new Map(), mods = []; let dirty = false;
  for (const x of on) { const c = C[x.tag.slice(3)], t = citeText(c, X), nt = citeTxt(t), cur = x.text ?? '';
    if (!force && (c.keep || (c.tx && cur !== c.tx && cur !== nt))) { if (!c.keep) mods.push({tag: x.tag, cur, nt}); continue; }   // tocada a mano
    if (nt !== cur) M.set(x.tag, t);
    if (c.tx !== nt || (force && c.keep)) { c.tx = nt; delete c.keep; dirty = true; } }
  if (M.size) await WD.setCites(M);
  if (dirty) { DS.set('gpc')(C); await DS.save(); }
  const BT = L.filter(x => isBibTag(x.tag)).map(x => x.tag); let bib = false, bm = [];   // v40.34: cada bibliografía con sus obras y su título
  if (BT.length) { const SP = bibSplit(X, L), F = GPW.bibForce || new Set(); GPW.bibForce = null;
    const lay = bibLay(X, SP); if (JSON.stringify(lay) !== JSON.stringify(DS.get('gpbs') || null)) { DS.set('gpbs')(lay); await DS.save(); }   // v40.41: las listas, para Typst y LaTeX
    for (const t of BT) { const h = bibHtml(X, t, SP); if (force || F.has(t) || bibMine(t, L.find(x => x.tag === t)?.text, h)) { await WD.setBib(h, false, t); bib = true; } else bm.push(t); } }   // v40.39: no pisa texto ajeno
  else if (X.L.length && create) bib = await WD.setBib(bibHtml(X), create);
  GPW.mods = mods; GPW.bibMods = bm; drawMods();
  if (bm.length && quiet) toast(`${bm.length === 1 ? 'Una bibliografía tiene' : `${bm.length} bibliografías tienen`} texto que no escribió GPapers: no se ha tocado. Mira el aviso de arriba.`, 5000);
  if (!quiet) toast(`${on.length - mods.length} ${on.length - mods.length === 1 ? 'cita actualizada' : 'citas actualizadas'}${bib ? ' y la bibliografía' : ''}.` + (mods.length ? ` ${mods.length} cambiada${mods.length === 1 ? '' : 's'} a mano: mira el aviso de arriba.` : '') + (bm.length ? ' Una bibliografía tiene texto que no escribió GPapers: no se ha tocado.' : ''), mods.length || bm.length ? 5000 : 2500);
  afterChange(); return bib;
}
function drawMods() {   // v40.29: aviso de citas cambiadas a mano: ir, mantener tu texto o volver a la de GPapers
  const b = $('#modb'), M = GPW.mods || [], B = GPW.bibMods || []; b.hidden = !M.length && !B.length; if (b.hidden) return;
  const bb = !B.length ? '' : `<b>✎ ${B.length === 1 ? 'La bibliografía tiene' : `${B.length} bibliografías tienen`} texto que no escribió GPapers</b><br><small>${B.map(t => esc(bibLbl(t))).join(', ')}: «Actualizar» no la toca, para no borrar ese texto. Si lo quieres, cópialo fuera antes de rehacerla.</small>
    <div class="acts2"><button class="mini" data-mod="bibgo">Ir</button><button class="mini" data-mod="bibredo" title="Borra lo que haya dentro y pone la lista de GPapers">Rehacer la bibliografía</button></div>`;   // v40.39: bibliografías con texto ajeno
  b.innerHTML = (!M.length ? '' : `<b>✎ ${M.length === 1 ? 'Has cambiado a mano una cita' : `Has cambiado a mano ${M.length} citas`}</b><br><small>${M.slice(0, 2).map(m => `«${esc(m.cur)}» (GPapers: «${esc(m.nt)}»)`).join('<br>')}${M.length > 2 ? '…' : ''}</small>
    <div class="acts2"><button class="mini" data-mod="go">Ir</button><button class="mini" data-mod="keep" title="Actualizar no las tocará más">Mantener mi texto</button><button class="mini" data-mod="redo">Volver a la de GPapers</button></div>`) + (M.length && bb ? '<hr>' : '') + bb;
}
async function modDo(a) {
  if (a === 'bibgo' && GPW.bibMods?.length) return WD.goTo(GPW.bibMods[0], 0);
  if (a === 'bibredo' && GPW.bibMods?.length) { GPW.bibForce = new Set(GPW.bibMods); GPW.bibMods = []; await updateAll(true); return toast('Bibliografía rehecha. Si borró algo tuyo, Ctrl+Z en Word lo devuelve.', 5000); }
  const M = GPW.mods || []; if (!M.length) return;
  if (a === 'go') return WD.goTo(M[0].tag, 0);
  if (a === 'keep') { const C = docCites(); for (const m of M) if (C[m.tag.slice(3)]) C[m.tag.slice(3)].keep = true; DS.set('gpc')(C); await DS.save(); GPW.mods = []; drawMods(); return toast('Tu texto se queda. Para que GPapers la vuelva a hacer, edita la cita (cursor en ella).', 5000); }
  const C = docCites(); for (const m of M) if (C[m.tag.slice(3)]) delete C[m.tag.slice(3)].tx; DS.set('gpc')(C); await DS.save(); await updateAll(true);
  toast('Citas rehechas por GPapers.');
}
const ownTitle = P => { const ok = x => x && x.t && x.t.length <= 80 && (x.lv || BIB_RE.test(x.t)); return ok(P?.cur) ? P.cur.t : !P?.cur?.t && ok(P?.prev) ? P.prev.t : ''; };   // v40.34: el cursor está en (o justo debajo de) un título
async function insertBib(here, tag = 'gp:bib', name, selT) {   // v40.34: tag/name = otra bibliografía con su título; v40.37: selT = el título que seleccionaste en Word (va debajo, sin otro)
  const C = docCites(), L0 = await WD.list(), on = L0.filter(x => C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  if (here) {   // v40.27: «📍 La bibliografía va aquí»: se pone (o se mueve) donde está el cursor
    const own = selT || ownTitle(await WD.curParas().catch(() => null)), cfg = bibCfg(), b = {...(cfg[tag] || {})}, nw = tag !== 'gp:bib' && !L0.some(x => x.tag === tag);
    if (own) { b.h = ''; b.ha = 1; } else if (name != null) { b.h = name; delete b.ha; } else if (b.ha) { delete b.h; delete b.ha; }   // si ya tienes el título en el documento, la lista va sin otro
    if (nw && !b.f) b.f = 'man';
    cfg[tag] = b; DS.put('gpb', cfg); await DS.save();
    const had = await WD.dropBib(tag); await WD.setBib(bibHtml(X, tag, new Map()), true, tag); await updateAll(true);
    const tt = own ? ` Tu título «${own}» se queda y la lista va debajo, sin otro.` : '';
    toast(nw ? `Nueva bibliografía${b.h ? ` «${b.h}»` : ''}.${tt} Elige qué obras lleva en Documento → Bibliografías.` : (had ? 'Bibliografía movida aquí.' : X.L.length ? 'Bibliografía puesta aquí. Cada obra que cites entrará en ella.' : 'Aquí irá la bibliografía: cada obra que cites entrará en ella.') + tt, nw || own ? 6000 : 4000);
    if (nw) { GPW.bbOpen = true; drawDoc(); } afterChange(); return;
  }
  if (!X.L.length) return toast('Aún no hay citas en el documento.');
  if (L0.some(x => isBibTag(x.tag))) { await updateAll(true); return toast('Bibliografía rehecha.'); }
  await WD.setBib(bibHtml(X), true); toast('Bibliografía insertada. «Actualizar» la rehace.'); afterChange();
}
async function bibSet(tag, k, v) {   // v40.34: el título (h) o qué obras (f) de una bibliografía
  const cfg = bibCfg(), b = {...(cfg[tag] || {})}; b[k] = v; if (k === 'h') delete b.ha; cfg[tag] = b; DS.put('gpb', cfg); await DS.save();
  await updateAll(true); toast(k === 'h' ? (v ? `Título: «${v}».` : 'Bibliografía sin título (deja el tuyo encima).') : 'Obras de la bibliografía cambiadas.'); drawDoc();
}
async function bibAssign(id, tag) {   // v40.34: una obra va solo en esa bibliografía ('' = según lo que lleve cada una)
  const M = DS.get('gpbm') || {}; if (tag) M[id] = tag; else delete M[id]; DS.put('gpbm', M); await DS.save(); await updateAll(true); drawDoc();
}
async function bibDrop(tag) {   // v40.34: quitar una bibliografía (no la principal si es la única); v40.36: o un apartado
  const cfg = bibCfg(), sub = !!cfg[tag]?.p, gone = [tag, ...(sub ? [] : bibKids(tag))];
  if (!sub) await WD.dropBib(tag);
  for (const k of gone) delete cfg[k]; DS.put('gpb', cfg); const M = DS.get('gpbm') || {}; for (const k of Object.keys(M)) if (gone.includes(M[k])) delete M[k]; DS.put('gpbm', M);
  if (gone.includes(DS.get('gp_bl'))) DS.put('gp_bl', ''); await DS.save();
  await updateAll(true); toast((sub ? 'Apartado quitado.' : 'Bibliografía quitada.') + ' Sus obras siguen en las demás si les toca.', 4000); drawDoc(); drawCite();
}
async function bibUseSecs(tag) {   // v40.40: un apartado por cada sección de bibliografía de GPapers (las que aún no tengan el suyo), enlazado: lleva sus papers y su nombre
  const L = bibL(); if (!L.length) return toast('En GPapers no hay secciones de bibliografía. Créalas en la ficha de un paper (📚 Bibliografía).', 5000);
  const cfg = bibCfg(), has = new Set(bibKids(tag).map(k => cfg[k]?.sec).filter(Boolean)), nw = L.filter(s => !has.has(s.id));
  if (!nw.length) return toast('Ya tiene un apartado por cada sección de bibliografía.', 3500);
  if (!bibKids(tag).length && (!cfg[tag]?.f || cfg[tag].f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};   // lo que no va en ninguna, directamente bajo el título
  for (const s of nw) cfg[tag + '#' + uid()] = {f: 'b:' + s.id, p: tag, sec: s.id};
  DS.put('gpb', cfg); await DS.save(); await updateAll(true);
  toast(`${nw.length === 1 ? 'Un apartado' : nw.length + ' apartados'} con las secciones de bibliografía de GPapers. Lo que cambies allí se verá aquí al actualizar.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite();
}
const bibGone = () => Object.entries(bibCfg()).filter(([, c]) => c?.sec && !c.hn && !bibL().some(s => s.id === c.sec)).map(([k]) => k);
async function secOrder(o) {   // v40.40: una orden para GPapers (crear una sección de bibliografía o cambiar la de un paper): un archivo en la carpeta oculta de Drive que GPapers aplica y borra al sincronizar
  if (!GPW.tok) { toast('Sin conexión con Google: el cambio se queda en este documento y no llega a GPapers.', 5000); return false; }
  const id = uid(), name = (GPW.pj === 'main' ? 'gpapers-word-s-' : `gpapers-p-${GPW.pj}-word-s-`) + id + '.json';
  try { await syUpload(GPW.tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordsec', v: 1, ...o, doc: docName(), at: new Date().toISOString()}), 'application/json'); return true; }
  catch (e) { console.debug('[sec]', e); toast('No se pudo mandar a GPapers: ' + (e.message || e), 5000); return false; }
}
async function secMove(ids, sec) {   // v40.40: los papers pasan a esa sección de bibliografía en GPapers ('' = ninguna); aquí se ve ya
  let n = 0; for (const id of ids) { const p = GPW.lib?.get(id); if (!p || (p.bibIds?.[0] || '') === sec) continue; if (await secOrder({op: 'set', pid: id, sec})) { if (sec) p.bibIds = [sec]; else delete p.bibIds; n++; } }
  return n;
}   // v40.40: apartados cuya sección se borró en GPapers
async function bibSub(tag, name, gp) {   // v40.36: un apartado dentro de una bibliografía (p. ej. «Fuentes primarias» dentro de «Bibliografía»); v40.40: gp = también como sección de bibliografía en GPapers
  if (!name) return toast('Escribe el título del apartado.', 3000);
  if (gp) { const L = bibL(), same = L.find(s => s.name.trim().toLowerCase() === name.trim().toLowerCase()), cfg = bibCfg();   // si ya hay una con ese nombre, se enlaza a ella
    let sid = same?.id; if (!sid) { sid = uid(); if (!await secOrder({op: 'new', id: sid, name})) return; L.push({id: sid, name}); }
    if (!bibKids(tag).length && (!cfg[tag]?.f || cfg[tag].f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};
    cfg[tag + '#' + uid()] = {f: 'b:' + sid, p: tag, sec: sid, ...same ? {} : {hn: name}}; DS.put('gpb', cfg); await DS.save(); await updateAll(true);
    toast(same ? `Apartado «${name}», enlazado a la sección de bibliografía que ya tenías en GPapers.` : `Apartado «${name}» creado. GPapers añade la sección de bibliografía al sincronizar.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite(); return; }
  const cfg = bibCfg(), k = tag + '#' + uid(); if (!bibKids(tag).length && (!cfg[tag]?.f || cfg[tag].f === 'all')) cfg[tag] = {...(cfg[tag] || {}), f: 'rest'};   // lo que no va en un apartado, directamente bajo el título
  cfg[k] = {h: name, f: 'man', p: tag}; DS.put('gpb', cfg); await DS.save(); await updateAll(true);
  toast(`Apartado «${name}» creado. Elige qué obras lleva, o haz que las citas nuevas vayan a él.`, 5000); GPW.bbOpen = true; drawDoc(); drawCite();
}
const blNow = () => { const b = DS.get('gp_bl'); return b && (b === 'gp:bib' || bibCfg()[b]) ? b : ''; };   // v40.36: a qué lista van las citas nuevas ('' = según cada lista)
const blMark = c => { const b = blNow(); if (b) c.bl = b; return c; };
async function blSet(v) { DS.put('gp_bl', v); await DS.save(); toast(v ? `Las citas nuevas irán a «${bibLbl(v)}» hasta que lo cambies.` : 'Las citas nuevas van según lo que lleve cada lista.', 4000); drawCite(); drawDoc(); }
async function docIdsLoad() {   // papers que ya están en el documento (citados o solo en la bibliografía), para «Solo los del documento», la vista previa y cuántas veces
  const C = docCites(), S = new Set(docNoCite()), all = [], cnt = new Map();
  for (const x of await WD.list().catch(() => [])) { const c = C[x.tag.slice(3)]; if (!c) continue; all.push(c); for (const id of c.ids) { S.add(id); cnt.set(id, (cnt.get(id) || 0) + 1); } }
  GPW.docIds = S; GPW.docAll = all; GPW.docCnt = cnt; return S;
}
function afterChange() { docIdsLoad().then(() => drawCite()); clearTimeout(GPW.repT); GPW.repT = setTimeout(() => docReport().catch(e => console.debug('[word]', e)), 2500); if ($('#t-doc').classList.contains('on')) drawDoc(); if ($('#t-hl').classList.contains('on')) drawHl(); }

/* ---- Pestaña Subrayados (v40.16) ---- */
const annsOf = p => ['pdf', 'pdf2'].flatMap(k => (p?.[k]?.ann || []).filter(a => a.t).map(a => ({...a, ep: isEpub(p[k].name)}))).sort((a, b) => a.p - b.p || Math.max(...b.q.filter((_, i) => i % 2)) - Math.max(...a.q.filter((_, i) => i % 2)));
const mdPlain = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/^#+\s*/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/^>\s?/gm, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const notesOf = p => [...(String(p?.general || '').trim() ? [{id: 'gen', t: mdPlain(p.general), s: 'Notas generales'}] : []), ...(p?.notes || []).filter(n => mdPlain(n.content)).map(n => ({id: n.id, t: mdPlain(n.content), s: db.sections.find(x => x.id === n.sectionId)?.name || 'Sin sección'}))];
function drawHl() {   // v40.27: buscar en todos los subrayados y notas, filtrar por color, y los papers en un desplegable
  const P = db.papers.filter(p => annsOf(p).length || notesOf(p).length).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  if (!P.some(p => p.id === GPW.hlPid)) GPW.hlPid = P[0]?.id || '';
  $('#hlP').innerHTML = P.length ? P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.hlPid ? 'selected' : ''}>${esc(pName(p))} (${esc(p.year || 's. f.')}) · ${esc(shortT(p.alias || p.title, 6))}${GPW.docIds.has(p.id) ? ' ❝' : ''}</option>`).join('') : '<option value="">Ningún paper tiene subrayados ni notas</option>';
  const q = nrm($('#hlQ').value), col = GPW.hlCol, used = DS.get('gpq') || {}, W = q.split(' ').filter(Boolean), hit = t => W.every(w => nrm(t).includes(w));
  const mark = t => { let h = esc(t); for (const w of W) if (w.length > 2) h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); return h; };
  const one = (p, all) => { const A = annsOf(p).filter(a => (!col || a.c === col) && (!W.length || hit(a.t + ' ' + (a.m || '')))), N = col ? [] : notesOf(p).filter(n => !W.length || hit(n.t + ' ' + n.s));
    if (all && !A.length && !N.length) return '';
    return (all ? `<div class="hlh">${esc(pName(p))} (${esc(p.year || 's. f.')}) · ${esc(shortT(p.alias || p.title, 6))}</div>` : '')
      + A.map(a => `<div class="hl${used[a.id] ? ' used' : ''}" style="--c:${esc(a.c)}" data-a="${esc(a.id)}" data-p="${esc(p.id)}" tabindex="0" title="Clic: insertar entre comillas con su cita y página"><q>${mark(a.t)}</q><small>${a.ep ? 'cap.' : 'p.'} ${a.p + 1}${a.m ? ' · ' + esc(a.m) : ''}</small></div>`).join('')
      + (N.length ? (all ? '' : '<h4>Notas</h4>') + N.map(n => `<div class="hl nt" data-nt="${esc(n.id)}" data-p="${esc(p.id)}" tabindex="0" title="Clic: insertar la nota como párrafo de borrador, con su cita al final"><small>${esc(n.s)}</small><span>${mark(shortTxtW(n.t, 60))}</span></div>`).join('') : ''); };
  const cur = GPW.lib?.get(GPW.hlPid), C = [...new Set((W.length ? P.flatMap(annsOf) : annsOf(cur)).map(a => a.c).filter(Boolean))];
  $('#hlP').hidden = !!W.length;
  $('#hlC').innerHTML = C.length > 1 ? `<button class="all${col ? '' : ' on'}" data-col="">Todos</button>` + C.map(c => `<button style="--c:${esc(c)}" class="${c === col ? 'on' : ''}" data-col="${esc(c)}" title="Solo los de este color"></button>`).join('') : '';
  const h = W.length ? P.map(p => one(p, true)).join('') : cur ? one(cur, false) : '';
  $('#hlList').innerHTML = h || (W.length || col ? '<p class="small">Nada con esa búsqueda.</p>' : P.length ? '' : '<p class="small">Cuando subrayes PDF o escribas notas en GPapers, salen aquí para insertarlos con su cita.</p>');
  $('#bSendN').hidden = !cur || !!W.length;
}
const shortTxtW = (t, n) => { const w = String(t).split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : t; };
async function insertNoteW(nid, pid) {   // v40.21: una nota del paper como borrador, con su cita al final
  const p = GPW.lib.get(pid || GPW.hlPid), n = notesOf(p).find(x => x.id === nid); if (!n) return;
  await WD.insertQuote(n.t.replace(/[.\s]+$/, '') + ' ', false); await insertCite([p.id], [''], 'p');
}
async function sendNote() {   // v40.21: lo seleccionado en Word, como nota del paper en GPapers (un archivo por nota; GPapers lo recoge al sincronizar y lo borra)
  const p = GPW.lib?.get(GPW.hlPid); if (!p) return toast('Elige primero el paper.');
  const t = await WD.selection(); if (!t) return toast('Selecciona en Word el texto que quieres mandar.');
  if (!GPW.tok) return toast('Conecta con Google para mandar notas.', 4000);
  const id = uid(), name = (GPW.pj === 'main' ? 'gpapers-word-n-' : `gpapers-p-${GPW.pj}-word-n-`) + id + '.json';
  await syUpload(GPW.tok, null, name, JSON.stringify({app: 'gpapers', kind: 'wordnote', v: 1, id, pid: p.id, text: t.slice(0, 20000), doc: docName(), at: new Date().toISOString()}), 'application/json');
  toast(`Mandado a las notas de ${pName(p)} (${p.year || 's. f.'}). GPapers lo añade al sincronizar.`, 4000);
}
async function insertHl(aid, pid) {
  const p = GPW.lib.get(pid || GPW.hlPid), a = annsOf(p).find(x => x.id === aid); if (!a) return;
  const o = docOpts(), en = o.lang === 'en', t = String(a.t).replace(/\s+/g, ' ').trim(), block = /^apa|^derecho/.test(o.style) && t.split(' ').length >= 40;
  await WD.insertQuote(block ? (/[.!?…]$/.test(t) ? t : t + '.') + ' ' : (en ? `“${t}” ` : `«${t}» `), block);
  const U = DS.get('gpq') || {}; U[aid] = 1; DS.set('gpq')(U);
  await insertCite([p.id], [(a.ep ? 'cap. ' : '') + (a.p + 1)], 'p');
}

/* ---- v40.23: exportar a Typst. El lector del documento está en Rust (typst/conversor) compilado a WebAssembly (typst/gpapers/conversor.wasm):
   el mismo archivo lo usará Typst como plugin para leer el .docx directamente. Aquí se le habla con el protocolo de plugins de Typst. ---- */
let CONV = null;
async function conv() {
  if (CONV) return CONV;
  let mem = null, args = [], res = null;
  const env = {typst_env: {
    wasm_minimal_protocol_write_args_to_buffer: ptr => { const m = new Uint8Array(mem.buffer); let o = ptr; for (const a of args) { m.set(a, o); o += a.length; } },
    wasm_minimal_protocol_send_result_to_host: (ptr, len) => { res = new Uint8Array(mem.buffer, ptr, len).slice(); }}};
  const r = await fetch(new URL('../typst/gpapers/conversor.wasm', location.href)); if (!r.ok) throw Error('no se pudo cargar el conversor');
  const {instance: I} = await WebAssembly.instantiate(await r.arrayBuffer(), env); mem = I.exports.memory;
  const enc = new TextEncoder();
  const call = (fn, ...A) => { args = A.map(a => typeof a === 'string' ? enc.encode(a) : a); res = null; const c = I.exports[fn](...args.map(a => a.length)); const out = res || new Uint8Array(); if (c !== 0) throw Error(new TextDecoder().decode(out)); return out; };
  return CONV = {call};
}
const typEsc = t => String(t || '').replace(/[\\#*_`$<>@\[\]~]/g, '\\$&');
async function exportTypst() {
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  const st = $('#tyCit').value, pl = $('#tyPl').value, C = docCites(), {P, bib, gpk} = await tyKeys();
  const [docx, cv, plant] = await Promise.all([WD.docx(), conv(), fetch(new URL('../typst/gpapers/plantilla.typ', location.href)).then(r => { if (!r.ok) throw Error('plantilla'); return r.text(); })]);
  const o = {gpc: C, gpk, gpn: docNoCite(), gpbs: DS.get('gpbs'), gp_style: docStyle(), bib: 'refs.bib', en: docOpts().lang === 'en', ...(st === 'texto' ? {estilo: 'texto'} : {})};
  const j = JSON.parse(new TextDecoder().decode(cv.call('convertir', docx, JSON.stringify(o))));
  const nom = docName().replace(/\.docx?$/i, '') || 'documento', lang = o.en ? 'en' : 'es';
  const head = `// Exportado de Word con GPapers (${new Date().toLocaleDateString('es-ES')}). El diseño está en plantilla.typ.\n#import "plantilla.typ": ${pl}\n#show: ${pl}.with(\n  titulo: [${j.titulo || typEsc(nom)}],\n` + (j.subtitulo ? `  subtitulo: [${j.subtitulo}],\n` : '') + (j.autor ? `  autor: [${typEsc(j.autor)}],\n` : '') + (pl === 'tesis' ? `  indice: ${!j.typ.includes('#outline()')},\n` : '') + `  lang: "${lang}",\n)\n\n`;
  const files = [[nom + '/main.typ', head + j.typ + '\n'], [nom + '/plantilla.typ', plant]];
  files.push([nom + '/LEEME.txt', TY_LEEME.replace(/\n/g, '\r\n')]);
  if (bib) files.push([nom + '/refs.bib', bib + '\n']);
  for (const im of j.imagenes) { try { files.push([nom + '/' + im.archivo, cv.call('parte', docx, im.parte)]); } catch (e) { j.avisos.push('No se pudo sacar la imagen ' + im.parte); } }
  const z = zipStore(files), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([z], {type: 'application/zip'})); a.download = nom + '-typst.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  let dr = '';
  if (GPW.tok) try { await tySync(true); dr = ' El .bib queda en tu Drive.'; } catch (e) { j.avisos.push('No se pudo guardar el .bib en Drive: ' + e.message); }
  else j.avisos.push('Sin conectar con Google, el .bib no se ha guardado en Drive.');
  GPW.tyAv = j.avisos; expDone('Typst'); toast(`Descargado ${nom}-typst.zip: ábrelo en typst.app o en VS Code.` + dr + (j.avisos.length ? ` ${j.avisos.length} avisos en Exportar.` : ''), 5000);
  if ($('#t-exp').classList.contains('on')) drawExp();
  return {files: files.map(f => f[0]), j};
}

/* ---- v40.26: exportar a LaTeX con el mismo lector (formato «latex»): main.tex completo (biblatex con el estilo equivalente), refs.bib e imágenes ---- */
const TEX_ST = {apa: 'apa', apa2: 'apa', ieee: 'ieee', chicago_af: 'authoryear', chicago_nb: 'verbose-note', mla: 'mla', vancouver: 'numeric-comp', vancouver2: 'numeric-comp', une_nf: 'iso-authoryear', une_num: 'iso-numeric'};
async function exportLatex() {
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  const st = $('#txCit').value, pl = $('#txPl').value, C = docCites(), {bib, gpk} = await tyKeys();
  const [docx, cv] = await Promise.all([WD.docx(), conv()]);
  const o = {formato: 'latex', plantilla: pl, gpc: C, gpk, gpn: docNoCite(), gpbs: DS.get('gpbs'), gp_style: docStyle(), bib: 'refs.bib', en: docOpts().lang === 'en', ...(st === 'texto' ? {estilo: 'texto'} : {})};
  const j = JSON.parse(new TextDecoder().decode(cv.call('convertir', docx, JSON.stringify(o))));
  const nom = docName().replace(/\.docx?$/i, '') || 'documento';
  const files = [[nom + '/main.tex', j.tex], [nom + '/LEEME.txt', TX_LEEME.replace(/\n/g, '\r\n')]];
  if (bib && j.estilo) files.push([nom + '/refs.bib', bib + '\n']);
  for (const im of j.imagenes) { try { files.push([nom + '/' + im.archivo, cv.call('parte', docx, im.parte)]); } catch (e) { j.avisos.push('No se pudo sacar la imagen ' + im.parte); } }
  const z = zipStore(files), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([z], {type: 'application/zip'})); a.download = nom + '-latex.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  GPW.tyAv = j.avisos; expDone('LaTeX'); toast(`Descargado ${nom}-latex.zip: súbelo a Overleaf o compílalo con pdfLaTeX y Biber.` + (j.avisos.length ? ` ${j.avisos.length} avisos en Exportar.` : ''), 5000);
  if ($('#t-exp').classList.contains('on')) drawExp();
  return {files: files.map(f => f[0]), j};
}
const TX_LEEME = `Exportado de Word con GPapers. main.tex es tu documento, refs.bib las referencias e imagenes/ las figuras.

EN OVERLEAF (en el navegador)
1. Entra en overleaf.com > New Project > Upload Project y sube este .zip tal cual.
2. Abre main.tex y pulsa Recompile. Overleaf ya usa Biber para la bibliografía.
Si cambias datos de un paper en GPapers, vuelve a exportar y sustituye refs.bib.

EN TU ORDENADOR (TeX Live o MiKTeX)
pdflatex main
biber main
pdflatex main
pdflatex main

Las citas usan biblatex con el estilo más parecido al de GPapers (se cambia en la línea \\usepackage[style=...]{biblatex}).
Con «Igual que en Word», las citas y la bibliografía se copian como texto y no hace falta Biber.
`;

/* ---- v40.24: el .bib de cada documento exportado, en la carpeta privada de Drive (solo lo ve GPapers). GPapers lo rehace con la biblioteca
   al día (mismas claves) y lo escribe en la carpeta del ordenador que elijas para VS Code, o lo baja para typst.app. ---- */
async function tyKeys() {   // los papers del documento (citados y solo en la bibliografía), su BibTeX y sus claves; las claves ya usadas se mantienen
  const C = docCites(), L = await WD.list().catch(() => []), ids = new Set(docNoCite());
  for (const x of L) for (const id of C[x.tag.slice(3)]?.ids || []) ids.add(id);
  const K0 = DS.get('gpk') || {}, P = [...ids].map(id => GPW.lib.get(id)).filter(Boolean), bib = P.length ? bibtex(P.map(p => K0[p.id] ? {...p, key: K0[p.id]} : p)) : '';
  const gpk = P.length ? Object.fromEntries(BIB_KEYS) : {};
  if (JSON.stringify(gpk) !== JSON.stringify(K0)) { DS.put('gpk', gpk); await DS.save().catch(() => {}); }   // las claves van en el documento: el paquete de Typst las lee de ahí
  return {P, bib, gpk};
}
/* v40.25: con el paquete de Typst (leer el .docx en vivo), el .bib se mantiene al día sin exportar: tras cada cambio, si el documento ya usa Typst */
async function tySync(force) {
  if (!GPW.tok || !GPW.lib || !(force || DS.get('gpk'))) return false;
  const {P, bib, gpk} = await tyKeys(), o = {doc: {id: docId(), name: docName(), dir: docName().replace(/\.docx?$/i, '') || 'documento'}, keys: gpk, ids: P.map(p => p.id), bib}, sig = syHash(JSON.stringify(o));
  if (sig !== GPW.tySig) { await tyDrive(o); GPW.tySig = sig; }
  return true;
}
async function tyLive() {
  if (!GPW.tok) return toast('Conecta primero con Google (arriba): el .bib va a tu Drive y GPapers lo escribe en tu carpeta.', 5000);
  await tySync(true); toast('Listo: GPapers mantendrá refs.bib al día. En main.typ: #docx(read("' + docName() + '", encoding: none), bib: read("refs.bib")).', 8000);
}
const tyName = () => (GPW.pj === 'main' ? 'gpapers-typst-' : `gpapers-p-${GPW.pj}-typst-`) + docId() + '.json';
async function tyDrive(o) {
  const name = tyName(), body = JSON.stringify({app: 'gpapers', kind: 'typst', v: 1, pj: GPW.pj, at: new Date().toISOString(), ...o});
  const f = (GPW.files || []).find(x => x.name === name) || (await syLs(GPW.tok, `name = '${name}'`))[0];
  const r = await syUpload(GPW.tok, f?.id, name, body, 'application/json'); if (!f && r?.id) (GPW.files ||= []).push({id: r.id, name});
}
const TY_LEEME = `Exportado de Word con GPapers. main.typ es tu texto, plantilla.typ el diseño y refs.bib las referencias.

EN TYPST.APP (en el navegador)
1. Entra en typst.app y crea un proyecto vacío.
2. Arrastra todos los archivos de esta carpeta al panel de archivos (izquierda).
3. Abre main.typ: la vista previa sale a la derecha.
Si cambias datos de un paper en GPapers: GPapers > Configuración > Citas > Typst > «refs.bib» y sube el archivo otra vez (sustituye al anterior).

EN VS CODE (en tu ordenador)
1. Descomprime esta carpeta donde quieras (por ejemplo, en Documentos).
2. En VS Code instala la extensión «Tinymist Typst».
3. Archivo > Abrir carpeta, abre main.typ y pulsa el icono de vista previa (arriba a la derecha).
Para que refs.bib se actualice solo: GPapers > Configuración > Citas > Typst > «Carpeta para VS Code» y elige la carpeta que CONTIENE esta (GPapers escribe <esta carpeta>/refs.bib al sincronizar).

Los datos de la portada (universidad, director, fecha...) se escriben en la cabecera de main.typ.
`;

/* ---- v40.21: ir al PDF en la página citada ---- */
function openPdf(pid, loc) {
  const p = GPW.lib?.get(pid); if (!p) return;
  const n = p.pdf ? 1 : p.pdf2 ? 2 : 0; if (!n) return toast('Este paper no tiene PDF en GPapers.');
  const pg = /cap|párr|sec|fig|tabla/i.test(loc || '') ? 0 : +(/\d+/.exec(loc || '') || [0])[0];
  const u = new URL('../index.html', location.href); u.searchParams.set('vw', JSON.stringify({pj: GPW.pj, kind: 'paper', id: pid, n, ...(pg ? {pg} : {})}));
  window.open(u.href, '_blank'); return u.href;
}
async function pdfAtCursor() {
  const tag = await WD.citeAtCursor().catch(() => ''), c = tag && docCites()[tag.slice(3)];
  if (!c) return toast('Pon el cursor dentro de una cita de GPapers.');
  return openPdf(c.ids[0], c.locs?.[0] || '');
}

/* ---- v40.21: revisar antes de entregar ---- */
async function review() {   // v40.27: cada aviso lleva qué hacer (Ir a la cita, Insertar, Actualizar o Convertir); devuelve los textos
  const by = await docState(), C = docCites(), out = [], X = citeCtx([...by.keys()].filter(id => GPW.lib.has(id)).map(id => ({ids: [id]}))), lb = p => citeTxt(citeText({ids: [p.id], locs: [''], m: 'n'}, X));
  const ok = [...by.keys()].filter(id => GPW.lib.has(id)).map(id => GPW.lib.get(id)), add = (t, L, k = 'w', a = '') => L.length && out.push({t: t + ': ' + L.join(', ') + '.', k, a});
  const lit = [...by.entries()].filter(([id]) => GPW.lib.has(id)).flatMap(([id, L]) => L.filter(x => !x.loc && /[»”"]\s?$/.test(x.pre)).map(x => ({x, p: GPW.lib.get(id)})));
  add('Cita literal (entre comillas) sin página', lit.map(({x, p}) => `${lb(p)}${x.h ? ' (' + x.h + ')' : ''}`), 'w', lit[0] ? 'go:' + lit[0].x.tag : '');
  add('Sin año', ok.filter(p => !String(p.year || '').trim()).map(lb));
  add('Sin autor', ok.filter(p => !(p.authors || []).length && p.authorType !== 'sin_autor').map(p => shortT(p.title, 6)));
  add('Artículo sin DOI', ok.filter(p => p.type === 'articulo' && !p.doi).map(lb));
  const R = ok.filter(p => p.retracted); add('Retractado según OpenAlex', R.map(lb), 'e', R[0] ? 'go:' + by.get(R[0].id)[0].tag : '');
  const gone = [...by.keys()].filter(id => !GPW.lib.has(id)); if (gone.length) out.push({t: `${gone.length} ${gone.length === 1 ? 'cita es de un paper borrado' : 'citas son de papers borrados'}.`, k: 'e', a: 'go:' + by.get(gone[0])[0].tag});
  const T = new Map(); for (const p of ok) { const k = nrm(p.title); if (T.has(k)) out.push({t: `Posible duplicado: ${lb(T.get(k))} y ${lb(p)} (mismo título).`, k: 'w', a: ''}); else T.set(k, p); }
  const L = await WD.list().catch(() => []), BB = L.filter(x => isBibTag(x.tag));
  if (ok.length && !BB.length) out.push({t: 'Falta la bibliografía: pulsa «Insertar bibliografía».', k: 'w', a: 'bib'});
  else if (BB.length) { const Xb = citeCtx(L.filter(x => C[x.tag.slice(3)]).map(x => C[x.tag.slice(3)])), SP = bibSplit(Xb, L), d = document.createElement('div');
    if (BB.some(bib => { d.innerHTML = bibHtml(Xb, bib.tag, SP); return d.textContent.replace(/\s+/g, '') !== String(bib.text || '').replace(/\s+/g, ''); })) out.push({t: 'La bibliografía no está al día: pulsa «Actualizar todo».', k: 'w', a: 'upd'});
    if (SP.lost.length) out.push({t: `${SP.lost.length === 1 ? 'Una obra no sale' : SP.lost.length + ' obras no salen'} en ninguna bibliografía: ${SP.lost.slice(0, 4).map(lb).join(', ')} (Documento → Bibliografías).`, k: 'w', a: ''}); }
  const keys = ((await WD.bodyText().catch(() => '')).match(/(^|[\s(\[;])-?@[A-Za-z][-\w:]*/g) || []).map(x => x.trim());
  if (keys.length) out.push({t: `@claves sin convertir: ${[...new Set(keys)].slice(0, 6).join(', ')} (pulsa «@ Convertir claves»).`, k: 'w', a: 'keys'});
  GPW.rev = out; await drawDoc(); return out.map(x => x.t);
}
async function revFix(a) {   // el botón de cada aviso de la revisión
  if (a.startsWith('go:')) return WD.goTo(a.slice(3), 0);
  if (a === 'bib') await insertBib(); else if (a === 'upd') await updateAll(); else if (a === 'keys') { const n = await convertKeys(); if (n) await updateAll(true); }
  await review();
}

/* ---- v40.21: tabla de síntesis ---- */
async function insertTable() {
  const src = $('#tbSrc').value, [k, id] = src.split(':'), cols = $$('#tbCols input:checked').map(x => x.value);
  const P = (k === 's' ? db.papers.filter(p => p.sectionIds.includes(id)) : k === 't' ? db.papers.filter(p => p.tagIds.includes(id)) : $$('#list .it').map(e => GPW.lib.get(e.dataset.id)).filter(Boolean))
    .sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0) || COLLW.compare(a.title, b.title)).slice(0, 60);
  if (!P.length) return toast('No hay papers con esa elección.');
  const H = {venue: 'Revista o editorial', type: 'Tipo', tags: 'Etiquetas', snotes: 'Notas de la sección', gen: 'Notas generales'};
  const C = docCites(), cell = (p, c) => c === 'venue' ? p.venue || '' : c === 'type' ? (TYPES[p.type] || CTYPES.get(p.type)?.name || p.type || '') : c === 'tags' ? p.tagIds.map(tagName).filter(Boolean).join(', ')
    : c === 'snotes' ? shortTxtW(p.notes.filter(n => k === 's' ? n.sectionId === id : true).map(n => mdPlain(n.content)).join(' · '), 80) : shortTxtW(mdPlain(p.general), 80);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean), rows = P.map(p => { const cid = uid(); C[cid] = {ids: [p.id], locs: [''], m: 'n'}; all.push(C[cid]); return [{tag: 'gp:' + cid, cid}, ...cols.map(c => cell(p, c))]; });
  const X = citeCtx(all); rows.forEach(r => { r[0].t = citeText(C[r[0].cid], X); delete r[0].cid; });
  DS.set('gpc')(C); await WD.insertTable(['Autor (año)', ...cols.map(c => H[c])], rows); await DS.save(); await bibAfter();
  toast(`Tabla con ${P.length} papers.`); afterChange();
}

/* ---- v40.21: esquema desde las secciones y progreso de escritura ---- */
async function insertOutline() {
  if (!db.sections.length) return toast('No tienes secciones en GPapers.');
  await WD.insertHeadings(db.sections.map(s => s.name)); toast(`${db.sections.length} títulos insertados (Título 1).`); afterChange();
}
const today = () => new Date().toISOString().slice(0, 10);
async function progress() {
  const W = await WD.words().catch(() => []), tot = W.reduce((a, x) => a + x.n, 0);
  let d = DS.get('gp_day'); if (!d || d.d !== today()) { d = {d: today(), w0: tot}; DS.put('gp_day', d); }
  return {W, tot, hoy: Math.max(0, tot - d.w0), goal: +DS.get('gp_goal') || 0};
}

/* ---- Pestaña Documento (v40.16): lo citado, dónde y avisos ---- */
async function docState() {
  const C = docCites(), W = await WD.where().catch(() => []), by = new Map();
  for (const w of W) { const c = C[w.tag.slice(3)]; if (!c) continue; c.ids.forEach((id, i) => { if (!by.has(id)) by.set(id, []); by.get(id).push({tag: w.tag, h: w.h, h1: w.h1 || '', pre: w.pre || '', loc: c.locs?.[i] || '', fn: !!c.fn}); }); }
  return by;
}
async function drawDoc() {   // v40.27: revisión con botones, cifras, avisos, lo citado, por capítulo y herramientas
  if (!GPW.lib) { $('#docInfo').innerHTML = ''; return; }
  const by = await docState(), ids = [...by.keys()], gone = ids.filter(id => !GPW.lib.has(id)), ok = ids.filter(id => GPW.lib.has(id)).map(id => GPW.lib.get(id)).sort((a, b) => COLLW.compare(sortK(a), sortK(b)));
  const X = citeCtx(ok.map(p => ({ids: [p.id]}))), lb = p => citeTxt(citeText({ids: [p.id], locs: [''], m: 'n'}, X));
  const retr = ok.filter(p => p.retracted), nolc = ok.filter(p => by.get(p.id).every(x => !x.loc));
  const sec = GPW.docSec || '', S = db.sections, miss = sec ? db.papers.filter(p => p.sectionIds.includes(sec) && !by.has(p.id)) : [];
  const R = GPW.rev;
  let h = R ? (R.length ? `<div class="warn rev"><b>Revisión · ${R.length} ${R.length === 1 ? 'aviso' : 'avisos'}</b>${R.map(x => `<div class="ri ${x.k}"><span>${esc(x.t)}</span>${x.a ? `<button class="mini" data-fix="${esc(x.a)}">${x.a.startsWith('go:') ? 'Ir' : x.a === 'bib' ? 'Insertar' : x.a === 'keys' ? 'Convertir' : 'Arreglar'}</button>` : ''}</div>`).join('')}</div>` : '<div class="okb">✔ Revisión: no he encontrado nada que corregir.</div>') : '';
  const G = await progress(), nC = new Set([...by.values()].flat().map(x => x.tag)).size;
  h += `<h5>Resumen</h5><div class="stats" id="dStats"><div><b>${ok.length}</b><small>${ok.length === 1 ? 'paper citado' : 'papers citados'}</small></div><div><b>${nC}</b><small>${nC === 1 ? 'cita' : 'citas'}</small></div><div><b>${G.tot.toLocaleString('es-ES')}</b><small>palabras</small></div></div>`;
  h += `<div class="prog" style="margin-top:8px"><small>Hoy: <b>${G.hoy.toLocaleString('es-ES')}</b> palabras${G.goal ? ` de ${G.goal.toLocaleString('es-ES')}` : ' (pon un objetivo diario en Ajustes)'}</small>${G.goal ? `<div class="bar"><i style="width:${Math.min(100, Math.round(G.hoy / G.goal * 100))}%"></i></div>` : ''}</div>`;
  if (gone.length) h += `<div class="err">⛔ ${gone.length} ${gone.length === 1 ? 'cita es de un paper que ya no está' : 'citas son de papers que ya no están'} en GPapers (borrados o fusionados). Salen como «[paper que ya no está en GPapers]».</div>`;
  if (retr.length) h += `<div class="err">⛔ Retractado según OpenAlex: ${retr.map(p => esc(lb(p))).join(', ')}.</div>`;
  const BP = await WD.bibParas().catch(() => []), NCs = new Set(docNoCite()), stale = [], unk = [];   // v40.19: obras de la bibliografía sin cita en el texto
  for (const x of BP) { const p = paperFromText(x.t); if (p) { if (!by.has(p.id) && !NCs.has(p.id) && !stale.includes(p)) stale.push(p); } else if (!x.gp) unk.push(x.t); }
  if (stale.length) h += `<div class="warn">⚠ En la bibliografía pero <b>sin cita en el texto</b>: ${stale.map(p => `<a href="#" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">${esc(pName(p))} (${esc(p.year || 's. f.')})</a>`).join(', ')}. Cítalos (clic) o pulsa «Actualizar» para quitarlos de la bibliografía de GPapers.</div>`;
  if (unk.length) h += `<div class="warn">⚠ ${unk.length} ${unk.length === 1 ? 'referencia escrita a mano no está' : 'referencias escritas a mano no están'} en GPapers, así que no puedo comprobar si se citan: ${unk.slice(0, 3).map(t => '«' + esc(shortT(t, 8)) + '»').join(', ')}${unk.length > 3 ? '…' : ''}</div>`;
  if (ok.length) h += `<details class="tbf" id="citBox"${GPW.citOpen !== false ? ' open' : ''}><summary>❝ Papers citados (${ok.length})</summary>` + ok.map(p => { const L = by.get(p.id); return `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo otra vez donde está el cursor">❝</button> <b data-go="${esc(L[0].tag)}" title="Ir a la primera cita">${esc(lb(p))}</b> · ${L.length} ${L.length === 1 ? 'vez' : 'veces'}${nolc.includes(p) ? ' · <small>sin página</small>' : ''}<br><small>${L.map((x, i) => `<a href="#" data-go="${esc(x.tag)}" data-n="${i}">${esc(x.h || 'Sin título')}${x.loc ? ', ' + esc(locLbl(x.loc)) : ''}</a>${x.loc ? ` <a href="#" class="pdfl" data-pdf="${esc(p.id)}" data-loc="${esc(x.loc)}" title="Abrir el PDF en esta página">📄</a>` : ''}`).join(' · ')}</small></div>`; }).join('') + '</details>';
  else h += '<p class="small">Aún no hay citas. Ve a <b>❝ Citar</b> o escribe <b>@</b> y el autor en el texto.</p>';
  const NC = docNoCite().filter(id => !by.has(id)).map(id => GPW.lib.get(id));
  if (NC.length) h += `<p class="small"><b>Solo en la bibliografía</b> (a propósito, sin cita en el texto):</p>` + NC.map(p => `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">❝</button> ${esc(lb(p))} <button class="lnk" data-nc="${esc(p.id)}" title="Quitarlo de la bibliografía">✕</button></div>`).join('');
  const W1 = G.W.filter(x => x.h), secOf = t => db.sections.find(s => nrm(s.name) === nrm(t) || (nrm(t).includes(nrm(s.name)) && nrm(s.name).length > 3));
  if (W1.length) h += '<h5>Por capítulo</h5>' + W1.map(x => { const s = secOf(x.h), cited = new Set([...by.entries()].filter(([, L]) => L.some(y => y.h1 === x.h)).map(([id]) => id)), M = s ? db.papers.filter(p => p.sectionIds.includes(s.id) && !cited.has(p.id)) : [];
    return `<div class="dl"><b>${esc(x.h)}</b> · ${x.n.toLocaleString('es-ES')} palabras${s ? ` · <small>sección «${esc(s.name)}»: ${M.length ? 'faltan por citar ' + M.slice(0, 8).map(p => `<a href="#" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">${esc(pName(p))} (${esc(p.year || 's. f.')})</a>`).join(', ') + (M.length > 8 ? '…' : '') : 'todos citados ✔'}</small>` : ''}</div>`; }).join('');
  { const EX = new Set(DS.get('gpx') || []), NCb = docNoCite().filter(id => !by.has(id)).map(id => GPW.lib.get(id));   // v40.29: editar qué obras salen en la bibliografía
    const LL = await WD.list().catch(() => []), BT = LL.filter(x => isBibTag(x.tag)).map(x => x.tag), cfg = bibCfg(), XL = citeCtx(LL.filter(x => docCites()[x.tag.slice(3)]).map(x => docCites()[x.tag.slice(3)])), SP = bibSplit(XL, LL), BM = DS.get('gpbm') || {};
    if (!BT.length) BT.push('gp:bib');   // v40.34: las bibliografías del documento: título y qué obras lleva cada una; v40.36: y sus apartados
    const SL = SP.slots, many = SL.length > 1, FO = BIB_F(), nO = n => n === 1 ? '1 obra' : n + ' obras', cnt = t => nO(SP.get(t).filter(p => !EX.has(p.id)).length), bl = blNow();
    const asg = p => many ? ` <select class="bbm" data-bm="${esc(p.id)}" title="En qué lista va"><option value="">${BM[p.id] && SL.includes(BM[p.id]) ? 'Según su cita o cada lista' : 'Va en: ' + esc(SL.filter(t => SP.get(t).includes(p)).map(bibLbl).join(', ') || 'ninguna')}</option>${SL.map(t => `<option value="${esc(t)}"${BM[p.id] === t ? ' selected' : ''}>Solo en: ${esc(bibLbl(t))}</option>`).join('')}</select>` : '';
    const lleva = t => `<label>Lleva <select data-bf="${esc(t)}">${FO.map(([v, l]) => `<option value="${esc(v)}"${(cfg[t]?.f || 'all') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    h += `<details class="tbf" id="bibBox"${GPW.bbOpen ? ' open' : ''}><summary>📚 Bibliografías y sus obras (${ok.filter(p => !EX.has(p.id)).length + NCb.length} obras)</summary>`
      + ordBox('*', true)
      + (many ? `<label class="bbt">Las citas nuevas van a <select id="bbTo"><option value="">Según lo que lleve cada lista</option>${SL.map(t => `<option value="${esc(t)}"${bl === t ? ' selected' : ''}>${esc(bibLbl(t))}</option>`).join('')}</select></label>` : '')
      + BT.map((t, i) => `<div class="bbl"><label>${BT.length > 1 ? `Bibliografía ${i + 1}: título` : 'Título de la bibliografía'} <input data-bh="${esc(t)}" value="${esc(bibHead(t))}" placeholder="${cfg[t]?.ha ? 'Sin título: usa el tuyo de encima' : 'Sin título'}" autocomplete="off"></label>`
        + (many ? lleva(t) : '')
        + ordBox(t)
        + `<small>${cnt(t)} · <a href="#" data-bgo="${esc(t)}">Ir</a>${BT.length > 1 ? ` · <a href="#" data-bdel="${esc(t)}">Quitarla</a>` : ''}</small>`
        + bibKids(t).map(k => `<div class="bbs"><label>Apartado <input data-bh="${esc(k)}" value="${esc(bibHead(k))}" placeholder="Sin título" autocomplete="off"></label>${lleva(k)}${ordBox(k)}<small>${cnt(k)} · <a href="#" data-bdel="${esc(k)}">Quitar el apartado</a></small></div>`).join('')
        + `<div class="bbs bbn"><input data-bsn="${esc(t)}" placeholder="Apartado dentro, p. ej. Fuentes primarias" autocomplete="off"><button class="mini" data-bsa="${esc(t)}">＋ Apartado</button><label class="small" title="Crea también la sección de bibliografía en GPapers y enlaza el apartado a ella"><input type="checkbox" data-bsg="${esc(t)}"> también en GPapers</label></div>`
        + (bibL().length ? `<div class="bbs bbn"><button class="mini" data-bus="${esc(t)}" title="Un apartado por cada sección de bibliografía de GPapers; mover un paper de sección allí lo mueve aquí">📚 Usar las secciones de GPapers</button></div>` : '') + '</div>').join('')
      + (bibGone().length ? `<div class="warn">⚠ ${bibGone().map(k => '«' + esc(bibHead(k)) + '»').join(', ')}: su sección de bibliografía ya no está en GPapers. Lleva solo las obras que le asignes; cámbialo en «Lleva» o quita el apartado.</div>` : '')
      + `<p class="small">Déjalo vacío si ya tienes tu propio título encima. Con 📍 en un título del documento, se usa ese y no se pone otro. Los <b>apartados</b> van dentro, con su subtítulo.</p>`
      + `<div class="bbl"><label>Otra bibliografía donde está el cursor <input id="bbNew" placeholder="Su título, p. ej. Fuentes primarias" autocomplete="off"></label><button class="mini" id="bbAdd">＋ Añadir aquí</button></div>`
      + (SP.lost.length ? `<div class="warn">⚠ No salen en ninguna bibliografía: ${SP.lost.map(p => esc(lb(p))).join(', ')}. Asígnalas abajo o pon una lista con «Las que no van en ninguna otra».</div>` : '')
      + `<p class="small"><b>Obras</b>: desmarca una citada para que no salga. Las añadidas sin cita llevan 📚.${many ? ' Con el desplegable, una obra va solo en la lista que elijas; para mover una sola cita, pon el cursor en ella (Editar cita).' : ''}</p>`
      + ok.map(p => `<div class="bbo"><label class="chk"><input type="checkbox" data-bbx="${esc(p.id)}"${EX.has(p.id) ? '' : ' checked'}> ${esc(lb(p))}</label>${asg(p)}</div>`).join('')
      + NCb.map(p => `<div class="bbo"><label class="chk"><input type="checkbox" data-nc="${esc(p.id)}" checked> 📚 ${esc(lb(p))}</label>${asg(p)}</div>`).join('')
      + `<input id="bbQ" type="search" placeholder="＋ Añadir una obra sin citarla: busca autor o título" autocomplete="off"><div id="bbR"></div></details>`; }
  h += `<h5>Herramientas</h5><details class="tbf" id="tbBox"${GPW.tbOpen ? ' open' : ''}><summary>▦ Tabla de síntesis</summary><p class="small">Una tabla donde está el cursor, con una fila por paper y su cita viva.</p><label>Papers <select id="tbSrc"><option value="l">Los de la lista de Citar</option>${S.map(s => `<option value="s:${esc(s.id)}">Sección: ${esc(s.name)}</option>`).join('')}${db.tags.map(t => `<option value="t:${esc(t.id)}">Etiqueta: ${esc(t.name)}</option>`).join('')}</select></label>
    <div id="tbCols" class="opts"><label><input type="checkbox" value="venue" checked> Revista</label> <label><input type="checkbox" value="type"> Tipo</label> <label><input type="checkbox" value="tags"> Etiquetas</label> <label><input type="checkbox" value="snotes" checked> Notas de la sección</label> <label><input type="checkbox" value="gen"> Notas generales</label></div>
    <button id="bTbl" class="pri">Insertar tabla donde está el cursor</button></details>`;
  h += `<label>Papers de una sección aún sin citar <select id="dSec"><option value="">Elige una sección…</option>${S.map(s => `<option value="${esc(s.id)}" ${s.id === sec ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`
    + (sec ? (miss.length ? miss.map(p => `<div class="dl"><button class="add" data-cite="${esc(p.id)}" title="Citarlo donde está el cursor">❝</button> ${esc(pName(p))} (${esc(p.year || 's. f.')}) · <small>${esc(p.alias || p.title)}</small></div>`).join('') : '<p class="small">Todos los de esa sección están citados.</p>') : '');
  $('#docInfo').innerHTML = h;
  $('#tbBox').ontoggle = e => { GPW.tbOpen = e.target.open; };
  if ($('#bibBox')) { $('#bibBox').ontoggle = e => { GPW.bbOpen = e.target.open; }; $('#bbQ').oninput = bbFind; }
  if ($('#citBox')) $('#citBox').ontoggle = e => { GPW.citOpen = e.target.open; };
  $('#dSec').onchange = e => { GPW.docSec = e.target.value; drawDoc(); };
}

/* ---- v40.27: pestaña Exportar: copia para entregar, Typst, LaTeX y solo la bibliografía ---- */
function drawExp() {
  if (!GPW.lib) { $('#expInfo').innerHTML = ''; return; }
  const tySt = ({apa: 'APA', apa2: 'APA', ieee: 'IEEE', chicago_af: 'Chicago autor-fecha', chicago_nb: 'Chicago notas', mla: 'MLA', vancouver: 'Vancouver', vancouver2: 'Vancouver', une_nf: 'ISO 690 autor-fecha', une_num: 'ISO 690 numérico'})[docStyle()], txSt = TEX_ST[docStyle()], O = GPW.expO || {};
  const sel = (id, v) => (O[id] === v ? ' selected' : '');
  let h = `<div class="xc"><div class="xh"><i>📝</i><div><b>Copia para entregar</b><small>Un .docx con las citas y la bibliografía como texto normal, para quien no tiene GPapers. Tu documento sigue vivo.</small></div><button class="pri" id="bCopy">Crear</button></div></div>`;
  h += `<details class="xc tyf" id="tyBox"${GPW.tyOpen ? ' open' : ''}><summary><i>T</i><div><b>Typst</b><small>Un .zip para typst.app o VS Code</small></div></summary><p class="small"><code>main.typ</code> (el texto, con títulos, listas, tablas, notas, figuras y citas), <code>plantilla.typ</code> (el diseño), <code>refs.bib</code> y las imágenes.</p>
    <label>Plantilla <select id="tyPl"><option value="tesis">Tesis o TFG (portada, índice, capítulos)</option><option value="articulo"${sel('tyPl', 'articulo')}>Artículo</option></select></label>
    <label>Citas <select id="tyCit">${tySt ? `<option value="typst">De Typst (@clave), estilo ${tySt}</option>` : ''}<option value="texto"${sel('tyCit', 'texto')}>Igual que en Word (texto fijo)</option></select></label>
    ${tySt ? '' : '<p class="small">Tu estilo no tiene equivalente en Typst: las citas y la bibliografía salen tal como están en Word.</p>'}
    <div class="acts2"><button id="bTyp" class="pri">⬇ Typst (.zip)</button><button id="bTyV" title="Para el paquete gpapers de Typst, que lee este .docx directamente: guarda las claves en el documento y mantiene refs.bib al día en tu Drive">🔗 En vivo con Typst${DS.get('gpk') ? ' ✔' : ''}</button></div></details>`;
  h += `<details class="xc tyf" id="txBox"${GPW.txOpen ? ' open' : ''}><summary><i>∑</i><div><b>LaTeX / Overleaf</b><small>Un .zip que se sube tal cual a Overleaf</small></div></summary><p class="small"><code>main.tex</code> (el documento completo, con citas de biblatex), <code>refs.bib</code> y las imágenes.</p>
    <label>Clase <select id="txPl"><option value="tesis">Tesis o TFG (report, con capítulos)</option><option value="articulo"${sel('txPl', 'articulo')}>Artículo (article)</option></select></label>
    <label>Citas <select id="txCit">${txSt ? `<option value="latex">De biblatex (\\cite), estilo ${txSt}</option>` : ''}<option value="texto"${sel('txCit', 'texto')}>Igual que en Word (texto fijo)</option></select></label>
    ${txSt ? '' : '<p class="small">Tu estilo no tiene equivalente en biblatex: las citas y la bibliografía salen tal como están en Word.</p>'}
    <div class="acts2"><button id="bTex" class="pri">⬇ LaTeX (.zip)</button></div></details>`;
  h += `<details class="xc" id="bbBox"${GPW.bbOpen ? ' open' : ''}><summary><i>📖</i><div><b>Solo la bibliografía</b><small>Las obras de este documento, en BibTeX o en texto</small></div></summary>
    <label>Formato <select id="bbF"><option value="txt">Texto con el estilo del documento (.txt)</option><option value="bib"${sel('bbF', 'bib')}>BibTeX (.bib), para Zotero, Mendeley o LaTeX</option></select></label>
    <div class="acts2"><button id="bBbD" class="pri">⬇ Descargar</button><button id="bBbC" title="Copiar al portapapeles, con cursivas, para pegar en un correo o en otro documento">📋 Copiar</button></div></details>`;
  if (GPW.tyAv?.length) h += `<div class="warn"><b>Avisos de la última exportación</b><ul>${GPW.tyAv.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  if (GPW.lastExp) h += `<div class="okb">✔ Última exportación: ${esc(GPW.lastExp)}</div>`;
  $('#expInfo').innerHTML = h;
  for (const [id, k] of [['tyBox', 'tyOpen'], ['txBox', 'txOpen'], ['bbBox', 'bbOpen']]) $('#' + id).ontoggle = e => { GPW[k] = e.target.open; };
  $('#expInfo').onchange = e => { if (e.target.tagName === 'SELECT') (GPW.expO ||= {})[e.target.id] = e.target.value; };
}
const expDone = what => { GPW.lastExp = what + ', a las ' + new Date().toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'}); if ($('#t-exp').classList.contains('on')) drawExp(); };
const dlFile = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
function zipNames(b) {   // los nombres de las partes de un .docx (directorio central del zip)
  const u16 = i => b[i] | b[i + 1] << 8, u32 = i => (u16(i) | u16(i + 2) << 16) >>> 0; let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw Error('el documento no es un .docx');
  const n = u16(e + 10), dec = new TextDecoder(), out = []; let p = u32(e + 16);
  for (let k = 0; k < n; k++) { const nl = u16(p + 28), xl = u16(p + 30), cl = u16(p + 32); out.push(dec.decode(b.subarray(p + 46, p + 46 + nl))); p += 46 + nl + xl + cl; }
  return out.filter(x => !x.endsWith('/'));
}
function unwrapGp(xml) {   // quita los controles de contenido de GPapers (w:sdt con etiqueta gp:…) y deja su contenido como texto normal
  const decl = (/^<\?xml[^>]*\?>/.exec(xml) || [''])[0], d = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  if (d.getElementsByTagName('parsererror').length) return xml;
  const L = [...d.getElementsByTagNameNS(W, 'sdt')].reverse(); let n = 0;   // de dentro afuera
  for (const s of L) { const pr = [...s.children].find(x => x.localName === 'sdtPr'), tg = pr && [...pr.children].find(x => x.localName === 'tag'), v = tg?.getAttributeNS(W, 'val') || tg?.getAttribute('w:val') || '';
    if (!/^gp:/.test(v)) continue; if (v === 'gp:ghost') { s.remove(); n++; continue; } const c = [...s.children].find(x => x.localName === 'sdtContent');
    if (c) while (c.firstChild) s.parentNode.insertBefore(c.firstChild, s); s.remove(); n++; }
  return n ? decl + new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>/, '') : xml;
}
async function exportClean() {   // v40.27: copia para entregar: el .docx de ahora, sin controles de GPapers ni el complemento; el documento abierto no cambia
  if (!GPW.lib) return toast('Conecta primero con tu biblioteca.');
  if (autoBib()) await updateAll(true).catch(() => {});
  const [docx, cv] = await Promise.all([WD.docx(), conv()]);
  if (docx[0] !== 0x50 || docx[1] !== 0x4b) return toast('Este Word no deja leer el archivo completo. Usa Ajustes → Quitar el complemento sobre una copia guardada con otro nombre.', 7000);
  const dec = new TextDecoder(), files = [];
  for (const n of zipNames(docx)) {
    if (/^word\/webextensions\//i.test(n)) continue;   // el complemento y sus datos (las citas) no van en la copia
    let b = cv.call('parte', docx, n), t = null;
    if (/^word\/(document|footnotes|endnotes|header\d*|footer\d*)\.xml$/i.test(n)) t = unwrapGp(dec.decode(b));
    else if (n === '_rels/.rels') t = dec.decode(b).replace(/<Relationship\b[^>]*webextensiontaskpanes[^>]*\/>/gi, '');
    else if (n === '[Content_Types].xml') t = dec.decode(b).replace(/<Override\b[^>]*PartName="\/word\/webextensions\/[^"]*"[^>]*\/>/gi, '');
    files.push([n, t ?? b]);
  }
  const nom = (docName().replace(/\.docx?$/i, '') || 'documento') + ' (para entregar).docx';
  dlFile(zipStore(files), nom, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  toast(`Descargado «${nom}»: las citas y la bibliografía van como texto normal.`, 5000); expDone('copia para entregar');
  return files;
}
async function bibOnly(copy) {   // v40.27: solo la bibliografía de este documento: texto con el estilo, BibTeX o al portapapeles
  const C = docCites(), on = (await WD.list()).filter(x => C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)]));
  if (!X.L.length) return toast('Aún no hay obras citadas en este documento.');
  const html = bibHtml(X), d = document.createElement('div'); d.innerHTML = html; const txt = [...d.querySelectorAll('p')].map(p => p.textContent.trim()).join('\r\n\r\n'), nom = docName().replace(/\.docx?$/i, '') || 'documento';
  if (copy) { try { await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([txt], {type: 'text/plain'})})]); } catch (e) { await navigator.clipboard.writeText(txt); }
    return toast(`${X.L.length} obras copiadas: pégalas donde quieras.`); }
  if ($('#bbF').value === 'bib') { const {bib} = await tyKeys(); dlFile(bib + '\n', nom + '.bib', 'application/x-bibtex'); expDone('BibTeX'); return bib; }
  dlFile('﻿' + txt + '\r\n', nom + ' - bibliografía.txt', 'text/plain;charset=utf-8'); expDone('bibliografía en texto'); return txt;
}

/* ---- Lo citado, a Drive (v40.16): GPapers lo enseña en la ficha de cada paper («Citado en…») ---- */
const repName = () => (GPW.pj === 'main' ? 'gpapers-word-' : `gpapers-p-${GPW.pj}-word-`) + docId() + '.json';
function docName() { try { const u = Office.context.document.url || ''; return decodeURIComponent(u.split(/[\\/]/).pop() || '') || 'Documento de Word'; } catch (e) { return 'Documento de Word'; } }
async function docMoves() {   // v40.40: lo que se movió desde GPapers solo en este documento (gpapers-word-m-<doc>-…): pasa a las obras asignadas a mano (gpbm) y el archivo se borra
  const pre = (GPW.pj === 'main' ? 'gpapers-word-m-' : `gpapers-p-${GPW.pj}-word-m-`) + docId() + '-', F = (await syLs(GPW.tok, `name contains '${pre}'`)).filter(f => f.name.startsWith(pre)); if (!F.length) return;
  const M = DS.get('gpbm') || {}, J = []; for (const f of F) { try { const j = await syGet(GPW.tok, f.id); if (syOk(j) && j.kind === 'wordmove' && typeof j.pid === 'string') J.push(j); await syDel(GPW.tok, f.id); } catch (e) { console.debug('[move]', e); } }
  let n = 0; for (const j of J.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))) { const t = typeof j.slot === 'string' ? j.slot : ''; if (t && !(t === 'gp:bib' || isBibTag(t) || bibCfg()[t])) continue; if (t) M[j.pid] = t; else delete M[j.pid]; n++; }
  if (!n) return; DS.put('gpbm', M); await DS.save(); await updateAll(true); toast(`${n === 1 ? 'Una obra cambiada' : n + ' obras cambiadas'} de lista desde GPapers.`, 4000); drawDoc();
}
async function docReport() {
  if (!GPW.tok || !GPW.lib) return;
  await docMoves().catch(e => console.debug('[move]', e));   // v40.40
  const by = await docState(), cites = {};
  for (const [id, L] of by) if (GPW.lib.has(id)) cites[id] = {n: L.length, at: [...new Set(L.map(x => x.h).filter(Boolean))].slice(0, 30), locs: L.map(x => x.loc).filter(Boolean).slice(0, 30)};
  let slots;   // v40.40: con varias listas, en cuál va cada obra (para moverla desde la ficha de GPapers solo en este documento)
  try { const L0 = await WD.list(), C = docCites(), on = L0.filter(x => !isBibTag(x.tag) && C[x.tag.slice(3)]), X = citeCtx(on.map(x => C[x.tag.slice(3)])), SP = bibSplit(X, L0), M = DS.get('gpbm') || {};
    if (SP.slots.length > 1) { slots = SP.slots.map(k => ({k, n: bibLbl(k)})); for (const t of SP.slots) for (const p of SP.get(t)) if (cites[p.id]) (cites[p.id].bl ||= []).push(t); for (const id of Object.keys(cites)) if (M[id]) cites[id].bm = M[id]; } } catch (e) { console.debug('[rep]', e); }
  const body = JSON.stringify({app: 'gpapers', kind: 'word', v: 1, doc: {id: docId(), name: docName()}, pj: GPW.pj, at: new Date().toISOString(), cites, ...slots ? {slots} : {}}), sig = syHash(body.replace(/"at":"[^"]*"/, ''));
  await tySync().catch(e => console.debug('[typst]', e));   // v40.25: el .bib para el paquete de Typst
  if (sig === GPW.repSig) return;
  const name = repName(), f = (GPW.files || []).find(x => x.name === name) || (await syLs(GPW.tok, `name = '${name}'`))[0];
  { const r = await syUpload(GPW.tok, f?.id, name, body, 'application/json'); GPW.repSig = sig; if (!f && r?.id) (GPW.files ||= []).push({id: r.id, name}); }
}

/* ---- v40.19: solo en la bibliografía, lo seleccionado y @claves ---- */
async function editAtCursor() {   // v40.31: «Editar cita» de la cinta
  const tag = await WD.citeAtCursor().catch(() => '');
  if (!tag || isBibTag(tag) || !docCites()[tag.slice(3)]) return toast('Pon el cursor dentro de una cita de GPapers y pulsa otra vez «Editar cita».', 4000);
  edOpen(tag);
}
async function addBib(ids) {   // v40.31: obras a la bibliografía sin citarlas (las que ya están, se quedan como están)
  const N = DS.get('gpn') || [], X = DS.get('gpx') || [], add = [], back = [], was = [];
  for (const id of ids) { if (!GPW.lib.has(id)) continue;
    if (X.includes(id)) { X.splice(X.indexOf(id), 1); back.push(id); } else if (GPW.docIds.has(id) || N.includes(id)) was.push(id); else { N.push(id); add.push(id); } }
  if (!add.length && !back.length) return toast(was.length ? `${pName(GPW.lib.get(was[0]))} ya está en la bibliografía.` : 'No hay nada que añadir.', 3500);
  DS.put('gpn', N); DS.put('gpx', X); await DS.save();
  const C = docCites(), on = (await WD.list()).filter(x => C[x.tag.slice(3)]);
  await updateAll(true, on.length || docNoCite().length ? 'end' : false);
  const p = GPW.lib.get([...add, ...back][0]), n = add.length + back.length;
  toast(n === 1 ? `${pName(p)} (${p.year || 's. f.'}) añadido a la bibliografía.` : `${n} obras añadidas a la bibliografía.`, 3500, async () => { const N2 = (DS.get('gpn') || []).filter(id => !add.includes(id)), X2 = [...(DS.get('gpx') || []), ...back]; DS.put('gpn', N2); DS.put('gpx', X2); await DS.save(); await updateAll(true); afterChange(); });
  afterChange();
}
async function addBibAsk() {   // v40.31: «Añadir a bibliografía» de la cinta: lo seleccionado, si es el título de un paper; si no, la ventana de búsqueda
  await docIdsLoad();
  const t = await WD.selection(true).catch(() => ''), p = t && paperFromText(t);
  if (p) return addBib([p.id]);
  return openFinder('', true);
}
async function bibBoxGo(sel, msg) {   // v40.37: los botones de la cinta abren el recuadro de las bibliografías y ponen el foco donde toca
  GPW.bbOpen = true; await drawDoc(); const d = $('#bibBox'), el = d && d.querySelector(sel); if (!el) return false;
  d.open = true; el.scrollIntoView({block: 'center'}); el.focus(); if (msg) toast(msg, 4500); return true;
}
async function bibEditOpen() {   // v40.31: «Editar bibliografía» de la cinta
  GPW.bbOpen = true; await drawDoc(); const d = $('#bibBox'); if (d) { d.open = true; d.scrollIntoView({block: 'start'}); } else toast('Aún no hay obras en el documento.');
}
function bbFind() {   // v40.29: buscar obras para añadirlas a la bibliografía sin citarlas
  const q = $('#bbQ').value.trim(), N = new Set(docNoCite()), L = q.length < 2 ? [] : db.papers.filter(p => matches(p, q) && !GPW.docIds.has(p.id) && !N.has(p.id)).slice(0, 8);
  $('#bbR').innerHTML = L.map(p => `<div class="dl"><button class="add" data-bba="${esc(p.id)}" title="Añadirla a la bibliografía sin cita">＋</button> ${esc(pName(p))} (${esc(p.year || 's. f.')}) <small>${esc(shortT(p.title, 8))}</small></div>`).join('') || (q.length >= 2 ? '<p class="small">Nada que añadir con eso.</p>' : '');
}
async function bibExclude(id) {   // v40.29: una obra citada sale o no de la bibliografía
  const X = DS.get('gpx') || [], i = X.indexOf(id); if (i >= 0) X.splice(i, 1); else X.push(id); DS.put('gpx', X);
  await updateAll(true); const p = GPW.lib.get(id); toast(i >= 0 ? `${pName(p)} vuelve a la bibliografía.` : `${pName(p)} ya no sale en la bibliografía (la cita sigue en el texto).`, 3500, () => bibExclude(id)); drawDoc();
}
function toggleNoCite(id) {
  const N = DS.get('gpn') || [], i = N.indexOf(id); if (i >= 0) N.splice(i, 1); else N.push(id); DS.put('gpn', N);
  const p = GPW.lib.get(id); toast(i >= 0 ? 'Ya no va en la bibliografía sin cita.' : `${pName(p)} (${p.year || 's. f.'}) irá en la bibliografía aunque no lo cites en el texto.`, 3500, () => toggleNoCite(id));
  drawCite(); updateAll(true, autoBib() && i < 0 ? 'end' : false).catch(() => {});
}
const nrm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function paperFromText(t) {   // la entrada de la bibliografía (o un trozo con el título) → su paper
  const T = ' ' + nrm(t) + ' '; if (T.length < 6) return null;
  const H = db.papers.map(p => ({p, k: nrm(p.title).split(' ').slice(0, 8).join(' ')})).filter(x => x.k.length > 8 && T.includes(' ' + x.k));
  return H.length ? H.sort((a, b) => b.k.length - a.k.length)[0].p : null;
}
async function fromSelection() {
  const t = await WD.selection(); if (!t) return toast('Selecciona en Word un texto o pon el cursor en una entrada de la bibliografía.', 4000);
  const p = paperFromText(t);
  if (p) { GPW.only = p.id; $('#q').value = ''; drawCite(); toast('Pon el cursor donde va la cita y haz clic en el paper.', 4000); return p.id; }
  GPW.only = ''; $('#q').value = t.split(/\s+/).slice(0, 6).join(' '); drawCite(); return '';
}
const keyGuess = p => { const a = pAuthP(p)[0]?.l || 'anon'; return nrm(a).replace(/ /g, '') + (p.year || '') + (nrm(p.title).split(' ').find(w => w.length > 3 && !['the', 'and', 'for', 'del', 'los', 'las', 'una', 'con', 'por', 'que'].includes(w)) || ''); };
function keyResolve(k) {   // la clave escrita → su paper: la clave fija de GPapers; si no tiene, la que le daría GPapers; o el principio, si solo hay uno
  const q = String(k).toLowerCase(), P = db.papers;
  const ex = P.filter(p => (p.key || '').toLowerCase() === q); if (ex.length === 1) return ex[0];
  const g = P.filter(p => !p.key && keyGuess(p) === q); if (g.length === 1) return g[0];
  if (q.length < 4) return null;
  const pre = P.filter(p => (p.key || '').toLowerCase().startsWith(q) || keyGuess(p).startsWith(q)); return pre.length === 1 ? pre[0] : null;
}
function parseKeys(t, kind) {   // «[@a, p. 45; -@b]» o «@a» → {ids, locs, m} o {bad: [claves]}
  if (kind === 'a') { const p = keyResolve(t.slice(1)); return p ? {ids: [p.id], locs: [''], m: 'n'} : {bad: [t]}; }
  const m = /^\[(.{1,300})\]$/s.exec(t); if (!m) return null;
  const parts = m[1].split(';').map(x => x.trim()).filter(Boolean), ids = [], locs = [], bad = []; let y = false;
  for (const x of parts) { const r = /^(-?)@([-A-Za-z0-9_:]+)\s*(?:,\s*(.*))?$/.exec(x); if (!r) { bad.push(x); continue; }
    const p = keyResolve(r[2]); if (!p) { bad.push('@' + r[2]); continue; } ids.push(p.id); locs.push((r[3] || '').replace(/^(pp?\.|p[aá]gs?\.)\s*/i, '').trim()); if (r[1]) y = true; }
  return bad.length ? {bad} : {ids, locs, m: y && ids.length === 1 ? 'y' : 'p'};
}
async function convertKeys(quiet) {
  if (!GPW.lib) return 0;
  const C = docCites(), bad = [], failed = new Set();
  const out = await WD.replaceKeys((t, kind) => {
    if (kind === 'a' && failed.has(t.toLowerCase())) return null;
    const c = parseKeys(t, kind); if (!c) return null;
    if (c.bad) { if (kind === 'b') { (t.match(/@[-A-Za-z0-9_:]+/g) || []).forEach(k => failed.add(k.toLowerCase())); bad.push(...c.bad); } else if (keyResolve(t.slice(1)) === null && /^@[a-z]/i.test(t) && t.length > 4) bad.push(t); return null; }
    const cid = uid(), t0 = citeText(c, citeCtx([c])); c.tx = citeTxt(t0); C[cid] = blMark(c); DS.set('gp_last')(c.ids); return {tag: 'gp:' + cid, t: t0};
  });
  if (out.length) { DS.set('gpc')(C); await DS.save(); }
  const undo = out.length ? () => undoCites(out.map(x => x.tag), new Map(out.map(x => [x.tag, x.orig]))) : null;
  if (!quiet || out.length || bad.length) toast((out.length ? `${out.length} ${out.length === 1 ? 'clave convertida' : 'claves convertidas'} en cita.` : 'No hay @claves que convertir.') + (bad.length ? ` Sin encontrar: ${[...new Set(bad)].slice(0, 5).join(', ')}.` : ''), 4500, undo);
  return out.length;
}

/* ---- v40.20: sugerencias al escribir @ en el documento ----
   Word no deja poner nada junto al cursor: al escribir «@gar» el panel lo ve (cada vez que se mueve el cursor) y propone los papers;
   clic en uno, o Ctrl+Alt+Mayús+1…5 sin salir del texto (Word 2408 o posterior), y «@gar» se cambia por la cita. */
const SUG = {tok: '', q: '', y: false, L: [], t: 0};
function sugFind(q) {
  if (isIbid(q)) return lastIds().map(id => GPW.lib.get(id)).slice(0, 5);   // v40.29: @ibid → lo último que citaste
  const qq = q.toLowerCase(), sur = qq.replace(/\d.*$/, ''), yr = (/\d{1,4}/.exec(qq) || [''])[0];
  return db.papers.map(p => { const k = (p.key || keyGuess(p)).toLowerCase(), a = nrm(pAuthP(p)[0]?.l || p.title).replace(/ /g, '');
      const sc = !qq ? 1 : k.startsWith(qq) ? 4 : (sur && a.startsWith(sur) && (!yr || String(p.year || '').startsWith(yr))) ? 3 : (sur.length > 2 && nrm(p.title).includes(nrm(sur))) ? 1 : 0;
      return {p, sc: sc + (sc && GPW.docIds.has(p.id) ? .5 : 0)}; })
    .filter(x => x.sc).filter((x, _, A) => !A.some(y => y.sc >= 4) || x.sc >= 4).sort((a, b) => b.sc - a.sc || COLLW.compare(sortK(a.p), sortK(b.p)) || (+a.p.year || 0) - (+b.p.year || 0)).slice(0, 5).map(x => x.p);
}
const autoKey = () => DS.get('gp_autok') !== false;   // v40.27: «@clave» seguida de espacio o signo se convierte sola en cita
/* v40.28: preferencias de quien escribe (en este ordenador): el símbolo que lanza las sugerencias, cómo se ven y el color */
const PREF = k => { try { return localStorage.getItem('gpw-' + k); } catch (e) { return null; } };
const prefSet = (k, v) => { try { localStorage.setItem('gpw-' + k, v); } catch (e) {} };
const trig = () => ['@', '@@', '#', '+', '\\'].includes(PREF('trig')) ? PREF('trig') : '@';
const sMode = () => ['ghost', 'win', 'panel'].includes(PREF('smode')) ? PREF('smode') : 'ghost';   // gris en el texto, ventana que se abre sola, o solo el panel
const sColor = () => PREF('scolor') !== '0';
const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function sugCheck() {
  if (!GPW.lib || SUG.busy || GPW.finTok) return;
  const T = reEsc(trig()), before = await WD.beforeCursor().catch(() => '');
  const tb = sMode() !== 'win' && new RegExp('(^|[\\s(\\[;])(\\[?)(-?)' + T + '([-A-Za-z0-9_:]*)\\t$').exec(before);   // Tab acepta la primera sugerencia
  if (tb && SUG.L.length && SUG.q === tb[4]) return sugPick(0, true);
  const m = new RegExp('(^|[\\s(\\[;])(\\[?)(-?)' + T + '([-A-Za-z0-9_:]*)$').exec(before);
  const k = !m && autoKey() && new RegExp('(^|[\\s(;])(-?)' + T + '([A-Za-z][-A-Za-z0-9_:]{2,})[\\s,.;:)]$').exec(before);
  if (k) { const p = keyResolve(k[3]); if (p && (/\d/.test(k[3]) || (p.key || '').toLowerCase() === k[3].toLowerCase())) return keyAuto(p, k[2] + trig() + k[3], !!k[2]); }
  if (!m) return sugHide();
  const tok = m[2] + m[3] + trig() + m[4], fresh = tok !== SUG.tok;
  SUG.tok = tok; SUG.q = m[4]; SUG.y = !!m[3]; SUG.L = sugFind(m[4]); drawSug();
  if (sMode() === 'win' && !m[4] && fresh) return openFinder(tok);   // la ventanita, en cuanto escribes el símbolo
  if (fresh || sMode() === 'ghost') await sugUI().catch(e => console.debug('[sug]', e));
}
function ghostText() {   // lo que falta de la clave, en gris, y a qué cita lleva
  const p = SUG.L[0]; if (!p) return '';
  const k = (p.key || keyGuess(p)), q = SUG.q.toLowerCase(), X = citeCtx([]), lab = citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p));
  return (q && k.toLowerCase().startsWith(q) ? k.slice(q.length) : '') + ' → ' + lab + ' (Tab)';
}
async function sugUI() {   // el color de la clave y el gris, solo si cambian
  const st = {tok: SUG.tok, ghost: sMode() === 'ghost' ? ghostText() : '', color: sColor()}, sig = JSON.stringify(st);
  if (sig === SUG.ui) return; const prev = SUG.ghost; SUG.ui = sig; SUG.ghost = st.ghost;
  SUG.busy = true; try { await WD.typeUI(st.ghost || st.color ? st : null, prev); } finally { SUG.busy = false; }
}
async function sugClear() { if (!SUG.ui) return; const prev = SUG.ghost; SUG.ui = ''; SUG.ghost = ''; SUG.busy = true; try { await WD.typeUI(null, prev); } catch (e) { console.debug('[sug]', e); } finally { SUG.busy = false; } }
async function keyAuto(p, tok, y) {   // v40.27: la @clave escrita entera pasa a cita sin tocar nada; el cursor sigue donde estaba
  SUG.busy = true;
  try { SUG.busy = false; await sugClear(); SUG.busy = true;
    const cid = uid(), C = docCites(), c = C[cid] = blMark({ids: [p.id], locs: [''], m: y ? 'y' : 'n'}); DS.set('gpc')(C);
    const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
    const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok, 'gp:' + cid, t0, true); await DS.save(); sugHide(true);
    const bib = await bibAfter(); toast(`${tok} → cita${bib ? ' y a la bibliografía' : ''}.`, 3000, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange(); }
  finally { SUG.busy = false; }
}
function sugHide(done) { const had = SUG.tok; SUG.tok = ''; SUG.q = ''; SUG.L = []; const b = $('#sug'); if (b) b.hidden = true; if (had && !done) sugClear(); }
function drawSug() {
  const b = $('#sug'), X = citeCtx([]), A = shortcutLbl('gpSug1');
  b.hidden = false;
  b.innerHTML = `<small>${esc(SUG.tok)} · ${sMode() === 'ghost' ? '<b>Tab</b> acepta la primera · ' : ''}clic o <b>${esc(A.replace(/1$/, 'número'))}</b></small>` + (SUG.L.length ? SUG.L.map((p, i) => `<div class="sg" data-sg="${i}" title="${esc(p.title)}"><kbd>${i + 1}</kbd> <b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b> <span>${esc(shortT(p.alias || p.title, 6))}</span></div>`).join('') : '<p class="small">Ningún paper empieza así.</p>');
}
async function sugPick(i, tab) {
  if (!SUG.tok) await sugCheck();
  const p = SUG.L[i]; if (!p) return toast(SUG.tok ? 'No hay sugerencia ' + (i + 1) + '.' : `Escribe ${trig()} y el principio del autor o de la clave.`);
  SUG.busy = true;
  try { const tok = SUG.tok; SUG.busy = false; await sugClear(); SUG.busy = true;
    const cid = uid(), C = docCites(), c = C[cid] = blMark({ids: [p.id], locs: [locNow()], m: SUG.y ? 'y' : modeNow()}); DS.set('gpc')(C);
    const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
    const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok + (tab ? '\t' : ''), 'gp:' + cid, t0); await DS.save();
    locClear(); sugHide(true); const bib = await bibAfter(); toast('Cita insertada' + (bib ? ' y añadida a la bibliografía.' : '.'), 2500, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange(); }
  finally { SUG.busy = false; }
}
const sugSoon = () => { clearTimeout(SUG.t); SUG.t = setTimeout(() => sugCheck().catch(() => {}).then(() => edCheck()).catch(() => {}), 250); };

/* ---- v40.20: ventana de búsqueda (buscar.html), como una ventanita aparte: escribes, flechas y Enter ---- */
function openFinder(tok, nc) {   // v40.28: con tok (al escribir el símbolo), lo elegido sustituye a lo escrito
  if (!Office.context?.ui?.displayDialogAsync) return toast('Este Word no abre ventanas de complementos.');
  const u = new URL('buscar.html', location.href); u.searchParams.set('pj', GPW.pj); u.searchParams.set('st', docStyle()); u.searchParams.set('m', modeNow()); if (nc) u.searchParams.set('nc', '1');
  if (tok) GPW.finTok = tok;
  return new Promise(ok => Office.context.ui.displayDialogAsync(u.href, {height: 55, width: 32, displayInIframe: false}, r => {
    if (r.status !== 'succeeded') { GPW.finTok = ''; toast('No se pudo abrir la ventana: ' + (r.error?.message || ''), 4000); return ok(false); }
    const d = r.value, end = () => { const t = GPW.finTok; GPW.finTok = ''; return t; };
    d.addEventHandler(Office.EventType.DialogEventReceived, () => { end(); });   // la cerraste con la X
    d.addEventHandler(Office.EventType.DialogMessageReceived, a => { let m = {}; try { m = JSON.parse(a.message); } catch (e) {} d.close(); const t = end();
      const ids = (m.ids || []).filter(id => GPW.lib.has(id)), mm = ['p', 'n', 'y'].includes(m.m) ? m.m : 'p';
      if (!ids.length) return;
      if (nc) return addBib(ids).catch(e => toast('No se pudo añadir: ' + e.message, 4000));
      (t ? citeFromTok(t, ids, m.locs || [], mm) : insertCite(ids, m.locs || [], mm)).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); });
    ok(true); }));
}
async function citeFromTok(tok, ids, locs, m) {   // v40.28: lo que devuelve la ventana, en el sitio del símbolo escrito
  await sugClear();
  const cid = uid(), C = docCites(), c = C[cid] = blMark({ids, locs, m: tok.includes('-') && ids.length === 1 ? 'y' : m}); DS.set('gpc')(C);
  const all = (await WD.list().catch(() => [])).map(x => C[x.tag.slice(3)]).filter(Boolean).concat([c]);
  const t0 = citeText(c, citeCtx(all)); c.tx = citeTxt(t0); DS.set('gp_last')(c.ids); DS.set('gpc')(C); await WD.replaceBefore(tok, 'gp:' + cid, t0); await DS.save(); sugHide(true);
  const bib = await bibAfter(); toast('Cita insertada' + (bib ? ' y añadida a la bibliografía.' : '.'), 2500, () => undoCites(['gp:' + cid], new Map([['gp:' + cid, tok]]))); afterChange();
}
/* v40.28: atajos que se pueden cambiar en Ajustes (Office.actions.replaceShortcuts, Word de Microsoft 365) */
const SCW_DEF = {gpSug1: 'Ctrl+Alt+Shift+1', gpBuscar: 'Ctrl+Alt+Shift+C', gpPdf: 'Ctrl+Alt+Shift+P'};
const scGet = () => { try { return {...SCW_DEF, ...JSON.parse(PREF('atajos') || '{}')}; } catch (e) { return {...SCW_DEF}; } };
const shortcutLbl = id => (scGet()[id] || '').replace(/Shift/g, 'Mayús');
async function scSave(M) {   // M = {acción: 'Alt+1'}; los atajos 2…5 siguen al 1 (Alt+1 → Alt+2…)
  const A = Office.actions; if (!A?.replaceShortcuts) throw Error('tu Word no deja cambiar los atajos (hace falta Microsoft 365 reciente)');
  const S = {...scGet(), ...M}, base = S.gpSug1.replace(/\d$/, ''), all = {gpBuscar: S.gpBuscar, gpPdf: S.gpPdf};
  for (let i = 1; i <= 5; i++) all['gpSug' + i] = /\d$/.test(S.gpSug1) ? base + i : (i === 1 ? S.gpSug1 : SCW_DEF.gpSug1.replace(/1$/, i));
  await A.replaceShortcuts(all); prefSet('atajos', JSON.stringify(S)); return all;
}
const RIB_ST = {apa: 'apa', ieee: 'ieee', chicago_af: 'chicago_af', chicago_nb: 'chicago_nb', mla: 'mla', vancouver: 'vancouver', une_nf: 'une_nf'};   // v40.27: el menú Estilo de la cinta
function wireShortcuts() {   // atajos de teclado (atajos.json) y, v40.27, los botones de la pestaña GPapers de la cinta: solo con el panel en «tiempo de ejecución compartido» (Word 2408 o posterior)
  const A = Office.actions; if (!A?.associate) return false;
  const act = (id, fn) => A.associate(id, async ev => { try { await fn(); } catch (e) { toast(e.message, 4000); } finally { try { ev?.completed?.(); } catch (e) {} } });   // un botón de la cinta espera completed()
  const show = tab => { try { Office.addin?.showAsTaskpane?.(); } catch (e) {} if (tab) tabGo(tab); };
  for (let i = 0; i < 5; i++) A.associate('gpSug' + (i + 1), () => sugPick(i).catch(e => toast(e.message, 4000)));
  A.associate('gpBuscar', ev => { openFinder(); try { ev?.completed?.(); } catch (e) {} });
  A.associate('gpPdf', ev => { pdfAtCursor(); try { ev?.completed?.(); } catch (e) {} });
  A.associate('gpPanel', ev => { show('cite'); try { ev?.completed?.(); } catch (e) {} });
  act('gpUpd', () => connect(false).then(() => convertKeys(true)).then(() => updateAll()));
  act('gpBib', () => insertBib());
  act('gpKeys', async () => { const n = await convertKeys(); if (n) await updateAll(true); });
  act('gpRev', async () => { show('doc'); await review(); });
  act('gpEdit', async () => { show('cite'); await editAtCursor(); });   // v40.31: botones nuevos de la cinta
  act('gpAddBib', async () => { await addBibAsk(); });
  act('gpBibEdit', async () => { show('doc'); await bibEditOpen(); });
  act('gpHl', async () => show('hl'));
  act('gpExp', async () => show('exp'));
  act('gpBibHere', async () => { await insertBib(true); });   // v40.37: lo de la bibliografía y las herramientas, también en la cinta
  act('gpBibNew', async () => { const t = await WD.selection(true).catch(() => ''); if (t && t.length <= 80) return insertBib(true, 'gp:bib:' + uid(), '', t); show('doc'); await bibBoxGo('#bbNew', 'Escribe su título y pulsa «＋ Añadir aquí» (o selecciona tu título en Word y vuelve a pulsar el botón).'); });
  act('gpBibSub', async () => { const t = await WD.selection(true).catch(() => ''), BT = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag)).map(x => x.tag);
    if (t && t.length <= 80 && BT.length <= 1) return bibSub(BT[0] || 'gp:bib', t); show('doc'); await bibBoxGo('[data-bsn]', 'Escribe el título del apartado y pulsa «＋ Apartado».'); });
  act('gpDestPick', async () => { show('doc'); await bibBoxGo('#bbTo', 'Elige a qué lista van las citas nuevas.') || toast('Primero crea un apartado u otra bibliografía (botones de al lado).', 4500); });
  act('gpDestAll', async () => { await blSet(''); });
  act('gpTbl', async () => { show('doc'); await drawDoc(); GPW.tbOpen = true; const d = $('#tbBox'); if (d) { d.open = true; d.scrollIntoView({block: 'start'}); } });
  act('gpOut', async () => { await insertOutline(); });
  act('gpCopy', async () => { await exportClean(); });
  act('gpCfg', async () => show('cfg'));
  for (const [v] of BIB_O) act('gpO_' + v, async () => bibOrd('*', 'o', v));   // v40.38: orden, números y autor repetido (regla general)
  for (const [k, v] of [['yes', 'yes'], ['no', 'no'], ['style', 'style']]) act('gpN_' + k, async () => bibOrd('*', 'n', v));
  for (const [k, v] of [['off', 'off'], ['long', '———'], ['em', '—'], ['hy', '-']]) act('gpD_' + k, async () => bibOrd('*', 'd', v));
  act('gpOrdList', async () => { show('doc'); await bibBoxGo('.bbd summary', 'Cada lista y apartado tiene su «Orden y números»; la regla general vale para las que no lo cambien.'); const d = $('#bibBox .bbd'); if (d) d.open = true; });
  for (const [k, v] of Object.entries(RIB_ST)) act('gpSt_' + k, async () => { if (STYLES[v]) await setStyle(v); });
  if (PREF('atajos')) scSave({}).catch(e => console.debug('[atajos]', e));   // v40.28: los atajos que elegiste
  return true;
}
function watchTyping() {
  try { Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, sugSoon); } catch (e) {}
  try { if (Office.context.requirements?.isSetSupported?.('WordApi', '1.6')) Word.run(async ctx => { ctx.document.onParagraphChanged.add(async () => sugSoon()); await ctx.sync(); }).catch(() => {}); } catch (e) {}
}

/* ---- Pestaña Citar ---- */
const tagName = id => db.tags.find(t => t.id === id)?.name || '';
function matches(p, q) {
  if (!q) return true; const h = [p.title, p.alias, p.year, p.venue, p.key, ...(p.authors || []), ...p.tagIds.map(tagName)].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every(w => h.includes(w));
}
function drawCite() {
  if (!GPW.lib) return;
  { const b = blNow(), el = $('#blInfo'); if (el) { el.hidden = !b; if (b) el.innerHTML = `Las citas nuevas van a <b>${esc(bibLbl(b))}</b> <button class="lnk" id="blOff" title="Volver a que cada obra vaya según lo que lleve cada lista">✕ quitar</button>`; } }   // v40.36
  const q = $('#q').value.trim(), s = $('#fSec').value, t = $('#fTag').value, X = citeCtx([]);
  const only = GPW.only, N = new Set(docNoCite()), nf = (s ? 1 : 0) + (t ? 1 : 0) + (only === 'doc' ? 1 : 0);
  $('#bFlt').textContent = '⚲ Filtros' + (nf ? ` (${nf})` : '') + ($('#flt').hidden ? ' ▾' : ' ▴');
  $('#onlyBar').hidden = !only; if (only) $('#onlyBar').innerHTML = (only === 'doc' ? 'Solo los papers de este documento' : 'El paper de lo seleccionado') + ' <button class="lnk" id="bAllP">Ver todos</button>';
  $('#fDoc').checked = only === 'doc';
  const IB = isIbid(q) ? new Set(lastIds()) : null, L = IB ? [...IB].map(id => GPW.lib.get(id)) : db.papers.filter(p => (only === 'doc' ? GPW.docIds.has(p.id) : !only || p.id === only) && matches(p, q) && (!s || p.sectionIds.includes(s)) && (!t || p.tagIds.includes(t))).sort((a, b) => COLLW.compare(sortK(a), sortK(b)) || (+a.year || 0) - (+b.year || 0));
  const R = {leido: 'Leído', leyendo: 'Leyendo', por_leer: 'Por leer'}, ty = p => TYPES[p.type] || CTYPES.get(p.type)?.name || '';
  const chips = p => { const n = GPW.docCnt.get(p.id) || 0, A = annsOf(p).length, pdf = p.pdf || p.pdf2;
    return [n ? `<i class="c" title="Veces que lo citas en este documento">❝ ${n === 1 ? 'citado 1 vez' : `citado ${n} veces`}</i>` : '', N.has(p.id) ? '<i class="n">📚 solo bibliografía</i>' : '', p.retracted ? '<i class="w">⚠ Retractado</i>' : '',
      ty(p) ? `<i>${esc(ty(p))}</i>` : '', R[p.reading] ? `<i>${R[p.reading]}</i>` : '', pdf ? `<i title="Tiene PDF${A ? ' con subrayados (pestaña Lecturas)' : ''}">📄 PDF${A ? ` · ${A} ${A === 1 ? 'subrayado' : 'subrayados'}` : ''}</i>` : ''].join(''); };
  $('#list').innerHTML = L.slice(0, 80).map(p => `<div class="it${p.cited ? ' cit' : ''}" data-id="${esc(p.id)}" tabindex="0" title="Clic: insertar la cita · Mayús+clic o ＋: añadirla a un grupo"><div class="itx"><b>${esc(citeTxt(STYLES[X.o.style].inText(p, X.o, '').slice(-1)[0]?.t || pName(p)))}</b><div class="tt">${esc(p.alias || p.title)}</div><div class="tg">${chips(p)}</div></div><div class="acts"><button class="add" data-add="${esc(p.id)}" title="Añadir al grupo (para citar varios juntos)">＋</button><button class="add nc${N.has(p.id) ? ' on' : ''}" data-nc="${esc(p.id)}" title="${N.has(p.id) ? 'Va en la bibliografía sin cita: clic para quitarlo' : 'Ponerlo en la bibliografía sin citarlo en el texto'}">📚</button>${annsOf(p).length || notesOf(p).length ? `<button class="add" data-hl="${esc(p.id)}" title="Ver sus subrayados y notas">🖍</button>` : ''}</div></div>`).join('')
    + (L.length > 80 ? `<p class="small">${L.length - 80} más: afina la búsqueda.</p>` : '') + (!L.length ? '<p class="small">Nada con esa búsqueda.</p>' : '');
  if (!L.some(p => p.id === GPW.prevId)) GPW.prevId = L[0]?.id || '';
  drawPrev(); drawFirst();
}
function drawPrev() {   // v40.27: «Se insertará: (García, 2021, p. 45)», con la forma, la página y el grupo de ahora
  const b = $('#prev'), id = GPW.prevId; if (!GPW.lib || !id || !GPW.lib.has(id)) { b.hidden = true; return; }
  const G = [...GPW.group, {id, loc: locNow(), pre: $('#pre').value.trim(), suf: $('#suf').value.trim()}], fn = fnMode() && FN_OK(), c = {ids: G.map(x => x.id), locs: G.map(x => x.loc), pre: G.map(x => x.pre || ''), suf: G.map(x => x.suf || ''), m: fn ? 'p' : modeNow(), ...(fn ? {fn: true} : {})};
  let t = ''; try { t = citeTxt(citeText(c, citeCtx([...GPW.docAll, c]))); } catch (e) { b.hidden = true; return; }
  b.hidden = false; b.innerHTML = `Se insertará${fn ? ' como nota al pie' : ''}${G.length > 1 ? ` (grupo de ${G.length})` : ''}: <b>${esc(t)}</b>`;
}
function drawFirst() {   // v40.27: los primeros pasos, la primera vez que se usa en un documento
  const f = $('#first'), show = GPW.lib && !DS.get('gp_ok') && !Object.keys(docCites()).length; f.hidden = !show; if (!show) return;
  const pj = GPW.idx?.projects?.find(p => p.id === GPW.pj)?.name || 'Proyecto principal';
  f.innerHTML = `<b>✔ Conectado.</b> Este documento usa el proyecto <b>${esc(pj)}</b> y el estilo <b>${esc(STYLES[docStyle()]?.name || '')}</b> (cámbialo arriba).<ol><li>Pon el cursor en Word donde va la cita.</li><li>Busca el paper aquí y haz clic, o escribe <b>@</b> y el autor en el texto.</li><li>La bibliografía se hace sola al final (o donde pongas 📍 en Documento).</li></ol><button class="pri" id="bOk">Entendido</button> <button class="lnk" id="bOkH">Ver la ayuda</button>`;
  $('#bOk').onclick = () => { DS.put('gp_ok', true); f.hidden = true; }; $('#bOkH').onclick = () => helpShow(true);
}
function drawGroup() {
  const g = $('#grp'); g.hidden = !GPW.group.length;
  g.innerHTML = 'Grupo: ' + GPW.group.map((x, i) => `<span class="chip">${x.pre ? esc(x.pre) + ' ' : ''}${esc(pName(GPW.lib.get(x.id)))}${x.loc ? ', ' + esc(x.loc) : ''} <button data-rm="${i}" aria-label="Quitar">✕</button></span>`).join('') + `<button class="pri" id="bGrp">Insertar grupo (${GPW.group.length})</button>`;
  drawPrev();
}
const modeNow = () => document.querySelector('input[name=mode]:checked').value;
function pick(id, add) {
  if (GPW.ed && GPW.edAdd) return edAddPaper(id);   // v40.29: añadir una obra a la cita que estás editando
  const it = {id, loc: locNow(), pre: $('#pre').value.trim(), suf: $('#suf').value.trim()};
  if (add) { GPW.group.push(it); locClear(); drawGroup(); return; }
  if (GPW.group.length) { GPW.group.push(it); return insertGroup(); }
  insertCite([id], [it.loc], modeNow(), {pre: [it.pre], suf: [it.suf]}).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); locClear();
  if (GPW.only && GPW.only !== 'doc') { GPW.only = ''; drawCite(); }
}
function insertGroup() { const G = GPW.group; GPW.group = []; drawGroup(); locClear(); insertCite(G.map(x => x.id), G.map(x => x.loc), modeNow(), {pre: G.map(x => x.pre || ''), suf: G.map(x => x.suf || '')}).catch(e => toast('No se pudo insertar: ' + e.message, 4000)); }

/* ---- v40.29: tipo de localizador, prefijo y sufijo, y editar una cita ya puesta ---- */
const LOCT = [['', 'Página'], ['cap.', 'Capítulo'], ['sec.', 'Sección'], ['párr.', 'Párrafo'], ['fig.', 'Figura'], ['tabla', 'Tabla'], ['vol.', 'Volumen'], ['art.', 'Artículo']];
const locOpts = v => LOCT.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('');
const locJoin = (t, v) => { v = String(v || '').trim(); return v ? (t ? t + ' ' : '') + v : ''; };
const locSplit = loc => { const m = /^(cap\.|sec\.|párr\.|fig\.|tabla|vol\.|art\.)\s*(.*)$/i.exec(String(loc || '').trim()); return m ? [m[1].toLowerCase(), m[2]] : ['', String(loc || '').trim()]; };
const locNow = () => locJoin($('#locT').value, $('#loc').value);
function locClear() { $('#loc').value = ''; $('#pre').value = ''; $('#suf').value = ''; }
async function edCheck() {   // el cursor está dentro de una cita de GPapers: el panel la ofrece para editarla
  if (!GPW.lib || GPW.edAdd) return;
  const tag = await WD.citeAtCursor().catch(() => ''), c = tag && docCites()[tag.slice(3)];
  if (!c || !/^gp:/.test(tag) || isBibTag(tag)) { if (GPW.ed && !GPW.edDirty) { GPW.ed = null; drawEd(); } return; }
  if (GPW.ed?.tag === tag) return;
  if (GPW.ed && GPW.edDirty) return;   // estás cambiando otra: no la pisa
  GPW.bibL = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag));   // v40.36: las bibliografías, para «Va en la bibliografía»
  GPW.ed = {tag, c: JSON.parse(JSON.stringify(c))}; GPW.edDirty = false; drawEd();
}
async function edOpen(tag) { const c = docCites()[tag.slice(3)]; if (!c) return; GPW.bibL = (await WD.list().catch(() => [])).filter(x => isBibTag(x.tag)); GPW.ed = {tag, c: JSON.parse(JSON.stringify(c))}; GPW.edDirty = false; tabGo('cite'); drawEd(); }
function drawEd() {
  const b = $('#edit'), E = GPW.ed; b.hidden = !E; $('#citeMain').hidden = !!E && !GPW.edAdd; if (!E) return;
  const c = E.c, X = citeCtx([...GPW.docAll.filter(x => x !== docCites()[E.tag.slice(3)]), c]), pv = citeTxt(citeText(c, X)), mod = c.keep || (c.tx && GPW.mods?.some(m => m.tag === E.tag));
  b.innerHTML = `<div class="edh"><b>✎ Cita donde está el cursor</b><button class="ico x" data-ed="close" aria-label="Cerrar">✕</button></div><div class="prev">Quedará así: <b>${esc(pv)}</b></div>`
    + (mod ? '<p class="small">✎ Esta cita la cambiaste a mano. Al guardar, GPapers la vuelve a hacer.</p>' : '')
    + c.ids.map((id, i) => { const p = GPW.lib.get(id), [t, v] = locSplit(c.locs?.[i]); return `<div class="edi"><div class="ch"><b>${p ? esc(pName(p)) + ' (' + esc(p.year || 's. f.') + ')' : '[ya no está en GPapers]'}</b>${c.ids.length > 1 ? `<button class="lnk" data-ed="rm" data-i="${i}" title="Quitar esta obra de la cita">✕ quitar</button>` : ''}</div>
      <div class="row"><select data-edf="lt" data-i="${i}" aria-label="Tipo">${locOpts(t)}</select><input data-edf="loc" data-i="${i}" value="${esc(v)}" placeholder="45" size="6" aria-label="Número"></div>
      <div class="row"><input data-edf="pre" data-i="${i}" value="${esc(c.pre?.[i] || '')}" placeholder="Prefijo (véase…)"><input data-edf="suf" data-i="${i}" value="${esc(c.suf?.[i] || '')}" placeholder="Sufijo (cursiva añadida…)"></div></div>`; }).join('')
    + (c.fn ? '<p class="small">Va como nota al pie.</p>' : `<div class="seg">${[['p', '(Autor, año)'], ['n', 'Autor (año)'], ['y', '(año)']].map(([k, n]) => `<label><input type="radio" name="edm" value="${k}"${c.m === k ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>`)
    + (() => { const SL = bibSlots(GPW.bibL || []); return SL.length > 1 ? `<label class="bbt">Va en la bibliografía <select data-edf="bl"><option value="">Según lo que lleve cada lista</option>${SL.map(t => `<option value="${esc(t)}"${c.bl === t ? ' selected' : ''}>${esc(bibLbl(t))}</option>`).join('')}</select></label>${c.bl && (bibCfg()[c.bl]?.sec || SL.some(k => bibCfg()[k]?.sec)) ? `<label class="small" title="Cambia también la sección de bibliografía de sus obras en GPapers (para todos los documentos)"><input type="checkbox" data-edf="blg"${GPW.ed?.blg ? ' checked' : ''}> También en GPapers</label>` : ''}` : ''; })()   // v40.36: mover esta cita a otra lista
    + `<p>${GPW.edAdd ? '<b>Haz clic en el paper que quieres añadir (abajo).</b> <button class="lnk" data-ed="addno">Cancelar</button>' : '<button class="lnk" data-ed="add">＋ Añadir otra obra a esta cita</button>'}</p>`
    + `<div class="acts2"><button class="pri" data-ed="ok">Guardar</button><button data-ed="close">Cancelar</button><button class="danger" data-ed="del">Quitar la cita</button></div>`;
}
function edField(e) {   // cambios en el editor (sin guardar todavía)
  const E = GPW.ed, f = e.target.dataset.edf, i = +e.target.dataset.i; if (!E) return;
  if (e.target.name === 'edm') { E.c.m = e.target.value; GPW.edDirty = true; return drawEd(); }
  if (!f) return; const c = E.c, n = c.ids.length;
  if (f === 'bl') { if (e.target.value) c.bl = e.target.value; else delete c.bl; GPW.edDirty = true; return drawEd(); }
  if (f === 'blg') { E.blg = e.target.checked; return; }   // v40.40
  if (f === 'lt' || f === 'loc') { const row = e.target.closest('.edi'); (c.locs ||= Array(n).fill(''))[i] = locJoin(row.querySelector('[data-edf=lt]').value, row.querySelector('[data-edf=loc]').value); }
  else (c[f] ||= Array(n).fill(''))[i] = e.target.value;
  GPW.edDirty = true; const pv = $('#edit .prev b'); if (pv) { const X = citeCtx([...GPW.docAll, c]); pv.textContent = citeTxt(citeText(c, X)); }
}
function edAddPaper(id) { const c = GPW.ed.c, n = c.ids.length; c.ids.push(id); (c.locs ||= Array(n).fill('')).push(''); if (c.pre) c.pre.push(''); if (c.suf) c.suf.push(''); GPW.edAdd = false; GPW.edDirty = true; drawEd(); }
async function edDo(a, i) {
  const E = GPW.ed; if (!E) return;
  if (a === 'close') { GPW.ed = null; GPW.edAdd = false; GPW.edDirty = false; return drawEd(); }
  if (a === 'add') { GPW.edAdd = true; drawEd(); return $('#q').focus(); }
  if (a === 'addno') { GPW.edAdd = false; return drawEd(); }
  if (a === 'rm') { for (const k of ['ids', 'locs', 'pre', 'suf']) E.c[k]?.splice(i, 1); GPW.edDirty = true; return drawEd(); }
  const C = docCites(), cid = E.tag.slice(3);
  if (a === 'del') { const old = C[cid]; await WD.removeCc(E.tag); delete C[cid]; DS.set('gpc')(C); await DS.save(); GPW.ed = null; drawEd(); if (autoBib()) await updateAll(true);
    toast('Cita quitada.', 3000, async () => { await insertCite(old.ids, old.locs || [], old.m, {pre: old.pre, suf: old.suf}); }); return afterChange(); }
  if (a === 'ok') { const c = {...E.c}; delete c.tx; delete c.keep; for (const k of ['pre', 'suf']) if (c[k] && !c[k].some(Boolean)) delete c[k];
    const old = C[cid]; C[cid] = c; DS.set('gpc')(C); await DS.save(); const blg = E.blg && c.bl; GPW.ed = null; GPW.edDirty = false; drawEd();
    if (blg) { const n = await secMove(c.ids, bibCfg()[c.bl]?.sec || ''); if (n) toast(`${n === 1 ? 'Su obra cambia' : n + ' obras cambian'} también de sección de bibliografía en GPapers.`, 4000); }   // v40.40
    await updateAll(true, autoBib() ? 'end' : false); toast('Cita cambiada.', 3000, async () => { const D = docCites(); D[cid] = {...old}; delete D[cid].tx; DS.set('gpc')(D); await DS.save(); await updateAll(true); }); }
}

/* ---- Ajustes ---- */
function drawCfg() {
  const P = GPW.idx?.projects?.length ? GPW.idx.projects : [{id: 'main', name: 'Proyecto principal'}];
  $('#cPj').innerHTML = P.map(p => `<option value="${esc(p.id)}" ${p.id === GPW.pj ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const st = docStyle(), O = Object.entries(STYLES).map(([k, s]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${esc(s.name)}</option>`).join(''); $('#cSty').innerHTML = O; $('#tSty').innerHTML = O;
  $('#cAuto').checked = !!DS.get('gp_auto'); $('#cAutoB').checked = autoBib(); $('#cFn').checked = fnMode(); $('#cGoal').value = +DS.get('gp_goal') || ''; $('#ver').textContent = 'GPapers para Word ' + GPW.v;
  $('#cTheme').value = themeGet();
  $('#cBo').innerHTML = `<b>Bibliografía</b> (regla general; cada lista puede cambiarla en Documento)<label>Orden ${ordSel('*', 'o', true)}</label><label>Números ${ordSel('*', 'n', true)}</label><label>Varias obras del mismo autor ${ordSel('*', 'd', true)}</label>`;   // v40.38
  $('#cLang').value = ['es', 'en'].includes(DS.get('gp_lang')) ? DS.get('gp_lang') : ''; $('#cFnK').value = DS.get('gp_fnk') === 'end' ? 'end' : ''; $('#cIbid').checked = ibidOn(); $('#cSort').checked = keepSorted(); $('#cMan').checked = manualUpd();
  $('#cTrig').value = trig(); $('#cSMode').value = sMode(); $('#cSColor').checked = sColor(); $('#cAutoK').checked = autoKey();
  const S = scGet(); $('#scSug').value = S.gpSug1; $('#scBus').value = S.gpBuscar; $('#scPdf').value = S.gpPdf;
  $('#acct').innerHTML = GPW.tok ? '<p class="small"><span class="dot"></span>Conectado con Google Drive.</p>' : '<p class="small"><span class="dot off"></span>Sin conectar con Google. <button class="lnk" id="bConn2">Entrar con Google</button></p>';
  if ($('#bConn2')) $('#bConn2').onclick = () => connect(true);
}
async function setStyle(v) {   // el estilo del documento, desde la barra de arriba, Ajustes o la cinta
  DS.put('gp_style', v); $('#cSty').value = v; $('#tSty').value = v; $('#cFn').checked = fnMode(); drawCite(); stInfo();
  await updateAll().catch(() => {}); toast('Estilo: ' + (STYLES[v]?.name || v) + '. Citas y bibliografía rehechas.');
}
function drawFilters() {
  $('#fSec').innerHTML = '<option value="">Todas las secciones</option>' + db.sections.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('#fTag').innerHTML = '<option value="">Todas las etiquetas</option>' + db.tags.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
}
function drawAll() { docIdsLoad().then(() => drawCite()); drawFilters(); drawCfg(); stInfo(); drawCite(); drawHl(); drawDoc(); drawExp(); }
function tabGo(tab) {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === tab)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + tab));
  if (tab === 'doc') drawDoc(); if (tab === 'hl') drawHl(); if (tab === 'exp') drawExp(); if (tab === 'cite') docIdsLoad().then(drawCite);
}
/* v40.27: claro u oscuro: automático según el tema de Office (o del sistema), o el que elijas en Ajustes */
const themeGet = () => { try { return localStorage.getItem('gpw-theme') || ''; } catch (e) { return ''; } };
function themeApply() {
  const t = themeGet(); let dark = t === 'dark';
  if (!t) { const bg = (() => { try { return Office.context.officeTheme?.bodyBackgroundColor; } catch (e) { return ''; } })();
    if (bg && /^#?[0-9a-f]{6}$/i.test(bg)) { const n = parseInt(bg.replace('#', ''), 16), l = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; dark = l < .5; }
    else dark = !!window.matchMedia?.('(prefers-color-scheme: dark)').matches; }
  document.body.classList.toggle('dark', dark);
}
function helpShow(on) { $('#help').hidden = !on; }

/* ---- Arranque ---- */
function wire() {
  $$('.tabs button').forEach(b => b.onclick = () => tabGo(b.dataset.tab));
  $('#q').oninput = drawCite;
  $('#sug').onclick = e => { const g = e.target.closest('[data-sg]'); if (g) sugPick(+g.dataset.sg).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#bFind').onclick = () => openFinder();
  $('#bFlt').onclick = () => { $('#flt').hidden = !$('#flt').hidden; $('#bFlt').setAttribute('aria-expanded', String(!$('#flt').hidden)); drawCite(); };
  $('#q').onkeydown = e => { const f = $('#list .it'); if (!f) return; if (e.key === 'Enter') { e.preventDefault(); pick(f.dataset.id, e.shiftKey); } else if (e.key === 'ArrowDown') { e.preventDefault(); f.focus(); } };   // v40.19: Enter = el primero
  $('#fDoc').onchange = e => { GPW.only = e.target.checked ? 'doc' : ''; docIdsLoad().then(drawCite); };
  $('#onlyBar').onclick = e => { if (e.target.id === 'bAllP') { GPW.only = ''; drawCite(); } };
  $('#bSel').onclick = () => fromSelection().catch(er => toast('No se pudo leer la selección: ' + er.message, 4000));
  $('#bKeys').onclick = () => convertKeys().then(n => n && updateAll(true)).catch(er => toast('No se pudo: ' + er.message, 4000)); $('#fSec').onchange = drawCite; $('#fTag').onchange = drawCite;
  $('#list').onclick = e => { const hl = e.target.closest('[data-hl]'); if (hl) { GPW.hlPid = hl.dataset.hl; $('#hlQ').value = ''; return tabGo('hl'); } const nc = e.target.closest('[data-nc]'); if (nc) return toggleNoCite(nc.dataset.nc); const a = e.target.closest('[data-add]'); if (a) return pick(a.dataset.add, true); const it = e.target.closest('.it'); if (it) pick(it.dataset.id, e.shiftKey); };
  const prevOn = e => { const it = e.target.closest?.('.it'); if (it && it.dataset.id !== GPW.prevId) { GPW.prevId = it.dataset.id; drawPrev(); } };
  $('#list').onmouseover = prevOn; $('#list').addEventListener('focusin', prevOn);
  $('#locT').innerHTML = locOpts(''); $('#locT').onchange = drawPrev; $('#pre').oninput = drawPrev; $('#suf').oninput = drawPrev;
  $('#bAff').onclick = () => { const a = $('#aff'); a.hidden = !a.hidden; $('#bAff').setAttribute('aria-expanded', String(!a.hidden)); if (!a.hidden) $('#pre').focus(); };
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
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#help').hidden) helpShow(false); });
  $('#toastU').onclick = () => { const u = UNDOW; $('#toastBox').hidden = true; UNDOW = null; if (u) Promise.resolve(u()).catch(er => toast('No se pudo deshacer: ' + er.message + '. Prueba con Ctrl+Z en Word.', 5000)); };
  $('#hlP').onchange = e => { GPW.hlPid = e.target.value; GPW.hlCol = ''; drawHl(); };
  $('#hlQ').oninput = () => drawHl();
  $('#hlC').onclick = e => { const b = e.target.closest('[data-col]'); if (b) { GPW.hlCol = b.dataset.col; drawHl(); } };
  $('#hlList').onclick = e => { const nt = e.target.closest('[data-nt]'); if (nt) return insertNoteW(nt.dataset.nt, nt.dataset.p).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); const a = e.target.closest('[data-a]'); if (a) insertHl(a.dataset.a, a.dataset.p).catch(er => toast('No se pudo insertar: ' + er.message, 4000)); };
  $('#hlList').onkeydown = e => { if (e.key === 'Enter' && e.target.closest('[data-a],[data-nt]')) { e.preventDefault(); e.target.click(); } };
  $('#blInfo').onclick = e => { if (e.target.id === 'blOff') blSet('').catch(() => {}); };
  $('#docInfo').onchange = e => { const t = e.target, E = er => toast('No se pudo: ' + er.message, 4000);   // v40.34: título y obras de cada bibliografía
    if (t.id === 'bbTo') return blSet(t.value).catch(E);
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
  $('#cTheme').onchange = e => { try { localStorage.setItem('gpw-theme', e.target.value); } catch (er) {} themeApply(); };
  $('#bBib').onclick = () => insertBib().catch(e => toast('No se pudo: ' + e.message, 4000));
  $('#cPj').onchange = e => { DS.put('gp_pj', e.target.value); GPW.pj = e.target.value; connect(true); };
  $('#cSty').onchange = e => setStyle(e.target.value);
  $('#cAuto').onchange = e => DS.put('gp_auto', e.target.checked);
  $('#bUnlink').onclick = async () => { if (!confirm('¿Dejar todas las citas y la bibliografía de ESTE documento como texto normal? El panel ya no podrá actualizarlas. (Para mandarlo a alguien es mejor Exportar → Copia para entregar.)')) return; const n = await WD.unlink(); DS.put('gpc', {}); toast(`Listo: ${n || 'todas las'} citas quedan como texto.`, 4000); };
  try { Office.context.officeTheme && Office.context.document.addHandlerAsync?.(Office.EventType?.OfficeThemeChanged || 'officeThemeChanged', themeApply); } catch (e) {}
  try { window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', themeApply); } catch (e) {}
}
function start() { themeApply(); wire(); wireShortcuts(); watchTyping(); docId(); GPW.pj = DS.get('gp_pj') || 'main'; GPW.autoPend = !!DS.get('gp_auto'); libFromCache().finally(() => connect(false)); }
if (window.Office && Office.onReady) Office.onReady(() => start()); else document.addEventListener('DOMContentLoaded', start);

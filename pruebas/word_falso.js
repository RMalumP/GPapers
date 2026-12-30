/* Word falso para las pruebas del complemento (pruebas/prueba_word.py): lo justo de Office.js que usa word/panel.js.
   El documento es una lista de trozos: texto suelto, títulos y controles de contenido. Lo insertado va al final (donde está el cursor). */
(() => {
  const DOC = window.DOC = [], SET = window.DOCSET = {};
  const mkRange = () => ({font: {}, select() {}, insertContentControl() { return mkCC(); }});
  function mkCC(at) {
    const cc = {kind: 'cc', tag: '', title: '', appearance: '', segs: [], html: '', font: {},
      search(t) { return {load() {}, items: cc.text.endsWith(t) ? [{delete() { const all = cc.text.slice(0, -t.length); cc.segs = all ? [{t: all}] : []; cc.html = ''; }}] : []}; },
      get text() { return cc.html ? cc.html.replace(/<[^>]+>/g, '') : cc.segs.map(s => s.t).join(''); },
      insertText(t, where) { if (where === 'Replace') { cc.segs = []; cc.html = ''; } const s = {t, i: false, b: false}; if (t) cc.segs.push(s); return {font: {set italic(v) { s.i = v; }, set bold(v) { s.b = v; }}}; },
      insertHtml(h) { cc.html = h; cc.segs = []; }, load() {}, getRange(w) { return {...mkRange(), cc, text: '', select() { if (w === 'After' && window.CURCC === cc && !window.TERCO) fuera(cc); }, insertText(t, a) { const n = fuera(cc, t); return {select() { window.CUR = n; window.CURCC = null; }}; }, insertBookmark(name) { ctx.document.deleteBookmark(name); DOC.splice(DOC.indexOf(cc) + 1, 0, {kind: 'bm', name, fnote: cc.fnote, enote: cc.enote}); }}; },   // el marcador va justo detrás del control
     
      get paragraphs() { return {load() {}, items: (cc.html ? cc.html.split(/<\/p>/).map(x => x.replace(/<[^>]+>/g, '')).filter(Boolean) : [cc.text]).map(text => ({text}))}; }, select() { window.SELECTED = cc; },
      delete(keep) { const i = DOC.indexOf(cc); if (i >= 0) DOC.splice(i, 1, ...(keep ? [{kind: 'text', text: cc.text}] : [])); }};
    if (at == null) DOC.push(cc); else DOC.splice(at, 0, cc); return cc;
  }
  function fuera(cc, t) {   // el cursor pasa detrás del control (con «t», tras insertarlo ahí). window.TERCO: Word lo vuelve a meter dentro si no hay nada detrás
    const n = {kind: 'text', text: t || ''}; DOC.splice(DOC.indexOf(cc) + 1, 0, n); if (t == null) { window.CUR = n; window.CURCC = null; } return n;
  }
  function antes() {   // lo que hay en el párrafo antes del trozo del cursor
    const i = DOC.indexOf(window.CUR), L = []; for (let k = i - 1; k >= 0 && (DOC[k].kind === 'text' || DOC[k].kind === 'cc' && !/^gp:bib(:|$)/.test(DOC[k].tag)); k--) L.unshift(DOC[k]); return L;
  }
  function curRange() {   // del principio del párrafo al cursor: el trozo de texto window.CUR (el cursor está al final)
    return {get text() { return window.CUR ? antes().map(x => x.text).join('') + window.CUR.text : ''; }, load() {}, get contentControls() { return {load() {}, items: antes().filter(x => x.kind === 'cc')}; },
      search(tok) { const n = window.CUR, M = []; if (!n) return {load() {}, items: M}; const t = n.text.toLowerCase(), q = tok.replace(/\^t$/, '\t').toLowerCase(); let i = -1;
        while ((i = t.indexOf(q, i + 1)) >= 0) { const r = {font: {color: '#000000'}, start: i, end: i + q.length, delete() { n.text = n.text.slice(0, r.start) + n.text.slice(r.end); }, insertContentControl() { const x = n.text, k = DOC.indexOf(n), after = {kind: 'text', text: x.slice(r.end)}; n.text = x.slice(0, r.start); DOC.splice(k + 1, 0, after); window.CUR = after; const cc = mkCC(k + 1); cc.segs = [{t: x.slice(r.start, r.end)}]; return cc; }}; M.push(r); }
        return {load() {}, items: M}; }};
  }
  function mkPara(t, at, skip) {   // un párrafo: «styleBuiltIn = 'Heading1'» lo vuelve título; insertParagraph encadena
    const p = {kind: 'p', text: t || '', leftIndent: 0, getRange: () => mkRange(), set styleBuiltIn(v) { const m = /^Heading(\d)$/.exec(v); if (m) { p.kind = 'h'; p.lv = +m[1]; } },
      insertParagraph: t2 => mkPara(t2, DOC.indexOf(p) + 1)};
    if (!skip) { if (at == null) DOC.push(p); else DOC.splice(at, 0, p); } return p;
  }
  function paras() {   // trozos seguidos de texto y citas = un párrafo; títulos, párrafos, tablas y la bibliografía, aparte
    const out = [], mkP = () => { const p = {text: '', N: [], styleBuiltIn: 'Normal', contentControls: {load() {}, items: []}, getRange: () => ({footnotes: notas('fnote', p.N), endnotes: notas('enote', p.N)})}; return p; }; let cur = null;
    for (const x of DOC) { if (x.kind === 'bm') continue; const inl = x.kind === 'text' || (x.kind === 'cc' && !/^gp:bib(:|$)/.test(x.tag) && !x.fnote && !x.enote);
      if (x.fnote || x.enote) { if (!cur) { cur = mkP(); out.push(cur); } cur.N.push(x); continue; }
      if (inl) { if (!cur) { cur = mkP(); out.push(cur); } cur.text += x.kind === 'cc' ? x.text : x.text || ''; if (x.kind === 'cc') cur.contentControls.items.push(x); continue; }
      cur = null; if (x.kind === 'table') continue;
      out.push({getRange: () => ({}), text: x.kind === 'cc' ? x.text : x.text || '', styleBuiltIn: x.kind === 'h' ? 'Heading' + x.lv : 'Normal', contentControls: {load() {}, items: x.kind === 'cc' ? [x] : []}}); }
    return out;
  }
  const nota = cc => ({cc, body: {text: cc.text, load() {}, contentControls: {load() {}, items: [cc]}}});   // cada cita en nota (fnote o enote) es una nota con solo su cita
  const notas = (k, L = DOC) => ({load() {}, get items() { return L.filter(x => x.kind === 'cc' && x[k]).map(nota); }});
  const ctx = {document: {
    deleteBookmark(name) { const i = DOC.findIndex(x => x.kind === 'bm' && x.name === name); if (i >= 0) DOC.splice(i, 1); },
    getBookmarkRangeOrNullObject(name) { const m = DOC.find(x => x.kind === 'bm' && x.name === name); return {isNullObject: !m, load() {}, insertContentControl() { const cc = mkCC(DOC.indexOf(m)); if (m.fnote) cc.fnote = true; if (m.enote) cc.enote = true; return cc; }}; },
    getSelection: () => ({select() {}, insertContentControl: () => mkCC(), text: window.SELTEXT || '', load() {},
      getRange: () => ({expandTo: () => ({load() {}, text: window.CURREST || ''}), insertText: t => ({font: {}, insertContentControl() { const i = window.CUR && DOC.includes(window.CUR) ? DOC.indexOf(window.CUR) + 1 : DOC.length; const cc = mkCC(i); cc.insertText(t); return cc; }})}),
      paragraphs: {getFirst: () => ({text: window.SELPARA || '', styleBuiltIn: window.SELPARALV ? 'Heading' + window.SELPARALV : 'Normal', load() {}, getRange: () => ({expandTo: () => curRange()}),
        getPreviousOrNullObject: () => ({text: window.PREVPARA || '', styleBuiltIn: window.PREVPARALV ? 'Heading' + window.PREVPARALV : 'Normal', isNullObject: window.PREVPARA == null, load() {}})})},
      insertText: t => { DOC.push({kind: 'text', text: t}); return {getRange: () => mkRange()}; },
      insertParagraph: t => mkPara(t, null, !t),
      insertFootnote: () => ({body: {search: () => ({load() {}, items: [{insertContentControl: () => { const cc = mkCC(); cc.fnote = true; return cc; }}]})}}),
      insertEndnote: () => ({body: {search: () => ({load() {}, items: [{insertContentControl: () => { const cc = mkCC(); cc.enote = true; return cc; }}]})}}),
      insertTable: (r, c, where, V) => { const tb = {kind: 'table', V, headerRowCount: 0, getCell: () => ({body: {getRange: () => ({insertContentControl: () => mkCC()})}})}; DOC.push(tb); return tb; },
      get parentContentControlOrNullObject() { if (window.CURCC?.getRange) { window.CURCC.isNullObject = false; return window.CURCC; } return {tag: window.CURCC?.tag || '', isNullObject: !window.CURCC, load() {}}; }}),
    get contentControls() { return {load() {}, get items() { return DOC.filter(x => x.kind === 'cc'); }, getByTag: t => ({load() {}, get items() { return DOC.filter(x => x.kind === 'cc' && x.tag === t); }})}; },
    body: {getRange: () => ({expandTo: r => { const L = DOC.slice(0, DOC.indexOf(r.cc)); return {footnotes: notas('fnote', L), endnotes: notas('enote', L)}; }}), insertParagraph: t => mkPara(t, null, !t), search(pat) {   // solo los patrones del complemento: [Smith, 2010, citado en @…], [@…] y @clave, en los trozos de texto
      const re = pat.startsWith('\\[[!') ? /\[[^\[\]@]+ @[^\]]*\]/g : pat.startsWith('\\[-') ? /\[-@[^\]]*\]/g : pat.startsWith('\\[') ? /\[@[^\]]*\]/g : /@[-A-Za-z0-9_:]{2,}/g, M = [];
      for (const node of DOC.filter(x => x.kind === 'text')) { const mine = []; for (const m of node.text.matchAll(re)) { const r = {node, start: m.index, end: m.index + m[0].length, text: m[0], mine,
        insertContentControl() { const n = r.node, t = n.text, i = DOC.indexOf(n), after = {kind: 'text', text: t.slice(r.end)}; n.text = t.slice(0, r.start); DOC.splice(i + 1, 0, after); const cc = mkCC(i + 1);
          for (const k of mine) if (k.node === n && k.start >= r.end) { k.node = after; k.start -= r.end; k.end -= r.end; } return cc; }}; mine.push(r); M.push(r); } }
      return {load() {}, items: M};
    },
    get paragraphs() { return {load() {}, get items() { return paras(); }}; }, get endnotes() { return notas('enote'); }, get footnotes() { return notas('fnote'); },
    get text() { return paras().map(p => p.text).join('\n'); }, load() {}}},
    sync: () => Promise.resolve()};
  window.Word = {run: fn => fn(ctx), InsertLocation: {end: 'End', replace: 'Replace'}};
  window.Office = {onReady: cb => setTimeout(() => cb({host: 'Word', platform: 'PC'})), AsyncResultStatus: {Succeeded: 'succeeded'}, EventType: {DialogMessageReceived: 'dialogMessageReceived', DocumentSelectionChanged: 'documentSelectionChanged'},
    context: {requirements: {isSetSupported: (n, v) => !!(window.REQ || {})[n + ' ' + v]}, document: {addHandlerAsync() {}, settings: {get: k => SET[k] === undefined ? null : JSON.parse(JSON.stringify(SET[k])), set: (k, v) => { SET[k] = JSON.parse(JSON.stringify(v)); }, saveAsync: cb => cb && cb({status: 'succeeded'})}},
      ui: {displayDialogAsync(url, opt, cb) { const D = window.DLG = {url, h: null, closed: false}; cb({status: 'succeeded', value: {addEventHandler(t, h) { D.h = h; }, close() { D.closed = true; }}}); }, messageParent(m) { (window.MSG ||= []).push(m); }}},
    actions: {associate(id, fn) { (window.ACT ||= {})[id] = fn; }}, addin: {showAsTaskpane: () => Promise.resolve()}};
})();

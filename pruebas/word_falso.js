/* Word falso para las pruebas del complemento (pruebas/prueba_word.py): lo justo de Office.js que usa word/panel.js.
   El documento es una lista de trozos: texto suelto, títulos y controles de contenido. Lo insertado va al final (donde está el cursor). */
(() => {
  const DOC = window.DOC = [], SET = window.DOCSET = {};
  const mkRange = () => ({select() {}, insertContentControl() { return mkCC(); }});
  function mkCC(at) {
    const cc = {kind: 'cc', tag: '', title: '', appearance: '', segs: [], html: '',
      get text() { return cc.html ? cc.html.replace(/<[^>]+>/g, '') : cc.segs.map(s => s.t).join(''); },
      insertText(t, where) { if (where === 'Replace') { cc.segs = []; cc.html = ''; } const s = {t, i: false, b: false}; if (t) cc.segs.push(s); return {font: {set italic(v) { s.i = v; }, set bold(v) { s.b = v; }}}; },
      insertHtml(h) { cc.html = h; cc.segs = []; }, getRange() { return mkRange(); },
      get paragraphs() { return {load() {}, items: (cc.html ? cc.html.split(/<\/p>/).map(x => x.replace(/<[^>]+>/g, '')).filter(Boolean) : [cc.text]).map(text => ({text}))}; }, select() { window.SELECTED = cc; },
      delete(keep) { const i = DOC.indexOf(cc); if (i >= 0) DOC.splice(i, 1, ...(keep ? [{kind: 'text', text: cc.text}] : [])); }};
    if (at == null) DOC.push(cc); else DOC.splice(at, 0, cc); return cc;
  }
  const ctx = {document: {
    getSelection: () => ({insertContentControl: () => mkCC(), text: window.SELTEXT || '', load() {}, paragraphs: {getFirst: () => ({text: window.SELPARA || '', load() {}})},
      insertText: t => { DOC.push({kind: 'text', text: t}); return {getRange: () => mkRange()}; },
      insertParagraph: t => { const p = {kind: 'p', text: t || '', leftIndent: 0, getRange: () => mkRange()}; if (t) DOC.push(p); return p; }}),
    get contentControls() { return {load() {}, get items() { return DOC.filter(x => x.kind === 'cc'); }, getByTag: t => ({load() {}, get items() { return DOC.filter(x => x.kind === 'cc' && x.tag === t); }})}; },
    body: {search(pat) {   // solo los dos patrones del complemento: [@…] y @clave, en los trozos de texto
      const re = pat.startsWith('\\[-') ? /\[-@[^\]]*\]/g : pat.startsWith('\\[') ? /\[@[^\]]*\]/g : /@[-A-Za-z0-9_:]{2,}/g, M = [];
      for (const node of DOC.filter(x => x.kind === 'text')) { const mine = []; for (const m of node.text.matchAll(re)) { const r = {node, start: m.index, end: m.index + m[0].length, text: m[0], mine,
        insertContentControl() { const n = r.node, t = n.text, i = DOC.indexOf(n), after = {kind: 'text', text: t.slice(r.end)}; n.text = t.slice(0, r.start); DOC.splice(i + 1, 0, after); const cc = mkCC(i + 1);
          for (const k of mine) if (k.node === n && k.start >= r.end) { k.node = after; k.start -= r.end; k.end -= r.end; } return cc; }}; mine.push(r); M.push(r); } }
      return {load() {}, items: M};
    },
    get paragraphs() { return {load() {}, get items() { return DOC.map(x => ({text: x.kind === 'cc' ? x.text : x.text || '', styleBuiltIn: x.kind === 'h' ? 'Heading' + x.lv : 'Normal',
      contentControls: {load() {}, items: x.kind === 'cc' ? [x] : []}})); }}; }}},
    sync: () => Promise.resolve()};
  window.Word = {run: fn => fn(ctx), InsertLocation: {end: 'End', replace: 'Replace'}};
  window.Office = {onReady: cb => setTimeout(() => cb({host: 'Word', platform: 'PC'})), AsyncResultStatus: {Succeeded: 'succeeded'}, EventType: {},
    context: {document: {settings: {get: k => SET[k] === undefined ? null : JSON.parse(JSON.stringify(SET[k])), set: (k, v) => { SET[k] = JSON.parse(JSON.stringify(v)); }, saveAsync: cb => cb && cb({status: 'succeeded'})}}, ui: {}}};
})();

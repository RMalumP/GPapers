/* GPapers para el navegador: Google Scholar. Busca y lee los resultados como la extensión de Google Scholar (la misma página de resultados,
   leída aquí), y saca las citas (APA, MLA…) y el BibTeX de cada resultado. Lo usan la ventana de la extensión (popup.js)
   y los botones «＋ GPapers» de la página de resultados de Scholar (scholar-pagina.js). Las descargas pasan por fondo.js. */
const GS = {
  base: 'https://scholar.google.com', hl: 'es', num: 10,   // idioma y resultados por página (Ajustes)
  pide: m => (globalThis.browser ?? globalThis.chrome).runtime.sendMessage(m).then(r => { if (!r?.ok) { const e = Error(r?.error || 'error'); e.estado = r?.estado; throw e; } return r.r; }),
  url(q, start = 0, extra = {}) { return GS.base + '/scholar?' + new URLSearchParams({hl: GS.hl, q, ...(GS.num !== 10 ? {num: String(GS.num)} : {}), ...(start ? {start: String(start)} : {}), ...extra}); },
  robot: (url, html) => /\/sorry\/|ipv4\.google\.com\/sorry/.test(url) || /id="gs_captcha|recaptcha|unusual traffic|tráfico inusual/i.test(html.slice(0, 60000)),
  txt: el => (el?.textContent || '').replace(/\s+/g, ' ').trim(),
  /* Un resultado de la página de Scholar → {cid, titulo, url, tipo, autores, fuente, anio, resumen, pdf, citadoPor, citadoUrl, relUrl, versiones, versionesUrl} */
  item(r, base) {
    const h = r.querySelector('.gs_rt'), a = h?.querySelector('a'), abs = u => { try { return u ? new URL(u, base).href : ''; } catch (e) { return ''; } };
    const tipo = GS.txt(h?.querySelector('.gs_ctc, .gs_ctu')).replace(/[[\]]/g, '');
    const titulo = GS.txt(a || h).replace(/^\[[^\]]+\]\s*/g, '').replace(/^(\[[^\]]+\]\s*)+/, '');
    const linea = GS.txt(r.querySelector('.gs_a')), [au = '', fu = '', fu2 = ''] = linea.split(/\s+-\s+/), anio = (fu.match(/\b(1[5-9]\d\d|20\d\d)\b/) || [''])[0];   // «Autores - Revista, año - web» o «Autores - año - Editorial»
    const pdfA = r.querySelector('.gs_or_ggsm a, .gs_ggs a'), pdfTxt = GS.txt(pdfA);
    const links = [...r.querySelectorAll('.gs_fl a, .gs_flb a')];
    const cit = links.find(x => /[?&]cites=/.test(x.getAttribute('href') || '')), rel = links.find(x => /q=related:/.test(x.getAttribute('href') || '')), ver = links.find(x => /[?&]cluster=/.test(x.getAttribute('href') || ''));
    const docs = [...r.querySelectorAll('.gs_ggs a, .gs_or_ggsm a')].map(x => ({txt: GS.txt(x), url: abs(x.getAttribute('href'))})).filter((x, i, L) => x.url && L.findIndex(y => y.url === x.url) === i);   // [PDF], [HTML] y los de tu biblioteca (Find it@…)
    const biblio = links.filter(x => { const h = abs(x.getAttribute('href')); return h && !/scholar\.google\.|javascript:/i.test(h) && !docs.some(d => d.url === h); }).map(x => ({txt: GS.txt(x), url: abs(x.getAttribute('href'))}));   // enlaces de bibliotecas en la fila de abajo
    return {docs: [...docs, ...biblio], cid: r.getAttribute('data-cid') || a?.id || '', titulo, url: abs(a?.getAttribute('href')), tipo, autores: au.replace(/…|\.\.\./g, '').replace(/,\s*$/, '').trim(), fuente: fu.replace(/,?\s*\b(1[5-9]\d\d|20\d\d)\b/, '').replace(/,\s*$/, '').trim() || (/\.[a-z]{2,4}$/i.test(fu2) ? '' : fu2), anio,
      resumen: GS.txt(r.querySelector('.gs_rs')), pdf: pdfA && /\[(PDF)\]/i.test(pdfTxt) ? abs(pdfA.getAttribute('href')) : '', otroDoc: pdfA && !/\[(PDF)\]/i.test(pdfTxt) ? {txt: pdfTxt, url: abs(pdfA.getAttribute('href'))} : null,
      citadoPor: +(GS.txt(cit).match(/\d+/) || [0])[0], citadoUrl: abs(cit?.getAttribute('href')), relUrl: abs(rel?.getAttribute('href')), versiones: +(GS.txt(ver).match(/\d+/) || [0])[0], versionesUrl: abs(ver?.getAttribute('href'))};
  },
  leer(html, url) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    const items = [...d.querySelectorAll('.gs_r.gs_or[data-cid], .gs_r[data-cid]')].map(r => GS.item(r, url)).filter(x => x.titulo);
    const total = GS.txt(d.querySelector('#gs_ab_md .gs_ab_mdw, #gs_ab_md')), sig = !!d.querySelector('#gs_n td:last-child a, .gs_btnPR:not([disabled])');
    const quiza = GS.txt(d.querySelector('.gs_qsuggest a, #gs_res_ccl_top .gs_qsuggest a'));
    return {items, total, hayMas: sig || items.length >= 10, quiza};
  },
  async buscar(q, start = 0, extra = {}) {
    const u = GS.url(q, start, extra), r = await GS.pide({tipo: 'texto', url: u});
    if (GS.robot(r.url, r.texto)) { const e = Error('robot'); e.robot = true; e.url = u; throw e; }
    return {...GS.leer(r.texto, r.url), url: u};
  },
  async abrir(u) {   // «Citado por», «Relacionados», «Versiones»: otra página de resultados
    const r = await GS.pide({tipo: 'texto', url: u}); if (GS.robot(r.url, r.texto)) { const e = Error('robot'); e.robot = true; e.url = u; throw e; }
    return {...GS.leer(r.texto, r.url), url: u};
  },
  /* La ventana «Citar» de Scholar: los estilos (MLA, APA, Chicago, Harvard, Vancouver) y los enlaces a BibTeX, EndNote, RefMan y RefWorks */
  async citar(cid) {
    const r = await GS.pide({tipo: 'texto', url: GS.base + `/scholar?q=info:${encodeURIComponent(cid)}:scholar.google.com/&output=cite&scirp=0&hl=${GS.hl}`});
    if (GS.robot(r.url, r.texto)) { const e = Error('robot'); e.robot = true; throw e; }
    const d = new DOMParser().parseFromString(r.texto, 'text/html');
    const estilos = [...d.querySelectorAll('tr')].map(tr => ({nombre: GS.txt(tr.querySelector('th')), texto: GS.txt(tr.querySelector('.gs_citr')), html: tr.querySelector('.gs_citr')?.innerHTML || ''})).filter(x => x.nombre && x.texto);
    const enlaces = [...d.querySelectorAll('#gs_citi a, a.gs_citi')].map(a => ({nombre: GS.txt(a), url: new URL(a.getAttribute('href'), GS.base).href}));
    return {estilos, enlaces};
  },
  async bibtex(cid) {
    const c = await GS.citar(cid), l = c.enlaces.find(x => /bibtex/i.test(x.nombre)); if (!l) throw Error('Scholar no dio el BibTeX de este resultado.');
    const r = await GS.pide({tipo: 'texto', url: l.url}); if (!/@\w+\s*\{/.test(r.texto)) { const e = Error('robot'); e.robot = true; throw e; }
    return r.texto.trim();
  },
  /* Lo que se guarda en GPapers de un resultado: si CrossRef encuentra su DOI, los datos del DOI; si no, el BibTeX de Scholar */
  async aGuardar(it, conPdf) {
    const ap = (it.autores.split(',')[0] || '').trim().split(/\s+/).pop() || '';
    let doi = ''; try { doi = await GS.pide({tipo: 'doiDeTitulo', titulo: it.titulo, autor: ap, anio: it.anio}); } catch (e) {}
    const base = {titulo: it.titulo, url: it.url, ...(conPdf && it.pdf ? {pdf: it.pdf} : {})};
    if (doi) return {...base, doi};
    return {...base, ref: {bib: await GS.bibtex(it.cid)}};
  },
};

/* GPaper para el navegador (v1.6): las listas de resultados de búsqueda. Se carga en la pestaña cuando se abre la ventana de la extensión.
   GPRes.leer() → {fuente, nombre, clave, items, hayMas, modo, aviso} de la página que se ve; GPRes.recoger(max) pasa por las páginas siguientes
   (bajándolas, en las webs de siempre, o pulsando «Siguiente», en las que cambian sin recargar) y manda lo que encuentra al proceso de fondo,
   que lo guarda en la cesta de esta pestaña. Lo hace la propia pestaña: sigue aunque se cierre la ventana de la extensión.
   Cada resultado: {k, t: título, au: [autores], y: año, v: revista o editorial, doi, pmid, url, pdf, tipo}. */
var GPRes = GPRes || (() => {
  const B = globalThis.browser ?? globalThis.chrome;
  const txt = el => (typeof el === 'string' ? el : el?.textContent || '').replace(/\s+/g, ' ').trim();
  const abs = (u, base) => { try { return u ? new URL(u, base || location.href).href : ''; } catch (e) { return ''; } };
  const DOI_RX = /\b10\.\d{4,9}\/[^\s"'<>]+/;
  const limpiaDoi = d => { d = String(d || ''); try { d = decodeURIComponent(d); } catch (e) {} d = d.trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').replace(/[.,;:\]>}'"]+$/, '');
    while (d.endsWith(')') && (d.match(/\(/g) || []).length < (d.match(/\)/g) || []).length) d = d.slice(0, -1);
    d = d.replace(/\/(full|abstract|pdf|epdf|html|meta|references)$/i, ''); return /^10\.\d{4,9}\/\S+$/.test(d) ? d.toLowerCase() : ''; };
  const doiDe = s => limpiaDoi((String(s || '').match(DOI_RX) || [])[0]);
  const anio = s => (String(s || '').match(/\b(1[5-9]\d\d|20\d\d)\b/) || [''])[0];
  const autores = s => { s = String(s || '').replace(/…|\.\.\.|\bet al\.?|\(.*?\)/gi, '').replace(/\.\s*$/, '');   // «A; B» (Web of Science: «Apellido, N; …») o «A, B and C»
    return s.split(s.includes(';') ? /\s*;\s*/ : /\s*,\s*|\s+and\s+|\s+y\s+|\s*&\s*/).map(x => x.replace(/^[,\s]+|[,\s]+$/g, '')).filter(x => x && x.length < 80 && /\p{L}/u.test(x)).slice(0, 30); };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const clave = it => it.doi ? 'doi:' + it.doi : it.pmid ? 'pmid:' + it.pmid : 't:' + norm(it.t).slice(0, 120) + (it.y ? '|' + it.y : '');
  const q1 = (el, ...S) => { for (const s of S) { const x = el.querySelector(s); if (x) return x; } return null; };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const azar = ([a, b]) => a + Math.random() * (b - a);
  /* «Siguiente»: rel=next, o un enlace o botón que lo diga */
  const SIG_RX = /^\s*(siguiente|next|suivant|weiter|próxima|successiva|›|»|>|→)\s*(page|página|›|»|>)?\s*$/i;
  const sigEnlace = (d, base) => { const r = d.querySelector('link[rel="next"][href], a[rel~="next"][href]'); if (r) return abs(r.getAttribute('href'), base);
    const a = [...d.querySelectorAll('a[href]')].find(a => SIG_RX.test(txt(a)) || /^(next|siguiente|next page|página siguiente)$/i.test(a.getAttribute('aria-label') || a.getAttribute('title') || ''));
    return a && !/^javascript:/i.test(a.getAttribute('href')) ? abs(a.getAttribute('href'), base) : ''; };
  const sigBoton = (...S) => d => { for (const s of S) { const b = d.querySelector(s); if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.classList.contains('disabled')) return b; } return null; };

  /* ---- Los lectores de cada web (el primero que reconoce la página). modo: 'fetch' (bajar la siguiente) o 'click' (pulsar «Siguiente» en la propia página) ---- */
  const L = [
    {id: 'scholar', nombre: 'Google Scholar', es: l => /(^|\.)scholar\.google\./.test(l.hostname) && /^\/scholar/.test(l.pathname), modo: 'fetch', pausa: [3500, 7000],
      filas: d => d.querySelectorAll('.gs_r.gs_or[data-cid], .gs_r[data-cid]'),
      item: (r, base) => { const h = r.querySelector('.gs_rt'), a = h?.querySelector('a'), linea = txt(r.querySelector('.gs_a')), [au = '', fu = ''] = linea.split(/\s+-\s+/), pa = r.querySelector('.gs_or_ggsm a, .gs_ggs a');
        return {t: txt(a || h).replace(/^(\[[^\]]+\]\s*)+/, ''), au: autores(au), y: anio(fu), v: fu.replace(/,?\s*\b(1[5-9]\d\d|20\d\d)\b/, '').replace(/,\s*$/, '').trim(), url: abs(a?.getAttribute('href'), base),
          pdf: pa && /\[PDF\]/i.test(txt(pa)) ? abs(pa.getAttribute('href'), base) : '', doi: doiDe(a?.getAttribute('href')), tipo: /\[(LIBRO|BOOK)\]/i.test(txt(h)) ? 'book' : ''}; },
      siguiente: (d, base) => { const a = d.querySelector('#gs_n td:last-child a[href], .gs_ico_nav_next')?.closest('a'); return a ? abs(a.getAttribute('href'), base) : ''; },
      robot: (url, html) => /\/sorry\/|ipv4\.google\.com\/sorry/.test(url) || /id="gs_captcha|recaptcha|unusual traffic|tráfico inusual/i.test(html.slice(0, 80000)),
      total: d => txt(d.querySelector('#gs_ab_md'))},
    {id: 'pubmed', nombre: 'PubMed', es: l => l.hostname === 'pubmed.ncbi.nlm.nih.gov' && /[?&](term|filter|linkname)=/.test(l.search), modo: 'fetch', pausa: [700, 1400],
      filas: d => d.querySelectorAll('article.full-docsum'),
      item: (r, base) => { const a = r.querySelector('a.docsum-title'), c = txt(r.querySelector('.full-journal-citation, .short-journal-citation'));
        return {t: txt(a), au: autores(txt(r.querySelector('.full-authors, .short-authors'))), y: anio(c), v: c.split('.')[0], pmid: txt(r.querySelector('.docsum-pmid')) || (a?.getAttribute('href') || '').replace(/\D/g, ''), doi: doiDe(c), url: abs(a?.getAttribute('href'), base)}; },
      siguiente: (d, base) => { const b = d.querySelector('.next-page-btn[data-next-page-url], button[data-next-page-url]'); return b && !b.disabled ? abs(b.getAttribute('data-next-page-url'), base) : sigEnlace(d, base); },
      total: d => txt(d.querySelector('.results-amount'))},
    {id: 'dialnet', nombre: 'Dialnet', es: l => /(^|\.)dialnet\.unirioja\.es$/.test(l.hostname) && /buscar|documentos|metabuscador/i.test(l.pathname + l.search), modo: 'fetch', pausa: [800, 1500],
      filas: d => d.querySelectorAll('ul.listadoDeArticulos > li, li.registro, div.registro'),
      item: (r, base) => { const a = q1(r, '.titulo a', 'span.titulo a', 'a[href*="articulo?codigo"], a[href*="libro?codigo"], a[href*="tesis?codigo"]'), rv = txt(r.querySelector('.revista, .libro, .tesis'));
        return {t: txt(a), au: [...r.querySelectorAll('.autores a, .autor a, .autores span')].map(txt).filter(Boolean).slice(0, 30), y: anio(rv), v: rv.split(/,|\s+nº|\s+n\.º|\s+vol\./i)[0], url: abs(a?.getAttribute('href'), base), doi: doiDe(r.innerHTML),
          tipo: /libro\?codigo/.test(a?.getAttribute('href') || '') ? 'book' : /tesis\?codigo/.test(a?.getAttribute('href') || '') ? 'thesis' : ''}; },
      siguiente: sigEnlace},
    {id: 'wos', nombre: 'Web of Science', es: l => /(^|\.)webofscience\.com$/.test(l.hostname) && /\/summary\//.test(l.pathname), modo: 'click', pausa: [900, 1600], scroll: true,
      aviso: 'Web of Science enseña 50 por página. Para muchos más, mejor su exportación: Export → BibTeX o RIS (con «Full Record», trae el resumen y las palabras clave) y, abajo, «Importar un archivo».',
      filas: d => d.querySelectorAll('app-record, app-summary-record'),
      item: (r, base) => { const a = q1(r, 'a[data-ta="summary-record-title-link"]', 'a.title', 'h3 a', 'a[href*="full-record"]');
        return {t: txt(a), au: autores(txt(q1(r, 'app-summary-authors', '[data-ta="summary-authors"]', '.authors'))), y: anio(txt(q1(r, '[name="pubdate"]', '[data-ta*="pubdate"]', '.summary-source-info, app-summary-source-info'))),
          v: txt(q1(r, '[data-ta="jcr-link"]', 'app-jcr-overlay', '.summary-source-title, app-summary-source-info a')), doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base)}; },
      boton: sigBoton('button[data-ta="next-page-button"]', 'button[aria-label="Bottom Next Page"]', 'button[aria-label*="Next Page" i]')},
    {id: 'scopus', nombre: 'Scopus', es: l => /(^|\.)scopus\.com$/.test(l.hostname) && /results|search\/|\/sources?\//i.test(l.pathname), modo: 'click', pausa: [900, 1600], scroll: true,
      aviso: 'Scopus enseña 10 a 200 por página (cámbialo abajo, «Display»). Para muchos más, mejor su exportación: Export → BibTeX o RIS (marcando «Abstract & keywords») y, abajo, «Importar un archivo».',
      filas: d => { const A = [...d.querySelectorAll('a[href*="/record/display.uri"], a[href*="/pages/publications/"]')].filter(a => txt(a).length > 15); return [...new Set(A.map(a => a.closest('tr, li, [data-testid*="result"], [class*="result-item"], [class*="ResultItem"], [class*="TableItems"]') || a.parentElement))]; },
      item: (r, base) => { const a = [...r.querySelectorAll('a[href*="/record/display.uri"], a[href*="/pages/publications/"]')].find(a => txt(a).length > 15);
        const t = txt(r); return {t: txt(a), au: [...r.querySelectorAll('a[href*="authid"], a[href*="/authors/"], [class*="author" i] a, [class*="Author"] span')].map(txt).filter(x => x && x.length < 60).slice(0, 30),
          y: anio(txt(q1(r, '[class*="year" i]', 'td:nth-of-type(4)')) || t), v: txt(q1(r, 'a[href*="/sourceid/"], a[href*="/sources/"], [class*="source" i] a')), doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base)}; },
      boton: sigBoton('button[aria-label="Next page"]', 'a[aria-label="Next page"]', 'button[data-testid="next-page"]', 'li.next a', '#resultsFooter a.nextLink')},
    {id: 'primo', nombre: 'Primo (catálogo de la biblioteca)', es: (l, d) => !!d.querySelector('prm-brief-result-container, prm-search-result-list'), modo: 'click', pausa: [1000, 1800], scroll: true,
      filas: d => d.querySelectorAll('prm-brief-result-container'),
      item: (r, base) => { const a = q1(r, 'h3.item-title a', '.item-title a', 'h3 a'), d2 = txt(q1(r, '[data-field-selector="::ispartof"]', '.item-detail'));
        return {t: txt(q1(r, 'h3.item-title', '.item-title') || a), au: autores(txt(q1(r, '[data-field-selector="creator"]', '[data-field-selector="contributor"]'))), y: anio(txt(q1(r, '[data-field-selector="creationdate"]')) || d2),
          v: d2.split(/[,;]/)[0], doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base), tipo: /libro|book/i.test(txt(q1(r, '.media-content-type'))) ? 'book' : ''}; },
      boton: sigBoton('prm-page-nav-menu a[aria-label*="next" i]', 'prm-page-nav-menu button[aria-label*="next" i]', 'a[aria-label*="Next page" i]', 'button.button-with-icon[aria-label*="more" i]')},
    {id: 'ebsco', nombre: 'EBSCO', es: l => /(^|\.)ebsco(host)?\.com$|search\.ebscohost\.com/.test(l.hostname), modo: 'click', pausa: [1000, 1800], scroll: true,
      filas: d => d.querySelectorAll('article[data-auto="search-result-item"], li.result-list-li, .result-list-record'),
      item: (r, base) => { const a = q1(r, 'h2 a', 'a.title-link', '.title-link', 'h3 a'), dl = txt(q1(r, '.display-info', '[data-auto="result-item-metadata-content"]', '.record-formats-wrapper'));
        return {t: txt(a), au: autores(txt(q1(r, '[data-auto="result-item-metadata-content--contributors"]', '.authors', 'span.author'))), y: anio(dl || txt(r)), v: txt(q1(r, '.source-title', '[data-auto="result-item-metadata-content--source"]')), doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base)}; },
      boton: sigBoton('button[data-auto="pagination-next"]', 'a[title="Next"]', 'a.next', 'a[id$="lnkNext"]', 'button[aria-label*="next" i]')},
    {id: 'summon', nombre: 'Summon', es: l => /summon\.serialssolutions\.com|\.summon\./.test(l.hostname), modo: 'click', pausa: [1000, 1800], scroll: true,
      filas: d => d.querySelectorAll('.documentSummary, div.summary, [ng-repeat*="document"]'),
      item: (r, base) => { const a = q1(r, '.title a', 'a.documentSummaryTitle', 'h3 a'); return {t: txt(a), au: autores(txt(q1(r, '.authors', '.author'))), y: anio(txt(q1(r, '.publicationDate', '.date')) || txt(r)), v: txt(q1(r, '.publicationTitle', '.source')), doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base)}; },
      boton: sigBoton('a[aria-label*="next" i]', 'button[aria-label*="next" i]', '.pagination .next a')},
    {id: 'worldcat', nombre: 'WorldCat', es: l => /(^|\.)worldcat\.org$/.test(l.hostname) && /search/.test(l.pathname), modo: 'click', pausa: [1000, 1800], scroll: true,
      filas: d => d.querySelectorAll('li[data-testid^="search-result"], [data-testid="result-item"], ol li article'),
      item: (r, base) => { const a = q1(r, 'h2 a', 'a[data-testid*="title"]', 'a[href*="/title/"]'); return {t: txt(a), au: autores(txt(q1(r, '[data-testid*="author"]', '.author'))), y: anio(txt(q1(r, '[data-testid*="publication-date"]', '[data-testid*="date"]')) || txt(r)), v: txt(q1(r, '[data-testid*="publisher"]')), doi: doiDe(r.innerHTML), url: abs(a?.getAttribute('href'), base), tipo: /libro|book/i.test(txt(q1(r, '[data-testid*="format"]'))) ? 'book' : ''}; },
      boton: sigBoton('button[aria-label="Next page"]', 'a[aria-label="Next page"]', 'button[data-testid*="next"]')},
    /* Cualquier otra web: los COinS (span.Z3988, que ponen muchos catálogos), y si no, los DOI enlazados */
    {id: 'coins', nombre: 'esta lista', es: (l, d) => d.querySelectorAll('span.Z3988[title]').length >= 2, modo: 'fetch', pausa: [800, 1500],
      filas: d => d.querySelectorAll('span.Z3988[title]'),
      item: (z, base) => { const c = {}; for (const p of z.getAttribute('title').split('&')) { const [k, v] = p.split('='); if (k && v != null) try { (c[decodeURIComponent(k)] ||= []).push(decodeURIComponent(v.replace(/\+/g, ' '))); } catch (e) {} }
        const g = k => (c[k] || [])[0] || '', id = (c.rft_id || []).join(' '), box = z.closest('li, tr, article, .result, .record, div') || z.parentElement, a = box?.querySelector('a[href]');
        return {t: g('rft.atitle') || g('rft.btitle') || g('rft.title'), au: c['rft.au'] ? c['rft.au'].slice(0, 30) : g('rft.aulast') ? [g('rft.aulast') + (g('rft.aufirst') ? ', ' + g('rft.aufirst') : '')] : [], y: anio(g('rft.date')), v: g('rft.jtitle') || g('rft.pub'),
          doi: doiDe(id), pmid: (id.match(/pmid[:/](\d+)/i) || [])[1] || '', url: abs(a?.getAttribute('href'), base), tipo: /book/.test(g('rft.genre') || g('rft_val_fmt')) ? 'book' : ''}; },
      siguiente: sigEnlace},
    {id: 'dois', nombre: 'esta lista', es: (l, d) => new Set([...d.querySelectorAll('a[href*="doi.org/10."]')].map(a => doiDe(a.href))).size >= 2, modo: 'fetch', pausa: [800, 1500],
      filas: d => { const vistos = new Set(); return [...d.querySelectorAll('a[href*="doi.org/10."]')].filter(a => { const x = doiDe(a.href); return x && !vistos.has(x) && vistos.add(x); }); },
      item: (a, base) => { const box = a.closest('li, tr, article, .result, .record, p, div') || a.parentElement, h = q1(box, 'h2 a, h3 a, h4 a, .title a, a.title, strong, b');
        return {t: txt(h && h !== a ? h : box).replace(/https?:\/\/\S+/g, '').slice(0, 300), au: [], y: anio(txt(box)), doi: doiDe(a.href), url: abs(a.getAttribute('href'), base)}; },
      siguiente: sigEnlace},
  ];
  const lector = (d = document, l = location) => L.find(x => { try { return x.es(l, d); } catch (e) { return false; } });
  const deDoc = (x, d, base) => [...x.filas(d)].map(r => { try { const it = x.item(r, base); it.t = txt(it.t); if (!it.t || it.t.length < 4) return null; it.k = clave(it); return it; } catch (e) { return null; } }).filter(Boolean)
    .filter((it, i, A) => A.findIndex(o => o.k === it.k) === i);
  const claveBusqueda = (x, l = location) => { const u = new URL(l.href); for (const k of ['start', 'page', 'p', 'offset', 'pag', 'pagina', 'first', 'pageNumber', 'from']) u.searchParams.delete(k); u.hash = '';
    return x.id + '|' + (x.modo === 'click' ? u.origin + u.pathname.replace(/\/\d+$/, '') : u.href); };
  let parar = false, va = false, est = null, rapido = false;   // est: dónde se quedó la última vez (para seguir con «Recoger» otra vez)
  async function cargaTodo() {   // las webs que pintan los resultados al bajar: se baja poco a poco hasta el final y se vuelve arriba
    const h0 = scrollY; for (let i = 0, y = 0; i < 40 && y < document.body.scrollHeight; i++) { y += innerHeight * .9; scrollTo(0, y); await espera(120); } scrollTo(0, h0); await espera(150);
  }
  return {
    leer() {
      const x = lector(); if (!x) return null;
      const items = deDoc(x, document, location.href);
      if (!items.length || (x.id === 'dois' || x.id === 'coins') && items.length < 2) return null;
      const cl = claveBusqueda(x), sig = est && est.clave === cl && x.modo === 'fetch' ? !!x.siguiente?.(est.d, est.base) : !!(x.modo === 'click' ? x.boton?.(document) : x.siguiente?.(document, location.href));
      return {fuente: x.id, nombre: x.nombre, clave: cl, items, modo: x.modo, aviso: x.aviso || '', hayMas: sig, total: x.total?.(document) || '', va};
    },
    parar() { parar = true; },
    olvidar() { parar = true; est = null; },   // «Vaciar»: la próxima vez, desde la página que se ve
    async recoger(max, tabId) {   // hasta max páginas más (desde donde se quedó); manda cada una al fondo (resAnade) y al final resFin
      const x = lector(); if (!x || va) return {ok: false, va}; va = true; parar = false;
      const cl = claveBusqueda(x), manda = m => B.runtime.sendMessage({tipo: m.fin ? 'resFin' : 'resAnade', tabId, clave: cl, ...m}).catch(() => {});
      if (!est || est.clave !== cl) est = {clave: cl, d: document, base: location.href, pag: 1};
      let hechas = 0, motivo = 'max';
      try {
        if (x.scroll) await cargaTodo();
        if (est.pag === 1 || x.modo === 'click') await manda({items: deDoc(x, document, location.href), pag: est.pag});
        while (hechas < max && !parar) {
          await espera(rapido ? 30 : azar(x.pausa || [800, 1500])); if (parar) break;
          if (x.modo === 'click') {
            const b = x.boton?.(document); if (!b) { motivo = 'fin'; break; }
            const antes = deDoc(x, document, location.href).map(i => i.k).join('|'); b.click();
            let nuevos = null; for (let i = 0; i < 60 && !parar; i++) { await espera(400); const L2 = deDoc(x, document, location.href); if (L2.length && L2.map(i => i.k).join('|') !== antes) { nuevos = L2; break; } }
            if (!nuevos) { motivo = parar ? 'parado' : 'fin'; break; } if (x.scroll) { await cargaTodo(); nuevos = deDoc(x, document, location.href); }
            est.pag++; hechas++; await manda({items: nuevos, pag: est.pag});
          } else {
            const u = x.siguiente?.(est.d, est.base); if (!u || u === est.base) { motivo = 'fin'; break; }
            const r = await fetch(u, {credentials: 'include'}), html = await r.text();
            if (x.robot?.(r.url, html)) { motivo = 'robot'; break; }
            if (!r.ok) { motivo = 'error'; break; }
            const d = new DOMParser().parseFromString(html, 'text/html'), base = r.url || u, nuevos = deDoc(x, d, base); if (!nuevos.length) { motivo = 'fin'; break; }
            Object.assign(est, {d, base}); est.pag++; hechas++; await manda({items: nuevos, pag: est.pag});
          }
        }
        if (parar) motivo = 'parado';
        else if (motivo === 'max' && !(x.modo === 'click' ? x.boton?.(document) : x.siguiente?.(est.d, est.base))) motivo = 'fin';
      } catch (e) { motivo = 'error'; }
      va = false; await manda({fin: true, pag: est.pag, motivo}); return {ok: true};
    },
    _L: L, _clave: clave, _rapido(v) { rapido = !!v; },   // pruebas: sin las pausas entre páginas
  };
})();

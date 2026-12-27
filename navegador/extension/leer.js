/* GPaper para el navegador: lee los datos del paper de la página abierta.
   Se carga en cada página (para encender el icono cuando hay un paper) y la ventana de la extensión llama a GPLeer() al abrirse.
   Devuelve una referencia en CSL-JSON (el formato que GPaper ya sabe importar), el DOI, el PDF si lo hay y los demás DOI de la página. */
var GPLeer = GPLeer || function () {
  const DOI_RX = /\b10\.\d{4,9}\/[^\s"'<>]+/g;
  const limpiaDoi = d => {
    d = String(d || ''); try { d = decodeURIComponent(d); } catch (e) {}   // un «%» suelto: se queda como está
    d = d.trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '');
    d = d.replace(/[.,;:\]>}'"]+$/, '');
    while (d.endsWith(')') && (d.match(/\(/g) || []).length < (d.match(/\)/g) || []).length) d = d.slice(0, -1);
    d = d.replace(/\/(full|abstract|pdf|epdf|html|meta|references|figures|suppl\w*)$/i, '').replace(/[.,;]+$/, '');   // /doi/10.x/abc/full
    return /^10\.\d{4,9}\/\S+$/.test(d) ? d.toLowerCase() : '';
  };
  const txt = s => String(s || '').replace(/\s+/g, ' ').trim();
  const M = {};   // nombre de la etiqueta meta (en minúsculas) → valores
  for (const m of document.querySelectorAll('meta[name], meta[property]')) {
    const k = (m.getAttribute('name') || m.getAttribute('property') || '').toLowerCase().trim(), v = txt(m.getAttribute('content'));
    if (k && v) (M[k] ||= []).push(v);
  }
  const one = (...ks) => { for (const k of ks) if (M[k]?.[0]) return M[k][0]; return ''; };
  const all = (...ks) => { for (const k of ks) if (M[k]?.length) return M[k]; return []; };

  /* Autores: «Apellido, Nombre», «Nombre Apellido» o varios en una línea («A; B» o «A and B») */
  const persona = s => {
    s = txt(s).replace(/\s*\d+$/, ''); if (!s) return null;
    if (s.includes(',')) { const [f, ...g] = s.split(','); return {family: txt(f), given: txt(g.join(' '))}; }
    const w = s.split(' '); return w.length > 1 ? {family: w.at(-1), given: w.slice(0, -1).join(' ')} : {literal: s};
  };
  const personas = L => { const out = [];
    for (const v of L) for (const s of (L.length === 1 && /;| and /.test(v) ? v.split(/\s*;\s*|\s+and\s+/) : [v])) { const p = persona(s); if (p) out.push(p); }
    return out; };
  const fecha = s => { const m = String(s || '').match(/(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?/); if (!m) return null;
    return {'date-parts': [[+m[1], ...(m[2] ? [+m[2]] : []), ...(m[2] && m[3] ? [+m[3]] : [])]]}; };
  const hoy = () => { const d = new Date(); return {'date-parts': [[d.getFullYear(), d.getMonth() + 1, d.getDate()]]}; };

  /* JSON-LD (schema.org): ScholarlyArticle, Article, Book, Chapter, Thesis, Dataset… */
  const LD = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { const j = JSON.parse(s.textContent); const visita = o => { if (Array.isArray(o)) return o.forEach(visita); if (!o || typeof o !== 'object') return;
      if (o['@graph']) visita(o['@graph']); if (o['@type']) LD.push(o); }; visita(j); } catch (e) {}
  }
  const ldTipo = o => [].concat(o['@type']).join(' ');
  const ld = LD.find(o => /ScholarlyArticle|MedicalScholarlyArticle|Chapter|Thesis|Book\b|Dataset|Report/.test(ldTipo(o))) || LD.find(o => /Article|BlogPosting|NewsArticle/.test(ldTipo(o)));
  const ldNom = v => typeof v === 'string' ? v : v && (v.name || (v.givenName || v.familyName ? [v.familyName, v.givenName].filter(Boolean).join(', ') : '')) || '';

  /* COinS (span.Z3988) */
  const coins = {}; const z = document.querySelector('span.Z3988[title]');
  if (z) for (const par of z.getAttribute('title').split('&')) { const [k, v] = par.split('='); if (k && v) { try { (coins[decodeURIComponent(k)] ||= []).push(decodeURIComponent(v.replace(/\+/g, ' '))); } catch (e) {} } }

  /* DOI: etiquetas meta, dirección, JSON-LD, COinS y, por último, el texto de la página */
  const url = location.href;
  let doi = limpiaDoi(one('citation_doi', 'dc.identifier.doi', 'prism.doi', 'bepress_citation_doi', 'eprints.doi', 'dc.relation.doi'))
    || limpiaDoi(all('dc.identifier', 'dcterms.identifier', 'citation_identifier').find(v => /10\.\d{4,9}\//.test(v))?.match(DOI_RX)?.[0])
    || limpiaDoi((url.match(/(?:\/doi\/(?:abs\/|full\/|pdf\/|epdf\/|book\/)?|doi\.org\/|[?&]doi=)(10\.\d{4,9}\/[^?#&]+)/i) || [])[1])
    || limpiaDoi(ld && [].concat(ld.identifier || [], ld.sameAs || [], ld.doi || []).map(v => typeof v === 'string' ? v : v?.value || v?.['@id'] || '').find(v => /10\.\d{4,9}\//.test(v))?.match(DOI_RX)?.[0])
    || limpiaDoi((coins['rft_id'] || []).find(v => /10\.\d{4,9}\//.test(v))?.match(DOI_RX)?.[0]);
  const arxiv = (url.match(/arxiv\.org\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(v\d+)?/i) || [])[1] || one('citation_arxiv_id');
  if (!doi && arxiv) doi = '10.48550/arxiv.' + arxiv.toLowerCase();
  const pmid = (url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{1,9})/) || [])[1] || one('citation_pmid');

  /* Los demás DOI de la página (listas de resultados, referencias…): enlaces a doi.org y el texto */
  const otros = new Map();
  for (const a of document.querySelectorAll('a[href*="10."]')) {
    const h = a.getAttribute('href') || ''; if (!/doi\.org\/|\/doi\//i.test(h)) continue;
    const d = limpiaDoi((h.match(/10\.\d{4,9}\/[^?#&\s]+/) || [])[0]); if (d && !otros.has(d)) otros.set(d, txt(a.closest('li, tr, article, .result, .item, p, div')?.innerText || a.innerText).slice(0, 220));
  }
  const cuerpo = (document.body?.innerText || '').slice(0, 300000);
  for (const m of cuerpo.matchAll(DOI_RX)) { const d = limpiaDoi(m[0]); if (d && !otros.has(d)) otros.set(d, txt(cuerpo.slice(Math.max(0, m.index - 160), m.index)).slice(-160)); if (otros.size > 200) break; }

  /* Título y tipo */
  const titulo = one('citation_title', 'dc.title', 'dcterms.title', 'bepress_citation_title', 'eprints.title', 'prism.title') || txt(ld && (ld.headline || ld.name)) || (coins['rft.atitle'] || coins['rft.btitle'] || coins['rft.title'] || [])[0] || '';
  const revista = one('citation_journal_title', 'prism.publicationname', 'bepress_citation_journal_title', 'eprints.publication', 'dc.source', 'citation_publication_title') || (coins['rft.jtitle'] || [])[0] || '';
  const congreso = one('citation_conference_title', 'citation_conference', 'bepress_citation_conference');
  const libro = one('citation_book_title', 'citation_inbook_title', 'bepress_citation_book_title');
  const tesis = one('citation_dissertation_institution', 'citation_dissertation_name', 'eprints.institution', 'bepress_citation_dissertation_institution');
  const informe = one('citation_technical_report_institution', 'citation_technical_report_number', 'bepress_citation_technical_report_institution');
  const isbn = one('citation_isbn', 'prism.isbn', 'book:isbn'), issn = one('citation_issn', 'prism.issn', 'citation_eissn', 'prism.eissn');
  const academico = !!(one('citation_title', 'dc.title', 'bepress_citation_title', 'eprints.title') || (ld && /Scholarly|Chapter|Thesis|Book\b|Dataset|Report/.test(ldTipo(ld))) || z);
  let type = congreso ? 'paper-conference' : libro ? 'chapter' : tesis ? 'thesis' : informe ? 'report' : revista ? 'article-journal'
    : isbn && academico ? 'book' : arxiv ? 'article' : ld && /Chapter/.test(ldTipo(ld)) ? 'chapter' : ld && /Thesis/.test(ldTipo(ld)) ? 'thesis' : ld && /Book\b/.test(ldTipo(ld)) ? 'book'
    : ld && /Dataset/.test(ldTipo(ld)) ? 'dataset' : ld && /Report/.test(ldTipo(ld)) ? 'report' : academico ? 'article-journal'
    : ld && /BlogPosting/.test(ldTipo(ld)) ? 'post-weblog' : ld && /NewsArticle/.test(ldTipo(ld)) ? 'article-newspaper' : 'webpage';

  let autores = personas(all('citation_author', 'dc.creator', 'dcterms.creator', 'bepress_citation_author', 'eprints.creators_name', 'citation_authors'));
  if (!autores.length && ld && ld.author) autores = [].concat(ld.author).map(a => persona(ldNom(a))).filter(Boolean);
  if (!autores.length && coins['rft.au']) autores = personas(coins['rft.au']);
  if (!autores.length && coins['rft.aulast']) autores = [{family: coins['rft.aulast'][0], given: (coins['rft.aufirst'] || [''])[0]}];
  if (!autores.length && !academico) autores = personas(all('author', 'article:author', 'parsely-author', 'sailthru.author').filter(v => !/^https?:/.test(v)).slice(0, 1));
  const editores = personas(all('citation_editor', 'citation_editors'));

  const csl = {type, title: titulo || txt(one('og:title', 'twitter:title') || document.title)};
  if (autores.length) csl.author = autores;
  if (editores.length) csl.editor = editores;
  const issued = fecha(one('citation_publication_date', 'citation_date', 'dc.date', 'dcterms.issued', 'dc.date.issued', 'prism.publicationdate', 'citation_online_date', 'bepress_citation_date', 'eprints.date', 'citation_year')
    || (ld && (ld.datePublished || ld.dateCreated)) || (coins['rft.date'] || [])[0] || (!academico && one('article:published_time', 'date', 'pubdate', 'og:article:published_time', 'parsely-pub-date')));
  if (issued) csl.issued = issued;
  const cont = revista || congreso || libro || (ld && ldNom(ld.isPartOf?.isPartOf || ld.isPartOf)) || (!academico ? one('og:site_name', 'application-name') : '');
  if (cont) csl['container-title'] = txt(cont);
  const vol = one('citation_volume', 'prism.volume', 'bepress_citation_volume', 'eprints.volume') || (coins['rft.volume'] || [])[0], num = one('citation_issue', 'prism.number', 'prism.issueidentifier', 'bepress_citation_issue', 'eprints.number') || (coins['rft.issue'] || [])[0];
  if (vol) csl.volume = vol; if (num) csl.issue = num;
  const p1 = one('citation_firstpage', 'prism.startingpage', 'bepress_citation_firstpage') || (coins['rft.spage'] || [])[0], p2 = one('citation_lastpage', 'prism.endingpage', 'bepress_citation_lastpage') || (coins['rft.epage'] || [])[0];
  const pp = one('eprints.pagerange', 'citation_pages') || (p1 ? p1 + (p2 && p2 !== p1 ? '-' + p2 : '') : '');
  if (pp) csl.page = pp;
  const pub = one('citation_publisher', 'dc.publisher', 'dcterms.publisher', 'prism.publisher', 'bepress_citation_publisher', 'eprints.publisher') || tesis || informe || (ld && ldNom(ld.publisher)) || '';
  if (pub) csl.publisher = txt(pub);
  if (isbn) csl.ISBN = isbn; if (issn) csl.ISSN = issn;
  if (doi) csl.DOI = doi;
  const abs = one('citation_abstract', 'dcterms.abstract', 'eprints.abstract', 'dc.description', 'dcterms.description') || txt(ld && typeof ld.abstract === 'string' ? ld.abstract : '') || one('og:description', 'description') || txt(ld && typeof ld.description === 'string' ? ld.description : '');
  if (abs && (academico || doi)) csl.abstract = abs.slice(0, 6000);
  /* v1.6: las palabras clave (citation_keywords puede venir repetida o en una línea con «;»), de Dublin Core, PRISM o JSON-LD; GPaper las pone con el resumen en una nota */
  const kws = [...all('citation_keywords', 'citation_keyword'), ...all('dc.subject', 'dcterms.subject'), ...all('prism.keyword', 'bepress_citation_keywords', 'eprints.keywords'),
    ...(ld ? [].concat(ld.keywords || []).flatMap(k => typeof k === 'string' ? [k] : k?.name ? [k.name] : []) : []), ...((academico || doi) && !all('citation_keywords').length ? all('keywords') : [])];
  const kwM = new Map(); for (const k of kws.flatMap(k => String(k).split(k.includes(';') || !k.includes(',') ? /\s*;\s*/ : /\s*,\s*/)).map(k => txt(k).replace(/[.;,]+$/, '')).filter(k => k && k.length < 120)) if (!kwM.has(k.toLowerCase())) kwM.set(k.toLowerCase(), k);
  const kw = [...kwM.values()];   // sin repetidas (da igual mayúsculas); se queda la primera
  if (kw.length && (academico || doi)) csl.keyword = kw.slice(0, 60).join('; ');
  const idioma = one('citation_language', 'dc.language', 'og:locale') || document.documentElement.lang;
  if (idioma) csl.language = idioma.slice(0, 10);
  if (type === 'thesis' && tesis) csl.publisher = tesis;
  csl.URL = doi && !arxiv ? 'https://doi.org/' + doi : (one('citation_abstract_html_url', 'citation_public_url', 'og:url') || url);
  if (type === 'webpage' || type === 'post-weblog' || type === 'article-newspaper') csl.accessed = hoy();

  /* PDF: la página es un PDF, o la página dice dónde está (citation_pdf_url) o lo enlaza claramente */
  const esPdf = document.contentType === 'application/pdf' || /\.pdf(?:$|[?#])/i.test(location.pathname);
  let pdf = esPdf ? url : one('citation_pdf_url', 'bepress_citation_pdf_url', 'eprints.document_url', 'prism.url-pdf');
  if (!pdf && arxiv) pdf = `https://arxiv.org/pdf/${arxiv}`;
  if (!pdf && academico) { const a = [...document.querySelectorAll('a[href]')].find(a => /\.pdf(?:$|[?#])/i.test(a.getAttribute('href')) || a.type === 'application/pdf' || /^\s*(download )?pdf\s*$|descargar pdf|full text pdf|view pdf/i.test(a.innerText || a.title || ''));
    if (a) pdf = a.href; }
  /* v1.10.2: una página que solo enseña un PDF en un visor (las revistas en OJS, pdf.js, el de Google) es ese PDF, no una página web */
  let visor = false;
  if (!esPdf && !academico) {
    const deVisor = u => { const f = u.searchParams.get('file') || u.searchParams.get('url'); return f && /viewer|pdf/i.test(u.pathname) ? new URL(f, u).href : ''; };
    const dePdf = e => { try { const u = new URL(e.getAttribute('src') || e.getAttribute('data') || '', url); if (!/^https?:$/.test(u.protocol)) return '';
      return deVisor(u) || (/\.pdf$/i.test(u.pathname) || e.type === 'application/pdf' ? u.href : ''); } catch (x) { return ''; } };
    const grande = e => { const r = e.getBoundingClientRect(); return r.width * r.height > innerWidth * innerHeight * .35; };   // no un PDF pequeño dentro de un artículo de blog
    let v = ''; try { v = /\/viewer(\.html?)?$/i.test(location.pathname) ? deVisor(new URL(url)) : ''; } catch (e) {}
    for (const e of v ? [] : document.querySelectorAll('iframe[src], embed[src], object[data]')) if ((v = dePdf(e)) && grande(e)) break; else v = '';
    if (v) { visor = true; pdf = v; }
  }
  if ((esPdf || visor) && csl.type === 'webpage') { csl.type = 'article-journal'; delete csl.accessed; }   // con DOI en la dirección, aunque doi.org no responda
  if (pdf) try { pdf = new URL(pdf, url).href; } catch (e) { pdf = ''; }

  if (doi) otros.delete(doi);
  const hay = !!(academico || doi || pmid);
  const sel = String(getSelection?.() || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
  const crudo = /^text\/(plain|x-bibtex|x-research-info-systems)|application\/(x-bibtex|x-research-info-systems)/.test(document.contentType) ? (document.body?.innerText || '') : '';
  const fichero = /^\s*@\w+\s*\{/.test(crudo) ? 'bib' : /^\s*TY  - /m.test(crudo) ? 'ris' : '';   // un .bib o un .ris abierto en la pestaña
  return {url, titulo: document.title, csl, doi, pmid, arxiv, pdf, esPdf: esPdf || visor, academico: hay && !fichero, otros: fichero ? [] : [...otros].slice(0, 100).map(([d, t]) => ({doi: d, t})), sel, fichero, texto: fichero ? crudo.slice(0, 2000000) : ''};
};
if (typeof chrome !== 'undefined' && chrome.runtime?.id && !globalThis.__gpAviso) {   // al cargar la página: enciende el icono si hay un paper
  globalThis.__gpAviso = true;   // solo si en ⚙ activas «leer la página sin pulsar el botón»
  chrome.storage?.local.get('autoLeer').then(o => { if (!o?.autoLeer || /^https:\/\/scholar\.google\./.test(location.href)) return;
  try { const r = GPLeer(); chrome.runtime.sendMessage({tipo: 'aviso', paper: r.academico, pdf: r.esPdf || !!r.pdf, otros: r.otros.length, doi: r.doi, titulo: r.academico ? r.csl.title : '', fichero: r.fichero, clase: r.academico ? r.csl?.type || '' : ''}).catch?.(() => {}); } catch (e) {}
  }).catch?.(() => {});
}

/* GPaper para el navegador: buscadores especializados con resultados dentro de la extensión (además de Google Scholar).
   Todos tienen API abierta y sin clave: PubMed, Europe PMC, Semantic Scholar, OpenAlex, CrossRef, arXiv y DOAJ.
   Cada uno devuelve {items, total, hayMas, web}; cada item: {titulo, autores, fuente, anio, resumen, url, doi, pmid, pdf, citadoPor, docs}. */
const txtL = s => String(s ?? '').replace(/<\/?[a-z][\w:.-]*(\s+[\w:.-]+\s*=\s*("[^"]*"|'[^']*'|[^\s"'<>]+))*\s*\/?>|<!--[\s\S]*?-->|<!\[CDATA\[|\]\]>|<[!?][a-z][^<>]*>/gi, '').replace(/\s+/g, ' ').trim();
const nombres = L => { L = L.filter(Boolean); return L.length > 4 ? L.slice(0, 3).join(', ') + '…' : L.join(', '); };
async function jget(u) { const r = await fetch(u); if (!r.ok) throw Error('respondió con un error (' + r.status + ')'); return r.json(); }
const docsDe = it => [...(it.pdf ? [{txt: '[PDF] ' + (() => { try { return new URL(it.pdf).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })(), url: it.pdf}] : []), ...(it.doi ? [{txt: 'DOI', url: 'https://doi.org/' + it.doi}] : [])];
/* v1.9: los filtros de la ventana («Desde el año» y «Solo revisiones») que cada buscador aplica de verdad; los demás se apagan y no se apuntan en el registro */
const FILTROS = {scholar: ['desde', 'rev'], pubmed: ['desde', 'rev'], europepmc: ['desde', 'rev'], semantic: ['desde', 'rev'], openalex: ['desde', 'rev'], crossref: ['desde']};
const FUENTES = {
  async pubmed(q, start, n, o) {
    const term = q + (o.desde ? ` AND ${o.desde}:3000[dp]` : '') + (o.rev ? ' AND review[pt]' : '');
    const s = await jget(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${n}&retstart=${start}&term=${encodeURIComponent(term)}`), ids = s.esearchresult?.idlist || [];
    const total = +s.esearchresult?.count || 0; if (!ids.length) return {items: [], total};
    const d = await jget(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`);
    const items = ids.map(id => d.result?.[id]).filter(Boolean).map(x => { const doi = normDoi((x.articleids || []).find(a => a.idtype === 'doi')?.value), pmc = (x.articleids || []).find(a => a.idtype === 'pmc')?.value;
      return {titulo: txtL(x.title).replace(/\.$/, ''), autores: nombres((x.authors || []).map(a => a.name)), fuente: x.fulljournalname || x.source || '', anio: (x.pubdate || '').slice(0, 4), url: `https://pubmed.ncbi.nlm.nih.gov/${x.uid}/`, doi, pmid: x.uid,
        pdf: pmc ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmc}/pdf/` : ''}; });
    return {items, total, hayMas: start + n < total};
  },
  async europepmc(q, start, n, o) {
    const query = q + (o.desde ? ` AND PUB_YEAR:[${o.desde} TO 3000]` : '') + (o.rev ? ' AND PUB_TYPE:"review"' : '');
    const j = await jget(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=${n}&cursorMark=${encodeURIComponent(o.cursor || '*')}&query=${encodeURIComponent(query)}`);
    const items = (j.resultList?.result || []).map(x => ({titulo: txtL(x.title).replace(/\.$/, ''), autores: nombres((x.authorString || '').replace(/\.$/, '').split(/,\s*/)), fuente: x.journalInfo?.journal?.title || x.journalTitle || x.bookOrReportDetails?.publisher || '', anio: x.pubYear || '',
      resumen: txtL(x.abstractText).slice(0, 400), url: x.pmid ? `https://europepmc.org/article/MED/${x.pmid}` : `https://europepmc.org/article/${x.source}/${x.id}`, doi: normDoi(x.doi), pmid: x.pmid || '', citadoPor: +x.citedByCount || 0,
      pdf: (x.fullTextUrlList?.fullTextUrl || []).find(u => u.documentStyle === 'pdf' && /free|open/i.test(u.availability || ''))?.url || ''}));
    return {items, total: +j.hitCount || 0, hayMas: !!j.nextCursorMark && j.nextCursorMark !== o.cursor && items.length === n, cursor: j.nextCursorMark};
  },
  async semantic(q, start, n, o) {
    const u = 'https://api.semanticscholar.org/graph/v1/paper/search?' + new URLSearchParams({query: q, offset: String(start), limit: String(n), fields: 'title,authors,year,venue,externalIds,openAccessPdf,citationCount,abstract,url,publicationTypes', ...(o.desde ? {year: o.desde + '-'} : {}), ...(o.rev ? {publicationTypes: 'Review'} : {})});
    const j = await jget(u);
    const items = (j.data || []).map(x => ({titulo: txtL(x.title), autores: nombres((x.authors || []).map(a => a.name)), fuente: x.venue || '', anio: String(x.year || ''), resumen: txtL(x.abstract).slice(0, 400), url: x.url, doi: normDoi(x.externalIds?.DOI || (x.externalIds?.ArXiv ? '10.48550/arxiv.' + x.externalIds.ArXiv : '')), pmid: x.externalIds?.PubMed || '', citadoPor: +x.citationCount || 0, pdf: x.openAccessPdf?.url || ''}));
    return {items, total: +j.total || 0, hayMas: start + n < (+j.total || 0)};
  },
  async openalex(q, start, n, o) {
    const f = [o.desde ? `from_publication_date:${o.desde}-01-01` : '', o.rev ? 'type:review' : ''].filter(Boolean).join(',');
    const j = await jget('https://api.openalex.org/works?' + new URLSearchParams({search: q, 'per-page': String(n), page: String(Math.floor(start / n) + 1), ...(f ? {filter: f} : {})}));
    const items = (j.results || []).map(x => ({titulo: txtL(x.display_name), autores: nombres((x.authorships || []).map(a => a.author?.display_name)), fuente: x.primary_location?.source?.display_name || '', anio: String(x.publication_year || ''), url: x.doi || x.id, doi: normDoi(x.doi), citadoPor: +x.cited_by_count || 0,
      pdf: x.best_oa_location?.pdf_url || '', citadoUrl: x.cited_by_count ? `https://openalex.org/works?filter=cites:${String(x.id).split('/').pop()}` : ''}));
    const total = +j.meta?.count || 0; return {items, total, hayMas: start + n < total};
  },
  async crossref(q, start, n, o) {
    const j = await jget('https://api.crossref.org/works?' + new URLSearchParams({'query.bibliographic': q, rows: String(n), offset: String(start), select: 'DOI,title,author,issued,container-title,is-referenced-by-count,publisher', ...(o.desde ? {filter: 'from-pub-date:' + o.desde} : {})}));
    const items = (j.message?.items || []).map(x => ({titulo: txtL(x.title?.[0]), autores: nombres((x.author || []).map(a => [a.given, a.family].filter(Boolean).join(' ') || a.name)), fuente: x['container-title']?.[0] || x.publisher || '', anio: String(x.issued?.['date-parts']?.[0]?.[0] || ''), url: 'https://doi.org/' + x.DOI, doi: normDoi(x.DOI), citadoPor: +x['is-referenced-by-count'] || 0}));
    const total = +j.message?.['total-results'] || 0; return {items, total, hayMas: start + n < total};
  },
  async arxiv(q, start, n) {
    const r = await fetch(`https://export.arxiv.org/api/query?search_query=${encodeURIComponent('all:' + q)}&start=${start}&max_results=${n}&sortBy=relevance`); if (!r.ok) throw Error('respondió con un error (' + r.status + ')');
    const d = new DOMParser().parseFromString(await r.text(), 'application/xml'), tag = (e, t) => e.getElementsByTagName(t)[0]?.textContent || '';
    const total = +tag(d, 'opensearch:totalResults') || 0;
    const items = [...d.getElementsByTagName('entry')].map(e => { const abs = tag(e, 'id'), id = (abs.match(/abs\/([^v]+)(v\d+)?$/) || [])[1] || '';
      return {titulo: txtL(tag(e, 'title')), autores: nombres([...e.getElementsByTagName('author')].map(a => tag(a, 'name'))), fuente: 'arXiv' + (e.getElementsByTagName('arxiv:primary_category')[0]?.getAttribute('term') ? ' · ' + e.getElementsByTagName('arxiv:primary_category')[0].getAttribute('term') : ''), anio: tag(e, 'published').slice(0, 4),
        resumen: txtL(tag(e, 'summary')).slice(0, 400), url: abs, doi: id ? '10.48550/arxiv.' + id.toLowerCase() : '', pdf: id ? `https://arxiv.org/pdf/${id}` : ''}; });
    return {items, total, hayMas: start + n < total};
  },
  async doaj(q, start, n) {
    const j = await jget(`https://doaj.org/api/search/articles/${encodeURIComponent(q)}?page=${Math.floor(start / n) + 1}&pageSize=${n}`);
    const items = (j.results || []).map(x => { const b = x.bibjson || {}; return {titulo: txtL(b.title), autores: nombres((b.author || []).map(a => a.name)), fuente: b.journal?.title || '', anio: String(b.year || ''), resumen: txtL(b.abstract).slice(0, 400),
      doi: normDoi((b.identifier || []).find(i => /doi/i.test(i.type))?.id), url: (b.link || []).find(l => /fulltext/i.test(l.type))?.url || '', pdf: (b.link || []).find(l => /fulltext/i.test(l.type) && /pdf/i.test(l.content_type || ''))?.url || ''}; });
    return {items, total: +j.total || 0, hayMas: start + n < (+j.total || 0)};
  },
};
/* Lo que se guarda de un resultado: el DOI (o el PMID) si lo hay; si no, los datos del resultado */
function fuenteAGuardar(it, conPdf) {
  const base = {titulo: it.titulo, url: it.url, ...(conPdf && it.pdf ? {pdf: it.pdf} : {})};
  if (it.doi) return {...base, doi: it.doi};
  if (it.pmid) return {...base, pmid: it.pmid};
  const au = String(it.autores).replace(/…$/, '').split(/,\s*/).filter(Boolean).map(a => { const w = a.trim().split(/\s+/); return w.length > 1 ? {family: w.at(-1), given: w.slice(0, -1).join(' ')} : {literal: a.trim()}; });
  return {...base, ref: {csl: {type: 'article-journal', title: it.titulo, ...(au.length ? {author: au} : {}), ...(+it.anio ? {issued: {'date-parts': [[+it.anio]]}} : {}), ...(it.fuente ? {'container-title': it.fuente} : {}), ...(it.url ? {URL: it.url} : {})}}};
}

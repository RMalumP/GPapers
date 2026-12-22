/* GPaper para el navegador (v1.8): el motor de citas de GPaper. Lo hace navegador/empaquetar.py con los archivos de js/ de la aplicación, tal cual:
   las citas de la extensión salen idénticas a las de GPaper, con tu estilo principal, sus Detalles, Derecho y tus estilos propios.
   Vale en la ventana y en el proceso de fondo, donde no hay página: «window» y «document» son de mentira y solo sirven para leer entidades (&amp;). */
const GPMotor = (() => {
  const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', ouml: 'ö', auml: 'ä', ccedil: 'ç'};
  const sinEnt = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; });
  const window = {}, localStorage = {getItem: () => null, setItem() {}, removeItem() {}};
  const document = {querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, removeEventListener() {}, createElement: () => ({value: '', set innerHTML(v) { this.value = sinEnt(v); }})};
/*MOTOR*/
  ;
  const CAMPO = {authors: 'autores', year: 'año', venue: 'revista o editorial', volume: 'volumen', pages: 'páginas', editors: 'editores', publisher: 'editorial', place: 'lugar', url: 'URL', pubDate: 'fecha completa', docNumber: 'número de documento', thesisType: 'tipo de trabajo', about: 'obra reseñada o entrevistador'};
  const paper = csl => NEWF({id: 'x', tagIds: [], sectionIds: [], notes: [], cites: {}, ...parseCsl(JSON.stringify([csl]))[0]});
  const est = st => STYLES[st] ? st : mainSty();
  return {
    pon(a) {   // los ajustes de citas de GPaper: estilo principal, Detalles, tipos y estilos propios, y el formato de «Copiar con su cita»
      const S = db.settings, D0 = defSettings(); a = a && typeof a === 'object' ? a : {};
      S.export = {...D0.export, ...(a.export || {})}; S.mainStyle = a.mainStyle || 'apa'; S.citeFmt = a.citeFmt || 'word'; S.citePg = a.citePg !== false;
      S.customTypes = Array.isArray(a.customTypes) ? a.customTypes : []; S.customStyles = Array.isArray(a.customStyles) ? a.customStyles : [];
      syncTypes(S.customTypes); syncStyles(S.customStyles, S.export);
    },
    principal: () => mainSty(), nombre: st => styName(est(st)), hay: st => !!STYLES[st],
    opciones: cur => styOpts(est(cur)),   // el mismo selector que en GPaper: cada estilo una vez, Derecho y los tuyos
    cita(csl, st) { st = est(st); const p = paper(csl), t = p.cites?.[st] ?? STYLES[st].fn(p, {...ex(), style: st}); return {texto: citeTxt(t), html: citeHtml(t)}; },
    falta(csl, st) { return styMiss(paper(csl), est(st)).map(k => CAMPO[k] || k); },
    conCita(csl, texto, key, st) {   // «texto» (García, 2024), en el formato elegido en GPaper; si el trozo cita a otro autor, «citado en»
      const S0 = db.settings.mainStyle, p = paper(csl); if (key) p.key = key; const L = lcSecIn(texto), S = L.find(x => !x.after) || null;
      db.settings.mainStyle = est(st);
      try { return citarBuild(p, lcSecStrip(texto, L.filter(x => !x.after), S), '', true, db.settings.citeFmt || 'word', S); } finally { db.settings.mainStyle = S0; }
    },
  };
})();

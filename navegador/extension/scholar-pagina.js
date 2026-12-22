/* GPaper para el navegador: en la página de resultados de Google Scholar, un botón «＋ GPaper» en cada resultado
   (junto a «Citar» y «Citado por»). Guarda con los datos del DOI si CrossRef lo encuentra, o con el BibTeX de Scholar, y el PDF si Scholar lo enlaza. */
(() => {
  const B = globalThis.browser ?? globalThis.chrome;
  const st = document.createElement('style');
  st.textContent = '.gp-bt{margin-left:12px;color:#3b5bdb!important;font-weight:600;cursor:pointer;background:none;border:0;padding:0;font:inherit}.gp-bt:hover{text-decoration:underline}.gp-bt[disabled]{color:#868e96!important;cursor:default;text-decoration:none}.gp-bt.gp-ok{color:#2f9e44!important}.gp-mal{color:#e03131!important}';
  document.head.appendChild(st);
  function pon(r) {
    if (r.querySelector('.gp-bt')) return;
    const fl = r.querySelector('.gs_ri .gs_fl.gs_flb, .gs_ri .gs_fl'); if (!fl) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gp-bt'; b.textContent = '＋ GPaper'; b.title = tx('Guardar en GPaper');
    b.onclick = async e => {
      e.preventDefault(); e.stopPropagation(); b.disabled = true; b.textContent = tx('Buscando datos…');
      try {
        const it = GS.item(r, location.href), {pj = 'main', lectura = 'por_leer', aPdf = true} = await B.storage.local.get(['pj', 'lectura', 'aPdf']);
        const item = await GS.aGuardar(it, aPdf); b.textContent = tx(item.pdf ? 'Guardando con PDF…' : 'Guardando…');
        const r2 = await GS.pide({tipo: 'guardar', trabajo: {pj, lectura, items: [item]}});
        b.textContent = tx(r2.esperando ? 'Entra con Google en la ventana nueva' : r2.avisos?.length ? '✓ En GPaper (sin PDF)' : '✓ En GPaper'); b.title = tx(r2.texto || ''); b.classList.add('gp-ok');
      } catch (err) { b.disabled = false; b.classList.add('gp-mal'); b.textContent = tx(err.robot ? 'Scholar pide comprobar que no eres un robot' : '⚠ ' + err.message); }
    };
    fl.appendChild(b);
  }
  /* v1.3: lo que abres desde los resultados de Scholar se apunta solo en el registro de consultas (⚙ de la extensión, activado de entrada) */
  const abre = async e => {
    const a = e.target.closest?.('.gs_r .gs_rt a[href^="http"], .gs_r .gs_ggs a[href^="http"]'); if (!a || (e.type === 'auxclick' && e.button !== 1)) return;   // el título y el [PDF] del lado
    const {registro = true, apAuto = true} = await B.storage.local.get(['registro', 'apAuto']); if (!registro || !apAuto) return;
    const t = (a.closest('.gs_r')?.querySelector('.gs_rt')?.textContent || a.textContent || '').replace(/\[[A-ZÁÉÍÓÚ]+\]/g, '').replace(/\s+/g, ' ').trim();
    GS.pide({tipo: 'registra', lineas: [['Consultada (desde la web de Google Scholar)', t || a.href, a.href]]}).catch(() => {});
  };
  document.addEventListener('click', abre, true); document.addEventListener('auxclick', abre, true);
  const todo = () => document.querySelectorAll('.gs_r[data-cid]').forEach(pon);
  idiomaListo.then(todo); new MutationObserver(todo).observe(document.body, {childList: true, subtree: true});
})();

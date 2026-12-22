'use strict';
/* ===== Iconos propios (v40.77) =====
   Los emojis de la interfaz se cambian al vuelo por dibujos propios, iguales en todos los sistemas. Cinco estilos (Configuración → Apariencia →
   Iconos; localStorage «gp-icons», de cada dispositivo como el tema): «Color» (el de serie: planos, cada uno con su color), «Tipo emoji»
   (los mismos dibujos que los emojis, con degradados), «Duotono», «Contorno» y «Color suave». Los emojis del sistema ya no se ofrecen.
   - El código sigue escribiendo emojis en sus textos (y el diccionario de inglés no cambia): un MutationObserver, creado después del de i18n
     (así se traduce primero), cambia en los nodos de texto cada emoji de GI_K por <svg class="gi" data-e="emoji"><use href="#gi-nombre"/></svg>.
   - Los dibujos viven en un único <svg id="giSprite"> (un <symbol> por icono); cambiar de estilo solo reescribe ese sprite.
   - No se tocan las flechas, ▾, ✕, ✓, ★… (tipografía que ya sigue el color del tema), ni los emojis que no están en GI_K, ni lo que no admite
     dibujos (<option>, cuadros de texto, title=…), ni las notas, el texto de los PDF y EPUB o lo que lleve translate="no" o la clase nogi.
   - Las pruebas automáticas (navigator.webdriver) ven los emojis de siempre salvo que pongan window.GP_GI_TEST. */
const GI_KEY = 'gp-icons';
const GI_STYLES = {color: 'Color', emoji: 'Tipo emoji', duo: 'Duotono', line: 'Contorno', soft: 'Color suave'};
const giStyle = () => { let v = null; try { v = localStorage.getItem(GI_KEY); } catch (e) {} return GI_STYLES[v] ? v : navigator.webdriver && !window.GP_GI_TEST ? 'sys' : 'color'; };

/* ---- Estilo «Tipo emoji» (rejilla de 32) ---- */
const giG = (id, a, b) => `<linearGradient id="gi_${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const GI_DEFS = [['Menu', '#97a1b3', '#5b6475'], ['Glass', '#f0f8ff', '#a9d6f5'], ['Knob', '#f8fafc', '#a3acba'], ['FoldB', '#f0b13a', '#d98f0f'], ['Fold', '#ffdc6e', '#f5b324'],
  ['Tag', '#fde2b3', '#f0a85a'], ['Page', '#ffffff', '#e6eaf1'], ['Star', '#ffe57a', '#f5a400'], ['Red', '#fb7f7f', '#dc2626'], ['Rim', '#eceef2', '#9ca3af'],
  ['Brain', '#fcd5ea', '#f07ab3'], ['Bin', '#e8edf3', '#a3b1c4'], ['BinLid', '#d5dde8', '#8f9db1'], ['Gear', '#e2e5ea', '#7b8492'], ['BlueSq', '#6aaaf9', '#2563eb'],
  ['Q', '#fb7185', '#be123c'], ['Floppy', '#5266a0', '#27325a'], ['Silver', '#f1f3f6', '#a2aab6'], ['Tray', '#e1e5eb', '#a3acb9'], ['Clip', '#c98d5c', '#8b5a2b'],
  ['Box', '#dcaa6e', '#a86f33'], ['Globe', '#8ad8fd', '#0284c7'], ['Pencil', '#fde047', '#f59e0b'], ['C', '#9ca3af', '#4b5563'], ['N1', '#c4b5fd', '#7c3aed'],
  ['N2', '#93c5fd', '#2563eb'], ['N3', '#fdba74', '#ea580c'], ['N4', '#86efac', '#16a34a'], ['ArrR', '#f87171', '#dc2626'], ['Warn', '#fde047', '#f59e0b'],
  ['Sky', '#e0f2fe', '#7dd3fc'], ['Gold', '#fcd34d', '#d97706'], ['Straw', '#fde68a', '#d97706'], ['Cloud', '#ffffff', '#dbe4f0'], ['Crayon', '#fdba74', '#ea580c'],
  ['Dark', '#4b5563', '#1f2937']].map(x => giG(...x)).join('');
const giStar = (cx, cy, R, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(2) + ' ' + (cy + q * Math.sin(a)).toFixed(2); } return d + 'Z'; };
const GI_GEAR = (() => { let d = ''; for (let i = 0; i < 40; i++) { const k = i % 4, a = (Math.floor(i / 4) + [-.22, -.13, .13, .22][k]) * Math.PI / 5, r = k === 0 || k === 3 ? 11 : 14.2; d += (i ? 'L' : 'M') + (16 + r * Math.cos(a)).toFixed(2) + ' ' + (16 + r * Math.sin(a)).toFixed(2); } return d + 'Z'; })();
const GI_PENCIL = '<path d="M6 26l1.5-6L21 6.5l4.5 4.5L12 24.5z" fill="url(#gi_Pencil)" stroke="#a16207" stroke-width="1.1" stroke-linejoin="round"/><path d="M6 26l1.5-6 4.5 4.5z" fill="#f6dfb5" stroke="#a16207" stroke-width="1.1" stroke-linejoin="round"/><path d="M6 26l.7-2.6 1.9 1.9z" fill="#374151"/><path d="M21 6.5l2-2a2 2 0 0 1 2.8 0l1.7 1.7a2 2 0 0 1 0 2.8l-2 2z" fill="#f9a8d4" stroke="#be185d" stroke-width="1.1"/><path d="M19.8 7.7l4.5 4.5" stroke="#9ca3af" stroke-width="2.4"/>';
const GI_SQ = '<rect x="3" y="3" width="26" height="26" rx="6.5" fill="url(#gi_BlueSq)" stroke="#1e40af"/><path d="M7 7.5h18" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>';
const GI_W = 'stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"';
const GI_TRAY = '<path d="M3 18.5l3.5-8h19l3.5 8v6.5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="url(#gi_Tray)" stroke="#6b7280" stroke-linejoin="round"/><path d="M3 18.5h7l2 3h8l2-3h7" stroke="#6b7280" fill="none" stroke-linejoin="round"/>';
const giS = h => `<g transform="scale(1.3333 1.3333)" stroke-linecap="round" stroke-linejoin="round">${h}</g>`;   // dibujo de la rejilla de 24, ampliado a 32
const giLock = sh => `<path d="${sh}" stroke="#9ca3af" stroke-width="3.2" stroke-linecap="round" fill="none"/><rect x="6" y="13.5" width="20" height="15" rx="3" fill="url(#gi_Gold)" stroke="#92400e"/><circle cx="16" cy="19.8" r="2" fill="#78350f"/><rect x="15" y="20" width="2" height="4.5" rx="1" fill="#78350f"/>`;
const GI_E = {
  menu: '<rect x="5" y="7" width="22" height="4" rx="2" fill="url(#gi_Menu)"/><rect x="5" y="14" width="22" height="4" rx="2" fill="url(#gi_Menu)"/><rect x="5" y="21" width="22" height="4" rx="2" fill="url(#gi_Menu)"/>',
  search: '<path d="M20.5 20.5l7 7" stroke="#5b4636" stroke-width="5" stroke-linecap="round"/><circle cx="13" cy="13" r="9" fill="url(#gi_Glass)" stroke="#6b7a8c" stroke-width="2.6"/><path d="M8.3 11.5a5 5 0 0 1 4-4.3" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>',
  sort: '<path d="M11 26V8M5.5 13.5L11 8l5.5 5.5M21 6v18M15.5 18.5L21 24l5.5-5.5" stroke="#3b7be8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  sliders: '<path d="M8 4v24M16 4v24M24 4v24" stroke="#7b8494" stroke-width="2.2" stroke-linecap="round"/>' + [[8, 18], [16, 8], [24, 14]].map(([x, y]) => `<rect x="${x - 4.5}" y="${y - 3}" width="9" height="6" rx="2" fill="url(#gi_Knob)" stroke="#6b7380"/><path d="M${x - 2.5} ${y}h5" stroke="#6b7380"/>`).join(''),
  folder: '<path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="url(#gi_FoldB)" stroke="#b7791f"/><path d="M3 14a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="url(#gi_Fold)" stroke="#b7791f"/><path d="M5.5 14.6h21" stroke="#fff" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/>',
  tag: '<path d="M4 16.5V6a2 2 0 0 1 2-2h10.5L28 15.5 16.5 27z" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width="1.2" stroke-linejoin="round"/><path d="M10 10C7 5.5 4 4.5 1.8 5.8" stroke="#8a5a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="10" cy="10" r="2.3" fill="#fff" stroke="#a8641c" stroke-width="1.1"/>',
  book: '<path d="M2 8v18c5 0 10 .5 14 3 4-2.5 9-3 14-3V8z" fill="#3b7be8" stroke="#1d4fa8" stroke-linejoin="round"/><path d="M4 6c4 0 8.5.7 12 3v17c-3.5-2.3-8-3-12-3z" fill="url(#gi_Page)" stroke="#9aa5b5"/><path d="M28 6c-4 0-8.5.7-12 3v17c3.5-2.3 8-3 12-3z" fill="url(#gi_Page)" stroke="#9aa5b5"/><path d="M7 11.5c2.2.1 4.4.6 6 1.4M7 15c2.2.1 4.4.6 6 1.4M7 18.5c2.2.1 4.4.6 6 1.4M19 12.9c1.6-.8 3.8-1.3 6-1.4M19 16.4c1.6-.8 3.8-1.3 6-1.4M19 19.9c1.6-.8 3.8-1.3 6-1.4" stroke="#b8c1cf" stroke-linecap="round" fill="none"/>',
  star: `<path d="${giStar(16, 17, 14.5, 6.3)}" fill="url(#gi_Star)" stroke="#d08a00" stroke-width="1.3" stroke-linejoin="round"/><path d="M12.5 11.5l2-4" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round"/>`,
  cal: '<rect x="4" y="6" width="24" height="22" rx="3" fill="#fff" stroke="#a3adbb"/><path d="M4 9a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v3.5H4z" fill="url(#gi_Red)" stroke="#b91c1c"/><rect x="9" y="3" width="2.6" height="6" rx="1.3" fill="#6b7380"/><rect x="20.4" y="3" width="2.6" height="6" rx="1.3" fill="#6b7380"/><text x="16" y="25" font-size="11" font-weight="700" text-anchor="middle" fill="#374151" font-family="system-ui,sans-serif">17</text>',
  bookmark: `<path d="M8 3.5h16a1.5 1.5 0 0 1 1.5 1.5v23.5L16 22.5l-9.5 6V5A1.5 1.5 0 0 1 8 3.5z" fill="url(#gi_Red)" stroke="#b91c1c" stroke-linejoin="round"/><path d="${giStar(16, 13, 6.5, 2.8)}" fill="url(#gi_Star)" stroke="#d08a00" stroke-width=".8"/>`,
  clock: '<circle cx="16" cy="16" r="13.5" fill="url(#gi_Rim)" stroke="#6b7280"/><circle cx="16" cy="16" r="10.8" fill="#fff"/><path d="M16 6.8v2M25.2 16h-2M16 25.2v-2M6.8 16h2" stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round"/><path d="M16 16V9.8M16 16l-5 2.8" stroke="#374151" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="1.6" fill="#ef4444"/>',
  brain: '<path d="M16 6c-2-2.5-6.5-2.3-8 .7-3 .3-4.6 3.4-3.6 6-2 1.4-2 4.8.2 6.2-.4 3 2.3 5.5 5.2 5 1.4 2 4.6 2.2 6.2.4 1.6 1.8 4.8 1.6 6.2-.4 2.9.5 5.6-2 5.2-5 2.2-1.4 2.2-4.8.2-6.2 1-2.6-.6-5.7-3.6-6-1.5-3-6-3.2-8-.7z" fill="url(#gi_Brain)" stroke="#c2417f" stroke-width="1.2"/><path d="M16 6v19M10 10c2 0 3 1 3 3M22 10c-2 0-3 1-3 3M8.5 18c2-.5 3.5 0 4 1.5M23.5 18c-2-.5-3.5 0-4 1.5" stroke="#c2417f" stroke-width="1.2" fill="none" stroke-linecap="round"/>',
  chart: '<rect x="3" y="4" width="26" height="24" rx="3" fill="#fff" stroke="#a3adbb"/><rect x="7" y="15" width="4.5" height="9" rx="1" fill="#f87171"/><rect x="13.75" y="9" width="4.5" height="15" rx="1" fill="#34d399"/><rect x="20.5" y="12" width="4.5" height="12" rx="1" fill="#60a5fa"/><path d="M6 24.5h20" stroke="#9ca3af" stroke-width="1.2"/>',
  graph: '<path d="M8 9l16-1M8 9l8 15M24 8l-8 16M24 8l3 14M16 24l11-2" stroke="#9ca3af" stroke-width="1.6"/><circle cx="8" cy="9" r="4.3" fill="url(#gi_N1)" stroke="#5b21b6"/><circle cx="24" cy="8" r="3.8" fill="url(#gi_N2)" stroke="#1e40af"/><circle cx="16" cy="24" r="4.3" fill="url(#gi_N3)" stroke="#9a3412"/><circle cx="27" cy="22" r="3" fill="url(#gi_N4)" stroke="#166534"/>',
  trash: '<path d="M12.5 6V4.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V6" stroke="#64748b" stroke-width="1.6" fill="none"/><rect x="5" y="6" width="22" height="3.8" rx="1.6" fill="url(#gi_BinLid)" stroke="#64748b"/><path d="M7 10.5h18l-1.6 15.7a2 2 0 0 1-2 1.8H10.6a2 2 0 0 1-2-1.8z" fill="url(#gi_Bin)" stroke="#64748b"/><path d="M12 13.5l.6 11M16 13.5v11M20 13.5l-.6 11" stroke="#7c8a9e" stroke-width="1.4" stroke-linecap="round"/>',
  gear: `<path d="${GI_GEAR}" fill="url(#gi_Gear)" stroke="#4b5563" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.6" fill="#eef0f3" stroke="#4b5563"/>`,
  info: GI_SQ + '<circle cx="16" cy="10" r="2.2" fill="#fff"/><rect x="14" y="14" width="4" height="10.5" rx="1.6" fill="#fff"/>',
  help: '<path d="M10.5 11.5a5.5 5.5 0 1 1 8.1 4.8c-1.7.9-2.6 2-2.6 3.8v.6" stroke="url(#gi_Q)" stroke-width="4.6" stroke-linecap="round" fill="none"/><circle cx="16" cy="26.5" r="2.7" fill="#be123c"/>',
  down: GI_SQ + `<path d="M16 8.5v13M10.5 16.5L16 22l5.5-5.5" ${GI_W}/>`,
  dblDown: GI_SQ + `<path d="M10.5 8L16 13.5 21.5 8M10.5 16L16 21.5 21.5 16" ${GI_W}/>`,
  sync: GI_SQ + '<path d="M22.5 12.5A7.5 7.5 0 0 0 9.2 12M9.5 19.5A7.5 7.5 0 0 0 22.8 20M23.3 8.2v4.6h-4.6M8.7 23.8v-4.6h4.6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  save: '<path d="M6 4h17l5 5v17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="url(#gi_Floppy)" stroke="#1b2340"/><rect x="9" y="4" width="12.5" height="8" rx="1" fill="url(#gi_Silver)"/><rect x="17.2" y="5.5" width="2.6" height="5" rx=".5" fill="#4b5563"/><rect x="8" y="16" width="16" height="12" rx="1" fill="#fff"/><path d="M10.5 20h11M10.5 23.5h8" stroke="#cbd5e1" stroke-width="1.3" stroke-linecap="round"/>',
  inbox: GI_TRAY + '<path d="M16 2.5v13M10.5 10.5l5.5 5.5 5.5-5.5" stroke="url(#gi_ArrR)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  outbox: GI_TRAY + '<path d="M16 16V3M10.5 8.5L16 3l5.5 5.5" stroke="url(#gi_ArrR)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  open: '<path d="M3 25V8a2 2 0 0 1 2-2h7l3 3h9a2 2 0 0 1 2 2v2H8z" fill="url(#gi_FoldB)" stroke="#b7791f" stroke-linejoin="round"/><path d="M7 13V9.5h16V13" fill="#fff" stroke="#cbd5e1"/><path d="M3 25l4-11a2 2 0 0 1 1.9-1.3H29a1 1 0 0 1 .95 1.3L26 25.6a2 2 0 0 1-1.9 1.4H5a2 2 0 0 1-2-2z" fill="url(#gi_Fold)" stroke="#b7791f" stroke-linejoin="round"/>',
  doc: '<path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="url(#gi_Page)" stroke="#9aa5b5" stroke-linejoin="round"/><path d="M19 3v5a2 2 0 0 0 2 2h5z" fill="#dfe4ec" stroke="#9aa5b5" stroke-linejoin="round"/><path d="M9.5 15h13M9.5 19h13M9.5 23h9" stroke="#b8c1cf" stroke-width="1.5" stroke-linecap="round"/>',
  clipboard: '<rect x="5" y="5" width="22" height="25" rx="3" fill="url(#gi_Clip)" stroke="#6b4423"/><rect x="8" y="9" width="16" height="18" rx="1" fill="#fff"/><path d="M10.5 14h11M10.5 18h11M10.5 22h7" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/><rect x="11" y="2.5" width="10" height="5.5" rx="1.6" fill="url(#gi_Silver)" stroke="#6b7280"/>',
  link: [[12, 20], [20, 12]].map(([x, y]) => `<rect x="${x - 7}" y="${y - 3.8}" width="14" height="7.6" rx="3.8" transform="rotate(-45 ${x} ${y})" fill="none" stroke="#6b7280" stroke-width="3.8"/><rect x="${x - 7}" y="${y - 3.8}" width="14" height="7.6" rx="3.8" transform="rotate(-45 ${x} ${y})" fill="none" stroke="#d4d9e1" stroke-width="1.4"/>`).join(''),
  cardbox: '<rect x="8" y="4.5" width="17" height="11" rx="1" fill="#fff" stroke="#c3cad5"/><rect x="6" y="7.5" width="17" height="9" rx="1" fill="#f8fafc" stroke="#c3cad5"/><path d="M4 14h24v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="url(#gi_Box)" stroke="#7c4f1f" stroke-linejoin="round"/><rect x="12.5" y="18" width="7" height="3.6" rx="1" fill="#f3e2c7" stroke="#7c4f1f" stroke-width=".9"/>',
  globe: '<circle cx="16" cy="16" r="13" fill="url(#gi_Globe)" stroke="#075985"/><ellipse cx="16" cy="16" rx="5.6" ry="13" stroke="#e0f2fe" stroke-width="1.4" fill="none"/><path d="M3 16h26M5.2 9.5h21.6M5.2 22.5h21.6M16 3v26" stroke="#e0f2fe" stroke-width="1.3" fill="none"/>',
  books: [[3, 21, 26, '#3b82f6', '#1e40af'], [5, 14, 23, '#22c55e', '#166534'], [4, 7, 22, '#ef4444', '#991b1b']].map(([x, y, w, c, s]) => `<rect x="${x}" y="${y}" width="${w}" height="7" rx="1.5" fill="${c}" stroke="${s}"/><rect x="${x + w - 4.5}" y="${y + 1.5}" width="3.5" height="4" rx=".5" fill="#f8fafc"/><path d="M${x + 4} ${y + .5}v6" stroke="#fde68a" stroke-width="1.6"/>`).join(''),
  panel: '<rect x="3" y="5" width="26" height="22" rx="3" fill="#fff" stroke="#94a3b8"/><path d="M3 8a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v2H3z" fill="#cbd5e1"/><path d="M19 10h10v14a3 3 0 0 1-3 3h-7z" fill="#93c5fd"/><path d="M19 10v17" stroke="#94a3b8"/><path d="M6.5 14h9M6.5 17.5h9M6.5 21h6" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>',
  check: GI_SQ + '<path d="M9 16.5l4.5 4.5 9.5-10" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  pencil: GI_PENCIL,
  memo: '<rect x="3.5" y="4" width="20" height="24" rx="2" fill="url(#gi_Page)" stroke="#9aa5b5"/><path d="M7.5 10h12M7.5 14h12M7.5 18h7" stroke="#93c5fd" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(12.5 11) scale(.62)">' + GI_PENCIL + '</g>',
  pin: '<path d="M13 19L4.5 27.5" stroke="#6b7280" stroke-width="2.2" stroke-linecap="round"/><path d="M18 4l10 10-3 1-4.5 4.5.5 4.5-2.2 2.2-11-11L10 13l4.5.5L19 9z" fill="url(#gi_Red)" stroke="#991b1b" stroke-linejoin="round"/><path d="M19.5 6.8l3.5 3.5" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>',
  plus: '<path d="M16 5.5v21M5.5 16h21" stroke="#3b7be8" stroke-width="4.6" stroke-linecap="round"/>',
  copy: '<circle cx="16" cy="16" r="13" fill="url(#gi_C)" stroke="#374151"/><path d="M20.3 12a6 6 0 1 0 0 8" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>',
  bulb: giS('<path d="M9 17.5h6M10 20.5h4" stroke="#6b7280" stroke-width="1.6"/><path d="M12 3.5a6 6 0 0 0-3.5 10.9V16h7v-1.6A6 6 0 0 0 12 3.5z" fill="url(#gi_Star)" stroke="#b45309" stroke-width=".9"/><path d="M10 7.5a3 3 0 0 1 2-1.5" stroke="#fff" stroke-width="1.1" fill="none"/>'),
  crayon: '<g transform="rotate(45 16 16)"><rect x="12" y="4" width="8" height="17" rx="1.5" fill="url(#gi_Crayon)" stroke="#9a3412"/><rect x="12" y="8" width="8" height="2" fill="#fff" fill-opacity=".55"/><rect x="12" y="15" width="8" height="2" fill="#fff" fill-opacity=".55"/><path d="M12.5 21h7l-2 6.5h-3z" fill="#fb923c" stroke="#9a3412" stroke-linejoin="round"/></g>',
  chat: '<path d="M5 5h22a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H14l-7 6v-6H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="url(#gi_Page)" stroke="#94a3b8" stroke-linejoin="round"/><circle cx="10" cy="14" r="1.9" fill="#94a3b8"/><circle cx="16" cy="14" r="1.9" fill="#94a3b8"/><circle cx="22" cy="14" r="1.9" fill="#94a3b8"/>',
  warn: '<path d="M16 3.5L30 27.5H2z" fill="url(#gi_Warn)" stroke="#b45309" stroke-linejoin="round" stroke-width="1.4"/><rect x="14.4" y="11" width="3.2" height="9.5" rx="1.6" fill="#1f2937"/><circle cx="16" cy="23.8" r="1.8" fill="#1f2937"/>',
  image: '<rect x="2.5" y="4.5" width="27" height="23" rx="2" fill="url(#gi_Box)" stroke="#7c4f1f"/><rect x="5.5" y="7.5" width="21" height="17" fill="url(#gi_Sky)"/><circle cx="21" cy="12" r="2.5" fill="#fde047"/><path d="M5.5 24.5l6.5-8 4.5 5 3-3 7 6z" fill="#22c55e" stroke="#15803d" stroke-linejoin="round"/>',
  lock: giLock('M10 14V10a6 6 0 0 1 12 0v4'),
  unlock: giLock('M10 14V10a6 6 0 0 1 11.6-2.2'),
  bookc: '<path d="M7 3h19v22H9a2 2 0 0 0-2 2z" fill="url(#gi_N2)" stroke="#1e40af" stroke-linejoin="round"/><path d="M7 27a2 2 0 0 0 2 2h17v-4H9a2 2 0 0 0-2 2z" fill="#f8fafc" stroke="#1e40af" stroke-linejoin="round"/><rect x="11" y="7" width="11" height="4" rx="1" fill="#dbeafe"/>',
  clip: '<path d="M22 11l-9 9a2.6 2.6 0 0 0 3.7 3.7l9.4-9.4a5.3 5.3 0 0 0-7.5-7.5l-9.7 9.7a8 8 0 0 0 11.3 11.3l6-6" stroke="#6b7280" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M22 11l-9 9a2.6 2.6 0 0 0 3.7 3.7l9.4-9.4a5.3 5.3 0 0 0-7.5-7.5l-9.7 9.7a8 8 0 0 0 11.3 11.3l6-6" stroke="#e5e7eb" stroke-width="1.1" stroke-linecap="round" fill="none"/>',
  abc: GI_SQ + '<text x="16" y="20.2" font-size="11" font-weight="700" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">abc</text>',
  ABC: GI_SQ + '<text x="16" y="20" font-size="9.5" font-weight="800" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">ABC</text>',
  moon: '<path d="M25 20.5A11.5 11.5 0 1 1 11.5 4.5a9 9 0 0 0 13.5 16z" fill="url(#gi_Star)" stroke="#ca8a04" stroke-linejoin="round"/>',
  broom: '<path d="M26 4L15.5 14.5" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/><path d="M14 14.5c-4 2.3-7.5 7-9.5 13.5 6.5-2 11.2-5.5 13.5-9.5z" fill="url(#gi_Straw)" stroke="#a16207" stroke-linejoin="round"/><path d="M13.5 13l5.5 5.5" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/><path d="M11.5 18.5l-4 5.5M14 20.5l-3 4" stroke="#a16207" stroke-linecap="round"/>',
  scissors: '<path d="M11 12l16 13M11 20l16-13" stroke="#6b7280" stroke-width="3.2" stroke-linecap="round"/><path d="M11 12l16 13M11 20l16-13" stroke="#e5e7eb" stroke-width="1.1" stroke-linecap="round"/><circle cx="7.5" cy="9" r="4" stroke="#dc2626" stroke-width="3" fill="none"/><circle cx="7.5" cy="23" r="4" stroke="#dc2626" stroke-width="3" fill="none"/>',
  ruler: '<path d="M3 22L22 3l7 7L10 29z" fill="url(#gi_Star)" stroke="#a16207" stroke-linejoin="round"/><path d="M8 17l2.5 2.5M11.5 13.5l2 2M15 10l2.5 2.5M18.5 6.5l2 2" stroke="#a16207" stroke-width="1.3" stroke-linecap="round"/>',
  speaker: '<path d="M4 12h5l7-6v20l-7-6H4z" fill="url(#gi_Gear)" stroke="#4b5563" stroke-linejoin="round"/><path d="M20 11.5a6 6 0 0 1 0 9M23.5 8a11 11 0 0 1 0 16" stroke="#3b82f6" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  cloud: '<path d="M9 25a6 6 0 0 1-.8-11.95A8 8 0 0 1 23.5 14.6 5.3 5.3 0 0 1 23 25z" fill="url(#gi_Cloud)" stroke="#94a3b8" stroke-linejoin="round"/><path d="M11 15.5a4.5 4.5 0 0 1 3.5-3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
  pause: GI_SQ + '<rect x="11" y="10" width="3.4" height="12" rx="1" fill="#fff"/><rect x="17.6" y="10" width="3.4" height="12" rx="1" fill="#fff"/>',
  stop: GI_SQ + '<rect x="10.5" y="10.5" width="11" height="11" rx="1.6" fill="#fff"/>',
  prev: GI_SQ + '<rect x="9.5" y="10" width="2.8" height="12" rx="1" fill="#fff"/><path d="M22 10.5v11L13.5 16z" fill="#fff" stroke="#fff" stroke-linejoin="round"/>',
  next: GI_SQ + '<rect x="19.7" y="10" width="2.8" height="12" rx="1" fill="#fff"/><path d="M10 10.5v11l8.5-5.5z" fill="#fff" stroke="#fff" stroke-linejoin="round"/>',
  ffwd: GI_SQ + '<path d="M7.5 10.5v11l7.5-5.5zM16 10.5v11l7.5-5.5z" fill="#fff" stroke="#fff" stroke-linejoin="round"/>',
  keyboard: '<rect x="2.5" y="8" width="27" height="16" rx="2.5" fill="url(#gi_Tray)" stroke="#6b7280"/>' + [6, 10, 14, 18, 22].map(x => `<rect x="${x}" y="11" width="3" height="3" rx=".7" fill="#fff"/><rect x="${x + 2}" y="15" width="3" height="3" rx=".7" fill="#fff"/>`).join('') + '<rect x="9" y="19.5" width="14" height="2.4" rx=".8" fill="#fff"/>',
  phone: '<rect x="8.5" y="2.5" width="15" height="27" rx="3" fill="url(#gi_Dark)" stroke="#111827"/><rect x="10.5" y="6" width="11" height="18" rx="1" fill="url(#gi_Sky)"/><rect x="14" y="25.6" width="4" height="1.6" rx=".8" fill="#9ca3af"/>',
  box: '<path d="M4 10l12-6 12 6v13l-12 6-12-6z" fill="url(#gi_Box)" stroke="#7c4f1f" stroke-linejoin="round"/><path d="M4 10l12 6 12-6M16 16v13" stroke="#7c4f1f" stroke-linejoin="round" fill="none"/><path d="M10 7l12 6v4" stroke="#f3e2c7" stroke-width="2" fill="none"/>',
  door: '<rect x="7" y="3" width="18" height="26" rx="1.5" fill="url(#gi_Box)" stroke="#7c4f1f"/><rect x="10" y="6.5" width="12" height="8" rx="1" fill="none" stroke="#7c4f1f" stroke-opacity=".6"/><rect x="10" y="17" width="12" height="9" rx="1" fill="none" stroke="#7c4f1f" stroke-opacity=".6"/><circle cx="21" cy="16" r="1.4" fill="#fcd34d" stroke="#92400e" stroke-width=".7"/>',
  palette: giS('<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1-1.6-1-2.8 0-1 .8-1.6 1.8-1.6h2.2a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width=".9"/><circle cx="7.8" cy="10.5" r="1.5" fill="#ef4444"/><circle cx="11" cy="7" r="1.5" fill="#3b82f6"/><circle cx="15.3" cy="7.8" r="1.5" fill="#22c55e"/><circle cx="8.3" cy="14.7" r="1.5" fill="#a855f7"/>'),
  cap: giS('<path d="M6.5 11v4.5c1.5 1.5 3.5 2 5.5 2s4-.5 5.5-2V11" fill="url(#gi_Dark)" stroke="#111827" stroke-width=".9"/><path d="M2.5 9L12 4.5 21.5 9 12 13.5z" fill="url(#gi_Dark)" stroke="#111827" stroke-width=".9"/><path d="M21.5 9v5" stroke="#f59e0b" stroke-width="1.3"/><circle cx="21.5" cy="14.5" r="1" fill="#f59e0b"/>'),
  camera: giS('<path d="M4 7.5h3l1.5-2h7l1.5 2h3a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z" fill="url(#gi_C)" stroke="#1f2937" stroke-width=".9"/><circle cx="12" cy="13" r="3.8" fill="url(#gi_N2)" stroke="#e5e7eb" stroke-width="1.2"/><circle cx="18" cy="10" r=".9" fill="#fde047"/>'),
  forbid: giS('<circle cx="12" cy="12" r="8.5" fill="#fff" stroke="#dc2626" stroke-width="2.4"/><path d="M6 6l12 12" stroke="#dc2626" stroke-width="2.4"/>'),
  sun: giS('<path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" stroke="#f59e0b" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="url(#gi_Star)" stroke="#d97706" stroke-width=".9"/>'),
  sparkle: giS('<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z" fill="url(#gi_Star)" stroke="#d08a00" stroke-width=".8"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="url(#gi_Star)" stroke="#d08a00" stroke-width=".6"/>'),
  key: giS('<path d="M10.5 11.5l9-9M16.5 5.5l2.5 2.5M14 8l2 2" stroke="#b45309" stroke-width="2"/><circle cx="7.5" cy="14.5" r="4.5" fill="url(#gi_Gold)" stroke="#92400e" stroke-width=".9"/><circle cx="6.5" cy="15.5" r="1.3" fill="#fff7ed"/>'),
  eye: giS('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="#fff" stroke="#6b7280" stroke-width=".9"/><circle cx="12" cy="12" r="3.6" fill="url(#gi_N2)"/><circle cx="12" cy="12" r="1.6" fill="#111827"/>'),
  dot: giS('<circle cx="12" cy="12" r="8" fill="url(#gi_N2)" stroke="#1e40af" stroke-width=".9"/><ellipse cx="9.6" cy="8.8" rx="2.6" ry="1.8" fill="#fff" fill-opacity=".45"/>'),
  stetho: giS('<path d="M6 3.5v5a4.5 4.5 0 0 0 9 0v-5" stroke="#475569" stroke-width="1.9" fill="none"/><path d="M10.5 13v2.5a4.5 4.5 0 0 0 9 0V13.5" stroke="#0f766e" stroke-width="1.9" fill="none"/><circle cx="19.5" cy="11" r="2.5" fill="url(#gi_Silver)" stroke="#475569" stroke-width=".9"/><path d="M4.5 3.5h3M13.5 3.5h3" stroke="#475569" stroke-width="1.9"/>'),
  idcard: giS('<rect x="2.5" y="5" width="19" height="14" rx="2.2" fill="url(#gi_Sky)" stroke="#0369a1" stroke-width=".9"/><circle cx="8.3" cy="10.6" r="2.2" fill="#0369a1"/><path d="M5 16.2c.7-1.8 1.9-2.6 3.3-2.6s2.6.8 3.3 2.6" fill="#0369a1"/><path d="M14 10h4.5M14 13h4.5" stroke="#0369a1" stroke-width="1.4"/>'),
  mail: giS('<rect x="3" y="5.5" width="18" height="13" rx="2" fill="url(#gi_Page)" stroke="#94a3b8" stroke-width=".9"/><path d="M3.5 7l8.5 6 8.5-6" stroke="#94a3b8" stroke-width=".9" fill="none"/>'),
  scale: giS('<path d="M12 4v16M7 20.5h10M5 7h14" fill="none" stroke="#92400e" stroke-width="1.6"/><path d="M5 7l-2.8 6.5h5.6zM19 7l-2.8 6.5h5.6z" fill="url(#gi_Gold)" stroke="#92400e" stroke-width=".9"/><circle cx="12" cy="4" r="1" fill="#92400e"/>'),
  robot: giS('<rect x="4.5" y="8" width="15" height="12" rx="3" fill="url(#gi_Silver)" stroke="#4b5563" stroke-width=".9"/><path d="M12 8V4.5M2.5 12.5v3M21.5 12.5v3M9 17h6" fill="none" stroke="#1d4ed8" stroke-width="1.6"/><circle cx="12" cy="3.8" r="1.2" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><circle cx="9" cy="12.5" r="1.3" fill="#1d4ed8"/><circle cx="15" cy="12.5" r="1.3" fill="#1d4ed8"/>'),
  map: giS('<path d="M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5z" fill="url(#gi_N4)" stroke="#166534" stroke-width=".9"/><path d="M9 4v13.5M15 6.5V20" fill="none" stroke="#166534" stroke-width="1.6"/>'),
  mic: giS('<circle cx="15.5" cy="8.5" r="5" fill="url(#gi_Gear)" stroke="#374151" stroke-width=".9"/><path d="M11.8 12L4 20.5M13 5.5l5.5 5.5M5.5 19l-1-1" fill="none" stroke="#374151" stroke-width="1.6"/>'),
  clapper: giS('<rect x="3.5" y="10" width="17" height="10" rx="1.5" fill="url(#gi_Dark)" stroke="#111827" stroke-width=".9"/><path d="M3.5 10l-.6-3.6 16.4-3 .7 3.6zM7.5 5.6l2.6 3M12.6 4.7l2.6 3" fill="none" stroke="#4b5563" stroke-width="1.6"/>'),
  magazine: giS('<rect x="5" y="3" width="14" height="18" rx="1.5" fill="url(#gi_N2)" stroke="#1e40af" stroke-width=".9"/><path d="M8 7h8M8 17.5h8M8 20" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="8" y="9.5" width="8" height="5" rx="0.8" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  phones: giS('<path d="M4 16v-3a8 8 0 0 1 16 0v3" fill="none" stroke="#4b5563" stroke-width="1.6"/><rect x="3.5" y="14" width="4.5" height="6.5" rx="2" fill="url(#gi_N1)" stroke="#5b21b6" stroke-width=".9"/><rect x="16" y="14" width="4.5" height="6.5" rx="2" fill="url(#gi_N1)" stroke="#5b21b6" stroke-width=".9"/>'),
  studiomic: giS('<rect x="9" y="3" width="6" height="11" rx="3" fill="url(#gi_Silver)" stroke="#4b5563" stroke-width=".9"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="#4b5563" stroke-width="1.6"/>'),
  knobs: giS('<rect x="3" y="3.5" width="18" height="17" rx="2.5" fill="url(#gi_Tray)" stroke="#6b7280" stroke-width=".9"/><circle cx="8.5" cy="9" r="2.5" fill="none" stroke="#374151" stroke-width="1.6"/><circle cx="15.5" cy="9" r="2.5" fill="none" stroke="#374151" stroke-width="1.6"/><path d="M8.5 9V6.5M15.5 9l1.8 1.8M7 16.5h10" fill="none" stroke="#374151" stroke-width="1.6"/><circle cx="10" cy="16.5" r="1.4" fill="#374151"/>'),
  person: giS('<circle cx="12" cy="8" r="4.2" fill="url(#gi_N2)" stroke="#1e40af" stroke-width=".9"/><path d="M4.5 20.5c.5-4.5 3.5-6.5 7.5-6.5s7 2 7.5 6.5z" fill="url(#gi_N2)" stroke="#1e40af" stroke-width=".9"/>'),
  temple: giS('<path d="M3 9l9-5.5L21 9z" fill="url(#gi_Box)" stroke="#7c4f1f" stroke-width=".9"/><path d="M5.5 11.5v6M10 11.5v6M14 11.5v6M18.5 11.5v6M3.5 20.5h17" fill="none" stroke="#7c4f1f" stroke-width="1.6"/>'),
  dupes: giS('<rect x="3.5" y="3.5" width="11" height="14" rx="1.5" fill="url(#gi_Page)" stroke="#9aa5b5" stroke-width=".9"/><rect x="9.5" y="7" width="11" height="14" rx="1.5" fill="url(#gi_N1)" stroke="#5b21b6" stroke-width=".9"/><path d="M12.5 12h5M12.5 15.5h5" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  buoy: giS('<circle cx="12" cy="12" r="8.8" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><circle cx="12" cy="12" r="3.8" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M5.8 5.8l3.5 3.5M18.2 5.8l-3.5 3.5M5.8 18.2l3.5-3.5M18.2 18.2l-3.5-3.5" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  hands: giS('<path d="M2.5 7.5l4-1.5 5 1.5 4-1.5 6 2v7l-3 1-5 4.5-6-5-5-1z" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width=".9"/><path d="M11.5 7.5l-3 4c1 1.3 2.8 1 4-.5l1.5-1 5 5" fill="none" stroke="#a8641c" stroke-width="1.6"/>'),
  tap: giS('<path d="M9 12.5V5a1.7 1.7 0 0 1 3.4 0v6l4.6 1a2 2 0 0 1 1.5 2.3l-1 6.2H10l-4.5-5.5a1.6 1.6 0 0 1 2.3-2.1z" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width=".9"/><path d="M5.5 6a5.5 5.5 0 0 1 1-2.5M16 6a5.5 5.5 0 0 0-1-2.5" fill="none" stroke="#2563eb" stroke-width="1.6"/>'),
  target: giS('<circle cx="12" cy="12" r="8.8" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><circle cx="12" cy="12" r="4.8" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="12" r="1.6" fill="#fff"/>'),
  pinch: giS('<path d="M4 13c0-4 3-6.5 6.5-6.5L15 9l-2 2.5-3-1c-1 2 .5 3.5 3 3.5l3-1 1.5 3c-2 3-4 4.5-7 4.5-4 0-6.5-3-6.5-7.5z" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width=".9"/><path d="M17.5 5.5l1.5-2M19 9.5l2.5-.500000000000001" fill="none" stroke="#2563eb" stroke-width="1.6"/>'),
  bolt: giS('<path d="M13.5 2.5L5 13.5h6l-1 8 9-11.5h-6.5z" fill="url(#gi_Star)" stroke="#d08a00" stroke-width=".9"/>'),
  turtle: giS('<path d="M4 15c0-4.5 3-7.5 7-7.5s7 3 7 7.5z" fill="url(#gi_N4)" stroke="#166534" stroke-width=".9"/><circle cx="20" cy="12.5" r="2.2" fill="url(#gi_N4)" stroke="#166534" stroke-width=".9"/><path d="M6.5 15v3M15.5 15v3M4 15l-2 1M9 8.5l-1 6.5M13 8l1.5 7" fill="none" stroke="#166534" stroke-width="1.6"/>'),
  rabbit: giS('<path d="M10 11C7 7 6.5 3 8.5 3s3 3 3.5 7.5C12.5 6 13.5 3 15.5 3S17 7 14 11" fill="url(#gi_Silver)" stroke="#64748b" stroke-width=".9"/><circle cx="12" cy="15.5" r="5.5" fill="url(#gi_Silver)" stroke="#64748b" stroke-width=".9"/><circle cx="10" cy="14.5" r="0.9" fill="#374151"/><circle cx="14" cy="14.5" r="0.9" fill="#374151"/><path d="M11 18h2" fill="none" stroke="#374151" stroke-width="1.6"/>'),
  zen: giS('<circle cx="12" cy="5.5" r="2.8" fill="url(#gi_Tag)" stroke="#a8641c" stroke-width=".9"/><path d="M12 10c-3 0-4 2-4.5 5L12 16l4.5-1c-.500000000000001-3-1.5-5-4.5-5z" fill="url(#gi_N1)" stroke="#5b21b6" stroke-width=".9"/><path d="M3.5 19.5c3-3 6-3.5 8.5-1 2.5-2.5 5.5-2 8.5 1zM7.5 13l-3.5 3M16.5 13l3.5 3" fill="none" stroke="#5b21b6" stroke-width="1.6"/>'),
  joker: giS('<rect x="5" y="3" width="14" height="18" rx="2" fill="url(#gi_Page)" stroke="#9aa5b5" stroke-width=".9"/><path d="M12 7.5l3.5 4.5-3.5 4.5-3.5-4.5z" fill="none" stroke="#dc2626" stroke-width="1.6"/><circle cx="7.8" cy="6" r="0.8" fill="#dc2626"/><circle cx="16.2" cy="18" r="0.8" fill="#dc2626"/>'),
  rocket: giS('<path d="M12 2.5c4 3 5 8 3.5 14h-7C7 10.5 8 5.5 12 2.5z" fill="url(#gi_Silver)" stroke="#4b5563" stroke-width=".9"/><path d="M8.5 12.5L5 16v3.5l4-2M15.5 12.5L19 16v3.5l-4-2M12 18.5v3" fill="none" stroke="#dc2626" stroke-width="1.6"/><circle cx="12" cy="9" r="1.8" fill="none" stroke="#dc2626" stroke-width="1.6"/>'),
  toolbox: giS('<rect x="3" y="8.5" width="18" height="12" rx="2" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><path d="M8.5 8.5v-3a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v3M3 13.5h18M8 12v3M16 12v3" fill="none" stroke="#374151" stroke-width="1.6"/>'),
  puzzle: giS('<path d="M4 7h5a2.5 2.5 0 1 1 5 0h4v5a2.5 2.5 0 1 1 0 5v3.5H4v-4a2.5 2.5 0 1 0 0-5z" fill="url(#gi_N4)" stroke="#166534" stroke-width=".9"/>'),
  setsquare: giS('<path d="M4 3.5v17h17z" fill="url(#gi_Star)" stroke="#a16207" stroke-width=".9"/><path d="M8 13v3.5h3.5zM4 8h2M4 12h2" fill="none" stroke="#a16207" stroke-width="1.6"/>'),
  flask: giS('<path d="M9.5 3.5v6L4.5 18a1.7 1.7 0 0 0 1.5 2.5h12a1.7 1.7 0 0 0 1.5-2.5l-5-8.5v-6" fill="url(#gi_Sky)" stroke="#0f766e" stroke-width=".9"/><path d="M8 3.5h8M7 14h10" fill="none" stroke="#0f766e" stroke-width="1.6"/><circle cx="10.5" cy="17.5" r="0.9" fill="#0f766e"/><circle cx="14" cy="16" r="0.9" fill="#0f766e"/>'),
  up: GI_SQ + `<path d="M16 23.5v-13M10.5 15.5L16 10l5.5 5.5" ${GI_W}/>`,
  done: GI_SQ.replace('url(#gi_BlueSq)', 'url(#gi_N4)').replace('#1e40af', '#166534') + `<path d="M9 16.5l4.5 4.5 9.5-10" ${GI_W}/>`,
  nib: giS('<path d="M12 3l6 9-3 6.5H9L6 12z" fill="url(#gi_Silver)" stroke="#27325a" stroke-width=".9"/><path d="M12 3v8M8.5 21h7" fill="none" stroke="#27325a" stroke-width="1.6"/><circle cx="12" cy="12.5" r="1.5" fill="none" stroke="#27325a" stroke-width="1.6"/>'),
  restore: giS('<rect x="3.5" y="9" width="11.5" height="11.5" rx="1.5" fill="url(#gi_N2)" stroke="#1e40af" stroke-width=".9"/><path d="M9 9V5a1.5 1.5 0 0 1 1.5-1.5H19A1.5 1.5 0 0 1 20.5 5v8.5a1.5 1.5 0 0 1-1.5 1.5h-4" fill="none" stroke="#4b5563" stroke-width="1.6"/>'),
  disc: giS('<circle cx="12" cy="12" r="8.8" fill="url(#gi_N1)" stroke="#5b21b6" stroke-width=".9"/><circle cx="12" cy="12" r="2.5" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M6.5 11a5.8 5.8 0 0 1 4.5-4.5" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  review: giS('<path d="M6 3h8l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19.5V4.5A1.5 1.5 0 0 1 6 3z" fill="url(#gi_Page)" stroke="#9aa5b5" stroke-width=".9"/><path d="M12 9.5l1.3 2.7 3 .400000000000001-2.2 2.1.500000000000001 3L12 16.3l-2.6 1.4.500000000000001-3-2.2-2.1 3-.400000000000001z" fill="none" stroke="#d97706" stroke-width="1.6"/>'),
  marker: giS('<path d="M12 21.5s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11.5-6.5 11.5z" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><circle cx="12" cy="10" r="2.4" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  noentry: giS('<circle cx="12" cy="12" r="8.8" fill="url(#gi_Red)" stroke="#991b1b" stroke-width=".9"/><rect x="6.5" y="10.5" width="11" height="3" rx="1" fill="none" stroke="#fff" stroke-width="1.6"/>'),
  funnel: giS('<path d="M3.5 4.5h17L14 12.5v6l-4 2.5v-8.5z" fill="url(#gi_Gear)" stroke="#4b5563" stroke-width=".9"/>'),
  snapshot: giS('<path d="M4 8h3l1.5-2h5l1.5 2h3.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8z" fill="url(#gi_C)" stroke="#1f2937" stroke-width=".9"/><circle cx="11.5" cy="13.8" r="3.2" fill="none" stroke="#fde047" stroke-width="1.6"/><path d="M19.5 2.5v4M17.5 4.5h4" fill="none" stroke="#fde047" stroke-width="1.6"/>'),
};
/* ---- Estilos de trazo (rejilla de 24): [color propio (Color suave), formas]. Forma = [etiqueta, atributos, papel]:
   b cuerpo (se rellena en Duotono y Color suave), l trazo, f punto relleno, t texto */
const GI_SQL = ['rect', {x: 3.5, y: 3.5, width: 17, height: 17, rx: 4}, 'b'];
const GI_L = {
  menu: ['#64748b', [['path', {d: 'M4 6h16M4 12h16M4 18h16'}, 'l']]],
  search: ['#3b82f6', [['circle', {cx: 10.5, cy: 10.5, r: 6}, 'b'], ['path', {d: 'M15 15l5 5'}, 'l']]],
  sort: ['#3b82f6', [['path', {d: 'M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4'}, 'l']]],
  sliders: ['#64748b', [['path', {d: 'M6 4v16M12 4v16M18 4v16'}, 'l'], ['rect', {x: 3.5, y: 13, width: 5, height: 4, rx: 1.2}, 'b'], ['rect', {x: 9.5, y: 6, width: 5, height: 4, rx: 1.2}, 'b'], ['rect', {x: 15.5, y: 11, width: 5, height: 4, rx: 1.2}, 'b']]],
  folder: ['#f2b53a', [['path', {d: 'M3 7.5A2 2 0 0 1 5 5.5h4l2 2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'}, 'b']]],
  tag: ['#f59e0b', [['path', {d: 'M3.5 11.6V5a1.5 1.5 0 0 1 1.5-1.5h6.6l9 9-8.1 8.1z'}, 'b'], ['circle', {cx: 8, cy: 8, r: 1.4}, 'l']]],
  book: ['#3b82f6', [['path', {d: 'M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2z'}, 'b'], ['path', {d: 'M12 6.5v13'}, 'l']]],
  star: ['#f5b301', [['path', {d: 'M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z'}, 'b']]],
  cal: ['#ef4444', [['rect', {x: 3.5, y: 5, width: 17, height: 15.5, rx: 2}, 'b'], ['path', {d: 'M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2'}, 'l']]],
  bookmark: ['#ef4444', [['path', {d: 'M6 3.5h12v17l-6-4-6 4z'}, 'b']]],
  clock: ['#64748b', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M12 7v5l3.5 2'}, 'l']]],
  brain: ['#ec4899', [['path', {d: 'M12 5c-1.5-1.8-4.8-1.7-6 .5-2.2.2-3.4 2.5-2.7 4.5-1.5 1-1.5 3.6.2 4.6-.3 2.2 1.7 4.1 3.9 3.7 1 1.5 3.4 1.6 4.6.3 1.2 1.3 3.6 1.2 4.6-.3 2.2.4 4.2-1.5 3.9-3.7 1.7-1 1.7-3.6.2-4.6.7-2-.5-4.3-2.7-4.5-1.2-2.2-4.5-2.3-6-.5z'}, 'b'], ['path', {d: 'M12 5v14'}, 'l']]],
  chart: ['#10b981', [['rect', {x: 4, y: 12, width: 4, height: 8, rx: 1}, 'b'], ['rect', {x: 10, y: 5, width: 4, height: 15, rx: 1}, 'b'], ['rect', {x: 16, y: 9, width: 4, height: 11, rx: 1}, 'b']]],
  graph: ['#8b5cf6', [['path', {d: 'M7.5 8l3 8M16.5 8l-3 8M8 6h8'}, 'l'], ['circle', {cx: 6, cy: 6, r: 2.5}, 'b'], ['circle', {cx: 18, cy: 6, r: 2.5}, 'b'], ['circle', {cx: 12, cy: 18, r: 2.5}, 'b']]],
  trash: ['#64748b', [['path', {d: 'M3.5 6.5h17M9 6.5V4h6v2.5M10 10.5v6.5M14 10.5v6.5'}, 'l'], ['path', {d: 'M5.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h8a1.5 1.5 0 0 0 1.5-1.4l1-13z'}, 'b']]],
  gear: ['#64748b', [['path', {d: (() => { let d = ''; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 16, r = i % 2 ? 7.2 : 9.6; d += (i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2); } return d + 'Z'; })()}, 'b'], ['circle', {cx: 12, cy: 12, r: 3}, 'l']]],
  info: ['#3b82f6', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M12 11v5.5'}, 'l'], ['circle', {cx: 12, cy: 7.8, r: .9}, 'f']]],
  help: ['#ef4444', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.8.7-.8 1.3v.6'}, 'l'], ['circle', {cx: 12, cy: 16.6, r: .9}, 'f']]],
  down: ['#3b82f6', [['path', {d: 'M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4 15.5v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3'}, 'l']]],
  dblDown: ['#3b82f6', [['path', {d: 'M7 5l5 5 5-5M7 12l5 5 5-5M5 20.5h14'}, 'l']]],
  sync: ['#10b981', [['path', {d: 'M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1M17.8 3.5v3.6h-3.6M6.2 20.5v-3.6h3.6'}, 'l']]],
  save: ['#6366f1', [['path', {d: 'M5 3.5h11l3.5 3.5v11.5a2 2 0 0 1-2 2h-12.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z'}, 'b'], ['path', {d: 'M8 3.5v5h7v-5M7.5 20.5v-6h9v6'}, 'l']]],
  inbox: ['#3b82f6', [['path', {d: 'M4 13.5l2-8h12l2 8v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z'}, 'b'], ['path', {d: 'M4 13.5h4.5l1 2h5l1-2H20M12 3v8M9 8l3 3 3-3'}, 'l']]],
  outbox: ['#3b82f6', [['path', {d: 'M4 13.5h4.5l1 2h5l1-2H20v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z'}, 'b'], ['path', {d: 'M12 11V3M9 6l3-3 3 3'}, 'l']]],
  open: ['#f2b53a', [['path', {d: 'M3 17V7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1.5'}, 'l'], ['path', {d: 'M3 17l2.5-6.5h16L19 17.5a2 2 0 0 1-1.9 1.5H5a2 2 0 0 1-2-2z'}, 'b']]],
  doc: ['#94a3b8', [['path', {d: 'M6 3h8l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5h-11.5a1.5 1.5 0 0 1-1.5-1.5V4.5A1.5 1.5 0 0 1 6 3z'}, 'b'], ['path', {d: 'M14 3v5h5M8.5 13h7M8.5 16.5h5'}, 'l']]],
  clipboard: ['#b45309', [['rect', {x: 5, y: 4.5, width: 14, height: 16.5, rx: 2}, 'b'], ['rect', {x: 8.5, y: 3, width: 7, height: 3.5, rx: 1}, 'l'], ['path', {d: 'M8.5 11h7M8.5 14.5h7M8.5 18h4'}, 'l']]],
  link: ['#64748b', [['path', {d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'}, 'l']]],
  cardbox: ['#a16207', [['rect', {x: 3, y: 4, width: 18, height: 5, rx: 1.2}, 'b'], ['path', {d: 'M4.5 9v9.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V9'}, 'b'], ['path', {d: 'M10 13h4'}, 'l']]],
  globe: ['#0ea5e9', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M3.5 12h17M12 3.5c-2.5 2.3-3.5 5.2-3.5 8.5s1 6.2 3.5 8.5c2.5-2.3 3.5-5.2 3.5-8.5s-1-6.2-3.5-8.5z'}, 'l']]],
  books: ['#ef4444', [['rect', {x: 4, y: 4, width: 4, height: 16, rx: 1}, 'b'], ['rect', {x: 9, y: 6, width: 4, height: 14, rx: 1}, 'b'], ['path', {d: 'M14.5 7.2l3.6-1 3.4 13.3-3.7 1z'}, 'b']]],
  panel: ['#64748b', [['rect', {x: 3.5, y: 4.5, width: 17, height: 15, rx: 2}, 'b'], ['path', {d: 'M14 4.5v15'}, 'l']]],
  check: ['#2457c5', [['rect', {x: 4, y: 4, width: 16, height: 16, rx: 3}, 'b'], ['path', {d: 'M8 12.3l2.8 2.8L16.2 9'}, 'l']]],
  pencil: ['#64748b', [['path', {d: 'M15.5 4.5l4 4L9 19l-5 1 1-5z'}, 'b'], ['path', {d: 'M13.5 6.5l4 4'}, 'l']]],
  memo: ['#eab308', [['path', {d: 'M5 4h14v11l-5 5H5z'}, 'b'], ['path', {d: 'M14 20v-5h5M8.5 8.5h7M8.5 12h4'}, 'l']]],
  pin: ['#ef4444', [['path', {d: 'M9 3.5h6l-1 5 3 3v2H7v-2l3-3z'}, 'b'], ['path', {d: 'M12 13.5V21'}, 'l']]],
  plus: ['#2457c5', [['path', {d: 'M12 5v14M5 12h14'}, 'l']]],
  copy: ['#64748b', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M14.6 9.6a3.5 3.5 0 1 0 0 4.8'}, 'l']]],
  bulb: ['#f5b301', [['path', {d: 'M12 3.5a6 6 0 0 0-3.5 10.9V16h7v-1.6A6 6 0 0 0 12 3.5z'}, 'b'], ['path', {d: 'M9 17.5h6M10 20.5h4'}, 'l']]],
  crayon: ['#f97316', [['path', {d: 'M14.5 4.5l5 5-8 8-5-5z'}, 'b'], ['path', {d: 'M6.5 12.5l5 5L9 20H4v-5zM3 21h7'}, 'l']]],
  chat: ['#3b82f6', [['path', {d: 'M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-5 4v-4H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5z'}, 'b'], ['path', {d: 'M7 10h10M7 13.5h6'}, 'l']]],
  warn: ['#f59e0b', [['path', {d: 'M12 3.5l9.5 16.5h-19z'}, 'b'], ['path', {d: 'M12 10v4.5'}, 'l'], ['circle', {cx: 12, cy: 17.3, r: .9}, 'f']]],
  image: ['#0ea5e9', [['rect', {x: 3, y: 4.5, width: 18, height: 15, rx: 2}, 'b'], ['path', {d: 'M3 16l5-5 4 4 3-3 6 6'}, 'l'], ['circle', {cx: 16.5, cy: 9, r: 1.6}, 'l']]],
  lock: ['#eab308', [['rect', {x: 5, y: 10.5, width: 14, height: 10, rx: 2}, 'b'], ['path', {d: 'M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5'}, 'l']]],
  unlock: ['#eab308', [['rect', {x: 5, y: 10.5, width: 14, height: 10, rx: 2}, 'b'], ['path', {d: 'M8 10.5V7.5a4 4 0 0 1 7.7-1.5M12 14.5v2.5'}, 'l']]],
  bookc: ['#3b82f6', [['path', {d: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z'}, 'b'], ['path', {d: 'M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7h6'}, 'l']]],
  clip: ['#64748b', [['path', {d: 'M16.5 7.5l-7 7a2 2 0 0 0 2.8 2.8l7.4-7.4a4 4 0 0 0-5.7-5.7L6.6 11.6a6 6 0 0 0 8.5 8.5l5-5'}, 'l']]],
  abc: ['#3b82f6', [GI_SQL, ['text', {x: 12, y: 14.8, 'font-size': 7.5, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'system-ui,sans-serif'}, 't', 'abc']]],
  ABC: ['#3b82f6', [GI_SQL, ['text', {x: 12, y: 14.6, 'font-size': 6.5, 'font-weight': 800, 'text-anchor': 'middle', 'font-family': 'system-ui,sans-serif'}, 't', 'ABC']]],
  moon: ['#eab308', [['path', {d: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z'}, 'b']]],
  broom: ['#b45309', [['path', {d: 'M19.5 3.5l-7 7M8 15l-2.5 2.5M10.5 17l-2 2'}, 'l'], ['path', {d: 'M12.5 10.5l3 3-2 2c-1.5 3-5 5-10 5.5.5-5 2.5-8.5 5.5-10z'}, 'b']]],
  scissors: ['#64748b', [['circle', {cx: 6, cy: 7, r: 2.8}, 'b'], ['circle', {cx: 6, cy: 17, r: 2.8}, 'b'], ['path', {d: 'M8.3 8.6L20 18M8.3 15.4L20 6'}, 'l']]],
  ruler: ['#eab308', [['path', {d: 'M3 16.5L16.5 3 21 7.5 7.5 21z'}, 'b'], ['path', {d: 'M7 12.5l2 2M10 9.5l2 2M13 6.5l2 2'}, 'l']]],
  speaker: ['#64748b', [['path', {d: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z'}, 'b'], ['path', {d: 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'}, 'l']]],
  cloud: ['#0ea5e9', [['path', {d: 'M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18.5z'}, 'b']]],
  pause: ['#3b82f6', [GI_SQL, ['path', {d: 'M10 9v6M14 9v6'}, 'l']]],
  stop: ['#3b82f6', [GI_SQL, ['rect', {x: 9, y: 9, width: 6, height: 6, rx: 1}, 'l']]],
  prev: ['#3b82f6', [GI_SQL, ['path', {d: 'M9 8.5v7M15.5 8.5L11 12l4.5 3.5z'}, 'l']]],
  next: ['#3b82f6', [GI_SQL, ['path', {d: 'M15 8.5v7M8.5 8.5L13 12l-4.5 3.5z'}, 'l']]],
  ffwd: ['#3b82f6', [GI_SQL, ['path', {d: 'M7 8.5L11.5 12 7 15.5zM12.5 8.5L17 12l-4.5 3.5z'}, 'l']]],
  keyboard: ['#64748b', [['rect', {x: 2.5, y: 6, width: 19, height: 12, rx: 2}, 'b'], ['path', {d: 'M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M6 12.5h.01M18 12.5h.01M8 15h8'}, 'l']]],
  phone: ['#64748b', [['rect', {x: 6.5, y: 2.5, width: 11, height: 19, rx: 2.2}, 'b'], ['path', {d: 'M10.5 18.5h3'}, 'l']]],
  box: ['#b45309', [['path', {d: 'M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z'}, 'b'], ['path', {d: 'M3.5 7.5L12 11.5l8.5-4M12 11.5v9'}, 'l']]],
  door: ['#b45309', [['path', {d: 'M6 3.5h12V21H6z'}, 'b'], ['path', {d: 'M3.5 21h17'}, 'l'], ['circle', {cx: 15, cy: 12.5, r: .9}, 'f']]],
  palette: ['#ec4899', [['path', {d: 'M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1-1.6-1-2.8 0-1 .8-1.6 1.8-1.6h2.2a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z'}, 'b'], ['circle', {cx: 8, cy: 10.5, r: 1.1}, 'f'], ['circle', {cx: 11.3, cy: 7.2, r: 1.1}, 'f'], ['circle', {cx: 15.5, cy: 8.2, r: 1.1}, 'f']]],
  cap: ['#6366f1', [['path', {d: 'M2.5 9L12 4.5 21.5 9 12 13.5z'}, 'b'], ['path', {d: 'M6.5 11v4.5c1.5 1.5 3.5 2 5.5 2s4-.5 5.5-2V11M21.5 9v5'}, 'l']]],
  camera: ['#64748b', [['path', {d: 'M4 7.5h3l1.5-2h7l1.5 2h3a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z'}, 'b'], ['circle', {cx: 12, cy: 13, r: 3.3}, 'l']]],
  forbid: ['#ef4444', [['circle', {cx: 12, cy: 12, r: 8.5}, 'b'], ['path', {d: 'M6 6l12 12'}, 'l']]],
  sun: ['#f59e0b', [['circle', {cx: 12, cy: 12, r: 4}, 'b'], ['path', {d: 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'}, 'l']]],
  sparkle: ['#eab308', [['path', {d: 'M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z'}, 'b'], ['path', {d: 'M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'}, 'b']]],
  key: ['#eab308', [['circle', {cx: 7.5, cy: 14.5, r: 4}, 'b'], ['path', {d: 'M10.5 11.5l9-9M16.5 5.5l2.5 2.5M14 8l2 2'}, 'l']]],
  eye: ['#64748b', [['path', {d: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z'}, 'b'], ['circle', {cx: 12, cy: 12, r: 3}, 'l']]],
  dot: ['#2563eb', [['circle', {cx: 12, cy: 12, r: 7.5}, 'b']]],
  stetho: ['#0d9488', [['path', {d: 'M6 3.5v5a4.5 4.5 0 0 0 9 0v-5M10.5 13v2.5a4.5 4.5 0 0 0 9 0V13.5M4.5 3.5h3M13.5 3.5h3'}, 'l'], ['circle', {cx: 19.5, cy: 11, r: 2.2}, 'b']]],
  idcard: ['#0ea5e9', [['rect', {x: 3, y: 5.5, width: 18, height: 13, rx: 2}, 'b'], ['circle', {cx: 8.5, cy: 10.8, r: 2}, 'l'], ['path', {d: 'M5.5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13h4'}, 'l']]],
  mail: ['#64748b', [['rect', {x: 3, y: 5.5, width: 18, height: 13, rx: 2}, 'b'], ['path', {d: 'M3.5 7l8.5 6 8.5-6'}, 'l']]],
  scale: ['#b45309', [['path', {d: 'M12 4v16M7 20.5h10M5 7h14'}, 'l'], ['path', {d: 'M5 7l-2.8 6.5h5.6zM19 7l-2.8 6.5h5.6z'}, 'b'], ['circle', {cx: 12, cy: 4, r: 1}, 'f']]],
  robot: ['#6366f1', [['rect', {x: 4.5, y: 8, width: 15, height: 12, rx: 3}, 'b'], ['path', {d: 'M12 8V4.5M2.5 12.5v3M21.5 12.5v3M9 17h6'}, 'l'], ['circle', {cx: 12, cy: 3.8, r: 1.2}, 'b'], ['circle', {cx: 9, cy: 12.5, r: 1.3}, 'f'], ['circle', {cx: 15, cy: 12.5, r: 1.3}, 'f']]],
  map: ['#10b981', [['path', {d: 'M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5z'}, 'b'], ['path', {d: 'M9 4v13.5M15 6.5V20'}, 'l']]],
  mic: ['#ec4899', [['circle', {cx: 15.5, cy: 8.5, r: 5}, 'b'], ['path', {d: 'M11.8 12L4 20.5M13 5.5l5.5 5.5M5.5 19l-1-1'}, 'l']]],
  clapper: ['#64748b', [['rect', {x: 3.5, y: 10, width: 17, height: 10, rx: 1.5}, 'b'], ['path', {d: 'M3.5 10l-.6-3.6 16.4-3 .7 3.6zM7.5 5.6l2.6 3M12.6 4.7l2.6 3'}, 'l']]],
  magazine: ['#0ea5e9', [['rect', {x: 5, y: 3, width: 14, height: 18, rx: 1.5}, 'b'], ['path', {d: 'M8 7h8M8 17.5h8M8 20'}, 'l'], ['rect', {x: 8, y: 9.5, width: 8, height: 5, rx: 0.8}, 'l']]],
  phones: ['#8b5cf6', [['path', {d: 'M4 16v-3a8 8 0 0 1 16 0v3'}, 'l'], ['rect', {x: 3.5, y: 14, width: 4.5, height: 6.5, rx: 2}, 'b'], ['rect', {x: 16, y: 14, width: 4.5, height: 6.5, rx: 2}, 'b']]],
  studiomic: ['#ef4444', [['rect', {x: 9, y: 3, width: 6, height: 11, rx: 3}, 'b'], ['path', {d: 'M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7'}, 'l']]],
  knobs: ['#64748b', [['rect', {x: 3, y: 3.5, width: 18, height: 17, rx: 2.5}, 'b'], ['circle', {cx: 8.5, cy: 9, r: 2.5}, 'l'], ['circle', {cx: 15.5, cy: 9, r: 2.5}, 'l'], ['path', {d: 'M8.5 9V6.5M15.5 9l1.8 1.8M7 16.5h10'}, 'l'], ['circle', {cx: 10, cy: 16.5, r: 1.4}, 'f']]],
  person: ['#3b82f6', [['circle', {cx: 12, cy: 8, r: 4.2}, 'b'], ['path', {d: 'M4.5 20.5c.5-4.5 3.5-6.5 7.5-6.5s7 2 7.5 6.5z'}, 'b']]],
  temple: ['#a16207', [['path', {d: 'M3 9l9-5.5L21 9z'}, 'b'], ['path', {d: 'M5.5 11.5v6M10 11.5v6M14 11.5v6M18.5 11.5v6M3.5 20.5h17'}, 'l']]],
  dupes: ['#8b5cf6', [['rect', {x: 3.5, y: 3.5, width: 11, height: 14, rx: 1.5}, 'b'], ['rect', {x: 9.5, y: 7, width: 11, height: 14, rx: 1.5}, 'b'], ['path', {d: 'M12.5 12h5M12.5 15.5h5'}, 'l']]],
  buoy: ['#ef4444', [['circle', {cx: 12, cy: 12, r: 8.8}, 'b'], ['circle', {cx: 12, cy: 12, r: 3.8}, 'l'], ['path', {d: 'M5.8 5.8l3.5 3.5M18.2 5.8l-3.5 3.5M5.8 18.2l3.5-3.5M18.2 18.2l-3.5-3.5'}, 'l']]],
  hands: ['#f59e0b', [['path', {d: 'M2.5 7.5l4-1.5 5 1.5 4-1.5 6 2v7l-3 1-5 4.5-6-5-5-1z'}, 'b'], ['path', {d: 'M11.5 7.5l-3 4c1 1.3 2.8 1 4-.5l1.5-1 5 5'}, 'l']]],
  tap: ['#f59e0b', [['path', {d: 'M9 12.5V5a1.7 1.7 0 0 1 3.4 0v6l4.6 1a2 2 0 0 1 1.5 2.3l-1 6.2H10l-4.5-5.5a1.6 1.6 0 0 1 2.3-2.1z'}, 'b'], ['path', {d: 'M5.5 6a5.5 5.5 0 0 1 1-2.5M16 6a5.5 5.5 0 0 0-1-2.5'}, 'l']]],
  target: ['#ef4444', [['circle', {cx: 12, cy: 12, r: 8.8}, 'b'], ['circle', {cx: 12, cy: 12, r: 4.8}, 'l'], ['circle', {cx: 12, cy: 12, r: 1.6}, 'f']]],
  pinch: ['#f59e0b', [['path', {d: 'M4 13c0-4 3-6.5 6.5-6.5L15 9l-2 2.5-3-1c-1 2 .5 3.5 3 3.5l3-1 1.5 3c-2 3-4 4.5-7 4.5-4 0-6.5-3-6.5-7.5z'}, 'b'], ['path', {d: 'M17.5 5.5l1.5-2M19 9.5l2.5-.500000000000001'}, 'l']]],
  bolt: ['#eab308', [['path', {d: 'M13.5 2.5L5 13.5h6l-1 8 9-11.5h-6.5z'}, 'b']]],
  turtle: ['#10b981', [['path', {d: 'M4 15c0-4.5 3-7.5 7-7.5s7 3 7 7.5z'}, 'b'], ['circle', {cx: 20, cy: 12.5, r: 2.2}, 'b'], ['path', {d: 'M6.5 15v3M15.5 15v3M4 15l-2 1M9 8.5l-1 6.5M13 8l1.5 7'}, 'l']]],
  rabbit: ['#64748b', [['path', {d: 'M10 11C7 7 6.5 3 8.5 3s3 3 3.5 7.5C12.5 6 13.5 3 15.5 3S17 7 14 11'}, 'b'], ['circle', {cx: 12, cy: 15.5, r: 5.5}, 'b'], ['circle', {cx: 10, cy: 14.5, r: 0.9}, 'f'], ['circle', {cx: 14, cy: 14.5, r: 0.9}, 'f'], ['path', {d: 'M11 18h2'}, 'l']]],
  zen: ['#8b5cf6', [['circle', {cx: 12, cy: 5.5, r: 2.8}, 'b'], ['path', {d: 'M12 10c-3 0-4 2-4.5 5L12 16l4.5-1c-.500000000000001-3-1.5-5-4.5-5z'}, 'b'], ['path', {d: 'M3.5 19.5c3-3 6-3.5 8.5-1 2.5-2.5 5.5-2 8.5 1zM7.5 13l-3.5 3M16.5 13l3.5 3'}, 'l']]],
  joker: ['#ef4444', [['rect', {x: 5, y: 3, width: 14, height: 18, rx: 2}, 'b'], ['path', {d: 'M12 7.5l3.5 4.5-3.5 4.5-3.5-4.5z'}, 'l'], ['circle', {cx: 7.8, cy: 6, r: 0.8}, 'f'], ['circle', {cx: 16.2, cy: 18, r: 0.8}, 'f']]],
  rocket: ['#3b82f6', [['path', {d: 'M12 2.5c4 3 5 8 3.5 14h-7C7 10.5 8 5.5 12 2.5z'}, 'b'], ['path', {d: 'M8.5 12.5L5 16v3.5l4-2M15.5 12.5L19 16v3.5l-4-2M12 18.5v3'}, 'l'], ['circle', {cx: 12, cy: 9, r: 1.8}, 'l']]],
  toolbox: ['#ef4444', [['rect', {x: 3, y: 8.5, width: 18, height: 12, rx: 2}, 'b'], ['path', {d: 'M8.5 8.5v-3a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v3M3 13.5h18M8 12v3M16 12v3'}, 'l']]],
  puzzle: ['#10b981', [['path', {d: 'M4 7h5a2.5 2.5 0 1 1 5 0h4v5a2.5 2.5 0 1 1 0 5v3.5H4v-4a2.5 2.5 0 1 0 0-5z'}, 'b']]],
  setsquare: ['#eab308', [['path', {d: 'M4 3.5v17h17z'}, 'b'], ['path', {d: 'M8 13v3.5h3.5zM4 8h2M4 12h2'}, 'l']]],
  flask: ['#14b8a6', [['path', {d: 'M9.5 3.5v6L4.5 18a1.7 1.7 0 0 0 1.5 2.5h12a1.7 1.7 0 0 0 1.5-2.5l-5-8.5v-6'}, 'b'], ['path', {d: 'M8 3.5h8M7 14h10'}, 'l'], ['circle', {cx: 10.5, cy: 17.5, r: 0.9}, 'f'], ['circle', {cx: 14, cy: 16, r: 0.9}, 'f']]],
  up: ['#3b82f6', [['path', {d: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15.5v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3'}, 'l']]],
  done: ['#16a34a', [['circle', {cx: 12, cy: 12, r: 8.8}, 'b'], ['path', {d: 'M7.5 12.3l3.2 3.2L16.7 9'}, 'l']]],
  nib: ['#6366f1', [['path', {d: 'M12 3l6 9-3 6.5H9L6 12z'}, 'b'], ['path', {d: 'M12 3v8M8.5 21h7'}, 'l'], ['circle', {cx: 12, cy: 12.5, r: 1.5}, 'l']]],
  restore: ['#64748b', [['rect', {x: 3.5, y: 9, width: 11.5, height: 11.5, rx: 1.5}, 'b'], ['path', {d: 'M9 9V5a1.5 1.5 0 0 1 1.5-1.5H19A1.5 1.5 0 0 1 20.5 5v8.5a1.5 1.5 0 0 1-1.5 1.5h-4'}, 'l']]],
  disc: ['#8b5cf6', [['circle', {cx: 12, cy: 12, r: 8.8}, 'b'], ['circle', {cx: 12, cy: 12, r: 2.5}, 'l'], ['path', {d: 'M6.5 11a5.8 5.8 0 0 1 4.5-4.5'}, 'l']]],
  review: ['#f59e0b', [['path', {d: 'M6 3h8l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19.5V4.5A1.5 1.5 0 0 1 6 3z'}, 'b'], ['path', {d: 'M12 9.5l1.3 2.7 3 .400000000000001-2.2 2.1.500000000000001 3L12 16.3l-2.6 1.4.500000000000001-3-2.2-2.1 3-.400000000000001z'}, 'l']]],
  marker: ['#ef4444', [['path', {d: 'M12 21.5s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11.5-6.5 11.5z'}, 'b'], ['circle', {cx: 12, cy: 10, r: 2.4}, 'l']]],
  noentry: ['#ef4444', [['circle', {cx: 12, cy: 12, r: 8.8}, 'b'], ['rect', {x: 6.5, y: 10.5, width: 11, height: 3, rx: 1}, 'l']]],
  funnel: ['#64748b', [['path', {d: 'M3.5 4.5h17L14 12.5v6l-4 2.5v-8.5z'}, 'b']]],
  snapshot: ['#0ea5e9', [['path', {d: 'M4 8h3l1.5-2h5l1.5 2h3.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8z'}, 'b'], ['circle', {cx: 11.5, cy: 13.8, r: 3.2}, 'l'], ['path', {d: 'M19.5 2.5v4M17.5 4.5h4'}, 'l']]],
};
/* ---- Qué emoji va con qué icono (sin el selector de variante FE0F, que se quita igual) ---- */
const GI_K = {'☰': 'menu', '🔍': 'search', '🔎': 'search', '⇅': 'sort', '🎚': 'sliders', '📁': 'folder', '🗂': 'folder', '🏷': 'tag', '📖': 'book', '⭐': 'star',
  '📅': 'cal', '🔖': 'bookmark', '🕘': 'clock', '⏱': 'clock', '⏳': 'clock', '🧠': 'brain', '📊': 'chart', '🕸': 'graph', '🗑': 'trash', '⚙': 'gear',
  'ℹ': 'info', '❓': 'help', '❔': 'help', '⬇': 'down', '⏬': 'dblDown', '🔄': 'sync', '💾': 'save', '📥': 'inbox', '📤': 'outbox', '📂': 'open', '📄': 'doc',
  '📑': 'doc', '📜': 'doc', '📰': 'doc', '📋': 'clipboard', '🔗': 'link', '🗃': 'cardbox', '🗄': 'cardbox', '🌐': 'globe', '📚': 'books', '▥': 'panel', '☑': 'check',
  '✅': 'check', '✎': 'pencil', '✏': 'pencil', '✍': 'pencil', '📝': 'memo', '🗒': 'memo', '📒': 'memo', '📌': 'pin', '➕': 'plus', '💡': 'bulb',
  '🖍': 'crayon', '💬': 'chat', '⚠': 'warn', '🖼': 'image', '🔒': 'lock', '🔓': 'unlock', '📘': 'bookc', '📕': 'bookc', '📎': 'clip', '🔤': 'abc', '🔠': 'ABC',
  '🌙': 'moon', '🧹': 'broom', '✂': 'scissors', '📏': 'ruler', '🔊': 'speaker', '☁': 'cloud', '⏸': 'pause', '⏹': 'stop', '⏮': 'prev', '⏭': 'next', '⏩': 'ffwd',
  '⌨': 'keyboard', '📲': 'phone', '📱': 'phone', '📦': 'box', '🚪': 'door', '🎨': 'palette', '🎓': 'cap', '📷': 'camera', '🚫': 'forbid', '☀': 'sun', '🔆': 'sun',
  '✨': 'sparkle', '🔑': 'key', '👁': 'eye', '🔵': 'dot', '🩺': 'stetho', '🪪': 'idcard', '✉': 'mail',
  '⚖': 'scale', '🤖': 'robot', '🗺': 'map', '🎤': 'mic', '🎬': 'clapper', '🗞': 'magazine', '🎧': 'phones', '🎙': 'studiomic', '🎛': 'knobs', '👤': 'person', '🏛': 'temple', '🧬': 'dupes', '🛟': 'buoy', '🤝': 'hands', '👆': 'tap', '🎯': 'target', '🤏': 'pinch', '⚡': 'bolt', '🐢': 'turtle', '🐇': 'rabbit', '🧘': 'zen', '🃏': 'joker', '🚀': 'rocket', '🧰': 'toolbox', '🧩': 'puzzle', '📐': 'setsquare', '🧪': 'flask', '⬆': 'up', '✔': 'done', '✒': 'nib', '🗗': 'restore', '💿': 'disc', '🧐': 'review', '📍': 'marker', '⛔': 'noentry', '⚲': 'funnel', '📸': 'snapshot',
  '©\uFE0F': 'copy'};   // «©» solo con FE0F (el botón Créditos): el © de un texto se queda
const GI_RE = new RegExp('(' + Object.keys(GI_K).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'gu');
const GI_SKIP = 'script,style,textarea,option,select,input,title,svg,[contenteditable],.textLayer,#epDoc,[translate="no"],.nogi';
const giAt = o => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
function giSym(n, st) {
  if (st === 'emoji') return `<symbol id="gi-${n}" viewBox="0 0 32 32">${GI_E[n]}</symbol>`;
  const [col, sh] = GI_L[n], soft = `color-mix(in srgb,${col} 82%,var(--gi-ink))`;
  if (st === 'color') {   // «Color»: cuerpo relleno de su color con borde más oscuro; los trazos sueltos, de su color (o del oscuro sobre un cuerpo)
    const dk = `color-mix(in srgb,${col} 62%,var(--gi-dk))`, ln = `color-mix(in srgb,${col} var(--gi-lp),#fff)`, hasB = sh.some(x => x[2] === 'b');
    const b = sh.map(([t, a, r, txt]) => r === 't' ? `<text ${giAt(a)} fill="currentColor" stroke="none">${txt}</text>` : r === 'f' ? `<${t} ${giAt(a)} fill="currentColor" stroke="none"/>`
      : r === 'b' ? `<${t} ${giAt(a)} style="fill:var(--gi-f,${col});stroke:var(--gi-c,${dk})"/>` : `<${t} ${giAt(a)} style="stroke:var(--gi-c,${hasB ? dk : ln})"/>`).join('');
    return `<symbol id="gi-${n}" viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--gi-c,${dk})">${b}</symbol>`;
  }
  const body = sh.map(([t, a, r, txt]) => {
    if (r === 't') return `<text ${giAt(a)} fill="currentColor" stroke="none">${txt}</text>`;
    if (r === 'f') return `<${t} ${giAt(a)} fill="currentColor" stroke="none"/>`;
    const fill = r !== 'b' ? '' : st === 'duo' ? ' style="fill:var(--pri);fill-opacity:.22"' : st === 'soft' ? ` style="fill:var(--gi-f,${col});fill-opacity:.2"` : '';
    return `<${t} ${giAt(a)}${fill}/>`;
  }).join('');
  return `<symbol id="gi-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${st === 'soft' ? ` style="color:var(--gi-c,${soft})"` : ''}>${body}</symbol>`;
}
function giSprite() {   // el <svg> con todos los dibujos del estilo elegido (se rehace al cambiar de estilo)
  const st = giStyle(); if (st === 'sys' || !document.body) return;
  let s = document.getElementById('giSprite');
  if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'giSprite'; s.setAttribute('aria-hidden', 'true'); s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; document.body.append(s); }
  if (s.dataset.st === st) return;
  s.dataset.st = st; s.innerHTML = `<defs>${GI_DEFS}</defs>` + Object.keys(GI_L).map(n => giSym(n, st)).join('');
}
function giNode(e) {   // el <svg> que sustituye a un emoji (guarda el emoji en data-e)
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'gi'); s.setAttribute('aria-hidden', 'true'); s.dataset.e = e;
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#gi-' + (GI_K[e] || GI_K[e.replace(/\uFE0F/g, '')])); s.append(u); return s;
}
function giText(t) {
  const v = t.data; GI_RE.lastIndex = 0; if (!GI_RE.test(v)) return;
  const p = t.parentElement; if (!p || p.closest(GI_SKIP)) return;
  const f = document.createDocumentFragment(); let i = 0; GI_RE.lastIndex = 0;
  for (const m of v.matchAll(GI_RE)) { if (m.index > i) f.append(v.slice(i, m.index)); f.append(giNode(m[0])); i = m.index + m[0].length; }
  if (i < v.length) f.append(v.slice(i)); t.replaceWith(f);
}
function giScan(root) {
  if (!root) return;
  if (root.nodeType === 3) return giText(root);
  if (root.nodeType !== 1 && root.nodeType !== 11 && root.nodeType !== 9) return;
  if (root.nodeType === 1 && root.closest(GI_SKIP)) return;
  const L = [], w = document.createTreeWalker(root, 4); for (let n = w.nextNode(); n; n = w.nextNode()) { GI_RE.lastIndex = 0; if (GI_RE.test(n.data)) L.push(n); }
  L.forEach(giText);
}
const GI_MO = new MutationObserver(R => {
  if (!document.getElementById('giSprite')) giSprite();
  for (const r of R) r.type === 'childList' ? r.addedNodes.forEach(giScan) : giText(r.target);
});
function giOn() { giSprite(); GI_MO.observe(document.documentElement, {childList: true, subtree: true, characterData: true}); if (document.body) giScan(document.body); }
function giSet(v) {   // Configuración → Apariencia → Iconos
  try { if (GI_STYLES[v]) localStorage.setItem(GI_KEY, v); } catch (e) {}
  GI_MO.disconnect(); if (giStyle() !== 'sys') giOn();
}
const giPreview = () => ['folder', 'tag', 'book', 'star', 'save', 'sync', 'trash', 'gear'].map(n => giStyle() === 'sys' ? Object.keys(GI_K).find(k => GI_K[k] === n) : `<svg class="gi" aria-hidden="true"><use href="#gi-${n}"/></svg>`).join(' ');
if (giStyle() !== 'sys') { giOn(); document.addEventListener('DOMContentLoaded', () => { giSprite(); giScan(document.body); }); }

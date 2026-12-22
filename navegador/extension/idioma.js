/* GPaper para el navegador: el idioma de la extensión (⚙ → Idioma de la extensión): 'auto' (el del navegador), 'es' o 'en'.
   El motor es el de la aplicación (js/i18n.js, que navegador/empaquetar.py copia aquí) y el diccionario, i18n-en.js.
   - La ventana y navegador/conectar.html se traducen solas, al vuelo.
   - El proceso de fondo y el botón de la página de Google Scholar no tienen esa traducción (y la página de otro no se toca): pasan sus textos por tx().
   La elección se guarda en storage.local.idioma; la ventana la copia en su localStorage, que es donde la lee js/i18n.js al arrancar. */
let extEn = isEn();
const uiEn = () => extEn, tx = s => extEn && I18N.D ? i18nTr(String(s ?? '')) : s;
const extAlmacen = (globalThis.browser ?? globalThis.chrome).storage, alCambiarIdioma = [];
const idiomaPon = v => { extEn = (v === 'es' || v === 'en' ? v : langSys()) === 'en'; };
const idiomaListo = extAlmacen.local.get('idioma').then(r => idiomaPon(r.idioma)).catch(() => {});   // lo que escribe el proceso de fondo espera a esto
extAlmacen.onChanged?.addListener((c, zona) => { if (zona !== 'local' || !c.idioma) return; idiomaPon(c.idioma.newValue); alCambiarIdioma.forEach(f => f()); });

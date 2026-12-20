# Informe: proyectos compartidos en GPapers, permisos de Google, cuentas y Cloudflare

Versiones v40.66 a v40.75 (diciembre de 2026).

---

## 1. Resumen

| Tema | Resultado |
|---|---|
| Compartir proyectos entre cuentas de Google | Funciona, en modo de pruebas (`#prueba1`). Un archivo JSON en el Drive normal de quien comparte; cada persona se une eligiéndolo una vez en el selector de Google (Picker). |
| Permisos de Google | Basta `drive.file` (no sensible). Se probó `drive.item` y estropeaba compartir y unirse: queda apagado. |
| Clave de API del Picker | Es pública por diseño, restringida a las webs de la app y a Google Picker API. La alerta de GitHub está cerrada como «Won't fix». |
| Varias cuentas de Google | Gmail↔Gmail y Workspace (UCM) funcionan. Con varias cuentas abiertas en el mismo navegador el Picker puede fallar: la solución segura es un perfil con una sola cuenta. |
| Bloqueos de LaLiga (Cloudflare) | gpaper.es se sirve ahora desde GitHub Pages, con el DNS en Cloudflare sin proxy. `sesion.gpaper.es` sigue en Cloudflare, con plan B automático. |

---

## 2. La idea: compartir un proyecto con otras cuentas de Google

### El punto de partida
- GPapers sincroniza cada proyecto en la **carpeta oculta de la app** en Google Drive (`drive.appdata`). Esa carpeta es privada de cada cuenta y **no se puede compartir**.
- Para compartir hay que usar el **Drive normal**. Había dos caminos:

| Camino | Permiso | Problema |
|---|---|---|
| Acceso a todo el Drive | `drive` (restringido) | Exige verificación de seguridad de Google (auditoría CASA, de pago) y la app vería todo el Drive del usuario. |
| Solo lo que crea la app o lo que el usuario elige | `drive.file` (no sensible) | La app no ve un archivo de otra persona hasta que la persona lo **elige** en el selector de Google (Picker). |

Se eligió **`drive.file` + Picker**: no requiere verificación extra y la app solo ve lo que debe.

### Ideas descartadas
- **Una carpeta compartida con un archivo por cambio o por persona**: con `drive.file`, los archivos nuevos que crea otra persona dentro de la carpeta no se ven sin volver a elegirlos en el Picker. Por eso **un proyecto compartido es un único archivo**.
- **Guardar todos los PDF en la carpeta compartida**: los PDF siguen siendo de cada persona, en su carpeta oculta. Solo se comparten los datos del proyecto.

---

## 3. Cómo se implementó (v40.66, `js/compartir.js`)

### El archivo compartido
- Al compartir, el proyecto pasa de la carpeta oculta a un archivo **`<nombre> (GPapers).json`** del Drive normal de quien lo comparte. Desde v40.74 va en **`GPapers/Proyectos compartidos/`**.
- En la lista de proyectos (y en el índice `gpapers-projects.json`, para los demás dispositivos) el proyecto lleva `sh` = id del archivo en Drive.
- **«Mi biblioteca»** (el primer proyecto) no cambia de sitio, porque las versiones antiguas de la app lo leen de la carpeta oculta. Se comparte **una copia** como proyecto nuevo, «Mi biblioteca (compartido)». Desde v40.74, si ya existe esa copia, se abre en lugar de crear otra.

### Invitar
- Ventana «Compartir»: correo, rol **«Puede editar»** (writer) o **«Solo lectura»** (reader), lista de quién tiene acceso y botón para quitarlo.
- Usa la API de permisos de Drive. Google envía el correo con un **enlace de invitación** `gpaper.es/#gpshare=<id>`.

### Unirse
- Al abrir el enlace (o ▾ → «📥 Unirse a un proyecto compartido…») se abre el **Picker** con ese archivo ya marcado. Al elegirlo, Google da a la app acceso a ese archivo para esa cuenta, y el proyecto aparece en la lista de todos sus dispositivos.
- Los ids que llegan por el enlace se validan, para que un enlace manipulado no pueda colar nada.

### Sincronización sin perder cambios
Es la misma vuelta de sincronización de siempre, con la fusión a tres bandas. Solo cambia de dónde vienen y adónde van los datos:
- Cada escritura lleva **`rev`** (su identificador) y **`hist`** (las anteriores). Cada dispositivo recuerda las últimas versiones que sincronizó.
- Si dos personas escriben a la vez y la segunda pisa a la primera, la primera detecta que su `rev` no está en la historia y **fusiona contra la versión de la que partieron las dos**. No se pierde nada.
- Justo antes de escribir se comprueba que el archivo no ha cambiado desde que se leyó; si cambió, se repite la vuelta.
- Cambiar el nombre del proyecto lo cambia para todos y también renombra el archivo en Drive.

### Lo que no se comparte
- Estadísticas de lectura, bandeja de PDF y ajustes personales. Solo viajan los tipos y estilos propios que usan los papers.
- Los PDF enlazados siguen siendo de cada persona.

### Roles, salir y borrar
- **Solo lectura**: se reciben los cambios y no se sube nada; si se cambia algo, lo sustituye lo del archivo, con aviso.
- Quien se unió puede **salir**; quien lo creó lo **borra**, junto con su archivo.
- Si el archivo desaparece o te quitan el acceso, la app avisa y puedes quedarte con una **copia personal**.

### Modo de pruebas
- Todo esto solo aparece tras abrir una vez **`gpaper.es/#prueba1`**; `#sinprueba` lo quita. También se activa al abrir un enlace de invitación o si ya tienes un proyecto compartido.
- Sin eso, la app no cambia para nadie.

### Orden en Drive y archivos repetidos (v40.74)
```
GPapers/
├── Proyectos compartidos/   ← los «… (GPapers).json» que compartes
├── Mi biblioteca/           ← sus PDF y EPUB anotados, su .bib y sus capturas
├── Tesis/                   ← ídem, una carpeta por proyecto
└── Registro de consultas web.txt
```
- Lo que estaba suelto en «GPapers» se mueve a su subcarpeta la primera vez que la app lo toca. Lo que el usuario movió a otra carpeta no se toca.
- Nuevo **▾ → «Archivos compartidos sin usar…»**: lista tus archivos compartidos que ya no son de ningún proyecto de tu lista, con quién está compartido cada uno y botón «Borrar».
- **No se borran solos**, porque Google no dice si alguien se ha unido a un archivo.

### Pruebas
- **`pruebas/prueba_compartir.py`** (52 comprobaciones). Usa un Google Drive simulado con tres cuentas y cubre:
  - compartir, invitar y unirse, también con Google tardando en dar acceso;
  - dos escrituras a la vez, solo lectura y cambio de nombre;
  - salir, quitar el acceso y la copia personal;
  - subcarpetas, mover lo antiguo, no repetir la copia, la lista de archivos sin usar y el borrado;
  - un enlace manipulado.
- **`pruebas/prueba_permiso_item.py`** (31 comprobaciones): cuándo se pide `drive.item` y qué pasa cuando falla.

---

## 4. Permisos de Google y la clave de API

### Google Cloud
- Se creó una **clave de API para el Picker** (`AIzaSyBVA-…`) y se usa el número del proyecto de Google Cloud como `appId` del Picker.
- Restricciones de la clave:
  - **Sitios web**: `https://gpaper.es/*`, `https://www.gpaper.es/*` y `https://rmalump.github.io/*`.
  - **API**: solo Google Picker API.
- **Es pública por diseño.** El Picker la necesita en el navegador y no da acceso a datos de nadie: para eso hace falta además el permiso OAuth de cada usuario.
- **Alerta de GitHub «Secret scanning – Google API Key»**: es esperable. Se cierra como *Won't fix*, porque es una clave de navegador restringida.
- Lo que **nunca** debe ir al repositorio: el *client secret* de OAuth (está solo en el servidor de sesión), claves de cuentas de servicio y tokens de acceso.
  - Durante las pruebas se pegó en el chat una URL del Picker que contenía un token OAuth en vivo (`oauth_token=ya29…`). No se usó; lo prudente es revocar el acceso de GPapers en la cuenta de Google y volver a conectar.

### El intento con `drive.item` (v40.67 → v40.72)
- **La idea**: `drive.item` (no sensible, poco documentado) podía facilitar el acceso a lo elegido en el Picker.
- **v40.67**: se activó solo con `#prueba1`.
  - Si Google lo rechazaba (`invalid_scope`), la app volvía a pedir el permiso una vez sin él.
  - Se cambió también el **servidor de sesión** (RMalumP/SupuestosC1 → `servidor/worker.mjs`, PR RMalumP/SupuestosC1#63) para aceptar ese permiso, y se volvió a desplegar en Cloudflare.
- **Lo que pasó**:
  - Al compartir: `drive 400 · badRequest` en el paso «carpeta» (buscar la carpeta «GPapers»).
  - Al unirse: 404, porque Google no daba acceso al archivo elegido.
  - Sin `drive.item`, todo funcionaba.
- **Para diagnosticarlo**:
  - v40.69: los errores muestran el motivo que da Google (`syHttpErr`).
  - v40.70: el aviso dice en qué paso falla compartir (acceso, carpeta, archivo o guardar), y `#sinitem` apaga el permiso.
- **v40.72**: `drive.item` **apagado por defecto**; solo se pide con `#conitem`.
  - Además, la ventana de Google ya no arrastra permisos dados antes (`include_granted_scopes: false`).
  - Con el servidor de sesión, el permiso duradero conserva lo que se dio. Quien ya hubiera dado `drive.item` debe quitar GPapers en *Cuenta de Google → Seguridad → Conexiones con terceros* y volver a conectar.

---

## 5. Problemas al unirse y las cuentas de Google

| Problema | Causa | Solución |
|---|---|---|
| «No tienes acceso a ese archivo» justo después de elegirlo en el Picker | Google tarda unos segundos en dar acceso a la app, y mientras responde que el archivo no existe | **v40.68**: reintentos (unos 9 s) con el aviso «Esperando a que Google dé acceso…». Si aun así falla, el aviso dice con qué cuenta está conectada la app. |
| Picker: «La clave de desarrollador de la API no es válida» / «Accede a tu cuenta de Google» | El Picker necesita las cookies de sesión de Google del navegador. Falla en **incógnito** y con la **protección contra rastreo de Firefox**. | Usar una ventana normal; en Firefox, desactivar la protección para gpaper.es. La ventana «Unirse» lo explica. |
| Con **varias cuentas de Google** abiertas en el navegador, el Picker usa otra cuenta (aunque la de la app sea la principal) | El Picker no sabe con qué cuenta está conectada la app | **v40.73**: se le indica la cuenta de la app (`setAuthUser`, si existe). Lo seguro sigue siendo **un perfil del navegador con una sola cuenta**, o una sesión nueva. |
| Archivos repetidos «Mi biblioteca (compartido)» | Compartir «Mi biblioteca» varias veces creaba una copia nueva cada vez | **v40.74**: abre la copia que ya existe, más la lista «Archivos compartidos sin usar» para borrar las sobrantes. |

### Resultados de las pruebas reales
- **Gmail ↔ Gmail**: funciona.
- **Cuenta Workspace (UCM)**: la sincronización con Drive funciona, y unirse funciona en un perfil con solo esa cuenta.
- **UCM → Gmail**: falló en un navegador con varias cuentas y **funcionó desde una sesión nueva**.
- **Entre cuentas de la misma organización Workspace** también debería funcionar, salvo que el administrador de la organización limite compartir hacia fuera o el uso de apps de terceros.

---

## 6. Cloudflare y los bloqueos de LaLiga

### Diagnóstico
- **Síntomas**:
  - gpaper.es seguía mostrando la v40.64 (incluso en incógnito no cargaba), mientras `rmalump.github.io/GPapers` tenía la última versión.
  - Error `ERR_CONNECTION_TIMED_OUT`; con **datos móviles** sí cargaba.
- **Causa**: durante los partidos de LaLiga, varios operadores españoles (Movistar, Vodafone, Orange, MásMóvil, DIGI) **bloquean IP compartidas de Cloudflare** (p. ej. 188.114.96.x / 97.x), por orden judicial contra la piratería.
  - gpaper.es (Worker «gpapers») y `sesion.gpaper.es` usaban esas IP.
  - El *service worker* servía la versión antigua guardada en caché.
- **Comprobación**: hayahora.futbol marcaba «bloqueado».
- El panel «Deployments» de Cloudflare mostraba datos raros («0 %»), pero no tenía nada que ver con el problema.

### Solución (v40.75)
gpaper.es se sirve ahora desde **GitHub Pages**, que no usa IP de Cloudflare. El DNS sigue en Cloudflare, pero **sin proxy**.

Pasos hechos:
1. **Cloudflare → Workers & Pages → gpapers → Domains**: quitados los dominios `gpaper.es` y `www.gpaper.es` del Worker.
2. **Cloudflare → DNS**, todo en **«DNS only» (nube gris)**:
   - `A gpaper.es` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME www` → `rmalump.github.io`
   - Sin tocar los registros del correo (imap, mx, pop3, smtp, webmail, MX, TXT) ni `sesion`.
3. **GitHub → GPapers → Settings → Pages → Custom domain** = `gpaper.es`, y después **Enforce HTTPS**.
4. **En el repositorio**:
   - `.nojekyll`, para que GitHub publique `.well-known/assetlinks.json` (verificación de la app Android).
   - README actualizado.
   - Quitado el aviso «GPaper se ha mudado a gpaper.es». «Llevar mis datos a gpaper.es» queda en Configuración → Datos, solo en la dirección antigua.

### Por qué el DNS sigue en Cloudflare y no en Hostalia
- El bloqueo afecta a las **IP del proxy** de Cloudflare, no a su servicio de DNS. Con la nube gris, Cloudflare solo responde «gpaper.es está en 185.199.x» y el tráfico va directo a GitHub, igual que si respondiera Hostalia.
- Pasar el DNS a Hostalia obligaría a rehacer todos los registros, y **`sesion.gpaper.es` dejaría de funcionar**: un Worker de Cloudflare solo puede tener dominio propio si el DNS está en Cloudflare.
- Desde que gpaper.es se activó en GitHub Pages, `rmalump.github.io/GPapers` redirige a gpaper.es.

### Lo que sigue en Cloudflare
- **`sesion.gpaper.es`** (servidor de sesión, Worker `supuestosc1-sesion`) puede seguir bloqueado durante los partidos.
- La app tiene **plan B**: si el servidor no responde, usa la ventana de Google de antes (acceso de una hora) y vuelve a probar cada 5 minutos. Drive sigue sincronizando, pero en ese rato hay que volver a dar permiso cada hora.

---

## 7. Pendiente y riesgos

- **Comprobar en el próximo partido** que gpaper.es abre con la wifi de casa mientras hayahora.futbol marca bloqueo.
- **Servidor de sesión fuera de Cloudflare** (opcional): por ejemplo en Google Cloud Run, para que tampoco le afecten los bloqueos.
- **Varias cuentas en el mismo navegador**: `setAuthUser` no está documentado por Google. Si vuelve a fallar, usar un perfil con una sola cuenta.
- **Volver a probar UCM → Gmail** en un perfil limpio, para confirmar que solo fallaba por tener varias cuentas.
- **Cambiar el nombre de un proyecto**: lo nuevo va a una subcarpeta con el nombre nuevo; lo ya subido se queda en la del nombre anterior.
- **Compartir sigue en modo de pruebas** (`#prueba1`). Falta decidir cuándo abrirlo a todos.

---

## 8. Versiones y PR

| Versión | Cambio | PR |
|---|---|---|
| v40.66–v40.67 | Proyectos compartidos; `drive.item` en pruebas | RMalumP/GPapers#147 |
| — | Servidor de sesión acepta `drive.item` | RMalumP/SupuestosC1#63 |
| v40.68 | Reintentos al unirse si Google tarda en dar acceso | RMalumP/GPapers#148 |
| v40.69 | Los errores de Drive dicen el motivo | RMalumP/GPapers#149 |
| v40.70 | `#sinitem` y el paso en el error de compartir | RMalumP/GPapers#150 |
| v40.72 | `drive.item` apagado por defecto | RMalumP/GPapers#153 |
| v40.73 | El Picker usa la cuenta de la app con varias cuentas abiertas | RMalumP/GPapers#154 |
| v40.74 | Carpeta «GPapers» ordenada, sin copias repetidas, archivos sin usar | RMalumP/GPapers#155 |
| v40.75 | Sin aviso de mudanza; gpaper.es en GitHub Pages | RMalumP/GPapers#156 |

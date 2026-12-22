#!/usr/bin/env python3
"""GPaper para el navegador: hace los archivos instalables a partir de la carpeta extension/.

  python3 navegador/empaquetar.py [--clave gpapers-extension.pem] [--salida dist]

Saca, en la carpeta de salida:
  gpapers-chrome.zip    Chrome, Chromium, Edge, Brave, Opera: «Cargar descomprimida» (o subir a la Chrome Web Store)
  gpapers-chrome.crx    lo mismo, firmado con la clave (solo si se da --clave); Chrome solo lo instala con una política de empresa
  gpapers-chrome-crx.zip  el .crx dentro de un .zip (es el que se descarga desde Instalar)
  gpapers-firefox.xpi   Firefox (se sube tal cual a addons.mozilla.org para firmarlo e instalarlo de forma permanente)
La clave privada no va en el repositorio: con la misma clave el identificador de la extensión no cambia (ver LEEME.md).
"""
import argparse, base64, hashlib, io, json, pathlib, struct, zipfile

AQUI = pathlib.Path(__file__).resolve().parent
EXT = AQUI / 'extension'
VERSION = '1.10.0'
SCHOLAR = ['com', 'es', 'co.uk', 'de', 'fr', 'it', 'pt', 'nl', 'be', 'ch', 'at', 'ca', 'com.mx', 'com.ar', 'cl', 'com.co', 'com.pe', 'com.br', 'com.au', 'co.in', 'co.jp']
GECKO_ID = 'gpapers@rmalump.github.io'


# los textos que enseña el navegador (la ficha de la extensión y sus atajos) siguen el idioma del navegador; en los que no están, inglés
TEXTOS_ES = {'nombre': 'GPaper para el navegador', 'descripcion': 'Guarda en tu biblioteca de GPaper el paper de la página (datos, DOI y PDF) y busca en Google Scholar.',
             'abrir': 'Abrir GPaper', 'guardar': 'Guardar esta página en GPaper (sin abrir la ventana)'}
TEXTOS_EN = {'nombre': 'GPaper for your browser', 'descripcion': 'Save the paper on this page (details, DOI and PDF) to your GPaper library, and search Google Scholar.',
             'abrir': 'Open GPaper', 'guardar': 'Save this page to GPaper (without opening the window)'}
LOCALES = {'en': TEXTOS_EN, 'es': TEXTOS_ES, 'ca': TEXTOS_ES, 'gl': TEXTOS_ES, 'eu': TEXTOS_ES}   # los mismos que js/i18n.js cuenta como español


def manifiesto(destino, clave_publica):
    m = {
        'manifest_version': 3,
        'name': '__MSG_nombre__',
        'default_locale': 'en',
        'short_name': 'GPaper',
        'version': VERSION,
        'description': '__MSG_descripcion__',
        'icons': {s: f'iconos/icono-{s}.png' for s in ('16', '32', '48', '128')},
        'action': {'default_popup': 'popup.html', 'default_title': 'GPaper', 'default_icon': {s: f'iconos/icono-{s}.png' for s in ('16', '32')}},
        'permissions': ['activeTab', 'scripting', 'storage', 'unlimitedStorage', 'contextMenus', 'identity'],   # unlimitedStorage: sin Drive, lo guardado espera aquí con sus PDF y el navegador no debe borrarlo
        'host_permissions': ['<all_urls>'],
        'content_scripts': [
            {'matches': ['http://*/*', 'https://*/*'], 'js': ['leer.js'], 'run_at': 'document_idle'},
            # las dos direcciones de GPaper: gpaper.es (Cloudflare Pages, sin «.html» en las direcciones) y la antigua de GitHub
            {'matches': ['https://gpaper.es/navegador/conectar*', 'https://rmalump.github.io/GPapers/navegador/conectar.html*'], 'js': ['puente.js'], 'run_at': 'document_idle'},
            {'matches': ['https://gpaper.es/*', 'https://rmalump.github.io/GPapers/*'], 'exclude_matches': ['https://gpaper.es/navegador/*', 'https://rmalump.github.io/GPapers/navegador/*'], 'js': ['app-puente.js'], 'run_at': 'document_idle'},
            # GPaper en este ordenador (v1.8): abierto desde un archivo o desde localhost. El puente solo entrega si has aceptado esa dirección en la ventana
            {'matches': ['http://localhost/*', 'http://127.0.0.1/*', 'file:///*'], 'js': ['app-puente.js'], 'run_at': 'document_idle'},
            {'matches': [f'https://scholar.google.{d}/scholar*' for d in SCHOLAR], 'js': ['i18n.js', 'i18n-en.js', 'idioma.js', 'scholar.js', 'scholar-pagina.js'], 'run_at': 'document_idle'},
        ],
        'commands': {'_execute_action': {'suggested_key': {'default': 'Alt+Shift+G'}, 'description': '__MSG_abrir__'}, 'guardar-pagina': {'suggested_key': {'default': 'Alt+Shift+S'}, 'description': '__MSG_guardar__'}},
        'homepage_url': 'https://github.com/rmalump/gpapers/tree/main/navegador',
    }
    if destino == 'chrome':
        m['background'] = {'service_worker': 'fondo.js'}
        m['minimum_chrome_version'] = '116'
        if clave_publica: m['key'] = clave_publica   # identificador fijo (y la dirección para Google Cloud no cambia)
    else:
        m['background'] = {'scripts': ['i18n.js', 'i18n-en.js', 'idioma.js', 'comun.js', 'motor.js', 'captura.js', 'fondo.js']}
        m['browser_specific_settings'] = {'gecko': {'id': GECKO_ID, 'strict_min_version': '121.0', 'data_collection_permissions': {'required': ['none']}}}
    return m


# v1.8: el motor de citas de GPaper (js/), tal cual, dentro de una función: las citas de la extensión salen idénticas a las de la aplicación
MOTOR = ['modelo', 'citas', 'visor-citas', 'bib', 'importar', 'citar']


def motor():
    js = AQUI.parent / 'js'
    def una(f, ini):   # una constante de una sola línea de un archivo que no hace falta entero
        return next(l for l in (js / f).read_text(encoding='utf-8').splitlines() if l.startswith(ini))
    partes = [(js / f'{n}.js').read_text(encoding='utf-8').replace("'use strict';", '', 1) for n in MOTOR]
    partes += [una('lista.js', 'const CSL_PUB ='), una('lista.js', 'const ex ='), una('notas.js', 'const mainSty ='), una('visor-herramientas.js', 'const vxIsRef =')]
    return (AQUI / 'motor.plantilla.js').read_text(encoding='utf-8').replace('/*MOTOR*/', '\n;\n'.join(partes))


def i18n():   # el motor de traducción de GPaper, tal cual (el diccionario de la extensión es extension/i18n-en.js)
    return (AQUI.parent / 'js' / 'i18n.js').read_text(encoding='utf-8')


def zipea(destino, clave_publica):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps(manifiesto(destino, clave_publica), ensure_ascii=False, indent=2))
        z.writestr('motor.js', motor())
        z.write(AQUI.parent / 'js' / 'iconos.js', 'iconos.js')   # los iconos propios, los mismos que la app
        z.writestr('i18n.js', i18n())
        for l, T in LOCALES.items():
            z.writestr(f'_locales/{l}/messages.json', json.dumps({k: {'message': v} for k, v in T.items()}, ensure_ascii=False, indent=2))
        for f in sorted(EXT.rglob('*')):
            if f.is_file() and f.name != 'manifest.json' and not f.name.startswith('.'):
                z.write(f, f.relative_to(EXT).as_posix())
    return b.getvalue()


def pb(campo, datos):   # un campo «bytes» de protobuf
    def varint(n):
        o = b''
        while True:
            x = n & 0x7f; n >>= 7
            if n: o += bytes([x | 0x80])
            else: return o + bytes([x])
    return varint(campo << 3 | 2) + varint(len(datos)) + datos


def crx3(zip_bytes, pem):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    k = serialization.load_pem_private_key(pem, None)
    pub = k.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    crx_id = hashlib.sha256(pub).digest()[:16]
    signed = pb(1, crx_id)
    firma = k.sign(b'CRX3 SignedData\x00' + struct.pack('<I', len(signed)) + signed + zip_bytes, padding.PKCS1v15(), hashes.SHA256())
    cab = pb(2, pb(1, pub) + pb(2, firma)) + pb(10000, signed)
    return b'Cr24' + struct.pack('<II', 3, len(cab)) + cab + zip_bytes


def ident(pub_der):
    return ''.join(chr(ord('a') + int(c, 16)) for c in hashlib.sha256(pub_der).hexdigest()[:32])


def main():
    a = argparse.ArgumentParser(); a.add_argument('--clave'); a.add_argument('--salida', default=str(AQUI / 'dist')); o = a.parse_args()
    sal = pathlib.Path(o.salida); sal.mkdir(parents=True, exist_ok=True)
    pubf = AQUI / 'clave-publica.txt'; clave_publica = pubf.read_text().strip() if pubf.exists() else ''
    pem = pathlib.Path(o.clave).read_bytes() if o.clave else None
    if pem:
        from cryptography.hazmat.primitives import serialization
        der = serialization.load_pem_private_key(pem, None).public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        if clave_publica and base64.b64decode(clave_publica) != der: raise SystemExit('La clave no es la de clave-publica.txt: el identificador cambiaría.')
        clave_publica = base64.b64encode(der).decode()
    ch = zipea('chrome', clave_publica); ff = zipea('firefox', '')
    (sal / 'gpapers-chrome.zip').write_bytes(ch)
    (sal / 'gpapers-firefox.xpi').write_bytes(ff)
    if pem:
        crx = crx3(ch, pem); (sal / 'gpapers-chrome.crx').write_bytes(crx)
        b = io.BytesIO()   # el .crx dentro de un .zip: los navegadores bloquean a veces la descarga directa de un .crx
        with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z: z.writestr('gpapers-chrome.crx', crx)
        (sal / 'gpapers-chrome-crx.zip').write_bytes(b.getvalue())
    if clave_publica: print('Identificador en Chrome:', ident(base64.b64decode(clave_publica)))
    print('Hecho en', sal, '·', ', '.join(sorted(p.name for p in sal.iterdir())))


if __name__ == '__main__':
    main()

// Escribe en sw.js la huella (SHA-256, 8 cifras) de cada archivo de FILES, para que una versión nueva solo descargue lo que ha cambiado.
// Uso: node .github/scripts/sw-huellas.js [carpeta]   ·   node .github/scripts/sw-huellas.js [carpeta] --check (no escribe: falla si no están al día)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const args = process.argv.slice(2), check = args.includes('--check'), dir = args.find(a => a !== '--check') || '.';
const swp = path.join(dir, 'sw.js'), sw = fs.readFileSync(swp, 'utf8');
const files = JSON.parse((sw.match(/FILES = (\[[^\]]*\])/) || [, '[]'])[1].replace(/'/g, '"')).filter(f => f !== './');
const H = Object.fromEntries(files.filter(f => fs.existsSync(path.join(dir, f))).map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 8)]));
const line = 'const H = ' + JSON.stringify(H).replace(/"/g, "'").replace(/,/g, ', ').replace(/':'/g, "': '") + ';';
const out = sw.replace(/^const H = \{.*\};$/m, line);
if (!/^const H = \{/m.test(sw)) { console.error('sw.js no tiene la línea «const H = {…};»'); process.exit(1); }
if (check) { if (out !== sw) { console.error('Las huellas de sw.js no están al día: node .github/scripts/sw-huellas.js'); process.exit(1); } console.log('Huellas de sw.js al día'); }
else { fs.writeFileSync(swp, out); console.log(`Huellas de ${Object.keys(H).length} archivos escritas en sw.js`); }

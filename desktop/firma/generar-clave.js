#!/usr/bin/env node
// Genera el par de claves de firma de las actualizaciones de EndoInforme (se hace UNA sola vez, en el PC de Lucho).
//   node desktop/firma/generar-clave.js
// - Escribe la clave PÚBLICA en desktop/src-tauri/clave-publica.txt (va en el código: haz commit de ese archivo).
// - Guarda la clave PRIVADA en un archivo FUERA del repositorio (tu carpeta personal) para que la pegues como
//   secreto ENDO_SIGN_KEY en GitHub. Nunca la subas al repositorio ni la mandes por correo o chat.
// Si clave-publica.txt ya tiene una clave, no hace nada (cambiarla deja sin actualización automática a todas las
// apps ya instaladas). Para cambiarla igual: node desktop/firma/generar-clave.js --cambiar
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const PUB_FILE = path.join(__dirname, '..', 'src-tauri', 'clave-publica.txt');
const MARCADOR = 'PEGAR_AQUI_LA_CLAVE_PUBLICA';
const salida = process.env.ENDO_KEY_OUT || path.join(os.homedir(), 'EndoInforme-clave-privada-NO-COMPARTIR.txt');

const actual = fs.existsSync(PUB_FILE) ? fs.readFileSync(PUB_FILE, 'utf8').trim() : MARCADOR;
if (actual !== MARCADOR && process.argv.indexOf('--cambiar') < 0) {
  console.error('clave-publica.txt ya tiene una clave (' + actual.slice(0, 16) + '…). No se generó otra.\n' +
    'Si de verdad perdiste la clave privada o se filtró, usa --cambiar: las apps ya instaladas no podrán actualizarse solas\n' +
    'a versiones firmadas con la clave nueva (tendrán que instalar esa versión a mano una vez).');
  process.exit(1);
}
if (fs.existsSync(salida)) { console.error('Ya existe ' + salida + ': muévelo o bórralo antes (no se sobrescribe una clave privada).'); process.exit(1); }

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
const priv = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('hex');
const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');

fs.writeFileSync(salida,
  '# Clave PRIVADA de firma de EndoInforme. NO la compartas, NO la subas a GitHub como archivo.\n' +
  '# Pégala (solo la línea de 64 caracteres de abajo) como secreto ENDO_SIGN_KEY en GitHub y guarda este archivo\n' +
  '# en un lugar seguro (por ejemplo un pendrive guardado o tu gestor de contraseñas). Luego puedes borrarlo del PC.\n' +
  priv + '\n', { mode: 0o600 });
fs.writeFileSync(PUB_FILE, pub + '\n');

console.log('Listo.\n');
console.log('1) Clave PÚBLICA escrita en: ' + path.relative(process.cwd(), PUB_FILE) + '  (' + pub.slice(0, 16) + '…)  → haz commit de ese archivo.');
console.log('2) Clave PRIVADA guardada en: ' + salida);
console.log('   Ábrelo, copia la línea de 64 caracteres y pégala en GitHub → Settings → Secrets and variables → Actions →');
console.log('   New repository secret, con el nombre ENDO_SIGN_KEY.');

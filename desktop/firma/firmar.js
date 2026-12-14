#!/usr/bin/env node
// Firma de los instaladores de EndoInforme (ed25519, sin dependencias: solo Node 18+).
// La app de escritorio (desktop/src-tauri/src/firma.rs) solo instala una actualización si su .sig calza con la
// clave pública compilada (desktop/src-tauri/clave-publica.txt).
//
// Mensaje firmado (idéntico en firma.rs):  "EndoInforme-actualizacion-v1\n<nombre del archivo>\n<sha256 hex>\n"
// .sig = firma ed25519 (64 bytes) en hexadecimal + "\n"
//
// Uso:
//   ENDO_SIGN_KEY=<privada hex> node desktop/firma/firmar.js comprobar           ¿la privada corresponde a la pública del código?
//   ENDO_SIGN_KEY=<privada hex> node desktop/firma/firmar.js firmar <archivos…>  escribe <archivo>.sig junto a cada uno
//   node desktop/firma/firmar.js verificar <archivo> [<clave pública hex>]          comprueba <archivo>.sig (como la app)
//   node desktop/firma/firmar.js buscar <carpeta>                                    lista los .exe/.dmg de bundle/ (para el workflow)
// ENDO_SIGN_KEY: los 32 bytes de la clave privada en hexadecimal (64 caracteres), tal como los escribe generar-clave.js.
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');

const ENCABEZADO = 'EndoInforme-actualizacion-v1';
const MARCADOR = 'PEGAR_AQUI_LA_CLAVE_PUBLICA';
const PUB_FILE = path.join(__dirname, '..', 'src-tauri', 'clave-publica.txt');
const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex'); // prefijo DER de una clave privada ed25519
const SPKI = Buffer.from('302a300506032b6570032100', 'hex'); // prefijo DER de una clave pública ed25519

function fallar(m) { console.error('ERROR: ' + m); process.exit(1); }
const esHex = (s, n) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/i.test(s);
function privada() {
  const k = String(process.env.ENDO_SIGN_KEY || '').trim();
  if (!k) fallar('falta el secreto ENDO_SIGN_KEY (GitHub → Settings → Secrets and variables → Actions). Ver desktop/firma/LEEME.md');
  if (!esHex(k, 64)) fallar('ENDO_SIGN_KEY debe tener 64 caracteres hexadecimales (0-9, a-f). Cópialo de nuevo desde el archivo que creó generar-clave.js.');
  return crypto.createPrivateKey({ key: Buffer.concat([PKCS8, Buffer.from(k, 'hex')]), format: 'der', type: 'pkcs8' });
}
const pubHexDe = (priv) => crypto.createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
function pubCodigo() { return fs.readFileSync(PUB_FILE, 'utf8').trim(); }
const mensaje = (nombre, sha) => Buffer.from(ENCABEZADO + '\n' + nombre + '\n' + sha + '\n', 'utf8');
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function comprobar(priv) {
  const pc = pubCodigo();
  if (pc === MARCADOR || !esHex(pc, 64)) fallar('desktop/src-tauri/clave-publica.txt todavía no tiene la clave pública (dice «' + pc.slice(0, 40) + '»). Corre: node desktop/firma/generar-clave.js y haz commit. Ver desktop/firma/LEEME.md');
  const pp = pubHexDe(priv);
  if (pp !== pc.toLowerCase()) fallar('el secreto ENDO_SIGN_KEY NO corresponde a la clave pública de clave-publica.txt. Las apps instaladas rechazarían la actualización. Revisa que copiaste la clave privada correcta.');
  console.log('Clave de firma OK (pública ' + pp.slice(0, 16) + '…)');
}

function firmar(files) {
  const priv = privada(); comprobar(priv);
  if (!files.length) fallar('no hay archivos para firmar');
  files.forEach(function (f) {
    const nombre = path.basename(f), sha = sha256(f);
    const sig = crypto.sign(null, mensaje(nombre, sha), priv).toString('hex');
    fs.writeFileSync(f + '.sig', sig + '\n');
    console.log('Firmado ' + nombre + ' (sha256 ' + sha.slice(0, 16) + '…) → ' + nombre + '.sig');
  });
}

function verificar(f, pub) {
  pub = String(pub || pubCodigo()).trim();
  if (!esHex(pub, 64)) fallar('clave pública inválida o sin configurar');
  const nombre = path.basename(f);
  if (!fs.existsSync(f + '.sig')) { console.log('RECHAZADO: falta ' + nombre + '.sig'); process.exit(1); }
  const linea = fs.readFileSync(f + '.sig', 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l[0] !== '#')[0] || '';
  if (!esHex(linea, 128)) { console.log('RECHAZADO: .sig con formato inválido'); process.exit(1); }
  const key = crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(pub, 'hex')]), format: 'der', type: 'spki' });
  const ok = crypto.verify(null, mensaje(nombre, sha256(f)), key, Buffer.from(linea, 'hex'));
  console.log((ok ? 'FIRMA VÁLIDA: ' : 'RECHAZADO: la firma no calza: ') + nombre);
  if (!ok) process.exit(1);
}

// .exe (NSIS) y .dmg que dejó tauri build en <carpeta>/**/bundle/{nsis,dmg}/
function buscar(dir) {
  const out = [];
  (function walk(d, depth) {
    if (depth > 6 || !fs.existsSync(d)) return;
    fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (/[\\/]bundle[\\/](nsis|dmg)[\\/][^\\/]+\.(exe|dmg)$/i.test(p)) out.push(p);
    });
  })(dir, 0);
  return out;
}

// Modo transición (solo mientras no exista la clave): clave-publica.txt con el marcador Y sin secreto ENDO_SIGN_KEY.
// La app compilada así acepta la actualización verificando solo el SHA-256 del release (firma.rs sin_clave()).
// En cuanto se pega la clave pública o se crea el secreto, cualquier descalce vuelve a fallar.
function transicion() { return pubCodigo() === MARCADOR && !String(process.env.ENDO_SIGN_KEY || '').trim(); }

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'modo') console.log(transicion() ? 'transicion' : 'firmar');
else if (cmd === 'comprobar' && transicion()) console.log('::warning::Sin clave de firma todavía (clave-publica.txt con el marcador y sin secreto ENDO_SIGN_KEY): esta versión se publica SIN .sig. Ver desktop/firma/LEEME.md');
else if (cmd === 'comprobar') comprobar(privada());
else if (cmd === 'firmar') firmar(args);
else if (cmd === 'verificar') verificar(args[0], args[1]);
else if (cmd === 'buscar') { const l = buscar(args[0] || '.'); if (!l.length) fallar('no se encontraron instaladores en ' + (args[0] || '.')); console.log(l.join('\n')); }
else { console.error('uso: firmar.js comprobar | firmar <archivos…> | verificar <archivo> [<pública>] | buscar <carpeta>'); process.exit(2); }

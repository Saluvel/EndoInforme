// node tools/vivo-tabla.js → assets/vivo1.json: la lista de palabras del código «Informe vivo» (features/vivo.js).
// REGLA: la lista es para siempre. Un papel impreso hoy debe leerse en diez años, así que este programa solo AGREGA al final;
// nunca ordena, cambia ni borra lo que ya está. Se corre al agregar hallazgos u opciones nuevas a los módulos.
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const S = [], F = [], out = path.join(root, 'assets', 'vivo1.json');
const EndoApp = { section: d => S.push(d), finding: d => F.push(d), preset: () => { } };
fs.readdirSync(path.join(root, 'modules')).filter(f => f.endsWith('.js') && !f.startsWith('_')).sort().forEach(f => vm.runInNewContext(fs.readFileSync(path.join(root, 'modules', f), 'utf8'), { EndoApp, console }));
const C = new Map(), pon = (t, n) => { t = String(t); if (t) C.set(t, (C.get(t) || 0) + n); };
const val = o => typeof o === 'object' ? o.v : o, NO = { text: 1, eiipanel: 1 };
// lo que más se informa va primero: las 64 primeras cuestan 7 bits y el resto 13
const FRE = { col_polipo: 60, col_lst: 25, eso_barrett: 12, hem_varices_eso: 12 };
const campos = (fs, n) => (fs || []).forEach(f => { if (NO[f.type]) return; pon(f.id, n); (f.options || []).forEach(o => pon(val(o), n > 9 ? n / 6 : .2)); });
S.forEach(s => { pon(s.id, s.id === 'colon' ? 60 : 3); (s.locations || []).forEach(l => pon(val(l), s.exam === 'colono' ? 20 : 4)); campos(s.fields, 1); });
F.forEach(f => { pon(f.id, FRE[f.id] || 1); campos(f.fields, FRE[f.id] || 1); });
const mapa = fs.readFileSync(path.join(root, 'features', 'mapa.js'), 'utf8'); (mapa.match(/\{ id: '(\w+)', sec: '/g) || []).forEach(m => pon(m.slice(7, -9), 8));
const vieja = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : [], hay = new Set(vieja);
const nuevas = [...C.entries()].filter(e => !hay.has(e[0])).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(e => e[0]);
const L = vieja.concat(nuevas); if (L.length > 4160) throw new Error('la lista pasó de 4160 palabras: hace falta una versión 2 del código');
if (process.argv[2] === '--revisa') { if (nuevas.length) { console.log('Faltan ' + nuevas.length + ' palabras en vivo1.json: ' + nuevas.slice(0, 8).join(' | ')); process.exit(1); } console.log('vivo1.json al día: ' + L.length + ' palabras'); }
else { fs.writeFileSync(out, JSON.stringify(L) + '\n'); console.log(vieja.length + ' + ' + nuevas.length + ' = ' + L.length + ' palabras'); }

// Usage: node tools/harness.js modules/a.js [modules/b.js ...]   (sin args = todos)
// Valida esquema y ejecuta textos con defaults, vacíos y cada opción.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const h = require(path.join(root, 'helpers.js'));
const SECTIONS_KNOWN = ['eda_datos','esofago','estomago','piloro','duodeno','eda_proc','col_datos','ileon','colon','recto','col_proc','alta'];
const reg = { sections: [], findings: [], presets: [] };
const EndoApp = {
  section: d => reg.sections.push(Object.assign({ _file: cur }, d)),
  finding: d => reg.findings.push(Object.assign({ _file: cur }, d)),
  preset: d => reg.presets.push(Object.assign({ _file: cur }, d)),
};
let cur = '';
let files = process.argv.slice(2);
const all = fs.readdirSync(path.join(root, 'modules')).filter(f => f.endsWith('.js')).map(f => path.join('modules', f));
const quiet = process.env.QUIET === '1';
const targets = files.length ? files : all;
// load all modules (so where/sections resolve), but only report targets
for (const f of Array.from(new Set(all.concat(targets)))) {
  cur = path.normalize(f);
  try { vm.runInNewContext(fs.readFileSync(path.join(root, f), 'utf8'), { EndoApp, console }, { filename: f }); }
  catch (e) { console.log('ERROR cargando', f, e.message); process.exitCode = 1; }
}
const tset = new Set(targets.map(f => path.normalize(f)));
let errors = 0, warns = 0;
const err = (m) => { errors++; console.log('  ERROR: ' + m); };
const warn = (m) => { warns++; console.log('  aviso: ' + m); };
const secIds = new Set(SECTIONS_KNOWN.concat(reg.sections.map(s => s.id)));
const ids = {};
for (const x of reg.findings) { if (ids[x.id]) console.log('ERROR id duplicado: ' + x.id + ' (' + ids[x.id] + ' y ' + x._file + ')'), errors++; ids[x.id] = x._file; }
const TYPES = ['chips','multi','num','size','text','bool','select','loc','locs','eiipanel'];
function optVals(f) { return (f.options || []).map(o => typeof o === 'object' ? o.v : o); }
function defaults(fields) { const v = {}; (fields || []).forEach(f => { v[f.id] = f.default !== undefined ? f.default : (f.type === 'multi' || f.type === 'locs' ? [] : (f.type === 'bool' ? false : '')); }); return v; }
function bad(s) { return typeof s === 'string' && /undefined|NaN|null|\[object|\s,|\s\.|,,|\.\.(?!\.)|\(\s*\)/.test(s); }
function checkFields(fields, where, locs) {
  (fields || []).forEach(f => {
    if (!f.id) err(where + ': campo sin id');
    if (!TYPES.includes(f.type)) err(where + ': tipo inválido ' + f.type + ' en ' + f.id);
    if (['chips','multi','select'].includes(f.type) && !(f.options || []).length) err(where + ': ' + f.id + ' sin options');
    if (['loc','locs'].includes(f.type) && !(f.options || locs)) err(where + ': ' + f.id + ' loc sin locations en la sección');
  });
}
function variants(fields, locs) {
  const base = defaults(fields); const out = [{ name: 'default', v: base }, { name: 'vacío', v: {} }];
  (fields || []).forEach(f => {
    let vals = [];
    if (['chips','select'].includes(f.type)) vals = optVals(f);
    if (f.type === 'multi') vals = [optVals(f)];
    if (f.type === 'loc') vals = f.options ? optVals(f) : (locs || []);
    if (f.type === 'locs') vals = [f.options ? optVals(f) : (locs || [])];
    if (f.type === 'bool') vals = [true, false];
    if (f.type === 'num' || f.type === 'size') vals = [12, ''];
    if (f.type === 'text') vals = ['texto libre'];
    vals.forEach(x => out.push({ name: f.id + '=' + JSON.stringify(x), v: Object.assign({}, base, { [f.id]: x }) }));
  });
  return out;
}
function run(fn, v, ctx, where) {
  try { const r = fn(v, h, ctx); return r; } catch (e) { err(where + ' lanzó excepción: ' + e.message); return ''; }
}
for (const s of reg.sections) {
  if (!tset.has(s._file)) continue;
  console.log('\n=== SECCIÓN ' + s.id + ' (' + s.title + ')');
  if (!s.id || !s.title || !s.exam) err('sección sin id/title/exam');
  if (typeof s.text !== 'function') err(s.id + ' sin text()');
  checkFields(s.fields, s.id, s.locations);
  for (const hf of [false, true]) {
    const ctx = { section: s.id, sectionTitle: s.title, exam: s.exam, hasFindings: hf };
    for (const va of variants(s.fields, s.locations)) {
      const t = s.text ? run(s.text, va.v, ctx, s.id + '.text[' + va.name + ']') : '';
      if (bad(t)) warn(s.id + '.text[' + va.name + '] posible hueco: ' + t);
      if (va.name === 'default' && !quiet) console.log((hf ? '  [con hallazgos] ' : '  [normal] ') + t);
      if (s.concl) { const c = run(s.concl, va.v, ctx, s.id + '.concl'); if (va.name === 'default' && !quiet) console.log('  concl: ' + JSON.stringify(c)); }
      if (s.conclNormal && !hf) { const c = run(s.conclNormal, va.v, ctx, s.id + '.conclNormal'); if (va.name === 'default' && !quiet) console.log('  conclNormal: ' + JSON.stringify(c)); }
    }
  }
}
for (const f of reg.findings) {
  if (!tset.has(f._file)) continue;
  console.log('\n--- HALLAZGO ' + f.id + ' «' + f.label + '» [' + (f.where || []).join(',') + ']');
  if (!f.id || !f.label || !f.group) err(f.id + ': falta id/label/group');
  if (!Array.isArray(f.where) || !f.where.length) err(f.id + ': where vacío');
  (f.where || []).forEach(w => { if (!secIds.has(w)) err(f.id + ': sección desconocida ' + w); });
  if (typeof f.text !== 'function') err(f.id + ': sin text()');
  const sec = reg.sections.find(s => s.id === (f.where || [])[0]);
  checkFields(f.fields, f.id, sec ? sec.locations : ['ubicación A','ubicación B']);
  for (const w of (f.where || [])) {
    const s2 = reg.sections.find(s => s.id === w); const locs = s2 ? s2.locations : ['ubicación A', 'ubicación B'];
    const ctx = { section: w, sectionTitle: s2 ? s2.title : w, exam: s2 ? s2.exam : 'eda' };
    for (const va of variants(f.fields, locs)) {
      const v = Object.assign({ _tag: f.numbered ? '(#1)' : '' }, va.v);
      const t = f.text ? run(f.text, v, ctx, f.id + '.text[' + va.name + ']') : '';
      const c = f.concl ? run(f.concl, v, ctx, f.id + '.concl[' + va.name + ']') : '';
      if (f.biopsy) run(f.biopsy, v, ctx, f.id + '.biopsy');
      if (bad(t)) warn(f.id + '.text[' + va.name + '] posible hueco: ' + t);
      if (bad(c)) warn(f.id + '.concl[' + va.name + '] posible hueco: ' + c);
      if (va.name === 'default' && w === f.where[0] && !quiet) { console.log('  ' + t); console.log('  → ' + String(c || '').toUpperCase()); }
    }
  }
}
for (const p of reg.presets) {
  if (!tset.has(p._file)) continue;
  console.log('\n*** PRESET ' + p.id);
  const st = p.state || {};
  Object.entries(st.sections || {}).forEach(([sid, ss]) => {
    if (!secIds.has(sid)) err(p.id + ': sección desconocida ' + sid);
    (ss.findings || []).forEach(fi => { if (!ids[fi.fid]) warn(p.id + ': hallazgo ' + fi.fid + ' no existe (aún)'); });
  });
}
console.log('\nResumen: ' + reg.sections.filter(s => tset.has(s._file)).length + ' secciones, ' + reg.findings.filter(f => tset.has(f._file)).length + ' hallazgos, ' + errors + ' ERRORES, ' + warns + ' avisos');
if (errors) process.exitCode = 1;

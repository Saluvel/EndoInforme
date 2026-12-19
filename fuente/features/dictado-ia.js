// Intérprete inteligente de «Dictar examen» (solo app de escritorio, con el dictado local activado):
// cuando las reglas no entienden bien una frase (tarjeta roja o ámbar), se le pregunta a un modelo de lenguaje pequeño
// que corre EN ESTE EQUIPO (Qwen3-4B con llama.cpp; desktop/voz/src/interprete.rs). Dos preguntas cortas:
//   1) ¿qué hallazgo es? → solo puede responder uno de los candidatos que dio el buscador de la app, o «ninguno»;
//   2) ¿qué valores dijo? → solo campos y opciones reales de ese hallazgo, o «no dicho».
// La restricción es una gramática (JSON Schema → GBNF en llama.cpp): el modelo no puede escribir texto libre ni
// inventar un diagnóstico. Las reglas siguen mandando: frases con negación, comandos y lo que ya salió verde no se
// le preguntan. Un valor que no se encuentra en lo dicho queda en ámbar (sin marcar), nunca verde.
'use strict';
var UI = window.EndoUI; if (!UI) return;
var T = window.__TAURI_INTERNALS__;
var inv = function (cmd, args) { try { return Promise.resolve(T.invoke(cmd, args || {})); } catch (e) { return Promise.reject(e); } };
var CACHE = Object.create(null), N = 0, state = '', starting = null, queue = Promise.resolve(), asking = Object.create(null);
var NO = 'ninguno', ND = 'no_dicho';
function LX() { return UI.dxLex; }
function nrm(s) { return LX() ? LX().norm(s) : String(s || '').toLowerCase(); }
function key(src) { return nrm(src).replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ').trim(); }

function available() { return !!(T && typeof T.invoke === 'function' && UI.vozNativa); }
function start() {
  if (!available()) return Promise.reject(new Error('Solo en la app de escritorio'));
  if (state === 'ready') return Promise.resolve();
  if (starting) return starting;
  state = 'starting';
  starting = inv('ia_iniciar').then(function () { state = 'ready'; starting = null; }, function (e) { state = 'error'; starting = null; throw e; });
  return starting;
}
function stop() { state = ''; if (available()) inv('ia_detener').catch(function () { }); }
function ready() { return state === 'ready'; }

// Plantilla de chat de Qwen3, sin «pensar» (la respuesta empieza directo en el JSON que exige la gramática)
var SYS = 'Eres el intérprete del dictado de un informe de endoscopía digestiva (endoscopía alta y colonoscopía), en español de Chile. ' +
  'Recibes UNA frase dictada por un médico; puede traer errores del reconocedor de voz («quimura» es Kimura, «paris cero dos a» es París 0-IIa). ' +
  'Solo eliges entre las opciones que se te dan. Nunca inventes ni completes lo que no se dijo. ' +
  'Si la frase no describe claramente uno de los hallazgos de la lista, o lo niega, respondes «' + NO + '».';
function chat(user) { return '<|im_start|>system\n' + SYS + '<|im_end|>\n<|im_start|>user\n' + user + '<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'; }

function optLabel(o) { return o && typeof o === 'object' ? String(o.label || o.v) : String(o); }
function optVal(o) { return o && typeof o === 'object' ? o.v : o; }
// campos de un hallazgo que el intérprete puede llenar (los de texto libre no: ahí podría escribir cualquier cosa)
function fieldsOf(c) {
  var H = UI.dictexamen && UI.dictexamen._ia; if (!H) return [];
  return (H.fields(c.fid, c.sec) || []).filter(function (f) { return /^(chips|select|multi|num|size|bool|loc|locs)$/.test(f.type) && (!/^(chips|select|multi|loc|locs)$/.test(f.type) || (f.options || []).length); }).slice(0, 14);
}
function schemaFind(ids) { return { type: 'object', properties: { hallazgo: { enum: ids.concat([NO]) } }, required: ['hallazgo'] }; }
function schemaVals(F) {
  var P = {}, R = [];
  F.forEach(function (f) {
    var vs = (f.options || []).map(optVal).map(String);
    if (f.type === 'multi' || f.type === 'locs') P[f.id] = { type: 'array', items: { enum: vs }, maxItems: 4 };
    else if (f.type === 'chips' || f.type === 'select' || f.type === 'loc') P[f.id] = { enum: vs.concat([ND]) };
    else if (f.type === 'bool') P[f.id] = { enum: ['sí', 'no', ND] };
    else P[f.id] = { anyOf: [{ type: 'number' }, { enum: [ND] }] };
    R.push(f.id);
  });
  return { type: 'object', properties: P, required: R };
}
function fieldLine(f) {
  var u = f.unit ? ' (' + f.unit + ')' : f.type === 'size' ? ' (mm)' : '';
  if (f.type === 'num' || f.type === 'size') return '- ' + f.id + ': ' + (f.label || f.id) + u + ' → número o «' + ND + '»';
  if (f.type === 'bool') return '- ' + f.id + ': ' + (f.label || f.id) + ' → sí / no / «' + ND + '»';
  var o = (f.options || []).map(function (x) { var v = String(optVal(x)), l = optLabel(x); return v === l ? v : v + ' = ' + l; }).join(' | ');
  return '- ' + f.id + ': ' + (f.label || f.id) + (f.type === 'multi' || f.type === 'locs' ? ' (lista, vacía si no se dijo)' : '') + ' → ' + o + (f.type === 'multi' || f.type === 'locs' ? '' : ' | «' + ND + '»');
}

// ¿el valor elegido se dijo de verdad? (números: el número está en la frase; opciones: alguna palabra de la opción)
function said(q, f, v) {
  if (f.type === 'num' || f.type === 'size') {
    var nums = (q.match(/\d+(?:[.,]\d+)?/g) || []).map(function (x) { return parseFloat(x.replace(',', '.')); });
    return nums.some(function (n) { return n === v || (f.type === 'size' && n * 10 === v) || (f.unit === 'cm' && n / 10 === v); });
  }
  if (f.type === 'bool') return true;
  var o = (f.options || []).filter(function (x) { return String(optVal(x)) === String(v); })[0]; if (!o) return false;
  var words = (nrm(optLabel(o)) + ' ' + nrm(String(optVal(o)))).split(/[^a-z0-9ñ]+/).filter(function (w) { return w.length >= 3 || /\d/.test(w); });
  var qw = q.split(/[^a-z0-9ñ]+/);
  return words.some(function (w) { var st = w.slice(0, Math.max(4, Math.min(6, w.length - 1))); return qw.some(function (x) { return x === w || (x.length >= 4 && x.slice(0, st.length) === st); }); });
}

function ask(src, sec) {
  var H = UI.dictexamen && UI.dictexamen._ia; if (!H) return Promise.resolve(null);
  var q = key(src);
  var C = H.candidates(src, sec).slice(0, 12);
  if (!C.length) return Promise.resolve(null);
  var ids = C.map(function (c) { return c.fid; });
  var u1 = 'Sección en que va el dictado: ' + (H.secTitle(sec) || 'sin sección') + '.\nFrase dictada: «' + src + '»\n\nHallazgos posibles (id: nombre · sección):\n' +
    C.map(function (c) { return '- ' + c.fid + ': ' + c.label + ' · ' + c.secTitle; }).join('\n') + '\n\n¿Cuál hallazgo describe la frase? Si ninguno calza o la frase lo niega: «' + NO + '».';
  var t0 = Date.now();
  return inv('ia_preguntar', { prompt: chat(u1), esquema: schemaFind(ids), max: 40 }).then(function (a) {
    var fid = a && a.hallazgo; if (!fid || fid === NO) return { none: true, ms: Date.now() - t0 };
    var c = C.filter(function (x) { return x.fid === fid; })[0]; if (!c) return { none: true };
    var F = fieldsOf(c);
    if (!F.length) return { sec: c.sec, fid: fid, vals: {}, guess: [], ms: Date.now() - t0 };
    var u2 = 'Frase dictada: «' + src + '»\nHallazgo: ' + c.label + ' (' + c.secTitle + ').\n\nCampos (id: nombre → valores posibles):\n' + F.map(fieldLine).join('\n') +
      '\n\nLlena SOLO lo que la frase dice explícitamente. Todo lo demás: «' + ND + '» (o lista vacía).';
    return inv('ia_preguntar', { prompt: chat(u2), esquema: schemaVals(F), max: 220 }).then(function (V) {
      var vals = {}, guess = [];
      F.forEach(function (f) {
        var v = V ? V[f.id] : undefined;
        if (v == null || v === ND || (Array.isArray(v) && !v.length)) return;
        if (f.type === 'bool') v = v === 'sí';
        var list = Array.isArray(v) ? v : [v];
        var ok = list.filter(function (x) { return said(q, f, x); });
        if (ok.length < list.length) guess.push('El intérprete dedujo ' + (f.label || f.id) + ': ' + list.map(function (x) { var o = (f.options || []).filter(function (y) { return String(optVal(y)) === String(x); })[0]; return o ? optLabel(o) : String(x); }).join(', ') + ' (no lo encontré dicho: revisa)');
        vals[f.id] = Array.isArray(v) ? v : (f.type === 'num' || f.type === 'size') ? Number(v) : v;
      });
      return { sec: c.sec, fid: fid, vals: vals, guess: guess, ms: Date.now() - t0 };
    });
  });
}

// pistas ya resueltas: interpret() de dictexamen.js las usa al rehacer las tarjetas
function hint(src) { var k = key(src), h = CACHE[k]; return h && !h.none ? h : null; }
var NEG = /\b(no|sin|niega|descarta\w*|ausencia|ningun\w*|tampoco|ni)\b/;
// Frases que vale la pena preguntar: tarjeta roja o ámbar, con algo clínico, sin negación, sin comando
function wants(it) {
  if (!it || !it.src || it.ghost) return false;
  if (!(it.kind === 'bad' || ((it.kind === 'find') && it.status === 'warn'))) return false;
  var q = key(it.src), raw = String(it.src).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (q.split(' ').length < 2 || q.length > 220 || NEG.test(raw) || NEG.test(q)) return false;
  return !(q in CACHE) && !asking[q];
}
// Revisa las tarjetas; cuando llega una respuesta útil, llama a onChange() para que el panel se rehaga
function pass(items, onChange) {
  if (!ready()) return;
  (items || []).filter(wants).slice(0, 6).forEach(function (it) {
    var q = key(it.src); asking[q] = 1;
    queue = queue.then(function () { return ask(it.src, it.sec || ''); }).then(function (r) {
      delete asking[q];
      if (++N > 300) { CACHE = Object.create(null); N = 0; }
      CACHE[q] = r || { none: true };
      if (r && !r.none && onChange) onChange();
    }, function (e) { delete asking[q]; CACHE[q] = { none: true, error: String(e && e.message || e) }; console.warn('intérprete', e); });
  });
}
// Para pruebas y para el panel: interpreta un texto completo y espera todas las respuestas
function settle(txt) {
  var D = UI.dictexamen; if (!D || !ready()) return Promise.resolve(D ? D.parse(txt) : null);
  var m = D.parse(txt); pass(m.items);
  return queue.then(function () { return D.parse(txt); });
}

UI.dxIA = { available: available, start: start, stop: stop, ready: ready, hint: hint, pass: pass, settle: settle, ask: ask, cache: function () { return CACHE; }, clear: function () { CACHE = Object.create(null); N = 0; }, schemaVals: schemaVals, schemaFind: schemaFind, said: said };

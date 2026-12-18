// Motor de voz «premium» compartido por el dictado de campos (dictado.js) y «Dictar examen» (dictexamen.js).
// Lo que hacen las apps de dictado de radiología y se puede hacer en el navegador sin costo:
//  1) Vocabulario médico propio: Chrome 140+ acepta una lista de frases que el reconocedor debe preferir
//     (SpeechRecognition.phrases, "contextual biasing"). Se le pasan las escalas, epónimos y términos endoscópicos.
//     Si el reconocedor no lo acepta (error «phrases-not-supported»), se recuerda y se sigue sin la lista.
//  2) Reconocimiento en el equipo: Chrome puede reconocer sin internet y sin enviar el audio (processLocally), si el
//     idioma está instalado. Se consulta con SpeechRecognition.available() y se instala con install() (un clic).
//  3) Medidor de nivel del micrófono (VU) con aviso de «voz baja» y tonos de inicio/fin (como el SpeechMike).
//  4) Texto libre con la ortografía clínica correcta: «quimura» → «Kimura», «tres milímetros» → «3 mm».
//  5) Comandos de edición por voz en el texto: «cambia 6 por 8», «corrige sigmoide por sigmoides».
// Sin dependencias, sin red propia. Se carga antes que dictado.js y dictexamen.js (orden alfabético de features/).
'use strict';
var UI = window.EndoUI; if (!UI) return;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var SRP = window.SpeechRecognitionPhrase || window.webkitSpeechRecognitionPhrase;
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } return null; }

// ---------- 1) Vocabulario médico (frase, refuerzo 0–10) ----------
var VOCAB = [
  // escalas y epónimos: lo que más se oye mal
  ['Kimura-Takemoto', 4], ['Kimura', 4], ['Hill', 3], ['Forrest', 4], ['Los Ángeles', 3], ['Sydney', 4], ['Goligher', 4], ['Barrett', 4], ['Praga', 2],
  ['Boston', 3], ['Paris', 2], ['NICE', 2], ['JNET', 3], ['Kudo', 3], ['Mayo', 2], ['UCEIS', 3], ['SES-CD', 3], ['Rutgeerts', 4], ['Spigelman', 4], ['Zargar', 4],
  ['Borrmann', 4], ['Siewert', 4], ['Toronto', 2], ['EGGIM', 3], ['Baveno', 3], ['Sakita', 3], ['Kodsi', 3], ['Ménétrier', 3], ['Mallory-Weiss', 4], ['LST', 3],
  ['Helicobacter pylori', 4], ['test de ureasa', 4], ['ureasa', 4],
  // anatomía
  ['línea Z', 3], ['unión esofagogástrica', 2], ['hernia hiatal', 3], ['pinzamiento diafragmático', 2], ['cardias', 2], ['fondo gástrico', 2], ['antro', 2], ['incisura angular', 3],
  ['curvatura menor', 2], ['curvatura mayor', 2], ['píloro', 2], ['bulbo duodenal', 2], ['segunda porción duodenal', 2], ['papila', 1], ['retrovisión', 2],
  ['íleon terminal', 3], ['válvula ileocecal', 3], ['ciego', 1], ['colon ascendente', 1], ['ángulo hepático', 2], ['colon transverso', 1], ['ángulo esplénico', 2],
  ['colon descendente', 1], ['sigmoides', 3], ['unión rectosigmoidea', 2], ['recto', 1], ['canal anal', 1], ['orificio apendicular', 2], ['polo cecal', 2],
  // hallazgos y terapéutica
  ['esofagitis', 2], ['gastropatía', 3], ['eritematosa', 2], ['erosiva', 2], ['atrófica', 2], ['metaplasia intestinal', 3], ['angiectasias', 3], ['várices esofágicas', 3],
  ['signos rojos', 2], ['estómago en sandía', 3], ['xantoma', 3], ['lipoma', 2], ['divertículos', 2], ['hemorroides internas', 3], ['melanosis coli', 3], ['pólipo', 2],
  ['sésil', 3], ['pediculado', 2], ['semipediculado', 2], ['granular homogénea', 2], ['pseudodeprimida', 3], ['asa fría', 3], ['asa caliente', 3], ['pinza fría', 2],
  ['hemoclip', 3], ['argón plasma', 3], ['ligadura con bandas', 3], ['adrenalina', 2], ['mucosectomía', 3], ['polipectomía', 3], ['tatuaje', 2], ['biopsias', 2],
  ['frasco', 2], ['tiempo de retiro', 3], ['preparación', 1], ['restos fecales', 2], ['candidiasis', 2], ['duodenitis', 2], ['bulbitis', 2], ['fibrina', 2], ['coágulo adherido', 3],
  ['vaso visible', 3], ['hematina', 3], ['lugol', 2], ['cromoendoscopía', 3], ['NBI', 2]
];
var PH_OK = ls('endoinforme.v1.dxfrases') !== '0'; // se apaga solo si el reconocedor dijo «phrases-not-supported»
function phrases() {
  if (!SRP || !PH_OK) return null;
  try { return VOCAB.map(function (p) { return new SRP(p[0], p[1]); }); } catch (e) { PH_OK = false; return null; }
}

// ---------- 2) Reconocimiento en el equipo (Chrome) ----------
var DEV_LANGS = ['es-CL', 'es-419', 'es-US', 'es-ES', 'es'];
var devCache = null; // Promise<{status, lang}>
function deviceStatus(force) {
  if (devCache && !force) return devCache;
  devCache = new Promise(function (res) {
    if (!SR || typeof SR.available !== 'function' || !('processLocally' in SR.prototype)) { res({ status: 'unsupported', lang: '' }); return; }
    var i = 0, best = null;
    (function next() {
      if (i >= DEV_LANGS.length) { res(best || { status: 'unavailable', lang: '' }); return; }
      var lang = DEV_LANGS[i++];
      Promise.resolve().then(function () { return SR.available({ langs: [lang], processLocally: true }); }).then(function (st) {
        if (st === 'available') { res({ status: st, lang: lang }); return; }
        if ((st === 'downloadable' || st === 'downloading') && !best) best = { status: st, lang: lang };
        next();
      }, next);
    })();
  });
  return devCache;
}
// ¿el navegador ofrece reconocer en el equipo? (sin consultarlo todavía: la consulta se hace solo cuando el usuario elige esa voz)
function deviceApi() { return !!(SR && typeof SR.available === 'function' && 'processLocally' in SR.prototype); }
// install() necesita un gesto del usuario (clic): se llama directo desde el botón
function deviceInstall(lang) {
  if (!SR || typeof SR.install !== 'function') return Promise.resolve(false);
  try { return Promise.resolve(SR.install({ langs: [lang], processLocally: true })).then(function (ok) { devCache = null; return !!ok; }, function () { return false; }); }
  catch (e) { return Promise.resolve(false); }
}

// configura un reconocedor ya creado. o.local: reconocer en el equipo (o.lang = idioma instalado)
function configure(rec, o) {
  o = o || {};
  if (o.local && 'processLocally' in rec) { try { rec.processLocally = true; } catch (e) { } }
  // La lista de frases solo la acepta el reconocimiento EN EL EQUIPO: con la voz en la nube (la de siempre) Chrome responde
  // «phrases-not-supported» y el dictado se cortaba y reiniciaba al partir. Con la voz de la nube no se toca nada.
  var ph = o.local ? phrases() : null;
  if (ph && 'phrases' in rec) { try { rec.phrases = ph; rec._dxPh = true; } catch (e) { } }
  return rec;
}
// true si el error se debió a la lista de frases (y desde ya no se usa): el llamador reintenta igual que antes
function phraseError(er) {
  if (er !== 'phrases-not-supported') return false;
  PH_OK = false; ls('endoinforme.v1.dxfrases', '0'); return true;
}

// ---------- 3) Tonos y medidor ----------
var KTONO = 'endoinforme.v1.dxtono', tono = ls(KTONO) !== '0', AC = null;
function ac() { if (AC) return AC; var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { AC = new C(); } catch (e) { AC = null; } return AC; }
function cue(kind) {
  if (!tono) return;
  var c = ac(); if (!c) return;
  try {
    if (c.state === 'suspended') c.resume();
    var seq = kind === 'on' ? [660, 880] : kind === 'off' ? [880, 590] : kind === 'err' ? [330, 250] : [990];
    var t = c.currentTime + 0.01;
    seq.forEach(function (f, i) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.07, t + i * 0.09 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.08);
      o.connect(g); g.connect(c.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.09);
    });
  } catch (e) { }
}
// medidor de nivel: barras dentro de `el` (span.dxm). Devuelve stop(). onLow(true/false): voz muy baja por varios segundos
function meter(stream, el, onLow) {
  var c = ac(); if (!c || !stream || !el) return function () { };
  var src, an, buf, raf = 0, lvl = 0, quiet = 0, voiced = 0, clipMs = 0, low = false, alive = true, last = 0;
  try { if (c.state === 'suspended') c.resume(); src = c.createMediaStreamSource(stream); an = c.createAnalyser(); an.fftSize = 512; src.connect(an); buf = new Uint8Array(an.fftSize); }
  catch (e) { return function () { }; }
  el.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; el.classList.add('on');
  var bars = el.children;
  function tick(ts) {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (ts - last < 45) return; var dt = last ? ts - last : 45; last = ts;
    an.getByteTimeDomainData(buf);
    var s = 0, pk = 0; for (var i = 0; i < buf.length; i++) { var x = (buf[i] - 128) / 128; s += x * x; if (Math.abs(x) > pk) pk = Math.abs(x); }
    var rms = Math.sqrt(s / buf.length), v = Math.min(1, rms * 6);
    lvl = v > lvl ? v : lvl * 0.82 + v * 0.18;
    for (var b = 0; b < bars.length; b++) bars[b].className = lvl > (b + 0.6) / bars.length ? 'l' : '';
    el.classList.toggle('clip', pk > 0.98);
    // saturación sostenida (no un golpe aislado): más de ~1,2 s con picos al tope dentro de los últimos segundos
    if (pk > 0.98) clipMs += dt; else clipMs = Math.max(0, clipMs - dt * 0.25);
    // «voz baja»: hubo sonido (no silencio total) pero muy débil durante ~3 s
    if (rms > 0.004 && rms < 0.02) quiet += dt; else if (rms >= 0.03) { quiet = 0; voiced += dt; }
    var nowLow = quiet > 3000 && voiced < 400;
    if (rms >= 0.03 && voiced > 400) nowLow = false;
    if (clipMs > 1200) nowLow = 'clip'; else if (low === 'clip' && clipMs > 300) nowLow = 'clip';
    if (nowLow !== low) { low = nowLow; if (onLow) try { onLow(low); } catch (e) { } }
    if (voiced > 4000) voiced = 4000;
  }
  raf = requestAnimationFrame(tick);
  return function () { alive = false; cancelAnimationFrame(raf); try { src.disconnect(); } catch (e) { } el.classList.remove('on', 'clip'); el.innerHTML = ''; };
}

// ---------- 4) Ortografía clínica para texto libre ----------
// (en «Dictar examen» el intérprete ya normaliza; esto es para lo que queda escrito tal cual en notas y observaciones)
var A = 'a-záéíóúñü';
var VAL = '(?=\\s+(?:(?:tipo|grado|clase)\\s+)?(?:[0-4]\\b|[0-4][a-c]\\b|i{1,3}[abc]?\\b|iv\\b|uno\\b|dos\\b|tres\\b|cuatro\\b))';
var SC = { uno: '1', dos: '2', tres: '3', cuatro: '4' };
var CLIN = [
  [/\b(?:helico\s?bacter|elico\s?bacter)(?:\s+p[iy]lori)?\b/gi, 'Helicobacter pylori'], [/\b(?:h|hache)\.?\s+p[iy]lori\b/gi, 'H. pylori'],
  [/\b(?:kimura|quimura|kimora|quimora|chimura|kimula|quimula)\s*(?:-|y)?\s*(?:takemoto|tacamoto|takamoto|take moto|taque moto|taquemoto)\b/gi, 'Kimura-Takemoto'],
  [/\b(?:kimura|quimura|kimora|quimora|chimura|kimula|quimula|kymura)\b/gi, 'Kimura'],
  [/\b(?:forrest|forest|fores|forres|florest)\b(?=\s+(?:tipo\s+|grado\s+)?(?:i{1,3}[abc]?|iv|[123][abc]?|uno|dos|tres)\b)/gi, 'Forrest'],
  [/\b(?:goligher|goliger|golijer|goliguer|golier|goliher|gollier|golliger)\b/gi, 'Goligher'],
  [/\b(?:barrett|barret|barrette|baret)\b/gi, 'Barrett'], [/\b(?:sidney|sidni|sindi|sidnei|sitney|sydney)\b/gi, 'Sydney'],
  [/\b(?:urea\s?sa|ure\s?asa|ureaza|uriasa|urasa)\b/gi, 'ureasa'], [/\b(?:borman|bormann|borrman|borrmann)\b/gi, 'Borrmann'],
  [/\b(?:sievert|siebert|sibert|sivert|siewert)\b/gi, 'Siewert'], [/\b(?:rutgers|rugers|rutgerts|rudgers|rutgeerts)\b/gi, 'Rutgeerts'],
  [/\b(?:gil|gill|jill|jil|hil|yil|hill)\b/gi, 'Hill', VAL], [/\b(?:nais|naiz|nays|nice)\b/gi, 'NICE', VAL], [/\b(?:jota\s?net|j\s?net|jinet|yinet|jnet)\b/gi, 'JNET'],
  [/\bmallory\s*(?:-|y)?\s*(?:weiss|wais|guais|bais|vais)\b/gi, 'Mallory-Weiss'], [/\b(?:menetrie|menetriere|menetrier|ménétrier)\b/gi, 'Ménétrier'],
  [/\blos [aá]ngeles\s+(?:grado\s+)?([abcd])\b/gi, function (m, g) { return 'Los Ángeles ' + g.toUpperCase(); }],
  [/\b(?:iatal|hiatall|diatal)\b/gi, 'hiatal'], [/\b(?:esofaguitis|esofajitis|exofagitis)\b/gi, 'esofagitis'], [/\b(?:barices|varises|barises)\b/gi, 'várices'],
  [/\b(Kimura(?:-Takemoto)?)\s+([co])\s?-?\s?([1-3]|uno|dos|tres)\b/gi, function (m, k, l, n) { return k + ' ' + l.toUpperCase() + (SC[n.toLowerCase()] || n); }],
  // «Hill dos», «Forrest tres», «Goligher cuatro» → número (solo justo después del nombre de la escala)
  [/\b(Hill|Goligher|Forrest|Boston|Mayo|Rutgeerts i?|Spigelman|Kodsi|Baveno)\s+(?:(grado|tipo|clase)\s+)?(uno|dos|tres|cuatro)\b/g, function (m, k, g, n) { return k + ' ' + (g ? g + ' ' : '') + SC[n.toLowerCase()]; }],
  [/\b(?:emorroides)\b/gi, 'hemorroides'], [/\b(?:cecil|cesil|sessil)\b/gi, 'sésil'], [/\bcolon sigmoide\b/gi, 'colon sigmoides']
];
var NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciséis: 16, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50 };
var NUMW = Object.keys(NUMS).sort(function (a, b) { return b.length - a.length; }).join('|');
var UNIT = [[/mil[ií]metros?/, 'mm'], [/cent[ií]metros?/, 'cm'], [/minutos?/, 'min']];
var NUM_UNIT = new RegExp('\\b(\\d+|' + NUMW + ')(?:\\s+(?:coma|punto)\\s+(\\d+|' + NUMW + '))?(\\s+y\\s+medio)?\\s+(mil[ií]metros?|cent[ií]metros?|minutos?)\\b(\\s+y\\s+medio)?', 'gi');
function num(w) { w = String(w).toLowerCase(); return /^\d+$/.test(w) ? +w : NUMS[w]; }
function clinicalText(s) {
  var t = String(s || '');
  CLIN.forEach(function (r) {
    if (r[2]) { t = t.replace(new RegExp(r[0].source + r[2], 'gi'), r[1]); return; }
    t = t.replace(r[0], r[1]);
  });
  t = t.replace(NUM_UNIT, function (m, a, b, med1, u, med2) {
    var n = num(a); if (n == null) return m;
    var d = b != null ? num(b) : null, v = String(n) + (d != null ? ',' + d : (med1 || med2) ? ',5' : '');
    var un = UNIT.filter(function (x) { return x[0].test(u.toLowerCase()); })[0];
    return v + ' ' + (un ? un[1] : u);
  });
  return t;
}

// ---------- 5) Edición por voz sobre el texto ----------
// «cambia 6 por 8», «corrige sigmoide por sigmoides», «reemplaza ascendente por descendente»: cambia la ÚLTIMA vez que
// aparece lo primero (sin importar tildes ni mayúsculas) por lo segundo.
var CMD_RE = new RegExp('^(?:cambia|cambiar|corrige|corregir|reemplaza|reemplazar)\\s+(?:la palabra\\s+|el\\s+|la\\s+)?([' + A + '0-9 ,]+?)\\s+por\\s+([' + A + '0-9 ,]+?)\\s*\\.?$', 'i');
function fold(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
// una frase dicha sola → {from, to} o null
function parseReplace(cmd) {
  var m = String(cmd || '').trim().match(CMD_RE); if (!m) return null;
  var from = m[1].trim(), to = m[2].trim(), nf = num(from), nt = num(to), raw = null;
  // «cambia seis por ocho»: busca «6» y, si lo dictado quedó en palabras, «seis»
  if (nf != null && nt != null && (String(nf) !== from || String(nt) !== to)) { raw = { from: from, to: to }; from = String(nf); to = String(nt); }
  return { from: from, to: to, raw: raw };
}
// cambia la última aparición de `from` en `text`. Devuelve el texto nuevo, o null si no aparece
function replaceLast(text, from, to, alt) {
  text = String(text || '');
  if (alt) { var r1 = replaceLast(text, from, to); return r1 != null ? r1 : replaceLast(text, alt.from, alt.to); }
  var ff = fold(from), fb = fold(text);
  if (fb.length !== text.length) return null; // (no debería pasar: NFD de letras latinas se recompone con fold)
  var re = new RegExp('(^|[^a-z0-9ñ])(' + ff.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + ')(?![a-z0-9ñ])', 'g');
  var hit = null, mm; while ((mm = re.exec(fb))) hit = { i: mm.index + mm[1].length, n: mm[2].length };
  if (!hit) return null;
  var orig = text.substr(hit.i, hit.n), rep = /^[A-ZÁÉÍÓÚÑ]/.test(orig) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
  return text.slice(0, hit.i) + rep + text.slice(hit.i + hit.n);
}
// borrar por voz lo último dicho (solo la frase sola)
function isDelete(cmd) { return /^(?:borra|borrar|elimina|eliminar|quita|quitar)(?: (?:eso|esto|lo ultimo|lo anterior|la ultima frase|ultima frase))?\.?$/.test(fold(cmd).trim()); }

// ---------- Diccionario personal: lo que corriges con «cambia X por Y» se recuerda en este equipo ----------
// Solo palabras (no números) de 4+ letras: «quimura → Kimura», «sigmoide → sigmoides». Se aplica a lo que llega del
// reconocedor antes de escribirlo. Sin datos del paciente: son palabras sueltas del vocabulario.
var KDIC = 'endoinforme.v1.dxdicc';
function dicGet() { try { var o = JSON.parse(localStorage.getItem(KDIC) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function dicSet(o) { try { localStorage.setItem(KDIC, JSON.stringify(o)); } catch (e) { } }
// Se aprende solo lo que el reconocedor oyó mal: una palabra que no es del vocabulario médico (si el médico cambia
// «ascendente» por «descendente» es una corrección de ese informe, no un error de oído) y la misma corrección dos veces
// antes de aplicarla sola. Devuelve 1 (anotada), 2 (ya se aplica sola) o 0 (no se aprende).
var VOC_W = null;
function vocWords() {
  if (VOC_W) return VOC_W; VOC_W = {};
  VOCAB.forEach(function (p) { fold(p[0]).split(/[^a-z0-9]+/).forEach(function (w) { if (w.length > 3) VOC_W[w] = 1; }); });
  return VOC_W;
}
function dicLearn(from, to) {
  var f = fold(from).trim(), t = String(to || '').trim();
  if (!f || !t || /\d/.test(f + t) || f.length < 4 || f.split(/\s+/).length > 3 || fold(t) === f) return 0;
  if (/^(normal|normales|sin|con|no|si|biopsias?|ureasa)$/.test(f)) return 0; // palabras que cambian el sentido: nunca automáticas
  var V = vocWords(); if (f.split(/\s+/).every(function (w) { return V[w]; })) return 0;
  var o = dicGet(), e = o[f], n = e && typeof e === 'object' && fold(e.t) === fold(t) ? (e.n || 1) + 1 : 1;
  o[f] = { t: t, n: n }; dicSet(o); return n >= 2 ? 2 : 1;
}
function dicActive() { var o = dicGet(), r = {}; Object.keys(o).forEach(function (k) { var e = o[k]; if (e && typeof e === 'object' && e.n >= 2 && e.t) r[k] = e.t; }); return r; }
function dicApply(text) {
  var o = dicActive(), ks = Object.keys(o); if (!ks.length || !text) return text;
  ks.sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { var r = replaceAll(text, k, o[k]); if (r != null) text = r; });
  return text;
}
function replaceAll(text, from, to) { var out = text, guard = 0, r; while (guard++ < 20 && (r = replaceLast(out, from, to)) != null && r !== out) out = r; return guard > 1 ? out : null; }
// ---------- Varias versiones de lo oído: solo se cambia la primera si trae un término claramente mal oído ----------
// Chrome puede entregar hasta 4 versiones de cada frase (maxAlternatives), ordenadas de más a menos probable. La primera
// es la que Chrome considera mejor y se respeta SIEMPRE, salvo evidencia fuerte: otra versión es idéntica salvo en uno o
// más trozos cortos, y en cada trozo la primera trae palabras que no son términos y la otra trae un término de endoscopia
// que SUENA casi igual («gastropopati» → «gastropatía», «a trófica» → «atrófica», «y a tal» → «hiatal»). Nunca por cantidad
// de términos, nunca si cambian números, negaciones o un término ya presente, nunca si la otra versión agrega o quita
// palabras sueltas. Ante la duda queda la primera.
var altN = 0;
var ALT_FN = { de: 1, del: 1, en: 1, la: 1, el: 1, los: 1, las: 1, y: 1, a: 1, con: 1 };
var ALT_NEG = /^(no|sin|ni|nunca|negativo|negativa|positivo|positiva)$/;
function altToks(t) { var L = UI.dxLex; return (L ? L.norm(t) : String(t || '').toLowerCase()).split(/[^a-zñ0-9]+/).filter(Boolean); }
function altTerms() { var L = UI.dxLex; if (!L || !L.TERMS) return null; if (!altTerms.T) { altTerms.T = {}; L.TERMS.forEach(function (w) { altTerms.T[w] = 1; }); } return altTerms.T; }
function altLev(a, b) {
  var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) { var c = [i]; for (j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
// trozos distintos entre dos listas de palabras (alineación por subsecuencia común más larga)
function altHunks(x, y) {
  var n = x.length, m = y.length, D = [], i, j;
  for (i = 0; i <= n; i++) { D[i] = []; for (j = 0; j <= m; j++) D[i][j] = 0; }
  for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) D[i][j] = x[i] === y[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  var out = [], cur = null; i = 0; j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) { if (cur) { out.push(cur); cur = null; } i++; j++; continue; }
    if (!cur) cur = { a: [], b: [] };
    if (j >= m || (i < n && D[i + 1][j] >= D[i][j + 1])) cur.a.push(x[i++]); else cur.b.push(y[j++]);
  }
  if (cur) out.push(cur);
  return out;
}
function altRepair(h, T) {
  var a = h.a, b = h.b, L = UI.dxLex, i, term = '';
  if (!a.length || !b.length || a.length > 3 || b.length > 2) return false;
  var all = a.concat(b);
  for (i = 0; i < all.length; i++) if (/\d/.test(all[i]) || ALT_NEG.test(all[i])) return false;
  for (i = 0; i < a.length; i++) if (T[a[i]]) return false;          // la primera ya tenía un término ahí: no se toca
  for (i = 0; i < b.length; i++) { if (T[b[i]]) { if (b[i].length > term.length) term = b[i]; } else if (!ALT_FN[b[i]]) return false; }
  if (term.length < 6) return false;                                   // términos cortos se confunden con palabras comunes
  var sa = a.join(''), sb = b.join(''); if (L && L.sound) { sa = L.sound(sa); sb = L.sound(sb); }
  var cap = sb.length >= 11 ? 3 : sb.length >= 8 ? 2 : 1;            // letras de diferencia según el largo del término
  return altLev(sa, sb) <= cap;
}
function altBetter(t0, t) {
  var T = altTerms(); if (!T) return false;
  var x = altToks(t0), y = altToks(t); if (!x.length || !y.length || x.length > 60 || y.length > 60) return false;
  var hs = altHunks(x, y); if (!hs.length) return false;
  for (var i = 0; i < hs.length; i++) if (!altRepair(hs[i], T)) return false;
  return true;
}
// cuántos términos de endoscopia trae un texto (se mantiene para diagnóstico; ya no decide la elección)
function altScore(t) { var T = altTerms(); if (!T) return 0; var n = 0; altToks(t).forEach(function (w) { if (T[w]) n++; }); return n; }
function pickAlt(r) {
  if (!r || !r.length) return '';
  var t0 = String(r[0] && r[0].transcript || '');
  if (r.length < 2) return t0;
  for (var i = 1; i < r.length; i++) {
    var t = String(r[i] && r[i].transcript || '');
    if (t.trim() && altBetter(t0, t)) { altN++; return t; }
  }
  return t0;
}
// ---------- Macros: frases frecuentes que se insertan diciendo «macro <nombre>» ----------
var KMAC = 'endoinforme.v1.dxmacros';
function macGet() { try { var a = JSON.parse(localStorage.getItem(KMAC) || '[]'); return Array.isArray(a) ? a.filter(function (m) { return m && m.n && m.t; }) : []; } catch (e) { return []; } }
function macSet(a) { try { localStorage.setItem(KMAC, JSON.stringify(a)); } catch (e) { } }
// «macro gastritis» / «plantilla gastritis» → el texto guardado, o null
function macFind(cmd) {
  var m = fold(cmd).trim().replace(/[.,;:]+$/, '').match(/^(?:macro|plantilla|frase)\s+(.+)$/); if (!m) return null;
  var k = m[1].trim(); return macGet().filter(function (x) { return fold(x.n).trim() === k; })[0] || null;
}
UI.dxMotor = {
  dict: { get: dicGet, set: dicSet, learn: dicLearn, apply: dicApply, active: dicActive },
  macros: { get: macGet, set: macSet, find: macFind },
  vocab: VOCAB, phrases: phrases, configure: configure, phraseError: phraseError, phrasesOn: function () { return !!(SRP && PH_OK); },
  deviceApi: deviceApi, deviceStatus: deviceStatus, deviceInstall: deviceInstall,
  cue: cue, meter: meter, tono: function (v) { if (v !== undefined) { tono = !!v; ls(KTONO, tono ? null : '0'); } return tono; },
  pickAlt: pickAlt, altUsed: function () { return altN; }, altScore: altScore,
  clinicalText: clinicalText, parseReplace: parseReplace, replaceLast: replaceLast, isDelete: isDelete, fold: fold
};

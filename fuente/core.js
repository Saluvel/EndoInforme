/* EndoInforme — motor e interfaz. Requiere helpers.js, registry.js y modules/*.js cargados antes. */
(function () {
  'use strict';
  var h = EndoHelpers, R = EndoApp._R;
  var LS = { draft: 'endoinforme.v1.draft', tpl: 'endoinforme.v1.templates', set: 'endoinforme.v1.settings', use: 'endoinforme.v1.usage', loc: 'endoinforme.v1.lastloc', tplUse: 'endoinforme.v1.tpluse', tplName: 'endoinforme.v1.tplname', masop: 'endoinforme.v1.masop', pref: 'endoinforme.v1.prefs', gus: 'endoinforme.v1.gustos', est: 'endoinforme.v1.aparte' };
  var EXAMS = { eda: 'Endoscopia digestiva alta', colono: 'Colonoscopia' };
  var TITLES = { eda: 'ENDOSCOPIA DIGESTIVA ALTA', colono: 'COLONOSCOPIA' };
  var NORMAL = { eda: 'ENDOSCOPIA DIGESTIVA ALTA DENTRO DE LÍMITES NORMALES', colono: 'COLONOSCOPIA SIN HALLAZGOS PATOLÓGICOS' };
  var SYDNEY = {
    '1': { label: '1 frasco', hint: 'Todas las muestras en un frasco (5 muestras)', fr: [['protocolo Sydney: antro (Sydney 1-2), incisura angularis/ángulo (Sydney 3) y cuerpo (Sydney 4-5)', 5]] },
    '2': { label: '2 frascos', hint: 'Antro + incisura/ángulo (1-3) / cuerpo (4-5)', fr: [['antro e incisura angularis/ángulo (Sydney 1-3)', 3], ['cuerpo (Sydney 4-5)', 2]] },
    '3': { label: '3 frascos', hint: 'Antro (1-2) / incisura-ángulo (3) / cuerpo (4-5)', fr: [['antro, curvatura mayor y menor (Sydney 1-2)', 2], ['incisura angularis/ángulo (Sydney 3)', 1], ['cuerpo, curvatura menor y mayor (Sydney 4-5)', 2]] },
    '5': { label: '5 frascos', hint: 'Un frasco por sitio (1 a 5)', fr: [['antro, curvatura mayor (Sydney 1)', 1], ['antro, curvatura menor (Sydney 2)', 1], ['incisura angularis/ángulo (Sydney 3)', 1], ['cuerpo, curvatura menor (Sydney 4)', 1], ['cuerpo, curvatura mayor (Sydney 5)', 1]] }
  };
  var FR_QUICK = {
    eda: [['Antro e incisura/ángulo (Sydney 1-3)', 3], ['Cuerpo (Sydney 4-5)', 2], ['Bulbo duodenal', 2], ['Segunda porción duodenal', 4], ['Esófago distal', 2], ['Esófago medio y proximal', 2]],
    colono: [['Íleon terminal', 2], ['Colon derecho', 2], ['Colon transverso', 2], ['Colon izquierdo', 2], ['Colon sigmoides', 2], ['Recto', 2]]
  };

  // ---------- utils ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // claves que podrían reescribir objetos base de JavaScript si vienen en un archivo importado: se descartan
  function safeKeys(k, v) { return k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v; }
  function clone(o) { return JSON.parse(JSON.stringify(o), safeKeys); }
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function coarse() { try { return window.matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } }
  var NMC = new Map(); // el buscador compara las mismas etiquetas miles de veces: las cortas se recuerdan
  function norm(s) {
    s = String(s || ''); var c = s.length < 160, r = c ? NMC.get(s) : undefined; if (r !== undefined) return r;
    r = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); if (c) { if (NMC.size > 20000) NMC.clear(); NMC.set(s, r); } return r;
  }
  function lsGet(k, d) { try { var x = localStorage.getItem(k); return x ? JSON.parse(x, safeKeys) : d; } catch (e) { return d; } }
  // devuelve false si no se pudo guardar (almacenamiento lleno o bloqueado) y avisa una vez por minuto
  var lsWarnT = 0;
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) {
      if (Date.now() - lsWarnT > 60000) { lsWarnT = Date.now(); setTimeout(function () { try { toast('⚠ No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado. Exporta un Respaldo y borra plantillas o registros que no uses.', 9000); } catch (e2) { } }, 0); }
      return false;
    }
  }
  function optsOf(f) { return (f.options || []).map(function (o) { return typeof o === 'object' ? { v: String(o.v), label: o.label || String(o.v), hint: o.hint, short: o.short, raro: o.raro } : { v: String(o), label: String(o) }; }); }
  function emptyVal(f) { return (f.type === 'multi' || f.type === 'locs') ? [] : (f.type === 'bool' ? false : ''); }
  function defaults(fields) { var v = {}; (fields || []).forEach(function (f) { v[f.id] = f.default !== undefined ? clone(f.default) : emptyVal(f); }); return v; }
  // Preferencias propias del médico (campos con f.pref, p. ej. su esquema de sedación con dosis): { secId: { fid: valor } }.
  // Solo datos del médico (nunca del paciente). Los informes nuevos parten con ellas, marcadas "tu preferencia".
  function prefAll() { var p = lsGet(LS.pref, {}); return isObj(p) ? p : {}; }
  function prefOf(secId) { var p = prefAll()[secId]; return isObj(p) ? p : {}; }
  // ¿la sección tiene algo que "Normal" pueda deshacer? (hallazgos, nota o valores distintos de los normales)
  function secChanged(s, ss) {
    if (!ss) return false;
    if (ss.findings.length || h.has(ss.note)) return true;
    if (s.kind === 'header') return false;
    try { return JSON.stringify(ss.v) !== JSON.stringify(Object.assign({}, ss.v, secDefaults(s))); } catch (e) { return false; }
  }
  // ex = 'ambos': f.defaultCombo es el valor por defecto del examen combinado (UX-4: premedicación EDA + colonoscopia); la preferencia propia manda
  function secDefaults(s, ex) { var v = defaults(s.fields), p = prefOf(s.id); (s.fields || []).forEach(function (f) { if (f.pref && p[f.id] !== undefined) v[f.id] = coerce(f, clone(p[f.id])); else if (ex === 'ambos' && f.defaultCombo !== undefined) v[f.id] = clone(f.defaultCombo); }); return v; }
  function isPrefVal(secId, f, val) { if (!f.pref) return false; var p = prefOf(secId); return p[f.id] !== undefined && JSON.stringify(coerce(f, p[f.id])) === JSON.stringify(val); }
  var errSeen = {};
  function call(fn, args, where) {
    if (typeof fn !== 'function') return '';
    try { var r = fn.apply(null, args); return r == null ? '' : r; }
    catch (e) { if (!errSeen[where]) { errSeen[where] = 1; console.error('Error en ' + where, e); } return ''; }
  }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  // Normaliza un valor guardado al tipo del campo (estado/plantillas viejas o corruptas)
  function coerce(f, x) {
    var t = f.type; if (x === null && f.nulo) return null; // «su texto no lo dice» (v1.2.80)
    if (t === 'multi' || t === 'locs') { if (Array.isArray(x)) return x.filter(function (a) { return a != null && a !== ''; }).map(String); return h.has(x) && typeof x !== 'object' ? [String(x)] : []; }
    if (t === 'bool') return x === true || x === 'true' || x === 1;
    if (t === 'num' || t === 'size') { if (x === '' || x == null) return ''; var n = typeof x === 'number' ? x : parseFloat(String(x).replace(',', '.')); return isNaN(n) ? '' : n; }
    if (x == null || typeof x === 'object') x = Array.isArray(x) && x.length ? String(x[0]) : '';
    x = String(x);
    // elección única con opciones fijas: un valor que no está entre las opciones (plantilla/respaldo importado) se descarta
    if ((t === 'chips' || t === 'select') && Array.isArray(f.options) && f.options.length && x !== '' && !optsOf(f).some(function (o) { return o.v === x; })) return '';
    return x;
  }
  // Campos avanzados/poco usados que se pliegan en "Más opciones ▸" (siguen en el informe si tienen valor)
  // Qué hay dentro de cada bloque plegable de parámetros (se muestra entre paréntesis en su título; v1.2.10, Lucho)
  var PARAM_HINT = {
    eda_datos: 'tolerancia, consentimiento, equipo, tipo de luz, ASA, horario, eventos',
    col_datos: 'preparación, tacto rectal, alcance, ileoscopia, retiro, ASA, horario, eventos',
    esofago: 'EES, línea Z, unión esofagogástrica, várices',
    estomago: 'Toronto, Hill, tipo de luz, contenido, pliegues',
    piloro: 'forma, permeabilidad, paso del equipo',
    duodeno: 'alcance, papila, vellosidades',
    eda_proc: 'tiempo de examen'
  };
  var MAS_HINT = { estomago: 'Yagi, Kyoto', eda_datos: 'intubado, anestesia, eritromicina', col_datos: 'intubado, anestesia', alta: 'tipo de paciente, texto propio' };
  var ADV_FIELDS = {
    eda_datos: ['intubado', 'sed_anest', 'eritro'], // contexto siempre a la vista (v1.2.18, Lucho)
    col_datos: ['intubado', 'sed_anest'],
    estomago: ['yagi', 'kyoto_on', 'ky_atr', 'ky_mi', 'ky_pl', 'ky_nod', 'ky_eri'], // EMURA a la vista (v1.2.9, Lucho no lo encontraba)
    alta: ['paciente', 'auto_tx', 'otra']
  };
  // n.º de campos con valor distinto del default (y visibles según sus condiciones)
  function advChanged(fields, v, ctx) {
    var n = 0;
    (fields || []).forEach(function (f) {
      var d = f.default !== undefined ? f.default : emptyVal(f);
      if (JSON.stringify(v[f.id] === undefined ? d : v[f.id]) === JSON.stringify(d)) return;
      if (!showOk(f, v, ctx || {})) return;
      n++;
    });
    return n;
  }
  function sanitize(fields, v) {
    var out = defaults(fields); if (!isObj(v)) return out;
    Object.keys(v).forEach(function (k) { out[k] = v[k]; });
    (fields || []).forEach(function (f) { if (f && f.id && v[f.id] !== undefined) out[f.id] = coerce(f, v[f.id]); });
    return out;
  }
  function upper(s) {
    var u = String(s).toLocaleUpperCase('es');
    u = u.replace(/\bMPDAI\b/g, 'mPDAI'); // PDAI modificado (EII-15)
    // Respetar notación de clasificaciones al pasar a mayúsculas
    u = u.replace(/\b0-(I{1,3}[ABCPS]{0,2}(?:\s*\+\s*I{1,3}[ABCPS]{0,2})*)/g, function (m, g) { return '0-' + g.replace(/(I+)([ABCPS]{1,2})/g, function (x, i, t) { return i + t.toLowerCase(); }); });
    u = u.replace(/\b(FORREST|GOLIGHER|SIEWERT|ZARGAR|KODSI)\s+(I{1,3}V?)([ABC])\b/g, function (m, k, n, l) { return k + ' ' + n + l.toLowerCase(); });
    u = u.replace(/\bKUDO\s+(III|IV|V)([LSIN])\b/g, function (m, n, l) { return 'KUDO ' + n + l.toLowerCase(); }); // Kudo IIIL/IIIs, Vi/Vn
    u = u.replace(/\bH\. PYLORI\b/g, 'H. PYLORI').replace(/(\d)\s?MM\b/g, '$1 mm').replace(/(\d)\s?CM\b/g, '$1 cm');
    u = u.replace(/(\d)\s?ML\b/g, '$1ml'); // HEM-12 (fix-eda): «2ml», no «2 ML»
    u = u.replace(/\bI([0-4])([AB])?\b/g, function (m, n, l) { return 'i' + n + (l ? l.toLowerCase() : ''); }); // Rutgeerts i0-i4, i2a/i2b
    return u;
  }
  var SVG = {
    save: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>',
    search: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    copy: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    plus: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    dup: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/></svg>',
    jar: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3h8v3H8zM7 6h10l-1 15H8z"/><path d="M9 12h6"/></svg>',
    chev: '<svg class="ico chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>',
    reset: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    tpl: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>',
    file: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>',
    moon: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    exit: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    gear: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    print: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    undo: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>'
  };

  // ---------- registry views ----------
  var SEC = {}; R.sections.forEach(function (s) { SEC[s.id] = s; });
  var FIND = {}; R.findings.forEach(function (f) { FIND[f.id] = f; });
  function examList(exam) { return exam === 'ambos' ? ['eda', 'colono'] : [exam]; }
  function sectionsOf(ex) {
    return R.sections.filter(function (s) { return s.exam === ex; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function footerSecs() { return R.sections.filter(function (s) { return s.exam === 'both' || s.kind === 'footer'; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
  function findingsFor(secId) { return R.findings.filter(function (f) { return (f.where || []).indexOf(secId) >= 0; }); }

  // ---------- state ----------
  var settings = Object.assign({ firma: '', conclNum: false, altaDefault: true, theme: '', titles: true, rich: true, confirmCopy: true }, (function (x) { return isObj(x) ? x : {}; })(lsGet(LS.set, {})));
  // otra pestaña guardó ajustes (firma, logo…): tomarlos, para no pisarlos al guardar desde esta
  window.addEventListener('storage', function (e) { if (e.key !== LS.set || !e.newValue) return; var x = null; try { x = JSON.parse(e.newValue); } catch (er) { } if (isObj(x)) { Object.keys(settings).forEach(function (k) { if (!(k in x)) delete settings[k]; }); Object.assign(settings, x); } });
  if (!settings._recMig) { settings.altaDefault = true; settings._recMig = 1; try { localStorage.setItem(LS.set, JSON.stringify(settings)); } catch (e) { } }
  // ---------- gustos: lo que la app recuerda de cada usuario (Lucho, 2026-12-23) ----------
  // `settings` tiene siempre los gustos del usuario activo (settings._de = de quién son). Al cambiar de usuario se guardan en
  // LS.gus = { 'u:<id>' | '-' (sin perfil): { set: {…}, esq: esquema habitual } } y se ponen los del que entra.
  // Solo presentación y partes opcionales: NUNCA hallazgos, datos del paciente ni valores clínicos (nada debe faltar sin que se note).
  // Institución y logo son del equipo; la firma sigue al perfil (perfil.js).
  var GUS = ['mapa', 'mapaEstilo', 'altaDefault', 'medDefault', 'conclNum', 'titles', 'rich', 'confirmCopy', 'hojaPrint', 'theme', 'units', 'sydney', 'autoFrasco', 'allOpen', 'fullCards', 'tipsOpen', 'polFr', 'mov', 'vivo', 'recorrido'];
  var GUS0 = { altaDefault: true, conclNum: false, titles: true, rich: true, confirmCopy: true, theme: '' };
  function gusUsers() { var m = lsGet('endoinforme.v1.medicos', {}), l = (isObj(m) && Array.isArray(m.list) ? m.list : []).filter(function (p) { return isObj(p) && p.id; }), a = l.filter(function (p) { return p.id === m.active; })[0] || l[0]; return { yo: a ? 'u:' + a.id : '-', all: l.map(function (p) { return 'u:' + p.id; }) }; }
  function gusAll() { var g = lsGet(LS.gus, {}); return isObj(g) ? g : {}; }
  function gusPack() { var o = {}; GUS.forEach(function (k) { if (settings[k] !== undefined) o[k] = clone(settings[k]); }); return { set: o, esq: clone(prefAll()) }; }
  function gusSync() {
    var U = gusUsers(), de = settings._de; if (de === U.yo) return false;
    var G = gusAll();
    if (de === undefined) { // primera vez: hasta ahora los ajustes eran del equipo; cada usuario que ya existe parte con ellos
      var viejo = lsGet('endoinforme.v1.sinMapa', {}), base = gusPack();
      U.all.concat(U.yo === '-' ? ['-'] : []).forEach(function (k) { if (isObj(G[k])) return; G[k] = clone(base); if (isObj(viejo) && viejo[k]) G[k].set.mapa = false; });
      try { localStorage.removeItem('endoinforme.v1.sinMapa'); } catch (e) { }
    } else if (de === '-' && !isObj(G[U.yo])) { G[U.yo] = gusPack(); delete G['-']; } // creó su perfil: conserva lo que ya había elegido
    else if (de === '-' || U.all.indexOf(de) >= 0) G[de] = gusPack();
    Object.keys(G).forEach(function (k) { if (k !== '-' && U.all.indexOf(k) < 0) delete G[k]; }); // perfiles eliminados
    var g = isObj(G[U.yo]) ? G[U.yo] : {}, S = Object.assign({}, GUS0, isObj(g.set) ? g.set : {});
    GUS.forEach(function (k) { if (S[k] === undefined) delete settings[k]; else settings[k] = clone(S[k]); });
    settings._de = U.yo;
    lsSet(LS.pref, isObj(g.esq) ? g.esq : {}); lsSet(LS.gus, G); lsSet(LS.set, settings);
    return true;
  }
  // cambió el usuario activo (perfil.js): sus gustos al tiro, sin tocar lo ya escrito en el informe en curso
  function gusUser() { if (!gusSync()) return; try { applyTheme(); if (state && $('#paper') && !document.body.classList.contains('at-home')) renderAll(); } catch (e) { console.error(e); } document.dispatchEvent(new CustomEvent('endo:gustos')); }
  function gusOn(k) { return settings[k] !== false; }
  // guarda el gusto y avisa; «Solo en este» lo deja como estaba para los próximos informes. En una plantilla no se aprende nada
  function gusSet(k, v, si, no, solo) {
    if (tplEdit || gusOn(k) === v) return false;
    var de = settings._de;
    var put = function (x) { if (x && !(k in GUS0)) delete settings[k]; else settings[k] = x; lsSet(LS.set, settings); document.dispatchEvent(new CustomEvent('endo:gustos')); };
    put(v); toast(v ? si : no, 7000, { label: 'Solo en este', fn: function () { if (settings._de === de) put(!v); if (solo) solo(); save(); toast('Listo: solo en este informe', 2500); } });
    return true;
  }
  function footKey(s) { return s.med ? 'medDefault' : 'altaDefault'; }
  // Ajustes: lista de lo recordado, cada cosa se olvida con un clic
  function gusList() {
    var L = [], off = function (k, t) { if (!gusOn(k)) L.push([t, function () { if (k in GUS0) settings[k] = true; else delete settings[k]; }]); };
    off('mapa', 'Informes sin mapa de hallazgos'); off('vivo', 'Informes sin código QR'); off('recorrido', 'Sin el recorrido al terminar'); off('altaDefault', 'Informes sin indicaciones al alta'); off('medDefault', 'Sin hoja aparte para el médico');
    if (Object.keys(prefAll()).some(function (k) { return isObj(prefAll()[k]) && Object.keys(prefAll()[k]).length; })) L.push(['Tu esquema habitual de fármacos y dosis', function () { lsSet(LS.pref, {}); }]);
    if (settings.sydney) L.push(['Sydney en ' + settings.sydney + (String(settings.sydney) === '1' ? ' frasco' : ' frascos'), function () { delete settings.sydney; }]);
    var u = isObj(settings.units) ? Object.keys(settings.units).filter(function (f) { return UNIT_FAM[f] && unitName(f) !== UNIT_FAM[f][0][0]; }) : [];
    if (u.length) L.push(['Unidades: ' + u.map(unitName).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', '), function () { delete settings.units; }]);
    if (Array.isArray(settings.polFr)) L.push(['Tus franjas de técnica en el tablero de pólipos', function () { delete settings.polFr; }]);
    if (settings.mov === 'min') L.push(['Movimiento reducido', function () { delete settings.mov; }]);
    if (settings.theme === 'dark') L.push(['Tema oscuro', function () { settings.theme = ''; }]);
    return L;
  }
  function gusPanel() {
    var w = el('div', { class: 'gus' });
    var draw = function () {
      w.innerHTML = ''; var L = gusList();
      w.appendChild(el('b', { text: 'Lo que la app recuerda de ti' }));
      w.appendChild(el('small', { text: L.length ? 'Vale para tus informes nuevos, solo en tu usuario y en este equipo. Toca ✕ para olvidarlo.' : 'Si quitas el mapa, las indicaciones al alta o la hoja para el médico, la app lo recuerda para tus próximos informes. Lo verás aquí.' }));
      if (L.length) w.appendChild(el('div', { class: 'gusl' }, L.map(function (x) {
        return el('span', { class: 'gusi' }, [el('span', { text: x[0] }), el('button', { type: 'button', text: '✕', title: 'Olvidar', 'aria-label': 'Olvidar: ' + x[0], onclick: function () { x[1](); lsSet(LS.set, settings); applyTheme(); if (!document.body.classList.contains('at-home')) renderAll(); document.dispatchEvent(new CustomEvent('endo:gustos')); toast('Olvidado: ' + x[0], 2500); } })]);
      })));
    };
    draw(); w._draw = draw; return w;
  }
  gusSync();
  function recTitle(ex) { ex = ex || []; var e = ex.indexOf('eda') >= 0, c = ex.indexOf('colono') >= 0; return e && c ? 'Recomendaciones post-endoscopia y post-colonoscopia' : c ? 'Recomendaciones post-colonoscopia' : 'Recomendaciones post-endoscopia'; }
  var usage = (function (x) { return isObj(x) ? x : {}; })(lsGet(LS.use, {}));
  var lastLoc = (function (x) { return isObj(x) ? x : {}; })(lsGet(LS.loc, {}));
  var state, undoStack = [];
  function freshState(exam) {
    var st = { exam: exam || 'eda', sections: {}, frascos: [], conclHidden: {}, conclExtra: [], conclOv: {}, conclOrder: {}, _rid: uid() + uid() };
    ensure(st); return st;
  }
  // hallazgos que se separaron por sección: borradores y plantillas antiguas se migran solos
  var FID_MIG = {
    col_proc: { tx_dilatacion: 'tx_dilatacion_col', tx_apc: 'tx_apc_col', tx_cromo: 'tx_cromo_col', tx_stent: 'tx_stent_col' },
    esofago: { x_fistula: 'x_fistula_eso', hem_dieulafoy: 'hem_dieulafoy_eso' },
    estomago: { x_fistula: 'x_fistula_est' }, duodeno: { x_fistula: 'x_fistula_duo' },
    ileon: { hem_dieulafoy: 'hem_dieulafoy_col' }, colon: { hem_dieulafoy: 'hem_dieulafoy_col' }, recto: { hem_dieulafoy: 'hem_dieulafoy_col' }
  };
  function ensure(st) {
    if (!isObj(st)) st = {};
    if (!EXAMS[st.exam] && st.exam !== 'ambos') st.exam = 'eda';
    if (!isObj(st.sections)) st.sections = {};
    st.frascos = (Array.isArray(st.frascos) ? st.frascos : []).filter(isObj);
    st.conclHidden = isObj(st.conclHidden) ? st.conclHidden : {};
    st.conclExtra = (Array.isArray(st.conclExtra) ? st.conclExtra : []).filter(isObj);
    st.conclOv = isObj(st.conclOv) ? st.conclOv : {};
    st.conclOrder = isObj(st.conclOrder) ? st.conclOrder : {};
    Object.keys(st.sections).forEach(function (k) { if (!SEC[k]) delete st.sections[k]; });
    R.sections.forEach(function (s) {
      var ss = st.sections[s.id] = isObj(st.sections[s.id]) ? st.sections[s.id] : {};
      ss.v = isObj(ss.v) ? sanitize(s.fields, ss.v) : secDefaults(s, st.exam);
      var mig = FID_MIG[s.id] || {};
      (Array.isArray(ss.findings) ? ss.findings : []).forEach(function (fi) { if (isObj(fi) && mig[fi.fid] && FIND[mig[fi.fid]]) fi.fid = mig[fi.fid]; });
      ss.findings = (Array.isArray(ss.findings) ? ss.findings : []).filter(function (fi) { return isObj(fi) && FIND[fi.fid]; });
      var seen = {};
      ss.findings.forEach(function (fi) { if (!fi.uid || seen[fi.uid]) fi.uid = uid(); seen[fi.uid] = 1; fi.v = sanitize(FIND[fi.fid].fields, fi.v); });
      if (typeof ss.note !== 'string') ss.note = ss.note == null ? '' : String(ss.note);
      if (s.kind === 'footer' && ss.on == null) ss.on = gusOn(footKey(s));
    });
    st.frascos.forEach(function (f) {
      f.uid = f.uid || uid(); f.sitio = f.sitio == null ? '' : String(f.sitio);
      // frasco de plantilla que depende de un hallazgo (de: fid): queda ligado y se va con él
      if (f.de) { Object.keys(st.sections).some(function (k) { return st.sections[k].findings.some(function (fi) { if (fi.fid !== f.de) return false; f.src = fi.uid + '#b'; f.btn = true; return true; }); }); delete f.de; }
    });
    st.conclExtra.forEach(function (c) { c.uid = c.uid || uid(); c.text = c.text == null ? '' : String(c.text); });
    return st;
  }
  // Pre-notas abiertas en edición: se guardan solas (como "Listo") antes de cualquier cambio o redibujo
  var openEdits = {};
  function commitEdits() { Object.keys(openEdits).forEach(function (u) { var f = openEdits[u]; delete openEdits[u]; try { f(true, true); } catch (e) { console.error(e); } }); }
  function foto1(c) { if (!c._snap) { snapshot(); c._snap = 1; } } // Ctrl+Z tras escribir en un cuadro deshace lo escrito, no el paso anterior
  function snapshot() { commitEdits(); undoStack.push(JSON.stringify({ s: state, p: patient })); if (undoStack.length > 60) undoStack.shift(); }
  // cronómetro de retiro: Ctrl+Z no lo borra ni lo retrocede; solo deshacer «Terminar» devuelve el tiempo (en pausa)
  function retUndo(s) {
    if (!state || s._rid !== state._rid) return;
    var c = state._ret, r = s._ret;
    if (c && (c.t0 || c.acc)) s._ret = c; else s._ret = { acc: r && r.fin ? r.acc || 0 : 0, t0: 0 };
  }
  // el paciente solo vuelve si se deshace hacia otro informe: dentro del mismo, Ctrl+Z no borra lo escrito
  function popUndo(peek, solo) { var x = JSON.parse(peek ? undoStack[undoStack.length - 1] : undoStack.pop()); if (isObj(x) && isObj(x.s) && 's' in x && 'p' in x) { if (solo) return x.s; retUndo(x.s); if (isObj(x.p) && x.s._rid !== state._rid) { patient = x.p; renderMemb(); } return x.s; } return x; }
  function undo() { try { if (window.EndoUI.tinta) window.EndoUI.tinta.cierra(); } catch (e) { } if (!undoStack.length) return toast('Nada que deshacer'); if (tplEdit && undoStack.length <= (tplEdit.u0 || 0)) return toast('Nada que deshacer en la plantilla');
    var sal = null, ea = null, dn = null; try { var pk = popUndo(true, true); if (isObj(pk) && pk._rid !== state._rid) { ea = estSaca(pk._rid); sal = estacionar(); } } catch (e) { } // vuelve a otro informe: el que estaba en la mesa queda estacionado
    var cp0 = state._cp, r0 = state._rid; state = ensure(popUndo()); if (cp0 && state._rid === r0) state._cp = cp0; /* lo último copiado sigue siendo lo último copiado */ ea = ea || estSaca(state._rid);
    if (state._rid !== r0) { if (ea && ea.aj) state = ensure(ea.s); else if (ea) state._vv = ea.s._vv; var V = otras(state, Math.max(DRT, ea ? ea.t : 0)), Rv = state._rid; dn = V.s !== state; if (dn) state = ensure(V.s); /* la otra ventana lo siguió escribiendo: vale lo último */ if (V.L.length) { otroId(state); V.L.forEach(function (y) { pon2(y); }); estSave(); avisaDos(state.exam); } if (dn || V.L.length || ea && ea.aj) { sinPasos(Rv); VF = { r: state._rid, f: estFirma(state) }; } try { document.dispatchEvent(new CustomEvent('endo:newreport', { detail: { undo: 1 } })); } catch (e) { } } renderAll(); if (ea) estFotos(ea); toast(sal ? 'Deshecho · ' + estNombre(sal).exam + ' quedó estacionada' : 'Deshecho'); }
  // Con «Informe vivo» o «El primer minuto» abiertos, los atajos de la app no actúan detrás (auditoría 1.2.80)
  window.addEventListener('keydown', function (e) {
    if (document.querySelector('.tutov')) { e.stopImmediatePropagation(); window.EndoUI.tutor.tecla(e); return; } // «Ver cómo funciona» va encima de todo: sus teclas son solo suyas
    if (!document.querySelector('.vivo,.prim') || document.querySelector('.nubov') || /^(Escape|Tab|Control|Meta|Alt|Shift|AltGraph)$/.test(e.key)) return;
    var t = e.target || {}, campo = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') && t.type !== 'number', gr = e.getModifierState && e.getModifierState('AltGraph'), z = (e.ctrlKey || e.metaKey) && !gr, k = String(e.key).toLowerCase();
    if (z && k === 'enter' && document.querySelector('.prim')) return; // «Leer mi informe»
    if (z && /^[acvxzy+\-0r]$/.test(k) && !(k === 'z' && !campo) && !(k === 'c' && e.shiftKey)) { if (!campo && k !== 'c' && k !== 'r') e.stopImmediatePropagation(); else if (campo) e.stopPropagation(); return; }
    if (z || /^f([2-46-9]|10)$/.test(k) || (e.altKey && !gr) || (!campo && /^[\/?]$/.test(k))) { e.stopImmediatePropagation(); if (z || !campo) e.preventDefault(); }
  }, true);
  var DRAFT_MAX = 24 * 3600e3; function putDraft() { anota(state); if (estAjeno() === false) { DRR = state._rid; return; } lsSet(LS.draft, state); try { localStorage.setItem(LS.draft + 'R', DRR = state && state._rid || ''); } catch (e) { } try { localStorage.setItem(LS.draft + 'T', String(DRT = Date.now())); } catch (e) { } } // el borrador vence a las 24 h (Lucho, 2026-12-13)
  var saveT; function save() { clearTimeout(saveT); saveT = setTimeout(function () { saveT = null; if (!(tplEdit && tplEdit.keep)) putDraft(); }, 250); }
  // al cerrar u ocultar la pestaña, guardar lo pendiente de inmediato (no perder el último clic)
  function flushSave() { if (saveT) { clearTimeout(saveT); saveT = null; if (!(tplEdit && tplEdit.keep)) putDraft(); } }
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushSave(); });

  // ---------- report model ----------
  function headerVals(ex) { var hs = sectionsOf(ex).filter(function (s) { return s.kind === 'header'; })[0]; return hs && state.sections[hs.id] ? state.sections[hs.id].v : {}; }
  function ctxOf(s, ex, extra) {
    var vals = {}; Object.keys(state.sections).forEach(function (k) { vals[k] = state.sections[k].v; });
    var exams = examList(state.exam);
    return Object.assign({ section: s.id, sectionTitle: s.title, exam: ex, exams: exams, combined: exams.length > 1, header: headerVals(ex), values: vals, sections: state.sections, edad: patient.edad }, extra || {});
  }
  // Contexto para show(v, ctx) de los campos: examen(es), sección y hallazgos presentes en ella
  function fieldCtx(s, ex, fi) {
    var ss = state.sections[s.id] || {}, ids = (ss.findings || []).map(function (x) { return x.fid; });
    var e = ex || (s.exam === 'both' ? examList(state.exam)[0] : s.exam);
    return ctxOf(s, e, { hasFindings: ids.length > 0, findingIds: ids, finding: fi ? fi.fid : undefined });
  }
  function showOk(f, v, ctx) { if (!f) return false; if (typeof f.show !== 'function') return true; try { return !!f.show(v, ctx); } catch (e) { return true; } }
  // Texto editado a mano en la tarjeta: mantiene al día la numeración (#n)
  // base = texto automático de cuando se editó: solo se cambia su propio número, no la mención de otra lesión
  function ovTag(t, tag, base) {
    if (!tag) return String(t);
    var own = String(base == null ? '' : base).match(/\(#\d+\)/);
    return own ? String(t).split(own[0]).join(tag) : String(t).replace(/\(#\d+\)/g, tag);
  }
  // Comparar textos automáticos sin la numeración (#n), que cambia al agregar o quitar hallazgos
  function noNum(t) { return String(t).replace(/#\d+/g, '#'); }
  // contracciones y comas que deja el armado por piezas («de el ángulo», «,,»)
  function pulir(t) { return String(t).replace(/(^|\s)de el(?= [a-záéíóúñ])/g, '$1del').replace(/,\s*,/g, ','); }
  var ovSkip = {}; // secciones cuyo texto normal propio no se usa porque se marcó un dato anormal
  var conclStale = []; // líneas de conclusión editadas cuyo texto automático cambió (último build)
  function build() {
    var exams = examList(state.exam), n = 0, out = { blocks: [], frascos: [], footer: [], medrec: null };
    conclStale = [];
    exams.forEach(function (ex) {
      var blk = { exam: ex, title: TITLES[ex], header: [], body: [], concl: [], hasFind: false, bodyConcl: 0, normals: [] };
      sectionsOf(ex).forEach(function (s) {
        var ss = state.sections[s.id]; if (!ss) return;
        if (ss.hide && !ss.findings.length && !h.has(ss.note)) return; // modo de contexto: segmento que no aplica (ej. colon en pouch)
        var fs = ss.findings.map(function (fi) {
          var def = FIND[fi.fid], v = Object.assign({}, fi.v);
          if (def.numbered) { n++; v._tag = '(#' + n + ')'; fi._tag = v._tag; } else { fi._tag = ''; v._tag = ''; }
          var ctx = ctxOf(s, ex);
          var at = String(call(def.text, [v, h, ctx], def.id + '.text')).trim(), ac = String(call(def.concl, [v, h, ctx], def.id + '.concl')).trim();
          if (v._ucm) { at = mmToCm(at); ac = mmToCm(ac); } // dictado en cm: el informe lo dice en cm (Lucho)
          if (v._tal) at = sinCort(at); // traído de un texto: sin las frases de cortesía que ese texto no dijo
          at = pulir(at); ac = pulir(ac);
          fi._at = at; fi._ac = ac;
          // rango de gravedad declarativo opcional (def.rank número o función (v, ctx)); si no, lo infiere el texto
          var rk = typeof def.rank === 'function' ? call(def.rank, [v, ctx], def.id + '.rank') : def.rank;
          return { fi: fi, def: def, rank: typeof rk === 'number' ? rk : undefined, text: fi.ot != null ? ovTag(fi.ot, v._tag, fi.ob) : at, concl: fi.oc != null ? ovTag(fi.oc, v._tag, fi.ob) : ac };
        });
        var nh = !!ss.nHall && s.kind !== 'header' && h.has(ss.note); // la nota describe un hallazgo (texto traído tal cual, «Traer mi informe»): la sección no se dice normal y va en la conclusión
        var ctx = ctxOf(s, ex, { hasFindings: fs.length > 0 || nh, nHall: nh, findingIds: fs.map(function (x) { return x.def.id; }) });
        var base = String(call(s.text, [ss.v, h, ctx], s.id + '.text')).trim();
        // texto normal propio del médico (pegado desde su plantilla): reemplaza la descripción normal si la sección no tiene hallazgos
        var sc = call(s.concl, [ss.v, h, ctx], s.id + '.concl'); sc = (Array.isArray(sc) ? sc : [sc]).filter(h.has).map(pulir);
        // …salvo que el médico haya marcado después un dato anormal (Kimura) o un examen incompleto: ahí manda lo marcado (auditoría 1.2.71)
        if (s.kind !== 'header' && !fs.length && !nh && h.has(ss.ovNormal)) {
          var ovOff = !ss.ovHall && (sc.length > 0 || (s.id === 'colon' && ((state.sections.col_datos || {}).v || {}).alcance === 'incompleto'));
          ovSkip[s.id] = ovOff; if (!ovOff) base = String(ss.ovNormal).trim();
        } else delete ovSkip[s.id];
        // Modo sala, «No los exploré»: si después se agrega un hallazgo, lo no explorado sigue dicho
        if (isObj(ss.nx) && (fs.length || nh) && h.has(ss.ovNormal) && h.has(ss.nx.no) && String(ss.ovNormal).indexOf(ss.nx.no) >= 0 && String(ss.note || '').indexOf(ss.nx.no) < 0) base += (base.indexOf('\u0001') < 0 ? '\u0001' : ' ') + ss.nx.no;
        base = pulir(base);
        if (s.kind === 'header') {
          base.split('\n').filter(h.has).forEach(function (l) { blk.header.push(l.trim()); });
          if (h.has(ss.note)) blk.header.push(ss.note.trim());
          sc.forEach(function (c, i) { blk.concl.push({ key: s.id + ':' + i, text: c }); });
          return;
        }
        // texto de sección con marcador \u0001: lo que sigue se escribe después de los hallazgos (orden anatómico)
        var bi = base.indexOf('\u0001'), after = '';
        if (bi >= 0) { after = base.slice(bi + 1).trim(); base = base.slice(0, bi).trim(); if (!fs.length && !nh) { base = (base + ' ' + after).trim(); after = ''; } }
        var parts = [base].concat(fs.map(function (x) { return x.text; })).concat(nh ? [ss.note, after] : [after, ss.note]).filter(h.has);
        if (parts.length) blk.body.push({ id: s.id, title: h.has(ss.title) ? ss.title : s.title, text: parts.join(' ').replace(/\s+\n/g, '\n') });
        if (fs.length || nh) blk.hasFind = true;
        var lines = [];
        sc.forEach(function (c, i) { lines.push({ key: s.id + ':' + i, text: c }); });
        fs.forEach(function (x) { if (h.has(x.concl)) lines.push({ key: x.fi.uid, text: x.concl, rank: x.rank, tag: x.fi._tag, fi: x.fi }); });
        if (nh) String(ss.note).split(/\.\s+|\n+/).map(function (t) { return t.replace(/[.\s]+$/, '').trim(); }).filter(h.has).forEach(function (t, i) { lines.push({ key: s.id + ':nota' + i, text: t }); });
        if (!fs.length && !nh && s.conclNormal) {
          var cn = call(s.conclNormal, [ss.v, h, ctx], s.id + '.conclNormal'); (Array.isArray(cn) ? cn : [cn]).filter(h.has).forEach(function (c, i) { blk.normals.push({ key: s.id + ':n' + i, text: c }); });
        }
        if (s.kind !== 'proc') blk.bodyConcl += lines.length;
        blk.concl = blk.concl.concat(lines);
      });
      if (!blk.hasFind) blk.concl = blk.concl.concat(blk.normals);
      var hdrConcl = blk.concl.filter(function (c) { var sid = c.key.split(':')[0]; return SEC[sid] && SEC[sid].kind === 'header'; });
      var rest = blk.concl.filter(function (c) { return hdrConcl.indexOf(c) < 0; });
      var procLike = rest.filter(function (c) { var sid = c.key.split(':')[0]; return /proc$/.test(sid); });
      var clinical = rest.filter(function (c) { return procLike.indexOf(c) < 0; });
      if (!clinical.length && !hdrConcl.length) clinical.unshift({ key: 'normal:' + ex, text: NORMAL[ex] + (ex === 'eda' && [].concat(((state.sections.eda_datos || {}).v || {}).indicacion || []).indexOf('HDA') >= 0 ? ', SIN FUENTE DE SANGRADO IDENTIFICADA' : '') });
      // conclusión normal propia (plantilla pegada): solo si el examen no tiene hallazgos
      var cno = isObj(state.conclNormOv) && state.conclNormOv[ex];
      var cnOff = clinical.some(function (c) { return c.key.indexOf('normal:') !== 0 && !/:n\d+$/.test(c.key); }) || hdrConcl.some(function (c) { return /incomplet|inadecuad/i.test(c.text); });
      if (cnOff && h.has(cno) && sectionsOf(ex).some(function (s) { return (state.sections[s.id] || {}).ovHall; })) cnOff = false; // su texto describe hallazgos: su conclusión se respeta
      if (cnOff && h.has(cno) && cno === state._nxc && !state.conclExtra.some(function (c) { return c.text === cno; })) clinical.push({ key: 'nx:' + ex, text: cno }); // el examen sigue incompleto aunque ahora tenga un hallazgo
      if (!blk.hasFind && h.has(cno) && !cnOff) clinical = String(cno).split(/\n+/).map(function (t) { return t.replace(/^\s*(\d+[.)-]+|[-•*·])\s*/, '').trim(); }).filter(h.has).map(function (t, i) { return { key: 'normov:' + ex + ':' + i, text: t }; });
      // orden jerárquico: 0 neoplasia/sospecha (incl. "aspecto neoplásico"), 1 sangrado/hemostasia, 2 lesión relevante,
      // 3 resto, 4 anatomía postquirúrgica y hallazgos menores; dentro de cada nivel se mantiene el orden anatómico
      var NEGQ = /\b(sin|no se observa|no hay|descartar)\b[^.]{0,40}$/i;
      var RANK = [
        [0, /neopl[aá]si|lesi[oó]n tumoral|lesi[oó]n superficial|c[aá]ncer|carcinoma|borrmann|malign|linfoma|tumor neuroendocrino|adenoma|ampuloma|displasia|nice 3|jnet 3|invasi[oó]n/i],
        [1, /forrest\s+(ia|ib|iia|iib)\b|hemostasia|sangrado (activo|persistente)|sin fuente|vaso visible|co[aá]gulo adherido|estigmas? de sangrado|zargar (iiib|iv)\b|necro|v[oó]lvulo|sangrado diverticular/i],
        [4, /lipomatos|linfangioma/i], // "lesión subepitelial … de aspecto lipomatoso": benigna, va al final aunque diga "subepitelial"
        [2, /[úu]lcera|barrett|extensi[oó]n lateral|v[aá]rices (?!esof[aá]gicas erradicadas)|atr[oó]fic|metaplasia|eggim|eosinof|los [aá]ngeles [cd]\b|grado [cd] de los [aá]ngeles|estenosis|gave|enteropat|subepitelial|cuerpo extra|acalasia|portal hipertensiva grave|f[ií]stula|piecemeal|fragmentada|colitis|crohn|\b([1-9]\d) mm/i],
        [4, /^(bypass|gastrectom|manga|funduplicatura|billroth|gastrostom|banda g|bal[oó]n|diverticulosis|enfermedad diverticular|hemorroides|plicomas?|melanosis|lipoma|papila anal|linfangioma|hiperplasia nodular)/i]
      ];
      var sev = function (c) {
        if (typeof c.rank === 'number') return c.rank;
        var t = String(c.text || '').replace(/\b(sin|no se observa|no hay)\s+(signos de\s+)?sangrado activo/gi, '')
          // (sin «lookbehind» en las regex: Safari/WebKit < 16.4, p. ej. macOS Monterey, no lo entiende y dejaba la app en blanco)
          .replace(/vigilancia de displasia|\bsin (vaso visible|estigmas? de sangrado|signos de necro)/gi, '');
        for (var i = 0; i < RANK.length; i++) { var m = t.match(RANK[i][1]); if (m && !(RANK[i][0] === 0 && NEGQ.test(t.slice(Math.max(0, m.index - 45), m.index)))) return RANK[i][0]; }
        return 3;
      };
      // orden anatómico del recorrido (del primer hallazgo al último), sin reordenar por gravedad (Lucho, v1.2.33)
      void sev;
      blk.concl = clinical.concat(procLike).concat(hdrConcl);
      state.conclExtra.filter(function (c) { return (c.exam || exams[0]) === ex; }).forEach(function (c) { blk.concl.push({ key: 'x:' + c.uid, text: c.text, extra: c, blank: !h.has(c.text) }); });
      blk.concl.forEach(function (c) {
        c.text = upper(c.text).replace(/\.\s*$/, ''); c.auto = c.text;
        // líneas de sección (clave "sección:posición"): la exclusión y la edición guardan el texto automático
        // de ese momento y solo se aplican si la línea sigue siendo la misma (si no, se correrían a otra línea)
        var byPos = c.key.indexOf(':') >= 0, hd = state.conclHidden[c.key];
        c.off = !!hd && (typeof hd !== 'string' || !byPos || noNum(hd) === noNum(c.auto));
        var ov = state.conclOv[c.key], ot = isObj(ov) ? ov.t : ov, oa = isObj(ov) ? ov.auto : null;
        if (!c.extra && typeof ot === 'string' && h.has(ot)) {
          var same = oa == null || noNum(oa) === noNum(c.auto);
          if (same || !byPos) { c.text = ovTag(ot.trim(), c.tag, oa).replace(/\.\s*$/, ''); c.edited = true; }
          if (!same && !byPos) { c.stale = true; if (c.fi) conclStale.push({ fi: c.fi, concl: true, sid: '', label: ((FIND[c.fi.fid] || {}).label || c.fi.fid) + ' (conclusión)' }); }
        }
      });
      blk.concl = applyOrder(blk.concl, state.conclOrder[ex]);
      // colonoscopia: no repetir en los datos lo que el cuerpo ya dice (alcance, ileoscopia, retrovisión; Lucho, v1.2.36)
      if (ex === 'colono') {
        var bt = blk.body.map(function (x) { return x.text; }).join('\n');
        blk.header = blk.header.filter(function (l) {
          if (/^Alcance: Ciego/.test(l)) return !/hasta ciego/i.test(bt);
          if (/^Alcance: Anastomosis/.test(l)) return !/hasta la anastomosis/i.test(bt);
          if (/^Ileoscopia: Sí/.test(l)) return !/Se intuba (el )?(neo)?íleon/i.test(bt);
          if (/^Retrovisión rectal:/.test(l)) return !/retrovisión/i.test(bt);
          return true;
        });
        // orden de la ficha (Lucho, v1.2.36): indicación, médico que deriva, premedicación y consentimiento; luego
        // preparación, inspección y tacto; el cuerpo; y al final tiempo de retiro y eventos adversos
        var POST = /^(Alcance|Ileoscopia|Retrovisión rectal|Tiempo de retiro|Longitud de inserción|Eventos adversos|Duración|Hora de)/, MID = /^(Preparación|Inspección anal|Tacto rectal)/;
        var pre = blk.header.filter(function (l) { return !POST.test(l) && !MID.test(l); }), mid = blk.header.filter(function (l) { return MID.test(l); });
        var PO = ['Alcance', 'Ileoscopia', 'Retrovisión', 'Tiempo de retiro', 'Longitud', 'Hora', 'Duración', 'Eventos'], po = function (l) { for (var i = 0; i < PO.length; i++) if (l.indexOf(PO[i]) === 0) return i; return 99; };
        blk.post = blk.header.filter(function (l) { return POST.test(l); }).map(function (l, i) { return [po(l), i, l]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
        blk.header = pre.length && mid.length ? pre.concat([''], mid) : pre.concat(mid);
      }
      out.blocks.push(blk);
    });
    // solo se numeran los frascos con sitio escrito (un frasco vacío no deja un salto en la numeración)
    frActive().filter(function (f) { return h.has(f.sitio); }).forEach(function (f, i) {
      var nn = parseInt(f.n, 10);
      out.frascos.push('Frasco ' + (i + 1) + ': ' + h.cap(f.sitio.trim().replace(/\.$/, '')) + (nn > 0 ? ', ' + nn + ' muestra' + (nn > 1 ? 's' : '') : '') + '.');
    });
    // test de ureasa en su propia línea tras el cuerpo de la EDA (v1.2.32, Lucho)
    out.blocks.forEach(function (b) {
      var ep = b.exam === 'eda' && state.sections.eda_proc, u = ep && ep.v && ep.v.ureasa;
      b.ureasa = !ep ? '' : u === 'pos' ? 'SÍ (POSITIVO)' : u === 'neg' ? 'SÍ (NEGATIVO)' : 'NO'; // «TEST DE UREASA: NO / SÍ (NEGATIVO)» (Lucho, v1.2.33)
    });
    footerSecs().forEach(function (s) {
      var ss = state.sections[s.id]; if (!ss || !ss.on) return;
      var fv = clone(ss.v);
      // si hay frascos, marcar automáticamente "retirar biopsias" (salvo que el usuario lo haya desmarcado)
      if (frActive().some(function (f) { return h.has(f.sitio); }) && !ss._noAutoBx) (s.fields || []).forEach(function (f) { if (f.type === 'multi' && optsOf(f).some(function (o) { return o.v === 'biopsias'; }) && (fv[f.id] || []).indexOf('biopsias') < 0) { var ord = optsOf(f).map(function (o) { return o.v; }); fv[f.id] = (fv[f.id] || []).concat('biopsias').sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); }); } });
      var t = String(call(s.text, [fv, h, ctxOf(s, exams[0], { hasFindings: false, nFrascos: frActive().filter(function (f) { return h.has(f.sitio); }).length, exams: exams })], s.id + '.text')).trim();
      if (h.has(ss.note)) t = (t ? t + '\n' : '') + ss.note.trim();
      // hoja aparte para el médico (no va en el informe; Lucho, v1.2.33)
      if (t && s.med) out.medrec = { id: s.id, title: 'Recomendaciones para el médico tratante', text: t };
      else if (t) out.footer.push({ id: s.id, title: s.id === 'alta' ? recTitle(exams) : s.title, text: t });
    });
    // unidades pegadas al número en todo el informe: «5mg», «100µg», «10mm», «25cm» (Lucho, v1.2.33)
    out.blocks.forEach(function (b) {
      b.header = b.header.map(unitTight); b.post = (b.post || []).map(unitTight);
      b.body.forEach(function (x) { x.text = unitTight(x.text); });
      b.concl.forEach(function (c) { c.text = unitTight(c.text); });
    });
    out.frascos = out.frascos.map(unitTight);
    out.footer.forEach(function (f) { f.text = unitTight(f.text); });
    if (out.medrec) out.medrec.text = unitTight(out.medrec.text);
    return out;
  }
  // familias de unidades: [nombre, factor desde la unidad base]
  var UNIT_FAM = { len: [['mm', 1], ['cm', 0.1]], lcm: [['cm', 1], ['mm', 10]], fen: [['µg', 1], ['mcg', 1], ['mg', 0.001]] };
  // medidas en cm de tamaño/extensión (no distancias desde la arcada o el margen anal, ni íleon explorado): cm ⇄ mm (v1.2.41)
  var CM_FIX = /distancia|arcada|margen|desde|^l[íi]nea z|fin de pliegues|pinzamiento|islote|inserci[óo]n|explorad|tatuaje|reservorio|mu[ñn][óo]n|ADS|narina|torsi[óo]n|extremo proximal|anastomosis a|v[áa]lvula|praga/i, CM_FIXH = /cm desde|desde (la )?arcada|desde (el )?margen/i;
  function unitFam(f) {
    if (f.type === 'num' && f.unit === 'cm' && !CM_FIX.test(f.label || '') && !CM_FIXH.test(f.hint || '') && !(f.min >= 10)) return 'lcm'; if (f.type === 'size' && (!f.unit || f.unit === 'mm')) return 'len'; if (f.type === 'num' && f.unit === 'mm') return 'len'; if (f.type === 'num' && f.unit === 'µg') return 'fen'; return null; }
  function unitName(fam) { var u = (settings.units || {})[fam], L = UNIT_FAM[fam]; return L.some(function (x) { return x[0] === u; }) ? u : L[0][0]; }
  function unitK(fam) { var u = unitName(fam); return UNIT_FAM[fam].filter(function (x) { return x[0] === u; })[0][1]; }
  function numES(x) { return String(+x.toFixed(3)).replace('.', ','); }
  var UN = '(\\d+(?:,\\d+)?)';
  function unitConv(t) {
    if (typeof t !== 'string') return t;
    var cv = function (k) { return function (n) { return numES(parseFloat(n.replace(',', '.')) * k); }; };
    if (unitName('len') === 'cm') {
      var c = cv(0.1), pair = function (m, a, sep, b) { return c(a) + sep + c(b) + 'cm'; };
      t = t.replace(new RegExp(UN + '(\\s*(?:×|x|a|-|y)\\s*)' + UN + '[ \\u00a0]?mm(?![A-Za-z])', 'g'), pair)
        .replace(new RegExp(UN + '[ \\u00a0]?mm(?![A-Za-z])', 'g'), function (m, a) { return c(a) + 'cm'; });
    }
    if (unitName('lcm') === 'mm') // tamaños < 10 cm escritos en mm; no las distancias ni los umbrales de las guías («≥ 3 cm»)
      t = t.replace(new RegExp(UN + '[ \\u00a0]?cm(?![A-Za-z])(?! del margen| de la arcada| de la l[íi]nea| del orificio)', 'g'), function (m, a, off, str) {
        var x = parseFloat(a.replace(',', '.')), pv = str.slice(Math.max(0, off - 3), off);
        return x < 10 && !/(?:[≥≤<>]\s*|\ba )$/.test(pv) ? numES(x * 10) + 'mm' : m;
      });
    var fu = unitName('fen');
    if (fu === 'mcg') t = t.replace(/µg(?![A-Za-z])/g, 'mcg');
    if (fu === 'mg') t = t.replace(new RegExp(UN + '[ \\u00a0]?µg(?![A-Za-z\\/])', 'g'), function (m, a) { return cv(0.001)(a) + 'mg'; });
    return t;
  }
  // tamaños guardados en mm de un hallazgo dictado en cm → se escriben en cm («3 × 3 cm», no «30 × 30 mm»)
  function sinCort(t) { return String(t).replace(/(?:,? (?:con |y )?(?:lechos?|quedando[^,.;]{0,30}))? ?,? sin incidentes(?= *[.,;]|$)/g, '').replace(/,? sin resistencia(?= *[.,;]|$)/g, '').replace(/(^|\. )Procedimiento\.\s*/g, '$1').trim(); }
  function mmToCm(t) {
    if (typeof t !== 'string') return t;
    var c = function (n) { return numES(parseFloat(n.replace(',', '.')) / 10); };
    return t.replace(new RegExp(UN + '(\\s*(?:×|x)\\s*)' + UN + '[ \\u00a0]?mm(?![A-Za-z])', 'g'), function (m, a, sep, b) { return c(a) + sep + c(b) + ' cm'; })
      .replace(new RegExp(UN + '[ \\u00a0]?mm(?![A-Za-z])', 'g'), function (m, a) { return c(a) + ' cm'; });
  }
  var UNIT_RE = /(\d)[ \u00a0]+(mg|mcg|µg|μg|ug|g|kg|ml|mL|L|cc|cm|mm|min|seg|UI|mEq|h)(?![A-Za-z0-9áéíóúñÁÉÍÓÚÑ])/g;
  // v1.2.43 (Lucho): «pinza», nunca «pinza fría»
  // «y» ante sonido i → «e» («esofagitis e incisura»), «o» ante sonido o → «u». No toca números romanos (IIa, IV), París (Is, Ip) ni «y hielo / y hiato»
  function eufonia(t) {
    return t.replace(/(^|[^A-Za-zÀ-ÿ0-9_])([yY])(\s+)(?=(h?[ií][a-zñáéíóú]*))/gi, function (m, a, y, sp, w) {
      if (!/^h?[ií][a-zñáéíóú]/i.test(w) || /^h?i[aeoáéó]/i.test(w) || /^(i{1,3}|iv|ix)[abc]?$|^i(s|p|sp)$/i.test(w)) return m;
      return a + (y === 'Y' ? 'E' : 'e') + sp;
    }).replace(/(^|[^A-Za-zÀ-ÿ0-9_])([oO])(\s+)(?=(h?[oó][a-zñáéíóú]+))/gi, function (m, a, o, sp, w) {
      return o === 'o' && w === w.toUpperCase() ? m : a + (o === 'O' ? 'U' : 'u') + sp;
    });
  }
  function unitTight(t) { return typeof t === 'string' ? eufonia(unitConv(t.replace(UNIT_RE, '$1$2')).replace(/(pinza) fr[íi]a/gi, '$1').replace(/asa fr[íi]a y pinza\b/g, 'asa fría y pinza')) : t; }
  // Reordenamiento manual: las líneas con orden guardado ocupan, en ese orden, los lugares que ocupan
  // entre las líneas automáticas; las líneas nuevas quedan en su posición natural.
  function applyOrder(list, ord) {
    if (!Array.isArray(ord) || !ord.length) return list;
    var pos = {}; ord.forEach(function (k, i) { pos[k] = i; });
    var known = list.filter(function (c) { return pos[c.key] !== undefined; }).sort(function (a, b) { return pos[a.key] - pos[b.key]; });
    var j = 0;
    return list.map(function (c) { return pos[c.key] !== undefined ? known[j++] : c; });
  }
  function conclLines(blk) { return blk.concl.filter(function (c) { return !c.off && !c.blank; }); }
  // Examen combinado: bajo el subtítulo "COLONOSCOPIA:" la línea normal no repite el nombre del examen
  var ECHO_RE = /^(ENDOSCOPIA DIGESTIVA ALTA|COLONOSCOPIA)\s+(?=(DENTRO|SIN)\b)/;
  function noEcho(ls, multi) { return multi ? ls.map(function (c) { return ECHO_RE.test(c.text) ? Object.assign({}, c, { text: c.text.replace(ECHO_RE, '') }) : c; }) : ls; }
  function toText(m, part) {
    var L = [], multi = m.blocks.length > 1;
    var conclOnly = function () {
      var C = [];
      m.blocks.forEach(function (b) {
        var ls = noEcho(conclLines(b), multi); if (!ls.length) return;
        if (multi) C.push(b.title + ':');
        ls.forEach(function (c, i) { C.push((settings.conclNum ? (i + 1) + '. ' : '') + c.text + '.'); });
      });
      return C;
    };
    if (part === 'concl') return conclOnly().join('\n');
    var body = function (b) { var B = []; b.body.forEach(function (s) { B.push(upper(s.title) + ':'); B.push(s.text); B.push(''); }); return B; };
    // «BIOPSIAS: Sí» con los frascos debajo, o «BIOPSIAS: No» (v1.2.32, Lucho)
    var bxL = function () { return m.frascos.length ? ['BIOPSIAS: Sí'].concat(m.frascos, ['']) : ['BIOPSIAS: No', '']; };
    if (part === 'med') { if (!m.medrec) return ''; L.push(upper(m.medrec.title)); L.push(''); L.push('CONCLUSIÓN DEL EXAMEN:'); L = L.concat(conclOnly()); L.push(''); L.push('RECOMENDACIONES SEGÚN HALLAZGOS:'); L.push(m.medrec.text); L.push(''); if (h.has(settings.firma)) L.push(settings.firma); return L.join('\n').replace(/\n{3,}/g, '\n\n').trim(); }
    if (part === 'body') { m.blocks.forEach(function (b) { if (multi) { L.push(b.title); L.push(''); } L = L.concat(body(b)); if (b.ureasa) { L.push('TEST DE UREASA: ' + b.ureasa); L.push(''); } }); L = L.concat(bxL()); return L.join('\n').trim(); }
    m.blocks.forEach(function (b) {
      if (settings.titles) { L.push(b.title); L.push(''); }
      if (b.header.length) { L = L.concat(b.header); L.push(''); }
      L = L.concat(body(b));
      if (b.post && b.post.length) { L = L.concat(b.post); L.push(''); }
      if (b.ureasa) { L.push('TEST DE UREASA: ' + b.ureasa); L.push(''); }
    });
    L = L.concat(bxL());
    L.push('CONCLUSIÓN:'); L = L.concat(conclOnly()); L.push('');
    m.footer.forEach(function (f) { L.push(upper(f.title) + ':'); L.push(f.text); L.push(''); });
    if (h.has(settings.firma)) L.push(settings.firma);
    return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function toHTML(m, links) {
    var H = [], multi = m.blocks.length > 1;
    // en la vista previa, (#n) es un enlace sutil al hallazgo numerado
    var tagify = function (s) { return links ? s.replace(/#(\d+)/g, '<span class="tagref" data-n="$1" title="Ir a la lesión #$1" style="cursor:pointer;border-bottom:1px dotted currentColor">#$1</span>') : s; };
    m.blocks.forEach(function (b) {
      H.push('<h1>' + esc(b.title) + '</h1>'); // la hoja impresa siempre lleva el título; el ajuste solo afecta lo copiado (richHTML/toText) (IMP-2)
      if (b.header.length) H.push('<div class="hdr"' + (links ? ' data-go="' + b.exam + '"' : '') + '>' + b.header.map(function (l) { var i = l.indexOf(':'); return i > 0 && i < 60 ? '<b>' + esc(l.slice(0, i + 1)) + '</b>' + esc(l.slice(i + 1)) : esc(l); }).join('\n') + '</div>');
      var kv = function (l) { var i = l.indexOf(':'); return i > 0 && i < 60 ? '<b>' + esc(l.slice(0, i + 1)) + '</b>' + esc(l.slice(i + 1)) : esc(l); };
      b.body.forEach(function (s) { H.push('<h3>' + esc(upper(s.title)) + ':</h3><p data-s="' + s.id + '"' + (links ? ' title="Clic: ir a ' + esc(s.title) + ' en el editor" style="cursor:pointer"' : '') + '>' + tagify(esc(s.text)) + '</p>'); });
      if (b.post && b.post.length) H.push('<div class="hdr hdrpost"' + (links ? ' data-go="' + b.exam + '"' : '') + ' style="margin-top:9pt">' + b.post.map(kv).join('\n') + '</div>');
      if (b.ureasa) H.push('<p class="kvl" data-s="eda_proc" style="margin:9pt 0 1pt' + (links ? ';cursor:pointer" title="Clic: ir a Procedimientos' : '') + '"><b>TEST DE UREASA:</b> ' + esc(b.ureasa) + '</p>');
    });
    var bxGo = links ? ';cursor:pointer" data-go="frascos" title="Clic: ir a Biopsias' : '';
    H.push('<p class="kvl" style="margin:9pt 0 1pt' + bxGo + '"><b>BIOPSIAS:</b> ' + (m.frascos.length ? 'Sí' : 'No') + '</p>');
    if (m.frascos.length) H.push('<p' + (links ? ' data-go="frascos" style="cursor:pointer" title="Clic: ir a Biopsias"' : '') + '>' + m.frascos.map(function (x) { return tagify(esc(x)); }).join('\n') + '</p>');
    H.push('<div class="endblk"><h3>CONCLUSIÓN:</h3><div class="cc">');
    m.blocks.forEach(function (b) {
      var ls = noEcho(conclLines(b), multi); if (!ls.length) return;
      if (multi) H.push('<p style="font-weight:600;margin-top:4px">' + esc(b.title) + ':</p>');
      ls.forEach(function (c, i) { H.push('<p' + (links ? ' data-k="' + esc(c.key) + '" style="cursor:pointer" title="Clic: ir al origen de esta línea"' : '') + '>' + (settings.conclNum ? (i + 1) + '. ' : '') + tagify(esc(c.text)) + '.</p>'); });
    });
    H.push('</div>');
    if (h.has(settings.firma)) H.push('<p class="firmatxt" style="margin-top:18px">' + esc(settings.firma) + '</p>');
    H.push('<div class="sig"><span></span>' + esc(settings.firma || 'Firma y timbre del endoscopista') + '</div></div>');
    m.footer.forEach(function (f) { H.push('<div class="recblk"><h3>' + esc(upper(f.title)) + ':</h3><p data-s="' + f.id + '"' + (links ? ' style="cursor:pointer" title="Clic: editar recomendaciones"' : '') + '>' + esc(f.text) + '</p></div>'); });
    // hoja aparte para el médico: solo en la vista previa (no se copia ni se imprime con el informe)
    if (links && m.medrec) {
      H.push('<div class="medrec"><div class="mrbar"><span>Hoja aparte para el médico · no va en el informe</span><button type="button" class="btn sm" data-mr="copy">Copiar</button></div>');
      H.push('<h1>' + esc(upper(m.medrec.title)) + '</h1><h3>CONCLUSIÓN DEL EXAMEN:</h3><div class="cc">');
      m.blocks.forEach(function (b) { var ls = noEcho(conclLines(b), multi); if (multi && ls.length) H.push('<p style="font-weight:600;margin-top:4px">' + esc(b.title) + ':</p>'); ls.forEach(function (c, i) { H.push('<p>' + (settings.conclNum ? (i + 1) + '. ' : '') + esc(c.text) + '.</p>'); }); });
      H.push('</div><h3>RECOMENDACIONES SEGÚN HALLAZGOS:</h3><p data-s="' + m.medrec.id + '" style="cursor:pointer" title="Clic: editar">' + esc(m.medrec.text) + '</p>');
      H.push('<div class="sig"><span></span>' + esc(settings.firma || 'Firma y timbre del endoscopista') + '</div></div>');
    }
    return H.join('');
  }

  // ---------- membrete (hoja con encabezado) ----------
  // Datos del paciente: SOLO en memoria (no se guardan en el navegador); se borran con "Nuevo"/Inicio.
  var patient = { nombre: '', rut: '', edad: '', fecha: '', nexam: '' };
  // Impresión: identificación compacta del paciente y n° de página en cada hoja (márgenes de @page)
  function cssStr(x) { return '"' + String(x || '').replace(/[\\"]/g, '\\$&').replace(/[\n\r]+/g, ' ') + '"'; }
  function updPrintHdr() {
    var st = document.getElementById('printhdr'); if (!st) { st = el('style', { id: 'printhdr' }); document.head.appendChild(st); }
    var parts = [patient.nombre, patient.rut ? 'RUT/Ficha ' + patient.rut : '', patient.edad ? patient.edad + ' años' : '', patient.fecha, patient.nexam ? 'N° ' + patient.nexam : ''].filter(function (x) { return h.has(String(x || '').trim()); });
    var ttl = examList(state.exam).map(function (e) { return TITLES[e]; }).join(' + ');
    var top = (parts.length ? parts.join(' · ') + '  —  ' : '') + ttl;
    st.textContent = '@media print{@page{@top-left{content:' + cssStr(top) + ';font:7.5pt Arial,sans-serif;color:#333;vertical-align:bottom;padding-bottom:3mm}' +
      '@bottom-right{content:"Página " counter(page) " de " counter(pages);font:7.5pt Arial,sans-serif;color:#333}}@page:first{@top-left{content:none}}}';
  }
  function todayStr() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); }
  // Logo de la institución: se achica en el navegador (máx. 600×240 px) y se guarda solo en este computador.
  function loadLogo(f, done) {
    if (!f || !/^image\//.test(f.type)) { toast('Elige una imagen (PNG, JPG o SVG)'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var url = rd.result;
      if (/svg/.test(f.type)) { if (url.length > 300000) { toast('Logo SVG muy pesado (máx. 300 KB)'); return; } settings.logo = url; lsSet(LS.set, settings); renderMemb(); toast('Logo guardado ✓'); if (done) done(); return; }
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 600 / im.width, 240 / im.height), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        settings.logo = c.toDataURL('image/png'); if (settings.logo.length > 450000) settings.logo = c.toDataURL('image/jpeg', 0.9);
        lsSet(LS.set, settings); renderMemb(); toast('Logo guardado ✓'); if (done) done();
      };
      im.onerror = function () { toast('No se pudo leer la imagen'); };
      im.src = url;
    };
    rd.readAsDataURL(f);
  }
  function pickLogo(done) { var i = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', style: 'display:none' }); i.onchange = function () { loadLogo(i.files[0], done); i.remove(); }; document.body.appendChild(i); i.click(); }
  // la fecha puesta sola se renueva si el informe quedó abierto en blanco de un día para otro
  var fechaAuto = '';
  function freshFecha() { var t = todayStr(); if (!patient || patient.fecha !== fechaAuto || fechaAuto === t || patient.nombre || patient.rut) return; patient.fecha = fechaAuto = t; var i = document.querySelector('#memb input[aria-label^="Fecha"]'); if (i) i.value = t; if (state) refresh(); }
  document.addEventListener('focusin', function (e) { if (e.target && e.target.closest && e.target.closest('#memb')) freshFecha(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') freshFecha(); });
  // ---------- informes a medias (v1.2.79) ----------
  // Empezar otro examen ya no bota el que estaba a medias: queda aparte (hasta 4, 24 h) y se retoma desde el Inicio o el aviso.
  // Nombre, RUT y fotos quedan solo en la memoria de la ventana, igual que siempre; lo ya copiado no se guarda aparte.
  var EST = null, EST_MAX = 4, INI = { r: '', f: '' };
  function estL() {
    if (!EST) { EST = lsGet(LS.est, []); EST = (Array.isArray(EST) ? EST : []).filter(function (x) { return isObj(x) && isObj(x.s) && isObj(x.s.sections); }); }
    var n = EST.length; EST = EST.filter(function (x) { return Date.now() - (x.t || 0) < DRAFT_MAX || (estSuelta(x), false); }); if (EST.length !== n) estSave();
    return EST;
  }
  // La app abierta en dos ventanas: ninguna borra del disco lo que guardó la otra
  var DRR = null, DRT = 0, ESTX = {};
  function estAjeno() { // el borrador que hay en el disco lo escribió otra ventana: queda estacionado antes de poner el de aquí
    var r = null, t = 0, d; try { r = localStorage.getItem(LS.draft + 'R'); t = +localStorage.getItem(LS.draft + 'T') || 0; } catch (e) { } if (DRR === null) { DRR = r; return; }
    if (r && state && r === state._rid) { // el mismo informe abierto en las dos ventanas: si cada una escribió lo suyo, quedan las dos versiones (v1.2.80)
      if (t === DRT) return; d = draftNuevo(r, 0); var q = d && draftInfo(d) ? quien(state, d) : 'a'; if (q === 'b') return false; // la otra ya trae todo lo de aquí y algo más: no se pisa
      if (q === 'ab') { cambiaId(); pon2({ s: d, t: t }); estSave(); avisaDos(state.exam); } return;
    }
    if (!r || r === DRR) return; d = lsGet(LS.draft, null); if (!isObj(d) || !isObj(d.sections) || d._rid !== r || !draftInfo(d) || Date.now() - t > DRAFT_MAX || (d._cop && d._cop === estFirma(d))) return; // lo que la otra ya copió no queda a medias
    estL(); var y = EST.filter(function (x) { return x.s._rid === r; })[0]; if (y) mezcla(y, d, t); else EST.push({ s: d, t: t, fal: [], aj: 1, p: ESTP[r] }); estSave();
  }
  // Dos versiones del mismo informe: a = la primera ya trae todo lo de la segunda; b = al revés; ab = cada una tiene lo suyo; '' = no se sabe
  function quien(a, b) { if (!b || estFirma(a) === estFirma(b)) return 'a'; var x = incluye(a, b), y = incluye(b, a); return x && y ? '' : x ? 'a' : y ? 'b' : 'ab'; }
  function otroId(s) { var de = s._rid; s._r0 = s._r0 || s._rid; s._rid = uid() + uid(); delete s._cop; if (s === state) try { document.dispatchEvent(new CustomEvent('endo:otroid', { detail: { de: de, a: s._rid } })); } catch (e) { } return s; } // sus fotos, su revisión y su rol siguen con él
  // el informe en pantalla pasa a ser «la versión de aquí»: sus pasos de Deshacer siguen siendo suyos
  function cambiaId() { var de = '"_rid":"' + state._rid + '"'; otroId(state); undoStack = undoStack.map(function (u) { return typeof u === 'string' ? u.split(de).join('"_rid":"' + state._rid + '"') : u; }); VF = { r: state._rid, f: estFirma(state) }; }
  function avisaDos(ex) { setTimeout(function () { toast((EXAMS[ex] || 'El informe') + ' cambió en las dos ventanas: quedaron las dos versiones entre los informes a medias', 9000); }, 700); }
  // lo que hay en el disco del mismo informe: s = la versión que vale; L = las que chocan con ella
  function otras(mia, t) {
    var r = mia._rid, D = lsGet(LS.est, []), d = draftNuevo(r, 0), s = mia, L = [], T = 0; try { T = +localStorage.getItem(LS.draft + 'T') || 0; } catch (e) { }
    D = (Array.isArray(D) ? D : []).filter(function (y) { return isObj(y) && isObj(y.s) && isObj(y.s.sections) && y.s._rid === r; }); if (d) D.push({ s: d, t: T });
    D.forEach(function (y) { var q = quien(s, y.s); if (q === 'b' || q === '' && y.t > t) s = y.s; else if (q === 'ab' && draftInfo(y.s)) L.push(y); });
    return { s: s, L: L.filter(function (y, i) { return quien(s, y.s) === 'ab' && !L.slice(0, i).some(function (z) { return quien(z.s, y.s) !== 'ab'; }); }) };
  }
  function pon2(y, p) { // la versión de la otra ventana queda en la mesa
    var z = { s: clone(y.s), t: y.t || Date.now(), fal: y.fal || [], aj: 1, p: p || clone(patient) }; estL(); if (EST.some(function (x) { return x.s._rid === z.s._rid && quien(x.s, z.s) !== 'b'; })) { if (EST.some(function (x) { return x.s._rid === z.s._rid && quien(x.s, z.s) !== 'ab'; })) return; otroId(z.s); }
    delete ESTX[z.s._rid]; EST = EST.filter(function (x) { return x.s._rid !== z.s._rid; }); EST.unshift(z);
  }
  function mezcla(y, s, t, fal, solo) { // y está en la mesa y llega otra versión del mismo informe: ninguna pisa a la otra
    var q = quien(y.s, s); if (q === 'a' || q === '' && !(t > y.t)) return; if (q !== 'ab') { y.s = s; y.t = t; if (fal) y.fal = fal; y.aj = 1; return; }
    var ex = y.s.exam; y.s = otroId(clone(y.s)); if (!solo) EST.push({ s: s, t: t, fal: fal || [], aj: 1, p: isObj(y.p) ? clone(y.p) : ESTP[s._rid] }); avisaDos(ex);
  }
  var ESTP = {}; // nombre y RUT de lo que se estacionó aquí y retomó la otra ventana: solo en memoria, por si vuelve
  function estJunta() { var D = lsGet(LS.est, []); (Array.isArray(D) ? D : []).forEach(function (x) { if (!isObj(x) || !isObj(x.s) || !isObj(x.s.sections) || ESTX[x.s._rid] && incluye(ESTX[x.s._rid], x.s) || (state && x.s._rid === state._rid) || Date.now() - (x.t || 0) >= DRAFT_MAX || EST.some(function (z) { return z.s._r0 === x.s._rid && incluye(z.s, x.s); })) return; var y = EST.filter(function (y) { return y.s._rid === x.s._rid; })[0]; if (!y) { if (ESTP[x.s._rid]) x.p = ESTP[x.s._rid]; EST.push(x); } else mezcla(y, x.s, x.t, x.fal); }); }
  // el mismo informe en el borrador del disco, escrito después por la otra ventana
  function draftNuevo(rid, t) { var T = 0, d; try { if (localStorage.getItem(LS.draft + 'R') !== rid) return null; T = +localStorage.getItem(LS.draft + 'T') || 0; } catch (e) { } if (!rid || !(T > t)) return null; d = lsGet(LS.draft, null); return isObj(d) && isObj(d.sections) && d._rid === rid ? d : null; }
  window.addEventListener('storage', function (e) {
    if (e.key === LS.draft && e.newValue && EST && EST.some(function (x) { return x.f; })) { try { var dd = JSON.parse(e.newValue), yy = isObj(dd) && isObj(dd.sections) && EST.filter(function (x) { return x.f && x.s._rid === dd._rid; })[0]; if (yy) mezcla(yy, dd, Date.now(), null, true); } catch (x) { } return; }
    if (e.key !== LS.est || !EST) return; var ids = function (t) { try { return (JSON.parse(t || '[]') || []).map(function (x) { return x.s._rid; }); } catch (x) { return []; } }, a = ids(e.oldValue), b = ids(e.newValue);
    EST = EST.filter(function (x) { if (x.f || a.indexOf(x.s._rid) < 0 || b.indexOf(x.s._rid) >= 0) return true; if (x.p) ESTP[x.s._rid] = x.p; return false; }); estJunta(); try { document.dispatchEvent(new CustomEvent('endo:estacionados')); } catch (x) { }
  });
  function estSave() { var aj = []; if (EST.length || lsGet(LS.est, null)) { estJunta(); if (state) aj = (lsGet(LS.est, []) || []).filter(function (x) { return isObj(x) && isObj(x.s) && x.s._rid === state._rid && isObj(x.s.sections) && !(ESTX[state._rid] && incluye(ESTX[state._rid], x.s)) && quien(state, x.s) !== 'a' && !EST.some(function (y) { return y.s._rid === x.s._rid || y.s._r0 === x.s._rid && incluye(y.s, x.s); }); }); } setTimeout(function () { try { document.dispatchEvent(new CustomEvent('endo:estacionados')); } catch (e) { } }, 0); if (!EST.length && !aj.length) { try { localStorage.removeItem(LS.est); } catch (e) { } return; } lsSet(LS.est, EST.concat(aj).map(function (x) { return { s: x.s, t: x.t, fal: x.fal }; })); }
  function estSuelta(x) { try { if (x.f && window.EndoUI.fotos) window.EndoUI.fotos.suelta(x.f); } catch (e) { } x.f = null; }
  function estSaca(rid) { var x = estL().filter(function (y) { return y.s._rid === rid; })[0]; if (x) { ESTX[rid] = { _vv: x.s._vv }; EST = EST.filter(function (y) { return y !== x; }); estSave(); } return x || null; }
  function estFotos(x) { try { if (x.f && window.EndoUI.fotos) window.EndoUI.fotos.pon(x.f); } catch (e) { } x.f = null; }
  // lo que el médico hizo sobre lo que venía puesto (sin las marcas internas): si nada cambió, no hay nada que guardar
  function estFirma(st) {
    var t = ''; try { t = JSON.stringify([st.exam, Object.keys(st.sections).sort().map(function (k) { return [k, st.sections[k]]; }), st.frascos || [], st.conclExtra || [], st.conclOv || {}, st.conclNormOv || {}, st.conclHidden || {}, st.conclOrder || {}], function (k, v) { return k.charAt(0) === '_' || k === 'uid' || k === 'src' ? undefined : v; }); } catch (e) { return ''; }
    return estHash(t);
  }
  // quién siguió escribiendo el mismo informe en dos ventanas: cada una cuenta sus cambios (_vv) y se sabe si una versión ya incluye a la otra
  var YO = uid(), CNT = 0, VF = {};
  function anota(s) { if (!isObj(s) || !s._rid) return; var f = estFirma(s); if (VF.r !== s._rid) { VF = { r: s._rid, f: f}; return; } if (VF.f === f) return; VF.f = f; s._vv = Object.assign({}, isObj(s._vv) ? s._vv : {}); s._vv[YO] = ++CNT; }
  function incluye(a, b) { var A = isObj(a._vv) ? a._vv : {}, B = isObj(b._vv) ? b._vv : {}; return Object.keys(B).every(function (k) { return (A[k] || 0) >= B[k]; }); } // a ya trae todo lo de b
  function estHash(t) { var a = 5381, b = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36); }
  function estExtra() { var f = ''; try { f = window.EndoUI.fotos.ed.list().map(function (p) { return JSON.stringify([p.id, p.cap || '', p.site || '', p.txt || '', p.fuid || '', p.inf ? 1 : 0, p.big ? 1 : 0, p.rot || 0, p.ed || 0]); }).join(); if (f) f = estHash(f); } catch (e) { } return f + '|' + (h.has(patient.nombre) ? 1 : 0) + (h.has(patient.rut) ? 1 : 0); } // fotos y si hay nombre (nunca cuál)
  function estIni() { INI = { r: state._rid, f: estFirma(state) }; }
  function estacionar() {
    if (tplEdit || !state || !state._rid) return null; var exx = estExtra();
    var vie = 0; try { vie = window.EndoUI.fotos.viene(); } catch (e) { }
    anota(state); var V = otras(state, DRT), ajena = function () { var A = (V.s !== state ? [{ s: V.s }] : []).concat(V.L).filter(function (y) { return draftInfo(y.s) && !(y.s._cop && y.s._cop === estFirma(y.s)); }); A.forEach(function (y) { pon2(y); }); return A.length; }; // lo que la otra ventana escribió y aquí no está
    if (!vie && state._cop && state._cop === estFirma(state) && (state._copx == null || state._copx === exx || exx === '|00')) { ESTX[state._rid] = { _vv: state._vv }; if (ajena() || lsGet(LS.est, null)) { estL(); estSave(); } return null; } // ya copiado o impreso, sin cambios después (al recargar no quedan nombre ni fotos)
    var hayP = h.has(patient.nombre) || h.has(patient.rut), ft = 0, vi = 0; try { ft = window.EndoUI.fotos.count(); vi = window.EndoUI.fotos.viene(); } catch (e) { }
    if (!hayP && !ft && !vi && (!draftInfo(state) || (INI.r === state._rid && INI.f === estFirma(state)))) { if (ajena()) estSave(); return null; }
    var x = { s: clone(state), p: clone(patient), t: Date.now(), f: null };
    if (V.s !== state) x.s = clone(V.s); /* la otra ventana lo siguió escribiendo después: vale lo suyo */ if (V.L.length) { otroId(x.s); V.L.forEach(function (y) { pon2(y); }); avisaDos(state.exam); }
    if (x.s._ret && x.s._ret.t0) x.s._ret = { acc: (x.s._ret.acc || 0) + Date.now() - x.s._ret.t0, t0: 0 }; // el reloj de retiro queda en pausa
    // qué le faltaba (v1.2.80): lo dice su ficha en la franja de estacionados y ahí se parte al volver
    try { x.fal = faltaL().map(function (y) { return { sec: y.sec, fid: y.fid, uid: y.uid, t: y.label }; }).slice(0, 8); if (dcPending().length && x.fal.length < 8) x.fal.push({ t: 'confirmar ' + dcPending().map(function (k) { return k === 'bx' ? 'biopsias' : 'ureasa'; }).join(' y ') }); } catch (e) { x.fal = []; }
    try { if (ft || vi) x.f = window.EndoUI.fotos.guarda(); } catch (e) { }
    try { document.dispatchEvent(new CustomEvent('endo:estaciona', { detail: { rid: x.s._rid } })); } catch (e) { }
    estL(); EST = EST.filter(function (y) { return y.s._rid !== x.s._rid; }); EST.unshift(x);
    delete ESTX[x.s._rid]; var sob = []; while (EST.length > EST_MAX) sob.push(EST.pop());
    sob.forEach(function (y) { ESTX[y.s._rid] = { _vv: y.s._vv }; var tm = setTimeout(function () { estSuelta(y); }, 20000), nn = estNombre(y); setTimeout(function () { toast('Caben ' + EST_MAX + ' informes a medias: se soltó el más antiguo (' + nn.exam + ' · ' + nn.det + ')', 12000, { label: 'Recuperar', fn: function () { clearTimeout(tm); delete ESTX[y.s._rid]; EST.push(y); estSave(); } }); }, 500); });
    estSave(); return x;
  }
  function estNombre(x) {
    var d = draftInfo(x.s), n = 0; Object.keys(x.s.sections).forEach(function (k) { n += ((x.s.sections[k] || {}).findings || []).length; });
    return { exam: EXAMS[x.s.exam] || 'EDA + Colonoscopia', det: [x.p && h.has(x.p.nombre) ? x.p.nombre : '', n ? n + (n === 1 ? ' hallazgo' : ' hallazgos') : 'datos editados', d && d.fr ? d.fr + (d.fr === 1 ? ' frasco' : ' frascos') : '', x.f ? (x.f.n === 1 ? '1 foto' : x.f.n + ' fotos') : ''].filter(Boolean).join(' · '), hace: Math.round((Date.now() - x.t) / 60000) };
  }
  function estRetoma(rid) {
    try { document.dispatchEvent(new CustomEvent('endo:retoma', { detail: { rid: rid } })); } catch (e) { }
    var x = estSaca(rid); if (!x) return; if (tplEdit) endTplEdit(); var V = otras(x.s, x.t); if (V.s !== x.s) x.s = V.s; if (V.L.length) otroId(x.s);
    snapshot(); resetPatient(); state = ensure(x.s); if (isObj(x.p)) patient = x.p; if (V.L.length) { V.L.forEach(function (y) { pon2(y); }); estSave(); avisaDos(state.exam); } renderMemb(); INI = { r: '', f: '' }; VF = { r: state._rid, f: estFirma(state) };
    if ($('#home')) hideHome(); renderAll(); estFotos(x); window.scrollTo({ top: 0 }); toast('Sigues en ' + estNombre(x).exam + ' donde lo dejaste');
    var q = (x.fal || []).filter(function (y) { return y.sec && y.fid && qualityPending().some(function (z) { return z.empty && z.sec === y.sec && z.fid === y.fid; }); })[0]; if (q && window.EndoUI.mesa) setTimeout(function () { goField(q.sec, q.fid, q.uid); }, 420);
  }
  // aviso tras empezar otro: dice dónde quedó el anterior y deja volver con un toque
  function estAviso(x, m) { if (!x || window.EndoUI.mesa) return false; // con la franja de estacionados (features/mesa.js) ya se ve dónde quedó
    toast(m + ' · ' + estNombre(x).exam + ' a medias: quedó en Inicio', 8000, { label: 'Volver', fn: function () { estRetoma(x.s._rid); } }); return true; }
  function sinPasos(rid) { undoStack = undoStack.filter(function (t) { try { var x = JSON.parse(t); return (x.s || x)._rid !== rid; } catch (e) { return false; } }); } // los pasos de antes eran de la versión vieja
  function alDia() { anota(state); var V = otras(state, DRT), cam = V.s !== state; if (!cam && !V.L.length) return; if (cam) { sinPasos(V.s._rid); state = ensure(V.s); DRT = Date.now(); } if (V.L.length) { cambiaId(); V.L.forEach(function (y) { pon2(y); }); estSave(); avisaDos(state.exam); } VF = { r: state._rid, f: estFirma(state) }; } // «Continuar» con la app en dos ventanas: lo último que se escribió
  var estUlt = null;
  function resetPatient() { estUlt = estacionar(); fechaAuto = todayStr(); patient = { nombre: '', rut: '', edad: '', fecha: todayStr(), nexam: '' }; renderMemb(); try { document.dispatchEvent(new CustomEvent('endo:newreport')); } catch (e) { } }
  function renderMemb() {
    var m = $('#memb'); if (!m) return;
    m.innerHTML = '';
    if (!patient.fecha) patient.fecha = fechaAuto = todayStr();
    var top = el('div', { class: 'mtop' }, [
      settings.logo ? el('img', { class: 'mlogo', src: settings.logo, alt: 'Logo de la institución', title: 'Clic para cambiar el logo', onclick: function () { pickLogo(); } }) : el('button', { class: 'mlogoadd', type: 'button', title: 'Agregar el logo de tu institución (se guarda solo en este computador)', html: '<span>+</span>Logo', onclick: function () { pickLogo(); } }),
      el('div', { class: 'minst' }, [el('b', { text: settings.inst || 'Unidad de Endoscopia' }), settings.inst2 ? el('small', { text: settings.inst2 }) : null]),
      el('button', { class: 'btn ghost sm mcfg', type: 'button', html: SVG.gear, title: 'Editar institución y logo (Ajustes)', onclick: function () { openSettings('eq'); } })]);
    m.appendChild(top);
    var cif = false; try { cif = window.EndoPrevio && window.EndoAcceso && EndoPrevio.isOn(EndoAcceso.activeId()); } catch (e) {} // historial y biopsias pendientes activados
    var inp = function (k, lab, ph, w) {
      var i = el('input', { type: 'text', value: patient[k] || '', placeholder: ph, 'aria-label': lab, autocomplete: 'off', spellcheck: 'false' });
      i.oninput = function () { patient[k] = i.value; m.classList.toggle('filled', !!(patient.nombre || patient.rut)); updPrintHdr(); if (k === 'rut' || k === 'nombre') try { document.dispatchEvent(new CustomEvent('endo:patient')); } catch (e) { } };
      if (k === 'edad') i.onchange = function () { refresh(); }; // la vigilancia gástrica depende de la edad (> 80 años, MAPS III)
      return el('label', { class: 'mf', style: w ? 'flex:' + w : '' }, [el('span', { text: lab }), i]);
    };
    m.appendChild(el('div', { class: 'mrow' }, [inp('nombre', 'Paciente', cif ? 'Nombre (se guarda cifrado)' : 'Nombre (no se guarda)', '2 1 140px'), inp('rut', 'RUT / Ficha', '—', '1 1 84px'), inp('edad', 'Edad', '—', '0 0 44px'), inp('fecha', 'Fecha', '', '0 0 84px'), inp('nexam', 'N° examen', '—', '1 1 64px')]));
    m.classList.toggle('filled', !!(patient.nombre || patient.rut));
  }

  // ---------- field widgets ----------
  // Calculadora EGGIM: 5 territorios en esquema antro / incisura / cuerpo, con total y riesgo
  function eggimBox(fields, v, onChange) {
    var F = {}; fields.forEach(function (f) { F[f.id] = f; });
    var sc = findScale('EGGIM');
    var box = el('div', { 'data-f': 'eg_ame', class: 'fld wide egbox' });
    box.appendChild(el('label', {}, [document.createTextNode('Metaplasia intestinal: '), el('a', { class: 'scl', href: '#', title: 'Ver EGGIM con imágenes', onclick: function (e) { e.preventDefault(); if (sc) showScale(e.currentTarget, sc.t, sc.d, sc.rows, null, sc); } }, [document.createTextNode('EGGIM'), el('span', { class: 'sci', text: 'ⓘ' })]), document.createTextNode(' · 0 sin MI · 1 ≤ 30 % · 2 > 30 %')]));
    if (window.EndoUI && window.EndoUI.borde) window.EndoUI.borde.boton(box.firstChild, F.eg_ame, Object.keys(F));
    var grid = el('div', { class: 'eg' }), tot = el('div', { class: 'btot egtot' });
    var G = [['Antro', [['eg_ame', 'Curvatura menor'], ['eg_ama', 'Curvatura mayor']]], ['Incisura', [['eg_inc', 'Ángulo']]], ['Cuerpo', [['eg_cme', 'Curvatura menor'], ['eg_cma', 'Curvatura mayor']]]];
    var val = function (k) { var x = v[k]; return x === '' || x == null ? 0 : +x; };
    var upd = function () {
      var a = val('eg_ame') + val('eg_ama'), i = val('eg_inc'), c = val('eg_cme') + val('eg_cma'), t = a + i + c;
      tot.className = 'btot egtot ' + (t === 0 ? 'ok' : t <= 4 ? 'pend' : 'bad');
      tot.innerHTML = '<b>' + t + '</b><span>/10</span><small>' + (t === 0 ? 'Sin metaplasia' : t <= 4 ? 'Riesgo intermedio' : 'Alto riesgo (≈ OLGIM III-IV)') + '</small><em>antro ' + a + ' · incisura ' + i + ' · cuerpo ' + c + '</em>';
    };
    G.forEach(function (g) {
      var col = el('div', { class: 'egg' }, [el('div', { class: 'bsn', text: g[0] })]);
      g[1].forEach(function (c) {
        var f = F[c[0]], btns = el('div', { class: 'bsb' });
        optsOf(f).forEach(function (o) {
          var b = el('button', { type: 'button', class: 'bv' + (String(v[f.id]) === o.v ? ' on' : ''), text: o.label, title: o.hint || '' });
          b.onclick = function () { if (String(v[f.id]) !== o.v) snapshot(); v[f.id] = o.v; Array.prototype.forEach.call(btns.children, function (x) { x.classList.toggle('on', x === b); }); onChange(f); upd(); };
          btns.appendChild(b);
        });
        col.appendChild(el('div', { class: 'egc' }, [el('div', { class: 'bss', text: c[1] }), btns]));
      });
      grid.appendChild(col);
    });
    grid.appendChild(tot); box.appendChild(grid); upd();
    return box;
  }
  // Calculadora de Boston: 3 recuadros (derecho, transverso, izquierdo) que suman solos
  function bostonBox(fields, v, onChange) {
    var F = {}; fields.forEach(function (f) { F[f.id] = f; });
    var sc = findScale('Boston');
    var box = el('div', { 'data-f': 'bost_d', class: 'fld wide bostbox' });
    var lab = el('label', {}, [document.createTextNode('Preparación: escala de '), el('a', { class: 'scl', href: '#', title: 'Ver escala de Boston', onclick: function (e) { e.preventDefault(); if (sc) showScale(e.currentTarget, sc.t, sc.d, sc.rows, null, sc); } }, [document.createTextNode('Boston'), el('span', { class: 'sci', text: 'ⓘ' })])]);
    box.appendChild(lab);
    var row = el('div', { class: 'bost' }), tot = el('div', { class: 'btot' });
    var segs = [['bost_d', 'Derecho', 'Ciego y ascendente'], ['bost_t', 'Transverso', 'Con ángulos hepático y esplénico'], ['bost_i', 'Izquierdo', 'Descendente, sigmoides y recto']];
    var upd = function () {
      var vals = segs.map(function (g) { var x = v[g[0]]; return x === '' || x == null ? null : +x; });
      var known = vals.filter(function (x) { return x !== null; });
      var t = known.reduce(function (a, b) { return a + b; }, 0), full = known.length === 3;
      var ok = full && t >= 6 && vals.every(function (x) { return x >= 2; });
      tot.className = 'btot ' + (!full ? 'pend' : ok ? 'ok' : 'bad');
      tot.innerHTML = '<b>' + (full ? t : '–') + '</b><span>/9</span><small>' + (!full ? 'Completa los 3 segmentos' : ok ? 'Preparación adecuada' : 'Preparación inadecuada') + '</small>';
    };
    segs.forEach(function (g) {
      var f = F[g[0]], col = el('div', { class: 'bseg' }, [el('div', { class: 'bsn', text: g[1] }), el('div', { class: 'bss', text: g[2] })]);
      var btns = el('div', { class: 'bsb' });
      optsOf(f).forEach(function (o) {
        var b = el('button', { type: 'button', class: 'bv' + (String(v[f.id]) === o.v ? ' on' : ''), text: o.label, title: o.hint || '' });
        b.onclick = function () { if (String(v[f.id]) !== o.v) snapshot(); v[f.id] = o.v; Array.prototype.forEach.call(btns.children, function (c) { c.classList.toggle('on', c === b); }); onChange(f); upd(); };
        btns.appendChild(b);
      });
      col.appendChild(btns); row.appendChild(col);
    });
    row.appendChild(tot); box.appendChild(row); upd();
    return box;
  }
  // ---------- Hoja SES-CD (v1.2.50, Lucho): los criterios de cada puntaje a la vista, segmentos en columnas ----------
  // Misma hoja en la tarjeta del hallazgo, en el panel EII de Datos del examen y en la calculadora.
  // Regla (EII-12): marcar una celda agrega el segmento; sus otras variables quedan por marcar; un segmento sin ningún valor >0 sale de la lista (cuenta 0).
  var SES_SEGS = [['il', 'íleon', 'Íleon', 'Íl'], ['cd', 'colon derecho', 'C. derecho', 'CD'], ['tr', 'colon transverso', 'Transverso', 'Tr'], ['ci', 'colon izquierdo', 'C. izquierdo', 'CI'], ['re', 'recto', 'Recto', 'Re']];
  var SES_VARS = [['u', 'Tamaño de úlceras'], ['s', 'Superficie ulcerada'], ['a', 'Superficie afectada'], ['e', 'Estenosis']];
  function sesPick(w, g, key, q) {
    w.segs = (w.segs || []).slice(); w.noexpl = (w.noexpl || []).slice();
    w[key] = q;
    if (w.segs.indexOf(g[1]) < 0) { w.segs.push(g[1]); SES_VARS.forEach(function (y) { var k2 = 's_' + g[0] + '_' + y[0]; if (k2 !== key) w[k2] = ''; }); }
    if (!SES_VARS.some(function (y) { return +(w['s_' + g[0] + '_' + y[0]] || 0) > 0; })) w.segs = w.segs.filter(function (z) { return z !== g[1]; });
    var ord = SES_SEGS.map(function (x) { return x[1]; }); w.segs.sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); });
  }
  function sesNe(w, g, chk) {
    w.segs = (w.segs || []).slice(); w.noexpl = (w.noexpl || []).slice();
    if (chk) { if (w.noexpl.indexOf(g[1]) < 0) w.noexpl.push(g[1]); w.segs = w.segs.filter(function (z) { return z !== g[1]; }); }
    else w.noexpl = w.noexpl.filter(function (z) { return z !== g[1]; });
  }
  function sesCalc(w, noIl) {
    var t = 0, any = false, falta = false, sub = {};
    SES_SEGS.forEach(function (g) {
      var ne = (w.noexpl || []).indexOf(g[1]) >= 0 || (g[0] === 'il' && noIl), on = (w.segs || []).indexOf(g[1]) >= 0;
      if (ne) { sub[g[0]] = null; return; }
      var s = 0; if (on) SES_VARS.forEach(function (x) { var q = w['s_' + g[0] + '_' + x[0]]; if (q !== '' && q != null) { s += +q; any = true; } else falta = true; });
      sub[g[0]] = s; t += s;
    });
    return { t: t, any: any, falta: falta, sub: sub, c: falta ? 'faltan descriptores' : !any ? 'sin lesiones marcadas' : t <= 2 ? 'remisión endoscópica' : t <= 6 ? 'actividad leve' : t <= 15 ? 'actividad moderada' : 'actividad grave' };
  }
  // o = { noIl, onCell(g, key, q), onNe(g, chk) }
  function sesSheet(w, o) {
    var noIl = !!o.noIl, R = sesCalc(w, noIl), segs = w.segs || [], noex = w.noexpl || [];
    var wrap = el('div', { class: 'sesheet' });
    var tot = el('div', { class: 'sestot' + (R.falta ? ' pend' : '') });
    tot.innerHTML = '<span>SES-CD</span><b>' + R.t + '</b><small>/56</small><em>' + R.c + '</em>';
    wrap.appendChild(tot);
    var tbl = el('table', { class: 'sest' });
    var neOf = function (g) { return noex.indexOf(g[1]) >= 0 || (g[0] === 'il' && noIl); };
    // tocar el nombre de un segmento abre sus cuatro variables en filas: se marcan de un solo trazo (v1.2.80)
    var trazoSeg = function (i) {
      var g = SES_SEGS[i], T = window.EndoUI.trazo; if (!T || neOf(g)) return; var on = segs.indexOf(g[1]) >= 0, nx = i + 1; while (SES_SEGS[nx] && neOf(SES_SEGS[nx])) nx++;
      T.hoja({ titulo: 'SES-CD · ' + g[1], total: function () { var z = sesCalc(w, noIl); return z.t + '/56'; }, sigue: SES_SEGS[nx] ? { t: 'Sigue ' + SES_SEGS[nx][1] + ' ›', fn: function () { trazoSeg(nx); } } : null,
        filas: SES_VARS.map(function (x) { var key = 's_' + g[0] + '_' + x[0]; return { n: x[1], v: on ? w[key] : '', ops: fOpts('eii_crohn', 's_il_' + x[0]).map(function (p) { return { v: p.v, t: p.label, d: p.hint }; }), pon: function (v) { if (String(w[key] == null ? '' : w[key]) !== String(v) || (w.segs || []).indexOf(g[1]) < 0) o.onCell(g, key, v); } }; }) });
    };
    tbl.appendChild(el('tr', { class: 'sh' }, [el('th', { class: 'sd', text: 'Criterio' })].concat(SES_SEGS.map(function (g, i) { return el('th', { onclick: function () { trazoSeg(i); }, class: 'sg' + (neOf(g) ? ' ne' : segs.indexOf(g[1]) >= 0 ? ' act' : ''), title: g[1].charAt(0).toUpperCase() + g[1].slice(1) + (neOf(g) ? '' : ': toca para marcar sus cuatro variables de un trazo') }, [el('span', { class: 'lg', text: g[2] }), el('span', { class: 'st', text: g[3] })]); }))));
    SES_VARS.forEach(function (x) {
      // fila de la variable: muestra el valor elegido en cada segmento («?» = falta marcar)
      tbl.appendChild(el('tr', { class: 'sv' }, [el('th', { class: 'sd', text: x[1] })].concat(SES_SEGS.map(function (g) {
        var key = 's_' + g[0] + '_' + x[0], on = segs.indexOf(g[1]) >= 0, val = w[key];
        var miss = on && !neOf(g) && (val === '' || val == null);
        return el('td', { class: 'svv' + (miss ? ' miss' : ''), text: neOf(g) ? '' : miss ? '?' : on ? String(val) : '' , title: miss ? 'Falta marcar ' + x[1].toLowerCase() + ' en ' + g[1] : '' });
      }))));
      fOpts('eii_crohn', 's_il_' + x[0]).forEach(function (op) {
        var tr = el('tr', { class: 'sq' }, [el('th', { class: 'sd' }, [el('b', { text: op.label }), el('span', { text: op.hint || '' })])]);
        SES_SEGS.forEach(function (g) {
          var key = 's_' + g[0] + '_' + x[0], ne = neOf(g), on = segs.indexOf(g[1]) >= 0;
          var sel = on && String(w[key] == null ? '' : w[key]) === op.v, imp = !on && !ne && op.v === '0';
          var b = el('button', { type: 'button', class: 'sc' + (sel ? ' on' : '') + (imp ? ' imp' : ''), text: op.label, disabled: ne, title: g[2] + ' · ' + x[1].toLowerCase() + ': ' + op.label + ' (' + (op.hint || '') + ')' + (imp ? ' · segmento sin lesiones: cuenta 0' : ''), 'aria-pressed': sel ? 'true' : 'false' });
          b.onclick = function () { o.onCell(g, key, op.v); };
          tr.appendChild(el('td', {}, [b]));
        });
        tbl.appendChild(tr);
      });
    });
    tbl.appendChild(el('tr', { class: 'ssub' }, [el('th', { class: 'sd', text: 'Subtotal (0-12)' })].concat(SES_SEGS.map(function (g) { var s = R.sub[g[0]]; return el('td', { text: s === null ? '–' : String(s) }); }))));
    tbl.appendChild(el('tr', { class: 'sne' }, [el('th', { class: 'sd', text: 'No explorado' })].concat(SES_SEGS.map(function (g) {
      var lock = g[0] === 'il' && noIl, nc = el('input', { type: 'checkbox', 'aria-label': 'No explorado: ' + g[1], disabled: lock, title: lock ? 'Ileoscopia no realizada o examen incompleto (Datos del examen)' : 'No se puntúa en el SES-CD' });
      nc.checked = neOf(g); nc.onchange = function () { o.onNe(g, nc.checked); };
      return el('td', {}, [nc]);
    }))));
    wrap.appendChild(el('div', { class: 'cscroll' }, [tbl]));
    wrap.appendChild(el('p', { class: 'eiihint', text: 'Toca el puntaje en la columna del segmento: queda comprometido y sus otras variables «?» por marcar. Segmento sin marcar = 0. Total ≤2 remisión, 3-6 leve, 7-15 moderada, ≥16 grave.' }));
    return wrap;
  }
  // ---------- Panel EII en Datos del examen (v1.2.44, Lucho): calprotectina, tratamiento y scores interactivos ----------
  // Los scores se despliegan según el tipo de EII y se pueden minimizar; lo que se marca va al hallazgo del informe.
  var eiiOpen = {}, eiiLive = [];
  function eiiEnsure(fid, secs) {
    var r = findFi(fid); if (r) return r;
    var sec = secs.filter(function (k) { return state.sections[k] && SEC[k]; })[0]; if (!sec || !FIND[fid]) return null;
    var ss = state.sections[sec], fi = { uid: uid(), fid: fid, v: initVals(sec, fid) };
    ss.findings.forEach(function (o) { o._min = true; }); ss.findings.push(fi); ss._min = false;
    toast('+ ' + FIND[fid].label + ' en ' + SEC[sec].title);
    return { sec: sec, fi: fi, fresh: true };
  }
  // cambia valores de un hallazgo desde el panel (lo crea si no existe) y actualiza su tarjeta y el informe
  function eiiSet(fid, secs, mut) {
    snapshot();
    var r = eiiEnsure(fid, secs); if (!r) return;
    // recién creado desde el panel: queda solo lo que se marcó (sin íleon, lesiones ni Mayo de fábrica), igual que la calculadora (EII-1, EII-4)
    if (r.fresh && fid === 'eii_crohn') Object.keys(r.fi.v).forEach(function (k) { if (/^s_[a-z]+_[usae]$/.test(k)) r.fi.v[k] = ''; else if (k === 'segs' || k === 'noexpl' || k === 'lesiones') r.fi.v[k] = []; });
    if (r.fresh && fid === 'eii_cu') r.fi.v.mayo = '';
    mut(r.fi.v);
    if (r.fresh) { renderAll(); return; }
    var le = liveEls[r.fi.uid];
    if (le && le.card && le.card.isConnected) le.card.replaceWith(findingCard(le.s, r.fi, le.ex));
    refresh();
  }
  var EII_SIG = { eii_cu: /^(mayo|uceis|u_[vse])$/, eii_crohn: /^(segs|noexpl|s_[a-z]+_[usae])$/, eii_rutgeerts: /^rut$/, eii_pouch: /^(pdai|clin|c_[a-z]+)$/ };
  function eiiSig(kind) {
    var o = { k: kind };
    Object.keys(EII_SIG).forEach(function (fid) { var r = findFi(fid); if (!r) return; var x = {}; Object.keys(r.fi.v).forEach(function (k) { if (EII_SIG[fid].test(k)) x[k] = r.fi.v[k]; }); o[fid] = x; });
    return JSON.stringify(o);
  }
  function eiiPanel(fields, v, locs, onChange, ctxFn, pf) {
    var box = el('div', { 'data-f': pf.id, class: 'fld wide eiipanel' });
    var det = el('details', { class: 'eiibox' }); det.open = eiiOpen._box !== false;
    det.addEventListener('toggle', function () { eiiOpen._box = det.open; });
    var sumEl = el('span', { class: 'eiisum' });
    det.appendChild(el('summary', { title: 'Clic para desplegar o minimizar' }, [el('span', { class: 'chev', html: '&#9656;' }), el('b', { text: pf.title || 'Enfermedad inflamatoria intestinal' }), sumEl]));
    box.appendChild(det);
    var inner = el('div', { class: 'eiiin' }); det.appendChild(inner);
    var subF = fields.filter(function (f) { return f.inBox === 'eii'; }), hbiF = fields.filter(function (f) { return f.inBox === 'eii_hbi'; });
    var kindOf = function () { try { return pf.kind(v, typeof ctxFn === 'function' ? ctxFn() : undefined) || ''; } catch (e) { return ''; } };
    var subVis = null, sig = null;
    var sc = el('div', { class: 'eiiscores' });
    var onSub = function (f) { onChange(f); if (subVis) subVis(); upd(); };
    subVis = renderFields(inner, subF, v, locs, onSub, ctxFn, true);
    inner.appendChild(sc);
    var lab = function (fid, id, val) { var o = fOpts(fid, id).filter(function (x) { return x.v === String(val); })[0]; return o ? o.label : String(val); };
    var MAYO_C = ['remisión', 'actividad leve', 'actividad moderada', 'actividad grave'];
    function hbiOf() { var k = ['hbi_bien', 'hbi_dolor', 'hbi_masa']; if (!k.every(function (x) { return h.has(v[x]); }) || !h.has(v.hbi_dep)) return null; var t = k.reduce(function (a, x) { return a + (+v[x] || 0); }, 0) + Math.round(+v.hbi_dep || 0) + (Array.isArray(v.hbi_comp) ? v.hbi_comp.length : 0); return { t: t, c: t < 5 ? 'remisión clínica' : t <= 7 ? 'leve' : t <= 16 ? 'moderada' : 'grave' }; }
    var SEGS = [['il', 'íleon', 'Íleon'], ['cd', 'colon derecho', 'Colon derecho'], ['tr', 'colon transverso', 'Transverso'], ['ci', 'colon izquierdo', 'Colon izquierdo'], ['re', 'recto', 'Recto']];
    var VARS = [['u', 'Tamaño de úlceras'], ['s', 'Superficie ulcerada'], ['a', 'Superficie afectada'], ['e', 'Estenosis']];
    // íleon no explorado (Ileoscopia: No, alcance incompleto o muñón; misma regla que eii.js): no se puntúa (EII-6)
    function noIl() { return v.ileo === 'No' || v.alcance === 'incompleto' || v.alcance === 'muñón'; }
    function sesOf(w) {
      var t = 0, any = false, falta = false;
      SEGS.forEach(function (g) { if ((w.noexpl || []).indexOf(g[1]) >= 0 || (w.segs || []).indexOf(g[1]) < 0 || (g[0] === 'il' && noIl())) return; VARS.forEach(function (x) { var q = w['s_' + g[0] + '_' + x[0]]; if (q !== '' && q != null) { t += +q; any = true; } else falta = true; }); });
      return { t: any ? t : 0, c: falta ? 'faltan descriptores' : !any ? 'sin lesiones' : t <= 2 ? 'remisión' : t <= 6 ? 'actividad leve' : t <= 15 ? 'actividad moderada' : 'actividad grave' };
    }
    // fila de opciones con su definición a la vista (tabla interactiva)
    function optTable(fid, id, val, onPick) {
      var t = el('table', { class: 'eiitbl' });
      fOpts(fid, id).forEach(function (o) {
        var tr = el('tr', { class: String(val) === o.v ? 'on' : '', tabindex: '0', title: 'Clic para elegir' }, [el('th', { text: o.label }), el('td', { text: o.hint || '' })]);
        tr.onclick = function () { onPick(o.v); }; tr.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(o.v); } };
        t.appendChild(tr);
      });
      return t;
    }
    // tabla descriptor × puntaje (UCEIS, PDAI clínico): cada celda es un botón con su definición
    function gridTable(fid, rows, w, onPick) {
      var max = 0; rows.forEach(function (r) { max = Math.max(max, fOpts(fid, r[0]).length); });
      var t = el('table', { class: 'eiitbl grid' });
      t.appendChild(el('tr', {}, [el('th', { text: 'Descriptor' })].concat(Array.apply(null, Array(max)).map(function (_, i) { return el('th', { class: 'pt', text: String(i) }); }))));
      rows.forEach(function (r) {
        var tr = el('tr', {}, [el('th', { text: r[1] })]), O = fOpts(fid, r[0]);
        for (var i = 0; i < max; i++) {
          var o = O[i];
          if (!o) { tr.appendChild(el('td', { class: 'na' })); continue; }
          var b = el('button', { type: 'button', class: 'eiicell' + (String(w[r[0]]) === o.v ? ' on' : ''), title: o.hint || '' }, [el('b', { text: o.label }), el('span', { text: o.hint || '' })]);
          (function (o) { b.onclick = function () { onPick(r[0], o.v); }; })(o);
          tr.appendChild(el('td', {}, [b]));
        }
        t.appendChild(tr);
      });
      return el('div', { class: 'cscroll' }, [t]);
    }
    function scoreBox(key, title, badge, body) {
      var d = el('details', { class: 'eiisc' }); d.open = eiiOpen[key] !== false;
      d.addEventListener('toggle', function () { eiiOpen[key] = d.open; });
      var bd = el('span', { class: 'eiival' }); bd.innerHTML = badge;
      d.appendChild(el('summary', { title: 'Clic para desplegar o minimizar' }, [el('span', { class: 'chev', html: '&#9656;' }), el('b', { text: title }), bd]));
      var c = el('div', { class: 'eiiscb' }); d.appendChild(c); body(c, bd);
      return d;
    }
    function drawScores() {
      sc.innerHTML = '';
      var k = kindOf(); sig = eiiSig(k);
      if (!k || k === 'nc') { sc.appendChild(el('p', { class: 'eiihint', text: 'Elige el tipo de EII y se despliegan sus scores: Mayo endoscópico y UCEIS (colitis ulcerosa), SES-CD y Harvey-Bradshaw (Crohn) o PDAI (pouch).' })); return; }
      var note = function (fid, name) { return findFi(fid) ? null : el('p', { class: 'eiihint', text: 'Al marcar un puntaje se agrega el hallazgo «' + name + '» al informe.' }); };
      if (k === 'cu') {
        var cu = (findFi('eii_cu') || { fi: { v: {} } }).fi.v, has = !!findFi('eii_cu');
        var m = has && h.has(cu.mayo) ? cu.mayo : '';
        sc.appendChild(scoreBox('mayo', 'Mayo endoscópico', m !== '' ? '<b>' + m + '</b><small>/3</small> ' + MAYO_C[+m] : '<em>sin calcular</em>', function (c) {
          var n = note('eii_cu', 'Colitis ulcerosa'); if (n) c.appendChild(n);
          c.appendChild(optTable('eii_cu', 'mayo', m, function (x) { eiiSet('eii_cu', ['colon', 'recto'], function (w) { w.mayo = x; }); }));
        }));
        var u = [cu.u_v, cu.u_s, cu.u_e], uk = has && cu.uceis !== false && u.every(function (x) { return x !== '' && x != null; }), ut = uk ? u.reduce(function (a, b) { return a + (+b); }, 0) : null;
        sc.appendChild(scoreBox('uceis', 'UCEIS (peor área)', ut !== null ? '<b>' + ut + '</b><small>/8</small> ' + (ut <= 1 ? 'remisión' : ut <= 4 ? 'actividad leve' : ut <= 6 ? 'actividad moderada' : 'actividad grave') : '<em>' + (has && u.some(function (x) { return x !== '' && x != null; }) ? 'faltan descriptores' : 'sin calcular') + '</em>', function (c) {
          var n = note('eii_cu', 'Colitis ulcerosa'); if (n) c.appendChild(n);
          c.appendChild(gridTable('eii_cu', [['u_v', 'Patrón vascular'], ['u_s', 'Sangrado'], ['u_e', 'Erosiones y úlceras']], has && cu.uceis !== false ? cu : {}, function (id, x) { eiiSet('eii_cu', ['colon', 'recto'], function (w) { w.uceis = true; w[id] = x; }); }));
        }));
      } else if (k === 'cd') {
        var cdr = findFi('eii_crohn'), w2 = clone(cdr ? cdr.fi.v : { segs: [], noexpl: [] }); w2.segs = w2.segs || []; w2.noexpl = w2.noexpl || [];
        var ses = sesOf(w2);
        sc.appendChild(scoreBox('sescd', 'SES-CD', cdr ? '<b>' + ses.t + '</b><small>/56</small> ' + ses.c : '<em>sin calcular</em>', function (c) {
          var n = note('eii_crohn', 'Enfermedad de Crohn'); if (n) c.appendChild(n);
          c.appendChild(sesSheet(w2, { noIl: noIl(),
            onCell: function (g, key, q) { eiiSet('eii_crohn', ['ileon', 'colon'], function (w) { sesPick(w, g, key, q); }); },
            onNe: function (g, chk) { eiiSet('eii_crohn', ['ileon', 'colon'], function (w) { sesNe(w, g, chk); }); } }));
        }));
        var hb = hbiOf();
        sc.appendChild(scoreBox('hbi', 'Harvey-Bradshaw (clínico)', hb ? '<b>' + hb.t + '</b> ' + hb.c : '<em>sin calcular</em>', function (c, bd) {
          renderFields(c, hbiF, v, locs, function (f) { onChange(f); var x = hbiOf(); bd.innerHTML = x ? '<b>' + x.t + '</b> ' + x.c : '<em>sin calcular</em>'; upd(); }, ctxFn, true);
          c.appendChild(el('p', { class: 'eiihint', text: '<5 remisión · 5-7 leve · 8-16 moderada · >16 grave. Va en Datos del examen del informe.' }));
        }));
        var ru = findFi('eii_rutgeerts');
        if (ru) sc.appendChild(scoreBox('rut', 'Rutgeerts (íleon neoterminal)', ru.fi.v.rut ? '<b>' + ru.fi.v.rut + '</b>' : '<em>sin elegir</em>', function (c) {
          c.appendChild(optTable('eii_rutgeerts', 'rut', ru.fi.v.rut, function (x) { eiiSet('eii_rutgeerts', ['ileon', 'colon'], function (w) { w.rut = x; }); }));
        }));
      } else if (k === 'pouch') {
        var pr = findFi('eii_pouch'), pv = pr ? pr.fi.v : {}, sel = pv.pdai || [];
        var pe = fOpts('eii_pouch', 'pdai').filter(function (o) { return sel.indexOf(o.v) >= 0; }).length;
        var cl = ['c_frec', 'c_sang', 'c_urg', 'c_fiebre'], ck = pr && pv.clin && cl.every(function (x) { return h.has(pv[x]); }), ct = ck ? cl.reduce(function (a, x) { return a + (+pv[x] || 0); }, 0) : null;
        var badge = pr ? 'endoscópico <b>' + pe + '</b><small>/6</small>' + (ct !== null ? ' · clínico <b>' + ct + '</b><small>/6</small> · mPDAI <b>' + (pe + ct) + '</b> ' + (pe + ct >= 5 ? 'reservoritis' : 'sin reservoritis') : '') : '<em>sin calcular</em>';
        sc.appendChild(scoreBox('pdai', 'PDAI (reservorio)', badge, function (c) {
          var n = note('eii_pouch', 'Reservorio ileoanal'); if (n) c.appendChild(n);
          c.appendChild(el('div', { class: 'csep', text: 'Endoscópico (1 punto c/u)' }));
          var wrap = el('div', { class: 'chips' });
          fOpts('eii_pouch', 'pdai').forEach(function (o) {
            var on = sel.indexOf(o.v) >= 0;
            var b = el('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), text: o.label, title: o.hint || '' });
            b.onclick = function () { eiiSet('eii_pouch', ['recto'], function (w) { var a = (w.pdai || []).slice(), i = a.indexOf(o.v); if (i >= 0) a.splice(i, 1); else a.push(o.v); var ord = fOpts('eii_pouch', 'pdai').map(function (x) { return x.v; }); w.pdai = a.sort(function (p, q) { return ord.indexOf(p) - ord.indexOf(q); }); }); };
            wrap.appendChild(b);
          });
          c.appendChild(wrap);
          c.appendChild(el('div', { class: 'csep', text: 'Clínico (mPDAI = clínico + endoscópico; ≥5 = reservoritis)' }));
          c.appendChild(gridTable('eii_pouch', [['c_frec', 'Deposiciones'], ['c_sang', 'Sangrado rectal'], ['c_urg', 'Urgencia o dolor'], ['c_fiebre', 'Fiebre >37,8 °C']], pv.clin ? pv : {}, function (id, x) { eiiSet('eii_pouch', ['recto'], function (w) { w.clin = true; w[id] = x; }); }));
        }));
      }
    }
    function upd() {
      var x = []; if (h.has(v.calpro)) x.push('Calprotectina ' + String(v.calpro).replace('.', ',') + ' µg/g');
      if (h.has(v.tb) && v.tb !== 'sin') x.push(v.tb === 'otro' ? (v.tb_otro || 'otro tratamiento') : v.tb);
      var k = kindOf(); x.unshift({ cu: 'Colitis ulcerosa', cd: 'Crohn', pouch: 'Pouch', nc: 'EII no clasificada' }[k] || '');
      sumEl.textContent = x.filter(h.has).join(' · ');
      if (eiiSig(k) !== sig) drawScores();
    }
    box._eiiUpd = upd;
    eiiLive = eiiLive.filter(function (b) { return b.isConnected; }); eiiLive.push(box);
    drawScores(); upd();
    return box;
  }
  // ---------- opciones más usadas (aprende del uso de cada médico: se cuenta al copiar el informe) ----------
  var USO_KEY = 'endoinforme.v1.uso', topOpen = {};
  function usoWho() { try { return (window.EndoPerfil && EndoPerfil.active() && EndoPerfil.active().id) || '_'; } catch (e) { return '_'; } }
  function topOpts(sid, f, all) {
    var u = ((lsGet(USO_KEY, {}) || {})[usoWho()] || {})[sid + '.' + f.id] || {}, def = Array.isArray(f.default) ? f.default : [];
    var td = f.topDef || def, sc = function (o) { var k = td.indexOf(o.v); return (u[o.v] || 0) + (k >= 0 ? 0.9 - k * 0.05 : 0); };
    return all.map(function (o, i) { return { v: o.v, s: sc(o), i: i }; }).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).slice(0, f.topN).map(function (x) { return x.v; });
  }
  function usoLog() {
    try {
      var all = lsGet(USO_KEY, {}) || {}, who = usoWho(), me = all[who] = all[who] || {}, n = 0;
      activeSecs().forEach(function (sid) { var s = SEC[sid], ss = state.sections[sid]; if (!s || !ss || ss.on === false) return; (s.fields || []).forEach(function (f) {
        if (!f.topN || !Array.isArray(ss.v[f.id])) return; var k = sid + '.' + f.id, m = me[k] = me[k] || {};
        ss.v[f.id].forEach(function (x) { m[x] = Math.min(999, (m[x] || 0) + 1); n++; });
      }); });
      if (n) lsSet(USO_KEY, all);
    } catch (e) { }
  }
  function renderFields(host, fields, v, locs, onChange, ctxFn, boxed) {
    var grid = el('div', { class: 'fields' }), items = [];
    var ids = (fields || []).map(function (f) { return f.id; });
    var egOK = ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'].every(function (k) { return ids.indexOf(k) >= 0; });
    var bostOK = ids.indexOf('bost_d') >= 0 && ids.indexOf('bost_t') >= 0 && ids.indexOf('bost_i') >= 0;
    // SES-CD en la tarjeta de Crohn: una sola hoja con los criterios a la vista en vez de 20 filas de chips (v1.2.50)
    var sesOK = ids.indexOf('segs') >= 0 && ids.indexOf('s_il_u') >= 0 && ids.indexOf('s_re_e') >= 0 && ids.indexOf('noexpl') >= 0;
    (fields || []).forEach(function (f) {
      if (sesOK && (/^s_[a-z]+_[usae]$/.test(f.id) || f.id === 'noexpl')) return;
      if (sesOK && f.id === 'segs') {
        var sb = el('div', { 'data-f': 'segs', class: 'fld wide sesbox' });
        var noIlC = function () { var cx = typeof ctxFn === 'function' ? ctxFn() : null, H = (cx && cx.header) || {}; return H.ileo === 'No' || H.alcance === 'incompleto' || H.alcance === 'muñón'; };
        var sdraw = function () {
          sb.innerHTML = '';
          sb.appendChild(el('label', {}, [document.createTextNode('Puntaje '), (function () { var sc = findScale('SES-CD'); return sc ? el('a', { class: 'scl', href: '#', title: 'Ver escala SES-CD', onclick: function (e) { e.preventDefault(); showScale(e.currentTarget, sc.t, sc.d, sc.rows, null, sc); } }, [document.createTextNode('SES-CD'), el('span', { class: 'sci', text: 'ⓘ' })]) : document.createTextNode('SES-CD'); })(), document.createTextNode(' por segmento')]));
          sb.appendChild(sesSheet(v, { noIl: noIlC(),
            onCell: function (g, key, q) { snapshot(); sesPick(v, g, key, q); onChange(f); },
            onNe: function (g, chk) { snapshot(); sesNe(v, g, chk); onChange(f); } }));
        };
        sb._calcUpd = sdraw; sdraw();
        items.push({ f: f, box: sb }); grid.appendChild(sb); return;
      }
      if (bostOK && (f.id === 'bost_t' || f.id === 'bost_i')) return;
      if (f.inBox && !boxed) return; // campos que dibuja un panel (EII)
      if (f.type === 'eiipanel') { var ep = eiiPanel(fields, v, locs, onChange, ctxFn, f); items.push({ f: f, box: ep }); grid.appendChild(ep); return; }
      if (egOK && /^eg_(ama|inc|cme|cma)$/.test(f.id)) return;
      if (egOK && f.id === 'eg_ame') { var eb = eggimBox(fields, v, onChange); items.push({ f: f, box: eb }); grid.appendChild(eb); return; }
      if (bostOK && f.id === 'bost_d') { var bb = bostonBox(fields, v, onChange); items.push({ f: f, box: bb }); grid.appendChild(bb); return; }
      var box = el('div', { 'data-f': f.id, class: 'fld' + (f.desc ? ' fdesc' : '') + (f.wide || f.desc || f.type === 'multi' || f.type === 'locs' || ((f.type === 'chips' || f.type === 'loc') && (optsOrLocs(f, locs).filter(function (o) { return !o.raro; }).length > 6)) ? ' wide' : '') });
      box._fd = f; box._v = v; // a qué dato y a qué lesión pertenece (corrigen.js)
      if (f.label) box.appendChild(scaleLabel(f, locs, { f: f, v: v, box: box }));
      if (!boxed && window.EndoUI && window.EndoUI.borde) window.EndoUI.borde.boton(box.firstChild, f, ids);
      // f.badge(v, ctx): total en vivo junto a la etiqueta (ej. UCEIS 5/8 · actividad moderada)
      if (f.badge && box.firstChild) {
        var bdg = el('span', { class: 'fbadge' }); box.firstChild.appendChild(bdg);
        box._calcUpd = function () { var x = ''; try { x = f.badge(v, typeof ctxFn === 'function' ? ctxFn() : undefined) || ''; } catch (e) { x = ''; } bdg.textContent = x; bdg.style.display = x ? '' : 'none'; };
        box._calcUpd();
      }
      var hintEl = el('div', { class: 'hintline', style: 'display:none' });
      var set = function (val) { v[f.id] = val; onChange(f); updHint(); };
      var updHint = function () {
        hintEl.style.display = 'none'; // la explicación de la opción elegida ya no se muestra aquí: solo con ⓘ (v1.2.18)
      };
      var t = f.type;
      if (t === 'chips' || t === 'loc' || t === 'multi' || t === 'locs') {
        var many = t === 'multi' || t === 'locs', nOp = optsOrLocs(f, locs).filter(function (o) { return !o.raro; }).length, wrap = el('div', { class: 'chips' + (f.desc ? ' desc' + (nOp <= 5 ? ' dn' + nOp : '') : '') });
        optsOrLocs(f, locs).forEach(function (o) {
          var on = many ? (v[f.id] || []).indexOf(o.v) >= 0 : String(v[f.id]) === o.v; if (o.raro && !on) return;
          // f.desc (escalas EII, v1.2.50): cada opción muestra su criterio debajo del puntaje, sin abrir ⓘ
          var b = f.desc ? el('button', { class: 'chip dchip' + (on ? ' on' : ''), title: o.hint || '', type: 'button' }, [el('b', { text: o.label }), el('span', { text: o.short || o.hint || '' })])
            : el('button', { class: 'chip' + (on ? ' on' : ''), title: o.hint || '', text: o.label, type: 'button' });
          b.onclick = function () {
            if (many) {
              snapshot();
              var arr = (v[f.id] || []).slice(), i = arr.indexOf(o.v);
              if (i >= 0) arr.splice(i, 1); else arr.push(o.v);
              // mantener orden de opciones
              var order = optsOrLocs(f, locs).map(function (x) { return x.v; });
              arr.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
              b.classList.toggle('on', i < 0); set(arr);
            } else {
              var cur = String(v[f.id]) === o.v;
              if (cur && (f.nodesel || (f.default !== undefined && f.default !== '' && f.default !== null))) { if (f.quality || (typeof ctxFn === 'function' && (ctxFn() || {}).finding)) onChange(f); return; } // campos con valor por defecto (scores) no quedan vacíos por un clic; si es dato de calidad, el clic lo confirma
              snapshot();
              Array.prototype.forEach.call(wrap.children, function (c) { c.classList.remove('on'); });
              if (!cur) b.classList.add('on');
              set(cur ? '' : o.v);
            }
          };
          wrap.appendChild(b);
          b._v = o.v;
        });
        // f.topN: a la vista solo las N opciones más usadas por este médico (+ las marcadas); el resto detrás de "Más…"
        if (many && f.topN && typeof ctxFn === 'function') {
          var tsid = (ctxFn() || {}).section, all = optsOrLocs(f, locs);
          if (tsid && all.length > f.topN + 1 && !topOpen[tsid + '.' + f.id]) {
            var top = topOpts(tsid, f, all), sel = v[f.id] || [], hid = [];
            Array.prototype.forEach.call(wrap.children, function (c) { if (top.indexOf(c._v) < 0 && sel.indexOf(c._v) < 0) { c.style.display = 'none'; hid.push(c); } });
            if (hid.length) wrap.appendChild(el('button', { class: 'chip chipmore', type: 'button', text: 'Más (' + hid.length + ') ▸', title: 'Ver todas las indicaciones. Arriba quedan las que más usas', onclick: function (e) { topOpen[tsid + '.' + f.id] = 1; hid.forEach(function (c) { c.style.display = ''; }); e.currentTarget.remove(); } }));
          }
        }
        wrap.addEventListener('keydown', function (e) {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          var bs = Array.prototype.slice.call(wrap.querySelectorAll('.chip')).filter(function (c) { return c.offsetParent !== null; }), i = bs.indexOf(document.activeElement); if (i < 0) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); bs[Math.min(i + 1, bs.length - 1)].focus(); }
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); bs[Math.max(i - 1, 0)].focus(); }
          else if (/^[1-9]$/.test(e.key) && bs[+e.key - 1]) { e.preventDefault(); bs[+e.key - 1].click(); bs[+e.key - 1].focus(); }
        });
        wrap.title = 'Teclado: flechas para moverse, 1-9 para elegir';
        box.appendChild(wrap); if (!many) { box.appendChild(hintEl); updHint(); }
        if (f.prefHead && typeof ctxFn === 'function') { var psid = (ctxFn() || {}).section; if (psid && SEC[psid]) box.appendChild(prefBar(SEC[psid], v)); }
      } else if (t === 'select') {
        var sel = el('select', {}, [el('option', { value: '', text: '—' })].concat(optsOf(f).map(function (o) { return el('option', { value: o.v, text: o.label, title: o.hint || '' }); })));
        sel.value = v[f.id] == null ? '' : String(v[f.id]);
        sel.onchange = function () { snapshot(); set(sel.value); };
        box.appendChild(sel); box.appendChild(hintEl); updHint();
      } else if (t === 'num' || t === 'size') {
        var row = el('div', { class: 'numrow' });
        // unidad elegible (v1.2.33, Lucho): tamaños mm ⇄ cm, fentanilo µg ⇄ mcg ⇄ mg. Se guarda siempre en la unidad base
        var fam = unitFam(f), uk = fam ? unitK(fam) : 1, kd = function (x) { return +(x * uk).toFixed(4); };
        var inp = el('input', { type: 'number', value: v[f.id] === '' || v[f.id] == null ? '' : kd(v[f.id]), min: f.min != null ? kd(f.min) : null, max: f.max != null ? kd(f.max) : null, step: f.step ? kd(f.step) : 'any', placeholder: f.placeholder || '' });
        var push = function () {
          var x = inp.value === '' ? '' : parseFloat(inp.value); x = x === '' || isNaN(x) ? '' : +(x / uk).toFixed(4);
          // fuera de rango (negativo, dedo de más): no pasa al informe y el campo queda marcado
          var mx = f.max != null ? f.max : t === 'size' ? 300 : null; // tamaño sin máximo propio: hasta 300mm
          var out = x !== '' && (x < (f.min != null ? f.min : 0) || (mx != null && x > mx));
          inp.classList.toggle('bad', out); inp.title = out ? 'Valor fuera de rango' + (mx != null ? ' (' + kd(f.min != null ? f.min : 0) + '-' + kd(mx) + ')' : '') + ': no se incluye en el informe' : '';
          set(out ? '' : x); if (calcUpd) calcUpd();
        };
        var uBtn = function (def) {
          if (!fam) return el('span', { class: 'u', text: def });
          return el('button', { class: 'u ubtn', type: 'button', text: unitName(fam), title: 'Cambiar unidad (' + UNIT_FAM[fam].map(function (x) { return x[0]; }).join(' / ') + '): se aplica a todos los campos y al informe', onclick: function () {
            var L = UNIT_FAM[fam], i = L.map(function (x) { return x[0]; }).indexOf(unitName(fam));
            settings.units = Object.assign({}, settings.units); settings.units[fam] = L[(i + 1) % L.length][0]; lsSet(LS.set, settings);
            renderAll(); toast('Unidad: ' + settings.units[fam]);
          } });
        };
        // Ctrl+Z: una foto del estado antes del primer cambio de cada foco (no borra el hallazgo entero)
        inp.onfocus = function () { inp._snap = 0; };
        inp.oninput = function () { if (!inp._snap) { snapshot(); inp._snap = 1; } lazy(push); };
        var calcUpd = null;
        if (typeof f.calc === 'function') {
          var cb = el('span', { class: 'calcb' });
          calcUpd = function () {
            var c = ''; try { c = f.calc(v); } catch (e) { c = ''; }
            var manual = h.has(v[f.id]);
            if (!manual) { inp.value = h.has(c) ? c : ''; inp.classList.toggle('calc', h.has(c)); }
            else inp.classList.remove('calc');
            cb.innerHTML = '';
            if (!manual && h.has(c)) cb.appendChild(el('span', { class: 'calct', text: 'calculado' + (f.calcTxt ? ' (' + f.calcTxt + ')' : '') }));
            else if (manual) cb.appendChild(el('button', { type: 'button', class: 'calcr', text: '↺ usar cálculo', title: 'Volver al valor calculado', onclick: function () { set(''); calcUpd(); } }));
          };
          box._calcUpd = calcUpd;
          setTimeout(calcUpd, 0);
        }
        var stepv = kd(f.step || 1);
        if (t === 'num') {
          row.appendChild(el('button', { class: 'step', type: 'button', text: '−', onclick: function () { snapshot(); var x = (parseFloat(inp.value) || 0) - stepv; if (f.min != null) x = Math.max(kd(f.min), x); inp.value = +x.toFixed(4); push(); } }));
          row.appendChild(inp);
          row.appendChild(el('button', { class: 'step', type: 'button', text: '+', onclick: function () { snapshot(); var x = (parseFloat(inp.value) || 0) + stepv; if (f.max != null) x = Math.min(kd(f.max), x); inp.value = +x.toFixed(4); push(); } }));
          if (f.unit) row.appendChild(uBtn(f.unit));
        } else {
          row.appendChild(inp); row.appendChild(uBtn(f.unit || 'mm'));
          (f.quick || [3, 5, 8, 10, 15, 20, 30]).forEach(function (q) { row.appendChild(el('button', { class: 'chip', type: 'button', text: h.num(kd(q)), onclick: function () { snapshot(); inp.value = kd(q); push(); } })); });
        }
        box.appendChild(row); if (calcUpd) box.appendChild(cb);
      } else if (t === 'bool') {
        var tg = el('span', { class: 'tgl' + (v[f.id] ? ' on' : ''), tabindex: '0' }, [el('i'), el('span', { text: f.text || (v[f.id] ? 'Sí' : 'No') })]);
        var flip = function () { snapshot(); var nv = !v[f.id]; tg.classList.toggle('on', nv); if (!f.text) tg.lastChild.textContent = nv ? 'Sí' : 'No'; set(nv); };
        tg.onclick = flip; tg.onkeydown = function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
        box.appendChild(tg);
      } else {
        var ti = el('input', { type: 'text', value: v[f.id] || '', placeholder: f.placeholder || '' });
        ti.onfocus = function () { ti._snap = 0; };
        ti.oninput = function () { if (!ti._snap) { snapshot(); ti._snap = 1; } lazy(function () { set(ti.value); }); };
        box.appendChild(ti);
      }
      items.push({ f: f, box: box }); grid.appendChild(box);
    });
    var vis = function () { var cx = typeof ctxFn === 'function' ? ctxFn() : undefined; items.forEach(function (it) { var ok = showOk(it.f, v, cx); it.box.style.display = ok ? '' : 'none'; if (it.box._calcUpd) it.box._calcUpd(); }); };
    vis(); host.appendChild(grid);
    return vis;
  }
  function fieldSummary(fields, v, locs, ctx) {
    var out = [];
    fields.forEach(function (f) {
      if (!showOk(f, v, ctx)) return;
      var x = v[f.id]; if (!h.has(x)) return;
      var lab = function (val) { var o = optsOrLocs(f, locs).filter(function (o) { return o.v === String(val); })[0]; return o ? o.label : val; };
      if (f.type === 'bool') out.push(f.label); else if (Array.isArray(x)) out.push(x.map(lab).join('+')); else out.push((f.type === 'num' || f.type === 'size' || /^[0-3]$/.test(String(x)) ? f.label.replace(/^.*·\s*/, '') + ' ' : '') + lab(x) + (f.unit && (f.type === 'num') ? ' ' + f.unit : ''));
    });
    return out.join(' · ');
  }
  // ---------- fichas de escalas ----------
  var SCALES = (typeof EndoScales !== 'undefined') ? EndoScales : [];
  function findScale(txt) { for (var i = 0; i < SCALES.length; i++) if (SCALES[i].re.test(txt)) return SCALES[i]; return null; }
  function scaleLabel(f, locs, donde) {
    var lab = el('label', { title: f.hint || '' });
    var sc = findScale(f.label);
    // la explicación de las opciones se ve solo con ⓘ, nunca al elegir (v1.2.18, Lucho)
    var hopts = (f.type === 'chips' || f.type === 'select' || f.type === 'loc') ? optsOrLocs(f, locs) : [];
    var hinted = !f.desc && hopts.length > 1 && hopts.some(function (o) { return o.hint; });
    if (sc) {
      var m = f.label.match(sc.re), i = m ? m.index : -1;
      if (i >= 0) {
        lab.appendChild(document.createTextNode(f.label.slice(0, i)));
        lab.appendChild(el('a', { class: 'scl', href: '#', title: 'Ver escala ' + sc.k + ' (recordatorio)', onclick: function (e) {
          e.preventDefault(); var a = e.currentTarget, tabla = function (de) { showScale(de || a, sc.t, sc.d, sc.rows, null, sc); };
          // París, Kimura y JNET se comparan arrastrando entre vecinas (features/entredos.js); la tabla completa queda a un toque
          var ED = window.EndoUI && window.EndoUI.entredos; if (!(ED && donde && f.type === 'chips' && ED.abre({ k: sc.k, f: f, v: donde.v, box: donde.box, tabla: tabla }))) tabla();
        } }, [document.createTextNode(m[0]), el('span', { class: 'sci', text: 'ⓘ' })]));
        lab.appendChild(document.createTextNode(f.label.slice(i + m[0].length)));
        return lab;
      }
    }
    lab.appendChild(document.createTextNode(f.label));
    if (hinted) lab.appendChild(el('a', { class: 'scl info', href: '#', title: 'Ver definiciones', text: 'ⓘ', onclick: function (e) { e.preventDefault(); showScale(e.currentTarget, f.label, f.hint, hopts.map(function (o) { return [o.label, o.hint || '']; })); } }));
    return lab;
  }
  function rowMatch(r, o) {
    if (!o) return false; var th = String(r[0]).toLowerCase().trim(), L = String(o.label).toLowerCase().trim(), V = String(o.v).toLowerCase().trim();
    return th === L || th === V || th.indexOf(L + ' ') === 0 || th.indexOf(V + ' ') === 0 || th.indexOf(L + ':') === 0 || th.replace(/^forrest |^los ángeles |^grado |^tipo /, '') === L;
  }
  function lightbox(src, cap) {
    var o = el('div', { class: 'lbx', onclick: function () { o.remove(); } }, [el('figure', {}, [el('img', { src: src, alt: cap || '' }), cap ? el('figcaption', { text: cap }) : null])]);
    document.body.appendChild(o);
  }
  function showScale(anchor, title, desc, rows, pick, sc) {
    var old = document.querySelector('.scpop'); if (old) { var same = old._a === anchor; old._close(); if (same && !pick) return; }
    var AT = sc && sc.atlas && typeof EndoAtlas !== 'undefined' ? EndoAtlas[sc.atlas] : null;
    if (AT && AT.rows) rows = AT.rows;
    var img = sc && sc.img ? el('figure', { class: 'scimg' }, [el('div', { html: sc.img.svg || '' }), sc.img.cap ? el('figcaption', { text: sc.img.cap }) : null]) : null;
    var figs = AT && AT.figs ? el('div', { class: 'scfigs' }, AT.figs.map(function (fg) { return el('figure', { class: 'scimg' }, [el('img', { src: fg.src, alt: fg.cap, title: 'Clic para ampliar', onclick: function () { lightbox(fg.src, fg.cap); } }), el('figcaption', { text: fg.cap })]); })) : null;
    var pop = el('div', { class: 'scpop' + (pick ? ' pick' : ''), role: 'dialog' }, [
      el('div', { class: 'scph' }, [el('b', { text: title }), el('button', { class: 'btn ghost sm', type: 'button', html: SVG.x, title: 'Cerrar', onclick: function () { close(); } })]),
      desc ? el('p', { class: 'scpd', text: desc }) : null,
      img, figs,
      el('table', { class: AT && AT.rows ? 'thumbs' : '' }, (rows || []).map(function (r) { return el('tr', { class: rowMatch(r, pick) ? 'on' : '' }, [el('th', { text: r[0] }), el('td', {}, [r[2] ? el('img', { class: 'thumb', src: r[2], alt: r[0], loading: 'lazy', title: 'Clic para ampliar', onclick: function () { lightbox(r[2], r[0] + ': ' + r[1]); } }) : null, document.createTextNode(r[1] || '')])]); })),
      AT && AT.rowsCap ? el('p', { class: 'scpd', style: 'font-size:11px;margin-top:6px', text: AT.rowsCap }) : null
    ]);
    pop._a = anchor;
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, pw = Math.min(AT ? 640 : 420, W - 24);
    pop.style.width = pw + 'px';
    // las figuras cargan después: se reserva el alto máximo para que la última fila no quede cortada abajo (v1.2.79)
    var left = Math.max(12, Math.min(r.left, W - pw - 12)), mx = Math.min(560, H * .7), ne = Math.max(pop.offsetHeight, AT ? mx : 0);
    pop.style.left = left + 'px'; pop.style.maxHeight = mx + 'px';
    if (r.bottom + 6 + ne <= H - 12) pop.style.top = r.bottom + 6 + 'px';
    else if (r.top - 6 - ne >= 12) pop.style.bottom = H - r.top + 6 + 'px';
    else pop.style.top = Math.max(12, H - 12 - ne) + 'px';
    var onr = pop.querySelector('tr.on'); if (onr && onr.offsetTop > pop.clientHeight - 60) pop.scrollTop = onr.offsetTop - 80;
    function onDoc(e) { if (e.target.closest && e.target.closest('.lbx')) return; if (!pop.contains(e.target) && e.target !== anchor) close(); }
    function onScroll(e) { if (e.target === pop || (e.target.nodeType === 1 && pop.contains(e.target))) return; close(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    function close() { pop.remove(); document.removeEventListener('mousedown', onDoc, true); document.removeEventListener('keydown', onKey, true); window.removeEventListener('scroll', onScroll, true); }
    pop._close = close;
    setTimeout(function () { document.addEventListener('mousedown', onDoc, true); document.addEventListener('keydown', onKey, true); window.addEventListener('scroll', onScroll, true); }, 0);
  }
  function optsOrLocs(f, locs) {
    if ((f.type === 'loc' || f.type === 'locs') && !f.options) return (locs || []).map(function (l) { return { v: l, label: l }; });
    return optsOf(f);
  }

  // ---------- editor ----------
  var liveEls = {}, secEls = {};
  function renderEditor() {
    var ed = $('#ed'); ed.innerHTML = ''; liveEls = {}; secEls = {};
    var exams = examList(state.exam);
    exams.forEach(function (ex) {
      if (exams.length > 1) ed.appendChild(el('div', { class: 'muted', style: 'font-weight:800;letter-spacing:.08em;font-size:12px;margin:4px 2px -4px', text: TITLES[ex] }));
      sectionsOf(ex).filter(function (s) { return s.kind !== 'footer'; }).forEach(function (s) { safeCard(ed, s, ex); });
    });
    ed.appendChild(frascosCard());
    ed.appendChild(conclCard());
    footerSecs().forEach(function (s) { safeCard(ed, s, exams[0]); });
  }
  function safeCard(ed, s, ex) {
    try { ed.appendChild(sectionCard(s, ex)); }
    catch (e) { console.error('Sección ' + s.id, e); ed.appendChild(el('div', { class: 'card sec', id: 'sec-' + s.id }, [el('div', { class: 'hd' }, [el('h2', { text: s.title || s.id })]), el('div', { class: 'bd' }, [el('div', { class: 'empty', text: 'Esta sección tuvo un error al dibujarse; el resto del informe sigue funcionando.' })])])); }
  }
  function sectionCard(s, ex) {
    var ss = state.sections[s.id], isFoot = s.kind === 'footer';
    // modo "todo normal + excepciones": una sección sin hallazgos parte plegada (una línea verde)
    if (ss._min === undefined && !isFoot && s.kind !== 'header' && !ss.findings.length && !settings.allOpen && !(h.has(ss.ovNormal) && (ss.ovHall || huecos(ss.ovNormal).length))) { // un texto propio con algo pendiente queda abierto
      var edt = 0; try { edt = advChanged(s.fields || [], ss.v, fieldCtx(s, ex)); } catch (e) { } ss._min = !edt; } // con datos distintos de lo normal (p. ej. ureasa en curso) parte abierta
    var card = el('div', { class: 'card sec' + (ss._min ? ' collapsed' : ''), id: 'sec-' + s.id });
    var badge = el('span', { class: 'badge' });
    var hd = el('div', { class: 'hd' }, [el('button', { class: 'btn ghost sm', type: 'button', html: SVG.chev, title: 'Contraer', onclick: function () { ss._min = !ss._min; card.classList.toggle('collapsed', ss._min); save(); } }), el('h2', { text: s.title }), badge, el('span', { class: 'sp' })]);
    if (isFoot) {
      var tg = el('span', { class: 'tgl' + (ss.on ? ' on' : '') }, [el('i'), el('span', { text: /m[ée]dic/i.test(s.title) && !/alta/i.test(s.title) ? 'Hacer la hoja aparte' : 'Incluir en el informe' })]);
      tg.onclick = function () {
        ss.on = !ss.on; tg.classList.toggle('on', ss.on); refresh();
        var q = s.med ? 'la hoja para el médico' : 'las indicaciones al alta';
        gusSet(footKey(s), ss.on, 'Tus próximos informes vuelven a incluir ' + q, 'Lo recuerdo: tus próximos informes van sin ' + q);
      };
      hd.appendChild(tg);
    } else {
      var fsAvail = findingsFor(s.id);
      // "Normal" solo cuando hay algo que volver a normal (hallazgos, datos cambiados o nota); se actualiza en refresh()
      var nrm = el('button', { class: 'btn sm nrmbtn', type: 'button', html: SVG.reset + 'Normal', title: 'Quitar hallazgos y volver a valores normales', onclick: function () { snapshot(); ss.findings = []; ss.v = secDefaults(s, state.exam); ss.note = ''; try { if (ss.nx || s.id === 'duodeno') window.EndoUI.sala.olvida(s.id); } catch (e) { } renderAll(); toast(s.title + ': normal'); } }); // también deja de decir que no se exploró, aquí y en la conclusión
      nrm.style.display = secChanged(s, ss) ? '' : 'none'; hd.appendChild(nrm);
      if (fsAvail.length) hd.appendChild(el('button', { class: 'btn primary sm', type: 'button', html: SVG.plus + 'Hallazgo', onclick: function () { openPalette(s.id); } }));
    }
    if (!isFoot && s.kind !== 'header') { var nsum = el('span', { class: 'nsum', text: ss.findings.length ? ss.findings.map(function (fi) { return (FIND[fi.fid] || {}).label || ''; }).join(' · ') : h.has(ss.ovNormal) ? (ss.ovHall ? 'Tu texto (con hallazgo)' : 'Tu texto normal') : (fieldSummary(s.fields || [], ss.v, s.locations, fieldCtx(s, ex)) || '') }); var h2 = hd.querySelector('h2'); if (h2 && h2.nextSibling) hd.insertBefore(nsum, h2.nextSibling.nextSibling || null); else hd.appendChild(nsum); hd.addEventListener('click', function (e) { if (!ss._min || e.target.closest('button')) return; ss._min = false; card.classList.remove('collapsed'); save(); }); }
    card.appendChild(hd);
    var bd = el('div', { class: 'bd' }); card.appendChild(bd);
    // texto normal propio (de una plantilla pegada): se ve y se edita aquí; con hallazgos se usa el texto de la app
    if (s.kind !== 'header' && !isFoot && h.has(ss.ovNormal)) {
      var ovT = el('textarea', { class: 'ovn-t', rows: Math.min(8, Math.max(3, Math.ceil(String(ss.ovNormal).length / 72))), 'aria-label': 'Tu texto normal de ' + s.title });
      ovT.value = ss.ovNormal;
      var ovH = huecosUI(function () { return ovT.value; }, function (t) { ovT.value = t; ss.ovNormal = t; lazy(refresh); });
      ovT.oninput = function () { ss.ovNormal = ovT.value; ovH._draw(-1); lazy(refresh); };
      bd.appendChild(el('div', { class: 'ovn fld', 'data-f': 'ovNormal' }, [
        el('div', { class: 'ovn-h' }, [el('b', { text: ss.ovHall ? 'Tu texto' : 'Tu texto normal' }), el('span', { class: 'muted', text: ss.findings.length ? 'No se usa mientras haya hallazgos: la app redacta la sección' : ovSkip[s.id] ? 'No se usa porque marcaste un dato anormal: la app redacta la sección' : 'Se escribe tal cual en el informe' }), el('span', { class: 'sp' }),
          el('button', { class: 'btn ghost sm', type: 'button', text: '↺ Texto automático', title: 'Quitar tu texto y volver a la redacción automática de la app', onclick: function () { snapshot(); delete ss.ovNormal; delete ss.ovHall; renderAll(); toast(s.title + ': texto automático'); } })]),
        ss.ovHall && !ss.findings.length ? el('div', { class: 'ovn-w', text: 'Este texto describe un hallazgo. Revísalo en cada paciente: escrito así no aparece en el mapa ni en tus indicadores. Para eso, agrégalo con «+ Hallazgo».' }) : null,
        ovH, ovT]));
    }
    if ((s.fields || []).length) {
      var host = bd, sumEl = null;
      var isHdr = s.kind === 'header';
      if ((s.fields.length > 2 && !isHdr && s.kind !== 'footer' && s.kind !== 'proc') || (isHdr && s.fields.length > 8 && !settings.allOpen)) {
        sumEl = el('span', { class: 'sum' });
        host = el('details', { class: 'params' }, [el('summary', {}, [el('span', { class: 'chev', html: '&#9656;' }), el('span', { class: 'lbl', text: isHdr ? (s.exam === 'colono' ? 'Preparación, alcance y calidad' : 'Consentimiento, equipo y tolerancia') : s.fields.length > 6 ? 'Técnica y parámetros' : 'Descripción normal' }), PARAM_HINT[s.id] ? el('span', { class: 'phint', text: '(' + PARAM_HINT[s.id] + ')' }) : null, sumEl])]);
        // datos del examen (v1.2.18) y descripción normal de cada sección (v1.2.29): siempre a la vista, no se pueden plegar (Lucho)
        host.open = true; host.classList.add('fixed');
        host.firstChild.addEventListener('click', function (e) { e.preventDefault(); });
        bd.appendChild(host);
      }
      var pinned = host !== bd ? s.fields.filter(function (f, i) { return f.pin || (isHdr && i < 6); }) : [], rest = s.fields.filter(function (f) { return pinned.indexOf(f) < 0; });
      // "Más opciones ▸": campos avanzados/poco usados que estaban a la vista (fijados o sueltos) se pliegan aparte
      var advIds = settings.allOpen ? null : ADV_FIELDS[s.id], adv = [];
      if (advIds) {
        var isAdv = function (f) { return advIds.indexOf(f.id) >= 0; };
        if (host !== bd) { adv = pinned.filter(isAdv); pinned = pinned.filter(function (f) { return !isAdv(f); }); }
        else { adv = rest.filter(isAdv); rest = rest.filter(function (f) { return !isAdv(f); }); }
      }
      var sCtx = function () { return fieldCtx(s, ex); };
      var advD = null, advCnt = null;
      var updAdv = function () {
        if (!advD) return;
        var n = advChanged(adv, ss.v, sCtx());
        advD.style.display = adv.some(function (f) { return showOk(f, ss.v, sCtx()); }) ? '' : 'none'; // sin campos visibles (p. ej. examen combinado): no mostrar un "Más opciones" vacío
        advCnt.textContent = n ? n + (n === 1 ? ' con valor' : ' con valores') : '';
        advD.classList.toggle('has', !!n);
      };
      var updSum = function () { if (sumEl) sumEl.textContent = fieldSummary(rest, ss.v, s.locations, sCtx()); updAdv(); };
      var visP = null, vis = null, visA = null, onCh = function (f) { if (f && (f.quality || f.qualityIf)) { state._qc = state._qc || {}; state._qc[s.id + '|' + f.id] = 1; } if (vis) vis(); if (visP) visP(); if (visA) visA(); updSum(); refresh(); };
      if (pinned.length) { var pbox = el('div', { class: 'pinned' }); bd.insertBefore(pbox, host); visP = renderFields(pbox, pinned, ss.v, s.locations, onCh, sCtx); }
      if (adv.length) {
        advCnt = el('span', { class: 'mocnt' });
        advD = el('details', { class: 'params masop' }, [el('summary', { title: adv.map(function (f) { return f.label; }).filter(Boolean).join(' · ') }, [el('span', { class: 'chev', html: '&#9656;' }), el('span', { class: 'lbl', text: 'Más opciones' }), MAS_HINT[s.id] ? el('span', { class: 'phint', text: '(' + MAS_HINT[s.id] + ')' }) : null, advCnt])]);
        var mo = lsGet(LS.masop, {}); if (!isObj(mo)) mo = {};
        if (mo[s.id] || advChanged(adv, ss.v, sCtx())) advD.open = true;
        advD.addEventListener('toggle', function () { var M = lsGet(LS.masop, {}); if (!isObj(M)) M = {}; if (advD.open) M[s.id] = 1; else delete M[s.id]; lsSet(LS.masop, M); });
        if (host !== bd) bd.insertBefore(advD, host); else bd.appendChild(advD);
        visA = renderFields(advD, adv, ss.v, s.locations, onCh, sCtx);
      }
      vis = renderFields(host, rest, ss.v, s.locations, onCh, sCtx);
      if (advD && host === bd) bd.appendChild(advD);
      updSum();
    }
    // findings
    ss.findings.forEach(function (fi) { try { bd.appendChild(findingCard(s, fi, ex)); } catch (e) { console.error('Hallazgo ' + fi.fid, e); } });
    // quick add
    if (!isFoot && s.kind !== 'header') {
      var fl = findingsFor(s.id);
      if (fl.length) {
        // f.boost(ctx): el hallazgo sube a los botones rápidos cuando el contexto lo pide (ej. várices → Sarin y GPH en Estómago)
        var bctx = fieldCtx(s, ex), bst = function (f) { try { return typeof f.boost === 'function' && f.boost(bctx) ? 1 : 0; } catch (e) { return 0; } };
        var top = fl.slice().sort(function (a, b) { return bst(b) - bst(a) || useCmp(s.id, a.id, s.id, b.id) || (b.prio || 0) - (a.prio || 0) || fl.indexOf(a) - fl.indexOf(b); }).slice(0, 7);
        var row = el('div', { class: 'addrow' }, [el('button', { class: 'addbig', type: 'button', html: '+ Agregar hallazgo…', onclick: function () { openPalette(s.id); } })]);
        top.forEach(function (f) { row.appendChild(el('button', { class: 'quick', type: 'button', text: f.label, title: f.group, onclick: function () { if (window.EndoUI.tablero && window.EndoUI.tablero.abre(s.id, f.id)) return; addFinding(s.id, f.id); } })); });
        bd.appendChild(row);
      }
    }
    var note = el('textarea', { class: 'note', placeholder: isFoot ? 'Indicación adicional (texto libre)…' : 'Texto libre adicional para ' + s.title.toLowerCase() + '…', rows: 1 });
    note.value = ss.note || ''; note.onfocus = function () { note._snap = 0; }; note.oninput = function () { foto1(note); ss.note = note.value; lazy(refresh); };
    // en el cierre ya está «Otra…»: el segundo texto libre solo se muestra si un informe o plantilla anterior lo trae escrito
    if (!isFoot || h.has(ss.note) || !(s.fields || []).some(function (f) { return f.id === 'otra'; })) bd.appendChild(note);
    if (ss.nHall && h.has(ss.note)) bd.appendChild(el('p', { class: 'muted notah' }, [document.createTextNode('Este texto también va en la conclusión. '), el('button', { class: 'btn ghost sm', type: 'button', text: 'Quitarlo de ahí', onclick: function () { snapshot(); delete ss.nHall; renderAll(); } })]));
    secEls[s.id] = { card: card, badge: badge, nrm: card.querySelector('.hd .nrmbtn') };
    return card;
  }
  // campos clave (a la vista) y el resto («Más detalles»): los mismos en la tarjeta y en «Informar en el mapa»
  function splitFields(def) {
    var all = def.fields || [], main = all, more = [];
    if (all.length > 9 && !settings.fullCards) {
      main = all.filter(function (f, i) { return f.key || f.type === 'loc' || f.type === 'locs' || f.type === 'size' || /^(resec|recup|manejo|tx|tx_res|txv|terapia|bloque|sangrado|estigma|forrest|grado|tipo)/.test(f.id) || (i < 6 && f.more !== true); });
      more = all.filter(function (f) { return main.indexOf(f) < 0; });
    }
    return { main: main, more: more };
  }
  // Conclusión de UN hallazgo por separado: en el informe los pólipos iguales se juntan («Dos pólipos… (#1 y #2)») y en la
  // lista y la leyenda del mapa cada número necesita su propia línea
  function soloConcl(secId, fi) {
    var def = FIND[fi.fid], s = SEC[secId], t = String(fi.oc != null ? ovTag(fi.oc, fi._tag, fi.ob) : fi._ac || '');
    if (def && s && fi.oc == null && def.numbered && (!t || /\(#\d+(,| y|-)/.test(t))) {
      var ex = s.exam === 'both' ? examList(state.exam)[0] : s.exam, one = {}; one[secId] = Object.assign({}, state.sections[secId], { findings: [fi] });
      t = String(call(def.concl, [Object.assign({}, fi.v, { _tag: fi._tag || '' }), h, ctxOf(s, ex, { sections: one })], def.id + '.concl'));
    }
    return unitTight(t.trim());
  }
  // Editor de un hallazgo fuera de su tarjeta (features/mapa.js): mismos campos y reglas; onCh se llama tras cada cambio
  function quickFields(host, secId, fi, onCh, part) {
    var def = FIND[fi.fid], s = SEC[secId]; if (!def || !s) return null;
    var ex = s.exam === 'both' ? examList(state.exam)[0] : s.exam, vis = null;
    vis = renderFields(host, splitFields(def)[part || 'main'], fi.v, s.locations, function (f) {
      if (f && f.spawn && h.has(fi.v[f.id])) { spawnFind(f, fi); return; }
      if (f) dicho(fi, f.id);
      if (f && (f.type === 'loc' || f.type === 'locs') && h.has(fi.v[f.id])) { lastLoc[secId + '|' + fi.fid + '|' + f.id] = clone(fi.v[f.id]); lsSet(LS.loc, lastLoc); }
      if (vis) vis(); refresh(); if (onCh) onCh(f);
    }, function () { return fieldCtx(s, ex, fi); });
    return vis;
  }
  // Un solo campo fuera de su tarjeta (features/tinta.js: tocar la palabra en la hoja): mismas opciones y reglas que la tarjeta
  function unCampo(host, secId, fi, fid, onCh) {
    var s = SEC[secId], def = fi ? FIND[fi.fid] : s, ss = state.sections[secId], f = def && ss && (def.fields || []).filter(function (x) { return x.id === fid; })[0]; if (!f) return null;
    var ex = s.exam === 'both' ? examList(state.exam)[0] : s.exam, v = fi ? fi.v : ss.v;
    renderFields(host, [f], v, s.locations, function (x) {
      if (fi) { if (f.spawn && h.has(v[f.id])) { spawnFind(f, fi); return onCh(x); } dicho(fi, f.id); if ((f.type === 'loc' || f.type === 'locs') && h.has(v[f.id])) { lastLoc[secId + '|' + fi.fid + '|' + f.id] = clone(v[f.id]); lsSet(LS.loc, lastLoc); } }
      else if (f.quality || f.qualityIf) { state._qc = state._qc || {}; state._qc[secId + '|' + f.id] = 1; }
      onCh(x);
    }, function () { return fieldCtx(s, ex, fi || undefined); }, true);
    return f;
  }
  // Lo que escriben un hallazgo o una sección con sus valores de ahora, tal como quedan en la hoja: { t: cuerpo, c: [conclusiones] }
  function frase(secId, fi) {
    var s = SEC[secId], ss = state.sections[secId], ex = s.exam === 'both' ? examList(state.exam)[0] : s.exam;
    var cc = function (x) { return unitTight(upper(pulir(x)).replace(/\.\s*$/, '')); };
    if (fi) {
      var def = FIND[fi.fid], v = Object.assign({}, fi.v, { _tag: fi._tag || '' }), cx = ctxOf(s, ex), k = function (x) { if (v._ucm) x = mmToCm(x); return v._tal ? sinCort(x) : x; };
      return { t: fi.ot != null ? null : unitTight(pulir(k(String(call(def.text, [v, h, cx], def.id + '.text')).trim()))), c: [fi.oc != null ? null : cc(k(String(call(def.concl, [v, h, cx], def.id + '.concl')).trim()))] };
    }
    var c2 = ctxOf(s, ex, { hasFindings: ss.findings.length > 0, findingIds: ss.findings.map(function (x) { return x.fid; }) }), sc = call(s.concl, [ss.v, h, c2], s.id + '.concl');
    return { t: unitTight(pulir(String(call(s.text, [ss.v, h, c2], s.id + '.text')).trim())), c: (Array.isArray(sc) ? sc : [sc]).filter(h.has).map(cc) };
  }
  function findingCard(s, fi, ex) {
    var def = FIND[fi.fid];
    var tag = el('span', { class: 'tag', style: def.numbered ? '' : 'display:none' });
    var card = el('div', { class: 'find' + (fi._min ? ' min' : ''), id: 'f-' + fi.uid });
    var eiiTab = { eii_cu: 'cu', eii_crohn: 'cd', eii_rutgeerts: 'rut' }[fi.fid];
    var acts = el('span', { class: 'row', style: 'gap:2px' }, [
      eiiTab ? el('button', { class: 'btn ghost sm calcbtn', type: 'button', html: SVG_CALC + '<span>Calculadora</span>', title: 'Abrir calculadoras EII (Mayo, UCEIS, SES-CD, Rutgeerts)', onclick: function (e) { e.stopPropagation(); openEII(eiiTab); } }) : null,
      el('button', { class: 'btn ghost sm', type: 'button', html: SVG.jar, title: 'Enviar a frasco de biopsia', onclick: function (e) { e.stopPropagation(); toFrasco(s, fi, ex); } }),
      el('button', { class: 'btn ghost sm', type: 'button', html: SVG.dup, title: 'Otro igual (copia todo menos la ubicación)', onclick: function (e) { e.stopPropagation(); dupFind(s, fi, def, false); } }),
      el('button', { class: 'btn ghost sm danger', type: 'button', html: SVG.x, title: 'Eliminar', onclick: function (e) { e.stopPropagation(); if (dblDel()) return; snapshot(); var arr = state.sections[s.id].findings; arr.splice(arr.indexOf(fi), 1); var rv0 = trasBorrar(s, fi) || ''; renderAll(); toast('Hallazgo eliminado · Ctrl+Z para deshacer' + rv0); } })
    ]);
    // plegada: resumen de una línea (lo que dice su conclusión), para reabrir con un clic
    var fsumTxt = ''; if (fi._min && typeof def.concl === 'function') { try { var cc = def.concl(fi.v, h, fieldCtx(s, ex, fi)); fsumTxt = Array.isArray(cc) ? cc.filter(h.has).join('; ') : String(cc || ''); } catch (e2) { } }
    var fh = el('div', { class: 'fh' }, [el('b', { text: def.label }), tag, fsumTxt ? el('span', { class: 'fsum', text: fsumTxt.charAt(0).toUpperCase() + fsumTxt.slice(1) }) : el('span', { class: 'grp', text: def.group || '' }), el('span', { class: 'sp' }), acts]);
    fh.onclick = function () { fi._min = !fi._min; card.classList.toggle('min', fi._min); save(); };
    card.appendChild(fh);
    var fb = el('div', { class: 'fb' }); card.appendChild(fb);
    // órgano (EDA): el mismo hallazgo puede estar en esófago, estómago o duodeno (ej. úlcera de una plantilla de HDA);
    // un clic lo cambia de sección y la redacción, la conclusión y los frascos siguen al órgano elegido
    var orgs = orgTargets(s, def);
    if (orgs.length > 1) {
      var ow = el('div', { class: 'chips' });
      orgs.forEach(function (t) {
        ow.appendChild(el('button', { type: 'button', class: 'chip' + (t.id === s.id ? ' on' : ''), text: t.title, 'aria-pressed': t.id === s.id ? 'true' : 'false',
          title: t.id === s.id ? 'Órgano actual' : 'Mover este hallazgo a ' + t.title + ' (la redacción y la conclusión se ajustan solas)',
          onclick: function (e) { e.stopPropagation(); if (t.id !== s.id) moveFind(s, fi, t.id); } }));
      });
      fb.appendChild(el('div', { class: 'fld orgsw' }, [el('label', { text: 'Órgano' }), ow]));
    }
    // tarjeta compacta: campos clave arriba, el resto en "Más detalles"
    var sf = splitFields(def), main = sf.main, more = sf.more;
    var vis = null, visM = null;
    var onCh = function (f) {
      // campo atajo (f.spawn): elegir un valor agrega (o actualiza) un hallazgo en otra sección y el campo vuelve a quedar vacío
      if (f && f.spawn && h.has(fi.v[f.id])) { spawnFind(f, fi); return; }
      if (f) dicho(fi, f.id);
      if (f && (f.type === 'loc' || f.type === 'locs') && h.has(fi.v[f.id])) { lastLoc[s.id + '|' + fi.fid + '|' + f.id] = clone(fi.v[f.id]); lsSet(LS.loc, lastLoc); }
      if (vis) vis(); if (visM) visM(); refresh();
    };
    var fCtx = function () { return fieldCtx(s, ex, fi); };
    vis = renderFields(fb, main, fi.v, s.locations, onCh, fCtx);
    if (more.length) {
      var mdCnt = el('span', { class: 'mocnt' });
      var md = el('details', { class: 'params more' }, [el('summary', {}, [el('span', { class: 'chev', html: '&#9656;' }), el('span', { class: 'lbl', text: 'Más detalles (' + more.length + ')' }), mdCnt])]);
      var updMd = function () { var n = advChanged(more, fi.v); mdCnt.textContent = n ? n + (n === 1 ? ' con valor' : ' con valores') : ''; md.classList.toggle('has', !!n); };
      if (fi._more) md.open = true;
      md.addEventListener('toggle', function () { fi._more = md.open; save(); });
      fb.appendChild(md);
      visM = renderFields(md, more, fi.v, s.locations, onCh, fCtx);
      var visM0 = visM; visM = function () { var r = visM0 && visM0.apply(this, arguments); updMd(); return r; }; updMd();
    }
    var live = el('div', { class: 'live' }); fb.appendChild(live);
    if (def.numbered) fb.appendChild(el('button', { class: 'btn addmore', type: 'button', html: SVG.plus + (fi.fid === 'col_polipo' ? 'Agregar pólipo' : 'Agregar otra lesión igual'), title: 'Pliega esta tarjeta y abre uno nuevo con los valores por defecto (ubicación y tamaño en blanco). Para copiarlo todo usa «Otro igual»', onclick: function () { dupFind(s, fi, def, true); } }));
    liveEls[fi.uid] = { live: live, tag: tag, def: def, fi: fi, s: s, ex: ex, fh: fh, card: card };
    card.addEventListener('mouseenter', function () { hlPaper(s.id, fi.uid, true); });
    card.addEventListener('mouseleave', function () { hlPaper(s.id, fi.uid, false); });
    return card;
  }
  // f.spawn = { sec, fid, field, label? }: atajo desde una tarjeta (ej. Sarin desde Várices esofágicas → Várices gástricas en Estómago)
  function spawnFind(f, fi) {
    var sp = f.spawn, val = fi.v[f.id], ts = state.sections[sp.sec], d = FIND[sp.fid];
    fi.v[f.id] = f.default !== undefined ? clone(f.default) : '';
    if (!ts || !d || !SEC[sp.sec]) { renderAll(); return; }
    var tgt = ts.findings.filter(function (x) { return x.fid === sp.fid; })[0];
    if (tgt) { snapshot(); tgt.v[sp.field] = clone(val); }
    else { var u = addFinding(sp.sec, sp.fid, true, true); tgt = ts.findings.filter(function (x) { return x.uid === u; })[0]; if (tgt) { tgt.v[sp.field] = clone(val); dicho(tgt, sp.field); } }
    save(); renderAll();
    if (tgt) flashFind(tgt.uid, false);
    toast('+ ' + (sp.label || d.label) + ' ' + val + ' en ' + SEC[sp.sec].title);
  }
  // Secciones de órgano de la EDA donde cabe el hallazgo (para el selector «Órgano» de la tarjeta)
  var ORG_EDA = ['esofago', 'estomago', 'piloro', 'duodeno'];
  function orgTargets(s, def) {
    if (!s || ORG_EDA.indexOf(s.id) < 0 || !def || !Array.isArray(def.where)) return [];
    return sectionsOf('eda').filter(function (t) { return ORG_EDA.indexOf(t.id) >= 0 && def.where.indexOf(t.id) >= 0 && state.sections[t.id]; });
  }
  // Al borrar una hernia o un Barrett, la línea Z y el Hill que venían con él no quedan sueltos en el informe
  function trasBorrar(s, fi) {
    var E = state.sections.esofago, G = state.sections.estomago; if (s.id !== 'esofago' || !E) return;
    var otro = E.findings.some(function (x) { return x.fid === fi.fid; }), rel = { eso_hernia_hiatal: 'hernia', eso_barrett: 'barrett' }[fi.fid];
    if (otro || !rel) return;
    if (E.v.relacion === rel) E.v.relacion = 'coincide';
    if (rel === 'hernia' && G && G.v && G.v.hill === 'III') return ' · Revisa la válvula: quedó Hill III';
  }
  // Mueve un hallazgo a otro órgano: ubicación, pared y valores propios del órgano se ajustan al nuevo; el resto se conserva
  function moveFind(s, fi, toId) {
    var def = FIND[fi.fid], t = SEC[toId], from = state.sections[s.id], to = state.sections[toId];
    if (!def || !t || !from || !to) return;
    snapshot();
    var ctxA = fieldCtx(s, 'eda', fi), labA = frascoLabel(s, fi, 'eda');
    from.findings.splice(from.findings.indexOf(fi), 1);
    to.findings.forEach(function (o) { o._min = true; });
    to.findings.push(fi); fi._min = false; to._min = false;
    var ctxB = fieldCtx(t, 'eda', fi);
    var dIn = function (f, sid) { return f.defaultIn && f.defaultIn[sid] !== undefined ? f.defaultIn[sid] : (f.default !== undefined ? f.default : ''); };
    (def.fields || []).forEach(function (f) {
      var cur = fi.v[f.id], tgt = clone(dIn(f, toId));
      if (f.type === 'loc' || f.type === 'locs') {
        var ok = locChoices(f, t);
        if (f.type === 'loc' && h.has(cur) && ok.indexOf(cur) < 0) fi.v[f.id] = (h.has(tgt) && ok.indexOf(tgt) >= 0) ? tgt : '';
        else if (f.type === 'locs' && Array.isArray(cur)) fi.v[f.id] = cur.filter(function (x) { return ok.indexOf(x) >= 0; });
        if (f.type === 'loc' && !h.has(fi.v[f.id]) && h.has(tgt) && ok.indexOf(tgt) >= 0) fi.v[f.id] = tgt;
        return;
      }
      // valor por defecto del órgano de origen → el del órgano de destino (ej. pared «curvatura menor» en estómago)
      if (f.defaultIn && JSON.stringify(cur) === JSON.stringify(dIn(f, s.id))) { var lz = enLapiz(fi, f.id); fi.v[f.id] = tgt; if (lz && h.has(tgt)) fi._s[f.id] = JSON.stringify(tgt); return; }
      // campo que solo existe en el órgano de origen (ej. cara del bulbo): vuelve a su valor por defecto
      if (showOk(f, fi.v, ctxA) && !showOk(f, fi.v, ctxB)) fi.v[f.id] = clone(f.default !== undefined ? f.default : '');
    });
    // pared propia del órgano anterior (curvaturas solo en estómago; cara medial/lateral solo en duodeno)
    if (typeof fi.v.pared === 'string' && ((/^curvatura/.test(fi.v.pared) && toId !== 'estomago') || (/^cara (medial|lateral)/.test(fi.v.pared) && toId !== 'duodeno'))) fi.v.pared = '';
    // la redacción editada a mano describía el órgano anterior
    delete fi.ot; delete fi.oc; delete fi.ob;
    // frasco pedido con el botón y sin editar: el rótulo sigue al órgano nuevo
    var lab1 = function (l) { var sp = splitLabel(l, 2); return sp.length === 1 ? sp[0][0] : l; };
    var labB = frascoLabel(t, fi, 'eda');
    (state.frascos || []).forEach(function (f) { if (f.src === fi.uid + '#b' && f.sitio === lab1(labA)) f.sitio = lab1(labB); });
    renderAll(); flashFind(fi.uid, false);
    toast(def.label.replace(/\s*\(.*$/, '') + ' → ' + t.title + ' · Ctrl+Z para deshacer');
  }
  // Otro hallazgo igual a continuación: pliega el actual y abre el nuevo (sin ubicación; con fresh=true también sin tamaño)
  function dupFind(s, fi, def, fresh) {
    snapshot(); var c = clone(fi); c.uid = uid(); c._min = false; c._more = false; fi._min = true;
    // la redacción editada a mano pertenece al hallazgo original (traería su ubicación y datos)
    delete c.ot; delete c.oc; delete c.ob; delete c._tag; delete c.mp;
    // "+ Agregar pólipo" (fresh): el nuevo parte con los valores por defecto, sin heredar JNET, SSL, técnica, lecho, clips…
    if (fresh) { c.v = initVals(s.id, fi.fid); (def.fields || []).forEach(function (f) { if (f.type === 'loc' || f.type === 'size') c.v[f.id] = ''; else if (f.type === 'locs') c.v[f.id] = []; }); supone(c); }
    else (def.fields || []).forEach(function (f) { if (f.type === 'loc') c.v[f.id] = ''; else if (f.type === 'locs') c.v[f.id] = []; });
    var arr = state.sections[s.id].findings; arr.splice(arr.indexOf(fi) + 1, 0, c); renderAll(); flashFind(c.uid); if (window.EndoUI.lugares) window.EndoUI.lugares.nace(c.uid);
    var n = arr.filter(function (x) { return x.fid === fi.fid; }).indexOf(c) + 1;
    toast(fresh ? (fi.fid === 'col_polipo' ? 'Pólipo ' + n : def.label + ' ' + n) + ': elige ubicación' + (fresh ? ' y tamaño' : '') : 'Copia agregada: elige la ubicación');
    setTimeout(function () { var el2 = document.getElementById('f-' + c.uid); if (el2) el2.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  }
  function hlPaper(sid, u, on) {
    var pp = $('#paper'); if (!pp) return;
    var a = pp.querySelector('[data-s="' + sid + '"]'), b = u ? pp.querySelector('[data-k="' + u + '"]') : null;
    [a, b].forEach(function (x) { if (x) x.classList.toggle('hl', on); });
    if (on && a && pp.scrollHeight > pp.clientHeight) { var r = a.getBoundingClientRect(), R0 = pp.getBoundingClientRect(); if (r.top < R0.top || r.bottom > R0.bottom) pp.scrollTo({ top: pp.scrollTop + r.top - R0.top - 40, behavior: 'smooth' }); }
  }
  // Frascos inteligentes: consejos según lo que se escribió en el frasco + indicación (solo avisos, nunca cambia nada solo)
  function frHint(f) {
    var t = norm(f.sitio), n = parseInt(f.n, 10) || 0; if (!t) return '';
    var E = (state.sections.eda_datos || {}).v || {}, ind = Array.isArray(E.indicacion) ? E.indicacion : [], io = norm(E.indicacion_otra);
    var sum = function (re) { return state.frascos.reduce(function (a, x) { return a + (re.test(norm(x.sitio)) ? (parseInt(x.n, 10) || 0) : 0); }, 0); };
    if (/esofag/.test(t) && (/eosin|\beoe\b/.test(t) || ind.indexOf('disfagia') >= 0 || /eosin|\beoe\b|impactaci/.test(io))) {
      var tot = sum(/esofag/), lev = /distal/.test(t) && /(medio|proximal)/.test(t) || state.frascos.filter(function (x) { return /esofag/.test(norm(x.sitio)); }).length > 1;
      if (tot < 6) return 'Esofagitis eosinofílica: se recomiendan ≥ 6 biopsias (llevas ' + tot + ') de al menos dos niveles (distal y medio/proximal).';
      if (!lev) return 'Esofagitis eosinofílica: idealmente dos niveles (distal y medio/proximal), en frascos separados o rotulados.';
      return '✓ Cumple recomendación EoE (≥ 6 biopsias, dos niveles).';
    }
    if (/eosin|\beoe\b/.test(t) && n < 6) return 'Esofagitis eosinofílica: se recomiendan ≥ 6 biopsias de al menos dos niveles.';
    if (/segunda porcion|\bd2\b/.test(t) && (ind.indexOf('celiaca') >= 0 || /celiac/.test(t)) && n < 4) return 'Sospecha celíaca: se recomiendan ≥ 4 biopsias de segunda porción + 1-2 de bulbo en frasco aparte.';
    if (/barrett/.test(t)) return 'Barrett: protocolo Seattle (4 cuadrantes cada 2 cm) y lesiones visibles en frasco aparte.';
    if (/microscop/.test(t) && n < 2) return 'Colitis microscópica: ≥ 2 biopsias de colon derecho y ≥ 2 de colon izquierdo.';
    return '';
  }
  var frMoreOpen = null; // "Más sitios" abierto/cerrado por el médico (null = automático)
  function frascosCard() {
    var on = frOn();
    var card = el('div', { class: 'card sec' + (on ? '' : ' bxoff'), id: 'sec-frascos' });
    var nFill = state.frascos.filter(function (x) { return h.has(x.sitio); }).length;
    var badge = el('span', { class: 'badge' + (on && nFill ? ' f' : ' off'), text: !on ? 'no se tomaron' : nFill ? nFill + ' frasco' + (nFill > 1 ? 's' : '') : 'sin frascos aún' });
    var sw = el('button', { class: 'bxsw' + (on ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', title: on ? 'Biopsias activadas: clic para apagar (no se tomaron)' : 'Biopsias apagadas: clic para activar', html: '<i></i><span>' + (on ? 'Sí' : 'No') + '</span>', onclick: function () { snapshot(); state.bxOn = !frOn(); dcMark('bx'); renderAll(); if (state.bxOn) { var c = $('#sec-frascos'); if (c) scrollNear(c); } } });
    card.appendChild(el('div', { class: 'hd' }, [el('h2', { text: 'Biopsias' }), sw, badge, el('span', { class: 'sp' }), on ? el('button', { class: 'btn primary sm', type: 'button', html: SVG.plus + 'Frasco', onclick: function () { addFrasco('', 2); } }) : null]));
    var bd = el('div', { class: 'bd' }); card.appendChild(bd);
    if (!on) {
      bd.appendChild(el('div', { class: 'empty bxoffmsg', html: 'Sin biopsias (apagadas por defecto, salvo Sydney). Actívalas con <b>Sí/No</b>' + (state.frascos.length ? ' (tus ' + state.frascos.length + ' frasco' + (state.frascos.length > 1 ? 's' : '') + ' siguen guardados).' : '.') + ' <span class="muted">Antes de copiar o imprimir se confirma si se tomaron.</span>' }));
      var sg0 = el('div', { id: 'frsug', class: 'frsug' }); bd.appendChild(sg0); renderFrSug(sg0);
      return card;
    }
    state.frascos.forEach(function (f, i) {
      var inp = el('input', { class: 's', type: 'text', value: f.sitio || '', placeholder: 'Sitio del frasco' });
      inp.oninput = function () { foto1(inp); f.sitio = inp.value; f.manual = true; refresh(); renumFr(); openFrDD(inp, f); var c = document.querySelector('#sec-frascos .bd'); if (c && c._updHints) c._updHints(); };
      inp.onfocus = function () { inp._snap = 0; openFrDD(inp, f); }; inp.onclick = function () { if (!frDD) openFrDD(inp, f); }; inp.onblur = function () { inp._ddAll = false; setTimeout(closeFrDD, 120); };
      inp.onkeydown = function (e) { if (e.key === 'Escape') closeFrDD(); else navFrDD(e); };
      var n = el('input', { type: 'number', inputmode: 'numeric', pattern: '[0-9]*', value: f.n, min: 0, style: 'width:46px;text-align:center', title: 'Nº de muestras' });
      n.onfocus = function () { n._snap = 0; }; n.oninput = function () { foto1(n); var x = parseInt(n.value, 10); f.n = n.value === '' || isNaN(x) ? n.value : Math.max(0, x); if (String(f.n) !== n.value) n.value = f.n; f.manualN = true; refresh(); var c = document.querySelector('#sec-frascos .bd'); if (c && c._updHints) c._updHints(); };
      var bump = function (d) { if (Date.now() - (n._bt || 0) > 1500) snapshot(); n._bt = Date.now(); var x = Math.max(0, Math.min(99, (parseInt(f.n, 10) || 0) + d)); f.n = x; f.manualN = true; n.value = x; refresh(); var c = document.querySelector('#sec-frascos .bd'); if (c && c._updHints) c._updHints(); };
      bd.appendChild(el('div', { class: 'fr', id: 'fr-' + f.uid }, [el('span', { class: 'n', text: h.has(f.sitio) ? 'Frasco ' + (state.frascos.slice(0, i).filter(function (x) { return h.has(x.sitio); }).length + 1) : 'Nuevo frasco' }), inp, el('span', { class: 'row numrow', style: 'gap:3px;flex-wrap:nowrap' }, [
        el('button', { class: 'step', type: 'button', text: '−', title: 'Una muestra menos', onclick: function () { bump(-1); } }), n,
        el('button', { class: 'step', type: 'button', text: '+', title: 'Una muestra más', onclick: function () { bump(1); } }),
        el('span', { class: 'muted', style: 'font-size:11px', text: 'muestras' })]),
        el('span', { class: 'row', style: 'gap:0' }, [
          (function () {
            var prev = state.frascos[i - 1];
            if (f.join) return el('button', { class: 'btn ghost sm frjoin', type: 'button', text: 'Separar', title: 'Volver a un frasco por lesión', onclick: function () { snapshot(); var J = state._frJoin || {}; Object.keys(J).forEach(function (k) { if (J[k] === f.src) delete J[k]; }); renderAll(); toast('Frascos separados: uno por lesión'); } });
            if (f.src && !f.manual && prev && prev.src && !prev.manual && frEx(prev) === frEx(f)) return el('button', { class: 'btn ghost sm frjoin', type: 'button', text: '⤒ Juntar', title: 'Juntar con el frasco ' + i + ' (mismo frasco)', onclick: function () { snapshot(); state._frJoin = isObj(state._frJoin) ? state._frJoin : {}; state._frJoin[f.src] = prev.src; renderAll(); toast('Juntado con el frasco ' + i + ' · Ctrl+Z para deshacer'); } });
            return null;
          })(),
          el('button', { class: 'btn ghost sm', type: 'button', text: '↑', title: 'Subir', onclick: function () { if (!i) return; snapshot(); var a = state.frascos; a[i].pos = a[i - 1].pos = 1; /* orden puesto a mano: ya no se reordenan solos */ a.splice(i - 1, 0, a.splice(i, 1)[0]); renderAll(); } }),
          el('button', { class: 'btn ghost sm danger', type: 'button', html: SVG.x, title: 'Quitar frasco', onclick: function () { if (dblDel()) return; snapshot(); if (f.src) { state._frOff = isObj(state._frOff) ? state._frOff : {}; state._frOff[f.src] = 1; if (/#b$/.test(f.src)) state._frOff[f.src.replace(/#b$/, '')] = 1; /* quitar el del botón: tampoco el automático */ } state.frascos.splice(i, 1); renderAll(); } })])]));
      var hn = el('div', { class: 'frhint', 'data-fr': f.uid }); bd.appendChild(hn);
    });
    var updHints = function () { Array.prototype.forEach.call(bd.querySelectorAll('.frhint'), function (x) { var fr = state.frascos.filter(function (y) { return y.uid === x.getAttribute('data-fr'); })[0], tx = fr ? frHint(fr) : ''; x.textContent = tx; x.style.display = tx ? '' : 'none'; x.classList.toggle('ok', /^✓/.test(tx)); }); };
    bd._updHints = updHints; setTimeout(updHints, 0);
    var exams = examList(state.exam), two = exams.length > 1;
    var sg = el('div', { id: 'frsug', class: 'frsug' }); bd.appendChild(sg); renderFrSug(sg);
    // "Más sitios": Sydney y botones rápidos plegados; a la vista solo lo sugerido. Se abre solo si no hay nada sugerido ni frascos.
    var sugN = frSugList().filter(function (x) { return !x.done; }).length;
    var more = el('details', { class: 'frmore' });
    more.open = frMoreOpen != null ? frMoreOpen : (!sugN && !state.frascos.length);
    more.appendChild(el('summary', { html: '<span>Más sitios</span><small>' + (exams.indexOf('eda') >= 0 ? 'Sydney, duodeno, esófago' : '') + (two ? ' · ' : '') + (exams.indexOf('colono') >= 0 ? 'escalonadas, segmentos de colon' : '') + '</small>' }));
    more.addEventListener('toggle', function () { frMoreOpen = more.open; });
    bd.appendChild(more);
    // Botones rápidos separados por examen: Sydney y sitios altos solo en EDA; escalonadas y segmentos solo en colonoscopia
    exams.forEach(function (ex) {
      var blk = el('div', { class: 'frblk frblk-' + ex });
      if (two) blk.appendChild(el('div', { class: 'frblkh', text: ex === 'eda' ? 'Digestivo alto (EDA)' : 'Colon e íleon (colonoscopia)' }));
      if (ex === 'eda') {
        var sy = el('div', { class: 'sydney' }, [el('a', { class: 'lbl scl', href: '#', title: 'Ver los 5 sitios del protocolo Sydney (los frascos se agregan con los botones de al lado)', text: 'Protocolo Sydney ⓘ', onclick: function (e) { e.preventDefault(); var sc = SCALES.filter(function (x) { return x.k === 'Sydney'; })[0]; if (sc) showScale(e.currentTarget, sc.t, sc.d, sc.rows); } })]);
        Object.keys(SYDNEY).forEach(function (k) {
          var o = SYDNEY[k];
          sy.appendChild(el('button', { class: 'chip' + (String(settings.sydney || '1') === k ? ' pref' : ''), type: 'button', text: o.label, title: o.hint, onclick: function () { addSydney(k); } }));
        });
        sy.appendChild(el('span', { class: 'muted', style: 'font-size:11px', text: 'Se recuerda tu preferencia (marcada)' }));
        blk.appendChild(sy);
      }
      var q = el('div', { class: 'addrow' });
      if (ex === 'colono') q.appendChild(el('button', { class: 'addbig', type: 'button', text: 'Biopsias escalonadas', title: 'Un frasco por segmento', onclick: function () { snapshot(); FR_QUICK.colono.forEach(function (x) { addFrasco(x[0].charAt(0).toLowerCase() + x[0].slice(1), x[1], true, false, 'colono'); }); renderAll(); } }));
      FR_QUICK[ex].forEach(function (x) { q.appendChild(el('button', { class: 'quick', type: 'button', text: x[0], onclick: function () { addFrasco(x[0].charAt(0).toLowerCase() + x[0].slice(1), x[1], false, false, ex); } })); });
      blk.appendChild(q); more.appendChild(blk);
    });
    if (!state.frascos.length) bd.appendChild(el('div', { class: 'empty', html: 'Tip: en cada hallazgo, el botón ' + SVG.jar + ' lo envía directo a un frasco nuevo con su rótulo.' }));
    return card;
  }
  // Interruptor de biopsias: encendido por defecto solo si hay frascos o la indicación las incluye de rutina
  var BX_RUT = { eda: ['screening', 'celiaca', 'disfagia', 'metaplasia', 'anemia', 'diarrea', 'erradicacion'], colono: ['Diarrea crónica', 'Control de enfermedad inflamatoria intestinal'] };
  function bxRoutine() {
    var exs = examList(state.exam), E = (state.sections.eda_datos || {}).v || {}, C = (state.sections.col_datos || {}).v || {};
    var e = Array.isArray(E.indicacion) ? E.indicacion : [], c = Array.isArray(C.indic) ? C.indic : [];
    return (exs.indexOf('eda') >= 0 && e.some(function (v) { return BX_RUT.eda.indexOf(v) >= 0; })) || (exs.indexOf('colono') >= 0 && c.some(function (v) { return BX_RUT.colono.indexOf(v) >= 0; }));
  }
  // Hallazgos que llevan biopsia/resección de rutina: pólipos y resecciones, lesiones neoplásicas, EII, Barrett, EoE, colitis microscópica
  var BX_FID = /^(col_polipo|col_polipos_mult|col_poliposis|col_lst|col_neoplasia|les_(adenoma|linfoma|neo_|sup_|tne|polipo|papiloma|spigelman)|eii_|eso_barrett|eso_eoe|cb_microscopica|cb_colitis|duo_enteropatia)/;
  function activeSecs() { var exs = examList(state.exam); return Object.keys(state.sections).filter(function (sid) { var S = SEC[sid]; return S && (S.exam === 'both' || exs.indexOf(S.exam) >= 0); }); }
  function bxFindings() {
    return activeSecs().some(function (sid) {
      return ((state.sections[sid] || {}).findings || []).some(function (fi) {
        var v = fi.v || {};
        if (BX_FID.test(fi.fid || '')) return true;
        return (h.has(v.reseccion) && v.reseccion !== 'no' && /asa|pinza|EMR|ESD|polipect/i.test(v.reseccion)) || (h.has(v.manejo) && v.manejo !== 'no' && /EMR|ESD|asa|resecc/i.test(v.manejo));
      });
    });
  }
  // v1.2.42 (Lucho): biopsias APAGADAS por defecto, salvo indicación de Sydney (EDA). Lo demás se confirma en el doble chequeo
  function sydRoutine() {
    if (examList(state.exam).indexOf('eda') < 0) return false;
    if (((state.sections.estomago || {}).findings || []).some(function (f) { return f.fid === 'est_bypass' || f.fid === 'est_gastrectomia_total'; })) return false;
    var E = (state.sections.eda_datos || {}).v || {}, e = Array.isArray(E.indicacion) ? E.indicacion : [];
    return e.some(function (v) { return FR_SUG[0].eda.indexOf(v) >= 0; });
  }
  function frOn() { if (state.bxOn === true || state.bxOn === false) return state.bxOn; return state.frascos.some(function (f) { return String(f.sitio || '').trim(); }) || sydRoutine(); }
  // Lista de sitios para el menú de cada frasco: primero lo sugerido por la indicación/hallazgos, luego todo el tubo digestivo
  var FR_SITES = [
    ['Esófago', ['esófago proximal', 'esófago medio', 'esófago distal', 'esófago medio y proximal', 'unión escamocolumnar', 'Barrett (protocolo de Seattle, 4 cuadrantes cada 2 cm)', 'lesión esofágica'], 'eda'],
    ['Estómago', ['cardias', 'fondo gástrico', 'cuerpo, curvatura mayor (Sydney 5)', 'cuerpo, curvatura menor (Sydney 4)', 'incisura angularis/ángulo (Sydney 3)', 'antro, curvatura mayor (Sydney 1)', 'antro, curvatura menor (Sydney 2)', 'antro e incisura angularis/ángulo (Sydney 1-3)', 'cuerpo (Sydney 4-5)', 'bordes de úlcera gástrica', 'lesión gástrica', 'pólipo gástrico'], 'eda'],
    ['Duodeno', ['bulbo duodenal', 'segunda porción duodenal', 'papila duodenal', 'lesión duodenal'], 'eda'],
    ['Íleon y colon', ['íleon terminal', 'válvula ileocecal', 'ciego', 'colon ascendente', 'ciego y colon ascendente', 'colon derecho', 'ángulo hepático', 'colon transverso', 'ángulo esplénico', 'colon descendente', 'colon izquierdo', 'colon sigmoides', 'recto', 'anastomosis', 'pólipo (resección)', 'lesión colónica'], 'colono']
  ];
  function frSiteSug() {
    var out = [];
    var add = function (x) { if (x && out.indexOf(x) < 0 && findFrasco(x) < 0) out.push(x); };
    frSugList().forEach(function (x) { if (x.done) return; var fr = x.g.k === 'sydney' ? (SYDNEY[String(settings.sydney || '1')] || SYDNEY['1']).fr : x.g.fr; fr.forEach(function (y) { add(y[0]); }); });
    activeSecs().forEach(function (sid) { var S = SEC[sid]; if (!S) return; var ex = S.exam === 'both' ? examList(state.exam)[0] : S.exam; ((state.sections[sid] || {}).findings || []).forEach(function (fi) { var d = FIND[fi.fid]; if (!d || (typeof d.biopsy !== 'function' && !BX_FID.test(fi.fid || ''))) return; try { var lb = frascoLabel(S, fi, ex); if (lb) add(splitLabel(lb, 2).map(function (p) { return p[0]; })[0] || lb); } catch (e) { } }); });
    return out.slice(0, 8);
  }
  function sugEx(t) { var e = frEx({ sitio: t }); return e || undefined; }
  var frDD = null;
  function closeFrDD() { if (frDD) { frDD.remove(); frDD = null; } }
  function openFrDD(inp, f) {
    closeFrDD();
    var exs = examList(state.exam), q = norm(inp.value || '');
    var box = el('div', { class: 'frdd', role: 'listbox' });
    var pick = function (t, ex) { snapshot(); f.sitio = t; f.manual = true; if (ex) f.ex = ex; inp.value = t; closeFrDD(); refresh(); };
    var grp = function (title, items, cls, ex) {
      items = items.filter(function (t) { return !q || norm(t).indexOf(q) >= 0; }); if (!items.length) return;
      box.appendChild(el('div', { class: 'frddh' + (cls ? ' ' + cls : ''), text: title }));
      items.forEach(function (t) { box.appendChild(el('button', { class: 'frddi' + (cls ? ' ' + cls : ''), type: 'button', text: h.cap(t), onmousedown: function (e) { e.preventDefault(); pick(t, ex || sugEx(t)); } })); });
    };
    var sugs = frSiteSug();
    grp('Sugerido para este examen', sugs, 'sug');
    var hasSug = box.children.length > 0;
    // con sugerencias y sin texto escrito: solo lo sugerido, el resto detrás de "Más sitios…"
    if (hasSug && !q && !inp._ddAll) {
      box.appendChild(el('button', { class: 'frddi frddmore', type: 'button', text: 'Más sitios…', onmousedown: function (e) { e.preventDefault(); inp._ddAll = true; openFrDD(inp, f); } }));
    } else FR_SITES.forEach(function (g) { if (exs.indexOf(g[2]) >= 0) grp(g[0], g[1], '', g[2]); });
    if (!box.children.length) return;
    document.body.appendChild(box); frDD = box; box._inp = inp;
    var r = inp.getBoundingClientRect(), H = Math.min(320, window.innerHeight - r.bottom - 12);
    box.style.left = Math.max(8, r.left) + 'px'; box.style.width = Math.max(260, r.width) + 'px';
    if (H < 160) { box.style.maxHeight = Math.min(320, r.top - 12) + 'px'; box.style.bottom = (window.innerHeight - r.top + 4) + 'px'; }
    else { box.style.maxHeight = H + 'px'; box.style.top = (r.bottom + 4) + 'px'; }
  }
  function placeFrDD() { if (!frDD || !frDD._inp) return; var inp = frDD._inp; if (!inp.isConnected) return closeFrDD(); var r = inp.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) return closeFrDD(); var H = Math.min(320, window.innerHeight - r.bottom - 12); frDD.style.left = Math.max(8, r.left) + 'px'; frDD.style.width = Math.max(260, r.width) + 'px'; frDD.style.top = frDD.style.bottom = ''; if (H < 160) { frDD.style.maxHeight = Math.min(320, r.top - 12) + 'px'; frDD.style.bottom = (window.innerHeight - r.top + 4) + 'px'; } else { frDD.style.maxHeight = H + 'px'; frDD.style.top = (r.bottom + 4) + 'px'; } }
  window.addEventListener('scroll', function (e) { if (frDD && !frDD.contains(e.target)) placeFrDD(); }, true);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', placeFrDD);
  function navFrDD(e) { if (!frDD) return false; var it = Array.prototype.slice.call(frDD.querySelectorAll('.frddi')); if (!it.length) return false; var k = it.indexOf(frDD.querySelector('.frddi.act')); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); k = e.key === 'ArrowDown' ? Math.min(it.length - 1, k + 1) : Math.max(0, k - 1); it.forEach(function (x, j) { x.classList.toggle('act', j === k); }); it[k].scrollIntoView({ block: 'nearest' }); return true; } if (e.key === 'Enter' && k >= 0) { e.preventDefault(); it[k].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); return true; } return false; }
  window.addEventListener('resize', function () { if (!window.visualViewport) closeFrDD(); else placeFrDD(); });
  // doble clic en ✕: el 2.º clic caería en el ✕ del siguiente elemento (que queda en el mismo lugar) y borraría dos
  var lastDel = 0; function dblDel() { var n = Date.now(); if (n - lastDel < 400) return true; lastDel = n; return false; }
  function frActive() { return frOn() ? state.frascos : []; }
  // rótulos "Frasco n" del editor al escribir/borrar un sitio (sin redibujar la tarjeta, para no perder el foco): igual que el informe
  function renumFr() { var k = 0; state.frascos.forEach(function (f) { var r = document.getElementById('fr-' + f.uid), sp = r && r.querySelector('.n'); if (h.has(f.sitio)) k++; if (sp) sp.textContent = h.has(f.sitio) ? 'Frasco ' + k : 'Nuevo frasco'; }); }
  // Frascos sugeridos según la indicación (solo sugerencias: nunca se agregan solos)
  var FR_SUG = [
    { k: 'sydney', ex: 'eda', label: 'Sydney (protocolo)', eda: ['dispepsia', 'dolor', 'screening', 'erradicacion', 'metaplasia', 'anemia'], hint: 'Biopsias gástricas según tu preferencia de frascos Sydney' },
    { k: 'duo', ex: 'eda', label: 'Duodeno: bulbo 1-2 + D2 4', eda: ['celiaca', 'anemia', 'diarrea', 'peso'], fr: [['bulbo duodenal', 2], ['segunda porción duodenal', 4]], hint: 'Sospecha celíaca: bulbo (1-2) en frasco aparte + segunda porción (≥ 4)' },
    { k: 'eoe', ex: 'eda', label: 'Esófago distal + medio/proximal (EoE) 3+3', eda: ['disfagia', 'cuerpo'], re: /eosin|\beoe\b|impactaci/, fr: [['esófago distal', 3], ['esófago medio y proximal', 3]], hint: 'Esofagitis eosinofílica: ≥ 6 biopsias de al menos dos niveles' },
    { k: 'cm', ex: 'colono', label: 'Colon derecho + izquierdo (colitis microscópica) 2+2', col: ['Diarrea crónica'], re: /microsc|colagen|linfocit/, fr: [['colon derecho', 2], ['colon izquierdo', 2]], hint: 'Diarrea crónica: biopsias de colon derecho e izquierdo aunque la mucosa sea normal' },
    { k: 'eii', ex: 'colono', label: 'Escalonadas por segmento (EII)', col: ['Control de enfermedad inflamatoria intestinal'], fr: FR_QUICK.colono.map(function (x) { return [x[0].charAt(0).toLowerCase() + x[0].slice(1), x[1]]; }), hint: 'Un frasco por segmento (íleon, colon derecho, transverso, izquierdo, sigmoides y recto)' }
  ];
  function frSugList() {
    var exs = examList(state.exam), out = [];
    var E = (state.sections.eda_datos || {}).v || {}, C = (state.sections.col_datos || {}).v || {};
    var eInd = Array.isArray(E.indicacion) ? E.indicacion : [], cInd = Array.isArray(C.indic) ? C.indic : [];
    var eTxt = norm(E.indicacion_otra), cTxt = norm(C.indic_txt);
    var lab = function (sid, fid, v) { var f = fldOf(sid, fid), o = f && optsOf(f).filter(function (o) { return o.v === v; })[0]; return h.lc(o ? o.label : v); };
    FR_SUG.forEach(function (g) {
      if (exs.indexOf(g.ex) < 0) return;
      var why = [];
      if (g.ex === 'eda') { eInd.forEach(function (v) { if ((g.eda || []).indexOf(v) >= 0) why.push(lab('eda_datos', 'indicacion', v)); }); if (g.re && g.re.test(eTxt)) why.push('otra indicación'); if (g.k === 'eoe' && !why.length && state.frascos.some(function (f) { return /eosin|\beoe\b/.test(norm(f.sitio)); })) why.push('sospecha de EoE'); }
      else { cInd.forEach(function (v) { if ((g.col || []).indexOf(v) >= 0) why.push(lab('col_datos', 'indic', v)); }); if (g.re && g.re.test(cTxt)) why.push('otra indicación'); }
      if (!why.length) return;
      // respeta lo que el médico ya escribió: si sus frascos (de este examen) son de otro sitio, no insistir con Sydney
      if (g.k === 'sydney' && ((state.sections.estomago || {}).findings || []).some(function (f) { return f.fid === 'est_bypass' || f.fid === 'est_gastrectomia_total'; })) return; // sin antro: no hay Sydney
      if (g.k === 'sydney') { var own = state.frascos.filter(function (f) { return String(f.sitio || '').trim() && frEx(f) === 'eda'; }); if (own.length && !own.some(function (f) { return /antr|cuerpo|incisur|[aá]ngulo|g[aá]str|fondo|sydney/i.test(f.sitio); })) return; }
      if (g.k === 'eoe' && state.frascos.reduce(function (a, x) { return a + (/esofag/.test(norm(x.sitio)) ? (parseInt(x.n, 10) || 0) : 0); }, 0) >= 6) { out.push({ g: g, why: why, done: true }); return; }
      var done = g.k === 'sydney' ? state.frascos.some(function (f) { return /\(Sydney [1-5]|sydney/i.test(f.sitio || ''); }) : g.fr.every(function (x) { return findFrasco(x[0]) >= 0; });
      out.push({ g: g, why: why, done: done });
    });
    return out;
  }
  function addSug(g) {
    if (g.k === 'sydney') { var k = String(settings.sydney || '1'); addSydney(SYDNEY[k] ? k : '1'); return; }
    snapshot(); var n = 0;
    g.fr.forEach(function (x) { if (findFrasco(x[0]) < 0) { addFrasco(x[0], x[1], true, false, g.ex); n++; } });
    renderAll(); toast(n ? 'Agregado: ' + g.label + ' · Ctrl+Z para deshacer' : 'Ya estaban agregados');
  }
  function renderFrSug(host) {
    host = host || document.getElementById('frsug'); if (!host) return;
    var L = frSugList(), why = [];
    L.forEach(function (x) { x.why.forEach(function (w) { if (why.indexOf(w) < 0) why.push(w); }); });
    var sig = JSON.stringify(L.map(function (x) { return [x.g.k, x.done]; })) + why.join('|');
    if (host._sig === sig) return; host._sig = sig;
    // sugerencias ya cumplidas no se muestran: si todas están hechas, la barra desaparece
    var Lp = L.filter(function (x) { return !x.done; });
    host.innerHTML = ''; host.style.display = Lp.length ? '' : 'none';
    if (!Lp.length) return;
    L = Lp;
    host.appendChild(el('span', { class: 'lbl', text: 'Sugerido para ' + why.join(', ') + ':' }));
    L.forEach(function (x) {
      host.appendChild(el('button', { class: 'chip sug' + (x.done ? ' done' : ''), type: 'button', disabled: x.done ? true : null, text: (x.done ? '✓ ' : '+ ') + x.g.label, title: x.done ? 'Ya agregado' : x.g.hint + ' (clic para agregar)', onclick: function () { addSug(x.g); } }));
    });
  }

  function conclCard() {
    var card = el('div', { class: 'card sec', id: 'sec-concl' });
    card.appendChild(el('div', { class: 'hd' }, [el('h2', { text: 'Conclusión' }), el('span', { class: 'badge', text: 'automática' }), el('span', { class: 'sp' }),
      el('button', { class: 'btn sm', type: 'button', html: SVG.plus + 'Línea', onclick: function () { snapshot(); state.conclExtra.push({ uid: uid(), text: '', exam: examList(state.exam)[0] }); renderAll(); var ins = document.querySelectorAll('#sec-concl input.cx'); if (ins.length) ins[ins.length - 1].focus(); } })]));
    var bd = el('div', { class: 'bd', id: 'conclList' }); card.appendChild(bd);
    return card;
  }
  function moveConcl(b, key, d) {
    var keys = b.concl.map(function (c) { return c.key; }), i = keys.indexOf(key), j = i + d;
    if (i < 0 || j < 0 || j >= keys.length) return;
    snapshot(); keys.splice(j, 0, keys.splice(i, 1)[0]); state.conclOrder[b.exam] = keys; refresh();
  }
  function editConcl(line, c) {
    var span = line.querySelector('.ctext'); if (!span) return;
    var inp = el('input', { class: 'cxe', type: 'text', value: c.text, style: 'flex:1;font-weight:600', title: 'Enter: guardar · Esc: cancelar · vacío: volver al texto automático' });
    var done = false;
    var finish = function (ok) {
      if (done) return; done = true;
      var val = inp.value.trim().replace(/\.\s*$/, '');
      if (ok && val !== c.text) {
        snapshot();
        if (!val || val === c.auto) delete state.conclOv[c.key]; else state.conclOv[c.key] = { t: val, auto: c.auto };
      }
      inp.blur(); refresh();
    };
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); } };
    inp.onblur = function () { finish(true); };
    inp.onclick = function (e) { e.stopPropagation(); };
    line.replaceChild(inp, span); inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) { }
  }
  function renderConclEditor(m) {
    var bd = $('#conclList'); if (!bd) return;
    if (bd.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    bd.innerHTML = '';
    var mini = function (txt, title, fn, dis) { return el('button', { class: 'btn ghost sm', type: 'button', text: txt, title: title, disabled: dis ? true : null, style: 'padding:2px 6px;min-width:0', onclick: function (e) { e.stopPropagation(); fn(); } }); };
    m.blocks.forEach(function (b) {
      // conclusión de una plantilla propia con espacios «____»: casillas para llenarlos
      if (!b.hasFind && isObj(state.conclNormOv) && huecos(state.conclNormOv[b.exam]).length) { var hc = huecosUI(function () { return state.conclNormOv[b.exam] || ''; }, function (t) { state.conclNormOv[b.exam] = t; lazy(refresh); save(); }); hc.classList.add('hue-concl'); bd.appendChild(hc); }
      // EDA + colonoscopia: "+ Línea" en cada bloque (la línea libre queda bajo ese examen)
      if (m.blocks.length > 1) bd.appendChild(el('div', { class: 'muted', style: 'font-size:11.5px;font-weight:700;display:flex;align-items:center;gap:6px' }, [el('span', { text: b.title }),
        mini('+ Línea', 'Agregar una línea libre bajo ' + b.title, function () { snapshot(); var u = uid(); state.conclExtra.push({ uid: u, text: '', exam: b.exam }); renderAll(); var t = document.querySelector('#sec-concl [data-k="x:' + u + '"] input.cx'); if (t) t.focus(); })]));
      b.concl.forEach(function (c, i) {
        var mv = el('span', { class: 'cl-act', style: 'display:inline-flex;gap:0;opacity:.7;flex:0 0 auto' }, [
          mini('↑', 'Subir línea', function () { moveConcl(b, c.key, -1); }, i === 0),
          mini('↓', 'Bajar línea', function () { moveConcl(b, c.key, 1); }, i === b.concl.length - 1)]);
        if (c.extra) {
          var inp = el('input', { class: 'cx', type: 'text', value: c.extra.text, placeholder: 'Línea de conclusión libre', style: 'flex:1' });
          inp.onfocus = function () { inp._snap = 0; }; inp.oninput = function () { foto1(inp); c.extra.text = inp.value; lazy(refresh); };
          inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); refresh(); } };
          bd.appendChild(el('div', { class: 'concl-line', 'data-k': c.key }, [inp, mv, el('button', { class: 'btn ghost sm danger', type: 'button', html: SVG.x, title: 'Quitar línea', onclick: function () { snapshot(); state.conclExtra.splice(state.conclExtra.indexOf(c.extra), 1); refresh(); } })]));
          return;
        }
        var line = el('div', { class: 'concl-line' + (c.off ? ' off' : '') + (c.edited ? ' edited' : ''), 'data-k': c.key, title: 'Clic: incluir/excluir · ✎: editar texto' }, [el('span', { class: 'ctext', text: c.text })]);
        if (c.edited) line.appendChild(el('span', { class: 'badge', style: 'flex:0 0 auto', text: c.stale ? '⚠ editada desactualizada' : 'editada', title: (c.stale ? 'Cambiaron los hallazgos después de editar: revisa. ' : '') + 'Texto automático: ' + c.auto }));
        line.appendChild(mini('✎', 'Editar el texto de esta línea (se conserva aunque cambies los campos)', function () { editConcl(line, c); }));
        if (c.edited) line.appendChild(mini('↺', 'Volver al texto automático', function () { snapshot(); delete state.conclOv[c.key]; refresh(); }));
        line.appendChild(mv);
        line.onclick = function (e) { if (e.target.tagName === 'INPUT') return; snapshot(); if (c.off) delete state.conclHidden[c.key]; else state.conclHidden[c.key] = c.auto; refresh(); };
        bd.appendChild(line);
      });
    });
    bd.appendChild(el('div', { class: 'empty', text: 'Se genera sola desde los hallazgos. Clic en una línea: excluirla · ✎ editar · ↑↓ reordenar.' }));
  }

  // ---------- actions ----------
  function locChoices(f, s) { return ((f.type === 'loc' || f.type === 'locs') && !f.options) ? (s.locations || []) : optsOf(f).map(function (o) { return o.v; }); }
  function addFinding(secId, fid, silent, keepFocus) {
    var def = FIND[fid], ss = state.sections[secId], s = SEC[secId];
    if (!def || !ss || !s) { console.warn('addFinding: hallazgo o sección inexistente', secId, fid); return null; }
    snapshot();
    var fi = { uid: uid(), fid: fid, v: initVals(secId, fid) }; supone(fi);
    // no saturar: colapsar los hallazgos anteriores de la misma sección
    ss.findings.forEach(function (o) { o._min = true; });
    ss.findings.push(fi); ss._min = false;
    // frascos propios del hallazgo (EII: biopsias escalonadas): se agregan los que falten, sin duplicar rótulos
    // (los frascos propios del hallazgo, p. ej. escalonadas de EII, los mantiene syncAutoFrascos y se quitan si el hallazgo deja de pedirlos)
    usage[secId + '|' + fid] = (usage[secId + '|' + fid] || 0) + 1; lsSet(LS.use, usage);
    renderAll(); flashFind(fi.uid, !keepFocus); if (window.EndoUI.lugares) window.EndoUI.lugares.nace(fi.uid);
    if (!silent) toast('+ ' + def.label + ' en ' + s.title);
    return fi.uid;
  }
  // Agrega (o quita) un hallazgo sin rehacer el editor: lo usa el tablero de pólipos, que redibuja todo al cerrarse
  function ponFind(secId, fid, vals, lapiz) {
    var ss = state.sections[secId]; if (!FIND[fid] || !ss) return null; snapshot();
    var fi = { uid: uid(), fid: fid, v: initVals(secId, fid) }; supone(fi); ss.findings.forEach(function (o) { o._min = true; }); fi._min = true;
    Object.keys(vals || {}).forEach(function (k) { fi.v[k] = clone(vals[k]); if ((lapiz || []).indexOf(k) < 0) dicho(fi, k); else if (fi._s) fi._s[k] = JSON.stringify(fi.v[k]); });
    ss.findings.push(fi); usage[secId + '|' + fid] = (usage[secId + '|' + fid] || 0) + 1; lsSet(LS.use, usage); refresh(); return fi.uid;
  }
  function quitaFind(secId, u) { var A = (state.sections[secId] || {}).findings || [], fi = A.filter(function (x) { return x.uid === u; })[0]; if (!fi) return; snapshot(); A.splice(A.indexOf(fi), 1); trasBorrar(SEC[secId], fi); refresh(); }
  // «Lápiz y tinta» (v1.2.80): lo que la app puso sin que nadie lo dijera queda anotado en fi._s = { campo: valor puesto }.
  // Sigue «en lápiz» mientras el valor sea ese mismo; al tocarlo, dictarlo o confirmarlo pasa a tinta (1).
  // Un hallazgo sin _s (informes de antes, plantillas propias) va entero en tinta.
  function supone(fi) {
    if (tplEdit) { delete fi._s; return fi; } fi._s = {}; ((FIND[fi.fid] || {}).fields || []).forEach(function (f) { var x = fi.v[f.id]; if (x !== undefined) fi._s[f.id] = JSON.stringify(x); });
    return fi;
  }
  function enLapiz(fi, id) { return !!fi._s && typeof fi._s[id] === 'string' && fi._s[id] === JSON.stringify(fi.v[id]); }
  function dicho(fi, id) { if (!fi || !isObj(fi._s) || typeof fi._s[id] !== 'string') return false; fi._s[id] = 1; return true; }
  function dichoUid(uid, ids) { Object.keys(state.sections).forEach(function (k) { state.sections[k].findings.forEach(function (fi) { if (fi.uid === uid) [].concat(ids).forEach(function (id) { dicho(fi, id); }); }); }); }
  // confirmar un pendiente: el dato en lápiz pasa a tinta; el resto queda anotado en _qc
  function qOk(x) { if (x.uid && x.fid) dichoUid(x.uid, x.fid); if (!x.lapiz) { state._qc = state._qc || {}; state._qc[qwKey(x)] = 1; } }
  // Valores iniciales de un hallazgo nuevo (los mismos que usa la vista previa del buscador)
  function initVals(secId, fid) {
    var def = FIND[fid], s = SEC[secId], fi = { v: defaults(def.fields) };
    // ubicación: si el campo no trae default, usar la última usada para este hallazgo en esta sección
    (def.fields || []).forEach(function (f) {
      // default propio de la sección (ej. TNE en Duodeno → tipo duodenal)
      if (f.defaultIn && f.defaultIn[secId] !== undefined) fi.v[f.id] = clone(f.defaultIn[secId]);
      // default de ubicación que no existe en esta sección → vacío (ej. "bulbo" si se agrega en estómago)
      if (f.type === 'loc' && f.default !== undefined && h.has(fi.v[f.id]) && locChoices(f, s).indexOf(fi.v[f.id]) < 0) fi.v[f.id] = '';
      if ((f.type !== 'loc' && f.type !== 'locs') || h.has(fi.v[f.id])) return;
      var last = lastLoc[secId + '|' + fid + '|' + f.id], ok = locChoices(f, s);
      if (f.type === 'loc' && typeof last === 'string' && ok.indexOf(last) >= 0) fi.v[f.id] = last;
      if (f.type === 'locs' && Array.isArray(last)) { var arr = last.filter(function (x) { return ok.indexOf(x) >= 0; }); if (arr.length) fi.v[f.id] = arr; }
    });
    return fi.v;
  }
  // Desplaza solo el contenedor con scroll (o la ventana) lo justo para que el elemento se vea (block: 'nearest'),
  // sin saltos de página; instantáneo con "reducir movimiento"
  function scrollNear(e) {
    if (!e || !e.getBoundingClientRect) return;
    var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, beh = rm ? 'auto' : 'smooth';
    var sc = e.parentElement;
    while (sc && sc !== document.body && sc !== document.documentElement) {
      var cs = getComputedStyle(sc);
      if (/(auto|scroll)/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight + 1) break;
      sc = sc.parentElement;
    }
    var win = !sc || sc === document.body || sc === document.documentElement;
    var r = e.getBoundingClientRect(), top, bot;
    if (win) { var tp = $('#top'), tb = tp ? tp.getBoundingClientRect().bottom : 0; top = Math.max(0, tb) + 8; bot = window.innerHeight - 8; }
    else { var R0 = sc.getBoundingClientRect(); top = R0.top + 8; bot = R0.bottom - 8; }
    var d = 0;
    if (r.top < top) d = r.top - top;
    else if (r.bottom > bot) d = Math.min(r.bottom - bot, r.top - top);
    if (Math.abs(d) < 1) return;
    try { (win ? window : sc).scrollBy({ top: d, behavior: beh }); } catch (x) { (win ? window : sc).scrollBy(0, d); }
  }
  // Primer campo "clave" de un hallazgo: ubicación vacía > elección vacía > primer campo visible
  function keyField(card) {
    var flds = Array.prototype.filter.call(card.querySelectorAll('.fb .fld'), function (b) { return b.style.display !== 'none'; });
    var empty = function (b) { return !b.querySelector('.chip.on') && !Array.prototype.some.call(b.querySelectorAll('input,select'), function (i) { return i.value !== ''; }); };
    var u = card.id.slice(2), L = liveEls[u], byId = {};
    if (L) (L.def.fields || []).forEach(function (f) { byId[f.id] = f; });
    var typ = function (b) { var f = byId[b.getAttribute('data-f')]; return f ? f.type : ''; };
    return flds.filter(function (b) { return /^locs?$/.test(typ(b)) && empty(b); })[0] || flds.filter(function (b) { return /^(chips|size|num|select)$/.test(typ(b)) && empty(b); })[0] || flds[0];
  }
  function flashFind(u, focus) {
    var e = document.getElementById('f-' + u); if (!e || $('.ov.mapov')) return; // con el mapa abierto no se mueve el editor de atrás
    if (e.classList.contains('min')) { e.classList.remove('min'); if (liveEls[u]) liveEls[u].fi._min = false; }
    e.classList.add('isnew'); setTimeout(function () { e.classList.remove('isnew'); }, 1200);
    scrollNear(e);
    var b = keyField(e);
    if (b) {
      if (focus) { var t = b.querySelector('.chip.on') || b.querySelector('input:not([type=hidden])') || b.querySelector('.chip,select,.tgl,button'); if (t) try { t.focus({ preventScroll: true }); } catch (x) { t.focus(); } }
      b.style.transition = 'box-shadow .3s'; b.style.boxShadow = '0 0 0 2px var(--accent)'; b.style.borderRadius = '8px';
      setTimeout(function () { b.style.boxShadow = ''; }, 1400);
    }
  }
  function normLab(x) { return norm(x).replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim(); }
  function findFrasco(sitio) { var k = normLab(sitio); if (!k) return -1; for (var i = 0; i < state.frascos.length; i++) if (normLab(state.frascos[i].sitio) === k) return i; return -1; }
  function flashFrasco(i) { var f = state.frascos[i], e = f && document.getElementById('fr-' + f.uid); if (!e) return; e.style.transition = 'box-shadow .3s'; e.style.boxShadow = '0 0 0 2px var(--accent)'; setTimeout(function () { e.style.boxShadow = ''; }, 1400); }
  // Devuelve el índice del frasco (nuevo o ya existente con el mismo rótulo)
  function addFrasco(sitio, n, noRender, noScroll, ex) {
    var dup = findFrasco(sitio);
    if (!noRender) dcMark('bx');
    if (dup >= 0) { if (!noRender) { toast('Ya existe: Frasco ' + (dup + 1) + ' (' + state.frascos[dup].sitio + ')'); flashFrasco(dup); } return dup; }
    if (!noRender) snapshot();
    if (state.bxOn === false) state.bxOn = true;
    state.frascos.push({ uid: uid(), sitio: sitio, n: n, ex: EXAMS[ex] ? ex : (examList(state.exam).length === 1 ? state.exam : undefined) });
    if (!noRender) {
      renderAll();
      if (!noScroll) { var c = $('#sec-frascos'); if (c) scrollNear(c); }
      if (!sitio && !coarse()) { var ins = document.querySelectorAll('#sec-frascos input.s'); if (ins.length) ins[ins.length - 1].focus({ preventScroll: true }); }
      else flashFrasco(state.frascos.length - 1);
    }
    return state.frascos.length - 1;
  }
  function frascoLabel(s, fi, ex) {
    var def = FIND[fi.fid], v = Object.assign({}, fi.v, { _tag: fi._tag || '' });
    var lab = String(call(def.biopsy, [v, h, ctxOf(s, ex)], def.id + '.biopsy')).trim();
    if (!lab) {
      var loc = (def.fields || []).filter(function (f) { return f.type === 'loc' || f.type === 'locs'; }).map(function (f) { return Array.isArray(v[f.id]) ? h.list(v[f.id]) : v[f.id]; }).filter(h.has)[0];
      lab = h.lc(def.label) + (loc ? ' de ' + loc : ' (' + h.lc(s.title) + ')');
    }
    if (fi._tag && lab.indexOf(fi._tag) < 0) lab += ' ' + fi._tag;
    lab = lab.replace(/(^|\s)(\S+)\s+\2(?=\s|,|$)/gi, '$1$2'); // "Lesión lesión" → "Lesión"
    return lab;
  }
  function toFrasco(s, fi, ex) {
    var lab = frascoLabel(s, fi, ex), before = state.frascos.length;
    var rv = fi.v || {}, pieza = (h.has(rv.reseccion) && rv.reseccion !== 'no' && rv.reseccion !== 'pinza') || (h.has(rv.manejo) && rv.manejo !== 'no' && /EMR|ESD|asa/i.test(rv.manejo));
    if (rv.recup === 'no') pieza = false;
    var n0 = pieza ? Math.max(1, Number(rv.nfrag) || 1) : (rv.recup === 'no' ? '' : 2);
    // "(8 muestras)" del rótulo va al n.º de muestras, igual que en el frasco automático (no "(8 muestras), 2 muestras")
    var sp = splitLabel(lab, n0); if (sp.length === 1) { lab = sp[0][0]; if (!pieza) n0 = sp[0][1]; }
    var i = addFrasco(lab, n0, false, true, ex);
    if (state.frascos.length > before) {
      // queda ligado al hallazgo: si lo borras, el frasco también se va
      var nf = state.frascos[i]; if (nf && !nf.src) { nf.src = fi.uid + '#b'; nf.btn = true; }
      toast('Frasco ' + (i + 1) + ': ' + lab + (rv.recup === 'no' ? ' · pieza no recuperada: indica el n.º de muestras' : '') + ' · Ctrl+Z para deshacer');
    }
  }

  // ---------- refresh / preview ----------
  var lastModel, lastParas = {}, lastHTML = '';
  // Frasco automático: pieza recuperada (pólipo/lesión resecada) o biopsias marcadas como tomadas en el hallazgo.
  // Se actualiza solo hasta que lo edites a mano; si lo quitas, no vuelve a aparecer para ese hallazgo.
  var BX_IDS = ['biopsia', 'biopsias', 'bx', 'biop', 'peri', 'aleat', 'muestra', 'tx', 'manejo'];
  var BX_YES = { tomadas: 1, seattle: 1, dirigidas: 1, macro: 1, pinza: 1, biopsia: 1, si: 1, 'sí': 1 };
  var BX_TX = { bx: 1, bxm: 1, bob: 1 };
  // campo 'manejo': solo los valores que implican muestras (no 'pinza' de extracción de cuerpo extraño)
  var BX_MAN = { biopsias: 1, 'biopsias representativas': 1, 'resección de los de mayor tamaño': 1 };
  var NB_IDS = ['nb', 'n_biop', 'biop_n', 'nbiop', 'muestras', 'nmuestras', 'n_muestras'];
  function fldOn(f, v, ctx) { return showOk(f, v, ctx); }
  function autoWants(def, v, cx) {
    if (settings.autoFrasco === false || !v || !def) return null;
    if (typeof def.frascos === 'function') return null; // el módulo define sus propios frascos (EII: escalonadas)
    if (typeof def.noAutoBx === 'function' && def.noAutoBx(v, cx)) return null; // cx: p. ej. Barrett no crea Seattle con esofagitis LA C/D (fix-eda) // el hallazgo pide no crear frasco solo (ej. línea Z irregular)
    var F = {}; (def.fields || []).forEach(function (f) { F[f.id] = f; });
    // LST: pieza si se resecó; si no se resecó pero se tomaron biopsias dirigidas, frasco de biopsias (auditoría v1.2.45)
    if (def.id === 'col_subepitelial' && (v.manejo === 'EMR-L' || v.manejo === 'ESD')) return { kind: 'pieza' };
    if (def.id === 'col_lst') return h.has(v.manejo) && v.manejo !== 'no' ? (v.recup === '' ? null : { kind: 'pieza' }) : (v.biopsias === true ? { kind: 'bx', n: 2 } : null);
    // hallazgos cuyo texto escribe «Se toman biopsias» según otra opción (p. ej. fístula con bordes infiltrados)
    if (typeof def.wantsBx === 'function' && def.wantsBx(v, cx)) return { kind: 'bx', n: 2 };
    if (F.recup && fldOn(F.recup, v, cx) && (v.recup === 'sí' || v.recup === true || v.recup === 'todas' || v.recup === 'parcial') && (!h.has(v.reseccion) || v.reseccion !== 'no')) return { kind: 'pieza' };
    var bf = null;
    BX_IDS.some(function (id) {
      var f = F[id], x = v[id]; if (!f || !fldOn(f, v, cx)) return false;
      var ok = id === 'tx' ? (f.type === 'chips' && BX_TX[x]) : id === 'manejo' ? (typeof x === 'string' && BX_MAN[x]) : (f.type === 'bool' ? x === true : (typeof x === 'string' && BX_YES[x]));
      if (ok) bf = f; return !!ok;
    });
    if (!bf) return null;
    var n = 0;
    NB_IDS.some(function (id) { if (F[id] && fldOn(F[id], v, cx) && Number(v[id]) > 0) { n = Number(v[id]); return true; } return false; });
    if (!n) { var m = String((bf.label || '') + ' ' + (bf.hint || '')).match(/≥\s*(\d+)/); if (m) n = +m[1]; }
    if (!n && v[bf.id] === 'seattle') n = 4;
    return { kind: 'bx', n: n || 2, seattle: v[bf.id] === 'seattle' };
  }
  // Rótulo "Segunda porción duodenal (4 muestras); bulbo (1-2 muestras) en frasco separado" → 2 frascos con su nº de muestras
  function splitLabel(lab, n0) {
    return String(lab).split(/\s*;\s*/).filter(h.has).map(function (p) {
      var n = n0, m = p.match(/\((\d+)(?:\s*-\s*(\d+))?\s*muestras?\)/i);
      if (m) { n = +(m[2] || m[1]); p = p.replace(m[0], ''); }
      p = p.replace(/\s*en frasco separado\s*/i, ' ').replace(/\s{2,}/g, ' ').trim();
      return [p, n];
    });
  }
  // ¿Ya hay un frasco (manual o de otro origen) con el mismo contenido?
  // live = los frascos automáticos ya decididos en esta pasada: dos hallazgos con el mismo rótulo dejan uno, no se tapan entre sí hasta quedar sin ninguno
  function coveredBy(lab, src, seattle, live) {
    var yo = src.split('#')[0], L = state.frascos.filter(function (f) { var d = String(f.src || '').split('#')[0]; return d !== yo && (!f.src || f.manual || f.manualN && !f.join || f.btn); /* el juntado trae los dos rótulos: no «cubre» al segundo, es el segundo (v1.2.80) */ }).concat(Object.keys(live).filter(function (k) { return k.split('#')[0] !== yo; }).map(function (k) { return { sitio: live[k].lab }; }));
    // la muestra de una lesión numerada (#n) nunca queda cubierta por el frasco del segmento
    if (/\(#\d+\)/.test(lab) && !seattle) return L.some(function (f) { return normLab(f.sitio) === normLab(lab); });
    var k = normLab(lab);
    return L.some(function (f) {
      var o = normLab(f.sitio); if (!o) return false;
      return o === k || (o.length > 8 && k.indexOf(o) >= 0) || (k.length > 8 && o.indexOf(k) >= 0) || (seattle && /seattle|barrett/.test(o));
    });
  }
  // Examen al que pertenece un frasco (para numerar EDA primero en EDA + Colono)
  var EX_RE = { eda: /sydney|esof|gastr|estomag|antro|cuerpo|fondo|cardias|incisura|angul|bulb|duoden|papila|pilor|barrett|seattle|celiac|ureasa/, colono: /colon|recto|rectal|ileon|ileal|ciego|sigm|ascend|descend|transvers|anal|anastomosis ileo|reservorio|pouch|escalonad/ };
  function frEx(f) {
    if (f.src) { var u = f.src.split('#')[0], hit = null; Object.keys(state.sections).forEach(function (k) { (state.sections[k].findings || []).forEach(function (fi) { if (fi.uid === u) hit = SEC[k]; }); }); if (hit && EXAMS[hit.exam]) return hit.exam; }
    if (EXAMS[f.ex]) return f.ex;
    var t = norm(f.sitio); if (/angulo (hepatico|esplenico)|flexura/.test(t)) return 'colono'; if (EX_RE.eda.test(t) && !EX_RE.colono.test(t)) return 'eda'; if (EX_RE.colono.test(t) && !EX_RE.eda.test(t)) return 'colono';
    return '';
  }
  // Al cambiar de examen, los frascos del otro examen se guardan aparte (Sydney nunca queda en una colonoscopia) y vuelven al regresar
  // en «ambos» la sedación se escribe en la cabecera de la EDA y en colonoscopia sola, en la suya: la dosis anotada viaja con el examen
  function moveSed(prev, next) {
    // la lidocaína gel de fábrica del examen combinado es de la colonoscopia: no se queda en una EDA sola
    var sd = state.sections.eda_datos, L = sd && sd.v.sedacion; if (prev === 'ambos' && next === 'eda' && Array.isArray(L) && !(state._qc || {})['eda_datos|sedacion'] && L.join() === 'lidocaina,lidocaina_gel,midazolam,fentanilo') sd.v.sedacion = L.filter(function (x) { return x !== 'lidocaina_gel'; });
    var a = next === 'colono' ? 'eda_datos' : prev === 'colono' ? 'col_datos' : '', b = a === 'eda_datos' ? 'col_datos' : 'eda_datos', A = state.sections[a], B = state.sections[b]; if (!a || !A || !B) return;
    [['midazolam_mg', 'midaz'], ['fentanilo_ug', 'fenta']].forEach(function (p) {
      var x = p[a === 'eda_datos' ? 0 : 1], y = p[a === 'eda_datos' ? 1 : 0], q = state._qc || {}, v = A.v[x], qa = q[a + '|' + x]; if (!qa && (!h.has(v) || h.has(B.v[y]))) return; // manda el que estaba a la vista, también si se borró
      B.v[y] = v == null ? '' : v; if (qa) { state._qc = q; q[b + '|' + y] = 1; } if (state._cta) { var ca = state._cta[a + '||' + x]; if (ca) state._cta[b + '||' + y] = ca.slice(); else delete state._cta[b + '||' + y]; }
    });
  }
  function moveFrascos(prev, next) {
    if (prev === next) return; moveSed(prev, next);
    state._fr = isObj(state._fr) ? state._fr : {};
    var keep = examList(next), moved = 0;
    examList(prev).forEach(function (ex) { if (keep.indexOf(ex) >= 0) return; var out = state.frascos.filter(function (f) { return frEx(f) === ex; }); if (!out.length) return; moved += out.length; state._fr[ex] = (state._fr[ex] || []).concat(out); state.frascos = state.frascos.filter(function (f) { return out.indexOf(f) < 0; }); });
    keep.forEach(function (ex) { if (examList(prev).indexOf(ex) >= 0 || !Array.isArray(state._fr[ex])) return; state.frascos = state.frascos.concat(state._fr[ex]); delete state._fr[ex]; });
    if (moved) toast(moved + ' frasco' + (moved > 1 ? 's' : '') + ' del otro examen guardado' + (moved > 1 ? 's' : '') + ' aparte (vuelven al regresar)');
  }
  function orderFrascos() {
    if (state.exam !== 'ambos' || state.frascos.length < 2) return false;
    var rk = { eda: 0, colono: 1 }, last = 0;
    var keyed = state.frascos.map(function (f, i) { var e = frEx(f); var r = e ? rk[e] : last; last = r; return [r, i, f]; });
    keyed.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var changed = keyed.some(function (x, i) { return x[2] !== state.frascos[i]; });
    if (changed) state.frascos = keyed.map(function (x) { return x[2]; });
    return changed;
  }
  // "pólipo de colon ascendente (#1)" + "pólipo del recto (#3)" → "pólipos de colon ascendente (#1) y del recto (#3)"
  function joinLabs(labs) {
    var PL = { 'pólipo': 'pólipos', 'lesión': 'lesiones', 'pólipos': 'pólipos', 'lesiones': 'lesiones' };
    var ws = labs.map(function (l) { var m = String(l).match(/^(\S+)\s+(.*)$/); return m && PL[m[1].toLowerCase()] ? [PL[m[1].toLowerCase()], m[2]] : null; });
    var same = ws.every(function (w) { return w && w[0] === ws[0][0]; });
    var parts = same ? ws.map(function (w) { return w[1]; }) : labs.map(function (l) { return String(l).charAt(0).toLowerCase() + String(l).slice(1); });
    var yj = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0]; };
    // misma ubicación → "de colon sigmoides (#2 y #3)"
    var G = [], gi = {};
    parts.forEach(function (x) { var m = String(x).match(/^(.*?)\s*\((#\d+)\)$/), k = m ? m[1] : x; if (m && gi[k] !== undefined) G[gi[k]].t.push(m[2]); else { gi[k] = G.length; G.push({ k: k, t: m ? [m[2]] : [] }); } });
    parts = G.map(function (g) { return g.t.length ? g.k + ' (' + yj(g.t) + ')' : g.k; });
    var txt = yj(parts);
    return same ? ws[0][0] + ' ' + txt : txt;
  }
  function syncAutoFrascos() {
    var live = {}, changed = false, off = state._frOff = isObj(state._frOff) ? state._frOff : {}, vis = {};
    // en el orden del recorrido (EDA y luego colon, sección por sección): los frascos siguen la numeración (#n) también en "ambos"
    var sids = []; examList(state.exam).forEach(function (ex) { sectionsOf(ex).forEach(function (s) { if (state.sections[s.id]) sids.push(s.id); }); });
    Object.keys(state.sections).forEach(function (k) { if (sids.indexOf(k) < 0) sids.push(k); });
    sids.forEach(function (sid) {
      var s = SEC[sid]; if (!s) return; var ex = s.exam === 'both' ? examList(state.exam)[0] : s.exam;
      if (examList(state.exam).indexOf(ex) < 0) return;
      (state.sections[sid].findings || []).forEach(function (fi) { vis[fi.uid] = 1; });
      (state.sections[sid].findings || []).forEach(function (fi) {
        var def = FIND[fi.fid];
        if (def && typeof def.frascos === 'function') { var fl = call(def.frascos, [fi.v, h, fieldCtx(s, ex, fi)], fi.fid + '.frascos'); (Array.isArray(fl) ? fl : []).forEach(function (x, j) { if (!Array.isArray(x) || !h.has(x[0])) return; var key = fi.uid + '#fr' + normLab(String(x[0]).replace(/\s*\(.*$/, '')).replace(/#/g, ''), vie = fi.uid + '#fr' + j; if (live[key]) key += '~' + j; state.frascos.forEach(function (f) { if (f.src === vie) f.src = key; }); /* la clave es el segmento, no su lugar en la lista: al cambiar «Ileoscopia» lo quitado, contado o juntado sigue en el suyo (v1.2.80) */ var dup = findFrasco(String(x[0])), nl = normLab(String(x[0])); if (dup >= 0 && String(state.frascos[dup].src || '').split('#')[0] !== fi.uid || Object.keys(live).some(function (k) { return k.split('#')[0] !== fi.uid && normLab(live[k].lab) === nl; })) return; /* repetido solo si es de otro: al quitar un frasco de la lista, los que siguen se corren un lugar */ live[key] = { lab: String(x[0]), n: x[1], ex: ex }; }); }
        var w = def && autoWants(def, fi.v, fieldCtx(s, ex, fi)); if (!w) return;
        var lab = frascoLabel(s, fi, ex), rv = fi.v;
        if (w.kind === 'pieza') {
          var n = Math.max(1, Number(rv.nfrag) || 1); if (Number(rv.n) > 1) n = rv.recup === 'parcial' ? '' : Number(rv.n); // recuperación parcial: el n.º lo indica el médico
          if ((rv.bloque === 'fragmentada' || rv.manejo === 'EMRp') && !(Number(rv.nfrag) > 0)) n = '';
          if (fi.fid === 'col_polipos_mult' && !(Number(rv.n) > 0)) n = ''; // varios pólipos sin número: no «1 muestra»
          // piecemeal sin n.º de fragmentos: no "1 muestra" (COLON-9)
          live[fi.uid] = { lab: lab, n: n, ex: ex };
        } else splitLabel(lab, w.n).forEach(function (p, j) { var key = fi.uid + (j ? '#' + j : ''); if (!coveredBy(p[0], key, w.seattle, live)) live[key] = { lab: p[0], n: p[1], ex: ex }; });
      });
    });
    // Juntar frascos (p. ej. varios pólipos en un mismo frasco): state._frJoin[src] = src del frasco destino
    var ord = {}; Object.keys(live).forEach(function (k, j) { ord[k] = j; });
    var J = state._frJoin = isObj(state._frJoin) ? state._frJoin : {};
    var rootOf = function (k) { var seen = {}; while (J[k] && !seen[k]) { seen[k] = 1; k = J[k]; } return k; };
    Object.keys(J).forEach(function (k) { if (!live[k] || !live[rootOf(k)] || rootOf(k) === k) delete J[k]; });
    var grp = {}; Object.keys(live).forEach(function (k) { var r = rootOf(k); if (r !== k) (grp[r] = grp[r] || [r]).push(k); });
    Object.keys(grp).forEach(function (r) {
      var ks = grp[r]; live[r] = { lab: joinLabs(ks.map(function (k) { return live[k].lab; })), n: ks.reduce(function (t, k) { return t + (Number(live[k].n) || 0); }, 0) || '', ex: live[r].ex, join: ks.length };
      ks.slice(1).forEach(function (k) { delete live[k]; });
    });
    var before = state.frascos.length;
    // un frasco ligado a un hallazgo se va con él: si lo editaste a mano (o lo creaste con su botón) se mantiene mientras el hallazgo exista
    var alive = {}; Object.keys(state.sections).forEach(function (k) { (state.sections[k].findings || []).forEach(function (fi) { alive[fi.uid] = 1; }); });
    state.frascos = state.frascos.filter(function (f) { return !f.src || live[f.src] || ((f.manual || f.btn) && alive[String(f.src).split('#')[0]]); });
    if (state.frascos.length !== before) changed = true;
    Object.keys(live).forEach(function (k) {
      var L = live[k];
      var fr = state.frascos.filter(function (f) { return f.src === k; })[0];
      if (!fr) {
        if (off[k]) return;
        // ya lo mandaste a frasco con su botón: un hallazgo = un frasco (no se agrega el automático)
        var own = k.split('#')[0], bf = state.frascos.filter(function (f) { return f.src === own + '#b'; })[0];
        if (bf) { if (!h.has(bf.n) && !bf.manualN && h.has(L.n)) { bf.n = L.n; changed = true; } return; }
        // se inserta en el orden de los hallazgos (al separar frascos juntados, #2 vuelve entre #1 y #3)
        var at = state.frascos.length; state.frascos.some(function (f, j) { if (f.src && ord[f.src] !== undefined && ord[f.src] > ord[k]) { at = j; return true; } return false; });
        state.frascos.splice(at, 0, { uid: uid(), src: k, sitio: L.lab, n: L.n, ex: L.ex }); if (state.bxOn === false) state.bxOn = true; changed = true;
      }
      else if (!fr.manual && (fr.sitio !== L.lab || (!fr.manualN && String(fr.n) !== String(L.n)))) { fr.sitio = L.lab; if (!fr.manualN) fr.n = L.n; changed = true; }
      else if (fr.manual) {
        // rótulo editado a mano: igual se renumera el (#n) para que siga al hallazgo
        var tg = String(L.lab).match(/\((#\d+(?:,\s*#\d+)*(?:\s*y\s*#\d+)?)\)\s*$/), ft = String(fr.sitio || '').match(/\((#\d+(?:,\s*#\d+)*(?:\s*y\s*#\d+)?)\)\s*$/);
        if (tg && ft && tg[1] !== ft[1]) { fr.sitio = String(fr.sitio).replace(ft[0], '(' + tg[1] + ')'); changed = true; }
      }
      if (fr && (fr.join || 0) !== (L.join || 0)) { if (L.join) fr.join = L.join; else delete fr.join; changed = true; }
    });
    // los frascos automáticos quedan en el orden de los hallazgos (al llevar un pólipo a otro segmento cambia su #n); los puestos a mano no se mueven
    var au = []; state.frascos.forEach(function (f, i) { if (f.src && ord[f.src] !== undefined && !f.join && !f.pos) au.push(i); });
    var af = au.map(function (i) { return state.frascos[i]; }), ao = af.slice().sort(function (a, b) { return ord[a.src] - ord[b.src]; });
    if (ao.some(function (f, i) { return f !== af[i]; })) { au.forEach(function (i, j) { state.frascos[i] = ao[j]; }); changed = true; }
    // si el hallazgo deja de existir o de pedirlo, se olvida el "no quiero" (no si solo está en el otro examen, oculto)
    Object.keys(off).forEach(function (k) { var u = k.split('#')[0]; if (!live[k] && (!alive[u] || vis[u])) delete off[k]; });
    // frasco del botón "Enviar a frasco" o editado a mano: el (#n) sigue al hallazgo ligado aunque cambie la numeración
    var tagOf = {}; Object.keys(state.sections).forEach(function (k) { (state.sections[k].findings || []).forEach(function (fi) { tagOf[fi.uid] = fi._tag; }); });
    state.frascos.forEach(function (f) {
      if (!f.src || f.join || !(f.manual || f.btn)) return;
      var tg = tagOf[String(f.src).split('#')[0]], ms = String(f.sitio || '').match(/\(#\d+\)/g);
      if (tg && ms && ms.length === 1 && ms[0] !== tg) { f.sitio = String(f.sitio).replace(ms[0], tg); changed = true; }
    });
    if (orderFrascos()) changed = true;
    return changed;
  }
  // espacios por llenar dentro de un texto propio: «____» o «[regular/irregular]»
  function huecos(t) { var re = /_{3,}|\[[^\[\]\n]{0,80}\]/g, m, o = []; t = String(t || ''); while ((m = re.exec(t))) o.push({ i: m.index, n: m[0].length, t: m[0] }); return o; }
  // Casillas para llenar esos espacios sin buscarlos en el texto. get/set: texto completo
  function huecosUI(get, set) {
    var box = el('div', { class: 'hue' });
    var draw = function (foco) {
      var t = get(), H = huecos(t); box.innerHTML = ''; box.style.display = H.length ? '' : 'none'; if (!H.length) return;
      box.appendChild(el('span', { class: 'hue-t', text: H.length === 1 ? 'Falta 1 dato:' : 'Faltan ' + H.length + ' datos:' }));
      H.forEach(function (x, i) {
        var a = t.slice(0, x.i).split(/[.;\n\]]|_{3,}/).pop().trim().split(/\s+/).slice(-4).join(' '), z = (t.slice(x.i + x.n).match(/^\s*(cm|mm|mg|mcg|ml|cc|min(?:utos)?|años|horas)\b/i) || [])[1] || '';
        var put = function (v, sig) { v = String(v).trim(); var t2 = get(), y = huecos(t2)[i]; if (!v || !y) return; set(t2.slice(0, y.i) + v + t2.slice(y.i + y.n)); draw(sig ? i : -1); };
        var ops = x.t.charAt(0) === '[' ? x.t.slice(1, -1).split(/\s*[\/|]\s*/).filter(Boolean) : [];
        var c = el('span', { class: 'hue-i' }, [el('span', { class: 'hue-c', text: (a ? '…' + a : 'Dato ' + (i + 1)) })]);
        if (ops.length > 1) ops.forEach(function (o) { c.appendChild(el('button', { class: 'chip', type: 'button', text: o, onclick: function () { put(o, true); } })); });
        else {
          var inp = el('input', { type: 'text', 'aria-label': (a || 'dato ' + (i + 1)) + (z ? ' (' + z + ')' : ''), placeholder: ops[0] || '' });
          inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.onchange = null; put(inp.value, true); } };
          inp.onchange = function () { put(inp.value); };
          c.appendChild(inp); if (z) c.appendChild(el('span', { class: 'hue-c', text: z }));
        }
        box.appendChild(c);
      });
      if (foco >= 0) { var q = box.querySelectorAll('.hue-i'), g = q[Math.min(foco, q.length - 1)], b = g && g.querySelector('input,button'); if (b) b.focus(); }
    };
    draw(-1); box._draw = draw; return box;
  }
  // ---------- calidad: campos por confirmar ----------
  function qualityItems() {
    var out = [];
    examList(state.exam).forEach(function (ex) {
      sectionsOf(ex).forEach(function (s) {
        var ss = state.sections[s.id]; if (!ss) return;
        var qcx = fieldCtx(s, ex);
        if (ss.ask) tplAsk(s, ex, ss, { label: s.title, fields: s.fields }).forEach(function (x) { out.push(x); });
        (s.fields || []).forEach(function (f) {
          // qualityIf(v, ctx): el campo pasa a ser dato de calidad solo en ese contexto (ej. ureasa con sitio pedido por la plantilla)
          var qIf = typeof f.qualityIf === 'function' && (function () { try { return !!f.qualityIf(ss.v, qcx); } catch (e) { return false; } })();
          if (!f.quality && !qIf) return;
          if (!showOk(f, ss.v, qcx)) return;
          var val = ss.v[f.id], empty = !h.has(val) || (Array.isArray(val) && !val.length);
          // qsoft: dato medido que puede quedar vacío (dosis, cm, puntajes): vacío = "por confirmar" (no se escribe), no "falta"
          // un qsoft vacío no se escribe en el informe: no cuenta. Boston y tiempo de retiro (calidad del examen) son obligatorios:
          // vacíos quedan "por llenar" al copiar; los tres segmentos de Boston van como un solo dato "Preparación (Boston)"
          var bost = /^bost_/.test(f.id), soft = !!f.qsoft && !bost && f.id !== 'retiro';
          if (empty && soft) return;
          if (bost && out.some(function (y) { return y.bost && y.sec === s.id && (y.empty || !empty); })) return;
          var qc = !!(state._qc && state._qc[s.id + '|' + f.id]), pref = !qc && !empty && isPrefVal(s.id, f, val);
          var ok = pref || (qc && (!empty || soft));
          out.push({ sec: s.id, fid: f.id, bost: bost, label: bost ? 'Preparación (Boston)' : String(f.label || f.id).replace(/\s*\(.*?\)\s*/g, ' ').trim(), ok: ok, empty: empty && !soft, blank: empty && soft, pref: pref });
        });
      });
    });
    // Aviso por hallazgo (gancho opcional del módulo): def.warn(v, ctx, h) → texto, {text, field, soft} o una lista de ellos.
    // Texto o {soft:false} = "Falta por llenar" (lo pide el aviso antes de copiar/imprimir); {soft:true} = "por confirmar".
    // Solo en pantalla: nunca va al informe. field = id del campo del hallazgo al que lleva el asistente.
    examList(state.exam).forEach(function (ex) {
      sectionsOf(ex).forEach(function (s) {
        var ss = state.sections[s.id]; if (!ss) return;
        ss.findings.forEach(function (fi) {
          var def = FIND[fi.fid]; if (!def) return;
          var w = null; if (typeof def.warn === 'function') try { w = def.warn(fi.v, fieldCtx(s, ex, fi), h); } catch (e) { w = null; }
          tplAsk(s, ex, fi, def, w).forEach(function (x) { out.push(x); });
          (Array.isArray(w) ? w : w ? [w] : []).forEach(function (x) {
            if (typeof x === 'string') x = { text: x }; if (!isObj(x) || !h.has(x.text)) return;
            var fid = x.field || 'warn', soft = !!x.soft, ok = soft && !!(state._qc && state._qc[s.id + '|' + fid]);
            out.push({ sec: s.id, fid: fid, uid: fi.uid, label: (fi._tag ? fi._tag + ' ' : '') + String(x.text), ok: ok, empty: !soft, warn: true });
          });
        });
      });
    });
    // En lápiz (features/tinta.js): lo que la hoja afirma con un valor que puso la app
    try { (window.EndoUI.tinta ? window.EndoUI.tinta.items() : []).forEach(function (x) { var y = out.filter(function (z) { return z.uid && z.uid === x.uid && z.fid === x.fid; })[0]; if (!y) out.push(x); }); } catch (e) { console.error(e); }
    // Plantilla propia (features/pegar.js): espacios «____» o «[a/b]» que el médico dejó en su texto y hallazgos descritos solo como texto
    examList(state.exam).forEach(function (ex) {
      var hayF = false;
      sectionsOf(ex).forEach(function (s) {
        var ss = state.sections[s.id]; if (!ss) return; if (ss.findings.length && s.kind !== 'header' && s.kind !== 'footer' && s.kind !== 'proc') hayF = true;
        if (s.kind === 'header' || s.kind === 'footer' || ss.findings.length || !h.has(ss.ovNormal)) return;
        var n = huecos(ss.ovNormal).length;
        if (n) out.push({ sec: s.id, fid: 'ovNormal', k: 'ov|' + s.id, warn: true, empty: true, ok: false, label: s.title + ': ' + n + (n === 1 ? ' espacio de tu texto' : ' espacios de tu texto') });
        else if (ss.ovHall) out.push({ sec: s.id, fid: 'ovNormal', k: 'ovh|' + s.id, warn: true, empty: false, ok: !!(state._qc && state._qc['ovh|' + s.id]), label: s.title + ': tu texto describe un hallazgo' });
      });
      var cn = isObj(state.conclNormOv) && state.conclNormOv[ex], nc = 0;
      if (!hayF && h.has(cn)) String(cn).split(/\n+/).filter(function (l) { return l.replace(/^\s*(\d+[.)-]+|[-•*·])\s*/, '').trim(); }).forEach(function (l, i) { var ck = 'normov:' + ex + ':' + i; if (!state.conclOv[ck] && !state.conclHidden[ck]) nc += huecos(l).length; }); // línea ya editada a mano o quitada: no se pide
      if (nc) out.push({ sec: 'concl', fid: 'conclNormOv', k: 'ovc|' + ex, warn: true, empty: true, ok: false, label: 'Conclusión: ' + nc + (nc === 1 ? ' espacio de tu texto' : ' espacios de tu texto') });
    });
    var al = state.sections.alta, na = al && al.on && al.v ? huecos(al.v.otra).length : 0;
    if (na) out.push({ sec: 'alta', fid: 'otra', k: 'ova', warn: true, empty: true, ok: false, label: 'Indicaciones al alta: ' + na + (na === 1 ? ' espacio de tu texto' : ' espacios de tu texto') });
    // Pendientes que deja una función (p. ej. Modo sala): state._falta = [{ k, sec, fid, label, soft }]; se dan por resueltos al llenar el campo o al confirmarlos
    (Array.isArray(state._falta) ? state._falta : []).forEach(function (x) {
      var ss = isObj(x) && x.label && state.sections[x.sec]; if (!ss) return; var val = x.fid ? ss.v[x.fid] : '', f = x.fid && ((SEC[x.sec] || {}).fields || []).filter(function (y) { return y.id === x.fid; })[0];
      if (f && !showOk(f, ss.v, fieldCtx(SEC[x.sec]))) return;
      out.push({ sec: x.sec, fid: x.fid || '', k: 'ft|' + x.k, label: String(x.label), ok: x.soft ? !!(state._qc && state._qc['ft|' + x.k]) : h.has(val), empty: !x.soft && !h.has(val), warn: true });
    });
    // Indicación: dato real (no se asume); sin ella el informe queda incompleto. En EDA + Colono basta una.
    var ind = indicItems();
    if (ind.length) { var anyInd = ind.some(function (x) { return x.ok; }); out.unshift(anyInd ? ind.filter(function (x) { return x.ok; })[0] : ind[0]); }
    return out;
  }
  // Plantillas: datos del hallazgo que el médico debe mirar (preset: { fid, ask: ['size', 'forrest'], v }).
  // También por sección: { estomago: { ask: ['kimura'], v } }. Vacío = «Falta por llenar» (sí/no y listas de signos no «faltan»: se confirman); valor de ejemplo de la plantilla sin tocar = «por confirmar»; cambiado o confirmado = listo.
  function askMap(fi) { if (Array.isArray(fi.ask)) { var m = {}; fi.ask.forEach(function (k) { if (typeof k === 'string') m[k] = JSON.stringify(h.has((fi.v || {})[k]) ? fi.v[k] : ''); }); fi.ask = m; } return isObj(fi.ask) ? fi.ask : null; }
  function tplAsk(s, ex, fi, def, w) {
    var m = askMap(fi), out = []; if (!m) return out;
    var own = (Array.isArray(w) ? w : w ? [w] : []).map(function (x) { return x && x.field; });
    (def.fields || []).forEach(function (f) {
      if (!Object.prototype.hasOwnProperty.call(m, f.id) || own.indexOf(f.id) >= 0 || !showOk(f, fi.v, fieldCtx(s, ex, fi.fid ? fi : undefined))) return;
      var val = fi.v[f.id], sn = f.type === 'bool' || f.type === 'multi', empty = !sn && !h.has(val), k = s.id + '|' + (fi.uid || '') + '|' + f.id;
      out.push({ sec: s.id, fid: f.id, uid: fi.uid, k: k, warn: true, empty: empty, blank: f.type === 'multi' && !h.has(val), ok: !empty && (JSON.stringify(h.has(val) ? val : '') !== m[f.id] || !!(state._qc && state._qc[k])),
        label: (fi._tag ? fi._tag + ' ' : '') + String(def.label).replace(/\s*\(.*$/, '') + ': ' + String(f.label || f.id).replace(/\s*\(.*?\)\s*/g, ' ').trim() });
    });
    return out;
  }
  function indicItems() {
    var out = [];
    examList(state.exam).forEach(function (ex) {
      sectionsOf(ex).filter(function (s) { return s.kind === 'header'; }).forEach(function (s) {
        var ss = state.sections[s.id]; if (!ss) return;
        var fs = (s.fields || []).filter(function (f) { return /^indic/.test(f.id) && !/auto/.test(f.id); }); if (!fs.length) return;
        var main = fs.filter(function (f) { return f.type === 'multi' || f.type === 'chips' || f.type === 'select'; })[0] || fs[0];
        var has = fs.some(function (f) { var x = ss.v[f.id]; return Array.isArray(x) ? x.length > 0 : h.has(x) && String(x).trim() !== ''; });
        out.push({ sec: s.id, fid: main.id, label: 'Indicación', ok: has, empty: !has, indic: true });
      });
    });
    return out;
  }
  function qualityPending() { return qualityItems().filter(function (x) { return !x.ok; }); }
  function renderQuality() {
    var q = $('#qual'); if (!q) return;
    var it = qualityItems(); q.innerHTML = ''; setTimeout(function () { try { if (window.EndoUI.boton) window.EndoUI.boton.pinta(); } catch (e) { console.error(e); } }, 0);
    if (!it.length) { q.style.display = 'none'; return; }
    q.style.display = '';
    var ok = it.filter(function (x) { return x.ok; }).length, pct = ok / it.length, C = 2 * Math.PI * 15;
    var pend = it.filter(function (x) { return !x.ok; }), nDef = pend.filter(function (x) { return !x.empty; }).length, nEmp = pend.length - nDef;
    q.classList.toggle('done', ok === it.length); q.classList.toggle('hasmiss', nEmp > 0); q.classList.toggle('hasdef', nDef > 0);
    // anillo neutro (gris) que se va llenando en verde a medida que confirmas
    q.appendChild(el('div', { class: 'qring', title: 'Calidad: ' + ok + ' de ' + it.length + ' datos confirmados', html: '<svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="15" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="19" cy="19" r="15" fill="none" stroke="var(--ok)" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 19 19)"/></svg><b' + (String(ok).length + String(it.length).length > 3 ? ' style="font-size:8.5px;letter-spacing:-.02em"' : '') + '>' + ok + '/' + it.length + '</b>' }));
    var pl = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
    // Una sola acción obvia: "Confirmar N datos" recorre los pendientes uno por uno y termina en "Informe listo ✓"
    // Lápiz y tinta (v1.2.80): lo que puso la app va en lápiz en la hoja; un contador y un botón en vez de «Confirmar N datos» y «Todo correcto»
    var qt = ok === it.length ? 'Informe listo ✓' : nEmp ? '⚠ Falta por llenar: ' + pend.filter(function (x) { return x.empty; }).map(function (x) { return x.label; }).join(', ') : '';
    var body = el('div', { class: 'qbody' }, [qt ? el('div', { class: 'qt', text: qt }) : null]);
    if (nDef) body.appendChild(el('button', { class: 'qlz', type: 'button', text: pl(nDef, 'dato en lápiz', 'datos en lápiz'), title: 'Lo que la app puso por ti. Toca para revisarlo uno por uno', onclick: function () { tintaRecorre(); } }));
    var chips = el('div', { class: 'qchips' });
    if (nEmp) chips.appendChild(el('button', { class: 'qc go', type: 'button', text: 'Llenar ' + pl(nEmp, 'dato', 'datos') + ' ›', title: 'Te lleva a cada dato que falta, uno por uno', onclick: function () { qwStart(); } }));
    if (nDef) chips.appendChild(el('button', { class: 'qc ' + (nEmp ? 'lnk' : 'go'), type: 'button', text: 'Pasar a tinta', title: 'Todo lo que está en lápiz es correcto: confirmarlo de una vez (lo que falta por llenar sigue pendiente)', onclick: function () { aTinta(); } }));
    body.appendChild(chips); q.appendChild(body);
    try { if (window.EndoUI.preguntan) window.EndoUI.preguntan.pinta(q); } catch (e) { console.error(e); }
    markFields(it);
    try { if (window.EndoUI.tinta) window.EndoUI.tinta.pinta(it); } catch (e) { console.error(e); }
  }
  // confirma de una vez lo que está en lápiz (se puede deshacer)
  function aTinta() {
    var L = qualityItems().filter(function (x) { return !x.ok && !x.empty; }); if (!L.length) return;
    snapshot(); if (window.EndoUI.tinta) window.EndoUI.tinta.pluma(); L.forEach(qOk); save(); renderQuality();
  }
  function tintaRecorre() { if (window.EndoUI.tinta && window.EndoUI.tinta.recorre()) return; qwStart(true); }
  // ---------- asistente "Confirmar N datos": uno por uno ----------
  var QW = null;
  function qwKey(x) { return x.k || x.sec + '|' + x.fid; }
  function qwStart(todo) { // lo que falta se responde en el panel (Un solo trazo); con todo = también lo que está en lápiz, uno por uno
    if (!todo && window.EndoUI.trazo) return openPre('copy', function (r) { copy(undefined, undefined, r.avisos || 'visto'); }, { llenar: true });
    qwClose(); QW = { skip: {}, done: 0, todo: !!todo }; qwNext();
  }
  function qwClose() { if (QW && QW.box) QW.box.remove(); QW = null; }
  function qwNext() {
    if (!QW) return;
    var pend = qualityPending().filter(function (y) { return y.empty || QW.todo; }), x = pend.filter(function (y) { return !QW.skip[qwKey(y)]; })[0];
    if (QW.box) QW.box.remove();
    if (!x) {
      var left = pend.length; qwClose(); renderQuality();
      if (!left) { toast(qualityPending().length ? '✓ No falta ningún dato' : '✓ Informe listo'); var c = $('#pvbar .btn.primary'); if (c) { c.classList.add('pulse'); setTimeout(function () { c.classList.remove('pulse'); }, 2400); try { c.focus({ preventScroll: true }); } catch (e) { } } }
      else toast(left === 1 ? 'Queda 1 dato pendiente (resaltado en azul)' : 'Quedan ' + left + ' datos pendientes (resaltados en azul)');
      return;
    }
    QW.cur = x; goField(x.sec, x.fid, x.uid);
    var tot = QW.done + pend.filter(function (y) { return !QW.skip[qwKey(y)]; }).length, idx = QW.done + 1;
    var msg = x.empty ? '⚠ Falta por llenar: márcalo y luego sigue' : x.blank ? 'Sin dato: complétalo, o déjalo vacío (no se escribe)' : '¿Está correcto el valor marcado?';
    var okBtn = el('button', { class: 'btn primary sm', type: 'button', text: x.empty ? 'Listo, siguiente ›' : x.blank ? 'Dejar así ✓' : 'Correcto ✓', onclick: function () {
      var now = qualityPending().filter(function (y) { return qwKey(y) === qwKey(x); })[0];
      if (now && now.empty) { toast('⚠ Falta por llenar este dato: márcalo o usa "Saltar"'); return; }
      if (now) { qOk(x); save(); }
      QW.done++; renderQuality(); qwNext(); } });
    var box = el('div', { class: 'qwiz', role: 'dialog', 'aria-label': 'Confirmar datos' }, [
      el('div', { class: 'qwt' }, [el('b', { text: 'Dato ' + idx + ' de ' + tot }), el('span', { text: x.label })]),
      el('div', { class: 'qwm', text: msg }),
      el('div', { class: 'qwb' }, [okBtn,
        el('button', { class: 'btn sm', type: 'button', text: 'Saltar', onclick: function () { QW.skip[qwKey(x)] = 1; qwNext(); } }),
        el('button', { class: 'btn ghost sm', type: 'button', text: 'Salir', onclick: function () { qwClose(); } })])]);
    document.body.appendChild(box); QW.box = box;
    var ed = $('#ed'), er = ed && ed.getBoundingClientRect(); if (er && er.width > 0 && window.innerWidth > 820) box.style.left = (er.left + er.width / 2) + 'px';
    if (!x.empty && !x.blank) setTimeout(function () { try { okBtn.focus({ preventScroll: true }); } catch (e) { } }, 450);
  }
  document.addEventListener('keydown', function (e) { if (QW && e.key === 'Escape' && !$('.ov')) { e.preventDefault(); qwClose(); } }, true);
  // Resalta en azul grisáceo, en el editor, cada campo por confirmar (asumido o sin dato) y marca "tu preferencia"
  function markFields(it) {
    Array.prototype.forEach.call(document.querySelectorAll('.fld.qpend, .fld.qpref'), function (b) { b.classList.remove('qpend', 'qpref', 'qmiss'); Array.prototype.forEach.call(b.querySelectorAll('.qtag'), function (t) { t.remove(); }); });
    (it || qualityItems()).forEach(function (x) {
      if ((x.ok && !x.pref) || x.lapiz) return;
      var c = document.getElementById('sec-' + x.sec); if (!c) return;
      var b = ((x.uid && document.getElementById('f-' + x.uid)) || c).querySelector('.fld[data-f="' + x.fid + '"]'); if (!b) return;
      var lab = b.querySelector('label') || b, tag;
      if (x.ok) { b.classList.add('qpref'); tag = el('span', { class: 'qtag pref', text: 'tu preferencia', title: 'Valor de tu esquema guardado. Puedes cambiarlo para este paciente' }); }
      else {
        b.classList.add('qpend'); if (x.empty) b.classList.add('qmiss');
        if (x.empty) tag = el('span', { class: 'qtag', text: 'por llenar', title: 'Falta por llenar: dato que no se asume, márcalo' });
        else if (x.blank) tag = el('span', { class: 'qtag', text: 'por confirmar', title: 'Sin dato: no se escribe en el informe. Complétalo, o usa «Pasar a tinta» para dejarlo vacío' });
        else tag = el('button', { type: 'button', class: 'qtag', text: 'por confirmar ✓', title: 'Valor asumido: clic para confirmarlo', onclick: function (e) { e.preventDefault(); e.stopPropagation(); qOk(x); save(); renderQuality(); } });
      }
      lab.appendChild(tag);
    });
    // bloques plegados (Más opciones / parámetros): solo el borde avisa que esconden datos por confirmar
    // (sin contadores en tarjetas ni resúmenes: ya están el punto del riel, la etiqueta del campo y la barra de calidad)
    Array.prototype.forEach.call(document.querySelectorAll('.qcnt'), function (x) { x.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('details.params'), function (d) { d.classList.toggle('qhas', !!d.querySelector('.fld.qpend')); });
  }
  // "Guardar como mi esquema": guarda los campos f.pref de la sección (fármacos y dosis) como preferencia del médico
  function prefBar(s, v) {
    var w = el('div', { class: 'prefbar' });
    var draw = function () {
      w.innerHTML = '';
      var has = Object.keys(prefOf(s.id)).length > 0;
      w.appendChild(el('button', { type: 'button', class: 'prefb', text: has ? 'Actualizar mi esquema' : 'Guardar como mi esquema', title: 'Guarda estos fármacos y dosis como tu preferencia: los informes nuevos parten con ellos, marcados "tu preferencia"', onclick: function () {
        var P = prefAll(), o = {}; state._qc = state._qc || {};
        (s.fields || []).forEach(function (f) { if (f.pref) { o[f.id] = clone(v[f.id]); state._qc[s.id + '|' + f.id] = 1; } });
        P[s.id] = o; lsSet(LS.pref, P); save(); draw(); renderQuality(); toast('Guardado como tu esquema habitual (fármacos y dosis)');
      } }));
      if (has) w.appendChild(el('button', { type: 'button', class: 'prefb x', text: 'Olvidar mi esquema', title: 'Borra tu esquema guardado: los informes nuevos vuelven a partir sin dosis', onclick: function () { var P = prefAll(); delete P[s.id]; lsSet(LS.pref, P); draw(); renderQuality(); toast('Esquema olvidado: los informes nuevos parten sin dosis'); } }));
    };
    draw(); return w;
  }
  // Escribiendo en un texto libre: el estado se actualiza al tiro (y se guarda), pero la vista previa se rearma
  // una vez que se deja de teclear (~120 ms): en PC lentos cada tecla rearmaba todo el informe (UX-1)
  var rT = null, lazyR = false;
  function lazy(fn) { lazyR = true; try { fn(); } finally { lazyR = false; } }
  function flushRefresh() { if (rT) { clearTimeout(rT); rT = null; refresh(); } }
  window.addEventListener('beforeprint', function () { flushRefresh(); });
  function refresh(rebuildConcl) {
    if (lazyR) { clearTimeout(rT); rT = setTimeout(function () { rT = null; refresh(rebuildConcl); }, 120); save(); return; }
    if (rT) { clearTimeout(rT); rT = null; } sinVerOk(1);
    var m = build();
    if (syncAutoFrascos()) { var oc = $('#sec-frascos'); if (oc) oc.replaceWith(frascosCard()); m = build(); }
    var bxc = $('#sec-frascos'); if (bxc && bxc.classList.contains('bxoff') === frOn()) { bxc.replaceWith(frascosCard()); m = build(); }
    lastModel = m; mcount();
    eiiLive = eiiLive.filter(function (b) { return b.isConnected; }); eiiLive.forEach(function (b) { try { b._eiiUpd(); } catch (e) { } });
    // preview
    var paper = $('#paper');
    var scroll = paper.scrollTop, html = toHTML(m, true); if (html !== lastHTML) { paper.innerHTML = html; paper.scrollTop = scroll; lastHTML = html; }
    var chg = [];
    Array.prototype.forEach.call(paper.querySelectorAll('p[data-s]'), function (p) {
      var k = p.getAttribute('data-s'); if (lastParas[k] !== undefined && lastParas[k] !== p.textContent) chg.push([p, lastParas[k], p.textContent]); lastParas[k] = p.textContent;
    });
    if (chg.length) flashChanges(chg);
    // live finding text + tags
    Object.keys(liveEls).forEach(function (u) {
      var L = liveEls[u], v = Object.assign({ _tag: L.fi._tag || '' }, L.fi.v), ctx = ctxOf(L.s, L.ex);
      L.tag.textContent = L.fi._tag || '';
      liveRender(L, v, ctx);
    });
    markStalePaper(paper);
    // badges + rail
    var nF = 0;
    Object.keys(secEls).forEach(function (id) {
      var ss = state.sections[id], s = SEC[id], b = secEls[id].badge, k = ss.findings.length; nF += k;
      if (secEls[id].nrm) secEls[id].nrm.style.display = secChanged(s, ss) ? '' : 'none';
      if (s.kind === 'footer') { b.className = 'badge' + (ss.on ? '' : ' off'); b.textContent = ss.on ? 'incluidas' : 'no incluidas'; }
      else if (s.kind === 'header') { b.className = 'badge off'; b.textContent = 'datos'; }
      else { var ed0 = 0; if (!k && s.kind === 'body') { try { ed0 = advChanged(s.fields || [], ss.v, fieldCtx(s)); } catch (e) { } } b.className = 'badge' + (k || ed0 ? ' f' : ''); b.textContent = k ? k + ' hallazgo' + (k > 1 ? 's' : '') : ed0 ? 'editado' : ''; b.style.display = b.textContent ? '' : 'none'; b.title = ed0 ? 'Hay datos distintos de lo normal en esta sección' : ''; }
    });
    renderRail();
    renderConclEditor(m);
    var txt = toText(m);
    renderQuality(); renderFrSug();
    $('#stat').textContent = nF + ' hallazgo' + (nF === 1 ? '' : 's') + ' · ' + state.frascos.length + ' frasco' + (state.frascos.length === 1 ? '' : 's') + ' · ' + (txt.split(/\s+/).filter(Boolean).length) + ' palabras · guardado automático';
    save();
    try { document.dispatchEvent(new CustomEvent('endo:refresh')); } catch (e) { }
  }
  // Resalta en la hoja solo la oración que cambió (CSS Custom Highlight API: no toca el DOM);
  // sin soporte, o si cambió casi todo el párrafo, un destello suave del párrafo
  var chgT = null;
  function flashChanges(list) {
    var HL = window.CSS && CSS.highlights && typeof window.Highlight === 'function';
    var ranges = [];
    list.forEach(function (x) {
      var p = x[0], o = x[1], n = x[2];
      var r = HL ? sentRange(p, o, n) : null;
      if (r) ranges.push(r); else p.classList.add('flash');
    });
    if (!HL) return;
    clearTimeout(chgT);
    try { if (ranges.length) { var hg = new Highlight(); ranges.forEach(function (r) { hg.add(r); }); CSS.highlights.set('endochg', hg); } else CSS.highlights.delete('endochg'); } catch (e) { list.forEach(function (x) { x[0].classList.add('flash'); }); return; }
    chgT = setTimeout(function () { try { CSS.highlights.delete('endochg'); } catch (e) { } }, 1300);
  }
  function sentRange(p, o, n) {
    var L = Math.min(o.length, n.length), a = 0, b = 0;
    while (a < L && o.charCodeAt(a) === n.charCodeAt(a)) a++;
    while (b < L - a && o.charCodeAt(o.length - 1 - b) === n.charCodeAt(n.length - 1 - b)) b++;
    var s = a, e = Math.max(a, n.length - b);
    if (!n.length) return null;
    if (s >= n.length) s = n.length - 1;
    // ampliar a la(s) oración(es) completa(s): límite = punto (o salto de línea) seguido de espacio
    var bnd = /[.\n]/;
    var st = s; while (st > 0 && !(bnd.test(n.charAt(st - 1)) && (st >= n.length || /\s/.test(n.charAt(st)) || n.charAt(st - 1) === '\n'))) st--;
    while (st < n.length && /\s/.test(n.charAt(st))) st++;
    var en = Math.max(e, st + 1); while (en < n.length && !(n.charAt(en - 1) === '.' && /\s/.test(n.charAt(en))) && n.charAt(en) !== '\n') en++;
    if (en > n.length) en = n.length;
    if (en - st >= n.length * 0.9) return null;
    // offsets de texto → nodos de texto del párrafo
    var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null), pos = 0, node, rg = document.createRange(), okS = false, okE = false;
    while ((node = w.nextNode())) {
      var len = node.nodeValue.length;
      if (!okS && st <= pos + len) { rg.setStart(node, st - pos); okS = true; }
      if (okS && en <= pos + len) { rg.setEnd(node, en - pos); okE = true; break; }
      pos += len;
    }
    return okS && okE && !rg.collapsed ? rg : null;
  }
  // Pre-nota de cada hallazgo: automática o editada a mano (lo editado es lo que va al informe)
  var staleSeen = {};
  // Hallazgos con texto editado que quedó atrás respecto de los campos (según el último build)
  function viejo(fi) { return (fi.ot != null || fi.oc != null) && fi.ob != null && fi._at !== undefined && noNum(fi.ob) !== noNum(fi._at + '\n' + fi._ac); }
  function staleFinds() {
    var out = [];
    examList(state.exam).forEach(function (ex) {
      sectionsOf(ex).forEach(function (s) {
        ((state.sections[s.id] || {}).findings || []).forEach(function (fi) {
          if (viejo(fi)) out.push({ fi: fi, sid: s.id, label: (FIND[fi.fid] || {}).label || fi.fid, sec: s.title });
        });
      });
    });
    conclStale.forEach(function (x) { if (!out.some(function (y) { return y.fi === x.fi; })) out.push(x); });
    return out;
  }
  function markStalePaper(paper) {
    Array.prototype.forEach.call(paper.querySelectorAll('.stale'), function (x) { x.classList.remove('stale'); x.removeAttribute('data-stale'); });
    staleFinds().forEach(function (x) {
      var a = x.concl ? null : paper.querySelector('p[data-s="' + x.sid + '"]'), b = paper.querySelector('[data-k="' + x.fi.uid + '"]');
      [a, b].forEach(function (e) { if (e) { e.classList.add('stale'); e.setAttribute('data-stale', '⚠ texto editado desactualizado'); e.title = 'Texto editado desactualizado (' + x.label + '): revisa la pre-nota'; } });
    });
  }
  function liveRender(L, v, ctx) {
    var fi = L.fi, t = String(call(L.def.text, [v, h, ctx], L.def.id)).trim(), c = String(call(L.def.concl, [v, h, ctx], L.def.id)).trim();
    if (L.editing) return;
    var ed = fi.ot != null || fi.oc != null, box = L.live; box.innerHTML = '';
    box.classList.toggle('edited', ed);
    var tt = ed ? ovTag(fi.ot != null ? fi.ot : t, v._tag, fi.ob) : t, cc = ed ? (fi.oc != null ? ovTag(fi.oc, v._tag, fi.ob) : c) : c;
    var txt = el('div', { class: 'lvt', title: 'Clic para editar este texto', html: esc(tt) + (h.has(cc) ? '<br><b>→ ' + esc(upper(cc)) + '</b>' : '') });
    txt.onclick = function () { liveEdit(L); };
    box.appendChild(txt);
    var bar = el('div', { class: 'lvbar' });
    if (ed) bar.appendChild(el('span', { class: 'lvb', text: '✎ texto editado' }));
    bar.appendChild(el('button', { class: 'btn ghost sm', type: 'button', text: ed ? '✎ Editar' : '✎ Editar texto', title: 'Editar texto: ajustar la redacción de este hallazgo', 'aria-label': 'Editar texto', onclick: function (e) { e.stopPropagation(); liveEdit(L); } }));
    if (ed) bar.appendChild(el('button', { class: 'btn ghost sm', type: 'button', text: '↺ Volver al texto automático', onclick: function (e) { e.stopPropagation(); snapshot(); delete fi.ot; delete fi.oc; delete fi.ob; refresh(); toast('Texto automático restaurado · Ctrl+Z para deshacer'); } }));
    box.appendChild(bar);
    var stale = ed && fi.ob != null && noNum(fi.ob) !== noNum(t + '\n' + c), sig = stale ? t + '\n' + c : '';
    var sb = L.fh && L.fh.querySelector('.stb');
    if (stale && !sb && L.fh) {
      sb = el('button', { class: 'stb', type: 'button', text: '⚠ texto editado desactualizado', title: 'Cambiaste opciones después de editar el texto: revisa la pre-nota', onclick: function (e) { e.stopPropagation(); fi._min = false; L.card.classList.remove('min'); var w = L.live.querySelector('.lvwarn'); (w || L.live).scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
      L.fh.insertBefore(sb, L.fh.querySelector('.sp'));
    } else if (!stale && sb) sb.remove();
    if (staleSeen[fi.uid] !== undefined && sig && staleSeen[fi.uid] !== sig) toast('⚠ El texto editado de ' + L.def.label + ' no se actualizó con el cambio: revisa', 4200);
    staleSeen[fi.uid] = sig;
    if (stale) {
      box.appendChild(el('div', { class: 'lvwarn' }, [
        el('span', { text: 'Cambiaste opciones después de editar: tu texto no se actualizó solo.' }),
        el('button', { class: 'btn sm', type: 'button', text: 'Usar el texto nuevo', onclick: function (e) { e.stopPropagation(); snapshot(); delete fi.ot; delete fi.oc; delete fi.ob; refresh(); } }),
        el('button', { class: 'btn ghost sm', type: 'button', text: 'Mantener el mío', onclick: function (e) { e.stopPropagation(); fi.ob = t + '\n' + c; refresh(); } })
      ]));
    }
  }
  function liveEdit(L) {
    var fi = L.fi, v = Object.assign({ _tag: fi._tag || '' }, fi.v), ctx = ctxOf(L.s, L.ex);
    var t = String(call(L.def.text, [v, h, ctx], L.def.id)).trim(), c = String(call(L.def.concl, [v, h, ctx], L.def.id)).trim();
    L.editing = true; var box = L.live; box.innerHTML = ''; box.classList.add('editing');
    var ta = el('textarea', { class: 'lvta', rows: 4, 'aria-label': 'Descripción del hallazgo' }); ta.value = fi.ot != null ? ovTag(fi.ot, v._tag, fi.ob) : t;
    var tc = el('textarea', { class: 'lvta lvc', rows: 2, 'aria-label': 'Conclusión del hallazgo' }); tc.value = upper(fi.oc != null ? ovTag(fi.oc, v._tag, fi.ob) : c);
    var fit = function (x) { x.style.height = 'auto'; x.style.height = (x.scrollHeight + 2) + 'px'; };
    var done = function (keep, quiet) {
      if (!L.editing) return; L.editing = false; box.classList.remove('editing'); delete openEdits[fi.uid];
      if (keep) {
        var nt = ta.value.trim(), nc = tc.value.trim();
        var pt = fi.ot != null ? ovTag(fi.ot, v._tag, fi.ob) : t, pc = upper(fi.oc != null ? ovTag(fi.oc, v._tag, fi.ob) : c);
        if (nt !== pt || nc !== pc) {
          if (!quiet) snapshot();
          if (nt === t && nc === upper(c)) { delete fi.ot; delete fi.oc; delete fi.ob; }
          else { fi.ot = nt; if (nc === upper(c)) delete fi.oc; else fi.oc = nc; fi.ob = t + '\n' + c; }
          if (quiet) toast('Texto editado de ' + L.def.label + ' guardado');
        } else if (!quiet && fi.ob != null) fi.ob = t + '\n' + c; // "Listo" sin cambios = mantener el mío
      }
      if (!quiet) refresh();
    };
    openEdits[fi.uid] = done;
    // salir del cuadro sin "Listo" (clic o Tab fuera) = guardar
    var tok = L.editTok = {};
    if (box._fo) box.removeEventListener('focusout', box._fo);
    box._fo = function () {
      setTimeout(function () {
        if (!L.editing || L.editTok !== tok || !document.hasFocus()) return;
        var ae = document.activeElement; if (ae && box.contains(ae)) return;
        done(true, true); refresh();
      }, 0);
    };
    box.addEventListener('focusout', box._fo);
    [ta, tc].forEach(function (x) {
      x.addEventListener('input', function () { fit(x); });
      x.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); done(false); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(true); } });
    });
    box.appendChild(el('div', { class: 'lvl', text: 'Descripción' })); box.appendChild(ta);
    box.appendChild(el('div', { class: 'lvl', text: '→ Conclusión' })); box.appendChild(tc);
    box.appendChild(el('div', { class: 'lvbar' }, [
      el('button', { class: 'btn primary sm', type: 'button', text: 'Listo', onclick: function (e) { e.stopPropagation(); done(true); } }),
      el('button', { class: 'btn ghost sm', type: 'button', text: 'Cancelar', onclick: function (e) { e.stopPropagation(); done(false); } }),
      el('span', { class: 'lvh', text: 'Ctrl+Enter guarda · Esc cancela · lo editado pasa al informe' })
    ]));
    setTimeout(function () { fit(ta); fit(tc); ta.focus(); }, 0);
  }
  function renderRail() {
    var r = $('#rail'); if (!r) return; var act = r.getAttribute('data-act');
    r.innerHTML = '';
    var exams = examList(state.exam);
    exams.forEach(function (ex) {
      r.appendChild(el('div', { class: 'sep', text: ex === 'eda' ? 'EDA' : 'Colonoscopia' }));
      sectionsOf(ex).filter(function (s) { return s.kind !== 'footer'; }).forEach(function (s) { r.appendChild(railItem(s.id, s.title, state.sections[s.id])); });
    });
    r.appendChild(el('div', { class: 'sep', text: 'Cierre' }));
    r.appendChild(railItem('frascos', 'Biopsias', null, state.frascos.length));
    r.appendChild(railItem('concl', 'Conclusión'));
    footerSecs().forEach(function (s) { r.appendChild(railItem(s.id, s.title, state.sections[s.id])); });
    // con hallazgos en el informe no se ofrece reemplazarlo por uno normal (está en «Nuevo»)
    if (!Object.keys(state.sections).some(function (k) { return (state.sections[k].findings || []).length; })) r.appendChild(el('div', { class: 'railnorm' }, [el('div', { class: 'sep', text: 'Informe normal' })].concat(['eda', 'colono', 'ambos'].map(function (ex) {
      return el('button', { class: 'btn sm', type: 'button', 'data-normal': ex, html: '<span class="hnck">✓</span>' + (ex === 'colono' ? 'Colono normal · Boston 9' : ex === 'ambos' ? 'EDA + colono normales' : esc(NORMAL_LABEL[ex])), title: 'Cargar ' + NORMAL_LABEL[ex] + ' (examen completo normal; Ctrl+Z para recuperar)', onclick: function () { loadNormal(ex); } });
    }))));
    // atajos (sobre el mapa, a la vista) plegados por defecto (se recuerda si los dejaste abiertos)
    var tipsD = el('details', { class: 'tipsd' }, [el('summary', { text: 'Atajos (?)', title: 'Mostrar u ocultar los atajos de teclado (tecla ?)' })]);
    if (settings.tipsOpen) tipsD.open = true;
    tipsD.addEventListener('toggle', function () { if (!!settings.tipsOpen !== tipsD.open) { settings.tipsOpen = tipsD.open; lsSet(LS.set, settings); } });
    r.appendChild(tipsD);
    tipsD.appendChild(el('div', { class: 'tipsb', html: '<span class="kbd">Ctrl</span> <span class="kbd">K</span> o <span class="kbd">/</span> buscar hallazgo<br><span class="kbd">⇧</span> <span class="kbd">Enter</span> agregar y seguir<br><span class="kbd">Alt</span> <span class="kbd">↑↓</span> cambiar de sección<br><span class="kbd">Esc</span> contraer hallazgo<br><span class="kbd">Ctrl</span> <span class="kbd">Enter</span> copiar informe<br><span class="kbd">Ctrl</span> <span class="kbd">Z</span> deshacer<br><span class="kbd">Alt</span> <span class="kbd">N</span> nuevo informe<br><span class="kbd">←→</span> <span class="kbd">1-9</span> elegir opción' }));
    r.appendChild(anatMap(exams));
    if (exams.indexOf('colono') >= 0) r.appendChild(el('button', { class: 'btn sm railcalc', type: 'button', html: SVG_CALC + 'Calculadoras EII', title: 'Mayo, UCEIS, SES-CD y Rutgeerts', onclick: function () { openEII(); } }));
    if (act) { var a = r.querySelector('[data-id="' + act + '"]'); if (a) a.classList.add('act'); }
  }
  // Mapa anatómico: se colorea con los hallazgos; clic para ir a la sección
  function anatMap(exams) {
    var st = function (id) { var ss = state.sections[id]; return ss && ss.findings.length ? 'f' : 'n'; };
    var n = function (id) { var ss = state.sections[id]; return ss ? ss.findings.length : 0; };
    var parts = [];
    var P = function (id, d, lx, ly, lab) { if (!SEC[id]) return; var k = n(id); parts.push('<g class="am ' + st(id) + '" data-go="' + id + '"><title>' + esc(SEC[id].title) + (k ? ': ' + k + (k === 1 ? ' hallazgo' : ' hallazgos') : ': normal') + '</title><path d="' + d + '"/>' + (k ? '<circle cx="' + lx + '" cy="' + ly + '" r="7"/><text x="' + lx + '" y="' + (ly + 3.5) + '">' + k + '</text>' : '') + '</g>'); };
    var svg = '';
    if (exams.indexOf('eda') >= 0) {
      parts = [];
      P('esofago', 'M44 6 C44 30 46 50 50 70', 56, 34);
      P('estomago', 'M50 70 C40 74 24 84 26 104 C28 124 50 132 70 124 C84 118 92 104 90 94 C88 86 80 84 74 90 C68 96 64 98 60 92 C56 86 56 76 50 70', 52, 108);
      P('piloro', 'M90 94 C93 92 96 92 98 94', 98, 86);
      P('duodeno', 'M98 94 C108 96 112 108 106 120 C100 130 88 132 82 140', 114, 118);
      svg += '<svg viewBox="0 0 130 150" class="amap" aria-label="Mapa EDA">' + parts.join('') + '</svg>';
    }
    if (exams.indexOf('colono') >= 0) {
      parts = [];
      P('ileon', 'M18 118 C26 116 32 114 36 112', 22, 104);
      P('colon', 'M36 112 L36 40 C36 28 44 24 54 24 L86 24 C96 24 102 30 102 42 L102 100 C102 112 94 116 86 118', 70, 40);
      P('recto', 'M86 118 C80 122 74 126 74 140', 88, 136);
      svg += '<svg viewBox="0 0 130 150" class="amap" aria-label="Mapa colon">' + parts.join('') + '</svg>';
    }
    var box = el('div', { class: 'amapbox', html: svg });
    box.addEventListener('click', function (e) { var g = e.target.closest && e.target.closest('[data-go]'); if (!g) return; var id = g.getAttribute('data-go'); if (state.sections[id]) state.sections[id]._min = false; var c = document.getElementById('sec-' + id); if (c) { c.classList.remove('collapsed'); goSection(c); } });
    return box;
  }
  function railItem(id, title, ss, count) {
    var s = SEC[id], k = ss ? ss.findings.length : (count || 0);
    // punto de estado: hallazgos o texto anormal propio de la sección (líneas de conclusión que no son las "normales")
    var abn = !k && ss && s && s.kind !== 'header' && s.kind !== 'footer' && !/proc$/.test(id) && lastModel && lastModel.blocks.some(function (b) { return b.concl.some(function (c) { var p = String(c.key).split(':'); return p[0] === id && p.length > 1 && !/^n/.test(p[1]) && !c.off; }); });
    var dotc = 'dot' + (k || abn ? ' f' : '') + ((s && s.kind === 'footer' && !ss.on) || (s && s.kind === 'header') || id === 'concl' || (id === 'frascos' && !k) ? ' off' : '');
    return el('a', { href: '#sec-' + id, 'data-id': id, onclick: function (e) { e.preventDefault(); var t = document.getElementById('sec-' + id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, [el('span', { class: dotc }), el('span', { text: title }), k ? el('span', { class: 'cnt', text: String(k) }) : null]);
  }
  var io;
  function watchScroll() {
    if (io) io.disconnect();
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (e.isIntersecting) { var id = e.target.id.replace('sec-', ''); var r = $('#rail'); r.setAttribute('data-act', id); Array.prototype.forEach.call(r.querySelectorAll('a'), function (a) { a.classList.toggle('act', a.getAttribute('data-id') === id); }); } });
    }, { rootMargin: '-80px 0px -65% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('.sec'), function (s) { io.observe(s); });
  }
  function sinVerOk(pon) {
    var K = ['esofago', 'estomago', 'piloro', 'duodeno'], ve = function (k) { var s = state.sections[k] || {}; return [s.ovNormal || '', (s.findings || []).map(function (f) { return f.uid; }).join(), (s.v || {}).alcance || '']; }, a = pon ? K.map(ve) : 0;
    try { if (window.EndoUI.sala) window.EndoUI.sala.concuerda(); } catch (e) { }
    if (pon) K.forEach(function (k, i) { var E = secEls[k], s = state.sections[k], t; if (!E || !E.card || !E.card.isConnected || !s) return; // la ficha dice lo mismo que el informe
      if (ve(k).join('|') !== a[i].join('|')) { try { var c = sectionCard(SEC[k], 'eda'); E.card.replaceWith(c); } catch (e) { } } else if ((t = E.card.querySelector('textarea.note')) && t.value !== (s.note || '')) t.value = s.note || ''; });
  } // lo que se dio por no explorado, de acuerdo con los hallazgos de ahora
  function renderAll() {
    commitEdits(); sinVerOk();
    Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (b) { b.classList.toggle('on', b.getAttribute('data-ex') === state.exam); });
    build(); syncAutoFrascos(); renderEditor(); refresh(); watchScroll();
    if (tplEdit && tplEdit.bar && !tplEdit.bar.isConnected) { var ed = $('#ed'); ed.insertBefore(tplEdit.bar, ed.firstChild); }
  }

  // ---------- clipboard ----------
  var copyBtns = {};
  // HTML con estilos en línea (Word / ficha clínica conservan títulos en negrita al pegar)
  function richHTML(m) {
    var d = document.createElement('div'); d.innerHTML = toHTML(m);
    if (!settings.titles) Array.prototype.forEach.call(d.querySelectorAll('h1'), function (x) { x.remove(); });
    Array.prototype.forEach.call(d.querySelectorAll('.sig'), function (x) { x.remove(); });
    var ft = d.querySelector('.firmatxt'); if (ft) d.appendChild(ft);
    var rep = function (e, tag, style, bold) { var n = document.createElement(tag); n.setAttribute('style', style); var host = n; if (bold) { host = document.createElement('b'); n.appendChild(host); } while (e.firstChild) host.appendChild(e.firstChild); e.parentNode.replaceChild(n, e); return n; };
    Array.prototype.forEach.call(d.querySelectorAll('h1'), function (e) { rep(e, 'p', 'margin:0 0 8pt;text-align:center;font-size:12pt', true); });
    Array.prototype.forEach.call(d.querySelectorAll('h3'), function (e) { rep(e, 'p', 'margin:9pt 0 1pt', true); });
    Array.prototype.forEach.call(d.querySelectorAll('.cc p'), function (e) { e.setAttribute('style', 'margin:0 0 3pt;padding-left:1.1em;text-indent:-1.1em;font-weight:bold'); });
    // recomendaciones en negrita al pegar en la ficha (como la conclusión; Lucho, v1.2.30)
    Array.prototype.forEach.call(d.querySelectorAll('.recblk p[data-s]'), function (e) { e.setAttribute('style', 'margin:0;font-weight:bold'); });
    Array.prototype.forEach.call(d.querySelectorAll('p:not([style]), p[data-s], p[data-k], p[data-go]'), function (e) { if (!/font-weight:bold|text-align/.test(e.getAttribute('style') || '')) e.setAttribute('style', 'margin:0'); });
    Array.prototype.forEach.call(d.querySelectorAll('.hdr'), function (e) { e.setAttribute('style', 'margin:0 0 4pt'); });
    Array.prototype.forEach.call(d.querySelectorAll('*'), function (e) { Array.prototype.slice.call(e.attributes).forEach(function (a) { if (a.name !== 'style') e.removeAttribute(a.name); }); });
    return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.4;color:#000">' + d.innerHTML.replace(/\n/g, '<br>') + '</div>';
  }
  function copy(part, srcBtn, force) {
    flushRefresh(); var gk = part ? 'part' : 'copy'; // cuerpo / conclusión solos: la indicación y los datos de calidad no van en ese texto
    if (part === 'med') force = true; // hoja para el médico: sin doble chequeo ni guardia
    if (part !== 'med' && !force && preNeeded(gk)) return openPre(gk, function (r) { copy(part, srcBtn, r.avisos || 'visto'); });
    var m = build(), txt = toText(m, part);
    var st = force && force !== 'visto' ? [] : staleFinds();
    if (st.length) setTimeout(function () { toast('⚠ Copiado con texto editado desactualizado: ' + staleMsg(st) + '. Revisa antes de pegar.', 6000, { label: 'Revisar', fn: function () { goStale(st); } }); }, 1600);
    // copiar no da por revisado lo que nadie miró: lo que está en lápiz sigue en lápiz en la pantalla, y el aviso lo dice (v1.2.80)
    var enLz = (part ? [] : qualityPending()).filter(function (x) { return !x.empty && !x.blank; }).length;
    // cuerpo / conclusión solos: también con formato (títulos en negrita; la conclusión entera en negrita)
    var html = part ? '<div style="font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.4;color:#000">' + txt.split('\n').map(function (l) {
      var e = esc(l); return part === 'concl' || /^[A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ0-9 ,.\/()\-]*:$/.test(l.trim()) ? (e ? '<b>' + e + '</b>' : e) : e;
    }).join('<br>') + '</div>' : richHTML(m);
    if (part === 'med' && !txt) return toast('Sin recomendaciones para el médico en este informe');
    var label = { body: 'Cuerpo del informe', concl: 'Conclusión', med: 'Recomendaciones para el médico' }[part] || 'Informe completo';
    var btn = srcBtn || copyBtns[part || 'all'];
    var ok = function () {
      var B = !part && !srcBtn && !$('.rvov') && window.EndoUI.boton; if (!B) toast('✓ ' + label + (part === 'concl' || part === 'med' ? (part === 'med' ? ' copiadas' : ' copiada') : ' copiado') + (enLz ? ' · con ' + enLz + ' en lápiz' : ''), enLz ? 3200 : 0); if (part !== 'med') logReg(part); if (!part) usoLog(); try { document.dispatchEvent(new CustomEvent('endo:copied', { detail: { part: part || '' } })); } catch (e) { }
      if (!btn || B || btn.classList.contains('bsab')) return; // «El botón que sabe» (features/boton.js) muestra que se copió, con la hora
      if (!btn._html) btn._html = btn.innerHTML;
      clearTimeout(btn._t); if (!btn.classList.contains('copied')) btn.style.minWidth = btn.offsetWidth + 'px'; btn.classList.add('copied');
      btn.innerHTML = '✓ Copiado'; btn.style.background = 'var(--ok)'; btn.style.borderColor = 'var(--ok)'; btn.style.color = '#fff';
      btn._t = setTimeout(function () { btn.innerHTML = btn._html; btn.classList.remove('copied'); btn.style.background = btn.style.borderColor = btn.style.color = btn.style.minWidth = ''; }, 1500);
    };
    var rich = settings.rich !== false;
    // respaldo: evento "copy" con texto plano + HTML (funciona sin la API asíncrona del portapapeles)
    var fallback = function () {
      var ta = el('textarea', { style: 'position:fixed;left:-9999px;top:0' }); ta.value = txt; document.body.appendChild(ta); ta.select();
      var onCopy = function (e) { if (!e.clipboardData) return; e.clipboardData.setData('text/plain', txt); if (rich) e.clipboardData.setData('text/html', html); e.preventDefault(); };
      document.addEventListener('copy', onCopy, true);
      try { if (document.execCommand('copy')) ok(); else throw 0; } catch (e) { toast('No se pudo copiar: selecciona el texto manualmente'); }
      document.removeEventListener('copy', onCopy, true); ta.remove();
    };
    var plain = function () { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback(); };
    try {
      if (rich && navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
        navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([txt], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]).then(ok, fallback);
      } else if (rich) fallback();
      else plain();
    } catch (e) { fallback(); }
  }

  // en iPad horizontal la barra superior ocupa hasta tres filas: su alto real manda, para no tapar «Copiar informe» al bajar
  (function () {
    var fit = function () { var t = $('.top'), r = document.documentElement; if (!t) return; if (window.innerWidth <= 1180 && window.innerWidth >= 821 && t.offsetHeight) { var v = t.offsetHeight + 'px'; if (r.style.getPropertyValue('--topH') !== v && t.offsetHeight > 104) r.style.setProperty('--topH', v); } else r.style.removeProperty('--topH'); };
    window.addEventListener('resize', fit); setTimeout(fit, 0); setTimeout(fit, 600); document.addEventListener('endo:refresh', fit);
  })();

  // ---------- palette ----------
  // Siglas frecuentes → texto que deben encontrar (además de las iniciales automáticas del nombre)
  var ACR = { la: 'los angeles', gave: 'ectasia vascular antral', lst: 'lateral spreading', cu: 'colitis ulcerosa', ec: 'crohn', eii: 'inflamatoria intestinal',
    eb: 'barrett', eoe: 'eosinofilica', hh: 'hernia hiatal', mw: 'mallory', gph: 'portal hipertensiva', mi: 'metaplasia intestinal', hnl: 'hiperplasia nodular linfoide',
    hda: 'hemorragia', hdb: 'hemorragia digestiva baja', erge: 'reflujo', tne: 'neuroendocrino', net: 'neuroendocrino', gist: 'gist', apc: 'argon', gep: 'gastrostomia',
    peg: 'gastrostomia', sny: 'nasoyeyunal', tmf: 'microbiota', ssl: 'serrad', emr: 'mucosectomia', esd: 'disecci', paf: 'poliposis', fap: 'poliposis', cmv: 'citomegalovirus',
    vph: 'condiloma', mtb: 'metaplasia', av: 'angiectasia', mav: 'angiectasia', sems: 'protesis', cpre: 'papila', eps: 'esfinterotomia', aine: 'aines', rfa: 'radiofrecuencia' };
  var STOP = { de: 1, del: 1, la: 1, el: 1, los: 1, las: 1, y: 1, e: 1, o: 1, en: 1, por: 1, con: 1, sin: 1, a: 1, al: 1 };
  // Frases habituales → términos del índice (se aplican antes de separar palabras)
  var PHR = [[/\bh\.?\s*pylori\b/g, 'pylori'], [/\btest (rapido )?(de )?ureasa\b/g, 'ureasa'], [/\btest rapido\b/g, 'ureasa'], [/\bparche (de )?entrada\b/g, 'inlet'],
    [/\bgastritis cronica\b/g, 'gastropatia'], [/\beritema antral\b/g, 'gastropatia antral'], [/\besofagitis (por )?reflujo\b/g, 'esofagitis erosiva'],
    [/\bpila de boton\b/g, 'pila'], [/\bvaso visible\b/g, 'forrest 2a'], [/\bcoagulo adherido\b/g, 'forrest 2b'], [/\bno granular\b/g, 'lst-ng'], [/\blst lst-ng\b/g, 'lst-ng'],
    [/\b(?:barr?ett? |praga |prague )+c(\d+) ?m(\d+)\b/g, 'barrett c$1m$2'], [/\bgrado ([a-d])\b/g, 'la $1'], [/\bhemorroides (?:internas )?(?:de )?grado (\d|i{1,3}|iv)\b/g, 'hemorroides goligher $1'], [/\bbackwash ileitis\b|\bileitis backwash\b/g, 'backwash'], [/\bdiseccion submucosa\b/g, 'esd'], [/\b(?:en|por) (?:varios |multiples )?(?:fragmentos|partes|trozos)\b/g, 'fragmentada'], [/\bulcera cicatrizada\b/g, 'cicatriz']];
  // Sinónimos de una palabra: basta con que el hallazgo contenga una de las alternativas
  var SYN = { sesil: ['polipo'], sesiles: ['polipo'], pediculado: ['polipo'], semipediculado: ['polipo'], pangastritis: ['gastropatia'], eritema: ['eritematosa'],
    congestiva: ['portal hipertensiva'], congestivo: ['portal hipertensiva'], ectopia: ['heterotopia', 'ectopic'], ectopica: ['heterotopia', 'ectopic'], heterotopica: ['heterotopia'],
    cicatriz: ['cicatri', 'ulcera peptica'], gastritis: ['gastritis', 'gastropatia'] };
  // Palabra → valor de campo (al agregar): "pólipo sésil" → París 0-Is
  var VALSYN = { sesil: [['paris', '0-Is']], sesiles: [['paris', '0-Is']], pediculado: [['paris', '0-Ip']], semipediculado: [['paris', '0-Isp']], erosiva: [['tipo', 'erosiva_plana']] };
  // Adjetivo de órgano → sección: "úlcera gástrica" = úlcera en Estómago
  var SECW = { gastrica: 'estomago', gastrico: 'estomago', gastricas: 'estomago', gastricos: 'estomago', antral: 'estomago', duodenal: 'duodeno', duodenales: 'duodeno', bulbar: 'duodeno', bulbo: 'duodeno',
    esofagica: 'esofago', esofagico: 'esofago', esofagicas: 'esofago', pilorica: 'piloro', rectal: 'recto', rectales: 'recto', recto: 'recto', ileal: 'ileon', colonica: 'colon', colonico: 'colon' };
  // Hallazgos más frecuentes: ganan los empates frente a variantes raras
  var COMMON = { hem_ulcera: 50, tx_gep: 30, col_polipo: 25, eso_hernia_hiatal: 20, est_gastropatia: 20, eso_esofagitis_la: 15, les_polipo_gastrico: 10, duo_duodenitis: 10,
    hem_varices_eso: 10, est_erosiones: 10, cb_diverticulos: 10, cb_hemorroides_int: 10, x_ce_gastroduodenal: 10 };
  // Otras formas habituales de nombrarlo (auditoría 1.2.71): existían en la app, pero el buscador no las encontraba
  var KWX = { eso_hernia_hiatal: 'deslizante deslizamiento', eso_barrett: 'prague corto largo', eso_esofagitis_la: 'esofagitis grado', eso_glicogenoacantosis: 'glicogenica', les_polipo_gastrico: 'fundico fundicos',
    duo_enteropatia: 'enfermedad celiaca', hem_angiectasia: 'angioectasia angioectasias', est_ulcera_marginal: 'boca anastomotica', eso_cuerpo_extrano: 'hueso pollo', x_ce_gastroduodenal: 'hueso pollo', est_bezoar: 'estomago retencionista',
    cb_hemorroides_int: 'grado', eii_cu: 'rcui izquierda extensa', cb_colitis: 'pseudomembranosa cdi', cb_parasitos: 'tricocefalos', hem_ulcera_rectal: 'estercoracea', x_varices_rectales: 'variz rectal', eii_crohn: 'estenosante', hem_ulcera: 'sangrante coagulo adherido',
    col_polipo: 'lesion serrada', col_lst: 'lst-ng', col_neoplasia: 'cancer estenosante' };
  // Orden por defecto de "+ Hallazgo" (sin historial de uso): lo más frecuente primero en cada sección
  var DEF_RANK = {
    esofago: ['eso_hernia_hiatal', 'eso_esofagitis_la', 'eso_barrett', 'hem_varices_eso', 'eso_candidiasis', 'eso_eoe', 'hem_mallory', 'eso_glicogenoacantosis', 'eso_inlet_patch', 'les_sup_esofagica'],
    estomago: ['est_gastropatia', 'est_erosiones', 'les_polipo_gastrico', 'hem_ulcera', 'est_mi_focal', 'est_atrofia_focal', 'est_xantoma', 'hem_gave', 'est_gph', 'hem_varices_gas', 'les_subepitelial', 'les_neo_gastrica_avanzada'],
    piloro: ['duo_deformidad', 'duo_estenosis'],
    duodeno: ['duo_duodenitis', 'duo_erosiones', 'hem_ulcera', 'duo_deformidad', 'duo_enteropatia', 'duo_diverticulo', 'duo_hnl', 'duo_brunner', 'duo_papila_prominente'],
    ileon: ['eii_ileitis', 'eii_crohn', 'cb_hnl', 'x_ileocecal', 'eii_rutgeerts', 'cb_lipoma'],
    colon: ['col_polipo', 'cb_diverticulos', 'col_lst', 'col_neoplasia', 'eii_cu', 'eii_crohn', 'hem_angiectasia', 'cb_melanosis', 'cb_lipoma', 'col_cicatriz', 'col_tatuaje'],
    recto: ['col_polipo', 'cb_hemorroides_int', 'eii_cu', 'col_neoplasia', 'cb_hemorroides_ext', 'cb_fisura', 'cb_papila', 'col_lst', 'hem_ulcera_rectal', 'cb_actinica']
  };
  // Prioridad por defecto de un hallazgo en una sección (0 = sin prioridad)
  function palRank(secId, fid) {
    var L = DEF_RANK[secId], i = L ? L.indexOf(fid) : -1;
    if (i >= 0) return 100 - i;
    return ((COMMON[fid] || 0) + ((FIND[fid] || {}).prio || 0)) / 10;
  }
  // Orden de uso propio (conteo por sección|hallazgo, sin datos del paciente) y luego el orden por defecto
  function useCmp(secA, fa, secB, fb) { return (usage[secB + '|' + fb] || 0) - (usage[secA + '|' + fa] || 0) || palRank(secB, fb) - palRank(secA, fa); }
  // Palabra suelta → hallazgo que se busca casi siempre con ella
  var PREF = { reflujo: 'eso_esofagitis_la', erge: 'eso_esofagitis_la', esofagitis: 'eso_esofagitis_la', gastrostomia: 'tx_gep', ulcera: 'hem_ulcera', hernia: 'eso_hernia_hiatal', varices: 'hem_varices_eso', gastritis: 'est_gastropatia' };
  // palabras que nombran el órgano, no un segmento; plurales que se cuentan; puntajes calculados
  var ORGW = { colon: 1, recto: 1, esofago: 1, estomago: 1, duodeno: 1, ileon: 1, union: 1 };
  var PLURAL = /^(polipos|erosiones|ulceras|diverticulos|angiectasias|lesiones|varices|cordones|frascos|adenomas)$/;
  var SCOREW = { uceis: 1, 'ses-cd': 1, sescd: 1, cdeis: 1, pdai: 1, dica: 1 };
  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  // 3 = palabra completa, 2 = inicio de palabra, 1 = dentro de una palabra, 0 = no aparece
  function wpos(text, t) {
    var i = text.indexOf(t); if (i < 0) return 0;
    var best = 1, re = /[a-z0-9ñ]/;
    while (i >= 0) {
      var st = i === 0 || !re.test(text.charAt(i - 1)), en = i + t.length >= text.length || !re.test(text.charAt(i + t.length));
      if (st && en) return 3; if (st) best = 2;
      i = text.indexOf(t, i + 1);
    }
    return best;
  }
  function palQuery(raw) {
    var q = norm(raw).replace(/\s+/g, ' ').trim();
    PHR.forEach(function (p) { q = q.replace(p[0], p[1]); });
    // «3 x 3 cm», «3 por 2,5 cm»: la unidad vale para las dos medidas (Lucho, dictado)
    q = q.replace(/(\d+(?:[.,]\d+)?)\s*(?:x|×|por)\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/g, '$1$3 x$2$3');
    q = q.replace(/(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/g, '$1$2'); // "4 cm" → un token
    q = q.replace(/(\d+(?:[.,]\d+)?)\s*min(?:uto)?s?\b/g, '$1min'); // «retiro 9 min»
    q = q.replace(/\ba (?:unos )?(\d+(?:[.,]\d+)?cm)\b/g, 'a@$1'); // «pólipo a 20 cm»: distancia, nunca tamaño (auditoría 1.2.71)
    var raws = q.split(/\s+/).filter(Boolean), toks = raws, neg = {};
    // «sin várices», «no franqueable»: la palabra negada nunca se convierte en su contrario
    raws.forEach(function (t, i) { if (i && /^(sin|no)$/.test(raws[i - 1])) neg[t] = 1; });
    if (toks.length > 1) toks = toks.filter(function (t) { return t !== 'no' && (!STOP[t] || ACR[t]); });
    toks = toks.map(function (t) { return t.replace(/^a@/, '@'); });
    return { q: q.replace(/\ba@/g, 'a '), toks: toks, neg: neg, neg0: raws.length > 1 && /^(sin|no)$/.test(raws[0]) ? raws[1] : '' };
  }
  function initials(label) {
    var out = [];
    norm(label).split(/[()\/,;:]+/).forEach(function (part) {
      var w = part.replace(/[^a-z0-9ñ\s-]/g, ' ').split(/[\s-]+/).filter(function (x) { return x && !STOP[x]; });
      if (w.length >= 2) out.push(w.map(function (x) { return x.charAt(0); }).join(''));
    });
    return out;
  }
  var palIndex = null;
  function palItemsBase() {
    if (palIndex) return palIndex;
    palIndex = {};
    R.findings.forEach(function (f) {
      var base = norm(f.label + ' ' + (f.group || '') + ' ' + (f.keywords || '') + ' ' + (KWX[f.id] || ''));
      var ini = initials(f.label), acr = ini.slice();
      Object.keys(ACR).forEach(function (a) { if (base.indexOf(ACR[a]) >= 0) acr.push(a); });
      // siglas que ya aparecen como palabra en nombre/keywords
      (base.match(/\b[a-z]{2,5}\b/g) || []).forEach(function (w) { if (ACR[w]) acr.push(w); });
      palIndex[f.id] = { base: base, acr: acr, ini: ini };
    });
    return palIndex;
  }
  function preview(it, todo) {
    // con valores escritos en la búsqueda ("la b", "polipo 8 sigmoides"), el texto que realmente se agregará
    var pk = it.pv && it.pv.vals ? JSON.stringify(it.pv.vals) : '';
    if (it.prev != null && it.prevK === pk) return todo ? it.prevT : it.prev;
    var v = Object.assign(initVals(it.s.id, it.f.id), pk ? clone(it.pv.vals) : {}, { _tag: it.f.numbered ? '(#n)' : '' });
    var t = String(call(it.f.text, [v, h, ctxOf(it.s, it.ex)], it.f.id + '.text')).replace(/\s+/g, ' ').trim();
    if (v._ucm) t = mmToCm(t); // dictado en cm: la tarjeta lo muestra igual que el informe
    it.prevT = t; it.prev = t.length > 140 ? t.slice(0, 137).replace(/\s+\S*$/, '') + '…' : t; it.prevK = pk;
    return todo ? t : it.prev;
  }
  // Sección en la que está trabajando el usuario (foco o sección visible en el riel)
  function ctxSection() {
    var ae = document.activeElement, c = ae && ae.closest ? ae.closest('#ed .sec') : null;
    var id = c ? c.id.replace('sec-', '') : (($('#rail') || { getAttribute: function () { return null; } }).getAttribute('data-act') || '');
    return SEC[id] ? id : '';
  }
  function addSydney(k) {
    var o = SYDNEY[k]; if (!o) return;
    snapshot(); settings.sydney = k; lsSet(LS.set, settings);
    var hadSy = state.frascos.length; state.frascos = state.frascos.filter(function (f) { return !/\(Sydney [1-5]/.test(f.sitio || ''); }); hadSy = hadSy !== state.frascos.length;
    o.fr.forEach(function (x) { addFrasco(x[0], x[1], true, false, 'eda'); });
    renderAll(); toast(hadSy ? 'Sydney reemplazado por ' + o.label : 'Sydney en ' + o.label + ' agregado');
  }
  // opts.headless (features/dictexamen.js): mismo motor de búsqueda sin dibujar nada, para interpretar un dictado;
  // opts.sec = sección de la que se está hablando (pesa más en el puntaje: opts.boost)
  function openPalette(scopeSec, opts) {
    var HL = !!(opts && opts.headless);
    if (!HL && $('.ov')) return;
    var tr = HL ? null : $('.tour'); if (tr && tr._end) tr._end(); // el tutorial nunca tapa el buscador
    var exams = examList(state.exam), items = [], idx = palItemsBase(), multiEx = exams.length > 1;
    var cSec = (HL ? opts.sec : '') || scopeSec || (HL ? '' : ctxSection()), cBoost = HL && opts.boost || 15, cEx = cSec && SEC[cSec] && EXAMS[SEC[cSec].exam] ? SEC[cSec].exam : '';
    exams.forEach(function (ex) {
      sectionsOf(ex).forEach(function (s) {
        findingsFor(s.id).forEach(function (f) { var I = idx[f.id]; items.push({ out: !!(scopeSec && s.id !== scopeSec), f: f, s: s, ex: ex, hay: I.base + ' ' + norm(s.title) + ' ' + I.acr.join(' '), base: I.base, acr: I.acr, ini: I.ini, lab: norm(f.label) }); });
      });
    });
    // acciones y "ir a" secciones/campos (solo al escribir)
    var acts = [];
    if (!scopeSec) {
      var A = function (label, kw, fn, w, kwb) { acts.push({ act: fn, label: label, w: w || 'Acción', hay: norm(label + ' ' + kw), lab: norm(label), kwb: kwb || null }); };
      if (exams.indexOf('eda') >= 0 && SEC.eda_proc && (SEC.eda_proc.fields || []).some(function (f) { return f.id === 'ureasa'; })) {
        A('Test rápido de ureasa (H. pylori): tomar muestra', 'ureasa test rapido pylori helicobacter hp clo', function () {
          var ss = state.sections.eda_proc; if (ss && ss.v.ureasa === 'no') { snapshot(); ss.v.ureasa = ''; renderAll(); toast('Test de ureasa: marca Positivo o Negativo'); }
          goField('eda_proc', 'ureasa');
        }, 'Acción · EDA', ['ureasa', 'pylori', 'helicobacter', 'hp', 'clo']);
        var syk = String(settings.sydney || '1'), sy = SYDNEY[syk] || SYDNEY['1'];
        A('Biopsias protocolo Sydney (' + sy.label + ')', 'sydney biopsias pylori helicobacter hp gastritis atrofia metaplasia', function () { addSydney(SYDNEY[syk] ? syk : '1'); goSection($('#sec-frascos')); }, 'Acción · EDA', ['sydney', 'pylori', 'helicobacter', 'hp']);
      }
      if (exams.indexOf('eda') >= 0 && SEC.esofago && (SEC.esofago.fields || []).some(function (f) { return f.id === 'sinVarices'; }))
        A('Sin várices esofágicas ni gástricas', 'sin varices tamizaje negativo', function () { snapshot(); state.sections.esofago.v.sinVarices = true; renderAll(); goField('esofago', 'sinVarices'); toast('Sin várices esofágicas ni gástricas'); }, 'Dato · Esófago');
      A('Copiar informe', 'copiar portapapeles ficha', function () { copy(); });
      A('Copiar conclusión', 'copiar conclusion', function () { copy('concl'); });
      A('Nuevo informe (inicio)', 'nuevo inicio limpiar otro paciente', function () { showHome(); });
      A('Plantillas', 'plantilla guardar cargar preset', function () { openTemplates(); });
      if (window.EndoUI && EndoUI.primer) A('Traer mi informe', 'pegar informe antiguo viejo word pdf texto importar leer', function () { EndoUI.primer.abre(); });
      A(NORMAL_LABEL.eda, 'eda normal endoscopia alta normal informe normal todo normal', function () { loadNormal('eda'); }, 'Informe normal');
      A(NORMAL_LABEL.colono, 'colonoscopia normal boston 9 informe normal todo normal', function () { loadNormal('colono'); }, 'Informe normal');
      A('Imprimir', 'imprimir pdf', function () { doPrint(); });
      if (window.EndoUI && EndoUI.mapaFeature) A('Mapa anatómico', 'mapa anatomico esquema dibujo segmento', function () { EndoUI.mapaFeature.openBig(); });
      if (window.EndoUI && EndoUI.recorrido) A('Recorrido del examen', 'recorrido luz mapa organo resumen mostrar', function () { EndoUI.recorrido.abre(); });
      if (window.EndoUI && EndoUI.tutor && EndoUI.tutor.abre) A('Ver cómo funciona', 'tutorial tutoriales ayuda ejemplo ejemplos demo video aprender como se usa', function () { EndoUI.tutor.abre(); }, 'Ayuda');
      A('Ajustes', 'ajustes firma membrete logo institucion', function () { openSettings(); });
      A('Calculadoras EII', 'calculadora eii mayo uceis ses-cd sescd rutgeerts colitis ulcerosa crohn score puntaje', function () { openEII(); });
      A('Calculadora SES-CD (Crohn)', 'ses-cd sescd crohn calculadora', function () { openEII('cd'); });
      A('Biopsias / frascos', 'biopsia biopsias frasco frascos sydney muestras', function () { goSection($('#sec-frascos')); }, 'Ir a');
      A('Conclusión', 'conclusion', function () { goSection($('#sec-concl')); }, 'Ir a');
      exams.forEach(function (ex) {
        sectionsOf(ex).forEach(function (s) {
          A(s.title, 'seccion ' + s.id, function () { var c = document.getElementById('sec-' + s.id); if (state.sections[s.id]) state.sections[s.id]._min = false; if (c) c.classList.remove('collapsed'); goSection(c); }, 'Ir a sección');
          (s.fields || []).forEach(function (f) { if (!f.label) return; A(f.label, s.title + ' campo', function () { goField(s.id, f.id); }, 'Campo · ' + s.title); });
        });
      });
    }
    var ov = el('div', { class: 'ov' }), sel = 0, shown = [], added = 0;
    var inp = el('input', { type: 'text', placeholder: scopeSec ? 'Buscar hallazgo en ' + SEC[scopeSec].title + '…' : 'ej.: la b; hh · polipo ascendente 8 asa fria; polipo sigmoides 5',
      role: 'combobox', 'aria-label': scopeSec ? 'Buscar hallazgo en ' + SEC[scopeSec].title : 'Buscar hallazgo', 'aria-autocomplete': 'list', 'aria-expanded': 'true', 'aria-controls': 'pal-list', autocomplete: 'off', spellcheck: 'false' });
    var list = el('div', { class: 'list', id: 'pal-list', role: 'listbox', 'aria-label': 'Resultados' });
    var info = el('span', { style: 'margin-left:auto', text: items.filter(function (x) { return !x.out; }).length + ' hallazgos disponibles' });
    var ft = el('div', { class: 'ft' }, [el('span', { html: '<span class="kbd">↑↓</span> moverse' }), el('span', { html: '<span class="kbd">Enter</span> agregar' }), el('span', { html: '<span class="kbd">⇧ Enter</span> agregar y seguir' }), el('span', { html: '<span class="kbd">Esc</span> cerrar' }), info]);
    var pal = el('div', { class: 'pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Buscar y agregar hallazgo' }, [el('div', { class: 'q', html: SVG.search }), list, ft]);
    pal.firstChild.appendChild(inp); ov.appendChild(pal);
    var prevFocus = document.activeElement; // Esc sin agregar: el foco vuelve a donde estaba
    var close = function () { ov.remove(); document.removeEventListener('keydown', key, true); };
    var applyVals = function (pv, secId, u) {
      if (!u || !pv || !Object.keys(pv.vals).length) return;
      var fi = state.sections[secId].findings.filter(function (x) { return x.uid === u; })[0]; if (!fi) return;
      Object.assign(fi.v, clone(pv.vals)); Object.keys(pv.vals).forEach(function (k) { dicho(fi, k); }); renderAll(); flashFind(u, false);
    };
    var pick = function (it, keep) {
      if (it.stay) { it.act(); return; }
      if (it.act) { close(); it.act(); return; }
      var pv = it.pv;
      if (!keep) { close(); applyVals(pv, it.s.id, addFinding(it.s.id, it.f.id)); return; }
      applyVals(pv, it.s.id, addFinding(it.s.id, it.f.id, true, true)); added++;
      info.textContent = '✓ ' + it.f.label + ' agregado' + (added > 1 ? ' (' + added + ' en total)' : '');
      info.style.color = 'var(--ok)'; info.style.fontWeight = '700';
      if (!coarse()) { inp.focus(); inp.select(); }
    };
    var lastMM = null; // solo un movimiento real del mouse cambia la selección (no el puntero quieto)
    var setSel = function (i) { sel = i; Array.prototype.forEach.call(list.querySelectorAll('.it'), function (r, j) { r.classList.toggle('sel', j === sel); r.setAttribute('aria-selected', j === sel ? 'true' : 'false'); if (j === sel) inp.setAttribute('aria-activedescendant', r.id); }); };
    // "LA B", "polipo 8 sigmoides", "hernia 4 cm", "borrmann 3": palabras que son valores de campos se aplican al agregar
    var tokOK = function (it, t) {
      if (it.hay.indexOf(t) >= 0) return true;
      if (SECW[t]) return SECW[t] === it.s.id;
      return (SYN[t] || []).some(function (a) { return it.hay.indexOf(a) >= 0; });
    };
    var fmtN = function (x) { return String(Math.round(x * 100) / 100).replace('.', ','); };
    var parseVals = function (it, toks, neg) {
      neg = neg || {};
      var vals = {}, desc = [], used = {}, F = it.f.fields || [];
      var free = function (f) { return vals[f.id] === undefined && !(f.solo && !toks.some(function (w) { return f.solo.test(w); })); }; // solo: el campo se lee únicamente si se nombró («íleon con sangre»)
      var optsFor = function (f) { return (f.type === 'loc' || f.type === 'locs') && !f.options ? (it.s.locations || []).map(function (l) { return { v: l, label: l }; }) : optsOf(f); };
      var setOpt = function (f, o, t) { vals[f.id] = (f.type === 'multi' || f.type === 'locs') ? [o.v] : o.v; desc.push(o.label); used[t] = 1; };
      var classField = function (w) { // campo de clasificación nombrado por la palabra anterior (Borrmann, Forrest, París, NICE…)
        if (!w || /^\d/.test(w)) return null;
        return F.filter(function (f) { return free(f) && /^(chips|select)$/.test(f.type) && norm(f.label).split(/[\s()\/·,:-]+/).indexOf(w) >= 0; })[0] || null;
      };
      // frases de 2-3 palabras que son una opción completa ("asa fria", "asa caliente", "pinza fria") ganan a la palabra suelta
      var took = {}, late = [];
      [3, 2].forEach(function (n) {
        for (var i = 0; i + n <= toks.length; i++) {
          var span = toks.slice(i, i + n); if (span.some(function (x, k) { return took[i + k] || /^\d/.test(x); })) continue;
          var ph = span.join(' '), hit2 = null;
          F.some(function (f) {
            if (!free(f) || !/^(chips|multi|loc|locs|select)$/.test(f.type)) return false;
            var o = optsFor(f).filter(function (o) { return norm(o.label) === ph || norm(o.v) === ph; })[0];
            if (o) { hit2 = { f: f, o: o }; return true; } return false;
          });
          if (hit2) { setOpt(hit2.f, hit2.o, span[0]); late.push(desc.pop()); span.forEach(function (x, k) { took[i + k] = 1; used[x] = 1; }); }
        }
      });
      toks.forEach(function (t, ti) {
        if (took[ti]) return;
        var prev = ti ? toks[ti - 1] : '';
        if (SECW[t] && SECW[t] === it.s.id && !F.some(function (f) { return free(f) && /^(chips|multi|select)$/.test(f.type) && optsOf(f).some(function (o) { return norm(o.label) === t; }); })) return; // "gástrica" en estómago: ya dice la sección (salvo que sea una opción: Distribución «Antral»)
        if (it.lab.indexOf(t) >= 0 && t.length > 1 && (t.length > 3 || wpos(it.lab, t) >= 2) && !/^\d/.test(t) && !VALSYN[t]) return; // «ip» no es parte de «pólIPo»
        var cm = it.f.id === 'eso_barrett' && t.match(/^c(\d+)m(\d+)$/); // «Barrett C2M4»
        if (cm) { vals.c = +cm[1]; vals.m = +cm[2]; desc.push('C' + cm[1] + 'M' + cm[2]); used[t] = 1; return; }
        if (t === 'lst-ng' && it.f.id === 'col_lst') { vals.tipo = ''; desc.push('no granular: falta el subtipo'); used[t] = 1; return; }
        var cl = t.match(/^(\d)([a-c])$/), cf0 = cl && classField(prev); // "forrest 2a" = Forrest IIa; "jnet 2a" = JNET 2A
        if (cf0) { var c2 = norm((ROMAN[+cl[1]] || '') + cl[2]), o2 = optsOf(cf0).filter(function (o) { return norm(o.v) === c2 || norm(o.label) === c2 || norm(o.v) === t || norm(o.label).split(/[\s()]+/).indexOf(t) >= 0; })[0]; if (o2) { setOpt(cf0, o2, t); return; } }
        var x2 = t.match(/^x(\d+(?:[.,]\d+)?)(mm|cm)$/); // 2ª medida («3 x 3 cm»): solo a la 2ª dimensión del hallazgo
        if (x2) {
          var f2 = F.filter(function (f) { return f.type === 'size' && free(f) && /2|segund|dimens/.test(norm(f.id + ' ' + (f.label || ''))); })[0];
          if (f2) { var v2 = Number(x2[1].replace(',', '.')); vals[f2.id] = x2[2] === 'cm' ? v2 * 10 : v2; desc.push('× ' + x2[1] + ' ' + x2[2]); }
          used[t] = 1; return;
        }
        var dm = t.match(/^@(\d+(?:[.,]\d+)?)cm$/); // «a 20 cm»: solo a un campo de distancia
        if (dm) {
          var fd = F.filter(function (f) { return f.type === 'num' && free(f) && /distancia|margen|arcada/.test(norm((f.label || '') + ' ' + (f.unit || ''))); })[0];
          if (fd) { vals[fd.id] = Number(dm[1].replace(',', '.')); desc.push('a ' + dm[1] + ' cm'); }
          used[t] = 1; return;
        }
        var wt = t.match(/^(\d+(?:[.,]\d+)?)w$/); // «argón 40 W»: solo a una potencia
        if (wt) { var fw = F.filter(function (f) { return f.type === 'num' && free(f) && f.unit === 'W' && (!f.show || true); })[0]; if (fw) { vals[fw.id] = Number(wt[1].replace(',', '.')); desc.push(wt[1] + ' W'); } used[t] = 1; return; }
        var nm = t.match(/^(\d+(?:[.,]\d+)?)(mm|cm)?$/);
        if (nm) {
          var x = Number(nm[1].replace(',', '.')), un = nm[2] || '';
          // «3 pólipos»: cantidad, nunca tamaño
          if (!un && PLURAL.test(toks[ti + 1] || '')) {
            var fq = F.filter(function (f) { return f.type === 'num' && free(f) && /^(numero|n[°º.]?|cantidad)$/.test(norm(f.label)); })[0];
            if (fq) { vals[fq.id] = x; vals._cnt = 1; desc.push(fmtN(x)); }
            used[t] = 1; return;
          }
          // «GOV 2» = opción GOV2; «UCEIS 5», «SES-CD 7»: puntajes que se calculan, no una medida
          var jo = null;
          if (!un && prev) F.some(function (f) { if (!free(f) || !/^(chips|select)$/.test(f.type)) return false; var o = optsOf(f).filter(function (o) { return norm(o.v) === prev + x || norm(o.v) === prev + ' ' + x; })[0]; if (o) jo = { f: f, o: o }; return !!o; });
          if (jo) { setOpt(jo.f, jo.o, t); return; }
          if (!un && SCOREW[prev]) { used[t] = 1; return; }
          // número tras el nombre de una clasificación → esa opción (Borrmann 3 = Borrmann III)
          var cf = !un && classField(prev);
          if (cf) {
            var cand = [String(x), ROMAN[x] || ''].filter(Boolean).map(norm);
            var co = optsOf(cf).filter(function (o) { var V = norm(o.v), L = norm(o.label); return cand.some(function (c) { return V === c || L === c || L.slice(-c.length - 1) === ' ' + c; }); })[0];
            if (co) { setOpt(cf, co, t); return; }
            // "Forrest 2" es ambiguo (IIa/IIb): no se toma como tamaño; "LST 30" no es una opción: sigue como tamaño
            if (optsOf(cf).some(function (o) { var V = norm(o.v), L = norm(o.label); return cand.some(function (c) { return V.indexOf(c) === 0 || L.split(/[\s()\/·,:-]+/).some(function (w) { return w.indexOf(c) === 0; }); }); })) { used[t] = 1; return; }
          }
          var nf = F.filter(function (f) { return (f.type === 'size' || f.type === 'num') && free(f); });
          var unitOf = function (f) { return f.type === 'size' ? (f.unit || 'mm') : (f.unit || ''); };
          var sizeLike = function (f) { return f.type === 'size' || /tama|size|diam|long|exten/.test(norm(f.id + ' ' + (f.label || ''))); };
          var best = function (arr) { return arr.filter(function (f) { return f.type === 'size'; })[0] || arr.filter(sizeLike)[0] || arr[0]; };
          var sf = null, val = x;
          if (un) {
            var same = nf.filter(function (f) { return unitOf(f) === un; });
            sf = same.filter(sizeLike)[0] || null; // el tamaño en la unidad escrita
            if (!sf) { var alt = best(nf.filter(function (f) { return unitOf(f) === (un === 'cm' ? 'mm' : 'cm') && sizeLike(f); })); if (alt) { sf = alt; val = un === 'cm' ? x * 10 : x / 10; if (un === 'cm' && alt.type === 'size') vals._ucm = 1; } }
            if (!sf) sf = same[0] || null;
          } else sf = nf.filter(function (f) { return f.type === 'size'; })[0] || nf.filter(sizeLike)[0] || nf[0];
          if (sf && /polipo/.test(it.f.id) && sf.type === 'size' && val > 100) { used[t] = 1; return; } // 20 cm de pólipo: es otra cosa
          if (sf) { vals[sf.id] = val; desc.push(un === 'cm' && vals._ucm ? fmtN(x) + ' cm' : fmtN(val) + (unitOf(sf) ? ' ' + unitOf(sf) : '')); used[t] = 1; }
          return;
        }
        var vs = (VALSYN[t] || []).filter(function (p) { return F.some(function (f) { return f.id === p[0] && free(f); }); })[0];
        if (vs) { var vf = F.filter(function (f) { return f.id === vs[0]; })[0], vo = optsFor(vf).filter(function (o) { return o.v === vs[1]; })[0]; if (vo) { setOpt(vf, vo, t); return; } }
        var hit = null, isNeg = !!neg[t], amb = false;
        F.some(function (f) {
          if (!free(f) || !/^(chips|multi|loc|locs|select)$/.test(f.type)) return false;
          var all = optsFor(f), locF = /^locs?$/.test(f.type);
          // una opción «No estenosante» solo vale si se escribió la negación, y al revés (auditoría 1.2.71)
          var opts = all.filter(function (o) { var W = norm(o.label).split(/[\s,;()\/]+/), k = -1; W.some(function (w, i) { if (w.indexOf(t) === 0) { k = i; return true; } return false; }); return k < 0 || (k > 0 && /^(no|sin)$/.test(W[k - 1])) === isNeg; });
          if (isNeg) { var on = all.filter(function (o) { return norm(o.v).indexOf('in' + t) === 0 || norm(o.label).indexOf('in' + t) === 0; })[0]; if (on) { hit = { f: f, o: on }; return true; } }
          // el nombre de la escala («NICE», «JNET») no es un grado: se espera el número
          if (norm(f.label).split(/[\s()\/·,:-]+/).indexOf(t) >= 0 && all.filter(function (o) { return norm(o.label).split(/[\s\/()-]+/).indexOf(t) >= 0; }).length > 1) { used[t] = 1; return true; }
          var pre = t.length >= 4 && !(locF && ORGW[t]) ? opts.filter(function (o) { return norm(o.label).split(/[\s\/()-]+/).some(function (w) { return w.indexOf(t) === 0; }); }) : [];
          var o = opts.filter(function (o) { var L = norm(o.label), V = norm(o.v); return L === t || V === t || L.replace(/^(la|grado|tipo)\s+/, '') === t; })[0]
            || (/\d/.test(t) ? opts.filter(function (o) { return norm(o.label).split(/[\s\/()-]+/).indexOf(t) >= 0; })[0] : null) // "f3" = "Grandes (F3)"
            || (pre.length === 1 ? pre[0] : null);
          if (o) { hit = { f: f, o: o }; return true; }
          // varias opciones calzan: no se adivina. Si el valor por defecto dice lo contrario, queda por llenar
          if (pre.length > 1) { amb = amb || true; var dv = all.filter(function (x) { return x.v === f.default; })[0]; if (dv && pre.indexOf(dv) < 0 && f.type !== 'multi' && !locF && pre.every(function (o) { return norm(o.label).split(/[\s\/(),-]+/).indexOf(t) >= 0; })) { if (amb === true) amb = f; } }
          return false;
        });
        // «pólipo 8 sigmoides ip», «iia»: París escrito sin el «0-» (si no es el grado de otra escala del mismo hallazgo)
        if (!hit && /^0?-?i(?:s|p|sp|ps|ia|ib|ic|ii)$/.test(t)) {
          var fp = F.filter(function (f) { return f.id === 'paris' && free(f) && /^(chips|select|multi)$/.test(f.type); })[0], kp = '0-' + t.replace(/^0?-?/, '').replace('ips', 'isp');
          var op = fp && optsOf(fp).filter(function (o) { return norm(o.v) === kp; })[0];
          if (op) hit = { f: fp, o: op };
        }
        if (!hit && amb) { used[t] = 1; if (amb !== true) { vals[amb.id] = ''; desc.push(amb.label + ': por llenar'); } }
        if (hit) setOpt(hit.f, hit.o, t);
      });
      desc = desc.concat(late);
      var cnt = vals._cnt; delete vals._cnt;
      if (vals.siewert !== undefined && F.some(function (f) { return f.id === 'ueg'; })) vals.ueg = true; // Siewert solo existe en la unión esofagogástrica
      if (vals.forrest && toks.some(function (t) { return t.indexOf('forrest') === 0; })) vals._fd = 1; // dicho con todas sus letras: se escribe también en la úlcera gástrica sin hemorragia
      return { vals: vals, desc: desc, used: used, cnt: cnt };
    };
    var draw = function (qq) {
      var PQ = palQuery(qq != null ? qq : inp.value), q = PQ.q, toks = PQ.toks, topN = 0, topUse = false;
      var match = function (it) {
        it.pv = null;
        if (!toks.length) return true;
        if (PQ.neg0 && !it.act && it.hay.indexOf(PQ.neg0.replace(/e?s$/, '')) >= 0 && !new RegExp('\\b(sin|no) ' + PQ.neg0.replace(/[^a-z0-9]/g, '').replace(/e?s$/, '')).test(it.lab)) return false; // «sin várices» nunca ofrece várices
        var pv = parseVals(it, toks, PQ.neg), anchor = false;
        var ok = toks.every(function (t) { var k = tokOK(it, t); if (k) anchor = true; return k || pv.used[t]; });
        if (!ok || !anchor) return false;
        if (Object.keys(pv.vals).length) it.pv = pv;
        return true;
      };
      shown = items.filter(function (it) { return !it.out && match(it); });
      if (scopeSec && q && !shown.length) shown = items.filter(match);
      if (q && !scopeSec) shown = fieldVals(toks).concat(shown);
      if (q && acts.length) shown = shown.concat(acts.filter(function (a) { return toks.every(function (t) { return a.hay.indexOf(t) >= 0 || (SYN[t] || []).some(function (x) { return a.hay.indexOf(x) >= 0; }); }); }).slice(0, 6));
      if (q) { nomb = toks.length > 1 && toks[0].length >= 4 && shown.some(function (it) { return !it.act && wpos(it.lab, toks[0]) === 3; }) ? toks[0] : ''; shown.forEach(function (it) { it._sc = score(it, q, toks); }); shown.sort(function (a, b) { return b._sc - a._sc; }); }
      else {
        // sin texto: arriba los más usados por ti (o, sin historial, los más frecuentes); el resto agrupado
        var exPref = function (a, b) { return multiEx && cEx ? (b.ex === cEx) - (a.ex === cEx) : 0; };
        var hasUse = function (it) { return (usage[it.s.id + '|' + it.f.id] || 0) > 0; };
        var topL = shown.filter(function (it) { return hasUse(it) || palRank(it.s.id, it.f.id) > 0; })
          .sort(function (a, b) { return useCmp(a.s.id, a.f.id, b.s.id, b.f.id) || exPref(a, b) || items.indexOf(a) - items.indexOf(b); }).slice(0, scopeSec ? 6 : 8);
        topN = topL.length; topUse = topL.some(hasUse);
        var gIdx = {}; shown.forEach(function (it) { var gk = it.s.id + '|' + (it.f.group || ''); if (gIdx[gk] === undefined) gIdx[gk] = items.indexOf(it); });
        var restL = shown.filter(function (it) { return topL.indexOf(it) < 0; })
          .sort(function (a, b) { return exPref(a, b) || gIdx[a.s.id + '|' + (a.f.group || '')] - gIdx[b.s.id + '|' + (b.f.group || '')] || items.indexOf(a) - items.indexOf(b); });
        shown = topL.concat(restL);
      }
      if (qq != null) return shown; // resolver de varios comandos (features/rapido.js)
      if (q) topN = 0;
      var nada = q && !shown.length; if (nada) shown = salidas(inp.value.trim());
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.innerHTML = '';
      var lastG = null, frag = document.createDocumentFragment();
      // en EDA + Colono, un hallazgo que existe en ambos exámenes (tatuaje, argón…) muestra de cuál es
      var dupL = {}; if (multiEx) shown.forEach(function (it) { if (!it.act) { var k = norm(it.f.label); dupL[k] = dupL[k] || {}; dupL[k][it.ex] = 1; } });
      if (nada) frag.appendChild(el('div', { class: 'g', role: 'presentation', text: 'Sin resultados para «' + inp.value.trim() + '»' }));
      shown.slice(0, 80).forEach(function (it, i) {
        if (it.act) {
          if (it.g && it.g !== lastG) { frag.appendChild(el('div', { class: 'g', role: 'presentation', text: it.g })); lastG = it.g; }
          var ar = el('div', { class: 'it act' + (i === sel ? ' sel' : ''), role: 'option', id: 'pal-opt-' + i, 'aria-selected': i === sel ? 'true' : 'false' }, [el('div', { style: 'flex:1;min-width:0' }, [el('div', { text: it.label }), it.pv1 ? el('div', { class: 'pv1', text: it.pv1, style: 'font-size:11.5px;opacity:.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px' }) : null]), el('span', { class: 'w', text: it.w })]);
          ar.onclick = function () { pick(it); };
          ar.onmousemove = function (e) { if (lastMM && lastMM[0] === e.screenX && lastMM[1] === e.screenY) return; var first = !lastMM; lastMM = [e.screenX, e.screenY]; if (!first && sel !== i) setSel(i); };
          frag.appendChild(ar); return;
        }
        var g = q ? null : (i < topN ? (topUse ? 'Tus más usados' : 'Más frecuentes') : (scopeSec ? it.f.group : (multiEx ? (it.ex === 'eda' ? 'EDA · ' : 'Colono · ') : '') + it.s.title));
        if (!q && g !== lastG) { frag.appendChild(el('div', { class: 'g', role: 'presentation', text: g || '' })); lastG = g; }
        var pv = preview(it), both = multiEx && dupL[norm(it.f.label)] && Object.keys(dupL[norm(it.f.label)]).length > 1;
        var xt = multiEx ? el('span', { class: 'xt ' + it.ex + (both ? ' dup' : ''), text: it.ex === 'eda' ? 'EDA' : 'Colono', title: both ? 'Existe en EDA y en colonoscopia: este es de ' + EXAMS[it.ex] : EXAMS[it.ex] }) : null;
        var row = el('div', { class: 'it' + (i === sel ? ' sel' : ''), title: pv, role: 'option', id: 'pal-opt-' + i, 'aria-selected': i === sel ? 'true' : 'false' }, [
          xt,
          el('div', { style: 'flex:1;min-width:0' }, [el('div', {}, [document.createTextNode(it.f.label), it.pv && it.pv.desc.length ? el('span', { class: 'vals', text: '→ ' + it.pv.desc.join(' · ') }) : null]), pv ? el('div', { class: 'pv1', text: pv, style: 'font-size:11.5px;line-height:1.35;opacity:.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px' }) : null]),
          el('span', { class: 'w', text: (it.f.group ? it.f.group + ' · ' : '') + it.s.title })]);
        row.onclick = function (e) { pick(it, e.shiftKey || e.ctrlKey || e.metaKey); };
        row.onmousemove = function (e) { if (lastMM && lastMM[0] === e.screenX && lastMM[1] === e.screenY) return; var first = !lastMM; lastMM = [e.screenX, e.screenY]; if (!first && sel !== i) setSel(i); };
        frag.appendChild(row);
      });
      list.appendChild(frag);
      inp.setAttribute('aria-expanded', shown.length ? 'true' : 'false');
      if (shown.length) inp.setAttribute('aria-activedescendant', 'pal-opt-' + sel); else inp.removeAttribute('aria-activedescendant');
      if (!shown.length) list.appendChild(el('div', { class: 'empty', style: 'padding:14px', text: 'Sin resultados.' }));
    };
    // Sin resultados: «¿Quisiste decir…?», una palabra menos o dejarlo como texto libre (features/buscador.js)
    function salidas(raw) {
      var L = items.filter(function (it) { return !it.out; }), out = [];
      var sabe = function (t) { return !!(VALSYN[t] || STOP[t] || SECW[t]) || items.some(function (it) { return tokOK(it, t); }) || acts.some(function (a) { return a.hay.indexOf(t) >= 0; }); };
      var hits = function (q2) { var keep = shown, r = draw(q2).filter(function (x) { return !x.act || x.fvk; }); shown = keep; return r; };
      if (window.EndoBuscar) EndoBuscar.sugiere(raw, L, sabe, hits).forEach(function (x) {
        out.push({ stay: 1, g: x.t === 'dice' ? '¿Quisiste decir…?' : 'Con menos palabras', label: x.q, w: 'Buscar', pv1: x.r.map(function (y) { return y.act ? y.label : y.f.label; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).join(' · '), act: function () { inp.value = x.q; sel = 0; draw(); if (!coarse()) inp.focus(); } });
      });
      // texto libre: primero la sección nombrada en lo escrito, después donde se estaba trabajando
      var T = palQuery(raw).toks, S = [], num = {};
      exams.forEach(function (ex) { sectionsOf(ex).forEach(function (s) { if (s.kind === 'footer' || /_datos$/.test(s.id) || (scopeSec && s.id !== scopeSec) || S.some(function (y) { return y.id === s.id; })) return; S.push(s); num[s.id] = !/_proc$/.test(s.id) && T.some(function (t) { return SECW[t] === s.id || (t.length > 3 && (norm(s.title).indexOf(t) === 0 || (s.locations || []).some(function (l) { return norm(l).split(' ').indexOf(t) >= 0; }))); }) ? 2 : s.id === cSec ? 1 : s.id === 'laringe' ? -1 : 0; }); });
      S = S.map(function (s, i) { return [s, i]; }).sort(function (a, b) { return num[b[0].id] - num[a[0].id] || a[1] - b[1]; }).map(function (x) { return x[0]; });
      var txt = raw.replace(/\s+/g, ' ').replace(/[.\s]+$/, ''); txt = txt.charAt(0).toUpperCase() + txt.slice(1) + '.';
      if (/[a-záéíóúñ]{3}/i.test(raw)) S.forEach(function (s) {
        out.push({ g: 'Escribirlo como texto libre', label: 'En ' + s.title, w: 'Texto libre', act: function () {
          var ss = state.sections[s.id]; if (!ss) return;
          snapshot(); ss.note = (h.has(ss.note) ? ss.note.replace(/\s*$/, '') + ' ' : '') + txt; ss._min = false; renderAll(); goSection(document.getElementById('sec-' + s.id));
          toast('Texto agregado en ' + s.title + '. No va en la conclusión', 7000, { label: 'Agregar a la conclusión', fn: function () { snapshot(); state.conclExtra.push({ uid: uid(), text: txt, exam: EXAMS[s.exam] ? s.exam : exams[0] }); renderAll(); toast('También en la conclusión · Ctrl+Z para deshacer'); } });
        } });
      });
      return out;
    }
    // "kimura c2", "retiro 8", "boston 3 3 3", "ureasa negativo", "hill 2": campo de sección + valor → se aplica directo (UX-5)
    function fieldVals(toks) {
      if (toks.length < 2) return [];
      var out = [], F = [];
      exams.forEach(function (ex) { sectionsOf(ex).forEach(function (s) { (s.fields || []).forEach(function (f) { if (f.label && /^(chips|select|num|size)$/.test(f.type)) F.push({ s: s, f: f, w: norm(f.label).split(/[\s()\/·,:+-]+/).filter(Boolean) }); }); }); });
      var named = function (x, n) { return toks.slice(0, n).every(function (t) { return t.length >= 3 && !/^\d/.test(t) && x.w.some(function (w) { return w.indexOf(t) === 0; }); }); };
      var cmp = function (x) { return norm(x).replace(/[\s.-]+/g, ''); };
      var valOf = function (f, r) {
        if (f.type === 'num' || f.type === 'size') { var m = r.match(/^(\d+(?:[.,]\d+)?)(min|mm)?$/); if (!m) return null; var x = Number(m[1].replace(',', '.')); if (x < (f.min != null ? f.min : 0) || (f.max != null && x > f.max)) return null; return { v: x, label: fmtN(x) + (f.unit ? ' ' + f.unit : '') }; }
        var O = optsOf(f), c = cmp(r), rr = /^\d$/.test(r) && ROMAN[+r] ? cmp(ROMAN[+r]) : null;
        var gn = function (x) { return x.length > 4 ? x.replace(/[oa]$/, '') : x; }; // «ureasa negativa» = Negativo
        var o = O.filter(function (o) { return cmp(o.label) === c || cmp(o.v) === c || gn(cmp(o.label)) === gn(c) || (rr && (cmp(o.label) === rr || cmp(o.v) === rr)); })[0]
          || (c.length >= 3 ? O.filter(function (o) { return norm(o.label).split(/[\s()\/-]+/).some(function (w) { return w.indexOf(c) === 0; }); })[0] : null);
        return o ? { v: o.v, label: o.label } : null;
      };
      for (var n = Math.min(3, toks.length - 1); n >= 1 && !out.length; n--) {
        var hit = F.filter(function (x) { return named(x, n) && showOk(x.f, state.sections[x.s.id] ? state.sections[x.s.id].v : {}, fieldCtx(x.s)); }), rest = toks.slice(n);
        if (!hit.length) continue;
        // varios campos con el mismo nombre (Boston derecho/transverso/izquierdo): un valor por campo, en orden ("boston 3 3 3", "boston 333")
        if (hit.length > 1) {
          var rv = rest.length === 1 && /^\d+$/.test(rest[0]) && rest[0].length === hit.length ? rest[0].split('') : rest.join(' ').split(/[\s+]+/).filter(Boolean);
          if (rv.length === hit.length && hit.every(function (x) { return x.s === hit[0].s; })) {
            var vs = hit.map(function (x, i) { return valOf(x.f, rv[i]); });
            if (vs.every(Boolean)) out.push({ fv: hit.map(function (x, i) { return [x, vs[i]]; }) });
          }
        }
        if (!out.length) hit.forEach(function (x) { var v = valOf(x.f, rest.join(' ')); if (v) out.push({ fv: [[x, v]] }); });
      }
      return out.slice(0, 4).map(function (o) {
        var x0 = o.fv[0][0], lab = o.fv.length > 1 ? o.fv.map(function (p) { return p[0].f.label + ' ' + p[1].label; }).join(' · ') : x0.f.label + ' → ' + o.fv[0][1].label;
        return { act: function () {
          snapshot(); state._qc = state._qc || {};
          o.fv.forEach(function (p) { var ss = state.sections[p[0].s.id]; if (!ss) return; ss.v[p[0].f.id] = p[1].v; if (p[0].f.quality || p[0].f.qualityIf) state._qc[p[0].s.id + '|' + p[0].f.id] = 1; });
          renderAll(); goField(x0.s.id, x0.f.id); toast(lab);
        }, fvk: 1, label: lab, w: 'Campo · ' + x0.s.title, hay: '', lab: norm(lab) };
      });
    }
    function wi(it) { return (it.f.where || []).indexOf(it.s.id); }
    var nomb = ''; // primera palabra escrita cuando es el nombre de un hallazgo de la lista
    function score(it, q, toks) {
      if (it.fvk) return 1000;
      if (it.act) {
        var s0 = (wpos(it.lab, q) >= 2 ? (it.lab.indexOf(q) === 0 ? 120 : 40) : 0) - 30;
        if (it.kwb && toks.every(function (t) { return it.kwb.indexOf(t) >= 0 || it.hay.indexOf(t) >= 0; }) && toks.some(function (t) { return it.kwb.indexOf(t) >= 0; })) s0 += 260;
        return s0;
      }
      var sc = it.pv && it.pv.cnt ? 150 : 0;
      sc += it.pv ? Object.keys(it.pv.vals).length * (toks.length > 1 ? 35 : 10) : 0;
      // «subepitelial cuerpo 20mm»: el hallazgo que se llama así gana al que solo la tiene como una opción más (TNE «Aspecto: subepitelial»)
      if (nomb && !wpos(it.lab, nomb)) sc -= it.pv && it.pv.used[nomb] ? 120 : 30;
      if (it.lab.indexOf(q) === 0) sc += 100; else if (wpos(it.lab, q) >= 2) sc += 40;
      // "polipo sigmoides": la primera palabra nombra el hallazgo; gana a otro hallazgo que solo calza por sus valores
      else if (toks.length > 1 && toks[0].length >= 3 && it.lab.indexOf(toks[0]) === 0) sc += 80;
      toks.forEach(function (t) {
        var wl = wpos(it.lab, t), wh = wl ? 0 : wpos(it.hay, t);
        sc += [0, 5, 25, 40][wl] + [0, 2, 12, 20][wh];
        if (!wl && !wh && (SYN[t] || []).some(function (a) { return it.lab.indexOf(a) >= 0; })) sc += 30;
        else if (!wl && !wh && (SYN[t] || []).some(function (a) { return it.hay.indexOf(a) >= 0; })) sc += 15;
        if (SECW[t] && SECW[t] === it.s.id) sc += 60;
        if (PREF[t] === it.f.id) sc += 40;
        if (toks.length > 1 && ACR[t] && it.acr.indexOf(t) >= 0) sc += t === toks[0] && it.base.indexOf(ACR[t]) >= 0 ? 140 : 40;
      });
      sc += (COMMON[it.f.id] || 0) + (HL ? 0 : Math.min(usage[it.s.id + '|' + it.f.id] || 0, 20) * 5) - wi(it); // lo dictado o pegado se lee siempre igual: lo más usado solo ordena el buscador (v1.2.80)
      if (toks.length === 1 && q.length <= 5) { var am = !!(ACR[q] && it.base.indexOf(ACR[q]) >= 0), im = it.ini.indexOf(q) >= 0; sc += (am ? 240 : 0) + (im ? 120 : 0) + (!am && !im && it.acr.indexOf(q) >= 0 ? 200 : 0); } // sigla exacta (LA, GAVE, LST, CU…)
      if (scopeSec && it.s.id === scopeSec) sc += 30;
      else if (cSec && it.s.id === cSec) sc += cBoost;
      if (multiEx && cEx && it.ex === cEx) sc += 70;
      return sc;
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); if (!added && prevFocus && prevFocus !== document.body && document.contains(prevFocus)) try { prevFocus.focus({ preventScroll: true }); } catch (x) { } }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(sel + 1, shown.length - 1)); scrollSel(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(sel - 1, 0)); scrollSel(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (shown[sel]) pick(shown[sel], e.shiftKey || e.ctrlKey || e.metaKey); }
    }
    function scrollSel() { var s = list.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
    inp.oninput = function () { sel = 0; draw(); };
    ov.onclick = function (e) { if (e.target === ov) close(); };
    document.addEventListener('keydown', key, true);
    ov._endo = { inp: inp, list: list, ft: ft, info: info, close: close, draw: function () { draw(); },
      resolve: function (q) { var keep = shown, r = draw(q).slice(0, 3).map(function (it) { return { it: it, pv: it.pv, sc: it._sc, label: it.act ? it.label : it.f.label, text: it.act ? '' : preview(it) }; }); shown = keep; return r; },
      preview: function (r, todo) { if (!r || r.it.act) return ''; var keep = r.it.pv; r.it.pv = r.pv; try { return preview(r.it, todo); } finally { r.it.pv = keep; } }, // el texto con los valores de r (Dictar examen)
      // redacción y conclusión enteras con los valores de r: para saber qué dato por defecto termina escrito (Dictar examen)
      texto: function (r) { var f = r.it.f, v = Object.assign(initVals(r.it.s.id, f.id), clone(r.pv && r.pv.vals || {}), { _tag: f.numbered ? '(#n)' : '' }), c = ctxOf(r.it.s, r.it.ex); return String(call(f.text, [v, h, c], f.id + '.text')) + '\n' + String(call(f.concl, [v, h, c], f.id + '.concl')); },
      apply: function (r) { if (r.it.act) { r.it.act(); return null; } var u = addFinding(r.it.s.id, r.it.f.id, true, true); applyVals(r.pv, r.it.s.id, u); return u; } };
    if (HL) { document.removeEventListener('keydown', key, true); return ov._endo; }
    document.body.appendChild(ov); draw(); if (!coarse()) inp.focus();
    document.dispatchEvent(new CustomEvent('endo:palette', { detail: ov._endo }));
  }

  // ---------- templates ----------
  function templates() { var T = lsGet(LS.tpl, []); return Array.isArray(T) ? T.filter(function (t) { return isObj(t) && isObj(t.state); }) : []; }
  function stripState(st) { var c = clone(st), zs = isObj(c._sno) ? c._sno : null, dS = c.sections.duodeno, cS = c.sections.col_datos && c.sections.col_datos.v;
    if (zs) { // «No lo exploré», «Llegué hasta…» y «Sin ileoscopia» del Modo sala son de este paciente
      if (zs.duo && dS) dS.findings = (dS.findings || []).filter(function (f) { return f.uid !== zs.duo; }); if (zs.d2 != null && dS && dS.v && dS.v.alcance === 'bulbo') dS.v.alcance = zs.d2;
      if (zs.col && cS && cS.alcance === 'incompleto') { cS.alcance = zs.col.a; cS.hasta = zs.col.h; cS.motivo = zs.col.m; } if (zs.ileo != null && cS && cS.ileo === 'No') cS.ileo = zs.ileo;
    }
    delete c._fab; delete c._rid; delete c._mapa; delete c._qc; delete c._ctx; delete c._fr; delete c._frOff; delete c._falta; delete c._cop; delete c._copx; delete c._copb; delete c._cp; delete c._cta; delete c._pgx; Object.keys(c.sections).forEach(function (k) { delete c.sections[k]._min; if (SEC[k] && SEC[k].kind === 'footer' && c.sections[k].on === false && !gusOn(footKey(SEC[k]))) delete c.sections[k].on; /* apagada por gusto del usuario, no por la plantilla */ (c.sections[k].findings || []).forEach(function (f) { delete f._tag; delete f._min; delete f._s; if (isObj(f.ask)) f.ask = Object.keys(f.ask); }); });
    // ni lo que en este paciente no se exploró
    delete c._sno; delete c._vv; delete c._r0; ['esofago', 'estomago', 'piloro'].forEach(function (k) { var s = c.sections[k], a = s && s.nx; if (!a) return; if (h.has(a.no) && h.has(s.note)) s.note = String(s.note).replace(a.no, '').replace(/\s+/g, ' ').trim(); if (h.has(a.ov) && s.ovNormal === a.ov) delete s.ovNormal; delete s.nx; });
    if (h.has(c._nxc)) { c.conclExtra = (c.conclExtra || []).filter(function (x) { return x.text !== c._nxc; }); if (isObj(c.conclNormOv) && c.conclNormOv.eda === c._nxc) delete c.conclNormOv.eda; } delete c._nxc;
    // lo escrito a mano sobre este paciente no viaja a los siguientes (al editar una plantilla sí se guarda: ahí es intencional)
    // …ni lo medido en él: horas, tiempos, dosis, Boston, calprotectina, biológico, HBI y eventos adversos (v1.2.80)
    if (!tplEdit) [['eda_datos', ['indicacion_otra', 'derivante', 'midazolam_mg', 'fentanilo_ug', 'propofol_mg', 'h_ini', 'h_fin', 'eventos', 'eventos_txt']], ['col_datos', ['indic_txt', 'derivante', 'calpro', 'calpro_f', 'tb', 'tb_otro', 'tb_dosis', 'tb_frec', 'tb_frec_otra', 'tconv', 'tconv_det', 'hbi_bien', 'hbi_dolor', 'hbi_dep', 'hbi_masa', 'hbi_comp', 'midaz', 'fenta', 'propo', 'bost_d', 'bost_t', 'bost_i', 'retiro', 'insercion', 'tacto_cm', 'ileo_cm', 'h_ini', 'h_fin', 'eventos', 'eventos_txt']]].forEach(function (x) { var sv = c.sections[x[0]] && c.sections[x[0]].v; if (sv) x[1].forEach(function (k) { if (h.has(sv[k])) sv[k] = Array.isArray(sv[k]) ? [] : ''; }); });
    return c; }
  function loadState(st, label) {
    snapshot(); var ea = estUlt; estUlt = null;
    var s = clone(st); s.exam = s.exam || state.exam;
    // presets pueden ser parciales: partir de un estado fresco
    var base = freshState(s.exam);
    var lost = 0;
    try {
      Object.keys(isObj(s.sections) ? s.sections : {}).forEach(function (k) {
        var src = s.sections[k]; if (!Object.prototype.hasOwnProperty.call(SEC, k) || !isObj(src)) return;
        (Array.isArray(src.findings) ? src.findings : []).forEach(function (fi) { if (!fi || !(FIND[fi.fid] || FIND[(FID_MIG[k] || {})[fi.fid]])) lost++; });
        base.sections[k] = Object.assign(base.sections[k] || {}, src);
        if (isObj(src.v)) base.sections[k].v = Object.assign(secDefaults(SEC[k], base.exam), src.v);
        if (SEC[k].kind === 'footer' && base.sections[k].on && !tplOpen && !gusOn(footKey(SEC[k]))) base.sections[k].on = false; // el gusto del usuario manda sobre la plantilla
      });
      ['frascos', 'conclExtra'].forEach(function (k) { if (Array.isArray(s[k])) base[k] = s[k]; });
      if (EXAMS[s.exam]) base.frascos.forEach(function (f) { if (isObj(f) && !f.ex) f.ex = s.exam; });
      ['conclHidden', 'conclOv', 'conclOrder', 'conclNormOv'].forEach(function (k) { if (isObj(s[k])) base[k] = s[k]; });
      if (s.bxOn === true || s.bxOn === false) base.bxOn = s.bxOn;
      state = ensure(base);
      if (s._fab && !tplOpen) Object.keys(state.sections).forEach(function (k) { state.sections[k].findings.forEach(supone); }); // plantilla de la app: sus valores van en lápiz; los de una plantilla propia los puso el médico
    } catch (e) { console.error('Plantilla no válida', e); state = ensure(popUndo(true)); toast('No se pudo cargar la plantilla'); renderAll(); return; }
    try { document.dispatchEvent(new CustomEvent('endo:loadstate', { detail: { label: label } })); } catch (e) { }
    renderAll(); estIni(); if (!lost && estAviso(ea, 'Plantilla cargada: ' + label)) return;
    toast('Plantilla cargada: ' + label + (lost ? ' · ' + lost + ' hallazgo' + (lost > 1 ? 's' : '') + ' ya no existe' + (lost > 1 ? 'n' : '') + ' y se omiti' + (lost > 1 ? 'eron' : 'ó') : ''));
  }
  var TPL_EX = ['eda', 'colono', 'ambos'];
  // buscador de plantillas: todas las palabras, sin tildes, en el nombre, el grupo o los sinónimos (kw)
  function tplHit(p, q) { var t = norm([p.label, p.group, p.kw].join(' ')); return norm(q).split(/\s+/).every(function (w) { return !w || t.indexOf(w) >= 0; }); }
  function openTemplates() {
    var ov = el('div', { class: 'ov' }), box = el('div', { class: 'modal' });
    var close = function () { ov.remove(); };
    ov.onclick = function (e) { if (e.target === ov) close(); };
    var draw = function () {
      box.innerHTML = '';
      box.appendChild(el('h2', { text: 'Plantillas' }));
      box.appendChild(el('div', { class: 'sub', text: 'Guarda el informe actual como plantilla (hallazgos, valores y frascos) para reutilizarlo en 1 clic. Se guardan en este navegador; usa Exportar para respaldarlas o llevarlas a otro PC.' }));
      if (window.EndoUI.primer) box.appendChild(window.EndoUI.primer.boton(close));
      var name = el('input', { type: 'text', placeholder: 'Nombre de la plantilla (ej: EDA screening normal)', style: 'flex:1' });
      var doSave = function () { var nm = name.value.trim(); if (!nm) { name.focus(); toast('Escribe un nombre para la plantilla'); return; } var T = templates(); T.unshift({ id: uid(), name: nm, exam: state.exam, date: isoDay(), state: stripState(state) }); if (lsSet(LS.tpl, T)) toast('Plantilla guardada'); draw(); };
      name.onkeydown = function (e) { if (e.key === 'Enter') doSave(); };
      box.appendChild(el('div', { class: 'row', style: 'margin-bottom:14px' }, [name, el('button', { class: 'btn primary', type: 'button', html: SVG.tpl + 'Guardar actual', onclick: doSave })]));
      var T = templates();
      box.appendChild(el('div', { class: 'muted', style: 'font-weight:700;font-size:11.5px;margin:4px 0 6px;text-transform:uppercase;letter-spacing:.06em', text: 'Mis plantillas (' + T.length + ')' }));
      if (!T.length) box.appendChild(el('div', { class: 'empty', style: 'margin-bottom:10px', text: 'Aún no tienes plantillas propias.' }));
      T.forEach(function (t, i) {
        box.appendChild(el('div', { class: 'tpl' }, [el('b', { text: t.name }), el('small', { text: (t.exam === 'ambos' ? 'EDA + Colono' : EXAMS[t.exam]) + ' · ' + (t.date || '') }),
          el('button', { class: 'btn sm primary', type: 'button', text: 'Usar', onclick: function () { close(); loadFresh(t.state, t.name); } }),
          el('button', { class: 'btn sm', type: 'button', text: 'Sobrescribir', title: 'Reemplazar con el informe actual', onclick: function () { var T2 = templates(); T2[i].state = stripState(state); T2[i].exam = state.exam; T2[i].date = isoDay(); if (lsSet(LS.tpl, T2)) toast('Plantilla actualizada'); draw(); } }),
          el('button', { class: 'btn sm danger', type: 'button', html: SVG.x, title: 'Eliminar', onclick: function (e) { var b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '¿Eliminar?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.innerHTML = SVG.x; } }, 2500); return; } var T2 = templates(); T2.splice(i, 1); lsSet(LS.tpl, T2); draw(); toast('Plantilla eliminada'); } })]));
      });
      if (R.presets.length) {
        box.appendChild(el('div', { class: 'muted', style: 'font-weight:700;font-size:11.5px;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.06em', text: 'Plantillas pre-escritas' }));
        var q = el('input', { type: 'text', class: 'tplq', placeholder: 'Buscar plantilla: pólipo, disfagia, várices…', 'aria-label': 'Buscar plantilla' }), lst = el('div', { class: 'tpllist' });
        var paint = function () {
          lst.innerHTML = ''; var last = '';
          R.presets.filter(function (p) { return tplHit(p, q.value); }).sort(function (a, b) { return TPL_EX.indexOf(a.exam) - TPL_EX.indexOf(b.exam); }).forEach(function (p) {
            var ex = p.exam === 'ambos' ? 'EDA + Colonoscopia' : EXAMS[p.exam] || '', g = ex + (p.group ? ' · ' + p.group : '');
            if (g !== last) lst.appendChild(el('div', { class: 'tplg', text: last = g }));
            lst.appendChild(el('div', { class: 'tpl' }, [el('b', { text: p.label }),
              el('button', { class: 'btn sm primary', type: 'button', text: 'Usar', onclick: function () { close(); var st = clone(p.state || {}); st.exam = p.exam; st._fab = 1; loadFresh(st, p.label); } })]));
          });
          if (!lst.firstChild) lst.appendChild(el('div', { class: 'empty', text: 'Ninguna plantilla con ese nombre.' }));
        };
        q.oninput = paint; box.appendChild(q); box.appendChild(lst); paint();
      }
      var file = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
      file.onchange = function () {
        var f = file.files[0]; if (!f) return; var rd = new FileReader();
        rd.onload = function () { try { var data = JSON.parse(rd.result, safeKeys), arr = Array.isArray(data) ? data : isObj(data) ? data.templates : null;
            // también acepta: una sola plantilla suelta, o un archivo de Respaldo completo (toma solo sus plantillas)
            if (!Array.isArray(arr) && isObj(data) && isObj(data.state) && typeof data.name === 'string') arr = [data];
            if (!Array.isArray(arr) && isObj(data) && isObj(data.datos) && typeof data.datos[LS.tpl] === 'string') { try { arr = JSON.parse(data.datos[LS.tpl]); } catch (e2) { arr = null; } }
            if (!Array.isArray(arr)) throw 0; var T2 = templates(), seen = {}, ok = 0, dup = 0; T2.forEach(function (t) { seen[t.name + '|' + JSON.stringify(t.state)] = 1; }); arr.forEach(function (t) { if (!isObj(t) || !isObj(t.state) || typeof t.name !== 'string' || !t.name.trim()) return; if (!EXAMS[t.exam] && t.exam !== 'ambos') t.exam = (EXAMS[t.state.exam] || t.state.exam === 'ambos') ? t.state.exam : 'eda'; var k = t.name + '|' + JSON.stringify(t.state); if (seen[k]) { dup++; return; } seen[k] = 1; t.id = uid(); T2.push(t); ok++; }); if (lsSet(LS.tpl, T2)) toast(ok || dup ? ok + ' plantilla' + (ok === 1 ? '' : 's') + ' importada' + (ok === 1 ? '' : 's') + (dup ? ' (' + dup + ' ya existía' + (dup === 1 ? '' : 'n') + ')' : '') : 'El archivo no trae plantillas'); draw(); } catch (e) { toast('Archivo no válido: usa un .json exportado desde Plantillas o desde Respaldo'); } file.value = ''; };
        rd.readAsText(f);
      };
      box.appendChild(el('div', { class: 'row', style: 'margin-top:16px;border-top:1px solid var(--line);padding-top:12px' }, [
        el('button', { class: 'btn', type: 'button', text: 'Exportar mis plantillas', onclick: function () { var data = JSON.stringify({ app: 'EndoInforme', version: 1, templates: templates() }, null, 1); if (window.ENDO_ARTIFACT) { try { navigator.clipboard.writeText(data).then(function () { toast('Plantillas copiadas: pégalas en un archivo .json'); }, function () { toast('No se pudo copiar'); }); } catch (e) { toast('No se pudo copiar'); } } else download('plantillas-endoinforme.json', data); } }),
        el('button', { class: 'btn', type: 'button', text: 'Importar…', onclick: function () { file.click(); } }), file,
        el('span', { class: 'sp', style: 'flex:1' }), el('button', { class: 'btn ghost', type: 'button', text: 'Cerrar', onclick: close })]));
    };
    draw(); ov.appendChild(box); document.body.appendChild(ov);
  }
  function download(name, text, type) { var a = el('a', { href: URL.createObjectURL(new Blob([text], { type: type || 'application/json' })), download: name }); document.body.appendChild(a); a.click(); a.remove(); }
  // ---------- registro anónimo de procedimientos (indicadores de calidad) ----------
  // Un registro por informe (state._rid), creado/actualizado al copiar o imprimir. NUNCA incluye nombre, RUT ni edad.
  var LS_REG = 'endoinforme.v1.registro';
  try { if (localStorage.getItem(LS_REG) === null && localStorage.getItem('endo.registro') !== null) { localStorage.setItem(LS_REG, localStorage.getItem('endo.registro')); localStorage.removeItem('endo.registro'); } } catch (e) { }
  function regList() { var a = lsGet(LS_REG, []); return Array.isArray(a) ? a.filter(isObj) : []; }
  function isoDay() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fldOf(sid, fid) { var s = SEC[sid]; return s ? (s.fields || []).filter(function (f) { return f.id === fid; })[0] : null; }
  function valTxt(f, x) {
    if (!f) return h.has(x) ? (Array.isArray(x) ? x.join(', ') : String(x)) : '';
    var lab = function (val) { var o = optsOf(f).filter(function (o) { return o.v === String(val); })[0]; return o ? o.label : String(val); };
    if (f.type === 'bool') return x === true ? 'Sí' : (x === false ? 'No' : '');
    if (Array.isArray(x)) return x.filter(h.has).map(lab).join(', ');
    return h.has(x) ? lab(x) + (f.unit && (f.type === 'num' || f.type === 'size') ? ' ' + f.unit : '') : '';
  }
  function regRecord() {
    var exs = examList(state.exam), hasE = exs.indexOf('eda') >= 0, hasC = exs.indexOf('colono') >= 0;
    var V = function (sid) { return (state.sections[sid] || {}).v || {}; };
    var vis = function (sid, fid) { var s = SEC[sid], f = fldOf(sid, fid); return !!f && showOk(f, V(sid), fieldCtx(s)); };
    var get = function (sid, fid) { return vis(sid, fid) ? V(sid)[fid] : undefined; };
    var txt = function (sid, fid) { return vis(sid, fid) ? valTxt(fldOf(sid, fid), V(sid)[fid]) : ''; };
    var r = { id: state._rid, fecha: isoDay(), examen: { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + Colonoscopia' }[state.exam] || state.exam, ex: exs.slice(), endo: String(settings.firma || '').trim() };
    try { if (window.EndoPerfil && EndoPerfil.active()) r.endoId = EndoPerfil.active().id; } catch (e) {}
    r.ver = window.ENDO_APPVER ? 'v' + window.ENDO_APPVER : String(window.ENDO_VERSION || ''); // versión de la app que generó el informe (trazabilidad; no va en el informe)
    // indicaciones
    var ind = [];
    if (hasE) { ind.push(txt('eda_datos', 'indicacion')); ind.push(String(V('eda_datos').indicacion_otra || '').trim() ? 'Otra' : ''); } // texto libre: no se guarda (puede traer nombre/RUT)
    if (hasC) { ind.push(txt('col_datos', 'indic')); ind.push(String(V('col_datos').indic_txt || '').trim() ? 'Otra' : ''); }
    r.indic = ind.filter(h.has).join('; ');
    // campos genéricos de los datos del examen (si el módulo los tiene): ASA, urgencia/UCI, horas, eventos adversos, fotos
    var GEN = { asa: /^asa$|\bASA\b/, urg: /urgen|\buci\b|^contexto|modalidad/i, hIni: /inicio/i, hFin: /t[ée]rmino|hora_?fin/i, eventos: /event|advers|complic/i, fotos: /foto/i };
    Object.keys(GEN).forEach(function (k) { r[k] = []; });
    exs.forEach(function (ex) {
      sectionsOf(ex).forEach(function (s) {
        if (s.kind !== 'header' && s.kind !== 'proc') return;
        (s.fields || []).forEach(function (f) {
          var key = f.id + ' ' + (f.label || '');
          Object.keys(GEN).forEach(function (k) {
            if (k === 'asa' ? !(GEN.asa.test(f.id) || /\bASA\b/.test(f.label || '')) : !GEN[k].test(key)) return;
            var t = txt(s.id, f.id); if (h.has(t) && r[k].indexOf(t) < 0) r[k].push(t);
          });
        });
      });
    });
    Object.keys(GEN).forEach(function (k) { r[k] = r[k].join(' / '); });
    // sedación: fármacos marcados + dosis visibles
    var sed = [];
    [['eda_datos', 'sedacion'], ['col_datos', 'premed']].forEach(function (p) {
      var s = SEC[p[0]]; if (!s || exs.indexOf(s.exam) < 0 || !vis(p[0], p[1])) return;
      var t = txt(p[0], p[1]); if (!h.has(t)) return;
      var w1 = function (x) { return norm(String(x).split(/[\s(]/)[0]); }, dose = {};
      (s.fields || []).forEach(function (f) { if (f.type === 'num' && /mg|µg|ug|mcg/.test(f.unit || '') && h.has(V(p[0])[f.id]) && showOk(f, V(p[0]), fieldCtx(s))) dose[w1(f.label)] = String(V(p[0])[f.id]).replace('.', ',') + ' ' + f.unit; });
      sed.push(t.split(', ').map(function (x) { return dose[w1(x)] ? x + ' ' + dose[w1(x)] : x; }).join(', '));
    });
    r.sed = sed.join(' / ');
    var labs = function (ex) { var L = []; sectionsOf(ex).forEach(function (s) { ((state.sections[s.id] || {}).findings || []).forEach(function (fi) { var l = (FIND[fi.fid] || {}).label; if (l && L.indexOf(l) < 0) L.push(l); }); }); return L.join('; '); };
    if (hasE) {
      r.hallEda = labs('eda');
      r.sydney = frActive().some(function (f) { return /sydney/i.test(f.sitio || ''); }) ? 'Sí' : 'No';
      r.ureasa = txt('eda_proc', 'ureasa');
    }
    r.nFr = frActive().filter(function (f) { return h.has(f.sitio); }).length;
    if (hasC) {
      var al = get('col_datos', 'alcance');
      r.alcance = txt('col_datos', 'alcance');
      r.cecal = al === 'ciego' ? 'Sí' : (al === 'incompleto' ? 'No' : (h.has(al) ? 'n/a' : ''));
      var bs = ['bost_d', 'bost_t', 'bost_i'].map(function (k) { var x = get('col_datos', k); return h.has(x) && !isNaN(+x) ? +x : ''; });
      r.bD = bs[0]; r.bT = bs[1]; r.bI = bs[2];
      if (bs.every(function (x) { return x !== ''; })) { r.bTot = bs[0] + bs[1] + bs[2]; r.bOk = r.bTot >= 6 && bs.every(function (x) { return x >= 2; }) ? 'Sí' : 'No'; } else { r.bTot = ''; r.bOk = ''; }
      var rt = get('col_datos', 'retiro'); r.retiro = h.has(rt) && !isNaN(+rt) ? +rt : '';
      r.ileo = txt('col_datos', 'ileo');
      var nP = 0, nR = 0, ad = false, sinDato = false, infr = false, rutg = false, ser = false;
      sectionsOf('colono').forEach(function (s) {
        ((state.sections[s.id] || {}).findings || []).forEach(function (fi) {
          var v = fi.v || {}, id = fi.fid, cnt = Math.max(1, parseInt(v.n, 10) || 1);
          if (id === 'col_polipo' || id === 'col_polipos_mult' || id === 'col_lst') nP += id === 'col_lst' ? 1 : cnt;
          var res = (h.has(v.reseccion) && v.reseccion !== 'no' && /asa|pinza|EMR|ESD|polipect/i.test(v.reseccion)) || (h.has(v.manejo) && v.manejo !== 'no' && /EMR|ESD|asa|resecc/i.test(v.manejo));
          if (v.ssl && (id === 'col_polipo' || id === 'col_polipos_mult')) ser = true;
          if (res) nR += (id === 'col_polipo' || id === 'col_polipos_mult') ? cnt : 1;
          if (id === 'col_lst' || id === 'col_neoplasia' || v.nice === '2' || v.nice === '3' || ['2A', '2B', '3'].indexOf(String(v.jnet)) >= 0) ad = true;
          else if ((id === 'col_polipo' || id === 'col_polipos_mult') && !h.has(v.nice) && !h.has(v.jnet)) sinDato = true; // pólipo sin NICE/JNET: no se sabe
          // misma regla de alcance que colonbase (scope): lesión, estenosis o anastomosis infranqueable = no se llegó al ciego
          if ((id === 'col_neoplasia' && v.esten === 'no pasa') || (id === 'cb_anastomosis' && v.permeable === false && s.id !== 'ileon') || (id === 'cb_estenosis' && v.paso === 'infranqueable') ||
            (id === 'eii_cu' && v.estenosis === 'infranqueable') || (id === 'eii_crohn' && v.est === 'infranqueable' && !/^(íleon|válvula)/.test(v.est_loc || ''))) infr = true;
          if (id === 'eii_rutgeerts') rutg = true;
        });
      });
      if (al === 'ciego' && rutg) r.cecal = 'n/a'; else if (al === 'ciego' && infr) r.cecal = 'No'; // (COLON-3)
      r.nPol = nP; r.nRes = nR; r.adeno = ad ? 'Sí' : (sinDato ? '' : 'No'); // sin dato: fuera del denominador de la ADR estimada
      r.serr = ser ? 'Sí' : 'No'; if (state._serrHist === 'Sí' || state._serrHist === 'No') r.serrHist = state._serrHist; // lesión serrada sésil: aspecto y, si está, histología
      if (state._adenoHist === 'Sí' || state._adenoHist === 'No') r.adenoHist = state._adenoHist; // resultado AP ingresado (patologia.js)
      r.hallCol = labs('colono');
    }
    // bitácora y tiempo de informe (features/bitacora.js): rol, tutor, procedimientos y minutos; recibe solo los valores visibles
    try {
      if (window.EndoBitacora) {
        var FS = [];
        exs.forEach(function (ex) {
          sectionsOf(ex).forEach(function (s) {
            ((state.sections[s.id] || {}).findings || []).forEach(function (fi) {
              var d = FIND[fi.fid], v = {}; if (!d || FS.some(function (x) { return x.uid === fi.uid; })) return;
              (d.fields || []).forEach(function (f) { if (h.has((fi.v || {})[f.id]) && showOk(f, fi.v, fieldCtx(s, ex, fi))) v[f.id] = fi.v[f.id]; });
              FS.push({ uid: fi.uid, fid: fi.fid, v: v });
            });
          });
        });
        EndoBitacora.extend(r, FS);
      }
    } catch (e) { console.error('Bitácora', e); }
    return r;
  }
  function logReg(part) {
    try {
      if (!state || $('#home:not(.out)')) return;
      if (!state._rid) state._rid = uid() + uid(); var fi0 = estFirma(state); if (part) { state._copb = isObj(state._copb) ? state._copb : {}; state._copb[part] = fi0; } // copiar solo la conclusión no es haber copiado el informe
      if (!part || (state._copb.body === fi0 && state._copb.concl === fi0)) { state._cop = fi0; state._copx = estExtra(); }
      var r = regRecord(), L = regList(), i = -1;
      L.forEach(function (x, j) { if (x.id === r.id) i = j; });
      if (i >= 0) { r.fecha = L[i].fecha || r.fecha; if (!r.adenoHist && L[i].adenoHist) r.adenoHist = L[i].adenoHist; if (!r.serrHist && L[i].serrHist) r.serrHist = L[i].serrHist; L[i] = r; } else L.push(r);
      if (L.length > 5000) L = L.slice(-5000);
      lsSet(LS_REG, L); save();
      try { document.dispatchEvent(new CustomEvent('endo:registrado', { detail: { id: r.id } })); } catch (e) { } // previo.js: historial cifrado (si está activado)
    } catch (e) { console.error('Registro', e); }
  }
  var REG_COLS = [['fecha', 'Fecha'], ['examen', 'Examen'], ['indic', 'Indicaciones'], ['endo', 'Endoscopista'], ['urg', 'Urgencia / UCI'], ['asa', 'ASA'], ['hIni', 'Hora inicio'], ['hFin', 'Hora término'],
    ['sed', 'Sedación'], ['hallEda', 'Hallazgos EDA'], ['sydney', 'Biopsias Sydney'], ['ureasa', 'Test de ureasa'], ['nFr', 'N° frascos'],
    ['cecal', 'Intubación cecal'], ['alcance', 'Alcance'], ['bD', 'Boston derecho'], ['bT', 'Boston transverso'], ['bI', 'Boston izquierdo'], ['bTot', 'Boston total'], ['bOk', 'Preparación adecuada'],
    ['retiro', 'Tiempo de retiro (min)'], ['ileo', 'Ileoscopia'], ['nPol', 'N° pólipos'], ['nRes', 'N° lesiones resecadas'], ['adeno', 'Adenoma sospechado (NICE 2 / JNET 2A-3 / LST)'], ['serr', 'Lesión serrada sésil sospechada'], ['hallCol', 'Hallazgos colonoscopia'],
    ['fotos', 'N° fotos'], ['eventos', 'Eventos adversos'], ['rolTxt', 'Rol'], ['tutor', 'Tutor'], ['procTxt', 'Procedimientos'], ['tInf', 'Tiempo de informe (min)'], ['ver', 'Versión app']];
  function regCSV(sep) {
    var cell = function (x) {
      var t = x == null ? '' : (typeof x === 'number' ? String(x).replace('.', ',') : String(x));
      if (typeof x !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; // que Excel no lo lea como fórmula
      return /[";\n\r\t]/.test(t) || (sep !== ';' && t.indexOf(sep) >= 0) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    var rows = [REG_COLS.map(function (c) { return cell(c[1]); }).join(sep)];
    regList().forEach(function (r) { rows.push(REG_COLS.map(function (c) { return cell(r[c[0]]); }).join(sep)); });
    return rows.join('\r\n');
  }
  function regStats() {
    var L = regList().filter(function (r) { return r.rol !== 'obs'; }), C = L.filter(function (r) { return (r.ex || []).indexOf('colono') >= 0; });
    var cec = C.filter(function (r) { return r.cecal === 'Sí' || r.cecal === 'No'; }), rt = C.filter(function (r) { return typeof r.retiro === 'number' && r.retiro > 0; });
    var pct = function (a, b) { return b ? Math.round(100 * a / b) + '%' : '—'; };
    return {
      n: L.length, nC: C.length, nE: L.filter(function (r) { return (r.ex || []).indexOf('eda') >= 0; }).length,
      cecal: pct(cec.filter(function (r) { return r.cecal === 'Sí'; }).length, cec.length),
      retiro: rt.length ? (rt.reduce(function (a, r) { return a + r.retiro; }, 0) / rt.length).toFixed(1).replace('.', ',') + ' min' : '—',
      pdr: pct(C.filter(function (r) { return r.nPol > 0; }).length, C.length),
      adr: pct(C.filter(function (r) { return r.adeno === 'Sí'; }).length, C.filter(function (r) { return r.adeno === 'Sí' || r.adeno === 'No'; }).length)
    };
  }
  function regPanel() {
    var wrap = el('div', { class: 'regp' });
    var draw = function () {
      wrap.innerHTML = '';
      var S = regStats();
      wrap.appendChild(el('div', { class: 'regh' }, [el('b', { text: 'Datos guardados' }), el('span', { class: 'muted', text: S.n + ' procedimiento' + (S.n === 1 ? '' : 's') + (S.n ? ' (' + S.nE + ' EDA · ' + S.nC + ' colonoscopia' + (S.nC === 1 ? '' : 's') + ')' : '') })]));
      wrap.appendChild(el('div', { class: 'muted regn', text: 'Anónimo: se guarda en este navegador al copiar o imprimir un informe. No incluye nombre, RUT ni edad del paciente.' }));
      var del = el('button', { class: 'btn sm danger', type: 'button', text: 'Borrar registro', disabled: S.n ? null : true, onclick: function () {
        if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = '¿Borrar ' + S.n + ' registro' + (S.n === 1 ? '' : 's') + '? Clic de nuevo'; setTimeout(function () { if (del.isConnected) { delete del.dataset.sure; del.textContent = 'Borrar registro'; } }, 3000); return; }
        lsSet(LS_REG, []); toast('Registro borrado'); draw();
      } });
      wrap.appendChild(el('div', { class: 'row', style: 'margin-top:8px' }, [
        el('button', { class: 'btn sm', type: 'button', text: 'Exportar a Excel (CSV)', disabled: S.n ? null : true, onclick: function () {
          var name = 'registro-endoinforme-' + isoDay() + '.csv';
          if (window.ENDO_ARTIFACT) { try { navigator.clipboard.writeText(regCSV('\t')).then(function () { toast('Registro copiado: pégalo en Excel'); }, function () { toast('No se pudo copiar'); }); } catch (e) { toast('No se pudo copiar'); } return; }
          download(name, '﻿' + regCSV(';'), 'text/csv;charset=utf-8'); toast('Exportado: ' + name);
        } }), del]));
    };
    draw();
    return wrap;
  }

  // Salir (v1.2.20, Lucho): guarda y bloquea la app con la pantalla de clave; para volver se pide la clave
  function salir() {
    try { flushSave(); if (state && state._rid && regList().some(function (r) { return r.id === state._rid; })) { localStorage.removeItem(LS.draft); localStorage.removeItem(LS.draft + 'T'); } } catch (e) { } // ya copiado/impreso: no queda en el equipo
    try { if (window.EndoDisco) window.EndoDisco.save(); } catch (e) { }
    if (window.EndoNube && window.EndoNube.visita && window.EndoNube.visita()) { window.EndoNube.salir(); return; } // box compartido: salir cierra la sesión y no deja nada
    var A = window.EndoUI && window.EndoUI.acceso;
    if (A && typeof A.lock === 'function') { A.lock(); return; }
    toast('No hay clave configurada para bloquear');
  }
  // grupo: 'usr' | 'inf' | 'num' | 'eq' (pestaña con que se abre; features/ajustes-grupos.js)
  function openSettings(grupo) {
    var ov = el('div', { class: 'ov' }), box = el('div', { class: 'modal' }), close = function () { ov.remove(); };
    if (typeof grupo === 'string') box.dataset.abrir = grupo;
    ov.onclick = function (e) { if (e.target === ov) close(); };
    box.appendChild(el('h2', { text: 'Ajustes' }));
    box.appendChild(el('div', { class: 'sub', text: 'Se guardan en este navegador.' }));
    var firma = el('input', { type: 'text', value: settings.firma, placeholder: 'Ej: Dr. Nombre Apellido — Gastroenterología', style: 'width:100%' });
    firma.oninput = function () { settings.firma = firma.value; lsSet(LS.set, settings); refresh(); };
    box.appendChild(el('div', { class: 'fld', style: 'margin-bottom:12px' }, [el('label', { text: 'Firma al final del informe (opcional)' }), firma]));
    var inst = el('input', { type: 'text', value: settings.inst || '', placeholder: 'Ej: Unidad de Endoscopia — Hospital …', style: 'width:100%' });
    inst.oninput = function () { settings.inst = inst.value; lsSet(LS.set, settings); renderMemb(); };
    var inst2 = el('input', { type: 'text', value: settings.inst2 || '', placeholder: 'Ej: Servicio de Gastroenterología · dirección o teléfono', style: 'width:100%' });
    inst2.oninput = function () { settings.inst2 = inst2.value; lsSet(LS.set, settings); renderMemb(); };
    var lz = el('div', { class: 'logozone', tabindex: '0', role: 'button', 'aria-label': 'Subir logo de la institución' });
    var drawLZ = function () {
      lz.innerHTML = '';
      if (settings.logo) { lz.appendChild(el('img', { src: settings.logo, alt: 'Logo actual' })); lz.appendChild(el('div', { class: 'lzt', html: '<b>Logo de tu institución</b><small>Clic o arrastra otra imagen para cambiarlo</small>' })); lz.appendChild(el('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', onclick: function (e) { e.stopPropagation(); delete settings.logo; lsSet(LS.set, settings); renderMemb(); drawLZ(); toast('Logo quitado'); } })); }
      else lz.appendChild(el('div', { class: 'lzt', html: '<span class="lzplus">+</span><b>Subir logo de tu institución</b><small>PNG, JPG o SVG · clic o arrastra la imagen aquí · aparece en el membrete y al imprimir</small>' }));
    };
    lz.onclick = function () { pickLogo(drawLZ); };
    lz.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickLogo(drawLZ); } };
    lz.ondragover = function (e) { e.preventDefault(); lz.classList.add('drag'); };
    lz.ondragleave = function () { lz.classList.remove('drag'); };
    lz.ondrop = function (e) { e.preventDefault(); lz.classList.remove('drag'); loadLogo(e.dataTransfer.files[0], drawLZ); };
    drawLZ();
    box.appendChild(el('div', { class: 'fld', style: 'margin-bottom:12px' }, [el('label', { text: 'Membrete: institución / unidad' }), inst, inst2, lz]));
    box.appendChild(el('button', { class: 'btn sm ghost', type: 'button', style: 'margin:6px 0', text: 'Ver el tutorial de nuevo', onclick: function () { settings.noTour = false; lsSet(LS.set, settings); var o = $('.ov'); if (o) o.remove(); maybeTour(true); } }));
    var tgs = [], gp = gusPanel();
    var onGus = function () { if (!box.isConnected) { document.removeEventListener('endo:gustos', onGus); return; } tgs.forEach(function (x) { x[0].classList.toggle('on', !!settings[x[1]]); }); gp._draw(); };
    document.addEventListener('endo:gustos', onGus);
    [['conclNum', 'Numerar las líneas de la conclusión'], ['titles', 'Incluir título del examen en el texto copiado'], ['altaDefault', 'Incluir indicaciones al alta por defecto en informes nuevos'], ['rich', 'Copiar con formato (títulos en negrita al pegar en Word) además de texto plano'], ['confirmCopy', 'Pedir confirmación antes de copiar si hay datos sin confirmar']].forEach(function (o) {
      var tg = el('span', { class: 'tgl' + (settings[o[0]] ? ' on' : ''), style: 'display:flex;margin:8px 0' }, [el('i'), el('span', { text: o[1] })]);
      tg.onclick = function () { settings[o[0]] = !settings[o[0]]; tg.classList.toggle('on', settings[o[0]]); lsSet(LS.set, settings); refresh(); document.dispatchEvent(new CustomEvent('endo:gustos')); };
      tgs.push([tg, o[0]]); box.appendChild(tg);
    });
    box.appendChild(gp);
    box.appendChild(el('div', { class: 'row', style: 'margin-top:14px;justify-content:flex-end' }, [el('button', { class: 'btn primary', type: 'button', text: 'Listo', onclick: close })]));
    try { document.dispatchEvent(new CustomEvent('endo:settings', { detail: { box: box } })); } catch (e) { }
    ov.appendChild(box); document.body.appendChild(ov);
  }

  // ---------- navegación ----------
  function collapseFind(card) {
    var u = card.id.slice(2), L = liveEls[u]; if (!L) return;
    L.fi._min = true; card.classList.add('min'); save();
    var b = card.querySelector('.fh'); if (document.activeElement) document.activeElement.blur();
    if (b) { b.setAttribute('tabindex', '-1'); try { b.focus({ preventScroll: true }); } catch (x) { } }
  }
  function jumpSection(d) {
    var secs = Array.prototype.slice.call(document.querySelectorAll('#ed .sec')); if (!secs.length) return;
    var ae = document.activeElement, cur = -1, inSec = ae && ae.closest ? ae.closest('#ed .sec') : null;
    if (inSec) cur = secs.indexOf(inSec);
    else { var y = 100; secs.forEach(function (s, i) { if (s.getBoundingClientRect().top <= y + 4) cur = i; }); }
    var nx = Math.max(0, Math.min(secs.length - 1, cur + d)); if (cur < 0 && d < 0) nx = 0;
    goSection(secs[nx]);
  }
  // móvil en la pestaña Informe: ir a un campo o hallazgo pasa antes a Editar (si no, no se ve)
  function toEd() { if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches && document.body.classList.contains('m-pv')) mview('ed'); }
  function goField(secId, fid, fu) {
    if (fid === 'conclNormOv') { toEd(); var cb = document.querySelector('.hue-concl'); if (cb) { cb.scrollIntoView({ behavior: 'smooth', block: 'center' }); var ci = cb.querySelector('input,button'); if (ci) try { ci.focus({ preventScroll: true }); } catch (e) { } } return; }
    var c = document.getElementById('sec-' + secId); if (!c) return;
    toEd();
    if (state.sections[secId]) state.sections[secId]._min = false; c.classList.remove('collapsed');
    var fc = fu && document.getElementById('f-' + fu); if (fc) fc.classList.remove('min'); // aviso de un hallazgo: su tarjeta
    var b = (fc || c).querySelector('.fld[data-f="' + fid + '"]'); if (!b) return goSection(fc || c);
    var d = b.closest('details'); if (d) d.open = true;
    b.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var x = b.querySelector('input:not([type=hidden]),textarea,select') || b.querySelector('.chip.on,.chip,button'); if (x) try { x.focus({ preventScroll: true }); } catch (e) { }
    b.style.transition = 'box-shadow .3s'; b.style.boxShadow = '0 0 0 2px var(--accent)'; b.style.borderRadius = '8px'; setTimeout(function () { b.style.boxShadow = ''; }, 1200);
  }
  function goSection(t) {
    if (!t) return;
    toEd();
    if (t.classList.contains('collapsed')) { var sid = t.id.replace('sec-', ''); if (state.sections[sid]) state.sections[sid]._min = false; t.classList.remove('collapsed'); }
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var f = t.querySelector('.hd button'); if (f) try { f.focus({ preventScroll: true }); } catch (x) { }
    t.style.transition = 'box-shadow .3s'; t.style.boxShadow = '0 0 0 2px var(--accent)'; setTimeout(function () { t.style.boxShadow = ''; }, 900);
  }
  function goFinding(u) {
    var e = document.getElementById('f-' + u); if (!e) return false;
    toEd();
    var sec = e.closest('.sec'); if (sec && sec.classList.contains('collapsed')) { var sid = sec.id.replace('sec-', ''); if (state.sections[sid]) state.sections[sid]._min = false; sec.classList.remove('collapsed'); }
    flashFind(u, false); return true;
  }
  function paperClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    var mr = t.closest('[data-mr]'); if (mr) { e.preventDefault(); if (mr.getAttribute('data-mr') === 'print') printMed(); else copy('med', mr); return; }
    if (window.getSelection && String(window.getSelection()).length > 2) return; // está seleccionando texto
    var tr = t.closest('.tagref');
    if (tr) {
      var tg = '(#' + tr.getAttribute('data-n') + ')';
      var hit = null; Object.keys(state.sections).forEach(function (k) { state.sections[k].findings.forEach(function (fi) { if (fi._tag === tg) hit = fi; }); });
      if (hit && goFinding(hit.uid)) return;
    }
    var k = t.closest('[data-k]');
    if (k) { var key = k.getAttribute('data-k'); if (goFinding(key)) return; var sid = key.split(':')[0]; return goSection(document.getElementById('sec-' + (SEC[sid] ? sid : 'concl'))); }
    var p = t.closest('[data-s]'); if (p) return goSection(document.getElementById('sec-' + p.getAttribute('data-s')));
    var g = t.closest('[data-go]');
    if (g) { var v = g.getAttribute('data-go'); if (v === 'frascos') return goSection($('#sec-frascos')); var hs = sectionsOf(v).filter(function (s) { return s.kind === 'header'; })[0]; if (hs) goSection(document.getElementById('sec-' + hs.id)); }
  }

  // ---------- toast ----------
  var tT; function toast(msg, ms, act) {
    var mm = window.matchMedia || function () { return {}; }, q = $('#qual'), r = q && !mm('(max-width: 820px)').matches && !$('.ov') && !$('#home:not(.out)') && q.offsetParent ? q.getBoundingClientRect() : null;
    if (mm('(hover: none) and (pointer: coarse)').matches) msg = String(msg).replace(/Ctrl\+Z/g, '↶'); // en el teléfono no hay teclado: el botón de deshacer
    var t = $('#toast'); t.textContent = msg; t.classList.toggle('act', !!act);
    t.style.bottom = r && r.top > 200 && r.top < window.innerHeight - 24 ? Math.round(window.innerHeight - r.top + 10) + 'px' : ''; // sin tapar «Confirmar N datos»
    if (act) t.appendChild(el('button', { type: 'button', class: 'tbtn', text: act.label, onclick: function () { t.classList.remove('show'); act.fn(); } }));
    t.classList.add('show'); clearTimeout(tT); tT = setTimeout(function () { t.classList.remove('show'); }, ms || 1800);
  }
  // Aviso antes de copiar / imprimir con textos editados que quedaron desactualizados
  function staleMsg(st) { return st.slice(0, 3).map(function (x) { return x.label; }).join(', ') + (st.length > 3 ? '…' : ''); }
  function goStale(st) { if (st[0]) goFinding(st[0].fi.uid); if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) mview('ed'); }
  // Antes de copiar / imprimir: datos de calidad sin confirmar y textos editados desactualizados (un solo aviso)
  // Solo avisa si hay algo que realmente falta (vacío / indicación) o texto editado desactualizado;
  // lo "por confirmar" (valores asumidos) no detiene la copia. Una vez confirmado el aviso para este informe,
  // no se repite salvo que aparezca algo nuevo que falte.
  var guardAck = { rid: null, keys: {} };
  function guardKeys(kind) {
    var on = settings.confirmCopy !== false, ks = [];
    if (on && kind !== 'part') qualityPending().forEach(function (x) { if (x.empty) ks.push('q:' + qwKey(x)); });
    if (on) noCalza().forEach(function (x) { ks.push('c:' + x.k); });
    if (on || kind === 'print') staleFinds().forEach(function (x) { ks.push('s:' + x.fi.uid + ':' + x.fi._at + '\n' + x.fi._ac); });
    return ks;
  }
  function noCalza() { return window.EndoCoherencia ? EndoCoherencia.items() : []; } // contradicciones del propio informe (features/coherencia.js)
  function goCoh(x) { if (x.uid) goFinding(x.uid); else if (x.id) goSection(document.getElementById(x.id)); else goField(x.sec, x.fid); }
  // lo que falta para copiar: datos vacíos + ureasa y biopsias sin responder (lo cuenta el botón y lo pregunta el panel)
  function faltaL() { return qualityPending().filter(function (x) { return x.empty && !(x.sec === 'eda_proc' && x.fid === 'ureasa'); }); }
  function guardNeeded(kind) {
    var ks = guardKeys(kind); if (!ks.length) return false;
    if (guardAck.rid !== state._rid) return true;
    return ks.some(function (k) { return !guardAck.keys[k]; });
  }
  function guardAckNow(kind) {
    if (guardAck.rid !== state._rid) guardAck = { rid: state._rid, keys: {} };
    guardKeys(kind).forEach(function (k) { guardAck.keys[k] = 1; });
  }
  // ureasa y biopsias: no se copia ni imprime sin confirmarlas (Lucho, v1.2.32)
  function dcMark(k, no) { state._qc = state._qc || {}; state._qc['dc|' + k] = no ? 'no' : 1; save(); }
  function hayFr() { return frOn() && state.frascos.some(function (f) { return h.has(f.sitio); }); }
  function dcPending() {
    var q = state._qc || {}, out = [], eda = examList(state.exam).indexOf('eda') >= 0 && state.sections.eda_proc;
    if (eda && !q['eda_proc|ureasa'] && !q['dc|ureasa']) out.push('ureasa');
    if (!q['dc|bx'] || (q['dc|bx'] === 'no' && hayFr())) out.push('bx'); // se dijo «No» y después aparecieron frascos: se vuelve a preguntar
    return out;
  }
  // Una sola ventana antes de copiar o imprimir: ureasa y biopsias (Lucho, v1.2.32), lo que falta por llenar, los textos
  // desactualizados y, al imprimir, la hoja para el médico. Si no hay nada que preguntar, no aparece.
  function preNeeded(kind) { return dcPending().length > 0 || guardNeeded(kind) || (kind === 'print' && !!(lastModel && lastModel.medrec)); }
  // Un solo trazo (v1.2.80): cada dato que falta es una fila que se responde aquí mismo, con la hoja a la vista. features/trazo.js
  // pone el gesto (bajar sin levantar), el criterio de lo que se toca y dónde se abre el panel. opt.llenar = «Llenar N datos».
  function campoDe(x) {
    var s = SEC[x.sec], ss = s && state.sections[x.sec]; if (!ss) return null;
    var fi = x.uid ? ss.findings.filter(function (y) { return y.uid === x.uid; })[0] : null; if (x.uid && !fi) return null;
    var f = ((fi ? FIND[fi.fid] : s).fields || []).filter(function (y) { return y.id === x.fid; })[0];
    return f && !f.spawn && f.type !== 'eiipanel' && /^(chips|loc|locs|multi|select|bool|num|size|text)$/.test(f.type || 'text') ? { f: f, fi: fi, v: fi ? fi.v : ss.v } : null;
  }
  function openPre(kind, go, opt) {
    if ($('.ov.guardov')) return; opt = opt || {};
    var isP = kind === 'print', verb = isP ? 'imprimir' : 'copiar', Verb = isP ? 'Imprimir' : 'Copiar', pend = dcPending(), done = {}, avisos = !!opt.llenar || guardNeeded(kind);
    var on = settings.confirmCopy !== false, pq = avisos && on && kind !== 'part' ? qualityPending().filter(function (x) { return !(x.sec === 'eda_proc' && x.fid === 'ureasa'); }) : [], st = avisos ? staleFinds() : [], nc = avisos && on ? noCalza() : [];
    var falt = pq.filter(function (x) { return x.empty; }), def = pq.filter(function (x) { return !x.empty; }), F = [], sucio = false, ult = null, enlaces = null, h2 = null, hayF = falt.length > 0;
    var hoja = isP && !!(lastModel && lastModel.medrec), ck = null, gone = false;
    var ov = el('div', { class: 'ov guardov' + (pend.length ? ' dcov' : '') });
    var antes = document.activeElement;
    var close = function () { var in1 = ov.contains(document.activeElement) || document.activeElement === document.body; if (T && T.cierra) T.cierra(); if (sucio) { sucio = false; renderAll(); } ov.remove(); document.removeEventListener('keydown', onK, true); if (in1 && antes && antes.isConnected && antes !== document.body) try { antes.focus({ preventScroll: true }); } catch (e) { } };
    var mob = function () { if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) mview('ed'); };
    var T = window.EndoUI.trazo, goQ = function (x) { close(); mob(); goField(x.sec, x.fid, x.uid); };
    var listo = function () { return pend.every(function (k) { return done[k]; }); };
    var goC = function (x) { close(); mob(); goCoh(x); };
    var review = function () {
      if (nc[0]) return goC(nc[0]);
      if (falt[0]) return goQ(falt[0]);
      if (st.length) { close(); return goStale(st); }
      if (def[0] && !pend.length) return goQ(def[0]);
      close();
    };
    var run = function () {
      if (gone || !listo()) return; gone = true; close(); guardAckNow(kind);
      go({ avisos: avisos, hoja: !!(ck && ck.checked) });
    };
    var lc = function (x) { return x.label.charAt(0).toLowerCase() + x.label.slice(1); };
    var bGo = el('button', { class: 'btn primary', type: 'button', onclick: run });
    var rotulo = function () { var n = falt.length, t = n ? Verb + ' sin ' + (n > 2 ? n + ' datos' : falt.map(lc).join(' ni ')) : st.length || nc.length ? Verb + ' igual' : hayF ? Verb + ' informe' : Verb; bGo.textContent = t; bGo.title = t + ' (Enter)';
      if (!h2 || !hayF) return; n += pend.filter(function (k) { return !done[k]; }).length; h2.textContent = n ? (n === 1 ? 'Falta 1 dato' : 'Faltan ' + n + ' datos') : 'No falta nada'; };
    // con teclado: 1, 2 o 3 responden la fila en turno; Tab no se sale del aviso (v1.2.79)
    var turno = function () { var q = null; Array.prototype.forEach.call(ov.querySelectorAll('.dcrow'), function (x) { var t = !q && !done[x._k]; if (t) q = x; x.classList.toggle('turno', t); x.classList.toggle('ok', !!done[x._k]); }); numera(q); return q; };
    var opsDe = function (r) { return Array.prototype.filter.call(r.querySelectorAll('.chip:not(.chipmore)'), function (c) { return c.style.display !== 'none'; }); };
    var numera = function (r) { if (r) opsDe(r).forEach(function (c, i) { if (i < 9) c.setAttribute('data-k', i + 1); else c.removeAttribute('data-k'); }); };
    var upd = function () {
      bGo.disabled = !listo(); rotulo(); var q = turno(); if (bGo.disabled) return; ov.classList.remove('dcov');
      if (!q || !F.length) setTimeout(function () { var a = document.activeElement; if (a && ov.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return; try { bGo.focus({ preventScroll: true }); } catch (e) { } }, 0);
      // respondida la última fila y sin nada más que mostrar, sigue solo (ahorra un clic; UX-7)
      if (!opt.llenar && (pend.length || F.length) && !falt.length && !st.length && !nc.length && !hoja && !(ult && /^(multi|locs|num|size|text)$/.test(ult.type || 'text'))) setTimeout(function () { if (ov.isConnected && !falt.length && !(T && T.ocupado())) run(); }, F.length ? 420 : 250);
    };
    // una fila por dato que falta; Boston son tres (derecho, transverso e izquierdo) con una sola clave: el pendiente cambia de campo al ir respondiendo
    var gk = function (x) { return x.bost ? x.sec + '|bost' : qwKey(x); };
    var filaDe = function (x) {
      var c = campoDe(x); if (!c) return null;
      var B3 = x.bost ? ['bost_d', 'bost_t', 'bost_i'].filter(function (id) { var z = campoDe({ sec: x.sec, fid: id }); return z && showOk(z.f, z.v, ctxOf(SEC[x.sec], SEC[x.sec].exam === 'both' ? (state.exam === 'colono' ? 'colono' : 'eda') : SEC[x.sec].exam)); }) : null; // solo los segmentos explorados
      return (B3 || [x.fid]).map(function (fid) {
        var y = x.bost ? { sec: x.sec, fid: fid } : x, cc = x.bost ? campoDe(y) : c, k = 'q:' + (x.bost ? x.sec + '|' + fid : gk(x)), r = el('div', { class: 'dcrow dcf' + (/^(multi|locs)$/.test(cc.f.type) ? ' dcm2' : '') }); r._k = k; r._x = x;
        r.appendChild(el('a', { class: 'dcl', href: '#', text: x.bost ? 'Boston · ' + { bost_d: 'derecho', bost_t: 'transverso', bost_i: 'izquierdo' }[fid] : T && window.EndoUI.preguntan ? window.EndoUI.preguntan.voz(x) || x.label : x.label, title: 'Ir a este dato en el editor', onclick: function (e) { e.preventDefault(); goQ(x); } }));
        var host = el('div', { class: 'dcv' }), hay = function () { var z = cc.v[fid]; return cc.f.type === 'bool' ? !!done[k] : h.has(z) && (!Array.isArray(z) || z.length > 0); };
        var tras = function (f) { ult = f; sucio = true; if (hay()) done[k] = true; else delete done[k]; refresh(); remira(); upd(); if (T && T.ve) T.ve(x, cc.fi); };
        if (cc.f.type === 'bool') ['Sí', 'No'].forEach(function (t, i) { host.appendChild(el('button', { class: 'chip', type: 'button', text: t, onclick: function (e) { snapshot(); Array.prototype.forEach.call(host.children, function (z) { z.classList.toggle('on', z === e.currentTarget); }); cc.v[fid] = !i; if (cc.fi) dicho(cc.fi, fid); done[k] = true; tras(cc.f); } })); });
        else unCampo(host, x.sec, cc.fi, fid, tras);
        if (hay()) done[k] = true; r.appendChild(host); var cw = host.querySelector('.chips'), oc = cw && optsOrLocs(cc.f, SEC[x.sec].locations); if (oc && oc.length > 7) cw._usos = function () { var u = {}; topOpts(x.sec, cc.f, oc).forEach(function (z, i, L) { u[z] = L.length - i; }); return u; }; return r;
      });
    };
    // responder un dato puede pedir otro (Forrest → terapia) o dejar de pedirlo
    var remira = function () {
      if (!avisos || !on || kind === 'part') return; falt = faltaL(); var vivas = {}; falt.forEach(function (x) { vivas[gk(x)] = 1; });
      F.filter(function (g) { return !vivas[g.k] && !g.r.some(function (r) { return done[r._k]; }); }).forEach(function (g) { g.r.forEach(function (r) { r.remove(); }); F.splice(F.indexOf(g), 1); });
      falt.forEach(function (x) { var k = gk(x), g = F.filter(function (y) { return y.k === k; })[0]; if (g) { if (!x.bost) g.r.forEach(function (r) { delete done[r._k]; }); return; } nuevaFila(x, true); });
      pintaEnl();
    };
    var cajaF = el('div', { class: 'gq falt' + (T ? ' filas' : '') }), nuevaFila = function (x, nace) { var L = filaDe(x); if (!L || !L.length) return; F.push({ k: gk(x), r: L }); L.forEach(function (r) { if (nace) r.classList.add('nace'); cajaF.insertBefore(r, enlaces); }); };
    var pintaEnl = function () { // lo que no se puede responder en una fila sigue siendo un enlace a su tarjeta
      var L = falt.filter(function (x) { return !F.some(function (g) { return g.k === gk(x); }); }); enlaces.innerHTML = ''; enlaces.style.display = L.length ? '' : 'none';
      L.forEach(function (x, i) { if (i) enlaces.appendChild(document.createTextNode(', ')); enlaces.appendChild(el('a', { href: '#', text: x.label, title: 'Ir a este dato', onclick: function (e) { e.preventDefault(); goQ(x); } })); });
    };
    var row = function (k, label, opts) {
      var r = el('div', { class: 'dcrow' }, [el('b', { text: label })]);
      r._k = k;
      opts.forEach(function (o, i) {
        var b = el('button', { class: 'chip' + (o.on ? ' cur' : ''), type: 'button', 'data-k': i + 1, text: o.label, title: o.on ? 'Valor actual: clic para confirmarlo' : '', onclick: function () {
          if (o.duda && !b._ok) { b._ok = 1; r.appendChild(el('div', { class: 'gsm', style: 'flex:1 1 100%;color:var(--warn)', text: o.duda })); return; }
          Array.prototype.forEach.call(r.querySelectorAll('.chip'), function (x) { x.classList.remove('on'); }); b.classList.add('on');
          o.fn(); done[k] = true; dcMark(k, o.no); upd();
        } });
        r.appendChild(b);
      });
      return r;
    };
    var ep = state.sections.eda_proc, u = ep && ep.v.ureasa, nf = state.frascos.filter(function (f) { return h.has(f.sitio); }).length, bxNow = frOn() && nf > 0;
    var setU = function (v) { return function () { snapshot(); ep.v.ureasa = v; state._qc = state._qc || {}; state._qc['eda_proc|ureasa'] = 1; save(); ult = null; sucio = true; refresh(); remira(); }; };
    var rows = [];
    if (pend.indexOf('ureasa') >= 0) rows.push(row('ureasa', 'Test de ureasa:', [
      { label: 'Positivo', on: u === 'pos', fn: setU('pos') }, { label: 'Negativo', on: u === 'neg', fn: setU('neg') }, { label: 'No realizado', on: u === 'no' || !u, fn: setU('no') }]));
    if (pend.indexOf('bx') >= 0) rows.push(row('bx', 'Biopsias o piezas a histología:', [
      { label: nf ? 'Sí (' + nf + (nf === 1 ? ' frasco)' : ' frascos)') : 'Sí, se tomaron', on: bxNow, fn: function () {
        ult = null; if (nf) { if (!frOn()) { snapshot(); state.bxOn = true; sucio = true; refresh(); } return; }
        // sin frascos: se activan las biopsias y se va a completarlos; el informe se copia después
        gone = true; snapshot(); state.bxOn = true; renderAll(); close(); var c = $('#sec-frascos'); if (c) scrollNear(c);
        toast('Agrega los frascos y vuelve a ' + verb, 3500);
      } },
      { label: 'No', no: true, on: !bxNow, duda: /se recuperan? (?:la|las|todas las|\d+)? ?piezas?|se recupera parcialmente/i.test(toText(build())) ? 'El informe dice que se recuperó una pieza para estudio histológico. Si de verdad no va a histología, toca «No» otra vez.' : '', fn: function () { snapshot(); state.bxOn = false; ult = null; sucio = true; refresh(); } }]));
    enlaces = el('div', { class: 'dcx' }); cajaF.appendChild(el('b', { text: '⚠ Falta por llenar: ' })); cajaF.appendChild(enlaces); falt.forEach(function (x) { nuevaFila(x); }); pintaEnl();
    var grp = function (cls, title, items, fn) {
      if (!items.length) return null;
      return el('div', { class: 'gq ' + cls }, [el('b', { text: title }), el('span', {}, items.map(function (x, i) {
        return el('span', {}, [i ? ', ' : '', el('a', { href: '#', text: x.label, title: 'Ir a este dato', onclick: function (e) { e.preventDefault(); fn(x); } })]);
      }))]);
    };
    if (hoja) { ck = el('input', { type: 'checkbox' }); ck.checked = settings.hojaPrint !== false; ck.onchange = function () { settings.hojaPrint = ck.checked; lsSet(LS.set, settings); }; }
    var hayAviso = falt.length || st.length || nc.length;
    ov.onclick = function (e) { if (e.target === ov) close(); };
    ov.appendChild(el('div', { class: 'modal guardm dcm', role: 'alertdialog', 'aria-modal': 'true', tabindex: '-1', 'aria-label': 'Antes de ' + verb }, [
      h2 = el('h2', { text: 'Antes de ' + verb }),
      F.length && T ? el('div', { class: 'sub dclee', 'aria-live': 'polite', text: T.guia() }) : pend.length ? el('div', { class: 'sub', text: 'Confirma con un clic:' }) : hayAviso ? el('div', { class: 'sub', text: 'Revisa estos datos del informe (clic en uno para ir a él):' }) : null].concat(hayF ? [cajaF] : [], rows, [
      nc.length ? el('div', { class: 'gq coh' }, [el('b', { text: '⚠ No calza:' })].concat(nc.map(function (x) { return el('a', { href: '#', text: x.t, title: 'Ir a este dato', onclick: function (e) { e.preventDefault(); goC(x); } }); }))) : null,
      def.length ? el('div', { class: 'gq def' }, [el('a', { href: '#', text: def.length + (def.length === 1 ? ' dato en lápiz' : ' datos en lápiz'), title: def.map(function (x) { return x.label; }).join(', '), onclick: function (e) { e.preventDefault(); close(); tintaRecorre(); } }), ': ' + (def.length === 1 ? 'lo puso la app. Se copia igual.' : 'los puso la app. Se copian igual.')]) : null,
      grp('stl', '⚠ Texto editado desactualizado: ', st.map(function (x) { return { label: x.label, x: x }; }), function () { close(); goStale(st); }),
      st.length ? el('div', { class: 'muted gsm', text: 'Cambiaste opciones después de editar el texto de estos hallazgos; el informe usa tu texto, que ya no coincide.' }) : null,
      ck ? el('label', { class: 'hojack' }, [ck, el('span', {}, [el('b', { text: 'Agregar la hoja para el médico tratante' }), el('small', { text: 'Sale en una página aparte, con el nombre del paciente' })])]) : null,
      isP ? el('div', { class: 'muted gsm', text: 'Para un PDF, elige «Guardar como PDF»' + (/Windows/i.test(navigator.userAgent) ? ' o «Microsoft Print to PDF»' : '') + ' como impresora.' }) : null,
      el('div', { class: 'row', style: 'justify-content:flex-end;margin-top:14px;flex-wrap:wrap' }, [
        el('button', { class: 'btn', type: 'button', text: hayAviso ? 'Revisar' : 'Volver', title: 'Volver al informe (Esc)', onclick: hayAviso ? review : close }), bGo])])));
    function onK(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (pend.length) close(); else review(); }
      else if (e.key === 'Enter' && !e.shiftKey && !e.altKey) { var ae = document.activeElement; if (ae && /^(BUTTON|A)$/.test(ae.tagName) && ov.contains(ae) && ae !== bGo) { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); run(); }
      else if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'checkbox')) { var q = turno(), c = q && opsDe(q)[+e.key - 1]; if (c) { e.preventDefault(); e.stopPropagation(); c.click(); } }
      else if (e.key === 'Tab') {
        var Q = Array.prototype.filter.call(ov.querySelectorAll('button, a[href], input, select'), function (x) { return !x.disabled && x.offsetParent; }), i = Q.indexOf(document.activeElement); if (!Q.length) return;
        e.preventDefault(); e.stopPropagation(); Q[i < 0 ? (e.shiftKey ? Q.length - 1 : 0) : (i + (e.shiftKey ? Q.length - 1 : 1)) % Q.length].focus();
      }
    }
    document.addEventListener('keydown', onK, true);
    document.body.appendChild(ov);
    if (T) T.panel(ov, $('.guardm', ov));
    bGo.disabled = !listo(); rotulo(); turno(); try { (bGo.disabled ? $('.guardm', ov) : bGo).focus({ preventScroll: true }); } catch (e) { }
  }
  // imprimir solo la hoja de recomendaciones para el médico (v1.2.33)
  function printMed() {
    flushRefresh(); var r = document.documentElement; r.classList.add('medprint');
    var done = function () { r.classList.remove('medprint'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { try { window.print(); } catch (e) { } setTimeout(done, 1500); }, 30);
  }
  // Imprimir o PDF: una sola puerta. El título del documento queda como nombre sugerido del PDF y, si se pide, la hoja
  // para el médico va al final en página aparte, con los datos del paciente (es una copia: no se toca la hoja en pantalla).
  function sinCopiaMed() { Array.prototype.forEach.call(document.querySelectorAll('.mradd'), function (x) { x.remove(); }); }
  function ponCopiaMed() {
    sinCopiaMed(); var sh = $('.sheet'), mr = $('#paper > .medrec'), me = $('#memb'); if (!sh || !mr) return;
    var w = el('div', { class: 'mradd' }), c = mr.cloneNode(true), P = patient;
    var b = c.querySelector('.mrbar'); if (b) b.remove();
    if (me) { var m = me.cloneNode(true); m.removeAttribute('id'); Array.prototype.forEach.call(m.querySelectorAll('.mcfg, .mlogoadd'), function (x) { x.remove(); }); var I = me.querySelectorAll('input'); Array.prototype.forEach.call(m.querySelectorAll('input'), function (x, i) { x.value = I[i] ? I[i].value : ''; x.setAttribute('value', x.value); }); w.appendChild(m); }
    var pw = el('div', { class: 'paper' }); pw.appendChild(c); w.appendChild(pw); sh.appendChild(w);
  }
  function imprime(hoja) {
    var ex = examList(state.exam).map(function (e) { return e === 'eda' ? 'EDA' : 'Colonoscopia'; }).join(' y '), f = String(patient.fecha || '').trim() || isoDay(), old = document.title;
    var back = function () { document.title = old; window.removeEventListener('afterprint', back); sinCopiaMed(); };
    sinCopiaMed(); if (hoja) ponCopiaMed();
    window.addEventListener('afterprint', back); setTimeout(back, 60000);
    document.title = ('Informe ' + ex + ' ' + f).replace(/[\\/:*?"<>|]+/g, '-');
    logReg(); window.print();
  }
  function doPrint() {
    flushRefresh();
    if (!preNeeded('print')) return imprime(false);
    openPre('print', function (r) { setTimeout(function () { imprime(r.hoja); }, 50); });
  }


  // ---------- pantalla de inicio ----------
  var SVG_CALC = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h4"/></svg>';
  // ---------- Calculadoras EII (panel aparte, vuelcan el resultado al informe) ----------
  function findFi(fid) { var r = null; Object.keys(state.sections).forEach(function (k) { (state.sections[k].findings || []).forEach(function (fi) { if (!r && fi.fid === fid) r = { sec: k, fi: fi }; }); }); return r; }
  function fOpts(fid, id) { var d = FIND[fid]; if (!d) return []; var f = (d.fields || []).filter(function (x) { return x.id === id; })[0]; return f ? optsOf(f) : []; }
  function openEII(tab) {
    var o0 = $('.calcov'); if (o0) o0.remove();
    var ov = el('div', { class: 'ov calcov', onclick: function (e) { if (e.target === ov) close(); } });
    var box = el('div', { class: 'calc', role: 'dialog', 'aria-label': 'Calculadoras EII' }); ov.appendChild(box);
    function close() { ov.remove(); document.removeEventListener('keydown', onK, true); }
    function onK(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onK, true);
    var tabs = [['cu', 'Colitis ulcerosa'], ['cd', 'Crohn (SES-CD)'], ['rut', 'Rutgeerts']];
    var cur = tab || 'cu';
    var head = el('div', { class: 'calch' }, [el('b', { text: 'Calculadoras EII' }), el('span', { class: 'sp' }), el('button', { class: 'btn ghost sm', type: 'button', html: SVG.x, title: 'Cerrar', onclick: close })]);
    var tb = el('div', { class: 'seg calct' }), body = el('div', { class: 'calcb' }), foot = el('div', { class: 'calcf' });
    box.appendChild(head); box.appendChild(tb); box.appendChild(body); box.appendChild(foot);
    tabs.forEach(function (t) { tb.appendChild(el('button', { type: 'button', 'data-t': t[0], class: t[0] === cur ? 'on' : '', text: t[1], onclick: function () { cur = t[0]; draw(); } })); });
    // estado de trabajo (precargado desde el informe si ya existe)
    var cu = findFi('eii_cu'), cd = findFi('eii_crohn'), ru = findFi('eii_rutgeerts');
    var W = {
      cu: Object.assign({ mayo: '', u_v: '', u_s: '', u_e: '', mclin: false, mc_frec: '', mc_sang: '', mc_pga: '' }, cu ? cu.fi.v : {}),
      cd: clone(cd ? cd.fi.v : { segs: [], noexpl: [] }), // copia profunda: cerrar sin volcar no cambia el hallazgo
      rut: Object.assign({ rut: '' }, ru ? ru.fi.v : {})
    };
    if (!cu) W.cu.mayo = ''; if (!cd) { W.cd.segs = []; W.cd.noexpl = []; }
    var SEGS = [['il', 'íleon', 'Íleon'], ['cd', 'colon derecho', 'Colon derecho'], ['tr', 'colon transverso', 'Transverso'], ['ci', 'colon izquierdo', 'Colon izquierdo'], ['re', 'recto', 'Recto']];
    var VARS = [['u', 'Tamaño de úlceras'], ['s', 'Superficie ulcerada'], ['a', 'Superficie afectada'], ['e', 'Estenosis']];
    function pickRow(title, opts, val, onPick, sub) {
      var r = el('div', { class: 'crow' }, [el('div', { class: 'cl' }, [el('b', { text: title }), sub ? el('small', { text: sub }) : null])]);
      // criterios a la vista en cada botón (v1.2.50): no hay que pasar el mouse para saber qué es cada puntaje
      var bs = el('div', { class: 'chips desc' });
      opts.forEach(function (o) { var b = el('button', { type: 'button', class: 'chip dchip' + (String(val) === o.v ? ' on' : ''), title: o.hint || '' }, [el('b', { text: o.label }), el('span', { text: o.short || o.hint || '' })]); b.onclick = function () { Array.prototype.forEach.call(bs.children, function (c) { c.classList.toggle('on', c === b); }); onPick(o.v); }; bs.appendChild(b); });
      r.appendChild(bs); return r;
    }
    var res = el('div', { class: 'cres' });
    function cuRes() {
      var w = W.cu, u = [w.u_v, w.u_s, w.u_e], uk = u.every(function (x) { return x !== '' && x != null; }), ut = uk ? u.reduce(function (a, b) { return a + (+b); }, 0) : null;
      var uc = ut === null ? '' : ut <= 1 ? 'remisión' : ut <= 4 ? 'actividad leve' : ut <= 6 ? 'actividad moderada' : 'actividad grave';
      var mc = [w.mc_frec, w.mc_sang, w.mc_pga], mk = w.mclin && mc.every(function (x) { return x !== '' && x != null; }), mp = mk ? mc.reduce(function (a, b) { return a + (+b); }, 0) : null;
      var H = [];
      H.push('<div><span>Mayo endoscópico</span><b>' + (w.mayo === '' ? '–' : w.mayo) + '</b></div>');
      H.push('<div><span>UCEIS</span><b>' + (ut === null ? '–' : ut + '<small>/8</small>') + '</b><em>' + uc + '</em></div>');
      if (w.mclin) H.push('<div><span>Mayo parcial</span><b>' + (mp === null ? '–' : mp + '<small>/9</small>') + '</b></div><div><span>Mayo total</span><b>' + (mp === null || w.mayo === '' ? '–' : (mp + (+w.mayo)) + '<small>/12</small>') + '</b></div>');
      res.innerHTML = H.join('');
    }
    function cdRes() {
      var w = W.cd, t = 0, any = false, falta = false;
      SEGS.forEach(function (g) { if ((w.noexpl || []).indexOf(g[1]) >= 0) return; VARS.forEach(function (x) { var val = w['s_' + g[0] + '_' + x[0]]; if ((w.segs || []).indexOf(g[1]) < 0) return; if (val !== '' && val != null) { t += +val; any = true; } else falta = true; }); });
      var cat = falta ? 'faltan descriptores' : !any ? 'sin lesiones marcadas' : t <= 2 ? 'remisión endoscópica' : t <= 6 ? 'actividad leve' : t <= 15 ? 'actividad moderada' : 'actividad grave';
      res.innerHTML = '<div><span>SES-CD</span><b>' + (any ? t : 0) + '<small>/56</small></b><em>' + cat + '</em></div>';
    }
    function draw() {
      Array.prototype.forEach.call(tb.children, function (b) { b.classList.toggle('on', b.getAttribute('data-t') === cur); });
      body.innerHTML = ''; foot.innerHTML = '';
      if (cur === 'cu') {
        var w = W.cu;
        body.appendChild(pickRow('Mayo endoscópico', fOpts('eii_cu', 'mayo'), w.mayo, function (x) { w.mayo = x; cuRes(); }));
        body.appendChild(el('div', { class: 'csep', text: 'UCEIS (peor área)' }));
        body.appendChild(pickRow('Patrón vascular', fOpts('eii_cu', 'u_v'), w.u_v, function (x) { w.u_v = x; cuRes(); }, '0-2'));
        body.appendChild(pickRow('Sangrado', fOpts('eii_cu', 'u_s'), w.u_s, function (x) { w.u_s = x; cuRes(); }, '0-3'));
        body.appendChild(pickRow('Erosiones y úlceras', fOpts('eii_cu', 'u_e'), w.u_e, function (x) { w.u_e = x; cuRes(); }, '0-3'));
        var mt = el('span', { class: 'tgl' + (w.mclin ? ' on' : ''), tabindex: '0' }, [el('i'), el('span', { text: 'Agregar Mayo clínico (parcial y total)' })]);
        mt.onclick = function () { w.mclin = !w.mclin; draw(); };
        body.appendChild(el('div', { class: 'csep' }, [mt]));
        if (w.mclin) {
          body.appendChild(pickRow('Frecuencia de deposiciones', fOpts('eii_cu', 'mc_frec'), w.mc_frec, function (x) { w.mc_frec = x; cuRes(); }));
          body.appendChild(pickRow('Sangrado rectal', fOpts('eii_cu', 'mc_sang'), w.mc_sang, function (x) { w.mc_sang = x; cuRes(); }));
          body.appendChild(pickRow('Evaluación global médica', fOpts('eii_cu', 'mc_pga'), w.mc_pga, function (x) { w.mc_pga = x; cuRes(); }));
        }
        body.appendChild(res); cuRes();
      } else if (cur === 'cd') {
        var w2 = W.cd; w2.segs = w2.segs || []; w2.noexpl = w2.noexpl || [];
        body.appendChild(sesSheet(w2, { noIl: false,
          onCell: function (g, key, q) { sesPick(w2, g, key, q); draw(); },
          onNe: function (g, chk) { sesNe(w2, g, chk); draw(); } }));
      } else {
        body.appendChild(pickRow('Rutgeerts (íleon neoterminal)', fOpts('eii_rutgeerts', 'rut'), W.rut.rut, function (x) { W.rut.rut = x; res.innerHTML = '<div><span>Rutgeerts</span><b>' + esc(x) + '</b><em>' + (/^i[34]$|^i2b?$/.test(x) ? 'recurrencia endoscópica' : x === 'i0' || x === 'i1' ? 'sin recurrencia significativa' : x === 'i2a' ? 'lesiones confinadas a la anastomosis' : 'revisar') + '</em></div>'; }));
        body.appendChild(res); res.innerHTML = W.rut.rut ? '<div><span>Rutgeerts</span><b>' + esc(W.rut.rut) + '</b></div>' : '';
      }
      var exist = cur === 'cu' ? cu : cur === 'cd' ? cd : ru;
      foot.appendChild(el('span', { class: 'muted', style: 'font-size:12.5px', text: exist ? 'Actualiza el hallazgo que ya está en el informe.' : 'Agrega el hallazgo al informe con estos puntajes.' }));
      foot.appendChild(el('span', { class: 'sp' }));
      foot.appendChild(el('button', { class: 'btn primary', type: 'button', text: 'Volcar al informe', onclick: apply }));
    }
    function ensure(fid, secs) {
      var f = findFi(fid); if (f) return f;
      var sec = secs.filter(function (k) { return state.sections[k]; })[0]; if (!sec) return null;
      if (examList(state.exam).indexOf('colono') < 0) { state.exam = state.exam === 'eda' ? 'ambos' : state.exam; }
      var u = addFinding(sec, fid, true); return findFi(fid);
    }
    function apply() {
      snapshot();
      var r, w;
      if (cur === 'cu') {
        w = W.cu; if (w.mayo === '') { toast('Elige el Mayo endoscópico'); return; }
        r = ensure('eii_cu', ['colon', 'recto']); if (!r) return;
        ['mayo', 'u_v', 'u_s', 'u_e', 'mclin', 'mc_frec', 'mc_sang', 'mc_pga'].forEach(function (k) { r.fi.v[k] = w[k]; }); r.fi.v.uceis = [w.u_v, w.u_s, w.u_e].some(function (x) { return x !== ''; });
      } else if (cur === 'cd') {
        w = W.cd; if (!w.segs.length) { toast('Marca al menos un segmento con lesiones'); return; }
        r = ensure('eii_crohn', w.segs.indexOf('íleon') >= 0 ? ['ileon', 'colon'] : ['colon', 'ileon']); if (!r) return;
        Object.keys(w).forEach(function (k) { if (/^s_[a-z]+_[usae]$/.test(k) || k === 'segs' || k === 'noexpl') r.fi.v[k] = clone(w[k]); });
      } else {
        if (!W.rut.rut) { toast('Elige el grado de Rutgeerts'); return; }
        r = ensure('eii_rutgeerts', ['ileon', 'colon']); if (!r) return; r.fi.v.rut = W.rut.rut;
      }
      if (state.sections[r.sec]) state.sections[r.sec]._min = false;
      close(); renderAll(); flashFind(r.fi.uid); toast('Puntajes volcados al informe');
    }
    draw(); document.body.appendChild(ov);
  }
  // Edición de plantillas: carga la plantilla, el usuario ajusta con clics y guarda su versión
  var tplEdit = null;
  function startTplEdit(o) {
    tplEdit = o; if (!o.ku) o.ku = undoStack; undoStack = []; o.u0 = 0; /* los pasos de antes vuelven al terminar (con la pila llena no se podía deshacer) */ var old = $('#tplbar'); if (old) old.remove();
    var name = el('input', { type: 'text', value: o.name, 'aria-label': 'Nombre de la plantilla' });
    var bar = el('div', { id: 'tplbar', class: 'tplbar' }, [
      el('span', { class: 'tpli', html: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>' }),
      el('span', { class: 'tplt', text: 'Editando plantilla. Ajusta lo que quieras y guarda:' }), name,
      el('button', { class: 'btn primary sm', type: 'button', text: 'Guardar plantilla', onclick: function () { saveTplEdit(name.value.trim()); } }),
      o.base && o.id ? el('button', { class: 'btn sm ghost', type: 'button', text: 'Volver a la original', title: 'Borra tu versión y deja la plantilla pre-escrita', onclick: function () { var T = templates().filter(function (t) { return t.id !== o.id; }); lsSet(LS.tpl, T); endTplEdit(); toast('Plantilla original restaurada'); showHome(); } }) : null,
      el('button', { class: 'btn sm ghost', type: 'button', text: 'Cancelar', onclick: function () { endTplEdit(); toast('Edición cancelada'); } })
    ]);
    o.bar = bar; var ed = $('#ed'); ed.insertBefore(bar, ed.firstChild);
    toast('Modo edición de plantilla');
  }
  function endTplEdit() {
    var keep = tplEdit && tplEdit.keep, kf = tplEdit && tplEdit.kf, ku = tplEdit && tplEdit.ku; tplEdit = null; if (ku) undoStack = ku; // Ctrl+Z no vuelve a meter al médico en la plantilla
    var b = $('#tplbar'); if (b) b.remove();
    // al terminar de editar una plantilla vuelve el informe que estaba en curso (con sus datos de paciente)
    if (keep) { try { var k = JSON.parse(keep); state = ensure(k.s); if (isObj(k.p)) { patient = k.p; renderMemb(); } EST = estL().filter(function (y) { return y.s._rid !== state._rid; }); /* si la otra ventana lo dejó a medias, ya está aquí */ VF = { r: state._rid, f: estFirma(state) }; putDraft(); estSave(); renderAll(); window.EndoUI.fotos.pon(kf || { P: [], notes: {} }); } catch (e) { } }
  }
  // editar (✎) una plantilla desde el Inicio sin perder el informe en curso
  var tplOpen = false; // abriendo una plantilla para editarla: se ve tal como está guardada, sin los gustos del usuario
  function editTpl(fn) { var keep = JSON.stringify({ s: state, p: patient }), kf = null, ku = undoStack.slice(); try { kf = window.EndoUI.fotos.guarda(); } catch (e) { } patient = { nombre: '', rut: '', edad: '', fecha: todayStr(), nexam: '' }; renderMemb(); tplOpen = true; try { fn(); } finally { tplOpen = false; } if (tplEdit) { tplEdit.keep = keep; tplEdit.kf = kf; tplEdit.ku = ku; try { document.dispatchEvent(new CustomEvent('endo:plantilla')); } catch (e) { } } else if (kf) window.EndoUI.fotos.pon(kf); }
  function saveTplEdit(nm) {
    if (!tplEdit) return; if (!nm) { toast('Escribe un nombre para la plantilla'); return; }
    var T = templates(), now = isoDay(), st = stripState(state);
    var i = tplEdit.id ? T.findIndex(function (t) { return t.id === tplEdit.id; }) : -1;
    if (i >= 0) { T[i].name = nm; T[i].state = st; T[i].exam = state.exam; T[i].date = now; }
    else T.unshift({ id: uid(), name: nm, exam: state.exam, date: now, state: st, base: tplEdit.base || undefined });
    if (!lsSet(LS.tpl, T)) return; endTplEdit(); toast('Plantilla guardada: ' + nm); showHome();
  }
  var HOME_ICON = {
    eda: "<svg width=\"60\" height=\"60\" viewBox=\"86 75 628 628\"><path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M313.5 683.3C285.8 679.4 271.0 672.9 255.9 658.0C230.6 633.0 220.2 596.7 226.9 556.8C233.0 520.4 255.0 488.0 283.0 474.1C286.6 472.3 290.2 470.4 291.2 470.0C294.4 468.3 312.5 464.0 316.5 464.0C318.7 464.0 321.5 463.4 322.6 462.6C328.0 458.8 335.6 456.9 348.1 456.1C359.9 455.4 361.2 455.1 368.3 451.5C382.0 444.8 390.5 433.3 393.6 417.6C395.5 408.3 394.5 400.0 389.9 385.2C385.3 370.3 384.1 366.1 382.5 359.1C380.5 351.0 380.0 337.7 381.3 328.9C382.1 323.5 382.0 323.2 378.5 319.0C369.8 308.5 362.4 292.9 358.7 277.0C356.5 267.7 356.5 266.2 356.5 195.5L356.5 123.5L358.8 117.4C361.7 109.8 368.1 102.4 375.1 98.5C380.1 95.7 381.3 95.5 390.5 95.5C399.6 95.5 400.9 95.8 405.0 98.2C414.8 104.1 420.9 112.8 423.0 123.9C423.6 127.2 424.0 154.5 424.0 194.1C424.0 233.8 424.4 259.9 425.0 261.4C426.1 264.5 427.0 264.6 432.4 262.1C444.2 256.6 463.2 254.1 479.6 255.9C520.1 260.2 553.3 292.5 568.1 342.0C573.9 361.4 575.3 371.4 575.4 395.0C575.5 423.3 572.6 441.0 563.9 463.5C562.2 467.9 560.5 472.6 560.0 474.0C558.5 478.8 550.8 492.6 544.2 502.4C526.3 529.2 501.6 550.1 473.5 562.1C469.6 563.8 465.6 565.5 464.5 566.0C460.8 567.8 449.6 571.0 439.5 573.2C425.9 576.3 393.9 576.5 381.5 573.7C373.6 571.8 360.3 567.7 357.1 566.0C356.2 565.5 353.1 564.0 350.1 562.5C339.1 557.1 328.3 548.4 320.6 538.8C318.5 536.1 316.0 534.0 315.2 534.0C312.8 534.0 302.9 544.7 299.6 550.9C289.0 570.7 291.6 600.3 304.8 609.3C311.5 613.9 317.9 615.1 340.5 616.0C364.8 617.0 368.1 617.8 376.7 625.5C384.5 632.3 387.3 638.9 387.4 650.0C387.4 664.2 380.7 675.0 368.2 680.8C362.6 683.4 362.0 683.4 339.5 683.6C326.9 683.7 315.1 683.6 313.5 683.3ZM361.7 660.4C366.3 656.7 368.3 651.5 367.0 646.9C364.9 639.5 359.6 637.0 346.1 637.0C324.1 636.9 307.3 634.3 297.8 629.4C281.8 621.1 272.7 602.9 272.7 579.0C272.7 556.7 279.6 539.4 294.1 524.9C298.9 520.1 303.7 515.9 304.8 515.6C307.7 514.6 308.0 512.8 306.4 506.8C305.6 503.9 305.0 499.0 305.1 496.0C305.2 493.0 305.2 489.9 305.1 489.2C305.0 487.6 300.9 487.7 298.5 489.4C297.4 490.1 295.4 491.1 294.0 491.5C289.7 492.8 277.1 502.1 271.9 507.8C239.4 543.4 236.1 602.8 264.7 638.0C280.2 657.0 300.9 664.0 340.7 663.6L357.8 663.5L361.7 660.4ZM437.5 553.0C459.6 547.6 470.3 542.7 493.1 527.6C500.1 523.0 521.1 501.2 526.8 492.7C529.6 488.4 532.0 484.8 532.0 484.6C532.0 484.4 533.5 481.5 535.4 478.1C543.7 463.4 549.5 446.7 553.6 425.0C556.5 410.0 556.2 380.1 553.1 365.0C540.4 303.7 506.1 271.2 459.3 276.0C450.4 276.9 447.5 277.8 438.0 282.4C417.3 292.3 404.3 310.5 401.0 334.3C399.7 343.3 401.2 353.1 406.0 368.0C415.0 396.0 416.6 408.8 413.0 424.7C409.4 439.9 401.1 453.3 389.5 462.6C377.8 472.0 367.8 475.6 351.3 476.4C338.8 477.0 334.2 478.6 329.8 483.8C318.6 497.1 329.8 525.0 352.5 540.6C361.9 547.0 376.9 552.5 393.0 555.4C400.1 556.7 428.8 555.2 437.5 553.0ZM394.7 293.8C396.5 290.9 400.2 286.1 403.0 283.1C405.7 280.2 408.0 277.6 408.0 277.5C408.0 277.4 407.3 275.3 406.4 272.9C403.9 266.0 403.1 242.5 403.0 181.2L403.0 125.0L400.4 121.0C394.2 111.7 380.4 114.6 377.3 125.8C376.8 127.3 376.5 158.9 376.5 196.0C376.5 262.3 376.5 263.7 378.7 273.1C381.3 284.4 387.7 299.0 390.0 299.0C390.8 299.0 393.0 296.6 394.7 293.8Z\"/></svg>",
    colono: "<svg width=\"60\" height=\"60\" viewBox=\"142 144 515 515\"><path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M370.4 639.0C369.3 638.6 367.1 636.7 365.6 635.0L362.9 631.7L363.2 567.1L363.5 502.5L365.9 496.0C373.5 475.5 388.1 458.9 406.0 450.4C420.7 443.5 419.8 443.6 463.3 443.2L503.1 442.8L504.1 440.2C505.3 437.2 504.9 269.6 503.8 268.4C503.3 268.0 495.0 267.9 485.3 268.1C456.5 268.8 315.4 268.5 305.0 267.7C299.8 267.3 294.9 267.4 294.3 267.8C293.3 268.4 293.0 284.1 293.0 337.5L292.9 406.5L297.7 410.5C309.5 420.3 313.3 425.5 317.3 437.8C319.4 444.2 319.5 446.2 319.5 478.3L319.5 512.1L315.3 516.1C310.0 521.0 304.8 521.5 299.5 517.4C295.5 514.4 295.3 513.3 294.6 496.6C294.4 490.1 293.7 484.3 293.2 483.8C292.5 483.1 290.7 483.4 287.8 484.8C272.0 492.5 246.7 492.7 230.5 485.3C211.6 476.7 195.3 456.0 191.9 436.0C190.5 427.8 189.8 233.6 191.1 222.6C193.0 207.4 198.3 195.9 208.9 184.7C226.3 166.2 245.4 161.0 279.5 165.5C326.4 171.6 458.6 171.9 514.4 165.9C538.6 163.3 551.8 163.4 560.6 166.1C587.1 174.3 604.1 193.6 608.5 220.5C610.3 231.6 610.7 466.3 609.0 481.0C605.6 508.9 586.6 531.7 559.0 541.1C552.8 543.3 550.8 543.4 509.0 543.7L465.5 544.1L462.8 546.7L460.0 549.4L460.0 589.7C460.0 634.3 460.1 634.0 453.7 637.9C450.4 639.9 449.2 640.0 411.4 639.9C390.0 639.9 371.6 639.5 370.4 639.0ZM433.0 615.0C434.3 614.2 434.6 608.4 435.0 579.3L435.5 544.5L438.7 538.5C442.3 531.6 447.6 526.2 454.0 522.9C458.5 520.6 458.8 520.6 504.5 520.0L550.5 519.5L557.5 516.1C569.5 510.2 577.6 500.9 581.9 487.9L584.1 481.5L583.8 350.0L583.5 218.5L580.1 211.5C575.7 202.5 568.1 194.9 559.6 191.0C548.9 186.0 544.9 186.0 489.5 191.0C464.6 193.2 402.8 194.2 360.2 193.0C318.2 191.9 311.9 191.5 280.0 188.5C257.8 186.4 248.9 186.9 240.3 190.9C227.3 197.0 217.7 210.6 215.9 225.7C215.3 229.8 215.1 275.8 215.2 331.8L215.5 430.5L218.1 437.7C226.9 461.9 251.6 473.6 274.3 464.5C282.9 461.0 291.5 453.4 293.0 448.1C295.3 439.5 288.5 431.0 277.3 428.6C275.5 428.2 272.8 426.3 271.0 424.4L268.0 420.9L268.0 336.0L268.0 251.2L270.7 248.0C272.1 246.3 274.4 244.4 275.8 243.9C277.3 243.3 294.9 243.6 323.3 244.6C372.9 246.4 451.4 246.1 495.7 244.0C518.9 242.8 520.1 242.9 523.2 244.7C529.9 248.6 529.5 241.8 529.3 355.4C529.0 467.8 529.4 460.7 523.3 464.7C520.8 466.3 516.3 466.5 473.0 467.0L425.4 467.5L417.5 471.4C404.0 478.1 395.1 488.3 390.5 502.5L388.0 510.1L388.0 561.8C388.0 601.2 388.3 613.9 389.2 614.8C390.7 616.3 430.7 616.4 433.0 615.0Z\"/></svg>",
    ambos: "<svg width=\"44\" height=\"44\" viewBox=\"20 20 758 758\"><path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M387.4 757.9C382.9 756.3 382.0 753.4 382.0 740.0C382.0 725.9 380.7 720.0 376.3 712.4C366.9 696.6 364.2 681.8 367.4 664.6C369.0 656.8 374.8 643.4 378.1 640.4C381.1 637.7 380.4 636.4 374.8 633.3C366.5 628.9 363.5 623.7 363.5 614.0C363.5 608.0 363.9 605.8 365.2 604.3C366.2 603.2 367.0 601.5 367.0 600.4C367.0 598.6 366.1 598.5 353.2 598.5C337.8 598.4 330.0 597.1 322.0 593.2C314.6 589.6 305.4 580.3 304.0 575.1C302.7 570.2 300.7 569.8 298.5 574.0C294.9 580.9 294.9 581.6 298.1 585.6C311.5 602.4 310.8 624.9 296.4 641.1C294.0 643.8 292.0 646.3 292.0 646.6C292.0 648.2 297.8 659.1 300.7 662.9C304.7 668.3 304.8 668.5 300.9 672.1C296.6 676.1 293.9 675.8 289.8 671.0C286.2 666.9 285.5 665.6 282.0 657.8L280.0 653.0L271.1 653.7C253.5 654.9 240.1 648.5 231.3 634.6C222.9 621.5 222.5 603.1 230.2 590.2C232.0 587.2 232.1 586.8 230.6 584.5C224.4 575.1 222.4 559.9 226.0 549.3C227.2 545.5 229.0 541.1 230.0 539.5C231.8 536.5 231.8 536.5 228.3 529.1C222.2 516.4 222.6 503.5 229.5 490.6C232.0 485.8 232.0 485.8 230.1 482.7C226.8 477.1 224.0 467.2 224.0 461.1C224.0 454.5 227.3 442.8 230.1 439.1C232.5 436.1 232.5 433.5 230.0 429.6C226.8 424.3 225.4 413.1 226.9 404.2C228.6 394.0 232.5 387.4 243.2 376.5C248.0 371.6 254.2 365.2 256.9 362.3C264.2 354.7 270.5 351.8 281.2 351.2C287.7 350.9 291.2 351.1 295.1 352.4C301.3 354.5 301.7 354.2 303.6 346.0C306.4 333.8 315.3 319.0 324.9 310.5C339.4 297.6 352.6 292.8 373.5 292.6L386.5 292.5L392.2 288.8C410.6 276.5 418.7 253.9 413.0 230.2C410.6 220.3 409.3 218.1 402.7 213.3C397.1 209.2 390.1 200.2 386.9 193.1C382.3 182.6 382.0 179.1 382.0 110.3C381.9 48.3 382.0 45.5 383.8 43.0C385.7 40.6 386.0 40.5 399.7 40.2C413.5 39.9 413.6 40.0 416.1 42.6L418.5 45.2L419.0 110.9C419.6 187.6 419.1 184.4 429.6 176.2C453.1 157.8 488.3 163.0 507.4 187.9C529.9 217.1 533.1 262.1 515.3 299.9C488.6 356.6 417.0 376.2 377.3 337.7C371.3 331.9 369.0 331.5 359.7 335.0C348.7 339.1 340.0 351.6 340.0 363.2C340.0 368.8 340.1 369.1 343.8 371.4C345.8 372.7 349.1 375.2 351.0 376.9C353.4 379.1 355.1 379.9 356.5 379.5C368.6 375.9 377.7 376.9 389.6 383.2L395.7 386.4L400.6 383.3C410.2 377.3 422.5 375.6 435.8 378.5C438.7 379.2 439.6 378.8 442.8 375.8C450.6 368.4 461.9 364.0 472.7 364.0L479.5 364.0L485.3 358.6C494.0 350.4 501.8 347.6 514.7 348.2C528.9 348.9 538.9 354.5 546.7 366.1C548.5 368.8 551.3 371.6 552.8 372.4C571.6 382.1 579.7 409.4 569.6 428.8C567.9 432.2 567.9 432.2 571.7 439.8C575.4 447.3 575.5 447.8 575.5 458.0C575.5 467.8 575.3 468.9 572.2 475.1C570.5 478.8 569.0 482.1 569.0 482.5C569.0 482.9 570.5 486.2 572.2 489.9C575.2 496.0 575.5 497.2 575.5 507.0C575.5 516.8 575.3 517.9 572.2 524.1C568.3 532.2 568.3 530.8 572.1 538.7C577.5 550.1 577.3 563.7 571.4 575.3C568.6 580.9 568.4 582.8 570.4 585.6C571.2 586.7 572.6 591.2 573.5 595.5C576.5 610.1 571.4 623.7 559.2 633.5C555.8 636.3 551.8 640.6 550.3 643.0C543.5 654.7 531.4 661.9 518.4 662.0C516.2 662.0 513.6 663.4 509.4 666.8C501.3 673.3 495.3 675.5 486.0 675.5C481.9 675.5 476.6 674.9 474.3 674.1C470.3 672.8 469.7 672.9 464.2 675.3C452.2 680.7 444.3 680.9 433.1 675.9C428.7 674.0 428.5 674.0 426.1 675.8C419.2 680.9 418.0 687.2 422.3 695.5C427.9 706.2 427.6 716.0 421.5 726.4C419.2 730.3 419.0 731.7 419.0 741.6C419.0 753.9 418.1 756.2 412.7 757.8C408.9 759.0 390.4 759.1 387.4 757.9ZM404.1 744.0C405.8 743.1 406.0 741.8 406.0 734.2C406.0 725.8 406.2 725.2 409.6 720.0C412.7 715.1 413.1 713.9 412.8 709.4C412.5 706.4 411.5 703.1 410.3 701.4C404.9 693.8 405.2 680.1 411.0 672.2C414.7 667.1 425.5 658.0 427.9 658.0C428.9 658.0 431.5 659.2 433.6 660.6C444.1 667.8 453.3 667.8 462.2 660.7C466.7 657.1 468.5 657.1 478.1 660.6L485.8 663.4L491.6 661.6C496.3 660.1 498.6 658.6 503.2 653.9L508.8 648.0L516.6 648.0C528.5 648.0 536.0 643.2 540.3 632.8C541.4 630.2 543.5 628.0 547.4 625.5C561.8 616.3 564.9 602.7 556.0 588.0C553.8 584.4 552.0 580.9 552.0 580.3C552.0 579.7 553.7 577.0 555.8 574.3C565.3 562.2 565.2 550.2 555.7 537.7C551.1 531.7 551.1 531.3 555.8 525.3C565.5 513.1 565.3 500.6 555.5 488.6C551.2 483.3 551.2 482.4 555.5 476.7C565.4 463.8 565.4 452.2 555.5 439.3C551.1 433.6 551.2 432.9 556.0 425.6C564.3 413.0 562.1 396.9 550.6 387.6C548.4 385.7 545.3 383.9 544.0 383.5C540.4 382.6 525.5 384.6 522.2 386.4C520.7 387.3 515.9 389.6 511.5 391.6C507.1 393.6 501.2 396.2 498.5 397.5C495.8 398.8 492.4 400.1 491.0 400.5C489.6 400.9 488.0 401.6 487.5 402.0C486.1 403.1 460.3 411.4 452.0 413.4C420.8 421.1 378.9 421.3 345.5 413.9C332.5 411.0 311.1 404.7 306.7 402.4C305.1 401.6 303.3 401.0 302.7 401.0C302.1 401.0 299.8 400.1 297.6 399.1C270.8 386.5 258.4 383.0 253.0 386.7C238.6 396.3 235.0 414.1 244.5 428.3C248.9 434.9 248.9 436.7 244.2 442.7C235.0 454.3 234.9 466.8 244.0 479.0C248.9 485.6 248.9 486.5 244.2 492.6C234.7 504.7 234.6 515.7 244.0 529.2C248.9 536.1 248.9 536.6 244.5 542.3C234.8 555.0 234.7 567.4 244.2 579.4C248.9 585.4 249.0 587.5 244.4 593.5C228.2 614.6 244.4 643.7 270.7 640.6C285.2 638.9 297.1 622.3 294.0 608.1C292.3 600.3 290.9 598.0 284.0 591.2C277.2 584.5 277.0 583.7 280.5 578.9C290.5 565.2 290.5 553.8 280.5 540.1C277.3 535.7 277.3 534.2 281.1 529.0C290.6 515.9 290.4 504.6 280.4 491.0C277.4 486.9 277.7 484.8 282.5 477.9C289.3 468.0 289.9 457.7 284.2 448.5C277.2 437.2 277.3 437.8 282.2 430.9C283.1 429.5 282.7 428.3 279.7 424.2C274.9 417.7 274.7 413.7 279.1 411.4C283.3 409.3 286.5 410.3 289.9 415.0C297.6 425.7 308.2 429.8 319.3 426.6C327.8 424.1 329.0 424.4 334.5 430.1C341.8 437.5 347.3 440.0 356.2 440.0C361.9 439.9 364.6 439.4 368.5 437.5C375.1 434.2 377.9 434.4 382.6 438.1C389.3 443.4 391.9 444.3 400.1 444.4C408.3 444.4 411.4 443.1 419.5 436.2C424.1 432.4 425.3 432.4 434.5 436.4C445.7 441.2 455.2 438.8 464.8 428.8L470.5 422.8L476.5 423.6C494.8 426.1 502.3 423.8 510.1 413.4C514.7 407.4 518.0 405.9 521.9 408.1C526.3 410.5 525.9 415.5 521.1 422.0C517.3 427.0 517.1 427.6 518.5 429.5C523.1 435.6 523.0 436.2 515.8 447.5C513.0 451.9 512.6 453.4 512.6 459.5C512.6 466.3 515.1 473.7 518.0 475.5C518.6 475.8 519.9 477.8 521.0 479.9C523.0 484.0 522.4 486.5 518.2 491.5C509.9 501.2 510.5 514.6 519.6 526.6C520.9 528.3 522.0 530.7 522.0 532.0C522.0 533.3 520.9 535.7 519.6 537.4C509.8 550.4 510.0 561.4 520.5 575.9C523.6 580.1 523.6 579.9 520.5 584.1C512.1 595.7 509.7 602.7 511.5 610.9C512.3 614.7 509.8 619.8 506.3 621.1C504.6 621.7 501.8 621.7 497.9 621.0C488.1 619.2 481.1 621.4 473.2 628.9C467.2 634.6 465.8 634.8 458.6 630.9C449.8 626.2 441.2 626.2 432.2 631.0L425.9 634.4L419.2 632.6C411.3 630.6 408.5 631.0 401.6 635.3C391.3 641.8 381.7 657.3 379.7 670.4C378.0 681.9 379.8 689.8 387.8 705.9L394.5 719.5L394.8 731.0C395.0 737.3 395.6 743.1 396.2 743.8C397.5 745.3 401.4 745.4 404.1 744.0ZM395.5 666.9C393.3 663.4 403.5 651.5 413.0 646.4L418.5 643.6L441.5 643.5C466.0 643.4 468.2 643.1 488.0 637.2C507.2 631.5 523.0 619.9 528.5 607.5C534.7 593.4 535.0 589.4 535.1 507.2C535.3 417.9 535.8 401.7 538.2 401.2C539.1 401.0 540.2 401.7 540.7 402.7C541.1 403.7 541.3 446.4 541.0 497.5L540.4 590.5L538.1 598.5C531.5 621.2 516.8 634.7 490.0 642.8C486.4 643.9 480.8 645.6 477.5 646.6C472.6 648.1 467.2 648.5 447.0 648.8C416.3 649.2 411.5 650.7 402.4 663.1C398.9 667.9 396.8 669.1 395.5 666.9ZM391.1 619.8C398.8 614.2 401.7 613.8 433.0 613.4C469.5 613.0 468.8 613.1 474.9 607.0C486.3 595.6 483.4 578.4 469.0 571.6C464.6 569.5 463.1 569.5 401.5 569.0L338.5 568.5L335.4 566.1C330.4 562.4 328.4 557.1 330.0 551.6C330.7 549.1 330.9 545.8 330.5 544.3C330.2 542.8 329.6 539.5 329.2 537.0C328.2 530.6 325.4 530.4 320.4 536.5C305.2 554.6 315.1 581.1 338.5 584.8C341.8 585.3 370.8 585.8 403.0 585.9C467.1 586.1 465.5 585.9 464.8 591.9C464.3 596.6 461.7 597.0 433.3 597.0C404.1 597.0 394.0 598.3 386.0 602.9C375.8 608.8 373.2 615.6 379.2 620.4C383.5 623.8 385.8 623.7 391.1 619.8ZM262.0 611.0C259.7 609.6 259.2 426.5 261.4 423.5C262.6 421.9 263.2 421.7 264.7 422.6C266.3 423.6 266.5 425.0 266.0 437.1C265.7 444.5 265.5 480.6 265.5 517.5C265.5 554.4 265.7 590.6 266.0 598.0C266.5 612.1 266.1 613.6 262.0 611.0ZM497.9 604.8C498.3 603.5 499.0 600.0 499.4 597.0C499.8 594.0 501.5 588.8 503.1 585.5L506.2 579.4L504.4 575.5C502.4 571.4 500.3 569.9 499.6 572.2C499.4 572.9 498.4 576.2 497.4 579.5C496.4 582.8 495.3 588.4 494.9 592.0C494.5 595.6 493.9 600.4 493.5 602.8C492.8 606.7 492.9 607.0 494.9 607.0C496.2 607.0 497.4 606.1 497.9 604.8ZM486.6 563.5C487.5 561.3 484.2 552.3 481.2 548.8C479.8 547.1 475.9 544.4 472.5 542.9L466.5 540.0L415.2 540.0L363.9 540.0L361.5 537.5C358.8 534.9 358.4 532.1 360.0 529.0C362.4 524.5 362.9 524.5 417.0 524.5L468.5 524.5L473.5 521.6C489.1 512.6 491.6 493.0 478.7 481.4C470.4 474.0 469.0 473.8 423.5 473.0C385.1 472.4 383.2 472.3 377.0 470.0C367.6 466.7 360.5 462.9 352.5 457.1C348.7 454.3 345.0 452.0 344.2 452.0C342.0 452.0 331.6 446.3 328.1 443.1C324.1 439.5 319.0 438.8 319.0 441.8C319.0 444.0 326.6 454.8 332.4 460.8C342.3 471.2 357.5 480.9 370.5 485.1C381.6 488.7 397.3 490.0 430.2 490.0C463.6 490.0 466.0 490.3 469.3 495.3C471.6 498.8 471.4 500.9 468.5 504.5L466.0 507.5L413.8 508.0C362.0 508.5 361.5 508.5 356.8 510.8C338.4 519.7 337.5 543.8 355.4 553.3C359.4 555.5 360.2 555.5 413.5 556.0C472.4 556.6 473.1 556.7 480.3 562.7C483.6 565.3 485.8 565.7 486.6 563.5ZM501.0 544.3C501.9 541.5 503.4 538.0 504.3 536.6C506.6 533.2 506.4 531.4 503.6 525.5C502.3 522.8 500.8 519.2 500.3 517.6C499.1 513.4 497.4 513.3 496.0 517.5C495.3 519.5 492.6 523.3 489.9 526.0C487.2 528.7 485.0 531.4 485.0 532.1C485.0 532.8 486.8 534.8 488.9 536.7C491.1 538.5 493.9 542.3 495.1 545.0C497.8 551.1 498.8 551.0 501.0 544.3ZM303.3 538.0C306.8 528.5 318.9 518.2 328.7 516.4C331.0 516.0 332.9 514.6 334.7 512.1C339.4 505.8 345.1 501.2 351.4 498.6C357.7 496.1 359.7 492.9 355.5 492.2C351.8 491.5 338.1 482.7 331.2 476.6C322.7 469.0 314.1 458.6 308.5 448.9C304.3 441.5 300.7 438.0 297.5 438.0C295.3 438.0 295.6 441.2 298.2 446.2C300.2 449.9 300.5 452.0 300.5 461.5C300.5 471.8 300.3 472.9 297.3 479.3L294.0 486.2L297.2 492.8C300.3 499.1 300.4 500.1 300.4 511.0C300.4 522.0 300.3 522.8 297.2 528.7L294.0 534.9L296.0 539.5C298.6 545.6 300.6 545.1 303.3 538.0ZM504.4 487.8L506.3 483.2L502.9 476.4C499.8 470.0 499.6 468.8 499.5 459.9C499.5 451.3 499.8 449.6 502.4 444.1C506.0 436.6 505.3 434.9 499.1 437.0C496.3 437.9 492.1 438.1 485.6 437.7C477.0 437.2 476.0 437.3 474.3 439.2C465.8 448.7 447.7 454.1 435.5 450.9C427.8 448.8 425.0 448.7 423.2 450.3C418.3 454.7 411.9 456.4 400.0 456.5C389.1 456.5 388.2 456.3 381.7 453.2C373.9 449.5 372.0 449.2 372.0 452.0C372.0 453.6 373.7 454.9 378.8 457.3L385.5 460.4L427.0 461.0C456.7 461.5 469.6 462.0 472.5 462.9C484.0 466.6 494.3 476.2 497.5 486.2C500.3 494.8 501.4 495.0 504.4 487.8ZM418.5 412.5C434.4 411.2 441.3 410.0 455.0 406.4C467.9 402.9 470.9 402.0 477.5 399.5C481.4 398.1 485.8 396.5 487.5 396.0C490.3 395.0 492.9 393.9 513.2 384.1C518.0 381.8 524.8 379.3 528.2 378.6C536.7 376.9 537.6 375.2 532.5 369.9C526.7 363.9 520.3 361.0 513.2 361.0C504.5 361.0 499.3 363.7 491.8 372.1L485.5 379.2L479.0 378.5C465.3 376.9 459.3 378.7 451.7 386.7C444.0 394.7 442.7 395.3 435.6 392.9C422.1 388.3 413.5 389.7 403.5 398.0C400.2 400.8 396.6 403.0 395.5 403.0C394.4 403.0 391.2 401.2 388.5 398.9C380.5 392.3 378.5 391.5 369.0 391.6C362.5 391.6 359.5 392.1 356.1 393.7C350.6 396.4 349.9 396.1 342.4 388.3C334.1 379.8 331.4 378.8 317.7 379.2L306.7 379.5L303.5 375.0C294.1 361.6 276.2 360.2 265.5 372.1C260.7 377.5 261.1 380.0 267.0 380.0C267.9 380.0 270.9 380.9 273.6 382.1C282.0 385.7 287.4 388.1 289.0 388.9C299.5 394.4 329.2 404.3 344.7 407.5C348.7 408.3 353.9 409.4 356.3 410.1C360.7 411.2 387.0 413.6 396.5 413.8C399.2 413.9 409.1 413.3 418.5 412.5ZM322.9 364.9C324.8 364.2 326.2 363.0 326.5 361.7C326.7 360.5 327.4 357.1 328.0 354.1C329.6 345.9 334.5 337.6 341.7 331.1C349.8 323.6 357.1 320.7 369.2 320.2L377.8 319.8L385.4 326.8C399.6 340.0 410.2 344.3 429.0 344.2C442.7 344.2 449.9 342.5 461.5 336.8C469.9 332.7 470.8 332.1 478.1 326.4C511.3 299.9 523.1 250.7 505.7 210.5C491.7 178.0 457.1 168.3 432.9 190.1C425.1 197.2 418.3 196.3 411.5 187.3C405.9 180.1 405.9 179.5 405.4 114.5C405.2 81.5 404.6 54.2 404.1 53.7C403.6 53.2 401.5 53.0 399.4 53.2L395.5 53.5L395.5 117.0L395.5 180.5L398.8 187.3C402.1 194.0 408.3 200.8 415.0 205.3C419.7 208.3 422.6 214.3 425.6 226.4C433.6 259.5 420.8 289.7 393.1 303.3C386.8 306.3 386.0 306.5 376.5 306.2C371.0 306.1 363.6 306.5 360.1 307.1C336.8 311.4 317.6 332.4 315.4 356.1C314.5 365.5 316.0 367.3 322.9 364.9Z\"/></svg>"
  };
  var APP_LOGO = function (w) { return "<svg width=\"" + w + "\" height=\"" + w + "\" viewBox=\"140 112 591 591\"><path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M383.2 681.3C376.9 678.4 371.3 672.8 357.1 655.6C351.3 648.5 340.5 635.4 333.2 626.6C325.9 617.7 316.4 606.2 312.0 600.9C300.7 587.1 298.5 579.8 303.0 571.0C304.1 568.8 305.0 566.3 305.0 565.4C305.0 561.5 286.9 543.2 268.0 528.0C246.2 510.6 230.8 492.8 222.0 475.0C220.2 471.4 218.4 467.8 218.0 467.0C217.6 466.2 216.0 461.2 214.4 456.0C210.5 442.9 210.3 421.7 213.9 410.0C223.1 380.2 247.9 359.5 278.9 355.9C303.3 353.0 328.1 358.1 356.5 372.0C374.2 380.6 386.8 389.1 409.5 407.5C419.4 415.6 431.6 425.2 436.5 428.9C465.2 450.4 491.0 451.5 501.3 431.6C504.2 425.9 504.4 424.9 504.4 415.0C504.3 402.8 501.4 391.8 493.5 374.5C476.9 337.6 471.4 305.9 475.5 269.4C477.8 248.7 479.9 245.0 486.7 249.8C489.2 251.4 501.8 255.4 507.5 256.2C509.9 256.6 509.9 256.8 507.7 276.8C504.5 305.6 508.8 329.8 522.5 360.5C526.8 370.2 527.9 373.1 529.8 379.0C536.1 398.2 537.5 407.2 536.6 421.9C534.1 460.8 501.9 484.3 461.5 476.5C438.8 472.2 418.6 459.4 378.8 424.1C377.2 422.8 374.9 421.0 373.6 420.1C372.3 419.2 367.9 416.3 363.9 413.5C354.8 407.4 335.7 397.6 327.6 394.8C287.9 381.4 259.6 387.7 247.4 412.8C243.2 421.5 242.7 438.4 246.4 449.2C253.9 470.7 261.7 479.9 300.0 512.1C303.5 515.1 311.6 523.4 317.9 530.5L329.3 543.5L337.2 543.2C350.6 542.6 351.8 543.6 384.5 582.5C394.0 593.8 401.3 602.3 418.5 622.5C428.9 634.6 431.3 640.0 431.4 651.0C431.4 658.4 431.1 660.2 428.6 665.3C424.9 672.7 418.9 678.6 411.9 681.6C404.0 685.0 390.7 684.9 383.2 681.3ZM500.5 248.8C485.3 243.7 483.1 242.3 484.8 238.5C486.2 235.5 487.8 235.4 492.8 237.9C494.8 238.9 499.0 240.3 502.0 241.0C509.1 242.6 511.0 243.7 511.0 245.8C511.0 249.8 506.9 250.9 500.5 248.8ZM510.0 237.1C509.2 236.6 506.5 236.0 504.0 235.7C501.5 235.3 497.7 234.2 495.5 233.0C493.4 231.9 491.1 231.0 490.4 231.0C489.8 231.0 488.5 230.1 487.5 229.0C485.4 226.7 485.7 225.1 490.7 214.0C493.3 208.0 493.2 208.3 497.9 199.5C506.6 183.4 509.7 180.6 511.9 187.2C513.4 191.8 521.0 200.2 527.0 203.9C532.5 207.3 532.9 208.5 530.2 212.1C527.1 216.0 520.3 228.3 519.7 231.0C518.4 236.3 513.8 239.2 510.0 237.1ZM627.7 212.6C611.0 203.2 609.5 202.1 610.4 199.2C611.6 195.4 614.0 196.0 625.8 202.9C648.8 216.3 649.3 216.7 646.9 219.6C645.0 221.9 643.0 221.2 627.7 212.6ZM569.5 200.0C555.2 193.6 549.2 193.5 542.0 199.5C537.5 203.3 534.9 203.8 533.0 201.5C532.3 200.7 531.1 200.0 530.3 200.0C527.8 200.0 518.3 189.5 515.5 183.6C512.1 176.3 512.6 174.3 519.2 169.2C537.0 155.7 556.8 153.5 580.0 162.7C594.7 168.5 598.9 173.7 597.0 183.8C595.5 191.2 591.2 198.2 586.0 201.5C580.8 204.8 580.1 204.7 569.5 200.0ZM587.1 194.0C595.4 184.2 593.2 168.7 584.4 174.4C577.3 179.1 573.6 191.8 578.1 196.6C581.1 199.8 582.5 199.4 587.1 194.0ZM616.2 182.9C615.6 182.2 615.0 180.6 615.0 179.4C615.0 175.6 616.0 175.4 645.9 171.4C657.7 169.8 658.4 169.8 659.6 171.5C660.5 172.7 660.6 173.9 660.0 175.0C659.1 176.7 657.2 177.2 633.5 181.0C626.9 182.1 620.6 183.2 619.5 183.5C618.4 183.8 616.9 183.5 616.2 182.9ZM605.0 165.5C603.0 163.0 604.1 161.6 618.8 148.4C638.2 130.9 637.6 131.4 639.5 133.0C640.3 133.7 641.0 135.0 641.0 136.0C641.0 137.9 609.7 167.0 607.6 167.0C606.9 167.0 605.7 166.3 605.0 165.5Z\"/></svg>"; };
  function draftInfo(st) {
    if (!st || !st.sections) return null;
    var n = 0; Object.keys(st.sections).forEach(function (k) { n += ((st.sections[k] || {}).findings || []).length; });
    var fr = (st.frascos || []).length;
    // sin hallazgos ni frascos, igual es un informe en curso si hay algo escrito o editado (nota, indicación, conclusión propia…)
    var ed = !n && !fr && ((st.conclExtra || []).some(function (c) { return c && h.has(c.text); }) || Object.keys(st.conclOv || {}).length > 0 || Object.keys(st.sections).some(function (k) {
      var s = SEC[k], ss = st.sections[k]; if (!s || !ss) return false; if (h.has(ss.note)) return true;
      try { return JSON.stringify(ss.v) !== JSON.stringify(Object.assign({}, ss.v, secDefaults(s, st.exam))); } catch (e) { return false; }
    }));
    return (n || fr || ed) ? { n: n, fr: fr, exam: st.exam, ed: ed } : null;
  }
  // Informe normal en 1 clic: examen completo normal (todas las secciones normales y el cierre activo).
  // Respeta la misma lógica que las plantillas: borra datos del paciente y deja Ctrl+Z para recuperar.
  var NORMAL_RETIRO = null; // dato medido: se deja vacío para no falsear indicadores de calidad
  var NORMAL_LABEL = { eda: 'EDA normal', colono: 'Colonoscopia normal (Boston 9)', ambos: 'EDA + colonoscopia normales' };
  function normalState(ex) {
    var st = { exam: ex, sections: {}, frascos: [] };
    examList(ex).forEach(function (e) { sectionsOf(e).forEach(function (s) { st.sections[s.id] = { v: secDefaults(s, ex), findings: [], note: '' }; }); });
    footerSecs().forEach(function (s) { st.sections[s.id] = { v: secDefaults(s), findings: [], note: '', on: gusOn(footKey(s)) }; });
    if (examList(ex).indexOf('colono') >= 0 && st.sections.col_datos) {
      var cv = st.sections.col_datos.v, has = function (id) { return (SEC.col_datos.fields || []).some(function (f) { return f.id === id; }); };
      ['bost_d', 'bost_t', 'bost_i'].forEach(function (k) { if (has(k)) cv[k] = '3'; });
      if (has('alcance')) cv.alcance = 'ciego';
      if (has('ileo')) cv.ileo = 'Sí';
      if (has('retro')) cv.retro = 'Sí';
      if (NORMAL_RETIRO && has('retiro') && !h.has(cv.retiro)) cv.retiro = NORMAL_RETIRO;
    }
    return st;
  }
  // cargar una plantilla = informe nuevo: borra los datos del paciente anterior; Ctrl+Z trae también al paciente
  function loadFresh(st, label) { snapshot(); var prev = undoStack.pop(); resetPatient(); loadState(st, label); if (prev && undoStack.length) undoStack[undoStack.length - 1] = prev; }
  function loadNormal(ex) {
    if (tplEdit) endTplEdit();
    snapshot(); var prev = undoStack.pop(); // Ctrl+Z debe traer también los datos del paciente anterior
    resetPatient();
    if ($('#home')) hideHome();
    var ea = estUlt; loadState(normalState(ex), NORMAL_LABEL[ex] || 'Informe normal');
    if (prev && undoStack.length) undoStack[undoStack.length - 1] = prev;
    window.scrollTo({ top: 0 });
    if (estAviso(ea, NORMAL_LABEL[ex])) return;
    toast(NORMAL_LABEL[ex] + ': informe completo normal. Edita solo lo distinto' + (examList(ex).indexOf('colono') >= 0 ? ' (anota el tiempo de retiro)' : '') + ' · Ctrl+Z para recuperar', 4200);
  }
  // frecuencia clínica de los escenarios (las 7 primeras se ven en el inicio)
  var TPL_RANK = ['pre_eda_dispepsia', 'pre_eda_gastropatia', 'pre_eda_esofagitis', 'pre_eda_atrofia_mi', 'pre_eda_anemia_celiaca', 'pre_eda_hda_ulcera_gastrica', 'pre_eda_hda_forrest_iia', 'pre_eda_varices_ligadura', 'pre_eda_screening_normal', 'pre_eda_erge', 'pre_eda_hda_sin_fuente', 'pre_eda_ligadura_programada', 'pre_eda_varices_gastricas', 'pre_eda_barrett_seattle',
    'pre_col_tamizaje_normal', 'pre_col_polipo_asa_fria', 'pre_col_polipos_multiples', 'pre_col_diverticulos', 'pre_col_hemorroides', 'pre_col_diarrea', 'pre_col_neoplasia', 'pre_col_hdb', 'pre_col_cu_control', 'pre_col_crohn_sescd',
    'pre_ambos_anemia', 'pre_ambos_tamizaje', 'pre_ambos_diarrea'];
  var homeKeyH = null;
  function showHome() {
    if (tplEdit) endTplEdit();
    var old = $('#home'); if (old) old.remove();
    document.body.classList.add('at-home');
    var ft = 0; try { ft = window.EndoUI.fotos.count(); } catch (e) { }
    var di = draftInfo(state) || (state && (ft || h.has(patient.nombre) || h.has(patient.rut)) ? { n: 0, fr: 0, exam: state.exam, ed: true } : null); // con fotos o paciente ya es un informe en curso
    var go = function (ex, cont) {
      var ea = null; if (!cont) { snapshot(); resetPatient(); ea = estUlt; estUlt = null; state = freshState(ex); } else { alDia(); ex = state.exam; } if (cont && state.exam !== ex) { moveFrascos(state.exam, ex); state.exam = ex; }
      hideHome(); renderAll(); if (!cont) estIni(); window.scrollTo({ top: 0 });
      if (!estAviso(ea, ex === 'colono' ? 'Colonoscopia nueva' : ex === 'ambos' ? 'EDA + colonoscopia nuevas' : 'EDA nueva')) toast(cont ? 'Continuando informe' : (ex === 'colono' ? 'Colonoscopia' : ex === 'ambos' ? 'EDA + Colonoscopia' : 'Endoscopia alta') + ': todo normal, agrega hallazgos');
      setTimeout(function () { var b = document.querySelector('.searchbtn'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { } }, 50);
    };
    var quick = function (ex) {
      var T = templates().filter(function (t) { return t.exam === ex; });
      var hidden = {}; T.forEach(function (t) { if (t.base) hidden[t.base] = 1; });
      var renT = function (id, nm) { nm = String(nm || '').trim(); if (!nm) return; var T2 = templates(); T2.forEach(function (t) { if (t.id === id) t.name = nm; }); lsSet(LS.tpl, T2); }; // una plantilla propia nunca queda sin nombre
      var names = lsGet(LS.tplName, {}); if (!isObj(names)) names = {};
      var own = T.filter(function (t) { return !t.base; }).map(function (t) { return { key: t.id, label: t.name, orig: null, rename: function (nm) { renT(t.id, nm); }, own: true, run: function () { hideHome(); loadState(t.state, t.name); }, edit: function () { editTpl(function () { hideHome(); loadState(t.state, t.name); startTplEdit({ id: t.id, name: t.name }); }); } }; });
      var fab = R.presets.filter(function (p) { return p.exam === ex; }).map(function (p) {
        var r = fab0(p); r.key = p.id; r.group = p.group || ''; r.kw = p.kw || '';
        if (r.mine) { var mid = r.mineId; r.orig = p.label; r.rename = function (nm) { renT(mid, nm || p.label); }; }
        else { if (names[p.id]) r.label = names[p.id]; r.orig = p.label; r.rename = function (nm) { var N = lsGet(LS.tplName, {}); if (!isObj(N)) N = {}; if (!nm || nm === p.label) delete N[p.id]; else N[p.id] = nm; lsSet(LS.tplName, N); }; }
        return r;
      });
      function fab0(p) {
        var mine = T.filter(function (t) { return t.base === p.id; })[0];
        if (mine) return { label: mine.name, mineId: mine.id, own: true, mine: true, run: function () { hideHome(); loadState(mine.state, mine.name); }, edit: function () { editTpl(function () { hideHome(); loadState(mine.state, mine.name); startTplEdit({ id: mine.id, base: p.id, name: mine.name }); }); } };
        return { label: p.label, run: function () { hideHome(); var st = clone(p.state || {}); st.exam = p.exam; st._fab = 1; loadState(st, p.label); }, edit: function () { editTpl(function () { hideHome(); var st = clone(p.state || {}); st.exam = p.exam; loadState(st, p.label); startTplEdit({ base: p.id, name: (lsGet(LS.tplName, {}) || {})[p.id] || p.label }); }); } };
      }
      // orden: primero las que más usas; a igualdad, por frecuencia clínica (TPL_RANK)
      var use = lsGet(LS.tplUse, {}); if (!isObj(use)) use = {};
      var list = fab.concat(own).map(function (q, i) { var rk = TPL_RANK.indexOf(q.key); return { q: q, u: Number(use[q.key]) || 0, r: rk < 0 ? 100 + i : rk }; })
        .sort(function (a, b) { return (b.u - a.u) || (a.r - b.r); }).map(function (x) { return x.q; });
      list.forEach(function (q) { var run0 = q.run, ed0 = q.edit; if (ed0) q.edit = ed0; var run = function () { snapshot(); var prev = undoStack.pop(); resetPatient(); run0(); if (prev && undoStack.length) undoStack[undoStack.length - 1] = prev; }; /* Ctrl+Z trae también el paciente, como loadFresh */ q.run = function () { var U = lsGet(LS.tplUse, {}); if (!isObj(U)) U = {}; U[q.key] = (Number(U[q.key]) || 0) + 1; lsSet(LS.tplUse, U); run(); }; });
      var CAP = ex === 'ambos' ? 3 : 7;
      var hq = el('div', { class: 'hq' }, [ex === 'ambos' ? null : el('button', { class: 'hnorm', type: 'button', 'data-normal': ex, html: '<span class="hnck">✓</span>' + esc(NORMAL_LABEL[ex]) + '<small>1 clic · todo normal</small>', title: 'Cargar ' + NORMAL_LABEL[ex] + ' completo y editar solo lo distinto', onclick: function (e) { e.stopPropagation(); loadNormal(ex); } }), el('span', { class: 'hql', text: 'Partir desde plantilla' })].concat(list.map(function (q, qi) {
        return q.row = el('span', { class: 'hqrow' + (qi >= CAP ? ' hqx' : '') }, [
          el('button', { class: 'hqb' + (q.own ? ' own' : ''), type: 'button', text: q.label, title: q.mine ? q.label + ' (tu versión)' : q.label, onclick: function (e) { e.stopPropagation(); q.run(); } }),
          el('button', { class: 'hqe', type: 'button', text: '⋯', title: 'Editar o cambiar el nombre', 'aria-label': 'Opciones de la plantilla ' + q.label, 'aria-haspopup': 'menu', onclick: function (e) { e.stopPropagation(); menuPl(e.currentTarget, q); }, onkeydown: function (e) { e.stopPropagation(); } })
        ]);
      })));
      // menú «⋯» de cada plantilla: editar y cambiar el nombre (antes, dos íconos por fila)
      function menuPl(b, q) {
        var o = $('.hqmenu'), mio = o && o._b === b; if (o) o._x(); if (mio) return;
        var it = function (t, fn) { return el('button', { type: 'button', role: 'menuitem', text: t, onclick: function (e) { e.stopPropagation(); m._x(); fn(); } }); };
        var m = el('div', { class: 'hqmenu', role: 'menu' }, [it('Editar plantilla', function () { q.edit(); }), it('Cambiar el nombre', function () { renameRow(b.parentNode, q); })]);
        m._b = b; m._x = function () { m.remove(); document.removeEventListener('pointerdown', fuera, true); };
        var fuera = function (e) { if (!m.contains(e.target) && e.target !== b) m._x(); };
        m.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); m._x(); b.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); (document.activeElement === m.firstChild ? m.lastChild : m.firstChild).focus(); } });
        ($('#home') || document.body).appendChild(m); var r = b.getBoundingClientRect();
        m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px'; m.style.top = (r.bottom + m.offsetHeight + 8 > window.innerHeight ? r.top - m.offsetHeight - 4 : r.bottom + 4) + 'px';
        document.addEventListener('pointerdown', fuera, true); m.firstChild.focus({ preventScroll: true });
        var hm = $('#home'); if (hm) { var y0 = hm.scrollTop; hm.addEventListener('scroll', function sc() { if (m.isConnected && Math.abs(hm.scrollTop - y0) < 24) return; hm.removeEventListener('scroll', sc); if (m.isConnected) m._x(); }); }
      }
      function renameRow(row, q) {
        if (!q.rename) return;
        var inp = el('input', { type: 'text', class: 'hqin', value: q.label, 'aria-label': 'Nuevo nombre' });
        var done = function (ok) { if (ok) { var nm = inp.value.trim(); q.rename(nm); toast(nm && nm !== q.orig ? 'Plantilla renombrada' : 'Nombre original restaurado'); } showHome(); };
        inp.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(true); } else if (e.key === 'Escape') { e.preventDefault(); done(false); } };
        inp.onclick = function (e) { e.stopPropagation(); };
        row.innerHTML = '';
        row.appendChild(inp);
        row.appendChild(el('button', { class: 'btn primary sm', type: 'button', text: 'Guardar', onclick: function (e) { e.stopPropagation(); done(true); } }));
        if (q.orig && q.label !== q.orig) row.appendChild(el('button', { class: 'btn ghost sm', type: 'button', text: '↺ Nombre original', title: q.orig, onclick: function (e) { e.stopPropagation(); inp.value = q.orig; done(true); } }));
        row.appendChild(el('button', { class: 'btn ghost sm', type: 'button', text: 'Cancelar', onclick: function (e) { e.stopPropagation(); done(false); } }));
        setTimeout(function () { inp.focus(); inp.select(); }, 0);
      }
      if (list.length > CAP) {
        var moreTxt = 'Ver más plantillas (' + (list.length - CAP) + ')', gs = [], heads = [];
        // desplegado: todas ordenadas por grupo (las propias primero), con buscador; plegado: vuelven las más usadas
        fab.forEach(function (q) { if (gs.indexOf(q.group) < 0) gs.push(q.group); });
        if (own.length) gs.unshift('Mis plantillas');
        var none = el('span', { class: 'hqnone', text: 'Ninguna plantilla con ese nombre.' });
        var fq = el('input', { type: 'text', class: 'hqq', placeholder: 'Buscar plantilla…', 'aria-label': 'Buscar plantilla de ' + (ex === 'ambos' ? 'EDA + Colonoscopia' : EXAMS[ex]) });
        var paint = function () {
          var op = hq.classList.contains('all'); heads.forEach(function (x) { x.remove(); }); heads = []; none.remove();
          if (!op) { list.forEach(function (q) { q.row.style.display = ''; hq.insertBefore(q.row, more); }); return; }
          var hits = 0;
          gs.forEach(function (g) {
            var L = list.filter(function (q) { return (q.group === undefined ? 'Mis plantillas' : q.group) === g; }), hd = el('span', { class: 'hqg', text: g }), n = 0;
            heads.push(hd); hq.insertBefore(hd, more);
            L.forEach(function (q) { var ok = tplHit(q, fq.value); if (ok) n++; q.row.style.display = ok ? '' : 'none'; hq.insertBefore(q.row, more); });
            if (!n) hd.style.display = 'none'; hits += n;
          });
          if (!hits) hq.insertBefore(none, more);
        };
        var setOpen = function (op) { hq.classList.toggle('all', op); more.textContent = op ? 'Ver menos' : moreTxt; if (!op) fq.value = ''; paint(); };
        var more = el('button', { class: 'hqmore', type: 'button', text: moreTxt, title: 'Mostrar todas las plantillas', onclick: function (e) { e.stopPropagation(); setOpen(!hq.classList.contains('all')); } });
        more.addEventListener('keydown', function (e) { e.stopPropagation(); });
        fq.onclick = function (e) { e.stopPropagation(); };
        fq.oninput = function () { if (!hq.classList.contains('all')) setOpen(true); else paint(); };
        fq.onkeydown = function (e) {
          e.stopPropagation();
          if (e.key === 'Escape' && fq.value) { e.preventDefault(); fq.value = ''; paint(); }
          else if (e.key === 'Enter' && fq.value.trim()) { e.preventDefault(); var vis = list.filter(function (q) { return q.row.style.display !== 'none'; }); if (vis.length === 1) vis[0].run(); else if (vis.length) vis.sort(function (a, b) { return a.row.compareDocumentPosition(b.row) & 4 ? -1 : 1; })[0].row.querySelector('.hqb').focus(); }
        };
        hq.insertBefore(fq, hq.querySelector('.hqrow'));
        hq.appendChild(more);
      }
      return hq;
    };
    var card = function (ex, title, sub, key) {
      var c = el('div', { class: 'hcard', role: 'button', tabindex: '0', 'data-home': ex, onclick: function () { go(ex); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(ex); } } }, [
        el('div', { class: 'hico', html: HOME_ICON[ex] }),
        el('div', { class: 'htx' }, [el('div', { class: 'htt', text: title }), el('div', { class: 'hsub', text: sub })]),
        el('span', { class: 'hkey', text: key }),
        el('div', { class: 'hgo', text: 'Nuevo informe →' }),
        quick(ex)]);
      return c;
    };
    var curso = [];
    if (di) curso.push(el('button', { class: 'hcont', type: 'button', html: '<span><b>Continuar informe en curso</b><small>' + (EXAMS[di.exam] || 'EDA + Colonoscopia') + ' · ' + (di.ed ? 'datos editados' : di.n + (di.n === 1 ? ' hallazgo' : ' hallazgos')) + (di.fr ? ' · ' + di.fr + (di.fr === 1 ? ' frasco' : ' frascos') : '') + '</small></span><span class="hkey">C</span>', onclick: function () { go(di.exam, true); }}));
    estL().forEach(function (x) {
      var q = estNombre(x), w = el('div', { class: 'hestw' }, [
        el('button', { class: 'hcont hest', type: 'button', title: 'Seguir este informe donde lo dejaste', onclick: function () { estRetoma(x.s._rid); } }, [el('span', {}, [el('b', { text: q.exam + ' a medias' }), el('small', { text: q.det + ' · ' + (q.hace < 1 ? 'recién' : q.hace < 60 ? 'hace ' + q.hace + ' min' : 'hace ' + Math.round(q.hace / 60) + ' h') })])]),
        el('button', { class: 'hestx', type: 'button', text: '✕', title: 'Descartar este informe', 'aria-label': 'Descartar ' + q.exam + ' a medias', onclick: function (e) {
          var b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '¿Descartar?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = '✕'; } }, 3000); return; }
          var y = estSaca(x.s._rid); if (y) estSuelta(y); w.remove();
        } })]);
      curso.push(w);
    });
    var ov = el('div', { id: 'home', class: 'home', role: 'dialog', 'aria-label': 'Elegir examen' }, [
      el('div', { class: 'hin' }, [
        // esquina superior derecha: aviso de actualización (lo llena features/actualizar.js), usuario (perfil.js) y Ajustes (v1.2.18, Lucho)
        el('div', { class: 'hcorner' }, [el('span', { class: 'hupd' }), el('button', { class: 'btn ghost hcfg', type: 'button', html: SVG.gear, title: 'Ajustes', 'aria-label': 'Ajustes', onclick: function () { openSettings(); } }), el('button', { class: 'btn ghost hexit', type: 'button', html: SVG.exit + '<span>Salir</span>', title: 'Salir: bloquea EndoInforme (pide la clave para volver)', onclick: function () { salir(); } })]),
        el('div', { class: 'hbrand', html: '<span class="hlogo">' + APP_LOGO(26) + '</span><span><b>EndoInforme</b><small>Informes endoscópicos en clics</small></span>' }),
        el('h1', { class: 'hh', text: '¿Qué vas a informar?' }),
        el('p', { class: 'hp', text: 'Elige el examen. Parte con un informe normal completo y solo agregas los hallazgos.' }),
        curso.length ? el('div', { class: 'hcurso', role: 'group', 'aria-label': 'Informes a medias' }, curso) : null,
        el('div', { class: 'hgrid' }, [
          card('eda', 'Endoscopia alta', 'EDA · esófago, estómago y duodeno', '1'),
          card('colono', 'Colonoscopia', 'Íleon, colon y recto', '2')]),
        el('div', { class: 'hrow' }, [
          // "normales" en 1 clic también para el combinado (con Boston 9, ciego e ileoscopia, como Colonoscopia normal) (UX-4)
          el('div', { class: 'hbothw' }, [el('button', { class: 'hboth', type: 'button', html: HOME_ICON.ambos + '<span><b>EDA + Colonoscopia</b><small>Mismo paciente, un informe</small></span><span class="hkey">3</span>', onclick: function () { go('ambos'); } }),
            el('button', { class: 'hnorm', type: 'button', 'data-normal': 'ambos', html: '<span class="hnck">✓</span>' + esc(NORMAL_LABEL.ambos) + '<small>1 clic · Boston 9</small>', title: 'Cargar ' + NORMAL_LABEL.ambos + ' completos y editar solo lo distinto', onclick: function (e) { e.stopPropagation(); loadNormal('ambos'); } }), quick('ambos')])]),
        el('p', { class: 'hfoot', text: 'Tus datos quedan solo en este computador · Funciona sin internet' })])]);
    document.body.appendChild(ov);
    if (homeKeyH) document.removeEventListener('keydown', homeKeyH, true); // un solo listener del Inicio (no se acumulan al redibujarlo)
    var keyH = homeKeyH = function (e) {
      if (!$('#home')) { homeKeyH = null; return document.removeEventListener('keydown', keyH, true); }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tg = e.target; if (tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable)) return; // escribiendo (p. ej. renombrar plantilla): no son atajos
      if (document.querySelector('.acclock, .usrov, .ov, .calov, .repov')) return; // teclas de la clave o de otra ventana (Espejo, Línea de vida, Reportar…): no elegir examen
      var m = { '1': 'eda', '2': 'colono', '3': 'ambos' }[e.key];
      if (m) { e.preventDefault(); e.stopPropagation(); go(m); }
      else if ((e.key === 'c' || e.key === 'C') && di) { e.preventDefault(); e.stopPropagation(); go(di.exam, true); }
      else if (e.key === 'Escape' && di) { e.preventDefault(); e.stopPropagation(); go(di.exam, true); }
    };
    document.addEventListener('keydown', keyH, true);
    setTimeout(function () { var f = ov.querySelector('.hcard'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { } }, 30);
  }
  function hideHome() { var h = $('#home'); if (h) { h.classList.add('out'); setTimeout(function () { h.remove(); }, 180); } document.body.classList.remove('at-home'); }
  // ---------- boot ----------
  function applyTheme() { var t = settings.theme === 'dark' ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); } // parte en claro (no sigue el tema del sistema); si el usuario elige oscuro con la lunita, se recuerda (Lucho, 2026-11-28)
  function mview(v) {
    document.body.classList.toggle('m-ed', v === 'ed'); document.body.classList.toggle('m-pv', v === 'pv');
    Array.prototype.forEach.call(document.querySelectorAll('#mtabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
    window.scrollTo(0, 0);
  }
  function mcount() { var c = $('#mtcount'); if (!c) return; var n = 0; Object.keys(state.sections).forEach(function (k) { n += state.sections[k].findings.length; }); c.textContent = n ? n : ''; }
  // Mini tutorial al primer uso
  // Mini tutorial al primer uso: solo al entrar al editor desde el inicio, nunca encima de un buscador/ventana abierta
  var tourT = null, tourDone = false, kbCopyAt = 0;
  function copyBtnVis() { var c = [copyBtns.fab, copyBtns.all].filter(function (b) { return b && b.offsetParent !== null; })[0]; return c || null; }
  function maybeTour(force) {
    clearTimeout(tourT);
    if (!force && (settings.noTour || tourDone || $('.tour') || (window.EndoUI.primer && window.EndoUI.primer.hecho))) return;
    // esperar a que se cierre el inicio, el buscador o cualquier ventana; y a que el usuario no esté escribiendo
    var busy = $('#home:not(.out)') || $('.ov') || $('.scpop') || $('.calcov') || $('.lbx') || $('#toast.show') || $('.prim') || $('.acclock');
    if (busy) { tourT = setTimeout(function () { maybeTour(force); }, 700); return; }
    tourDone = true;
    var steps = [
      { sel: '.searchbtn', t: 'Buscador (Ctrl+K)', d: 'Escribe lo que viste, por ejemplo "la b", "hernia 4 cm" o "polipo 8 sigmoides", y queda agregado con sus datos.' },
      { sel: '.sec .hd .btn.primary, .sec', t: 'Todo normal + excepciones', d: 'Cada sección parte normal. Tócala o usa "+ Hallazgo" solo donde encontraste algo.' },
      { sel: '.fab, #pvbar .btn.primary', t: 'Copiar informe', d: 'Ctrl+Enter copia el informe (con títulos en negrita al pegar en Word). Abajo de la hoja verás qué falta confirmar.' }
    ];
    var i = 0, box = el('div', { class: 'tour', role: 'dialog', 'aria-label': 'Tutorial' });
    document.body.appendChild(box);
    function end(never) { box.remove(); document.removeEventListener('keydown', onEsc, true); Array.prototype.forEach.call(document.querySelectorAll('.tourhl'), function (x) { x.classList.remove('tourhl'); }); if (never) { settings.noTour = true; lsSet(LS.set, settings); } }
    // Esc cierra el tutorial (queda como visto; se puede volver a ver en Ajustes), salvo que haya otra ventana encima
    function onEsc(e) { if (e.key === 'Escape' && box.isConnected && !$('.ov')) { e.preventDefault(); e.stopPropagation(); end(true); } }
    document.addEventListener('keydown', onEsc, true);
    var y0 = window.scrollY, onOut = function (e) { if (!box.isConnected) return done(); if (!box.contains(e.target)) { end(true); done(); } }, onScr = function () { if (!box.isConnected) return done(); if (Math.abs(window.scrollY - y0) > 100) { end(true); done(); } }, done = function () { document.removeEventListener('pointerdown', onOut, true); window.removeEventListener('scroll', onScr, true); };
    setTimeout(function () { document.addEventListener('pointerdown', onOut, true); window.addEventListener('scroll', onScr, true); }, 300);
    box._end = function () { end(false); };
    function show() {
      Array.prototype.forEach.call(document.querySelectorAll('.tourhl'), function (x) { x.classList.remove('tourhl'); });
      var st = steps[i], tg = null; st.sel.split(',').some(function (q) { var e = document.querySelector(q.trim()); if (e && e.offsetParent !== null) { tg = e; return true; } });
      box.innerHTML = ''; box.style.transform = ''; box.appendChild(el('button', { type: 'button', class: 'tourx', 'aria-label': 'Cerrar tutorial', text: '✕', onclick: function () { end(true); } })); box.appendChild(el('div', { class: 'tn', text: (i + 1) + ' de ' + steps.length }));
      box.appendChild(el('b', { text: st.t })); box.appendChild(el('p', { text: st.d }));
      box.appendChild(el('div', { class: 'tb' }, [
        el('button', { type: 'button', class: 'btn ghost sm', text: 'No volver a mostrar', onclick: function () { end(true); } }),
        el('button', { type: 'button', class: 'btn sm', text: i < steps.length - 1 ? 'Siguiente' : 'Listo', onclick: function () { if (++i < steps.length) show(); else end(true); } })
      ]));
      var W = window.innerWidth, H = window.innerHeight, bw = Math.min(300, W - 32); box.style.width = bw + 'px';
      var top, left;
      if (tg) {
        tg.classList.add('tourhl'); var r = tg.getBoundingClientRect(), bh = box.offsetHeight || 170;
        top = r.bottom + 10; if (top + bh > H - 10) top = Math.max(10, r.top - bh - 10);
        left = Math.max(16, Math.min(W - bw - 16, r.left));
        // nunca tapar "Copiar informe" (salvo en el paso que lo muestra)
        var cb = copyBtnVis();
        if (cb && cb !== tg && !tg.contains(cb)) {
          var c = cb.getBoundingClientRect(), hit = function () { return left < c.right + 8 && left + bw > c.left - 8 && top < c.bottom + 8 && top + bh > c.top - 8; };
          if (hit()) { left = c.left - bw - 16; if (left < 16) { left = Math.max(16, Math.min(W - bw - 16, r.left)); top = Math.max(top, c.bottom + 12); } }
          if (hit()) top = c.bottom + 12;
        }
      } else { top = Math.round(H * 0.3); left = Math.round((W - bw) / 2); }
      box.style.top = top + 'px'; box.style.left = left + 'px';
    }
    show();
  }
  // ---------- accesibilidad: estados ARIA sincronizados con las clases (chips, interruptores, campos sin rótulo) ----------
  function fldLabel(x) {
    var f = x.closest && x.closest('.fld'), l = f ? f.querySelector(':scope > label') : null;
    if (l && l.querySelector('.enmapa')) { l = l.cloneNode(true); l.querySelector('.enmapa').remove(); }
    return l ? l.textContent.replace(/ⓘ/g, '').replace(/\s+/g, ' ').trim() : '';
  }
  function a11yPass() {
    var q = function (s) { return document.querySelectorAll(s); }, set = function (e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
    Array.prototype.forEach.call(q('.chip'), function (b) { if (b.closest('.numrow')) return; set(b, 'aria-pressed', b.classList.contains('on') ? 'true' : 'false'); });
    Array.prototype.forEach.call(q('.chips'), function (w) { if (!w.hasAttribute('role')) { w.setAttribute('role', 'group'); var l = fldLabel(w); if (l) w.setAttribute('aria-label', l); } });
    Array.prototype.forEach.call(q('.tgl'), function (t) {
      set(t, 'role', 'switch'); set(t, 'aria-checked', t.classList.contains('on') ? 'true' : 'false');
      if (!t.hasAttribute('tabindex')) { t.setAttribute('tabindex', '0'); t.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); t.click(); } }); }
      if (!t.hasAttribute('aria-label')) { var l = fldLabel(t); if (l) t.setAttribute('aria-label', l); }
    });
    Array.prototype.forEach.call(q('input:not([type=hidden]):not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]), select:not([aria-label])'), function (i) {
      if (i.closest('label') || (i.id && document.querySelector('label[for="' + i.id + '"]'))) return;
      var l = fldLabel(i) || i.getAttribute('placeholder') || i.getAttribute('title') || (i.type === 'file' ? 'Elegir archivo' : '');
      if (l) i.setAttribute('aria-label', l.replace(/…$/, ''));
    });
  }
  function a11yInit() {
    if (!('MutationObserver' in window)) return;
    var mo = new MutationObserver(function () { try { a11yPass(); } catch (e) { } });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    a11yPass();
  }
  function boot() {
    applyTheme();
    var d = lsGet(LS.draft, null), dT = 0; try { DRR = localStorage.getItem(LS.draft + 'R') || ''; } catch (e) { } try { dT = +localStorage.getItem(LS.draft + 'T') || 0; } catch (e) { }
    if (d && !dT) { dT = Date.now(); try { localStorage.setItem(LS.draft + 'T', String(dT)); } catch (e) { } } // borrador de una versión anterior (sin fecha): se conserva y empieza a contar desde ahora
    if (d && !(Date.now() - dT < DRAFT_MAX)) { d = null; try { localStorage.removeItem(LS.draft); localStorage.removeItem(LS.draft + 'T'); } catch (e) { } } // vencido (24 h)
    try { state = d && d.sections ? ensure(d) : freshState('eda'); } catch (e) { state = freshState('eda'); }
    DRT = dT; estL().forEach(function (x) { if (x.s._rid !== state._rid) return; var q = quien(state, x.s); if (q === 'b') state = ensure(clone(x.s)); else if (q === 'ab') x.s = otroId(x.s); }); if (EST.some(function (x) { return x.s._rid === state._rid || x.s._r0 === state._rid; })) { ESTX[state._rid] = { _vv: state._vv }; EST = EST.filter(function (x) { return x.s._rid !== state._rid; }); estSave(); } // el que está en curso no está además en la mesa, con una versión anterior
    var top = $('#top');
    top.innerHTML = '';
    top.appendChild(el('div', { class: 'brand', html: '<span class="logo">' + APP_LOGO(22) + '</span><span>EndoInforme<small>informes endoscópicos en clics</small></span>' }));
    top.appendChild(el('button', { class: 'btn ghost homebtn', type: 'button', html: SVG.file + 'Nuevo', title: 'Nuevo informe o volver al inicio (Alt+N)', 'aria-label': 'Nuevo informe', 'aria-keyshortcuts': 'Alt+N', onclick: showHome }));
    var seg = el('div', { class: 'seg' });
    [['eda', 'EDA'], ['colono', 'Colonoscopia'], ['ambos', 'EDA + Colono']].forEach(function (x) {
      seg.appendChild(el('button', { type: 'button', 'data-ex': x[0], text: x[1], onclick: function () { if (state.exam === x[0]) return; snapshot(); var prev = state.exam; moveFrascos(prev, x[0]); state.exam = x[0]; renderAll(); } }));
    });
    top.appendChild(seg);
    top.appendChild(el('button', { class: 'searchbtn', type: 'button', html: SVG.search + '<span>Buscar y agregar hallazgo…</span><span class="kbd">Ctrl K</span>', onclick: function () { openPalette(); } }));
    top.appendChild(el('div', { class: 'tb' }, [
      el('button', { class: 'btn', type: 'button', html: SVG.tpl + '<span class="tbl">Plantillas</span>', title: 'Plantillas', 'aria-label': 'Plantillas', onclick: openTemplates }),
      el('button', { class: 'btn ghost', type: 'button', html: SVG.undo, title: 'Deshacer (Ctrl+Z)', onclick: undo }),
      el('button', { class: 'btn ghost', type: 'button', html: SVG.moon, title: 'Tema claro/oscuro', onclick: function () { settings.theme = settings.theme === 'dark' ? 'light' : 'dark'; lsSet(LS.set, settings); applyTheme(); toast(settings.theme === 'dark' ? 'Modo oscuro' : 'Modo claro'); } }),
      el('button', { class: 'btn ghost', type: 'button', html: SVG.gear, title: 'Ajustes', 'aria-label': 'Ajustes', onclick: openSettings }),
      el('button', { class: 'btn ghost tbexit', type: 'button', html: SVG.exit + '<span>Salir</span>', title: 'Salir: bloquea EndoInforme (pide la clave para volver)', onclick: function () { salir(); } })]));
    if (!$('#memb')) { var pp = $('#paper'); pp.parentNode.insertBefore(el('div', { id: 'memb', class: 'memb' }), pp); }
    if (!$('#qual')) { var st0 = $('#stat'); st0.parentNode.insertBefore(el('div', { id: 'qual', class: 'qual' }), st0); }
    renderMemb();
    var bar = $('#pvbar');
    bar.innerHTML = '';
    bar.appendChild(copyBtns.all = el('button', { class: 'btn primary big', type: 'button', html: SVG.copy + 'Copiar informe', title: 'Copiar informe (Ctrl Enter)', onclick: function () { copy(); } }));
    // Una sola acción grande (Copiar informe); el resto en un menú pequeño al lado
    var pvList = el('div', { class: 'pvlist', role: 'menu' });
    var pvMenu = el('div', { class: 'pvmenu' }, [el('button', { class: 'btn pvmore', type: 'button', 'aria-label': 'Más', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'Más: revisar, copiar por partes, hoja del médico, película', html: '<span>Más</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>', onclick: function (e) { e.stopPropagation(); pvToggle(); } }), pvList]);
    var pvToggle = function (on) { on = on == null ? !pvMenu.classList.contains('open') : on; pvMenu.classList.toggle('open', on); pvMenu.firstChild.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { var f = pvList.querySelector('button'); if (f) try { f.focus({ preventScroll: true }); } catch (x) { } } };
    document.addEventListener('click', function (e) { if (!pvMenu.contains(e.target)) pvToggle(false); });
    pvMenu.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pvMenu.classList.contains('open')) { e.preventDefault(); e.stopPropagation(); pvToggle(false); pvMenu.firstChild.focus(); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pvMenu.classList.contains('open')) { e.preventDefault(); var bs = Array.prototype.slice.call(pvList.querySelectorAll('button')), i = bs.indexOf(document.activeElement); i = e.key === 'ArrowDown' ? Math.min(bs.length - 1, i + 1) : Math.max(0, i - 1); bs[i].focus(); } });
    pvList.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(function () { pvToggle(false); }, 0); });
    pvList.appendChild(copyBtns.body = el('button', { class: 'pvi cpart', type: 'button', role: 'menuitem', html: SVG.copy + 'Copiar cuerpo', title: 'Copiar solo el cuerpo (sin datos ni conclusión)', onclick: function () { copy('body'); } }));
    pvList.appendChild(copyBtns.concl = el('button', { class: 'pvi cpart', type: 'button', role: 'menuitem', html: SVG.copy + 'Copiar conclusión', title: 'Copiar solo la conclusión', onclick: function () { copy('concl'); } }));
    // Panel con tres botones: Copiar, Imprimir o PDF y Más (Lucho, 2026-12-24: «Todas las de la lista»; antes, v1.2.35, iban Imprimir y Guardar PDF por separado)
    if (!window.ENDO_ARTIFACT) {
      bar.appendChild(el('button', { class: 'btn pvact', type: 'button', html: SVG.print + '<span>Imprimir o PDF</span>', title: 'Imprimir el informe o guardarlo como PDF (Ctrl+P)', onclick: function () { doPrint(); } }));
      pvList.appendChild(el('button', { class: 'pvi pvmed', type: 'button', role: 'menuitem', html: SVG.print + 'Imprimir solo la hoja del médico', title: 'Imprime solo la hoja aparte con las recomendaciones para el médico tratante', onclick: function () { if (!lastModel || !lastModel.medrec) return toast('Sin recomendaciones para el médico en este informe'); printMed(); } }));
    }
    bar.appendChild(pvMenu);
    // teléfono: botón flotante de copiar (la barra queda bajo el editor)
    var fab = copyBtns.fab = el('button', { class: 'btn primary fab', type: 'button', html: SVG.copy + 'Copiar informe', title: 'Copiar informe completo',
      style: 'position:fixed;z-index:40;right:calc(14px + env(safe-area-inset-right, 0px));box-shadow:0 6px 20px rgba(0,0,0,.22);border-radius:999px;padding:12px 18px;display:none',
      onclick: function () { copy(null, fab); } });
    document.body.appendChild(fab);
    var mq = window.matchMedia ? window.matchMedia('(max-width: 820px)') : null;
    var fabVis = function () { fab.style.display = mq && mq.matches ? 'inline-flex' : 'none'; };
    fabVis(); if (mq) { if (mq.addEventListener) mq.addEventListener('change', fabVis); else if (mq.addListener) mq.addListener(fabVis); }
    document.addEventListener('keydown', function (e) {
      var inField = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
      if ($('#home:not(.out)')) { var oh = document.querySelectorAll('.ov'); if (e.key === 'Escape' && !e.defaultPrevented && oh.length) { e.preventDefault(); oh[oh.length - 1].remove(); } return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('.ov')) openPalette(); }
      else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); if (!$('.ov')) copy(); else if (!$('.ov.guardov')) toast('Cierra esta ventana y copia'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !$('.ov')) { e.preventDefault(); copy(); if (!$('.ov')) kbCopyAt = Date.now(); }
      // Ctrl+Enter, Enter (costumbre de confirmar el aviso): si se copió directo, ese Enter no abre nada
      else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !inField && !$('.ov') && Date.now() - kbCopyAt < 2500) { e.preventDefault(); kbCopyAt = 0; }
      else if (e.key === '?' && !inField && !e.ctrlKey && !e.metaKey && !e.altKey && !$('.ov')) { var td = $('#rail .tipsd'); if (td) { e.preventDefault(); td.open = !td.open; } }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p' && !$('.ov') && !window.ENDO_ARTIFACT) { e.preventDefault(); doPrint(); }
      else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n' && !$('.ov')) { e.preventDefault(); showHome(); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && (!inField || document.activeElement._v0 === document.activeElement.value) && !$('.ov')) { e.preventDefault(); undo(); }
      else if (e.key === 'Escape') {
        var ov = document.querySelectorAll('.ov'); if (ov.length) { e.preventDefault(); ov[ov.length - 1].remove(); return; }
        var ae = document.activeElement, fc = ae && ae.closest ? ae.closest('.find') : null;
        if (fc) { e.preventDefault(); collapseFind(fc); }
        else if (inField) ae.blur();
      }
      else if (e.key === '/' && (!inField || (document.activeElement || {}).type === 'number') && !e.ctrlKey && !e.metaKey && !e.altKey && !$('.ov')) { e.preventDefault(); openPalette(); }
      else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !$('.ov')) { e.preventDefault(); jumpSection(e.key === 'ArrowDown' ? 1 : -1); }
    });
    // Ctrl+Z en un campo que aún no se editó deshace en el informe (no el texto de otro campo, p. ej. el RUT)
    document.addEventListener('focusin', function (e) { var t = e.target; if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) t._v0 = t.value; }, true);
    $('#paper').addEventListener('click', paperClick);
    window.addEventListener('beforeprint', updPrintHdr); updPrintHdr();
    // membrete impreso: un <input> no hace salto de línea → se imprime un texto espejo que sí puede partirse (nombres largos)
    var syncMfp = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.memb .mf input'), function (i) {
        var sp = i.nextElementSibling; if (!sp || !sp.classList.contains('mfp')) { sp = document.createElement('b'); sp.className = 'mfp'; i.parentNode.insertBefore(sp, i.nextSibling); }
        sp.textContent = i.value || ''; i.classList.toggle('hasv', !!i.value);
      });
    };
    window.addEventListener('beforeprint', function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); syncMfp(); });
    document.addEventListener('input', function (e) { if (e.target && e.target.closest && e.target.closest('.memb')) syncMfp(); });
    document.addEventListener('endo:newreport', function () { setTimeout(syncMfp, 0); });
    if (R.errors.length) console.warn('Registro:', R.errors);
    renderAll();
    if (!window.ENDO_NOHOME) showHome();
    var DESB = false; // Al abrir la app con clave: tras el primer desbloqueo siempre se parte en Inicio (el borrador queda en "Continuar informe en curso")
    if (!window.ENDO_NOHOME) document.addEventListener('endo:desbloqueo', function () { setTimeout(function () { if (window.EndoUI.primer && window.EndoUI.primer.trae()) return; if (DESB && !(window.EndoUI.primer && window.EndoUI.primer.uso && window.EndoUI.primer.uso())) return; DESB = true; if (!$('#home:not(.out)') && !$('.ov')) showHome(); }, 60); });
    // Pestañas Editar | Informe (pantallas angostas)
    if (!$('#mtabs')) {
      var mt = el('div', { id: 'mtabs', class: 'mtabs', role: 'tablist' }, [
        el('button', { type: 'button', class: 'on', 'data-v': 'ed', text: 'Editar', onclick: function () { mview('ed'); } }),
        el('button', { type: 'button', 'data-v': 'pv', html: 'Informe <b id="mtcount"></b>', onclick: function () { mview('pv'); } })
      ]);
      document.body.appendChild(mt); document.body.classList.add('m-ed');
    }
    a11yInit();
    setTimeout(maybeTour, 400);
  }
  window.addEventListener('beforeprint', function () { logReg(); });
  window.EndoUI = { logo: function (n) { return APP_LOGO(n); }, patient: function () { return Object.assign({}, patient); }, openSettings: function (g) { openSettings(g); }, regPanel: regPanel, regCount: function () { return regList().length; }, showHome: showHome, hideHome: hideHome, state: function () { return state; }, build: build, toText: function (p) { return toText(build(), p); }, addFinding: addFinding, loadState: loadState, loadNormal: loadNormal };
  // Probar algo sobre un informe de mentira (features/pegar.js: reconocer hallazgos del Word), sin tocar el que está abierto
  window.EndoUI.probar = function (exam, fn) { var old = state, cs = conclStale, ov = ovSkip; ovSkip = {}; state = freshState(exam); try { return fn(state); } finally { state = old; conclStale = cs; ovSkip = ov; } };
  window.EndoUI.huecos = huecos;
  window.EndoUI.rapido = { undoMarca: function () { return undoStack.length ? undoStack[undoStack.length - 1] : null; }, undoJunta: function (m) { var i = m == null ? -1 : undoStack.lastIndexOf(m); if (m != null && i < 0) return; undoStack.splice(i + 2); }, snapshot: snapshot, renderAll: renderAll, copy: function (p) { copy(p); }, addSydney: addSydney, SYDNEY: SYDNEY, newReport: function (ex) { if (tplEdit) endTplEdit(); snapshot(); resetPatient(); var ea = estUlt; estUlt = null; state = freshState(ex); hideHome(); renderAll(); estIni(); estAviso(ea, 'Informe nuevo'); }, undoGroup: function (fn) { snapshot(); var top = undoStack[undoStack.length - 1]; try { fn(); } finally { var i = undoStack.lastIndexOf(top); if (i >= 0) undoStack.splice(i + 1); } }, templates: function () { return templates(); }, resolver: function (o) { return openPalette(null, Object.assign({ headless: true }, o || {})); }, palQuery: function (q) { return palQuery(q); }, addFrasco: function (sitio, n, ex) { return addFrasco(sitio, n, true, true, ex); }, resetPatient: function () { resetPatient(); }, toast: function (m, ms, a) { toast(m, ms, a); } };
  window.EndoUI.mapa = { undo: undo, soloConcl: soloConcl, tight: unitTight, upper: upper, quickFields: quickFields, splitFields: splitFields, fieldCtx: fieldCtx, SEC: SEC, FIND: FIND, findingsFor: findingsFor, useCmp: useCmp, locChoices: locChoices, goFinding: goFinding, goSection: goSection, flashFind: flashFind, renderAll: renderAll, snapshot: snapshot, mview: mview, norm: norm, toast: function (m, ms, a) { toast(m, ms, a); } };
  window.EndoUI.ctx = { SEC: SEC, FIND: FIND, secDefaults: secDefaults, initVals: initVals, addFinding: addFinding, snapshot: snapshot, renderAll: renderAll, flashFind: flashFind, goSection: goSection, examList: examList, norm: norm, undoGroup: function (fn) { window.EndoUI.rapido.undoGroup(fn); }, toast: function (m, ms, a) { toast(m, ms, a); } };
  window.EndoUI.gustos = { on: gusOn, set: gusSet, poner: function (k, v) { if (GUS.indexOf(k) < 0) return; if (v === undefined) delete settings[k]; else settings[k] = v; lsSet(LS.set, settings); document.dispatchEvent(new CustomEvent('endo:gustos')); }, usuario: gusUser, lista: function () { return gusList().map(function (x) { return x[0]; }); } };
  window.EndoUI.enMemoria = function () { var con = function (p) { return isObj(p) && (h.has(p.nombre) || h.has(p.rut)); }, F = window.EndoUI.fotos; return con(patient) || !!(F && (F.count() || F.viene())) || estL().some(function (x) { return con(x.p) || !!x.f; }); }; // lo que se perdería al recargar
  window.EndoUI.est = { lista: estL, nombre: estNombre, retoma: estRetoma, descarta: function (rid) { var y = estSaca(rid); if (y) estSuelta(y); } };
  window.EndoUI.hoja = { faltan: function () { return { L: faltaL(), dc: dcPending() }; }, boton: copyBtnVis, guarda: function () { save(); }, qualityItems: qualityItems, qconfirm: function (x) { qOk(x); save(); renderQuality(); }, copy: function () { copy(); }, print: function () { doPrint(); }, goField: goField, refresh: function () { refresh(); }, settings: function () { return settings; }, staleFinds: staleFinds };
  window.EndoUI.campo = { un: unCampo, pon: ponFind, quita: quitaFind, frase: frase, ver: function (f, v, cx) { return showOk(f, v, cx); }, ctx: fieldCtx, enLapiz: enLapiz, viejo: viejo, supone: supone, dicho: dichoUid, ok: function (x) { snapshot(); qOk(x); save(); renderQuality(); }, opts: optsOrLocs, examList: function () { return examList(state.exam); }, secs: sectionsOf, plantilla: function () { return !!tplEdit; }, asistente: function () { qwStart(true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

// Módulo Esófago: secciones eda_datos (header) y esofago + hallazgos esofágicos benignos/no neoplásicos.
(function () {
  // ---------- utilidades locales ----------
  function n(h, x) { return h.num(x); }
  function adCm(h, cm) { return h.has(cm) ? 'a ' + h.cm(cm) + ' de la arcada dentaria' : ''; }
  function locPhrase(loc) {
    if (!loc) return '';
    if (/^tercio/.test(loc)) return 'el ' + loc;
    if (/^unión/.test(loc)) return 'la ' + loc;
    return loc;
  }
  // ["tercio medio","tercio inferior"] -> "en los tercios medio e inferior"
  function dondeVarios(h, arr) {
    arr = (arr || []).filter(h.has);
    if (!arr.length) return '';
    var ter = arr.filter(function (x) { return /^tercio/.test(x); }).map(function (x) { return x.replace('tercio ', ''); });
    var otros = arr.filter(function (x) { return !/^tercio/.test(x); }).map(locPhrase);
    var parts = [];
    if (ter.length === 3) parts.push('los tres tercios');
    else if (ter.length === 1) parts.push('el tercio ' + ter[0]);
    else if (ter.length > 1) parts.push('los tercios ' + yList(h, ter));
    parts = parts.concat(otros);
    return 'en ' + yList(h, parts);
  }
  // lista con "e" ante palabra que empieza con i/hi
  function yList(h, arr) {
    arr = (arr || []).filter(h.has);
    if (arr.length < 2) return arr.join('');
    var last = arr[arr.length - 1];
    var conj = /^(i|hi)[^aeou]/i.test(last) || /^(i|hi)$/i.test(last) ? 'e' : 'y';
    return h.list(arr, conj);
  }
  function lab(opts, v) {
    for (var i = 0; i < opts.length; i++) if (opts[i].v === v) return opts[i];
    return null;
  }
  // indicaciones al alta con control automático: las sugerencias al médico van en la hoja aparte (mismo criterio que lesiones.js altaCtrl)
  function altaCtrlE(ctx) {
    var a = ctx && ctx.sections && ctx.sections.alta;
    if (!a || !a.on) return false;
    var v = a.v || {}, ind = Array.isArray(v.ind) ? v.ind : ['control'];
    return ind.indexOf('control') >= 0 && (!v.control || v.control === 'auto');
  }
  function concl(h) { // une partes de conclusión sin huecos
    return Array.prototype.slice.call(arguments, 1).filter(h.has).join(' ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
  }
  // inicio de oración: "En el tercio medio, a 28 cm de la arcada dentaria," / "En el tercio medio"
  function lead(h, loc, cm) {
    var a = h.has(loc) ? 'en ' + locPhrase(loc) : '';
    var b = adCm(h, cm);
    if (a && b) return h.cap(a + ', ' + b + ',');
    if (b) return h.cap(b);
    return a ? h.cap(a) : 'En el esófago';
  }
  var LOCS = ['tercio superior', 'tercio medio', 'tercio inferior', 'unión esofagogástrica'];
  var EN_LOC = function (h, loc) { return h.has(loc) ? 'en ' + locPhrase(loc) : ''; };

  // =====================================================================
  // SECCIÓN: Datos del examen (header)
  // =====================================================================
  var INDIC = [
    { v: 'dispepsia', label: 'Dispepsia' },
    { v: 'ERGE', label: 'ERGE', hint: 'Enfermedad por reflujo gastroesofágico (pirosis, regurgitación)' },
    { v: 'anemia', label: 'Anemia', hint: 'Anemia / ferropenia en estudio' },
    { v: 'HDA', label: 'HDA', hint: 'Hemorragia digestiva alta (hematemesis, melena)' },
    { v: 'screening', label: 'Tamizaje cáncer gástrico', hint: 'Tamizaje de cáncer gástrico' },
    { v: 'erradicacion', label: 'Control erradicación H. pylori' },
    { v: 'diarrea', label: 'Diarrea crónica' },
    { v: 'celiaca', label: 'Sospecha celíaca', hint: 'Sospecha de enfermedad celíaca (serología positiva / clínica)' },
    { v: 'disfagia', label: 'Disfagia' },
    { v: 'peso', label: 'Baja de peso' },
    { v: 'varices', label: 'Tamizaje de várices', hint: 'Daño hepático crónico / pre-trasplante: tamizaje de várices esofágicas y gástricas' },
    { v: 'varices_ctrl', label: 'Control / ligadura programada', hint: 'Sesión programada de ligadura o control de erradicación de várices esofágicas' },
    { v: 'bariatrica', label: 'Bypass / bariátrica', hint: 'Evaluación pre o post cirugía bariátrica' },
    { v: 'postrat', label: 'Control post-tratamiento', hint: 'Control post resección endoscópica, ligadura, dilatación u otro tratamiento' },
    { v: 'metaplasia', label: 'Vigilancia metaplasia/atrofia', hint: 'Vigilancia de lesiones precursoras (OLGA/OLGIM, Barrett)' },
    { v: 'ulcera', label: 'Control de úlcera' },
    { v: 'vomitos', label: 'Vómitos' },
    { v: 'dolor', label: 'Epigastralgia' },
    { v: 'cuerpo', label: 'Cuerpo extraño', hint: 'Ingesta de cuerpo extraño / impactación alimentaria' },
    { v: 'gastrostomia', label: 'Gastrostomía', hint: 'Instalación de gastrostomía endoscópica percutánea' },
    { v: 'causticos', label: 'Ingesta de cáusticos', hint: 'Evaluación de lesión por cáusticos (Zargar), idealmente entre 12 y 48 h post ingesta' },
  ];
  var INDIC_TXT = {
    dispepsia: 'dispepsia', ERGE: 'enfermedad por reflujo gastroesofágico', anemia: 'anemia en estudio',
    HDA: 'hemorragia digestiva alta', screening: 'tamizaje de cáncer gástrico',
    erradicacion: 'control de erradicación de Helicobacter pylori', diarrea: 'diarrea crónica',
    celiaca: 'sospecha de enfermedad celíaca', disfagia: 'disfagia', peso: 'baja de peso en estudio',
    varices: 'tamizaje de várices esofágicas', varices_ctrl: 'control de várices esofágicas / ligadura programada', bariatrica: 'evaluación de cirugía bariátrica',
    postrat: 'control post-tratamiento endoscópico', metaplasia: 'vigilancia de lesiones precursoras',
    ulcera: 'control de úlcera péptica', vomitos: 'vómitos', dolor: 'epigastralgia',
    cuerpo: 'ingesta de cuerpo extraño', gastrostomia: 'instalación de gastrostomía endoscópica percutánea',
    causticos: 'ingesta de cáusticos',
  };

  var SEDANTES = ['midazolam', 'fentanilo', 'propofol', 'anestesista'];
  function sedOn(v, k) { var s = v.sedacion || []; return s.indexOf(k) >= 0 && s.indexOf('sin') < 0; }
  // EDA + colonoscopia en el mismo acto (ctx.exams si el motor lo entrega; si no, el estado de la app)
  function comboExam(ctx) {
    if (ctx && Array.isArray(ctx.exams)) return ctx.exams.indexOf('eda') >= 0 && ctx.exams.indexOf('colono') >= 0;
    try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); return !!(st && st.exam === 'ambos'); } catch (e) { return false; }
  }

  // ---- contexto clínico (urgencia / UCI) y campos de calidad comunes (ASA, horario, eventos, fotos) ----
  var CTX_URG = ['urgencia', 'UCI', 'pabellón'];
  function urgOn(v) { return CTX_URG.indexOf(v && v.contexto) >= 0; }
  var CTX_OPTS = [
    { v: 'ambulatorio', label: 'Ambulatorio', hint: 'Paciente agendado que llega desde su casa (no se escribe en el informe)' },
    { v: 'hospitalizado', label: 'Hospitalizado' },
    { v: 'urgencia', label: 'Urgencia', hint: 'Procedimiento de urgencia (servicio de urgencia o sala)' },
    { v: 'UCI', label: 'UCI', hint: 'Paciente en Unidad de Cuidados Intensivos' },
    { v: 'pabellón', label: 'Pabellón', hint: 'Procedimiento realizado en pabellón' }];
  var CTX_TXT = { hospitalizado: 'Paciente hospitalizado', urgencia: 'Servicio de Urgencias', UCI: 'Paciente hospitalizado en UCI', 'pabellón': 'Procedimiento realizado en pabellón' };
  var SED_A = [{ v: 'anestesiólogo', label: 'Anestesiólogo' }, { v: 'equipo UCI', label: 'Equipo UCI' }, { v: 'endoscopista', label: 'Endoscopista' }];
  var SED_A_TXT = { 'anestesiólogo': 'Sedación a cargo de anestesiólogo', 'equipo UCI': 'Sedación a cargo del equipo de UCI', endoscopista: 'Sedación a cargo del endoscopista' };
  var ASA = [
    { v: 'I', label: 'I', hint: 'Paciente sano' }, { v: 'II', label: 'II', hint: 'Enfermedad sistémica leve' },
    { v: 'III', label: 'III', hint: 'Enfermedad sistémica grave' }, { v: 'IV', label: 'IV', hint: 'Enfermedad sistémica grave, amenaza constante para la vida' },
    { v: 'V', label: 'V', hint: 'Paciente moribundo' }];
  var EVENTOS = [
    { v: 'sin', label: 'Sin eventos adversos' }, { v: 'desat', label: 'Desaturación transitoria' },
    { v: 'sangrado', label: 'Sangrado controlado', hint: 'Sangrado intraprocedimiento controlado endoscópicamente' },
    { v: 'perfo', label: 'Perforación' }, { v: 'otro', label: 'Otro' }];
  var CONSENT = [{ v: 'true', label: 'Sí' }, { v: 'false', label: 'No' }];
  function consentTxt(x) { x = String(x); return x === 'true' ? 'Sí' : x === 'false' ? 'No' : ''; }
  var EV_TXT = { sin: 'sin eventos adversos inmediatos', desat: 'desaturación transitoria', sangrado: 'sangrado intraprocedimiento controlado', perfo: 'perforación' };
  function hhmm(x) {
    var m = /^\s*(\d{1,2})\s*[:.hH]\s*(\d{2})\s*$/.exec(String(x == null ? '' : x)); if (!m) return null;
    var H = +m[1], M = +m[2]; if (H > 23 || M > 59) return null;
    return { t: H * 60 + M, s: (H < 10 ? '0' : '') + H + ':' + m[2] };
  }
  function horasLine(h, v, both) {
    var a = hhmm(v.h_ini), b = hhmm(v.h_fin);
    var ai = h.has(v.h_ini) ? (a ? a.s : String(v.h_ini).trim()) : '', bi = h.has(v.h_fin) ? (b ? b.s : String(v.h_fin).trim()) : '';
    if (!ai && !bi) return '';
    var lbl = both ? ' (ambos exámenes)' : '';
    if (!ai) return 'Hora de término' + lbl + ': ' + bi;
    if (!bi) return 'Hora de inicio' + lbl + ': ' + ai;
    var dur = '';
    if (a && b) { var dm = b.t - a.t; if (dm < 0) dm += 1440; if (dm > 0 && dm <= 720) dur = ' (duración ' + dm + ' min)'; }
    return 'Hora de inicio' + lbl + ': ' + ai + '; término: ' + bi + dur;
  }
  function eventosLine(h, v, both) {
    var ev = (Array.isArray(v.eventos) ? v.eventos : []).filter(h.has);
    if (ev.length > 1) ev = ev.filter(function (x) { return x !== 'sin'; });
    var t = ev.map(function (x) { return x === 'otro' ? (h.has(v.eventos_txt) ? String(v.eventos_txt).trim() : '') : EV_TXT[x] || ''; }).filter(h.has);
    return t.length ? 'Eventos adversos' + (both ? ' (ambos exámenes)' : '') + ': ' + h.cap(h.list(t)) : '';
  }
  function calidadLines(h, v, both) {
    var L = [];
    if (h.has(v.asa)) L.push('Riesgo anestésico: ASA ' + v.asa);
    L.push(horasLine(h, v, both));
    L.push(eventosLine(h, v, both));
    return L.filter(h.has);
  }
  function fotosLine(h, v, sitios) {
    var s = (sitios || []).filter(h.has);
    var base = ''; // n.º de imágenes eliminado (v1.2.6, Lucho: no es útil)
    if (s.length) return base ? base + ' (incluye ' + h.list(s) + ')' : 'Fotodocumentación de ' + h.list(s);
    return base;
  }
  function contextoLines(h, v) {
    var L = [];
    if (!CTX_TXT[v.contexto]) return L;
    var u = urgOn(v);
    L.push('Contexto: ' + CTX_TXT[v.contexto] + (u && v.intubado ? ', bajo intubación orotraqueal y ventilación mecánica' : ''));
    return L;
  }

  EndoApp.section({
    id: 'eda_datos', exam: 'eda', order: 0, title: 'Datos del examen', kind: 'header',
    fields: [
      { id: 'indicacion', label: 'Indicación', type: 'multi', options: INDIC, default: [], wide: true },
      { id: 'indicacion_otra', label: 'Otra indicación / detalle', type: 'text', placeholder: 'ej. hematemesis de 24 h de evolución', wide: true },
      // médico(a) que deriva (opcional; vacío = no se escribe) (Lucho, v1.2.33)
      { id: 'derivante', label: 'Médico(a) que deriva (opcional)', type: 'text', placeholder: 'ej. Dra. Pérez, Medicina Interna', wide: true },
      // Datos asumidos: los fármacos habituales vienen marcados (por confirmar), las DOSIS nunca se asumen (vacías;
      // sin dosis el informe dice solo el fármaco). El médico puede guardar su esquema con dosis como preferencia (pref).
      { id: 'sedacion', quality: true, pref: 'sed', prefHead: true, label: 'Premedicación / sedación', type: 'multi', wide: true,
        options: [
          { v: 'lidocaina', label: 'Lidocaína tópica', hint: 'Lidocaína en spray faríngeo' },
          { v: 'lidocaina_gel', label: 'Lidocaína gel', hint: 'Lidocaína gel (colonoscopia, en el examen combinado)' },
          { v: 'midazolam', label: 'Midazolam' },
          { v: 'fentanilo', label: 'Fentanilo' },
          { v: 'propofol', label: 'Propofol' },
          { v: 'anestesista', label: 'Anestesista', hint: 'Sedación administrada por anestesiólogo' },
          { v: 'simeticona', label: 'Simeticona VO', hint: 'Simeticona oral previo al examen' },
          { v: 'sin', label: 'Sin sedación' },
        ], default: ['lidocaina', 'midazolam', 'fentanilo'],
        // UX-4 (Lucho): en EDA + colonoscopia, la suma de ambas premedicaciones (la de colonoscopia trae lidocaína gel y fentanilo)
        defaultCombo: ['lidocaina', 'lidocaina_gel', 'midazolam', 'fentanilo'] },
      { id: 'midazolam_mg', quality: true, qsoft: true, pref: 'sed', label: 'Midazolam', type: 'num', unit: 'mg', min: 0, max: 15, step: 0.5, placeholder: 'dosis',
        show: function (v) { return sedOn(v, 'midazolam'); } },
      { id: 'fentanilo_ug', quality: true, qsoft: true, pref: 'sed', label: 'Fentanilo', type: 'num', unit: 'µg', min: 0, max: 200, step: 25, placeholder: 'dosis',
        show: function (v) { return sedOn(v, 'fentanilo'); } },
      { id: 'propofol_mg', quality: true, qsoft: true, pref: 'sed', label: 'Propofol (dosis total)', type: 'num', unit: 'mg', min: 0, max: 1000, step: 10, placeholder: 'dosis',
        show: function (v) { return sedOn(v, 'propofol'); } },
      { id: 'tolerancia', label: 'Tolerancia', type: 'chips', options: [
        { v: 'buena', label: 'Buena' }, { v: 'regular', label: 'Regular', hint: 'Molestias o náuseas que no impiden el examen' },
        { v: 'mala', label: 'Mala', hint: 'Mala tolerancia; examen limitado' }], default: '', hint: 'Opcional: solo se escribe si eliges una opción' },
      // dato administrativo: no se asume (vacío = no se escribe y queda pendiente); 'true'/'false' por compatibilidad con borradores antiguos
      { id: 'consentimiento', label: 'Consentimiento informado', type: 'chips', default: 'true', options: CONSENT, hint: 'Viene marcado Sí: en la clínica no se realiza el examen sin consentimiento. Cámbialo a No si corresponde' },
      { id: 'equipo', label: 'Equipo (opcional)', type: 'text', placeholder: 'ej. endoscopio HD' },
      { id: 'tecnica', label: 'Técnica de imagen', type: 'multi', options: [
        { v: 'luz blanca HD', label: 'Luz blanca HD' }, { v: 'NBI', label: 'NBI', hint: 'Narrow Band Imaging' },
        { v: 'BLI', label: 'BLI', hint: 'Blue Light Imaging' }, { v: 'LCI', label: 'LCI', hint: 'Linked Color Imaging' }, { v: 'TXI', label: 'TXI', hint: 'Texture and Color Enhancement Imaging' },
        { v: 'magnificación', label: 'Magnificación' }, { v: 'cromoendoscopia con lugol', label: 'Lugol' },
        { v: 'cromoendoscopia con índigo carmín', label: 'Índigo carmín' }],
        default: [] },
      // contexto clínico (vacío = ambulatorio, no se escribe)
      { id: 'contexto', label: 'Contexto', type: 'chips', default: 'ambulatorio', pin: true, options: CTX_OPTS, hint: 'Ambulatorio no se escribe en el informe. En examen combinado vale para ambos' },
      { id: 'intubado', label: 'Intubación orotraqueal / ventilación mecánica', type: 'bool', default: false, pin: true, show: function (v) { return urgOn(v); } },
      { id: 'sed_anest', label: 'Sedación a cargo de', type: 'chips', default: '', pin: true, options: SED_A, show: function (v) { return urgOn(v); } },
      { id: 'eritro', label: 'Eritromicina EV pre-procedimiento (250 mg)', type: 'bool', default: false, pin: true, show: function (v) { return urgOn(v); }, hint: 'Procinético para vaciar el estómago de sangre y coágulos (HDA)' },
      // indicadores de calidad (vacíos por defecto: no se afirma nada que no se haya marcado)
      { id: 'asa', label: 'ASA', type: 'chips', default: '', options: ASA, hint: 'Clasificación del estado físico ASA. En examen combinado se registra una sola vez aquí' },
      { id: 'h_ini', label: 'Hora de inicio', type: 'text', placeholder: 'hh:mm' },
      { id: 'h_fin', label: 'Hora de término', type: 'text', placeholder: 'hh:mm', hint: 'Con inicio y término se calcula la duración' },
      { id: 'eventos', label: 'Eventos adversos (opcional)', type: 'multi', default: [], options: EVENTOS, wide: true, hint: 'Opcional: si no marcas nada, no se escribe en el informe. En examen combinado se registra una sola vez aquí' },
      { id: 'eventos_txt', label: 'Otro evento adverso', type: 'text', placeholder: 'ej. broncoaspiración', show: function (v) { return (v.eventos || []).indexOf('otro') >= 0; } },
    ],
    text: function (v, h, ctx) {
      var lines = [];
      var ind = (v.indicacion || []).map(function (x) { return INDIC_TXT[x] || x; });
      var indTxt = h.list(ind.concat(h.has(v.indicacion_otra) ? [String(v.indicacion_otra).trim()] : []));
      // examen combinado EDA + colonoscopia: una sola línea de indicación (la de colonoscopia se suma si difiere)
      var both = comboExam(ctx);
      var cv = both ? ((ctx && ctx.values && ctx.values.col_datos) || {}) : {};
      var cInd = both ? [].concat(cv.indic || [], h.has(cv.indic_txt) ? [String(cv.indic_txt).trim()] : []).filter(h.has) : [];
      var cTxt = cInd.length ? h.list(cInd.map(function (x) { return x.charAt(0).toLowerCase() + x.slice(1); })) : '';
      if (indTxt) {
        if (!cTxt) lines.push('Indicación: ' + h.cap(indTxt));
        else if (cTxt.toLowerCase() === indTxt.toLowerCase()) lines.push('Indicación (ambos exámenes): ' + h.cap(indTxt));
        else lines.push('Indicación: ' + h.cap(indTxt) + '; colonoscopia: ' + cTxt);
      }
      var der = String(v.derivante || '').trim(), cder = both ? String(cv.derivante || '').trim() : '';
      if (der) lines.push('Médico(a) que deriva: ' + der + (cder && cder.toLowerCase() !== der.toLowerCase() ? '; colonoscopia: ' + cder : ''));
      else if (cder) lines.push('Médico(a) que deriva: ' + cder);
      lines = lines.concat(contextoLines(h, v));
      var s = v.sedacion || [];
      var sin = s.indexOf('sin') >= 0;
      // "Sin sedación" excluye los fármacos sedantes (se conserva la anestesia tópica y la simeticona)
      if (sin) s = s.filter(function (x) { return SEDANTES.indexOf(x) < 0; });
      var sp = [];
      if (s.indexOf('lidocaina') >= 0) sp.push('lidocaína tópica en spray faríngeo');
      if (s.indexOf('lidocaina_gel') >= 0) sp.push('lidocaína gel');
      if (s.indexOf('simeticona') >= 0) sp.push('simeticona oral');
      if (sin) sp.push('sin sedación');
      if (s.indexOf('midazolam') >= 0) sp.push('midazolam' + (h.has(v.midazolam_mg) ? ' ' + n(h, v.midazolam_mg) + ' mg EV' : ' EV'));
      if (s.indexOf('fentanilo') >= 0) sp.push('fentanilo' + (h.has(v.fentanilo_ug) ? ' ' + n(h, v.fentanilo_ug) + ' µg EV' : ' EV'));
      if (s.indexOf('propofol') >= 0) sp.push('propofol' + (h.has(v.propofol_mg) ? ' ' + n(h, v.propofol_mg) + ' mg EV (dosis total)' : ' EV'));
      if (s.indexOf('anestesista') >= 0) sp.push(s.indexOf('propofol') >= 0 ? 'administrado por anestesista' : 'sedación a cargo de anestesista');
      if (urgOn(v) && v.eritro) sp.push('eritromicina 250 mg EV previo al procedimiento');
      var spTxt = h.list(sp).replace(/, administrado por/, ' administrado por').replace(/ y administrado por/, ', administrado por');
      // examen combinado EDA + colonoscopia: una sola línea de sedación y consentimiento, válida para ambos
      if (spTxt) lines.push((both ? 'Premedicación y sedación (ambos exámenes): ' : 'Premedicación y sedación: ') + h.cap(spTxt));
      if (urgOn(v) && SED_A_TXT[v.sed_anest] && !(v.sed_anest === 'anestesiólogo' && s.indexOf('anestesista') >= 0)) lines.push(SED_A_TXT[v.sed_anest]);
      if (h.has(v.tolerancia)) lines.push('Tolerancia: ' + h.cap(v.tolerancia));
      var ci = consentTxt(v.consentimiento);
      if (ci) lines.push('Consentimiento informado' + (both ? ' (ambos exámenes)' : '') + ': ' + ci);
      var eq = h.has(v.equipo) ? String(v.equipo).trim() : '';
      var tec = h.list(v.tecnica || []);
      if (eq || tec) lines.push('Equipo y técnica: ' + h.cap([eq, tec].filter(Boolean).join('; ')));
      lines = lines.concat(calidadLines(h, v, both));
      var fl = fotosLine(h, v);
      if (fl) lines.push(fl);
      return lines.join('\n');
    },
    concl: function (v, h) {
      return (v.eventos || []).indexOf('perfo') >= 0 ? 'Perforación como evento adverso del procedimiento' : null;
    },
    conclNormal: function () { return null; },
  });

  // ---- noAvanza (helper común, copia idéntica en esofago.js, estomago.js y duodeno.js) ----
  // Último segmento alcanzado cuando el equipo no progresa: 'esofago' | 'estomago' | 'bulbo' | '' (sin limitación).
  // noAvanzaInfo(ctx) → { seg, por (frase: 'la estenosis esofágica'…), loc (ubicación del obstáculo), fid } o null.
  function noAvanzaInfo(ctx) {
    var S = (ctx && ctx.sections) || {}, V = (ctx && ctx.values) || {};
    var F = function (k) { return ((S[k] && S[k].findings) || []).filter(function (x) { return x && x.fid; }); };
    // dilatación endoscópica con paso del endoscopio: la estenosis deja de impedir el avance
    var dil = F('eda_proc').some(function (x) { return x.fid === 'tx_dilatacion' && (x.v || {}).resultado === 'paso'; });
    var r = null;
    F('esofago').some(function (x) {
      var v = x.v || {};
      if (x.fid === 'eso_estenosis' && v.paso === 'no' && !dil) r = { seg: 'esofago', por: 'la estenosis esofágica', loc: v.loc || '', fid: x.fid };
      else if (x.fid === 'les_neo_esofagica_avanzada' && v.estenosis === 'infranqueable' && !dil) r = { seg: 'esofago', por: 'la lesión tumoral esofágica', loc: v.loc || '', fid: x.fid };
      else if (x.fid === 'eso_cuerpo_extrano' && v.manejo === 'no') r = { seg: 'esofago', por: 'el sitio de impactación', loc: v.loc || '', fid: x.fid };
      // (EDA-1) otros obstáculos esofágicos infranqueables; obst = cómo se nombra en la descripción de la mucosa
      else if (dil) r = null;
      else if (x.fid === 'eso_schatzki' && v.paso === 'no') r = { seg: 'esofago', por: 'el anillo de Schatzki', loc: 'unión', fid: x.fid, obst: 'el anillo' };
      else if (x.fid === 'eso_membrana' && v.paso === 'no') r = { seg: 'esofago', por: 'la membrana esofágica', loc: v.loc || '', fid: x.fid, obst: 'la membrana' };
      else if (x.fid === 'eso_anastomosis' && v.estado === 'estenosis' && v.paso === 'no') r = { seg: 'esofago', por: 'la estenosis anastomótica', loc: '', fid: x.fid };
      else if (x.fid === 'x_eso_actinica' && (v.signos || []).indexOf('estenosis') >= 0 && v.paso === 'no') r = { seg: 'esofago', por: 'la estenosis actínica', loc: [].concat(v.locs || []).join(' '), fid: x.fid };
      else if (x.fid === 'eso_eoe' && v.anillos === '3') r = { seg: 'esofago', por: 'los anillos esofágicos', loc: 'unión', fid: x.fid, obst: 'los anillos' };
      return !!r;
    });
    if (r) return r;
    // (EDA-1) obstáculos gástricos: no se alcanza o no se franquea el píloro / la anastomosis (pre: el píloro no se evalúa)
    F('estomago').some(function (x) {
      var v = x.v || {};
      if (dil && x.fid !== 'x_volvulo_gastrico') r = null; // dilatada con paso
      else if (x.fid === 'les_neo_gastrica_avanzada' && v.estenosis === 'infranqueable') r = { seg: 'estomago', por: 'la lesión tumoral gástrica', loc: '', fid: x.fid, pre: true, pil: v.piloro === true };
      else if (x.fid === 'x_volvulo_gastrico' && v.manejo !== 'reducido' && v.piloro === false) r = { seg: 'estomago', por: 'el vólvulo gástrico', loc: '', fid: x.fid, pre: true, alc: true };
      else if (x.fid === 'est_billroth' && v.tipo === 'I' && v.permeable === false) r = { seg: 'estomago', por: 'la anastomosis gastroduodenal', loc: '', fid: x.fid };
      return !!r;
    });
    if (r) return r;
    var pv = (S.piloro && S.piloro.v) || V.piloro || {};
    if (pv.paso === 'no se franquea') return { seg: 'estomago', por: 'el píloro', loc: '', fid: '' };
    ['piloro', 'duodeno'].some(function (k) {
      return F(k).some(function (x) {
        var v = x.v || {};
        if (x.fid === 'duo_limitacion' && v.hasta === 'antro') r = { seg: 'estomago', por: 'el píloro', loc: '', fid: x.fid };
        else if (x.fid === 'duo_estenosis' && v.paso === 'no franqueable' && !dil) {
          var sit = v.sitio || (k === 'piloro' ? 'pilórica' : 'bulbar');
          r = /p[ií]l[oó]r/.test(sit) ? { seg: 'estomago', por: 'la estenosis ' + sit, loc: '', fid: x.fid } : { seg: 'bulbo', por: 'la estenosis ' + sit, loc: '', fid: x.fid };
        }
        return !!r;
      });
    });
    return r;
  }
  if (typeof window !== 'undefined') window.EndoAlcance = Object.assign(window.EndoAlcance || {}, { eda: noAvanzaInfo }); // pelicula.js
  function noAvanza(ctx) { var r = noAvanzaInfo(ctx); return r ? r.seg : ''; }
  // ---- coherencia texto base / hallazgos: tercios comprometidos por hallazgos mucosos ----
  var NO_MUC_E = ['eso_hernia_hiatal', 'hem_varices_eso', 'eso_diverticulo', 'eso_acalasia', 'les_compresion_extrinseca', 'les_subepitelial',
    'eso_post_miotomia', 'eso_schatzki', 'eso_membrana', 'eso_cuerpo_extrano', 'hem_sangrado', 'eso_glicogenoacantosis', 'hem_riesgo'];
  var INF_E = ['eso_esofagitis_la', 'eso_barrett', 'hem_mallory', 'hem_cameron'];
  function mucosaEso(h, ctx) {
    var fs = (ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || [];
    var hit = {}, unknown = false, n0 = 0;
    var ceTxt = '';
    fs.forEach(function (fi) {
      if (fi.fid === 'eso_cuerpo_extrano') {
        var cv = fi.v || {}, resuelto = h.has(cv.manejo) && cv.manejo !== 'no';
        // sin resolver: la mucosa distal al cuerpo extraño no se evaluó; resuelto con lesión: el sitio queda comprometido
        if (!resuelto) { ceTxt = 'Mucosa esofágica proximal al sitio de impactación de aspecto normal.'; return; }
        if (!cv.mucosa || cv.mucosa === 'indemne') { ceTxt = ceTxt || 'post'; return; }
      } else if (NO_MUC_E.indexOf(fi.fid) >= 0) return;
      n0++;
      var v = fi.v || {}, t = [];
      if (fi.fid === 'eso_inlet_patch') { hit.superior = 1; return; }
      if (fi.fid === 'x_eso_negro') { hit.inferior = 1; if (v.ext === 'medio_inf' || v.ext === 'difuso') hit.medio = 1; if (v.ext === 'difuso') hit.superior = 1; return; }
      if (INF_E.indexOf(fi.fid) >= 0) { hit.inferior = 1; return; }
      ['loc', 'locs', 'hasta', 'ext'].forEach(function (k) { var x = v[k]; if (Array.isArray(x)) t = t.concat(x); else if (typeof x === 'string') t.push(x); });
      var tt = t.join(' | ').toLowerCase(), any = false;
      if (/superior|cervical/.test(tt)) { hit.superior = 1; any = true; }
      if (/medio/.test(tt)) { hit.medio = 1; any = true; }
      if (/inferior|unión|distal|ueg/.test(tt)) { hit.inferior = 1; any = true; }
      if (!any) unknown = true;
    });
    if (ctx.nHall) { n0++; unknown = true; } // el hallazgo viene en el texto libre (v1.2.80)
    if (ceTxt && ceTxt !== 'post') return ceTxt;
    // el equipo no franquea una estenosis / tumor: solo los tercios proximales al obstáculo se evalúan
    var st = noAvanzaInfo(ctx);
    if (st && st.seg === 'esofago') {
      var TER = ['superior', 'medio', 'inferior'], sl = String(st.loc || '');
      var ix = /superior/.test(sl) ? 0 : /medio/.test(sl) ? 1 : /inferior/.test(sl) ? 2 : /unión/.test(sl) ? 3 : -1;
      var obst = st.obst || (st.fid === 'les_neo_esofagica_avanzada' ? 'la lesión' : 'la estenosis');
      var aObst = /^el /.test(obst) ? 'al ' + obst.slice(3) : 'a ' + obst, pron = /^los /.test(obst) ? 'los' : /^el /.test(obst) ? 'lo' : 'la';
      if (ix < 0) return h.sent('Mucosa esofágica proximal', aObst, 'de aspecto normal' + (n0 > 1 ? ', salvo los hallazgos que se detallan' : '')) + (st.fid === 'les_neo_esofagica_avanzada' || st.fid === 'eso_anastomosis' ? '' : ' \u0001' + h.sent('No se evalúa el esófago distal', aObst, 'por no lograr franquear' + pron + ' con el equipo'));
      var vis = TER.filter(function (x, i) { return i < ix && !hit[x]; });
      var unseen = TER.filter(function (x, i) { return i > ix; });
      var pre = !vis.length ? '' : (vis.length === 1 ? 'Mucosa del tercio ' + vis[0] + ' de aspecto normal.' : 'Mucosa de los tercios ' + yList(h, vis) + ' de aspecto normal.');
      var nos = ix >= 3 ? '' : h.sent('No se ' + (unseen.length ? 'evalúan' : 'evalúa'),
        unseen.length ? (unseen.length === 1 ? 'el tercio ' + unseen[0] : 'los tercios ' + yList(h, unseen)) + ' ni la unión esofagogástrica' : 'la unión esofagogástrica',
        'por no lograr franquear', st.por);
      // (\u0001: el motor escribe lo que sigue después de los hallazgos)
      return h.join(pre, nos ? '\u0001' + nos : '');
    }
    var nx = sinVer(ctx); nx.forEach(function (x) { hit[x] = 1; }); // lo que no exploró no se describe
    if (!n0 && !nx.length) return ceTxt === 'post' ? '' : 'Mucosa de los tres tercios de aspecto normal.'; // la revisión tras la extracción la describe el hallazgo
    // ubicación no precisada: la mucosa sana se describe después de los hallazgos (\u0001)
    if (unknown) return '\u0001Resto de la mucosa esofágica ' + (nx.length ? 'explorada ' : '') + 'de aspecto normal.';
    var ok = ['superior', 'medio', 'inferior'].filter(function (x) { return !hit[x]; });
    if (!ok.length) return '';
    return ok.length === 1 ? 'Mucosa del tercio ' + ok[0] + ' de aspecto normal.' : 'Mucosa de los tercios ' + yList(h, ok) + ' de aspecto normal.';
  }
  // esófago distal comprometido por esofagitis LA C/D, cáustica o necrosis: la línea Z no es "regular"
  function distalLesion(ctx) {
    var fs = (ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || [];
    return fs.some(function (fi) {
      var v = fi.v || {};
      if (fi.fid === 'eso_esofagitis_la') return v.grado === 'C' || v.grado === 'D';
      if (fi.fid === 'eso_caustica') { var l = [].concat(v.locs || []); return !l.length || l.some(function (x) { return /inferior|unión/.test(x); }); }
      if (fi.fid === 'x_eso_negro') return true;
      return false;
    });
  }
  function sinVer(ctx) { var e = (ctx && ctx.sections && ctx.sections.esofago) || {}; return (e.nx && e.nx.ids || []).map(function (x) { return { eso_sup: 'superior', eso_med: 'medio', eso_inf: 'inferior' }[x] || x; }); }
  function findsIn(ctx, secs) {
    var S = (ctx && ctx.sections) || {}, out = [];
    secs.forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (fi) { if (fi && fi.fid) out.push(fi); }); });
    return out;
  }
  function varicesEnInforme(ctx) {
    return findsIn(ctx, ['esofago', 'estomago']).some(function (fi) { return fi.fid === 'hem_varices_eso' || fi.fid === 'hem_varices_gas'; });
  }
  function edaSinHallazgos(ctx) {
    if (findsIn(ctx, ['esofago', 'estomago', 'piloro', 'duodeno']).length) return false;
    var e = (ctx && ctx.values && ctx.values.estomago) || {}, d = (ctx && ctx.values && ctx.values.duodeno) || {};
    if (e.kimura && e.kimura !== 'C-0') return false;
    if (e.nodular || e.pliegues === 'engrosados' || e.pliegues === 'atenuados') return false;
    if (d.alcance === 'bulbo' || (d.inmersion && /atrofia/.test(d.vellos || ''))) return false;
    // otros datos de la sección que van a la conclusión (Hill III/IV, contenido, EGGIM, Kyoto, línea Z irregular)
    if (e.hill === 'III' || e.hill === 'IV' || e.contenido === 'alim_abund' || e.contenido === 'hematina') return false;
    if (e.eggim_on && ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'].some(function (k) { return Number(e[k]) > 0; })) return false;
    if (e.kyoto_on && ['ky_atr', 'ky_mi', 'ky_pl', 'ky_nod', 'ky_eri'].some(function (k) { return Number(e[k]) > 0; })) return false;
    if (((ctx && ctx.values && ctx.values.esofago) || {}).zAspecto === 'irregular') return false;
    return true;
  }
  // cromoendoscopia digital marcada en el examen (Datos del examen / Estómago)
  function digital(ctx) {
    var t = [].concat((ctx && ctx.header && ctx.header.tecnica) || [], (ctx && ctx.values && ctx.values.estomago && ctx.values.estomago.tecnica) || []);
    var d = ['NBI', 'BLI', 'LCI', 'TXI'].filter(function (x) { return t.indexOf(x) >= 0; });
    return d.join('/');
  }

  // =====================================================================
  // SECCIÓN: Esófago
  // =====================================================================
  var PASO = {
    'fácil': 'Paso fácil a través del esfínter esofágico superior.',
    'visión directa': 'Paso del esfínter esofágico superior bajo visión directa, sin dificultad.',
    'leve dificultad': 'Paso del esfínter esofágico superior con leve dificultad.',
    'dificultoso': 'Paso dificultoso del esfínter esofágico superior, que se logra tras varios intentos.',
  };
  var REL = {
    coincide: 'coincidente con el fin de los pliegues gástricos y el pinzamiento hiatal',
    hernia: 'coincidente con el fin de los pliegues gástricos, proximal al pinzamiento hiatal',
    barrett: 'desplazada en sentido proximal respecto del fin de los pliegues gástricos',
    pliegues: 'coincidente con el fin de los pliegues gástricos',
  };
  function herniaOtra(ctx) {
    return findsIn(ctx, ['esofago', 'estomago']).some(function (fi) { return fi.fid === 'hem_cameron' || (fi.fid === 'est_hernia_pe' && fi.v && (fi.v.tipo === 'III' || fi.v.tipo === 'IV')); });
  }
  EndoApp.section({
    id: 'esofago', exam: 'eda', order: 20, title: 'Esófago', kind: 'body',
    locations: LOCS,
    fields: [
      { id: 'paso', label: 'Paso por EES', type: 'chips', default: 'fácil', options: [
        { v: 'fácil', label: 'Fácil' },
        { v: 'visión directa', label: 'Bajo visión directa' },
        { v: 'leve dificultad', label: 'Leve dificultad' },
        { v: 'dificultoso', label: 'Dificultoso', hint: 'Requiere varios intentos' }] },
      { id: 'presion', label: 'Presión del EES (opcional)', type: 'chips', default: '', options: [
        { v: 'normal', label: 'Presión normal' }, { v: 'alta', label: 'Presión alta', hint: 'Esfínter esofágico superior hipertónico al paso del endoscopio' }], hint: 'Sin marcar = no se menciona' },
      { id: 'lineaZ', quality: true, qsoft: true, label: 'Línea Z (cm desde arcada)', type: 'num', unit: 'cm', min: 15, max: 50, step: 1, placeholder: 'cm', hint: 'Dato medido: no se asume. Vacío = se describe la línea Z sin distancia' },
      { id: 'zAspecto', label: 'Aspecto línea Z', type: 'chips', default: 'regular', options: [
        { v: 'regular', label: 'Regular' }, { v: 'irregular', label: 'Irregular', hint: 'Lengüetas o festoneada; si ≥1 cm describir como Barrett (Praga)' }] },
      { id: 'relacion', label: 'Relación UEG', type: 'chips', default: 'coincide', options: [
        { v: 'coincide', label: 'Coincide con pliegues y pinzamiento', hint: 'Línea Z = fin de pliegues gástricos = pinzamiento hiatal (normal)' },
        { v: 'hernia', label: 'Sobre el pinzamiento (hernia)', hint: 'Línea Z y fin de pliegues proximales al pinzamiento hiatal: agregar hallazgo Hernia hiatal' },
        { v: 'barrett', label: 'Sobre los pliegues (Barrett)', hint: 'Línea Z proximal al fin de los pliegues gástricos: agregar hallazgo Esófago de Barrett' }] },
      { id: 'sinVarices', label: 'Sin várices esofágicas ni gástricas', type: 'bool', default: false, hint: 'Tamizaje negativo de várices (daño hepático crónico / pre-trasplante): se declara la ausencia de várices esofágicas y gástricas, incluida la retrovisión' },
      { id: 'obs', label: 'Observación adicional', type: 'text', wide: true, placeholder: 'texto libre que se agrega al final' },
    ],
    text: function (v, h, ctx) {
      var paso = PASO[v.paso] || '';
      // presión del EES opcional (v1.2.33, Lucho): «…esfínter esofágico superior, de presión normal.»
      if (paso && (v.presion === 'normal' || v.presion === 'alta')) paso = paso.replace(/\.$/, '') + (/sin dificultad$|intentos$/.test(paso.replace(/\.$/, '')) ? '; esfínter' : ',') + ' de presión ' + v.presion + '.';
      var fids = (ctx && ctx.findingIds) || [];
      var hernia = fids.indexOf('eso_hernia_hiatal') >= 0, barrett = fids.indexOf('eso_barrett') >= 0;
      var muc = ctx && ctx.hasFindings ? mucosaEso(h, ctx) : 'Mucosa de los tres tercios de aspecto normal.';
      var z = '';
      var stopE = noAvanza(ctx) === 'esofago';
      var gTot = (((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).some(function (x) { return x && x.fid === 'est_gastrectomia_total'; }));
      if (ctx && ctx.hasFindings && sinVer(ctx).indexOf('ueg') >= 0) z = ''; // unión no explorada
      else if (stopE) z = ''; // sin paso del equipo no se evalúa la unión esofagogástrica
      else if (gTot || fids.indexOf('eso_anastomosis') >= 0) z = ''; // gastrectomía total o esofagectomía: no hay unión esofagogástrica nativa
      else if (distalLesion(ctx)) {
        // esofagitis LA C/D, cáustica o necrosis distal: no afirmar línea Z regular ni relación normal con la UEG
        z = h.has(v.lineaZ) ? h.sent('Línea Z a ' + h.cm(v.lineaZ) + ' de la arcada dentaria, de evaluación limitada por los hallazgos que se describen') : '';
      } else if (hernia) {
        // la hernia describe línea Z (con su aspecto) y pinzamiento; la paraesofágica (tipo II) deja la unión en su sitio
        var hII = ((ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (fi) { return fi && fi.fid === 'eso_hernia_hiatal' && fi.v && fi.v.tipo === 'II'; });
        z = hII && !barrett && (v.zAspecto || h.has(v.lineaZ)) ? h.sent('Línea Z' + h.opt(v.zAspecto, ' ') + (h.has(v.lineaZ) ? ' a ' + h.cm(v.lineaZ) + ' de la arcada dentaria' : '')) : '';
        // (EDA-3) Barrett + hernia: la línea Z medida en la sección no se pierde (la hernia mide el fin de los pliegues)
        if (barrett && h.has(v.lineaZ) && bxM(ctx) >= 1) z = h.sent('Línea Z a ' + h.cm(v.lineaZ) + ' de la arcada dentaria, ' + REL.barrett);
      } else if (barrett && (!h.has(v.lineaZ) || bxM(ctx) < 1)) {
        z = ''; // el hallazgo Barrett ya describe la unión (segmento o línea Z irregular): sin frase suelta "Línea Z, desplazada…"
      } else if (h.has(v.lineaZ) || h.has(v.zAspecto) || h.has(v.relacion)) {
        var rel = barrett ? 'barrett' : v.relacion;
        // hernia descrita en otro hallazgo (mixta/tipo IV en Estómago o lesiones de Cameron): no afirmar coincidencia con el pinzamiento
        if (rel === 'coincide' && herniaOtra(ctx)) rel = 'pliegues';
        var zz = 'Línea Z' + (barrett ? '' : h.opt(v.zAspecto, ' ')) + (h.has(v.lineaZ) ? ' a ' + h.cm(v.lineaZ) + ' de la arcada dentaria' : '');
        z = h.sent(zz + (REL[rel] ? ', ' + REL[rel] : ''));
      }
      var vx = v.sinVarices && !varicesEnInforme(ctx) ? (stopE ? 'No se observan várices esofágicas en el trayecto explorado.' : gTot ? 'No se observan várices esofágicas.' : 'No se observan várices esofágicas ni gástricas (incluida la retrovisión).') : '';
      // acalasia: la mucosa y la línea Z se describen después del hallazgo (tras aspirar y lavar el contenido)
      var acal = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).filter(function (fi) { return fi && fi.fid === 'eso_acalasia'; })[0];
      if (acal && muc.indexOf('\u0001') < 0) {
        var av = acal.v || {}, cont = (av.signos || []).indexOf('contenido') >= 0;
        if (cont && !av.lavado) { muc = 'La evaluación de la mucosa esofágica se encuentra limitada por el contenido retenido.'; z = ''; }
        else if (cont) muc = muc.replace(/^Mucosa/, 'Tras el lavado, mucosa');
        return h.join(paso, '\u0001' + h.join(muc, z), vx, h.has(v.obs) ? h.sent(v.obs) : '');
      }
      return h.join(paso, muc, z, vx, h.has(v.obs) ? h.sent(v.obs) : '');
    },
    concl: function (v, h, ctx) {
      var fids = (ctx && ctx.findingIds) || [];
      var out = [];
      if (v.zAspecto === 'irregular' && fids.indexOf('eso_barrett') < 0 && !distalLesion(ctx)) out.push('Línea Z irregular');
      if (v.sinVarices && !varicesEnInforme(ctx)) {
        if (edaSinHallazgos(ctx)) out.push('Endoscopia digestiva alta dentro de límites normales');
        out.push(noAvanza(ctx) === 'esofago' ? 'Sin várices esofágicas en el trayecto explorado' : 'Sin várices esofágicas ni gástricas');
      }
      return out;
    },
    conclNormal: function () { return null; },
  });

  var W = ['esofago'];

  // =====================================================================
  // HALLAZGOS
  // =====================================================================

  // ---- Esofagitis erosiva Los Ángeles ----
  var LA = [
    { v: 'A', label: 'A', hint: '≥1 erosión ≤5 mm que no se extiende entre las crestas de dos pliegues' },
    { v: 'B', label: 'B', hint: '≥1 erosión >5 mm que no se extiende entre las crestas de dos pliegues' },
    { v: 'C', label: 'C', hint: 'Erosiones continuas entre las crestas de ≥2 pliegues, <75% de la circunferencia' },
    { v: 'D', label: 'D', hint: 'Erosiones que comprometen ≥75% de la circunferencia esofágica' },
  ];
  EndoApp.finding({
    id: 'eso_esofagitis_la', label: 'Esofagitis erosiva (Los Ángeles)', group: 'Esofagitis', where: W,
    keywords: 'esofagitis reflujo erge los angeles erosiones peptica',
    fields: [
      { id: 'grado', label: 'Los Ángeles', type: 'chips', options: LA, default: 'A' },
      { id: 'numero', label: 'Número', type: 'chips', options: ['única', 'múltiples'], default: 'múltiples',
        show: function (v) { return v.grado === 'A' || v.grado === 'B'; } },
      { id: 'ext', label: 'Extensión proximal a la línea Z', type: 'num', unit: 'cm', min: 0, max: 20, step: 1 },
      { id: 'biopsia', label: 'Biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var pl = v.numero !== 'única';
      var desc;
      switch (v.grado) {
        case 'B': desc = pl ? 'erosiones lineales mayores de 5 mm, que no se extienden entre las crestas de dos pliegues' : 'una erosión lineal mayor de 5 mm, que no se extiende entre las crestas de dos pliegues'; break;
        case 'C': desc = 'erosiones confluentes que se extienden entre las crestas de dos o más pliegues, comprometiendo menos del 75% de la circunferencia'; break;
        case 'D': desc = 'erosiones confluentes que comprometen el 75% o más de la circunferencia esofágica'; break;
        case 'A': desc = pl ? 'erosiones lineales de hasta 5 mm, que no se extienden entre las crestas de dos pliegues' : 'una erosión lineal de hasta 5 mm, que no se extiende entre las crestas de dos pliegues'; break;
        default: desc = 'erosiones lineales de la mucosa';
      }
      var ext = h.has(v.ext) ? ', en un segmento de ' + h.cm(v.ext) + ' proximal a la línea Z' : '';
      var cls = h.has(v.grado) ? ', compatibles con esofagitis erosiva Los Ángeles ' + v.grado : ', compatibles con esofagitis erosiva';
      if (!pl && (v.grado === 'A' || v.grado === 'B')) cls = cls.replace('compatibles', 'compatible');
      return h.join(
        h.sent('En el esófago distal, sobre la línea Z, se observa' + (pl || !(v.grado === 'A' || v.grado === 'B') ? 'n' : ''), desc + ext + cls),
        v.biopsia ? h.sent('Se toman biopsias del esófago distal') : '');
    },
    concl: function (v) { return 'Esofagitis erosiva' + (v.grado ? ' grado ' + v.grado + ' de Los Ángeles' : ''); }, // orden pedido por Lucho (v1.2.32)
    biopsy: function () { return 'esófago distal'; },
  });

  // ---- Hernia hiatal ----
  var HH = [
    { v: 'I', label: 'Por deslizamiento (I)', hint: 'Tipo I: la unión esofagogástrica asciende sobre el hiato' },
    { v: 'II', label: 'Paraesofágica (II)', hint: 'Tipo II: fondo gástrico herniado con UEG en posición normal' },
    { v: 'III', label: 'Mixta (III)', hint: 'Tipo III: UEG y fondo gástrico herniados' },
    { v: 'IV', label: 'Tipo IV', hint: 'Herniación de otros órganos además del estómago' },
  ];
  var HH_TXT = { I: 'por deslizamiento', II: 'paraesofágica (tipo II)', III: 'mixta (tipo III)', IV: 'tipo IV, con herniación de otras vísceras' };
  // (EDA-3) sin línea Z en la hernia, se usa la línea Z medida en la sección Esófago (salvo Barrett: ahí la hernia mide el fin de los pliegues)
  function herniaZ(v, ctx) {
    if (v.z !== undefined && v.z !== null && String(v.z) !== '') return v.z;
    var ev = (ctx && ctx.values && ctx.values.esofago) || {};
    var bar = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (f) { return f && f.fid === 'eso_barrett'; });
    return bar ? '' : (ev.lineaZ === undefined || ev.lineaZ === null ? '' : ev.lineaZ);
  }
  function herniaCm(v, ctx) {
    var t = parseFloat(v.tamano);
    if (!isNaN(t) && t > 0) return t;
    var z = parseFloat(herniaZ(v, ctx)), p = parseFloat(v.pinz);
    if (!isNaN(z) && !isNaN(p) && p > z) return Math.round((p - z) * 10) / 10;
    return '';
  }
  EndoApp.finding({
    id: 'eso_hernia_hiatal', label: 'Hernia hiatal', group: 'Unión esofagogástrica', where: W,
    keywords: 'hernia hiatal hiato deslizamiento paraesofagica pinzamiento cameron',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: HH, default: 'I' },
      { id: 'z', label: 'Línea Z / fin de pliegues', type: 'num', unit: 'cm', min: 15, max: 50, step: 1, default: '', quality: true, qsoft: true, hint: 'cm desde la arcada dentaria. Dato medido: no se asume' },
      { id: 'pinz', label: 'Pinzamiento hiatal', type: 'num', unit: 'cm', min: 15, max: 55, step: 1, default: '', quality: true, qsoft: true, hint: 'cm desde la arcada dentaria. Dato medido: no se asume' },
      { id: 'tamano', label: 'Tamaño', type: 'num', unit: 'cm', min: 0, max: 15, step: 0.5, calcTxt: 'pinzamiento − línea Z', calc: function (v) { var z = parseFloat(v.z), p = parseFloat(v.pinz); return !isNaN(z) && !isNaN(p) && p > z ? Math.round((p - z) * 10) / 10 : ''; }, hint: 'Se calcula solo como pinzamiento − línea Z; puedes escribir otro valor si quieres. El grado de Hill se describe en Estómago (retrovisión).' },
      { id: 'cameron', label: 'Lesiones de Cameron', type: 'bool', default: false, hint: 'Erosiones/úlceras lineales en el saco herniario a nivel del pinzamiento' },
    ],
    text: function (v, h, ctx) {
      v = Object.assign({}, v, { z: herniaZ(v, ctx) });
      var cm = herniaCm(v);
      var tipo = HH_TXT[v.tipo] || '';
      // aspecto de la línea Z (sección Esófago) va en la frase de la hernia; no con Barrett ni con lesión distal
      var ev = (ctx && ctx.values && ctx.values.esofago) || {}, efids = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).map(function (f) { return f && f.fid; });
      var za = h.has(ev.zAspecto) && efids.indexOf('eso_barrett') < 0 && !distalLesion(ctx) ? ' ' + ev.zAspecto : '';
      var med = '';
      if (h.has(v.z) && h.has(v.pinz) && parseFloat(v.pinz) > parseFloat(v.z))
        med = ', con ' + (efids.indexOf('eso_barrett') >= 0 ? 'fin de los pliegues gástricos' : 'línea Z' + za) + ' a ' + h.cm(v.z) + ' y pinzamiento hiatal a ' + h.cm(v.pinz) + ' de la arcada dentaria';
      else if (h.has(v.pinz)) med = ', con ' + (za ? 'línea Z' + za + ' y ' : '') + 'pinzamiento hiatal a ' + h.cm(v.pinz) + ' de la arcada dentaria';
      else if (za || h.has(v.z)) med = ', con ' + (efids.indexOf('eso_barrett') >= 0 ? 'fin de los pliegues gástricos' : 'línea Z' + za) + (h.has(v.z) ? ' a ' + h.cm(v.z) + ' de la arcada dentaria' : '');
      var s1 = v.tipo === 'II'
        ? h.sent('Se observa hernia hiatal paraesofágica (tipo II)', h.has(cm) ? 'de aprox. ' + h.cm(cm) : '', ', con herniación del fondo gástrico a través del hiato y la unión esofagogástrica en posición habitual')
        : h.sent('Se observa hernia hiatal', tipo, h.has(cm) ? 'de ' + h.cm(cm) : '', med);
      var s2 = v.cameron ? h.sent('En el saco herniario, a nivel del pinzamiento diafragmático, se observan erosiones lineales (lesiones de Cameron)') : '';
      return h.join(s1, s2);
    },
    concl: function (v, h, ctx) {
      var cm = herniaCm(v, ctx);
      return concl(h, 'Hernia hiatal', HH_TXT[v.tipo] ? HH_TXT[v.tipo].replace(', con herniación de otras vísceras', '') : '', h.has(cm) ? 'de ' + h.cm(cm) : '', v.cameron ? 'con lesiones de Cameron' : '');
    },
  });

  // ---- Esófago de Barrett ----
  EndoApp.finding({
    id: 'eso_barrett', label: 'Esófago de Barrett (Praga)', group: 'Unión esofagogástrica', where: W,
    keywords: 'barrett praga seattle metaplasia columnar salmon',
    warn: function (v) { var m = parseFloat(v.m), c = parseFloat(v.c); return isNaN(m) ? { text: isNaN(c) ? 'Praga (C y M)' : 'Praga M (extensión máxima)', field: 'm' } : isNaN(c) && m >= 1 ? { text: 'Praga C (extensión circunferencial)', field: 'c' } : ''; },
    fields: [
      { id: 'c', label: 'Praga C (circunferencial)', type: 'num', unit: 'cm', min: 0, max: 20, step: 1, default: '', hint: 'Extensión circunferencial sobre el fin de los pliegues gástricos' },
      { id: 'm', label: 'Praga M (máxima)', type: 'num', unit: 'cm', min: 0, max: 20, step: 1, default: '', hint: 'Extensión máxima (incluye lengüetas) sobre el fin de los pliegues gástricos' },
      { id: 'pliegues', label: 'Fin de pliegues gástricos', type: 'num', unit: 'cm', min: 20, max: 50, step: 1, hint: 'cm desde la arcada dentaria (punto de referencia de Praga)' },
      { id: 'islotes', label: 'Islotes proximales', type: 'bool', default: false, hint: 'Islotes de mucosa columnar separados del segmento (no se suman a C/M)' },
      { id: 'islotes_cm', label: 'Islote más proximal a', type: 'num', unit: 'cm', min: 15, max: 50, step: 1, show: function (v) { return !!v.islotes; } },
      { id: 'lesion', label: 'Lesiones visibles', type: 'chips', default: 'no', options: [
        { v: 'no', label: 'Sin lesiones visibles', hint: 'Sin lesiones visibles con luz blanca ni NBI' },
        { v: 'si', label: 'Con lesión visible', hint: 'Describirla con el hallazgo de lesiones (París) y biopsiarla dirigidamente primero' }] },
      { id: 'biopsias', label: 'Biopsias', type: 'chips', default: 'seattle', options: [
        { v: 'seattle', label: 'Seattle', hint: '4 cuadrantes cada 2 cm (cada 1 cm si displasia conocida) + biopsias dirigidas' },
        { v: 'dirigidas', label: 'Dirigidas' },
        { v: 'no', label: 'No' }] },
      { id: 'intervalo', label: 'Intervalo Seattle', type: 'chips', default: '2', options: [
        { v: '2', label: 'Cada 2 cm', hint: 'Vigilancia sin displasia conocida' },
        { v: '1', label: 'Cada 1 cm', hint: 'Displasia conocida o sospechada' }],
        show: function (v) { return v.biopsias === 'seattle'; } },
      // solo para el intervalo de vigilancia al pie (no se redacta en el hallazgo)
      { id: 'histo', label: 'Histología previa conocida', type: 'chips', default: '', hint: 'Solo orienta el intervalo de vigilancia en las recomendaciones (ESGE 2023). Vacío = histología pendiente', options: [
        { v: 'sin', label: 'Sin displasia', hint: 'Metaplasia intestinal sin displasia confirmada' },
        { v: 'indef', label: 'Indefinido', hint: 'Indefinido para displasia' },
        { v: 'dbg', label: 'Displasia bajo grado' },
        { v: 'dag', label: 'Displasia alto grado' }] },
    ],
    text: function (v, h, ctx) {
      var c = parseFloat(v.c), m = parseFloat(v.m);
      var sinCirc = isNaN(c); // C en blanco: no se afirma C0
      if (sinCirc) c = 0;
      if (!isNaN(m) && c > m) m = c;
      var praga = !isNaN(m) && !sinCirc ? 'C' + n(h, c) + 'M' + n(h, m) : '';
      var ref = h.has(v.pliegues) ? ' (a ' + h.cm(v.pliegues) + ' de la arcada dentaria)' : '';
      var s1;
      if (!isNaN(m) && m < 1) {
        s1 = h.sent('Se observa línea Z irregular, con lengüetas de mucosa de aspecto columnar menores de 1 cm sobre el fin de los pliegues gástricos' + ref);
      } else {
        var ext = '';
        if (!isNaN(m)) ext = c > 0
          ? ', con extensión circunferencial de ' + h.cm(c) + ' y máxima de ' + h.cm(m)
          : sinCirc ? ', con extensión máxima de ' + h.cm(m)
          : ', en forma de lengüetas, con extensión máxima de ' + h.cm(m) + ' y sin compromiso circunferencial';
        s1 = h.sent('Se observa mucosa de aspecto columnar, color salmón, que se extiende en sentido proximal sobre el fin de los pliegues gástricos' + ref + ext + (praga ? ' (Praga ' + praga + ')' : ''));
      }
      var s2 = v.islotes ? h.sent('Se aprecian islotes de mucosa columnar proximales al segmento', h.has(v.islotes_cm) ? 'el más proximal a ' + h.cm(v.islotes_cm) + ' de la arcada dentaria' : '') : '';
      if (s2) s2 = s2.replace('segmento el más', 'segmento, el más');
      var s3 = v.lesion === 'si'
        ? h.sent('Se identifica lesión visible en el segmento' + (lesF(ctx) ? ', descrita por separado' : ''))
        : (v.lesion === 'no' ? h.sent(digital(ctx) ? 'Inspección con luz blanca y ' + digital(ctx) + ' sin lesiones visibles' : 'Sin lesiones visibles en el segmento') : '');
      var s4 = '';
      if (v.biopsias === 'seattle' && !(!isNaN(m) && m < 1) && laCD(ctx)) {
        // ESGE 2023: con esofagitis LA C/D no se biopsia ni se confirma Barrett; se reevalúa tras IBP
        s4 = h.sent('Se difiere la toma de biopsias según protocolo de Seattle hasta la EDA de control tras tratamiento de la esofagitis (Los Ángeles ' + laCD(ctx) + ')');
      } else if (v.biopsias === 'seattle' && !(!isNaN(m) && m < 1)) {
        var iv = v.intervalo === '1' ? 1 : 2;
        var det = '';
        if (!isNaN(m) && m >= 1) {
          var niveles = Math.floor(m / iv) + 1;
          det = ' (' + niveles + (niveles === 1 ? ' nivel' : ' niveles') + ', ' + (niveles * 4) + ' muestras aprox.)';
        }
        s4 = h.sent('Se toman biopsias según protocolo de Seattle: cuatro cuadrantes cada ' + iv + ' cm' + det + (v.lesion === 'si' ? ', además de biopsias dirigidas a la lesión' : ''));
      } else if (v.biopsias === 'dirigidas') s4 = h.sent('Se toman biopsias dirigidas');
      return h.join(s1, s2, s3, s4);
    },
    concl: function (v, h, ctx) {
      var c = parseFloat(v.c), m = parseFloat(v.m);
      var sinCirc = isNaN(c); if (sinCirc) c = 0;
      if (!isNaN(m) && c > m) m = c;
      if (!isNaN(m) && m < 1) return 'Línea Z irregular (segmento columnar menor de 1 cm)';
      var seg = !isNaN(m) ? (m >= 3 ? ', segmento largo' : ', segmento corto') : '';
      return 'Sospecha de esófago de Barrett' + (isNaN(m) ? '' : sinCirc ? ', extensión máxima de ' + h.cm(m) : ' Praga C' + n(h, c) + 'M' + n(h, m)) + seg + (v.islotes ? ', con islotes' : '') + (v.lesion === 'si' && !lesF(ctx) ? ', con lesión visible' : '');
    },
    // línea Z irregular (< 1 cm): ESGE no recomienda biopsias de rutina → sin frasco automático (se agrega a mano si se quiere)
    // esofagitis LA C/D: Seattle diferido → sin frasco automático (requiere que el motor pase ctx a noAutoBx)
    noAutoBx: function (v, ctx) { var m = parseFloat(v.m), c = parseFloat(v.c); return (!isNaN(m) && Math.max(m, isNaN(c) ? 0 : c) < 1 && v.biopsias !== 'dirigidas') || (v.biopsias === 'seattle' && !!laCD(ctx)); },
    biopsy: function (v) {
      var m = parseFloat(v.m), c = parseFloat(v.c); if (!isNaN(c) && !isNaN(m) && c > m) m = c; // mismo ajuste que el texto (C no puede superar a M)
      if (!isNaN(m) && m < 1 && !(c >= 1)) return 'línea Z irregular';
      if (v.biopsias !== 'seattle') return 'segmento de Barrett';
      // mismo cálculo que el texto: niveles = floor(M / intervalo) + 1, 4 muestras por nivel
      var iv = v.intervalo === '1' ? 1 : 2;
      return 'esófago de Barrett, protocolo de Seattle' + (!isNaN(m) && m >= 1 ? ' (' + ((Math.floor(m / iv) + 1) * 4) + ' muestras)' : '');
    },
  });

  // hallazgo descrito aparte en Esófago (lesión superficial / esofagitis LA)
  function efHas(ctx, fid) { return ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (x) { return x && x.fid === fid; }); }
  function lesF(ctx) { return efHas(ctx, 'les_sup_esofagica'); }
  function laF(ctx) { return efHas(ctx, 'eso_esofagitis_la'); }
  // grado de esofagitis LA C/D descrita en Esófago ('' si no hay)
  function laCD(ctx) { var f = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).filter(function (x) { return x && x.fid === 'eso_esofagitis_la' && x.v && (x.v.grado === 'C' || x.v.grado === 'D'); })[0]; return f ? f.v.grado : ''; }
  // M de Praga del hallazgo Barrett (corregida a C si C > M); NaN si no hay
  function bxM(ctx) {
    var f = (((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).filter(function (x) { return x && x.fid === 'eso_barrett'; })[0] || {}).v || {};
    var m = parseFloat(f.m), c = parseFloat(f.c); if (!isNaN(c) && !isNaN(m) && c > m) m = c; return m;
  }
  // ---- Esofagitis eosinofílica (EREFS) ----
  function sinEr(v) { return ['edema', 'anillos', 'exudados', 'surcos', 'estenosis'].some(function (k) { return v[k] === '' || v[k] === null; }); } // con un ítem sin puntuar no se escribe un puntaje total (v1.2.80)
  EndoApp.finding({
    id: 'eso_eoe', label: 'Esofagitis eosinofílica (EREFS)', group: 'Esofagitis', where: W,
    keywords: 'eosinofilica eoe erefs anillos surcos traquealizacion exudados',
    fields: [
      { id: 'edema', label: 'Edema', type: 'chips', default: '1', options: [
        { v: '0', label: '0', hint: 'Ausente: patrón vascular conservado' },
        { v: '1', label: '1', hint: 'Presente: pérdida de claridad o ausencia del patrón vascular' }] },
      { id: 'anillos', label: 'Anillos', type: 'chips', default: '1', options: [
        { v: '0', label: '0', hint: 'Ausentes' },
        { v: '1', label: '1', hint: 'Leves: crestas circunferenciales sutiles' },
        { v: '2', label: '2', hint: 'Moderados: anillos definidos que no impiden el paso del endoscopio' },
        { v: '3', label: '3', hint: 'Severos: anillos que impiden el paso de un endoscopio estándar' }] },
      { id: 'exudados', label: 'Exudados', type: 'chips', default: '0', options: [
        { v: '0', label: '0', hint: 'Ausentes' },
        { v: '1', label: '1', hint: 'Leves: lesiones blanquecinas en <10% de la superficie' },
        { v: '2', label: '2', hint: 'Severos: lesiones blanquecinas en >10% de la superficie' }] },
      { id: 'surcos', label: 'Surcos', type: 'chips', default: '1', options: [
        { v: '0', label: '0', hint: 'Ausentes' },
        { v: '1', label: '1', hint: 'Leves: líneas verticales sin profundidad visible' },
        { v: '2', label: '2', hint: 'Severos: surcos con profundidad (indentación)' }] },
      { id: 'estenosis', label: 'Estenosis', type: 'chips', default: '0', options: [
        { v: '0', label: '0', hint: 'Ausente' },
        { v: '1', label: '1', hint: 'Presente' }] },
      { id: 'diam', label: 'Diámetro estenosis', type: 'size', show: function (v) { return v.estenosis === '1'; } },
      { id: 'crepe', label: 'Mucosa en papel crepé', type: 'bool', default: false, hint: 'Fragilidad: desgarro mucoso al paso del equipo' },
      { id: 'calibre', label: 'Esófago de calibre reducido', type: 'bool', default: false },
      { id: 'locs', label: 'Extensión', type: 'locs', default: ['tercio superior', 'tercio medio', 'tercio inferior'] },
      { id: 'biopsia', label: 'Biopsias (proximal y distal)', type: 'bool', default: false, hint: 'Se recomiendan ≥ 6 muestras (proximal y distal); el número se registra en los frascos' },
    ],
    text: function (v, h) {
      var hall = [];
      var ex = { '1': 'exudados blanquecinos en menos del 10% de la superficie', '2': 'abundantes exudados blanquecinos en más del 10% de la superficie' };
      var an = { '1': 'anillos concéntricos leves', '2': 'anillos concéntricos moderados que permiten el paso del equipo', '3': 'anillos concéntricos severos que impiden el paso del endoscopio estándar' };
      var su = { '1': 'surcos longitudinales', '2': 'surcos longitudinales profundos' };
      var er = function (k) { return (v[k] === '' || v[k] === null) && Array.isArray(v._er) && v._er.indexOf(k) >= 0; }; // nombrado sin grado
      if (su[v.surcos] || er('surcos')) hall.push(su[v.surcos] || 'surcos longitudinales');
      if (an[v.anillos] || er('anillos')) hall.push(an[v.anillos] || 'anillos concéntricos');
      if (ex[v.exudados] || er('exudados')) hall.push(ex[v.exudados] || 'exudados blanquecinos');
      if (er('edema')) hall.push('edema de la mucosa'); else if (v.edema === '1') hall.push('edema con pérdida del patrón vascular');
      if (v.estenosis === '1') hall.push('una estenosis' + (h.has(v.diam) ? ' con lumen estimado de ' + h.mm(v.diam) : ''));
      if (v.crepe) hall.push('mucosa en papel crepé, que se desgarra al paso del equipo');
      if (v.calibre) hall.push('calibre esofágico globalmente reducido');
      var sc = ['edema', 'anillos', 'exudados', 'surcos', 'estenosis'].map(function (k) { return parseInt(v[k], 10) || 0; });
      var tot = sc.reduce(function (a, b) { return a + b; }, 0);
      var erefs = sinEr(v) ? '' : '(EREFS: E' + sc[0] + ' R' + sc[1] + ' Ex' + sc[2] + ' F' + sc[3] + ' S' + sc[4] + '; puntaje ' + tot + '/9)';
      var loc = dondeVarios(h, v.locs);
      var s1 = hall.length
        ? h.sent(h.cap(loc || 'en el esófago') + (hall.length > 1 || /^(surcos|anillos|abundantes|exudados)/.test(hall[0]) ? ' se aprecian ' : ' se aprecia ') + h.list(hall) + ', hallazgos sugerentes de esofagitis eosinofílica' + (erefs ? ' ' + erefs : ''))
        : sinEr(v) ? h.sent(h.cap(loc || 'en el esófago') + ' se aprecian hallazgos sugerentes de esofagitis eosinofílica')
        : h.sent(h.cap(loc || 'en el esófago') + ' no se aprecian signos endoscópicos de esofagitis eosinofílica' + (erefs ? ' ' + erefs : ''));
      var s2 = v.biopsia ? h.sent('Se toman biopsias escalonadas de los tercios proximal y distal para recuento de eosinófilos') : '';
      return h.join(s1, s2);
    },
    concl: function (v) {
      var tot = ['edema', 'anillos', 'exudados', 'surcos', 'estenosis'].reduce(function (a, k) { return a + (parseInt(v[k], 10) || 0); }, 0);
      return tot || sinEr(v) ? 'Hallazgos sugerentes de esofagitis eosinofílica' + (sinEr(v) ? '' : ' (EREFS ' + tot + '/9)') + (v.anillos === '3' ? ', con anillos infranqueables' : '') : 'Esófago sin signos endoscópicos de esofagitis eosinofílica (EREFS 0/9)';
    },
    biopsy: function () { return 'esófago distal (3 muestras); esófago medio y proximal (3 muestras)'; },
  });

  // ---- Candidiasis (Kodsi) ----
  var KODSI = [
    { v: 'I', label: 'I', hint: 'Escasas placas blanquecinas elevadas ≤2 mm, con hiperemia, sin edema ni ulceración' },
    { v: 'II', label: 'II', hint: 'Múltiples placas >2 mm, con hiperemia y edema, sin ulceración' },
    { v: 'III', label: 'III', hint: 'Placas confluentes, lineales y nodulares, con hiperemia y ulceración' },
    { v: 'IV', label: 'IV', hint: 'Grado III más friabilidad de la mucosa y estrechamiento del lumen' },
  ];
  var KODSI_TXT = {
    I: 'escasas placas blanquecinas elevadas de hasta 2 mm, adherentes, sobre mucosa levemente hiperémica, sin edema ni ulceración',
    II: 'múltiples placas blanquecinas elevadas mayores de 2 mm, adherentes, con hiperemia y edema de la mucosa, sin ulceración',
    III: 'placas blanquecinas confluentes, de disposición lineal y nodular, con hiperemia y ulceración de la mucosa',
    IV: 'placas blanquecinas confluentes con hiperemia, ulceración y marcada friabilidad de la mucosa, con estrechamiento del lumen',
  };
  EndoApp.finding({
    id: 'eso_candidiasis', label: 'Candidiasis esofágica (Kodsi)', group: 'Esofagitis', where: W,
    keywords: 'candida candidiasis moniliasis kodsi placas blanquecinas hongos',
    fields: [
      { id: 'grado', label: 'Kodsi', type: 'chips', options: KODSI, default: 'II' },
      { id: 'locs', label: 'Extensión', type: 'locs', default: ['tercio medio', 'tercio inferior'] },
      { id: 'muestra', label: 'Muestra', type: 'chips', default: '', options: [
        { v: 'cepillado', label: 'Cepillado' }, { v: 'biopsia', label: 'Biopsia' }] },
    ],
    text: function (v, h) {
      var loc = dondeVarios(h, v.locs);
      var desc = KODSI_TXT[v.grado] || 'placas blanquecinas elevadas y adherentes';
      return h.join(
        h.sent(h.cap(loc || 'en el esófago') + ' se observan ' + desc + ', que no se desprenden con el lavado, compatibles con candidiasis esofágica' + (v.grado ? ' (Kodsi ' + v.grado + ')' : '')),
        v.muestra === 'cepillado' ? h.sent('Se toma muestra por cepillado para estudio micológico') : (v.muestra === 'biopsia' ? h.sent('Se toman biopsias') : ''));
    },
    concl: function (v) { return 'Placas esofágicas compatibles con candidiasis' + (v.grado ? ' (Kodsi ' + v.grado + ')' : ''); },
    biopsy: function () { return 'placas esofágicas (estudio micológico)'; },
  });

  // ---- Esofagitis cáustica (Zargar) ----
  var ZARGAR = [
    { v: '0', label: '0', hint: 'Mucosa normal' },
    { v: 'I', label: 'I', hint: 'Edema e hiperemia de la mucosa' },
    { v: 'IIa', label: 'IIa', hint: 'Friabilidad, hemorragias, erosiones, ampollas, exudados y úlceras superficiales' },
    { v: 'IIb', label: 'IIb', hint: 'IIa + úlceras profundas o circunferenciales' },
    { v: 'IIIa', label: 'IIIa', hint: 'Áreas pequeñas y dispersas de necrosis' },
    { v: 'IIIb', label: 'IIIb', hint: 'Necrosis extensa' },
  ];
  var ZARGAR_TXT = {
    '0': 'mucosa de aspecto normal, sin lesiones por cáustico',
    I: 'mucosa con edema e hiperemia',
    IIa: 'mucosa friable, con erosiones, exudados y úlceras superficiales',
    IIb: 'mucosa friable, con exudados y úlceras profundas de disposición circunferencial',
    IIIa: 'mucosa con úlceras profundas y áreas dispersas de necrosis (coloración negruzca)',
    IIIb: 'mucosa con necrosis extensa',
  };
  EndoApp.finding({
    id: 'eso_caustica', label: 'Esofagitis cáustica (Zargar)', group: 'Esofagitis', where: W,
    keywords: 'caustico caustica zargar acido alcali ingesta',
    fields: [
      { id: 'grado', label: 'Zargar', type: 'chips', options: ZARGAR, default: 'IIa' },
      { id: 'agente', label: 'Agente', type: 'chips', default: '', options: ['álcali', 'ácido', 'no precisado'] },
      { id: 'locs', label: 'Extensión', type: 'locs', default: ['tercio medio', 'tercio inferior'] },
      { id: 'detenido', label: 'Examen detenido por necrosis', type: 'bool', default: false, show: function (v) { return /^III/.test(v.grado || ''); } },
    ],
    text: function (v, h) {
      var loc = dondeVarios(h, v.locs);
      var ag = v.agente && v.agente !== 'no precisado' ? ' por ' + v.agente : '';
      var s1 = v.grado === '0'
        ? h.sent(h.cap(loc || 'en el esófago') + ' se observa mucosa de aspecto normal, sin lesiones por cáustico (Zargar 0)')
        : h.sent(h.cap(loc || 'en el esófago') + ' se observa ' + (ZARGAR_TXT[v.grado] || 'daño de la mucosa') + ', compatible con esofagitis cáustica' + ag + (v.grado ? ' Zargar ' + v.grado : ''));
      var s2 = v.detenido && /^III/.test(v.grado || '') ? h.sent('Dada la extensión de la necrosis, no se progresa el equipo más allá de este nivel') : '';
      var sr = /^(IIb|IIIa|IIIb)$/.test(v.grado || '') ? h.sent('Lesión de alto riesgo de estenosis' + (/^III/.test(v.grado) ? ' y perforación' : '')) : '';
      return h.join(s1, sr, s2);
    },
    concl: function (v, h) {
      if (v.grado === '0') return 'Esófago sin lesiones por cáustico (Zargar 0)';
      return concl(h, 'Esofagitis cáustica' + (v.agente && v.agente !== 'no precisado' ? ' por ' + v.agente : '') + (v.grado ? ',' : ''), v.grado ? 'Zargar ' + v.grado : '',
        /^(IIb|IIIa|IIIb)$/.test(v.grado || '') ? ', de alto riesgo de estenosis' + (/^III/.test(v.grado) ? ' y perforación' : '') : '');
    },
  });

  // ---- Paso del equipo (común a anillos, membranas, estenosis) ----
  var PASO_EQ = [
    { v: 'libre', label: 'Sin resistencia' },
    { v: 'resistencia', label: 'Con resistencia', hint: 'Franqueable con leve presión' },
    { v: 'ultrafino', label: 'Solo ultrafino', hint: 'Infranqueable con equipo estándar; se franquea con endoscopio ultrafino' },
    { v: 'no', label: 'Infranqueable' },
  ];
  var PASO_EQ_TXT = {
    libre: 'que permite el paso del equipo sin resistencia',
    resistencia: 'que permite el paso del equipo con leve resistencia',
    ultrafino: 'infranqueable con el equipo estándar, logrando su paso con endoscopio ultrafino',
    no: 'que no permite el paso del equipo',
  };

  // ---- Anillo de Schatzki ----
  EndoApp.finding({
    id: 'eso_schatzki', label: 'Anillo de Schatzki', group: 'Anillos, membranas y estenosis', where: W,
    keywords: 'schatzki anillo mucoso b disfagia',
    fields: [
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 20, max: 50, step: 1, default: '', hint: 'cm desde la arcada dentaria' },
      { id: 'lumen', label: 'Lumen estimado', type: 'size' },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', options: PASO_EQ, default: 'libre' },
      { id: 'disrupcion', label: 'Se rompe al paso del equipo', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var d = h.has(v.cm) ? 'A ' + h.cm(v.cm) + ' de la arcada dentaria, en la unión escamocolumnar,' : 'En la unión escamocolumnar';
      return h.join(
        h.sent(d + ' se observa anillo mucoso delgado y concéntrico (anillo de Schatzki)', h.has(v.lumen) ? ', con lumen estimado de ' + h.mm(v.lumen) : '', PASO_EQ_TXT[v.paso] ? ', ' + PASO_EQ_TXT[v.paso] : ''),
        v.disrupcion ? h.sent('El anillo se rompe al paso del equipo, con mínimo sangrado autolimitado') : '');
    },
    concl: function (v, h) { return concl(h, 'Anillo de Schatzki', h.has(v.lumen) ? '(lumen ' + h.mm(v.lumen) + ')' : '') + (v.paso === 'no' ? ', infranqueable' : ''); },
  });

  // ---- Membrana esofágica ----
  EndoApp.finding({
    id: 'eso_membrana', label: 'Membrana esofágica', group: 'Anillos, membranas y estenosis', where: W,
    keywords: 'membrana web plummer vinson postcricoidea',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'tercio superior' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'lumen', label: 'Lumen estimado', type: 'size' },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', options: PASO_EQ, default: 'libre' },
      { id: 'disrupcion', label: 'Se rompe al paso del equipo', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var d = lead(h, v.loc, v.cm);
      return h.join(
        h.sent(d + ' se observa membrana mucosa delgada y excéntrica', h.has(v.lumen) ? ', con lumen estimado de ' + h.mm(v.lumen) : '', PASO_EQ_TXT[v.paso] ? ', ' + PASO_EQ_TXT[v.paso] : ''),
        v.disrupcion ? h.sent('La membrana se rompe al paso del equipo, con mínimo sangrado autolimitado') : '');
    },
    concl: function (v, h) { return concl(h, 'Membrana esofágica', EN_LOC(h, v.loc)) + (v.paso === 'no' ? ', infranqueable' : ''); },
  });

  // ---- Divertículo ----
  var DIV = [
    { v: 'zenker', label: 'Zenker', hint: 'Faringoesofágico, pared posterior, sobre el músculo cricofaríngeo (triángulo de Killian)' },
    { v: 'medio', label: 'Medio-esofágico', hint: 'Tercio medio; habitualmente por tracción' },
    { v: 'epifrenico', label: 'Epifrénico', hint: 'Tercio distal, sobre el hiato; asociado a trastornos motores' },
  ];
  EndoApp.finding({
    id: 'eso_diverticulo', label: 'Divertículo esofágico', group: 'Divertículos y motilidad', where: W,
    keywords: 'diverticulo zenker epifrenico medioesofagico traccion pulsion',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: DIV, default: 'epifrenico' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'size', label: 'Tamaño (boca)', type: 'size' },
      { id: 'pared', label: 'Pared', type: 'chips', default: '', options: ['anterior', 'posterior', 'derecha', 'izquierda'], show: function (v) { return v.tipo !== 'zenker'; } },
      { id: 'septo', label: 'Septo', type: 'num', unit: 'mm', min: 0, max: 80, step: 5, show: function (v) { return v.tipo === 'zenker'; } },
      { id: 'contenido', label: 'Con restos alimentarios', type: 'bool', nulo: /resto|contenido|vaci|lesiones en su/, default: false },
    ],
    text: function (v, h) {
      var size = h.has(v.size) ? 'de aprox. ' + h.mm(v.size) + ' de boca' : '';
      var cont = v.contenido ? ', con restos alimentarios en su interior' : v.contenido === null ? '' : ', sin contenido ni lesiones en su interior';
      if (v.tipo === 'zenker') {
        return h.join(
          h.sent((h.has(v.cm) ? 'A ' + h.cm(v.cm) + ' de la arcada dentaria, a' : 'A') + ' nivel faringoesofágico, en la pared posterior, se observa divertículo de Zenker', size, h.has(v.septo) ? ', con septo cricofaríngeo de aprox. ' + h.mm(v.septo) : '', cont),
          h.sent('Se progresa al lumen esofágico verdadero bajo visión directa'));
      }
      var loc = v.tipo === 'medio' ? 'tercio medio' : (v.tipo === 'epifrenico' ? 'tercio inferior' : '');
      var d = lead(h, loc, v.cm);
      var nom = v.tipo === 'medio' ? 'divertículo medio-esofágico' : (v.tipo === 'epifrenico' ? 'divertículo epifrénico' : 'divertículo');
      return h.sent(d + (h.has(v.pared) ? ' en la pared ' + v.pared + ',' : '') + ' se observa ' + nom + ' de boca amplia', size.replace('de boca', ''), cont);
    },
    concl: function (v, h) {
      var nom = v.tipo === 'zenker' ? 'Divertículo de Zenker' : (v.tipo === 'medio' ? 'Divertículo medio-esofágico' : (v.tipo === 'epifrenico' ? 'Divertículo epifrénico' : 'Divertículo esofágico'));
      return concl(h, nom, h.has(v.size) ? 'de ' + h.mm(v.size) : '');
    },
  });

  // ---- Acalasia / hallazgos sugerentes ----
  var ACAL = [
    { v: 'dilatacion', label: 'Dilatación del lumen' },
    { v: 'contenido', label: 'Contenido retenido', hint: 'Restos alimentarios y/o líquido retenidos' },
    { v: 'resistencia', label: 'Resistencia en UEG', hint: 'UEG cerrada que cede con presión suave' },
    { v: 'roseta', label: 'UEG en roseta', hint: 'Unión esofagogástrica fruncida, cerrada' },
    { v: 'terciarias', label: 'Contracciones terciarias', hint: 'Contracciones no propulsivas / aspecto en sacacorchos' },
    { v: 'estasis', label: 'Esofagitis por estasis', hint: 'Mucosa engrosada, blanquecina, por retención' },
    { v: 'tortuosidad', label: 'Tortuosidad (sigmoideo)', hint: 'Esófago sigmoideo, estadio avanzado' },
  ];
  var ACAL_TXT = {
    dilatacion: 'dilatación del lumen esofágico',
    contenido: 'abundante contenido alimentario y líquido retenido',
    terciarias: 'contracciones terciarias no propulsivas',
    estasis: 'mucosa engrosada y blanquecina, sugerente de esofagitis por estasis',
    tortuosidad: 'trayecto tortuoso de aspecto sigmoideo',
  };
  EndoApp.finding({
    id: 'eso_acalasia', label: 'Hallazgos sugerentes de acalasia', group: 'Divertículos y motilidad', where: W,
    keywords: 'acalasia megaesofago dilatacion contenido roseta trastorno motor chagas',
    fields: [
      { id: 'signos', label: 'Hallazgos', type: 'multi', options: ACAL, default: ['dilatacion', 'contenido', 'resistencia'], wide: true },
      { id: 'previo', label: 'Tratamiento previo', type: 'chips', default: '', options: [
        { v: 'dilatación neumática', label: 'Dilatación neumática' }, { v: 'POEM', label: 'POEM' },
        { v: 'miotomía de Heller', label: 'Heller' }, { v: 'toxina botulínica', label: 'Toxina botulínica' }] },
      { id: 'retro', label: 'Cardias sin lesiones en retrovisión', type: 'bool', default: true, hint: 'Descartar pseudoacalasia (neoplasia de cardias)' },
      { id: 'lavado', label: 'Se aspira/lava contenido', type: 'bool', default: true, show: function (v) { return (v.signos || []).indexOf('contenido') >= 0; } },
    ],
    text: function (v, h) {
      var s = v.signos || [];
      var parts = s.filter(function (x) { return ACAL_TXT[x]; }).map(function (x) { return ACAL_TXT[x]; });
      var s1 = parts.length ? h.sent((parts.length > 1 || /^contracciones/.test(parts[0]) ? 'Se observan ' : 'Se observa ') + h.list(parts)) : '';
      var ueg = [];
      if (s.indexOf('roseta') >= 0) ueg.push('fruncida, de aspecto en roseta');
      if (s.indexOf('resistencia') >= 0) ueg.push('cerrada, ofreciendo resistencia al paso del equipo, que cede con presión suave');
      var s2 = ueg.length ? h.sent('La unión esofagogástrica se aprecia ' + h.list(ueg)) : '';
      var s3 = v.lavado && s.indexOf('contenido') >= 0 ? h.sent('Se aspira y lava el contenido, permitiendo evaluar la mucosa') : '';
      var s4 = v.retro ? h.sent('En retrovisión, región cardial sin lesiones infiltrativas') : '';
      var s5 = h.has(v.previo) ? h.sent('Antecedente de ' + v.previo) : '';
      return h.join(s1, s2, s3, s4, s5);
    },
    concl: function (v, h, ctx) {
      // (EDA-13) con indicaciones al alta (hoja aparte) la sugerencia de manometría va en la hoja del médico (recPie)
      return (v.previo ? 'Hallazgos sugerentes de acalasia, post ' + v.previo : 'Hallazgos endoscópicos sugerentes de acalasia' + (altaCtrlE(ctx) ? '' : ' (se sugiere manometría esofágica de alta resolución)'));
    },
    recPie: function (v) { return v.previo ? '' : 'Hallazgos sugerentes de acalasia: se sugiere manometría esofágica de alta resolución.'; },
  });

  // ---- Estenosis esofágica benigna ----
  var EST_ET = [
    { v: 'péptica', label: 'Péptica' }, { v: 'cáustica', label: 'Cáustica' },
    { v: 'anastomótica', label: 'Anastomótica' }, { v: 'post-radioterapia', label: 'Post-radioterapia' },
    { v: 'post-resección endoscópica', label: 'Post-ESD/EMR' }, { v: 'eosinofílica', label: 'Eosinofílica' },
    { v: 'indeterminada', label: 'Indeterminada' },
  ];
  EndoApp.finding({
    id: 'eso_estenosis', label: 'Estenosis esofágica', group: 'Anillos, membranas y estenosis', where: W,
    keywords: 'estenosis estrechez peptica caustica anastomotica disfagia',
    fields: [
      { id: 'etiologia', label: 'Aspecto / etiología', type: 'chips', options: EST_ET, default: 'péptica' },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'tercio inferior' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 50, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'diam', label: 'Diámetro', type: 'size' },
      { id: 'long', label: 'Longitud', type: 'num', unit: 'cm', min: 0, max: 20, step: 0.5 },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', options: PASO_EQ, default: 'resistencia' },
      { id: 'mucosa', label: 'Mucosa', type: 'chips', default: 'lisa', options: [
        { v: 'lisa', label: 'Lisa y regular' }, { v: 'erosionada', label: 'Erosionada' }, { v: 'ulcerada', label: 'Ulcerada' }] },
      { id: 'biopsia', label: 'Biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var d = lead(h, v.loc, v.cm);
      var muc = { lisa: 'de mucosa lisa y regular', erosionada: 'con erosiones superficiales', ulcerada: 'de superficie ulcerada' }[v.mucosa] || '';
      var asp = { 'péptica': ', de aspecto péptico', 'cáustica': ', de origen cáustico', 'anastomótica': ' anastomótica', 'post-radioterapia': ' post-radioterapia', 'post-resección endoscópica': ' secundaria a resección endoscópica previa', 'eosinofílica': ', en contexto de esofagitis eosinofílica' }[v.etiologia] || '';
      return h.join(
        h.sent(d + ' se observa estenosis concéntrica' + asp,
          h.has(v.diam) ? ', con lumen estimado de ' + h.mm(v.diam) : '', h.has(v.long) ? (h.has(v.diam) ? ' y' : ',') + ' longitud aprox. de ' + h.cm(v.long) : '', muc ? ', ' + muc : '',
          PASO_EQ_TXT[v.paso] ? ', ' + PASO_EQ_TXT[v.paso] : ''),
        v.biopsia ? h.sent('Se toman biopsias de la estenosis') : '');
    },
    concl: function (v, h) {
      return concl(h, 'Estenosis esofágica', v.etiologia && v.etiologia !== 'indeterminada' ? v.etiologia : '', EN_LOC(h, v.loc), (h.has(v.diam) ? '(lumen ' + h.mm(v.diam) + ')' : '') + (v.paso === 'no' ? ',' : ''), v.paso === 'no' ? 'infranqueable' : '');
    },
    biopsy: function (v, h) { return concl(h, 'estenosis esofágica', EN_LOC(h, v.loc)); },
  });

  // ---- Heterotopia gástrica (inlet patch) ----
  EndoApp.finding({
    id: 'eso_inlet_patch', label: 'Heterotopia gástrica (inlet patch)', group: 'Mucosa', where: W,
    keywords: 'heterotopia inlet patch mucosa gastrica ectopica cervical',
    fields: [
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 30, step: 1, default: '', quality: true, qsoft: true, hint: 'cm desde la arcada dentaria. Dato medido: no se asume' },
      { id: 'numero', label: 'Número', type: 'chips', options: ['única', 'dos', 'múltiples'], default: 'única' },
      { id: 'size', label: 'Tamaño (mayor)', type: 'size', default: '' },
      { id: 'biopsia', label: 'Biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var pl = v.numero === 'dos' || v.numero === 'múltiples';
      var nm = v.numero === 'dos' ? 'dos placas' : (v.numero === 'múltiples' ? 'múltiples placas' : 'una placa');
      var sz = h.has(v.size) ? (pl ? ', la mayor de aprox. ' : ', de aprox. ') + h.mm(v.size) : '';
      return h.join(
        h.sent('En el tercio superior' + (h.has(v.cm) ? ', a ' + h.cm(v.cm) + ' de la arcada dentaria,' : ',') + ' inmediatamente distal al esfínter esofágico superior, se observa' + (pl ? 'n ' : ' ') + nm + ' de mucosa aterciopelada, color salmón, bien delimitada' + (pl ? 's' : '') + ', de aspecto gástrico heterotópico (inlet patch)' + sz),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function () { return 'Heterotopia de mucosa gástrica en esófago cervical (inlet patch)'; },
    biopsy: function () { return 'heterotopia gástrica de tercio superior'; },
  });

  // ---- Glicogenoacantosis ----
  EndoApp.finding({
    id: 'eso_glicogenoacantosis', label: 'Glicogenoacantosis', group: 'Mucosa', where: W,
    keywords: 'glicogenoacantosis glucogenica acantosis placas blanquecinas',
    fields: [
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['tercio medio', 'tercio inferior'] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
    ],
    text: function (v, h) {
      var loc = dondeVarios(h, v.locs);
      return h.sent(h.cap(loc || 'en el esófago') + ' se observan múltiples placas blanquecinas, levemente solevantadas, de superficie lisa' + (h.has(v.size) ? ', de hasta ' + h.mm(v.size) : '') + ', que no se desprenden con el lavado, compatibles con glicogenoacantosis');
    },
    concl: function () { return 'Glicogenoacantosis esofágica'; },
  });

  // ---- Esofagitis por píldoras ----
  EndoApp.finding({
    id: 'eso_pildora', label: 'Esofagitis por píldoras', group: 'Úlceras', where: W,
    keywords: 'pildora pildoras medicamentosa doxiciclina aine potasio bisfosfonato kissing',
    fields: [
      { id: 'farmaco', label: 'Fármaco sospechoso', type: 'chips', default: '', options: ['doxiciclina', 'AINE', 'cloruro de potasio', 'bisfosfonatos', 'sulfato ferroso', 'clindamicina'] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'tercio medio' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, hint: 'cm desde la arcada dentaria (típico a nivel de la impronta aórtica)' },
      { id: 'morf', label: 'Morfología', type: 'chips', default: 'kissing', options: [
        { v: 'kissing', label: 'Úlceras enfrentadas', hint: 'Úlceras en espejo ("kissing ulcers")' },
        { v: 'multiples', label: 'Úlceras superficiales múltiples' },
        { v: 'unica', label: 'Úlcera única' }] },
      { id: 'size', label: 'Tamaño (mayor)', type: 'size' },
    ],
    text: function (v, h) {
      var d = lead(h, v.loc, v.cm);
      var m = {
        kissing: 'se observan úlceras superficiales enfrentadas',
        multiples: 'se observan múltiples úlceras superficiales',
        unica: 'se observa una úlcera superficial',
      }[v.morf] || 'se observan úlceras superficiales';
      var pl = v.morf !== 'unica';
      var sz = h.has(v.size) ? (pl ? ', la mayor de aprox. ' + h.mm(v.size) + ',' : ' de aprox. ' + h.mm(v.size) + ',') : ',';
      return h.sent(d + ' ' + m + sz + ' de bordes netos y base con fibrina, sobre mucosa circundante normal, compatible' + (pl ? 's' : '') + ' con esofagitis por píldoras' + h.opt(v.farmaco, ' (antecedente de ', ')'));
    },
    concl: function (v, h) { return concl(h, 'Esofagitis por píldoras', EN_LOC(h, v.loc)); },
  });

  // ---- Esofagitis infecciosa viral ----
  EndoApp.finding({
    id: 'eso_viral', label: 'Esofagitis infecciosa (herpes / CMV)', group: 'Úlceras', where: W,
    keywords: 'herpes cmv citomegalovirus viral infecciosa inmunosupresion ulceras',
    fields: [
      { id: 'agente', label: 'Sugerente de', type: 'chips', default: 'herpes', options: [
        { v: 'herpes', label: 'Herpes simple', hint: 'Vesículas y úlceras pequeñas, superficiales, en sacabocado, de bordes solevantados ("en volcán")' },
        { v: 'CMV', label: 'Citomegalovirus', hint: 'Úlceras grandes, profundas, longitudinales o serpiginosas, en mucosa normal' },
        { v: '', label: 'No precisado' }] },
      { id: 'locs', label: 'Extensión', type: 'locs', default: ['tercio medio', 'tercio inferior'] },
      { id: 'size', label: 'Tamaño (mayor)', type: 'size' },
      { id: 'biopsia', label: 'Biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var loc = dondeVarios(h, v.locs);
      var sz = h.has(v.size) ? ', la mayor de aprox. ' + h.mm(v.size) : '';
      var desc, bx;
      if (v.agente === 'herpes') {
        desc = 'múltiples úlceras pequeñas y superficiales, en sacabocado, de bordes solevantados y eritematosos' + sz + ', sugerentes de esofagitis herpética';
        bx = 'Se toman biopsias de los bordes de las úlceras para histología e inmunohistoquímica';
      } else if (v.agente === 'CMV') {
        desc = 'úlceras extensas y profundas, de disposición longitudinal, sobre mucosa circundante de aspecto normal' + sz + ', sugerentes de esofagitis por citomegalovirus';
        bx = 'Se toman biopsias del fondo de las úlceras para histología e inmunohistoquímica';
      } else {
        desc = 'múltiples úlceras' + sz + ', sugerentes de esofagitis infecciosa';
        bx = 'Se toman biopsias de bordes y fondo de las úlceras';
      }
      return h.join(h.sent(h.cap(loc || 'en el esófago') + ' se observan ' + desc), v.biopsia ? h.sent(bx) : '');
    },
    concl: function (v) {
      return v.agente === 'herpes' ? 'Úlceras esofágicas sugerentes de esofagitis herpética'
        : (v.agente === 'CMV' ? 'Úlceras esofágicas sugerentes de esofagitis por citomegalovirus' : 'Úlceras esofágicas sugerentes de esofagitis infecciosa');
    },
    biopsy: function (v) { return v.agente === 'CMV' ? 'fondo de úlceras esofágicas (CMV)' : 'bordes de úlceras esofágicas'; },
  });

  // ---- Úlcera esofágica ----
  var FORREST = [
    { v: 'Ia', label: 'Ia', hint: 'Sangrado activo en jet (arterial)' },
    { v: 'Ib', label: 'Ib', hint: 'Sangrado activo en napa (oozing)' },
    { v: 'IIa', label: 'IIa', hint: 'Vaso visible no sangrante' },
    { v: 'IIb', label: 'IIb', hint: 'Coágulo adherido' },
    { v: 'IIc', label: 'IIc', hint: 'Base con hematina (mancha pigmentada plana)' },
    { v: 'III', label: 'III', hint: 'Base limpia, con fibrina' },
  ];
  var FORREST_TXT = {
    Ia: 'con sangrado activo en jet', Ib: 'con sangrado activo en napa', IIa: 'con vaso visible no sangrante',
    IIb: 'con coágulo adherido', IIc: 'con base con hematina', III: 'de base limpia cubierta por fibrina',
  };
  EndoApp.finding({
    id: 'eso_ulcera', label: 'Úlcera esofágica sin hemostasia (péptica / post-ligadura / post-resección)', group: 'Úlceras', where: W,
    keywords: 'ulcera esofagica forrest post ligadura banda',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'tercio inferior' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 50, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'forrest', label: 'Forrest', type: 'chips', options: FORREST, default: 'III', hint: 'Sin registro de terapia: si se realizó hemostasia endoscópica, usar «Úlcera péptica (Forrest / Sakita-Miwa ± hemostasia)», que registra técnica y resultado (incluye contexto «Marginal»)' },
      { id: 'causa', label: 'Aspecto / contexto', type: 'chips', default: '', options: [
        { v: 'péptica', label: 'Péptica' }, { v: 'post-ligadura', label: 'Post-ligadura', hint: 'Úlcera por caída de banda elástica' },
        { v: 'post-resección', label: 'Post-resección', hint: 'Escara post resección endoscópica' }] },
      { id: 'numero', label: 'Número', type: 'chips', options: ['única', 'múltiples'], default: 'única' },
      { id: 'biopsia', label: 'Biopsias de bordes', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var d = lead(h, v.loc, v.cm);
      var pl = v.numero === 'múltiples';
      var ctx2 = { 'péptica': ', de aspecto péptico', 'post-ligadura': ', en relación con sitio de ligadura previa', 'post-resección': ', correspondiente a escara de resección endoscópica previa' }[v.causa] || '';
      var sz = h.has(v.size) ? (pl ? ', la mayor de aprox. ' : ' de aprox. ') + h.mm(v.size) : '';
      var fr = FORREST_TXT[v.forrest] ? (sz ? ', ' : ' ') + FORREST_TXT[v.forrest] + ' (Forrest ' + v.forrest + ')' : ''; // (EDA-15) sin coma suelta tras «una úlcera»
      return h.join(
        h.sent(d + (pl ? ' se observan úlceras' : ' se observa una úlcera') + sz + fr + ctx2),
        v.biopsia ? h.sent('Se toman biopsias de los bordes') : '');
    },
    concl: function (v, h) {
      var pl = v.numero === 'múltiples';
      return concl(h, (pl ? 'Úlceras esofágicas' : 'Úlcera esofágica') + (v.causa ? ' ' + (pl && v.causa === 'péptica' ? 'pépticas' : v.causa) : ''), EN_LOC(h, v.loc) + (v.forrest ? ',' : ''), v.forrest ? 'Forrest ' + v.forrest : '');
    },
    biopsy: function (v, h) { return concl(h, 'bordes de úlcera esofágica', EN_LOC(h, v.loc)); },
  });

  // ---- Cuerpo extraño / impactación alimentaria ----
  var CE = [
    { v: 'bolo', label: 'Bolo alimentario', hint: 'Impactación alimentaria (habitualmente cárnica)' },
    { v: 'moneda', label: 'Moneda' },
    { v: 'pila', label: 'Pila de botón', hint: 'Urgencia: extracción inmediata' },
    { v: 'protesis', label: 'Prótesis dental' },
    { v: 'punzante', label: 'Objeto punzante', hint: 'Espina, hueso, alfiler: usar capuchón o sobretubo' },
    { v: 'otro', label: 'Otro' },
  ];
  var CE_TXT = { bolo: 'bolo alimentario impactado', moneda: 'cuerpo extraño compatible con moneda', pila: 'pila de botón', protesis: 'prótesis dental', punzante: 'cuerpo extraño punzante', otro: 'cuerpo extraño' };
  var CE_MAN = [
    { v: 'push', label: 'Empuje al estómago', hint: 'Avance suave del bolo hacia el estómago' },
    { v: 'red', label: 'Red de Roth' }, { v: 'asa', label: 'Asa' }, { v: 'pinza', label: 'Pinza' },
    { v: 'canastillo', label: 'Canastillo' }, { v: 'no', label: 'No extraído' },
  ];
  EndoApp.finding({
    id: 'eso_cuerpo_extrano', label: 'Cuerpo extraño / impactación esofágica (hallazgo + manejo simple)', group: 'Cuerpo extraño y post-quirúrgico', where: W,
    keywords: 'cuerpo extrano impactacion bolo alimentario carne moneda pila espina extraccion',
    warn: function (v) { return window.EndoCtl ? EndoCtl.boloWarn(v) : ''; },
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: CE, default: 'bolo' },
      { id: 'detalle', label: 'Detalle', type: 'text', placeholder: 'ej. espina de pescado', show: function (v) { return v.tipo === 'otro' || v.tipo === 'punzante'; } },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'tercio inferior' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 50, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'manejo', label: 'Manejo', type: 'chips', options: CE_MAN, default: '' },
      { id: 'proteccion', label: 'Capuchón / sobretubo', type: 'bool', default: false },
      { id: 'mucosa', label: 'Mucosa tras extracción', type: 'chips', default: 'indemne', options: [
        { v: 'indemne', label: 'Indemne' }, { v: 'erosiones', label: 'Erosiones' }, { v: 'laceracion', label: 'Laceración' }, { v: 'ulcera', label: 'Úlcera' }],
        show: function (v) { return !!v.manejo && v.manejo !== 'no'; } },
    ],
    text: function (v, h) {
      var d = lead(h, v.loc, v.cm);
      var obj = CE_TXT[v.tipo] || 'cuerpo extraño';
      if (h.has(v.detalle) && (v.tipo === 'otro' || v.tipo === 'punzante')) obj += ' (' + String(v.detalle).trim() + ')';
      var s1 = h.sent(d + ' se observa ' + obj + (v.tipo === 'bolo' ? ', que ocupa el lumen' : ''));
      var prot = v.proteccion ? ', con protección mediante capuchón distal/sobretubo' : '';
      var man = {
        push: 'Se empuja suavemente hacia el estómago, sin resistencia' + prot,
        red: 'Se extrae con red de Roth' + prot,
        asa: 'Se extrae con asa' + prot,
        pinza: 'Se extrae con pinza de cuerpo extraño' + prot,
        canastillo: 'Se extrae con canastillo' + prot,
        no: 'No se logra su extracción',
      }[v.manejo] || '';
      var muc = v.manejo === 'no' || !h.has(v.manejo) ? '' : ({ indemne: 'En la revisión posterior, no se observan lesiones en el sitio de impactación', erosiones: 'Revisión posterior con erosiones superficiales en el sitio de impactación', laceracion: 'Revisión posterior con laceración mucosa en el sitio de impactación, sin perforación', ulcera: 'Revisión posterior con úlcera en el sitio de impactación, sin signos de perforación' }[v.mucosa] || '');
      return h.join(s1, man ? h.sent(man) : '', muc ? h.sent(muc) : '');
    },
    concl: function (v, h) {
      var nom = v.tipo === 'bolo' ? 'Impactación alimentaria esofágica' : 'Cuerpo extraño esofágico' + (v.tipo && v.tipo !== 'otro' && v.tipo !== 'punzante' ? ' (' + CE_TXT[v.tipo].replace('cuerpo extraño compatible con ', '') + ')' : '');
      var m = { push: 'resuelta mediante empuje al estómago', red: 'extraído con red', asa: 'extraído con asa', pinza: 'extraído con pinza', canastillo: 'extraído con canastillo', no: 'no extraído' }[v.manejo] || '';
      if (v.tipo === 'bolo') m = m.replace('extraído', 'extraída').replace('no extraída', 'no resuelta');
      else m = m.replace('resuelta mediante empuje', 'empujado');
      return concl(h, nom, EN_LOC(h, v.loc) + (m ? ',' : ''), m);
    },
  });

  // ---- Post-quirúrgico: anastomosis ----
  EndoApp.finding({
    id: 'eso_anastomosis', label: 'Anastomosis (post-esofagectomía / gastrectomía)', group: 'Cuerpo extraño y post-quirúrgico', where: W,
    keywords: 'anastomosis esofagectomia esofagogastrica esofagoyeyunal gastrectomia total ivor lewis postquirurgico',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'esofagogástrica', options: [
        { v: 'esofagogástrica', label: 'Esofagogástrica', hint: 'Post-esofagectomía con ascenso gástrico (tubo gástrico)' },
        { v: 'esofagoyeyunal', label: 'Esofagoyeyunal', hint: 'Post-gastrectomía total (Y de Roux)' },
        { v: 'esofagocolónica', label: 'Esofagocolónica', hint: 'Interposición de colon' }] },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm', min: 14, max: 50, step: 1, hint: 'cm desde la arcada dentaria' },
      { id: 'estado', label: 'Aspecto', type: 'chips', default: 'indemne', options: [
        { v: 'indemne', label: 'Indemne' }, { v: 'estenosis', label: 'Estenosis' },
        { v: 'ulcera', label: 'Úlcera anastomótica' }, { v: 'dehiscencia', label: 'Dehiscencia / fístula' }] },
      { id: 'diam', label: 'Lumen', type: 'size', show: function (v) { return v.estado === 'estenosis'; } },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', options: PASO_EQ, default: 'resistencia', show: function (v) { return v.estado === 'estenosis'; } },
      { id: 'sutura', label: 'Material de sutura visible', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var d = h.has(v.cm) ? 'A ' + h.cm(v.cm) + ' de la arcada dentaria se' : 'Se';
      var est = {
        indemne: 'de calibre adecuado, mucosa indemne, que permite el paso del equipo sin dificultad',
        estenosis: 'estenótica' + (h.has(v.diam) ? ', con lumen estimado de ' + h.mm(v.diam) : '') + (PASO_EQ_TXT[v.paso] ? ', ' + PASO_EQ_TXT[v.paso] : ''),
        ulcera: 'con úlcera anastomótica de base fibrinosa',
        dehiscencia: 'con solución de continuidad de la pared compatible con dehiscencia/fístula anastomótica',
      }[v.estado] || '';
      return h.join(
        h.sent(d + ' identifica anastomosis' + h.opt(v.tipo, ' ') + (est ? ', ' + est : '')),
        v.sutura ? h.sent('Se aprecia material de sutura en la línea anastomótica') : '');
    },
    concl: function (v, h) {
      var e = { indemne: 'de aspecto normal', estenosis: 'con estenosis' + (h.has(v.diam) ? ' (lumen ' + h.mm(v.diam) + ')' : ''), ulcera: 'con úlcera anastomótica', dehiscencia: 'con dehiscencia/fístula' }[v.estado] || '';
      return concl(h, 'Anastomosis' + h.opt(v.tipo, ' '), e);
    },
  });

  // ---- Post-quirúrgico: funduplicatura ----
  var FUNDU = [
    { v: 'integra', label: 'Íntegra', hint: 'Funduplicatura bajo el diafragma, abrazando firmemente el equipo en retrovisión' },
    { v: 'floja', label: 'Laxa / abierta', hint: 'Funduplicatura parcialmente desmantelada, no abraza el equipo' },
    { v: 'deslizada', label: 'Deslizada', hint: 'Slipped: el estómago se desliza a través de la funduplicatura (pliegues proximales a ella)' },
    { v: 'herniada', label: 'Herniada', hint: 'Funduplicatura migrada al tórax, sobre el pinzamiento hiatal' },
    { v: 'desmantelada', label: 'Desmantelada', hint: 'Sin evidencia de funduplicatura' },
  ];
  var FUNDU_TXT = {
    integra: 'íntegra, bajo el pinzamiento diafragmático, que abraza firmemente el equipo',
    floja: 'laxa, parcialmente abierta, que no abraza completamente el equipo',
    deslizada: 'deslizada, con segmento de pliegues gástricos proximal a la envoltura',
    herniada: 'herniada, migrada sobre el pinzamiento hiatal',
    desmantelada: 'desmantelada, sin evidencia de envoltura',
  };
  // eso_funduplicatura eliminado (revisor): se usa est_funduplicatura (sección Estómago, retrovisión) para evitar botón duplicado.

  // ---- Post-quirúrgico: miotomía (POEM / Heller) ----
  EndoApp.finding({
    id: 'eso_post_miotomia', label: 'Post-miotomía (POEM / Heller)', group: 'Cuerpo extraño y post-quirúrgico', where: W,
    keywords: 'poem heller miotomia acalasia control postquirurgico',
    fields: [
      { id: 'tipo', label: 'Procedimiento', type: 'chips', default: 'POEM', options: [
        { v: 'POEM', label: 'POEM', hint: 'Miotomía endoscópica peroral' },
        { v: 'miotomía de Heller', label: 'Heller', hint: 'Miotomía laparoscópica, habitualmente con funduplicatura parcial' }] },
      { id: 'ueg', label: 'UEG', type: 'chips', default: 'abierta', options: [
        { v: 'abierta', label: 'Permeable', hint: 'Paso del equipo sin resistencia' },
        { v: 'resistencia', label: 'Con resistencia' }] },
      { id: 'lumen', label: 'Lumen', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Sin contenido' }, { v: 'contenido', label: 'Contenido retenido' }, { v: 'dilatado', label: 'Dilatado' }] },
      { id: 'esofagitis', label: 'Esofagitis post-miotomía', type: 'bool', default: false, hint: 'Describirla con el hallazgo Esofagitis (Los Ángeles)' },
    ],
    text: function (v, h, ctx) {
      var lum = { normal: 'Lumen esofágico sin contenido retenido', contenido: 'Lumen esofágico con contenido alimentario retenido', dilatado: 'Lumen esofágico dilatado' }[v.lumen] || '';
      var ueg = v.ueg === 'resistencia' ? 'unión esofagogástrica que ofrece resistencia al paso del equipo' : (v.ueg === 'abierta' ? 'unión esofagogástrica permeable, con paso del equipo sin resistencia' : '');
      return h.join(
        h.sent('Antecedente de ' + (v.tipo || 'miotomía') + '.'),
        lum ? h.sent(lum) : '', ueg ? h.sent(ueg) : '',
        v.esofagitis && !laF(ctx) ? h.sent('Se aprecian signos de esofagitis por reflujo') : '');
    },
    concl: function (v, h, ctx) {
      return 'Esófago post ' + (v.tipo || 'miotomía') + (v.ueg === 'resistencia' ? ', con resistencia en la unión esofagogástrica' : (v.lumen === 'normal' && v.ueg === 'abierta' ? ', unión esofagogástrica permeable' : '')) + (v.esofagitis && !laF(ctx) ? ', con signos de esofagitis por reflujo' : '');
    },
  });

  // =====================================================================
  // SECCIÓN laringe (opcional, v1.2.32, Lucho): apagada por defecto; solo se informa si se activa
  // =====================================================================
  var LAR_SIG = [
    { v: 'paquidermia cricofaríngea', label: 'Paquidermia cricofaríngea', hint: 'Engrosamiento paquidérmico de la mucosa de la región cricofaríngea / comisura posterior (RFS)' },
    { v: 'relieve en empedrado de la pared posterior', label: 'Empedrado pared posterior', hint: 'Mucosa de aspecto nodular («cobblestone») de la pared faríngea posterior' },
    { v: 'edema interaritenoideo', label: 'Edema interaritenoideo' },
    { v: 'eritema de aritenoides', label: 'Eritema de aritenoides', hint: 'Eritema/hiperemia limitado a aritenoides (RFS)' },
    { v: 'eritema que se extiende sobre los ventrículos hasta alcanzar las cuerdas vocales', label: 'Eritema hasta cuerdas', hint: 'Eritema difuso que compromete ventrículos y cuerdas vocales' },
    { v: 'obliteración ventricular', label: 'Obliteración ventricular', hint: 'Edema que borra parcial o totalmente el ventrículo laríngeo (RFS)' },
    { v: 'edema de cuerdas vocales', label: 'Edema de cuerdas vocales' },
    { v: 'pseudosulcus (edema subglótico)', label: 'Pseudosulcus', hint: 'Surco bajo la cuerda vocal por edema subglótico (RFS)' },
    { v: 'edema laríngeo difuso', label: 'Edema laríngeo difuso' },
    { v: 'moco endolaríngeo espeso', label: 'Moco endolaríngeo espeso' },
    { v: 'granuloma de la apófisis vocal', label: 'Granuloma', hint: 'Granuloma de contacto en apófisis vocal del aritenoides' },
  ];
  function arr(x) { return Array.isArray(x) ? x : []; }
  function larOn(v) { return !!v.informar; }
  EndoApp.section({
    id: 'laringe', exam: 'eda', order: 15, title: 'Laringe', kind: 'body',
    fields: [
      { id: 'informar', label: 'Informar laringe (opcional)', type: 'bool', default: false, pin: true, hint: 'Apagado: la laringe no aparece en el informe. Actívalo solo si quieres describirla.' },
      { id: 'signos', label: 'Hallazgos', type: 'multi', default: [], wide: true, pin: true, show: larOn, options: LAR_SIG, hint: 'Sin marcar = hipofaringe y laringe de aspecto normal' },
      { id: 'otro', label: 'Otro hallazgo (texto libre)', type: 'text', wide: true, pin: true, show: larOn, placeholder: 'ej. lesión exofítica en repliegue aritenoepiglótico derecho' },
      { id: 'concl', label: 'Conclusión', type: 'chips', default: 'auto', pin: true, show: function (v) { return larOn(v) && (arr(v.signos).length > 0); }, options: [
        { v: 'auto', label: 'Laringitis posterior', hint: 'Signos laríngeos compatibles con reflujo laringofaríngeo' },
        { v: 'no', label: 'Sin línea en la conclusión' }] },
    ],
    text: function (v, h) {
      if (!v.informar) return '';
      var s = arr(v.signos), o = h.has(v.otro) ? String(v.otro).trim().replace(/\.$/, '') : '';
      if (!s.length && !o) return 'Hipofaringe y laringe de aspecto normal.';
      return h.join(s.length ? h.sent('El examen de la hipofaringe y laringe muestra ' + h.list(s)) : '', o ? h.sent(h.cap(o)) : '');
    },
    concl: function (v) {
      if (!v.informar || !arr(v.signos).length || v.concl === 'no') return [];
      return ['Laringitis posterior'];
    },
    conclNormal: function () { return null; },
  });
})();

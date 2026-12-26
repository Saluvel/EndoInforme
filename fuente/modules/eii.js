// Módulo EII: colitis ulcerosa, enfermedad de Crohn, Rutgeerts, reservoritis, CMV, ileítis, displasia en EII.
// Solo hallazgos (no crea secciones). Secciones: ileon, colon, recto.
(function () {
  // ---------- utilidades internas ----------
  function num(x) { if (x === '' || x == null) return null; var n = parseInt(x, 10); return isNaN(n) ? null : n; }
  function sum(arr) { var t = 0, any = false; arr.forEach(function (x) { var n = num(x); if (n !== null) { t += n; any = true; } }); return any ? t : null; }
  function has(x) { if (x === undefined || x === null) return false; if (Array.isArray(x)) return x.length > 0; return String(x).trim() !== ''; }
  // lista con conjunción "y"/"e" correcta en español
  function listY(arr) {
    arr = (arr || []).filter(has).map(String);
    if (!arr.length) return '';
    if (arr.length === 1) return arr[0];
    var last = arr[arr.length - 1];
    var conj = /^(i|hi)(?!e)/i.test(last) || /^í/i.test(last) ? 'e' : 'y';
    return arr.slice(0, -1).join(', ') + ' ' + conj + ' ' + last;
  }
  function art(s) { return /^(unión|válvula|anastomosis)/.test(s) ? 'la ' + s : 'el ' + s; }
  // Ileoscopia no realizada según Datos del examen (acepta ctx con .header, el header directo o {}).
  function noIleo(c) {
    var H = (c && c.header) || c || {};
    return H.ileo === 'No' || H.alcance === 'incompleto' || H.alcance === 'muñón';
  }
  // Alcance efectivo para las biopsias escalonadas (EII-3): examen incompleto (hasta) o estenosis infranqueable propia.
  // Devuelve el índice del segmento más proximal alcanzado (0 recto … 7 ciego) o null si se llegó al ciego.
  var REACH = ['recto', 'colon sigmoides', 'colon descendente', 'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];
  function reachOf(ctx, v) {
    var H = (ctx && ctx.header) || {}, r = null;
    var idx = function (x) { x = String(x || ''); if (/^(recto|unión rectosigmoidea)/.test(x)) return 0; var i = REACH.indexOf(x); return i < 0 ? null : i; };
    if (H.alcance === 'incompleto' && has(H.hasta)) r = idx(H.hasta);
    var est = v && ((v.estenosis === 'infranqueable' && v.est_loc) || (v.est === 'infranqueable' && v.est_loc));
    if (est) { var e = idx(est); if (e !== null && (r === null || e < r)) r = e; }
    return r;
  }
  // segmento más distal que exige cada frasco para considerarse alcanzado
  var FR_NEED = { 'ciego y colon ascendente': 6, 'colon transverso': 4, 'colon descendente': 2, 'colon sigmoides': 1, 'colon descendente y sigmoides': 1 };
  function reachFilter(F, ctx, v) {
    var r = reachOf(ctx, v); if (r === null) return F;
    return F.filter(function (f) { var n = FR_NEED[f[0]]; return n === undefined || n <= r; });
  }
  function frTxt(F) { return F.map(function (f, i) { return 'Frasco ' + (i + 1) + ': ' + f[0]; }).join('; '); }
  function cuFr(ctx, v) {
    var F = reachFilter([['ciego y colon ascendente', 2], ['colon transverso', 2], ['colon descendente', 2], ['colon sigmoides', 2], ['recto', 2]], ctx, v);
    return noIleo(ctx) || reachOf(ctx, v) !== null ? F : [['íleon terminal', 2]].concat(F);
  }
  function cdFr(v, ctx) {
    var re = ((v && v.segs) || []).indexOf('recto') >= 0;
    var F = [['ciego y colon ascendente', 2], ['colon transverso', 2], ['colon descendente y sigmoides', 2], [re ? 'recto (bordes de úlceras y mucosa de aspecto normal)' : 'recto', 2]];
    F = reachFilter(F, ctx, v);
    F = noIleo(ctx) || reachOf(ctx, v) !== null ? F : [['íleon terminal', 2]].concat(F);
    // segmentos no explorados: sin frasco
    var ne = (v && v.noexpl) || [], NE = { 'ciego y colon ascendente': 'colon derecho', 'colon transverso': 'colon transverso', 'colon descendente y sigmoides': 'colon izquierdo', 'íleon terminal': 'íleon' };
    return F.filter(function (f) { return ne.indexOf(NE[f[0]] || (/^recto/.test(f[0]) ? 'recto' : '')) < 0; });
  }
  function secName(ctx) { return ({ ileon: 'íleon terminal', colon: 'colon', recto: 'recto' })[ctx && ctx.section] || 'colon'; }
  function n02(x) { return x == null ? '' : String(x); }
  var C0123 = function (hints, shorts) { return ['0', '1', '2', '3'].map(function (k, i) { var o = { v: k, label: k, hint: hints[i] }; if (shorts) o.short = shorts[i]; return o; }); };

  var CONTEXTO = { id: 'contexto', label: 'Contexto', type: 'chips', default: 'control', options: [
    { v: 'debut', label: 'Debut / diagnóstico', hint: 'Estudio inicial con sospecha de EII' },
    { v: 'control', label: 'Control', hint: 'Evaluación de actividad en enfermedad conocida' },
    { v: 'brote', label: 'Brote', hint: 'Evaluación en reactivación clínica' },
    { v: 'respuesta', label: 'Respuesta a tratamiento', hint: 'Evaluación de curación mucosa tras inicio o cambio de terapia' }] };
  function ctxTxt(c, dz) {
    // 'control' no se redacta: ya consta en la indicación y cortaría la descripción mucosa
    return ({ debut: 'Examen en estudio de sospecha de enfermedad inflamatoria intestinal.', control: '', brote: 'Evaluación en contexto de brote de ' + dz + '.', respuesta: 'Evaluación de respuesta a tratamiento de ' + dz + '.' })[c] || '';
  }

  // v1.2.44: el tratamiento actual se registra en Datos del examen (biológico, dosis y frecuencia) y va al final de la
  // conclusión. Este campo queda solo para informes o plantillas antiguas que ya lo tenían marcado.
  var TTO = { id: 'tto', label: 'Tratamiento actual (antiguo: usar Datos del examen)', type: 'multi', wide: true, default: [], show: function (v) { return has(v.tto); }, options: [
    { v: 'sin tratamiento', label: 'Sin tratamiento' },
    { v: 'mesalazina', label: 'Mesalazina', hint: '5-ASA oral y/o tópico' },
    { v: 'corticoides sistémicos', label: 'Corticoides' },
    { v: 'budesonida', label: 'Budesonida' },
    { v: 'tiopurinas', label: 'Tiopurinas', hint: 'Azatioprina / 6-mercaptopurina' },
    { v: 'metotrexato', label: 'Metotrexato' },
    { v: 'infliximab', label: 'Infliximab', hint: 'Anti-TNF' },
    { v: 'adalimumab', label: 'Adalimumab', hint: 'Anti-TNF' },
    { v: 'vedolizumab', label: 'Vedolizumab', hint: 'Anti-integrina α4β7' },
    { v: 'ustekinumab', label: 'Ustekinumab', hint: 'Anti-IL-12/23' },
    { v: 'risankizumab', label: 'Risankizumab', hint: 'Anti-IL-23 p19' },
    { v: 'mirikizumab', label: 'Mirikizumab', hint: 'Anti-IL-23 p19' },
    { v: 'guselkumab', label: 'Guselkumab', hint: 'Anti-IL-23 p19' },
    { v: 'tofacitinib', label: 'Tofacitinib', hint: 'Inhibidor JAK' },
    { v: 'upadacitinib', label: 'Upadacitinib', hint: 'Inhibidor JAK1' },
    { v: 'filgotinib', label: 'Filgotinib', hint: 'Inhibidor JAK1' },
    { v: 'ozanimod', label: 'Ozanimod', hint: 'Modulador S1P' },
    { v: 'etrasimod', label: 'Etrasimod', hint: 'Modulador S1P' }] };
  var TTO_OTRO = { id: 'tto_otro', label: 'Otro tratamiento', type: 'text', placeholder: 'ej: tacrolimus', show: function (v) { return has(v.tto_otro); } };
  function ttoTxt(v) {
    var t = (v.tto || []).slice(); if (has(v.tto_otro)) t.push(String(v.tto_otro).trim());
    if (!t.length) return '';
    if (t.length === 1 && t[0] === 'sin tratamiento') return 'Actualmente sin tratamiento para la enfermedad inflamatoria intestinal.';
    t = t.filter(function (x) { return x !== 'sin tratamiento'; });
    return 'En tratamiento actual con ' + listY(t) + '.';
  }

  // =====================================================================
  // 1) COLITIS ULCEROSA
  // =====================================================================
  var HASTA = ['recto inferior', 'recto medio', 'recto superior', 'unión rectosigmoidea', 'colon sigmoides', 'colon descendente', 'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];
  function montrealAuto(seg) {
    var i = HASTA.indexOf(seg); if (i < 0) return '';
    if (i <= 3) return 'E1'; if (i <= 6) return 'E2'; return 'E3';
  }
  var MONT_N = { E1: 'proctitis ulcerosa', E2: 'colitis ulcerosa izquierda', E3: 'colitis ulcerosa extensa' };
  var MAYO_D = {
    '0': 'mucosa sin actividad inflamatoria, con patrón vascular conservado',
    '1': 'eritema, disminución del patrón vascular y friabilidad leve',
    '2': 'eritema marcado, ausencia del patrón vascular, friabilidad y erosiones',
    '3': 'sangrado espontáneo y ulceraciones' };
  var MAYO_SEV = { '0': 'en remisión endoscópica', '1': 'con actividad endoscópica leve', '2': 'con actividad endoscópica moderada', '3': 'con actividad endoscópica grave' };
  function uceisCat(t) { return t <= 1 ? 'remisión' : t <= 4 ? 'actividad leve' : t <= 6 ? 'actividad moderada' : 'actividad grave'; }
  function cuMont(v) { return v.montreal && v.montreal !== 'auto' ? v.montreal : montrealAuto(v.hasta); }
  function cuUceis(v) { return v.uceis && [v.u_v, v.u_s, v.u_e].every(function (x) { return num(x) !== null; }) ? sum([v.u_v, v.u_s, v.u_e]) : null; }
  // Mayo y UCEIS groseramente discordantes (aviso para el médico; no se corrige ningún valor)
  function cuDiscord(v) {
    var m = num(v.mayo), u = cuUceis(v);
    if (m === null || u === null) return false;
    return (m === 0 && u >= 3) || (m === 1 && u >= 5) || (m === 2 && u <= 1) || (m === 3 && u <= 2);
  }
  function cuParcial(v) { return v.mclin ? sum([v.mc_frec, v.mc_sang, v.mc_pga]) : null; }

  EndoApp.finding({
    id: 'eii_cu', label: 'Colitis ulcerosa (Mayo / UCEIS / Montreal)', group: 'Enfermedad inflamatoria intestinal',
    // aviso en la app (hook warn de core), no en el informe (EII-5)
    // EII-11: Mayo sin marcar = «Falta por llenar»; UCEIS activo sin puntuar = «por confirmar»
    warn: function (v) {
      return [!has(v.mayo) ? { text: 'Mayo endoscópico', field: 'mayo' } : cuDiscord(v) ? { text: 'Mayo endoscópico ' + v.mayo + ' y UCEIS ' + cuUceis(v) + ' discordantes', field: 'mayo', soft: true } : '',
        v.uceis && [v.u_v, v.u_s, v.u_e].every(function (x) { return num(x) === null; }) ? { text: 'UCEIS sin puntuar', field: 'u_v', soft: true } : ''];
    },
    // CU es colónica: se ofrece en colon y recto (la ileítis por reflujo se marca con «Backwash ileitis»)
    where: ['colon', 'recto'], prio: 10,
    keywords: 'colitis ulcerosa cu eii mayo uceis montreal proctitis pancolitis rectocolitis backwash pseudopolipos',
    fields: [
      { id: 'hasta', label: 'Extensión desde margen anal hasta', type: 'select', default: 'colon sigmoides', options: HASTA.map(function (s) { return { v: s, label: s === 'ciego' ? 'ciego (pancolitis)' : s }; }) },
      { id: 'hasta_cm', label: 'Límite proximal a', type: 'num', unit: 'cm del margen anal', min: 1, max: 200, step: 1 },
      // desc: criterios a la vista en cada botón; badge: puntaje y categoría junto a la etiqueta (v1.2.50, Lucho)
      { id: 'mayo', label: 'Mayo endoscópico', type: 'chips', default: '', key: true, desc: true, badge: function (v) { return has(v.mayo) ? v.mayo + '/3 · ' + ['remisión', 'actividad leve', 'actividad moderada', 'actividad grave'][+v.mayo] : ''; }, options: [ // EII-11 (Lucho): sin puntaje de fábrica
        { v: '0', label: '0', hint: 'Normal o enfermedad inactiva', short: 'Normal o inactiva' },
        { v: '1', label: '1', hint: 'Leve: eritema, disminución del patrón vascular, friabilidad leve (en Mayo modificado, cualquier friabilidad = Mayo 2)', short: 'Leve: eritema, ↓ patrón vascular, friabilidad leve' },
        { v: '2', label: '2', hint: 'Moderada: eritema marcado, ausencia de patrón vascular, friabilidad, erosiones', short: 'Moderada: eritema marcado, sin patrón vascular, friabilidad, erosiones' },
        { v: '3', label: '3', hint: 'Grave: sangrado espontáneo, ulceraciones', short: 'Grave: sangrado espontáneo, úlceras' }] },
      { id: 'uceis', label: 'Calcular UCEIS', type: 'bool', default: true, hint: 'Si Mayo y UCEIS resultan discordantes (p. ej. Mayo 0-1 con UCEIS ≥5, o Mayo 3 con UCEIS ≤2) el texto agrega una nota para revisar los puntajes' },
      { id: 'u_v', key: true, label: 'UCEIS · patrón vascular', type: 'chips', default: '', desc: true, show: function (v) { return !!v.uceis; },
        badge: function (v) { var u = cuUceis(v); return u === null ? '' : 'UCEIS ' + u + '/8 · ' + uceisCat(u); }, options: [
        { v: '0', label: '0', hint: 'Normal: patrón vascular arborescente bien definido, o con borramiento parcheado de capilares', short: 'Normal, arborescente' },
        { v: '1', label: '1', hint: 'Obliteración parcheada del patrón vascular', short: 'Obliteración parcheada' },
        { v: '2', label: '2', hint: 'Obliteración completa del patrón vascular', short: 'Obliteración completa' }] },
      { id: 'u_s', key: true, label: 'UCEIS · sangrado', type: 'chips', default: '', desc: true, show: function (v) { return !!v.uceis; }, options: C0123([
        'Sin sangrado visible',
        'Mucoso: puntos o estrías de sangre coagulada en la superficie mucosa, que se lavan',
        'Luminal leve: algo de sangre líquida libre en el lumen',
        'Luminal moderado o grave: sangre franca en el lumen o sangrado en napa persistente tras lavado'], ['Sin sangrado', 'Mucoso: sangre coagulada que se lava', 'Luminal leve: algo de sangre líquida', 'Luminal moderado-grave: sangre franca o en napa']) },
      { id: 'u_e', key: true, label: 'UCEIS · erosiones y úlceras', type: 'chips', default: '', desc: true, show: function (v) { return !!v.uceis; }, options: C0123([
        'Sin erosiones ni úlceras',
        'Erosiones: defectos ≤5 mm, blancos o amarillos, de borde plano',
        'Úlcera superficial: >5 mm, cubierta de fibrina, superficial',
        'Úlcera profunda: excavada, con borde ligeramente elevado'], ['Sin erosiones ni úlceras', 'Erosiones ≤5mm, borde plano', 'Úlcera superficial >5mm, con fibrina', 'Úlcera profunda, excavada']) },
      { id: 'montreal', label: 'Montreal', type: 'chips', default: 'auto', options: [
        { v: 'auto', label: 'Auto', hint: 'Se calcula según el límite proximal elegido' },
        { v: 'E1', label: 'E1', hint: 'Proctitis: compromiso limitado al recto (hasta la unión rectosigmoidea)' },
        { v: 'E2', label: 'E2', hint: 'Colitis izquierda: compromiso distal al ángulo esplénico' },
        { v: 'E3', label: 'E3', hint: 'Colitis extensa: compromiso proximal al ángulo esplénico (incluye pancolitis)' }] },
      CONTEXTO,
      { id: 'recto_resp', label: 'Recto respetado', type: 'bool', nulo: /recto (?:esta |se ve |de aspecto )?(?:respetado|normal|indemne|conservado|sin (?:lesion|compromiso|alterac))|respeta(?:ndo)? (?:el )?recto|sin compromiso (?:del? )?rect/, nuloNo: /(?:compromet\w*|compromiso) (?:de |del |el )?rect|recto comprometido|rectocolitis/, default: false, hint: 'Por ejemplo con tratamiento tópico: el informe deja de decir que la colitis parte del margen anal', show: function (v) { return cuMont(v) !== 'E1'; } },
      { id: 'continuo', label: 'Compromiso continuo y simétrico', type: 'bool', default: true },
      { id: 'limite', label: 'Límite proximal', type: 'chips', default: 'nítido', options: [{ v: 'nítido', hint: 'Transición abrupta a mucosa normal' }, { v: 'gradual', hint: 'Transición progresiva' }], show: function (v) { return v.mayo !== '0'; } },
      { id: 'desc', label: 'Describir hallazgos (si se deja vacío, se redacta según Mayo)', type: 'multi', wide: true, default: [], options: ['eritema', 'edema', 'pérdida del patrón vascular', 'granularidad', 'friabilidad', 'erosiones', 'úlceras superficiales', 'úlceras profundas', 'exudado mucopurulento', 'sangrado espontáneo'] },
      { id: 'parche', label: 'Parche cecal / periapendicular', type: 'bool', default: false, hint: 'Inflamación periapendicular aislada en CU izquierda: no cambia la extensión Montreal', show: function (v) { return cuMont(v) !== 'E3'; } },
      { id: 'backwash', label: 'Backwash ileitis', type: 'bool', default: false, hint: 'Ileítis por reflujo en pancolitis', show: function (v, ctx) { return cuMont(v) === 'E3' && !noIleo(ctx); } },
      { id: 'pseudo', label: 'Pseudopólipos inflamatorios', type: 'chips', default: '', options: [{ v: '', label: 'No' }, { v: 'aislados', label: 'Aislados' }, { v: 'múltiples', label: 'Múltiples' }, { v: 'abundantes', label: 'Abundantes (dificultan la vigilancia)' }] },
      { id: 'puentes', label: 'Puentes mucosos', type: 'bool', default: false },
      { id: 'estenosis', label: 'Estenosis', type: 'chips', default: '', options: [{ v: '', label: 'No' }, { v: 'franqueable', hint: 'Permite el paso del endoscopio' }, { v: 'infranqueable', hint: 'No permite el paso del endoscopio' }] },
      { id: 'est_loc', label: 'Ubicación de la estenosis', type: 'select', options: HASTA.slice().reverse(), show: function (v) { return has(v.estenosis); } },
      TTO, TTO_OTRO,
      { id: 'mclin', label: 'Agregar Mayo clínico (parcial/total)', type: 'bool', default: false },
      { id: 'mc_frec', label: 'Frecuencia de deposiciones', type: 'chips', desc: true, badge: function (v) { var p = cuParcial(v); return p === null || [v.mc_frec, v.mc_sang, v.mc_pga].some(function (x) { return num(x) === null; }) ? '' : 'Mayo parcial ' + p + '/9' + (has(v.mayo) ? ' · total ' + (p + (+v.mayo)) + '/12' : ''); }, show: function (v) { return !!v.mclin; }, options: C0123(['Normal', '1-2 deposiciones/día más de lo habitual', '3-4 deposiciones/día más de lo habitual', '≥5 deposiciones/día más de lo habitual']) },
      { id: 'mc_sang', label: 'Sangrado rectal', type: 'chips', desc: true, show: function (v) { return !!v.mclin; }, options: C0123(['Sin sangrado', 'Estrías de sangre en menos de la mitad de las deposiciones', 'Sangre evidente en la mayoría de las deposiciones', 'Sangre sola, sin deposición']) },
      { id: 'mc_pga', label: 'Evaluación global médica', type: 'chips', desc: true, show: function (v) { return !!v.mclin; }, options: C0123(['Normal', 'Enfermedad leve', 'Enfermedad moderada', 'Enfermedad grave']) },
      { id: 'biop', label: 'Biopsias escalonadas', type: 'chips', default: 'tomadas', options: [{ v: '', label: 'No' }, { v: 'tomadas', label: 'Tomadas', hint: 'Se redacta la toma de biopsias por segmento en frascos separados' }, { v: 'sugeridas', label: 'Sugerir', hint: 'Se deja como recomendación' }] },
    ],
    text: function (v, h, ctx) {
      var mont = cuMont(v), mayo = v.mayo, u = cuUceis(v);
      var hastaTxt = has(v.hasta) ? 'hasta ' + art(v.hasta) + (v.hasta === 'ciego' ? ' (pancolitis)' : '') : '';
      var cmTxt = has(v.hasta_cm) ? 'a ' + h.cm(v.hasta_cm) + ' del margen anal' : '';
      var extTxt = h.join('desde el margen anal', hastaTxt) + (cmTxt ? ' (límite ' + cmTxt + ')' : '');
      if (!hastaTxt && !cmTxt) extTxt = 'desde el margen anal';
      var resp = v.recto_resp === true && mont !== 'E1';
      if (resp) extTxt = (hastaTxt || cmTxt ? 'que se extiende ' + (hastaTxt ? hastaTxt + (cmTxt ? ' (límite ' + cmTxt + ')' : '') : 'hasta los ' + h.cm(v.hasta_cm) + ' del margen anal') + ', ' : '') + 'con recto respetado';
      var feats = (v.desc || []).length ? listY(v.desc) : (MAYO_D[mayo] || '');
      var scoreBits = [];
      if (has(mayo)) scoreBits.push('Mayo endoscópico ' + mayo);
      if (u !== null) scoreBits.push('UCEIS ' + u + '/8: patrón vascular ' + n02(num(v.u_v) === null ? '-' : v.u_v) + ', sangrado ' + n02(num(v.u_s) === null ? '-' : v.u_s) + ', erosiones/úlceras ' + n02(num(v.u_e) === null ? '-' : v.u_e));
      var scores = scoreBits.length ? '(' + scoreBits.join('; ') + ')' : '';
      var s = [];
      s.push(ctxTxt(v.contexto, 'colitis ulcerosa'));
      if (mayo === '0') {
        var seg0 = has(v.hasta) ? 'En el segmento comprendido entre el margen anal y ' + art(v.hasta) + (cmTxt ? ' (' + cmTxt + ')' : '') + ', correspondiente a la extensión conocida de la enfermedad' + (v.hasta === 'ciego' ? ' (pancolitis),' : ',') : (cmTxt ? 'En el segmento comprendido entre el margen anal y los ' + h.cm(v.hasta_cm) + ',' : 'En la extensión explorada');
        s.push(h.sent(seg0, 'se observa', (v.desc || []).length ? feats : MAYO_D['0'], scores));
      } else {
        var dist = v.continuo && !resp ? 'compromiso inflamatorio mucoso continuo y simétrico' : 'compromiso inflamatorio mucoso';
        s.push(h.sent('Se observa', dist, extTxt + (feats ? ',' : ''), feats ? 'caracterizado por ' + feats : '', scores));
        // si el texto base del colon ya declaró normales los segmentos proximales (alcance ciego), no repetir
        var baseOk = ctx && ctx.header && (ctx.header.alcance || 'ciego') === 'ciego' && ctx.section !== 'ileon';
        if (has(v.limite) && (hastaTxt || cmTxt) && v.hasta !== 'ciego') s.push(h.sent('Límite proximal', v.limite, v.hasta === 'ciego' || baseOk ? '' : ', con mucosa proximal de aspecto normal'));
      }
      if (mont) s.push(h.sent('Extensión Montreal', mont, '(' + MONT_N[mont] + ')'));
      if (v.parche && mont !== 'E3') s.push(h.sent('Se aprecia además parche inflamatorio cecal periapendicular, aislado, con mucosa intermedia indemne'));
      if (v.backwash && mont === 'E3' && !noIleo(ctx) && !(ctx && ctx.header && ctx.header.ileo === 'Sí' && ctx.section !== 'ileon')) s.push(h.sent('Se intuba íleon terminal, que presenta eritema y edema mucoso leve en continuidad con la válvula ileocecal, compatible con ileítis por reflujo (backwash ileitis)'));
      if (has(v.pseudo)) s.push(h.sent('Se observan pseudopólipos inflamatorios', v.pseudo, v.pseudo === 'abundantes' ? ', que dificultan la evaluación de la mucosa para vigilancia de displasia' : ''));
      if (v.puentes) s.push(h.sent('Se identifican puentes mucosos'));
      if (has(v.estenosis)) s.push(h.sent('Se aprecia estenosis', h.opt(v.est_loc, 'en ' ), ',', v.estenosis === 'infranqueable' ? 'infranqueable con el endoscopio' : 'franqueable con el endoscopio', ', de superficie regular; se toman biopsias para descartar neoplasia'));
      var pm = cuParcial(v);
      if (pm !== null) {
        var tot = has(mayo) ? ' Mayo total ' + (pm + num(mayo)) + '/12.' : '';
        s.push('Mayo parcial ' + pm + '/9 (deposiciones ' + (num(v.mc_frec) === null ? '-' : v.mc_frec) + ', sangrado rectal ' + (num(v.mc_sang) === null ? '-' : v.mc_sang) + ', evaluación global ' + (num(v.mc_pga) === null ? '-' : v.mc_pga) + ').' + tot);
      }
      s.push(ttoTxt(v));
      var frascos = frTxt(cuFr(ctx, v)) + ' (al menos 2 muestras por segmento, incluyendo mucosa de aspecto normal)';
      if (v.biop === 'tomadas') s.push('Se toman biopsias escalonadas por segmento, en frascos separados (detalle en sección Biopsias).');
      if (v.biop === 'sugeridas') s.push('Se sugiere toma de biopsias escalonadas por segmento, en frascos separados: ' + frascos + '.');
      return h.join.apply(null, s);
    },
    frascos: function (v, h, ctx) { return v && v.biop === 'tomadas' ? cuFr(ctx, v) : []; },
    concl: function (v, h, ctx) {
      var mont = cuMont(v), u = cuUceis(v);
      var base = mont ? (MONT_N[mont] + ' (Montreal ' + mont + ')') : 'colitis ulcerosa';
      if (v.contexto === 'debut') base = 'hallazgos sugerentes de ' + base;
      var sc = []; if (has(v.mayo)) sc.push('Mayo ' + v.mayo); if (u !== null) sc.push('UCEIS ' + u);
      var sev = has(v.mayo) ? MAYO_SEV[v.mayo] : (u !== null ? 'con ' + uceisCat(u) + ' endoscópica' : '');
      var out = base + (sev ? ' ' + sev : '') + (sc.length ? ' (' + sc.join(', ') + ')' : '');
      if (v.recto_resp === true && mont !== 'E1' && String(v.mayo) !== '0') out += ', con recto respetado';
      if (has(v.estenosis)) out += ', con estenosis ' + v.estenosis + (has(v.est_loc) ? ' en ' + v.est_loc : '');
      if (v.backwash && mont === 'E3' && !noIleo(ctx)) out += ', con ileítis por reflujo (backwash ileitis)';
      return out;
    },
    biopsy: function () { return 'biopsias escalonadas de íleon, colon y recto (colitis ulcerosa)'; },
  });

  // =====================================================================
  // 2) ENFERMEDAD DE CROHN — SES-CD
  // =====================================================================
  var SEGS = [
    { k: 'il', n: 'íleon' }, { k: 'cd', n: 'colon derecho' }, { k: 'tr', n: 'colon transverso' },
    { k: 'ci', n: 'colon izquierdo' }, { k: 're', n: 'recto' }];
  var SES_U = ['Sin úlceras', 'Úlceras aftoides (0,1-0,5 cm)', 'Úlceras grandes (0,5-2 cm)', 'Úlceras muy grandes (>2 cm)'];
  var SES_S = ['Sin superficie ulcerada', '<10% de superficie ulcerada', '10-30% de superficie ulcerada', '>30% de superficie ulcerada'];
  var SES_A = ['Segmento no afectado', '<50% de superficie afectada', '50-75% de superficie afectada', '>75% de superficie afectada'];
  var SES_E = ['Sin estenosis', 'Estenosis única, franqueable', 'Estenosis múltiples, franqueables', 'Estenosis infranqueable'];
  var SES_U_T = ['sin úlceras', 'úlceras aftoides de 0,1-0,5 cm', 'úlceras grandes de 0,5-2 cm', 'úlceras muy grandes, >2 cm'];
  var SES_S_T = ['sin superficie ulcerada', 'superficie ulcerada <10%', 'superficie ulcerada 10-30%', 'superficie ulcerada >30%'];
  var SES_A_T = ['sin superficie afectada', 'superficie afectada <50%', 'superficie afectada 50-75%', 'superficie afectada >75%'];
  var SES_E_T = ['sin estenosis', 'estenosis única franqueable', 'estenosis múltiples franqueables', 'estenosis infranqueable'];
  function sesCat(t) { return t <= 2 ? 'remisión endoscópica' : t <= 6 ? 'actividad endoscópica leve' : t <= 15 ? 'actividad endoscópica moderada' : 'actividad endoscópica grave'; }
  // segmentos puntuados: los marcados, sin los no explorados ni el íleon si no hubo ileoscopia
  function sesSegs(v, ctx) { var sel = v.segs || [], ne = v.noexpl || [], noI = !!ctx && noIleo(ctx); return SEGS.filter(function (s) { return sel.indexOf(s.n) >= 0 && ne.indexOf(s.n) < 0 && !(noI && s.k === 'il'); }); }
  function sesTotal(v, ctx) {
    var segs = sesSegs(v, ctx); if (!segs.length) return null;
    var t = 0, any = false;
    var inc = false;
    segs.forEach(function (s) {
      var q = [v['s_' + s.k + '_u'], v['s_' + s.k + '_s'], v['s_' + s.k + '_a'], v['s_' + s.k + '_e']];
      var x = sum(q); if (x !== null) { t += x; any = true; if (q.some(function (y) { return num(y) === null; })) inc = true; }
    });
    // segmento con descriptores a medio llenar: no informar un total (EII-12, junto con el panel de core)
    return any && !inc ? t : null;
  }
  function montL(v, ctx) {
    var segs = sesSegs(v, ctx).map(function (s) { return s.k; });
    var il = segs.indexOf('il') >= 0, col = segs.some(function (k) { return k !== 'il'; });
    if (il && col) return { c: 'L3', n: 'ileocolónica' };
    if (il) return { c: 'L1', n: 'ileal' };
    // íleon no evaluado (sin ileoscopia o no explorado): no afirmar L2 (EII-7)
    if (col && (noIleo(ctx) || (v.noexpl || []).indexOf('íleon') >= 0)) return { c: '', n: 'colónica; íleon no evaluado', ne: true };
    if (col) return { c: 'L2', n: 'colónica' };
    return null;
  }
  var crohnFields = [
    // EII-11 (Lucho): SES-CD sin segmento ni puntaje de fábrica
    { id: 'segs', label: 'Segmentos comprometidos (SES-CD)', type: 'multi', wide: true, default: [], options: SEGS.map(function (s) { return s.n; }), hint: 'Elija los segmentos con lesiones; solo esos despliegan sus 4 variables' },
  ];
  SEGS.forEach(function (s) {
    var sh = function (v) { return (v.segs || []).indexOf(s.n) >= 0; };
    var L = s.n.charAt(0).toUpperCase() + s.n.slice(1);
    crohnFields.push({ id: 's_' + s.k + '_u', label: L + ' · tamaño de úlceras', type: 'chips', default: '', key: true, show: sh, options: C0123(SES_U) });
    crohnFields.push({ id: 's_' + s.k + '_s', label: L + ' · superficie ulcerada', type: 'chips', default: '', key: true, show: sh, options: C0123(SES_S) });
    crohnFields.push({ id: 's_' + s.k + '_a', label: L + ' · superficie afectada', type: 'chips', default: '', key: true, show: sh, options: C0123(SES_A) });
    crohnFields.push({ id: 's_' + s.k + '_e', label: L + ' · estenosis', type: 'chips', default: '', key: true, show: sh, options: C0123(SES_E) });
  });
  crohnFields = crohnFields.concat([
    { id: 'lesiones', label: 'Descripción de lesiones', type: 'multi', wide: true, default: ['úlceras aftoides', 'áreas de mucosa respetada (skip lesions)'], options: [
      { v: 'úlceras aftoides', hint: 'Pequeñas erosiones con halo eritematoso' },
      { v: 'úlceras serpiginosas', hint: 'Úlceras irregulares, de trayecto sinuoso' },
      { v: 'úlceras longitudinales', hint: 'Úlceras lineales profundas, paralelas al eje del lumen' },
      { v: 'patrón en empedrado', hint: 'Islotes de mucosa edematosa separados por úlceras lineales que se entrecruzan (cobblestone)' },
      { v: 'áreas de mucosa respetada (skip lesions)', hint: 'Compromiso discontinuo con mucosa normal intercalada' },
      { v: 'compromiso de la válvula ileocecal', hint: 'Válvula ulcerada, deformada o estenótica' },
      { v: 'pseudopólipos inflamatorios' },
      { v: 'cicatrices de úlceras previas' }] },
    { id: 'noexpl', label: 'Segmentos no explorados', type: 'multi', key: true, default: [], options: SEGS.map(function (s) { return s.n; }), hint: 'No se puntúan en el SES-CD' },
    { id: 'est', label: 'Estenosis', type: 'chips', default: '', options: [{ v: '', label: 'No' }, { v: 'franqueable', hint: 'Permite el paso del endoscopio' }, { v: 'infranqueable', hint: 'No permite el paso del endoscopio' }] },
    { id: 'est_loc', label: 'Ubicación de la estenosis', type: 'select', default: 'válvula ileocecal', options: ['íleon terminal', 'válvula ileocecal', 'ciego', 'colon ascendente', 'ángulo hepático', 'colon transverso', 'ángulo esplénico', 'colon descendente', 'colon sigmoides', 'recto', 'anastomosis'], show: function (v) { return has(v.est); } },
    { id: 'est_long', label: 'Longitud de la estenosis', type: 'num', unit: 'cm', min: 0, max: 30, step: 0.5, show: function (v) { return has(v.est); } },
    { id: 'est_ulc', label: 'Estenosis ulcerada', type: 'bool', default: false, show: function (v) { return has(v.est); } },
    { id: 'fistula', label: 'Orificio fistuloso visible', type: 'bool', default: false },
    { id: 'fist_loc', label: 'Ubicación del orificio fistuloso', type: 'text', placeholder: 'ej: colon sigmoides', show: function (v) { return !!v.fistula; } },
    { id: 'perianal', label: 'Compromiso perianal', type: 'multi', wide: true, default: [], options: ['orificio fistuloso perianal', 'absceso o área fluctuante', 'fisura anal', 'úlcera del canal anal', 'plicomas inflamatorios', 'estenosis anal'] },
    CONTEXTO, TTO, TTO_OTRO,
    { id: 'biop', label: 'Biopsias', type: 'chips', default: 'tomadas', options: [{ v: '', label: 'No' }, { v: 'tomadas', label: 'Escalonadas tomadas' }, { v: 'sugeridas', label: 'Sugerir' }] },
  ]);
  function crohnBehavior(v, ctx) {
    var sesE = sesSegs(v, ctx).some(function (s) { return Number(v['s_' + s.k + '_e']) > 0; });
    var b = v.fistula ? 'B3' : has(v.est) || sesE ? 'B2' : 'B1';
    return b + ((v.perianal || []).length ? 'p' : '');
  }
  EndoApp.finding({
    id: 'eii_crohn', label: 'Enfermedad de Crohn (SES-CD)', group: 'Enfermedad inflamatoria intestinal',
    where: ['colon', 'ileon', 'recto'], prio: 10,
    keywords: 'crohn ses-cd sescd eii empedrado aftas aftoides serpiginosas skip lesions fistula estenosis perianal montreal',
    fields: crohnFields,
    // segmento SES-CD con descriptores incompletos: «Falta por llenar» en la app (EII-12)
    warn: function (v, ctx) {
      return sesSegs(v, ctx).filter(function (sg) {
        var q = [v['s_' + sg.k + '_u'], v['s_' + sg.k + '_s'], v['s_' + sg.k + '_a'], v['s_' + sg.k + '_e']];
        return q.some(function (y) { return num(y) === null; }); // incompletos o sin marcar (EII-11: ya no vienen de fábrica)
      }).map(function (sg) { return { text: 'SES-CD: descriptores incompletos en ' + (sg.n || sg.k), field: 's_' + sg.k + '_u' }; })
        // estenosis registrada que no suma en la variable de estenosis del SES-CD (EII-13)
        .concat(!(v.segs || []).length ? [{ text: 'SES-CD sin segmentos puntuados', field: 'segs', soft: true }] : []) // EII-11
        .concat(has(v.est) && v.est !== 'no' && sesSegs(v, ctx).length && !sesSegs(v, ctx).some(function (sg) { return (num(v['s_' + sg.k + '_e']) || 0) > 0; }) ? [{ text: 'estenosis registrada sin puntaje de estenosis en el SES-CD', field: 'est', soft: true }] : []);
    },
    text: function (v, h, ctx) {
      var s = [], segs = sesSegs(v, ctx), total = sesTotal(v, ctx), L = montL(v, ctx);
      s.push(ctxTxt(v.contexto, 'enfermedad de Crohn'));
      var les = v.lesiones || [];
      var lesMain = les.filter(function (x) { return !/skip/.test(x); });
      var skip = les.some(function (x) { return /skip/.test(x); });
      var feats = lesMain.slice(); if (skip) feats.push('áreas de mucosa respetada intercaladas (skip lesions)');
      if (segs.length) {
        var segTxt = 'd' + listY(segs.map(function (x) { return 'el ' + x.n; })).replace(/^el /, 'el ');
        s.push(h.sent('Se observa compromiso inflamatorio', skip ? 'segmentario y discontinuo' : '', segTxt + (feats.length ? ',' : ''), feats.length ? 'con ' + listY(feats) : ''));
      } else if (feats.length) {
        var fL = lesMain.length ? feats : ['lesiones inflamatorias'].concat(feats);
        s.push(h.sent(fL.length === 1 && /^(compromiso|patrón)/.test(fL[0]) ? 'Se observa' : 'Se observan', listY(fL)));
      }
      if (segs.length) {
        var parts = segs.map(function (x) {
          var vals = ['u', 's', 'a', 'e'].map(function (q) { return num(v['s_' + x.k + '_' + q]); });
          var st = sum(vals);
          var d = [];
          if (vals[0] !== null) d.push(SES_U_T[vals[0]]);
          if (vals[1] !== null) d.push(SES_S_T[vals[1]]);
          if (vals[2] !== null) d.push(SES_A_T[vals[2]]);
          if (vals[3] !== null) d.push(SES_E_T[vals[3]]);
          return x.n + (st !== null ? ' ' + st : '') + (d.length ? ' (' + d.join('; ') + ')' : '');
        });
        s.push('SES-CD por segmento: ' + parts.join('; ') + '.');
      }
      if ((v.noexpl || []).length) s.push(h.sent('Segmentos no explorados, no puntuados:', listY(v.noexpl)));
      if (total !== null) s.push(h.sent('SES-CD total', String(total) + ',', sesCat(total)));
      if (has(v.est)) s.push(h.sent('Se aprecia estenosis', v.est_ulc ? 'ulcerada' : '', has(v.est_loc) ? 'en ' + art(v.est_loc) : '', has(v.est_long) ? ', de aprox. ' + h.cm(v.est_long) + ' de longitud,' : ',', v.est === 'infranqueable' ? 'infranqueable con el endoscopio, que impide la progresión' : 'franqueable con el endoscopio'));
      if (v.fistula) s.push(h.sent('Se identifica orificio fistuloso', h.opt(v.fist_loc, 'en '), ', de bordes inflamatorios'));
      if ((v.perianal || []).length) s.push(h.sent('En la región perianal se observa', listY(v.perianal)));
      if (L) s.push(h.sent('Fenotipo de Montreal sugerido por los hallazgos endoscópicos:', L.c, crohnBehavior(v, ctx), '(localización', L.n + ')'));
      s.push(ttoTxt(v));
      var fr = frTxt(cdFr(v, ctx));
      if (v.biop === 'tomadas') s.push('Se toman biopsias escalonadas por segmento, en frascos separados (detalle en sección Biopsias).');
      if (v.biop === 'sugeridas' && fr) s.push('Se sugiere toma de biopsias escalonadas por segmento: ' + fr + '.');
      return h.join.apply(null, s);
    },
    frascos: function (v, h, ctx) { return v && v.biop === 'tomadas' ? cdFr(v, ctx) : []; },
    concl: function (v, h, ctx) {
      var total = sesTotal(v, ctx), L = montL(v, ctx);
      var out = (v.contexto === 'debut' ? 'hallazgos sugerentes de enfermedad de Crohn' : 'enfermedad de Crohn') + (L ? (L.ne ? ' con compromiso colónico (íleon no evaluado)' : ' ' + L.n) : '');
      if (total !== null) out += (L && L.ne ? ',' : '') + ' con ' + sesCat(total) + ' (SES-CD ' + total + ')';
      var extra = [];
      if (has(v.est)) extra.push('estenosis ' + v.est + (has(v.est_loc) ? ' en ' + art(v.est_loc) : ''));
      if (v.fistula) extra.push('orificio fistuloso');
      if ((v.perianal || []).length) extra.push('compromiso perianal');
      if (extra.length) out += ', con ' + listY(extra);
      return out;
    },
    biopsy: function () { return 'biopsias escalonadas de íleon y colon (enfermedad de Crohn)'; },
  });

  // =====================================================================
  // 3) RUTGEERTS — recurrencia postoperatoria
  // =====================================================================
  var RUT_D = {
    i0: 'La mucosa de la anastomosis y del íleon neoterminal no presenta lesiones',
    i1: 'Se observan 5 o menos lesiones aftoides en el íleon neoterminal, con mucosa intermedia normal',
    i2a: 'Se observan lesiones confinadas a la anastomosis ileocólica, con íleon neoterminal indemne',
    i2b: 'Se observan más de 5 lesiones aftoides con mucosa normal entre ellas, o áreas salteadas de lesiones de mayor tamaño, en el íleon neoterminal',
    i2: 'Se observan más de 5 lesiones aftoides con mucosa normal entre ellas, áreas salteadas de lesiones de mayor tamaño o lesiones confinadas a la anastomosis ileocólica',
    i3: 'Se observa ileítis aftosa difusa, con mucosa difusamente inflamada en el íleon neoterminal',
    i4: 'Se observa inflamación difusa del íleon neoterminal con úlceras grandes, nódulos y/o estenosis' };
  EndoApp.finding({
    id: 'eii_rutgeerts', label: 'Recurrencia posquirúrgica de Crohn (Rutgeerts)', group: 'Enfermedad inflamatoria intestinal',
    where: ['ileon', 'colon'],
    keywords: 'rutgeerts recurrencia postoperatoria posquirurgica crohn anastomosis ileocolica neoterminal resección ileocecal',
    fields: [
      { id: 'rut', label: 'Rutgeerts', type: 'chips', default: 'i0', desc: true, options: [
        { v: 'i0', hint: 'Sin lesiones en el íleon neoterminal' },
        { v: 'i1', hint: '≤5 lesiones aftoides' },
        { v: 'i2a', hint: 'Modificada: lesiones confinadas a la anastomosis ileocólica (con o sin estenosis anastomótica)', short: 'Lesiones solo en la anastomosis' },
        { v: 'i2b', hint: 'Modificada: >5 aftas con mucosa normal entre ellas o áreas salteadas de lesiones mayores, en íleon neoterminal (con o sin lesiones anastomóticas)', short: '>5 aftas o lesiones salteadas en íleon neoterminal' },
        { v: 'i2', hint: 'Original: >5 aftas con mucosa normal entre ellas, áreas salteadas de lesiones mayores o lesiones confinadas a la anastomosis (<1 cm)', short: 'Original: >5 aftas, salteadas o solo anastomosis' },
        { v: 'i3', hint: 'Ileítis aftosa difusa con mucosa difusamente inflamada' },
        { v: 'i4', hint: 'Inflamación difusa con úlceras grandes, nódulos y/o estenosis', short: 'Difusa con úlceras grandes, nódulos o estenosis' }] },
      { id: 'cirugia', label: 'Cirugía', type: 'chips', default: 'resección ileocecal', options: ['resección ileocecal', 'hemicolectomía derecha', 'resección ileal'] },
      { id: 'meses', label: 'Tiempo desde la cirugía', type: 'num', unit: 'meses', min: 0, max: 600 },
      { id: 'anast', label: 'Tipo de anastomosis', type: 'chips', default: '', options: [{ v: '', label: 'No consignar' }, 'término-terminal', 'látero-lateral', 'término-lateral'] },
      { id: 'anast_est', label: 'Calibre de la anastomosis', type: 'chips', default: 'amplia', options: [{ v: 'amplia', label: 'Amplia' }, { v: 'estenosis franqueable', label: 'Estenosis franqueable' }, { v: 'estenosis infranqueable', label: 'Estenosis infranqueable' }] },
      { id: 'cm', label: 'Íleon neoterminal explorado', type: 'num', unit: 'cm', min: 0, max: 60, default: 10 },
      TTO, TTO_OTRO,
      { id: 'biop', label: 'Biopsias de íleon neoterminal y anastomosis', type: 'bool', default: true },
    ],
    text: function (v, h) {
      var s = [];
      s.push(h.sent('Paciente con antecedente de', v.cirugia || 'cirugía resectiva', 'por enfermedad de Crohn', has(v.meses) ? '(' + v.meses + (String(v.meses) === '1' ? ' mes' : ' meses') + ' de evolución)' : ''));
      var cal = v.anast_est === 'amplia' ? 'amplia, sin estenosis' : v.anast_est === 'estenosis infranqueable' ? 'con estenosis infranqueable con el endoscopio' : has(v.anast_est) ? 'con ' + v.anast_est + ' con el endoscopio' : '';
      s.push(h.sent('Se identifica anastomosis ileocólica', h.opt(v.anast), cal ? ', ' + cal : ''));
      var infr = v.anast_est === 'estenosis infranqueable';
      if (!infr) s.push(h.sent('Se progresa al íleon neoterminal', has(v.cm) ? ', explorándolo en ' + h.cm(v.cm) : ''));
      var rtag = '(Rutgeerts ' + v.rut + (/^i2[ab]$/.test(v.rut) ? ', clasificación modificada' : '') + ')';
      if (infr) {
        // el íleon neoterminal no se evalúa: no afirmar que está indemne ni sin lesiones
        s.push('La estenosis no permite el paso del endoscopio, por lo que no es posible evaluar el íleon neoterminal.');
        if (v.rut === 'i0') s.push('Mucosa de la anastomosis sin lesiones visibles (Rutgeerts no evaluable).');
        else if (v.rut === 'i2a') s.push(h.sent('Se observan lesiones confinadas a la anastomosis ileocólica', rtag));
        else if (v.rut === 'i4') s.push(h.sent('Se observa inflamación de la anastomosis con úlceras y estenosis', rtag));
        else if (/^(i1|i2|i2b|i3)$/.test(v.rut)) s.push('Rutgeerts no evaluable (íleon neoterminal no accesible).');
        else if (RUT_D[v.rut]) s.push(h.sent(RUT_D[v.rut], rtag));
      } else if (RUT_D[v.rut]) s.push(h.sent(RUT_D[v.rut], rtag));
      s.push(ttoTxt(v));
      if (v.biop) s.push(infr ? 'Se toman biopsias de la anastomosis.' : 'Se toman biopsias del íleon neoterminal y de la anastomosis.');
      return h.join.apply(null, s);
    },
    concl: function (v) {
      var infr = v.anast_est === 'estenosis infranqueable';
      var est = has(v.anast_est) && v.anast_est !== 'amplia' ? ', con ' + v.anast_est + ' de la anastomosis' : '';
      if (infr && (!has(v.rut) || /^(i0|i1|i2|i2b|i3)$/.test(v.rut))) return 'estenosis infranqueable de la anastomosis ileocólica, que impide evaluar el íleon neoterminal (Rutgeerts no evaluable)';
      if (!has(v.rut)) return 'anastomosis ileocólica posterior a ' + (v.cirugia || 'cirugía') + ' por enfermedad de Crohn' + est;
      var r = 'Rutgeerts ' + v.rut;
      if (v.rut === 'i0' || v.rut === 'i1') return 'anastomosis ileocólica sin recurrencia endoscópica de enfermedad de Crohn (' + r + ')' + est;
      if (v.rut === 'i2a') return 'lesiones confinadas a la anastomosis ileocólica (' + r + ')' + est + (infr ? '; íleon neoterminal no evaluable' : '');
      return 'recurrencia posquirúrgica endoscópica de enfermedad de Crohn (' + r + ')' + est;
    },
    biopsy: function (v) { return v && v.anast_est === 'estenosis infranqueable' ? 'anastomosis ileocólica' : 'íleon neoterminal y anastomosis ileocólica'; },
  });

  // =====================================================================
  // 4) RESERVORITIS / POUCHITIS — PDAI endoscópico
  // =====================================================================
  var PDAI = [
    { v: 'edema', hint: '1 punto' }, { v: 'granularidad', hint: '1 punto' }, { v: 'friabilidad', hint: '1 punto' },
    { v: 'pérdida del patrón vascular', hint: '1 punto' }, { v: 'exudado mucoso', hint: '1 punto' }, { v: 'ulceración', hint: '1 punto' }];
  function pdaiEndo(v) { var sel = v.pdai || []; return PDAI.filter(function (p) { return sel.indexOf(p.v) >= 0; }).length; }
  function pdaiClin(v) { return v.clin ? sum([v.c_frec, v.c_sang, v.c_urg, v.c_fiebre]) : null; }
  EndoApp.finding({
    id: 'eii_pouch', label: 'Reservorio ileoanal: reservoritis / cuffitis (PDAI)', group: 'Enfermedad inflamatoria intestinal',
    where: ['recto', 'ileon'],
    keywords: 'reservoritis pouchitis pouch reservorio ileoanal pdai cuffitis cuff ileitis prerreservorio',
    fields: [
      { id: 'pdai', label: 'PDAI endoscópico (1 punto c/u)', type: 'multi', wide: true, default: [], options: PDAI, hint: 'Vacío = mucosa normal (PDAI 0/6)',
        badge: function (v) { var e = pdaiEndo(v), c = pdaiClin(v), cOk = v.clin && [v.c_frec, v.c_sang, v.c_urg, v.c_fiebre].every(function (x) { return num(x) !== null; }); return 'endoscópico ' + e + '/6' + (cOk ? ' · mPDAI ' + (e + c) + (e + c >= 5 ? ' (reservoritis)' : '') : ''); } },
      { id: 'tipo', label: 'Reservorio', type: 'chips', default: 'en J', options: ['en J', 'en S', 'en W', 'continente de Kock'] },
      { id: 'cuff', label: 'Manguito rectal (cuff)', type: 'chips', default: 'normal', show: function (v) { return v.tipo !== 'continente de Kock'; }, options: [{ v: 'normal', label: 'Normal' }, { v: 'cuffitis', label: 'Cuffitis', hint: 'Inflamación de la mucosa rectal residual entre la anastomosis y la línea pectínea' }, { v: '', label: 'No evaluado' }] },
      { id: 'cuff_d', label: 'Hallazgos en el cuff', type: 'multi', default: [], options: ['eritema', 'pérdida del patrón vascular', 'friabilidad', 'erosiones', 'úlceras'], show: function (v) { return v.tipo !== 'continente de Kock' && v.cuff === 'cuffitis'; } },
      { id: 'pre', label: 'Asa aferente (íleon prerreservorio)', type: 'chips', default: 'normal', options: [{ v: 'normal', label: 'Normal' }, { v: 'ileítis', label: 'Ileítis prerreservorio' }, { v: '', label: 'No explorada' }] },
      { id: 'pre_cm', label: 'Asa aferente explorada', type: 'num', unit: 'cm', min: 0, max: 60, show: function (v) { return has(v.pre); } },
      { id: 'anast', label: 'Anastomosis ileoanal', type: 'chips', default: 'normal', show: function (v) { return v.tipo !== 'continente de Kock'; }, options: [{ v: 'normal', label: 'Normal' }, { v: 'estenosis franqueable', label: 'Estenosis franqueable' }, { v: 'estenosis infranqueable', label: 'Estenosis infranqueable' }, { v: '', label: 'No consignar' }] },
      { id: 'clin', label: 'Agregar PDAI clínico (mPDAI)', type: 'bool', default: false },
      { id: 'c_frec', label: 'Frecuencia de deposiciones', type: 'chips', desc: true, show: function (v) { return !!v.clin; }, options: [{ v: '0', label: '0', hint: 'Habitual' }, { v: '1', label: '1', hint: '1-2 deposiciones/día más de lo habitual' }, { v: '2', label: '2', hint: '≥3 deposiciones/día más de lo habitual' }] },
      { id: 'c_sang', label: 'Sangrado rectal', type: 'chips', desc: true, show: function (v) { return !!v.clin; }, options: [{ v: '0', label: '0', hint: 'Ausente o infrecuente' }, { v: '1', label: '1', hint: 'Presente a diario' }] },
      { id: 'c_urg', label: 'Urgencia o dolor abdominal', type: 'chips', desc: true, show: function (v) { return !!v.clin; }, options: [{ v: '0', label: '0', hint: 'Ausente' }, { v: '1', label: '1', hint: 'Ocasional' }, { v: '2', label: '2', hint: 'Habitual' }] },
      { id: 'c_fiebre', label: 'Fiebre >37,8 °C', type: 'chips', desc: true, show: function (v) { return !!v.clin; }, options: [{ v: '0', label: '0', hint: 'Ausente' }, { v: '1', label: '1', hint: 'Presente' }] },
      { id: 'biop', label: 'Biopsias de reservorio, asa aferente y cuff', type: 'bool', default: true },
    ],
    text: function (v, h) {
      var s = [], pe = pdaiEndo(v), pc = pdaiClin(v), kock = v.tipo === 'continente de Kock';
      if (kock) v = Object.assign({}, v, { cuff: '', anast: '' });
      s.push(kock ? 'Anatomía postquirúrgica de proctocolectomía con reservorio ileal continente (Kock); se explora a través del estoma.' : h.sent('Anatomía postquirúrgica de proctocolectomía total con reservorio ileoanal', h.opt(v.tipo)));
      if (v.anast === 'normal') s.push('Anastomosis ileoanal de calibre normal, sin estenosis.');
      else if (has(v.anast)) s.push(h.sent('Anastomosis ileoanal con', v.anast, 'con el endoscopio'));
      if (v.cuff === 'cuffitis') s.push(h.sent('El manguito rectal (cuff) presenta', listY(v.cuff_d && v.cuff_d.length ? v.cuff_d : ['cambios inflamatorios']), ', compatible con cuffitis'));
      else if (v.cuff === 'normal') s.push('Manguito rectal (cuff) de aspecto normal.');
      if (pe > 0) s.push(h.sent('La mucosa del reservorio presenta', listY(PDAI.filter(function (p) { return (v.pdai || []).indexOf(p.v) >= 0; }).map(function (p) { return p.v; })), '(PDAI endoscópico ' + pe + '/6)'));
      else s.push(h.sent('Mucosa del reservorio de aspecto normal, sin edema, granularidad, friabilidad, pérdida del patrón vascular, exudado ni ulceración (PDAI endoscópico 0/6)'));
      if (has(v.pre)) s.push(h.sent('Se intuba el asa aferente (íleon prerreservorio)', has(v.pre_cm) ? 'en ' + h.cm(v.pre_cm) + ',' : '', v.pre === 'ileítis' ? 'con eritema, erosiones y úlceras, compatible con ileítis prerreservorio' : 'de aspecto normal'));
      else s.push('No se explora el asa aferente.');
      if (pc !== null) s.push(h.sent('PDAI clínico', pc + '/6; PDAI modificado (mPDAI)', (pc + pe) + '/12,', (pc + pe) >= 5 ? 'compatible con reservoritis (≥5)' : 'bajo el umbral diagnóstico de reservoritis (<5)'));
      if (v.biop) s.push(kock ? 'Se toman biopsias del reservorio y del asa aferente, en frascos separados.' : 'Se toman biopsias del reservorio, del asa aferente y del manguito rectal (cuff), en frascos separados.');
      return h.join.apply(null, s);
    },
    frascos: function (v) { if (!v || !v.biop) return []; return v.tipo === 'continente de Kock' ? [['reservorio ileal', 2], ['asa aferente (íleon prerreservorio)', 2]] : [['reservorio ileoanal', 2], ['asa aferente (íleon prerreservorio)', 2], ['manguito rectal (cuff)', 2]]; },
    concl: function (v) {
      var pe = pdaiEndo(v), pc = pdaiClin(v), m = pc !== null ? pc + pe : null;
      var kock = v.tipo === 'continente de Kock';
      if (kock) v = Object.assign({}, v, { cuff: '', anast: '' });
      var res = kock ? 'reservorio ileal continente (Kock)' : 'reservorio ileoanal' + (has(v.tipo) ? ' ' + v.tipo : '');
      var out;
      if (pe === 0) out = res + ' sin signos endoscópicos de reservoritis';
      else if (m !== null && m < 5) out = 'cambios inflamatorios del ' + res + ' (PDAI endoscópico ' + pe + '/6, mPDAI ' + m + ': bajo el umbral de reservoritis)';
      // sin PDAI clínico no hay diagnóstico de reservoritis (requiere mPDAI ≥ 5): se describe como cambios inflamatorios
      else if (m === null) out = 'cambios inflamatorios del ' + res + ' (PDAI endoscópico ' + pe + '/6; diagnóstico de reservoritis según correlación clínica e histológica)';
      else out = 'reservoritis (PDAI endoscópico ' + pe + '/6, mPDAI ' + m + ')';
      var extra = [];
      if (v.cuff === 'cuffitis') extra.push('cuffitis');
      if (v.pre === 'ileítis') extra.push('ileítis prerreservorio');
      if (has(v.anast) && v.anast !== 'normal') extra.push(v.anast + ' de la anastomosis');
      if (extra.length) out += (pe === 0 ? '; ' : ', ') + listY(extra);
      return out;
    },
    biopsy: function (v) { return v && v.tipo === 'continente de Kock' ? 'reservorio ileal continente (Kock) y asa aferente' : 'reservorio ileoanal, asa aferente y manguito rectal (cuff)'; },
  });

  // =====================================================================
  // 5) CMV / sobreinfección
  // =====================================================================
  EndoApp.finding({
    id: 'eii_cmv', label: 'Úlceras sugerentes de CMV / sobreinfección', group: 'Enfermedad inflamatoria intestinal',
    where: ['colon', 'recto', 'ileon'],
    keywords: 'cmv citomegalovirus sacabocado sobreinfeccion colitis refractaria ulceras profundas',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'locs', default: [] },
      { id: 'aspecto', label: 'Aspecto', type: 'multi', wide: true, default: ['en sacabocado', 'profundas', 'de bordes netos'], options: ['en sacabocado', 'profundas', 'de bordes netos', 'de fondo limpio', 'longitudinales', 'irregulares', 'geográficas'] },
      { id: 'n', label: 'Número', type: 'chips', default: 'múltiples', options: [{ v: 'única', label: 'Única' }, { v: 'escasas', label: 'Escasas' }, { v: 'múltiples', label: 'Múltiples' }] },
      { id: 'tam', label: 'Tamaño (mayor)', type: 'size' },
      { id: 'fondo', label: 'Mucosa adyacente', type: 'chips', default: 'inflamada', options: [{ v: 'inflamada', label: 'Inflamada' }, { v: 'relativamente conservada', label: 'Relativamente conservada' }] },
      { id: 'cont', label: 'Contexto', type: 'chips', default: 'EII', options: [{ v: 'EII', label: 'EII en brote' }, { v: 'corticorrefractaria', label: 'CU corticorrefractaria' }, { v: 'inmunosupresión', label: 'Inmunosupresión' }, { v: '', label: 'No consignar' }] },
      { id: 'biop', label: 'Biopsias de fondo y bordes (IHQ CMV)', type: 'bool', default: true },
    ],
    text: function (v, h, ctx) {
      var locs = (v.loc || []).length ? listY(v.loc) : secName(ctx);
      var un = v.n === 'única';
      var nom = un ? 'una úlcera' : (has(v.n) ? v.n + ' úlceras' : 'úlceras');
      var asp = (v.aspecto || []).slice();
      if (un) asp = asp.map(function (a) { return a.replace(/as\b/, 'a').replace(/os\b/, 'o').replace(/es\b/, '').replace(/ netos$/, ' netos'); });
      var aspTxt = asp.length ? listY(asp) : '';
      if (un) aspTxt = listY((v.aspecto || []).map(function (a) { return ({ 'en sacabocado': 'en sacabocado', 'profundas': 'profunda', 'de bordes netos': 'de bordes netos', 'de fondo limpio': 'de fondo limpio', 'longitudinales': 'longitudinal', 'irregulares': 'irregular', 'geográficas': 'geográfica' })[a] || a; }));
      var s = [];
      s.push(h.sent('En', locs, 'se aprecia' + (un ? '' : 'n'), nom, aspTxt + (has(v.tam) ? ',' : ''), has(v.tam) ? (un ? 'de ' : 'de hasta ') + h.mm(v.tam) : '', has(v.fondo) ? ', sobre mucosa ' + v.fondo : ''));
      var ctxT = { EII: 'en contexto de enfermedad inflamatoria intestinal en actividad', corticorrefractaria: 'en contexto de colitis ulcerosa corticorrefractaria', 'inmunosupresión': 'en paciente inmunosuprimido' }[v.cont] || '';
      s.push(h.sent('Hallazgo sugerente de sobreinfección por citomegalovirus', ctxT));
      if (v.biop) s.push('Se toman biopsias del fondo y de los bordes de ' + (un ? 'la úlcera' : 'las úlceras') + ' para estudio histológico con inmunohistoquímica para CMV (idealmente también PCR tisular).');
      return h.join.apply(null, s);
    },
    concl: function (v, h, ctx) {
      var locs = (v.loc || []).length ? listY(v.loc) : secName(ctx);
      var un = v.n === 'única', asp = v.aspecto || [];
      return (un ? 'úlcera' : 'úlceras') + (asp.indexOf('en sacabocado') >= 0 ? ' en sacabocado' : asp.indexOf('profundas') >= 0 ? (un ? ' profunda' : ' profundas') : '') + ' en ' + locs + ', sugerente' + (v.n === 'única' ? '' : 's') + ' de sobreinfección por CMV';
    },
    biopsy: function (v, h, ctx) { return 'fondo y bordes de ' + (v.n === 'única' ? 'úlcera' : 'úlceras') + ' (' + ((v.loc || []).length ? listY(v.loc) : secName(ctx)) + '), IHQ CMV'; },
  });

  // =====================================================================
  // 6) ILEÍTIS
  // =====================================================================
  var ILE_E = {
    inespecífica: { t: 'Hallazgos de ileítis inespecífica', c: 'inespecífica' },
    crohn: { t: 'Hallazgos sugerentes de enfermedad de Crohn ileal', c: 'sugerente de enfermedad de Crohn' },
    aines: { t: 'Hallazgos compatibles con enteropatía por AINEs', c: 'probablemente secundaria a AINEs' },
    infecciosa: { t: 'Hallazgos sugerentes de ileítis infecciosa', c: 'de probable origen infeccioso' } };
  EndoApp.finding({
    id: 'eii_ileitis', label: 'Ileítis (inespecífica / Crohn / AINEs)', group: 'Enfermedad inflamatoria intestinal',
    where: ['ileon'],
    keywords: 'ileitis ileon terminal aftas erosiones aines crohn inespecifica valvula ileocecal',
    fields: [
      { id: 'et', label: 'Orientación', type: 'chips', default: 'inespecífica', options: [
        { v: 'inespecífica', label: 'Inespecífica', hint: 'Erosiones o aftas aisladas sin otros elementos' },
        { v: 'crohn', label: 'Sospecha de Crohn', hint: 'Úlceras lineales/serpiginosas, empedrado, compromiso valvular, skip lesions' },
        { v: 'aines', label: 'Por AINEs', hint: 'Erosiones/úlceras en sacabocado, estenosis en diafragma, con antecedente de AINEs' },
        { v: 'infecciosa', label: 'Infecciosa', hint: 'Ej. Yersinia, tuberculosis, CMV' }] },
      { id: 'grado', label: 'Intensidad', type: 'chips', default: 'leve', options: ['leve', 'moderada', 'grave'] },
      { id: 'les', label: 'Lesiones', type: 'multi', wide: true, default: ['eritema', 'erosiones'], options: ['eritema', 'edema', 'erosiones', 'úlceras aftoides', 'úlceras lineales', 'úlceras serpiginosas', 'patrón en empedrado', 'pérdida del patrón vellositario', 'hiperplasia nodular linfoide', 'estenosis en diafragma'] },
      { id: 'cm', label: 'Extensión', type: 'num', unit: 'cm', min: 0, max: 100 },
      { id: 'dist', label: 'Distribución', type: 'chips', default: 'parcheado', options: ['parcheado', 'continuo', 'segmentario'] },
      { id: 'val', label: 'Válvula ileocecal', type: 'chips', default: 'respetada', options: [{ v: 'respetada', label: 'Respetada' }, { v: 'comprometida', label: 'Comprometida' }, { v: 'estenótica', label: 'Estenótica' }] },
      { id: 'biop', label: 'Biopsias de íleon', type: 'bool', default: true },
    ],
    text: function (v, h) {
      var s = [];
      var les = (v.les || []).length ? listY(v.les) : 'cambios inflamatorios';
      s.push(h.sent(has(v.cm) ? 'En los últimos ' + h.cm(v.cm) + ' del íleon terminal se observa' : 'En el íleon terminal se observa', h.opt(v.dist, 'compromiso ', ' con'), les));
      var val = { respetada: 'Válvula ileocecal respetada', comprometida: 'Válvula ileocecal comprometida, con lesiones inflamatorias', 'estenótica': 'Válvula ileocecal deformada y estenótica' }[v.val];
      if (val) s.push(val + '.');
      var e = ILE_E[v.et];
      s.push(h.sent(e ? e.t : 'Hallazgos de ileítis', h.opt(v.grado, '(intensidad ', ')')));
      if (v.biop) s.push('Se toman biopsias de íleon terminal.');
      return h.join.apply(null, s);
    },
    concl: function (v) {
      var e = ILE_E[v.et];
      return 'ileítis terminal' + h_(v.grado) + (e ? ' ' + e.c : '') + (v.val === 'estenótica' ? ', con estenosis de la válvula ileocecal' : '');
      function h_(g) { return has(g) ? ' ' + g : ''; }
    },
    biopsy: function () { return 'íleon terminal'; },
  });

  // =====================================================================
  // 7) DISPLASIA EN EII (SCENIC) + vigilancia
  // =====================================================================
  var TECNICA = { id: 'tec', label: 'Técnica', type: 'chips', default: 'índigo carmín', options: [
    { v: 'índigo carmín', label: 'Índigo carmín', hint: 'Cromoendoscopia con colorante (índigo carmín 0,03-0,2 %), recomendada por SCENIC' },
    { v: 'azul de metileno', label: 'Azul de metileno', hint: 'Cromoendoscopia con colorante absorbible (0,04-0,1 %)' },
    { v: 'virtual', label: 'Cromo virtual (NBI/BLI/i-SCAN)', hint: 'Cromoendoscopia digital' },
    { v: 'luz blanca HD', label: 'Luz blanca HD' }] };
  var TEC_T = { 'índigo carmín': 'cromoendoscopia con índigo carmín', 'azul de metileno': 'cromoendoscopia con azul de metileno', virtual: 'cromoendoscopia virtual', 'luz blanca HD': 'luz blanca de alta definición' };
  // "cromoendoscopia con…" o "evaluación con luz blanca de alta definición"
  function tecEv(v) { var t = TEC_T[v.tec] || ''; return !t ? 'evaluación detallada' : /^cromo/.test(t) ? t : 'evaluación con ' + t; }
  // París compatible con SCENIC (polipoide: 0-Ip/0-Is; no polipoide: 0-II…); si no calza, no se escribe
  function parisOk(v) { var p = v.paris || ''; if (!p) return ''; if (v.scenic === 'polipoide' && /^0-II/.test(p)) return ''; if (v.scenic === 'no polipoide' && /^0-I[ps]$/.test(p)) return ''; return p; }
  var SCN = { polipoide: 'lesión visible polipoide', 'no polipoide': 'lesión visible no polipoide', invisible: 'displasia invisible' };
  EndoApp.finding({
    id: 'eii_displasia', label: 'Displasia en EII (SCENIC)', group: 'Enfermedad inflamatoria intestinal',
    where: ['colon', 'recto'], numbered: true,
    rank: function (v) { return v.scenic === 'invisible' ? undefined : 0; },
    keywords: 'displasia scenic cromoendoscopia indigo carmin vigilancia eii lesion visible no polipoide invisible',
    fields: [
      { id: 'scenic', label: 'SCENIC', type: 'chips', default: 'no polipoide', options: [
        { v: 'polipoide', label: 'Visible polipoide', hint: 'Lesión protruida ≥2,5 mm sobre la mucosa (pediculada 0-Ip o sésil 0-Is)' },
        { v: 'no polipoide', label: 'Visible no polipoide', hint: 'Lesión con elevación <2,5 mm (0-IIa), plana (0-IIb) o deprimida (0-IIc)' },
        { v: 'invisible', label: 'Invisible', hint: 'Displasia identificada en biopsias aleatorias sin lesión visible endoscópicamente' }] },
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'tam', label: 'Tamaño', type: 'size', show: function (v) { return v.scenic !== 'invisible'; } },
      { id: 'paris', label: 'París', type: 'chips', default: '0-IIa', show: function (v) { return v.scenic !== 'invisible'; }, options: [
        { v: '0-Ip', hint: 'Pediculada' }, { v: '0-Is', hint: 'Sésil' }, { v: '0-IIa', hint: 'Superficial elevada (<2,5 mm)' },
        { v: '0-IIb', hint: 'Plana' }, { v: '0-IIc', hint: 'Superficial deprimida' }, { v: '0-IIa+IIc', hint: 'Elevada con depresión central' }] },
      { id: 'bordes', label: 'Bordes', type: 'chips', default: 'bien delimitados', show: function (v) { return v.scenic !== 'invisible'; }, options: [{ v: 'bien delimitados', hint: 'Bordes nítidos: favorece resección endoscópica' }, { v: 'mal delimitados', hint: 'Bordes difusos: considerar referir a centro experto' }] },
      { id: 'kudo', label: 'Kudo (pit pattern)', type: 'chips', default: '', show: function (v) { return v.scenic !== 'invisible'; }, options: [{ v: '', label: 'No consignar' }, { v: 'II', hint: 'Estrellado: hiperplásico/inflamatorio' }, { v: 'IIIL', hint: 'Tubular alargado: adenomatoso' }, { v: 'IIIs', hint: 'Tubular pequeño: deprimida' }, { v: 'IV', hint: 'Ramificado/giriforme' }, { v: 'Vi', hint: 'Irregular: sospecha de invasión' }, { v: 'Vn', hint: 'No estructural: invasión profunda' }] },
      { id: 'ulc', label: 'Ulceración en la lesión', type: 'bool', default: false, show: function (v) { return v.scenic !== 'invisible'; } },
      { id: 'area', label: 'Mucosa de base', type: 'chips', default: 'sin actividad', options: [{ v: 'sin actividad', label: 'Sin actividad' }, { v: 'con inflamación activa', label: 'Inflamación activa' }, { v: 'con cambios cicatriciales', label: 'Cicatricial / pseudopólipos' }] },
      TECNICA,
      { id: 'manejo', label: 'Manejo', type: 'chips', default: 'biopsias', options: [
        { v: 'biopsias', label: 'Biopsias dirigidas' },
        { v: 'polipectomía', label: 'Polipectomía en bloque' },
        { v: 'EMR', label: 'Mucosectomía (EMR)' },
        { v: 'EMRp', label: 'EMR fragmentada (piecemeal)' },
        { v: 'ESD', label: 'Disección submucosa (ESD)' },
        { v: 'referir', label: 'Referir a centro experto' }] },
      { id: 'peri', label: 'Biopsias de mucosa plana perilesional', type: 'bool', default: true, show: function (v) { return v.scenic !== 'invisible'; } },
      { id: 'tatuaje', label: 'Tatuaje', type: 'bool', default: false },
    ],
    text: function (v, h, ctx) {
      var s = [], tag = h.tag(v), tec = TEC_T[v.tec] || '';
      var loc = has(v.loc) ? v.loc : secName(ctx);
      if (v.scenic === 'invisible') {
        s.push(h.sent('En', loc, tag ? tag + ',' : ',', 'segmento con antecedente de displasia invisible en biopsias previas, se realiza', tecEv(v), 'sin identificar lesión visible'));
        s.push(h.sent('Mucosa de base', v.area));
        s.push('Se toman biopsias dirigidas a áreas sutiles y biopsias del segmento comprometido previamente. Se sugiere revisión histológica por patólogo con experiencia en enfermedad inflamatoria intestinal (recomendación SCENIC).');
      } else {
        var desc = h.join(SCN[v.scenic] || 'lesión visible', h.opt(parisOk(v), 'París '));
        s.push(h.sent('En', loc + ',', h.opt(tec, 'con ', ','), 'se identifica', desc, tag, has(v.tam) ? 'de aprox. ' + h.mm(v.tam) + ',' : ',', h.opt(v.bordes, 'de bordes ', ','), v.ulc ? 'con ulceración superficial,' : '', h.opt(v.kudo, 'patrón de Kudo ', ','), h.opt(v.area, 'sobre mucosa ')));
        var man = {
          biopsias: 'Se toman biopsias dirigidas de la lesión',
          'polipectomía': 'Se realiza polipectomía con asa, resección en bloque, con recuperación de la pieza para estudio histológico',
          EMR: 'Se realiza mucosectomía (EMR) con inyección submucosa y resección en bloque, con recuperación de la pieza para estudio histológico',
          EMRp: 'Se realiza mucosectomía (EMR) con inyección submucosa y resección fragmentada (piecemeal), con recuperación de los fragmentos para estudio histológico',
          ESD: 'Se realiza disección submucosa endoscópica (ESD), resección en bloque, con recuperación de la pieza para estudio histológico',
          referir: 'Se toman biopsias dirigidas de la lesión y se sugiere evaluación en centro experto para resección endoscópica avanzada' }[v.manejo];
        if (man) s.push(h.sent(man, v.peri ? '. Se toman además biopsias de la mucosa plana circundante, en frasco separado, para descartar displasia perilesional' : ''));
      }
      if (v.tatuaje) s.push('Se realiza tatuaje con tinta china distal a la lesión.');
      return h.join.apply(null, s);
    },
    concl: function (v, h, ctx) {
      var loc = has(v.loc) ? v.loc : secName(ctx), tag = h.tag(v);
      if (v.scenic === 'invisible') return tecEv(v) + ' sin lesión visible en segmento con displasia invisible previa en ' + loc + (tag ? ' ' + tag : '');
      var parts = [(SCN[v.scenic] || 'lesión visible') + ' (SCENIC)' + (parisOk(v) ? ' París ' + parisOk(v) : '')];
      if (has(v.tam)) parts[0] += ' de ' + h.mm(v.tam);
      parts[0] += ' en ' + loc + (tag ? ' ' + tag : '');
      var man = { biopsias: 'con biopsias dirigidas', 'polipectomía': 'resecada en bloque', EMR: 'resecada mediante EMR', EMRp: 'resecada mediante EMR fragmentada (piecemeal)', ESD: 'resecada mediante ESD', referir: 'para resección en centro experto' }[v.manejo];
      if (man) parts.push(man);
      return parts.join(', ');
    },
    // conducta en el pie (BSG 2025 vigilancia colorrectal en EII, GPS 5.3a/5.3b/5.1b): la lesión con displasia no puede quedar solo en "control con equipo tratante"
    recPie: function (v, h) {
      var t = h.tag(v) ? ' ' + h.tag(v) : '';
      if (v.scenic === 'invisible') return 'Displasia invisible previa' + t + ', según histología de las biopsias de este examen: si no se reconfirma, nueva colonoscopia con cromoendoscopia en 3 a 6 meses y luego anual por 5 años; si se confirma (alto grado, o bajo grado multifocal o reiterado), discutir colectomía en comité multidisciplinario (BSG 2025).';
      var rf = [v.scenic === 'no polipoide' ? 'no polipoide' : '', Number(v.tam) >= 20 ? '≥ 2 cm' : '', v.manejo === 'EMRp' ? 'resección no en bloque' : ''].filter(has);
      if (rf.length && /^(polipectomía|EMR|EMRp|ESD)$/.test(v.manejo || '')) return 'Lesión visible en EII' + t + ' resecada (' + rf.join(', ') + '): si se confirma displasia, discutir en comité multidisciplinario; nueva colonoscopia con cromoendoscopia en 3 a 6 meses y luego anual por 5 años si no recurre (BSG 2025).';
      if (v.manejo === 'polipectomía' || v.manejo === 'EMR' || v.manejo === 'ESD') return 'Lesión visible en EII' + t + ' resecada: si se confirma displasia con resección completa, discutir en comité multidisciplinario; nueva colonoscopia con cromoendoscopia en 3 a 6 meses si es de alto grado o de bajo grado con factores de riesgo (no polipoide, ≥ 2 cm, multifocal o resección no en bloque), o al año si es de bajo grado polipoide < 2 cm resecada en bloque; luego anual por 5 años si no recurre (BSG 2025).';
      if (v.manejo === 'referir') return 'Lesión visible en EII' + t + ': derivación a centro con experiencia para resección endoscópica.';
      return 'Lesión visible en EII' + t + ' biopsiada: si se confirma displasia, evaluación para resección endoscópica completa por endoscopista con experiencia; si no es resecable, discutir en comité multidisciplinario y evaluación por coloproctología (BSG 2025).';
    },
    biopsy: function (v, h, ctx) {
      if (v.scenic === 'invisible') return 'segmento con displasia invisible previa en ' + (has(v.loc) ? v.loc : secName(ctx)) + (h.tag(v) ? ' ' + h.tag(v) : '');
      var lab = 'lesión ' + (SCN[v.scenic] || '') + ' en ' + (has(v.loc) ? v.loc : secName(ctx)) + (h.tag(v) ? ' ' + h.tag(v) : '');
      if (v.manejo === 'polipectomía' || v.manejo === 'EMR' || v.manejo === 'ESD') lab += ' (1 muestra)'; // pieza resecada, no biopsias
      // biopsias de mucosa plana perilesional: en frasco separado (splitLabel lo parte en 2 frascos)
      return v.peri && v.scenic !== 'invisible' ? lab + '; mucosa plana perilesional a la lesión' + (h.tag(v) ? ' ' + h.tag(v) : '') : lab;
    },
  });

  // ¿hay una lesión con displasia (SCENIC) descrita? Entonces la vigilancia no dice "sin lesiones visibles"
  function dispHere(ctx) {
    var S = ctx && ctx.sections; if (!S) return false;
    return ['colon', 'recto'].some(function (k) { return ((S[k] || {}).findings || []).some(function (f) { return f && f.fid === 'eii_displasia' && (f.v || {}).scenic !== 'invisible'; }); });
  }
  // otra lesión descrita en el colon (pólipo, LST, neoplasia): la vigilancia tampoco dice «sin lesiones visibles»
  function lesHere(ctx) {
    var S = ctx && ctx.sections; if (!S) return false;
    return ['colon', 'recto'].some(function (k) { return ((S[k] || {}).findings || []).some(function (f) { return f && /^col_(polipo|polipos_mult|poliposis|lst|neoplasia|subepitelial)$/.test(f.fid); }); });
  }
  EndoApp.finding({
    id: 'eii_vigilancia', label: 'Vigilancia de displasia en EII: sin lesiones', group: 'Enfermedad inflamatoria intestinal',
    where: ['colon'],
    keywords: 'vigilancia displasia cromoendoscopia indigo carmin eii scenic sin lesiones',
    fields: [
      TECNICA,
      { id: 'act', label: 'Actividad', type: 'chips', default: 'sin actividad', options: [{ v: 'sin actividad', label: 'Sin actividad' }, { v: 'leve', label: 'Actividad leve' }, { v: 'limita', label: 'Actividad que limita la evaluación', hint: 'Se sugiere repetir la vigilancia con la enfermedad en remisión' }] },
      { id: 'aleat', label: 'Biopsias aleatorias', type: 'bool', default: false, hint: 'Ej. 4 biopsias cada 10 cm (alto riesgo: CEP, displasia previa, colon tubular)' },
    ],
    text: function (v, h, ctx) {
      var s = [], les = dispHere(ctx) || lesHere(ctx);
      var t = TEC_T[v.tec] ? (/^cromo/.test(TEC_T[v.tec]) ? TEC_T[v.tec].replace(/^cromoendoscopia/, 'cromoendoscopia pancolónica') : 'evaluación pancolónica con ' + TEC_T[v.tec]) : 'evaluación pancolónica';
      s.push(h.sent('Se realiza', t, 'para vigilancia de displasia en enfermedad inflamatoria intestinal' + (les ? '' : ', sin identificar lesiones visibles sospechosas')));
      if (v.act === 'leve') s.push('Se aprecia actividad inflamatoria leve, que no limita la evaluación.');
      if (v.act === 'limita') s.push('La actividad inflamatoria limita la evaluación de displasia; se sugiere repetir la vigilancia con la enfermedad en remisión.');
      if (v.aleat) s.push('Se toman biopsias aleatorias en cuatro cuadrantes cada 10 cm, en frascos separados por segmento.');
      return h.join.apply(null, s);
    },
    concl: function (v, h, ctx) { if (dispHere(ctx)) return ''; return 'vigilancia de displasia en EII' + (lesHere(ctx) ? '' : ' sin lesiones visibles') + (TEC_T[v.tec] ? ' (' + TEC_T[v.tec] + ')' : '') + (v.act === 'limita' ? ', evaluación limitada por actividad inflamatoria' : ''); },
    biopsy: function () { return 'biopsias aleatorias de vigilancia por segmento'; },
    // un frasco por segmento, como dice el texto (n.º de muestras según longitud: lo indica el médico)
    frascos: function (v) { return v && v.aleat ? [['ciego y colon ascendente', ''], ['colon transverso', ''], ['colon descendente', ''], ['colon sigmoides', ''], ['recto', '']] : []; },
    recPie: function (v) { return v.act === 'limita' ? 'Repetir la colonoscopia de vigilancia de displasia con la enfermedad en remisión (la actividad inflamatoria limitó la evaluación).' : ''; },
  });

  // =====================================================================
  // Hallazgos endoscópicos de EII (v1.2.44, Lucho): ítem desplegable en la descripción del colon (también íleon y recto)
  // con los hallazgos posibles para seleccionar. Vacío no escribe nada.
  // =====================================================================
  var EIIH = {
    act: ['eritema', 'edema', 'pérdida del patrón vascular', 'disminución del patrón vascular', 'granularidad', 'friabilidad', 'sangrado al roce', 'sangrado espontáneo', 'exudado mucopurulento', 'erosiones'],
    ulc: ['úlceras aftoides', 'úlceras superficiales', 'úlceras profundas', 'úlceras longitudinales', 'úlceras serpiginosas', 'úlceras en sacabocado', 'úlceras con fibrina', 'patrón en empedrado (cobblestone)'],
    cro: ['patrón vascular distorsionado', 'cicatrices mucosas', 'pseudopólipos inflamatorios', 'puentes mucosos', 'pérdida de haustras (colon tubular)', 'acortamiento del colon'],
    com: ['estenosis franqueable', 'estenosis infranqueable', 'orificio fistuloso']
  };
  function eiihAll(v) { return [].concat(v.act || [], v.ulc || [], v.cro || [], v.com || []).filter(has); }
  EndoApp.finding({
    id: 'eii_hallazgos', label: 'Hallazgos endoscópicos de EII (seleccionar)', group: 'Enfermedad inflamatoria intestinal',
    where: ['colon', 'ileon', 'recto'], prio: 9,
    keywords: 'eii hallazgos enfermedad inflamatoria eritema friabilidad ulceras aftoides empedrado cobblestone pseudopolipos puentes mucosos haustras patron vascular erosiones fibrina exudado',
    // sube a los botones rápidos cuando el examen es de EII
    boost: function (ctx) { var H = (ctx && ctx.header) || {}; return /inflamatoria intestinal|reservorio/i.test([].concat(H.indic || []).join(' ')) || !!H.eii_tipo; },
    fields: [
      { id: 'locs', label: 'Segmentos', type: 'locs', default: [] },
      { id: 'distr', label: 'Distribución', type: 'chips', default: '', options: [{ v: '', label: 'No consignar' }, { v: 'continua', label: 'Continua', hint: 'Compromiso continuo desde el recto' }, { v: 'en parches', label: 'En parches' }, { v: 'segmentaria', label: 'Segmentaria', hint: 'Con áreas de mucosa respetada (skip lesions)' }] },
      { id: 'act', label: 'Actividad inflamatoria', type: 'multi', wide: true, default: [], options: EIIH.act },
      { id: 'ulc', label: 'Úlceras', type: 'multi', wide: true, default: [], options: EIIH.ulc },
      { id: 'cro', label: 'Cronicidad / cicatrización', type: 'multi', wide: true, default: [], options: EIIH.cro },
      { id: 'com', label: 'Complicaciones', type: 'multi', wide: true, default: [], options: EIIH.com },
      { id: 'biop', label: 'Biopsias de estas áreas', type: 'bool', default: false },
    ],
    text: function (v, h, ctx) {
      var all = eiihAll(v); if (!all.length) return '';
      var where = has(v.locs) ? listY(v.locs) : 'el ' + secName(ctx);
      var many = all.length > 1 || /^\S+s\b/.test(all[0]);
      var s = [h.sent('En', where, many ? 'se observan' : 'se observa', listY(all), v.distr === 'continua' ? ', con distribución continua' : v.distr === 'en parches' ? ', con distribución en parches' : v.distr === 'segmentaria' ? ', con distribución segmentaria y áreas de mucosa respetada' : '')];
      if (v.biop) s.push('Se toman biopsias de estas áreas.');
      return h.join.apply(null, s);
    },
    // con otro hallazgo de EII que ya concluye (CU, Crohn, pouch…) no se agrega otra línea
    concl: function (v, h, ctx) {
      var all = eiihAll(v); if (!all.length) return '';
      var S = (ctx && ctx.sections) || {};
      var other = ['ileon', 'colon', 'recto'].some(function (k) { return ((S[k] || {}).findings || []).some(function (f) { return f && /^eii_(cu|crohn|rutgeerts|pouch|ileitis)$/.test(f.fid); }); });
      if (other) return '';
      // EII-10: sin actividad ni úlceras no son «inflamatorios»; las complicaciones van en la conclusión
      var inf = [].concat(v.act || [], v.ulc || []).filter(has).length;
      var com = (v.com || []).filter(has);
      return 'Hallazgos endoscópicos ' + (inf ? 'inflamatorios' : 'de enfermedad inflamatoria intestinal') + ' en ' + (has(v.locs) ? listY(v.locs) : 'el ' + secName(ctx)) + (com.length ? ', con ' + listY(com) : '');
    },
    biopsy: function (v, h, ctx) { return 'áreas inflamatorias en ' + (has(v.locs) ? listY(v.locs) : secName(ctx)); },
  });
})();

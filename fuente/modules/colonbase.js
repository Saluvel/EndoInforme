// Módulo Colon-base: datos del examen de colonoscopia, íleon, colon, recto/canal anal
// y hallazgos benignos no neoplásicos / no EII / no hemorrágicos.
// IDs de hallazgos prefijados con 'cb_'.
(function () {
  // ---------- utilidades locales ----------
  function has(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.filter(has).length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function arr(x) { return Array.isArray(x) ? x.filter(has) : (has(x) ? [x] : []); }
  function n(x) { return String(x).replace('.', ','); }
  function d(v, k, def) { return v && v[k] !== undefined && v[k] !== '' && v[k] !== null ? v[k] : def; }
  var ART = {
    'válvula ileocecal': 'la válvula ileocecal', 'unión rectosigmoidea': 'la unión rectosigmoidea',
    'línea pectínea': 'la línea pectínea', 'región perianal': 'la región perianal',
    'ángulo hepático': 'el ángulo hepático', 'ángulo esplénico': 'el ángulo esplénico',
    'canal anal': 'el canal anal', 'fondo cecal': 'el fondo cecal', 'orificio apendicular': 'el orificio apendicular',
    'íleon terminal': 'el íleon terminal', 'neoíleon': 'el neoíleon'
  };
  function art(l) { return ART[l] || l; }
  // "colon descendente y sigmoides"
  function segs(list) {
    list = arr(list);
    var seenColon = false;
    var out = list.map(function (l) {
      if (/^colon /.test(l)) { if (seenColon) return l.replace(/^colon /, ''); seenColon = true; return l; }
      if (/^recto /.test(l)) return l;
      return art(l);
    });
    return EndoHelpers_list(out);
  }
  function EndoHelpers_list(a) {
    a = a.filter(has).map(String);
    if (a.length <= 1) return a.join('');
    return a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  }
  function enLoc(l) { return has(l) ? 'en ' + art(l) : ''; }
  function enLocs(l) { return has(l) ? 'en ' + segs(l) : ''; }
  function desdeMA(c) { return has(c) ? 'a ' + n(c) + ' cm del margen anal' : ''; }
  // "En colon sigmoides, a 20 cm del margen anal, en pared anterior," (partes opcionales)
  function sitio(loc, cm, pared) {
    var p = [enLoc(loc), desdeMA(cm), has(pared) ? 'en pared ' + pared : ''].filter(has);
    if (!p.length) return '';
    return p.length === 1 ? p[0] : p.join(', ') + ',';
  }
  // Lee valores del header col_datos (el motor debería pasar ctx.header)
  function hdr(ctx) {
    ctx = ctx || {};
    return ctx.header || (ctx.values && ctx.values.col_datos) ||
      (ctx.sections && ctx.sections.col_datos && (ctx.sections.col_datos.v || ctx.sections.col_datos)) || {};
  }

  // Hallazgos perianales visibles a la inspección, registrados en cualquier sección del examen
  var PERIANAL_F = { cb_fisura: 'fisura anal', cb_hemorroides_ext: 'hemorroides externas', cb_plicomas: 'plicomas' };
  function perianalOf(ctx) {
    var S = (ctx && ctx.sections) || {}, out = [];
    function add(x) { if (has(x) && out.indexOf(x) < 0) out.push(x); }
    ['ileon', 'colon', 'recto'].forEach(function (sec) {
      ((S[sec] && S[sec].findings) || []).forEach(function (f) {
        var v = (f && f.v) || {};
        if (f.fid === 'eii_crohn') arr(v.perianal).forEach(function (x) { add(x === 'orificio fistuloso perianal' ? 'fístula perianal' : x); });
        else if (PERIANAL_F[f.fid]) add(PERIANAL_F[f.fid]);
        else if (f.fid === 'cb_condilomas' && arr(v.locs).indexOf('región perianal') >= 0) add('condilomas');
      });
    });
    return out;
  }
  function rutInfranq(ctx) {
    var S = (ctx && ctx.sections) || {};
    return ['ileon', 'colon'].some(function (sec) {
      return ((S[sec] && S[sec].findings) || []).some(function (f) { return f && f.fid === 'eii_rutgeerts' && f.v && f.v.anast_est === 'estenosis infranqueable'; });
    });
  }

  // ---------- opciones compartidas ----------
  var COLON_LOCS = ['fondo cecal', 'orificio apendicular', 'ciego', 'válvula ileocecal', 'colon ascendente',
    'ángulo hepático', 'colon transverso', 'ángulo esplénico', 'colon descendente', 'colon sigmoides', 'unión rectosigmoidea'];
  var RECTO_LOCS = ['recto inferior', 'recto medio', 'recto superior', 'canal anal', 'línea pectínea', 'región perianal'];
  var HASTA = ['recto', 'colon sigmoides', 'colon descendente', 'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];

  var BOSTON = [
    { v: '3', label: '3', hint: 'Mucosa completamente visible, sin restos ni líquido opaco' },
    { v: '2', label: '2', hint: 'Restos menores, líquido o heces pequeñas; mucosa bien visible' },
    { v: '1', label: '1', hint: 'Parte de la mucosa visible; resto cubierto por heces/líquido opaco' },
    { v: '0', label: '0', hint: 'Segmento no preparado: heces sólidas que no se pueden limpiar' }
  ];
  // Boston y tiempo de retiro no aplican sin colon que evaluar (reservorio, muñón rectal, descompresión de vólvulo)
  function noColPrep(v) { return (v && (v.alcance === 'reservorio' || v.alcance === 'muñón')) || pouch() || !!volvulo(); }
  // Línea de control del colon que irá en el pie (Indicaciones al alta con control sugerido); '' si no hay pie automático
  function pieCol(ctx) {
    try {
      var a = ctx && ctx.sections && ctx.sections.alta;
      if (!a || !a.on) return '';
      var av = a.v || {}, ind = Array.isArray(av.ind) ? av.ind : ['control'];
      if (ind.indexOf('control') < 0 || (has(av.control) && av.control !== 'auto')) return '';
      var E = typeof window !== 'undefined' && window.EndoCtl;
      return E && typeof E.lines === 'function' ? String(E.lines(ctx).col || '') : '';
    } catch (e) { return ''; }
  }
  // con ctx: en examen incompleto (o anastomosis ileorrectal) Boston usa solo los segmentos explorados (COLON-2)
  function boston(v, ctx) {
    if (noColPrep(v)) return null;
    var bx = ctx ? bostExpl(v, scope(v, ctx)) : null;
    if (bx && bx.length) {
      var pv = bx.map(function (p) { return d(v, p[0], ''); });
      if (!pv.every(has)) return null;
      var pn = pv.map(Number);
      return { str: bx.map(function (p, i) { return p[1] + ' ' + pv[i]; }).join(', '), tot: pn.reduce(function (a, x) { return a + x; }, 0), ok: pn.every(function (x) { return x >= 2; }), part: bx };
    }
    var s = [d(v, 'bost_d', ''), d(v, 'bost_t', ''), d(v, 'bost_i', '')];
    if (!s.every(has)) return null;
    var nums = s.map(Number);
    var tot = nums[0] + nums[1] + nums[2];
    return { str: s.join('+') + ' = ' + tot, tot: tot, ok: tot >= 6 && nums.every(function (x) { return x >= 2; }) };
  }

  var SED_COL = ['Midazolam', 'Fentanilo', 'Propofol'];
  function sedOn(v, k) { var p = arr(v.premed); return p.indexOf(k) >= 0 && p.indexOf('Sin sedación') < 0; }
  // EDA + colonoscopia en el mismo acto (ctx.exams si el motor lo entrega; si no, el estado de la app)
  function comboExam(ctx) {
    if (ctx && Array.isArray(ctx.exams)) return ctx.exams.indexOf('eda') >= 0 && ctx.exams.indexOf('colono') >= 0;
    try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); return !!(st && st.exam === 'ambos'); } catch (e) { return false; }
  }
  // Descompresión de vólvulo / pseudo-obstrucción registrada en Procedimientos: examen dirigido, no colonoscopia completa
  function volvulo(ctx) {
    var S = ctx && ctx.sections;
    if (!S) { try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); S = (st && st.sections) || {}; } catch (e) { S = {}; } }
    var f = ((S.col_proc && S.col_proc.findings) || []).filter(function (x) { return x && x.fid === 'tx_descompresion'; })[0];
    return f ? { dx: (f.v && f.v.dx) || 'sigmoides', v: f.v || {} } : null;
  }
  function hartmannF(ctx) { var S = (ctx && ctx.sections) || {}; return ((S.recto && S.recto.findings) || []).some(function (f) { return f && f.fid === 'cb_hartmann'; }); }
  // Proctocolectomía con reservorio ileoanal (pouch): no hay colon, ciego ni íleon terminal que describir
  function pouch(ctx) {
    var S = ctx && ctx.sections;
    if (!S) { try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); S = (st && st.sections) || {}; } catch (e) { S = {}; } }
    if (S.col_datos && S.col_datos.v && S.col_datos.v.alcance === 'reservorio') return true;
    return ['recto', 'ileon', 'colon'].some(function (k) { return ((S[k] && S[k].findings) || []).some(function (f) { return f && (f.fid === 'eii_pouch' || f.fid === 'cb_pouch'); }); });
  }
  // Lesión neoplásica / masa en recto
  function masaRectal(ctx) {
    var S = (ctx && ctx.sections) || {};
    return ((S.recto && S.recto.findings) || []).some(function (f) {
      return f && (f.fid === 'col_neoplasia' || f.fid === 'col_lst' || (f.fid === 'col_polipo' && Number((f.v || {}).size) >= 20) || /^les_/.test(f.fid));
    });
  }

  // ---- contexto clínico (urgencia / UCI) y campos de calidad comunes (ASA, horario, eventos, fotos) ----
  // En examen combinado (EDA + colonoscopia) se registran una sola vez en Datos del examen de la EDA.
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
  var EV_TXT = { sin: 'sin eventos adversos inmediatos', desat: 'desaturación transitoria', sangrado: 'sangrado intraprocedimiento controlado', perfo: 'perforación' };
  var FOTO_SITIOS = [
    { v: 'ciego y orificio apendicular', label: 'Ciego / orificio apendicular' },
    { v: 'válvula ileocecal', label: 'Válvula ileocecal' },
    { v: 'retrovisión rectal', label: 'Retrovisión rectal' }];
  function hhmm(x) {
    var m = /^\s*(\d{1,2})\s*[:.hH]\s*(\d{2})\s*$/.exec(String(x == null ? '' : x)); if (!m) return null;
    var H = +m[1], M = +m[2]; if (H > 23 || M > 59) return null;
    return { t: H * 60 + M, s: (H < 10 ? '0' : '') + H + ':' + m[2] };
  }
  function calidadLines(h, v) {
    var L = [];
    if (has(v.asa)) L.push('Riesgo anestésico: ASA ' + v.asa);
    var a = hhmm(v.h_ini), b = hhmm(v.h_fin);
    var ai = has(v.h_ini) ? (a ? a.s : String(v.h_ini).trim()) : '', bi = has(v.h_fin) ? (b ? b.s : String(v.h_fin).trim()) : '';
    if (ai && bi) {
      var dur = ''; if (a && b) { var dm = b.t - a.t; if (dm < 0) dm += 1440; if (dm > 0 && dm <= 720) dur = ' (duración ' + dm + ' min)'; }
      L.push('Hora de inicio: ' + ai + '; término: ' + bi + dur);
    } else if (ai) L.push('Hora de inicio: ' + ai);
    else if (bi) L.push('Hora de término: ' + bi);
    var ev = arr(v.eventos); if (ev.length > 1) ev = ev.filter(function (x) { return x !== 'sin'; });
    var et = ev.map(function (x) { return x === 'otro' ? (has(v.eventos_txt) ? String(v.eventos_txt).trim() : '') : EV_TXT[x] || ''; }).filter(has);
    if (et.length) L.push('Eventos adversos: ' + h.cap(h.list(et)));
    return L;
  }
  function fotosLine(h, v) {
    var s = arr(v.fotos_sitios);
    var base = ''; // n.º de imágenes eliminado (v1.2.6, Lucho: no es útil)
    if (s.length) return base ? base + ' (incluye ' + h.list(s) + ')' : 'Fotodocumentación de ' + h.list(s);
    return base;
  }
  // Datos del examen de la EDA (examen combinado)
  function edaHdr(ctx) {
    var vals = ctx && ctx.values;
    if (!vals) { try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); return (st && st.sections && st.sections.eda_datos && st.sections.eda_datos.v) || {}; } catch (e) { return {}; } }
    return vals.eda_datos || {};
  }

  // =====================================================================
  // EII en Datos del examen (v1.2.44, Lucho): calprotectina, tratamiento actual y scores interactivos.
  // Se despliega solo si el examen es de EII (indicación, hallazgo EII o datos ya ingresados).
  // =====================================================================
  var EII_FIDS = { eii_cu: 'cu', eii_crohn: 'cd', eii_rutgeerts: 'cd', eii_ileitis: 'cd', eii_pouch: 'pouch', cb_pouch: 'pouch', eii_displasia: '', eii_vigilancia: '', eii_cmv: '', eii_hallazgos: '' };
  function eiiFinds(ctx) {
    var S = ctx && ctx.sections;
    if (!S) { try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); S = (st && st.sections) || {}; } catch (e) { S = {}; } }
    var out = [];
    ['ileon', 'colon', 'recto'].forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (f) {
      if (!f || EII_FIDS[f.fid] === undefined) return;
      var fv = f.v || {};
      // ileítis no Crohn (AINE, infecciosa…) y CMV en inmunosuprimido sin EII no activan el contexto EII (EII-9)
      if (f.fid === 'eii_ileitis' && fv.et !== 'crohn') return;
      if (f.fid === 'eii_cmv' && fv.cont !== 'EII' && fv.cont !== 'corticorrefractaria') return;
      out.push(f.fid);
    }); });
    return out;
  }
  // tipo de EII: el elegido o, si no, el que se deduce de los hallazgos y la indicación
  function eiiKind(v, ctx) {
    v = v || {};
    if (has(v.eii_tipo)) return v.eii_tipo;
    var F = eiiFinds(ctx);
    if (F.indexOf('eii_pouch') >= 0 || F.indexOf('cb_pouch') >= 0 || v.alcance === 'reservorio' || arr(v.indic).indexOf('Control de reservorio ileoanal') >= 0) return 'pouch';
    if (F.indexOf('eii_crohn') >= 0 || F.indexOf('eii_rutgeerts') >= 0) return 'cd';
    if (F.indexOf('eii_cu') >= 0) return 'cu';
    if (F.indexOf('eii_ileitis') >= 0) return 'cd';
    return '';
  }
  function eiiOn(v, ctx) {
    v = v || {};
    var ind = arr(v.indic).concat(arr(v.indic_txt)).join(' ');
    return /inflamatoria intestinal|reservorio ileoanal|colitis ulcerosa|crohn|\bEII\b/i.test(ind) || eiiFinds(ctx).length > 0 ||
      has(v.eii_tipo) || has(v.calpro) || has(v.tb) || arr(v.tconv).length > 0;
  }
  var EII_BIO = [
    { v: 'sin', label: 'Sin terapia biológica ni avanzada' },
    { v: 'infliximab endovenoso', label: 'Infliximab endovenoso', hint: 'Anti-TNF' },
    { v: 'infliximab subcutáneo', label: 'Infliximab subcutáneo', hint: 'Anti-TNF' },
    { v: 'adalimumab', label: 'Adalimumab', hint: 'Anti-TNF' },
    { v: 'golimumab', label: 'Golimumab', hint: 'Anti-TNF' },
    { v: 'certolizumab pegol', label: 'Certolizumab pegol', hint: 'Anti-TNF' },
    { v: 'vedolizumab endovenoso', label: 'Vedolizumab endovenoso', hint: 'Anti-integrina α4β7' },
    { v: 'vedolizumab subcutáneo', label: 'Vedolizumab subcutáneo', hint: 'Anti-integrina α4β7' },
    { v: 'ustekinumab', label: 'Ustekinumab', hint: 'Anti-IL-12/23' },
    { v: 'risankizumab', label: 'Risankizumab', hint: 'Anti-IL-23 p19' },
    { v: 'mirikizumab', label: 'Mirikizumab', hint: 'Anti-IL-23 p19' },
    { v: 'guselkumab', label: 'Guselkumab', hint: 'Anti-IL-23 p19' },
    { v: 'tofacitinib', label: 'Tofacitinib', hint: 'Inhibidor JAK' },
    { v: 'upadacitinib', label: 'Upadacitinib', hint: 'Inhibidor JAK1' },
    { v: 'filgotinib', label: 'Filgotinib', hint: 'Inhibidor JAK1' },
    { v: 'ozanimod', label: 'Ozanimod', hint: 'Modulador S1P' },
    { v: 'etrasimod', label: 'Etrasimod', hint: 'Modulador S1P' },
    { v: 'otro', label: 'Otro…' }];
  var EII_FREC = ['diario', 'cada 12 horas', 'semanal', 'cada 2 semanas', 'cada 4 semanas', 'cada 6 semanas', 'cada 8 semanas', 'cada 12 semanas', 'en inducción', { v: 'otra', label: 'Otra…' }];
  var EII_CONV = ['mesalazina oral', 'mesalazina tópica', 'corticoides sistémicos', 'budesonida', 'azatioprina', '6-mercaptopurina', 'metotrexato', 'tacrolimus', 'antibióticos'];
  var HBI_B = ['Muy bueno', 'Levemente alterado', 'Malo', 'Muy malo', 'Pésimo'];
  var HBI_D = ['Ninguno', 'Leve', 'Moderado', 'Intenso'];
  var HBI_M = ['Ausente', 'Dudosa', 'Definida', 'Definida y dolorosa'];
  var HBI_C = ['artralgias', 'uveítis', 'eritema nodoso', 'aftas orales', 'pioderma gangrenoso', 'fisura anal', 'fístula nueva', 'absceso'];
  function c0n(L) { return L.map(function (t, i) { return { v: String(i), label: String(i), hint: t }; }); }
  function bioOn(v) { return has(v.tb) && v.tb !== 'sin'; }
  function eiiTb(v) { return v.tb === 'otro' ? (has(v.tb_otro) ? String(v.tb_otro).trim() : '') : v.tb; }
  // resumen del tratamiento actual: «infliximab endovenoso 5 mg/kg cada 8 semanas y azatioprina»
  function eiiTto(v) {
    v = v || {};
    var L = [];
    if (bioOn(v) && has(eiiTb(v))) {
      var fr = v.tb_frec === 'otra' ? (has(v.tb_frec_otra) ? String(v.tb_frec_otra).trim() : '') : (v.tb_frec || '');
      L.push([eiiTb(v), has(v.tb_dosis) ? String(v.tb_dosis).trim() : '', fr].filter(has).join(' '));
    }
    if (has(v.tconv_det)) L.push(String(v.tconv_det).trim().replace(/[.;,]\s*$/, ''));
    else arr(v.tconv).forEach(function (x) { L.push(x); });
    if (!L.length) return v.tb === 'sin' ? 'sin' : '';
    var last = L.pop();
    return L.length ? L.join(', ') + (/^(i|hi)(?!e)/i.test(last) ? ' e ' : ' y ') + last : last;
  }
  function hbiOf(v) {
    var k = ['hbi_bien', 'hbi_dolor', 'hbi_masa'];
    if (!k.every(function (x) { return has(v[x]); }) || !has(v.hbi_dep)) return null;
    var t = k.reduce(function (a, x) { return a + (+v[x] || 0); }, 0) + Math.round(+v.hbi_dep || 0) + arr(v.hbi_comp).length;
    return { t: t, cat: t < 5 ? 'remisión clínica' : t <= 7 ? 'actividad clínica leve' : t <= 16 ? 'actividad clínica moderada' : 'actividad clínica grave' };
  }
  var eiiShow = function (v, ctx) { return eiiOn(v, ctx); };
  var EII_HDR = [
    // panel plegable: dentro van los campos con inBox:'eii' y los scores según el tipo de EII (lo dibuja el motor)
    { id: 'eii_panel', label: '', type: 'eiipanel', wide: true, pin: true, show: eiiShow, kind: eiiKind, title: 'Enfermedad inflamatoria intestinal' },
    { id: 'eii_tipo', inBox: 'eii', pin: true, wide: true, label: 'Tipo de EII (define los scores)', type: 'chips', default: '', show: eiiShow, options: [
      { v: 'cu', label: 'Colitis ulcerosa', hint: 'Scores: Mayo endoscópico y UCEIS' },
      { v: 'cd', label: 'Enfermedad de Crohn', hint: 'Scores: SES-CD y Harvey-Bradshaw (y Rutgeerts si hay resección ileocecal)' },
      { v: 'pouch', label: 'Reservorio ileoanal (pouch)', hint: 'Score: PDAI (endoscópico y clínico)' },
      { v: 'nc', label: 'EII no clasificada' }] },
    { id: 'calpro', inBox: 'eii', pin: true, label: 'Calprotectina fecal reciente', type: 'num', unit: 'µg/g', min: 0, max: 10000, step: 10, placeholder: 'valor', show: eiiShow },
    { id: 'calpro_f', inBox: 'eii', pin: true, label: 'Fecha de la calprotectina', type: 'text', placeholder: 'dd-mm-aaaa', show: eiiShow },
    { id: 'tb', inBox: 'eii', pin: true, label: 'Tratamiento biológico / avanzado actual', type: 'select', default: '', options: EII_BIO, show: eiiShow },
    { id: 'tb_otro', inBox: 'eii', pin: true, label: 'Otro tratamiento', type: 'text', placeholder: 'ej: ciclosporina', show: function (v) { return v.tb === 'otro'; } },
    { id: 'tb_dosis', inBox: 'eii', pin: true, label: 'Dosis', type: 'text', placeholder: 'ej: 5 mg/kg · 40 mg · 90 mg', show: function (v) { return bioOn(v); } },
    { id: 'tb_frec', inBox: 'eii', pin: true, label: 'Cada cuánto', type: 'select', default: '', options: EII_FREC, show: function (v) { return bioOn(v); } },
    { id: 'tb_frec_otra', inBox: 'eii', pin: true, label: 'Frecuencia', type: 'text', placeholder: 'ej: cada 10 semanas', show: function (v) { return bioOn(v) && v.tb_frec === 'otra'; } },
    { id: 'tconv', inBox: 'eii', pin: true, label: 'Otros tratamientos', type: 'multi', wide: true, default: [], options: EII_CONV, show: eiiShow },
    { id: 'tconv_det', inBox: 'eii', pin: true, label: 'Dosis de otros tratamientos (opcional, reemplaza la lista)', type: 'text', wide: true, placeholder: 'ej: azatioprina 150 mg/día y mesalazina 4 g/día', show: function (v) { return arr(v.tconv).length > 0; } },
    // Harvey-Bradshaw (Crohn): se llena dentro de su recuadro de scores
    { id: 'hbi_bien', inBox: 'eii_hbi', pin: true, label: 'Estado general', type: 'chips', desc: true, default: '', options: c0n(HBI_B) },
    { id: 'hbi_dolor', inBox: 'eii_hbi', pin: true, label: 'Dolor abdominal', type: 'chips', desc: true, default: '', options: c0n(HBI_D) },
    { id: 'hbi_dep', inBox: 'eii_hbi', pin: true, label: 'Deposiciones líquidas o blandas', type: 'num', unit: 'por día', min: 0, max: 40, step: 1, placeholder: 'n.º', hint: 'Promedio diario (1 punto cada una)' },
    { id: 'hbi_masa', inBox: 'eii_hbi', pin: true, label: 'Masa abdominal', type: 'chips', desc: true, default: '', options: c0n(HBI_M) },
    { id: 'hbi_comp', inBox: 'eii_hbi', pin: true, label: 'Complicaciones (1 punto c/u)', type: 'multi', wide: true, default: [], options: HBI_C }
  ];
  function eiiHdrLines(v, ctx) {
    var L = [];
    if (!eiiOn(v, ctx)) return L;
    if (has(v.calpro)) L.push('Calprotectina fecal: ' + n(v.calpro) + ' µg/g' + (has(v.calpro_f) ? ' (' + String(v.calpro_f).trim() + ')' : ''));
    var hb = eiiKind(v, ctx) === 'cd' ? hbiOf(v) : null;
    if (hb) L.push('Índice de Harvey-Bradshaw: ' + hb.t + ' (' + hb.cat + ')');
    return L;
  }
  function eiiConcl(v, ctx) {
    if (!eiiOn(v, ctx)) return '';
    var t = eiiTto(v);
    if (t === 'sin') return 'Estudio realizado sin tratamiento actual para la enfermedad inflamatoria intestinal';
    // unidades pegadas al número (5mg/kg), también en la conclusión en mayúsculas
    return t ? 'Estudio realizado bajo tratamiento con: ' + t.replace(/(\d)[ \u00a0]+(?=(mg|mcg|µg|g|kg|UI|ml)\b)/gi, '$1') : '';
  }

  // =====================================================================
  // SECCIÓN: Datos del examen (header)
  // =====================================================================
  EndoApp.section({
    id: 'col_datos', exam: 'colono', order: 0, title: 'Datos del examen', kind: 'header',
    fields: [
      { id: 'indic', label: 'Indicación', type: 'multi', wide: true, default: [], options: [
        { v: 'Tamizaje de cáncer colorrectal', label: 'Tamizaje CCR', hint: 'Riesgo promedio o familiar' },
        { v: 'Vigilancia post-polipectomía', label: 'Vigilancia post-polipectomía' },
        { v: 'Rectorragia', label: 'Rectorragia' },
        { v: 'Anemia ferropénica', label: 'Anemia ferropénica' },
        { v: 'Cambio del hábito intestinal', label: 'Cambio hábito intestinal' },
        { v: 'Diarrea crónica', label: 'Diarrea crónica' },
        { v: 'Control de enfermedad inflamatoria intestinal', label: 'Control EII' },
        { v: 'Test inmunoquímico fecal positivo', label: 'Test inmunoquímico (+)', hint: 'Sangre oculta en deposiciones / FIT positivo' },
        { v: 'Baja de peso', label: 'Baja de peso' },
        { v: 'Control post-cirugía colorrectal', label: 'Control post-cirugía' },
        { v: 'Evaluación previa a reconstitución del tránsito', label: 'Pre-reconstitución de tránsito', hint: 'Post-Hartmann: evaluación por colostomía y muñón rectal antes de la reconexión' },
        { v: 'Control de reservorio ileoanal', label: 'Control de reservorio (pouch)', hint: 'Proctocolectomía con reservorio ileoanal: reservoritis, cuffitis, asa aferente' },
        { v: 'Dolor abdominal', label: 'Dolor abdominal' },
        { v: 'Distensión abdominal / sospecha de vólvulo', label: 'Vólvulo / distensión', hint: 'Sospecha de vólvulo o pseudo-obstrucción colónica (descompresión)' },
        { v: 'Hemorragia digestiva baja', label: 'HDB', hint: 'Hemorragia digestiva baja (hematoquecia) en estudio' }
      ] },
      { id: 'indic_txt', label: 'Otra indicación', type: 'text', placeholder: 'texto libre', wide: true },
      // médico(a) que deriva (opcional; vacío = no se escribe) (Lucho, v1.2.33)
      { id: 'derivante', label: 'Médico(a) que deriva (opcional)', type: 'text', placeholder: 'ej. Dr. Soto, Gastroenterología', wide: true },
    ].concat(EII_HDR).concat([
      { id: 'premed', pin: true, quality: true, pref: 'sed', prefHead: true, label: 'Premedicación / sedación', type: 'multi', wide: true, show: function (v, ctx) { return !comboExam(ctx); }, hint: 'En examen combinado (EDA + colonoscopia) la sedación se registra una sola vez en Datos del examen de la EDA', default: ['Lidocaína gel', 'Midazolam', 'Fentanilo'], options: [
        { v: 'Lidocaína gel', label: 'Lidocaína gel' },
        { v: 'Midazolam', label: 'Midazolam' },
        { v: 'Fentanilo', label: 'Fentanilo' },
        { v: 'Propofol', label: 'Propofol (anestesista)', hint: 'Sedación profunda administrada por anestesiólogo' },
        { v: 'Sin sedación', label: 'Sin sedación' }
      ] },
      { id: 'midaz', pin: true, quality: true, qsoft: true, pref: 'sed', label: 'Midazolam', type: 'num', unit: 'mg', min: 0, max: 15, step: 0.5, placeholder: 'dosis', show: function (v) { return sedOn(v, 'Midazolam'); } },
      { id: 'fenta', pin: true, quality: true, qsoft: true, pref: 'sed', label: 'Fentanilo', type: 'num', unit: 'µg', min: 0, max: 300, step: 25, placeholder: 'dosis', show: function (v) { return sedOn(v, 'Fentanilo'); } },
      { id: 'propo', quality: true, qsoft: true, pref: 'sed', placeholder: 'dosis', label: 'Propofol', type: 'num', unit: 'mg', min: 0, max: 1000, step: 10, show: function (v) { return sedOn(v, 'Propofol'); } },
      { id: 'propo_sp', pref: 'sed', label: 'Propofol: sin precisar quién lo administra', type: 'bool', default: false, show: function (v) { return sedOn(v, 'Propofol'); } },
      { id: 'consent', label: 'Consentimiento informado', type: 'chips', default: 'true', options: [{ v: 'true', label: 'Sí' }, { v: 'false', label: 'No' }], show: function (v, ctx) { return !comboExam(ctx); }, hint: 'Viene marcado Sí: en la clínica no se realiza el examen sin consentimiento. Cámbialo a No si corresponde' },
      { id: 'equipo', label: 'Equipo (opcional)', type: 'text', placeholder: 'ej. colonoscopio HD' },
      { id: 'co2', label: 'Insuflación con CO2', type: 'bool', default: false },
      { id: 'prep', label: 'Producto de preparación', type: 'chips', default: '', options: [
        { v: 'polietilenglicol (PEG)', label: 'PEG', hint: 'Polietilenglicol 4 L o 2 L + ascorbato' },
        { v: 'picosulfato de sodio con citrato de magnesio', label: 'Picosulfato' },
        { v: 'fosfato de sodio', label: 'Fosfato de sodio' },
        { v: 'sulfato de sodio, potasio y magnesio', label: 'Sulfatos orales' },
        { v: 'manitol', label: 'Manitol' },
        { v: 'enema evacuante', label: 'Enemas evacuantes', hint: 'Preparación con enemas (urgencia, colon izquierdo)' },
        { v: 'sin preparación', label: 'Sin preparación', hint: 'Examen de urgencia sin preparación anterógrada' }
      ] },
      { id: 'prep_reg', label: 'Régimen', type: 'chips', default: '', options: [
        { v: 'en dosis fraccionada', label: 'Fraccionada', hint: 'Split-dose: mitad el día previo, mitad el mismo día' },
        { v: 'el día previo', label: 'Día previo' },
        { v: 'el mismo día', label: 'Mismo día' }
      ], show: function (v) { return has(v.prep) && v.prep !== 'sin preparación' && v.prep !== 'enema evacuante'; } },
      { id: 'bost_d', quality: true, pin: true, show: function (v, ctx) { return !noColPrep(v) && bostSeg(v, ctx, 'bost_d'); }, label: 'Boston colon derecho', type: 'chips', default: '', options: BOSTON, hint: 'Ciego y colon ascendente' },
      { id: 'bost_t', quality: true, pin: true, show: function (v, ctx) { return !noColPrep(v) && bostSeg(v, ctx, 'bost_t'); }, label: 'Boston colon transverso', type: 'chips', default: '', options: BOSTON, hint: 'Incluye ángulos hepático y esplénico' },
      { id: 'bost_i', quality: true, pin: true, show: function (v, ctx) { return !noColPrep(v) && bostSeg(v, ctx, 'bost_i'); }, label: 'Boston colon izquierdo', type: 'chips', default: '', options: BOSTON, hint: 'Descendente, sigmoides y recto' },
      // junto a Boston: los dos indicadores de calidad que se llenan al terminar el examen
      { id: 'retiro', quality: true, pin: true, label: 'Tiempo de retiro', type: 'num', unit: 'min', min: 1, max: 60, default: '', show: function (v) { return !noColPrep(v); }, hint: 'Meta de calidad: promedio ≥ 8 min en exámenes sin biopsias ni resección (ACG/ASGE 2024). En el informe va solo el tiempo' },
      { id: 'insp_anal', label: 'Inspección anal', type: 'multi', default: ['normal'], options: [
        { v: 'normal', label: 'Normal' },
        { v: 'hemorroides externas', label: 'Hemorroides externas' },
        { v: 'fisura anal', label: 'Fisura' },
        { v: 'plicomas', label: 'Plicomas' },
        { v: 'condilomas', label: 'Condilomas' },
        { v: 'fístula perianal', label: 'Orificio fistuloso' },
        { v: 'dermatitis perianal', label: 'Dermatitis' }
      ] },
      { id: 'tacto', label: 'Tacto rectal', type: 'multi', default: ['normal'], options: [
        { v: 'normal', label: 'Normal', hint: 'Sin masas palpables, tono conservado' },
        { v: 'masa palpable', label: 'Masa palpable' },
        { v: 'hipertonía esfinteriana', label: 'Hipertonía' },
        { v: 'hipotonía esfinteriana', label: 'Hipotonía' },
        { v: 'doloroso', label: 'Doloroso' },
        { v: 'fecaloma', label: 'Fecaloma' },
        { v: 'próstata aumentada de tamaño', label: 'Próstata aumentada' }
      ] },
      { id: 'tacto_cm', label: 'Masa a', type: 'num', unit: 'cm del margen anal', min: 0, max: 12, show: function (v) { return arr(v.tacto).indexOf('masa palpable') >= 0; } },
      { id: 'alcance', quality: true, label: 'Alcance', type: 'chips', default: 'ciego', options: [
        { v: 'ciego', label: 'Ciego', hint: 'Intubación cecal: válvula ileocecal y orificio apendicular identificados' },
        { v: 'anastomosis', label: 'Anastomosis', hint: 'Colon operado: hasta la anastomosis ileocólica (neoíleon) o ileorrectal. Anastomosis colorrectal, coloanal o colocólica: Alcance = Ciego más el hallazgo "Anastomosis quirúrgica"' },
        { v: 'incompleto', label: 'Incompleto hasta…' },
        { v: 'muñón', label: 'Muñón rectal', hint: 'Post-Hartmann: exploración solo del muñón rectal hasta su fondo ciego (agregar hallazgo "Muñón rectal")' },
        { v: 'reservorio', label: 'Reservorio (pouch)', hint: 'Proctocolectomía total con reservorio ileoanal: se exploran anastomosis, cuff, reservorio y asa aferente (agregar hallazgo "Reservorio ileoanal")' }
      ] },
      { id: 'anast_tipo', label: 'Anastomosis', type: 'chips', default: 'ileocólica', options: ['ileocólica', 'ileorrectal'], show: function (v) { return v.alcance === 'anastomosis'; } },
      { id: 'hasta', label: 'Hasta', type: 'select', default: '', qualityIf: function (v, ctx) { if (v.alcance !== 'incompleto') return false; if (has(v.hasta)) return true; try { return !has(scope(v, ctx).hasta); } catch (e) { return true; } }, options: HASTA, show: function (v) { return v.alcance === 'incompleto'; } },
      { id: 'motivo', label: 'Motivo examen incompleto', type: 'chips', default: '', options: [
        { v: 'preparación inadecuada', label: 'Preparación inadecuada' },
        { v: 'angulación fija', label: 'Angulación fija' },
        { v: 'dolicocolon con formación de asas', label: 'Dolicocolon / asas' },
        { v: 'estenosis infranqueable', label: 'Estenosis infranqueable' },
        { v: 'lesión obstructiva', label: 'Lesión obstructiva' },
        { v: 'intolerancia del paciente', label: 'Intolerancia' },
        { v: 'riesgo de perforación', label: 'Riesgo de perforación' }
      ], show: function (v) { return v.alcance === 'incompleto'; } },
      { id: 'ileo', quality: true, label: 'Ileoscopia', type: 'chips', default: 'Sí', options: ['Sí', 'No'], show: function (v) { return v.alcance !== 'incompleto' && v.alcance !== 'muñón' && !volvulo() && !pouch(); } },
      { id: 'ileo_cm', quality: true, qsoft: true, label: 'Íleon explorado', type: 'num', unit: 'cm', min: 1, max: 40, placeholder: 'cm', show: function (v) { return v.ileo === 'Sí' && v.alcance !== 'incompleto' && v.alcance !== 'muñón' && !volvulo() && !pouch(); } },
      { id: 'retro', label: 'Retrovisión rectal', type: 'chips', default: 'Sí', options: ['Sí', 'No'], show: function () { return !pouch(); } },
      { id: 'insercion', label: 'Longitud de inserción', type: 'num', unit: 'cm', min: 10, max: 200, hint: 'Opcional: cm de endoscopio insertado al alcanzar el punto máximo' },
      // contexto clínico (vacío = ambulatorio, no se escribe); en examen combinado se registra en la EDA
      { id: 'contexto', label: 'Contexto', type: 'chips', default: 'ambulatorio', pin: true, options: CTX_OPTS, hint: 'Ambulatorio no se escribe en el informe', show: function (v, ctx) { return !comboExam(ctx); } },
      { id: 'intubado', label: 'Intubación orotraqueal / ventilación mecánica', type: 'bool', default: false, pin: true, show: function (v, ctx) { return urgOn(v) && !comboExam(ctx); } },
      { id: 'sed_anest', label: 'Sedación a cargo de', type: 'chips', default: '', pin: true, options: SED_A, show: function (v, ctx) { return urgOn(v) && !comboExam(ctx); } },
      // indicadores de calidad (vacíos por defecto); ASA, horario y eventos van una sola vez en la EDA si el examen es combinado
      { id: 'asa', label: 'ASA', type: 'chips', default: '', options: ASA, hint: 'Clasificación del estado físico ASA', show: function (v, ctx) { return !comboExam(ctx); } },
      { id: 'h_ini', label: 'Hora de inicio', type: 'text', placeholder: 'hh:mm', show: function (v, ctx) { return !comboExam(ctx); } },
      { id: 'h_fin', label: 'Hora de término', type: 'text', placeholder: 'hh:mm', hint: 'Con inicio y término se calcula la duración', show: function (v, ctx) { return !comboExam(ctx); } },
      { id: 'eventos', label: 'Eventos adversos (opcional)', type: 'multi', default: [], hint: 'Opcional: si no marcas nada, no se escribe en el informe', options: EVENTOS, wide: true, show: function (v, ctx) { return !comboExam(ctx); } },
      { id: 'eventos_txt', label: 'Otro evento adverso', type: 'text', placeholder: 'ej. reacción vagal', show: function (v, ctx) { return arr(v.eventos).indexOf('otro') >= 0 && !comboExam(ctx); } },
      { id: 'fotos_sitios', label: 'Fotos de reparos', type: 'multi', default: [], options: FOTO_SITIOS, hint: 'Reparos anatómicos fotodocumentados (indicador de calidad de intubación cecal)' }

    ]),
    text: function (v, h, ctx) {
      v = v || {};
      var L = [];
      var sc = scope(v, ctx);
      var ind = arr(v.indic).concat(arr(v.indic_txt));
      // Premedicación ("Sin sedación" excluye los sedantes; en examen combinado la registra la EDA)
      var both = comboExam(ctx), eh = both ? edaHdr(ctx) : {};
      // examen combinado: la indicación se escribe en la EDA (si la EDA no tiene, se mantiene aquí)
      var edaInd = both && (arr(eh.indicacion).length || has(eh.indicacion_otra));
      if (ind.length && !edaInd) L.push('Indicación: ' + h.cap(h.list(ind.map(function (x, i) { return i ? h.lc(x.charAt(0)) + x.slice(1) : x; }))));
      if (!both && has(v.derivante)) L.push('Médico(a) que deriva: ' + String(v.derivante).trim());
      L = L.concat(eiiHdrLines(v, ctx)); // calprotectina y Harvey-Bradshaw (EII)
      if (!both && CTX_TXT[v.contexto]) L.push('Contexto: ' + CTX_TXT[v.contexto] + (urgOn(v) && v.intubado ? ', bajo intubación orotraqueal y ventilación mecánica' : ''));
      var pml = arr(v.premed);
      if (pml.indexOf('Sin sedación') >= 0) pml = pml.filter(function (x) { return SED_COL.indexOf(x) < 0; });
      var pm = (both ? [] : pml).map(function (x) {
        if (x === 'Midazolam') return 'midazolam' + h.opt(has(v.midaz) ? n(v.midaz) : '', ' ', ' mg');
        if (x === 'Fentanilo') return 'fentanilo' + h.opt(has(v.fenta) ? n(v.fenta) : '', ' ', ' µg');
        if (x === 'Propofol') return 'propofol' + h.opt(has(v.propo) ? n(v.propo) : '', ' ', ' mg') + (v.propo_sp ? '' : ' administrado por anestesiólogo');
        if (x === 'Sin sedación') return 'sin sedación';
        return h.lc(x);
      });
      if (pm.length) L.push('Premedicación: ' + h.cap(h.list(pm)));
      if (!both && urgOn(v) && SED_A_TXT[v.sed_anest] && !(v.sed_anest === 'anestesiólogo' && pml.indexOf('Propofol') >= 0)) L.push(SED_A_TXT[v.sed_anest]);
      var ci = String(v.consent) === 'true' ? 'Sí' : String(v.consent) === 'false' ? 'No' : '';
      if (!both && ci) L.push('Consentimiento informado: ' + ci);
      var vol = volvulo(ctx);
      var eq = has(v.equipo) ? String(v.equipo).trim() : '';
      if (eq || v.co2) L.push('Equipo: ' + h.cap([eq, v.co2 ? 'insuflación con CO2' : ''].filter(Boolean).join('; ')));
      if (!both) L = L.concat(calidadLines(h, v));
      var fot = fotosLine(h, v);
      if (fot) L.push(fot);
      // Preparación
      var b = boston(v, ctx);
      var prep = '';
      if (v.prep === 'sin preparación') prep = 'Sin preparación';
      else if (v.prep === 'enema evacuante') prep = 'Enemas evacuantes';
      else if (has(v.prep)) prep = h.cap(v.prep) + h.opt(v.prep_reg, ' ');
      var bx = bostExpl(v, sc);
      if (b && !vol && bx) prep = (prep ? prep + '. ' : '') + (bx.length ? 'Escala de Boston en segmentos explorados: ' + bx.map(function (p) { return p[1] + ' ' + v[p[0]]; }).join(', ') : 'Escala de Boston ' + b.str + ' (segmentos explorados)');
      else if (b && !vol) prep = (prep ? prep + '. ' : '') + 'Escala de Boston ' + b.str + (b.ok ? ' (adecuada)' : ' (inadecuada)');
      if (prep) L.push('Preparación: ' + prep);
      // Inspección / tacto
      // hallazgos perianales registrados (Crohn perianal, fisura, plicomas…): la inspección no puede decir "Normal"
      var ia = arr(v.insp_anal), pa = perianalOf(ctx);
      if (pa.length) ia = ia.filter(function (x) { return x !== 'normal'; }).concat(pa.filter(function (x) { return ia.indexOf(x) < 0; }));
      if (ia.length) L.push('Inspección anal: ' + (ia.indexOf('normal') >= 0 && ia.length === 1 ? 'Normal' : h.cap(h.list(ia.filter(function (x) { return x !== 'normal'; })))));
      var ta = arr(v.tacto);
      // masa rectal descrita como hallazgo: no afirmar un tacto "normal, sin masas palpables" por defecto
      if (ta.length === 1 && ta[0] === 'normal' && masaRectal(ctx)) ta = [];
      if (ta.length) {
        var tt = ta.indexOf('normal') >= 0 && ta.length === 1 ? 'Normal, sin masas palpables' :
          h.cap(h.list(ta.filter(function (x) { return x !== 'normal'; }).map(function (x) {
            return x === 'masa palpable' && has(v.tacto_cm) ? 'masa palpable a ' + n(v.tacto_cm) + ' cm del margen anal' : x;
          })));
        L.push('Tacto rectal: ' + tt);
      }
      // Alcance
      var al = has(v.alcance) ? sc.alcance : '';
      if (vol) {
        L.push('Alcance: ' + (vol.dx === 'ogilvie' ? 'Colonoscopia de descompresión (pseudo-obstrucción colónica), sin intención de intubación cecal'
          : 'Hasta el punto de torsión' + (vol.dx === 'ciego' ? '' : ' (colon sigmoides)') + ', con fines de descompresión; sin intención de intubación cecal'));
        if (has(v.insercion)) L.push('Longitud de inserción: ' + n(v.insercion) + ' cm');
        return L.join('\n');
      }
      if (al === 'ciego') L.push('Alcance: Ciego (válvula ileocecal y orificio apendicular identificados)');
      else if (al === 'anastomosis') L.push('Alcance: Anastomosis' + h.opt(sc.anast || v.anast_tipo, ' '));
      else if (al === 'incompleto') L.push('Alcance: Examen incompleto' + h.opt(sc.hasta, ', hasta ') + h.opt(sc.motivo, ' (', ')'));
      else if (al === 'muñón') L.push('Alcance: Muñón rectal, hasta su fondo ciego');
      else if (al === 'reservorio') L.push('Alcance: Reservorio ileoanal y asa aferente (proctocolectomía total)');
      var reach = al !== 'incompleto' && al !== 'muñón' && al !== 'reservorio';
      if (reach && v.ileo === 'Sí' && rutInfranq(ctx)) L.push('Ileoscopia: No, por estenosis infranqueable de la anastomosis ileocólica');
      else if (reach && v.ileo === 'Sí') L.push('Ileoscopia: Sí' + (has(v.ileo_cm) ? ', ' + n(v.ileo_cm) + ' cm' : ''));
      else if (reach && v.ileo === 'No') L.push('Ileoscopia: No');
      if (has(v.retro) && al !== 'reservorio' && !hartmannF(ctx)) L.push('Retrovisión rectal: ' + v.retro);
      // solo el tiempo, sin calificarlo (Lucho, 25-12-2026): la meta de 8 min es un promedio del endoscopista, no de un examen
      if (has(v.retiro) && !noColPrep(v)) L.push('Tiempo de retiro: ' + n(v.retiro) + ' min');
      if (has(v.insercion)) L.push('Longitud de inserción: ' + n(v.insercion) + ' cm');
      return L.join('\n');
    },
    concl: function (v, h, ctx) {
      v = v || {};
      var out = [];
      if (!comboExam(ctx) && arr(v.eventos).indexOf('perfo') >= 0) out.push('Perforación como evento adverso del procedimiento');
      if (volvulo(ctx)) return out;
      var b = boston(v, ctx), sc = scope(v, ctx);
      var inc = sc.alcance === 'incompleto';
      var pie = pieCol(ctx);
      // la recomendación ya va en el pie (Indicaciones al alta, control sugerido): no repetirla en la conclusión
      if (b && !b.ok) out.push('Preparación inadecuada (' + (b.part ? 'Boston en segmentos explorados: ' : 'Boston ') + b.str + '), que limita la detección de lesiones' + (inc || /Repetir colonoscop/.test(pie) ? '' : '; se sugiere repetir colonoscopia con preparación intensificada'));
      if (inc) {
        var sug = sc.motivo === 'preparación inadecuada' || (b && !b.ok) ? 'se sugiere repetir colonoscopia con preparación intensificada'
          : /estenos|obstructiva/.test(sc.motivo) ? 'se sugiere completar estudio del colon proximal con colonografía por TC'
          : 'se sugiere completar estudio con colonografía por TC o nueva colonoscopia';
        var inPie = /repetir/.test(sug) ? /Repetir colonoscop/.test(pie) : /colonograf/.test(pie);
        out.push('Colonoscopia incompleta' + (has(sc.hasta) ? ', hasta ' + sc.hasta : has(v.insercion) && v.insercion <= 60 ? ', hasta los ' + n(v.insercion) + ' cm del margen anal' : '') + (has(sc.motivo) ? ', por ' + sc.motivo : '') + (inPie ? '' : '; ' + sug));
      }
      // al final de la conclusión, tras los diagnósticos: «Estudio realizado bajo tratamiento con: …» (EII, v1.2.44)
      var tto = eiiConcl(v, ctx); if (tto) out.push(tto);
      return out;
    },
    conclNormal: function () { return null; }
  });

  // =====================================================================
  // Análisis de contexto: qué segmentos comprometen los hallazgos de todo el examen,
  // para que el texto base de íleon / colon / recto no contradiga lo descrito.
  // =====================================================================
  var SEG5 = ['ciego', 'colon ascendente', 'colon transverso', 'colon descendente', 'colon sigmoides'];
  var LOC2SEG = {
    'fondo cecal': ['ciego'], 'orificio apendicular': ['ciego'], 'ciego': ['ciego'], 'válvula ileocecal': ['ciego'],
    'colon derecho': ['ciego', 'colon ascendente'], 'colon ascendente': ['colon ascendente'],
    'ángulo hepático': ['colon ascendente', 'colon transverso'], 'colon transverso': ['colon transverso'],
    'ángulo esplénico': ['colon transverso', 'colon descendente'], 'colon descendente': ['colon descendente'],
    'colon izquierdo': ['colon descendente', 'colon sigmoides'], 'colon sigmoides': ['colon sigmoides'],
    'unión rectosigmoidea': ['colon sigmoides']
  };
  // Hallazgos que comprometen difusamente la mucosa del segmento (no corresponde decir "mucosa normal")
  var DIFFUSE = { eii_cu: 1, eii_crohn: 1, eii_rutgeerts: 1, eii_ileitis: 1, eii_pouch: 1, eii_vigilancia: 1, eii_hallazgos: 1,
    cb_isquemica: 1, cb_colitis: 1, cb_actinica: 1, hem_actinica: 1, cb_melanosis: 1, cb_hnl: 1, cb_neumatosis: 0,
    col_poliposis: 1, hem_restos_colon: 1, cb_hartmann: 1, cb_pouch: 1, cb_ileostomia: 1 };
  // Patología anal/perianal: no compromete la mucosa rectal
  var ANAL = { cb_hemorroides_int: 1, cb_hemorroides_ext: 1, cb_fisura: 1, cb_papila: 1, cb_plicomas: 1, cb_condilomas: 1 };
  // Hallazgos cuyo texto ya parte con "En retrovisión…"
  var RETRO_F = { cb_hemorroides_int: 1, cb_papila: 1 };
  // Hallazgos que describen por sí mismos la exploración del segmento
  var SELF_DESC = { eii_rutgeerts: 1, cb_ileostomia: 1, cb_pouch: 1, eii_pouch: 1, cb_hartmann: 1 };
  var CU_HASTA = ['recto inferior', 'recto medio', 'recto superior', 'unión rectosigmoidea', 'colon sigmoides', 'colon descendente',
    'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];

  function findsOf(ctx, sec) {
    var S = ctx && ctx.sections; if (!S || !S[sec]) return [];
    return (S[sec].findings || []).filter(function (f) { return f && f.fid; });
  }
  // Compromiso de un hallazgo difuso: { col: [segmentos] | null (desconocido), recto, ileon, active, kind }
  function involvement(f, sec) {
    var v = f.v || {}, r = { col: [], recto: false, ileon: false, active: true, kind: 'otro' };
    function add(locs) { arr(locs).forEach(function (l) { (LOC2SEG[l] || []).forEach(function (s) { if (r.col.indexOf(s) < 0) r.col.push(s); }); }); }
    if (f.fid === 'eii_cu') {
      var i = CU_HASTA.indexOf(v.hasta);
      r.kind = 'cu'; r.active = String(v.mayo) !== '0'; r.recto = !(v.recto_resp === true && (i < 0 || i >= 4)) || !r.active;
      if (i < 0) r.col = null;
      else {
        if (i >= 4) r.col.push('colon sigmoides');
        if (i >= 5) r.col.push('colon descendente');
        if (i >= 7) r.col.push('colon transverso');
        if (i >= 9) r.col.push('colon ascendente');
        if (i >= 10) r.col.push('ciego');
      }
      r.ileon = !!v.backwash && i >= 7;
      if (v.parche && r.col && r.col.indexOf('ciego') < 0) r.col.push('ciego');
      return r;
    }
    if (f.fid === 'eii_crohn') {
      r.kind = 'crohn';
      var sg = arr(v.segs), ne = arr(v.noexpl);
      // segmentos no explorados: tampoco se describen como mucosa normal
      r.ne = ne.filter(function (x) { return sg.indexOf(x) < 0; });
      r.ileon = sg.indexOf('íleon') >= 0 || ne.indexOf('íleon') >= 0; r.recto = sg.indexOf('recto') >= 0 || ne.indexOf('recto') >= 0;
      add(sg.concat(ne).filter(function (x) { return /colon/.test(x); }));
      return r;
    }
    // hallazgos de EII seleccionables: compromete los segmentos marcados (vacío = no compromete nada)
    if (f.fid === 'eii_hallazgos') {
      var any = ['act', 'ulc', 'cro', 'com'].some(function (k) { return arr(v[k]).length > 0; });
      if (!any) return { col: [], recto: false, ileon: false, active: false, kind: 'eiih' };
      r.kind = 'eiih';
      if (sec === 'colon') { if (has(v.locs)) add(v.locs); else r.col = null; } else r.col = [];
      r.recto = sec === 'recto'; r.ileon = sec === 'ileon';
      return r;
    }
    if (f.fid === 'cb_isquemica') { r.kind = 'isq'; if (v.dist === 'pancolónica') add(['colon derecho', 'colon transverso', 'colon izquierdo']); else add(v.locs); r.recto = v.recto_resp === false; return r; }
    if (f.fid === 'cb_colitis' && sec === 'colon' && has(v.locs)) { add(v.locs); r.recto = arr(v.locs).some(function (x) { return /recto/.test(x); }); return r; }
    // resto: compromete el segmento donde se registró (extensión no especificada)
    r.col = sec === 'colon' ? null : []; r.recto = sec === 'recto'; r.ileon = sec === 'ileon';
    return r;
  }
  // Resumen del examen
  function scan(ctx) {
    var o = { col: [], colUnknown: false, recto: [], ileon: [], focal: { ileon: [], colon: [], recto: [] }, all: { ileon: [], colon: [], recto: [] }, ids: {} };
    ['ileon', 'colon', 'recto', 'col_proc'].forEach(function (sec) {
      findsOf(ctx, sec).forEach(function (f) {
        o.ids[f.fid] = (o.ids[f.fid] || 0) + 1;
        if (!o.all[sec]) return;
        o.all[sec].push(f);
        if (DIFFUSE[f.fid]) {
          var r = involvement(f, sec);
          if (r.col === null) o.colUnknown = true; else r.col.forEach(function (s) { if (o.col.indexOf(s) < 0) o.col.push(s); });
          if (r.recto) o.recto.push({ f: f, sec: sec, r: r });
          if (r.ileon) o.ileon.push({ f: f, sec: sec, r: r });
        } else if (!(sec === 'recto' && ANAL[f.fid]) && f.fid !== 'cb_colostomia') o.focal[sec].push(f);
      });
    });
    return o;
  }
  function anyF(list, fid) { return list.some(function (f) { return f.fid === fid; }); }
  // Alcance efectivo: el del header, o "incompleto" derivado de una lesión infranqueable
  function scope(H, ctx) {
    var al = d(H, 'alcance', 'ciego'), sc = { alcance: al, hasta: d(H, 'hasta', ''), motivo: d(H, 'motivo', ''), derived: false };
    if (pouch(ctx)) { sc.alcance = 'reservorio'; return sc; }
    // Rutgeerts implica resección ileocecal: no corresponde "hasta ciego"
    if (al === 'ciego' && ['ileon', 'colon'].some(function (sec) { return anyF(findsOf(ctx, sec), 'eii_rutgeerts'); })) { sc.alcance = 'anastomosis'; sc.anast = 'ileocólica'; }
    if (al !== 'ciego' && !(al === 'incompleto' && !has(sc.hasta))) return sc;
    // dilatación con paso del colonoscopio: la estenosis deja de impedir el avance (igual que en la EDA); el alcance lo define el médico
    if (findsOf(ctx, 'col_proc').some(function (f) { return f.fid === 'tx_dilatacion_col' && (f.v || {}).resultado === 'paso'; })) return sc;
    var hit = null;
    ['ileon', 'colon', 'recto'].forEach(function (sec) {
      findsOf(ctx, sec).forEach(function (f) {
        var v = f.v || {};
        if (hit) return;
        if (f.fid === 'col_neoplasia' && v.esten === 'no pasa') hit = { loc: v.loc || (sec === 'recto' ? 'recto' : ''), m: 'lesión estenosante infranqueable' };
        else if (f.fid === 'cb_anastomosis' && v.permeable === false && sec !== 'ileon') hit = { loc: sec === 'recto' ? 'recto' : '', m: 'anastomosis no franqueable' };
        else if (f.fid === 'cb_estenosis' && v.paso === 'infranqueable') hit = { loc: v.loc || (sec === 'recto' ? 'recto' : ''), m: 'estenosis infranqueable' };
        else if (f.fid === 'eii_cu' && v.estenosis === 'infranqueable') hit = { loc: v.est_loc || '', m: 'estenosis infranqueable' };
        else if (f.fid === 'eii_hallazgos' && sec !== 'ileon' && (v.com || []).indexOf('estenosis infranqueable') >= 0) hit = { loc: (v.locs || []).length === 1 ? v.locs[0] : (sec === 'recto' ? 'recto' : ''), m: 'estenosis infranqueable' };
        else if (f.fid === 'eii_crohn' && v.est === 'infranqueable' && !/^(íleon|válvula)/.test(v.est_loc || '')) hit = { loc: v.est_loc || '', m: 'estenosis infranqueable' };
      });
    });
    if (hit && al === 'incompleto') { sc.hasta = hit.loc; return sc; } // «hasta» sin marcar: el sitio lo da la estenosis descrita
    if (hit) { sc.alcance = 'incompleto'; sc.hasta = HASTA.indexOf(hit.loc) >= 0 || /colon|ciego|ángulo|recto/.test(hit.loc) ? hit.loc : ''; sc.motivo = hit.m; sc.derived = true; }
    return sc;
  }
  // examen incompleto o colectomía con anastomosis ileorrectal: Boston solo de los segmentos explorados
  // null = colon completo; [] = alcance desconocido; [[campo, segmento], ...] = segmentos alcanzados
  // campo Boston visible (y exigido por la barra de calidad) solo si el segmento se exploró
  function bostSeg(v, ctx, id) {
    if (!ctx || !ctx.sections) return true;
    var bx = bostExpl(v, scope(v, ctx));
    return !bx || !bx.length || bx.some(function (p) { return p[0] === id; });
  }
  if (typeof window !== 'undefined') window.EndoAlcance = Object.assign(window.EndoAlcance || {}, { colono: scope, boston: bostonLow }); // pelicula.js
  function bostExpl(v, sc) {
    var S3 = [['bost_d', 'colon derecho'], ['bost_t', 'colon transverso'], ['bost_i', 'colon izquierdo']];
    if (sc.alcance === 'anastomosis' && (sc.anast || v.anast_tipo) === 'ileorrectal') return [S3[2]];
    if (sc.alcance !== 'incompleto') return null;
    var k = HASTA.indexOf(sc.hasta);
    if (k < 0) return [];
    return S3.filter(function (p, j) { return j === 2 || (j === 1 && k >= 3) || (j === 0 && k >= 6); });
  }
  function bostonLow(v, ctx) {
    var b = boston(v, ctx); if (!b || b.ok) return null;
    var nm = (b.part || [['bost_d', 'colon derecho'], ['bost_t', 'colon transverso'], ['bost_i', 'colon izquierdo']])
      .filter(function (p) { return Number(v[p[0]]) < 2; }).map(function (p) { return p[1]; });
    return { b: b, segs: nm };
  }
  var SALVO = ', salvo lo que se describe a continuación';

  // =====================================================================
  // SECCIÓN: Íleon
  // =====================================================================
  EndoApp.section({
    id: 'ileon', exam: 'colono', order: 10, title: 'Íleon',
    locations: ['íleon terminal', 'válvula ileocecal', 'neoíleon'],
    fields: [],
    text: function (v, h, ctx) {
      var H = hdr(ctx), sc = scope(H, ctx), S = scan(ctx);
      var own = S.all.ileon;
      if (own.some(function (f) { return SELF_DESC[f.fid]; })) return '';
      if (volvulo(ctx)) return '';
      if (H.ileo === '' && !own.length && !S.ileon.length && !(ctx && ctx.nHall)) return ''; // en blanco: no se dice que se intubó (v1.2.80)
      if (d(H, 'ileo', 'Sí') === 'No' || sc.alcance === 'incompleto' || sc.alcance === 'muñón' || sc.alcance === 'reservorio') return '';
      var cm = d(H, 'ileo_cm', ''); // dato medido: sin valor no se escribe la longitud
      var atI = sc.anast || d(H, 'anast_tipo', '');
      var neo = sc.alcance === 'anastomosis' && (atI === 'ileocólica' || atI === 'ileorrectal');
      var lead = 'Se intuba ' + (neo ? 'el neoíleon' : 'el íleon terminal') + (has(cm) ? ', explorando ' + n(cm) + ' cm' : '');
      var cu = S.ileon.filter(function (x) { return x.r.kind === 'cu' && x.sec !== 'ileon'; })[0];
      if (cu) return h.sent(lead, ', con eritema y edema mucoso leve en continuidad con la válvula ileocecal, compatible con ileítis por reflujo (backwash ileitis)');
      if (S.ileon.length && S.ileon.every(function (x) { return x.r.kind === 'crohn' && arr(x.r.ne).indexOf('íleon') >= 0; })) return '';
      if (S.ileon.length) return h.sent(lead);
      if (own.length || (ctx && ctx.nHall)) return h.sent(lead, own.length ? ', con mucosa de aspecto normal' + SALVO : '');
      return h.sent(lead, ', con mucosa y vellosidades de aspecto normal');
    },
    conclNormal: function () { return null; }
  });

  // =====================================================================
  // SECCIÓN: Colon
  // =====================================================================
  EndoApp.section({
    id: 'colon', exam: 'colono', order: 20, title: 'Colon',
    locations: COLON_LOCS,
    fields: [],
    text: function (v, h, ctx) {
      var H = hdr(ctx), sc = scope(H, ctx), S = scan(ctx);
      var al = sc.alcance;
      if (al === 'muñón') return '';
      if (al === 'reservorio') return S.focal.colon.length ? '' : h.sent('Sin colon remanente (proctocolectomía total con reservorio ileoanal)');
      var vol = volvulo(ctx);
      if (vol) return S.focal.colon.length || S.col.length || S.colUnknown ? '' : h.sent(vol.dx === 'ogilvie'
        ? 'Se progresa con mínima insuflación a través de colon distendido, con fines de descompresión; no se realiza evaluación completa de la mucosa colónica'
        : 'Se progresa con mínima insuflación hasta el punto de torsión, con fines de descompresión; no se realiza evaluación completa de la mucosa colónica');
      var ostomy = anyF(S.all.colon, 'cb_colostomia');
      var ost = ostomy && S.all.colon.filter(function (f) { return f.fid === 'cb_colostomia'; })[0], ov = (ost && ost.v) || {};
      var via = ostomy ? 'Se introduce el equipo a través de la colostomía' + h.opt(d(ov, 'tipo', ''), ' ') + h.opt(ov.sitio, ' en ') + h.opt(ov.estoma, ', estoma ') + (has(ov.estoma) ? ',' : '') + ' y se progresa' : 'Se progresa';
      var focal = S.focal.colon.length > 0 || !!(ctx && ctx.nHall); // nHall: el hallazgo viene en el texto libre
      var low = bostonLow(H, ctx);
      var s1, s2 = '', s3 = '';
      var region;
      // lesión infranqueable en el recto: no se entró al colon (no describir mucosa que no se vio; COLON-1)
      if (al === 'incompleto' && /^recto/.test(sc.hasta || '') && !focal) return h.sent('No se logra progresar al colon', sc.derived ? ': ' + sc.motivo.replace(/^(\S+)/, function (m) { return 'una ' + m; }) + ' en el recto impide el paso del equipo' : '');
      if (al === 'incompleto') {
        s1 = h.sent(via + (sc.hasta ? ' hasta ' + art(sc.hasta) : has(H.insercion) && H.insercion <= 60 ? ' hasta los ' + n(H.insercion) + ' cm del margen anal' : ''), sc.derived ? ', donde una ' + sc.motivo + ' impide el paso del equipo, sin lograr intubación cecal' : ', sin lograr intubación cecal' + h.opt(sc.motivo, ', por '));
        region = 'de los segmentos explorados';
      } else if (al === 'anastomosis') {
        var at = sc.anast || d(H, 'anast_tipo', '');
        if (at === 'ileorrectal' && !focal && !S.col.length) return ''; // colectomía total: no hay colon que describir (la anastomosis va en Recto)
        s1 = h.sent(via + ' hasta la anastomosis' + h.opt(at, ' '));
        region = 'del colon remanente';
      } else {
        s1 = H.alcance === '' ? (ostomy ? h.sent(via + ' a través del colon') : '') : h.sent(via + ' hasta ciego, identificando válvula ileocecal y orificio apendicular');
        region = 'colónica';
      }
      if (low) s2 = h.sent('La preparación inadecuada limita la evaluación de la mucosa' + (low.segs.length ? ', especialmente en ' + segs(low.segs) : '') + ', con restos fecales que no se logran aspirar completamente');
      var pv = ', con patrón vascular conservado';
      if (S.colUnknown) s3 = '';
      else if (S.col.length) {
        var normal = al === 'ciego' ? SEG5.filter(function (s) { return S.col.indexOf(s) < 0; }) : [];
        s3 = normal.length ? h.sent('Mucosa de ' + segs(normal) + ' de aspecto normal' + pv) : '';
      } else if (low) s3 = focal ? h.sent('En la mucosa evaluable se identifica lo que se describe a continuación') : h.sent('En la mucosa evaluable no se observan lesiones');
      else if (focal) s3 = h.sent('Mucosa ' + region + ' de aspecto normal' + pv + SALVO);
      else if (al === 'ciego' && ostomy) s3 = h.sent('Mucosa del colon remanente, desde el estoma hasta el ciego, de aspecto normal' + pv);
      else if (al === 'ciego' && S.all.recto.concat(S.all.colon).some(function (f) { return f.fid === 'cb_anastomosis'; })) s3 = h.sent('Mucosa del colon remanente de aspecto normal' + pv);
      else if (al === 'ciego') s3 = h.sent('Mucosa de ciego, colon ascendente, transverso, descendente y sigmoides de aspecto normal' + pv);
      else s3 = h.sent('Mucosa ' + region + ' de aspecto normal' + pv);
      // descripción normal: cerrar explícitamente sin lesiones (Lucho, v1.2.36)
      if (!S.colUnknown && !S.col.length && !low && !focal) s3 = h.join(s3, h.sent('No se observan lesiones'));
      return h.join(s1, s2, s3);
    },
    conclNormal: function (v, h, ctx) {
      var H = hdr(ctx), sc = scope(H, ctx);
      if (sc.alcance === 'muñón') return 'Muñón rectal de aspecto normal';
      if (sc.alcance === 'reservorio' || volvulo(ctx)) return null;
      if (bostonLow(H, ctx)) return 'Sin lesiones en la mucosa evaluable';
      if (sc.alcance === 'incompleto') return 'Sin hallazgos patológicos en los segmentos explorados';
      return 'Colonoscopia sin hallazgos patológicos';
    }
  });

  // =====================================================================
  // SECCIÓN: Recto y canal anal
  // =====================================================================
  EndoApp.section({
    id: 'recto', exam: 'colono', order: 30, title: 'Recto y canal anal',
    locations: RECTO_LOCS,
    fields: [],
    text: function (v, h, ctx) {
      var H = hdr(ctx), sc = scope(H, ctx), S = scan(ctx);
      var own = S.all.recto;
      if (sc.alcance === 'reservorio' || own.some(function (f) { return SELF_DESC[f.fid]; })) return '';
      if (sc.alcance === 'muñón') return h.sent('Muñón rectal de mucosa de aspecto normal' + (own.length ? SALVO : ', hasta su fondo ciego'));
      var retro = d(H, 'retro', H.retro === '' ? '' : 'Sí');
      var ownDiffuse = own.some(function (f) { return DIFFUSE[f.fid]; });
      var ext = S.recto.filter(function (x) { return x.sec !== 'recto'; });
      var focal = S.focal.recto.length > 0 || !!(ctx && ctx.nHall);
      var retroF = own.some(function (f) { return RETRO_F[f.fid]; });
      var s1 = '', s2 = '';
      if (ownDiffuse) s1 = '';
      else if (ext.length) {
        var e = ext[0].r;
        if (e.kind === 'cu' && !e.active) s1 = h.sent('Mucosa rectal sin actividad inflamatoria, con patrón vascular conservado');
        else if (e.kind === 'crohn' && arr(e.ne).indexOf('recto') >= 0) s1 = h.sent('Recto no explorado, según lo descrito');
        else if (e.kind === 'crohn') s1 = h.sent('Recto comprometido por la enfermedad de Crohn, según lo descrito');
        else s1 = h.sent('Recto comprometido en continuidad por el proceso inflamatorio descrito');
      } else if (focal) s1 = h.sent('Mucosa rectal de aspecto normal' + (retro !== 'Sí' || (sc.derived && /^recto/.test(sc.hasta || '')) ? '' : ' en visión frontal y en retrovisión') + SALVO);
      else s1 = h.sent('Mucosa rectal de aspecto normal, con patrón vascular conservado');
      if (volvulo(ctx)) s2 = '';
      else if (retro === 'No') s2 = h.sent('No se realiza retrovisión rectal');
      else if (!retro) s2 = '';
      else if (retroF || ownDiffuse || focal) s2 = '';
      else if (ext.length && ext[0].r.kind === 'crohn' && arr(ext[0].r.ne).indexOf('recto') >= 0) s2 = '';
      else s2 = h.sent(ext.length ? 'Retrovisión rectal sin otros hallazgos' : 'Retrovisión rectal sin hallazgos');
      return h.join(s1, s2);
    },
    conclNormal: function () { return null; }
  });

  // =====================================================================
  // HALLAZGOS
  // =====================================================================
  var G_ANO = 'Patología anorrectal';
  var G_COL = 'Colon: otros hallazgos';
  var G_POST = 'Postquirúrgico';
  var G_INF = 'Colitis (no EII)';
  var G_SUB = 'Subepiteliales benignas';

  // ---- Enfermedad diverticular ----
  EndoApp.finding({
    id: 'cb_diverticulos', label: 'Enfermedad diverticular', group: G_COL, where: ['colon'],
    keywords: 'diverticulos diverticulosis divertículo dica scad sigmoides',
    fields: [
      { id: 'locs', label: 'Segmentos', type: 'locs', default: ['colon sigmoides'] },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'escasos', options: [
        { v: 'escasos', label: 'Escasos', hint: 'Pocos divertículos aislados (≤ 15 por segmento)' },
        { v: 'moderada cantidad de', label: 'Moderados' },
        { v: 'abundantes', label: 'Abundantes', hint: '> 15 por segmento' }
      ] },
      { id: 'bocas', label: 'Bocas amplias', type: 'bool', default: false },
      { id: 'inflam', label: 'Signos inflamatorios', type: 'multi', nulo: /inflam|diverticulitis|eritem|edema|complic/, default: [], options: [
        { v: 'eritema peridiverticular', label: 'Eritema peridiverticular' },
        { v: 'edema', label: 'Edema' },
        { v: 'erosiones', label: 'Erosiones' },
        { v: 'pus en bocas diverticulares', label: 'Pus' },
        { v: 'colitis segmentaria asociada a diverticulosis (SCAD)', label: 'SCAD', hint: 'Colitis segmentaria asociada a divertículos, respeta recto' }
      ] },
      { id: 'compl', label: 'Otros', type: 'multi', default: [], options: [
        { v: 'rigidez parietal', label: 'Rigidez parietal' },
        { v: 'estrechamiento luminal', label: 'Estrechamiento luminal' },
        { v: 'fecalitos', label: 'Fecalitos' },
        { v: 'pólipos inflamatorios', label: 'Pólipos inflamatorios' }
      ] },
      { id: 'dica', label: 'DICA', type: 'chips', default: '', options: [
        { v: 'DICA 1', label: 'DICA 1', hint: '1-3 pts: diverticulosis/enfermedad diverticular sin inflamación ni complicaciones' },
        { v: 'DICA 2', label: 'DICA 2', hint: '4-7 pts: con signos inflamatorios (edema/hiperemia, erosiones, SCAD)' },
        { v: 'DICA 3', label: 'DICA 3', hint: '> 7 pts: complicada (rigidez, estenosis, pus o sangrado)' }
      ] }
    ],
    text: function (v, h) {
      var inf = arr(v.inflam), co = arr(v.compl);
      var cant = d(v, 'cant', '');
      return h.join(
        h.sent(enLocs(v.locs), /cantidad/.test(cant) ? 'se observa' : 'se observan', cant ? cant + ' divertículos' : 'divertículos', v.bocas ? 'de bocas amplias' : '',
          inf.length ? ', con ' + h.list(inf) : v.inflam === null ? '' : ', sin signos inflamatorios'),
        co.length ? h.sent('Se aprecia además', h.list(co)) : '',
        has(v.dica) ? h.sent('Clasificación', v.dica) : ''
      );
    },
    concl: function (v, h) {
      var inf = arr(v.inflam);
      var cx = arr(v.compl).filter(function (x) { return x === 'estrechamiento luminal' || x === 'rigidez parietal'; });
      var base = inf.length || cx.length ? 'Enfermedad diverticular' : 'Diverticulosis';
      return [base + (has(v.locs) ? ' de ' + segs(v.locs) : ' colónica'), [inf.length ? 'signos inflamatorios' : ''].concat(cx).filter(has).length ? 'con ' + h.list([inf.length ? 'signos inflamatorios' : ''].concat(cx).filter(has)) : '', h.opt(v.dica, '(', ')')].filter(has).join(' ');
    }
  });

  // ---- Hemorroides internas ----
  EndoApp.finding({
    id: 'cb_hemorroides_int', label: 'Hemorroides internas', group: G_ANO, where: ['recto'],
    keywords: 'hemorroides internas goligher paquetes hemorroidales retrovision',
    fields: [
      { id: 'grado', label: 'Goligher', type: 'chips', default: 'I', options: [
        { v: 'I', label: 'I', hint: 'Protruyen al lumen, sin prolapso' },
        { v: 'II', label: 'II', hint: 'Prolapsan con el pujo y se reducen espontáneamente' },
        { v: 'III', label: 'III', hint: 'Prolapsan y requieren reducción manual' },
        { v: 'IV', label: 'IV', hint: 'Prolapso permanente, irreductible' }
      ] },
      { id: 'tam', label: 'Tamaño', type: 'chips', default: 'pequeñas', options: ['pequeñas', 'medianas', 'grandes'] },
      { id: 'asp', label: 'Aspecto', type: 'multi', default: [], options: ['congestivas', 'con puntos rojos', 'con erosiones superficiales', 'trombosadas'] }
    ],
    text: function (v, h, ctx) {
      var noRetro = !!(ctx && ctx.header && ctx.header.retro === 'No');
      return h.sent((noRetro ? 'En el canal anal se observan' : 'En retrovisión se observan') + ' hemorroides internas', d(v, 'tam', ''), arr(v.asp).length ? (has(v.tam) ? ', ' : '') + h.list(arr(v.asp)) : '', has(v.grado) ? ', Goligher ' + v.grado : '');
    },
    concl: function (v) { return 'Hemorroides internas' + (has(v.grado) ? ' Goligher ' + v.grado : ''); }
  });

  // ---- Hemorroides externas ----
  EndoApp.finding({
    id: 'cb_hemorroides_ext', label: 'Hemorroides externas', group: G_ANO, where: ['recto'],
    keywords: 'hemorroides externas trombosis perianal',
    fields: [
      { id: 'trombo', label: 'Trombosada', type: 'bool', default: false },
      { id: 'pos', label: 'Posición', type: 'text', placeholder: 'ej. 3 h y 7 h (posición ginecológica)' }
    ],
    text: function (v, h) {
      return h.sent('En la inspección anal se observan hemorroides externas', h.opt(v.pos, 'en '), v.trombo ? ', con trombosis' : '');
    },
    concl: function (v) { return v.trombo ? 'Hemorroide externa trombosada' : 'Hemorroides externas'; }
  });

  // ---- Fisura anal ----
  EndoApp.finding({
    id: 'cb_fisura', label: 'Fisura anal', group: G_ANO, where: ['recto'],
    keywords: 'fisura anal comisura posterior',
    fields: [
      { id: 'pos', label: 'Ubicación', type: 'chips', default: 'línea media posterior', options: [
        { v: 'línea media posterior', label: 'Posterior (6 h)' },
        { v: 'línea media anterior', label: 'Anterior (12 h)' },
        { v: 'lateral', label: 'Lateral', hint: 'Ubicación atípica: considerar EII, ITS, TBC o neoplasia' }
      ] },
      { id: 'tipo', label: 'Evolución', type: 'chips', default: 'aguda', options: [
        { v: 'aguda', label: 'Aguda', hint: 'Bordes nítidos, fondo limpio, < 6 semanas' },
        { v: 'crónica', label: 'Crónica', hint: 'Bordes indurados, fibras del esfínter interno visibles, plicoma centinela y/o papila hipertrófica' }
      ] },
      { id: 'centinela', label: 'Plicoma centinela', type: 'bool', default: false }
    ],
    text: function (v, h) {
      return h.sent('En la inspección anal se aprecia fisura anal', d(v, 'tipo', ''), h.opt(v.pos, v.pos === 'lateral' ? 'de ubicación ' : 'en la '), v.centinela ? ', con plicoma centinela' : '');
    },
    concl: function (v) {
      var pos = v.pos === 'línea media posterior' ? 'posterior' : v.pos === 'línea media anterior' ? 'anterior' : (v.pos || '');
      return ['Fisura anal', v.tipo, pos].filter(has).join(' ');
    }
  });

  // ---- Papila anal hipertrófica ----
  EndoApp.finding({
    id: 'cb_papila', label: 'Papila anal hipertrófica', group: G_ANO, where: ['recto'],
    keywords: 'papila anal hipertrofica linea pectinea',
    fields: [{ id: 'size', label: 'Tamaño', type: 'size', default: '' }],
    text: function (v, h) {
      return h.sent('En retrovisión, a nivel de la línea pectínea, se observa papila anal hipertrófica', has(v.size) ? 'de ' + h.mm(v.size) : '', ', de superficie lisa');
    },
    concl: function () { return 'Papila anal hipertrófica'; }
  });

  // ---- Plicomas ----
  EndoApp.finding({
    id: 'cb_plicomas', label: 'Plicomas anales', group: G_ANO, where: ['recto'],
    keywords: 'plicomas skin tags',
    fields: [{ id: 'cant', label: 'Cantidad', type: 'chips', default: 'único', options: ['único', 'múltiples'] }],
    text: function (v, h) {
      return v.cant === 'múltiples' ? h.sent('En la inspección anal se observan plicomas perianales múltiples')
        : h.sent('En la inspección anal se observa plicoma perianal', v.cant === 'único' ? 'único' : '');
    },
    concl: function (v) { return v.cant === 'múltiples' ? 'Plicomas anales' : 'Plicoma anal'; }
  });

  // ---- Condilomas ----
  EndoApp.finding({
    id: 'cb_condilomas', label: 'Condilomas', group: G_ANO, where: ['recto'],
    keywords: 'condilomas acuminados vph verrugas',
    fields: [
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['región perianal'], options: ['región perianal', 'canal anal', 'recto inferior'] },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'múltiples', options: ['aislado', 'múltiples', 'confluentes'] },
      { id: 'size', label: 'El mayor', type: 'size', default: '' }
    ],
    text: function (v, h) {
      var single = v.cant === 'aislado';
      return h.sent(enLocs(v.locs), single ? 'se observa lesión verrucosa aislada' : 'se observan lesiones verrucosas' + h.opt(v.cant === 'confluentes' ? 'confluentes' : '', ' '),
        has(v.size) ? (single ? 'de ' : ', la mayor de ') + h.mm(v.size) : '', ', de aspecto sugerente de condilomas acuminados');
    },
    concl: function (v) { return 'Lesiones sugerentes de condilomas acuminados' + (has(v.locs) ? ' en ' + segs(v.locs) : ''); },
    biopsy: function () { return 'lesión verrucosa anal'; }
  });

  // ---- Melanosis coli ----
  EndoApp.finding({
    id: 'cb_melanosis', label: 'Melanosis coli', group: G_COL, where: ['colon', 'recto'],
    keywords: 'melanosis coli laxantes antraquinonas pigmentacion',
    fields: [
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'difusa', options: [
        { v: 'difusa', label: 'Difusa' },
        { v: 'colon derecho', label: 'Colon derecho' },
        { v: 'colon izquierdo y recto', label: 'Colon izquierdo y recto' }
      ] },
      { id: 'int', label: 'Intensidad', type: 'chips', default: 'moderada', options: ['leve', 'moderada', 'intensa'] }
    ],
    text: function (v, h) {
      var ext = v.ext === 'difusa' ? 'en forma difusa' : h.opt(v.ext, 'en ');
      return h.sent('Se aprecia pigmentación parda', h.opt(v.int, '', ''), 'de la mucosa', ext, ', con patrón reticulado, compatible con melanosis coli');
    },
    concl: function () { return 'Melanosis coli'; }
  });

  // ---- Lipoma ----
  EndoApp.finding({
    id: 'cb_lipoma', label: 'Lipoma', group: G_SUB, where: ['colon', 'ileon', 'recto'], numbered: true,
    keywords: 'lipoma subepitelial cojin pillow amarillo valvula',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'morf', label: 'Morfología', type: 'chips', default: 'sésil', options: ['sésil', 'pediculada'] },
      { id: 'signos', label: 'Signos', type: 'multi', default: ['coloración amarillenta', 'signo del cojín'], options: [
        { v: 'coloración amarillenta', label: 'Amarillento' },
        { v: 'signo del cojín', label: 'Signo del cojín', hint: 'Pillow sign: se deprime al presionar con la pinza' },
        { v: 'signo de la tienda', label: 'Signo de la tienda', hint: 'Tenting: la mucosa se levanta fácilmente con la pinza' },
        { v: 'signo de la grasa desnuda', label: 'Grasa desnuda', hint: 'Naked fat sign: sale grasa tras biopsias repetidas' }
      ] }
    ],
    text: function (v, h) {
      var sg = arr(v.signos);
      var col = sg.indexOf('coloración amarillenta') >= 0 ? ', de coloración amarillenta y superficie lisa' : ', de superficie lisa';
      var otros = sg.filter(function (x) { return x !== 'coloración amarillenta'; });
      return h.sent(enLoc(v.loc), 'se observa lesión subepitelial', d(v, 'morf', ''), h.tag(v), has(v.size) ? 'de ' + h.mm(v.size) : '', col,
        otros.length ? ', con ' + h.list(otros) + ' positivo' + (otros.length > 1 ? 's' : '') : '', ', de aspecto lipomatoso');
    },
    concl: function (v, h) {
      return ['Lesión subepitelial de aspecto lipomatoso', has(v.size) ? 'de ' + h.mm(v.size) : '', enLoc(v.loc), h.tag(v)].filter(has).join(' ');
    }
  });

  // ---- Linfangioma ----
  EndoApp.finding({
    id: 'cb_linfangioma', label: 'Linfangioma', group: G_SUB, where: ['colon', 'recto'], numbered: true,
    keywords: 'linfangioma quistico subepitelial translucido',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' }
    ],
    text: function (v, h) {
      return h.sent(enLoc(v.loc), 'se observa lesión subepitelial', h.tag(v), has(v.size) ? 'de ' + h.mm(v.size) : '',
        ', translúcida, blanda y compresible, de superficie lisa, sugerente de linfangioma quístico');
    },
    concl: function (v, h) { return ['Lesión subepitelial sugerente de linfangioma', enLoc(v.loc), h.tag(v)].filter(has).join(' '); }
  });

  // ---- Colitis isquémica ----
  var ISQ_GRAV = { leve: 'leve', moderada: 'moderada', grave: 'grave' };
  function isqGangrena(v) { var sg = arr(v.signos); return sg.indexOf('áreas de necrosis') >= 0 || sg.indexOf('gangrena') >= 0; }
  EndoApp.finding({
    id: 'cb_isquemica', label: 'Colitis isquémica (distribución, gravedad)', group: G_INF, where: ['colon'],
    keywords: 'colitis isquemica isquemia single stripe banda unica hemorragia submucosa necrosis gangrena irci colon derecho cianotica',
    fields: [
      { id: 'locs', label: 'Segmentos', type: 'locs', default: ['colon descendente', 'colon sigmoides'] },
      { id: 'dist', label: 'Distribución', type: 'chips', default: 'segmentaria', options: [
        { v: 'segmentaria', label: 'Segmentaria', hint: 'Compromiso segmentario (habitualmente colon izquierdo); patrón más frecuente' },
        { v: 'derecha', label: 'Colon derecho aislado (IRCI)', hint: 'Isquemia aislada del colon derecho: mayor gravedad y mortalidad; descartar isquemia mesentérica aguda (angio-TC)' },
        { v: 'pancolónica', label: 'Pancolónica', hint: 'Compromiso pancolónico: forma grave' }] },
      { id: 'grav', label: 'Gravedad endoscópica', type: 'chips', default: '', key: true, options: [
        { v: 'leve', label: 'Leve', hint: 'Edema, eritema y petequias' },
        { v: 'moderada', label: 'Moderada', hint: 'Erosiones o úlceras superficiales, hemorragia submucosa' },
        { v: 'grave', label: 'Grave', hint: 'Úlceras profundas, mucosa cianótica o negruzca, necrosis / gangrena' }] },
      { id: 'signos', label: 'Hallazgos', type: 'multi', default: ['edema', 'eritema', 'hemorragia submucosa'], options: [
        { v: 'edema', label: 'Edema' },
        { v: 'eritema', label: 'Eritema' },
        { v: 'petequias', label: 'Petequias' },
        { v: 'hemorragia submucosa', label: 'Hemorragia submucosa', hint: 'Nódulos violáceos/petequias' },
        { v: 'erosiones', label: 'Erosiones' },
        { v: 'úlceras superficiales', label: 'Úlceras superficiales' },
        { v: 'úlceras longitudinales', label: 'Úlceras longitudinales' },
        { v: 'úlceras profundas', label: 'Úlceras profundas' },
        { v: 'signo de la banda única', label: 'Single-stripe sign', hint: 'Úlcera/eritema lineal único a lo largo del eje del colon' },
        { v: 'mucosa cianótica', label: 'Mucosa cianótica' },
        { v: 'áreas de necrosis', label: 'Necrosis', hint: 'Mucosa gris-negruzca: isquemia grave, evaluar cirugía' },
        { v: 'gangrena', label: 'Gangrena', hint: 'Mucosa negruzca, sin vitalidad: sugiere compromiso transmural' }
      ] },
      { id: 'ext', label: 'Extensión', type: 'num', unit: 'cm', min: 1, max: 100 },
      { id: 'limite', label: 'Límite neto con mucosa sana', type: 'bool', default: true },
      { id: 'recto_resp', label: 'Recto respetado', type: 'bool', nulo: /recto (?:esta |se ve |de aspecto )?(?:respetado|normal|indemne|conservado|sin (?:lesion|compromiso|alterac))|respeta(?:ndo)? (?:el )?recto|sin compromiso (?:del? )?rect/, nuloNo: /(?:compromet\w*|compromiso) (?:de |del |el )?rect|recto comprometido|rectocolitis/, default: true }
    ],
    text: function (v, h) {
      var sg = arr(v.signos).map(function (x) { return x === 'signo de la banda única' ? 'signo de la banda única (single stripe)' : x; });
      var patron = v.dist === 'pancolónica' ? 'compromiso mucoso extenso, de distribución pancolónica' : v.dist === 'derecha' ? 'compromiso mucoso segmentario limitado al colon derecho' : 'compromiso mucoso segmentario';
      var g = ISQ_GRAV[v.grav];
      var cierre = 'Hallazgos compatibles con colitis isquémica' + (g ? ' ' + g : '') +
        (v.dist === 'derecha' ? ', con compromiso aislado del colon derecho (IRCI), de peor pronóstico' : v.dist === 'pancolónica' ? ', de compromiso pancolónico' : '');
      return h.join(
        h.sent(v.dist === 'pancolónica' ? 'En todo el colon explorado' : enLocs(v.locs), 'se observa', patron, has(v.ext) ? 'de aproximadamente ' + h.cm(v.ext) + ' de extensión' : '',
          sg.length ? ', caracterizado por ' + h.list(sg) : '', v.limite ? ', con transición nítida a mucosa sana' : ''),
        v.recto_resp ? h.sent('Recto respetado') : '',
        h.sent(cierre),
        isqGangrena(v) ? h.sent('Los signos de necrosis sugieren isquemia transmural; se sugiere evaluación quirúrgica urgente') : ''
      );
    },
    concl: function (v) {
      var g = ISQ_GRAV[v.grav];
      var t = 'Hallazgos compatibles con colitis isquémica' + (g ? ' ' + g : '') + (v.dist === 'pancolónica' ? ' pancolónica' : has(v.locs) ? ' de ' + segs(v.locs) : '') +
        (v.dist === 'derecha' ? ' (compromiso aislado del colon derecho)' : '');
      return t + (isqGangrena(v) ? '; SE SUGIERE EVALUACIÓN QUIRÚRGICA URGENTE' : '');
    },
    biopsy: function (v) { return 'colitis' + (has(v.locs) ? ' de ' + segs(v.locs) : ''); }
  });

  // ---- Colitis inespecífica / infecciosa ----
  EndoApp.finding({
    id: 'cb_colitis', label: 'Colitis inespecífica / infecciosa', group: G_INF, where: ['colon', 'recto'],
    keywords: 'colitis infecciosa inespecifica pseudomembranas clostridium difficile',
    fields: [
      { id: 'locs', label: 'Segmentos', type: 'locs', default: [] },
      { id: 'dist', label: 'Distribución', type: 'chips', default: 'parcheada', options: ['parcheada', 'segmentaria', 'continua', 'difusa'] },
      { id: 'signos', label: 'Hallazgos', type: 'multi', default: ['eritema', 'edema'], options: [
        { v: 'eritema', label: 'Eritema' },
        { v: 'edema', label: 'Edema' },
        { v: 'pérdida del patrón vascular', label: 'Pérdida patrón vascular' },
        { v: 'erosiones', label: 'Erosiones' },
        { v: 'úlceras superficiales', label: 'Úlceras superficiales' },
        { v: 'exudado mucopurulento', label: 'Exudado' },
        { v: 'pseudomembranas', label: 'Pseudomembranas', hint: 'Placas blanco-amarillentas adherentes de 2-10 mm: sugiere C. difficile' }
      ] },
      { id: 'interp', label: 'Impresión', type: 'chips', default: 'inespecífica', options: [
        { v: 'inespecífica', label: 'Inespecífica' },
        { v: 'infecciosa', label: 'Sugerente de infecciosa' }
      ] }
    ],
    text: function (v, h, ctx) {
      var sg = arr(v.signos);
      var pm = sg.indexOf('pseudomembranas') >= 0;
      var donde = has(v.locs) ? enLocs(v.locs) : (ctx && ctx.section === 'recto' ? 'en el recto' : 'en los segmentos explorados');
      var cierre = pm ? 'Hallazgos sugerentes de colitis pseudomembranosa (Clostridioides difficile)'
        : v.interp === 'infecciosa' ? 'Hallazgos sugerentes de colitis de probable etiología infecciosa' : 'Hallazgos compatibles con colitis inespecífica';
      return h.join(h.sent(donde, 'se observa compromiso mucoso de distribución', d(v, 'dist', 'parcheada'), sg.length ? ', con ' + h.list(sg) : ''), h.sent(cierre));
    },
    concl: function (v) {
      var pm = arr(v.signos).indexOf('pseudomembranas') >= 0;
      var loc = has(v.locs) ? ' de ' + segs(v.locs) : '';
      if (pm) return 'Colitis pseudomembranosa' + loc + ', sugerente de C. difficile';
      return (v.interp === 'infecciosa' ? 'Colitis de probable etiología infecciosa' : 'Colitis inespecífica') + loc;
    },
    biopsy: function (v) { return 'colitis' + (has(v.locs) ? ' de ' + segs(v.locs) : ''); }
  });

  // ---- Sospecha de colitis microscópica ----
  EndoApp.finding({
    id: 'cb_microscopica', label: 'Sospecha de colitis microscópica', group: G_INF, where: ['colon'],
    keywords: 'colitis microscopica colagena linfocitica biopsias escalonadas diarrea cronica',
    fields: [
      { id: 'sutil', label: 'Hallazgos sutiles', type: 'multi', default: [], options: [
        { v: 'eritema leve', label: 'Eritema leve' },
        { v: 'edema', label: 'Edema' },
        { v: 'disminución del patrón vascular', label: 'Patrón vascular disminuido' },
        { v: 'cicatrices lineales', label: 'Cicatrices lineales', hint: 'Mucosal tears: descritas en colitis colágena' }
      ] },
      { id: 'bx', label: 'Biopsias escalonadas', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var sg = arr(v.sutil);
      return h.join(
        sg.length ? h.sent('Se aprecia', h.list(sg), 'de la mucosa colónica, sin otras alteraciones') : h.sent('Mucosa colónica de aspecto endoscópico normal'),
        v.bx ? h.sent('Dado el contexto clínico, se toman biopsias escalonadas de colon derecho y colon izquierdo, en frascos separados, para descartar colitis microscópica') : ''
      );
    },
    concl: function (v) { return v.bx ? 'Biopsias escalonadas para descartar colitis microscópica' : 'Sospecha de colitis microscópica'; },
    biopsy: function () { return 'biopsias escalonadas de colon (colitis microscópica)'; }
  });

  // ---- Proctitis actínica ----
  EndoApp.finding({
    id: 'cb_actinica', label: 'Proctitis actínica (sin sangrado)', group: G_INF, where: ['recto', 'colon'],
    keywords: 'proctitis actinica radiacion rádica telangiectasias vienna',
    fields: [
      { id: 'signos', label: 'Hallazgos', type: 'multi', default: ['telangiectasias', 'palidez mucosa'], options: [
        { v: 'telangiectasias', label: 'Telangiectasias' },
        { v: 'palidez mucosa', label: 'Palidez' },
        { v: 'congestión', label: 'Congestión' },
        { v: 'friabilidad', label: 'Friabilidad' },
        { v: 'úlceras', label: 'Úlceras' },
        { v: 'estenosis', label: 'Estenosis' }
      ] },
      { id: 'tel_ext', label: 'Telangiectasias', type: 'chips', default: 'aisladas', options: ['aisladas', 'múltiples no confluentes', 'múltiples confluentes'], show: function (v) { return arr(v.signos).indexOf('telangiectasias') >= 0; } },
      { id: 'hasta', label: 'Extensión hasta', type: 'num', unit: 'cm del margen anal', min: 1, max: 30 },
      { id: 'vrs', label: 'Vienna (VRS)', type: 'chips', default: '', options: [
        { v: '0', label: '0', hint: 'Congestión focal, sin telangiectasias' },
        { v: '1', label: '1', hint: 'Congestión difusa y/o telangiectasia única' },
        { v: '2', label: '2', hint: 'Telangiectasias múltiples no confluentes' },
        { v: '3', label: '3', hint: 'Telangiectasias múltiples confluentes y/o ulceración < 1 cm²' },
        { v: '4', label: '4', hint: 'Ulceración > 1 cm² y/o estenosis' },
        { v: '5', label: '5', hint: 'Necrosis' }
      ] }
    ],
    text: function (v, h, ctx) {
      var sg = arr(v.signos).map(function (x) { return x === 'telangiectasias' && has(v.tel_ext) ? 'telangiectasias ' + v.tel_ext : x; });
      return h.join(
        h.sent(ctx && ctx.section === 'colon' ? 'En el colon sigmoides distal se observan' : 'En el recto se observan', sg.length ? h.list(sg) : 'cambios mucosos', has(v.hasta) ? ', que se extienden hasta ' + n(v.hasta) + ' cm del margen anal' : '',
          v._tal ? '' : ', sin sangrado activo ni estigmas de sangrado reciente'),
        h.sent('Hallazgos compatibles con proctitis actínica' + (v._tal && !v._cro ? '' : ' crónica'), has(v.vrs) ? '(Vienna Rectoscopy Score ' + v.vrs + ')' : '')
      );
    },
    concl: function (v) { return 'Proctitis actínica' + (v._tal && !v._cro ? '' : ' crónica') + (has(v.vrs) ? ' (VRS ' + v.vrs + ')' : ''); }
  });

  // ---- Úlcera rectal solitaria ----
  EndoApp.finding({
    id: 'cb_ulcera_solitaria', label: 'Úlcera rectal solitaria', group: G_ANO, where: ['recto'],
    keywords: 'ulcera rectal solitaria sindrome srus prolapso',
    fields: [
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm del margen anal', default: 7, min: 1, max: 20 },
      { id: 'pared', label: 'Pared', type: 'chips', default: 'anterior', options: ['anterior', 'posterior', 'lateral derecha', 'lateral izquierda'] },
      { id: 'morf', label: 'Morfología', type: 'chips', default: 'úlcera', options: [
        { v: 'úlcera', label: 'Ulcerada', hint: 'Úlcera superficial de fondo fibrinoso y bordes eritematosos' },
        { v: 'polipoide', label: 'Polipoide', hint: 'Lesión elevada eritematosa, puede simular neoplasia' },
        { v: 'eritematosa', label: 'Eritema plano' }
      ] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' }
    ],
    text: function (v, h) {
      var sz = has(v.size) ? ' de ' + h.mm(v.size) : '';
      var desc = v.morf === 'polipoide' ? 'lesión polipoide eritematosa' + sz : v.morf === 'eritematosa' ? 'área eritematosa plana' + sz : 'úlcera superficial' + sz + ', de fondo fibrinoso y bordes eritematosos';
      return h.join(
        h.sent(sitio('', v.cm, v.pared), 'se observa', desc),
        h.sent('Hallazgo sugerente de síndrome de úlcera rectal solitaria')
      );
    },
    concl: function (v) { return 'Lesión sugerente de síndrome de úlcera rectal solitaria' + (has(v.cm) ? ' a ' + n(v.cm) + ' cm del margen anal' : ''); },
    biopsy: function () { return 'úlcera rectal'; }
  });

  // ---- Estenosis benigna ----
  var EST_ORIG = { diverticular: 'diverticular', 'isquémica': 'isquémico', 'actínica': 'actínico' };
  function estT(t) { return t === 'anastomótica' ? 'estenosis anastomótica' : EST_ORIG[t] ? 'estenosis de probable origen ' + EST_ORIG[t] : 'estenosis de aspecto benigno'; }
  EndoApp.finding({
    id: 'cb_estenosis', label: 'Estenosis benigna', group: G_COL, where: ['colon', 'recto'],
    keywords: 'estenosis benigna anastomotica diverticular paso equipo',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm del margen anal', min: 1, max: 100 },
      { id: 'tipo', label: 'Etiología probable', type: 'chips', default: 'benigna', options: [
        { v: 'benigna', label: 'Benigna' },
        { v: 'anastomótica', label: 'Anastomótica' },
        { v: 'diverticular', label: 'Diverticular' },
        { v: 'isquémica', label: 'Isquémica' },
        { v: 'actínica', label: 'Actínica' }
      ] },
      { id: 'diam', label: 'Diámetro estimado', type: 'size', default: '' },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', default: 'franqueable', options: [
        { v: 'franqueable', label: 'Franqueable' },
        { v: 'franqueable con dificultad', label: 'Con dificultad' },
        { v: 'franqueable con endoscopio de menor calibre', label: 'Equipo menor calibre' },
        { v: 'infranqueable', label: 'Infranqueable' }
      ] },
      { id: 'mucosa', label: 'Mucosa regular', type: 'bool', default: true }
    ],
    text: function (v, h) {
      var t = estT(v.tipo);
      return h.sent(sitio(v.loc, v.cm), 'se observa', t,
        has(v.diam) ? ', de diámetro estimado ' + h.mm(v.diam) : '', v.mucosa ? ', de mucosa regular, sin lesiones sospechosas' : '', h.opt(v.paso, ', '));
    },
    concl: function (v, h) {
      var t = h.cap(estT(v.tipo));
      return [t, enLoc(v.loc), v.paso ? ', ' + v.paso : ''].filter(has).join(' ').replace(' ,', ',');
    },
    biopsy: function (v) { return 'estenosis' + (has(v.loc) ? ' de ' + art(v.loc) : ''); }
  });

  // ---- Anastomosis ----
  // el alcance «hasta la anastomosis X» ya dice cuál es; el tipo de fábrica (colorrectal) no lo contradice si es la única descrita
  function anTipo(v, ctx) {
    var H = hdr(ctx), at = d(H, 'anast_tipo', '');
    if (H.alcance !== 'anastomosis' || !at || v.tipo !== 'colorrectal') return v;
    var n = ['ileon', 'colon', 'recto'].reduce(function (a, k) { return a + findsOf(ctx, k).filter(function (f) { return f.fid === 'cb_anastomosis'; }).length; }, 0);
    return n === 1 ? Object.assign({}, v, { tipo: at }) : v;
  }
  EndoApp.finding({
    id: 'cb_anastomosis', label: 'Anastomosis quirúrgica', group: G_POST, where: ['colon', 'recto', 'ileon'],
    keywords: 'anastomosis ileocolica colorrectal coloanal hemicolectomia grapas postquirurgico',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'colorrectal', options: [
        { v: 'ileocólica', label: 'Ileocólica', hint: 'Post hemicolectomía derecha' },
        { v: 'colocólica', label: 'Colocólica' },
        { v: 'colorrectal', label: 'Colorrectal', hint: 'Post sigmoidectomía / resección anterior' },
        { v: 'coloanal', label: 'Coloanal' },
        { v: 'ileorrectal', label: 'Ileorrectal', hint: 'Post colectomía total' }
      ] },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm del margen anal', default: '', min: 1, max: 150 },
      { id: 'config', label: 'Configuración', type: 'chips', default: '', options: ['término-terminal', 'término-lateral', 'látero-lateral'] },
      { id: 'permeable', label: 'Permeable', type: 'bool', default: true },
      { id: 'asp', label: 'Aspecto', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Normal' },
        { v: 'eritematosa', label: 'Eritematosa' },
        { v: 'con úlcera anastomótica', label: 'Úlcera anastomótica' },
        { v: 'estenótica', label: 'Estenótica' }
      ] },
      { id: 'grapas', label: 'Grapas visibles', type: 'bool', default: false }
    ],
    text: function (v, h, ctx) {
      v = anTipo(v, ctx);
      var asp = v.asp === 'normal' ? 'de aspecto normal' : h.opt(v.asp, '');
      return h.sent(desdeMA(v.cm), 'se identifica anastomosis', d(v, 'tipo', 'quirúrgica'), d(v, 'config', ''),
        v.permeable ? 'permeable' : 'no franqueable', asp ? ', ' + asp : '', v.grapas ? ', con grapas metálicas visibles' : '');
    },
    concl: function (v, h, ctx) {
      v = anTipo(v, ctx);
      var asp = v.asp === 'normal' ? 'de aspecto normal' : (v.asp || '');
      return ['Anastomosis', v.tipo, v.permeable ? 'permeable' : 'no franqueable'].filter(has).join(' ') + (asp ? ', ' + asp : '');
    }
  });

  // ---- Colostomía ----
  EndoApp.finding({
    id: 'cb_colostomia', label: 'Colostomía (examen por ostomía)', group: G_POST, where: ['colon'],
    keywords: 'colostomia estoma ostomia hartmann',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'terminal', options: ['terminal', 'en asa'] },
      { id: 'sitio', label: 'Ubicación', type: 'chips', default: 'flanco izquierdo', options: ['flanco izquierdo', 'flanco derecho', 'hipogastrio', 'epigastrio'] },
      { id: 'estoma', label: 'Estoma', type: 'chips', default: 'de aspecto normal', options: ['de aspecto normal', 'con mucosa eritematosa', 'con estenosis del orificio', 'con sospecha de hernia paraestomal', 'con prolapso'] }
    ],
    text: function (v, h, ctx) {
      var al = d(hdr(ctx), 'alcance', 'ciego');
      if (al !== 'muñón' && al !== 'reservorio' && !volvulo(ctx)) return ''; // la sección Colon ya lo describe al entrar por el estoma
      return h.sent('Estoma de colostomía', d(v, 'tipo', ''), h.opt(v.sitio, 'en '), h.opt(v.estoma, ', '));
    },
    concl: function (v) { return ['Colostomía', v.tipo, h_en(v.sitio)].filter(has).join(' '); }
  });
  function h_en(x) { return has(x) ? 'en ' + x : ''; }

  // ---- Ileostomía ----
  EndoApp.finding({
    id: 'cb_ileostomia', label: 'Ileostomía (examen por ostomía)', group: G_POST, where: ['ileon'],
    keywords: 'ileostomia estoma ostomia',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'terminal', options: ['terminal', 'en asa'] },
      { id: 'cm', label: 'Íleon explorado', type: 'num', unit: 'cm', default: 20, min: 1, max: 80 },
      { id: 'estoma', label: 'Estoma', type: 'chips', default: 'de aspecto normal', options: ['de aspecto normal', 'con mucosa eritematosa', 'con estenosis del orificio', 'con prolapso'] }
    ],
    text: function (v, h) {
      return h.join(
        h.sent('Se explora a través de ileostomía', d(v, 'tipo', ''), h.opt(v.estoma, ', ')),
        h.sent('Íleon de aspecto normal', has(v.cm) ? 'en los ' + n(v.cm) + ' cm explorados' : '', ', con vellosidades conservadas')
      );
    },
    concl: function (v) { return 'Ileostomía' + (has(v.tipo) ? ' ' + v.tipo : '') + (v.estoma && v.estoma !== 'de aspecto normal' ? ', ' + v.estoma : ''); }
  });

  // ---- Muñón rectal (Hartmann) ----
  EndoApp.finding({
    id: 'cb_hartmann', label: 'Muñón rectal (Hartmann)', group: G_POST, where: ['recto'],
    keywords: 'hartmann muñon rectal colitis exclusion derivacion reconstitucion transito',
    fields: [
      { id: 'cm', label: 'Longitud del muñón', type: 'num', unit: 'cm', default: '', min: 1, max: 40, placeholder: 'cm', hint: 'Dato medido: vacío = no se escribe' },
      { id: 'asp', label: 'Aspecto', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Normal' },
        { v: 'colitis de exclusión', label: 'Colitis de exclusión', hint: 'Colitis por derivación: eritema, friabilidad, nodularidad, exudado mucoso' }
      ] },
      { id: 'moco', label: 'Restos mucosos', type: 'bool', default: false },
      { id: 'apto', label: 'Apto para reconstitución del tránsito (sin lesiones)', type: 'bool', default: false, hint: 'Agrega a la conclusión que no hay contraindicación endoscópica para reconstituir el tránsito' },
      { id: 'grapas', label: 'Línea de grapas visible', type: 'bool', default: true }
    ],
    text: function (v, h, ctx) {
      var asp = v.asp === 'colitis de exclusión' ? ', con eritema, friabilidad y nodularidad mucosa sugerentes de colitis de exclusión' : ', de mucosa de aspecto normal';
      var S = (ctx && ctx.sections) || {}, osto = ((S.colon && S.colon.findings) || []).some(function (f) { return f && f.fid === 'cb_colostomia'; });
      return h.sent(osto ? 'Luego, por vía anal, se explora muñón rectal' : 'Se explora muñón rectal', has(v.cm) ? 'de aproximadamente ' + h.cm(v.cm) + ' de longitud' : '', asp,
        v.moco ? ', con restos mucosos que se lavan' : '', v.grapas ? '. Fondo ciego con línea de grapas indemne' : '');
    },
    concl: function (v) { return 'Muñón rectal (Hartmann)' + (v.asp === 'colitis de exclusión' ? ' con signos de colitis de exclusión' : ' de aspecto normal') + (v.apto ? '; sin contraindicación endoscópica para la reconstitución del tránsito' : ''); }
  });

  // ---- Reservorio ileal ----
  EndoApp.finding({
    id: 'cb_pouch', label: 'Reservorio ileal (pouch)', group: G_POST, where: ['recto', 'ileon'],
    keywords: 'reservorio ileal pouch j-pouch ipaa proctocolectomia reservoritis',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'J', options: [{ v: 'J', label: 'En J' }, { v: 'S', label: 'En S' }, { v: 'W', label: 'En W' }] },
      { id: 'asp', label: 'Reservorio', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Normal' },
        { v: 'inflamado', label: 'Inflamado', hint: 'Edema, eritema, erosiones/úlceras: sugiere reservoritis (graduar con PDAI)' }
      ] },
      { id: 'cuff', label: 'Manguito rectal (cuff)', type: 'chips', default: 'normal', options: ['normal', 'inflamado'] },
      { id: 'aferente', label: 'Asa aferente', type: 'chips', default: 'normal', options: ['normal', 'inflamada', 'no explorada'] },
      { id: 'anast', label: 'Anastomosis ileoanal', type: 'chips', default: 'permeable', options: ['permeable', 'estenótica'] }
    ],
    text: function (v, h) {
      var t = has(v.tipo) ? 'en ' + v.tipo : '';
      return h.join(
        h.sent('Se explora reservorio ileal', t, v.asp === 'inflamado' ? ', con edema, eritema y erosiones de la mucosa, sugerentes de reservoritis' : ', de mucosa de aspecto normal'),
        h.sent(has(v.anast) ? 'Anastomosis ileoanal ' + v.anast : '', has(v.cuff) ? (has(v.anast) ? ';' : '') + ' manguito rectal ' + (v.cuff === 'normal' ? 'de aspecto normal' : 'inflamado') : ''),
        v.aferente === 'no explorada' ? h.sent('No se explora asa aferente') : has(v.aferente) ? h.sent('Asa aferente', v.aferente === 'normal' ? 'de aspecto normal' : 'inflamada') : ''
      );
    },
    concl: function (v) { return 'Reservorio ileal' + (has(v.tipo) ? ' en ' + v.tipo : '') + (v.asp === 'inflamado' ? ' con signos sugerentes de reservoritis' : ' de aspecto normal'); }
  });

  // ---- Cuerpo extraño ----
  EndoApp.finding({
    id: 'cb_cuerpo_extrano', label: 'Cuerpo extraño', group: G_COL, where: ['colon', 'recto'],
    keywords: 'cuerpo extraño hueso semilla capsula objeto',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'fragmento óseo', options: ['fragmento óseo', 'semillas', 'cápsula endoscópica', 'clip hemostático', 'objeto introducido por vía anal', 'otro'] },
      { id: 'otro', label: 'Describir', type: 'text', show: function (v) { return v.tipo === 'otro'; } },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'lesion', label: 'Lesión mucosa', type: 'bool', nulo: /mucosa|lesion|erosi|ulcer|lacera/, default: false },
      { id: 'extr', label: 'Manejo', type: 'chips', default: 'extraído con pinza', options: ['extraído con pinza', 'extraído con asa', 'extraído con red', 'no se extrae', 'extraído'] }
    ],
    text: function (v, h) {
      var t = v.tipo === 'otro' ? (has(v.otro) ? v.otro : 'cuerpo extraño') : 'cuerpo extraño' + h.opt(v.tipo, ' (', ')');
      var ex = v.extr === 'no se extrae' ? 'No se extrae' : has(v.extr) ? 'Se ' + v.extr.replace('extraído', 'extrae') + (v.extr === 'extraído' ? '' : ', sin incidentes') : '';
      return h.join(
        h.sent(enLoc(v.loc), 'se observa', t, has(v.size) ? 'de ' + h.mm(v.size) : '', v.lesion === null ? '' : v.lesion ? ', con erosión de la mucosa adyacente' : ', sin lesión de la mucosa adyacente'),
        ex ? h.sent(ex) : ''
      );
    },
    concl: function (v) {
      var t = v.tipo === 'otro' ? (has(v.otro) ? v.otro : 'Cuerpo extraño') : 'Cuerpo extraño' + (has(v.tipo) ? ' (' + v.tipo + ')' : '');
      return [t, enLoc(v.loc)].filter(has).join(' ') + (v.extr && v.extr !== 'no se extrae' ? ', ' + v.extr : '');
    }
  });

  // ---- Endometriosis ----
  EndoApp.finding({
    id: 'cb_endometriosis', label: 'Sospecha de endometriosis', group: G_SUB, where: ['recto', 'colon'],
    keywords: 'endometriosis compresion extrinseca rectosigmoides',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm del margen anal', default: 12, min: 1, max: 40 },
      { id: 'pared', label: 'Pared', type: 'chips', default: 'anterior', options: ['anterior', 'posterior', 'lateral'] },
      { id: 'asp', label: 'Aspecto', type: 'chips', default: 'compresión extrínseca', options: [
        { v: 'compresión extrínseca', label: 'Compresión extrínseca' },
        { v: 'lesión subepitelial', label: 'Lesión subepitelial' },
        { v: 'lesión de aspecto violáceo', label: 'Mucosa violácea', hint: 'Implantes azulados/violáceos' }
      ] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' }
    ],
    text: function (v, h) {
      var asp = v.asp === 'compresión extrínseca' ? 'área de compresión extrínseca con fijación parietal' : (v.asp || 'lesión');
      return h.sent(sitio(v.loc, v.cm, v.pared), 'se observa', asp,
        has(v.size) ? 'de ' + h.mm(v.size) : '', v.asp === 'lesión de aspecto violáceo' ? ', sugerente de endometriosis' : ', con mucosa suprayacente indemne, sugerente de endometriosis profunda');
    },
    concl: function (v) { return 'Lesión sugerente de endometriosis' + (has(v.cm) ? ' a ' + n(v.cm) + ' cm del margen anal' : ''); }
  });

  // ---- Neumatosis ----
  EndoApp.finding({
    id: 'cb_neumatosis', label: 'Neumatosis quística', group: G_SUB, where: ['colon'],
    keywords: 'neumatosis quistica intestinal coli gas submucoso',
    fields: [
      { id: 'locs', label: 'Segmentos', type: 'locs', default: ['colon sigmoides'] },
      { id: 'size', label: 'La mayor', type: 'size', default: '' }
    ],
    text: function (v, h) {
      return h.sent(enLocs(v.locs), 'se observan múltiples lesiones subepiteliales redondeadas, agrupadas', has(v.size) ? ', la mayor de ' + h.mm(v.size) : '',
        ', de superficie lisa, blandas, de coloración pálida o azulada, sugerentes de neumatosis quística intestinal');
    },
    concl: function (v) { return 'Neumatosis quística' + (has(v.locs) ? ' de ' + segs(v.locs) : ' colónica'); }
  });

  // ---- Parásitos ----
  EndoApp.finding({
    id: 'cb_parasitos', label: 'Parásitos visibles', group: G_COL, where: ['colon', 'ileon', 'recto'],
    keywords: 'parasitos oxiuros enterobius ascaris trichuris tricocefalo',
    fields: [
      { id: 'tipo', label: 'Parásito', type: 'chips', default: 'oxiuros', options: [
        { v: 'oxiuros', label: 'Oxiuros', hint: 'Enterobius vermicularis: vermes blancos filiformes de 2-13 mm, ciego/recto' },
        { v: 'Ascaris lumbricoides', label: 'Ascaris', hint: 'Verme blanco-rosado de 15-35 cm' },
        { v: 'tricocéfalos', label: 'Tricocéfalos', hint: 'Trichuris trichiura: extremo anterior fino incrustado en mucosa cecal' },
        { v: 'proglótidas de Taenia', label: 'Taenia' }
      ] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'escasos', options: ['un ejemplar', 'escasos', 'abundantes'] },
      { id: 'extr', label: 'Se extrae para estudio', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var esp = { 'oxiuros': 'vermes blanquecinos filiformes móviles, compatibles con oxiuros (Enterobius vermicularis)',
        'Ascaris lumbricoides': 'vermes blanco-rosados de gran tamaño, compatibles con Ascaris lumbricoides',
        'tricocéfalos': 'vermes delgados con extremo anterior inserto en la mucosa, compatibles con tricocéfalos (Trichuris trichiura)',
        'proglótidas de Taenia': 'segmentos aplanados blanquecinos, compatibles con proglótidas de Taenia' }[v.tipo] || 'parásitos visibles';
      var uno = v.cant === 'un ejemplar';
      if (uno) esp = { 'oxiuros': 'un verme blanquecino filiforme móvil, compatible con oxiuro (Enterobius vermicularis)',
        'Ascaris lumbricoides': 'un verme blanco-rosado de gran tamaño, compatible con Ascaris lumbricoides',
        'tricocéfalos': 'un verme delgado con extremo anterior inserto en la mucosa, compatible con tricocéfalo (Trichuris trichiura)',
        'proglótidas de Taenia': 'un segmento aplanado blanquecino, compatible con proglótida de Taenia' }[v.tipo] || 'un parásito visible';
      var c = uno ? '' : v.cant === 'abundantes' ? 'abundantes' : v.cant === 'escasos' ? 'escasos' : '';
      return h.join(h.sent(enLoc(v.loc), v.cant === 'un ejemplar' ? 'se observa' : 'se observan', c, esp), v.extr ? h.sent('Se extrae ejemplar con pinza para estudio parasitológico') : '');
    },
    concl: function (v) { return 'Parasitosis intestinal' + (has(v.tipo) ? ' (' + v.tipo + ')' : ''); }
  });

  // ---- Hiperplasia nodular linfoide ileal ----
  EndoApp.finding({
    id: 'cb_hnl', label: 'Hiperplasia nodular linfoide', group: G_COL, where: ['ileon'],
    keywords: 'hiperplasia nodular linfoide ileon folicular',
    fields: [{ id: 'int', label: 'Intensidad', type: 'chips', default: 'leve', options: ['leve', 'moderada', 'marcada'] }],
    text: function (v, h) {
      return h.sent('En íleon terminal se observan múltiples nódulos de 2-4 mm, de superficie lisa, de distribución', v.int === 'marcada' ? 'difusa' : 'parcheada',
        ', compatibles con hiperplasia nodular linfoide', h.opt(v.int, ''));
    },
    concl: function () { return 'Hiperplasia nodular linfoide ileal'; }
  });
})();

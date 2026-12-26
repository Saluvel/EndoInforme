// Módulo Terapéutica: procedimientos y test (EDA y colonoscopia), indicaciones al alta,
// hallazgos de terapéutica endoscópica no cubiertos por otros módulos y complicaciones.
(function () {
  'use strict';

  // ---------- utilidades locales ----------
  var FEM = /^(unión|segunda|tercera|cuarta|válvula|anastomosis|curvatura|pared|región|incisura|ampolla|cavidad|boca)/i;
  function art(loc) { return FEM.test(String(loc || '')) ? 'la ' : 'el '; }
  function en(loc) { return loc ? 'en ' + art(loc) + loc : ''; }
  function de(loc) { return loc ? (FEM.test(loc) ? 'de la ' : 'del ') + loc : ''; }
  function has(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.filter(has).length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function arr(x) { return Array.isArray(x) ? x.filter(has) : (has(x) ? [x] : []); }
  function pick(opts, val, key) {
    for (var i = 0; i < opts.length; i++) if (opts[i].v === val) return opts[i][key || 'txt'];
    return '';
  }
  function picks(opts, vals, key) { return arr(vals).map(function (x) { return pick(opts, x, key) || x; }).filter(has); }
  function isColo(ctx) { return ctx && (ctx.section === 'col_proc' || ctx.exam === 'colono'); }
  function refPunto(ctx) { return isColo(ctx) ? 'del margen anal' : 'de la arcada dentaria'; }

  var LOC_EDA = ['tercio superior del esófago', 'tercio medio del esófago', 'tercio inferior del esófago',
    'unión esofagogástrica', 'cardias', 'fondo gástrico', 'cuerpo gástrico', 'antro gástrico', 'píloro',
    'bulbo duodenal', 'segunda porción duodenal', 'anastomosis'];
  var LOC_COL = ['íleon terminal', 'ciego', 'colon ascendente', 'ángulo hepático', 'colon transverso',
    'ángulo esplénico', 'colon descendente', 'colon sigmoides', 'unión rectosigmoidea', 'recto', 'anastomosis'];

  // =====================================================================
  // SECCIÓN eda_proc
  // =====================================================================
  var UREASA = [
    { v: 'no', label: 'No realizado' },
    { v: 'pos', label: 'Positivo', hint: 'Viraje de color (amarillo → rosado/fucsia): actividad ureasa, sugiere H. pylori' },
    { v: 'neg', label: 'Negativo', hint: 'Sin viraje de color a la lectura; considerar falso negativo si uso reciente de IBP/antibióticos' },
  ];
  var LACTASA = [
    { v: 'no', label: 'No realizado' },
    { v: 'normal', label: 'Normal', hint: 'Quick-Lactasa: viraje intenso (lactasa normal, normolactasia)' },
    { v: 'leve', label: 'Hipolactasia leve', hint: 'Quick-Lactasa: viraje débil (actividad lactasa disminuida, hipolactasia leve-moderada)' },
    { v: 'severa', label: 'Hipolactasia severa', hint: 'Quick-Lactasa: sin viraje de color (hipolactasia severa / alactasia)' },
  ];

  EndoApp.section({
    id: 'eda_proc', exam: 'eda', order: 60, title: 'Procedimientos',
    kind: 'body',
    locations: LOC_EDA,
    fields: [
      { id: 'ureasa', label: 'Test de ureasa', type: 'chips', options: UREASA, default: 'no', pin: true, qualityIf: function (v) { return (v.ureasa === '' || v.ureasa == null) && Array.isArray(v.ureasa_sitio) && v.ureasa_sitio.length > 0; } },
      { id: 'ureasa_sitio', label: 'Toma (ureasa)', type: 'multi', options: ['antro', 'cuerpo'], default: ['antro', 'cuerpo'], pin: true,
        show: function (v) { return v.ureasa === 'pos' || v.ureasa === 'neg'; } },
      { id: 'lactasa', label: 'Test de lactasa', type: 'chips', options: LACTASA, default: 'no', pin: true,
        hint: 'Test rápido Quick-Lactasa en biopsia de segunda porción duodenal (lectura a los 20 min)' },
      { id: 'tiempo', label: 'Tiempo de examen', type: 'num', unit: 'min', min: 1, max: 240, step: 1 },
    ],
    text: function (v, h) {
      var out = [];
      var u = v.ureasa;
      // test de ureasa: va en su propia línea «TEST DE UREASA: POSITIVO/NEGATIVO» después del cuerpo (core.js build, v1.2.32, Lucho)
      var l = v.lactasa;
      if (l && l !== 'no') {
        var res = { normal: 'normal (sin hipolactasia)', leve: 'compatible con hipolactasia leve', severa: 'compatible con hipolactasia severa' }[l];
        if (res) out.push(h.sent('Se realiza test rápido de lactasa (Quick-Lactasa) en biopsia de segunda porción duodenal, con resultado', res));
      }
      if (h.has(v.tiempo)) out.push(h.sent('Tiempo de examen: ' + h.num(v.tiempo) + ' min'));
      return h.join.apply(null, out);
    },
    concl: function (v) {
      var c = [];
      if (v.ureasa === 'pos') c.push('TEST DE UREASA POSITIVO');
      if (v.lactasa === 'leve') c.push('TEST DE LACTASA COMPATIBLE CON HIPOLACTASIA LEVE');
      if (v.lactasa === 'severa') c.push('TEST DE LACTASA COMPATIBLE CON HIPOLACTASIA SEVERA');
      return c;
    },
    conclNormal: function () { return null; },
  });

  // =====================================================================
  // SECCIÓN col_proc
  // =====================================================================
  EndoApp.section({
    id: 'col_proc', exam: 'colono', order: 60, title: 'Procedimientos',
    kind: 'body',
    locations: LOC_COL,
    fields: [],
    text: function () { return ''; },
    conclNormal: function () { return null; },
  });

  // =====================================================================
  // SECCIÓN alta (footer)
  // =====================================================================
  var ALTA = [
    { v: 'ulcera_ar', label: 'Úlcera alto riesgo tratada (IBP EV 72 h)', hint: 'Forrest Ia-IIb: IBP 80 mg EV en bolo y luego infusión o dosis altas intermitentes por 72 h, régimen cero 6 h, control de Hb (esquema EV y umbral transfusional en la hoja para el médico). Se agrega solo si hay úlcera Forrest Ia-IIb en el informe' },
    { v: 'varices_lig', label: 'Post-ligadura de várices', hint: 'Régimen líquido 24 h; en HDA variceal: ceftriaxona, vasoactivo 2-5 días, betabloqueo/carvedilol; EDA en 2-4 semanas hasta erradicación. Se agrega solo si hay ligadura de várices en el informe' },
    { v: 'liviano', label: 'Régimen liviano 8 h' },
    { v: 'liquido', label: 'Régimen líquido 24 h post-terapia' },
    { v: 'sinresiduo', label: 'Dieta sin residuos' },
    { v: 'sedacion', label: 'Reposo / no conducir 12 h (sedación)' },
    { v: 'urgencia', label: 'Signos de alarma → Urgencias' },
    { v: 'biopsias', label: 'Retirar biopsias en 10 días hábiles' },
    { v: 'ibp', label: 'IBP (dosis)' },
    { v: 'hp', label: 'Erradicación H. pylori según resultado' },
    { v: 'anticoag', label: 'Anticoagulación / antiagregación' },
    { v: 'gep', label: 'Cuidados de gastrostomía' },
    { v: 'control', label: 'Control / próximo examen' },
  ];
  // Indicaciones propias de EDA: no se ofrecen ni se redactan en un examen solo de colonoscopia
  var ALTA_EDA = { ulcera_ar: 1, varices_lig: 1, ibp: 1, hp: 1, gep: 1 };
  function curExam() { try { var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); return (st && st.exam) || ''; } catch (e) { return ''; } }
  var CONTROL = [
    { v: 'auto', label: 'Sugerido', hint: 'Redactado según hallazgos y guías (ESGE, USMSTF, MAPS III)' },
    { v: 'editar', label: 'Editar', hint: 'Escribir el intervalo a mano (reemplaza el sugerido)' },
    '3 meses', '6 meses', '1 año', '3 años', '5 años', '10 años'];
  // TERAP-18 (Lucho): en EDA + colonoscopia, control propio de la colonoscopia; el chip «Control» queda para la EDA
  var CONTROL_COL = [
    { v: '', label: 'Igual', hint: 'El control elegido arriba vale para la EDA y la colonoscopia' },
    { v: 'auto', label: 'Sugerido', hint: 'Colonoscopia según hallazgos y guías; el chip de arriba queda solo para la EDA' },
    '3 meses', '6 meses', '1 año', '3 años', '5 años', '10 años'];

  // ---- análisis del informe para las indicaciones ----
  function examsNow(ctx) {
    try {
      var st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state();
      if (st && st.exam) return st.exam === 'ambos' ? ['eda', 'colono'] : [st.exam];
    } catch (e) { /* sin motor */ }
    return [ctx && ctx.exam === 'colono' ? 'colono' : 'eda'];
  }
  function allFinds(ctx, secs) {
    var S = ctx && ctx.sections, out = [];
    if (!S) return out;
    secs.forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (f) { if (f && f.fid) out.push(f); }); });
    return out;
  }
  var COL_SECS = ['ileon', 'colon', 'recto', 'col_proc'];
  // Hallazgos colónicos sin implicancia en el intervalo de tamizaje
  var NEUTRAL = { cb_diverticulos: 1, cb_hemorroides_int: 1, cb_hemorroides_ext: 1, cb_fisura: 1, cb_papila: 1, cb_plicomas: 1, cb_melanosis: 1, cb_lipoma: 1, cb_hnl: 1, cb_linfangioma: 1 };
  var EII = /^eii_/;
  function colInfo(ctx) {
    var H = (ctx && ctx.values && ctx.values.col_datos) || {};
    var F = allFinds(ctx, COL_SECS);
    var o = { F: F, H: H, recs: [], resected: false, piecemeal: false, unresected: false, neo: false, eii: false, other: false, stenosis: false, les: [], many: false, scar: '' };
    // les: lesiones resecadas para el intervalo provisorio {n, size, ssl, hp, hgd}
    var hgd = function (v) { return v.nice === '3' || v.jnet === '2B' || v.jnet === '3' || v.kudo === 'Vi' || v.kudo === 'Vn'; };
    // lesión no resecada con sospecha de invasión profunda o derivada a cirugía → coloproctología
    var deep = function (v) { return v.nice === '3' || v.jnet === '3' || v.kudo === 'Vn' || /invasi|profund/i.test(String(v.motivo || '')) || v.derivar === 'evaluación quirúrgica'; };
    var inRecto = (ctx && ctx.sections && ctx.sections.recto && ctx.sections.recto.findings) || [];
    // pólipo diminuto (≤ 5 mm) de aspecto hiperplásico en recto-sigmoides: puede dejarse in situ (ESGE 2017/2020)
    var leaveHp = function (f, v) { var sz = Number(v.size) || 0; return (v.nice === '1' || v.jnet === '1') && !v.ssl && sz > 0 && sz <= 5 && (RECTOSIG.test(v.loc || '') || inRecto.indexOf(f) >= 0); };
    var dilPaso = F.some(function (f) { return f.fid === 'tx_dilatacion_col' && (f.v || {}).resultado === 'paso'; });
    F.forEach(function (f) {
      var v = f.v || {};
      if ((f.fid === 'col_subepitelial' || (f.fid === 'eii_displasia' && v.scenic !== 'invisible')) && /^(EMR|ESD|polipectomía)/.test(v.manejo || '')) o.resOtra = true;
      if (f.fid === 'col_neoplasia') { o.neo = true; if (v.esten === 'no pasa' && !dilPaso) o.stenosis = true; }
      else if (f.fid === 'col_polipo') {
        if (v.reseccion === 'no') { if (deep(v)) { o.unresected = true; o.deep = true; } else if (!leaveHp(f, v)) o.unresected = true; }
        else if (has(v.reseccion)) { o.resected = true; if (deep(v)) o.deepRes = true; }
        if (v.reseccion !== 'no' && v.bloque === 'fragmentada' && (Number(v.size) || 0) >= 20) o.piecemeal = o.pmSized = true;
        if (has(v.reseccion) && v.reseccion !== 'no' && v.margen === 'residual') o.residual = true;
        // pieza no recuperada: se asume adenoma (nr)
        if (v.reseccion !== 'no' && has(v.reseccion)) o.les.push({ n: Math.max(1, Number(v.n) || 1), size: Number(v.size) || 0, ssl: !!v.ssl, hp: (v.nice === '1' || v.jnet === '1') && !v.ssl && v.recup !== 'no', hgd: hgd(v), loc: v.loc || '', nr: v.recup === 'no' });
      } else if (f.fid === 'col_polipos_mult') {
        if (v.reseccion === 'no') { var sm = Number(v.smax) || 0; if (!(v.nice === '1' && sm > 0 && sm <= 5 && (inRecto.indexOf(f) >= 0 || (arr(v.locs).length > 0 && arr(v.locs).every(function (x) { return RECTOSIG.test(x); }))))) o.unresected = true; } else if (has(v.reseccion)) { o.resected = true; o.les.push({ n: Math.max(2, Number(v.n) || 2), size: Number(v.smax) || 0, ssl: false, hp: v.nice === '1' && v.recup !== 'no', hgd: false, loc: arr(v.locs).join(' '), nr: v.recup === 'no' }); }
      } else if (f.fid === 'col_poliposis') { o.many = true; if (v.manejo !== 'sin intervención') o.resected = true; }
      else if (f.fid === 'col_lst') {
        if (v.manejo === 'no' || !has(v.manejo)) { o.unresected = true; if (deep(v)) o.deep = true; } else { o.resected = true; if (deep(v)) o.deepRes = true; }
        var frag = v.manejo === 'EMRp' || (v.manejo === 'UEMR' && (v.bloque === 'fragmentada' || (v.bloque !== 'en bloque' && (Number(v.nfrag) || 0) >= 2)));
        if (frag && (!has(v.size) || Number(v.size) >= 20)) { o.piecemeal = true; if (has(v.size)) o.pmSized = true; else o.pmNoSize = true; }
        if (has(v.manejo) && v.manejo !== 'no') o.les.push({ n: 1, size: Number(v.size) || 20, ssl: false, hp: false, hgd: hgd(v) || (v.invasion || []).length > 0, nr: v.recup === 'no' });
      } else if (f.fid === 'col_cicatriz') { if (v.scar === 'con' && v.rec_tto === 'no') o.unresected = true; else o.resected = o.resected || (v.scar === 'con'); o.scar = (o.scar === 'con' || v.scar === 'con') ? 'con' : 'sin'; if (v.biopsias) o.scarBx = true; o.other = true; }
      else if (f.fid === 'cb_estenosis' && v.paso === 'infranqueable' && !dilPaso) { o.stenosis = true; o.other = true; }
      else if (EII.test(f.fid) && !(f.fid === 'eii_ileitis' && v.et !== 'crohn') && !(f.fid === 'eii_cmv' && v.cont !== 'EII' && v.cont !== 'corticorrefractaria')) o.eii = true;
      else if (f.fid === 'eii_cmv') o.other = true;
      else if (f.fid === 'eii_ileitis') o.other = true;
      else if (!NEUTRAL[f.fid] && !(f.fid === 'proc_complicacion' && v.tipo === 'ninguna')) o.other = true;
      // recomendaciones que el hallazgo deja para el pie (def.recPie), igual que en la EDA
      var def = findDef(f.fid), hp = typeof EndoHelpers !== 'undefined' ? EndoHelpers : null;
      if (hp && def && typeof def.recPie === 'function') {
        try { [].concat(def.recPie(Object.assign({}, v, { _tag: f._tag || '' }), hp, ctx) || []).forEach(function (x) { if (has(x)) o.recs.push(x); }); } catch (e) { /* hallazgo sin recomendación */ }
      }
    });
    var bs = [H.bost_d, H.bost_t, H.bost_i];
    var noPrep = H.alcance === 'reservorio' || H.alcance === 'muñón' || F.some(function (f) { return f.fid === 'eii_pouch' || f.fid === 'cb_pouch' || f.fid === 'tx_descompresion'; });
    o.prepBad = !noPrep && bs.every(function (x) { return x !== '' && x != null; }) && (bs.reduce(function (a, x) { return a + Number(x); }, 0) < 6 || bs.some(function (x) { return Number(x) < 2; }));
    o.incomplete = H.alcance === 'incompleto' || o.stenosis;
    // examen incompleto por mala preparación: conclusión y recomendación dicen lo mismo (repetir con preparación intensificada)
    if (H.alcance === 'incompleto' && H.motivo === 'preparación inadecuada') o.prepBad = true;
    o.indic = arr(H.indic);
    return o;
  }
  // n.º de frascos con sitio que pertenecen a la EDA (mismo criterio que frEx de core.js)
  var EDA_FR = /sydney|esof|gastr|estomag|antro|cuerpo|fondo|cardias|incisura|angul|bulb|duoden|papila|pilor|barrett|seattle|celiac|ureasa/i;
  var COL_FR = /colon|recto|rectal|ileon|íleon|ileal|ciego|sigm|ascend|descend|transvers|anal|anastomosis ileo|reservorio|pouch|escalonad|ángulo (hepático|esplénico)|angulo (hepatico|esplenico)/i;
  function edaFrascos(ctx, fallback) {
    var st = null; try { st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); } catch (e) { st = null; }
    if (!st || !Array.isArray(st.frascos)) return fallback;
    if (st.bxOn === false) return 0;
    var S = (ctx && ctx.sections) || st.sections || {}, secOf = {};
    Object.keys(S).forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (fi) { if (fi && fi.uid) secOf[fi.uid] = k; }); });
    return st.frascos.filter(function (f) {
      if (!f || !has(f.sitio)) return false;
      if (f.src) { var k = secOf[String(f.src).split('#')[0]]; if (k) return EDA_SECS.indexOf(k) >= 0; }
      if (f.ex === 'eda' || f.ex === 'colono') return f.ex === 'eda';
      var t = String(f.sitio);
      return !(COL_FR.test(t) && !EDA_FR.test(t));
    }).length;
  }
  function colControl(ci) {
    var r0 = colControl0(ci), C = (patSum() || {}).col, add = [];
    // carcinoma en la histología: va primero, sea cual sea la otra condición que defina el control
    if (C && C.items.some(function (x) { return x.cls === 'ca'; }) && !/estudio de etapificación/.test(r0)) r0 = colHx(ci, C) + (r0 && r0 !== 'Control con médico tratante.' ? ' ' + r0 : '');
    // una condición no tapa a las demás
    if (!ci.neo && !ci.deep) {
      if (ci.unresected && ci.piecemeal && !/sitio de resección/.test(r0)) add.push('Control endoscópico del sitio de resección fragmentada (piecemeal) ≥ 20 mm en 6 meses (ESGE 2020 / USMSTF 2020).');
      if (ci.eii && !/enfermedad inflamatoria intestinal/.test(r0)) add.push('Control con equipo tratante de enfermedad inflamatoria intestinal.');
      if (ci.incomplete && ci.resected && ci.les.length && !/histol/.test(r0)) add.push('El intervalo posterior se definirá según la histología de lo resecado.');
      if (add.length) r0 = [r0].concat(add).join(' ');
    }
    if (C && C.items.length && ci.scar === 'con') r0 = r0.replace(' (recurrencia tratada en cicatriz), ajustar según histología', ' (recurrencia tratada en cicatriz)');
    return ci.pmNoSize && !ci.pmSized && r0 ? r0.replace(/ \(piecemeal\) ≥ 20 mm/g, ' (piecemeal)') : r0;
  }
  var CCR_PROT = 'Próxima colonoscopia de vigilancia post-resección de cáncer colorrectal según protocolo: al año de la cirugía, luego 3 años después de ese control y luego cada 5 años (USMSTF 2016 / ESGE-ESCP 2019).';
  // Lucho (25-12-2026): poscáncer con adenomas, manda el plazo que ocurra antes. El calendario poscáncer nunca pasa de 5 años:
  // un intervalo por pólipos de 5 a 10 o de 7 a 10 años no lo alarga; uno de 1, 3 o 3 a 5 años puede acortarlo.
  function conCa(t) {
    var chico = ' Los pólipos pequeños resecados no alargan ese plazo.', m = /colonoscopia en [57] a 10 años \(([^;]*); USMSTF 2020\)/.exec(t);
    if (m) return t.slice(0, m.index) + m[1] + '. ' + CCR_PROT + chico + (/ Si alguna lesión midió/.test(t) ? ' Si alguna lesión midió ≥ 10 mm, el control es en 3 años como máximo.' : '');
    if (/en [57] a 10 años/.test(t)) return CCR_PROT.replace(/\.$/, '; ajustar según histología.') + chico;
    if (/coloproctología/.test(t)) return t;
    return t.replace(/; según ESGE 2020, sin vigilancia: retorno[^.]*\./, '.').replace(' o retorno a tamizaje (ESGE 2020)', '') + ' Por el antecedente de cáncer colorrectal resecado, rige el plazo que ocurra antes: este o el del calendario poscáncer (al año de la cirugía, luego 3 años después de ese control y luego cada 5 años; USMSTF 2016 / ESGE-ESCP 2019).';
  }
  function colControl0(ci) {
    if (ci.neo) return 'Evaluación por equipo de coloproctología con resultado de biopsias y estudio de etapificación.';
    if (ci.deep) return 'Evaluación por equipo de coloproctología para definir manejo de la lesión con sospecha de invasión submucosa profunda (biopsias dirigidas o resección quirúrgica) y estudio de etapificación.';
    var deepResTxt = 'Conducta según histología pendiente: si se confirma carcinoma con invasión submucosa (pT1), evaluación por equipo de coloproctología según criterios histológicos de riesgo; control endoscópico del sitio de resección en 3 a 6 meses.';
    // lo que no debe perderse cuando la preparación inadecuada o el examen incompleto definen el control
    var RESID = 'Resección incompleta (tejido residual no tratado): control endoscópico del sitio con resección del residual en 3 a 6 meses (ESGE 2020 / USMSTF 2020); intervalo posterior según histología.';
    var tail = (ci.residual ? ' ' + RESID : '') + (ci.unresected ? ' Derivación para resección endoscópica de la lesión no resecada, según lo descrito.' : '') + (ci.many ? ' Derivación a asesoría genética (más de 10 pólipos o poliposis; USMSTF 2020 / ESGE 2020).' : '');
    if (ci.prepBad && ci.piecemeal) return 'Repetir colonoscopia con preparación intensificada en 6 meses, junto con el control del sitio de resección fragmentada (piecemeal) ≥ 20 mm (ESGE 2020: 3 a 6 meses; USMSTF 2020: 6 meses); el intervalo posterior se definirá según el resultado histológico.' + tail;
    if (ci.prepBad) return 'Repetir colonoscopia con preparación intensificada, idealmente en un plazo no mayor a 1 año' + (ci.resected ? '; el intervalo posterior se definirá según el resultado histológico.' : '.') + tail;
    if (ci.incomplete) return (ci.stenosis ? 'Completar estudio del colon proximal con colonografía por TC.' : 'Completar estudio del colon con colonografía por TC o nueva colonoscopia.') + (ci.piecemeal ? ' Control endoscópico del sitio de resección fragmentada (piecemeal) ≥ 20 mm en 6 meses (ESGE 2020 / USMSTF 2020).' : '') + tail;
    if (ci.unresected) return 'Derivación para resección endoscópica de la lesión no resecada, según lo descrito.' + (ci.residual ? ' ' + RESID : '');
    if (ci.residual) return RESID;
    if (ci.piecemeal) return 'Control endoscópico del sitio de resección en 6 meses por resección fragmentada (piecemeal) ≥ 20 mm (ESGE 2020: 3 a 6 meses; USMSTF 2020: 6 meses); si no hay recurrencia, nueva colonoscopia al año del control (ESGE 2020 / USMSTF 2020). Intervalo posterior según histología' + ((patSum() || {}).col ? '.' : ' pendiente.');
    if (ci.many) return 'Próxima colonoscopia (provisorio, histología pendiente): en 1 año, con derivación a asesoría genética (más de 10 pólipos o poliposis; USMSTF 2020 / ESGE 2020).';
    // EII: la vigilancia de la enfermedad manda; el pólipo resecado no lleva a intervalo de tamizaje
    // displasia en EII: su línea (recPie, BSG 2025) ya da el intervalo; no competir con uno genérico
    if (ci.eii && ci.F.some(function (f) { return f.fid === 'eii_displasia'; })) return 'Control con equipo tratante de enfermedad inflamatoria intestinal.';
    if (ci.eii) return 'Control con equipo tratante de enfermedad inflamatoria intestinal; ' + (ci.F.some(function (f) { return f.fid === 'eii_pouch'; }) ? 'seguimiento endoscópico del reservorio según clínica e histología' : 'intervalo de vigilancia endoscópica según extensión, actividad y factores de riesgo') + '' + (ci.resected && ci.les.length ? ', considerando la lesión resecada y su histología (SCENIC / ESGE).' : '.');
    // resultado de anatomía patológica ingresado (features/patologia.js): intervalo definitivo según histología real
    if (ci.scar === 'sin' && ci.les.length && !ci.deepRes) return 'Próxima colonoscopia en 1 año (cicatriz de resección previa sin recurrencia; USMSTF 2020), ajustar según histología; el intervalo posterior considerará además la histología de las lesiones resecadas.';
    if (ci.scar === 'con' && !ci.deepRes) return 'Control endoscópico del sitio de resección en 6 meses (recurrencia tratada en cicatriz), ajustar según histología' + (ci.les.length ? '; el intervalo posterior considerará además la histología de las lesiones resecadas.' : '.');
    var px = colHx(ci, (patSum() || {}).col);
    // vigilancia post-polipectomía: el intervalo depende también de la colonoscopia índice (USMSTF 2020, tabla 5)
    if (px && ci.indic.indexOf('Vigilancia post-polipectomía') >= 0 && /retorno a tamizaje/.test(px)) {
      if (/sin lesiones neoplásicas/.test(px)) px = px.replace(/sin lesiones neoplásicas; retorno a tamizaje habitual: .*$/, 'sin lesiones neoplásicas; próximo control a los 10 años si la colonoscopia índice fue de bajo riesgo o a los 5 años si fue de alto riesgo (USMSTF 2020); ESGE 2020 permite el retorno a tamizaje.');
      else px += ' Por tratarse de vigilancia post-polipectomía, el intervalo se ajusta además según hallazgos de la colonoscopia índice (USMSTF 2020).';
    }
    // poscáncer colorrectal: sin adenomas manda el calendario poscáncer, no el retorno a tamizaje
    var pxCa = ci.indic.indexOf('Control post-cirugía colorrectal') >= 0, sinAd = ci.les.every(function (l) { return l.hp && l.size < 10; });
    if (px && pxCa && /sin lesiones neoplásicas; retorno|< 10 mm; retorno a tamizaje/.test(px) && !/adenoma|serrada/.test(px)) return px.replace(/;? retorno a tamizaje.*$/, '.') + ' ' + CCR_PROT;
    if (px) return pxCa ? conCa(px) : px;
    if (pxCa && ci.les.length && sinAd && !ci.deepRes) return CCR_PROT.replace(/\.$/, '; ajustar según histología.');
    // lesión con sospecha de invasión profunda resecada: no corresponde intervalo de tamizaje
    if (ci.deepRes) return deepResTxt;
    if (ci.resected && ci.les.length) {
      var iv = colInterval(ci);
      if (ci.indic.indexOf('Vigilancia post-polipectomía') >= 0 && /retorno a tamizaje/.test(iv)) iv = iv.replace(/,? (o )?retorno a tamizaje( \(ESGE 2020\))?/, '') + ' Por tratarse de vigilancia post-polipectomía, el intervalo se ajusta además según hallazgos de la colonoscopia índice (USMSTF 2020).';
      return pxCa ? conCa(iv) : iv;
    }
    if (ci.scar === 'sin' && !ci.resected && !ci.eii) return 'Próxima colonoscopia en 1 año (cicatriz de resección previa sin recurrencia; USMSTF 2020)' + (ci.scarBx ? ', ajustar según histología de las biopsias de la cicatriz.' : '.');
    if (ci.resected) return 'Intervalo de la próxima colonoscopia según resultado histológico (recomendaciones USMSTF 2020 / ESGE 2020).';
    if (ci.eii) return 'Control con equipo tratante de enfermedad inflamatoria intestinal; ' + (ci.F.some(function (f) { return f.fid === 'eii_pouch'; }) ? 'seguimiento endoscópico del reservorio según clínica e histología' : 'intervalo de vigilancia endoscópica según extensión, actividad y factores de riesgo') + '.';
    if (ci.indic.indexOf('Control post-cirugía colorrectal') >= 0) return CCR_PROT;
    if (ci.other) return ci.recs && ci.recs.length ? '' : 'Control con médico tratante.'; // la línea del hallazgo (recPie) ya dice la conducta
    if (ci.indic.indexOf('Vigilancia post-polipectomía') >= 0) return 'Próximo control según la histología de la colonoscopia índice: en 10 años si adenomas de bajo riesgo y en 5 años si de alto riesgo (USMSTF 2020).';
    // el tamizaje incluye el riesgo familiar: con familiar de primer grado con CCR o adenoma avanzado < 60 años, o ≥ 2 familiares de primer grado, cada 5 años (USMSTF 2017)
    if (ci.indic.indexOf('Tamizaje de cáncer colorrectal') >= 0) return 'Próxima colonoscopia de tamizaje en 10 años si riesgo promedio, salvo aparición de síntomas; en 5 años si hay cáncer colorrectal o adenoma avanzado en un familiar de primer grado diagnosticado antes de los 60 años, o en 2 o más familiares de primer grado (USMSTF 2017).';
    if (ci.indic.indexOf('Test inmunoquímico fecal positivo') >= 0) return 'Próxima colonoscopia de tamizaje en 10 años, salvo aparición de síntomas.';
    return 'Control con médico tratante.';
  }

  // ---- Resultado de anatomía patológica (features/patologia.js; vive solo en memoria con el informe) ----
  // EndoPAT.summary() → { col: { items: [{ cls: 'adeno'|'ssl'|'hp'|'normal'|'ca', n, size, vill, dag, ssld, desc }] },
  //   eda: { eos, barrett: 'sin'|'dbg'|'dag', hp: '+'|'-', olgim: 'I'..'IV', mi, marsh } }. Sin resultado (o en el harness) → null.
  function patSum() { try { return (typeof EndoPAT !== 'undefined' && EndoPAT && typeof EndoPAT.summary === 'function' && EndoPAT.summary()) || null; } catch (e) { return null; } }
  // Intervalo DEFINITIVO post-polipectomía con la histología real (mismas reglas ESGE 2020 / USMSTF 2020 de colInterval).
  // El tamaño viene del hallazgo vinculado al frasco o, si falta, de la lesión resecada de mayor tamaño.
  function colHx(ci, C) {
    var it = (C && C.items) || []; if (!it.length) return null;
    // pieza no recuperada: se asume adenoma y no se olvida al llegar la histología de las otras
    var noRec = (ci.les || []).filter(function (l) { return l.nr; });
    if (noRec.length && !it.some(function (x) { return x.cls === 'ca'; })) it = it.concat(noRec.map(function (l) { return { cls: l.ssl ? 'ssl' : 'adeno', n: l.n, size: l.size, vill: false, dag: l.hgd, nr: true }; }));
    var fb = (ci.les || []).reduce(function (a, l) { return Math.max(a, l.size || 0); }, 0);
    var sz = function (x) { return x.size > 0 ? x.size : fb; };
    var sum = function (L) { return L.reduce(function (a, x) { return a + Math.max(1, Number(x.n) || 1); }, 0); };
    var desc = it.filter(function (x) { return x.desc; }).map(function (x) { return x.desc; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join('; ');
    var pre = 'Según histología' + (desc ? ' (' + desc + ')' : '') + (noRec.length ? ', asumiendo adenoma en la lesión no recuperada' : '') + ': ';
    if (it.some(function (x) { return x.cls === 'ca'; })) return pre + 'evaluación por equipo de coloproctología con estudio de etapificación.';
    var A = it.filter(function (x) { return x.cls === 'adeno'; }), S = it.filter(function (x) { return x.cls === 'ssl'; }), Hp = it.filter(function (x) { return x.cls === 'hp'; });
    var nA = sum(A), nS = sum(S), n = nA + nS;
    if (!n && !Hp.length) return pre + 'sin lesiones neoplásicas; retorno a tamizaje habitual: próxima colonoscopia en 10 años (USMSTF 2020 / ESGE 2020).';
    if (n > 10) return pre + 'colonoscopia en 1 año y derivación a asesoría genética (> 10 adenomas; USMSTF 2020 / ESGE 2020).';
    if (n === 10) return pre + 'colonoscopia en 3 años y derivación a asesoría genética (10 adenomas; ESGE 2020: ≥ 10 adenomas, asesoría genética; USMSTF 2020).';
    var neo = A.concat(S), why = [];
    if (n >= 5) why.push(n + ' lesiones');
    if (S.some(function (x) { return sz(x) >= 10; })) why.push('lesión serrada ≥ 10 mm'); else if (A.some(function (x) { return sz(x) >= 10; })) why.push('adenoma ≥ 10 mm');
    if (A.some(function (x) { return x.dag; })) why.push('displasia de alto grado');
    if (A.some(function (x) { return x.vill; })) why.push('componente velloso, criterio USMSTF 2020');
    if (S.some(function (x) { return x.ssld || x.dag; })) why.push('lesión serrada con displasia');
    if (Hp.some(function (x) { return sz(x) >= 10; })) why.push('pólipo hiperplásico ≥ 10 mm');
    if (why.length) return pre + 'colonoscopia de vigilancia en 3 años (' + why.join(', ') + '; ESGE 2020 / USMSTF 2020).';
    var noSz = neo.some(function (x) { return !(sz(x) > 0); });
    var tail = noSz ? ' Si alguna lesión midió ≥ 10 mm, el control es en 3 años.' : '';
    if (!n) {
      if (Hp.some(function (x) { return sz(x) >= 10; })) return pre + 'colonoscopia en 3 años por pólipo hiperplásico ≥ 10 mm (ESGE 2020: 3 años; USMSTF 2020: 3 a 5 años).';
      return pre + 'pólipo' + (sum(Hp) > 1 ? 's hiperplásicos' : ' hiperplásico') + ' < 10 mm; retorno a tamizaje: próxima colonoscopia en 10 años (USMSTF 2020 / ESGE 2020).' + (Hp.some(function (x) { return !(sz(x) > 0); }) ? ' Si midió ≥ 10 mm, el control es en 3 años.' : '');
    }
    if (n >= 3) return pre + 'colonoscopia en 3 a 5 años (' + n + ' lesiones < 10 mm; USMSTF 2020); según ESGE 2020, sin vigilancia: retorno a tamizaje (colonoscopia a los 10 años o test inmunoquímico fecal).' + tail;
    return pre + 'colonoscopia en ' + (nS ? '5 a 10' : '7 a 10') + ' años (' + n + (nS ? (n === 1 ? ' lesión serrada sésil' : ' lesiones') : (n === 1 ? ' adenoma' : ' adenomas')) + ' < 10 mm sin displasia de alto grado; USMSTF 2020); según ESGE 2020, sin vigilancia: retorno a tamizaje (colonoscopia a los 10 años o test inmunoquímico fecal).' + tail;
  }
  // Líneas de EDA con la histología real: EoE, H. pylori, celiaquía (Marsh) y Barrett sin hallazgo registrado
  var MARSH = { '0': 'Marsh 0 (mucosa duodenal normal)', '1': 'Marsh 1 (linfocitosis intraepitelial)', '2': 'Marsh 2 (linfocitosis intraepitelial con hiperplasia de criptas)', '3a': 'Marsh 3a (atrofia vellositaria parcial)', '3b': 'Marsh 3b (atrofia vellositaria subtotal)', '3c': 'Marsh 3c (atrofia vellositaria total)' };
  function edaPat(E, ei) {
    var out = []; if (!E) return out;
    if (E.eos != null && E.eos !== '' && !isNaN(Number(E.eos))) {
      var eo = Number(E.eos);
      if (eo >= 15) out.push('Esofagitis eosinofílica confirmada en la histología (' + eo + ' eosinófilos/campo de gran aumento; criterio ≥ 15): iniciar tratamiento (IBP en dosis alta, corticoide tópico deglutido o dieta de eliminación) y EDA con biopsias de control a las 8 a 12 semanas para evaluar respuesta histológica (EUREOS 2017 / AGA-JTF 2020 / BSG 2022).');
      else out.push('Recuento de ' + eo + ' eosinófilos/campo de gran aumento: no cumple criterio histológico de esofagitis eosinofílica (≥ 15 eos/campo); correlacionar con la clínica y evaluar otras causas.');
    }
    if (E.barrett && !(ei && ei.barrett)) out.push(E.barrett === 'sin' ? 'Esófago de Barrett sin displasia en la histología: EDA de vigilancia según extensión (Praga): cada 5 años si ≥ 1 cm y < 3 cm, cada 3 años si ≥ 3 cm y < 10 cm (ESGE 2023).' : 'Esófago de Barrett con displasia de ' + (E.barrett === 'dag' ? 'alto' : 'bajo') + ' grado en la histología: confirmar con segundo patólogo experto y evaluar terapia endoscópica de erradicación en centro con experiencia (ESGE 2023 / BSG).');
    if (E.hp === '+') out.push('Helicobacter pylori positivo en la histología: tratamiento de erradicación y confirmación con test de urea en aire espirado o antígeno fecal, al menos 4 semanas post-tratamiento y 2 semanas sin IBP (Maastricht VI 2022).');
    if (E.marsh && MARSH[E.marsh]) {
      var m3 = /^3/.test(E.marsh);
      out.push(MARSH[E.marsh] + ' en la histología: ' + (m3 ? 'compatible con enfermedad celíaca con serología positiva (anti-transglutaminasa IgA); dieta libre de gluten estricta y control con gastroenterología; EDA con biopsias de control solo si no hay respuesta clínica o serológica (ESsCD 2019 / ACG 2023).' : E.marsh === '0' ? 'sin hallazgos de enfermedad celíaca.' : 'hallazgo inespecífico; correlacionar con serología (anti-transglutaminasa IgA) y HLA-DQ2/DQ8 antes de diagnosticar enfermedad celíaca (ESsCD 2019 / ACG 2023).'));
    }
    return out;
  }
  // Para la carta al paciente (features/patologia.js): las mismas líneas de control que van al informe
  if (typeof window !== 'undefined') window.EndoCtl = {
    // aviso en pantalla del hallazgo «bolo alimentario» (no se escribe en el informe)
    boloWarn: function (v) { return v && v.tipo === 'bolo' && !esoBx() ? { text: 'Biopsias de esófago (bolo alimentario)', field: 'tipo' } : ''; },
    lines: function (ctx) {
      var ex = examsNow(ctx), o = { col: null, eda: [] };
      try { if (ex.indexOf('eda') >= 0) o.eda = edaControl(edaInfo(ctx)); } catch (e) { }
      try { if (ex.indexOf('colono') >= 0) { var ci = colInfo(ctx); o.col = [colControl(ci)].concat(ci.recs).filter(has).join(' '); } } catch (e) { }
      return o;
    }
  };

  // Intervalo provisorio post-polipectomía (ESGE 2020 / USMSTF 2020) asumiendo la histología probable por el aspecto
  // endoscópico (NICE/JNET 1 sin SSL = hiperplásico; resto = adenoma o lesión serrada). Siempre provisorio: la
  // histología está pendiente al informar, y el texto lo dice.
  var RECTOSIG = /recto|sigm/i;
  function colInterval(ci) {
    var neo = ci.les.filter(function (l) { return !l.hp; }), hp = ci.les.filter(function (l) { return l.hp; });
    var n = neo.reduce(function (a, l) { return a + l.n; }, 0);
    var big = neo.some(function (l) { return l.size >= 10; }), hgd = neo.some(function (l) { return l.hgd; });
    var sslBig = neo.some(function (l) { return l.ssl && l.size >= 10; }), ssl = neo.some(function (l) { return l.ssl; });
    var sslHgd = neo.some(function (l) { return l.ssl && l.hgd; });
    var nS = neo.reduce(function (a, l) { return a + (l.ssl ? l.n : 0); }, 0), nA = n - nS;
    var hpBig = hp.some(function (l) { return l.size >= 10; });
    // pieza no recuperada: se asume adenoma (intervalo según tamaño y aspecto endoscópico)
    var nr = ci.les.filter(function (l) { return l.nr; }), allNr = nr.length > 0 && nr.length === ci.les.length;
    var nrTail = nr.length && !allNr ? ' Para la lesión no recuperada se asume adenoma.' : '';
    // plazo primero y una sola salvedad: "en 7 a 10 años si se confirman 2 adenomas < 10 mm (USMSTF 2020) o retorno a tamizaje (ESGE 2020)"
    var line = function (plazo, what, plural, refs, alt) {
      if (allNr) return 'Pieza no recuperada: próxima colonoscopia en ' + plazo.replace(/,$/, '') + ', según tamaño y aspecto endoscópico, asumiendo ' + what + ' (' + refs + ')' + (alt || '') + '.';
      return 'Próxima colonoscopia (provisorio, histología pendiente): en ' + plazo + ' si se confirma' + (plural ? 'n ' : ' ') + what + ' (' + refs + ')' + (alt || '') + '.' + nrTail;
    };
    var orList = function (L) { return L.length > 1 ? L.slice(0, -1).join(', ') + ' o ' + L[L.length - 1] : L[0]; };
    var pl = function (k, s1, s2) { return k === 1 ? '1 ' + s1 : k + ' ' + s2; };
    // composición: "2 adenomas", "1 lesión serrada sésil", "1 adenoma y 1 lesión serrada sésil"
    var mix = [nA ? pl(nA, 'adenoma', 'adenomas') : '', nS ? pl(nS, 'lesión serrada sésil', 'lesiones serradas sésiles') : ''].filter(has).join(' y ');
    if (n > 10) return line('1 año, con derivación a asesoría genética,', 'más de 10 adenomas', true, 'USMSTF 2020 / ESGE 2020');
    if (n === 10) return line('3 años, con derivación a asesoría genética,', '10 adenomas', true, 'ESGE 2020 / USMSTF 2020');
    var noSize = neo.some(function (l) { return !(l.size > 0); });
    var why = [];
    if (n >= 5) why.push(n + ' lesiones neoplásicas');
    if (sslBig) why.push('lesión serrada ≥ 10 mm'); else if (big) why.push('lesión ≥ 10 mm');
    if (sslHgd) why.push('lesión serrada con displasia'); else if (hgd) why.push('displasia de alto grado');
    if (why.length) return line('3 años', orList(why), n >= 5, 'ESGE 2020 / USMSTF 2020');
    if (hpBig) return line('3 años', 'pólipo hiperplásico ≥ 10 mm', false, 'ESGE 2020; USMSTF 2020: 3 a 5 años');
    if (n >= 1 && noSize) return 'Intervalo de la próxima colonoscopia según histología y tamaño de la lesión (histología pendiente; ESGE 2020 / USMSTF 2020).';
    var tam = ' o retorno a tamizaje (ESGE 2020)';
    if (n >= 3) return line('3 a 5 años', mix + ' < 10 mm', true, 'USMSTF 2020', tam);
    if (n >= 1) return line(ssl ? '5 a 10 años' : '7 a 10 años', mix + ' < 10 mm', n > 1, 'USMSTF 2020', tam);
    if (hp.some(function (l) { return !(l.size > 0); })) return 'Intervalo de la próxima colonoscopia según histología y tamaño de la lesión (histología pendiente; USMSTF 2020).';
    var rs = hp.every(function (l) { return RECTOSIG.test(l.loc || ''); });
    var nH = hp.reduce(function (a, l) { return a + l.n; }, 0);
    return line('10 años', (nH === 1 ? 'pólipo hiperplásico' : 'pólipos hiperplásicos') + ' < 10 mm' + (rs ? ' de recto-sigmoides' : '') + ', retorno a tamizaje', nH > 1, 'USMSTF 2020 / ESGE 2020');
  }

  // ---- EDA: hallazgos que orientan indicaciones post-procedimiento y control ----
  var EDA_SECS = ['esofago', 'estomago', 'piloro', 'duodeno', 'eda_proc'];
  // definición registrada de un hallazgo (solo en el navegador; en el harness no hay registro)
  function findDef(id) {
    var R = typeof EndoApp !== 'undefined' && EndoApp._R;
    return R && R.findings ? R.findings.filter(function (d) { return d.id === id; })[0] : null;
  }
  var H = (typeof EndoHelpers !== 'undefined' && EndoHelpers) || null;
  // ¿hay un frasco de esófago (o de lo que se biopsió en el esófago) en este examen?
  function esoBx() {
    var st = null; try { st = typeof EndoUI !== 'undefined' && EndoUI.state && EndoUI.state(); } catch (e) { }
    if (!st || st.bxOn === false || !Array.isArray(st.frascos)) return false;
    var E = ((st.sections && st.sections.esofago) || {}).findings || [];
    return st.frascos.some(function (f) { return f && has(f.sitio) && (/es[oó]f[aá]g/i.test(f.sitio) || E.some(function (x) { return x.uid && String(f.src || '').split('#')[0] === x.uid; })); });
  }
  function edaInfo(ctx) {
    var S = (ctx && ctx.sections) || {}, F = [], V = (ctx && ctx.values) || {}, Hd = V.eda_datos || (ctx && ctx.exam === 'eda' && ctx.header) || {};
    var ed = parseInt((ctx && ctx.edad) || '', 10);
    var o = { F: F, recs: [], ureasa: (V.eda_proc || {}).ureasa || '', ulcHR: false, ulcGas: false, lig: false, varBleed: false, hda: arr(Hd.indicacion).indexOf('HDA') >= 0, barrett: null, neo: false, autoinm: false, edad: isNaN(ed) ? null : ed, est: V.estomago || {}, mifocal: false };
    EDA_SECS.forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (f) { if (f && f.fid) F.push({ fid: f.fid, v: f.v || {}, sec: k, tag: f._tag || '' }); }); });
    F.forEach(function (f) {
      var v = f.v;
      // resección endoscópica en la EDA (pieza para estudio histológico; sangrado diferido; control según histología: ESGE 2022, BSG 2010)
      if (f.fid === 'les_sup_gastrica' || f.fid === 'les_sup_esofagica') o.supLes = true;
      if (/^les_/.test(f.fid) && LES_RES[v.tx]) {
        o.resEDA = true;
        if ((f.fid === 'les_sup_gastrica' || f.fid === 'les_sup_esofagica') && /^(emr|emrc|emrl|esd)$/.test(v.tx)) o.recs.push('Lesión superficial ' + (f.fid === 'les_sup_gastrica' ? 'gástrica' : 'esofágica') + (f.tag ? ' ' + f.tag : '') + ' resecada endoscópicamente: conducta según histología y criterios de resección curativa; si la resección es curativa, EDA de control a los 3 a 6 meses y luego anual (ESGE 2022).');
        // ESGE 2021 (duodenal no ampular): a los 3 meses y, sin recurrencia, al año siguiente. La papilectomía tiene su propia guía: no se extrapola
        else if (f.fid === 'les_adenoma_duodenal' && v.tipo !== 'amp') o.recs.push('Lesión duodenal' + (f.tag ? ' ' + f.tag : '') + ' resecada endoscópicamente: EDA de control a los 3 meses y, si no hay recurrencia, otra al año de ese control; luego según ubicación, resección en bloque e histología. Si la histología confirma adenoma, colonoscopia si no se ha realizado (ESGE 2021).');
        else if (f.fid === 'les_polipo_gastrico' && v.tipo === 'ad') o.recs.push('Pólipo gástrico' + (f.tag ? ' ' + f.tag : '') + ' resecado: si la histología confirma adenoma, EDA de control al año para descartar recurrencia y lesiones sincrónicas (BSG 2010, pólipos gástricos).');
      }
      if ((f.fid === 'hem_dieulafoy' || f.fid === 'hem_dieulafoy_eso') || (f.fid === 'hem_mallory' && /^(jet|napa|vaso|coagulo)$/.test(v.estado || '')) || (/^hem_(gave|angiectasia)$/.test(f.fid) && has(v.sangrado) && v.sangrado !== 'no') || (/^hem_(cameron|pospolipectomia)$/.test(f.fid) && /^(jet|napa|vaso|coagulo)$/.test(v.estado || '')) || (f.fid === 'est_gph' && v.sangrado === true) || (/^les_neo_/.test(f.fid) && arr(v.aspecto).indexOf('con sangrado espontáneo activo') >= 0)) o.stig = o.stigF = true;
      if (f.fid === 'hem_ulcera' || f.fid === 'est_ulcera_marginal' || f.fid === 'eso_ulcera') {
        // HEM-9b (Lucho): úlcera post-ligadura con sangrado o estigma = hemorragia por hipertensión portal, no úlcera péptica
        if (f.fid === 'eso_ulcera' && v.causa === 'post-ligadura' && /^(Ia|Ib|IIa|IIb)$/.test(v.forrest || '')) { o.varBleed = true; o.pli = true; }
        else if (/^(Ia|Ib|IIa|IIb)$/.test(v.forrest || '')) o.ulcHR = true;
        else if (f.fid === 'hem_ulcera' && (v.sakita === 'S1' || v.sakita === 'S2')) o.ulcCic = true; // cicatriz: no es úlcera activa
        else if (/^(IIc|III)$/.test(v.forrest || '')) o.ulcLR = true;
        if (f.fid === 'hem_ulcera' && f.sec === 'estomago' && v.sakita !== 'S1' && v.sakita !== 'S2') { if (v.etiol === 'marginal') o.ulcMarg = true; else o.ulcGas = true; }
      } else if (f.fid === 'eso_esofagitis_la') {
        if (v.grado === 'C' || v.grado === 'D') o.laCD = v.grado;
      } else if (f.fid === 'hem_varices_eso') {
        if (v.estado === 'erradicadas') { o.varErr = true; if (arr(v.txv).indexOf('ligadura') < 0) return; }
        if (arr(v.txv).indexOf('ligadura') >= 0) o.lig = true; else if (arr(v.txv).length) o.varTx = true;
        if (has(v.sangrado) && v.sangrado !== 'no') o.varBleed = true;
        // F2-F3 o con signos rojos, sin ligadura: profilaxis primaria
        else if (arr(v.txv).indexOf('ligadura') < 0 && (v.tam === 'medianas' || v.tam === 'grandes' || arr(v.rojos).length)) o.varPP = true;
        else if (!arr(v.txv).length && v.tam === 'pequeñas') o.varSmall = v.rojos === null ? 2 : 1; /* 2 = nadie dijo si hay signos rojos */
      } else if (f.fid === 'hem_varices_gas') {
        if (arr(v.txg).indexOf('ligadura') >= 0) o.lig = true; else if (arr(v.txg).length) o.varTx = true;
        if (/^(GOV2|IGV1)$/.test(v.sarin || '') && v.rojos && !arr(v.txg).length && (!has(v.sangrado) || v.sangrado === 'no')) o.varGasR = v.sarin;
        if (has(v.sangrado) && v.sangrado !== 'no') o.varBleed = true;
      } else if (f.fid === 'hem_sangrado') {
        o.blood = true; if (arr(v.tipo).indexOf('sangre fresca') >= 0 || arr(v.tipo).indexOf('coágulos') >= 0) o.stig = true;
        // sin fuente identificada y sin sugerencia elegida: línea de estudio (ESGE 2021, HDA no variceal)
        if (v.fuente !== 'otra' && !has(v.sug)) o.noSrc = v;
      }
      else if (f.fid === 'eso_barrett') o.barrett = v;
      else if (f.fid === 'les_neo_gastrica_avanzada' || f.fid === 'les_neo_esofagica_avanzada') { o.neo = true; if (f.fid === 'les_neo_gastrica_avanzada') o.neoG = true; }
      else if (f.fid === 'est_autoinmune') o.autoinm = true;
      // Sydney endoscópica atrófica (sin Kimura): extensa (pangastritis/corporal) o limitada (antral)
      else if (f.fid === 'est_gastropatia' && v.tipo === 'atrofica') { if (v.distr === 'pangastritis' || v.distr === 'corporal') o.atrExt = true; else o.mifocal = true; }
      else if (f.fid === 'les_tne' && v.tipo === 'g1' && f.sec === 'estomago') o.tne1 = true;
      else if (f.fid === 'est_mi_focal' || f.fid === 'est_atrofia_focal') o.mifocal = true;
      else if (f.fid === 'tx_gep') o.gep = true;
      // pólipo gástrico de aspecto adenomatoso no resecado: resección
      else if (f.fid === 'les_polipo_gastrico' && v.tipo === 'ad' && (!has(v.tx) || v.tx === 'no' || v.tx === 'bx')) o.recs.push('Pólipo gástrico' + (f.tag ? ' ' + f.tag : '') + ': se sugiere resección endoscópica completa, idealmente en bloque.');
      else if (f.fid === 'tx_dilatacion') o.dil = true;
      // TERAP-11 (Lucho): pila de botón en el esófago con lesión de la mucosa: régimen y seguimiento según profundidad (úlcera > erosión/laceración)
      else if ((f.fid === 'tx_cuerpo_extrano' || f.fid === 'eso_cuerpo_extrano') && v.tipo === 'pila' && (f.fid === 'eso_cuerpo_extrano' || !has(v.loc) || /es[oó]fag/i.test(v.loc)) && /^(ulcera|laceracion|erosiones)$/.test(v.mucosa || '') && v.resultado !== 'fallida' && v.manejo !== 'no') { if (v.mucosa === 'ulcera') o.pila = 'ulcera'; else if (!o.pila) o.pila = 'sup'; }
      else if ((f.fid === 'eso_caustica' || f.fid === 'est_caustica') && /^(IIb|III|IV)/.test(v.grado || '')) { var ZG = ['IIb', 'IIIa', 'IIIb', 'IV']; if (!o.caust || ZG.indexOf(v.grado) > ZG.indexOf(o.caust)) o.caust = v.grado; } // esófago y estómago: manda el grado mayor
      // v1.2.45 (Lucho): Zargar 0-IIa (bajo riesgo de estenosis) también tiene su indicación de dieta y control
      else if ((f.fid === 'eso_caustica' || f.fid === 'est_caustica') && /^(0|I|IIa)$/.test(v.grado || '') && !o.caust) o.caustLow = (o.caustLow && o.caustLow > v.grado) ? o.caustLow : v.grado;
      // bolo alimentario: histología de esófago para buscar la causa (ESGE 2016); si ya hay frasco de esófago, no se repite
      if ((f.fid === 'tx_cuerpo_extrano' || f.fid === 'eso_cuerpo_extrano') && v.tipo === 'bolo' && !esoBx()) o.bolo = true;
      // recomendaciones que el hallazgo deja para el pie (def.recPie): seguimiento, ecoendoscopia, etapificación…
      var def = findDef(f.fid);
      if (def && typeof def.recPie === 'function') {
        try { [].concat(def.recPie(Object.assign({}, v, { _tag: f.tag }), H, { section: f.sec, exam: 'eda', sections: S, values: V }) || []).forEach(function (x) { if (has(x)) o.recs.push(x); }); } catch (e) { /* hallazgo sin recomendación */ }
      }
    });
    // várices sin sangrado ni estigma tratadas en el mismo examen que otra fuente con estigmas: la hemorragia no se rotula como variceal
    o.hdaNoVar = (o.lig || o.varTx) && !o.varBleed && (o.ulcHR || o.stigF);
    o.varHDA = (o.lig || o.varTx || o.varBleed) && !o.hdaNoVar && (o.varBleed || o.hda || o.blood);
    var srcF = /^(hem_(ulcera|dieulafoy|dieulafoy_eso|mallory|gave|angiectasia|cameron|varices_eso|varices_gas)|est_ulcera_marginal|eso_ulcera|les_neo_)/;
    if (o.noSrc && !F.some(function (f) { return srcF.test(f.fid); })) {
      var ns = o.noSrc, lim = ns.lavado === 'limitada' || ns.lavado === 'parcial' || ns.lavado === 'no';
      o.recs.push('Hemorragia digestiva sin fuente identificada en esta EDA: ' + (lim ? 'repetir EDA precozmente con mejor visualización (eritromicina EV previa); ' : '') + (ns.activo ? 'con sangrado activo o inestabilidad hemodinámica, angio-TC; ' : '') + (lim ? 'si la EDA de revisión es negativa, colonoscopia y estudio de intestino delgado según evolución' : 'colonoscopia y, si es negativa, estudio de intestino delgado según evolución') + ' (ESGE 2021).');
    }
    o.varNoTx = o.varBleed && !o.lig && !o.varTx; // sangrado variceal sin terapia endoscópica en este examen
    return o;
  }
  function eggimTot(e) {
    if (!e || !e.eggim_on) return 0;
    return ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'].reduce(function (a, k) { return a + (Number(e[k]) || 0); }, 0);
  }
  // Líneas de control/vigilancia para EDA (provisorias: la histología no se conoce al informar)
  // Aparte explicativo (también con control manual: la conclusión no lleva el grado)
  function escNota(e) {
    var expl = [];
    if (e.kimura && e.kimura !== 'C-0') expl.push('Kimura-Takemoto describe hasta dónde se extiende la atrofia en el estómago: en los tipos C-1 a C-3 se limita al antro y la curvatura menor; en los tipos O-1 a O-3 se extiende además a las paredes del cuerpo gástrico');
    if (eggimTot(e) > 0) expl.push('EGGIM suma de 0 a 10 la extensión de la metaplasia intestinal vista en cinco zonas del estómago (puntajes sobre 4 se asocian a mayor extensión en las biopsias)');
    return expl.length ? ('Nota sobre las escalas: ' + expl.join('. ') + '. Son estimaciones endoscópicas que orientan el seguimiento y se confirman con el resultado de las biopsias.') : '';
  }
  var EDA3_ = 'EDA de alta calidad, con cromoendoscopia y biopsias según Sydney, en 3 años';
  function edaControl(ei) {
    var out = [], P = (patSum() || {}).eda || null;
    // histología de Barrett ingresada en "Resultado AP": reemplaza la provisoria del hallazgo
    if (ei.barrett && P && P.barrett && !ei.barrett.histo) ei = Object.assign({}, ei, { barrett: Object.assign({}, ei.barrett, { histo: P.barrett }) });
    // la línea del hallazgo (etapificación / comité oncológico) ya dice la conducta: no repetirla (EDA-9)
    if (ei.neo && !(ei.recs || []).some(function (x) { return /etapificación|comité oncológico/i.test(x); })) out.push('Evaluación por equipo de cirugía digestiva / oncología con resultado de biopsias y estudio de etapificación.');
    if (ei.varErr) out.push(VAR_ERR);
    else if (ei.lig) out.push('Nueva EDA con ligadura en 2 a 4 semanas, hasta la erradicación de las várices.');
    else if (ei.varNoTx && ei.pli) out.push('Úlcera post-ligadura con sangrado o estigma de sangrado reciente: manejo como hemorragia por hipertensión portal (vasoactivo y profilaxis antibiótica), sin esquema de úlcera péptica; ante resangrado, definir con equipo tratante nueva terapia endoscópica o rescate (balón/prótesis esofágica, TIPS).');
    else if (ei.varNoTx) out.push('Sangrado variceal sin terapia endoscópica en este examen: definir con equipo tratante terapia endoscópica o rescate (balón/prótesis esofágica, TIPS) según evolución.');
    else if (ei.varHDA) out.push('Nueva EDA para continuar el tratamiento endoscópico de las várices, según equipo tratante.');
    if (ei.pila === 'ulcera') out.push('Pila de botón esofágica con úlcera por decúbito: observación hospitalaria y vigilancia de complicaciones tardías (perforación, mediastinitis, fístula traqueoesofágica o aortoesofágica), que pueden aparecer días a semanas después de la extracción; considerar estudio de imagen (TC de tórax o esofagograma) antes de progresar la vía oral, y realizarlo ante dolor torácico, fiebre, hematemesis o dificultad respiratoria; EDA o esofagograma de control según evolución (habitualmente a las 3 a 4 semanas), o antes si aparece disfagia, para pesquisa de estenosis (ESGE 2016, cuerpos extraños; ESPGHAN/NASPGHAN 2021, pilas de botón).');
    else if (ei.pila === 'sup') out.push('Pila de botón esofágica con lesión superficial de la mucosa (erosiones o laceración): vigilancia clínica de dolor torácico, fiebre, hematemesis o disfagia, por riesgo de complicaciones tardías; ante cualquiera de ellos, estudio de imagen y nueva EDA (ESGE 2016, cuerpos extraños).');
    if (ei.laCD) out.push('Esofagitis Los Ángeles ' + ei.laCD + ': IBP en dosis doble por 8 semanas y EDA de control para evaluar cicatrización y ' + (ei.barrett ? 'reevaluar el segmento de Barrett, con biopsias según protocolo de Seattle.' : 'descartar esófago de Barrett.'));
    if (ei.hdaNoVar) out.push('Hemorragia digestiva de origen no variceal en paciente con várices: si tiene cirrosis, profilaxis antibiótica (ceftriaxona 1 g EV cada 24 horas, hasta por 7 días).');
    if (ei.ulcCic && !ei.ulcLR && !ei.ulcHR && ei.ureasa !== 'pos') out.push('Cicatriz de úlcera: documentar el estudio de Helicobacter pylori y su erradicación si no se ha hecho, y evitar AINE.');
    if (ei.ulcLR && !ei.ulcHR) out.push('Úlcera péptica: IBP en dosis estándar por 4 a 8 semanas, suspender AINE (p. ej., ibuprofeno, diclofenaco, naproxeno, ketoprofeno, ketorolaco)' + (ei.ureasa === 'pos' ? '. ' + HP_POS : ' y estudio de Helicobacter pylori, con erradicación según resultado.'));
    // test de ureasa positivo sin úlcera: todo H. pylori positivo se trata y se confirma la erradicación (Maastricht VI 2022)
    if (ei.ureasa === 'pos' && !ei.ulcLR && !ei.ulcHR && !(P && P.hp === '+')) out.push(HP_POS);
    if (ei.varPP && !ei.lig && !ei.varBleed && !ei.varErr) out.push('Várices esofágicas medianas o grandes, o con signos rojos, sin ligadura: profilaxis primaria con betabloqueo no selectivo o ligadura, según equipo tratante.');
    // várices cardiofundales con signos rojos sin tratar (Lucho, 25-12-2026): ESGE 2022, recs. de profilaxis primaria; AASLD 2024, enunciados 41 y 42
    if (ei.varGasR && !ei.varBleed) {
      if (ei.hda && !ei.ulcHR && !ei.stigF) out.push('Várices gástricas ' + ei.varGasR + ' con signos rojos, sin tratamiento en este examen, en contexto de hemorragia digestiva: considerarlas como posible origen y definir con equipo tratante terapia con cianoacrilato (ESGE 2022).');
      else out.push('Várices gástricas ' + ei.varGasR + ' con signos rojos, sin tratamiento en este examen: con cirrosis compensada e hipertensión portal clínicamente significativa, betabloqueo no selectivo (de preferencia carvedilol) si no hay contraindicación; si no puede recibirlo, considerar cianoacrilato en centro con experiencia, solo o con coils guiados por ecoendoscopia (ESGE 2022 / AASLD 2024).');
    }
    if (ei.bolo) out.push('Impactación de bolo alimentario sin biopsias de esófago en este examen: estudiar la causa con histología del esófago, para buscar esofagitis eosinofílica (ESGE 2016), con al menos 6 muestras de 2 niveles (ACG/ASGE 2025).');
    // várices gástricas con cianoacrilato fuera de hemorragia, y várices pequeñas sin tratar (Baveno VII 2022)
    if (ei.varTx && !ei.varHDA && !ei.lig) out.push('Várices tratadas con cianoacrilato: control endoscópico para evaluar la obliteración y la necesidad de nuevas sesiones, según equipo tratante.');
    if (ei.varSmall && !ei.varPP && !ei.lig && !ei.varBleed && !ei.varErr && !ei.varTx) out.push('Várices esofágicas pequeñas' + (ei.varSmall === 2 ? '' : ' sin signos rojos') + ': con hipertensión portal clínicamente significativa, betabloqueo no selectivo (de preferencia carvedilol) para prevenir la descompensación; sin betabloqueo, EDA de vigilancia cada 1 a 2 años.');
    if (ei.ulcMarg && !ei.ulcGas) out.push('EDA de control en 8 a 12 semanas para documentar cicatrización de la úlcera marginal.');
    if (ei.ulcGas) out.push('EDA de control con biopsias en 8 a 12 semanas para documentar cicatrización de la úlcera gástrica.');
    var b = ei.barrett;
    if (b) {
      // Praga: el intervalo usa la extensión máxima (M; si falta, C). Histología previa conocida en el hallazgo (b.histo).
      var bc = has(b.c) ? Number(b.c) : NaN, bm = has(b.m) ? Number(b.m) : NaN;
      var m = isNaN(bm) ? bc : (isNaN(bc) ? bm : Math.max(bc, bm));
      var pr = 'Praga C' + (isNaN(bc) ? 0 : bc) + 'M' + m;
      var hx = b.histo || '';
      if (hx === 'indef' || hx === 'dbg' || hx === 'dag') out.push('Barrett ' + ({ indef: 'indefinido para displasia', dbg: 'con displasia de bajo grado', dag: 'con displasia de alto grado' })[hx] + ' (' + pr + '): manejo especializado en centro con experiencia; confirmar la histología con segundo patólogo experto' + (hx === 'indef' ? ', optimizar IBP y repetir EDA con biopsias en 6 meses' : ' y evaluar terapia endoscópica de erradicación') + ' (ESGE 2023 / BSG).');
      // esofagitis LA C/D: la extensión y la histología del Barrett se reevalúan tras cicatrizar (línea de la esofagitis)
      else if (ei.laCD && b.lesion !== 'si') { /* sin intervalo */ }
      // sin biopsias en este examen: no hay histología pendiente
      else if (b.biopsias === 'no' && !hx && b.lesion !== 'si' && !isNaN(m) && m >= 1) out.push('Sospecha de Barrett sin biopsias en este examen (' + pr + '): EDA con biopsias según protocolo de Seattle para confirmar el diagnóstico y definir el intervalo de vigilancia (ESGE 2023).');
      else if (b.lesion === 'si') out.push('Barrett con lesión visible: conducta según histología, idealmente en centro con experiencia en resección endoscópica (ESGE 2023).');
      else if (!isNaN(m)) {
        var conf = hx === 'sin', pre = conf ? 'Barrett sin displasia: ' : 'Intervalo provisorio, según histología pendiente: ', cond = conf ? '' : ' si la histología confirma metaplasia intestinal sin displasia', adj = conf ? '' : ' Se ajustará con el resultado de las biopsias.';
        if (m >= 10) out.push('Barrett de segmento ≥ 10 cm (' + pr + '): derivar a centro experto para vigilancia (ESGE 2023).');
        else if (m >= 3) out.push(pre + 'EDA de vigilancia en 3 años' + cond + ' (' + pr + ', ≥ 3 cm y < 10 cm; ESGE 2023).' + adj);
        else if (m >= 1) out.push(pre + 'EDA de vigilancia en 5 años' + cond + ' (' + pr + ', ≥ 1 cm y < 3 cm; ESGE 2023).' + adj);
        else out.push('Segmento columnar < 1 cm: sin indicación de vigilancia endoscópica de Barrett (ESGE 2023).');
      }
    }
    // Atrofia / metaplasia intestinal gástrica (MAPS III 2025; AGA 2020). gim_riesgo: histología previa y antecedentes.
    var e = ei.est, k = e.kimura || '', eg = eggimTot(e), gr = arr(e.gim_riesgo), g = function (x) { return gr.indexOf(x) >= 0; };
    // MAPS III 2025 (rec. 31): vigilancia cada 3 años desde Kimura C-3, EGGIM ≥ 5 u OLGA/OLGIM III-IV; rec. 6: no en asintomáticos > 80 años
    var kHi = /^(C-3|O-[123])$/.test(k);
    var viejo = ei.edad > 80 ? ' Por edad mayor de 80 años: si está asintomático, no iniciar o suspender esta vigilancia (MAPS III 2025).' : ei.edad == null ? ' En personas asintomáticas mayores de 80 años no corresponde.' : '';
    // OLGIM informado por anatomía patológica: manda sobre la estimación endoscópica (Kimura/EGGIM) y deja de ser provisorio
    var pOl = P && P.olgim;
    // OLGIM I-II con atrofia endoscópica extensa (Kimura C-3 o mayor, o EGGIM ≥ 5): discordante; OLGIM no mide la atrofia sin metaplasia (OLGA), no se anula la estimación endoscópica
    var olDisc = pOl && !/^(III|IV)$/.test(pOl) && (kHi || eg >= 5) ? [kHi ? 'Kimura-Takemoto ' + k : '', eg >= 5 ? 'EGGIM ' + eg : ''].filter(has).join(', ') : '';
    if (pOl) { gr = gr.filter(function (x) { return x !== 'olgim12' && x !== 'olgim34'; }).concat(/^(III|IV)$/.test(pOl) ? 'olgim34' : olDisc ? [] : 'olgim12'); k = ''; kHi = false; eg = 0; ei = Object.assign({}, ei, { mifocal: false }); }
    if (olDisc) out.push('Atrofia/metaplasia endoscópica con criterio de vigilancia (' + olDisc + ') con OLGIM ' + pOl + ' en la histología (discordante): correlacionar con la estadificación OLGA (la atrofia sin metaplasia no se refleja en OLGIM) y mantener ' + EDA3_ + ' (MAPS III 2025).' + viejo);
    var atrExt = !!ei.atrExt && !pOl && (!k || k === 'C-0') && !eg;
    var histoHi = g('olgim34') || g('extensa'), endoHi = kHi || eg >= 5 || atrExt;
    var rf = [g('incompleta') ? 'metaplasia intestinal incompleta' : '', g('fam') ? 'antecedente familiar de cáncer gástrico' : ''].filter(has);
    var whyHi = [g('olgim34') ? 'OLGIM III-IV' : '', g('extensa') ? 'metaplasia intestinal extensa (antro y cuerpo)' : '', kHi ? 'Kimura-Takemoto ' + k : '', eg >= 5 ? 'EGGIM ' + eg : '', atrExt ? 'atrofia endoscópica extensa, antro y cuerpo' : ''].filter(has);
    var EDA3 = EDA3_;
    // neoplasia gástrica avanzada: no corresponde vigilancia de lesiones precursoras (EDA-9)
    if (ei.neoG) { /* sin líneas de atrofia/metaplasia */ }
    else if (ei.tne1 && !histoHi && !rf.length) { /* un solo intervalo: el del TNE, que es más corto */ }
    else if (!histoHi && !rf.length && ei.sinBx && !pOl && endoHi) out.push('Atrofia/metaplasia con criterio de vigilancia (' + whyHi.join(', ') + ') sin biopsias en este examen: completar la estadificación histológica (OLGA/OLGIM) para definir el intervalo de vigilancia; mientras tanto, ' + EDA3 + ' (MAPS III 2025).' + viejo);
    else if (histoHi || endoHi) {
      // el antecedente familiar no es razón de los 3 años: acorta el intervalo (frase aparte; TERAP-17)
      var w = whyHi.concat(rf.filter(function (x) { return !/familiar/.test(x); })).join(', ');
      if (histoHi) out.push('Vigilancia de lesiones gástricas precursoras: ' + EDA3 + ' (' + w + '; MAPS III 2025' + (g('extensa') && !g('olgim34') && !endoHi ? ' / AGA 2020' : '') + ')' + (g('fam') ? '; por el antecedente familiar de cáncer gástrico puede considerarse acortar a cada 1 a 2 años (MAPS III 2025)' : '') + '.' + viejo);
      else out.push('Intervalo provisorio, según histología pendiente (OLGA/OLGIM): ' + EDA3 + ' por atrofia/metaplasia con criterio de vigilancia (' + w + '; MAPS III 2025).' + (g('fam') ? ' Por el antecedente familiar de cáncer gástrico puede considerarse acortar a cada 1 a 2 años (MAPS III 2025).' : '') + ' Se ajustará con el resultado de las biopsias.' + viejo);
    } else if (rf.length) out.push('Vigilancia de lesiones gástricas precursoras: con metaplasia intestinal limitada puede considerarse ' + EDA3 + ' (' + rf.join(', ') + '; MAPS III 2025 / AGA 2020).' + viejo);
    else if (ei.autoinm && !ei.tne1) out.push('Vigilancia endoscópica cada 3 años por gastritis atrófica autoinmune (MAPS III 2025), ajustar según histología.' + viejo);
    if (ei.tne1) out.push('TNE gástrico tipo 1: EDA de vigilancia cada 1 a 2 años, según histología (ENETS 2023).');
    else if (histoHi || endoHi || rf.length || olDisc || ei.supLes || ei.neoG) { /* ya hay indicación de vigilancia o lesión superficial en estudio: no agregar «sin vigilancia» (EDA-5, EDA-6) */ }
    else if (g('olgim12') || g('limitada')) out.push('Metaplasia intestinal limitada' + (g('olgim12') ? ' (OLGIM I-II)' : '') + ' sin factores de riesgo adicionales: no requiere vigilancia endoscópica rutinaria (MAPS III 2025 / AGA 2020).');
    else if (/^C-[12]$/.test(k) || (eg > 0 && eg < 5) || ei.mifocal) out.push('Atrofia/metaplasia leve o limitada: sin indicación de vigilancia endoscópica rutinaria, salvo antecedente familiar de cáncer gástrico, metaplasia intestinal incompleta o extensa en la histología (en ese caso puede considerarse EDA cada 3 años; MAPS III 2025 / AGA 2020).');
    // Aparte explicativo (pedido de Lucho): la conclusión no lleva "leve/grave" ni "alto riesgo"; aquí se explica qué miden las escalas
    var nota = escNota(e);
    if (nota) out.push(nota);
    if (ei.caust) out.push('EDA o esofagograma de control a las 3 a 6 semanas por riesgo de estenosis cáustica (Zargar ' + ei.caust + ').');
    out = out.concat(edaPat(P, ei));
    return out.concat(ei.recs || []);
  }
  // ---- Terapéutica de alto riesgo hemorrágico para el recordatorio de antitrombóticos (ESGE/BSG 2021, Veitch et al.) ----
  // Alto riesgo: polipectomía, EMR/ESD, papilectomía/esfinterotomía, dilatación, tratamiento de várices, GEP, RFA, APC.
  // Bajo riesgo: examen diagnóstico con o sin biopsias; prótesis esofágica, enteral o colónica (Tabla 1 de la guía 2021).
  var LES_RES = { pinza: 'polipectomía', asaf: 'polipectomía', asac: 'polipectomía', emr: 'mucosectomía', emrc: 'mucosectomía', emrl: 'mucosectomía', esd: 'disección submucosa', papil: 'papilectomía' };
  var TX_HI = { tx_dilatacion: 'dilatación', tx_dilatacion_col: 'dilatación', tx_gep: 'gastrostomía', tx_apc: 'ablación con argón plasma', tx_apc_col: 'ablación con argón plasma', tx_rfa: 'ablación por radiofrecuencia', tx_cuerpo_extrano: '' };
  function txRisk(ctx) {
    var S = (ctx && ctx.sections) || {}, hi = [];
    var add = function (x) { if (x && hi.indexOf(x) < 0) hi.push(x); };
    Object.keys(S).forEach(function (k) {
      ((S[k] && S[k].findings) || []).forEach(function (f) {
        if (!f || !f.fid) return;
        var v = f.v || {};
        if (f.fid === 'col_polipo') { if (has(v.reseccion) && v.reseccion !== 'no') add(/EMR|ESD/.test(v.reseccion) ? 'mucosectomía' : 'polipectomía'); }
        else if (f.fid === 'col_polipos_mult') { if (has(v.reseccion) && v.reseccion !== 'no') add('polipectomía'); }
        else if (f.fid === 'col_lst') { if (has(v.manejo) && v.manejo !== 'no') add(/ESD/.test(v.manejo) ? 'disección submucosa' : 'mucosectomía'); }
        else if (f.fid === 'col_subepitelial' || f.fid === 'eii_displasia') { if (/^(EMR|ESD|polipectomía)/.test(v.manejo || '') && v.scenic !== 'invisible') add(v.manejo === 'ESD' ? 'disección submucosa' : /^EMR/.test(v.manejo) ? 'mucosectomía' : 'polipectomía'); }
        else if (f.fid === 'col_poliposis') { if (/resecci/.test(v.manejo || '')) add('polipectomía'); }
        else if (f.fid === 'col_cicatriz') { if (v.scar === 'con') add('resección de recurrencia'); }
        else if (/^les_/.test(f.fid)) { if (LES_RES[v.tx]) add(LES_RES[v.tx]); }
        else if (f.fid === 'hem_varices_eso' || f.fid === 'hem_varices_gas') { if (arr(v.txv).concat(arr(v.txg)).length) add('tratamiento de várices'); }
        else if (TX_HI[f.fid]) add(TX_HI[f.fid]);
      });
    });
    return hi;
  }
  var ATB = [
    { v: 'aspirina', label: 'Aspirina' },
    { v: 'p2y12', label: 'Clopidogrel / P2Y12', hint: 'Clopidogrel, prasugrel, ticagrelor' },
    { v: 'avk', label: 'Warfarina / AVK', hint: 'Antagonistas de vitamina K: warfarina, acenocumarol' },
    { v: 'acod', label: 'ACOD', hint: 'Anticoagulantes orales directos: rivaroxabán, apixabán, edoxabán, dabigatrán' },
  ];
  // Línea orientativa de antitrombóticos según fármacos marcados y riesgo hemorrágico de la terapéutica
  // Hemorragia digestiva (indicación HDA, úlcera con estigma o sangrado variceal): no corresponde la regla del procedimiento electivo
  // low: hemorragia digestiva baja; vari: sangrado variceal (sin cita de la guía no variceal). Aspirina solo si está marcada (o sin fármacos marcados).
  function atbHda(d, low, vari) {
    var ref = 'BSG/ESGE 2021' + (low ? ', ESGE 2021 hemorragia digestiva baja aguda' : vari ? '' : ', ESGE 2021 HDA no variceal');
    var p = [];
    if (!d || d.indexOf('aspirina') >= 0) p.push('aspirina en prevención secundaria, reiniciar precozmente (idealmente dentro de 3 a 5 días)');
    if (!d || d.indexOf('p2y12') >= 0) p.push('clopidogrel/inhibidor P2Y12, reinicio a decidir con cardiología');
    if (!d || d.indexOf('avk') >= 0 || d.indexOf('acod') >= 0) p.push('anticoagulante (AVK/ACOD), reinicio según hemostasia lograda y riesgo trombótico, con equipo tratante');
    return 'Antitrombóticos: manejo individual con el equipo tratante según riesgo trombótico (' + ref + ')' + (p.length ? '; ' + p.join('; ') : '') + '.';
  }
  function atbLine(v, h, hi, ei, hdb) {
    var d = arr(v.atb), parts = [], high = hi.length > 0, dd = h.has(v.atb_dias) ? Number(v.atb_dias) : NaN;
    if (ei && (ei.hda || ei.ulcHR || ei.varBleed || ei.stig) && d.length) return atbHda(d, false, !!((ei.varBleed || ei.varHDA) && !ei.ulcHR && !ei.stig));
    if (hdb && d.length) return atbHda(d, true);
    var proc = high ? ' (' + hi.slice(0, 2).join(' y ') + ')' : '';
    // ESD, mucosectomía y papilectomía: la tabla de la app (BSG/ESGE 2021) pide evaluar suspender la aspirina según riesgo trombótico
    var advR = hi.filter(function (x) { return x === 'disección submucosa' || x === 'mucosectomía' || x === 'papilectomía'; });
    if (d.indexOf('aspirina') >= 0) parts.push(advR.length ? 'aspirina, tras ' + advR.join(' o ') + ' evaluar suspensión transitoria según riesgo trombótico (en prevención primaria o bajo riesgo trombótico) y reinicio según hemostasia' : 'aspirina en prevención secundaria, continuar');
    if (d.indexOf('p2y12') >= 0) parts.push(high ? 'clopidogrel/inhibidor P2Y12, reiniciar en general hasta 5 días post-procedimiento, según riesgo trombótico' : 'clopidogrel/inhibidor P2Y12, continuar (procedimiento de bajo riesgo hemorrágico)');
    var fx = function (dd) { return dd === 0 ? 'el mismo día' : dd === 1 ? 'al día siguiente' : 'en ' + h.num(dd) + ' días'; };
    if (d.indexOf('avk') >= 0) parts.push('warfarina/AVK, ' + (!isNaN(dd) ? 'reiniciar ' + fx(dd) : (high ? 'reiniciar la noche del procedimiento con la dosis habitual, con control de INR a la semana' + proc : 'continuar (procedimiento de bajo riesgo hemorrágico)')));
    if (d.indexOf('acod') >= 0) parts.push('ACOD, ' + (!isNaN(dd) ? 'reiniciar ' + fx(dd) : (high ? 'reiniciar en general 2 a 3 días después de la terapéutica de alto riesgo hemorrágico' + proc : 'omitir solo la dosis de la mañana del procedimiento y retomar con la dosis habitual siguiente')));
    if (!parts.length) return '';
    return 'Antitrombóticos (orientativo, según médico tratante; ESGE/BSG 2021): ' + parts.join('; ') + '.';
  }

  // Complicación grave o hemostasia no lograda en cualquier sección (EDA o colon): perforación, sangrado inmediato
  // no controlado, o hallazgo hemorrágico con resultado «sangrado persistente» / «hemostasia parcial».
  // hdb: hallazgo hemorrágico de colon con sangrado activo o estigma (contexto de hemorragia digestiva baja).
  var HDB_STIG = /^(jet|napa|vaso|coagulo)$/;
  // Cuadros graves que no son hemorragia ni complicación del procedimiento: nunca llevan el alta ambulatoria estándar.
  // Devuelve la línea para la hoja del médico ('' = no grave).
  function graveLine(k, f, S) {
    var v = f.v || {}, H = 'hospitalización, régimen cero y evaluación ', ce;
    switch (f.fid) {
      case 'x_ce_gastroduodenal':
        if (v.lesion === 'perforacion') return 'Cuerpo extraño con sospecha de perforación: ' + H + 'quirúrgica urgente, con estudio de imagen (TC).';
        return v.extr === 'no' && /^(pila|iman|punzante|paquete)$/.test(v.tipo || '') ? 'Cuerpo extraño de riesgo no extraído' + ({ pila: ' (pila)', iman: ' (imanes)', punzante: ' (punzante)', paquete: ' (paquete)' })[v.tipo] + ': ' + H + 'urgente con equipo tratante y cirugía; seguimiento con imágenes.' : '';
      case 'tx_cuerpo_extrano': ce = v.resultado === 'fallida'; break;
      case 'eso_cuerpo_extrano': ce = v.manejo === 'no'; break;
      case 'x_volvulo_gastrico':
        if (v.mucosa === 'isquemia' || v.mucosa === 'necrosis') return 'Vólvulo gástrico con signos de ' + (v.mucosa === 'necrosis' ? 'necrosis' : 'isquemia') + ': ' + H + 'quirúrgica de urgencia.';
        return v.manejo === 'fallido' || v.manejo === 'no' ? 'Vólvulo gástrico no reducido: ' + H + 'quirúrgica urgente.' : '';
      case 'x_eso_negro': return 'Esofagitis necrotizante aguda: hospitalización, régimen cero, inhibidor de bomba de protones endovenoso y manejo de la causa desencadenante; vigilar perforación.';
      case 'eso_anastomosis': return v.estado === 'dehiscencia' ? 'Dehiscencia de anastomosis: ' + H + 'quirúrgica urgente, con estudio de imagen (TC).' : '';
      case 'est_manga': return v.grapas === 'fistula' ? 'Fístula de la línea de grapas: régimen cero, estudio de imagen (TC con contraste) y evaluación por cirugía bariátrica.' : '';
      case 'x_fistula_eso': return v.dest === 'aerea' || v.dest === 'pleura' ? 'Fístula esofágica hacia ' + (v.dest === 'aerea' ? 'la vía aérea' : 'la pleura') + ': ' + H + 'multidisciplinaria, con estudio de imagen (TC).' : '';
      case 'duo_papila_salida': return v.mat === 'pus' ? 'Salida de pus por la papila: evaluar colangitis aguda y drenaje biliar urgente, con equipo tratante.' : '';
    }
    return ce ? 'Cuerpo extraño no extraído' + (v.tipo === 'pila' ? ' (pila de botón)' : '') + ': ' + H + 'urgente con equipo tratante para nuevo intento de extracción o resolución quirúrgica.' : '';
  }
  function sevInfo(ctx) {
    var S = (ctx && ctx.sections) || {}, o = { perf: false, bleedNC: false, fail: false, failVar: false, hdb: false };
    var VV = (ctx && ctx.values) || {};
    o.grave = [];
    // «Eventos adversos → Perforación» vale lo mismo que la tarjeta de complicación (no dice si se cerró)
    if (['eda_datos', 'col_datos'].some(function (k) { return arr((VV[k] || {}).eventos).indexOf('perfo') >= 0; })) o.perf = o.perfEv = true;
    Object.keys(S).forEach(function (k) {
      ((S[k] && S[k].findings) || []).forEach(function (f) {
        if (!f || !f.fid) return;
        var v = f.v || {}, gl = graveLine(k, f, S);
        if (gl) o.grave.push(gl);
        if (f.fid === 'tx_stent' && v.tipo === 'gastroduodenal') o.stentGD = true;
        if (f.fid === 'proc_complicacion' && v.tipo === 'perforacion') o.perfCard = true;
        if (f.fid === 'proc_complicacion') { if (v.tipo === 'perforacion') { o.perf = true; if (v.cierre === 'no') o.perfOpen = true; } else if (v.tipo === 'sangrado' && v.control === 'no') o.bleedNC = true; }
        if (f.fid === 'tx_stent' && (!has(v.tipo) || v.tipo === 'esofágica')) o.stentEso = true;
        if (f.fid === 'tx_stent_col' && v.ind === 'puente') o.stentPuente = true;
        if ((f.fid === 'col_polipo' || f.fid === 'col_lst') && v.lecho === 'diana' && !(Number(v.clips) > 0) && (v.reseccion || v.manejo) !== 'no') o.diana = true;
        if (f.fid === 'tx_rfa') o.rfa = true;
        if (f.fid === 'tx_descompresion') o.descomp = v;
        if (/^hem_/.test(f.fid) && (v.tx_res === 'persiste' || v.tx_res === 'parcial')) { o.fail = true; if (/^hem_varices/.test(f.fid)) o.failVar = true; }
        if (COL_SECS.indexOf(k) >= 0) {
          if ((f.fid === 'hem_diverticular' || f.fid === 'hem_ulcera_rectal') && HDB_STIG.test(v.estado || '')) o.hdb = true;
          else if (f.fid === 'hem_pospolipectomia' || f.fid === 'hem_dieulafoy_col') o.hdb = true;
          else if (f.fid === 'hem_actinica' && has(v.sangrado) && v.sangrado !== 'no') o.hdb = true;
          else if (f.fid === 'hem_restos_colon' && (v.tipo === 'roja' || v.tipo === 'oscura')) o.hdb = true;
        }
      });
    });
    o.any = o.perf || o.bleedNC || o.fail;
    return o;
  }
  // obstáculo que el equipo no logró franquear (esofago.js)
  function noPasa(ctx) { var A = typeof window !== 'undefined' && window.EndoAlcance; return !!(A && A.eda && A.eda(ctx)); }
  // Indicaciones específicas según terapia (cada una es una línea numerada)
  // hemostasia no lograda (sangrado persistente o hemostasia parcial): conducta de rescate, sin realimentar (ESGE 2021; Baveno VII)
  function rescueLine(vari) {
    return 'Hemostasia endoscópica incompleta (sangrado persistente o hemostasia parcial): régimen cero, reanimación y evaluación inmediata con equipo tratante de ' + (vari ? 'taponamiento con balón o prótesis esofágica como puente a TIPS de rescate.' : 'nueva terapia endoscópica, angiografía con embolización transarterial o cirugía.');
  }
  // HEM-15 (Lucho): en el pie solo las órdenes (régimen, IBP, ceftriaxona, vasoactivo); umbral transfusional, esquema de IBP EV
  // y criterios de TIPS preventivo van a la hoja para el médico (ulcMed y la línea de TIPS en altaLines)
  function ulcLines(hosp, ure, fail) {
    if (fail) return [
      'Inhibidor de bomba de protones en dosis altas endovenoso.',
      'Control seriado de hemoglobina y vigilancia hemodinámica.',
    ];
    return [
      'Inhibidor de bomba de protones en dosis altas endovenoso por 72 horas; luego oral cada 12 horas hasta completar 14 días y posteriormente una vez al día según etiología.',
      'Régimen cero durante 6 horas; luego, sin signos de resangrado, régimen líquido y progresar según tolerancia.',
      'Control seriado de hemoglobina y vigilancia de signos de resangrado (hematemesis, melena, inestabilidad hemodinámica)' + (hosp ? '; ante resangrado, avisar para nueva EDA.' : '.'),
      'Suspender AINE (p. ej., ibuprofeno, diclofenaco, naproxeno, ketoprofeno, ketorolaco).' + (ure === 'pos' ? ' ' + HP_POS : ''),
    ];
  }
  function ulcMed(ure, fail) {
    if (fail) return ['Úlcera con hemostasia endoscópica incompleta: inhibidor de bomba de protones (IBP) en bolo de 80 mg EV, seguido de infusión continua de 8 mg/h; umbral transfusional restrictivo: Hb < 7 g/dL (< 8 g/dL en cardiopatía) (ESGE 2021).'];
    return ['Úlcera de alto riesgo: inhibidor de bomba de protones (IBP) en dosis altas por 72 horas, bolo de 80 mg EV seguido de infusión continua de 8 mg/h o de dosis altas intermitentes (40 mg EV cada 12 horas o más frecuente); luego IBP oral cada 12 horas hasta completar 14 días y posteriormente una vez al día según etiología. Umbral transfusional restrictivo: Hb < 7 g/dL (< 8 g/dL en cardiopatía) (ESGE 2021).' +
      (ure === 'pos' ? '' : ' Estudio de Helicobacter pylori si no se realizó; un resultado negativo durante la hemorragia aguda debe confirmarse en forma diferida.')];
  }
  var HP_POS = 'Tratamiento de erradicación de Helicobacter pylori (test de ureasa positivo en este examen) y confirmación de la erradicación con test de urea en aire espirado o antígeno fecal, al menos 4 semanas post-tratamiento y 2 semanas sin IBP (Maastricht VI 2022).';
  var VAR_ERR = 'Várices erradicadas: EDA de control en 3 a 6 meses y luego cada 6 a 12 meses, para pesquisa de recurrencia.';
  function ligLines(varHDA, ulc, withCtrl, sinLig, fail, err) {
    var out = [];
    if (fail) return ['Profilaxis antibiótica: ceftriaxona 1 g EV cada 24 horas, hasta por 7 días.', 'Mantener fármaco vasoactivo (terlipresina, somatostatina u octreótido).'];
    // auditoría v1.2.45: el aviso de dolor retroesternal/disfagia va con la ligadura, no con el betabloqueo
    if (!ulc) out.push('Régimen líquido frío durante 24 horas post-ligadura; luego progresar a régimen liviano.' + (varHDA ? '' : ' Puede presentar dolor retroesternal o disfagia leve transitoria.'));
    if (varHDA) {
      out.push('Profilaxis antibiótica: ceftriaxona 1 g EV cada 24 horas, hasta por 7 días.');
      out.push('Mantener fármaco vasoactivo (terlipresina, somatostatina u octreótido) por 2 a 5 días.');
      out.push('Al suspender el vasoactivo, betabloqueo no selectivo (propranolol) o carvedilol según indicación de equipo tratante, asociado a ' + (sinLig ? 'terapia endoscópica' : 'ligadura') + ' (profilaxis secundaria).');
    } else out.push('Betabloqueo no selectivo (propranolol) o carvedilol según indicación de médico tratante.' + (ulc ? ' Puede presentar dolor retroesternal o disfagia leve transitoria.' : ''));
    if (withCtrl) out.push(err ? VAR_ERR : sinLig ? 'Nueva EDA para continuar el tratamiento endoscópico de las várices, según equipo tratante.' : 'Nueva EDA con ligadura en 2 a 4 semanas, hasta la erradicación de las várices.');
    return out;
  }

  EndoApp.section({
    id: 'alta', exam: 'both', order: 90, title: 'Indicaciones al alta',
    kind: 'footer',
    fields: [
      Object.defineProperty({ id: 'ind', label: 'Indicaciones', type: 'multi', default: ['liviano', 'sedacion', 'urgencia', 'control'], wide: true, topN: 5, topDef: ['liviano', 'sedacion', 'urgencia', 'control', 'biopsias', 'ibp', 'hp', 'liquido', 'sinresiduo', 'anticoag'] }, 'options', {
        enumerable: true, get: function () { return curExam() === 'colono' ? ALTA.filter(function (o) { return !ALTA_EDA[o.v]; }) : ALTA; } }),
      { id: 'paciente', label: 'Paciente', type: 'chips', default: 'auto', options: [
        { v: 'auto', label: 'Automático', hint: 'Hospitalizado si hay contexto hospitalizado/urgencia/UCI/pabellón en Datos del examen, si la indicación es HDA, o hay úlcera Forrest Ia-IIb o ligadura en contexto de sangrado; si no, ambulatorio' },
        { v: 'amb', label: 'Ambulatorio', hint: 'Alta a domicilio: signos de alarma → Servicio de Urgencias' },
        { v: 'hosp', label: 'Hospitalizado', hint: 'Indicaciones post-procedimiento para la sala: avisar a equipo tratante ante signos de alarma' }] },
      { id: 'auto_tx', label: 'Sugerir indicaciones según terapia', type: 'bool', default: true, hint: 'Agrega automáticamente las indicaciones de úlcera de alto riesgo tratada / post-ligadura de várices cuando esos hallazgos están en el informe' },
      { id: 'ibp_dosis', label: 'IBP: fármaco y dosis', type: 'text', placeholder: 'omeprazol 20 mg cada 12 h, 30 min antes de desayuno y cena, por 8 semanas',
        show: function (v) { return arr(v.ind).indexOf('ibp') >= 0; } },
      { id: 'anticoag', label: 'Anticoagulación', type: 'chips',
        options: [{ v: 'tratante', label: 'Según tratante', hint: 'Suspender/reiniciar según indicación de médico tratante' },
          { v: 'reiniciar', label: 'Reiniciar en X días' }, { v: 'mantener', label: 'Mantener sin cambios' }],
        default: 'tratante', show: function (v) { return arr(v.ind).indexOf('anticoag') >= 0; } },
      { id: 'anticoag_dias', label: 'Reiniciar en', type: 'num', unit: 'días', min: 0, max: 30, default: 3,
        show: function (v) { return arr(v.ind).indexOf('anticoag') >= 0 && v.anticoag === 'reiniciar'; } },
      { id: 'atb', label: 'Antitrombóticos del paciente', type: 'multi', options: ATB, default: [],
        hint: 'Si se marca alguno, se agrega un recordatorio orientativo de reinicio según la terapéutica realizada (ESGE/BSG 2021)',
        show: function (v) { return arr(v.ind).indexOf('anticoag') >= 0 || arr(v.atb).length > 0; } },
      { id: 'atb_dias', label: 'Reinicio AVK/ACOD', type: 'num', unit: 'días', min: 0, max: 30, default: '', placeholder: 'auto',
        hint: 'Vacío: con terapéutica de alto riesgo hemorrágico, AVK la noche del procedimiento y ACOD a los 2-3 días; si bajo riesgo, AVK sin cambios y ACOD solo omitiendo la dosis de la mañana',
        show: function (v) { var a = arr(v.atb); return a.indexOf('avk') >= 0 || a.indexOf('acod') >= 0; } },
      { id: 'control', label: 'Plazo del control', type: 'chips', options: CONTROL, default: 'auto',
        show: function (v) { return arr(v.ind).indexOf('control') >= 0; } },
      { id: 'control_txt', label: 'Intervalo editado', type: 'text', wide: true, placeholder: 'ej. Colonoscopia de control en 3 años por antecedente familiar de cáncer colorrectal',
        hint: 'Reemplaza el intervalo sugerido; vacío = se mantiene el sugerido',
        show: function (v) { return arr(v.ind).indexOf('control') >= 0 && v.control === 'editar'; } },
      { id: 'control_col', label: 'Control de la colonoscopia', type: 'chips', options: CONTROL_COL, default: '',
        hint: 'Solo en EDA + colonoscopia: «Igual» = un control para ambos; otro valor = el chip de arriba queda para la EDA y este para la colonoscopia',
        show: function (v, ctx) { return arr(v.ind).indexOf('control') >= 0 && v.control !== 'editar' && ((ctx && ctx.combined) || curExam() === 'ambos'); } },
      { id: 'otra', label: 'Otra indicación', type: 'text', placeholder: 'texto libre', wide: true },
    ],
    text: function (v, h, ctx) { return altaLines(v, h, ctx).pac; },
    conclNormal: function () { return null; },
  });

  // Indicaciones al alta (paciente) y recomendaciones según hallazgos (médico, hoja aparte; Lucho, v1.2.33)
  function altaLines(v, h, ctx) {
      v = v || {};
      var sel = arr(v.ind), out = [];
      var ex = examsNow(ctx), col = ex.indexOf('colono') >= 0, eda = ex.indexOf('eda') >= 0;
      var ci = col ? colInfo(ctx) : null;
      var tx = ci && (ci.resected || ci.resOtra); // resOtra: subepitelial o displasia en EII resecadas
      var nFr = (ctx && ctx.nFrascos) || 0;
      var nFrE = edaFrascos(ctx, nFr); // solo frascos de la EDA (en el combinado, las piezas del colon no son "biopsias")
      var histo = ci && ci.F.some(function (f) { var x = f.v || {}; return (f.fid === 'col_polipo' && x.reseccion !== 'no' && has(x.reseccion) && x.recup !== 'no') || (f.fid === 'col_polipos_mult' && has(x.reseccion) && x.reseccion !== 'no' && x.recup !== 'no') || (f.fid === 'col_lst' && has(x.manejo) && x.manejo !== 'no' && x.recup !== 'no') || (f.fid === 'col_cicatriz' && x.scar === 'con' && has(x.rec_tto) && x.rec_tto !== 'no' && x.rec_tto !== 'APC' && x.recup !== 'no'); });
      // retirar histología: automático si hay piezas recuperadas aunque no se hayan creado frascos
      if (histo && sel.indexOf('biopsias') < 0) sel = sel.concat('biopsias');
      var ei = eda ? edaInfo(ctx) : null;
      if (ei) ei.sinBx = !nFrE;
      var autoTx = v.auto_tx !== false;
      if (ei && autoTx && ei.ulcHR && sel.indexOf('ulcera_ar') < 0) sel = sel.concat('ulcera_ar');
      if (ei && autoTx && (ei.lig || ei.varHDA) && sel.indexOf('varices_lig') < 0) sel = sel.concat('varices_lig');
      if (ei && autoTx && ei.gep && sel.indexOf('gep') < 0) sel = sel.concat('gep');
      // contexto hospitalizado / urgencia / UCI / pabellón marcado en Datos del examen
      var cxv = (ctx && ctx.values) || {}, cxe = ((eda && cxv.eda_datos) || {}).contexto, cxc = ((col && cxv.col_datos) || {}).contexto;
      var cx = (cxe && cxe !== 'ambulatorio') ? cxe : (cxc || cxe);
      var hosp = v.paciente === 'hosp' || (v.paciente !== 'amb' && ((!!cx && cx !== 'ambulatorio') || (!!ei && (ei.hda || ei.ulcHR || ei.varHDA || ei.caust || ei.stig || ei.pila === 'ulcera'))));
      // perforación o sangrado inmediato no controlado: paciente hospitalizado, sin dieta ambulatoria (ESGE 2020, perforaciones iatrogénicas)
      var sev = sevInfo(ctx), sevComp = sev.perf || sev.bleedNC || sev.grave.length > 0;
      if ((sevComp || sev.fail || sev.hdb || sev.descomp) && v.paciente !== 'amb') hosp = true;
      if (arr(v.atb).length && sel.indexOf('anticoag') < 0) sel = sel.concat('anticoag');
      var has_ = function (k) { return sel.indexOf(k) >= 0; };
      var ctrlEd = v.control === 'editar' && h.has(v.control_txt);
      var ctrlAuto = has_('control') && (!h.has(v.control) || v.control === 'auto' || (v.control === 'editar' && !ctrlEd));
      // cáusticos Zargar ≥ IIb y post-dilatación (EDA): indicaciones propias que reemplazan la dieta genérica
      var caustTx = !!(ei && autoTx && ei.caust), dilTx = !!(ei && autoTx && ei.dil) && !sevComp, pilaTx = !!(ei && autoTx && ei.pila) && !sevComp && !sev.fail;
      if (sev.fail) out.push(rescueLine(sev.failVar));
      else if (sevComp) out.push('Régimen cero hasta evaluación por equipo tratante.');
      if (caustTx) out.push('Ingesta de cáusticos con lesión Zargar ' + ei.caust + ': hospitalización para observación; régimen cero inicial y realimentación según evolución y tolerancia (considerar sonda nasoenteral bajo visión endoscópica si no tolera vía oral); inhibidor de bomba de protones EV; vigilar signos de perforación (dolor torácico o abdominal intenso, fiebre, enfisema subcutáneo).');
      else if (ei && autoTx && ei.caustLow) out.push('Ingesta de cáusticos con lesión Zargar ' + ei.caustLow + ' (bajo riesgo de estenosis): realimentación precoz con régimen líquido y progresión a régimen blando según tolerancia; EDA de control solo si aparece disfagia u odinofagia persistente.');
      else if (pilaTx) out.push(ei.pila === 'ulcera' ? 'Pila de botón con úlcera esofágica: hospitalización para observación; régimen cero inicial y realimentación con régimen líquido según evolución y tolerancia, indicada por equipo tratante.' : 'Pila de botón con lesión superficial del esófago: régimen líquido durante 24 horas y luego régimen blando según tolerancia; consultar de inmediato ante dolor torácico, fiebre, vómitos con sangre o dificultad para tragar.');
      else if (sev.stentEso && autoTx && !sevComp && !sev.fail) out.push('Prótesis esofágica: régimen líquido durante el primer día y luego progresar a régimen blando; comer sentado, en porciones pequeñas, masticar bien, evitar alimentos fibrosos o en trozos grandes y beber líquido durante y después de las comidas. Es esperable dolor torácico o sensación de cuerpo extraño durante los primeros días; consultar ante dolor intenso, fiebre, vómitos con sangre o reaparición de la dificultad para tragar.');
      else if (sev.rfa && autoTx && !sevComp && !sev.fail) out.push('Post-ablación por radiofrecuencia: régimen líquido durante 24 horas y luego régimen blando por algunos días; inhibidor de bomba de protones en dosis doble (cada 12 horas) y analgesia según indicación. Es esperable dolor torácico o dolor al tragar durante algunos días; consultar ante fiebre, dolor intenso, vómitos con sangre o dificultad progresiva para tragar.');
      else if (sev.stentGD && autoTx && !sevComp && !sev.fail) out.push('Prótesis gastroduodenal: iniciar con régimen líquido y progresar a régimen blando, sin residuos, según tolerancia e indicación de equipo tratante; consultar ante vómitos persistentes, dolor abdominal intenso, fiebre o vómitos con sangre.');
      else if (dilTx) out.push('Post-dilatación: régimen cero durante 2 horas, luego líquidos y régimen blando por 24 horas; consultar de inmediato ante dolor torácico o abdominal intenso, fiebre, dificultad respiratoria o enfisema subcutáneo (sospecha de perforación).');
      // recomendaciones según hallazgos (hoja para el médico): siempre se calculan, aunque "Control" no esté marcado
      // TERAP-18: en el combinado, «Control de la colonoscopia» distinto de «Igual» separa los controles (el chip «Control» queda para la EDA)
      var ctrlCol = col && eda && has_('control') && !ctrlEd && h.has(v.control_col) ? String(v.control_col) : '';
      var ctrlFix = (ctrlCol ? 'EDA de control en ' : col && !eda ? 'Colonoscopia de control en ' : col && eda ? 'EDA y colonoscopia de control en ' : 'EDA de control en ') + v.control + '.';
      var ctrlFixCol = ctrlCol && ctrlCol !== 'auto' ? 'Colonoscopia de control en ' + ctrlCol + '.' : '';
      var med = [];
      // intervalo manual (fijo o editado): reemplaza solo las líneas de intervalo; se mantienen las conductas de los hallazgos
      var ctrlMan = ctrlEd || (has_('control') && !ctrlAuto);
      var colMan = ctrlCol ? !!ctrlFixCol : ctrlMan;
      var IVL = /^(Próxima colonoscopia|Pieza no recuperada|Intervalo|Próximo control|Según histología(?!.*coloproctología)|Control endoscópico del sitio|Repetir colonoscopia|Vigilancia de lesiones gástricas|Vigilancia endoscópica|Metaplasia intestinal limitada|Atrofia\/metaplasia leve|TNE gástrico tipo 1|Barrett sin displasia|Segmento columnar|Nueva EDA con ligadura|Várices erradicadas|Resección incompleta)/;
      if (ctrlEd) med.push(h.sent(String(v.control_txt).trim()));
      else if (ctrlMan) med.push(ctrlFix);
      if (ctrlFixCol) med.push(ctrlFixCol);
      if (ei) med.push.apply(med, edaControl(ei).filter(function (x) { return !ctrlMan || !IVL.test(x); }));
      if (col) { var cc = colControl(ci); if (cc && !(colMan && IVL.test(cc))) med.push(cc); med.push.apply(med, ci.recs); }

      if (sev.perf) med.unshift('Perforación iatrogénica' + (sev.perfEv && !sev.perfCard ? ': hospitalización, régimen cero, antibióticos endovenosos, estudio de imagen (TC) y evaluación por cirugía' : sev.perfOpen ? ' no cerrada endoscópicamente: evaluación quirúrgica de urgencia' : ' cerrada endoscópicamente: hospitalización, régimen cero, antibióticos endovenosos, estudio de imagen (TC) y evaluación por cirugía') + ' (ESGE 2020, perforaciones iatrogénicas).');
      if (sev.bleedNC) med.unshift('Sangrado inmediato post-procedimiento no controlado endoscópicamente: hospitalización, reanimación y evaluación urgente de nueva terapia endoscópica, angiografía con embolización o cirugía, con equipo tratante.');
      med.unshift.apply(med, sev.grave);
      med = med.filter(function (x, i) { return has(x) && x !== 'Control con médico tratante.' && med.indexOf(x) === i; });
      if (sev.failVar) med = med.filter(function (x) { return !/^Nueva EDA (con ligadura|para continuar)/.test(x); });
      if (sev.rfa) med = med.filter(function (x) { return !/^(Intervalo provisorio, según histología pendiente: EDA de vigilancia|Barrett sin displasia:)/.test(x); });
      if (sev.rfa) med.push('Ablación por radiofrecuencia de Barrett: nueva sesión en 2 a 3 meses hasta la erradicación completa de la metaplasia intestinal; luego vigilancia endoscópica post-ablación (ESGE 2023).');
      if (sev.diana) med.push('Signo de diana en el lecho de resección (lesión de la muscular propia) sin cierre registrado: cierre del defecto con clips y observación clínica (ESGE 2024).');
      if (sev.stentPuente) med.push('Prótesis colónica como puente a cirugía: resección quirúrgica electiva en aproximadamente 2 semanas (ESGE 2020, prótesis colónicas).');
      if (sev.descomp && sev.descomp.dx !== 'ogilvie') med.unshift(sev.descomp.mucosa === 'isquemia' || sev.descomp.mucosa === 'necrosis' || !sev.descomp.logrado || sev.descomp.dx === 'ciego' ? 'Vólvulo ' + (sev.descomp.dx === 'ciego' ? 'de ciego' : 'de sigmoides') + (sev.descomp.mucosa === 'isquemia' || sev.descomp.mucosa === 'necrosis' ? ' con signos de isquemia/necrosis' : !sev.descomp.logrado ? ' sin descompresión efectiva' : '') + ': evaluación quirúrgica urgente (ASCRS 2021).' : 'Vólvulo de sigmoides descomprimido endoscópicamente: mantener hospitalizado y evaluar sigmoidectomía electiva en la misma hospitalización, por el alto riesgo de recurrencia (ASCRS 2021).');
      // TERAP-14 (Lucho): la re-ligadura / control de várices va solo en el pie (ligLines) y no se repite en la hoja para el médico
      if (eda && has_('varices_lig') && !sev.failVar) med = med.filter(function (x) { return !/^(Nueva EDA (con ligadura|para continuar el tratamiento endoscópico)|Várices erradicadas:)/.test(x); });
      var dietTx = sevComp || sev.fail || ((sev.stentEso || sev.stentGD || sev.rfa) && autoTx) || has_('ulcera_ar') || has_('varices_lig') || caustTx || !!(ei && autoTx && ei.caustLow) || dilTx || pilaTx || has_('gep') || (((ctx && ctx.sections && ctx.sections.eda_proc) || {}).findings || []).some(function (f) { return f.fid === 'tx_sny'; }); // la dieta va en la indicación específica
      // antitrombóticos: el pie del paciente sin citas de guías; la versión con guías va a la hoja médica (TERAP-15)
      var atbOut = function (line) {
        if (!has(line)) return;
        med.push(line);
        out.push(line.replace(/^Antitrombóticos \(orientativo, según médico tratante; ESGE\/BSG 2021\): /, 'Antitrombóticos (según indicación de su médico tratante): ').replace(/^(Antitrombóticos: manejo individual con el equipo tratante según riesgo trombótico) \([^)]*\)/, '$1').replace('; en general (ESGE/BSG 2021): ', '; en general: '));
      };
      ALTA.forEach(function (o) {
        if (!has_(o.v)) return;
        if (!eda && ALTA_EDA[o.v]) return;
        switch (o.v) {
          case 'ulcera_ar': out.push.apply(out, ulcLines(hosp, ei && ei.ureasa, sev.fail && !sev.failVar).filter(function (x) { return !(sev.fail || sevComp) || !/^Régimen cero durante/.test(x); })); med.push.apply(med, ulcMed(ei && ei.ureasa, sev.fail && !sev.failVar)); break;
          case 'varices_lig':
            out.push.apply(out, ligLines(!!(ei && ei.varHDA) || (hosp && !(ei && ei.lig)), has_('ulcera_ar') || sevComp || !!(ei && !ei.lig && (ei.varTx || ei.varNoTx)), true, !!(ei && !ei.lig && (ei.varTx || ei.varNoTx)), sev.failVar, !!(ei && ei.varErr)));
            if ((!!(ei && ei.varHDA) || (hosp && !(ei && ei.lig))) && !sev.failVar) med.push('Hemorragia variceal: evaluar TIPS preventivo (idealmente dentro de 72 horas) si Child-Pugh C < 14 puntos o B > 7 con sangrado activo en la endoscopia.');
            break;
          case 'liviano':
            if (dietTx) break;
            if (hosp && ei && ei.stig) { out.push('Régimen cero hasta evaluación por equipo tratante.'); break; }
            if (eda && (((ctx && ctx.values && ctx.values.eda_datos) || {}).intubado)) { out.push('Alimentación según indicación del equipo de UCI.'); break; }
            if (eda && noPasa(ctx)) { out.push('Alimentación según indicación de equipo tratante, por la obstrucción al paso descrita.'); break; }
            if (hosp) { out.push('Reiniciar alimentación con régimen liviano, según indicación de equipo tratante.'); break; }
            if (has_('liquido') || has_('sinresiduo')) break; // lo cubren las indicaciones más específicas
            out.push('Régimen liviano durante las próximas 8 horas; luego retomar su alimentación habitual.'); break;
          case 'liquido': if (dietTx) break; out.push('Régimen líquido durante las primeras 24 horas post-terapia; luego progresar a régimen liviano' + (has_('sinresiduo') ? ' sin residuos por 48 horas' : '') + '.'); break;
          case 'sinresiduo': if (!has_('liquido')) out.push('Régimen liviano sin residuos durante las próximas 48 horas.'); break;
          case 'sedacion': if (hosp) { out.push('Vigilancia post-sedación con control de signos vitales hasta la recuperación completa.'); break; } out.push('Reposo relativo. No conducir vehículos, operar maquinaria ni firmar documentos durante las próximas 12 horas (sedación).'); break;
          case 'urgencia':
            if (hosp) out.push('Avisar a médico tratante o de turno ante ' + (eda ? 'hematemesis, melena, ' : '') + (col ? 'sangrado rectal, ' : '') + 'hipotensión, taquicardia, dolor abdominal' + (eda ? ' o torácico' : '') + ' intenso, distensión abdominal o fiebre.');
            else if (col && !eda) out.push((tx ? 'Puede presentar escasa sangre en las deposiciones; ' : 'Es esperable leve distensión abdominal y eliminación de gases durante las primeras horas; ') +
              'consultar en Servicio de Urgencias en caso de dolor abdominal intenso o progresivo, distensión abdominal marcada, fiebre o sangrado rectal abundante' + (tx ? ' (puede presentarse hasta 2 semanas después de la polipectomía)' : '') + '.');
            else if (col && eda) out.push((tx ? 'Puede presentar escasa sangre en las deposiciones; consultar' : 'Consultar') + ' en Servicio de Urgencias en caso de dolor abdominal intenso, distensión abdominal marcada, vómitos con sangre, deposiciones negras o sangrado rectal abundante, o fiebre' + (tx || (ei && (ei.lig || ei.resEDA)) ? ' (puede presentarse sangrado hasta 2 semanas después ' + [tx ? 'de la polipectomía' : '', ei && ei.resEDA ? 'de la resección' : '', ei && ei.lig ? 'de la ligadura' : ''].filter(has).join(' o ') + ')' : '') + '.');
            else out.push('Consultar en Servicio de Urgencias en caso de dolor abdominal o torácico intenso, vómitos con sangre, deposiciones negras o fiebre' + (ei && ei.resEDA && !ei.lig ? ' (puede presentarse sangrado hasta 2 semanas después de la resección)' : '') + (ei && ei.lig ? ' (puede presentarse sangrado por úlcera post-ligadura hasta 2 semanas después)' : '') + '.');
            break;
          case 'biopsias':
            if (patSum()) break; // ya se ingresó el resultado de Anatomía Patológica: no pedir retirarlo
            if (hosp) { out.push((histo && !(eda && nFrE)) || (ei && ei.resEDA) ? 'Resultado del estudio histológico a seguimiento por equipo tratante.' : 'Resultado de biopsias a seguimiento por equipo tratante.'); break; }
            out.push((histo && !(eda && nFrE)) || (ei && ei.resEDA) ? 'Retirar resultado del estudio histológico en 10 días hábiles y controlar con médico tratante.' : 'Retirar resultado de biopsias en 10 días hábiles y controlar con médico tratante.'); break;
          case 'ibp': if (has_('ulcera_ar') && !h.has(v.ibp_dosis)) break; out.push(h.has(v.ibp_dosis) ? h.sent('Inhibidor de bomba de protones:', String(v.ibp_dosis).replace(/\.\s*$/, '')) : 'Inhibidor de bomba de protones según indicación de médico tratante.'); break;
          case 'hp': out.push('Tratamiento de erradicación de Helicobacter pylori según resultado de test de ureasa y/o biopsias; confirmar erradicación con test de urea en aire espirado o antígeno fecal, al menos 4 semanas post-tratamiento y 2 semanas sin IBP.'); break;
          case 'anticoag':
            if (v.anticoag !== 'reiniciar' && v.anticoag !== 'mantener' && arr(v.atb).length) { atbOut(atbLine(v, h, txRisk(ctx), ei, sev.hdb)); break; }
            if (v.anticoag === 'reiniciar' && h.has(v.anticoag_dias)) out.push('Reiniciar anticoagulación/antiagregación en ' + h.num(v.anticoag_dias) + (Number(v.anticoag_dias) === 1 ? ' día' : ' días') + ', según indicación de médico tratante.');
            else if (v.anticoag === 'mantener') out.push('Mantener terapia anticoagulante/antiagregante sin cambios.');
            else if (v.anticoag !== 'reiniciar' && v.anticoag !== 'mantener' && ei && (ei.hda || ei.ulcHR || ei.varBleed || ei.stig)) atbOut(atbHda(null, false, !!((ei.varBleed || ei.varHDA) && !ei.ulcHR && !ei.stig)));
            else if (v.anticoag !== 'reiniciar' && v.anticoag !== 'mantener' && sev.hdb) atbOut(atbHda(null, true));
            else if (txRisk(ctx).length) atbOut('Suspender o reiniciar terapia anticoagulante/antiagregante según indicación de médico tratante; en general (ESGE/BSG 2021): ' + (txRisk(ctx).some(function (x) { return x === 'disección submucosa' || x === 'mucosectomía' || x === 'papilectomía'; }) ? 'aspirina, evaluar suspensión transitoria según riesgo trombótico y reinicio según hemostasia' : 'aspirina en prevención secundaria, continuar') + '; clopidogrel/P2Y12, reiniciar hasta 5 días post-procedimiento según riesgo trombótico; warfarina/AVK, reiniciar la noche del procedimiento; ACOD, reiniciar 2 a 3 días después de terapéutica de alto riesgo hemorrágico (' + txRisk(ctx).slice(0, 2).join(' y ') + ').');
            else out.push('Suspender o reiniciar terapia anticoagulante/antiagregante según indicación de médico tratante.');
            break;
          case 'gep': out.push('Cuidados de gastrostomía: iniciar alimentación por sonda según protocolo (habitualmente a las 4-6 horas), curación diaria del sitio de inserción, girar la sonda y verificar la marca externa diariamente; consultar ante dolor, fiebre, filtración o enrojecimiento periostomal.'); break;
          case 'control':
            // el intervalo y la conducta según hallazgos van en la hoja aparte para el médico (med)
            if (ctrlEd) out.push(h.sent(String(v.control_txt).trim()));
            else if (ctrlAuto) { if (ctrlFixCol) out.push(ctrlFixCol); if (sev.fail) break; if (patSum() || (!has_('biopsias') && !nFr)) out.push(med.length ? 'Control con médico tratante, con este informe y la hoja de recomendaciones para el médico.' : 'Control con médico tratante.'); }
            else { out.push(ctrlFix); if (ctrlFixCol) out.push(ctrlFixCol); }
            break;
        }
      });
      if (h.has(v.otra)) out.push(h.sent(v.otra));
      // sin duplicados exactos
      out = out.filter(function (x, i) { return out.indexOf(x) === i; });
      var num = function (L) { return L.map(function (s, i) { return (i + 1) + '.- ' + s; }).join('\n'); };
      return { pac: num(out), med: num(med), medL: med };
  }
  // Hoja aparte para el médico: no se copia ni se imprime con el informe (botones propios en la vista previa)
  EndoApp.section({
    id: 'recmed', exam: 'both', order: 95, title: 'Recomendaciones para el médico', kind: 'footer', med: true,
    fields: [{ id: 'otra', label: 'Otra recomendación para el médico', type: 'text', placeholder: 'texto libre', wide: true }],
    text: function (v, h, ctx) {
      var av = (ctx && ctx.values && ctx.values.alta) || { ind: ['control'], control: 'auto', auto_tx: true };
      var L = altaLines(av, h, ctx).medL.slice();
      if (h.has(v.otra)) L.push(h.sent(v.otra));
      return L.map(function (s, i) { return (i + 1) + '.- ' + s; }).join('\n');
    },
    conclNormal: function () { return null; },
  });

  // =====================================================================
  // HALLAZGOS
  // =====================================================================
  var BOTH = ['eda_proc', 'col_proc'];
  var GRP = 'Terapéutica endoscópica';

  // ---------- Dilatación ----------
  var DIL_MET = [
    { v: 'tts', label: 'Balón TTS', hint: 'Balón hidroneumático a través del canal (CRE), dilatación radial controlada por presión', txt: 'balón hidroneumático TTS (through-the-scope)' },
    { v: 'savary', label: 'Bujías Savary', hint: 'Bujías Savary-Gilliard sobre guía metálica; fuerza radial y axial. Regla de tres: no más de 3 bujías sobre la primera con resistencia', txt: 'bujías de Savary-Gilliard sobre guía metálica' },
    { v: 'neumatico', label: 'Balón neumático (acalasia)', hint: 'Balón Rigiflex 30/35/40 mm sobre guía, para acalasia, idealmente con fluoroscopia', txt: 'balón neumático tipo Rigiflex sobre guía' },
  ];
  var DIL_ETIO = [
    { v: 'péptica', label: 'Péptica' }, { v: 'anastomótica', label: 'Anastomótica' }, { v: 'cáustica', label: 'Cáustica' },
    { v: 'post-radioterapia', label: 'Post-radioterapia' }, { v: 'post-resección endoscópica', label: 'Post-ESD/EMR' },
    { v: 'de la manga gástrica', label: 'Manga gástrica' }, { v: 'por esofagitis eosinofílica', label: 'Esofagitis eosinofílica' }, { v: 'inflamatoria (enfermedad de Crohn)', label: 'Crohn' },
    { v: 'schatzki', label: 'Anillo de Schatzki', hint: 'Anillo mucoso fino en la UEG' }, { v: 'acalasia', label: 'Acalasia', hint: 'Dilatación neumática del EEI' },
  ];
  var DIL_ETIO_COL = [
    { v: 'anastomótica', label: 'Anastomótica' }, { v: 'inflamatoria (enfermedad de Crohn)', label: 'Crohn' },
    { v: 'diverticular', label: 'Diverticular' }, { v: 'isquémica', label: 'Isquémica' },
    { v: 'post-radioterapia', label: 'Post-radioterapia' }, { v: 'post-resección endoscópica', label: 'Post-ESD/EMR' },
  ];
  // balón neumático sin etiología: acalasia, salvo que el sitio sea gástrico o duodenal (estenosis de manga, píloro)
  function dilAcal(v) { return v.etio === 'acalasia' || (v.metodo === 'neumatico' && !has(v.etio) && !/g[aá]stric|cuerpo|antro|fondo|incisura|p[ií]l[oó]r|bulbo|duoden|anastomo/i.test(v.loc || '')); }
  function mkDil(col) {
    return {
    id: col ? 'tx_dilatacion_col' : 'tx_dilatacion', label: 'Dilatación endoscópica', group: GRP, where: [col ? 'col_proc' : 'eda_proc'],
    keywords: 'dilatacion estenosis balon tts cre savary bujia rigiflex acalasia schatzki anastomosis',
    fields: [
      { id: 'metodo', label: 'Método', type: 'chips', options: col ? DIL_MET.filter(function (o) { return o.v === 'tts'; }) : DIL_MET, default: 'tts' },
      { id: 'loc', label: 'Segmento', type: 'loc' },
      { id: 'etio', label: 'Etiología', type: 'chips', options: col ? DIL_ETIO_COL : DIL_ETIO },
      { id: 'calibre', label: 'Calibre estimado de la estenosis', type: 'size' },
      { id: 'd_ini', label: 'Diámetro inicial', type: 'num', unit: 'mm', min: 5, max: 40, hint: 'Balón: diámetro inicial; Savary: nº de la primera bujía (mm; Fr = mm × 3)' },
      { id: 'd_fin', label: 'Diámetro final', type: 'num', unit: 'mm', min: 5, max: 40, default: '' },
      { id: 'seg', label: 'Tiempo de insuflación', type: 'num', unit: 's', default: 60, show: function (v) { return v.metodo !== 'savary'; } },
      { id: 'fluoro', label: 'Con fluoroscopia', type: 'bool', default: false },
      { id: 'resultado', label: 'Resultado', type: 'chips', default: 'paso',
        options: [{ v: 'paso', label: col ? 'Paso del colonoscopio' : 'Paso del endoscopio' }, { v: 'parcial', label: 'Mejoría parcial' }, { v: 'sin', label: 'Sin cambio' }] },
      { id: 'desgarro', label: 'Desgarro', type: 'chips', default: 'no',
        options: [{ v: 'no', label: 'Sin desgarro' }, { v: 'superficial', label: 'Superficial', hint: 'Desgarro mucoso superficial esperable, sangrado mínimo autolimitado' },
          { v: 'profundo', label: 'Profundo', hint: 'Desgarro profundo con exposición de muscular, sin perforación evidente' }] },
    ],
    text: function (v, h, ctx) {
      var met = pick(DIL_MET, v.metodo);
      var etio = v.etio === 'schatzki' ? 'anillo de Schatzki' : v.etio === 'acalasia' ? '' : (v.etio ? 'estenosis ' + v.etio : 'estenosis');
      var target = !col && dilAcal(v) ? 'del esfínter esofágico inferior' : h.join(etio ? 'de ' + etio : 'de estenosis', de(v.loc));
      var cal = h.has(v.calibre) ? ', de calibre estimado de ' + h.mm(v.calibre) : '';
      var unit = v.metodo === 'savary' ? 'bujía' : 'balón';
      var rango = '';
      if (h.has(v.d_ini) && h.has(v.d_fin) && Number(v.d_ini) !== Number(v.d_fin)) rango = 'en forma progresiva desde ' + h.mm(v.d_ini) + ' hasta ' + h.mm(v.d_fin);
      else if (h.has(v.d_fin)) rango = 'hasta ' + h.mm(v.d_fin);
      else if (h.has(v.d_ini)) rango = met ? ', de ' + h.mm(v.d_ini) + ' de diámetro' : 'con ' + unit + ' de ' + h.mm(v.d_ini);
      var t = (v.metodo !== 'savary' && h.has(v.seg)) ? ', manteniendo la insuflación durante ' + h.num(v.seg) + ' segundos' : '';
      var fl = v.fluoro ? 'bajo control fluoroscópico' : '';
      var s1 = h.sent('Se realiza dilatación', target + cal + (met || fl || rango ? ',' : ''), met ? 'con ' + met : '', fl, rango + t);
      var eq = col ? 'colonoscopio' : 'endoscopio';
      var res = { paso: 'Se logra adecuada apertura, permitiendo el paso del ' + eq, parcial: 'Se logra mejoría parcial del calibre, sin paso del ' + eq, sin: 'Sin cambio significativo del calibre' }[v.resultado] || '';
      var des = { no: 'sin desgarro mucoso', superficial: 'con desgarro mucoso superficial y sangrado mínimo autolimitado', profundo: 'con desgarro profundo' + (sevInfo(ctx).perf ? '' : ', sin evidencia de perforación') }[v.desgarro] || '';
      var s2 = res ? h.sent(res + (des ? ', ' + des : '')) : (des ? h.sent(des) : '');
      return h.join(s1, s2);
    },
    concl: function (v, h, ctx) {
      // resultado distinto del esperado: la conclusión no puede quedar en "dilatada" a secas
      // si el hallazgo dice «infranqueable», la conclusión aclara que tras dilatar sí se pasó
      var SS = (ctx && ctx.sections) || {}, cerr = ['esofago', 'estomago', 'piloro', 'duodeno', 'colon', 'recto'].some(function (k) { return ((SS[k] && SS[k].findings) || []).some(function (f) { var w = (f && f.v) || {}; return /^(no|infranqueable|no franqueable)$/.test(w.paso || '') || w.estenosis === 'infranqueable' || w.esten === 'no pasa'; }); });
      var rs = ({ paso: cerr ? ', con paso del ' + (col ? 'colonoscopio' : 'endoscopio') : '', parcial: ', con mejoría parcial del calibre', sin: ', sin mejoría del calibre' }[v.resultado] || '') + (v.desgarro === 'profundo' ? ', con desgarro profundo' + (sevInfo(ctx).perf ? '' : ' sin evidencia de perforación') : '');
      var base = (function () {
      var met = { tts: 'con balón TTS', savary: 'con bujías de Savary', neumatico: 'con balón neumático' }[v.metodo] || '';
      var hasta = h.has(v.d_fin) ? 'hasta ' + h.mm(v.d_fin) : '';
      if (!col && dilAcal(v)) return h.join('Acalasia: dilatación del esfínter esofágico inferior', met, hasta);
      // la estenosis o el anillo ya tienen su línea: no repetir el diagnóstico
      var ef = (!col && ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || [];
      if (ef.some(function (fi) { return fi && (fi.fid === 'eso_estenosis' || fi.fid === 'eso_schatzki'); })) return h.join('Dilatación endoscópica', met, hasta);
      if (v.etio === 'schatzki') return h.join('Anillo de Schatzki', en(v.loc), 'dilatado', met, hasta);
      return h.join(v.etio ? 'Estenosis ' + v.etio : 'Estenosis', en(v.loc), 'dilatada', met, hasta);
      })();
      return base + rs;
    },
    };
  }
  EndoApp.finding(mkDil(false));
  EndoApp.finding(mkDil(true));

  // ---------- Cuerpo extraño / impactación ----------
  var CE_TIPO = [
    { v: 'bolo', label: 'Impactación alimentaria', txt: 'impactación de bolo alimentario', c: 'Impactación de bolo alimentario' },
    { v: 'espina', label: 'Espina / hueso', txt: 'cuerpo extraño (espina/fragmento óseo)', c: 'Cuerpo extraño (espina/hueso)' },
    { v: 'moneda', label: 'Moneda', txt: 'cuerpo extraño (moneda)', c: 'Cuerpo extraño (moneda)' },
    { v: 'pila', label: 'Pila de botón', hint: 'Urgencia: extracción inmediata (<2 h) si está en esófago', txt: 'cuerpo extraño (pila de botón)', c: 'Cuerpo extraño (pila de botón)' },
    { v: 'protesis', label: 'Prótesis dental', txt: 'cuerpo extraño (prótesis dental)', c: 'Cuerpo extraño (prótesis dental)' },
    { v: 'punzante', label: 'Objeto punzante', txt: 'cuerpo extraño punzante', c: 'Cuerpo extraño punzante' },
    { v: 'iman', label: 'Imanes', txt: 'cuerpo extraño (imanes)', c: 'Cuerpo extraño (imanes)' },
    { v: 'otro', label: 'Otro', txt: 'cuerpo extraño', c: 'Cuerpo extraño' },
  ];
  var CE_DISP = [
    { v: 'roth', label: 'Red de Roth', txt: 'red de Roth' },
    { v: 'canastilla', label: 'Canastilla', txt: 'canastilla de Dormia' },
    { v: 'asa', label: 'Asa', txt: 'asa de polipectomía' },
    { v: 'raton', label: 'Pinza ratón', hint: 'Pinza diente de ratón (rat-tooth)', txt: 'pinza diente de ratón' },
    { v: 'caiman', label: 'Pinza caimán', txt: 'pinza caimán' },
    { v: 'push', label: 'Empuje al estómago', hint: 'Técnica push: empuje suave del bolo hacia el estómago, sin resistencia', txt: '' },
  ];
  EndoApp.finding({
    id: 'tx_cuerpo_extrano', label: 'Extracción de cuerpo extraño (procedimiento detallado)', group: GRP, where: ['eda_proc'],
    keywords: 'cuerpo extraño impactacion bolo alimentario espina moneda pila red roth canastilla capuchon overtube',
    warn: function (v) { return window.EndoCtl ? EndoCtl.boloWarn(v) : ''; },
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: CE_TIPO, default: 'bolo' },
      { id: 'desc', label: 'Descripción', type: 'text', placeholder: 'ej. trozo de carne de 3 cm', show: function (v) { return v.tipo !== 'bolo'; } },
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'cm', label: 'Distancia', type: 'num', unit: 'cm' , hint: 'Desde arcada dentaria (EDA) o margen anal (colono)' },
      { id: 'disp', label: 'Dispositivo', type: 'chips', options: CE_DISP, default: 'roth' },
      { id: 'prot', label: 'Protección', type: 'multi', default: [],
        options: [{ v: 'capuchón', label: 'Capuchón transparente' }, { v: 'overtube', label: 'Overtube' }, { v: 'campana', label: 'Capuchón de látex (campana)', hint: 'Para objetos punzantes' }] },
      { id: 'resultado', label: 'Resultado', type: 'chips', default: 'completa',
        options: [{ v: 'completa', label: 'Extracción completa' }, { v: 'fragmentada', label: 'Fragmentada' }, { v: 'empuje', label: 'Avanzado al estómago' }, { v: 'fallida', label: 'No lograda' }] },
      { id: 'mucosa', label: 'Mucosa post-extracción', type: 'chips', default: 'indemne',
        options: [{ v: 'indemne', label: 'Indemne' }, { v: 'erosiones', label: 'Erosiones' }, { v: 'laceracion', label: 'Laceración' }, { v: 'ulcera', label: 'Úlcera por decúbito' }] },
      { id: 'subyacente', label: 'Patología subyacente', type: 'chips',
        options: [{ v: 'ninguna', label: 'Ninguna' }, { v: 'schatzki', label: 'Anillo de Schatzki' }, { v: 'estenosis', label: 'Estenosis péptica' },
          { v: 'eoe', label: 'Sugerente de EoE', hint: 'Anillos (traquealización), surcos longitudinales, exudado blanquecino: biopsiar (≥6 muestras, 2 niveles)' },
          { v: 'neoplasia', label: 'Sospecha de neoplasia' }] },
    ],
    text: function (v, h, ctx) {
      var tipo = pick(CE_TIPO, v.tipo) || 'cuerpo extraño';
      var desc = h.has(v.desc) && v.tipo !== 'bolo' ? '(' + String(v.desc).trim() + ')' : '';
      if (desc && /\(/.test(tipo)) { tipo = tipo.replace(/\s*\(.*\)$/, ''); }
      var dist = h.has(v.cm) ? ', a ' + h.cm(v.cm) + ' ' + refPunto(ctx) : '';
      var s1 = h.sent('Se observa', tipo, desc, en(v.loc), dist);
      var prot = arr(v.prot).map(function (p) { return p === 'capuchón' ? 'capuchón distal transparente' : p === 'campana' ? 'capuchón protector de látex' : p; });
      var protTxt = prot.length ? ', con protección de ' + h.list(prot) : '';
      var disp = pick(CE_DISP, v.disp);
      var s2;
      if (v.resultado === 'fallida' && v.disp === 'push') s2 = h.sent('Se intenta avanzar el contenido hacia el estómago mediante empuje suave', protTxt, ', sin lograrse');
      else if (v.disp === 'push' || v.resultado === 'empuje') s2 = h.sent('Se avanza el contenido hacia el estómago mediante empuje suave, sin resistencia', protTxt);
      else if (v.resultado === 'fallida') s2 = h.sent('Se intenta extracción', disp ? 'con ' + disp : '', protTxt, ', sin lograrse');
      else if (v.resultado === 'fragmentada') s2 = h.sent('Se realiza extracción fragmentada', disp ? 'con ' + disp : '', protTxt);
      else s2 = h.sent('Se realiza extracción completa', disp ? 'con ' + disp : '', protTxt);
      var muc = v.resultado === 'fallida' && (!has(v.mucosa) || v.mucosa === 'indemne') ? '' : { indemne: 'mucosa subyacente indemne', erosiones: 'erosiones superficiales de la mucosa en el sitio de impactación', laceracion: 'laceración mucosa superficial, sin signos de perforación', ulcera: 'úlcera por decúbito en el sitio de impactación' }[v.mucosa] || '';
      var sub = { ninguna: 'sin patología subyacente evidente', schatzki: 'se identifica anillo de Schatzki', estenosis: 'se identifica estenosis péptica', eoe: 'se aprecian anillos concéntricos y surcos longitudinales sugerentes de esofagitis eosinofílica', neoplasia: 'se aprecia lesión sospechosa de neoplasia como causa subyacente' }[v.subyacente] || '';
      var s3 = '';
      if (muc && sub) s3 = h.sent('Revisión posterior muestra', muc + (v.subyacente === 'ninguna' ? ', ' : '; ') + sub);
      else if (muc) s3 = h.sent('Revisión posterior muestra', muc);
      else if (sub) s3 = h.sent('En la revisión posterior', sub.replace(/^se /, 'se '));
      return h.join(s1, s2, s3);
    },
    concl: function (v, h, ctx) {
      var c = pick(CE_TIPO, v.tipo, 'c') || 'Cuerpo extraño';
      var r = { completa: 'extracción', fragmentada: 'extracción fragmentada', empuje: 'avance al estómago', fallida: v.disp === 'push' ? 'avance al estómago no logrado' : 'extracción endoscópica no lograda' }[v.resultado] || '';
      if (v.disp === 'push' && v.resultado !== 'fallida') r = 'avance al estómago';
      var d = (v.disp !== 'push' && v.resultado !== 'empuje' && v.resultado !== 'fallida') ? pick(CE_DISP, v.disp) : '';
      var t = h.join(c, en(v.loc));
      t = r ? t + ', ' + h.join(r, d ? 'con ' + d : '') : t;
      // lo que la revisión encontró: lesión mucosa relevante y patología subyacente
      var ex = [{ laceracion: 'laceración mucosa superficial', ulcera: 'úlcera por decúbito en el sitio de impactación' }[v.mucosa] || '',
        { schatzki: 'anillo de Schatzki', estenosis: 'estenosis de aspecto péptico', eoe: 'hallazgos sugerentes de esofagitis eosinofílica', neoplasia: 'lesión sospechosa de neoplasia subyacente' }[v.subyacente] || ''].filter(has);
      return ex.length ? t + '; ' + ex.join('; ') : t;
    },
  });

  // ---------- Gastrostomía endoscópica percutánea ----------
  var GEP_TEC = [
    { v: 'pull', label: 'Pull (Ponsky-Gauderer)', hint: 'Sonda arrastrada por vía oral sobre hilo guía', txt: 'técnica de tracción (pull, Ponsky-Gauderer)' },
    { v: 'push', label: 'Push (Sacks-Vine)', hint: 'Sonda empujada sobre guía por vía oral', txt: 'técnica de empuje (push, Sacks-Vine)' },
    { v: 'intro', label: 'Introductor + gastropexia', hint: 'Russell: punción directa con gastropexia en T; evita paso orofaríngeo (útil en neoplasia de cabeza y cuello/esófago)', txt: 'técnica de introductor (Russell) con gastropexia' },
  ];
  EndoApp.finding({
    id: 'tx_gep', label: 'Gastrostomía endoscópica percutánea (GEP)', group: 'Sondas y accesos enterales', where: ['eda_proc'],
    keywords: 'gep peg gastrostomia percutanea pull ponsky sonda french',
    fields: [
      { id: 'tec', label: 'Técnica', type: 'chips', options: GEP_TEC, default: 'pull' },
      { id: 'fr', label: 'Sonda', type: 'num', unit: 'Fr', min: 8, max: 30, default: 20 },
      { id: 'piel', label: 'Marca a nivel de piel', type: 'num', unit: 'cm', min: 0, max: 15, default: 3 },
      { id: 'sitio', label: 'Sitio', type: 'chips', default: 'cuerpo',
        options: [{ v: 'cuerpo', label: 'Pared anterior cuerpo', txt: 'la pared anterior del cuerpo gástrico' },
          { v: 'transicion', label: 'Transición cuerpo-antro', txt: 'la pared anterior de la transición cuerpo-antro' },
          { v: 'antro', label: 'Pared anterior antro', txt: 'la pared anterior del antro gástrico' }] },
      { id: 'translum', label: 'Transiluminación y digitopresión', type: 'bool', default: true },
      { id: 'atb', label: 'Profilaxis antibiótica', type: 'bool', default: true, hint: 'Cefazolina 1 g ev 30 min antes' },
    ],
    text: function (v, h) {
      var tec = pick(GEP_TEC, v.tec) || 'técnica de tracción (pull)';
      var s1 = h.sent('Se realiza gastrostomía endoscópica percutánea por', tec, v.atb ? ', previa profilaxis antibiótica' : '');
      var sitio = pick([{ v: 'cuerpo', txt: 'la pared anterior del cuerpo gástrico' }, { v: 'transicion', txt: 'la pared anterior de la transición cuerpo-antro' }, { v: 'antro', txt: 'la pared anterior del antro gástrico' }], v.sitio);
      var s2 = h.sent('Se identifica sitio de punción', sitio ? 'en ' + sitio : '', v.translum ? 'mediante transiluminación y digitopresión' : '');
      var sonda = 'sonda de gastrostomía' + (h.has(v.fr) ? ' de ' + h.num(v.fr) + ' Fr' : '');
      var s3;
      if (v.tec === 'intro') s3 = h.sent('Previa asepsia, anestesia local y gastropexia, se punciona bajo visión endoscópica y se instala', sonda + ' con balón');
      else if (v.tec === 'push') s3 = h.sent('Previa asepsia y anestesia local, se punciona bajo visión endoscópica, se pasa guía que se recupera con asa y exterioriza por vía oral, avanzando', sonda, 'sobre la guía');
      else s3 = h.sent('Previa asepsia y anestesia local, se punciona bajo visión endoscópica, se pasa hilo guía que se recupera con asa y exterioriza por vía oral, traccionando', sonda, 'hasta su posición');
      var s4 = h.sent(h.has(v.piel) ? 'Se fija el tope externo con marca de ' + h.cm(v.piel) + ' a nivel de piel' : 'Se fija el tope externo', '. Control endoscópico muestra tope interno en adecuada posición, sin tensión excesiva ni sangrado');
      return h.join(s1, s2, s3, s4);
    },
    concl: function (v, h) {
      var t = { pull: 'técnica pull', push: 'técnica push', intro: 'técnica de introductor' }[v.tec] || '';
      var inner = [t, h.has(v.fr) ? 'sonda ' + h.num(v.fr) + ' Fr' : ''].filter(has).join(', ');
      return 'Gastrostomía endoscópica percutánea' + (inner ? ' (' + inner + ')' : '');
    },
  });

  // ---------- Recambio de sonda de gastrostomía ----------
  var RS_NUEVA = [
    { v: 'balon', label: 'Sonda con balón', txt: 'sonda de gastrostomía con balón' },
    { v: 'boton', label: 'Botón de bajo perfil', txt: 'botón de gastrostomía de bajo perfil' },
    { v: 'tope', label: 'Sonda con tope (pull)', txt: 'sonda de gastrostomía con tope interno por técnica pull' },
  ];
  EndoApp.finding({
    id: 'tx_recambio_sonda', label: 'Recambio de sonda de gastrostomía', group: 'Sondas y accesos enterales', where: ['eda_proc'],
    keywords: 'recambio sonda gastrostomia boton bajo perfil balon',
    fields: [
      { id: 'retiro', label: 'Retiro de sonda previa', type: 'chips', default: 'traccion',
        options: [{ v: 'traccion', label: 'Tracción externa' }, { v: 'endo', label: 'Corte + recuperación endoscópica', hint: 'Se corta la sonda a nivel de piel y se recupera el tope interno con asa por vía oral' }] },
      { id: 'nueva', label: 'Nueva sonda', type: 'chips', options: RS_NUEVA, default: 'balon' },
      { id: 'fr', label: 'Calibre', type: 'num', unit: 'Fr', min: 8, max: 30, default: 20 },
      { id: 'piel', label: 'Marca a nivel de piel / largo estoma', type: 'num', unit: 'cm', min: 0, max: 15 },
      { id: 'tracto', label: 'Trayecto', type: 'chips', default: 'maduro', options: [{ v: 'maduro', label: 'Maduro' }, { v: 'granuloma', label: 'Granuloma periostomal' }, { v: 'buried', label: 'Buried bumper', hint: 'Tope interno enterrado en la pared gástrica' }] },
    ],
    text: function (v, h) {
      var ret = v.retiro === 'endo' ? 'se corta a nivel de piel y se recupera el tope interno con asa por vía oral' : 'se retira mediante tracción externa';
      var pre = { granuloma: ', con granuloma periostomal', buried: ', con tope interno parcialmente enterrado en la pared gástrica (buried bumper)', maduro: ', con trayecto maduro' }[v.tracto] || '';
      var s1 = h.sent('Se realiza recambio de sonda de gastrostomía' + pre + '. La sonda previa', ret);
      var nueva = pick(RS_NUEVA, v.nueva) || 'sonda de gastrostomía';
      var s2 = h.sent('Se instala', nueva + (h.has(v.fr) ? ' de ' + h.num(v.fr) + ' Fr' : ''), h.has(v.piel) ? ', con marca de ' + h.cm(v.piel) + ' a nivel de piel' : '');
      var s3 = 'Control endoscópico confirma adecuada posición intragástrica, sin sangrado.';
      return h.join(s1, s2, s3);
    },
    concl: function (v, h) {
      var x = { balon: 'sonda con balón', boton: 'botón de bajo perfil', tope: 'sonda con tope' }[v.nueva] || '';
      var inner = [x, h.has(v.fr) ? h.num(v.fr) + ' Fr' : ''].filter(has).join(' ');
      return 'Recambio de sonda de gastrostomía' + (inner ? ' (' + inner + ')' : '');
    },
  });

  // ---------- Sonda nasoyeyunal ----------
  var SNY_TEC = [
    { v: 'arrastre', label: 'Arrastre con pinza', txt: 'técnica de arrastre con pinza' },
    { v: 'guia', label: 'Sobre guía', hint: 'Guía avanzada por el canal; se retira el endoscopio y se transfiere oro-nasalmente', txt: 'técnica sobre guía, con transferencia oronasal' },
    { v: 'transnasal', label: 'Endoscopio transnasal', hint: 'Endoscopio ultradelgado por vía nasal, sonda sobre guía', txt: 'endoscopio ultradelgado transnasal y paso de sonda sobre guía' },
  ];
  var SNY_POS = [
    { v: 'yeyuno', label: 'Yeyuno proximal', txt: 'yeyuno proximal, distal al ángulo de Treitz' },
    { v: 'treitz', label: 'Ángulo de Treitz', txt: 'el ángulo de Treitz' },
    { v: 'd4', label: '4ª porción duodenal', txt: 'la cuarta porción duodenal' },
    { v: 'd3', label: '3ª porción duodenal', txt: 'la tercera porción duodenal' },
  ];
  EndoApp.finding({
    id: 'tx_sny', label: 'Instalación de sonda nasoyeyunal o nasogástrica', group: 'Sondas y accesos enterales', where: ['eda_proc'],
    keywords: 'sonda nasoyeyunal sny sng nasogastrica alimentacion enteral treitz',
    fields: [
      { id: 'tipo', label: 'Tipo de sonda', type: 'chips', default: 'ny', options: [{ v: 'ny', label: 'Nasoyeyunal' }, { v: 'ng', label: 'Nasogástrica' }] },
      { id: 'tec', label: 'Técnica', type: 'chips', options: SNY_TEC, default: 'arrastre' },
      { id: 'pos', label: 'Extremo distal', type: 'chips', options: SNY_POS, default: 'yeyuno', show: function (v) { return v.tipo !== 'ng'; } },
      { id: 'fr', label: 'Calibre', type: 'num', unit: 'Fr', min: 6, max: 18, default: 10 },
      { id: 'narina', label: 'Fijación en narina', type: 'num', unit: 'cm', min: 40, max: 160 },
      { id: 'fluoro', label: 'Control fluoroscópico', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var ng = v.tipo === 'ng';
      var s1 = h.sent('Se instala sonda ' + (ng ? 'nasogástrica' : 'nasoyeyunal') + (h.has(v.fr) ? ' de ' + h.num(v.fr) + ' Fr' : ''), pick(SNY_TEC, v.tec) ? 'mediante ' + pick(SNY_TEC, v.tec) : '',
        v.fluoro ? 'y control fluoroscópico' : '', ng ? ', dejando su extremo distal en la cavidad gástrica' : (pick(SNY_POS, v.pos) ? ', dejando su extremo distal en ' + pick(SNY_POS, v.pos) : ''));
      var s2 = h.sent(h.has(v.narina) ? 'Se fija a ' + h.cm(v.narina) + ' de la narina' : '', h.has(v.narina) ? ', sin incidentes' : 'Procedimiento sin incidentes');
      return h.join(s1, s2);
    },
    concl: function (v) { return v.tipo === 'ng' ? 'Instalación de sonda nasogástrica' : 'Instalación de sonda nasoyeyunal'; },
  });

  // ---------- Prótesis metálica autoexpandible ----------
  var ST_TIPO = [
    { v: 'esofágica', label: 'Esofágica' }, { v: 'gastroduodenal', label: 'Gastroduodenal' },
    { v: 'colónica', label: 'Colónica' }, { v: 'rectal', label: 'Rectal' },
  ];
  var ST_CUB = [
    { v: 'totalmente cubierta', label: 'Totalmente cubierta', hint: 'FCSEMS: menor crecimiento tumoral, mayor migración; retirable' },
    { v: 'parcialmente cubierta', label: 'Parcialmente cubierta', hint: 'PCSEMS: extremos descubiertos para anclaje' },
    { v: 'no cubierta', label: 'No cubierta', hint: 'Uncovered: menor migración, mayor ingrowth tumoral' },
  ];
  var ST_IND = [
    { v: 'maligna', label: 'Estenosis maligna (paliación)', txt: 'estenosis maligna', fin: 'con fines paliativos' },
    { v: 'puente', label: 'Puente a cirugía', hint: 'Bridge-to-surgery en obstrucción colónica maligna', txt: 'estenosis maligna obstructiva', fin: 'como puente a cirugía' },
    { v: 'fistula', label: 'Fístula / perforación', txt: 'fístula/perforación', fin: 'para su sellado' },
    { v: 'benigna', label: 'Estenosis benigna refractaria', txt: 'estenosis benigna refractaria', fin: '' },
  ];
  var ST_COL = { 'colónica': 1, rectal: 1 }; // tipos exclusivos de colonoscopia; 'puente' solo en colon
  function mkStent(col) {
    return {
    id: col ? 'tx_stent_col' : 'tx_stent', label: 'Prótesis metálica autoexpandible (stent)', group: GRP, where: [col ? 'col_proc' : 'eda_proc'],
    keywords: col ? 'protesis stent sems metalica autoexpandible colonica rectal puente cirugia fluoroscopia' : 'protesis stent sems metalica autoexpandible esofagica duodenal gastroduodenal fluoroscopia',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: ST_TIPO.filter(function (o) { return col ? ST_COL[o.v] : !ST_COL[o.v]; }), hint: col ? 'Si se deja vacío: colónica' : 'Si se deja vacío: esofágica' },
      { id: 'cub', label: 'Recubrimiento', type: 'chips', options: ST_CUB },
      { id: 'diam', label: 'Diámetro', type: 'num', unit: 'mm', min: 10, max: 40 },
      { id: 'largo', label: 'Longitud', type: 'num', unit: 'cm', min: 4, max: 20 },
      { id: 'ind', label: 'Indicación', type: 'chips', options: col ? ST_IND : ST_IND.filter(function (o) { return o.v !== 'puente'; }), default: 'maligna' },
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'ext', label: 'Extensión de la estenosis', type: 'num', unit: 'cm' },
      { id: 'prox', label: 'Extremo proximal a', type: 'num', unit: 'cm', hint: 'cm desde arcada dentaria (EDA) o margen anal (colono)' },
      { id: 'fluoro', label: 'Con fluoroscopia', type: 'bool', default: true },
      { id: 'result', label: 'Resultado', type: 'chips', default: 'adecuada',
        options: [{ v: 'adecuada', label: 'Posición adecuada' }, { v: 'reposicion', label: 'Requirió reposición' }, { v: 'malpos', label: 'Malposición' }] },
    ],
    text: function (v, h, ctx) {
      var tipo = v.tipo || (col ? 'colónica' : 'esofágica');
      var medidas = h.has(v.diam) && h.has(v.largo) ? 'de ' + h.mm(v.diam) + ' × ' + h.cm(v.largo) : h.has(v.diam) ? 'de ' + h.mm(v.diam) + ' de diámetro' : h.has(v.largo) ? 'de ' + h.cm(v.largo) + ' de longitud' : '';
      var ind = pick(ST_IND, v.ind) || 'estenosis';
      var ext = h.has(v.ext) ? 'de ' + h.cm(v.ext) + ' de extensión' : '';
      var ctrl = v.fluoro ? 'bajo control endoscópico y fluoroscópico, sobre guía' : 'bajo control endoscópico, sobre guía';
      var fin = pick(ST_IND, v.ind, 'fin');
      var s1 = h.sent('Se instala prótesis metálica autoexpandible', tipo, v.cub || '', medidas + ',', ctrl + ',', 'en', ind, en(v.loc), ext, fin ? ', ' + fin : '');
      var s2 = h.has(v.prox) ? h.sent('Su extremo proximal queda a ' + h.cm(v.prox) + ' ' + refPunto(ctx)) : '';
      var res = { adecuada: 'Se constata adecuada posición, cubriendo ambos márgenes ' + (v.ind === 'fistula' ? 'del defecto' : 'de la estenosis') + ', con expansión parcial inicial esperable', reposicion: 'Requiere reposición mediante tracción con pinza, logrando finalmente adecuada posición', malpos: 'Se constata malposición de la prótesis' }[v.result] || '';
      return h.join(s1, s2, res ? h.sent(res) : '');
    },
    concl: function (v, h, ctx) {
      var tipo = v.tipo || (col ? 'colónica' : 'esofágica');
      var medidas = h.has(v.diam) && h.has(v.largo) ? ' (' + h.mm(v.diam) + ' × ' + h.cm(v.largo) + ')' : '';
      return 'Instalación de prótesis metálica autoexpandible ' + tipo + medidas + (v.loc ? ' ' + en(v.loc) : '') + (v.result === 'malpos' ? ', en malposición' : '');
    },
    };
  }
  EndoApp.finding(mkStent(false));
  EndoApp.finding(mkStent(true));

  // ---------- Argón plasma ----------
  var APC_TGT = [
    { v: 'ev', label: 'Ectasias vasculares', hint: 'Angiodisplasias / angioectasias', txt: 'ectasias vasculares (angiodisplasias)', c: 'ectasias vasculares' },
    { v: 'gave', label: 'GAVE', hint: 'Ectasia vascular antral (estómago en sandía)', txt: 'ectasia vascular antral (GAVE)', c: 'GAVE' },
    { v: 'actinica', label: 'Proctopatía actínica', txt: 'telangiectasias por proctopatía actínica', c: 'proctopatía actínica' },
    { v: 'barrett', label: 'Barrett residual / islotes', txt: 'islotes residuales de epitelio de Barrett', c: 'Barrett residual' },
    { v: 'bordes', label: 'Bordes de resección', hint: 'Ablación de márgenes post-EMR para reducir recurrencia', txt: 'bordes del lecho de resección', c: 'bordes de resección' },
    { v: 'tumor', label: 'Tejido tumoral (paliativo)', txt: 'tejido tumoral, con fines paliativos', c: 'tejido tumoral' },
  ];
  var APC_EDA = { gave: 1, barrett: 1 }, APC_COL = { actinica: 1 }; // objetivos exclusivos de cada examen
  var APC_RES = [
    { v: 'completa', label: 'Completa, sin incidentes', txt: 'Se logra coagulación completa de las áreas tratadas, sin incidentes.' },
    { v: 'parcial', label: 'Parcial', txt: 'Se logra coagulación parcial de las áreas tratadas.' },
    { v: 'sangrado', label: 'Sangrado controlado', txt: 'Se produce sangrado leve durante el procedimiento, controlado endoscópicamente.' },
  ];
  function mkApc(col) {
    return {
    id: col ? 'tx_apc_col' : 'tx_apc', label: 'Ablación con argón plasma (APC)', group: GRP, where: [col ? 'col_proc' : 'eda_proc'],
    keywords: col ? 'apc argon plasma coagulacion angiodisplasia angiectasia actinica proctopatia ablacion' : 'apc argon plasma coagulacion angiodisplasia gave barrett ablacion',
    fields: [
      { id: 'tgt', label: 'Objetivo', type: 'chips', options: APC_TGT.filter(function (o) { return col ? !APC_EDA[o.v] : !APC_COL[o.v]; }), default: 'ev' },
      { id: 'locs', label: 'Ubicación', type: 'locs' },
      { id: 'n', label: 'Nº lesiones', type: 'num', min: 1, max: 50 },
      { id: 'modo', label: 'Modo', type: 'chips', options: [{ v: 'pulsado', label: 'Pulsado' }, { v: 'forzado', label: 'Forzado' }, { v: 'preciso', label: 'Preciso' }] },
      { id: 'w', label: 'Potencia', type: 'num', unit: 'W', min: 5, max: 100, default: 30 },
      { id: 'flujo', label: 'Flujo de argón', type: 'num', unit: 'L/min', min: 0.1, max: 3, step: 0.1, default: 1 },
      { id: 'bleb', label: 'Habón submucoso salino previo', type: 'bool', default: false, hint: 'Reduce riesgo de lesión transmural (colon derecho)' },
      { id: 'res', label: 'Resultado', type: 'chips', default: '', options: APC_RES },
    ],
    text: function (v, h, ctx) {
      var tgt = pick(APC_TGT, v.tgt) || 'lesiones objetivo';
      var nn = h.has(v.n) ? (Number(v.n) === 1 ? '1 lesión' : h.num(v.n) + ' lesiones') : '';
      var locs = arr(v.locs).map(function (l) { return art(l) + l; });
      var param = [v.modo ? 'modo ' + v.modo : '', h.has(v.w) ? h.num(v.w) + 'W' : '', h.has(v.flujo) ? h.num(v.flujo) + ' L/min' : ''].filter(has).join(', ');
      var s1 = h.sent('Se realiza ablación con argón plasma (APC) de', tgt, nn ? '(' + nn + ')' : '', locs.length ? 'en ' + h.list(locs) : '',
        param ? ', con parámetros ' + param : '', v.bleb ? ', previa elevación con habón submucoso salino' : '');
      return h.join(s1, pick(APC_RES, v.res));
    },
    concl: function (v, h) {
      var c = pick(APC_TGT, v.tgt, 'c');
      var locs = arr(v.locs);
      return h.join('Ablación con argón plasma', c ? 'de ' + c : '', locs.length ? 'en ' + h.list(locs) : '');
    },
    };
  }
  EndoApp.finding(mkApc(false));
  EndoApp.finding(mkApc(true));

  // ---------- Radiofrecuencia Barrett ----------
  var RFA_DISP = [
    { v: '360', label: 'Barrx 360 Express', hint: 'Catéter balón circunferencial autoajustable (segmentos con C ≥ 2 cm)', txt: 'catéter circunferencial Barrx 360 Express' },
    { v: '90', label: 'Barrx 90 (focal)', hint: 'Electrodo focal montado en el endoscopio, para lengüetas e islotes', txt: 'catéter focal Barrx 90' },
    { v: '60', label: 'Barrx 60 (focal)', txt: 'catéter focal Barrx 60' },
    { v: 'channel', label: 'Barrx Channel (TTS)', txt: 'catéter focal Barrx Channel (a través del canal)' },
  ];
  EndoApp.finding({
    id: 'tx_rfa', label: 'Ablación por radiofrecuencia (Barrett)', group: GRP, where: ['eda_proc'],
    keywords: 'rfa radiofrecuencia barrett barrx ablacion praga',
    fields: [
      { id: 'disp', label: 'Dispositivo', type: 'chips', options: RFA_DISP, default: '360' },
      { id: 'c', label: 'Praga C', type: 'num', unit: 'cm', min: 0, max: 20 },
      { id: 'm', label: 'Praga M', type: 'num', unit: 'cm', min: 0, max: 20 },
      { id: 'j', label: 'Energía', type: 'num', unit: 'J/cm²', min: 8, max: 15, default: 10, hint: '360 Express: 10 J/cm²; focal: 12-15 J/cm²' },
      { id: 'apl', label: 'Aplicaciones', type: 'chips', default: 'estandar',
        options: [{ v: 'estandar', label: '2 + 2 con limpieza', hint: 'Dos aplicaciones, limpieza del electrodo y mucosa, dos aplicaciones más' },
          { v: 'simplificado', label: '3 sin limpieza', hint: 'Protocolo simplificado: 3 aplicaciones sin limpieza intermedia' }] },
      { id: 'sesion', label: 'Sesión nº', type: 'num', min: 1, max: 10, default: 1 },
    ],
    text: function (v, h) {
      var praga = h.has(v.m) ? '(Praga C' + h.num(h.has(v.c) ? v.c : 0) + 'M' + h.num(v.m) + ')' : '';
      var apl = { estandar: '2 + 2 aplicaciones con limpieza intermedia del electrodo y de la mucosa', simplificado: '3 aplicaciones consecutivas sin limpieza intermedia (protocolo simplificado)' }[v.apl] || '';
      var s1 = h.sent('Se realiza ablación por radiofrecuencia de esófago de Barrett', praga, pick(RFA_DISP, v.disp) ? ', con ' + pick(RFA_DISP, v.disp) : '',
        h.has(v.j) ? ', energía ' + h.num(v.j) + ' J/cm²' : '', apl ? ', ' + apl : '');
      var s2 = h.has(v.sesion) ? 'Sesión nº ' + h.num(v.sesion) + '.' : '';
      return h.join(s1, s2, 'Se obtiene blanqueamiento homogéneo del área tratada, sin incidentes.');
    },
    concl: function (v, h) {
      var praga = h.has(v.m) ? ' (Praga C' + h.num(h.has(v.c) ? v.c : 0) + 'M' + h.num(v.m) + ')' : '';
      return 'Ablación por radiofrecuencia de esófago de Barrett' + praga + (h.has(v.sesion) ? ', sesión nº ' + h.num(v.sesion) : '');
    },
  });

  // ---------- Trasplante de microbiota fecal ----------
  var TMF_SEG = [
    { id: 'v_ileon', label: 'Íleon terminal', txt: 'íleon terminal' },
    { id: 'v_ciego', label: 'Ciego', txt: 'ciego' },
    { id: 'v_asc', label: 'Colon ascendente', txt: 'colon ascendente' },
    { id: 'v_trans', label: 'Colon transverso', txt: 'colon transverso' },
    { id: 'v_desc', label: 'Colon descendente', txt: 'colon descendente' },
  ];
  var TMF_IND = [
    { v: 'recurrente', label: 'ICD recurrente', hint: '≥ 2 recurrencias de infección por C. difficile', txt: 'infección por Clostridioides difficile recurrente' },
    { v: 'refractaria', label: 'ICD refractaria', txt: 'infección por Clostridioides difficile refractaria a tratamiento antibiótico' },
    { v: 'grave', label: 'ICD grave/fulminante', txt: 'infección por Clostridioides difficile grave' },
    { v: 'protocolo', label: 'Otra (protocolo)', txt: 'indicación en contexto de protocolo' },
  ];
  EndoApp.finding({
    id: 'tx_tmf', label: 'Trasplante de microbiota fecal (TMF)', group: GRP, where: ['col_proc'],
    keywords: 'tmf trasplante microbiota fecal clostridium difficile',
    fields: [
      { id: 'ind', label: 'Indicación', type: 'chips', options: TMF_IND, default: 'recurrente' },
      { id: 'v_ileon', label: 'Íleon terminal', type: 'num', unit: 'ml', min: 0, max: 500 },
      { id: 'v_ciego', label: 'Ciego', type: 'num', unit: 'ml', min: 0, max: 500, default: 200 },
      { id: 'v_asc', label: 'Colon ascendente', type: 'num', unit: 'ml', min: 0, max: 500, default: 100 },
      { id: 'v_trans', label: 'Colon transverso', type: 'num', unit: 'ml', min: 0, max: 500 },
      { id: 'v_desc', label: 'Colon descendente', type: 'num', unit: 'ml', min: 0, max: 500 },
      { id: 'donante', label: 'Donante', type: 'chips', options: [{ v: 'banco', label: 'No relacionado (banco)' }, { v: 'relacionado', label: 'Relacionado' }] },
      { id: 'tol', label: 'Tolerancia', type: 'chips', default: '',
        options: [{ v: 'buena', label: 'Buena, sin incidentes' }, { v: 'distension', label: 'Distensión leve' }, { v: 'nauseas', label: 'Náuseas' }, { v: 'reflujo', label: 'Reflujo de suspensión' }] },
      { id: 'lope', label: 'Loperamida / decúbito', type: 'bool', default: true, hint: 'Indicar retener la suspensión ≥ 1 h (decúbito lateral derecho), loperamida según protocolo' },
    ],
    text: function (v, h) {
      var parts = [], total = 0;
      TMF_SEG.forEach(function (s) { var x = Number(v[s.id]); if (h.has(v[s.id]) && x > 0) { total += x; parts.push(h.num(v[s.id]) + ' ml en ' + s.txt); } });
      var ind = pick(TMF_IND, v.ind);
      var don = { banco: 'de donante no relacionado (banco)', relacionado: 'de donante relacionado' }[v.donante] || 'de donante';
      var s1 = h.sent('Se realiza trasplante de microbiota fecal por colonoscopia', ind ? 'por ' + ind : '', ', instilando a través del canal de trabajo',
        total ? 'un total de ' + h.num(total) + ' ml de' : '', 'suspensión fecal', don, parts.length ? ': ' + h.list(parts) : '');
      var tol = { buena: 'Procedimiento bien tolerado, sin incidentes', distension: 'Procedimiento tolerado, con distensión abdominal leve', nauseas: 'Procedimiento tolerado, con náuseas leves', reflujo: 'Procedimiento tolerado, con leve reflujo de la suspensión' }[v.tol] || '';
      var s3 = v.lope ? 'Se indica permanecer en decúbito lateral derecho y retener la suspensión al menos 1 hora, con loperamida según protocolo.' : '';
      return h.join(s1, tol ? h.sent(tol) : '', s3);
    },
    concl: function (v, h) {
      var total = 0;
      TMF_SEG.forEach(function (s) { var x = Number(v[s.id]); if (h.has(v[s.id]) && x > 0) total += x; });
      return 'Trasplante de microbiota fecal por colonoscopia' + (total ? ' (' + h.num(total) + ' ml)' : '');
    },
  });

  // ---------- Descompresión ----------
  var DESC_DX = [
    { v: 'sigmoides', label: 'Vólvulo de sigmoides', txt: 'vólvulo de colon sigmoides', c: 'Vólvulo de colon sigmoides' },
    { v: 'ogilvie', label: 'Pseudo-obstrucción (Ogilvie)', hint: 'Pseudo-obstrucción colónica aguda; considerar si falla neostigmina', txt: 'pseudo-obstrucción colónica aguda (síndrome de Ogilvie)', c: 'Pseudo-obstrucción colónica aguda (síndrome de Ogilvie)' },
    { v: 'ciego', label: 'Vólvulo de ciego', hint: 'Descompresión endoscópica de baja eficacia; habitualmente quirúrgico', txt: 'vólvulo de ciego', c: 'Vólvulo de ciego' },
  ];
  var MUC_VIAB = [
    { v: 'viable', label: 'Viable', txt: 'mucosa de aspecto viable' },
    { v: 'congestiva', label: 'Congestiva / edematosa', txt: 'mucosa congestiva y edematosa, sin signos de necrosis' },
    { v: 'isquemia', label: 'Signos de isquemia', hint: 'Mucosa violácea, ulcerada: indicación de evaluación quirúrgica', txt: 'mucosa violácea con signos de isquemia' },
    { v: 'necrosis', label: 'Necrosis', hint: 'Mucosa negruzca: contraindica desvolvulación, cirugía urgente', txt: 'mucosa negruzca con signos de necrosis' },
  ];
  EndoApp.finding({
    id: 'tx_descompresion', label: 'Descompresión (vólvulo / pseudo-obstrucción)', group: GRP, where: ['col_proc'],
    keywords: 'descompresion volvulo sigmoides ogilvie pseudoobstruccion sonda rectal desvolvulacion',
    fields: [
      { id: 'dx', label: 'Diagnóstico', type: 'chips', options: DESC_DX, default: 'sigmoides' },
      { id: 'torsion', label: 'Punto de torsión', type: 'num', unit: 'cm', hint: 'cm desde margen anal', show: function (v) { return v.dx !== 'ogilvie'; } },
      { id: 'mucosa', label: 'Mucosa', type: 'chips', options: MUC_VIAB, default: 'viable' },
      { id: 'logrado', label: 'Descompresión lograda', type: 'bool', default: true },
      { id: 'sonda', label: 'Sonda de descompresión', type: 'bool', default: true },
      { id: 'fr', label: 'Calibre sonda', type: 'num', unit: 'Fr', min: 10, max: 36, show: function (v) { return v.sonda; } },
      { id: 'punta', label: 'Extremo de la sonda', type: 'loc', show: function (v) { return v.sonda; } },
    ],
    text: function (v, h) {
      var dx = pick(DESC_DX, v.dx);
      var tor = v.dx !== 'ogilvie' && h.has(v.torsion) ? ', con punto de torsión a ' + h.cm(v.torsion) + ' del margen anal' : '';
      var muc = pick(MUC_VIAB, v.mucosa);
      var s1 = h.sent('Se observa distensión colónica', dx ? 'secundaria a ' + dx + tor : '', muc ? ', con ' + muc : '');
      var maniob = v.dx === 'ogilvie' ? 'Se realiza descompresión endoscópica mediante aspiración progresiva' : 'Se realiza desvolvulación y descompresión endoscópica';
      var s2 = v.logrado ? h.sent(maniob + ', con salida de abundante gas y contenido fecal líquido y reducción de la distensión') : h.sent(maniob.replace('Se realiza', 'Se intenta') + ', sin lograrse una descompresión efectiva');
      var s3 = v.sonda ? h.sent('Se deja sonda de descompresión' + (h.has(v.fr) ? ' de ' + h.num(v.fr) + ' Fr' : '') + ' sobre guía', v.punta ? 'con su extremo ' + en(v.punta) : '') : '';
      return h.join(s1, s2, s3);
    },
    concl: function (v, h) {
      var c = pick(DESC_DX, v.dx, 'c') || 'Distensión colónica';
      var r = v.logrado ? 'descompresión endoscópica exitosa' : 'descompresión endoscópica no lograda';
      return c + ', ' + r + (v.sonda ? ' con instalación de sonda' : '') + (v.mucosa === 'isquemia' ? ', con signos de isquemia mucosa' : v.mucosa === 'necrosis' ? ', con signos de necrosis mucosa' : '');
    },
  });

  // ---------- Tatuaje ----------
  EndoApp.finding({
    id: 'tx_tatuaje', label: 'Marcación con tinta china (tatuaje)', group: GRP, where: BOTH,
    keywords: 'tatuaje tinta china spot marcacion marcaje',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'rel', label: 'Relación', type: 'chips', default: 'distal',
        options: [{ v: 'distal', label: 'Distal a lesión' }, { v: 'proximal', label: 'Proximal a lesión' }, { v: 'ambos', label: 'Proximal y distal' },
          { v: 'sitio', label: 'Sitio de resección' }, { v: 'ninguna', label: 'Solo segmento' }] },
      { id: 'ref', label: 'Lesión de referencia', type: 'text', placeholder: 'ej. (#2)', show: function (v) { return v.rel !== 'ninguna'; } },
      { id: 'dist', label: 'Distancia', type: 'num', unit: 'cm', default: 3, show: function (v) { return v.rel !== 'sitio' && v.rel !== 'ninguna'; } },
      { id: 'cuad', label: 'Cuadrantes', type: 'chips', default: '3', options: ['1', '2', '3', '4'] },
      { id: 'bleb', label: 'Habón salino previo', type: 'bool', default: true, hint: 'Técnica de habón submucoso con suero antes de la tinta: evita inyección transmural' },
      { id: 'ml', label: 'Volumen por punto', type: 'num', unit: 'ml', min: 0.1, max: 5, step: 0.1, default: 1 },
    ],
    text: function (v, h, ctx) {
      var ref = h.has(v.ref) ? String(v.ref).trim() : '';
      var lesion = ref ? 'la lesión ' + ref : 'la lesión';
      var rel = '';
      var d = h.has(v.dist) ? h.cm(v.dist) + ' ' : '';
      if (v.rel === 'distal') rel = d + 'distal a ' + lesion;
      else if (v.rel === 'proximal') rel = d + 'proximal a ' + lesion;
      else if (v.rel === 'ambos') rel = d + 'proximal y distal a ' + lesion;
      else if (v.rel === 'sitio') rel = 'en el sitio de ' + lesion;
      var cu = h.has(v.cuad) ? 'en ' + v.cuad + (v.cuad === '1' ? ' cuadrante' : ' cuadrantes') : '';
      var tec = v.bleb ? 'mediante técnica de habón submucoso previo con solución salina' : '';
      var ml = h.has(v.ml) ? ', inyectando ' + h.num(v.ml) + ' ml por punto' : '';
      var resto = [rel, cu, tec].filter(has).join(', ');
      return h.sent('Se realiza marcación con tinta china (tatuaje)', en(v.loc), resto ? ', ' + resto : '', ml);
    },
    concl: function (v, h) { return h.join('Marcación con tinta china', en(v.loc)); },
  });

  // ---------- Cromoendoscopia ----------
  var CR_AG = [
    { v: 'lugol', label: 'Lugol', hint: 'Lugol 1,5-2%: tiñe glucógeno del epitelio escamoso normal; displasia/carcinoma escamoso no tiñe (Lugol-voiding)', txt: 'Lugol al 1,5%' },
    { v: 'indigo', label: 'Índigo carmín', hint: 'Colorante de contraste 0,2-0,4%: realza relieve y bordes de la lesión', txt: 'índigo carmín al 0,2%' },
    { v: 'acetico', label: 'Ácido acético', hint: 'Ácido acético 1,5-2,5%: realza patrón de criptas en Barrett; pérdida precoz del blanqueamiento sugiere neoplasia', txt: 'ácido acético al 1,5%' },
    { v: 'cristal', label: 'Cristal violeta', hint: 'Colorante de absorción 0,05%: patrón de pits (Kudo)', txt: 'cristal violeta al 0,05%' },
  ];
  var LVL = [
    { v: 'A', label: 'Grado A (sin LVL)', hint: 'Katada-Muto grado A: sin zonas no teñidas (Lugol-voiding)', txt: 'tinción homogénea de la mucosa, sin zonas no teñidas (grado A)', c: '' },
    { v: 'B', label: 'Grado B (1-9 LVL)', hint: 'Katada-Muto grado B: 1 a 9 zonas no teñidas (Lugol-voiding)', txt: 'escasas zonas no teñidas (1 a 9; grado B)', c: 'Zonas esofágicas no teñidas con Lugol, grado B' },
    { v: 'C', label: 'Grado C (≥10 LVL)', hint: 'Katada-Muto grado C: ≥ 10 zonas no teñidas (Lugol-voiding), patrón moteado; alto riesgo de cáncer escamoso metacrónico', txt: 'múltiples zonas no teñidas (≥ 10; grado C), con patrón moteado', c: 'Múltiples zonas esofágicas no teñidas con Lugol (grado C)' },
    { v: 'focal', label: 'Zona focal sospechosa', hint: 'LVL bien delimitada ≥ 5 mm, irregular: sospechosa de neoplasia escamosa (biopsiar)', txt: 'zona focal no teñida, bien delimitada', c: 'Zona focal esofágica no teñida con Lugol' },
  ];
  function mkCromo(col) {
    return {
    id: col ? 'tx_cromo_col' : 'tx_cromo', label: col ? 'Cromoendoscopia con colorantes (índigo carmín / cristal violeta)' : 'Cromoendoscopia con colorantes (Lugol / índigo carmín)', group: 'Cromoendoscopia', where: [col ? 'col_proc' : 'eda_proc'],
    keywords: col ? 'cromoendoscopia indigo carmin cristal violeta kudo eii displasia pancolonica' : 'cromoendoscopia lugol indigo carmin acetico lugol voiding escamoso pesquisa screening barrett',
    fields: [
      { id: 'agente', label: 'Colorante', type: 'chips', options: CR_AG.filter(function (o) { return col ? (o.v === 'indigo' || o.v === 'cristal') : o.v !== 'cristal'; }), hint: col ? 'Si se deja vacío: índigo carmín' : 'Si se deja vacío: Lugol' },
      { id: 'ind', label: 'Indicación', type: 'chips',
        options: [{ v: 'screening', label: 'Pesquisa cáncer escamoso', hint: 'Alto riesgo: alcohol/tabaco, cáncer de cabeza y cuello, acalasia, estenosis cáustica', txt: 'para pesquisa de cáncer escamoso' },
          { v: 'caracterizar', label: 'Caracterizar lesión', txt: 'para caracterización y delimitación de lesión' },
          { v: 'eii', label: 'Vigilancia EII', hint: 'Cromoendoscopia pancolónica en colitis de larga data (SCENIC)', txt: 'pancolónica, para vigilancia de displasia en enfermedad inflamatoria intestinal' },
          { v: 'barrett', label: 'Barrett', txt: 'para evaluación de epitelio de Barrett' }].filter(function (o) { return col ? (o.v === 'caracterizar' || o.v === 'eii') : o.v !== 'eii'; }) },
      { id: 'lvl', label: 'Resultado Lugol (Katada-Muto)', type: 'chips', options: LVL, default: col ? '' : 'A', show: function (v) { return !col && (!v.agente || v.agente === 'lugol'); } },
      { id: 'lvl_loc', label: 'Ubicación zona focal', type: 'loc', show: function (v) { return !col && (!v.agente || v.agente === 'lugol') && v.lvl === 'focal'; } },
      { id: 'lvl_mm', label: 'Tamaño zona focal', type: 'size', show: function (v) { return !col && (!v.agente || v.agente === 'lugol') && v.lvl === 'focal'; } },
      { id: 'pink', label: 'Signo rosado (pink-color sign)', type: 'bool', default: false, hint: 'Viraje a rosado de la zona no teñida a los 2-3 min: alta sospecha de carcinoma escamoso / displasia de alto grado', show: function (v) { return !col && (!v.agente || v.agente === 'lugol') && v.lvl === 'focal'; } },
      { id: 'res', label: 'Resultado', type: 'chips', default: 'sin',
        options: [{ v: 'sin', label: 'Sin lesiones adicionales' }, { v: 'bordes', label: 'Bordes bien delimitados' }, { v: 'adicionales', label: 'Lesiones adicionales' }],
        show: function (v) { return col || (!!v.agente && v.agente !== 'lugol'); } },
    ],
    text: function (v, h, ctx) {
      // vigilancia de EII ya consigna la cromoendoscopia pancolónica: no repetirla
      if (col && ctx && ctx.sections && ['colon', 'recto'].some(function (k) { return ((ctx.sections[k] || {}).findings || []).some(function (f) { return f && f.fid === 'eii_vigilancia'; }); })) return '';
      var ag = v.agente || (col || isColo(ctx) ? 'indigo' : 'lugol');
      var agTxt = pick(CR_AG, ag);
      var indTxt = { screening: 'para pesquisa de cáncer escamoso', caracterizar: 'para caracterización y delimitación de lesión', eii: 'en forma pancolónica para vigilancia de displasia en enfermedad inflamatoria intestinal', barrett: 'para evaluación de epitelio de Barrett' }[v.ind] || '';
      var sitio = ag === 'lugol' ? 'en esófago' : '';
      var res;
      if (ag === 'lugol') {
        if (v.lvl === 'focal') {
          res = h.join('observándose zona focal no teñida (Lugol-voiding), bien delimitada', en(v.lvl_loc), h.has(v.lvl_mm) ? 'de ' + h.mm(v.lvl_mm) : '') + (v.pink ? ', con signo rosado (pink-color sign) positivo' : '');
        } else res = pick(LVL, v.lvl) ? 'observándose ' + pick(LVL, v.lvl) : '';
        if (res && v.lvl !== 'focal' && /grado [ABC]\)/.test(res)) res = res.replace(/\(grado ([ABC])\)/, '(grado $1 de Katada-Muto)').replace(/; grado ([ABC])\)/, '; grado $1 de Katada-Muto)');
      } else {
        res = { sin: 'sin evidencia de lesiones adicionales', bordes: 'logrando adecuada delimitación de los bordes de la lesión', adicionales: 'identificándose lesiones adicionales, que se describen' }[v.res] || '';
      }
      return h.sent('Se realiza cromoendoscopia con', agTxt, sitio, indTxt ? ', ' + indTxt : '', res ? ', ' + res : '');
    },
    concl: function (v, h, ctx) {
      var ag = v.agente || (col || isColo(ctx) ? 'indigo' : 'lugol');
      if (ag === 'lugol') {
        if (v.lvl === 'focal') return h.join('Zona focal no teñida con Lugol', de(v.lvl_loc), h.has(v.lvl_mm) ? 'de ' + h.mm(v.lvl_mm) : '') + (v.pink ? ', signo rosado positivo' : '');
        return pick(LVL, v.lvl, 'c') || '';
      }
      return '';
    },
    };
  }
  EndoApp.finding(mkCromo(false));
  EndoApp.finding(mkCromo(true));

  // ---------- Toxina botulínica ----------
  var BTX_IND = [
    { v: 'acalasia', label: 'Acalasia', txt: 'acalasia', sitio: 'esfínter esofágico inferior' },
    { v: 'eed', label: 'Espasmo esofágico distal', txt: 'espasmo esofágico distal', sitio: 'esófago distal' },
    { v: 'jackhammer', label: 'Esófago hipercontráctil', hint: 'Jackhammer (Chicago v4.0)', txt: 'esófago hipercontráctil', sitio: 'esófago distal' },
    { v: 'egjoo', label: 'Obstrucción del TSUEG', hint: 'Obstrucción al tracto de salida de la UEG', txt: 'obstrucción al tracto de salida de la unión esofagogástrica', sitio: 'esfínter esofágico inferior' },
    { v: 'gastroparesia', label: 'Gastroparesia (pilórica)', txt: 'gastroparesia', sitio: 'píloro' },
  ];
  EndoApp.finding({
    id: 'tx_botox', label: 'Inyección de toxina botulínica', group: GRP, where: ['eda_proc'],
    keywords: 'botox toxina botulinica acalasia espasmo piloro gastroparesia',
    fields: [
      { id: 'ind', label: 'Indicación', type: 'chips', options: BTX_IND, default: 'acalasia' },
      { id: 'u', label: 'Dosis total', type: 'num', unit: 'U', min: 10, max: 400, default: 100 },
      { id: 'pts', label: 'Puntos', type: 'chips', options: ['4', '8'], default: '4' },
      { id: 'ml', label: 'Dilución', type: 'num', unit: 'ml', min: 1, max: 20, default: 4, hint: 'Volumen total de suero fisiológico' },
    ],
    text: function (v, h) {
      var ind = BTX_IND.filter(function (o) { return o.v === v.ind; })[0] || BTX_IND[0];
      var u = h.has(v.u) ? h.num(v.u) + 'U de toxina botulínica tipo A' : 'toxina botulínica tipo A';
      var dil = h.has(v.ml) ? (h.has(v.u) ? ' diluidas en ' : ' diluida en ') + h.num(v.ml) + ' ml de suero fisiológico' : '';
      var pts = h.has(v.pts) ? Number(v.pts) : 0;
      var nivel = ind.v === 'gastroparesia' ? 'en el anillo pilórico' : ind.sitio === 'esfínter esofágico inferior' ? 'aproximadamente 1 cm sobre la línea Z' : 'en el esófago distal, a distintos niveles sobre la unión esofagogástrica';
      var pp = pts && h.has(v.u) ? h.num(Math.round(Number(v.u) / pts * 10) / 10) + 'U por punto' : '';
      var dist = pts ? (h.has(v.u) ? 'distribuidas en ' : 'distribuida en ') + (pts === 8 ? '8 puntos (dos niveles en 4 cuadrantes' + (pp ? '; ' + pp : '') + ')' : pts + ' cuadrantes' + (pp ? ' (' + pp + ')' : '')) : '';
      var verbo = h.has(v.u) ? 'se inyectan' : 'se inyecta';
      var detalle = [u + dil, dist, nivel].filter(has).join(', ');
      return h.join(h.sent('Por', ind.txt + ',', verbo, detalle, ', mediante aguja de inyección'), 'Procedimiento sin incidentes.');
    },
    concl: function (v, h) {
      var ind = BTX_IND.filter(function (o) { return o.v === v.ind; })[0] || BTX_IND[0];
      return 'Inyección de toxina botulínica' + (h.has(v.u) ? ' (' + h.num(v.u) + ' U)' : '') + (ind.sitio === 'píloro' ? ' intrapilórica' : ' en ' + ind.sitio);
    },
  });

  // ---------- Complicaciones ----------
  var CMP = [
    { v: 'ninguna', label: 'Sin complicaciones' },
    { v: 'sangrado', label: 'Sangrado inmediato' },
    { v: 'perforacion', label: 'Perforación' },
    { v: 'desaturacion', label: 'Desaturación' },
    { v: 'otra', label: 'Otra' },
  ];
  var HEMO = [
    { v: 'adrenalina', label: 'Adrenalina', txt: 'inyección de adrenalina diluida 1:10.000' },
    { v: 'clips', label: 'Clips', txt: 'aplicación de clips hemostáticos' },
    { v: 'coagrasper', label: 'Pinza coagulación', hint: 'Coagrasper / pinza hemostática con corriente soft', txt: 'coagulación con pinza hemostática (soft coagulation)' },
    { v: 'apc', label: 'APC', txt: 'argón plasma' },
    { v: 'hemospray', label: 'Polvo hemostático', txt: 'polvo hemostático (Hemospray)' },
    { v: 'asa', label: 'Punta de asa', txt: 'coagulación con punta de asa' },
  ];
  var CIERRE = [
    { v: 'clips', label: 'Clips TTS', txt: 'clips a través del canal (TTS)' },
    { v: 'otsc', label: 'OTSC', hint: 'Over-the-scope clip (Ovesco), perforaciones 10-30 mm', txt: 'clip sobre el endoscopio (OTSC)' },
    { v: 'endoloop', label: 'Endoloop + clips', hint: 'Técnica de cierre en bolsa de tabaco', txt: 'endoloop y clips (cierre en bolsa de tabaco)' },
    { v: 'sutura', label: 'Sutura endoscópica', txt: 'sutura endoscópica' },
    { v: 'no', label: 'No cerrable → cirugía', txt: '' },
  ];
  var DESAT = [
    { v: 'o2', label: '↑ O2', txt: 'aumento del aporte de oxígeno' },
    { v: 'via', label: 'Maniobras vía aérea', txt: 'maniobras de permeabilización de vía aérea' },
    { v: 'pausa', label: 'Pausa del examen', txt: 'suspensión transitoria del procedimiento' },
    { v: 'reversion', label: 'Reversión', txt: 'administración de antagonista (naloxona/flumazenil)' },
    { v: 'vmi', label: 'Ventilación asistida', txt: 'ventilación asistida con bolsa-mascarilla' },
  ];
  EndoApp.finding({
    id: 'proc_complicacion', label: 'Complicaciones del procedimiento', group: 'Complicaciones', where: BOTH,
    keywords: 'complicacion sangrado perforacion otsc clips desaturacion sin complicaciones',
    fields: [
      { id: 'tipo', label: 'Complicación', type: 'chips', options: CMP, default: 'ninguna' },
      { id: 'hemo', label: 'Hemostasia', type: 'multi', options: HEMO, default: ['clips'], show: function (v) { return v.tipo === 'sangrado'; } },
      { id: 'control', label: 'Control', type: 'chips', default: 'si', options: [{ v: 'si', label: 'Controlado' }, { v: 'no', label: 'No controlado' }], show: function (v) { return v.tipo === 'sangrado'; } },
      { id: 'loc', label: 'Ubicación', type: 'loc', show: function (v) { return v.tipo === 'perforacion' || v.tipo === 'sangrado'; } },
      { id: 'mm', label: 'Tamaño perforación', type: 'size', show: function (v) { return v.tipo === 'perforacion'; } },
      { id: 'cierre', label: 'Cierre', type: 'chips', options: CIERRE, default: 'clips', show: function (v) { return v.tipo === 'perforacion'; } },
      { id: 'nclips', label: 'Nº clips', type: 'num', min: 1, max: 20, show: function (v) { return v.tipo === 'perforacion' && (v.cierre === 'clips' || v.cierre === 'endoloop'); } },
      { id: 'neumo', label: 'Neumoperitoneo a tensión → punción', type: 'bool', default: false, show: function (v) { return v.tipo === 'perforacion'; } },
      { id: 'spo2', label: 'SpO2 mínima', type: 'num', unit: '%', min: 50, max: 99, show: function (v) { return v.tipo === 'desaturacion'; } },
      { id: 'desat', label: 'Manejo', type: 'multi', options: DESAT, default: ['o2', 'via'], show: function (v) { return v.tipo === 'desaturacion'; } },
      { id: 'otra', label: 'Descripción', type: 'text', placeholder: 'describa la complicación y su manejo', show: function (v) { return v.tipo === 'otra'; } },
    ],
    text: function (v, h) {
      switch (v.tipo) {
        case 'sangrado': {
          var met = picks(HEMO, v.hemo);
          var ok = v.control !== 'no';
          return h.sent('Se produce sangrado inmediato', en(v.loc), met.length ? ', que se ' + (ok ? 'controla' : 'trata') + ' mediante ' + h.list(met) : '',
            ok ? ', logrando hemostasia completa' : ', sin lograr hemostasia completa');
        }
        case 'perforacion': {
          var cierre = pick(CIERRE, v.cierre);
          var nc = h.has(v.nclips) && (v.cierre === 'clips' || v.cierre === 'endoloop') ? ' (' + h.num(v.nclips) + (Number(v.nclips) === 1 ? ' clip' : ' clips') + ')' : '';
          var s1 = h.sent('Se constata perforación', h.has(v.mm) ? 'de ' + h.mm(v.mm) : '', en(v.loc));
          var s2 = v.cierre === 'no' ? 'No es posible el cierre endoscópico; se solicita evaluación quirúrgica de urgencia.'
            : h.sent('Se realiza cierre endoscópico', cierre ? 'con ' + cierre + nc : '', ', logrando cierre completo del defecto');
          var s3 = v.neumo ? 'Por neumoperitoneo a tensión se realiza descompresión mediante punción percutánea con aguja.' : '';
          return h.join(s1, s2, s3, 'Se indica régimen cero, antibióticos endovenosos y evaluación por cirugía.');
        }
        case 'desaturacion': {
          var m = picks(DESAT, v.desat);
          return h.sent('Durante el procedimiento presenta desaturación', h.has(v.spo2) ? 'hasta ' + h.num(v.spo2) + '%' : '', m.length ? ', que revierte con ' + h.list(m) : ', que revierte', ', sin otras complicaciones');
        }
        case 'otra': return h.has(v.otra) ? h.sent(v.otra) : 'Se registra complicación durante el procedimiento.';
        default: return 'Procedimiento sin complicaciones inmediatas.';
      }
    },
    concl: function (v, h) {
      switch (v.tipo) {
        case 'sangrado': {
          var met = arr(v.hemo).map(function (x) { return ({ adrenalina: 'adrenalina', clips: 'clips', coagrasper: 'coagulación con pinza', apc: 'APC', hemospray: 'polvo hemostático', asa: 'punta de asa' })[x] || x; });
          return 'Sangrado inmediato post-procedimiento' + (v.control !== 'no' ? ' controlado' : ' no controlado') + (met.length ? ' con ' + h.list(met) : '');
        }
        case 'perforacion': {
          var c = { clips: 'clips', otsc: 'OTSC', endoloop: 'endoloop y clips', sutura: 'sutura endoscópica' }[v.cierre];
          return h.join('Perforación', h.has(v.mm) ? 'de ' + h.mm(v.mm) : '', de(v.loc)) + (v.cierre === 'no' ? ', no cerrable endoscópicamente' : c ? ', cerrada con ' + c : '');
        }
        case 'desaturacion': return 'Desaturación transitoria durante el procedimiento' + (h.has(v.spo2) ? ' (SpO2 mínima ' + h.num(v.spo2) + '%)' : '');
        case 'otra': return h.has(v.otra) ? 'Complicación: ' + String(v.otra).trim().replace(/\.$/, '') : '';
        default: return '';
      }
    },
  });
})();

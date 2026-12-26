// modules/lesiones.js — LESIONES del tracto digestivo alto (neoplasias, pólipos, subepiteliales, etc.)
// Todos los hallazgos son numbered:true → el motor asigna (#n) en v._tag (usar h.tag(v)).
(function () {
  'use strict';

  // ---------------------------------------------------------------- vocabularios
  var LOC_E = [
    { v: 'tercio superior del esófago', label: 'Tercio superior' },
    { v: 'tercio medio del esófago', label: 'Tercio medio' },
    { v: 'tercio inferior del esófago', label: 'Tercio inferior' },
    { v: 'unión esofagogástrica', label: 'UEG' }
  ];
  var LOC_G = ['cardias', 'fondo', 'cuerpo alto', 'cuerpo medio', 'cuerpo bajo', 'incisura angular', 'antro', 'región prepilórica', 'píloro'];
  var LOC_D = ['bulbo duodenal', 'rodilla duodenal', 'segunda porción duodenal', 'región periampular', 'tercera porción duodenal'];
  var PARED_G = ['curvatura menor', 'curvatura mayor', 'pared anterior', 'pared posterior'];
  var PARED_E = ['pared anterior', 'pared posterior', 'pared lateral derecha', 'pared lateral izquierda'];
  var PARED_D = ['cara medial', 'cara lateral', 'pared anterior', 'pared posterior'];
  var PARED_ALL = ['curvatura menor', 'curvatura mayor', 'pared anterior', 'pared posterior', 'pared lateral derecha', 'pared lateral izquierda', 'cara medial', 'cara lateral'];
  var ESO_RE = /tercio|esóf|esof|unión|union|cervical|torác|torac|UEG/i;

  var PARIS = [
    { v: '0-Ip', label: '0-Ip', hint: 'Protruida pediculada' },
    { v: '0-Isp', label: '0-Isp', hint: 'Protruida subpediculada (base ancha con cuello)' },
    { v: '0-Is', label: '0-Is', hint: 'Protruida sésil (altura > 2,5 mm, mayor que la pinza cerrada; > 1,2 mm en esófago escamoso)' },
    { v: '0-IIa', label: '0-IIa', hint: 'Superficial levemente elevada (altura ≤ 2,5 mm; ≤ 1,2 mm en esófago escamoso)' },
    { v: '0-IIb', label: '0-IIb', hint: 'Superficial plana, sin elevación ni depresión' },
    { v: '0-IIc', label: '0-IIc', hint: 'Superficial levemente deprimida' },
    { v: '0-III', label: '0-III', hint: 'Excavada (ulcerada)' },
    { v: '0-IIa+IIc', label: '0-IIa+IIc', hint: 'Elevada con depresión central (predomina la elevación)' },
    { v: '0-IIc+IIa', label: '0-IIc+IIa', hint: 'Deprimida con borde elevado (predomina la depresión)' },
    { v: '0-Is+IIc', label: '0-Is+IIc', hint: 'Protruida con depresión' },
    { v: '0-IIc+III', label: '0-IIc+III', hint: 'Deprimida con ulceración' },
    { v: '0-III+IIc', label: '0-III+IIc', hint: 'Excavada con borde deprimido (predomina la ulceración)' }
  ];
  var N_OPTS = [
    { v: '1', label: '1' }, { v: '2', label: '2' }, { v: '3', label: '3' }, { v: '4', label: '4' }, { v: '5', label: '5' },
    { v: '6', label: '6', raro: 1 }, { v: '7', label: '7', raro: 1 }, { v: '8', label: '8', raro: 1 }, { v: '9', label: '9', raro: 1 }, { v: '10', label: '10', raro: 1 }, // solo se ven si se dictó ese número (v1.2.80)
    { v: 'múltiples', label: 'Múltiples (>5)' }, { v: 'numerosos', label: 'Numerosos (>20)' }
  ];
  var NW = { '1': 'una', '2': 'dos', '3': 'tres', '4': 'cuatro', '5': 'cinco', '6': 'seis', '7': 'siete', '8': 'ocho', '9': 'nueve', '10': 'diez', 'múltiples': 'múltiples', 'numerosos': 'numerosas' };
  var NWM = { '1': 'un', '2': 'dos', '3': 'tres', '4': 'cuatro', '5': 'cinco', '6': 'seis', '7': 'siete', '8': 'ocho', '9': 'nueve', '10': 'diez', 'múltiples': 'múltiples', 'numerosos': 'numerosos' };

  // ---------------------------------------------------------------- utilidades
  function has(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.filter(has).length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function num(n) { return String(n).replace('.', ','); }
  function arr(x) { return Array.isArray(x) ? x.filter(has) : (has(x) ? [x] : []); }
  function comma() { return Array.prototype.slice.call(arguments).map(function (x) { return typeof x === 'string' ? x.trim() : x; }).filter(has).join(', ').replace(/, (\(#)/g, ' $1'); }
  function pl(v) { return has(v.n) && String(v.n) !== '1'; }
  function P(v, s, p) { return pl(v) ? p : s; }
  // "lesión" | "tres lesiones" | "múltiples lesiones"
  function nounN(v, sing, plur, masc) {
    if (!pl(v)) return sing;
    return (masc ? NWM : NW)[v.n] ? (masc ? NWM : NW)[v.n] + ' ' + plur : plur;
  }
  function seObs(v) { return pl(v) ? 'se observan' : 'se observa'; }
  function dim(v) {
    if (!has(v.size)) return '';
    return num(v.size) + (has(v.size2) ? ' × ' + num(v.size2) : '') + ' mm';
  }
  // "de aprox. 15 mm" | "la mayor de aprox. 15 mm"
  function sizeP(v, masc) {
    var d = dim(v); if (!d) return '';
    if (pl(v) && has(v.smin) && +v.smin < +v.size) return 'de ' + num(v.smin) + ' a ' + d; // «tres pólipos de 4 a 8 mm en fondo» (v1.2.80)
    return pl(v) ? (masc ? 'el mayor' : 'la mayor') + ' de aprox. ' + d : 'de aprox. ' + d;
  }
  // concl: "de 15 mm" | "la mayor de 15 mm"
  function sizeC(v, masc) {
    var d = dim(v); if (!d) return '';
    return pl(v) ? (has(v.smin) && +v.smin < +v.size ? 'de ' + num(v.smin) + ' a ' + d : 'de hasta ' + d) : 'de ' + d;
  }
  function cmArc(v) { return has(v.cm) ? 'a ' + num(v.cm) + ' cm de la arcada dentaria' : ''; }
  // ubicación con artículo: "la curvatura menor del antro, a 30 cm de la arcada dentaria"
  function artL(x) {
    x = String(x || '').trim();
    if (!x) return '';
    if (/^(el|la|los|las) /.test(x)) return x;
    return (/^(curvatura|pared|cara|unión|región|rodilla|incisura|segunda|tercera|cuarta|porción|papila|ampolla)/.test(x) ? 'la ' : 'el ') + x;
  }
  function deL(x) { return ('de ' + x).replace(/^de el /, 'del '); }
  function locCore(v, sinArt) {
    var l = has(v.locs) ? listY(arr(v.locs).map(artL)) : artL(v.loc);
    var p = has(v.pared) ? artL(v.pared) : '';
    var c = p && l ? p + ' ' + deL(l) : (l || p);
    if (sinArt) c = c.replace(/^(el|la|los|las) /, '').replace(/ y (el|la|los|las) /g, ' y ').replace(/, (el|la|los|las) /g, ', ');
    return comma(c, cmArc(v));
  }
  function listY(a, conj) {
    a = arr(a).map(String); conj = conj || 'y';
    if (a.length <= 1) return a.join('');
    return a.slice(0, -1).join(', ') + ' ' + conj + ' ' + a[a.length - 1];
  }
  // solo distancia (sin ubicación ni pared): "a 30 cm de la arcada dentaria", nunca "en a 30 cm…"
  function onlyCm(v) { return !has(v.locs) && !has(v.loc) && !has(v.pared); }
  function enLoc(v) { var c = locCore(v); return c ? (onlyCm(v) ? '' : 'en ') + c + (has(v.cm) ? ',' : '') : ''; }
  function locC(v) {
    // (EDA-15) en la conclusión, «incisura angularis» sin el paréntesis (evita «(INCISURA ANGULARIS) (#1)»)
    var c = fuseCuerpo(locCore(v, true)).replace(/\bdel ángulo \(incisura angularis\)/g, 'de la incisura angularis').replace(/\bángulo \(incisura angularis\)/g, 'incisura angularis');
    return c ? (onlyCm(v) ? '' : 'en ') + c : '';
  }
  // concl: "cuerpo alto y cuerpo medio" → "cuerpo alto y medio"
  function fuseCuerpo(c) { var prev; do { prev = c; c = c.replace(/(cuerpo (?:alto|medio|bajo)(?:(?:, | y )(?:alto|medio|bajo))*)(, | y )cuerpo (alto|medio|bajo)/, '$1$2$3'); } while (c !== prev); return c; }
  // adjetivo de órgano por sección (conclusión)
  var ORG_ADJ = { esofago: 'esofágica', estomago: 'gástrica', duodeno: 'duodenal' };
  function orgAdj(ctx, plural) { var a = ORG_ADJ[ctx && ctx.section] || ''; return a && plural ? (a === 'duodenal' ? 'duodenales' : a + 's') : a; }

  // ---------------------------------------------------------------- bloque terapéutico
  var TX = {
    no: { label: 'Sin terapéutica' },
    bx: { label: 'Biopsias', txt: 'se toman biopsias con pinza para estudio histológico', c: 'biopsiad' },
    bxm: { label: 'Biopsias múltiples', txt: 'se toman biopsias múltiples con pinza, de los bordes y del área central, para estudio histológico', c: 'biopsiad' },
    bob: { label: 'Biopsia sobre biopsia', txt: 'se toman biopsias profundas con técnica de biopsia sobre biopsia (bite-on-bite)', c: 'biopsiad' },
    pinza: { label: 'Pinza', txt: 'se realiza resección con pinza', how: 'con pinza', res: true },
    asaf: { label: 'Asa fría', txt: 'se realiza polipectomía con asa fría', how: 'con asa fría', res: true },
    asac: { label: 'Asa caliente', txt: 'se realiza polipectomía con asa caliente', how: 'con asa caliente', res: true },
    emr: { label: 'EMR', txt: 'se realiza mucosectomía endoscópica (EMR) con técnica de inyección y asa', how: 'mediante EMR', res: true },
    emrc: { label: 'EMR-C (capuchón)', txt: 'se realiza mucosectomía endoscópica asistida por capuchón (EMR-C)', how: 'mediante EMR-C', res: true },
    emrl: { label: 'EMR-L (ligadura)', txt: 'se realiza mucosectomía endoscópica con ligadura y asa (EMR-L)', how: 'mediante EMR-L', res: true },
    esd: { label: 'ESD', txt: 'se realiza disección endoscópica submucosa (ESD), con marcaje perimetral previo, incisión circunferencial y disección submucosa', how: 'mediante ESD', res: true },
    papil: { label: 'Papilectomía', txt: 'se realiza papilectomía endoscópica con asa', how: 'mediante papilectomía endoscópica', res: true }
  };
  var INY = [
    { v: 'no', label: 'Sin inyección' },
    { v: 'suero fisiológico', label: 'Suero fisiológico', hint: 'NaCl 0,9%' },
    { v: 'suero fisiológico e índigo carmín', label: 'Suero + índigo carmín' },
    { v: 'suero fisiológico, índigo carmín y adrenalina 1:10.000', label: '+ adrenalina 1:10.000' },
    { v: 'suero fisiológico, índigo carmín y adrenalina 1:20.000', label: '+ adrenalina 1:20.000' },
    { v: 'suero fisiológico, índigo carmín y adrenalina 1:100.000', label: '+ adrenalina 1:100.000' },
    { v: 'suero fisiológico, índigo carmín y adrenalina 1:200.000', label: '+ adrenalina 1:200.000' },
    { v: 'solución viscosa (gelatina/hidroxietilalmidón) con índigo carmín', label: 'Solución viscosa', hint: 'Mayor duración del lifting (útil en ESD/EMR)' }
  ];
  function isRes(v) { var t = TX[v.tx]; return !!(t && t.res); }
  function txFields(keys, def, opts) {
    opts = opts || {};
    var f = [
      { id: 'tx', label: 'Terapéutica', type: 'chips', options: keys.map(function (k) { return { v: k, label: TX[k].label }; }), default: def, wide: true },
      { id: 'iny', label: 'Inyección submucosa', type: 'chips', options: INY, default: opts.iny || 'no', show: isRes, wide: true },
      { id: 'lift', label: 'Elevación (lifting)', type: 'chips', default: 'adecuada', show: function (v) { return isRes(v) && has(v.iny) && v.iny !== 'no'; },
        options: [{ v: 'adecuada', label: 'Adecuada' }, { v: 'parcial', label: 'Parcial' }, { v: 'no-lifting', label: 'No-lifting', hint: 'Sin elevación: sugiere invasión submucosa profunda o fibrosis' }] },
      { id: 'bloque', label: 'Resección', type: 'chips', default: 'en bloque', show: isRes,
        options: [{ v: 'en bloque', label: 'En bloque' }, { v: 'fragmentada', label: 'Piecemeal', hint: 'Resección fragmentada' }] },
      { id: 'lecho', label: 'Lecho', type: 'chips', default: 'limpio', show: isRes,
        options: [{ v: 'limpio', label: 'Limpio' }, { v: 'autolimitado', label: 'Sangrado autolimitado' }, { v: 'tratado', label: 'Sangrado tratado' }, { v: 'residual', label: 'Tejido residual' }] },
      { id: 'hemo', label: 'Hemostasia / complemento', type: 'multi', default: [], show: isRes,
        options: [
          { v: 'coagulación con pinza hemostática (coagrasper)', label: 'Coagrasper' },
          { v: 'APC de los márgenes', label: 'APC márgenes' },
          { v: 'inyección de adrenalina diluida', label: 'Adrenalina' }] },
      { id: 'clips', label: 'N° clips', type: 'num', min: 0, max: 20, step: 1, default: '', show: isRes },
      { id: 'recup', label: 'Pieza recuperada', type: 'bool', default: true, show: isRes }
    ];
    if (opts.tattoo !== false) f.push({ id: 'tatuaje', label: 'Tatuaje', type: 'bool', default: false, hint: 'Marcaje con tinta china estéril para localización quirúrgica/endoscópica' });
    return f;
  }
  // biopsias múltiples / biopsia sobre biopsia de lesión maligna: el frasco declara 8 muestras (≥ 6 en linfoma)
  function nMult(v) { return v.tx === 'bxm' || v.tx === 'bob' ? ' (8 muestras)' : ''; }
  function txText(h, v) {
    var t = TX[v.tx]; var out = [];
    if (t && v.tx !== 'no') {
      if (!t.res) out.push(h.sent(t.txt));
      else {
        var iny = '';
        if (has(v.iny) && v.iny !== 'no') {
          var lift = v.lift === 'no-lifting' ? 'sin lograr elevación de la lesión (signo de no-lifting)'
            : v.lift === 'parcial' ? 'con elevación parcial de la lesión' : 'logrando adecuada elevación de la lesión';
          iny = 'previa inyección submucosa de ' + v.iny + ', ' + lift + ',';
        }
        var bl = v.bloque === 'fragmentada' ? ', con resección fragmentada (piecemeal)' : (v.bloque === 'en bloque' ? ', con resección en bloque' : '');
        if (v.tx === 'pinza') bl = v.bloque === 'fragmentada' ? ', en varios fragmentos' : (v.bloque === 'en bloque' ? ', en un fragmento' : '');
        out.push(h.sent(iny, t.txt, bl));
        var hemo = listY(arr(v.hemo));
        if (v.lecho === 'limpio') out.push(h.sent('lecho limpio, sin sangrado ni lesión residual'));
        else if (v.lecho === 'autolimitado') out.push(h.sent('sangrado leve inmediato del lecho, autolimitado; sin lesión residual visible'));
        else if (v.lecho === 'tratado') { var nCl = has(v.clips) && +v.clips > 0 && v._hcl ? (+v.clips === 1 ? '1 clip' : num(v.clips) + ' clips') : ''; out.push(h.sent('sangrado inmediato del lecho, que se controla', hemo || nCl ? 'mediante ' + [nCl, hemo].filter(Boolean).join(' y ') : '')); hemo = ''; }
        else if (v.lecho === 'residual') out.push(h.sent('se aprecia tejido residual en los márgenes del lecho'));
        if (hemo) out.push(h.sent('se complementa con', hemo));
        if (has(v.clips) && Number(v.clips) > 0 && !(v._hcl && v.lecho === 'tratado')) out.push(Number(v.clips) === 1 ? 'Se coloca 1 clip sobre el defecto.' : 'Se colocan ' + num(v.clips) + ' clips para cierre del defecto.');
        if (v.recup === true) out.push(h.sent(v.tx === 'pinza' ? 'se recupera el material' : P(v, 'se recupera la pieza', 'se recuperan las piezas'), 'para estudio histológico'));
        else if (v.recup === false) out.push(h.sent('no se logra recuperar', P(v, 'la pieza', 'las piezas')));
      }
    }
    if (v.tatuaje === true) out.push('Se realiza tatuaje con tinta china estéril en la submucosa adyacente, para su localización.');
    return h.join.apply(null, out);
  }
  // masc: el sustantivo de la conclusión es masculino (pólipo, tumor)
  function txConcl(v, masc) {
    var t = TX[v.tx]; if (!t || v.tx === 'no') return '';
    var suf = (masc ? 'o' : 'a') + (pl(v) ? 's' : '');
    if (!t.res) return '';
    if (v.tx === 'pinza') return 'resecad' + suf + ' ' + t.how;
    return 'resecad' + suf + ' ' + t.how + (v.bloque === 'fragmentada' ? ' en forma fragmentada' : (v.bloque === 'en bloque' ? ' en bloque' : ''));
  }

  // campos comunes
  function fLoc(opts, def, label) { var f = { id: 'loc', label: label || 'Ubicación', type: 'loc' }; if (opts) f.options = opts; if (def !== undefined) f.default = def; return f; }
  function fLocs(opts, def) { var f = { id: 'locs', label: 'Ubicación', type: 'locs' }; if (opts) f.options = opts; if (def !== undefined) f.default = def; return f; }
  function fPared(opts, def) { return { id: 'pared', label: 'Pared', type: 'chips', options: opts, default: def || '' }; }
  function fCm(show) { var f = { id: 'cm', label: 'cm desde arcada dentaria', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, default: '' }; if (show) f.show = show; return f; }
  function fN(def) { return { id: 'n', label: 'N° lesiones', type: 'chips', options: N_OPTS, default: def || '1' }; }
  function fSize(def, label) { return { id: 'size', label: label || 'Tamaño (mayor)', type: 'size', default: def === undefined ? '' : def }; }
  function fSize2() { return { id: 'size2', label: '2ª dimensión', type: 'size', default: '' }; }
  function fParis(def) { return { id: 'paris', label: 'París', type: 'chips', options: PARIS, default: def || '0-IIa', wide: true }; }

  var CIRC = [
    { v: 'menos del 25%', label: '<25%' }, { v: 'entre 25 y 50%', label: '25–50%' },
    { v: 'entre 50 y 75%', label: '50–75%' }, { v: 'más del 75%', label: '>75%' }, { v: 'la totalidad', label: 'Circunferencial' }
  ];
  // «Circunferencial» elegido como pared: el compromiso es la totalidad
  function circP(v) { return v.pared === 'circunferencial' ? Object.assign({}, v, { pared: '', circ: '', _cc: true }) : v; }
  function circTxt(v) { return v._cc ? 'que compromete la totalidad de la circunferencia' : has(v.circ) ? 'que compromete ' + String(v.circ).replace(/^entre (\d+) y (\d+)%/, 'entre el $1 y el $2%').replace(/^(menos|más) del/, '$1 del') + ' de la circunferencia' : ''; }
  var ESTEN = [
    { v: 'no', label: 'Sin estenosis' },
    { v: 'franqueable', label: 'Pasa el equipo', hint: 'Estenosis que permite el paso del endoscopio estándar' },
    { v: 'infranqueable', label: 'No pasa el equipo', hint: 'Estenosis que impide el paso del endoscopio estándar' }
  ];
  // dilatación registrada con paso del endoscopio: la estenosis fue infranqueable solo al inicio
  function dilPaso(ctx) { return ((ctx && ctx.sections && ctx.sections.eda_proc && ctx.sections.eda_proc.findings) || []).some(function (x) { return x && x.fid === 'tx_dilatacion' && (x.v || {}).resultado === 'paso'; }); }
  function estenTxt(v, ctx) {
    if (v.estenosis === 'infranqueable' && dilPaso(ctx)) return 'Determina estenosis del lumen que inicialmente no permite el paso del equipo.';
    if (v.estenosis === 'franqueable') return 'Determina estenosis del lumen que permite el paso del equipo.';
    if (v.estenosis === 'infranqueable') return 'Determina estenosis del lumen que no permite el paso del equipo, impidiendo evaluar los segmentos distales.';
    return '';
  }
  function estenC(v) { return v.estenosis === 'franqueable' ? 'con estenosis franqueable' : v.estenosis === 'infranqueable' ? 'con estenosis infranqueable' : ''; }
  var ASPECTO_TU = [
    { v: 'friable', label: 'Friable' }, { v: 'con sangrado al roce', label: 'Sangra al roce' },
    { v: 'con sangrado espontáneo activo', label: 'Sangrado espontáneo' }, { v: 'con fibrina y áreas de necrosis', label: 'Fibrina/necrosis' }
  ];
  var SIEWERT = [
    { v: 'I', label: 'Siewert I', hint: 'Adenocarcinoma de esófago distal: epicentro 1 a 5 cm sobre la UEG' },
    { v: 'II', label: 'Siewert II', hint: 'Cardias verdadero: epicentro entre 1 cm sobre y 2 cm bajo la UEG' },
    { v: 'III', label: 'Siewert III', hint: 'Subcardial: epicentro 2 a 5 cm bajo la UEG' }
  ];
  var REC_ONCO = [
    { v: 'etapificación con TC de tórax, abdomen y pelvis', label: 'TC TAP' },
    { v: 'ecoendoscopia para etapificación locorregional', label: 'Ecoendoscopia' },
    { v: 'evaluación por cirugía digestiva', label: 'Cirugía' },
    { v: 'presentación en comité oncológico', label: 'Comité oncológico' }
  ];
  // Indicaciones al alta activas con control automático: las recomendaciones de conducta van al pie (terapeutica.js
  // las toma de recPie) y no se repiten en el cuerpo. Sin pie, se mantienen en el cuerpo.
  function altaCtrl(ctx) {
    var a = ctx && ctx.sections && ctx.sections.alta;
    if (!a || !a.on) return false;
    var v = a.v || {}, ind = Array.isArray(v.ind) ? v.ind : ['control'];
    return ind.indexOf('control') >= 0 && (!has(v.control) || v.control === 'auto');
  }
  function pieLine(lbl, v, h, txt) {
    txt = String(txt || '').trim();
    return txt ? lbl + (h.tag(v) ? ' ' + h.tag(v) : '') + ': ' + txt.charAt(0).toLowerCase() + txt.slice(1) : '';
  }
  function netLab(v) { return v.lab === true ? 'Se sugiere complementar con gastrinemia y cromogranina A' + (v.tipo === 'g1' ? ', y estudio de gastritis autoinmune (anticuerpos anticélulas parietales, vitamina B12).' : '.') : ''; }
  var LINF_REC = 'Se sugiere estudio de Helicobacter pylori e inmunohistoquímica.';
  function recOnco(h, v) { return has(v.rec) ? h.sent('se sugiere', listY(arr(v.rec))) : ''; }

  // ================================================================ 1a) LESIÓN SUPERFICIAL GÁSTRICA
  var DEEP_G = [
    { v: 'convergencia de pliegues con amputación abrupta', label: 'Pliegues amputados' },
    { v: 'convergencia de pliegues con fusión', label: 'Pliegues fusionados' },
    { v: 'engrosamiento en palillo de tambor (clubbing) de los pliegues', label: 'Clubbing de pliegues' },
    { v: 'ulceración profunda', label: 'Ulceración profunda' },
    { v: 'elevación submucosa en el área deprimida', label: 'Elevación SM', hint: 'Masa o engrosamiento submucoso bajo la lesión' },
    { v: 'rigidez de la pared, sin deformación con la insuflación', label: 'Rigidez', hint: 'No se deforma con insuflación/desinsuflación' },
    { v: 'signo de no-lifting a la inyección submucosa', label: 'No-lifting' }
  ];
  function vsCancer(v) { return v.ev === 'mag' && v.dl === 'presente' && (v.mv === 'irregular' || v.ms === 'irregular'); }
  function recG(v) {
    if (v.rec && v.rec !== 'auto') return v.rec;
    if (has(v.deep)) return 'qx';
    if (vsCancer(v)) return 'esd';
    return 'bx';
  }
  var REC_TXT = {
    esd: ['Se sugiere evaluación para resección endoscópica mediante disección submucosa (ESD).', 'candidata a ESD'],
    emr: ['Se sugiere resección endoscópica (EMR).', 'candidata a resección endoscópica'],
    eus: ['Se sugiere ecoendoscopia para etapificación.', 'se sugiere ecoendoscopia'],
    qx: ['Se sugiere completar etapificación y evaluación por equipo quirúrgico-oncológico.', 'se sugiere etapificación'],
    bx: ['Se sugiere correlación histológica y control endoscópico.', ''],
    none: ['', '']
  };
  EndoApp.finding({
    id: 'les_sup_gastrica',
    label: 'Lesión superficial gástrica (neoplasia temprana)',
    group: 'Lesiones neoplásicas',
    where: ['estomago'],
    keywords: 'paris 0-IIa 0-IIc cancer gastrico precoz incipiente neoplasia temprana VS MESDA-G nbi magnificacion linea demarcatoria ESD EMR adenoma',
    numbered: true,
    fields: [
      fLoc(LOC_G, 'antro'), fPared(PARED_G, 'curvatura menor'),
      fSize(), fSize2(),
      fParis('0-IIa'),
      { id: 'color', label: 'Color', type: 'chips', default: 'eritematosa',
        options: [{ v: 'eritematosa', label: 'Eritematosa' }, { v: 'pálida (decolorada)', label: 'Pálida' }, { v: 'isocrómica', label: 'Isocrómica' }, { v: 'de coloración mixta', label: 'Mixta' }] },
      { id: 'ev', label: 'Evaluación', type: 'chips', default: 'lb',
        options: [{ v: 'mag', label: 'NBI + magnificación' }, { v: 'nbi', label: 'NBI sin magnificación' }, { v: 'lb', label: 'Solo luz blanca' }] },
      { id: 'dl', label: 'Línea demarcatoria (DL)', type: 'chips', default: 'presente', show: function (v) { return v.ev === 'mag'; },
        options: [{ v: 'presente', label: 'Presente', hint: 'Límite nítido entre la mucosa lesional y la no lesional' }, { v: 'ausente', label: 'Ausente' }] },
      { id: 'mv', label: 'Patrón microvascular (V)', type: 'chips', default: 'irregular', show: function (v) { return v.ev === 'mag'; },
        options: [{ v: 'regular', label: 'Regular', hint: 'Capilares de forma, distribución y disposición homogéneas' }, { v: 'irregular', label: 'Irregular', hint: 'Vasos heterogéneos en forma, calibre y distribución' }, { v: 'ausente', label: 'Ausente', hint: 'No visible (p. ej., cubierto por sustancia blanca opaca)' }] },
      { id: 'ms', label: 'Patrón microsuperficie (S)', type: 'chips', default: 'irregular', show: function (v) { return v.ev === 'mag'; },
        options: [{ v: 'regular', label: 'Regular', hint: 'Epitelio marginal de cripta homogéneo' }, { v: 'irregular', label: 'Irregular', hint: 'Criptas heterogéneas o desestructuradas' }, { v: 'ausente', label: 'Ausente', hint: 'Patrón superficial no visible' }] },
      { id: 'ul', label: 'Ulceración', type: 'chips', default: 'UL0',
        options: [{ v: 'UL0', label: 'UL0', hint: 'Sin ulceración ni cicatriz' }, { v: 'UL1', label: 'UL1', hint: 'Con ulceración activa o cicatriz (relevante para criterios de ESD)' }] },
      { id: 'deep', label: 'Signos de invasión profunda', type: 'multi', options: DEEP_G, default: [], wide: true },
      { id: 'rec', label: 'Recomendación', type: 'chips', default: 'auto',
        options: [{ v: 'auto', label: 'Automática', hint: 'ESD si VS/MESDA-G sugiere cáncer sin signos de invasión profunda; etapificación si hay signos de invasión profunda' },
          { v: 'esd', label: 'ESD' }, { v: 'emr', label: 'EMR' }, { v: 'eus', label: 'Ecoendoscopia' }, { v: 'qx', label: 'Etapificación/cirugía' }, { v: 'bx', label: 'Histología y control' }, { v: 'none', label: 'Ninguna' }] }
    ].concat(txFields(['no', 'bx', 'emr', 'esd'], 'bx', { iny: 'suero fisiológico e índigo carmín' })),
    text: function (v, h, ctx) {
      var s1 = h.sent(enLoc(v), 'se observa una lesión superficial', h.tag(v), has(v.paris) ? 'París ' + v.paris + ',' : '', sizeP(v) ? sizeP(v) + ',' : '', v.color ? v.color + ',' : '', v.ev === 'mag' && v.dl === 'presente' ? 'de bordes bien definidos' : '');
      var s2 = '';
      if (v.ev === 'mag') {
        var vs = [];
        if (v.dl === 'presente') vs.push('línea demarcatoria presente'); else if (v.dl === 'ausente') vs.push('ausencia de línea demarcatoria');
        if (has(v.mv)) vs.push('patrón microvascular ' + v.mv);
        if (has(v.ms)) vs.push('patrón de microsuperficie ' + v.ms);
        var dx = '';
        if (v.dl === 'presente' && (v.mv === 'irregular' || v.ms === 'irregular')) dx = ', hallazgos que cumplen criterios del algoritmo MESDA-G y son sugerentes de cáncer gástrico precoz';
        else if (has(v.dl)) dx = ', sin criterios de cáncer según el algoritmo MESDA-G';
        s2 = vs.length ? h.sent('a la evaluación con NBI y magnificación se identifica', listY(vs), '(clasificación VS)' + dx) : h.sent('se evalúa con NBI y magnificación');
      } else if (v.ev === 'nbi') s2 = 'Con NBI sin magnificación se aprecia área bien delimitada, de patrón distinto a la mucosa circundante.';
      var s3 = has(v.deep) ? h.sent('se aprecia', listY(arr(v.deep)) + ',', 'sugerente de invasión submucosa profunda (SM2 o más)')
        : h.sent('sin signos endoscópicos de invasión submucosa profunda');
      if (v.ul === 'UL1') s3 = s3.replace(/\.$/, '; con ulceración o cicatriz (UL1).');
      else if (v.ul === 'UL0') s3 = s3.replace(/\.$/, '; sin ulceración (UL0).');
      var tx = txText(h, v);
      var rec = isRes(v) || altaCtrl(ctx) ? '' : REC_TXT[recG(v)][0];
      return h.join(s1, s2, s3, tx, rec);
    },
    recPie: function (v, h) { return pieLine('Lesión superficial gástrica', v, h, isRes(v) ? '' : REC_TXT[recG(v)][0]); },
    concl: function (v, h, ctx) {
      var dx = has(v.deep) ? 'con signos de invasión submucosa profunda' : (vsCancer(v) ? 'sugerente de cáncer gástrico precoz' : '');
      var rec = isRes(v) ? txConcl(v) : (altaCtrl(ctx) ? '' : REC_TXT[recG(v)][1]);
      if (recG(v) === 'qx' && has(v.deep) && !isRes(v) && !altaCtrl(ctx)) rec = 'se sugiere etapificación';
      return comma('Lesión superficial gástrica' + (has(v.paris) ? ' París ' + v.paris : '') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), dx, rec);
    },
    biopsy: function (v, h) { return comma('Lesión' + (has(v.paris) ? ' ' + v.paris : '') + (v.loc ? ' de ' + v.loc : ''), v.pared) + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 1b) LESIÓN SUPERFICIAL ESOFÁGICA (escamosa / Barrett)
  var JES = [
    { v: 'A', label: 'Tipo A', hint: 'IPCL normal o con cambios mínimos: no neoplásico / inflamación' },
    { v: 'B1', label: 'Tipo B1', hint: 'Vasos en asa con dilatación, tortuosidad, calibre irregular y forma variable → EP/LPM' },
    { v: 'B2', label: 'Tipo B2', hint: 'Vasos sin formación de asa (multilayered/estirados) → MM/SM1' },
    { v: 'B3', label: 'Tipo B3', hint: 'Vasos muy dilatados, gruesos (> 3 veces B2, ~60 µm) → SM2 o más' }
  ];
  var AVA = [
    { v: 'no', label: 'Sin AVA' },
    { v: 'pequeña', label: 'AVA pequeña', hint: '≤ 0,5 mm → EP/LPM' },
    { v: 'mediana', label: 'AVA mediana', hint: '> 0,5 y < 3 mm → MM/SM1' },
    { v: 'grande', label: 'AVA grande', hint: '≥ 3 mm → SM2 o más' }
  ];
  var INOUE = [
    { v: 'I', label: 'I', hint: 'IPCL normal' },
    { v: 'II', label: 'II', hint: 'Dilatación/elongación: inflamatorio o regenerativo' },
    { v: 'III', label: 'III', hint: 'Cambios mínimos: lesión borderline (neoplasia intraepitelial de bajo grado)' },
    { v: 'IV', label: 'IV', hint: '2-3 de 4 cambios (dilatación, tortuosidad, calibre y forma irregulares): neoplasia de alto grado' },
    { v: 'V1', label: 'V1', hint: 'Los 4 cambios: carcinoma M1 (EP)' },
    { v: 'V2', label: 'V2', hint: 'V1 + elongación: carcinoma M2 (LPM)' },
    { v: 'V3', label: 'V3', hint: 'Destrucción parcial de IPCL: M3/SM1' },
    { v: 'VN', label: 'VN', hint: 'Neovasos gruesos tumorales: SM2 o más' }
  ];
  var DEPTH_TXT = ['', 'EP/LPM (intramucosa)', 'MM/SM1', 'SM2 o mayor'];
  function depthE(v) {
    if (v.epit === 'barrett') return -1;
    if (v.clas === 'no' || !v.clas) return 0;
    var d = 0;
    if (v.clas === 'inoue') {
      d = { V1: 1, V2: 1, V3: 2, VN: 3, IV: 1 }[v.ipcl] || 0;
    } else {
      d = { B1: 1, B2: 2, B3: 3 }[v.jes] || 0;
      var a = { pequeña: 1, mediana: 2, grande: 3 }[v.ava] || 0;
      if (a > d) d = a;
    }
    return d;
  }
  function bingIrreg(v) { return v.bing_s === 'irregular' || v.bing_v === 'irregular'; }
  function recE(v) {
    if (v.rec && v.rec !== 'auto') return v.rec;
    if (has(v.deep)) return 'qx';
    if (v.epit === 'barrett') return bingIrreg(v) ? 'emr' : 'bx';
    var d = depthE(v);
    if (d === 3) return 'qx';
    if (d === 2) return 'esdrel';
    if (d === 1) return 'esd';
    return 'bx';
  }
  var REC_E = {
    esd: ['Se sugiere resección endoscópica mediante ESD (indicación absoluta).', 'candidata a ESD'],
    esdrel: ['Profundidad estimada MM/SM1: indicación relativa de ESD; se sugiere discusión en comité.', 'indicación relativa de ESD'],
    emr: ['Se sugiere resección endoscópica (EMR/ESD) con fines diagnósticos y terapéuticos.', 'candidata a resección endoscópica'],
    eus: ['Se sugiere ecoendoscopia para etapificación.', 'se sugiere ecoendoscopia'],
    qx: ['Se sugiere completar etapificación y evaluación por comité oncológico.', 'se sugiere etapificación'],
    bx: ['Se sugiere correlación histológica y control endoscópico.', ''],
    none: ['', '']
  };
  function recSE(v) {
    var rk = recE(v);
    var rec = isRes(v) ? '' : REC_E[rk][0];
    if (!isRes(v) && (rk === 'esd' || rk === 'esdrel') && (v.circ === 'más del 75%' || v.circ === 'la totalidad')) rec += ' Compromiso circunferencial mayor al 75%: alto riesgo de estenosis post-ESD, considerar profilaxis.';
    return rec;
  }
  var DEEP_E = [
    { v: 'nódulo o engrosamiento en la superficie', label: 'Nódulo/engrosamiento' },
    { v: 'depresión profunda', label: 'Depresión profunda' },
    { v: 'ulceración', label: 'Ulceración' },
    { v: 'rigidez de la pared a la insuflación', label: 'Rigidez' },
    { v: 'signo de no-lifting a la inyección submucosa', label: 'No-lifting' }
  ];
  function isEsc(v) { return v.epit !== 'barrett'; }
  EndoApp.finding({
    id: 'les_sup_esofagica',
    label: 'Lesión superficial esofágica (escamosa / Barrett)',
    group: 'Lesiones neoplásicas',
    where: ['esofago'],
    keywords: 'paris neoplasia temprana escamosa carcinoma superficial IPCL inoue JES AVA brownish area barrett displasia BING ESD lugol',
    numbered: true,
    fields: [
      { id: 'epit', label: 'Epitelio', type: 'chips', default: 'escamoso', options: [{ v: 'escamoso', label: 'Escamoso' }, { v: 'barrett', label: 'Barrett', hint: 'Lesión sobre esófago de Barrett' }] },
      fLoc(LOC_E, 'tercio medio del esófago'), fCm(), fPared(PARED_E, ''),
      fSize(), fSize2(),
      fParis('0-IIb'),
      { id: 'circ', label: 'Circunferencia', type: 'chips', default: 'menos del 25%', options: CIRC, hint: '> 75% implica alto riesgo de estenosis post-ESD' },
      { id: 'bba', label: 'Área marrón NBI (brownish area)', type: 'bool', default: true, show: isEsc },
      { id: 'clas', label: 'Clasificación IPCL', type: 'chips', default: 'no', show: isEsc,
        options: [{ v: 'jes', label: 'JES', hint: 'Japan Esophageal Society (2012): tipos A, B1-B3 y AVA' }, { v: 'inoue', label: 'Inoue', hint: 'Clasificación IPCL de Inoue: I a V (V1, V2, V3, VN)' }, { v: 'no', label: 'Sin magnificación' }] },
      { id: 'jes', label: 'JES', type: 'chips', options: JES, default: 'B1', show: function (v) { return isEsc(v) && v.clas === 'jes'; } },
      { id: 'ava', label: 'Área avascular (AVA)', type: 'chips', options: AVA, default: 'no', show: function (v) { return isEsc(v) && v.clas === 'jes'; } },
      { id: 'ipcl', label: 'Inoue IPCL', type: 'chips', options: INOUE, default: 'V1', show: function (v) { return isEsc(v) && v.clas === 'inoue'; } },
      { id: 'lugol', label: 'Lugol', type: 'chips', default: 'no', show: isEsc,
        options: [{ v: 'no', label: 'No realizado' }, { v: 'void', label: 'No teñida', hint: 'Zona Lugol-voiding (no teñida)' }, { v: 'pink', label: 'No teñida + pink sign', hint: 'Pink color sign: la zona no teñida vira a rosado a los 2-3 min; sugiere neoplasia de alto grado/carcinoma' }] },
      { id: 'bing_s', label: 'BING: patrón mucoso', type: 'chips', default: '', show: function (v) { return v.epit === 'barrett'; },
        options: [{ v: 'regular', label: 'Regular', hint: 'Circular, crestas/vellosidades o tubular de disposición ordenada' }, { v: 'irregular', label: 'Irregular', hint: 'Patrón ausente o desordenado: sugiere displasia' }] },
      { id: 'bing_v', label: 'BING: patrón vascular', type: 'chips', default: '', show: function (v) { return v.epit === 'barrett'; },
        options: [{ v: 'regular', label: 'Regular', hint: 'Vasos siguiendo las crestas, ramificación normal' }, { v: 'irregular', label: 'Irregular', hint: 'Vasos focales o difusos sin patrón normal: sugiere displasia' }] },
      { id: 'deep', label: 'Signos de invasión profunda', type: 'multi', options: DEEP_E, default: [], wide: true },
      { id: 'rec', label: 'Recomendación', type: 'chips', default: 'auto',
        options: [{ v: 'auto', label: 'Automática', hint: 'Según profundidad estimada (JES/Inoue) o BING en Barrett' },
          { v: 'esd', label: 'ESD' }, { v: 'emr', label: 'EMR' }, { v: 'eus', label: 'Ecoendoscopia' }, { v: 'qx', label: 'Etapificación/comité' }, { v: 'bx', label: 'Histología y control' }, { v: 'none', label: 'Ninguna' }] }
    ].concat(txFields(['no', 'bx', 'emr', 'emrl', 'esd'], 'bx', { iny: 'suero fisiológico e índigo carmín' })),
    text: function (v, h, ctx) {
      var bar = v.epit === 'barrett';
      var s1 = h.sent(enLoc(v), 'se observa una lesión superficial', h.tag(v), bar ? 'sobre epitelio de Barrett,' : '', has(v.paris) ? 'París ' + v.paris + ',' : '', sizeP(v) ? sizeP(v) + ',' : '', circTxt(v));
      var s2 = '', s3 = '';
      if (!bar) {
        var nb = v.bba === true ? 'con NBI se identifica área marrón (brownish area) bien delimitada' : '';
        var mg = '';
        if (v.clas === 'jes' && has(v.jes)) {
          var ava = v.ava && v.ava !== 'no' ? 'con área avascular (AVA) ' + v.ava : 'sin áreas avasculares (AVA)';
          mg = (v.jes === 'A' ? 'a la magnificación se observan vasos tipo A (clasificación JES), sin sospecha de neoplasia' : 'a la magnificación se observan vasos tipo ' + v.jes + ' (clasificación JES), ' + ava);
        } else if (v.clas === 'inoue' && has(v.ipcl)) mg = 'a la magnificación se observa patrón IPCL tipo ' + v.ipcl + ' de Inoue';
        var d = depthE(v);
        var dtxt = d > 0 ? ', compatible con profundidad de invasión ' + DEPTH_TXT[d] : '';
        if (v.clas === 'inoue' && v.ipcl === 'IV') dtxt = ', sugerente de neoplasia intraepitelial de alto grado';
        if (v.clas === 'inoue' && v.ipcl === 'III') dtxt = ', sugerente de lesión borderline';
        s2 = (nb || mg) ? h.sent([nb, mg].filter(has).join('; ') + dtxt) : '';
        if (v.lugol === 'void') s3 = 'A la cromoendoscopia con Lugol se aprecia zona no teñida, de bordes bien definidos.';
        else if (v.lugol === 'pink') s3 = 'A la cromoendoscopia con Lugol se aprecia zona no teñida, con signo de color rosado (pink color sign) positivo.';
      } else {
        var b = [];
        if (has(v.bing_s)) b.push('patrón mucoso ' + v.bing_s);
        if (has(v.bing_v)) b.push('patrón vascular ' + v.bing_v);
        if (b.length) s2 = h.sent('con NBI se observa', listY(b), bingIrreg(v) ? '(criterios BING), sugerente de displasia/neoplasia' : '(criterios BING), sin elementos sugerentes de displasia');
      }
      var s4 = has(v.deep) ? h.sent('se aprecia', listY(arr(v.deep)) + ',', 'sugerente de invasión submucosa profunda') : (depthE(v) === 3 ? '' : h.sent('sin signos endoscópicos de invasión profunda'));
      var tx = txText(h, v);
      return h.join(s1, s2, s3, s4, tx, altaCtrl(ctx) ? '' : recSE(v));
    },
    recPie: function (v, h, ctx) {
      // Barrett con lesión visible: el pie ya indica conducta en centro con experiencia; no agregar "control endoscópico"
      var bl = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (f) { return f && f.fid === 'eso_barrett' && f.v && f.v.lesion === 'si'; });
      return bl && recE(v) === 'bx' ? '' : pieLine('Lesión superficial esofágica', v, h, recSE(v));
    },
    concl: function (v, h, ctx) {
      var bar = v.epit === 'barrett';
      var dx = '';
      if (has(v.deep)) dx = 'con signos de invasión profunda';
      else if (bar) dx = bingIrreg(v) ? 'sugerente de neoplasia sobre Barrett (BING)' : '';
      else {
        var d = depthE(v);
        if (d > 0) dx = 'sugerente de neoplasia escamosa superficial ' + DEPTH_TXT[d].replace(' (intramucosa)', '') + (v.clas === 'jes' && has(v.jes) ? ' (JES ' + v.jes + ')' : (v.clas === 'inoue' && has(v.ipcl) ? ' (Inoue ' + v.ipcl + ')' : ''));
        else if (v.lugol === 'pink') dx = 'pink color sign positivo';
      }
      var rec = isRes(v) ? txConcl(v) : (altaCtrl(ctx) ? '' : REC_E[recE(v)][1]);
      return comma('Lesión superficial esofágica' + (bar ? ' sobre Barrett' : '') + (has(v.paris) ? ' París ' + v.paris : '') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), dx, rec);
    },
    biopsy: function (v, h) { return comma('Lesión esofágica' + (has(v.paris) ? ' ' + v.paris : ''), has(v.cm) ? num(v.cm) + ' cm' : (v.loc || '')) + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 2a) NEOPLASIA GÁSTRICA AVANZADA (Borrmann)
  var BORRMANN = [
    { v: 'I', label: 'Borrmann I', hint: 'Polipoide/fungoide, bien delimitado, sin ulceración' },
    { v: 'II', label: 'Borrmann II', hint: 'Ulcerado, con bordes elevados nítidos y bien delimitados' },
    { v: 'III', label: 'Borrmann III', hint: 'Ulcerado, con bordes infiltrados y mal delimitados' },
    { v: 'IV', label: 'Borrmann IV', hint: 'Infiltrativo difuso (linitis plástica), sin úlcera ni límites netos' },
    { v: 'V', label: 'Borrmann V', hint: 'No clasificable en los tipos anteriores' }
  ];
  var BORR_TXT = {
    I: 'lesión tumoral| polipoidea (vegetante), bien delimitada, sin ulceración',
    II: 'lesión tumoral| ulcerada, de bordes elevados, nítidos y bien delimitados',
    III: 'lesión tumoral| ulcerada, de bordes elevados e infiltrados, mal delimitados',
    IV: 'engrosamiento difuso e infiltrativo de la pared|, con pliegues engrosados y rígidos y escasa distensibilidad a la insuflación',
    V: 'lesión tumoral| de morfología no clasificable'
  };
  function tagIn(t, tag) { return t.replace('|', tag ? ' ' + tag : ''); }
  function extG(v) {
    var a = v.loc || '', b = (v.hasta && v.hasta !== v.loc) ? v.hasta : '';
    if (a && b) return 'desde ' + a + ' hasta ' + b;
    return a || b;
  }
  EndoApp.finding({
    id: 'les_neo_gastrica_avanzada',
    label: 'Neoplasia gástrica avanzada (Borrmann)',
    group: 'Lesiones neoplásicas',
    where: ['estomago'],
    keywords: 'cancer gastrico avanzado tumor borrmann linitis plastica adenocarcinoma siewert cardias estenosis piloro',
    numbered: true,
    fields: [
      { id: 'borrmann', label: 'Borrmann', type: 'chips', options: BORRMANN, default: 'III', wide: true },
      fLoc(LOC_G, 'cuerpo bajo', 'Desde'),
      { id: 'hasta', label: 'Hasta', type: 'loc', options: LOC_G, default: '', hint: 'Solo si compromete más de una región' },
      fPared(PARED_G.concat(['circunferencial']), 'curvatura menor'),
      fSize('', 'Tamaño (mm)'),
      { id: 'circ', label: 'Circunferencia', type: 'chips', options: CIRC, default: 'entre 25 y 50%' },
      { id: 'aspecto', label: 'Aspecto', type: 'multi', options: ASPECTO_TU, default: ['friable'] },
      { id: 'estenosis', label: 'Estenosis', type: 'chips', options: ESTEN, default: 'no' },
      { id: 'piloro', label: 'Compromete píloro', type: 'bool', default: false },
      { id: 'piloro_no', label: 'Dejar escrito «sin compromiso del píloro»', type: 'bool', default: false, show: function (v) { return v.piloro !== true && v.estenosis !== 'infranqueable'; } },
      { id: 'ueg', label: 'Compromete UEG', type: 'bool', default: false },
      { id: 'ueg_no', label: 'Dejar escrito «sin compromiso de la UEG»', type: 'bool', default: false, show: function (v) { return v.ueg !== true; } },
      { id: 'siewert', label: 'Siewert', type: 'chips', options: SIEWERT, default: 'III', show: function (v) { return v.ueg === true; } },
      { id: 'rec', label: 'Sugerencias', type: 'multi', options: REC_ONCO, default: ['etapificación con TC de tórax, abdomen y pelvis', 'presentación en comité oncológico'], wide: true }
    ].concat(txFields(['no', 'bx', 'bxm'], 'bxm')),
    text: function (v, h, ctx) {
      v = circP(v);
      var e = extG(v);
      var lt = tagIn(v.borrmann && BORR_TXT[v.borrmann] ? BORR_TXT[v.borrmann] : 'lesión tumoral|', h.tag(v));
      var tramo = (v.loc && v.hasta && v.hasta !== v.loc);
      var wh = tramo ? (v.pared ? 'en ' + artL(v.pared) + ', ' : '') + 'desde ' + artL(v.loc) + ' hasta ' + artL(v.hasta) + ','
        : (v.loc || v.pared ? 'en ' + locCore({ loc: v.loc, pared: v.pared }) : '');
      var ltp = lt.split(/,(.*)/);
      var s1 = h.sent(wh, /^engros/.test(lt) ? 'se observa un' : 'se observa una', ltp[0] + (sizeP(v) ? ' ' + sizeP(v) : '') + (ltp[1] ? ',' + ltp[1] : '') + ',', has(v.aspecto) ? listY(arr(v.aspecto)) + ',' : '', circTxt(v) ? circTxt(v) + ',' : '', v.borrmann ? 'compatible con neoplasia gástrica avanzada Borrmann ' + v.borrmann : '');
      var comp = [];
      if (v.piloro === true) comp.push('el píloro');
      if (v.ueg === true) comp.push('la unión esofagogástrica' + (has(v.siewert) ? ' (tumor de la UEG Siewert ' + v.siewert + ')' : ''));
      var sinC = []; if (v.piloro !== true && v.piloro_no === true && v.estenosis !== 'infranqueable') sinC.push('del píloro'); if (v.ueg !== true && v.ueg_no === true) sinC.push('de la unión esofagogástrica');
      var s2 = comp.length ? h.sent('compromete', listY(comp)) : ''; if (sinC.length) s2 = h.join(s2, h.sent('sin compromiso', sinC.join(' ni ')));
      return h.join(s1, s2, estenTxt(v, ctx), txText(h, v), altaCtrl(ctx) ? '' : recOnco(h, v));
    },
    recPie: function (v, h) { return pieLine('Lesión tumoral gástrica', v, h, recOnco(h, v)); },
    concl: function (v, h) {
      v = circP(v);
      var e = extG(v);
      var c = [];
      if (v.piloro === true) c.push('compromiso pilórico');
      if (v.ueg === true) c.push('compromiso de la unión esofagogástrica' + (has(v.siewert) ? ' (Siewert ' + v.siewert + ')' : ''));
      var cc = c.length ? 'con ' + listY(c) : '';
      var tr = (v.loc && v.hasta && v.hasta !== v.loc) ? (v.pared ? v.pared + ', de ' : 'de ') + v.loc + ' a ' + v.hasta : locCore({ loc: v.loc, pared: v.pared }, true);
      // sin afirmar histología: "lesión tumoral … de aspecto neoplásico avanzado"
      return comma('Lesión tumoral gástrica' + (sizeC(v) ? ' ' + sizeC(v) : '') + (v._cc ? ' circunferencial' : '') + (tr ? (/^de /.test(tr) ? ' ' : ' en ') + tr : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), 'de aspecto neoplásico avanzado', v.borrmann ? 'Borrmann ' + v.borrmann : '', cc, estenC(v), txConcl(v));
    },
    biopsy: function (v, h) { return 'Lesión tumoral gástrica' + (v.loc ? ' de ' + v.loc + (v.hasta && v.hasta !== v.loc ? ' a ' + v.hasta : '') : '') + (h.tag(v) ? ' ' + h.tag(v) : '') + nMult(v); }
  });

  // ================================================================ 2b) NEOPLASIA ESOFÁGICA AVANZADA
  var FORMA_E = [
    { v: '1', label: 'Vegetante (tipo 1)', hint: 'JES tipo 1: protruida, exofítica' },
    { v: '2', label: 'Ulcerada localizada (tipo 2)', hint: 'JES tipo 2: ulcerada con bordes elevados bien delimitados' },
    { v: '3', label: 'Ulcero-infiltrante (tipo 3)', hint: 'JES tipo 3: ulcerada con bordes infiltrados mal delimitados' },
    { v: '4', label: 'Infiltrante difusa (tipo 4)', hint: 'JES tipo 4: infiltración difusa, habitualmente estenosante' },
    { v: '5', label: 'No clasificable (tipo 5)', hint: 'JES tipo 5: no clasificable' }
  ];
  var FORMA_TXT = {
    '1': ['lesión tumoral| vegetante, exofítica', 'vegetante'],
    '2': ['lesión tumoral| ulcerada, de bordes elevados y bien delimitados', 'ulcerada'],
    '3': ['lesión tumoral| ulcerada e infiltrante, de bordes elevados mal delimitados', 'ulcero-infiltrante'],
    '4': ['engrosamiento infiltrativo difuso de la pared|, de aspecto estenosante', 'infiltrante difusa'],
    '5': ['lesión tumoral| de morfología no clasificable', 'de morfología no clasificable']
  };
  function rangoCm(v) {
    if (has(v.cmd) && has(v.cmh)) return 'desde los ' + num(v.cmd) + ' hasta los ' + num(v.cmh) + ' cm de la arcada dentaria';
    if (has(v.cmd)) return 'desde los ' + num(v.cmd) + ' cm de la arcada dentaria';
    if (has(v.cmh)) return 'hasta los ' + num(v.cmh) + ' cm de la arcada dentaria';
    return '';
  }
  function extCm(v) {
    if (has(v.cmd) && has(v.cmh) && Number(v.cmh) > Number(v.cmd)) return 'extensión longitudinal de aprox. ' + num(Math.round((Number(v.cmh) - Number(v.cmd)) * 10) / 10) + ' cm';
    return '';
  }
  EndoApp.finding({
    id: 'les_neo_esofagica_avanzada',
    label: 'Neoplasia esofágica avanzada',
    group: 'Lesiones neoplásicas',
    where: ['esofago'],
    keywords: 'cancer esofago avanzado tumor vegetante ulcerado infiltrante estenosis escamoso adenocarcinoma siewert arcada',
    numbered: true,
    fields: [
      { id: 'forma', label: 'Morfología', type: 'chips', options: FORMA_E, default: '3', wide: true },
      fLoc(LOC_E, 'tercio medio del esófago'),
      { id: 'cmd', label: 'Desde (cm arcada)', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, default: '' },
      { id: 'cmh', label: 'Hasta (cm arcada)', type: 'num', unit: 'cm', min: 14, max: 45, step: 1, default: '' },
      fPared(PARED_E.concat(['circunferencial']), ''),
      { id: 'circ', label: 'Circunferencia', type: 'chips', options: CIRC, default: 'entre 50 y 75%' },
      { id: 'aspecto', label: 'Aspecto', type: 'multi', options: ASPECTO_TU, default: ['friable'] },
      { id: 'estenosis', label: 'Estenosis', type: 'chips', options: ESTEN, default: 'no' },
      { id: 'ueg', label: 'Compromete UEG', type: 'bool', default: false },
      { id: 'ueg_no', label: 'Dejar escrito «sin compromiso de la UEG»', type: 'bool', default: false, show: function (v) { return v.ueg !== true && v.estenosis !== 'infranqueable'; } },
      { id: 'siewert', label: 'Siewert', type: 'chips', options: SIEWERT, default: 'I', show: function (v) { return v.ueg === true; } },
      { id: 'rec', label: 'Sugerencias', type: 'multi', options: REC_ONCO, default: ['etapificación con TC de tórax, abdomen y pelvis', 'presentación en comité oncológico'], wide: true }
    ].concat(txFields(['no', 'bx', 'bxm'], 'bxm')),
    text: function (v, h, ctx) {
      v = circP(v);
      var ft = tagIn(v.forma && FORMA_TXT[v.forma] ? FORMA_TXT[v.forma][0] : 'lesión tumoral|', h.tag(v));
      var where = comma(artL(v.loc), rangoCm(v), artL(v.pared));
      var ext = extCm(v);
      var s1 = h.sent(where ? 'en ' + where + (/,/.test(where) ? ',' : '') : '', /^engros/.test(ft) ? 'se observa un' : 'se observa una', ft + ',', ext ? 'con una ' + ext + ',' : '', circTxt(v) ? circTxt(v) + ',' : '', listY(arr(v.aspecto)));
      var s2 = v.ueg === true ? h.sent('se extiende hasta comprometer la unión esofagogástrica', has(v.siewert) ? '(tumor de la UEG Siewert ' + v.siewert + ')' : '') : v.ueg_no === true && v.estenosis !== 'infranqueable' ? 'Sin compromiso de la unión esofagogástrica.' : '';
      return h.join(s1, s2, estenTxt(v, ctx), txText(h, v), altaCtrl(ctx) ? '' : recOnco(h, v));
    },
    recPie: function (v, h) { return pieLine('Lesión tumoral esofágica', v, h, recOnco(h, v)); },
    concl: function (v, h) {
      v = circP(v);
      var f = v.forma && FORMA_TXT[v.forma] ? ' ' + FORMA_TXT[v.forma][1] : '';
      var r = has(v.cmd) && has(v.cmh) ? num(v.cmd) + '-' + num(v.cmh) + ' cm de la arcada dentaria' : (has(v.cmd) ? 'desde ' + num(v.cmd) + ' cm de la arcada dentaria' : '');
      var lc = comma(v.loc, r);
      return comma('Lesión tumoral' + (/esófago/.test(lc) ? '' : ' esofágica') + f + (v._cc ? ' circunferencial' : '') + (lc ? (v.loc ? ' en ' : /^desde/.test(lc) ? ' ' : ' a ') + lc : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), 'de aspecto neoplásico avanzado', v.ueg === true ? 'con compromiso de la unión esofagogástrica' + (has(v.siewert) ? ' (Siewert ' + v.siewert + ')' : '') : '', estenC(v), txConcl(v));
    },
    biopsy: function (v, h) {
      // "del tercio medio del esófago" ya dice esofágica: no repetir
      var w = has(v.cmd) ? 'esofágica a ' + num(v.cmd) + ' cm de la arcada dentaria' : (v.loc ? (/esófago/.test(v.loc) ? 'del ' + v.loc : 'de la ' + v.loc) : 'esofágica');
      return 'Lesión tumoral ' + w + (h.tag(v) ? ' ' + h.tag(v) : '') + nMult(v);
    }
  });

  // ================================================================ 3) PÓLIPOS GÁSTRICOS
  var POL_T = [
    { v: 'gf', label: 'Glándulas fúndicas', hint: 'Pequeños, sésiles, lisos, brillantes, del color de la mucosa; fondo y cuerpo; asociados a IBP' },
    { v: 'hp', label: 'Hiperplásicos', hint: 'Eritematosos, lobulados, a veces con erosión/fibrina apical; antro o cualquier región; asociados a H. pylori/gastritis atrófica' },
    { v: 'ad', label: 'Adenoma', hint: 'Plano-elevado o sésil, pálido o eritematoso, patrón superficial tubular/velloso; sobre atrofia/metaplasia' },
    { v: 'ne', label: 'No precisado', hint: 'Sin impresión histológica endoscópica' }
  ];
  var POL_DESC = {
    gf: ['de superficie lisa y brillante, del mismo color de la mucosa circundante', 'sugerente de pólipo de glándulas fúndicas', 'sugerentes de pólipos de glándulas fúndicas', 'de aspecto de glándulas fúndicas'],
    hp: ['eritematosa, de superficie lobulada, con erosión y fibrina apical', 'sugerente de pólipo hiperplásico', 'sugerentes de pólipos hiperplásicos', 'de aspecto hiperplásico'],
    ad: ['de superficie granular, pálida, con patrón superficial tubular/velloso y patrón vascular regular', 'sugerente de adenoma', 'sugerentes de adenomas', 'de aspecto adenomatoso'],
    ne: ['', '', '', '']
  };
  EndoApp.finding({
    id: 'les_polipo_gastrico',
    label: 'Pólipo(s) gástrico(s)',
    group: 'Pólipos',
    where: ['estomago'],
    keywords: 'polipo gastrico glandulas fundicas hiperplasico adenoma paris polipectomia asa fria',
    numbered: true,
    fields: [
      { id: 'tipo', label: 'Impresión', type: 'chips', options: POL_T, default: 'gf', wide: true },
      fN('múltiples'),
      fLocs(LOC_G, ['fondo', 'cuerpo alto']),
      fSize('', 'Tamaño (el mayor)'),
      { id: 'smin', label: 'Tamaño (el menor)', type: 'size', default: '', more: true, show: function (v) { return pl(v); } },
      fParis('0-Is'),
      { id: 'desc', label: 'Describir superficie', type: 'bool', default: true, hint: 'Agrega la descripción típica del tipo elegido' }
    ].concat(txFields(['no', 'bx', 'pinza', 'asaf', 'asac', 'emr'], 'no', { tattoo: false })),
    text: function (v, h) {
      var d = POL_DESC[v.tipo] || POL_DESC.ne;
      var desc = v.desc !== false && d[0] ? (pl(v) ? d[0].replace('eritematosa', 'eritematosas').replace('pálida', 'pálidas') : d[0]) : '';
      var paris = has(v.paris) ? 'París ' + v.paris : '';
      var s1 = h.sent(enLoc(v), seObs(v), nounN(v, 'lesión polipoidea', 'lesiones polipoideas'), h.tag(v), paris ? paris + ',' : ',', sizeP(v) ? sizeP(v) + ',' : '', desc ? desc + ',' : '', P(v, d[1], d[2]));
      return h.join(s1, txText(h, v));
    },
    concl: function (v, h) {
      var d = POL_DESC[v.tipo] || POL_DESC.ne;
      var head = pl(v) ? (v.n === 'múltiples' || v.n === 'numerosos' ? 'Pólipos gástricos ' + v.n : NWM[v.n] ? cap(NWM[v.n]) + ' pólipos gástricos' : 'Pólipos gástricos') : 'Pólipo gástrico';
      return comma(head + (has(v.paris) ? ' ' + v.paris : '') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), d[3], txConcl(v, true));
    },
    biopsy: function (v, h) { return P(v, 'Pólipo gástrico', 'Pólipos gástricos') + (has(v.locs) ? ' de ' + listY(arr(v.locs)) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

  // ================================================================ 4) LESIÓN SUBEPITELIAL
  var SEL_DX = [
    { v: 'auto', label: 'Automática', hint: 'Según signos: amarillenta/cojín + → lipoma; umbilicada → páncreas ectópico; azulada blanda → quiste' },
    { v: 'GIST', label: 'GIST', hint: 'Tumor del estroma gastrointestinal: firme, hemisférico, cuerpo/fondo, 4ª capa (muscular propia)' },
    { v: 'leiomioma', label: 'Leiomioma', hint: 'Frecuente en esófago; firme; muscular propia o muscular de la mucosa' },
    { v: 'lipoma', label: 'Lipoma', hint: 'Amarillento, blando, signo del cojín positivo; 3ª capa' },
    { v: 'páncreas ectópico', label: 'Páncreas ectópico', hint: 'Antro curvatura mayor, umbilicación central' },
    { v: 'quiste de duplicación', label: 'Quiste duplicación', hint: 'Translúcido/azulado, blando, anecoico a la EUS' },
    { v: 'tumor neuroendocrino', label: 'TNE', hint: 'Amarillento, pequeño, firme, superficie con vasos finos' },
    { v: 'tumor de células granulares', label: 'Cél. granulares', hint: 'Esófago distal: blanquecino-amarillento, aspecto en muela, firme' },
    { v: 'schwannoma', label: 'Schwannoma' },
    { v: 'compresión extrínseca', label: 'Compresión extrínseca' }
  ];
  function selDx(v) {
    if (v.dx && v.dx !== 'auto') return v.dx;
    if (v.dx !== 'auto') return '';
    if (v.umbil === true) return 'páncreas ectópico';
    if (v.color === 'amarillenta' || v.pillow === 'pos') return 'lipoma';
    if (v.color === 'azulada' && (v.cons === 'blanda' || v.pillow === 'pos')) return 'quiste de duplicación';
    return '';
  }
  var DX_ART = { 'GIST': 'GIST', 'leiomioma': 'leiomioma', 'lipoma': 'lipoma', 'páncreas ectópico': 'páncreas ectópico', 'quiste de duplicación': 'quiste de duplicación', 'tumor neuroendocrino': 'tumor neuroendocrino', 'tumor de células granulares': 'tumor de células granulares', 'schwannoma': 'schwannoma', 'compresión extrínseca': 'compresión extrínseca' };
  function SE_EUS(v) { return v.eus === true ? 'Se sugiere ecoendoscopia para caracterización (capa de origen, ecoestructura) y eventual punción.' : ''; }
  EndoApp.finding({
    id: 'les_subepitelial',
    label: 'Lesión subepitelial',
    group: 'Lesiones subepiteliales',
    where: ['esofago', 'estomago', 'duodeno'],
    keywords: 'subepitelial submucosa GIST leiomioma lipoma pancreas ectopico quiste duplicacion tumor neuroendocrino pillow cojin bridging folds ecoendoscopia',
    numbered: true,
    fields: [
      fLoc(), fPared(PARED_ALL, ''), fCm(function (v) { return ESO_RE.test(v.loc || ''); }),
      fSize(), fSize2(),
      { id: 'mucosa', label: 'Mucosa de recubrimiento', type: 'chips', default: 'normal',
        options: [{ v: 'normal', label: 'Normal' }, { v: 'erosionada', label: 'Erosión/úlcera apical', hint: 'Ulceración de la mucosa de recubrimiento: mayor riesgo en GIST' }] },
      { id: 'forma', label: 'Forma', type: 'chips', default: 'hemisférica',
        options: [{ v: 'hemisférica', label: 'Hemisférica' }, { v: 'sésil', label: 'Sésil/aplanada' }, { v: 'pediculada', label: 'Pediculada' }, { v: 'multilobulada', label: 'Multilobulada' }] },
      { id: 'bridging', label: 'Bridging folds', type: 'chips', default: '',
        options: [{ v: 'si', label: 'Presentes', hint: 'Pliegues que convergen y se extienden sobre la lesión: sugieren origen intramural' }, { v: 'no', label: 'Ausentes' }] },
      { id: 'pillow', label: 'Signo del cojín', type: 'chips', default: '',
        options: [{ v: 'pos', label: 'Positivo', hint: 'Se deprime al presionar con la pinza (blanda): sugiere lipoma' }, { v: 'neg', label: 'Negativo', hint: 'No se deprime (firme)' }] },
      { id: 'cons', label: 'Consistencia', type: 'chips', default: '', show: function (v) { return !has(v.pillow); },
        options: [{ v: 'firme', label: 'Firme' }, { v: 'elástica', label: 'Elástica' }, { v: 'blanda', label: 'Blanda' }] },
      { id: 'color', label: 'Color', type: 'chips', default: 'normal',
        options: [{ v: 'normal', label: 'Igual a la mucosa' }, { v: 'amarillenta', label: 'Amarillenta', hint: 'Sugiere lipoma (o TNE/células granulares si es firme y pequeña)' }, { v: 'azulada', label: 'Azulada', hint: 'Sugiere quiste o lesión vascular' }, { v: 'blanquecina', label: 'Blanquecina' }] },
      { id: 'umbil', label: 'Umbilicación central', type: 'bool', default: false },
      { id: 'movil', label: 'Movilidad', type: 'chips', default: '',
        options: [{ v: 'móvil', label: 'Móvil', hint: 'Se desplaza sobre planos profundos' }, { v: 'fija', label: 'Fija' }] },
      { id: 'dx', label: 'Impresión diagnóstica', type: 'select', options: SEL_DX, default: 'auto', wide: true },
      { id: 'eus', label: 'Sugerir ecoendoscopia', type: 'bool', default: true }
    ].concat(txFields(['no', 'bx', 'bob'], 'no', { tattoo: false })),
    text: function (v, h, ctx) {
      var muc = v.mucosa === 'erosionada' ? 'cubierta por mucosa con erosión/ulceración apical' : (v.mucosa === 'normal' ? 'cubierta por mucosa de aspecto normal' : '');
      var colr = v.color && v.color !== 'normal' ? 'de coloración ' + v.color : '';
      var s1 = h.sent(enLoc(v), 'se observa una lesión subepitelial', h.tag(v), v.forma ? v.forma + ',' : ',', sizeP(v) ? sizeP(v) + ',' : '', muc ? muc + ',' : '', colr);
      var c = [];
      if (v.bridging === 'si') c.push('se aprecian pliegues en puente (bridging folds)'); else if (v.bridging === 'no') c.push('sin pliegues en puente (bridging folds)');
      if (v.pillow === 'pos') c.push('de consistencia blanda, con signo del cojín (pillow sign) positivo');
      else if (v.pillow === 'neg') c.push('de consistencia firme, con signo del cojín (pillow sign) negativo');
      else if (has(v.cons)) c.push('de consistencia ' + v.cons + ' a la palpación con pinza');
      if (v.umbil === true) c.push('con umbilicación central');
      if (has(v.movil)) c.push(v.movil === 'móvil' ? 'móvil sobre los planos profundos' : 'fija a los planos profundos');
      var s2 = c.length ? h.sent(listY(c)) : '';
      var dx = selDx(v);
      var s3 = dx ? 'Aspecto sugerente de ' + DX_ART[dx] + '.' : '';
      return h.join(s1, s2, s3, txText(h, v), altaCtrl(ctx) ? '' : SE_EUS(v));
    },
    recPie: function (v, h) { return pieLine('Lesión subepitelial', v, h, SE_EUS(v)); },
    concl: function (v, h, ctx) {
      var dx = selDx(v), oa = orgAdj(ctx);
      return comma('Lesión subepitelial' + (oa ? ' ' + oa : '') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), dx === 'lipoma' ? 'de aspecto lipomatoso' : dx ? 'sugerente de ' + DX_ART[dx] : '', txConcl(v)) + (v.eus === true && !altaCtrl(ctx) ? '. Se sugiere ecoendoscopia' : '');
    },
    biopsy: function (v, h) { return 'Lesión subepitelial' + (v.loc ? ' de ' + v.loc : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 5) PÁNCREAS ECTÓPICO
  EndoApp.finding({
    id: 'les_pancreas_ectopico',
    label: 'Páncreas ectópico (aberrante)',
    group: 'Lesiones subepiteliales',
    where: ['estomago', 'duodeno'],
    keywords: 'pancreas ectopico aberrante heterotopico umbilicacion antro curvatura mayor subepitelial',
    numbered: true,
    fields: [
      fLoc(), Object.assign(fPared(PARED_ALL, 'curvatura mayor'), { defaultIn: { duodeno: '' } }),
      fSize(),
      { id: 'umbil', label: 'Umbilicación central', type: 'bool', default: true, hint: 'Orificio central que corresponde a la desembocadura ductal' },
      { id: 'cons', label: 'Consistencia', type: 'chips', default: 'firme', options: [{ v: 'firme', label: 'Firme' }, { v: 'elástica', label: 'Elástica' }] },
      { id: 'eus', label: 'Sugerir ecoendoscopia', type: 'bool', default: false }
    ].concat(txFields(['no', 'bx'], 'no', { tattoo: false })),
    text: function (v, h, ctx) {
      var s1 = h.sent(enLoc(v), 'se observa una lesión subepitelial', h.tag(v) + ',', sizeP(v) ? sizeP(v) + ',' : '', 'cubierta por mucosa de aspecto normal,', has(v.cons) ? 'de consistencia ' + v.cons + ',' : '', v.umbil === true ? 'con umbilicación central (orificio de drenaje ductal),' : '', 'sugerente de páncreas ectópico (aberrante)');
      return h.join(s1, txText(h, v), v.eus === true && !altaCtrl(ctx) ? 'Se sugiere ecoendoscopia para confirmación diagnóstica.' : '');
    },
    recPie: function (v, h) { return pieLine('Lesión subepitelial (páncreas ectópico)', v, h, v.eus === true ? 'Se sugiere ecoendoscopia para confirmación diagnóstica.' : ''); },
    concl: function (v, h, ctx) {
      var oa = orgAdj(ctx);
      return comma('Lesión subepitelial' + (oa ? ' ' + oa : '') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), 'sugerente de páncreas ectópico', txConcl(v)) + (v.eus === true && !altaCtrl(ctx) ? '. Se sugiere ecoendoscopia' : '');
    },
    biopsy: function (v, h) { return 'Lesión subepitelial (páncreas ectópico)' + (v.loc ? ' de ' + v.loc : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 6) TUMOR NEUROENDOCRINO
  var NET_T = [
    { v: 'g1', label: 'Gástrico tipo 1', hint: 'Asociado a gastritis atrófica autoinmune e hipergastrinemia; múltiples, pequeños (< 10 mm), en cuerpo/fondo; buen pronóstico' },
    { v: 'g2', label: 'Gástrico tipo 2', hint: 'Asociado a gastrinoma (Zollinger-Ellison) en NEM-1; múltiples, sobre mucosa hipertrófica' },
    { v: 'g3', label: 'Gástrico tipo 3', hint: 'Esporádico, único, generalmente > 10 mm, gastrina normal; mayor potencial maligno' },
    { v: 'd', label: 'Duodenal', hint: 'Habitualmente bulbo o segunda porción, pequeño, subepitelial amarillento' },
    { v: 'np', label: 'No precisado' }
  ];
  var NET_C = { g1: 'gástrico tipo 1', g2: 'gástrico tipo 2', g3: 'gástrico tipo 3', d: 'duodenal', np: '' };
  EndoApp.finding({
    id: 'les_tne',
    label: 'Tumor neuroendocrino (TNE)',
    group: 'Lesiones subepiteliales',
    where: ['estomago', 'duodeno'],
    keywords: 'tumor neuroendocrino carcinoide TNE NET gastrico tipo 1 atrofia autoinmune duodenal',
    numbered: true,
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', options: NET_T, default: 'g1', defaultIn: { duodeno: 'd' }, wide: true },
      Object.assign(fN('múltiples'), { defaultIn: { duodeno: '1' } }),
      fLocs(),
      fSize('', 'Tamaño (el mayor)'),
      { id: 'aspecto', label: 'Aspecto', type: 'multi', default: ['polipoide sésil', 'amarillento'],
        options: [{ v: 'polipoide sésil', label: 'Polipoide sésil' }, { v: 'subepitelial', label: 'Subepitelial' }, { v: 'amarillento', label: 'Amarillento' }, { v: 'con depresión o erosión central', label: 'Depresión central', hint: 'Sugiere mayor agresividad' }, { v: 'con vasos dilatados en superficie', label: 'Vasos dilatados' }] },
      { id: 'atrofia', label: 'Mucosa atrófica de fondo', type: 'bool', default: true, show: function (v) { return v.tipo === 'g1'; } },
      { id: 'eus', label: 'Sugerir ecoendoscopia', type: 'bool', default: false, hint: 'Recomendada si > 10 mm o para planificar resección' },
      { id: 'lab', label: 'Sugerir gastrina/cromogranina', type: 'bool', default: true }
    ].concat(txFields(['no', 'bx', 'asaf', 'emr', 'emrl', 'esd'], 'bx', { tattoo: false })),
    text: function (v, h, ctx) {
      // la atrofia corporal ya la describe el hallazgo de gastritis autoinmune: no repetirla
      var aiDesc = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).some(function (f) { return f && f.fid === 'est_autoinmune'; });
      var asp = arr(v.aspecto).map(function (a) { return pl(v) ? a.replace('polipoide sésil', 'polipoideas sésiles').replace('amarillento', 'amarillentas') : a.replace('polipoide sésil', 'polipoide sésil').replace('amarillento', 'amarillenta'); });
      var fondo = v.tipo === 'g1' && v.atrofia === true && !aiDesc ? 'sobre mucosa de cuerpo y fondo de aspecto atrófico, con patrón vascular submucoso visible,' : '';
      var nt = NET_C[v.tipo];
      var s1 = h.sent(enLoc(v), fondo, seObs(v), nounN(v, 'lesión', 'lesiones'), h.tag(v) + ',', asp.length ? listY(asp) + ',' : '', sizeP(v) ? sizeP(v) + ',' : '', P(v, 'sugerente', 'sugerentes') + ' de tumor neuroendocrino' + (nt ? ' ' + nt : ''));
      // (EDA-13) con indicaciones al alta (hoja aparte) la sugerencia de laboratorio va en la hoja del médico (recPie), como la ecoendoscopia
      var s2 = !altaCtrl(ctx) ? netLab(v) : '';
      return h.join(s1, txText(h, v), s2, v.eus === true && !altaCtrl(ctx) ? 'Se sugiere ecoendoscopia para evaluar profundidad y adenopatías.' : '');
    },
    recPie: function (v, h) { return pieLine('Lesión sugerente de tumor neuroendocrino', v, h, h.join(netLab(v), v.eus === true ? 'Se sugiere ecoendoscopia para evaluar profundidad y adenopatías.' : '')); },
    concl: function (v, h, ctx) {
      var asp = arr(v.aspecto), plu = pl(v), nt = String(NET_C[v.tipo] || '').replace(/^(gástrico|duodenal) ?/, '');
      // "Lesiones polipoideas gástricas múltiples": la línea dice qué es y en qué órgano
      var org = v.tipo === 'd' ? (plu ? 'duodenales' : 'duodenal') : /^g/.test(v.tipo) ? (plu ? 'gástricas' : 'gástrica') : orgAdj(ctx, plu);
      var forma = asp.indexOf('polipoide sésil') >= 0 ? (plu ? 'polipoideas' : 'polipoidea') : asp.indexOf('subepitelial') >= 0 ? (plu ? 'subepiteliales' : 'subepitelial') : '';
      var nom = (plu ? 'lesiones' : 'lesión') + (forma ? ' ' + forma : '') + (org ? ' ' + org : '');
      var head = !plu ? cap(nom) : (v.n === 'múltiples' || v.n === 'numerosos') ? cap(nom) + ' ' + v.n.replace('numerosos', 'numerosas') : (NW[v.n] ? cap(NW[v.n]) + ' ' + nom : cap(nom) + ' múltiples');
      // la atrofia de fondo ya tiene su propia línea (Kimura) si se registró en Estómago
      var kim = ctx && ctx.values && ctx.values.estomago ? ctx.values.estomago.kimura : '';
      var aiF = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).some(function (f) { return f && f.fid === 'est_autoinmune'; });
      var atr = v.tipo === 'g1' && v.atrofia === true && !(kim && kim !== 'C-0') && !aiF ? ' sobre mucosa de aspecto endoscópico atrófico' : '';
      var first = head + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : '');
      return comma(first, P(v, 'sugerente', 'sugerentes') + ' de tumor neuroendocrino' + (nt ? ' ' + nt : '') + atr, txConcl(v)) + (v.eus === true && !altaCtrl(ctx) ? '. Se sugiere ecoendoscopia' : '');
    },
    biopsy: function (v, h) { return 'Lesión sugerente de TNE' + (has(v.locs) ? ' de ' + listY(arr(v.locs)) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 7) COMPRESIÓN EXTRÍNSECA
  var CE_NP = { v: '', label: 'No precisada' }, CE_AD = { v: 'adenopatía o masa extrínseca', label: 'Adenopatía/masa' };
  var CE_GD = [CE_NP, { v: 'bazo', label: 'Bazo' }, { v: 'lóbulo hepático izquierdo', label: 'Lóbulo hepático izquierdo' }, { v: 'vesícula biliar', label: 'Vesícula biliar' },
    { v: 'páncreas', label: 'Páncreas' }, { v: 'colon', label: 'Colon' }, CE_AD];
  var CE_ESO = [CE_NP, { v: 'arco aórtico', label: 'Arco aórtico' }, { v: 'aorta descendente', label: 'Aorta descendente' },
    { v: 'aurícula izquierda', label: 'Aurícula izquierda' }, { v: 'bronquio fuente izquierdo', label: 'Bronquio izquierdo' }, { v: 'arteria subclavia aberrante', label: 'Subclavia aberrante (disfagia lusoria)' },
    { v: 'osteofito vertebral', label: 'Osteofito vertebral' }, CE_AD];
  function CE_SUG(v) { return v.sug === 'eus' ? 'Se sugiere ecoendoscopia para descartar lesión subepitelial.' : v.sug === 'tc' ? 'Se sugiere estudio con tomografía computada.' : ''; }
  function ceEso(ctx) { return !!(ctx && ctx.section === 'esofago'); }
  function ceIn(L, x) { return L.some(function (o) { return o.v === x && x !== ''; }); }
  // informes antiguos guardaron todo en 'causa': se respeta si es válida para la sección
  function ceCausa(v, ctx) {
    if (ceEso(ctx)) return v.causa_e || (ceIn(CE_ESO, v.causa) ? v.causa : '');
    return ceIn(CE_GD, v.causa) ? v.causa : '';
  }
  EndoApp.finding({
    id: 'les_compresion_extrinseca',
    label: 'Compresión extrínseca',
    group: 'Lesiones subepiteliales',
    where: ['esofago', 'estomago', 'duodeno'],
    keywords: 'compresion extrinseca impronta bazo higado aorta auricula vesicula',
    numbered: true,
    fields: [
      fLoc(), fPared(PARED_ALL, ''), fCm(function (v) { return ESO_RE.test(v.loc || ''); }),
      fSize(),
      // causas filtradas por sección: 'causa' en estómago/duodeno, 'causa_e' en esófago
      { id: 'causa', label: 'Causa probable', type: 'select', default: '', options: CE_GD, show: function (v, ctx) { return !ceEso(ctx); } },
      { id: 'causa_e', label: 'Causa probable', type: 'select', default: '', options: CE_ESO, show: function (v, ctx) { return ceEso(ctx); } },
      { id: 'pulsatil', label: 'Pulsátil', type: 'bool', default: false },
      { id: 'varia', label: 'Varía con insuflación/posición', type: 'bool', default: true },
      { id: 'sug', label: 'Sugerencia', type: 'chips', default: 'no',
        options: [{ v: 'no', label: 'Ninguna' }, { v: 'eus', label: 'Ecoendoscopia' }, { v: 'tc', label: 'TC' }] }
    ],
    text: function (v, h, ctx) {
      var causa = ceCausa(v, ctx);
      var s1 = h.sent(enLoc(v), 'se aprecia una impronta extrínseca', h.tag(v) + ',', sizeP(v) ? sizeP(v) + ',' : '', 'con mucosa de recubrimiento de aspecto normal' + (v.pulsatil === true ? ', pulsátil' : '') + (v.varia === true ? ', que se modifica con la insuflación y los cambios de posición' : '') + ',', 'sugerente de compresión extrínseca', causa ? '(probablemente por ' + causa + ')' : '');
      return h.join(s1, altaCtrl(ctx) ? '' : CE_SUG(v));
    },
    recPie: function (v, h) { return pieLine('Compresión extrínseca', v, h, CE_SUG(v)); },
    concl: function (v, h, ctx) {
      var causa = ceCausa(v, ctx);
      return comma('Compresión extrínseca' + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), causa ? 'probablemente por ' + causa : '') + (altaCtrl(ctx) ? '' : v.sug === 'eus' ? '. Se sugiere ecoendoscopia' : v.sug === 'tc' ? '. Se sugiere TC' : '');
    }
  });

  // ================================================================ 8a) ADENOMA DUODENAL / AMPULAR
  function isAmp(v) { return v.tipo === 'amp'; }
  function AD_REC(v) {
    return isRes(v) ? '' : { emr: 'Se sugiere resección endoscópica (EMR) en centro con experiencia.', eus: 'Se sugiere ecoendoscopia y eventual CPRE para evaluar extensión intraductal, previo a papilectomía endoscópica.', qx: 'Se sugiere completar etapificación y evaluación por equipo quirúrgico.', none: '' }[recD(v)] || '';
  }
  EndoApp.finding({
    id: 'les_adenoma_duodenal',
    label: 'Adenoma duodenal / ampular (ampuloma)',
    group: 'Lesiones neoplásicas',
    where: ['duodeno'],
    keywords: 'adenoma duodenal no ampular ampular papila ampuloma papilectomia EMR duodenoscopio polipo lesion',
    numbered: true,
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'noamp', options: [{ v: 'noamp', label: 'No ampular', hint: 'Adenoma duodenal superficial no ampular (SNADET)' }, { v: 'amp', label: 'Ampular (papila)', hint: 'Lesión de la papila mayor' }] },
      { id: 'imp', label: 'Impresión', type: 'chips', default: 'aden', show: function (v) { return !isAmp(v); }, options: [{ v: 'aden', label: 'Adenoma' }, { v: 'pol', label: 'Pólipo, sin precisar', hint: 'Sin impresión histológica endoscópica' }, { v: 'les', label: 'Lesión, sin precisar', hint: 'Sin impresión histológica endoscópica' }] },
      fLoc(LOC_D, 'segunda porción duodenal'),
      fPared(PARED_D, ''),
      fSize(), fSize2(),
      { id: 'paris', label: 'París', type: 'chips', options: PARIS, default: '0-IIa', wide: true, show: function (v) { return !isAmp(v); } },
      { id: 'sup', label: 'Superficie', type: 'multi', default: ['granular'], show: function (v) { return !isAmp(v); },
        options: [{ v: 'granular', label: 'Granular' }, { v: 'vellosa', label: 'Vellosa' }, { v: 'con sustancia blanca opaca (WOS)', label: 'WOS', hint: 'White opaque substance: sugiere adenoma' }, { v: 'con depresión central', label: 'Depresión central', hint: 'Sugiere mayor grado/carcinoma' }, { v: 'eritematosa', label: 'Eritematosa' }] },
      { id: 'amp', label: 'Aspecto papilar', type: 'chips', default: 'aden', show: isAmp,
        options: [{ v: 'aden', label: 'Adenomatoso', hint: 'Papila aumentada de tamaño, de superficie granular/vellosa, sin ulceración' },
          { v: 'ulc', label: 'Ulcerado/friable', hint: 'Sugiere ampuloma (adenocarcinoma ampular)' },
          { v: 'exo', label: 'Masa exofítica', hint: 'Lesión vegetante que reemplaza la papila' }] },
      { id: 'lat', label: 'Extensión lateral (mm)', type: 'size', default: '', show: isAmp, hint: 'Extensión lateral sobre la mucosa duodenal adyacente' },
      { id: 'duodenoscopio', label: 'Evaluado con duodenoscopio', type: 'bool', default: false, show: isAmp },
      { id: 'fap', label: 'Contexto PAF', type: 'bool', default: false, hint: 'Poliposis adenomatosa familiar: usar además "Poliposis duodenal (Spigelman)"' },
      { id: 'rec', label: 'Recomendación', type: 'chips', default: 'auto',
        options: [{ v: 'auto', label: 'Automática', hint: 'No ampular: resección endoscópica; ampular: EUS ± CPRE previo a papilectomía; ulcerado: etapificación' },
          { v: 'emr', label: 'EMR' }, { v: 'eus', label: 'EUS/CPRE' }, { v: 'qx', label: 'Etapificación' }, { v: 'none', label: 'Ninguna' }] }
    ].concat(txFields(['no', 'bx', 'asaf', 'emr', 'esd', 'papil'], 'no')),
    text: function (v, h, ctx) {
      var amp = isAmp(v); var s1;
      if (!amp) {
        var sp = arr(v.sup), tex = sp.filter(function (x) { return x === 'granular' || x === 'vellosa'; }), oth = sp.filter(function (x) { return tex.indexOf(x) < 0; });
        var supT = comma(tex.length ? 'de superficie ' + listY(tex, 'o') : '', listY(oth));
        s1 = h.sent(enLoc(v), v.imp === 'pol' ? 'se observa un pólipo' : 'se observa una lesión' + (v.imp === 'les' ? '' : ' superficial'), h.tag(v), has(v.paris) ? 'París ' + v.paris + ',' : '', sizeP(v) ? sizeP(v) + ',' : '', supT ? supT + ',' : '', v.imp === 'pol' || v.imp === 'les' ? '' : 'sugerente de adenoma duodenal no ampular');
      } else {
        var T = h.tag(v) ? ' ' + h.tag(v) : '', S = dim(v) ? ' (aprox. ' + dim(v) + ')' : '', S2 = dim(v) ? ', de aprox. ' + dim(v) : '';
        var a = { aden: 'papila mayor' + T + ' aumentada de tamaño' + S + ', de superficie granular y vellosa, sin ulceración, sugerente de adenoma ampular',
          ulc: 'papila mayor' + T + ' aumentada de tamaño' + S + ', de superficie irregular, ulcerada y friable, sugerente de neoplasia ampular (ampuloma)',
          exo: 'lesión exofítica vegetante' + T + S2 + ', que reemplaza la papila mayor, sugerente de neoplasia ampular (ampuloma)' }[v.amp] || ('lesión de la papila mayor' + T + S2);
        s1 = h.sent(v.duodenoscopio === true ? 'con visión lateral (duodenoscopio)' : '', 'se observa', a, has(v.lat) ? ', con extensión lateral de aprox. ' + num(v.lat) + ' mm sobre la mucosa duodenal adyacente' : '');
      }
      var fap = v.fap === true ? 'En contexto de poliposis adenomatosa familiar.' : '';
      return h.join(s1, fap, txText(h, v), altaCtrl(ctx) ? '' : AD_REC(v));
    },
    recPie: function (v, h) { return pieLine(isAmp(v) ? 'Lesión ampular' : v.imp === 'pol' ? 'Pólipo duodenal' : 'Lesión duodenal', v, h, AD_REC(v)); },
    concl: function (v, h, ctx) {
      var amp = isAmp(v);
      var head = amp ? 'Lesión ampular' : (v.imp === 'pol' ? 'Pólipo duodenal' : 'Lesión duodenal') + (has(v.paris) ? ' París ' + v.paris : '');
      var lc = amp ? '' : locC(v);
      var rk = recD(v);
      var rec = isRes(v) ? txConcl(v) : altaCtrl(ctx) ? '' : { emr: 'candidata a resección endoscópica', eus: 'se sugiere EUS/CPRE', qx: 'se sugiere etapificación', none: '' }[rk];
      if (!amp && v.imp === 'pol') rec = String(rec || '').replace(/\b(resecad|candidat|tratad|extirpad)a\b/g, '$1o');
      return comma(head + (sizeC(v) ? ' ' + sizeC(v) : '') + (lc ? ' ' + lc : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), amp ? (v.amp === 'aden' ? 'sugerente de adenoma' : 'sugerente de ampuloma') : v.imp === 'pol' || v.imp === 'les' ? '' : 'sugerente de adenoma', rec);
    },
    biopsy: function (v, h) { return (isAmp(v) ? 'Lesión de papila mayor' : (v.imp === 'pol' ? 'Pólipo duodenal' : 'Lesión duodenal') + (v.loc ? ' de ' + v.loc : '')) + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });
  function recD(v) {
    if (v.rec === '') return 'none'; // sin elegir: no se recomienda nada por cuenta de la app (v1.2.80)
    if (v.rec && v.rec !== 'auto') return v.rec;
    if (isAmp(v)) return v.amp === 'aden' ? 'eus' : 'qx';
    return 'emr';
  }

  // ================================================================ 8b) POLIPOSIS DUODENAL — SPIGELMAN
  var SP_N = [{ v: '1', label: '1-4', hint: '1 punto' }, { v: '2', label: '5-20', hint: '2 puntos' }, { v: '3', label: '> 20', hint: '3 puntos' }];
  var SP_S = [{ v: '1', label: '1-4 mm', hint: '1 punto' }, { v: '2', label: '5-10 mm', hint: '2 puntos' }, { v: '3', label: '> 10 mm', hint: '3 puntos' }];
  var SP_H = [{ v: '0', label: 'Pendiente', hint: 'Sin histología aún: puntaje parcial' }, { v: '1', label: 'Tubular', hint: '1 punto' }, { v: '2', label: 'Tubulovelloso', hint: '2 puntos' }, { v: '3', label: 'Velloso', hint: '3 puntos' }];
  var SP_D = [{ v: '0', label: 'Pendiente', hint: 'Sin histología aún: puntaje parcial' }, { v: '1', label: 'Bajo grado', hint: '1 punto' }, { v: '3', label: 'Alto grado', hint: '3 puntos' }];
  var SP_NT = { '1': '1 a 4', '2': '5 a 20', '3': 'más de 20' }, SP_ST = { '1': '1 a 4 mm', '2': '5 a 10 mm', '3': 'más de 10 mm' };
  function spScore(v) { return ['sp_n', 'sp_s', 'sp_h', 'sp_d'].reduce(function (a, k) { return a + (Number(v[k]) || 0); }, 0); }
  function spStage(s) { return s === 0 ? '0' : s <= 4 ? 'I' : s <= 6 ? 'II' : s <= 8 ? 'III' : 'IV'; }
  var SP_CTL = { '0': 'control endoscópico en 4 años', 'I': 'control endoscópico en 2 a 3 años', 'II': 'control endoscópico en 1 a 3 años', 'III': 'control endoscópico en 6 a 12 meses', 'IV': 'evaluación por equipo experto para resección endoscópica o quirúrgica' };
  function spPartial(v) { return !(Number(v.sp_h) > 0) || !(Number(v.sp_d) > 0); }
  EndoApp.finding({
    id: 'les_spigelman',
    label: 'Poliposis duodenal (Spigelman)',
    group: 'Pólipos',
    where: ['duodeno'],
    keywords: 'spigelman poliposis adenomatosa familiar PAF FAP duodenal adenomas estadio',
    numbered: true,
    fields: [
      { id: 'sp_n', label: 'Número de pólipos', type: 'chips', options: SP_N, default: '2' },
      { id: 'sp_s', label: 'Tamaño (el mayor)', type: 'chips', options: SP_S, default: '1' },
      { id: 'sp_h', label: 'Histología', type: 'chips', options: SP_H, default: '0' },
      { id: 'sp_d', label: 'Displasia', type: 'chips', options: SP_D, default: '0' },
      fSize('', 'Tamaño mayor (mm, opcional)'),
      { id: 'papila', label: 'Papila mayor', type: 'chips', default: 'normal',
        options: [{ v: 'normal', label: 'Normal' }, { v: 'aumentada', label: 'Aumentada/adenomatosa' }, { v: 'no evaluada', label: 'No evaluada' }] },
      { id: 'ctl', label: 'Sugerir control según estadio', type: 'bool', default: true }
    ].concat(txFields(['no', 'bx', 'asaf', 'emr'], 'bx', { tattoo: false })),
    text: function (v, h, ctx) {
      var nt = SP_NT[v.sp_n], st = SP_ST[v.sp_s];
      // papila descrita por otro hallazgo (adenoma ampular o duo_papila_*): no afirmar papila normal
      var papOtro = ((ctx && ctx.sections && ctx.sections.duodeno && ctx.sections.duodeno.findings) || []).some(function (f) { return f && (/^duo_papila/.test(f.fid) || (f.fid === 'les_adenoma_duodenal' && isAmp(f.v || {}))); });
      var szt = has(v.size) ? 'la mayor de aprox. ' + num(v.size) + ' mm' : (st ? 'de ' + st : '');
      var s1 = h.sent('en el duodeno se observan', nt ? nt + ' lesiones polipoideas sésiles' : 'múltiples lesiones polipoideas sésiles', h.tag(v) + ',', szt ? szt + ',' : '', 'sugerentes de adenomas duodenales');
      var pap = v.papila === 'aumentada' ? 'Papila mayor aumentada de tamaño, de aspecto adenomatoso.' : v.papila === 'normal' ? (papOtro ? '' : 'Papila mayor de aspecto normal.') : v.papila === 'no evaluada' ? 'Papila mayor no evaluada en detalle (se sugiere evaluación con duodenoscopio).' : '';
      var s = spScore(v), stg = spStage(s), part = spPartial(v);
      var sp = s > 0 ? (part ? 'Puntaje de Spigelman endoscópico parcial: ' + s + (s === 1 ? ' punto' : ' puntos') + ' (pendiente histología).' : 'Puntaje de Spigelman: ' + s + ' puntos, estadio ' + stg + '.') : '';
      var ctl = v.ctl === true && s > 0 && !part && !altaCtrl(ctx) ? h.sent('se sugiere', SP_CTL[stg]) : '';
      return h.join(s1, pap, txText(h, v), sp, ctl);
    },
    recPie: function (v, h) { var s = spScore(v); return v.ctl === true && s > 0 && !spPartial(v) ? 'Poliposis duodenal' + (h.tag(v) ? ' ' + h.tag(v) : '') + ' Spigelman ' + spStage(s) + ': se sugiere ' + SP_CTL[spStage(s)] + '.' : ''; },
    concl: function (v, h) {
      var s = spScore(v), part = spPartial(v);
      var sp = s > 0 ? (part ? 'Spigelman parcial ' + s + (s === 1 ? ' punto' : ' puntos') + ' (pendiente histología)' : 'Spigelman estadio ' + spStage(s) + ' (' + s + (s === 1 ? ' punto)' : ' puntos)')) : '';
      return comma('Poliposis duodenal' + (h.tag(v) ? ' ' + h.tag(v) : ''), sp, v.papila === 'aumentada' ? 'papila de aspecto adenomatoso' : '', txConcl(v, true));
    },
    biopsy: function (v, h) { return 'Pólipos duodenales' + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 9) LINFOMA / MALT
  EndoApp.finding({
    id: 'les_linfoma',
    label: 'Lesión sospechosa de linfoma / MALT',
    group: 'Lesiones neoplásicas',
    where: ['estomago', 'duodeno'],
    keywords: 'linfoma MALT infiltrativo pliegues engrosados ulcerado nodular',
    numbered: true,
    fields: [
      fLocs(),
      { id: 'patron', label: 'Patrón', type: 'multi', default: ['pliegues engrosados', 'eritema con erosiones'], wide: true,
        options: [{ v: 'pliegues engrosados', label: 'Pliegues engrosados' }, { v: 'infiltración difusa de la pared', label: 'Infiltrativa' }, { v: 'ulceraciones superficiales múltiples', label: 'Úlceras superficiales' },
          { v: 'ulceración profunda', label: 'Úlcera profunda' }, { v: 'mucosa nodular (empedrado)', label: 'Nodular/empedrado' }, { v: 'eritema con erosiones', label: 'Eritema/erosiones' },
          { v: 'áreas decoloradas', label: 'Áreas decoloradas' }, { v: 'masa exofítica', label: 'Masa' }] },
      fSize('', 'Extensión (mm)'),
      { id: 'disten', label: 'Distensibilidad conservada', type: 'bool', default: true, hint: 'En el linfoma suele conservarse (a diferencia de la linitis plástica)' },
      { id: 'sosp', label: 'Sospecha', type: 'chips', default: 'MALT',
        options: [{ v: 'MALT', label: 'Linfoma MALT', hint: 'Linfoma de zona marginal extranodal; asociado a H. pylori' }, { v: 'alto', label: 'Linfoma agresivo', hint: 'P. ej., linfoma difuso de células B grandes' }, { v: 'np', label: 'Linfoma (no precisado)' }] }
    ].concat(txFields(['no', 'bx', 'bxm', 'bob'], 'bxm', { tattoo: false })),
    text: function (v, h, ctx) {
      var sos = v.sosp === 'MALT' ? 'linfoma MALT' : v.sosp === 'alto' ? 'linfoma de alto grado' : 'linfoma';
      var s1 = h.sent(enLoc(v), 'se observa una lesión de aspecto infiltrativo',  h.tag(v) + ',', has(v.patron) ? 'caracterizada por ' + listY(arr(v.patron)) + ',' : '', sizeP(v) ? 'con una extensión ' + sizeP(v) + ',' : '', v.disten === true ? 'con distensibilidad de la pared conservada a la insuflación' : (v.disten === false ? 'con escasa distensibilidad de la pared a la insuflación' : ''));
      var s2 = h.sent('hallazgos sugerentes de', sos);
      var s3 = altaCtrl(ctx) ? '' : LINF_REC; // (EDA-13) con hoja aparte va en la hoja del médico (recPie)
      return h.join(s1, s2, txText(h, v), s3);
    },
    recPie: function (v, h) { return pieLine('Lesión infiltrativa sospechosa de linfoma', v, h, LINF_REC); },
    concl: function (v, h) {
      var sos = v.sosp === 'MALT' ? 'linfoma MALT' : v.sosp === 'alto' ? 'linfoma de alto grado' : 'linfoma';
      return comma('Lesión infiltrativa' + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), 'sospechosa de ' + sos, txConcl(v));
    },
    biopsy: function (v, h) { return 'Lesión infiltrativa (sospecha de linfoma)' + (has(v.locs) ? ' de ' + listY(arr(v.locs)) : '') + (h.tag(v) ? ' ' + h.tag(v) : '') + nMult(v); }
  });

  // ================================================================ 10a) PAPILOMA ESCAMOSO ESOFÁGICO
  EndoApp.finding({
    id: 'les_papiloma_escamoso',
    label: 'Papiloma escamoso esofágico',
    group: 'Pólipos',
    where: ['esofago'],
    keywords: 'papiloma escamoso esofago verrugoso exofitico blanquecino',
    numbered: true,
    fields: [
      fLoc(LOC_E, 'tercio medio del esófago'), fCm(), fPared(PARED_E, ''),
      fN('1'),
      fSize()
    ].concat(txFields(['no', 'bx', 'pinza', 'asaf'], 'pinza', { tattoo: false })),
    text: function (v, h) {
      var s1 = h.sent(enLoc(v), seObs(v), nounN(v, 'lesión exofítica', 'lesiones exofíticas'), h.tag(v) + ',', sizeP(v) ? sizeP(v) + ',' : '', P(v, 'blanquecina, de superficie verrugosa (papilar), con capilares en asa en su interior', 'blanquecinas, de superficie verrugosa (papilar), con capilares en asa en su interior') + ',', P(v, 'sugerente de papiloma escamoso', 'sugerentes de papilomas escamosos'));
      return h.join(s1, txText(h, v));
    },
    concl: function (v, h) {
      var head = pl(v) ? (NW[v.n] ? cap(NW[v.n]) + ' lesiones papilomatosas' : 'Lesiones papilomatosas') : 'Lesión papilomatosa';
      return comma(head + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), P(v, 'sugerente de papiloma escamoso', 'sugerentes de papilomas escamosos'), txConcl(v));
    },
    biopsy: function (v, h) { return 'Lesión papilomatosa esofágica' + (has(v.cm) ? ' ' + num(v.cm) + ' cm' : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ================================================================ 10b) LESIÓN LUGOL NO TEÑIDA (LVL)
  EndoApp.finding({
    id: 'les_lugol_voiding',
    label: 'Lesión Lugol no teñida (Lugol-voiding)',
    group: 'Lesiones neoplásicas',
    where: ['esofago'],
    keywords: 'lugol voiding LVL no tenida pink color sign signo rosado plateado cromoendoscopia escamoso',
    numbered: true,
    fields: [
      fLoc(LOC_E, 'tercio medio del esófago'), fCm(), fPared(PARED_E, ''),
      fN('1'),
      fSize(), fSize2(),
      { id: 'pink', label: 'Pink color sign', type: 'chips', default: 'pos',
        options: [{ v: 'pos', label: 'Positivo', hint: 'La zona no teñida vira a rosado 2-3 min tras Lugol: alta sospecha de neoplasia de alto grado/carcinoma' }, { v: 'neg', label: 'Negativo' }] },
      { id: 'silver', label: 'Signo plateado (metallic silver)', type: 'bool', default: false, hint: 'Brillo plateado con NBI tras Lugol: sugiere neoplasia de alto grado' },
      { id: 'bba', label: 'Área marrón NBI', type: 'bool', default: true },
      { id: 'bordes', label: 'Bordes', type: 'chips', default: 'nítidos', options: [{ v: 'nítidos', label: 'Nítidos' }, { v: 'difusos', label: 'Difusos' }] },
      { id: 'multi', label: 'LVL múltiples (fondo)', type: 'chips', default: '',
        options: [{ v: 'A', label: 'Grado A', hint: 'Sin lesiones no teñidas' }, { v: 'B', label: 'Grado B', hint: '1 a 9 lesiones no teñidas por campo' }, { v: 'C', label: 'Grado C', hint: '≥ 10 lesiones no teñidas por campo (patrón moteado): alto riesgo de cáncer escamoso' }] }
    ].concat(txFields(['no', 'bx', 'emr', 'esd'], 'bx', { tattoo: false, iny: 'suero fisiológico e índigo carmín' })),
    text: function (v, h) {
      var s1 = h.sent('a la cromoendoscopia con Lugol,', enLoc(v), seObs(v), nounN(v, 'zona no teñida', 'zonas no teñidas'), h.tag(v) + ',', sizeP(v) ? sizeP(v) + ',' : '', v.bordes ? 'de bordes ' + v.bordes : '');
      var sig = [];
      if (v.pink === 'pos') sig.push('signo de color rosado (pink color sign) positivo');
      else if (v.pink === 'neg') sig.push('signo de color rosado (pink color sign) negativo');
      if (v.silver === true) sig.push('signo plateado (metallic silver sign) con NBI');
      if (v.bba === true) sig.push('correspondencia con área marrón (brownish area) en NBI');
      var s2 = sig.length ? h.sent('se aprecia', listY(sig)) : '';
      var susp = v.pink === 'pos' || v.silver === true;
      var s3 = susp ? 'Hallazgos sospechosos de neoplasia escamosa de alto grado o carcinoma superficial.' : '';
      var bg = { A: 'Mucosa esofágica de fondo sin otras lesiones no teñidas (grado A).', B: 'Mucosa de fondo con 1 a 9 lesiones no teñidas pequeñas por campo (grado B).', C: 'Mucosa de fondo con múltiples lesiones no teñidas (≥ 10 por campo, patrón moteado; grado C), de alto riesgo para neoplasia escamosa.' }[v.multi] || '';
      return h.join(s1, s2, s3, bg, txText(h, v));
    },
    concl: function (v, h) {
      var susp = v.pink === 'pos' || v.silver === true;
      return comma(P(v, 'Área no teñida con Lugol', 'Áreas no teñidas con Lugol') + (sizeC(v) ? ' ' + sizeC(v) : '') + (locC(v) ? ' ' + locC(v) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''), v.pink === 'pos' ? 'pink color sign positivo' : '', susp ? P(v, 'sospechosa', 'sospechosas') + ' de neoplasia escamosa' : '', v.multi === 'C' ? 'LVL múltiples grado C' : '', txConcl(v));
    },
    biopsy: function (v, h) { return 'Zona no teñida con Lugol' + (has(v.cm) ? ' ' + num(v.cm) + ' cm' : (v.loc ? ' de ' + v.loc : '')) + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });
})();

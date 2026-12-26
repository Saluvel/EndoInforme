// Módulo: Neoplasia colorrectal (pólipos, LST, cáncer, cicatrices, poliposis, NET rectal, tatuajes)
// Solo registra hallazgos en las secciones 'colon' y 'recto' (dueño de secciones: agente Colon-base).
(function () {
  'use strict';

  // ---------------- utilidades locales ----------------
  function has(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function n2s(n) { return String(n).replace('.', ','); }
  function num(x) { var n = parseFloat(x); return isNaN(n) ? null : n; }

  // artículo según ubicación (singular)
  function art(loc) {
    var l = String(loc || '').toLowerCase();
    if (/^(válvula|valvula|unión|union|flexura)/.test(l)) return 'la ';
    if (/^(ciego|ángulo|angulo|canal|recto|íleon|ileon|orificio|margen)/.test(l)) return 'el ';
    return '';
  }
  function secLoc(ctx) {
    var s = ctx && ctx.section;
    if (s === 'recto') return 'recto';
    if (s === 'ileon') return 'íleon terminal';
    return 'colon';
  }
  function locName(v, ctx) { return has(v.loc) ? String(v.loc) : secLoc(ctx); }
  function enLoc(v, ctx) { var l = locName(v, ctx); return 'en ' + art(l) + l; }
  function deLoc(v, ctx) {
    var l = locName(v, ctx), a = art(l);
    if (a === 'el ' || /^colon /.test(l)) return 'del ' + l;
    return 'de ' + a + l;
  }
  function distHide(v, ctx) { var l = String((v && v.loc) || '') + ' ' + String((ctx && ctx.section) || ''); return /ciego|v[aá]lvula|ascendente|hep[aá]tic|transverso|espl[eé]nic|descendente|apendic|[ií]leon/i.test(l) && !/recto|sigm/i.test(l); }
  function distTxt(v, ctx) { return has(v.dist) && !distHide(v, ctx) ? 'a ' + n2s(v.dist) + ' cm del margen anal' : ''; }
  // "En colon sigmoides, a 25 cm del margen anal,"
  function lead(v, ctx) {
    var d = distTxt(v, ctx);
    return enLoc(v, ctx) + (d ? ', ' + d + ',' : '');
  }
  // orden anatómico ciego → recto (para listar ubicaciones en la conclusión y en el cuerpo)
  var LOC_ORD = ['íleon terminal', 'fondo cecal', 'orificio apendicular', 'ciego', 'válvula ileocecal', 'colon derecho', 'colon ascendente',
    'ángulo hepático', 'colon transverso', 'ángulo esplénico', 'colon izquierdo', 'colon descendente', 'colon sigmoides', 'unión rectosigmoidea',
    'recto', 'recto superior', 'recto medio', 'recto inferior', 'canal anal', 'línea pectínea', 'región perianal'];
  function locSort(arr) {
    return (arr || []).map(String).map(function (l, i) { var k = LOC_ORD.indexOf(l.toLowerCase()); return [k < 0 ? 999 : k, i, l]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  function locsList(arr, h) {
    return h.list(segList(locSort(arr)));
  }
  // 2 a 10 en palabras (conclusión): "tres pólipos", "seis lesiones"
  var NUMW = { 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez' };
  function numW(n) { return NUMW[n] || n2s(n); }

  // ---------------- clasificaciones compartidas ----------------
  var PARIS = [
    { v: '0-Ip', label: '0-Ip', hint: 'Protruida pediculada: base estrecha con pedículo definido' },
    { v: '0-Isp', label: '0-Isp', hint: 'Protruida subpediculada (semipediculada): base algo más estrecha que la cabeza, sin pedículo largo' },
    { v: '0-Is', label: '0-Is', hint: 'Protruida sésil: base ancha, altura > 2,5 mm (> altura de pinza cerrada)' },
    { v: '0-IIa', label: '0-IIa', hint: 'Superficial levemente elevada: altura < 2,5 mm' },
    { v: '0-IIb', label: '0-IIb', hint: 'Superficial plana: sin elevación ni depresión respecto a la mucosa' },
    { v: '0-IIc', label: '0-IIc', hint: 'Superficial levemente deprimida: mayor riesgo de invasión submucosa' },
    { v: '0-IIa+IIc', label: '0-IIa+IIc', hint: 'Mixta: elevada con depresión central (alto riesgo de invasión submucosa)' },
    { v: '0-IIa+Is', label: '0-IIa+Is', hint: 'Mixta: plana elevada con componente nodular sésil' },
    { v: '0-Is+IIc', label: '0-Is+IIc', hint: 'Mixta: sésil con depresión (alto riesgo de invasión submucosa)' },
  ];
  // sustantivo por morfología
  var MORF = {
    '0-Ip': { sg: 'pólipo pediculado', pl: 'pólipos pediculados' },
    '0-Isp': { sg: 'pólipo subpediculado', pl: 'pólipos subpediculados' },
    '0-Is': { sg: 'pólipo sésil', pl: 'pólipos sésiles' },
    '0-IIa': { sg: 'lesión plana elevada', pl: 'lesiones planas elevadas' },
    '0-IIb': { sg: 'lesión plana', pl: 'lesiones planas' },
    '0-IIc': { sg: 'lesión deprimida', pl: 'lesiones deprimidas' },
    '0-IIa+IIc': { sg: 'lesión plana elevada con depresión central', pl: 'lesiones planas elevadas con depresión central' },
    '0-IIa+Is': { sg: 'lesión plana elevada con nódulo sésil', pl: 'lesiones planas elevadas con nódulo sésil' },
    '0-Is+IIc': { sg: 'pólipo sésil con depresión', pl: 'pólipos sésiles con depresión' },
  };
  function femen(paris) { return /^0-II/.test(paris || ''); }

  var NICE = [
    { v: '1', label: 'NICE 1', hint: 'Color igual o más claro que el fondo; vasos ausentes o aislados (finos, cruzando la superficie); puntos oscuros o blancos de tamaño uniforme, o patrón homogéneo ausente → hiperplásico / serrado' },
    { v: '2', label: 'NICE 2', hint: 'Más marrón que el fondo; vasos marrones engrosados rodeando estructuras blancas; estructuras blancas ovales, tubulares o ramificadas rodeadas de vasos → adenoma (incluye displasia de alto grado y carcinoma intramucoso/T1 superficial)' },
    { v: '3', label: 'NICE 3', hint: 'Marrón a marrón oscuro, a veces con parches blancos; áreas con vasos marcadamente distorsionados, interrumpidos o ausentes; superficie amorfa o ausente → carcinoma con invasión submucosa profunda' },
  ];
  var NICE_DX = { '1': 'sugerente de lesión hiperplásica o serrada', '2': 'sugerente de adenoma', '3': 'sugerente de carcinoma con invasión submucosa profunda' };

  var JNET = [
    { v: '1', label: 'JNET 1', hint: 'Vasos invisibles; superficie con puntos oscuros o blancos regulares, similar a la mucosa normal → pólipo hiperplásico / lesión serrada sésil' },
    { v: '2A', label: 'JNET 2A', hint: 'Vasos de calibre regular y distribución regular (en red o espiral); superficie regular (tubular, ramificada o papilar) → adenoma de bajo grado' },
    { v: '2B', label: 'JNET 2B', hint: 'Vasos de calibre variable y distribución irregular; superficie irregular u oscura → displasia de alto grado / carcinoma intramucoso o T1 superficial (SM superficial)' },
    { v: '3', label: 'JNET 3', hint: 'Áreas avasculares laxas o vasos gruesos interrumpidos; superficie amorfa → carcinoma T1 profundo (invasión submucosa profunda) o más avanzado' },
  ];
  var JNET_DX = { '1': 'sugerente de lesión hiperplásica o serrada', '2A': 'sugerente de adenoma de bajo grado', '2B': 'sugerente de displasia de alto grado o carcinoma intramucoso/submucoso superficial', '3': 'sugerente de carcinoma con invasión submucosa profunda' };

  var KUDO = [
    { v: 'I', label: 'I', hint: 'Criptas redondas regulares: mucosa normal' },
    { v: 'II', label: 'II', hint: 'Criptas estrelladas o papilares: hiperplásico / serrado' },
    { v: 'IIIs', label: 'IIIs', hint: 'Criptas tubulares o redondas más pequeñas que las normales: lesión deprimida, adenoma / carcinoma precoz' },
    { v: 'IIIL', label: 'IIIL', hint: 'Criptas tubulares alargadas, mayores que las normales: adenoma tubular' },
    { v: 'IV', label: 'IV', hint: 'Criptas ramificadas o cerebriformes (giriformes): adenoma tubulovelloso / velloso' },
    { v: 'Vi', label: 'Vi', hint: 'Patrón irregular, de tamaño y disposición heterogénea: carcinoma intramucoso o invasión submucosa superficial' },
    { v: 'Vn', label: 'Vn', hint: 'Patrón no estructural (amorfo): carcinoma con invasión submucosa profunda' },
  ];

  var WASP = [
    { v: 'superficie nubosa (cloud-like)', label: 'Superficie nubosa', hint: 'WASP: superficie de aspecto nuboso (cloud-like surface)' },
    { v: 'bordes indistintos', label: 'Bordes indistintos', hint: 'WASP: límites poco definidos' },
    { v: 'forma irregular', label: 'Forma irregular', hint: 'WASP: contorno irregular' },
    { v: 'puntos oscuros en el interior de las criptas', label: 'Puntos oscuros en criptas', hint: 'WASP: puntos oscuros dentro de las criptas (dilatación críptica)' },
    { v: 'capuchón mucoso (mucus cap)', label: 'Mucus cap', hint: 'Capa de mucus adherente amarillenta sobre la lesión, típica de SSL' },
    { v: 'borde de detritus (rim of debris)', label: 'Rim of debris', hint: 'Anillo de restos/bilis en la periferia, típico de SSL' },
  ];
  var WASP4 = WASP.slice(0, 4).map(function (o) { return o.v; });

  var INYECCION = [
    { v: 'suero fisiológico', label: 'Suero fisiológico' },
    { v: 'índigo carmín', label: 'Índigo carmín' },
    { v: 'adrenalina diluida 1:10.000', label: 'Adrenalina 1:10.000' },
    { v: 'adrenalina diluida 1:20.000', label: 'Adrenalina 1:20.000' },
    { v: 'adrenalina diluida 1:100.000', label: 'Adrenalina 1:100.000', hint: 'Dilución habitual para elevación submucosa (1:100.000 a 1:1.000.000)' },
    { v: 'adrenalina diluida 1:200.000', label: 'Adrenalina 1:200.000' },
    { v: 'gelatina succinilada (Gelafundin)', label: 'Gelafundin' },
  ];

  function smallClas(v, h) {
    // "patrón NICE 2 (sugerente de adenoma), JNET 2A y pit pattern de Kudo IIIL"
    var parts = [];
    if (has(v.nice)) parts.push('patrón NICE ' + v.nice + (has(v.jnet) ? '' : ' (' + NICE_DX[v.nice] + ')'));
    if (has(v.jnet)) parts.push('JNET ' + v.jnet + ' (' + JNET_DX[v.jnet] + ')');
    if (has(v.kudo)) parts.push('pit pattern de Kudo ' + v.kudo);
    return parts.length ? h.list(parts) : '';
  }
  function conclClas(v) {
    var p = [];
    if (has(v.nice)) p.push('NICE ' + v.nice);
    if (has(v.jnet)) p.push('JNET ' + v.jnet);
    if (has(v.kudo)) p.push('Kudo ' + v.kudo);
    return p.join(' / ');
  }
  function injTxt(v, h) {
    // una sola dilución de adrenalina (si se marcó más de una, vale la primera)
    var ad = false, L = [].concat(v.inyeccion || []).filter(has).filter(function (x) { if (!/^adrenalina/.test(x)) return true; if (ad) return false; ad = true; return true; });
    // 0-Ip: la inyección va en el pedículo, no es submucosa (COLON-17)
    if (L.length && v.paris === '0-Ip') return 'previa inyección de ' + h.list(L) + ' en el pedículo';
    return L.length ? 'previa inyección submucosa de ' + h.list(L) : '';
  }
  function liftTxt(v) {
    if (v.elevacion === 'adecuada') return 'logrando adecuada elevación de la lesión';
    if (v.elevacion === 'parcial') return 'con elevación parcial de la lesión';
    if (v.elevacion === 'no lifting') return 'sin lograr elevación de la lesión (signo de no elevación, non-lifting)';
    return '';
  }
  function fragTxt(v, pl) {
    if (v.bloque === 'en bloque') return 'resección en bloque';
    if (v.bloque === 'fragmentada') return 'resección fragmentada (piecemeal)' + (has(v.nfrag) ? ' en ' + n2s(v.nfrag) + ' fragmentos' : '');
    return '';
  }
  // línea de control del colon de la hoja del médico (Indicaciones al alta, control automático); '' si no va
  function pieMed(ctx) {
    try {
      var a = ctx && ctx.sections && ctx.sections.alta;
      if (!a || !a.on) return '';
      var av = a.v || {}, ind = Array.isArray(av.ind) ? av.ind : ['control'];
      if (ind.indexOf('control') < 0 || (has(av.control) && av.control !== 'auto')) return '';
      var E = typeof window !== 'undefined' && window.EndoCtl;
      return E && typeof E.lines === 'function' ? String(E.lines(ctx).col || '') : '';
    } catch (e) { return ''; }
  }
  function tatTxt(v, h) {
    if (!has(v.tatuaje) || v.tatuaje === 'no') return v.tatuaje === 'no' && v.tat_no === true ? 'No se realiza tatuaje.' : '';
    var cm = has(v.tat_cm) ? n2s(v.tat_cm) + ' cm ' : '';
    var where;
    if (v.tatuaje === 'distal') where = cm + 'distal a la lesión';
    else if (v.tatuaje === 'proximal') where = cm + 'proximal a la lesión';
    else where = cm ? 'a ' + cm + 'distal y proximal a la lesión' : 'distal y proximal a la lesión';
    if (v.tatuaje !== 'distal y proximal' && cm) where = 'a ' + where;
    return h.sent('Se realiza tatuaje con tinta china ' + where + (has(v.tat_cuad) ? ', en ' + v.tat_cuad : ''));
  }
  function tatFalta(v) { return has(v.tatuaje) && v.tatuaje !== 'no' && !has(v.tat_cm) ? [{ text: 'Tatuaje: ¿a cuántos cm?', field: 'tat_cm', soft: true }] : []; }
  var TATUAJE = [
    { v: 'no', label: 'No' },
    { v: 'distal', label: 'Distal', hint: 'Recomendado: 2-3 cm distal (anal) a la lesión, en 2-3 cuadrantes; evita fibrosis bajo la lesión si se reseca endoscópicamente' },
    { v: 'proximal', label: 'Proximal' },
    { v: 'distal y proximal', label: 'Distal y proximal' },
  ];

  // ---------------- agrupación de pólipos pequeños en la conclusión ----------------
  // Pólipos < 10 mm, no SSL, resecados en frío y recuperados se agrupan en UNA línea:
  // "3 PÓLIPOS (#1-#3) DE 4 A 8 MM EN COLON ASCENDENTE, TRANSVERSO Y SIGMOIDES, NICE 2, RESECADOS CON ASA FRÍA".
  // El primero del grupo redacta la línea; los demás devuelven ''. Sin ctx.sections (harness) no agrupa.
  var SEQ_SECS = ['ileon', 'colon', 'recto', 'col_proc'];
  function numberedIds() {
    var R = typeof EndoApp !== 'undefined' && EndoApp._R, o = {};
    if (R && R.findings) R.findings.forEach(function (f) { if (f.numbered) o[f.id] = 1; });
    return o;
  }
  function groupable(v) {
    var n = num(v.n), s = num(v.size);
    return (n === null || n === 1) && s !== null && s < 10 && !v.ssl && (v.reseccion === 'asa fría' || v.reseccion === 'pinza fría') &&
      v.recup !== 'no' && v.bloque !== 'fragmentada' && (v.lecho === 'limpio' || v.lecho === 'sangrado autolimitado' || !has(v.lecho)) &&
      v.margen !== 'residual' && v.nice !== '3' && v.jnet !== '2B' && v.jnet !== '3' && v.kudo !== 'Vi' && v.kudo !== 'Vn';
  }
  function tagN(t) { var m = /#(\d+)/.exec(t || ''); return m ? parseInt(m[1], 10) : null; }
  function tagsTxt(ns) {
    var consec = ns.every(function (x, i) { return i === 0 || x === ns[i - 1] + 1; });
    if (consec && ns.length > 2) return '(#' + ns[0] + '-#' + ns[ns.length - 1] + ')';
    var t = ns.map(function (x) { return '#' + x; });
    return '(' + (t.length > 1 ? t.slice(0, -1).join(', ') + ' y ' + t[t.length - 1] : t[0]) + ')';
  }
  function segList(locs) {
    var seen = false;
    return locs.map(function (l) {
      if (/^colon /.test(l)) { if (seen) return l.replace(/^colon /, ''); seen = true; }
      return l;
    });
  }
  function polypGroup(v, ctx, h) {
    if (!ctx || !ctx.sections || !groupable(v)) return null;
    var me = tagN(v._tag); if (me === null) return null;
    var NUM = numberedIds(), seq = [];
    SEQ_SECS.forEach(function (sec) {
      var ss = ctx.sections[sec]; if (!ss) return;
      (ss.findings || []).forEach(function (f) { if (f && NUM[f.fid]) seq.push({ f: f, sec: sec }); });
    });
    var myI = -1;
    for (var i = 0; i < seq.length; i++) if (seq[i].f.fid === 'col_polipo' && tagN(seq[i].f._tag) === me) { myI = i; break; }
    if (myI < 0) return null;
    var grp = [];
    // un grupo por diagnóstico óptico: no se mezclan NICE/JNET distintos (COLON-8)
    var key = function (w) { return (w.nice || '') + '|' + (w.jnet || ''); };
    seq.forEach(function (x, i) { if (x.f.fid === 'col_polipo' && groupable(x.f.v || {}) && key(x.f.v || {}) === key(v)) grp.push({ v: x.f.v || {}, n: me + (i - myI), sec: x.sec, i: i }); });
    if (grp.length < 2) return null;
    if (grp[0].i !== myI) return '';
    var nums = grp.map(function (g) { return g.n; });
    var sizes = grp.map(function (g) { return num(g.v.size); });
    var mn = Math.min.apply(null, sizes), mx = Math.max.apply(null, sizes);
    var PO = PARIS.map(function (o) { return o.v; });
    var paris = grp.map(function (g) { return g.v.paris || ''; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; })
      .sort(function (a, b) { return PO.indexOf(a) - PO.indexOf(b); });
    // París solo si es el mismo en todo el grupo (si difiere, el detalle queda en el cuerpo)
    var uni = paris.length === 1 && grp.every(function (g) { return (g.v.paris || '') === paris[0]; });
    var allFem = uni && femen(paris[0]);
    var noun = uni && MORF[paris[0]] ? MORF[paris[0]].pl.split(' con ')[0] + ' ' + paris[0] : 'pólipos';
    var locs = [];
    grp.forEach(function (g) { var l = has(g.v.loc) ? g.v.loc : (g.sec === 'recto' ? 'recto' : ''); if (l && locs.indexOf(l) < 0) locs.push(l); });
    var nices = grp.map(function (g) { return g.v.nice || ''; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var jnets = grp.map(function (g) { return g.v.jnet || ''; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var techs = grp.map(function (g) { return g.v.reseccion; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
    var out = numW(grp.length) + ' ' + noun + ' de ' + (mn === mx ? h.mm(mx) : n2s(mn) + ' a ' + h.mm(mx)) +
      (locs.length ? ' en ' + h.list(segList(locSort(locs))) : '') + ' ' + tagsTxt(nums) + (nices.length === 1 && nices[0] ? ', NICE ' + nices[0] : '') + (jnets.length === 1 && jnets[0] ? (nices.length === 1 && nices[0] ? ' / ' : ', ') + 'JNET ' + jnets[0] : '') +
      ', ' + (allFem ? 'resecadas' : 'resecados') + ' con ' + h.list(techs);
    return out;
  }

  // ======================================================================
  // 1) PÓLIPO
  // ======================================================================
  EndoApp.finding({
    id: 'col_polipo',
    label: 'Pólipo',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'polipo adenoma paris nice jnet kudo ssl serrado wasp polipectomia asa fria caliente emr mucosectomia esd clip endoloop',
    numbered: true,
    // «Falta por llenar» en la app (hook warn de core, COLON-15); en el recto la ubicación la da la sección
    warn: function (v, ctx) {
      var o = [];
      if (!has(v.loc) && !(ctx && ctx.section === 'recto')) o.push({ text: 'ubicación del pólipo', field: 'loc' });
      if (!has(v.size)) o.push({ text: 'tamaño del pólipo', field: 'size' });
      return o;
    },
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'paris', label: 'París', type: 'chips', options: PARIS, default: '0-Is' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'pediculo', label: 'Pedículo', type: 'chips', options: ['corto', 'largo', 'grueso', 'fino'], default: '', show: function (v) { return v.paris === '0-Ip' || v.paris === '0-Isp'; } },
      { id: 'nice', key: true, label: 'NICE', type: 'chips', options: NICE, default: '' },
      { id: 'jnet', key: true, label: 'JNET', type: 'chips', options: JNET, default: '' },
      // seguridad con que se clasificó: solo para el Espejo diagnóstico, no va al informe
      { id: 'conf', label: 'Seguridad (espejo)', type: 'chips', options: [{ v: 'alta', label: 'Alta', hint: 'Alta confianza. No aparece en el informe: la usa el Espejo diagnóstico (norma SODA de la ESGE)' }, { v: 'baja', label: 'Baja', hint: 'Baja confianza. No aparece en el informe' }], default: '', show: function (v) { return (has(v.nice) || has(v.jnet)) && typeof window !== 'undefined' && !!window.EndoEspejo && window.EndoEspejo.on(); } },
      { id: 'kudo', label: 'Kudo (pit pattern)', type: 'chips', options: KUDO, default: '' },
      { id: 'ssl', label: 'Sugerente de SSL', type: 'bool', default: false, hint: 'Lesión serrada sésil: ≥ 2 de 4 signos WASP' },
      { id: 'wasp', label: 'Signos WASP / SSL', type: 'multi', options: WASP, default: ['superficie nubosa (cloud-like)', 'bordes indistintos', 'capuchón mucoso (mucus cap)'], show: function (v) { return !!v.ssl; } },
      { id: 'reseccion', label: 'Resección', type: 'chips', default: 'asa fría', options: [
        { v: 'pinza fría', label: 'Pinza', hint: 'Solo lesiones ≤ 3 mm (preferible asa fría si es posible)' },
        { v: 'asa fría', label: 'Asa fría', hint: 'Técnica de elección en lesiones < 10 mm (y SSL no displásicas de mayor tamaño)' },
        { v: 'asa caliente', label: 'Asa caliente', hint: 'Pediculadas (cabeza ≥ 10 mm) y, según criterio, lesiones no pediculadas ≥ 20 mm (EMR)' },
        { v: 'EMR', label: 'EMR', hint: 'Mucosectomía con inyección submucosa' },
        { v: 'UEMR', label: 'EMR bajo agua', hint: 'Underwater EMR: lumen lleno de agua, sin inyección' },
        { v: 'ESD', label: 'ESD', hint: 'Disección submucosa endoscópica' },
        { v: 'no', label: 'No resecado' },
      ] },
      { id: 'motivo', label: 'Motivo no resección', type: 'text', placeholder: 'ej. sospecha de invasión profunda, anticoagulación', show: function (v) { return v.reseccion === 'no'; } },
      // pólipo no resecado (p. ej. NICE 3): biopsias del área sospechosa y tatuaje para la cirugía (COLON-7)
      { id: 'biopsias', label: 'Biopsias', type: 'bool', default: false, show: function (v) { return v.reseccion === 'no'; } },
      { id: 'tatuaje', label: 'Tatuaje', type: 'chips', options: TATUAJE, default: 'no', show: function (v) { return v.reseccion === 'no'; } },
      { id: 'tat_cm', label: 'Tatuaje a (cm)', type: 'num', unit: 'cm', min: 1, max: 10, step: 1, default: '', show: function (v) { return v.reseccion === 'no' && has(v.tatuaje) && v.tatuaje !== 'no'; } },
      { id: 'tat_no', label: 'Dejar escrito «No se realiza tatuaje»', type: 'bool', default: false, show: function (v) { return v.reseccion === 'no' && v.tatuaje === 'no'; } },
      { id: 'endoloop', label: 'Endoloop previo', type: 'bool', default: false, show: function (v) { return (v.paris === '0-Ip' || v.paris === '0-Isp') && v.reseccion !== 'no'; } },
      // sin default: en asa caliente no siempre se inyecta (no afirmar lo no hecho); en EMR/ESD se redacta "previa inyección submucosa" aunque no se detalle la solución
      { id: 'inyeccion', label: 'Inyección submucosa', type: 'multi', options: INYECCION, default: [], show: function (v) { return v.reseccion === 'EMR' || v.reseccion === 'asa caliente' || v.reseccion === 'ESD'; } },
      { id: 'elevacion', label: 'Elevación', type: 'chips', options: ['adecuada', 'parcial', 'no lifting'], default: 'adecuada', show: function (v) { return v.reseccion === 'EMR' || v.reseccion === 'ESD' || (v.reseccion === 'asa caliente' && has(v.inyeccion)); } },
      { id: 'bloque', label: 'Pieza', type: 'chips', options: [{ v: 'en bloque', label: 'En bloque' }, { v: 'fragmentada', label: 'Piecemeal' }], default: 'en bloque', show: function (v) { return v.reseccion !== 'no'; } },
      { id: 'nfrag', label: 'Nº fragmentos', type: 'num', min: 2, max: 30, step: 1, default: '', show: function (v) { return v.bloque === 'fragmentada' && v.reseccion !== 'no'; } },
      { id: 'margen', label: 'Márgenes', type: 'chips', default: 'sin lesión residual', show: function (v) { return v.reseccion !== 'no'; }, options: [
        { v: 'sin lesión residual', label: 'Sin residual', hint: 'Revisión del lecho y márgenes con NBI sin tejido adenomatoso residual' },
        { v: 'STSC', label: 'Ablación márgenes (STSC)', hint: 'Coagulación de márgenes con punta de asa (snare tip soft coagulation): reduce recurrencia post-EMR' },
        { v: 'APC', label: 'APC de residual', hint: 'Ablación con argón plasma de tejido residual' },
        { v: 'residual', label: 'Residual no tratado' },
      ] },
      { id: 'lecho', label: 'Lecho', type: 'chips', default: 'limpio', show: function (v) { return v.reseccion !== 'no'; }, options: [
        { v: 'limpio', label: 'Limpio' },
        { v: 'sangrado autolimitado', label: 'Sangrado autolimitado' },
        { v: 'sangrado controlado', label: 'Sangrado controlado' },
        { v: 'diana', label: 'Signo de diana', hint: 'Target sign: anillo blanco central con disco de muscular propia resecada; indica lesión de muscular propia (clasificación DMI de Burgess, tipo III) → cierre con clips' },
        { v: 'fibras musculares expuestas', label: 'Fibras musculares', hint: 'Exposición de muscular propia sin perforación (clasificación DMI de Burgess, tipo I)' },
      ] },
      { id: 'hemostasia', label: 'Hemostasia con', type: 'chips', options: ['punta de asa', 'pinza coagulante', 'clips', 'adrenalina', 'APC'], default: 'clips', show: function (v) { return v.lecho === 'sangrado controlado' && v.reseccion !== 'no'; } },
      { id: 'clips', label: 'Clips (nº)', type: 'num', min: 0, max: 20, step: 1, default: '', show: function (v) { return v.reseccion !== 'no'; }, hint: 'Profilácticos / cierre del defecto' },
      { id: 'recup', label: 'Pieza recuperada', type: 'chips', options: ['sí', 'no'], default: 'sí', show: function (v) { return v.reseccion !== 'no'; } },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', show: function (v, ctx) { return !distHide(v, ctx); } },
    ],
    text: function (v, h, ctx) {
      var paris = v.paris || '';
      var mf = MORF[paris] || { sg: 'pólipo', pl: 'pólipos' };
      var n = null; var multi = n !== null && n > 1;
      var size = num(v.size);
      var desc;
      if (multi) {
        desc = 'se observan ' + n2s(n) + ' ' + mf.pl + (paris ? ' París ' + paris : '') + (size !== null ? ', ' + (femen(paris) ? 'la mayor' : 'el mayor') + ' de ' + h.mm(size) : '');
      } else {
        desc = 'se observa ' + mf.sg + (paris ? ' París ' + paris : '') + (size !== null ? ' de ' + h.mm(size) : '');
      }
      var ped = has(v.pediculo) && (paris === '0-Ip' || paris === '0-Isp') ? ', de pedículo ' + v.pediculo : '';
      var cl = smallClas(v, h);
      var s1 = h.sent(lead(v, ctx), desc + ped, h.tag(v), cl ? ', con ' + cl + ' a la evaluación con NBI' : '');
      var s2 = '';
      var s3 = '';
      if (v.ssl) {
        var w = (v.wasp || []).filter(has);
        var nW = w.filter(function (x) { return WASP4.indexOf(x) >= 0; }).length;
        s3 = h.sent((multi ? 'Presentan' : 'Presenta') + ' características de lesión serrada sésil (SSL)' + (w.length ? ': ' + h.list(w) : '') + (nW >= 2 ? '; cumple ' + nW + ' de 4 criterios WASP' : ''));
      }
      // resección
      var s4 = '', s5 = '', s6 = '', s7 = '';
      var r = v.reseccion;
      var pl = multi;
      if (r === 'no') {
        s4 = h.sent((pl ? 'No se resecan' : 'No se reseca') + ' en este procedimiento' + (/^se /.test(v.motivo || '') ? '; ' + v.motivo : ''), has(v.motivo) && !/^se /.test(v.motivo) ? 'por ' + v.motivo : '');
        if (v.biopsias) s5 = 'Se toman biopsias.';
        s6 = tatTxt(v, h);
      } else if (has(r)) {
        var loop = v.endoloop && (paris === '0-Ip' || paris === '0-Isp') ? 'previa colocación de endoloop en el pedículo' : '';
        var TP = { 'pinza fría': ['Se realiza resección', ' con pinza'], 'asa fría': ['Se realiza polipectomía', ' con asa fría'],
          'asa caliente': ['Se realiza polipectomía', ' con asa caliente'], 'EMR': ['Se realiza mucosectomía (EMR)', ''],
          'UEMR': ['Se realiza mucosectomía bajo agua (underwater EMR)', ', sin inyección submucosa'], 'ESD': ['Se realiza disección submucosa endoscópica (ESD)', ''] }[r] || ['Se realiza resección', ' con ' + r];
        // "en bloque" junto al procedimiento; la fragmentada se detalla al final
        var enB = v.bloque === 'en bloque' && r !== 'pinza fría' ? (r === 'ESD' ? '' : ' en bloque') : '';
        var tech = TP[0] + enB + TP[1];
        var inj = (r === 'EMR' || r === 'asa caliente' || r === 'ESD') ? injTxt(v, h) : '';
        if (!inj && (r === 'EMR' || r === 'ESD') && (!v._tal || v._iny)) inj = 'previa inyección submucosa';
        var lift = inj && paris !== '0-Ip' ? liftTxt(v) : '';
        if (lift && multi) lift = lift.replace('de la lesión', 'de las lesiones');
        var pre = loop && inj ? (paris === '0-Ip' && / en el pedículo$/.test(inj) ? loop.replace(/ en el pedículo$/, '') : loop) + ' e ' + inj.replace(/^previa /, '') : (loop || inj);
        var fr = v.bloque === 'fragmentada' ? fragTxt(v) : (r === 'ESD' && v.bloque === 'en bloque' ? 'resección en bloque' : '');
        s4 = h.sent(tech + (pre ? ', ' + pre : '') + (lift ? ', ' + lift : '') + (fr ? ', con ' + fr : ''));
        // lecho y márgenes
        var c = num(v.clips), cw = c !== null && c > 0 ? (c === 1 ? '1 clip' : n2s(c) + ' clips') : '';
        var lecho = '';
        if (v.lecho === 'limpio') lecho = pl ? 'lechos limpios, sin sangrado' : 'lecho limpio, sin sangrado';
        else if (v.lecho === 'sangrado autolimitado') lecho = 'sangrado leve del lecho, autolimitado';
        // sangrado controlado: los clips son parte de la hemostasia (no "profilácticos")
        else if (v.lecho === 'sangrado controlado') {
          var hm = !has(v.hemostasia) ? '' : v.hemostasia === 'adrenalina' ? 'inyección de adrenalina diluida' : v.hemostasia === 'clips' ? (cw || 'clips') : v.hemostasia;
          if (cw && v.hemostasia !== 'clips') hm = hm ? hm + ' y ' + cw : cw;
          lecho = 'sangrado inmediato del lecho, controlado' + (hm ? ' con ' + hm : '');
        }
        else if (v.lecho === 'diana') lecho = 'en el lecho se identifica signo de diana (target sign), sugerente de lesión de la muscular propia';
        else if (v.lecho === 'fibras musculares expuestas') lecho = 'en el lecho se observan fibras de la muscular propia expuestas, sin perforación';
        var mg = '';
        if (v.margen === 'sin lesión residual') mg = 'sin lesión residual';
        else if (v.margen === 'STSC') mg = 'se realiza coagulación de los márgenes con punta de asa (STSC)';
        else if (v.margen === 'APC') mg = 'se realiza ablación con argón plasma (APC) de tejido residual';
        else if (v.margen === 'residual') mg = 'persiste tejido residual en los márgenes';
        var sgr = ((ctx && ctx.sections && ctx.sections.col_proc && ctx.sections.col_proc.findings) || []).some(function (f) { return f && f.fid === 'proc_complicacion' && (f.v || {}).tipo === 'sangrado'; });
        // complicación de sangrado registrada: no se afirma «lecho limpio, sin sangrado»
        if (sgr && v.lecho === 'limpio') s5 = h.sent(mg ? mg + ' a la revisión' : '');
        else if (v.lecho === 'limpio' && v.margen === 'sin lesión residual') s5 = h.sent(pl ? 'Lechos limpios, sin sangrado ni lesión residual a la revisión' : 'Lecho limpio, sin sangrado ni lesión residual a la revisión');
        else s5 = h.sent([lecho, mg].filter(has).join('; '));
        if (cw) {
          if (v.lecho === 'diana' || v.lecho === 'fibras musculares expuestas') s6 = h.sent('Se realiza cierre del defecto con ' + cw);
          else if (v.lecho === 'sangrado controlado') s6 = ''; // ya consignados en la hemostasia
          else if (v.lecho === 'limpio') s6 = h.sent('Se ' + (c === 1 ? 'coloca ' : 'colocan ') + cw + ' profiláctico' + (c === 1 ? '' : 's'));
          else s6 = h.sent('Se ' + (c === 1 ? 'coloca ' : 'colocan ') + cw + ' en el lecho');
        } else if (v.lecho === 'diana') {
          s6 = h.sent('Se sugiere cierre del defecto y observación clínica');
        }
        if (v.recup === 'sí') s7 = pl ? 'Se recuperan las piezas para estudio histológico.' : (v.bloque === 'fragmentada' ? 'Se recuperan los fragmentos para estudio histológico.' : 'Se recupera la pieza para estudio histológico.');
        else if (v.recup === 'no') s7 = pl ? 'No se recuperan las piezas.' : 'No se recupera la pieza.';
      }
      return h.join(s1, s2, s3, s4, s5, s6, s7);
    },
    concl: function (v, h, ctx) {
      var paris = v.paris || '';
      var mf = MORF[paris] || { sg: 'pólipo', pl: 'pólipos' };
      var n = null; var multi = n !== null && n > 1;
      var size = num(v.size);
      var fem = femen(paris);
      var head = multi
        ? n2s(n) + ' ' + mf.pl.split(' con ')[0] + (paris ? ' ' + paris : '') + (size !== null ? ', ' + (fem ? 'la mayor' : 'el mayor') + ' de ' + h.mm(size) + ',' : '')
        : mf.sg.split(' con ')[0] + (paris ? ' ' + paris : '') + (size !== null ? ' de ' + h.mm(size) : '');
      var grp = polypGroup(v, ctx, h);
      if (grp !== null) return grp;
      var cc = conclClas(v);
      var out = head + ' ' + enLoc(v, ctx) + (has(v.dist) && !distHide(v, ctx) ? ' a ' + n2s(v.dist) + ' cm del margen anal' : '') + (h.tag(v) ? ' ' + h.tag(v) : '') + (cc ? ', ' + cc : '');
      if (v.ssl) out += ', sugerente de lesión serrada sésil';
      var r = v.reseccion, ad = multi ? (fem ? 'resecadas' : 'resecados') : (fem ? 'resecada' : 'resecado');
      // "en bloque" solo aporta en lesiones ≥ 10 mm o técnicas avanzadas; la fragmentada siempre se consigna
      var bigOrAdv = (size !== null && size >= 10) || r === 'asa caliente' || r === 'EMR' || r === 'UEMR' || r === 'ESD';
      var bl = v.bloque === 'en bloque' ? (bigOrAdv ? ' en bloque' : '') : (v.bloque === 'fragmentada' ? ' fragmentada (piecemeal)' : '');
      var deepS = v.nice === '3' || v.jnet === '3' || v.kudo === 'Vn';
      if (r === 'no') out += ', ' + (multi ? (fem ? 'no resecadas' : 'no resecados') : (fem ? 'no resecada' : 'no resecado')) +
        (has(v.motivo) ? (/^se /.test(v.motivo) ? '; ' : ' por ') + v.motivo : deepS ? ' por sospecha endoscópica de invasión submucosa profunda' : '');
      if (r === 'no') { var ex = []; if (v.biopsias) ex.push(fem ? 'biopsiada' : 'biopsiado'); if (has(v.tatuaje) && v.tatuaje !== 'no') ex.push(fem ? 'tatuada' : 'tatuado'); if (ex.length) out += ', ' + h.list(ex); }
      else if (r === 'pinza fría' || r === 'asa fría' || r === 'asa caliente') out += ', ' + ad + ' con ' + r + bl;
      else if (r === 'EMR') out += ', ' + ad + ' mediante EMR' + bl;
      else if (r === 'UEMR') out += ', ' + ad + ' mediante EMR bajo agua' + bl;
      else if (r === 'ESD') out += ', ' + ad + ' mediante ESD' + bl;
      if (r !== 'no' && v.recup === 'no') out += ', no recuperad' + (fem ? 'a' : 'o') + (multi ? 's' : '');
      if (r !== 'no' && has(r) && v.margen === 'residual') out += ', con tejido residual no tratado';
      if (r !== 'no' && v.lecho === 'diana') { var nc = num(v.clips); out += ', con signo de diana en el lecho (lesión de la muscular propia)' + (nc !== null && nc > 0 ? ', cerrado con ' + (nc === 1 ? '1 clip' : n2s(nc) + ' clips') : ''); }
      return out;
    },
    biopsy: function (v, h, ctx) {
      var nn = null, pl = nn !== null && nn > 1;
      var base = femen(v.paris) ? (pl ? 'lesiones' : 'lesión') : (pl ? 'pólipos' : 'pólipo');
      return base + ' ' + deLoc(v, ctx) + (h.tag(v) ? ' ' + h.tag(v) : '');
    },
  });

  // ======================================================================
  // 2) PÓLIPOS MÚLTIPLES (rápido)
  // ======================================================================
  EndoApp.finding({
    id: 'col_polipos_mult',
    label: 'Pólipos múltiples (rápido)',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'multiples polipos diminutos asa fria rapido varios',
    numbered: true,
    fields: [
      { id: 'n', label: 'Número', type: 'num', min: 2, max: 100, step: 1, default: 4 },
      { id: 'locs', label: 'Ubicaciones', type: 'locs' },
      { id: 'paris', label: 'París', type: 'chips', options: PARIS.slice(0, 6), default: '0-IIa' },
      { id: 'smin', label: 'Tamaño mín.', type: 'size', default: '' },
      { id: 'smax', label: 'Tamaño máx.', type: 'size', default: '' },
      { id: 'nice', key: true, label: 'NICE', type: 'chips', options: NICE, default: '' },
      { id: 'reseccion', label: 'Resección', type: 'chips', default: 'asa fría', options: [
        { v: 'asa fría', label: 'Asa fría' },
        { v: 'pinza fría', label: 'Pinza', hint: 'Solo lesiones ≤ 3 mm' },
        { v: 'asa fría y pinza fría', label: 'Asa fría + pinza' },
        { v: 'asa caliente', label: 'Asa caliente' },
        { v: 'no', label: 'No resecados' },
      ] },
      { id: 'recup', label: 'Piezas recuperadas', type: 'chips', options: ['todas', 'parcial', 'no'], default: 'todas', show: function (v) { return v.reseccion !== 'no'; } },
    ],
    text: function (v, h, ctx) {
      var n = num(v.n);
      var paris = v.paris || '';
      var fem = femen(paris);
      var where = has(v.locs) ? 'en ' + locsList(v.locs, h) : 'en ' + secLoc(ctx);
      var a = num(v.smin), b = num(v.smax), sz = '';
      if (a !== null && b !== null && a !== b) sz = 'de ' + n2s(Math.min(a, b)) + ' a ' + h.mm(Math.max(a, b));
      else if (b !== null) sz = 'de hasta ' + h.mm(b);
      else if (a !== null) sz = 'de ' + h.mm(a);
      var noun = fem ? 'lesiones' : 'pólipos';
      var s1 = h.sent(where + ' se observan múltiples' + (n !== null ? ' (' + n2s(n) + ')' : ''), noun + (paris ? ' París ' + paris : ''), sz, h.tag(v), has(v.nice) ? ', de patrón NICE ' + v.nice + ' (' + NICE_DX[v.nice] + ')' : '');
      var s2 = '', s3 = '';
      if (v.reseccion === 'no') s2 = 'No se resecan en este procedimiento.';
      else if (has(v.reseccion)) {
        s2 = h.sent('Se resecan con ' + v.reseccion + ', lechos sin incidentes');
        if (v.recup === 'todas') s3 = 'Se recuperan las piezas para estudio histológico.';
        else if (v.recup === 'parcial') s3 = 'Se recupera parte de las piezas para estudio histológico.';
        else if (v.recup === 'no') s3 = 'No se recuperan las piezas.';
      }
      return h.join(s1, s2, s3);
    },
    concl: function (v, h, ctx) {
      var n = num(v.n);
      var fem = femen(v.paris);
      var a = num(v.smin), b = num(v.smax), sz = '';
      if (a !== null && b !== null && a !== b) sz = 'de ' + n2s(Math.min(a, b)) + ' a ' + h.mm(Math.max(a, b));
      else if (b !== null) sz = 'de hasta ' + h.mm(b);
      else if (a !== null) sz = 'de ' + h.mm(a);
      var where = has(v.locs) ? 'en ' + locsList(v.locs, h) : 'en ' + secLoc(ctx);
      var out = (n !== null && n >= 2 ? h.cap(numW(n)) : 'Múltiples') + ' ' + (fem ? 'lesiones' : 'pólipos') + (has(v.paris) ? ' ' + v.paris : '') + (sz ? ' ' + sz : '') + ' ' + where + (h.tag(v) ? ' ' + h.tag(v) : '') + (has(v.nice) ? ', NICE ' + v.nice : '');
      if (v.reseccion === 'no') out += ', no ' + (fem ? 'resecadas' : 'resecados');
      else if (has(v.reseccion)) out += ', ' + (fem ? 'resecadas' : 'resecados') + ' con ' + v.reseccion;
      return out;
    },
    biopsy: function (v, h, ctx) {
      return (femen(v.paris) ? 'lesiones ' : 'pólipos ') + (has(v.locs) ? 'de ' + locsList(v.locs, h) : 'de ' + secLoc(ctx)) + (h.tag(v) ? ' ' + h.tag(v) : '');
    },
  });

  // ======================================================================
  // 3) LST (lesión de extensión lateral)
  // ======================================================================
  var LST = [
    { v: 'LST-G-H', label: 'LST-G-H', hint: 'Granular homogéneo: gránulos uniformes; bajo riesgo de invasión submucosa (< 1%)' },
    { v: 'LST-G-NM', label: 'LST-G-NM', hint: 'Granular nodular mixto: gránulos de tamaño variable y nódulos; riesgo de invasión SM bajo el nódulo dominante (> 10 mm)' },
    { v: 'LST-NG-FE', label: 'LST-NG-FE', hint: 'No granular plano elevado: superficie lisa, sin gránulos; riesgo intermedio, invasión multifocal' },
    { v: 'LST-NG-PD', label: 'LST-NG-PD', hint: 'No granular pseudodeprimido: superficie lisa con área pseudodeprimida; mayor riesgo de invasión SM multifocal → preferir ESD' },
  ];
  var LST_TXT = { 'LST-G-H': 'granular homogéneo (LST-G-H)', 'LST-G-NM': 'granular nodular mixto (LST-G-NM)', 'LST-NG-FE': 'no granular plano elevado (LST-NG-FE)', 'LST-NG-PD': 'no granular pseudodeprimido (LST-NG-PD)' };
  var CIRC = [
    { v: '<25', label: '< 25%' }, { v: '25-50', label: '25-50%' }, { v: '50-75', label: '50-75%' }, { v: '>75', label: '> 75%' }, { v: '100', label: 'Circunferencial' },
  ];
  function circTxt(c) {
    if (c === '<25') return 'menos del 25% de la circunferencia';
    if (c === '25-50') return 'entre el 25 y el 50% de la circunferencia';
    if (c === '50-75') return 'entre el 50 y el 75% de la circunferencia';
    if (c === '>75') return 'más del 75% de la circunferencia';
    if (c === '100') return 'la totalidad de la circunferencia';
    return '';
  }
  var RIGHT = /ciego|válvula|valvula|ascendente|hepático|hepatico|transverso|apendic/i;
  function smsa(v, ctx) {
    var s = num(v.size); if (s === null) return null;
    var pS = s < 10 ? 1 : s < 20 ? 3 : s < 30 ? 5 : s < 40 ? 7 : 9;
    var pM = v.smsa_morf === 'pediculada' ? 1 : v.smsa_morf === 'sésil' ? 2 : 3;
    var right = has(v.loc) ? RIGHT.test(v.loc) : false;
    if (ctx && ctx.section === 'recto') right = false;
    var pSi = right ? 2 : 1; // Gupta 2012: derecho 2, izquierdo 1
    var pA = v.smsa_acceso === 'difícil' ? 3 : 1;
    var tot = pS + pM + pSi + pA;
    var lvl = tot <= 5 ? 'I' : tot <= 9 ? 'II' : tot <= 12 ? 'III' : 'IV';
    return { tot: tot, lvl: lvl };
  }
  var INVASION = [
    { v: 'área deprimida', label: 'Depresión', hint: 'Área deprimida (0-IIc): sugiere invasión submucosa' },
    { v: 'nódulo dominante mayor de 10 mm', label: 'Nódulo > 10 mm', hint: 'En LST-G-NM: riesgo de invasión SM bajo el nódulo' },
    { v: 'superficie desestructurada', label: 'Superficie amorfa', hint: 'Pérdida del patrón de superficie (Kudo Vn / JNET 3)' },
    { v: 'convergencia de pliegues', label: 'Convergencia pliegues' },
    { v: 'firmeza o rigidez de la pared', label: 'Rigidez' },
    { v: 'signo de no elevación (non-lifting)', label: 'Non-lifting', hint: 'Ausencia de elevación tras inyección submucosa (sin resección previa): sugiere invasión profunda' },
  ];

  EndoApp.finding({
    id: 'col_lst',
    label: 'LST (extensión lateral)',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'lst lateral spreading granular no granular smsa emr esd tatuaje',
    numbered: true,
    warn: function (v) { return (v.tipo === '' ? [{ text: 'Subtipo LST', field: 'tipo' }] : []).concat(tatFalta(v)); },
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'tipo', label: 'Subtipo LST', type: 'chips', options: LST, default: 'LST-G-H' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'circ', label: '% circunferencia', type: 'chips', options: CIRC, default: '<25' },
      { id: 'pliegues', label: 'Extensión', type: 'chips', default: '', options: [
        { v: 'confinada entre dos pliegues', label: 'Entre 2 pliegues' },
        { v: 'sobre un pliegue', label: 'Sobre 1 pliegue' },
        { v: 'abarcando dos o más pliegues', label: '≥ 2 pliegues', hint: 'Mayor dificultad técnica' },
        { v: 'con extensión al orificio apendicular', label: 'Orificio apendicular' },
        { v: 'con extensión a la válvula ileocecal', label: 'Válvula ileocecal' },
        { v: 'con extensión a la línea pectínea', label: 'Línea pectínea' },
      ] },
      { id: 'nice', key: true, label: 'NICE', type: 'chips', options: NICE, default: '' },
      { id: 'jnet', key: true, label: 'JNET', type: 'chips', options: JNET, default: '' },
      { id: 'kudo', label: 'Kudo', type: 'chips', options: KUDO, default: '' },
      { id: 'invasion', label: 'Signos de invasión profunda', type: 'multi', nulo: /invasi/, options: INVASION, default: [] },
      { id: 'smsa', label: 'Calcular SMSA', type: 'bool', default: true, hint: 'Size, Morphology, Site, Access (Gupta 2012): nivel I (4-5), II (6-9), III (10-12), IV (> 12)' },
      { id: 'smsa_morf', label: 'SMSA morfología', type: 'chips', options: [{ v: 'pediculada', label: 'Pediculada (1)' }, { v: 'sésil', label: 'Sésil (2)' }, { v: 'plana', label: 'Plana (3)' }], default: 'plana', show: function (v) { return !!v.smsa; } },
      { id: 'smsa_acceso', label: 'SMSA acceso', type: 'chips', options: [{ v: 'fácil', label: 'Fácil (1)' }, { v: 'difícil', label: 'Difícil (3)', hint: 'Posición inestable, tras pliegue, ángulo, válvula, orificio apendicular' }], default: 'fácil', show: function (v) { return !!v.smsa; } },
      { id: 'manejo', label: 'Manejo', type: 'chips', default: 'no', options: [
        { v: 'no', label: 'No resecada' },
        { v: 'EMR', label: 'EMR en bloque' },
        { v: 'EMRp', label: 'EMR piecemeal' },
        { v: 'UEMR', label: 'EMR bajo agua' },
        { v: 'ESD', label: 'ESD' },
      ] },
      { id: 'derivar', label: 'Derivar a', type: 'chips', options: ['EMR', 'ESD', 'evaluación quirúrgica'], default: 'EMR', show: function (v) { return v.manejo === 'no'; } },
      { id: 'inyeccion', label: 'Inyección submucosa', type: 'multi', options: INYECCION, default: ['suero fisiológico', 'índigo carmín'], show: function (v) { return v.manejo === 'EMR' || v.manejo === 'EMRp' || v.manejo === 'ESD'; } },
      // EMR bajo agua: no afirmar «en bloque» ni «fragmentada» si no se registró (COLON-6)
      { id: 'bloque', label: 'Pieza', type: 'chips', options: [{ v: 'en bloque', label: 'En bloque' }, { v: 'fragmentada', label: 'Piecemeal' }], default: '', show: function (v) { return v.manejo === 'UEMR' || !!v._sb && (v.manejo === 'EMR' || v.manejo === 'ESD'); } }, /* _sb: dictada o pegada sin decir si fue en bloque (v1.2.80) */
      { id: 'nfrag', label: 'Nº fragmentos', type: 'num', min: 2, max: 40, step: 1, default: '', show: function (v) { return v.manejo === 'EMRp' || (v.manejo === 'UEMR' && v.bloque !== 'en bloque'); } },
      { id: 'margen', label: 'Márgenes', type: 'chips', default: '', show: function (v) { return has(v.manejo) && v.manejo !== 'no'; }, options: [
        { v: 'sin lesión residual', label: 'Sin residual' },
        { v: 'STSC', label: 'STSC', hint: 'Coagulación de márgenes con punta de asa: reduce recurrencia post-EMR' },
        { v: 'APC', label: 'APC' },
      ] },
      // lecho, hemostasia y pieza recuperada, como en Pólipo (COLON-5); vacío = no se redacta
      { id: 'lecho', label: 'Lecho', type: 'chips', default: '', show: function (v) { return has(v.manejo) && v.manejo !== 'no'; }, options: [
        { v: 'limpio', label: 'Limpio' },
        { v: 'sangrado autolimitado', label: 'Sangrado autolimitado' },
        { v: 'sangrado controlado', label: 'Sangrado controlado' },
        { v: 'diana', label: 'Signo de diana', hint: 'Target sign: lesión de la muscular propia (DMI de Burgess tipo III) → cierre con clips' },
        { v: 'fibras musculares expuestas', label: 'Fibras musculares', hint: 'Exposición de muscular propia sin perforación (DMI de Burgess tipo I)' },
      ] },
      { id: 'hemostasia', label: 'Hemostasia con', type: 'chips', options: ['punta de asa', 'pinza coagulante', 'clips', 'adrenalina', 'APC'], default: 'clips', show: function (v) { return v.lecho === 'sangrado controlado' && has(v.manejo) && v.manejo !== 'no'; } },
      { id: 'clips', label: 'Clips (nº)', type: 'num', min: 0, max: 30, step: 1, default: '', show: function (v) { return has(v.manejo) && v.manejo !== 'no'; } },
      { id: 'recup', label: 'Pieza recuperada', type: 'chips', options: ['sí', 'no'], default: 'sí', show: function (v) { return has(v.manejo) && v.manejo !== 'no'; } },
      { id: 'tatuaje', label: 'Tatuaje', type: 'chips', options: TATUAJE, default: 'no' },
      { id: 'tat_cm', label: 'Tatuaje a (cm)', type: 'num', unit: 'cm', min: 1, max: 10, step: 1, default: '', show: function (v) { return has(v.tatuaje) && v.tatuaje !== 'no'; } },
      { id: 'tat_no', label: 'Dejar escrito «No se realiza tatuaje»', type: 'bool', default: false, show: function (v) { return v.tatuaje === 'no'; } },
      { id: 'biopsias', label: 'Biopsias', type: 'bool', default: false, hint: 'Se desaconseja biopsiar LST candidatas a resección endoscópica (fibrosis submucosa); biopsiar solo áreas sospechosas' },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', show: function (v, ctx) { return !distHide(v, ctx); } },
    ],
    text: function (v, h, ctx) {
      var s1 = h.sent(lead(v, ctx), 'se observa lesión de extensión lateral', has(v.tipo) ? 'de tipo ' + LST_TXT[v.tipo] : '', has(v.size) ? 'de ' + h.mm(v.size) : '', h.tag(v));
      var ext = [];
      if (has(v.circ)) ext.push('compromete ' + circTxt(v.circ));
      var PL = { 'confinada entre dos pliegues': 'se encuentra confinada entre dos pliegues', 'sobre un pliegue': 'se dispone sobre un pliegue', 'abarcando dos o más pliegues': 'abarca dos o más pliegues', 'con extensión al orificio apendicular': 'se extiende hasta el orificio apendicular', 'con extensión a la válvula ileocecal': 'se extiende hasta la válvula ileocecal', 'con extensión a la línea pectínea': 'se extiende hasta la línea pectínea' };
      if (has(v.pliegues)) ext.push(PL[v.pliegues] || v.pliegues);
      var s2 = ext.length ? h.sent(h.list(ext)) : '';
      var cl = smallClas(v, h);
      var s3 = cl ? h.sent('A la evaluación con NBI presenta ' + cl) : '';
      var inv = (v.invasion || []).filter(has);
      var deep = v.nice === '3' || v.jnet === '3' || v.jnet === '2B' || v.kudo === 'Vi' || v.kudo === 'Vn';
      var s4 = inv.length ? h.sent('Se identifican signos sugerentes de invasión submucosa: ' + h.list(inv)) : (deep || v.invasion === null ? '' : 'Sin signos endoscópicos de invasión submucosa profunda.');
      var sm = v.smsa ? smsa(v, ctx) : null;
      var s5 = sm ? h.sent('Puntaje SMSA ' + sm.tot + ' (nivel ' + sm.lvl + ')') : '';
      var s6 = '';
      var m = v.manejo;
      if (m === 'no') {
        s6 = h.sent('No se reseca en este procedimiento', has(v.derivar) ? '; se sugiere derivación para resección ' + (v.derivar === 'evaluación quirúrgica' ? 'quirúrgica' : 'endoscópica mediante ' + v.derivar) : '');
        if (v.derivar === 'evaluación quirúrgica') s6 = 'No se reseca en este procedimiento; se sugiere evaluación quirúrgica.';
      } else if (has(m)) {
        var tech = m === 'ESD' ? 'Se realiza disección submucosa endoscópica (ESD)' : m === 'UEMR' ? 'Se realiza mucosectomía bajo agua (underwater EMR)' : 'Se realiza mucosectomía (EMR)';
        var inj = m !== 'UEMR' ? injTxt(v, h) : '';
        var uFrag = m === 'UEMR' && (v.bloque === 'fragmentada' || (v.bloque !== 'en bloque' && (Number(v.nfrag) || 0) >= 2));
        var bl = v._sb && (m === 'EMR' || m === 'ESD') ? (v.bloque === 'en bloque' ? 'resección en bloque' : v.bloque === 'fragmentada' ? 'resección fragmentada (piecemeal)' : '') : m === 'EMR' || m === 'ESD' || (m === 'UEMR' && v.bloque === 'en bloque') ? 'resección en bloque' : (m === 'EMRp' || uFrag) ? 'resección fragmentada (piecemeal)' + (has(v.nfrag) ? ' en ' + n2s(v.nfrag) + ' fragmentos' : '') : '';
        s6 = h.sent(tech + (inj ? ', ' + inj : '') + (bl ? ', con ' + bl : ''));
        var cw0 = num(v.clips), cwl = cw0 !== null && cw0 > 0 ? (cw0 === 1 ? '1 clip' : n2s(cw0) + ' clips') : '';
        var lch = '';
        if (v.lecho === 'sangrado autolimitado') lch = 'Sangrado leve del lecho, autolimitado';
        else if (v.lecho === 'sangrado controlado') {
          var hm = !has(v.hemostasia) ? '' : v.hemostasia === 'adrenalina' ? 'inyección de adrenalina diluida' : v.hemostasia === 'clips' ? (cwl || 'clips') : v.hemostasia;
          if (cwl && v.hemostasia !== 'clips') hm = hm ? hm + ' y ' + cwl : cwl;
          lch = 'Sangrado inmediato del lecho, controlado' + (hm ? ' con ' + hm : '');
        } else if (v.lecho === 'diana') lch = 'En el lecho se identifica signo de diana (target sign), sugerente de lesión de la muscular propia';
        else if (v.lecho === 'fibras musculares expuestas') lch = 'En el lecho se observan fibras de la muscular propia expuestas, sin perforación';
        else if (v.lecho === 'limpio') lch = 'Lecho limpio, sin sangrado';
        if (lch) s6 += ' ' + h.sent(lch);
        var mg = v.margen === 'STSC' ? 'Se realiza coagulación de los márgenes con punta de asa (STSC)' : v.margen === 'APC' ? 'Se realiza ablación con argón plasma (APC) de los márgenes' : v.margen === 'sin lesión residual' ? 'Sin lesión residual a la revisión con NBI' : '';
        var c = v.lecho === 'sangrado controlado' ? null : num(v.clips); // con sangrado controlado los clips ya van en la hemostasia
        var ccl = c !== null && c > 0 ? 'cierre del defecto con ' + (c === 1 ? '1 clip' : n2s(c) + ' clips') : '';
        if (mg && ccl) s6 += ' ' + h.sent(mg + ' y ' + ccl);
        else if (mg) s6 += ' ' + h.sent(mg);
        else if (ccl) s6 += ' ' + h.sent('Se realiza ' + ccl);
        s6 += v.recup === '' ? '' : v.recup === 'no' ? (v.manejo === 'EMRp' || uFrag ? ' No se recuperan los fragmentos.' : ' No se recupera la pieza.') : (v.manejo === 'EMRp' || uFrag ? ' Se recuperan los fragmentos para estudio histológico.' : ' Se recupera la pieza para estudio histológico.');
      }
      var s7 = v.biopsias ? 'Se toman biopsias dirigidas.' : '';
      return h.join(s1, s2, s3, s4, s5, s6, s7, tatTxt(v, h));
    },
    concl: function (v, h, ctx) {
      var out = 'Lesión de extensión lateral' + (has(v.tipo) ? ' ' + v.tipo : '') + (has(v.size) ? ' de ' + h.mm(v.size) : '') + ' ' + enLoc(v, ctx) + (has(v.dist) && !distHide(v, ctx) ? ' a ' + n2s(v.dist) + ' cm del margen anal' : '') + (h.tag(v) ? ' ' + h.tag(v) : '');
      var cc = conclClas(v); if (cc) out += ', ' + cc;
      var sm = v.smsa ? smsa(v, ctx) : null; if (sm) out += ', SMSA nivel ' + sm.lvl;
      var m = v.manejo;
      if (m === 'no') out += ', no resecada';
      else if (m === 'EMR') out += ', resecada mediante EMR' + (!v._sb || v.bloque === 'en bloque' ? ' en bloque' : v.bloque === 'fragmentada' ? ' fragmentada (piecemeal)' : '');
      else if (m === 'EMRp') out += ', resecada mediante EMR fragmentada (piecemeal)';
      else if (m === 'UEMR') out += ', resecada mediante EMR bajo agua' + (v.bloque === 'en bloque' ? ' en bloque' : v.bloque === 'fragmentada' || (Number(v.nfrag) || 0) >= 2 ? ' fragmentada (piecemeal)' : '');
      else if (m === 'ESD') out += ', resecada mediante ESD';
      if (has(m) && m !== 'no' && v.recup === 'no') out += ', no recuperada';
      if (has(m) && m !== 'no' && v.lecho === 'diana') { var ncl = num(v.clips); out += ', con signo de diana en el lecho (lesión de la muscular propia)' + (ncl !== null && ncl > 0 ? ', cerrado con ' + (ncl === 1 ? '1 clip' : n2s(ncl) + ' clips') : ''); }
      var extra = [];
      if (v.biopsias) extra.push('biopsiada');
      if (has(v.tatuaje) && v.tatuaje !== 'no') extra.push('tatuada');
      if (extra.length) out += (extra.length === 1 ? ' y ' : ', ') + h.list(extra);
      // la derivación endoscópica ya va en la hoja del médico (control automático): no repetirla en la conclusión (COLON-14)
      if (m === 'no' && has(v.derivar) && !(v.derivar !== 'evaluación quirúrgica' && /Derivación para resección endoscópica/.test(pieMed(ctx)))) out += '; se sugiere ' + (v.derivar === 'evaluación quirúrgica' ? 'evaluación quirúrgica' : 'derivación para resección endoscópica (' + v.derivar + ')');
      return out;
    },
    biopsy: function (v, h, ctx) { return 'lesión de extensión lateral ' + deLoc(v, ctx) + (h.tag(v) ? ' ' + h.tag(v) : ''); },
    // pieza no recuperada (sin biopsias): sin frasco automático
    noAutoBx: function (v) { return has(v.manejo) && v.manejo !== 'no' && v.recup === 'no' && !v.biopsias; },
  });

  // ======================================================================
  // 4) NEOPLASIA COLORRECTAL AVANZADA
  // ======================================================================
  EndoApp.finding({
    id: 'col_neoplasia',
    label: 'Neoplasia avanzada / cáncer',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'cancer neoplasia tumor carcinoma adenocarcinoma estenosante vegetante ulcerada tatuaje',
    // en recto la distancia al margen anal decide el tratamiento: se pide siempre. Lo demás que no se marque no se supone (v1.2.79)
    warn: function (v, ctx) {
      var L = [], rec = (ctx && ctx.section === 'recto') || /^(tercio .*)?recto/.test(String(v.loc || ''));
      if (rec && !has(v.dist)) L.push({ text: 'Distancia al margen anal', field: 'dist' });
      if (v.esten === '') L.push({ text: 'Estenosis: ¿permite el paso?', field: 'esten' });
      if (!has(v.morf)) L.push({ text: 'Morfología', field: 'morf', soft: true });
      if (!has(v.circ)) L.push({ text: '% de circunferencia', field: 'circ', soft: true });
      return L.concat(tatFalta(v));
    },
    numbered: true,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', hint: 'Imprescindible en recto (planificación de radioterapia/cirugía)' },
      { id: 'morf', key: true, label: 'Morfología', type: 'chips', default: '', options: [
        { v: 'vegetante', label: 'Vegetante', hint: 'Exofítica, polipoidea' },
        { v: 'ulcerovegetante', label: 'Ulcerovegetante' },
        { v: 'ulcerada', label: 'Ulcerada', hint: 'Úlcera de bordes elevados e irregulares' },
        { v: 'infiltrante', label: 'Infiltrante', hint: 'Engrosamiento rígido de la pared, sin masa exofítica' },
        { v: 'anular', label: 'Anular', hint: 'Compromiso circunferencial "en servilletero"' },
      ] },
      { id: 'circ', key: true, label: '% circunferencia', type: 'chips', options: CIRC, default: '' },
      { id: 'ext', label: 'Extensión longitudinal', type: 'num', unit: 'cm', min: 1, max: 30, step: 1, default: '' },
      { id: 'esten', label: 'Estenosis', type: 'chips', default: '', options: [
        { v: 'no', label: 'No estenosante' },
        { v: 'pasa', label: 'Estenosante, permite paso' },
        { v: 'no pasa', label: 'Estenosante, no permite paso' },
      ] },
      { id: 'friable', label: 'Friable / sangrado al roce', type: 'bool', default: false },
      { id: 'biopsias', label: 'Biopsias', type: 'bool', default: true },
      { id: 'nb', label: 'Nº muestras', type: 'num', min: 1, max: 20, step: 1, default: '', show: function (v) { return !!v.biopsias; } },
      { id: 'tatuaje', label: 'Tatuaje', type: 'chips', options: TATUAJE, default: 'no' },
      { id: 'tat_cm', label: 'Tatuaje a (cm)', type: 'num', unit: 'cm', min: 1, max: 10, step: 1, default: '', show: function (v) { return has(v.tatuaje) && v.tatuaje !== 'no'; } },
      { id: 'tat_no', label: 'Dejar escrito «No se realiza tatuaje»', type: 'bool', default: false, show: function (v) { return v.tatuaje === 'no'; } },
    ],
    text: function (v, h, ctx) {
      var attrs = [];
      if (has(v.circ)) attrs.push('que compromete ' + circTxt(v.circ));
      if (has(v.ext)) attrs.push((attrs.length ? 'y ' : 'que ') + 'se extiende por aproximadamente ' + h.cm(v.ext));
      var s1 = h.sent(lead(v, ctx), 'se observa lesión de aspecto neoplásico' + (has(v.morf) ? ', ' + v.morf : ''), attrs.length ? ', ' + attrs.join(' ') : '', v.friable ? ', friable y con sangrado al roce' : '', h.tag(v));
      var s2 = '';
      if (v.esten === 'pasa') s2 = 'Es estenosante, pero permite el paso del equipo.';
      else if (v.esten === 'no pasa') s2 = 'Es estenosante y no permite el paso del equipo, por lo que no es posible evaluar el colon proximal a la lesión.';
      else if (v.esten === 'no') s2 = 'No es estenosante; permite el paso del equipo sin dificultad.';
      var s3 = v.biopsias ? h.sent('Se toman biopsias' + (has(v.nb) ? ' (' + n2s(v.nb) + (Number(v.nb) === 1 ? ' muestra)' : ' muestras)') : '')) : '';
      return h.join(s1, s2, s3, tatTxt(v, h));
    },
    concl: function (v, h, ctx) {
      var out = 'Lesión de aspecto neoplásico' + (v.esten === 'pasa' ? ' estenosante' : v.esten === 'no pasa' ? ' estenosante infranqueable' : '') + ' ' + deLoc(v, ctx) + (has(v.dist) && !distHide(v, ctx) ? ' a ' + n2s(v.dist) + ' cm del margen anal' : '') + (h.tag(v) ? ' ' + h.tag(v) : '');
      var ex = [];
      if (v.biopsias) ex.push('biopsiada');
      if (has(v.tatuaje) && v.tatuaje !== 'no') ex.push('tatuada');
      if (ex.length) out += ', ' + h.list(ex);
      // la colonoscopia incompleta y la sugerencia de completar estudio las consigna la línea del header (Colon-base)
      if (v.esten === 'no pasa' && !(ctx && ctx.sections)) out += '; colonoscopia incompleta, se sugiere completar estudio con colonografía por TC';
      return out;
    },
    biopsy: function (v, h, ctx) { return 'lesión neoplásica ' + deLoc(v, ctx) + (h.tag(v) ? ' ' + h.tag(v) : ''); },
  });

  // ======================================================================
  // 5) CICATRIZ DE POLIPECTOMÍA / MUCOSECTOMÍA PREVIA
  // ======================================================================
  EndoApp.finding({
    id: 'col_cicatriz',
    label: 'Cicatriz de resección previa',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'cicatriz polipectomia mucosectomia emr esd recurrencia residual control scar',
    numbered: true,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'tipo', label: 'Resección previa', type: 'chips', options: [{ v: 'polipectomía', label: 'Polipectomía' }, { v: 'mucosectomía (EMR)', label: 'EMR' }, { v: 'disección submucosa (ESD)', label: 'ESD' }], default: 'mucosectomía (EMR)' },
      { id: 'scar', label: 'Evaluación (NBI-SCAR)', type: 'chips', default: 'sin', options: [
        { v: 'sin', label: 'Sin recurrencia', hint: 'Cicatriz blanquecina, convergencia regular, patrón vascular y de superficie regular sin elementos adenomatosos con NBI' },
        { v: 'con', label: 'Recurrencia', hint: 'Área elevada o nodular con patrón vascular/superficie de tipo adenomatoso (NICE 2 / JNET 2A) en la cicatriz' },
      ] },
      { id: 'rec_size', label: 'Tamaño recurrencia', type: 'size', default: '', show: function (v) { return v.scar === 'con'; } },
      { id: 'rec_tto', label: 'Tratamiento recurrencia', type: 'chips', default: 'asa fría', show: function (v) { return v.scar === 'con'; }, options: [
        { v: 'asa fría', label: 'Asa fría' },
        { v: 'EMR', label: 'EMR' },
        { v: 'avulsión con pinza fría y coagulación con punta de asa (CAST)', label: 'CAST', hint: 'Cold-forceps Avulsion with adjuvant Snare-Tip soft coagulation: para tejido residual fibrótico no elevable' },
        { v: 'avulsión con pinza caliente (HFA)', label: 'Avulsión caliente (HFA)', hint: 'Hot avulsion: para tejido residual fibrótico no elevable' },
        { v: 'APC', label: 'APC' },
        { v: 'no', label: 'No tratada' },
      ] },
      { id: 'recup', label: 'Pieza recuperada', type: 'chips', options: ['sí', 'no'], default: 'sí', show: function (v) { return cicRes(v); } },
      { id: 'tatuaje', label: 'Tatuaje visible', type: 'bool', default: false },
      { id: 'clipr', label: 'Clip retenido', type: 'bool', default: false },
      { id: 'biopsias', label: 'Biopsias de cicatriz', type: 'bool', default: false },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', show: function (v, ctx) { return !distHide(v, ctx); } },
    ],
    text: function (v, h, ctx) {
      var s1 = h.sent(lead(v, ctx), 'se identifica cicatriz de ' + (v.tipo || 'resección') + ' previa', h.tag(v), v.tatuaje ? ', con tatuaje de tinta china visible en su vecindad' : '', v.clipr ? ', con clip retenido' : '');
      var s2 = '';
      if (v.scar === 'sin') s2 = 'A la evaluación con luz blanca y NBI presenta aspecto blanquecino, con patrón vascular y de superficie regular, sin signos de lesión residual ni recurrencia.';
      else if (v.scar === 'con') {
        s2 = h.sent('A la evaluación con NBI se identifica área de recurrencia' + (has(v.rec_size) ? ' de ' + h.mm(v.rec_size) : '') + ' con patrón de tipo adenomatoso');
        if (v.rec_tto === 'no') s2 += ' No se trata en este procedimiento.';
        else if (v.rec_tto === 'asa fría') s2 += ' Se reseca con asa fría, lecho sin incidentes.';
        else if (v.rec_tto === 'EMR') s2 += ' Se reseca mediante mucosectomía (EMR), lecho sin incidentes.';
        else if (has(v.rec_tto)) s2 += ' ' + h.sent('Se trata mediante ' + v.rec_tto);
        if (cicRes(v)) s2 += v.recup === '' ? '' : v.recup === 'no' ? ' No se recupera la pieza.' : ' Se recupera la pieza para estudio histológico.';
      }
      var s3 = v.biopsias ? 'Se toman biopsias de la cicatriz.' : '';
      return h.join(s1, s2, s3);
    },
    concl: function (v, h, ctx) {
      var out = 'Cicatriz de ' + (v.tipo || 'resección') + ' ' + enLoc(v, ctx) + (h.tag(v) ? ' ' + h.tag(v) : '');
      if (v.scar === 'sin') out += ' sin signos de recurrencia';
      else if (v.scar === 'con') {
        out += ' con recurrencia' + (has(v.rec_size) ? ' de ' + h.mm(v.rec_size) : '');
        if (v.rec_tto === 'no') out += ', no tratada';
        else if (v.rec_tto === 'EMR') out += ', resecada mediante EMR';
        else if (v.rec_tto === 'asa fría') out += ', resecada con asa fría';
        else if (has(v.rec_tto)) out += ', tratada con ' + v.rec_tto;
      }
      if (v.biopsias) out += (v.scar === 'con' && v.rec_tto && v.rec_tto !== 'no' ? ' y biopsiada' : ', biopsiada');
      return out;
    },
    biopsy: function (v, h, ctx) { return (cicRes(v) && v.recup !== 'no' ? 'recurrencia resecada en cicatriz ' : 'cicatriz ') + deLoc(v, ctx) + (cicRes(v) && v.recup !== 'no' && v.biopsias ? ' y biopsias de la cicatriz' : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); },
  });
  // recurrencia en cicatriz resecada (asa, EMR, CAST, HFA): hay pieza; APC o no tratada: no
  function cicRes(v) { return v.scar === 'con' && has(v.rec_tto) && v.rec_tto !== 'no' && v.rec_tto !== 'APC'; }

  // ======================================================================
  // 6) POLIPOSIS (sospecha de síndrome polipósico)
  // ======================================================================
  var POLTIPO = [
    { v: 'adenomatoso', label: 'Adenomatosos', hint: '≥ 10 adenomas acumulados: estudio genético (APC, MUTYH, POLE/POLD1); ≥ 100: PAF clásica' },
    { v: 'serrado', label: 'Serrados', hint: 'Criterios OMS 2019 de poliposis serrada: ≥ 5 lesiones serradas ≥ 5 mm proximales al recto (≥ 2 de ≥ 10 mm), o > 20 lesiones serradas en todo el colon (≥ 5 proximales al recto)' },
    { v: 'hamartomatoso', label: 'Hamartomatosos', hint: 'Peutz-Jeghers (STK11), poliposis juvenil (SMAD4/BMPR1A), síndrome de Cowden/PTEN' },
    { v: 'mixto', label: 'Mixtos', hint: 'Poliposis mixta hereditaria (GREM1)' },
    { v: 'indeterminado', label: 'Indeterminado' },
  ];
  var POLTXT = { adenomatoso: 'de aspecto adenomatoso', serrado: 'de aspecto serrado', hamartomatoso: 'de aspecto hamartomatoso', mixto: 'de aspecto mixto (adenomatosos y serrados)', indeterminado: '' };
  EndoApp.finding({
    id: 'col_poliposis',
    label: 'Poliposis (síndrome polipósico)',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'poliposis paf fap mutyh serrada peutz jeghers juvenil sindrome genetico',
    numbered: false,
    fields: [
      { id: 'n', label: 'Número estimado', type: 'chips', default: '10-20', options: [
        { v: '10-20', label: '10-20' }, { v: '20-100', label: '20-100' }, { v: '100-1000', label: '100-1000', hint: '≥ 100 adenomas: fenotipo de PAF clásica' }, { v: 'más de 100', label: '> 100', hint: 'Más de cien, sin precisar' }, { v: 'más de 1000', label: '> 1000', hint: 'Mucosa tapizada de pólipos: PAF profusa' },
      ] },
      { id: 'tipo', label: 'Tipo', type: 'chips', options: POLTIPO, default: 'adenomatoso' },
      { id: 'distrib', label: 'Distribución', type: 'chips', default: 'difusa en todo el colon', options: [
        { v: 'difusa en todo el colon', label: 'Difusa' },
        { v: 'con predominio en colon derecho', label: 'Predominio derecho' },
        { v: 'con predominio en colon izquierdo y recto', label: 'Predominio izquierdo' },
        { v: 'con indemnidad relativa del recto', label: 'Respeta recto' },
      ] },
      { id: 'smin', label: 'Tamaño mín.', type: 'size', default: '' },
      { id: 'smax', label: 'Tamaño máx.', type: 'size', default: '' },
      { id: 'manejo', label: 'Manejo', type: 'chips', options: ['biopsias representativas', 'resección de los de mayor tamaño', 'sin intervención'], default: 'resección de los de mayor tamaño' },
    ],
    text: function (v, h, ctx) {
      var a = num(v.smin), b = num(v.smax), sz = '';
      if (a !== null && b !== null && a !== b) sz = 'de ' + n2s(Math.min(a, b)) + ' a ' + h.mm(Math.max(a, b));
      else if (b !== null) sz = 'de hasta ' + h.mm(b);
      else if (a !== null) sz = 'de ' + h.mm(a);
      var s1 = h.sent('Se observan numerosos pólipos', has(v.n) ? '(estimados en ' + v.n + ')' : '', POLTXT[v.tipo] || '', sz, has(v.distrib) ? ', con distribución ' + v.distrib.replace(/^con /, '') : '');
      var s2 = '';
      if (v.manejo === 'biopsias representativas') s2 = 'Se toman biopsias representativas.';
      else if (v.manejo === 'resección de los de mayor tamaño') s2 = 'Se resecan los de mayor tamaño y se recuperan para estudio histológico.';
      return h.join(s1, s2);
    },
    concl: function (v, h, ctx) {
      var out = 'Poliposis colónica' + (has(v.n) ? ' (' + v.n + ' pólipos' + (POLTXT[v.tipo] ? ' ' + POLTXT[v.tipo] : '') + ')' : '') + ', sospecha de síndrome polipósico';
      var t = v.tipo;
      if (t === 'adenomatoso') out += '; se sugiere consejería y estudio genético (APC/MUTYH)';
      else if (t === 'serrado') out += '; evaluar criterios OMS de síndrome de poliposis serrada y consejería genética';
      else if (t === 'hamartomatoso') out += '; se sugiere consejería y estudio genético (STK11, SMAD4/BMPR1A, PTEN)';
      else out += '; se sugiere consejería y estudio genético';
      return out;
    },
    biopsy: function (v, h, ctx) { return 'pólipos representativos (poliposis)'; },
  });

  // ======================================================================
  // 7) TUMOR SUBEPITELIAL / NEUROENDOCRINO RECTAL
  // ======================================================================
  EndoApp.finding({
    id: 'col_subepitelial',
    label: 'NET rectal / subepitelial no lipomatosa (GIST, leiomioma)',
    group: 'Pólipos y neoplasia',
    where: ['recto', 'colon'],
    keywords: 'net neuroendocrino carcinoide subepitelial lipoma gist amarillento emr-l ligadura esd',
    numbered: true,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', show: function (v, ctx) { return !distHide(v, ctx); } },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'aspecto', label: 'Aspecto', type: 'multi', default: ['amarillenta', 'de superficie lisa'], options: [
        { v: 'amarillenta', label: 'Amarillenta', hint: 'Típico de NET rectal y lipoma' },
        { v: 'de superficie lisa', label: 'Superficie lisa' },
        { v: 'con vasos dilatados en superficie', label: 'Vasos superficiales' },
        { v: 'con depresión central', label: 'Depresión central', hint: 'Característica atípica: mayor riesgo de invasión/metástasis en NET' },
        { v: 'con ulceración apical', label: 'Ulceración', hint: 'Característica atípica: mayor riesgo en NET' },
      ] },
      { id: 'consist', label: 'Consistencia', type: 'chips', default: 'firme', options: [
        { v: 'firme', label: 'Firme', hint: 'A la palpación con pinza cerrada' },
        { v: 'blanda', label: 'Blanda (cojín +)', hint: 'Signo del cojín (cushion sign): sugiere lipoma' },
      ] },
      { id: 'sosp', label: 'Sospecha', type: 'chips', default: 'NET', options: [
        { v: 'NET', label: 'NET', hint: 'Tumor neuroendocrino: lesión subepitelial amarillenta, firme, típicamente en recto medio-inferior' },
        { v: 'lipoma', label: 'Lipoma', hint: 'Si es un lipoma típico, preferir el hallazgo «Lipoma» (Subepiteliales benignas)' },
        { v: 'GIST', label: 'GIST' },
        { v: 'leiomioma', label: 'Leiomioma' },
        { v: '', label: 'Indeterminada' },
      ] },
      { id: 'manejo', label: 'Manejo', type: 'chips', default: 'biopsias', options: [
        { v: 'biopsias', label: 'Biopsias' },
        { v: 'EMR-L', label: 'EMR con ligadura', hint: 'EMR modificada con banda (EMR-L): alta tasa de resección R0 en NET < 10 mm' },
        { v: 'ESD', label: 'ESD' },
        { v: 'no', label: 'Sin intervención' },
      ] },
      { id: 'sugerir', label: 'Sugerir', type: 'chips', default: 'EMR-L/ESD', show: function (v) { return v.manejo === 'biopsias' || v.manejo === 'no'; }, options: [
        { v: 'EMR-L/ESD', label: 'Resección EMR-L/ESD', hint: 'NET rectal ≤ 10 mm sin características atípicas' },
        { v: 'USE', label: 'Ultrasonografía endoscópica', hint: 'NET 10-20 mm o atípicas: estadificación (profundidad, ganglios)' },
        { v: 'cirugía', label: 'Evaluación quirúrgica', hint: 'NET > 20 mm o invasión de muscular propia' },
        { v: '', label: 'Nada' },
      ] },
    ],
    text: function (v, h, ctx) {
      var asp = (v.aspecto || []).filter(has);
      var s1 = h.sent(lead(v, ctx), 'se observa lesión subepitelial', has(v.size) ? 'de ' + h.mm(v.size) : '', h.tag(v), asp.length ? ', ' + h.list(asp) : '', ', cubierta por mucosa de aspecto normal');
      var s2 = '';
      if (v.consist === 'firme') s2 = 'Es de consistencia firme a la palpación con pinza.';
      else if (v.consist === 'blanda') s2 = 'Es de consistencia blanda, con signo del cojín positivo.';
      var dx = { NET: 'tumor neuroendocrino (NET)', lipoma: 'lipoma', GIST: 'tumor del estroma gastrointestinal (GIST)', leiomioma: 'leiomioma' }[v.sosp];
      var s3 = dx ? h.sent('Aspecto sugerente de ' + dx) : '';
      var s4 = '';
      if (v.manejo === 'biopsias') s4 = 'Se toman biopsias.';
      else if (v.manejo === 'EMR-L') s4 = 'Se realiza mucosectomía con ligadura (EMR-L), resección en bloque, lecho sin incidentes. Se recupera la pieza para estudio histológico.';
      else if (v.manejo === 'ESD') s4 = 'Se realiza disección submucosa endoscópica (ESD), resección en bloque. Se recupera la pieza para estudio histológico.';
      var s5 = '';
      if ((v.manejo === 'biopsias' || v.manejo === 'no') && has(v.sugerir)) {
        if (v.sugerir === 'EMR-L/ESD') s5 = 'Se sugiere resección endoscópica mediante EMR con ligadura o ESD.';
        else if (v.sugerir === 'USE') s5 = 'Se sugiere estudio con ultrasonografía endoscópica.';
        else if (v.sugerir === 'cirugía') s5 = 'Se sugiere evaluación quirúrgica.';
      }
      return h.join(s1, s2, s3, s4, s5);
    },
    concl: function (v, h, ctx) {
      var asp = (v.aspecto || []).indexOf('amarillenta') >= 0 ? ' amarillenta' : '';
      var out = 'Lesión subepitelial' + asp + (has(v.size) ? ' de ' + h.mm(v.size) : '') + ' ' + enLoc(v, ctx) + (has(v.dist) && !distHide(v, ctx) ? ' a ' + n2s(v.dist) + ' cm del margen anal' : '') + (h.tag(v) ? ' ' + h.tag(v) : '');
      var dx = { NET: 'tumor neuroendocrino', lipoma: 'lipoma', GIST: 'GIST', leiomioma: 'leiomioma' }[v.sosp];
      if (dx) out += ', sugerente de ' + dx;
      if (v.manejo === 'biopsias') out += ', biopsiada';
      else if (v.manejo === 'EMR-L') out += ', resecada mediante EMR con ligadura';
      else if (v.manejo === 'ESD') out += ', resecada mediante ESD';
      return out;
    },
    biopsy: function (v, h, ctx) { return 'lesión subepitelial ' + deLoc(v, ctx) + (h.tag(v) ? ' ' + h.tag(v) : ''); },
    // lo sugerido en el cuerpo también va al pie (si no, el pie dice solo "Control con médico tratante")
    recPie: function (v, h) {
      var sug = { 'EMR-L/ESD': 'resección endoscópica mediante EMR con ligadura o ESD', USE: 'estudio con ultrasonografía endoscópica', 'cirugía': 'evaluación quirúrgica' }[v.sugerir];
      return (v.manejo === 'biopsias' || v.manejo === 'no') && sug ? 'Lesión subepitelial' + (h.tag(v) ? ' ' + h.tag(v) : '') + (v.sosp === 'NET' ? ' sugerente de tumor neuroendocrino' : '') + ': se sugiere ' + sug + '.' : '';
    },
  });

  // ======================================================================
  // 8) TATUAJE PREVIO
  // ======================================================================
  EndoApp.finding({
    id: 'col_tatuaje',
    label: 'Tatuaje previo',
    group: 'Pólipos y neoplasia',
    where: ['colon', 'recto'],
    keywords: 'tatuaje tinta china marcacion spot previo',
    numbered: false,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'dist', key: true, label: 'Distancia margen anal', type: 'num', unit: 'cm', min: 0, max: 150, step: 1, default: '', show: function (v, ctx) { return !distHide(v, ctx); } },
      { id: 'rel', label: 'En relación', type: 'chips', default: 'sin', options: [
        { v: 'sin', label: 'Sin lesión', hint: 'No se identifica lesión ni cicatriz en el área marcada' },
        { v: 'cicatriz', label: 'Cicatriz', hint: 'Cicatriz de resección en relación al tatuaje (descríbala aparte si corresponde)' },
        { v: 'lesion', label: 'Lesión (descrita)', hint: 'Lesión descrita en otro hallazgo' },
        { v: 'anastomosis', label: 'Anastomosis' },
      ] },
    ],
    text: function (v, h, ctx) {
      var rel = { sin: 'sin lesión ni cicatriz evidente en el área marcada', cicatriz: 'en relación a cicatriz de resección previa', lesion: 'en relación a la lesión descrita', anastomosis: 'en relación a la anastomosis' }[v.rel] || '';
      return h.sent(lead(v, ctx), 'se identifica tatuaje previo con tinta china', rel ? ', ' + rel : '');
    },
    concl: function (v, h, ctx) {
      return 'Tatuaje previo ' + enLoc(v, ctx) + (has(v.dist) && !distHide(v, ctx) ? ' a ' + n2s(v.dist) + ' cm del margen anal' : '') + (v.rel === 'sin' ? ', sin lesión en el área marcada' : '');
    },
  });
})();

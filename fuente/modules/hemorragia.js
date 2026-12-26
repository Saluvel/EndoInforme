// Módulo: Hemorragia digestiva (hallazgos transversales, sin secciones propias)
// Flujo: "encontré sangrado" → dónde (sección) → causa → terapia endoscópica.
(function () {
  // ---------- utilidades internas ----------
  function hs(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.filter(hs).length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function inc(arr, k) { return Array.isArray(arr) && arr.indexOf(k) >= 0; }
  function arr(x) { return Array.isArray(x) ? x.filter(hs) : (hs(x) ? [x] : []); }
  function cl(parts) { return parts.filter(hs).join(', '); } // une descriptores con coma
  function n2(h, n) { return h.num(n); }
  function o(v, label, hint) { var r = { v: v, label: label || v }; if (hint) r.hint = hint; return r; }
  // ubicación con artículo: "antro" -> "el antro"; "bulbo cara anterior" -> "la cara anterior del bulbo duodenal"
  var FEM = /^(curvatura|pared|cara|unión|región|rodilla|incisura|válvula|papila|ampolla|flexura|anastomosis|porción|segunda|tercera|cuarta|línea|vertiente|zona|boca)/;
  function art(loc) {
    var l = String(loc || '').trim();
    if (!l) return '';
    var m = /^bulbo cara (.+)$/.exec(l);
    if (m) return 'la cara ' + m[1] + ' del bulbo duodenal';
    if (/^(segunda|tercera|cuarta) porción$/.test(l)) return 'la ' + l + ' duodenal';
    if (/^ángulo \(incisura angularis\)$/.test(l)) return 'la incisura angularis';
    l = l.replace(/\s*\([^)]*\)/g, '');
    if (/^(el|la|los|las) /.test(l)) return l;
    return (FEM.test(l) ? 'la ' : 'el ') + l;
  }
  function artList(h, arr0) { return h.list(arr(arr0).map(art)); }
  function de(x) { return ('de ' + x).replace(/^de el /, 'del '); }
  // ubicaciones por defecto que solo existen en una sección: en otra sección se ignoran (el chip tampoco aparece marcado)
  var LOC_SEC = { 'bulbo cara anterior': 'duodeno', 'tercio superior del cuerpo': 'estomago' };
  function locOf(v, ctx) { var l = v.loc; return ctx && ctx.section && LOC_SEC[l] && LOC_SEC[l] !== ctx.section ? '' : l; }
  // úlcera marginal: siempre en la anastomosis (gastroduodenal en Billroth I)
  function anastDe(ctx) {
    var S = (ctx && ctx.sections) || {}, bi = ((S.estomago || {}).findings || []).some(function (x) { return x && x.fid === 'est_billroth' && x.v && x.v.tipo === 'I'; });
    return 'anastomosis ' + (bi ? 'gastroduodenal' : 'gastroyeyunal');
  }
  function donde(v, ctx) { // "la curvatura menor del antro"
    if (v.etiol === 'marginal') return 'la ' + anastDe(ctx);
    var p = paredOf(v, ctx), l = locOf(v, ctx);
    if (hs(l) && (/^bulbo cara/.test(l) || l === p)) p = '';
    if (hs(p) && hs(l)) return art(p) + ' ' + de(art(l));
    return hs(l) ? art(l) : (hs(p) ? art(p) : '');
  }
  function sinArt(x) { return String(x || '').replace(/^(el|la|los|las) /, ''); }
  function enDonde(v, verbo, plural, ctx) { // "En X se observa(n)" / "Se observa(n)"
    var d = donde(v, ctx), vb = verbo + (plural ? 'n' : '');
    return d ? 'En ' + d + ' ' + vb : vb.charAt(0).toUpperCase() + vb.slice(1);
  }
  function organAdj(sec, plural) {
    var m = { esofago: ['esofágica', 'esofágicas'], estomago: ['gástrica', 'gástricas'], duodeno: ['duodenal', 'duodenales'],
      colon: ['colónica', 'colónicas'], recto: ['rectal', 'rectales'], ileon: ['ileal', 'ileales'] }[sec];
    return m ? m[plural ? 1 : 0] : '';
  }
  var PARED = [
    o('cara anterior'), o('cara posterior', null, 'En bulbo: riesgo de compromiso de la arteria gastroduodenal'),
    o('curvatura menor'), o('curvatura mayor'), o('cara superior'), o('cara inferior'),
  ];
  // paredes por órgano (se muestran según la sección): duodeno → caras; estómago → curvaturas y paredes; esófago → paredes
  var PARED_D = [o('cara anterior'), o('cara posterior', null, 'En bulbo: riesgo de compromiso de la arteria gastroduodenal'), o('cara superior'), o('cara inferior')];
  var PARED_G = [o('curvatura menor'), o('curvatura mayor'), o('pared anterior'), o('pared posterior')];
  var PARED_E = [o('pared anterior'), o('pared posterior'), o('pared lateral derecha', 'Pared derecha'), o('pared lateral izquierda', 'Pared izquierda')];
  function inOpts(L, x) { return hs(x) && L.some(function (q) { return q.v === x; }); }
  function paredFields(label, extraShow) {
    var sh = function (sec) { return function (v, ctx) { var s0 = ctx && ctx.section; return (!s0 || s0 === sec) && (!extraShow || extraShow(v, ctx)); }; };
    return [
      { id: 'pared', label: label, type: 'chips', options: PARED_D, default: '', show: sh('duodeno') },
      { id: 'pared_g', label: label, type: 'chips', options: PARED_G, default: '', show: sh('estomago') },
      { id: 'pared_e', label: 'Pared', type: 'chips', options: PARED_E, default: '', show: sh('esofago') },
    ];
  }
  // pared según sección; informes antiguos guardaron todo en 'pared' (caras/curvaturas): se traduce si corresponde
  function paredOf(v, ctx) {
    var sec = ctx && ctx.section, p = v.pared, leg = { 'cara anterior': 'pared anterior', 'cara posterior': 'pared posterior' };
    if (sec === 'estomago') return v.pared_g || (inOpts(PARED_G, leg[p] || p) ? (leg[p] || p) : '');
    if (sec === 'esofago') return v.pared_e || (inOpts(PARED_E, leg[p] || p) ? (leg[p] || p) : '');
    if (sec === 'duodeno') return inOpts(PARED_D, p) ? p : '';
    return v.pared_g || v.pared_e || p || '';
  }

  // ---------- bloque de terapia endoscópica reutilizable ----------
  var TXO = {
    adrenalina: { label: 'Adrenalina', hint: 'Inyección de adrenalina diluida. En estigmas de alto riesgo NO usar como monoterapia: combinar con método térmico o mecánico' },
    clips: { label: 'Hemoclips', hint: 'Hemostasia mecánica con clips a través del canal (TTS)' },
    bipolar: { label: 'Termocoagulación bipolar', hint: 'Sonda bipolar/multipolar o heater probe, por contacto (coaptación)' },
    coagrasp: { label: 'Coagrasper', hint: 'Pinza de hemostasia monopolar (soft coagulation)' },
    polvo: { label: 'Polvo hemostático', hint: 'Hemospray (TC-325) u otro polvo; útil como puente o rescate, sangrado difuso o tumoral' },
    otsc: { label: 'OTSC', hint: 'Clip sobre el endoscopio (Ovesco): úlceras grandes/fibróticas, vasos >2 mm o rescate' },
    apc: { label: 'APC', hint: 'Coagulación con argón plasma (sin contacto)' },
    banda: { label: 'Ligadura con banda', hint: 'Ligadura elástica (útil en Dieulafoy, divertículo o recto)' },
  };
  var TXNAME = { adrenalina: 'adrenalina', bipolar: 'termocoagulación bipolar', coagrasp: 'Coagrasper', polvo: 'polvo hemostático', otsc: 'OTSC', apc: 'APC', banda: 'ligadura elástica' };
  var RES = [
    o('hemostasia', 'Hemostasia lograda', 'Cese del sangrado / estigma tratado al final del procedimiento'),
    o('parcial', 'Hemostasia parcial', 'Disminución del sangrado sin cese completo'),
    o('persiste', 'Sangrado persistente', 'Fracaso de la terapia endoscópica: considerar angiografía/embolización o cirugía'),
    o('sin_inc', 'Sin incidentes', 'Terapia profiláctica o electiva, sin sangrado'),
  ];
  // Avisos en pantalla (gancho warn de core.js; nunca salen en el informe) — auditoría v1.2.47 HEM-7/HEM-8
  function warnVar(tx) { return function (v) { var t = arr(v[tx]); return (v.sangrado === 'jet' || v.sangrado === 'napa') && t.length && (!v.tx_res || v.tx_res === 'sin_inc') ? { text: 'resultado de la hemostasia', field: 'tx_res' } : null; }; }
  function warnAdr(hi) { return function (v) { var t = arr(v.tx); return hi(v) && t.length === 1 && t[0] === 'adrenalina' ? { text: 'adrenalina sola en estigma de alto riesgo: ESGE 2021 sugiere agregar un método térmico o mecánico', field: 'tx', soft: true } : null; }; }
  // Cantidades que solo sabe quien hizo el procedimiento: nunca vienen puestas; si faltan se piden antes de copiar (v1.2.79)
  var CANT = [['clips_n', 'tx', 'clips', 'Nº de hemoclips'], ['bandas_tx', 'tx', 'banda', 'Nº de bandas'], ['adr_ml', 'tx', 'adrenalina', 'Volumen de adrenalina'],
    ['bandas', 'txv', 'ligadura', 'Nº de bandas'], ['bandas', 'txg', 'ligadura', 'Nº de bandas'], ['ciano_ml', 'txg', 'ciano', 'Volumen de cianoacrilato'], ['esc_ml', 'txv', 'esclero', 'Volumen de esclerosante']];
  function hallazgo(def) {
    var ids = {}; (def.fields || []).forEach(function (f) { ids[f.id] = f; });
    var C = CANT.filter(function (c) { return ids[c[0]] && ids[c[1]]; });
    if (C.length) {
      var w0 = def.warn, nom = def.numbered ? '' : String(def.label).replace(/\s*[(\/].*$/, '') + ': ';
      def.warn = function (v, ctx, h) {
        var a = w0 ? w0(v, ctx, h) : null; a = Array.isArray(a) ? a : a ? [a] : [];
        return a.concat(C.filter(function (c) { return inc(v[c[1]], c[2]) && !hs(v[c[0]]) && (!ids[c[1]].show || ids[c[1]].show(v, ctx || {})); }).map(function (c) { return { text: nom + c[3], field: c[0] }; }));
      };
    }
    // «Hemostasia lograda» la dice el médico: con terapia y sin resultado, se pregunta (v1.2.80)
    if (ids.tx && ids.tx_res) {
      var w1 = def.warn; def.warn = function (v, ctx, h) {
        var a = w1 ? w1(v, ctx, h) : null; a = Array.isArray(a) ? a : a ? [a] : [];
        if (!hs(v.tx) || hs(v.tx_res) || (ids.tx_res.show && !ids.tx_res.show(v, ctx || {})) || a.some(function (x) { return x && x.field === 'tx_res'; })) return a;
        return a.concat([{ text: (def.numbered ? '' : String(def.label).replace(/\s*[(\/].*$/, '') + ': ') + 'Resultado de la terapia', field: 'tx_res' }]);
      };
    }
    EndoApp.finding(def);
  }
  function txFields(cfg) {
    cfg = cfg || {};
    var opts = cfg.opts || ['adrenalina', 'clips', 'bipolar', 'coagrasp', 'polvo', 'otsc', 'apc'];
    return [
      { id: 'tx', label: 'Terapia endoscópica', type: 'multi', nulo: arr(cfg.def).length ? undefined : /terap|tratam|hemosta|sin (?:realiz|requer)/, wide: true, default: cfg.def || [],
        options: opts.map(function (k) { return o(k, TXO[k].label, TXO[k].hint); }) },
      { id: 'adr_dil', label: 'Dilución adrenalina', type: 'chips', default: '1:10.000', show: function (v) { return inc(v.tx, 'adrenalina'); },
        options: [o('1:10.000', '1:10.000', '1 ml de adrenalina 1 mg/ml + 9 ml SF; dilución estándar en hemostasia'), o('1:20.000', '1:20.000', '1 ml + 19 ml SF')] },
      { id: 'adr_ml', label: 'Volumen adrenalina', type: 'num', unit: 'ml', min: 0, max: 40, step: 0.5, default: '', show: function (v) { return inc(v.tx, 'adrenalina'); } },
      { id: 'clips_n', label: 'Nº de hemoclips', type: 'num', min: 1, max: 20, step: 1, default: '', show: function (v) { return inc(v.tx, 'clips'); } },
      { id: 'bandas_tx', label: 'Nº de bandas', type: 'num', min: 1, max: 10, step: 1, default: '', show: function (v) { return inc(v.tx, 'banda'); } },
      { id: 'apc_w', label: 'Potencia APC', type: 'num', unit: 'W', min: 10, max: 100, step: 5, default: '', show: function (v) { return inc(v.tx, 'apc'); } },
      { id: 'tx_res', label: 'Resultado', type: 'chips', default: cfg.res || '', options: RES, show: function (v) { return hs(v.tx); } },
    ];
  }
  function txParts(v, h) {
    var tx = arr(v.tx), p = [];
    if (inc(tx, 'adrenalina')) p.push(h.join('inyección perilesional de', hs(v.adr_ml) ? n2(h, v.adr_ml) + ' ml de' : '', 'adrenalina', hs(v.adr_dil) ? 'diluida ' + v.adr_dil : ''));
    if (inc(tx, 'bipolar')) p.push('termocoagulación con sonda bipolar');
    if (inc(tx, 'coagrasp')) p.push('coagulación con pinza Coagrasper (soft coagulation)');
    if (inc(tx, 'clips')) p.push(hs(v.clips_n) ? 'colocación de ' + n2(h, v.clips_n) + (Number(v.clips_n) === 1 ? ' hemoclip' : ' hemoclips') : 'colocación de hemoclips');
    if (inc(tx, 'otsc')) p.push('colocación de clip sobre el endoscopio (OTSC)');
    if (inc(tx, 'banda')) p.push(hs(v.bandas_tx) && Number(v.bandas_tx) > 1 ? 'ligadura elástica con ' + n2(h, v.bandas_tx) + ' bandas' : 'ligadura elástica con banda');
    if (inc(tx, 'apc')) p.push('coagulación con argón plasma (APC' + (hs(v.apc_w) ? ', ' + n2(h, v.apc_w) + 'W' : '') + ')');
    if (inc(tx, 'polvo')) p.push('aplicación de polvo hemostático (Hemospray)');
    return p;
  }
  function txText(v, h) {
    var p = txParts(v, h);
    if (!p.length) return '';
    var r = { hemostasia: ', logrando hemostasia', parcial: ', con hemostasia parcial', sin_inc: ', sin incidentes',
      persiste: '. Persiste sangrado activo pese a la terapia endoscópica; se sugiere evaluar angiografía con embolización o resolución quirúrgica' }[v.tx_res] || '';
    return h.sent('Se realiza terapia endoscópica mediante ' + h.list(p) + r);
  }
  function txConcl(v, h) {
    var tx = arr(v.tx);
    if (!tx.length) return '';
    var order = ['adrenalina', 'bipolar', 'coagrasp', 'clips', 'otsc', 'banda', 'apc', 'polvo'];
    var names = order.filter(function (k) { return inc(tx, k); }).map(function (k) {
      if (k === 'clips') return hs(v.clips_n) ? n2(h, v.clips_n) + (Number(v.clips_n) === 1 ? ' hemoclip' : ' hemoclips') : 'hemoclips';
      if (k === 'banda' && hs(v.bandas_tx) && Number(v.bandas_tx) > 1) return 'ligadura elástica (' + n2(h, v.bandas_tx) + ' bandas)';
      return TXNAME[k];
    });
    var pre = { hemostasia: 'hemostasia endoscópica con ', parcial: 'hemostasia parcial con ', persiste: 'sangrado persistente pese a terapia con ' }[v.tx_res] || 'terapia endoscópica con ';
    return pre + h.list(names);
  }
  function joinConcl(h, main, tx) { // "DX. TERAPIA"
    main = String(main || '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/,\s*$/, '').trim();
    if (!tx) return main;
    return main ? main + '. ' + h.cap(tx) : h.cap(tx);
  }

  // estado de sangrado genérico (Dieulafoy, Mallory-Weiss, Cameron, divertículo, etc.)
  var EST = [
    o('jet', 'Sangrado en jet', 'Sangrado arterial pulsátil activo'),
    o('napa', 'Sangrado en napa', 'Sangrado activo en napa (oozing)'),
    o('vaso', 'Vaso visible', 'Vaso protruyente no sangrante'),
    o('coagulo', 'Coágulo adherido', 'Coágulo que no se desprende con el lavado'),
    o('sin', 'Sin sangrado', 'Sin sangrado activo ni estigmas de sangrado reciente'),
  ];
  var ESTTXT = { activo: 'con sangrado activo', jet: 'con sangrado activo en jet', napa: 'con sangrado activo en napa', vaso: 'con vaso visible no sangrante', coagulo: 'con coágulo adherido', sin: 'sin sangrado activo ni estigmas de sangrado reciente' };
  var ESTCON = { activo: 'con sangrado activo', jet: 'con sangrado activo', napa: 'con sangrado activo', vaso: 'con vaso visible', coagulo: 'con coágulo adherido', sin: 'sin estigmas de sangrado' };

  // indicaciones al alta activas con control automático: las recomendaciones de control van al pie (no en el cuerpo)
  function altaCtrl(ctx) {
    var a = ctx && ctx.sections && ctx.sections.alta;
    if (!a || !a.on) return false;
    var v = a.v || {}, ind = Array.isArray(v.ind) ? v.ind : ['control'];
    return ind.indexOf('control') >= 0 && (!hs(v.control) || v.control === 'auto');
  }
  function lowRisk(v) { return /^(IIc|III)$/.test(v.forrest || ''); }
  // ¿el informe ya cuenta una terapia en otra parte (una nota, otro hallazgo)? Entonces la conclusión no dice «sin terapia» (v1.2.80)
  function otraTx(ctx) {
    var S = (ctx && ctx.sections) || {}, re = /adrenalin|epinefrin|clip|arg[oó]n|\bapc\b|hemospray|polvo hemost|coagulaci|coagrasp|termocoag|electrocoag|gold probe|ligadura|\bbandas?\b|cianoacril|ovesco|terapia (?:dual|combinada|endosc)|hemostasia|etanolamina|esclero/i;
    return EDA_SECS.some(function (k) { var s = S[k] || {}; return re.test(String(s.note || '').replace(/\b(?:sin|no)\b[^.,;]*/gi, ' ')) || (s.findings || []).some(function (f) { return /^tx_(?:apc|clip|ovesco|hemo|adren|ligad|esclero|coag|polvo|ciano)/.test(f.fid) || re.test(String((f.v || {}).nota || '')); }); });
  }
  function ulcV(v) { return lowRisk(v) ? Object.assign({}, v, { tx: [] }) : v; }
  var G = 'Hemorragia digestiva';
  var GV = 'Várices e hipertensión portal';
  var EDA = ['estomago', 'duodeno', 'esofago'];
  var EDA_SECS = ['esofago', 'estomago', 'piloro', 'duodeno', 'eda_proc'];
  // hallazgos presentes en las secciones de EDA (ctx.sections viene del motor; en el harness puede faltar)
  function edaFinds(ctx) {
    var S = ctx && ctx.sections, out = [];
    if (!S) return out;
    EDA_SECS.forEach(function (k) { ((S[k] && S[k].findings) || []).forEach(function (f) { if (f && f.fid) out.push({ fid: f.fid, v: f.v || {}, sec: k }); }); });
    return out;
  }
  function indicHDA(ctx) {
    var hd = (ctx && ctx.header) || (ctx && ctx.values && ctx.values.eda_datos) || {};
    return inc(arr(hd.indicacion), 'HDA');
  }
  // ¿hay estigmas de sangrado (activo o reciente) en algún hallazgo de EDA?
  function stigma(f) {
    var v = f.v || {};
    switch (f.fid) {
      case 'hem_sangrado': return true;
      case 'hem_ulcera': case 'est_ulcera_marginal': case 'eso_ulcera': return /^(Ia|Ib|IIa|IIb)$/.test(v.forrest || '');
      case 'hem_dieulafoy': case 'hem_dieulafoy_eso': return true;
      case 'hem_mallory': return /^(jet|napa|vaso|coagulo)$/.test(v.estado || '');
      case 'hem_varices_eso': case 'hem_varices_gas': return hs(v.sangrado) && v.sangrado !== 'no';
      case 'hem_gave': case 'hem_angiectasia': case 'hem_cameron': case 'hem_pospolipectomia': return hs(v.sangrado) && v.sangrado !== 'no';
      default: return false;
    }
  }
  // contexto hemorrágico de una úlcera: indicación HDA, restos/estigmas de sangrado en el examen, o la propia úlcera con estigma
  function hemCtx(v, ctx) {
    if (v.hda === 'si') return true;
    if (v.hda === 'no') return !lowRisk(v);
    if (hs(v.forrest) && v.forrest !== 'III') return true; // Ia-IIc: estigma de sangrado (activo o reciente)
    if (indicHDA(ctx)) return true;
    return edaFinds(ctx).some(stigma);
  }

  // =====================================================================
  // 1) Úlcera con Forrest
  // =====================================================================
  var FORREST = [
    o('Ia', 'Ia', 'Sangrado activo arterial en jet. Alto riesgo: resangrado sin terapia ~90-100%'),
    o('Ib', 'Ib', 'Sangrado activo en napa (oozing). Alto riesgo: resangrado sin terapia ~10-30%'),
    o('IIa', 'IIa', 'Vaso visible no sangrante. Alto riesgo: resangrado sin terapia ~40-50%'),
    o('IIb', 'IIb', 'Coágulo adherido (resiste lavado). Riesgo intermedio-alto: resangrado ~20-30%; considerar remoción del coágulo'),
    o('IIc', 'IIc', 'Mancha pigmentada plana (hematina). Bajo riesgo: resangrado ~7-10%; no requiere terapia'),
    o('III', 'III', 'Base limpia con fibrina. Bajo riesgo: resangrado ~3-5%; no requiere terapia'),
  ];
  var SAKITA = [
    o('A1', 'A1', 'Activa: bordes edematosos y elevados, base cubierta por fibrina gruesa, sin epitelio regenerativo'),
    o('A2', 'A2', 'Activa: menor edema, bordes nítidos, fibrina blanca limpia, halo rojo de epitelio regenerativo incipiente'),
    o('H1', 'H1', 'En cicatrización: úlcera que se reduce, fibrina delgada, epitelio regenerativo y convergencia de pliegues'),
    o('H2', 'H2', 'En cicatrización: úlcera casi cubierta por epitelio regenerativo, base residual pequeña'),
    o('S1', 'S1', 'Cicatriz roja: epitelio regenerativo eritematoso, sin fibrina'),
    o('S2', 'S2', 'Cicatriz blanca: epitelio maduro, del color de la mucosa vecina'),
  ];
  var SAKTXT = {
    A1: 'en etapa activa (Sakita-Miwa A1), de bordes edematosos y base cubierta por fibrina gruesa',
    A2: 'en etapa activa (Sakita-Miwa A2), de bordes nítidos con halo de epitelio regenerativo y base de fibrina limpia',
    H1: 'en etapa de cicatrización (Sakita-Miwa H1), con fibrina delgada, epitelio regenerativo y convergencia de pliegues',
    H2: 'en etapa de cicatrización avanzada (Sakita-Miwa H2), casi completamente cubierta por epitelio regenerativo',
    S1: 'en etapa de cicatriz roja (Sakita-Miwa S1), sin fibrina',
    S2: 'en etapa de cicatriz blanca (Sakita-Miwa S2)',
  };
  var FTXT = {
    Ia: 'con sangrado activo en jet (Forrest Ia)', Ib: 'con sangrado activo en napa (Forrest Ib)',
    IIa: 'con vaso visible no sangrante en su base (Forrest IIa)', IIb: 'con coágulo adherido que no se desprende con el lavado (Forrest IIb)',
    IIc: 'con mancha pigmentada plana en su base (Forrest IIc)', III: 'de base limpia cubierta por fibrina (Forrest III)',
  };
  hallazgo({
    id: 'hem_ulcera', label: 'Úlcera péptica (Forrest / Sakita-Miwa ± hemostasia)', group: G, where: EDA,
    warn: warnAdr(function (v) { return ['Ia', 'Ib', 'IIa'].indexOf(v.forrest) >= 0; }),
    keywords: 'ulcera peptica gastrica duodenal forrest sakita miwa sakita-miwa cicatriz cicatrizacion control de ulcera ulcera en control hemorragia hda sangrado vaso visible coagulo aine estres marginal anastomotica bulbo',
    fields: [
      { id: 'forrest', label: 'Forrest', type: 'chips', options: FORREST, default: 'III' },
      { id: 'hda', label: 'Contexto hemorrágico', type: 'chips', default: 'auto', options: [
        o('auto', 'Automático', 'Hemorrágico si la indicación es HDA, si hay restos hemáticos/estigmas en el examen o Forrest Ia-IIb. Sin contexto hemorrágico, la úlcera gástrica se describe sin Forrest y se sugiere control con biopsias'),
        o('si', 'HDA', 'Úlcera en contexto de hemorragia digestiva: se informa Forrest y riesgo de resangrado'),
        o('no', 'Sin HDA', 'Úlcera sin sangrado (dispepsia, control, hallazgo): la úlcera gástrica se informa con Sakita-Miwa y control endoscópico')] },
      { id: 'sakita', label: 'Estadio Sakita-Miwa', type: 'chips', default: '', show: function (v) { return lowRisk(v); }, options: SAKITA },
      { id: 'coag', label: 'Remoción del coágulo', type: 'chips', default: '', show: function (v) { return v.forrest === 'IIb'; },
        options: [o('vaso', 'Removido: vaso visible'), o('activo', 'Removido: sangrado activo'), o('plano', 'Removido: base plana'), o('no', 'No removido')] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'bulbo cara anterior', defaultIn: { estomago: 'antro' }, show: function (v) { return v.etiol !== 'marginal'; }, hint: 'En duodeno parte marcada la cara anterior del bulbo; en estómago, el antro (localizaciones más frecuentes)' },
    ].concat(paredFields('Cara / pared', function (v) { return v.etiol !== 'marginal' && !/^bulbo cara/.test(v.loc || ''); }).map(function (f) { return f.id === 'pared_g' ? Object.assign({}, f, { defaultIn: { estomago: 'curvatura menor' } }) : f; }), [
      { id: 'size', label: 'Tamaño', type: 'size' },
      { id: 'numero', label: 'Número', type: 'chips', default: 'unica', options: [o('unica', 'Única'), o('2', '2'), o('3', '3'), o('multiples', 'Múltiples')] },
      { id: 'prof', label: 'Profundidad', type: 'chips', default: '', options: [
        o('superficial', 'Superficial', 'Pérdida de sustancia poco profunda'), o('profunda', 'Profunda'),
        o('excavada', 'Excavada', 'Cráter profundo; mayor riesgo de resangrado y perforación')] },
      { id: 'bordes', label: 'Bordes', type: 'chips', default: 'regulares', options: [
        o('regulares', 'Regulares', 'Aspecto benigno'),
        o('irregulares', 'Irregulares', 'En úlcera gástrica: sospecha de malignidad, biopsiar'),
        o('sobreelevados', 'Sobreelevados', 'Bordes elevados/nodulares: sospecha de malignidad, biopsiar')] },
      { id: 'etiol', label: 'Contexto', type: 'chips', default: 'peptica', options: [
        o('peptica', 'Péptica'), o('aine', 'Por AINE'), o('estres', 'De estrés', 'Paciente crítico; habitualmente múltiples, en fondo y cuerpo'),
        o('marginal', 'Marginal', 'Úlcera anastomótica (post gastrectomía / bypass): la ubicación pasa a ser la anastomosis')] },
      { id: 'bx', label: 'Biopsias de bordes', type: 'bool', default: false },
    ].concat(txFields({ def: [], res: '' }).map(function (f) {
      // Forrest IIc/III: bajo riesgo, sin terapia (los campos se ocultan y se ignoran)
      var sh = f.show; f = Object.assign({}, f);
      f.show = function (v) { return !lowRisk(v) && (!sh || sh(v)); };
      return f;
    }))),
    text: function (v, h, ctx) {
      v = ulcV(v);
      var noHem = !hemCtx(v, ctx), gNoHem = noHem && !v._fd && ctx && ctx.section === 'estomago';
      var plural = hs(v.numero) && v.numero !== 'unica';
      // Sakita-Miwa S1/S2: cicatriz (roja/blanca), sin Forrest ni fibrina
      var scar = lowRisk(v) && (v.sakita === 'S1' || v.sakita === 'S2');
      var noun = { unica: 'una úlcera', '2': 'dos úlceras', '3': 'tres úlceras', multiples: 'múltiples úlceras' }[v.numero] || 'una úlcera';
      if (scar) {
        var col = v.sakita === 'S1' ? (plural ? 'rojas' : 'roja') : (plural ? 'blancas' : 'blanca');
        noun = ({ unica: 'una cicatriz', '2': 'dos cicatrices', '3': 'tres cicatrices', multiples: 'múltiples cicatrices' }[v.numero] || 'una cicatriz') + ' ' + col + ' de úlcera (Sakita-Miwa ' + v.sakita + ')';
      }
      if (v.etiol === 'marginal') noun += plural ? ' marginales' : ' marginal';
      var size = hs(v.size) ? (plural ? 'la mayor de ' : 'de ') + h.mm(v.size) : '';
      var prof = hs(v.prof) ? (plural ? v.prof + 's' : v.prof) : '';
      var rest = [plural ? size : '', prof].filter(hs);
      var head = h.join(noun, plural ? '' : size);
      if (!plural && !hs(size) && hs(prof)) { head = h.join(head, prof); rest = []; }
      var bord = hs(v.bordes) && !scar ? 'de bordes ' + v.bordes : '';
      if (scar) rest = rest.filter(function (x) { return x !== prof; });
      if (scar && !plural && !hs(size)) head = noun;
      var desc = scar ? cl([rest.length ? head : head, rest.join(', ')]) : cl([
        rest.length ? head : h.join(head, bord),
        rest.join(', '),
        rest.length ? bord : '',
        gNoHem ? (SAKTXT[v.sakita] || { III: 'de base limpia cubierta por fibrina', IIc: 'con mancha pigmentada plana en su base' }[v.forrest] || '')
          : (FTXT[v.forrest] || '') + (SAKTXT[v.sakita] && lowRisk(v) ? ', en estadio Sakita-Miwa ' + v.sakita : ''),
      ]);
      var risk = /^(Ia|Ib|IIa)$/.test(v.forrest) ? ', hallazgo de alto riesgo de resangrado' : '';
      var et = { aine: ', en probable relación con uso de AINE', estres: ', compatible' + (plural ? 's con úlceras' : ' con úlcera') + ' de estrés' }[v.etiol] || '';
      var s1 = h.sent(enDonde(v, 'se observa', plural, ctx) + ' ' + desc + risk + et);
      var s2 = '';
      if (v.forrest === 'IIb' && hs(v.coag)) {
        s2 = v.coag === 'no' ? h.sent('No se remueve el coágulo adherido')
          : h.sent('Se remueve el coágulo adherido mediante irrigación dirigida y asa fría, ' +
            { vaso: 'evidenciando vaso visible subyacente', activo: 'desencadenando sangrado activo', plano: 'evidenciando base con pigmento plano, sin vaso visible' }[v.coag]);
      }
      var s3 = txText(v, h);
      if (!s3 && lowRisk(v) && !noHem && !scar) s3 = h.sent('Bajo riesgo de resangrado, sin indicación de terapia endoscópica');
      var s4 = '', s5 = '';
      var sosp = ctx.section === 'estomago' && (v.bordes === 'irregulares' || v.bordes === 'sobreelevados');
      var cicatriz = v.sakita === 'S1' || v.sakita === 'S2';
      if (v.bx) s4 = h.sent(scar ? (plural ? 'Se toman biopsias de las cicatrices' : 'Se toman biopsias de la cicatriz') : (plural ? 'Se toman biopsias de los bordes de las úlceras' : 'Se toman biopsias de los bordes de la úlcera'));
      else if (sosp && !noHem) s4 = h.sent('Dado el aspecto de sus bordes, se sugiere toma de biopsias, idealmente en control endoscópico una vez resuelto el episodio hemorrágico');
      else if (sosp) s4 = h.sent('Dado el aspecto de sus bordes, se sugiere toma de biopsias múltiples de los bordes');
      // el control en 8 a 12 semanas va en las indicaciones al alta cuando están activas (evita duplicarlo)
      if (gNoHem && !cicatriz && !altaCtrl(ctx)) s5 = h.sent(v.bx || sosp ? 'Se sugiere control endoscópico con biopsias en 8 a 12 semanas para documentar cicatrización'
        : 'Se sugiere control endoscópico en 8 a 12 semanas, con biopsias de los bordes o de la cicatriz, para documentar cicatrización');
      return h.join(s1, s2, s3, s4, s5);
    },
    concl: function (v, h, ctx) {
      v = ulcV(v);
      var plural = hs(v.numero) && v.numero !== 'unica';
      var adj = v.etiol === 'marginal' ? (plural ? 'marginales' : 'marginal') : organAdj(ctx.section, plural);
      var scar = lowRisk(v) && (v.sakita === 'S1' || v.sakita === 'S2');
      var head = plural ? ({ '2': 'dos úlceras', '3': 'tres úlceras', multiples: 'úlceras' }[v.numero] + ' ' + adj + (v.numero === 'multiples' ? ' múltiples' : '')) : 'úlcera ' + adj;
      if (scar) { var cc = v.sakita === 'S1' ? 'roja' : 'blanca'; head = plural ? ({ '2': 'dos cicatrices ' + cc + 's', '3': 'tres cicatrices ' + cc + 's', multiples: 'múltiples cicatrices ' + cc + 's' }[v.numero]) + ' de úlceras ' + adj : 'cicatriz ' + cc + ' de úlcera ' + adj; }
      var et = { aine: plural ? 'asociadas a AINE' : 'asociada a AINE', estres: 'de estrés' }[v.etiol] || '';
      var size = hs(v.size) ? (plural ? ', la mayor de ' : 'de ') + h.mm(v.size) + (plural ? ',' : '') : '';
      var d = sinArt(donde(v, ctx));
      if (/^duodenal/.test(adj)) d = d.replace(/ del bulbo duodenal$/, ' del bulbo').replace(/ porción duodenal$/, ' porción');
      var gNoHem = !hemCtx(v, ctx) && !v._fd && ctx && ctx.section === 'estomago';
      var sak = hs(v.sakita) && lowRisk(v) ? 'Sakita-Miwa ' + v.sakita : '';
      var f = gNoHem || scar ? sak : (hs(v.forrest) ? 'Forrest ' + v.forrest + (sak ? ', ' + sak : '') : sak);
      // úlcera gástrica de bordes irregulares/sobreelevados (sospecha de malignidad): se consigna en la conclusión
      if (!scar && ctx && ctx.section === 'estomago' && (v.bordes === 'irregulares' || v.bordes === 'sobreelevados')) f = (f ? f + ', ' : '') + 'de bordes ' + v.bordes;
      if (v.forrest === 'IIb' && v.coag && v.coag !== 'no') f += { vaso: ' (vaso visible tras remoción del coágulo)', activo: ' (sangrado activo tras remoción del coágulo)', plano: ' (base plana tras remoción del coágulo)' }[v.coag];
      var main = h.join(head, et, size, d ? 'en ' + d : '') + (f ? ', ' + f : '');
      // estigma de alto riesgo sin terapia marcada: se dice (así se nota si faltó registrarla)
      if (!gNoHem && /^(Ia|Ib|IIa)$/.test(v.forrest) && !arr(v.tx).length && v.tx !== null && !otraTx(ctx)) main += ', sin terapia endoscópica';
      return joinConcl(h, main, txConcl(v, h));
    },
    biopsy: function (v, h, ctx) {
      var d = donde(v, ctx), pl = hs(v.numero) && v.numero !== 'unica';
      if (lowRisk(v) && (v.sakita === 'S1' || v.sakita === 'S2')) return (pl ? 'cicatrices de úlceras ' : 'cicatriz de úlcera ') + organAdj(ctx.section, pl) + (d ? ' ' + de(d) : '');
      // úlcera gástrica: ≥ 4 biopsias de bordes para descartar neoplasia (splitLabel toma el n.º)
      return (pl ? 'Bordes de úlceras ' : 'Bordes de úlcera ') + (v.etiol === 'marginal' ? (pl ? 'marginales' : 'marginal') : organAdj(ctx.section, pl)) + (d ? ' ' + de(d) : '') + (ctx.section === 'estomago' ? ' (4 muestras)' : '');
    },
  });

  // =====================================================================
  // 2) Sangrado / contenido hemático sin causa evidente (EDA) — primer click
  // =====================================================================
  // Si otro hallazgo del examen ya describe una fuente posible, se omite "no se identifica fuente"
  var SRC_EDA = ['hem_ulcera', 'hem_dieulafoy', 'hem_dieulafoy_eso', 'hem_mallory', 'hem_gave', 'hem_angiectasia', 'hem_varices_eso', 'hem_varices_gas', 'hem_cameron', 'hem_pospolipectomia'];
  function otraFuenteEda(ctx) {
    return ['esofago', 'estomago', 'piloro', 'duodeno'].some(function (k) {
      var ss = ctx && ctx.sections && ctx.sections[k];
      return !!ss && (ss.findings || []).some(function (fi) { return fi && SRC_EDA.indexOf(fi.fid) >= 0; });
    });
  }
  hallazgo({
    id: 'hem_sangrado', label: 'Sangrado / restos hemáticos', group: G, where: EDA,
    keywords: 'sangre hematico coagulos borra de cafe hematina contenido lavado hemorragia hda melena hematemesis',
    fields: [
      { id: 'tipo', label: 'Contenido', type: 'multi', default: ['restos hemáticos'], options: [
        o('sangre fresca', 'Sangre fresca', 'Sangre roja: sugiere sangrado activo o reciente'),
        o('coágulos', 'Coágulos'), o('contenido en borra de café', 'Borra de café', 'Hematina: sangrado no reciente'),
        o('restos hemáticos', 'Restos hemáticos')] },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'moderada', options: [o('escasa', 'Escasa'), o('moderada', 'Moderada'), o('abundante', 'Abundante')] },
      { id: 'locs', label: 'Ubicación', type: 'locs' },
      { id: 'activo', label: 'Sangrado activo', type: 'bool', default: false, hint: 'Sangrado activo de origen no identificado' },
      { id: 'lavado', label: 'Lavado', type: 'chips', default: 'adecuada', options: [
        o('adecuada', 'Lavado: visión adecuada', 'Se logra visualizar la mucosa'),
        o('parcial', 'Lavado: visión parcial', 'Visualización parcial de la mucosa'),
        o('limitada', 'Visión limitada', 'El contenido impide evaluar la mucosa'),
        o('no', 'Sin lavado')] },
      { id: 'fuente', label: 'Fuente', type: 'chips', default: 'no', options: [
        o('no', 'Sin fuente identificable'), o('otra', 'Fuente descrita aparte', 'La causa se describe en otro hallazgo; omite la frase de fuente')] },
      { id: 'sug', label: 'Sugerencia', type: 'chips', default: '', options: [
        o('second', 'Repetir EDA', 'Second look precoz, con eritromicina previa'),
        o('colono', 'Colonoscopia'), o('capsula', 'Estudio de intestino delgado', 'Cápsula endoscópica / enteroscopia'),
        o('angio', 'AngioTC')] },
    ],
    text: function (v, h, ctx) {
      var t = arr(v.tipo);
      var l = arr(v.locs);
      var cont = t.length ? (hs(v.cant) ? v.cant + ' cantidad de ' : '') + h.list(t) : (hs(v.cant) ? 'contenido hemático en ' + v.cant + ' cantidad' : 'contenido hemático');
      var s1 = h.sent((l.length ? 'En ' + artList(h, l) + ' se ' : 'Se ') + (t.length && !hs(v.cant) && (t.length > 1 || /s$/.test(t[0])) ? 'observan ' : 'observa ') + cont + (v.activo ? ', con sangrado activo' : ''));
      var s2 = ({
        adecuada: h.sent('Se realiza lavado y aspiración, logrando visualización adecuada de la mucosa'),
        parcial: h.sent('Se realiza lavado y aspiración, logrando visualización parcial de la mucosa'),
        limitada: h.sent('Pese al lavado, el contenido hemático limita significativamente la evaluación de la mucosa'),
      }[v.lavado] || '');
      var otraFuente = otraFuenteEda(ctx);
      var s3 = v.fuente === 'no' && !otraFuente ? h.sent(v.lavado === 'limitada' ? 'No se logra identificar fuente de sangrado' : 'No se identifica fuente de sangrado en el segmento explorado') : '';
      var s4 = { second: 'Se sugiere repetir endoscopia precoz (second look), con eritromicina previa', colono: 'Se sugiere complementar estudio con colonoscopia',
        capsula: 'Se sugiere estudio de intestino delgado (cápsula endoscópica o enteroscopia)', angio: 'Se sugiere complementar estudio con angioTC' }[v.sug] || '';
      return h.join(s1, s2, s3, h.sent(s4));
    },
    concl: function (v, h, ctx) {
      var t = arr(v.tipo);
      var sec = ctx.sectionTitle ? h.lc(ctx.sectionTitle) : '';
      var base = (v.activo ? 'sangrado activo' : (t.length === 1 && t[0] === 'contenido en borra de café' ? 'contenido en borra de café' : 'restos hemáticos')) + (sec ? ' en ' + sec : '');
      var tail = (v.lavado === 'limitada' ? ', con visión limitada de la mucosa' : '') + (v.fuente === 'no' && !otraFuenteEda(ctx) ? (v.lavado === 'limitada' ? ', sin fuente identificable' : ' sin fuente de sangrado identificable') : '');
      return base + tail;
    },
  });

  // =====================================================================
  // 3) Lesión de Dieulafoy
  // =====================================================================
  // Una definición por grupo de secciones: las caras/paredes dependen del órgano
  var DIEU = {
    gd: { id: 'hem_dieulafoy', where: ['estomago', 'duodeno'], pared: PARED, loc: 'tercio superior del cuerpo' },
    eso: { id: 'hem_dieulafoy_eso', where: ['esofago'], pared: [o('pared anterior'), o('pared posterior'), o('pared lateral derecha'), o('pared lateral izquierda')], loc: '' },
    low: { id: 'hem_dieulafoy_col', where: ['colon', 'recto', 'ileon'], pared: [o('pared anterior'), o('pared posterior'), o('pared lateral')], loc: '' },
  };
  function mkDieu(k) {
    var K = DIEU[k];
    return {
    id: K.id, label: 'Lesión de Dieulafoy', group: G, where: K.where,
    warn: warnAdr(function () { return true; }),
    keywords: 'dieulafoy vaso protruyente arteria calibre persistente sangrado',
    fields: [
      { id: 'estado', label: 'Estado', type: 'chips', options: EST.filter(function (e) { return e.v !== 'sin'; }), default: 'jet' },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: K.loc, hint: k === 'gd' ? 'En estómago parte marcado el cuerpo alto (localización más frecuente, curvatura menor a <6 cm de la UEG)' : undefined },
    ].concat(k === 'gd' ? paredFields('Cara / pared') : [{ id: 'pared', label: 'Pared', type: 'chips', options: K.pared, default: '' }], [
      { id: 'tatuaje', label: 'Tatuaje (marcaje)', type: 'bool', default: false, hint: 'Marcaje con tinta para localización ante resangrado o cirugía' },
    ].concat(txFields({ def: [], res: '', opts: ['adrenalina', 'clips', 'banda', 'bipolar', 'coagrasp', 'otsc', 'apc', 'polvo'] }))),
    text: function (v, h, ctx) {
      var e = ESTTXT[v.estado] || '';
      var s1 = h.sent(enDonde(v, 'se identifica', false, ctx) + ' un vaso protruyente sobre mucosa de aspecto normal, sin úlcera subyacente' + (e ? ', ' + e : '') + ', compatible con lesión de Dieulafoy');
      return h.join(s1, txText(v, h), v.tatuaje ? h.sent('Se marca el sitio con tatuaje endoscópico para su eventual localización') : '');
    },
    concl: function (v, h, ctx) {
      var d = sinArt(donde(v, ctx));
      return joinConcl(h, h.join('lesión de Dieulafoy', d ? 'en ' + d : '') + (ESTCON[v.estado] ? ', ' + ESTCON[v.estado] : ''), txConcl(v, h));
    },
    };
  }
  ['gd', 'eso', 'low'].forEach(function (k) { hallazgo(mkDieu(k)); });

  // =====================================================================
  // 4) Síndrome de Mallory-Weiss
  // =====================================================================
  hallazgo({
    id: 'hem_mallory', label: 'Mallory-Weiss', group: G, where: ['esofago', 'estomago'],
    keywords: 'mallory weiss desgarro laceracion union esofagogastrica vomitos',
    fields: [
      { id: 'estado', label: 'Estado', type: 'chips', default: 'fibrina', options: [
        o('jet', 'Sangrado en jet'), o('napa', 'Sangrado en napa'), o('vaso', 'Vaso visible'), o('coagulo', 'Coágulo adherido'),
        o('fibrina', 'Cubierto de fibrina', 'Sin sangrado activo; la mayoría cede espontáneamente')] },
      { id: 'loc', label: 'Ubicación', type: 'chips', default: 'unión esofagogástrica', options: [
        o('unión esofagogástrica', 'UEG'), o('vertiente gástrica de la unión esofagogástrica', 'Vertiente gástrica'),
        o('vertiente esofágica de la unión esofagogástrica', 'Vertiente esofágica')] },
      { id: 'pared', label: 'Pared', type: 'chips', default: 'curvatura menor', options: [o('curvatura menor', 'Curvatura menor', 'Localización más frecuente (pared lateral derecha)'), o('curvatura mayor'), o('pared anterior'), o('pared posterior')] },
      { id: 'numero', label: 'Número', type: 'chips', default: 'unico', options: [o('unico', 'Único'), o('2', '2'), o('multiples', 'Múltiples')] },
      { id: 'size', label: 'Longitud', type: 'size' },
    ].concat(txFields({ def: [], res: '', opts: ['clips', 'adrenalina', 'banda', 'bipolar', 'polvo'] })),
    text: function (v, h) {
      var plural = hs(v.numero) && v.numero !== 'unico';
      var noun = { unico: 'un desgarro mucoso longitudinal', '2': 'dos desgarros mucosos longitudinales', multiples: 'múltiples desgarros mucosos longitudinales' }[v.numero] || 'un desgarro mucoso longitudinal';
      var size = hs(v.size) ? (plural ? ', el mayor de ' : ' de ') + h.mm(v.size) : '';
      var e = { jet: 'con sangrado activo en jet', napa: 'con sangrado activo en napa', vaso: 'con vaso visible no sangrante', coagulo: 'con coágulo adherido', fibrina: 'cubierto' + (plural ? 's' : '') + ' por fibrina, sin sangrado activo' }[v.estado] || '';
      var where = hs(v.loc) ? 'En la ' + v.loc + (hs(v.pared) ? ', en ' + art(v.pared) + ',' : '') + ' se observa' + (plural ? 'n' : '') : 'Se observa' + (plural ? 'n' : '');
      var s1 = h.sent(where + ' ' + noun + size + (e ? ', ' + e : '') + ', compatible' + (plural ? 's' : '') + ' con síndrome de Mallory-Weiss');
      return h.join(s1, txText(v, h));
    },
    concl: function (v, h) {
      var plural = hs(v.numero) && v.numero !== 'unico';
      var e = { jet: 'con sangrado activo', napa: 'con sangrado activo', vaso: 'con vaso visible', coagulo: 'con coágulo adherido', fibrina: 'sin sangrado activo' }[v.estado] || '';
      var main = h.join(plural ? 'desgarros de Mallory-Weiss' : 'desgarro de Mallory-Weiss', hs(v.size) ? (plural ? 'hasta ' : 'de ') + h.mm(v.size) : '', hs(v.loc) ? 'en la ' + v.loc : '') + (e ? ', ' + e : '');
      return joinConcl(h, main, txConcl(v, h));
    },
  });

  // =====================================================================
  // 5) GAVE
  // =====================================================================
  hallazgo({
    id: 'hem_gave', label: 'GAVE (ectasia vascular antral)', group: G, where: ['estomago'],
    keywords: 'gave watermelon sandia ectasia vascular antral panal de abeja apc anemia',
    fields: [
      { id: 'patron', label: 'Patrón', type: 'chips', default: 'estriado', options: [
        o('estriado', 'Estriado (sandía)', 'Bandas rojas longitudinales que convergen al píloro (watermelon stomach); típico en mujeres mayores, autoinmunidad'),
        o('difuso', 'Difuso (panal de abeja)', 'Máculas rojas difusas en antro (honeycomb); más asociado a cirrosis'),
        o('nodular', 'Nodular', 'Variante con nódulos eritematosos; puede requerir ligadura o RFA')] },
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'antro', options: [o('antro'), o('antro y cuerpo distal', 'Antro y cuerpo distal')] },
      { id: 'sangrado', label: 'Sangrado', type: 'chips', default: 'no', options: [
        o('no', 'Sin sangrado activo'), o('napa', 'Sangrado en napa'), o('estigmas', 'Estigmas', 'Hematina / restos hemáticos sobre las lesiones')] },
      { id: 'sesion', label: 'Sesión de APC nº', type: 'num', min: 1, max: 20, step: 1, default: '' },
    ].concat(txFields({ def: [], res: '', opts: ['apc', 'banda', 'polvo', 'bipolar'] })),
    text: function (v, h) {
      var pat = {
        estriado: 'múltiples ectasias vasculares rojas dispuestas en bandas longitudinales que convergen hacia el píloro, patrón estriado («estómago en sandía»)',
        difuso: 'múltiples máculas vasculares rojas de distribución difusa, patrón en panal de abeja',
        nodular: 'lesiones vasculares eritematosas de aspecto nodular',
      }[v.patron] || 'múltiples ectasias vasculares';
      var sg = { no: 'sin sangrado activo', napa: 'con sangrado activo en napa', estigmas: 'con estigmas de sangrado reciente' }[v.sangrado] || '';
      var s1 = h.sent((hs(v.ext) ? 'En ' + artList(h, String(v.ext).split(' y ')) + ' se observan ' : 'Se observan ') + pat + (sg ? ', ' + sg : '') + ', compatible con ectasia vascular antral gástrica (GAVE)');
      var s2 = txText(v, h);
      if (s2 && hs(v.sesion)) s2 = s2.replace(/\.$/, '') + ' (sesión nº ' + n2(h, v.sesion) + ').';
      return h.join(s1, s2);
    },
    concl: function (v, h) {
      var main = 'ectasia vascular antral gástrica (GAVE)' + (hs(v.patron) ? ', patrón ' + { estriado: 'estriado', difuso: 'difuso', nodular: 'nodular' }[v.patron] : '') + (v.sangrado === 'napa' ? ', con sangrado activo' : v.sangrado === 'estigmas' ? ', con estigmas de sangrado reciente' : '');
      var tx = txConcl(v, h);
      if (tx && hs(v.sesion)) tx += ' (sesión nº ' + n2(h, v.sesion) + ')';
      return joinConcl(h, main, tx);
    },
  });

  // =====================================================================
  // 6) Angiectasias / angiodisplasias
  // =====================================================================
  hallazgo({
    id: 'hem_angiectasia', label: 'Angiectasias', group: G, where: ['estomago', 'duodeno', 'esofago', 'ileon', 'colon', 'recto'],
    keywords: 'angiectasia angiodisplasia malformacion vascular ectasia apc anemia ferropenica yano yamamoto',
    fields: [
      { id: 'numero', label: 'Número', type: 'chips', default: 'unica', options: [o('unica', 'Única'), o('2', '2'), o('3', '3'), o('varias', 'Varias', 'Más de una, sin contar'), o('muchas', 'Múltiples', 'Muchas, sin contar'), o('pocas', '4-10'), o('multiples', '>10')] },
      { id: 'locs', label: 'Ubicación', type: 'locs' },
      { id: 'size', label: 'Tamaño (mayor)', type: 'size' },
      { id: 'sangrado', label: 'Sangrado', type: 'chips', default: 'no', options: [o('no', 'Sin sangrado'), o('napa', 'Sangrado en napa'), o('estigmas', 'Estigmas', 'Coágulo o hematina sobre la lesión')] },
      { id: 'yano', label: 'Yano-Yamamoto', type: 'chips', default: '', options: [
        o('1a', '1a', 'Eritema puntiforme (<1 mm), con o sin sangrado en napa (angiectasia)'),
        o('1b', '1b', 'Eritema en parche (algunos mm), con o sin sangrado en napa (angiectasia)')],
        // 2a/2b (tipo Dieulafoy) y 3 (malformación arteriovenosa) no son angiectasias: usar el hallazgo «Lesión de Dieulafoy»
        hint: 'Solo tipos de angiectasia (1a/1b). Tipos 2a/2b: registrar como lesión de Dieulafoy' },
    ].concat(txFields({ def: [], res: '', opts: ['apc', 'clips', 'adrenalina', 'bipolar', 'polvo'] })),
    text: function (v, h) {
      var plural = hs(v.numero) && v.numero !== 'unica';
      var noun = { unica: 'una angiectasia', '2': 'dos angiectasias', '3': 'tres angiectasias', varias: 'angiectasias', muchas: 'múltiples angiectasias', pocas: 'entre 4 y 10 angiectasias', multiples: 'múltiples angiectasias (más de 10)' }[v.numero] || 'una angiectasia';
      var l = arr(v.locs);
      var size = hs(v.size) ? (plural ? ', la mayor de ' : ' de ') + h.mm(v.size) : '';
      var sg = { no: 'sin sangrado activo', napa: 'con sangrado activo en napa', estigmas: 'con estigmas de sangrado reciente' }[v.sangrado] || '';
      var s1 = h.sent((l.length ? 'En ' + artList(h, l) + ' se observa' + (plural ? 'n ' : ' ') : 'Se observa' + (plural ? 'n ' : ' ')) + noun + size +
        ', de aspecto rojo brillante, plana' + (plural ? 's' : '') + ' y de bordes arboriformes' + (hs(v.yano) ? ' (Yano-Yamamoto ' + v.yano + ')' : '') + (sg ? ', ' + sg : ''));
      return h.join(s1, txText(v, h));
    },
    concl: function (v, h, ctx) {
      var plural = hs(v.numero) && v.numero !== 'unica';
      var cnt = { '2': ' (2)', '3': ' (3)', pocas: ' (4-10)', muchas: ' múltiples', multiples: ' múltiples' }[v.numero] || '';
      var l = arr(v.locs);
      var where = l.length ? ' en ' + h.list(l.map(function (x) { return x.replace(/\s*\([^)]*\)/g, ''); })) : (ctx.sectionTitle ? ' en ' + h.lc(ctx.sectionTitle) : '');
      // con ubicación, la línea dice el órgano ("angiectasias duodenales (3) en segunda porción")
      var ADJ = { esofago: ['esofágica', 'esofágicas'], estomago: ['gástrica', 'gástricas'], duodeno: ['duodenal', 'duodenales'] }[ctx.section];
      var adj = l.length && ADJ && !/es[oó]fag|g[aá]str|duoden|bulbo|est[oó]mago/i.test(where) ? ' ' + ADJ[plural ? 1 : 0] : '';
      var main = (plural ? 'angiectasias' : 'angiectasia') + adj + cnt + where + (hs(v.yano) ? ', Yano-Yamamoto ' + v.yano : '') + (v.sangrado === 'napa' ? ', con sangrado activo' : v.sangrado === 'estigmas' ? ', con estigmas de sangrado reciente' : '');
      return joinConcl(h, main, txConcl(v, h));
    },
  });

  function noErr(v) { return v.estado !== 'erradicadas'; }
  // solo con el informe real (ctx.sections): sin ningún hallazgo de várices esofágicas
  function govSinEso(ctx) {
    if (!(ctx && ctx.sections)) return false;
    var fs = (ctx.sections.esofago && ctx.sections.esofago.findings) || [];
    return !fs.some(function (fi) { return fi && fi.fid === 'hem_varices_eso'; });
  }
  // contexto de hipertensión portal: indicación de várices o várices/GPH ya descritas en el informe
  function portalCtx(ctx) {
    var ind = ((ctx && ctx.values && ctx.values.eda_datos) || {}).indicacion;
    if (Array.isArray(ind) && (ind.indexOf('varices') >= 0 || ind.indexOf('varices_ctrl') >= 0)) return true;
    var S = (ctx && ctx.sections) || {};
    return Object.keys(S).some(function (k) { return ((S[k] && S[k].findings) || []).some(function (fi) { return fi && ['hem_varices_eso', 'hem_varices_gas', 'est_gph'].indexOf(fi.fid) >= 0; }); });
  }
  function sinVarGas(v, ctx) {
    var fs = (ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    return !fs.some(function (fi) { return fi && fi.fid === 'hem_varices_gas'; });
  }
  // signos rojos: "puntos rojos" solo → "con puntos rojos"; con otros → "con signos rojos (…)"
  function rojosTxt(h, r, concl) {
    if (!r.length) return '';
    if (r.length === 1 && r[0] === 'puntos rojos') return 'con puntos rojos';
    return concl ? 'con signos rojos' : 'con signos rojos (' + h.list(r) + ')';
  }
  function varEso(ctx) {
    var fs = (ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || [];
    return fs.some(function (fi) { return fi && fi.fid === 'hem_varices_eso' && (fi.v || {}).estado !== 'erradicadas'; });
  }
  // =====================================================================
  // 7) Várices esofágicas
  // =====================================================================
  hallazgo({
    id: 'hem_varices_eso', label: 'Várices esofágicas', group: GV, where: ['esofago'],
    warn: warnVar('txv'),
    keywords: 'varices esofagicas hipertension portal cirrosis ligadura bandas baveno red wale cherry red estigma tapon fibrina white nipple f1 f2 f3',
    fields: [
      { id: 'estado', label: 'Estado (control post-ligadura)', type: 'chips', default: '', options: [
        o('remanentes', 'Remanentes', 'Várices persistentes tras sesiones previas de ligadura'),
        o('escaras', 'Escaras post-ligadura', 'Úlceras/escaras en sitios de ligadura de la sesión previa'),
        o('erradicadas', 'Erradicadas', 'Sin várices residuales: solo cicatrices de ligaduras previas')], hint: 'Opcional: en sesiones de ligadura programada o control de erradicación' },
      { id: 'sesion', label: 'Sesión de ligadura n°', type: 'num', min: 1, max: 20, step: 1, default: '', hint: 'Número de la sesión actual del programa de erradicación' },
      { id: 'tam', label: 'Tamaño', type: 'chips', default: 'medianas', show: noErr, options: [
        o('pequeñas', 'Pequeñas (F1)', 'F1: rectas, de pequeño calibre, se aplanan con la insuflación (Baveno: <5 mm)'),
        o('medianas', 'Medianas (F2)', 'F2: tortuosas, ocupan menos de 1/3 de la luz (Baveno: grandes, alto riesgo)'),
        o('grandes', 'Grandes (F3)', 'F3: nodulares o en rosario, ocupan más de 1/3 de la luz (Baveno: grandes, alto riesgo)')] },
      { show: noErr, id: 'ext', label: 'Extensión', type: 'chips', default: 'tercio inferior', options: [o('tercio inferior'), o('tercios medio e inferior'), o('los tres tercios')] },
      { show: noErr, id: 'desde_cm', label: 'Desde (cm de ADS)', type: 'num', unit: 'cm', min: 15, max: 45, step: 1, default: '', hint: 'Distancia desde la arcada dentaria superior donde comienzan las várices' },
      { show: noErr, id: 'cordones', label: 'Nº de cordones', type: 'chips', default: '', options: [o('1'), o('2'), o('3'), o('4', '4 o más')] },
      { show: noErr, id: 'rojos', label: 'Signos rojos', type: 'multi', nulo: /roj|red w|\bpr\b/, default: [], key: true, hint: 'Sin marcar = «sin signos rojos»', options: [
        o('puntos rojos', 'Puntos rojos', 'Manchas rojas sobre la várice (término general); el informe dirá «con puntos rojos»'),
        o('red wale', 'Red wale', 'Dilataciones venosas longitudinales rojas sobre la várice'),
        o('cherry red spots', 'Cherry red spots', 'Manchas rojo cereza, de 2-3 mm, sobre la várice'),
        o('manchas hematoquísticas', 'Hematoquísticas', 'Manchas rojas redondeadas y solevantadas, >4 mm, sobre la várice'),
        o('eritema difuso', 'Eritema difuso')] },
      { show: function (v, ctx) { return noErr(v) && sinVarGas(v, ctx); }, id: 'gas', label: 'Várices gástricas (Sarin)', type: 'chips', default: '', key: true,
        spawn: { sec: 'estomago', fid: 'hem_varices_gas', field: 'sarin', label: 'Várices gástricas' },
        hint: 'Atajo: agrega las várices gástricas en Estómago con su tipo de Sarin (ahí se completan tamaño, signos rojos y terapia)', options: [
        o('GOV1', 'GOV1', 'Continuación de las várices esofágicas por la curvatura menor, 2-5 cm bajo la UEG'),
        o('GOV2', 'GOV2', 'Continuación de las várices esofágicas hacia el fondo gástrico'),
        o('IGV1', 'IGV1', 'Aisladas en el fondo gástrico, sin continuidad con las esofágicas'),
        o('IGV2', 'IGV2', 'Aisladas ectópicas en cuerpo, antro o píloro')] },
      { show: noErr, id: 'color', label: 'Color', type: 'chips', default: '', options: [o('blancas', 'Blancas (Cw)'), o('azules', 'Azules (Cb)', 'Várices azules: mayor tensión parietal')] },
      { id: 'sangrado', label: 'Sangrado', type: 'chips', default: 'no', options: [
        o('no', 'Sin sangrado'), o('jet', 'Activo en jet'), o('napa', 'Activo en napa'),
        o('pezon', 'Estigma de sangrado reciente', 'Tapón de fibrina sobre la várice (white nipple sign)'),
        o('coagulo', 'Coágulo adherido')] },
      { show: noErr, id: 'baveno', label: 'Mencionar riesgo de sangrado (Baveno)', type: 'bool', default: false, hint: 'Opcional: agrega «várices de alto riesgo de sangrado (Baveno)» si son medianas/grandes o tienen signos rojos' },
      { id: 'txv', label: 'Terapia', type: 'multi', default: [], wide: true, options: [
        o('ligadura', 'Ligadura elástica', 'Ligadura con bandas desde la UEG en sentido ascendente'),
        o('esclero', 'Escleroterapia'), o('polvo', 'Polvo hemostático', 'Terapia puente'),
        o('protesis', 'Prótesis (SEMS)', 'Prótesis metálica autoexpandible tipo Danis en hemorragia refractaria')] },
      { id: 'bandas', label: 'Nº de bandas', type: 'num', min: 1, max: 12, step: 1, default: '', show: function (v) { return inc(v.txv, 'ligadura'); } },
      { id: 'esc_ag', label: 'Esclerosante', type: 'chips', default: 'polidocanol 1%', options: [o('polidocanol 1%'), o('etanolamina 5%'), o('etanol absoluto')], show: function (v) { return inc(v.txv, 'esclero'); } },
      { id: 'esc_ml', label: 'Volumen esclerosante', type: 'num', unit: 'ml', min: 0, max: 40, step: 0.5, default: '', show: function (v) { return inc(v.txv, 'esclero'); } },
      { id: 'tx_res', label: 'Resultado', type: 'chips', default: 'sin_inc', options: RES, show: function (v) { return hs(v.txv); } },
    ],
    text: function (v, h) {
      var ses = hs(v.sesion) ? ' (sesión n° ' + n2(h, v.sesion) + ')' : '';
      if (v.estado === 'erradicadas') {
        var tx0 = arr(v.txv);
        return h.join(h.sent('No se observan várices esofágicas residuales, con cicatrices de ligaduras previas en el esófago distal, compatible con erradicación' + ses),
          inc(tx0, 'ligadura') ? h.sent('Se realiza ligadura elástica de consolidación' + (hs(v.bandas) ? ' con ' + n2(h, v.bandas) + (Number(v.bandas) === 1 ? ' banda' : ' bandas') : '')) : '');
      }
      var alto = v.tam === 'medianas' || v.tam === 'grandes' || arr(v.rojos).length > 0;
      var tamTxt = { pequeñas: 'pequeñas (F1)', medianas: 'medianas (F2)', grandes: 'grandes (F3)' }[v.tam] || '';
      var cord = hs(v.cordones) ? (v.cordones === '1' ? 'un cordón varicoso' : (v.cordones === '4' && !v._c4 ? '4 o más cordones varicosos' : v.cordones + ' cordones varicosos')) : '';
      var desc = cl([
        h.join('várices esofágicas', v.estado === 'remanentes' ? 'remanentes' : '', tamTxt, v.color === 'blancas' ? 'blancas (Cw)' : (v.color === 'azules' ? 'azules (Cb)' : '')),
        hs(v.ext) ? (v.ext === 'los tres tercios' ? 'que se extienden por los tres tercios' : 'en ' + (v.ext.indexOf('tercios') === 0 ? 'los ' : 'el ') + v.ext) : '',
        hs(v.desde_cm) ? 'a partir de los ' + h.cm(v.desde_cm) + ' de la arcada dentaria' : '',
        cord ? (cord.indexOf('un ') === 0 ? 'de ' + cord : 'de ' + cord) : '',
        arr(v.rojos).length ? rojosTxt(h, arr(v.rojos)) : v.rojos === null ? '' : 'sin signos rojos',
        { jet: 'con sangrado activo en jet', napa: 'con sangrado activo en napa', pezon: 'con estigma de sangrado reciente', coagulo: 'con coágulo adherido' }[v.sangrado] || '',
      ]);
      var s1 = h.sent('Se observan ' + desc);
      var activo = v.sangrado === 'jet' || v.sangrado === 'napa';
      var s2 = alto && !activo && v.baveno ? h.sent('Corresponden a várices de alto riesgo de sangrado (Baveno)') : '';
      var t = arr(v.txv), p = [];
      if (inc(t, 'ligadura')) p.push('ligadura elástica' + (hs(v.bandas) ? ' con ' + n2(h, v.bandas) + (Number(v.bandas) === 1 ? ' banda' : ' bandas') : '') + ' en sentido ascendente desde la unión esofagogástrica');
      if (inc(t, 'esclero')) p.push('escleroterapia con ' + (hs(v.esc_ml) ? n2(h, v.esc_ml) + ' ml de ' : '') + (hs(v.esc_ag) ? v.esc_ag : 'agente esclerosante'));
      if (inc(t, 'polvo')) p.push('aplicación de polvo hemostático (Hemospray)');
      if (inc(t, 'protesis')) p.push('instalación de prótesis metálica autoexpandible esofágica');
      var r = { hemostasia: ', logrando hemostasia', parcial: ', con hemostasia parcial', sin_inc: ', sin incidentes',
        persiste: '. Persiste sangrado activo pese a la terapia endoscópica; se sugiere evaluar TIPS de rescate' }[v.tx_res] || '';
      if (activo && v.tx_res === 'sin_inc') r = ''; // con sangrado activo "sin incidentes" no aplica: elegir hemostasia lograda/parcial
      var esc = v.estado === 'escaras' ? h.sent('Se observan escaras post-ligadura de la sesión previa en el esófago distal, de fondo limpio') : '';
      var s3 = p.length ? h.sent('Se realiza ' + h.list(p) + ses + r) : (ses ? h.sent('Control de programa de ligadura' + ses) : '');
      return h.join(s1, esc, s2, s3);
    },
    concl: function (v, h) {
      var sesC = hs(v.sesion) ? 'sesión n° ' + n2(h, v.sesion) : '';
      if (v.estado === 'erradicadas') return joinConcl(h, 'Várices esofágicas erradicadas' + (sesC && arr(v.txv).indexOf('ligadura') < 0 ? ' (control post-ligadura, ' + sesC + ')' : ''), arr(v.txv).indexOf('ligadura') >= 0 ? 'ligadura de consolidación' + (sesC ? ' (' + sesC + ')' : '') : '');
      var alto = v.tam === 'medianas' || v.tam === 'grandes' || arr(v.rojos).length > 0;
      var tamTxt = { pequeñas: 'pequeñas (F1)', medianas: 'medianas (F2)', grandes: 'grandes (F3)' }[v.tam] || '';
      var sg = { jet: 'con sangrado activo', napa: 'con sangrado activo', pezon: 'con estigma de sangrado reciente', coagulo: 'con coágulo adherido' }[v.sangrado] || '';
      var main = h.join('várices esofágicas', v.estado === 'remanentes' ? 'remanentes' : '', tamTxt, rojosTxt(h, arr(v.rojos), true)) + (sg ? (arr(v.rojos).length ? ', ' : ' ') + sg : '') + (alto && !sg && v.baveno ? ', de alto riesgo de sangrado' : '') + (v.estado === 'escaras' ? ', con escaras post-ligadura' : '');
      var t = arr(v.txv), p = [];
      if (inc(t, 'ligadura')) p.push('ligadura elástica' + (hs(v.bandas) || sesC ? ' (' + [hs(v.bandas) ? n2(h, v.bandas) + (Number(v.bandas) === 1 ? ' banda' : ' bandas') : '', sesC].filter(hs).join(', ') + ')' : ''));
      if (inc(t, 'esclero')) p.push('escleroterapia');
      if (inc(t, 'polvo')) p.push('polvo hemostático');
      if (inc(t, 'protesis')) p.push('prótesis autoexpandible');
      var pre = { hemostasia: 'hemostasia con ', parcial: 'hemostasia parcial con ', persiste: 'sangrado persistente pese a ' }[v.tx_res] || '';
      return joinConcl(h, main, p.length ? pre + h.list(p) : '');
    },
  });

  // =====================================================================
  // 8) Várices gástricas (Sarin)
  // =====================================================================
  hallazgo({
    id: 'hem_varices_gas', label: 'Várices gástricas (Sarin)', group: GV, where: ['estomago'], boost: portalCtx,
    warn: warnVar('txg'),
    keywords: 'varices gastricas sarin gov1 gov2 igv1 igv2 cianoacrilato histoacryl lipiodol trombina fondo hipertension portal',
    fields: [
      { id: 'sarin', label: 'Sarin', type: 'chips', default: 'GOV1', hint: 'GOV1/GOV2 exigen continuidad con várices esofágicas: sin ellas, considerar IGV1; con várices esofágicas y várices de fondo, considerar GOV2 antes que IGV1', options: [
        o('GOV1', 'GOV1', 'Gastroesofágicas tipo 1: continuación de várices esofágicas por curvatura menor, 2-5 cm bajo la UEG'),
        o('GOV2', 'GOV2', 'Gastroesofágicas tipo 2: continuación de várices esofágicas hacia el fondo gástrico'),
        o('IGV1', 'IGV1', 'Gástricas aisladas tipo 1: en fondo, sin várices esofágicas (descartar trombosis esplénica)'),
        o('IGV2', 'IGV2', 'Gástricas aisladas tipo 2: ectópicas en cuerpo, antro o píloro')] },
      { id: 'size', label: 'Tamaño', type: 'size' },
      { id: 'rojos', label: 'Signos rojos', type: 'bool', default: false, hint: 'Manchas rojas sobre la várice' },
      { id: 'sangrado', label: 'Sangrado', type: 'chips', default: 'no', options: [
        o('no', 'Sin sangrado'), o('jet', 'Activo en jet'), o('napa', 'Activo en napa'),
        o('pezon', 'Estigma de sangrado reciente', 'Tapón de fibrina sobre la várice (white nipple sign)'), o('coagulo', 'Coágulo adherido')] },
      { id: 'txg', label: 'Terapia', type: 'multi', default: [], wide: true, options: [
        o('ciano', 'Cianoacrilato', 'N-butil-2-cianoacrilato; terapia de elección en GOV2/IGV1'),
        o('trombina', 'Trombina'), o('ligadura', 'Ligadura', 'Aceptable en GOV1'),
        o('coils', 'Coils guiados por EUS', 'Coils ± cianoacrilato bajo ecoendoscopia'), o('polvo', 'Polvo hemostático')] },
      { id: 'ciano_ml', label: 'Cianoacrilato', type: 'num', unit: 'ml', min: 0, max: 10, step: 0.5, default: '', show: function (v) { return inc(v.txg, 'ciano'); } },
      { id: 'lipiodol_ml', label: 'Lipiodol', type: 'num', unit: 'ml', min: 0, max: 10, step: 0.1, default: '', show: function (v) { return inc(v.txg, 'ciano'); } },
      { id: 'trombina_ui', label: 'Trombina', type: 'num', unit: 'UI', min: 0, max: 10000, step: 100, default: '', show: function (v) { return inc(v.txg, 'trombina'); } },
      { id: 'bandas', label: 'Nº de bandas', type: 'num', min: 1, max: 10, step: 1, default: '', show: function (v) { return inc(v.txg, 'ligadura'); } },
      { id: 'tx_res', label: 'Resultado', type: 'chips', default: 'sin_inc', options: RES, show: function (v) { return hs(v.txg); } },
    ],
    text: function (v, h, ctx) {
      var veso = varEso(ctx);
      var loc = { GOV1: 'várices gastroesofágicas que se continúan desde el esófago por la curvatura menor', GOV2: 'várices gastroesofágicas que se continúan desde el esófago hacia el fondo gástrico',
        IGV1: veso ? 'várices en el fondo gástrico' : 'várices gástricas aisladas en el fondo gástrico, sin continuidad con várices esofágicas', IGV2: 'várices gástricas aisladas ectópicas' }[v.sarin] || 'várices gástricas';
      var sg = { jet: 'con sangrado activo en jet', napa: 'con sangrado activo en napa', pezon: 'con estigma de sangrado reciente', coagulo: 'con coágulo adherido' }[v.sangrado] || '';
      var s1 = h.sent('En retrovisión se observan ' + cl([loc + (hs(v.size) ? ', de hasta ' + h.mm(v.size) : ''), v.rojos ? 'con signos rojos' : '', sg]) + (hs(v.sarin) ? ' (Sarin ' + v.sarin + ')' : ''));
      var t = arr(v.txg), p = [];
      if (inc(t, 'ciano')) p.push('inyección intravaricosa de ' + (hs(v.ciano_ml) ? n2(h, v.ciano_ml) + ' ml de ' : '') + 'N-butil-2-cianoacrilato' + (hs(v.lipiodol_ml) ? ' mezclado con ' + n2(h, v.lipiodol_ml) + ' ml de lipiodol' : ''));
      if (inc(t, 'trombina')) p.push('inyección de ' + (hs(v.trombina_ui) ? n2(h, v.trombina_ui) + ' UI de ' : '') + 'trombina');
      if (inc(t, 'coils')) p.push('instalación de coils guiada por ecoendoscopia');
      if (inc(t, 'ligadura')) p.push('ligadura elástica' + (hs(v.bandas) ? ' con ' + n2(h, v.bandas) + (Number(v.bandas) === 1 ? ' banda' : ' bandas') : ''));
      if (inc(t, 'polvo')) p.push('aplicación de polvo hemostático (Hemospray)');
      var r = { hemostasia: ', logrando hemostasia', parcial: ', con hemostasia parcial', sin_inc: ', sin incidentes',
        persiste: '. Persiste sangrado activo pese a la terapia endoscópica; se sugiere evaluar TIPS o BRTO de rescate' }[v.tx_res] || '';
      if ((v.sangrado === 'jet' || v.sangrado === 'napa') && v.tx_res === 'sin_inc') r = '';
      // IGV1 con várices esofágicas descritas: advertir (probablemente GOV2); sin ellas, sugerir descartar trombosis esplénica
      // (la advertencia GOV2/IGV1 es ayuda al médico en el chip Sarin, no texto del informe)
      var igv = v.sarin !== 'IGV1' || veso ? '' : h.sent('Se sugiere estudio de imagen para descartar trombosis de vena esplénica');
      // simétrico: GOV1/GOV2 exigen continuidad con várices esofágicas; si no hay várices esofágicas descritas, advertir (probablemente IGV1)
      var gov = '';
      return h.join(s1, p.length ? h.sent('Se realiza ' + h.list(p) + r) : '', igv, gov);
    },
    concl: function (v, h, ctx) {
      var sg = { jet: 'con sangrado activo', napa: 'con sangrado activo', pezon: 'con estigma de sangrado reciente', coagulo: 'con coágulo adherido' }[v.sangrado] || '';
      var main = h.join('várices gástricas', hs(v.sarin) ? v.sarin : '', v.rojos ? 'con signos rojos' : '', sg);
      var t = arr(v.txg), p = [];
      if (inc(t, 'ciano')) p.push((hs(v.ciano_ml) ? n2(h, v.ciano_ml) + ' ml de ' : '') + 'cianoacrilato');
      if (inc(t, 'trombina')) p.push('trombina');
      if (inc(t, 'coils')) p.push('coils por EUS');
      if (inc(t, 'ligadura')) p.push('ligadura elástica');
      if (inc(t, 'polvo')) p.push('polvo hemostático');
      var pre = { hemostasia: 'hemostasia con ', parcial: 'hemostasia parcial con ', persiste: 'sangrado persistente pese a ' }[v.tx_res] || 'tratadas con ';
      return joinConcl(h, main, p.length ? pre + h.list(p) : '');
    },
  });

  // =====================================================================
  // 9) Lesiones de Cameron
  // =====================================================================
  hallazgo({
    id: 'hem_cameron', label: 'Lesiones de Cameron', group: G, where: ['estomago', 'esofago'],
    keywords: 'cameron hernia hiatal erosiones lineales ulceras pinzamiento diafragmatico anemia',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'erosiones', options: [o('erosiones', 'Erosiones lineales'), o('ulceras', 'Úlceras lineales')] },
      { id: 'numero', label: 'Número', type: 'chips', default: 'multiples', options: [o('unica', 'Única'), o('multiples', 'Múltiples')] },
      { id: 'size', label: 'Tamaño (mayor)', type: 'size' },
      { id: 'hernia', label: 'Hernia hiatal', type: 'num', unit: 'cm', min: 1, max: 15, step: 1, default: '' },
      { id: 'estado', label: 'Sangrado', type: 'chips', options: EST, default: 'sin' },
    ].concat(txFields({ def: [], res: '', opts: ['adrenalina', 'clips', 'bipolar', 'apc', 'polvo'] })),
    text: function (v, h) {
      var plural = v.numero !== 'unica';
      var noun = v.tipo === 'ulceras' ? (plural ? 'úlceras lineales' : 'una úlcera lineal') : (plural ? 'erosiones lineales' : 'una erosión lineal');
      if (plural) noun = 'múltiples ' + noun;
      var size = hs(v.size) ? (plural ? ', la mayor de ' : ' de ') + h.mm(v.size) : '';
      var e = ESTTXT[v.estado] || '';
      var s1 = h.sent('En el saco herniario' + (hs(v.hernia) ? ' de una hernia hiatal de ' + h.cm(v.hernia) : '') + ', a nivel del pinzamiento diafragmático, se observa' + (plural ? 'n ' : ' ') +
        noun + ' sobre las crestas de los pliegues' + size + (e ? ', ' + e : '') + (plural ? ', compatibles con lesiones de Cameron' : ', compatible con lesión de Cameron'));
      return h.join(s1, txText(v, h));
    },
    concl: function (v, h) {
      var main = (v.numero === 'unica' ? 'lesión de Cameron' : 'lesiones de Cameron') + (hs(v.hernia) ? ' en hernia hiatal de ' + h.cm(v.hernia) : ' en hernia hiatal') + (/^(jet|napa)$/.test(v.estado) ? ', con sangrado activo' : '');
      return joinConcl(h, main, txConcl(v, h));
    },
  });

  // =====================================================================
  // 11a) Sangrado diverticular
  // =====================================================================
  hallazgo({
    id: 'hem_diverticular', label: 'Sangrado diverticular', group: G, where: ['colon'],
    keywords: 'diverticulo diverticular sangrado hemorragia digestiva baja hdb estigma clips ligadura',
    fields: [
      { id: 'estado', label: 'Estigma', type: 'chips', default: 'sin', options: [
        o('activo', 'Sangrado activo', 'Sangrado activo sin especificar jet o napa'), o('jet', 'Sangrado en jet'), o('napa', 'Sangrado en napa'), o('vaso', 'Vaso visible'), o('coagulo', 'Coágulo adherido'),
        o('sin', 'Sin estigma (presunto)', 'Divertículos con sangre en el segmento, sin estigma: fuente presunta')] },
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'pos', label: 'Posición del estigma', type: 'chips', default: '', options: [o('cuello', 'Cuello', 'Borde del divertículo'), o('cúpula', 'Cúpula/base')] },
      { id: 'tatuaje', label: 'Tatuaje (marcaje)', type: 'bool', default: false, hint: 'Marcaje con tinta para localización ante resangrado o cirugía' },
    ].concat(txFields({ def: [], res: '', opts: ['clips', 'adrenalina', 'banda', 'bipolar', 'otsc', 'polvo'] })),
    text: function (v, h) {
      var l = hs(v.loc) ? 'En ' + art(v.loc) + ' ' : '';
      var s1;
      if (v.estado === 'sin' || !hs(v.estado)) {
        s1 = h.sent((l ? l + 'se observan' : 'Se observan') + ' divertículos con restos hemáticos' + (l ? ' en el segmento' : '') + ', sin estigmas de sangrado en ningún divertículo, sugerente de origen diverticular (fuente presunta)');
      } else {
        var e = ESTTXT[v.estado];
        s1 = h.sent((l ? l + 'se identifica' : 'Se identifica') + ' un divertículo ' + e + (hs(v.pos) ? ' en su ' + v.pos : '') + ', compatible con sangrado diverticular');
      }
      return h.join(s1, txText(v, h), v.tatuaje ? h.sent('Se marca el sitio con tatuaje endoscópico para su eventual localización') : '');
    },
    concl: function (v, h) {
      var d = hs(v.loc) ? ' en ' + v.loc : '';
      var main = (v.estado === 'sin' || !hs(v.estado)) ? 'sangrado diverticular presunto' + d + ', sin estigmas' : 'sangrado diverticular' + d + (ESTCON[v.estado] ? ', divertículo ' + ESTCON[v.estado] : '');
      return joinConcl(h, main, txConcl(v, h));
    },
  });

  // =====================================================================
  // 11b) Úlcera rectal (solitaria / estercoral / hemorrágica aguda)
  // =====================================================================
  hallazgo({
    id: 'hem_ulcera_rectal', label: 'Úlcera rectal', group: G, where: ['recto', 'colon'],
    keywords: 'ulcera rectal solitaria estercoral fecaloma ahru hemorragica aguda',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'inespecifica', options: [
        o('solitaria', 'Úlcera rectal solitaria', 'Síndrome de úlcera rectal solitaria: pared anterior, 4-10 cm del margen anal; biopsiar (obliteración fibromuscular de la lámina propia)'),
        o('estercoral', 'Estercoral', 'Por compresión de fecaloma; bordes netos, sigmoides o recto'),
        o('ahru', 'Hemorrágica aguda', 'Úlcera rectal hemorrágica aguda (AHRU): paciente postrado/crítico, recto inferior'),
        o('inespecifica', 'Inespecífica')] },
      { id: 'dist', label: 'Distancia del margen anal', type: 'num', unit: 'cm', min: 0, max: 30, step: 1, default: '' },
      { id: 'pared', label: 'Pared', type: 'chips', default: '', options: [o('pared anterior'), o('pared posterior'), o('pared lateral derecha'), o('pared lateral izquierda'), o('circunferencial')] },
      { id: 'size', label: 'Tamaño', type: 'size' },
      { id: 'estado', label: 'Sangrado', type: 'chips', options: EST.concat([o('fibrina', 'Fondo fibrinoso', 'Base limpia con fibrina')]), default: 'fibrina' },
      { id: 'bx', label: 'Biopsias', type: 'bool', default: false },
    ].concat(txFields({ def: [], res: '', opts: ['clips', 'adrenalina', 'bipolar', 'apc', 'polvo', 'banda'] })),
    text: function (v, h, ctx) {
      var noun = { solitaria: 'una úlcera', estercoral: 'una úlcera de bordes netos', ahru: 'una úlcera', inespecifica: 'una úlcera' }[v.tipo] || 'una úlcera';
      var where = h.join(hs(v.pared) && v.pared !== 'circunferencial' ? 'En ' + v.pared : '', hs(v.dist) ? (hs(v.pared) && v.pared !== 'circunferencial' ? ', a ' : 'A ') + h.cm(v.dist) + ' del margen anal' + (hs(v.pared) && v.pared !== 'circunferencial' ? ',' : '') : '').replace(' ,', ',');
      var e = v.estado === 'fibrina' ? 'de fondo limpio cubierto por fibrina, sin sangrado activo' : (ESTTXT[v.estado] || '');
      var comp = { solitaria: 'compatible con úlcera rectal solitaria', estercoral: 'en relación con impactación fecal, compatible con úlcera estercoral', ahru: 'compatible con úlcera rectal hemorrágica aguda' }[v.tipo] || '';
      var head = noun + (hs(v.size) ? ' de ' + h.mm(v.size) : '') + (v.pared === 'circunferencial' ? ' de disposición circunferencial' : '');
      var s1 = h.sent((where ? where + ' se observa ' : 'Se observa ') + (head === 'una úlcera' && e ? head + ' ' + cl([e, comp]) : cl([head, e, comp])));
      var s3 = v.bx ? h.sent('Se toman biopsias de los bordes') : (v.tipo === 'solitaria' ? h.sent('Se sugiere toma de biopsias para confirmar el diagnóstico') : '');
      return h.join(s1, txText(v, h), s3);
    },
    concl: function (v, h, ctx) {
      var name = { solitaria: 'úlcera rectal solitaria', estercoral: 'úlcera estercoral', ahru: 'úlcera rectal hemorrágica aguda' }[v.tipo] || ('úlcera ' + (organAdj(ctx.section) || 'rectal'));
      var main = h.join(name, hs(v.size) ? 'de ' + h.mm(v.size) : '', hs(v.dist) ? 'a ' + h.cm(v.dist) + ' del margen anal' : '', /^(jet|napa)$/.test(v.estado) ? 'con sangrado activo' : (v.estado === 'vaso' ? 'con vaso visible' : (v.estado === 'coagulo' ? 'con coágulo adherido' : '')));
      return joinConcl(h, main, txConcl(v, h));
    },
    biopsy: function (v) { return 'Bordes de úlcera rectal' + (hs(v.dist) ? ' a ' + String(v.dist).replace('.', ',') + ' cm del margen anal' : ''); },
  });

  // =====================================================================
  // 11c) Sangrado post-polipectomía / post-resección
  // =====================================================================
  hallazgo({
    id: 'hem_pospolipectomia', label: 'Sangrado post-polipectomía', group: G, where: ['colon', 'recto', 'estomago', 'duodeno'],
    keywords: 'sangrado post polipectomia mucosectomia emr esd lecho resección diferido inmediato clips',
    fields: [
      { id: 'momento', label: 'Momento', type: 'chips', default: 'diferido', options: [
        o('inmediato', 'Inmediato', 'Intraprocedimiento'), o('diferido', 'Diferido', 'Días después del procedimiento')] },
      { id: 'dias', label: 'Días post-procedimiento', type: 'num', min: 0, max: 30, step: 1, default: '', show: function (v) { return v.momento === 'diferido'; } },
      { id: 'proc', label: 'Procedimiento previo', type: 'chips', default: 'polipectomía', options: [o('polipectomía', 'Polipectomía'), o('mucosectomía', 'Mucosectomía (EMR)'), o('disección submucosa', 'ESD')] },
      { id: 'loc', label: 'Ubicación', type: 'loc' },
      { id: 'estado', label: 'Estado', type: 'chips', options: EST.filter(function (e) { return e.v !== 'sin'; }).concat([o('sin', 'Lecho sin estigmas')]), default: 'napa' },
    ].concat(txFields({ def: [], res: '', opts: ['clips', 'adrenalina', 'coagrasp', 'bipolar', 'otsc', 'polvo', 'apc'] })),
    text: function (v, h) {
      var lecho = 'el lecho de ' + (hs(v.proc) ? v.proc : 'polipectomía');
      var t = v.momento === 'inmediato'
        ? 'Durante el procedimiento se presenta sangrado desde ' + lecho + (hs(v.loc) ? ' en ' + art(v.loc) : '')
        : (hs(v.loc) ? 'En ' + art(v.loc) + ' se identifica ' : 'Se identifica ') + lecho + ' previa' + (hs(v.dias) ? ' (' + n2(h, v.dias) + (Number(v.dias) === 1 ? ' día' : ' días') + ' post-procedimiento)' : '');
      var e = v.momento === 'inmediato' ? ({ jet: ', en jet', napa: ', en napa', vaso: ', con vaso visible', coagulo: ', con coágulo adherido', sin: '' }[v.estado] || '')
        : (ESTTXT[v.estado] ? ', ' + (v.estado === 'sin' ? 'sin estigmas de sangrado' : ESTTXT[v.estado]) : '');
      return h.join(h.sent(t + e), txText(v, h));
    },
    concl: function (v, h) {
      var main = 'sangrado ' + (v.momento === 'inmediato' ? 'inmediato' : 'diferido') + ' post-' + (hs(v.proc) ? v.proc : 'polipectomía') + (hs(v.loc) ? ' en ' + v.loc : '') + (v.estado === 'sin' ? ', lecho sin estigmas' : '');
      return joinConcl(h, main, txConcl(v, h));
    },
  });

  // =====================================================================
  // 11d) Proctopatía actínica
  // =====================================================================
  hallazgo({
    id: 'hem_actinica', label: 'Proctopatía actínica con sangrado (APC)', group: G, where: ['recto', 'colon'],
    keywords: 'proctitis proctopatia actinica radica radioterapia telangiectasias apc',
    fields: [
      { id: 'telang', label: 'Telangiectasias', type: 'chips', default: 'multiples', options: [o('escasas', 'Escasas'), o('multiples', 'Múltiples'), o('confluentes', 'Confluentes')] },
      { id: 'ext', label: 'Extensión desde margen anal', type: 'num', unit: 'cm', min: 1, max: 30, step: 1, default: '' },
      { id: 'friab', label: 'Friabilidad', type: 'bool', default: true },
      { id: 'otros', label: 'Otros', type: 'multi', default: [], options: [o('palidez mucosa'), o('ulceración'), o('estenosis')] },
      { id: 'sangrado', label: 'Sangrado', type: 'chips', default: 'no', options: [o('no', 'Sin sangrado activo'), o('napa', 'Sangrado en napa')] },
      { id: 'sesion', label: 'Sesión de APC nº', type: 'num', min: 1, max: 20, step: 1, default: '' },
    ].concat(txFields({ def: ['apc'], res: 'sin_inc', opts: ['apc', 'bipolar', 'polvo'] })),
    text: function (v, h, ctx) {
      var tel = { escasas: 'escasas telangiectasias', multiples: 'múltiples telangiectasias', confluentes: 'telangiectasias confluentes' }[v.telang] || 'telangiectasias';
      var seg = ctx.section === 'colon' ? 'En el colon sigmoides distal' : 'En el recto', nad = v._tal && !v.telang; /* un informe pegado que solo dice «proctopatía actínica» no nombró telangiectasias (v1.2.80) */
      var s1 = nad ? h.sent(seg + (hs(v.ext) ? ', hasta ' + h.cm(v.ext) + ' del margen anal,' : '') + ' se observa proctopatía actínica' + (v.friab || arr(v.otros).length || v.sangrado === 'napa' ? ', ' + cl([v.friab ? 'con friabilidad mucosa' : '', arr(v.otros).length ? h.list(arr(v.otros)) : '', v.sangrado === 'napa' ? 'con sangrado activo en napa' : '']) : '')) : h.sent(seg + (hs(v.ext) ? ', hasta ' + h.cm(v.ext) + ' del margen anal,' : '') + ' se observan ' + cl([tel, v.friab ? 'con friabilidad mucosa' : '', arr(v.otros).length ? h.list(arr(v.otros)) : '', v.sangrado === 'napa' ? 'con sangrado activo en napa' : v._tal ? '' : 'sin sangrado activo']) + ', compatible con proctopatía actínica');
      var s2 = txText(v, h);
      if (s2 && hs(v.sesion)) s2 = s2.replace(/\.$/, '') + ' (sesión nº ' + n2(h, v.sesion) + ').';
      return h.join(s1, s2);
    },
    concl: function (v, h) {
      var main = 'proctopatía actínica' + (v._tal && !v.telang ? '' : ' con ' + ({ escasas: 'escasas telangiectasias', multiples: 'múltiples telangiectasias', confluentes: 'telangiectasias confluentes' }[v.telang] || 'telangiectasias')) + (v.sangrado === 'napa' ? ', con sangrado activo' : '');
      var tx = txConcl(v, h);
      if (tx && hs(v.sesion)) tx += ' (sesión nº ' + n2(h, v.sesion) + ')';
      return joinConcl(h, main, tx);
    },
  });

  // =====================================================================
  // 12) Restos hemáticos en colon / íleon
  // =====================================================================
  var SEGL = [o('colon izquierdo'), o('colon derecho')], SEGS = [o('recto'), o('colon sigmoides', 'sigmoides'), o('colon descendente', 'descendente'), o('ángulo esplénico'), o('colon transverso', 'transverso'), o('ángulo hepático'), o('colon ascendente', 'ascendente'), o('ciego')];
  var RC_SUG = [o('capsula', 'Estudio de intestino delgado', 'Cápsula endoscópica / enteroscopia'), o('angio', 'AngioTC'), o('repetir', 'Repetir colonoscopia')];
  // la fuente ya está descrita en otro hallazgo del colon con sangrado o estigma: no se escribe «no se identifica fuente»
  function fuenteCol(v, ctx) {
    if (v.fuente !== 'no') return false;
    var S = (ctx && ctx.sections) || {};
    return !['ileon', 'colon', 'recto'].some(function (k) { return ((S[k] && S[k].findings) || []).some(function (f) {
      var w = (f && f.v) || {}; if (!f || !/^hem_/.test(f.fid) || f.fid === 'hem_restos_colon') return false;
      return /^(jet|napa|vaso|coagulo)$/.test(w.estado || '') || w.sangrado === 'napa' || w.sangrado === 'jet';
    }); });
  }
  hallazgo({
    id: 'hem_restos_colon', label: 'Restos hemáticos (colon)', group: G, where: ['colon', 'recto', 'ileon'],
    keywords: 'sangre restos hematicos colon hemorragia digestiva baja hdb hematoquecia melena coagulos fuente',
    fields: [
      { id: 'tipo', label: 'Contenido', type: 'chips', default: 'oscura', options: [
        o('roja', 'Sangre roja', 'Sangre fresca: sangrado activo o reciente'), o('oscura', 'Sangre oscura y coágulos'),
        o('melena', 'Melénico', 'Heces negras: sugiere origen alto o intestino delgado'), o('antiguos', 'Restos hemáticos antiguos')] },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'moderada', options: [o('escasa', 'Escasa'), o('moderada', 'Moderada'), o('abundante', 'Abundante')] },
      { id: 'desde', label: 'Desde', type: 'chips', default: 'recto', options: SEGS.concat(SEGL) },
      { id: 'hasta', label: 'Hasta', type: 'chips', default: 'ciego', options: SEGS },
      { id: 'ileon', label: 'Íleon terminal', type: 'chips', default: '', solo: /^(ileon|ileal)$/, options: [ // «con sangre» solo es del íleon si se dijo íleon (v1.2.80)
        o('limpio', 'Sin sangre', 'Orienta a origen colónico'), o('sangre', 'Con sangre', 'Orienta a origen en intestino delgado o alto'), o('no', 'No intubado')] },
      { id: 'lavado', label: 'Lavado', type: 'chips', default: 'adecuada', options: [o('adecuada', 'Visión adecuada'), o('parcial', 'Visión parcial'), o('limitada', 'Visión limitada')] },
      { id: 'fuente', label: 'Fuente', type: 'chips', default: 'no', options: [o('no', 'Sin fuente identificable'), o('otra', 'Fuente descrita aparte')] },
      // EDA + colonoscopia en el mismo acto: no ofrecer «sugerir EDA» (variante sug_c sin esa opción)
      { id: 'sug', label: 'Sugerencia', type: 'chips', default: '', options: [o('eda', 'EDA', 'Descartar origen alto')].concat(RC_SUG),
        show: function (v, ctx) { return !(ctx && ctx.combined); } },
      { id: 'sug_c', label: 'Sugerencia', type: 'chips', default: '', options: RC_SUG,
        show: function (v, ctx) { return !!(ctx && ctx.combined); } },
    ],
    text: function (v, h, ctx) {
      var cont = { roja: 'sangre roja fresca', oscura: 'sangre oscura y coágulos', melena: 'contenido melénico', antiguos: 'restos hemáticos antiguos' }[v.tipo] || 'restos hemáticos';
      var cnt = hs(v.cant) ? { escasa: 'escasa cantidad de ', moderada: 'moderada cantidad de ', abundante: /^restos/.test(cont) ? 'abundantes ' : 'abundante ' }[v.cant] : '';
      var tramo = hs(v.desde) && hs(v.hasta) && v.desde !== v.hasta ? ' desde ' + v.desde + ' hasta ' + v.hasta : (hs(v.desde) ? ' en ' + v.desde : (hs(v.hasta) ? ' hasta ' + v.hasta : ''));
      var s1 = h.sent((/^(?:abundantes )?restos/.test(cnt + cont) ? 'Se observan ' : 'Se observa ') + cnt + cont + tramo);
      var s2 = { adecuada: 'Se realiza lavado y aspiración, logrando visualización adecuada de la mucosa', parcial: 'Se realiza lavado y aspiración, logrando visualización parcial de la mucosa',
        limitada: 'Pese al lavado, el contenido hemático limita significativamente la evaluación de la mucosa' }[v.lavado] || '';
      var s3 = { limpio: 'Íleon terminal sin restos hemáticos', sangre: 'Se observa contenido hemático proveniente del íleon terminal, lo que sugiere origen proximal', no: '' }[v.ileon] || '';
      var s4 = fuenteCol(v, ctx) ? 'No se identifica fuente de sangrado en el trayecto explorado' : '';
      var s5 = { eda: 'Se sugiere complementar con endoscopia digestiva alta', capsula: 'Se sugiere estudio de intestino delgado (cápsula endoscópica o enteroscopia)',
        angio: 'Se sugiere complementar estudio con angioTC', repetir: 'Se sugiere repetir colonoscopia con preparación adecuada' }[ctx && ctx.combined ? v.sug_c : v.sug] || '';
      return h.join(s1, h.sent(s2), h.sent(s3), h.sent(s4), h.sent(s5));
    },
    concl: function (v, h, ctx) {
      var cont = v.tipo === 'roja' ? 'sangre fresca' : (v.tipo === 'melena' ? 'contenido melénico' : 'restos hemáticos');
      var tramo = hs(v.desde) && hs(v.hasta) && v.desde !== v.hasta ? ' desde ' + v.desde + ' hasta ' + v.hasta : '';
      var tail = fuenteCol(v, ctx) ? ', sin fuente de sangrado identificable' : '';
      var il = v.ileon === 'sangre' ? '. Sangre en íleon terminal, sugerente de origen proximal' : '';
      return cont + tramo + tail + il;
    },
  });
  // =====================================================================
  // Escalas de riesgo en HDA: Glasgow-Blatchford (Blatchford 2000) y Rockall completo (Rockall 1996)
  // =====================================================================
  function nv(x) { if (!hs(x)) return null; var n = Number(String(x).replace(',', '.')); return isNaN(n) ? null : n; }
  // (HEM-5) puntos de urea comparando en la unidad ingresada con los cortes de esa unidad (sin convertir: la conversión
  // ×0,357 dejaba 18,2→6,497 y 70→24,99 bajo el corte). Blatchford 2000, urea mmol/L: 6,5 / 8 / 10 / 25;
  // BUN mg/dL = mmol/L × 2,8: 18,2 / 22,4 / 28 / 70; urea mg/dL = mmol/L × 6,006: 39 / 48 / 60 / 150.
  var UREA_CUT = { mmol: [6.5, 8, 10, 25], bun: [18.2, 22.4, 28, 70], urea: [39, 48, 60, 150] };
  function ureaPts(v) {
    var x = nv(v.bun); if (x === null) return null;
    var c = UREA_CUT[v.bun_u || 'bun'] || UREA_CUT.bun;
    return x >= c[3] ? 6 : x >= c[2] ? 4 : x >= c[1] ? 3 : x >= c[0] ? 2 : 0;
  }
  function gbs(v) {
    var u = ureaPts(v), hb = nv(v.hb), pas = nv(v.pas), fc = nv(v.fc);
    if (u === null || hb === null || pas === null) return null; // sin urea, Hb y PAS no se informa
    var p = u;
    if (v.sexo === 'F') p += hb < 10 ? 6 : hb < 12 ? 1 : 0;
    else p += hb < 10 ? 6 : hb < 12 ? 3 : hb < 13 ? 1 : 0;
    p += pas < 90 ? 3 : pas < 100 ? 2 : pas < 110 ? 1 : 0;
    if (fc !== null && fc >= 100) p += 1;
    if (v.melena) p += 1;
    if (v.sincope) p += 2;
    if (v.hepato) p += 2;
    if (v.icc) p += 2;
    return p;
  }
  var LESION_RX = /^(hem_|les_|eso_esofagitis_la|eso_ulcera|eso_viral|eso_pildora|eso_caustica|est_erosiones|est_ulcera_marginal|est_gph|duo_erosiones|duo_aines|est_aines|x_eso_negro|x_anisakiasis)/;
  // (HEM-11) Rockall 1996 «malignancy of upper GI tract» = 2 incluye el linfoma; hallazgos que no sangran no cuentan como diagnóstico
  var NEO_FIDS = { les_neo_gastrica_avanzada: 1, les_neo_esofagica_avanzada: 1, les_linfoma: 1 };
  var NO_DX_RX = { les_compresion_extrinseca: 1, les_lugol_voiding: 1, les_pancreas_ectopico: 1, les_papiloma_escamoso: 1 };
  function rockDx(v, ctx) {
    if (v.r_dx === 'mw') return 0; if (v.r_dx === 'otro') return 1; if (v.r_dx === 'neo') return 2;
    // solo cuentan como "diagnóstico" las lesiones capaces de sangrar (no hernia hiatal, gastropatía leve, etc.)
    var F = edaFinds(ctx).filter(function (f) { return f.fid !== 'hem_riesgo' && f.fid !== 'hem_sangrado' && LESION_RX.test(f.fid) && !NO_DX_RX[f.fid]; });
    if (F.some(function (f) { return NEO_FIDS[f.fid]; })) return 2;
    // Rockall: «Mallory-Weiss o sin lesión, y sin estigmas» = 0; todo lo demás = 1
    if (F.every(function (f) { return f.fid === 'hem_mallory'; })) return edaFinds(ctx).some(stigma) ? 1 : 0;
    return 1;
  }
  function rockSrh(v, ctx) {
    if (v.r_srh === 'no') return 0; if (v.r_srh === 'si') return 2;
    return edaFinds(ctx).some(stigma) ? 2 : 0;
  }
  function rockall(v, ctx) {
    var edad = nv(v.edad), pas = nv(v.pas), fc = nv(v.fc);
    if (edad === null || pas === null) return null;
    var p = edad >= 80 ? 2 : edad >= 60 ? 1 : 0;
    p += pas < 100 ? 2 : (fc !== null && fc >= 100 ? 1 : 0);
    p += { ninguna: 0, mayor: 2, grave: 3 }[v.comorb] || 0;
    p += rockDx(v, ctx) + rockSrh(v, ctx);
    return p;
  }
  function rockCat(p) { return p <= 2 ? 'bajo riesgo' : p <= 4 ? 'riesgo intermedio' : 'alto riesgo'; }
  function gbsTxt(p) { return 'Glasgow-Blatchford ' + p + (p === 1 ? ' punto' : ' puntos') + (p <= 1 ? ' (bajo riesgo)' : ''); }
  function rockTxt(p) { return 'Rockall completo ' + p + (p === 1 ? ' punto' : ' puntos') + ' (' + rockCat(p) + ')'; }
  hallazgo({
    id: 'hem_riesgo', label: 'Escalas de riesgo HDA (Glasgow-Blatchford / Rockall)', group: G, where: ['eda_proc', 'estomago', 'duodeno', 'esofago'],
    // HEM-16 (auditoría v1.2.47): aviso en pantalla si GBS ≥ 2 y el paciente quedó marcado «Ambulatorio» (ESGE 2021: manejo ambulatorio solo con GBS ≤ 1)
    warn: function (v) { var p = gbs(v), al = null; try { al = window.EndoUI.state().sections.alta; } catch (e) { } return p !== null && p >= 2 && al && al.v && al.v.paciente === 'amb' ? { text: 'Glasgow-Blatchford ' + p + ' con paciente «Ambulatorio»: ESGE 2021 reserva el alta precoz para GBS ≤ 1', field: 'hb', soft: true } : null; },
    keywords: 'glasgow blatchford rockall gbs score riesgo hda hemorragia digestiva alta pronostico mortalidad resangrado',
    fields: [
      { id: 'sexo', label: 'Sexo', type: 'chips', default: 'M', options: [o('M', 'Hombre'), o('F', 'Mujer')], hint: 'Define los puntos de corte de hemoglobina en Glasgow-Blatchford' },
      { id: 'bun_u', label: 'Glasgow-Blatchford · unidad urea', type: 'chips', default: 'bun', options: [
        o('bun', 'BUN mg/dL', 'Nitrógeno ureico. Cortes: 18,2 / 22,4 / 28 / 70 mg/dL'),
        o('urea', 'Urea mg/dL', 'Uremia. Cortes: 39 / 48 / 60 / 150 mg/dL'),
        o('mmol', 'Urea mmol/L', 'Unidad original del score. Cortes: 6,5 / 8 / 10 / 25 mmol/L')] },
      { id: 'bun', label: 'BUN / urea', type: 'num', min: 0, max: 400, step: 0.1 },
      { id: 'hb', label: 'Hemoglobina', type: 'num', unit: 'g/dL', min: 2, max: 20, step: 0.1 },
      { id: 'pas', label: 'PA sistólica', type: 'num', unit: 'mmHg', min: 40, max: 250, step: 1 },
      { id: 'fc', label: 'Frecuencia cardíaca', type: 'num', unit: 'lpm', min: 20, max: 220, step: 1 },
      { id: 'melena', label: 'Melena', type: 'bool', default: false },
      { id: 'sincope', label: 'Síncope', type: 'bool', default: false },
      { id: 'hepato', label: 'Hepatopatía', type: 'bool', default: false, hint: 'Antecedente o evidencia clínica/laboratorio de daño hepático crónico o agudo' },
      { id: 'icc', label: 'Insuficiencia cardíaca', type: 'bool', default: false },
      { id: 'edad', label: 'Rockall · edad', type: 'num', unit: 'años', min: 15, max: 110, step: 1, hint: '< 60: 0 · 60-79: 1 · ≥ 80: 2. El shock se calcula con PAS y FC' },
      { id: 'comorb', label: 'Comorbilidad (Rockall)', type: 'chips', default: 'ninguna', options: [
        o('ninguna', 'Ninguna mayor', '0 puntos'),
        o('mayor', 'Cardiopatía / mayor', '2 puntos: insuficiencia cardíaca, cardiopatía coronaria u otra comorbilidad mayor'),
        o('grave', 'Renal / hepática / neoplasia', '3 puntos: insuficiencia renal, insuficiencia hepática o neoplasia diseminada')] },
      { id: 'r_dx', label: 'Diagnóstico (Rockall)', type: 'chips', default: 'auto', options: [
        o('auto', 'Según hallazgos', 'Se deduce de los hallazgos del informe: neoplasia 2; Mallory-Weiss o sin lesión 0; otro diagnóstico 1'),
        o('mw', 'Mallory-Weiss / sin lesión', '0 puntos (sin estigmas)'), o('otro', 'Otro diagnóstico', '1 punto'), o('neo', 'Neoplasia digestiva alta', '2 puntos')] },
      { id: 'r_srh', label: 'Estigmas (Rockall)', type: 'chips', default: 'auto', options: [
        o('auto', 'Según hallazgos', 'Sangre en tubo digestivo alto, coágulo adherido, vaso visible o sangrado activo: 2 (Forrest IIc/III: 0)'),
        o('no', 'Ninguno / mancha', '0 puntos'), o('si', 'Sangre, coágulo o vaso', '2 puntos')] },
    ],
    text: function (v, h, ctx) {
      var g = gbs(v), r = rockall(v, ctx), p = [];
      if (g !== null) p.push(gbsTxt(g));
      if (r !== null) p.push(rockTxt(r));
      return p.length ? h.sent('Escalas de riesgo: ' + p.join('; ')) : '';
    },
    concl: function (v, h, ctx) {
      var g = gbs(v), r = rockall(v, ctx), p = [];
      if (g !== null) p.push(gbsTxt(g));
      if (r !== null) p.push(rockTxt(r));
      return p.join(', ');
    },
  });
})();

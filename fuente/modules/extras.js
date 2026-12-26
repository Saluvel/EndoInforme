// Módulo Extras: hallazgos clínicamente relevantes no cubiertos por los módulos de área
// (completitud clínica EDA y colonoscopia, adultos). IDs con prefijo 'x_'.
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
  function o(v, label, hint) { var r = { v: v, label: label }; if (hint) r.hint = hint; return r; }
  function pick(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i].v === v) return opts[i]; return null; }
  function txt(opts, v, k) { var p = pick(opts, v); return p ? (p[k || 'txt'] || '') : ''; }
  function listY(a) {
    a = arr(a).map(String);
    if (a.length <= 1) return a.join('');
    return a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  }

  // Ubicación con artículo: "el antro", "la curvatura menor", "la cara anterior del bulbo duodenal"
  var FEM = /^(curvatura|pared|región|regi[oó]n|segunda|tercera|rodilla|papila|válvula|unión|línea|anastomosis|cara)/;
  function art(l) {
    l = String(l || '').trim();
    if (!l) return '';
    var m = /^bulbo cara (\w+)/.exec(l);
    if (m) return 'la cara ' + m[1] + ' del bulbo duodenal';
    if (l === 'segunda porción' || l === 'tercera porción') return 'la ' + l + ' duodenal';
    if (l === 'orificio apendicular') return 'el orificio apendicular';
    return (FEM.test(l) ? 'la ' : 'el ') + l;
  }
  function artList(locs) {
    var a = arr(locs), seenColon = false;
    return listY(a.map(function (l) {
      if (/^colon /.test(l)) { if (seenColon) return l.replace(/^colon /, ''); seenColon = true; }
      return art(l);
    }));
  }
  function en(locs) { var p = artList(locs); return p ? 'en ' + p : ''; }
  function sinArt(locs) { return artList(locs).replace(/^(el|la) /, '').replace(/ (el|la) /g, ' '); }

  var ORGANO = { esofago: 'esófago', estomago: 'estómago', duodeno: 'duodeno', piloro: 'píloro', ileon: 'íleon', colon: 'colon', recto: 'recto' };
  var ADJ = { esofago: 'esofágica', estomago: 'gástrica', duodeno: 'duodenal', piloro: 'pilórica', ileon: 'ileal', colon: 'colónica', recto: 'rectal' };
  function sec(ctx) { return (ctx && ctx.section) || ''; }
  function refDist(ctx, cm) {
    if (!has(cm)) return '';
    var s = sec(ctx);
    if (s === 'colon' || s === 'recto') return 'a ' + n(cm) + ' cm del margen anal';
    if (s === 'ileon') return '';
    return 'a ' + n(cm) + ' cm de la arcada dentaria';
  }
  var MUCOSA = [
    o('viable', 'Viable', 'Mucosa rosada, sin cambios de coloración'),
    o('congestiva', 'Congestiva', 'Edema y congestión, sin signos de necrosis'),
    o('isquemia', 'Isquemia', 'Mucosa violácea, edematosa o ulcerada'),
    o('necrosis', 'Necrosis', 'Mucosa negruzca, sin vitalidad: indicación quirúrgica urgente'),
  ];
  var MUC_TXT = {
    viable: 'mucosa de aspecto viable', congestiva: 'mucosa congestiva y edematosa, sin signos de necrosis',
    isquemia: 'mucosa violácea y edematosa, con signos de isquemia', necrosis: 'mucosa negruzca, con signos de necrosis',
  };

  var G_ESO = 'Esófago: otros hallazgos';
  var G_EST = 'Estómago: otros hallazgos';
  var G_DUO = 'Duodeno: otros hallazgos';
  var G_COL = 'Colon e íleon: otros hallazgos';
  var G_ANO = 'Patología anorrectal';
  var G_FIS = 'Fístulas';

  // =====================================================================
  // ESÓFAGO
  // =====================================================================

  // ---- Esofagitis necrotizante aguda (esófago negro) ----
  var NEGRO_EXT = [
    o('inferior', 'Tercio inferior', 'Forma más frecuente (irrigación más pobre)'),
    o('medio_inf', 'Tercios medio e inferior'),
    o('difuso', 'Difuso (todo el esófago)'),
  ];
  EndoApp.finding({
    id: 'x_eso_negro', label: 'Esofagitis necrotizante aguda (esófago negro)', group: G_ESO, where: ['esofago'],
    keywords: 'esofago negro necrosis esofagica aguda gurvits esofagitis necrotizante isquemia',
    fields: [
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'inferior', options: NEGRO_EXT },
      { id: 'limite', label: 'Límite abrupto en la UEG', type: 'bool', default: true, hint: 'Típico: la necrosis se detiene bruscamente en la unión esofagogástrica' },
      { id: 'exudado', label: 'Exudado / friabilidad', type: 'bool', default: true },
      { id: 'sangrado', label: 'Sangrado en napa', type: 'bool', default: false },
      { id: 'estenosis', label: 'Estenosis asociada', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var ext = { inferior: 'el tercio inferior del esófago', medio_inf: 'los tercios medio e inferior del esófago', difuso: 'la totalidad del esófago' }[v.ext] || 'el esófago';
      var extra = [v.exudado ? 'friable, con exudado y áreas de desprendimiento' : '', v.sangrado ? 'con sangrado lento en napa' : ''].filter(has).join(', ');
      return h.join(
        h.sent('Se observa mucosa de coloración negra, circunferencial', extra ? ', ' + extra + ',' : ',', 'que compromete', ext,
          v.limite ? ', con límite abrupto a nivel de la unión esofagogástrica' : ''),
        v.estenosis ? h.sent('Se asocia a estrechez del lumen en el segmento comprometido') : '',
        h.sent('Hallazgos compatibles con esofagitis necrotizante aguda (esófago negro, síndrome de Gurvits)'));
    },
    concl: function (v) {
      var e = { inferior: 'del tercio inferior', medio_inf: 'de los tercios medio e inferior', difuso: 'difusa' }[v.ext] || '';
      return 'Esofagitis necrotizante aguda (esófago negro)' + (e ? ' ' + e : '') + (v.sangrado ? ' con sangrado en napa' : '');
    },
  });

  // ---- Esofagitis actínica ----
  var ACT_SIG = [
    o('eritema', 'Eritema'), o('friabilidad', 'Friabilidad'), o('telangiectasias', 'Telangiectasias'),
    o('erosiones', 'Erosiones'), o('ulceras', 'Úlceras'), o('estenosis', 'Estenosis'),
  ];
  var ACT_TXT = { eritema: 'eritema', friabilidad: 'friabilidad', telangiectasias: 'telangiectasias', erosiones: 'erosiones', ulceras: 'úlceras superficiales', estenosis: 'estrechez concéntrica del lumen' };
  EndoApp.finding({
    id: 'x_eso_actinica', label: 'Esofagitis actínica (post-radioterapia)', group: G_ESO, where: ['esofago'],
    keywords: 'esofagitis actinica radiacion radioterapia radica estenosis telangiectasias',
    fields: [
      { id: 'fase', label: 'Fase', type: 'chips', default: 'aguda', options: [
        o('aguda', 'Aguda', 'Durante o dentro de los 3 meses de la radioterapia: eritema, erosiones, úlceras'),
        o('cronica', 'Crónica', 'Más de 3 meses: telangiectasias, fibrosis y estenosis'),
      ] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['tercio medio'] },
      { id: 'signos', label: 'Hallazgos', type: 'multi', wide: true, default: ['eritema', 'erosiones'], options: ACT_SIG },
      { id: 'diam', label: 'Lumen residual', type: 'size', default: '', show: function (v) { return arr(v.signos).indexOf('estenosis') >= 0; } },
      { id: 'paso', label: 'Paso del endoscopio', type: 'chips', default: 'pasa', show: function (v) { return arr(v.signos).indexOf('estenosis') >= 0; }, options: [
        o('pasa', 'Pasa sin dificultad'), o('resistencia', 'Pasa con resistencia'), o('no', 'No franqueable')] },
    ],
    text: function (v, h) {
      var s = arr(v.signos).map(function (x) { return ACT_TXT[x]; }).filter(has);
      var ubic = en(v.locs);
      var est = arr(v.signos).indexOf('estenosis') >= 0;
      var pl = s.length > 1 || (s.length === 1 && /s(\s|$)/.test(s[0])); // «se observan telangiectasias…, compatibles» (EDA-7)
      var paso = { pasa: 'permite el paso del endoscopio sin dificultad', resistencia: 'permite el paso del endoscopio con leve resistencia', no: 'no permite el paso del endoscopio' }[v.paso] || '';
      return h.join(
        h.sent(ubic ? h.cap(ubic) + ' se observa' + (pl ? 'n' : '') : 'Se observa' + (pl ? 'n' : ''), s.length ? listY(s) : 'alteración de la mucosa', ', en territorio correspondiente al campo de radioterapia',
          ', compatible' + (pl ? 's' : '') + ' con esofagitis actínica', v.fase === 'cronica' ? 'crónica' : (v.fase === 'aguda' ? 'aguda' : '')),
        est ? h.sent('La estrechez', has(v.diam) ? ', con lumen residual estimado de ' + h.mm(v.diam) + ',' : '', paso || 'se aprecia de aspecto fibroso') : '');
    },
    concl: function (v, h) {
      var est = arr(v.signos).indexOf('estenosis') >= 0;
      return 'Esofagitis actínica' + (v.fase === 'cronica' ? ' crónica' : v.fase === 'aguda' ? ' aguda' : '') +
        (has(v.locs) ? ' ' + ('de ' + artList(v.locs)).replace(/^de el /, 'del ') : '') + (est ? ' con estenosis' + (v.paso === 'no' ? ' infranqueable' : '') : '');
    },
    biopsy: function (v) { return 'Esofagitis actínica' + (has(v.locs) ? ' de ' + sinArt(v.locs) : ''); },
  });

  // =====================================================================
  // ESTÓMAGO
  // =====================================================================

  // ---- Anisakiasis ----
  EndoApp.finding({
    id: 'x_anisakiasis', label: 'Anisakiasis gástrica', group: G_EST, where: ['estomago', 'duodeno'],
    keywords: 'anisakis anisakiasis larva parasito pescado crudo ceviche sushi',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'n', label: 'Número', type: 'chips', default: 'una', options: [o('una', 'Una larva'), o('varias', 'Varias larvas')] },
      { id: 'mucosa', label: 'Mucosa en el sitio', type: 'multi', default: ['edema', 'eritema'], options: [
        o('edema', 'Edema'), o('eritema', 'Eritema'), o('erosion', 'Erosión'), o('pliegues', 'Pliegues engrosados', 'Edema submucoso que puede simular lesión subepitelial')] },
      { id: 'extr', label: 'Extracción', type: 'chips', default: 'pinza', options: [
        o('pinza', 'Con pinza de biopsia'), o('pinza_ce', 'Con pinza de cuerpo extraño'), o('no', 'No se extrae')] },
    ],
    text: function (v, h, ctx) {
      var pl = v.n === 'varias';
      var ubic = en(v.loc) || (sec(ctx) === 'duodeno' ? 'en el lumen duodenal' : 'en la cavidad gástrica');
      var muc = arr(v.mucosa).map(function (x) { return { edema: 'edema', eritema: 'eritema', erosion: 'erosión puntiforme', pliegues: 'engrosamiento local de pliegues' }[x]; }).filter(has);
      var extr = v.extr === 'no' ? '' : h.sent(pl ? 'Se extraen las larvas' : 'Se extrae la larva', 'con', v.extr === 'pinza_ce' ? 'pinza de cuerpo extraño' : 'pinza de biopsia', 'y se envía' + (pl ? 'n' : ''), 'para estudio parasitológico');
      return h.join(
        h.sent(h.cap(ubic), pl ? 'se observan larvas blanquecinas, filiformes, de aprox. 2-3 cm, con su extremo cefálico insertado' : 'se observa una larva blanquecina, filiforme, de aprox. 2-3 cm, con su extremo cefálico insertado',
          'en la mucosa', muc.length ? ', rodeada de ' + listY(muc) : '', ', compatible con anisakiasis'),
        extr);
    },
    concl: function (v, h, ctx) {
      return 'Anisakiasis ' + (sec(ctx) === 'duodeno' ? 'duodenal' : 'gástrica') + (v.extr && v.extr !== 'no' ? ', extracción endoscópica de ' + (v.n === 'varias' ? 'larvas' : 'larva') : '');
    },
  });

  // ---- Vólvulo gástrico ----
  EndoApp.finding({
    id: 'x_volvulo_gastrico', label: 'Vólvulo gástrico', group: G_EST, where: ['estomago'],
    keywords: 'volvulo gastrico torsion organoaxial mesenteroaxial hernia paraesofagica reduccion',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'organoaxial', options: [
        o('organoaxial', 'Organoaxial', 'Rotación sobre el eje cardias-píloro: curvatura mayor anterosuperior. Más frecuente, asociado a hernia paraesofágica'),
        o('mesenteroaxial', 'Mesenteroaxial', 'Rotación sobre el eje perpendicular (curvaturas menor-mayor): antro y píloro se desplazan anterosuperiormente'),
        o('mixto', 'No precisable / mixto')] },
      { id: 'hernia', label: 'Asociado a hernia paraesofágica', type: 'bool', nulo: /paraesof|hernia/, default: true },
      { id: 'mucosa', label: 'Mucosa', type: 'chips', default: 'viable', options: MUCOSA },
      { id: 'piloro', label: 'Se alcanza el píloro', type: 'bool', nulo: /pilor/, default: false },
      { id: 'manejo', label: 'Manejo', type: 'chips', default: 'reducido', options: [
        o('reducido', 'Reducción endoscópica lograda', 'Maniobra en J/alfa con insuflación mínima hasta franquear el píloro'),
        o('fallido', 'Reducción no lograda'),
        o('no', 'Sin intento de reducción', 'Ej. signos de isquemia/necrosis: resolución quirúrgica')] },
    ],
    text: function (v, h) {
      var tipo = { organoaxial: 'organoaxial', mesenteroaxial: 'mesenteroaxial' }[v.tipo] || '';
      var s1 = h.sent('Se observa distorsión de la anatomía gástrica, con torsión del estómago y convergencia espiral de los pliegues', v.hernia ? 'a nivel de una hernia paraesofágica' : '',
        ', que dificulta la progresión hacia el antro', tipo ? ', sugerente de vólvulo gástrico ' + tipo : ', sugerente de vólvulo gástrico');
      var s2 = (v.mucosa ? h.sent('Se aprecia', MUC_TXT[v.mucosa] || 'mucosa de aspecto viable') : '');
      var s3 = v.manejo === 'reducido' ? h.sent('Se realiza reducción endoscópica mediante maniobra en J con insuflación mínima, logrando restituir la anatomía', v.piloro ? 'y franquear el píloro' : '') :
        v.manejo === 'fallido' ? h.sent('Se intenta reducción endoscópica, sin lograr restituir la anatomía', v.piloro ? '; se alcanza el píloro' : '') :
        (v.piloro ? h.sent('Se logra alcanzar el píloro') : v.piloro === false ? h.sent('No se logra alcanzar el píloro') : '');
      return h.join(s1, s2, s3);
    },
    concl: function (v) {
      var tipo = { organoaxial: ' organoaxial', mesenteroaxial: ' mesenteroaxial' }[v.tipo] || '';
      var muc = { isquemia: ', con signos de isquemia mucosa', necrosis: ', con signos de necrosis mucosa' }[v.mucosa] || '';
      var m = { reducido: ', reducción endoscópica exitosa', fallido: ', reducción endoscópica no lograda' }[v.manejo] || '';
      return 'Vólvulo gástrico' + tipo + (v.hernia ? ' asociado a hernia paraesofágica' : '') + muc + m;
    },
  });

  // ---- Pliegues gástricos gigantes (Ménétrier / DD) ----
  var PLI_IMP = [
    o('menetrier', 'Ménétrier', 'Gastropatía hipertrófica con hiperplasia foveolar: pliegues gigantes en cuerpo y fondo que respetan el antro, moco abundante, hipoalbuminemia'),
    o('linfoma', 'Infiltración (linfoma / linitis)', 'Pliegues rígidos, poco distensibles, con erosiones o úlceras'),
    o('zollinger', 'Zollinger-Ellison', 'Hipergastrinemia: pliegues engrosados, úlceras múltiples o postbulbares'),
    o('hp', 'Pliegues engrosados'),
    o('ind', 'Indeterminado'),
  ];
  var PLI_IMP_T = { menetrier: 'gastropatía hipertrófica (enfermedad de Ménétrier)', linfoma: 'proceso infiltrativo (linfoma o carcinoma difuso)', zollinger: 'síndrome de Zollinger-Ellison', hp: '' };
  EndoApp.finding({
    id: 'x_pliegues_gigantes', label: 'Pliegues gástricos gigantes (Ménétrier / DD)', group: G_EST, where: ['estomago'],
    keywords: 'menetrier pliegues gigantes engrosados gastropatia hipertrofica hiperplasia foveolar linitis zollinger',
    fields: [
      { id: 'distr', label: 'Distribución', type: 'chips', default: 'cuerpo', options: [
        o('cuerpo', 'Cuerpo y fondo (respeta antro)'), o('cuerpo y fondo', 'Cuerpo y fondo'), o('solo cuerpo', 'Cuerpo'), o('fondo', 'Fondo'), o('antro', 'Antro'), o('difuso', 'Difusa'), o('focal', 'Focal')] },
      { id: 'signos', label: 'Características', type: 'multi', wide: true, default: ['no_aplanan', 'moco'], options: [
        o('no_aplanan', 'No se aplanan con insuflación'), o('cerebriforme', 'Aspecto cerebriforme'),
        o('moco', 'Moco espeso abundante'), o('erosiones', 'Erosiones'), o('rigidez', 'Rigidez / poca distensibilidad', 'Sugiere infiltración (linitis, linfoma)')] },
      { id: 'imp', label: 'Impresión', type: 'chips', default: 'ind', options: PLI_IMP },
      { id: 'bx', label: 'Biopsias', type: 'chips', default: 'macro', options: [
        o('macro', 'Macrobiopsias con asa', 'Biopsia de espesor completo de mucosa: necesaria para el diagnóstico de Ménétrier e infiltración'),
        o('pinza', 'Biopsias con pinza (técnica de biopsia sobre biopsia)'), o('no', 'No se toman')] },
    ],
    text: function (v, h) {
      var d = { cuerpo: 'en cuerpo y fondo gástrico, con respeto del antro', 'cuerpo y fondo': 'en cuerpo y fondo gástrico', 'solo cuerpo': 'en el cuerpo gástrico', fondo: 'en el fondo gástrico', antro: 'en el antro', difuso: 'de distribución difusa', focal: 'de distribución focal' }[v.distr] || '';
      var sig = arr(v.signos);
      var car = [sig.indexOf('cerebriforme') >= 0 ? 'de aspecto cerebriforme' : '', sig.indexOf('no_aplanan') >= 0 ? 'que no se aplanan con la insuflación' : '',
        sig.indexOf('rigidez') >= 0 ? 'con disminución de la distensibilidad de la pared' : ''].filter(has);
      var otros = [sig.indexOf('moco') >= 0 ? 'abundante moco espeso adherente' : '', sig.indexOf('erosiones') >= 0 ? 'erosiones superficiales sobre las crestas' : ''].filter(has);
      var bx = { macro: 'Se toman macrobiopsias con asa de polipectomía.', pinza: 'Se toman biopsias con técnica de biopsia sobre biopsia.' }[v.bx] || '';
      return h.join(
        h.sent('Se observan pliegues gástricos marcadamente engrosados y tortuosos', d, car.length ? ', ' + listY(car) : ''),
        otros.length ? h.sent(otros.length > 1 ? 'Se asocian' : 'Se asocia', listY(otros)) : '',
        PLI_IMP_T[v.imp] ? h.sent('Hallazgos sugerentes de', PLI_IMP_T[v.imp]) : '',
        bx);
    },
    concl: function (v) {
      var t = { menetrier: ', sugerente de enfermedad de Ménétrier', linfoma: ', sugerente de proceso infiltrativo', zollinger: ', sugerente de síndrome de Zollinger-Ellison', hp: '' }[v.imp];
      if (v.imp === 'hp') return 'Pliegues gástricos engrosados';
      return 'Pliegues gástricos gigantes' + (t || ' en estudio');
    },
    biopsy: function () { return 'Pliegues gástricos engrosados'; },
  });

  // ---- Cuerpo extraño gástrico / duodenal ----
  var CE_TIPO = [
    o('moneda', 'Moneda'),
    o('pila', 'Pila de botón', 'Riesgo de lesión por corriente/cáustica: extracción urgente si está en esófago; en estómago, extraer si sintomático, ≥ 20 mm o sin progresión'),
    o('iman', 'Imán(es)', 'Dos o más imanes (o imán + metal): extracción precoz por riesgo de fístula/perforación'),
    o('punzante', 'Objeto punzante', 'Alfiler, aguja, hueso, palillo: extraer con capuchón o sobretubo'),
    o('protesis', 'Prótesis dental'),
    o('largo', 'Objeto largo (> 6 cm)', 'No suele franquear el duodeno: extracción indicada'),
    o('capsula', 'Cápsula endoscópica retenida'),
    o('paquete', 'Paquete de drogas', 'Body packer: NO extraer endoscópicamente (riesgo de rotura)'),
    o('otro', 'Otro'),
  ];
  var CE_NOM = { moneda: 'una moneda', pila: 'una pila de botón', iman: 'imanes', punzante: 'un objeto punzante', protesis: 'una prótesis dental', largo: 'un objeto alargado', capsula: 'una cápsula endoscópica retenida', paquete: 'un paquete de material compatible con transporte de drogas' };
  var CE_C = { moneda: 'moneda', pila: 'pila de botón', iman: 'imanes', punzante: 'objeto punzante', protesis: 'prótesis dental', largo: 'objeto alargado', capsula: 'cápsula endoscópica retenida', paquete: 'paquete de drogas' };
  EndoApp.finding({
    id: 'x_ce_gastroduodenal', label: 'Cuerpo extraño gástrico / duodenal', group: G_EST, where: ['estomago', 'duodeno'],
    keywords: 'cuerpo extraño gastrico duodenal moneda pila boton iman protesis dental alfiler capsula retenida body packer',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'moneda', wide: true, options: CE_TIPO },
      { id: 'otro', label: 'Describir', type: 'text', placeholder: 'ej. llave metálica', show: function (v) { return v.tipo === 'otro'; } },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'lesion', label: 'Lesión mucosa asociada', type: 'chips', default: 'no', options: [
        o('no', 'Sin lesión'), o('erosion', 'Erosión'), o('ulcera', 'Úlcera'), o('perforacion', 'Sospecha de perforación')] },
      { id: 'extr', label: 'Manejo', type: 'chips', default: 'red', options: [
        o('pinza', 'Pinza de cuerpo extraño (diente de ratón / caimán)'), o('asa', 'Asa'), o('red', 'Red (Roth)'), o('canastillo', 'Canastillo'),
        o('no', 'No se extrae')], show: function (v) { return v.tipo !== 'paquete'; } },
      { id: 'proteccion', label: 'Con capuchón / sobretubo', type: 'bool', default: false, show: function (v) { return v.tipo !== 'paquete' && v.extr !== 'no'; } },
    ],
    text: function (v, h, ctx) {
      var nom = v.tipo === 'otro' ? (has(v.otro) ? 'un cuerpo extraño (' + v.otro + ')' : 'un cuerpo extraño') : (CE_NOM[v.tipo] || 'un cuerpo extraño');
      var ubic = en(v.loc) || (sec(ctx) === 'duodeno' ? 'en el lumen duodenal' : 'en el lumen gástrico');
      var les = { erosion: 'Se observa erosión superficial de la mucosa en el sitio de contacto.', ulcera: 'Se observa úlcera de la mucosa en el sitio de contacto.', perforacion: 'Se observa solución de continuidad de la pared, sospechosa de perforación.' }[v.lesion] || (v.lesion === 'no' ? 'La mucosa en el sitio de contacto no presenta lesiones.' : '');
      var dev = { pinza: 'pinza de cuerpo extraño', asa: 'asa de polipectomía', red: 'red de captura', canastillo: 'canastillo' }[v.extr];
      var ex = v.tipo === 'paquete' ? h.sent('No se intenta extracción endoscópica, contraindicada por riesgo de rotura del paquete (body packer)') : v.extr === 'no' ? h.sent('No se realiza extracción') : dev ? h.sent('Se extrae en forma íntegra con', dev, v.proteccion ? ', con protección mediante capuchón/sobretubo' : '', v.lesion === 'perforacion' ? '' : ', sin complicaciones') : '';
      return h.join(h.sent(h.cap(ubic), v.tipo === 'iman' ? 'se identifican' : 'se identifica', nom, has(v.size) ? 'de aprox. ' + h.mm(v.size) : ''), les, ex);
    },
    concl: function (v, h, ctx) {
      var nom = v.tipo === 'otro' ? (has(v.otro) ? v.otro : '') : (CE_C[v.tipo] || '');
      var dev = v.tipo === 'paquete' ? '' : { pinza: 'pinza', asa: 'asa', red: 'red', canastillo: 'canastillo' }[v.extr];
      return 'Cuerpo extraño ' + (sec(ctx) === 'duodeno' ? 'duodenal' : 'gástrico') + (nom ? ' (' + nom + ')' : '') +
        (v.tipo === 'paquete' ? ', extracción endoscópica contraindicada (body packer)' : dev ? ', extraído con ' + dev : v.extr === 'no' ? ', no extraído' : '') +
        ({ ulcera: ', con úlcera de la mucosa en el sitio de contacto', erosion: ', con erosión de la mucosa en el sitio de contacto', perforacion: ', con sospecha de perforación' }[v.lesion] || '');
    },
  });

  // ---- Divertículo gástrico ----
  EndoApp.finding({
    id: 'x_diverticulo_gastrico', label: 'Divertículo gástrico', group: G_EST, where: ['estomago'],
    keywords: 'diverticulo gastrico yuxtacardial fondo pared posterior',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'fondo gástrico (fórnix)', hint: 'Forma típica yuxtacardial: pared posterior del fondo, 2-3 cm bajo la UEG, visible en retrovisión' },
      { id: 'size', label: 'Diámetro de la boca', type: 'size', default: '' },
      { id: 'cont', label: 'Contenido', type: 'chips', default: 'vacio', options: [o('vacio', 'Vacío'), o('restos', 'Restos alimentarios'), o('bezoar', 'Bezoar')] },
      { id: 'mucosa', label: 'Mucosa interior normal', type: 'bool', default: true },
    ],
    text: function (v, h) {
      var yux = /fondo|cardias/.test(String(v.loc || ''));
      var ubic = en(v.loc) || 'en el estómago'; // sin sitio dicho no se supone la pared posterior del fondo (v1.2.80)
      var cont = { vacio: 'sin contenido', restos: 'con restos alimentarios en su interior', bezoar: 'ocupado por material compactado tipo bezoar' }[v.cont] || '';
      return h.sent(h.cap(ubic), yux ? ', en situación yuxtacardial,' : '', 'se observa un divertículo' + (has(v.cont) ? ' de boca amplia' : ''), has(v.size) ? 'de aprox. ' + h.mm(v.size) : '',
        cont ? ', ' + cont : '', v.mucosa && v.cont !== 'bezoar' ? ', con mucosa interior de aspecto normal' : '');
    },
    concl: function (v, h) {
      var yux = /fondo|cardias/.test(String(v.loc || ''));
      return 'Divertículo gástrico' + (yux ? ' yuxtacardial' : (has(v.loc) ? ' en ' + sinArt(v.loc) : '')) + (has(v.size) ? ' de ' + h.mm(v.size) : '');
    },
  });

  // ---- Estómago en cascada ----
  EndoApp.finding({
    id: 'x_cascada', label: 'Estómago en cascada', group: G_EST, where: ['estomago'],
    keywords: 'estomago en cascada fondo posterior variante anatomica',
    fields: [
      { id: 'lago', label: 'Lago retenido en el fondo', type: 'bool', default: false, hint: 'El fondo actúa como reservorio de líquido o alimento' },
      { id: 'completa', label: 'Evaluación completa del fondo', type: 'bool', default: true },
    ],
    text: function (v, h) {
      return h.join(
        h.sent('El fondo gástrico se dispone en situación posterosuperior respecto del cuerpo, con un pliegue transversal que separa ambos compartimentos, configurando un estómago en cascada',
          v.lago ? ', con retención de lago gástrico en el fondo' : ''),
        v.completa ? h.sent('Se logra evaluación completa del fondo mediante retrovisión y aspiración') : h.sent('La evaluación del fondo gástrico es parcial'));
    },
    concl: function (v) { return 'Estómago en cascada (variante anatómica)' + (v.completa ? '' : ', evaluación parcial del fondo'); },
  });

  // =====================================================================
  // DUODENO
  // =====================================================================

  // ---- Pseudomelanosis duodenal ----
  EndoApp.finding({
    id: 'x_pseudomelanosis', label: 'Pseudomelanosis duodenal / gástrica', group: G_DUO, where: ['duodeno', 'estomago'],
    keywords: 'pseudomelanosis duodeni melanosis duodenal pigmento negro sulfuro ferroso hierro erc',
    fields: [
      { id: 'patron', label: 'Patrón', type: 'chips', default: 'puntillado', options: [
        o('puntillado', 'Puntillado fino', 'Puntos negro-parduzcos de 1-2 mm en la punta de las vellosidades'),
        o('parches', 'Parches / moteado')] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: [] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false, hint: 'Depósito de sulfuro ferroso en macrófagos de la lámina propia; benigno. Asociado a ERC, HTA, DM, suplementos de hierro, hidralazina, furosemida' },
    ],
    text: function (v, h, ctx) {
      var ubic = en(v.locs) || (sec(ctx) === 'estomago' ? 'en la mucosa gástrica' : 'en la mucosa del bulbo y la segunda porción duodenal');
      var p = v.patron === 'parches' ? 'pigmentación negro-parduzca en parches' : 'fino puntillado pigmentado negro-parduzco difuso';
      return h.join(
        h.sent(h.cap(ubic), 'se observa', p, ', sin relieve ni alteración de la arquitectura mucosa, sugerente de', sec(ctx) === 'estomago' ? 'pseudomelanosis gástrica' : 'pseudomelanosis duodenal'),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h, ctx) { return sec(ctx) === 'estomago' ? 'Pseudomelanosis gástrica' : 'Pseudomelanosis duodenal'; },
    biopsy: function (v, h, ctx) { return sec(ctx) === 'estomago' ? 'Pigmentación gástrica' : 'Pigmentación duodenal'; },
  });

  // ---- Heterotopia / metaplasia gástrica bulbar ----
  EndoApp.finding({
    id: 'x_heterotopia_bulbar', label: 'Heterotopia / metaplasia gástrica bulbar', group: G_DUO, where: ['duodeno'],
    keywords: 'heterotopia gastrica duodenal bulbo nodulos metaplasia foveolar gastrica',
    fields: [
      { id: 'imp', label: 'Impresión', type: 'chips', default: 'heterotopia', options: [
        o('heterotopia', 'Heterotopia gástrica', 'Nódulos o placas de 1-5 mm, de color y patrón similar a la mucosa gástrica, sin vellosidades; habitualmente en cara anterior del bulbo'),
        o('metaplasia', 'Metaplasia gástrica foveolar', 'Placas aplanadas, blanquecinas, en bulbo con duodenitis péptica; asociada a hipersecreción ácida / H. pylori')] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'bulbo cara anterior' },
      { id: 'n', label: 'Número', type: 'chips', default: 'multiples', options: [o('unico', 'Único'), o('multiples', 'Múltiples')] },
      { id: 'size', label: 'Tamaño máx.', type: 'size', default: '' },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var m = has(v.n) && v.n !== 'unico', nn = !has(v.n); // sin decir cuántos no se inventan «múltiples nódulos»
      var ubic = en(v.loc) || 'en el bulbo duodenal';
      if (nn) return h.join(h.sent(h.cap(ubic), 'se observa mucosa sin patrón velloso' + (v.imp === 'metaplasia' ? ', aplanada y blanquecina' : ', con patrón mucoso de tipo gástrico') + (has(v.size) ? ', de aprox. ' + h.mm(v.size) : '') + ', sugerente de', v.imp === 'metaplasia' ? 'metaplasia gástrica foveolar' : 'heterotopia gástrica'), v.biopsia ? h.sent('Se toman biopsias') : '');
      var noun = v.imp === 'metaplasia' ? (m ? 'múltiples placas aplanadas y blanquecinas' : 'una placa aplanada y blanquecina') : (m ? 'múltiples nódulos sésiles' : 'un nódulo sésil');
      var sz = has(v.size) ? (m ? (v.imp === 'metaplasia' ? ', la mayor de aprox. ' : ', el mayor de aprox. ') : ', de aprox. ') + h.mm(v.size) : '';
      var desc = v.imp === 'metaplasia' ? ', sin patrón velloso, en contexto de mucosa bulbar eritematosa' : ', de superficie lisa, sin patrón velloso y con patrón mucoso de tipo gástrico';
      var imp = v.imp === 'metaplasia' ? 'metaplasia gástrica foveolar' : 'heterotopia gástrica';
      return h.join(h.sent(h.cap(ubic), m ? 'se observan' : 'se observa', noun + sz + desc, ', sugerente' + (m ? 's' : '') + ' de', imp),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h) {
      var m = v.n !== 'unico'; if (!has(v.n)) return 'Mucosa bulbar sugerente de ' + (v.imp === 'metaplasia' ? 'metaplasia gástrica foveolar' : 'heterotopia gástrica');
      return (v.imp === 'metaplasia' ? (m ? 'Placas bulbares' : 'Placa bulbar') + ' sugerente' + (m ? 's' : '') + ' de metaplasia gástrica foveolar' :
        (m ? 'Nódulos bulbares' : 'Nódulo bulbar') + ' sugerente' + (m ? 's' : '') + ' de heterotopia gástrica');
    },
    biopsy: function (v) { return (!has(v.n) ? 'Mucosa bulbar' : v.imp === 'metaplasia' ? 'Placas bulbares' : 'Nódulos bulbares') + (has(v.loc) && !/^bulbo(?: duodenal)?$/.test(v.loc) ? ' de ' + sinArt(v.loc) : ''); },
  });

  // =====================================================================
  // FÍSTULA (todas las secciones luminales)
  // =====================================================================
  var DEST = [
    o('aerea', 'Vía aérea', 'Tráquea o bronquio: tos con la deglución, salida de burbujas con la respiración'),
    o('pleura', 'Pleura / mediastino'),
    o('piel', 'Piel'),
    o('biliar', 'Vía biliar', 'Ej. fístula coledocoduodenal o colecistoduodenal'),
    o('colon', 'Colon'),
    o('delgado', 'Intestino delgado'),
    o('vejiga', 'Vejiga', 'Neumaturia, fecaluria; habitual en diverticulitis o neoplasia de sigmoides'),
    o('vagina', 'Vagina'),
    o('nd', 'No precisada'),
  ];
  var DEST_T = { aerea: 'la vía aérea', pleura: 'el mediastino o la cavidad pleural', piel: 'la piel', biliar: 'la vía biliar', colon: 'el colon', delgado: 'el intestino delgado', vejiga: 'la vejiga', vagina: 'la vagina' };
  var FNAME = {
    esofago: { aerea: 'traqueo/broncoesofágica', pleura: 'esofagopleural/mediastínica', piel: 'esofagocutánea' },
    estomago: { colon: 'gastrocólica', piel: 'gastrocutánea', delgado: 'gastroentérica', biliar: 'colecistogástrica' },
    duodeno: { biliar: 'bilioduodenal', colon: 'duodenocólica', piel: 'duodenocutánea' },
    ileon: { delgado: 'enteroentérica', colon: 'enterocólica', piel: 'enterocutánea', vejiga: 'enterovesical' },
    colon: { vejiga: 'colovesical', vagina: 'colovaginal', piel: 'colocutánea', delgado: 'enterocólica', colon: 'colocólica' },
    recto: { vagina: 'rectovaginal', vejiga: 'rectovesical', piel: 'rectocutánea (perianal)' },
  };
  // Destinos, paredes y causas según el segmento (una definición por grupo de secciones)
  var FIS_K = {
    eso: { id: 'x_fistula_eso', where: ['esofago'], dest: ['aerea', 'pleura', 'piel', 'nd'], pared: ['anterior', 'posterior', 'derecha', 'izquierda'], causa: ['neoplasica', 'quirurgica', 'inflamatoria', 'actinica'] },
    est: { id: 'x_fistula_est', where: ['estomago'], dest: ['colon', 'delgado', 'biliar', 'piel', 'nd'], pared: ['curvatura menor', 'curvatura mayor', 'pared anterior', 'pared posterior'], causa: ['neoplasica', 'quirurgica', 'inflamatoria', 'actinica', 'litiasica'] },
    duo: { id: 'x_fistula_duo', where: ['duodeno'], dest: ['colon', 'delgado', 'biliar', 'piel', 'nd'], pared: ['anterior', 'posterior', 'medial', 'lateral'], causa: ['neoplasica', 'quirurgica', 'inflamatoria', 'actinica', 'litiasica'] },
    low: { id: 'x_fistula', where: ['ileon', 'colon', 'recto'], dest: ['delgado', 'colon', 'vejiga', 'vagina', 'piel', 'nd'], pared: ['anterior', 'posterior', 'derecha', 'izquierda'], causa: ['neoplasica', 'quirurgica', 'inflamatoria', 'actinica'] },
  };
  var FIS_CAUSA = [
    o('neoplasica', 'Neoplásica'), o('quirurgica', 'Posquirúrgica / anastomótica'), o('inflamatoria', 'Inflamatoria (Crohn / diverticular)'),
    o('actinica', 'Post-radioterapia'), o('litiasica', 'Litiásica (biliar)')];
  function paredTxt(p) { return has(p) ? (/^(curvatura|pared)/.test(p) ? 'en la ' + p : 'en la pared ' + p) : ''; }
  function mkFis(k) {
    var K = FIS_K[k], upper = k !== 'low';
    return {
    id: K.id, label: 'Orificio fistuloso (fístula)', group: G_FIS, where: K.where,
    keywords: 'fistula orificio fistuloso traqueoesofagica gastrocolica colovesical rectovaginal enterocutanea bilioduodenal',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'cm', label: 'Distancia (cm)', type: 'num', unit: 'cm', default: '', hint: 'Desde arcada dentaria (EDA) o margen anal (colonoscopia)' },
      { id: 'pared', label: 'Pared', type: 'chips', default: '', options: K.pared },
      { id: 'size', label: 'Diámetro del orificio', type: 'size', default: '' },
      { id: 'dest', label: 'Comunicación con', type: 'chips', default: 'nd', wide: true, options: DEST.filter(function (x) { return K.dest.indexOf(x.v) >= 0; }) },
      { id: 'causa', label: 'Causa probable', type: 'chips', default: '', options: FIS_CAUSA.filter(function (x) { return K.causa.indexOf(x.v) >= 0; }).map(function (x) { return upper && x.v === 'inflamatoria' ? o('inflamatoria', 'Inflamatoria') : x; }) },
      { id: 'signos', label: 'Hallazgos', type: 'multi', default: ['bordes'], options: [
        o('bordes', 'Bordes inflamatorios'), o('infiltrados', 'Bordes infiltrados / irregulares', 'Sugiere origen neoplásico: biopsiar bordes'),
        o('pus', 'Salida de material purulento'), o('bilis', 'Salida de bilis'), o('aire', 'Salida de burbujas'), o('contraste', 'Confirmada con contraste / azul de metileno')] },
    ],
    text: function (v, h, ctx) {
      var s = sec(ctx);
      var ubic = [en(v.loc), refDist(ctx, v.cm), paredTxt(v.pared)].filter(has);
      var ub = ubic.length ? h.cap(ubic.join(', ')) + ',' : '';
      var sg = arr(v.signos);
      var bordes = sg.indexOf('infiltrados') >= 0 ? 'de bordes irregulares e infiltrados' : (sg.indexOf('bordes') >= 0 ? 'de bordes eritematosos y edematosos' : '');
      var salida = [sg.indexOf('pus') >= 0 ? 'material purulento' : '', sg.indexOf('bilis') >= 0 ? 'bilis' : '', sg.indexOf('aire') >= 0 ? 'burbujas de aire' : ''].filter(has);
      var name = (FNAME[s] || {})[v.dest];
      var destT = DEST_T[v.dest];
      var causa = { neoplasica: 'de probable origen neoplásico', quirurgica: 'de origen posquirúrgico', inflamatoria: 'de origen inflamatorio', actinica: 'secundario a radioterapia', litiasica: 'de origen litiásico' }[v.causa] || '';
      var imp = name ? 'compatible con fístula ' + name : (destT ? 'que comunica con ' + destT : '');
      return h.join(
        h.sent(ub, ub ? 'se identifica' : 'Se identifica', 'un orificio fistuloso', has(v.size) ? 'de aprox. ' + h.mm(v.size) : '', bordes ? ', ' + bordes : '',
          salida.length ? ', con salida de ' + listY(salida) : '', imp ? ', ' + imp : '', causa ? ', ' + causa : ''),
        sg.indexOf('contraste') >= 0 ? h.sent('Se confirma el trayecto mediante instilación de medio de contraste/azul de metileno') : '',
        sg.indexOf('infiltrados') >= 0 ? h.sent('Se toman biopsias de los bordes') : '');
    },
    concl: function (v, h, ctx) {
      var s = sec(ctx);
      var name = (FNAME[s] || {})[v.dest];
      var destT = DEST_T[v.dest];
      var l = has(v.loc) ? ' en ' + sinArt(v.loc) + (s === 'esofago' && /^tercio/.test(v.loc) ? ' del esófago' : '') : (ADJ[s] ? ' ' + (s === 'esofago' ? 'esofágico' : s === 'estomago' ? 'gástrico' : s === 'colon' ? 'colónico' : s === 'ileon' ? 'ileal' : s === 'recto' ? 'rectal' : 'duodenal') : '');
      var causa = { neoplasica: ' de probable origen neoplásico', quirurgica: ' posquirúrgica', inflamatoria: ' de origen inflamatorio', actinica: ' post-radioterapia', litiasica: ' litiásica' }[v.causa] || '';
      if (name) return 'Fístula ' + name + causa;
      return 'Orificio fistuloso' + l + (destT ? ' con comunicación hacia ' + destT : '') + (causa ? ',' + causa.replace(' posquirúrgica', ' posquirúrgico').replace(' litiásica', ' litiásico') : '');
    },
    // el texto escribe «Se toman biopsias de los bordes» con bordes infiltrados: crear su frasco (auditoría v1.2.45)
    wantsBx: function (v) { return arr(v.signos).indexOf('infiltrados') >= 0; },
    biopsy: function (v) { return 'Bordes de orificio fistuloso' + (has(v.loc) ? ' de ' + sinArt(v.loc) : ''); },
    };
  }
  ['eso', 'est', 'duo', 'low'].forEach(function (k) { EndoApp.finding(mkFis(k)); });

  // =====================================================================
  // ÍLEON / COLON
  // =====================================================================

  // ---- Ulceración ileocecal (DD Crohn / TBC / Yersinia) ----
  var IC_IMP = [
    o('tbc', 'Tuberculosis', 'Úlceras transversales/circunferenciales, válvula ileocecal deformada y abierta (patulosa), cicatrices atróficas, < 4 segmentos'),
    o('crohn', 'Crohn', 'Úlceras longitudinales/serpiginosas o aftoides, empedrado, lesiones salteadas, compromiso perianal'),
    o('yersinia', 'Yersinia / infecciosa', 'Úlceras aftoides u ovaladas en íleon terminal con nódulos linfoides, cuadro agudo'),
    o('aines', 'AINEs'),
    o('ind', 'Indeterminada'),
  ];
  EndoApp.finding({
    id: 'x_ileocecal', label: 'Ulceración ileocecal (DD Crohn / TBC / Yersinia)', group: G_COL, where: ['ileon', 'colon'],
    keywords: 'ulcera ileocecal valvula tuberculosis intestinal tbc yersinia crohn patulosa',
    fields: [
      { id: 'sitios', label: 'Segmentos', type: 'multi', default: ['válvula ileocecal', 'íleon terminal'], options: ['íleon terminal', 'válvula ileocecal', 'ciego', 'colon ascendente'] },
      { id: 'cuantas', label: 'Cuántas', type: 'chips', default: 'varias', options: [o('una', 'Una'), o('varias', 'Varias')] },
      { id: 'ulc', label: 'Úlceras', type: 'chips', default: 'transversales', options: [
        o('transversales', 'Transversales / circunferenciales', 'Orientadas según el eje transversal: sugieren TBC'),
        o('longitudinales', 'Longitudinales / serpiginosas', 'Sugieren Crohn'),
        o('aftoides', 'Aftoides'),
        o('irregulares', 'Irregulares superficiales')] },
      { id: 'valvula', label: 'Válvula ileocecal', type: 'chips', default: 'conservada', options: [
        o('conservada', 'Conservada'), o('patulosa', 'Deformada y abierta (patulosa)', 'Signo característico de TBC intestinal'), o('estenotica', 'Estenótica')] },
      { id: 'otros', label: 'Otros', type: 'multi', default: [], options: [
        o('nodulos', 'Nódulos / pseudopólipos'), o('cicatrices', 'Cicatrices atróficas'), o('empedrado', 'Empedrado'), o('hnl', 'Hiperplasia linfoide')] },
      { id: 'imp', label: 'Impresión', type: 'chips', default: 'ind', options: IC_IMP },
      { id: 'biopsia', label: 'Biopsias (histología, cultivo y PCR para M. tuberculosis)', type: 'bool', default: false, wide: true },
    ],
    text: function (v, h) {
      var una = v.cuantas === 'una', ulc = (una ? { transversales: 'una úlcera de orientación transversal', longitudinales: 'una úlcera longitudinal de aspecto serpiginoso', aftoides: 'una úlcera aftoide', irregulares: 'una úlcera superficial de bordes irregulares' }
        : { transversales: 'úlceras de orientación transversal, algunas de disposición circunferencial', longitudinales: 'úlceras longitudinales de aspecto serpiginoso', aftoides: 'úlceras aftoides', irregulares: 'úlceras superficiales de bordes irregulares' })[v.ulc] || (una ? 'una úlcera' : 'úlceras');
      var val = { patulosa: 'La válvula ileocecal se aprecia deformada, engrosada y permanentemente abierta (patulosa).', estenotica: 'La válvula ileocecal se aprecia estenótica.' }[v.valvula] || '';
      var ot = arr(v.otros).map(function (x) { return { nodulos: 'nódulos inflamatorios y pseudopólipos', cicatrices: 'cicatrices atróficas con convergencia de pliegues', empedrado: 'patrón en empedrado', hnl: 'hiperplasia nodular linfoide' }[x]; }).filter(has);
      var imp = { tbc: 'tuberculosis intestinal', crohn: 'enfermedad de Crohn', yersinia: 'ileítis infecciosa (Yersinia)', aines: 'enteropatía por AINEs' }[v.imp];
      return h.join(
        h.sent(has(v.sitios) ? 'En ' + artList(v.sitios) : '', (has(v.sitios) ? 'se' : 'Se') + (una ? ' observa' : ' observan'), ulc, has(v.ulc) ? ', con fondo fibrinoso y mucosa circundante edematosa' : ''), // sin la forma dicha, no se describe el fondo (v1.2.80)
        val,
        ot.length ? h.sent(ot.length > 1 ? 'Se asocian' : 'Se asocia', listY(ot)) : '',
        imp ? h.sent('Hallazgos sugerentes de', imp) : h.sent('Hallazgos de etiología a precisar (diagnóstico diferencial entre enfermedad de Crohn, tuberculosis intestinal e infección)'),
        v.biopsia ? h.sent('Se toman biopsias de bordes y lecho para histología, cultivo y PCR para Mycobacterium tuberculosis') : '');
    },
    concl: function (v) {
      var imp = { tbc: ', sugerente de tuberculosis intestinal', crohn: ', sugerente de enfermedad de Crohn', yersinia: ', sugerente de ileítis infecciosa', aines: ', sugerente de enteropatía por AINEs' }[v.imp] || ' en estudio';
      return 'Ulceración ' + (arr(v.sitios).length === 1 && v.sitios[0] === 'íleon terminal' ? 'del íleon terminal' : 'ileocecal') + (v.valvula === 'patulosa' ? ' con válvula patulosa' : '') + imp;
    },
    biopsy: function () { return 'Úlceras ileocecales (histología + cultivo/PCR TBC)'; },
  });

  // ---- Colopatía / enteropatía por fármacos ----
  var FARM = [
    o('aines', 'AINEs', 'Úlceras en sacabocado, de predominio en colon derecho e íleon; diafragmas (membranas circunferenciales delgadas con estenosis concéntrica)'),
    o('checkpoint', 'Inhibidores de checkpoint', 'Ipilimumab, nivolumab, pembrolizumab: colitis de patrón similar a colitis ulcerosa'),
    o('micofenolato', 'Micofenolato'),
    o('kayexalate', 'Resinas (poliestireno sulfonato)', 'Kayexalate/sevelamer: úlceras y necrosis; cristales en biopsia'),
    o('otro', 'Otro'),
  ];
  var FARM_T = { aines: 'antiinflamatorios no esteroidales (AINEs)', checkpoint: 'inhibidores de checkpoint inmunológico', micofenolato: 'micofenolato', kayexalate: 'resinas de intercambio iónico' };
  EndoApp.finding({
    id: 'x_farmacos', label: 'Colopatía / enteropatía por fármacos (AINEs, checkpoint)', group: G_COL, where: ['colon', 'ileon', 'recto'],
    keywords: 'aines colopatia enteropatia diafragmas farmacos medicamentos checkpoint ipilimumab nivolumab pembrolizumab inmunoterapia micofenolato',
    fields: [
      { id: 'farm', label: 'Fármaco sospechado', type: 'chips', default: 'aines', options: FARM },
      { id: 'otro', label: 'Fármaco', type: 'text', show: function (v) { return v.farm === 'otro'; } },
      { id: 'locs', label: 'Segmentos', type: 'locs', default: [] },
      { id: 'les', label: 'Lesiones', type: 'multi', wide: true, default: ['ulceras'], options: [
        o('eritema', 'Eritema / edema'), o('vascular', 'Pérdida del patrón vascular'), o('erosiones', 'Erosiones'),
        o('ulceras', 'Úlceras en sacabocado'), o('diafragmas', 'Diafragmas', 'Membranas circunferenciales finas con lumen central estrecho, patognomónicas de AINEs'),
        o('exudado', 'Exudado / friabilidad')] },
      { id: 'paso', label: 'Diafragma franqueable', type: 'bool', default: true, show: function (v) { return arr(v.les).indexOf('diafragmas') >= 0; } },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false },
    ],
    text: function (v, h, ctx) {
      var L = { eritema: 'eritema y edema', vascular: 'pérdida del patrón vascular', erosiones: 'erosiones', ulceras: 'úlceras superficiales en sacabocado, de bordes netos y fondo limpio', diafragmas: 'diafragmas circunferenciales con estrechez concéntrica del lumen', exudado: 'exudado con friabilidad de la mucosa' };
      var les = arr(v.les).map(function (x) { return L[x]; }).filter(has);
      var ubic = en(v.locs) || (sec(ctx) === 'ileon' ? 'en el íleon terminal' : sec(ctx) === 'recto' ? 'en el recto' : 'en el colon');
      var f = v.farm === 'otro' ? (has(v.otro) ? v.otro : '') : FARM_T[v.farm];
      var dia = arr(v.les).indexOf('diafragmas') >= 0 ? (v.paso ? h.sent('Los diafragmas son franqueables con el endoscopio') : h.sent('El diafragma no es franqueable con el endoscopio')) : '';
      return h.join(
        h.sent(h.cap(ubic), 'se observa' + (les.length === 1 && arr(v.les)[0] === 'vascular' ? '' : 'n'), les.length ? listY(les) : 'alteraciones inflamatorias de la mucosa',
          f ? ', en contexto de uso de ' + f + ', sugerente de toxicidad farmacológica' : ', sugerente de toxicidad farmacológica'),
        dia, v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h, ctx) {
      var org = sec(ctx) === 'ileon' ? 'Enteropatía' : 'Colopatía';
      var f = v.farm === 'aines' ? 'por AINEs' : v.farm === 'checkpoint' ? 'por inhibidores de checkpoint inmunológico' : v.farm === 'micofenolato' ? 'por micofenolato' :
        v.farm === 'kayexalate' ? 'por resinas de intercambio iónico' : (has(v.otro) ? 'por ' + v.otro : 'por fármacos');
      if (v.farm === 'checkpoint' && sec(ctx) !== 'ileon') org = 'Colitis';
      return org + ' ' + f + (arr(v.les).indexOf('diafragmas') >= 0 ? ' con diafragmas' : '');
    },
    biopsy: function (v, h, ctx) { return (sec(ctx) === 'ileon' ? 'Íleon' : 'Colon') + ' (sospecha toxicidad farmacológica)'; },
  });

  // ---- Orificio apendicular ----
  EndoApp.finding({
    id: 'x_apendice', label: 'Orificio apendicular: muñón / pus / mucocele', group: G_COL, where: ['colon'],
    keywords: 'apendice apendicular muñon invertido apendicectomia pus apendicitis mucocele volcan',
    fields: [
      { id: 'tipo', label: 'Hallazgo', type: 'chips', default: 'munon', wide: true, options: [
        o('munon', 'Muñón apendicular invertido', 'Post-apendicectomía: protrusión lisa, cubierta por mucosa normal, en el orificio; simula pólipo, NO resecar'),
        o('pus', 'Salida de pus', 'Sugiere apendicitis / absceso periapendicular'),
        o('volcan', 'Signo del volcán (mucocele)', 'Abombamiento liso y firme del orificio con apertura central y salida de mucus: sugiere mucocele/neoplasia mucinosa apendicular'),
        o('compresion', 'Abombamiento extrínseco del fondo cecal')] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '', show: function (v) { return v.tipo !== 'pus'; } },
      { id: 'cultivo', label: 'Se toma muestra para cultivo', type: 'bool', default: false, show: function (v) { return v.tipo === 'pus'; } },
    ],
    text: function (v, h) {
      var sz = has(v.size) ? 'de aprox. ' + h.mm(v.size) : '';
      if (v.tipo === 'pus') return h.join(h.sent('Se observa salida de material purulento a través del orificio apendicular, con eritema y edema de la mucosa periorificial'), v.cultivo ? h.sent('Se aspira muestra para cultivo') : '');
      if (v.tipo === 'volcan') return h.sent('El orificio apendicular se aprecia abombado, de superficie lisa y consistencia firme', sz, ', con apertura central y salida de mucus (signo del volcán), sugerente de mucocele apendicular');
      if (v.tipo === 'compresion') return h.sent('Se observa abombamiento del fondo cecal en relación al orificio apendicular', sz, ', cubierto por mucosa de aspecto normal, sugerente de compresión extrínseca');
      return h.sent('En el orificio apendicular se observa una protrusión lisa', sz, ', cubierta por mucosa de aspecto normal, compatible con muñón apendicular invertido, en relación con apendicectomía previa');
    },
    concl: function (v, h) {
      return { pus: 'Salida de pus por orificio apendicular', volcan: 'Signo del volcán en orificio apendicular, sugerente de mucocele apendicular', compresion: 'Abombamiento del fondo cecal, sugerente de compresión extrínseca' }[v.tipo] ||
        'Muñón apendicular invertido (variante postquirúrgica)';
    },
  });

  // ---- Lesión subepitelial de íleon terminal (sospecha TNE) ----
  EndoApp.finding({
    id: 'x_ileon_subepitelial', label: 'Lesión subepitelial de íleon (sospecha TNE)', group: G_COL, where: ['ileon'],
    keywords: 'tumor neuroendocrino carcinoide ileal ileon subepitelial net tne',
    numbered: true,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'íleon terminal' },
      { id: 'cm', label: 'Distancia a la válvula', type: 'num', unit: 'cm', default: '' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'n', label: 'Número', type: 'chips', default: 'unica', options: [o('unica', 'Única'), o('multiples', 'Múltiples', 'Los TNE ileales son multifocales hasta en un tercio de los casos')] },
      { id: 'aspecto', label: 'Aspecto', type: 'multi', default: ['amarillento'], options: [
        o('amarillento', 'Amarillento'), o('umbilicacion', 'Umbilicación / ulceración central'), o('vasos', 'Vasos dilatados en superficie'), o('firme', 'Firme a la palpación con pinza')] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var m = v.n === 'multiples';
      var ubic = [en(v.loc) || 'En el íleon terminal', has(v.cm) ? 'a ' + n(v.cm) + ' cm de la válvula ileocecal' : ''].filter(has).join(', ');
      var A = { amarillento: 'de coloración amarillenta', umbilicacion: 'con umbilicación central', vasos: 'con vasos dilatados en su superficie', firme: 'de consistencia firme a la palpación con pinza' };
      var asp = arr(v.aspecto).map(function (x) { return A[x]; }).filter(has);
      return h.join(
        h.sent(h.cap(ubic) + ',', m ? 'se observan múltiples lesiones subepiteliales sésiles' : 'se observa una lesión subepitelial sésil', h.tag(v),
          has(v.size) ? (m ? ', la mayor de aprox. ' : ', de aprox. ') + h.mm(v.size) : '', ', cubierta' + (m ? 's' : '') + ' por mucosa de aspecto normal',
          asp.length ? ', ' + listY(asp) : '', ', sugerente' + (m ? 's' : '') + ' de tumor neuroendocrino'),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h) {
      var m = v.n === 'multiples';
      return (m ? 'Lesiones subepiteliales' : 'Lesión subepitelial') + (has(v.loc) && v.loc !== 'íleon terminal' ? ' en ' + sinArt(v.loc) : ' de íleon terminal') + (has(v.size) ? ' de ' + h.mm(v.size) : '') + (h.tag(v) ? ' ' + h.tag(v) : '') + ', sugerente' + (m ? 's' : '') + ' de TNE';
    },
    biopsy: function (v, h) { return 'Lesión subepitelial de íleon' + (h.tag(v) ? ' ' + h.tag(v) : ''); },
  });

  // ---- Invaginación ----
  EndoApp.finding({
    id: 'x_invaginacion', label: 'Invaginación (intususcepción)', group: G_COL, where: ['colon', 'ileon'],
    keywords: 'invaginacion intususcepcion ileocolica colocolica cabeza lipoma',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'ileocolica', options: [o('ileocolica', 'Ileocólica'), o('colocolica', 'Colocólica'), o('ileoileal', 'Ileoileal')] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: '' },
      { id: 'cabeza', label: 'Cabeza de invaginación', type: 'chips', default: 'nd', options: [
        o('neoplasica', 'Lesión de aspecto neoplásico', 'En adultos, ~65% tiene causa orgánica, frecuentemente neoplásica'),
        o('lipoma', 'Lipoma'), o('polipo', 'Pólipo'), o('nd', 'Sin causa evidente')] },
      { id: 'mucosa', label: 'Mucosa', type: 'chips', default: 'congestiva', options: MUCOSA },
      { id: 'reduce', label: 'Se reduce con insuflación', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var t = { ileocolica: 'ileocólica', colocolica: 'colocólica', ileoileal: 'ileoileal' }[v.tipo] || '';
      var cab = { neoplasica: 'una lesión de aspecto neoplásico', lipoma: 'una lesión subepitelial de aspecto lipomatoso', polipo: 'una lesión polipoidea' }[v.cabeza];
      return h.join(
        h.sent(en(v.loc) ? h.cap(en(v.loc)) + ' se' : 'Se', 'observa un segmento intestinal invaginado en el lumen, con pliegues edematosos y convergentes, compatible con invaginación', t),
        cab ? h.sent('Se identifica como cabeza de invaginación', cab) : h.sent('No se identifica lesión que actúe como cabeza de invaginación'),
        (v.mucosa ? h.sent('Se aprecia', MUC_TXT[v.mucosa] || 'mucosa de aspecto viable') : ''),
        v.reduce ? h.sent('La invaginación se reduce parcialmente con la insuflación') : '');
    },
    concl: function (v) {
      var t = { ileocolica: ' ileocólica', colocolica: ' colocólica', ileoileal: ' ileoileal' }[v.tipo] || '';
      var cab = { neoplasica: ', con cabeza de aspecto neoplásico', lipoma: ', secundaria a lipoma', polipo: ', secundaria a pólipo' }[v.cabeza] || '';
      var muc = { isquemia: ', con signos de isquemia', necrosis: ', con signos de necrosis' }[v.mucosa] || '';
      return 'Invaginación' + t + cab + muc;
    },
  });

  // =====================================================================
  // RECTO
  // =====================================================================

  // ---- Prolapso rectal / mucoso ----
  EndoApp.finding({
    id: 'x_prolapso_rectal', label: 'Prolapso rectal / mucoso', group: G_ANO, where: ['recto'],
    keywords: 'prolapso rectal mucoso intususcepcion rectorrectal procidencia sindrome prolapso mucoso',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'mucoso', options: [
        o('mucoso', 'Prolapso mucoso', 'Protrusión de mucosa rectal (pared anterior) con el pujo, pliegues radiales'),
        o('completo', 'Prolapso rectal completo', 'Protrusión de todo el espesor de la pared, pliegues concéntricos'),
        o('interno', 'Intususcepción rectorrectal (interna)', 'Invaginación de la pared rectal sin exteriorización')] },
      { id: 'pared', label: 'Pared', type: 'chips', default: 'anterior', options: ['anterior', 'posterior', 'circunferencial'], show: function (v) { return v.tipo !== 'completo'; } },
      { id: 'signos', label: 'Mucosa', type: 'multi', default: ['eritema'], options: [
        o('eritema', 'Eritema y edema'), o('erosiones', 'Erosiones'), o('ulcera', 'Úlcera', 'Síndrome de úlcera rectal solitaria asociado'), o('polipo', 'Pólipo inflamatorio (cap)')] },
      { id: 'pujo', label: 'Evidenciado con el pujo / en retrovisión', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var t = { mucoso: 'prolapso de la mucosa rectal', completo: 'prolapso rectal de espesor completo, con pliegues concéntricos', interno: 'intususcepción rectorrectal' }[v.tipo] || 'prolapso rectal';
      var p = v.tipo === 'completo' ? '' : v.pared === 'circunferencial' ? 'circunferencial' : (has(v.pared) ? 'de la pared ' + v.pared : '');
      var S = { eritema: 'eritema y edema', erosiones: 'erosiones', ulcera: 'una úlcera superficial', polipo: 'un pólipo de aspecto inflamatorio' };
      var sg = arr(v.signos).map(function (x) { return S[x]; }).filter(has);
      return h.join(
        h.sent(v.pujo ? 'Con el pujo y en retrovisión se evidencia' : 'Se evidencia', t, p),
        sg.length ? h.sent('La mucosa del segmento prolapsado presenta', listY(sg)) : '');
    },
    concl: function (v) {
      var t = { mucoso: 'Prolapso mucoso rectal', completo: 'Prolapso rectal completo', interno: 'Intususcepción rectorrectal' }[v.tipo] || 'Prolapso rectal';
      return t + (v.tipo === 'completo' ? '' : v.pared === 'circunferencial' ? ' circunferencial' : has(v.pared) ? ' de pared ' + v.pared : '') + (arr(v.signos).indexOf('ulcera') >= 0 ? ' con úlcera' : '');
    },
  });

  // ---- Várices rectales / colopatía portal ----
  EndoApp.finding({
    id: 'x_varices_rectales', label: 'Várices rectales / colopatía portal hipertensiva', group: G_ANO, where: ['recto', 'colon'],
    keywords: 'varices rectales anorrectales ectopicas colopatia portal hipertensiva cirrosis',
    fields: [
      { id: 'tipo', label: 'Hallazgo', type: 'chips', default: 'varices', options: [
        o('varices', 'Várices rectales', 'Venas submucosas tortuosas, azuladas, que no se colapsan, se extienden más de 4 cm sobre la línea pectínea; a diferencia de hemorroides, no protruyen desde el canal anal'),
        o('colopatia', 'Colopatía portal hipertensiva', 'Eritema, patrón en mosaico, lesiones vasculares tipo angiectasia y/o puntos rojos en contexto de hipertensión portal')] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: [] },
      { id: 'tam', label: 'Tamaño', type: 'chips', default: 'pequeñas', show: function (v) { return v.tipo === 'varices'; }, options: [o('pequeñas', 'Pequeñas'), o('grandes', 'Grandes / tortuosas')] },
      { id: 'rojos', label: 'Signos rojos', type: 'bool', nulo: /roj/, default: false },
      { id: 'sangrado', label: 'Sangrado activo', type: 'bool', default: false },
    ],
    text: function (v, h, ctx) {
      var col = sec(ctx) === 'colon';
      var ubic = en(v.locs) || (col ? 'en el colon' : 'en el recto');
      if (v.tipo === 'colopatia') {
        return h.join(
          h.sent(h.cap(ubic), 'se observa eritema de la mucosa con patrón en mosaico y lesiones vasculares puntiformes', v.rojos ? ', con puntos rojos' : '', ', compatible con colopatía portal hipertensiva'),
          v.sangrado ? h.sent('Se aprecia sangrado activo en napa') : '');
      }
      return h.join(
        h.sent(h.cap(ubic), 'se observan', v.tam === 'grandes' ? 'cordones venosos submucosos grandes y tortuosos' : 'cordones venosos submucosos pequeños', ', de coloración azulada, que no se colapsan con la insuflación',
          col ? '' : ', extendidos por sobre la línea pectínea', v.rojos ? ', con signos rojos' : v.rojos === null ? '' : ', sin signos rojos', col ? ', compatibles con várices colónicas (ectópicas)' : ', compatibles con várices rectales'),
        v.sangrado ? h.sent('Se observa sangrado activo desde una de ellas') : '');
    },
    concl: function (v, h, ctx) {
      if (v.tipo === 'colopatia') return 'Colopatía portal hipertensiva' + (v.sangrado ? ' con sangrado activo' : '');
      return (sec(ctx) === 'colon' ? 'Várices colónicas' : 'Várices rectales') + (has(v.locs) ? ' de ' + sinArt(v.locs) : '') + (v.tam === 'grandes' ? ' grandes' : v.tam === 'pequeñas' ? ' pequeñas' : '') + (v.rojos ? ' con signos rojos' : '') + (v.sangrado ? ', con sangrado activo' : '');
    },
  });
})();

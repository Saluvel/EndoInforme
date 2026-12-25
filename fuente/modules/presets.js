// Plantillas pre-escritas (agente revisor). Solo ids y valores de campo existentes en los módulos.
// state = { sections: { <secId>: { v:{...}, findings:[{ fid, ask:[...], v:{...} }], on? } }, frascos:[{ sitio, n }] }
// group = título bajo el que aparece en el inicio y en el diálogo Plantillas · kw = sinónimos para el buscador
// ask = datos del hallazgo que la plantilla NO puede saber. Vacío → la app dice «Falta por llenar»;
//       con valor de ejemplo → queda «por confirmar» hasta que el médico lo toque. Regla: ninguna medida (mm, cm, mL,
//       n.º de bandas o de clips, puntajes) viene escrita de fábrica; se pide. (Lucho pidió mejorar plantillas, 2026-12-22)
(function () {
  'use strict';

  // Sydney en 1 frasco por defecto (preferencia de Lucho, v1.2.8); 2, 3 o 5 frascos se eligen en Biopsias
  var SYDNEY = [
    { sitio: 'protocolo Sydney: antro (Sydney 1-2), incisura angularis/ángulo (Sydney 3) y cuerpo (Sydney 4-5)', n: 5 }
  ];
  // Enfermedad celíaca: bulbo en frasco aparte + segunda porción
  var DUO = [{ sitio: 'bulbo duodenal', n: 2 }, { sitio: 'segunda porción duodenal', n: 4 }];
  // Esofagitis eosinofílica: ≥ 6 biopsias, distales y proximales en frascos separados (ESGE 2021, doi 10.1055/a-1611-5091)
  var EOE = [{ sitio: 'esófago distal', n: 3 }, { sitio: 'esófago medio y proximal', n: 3 }];
  // Colitis microscópica: 2 de colon derecho y 2 de izquierdo en frascos separados (ESGE 2021, doi 10.1055/a-1671-6336)
  var MICRO = [{ sitio: 'colon derecho', n: 2 }, { sitio: 'colon izquierdo', n: 2 }];
  var EGGIM0 = { eggim_on: true, eg_ame: '0', eg_ama: '0', eg_inc: '0', eg_cme: '0', eg_cma: '0' };
  var NBI = ['luz blanca HD', 'NBI'];
  // Indicaciones al alta de colonoscopia: las de fábrica + intervalo de control redactado según hallazgos
  var ALTA_COL = { on: true, v: { ind: ['liviano', 'sedacion', 'urgencia', 'control'], control: 'auto' } };
  var ALTA_HOSP = { on: true, v: { paciente: 'hosp', auto_tx: true } };
  var ALTA_AMB = { on: true, v: { paciente: 'amb', auto_tx: true } };
  var PEG = { prep: 'polietilenglicol (PEG)', prep_reg: 'en dosis fraccionada' }; // Boston vacío: lo marca el médico en cada examen (Lucho, 2026-11-28)
  var URE = { v: { ureasa: '', ureasa_sitio: ['antro', 'cuerpo'] } };
  function merge() {
    var o = {};
    for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k]; }
    return o;
  }
  function F(fid, v, ask) { var f = { fid: fid, v: v || {} }; if (ask) f.ask = ask; return f; }
  function S(findings, v) { return { v: v || {}, findings: [].concat(findings) }; }
  function con(ex, frascos) { return frascos.map(function (f) { return { sitio: f.sitio, n: f.n, ex: ex }; }); }

  var group = '', exam = 'eda';
  function P(id, label, kw, sections, frascos) {
    EndoApp.preset({ id: id, label: label, group: group, kw: kw, exam: exam, state: { sections: sections, frascos: frascos || [] } });
  }
  function eda(ind, v) { return { v: merge({ indicacion: ind }, v) }; }
  function col(ind, v) { return { v: merge(PEG, { indic: ind }, v) }; }

  // Plantillas por ESCENARIO: nombre genérico + entre paréntesis lo que trae. Se ajustan con clics
  // y cada una se puede "Editar" desde el inicio para guardar la versión propia.

  // =====================================================================================
  // ENDOSCOPIA DIGESTIVA ALTA
  // =====================================================================================
  group = 'Estudio y tamizaje';
  P('pre_eda_dispepsia', 'Dispepsia (Sydney, ureasa)', 'dolor epigastrico epigastralgia gastritis helicobacter pylori',
    { eda_datos: eda(['dispepsia']), eda_proc: URE }, SYDNEY);
  P('pre_eda_erge', 'Reflujo gastroesofágico (Hill, línea Z)', 'erge pirosis regurgitacion acidez',
    { eda_datos: eda(['ERGE']) });
  P('pre_eda_screening_normal', 'Tamizaje gástrico (Kimura, EGGIM, RAC)', 'screening cancer gastrico chequeo antecedente familiar',
    { eda_datos: eda(['screening'], { tecnica: NBI }), estomago: { v: merge(EGGIM0, { kimura: 'C-0', rac: 'presente' }) }, eda_proc: URE }, SYDNEY);
  // v1.2.45 (Lucho): también Sydney (orden del recorrido: estómago antes que duodeno)
  P('pre_eda_anemia_celiaca', 'Anemia o sospecha celíaca (Sydney, biopsias duodenales)', 'ferropenia celiaquia',
    { eda_datos: eda(['anemia', 'celiaca']) }, SYDNEY.concat(DUO));
  P('pre_eda_diarrea', 'Diarrea crónica o baja de peso (biopsias duodenales)', 'malabsorcion giardia enteropatia',
    { eda_datos: eda(['diarrea']) }, DUO);
  P('pre_eda_disfagia', 'Disfagia sin lesión visible (biopsias distales y proximales)', 'atragantamiento eosinofilica eoe',
    { eda_datos: eda(['disfagia']) }, EOE);
  P('pre_eda_post_erradicacion', 'Control de erradicación (Sydney, ureasa)', 'helicobacter pylori',
    { eda_datos: eda(['erradicacion']), eda_proc: URE }, SYDNEY);
  P('pre_eda_preop_bariatrica', 'Antes de cirugía bariátrica (Hill, Sydney, ureasa)', 'preoperatorio obesidad manga bypass',
    { eda_datos: eda([], { indicacion_otra: 'Evaluación previa a cirugía bariátrica' }), eda_proc: URE }, SYDNEY);

  // Hemorragia digestiva alta: una plantilla por sitio de la fuente (v1.2.50, Lucho: no asumir duodeno).
  // Cada una trae la lesión ya en su órgano; si la fuente resulta estar en otro, el selector «Órgano» de la tarjeta la mueve.
  group = 'Sangrado y várices';
  var RIESGO = S(F('hem_riesgo'));
  var SANGRE = { contenido: 'hematina', tor_ep: '', tor_a: '' };
  var TX_ULC = { forrest: 'IIa', size: '', numero: 'unica', prof: 'excavada', etiol: 'peptica', tx: ['adrenalina', 'clips'], adr_dil: '1:10.000', adr_ml: '', clips_n: '', tx_res: 'hemostasia' };
  P('pre_eda_hda_ulcera_gastrica', 'Sangrado digestivo alto: úlcera gástrica (Forrest, hemostasia)', 'hda hematemesis melena',
    { eda_datos: eda(['HDA']), estomago: S(F('hem_ulcera', merge(TX_ULC, { loc: 'antro', pared_g: 'curvatura menor' }), ['forrest', 'loc', 'pared_g', 'size', 'tx']), SANGRE), eda_proc: RIESGO, alta: ALTA_HOSP });
  // (conserva el id antiguo: las versiones propias guardadas desde esta plantilla siguen funcionando)
  P('pre_eda_hda_forrest_iia', 'Sangrado digestivo alto: úlcera duodenal (Forrest, hemostasia)', 'hda hematemesis melena bulbo',
    { eda_datos: eda(['HDA']), estomago: { v: SANGRE }, duodeno: S(F('hem_ulcera', merge(TX_ULC, { loc: 'bulbo cara posterior' }), ['forrest', 'loc', 'size', 'tx']), { inmersion: false }), eda_proc: RIESGO, alta: ALTA_HOSP });
  // Fuente aún no definida: solo la sangre en el estómago; al agregar la lesión donde esté, desaparece "no se identifica fuente"
  P('pre_eda_hda_sin_fuente', 'Sangrado digestivo alto: fuente por definir (restos hemáticos)', 'hda hematemesis melena',
    { eda_datos: eda(['HDA']), estomago: S(F('hem_sangrado', { tipo: ['restos hemáticos'], cant: 'moderada' }, ['cant'])), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_varices_ligadura', 'Sangrado variceal esofágico (várices, ligadura)', 'hda cirrosis bandas',
    { eda_datos: eda(['HDA']),
      esofago: S(F('hem_varices_eso', { tam: 'grandes', ext: 'tercios medio e inferior', cordones: '', rojos: [], color: '', txv: ['ligadura'], bandas: '' }, ['tam', 'ext', 'rojos', 'bandas'])),
      estomago: S(F('est_gph', { sev: 'leve' }, ['sev'])), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_varices_gastricas', 'Sangrado variceal gástrico (Sarin, cianoacrilato)', 'hda cirrosis fundicas gov igv',
    { eda_datos: eda(['HDA']),
      estomago: S([F('hem_varices_gas', { sarin: 'GOV2', sangrado: 'pezon', txg: ['ciano'], ciano_ml: '' }, ['sarin', 'sangrado', 'ciano_ml']), F('est_gph', { sev: 'leve' }, ['sev'])]), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_mallory', 'Mallory-Weiss (desgarro, estigmas)', 'hda vomitos laceracion',
    { eda_datos: eda(['HDA']), esofago: S(F('hem_mallory', { estado: 'fibrina', size: '' }, ['estado', 'size'])), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_dieulafoy', 'Dieulafoy gástrico (hemostasia)', 'hda vaso',
    { eda_datos: eda(['HDA']), estomago: S(F('hem_dieulafoy', { estado: 'vaso', tx: ['adrenalina', 'clips'], clips_n: '', tx_res: 'hemostasia' }, ['estado', 'loc', 'tx']), SANGRE), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_gave_apc', 'Ectasia vascular antral, GAVE (argón plasma)', 'estomago en sandia apc anemia',
    { eda_datos: eda(['anemia']), estomago: S(F('hem_gave', { patron: 'estriado', ext: 'antro', tx: ['apc'], sesion: '', tx_res: 'sin_inc' }, ['patron', 'ext', 'sangrado'])), alta: ALTA_AMB });
  P('pre_eda_angiectasias', 'Angiectasias gástricas o duodenales (argón plasma)', 'angiodisplasias apc anemia',
    { eda_datos: eda(['anemia']), estomago: S(F('hem_angiectasia', { numero: 'pocas', tx: ['apc'], tx_res: 'sin_inc' }, ['numero', 'locs', 'sangrado'])), alta: ALTA_AMB });
  P('pre_eda_urgencia_uci', 'Urgencia / UCI (HDA, intubado)', 'ventilacion mecanica sangrado',
    { eda_datos: eda(['HDA'], { contexto: 'UCI', intubado: true, sed_anest: 'equipo UCI', eritro: true, sedacion: [] }), estomago: S(F('hem_sangrado', { tipo: ['restos hemáticos'], cant: 'moderada' }, ['cant'])), eda_proc: RIESGO, alta: ALTA_HOSP });
  P('pre_eda_ligadura_programada', 'Ligadura programada de várices (sesión, bandas)', 'cirrosis control',
    { eda_datos: eda(['varices_ctrl']), esofago: S(F('hem_varices_eso', { estado: 'remanentes', tam: 'medianas', ext: 'tercio inferior', txv: ['ligadura'], bandas: '', sesion: '' }, ['tam', 'ext', 'rojos', 'bandas'])), alta: ALTA_AMB });
  P('pre_eda_tamizaje_varices', 'Tamizaje de várices / pre-trasplante (Sarin, GPH)', 'cirrosis dano hepatico cronico',
    { eda_datos: eda(['varices']), esofago: { v: { sinVarices: true } } });

  group = 'Esófago';
  P('pre_eda_esofagitis', 'Esofagitis erosiva y hernia hiatal (Los Ángeles, Hill)', 'erge reflujo',
    { eda_datos: eda(['ERGE']), esofago: S([F('eso_esofagitis_la', { grado: '' }, ['grado']), F('eso_hernia_hiatal', { tipo: 'I', z: '', pinz: '' }, ['tipo'])], { relacion: 'hernia' }), estomago: { v: { hill: 'III' } } });
  P('pre_eda_barrett_seattle', 'Esófago de Barrett (Praga, Seattle)', 'metaplasia intestinal vigilancia',
    { eda_datos: eda([], { indicacion_otra: 'Vigilancia de esófago de Barrett', tecnica: NBI }), esofago: S(F('eso_barrett', { c: '', m: '', pliegues: '', lesion: 'no', biopsias: 'seattle' }, ['c', 'm', 'lesion', 'biopsias']), { relacion: 'barrett' }) },
    [{ sitio: 'esófago de Barrett, protocolo de Seattle', n: '', de: 'eso_barrett' }]); // n.º de muestras según la extensión que se mida
  P('pre_eda_eoe', 'Esofagitis eosinofílica (EREFS, biopsias)', 'eoe disfagia anillos surcos',
    { eda_datos: eda(['disfagia']), esofago: S(F('eso_eoe', { biopsia: true }, ['edema', 'anillos', 'exudados', 'surcos', 'estenosis'])) }, EOE);
  P('pre_eda_candidiasis', 'Candidiasis esofágica (Kodsi)', 'candida hongos odinofagia placas',
    { eda_datos: eda(['disfagia']), esofago: S(F('eso_candidiasis', { grado: '', locs: ['tercio medio', 'tercio inferior'] }, ['grado', 'locs'])) });
  P('pre_eda_estenosis_dilatacion', 'Estenosis esofágica (dilatación con balón)', 'peptica anastomotica disfagia tts savary',
    { eda_datos: eda(['disfagia']), esofago: S(F('eso_estenosis', { diam: '', paso: 'resistencia' }, ['etiologia', 'loc', 'diam', 'paso'])),
      eda_proc: S(F('tx_dilatacion', { metodo: 'tts', loc: '', d_ini: '', d_fin: '' }, ['metodo', 'd_fin', 'desgarro'])), alta: ALTA_AMB });
  P('pre_eda_acalasia', 'Sospecha de acalasia (dilatación, resistencia en la UEG)', 'megaesofago disfagia',
    { eda_datos: eda(['disfagia']), esofago: S(F('eso_acalasia', {}, ['signos'])) });
  P('pre_eda_post_miotomia', 'Control de miotomía (POEM, Heller)', 'acalasia',
    { eda_datos: eda([], { indicacion_otra: 'Control posterior a miotomía por acalasia' }), esofago: S(F('eso_post_miotomia', {}, ['tipo', 'ueg', 'lumen', 'esofagitis'])) });
  P('pre_eda_cuerpo_extrano', 'Cuerpo extraño (bolo, pila, extracción)', 'impactacion alimentaria moneda',
    // impactación alimentaria: biopsias para descartar esofagitis eosinofílica
    { eda_datos: eda(['cuerpo']), esofago: S(F('eso_cuerpo_extrano', { tipo: 'bolo', loc: 'tercio inferior', manejo: 'push', mucosa: 'indemne' }, ['tipo', 'loc', 'manejo', 'mucosa'])) }, EOE.map(function (f) { return { sitio: f.sitio, n: f.n, de: 'eso_cuerpo_extrano' }; }));
  P('pre_eda_causticos', 'Ingesta de cáusticos (Zargar esófago y estómago)', 'cloro soda',
    { eda_datos: eda(['causticos']), esofago: S(F('eso_caustica', { grado: 'IIa', locs: ['tercio medio', 'tercio inferior'] }, ['grado', 'locs'])),
      estomago: S(F('est_caustica', { grado: 'I', locs: ['antro'] }, ['grado', 'locs'])), alta: { on: true, v: { paciente: 'hosp', ind: ['urgencia', 'control'] } } });
  P('pre_eda_neo_esofago', 'Neoplasia esofágica (Siewert, biopsias)', 'cancer tumor escamoso adenocarcinoma',
    { eda_datos: eda(['disfagia']), esofago: S(F('les_neo_esofagica_avanzada', { circ: '', cmd: '', cmh: '' }, ['forma', 'loc', 'cmd', 'cmh', 'circ', 'estenosis'])) });

  group = 'Estómago y duodeno';
  P('pre_eda_gastropatia', 'Gastropatía eritematosa o erosiva (Sydney, ureasa)', 'gastritis dispepsia erosiones',
    { eda_datos: eda(['dispepsia']), estomago: S(F('est_gastropatia', { tipo: 'eritematosa', distr: 'antral', sev: 'leve' }, ['tipo', 'distr', 'sev'])), eda_proc: URE }, SYDNEY);
  P('pre_eda_atrofia_mi', 'Atrofia y metaplasia gástrica (Kimura, EGGIM, Sydney)', 'gastritis cronica olga olgim vigilancia lesiones precursoras',
    { eda_datos: eda(['metaplasia'], { tecnica: NBI }), estomago: merge(S([], merge(EGGIM0, { kimura: '', eg_ame: '', eg_ama: '', eg_inc: '', eg_cme: '', eg_cma: '' })), { ask: ['kimura', 'eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'] }) }, SYDNEY);
  P('pre_eda_ulcera_peptica', 'Úlcera péptica sin sangrado (Forrest III, biopsias)', 'gastrica duodenal ulcus',
    { eda_datos: eda(['dolor']), estomago: S(F('hem_ulcera', { forrest: 'III', hda: 'no', loc: 'antro', pared_g: 'curvatura menor', size: '', bx: true }, ['loc', 'pared_g', 'size', 'bordes', 'bx'])), eda_proc: URE });
  P('pre_eda_ulcera_control', 'Control de cicatrización de úlcera (Sakita)', 'cicatriz ulcus gastrica',
    { eda_datos: eda(['ulcera']), estomago: S(F('hem_ulcera', { forrest: 'III', hda: 'no', sakita: 'S1', loc: 'antro', pared_g: 'curvatura menor', size: '' }, ['sakita', 'loc', 'pared_g'])), eda_proc: URE });
  P('pre_eda_duodenitis', 'Duodenitis erosiva (ureasa)', 'bulbitis erosiones',
    { eda_datos: eda(['dispepsia']), duodeno: S(F('duo_erosiones')), eda_proc: URE });
  P('pre_eda_polipos_gastricos', 'Pólipos gástricos (París, biopsia o polipectomía)', 'glandulas fundicas hiperplasico adenoma',
    { eda_datos: eda(['dispepsia']), estomago: S(F('les_polipo_gastrico', { size: '' }, ['tipo', 'n', 'locs', 'size', 'paris', 'tx'])) });
  P('pre_eda_lesion_superficial', 'Lesión superficial gástrica (París, NBI, biopsia dirigida)', 'cancer temprano incipiente displasia early',
    { eda_datos: eda(['screening'], { tecnica: NBI }), estomago: S(F('les_sup_gastrica', { size: '', paris: '', ev: 'nbi', color: '', dl: '', mv: '', ms: '' }, ['loc', 'pared', 'size', 'paris', 'color', 'dl', 'mv', 'ms', 'ul'])) });
  P('pre_eda_neo_gastrica', 'Neoplasia gástrica avanzada (Borrmann, biopsias)', 'cancer tumor adenocarcinoma',
    { eda_datos: eda(['peso']), estomago: S(F('les_neo_gastrica_avanzada', { borrmann: '', circ: '', size: '' }, ['borrmann', 'loc', 'hasta', 'pared', 'circ', 'estenosis'])) });
  P('pre_eda_subepitelial', 'Lesión subepitelial (tamaño, cojín, ecoendoscopia)', 'gist lipoma leiomioma submucosa',
    { eda_datos: eda(['dispepsia']), estomago: S(F('les_subepitelial', { size: '' }, ['loc', 'pared', 'size', 'mucosa'])) });

  // Paciente operado: bypass en Y de Roux (sin antro, píloro ni duodeno accesibles), manga y otras
  group = 'Estómago o esófago operado';
  P('pre_eda_bypass_ryg', 'Bypass gástrico en Y de Roux', 'bariatrica anastomosis gastroyeyunal',
    { eda_datos: eda(['bariatrica']), estomago: S(F('est_bypass')) });
  P('pre_eda_ulcera_marginal', 'Bypass gástrico con úlcera marginal (Forrest)', 'bariatrica anastomosis gastroyeyunal ulcera anastomotica',
    { eda_datos: eda(['bariatrica']), estomago: S([F('est_bypass'), F('est_ulcera_marginal', { size: '' }, ['lado', 'size', 'forrest'])]) });
  P('pre_eda_bypass_ulcera_marginal', 'Gastrectomía en manga (sleeve)', 'bariatrica', // (el id viejo se conserva: hay versiones propias guardadas con él)
    { eda_datos: eda(['bariatrica']), estomago: S(F('est_manga')) });
  P('pre_eda_billroth', 'Gastrectomía subtotal (Billroth, Roux, muñón)', 'cancer gastrico operado',
    { eda_datos: eda([], { indicacion_otra: 'Control de gastrectomía subtotal' }), estomago: S(F('est_billroth', {}, ['tipo', 'muñon', 'asas'])) });
  P('pre_eda_gastrectomia_total', 'Gastrectomía total (anastomosis esofagoyeyunal)', 'cancer gastrico operado',
    { eda_datos: eda([], { indicacion_otra: 'Control de gastrectomía total' }), estomago: S(F('est_gastrectomia_total', { cm: '' }, ['permeable', 'asa'])) });
  P('pre_eda_funduplicatura', 'Funduplicatura (Nissen, Toupet)', 'antirreflujo erge operado hernia',
    { eda_datos: eda([], { indicacion_otra: 'Control de cirugía antirreflujo' }), estomago: S(F('est_funduplicatura', {}, ['tipo', 'estado'])) });

  group = 'Procedimientos';
  P('pre_eda_sonda', 'Colocación de sonda (nasogástrica, nasoyeyunal)', 'sng sny nutricion enteral',
    { eda_datos: eda([], { indicacion_otra: 'Instalación de sonda enteral' }), eda_proc: S(F('tx_sny', { tipo: 'ng' }, ['tipo', 'fr', 'narina'])), alta: ALTA_HOSP });
  P('pre_eda_gep', 'Gastrostomía endoscópica (GEP, técnica pull)', 'peg nutricion enteral',
    { eda_datos: eda(['gastrostomia']), eda_proc: S(F('tx_gep', { piel: '' }, ['tec', 'fr', 'piel', 'sitio', 'translum', 'atb'])), alta: ALTA_HOSP });
  P('pre_eda_recambio_gep', 'Recambio de sonda de gastrostomía', 'peg gep boton balon',
    { eda_datos: eda([], { indicacion_otra: 'Recambio de sonda de gastrostomía' }), eda_proc: S(F('tx_recambio_sonda', { piel: '' }, ['retiro', 'nueva', 'fr', 'tracto'])), alta: ALTA_AMB });
  P('pre_eda_stent', 'Prótesis esofágica o gastroduodenal (stent)', 'paliativo obstruccion neoplasia',
    { eda_datos: eda([], { indicacion_otra: 'Instalación de prótesis metálica autoexpandible' }), eda_proc: S(F('tx_stent', {}, ['tipo', 'cub', 'diam', 'largo', 'ind', 'loc', 'result'])), alta: ALTA_HOSP });
  P('pre_eda_balon', 'Balón intragástrico (instalación, control, retiro)', 'obesidad bariatrica',
    { eda_datos: eda([], { indicacion_otra: 'Balón intragástrico' }), estomago: S(F('est_balon', { accion: 'instalacion', vol: '' }, ['accion', 'vol'])), alta: ALTA_AMB });

  // =====================================================================================
  // COLONOSCOPIA
  // =====================================================================================
  exam = 'colono';
  group = 'Tamizaje y pólipos';
  P('pre_col_tamizaje_normal', 'Tamizaje o vigilancia (Boston, tiempo de retiro)', 'screening cancer colorrectal normal',
    { col_datos: col(['Tamizaje de cáncer colorrectal']), alta: ALTA_COL });
  P('pre_col_fit', 'Test inmunoquímico positivo (Boston, tiempo de retiro)', 'fit tsof sangre oculta deposiciones',
    { col_datos: col(['Test inmunoquímico fecal positivo']), alta: ALTA_COL });
  P('pre_col_vigilancia_polipos', 'Vigilancia post-polipectomía sin lesiones nuevas', 'control polipos adenoma previo',
    { col_datos: col(['Vigilancia post-polipectomía']), alta: ALTA_COL });
  P('pre_col_polipo_asa_fria', 'Resección de pólipo(s) (asa fría, caliente, pinza)', 'polipectomia adenoma',
    { col_datos: col(['Tamizaje de cáncer colorrectal']), colon: S(F('col_polipo', { loc: '', paris: '0-Is', size: '', reseccion: 'asa fría', bloque: 'en bloque', margen: 'sin lesión residual', lecho: 'limpio', recup: 'sí' }, ['paris', 'reseccion'])), alta: ALTA_COL });
  P('pre_col_polipos_multiples', 'Pólipos múltiples (número, tamaños, asa fría)', 'polipectomia adenomas',
    { col_datos: col(['Tamizaje de cáncer colorrectal']), colon: S(F('col_polipos_mult', { n: '', locs: [], smin: '', smax: '' }, ['n', 'locs', 'paris', 'smin', 'smax', 'reseccion'])), alta: ALTA_COL });
  P('pre_col_lst', 'Lesión extensa / LST (mucosectomía, tatuaje)', 'emr esd extension lateral',
    { col_datos: col(['Tamizaje de cáncer colorrectal']), colon: S(F('col_lst', { loc: '', size: '', manejo: 'EMRp', margen: 'STSC', tatuaje: 'distal' }, ['loc', 'tipo', 'size', 'circ', 'manejo', 'margen', 'tatuaje'])), alta: ALTA_COL });
  P('pre_col_cicatriz', 'Control de cicatriz de mucosectomía (NBI, recurrencia)', 'emr esd reseccion previa scar',
    { col_datos: col(['Vigilancia post-polipectomía']), colon: S(F('col_cicatriz', { loc: '' }, ['loc', 'tipo', 'scar', 'biopsias'])), alta: ALTA_COL });

  group = 'Estudio por síntomas';
  P('pre_col_diarrea', 'Diarrea crónica (biopsias de colon derecho e izquierdo)', 'colitis microscopica colagena linfocitica',
    { col_datos: col(['Diarrea crónica']), alta: ALTA_COL }, MICRO);
  P('pre_col_anemia', 'Anemia ferropénica (Boston, íleon, tiempo de retiro)', 'ferropenia',
    { col_datos: col(['Anemia ferropénica']), alta: ALTA_COL });
  P('pre_col_diverticulos', 'Enfermedad diverticular (segmentos, DICA)', 'diverticulosis diverticulitis control',
    { col_datos: col(['Dolor abdominal']), colon: S(F('cb_diverticulos', {}, ['locs', 'cant'])), alta: ALTA_COL });
  P('pre_col_incompleta', 'Colonoscopia incompleta (motivo, segmento alcanzado)', 'mala preparacion inadecuada estenosis dolicocolon',
    { col_datos: { v: merge(PEG, { indic: [], alcance: 'incompleto', hasta: '', motivo: '' }) }, alta: ALTA_COL });

  group = 'Sangrado y región anal';
  P('pre_col_hdb', 'Sangrado digestivo bajo: divertículos (estigmas)', 'hdb hematoquecia angiodisplasias',
    { col_datos: col(['Hemorragia digestiva baja']), colon: S(F('hem_diverticular', { loc: 'colon sigmoides' }, ['estado', 'loc'])), alta: ALTA_COL });
  P('pre_col_hemorroides', 'Rectorragia por hemorroides (Goligher)', 'sangrado rectal hemorroidal',
    { col_datos: col(['Rectorragia']), recto: S(F('cb_hemorroides_int', { grado: '' }, ['grado', 'tam', 'asp'])), alta: ALTA_COL });
  P('pre_col_angiectasias', 'Angiectasias de colon (argón plasma)', 'angiodisplasias apc anemia',
    { col_datos: col(['Anemia ferropénica']), colon: S(F('hem_angiectasia', { numero: 'pocas', tx: ['apc'], tx_res: 'sin_inc' }, ['numero', 'locs', 'sangrado'])), alta: ALTA_COL });
  P('pre_col_actinica', 'Proctopatía actínica (telangiectasias, argón plasma)', 'radioterapia proctitis apc rectorragia',
    { col_datos: col(['Rectorragia']), recto: S(F('hem_actinica', { ext: '', sesion: '' }, ['telang', 'ext', 'sangrado'])), alta: ALTA_COL });
  P('pre_col_pospolipectomia', 'Sangrado post-polipectomía (hemostasia)', 'hdb diferido escara clips',
    { col_datos: col(['Hemorragia digestiva baja']), colon: S(F('hem_pospolipectomia', { dias: '', tx: ['clips'], clips_n: '', tx_res: 'hemostasia' }, ['momento', 'proc', 'loc', 'estado', 'tx'])), alta: ALTA_HOSP });

  group = 'Colitis y enfermedad inflamatoria';
  // los frascos (biopsias escalonadas) los arma el hallazgo: siguen a «Sugerir»/ileoscopia/eliminar (EII-2)
  P('pre_col_cu_control', 'Colitis ulcerosa (Mayo, UCEIS, biopsias)', 'cu eii rectocolitis',
    { col_datos: col(['Control de enfermedad inflamatoria intestinal'], { eii_tipo: 'cu' }),
      colon: S([F('eii_cu', { hasta: 'colon sigmoides', mayo: '', uceis: true, montreal: 'auto', contexto: 'control', continuo: true, limite: 'nítido', biop: 'tomadas' }, ['hasta', 'contexto']), { fid: 'eii_hallazgos', v: {}, _min: true }]), alta: ALTA_COL });
  // segmentos, lesiones y puntajes SES-CD sin valores de fábrica: se marcan en la hoja (Lucho, EII-11)
  P('pre_col_crohn_sescd', 'Enfermedad de Crohn (SES-CD, biopsias por segmento)', 'eii ileitis',
    { col_datos: col(['Control de enfermedad inflamatoria intestinal'], { eii_tipo: 'cd' }),
      colon: S({ fid: 'eii_hallazgos', v: {}, _min: true }), ileon: S(F('eii_crohn', { segs: [], lesiones: [], contexto: 'control', biop: 'tomadas' }, ['contexto'])), alta: ALTA_COL });
  P('pre_col_crohn_operado', 'Crohn operado (Rutgeerts, anastomosis)', 'eii recurrencia posquirurgica ileocecal',
    { col_datos: col(['Control de enfermedad inflamatoria intestinal'], { eii_tipo: 'cd', alcance: 'anastomosis', anast_tipo: 'ileocólica' }),
      ileon: S(F('eii_rutgeerts', { rut: '', cm: '' }, ['rut', 'cirugia', 'anast_est', 'cm'])), alta: ALTA_COL });
  P('pre_col_eii_displasia', 'Vigilancia de displasia en EII (cromoendoscopia)', 'colitis ulcerosa crohn scenic',
    { col_datos: col(['Control de enfermedad inflamatoria intestinal'], { indic_txt: 'Vigilancia de displasia' }), colon: S(F('eii_vigilancia', {}, ['tec', 'act', 'aleat'])), alta: ALTA_COL });
  P('pre_col_pouch', 'Reservorio ileoanal / pouch (PDAI, cuff, asa aferente)', 'reservoritis colitis ulcerosa operada',
    { col_datos: { v: { indic: ['Control de reservorio ileoanal'], alcance: 'reservorio', eii_tipo: 'pouch' } },
      recto: { title: 'Reservorio ileoanal', v: {}, findings: [F('eii_pouch')] }, colon: { hide: true, v: {} }, ileon: { hide: true, v: {} } });
  P('pre_col_isquemica', 'Colitis isquémica (segmentos, gravedad)', 'isquemia dolor rectorragia',
    { col_datos: { v: { indic: ['Hemorragia digestiva baja'] } }, colon: S(F('cb_isquemica', { grav: '' }, ['locs', 'grav', 'signos', 'recto_resp'])), alta: ALTA_HOSP });
  P('pre_col_colitis_infecciosa', 'Colitis aguda (infecciosa, seudomembranas)', 'clostridioides difficile diarrea aguda',
    { col_datos: { v: { indic: [], indic_txt: 'Diarrea aguda en estudio' } }, colon: S(F('cb_colitis', { locs: [], interp: 'inespecífica' }, ['locs', 'dist', 'signos', 'interp'])), alta: ALTA_COL });

  group = 'Neoplasia y colon operado';
  P('pre_col_neoplasia', 'Neoplasia colorrectal (biopsias, tatuaje)', 'cancer tumor estenosante',
    { col_datos: col(['Rectorragia']), colon: S(F('col_neoplasia', { loc: '', circ: '', nb: 6, tatuaje: 'distal' }, ['loc', 'morf', 'circ', 'esten', 'nb', 'tatuaje'])), alta: ALTA_COL });
  P('pre_col_control_ccr', 'Control de cáncer colorrectal operado (anastomosis)', 'post cirugia colectomia',
    { col_datos: col(['Control post-cirugía colorrectal']), colon: S(F('cb_anastomosis', { cm: '' }, ['tipo', 'cm', 'permeable', 'asp'])), alta: ALTA_COL });
  // Hartmann: por colostomía y luego muñón rectal, antes de reconstituir el tránsito
  P('pre_col_hartmann', 'Hartmann pre-reconstitución (colostomía + muñón rectal)', 'ostomia',
    { col_datos: col(['Evaluación previa a reconstitución del tránsito']), colon: S(F('cb_colostomia')), recto: S(F('cb_hartmann')) });

  group = 'Urgencia y procedimientos';
  P('pre_col_urgencia_volvulo', 'Urgencia (vólvulo, descompresión)', 'sigmoides torsion',
    { col_datos: { v: { indic: ['Distensión abdominal / sospecha de vólvulo'], contexto: 'urgencia', prep: 'sin preparación' } },
      col_proc: S(F('tx_descompresion', { dx: 'sigmoides', mucosa: 'viable', logrado: true, sonda: true }, ['dx', 'mucosa', 'logrado', 'sonda'])), alta: { on: true, v: { paciente: 'hosp', ind: ['urgencia'] } } });
  P('pre_col_ogilvie', 'Seudoobstrucción colónica (Ogilvie, descompresión)', 'pseudoobstruccion distension ileo',
    { col_datos: { v: { indic: [], indic_txt: 'Seudoobstrucción colónica aguda', contexto: 'hospitalizado', prep: 'sin preparación' } },
      col_proc: S(F('tx_descompresion', { dx: 'ogilvie', mucosa: 'viable', logrado: true, sonda: true }, ['mucosa', 'logrado', 'sonda'])), alta: { on: true, v: { paciente: 'hosp', ind: ['urgencia'] } } });
  P('pre_col_dilatacion', 'Estenosis de colon o anastomosis (dilatación con balón)', 'crohn tts anastomotica',
    { col_datos: col([], { indic_txt: 'Dilatación de estenosis' }), colon: S(F('cb_estenosis', { loc: '', diam: '', paso: 'infranqueable' }, ['loc', 'tipo', 'diam', 'paso'])),
      col_proc: S(F('tx_dilatacion_col', { d_ini: '', d_fin: '' }, ['etio', 'd_fin', 'resultado', 'desgarro'])), alta: ALTA_COL });
  P('pre_col_stent', 'Prótesis colónica (stent)', 'obstruccion neoplasia puente cirugia paliativo',
    { col_datos: { v: { indic: [], indic_txt: 'Obstrucción colónica', contexto: 'hospitalizado', prep: 'enema evacuante', alcance: 'incompleto', hasta: '', motivo: 'lesión obstructiva' } },
      col_proc: S(F('tx_stent_col', { tipo: 'colónica' }, ['cub', 'diam', 'largo', 'ind', 'loc', 'result'])), alta: ALTA_HOSP });
  P('pre_col_tmf', 'Trasplante de microbiota fecal', 'tmf clostridioides difficile',
    { col_datos: col([], { indic_txt: 'Infección recurrente por Clostridioides difficile' }), col_proc: S(F('tx_tmf', { v_ciego: '', v_asc: '' }, ['ind', 'v_ciego'])), alta: ALTA_COL });

  // =====================================================================================
  // EDA + COLONOSCOPIA (mismo paciente, un informe)
  // =====================================================================================
  exam = 'ambos';
  group = 'Estudio en un solo tiempo';
  var ALTA_2 = { on: true, v: { ind: ['liviano', 'sedacion', 'urgencia', 'control'], control: 'auto' } };
  P('pre_ambos_anemia', 'Anemia ferropénica (Sydney, duodeno, Boston)', 'ferropenia celiaca',
    { eda_datos: eda(['anemia']), col_datos: col(['Anemia ferropénica']), alta: ALTA_2 }, con('eda', SYDNEY.concat(DUO)));
  P('pre_ambos_tamizaje', 'Tamizaje gástrico y colorrectal (Kimura, EGGIM, Boston)', 'screening chequeo',
    { eda_datos: eda(['screening'], { tecnica: NBI }), estomago: { v: merge(EGGIM0, { kimura: 'C-0', rac: 'presente' }) }, eda_proc: URE, col_datos: col(['Tamizaje de cáncer colorrectal']), alta: ALTA_2 }, con('eda', SYDNEY));
  P('pre_ambos_diarrea', 'Diarrea crónica (duodeno y colon)', 'celiaca colitis microscopica malabsorcion',
    { eda_datos: eda(['diarrea']), col_datos: col(['Diarrea crónica']), alta: ALTA_2 }, con('eda', DUO).concat(con('colono', MICRO)));
  P('pre_ambos_dolor', 'Dolor abdominal o dispepsia y cambio del hábito (Sydney, ureasa)', 'intestino irritable constipacion',
    { eda_datos: eda(['dolor']), eda_proc: URE, col_datos: col(['Cambio del hábito intestinal']), alta: ALTA_2 }, con('eda', SYDNEY));
  P('pre_ambos_peso', 'Baja de peso en estudio (Sydney, duodeno, Boston)', 'sindrome consuntivo neoplasia oculta',
    { eda_datos: eda(['peso']), col_datos: col(['Baja de peso']), alta: ALTA_2 }, con('eda', SYDNEY.concat(DUO)));
})();

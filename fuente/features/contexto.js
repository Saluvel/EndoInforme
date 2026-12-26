// Plantilla según la indicación / modos de examen (v1.2.18): lee la indicación (chips + texto libre) y ofrece, con un clic,
// adaptar el informe al contexto (pouch, Hartmann, EII, bypass, cirrosis, Barrett…).
// Reglas: nunca borra ni pisa lo que el médico ya cambió (solo toca campos que siguen en su valor por defecto
// y solo agrega hallazgos que aún no están). Todo se deshace con Ctrl+Z. "No" oculta la sugerencia en este informe.
var API = window.EndoUI && window.EndoUI.ctx; if (!API) return;
var norm = API.norm;
var NBI = ['luz blanca HD', 'NBI'];

function arr(x) { return Array.isArray(x) ? x : []; }
function has(a, v) { return arr(a).indexOf(v) >= 0; }
function F(sec, fid, v) { return { sec: sec, fid: fid, v: v || {} }; }
function S(sec, v) { return { set: sec, v: v }; }

// ---------- reglas ----------
// when(I) → true si la indicación calza. opts(I) → opciones (1 = botón "Adaptar"; varias = un botón por opción, excluyentes).
// I = { e: chips EDA, c: chips colono, t: texto libre normalizado (EDA + colono) }
var RX = {
  pouch: /pouch|reservorio|ileoanal|\bipaa\b|reservoritis|pouchitis|proctocolectom/,
  hart: /hartmann|reconstitu|reconstruc|reconex|restituc|cierre de (la )?(colostom|ileostom|ostom)|colostom|ileostom|munon rectal/,
  eii: /\beii\b|enfermedad inflamatoria|colitis ulcerosa|\bcu\b|\brcui\b|crohn|proctitis|pancolitis|rectocolitis/,
  crohn: /crohn/,
  cu: /colitis ulcerosa|\bcu\b|\brcui\b|proctitis|pancolitis|rectocolitis/,
  operado: /rutgeerts|ileocec|ileocol|resecci|operad|post.?quir|postoperat|anastomosis|hemicolectom|neoterminal/,
  postqx: /hemicolectom|sigmoidectom|reseccion anterior|colectom|anastomosis|post.?quirurgic|operado de colon/,
  pospolip: /post.?polipectom|polipos? (previo|resecado)|antecedente de (polipo|adenoma)|adenomas? (previo|avanzado)|vigilancia de polipo/,
  cicatriz: /mucosectom|\bemr\b|\besd\b|cicatriz|lecho de reseccion|piecemeal|fragmentad|control post.?(reseccion|lst)/,
  ccr: /cancer|neoplasia|tumor|masa|adenocarcinoma|lesion estenosante|\bccr\b|\bca\.? (de )?(colon|recto|sigmoides)/,
  noccr: /tamizaje|screening|familiar|antecedente|prevencion|descartar|riesgo/,
  volv: /volvulo|pseudo.?obstruc|ogilvie|descompres/,
  bari: /bypass|roux|bariatric|manga|sleeve|gastrectomia vertical|banda gastrica/,
  bypass: /bypass|roux/, manga: /manga|sleeve|gastrectomia vertical/,
  preop: /pre.?(operatori|quirurg|cirug)|previa a (la )?cirug|evaluacion preoperatoria|antes de (la )?cirug/,
  varices: /cirrosis|dano hepatico|hepatopatia|hipertension portal|pre.?trasplante|varices/,
  ligadura: /ligadura|erradicacion de varices|sesion de/,
  hda: /hematemesis|melena|hemorragia digestiva alta|\bhda\b|hemorragia alta|sangrado digestivo alto/,
  barrett: /barrett/,
  tamiz: /metaplasia intestinal|atrofia|\bolga\b|\bolgim\b|lesiones precursoras|antecedente.*cancer gastrico|cancer gastrico familiar/,
  gep: /gastrostom|\bgep\b|\bpeg\b/,
  sonda: /sonda naso|nasoyeyunal|nasogastrica|\bsny\b|\bsng\b/,
  ce: /cuerpo extrano|impactacion|\bbolo\b|\bpila\b|moneda|espina/,
  gtt: /gastrectomia total/, esof: /esofagectom/, fundu: /fundupli|nissen/,
  // v1.2.53 «la app se adelanta»: indicaciones frecuentes que dejan listas las biopsias y los atajos
  anemia: /anemia|ferropen|ferropri|deficit de hierro|sangrado oculto/,
  celiaca: /celiac|celiaqu|transglutaminasa|\bttg\b|\biga.?ttg|antiendomisio/,
  hp: /pylori|dispepsi|epigastralg/,
  disfagia: /disfagia|odinofagia|eosinof|\beoe\b/,
  erge: /reflujo|\berge\b|pirosis|regurgitac/,
  diarrea: /diarrea/,
  tamizccr: /tamizaje (de )?(cancer )?(colorrectal|ccr|colon)|\bfit\b|inmunoquimic|sangre oculta/,
  rectorragia: /rectorragia|hematoquecia|hemorragia digestiva baja|\bhdb\b/
};
// Sydney según la preferencia de frascos del médico (1, 2, 3 o 5), con los mismos rótulos que el botón Sydney
function sydneyFr() {
  var R = (window.EndoUI && window.EndoUI.rapido) || {}, SY = R.SYDNEY || {}, k = '1';
  try { k = String((window.EndoUI.hoja.settings() || {}).sydney || '1'); } catch (e) { }
  var o = SY[k] || SY['1']; if (!o) return [];
  return o.fr.map(function (x) { return { frasco: { sitio: x[0], n: x[1], ex: 'eda' } }; });
}
function FR(sitio, n, ex) { return { frasco: { sitio: sitio, n: n, ex: ex } }; }
var DUO = function () { return [FR('bulbo duodenal', 2, 'eda'), FR('segunda porción duodenal', 4, 'eda')]; };
function anastTipo(t) {
  if (/coloanal|ultrabaja/.test(t)) return 'coloanal';
  if (/ileorrect|colectomia (sub)?total/.test(t)) return 'ileorrectal';
  if (/sigmoidectom|reseccion anterior|colorrect/.test(t)) return 'colorrectal';
  if (/hemicolectomia derecha|ileocec|ileocol/.test(t)) return 'ileocólica';
  return '';
}
var ALTA_ON = { on: 'alta' };

var RULES = [
  // ===== COLONOSCOPIA =====
  { id: 'col_pouch', ex: 'colono', title: 'Reservorio ileoanal (pouch)',
    when: function (I) { return has(I.c, 'Control de reservorio ileoanal') || RX.pouch.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Alcance: reservorio, sin Boston ni retiro; agrega anastomosis, cuff, reservorio y asa aferente con PDAI y 3 frascos separados', act: [S('col_datos', { alcance: 'reservorio' }), F('recto', 'eii_pouch')] }]; } },
  { id: 'col_hart', ex: 'colono', title: 'Reconstitución del tránsito',
    when: function (I) { return !RX.pouch.test(I.t) && (has(I.c, 'Evaluación previa a reconstitución del tránsito') || RX.hart.test(I.t)); },
    opts: function (I) {
      var H = { label: 'Hartmann: colostomía + muñón', desc: 'Colon remanente por la colostomía y luego el muñón rectal por vía anal', act: [F('colon', 'cb_colostomia'), F('recto', 'cb_hartmann', { apto: true })] };
      var M = { label: 'Solo muñón rectal', desc: 'Exploración del muñón rectal hasta su fondo ciego', act: [S('col_datos', { alcance: 'muñón' }), F('recto', 'cb_hartmann', { apto: true })] };
      var IL = { label: 'Ileostomía de protección', desc: 'Evaluación de la anastomosis por vía anal antes del cierre de la ileostomía', act: [F('recto', 'cb_anastomosis', { tipo: 'colorrectal' })] };
      if (/ileostom/.test(I.t) && !/hartmann|colostom/.test(I.t)) return [IL, H];
      return [H, M, IL];
    } },
  { id: 'col_eii', ex: 'colono', title: 'Enfermedad inflamatoria intestinal',
    when: function (I) { return !RX.pouch.test(I.t) && !has(I.c, 'Control de reservorio ileoanal') && (has(I.c, 'Control de enfermedad inflamatoria intestinal') || RX.eii.test(I.t)); },
    opts: function (I) {
      var CU = { label: 'Colitis ulcerosa', desc: 'Mayo endoscópico (sin asumir), UCEIS, Montreal y biopsias escalonadas por segmento', act: [F('colon', 'eii_cu', { mayo: '' })] };
      var CD = { label: 'Crohn (SES-CD)', desc: 'SES-CD por segmento, descripción de lesiones y biopsias escalonadas', act: [F('ileon', 'eii_crohn')] };
      var RU = { label: 'Crohn operado (Rutgeerts)', desc: 'Rutgeerts modificado (i0-i4, i2a/i2b), anastomosis ileocólica e íleon neoterminal con biopsias', act: [S('col_datos', { alcance: 'anastomosis', anast_tipo: 'ileocólica' }), F('ileon', 'eii_rutgeerts')] };
      if (RX.crohn.test(I.t)) return RX.operado.test(I.t) ? [RU, CD] : [CD, RU];
      if (RX.cu.test(I.t)) return [CU];
      return [CU, CD, RU];
    } },
  { id: 'col_postqx', ex: 'colono', title: 'Colon operado (anastomosis)',
    when: function (I) { return !RX.pouch.test(I.t) && !RX.hart.test(I.t) && !RX.crohn.test(I.t) && (has(I.c, 'Control post-cirugía colorrectal') || RX.postqx.test(I.t)); },
    opts: function (I) {
      var IC = { label: 'Anastomosis ileocólica', desc: 'Alcance hasta la anastomosis y neoíleon (post hemicolectomía derecha)', act: [S('col_datos', { alcance: 'anastomosis', anast_tipo: 'ileocólica' }), F('colon', 'cb_anastomosis', { tipo: 'ileocólica' })] };
      var CR = { label: 'Anastomosis colorrectal', desc: 'Describe la anastomosis colorrectal (post sigmoidectomía o resección anterior)', act: [F('recto', 'cb_anastomosis', { tipo: 'colorrectal' })] };
      var IR = { label: 'Anastomosis ileorrectal', desc: 'Alcance hasta la anastomosis ileorrectal (colectomía total)', act: [S('col_datos', { alcance: 'anastomosis', anast_tipo: 'ileorrectal' }), F('recto', 'cb_anastomosis', { tipo: 'ileorrectal' })] };
      var CA = { label: 'Anastomosis coloanal', desc: 'Describe la anastomosis coloanal', act: [F('recto', 'cb_anastomosis', { tipo: 'coloanal' })] };
      var k = anastTipo(I.t);
      return k === 'ileocólica' ? [IC] : k === 'colorrectal' ? [CR] : k === 'ileorrectal' ? [IR] : k === 'coloanal' ? [CA] : [IC, CR, IR];
    } },
  { id: 'col_cicatriz', ex: 'colono', title: 'Control de resección previa',
    when: function (I) { return RX.cicatriz.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega la cicatriz de resección previa (recurrencia, biopsias) y el control al alta', act: [F('colon', 'col_cicatriz'), ALTA_ON] }]; } },
  { id: 'col_pospolip', ex: 'colono', title: 'Vigilancia post-polipectomía',
    when: function (I) { return !RX.cicatriz.test(I.t) && (has(I.c, 'Vigilancia post-polipectomía') || RX.pospolip.test(I.t)); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Incluye indicaciones al alta con el intervalo de vigilancia según los hallazgos', act: [ALTA_ON] }]; } },
  { id: 'col_ccr', ex: 'colono', title: 'Lesión neoplásica conocida',
    when: function (I) { return RX.ccr.test(I.t) && !RX.noccr.test(I.t); },
    opts: function (I) { return [{ label: 'Adaptar', desc: 'Agrega la lesión neoplásica (distancia al margen anal, morfología, biopsias, tatuaje)', act: [F(/\brect|\brecto/.test(I.t) && !/colon|sigmoid/.test(I.t) ? 'recto' : 'colon', 'col_neoplasia')] }]; } },
  { id: 'col_tamiz', ex: 'colono', title: 'Tamizaje de cáncer colorrectal',
    when: function (I) { return has(I.c, 'Tamizaje de cáncer colorrectal') || has(I.c, 'Test inmunoquímico fecal positivo') || RX.tamizccr.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', quick: true, desc: 'Deja a mano pólipo, pólipos múltiples y LST, y el cronómetro de retiro con Boston e intubación cecal a la vista', act: [] }]; } },
  { id: 'col_diarrea', ex: 'colono', title: 'Diarrea crónica',
    when: function (I) { return has(I.c, 'Diarrea crónica') || RX.diarrea.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias de colon derecho e izquierdo (2 + 2) aunque la mucosa sea normal, para colitis microscópica; atajos a colitis e ileítis', act: [FR('colon derecho', 2, 'colono'), FR('colon izquierdo', 2, 'colono')] }]; } },
  { id: 'col_anemia', ex: 'colono', title: 'Anemia ferropénica',
    when: function (I) { return has(I.c, 'Anemia ferropénica') || RX.anemia.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', quick: true, desc: 'Deja a mano angiectasias, neoplasia y pólipo', act: [] }]; } },
  { id: 'col_sangrado', ex: 'colono', title: 'Rectorragia / hemorragia digestiva baja',
    when: function (I) { return has(I.c, 'Rectorragia') || has(I.c, 'Hemorragia digestiva baja') || RX.rectorragia.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', quick: true, desc: 'Deja a mano hemorroides, enfermedad diverticular, sangrado diverticular, angiectasias y fisura', act: [] }]; } },
  { id: 'col_volv', ex: 'colono', title: 'Vólvulo / descompresión',
    when: function (I) { return has(I.c, 'Distensión abdominal / sospecha de vólvulo') || RX.volv.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Urgencia sin preparación y procedimiento de descompresión', act: [S('col_datos', { contexto: 'urgencia', prep: 'sin preparación' }), F('col_proc', 'tx_descompresion')] }]; } },

  // ===== EDA =====
  { id: 'eda_bari', ex: 'eda', title: 'Cirugía bariátrica',
    when: function (I) { return (has(I.e, 'bariatrica') || RX.bari.test(I.t)) && !RX.preop.test(I.t); },
    opts: function (I) {
      var B = { label: 'Bypass en Y de Roux', desc: 'Reservorio, anastomosis gastroyeyunal, asa aferente (biliopancreática) y eferente (alimentaria)', act: [F('estomago', 'est_bypass')] };
      var M = { label: 'Manga gástrica', desc: 'Gastrectomía en manga (sleeve)', act: [F('estomago', 'est_manga')] };
      if (RX.bypass.test(I.t) && !RX.manga.test(I.t)) return [B];
      if (RX.manga.test(I.t) && !RX.bypass.test(I.t)) return [M];
      return [B, M];
    } },
  { id: 'eda_varices', ex: 'eda', title: 'Daño hepático crónico / várices',
    when: function (I) { return !has(I.e, 'varices_ctrl') && !RX.ligadura.test(I.t) && (has(I.e, 'varices') || RX.varices.test(I.t)); },
    opts: function () { return [
      { label: 'Sin várices', desc: 'Tamizaje negativo: declara la ausencia de várices esofágicas y gástricas', act: [S('esofago', { sinVarices: true })] },
      { label: 'Con várices', desc: 'Agrega várices esofágicas (tamaño, puntos rojos) para completar', act: [F('esofago', 'hem_varices_eso')] }]; } },
  { id: 'eda_ligadura', ex: 'eda', title: 'Ligadura de várices',
    when: function (I) { return has(I.e, 'varices_ctrl') || (RX.ligadura.test(I.t) && /varic/.test(I.t)); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega várices esofágicas con ligadura (bandas por completar)', act: [F('esofago', 'hem_varices_eso', { txv: ['ligadura'] })] }]; } },
  { id: 'eda_hda', ex: 'eda', title: 'Hemorragia digestiva alta',
    when: function (I) { return has(I.e, 'HDA') || RX.hda.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega las escalas de riesgo Glasgow-Blatchford y Rockall', act: [F('eda_proc', 'hem_riesgo')] }]; } },
  { id: 'eda_barrett', ex: 'eda', title: 'Esófago de Barrett',
    when: function (I) { return RX.barrett.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega Barrett con Praga C/M y protocolo de Seattle, con NBI', act: [S('eda_datos', { tecnica: NBI }), F('esofago', 'eso_barrett')] }]; } },
  { id: 'eda_tamiz', ex: 'eda', title: 'Tamizaje / lesiones precursoras gástricas',
    when: function (I) { return !RX.barrett.test(I.t) && (has(I.e, 'screening') || has(I.e, 'metaplasia') || RX.tamiz.test(I.t)); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Luz blanca HD + NBI, EGGIM (además de Kimura-Takemoto) y biopsias Sydney', act: [S('eda_datos', { tecnica: NBI }), S('estomago', { eggim_on: true })].concat(sydneyFr()) }]; } },
  // ---- v1.2.53: la indicación deja listo el examen (biopsias y atajos). Solo agrega; nada se pisa; ✕ o Ctrl+Z lo quita ----
  { id: 'eda_anemia', ex: 'eda', title: 'Anemia en estudio',
    when: function (I) { return has(I.e, 'anemia') || RX.anemia.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias de duodeno (bulbo y segunda porción, para descartar enfermedad celíaca) y Sydney; atajos para angiectasias, GAVE y lesiones de Cameron', act: sydneyFr().concat(DUO()) }]; } },
  { id: 'eda_celiaca', ex: 'eda', title: 'Sospecha de enfermedad celíaca',
    when: function (I) { return has(I.e, 'celiaca') || RX.celiaca.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias de duodeno: bulbo (1-2) en frasco aparte y segunda porción (≥ 4); atajo a signos de enteropatía', act: DUO() }]; } },
  { id: 'eda_diarrea', ex: 'eda', title: 'Diarrea crónica',
    when: function (I) { return has(I.e, 'diarrea') || RX.diarrea.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias de duodeno (bulbo y segunda porción); atajos a enteropatía y parasitosis', act: DUO() }]; } },
  { id: 'eda_hp', ex: 'eda', title: 'Dispepsia / H. pylori',
    when: function (I) { return has(I.e, 'dispepsia') || has(I.e, 'dolor') || has(I.e, 'erradicacion') || RX.hp.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias Sydney según tu preferencia de frascos; atajos a gastropatía, erosiones y úlcera', act: sydneyFr() }]; } },
  { id: 'eda_disfagia', ex: 'eda', title: 'Disfagia',
    when: function (I) { return has(I.e, 'disfagia') || RX.disfagia.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Biopsias de esófago distal y medio/proximal (3 + 3, para descartar esofagitis eosinofílica); atajos a EoE, estenosis, anillo y acalasia', act: [FR('esófago distal', 3, 'eda'), FR('esófago medio y proximal', 3, 'eda')] }]; } },
  { id: 'eda_erge', ex: 'eda', title: 'Reflujo gastroesofágico',
    when: function (I) { return has(I.e, 'ERGE') || RX.erge.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', quick: true, desc: 'Deja a mano esofagitis (Los Ángeles), hernia hiatal y Barrett (Praga)', act: [] }]; } },
  { id: 'eda_gep', ex: 'eda', title: 'Gastrostomía',
    when: function (I) { return has(I.e, 'gastrostomia') || RX.gep.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega el procedimiento de gastrostomía endoscópica percutánea', act: [F('eda_proc', 'tx_gep')] }]; } },
  { id: 'eda_sonda', ex: 'eda', title: 'Instalación de sonda',
    when: function (I) { return RX.sonda.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega la instalación de sonda nasoyeyunal o nasogástrica', act: [F('eda_proc', 'tx_sny')] }]; } },
  { id: 'eda_ce', ex: 'eda', title: 'Cuerpo extraño',
    when: function (I) { return has(I.e, 'cuerpo') || RX.ce.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega el cuerpo extraño o impactación con su manejo', act: [F('esofago', 'eso_cuerpo_extrano')] }]; } },
  { id: 'eda_gtt', ex: 'eda', title: 'Gastrectomía total',
    when: function (I) { return RX.gtt.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega la anastomosis esofagoyeyunal', act: [F('estomago', 'est_gastrectomia_total')] }]; } },
  { id: 'eda_esof', ex: 'eda', title: 'Esofagectomía',
    when: function (I) { return RX.esof.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega la anastomosis post-esofagectomía', act: [F('esofago', 'eso_anastomosis')] }]; } },
  { id: 'eda_fundu', ex: 'eda', title: 'Funduplicatura',
    when: function (I) { return RX.fundu.test(I.t); },
    opts: function () { return [{ label: 'Adaptar', desc: 'Agrega la funduplicatura vista en retrovisión', act: [F('estomago', 'est_funduplicatura')] }]; } }
];

// ---------- modos: segmentos, hallazgos rápidos y recomendaciones propias del contexto ----------
// clave = id de la regla (una sola opción) o "regla|opción"
var MODES = {
  col_pouch: { name: 'Pouch', titles: { recto: 'Reservorio ileoanal' }, hide: ['colon', 'ileon'], quick: ['eii_cmv', 'cb_estenosis'], alta: true },
  'col_hart|Hartmann: colostomía + muñón': { name: 'Hartmann', titles: { colon: 'Colon remanente (por colostomía)', recto: 'Muñón rectal' }, quick: ['col_polipo', 'cb_diverticulos'], alta: true },
  'col_hart|Solo muñón rectal': { name: 'Muñón rectal', titles: { recto: 'Muñón rectal' }, hide: ['colon', 'ileon'], alta: true },
  'col_hart|Ileostomía de protección': { name: 'Pre-cierre de ileostomía', quick: ['cb_estenosis', 'col_polipo'], alta: true },
  'col_eii|Colitis ulcerosa': { name: 'Colitis ulcerosa', quick: ['eii_cmv', 'col_polipo', 'cb_estenosis'], alta: true },
  'col_eii|Crohn (SES-CD)': { name: 'Crohn', quick: ['eii_cmv', 'cb_estenosis', 'col_polipo'], alta: true },
  'col_eii|Crohn operado (Rutgeerts)': { name: 'Crohn operado', titles: { ileon: 'Íleon neoterminal y anastomosis' }, quick: ['cb_estenosis'], alta: true },
  col_cicatriz: { name: 'Control de cicatriz', quick: ['col_polipo', 'tx_tatuaje'] },
  col_pospolip: { name: 'Vigilancia post-polipectomía', quick: ['col_polipo', 'col_cicatriz'] },
  col_ccr: { name: 'Neoplasia conocida', quick: ['tx_tatuaje', 'col_polipo'] },
  col_volv: { name: 'Vólvulo' },
  'eda_varices|Sin várices': { name: 'Daño hepático crónico', quick: ['hem_varices_eso', 'hem_varices_gas', 'est_gph', 'hem_gave'] },
  'eda_varices|Con várices': { name: 'Daño hepático crónico', quick: ['hem_varices_gas', 'est_gph', 'hem_gave'] },
  eda_ligadura: { name: 'Ligadura de várices', quick: ['hem_varices_gas', 'est_gph', 'hem_gave'], alta: true },
  eda_hda: { name: 'HDA', quick: ['hem_ulcera', 'hem_varices_eso', 'hem_mallory', 'hem_angiectasia', 'hem_dieulafoy', 'hem_gave'], alta: true },
  'eda_bari|Bypass en Y de Roux': { name: 'Bypass', quick: ['est_ulcera_marginal'] },
  'eda_bari|Manga gástrica': { name: 'Manga gástrica' },
  eda_barrett: { name: 'Barrett', quick: ['tx_rfa'] },
  eda_tamiz: { name: 'Tamizaje gástrico', quick: ['est_mi_focal', 'est_atrofia_focal', 'les_sup_gastrica'] },
  eda_anemia: { name: 'Anemia', quick: ['hem_angiectasia', 'hem_gave', 'hem_cameron', 'duo_enteropatia', 'est_autoinmune'] },
  eda_celiaca: { name: 'Sospecha celíaca', quick: ['duo_enteropatia', 'duo_hnl', 'duo_linfangiectasias'] },
  eda_diarrea: { name: 'Diarrea crónica', quick: ['duo_enteropatia', 'duo_parasitos', 'duo_linfangiectasias'] },
  eda_hp: { name: 'Dispepsia', quick: ['est_gastropatia', 'est_erosiones', 'est_nodular', 'hem_ulcera'] },
  eda_disfagia: { name: 'Disfagia', quick: ['eso_eoe', 'eso_estenosis', 'eso_schatzki', 'eso_acalasia', 'eso_candidiasis'] },
  eda_erge: { name: 'ERGE', quick: ['eso_esofagitis_la', 'eso_hernia_hiatal', 'eso_barrett'] },
  col_tamiz: { name: 'Tamizaje CCR', quick: ['col_polipo', 'col_lst', 'cb_diverticulos'], timer: true },
  col_diarrea: { name: 'Diarrea crónica', quick: ['cb_microscopica', 'cb_colitis', 'eii_ileitis', 'cb_melanosis'] },
  col_anemia: { name: 'Anemia ferropénica', quick: ['hem_angiectasia', 'col_neoplasia', 'col_polipo'], timer: true },
  col_sangrado: { name: 'Sangrado bajo', quick: ['cb_hemorroides_int', 'cb_diverticulos', 'hem_diverticular', 'hem_angiectasia', 'cb_fisura'] }
};
function keyOf(x, o) { return x.opts.length === 1 && o.label === 'Adaptar' ? x.r.id : x.r.id + '|' + o.label; }
function modeOf(x, o) { var m = MODES[keyOf(x, o)] || MODES[x.r.id] || {}; return Object.assign({ name: o.label === 'Adaptar' ? x.r.title : o.label }, m); }

// ---------- motor ----------
function st() { return window.EndoUI.state(); }
function C() { var s = st(); s._ctx = s._ctx || {}; s._ctx.ok = s._ctx.ok || {}; s._ctx.no = s._ctx.no || {}; s._ctx.modes = Array.isArray(s._ctx.modes) ? s._ctx.modes : []; return s._ctx; }
function input() {
  var s = st(), E = ((s.sections.eda_datos || {}).v) || {}, Cd = ((s.sections.col_datos || {}).v) || {};
  return { e: arr(E.indicacion), c: arr(Cd.indic), t: norm([E.indicacion_otra, Cd.indic_txt].filter(Boolean).join(' · ')) };
}
function clone(x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function allFinds() { var s = st(), L = []; Object.keys(s.sections).forEach(function (k) { arr(s.sections[k].findings).forEach(function (f) { L.push(f); }); }); return L; }
function hasFind(fid) { return allFinds().some(function (f) { return f.fid === fid; }); }
function secOk(sec) { var s = st(); return !!s.sections[sec] && !!API.SEC[sec] && (API.SEC[sec].exam === 'both' || API.examList(s.exam).indexOf(API.SEC[sec].exam) >= 0); }
function done(a) {
  var s = st();
  if (a.on) return !!(s.sections[a.on] || {}).on;
  if (a.set) { var v = (s.sections[a.set] || {}).v || {}; return Object.keys(a.v).every(function (k) { return same(v[k], a.v[k]); }); }
  if (a.frasco) { var sy = /\(sydney [1-5]/.test(norm(a.frasco.sitio)); return s.frascos.some(function (f) { return norm(f.sitio) === norm(a.frasco.sitio) || (sy && /\(sydney [1-5]/.test(norm(f.sitio))); }); }
  return hasFind(a.fid);
}
function free(sec, k) { var s = st(), d = API.secDefaults(API.SEC[sec]), c = s.sections[sec].v[k]; return same(c, d[k]) || c === undefined || c === '' || (Array.isArray(c) && !c.length); }
function usable(a) { return a.on ? secOk(a.on) : a.frasco ? API.examList(st().exam).indexOf(a.frasco.ex || 'eda') >= 0 : secOk(a.set || a.sec) && (!a.fid || !!API.FIND[a.fid]); }

function active() {
  var s = st(), ex = API.examList(s.exam), I = input(), c = s._ctx || {}, out = [];
  if (!I.e.length && !I.c.length && !I.t) return out;
  RULES.forEach(function (r) {
    if (ex.indexOf(r.ex) < 0 || (c.no || {})[r.id] || (c.ok || {})[r.id]) return;
    var w = false; try { w = r.when(I); } catch (e) { }
    if (!w) return;
    var opts = r.opts(I).map(function (o) { return Object.assign({}, o, { act: o.act.filter(usable) }); }).filter(function (o) { return o.act.length || o.quick; });
    if (!opts.length || opts.some(function (o) { return o.act.length && o.act.every(done); })) return;
    out.push({ r: r, opts: opts });
  });
  return out;
}

// ---------- mi versión de cada modo (localStorage, se respalda con "Respaldo") ----------
var LSK = 'endoinforme.v1.ctxMine';
function mineAll() { try { var o = JSON.parse(localStorage.getItem(LSK) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function mineSet(o) { try { localStorage.setItem(LSK, JSON.stringify(o)); return true; } catch (e) { API.toast('No se pudo guardar en este navegador'); return false; } }
var HDR_KEEP = { col_datos: ['alcance', 'anast_tipo', 'prep', 'prep_reg', 'tecnica'], eda_datos: ['tecnica'] };
function snapMine() {
  var s = st(), out = { sections: {}, frascos: [] };
  Object.keys(s.sections).forEach(function (sid) {
    var S0 = API.SEC[sid]; if (!S0 || !secOk(sid)) return;
    var ss = s.sections[sid], d = API.secDefaults(S0), v = {};
    Object.keys(ss.v || {}).forEach(function (k) { if (S0.kind === 'header' && (HDR_KEEP[sid] || []).indexOf(k) < 0) return; if (!same(ss.v[k], d[k])) v[k] = clone(ss.v[k]); });
    var o = {}; if (Object.keys(v).length) o.v = v;
    var fs = arr(ss.findings).map(function (f) { return { fid: f.fid, v: clone(f.v) }; }); if (fs.length) o.findings = fs;
    if (ss.title) o.title = ss.title; if (ss.hide) o.hide = true; if (S0.kind === 'footer' && ss.on) o.on = true;
    if (Object.keys(o).length) out.sections[sid] = o;
  });
  out.frascos = s.frascos.filter(function (f) { return !f.src && String(f.sitio || '').trim(); }).map(function (f) { return { sitio: f.sitio, n: f.n, ex: f.ex }; });
  return out;
}
function mineActs(m) {
  var A = [];
  Object.keys(m.sections || {}).forEach(function (sid) {
    var o = m.sections[sid];
    if (o.v) A.push(S(sid, o.v));
    arr(o.findings).forEach(function (f) { A.push(F(sid, f.fid, f.v)); });
    if (o.on) A.push({ on: sid });
  });
  arr(m.frascos).forEach(function (f) { A.push({ frasco: f }); });
  return A.filter(usable);
}

// ---------- aplicar / quitar un modo ----------
function apply(x, o, auto) {
  var key = keyOf(x, o), mode = modeOf(x, o), mine = mineAll()[key];
  var acts = mine ? mineActs(mine) : o.act.slice();
  if (!mine && mode.alta && secOk('alta') && window.EndoUI.gustos.on('altaDefault')) acts.push({ on: 'alta' });
  var rec = { id: x.r.id, key: key, name: mode.name, finds: [], sets: [], on: [], frascos: [], titles: [], hide: [], mine: !!mine };
  var skipped = 0, added = [];
  API.undoGroup(function () {
    API.snapshot();
    acts.forEach(function (a) {
      var s = st();
      if (done(a)) return;
      if (a.on) { s.sections[a.on].on = true; rec.on.push(a.on); return; }
      if (a.frasco && s.bxOn === false && s._qc && s._qc['dc|bx']) return; // el médico ya contestó «Biopsias: No»
      if (a.frasco) { s.frascos.push({ uid: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sitio: a.frasco.sitio, n: a.frasco.n, ex: a.frasco.ex }); if (s.bxOn === false) s.bxOn = true; rec.frascos.push(a.frasco.sitio); return; }
      if (a.set) { Object.keys(a.v).forEach(function (k) { if (free(a.set, k)) { rec.sets.push([a.set, k, clone(s.sections[a.set].v[k]), clone(a.v[k])]); s.sections[a.set].v[k] = clone(a.v[k]); } else skipped++; }); return; }
      var u = API.addFinding(a.sec, a.fid, true, true); if (!u) return;
      var fi = arr(st().sections[a.sec].findings).filter(function (f) { return f.uid === u; })[0];
      if (fi) { Object.keys(a.v).forEach(function (k) { fi.v[k] = clone(a.v[k]); }); window.EndoUI.campo.supone(fi); }
      rec.finds.push(u); added.push(u);
    });
    var s = st(), T = mine ? {} : (mode.titles || {}), Hd = mine ? [] : (mode.hide || []);
    if (mine) Object.keys(mine.sections || {}).forEach(function (sid) { if (mine.sections[sid].title) T[sid] = mine.sections[sid].title; if (mine.sections[sid].hide) Hd.push(sid); });
    Object.keys(T).forEach(function (sid) { if (secOk(sid) && !s.sections[sid].title) { s.sections[sid].title = T[sid]; rec.titles.push(sid); } });
    Hd.forEach(function (sid) { if (secOk(sid) && !s.sections[sid].hide) { s.sections[sid].hide = true; rec.hide.push(sid); } });
    var c = C(); c.ok[x.r.id] = mode.name; c.modes.push(rec);
    API.renderAll();
  });
  if (added.length && !auto) API.flashFind(added[0], false);
  API.toast((auto ? 'Indicación detectada: ' : '') + 'modo ' + mode.name + (mine ? ' (tu versión)' : '') + (skipped ? ' · se respetó lo que ya habías cambiado' : '') + ' · ✕ arriba o Ctrl+Z para quitarlo', 4500);
}
function quitar(i) {
  var c = C(), rec = c.modes[i]; if (!rec) return;
  API.undoGroup(function () {
    API.snapshot();
    var s = st();
    Object.keys(s.sections).forEach(function (sid) { var ss = s.sections[sid]; ss.findings = arr(ss.findings).filter(function (f) { return rec.finds.indexOf(f.uid) < 0; }); });
    rec.sets.forEach(function (x) { var ss = s.sections[x[0]]; if (ss && same(ss.v[x[1]], x[3])) ss.v[x[1]] = clone(x[2]); });
    rec.on.forEach(function (sid) { if (s.sections[sid]) s.sections[sid].on = false; });
    rec.titles.forEach(function (sid) { if (s.sections[sid]) delete s.sections[sid].title; });
    rec.hide.forEach(function (sid) { if (s.sections[sid]) delete s.sections[sid].hide; });
    s.frascos = s.frascos.filter(function (f) { return rec.frascos.indexOf(f.sitio) < 0; });
    c = C(); c.modes.splice(i, 1); delete c.ok[rec.id]; c.no[rec.id] = 1;
    API.renderAll();
  });
  API.toast('Modo ' + rec.name + ' quitado · Ctrl+Z para recuperarlo');
}
function dismiss(x) { C().no[x.r.id] = 1; API.renderAll(); }
function quickAdd(fid) {
  var def = API.FIND[fid]; if (!def) return;
  var sec = arr(def.where).filter(secOk)[0]; if (!sec) return API.toast('Ese hallazgo no aplica a este examen');
  if (window.EndoUI.tablero && window.EndoUI.tablero.abre(sec, fid)) return;
  API.addFinding(sec, fid);
}
function saveMine(rec) {
  var o = mineAll(); o[rec.key] = snapMine(); if (mineSet(o)) { rec.mine = true; API.toast('Guardado: la próxima vez el modo ' + rec.name + ' sale tal como está ahora'); draw(true); }
}
function dropMine(rec) { var o = mineAll(); delete o[rec.key]; if (mineSet(o)) { rec.mine = false; API.toast('Modo ' + rec.name + ': vuelve a la versión original la próxima vez'); draw(true); } }

// ---------- interfaz ----------
function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = el('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; }
function blank() { var s = st(); return !allFinds().length && !C().modes.length && !s.frascos.some(function (f) { return !f.src && String(f.sitio || '').trim(); }); }
var lastSig = '', barSig = '', inSig = null, autoT = null;
function drawBar(force) {
  var ed = document.getElementById('ed'); if (!ed) return;
  var c = C(), M = c.modes, mine = mineAll();
  var sig = JSON.stringify(M.map(function (r) { return [r.key, r.name, !!mine[r.key]]; })) + st().exam;
  var cur = document.querySelector('.ctxbar');
  if (!force && cur && cur.isConnected && sig === barSig && cur.parentNode === ed) return;
  if (cur) cur.remove(); barSig = sig;
  if (!M.length) return;
  var bar = el('div', 'ctxbar');
  M.forEach(function (rec, i) {
    var mode = MODES[rec.key] || MODES[rec.id] || {}, row = el('div', 'ctxmode');
    var tag = el('span', 'ctxtag'); tag.appendChild(el('b', null, 'Modo ' + rec.name));
    var x = el('button', 'ctxx', '✕'); x.type = 'button'; x.title = 'Quitar este modo (deshace lo que agregó y que no hayas cambiado)'; x.onclick = function () { quitar(i); };
    tag.appendChild(x); row.appendChild(tag);
    // qué dejó listo (v1.2.53): que el médico vea de un vistazo lo que la indicación ya preparó
    var fr = arr(rec.frascos).filter(function (t) { return st().frascos.some(function (f) { return f.sitio === t; }); });
    if (fr.length) {
      var lab = fr.map(function (t) { return /\(sydney [1-5]/.test(norm(t)) ? 'Sydney' : t.replace(/\s*\(.*$/, ''); }).filter(function (t, i, A) { return A.indexOf(t) === i; });
      var did = el('span', 'ctxdid'); did.appendChild(el('b', null, 'Listo: ')); did.appendChild(document.createTextNode(fr.length + ' frasco' + (fr.length === 1 ? '' : 's') + ' (' + lab.join(', ') + ')'));
      did.title = 'Biopsias preparadas según la indicación. Ajústalas en Biopsias; ✕ las quita si no las tomaste';
      row.appendChild(did);
    }
    var q = arr(mode.quick).filter(function (fid) { var d = API.FIND[fid]; return d && arr(d.where).some(secOk); });
    if (q.length) {
      var qq = el('span', 'ctxquick'); qq.appendChild(el('span', 'ctxlbl', 'Agregar:'));
      q.forEach(function (fid) { var d = API.FIND[fid]; qq.appendChild(btn('', d.label.replace(/\s*\(.*\)\s*$/, ''), d.label, function () { quickAdd(fid); })); });
      row.appendChild(qq);
    }
    var mv = el('span', 'ctxmine');
    mv.appendChild(btn('ghost', mine[rec.key] ? 'Actualizar mi versión' : 'Guardar como mi versión', 'Guarda cómo dejaste este informe (segmentos, hallazgos normales, frascos) para que el modo ' + rec.name + ' salga así la próxima vez', function () { saveMine(rec); }));
    if (mine[rec.key]) mv.appendChild(btn('ghost', 'Volver a la original', 'Borra tu versión guardada de este modo', function () { dropMine(rec); }));
    row.appendChild(mv);
    bar.appendChild(row);
  });
  ed.insertBefore(bar, ed.firstChild);
}
function draw(force) {
  drawBar(force);
  var L = active(), s = st(), I = input();
  // se adapta sola: informe en blanco + la indicación cambió + un único escenario posible
  var isig = JSON.stringify(I);
  if (inSig === null) inSig = isig;
  if (isig !== inSig) {
    inSig = isig; clearTimeout(autoT);
    var one = L.filter(function (x) { return x.opts.length === 1; })[0];
    if (one && blank()) autoT = setTimeout(function () {
      autoT = null; if (JSON.stringify(input()) !== inSig || !blank()) return draw(true);
      var y = active().filter(function (z) { return z.r.id === one.r.id && z.opts.length === 1; })[0]; if (y) apply(y, y.opts[0], true); else draw(true);
    }, 900);
  }
  var sig = s.exam + '|' + JSON.stringify(L.map(function (x) { return [x.r.id, x.opts.map(function (o) { return o.label; })]; })) + '|' + JSON.stringify(Object.keys(mineAll()));
  var host = document.getElementById('sec-eda_datos') || document.getElementById('sec-col_datos');
  var cur = document.querySelector('.ctxsug');
  if (!force && cur && cur.isConnected && sig === lastSig && host && host.contains(cur)) return;
  if (cur) cur.remove();
  lastSig = sig;
  if (!L.length || !host || autoT) return; // se va a aplicar sola en un momento: no se pregunta lo que se contesta solo
  var bd = host.querySelector('.bd') || host, mine = mineAll();
  var anchor = bd.querySelector('.fld[data-f="indicacion_otra"]') || bd.querySelector('.fld[data-f="indic_txt"]');
  var box = el('div', 'ctxsug');
  box.appendChild(el('div', 'ctxh', 'Adaptar el examen a la indicación'));
  L.forEach(function (x) {
    var row = el('div', 'ctxrow');
    var tx = el('div', 'ctxtx'); tx.appendChild(el('b', null, x.r.title));
    if (x.opts.length === 1) tx.appendChild(el('span', null, mine[keyOf(x, x.opts[0])] ? 'Se aplicará tu versión guardada.' : x.opts[0].desc));
    else tx.appendChild(el('span', null, 'Elige el escenario (pasa el mouse sobre cada botón para ver qué agrega).'));
    row.appendChild(tx);
    var bt = el('div', 'ctxbt');
    x.opts.forEach(function (o, i) { bt.appendChild(btn(i === 0 ? 'primary' : '', o.label + (mine[keyOf(x, o)] ? ' ★' : ''), mine[keyOf(x, o)] ? 'Tu versión guardada' : o.desc, function () { clearTimeout(autoT); apply(x, o); })); });
    bt.appendChild(btn('ghost', 'No', 'No sugerir en este informe', function () { clearTimeout(autoT); dismiss(x); }));
    row.appendChild(bt); box.appendChild(row);
  });
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling); else bd.insertBefore(box, bd.firstChild);
}
document.addEventListener('endo:refresh', function () { try { draw(); } catch (e) { console.error('contexto', e); } });
document.addEventListener('endo:newreport', function () { inSig = null; clearTimeout(autoT); });
document.addEventListener('endo:loadstate', function () { inSig = null; clearTimeout(autoT); });
window.EndoUI.contexto = { rules: RULES, modes: MODES, active: active, apply: apply, quitar: quitar, saveMine: saveMine, mineAll: mineAll };

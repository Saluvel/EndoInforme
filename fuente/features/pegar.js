/* ===== pegar.js — «Crear plantilla desde mi Word o PDF» =====
   El médico trae su plantilla (o un informe suyo) en Word, PDF, OpenOffice, RTF o texto, o la pega, y la app arma una
   plantilla propia editable. La lectura del archivo está en leerdoc.js y leerpdf.js; todo ocurre en el computador.
   1) limpiar: fuera nombre, RUT, ficha, fechas y correos (sirve también si el documento es un informe real);
   2) bloques: un documento puede traer varias plantillas seguidas;
   3) parse: reconoce los títulos (ESÓFAGO:, «Estómago» solo en una línea, tablas…) y reparte el texto por sección;
   4) medidas: los números de un paciente (38 cm, Boston 9) quedan como espacio «____» que la app pide en cada informe;
   5) hallazgos: si el texto describe algo que la app conoce, lo PROPONE. Nunca queda marcado solo;
   6) revisión en pantalla antes de guardar.
   Solo se guarda lo que quedó bajo una sección reconocida y se muestra en la revisión: el resto se descarta. */
var U = window.EndoUI; if (!U) return;
var KEY = 'endoinforme.v1.templates';
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function nrm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function uid() { return Math.random().toString(36).slice(2, 10); }

// título → destino. sub: subsegmento que se conserva como "Bulbo: …" dentro de su sección
var RULES = [
  [/^(hallazgos|descripcion|informe|examen|resultado(s)?)( endoscopicos?| del (examen|procedimiento))?$/, 'gen'],
  [/^(identificacion|datos (del )?paciente|paciente|nombre|rut|r\.u\.t|run|dni|cedula|sexo|telefono|domicilio|direccion|servicio|sala|hora|edad|fecha|ficha|prevision|procedencia|medico|endoscopista|tratante|solicitante|n° examen|numero de examen)\b/, 'skip', 'datos del paciente'],
  [/^(recomendaciones|indicaciones( al alta| post| de alta)?|sugerencias|plan|control|tratamiento|conducta)\b/, 'alta'],
  [/^(indicacion|motivo( del examen)?|antecedentes|diagnostico de ingreso)\b/, 'skip', 'indicación'],
  [/^(premedicacion|sedacion|sedoanalgesia|anestesia|medicamentos|farmacos)\b/, 'sed'],
  [/^(preparacion|limpieza|boston)\b/, 'prep'],
  [/^tiempo de (retiro|retirada)\b/, 'skip', 'tiempo de retiro (la app lo pide en cada paciente)'],
  [/^tolerancia\b/, 'tol'],
  [/^(complicaciones|eventos adversos|incidentes)\b/, 'comp'],
  [/^(conclusion(es)?|diagnosticos?( endoscopicos?| final(es)?)?|impresion( diagnostica| endoscopica)?|juicio( clinico| diagnostico)?|idg|id|dg|dx)\b/, 'concl'],
  [/^(laringe|hipofaringe|faringe|orofaringe|faringolaringe)\b/, 'laringe', null, /^(laringe|hipofaringe|faringe)/],
  [/^(esofago|mucosa esofagica|union escamocolumnar|union (gastroesofagica|esofagogastrica)|ueg|uge|tercio (superior|medio|inferior|proximal|distal)|linea z|hiato|cardias)\b/, 'esofago', null, /^esofago/],
  [/^(estomago|mucosa gastrica|(camara|cavidad) gastrica|fondo( gastrico)?|cuerpo( gastrico)?|antro( gastrico)?|angulo\b(?!\s+(?:hepatico|esplenico))|incisura( angular(is)?)?|retrovision gastrica|reservorio gastrico)\b/, 'estomago', null, /^estomago/],
  [/^(piloro)\b/, 'piloro', null, /^piloro/],
  [/^(duodeno|mucosa duodenal|bulbo( duodenal)?|(primera|segunda) porcion( duodenal| del duodeno)?|d1|d2|papila)\b/, 'duodeno', null, /^duodeno/],
  [/^(ileon( terminal)?|neoileon|valvula ileocecal)\b/, 'ileon', null, /^ileon/],
  [/^(retrovision|retroflexion)$/, 'retro'],
  [/^(recto|canal anal|ano|region perianal|(retrovision|retroflexion) (rectal|en recto)|tacto rectal|inspeccion anal|muñon rectal|munon rectal)\b/, 'recto', null, /^recto/],
  [/^(colon|mucosa colonica|ciego|ascendente|transverso|descendente|sigmoides|angulo (hepatico|esplenico)|marco colonico)\b/, 'colon', null, /^colon$/],
  [/^(procedimientos?|terapeutica|biopsias?|test de ureasa|tecnica|equipo|instrumento|consentimiento|asistente|arsenalera|enfermer[ao]|tens)\b/, 'skip', 'procedimientos y biopsias (cambian en cada paciente)']
];
var EXAM_OF = { laringe: 'eda', esofago: 'eda', estomago: 'eda', piloro: 'eda', duodeno: 'eda', ileon: 'colono', colon: 'colono', recto: 'colono', prep: 'colono' };
var TITLE = { laringe: 'Laringe', esofago: 'Esófago', estomago: 'Estómago', piloro: 'Píloro', duodeno: 'Duodeno', ileon: 'Íleon', colon: 'Colon', recto: 'Recto y canal anal', sed: 'Sedación', prep: 'Preparación', concl: 'Conclusión', alta: 'Recomendaciones' };
// RUT con o sin puntos, con espacios o sin guion ("12.345.678-5", "12 345 678-5", "123456785"), incluida la palabra "RUT:" que lo antecede
var RUT = /(?:\b(?:R\.?\s?U\.?\s?[TN]\.?)\s*:?\s*)?\b\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s*-?\s*[\dkK]\b/gi;
// firma, despedida y fecha al final del informe: no son parte de la plantilla
var FIRMA = /^(atentamente|saluda atentamente|cordialmente|firma|firmado|dr\.?|dra\.?|doctor|doctora|m[eé]dico (endoscopista|tratante|informante)|endoscopista)\b|^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?,?\s+\d{1,2}\s+de\s+[a-záéíóú]+\s+(de|del)?\s*\d{4}/i;
// posible nombre de paciente dentro del texto
var NOMBRE = /(?:^|[\s,.;(])((?:[Pp]aciente|[Ss]r\.?|[Ss]ra\.?|[Ss]rta\.?|[Ss]eñor|[Ss]eñora|[Dd]on|[Dd]oña)\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/;

var KT = 'endoinforme.v1.titulos'; // títulos que este computador aprendió: { "mucosa": "estomago" }
function aprendidos() { try { var o = JSON.parse(localStorage.getItem(KT) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function aprende(h, to) { var o = aprendidos(); o[nrm(h)] = to; try { localStorage.setItem(KT, JSON.stringify(o)); } catch (e) { } }
function limpiaT(head) { return nrm(head).replace(/^\d{1,2}\s*[.)-]+\s*/, '').replace(/[.:\s]+$/, ''); }
function rule(head) {
  var t = limpiaT(head), ap = aprendidos();
  if (Object.prototype.hasOwnProperty.call(ap, t) && TITLE[ap[t]]) return { to: ap[t], sub: false, full: true };
  for (var i = 0; i < RULES.length; i++) { var m = t.match(RULES[i][0]); if (m) return { to: RULES[i][1], why: RULES[i][2], sub: RULES[i][3] ? !RULES[i][3].test(t) : false, full: m[0] === t }; }
  return null;
}
// ¿la frase completa es un título conocido? («Esófago», «CÁMARA GÁSTRICA»): sirve cuando no trae dos puntos
function esTitulo(s) { s = String(s || '').trim(); if (!s || s.length > 45) return false; var r = rule(s); return !!(r && r.full); }
function empiezaTitulo(l) { var m = String(l || '').match(/^([^:]{2,46}):/); return m ? !!rule(m[1]) : esTitulo(l) || !!sinPuntos(l); }
// «ESÓFAGO Mucosa…», «ESÓFAGO - Mucosa…», «ESÓFAGO. Mucosa…» → [título, resto]
function sinPuntos(l) {
  var m = String(l || '').match(/^((?:\d{1,2}[.)-]\s*)?[A-ZÁÉÍÓÚÜÑ]{3,}(?:\s+(?:Y\s+|DEL?\s+|LA\s+)?[A-ZÁÉÍÓÚÜÑ]{2,}){0,4})\s*(?:[-–—.|]\s*|\s)(?=[A-ZÁÉÍÓÚÜÑ¿(\[_]?[a-záéíóúñ_ \[(])(\S.*)$/);
  if (m && esTitulo(m[1])) return [m[1], m[2]];
  m = String(l || '').match(/^([^:]{2,45}?)\s+[-–—]\s+(\S.*)$/); if (m && esTitulo(m[1])) return [m[1], m[2]]; // «Esófago - normal»
  // «Recto Mucosa normal» (título en negrita que perdió el formato): título conocido y luego otra palabra con mayúscula
  m = /^[^:]{2,46}:/.test(l) ? null : String(l || '').match(/^((?:\S+\s+){1,4}?)([A-ZÁÉÍÓÚÜÑ][a-záéíóúñ]\S*.*)$/); var w = m ? m[1].trim() : '';
  for (; m; ) { var t = esTitulo(w) && rule(w); if (t && (EXAM_OF[t.to] || /^(sed|concl)$/.test(t.to)) && /^[A-ZÁÉÍÓÚ]/.test(w)) return [w, m[2]]; var n = m[2].match(/^(\S+)\s+([A-ZÁÉÍÓÚÜÑ][a-záéíóúñ].*)$/); if (!n || w.split(' ').length > 3) break; w += ' ' + n[1]; m = [0, 0, n[2]]; }
  return null;
}
function capHead(s) { s = String(s).trim(); if (s.length > 3 && s === s.toUpperCase()) s = s.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

// ---------- 1) datos del paciente: fuera ----------
var FICHA = /\b(?:n[°º.]?\s*(?:de\s+)?)?(?:ficha(?:\s+cl[ií]nica)?|historia cl[ií]nica|HC)\s*(?:n[°º.]*)?\s*:?\s*\d[\d.\-]*/gi;
var MESES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre';
var FECHA = new RegExp('\\b\\d{1,2}\\s?[\\/.-]\\s?\\d{1,2}\\s?[\\/.-]\\s?(?:19|20)?\\d{2}\\b|\\b(?:19|20)\\d{2}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}\\s+de\\s+(?:' + MESES + ')(?:\\s+(?:de|del)\\s+\\d{4})?', 'gi');
var CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
var LET = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
// palabras con mayúscula que no son personas (epónimos, clasificaciones) y vocabulario del informe
var NOPERS = /^(tercios?|superior|inferior|medi[ao]|proximal|distal|anterior|posterior|derech[ao]|izquierd[ao]|ascendente|descendente|transverso|sigmoides|mayor|menor|los|las|la|el|de|del|y|e|en|con|sin|se|a|angeles|kimura|takemoto|helicobacter|pylori|barrett|forrest|paris|boston|praga|prague|hill|roux|billroth|treitz|vater|winslow|schatzki|zenker|mallory|weiss|dieulafoy|crohn|sydney|toronto|borrmann|siewert|brunner|lugol|olympus|fuji|fujifilm|pentax|chicago|spigelman|kudo|sano|haggitt|zargar|sarin|cameron|meckel|bauhin|houston|morgagni|kaposi|whipple|nissen|heller|hartmann|mayo|rutgeerts|goligher|peg|eggim|operative|olga|olgim|usmstf|esge|maps|servicio|urgencias?|endoscopi[ao]s?|colonoscopi[ao]s?|digestiva|alta|unidad|clinica|hospital|centro|instituto|universidad|medico|tratante|control|regimen|liviano|dieta|biopsias?|ureasa|test|nbi|bli|lci|evis|exera|normal|gastroenterolog[ia]a?|policlinico|informe|conclusion|indicaciones|recomendaciones|esofago|estomago|duodeno|piloro|bulbo|antro|cuerpo|fondo|incisura|angulo|colon|ciego|recto|ileon|sigmoides|ascendente|descendente|transverso|mucosa|hernia|hiatal|reposo|relativo|ayuno|horas)$/;
// «balón 10-11-12 mm», «Savary 9-11-12,8», «27-33-38 Fr»: son calibres, no una fecha (v1.2.80)
function esFecha(m, off, t) {
  var g = /^(\d{1,2})\s?[\/.-]\s?(\d{1,2})\s?[\/.-]\s?(\d{2,4})$/.exec(m); if (!g) return true; if (+g[1] > 31 || +g[2] > 12 || !+g[1] || !+g[2]) return false; if (g[3].length === 4) return true;
  return !/^\s*(?:[.,]\d|mm\b|cm\b|fr\b|french|-\s?\d)/i.test(t.slice(off + m.length)) && !/(?:\bcre\b|bal[oó]n\w*|savary|buj[ií]as?|dilat\w*|maloney|boston|bbps|hidrost[aá]tico)[^\n.;]{0,40}$/i.test(t.slice(0, off)) && !(+g[1] < +g[2] && +g[2] < +g[3] && +g[3] < 21 && +g[3] - +g[1] < 5 && /-/.test(m));
}
function palabras(s) { return String(s || '').match(new RegExp('[' + LET + ']+', 'g')) || []; }
function mayus(w) { return /^[A-ZÁÉÍÓÚÜÑ]/.test(w); }
function quitaRut(t, Q) { return t.replace(RUT, function (m, off) { // 9 dígitos después de «fono» o «llamar al» son un teléfono, no un RUT
  if (!/[-.kK]|R\.?\s?U/.test(m) && /(fono|tel[eé]fono|tel\.?|celular|llam\w*|whatsapp|contacto|mesa central)[^\n]{0,25}$/i.test(t.slice(0, off))) return m;
  if (Q) Q.ruts++; return ''; }); }
function limpiar(t) {
  var Q = { ruts: 0, fichas: 0, nombres: 0, fechas: 0, correos: 0 }, N = {};
  t = String(t || '').replace(/\r/g, '').replace(/\u00a0/g, ' ');
  // nombre escrito en el encabezado: se busca y se borra en todo el documento
  t.replace(/(?:^|[\n\t ;|])(?:nombres?(?: y apellidos?)?(?: del? paciente)?(?: completo)?|apellidos?(?: y nombres?)?|paciente)\s*:\s*([^\n:]{3,80})/gi, function (m, v) {
    v = v.replace(/\s+(?:r\.?u\.?[tn]\.?|edad|fecha|ficha|sexo|previsi[oó]n|c[eé]dula|dni|n[°º])\b[^]*$/i, '').replace(/\d[^]*$/, '');
    var w = palabras(v); if (w.length < 1 || w.length > 7 || !w.every(function (x) { return mayus(x) || /^(de|del|la|las|los|y)$/.test(x); })) return m;
    w.forEach(function (x) { var k = nrm(x); if (k.length > 2 && !/^(del|las|los|xxx+)$/.test(k)) N[k] = 1; }); return m; });
  // lo mismo sin dos puntos («Nombre Juana Pérez RUT 11…»): al menos dos palabras con mayúscula
  (t.match(new RegExp('^[ \\t]*(?:[Nn]ombre|NOMBRE|[Pp]aciente|PACIENTE)(?: del paciente| completo)?[ \\t]+(?:[A-ZÁÉÍÓÚÜÑ][' + LET + ']+[ \\t]*){2,6}', 'gm')) || []).forEach(function (m) { palabras(m).slice(1).some(function (x) { var k = nrm(x); if (/^(rut|run|edad|fecha|ficha|sexo|prevision|cedula|dni)$/.test(k)) return true; if (k.length > 2 && mayus(x) && !NOPERS.test(k)) N[k] = 1; return false; }); });
  if (Object.keys(N).length) {
    t = t.split('\n').map(function (l) {
      if (/^\s*(nombres?|apellidos?|paciente)\b[^:]*:/i.test(l)) return l; // el encabezado se descarta entero más abajo
      return l.replace(new RegExp('[' + LET + ']+(?:\\s+[' + LET + ']+)*', 'g'), function (run, off) {
        var ps = run.split(/(\s+)/), hit = ps.map(function (w) { return mayus(w) && N[nrm(w)] ? 1 : 0; }), tot = hit.reduce(function (a, b) { return a + b; }, 0); if (!tot) return run;
        var o = '', n = 0; ps.forEach(function (w, i) {
          var solo = !(hit[i - 2] || hit[i + 2]), pre = nrm(ps[i - 2] || '');
          var medio = (i > 0 || (off > 0 && !/[.:;]\s*$/.test(l.slice(0, off)))) && l !== l.toUpperCase();
          if (hit[i] && (!solo || /^(sr|sra|srta|don|dona|senor|senora|paciente)$/.test(pre) || (medio && !NOPERS.test(nrm(w))))) { n++; o = o.replace(/\s+$/, '').replace(/(^|\s)(sr|sra|srta|don|doña|señora?|paciente)$/i, function (m, e, h) { return e + (h.charAt(0) === h.charAt(0).toUpperCase() ? 'Paciente' : 'paciente'); }); } else o += w;
        });
        if (n) Q.nombres++; return o; });
    }).join('\n');
  }
  Q.real = Object.keys(N).length > 0;
  t = quitaRut(t, Q); if (Q.ruts) Q.real = true;
  t = t.replace(FICHA, function () { Q.fichas++; Q.real = true; return ''; });
  t = t.replace(CORREO, function () { Q.correos++; return ''; });
  t = t.split('\n').map(function (l) { return FIRMA.test(l.trim()) || /^\s*fecha\b/i.test(l) ? l : l.replace(FECHA, function (m) { var off = arguments[arguments.length - 2]; if (!esFecha(m, off, l)) return m; Q.fechas++; return '____'; }); }).join('\n');
  t = t.replace(/(paciente[^.\n]{0,30}?)\b\d{1,3}(\s+años)/gi, '$1____$2');
  return { texto: t, q: Q };
}
// nombres que pudieron quedar: dos o más palabras seguidas con mayúscula dentro de una frase
function sospechas(t) {
  var out = [];
  String(t || '').split(/\n/).forEach(function (l) { if (l === l.toUpperCase()) return;
    var re = new RegExp('(^|[.:;]\\s*)?((?:Dr|Dra)\\.?\\s+)?([A-ZÁÉÍÓÚÜÑ][' + LET + ']+(?:\\s+(?:de |del |la )*[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]+)+)', 'g'), m;
    while ((m = re.exec(l))) { var w = palabras(m[3]).filter(function (x) { return mayus(x) && !(x.length > 1 && x === x.toUpperCase()); }); if (m[1] != null && !m[2]) w = w.length > 2 ? w : w.slice(1); w = w.filter(function (x) { return !NOPERS.test(nrm(x)); }); if ((w.length >= 2 || (w.length && m[2])) && out.indexOf(m[3]) < 0) out.push(m[3]); }
    var n = l.match(NOMBRE); if (n && out.indexOf(n[1]) < 0 && !out.some(function (o) { return n[1].indexOf(o) >= 0; })) out.push(n[1]);
  });
  return out;
}

// ---------- 2) espacios por llenar y medidas ----------
function espacios(t) { // cada quien los marca a su modo: ___, ......, XX, [ ], (   ), {campo}, <campo>, ☐ sí ☐ no
  return String(t || '').replace(/\{\{?\s*([^{}\n]{0,40}?)\s*\}?\}/g, function (m, a) { return a ? '[' + a + ']' : '____'; }).replace(/<\s*([^<>\n\d]{1,40}?)\s*>/g, '[$1]')
    .replace(/_(?:\s?_)+/g, '____').replace(/\.{4,}|…{2,}|\*{3,}|#{2,}/g, '____').replace(/\[[\s_.xX]*\]|\([\s_]+\)/g, '____').replace(/(^|[^A-Za-z])[Xx]{2,}(?![A-Za-z])/g, '$1____')
    .replace(/[☐□]\s*([^☐□\n]{1,25}?)\s*[☐□]\s*([^☐□\n.,;]{1,25})/g, function (m, a, b) { return '[' + a.trim() + '/' + b.trim() + ']'; }).replace(/[☐□☒☑]\s*/g, '')
    .replace(/(?:____\s*){2,}/g, '____ ').replace(/ +([.,;])/g, '$1');
}
var UNI = '(?:cms?|mms?|cc|ml|mg|mcg|µg|μg|ug|min(?:utos?)?|cent[ií]metros?|mil[ií]metros?)', NU = '\\d+(?:[.,]\\d+)?';
var MED = new RegExp('(^|[^\\d.,_])(' + NU + '(?:\\s*(?:cms?|mms?)?\\s*(?:x|×|por|-|–|a|y)\\s*' + NU + ')*)(\\s*' + UNI + ')(?![A-Za-z])', 'gi');
var PUNT = new RegExp('\\b((?:(?:escala|puntaje|score|total|indice)\\s+(?:de\\s+)?)?(?:boston|bbps|toronto|eggim|praga|prague)(?:\\s+(?:total|bowel|score|de))*)\\s*[:=(]?\\s*(?:C\\s?\\d+\\s?M\\s?\\d+|\\d+(?:\\s*[+\\/\\-]\\s*\\d+)*(?:\\s*[=(]\\s*\\d+(?:\\s*\\/\\s*\\d+)?\\)?)?)(?:\\s*(?:puntos|pts))?', 'gi');
function medidas(t) { // devuelve { t, n }: «a 38 cm» → «a ____ cm». Los límites («pólipos mayores de 5 mm») y los intervalos de control se respetan
  var n = 0;
  t = String(t || '').replace(PUNT, function (m, a) { n++; return a + ' ____'; }).replace(MED, function (m, a, b, c, off, all) { if (/(mayor(es)?|menor(es)?|superior(es)?|inferior(es)?|hasta|m[aá]s|menos)\s+(de|a|que)?\s*(los\s+)?$|[<>≥≤]\s*$|cada\s*$/i.test(all.slice(0, off) + a)) return m; n++; return a + '____' + (/^\s/.test(c) ? c : ' ' + c); });
  return { t: t, n: n };
}

// ---------- 3) títulos → secciones ----------
var MIT = null;
function preparar(t) { // títulos en medio de la línea («… normal. ESTÓMAGO: …») y títulos sin dos puntos
  if (!MIT) MIT = /([^\n])[ \t]+((?:[A-ZÁÉÍÓÚÜÑ]{4,}(?:[ \t]+(?:Y[ \t]+|DE[ \t]+)?[A-ZÁÉÍÓÚÜÑ]{2,}){0,3}))[ \t]*:/g;
  t = String(t || '').replace(MIT, function (m, a, h, off, all) { if (esTitulo(h)) return a + '\n' + h + ':'; var w = h.split(/[ \t]+/); for (var i = 1; i < w.length; i++) { var q = w.slice(i).join(' '); if (esTitulo(q) && !rule(q).sub) return a + ' ' + w.slice(0, i).join(' ') + '\n' + q + ':'; } return m; });
  return sinFrascos(t.split('\n').map(function (l) { var s = sinPuntos(l.replace(VIN, '').trim()); return s ? s[0] + ': ' + s[1] : l; })).join('\n');
}
var VIN = /^\s*[-•*·▪➢]\s*/;
// «BIOPSIAS» seguido de «* Esófago:», «Antro: 2 muestras»… es la lista de frascos, no la descripción de esas secciones
function sinFrascos(L) {
  var dentro = false, sig = function (i) { while (++i < L.length) if (L[i].trim()) return L[i].replace(VIN, '').trim(); return ''; };
  return L.filter(function (l, i) {
    var s = l.replace(VIN, '').trim(); if (!s) return true;
    var m = s.match(/^([^:]{2,46}):\s*(.*)$/), h = m ? m[1] : s, r = rule(h);
    if (/^(toma de )?(biopsias?|muestras?|frascos?)\b/.test(limpiaT(h)) && s.length < 60) { dentro = true; return true; }
    if (!dentro) return true;
    if (m && r && EXAM_OF[r.to]) {
      var b = m[2].trim(), n = sig(i), nr = rule(n.replace(/:.*$/, ''));
      if (b ? b.length < 60 && /^(_{2,}|\[|no\b|s[ií]\b|\d)|muestra|frasco|biops/i.test(b) : VIN.test(l) || !n || /:\s*$/.test(n) || (nr && !EXAM_OF[nr.to])) return false;
    }
    dentro = false; return true;
  });
}
// ---------- informes en prosa, sin títulos: cada frase va a la sección del órgano que nombra ----------
var ORG = { eda: [['esofago', /\besofag(o|ic)|\blinea z\b|union (escamo|esofago|gastro)|\bhiat|\bcardias|pinzamiento|cricofaring/], ['estomago', /\bestomago|\bgastric[oa]|\bantr(o|al)\b|\bcuerpo\b|\bfondo\b|\bfundus|\bincisura|\bretrovision/], ['piloro', /\bpiloro|\bpiloric/], ['duodeno', /\bduoden(o|al)|\bbulbo\b|\bpapila\b|\bd2\b|segunda porcion/]],
  colono: [['ileon', /\bileon\b|\bileal/], ['colon', /\bcolon\b|\bcolonic|\bciego|\bsigmoides|\bascendente|\btransverso|\bdescendente|ileocecal|apendicular/], ['recto', /\brecto\b|\brectal|\banal\b|\bano\b|hemorroid/]] };
var SOLOC = /^(eda|endoscopia( digestiva)?( alta)?|gastroscopia|colonoscopia|examen|estudio)\b.{0,60}\b(normal|sin (alteraciones|lesiones|hallazgos))/;
function prosa(out) {
  var L = out.pre, todo = nrm(L.join('\n')), esC = /colonoscopia/.test(todo), esE = /endoscopia digestiva|endoscopia alta|\beda\b|gastroscopia|gastroduodenoscopia/.test(todo), F = [];
  L.forEach(function (l) { if (TEX.test(nrm(l)) || (l.length < 70 && !/[.;:]$/.test(l) && /^(informe|plantilla|reporte)\b/.test(nrm(l)))) return; l.split(/\.\s+(?=[A-ZÁÉÍÓÚÜÑ¿])/).forEach(function (f) { f = f.replace(/[.\s]+$/, ''); if (f) F.push(f); }); });
  var cual = function (f, ex) { var n = nrm(f), b = null, p = 1e9; ex.forEach(function (e) { ORG[e].forEach(function (o) { var i = n.search(o[1]); if (i >= 0 && i < p) { p = i; b = o[0]; } }); }); return b; };
  var hay = function (e) { return F.filter(function (f) { return cual(f, [e]); }).length; }, ex = esC && !esE ? ['colono'] : esE && !esC ? ['eda'] : ['eda', 'colono'].filter(hay);
  if (!F.some(function (f) { return cual(f, ex); })) return false;
  var cur = null, antes = [], secs = {}, orden = [], put = function (k, f) { if (!secs[k]) { secs[k] = []; orden.push(k); } secs[k].push(f); }, usado = false;
  F.forEach(function (f, i) {
    var n = nrm(f), k;
    if (i === F.length - 1 && SOLOC.test(n) && !out.concl.eda.length && !out.concl.colono.length) { out.concl[ex[0] || 'eda'].push(f); return; }
    if (/\b(preparacion|boston)\b/.test(n) && ex.indexOf('colono') >= 0) { out.prep += (out.prep ? ' ' : '') + f; return; }
    if (/\b(sedacion|midazolam|propofol|fentanilo|lidocaina|anestesia)\b/.test(n) && !cur) { out.sed += (out.sed ? ' ' : '') + f; return; }
    k = /^(se )?(introduce|introdujo|avanza|avanzo|progresa|progreso|pasa|realiza|realizo)\b/.test(n) && !cur ? (ex[0] === 'colono' ? 'colon' : 'esofago') : cual(f, ex) || cur;
    if (!k) { antes.push(f); return; }
    if (antes.length) { antes.forEach(function (a) { put(k, a); }); antes = []; }
    put(k, f); cur = k; usado = true;
  });
  if (!usado) return false;
  out.secs = secs; out.order = orden; out.prosa = true; out.pre = []; return true;
}
function parse(txt) {
  var out = { secs: {}, order: [], skipped: [], ruts: 0, pre: [], concl: { eda: [], colono: [] }, alta: [], sed: '', prep: '', tol: '', comp: '', names: [], sueltos: [] };
  txt = String(txt || '').replace(/\r/g, '').replace(/\u00a0/g, ' ');
  txt = quitaRut(txt, out);
  out.fichas = (txt.match(FICHA) || []).length; txt = txt.replace(FICHA, '');
  // restos de conectores tras borrar ("… y  y .", ", ,")
  txt = preparar(txt).split('\n').map(function (l) { return l.replace(/(?:\s*(?:\by\b|,|;))+\s*(?=[.]|$)/g, '').replace(/\.\s*\.(?!\.)/g, '.').replace(/\s{2,}/g, ' ').replace(/\s+([.,;])/g, '$1'); }).join('\n');
  var cur = null, lastEx = null, suel = null;
  var put = function (to, line) {
    if (!line) return;
    if (to === 'concl') { (out.concl[lastEx || 'eda']).push(line); return; }
    if (to === 'alta') { out.alta.push(line); return; }
    if (to === 'sed' || to === 'prep' || to === 'tol' || to === 'comp') { out[to] += (out[to] ? ' ' : '') + line; return; }
    if (!out.secs[to]) { out.secs[to] = []; out.order.push(to); }
    out.secs[to].push(line);
  };
  var prevL = '';
  txt.split('\n').forEach(function (raw) {
    var line = raw.replace(/^\s*[-•*·▪➢]\s*/, '').trim(); if (!line) return;
    line = line.replace(/^[,;:\s]+|[,;\s]+$/g, '').replace(/\s*,\s*,/g, ','); if (!line) return;
    if (FIRMA.test(line)) { cur = { to: 'skip' }; if (out.skipped.indexOf('firma y fecha') < 0) out.skipped.push('firma y fecha'); return; }
    var nm0 = line.match(NOMBRE); if (nm0 && out.names.indexOf(nm0[1]) < 0) out.names.push(nm0[1]);
    var m = line.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ°\d][A-Za-zÁÉÍÓÚÜÑáéíóúüñ° .\/()-]{1,45}?)\s*:\s*(.*)$/);
    var caps = line.length <= 45 && line === line.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(line);
    // «…sin otros / hallazgos.»: la línea se cortó a mitad de frase, no es un título
    var corte = !m && !caps && /^[a-záéíóúñ]/.test(line) && /(?:\b(?:sin|de|del|el|la|los|las|en|y|e|o|u|con|hasta|otros|otras|al|a|ni|por|se observan?)|,)$/i.test(prevL); prevL = line;
    var head = m ? m[1] : caps || (!corte && esTitulo(line)) ? line : null;
    var r = head ? rule(head) : null;
    // línea en mayúsculas dentro de la conclusión («ESOFAGITIS LOS ÁNGELES A», «CONTROL…»): es conclusión, no un título
    if (r && !m && !r.full && cur && cur.to !== 'skip') r = null;
    if (r) {
      var body = m ? m[2].trim() : ''; suel = null;
      if (r.to === 'gen') { cur = null; if (body) out.pre.push(body); return; }
      if (r.to === 'skip') { cur = { to: 'skip' }; if (out.skipped.indexOf(r.why) < 0) out.skipped.push(r.why); return; }
      if (r.to === 'retro') { r.to = lastEx === 'colono' ? 'recto' : 'estomago'; r.sub = true; } // "Retrovisión:" va con el examen en curso
      if (EXAM_OF[r.to]) lastEx = EXAM_OF[r.to];
      cur = { to: r.to };
      if (r.sub) put(r.to, capHead(head.replace(/^\d{1,2}\s*[.)-]+\s*/, '')) + ': ' + (body || ''));
      else put(r.to, body);
      return;
    }
    // título en mayúsculas que no conozco, después de alguna sección: se muestra aparte y el médico dice dónde va
    if (m && m[1] === m[1].toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(m[1]) && out.order.length && cur && cur.to !== 'skip') { suel = { head: m[1], txt: m[2] }; out.sueltos.push(suel); return; }
    if (suel) { suel.txt += (suel.txt ? ' ' : '') + line; return; }
    if (!cur) { out.pre.push(line); return; }
    if (cur.to === 'skip') return;
    // nombre solo en una línea al final (firma sin «Dr.»)
    if ((cur.to === 'alta' || cur.to === 'concl') && !m && pareceNombre(line)) { cur = { to: 'skip' }; if (out.skipped.indexOf('firma y fecha') < 0) out.skipped.push('firma y fecha'); return; }
    put(cur.to, line);
  });
  if (!out.order.length && out.pre.length) prosa(out);
  var exs = {}; out.order.forEach(function (k) { exs[EXAM_OF[k]] = 1; }); if (out.prep && (!exs.eda || prepVal(out.prep) || /boston|colon/.test(nrm(out.prep)))) exs.colono = 1; // "Preparación: ayuno de 8 horas" en una EDA no la vuelve colonoscopia
  out.exam = exs.eda && exs.colono ? 'ambos' : exs.colono ? 'colono' : 'eda';
  if (out.exam === 'colono' && out.concl.eda.length) { out.concl.colono = out.concl.eda.concat(out.concl.colono); out.concl.eda = []; }
  return out;
}
function pareceNombre(l) { var w = l.trim().split(/\s+/); return w.length >= 2 && w.length <= 4 && w.every(function (x) { return /^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]{2,}$/.test(x) || /^(de|del|la)$/.test(x); }) && w.filter(function (x) { return !NOPERS.test(nrm(x)); }).length >= 2 && !vocab(w[0]); }

// ---------- varias plantillas en un mismo documento ----------
var TEX = /^(?:informe (?:de )?)?(?:video ?)?(endoscopia digestiva alta|endoscopia alta|eda|gastroscopia|esofagogastroduodenoscopia|colonoscopia|ileocolonoscopia)(?: (?:total|completa|larga))?$/;
function bloques(txt, separar) {
  var L = preparar(txt).split('\n'), cur = {}, first = null, concl = false, ex = null, todo = {}, cortes = [], rep = false;
  L.forEach(function (l, i) {
    var s = l.replace(/^\s*[-•*·]\s*/, '').trim(), m = s.match(/^([^:]{2,46}):/), h = m ? m[1] : esTitulo(s) ? s : null, r = h ? rule(h) : null; if (!r) return;
    if (r.to === 'concl') { if (first) concl = true; return; } if (!EXAM_OF[r.to] || r.sub || r.to === 'prep') return;
    var otro = ex && EXAM_OF[r.to] !== ex, ya = cur[r.to];
    if ((ya && (concl || r.to === first)) || (otro && concl)) {
      var j = i, tit = false; // el nombre de la plantilla y su encabezado vienen justo antes
      while (j > 0 && i - j < 14) { var p = L[j - 1].trim(), pm = p.match(/^([^:]{2,46}):/), pr = pm && rule(pm[1]); if (!p) { j--; continue; } if (pr && /^(skip|sed|prep|gen|tol|comp)$/.test(pr.to) || TEX.test(nrm(p))) { j--; continue; } if (!tit && !pm && p.length <= 70 && !/[.;,]$/.test(p) && !/^[-•*]/.test(p) && (/^(plantilla\b|\d+\s*[.)-])/i.test(p) || !(L[j - 2] || '').trim())) { tit = true; j--; continue; } break; }
      cortes.push(j); if (todo[r.to]) rep = true; cur = {}; first = null; concl = false; ex = null;
    }
    cur[r.to] = 1; todo[r.to] = 1; if (!first) first = r.to; ex = EXAM_OF[r.to];
  });
  var sep = cortes.length > 0 && !rep; if (sep && !separar) cortes = [];
  var B = [], a = 0; cortes.concat([L.length]).forEach(function (c) { var t = L.slice(a, c); a = c; if (t.join('').trim()) B.push(t.join('\n')); });
  return { lista: B, separable: sep };
}

// ---------- nombre de la plantilla ----------
var VOC = null;
function vocab(w) { // palabra del vocabulario de la app (nombres de hallazgos y plantillas): sirve para no guardar nombres de personas
  if (!VOC) { VOC = {}; 'normal normales eda colonoscopia endoscopia alta digestiva colono gastritis duodenitis plantilla mi mis control tamizaje screening informe con sin de del la el en y a por para post pre tipo sano sana completa ileoscopia sedacion biopsia biopsias ureasa'.split(' ').forEach(function (x) { VOC[x] = 1; });
    try { EndoApp._R.findings.concat(EndoApp._R.presets).forEach(function (f) { nrm([f.label, f.keywords, f.kw, f.group].join(' ')).split(/[^a-zñ]+/).forEach(function (x) { if (x.length > 2) VOC[x] = 1; }); }); } catch (e) { } }
  return !!VOC[nrm(w).replace(/[^a-zñ]/g, '')];
}
var EXN = { eda: 'EDA', colono: 'colonoscopia', ambos: 'EDA + colonoscopia' };
function nombreDe(P, blq, archivo, varias) {
  var pre = blq.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), cand = '';
  for (var i = 0; i < pre.length && i < 14; i++) { var l = pre[i], m = l.match(/^([^:]{2,46}):/); if (m && /^plantilla$/i.test(m[1].trim())) { cand = l.slice(m[0].length).trim(); break; } if (m && rule(m[1]) && !/^(skip|gen)$/.test(rule(m[1]).to) || esTitulo(l)) break; if (!m && l.length <= 70 && !TEX.test(nrm(l))) cand = cand || l; }
  var ok = function (s) { var w = palabras(s); return w.length && w.some(function (x) { return x.length > 3; }) && w.every(vocab); };
  cand = cand.replace(/^(plantilla\s*)?(n[°º]?\s*)?\d*\s*[.):-]*\s*/i, '').replace(/[.:]+$/, '').trim();
  if (ok(cand)) return (cand === cand.toUpperCase() ? capHead(cand) : cand).replace(/\beda\b/gi, 'EDA');
  var a = String(archivo || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_\-.]+/g, ' ').replace(/\d+|\([^)]*\)/g, ' ').replace(/(^|\s)[A-Za-z](?=\s)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!varias && ok(a)) return capHead(a).replace(/\beda\b/gi, 'EDA');
  return 'Mi ' + EXN[P.exam];
}

// ---------- 4) hallazgos que la app reconoce en el texto (propuestos, nunca marcados) ----------
var ANOR = /\b(eritem|erosi|ulcer|polip|diverticul|hemorroid|esofagitis|gastritis|duodenitis|colitis|ileitis|proctitis|atrofi|metaplasi|varic|estenosi|hernia|barrett|lesion|tumor|neoplas|masa\b|angiodisplas|angiectasi|nodul|sangr|hemorrag|edema|friab|fisura|congesti|hiperemi|plicoma|fistul|anillo|membrana|candid|exudad|pseudopolip|petequi|xantoma|lipoma|melanosis|cicatri|retraccion|deformad|incontinente|incompetente|dehiscen|aftas?\b|aftoid|gastropati|mosaico|coagul|fibrina)/g;
var NEGA = /\b(sin|no|ni|ausencia|libre de|descarta\w*|niega)\b/, FINNEG = /\b(se (observa|aprecia|identifica|evidencia|visualiza|describe)n?|con|pero|aunque|presenta|excepto|salvo|destaca|impresiona)\b/;
function anormal(t) { // frases que afirman algo anormal («sin úlceras ni pólipos» no cuenta)
  return String(t || '').replace(/____/g, ' ').replace(/\[[^\]]*\]/g, ' ').split(/[.;\n]+/).filter(function (f) {
    var n = nrm(f), m; ANOR.lastIndex = 0;
    while ((m = ANOR.exec(n))) { var a = n.slice(0, m.index), i = a.search(NEGA); while (i >= 0) { var resto = a.slice(i).replace(/^no se \w+/, 'no'), q = resto.search(FINNEG); if (q < 0) break; var c = a.length - resto.length + q + 1, j = a.slice(c).search(NEGA); i = j < 0 ? -1 : c + j; } if (i < 0) return true; }
    return false;
  });
}
function frase(txt, src) { // la frase original del documento de donde salió la propuesta
  var w = nrm(src).split(/[^a-z0-9ñ]+/).filter(function (x) { return x.length > 3; }), best = '', b = -1;
  anormal(txt).forEach(function (f) { var n = nrm(f), k = w.filter(function (x) { return n.indexOf(x) >= 0; }).length; if (k > b) { b = k; best = f; } }); return (best || src).trim();
}
function hallazgos(exam, sec, txt) {
  if (!U.dictexamen || !U.probar || !txt) return [];
  var out = [];
  try {
    U.probar(exam, function () {
      var t = anormal(txt).map(function (f) { return f.trim(); }).join('. '); if (!t) return;
      if (sec === 'estomago') t = t.replace(/(mucosa|zonas?|parches?)( de mucosa)? (eritematosa|congestiva|erosiva)s?/gi, 'gastropatía $3');
      (U.dictexamen.parse(TITLE[sec] + ': ' + t).items || []).forEach(function (it) {
        if (it.kind !== 'find' || (it.low && it.named !== 'kw') || !it.named || !it.r || !it.r.it.f || it.r.it.s.id !== sec) return;
        if (!anormal(it.src).length || (/autoinmune/i.test(it.r.it.f.label) && !/autoinmune/i.test(txt))) return;
        var f = it.r.it.f, vals = JSON.parse(JSON.stringify((it.r.pv && it.r.pv.vals) || {})); if (out.some(function (o) { return o.fid === f.id; })) return;
        out.push({ fid: f.id, label: f.label, vals: vals, src: frase(txt, it.src), on: false });
      });
    });
  } catch (e) { console.error('plantilla: hallazgos', e); }
  return out;
}
function hallazgoFi(sec, H, conMed) { // hallazgo de plantilla: lo dicho en el texto; tamaño, número y sitio que no estaban se piden
  var f = window.EndoApp._R.findings.filter(function (x) { return x.id === H.fid; })[0], v = U.ctx.initVals(sec, H.fid), ask = [];
  Object.keys(H.vals).forEach(function (k) { v[k] = H.vals[k]; });
  (f.fields || []).forEach(function (c) { var dicho = Object.prototype.hasOwnProperty.call(H.vals, c.id);
    if (c.type === 'size' || (c.type === 'num' && dicho)) { if (!dicho || !conMed) v[c.id] = ''; ask.push(c.id); }
    else if ((c.type === 'loc' || c.type === 'locs') && !dicho) { v[c.id] = c.type === 'locs' ? [] : ''; ask.push(c.id); }
    else if (c.type === 'chips' && dicho) ask.push(c.id); });
  return { fid: H.fid, v: v, ask: ask };
}

// ---------- documento → plantillas por revisar ----------
var OTRO = /^(?:informe (?:de )?)?(cpre|colangiopancreatografia\b.*|(?:ultra|endo)sono(?:grafia|scopia)\b.*|ecoendoscopia\b.*|ultrasonido endoscopico\b.*|enteroscopia\b.*|(?:video ?)?capsula endoscopica\b.*|(?:fibro)?broncoscopia\b.*|manometria\b.*|ph ?metria\b.*)$/;
function otroExamen(txt) { var o = ''; String(txt).split('\n').slice(0, 25).some(function (l) { l = l.trim(); if (l.length > 70) return false; var m = nrm(l).replace(/[.:\s]+$/, '').match(OTRO); if (m) o = l.replace(/[.:\s]+$/, ''); return !!m; }); return o; }
function analizar(txt, archivo, o) {
  o = o || {}; var C = limpiar(txt), B = bloques(espacios(C.texto), o.separar), T = [];
  B.lista.forEach(function (b) {
    var P = parse(b); if (!P.order.length) return;
    var t = { P: P, exam: P.exam, on: true, medOn: true, name: nombreDe(P, b, archivo, B.lista.length > 1), secs: [], concl: {}, nMed: 0, fuera: P.skipped, sueltos: P.sueltos.map(function (s) { return { head: s.head, txt: s.txt, to: '' }; }), sed: P.sed, prep: P.prep, tol: tolVal(P.tol), sinEv: sinEv(P.comp), compTxt: P.comp, prosa: !!P.prosa, antes: P.pre.filter(function (l) { return palabras(l).length > 7; }).join(' '), alta: '' };
    P.order.forEach(function (k) { var tx = P.prosa ? joinSent(P.secs[k]) : parrafos(P.secs[k]); if (!tx) return; var M = medidas(tx); t.nMed += M.n; t.secs.push({ id: k, orig: tx, med: M.t, n: M.n, txt: M.t, anor: anormal(tx).length > 0, hall: hallazgos(P.exam, k, tx) }); });
    ['eda', 'colono'].forEach(function (ex) { if (!P.concl[ex].length) return; var tx = P.concl[ex].join('\n'), M = medidas(tx); t.nMed += M.n; t.concl[ex] = { orig: tx, med: M.t, n: M.n, txt: M.t }; });
    t.alta = P.alta.length ? joinSent(P.alta.map(function (l) { return l.replace(/^\s*\d+\s*[.)-]+\s*/, ''); })) : '';
    if (t.secs.length) T.push(t);
  });
  var vis = {}; T.forEach(function (t) { var n = t.name, i = 2; while (vis[nrm(t.name)]) t.name = n + ' (' + i++ + ')'; vis[nrm(t.name)] = 1; });
  var ot = otroExamen(C.texto); if (ot) T = T.filter(function (t) { return t.secs.some(function (s) { return /^(esofago|estomago|colon)$/.test(s.id); }); });
  return { lista: T, q: C.q, separable: B.separable, otro: ot };
}
function toState(P) { // informe pegado tal cual, sin revisión (compatibilidad)
  var t = { exam: P.exam, secs: P.order.map(function (k) { return { id: k, txt: joinSent(P.secs[k]), hall: [] }; }), concl: {}, sed: P.sed, prep: P.prep, alta: P.alta.length ? joinSent(P.alta.map(function (l) { return l.replace(/^\s*\d+\s*[.)-]+\s*/, ''); })) : '' };
  ['eda', 'colono'].forEach(function (ex) { if (P.concl[ex].length) t.concl[ex] = { txt: P.concl[ex].join('\n') }; });
  return aEstado(t);
}
function marcado(T, ex) { return T.secs.some(function (s) { return EXAM_OF[s.id] === ex && s.hall.some(function (h) { return h.on; }); }); }
function aEstado(T) {
  var st = { exam: T.exam, sections: {}, frascos: [], conclNormOv: {} };
  T.secs.forEach(function (s) {
    var on = s.hall.filter(function (h) { return h.on; }), tx = s.txt.trim();
    if (on.length) st.sections[s.id] = { findings: on.map(function (h) { return hallazgoFi(s.id, h, !T.medOn); }) };
    else if (tx) { st.sections[s.id] = { ovNormal: tx, findings: [] }; if (anormal(tx).length) st.sections[s.id].ovHall = true; }
  });
  if (T.sed) {
    var hx = T.exam === 'colono' ? 'col_datos' : 'eda_datos', fid = hx === 'col_datos' ? 'premed' : 'sedacion', sv = sedVals(T.sed, hx === 'col_datos' ? 'colono' : 'eda');
    if (sv.length) { st.sections[hx] = { v: {} }; st.sections[hx].v[fid] = sv; }
  }
  if (T.prep && T.exam !== 'eda') { var pv = prepVal(T.prep); if (pv) { st.sections.col_datos = st.sections.col_datos || { v: {} }; st.sections.col_datos.v.prep = pv; } }
  // tolerancia y «sin complicaciones»: vienen de su plantilla, pero son de cada paciente, así que quedan «por confirmar»
  var dx = T.exam === 'colono' ? 'col_datos' : 'eda_datos', pon = function (k, v) { var q = st.sections[dx] = st.sections[dx] || { v: {} }; q.v[k] = v; q.ask = (q.ask || []).concat(k); };
  if (T.tol && dx === 'eda_datos') pon('tolerancia', T.tol); if (T.sinEv) pon('eventos', ['sin']);
  ['eda', 'colono'].forEach(function (ex) { var c = T.concl[ex]; if (c && c.txt.trim() && !marcado(T, ex)) st.conclNormOv[ex] = c.txt.trim(); }); // con hallazgos marcados, la conclusión la arma la app: la del documento nombraría hallazgos que después se pueden quitar
  var al = String(T.alta || '').trim();
  // conserva el intervalo de control sugerido por guías salvo que su texto ya indique un control
  if (al) st.sections.alta = { on: true, v: { otra: al, ind: /control|nuevo examen|repetir|vigilancia/i.test(al) ? [] : ['control'] } };
  return st;
}
function leeTpl() { var T; try { T = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { T = []; } return Array.isArray(T) ? T : []; }
function saveTpl(name, st) {
  var T = leeTpl(), n = name, i = 2; while (T.some(function (t) { return t && nrm(t.name) === nrm(name); })) name = n + ' (' + i++ + ')';
  T.unshift({ id: uid() + uid(), name: name, exam: st.exam, date: (function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })(new Date()), state: st, pegada: true });
  try { localStorage.setItem(KEY, JSON.stringify(T)); return name; } catch (e) { toast('No se pudo guardar la plantilla (¿almacenamiento lleno?)'); return ''; }
}

// respeta los párrafos del documento; una línea cortada a media frase se vuelve a unir
function parrafos(lines) {
  var L = []; lines.forEach(function (l) { l = l.trim(); if (!l) return; var u = L.length - 1; if (u >= 0 && /^[a-záéíóúñ(\d]/.test(l) && !/[.;:]$/.test(L[u])) L[u] += ' ' + l; else L.push(l); });
  return L.map(function (l) { return joinSent([l]); }).join('\n');
}
function joinSent(lines) { return lines.map(function (l) { l = l.trim(); l = l.charAt(0).toUpperCase() + l.slice(1); return /[.:;]$/.test(l) ? l : l + '.'; }).join(' ').replace(/:\s*\./g, ':').replace(/\s+/g, ' ').trim(); }

// «no se administra propofol», «sin anestesiólogo»: lo que no se usó no se informa como usado (v1.2.80)
var DROG = '(?:midazolam|fentan\\w+|propofol|lidoca\\w+|xiloca\\w+|ketamina|dexmedetomidina|anestesi\\w+)', SEDNO = new RegExp('\\b(?:sin|no se (?:administr|us|utiliz|requ|neces|indic|emple)\\w*|no (?:requ|recib|us|neces)\\w*|ni)(?: (?:uso|apoyo|presencia|necesidad|administracion|ayuda))?(?: de)?(?: (?:un|una|medico))? ' + DROG + '(?:(?: y| ni| o|,(?=[^.;]* ni\\b)) ' + DROG + '(?! ?(?:ev |iv )?\\d))*', 'g');
function sinUso(t) { return nrm(t).replace(SEDNO, ' '); }
function sedVals(t, ex) {
  var n = sinUso(t), v = [];
  if (ex === 'eda') {
    if (/lidoca|xiloca/.test(n)) v.push('lidocaina'); if (/midazol/.test(n)) v.push('midazolam'); if (/fentan/.test(n)) v.push('fentanilo');
    if (/propofol/.test(n)) v.push('propofol'); if (/anestesi/.test(n)) v.push('anestesista'); if (/simetic/.test(n)) v.push('simeticona');
    if (/sin sedac/.test(n)) v = v.filter(function (x) { return /^(?:lidocaina|simeticona)$/.test(x); }).concat('sin'); // la lidocaína tópica no es sedación
  } else {
    if (/lidoca|xiloca/.test(n)) v.push('Lidocaína gel'); if (/midazol/.test(n)) v.push('Midazolam'); if (/fentan/.test(n)) v.push('Fentanilo'); if (/propofol/.test(n)) v.push('Propofol');
    if (/sin sedac/.test(n)) v = v.filter(function (x) { return /^Lidoca/.test(x); }).concat('Sin sedación');
  }
  return v;
}
function tolVal(t) { var n = nrm(t); return /\b(mala|pobre)\b/.test(n) ? 'mala' : /\bregular\b/.test(n) ? 'regular' : /\b(buena|bien|adecuada|satisfactoria|excelente)\b/.test(n) ? 'buena' : ''; }
function sinEv(t) { return /^(no|sin|ningun[oa]?|ausentes?|no hubo)\b(?!.*\b(salvo|excepto|pero)\b)/.test(nrm(t)); }
function prepVal(t) { var n = nrm(t); return /polietilen|\bpeg\b|nulytely|golytely|barex/.test(n) ? 'polietilenglicol (PEG)' : /picosulf/.test(n) ? 'picosulfato de sodio con citrato de magnesio' : /fosfato/.test(n) ? 'fosfato de sodio' : /sulfato/.test(n) ? 'sulfato de sodio, potasio y magnesio' : ''; }

var EJEMPLO = 'SEDACIÓN: lidocaína en spray y midazolam EV\n\nESÓFAGO: Mucosa de aspecto normal en toda su extensión. Unión escamocolumnar regular a ____ cm de la arcada dentaria.\n\nESTÓMAGO: Lago gástrico claro. Mucosa de fondo, cuerpo y antro sin lesiones. Retrovisión sin hallazgos.\n\nPÍLORO: Permeable.\n\nDUODENO: Bulbo y segunda porción de aspecto normal.\n\nCONCLUSIÓN: Endoscopia digestiva alta normal.\n\nRECOMENDACIONES: Régimen liviano hoy. No conducir por 12 horas.';
var ACEPTA = '.docx,.doc,.docm,.dotx,.dot,.pdf,.odt,.rtf,.txt,.htm,.html';
var IC = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></svg>';
var ICB = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></svg>';
var CUERPO = { eda: ['esofago', 'estomago', 'piloro', 'duodeno'], colono: ['ileon', 'colon', 'recto'] };
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function b_(cls, txt, fn) { var b = mk('button', 'btn' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; b.onclick = fn; return b; }
function crece(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(320, ta.scrollHeight + 2) + 'px'; }

function open(files) {
  Array.prototype.forEach.call(document.querySelectorAll('.ov.pgov'), function (x) { x.remove(); });
  var ov = mk('div', 'ov pgov'), box = mk('div', 'modal pgbox'), D = null, sel = 0, viva = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Crear plantilla desde un documento');
  var close = function () { viva = false; ov.remove(); };
  ov.onclick = function (e) { if (e.target === ov && !D) close(); }; // en la revisión, un clic afuera no bota el trabajo
  ov.addEventListener('dragover', function (e) { e.preventDefault(); }); ov.addEventListener('drop', function (e) { e.preventDefault(); if (!D && e.dataTransfer.files.length) traer(e.dataTransfer.files); });
  ov.appendChild(box); document.body.appendChild(ov);

  // ---------- paso 1: traer el documento ----------
  function paso1(err, texto) {
    D = null; box.innerHTML = '';
    box.appendChild(mk('h2', null, 'Crear plantilla desde mi Word o PDF'));
    box.appendChild(mk('div', 'sub', 'Trae la plantilla que ya usas, o un informe tuyo. La app reconoce las secciones, quita los datos del paciente y te la muestra antes de guardarla.'));
    var inp = mk('input'); inp.type = 'file'; inp.accept = ACEPTA; inp.multiple = true; inp.style.display = 'none'; inp.onchange = function () { if (inp.files.length) traer(inp.files); };
    var dz = mk('button', 'pgdz'); dz.type = 'button'; dz.innerHTML = IC + '<b>Elegir documento</b><span>o arrástralo aquí · puedes traer varios</span><small>Word (.docx y .doc), PDF, OpenOffice, RTF o texto</small>';
    dz.onclick = function () { inp.click(); }; dz.addEventListener('dragover', function () { dz.classList.add('on'); }); dz.addEventListener('dragleave', function () { dz.classList.remove('on'); });
    box.appendChild(dz); box.appendChild(inp);
    if (err) { var er = mk('div', 'pgwarn'); er.setAttribute('role', 'alert'); err.forEach(function (x) { er.appendChild(mk('div', null, x)); }); box.appendChild(er); }
    box.appendChild(mk('div', 'pgpriv', 'El archivo se lee en este computador. No se sube a internet ni se guarda.'));
    var de = mk('details', 'pgpaste'), su = mk('summary', null, 'O pega el texto'); de.appendChild(su); if (texto != null || err) de.open = true;
    var ta = mk('textarea', 'pgta'); ta.rows = 9; ta.placeholder = EJEMPLO; ta.value = texto || ''; ta.setAttribute('aria-label', 'Texto de tu plantilla'); de.appendChild(ta);
    var r2 = mk('div', 'row pgrow'); r2.appendChild(b_('ghost sm', 'Ver un ejemplo', function () { ta.value = EJEMPLO; ir.disabled = false; ta.focus(); })); r2.appendChild(mk('span', 'sp'));
    var ir = b_('primary', 'Revisar', function () { listo([{ texto: ta.value, nombre: '' }], [], ta.value); }); ir.disabled = !ta.value.trim(); ta.oninput = function () { ir.disabled = !ta.value.trim(); }; r2.appendChild(ir); de.appendChild(r2); box.appendChild(de);
    var row = mk('div', 'row pgpie'); row.appendChild(mk('span', 'sp')); row.appendChild(b_('ghost', 'Cancelar', close)); box.appendChild(row);
    setTimeout(function () { if (viva) (texto != null ? ta : dz).focus(); }, 30);
  }
  function traer(fl) {
    fl = Array.prototype.slice.call(fl, 0, 40); box.innerHTML = ''; box.appendChild(mk('h2', null, 'Leyendo…')); var p = mk('div', 'sub', ''); p.setAttribute('role', 'status'); box.appendChild(p);
    var ok = [], mal = [], i = 0;
    (function sig() {
      if (!viva) return; if (i >= fl.length) { if (ok.length) listo(ok, mal); else paso1(mal); return; }
      var f = fl[i++]; p.textContent = f.name + (fl.length > 1 ? ' (' + i + ' de ' + fl.length + ')' : '');
      setTimeout(function () { window.EndoLeer.leer(f).then(function (r) { ok.push(r); }, function (e) { mal.push((fl.length > 1 ? f.name + ': ' : '') + (e && e.claro ? e.message : 'No pude leer este archivo.')); }).then(sig); }, 20);
    })();
  }
  function listo(docs, mal, pegado) {
    var T = [], avisos = mal.slice(), sinT = [];
    docs.forEach(function (d) { var A = analizar(d.texto, d.nombre, { separar: d.separar }); (d.avisos || []).forEach(function (a) { avisos.push(a); }); if (!A.lista.length) { if (A.otro) avisos.push('«' + (A.otro === A.otro.toUpperCase() ? capHead(A.otro) : A.otro) + '»: por ahora la app solo hace informes de endoscopia alta y colonoscopia.'); else sinT.push(d); return; } A.lista.forEach(function (t) { t.doc = d; t.q = A.q; t.separable = A.separable; T.push(t); }); });
    if (!T.length) { paso1(!sinT.length ? avisos : avisos.concat(['Leí el texto, pero no encontré secciones (Esófago, Estómago, Colon…). Agrega el título de cada parte y presiona «Revisar».']), pegado != null ? pegado : limpiar(docs[0].texto).texto.trim()); return; }
    sinT.forEach(function (d) { avisos.push((d.nombre || 'Un texto') + ': no encontré secciones, así que no entró.'); });
    var vis = {}; T.forEach(function (t) { var n = t.name, i = 2; while (vis[nrm(t.name)]) t.name = n + ' (' + i++ + ')'; vis[nrm(t.name)] = 1; });
    D = { T: T, docs: docs, avisos: avisos, pegado: pegado }; sel = 0; paso2();
  }

  // ---------- paso 2: revisar ----------
  function textos(t) { return t.secs.filter(function (s) { return !s.hall.some(function (h) { return h.on; }); }).map(function (s) { return s.txt; }).concat(Object.keys(t.concl).filter(function (k) { return !marcado(t, k); }).map(function (k) { return t.concl[k].txt; }), [t.alta]); }
  function duda(t) { return sospechas(textos(t).join('\n')); }
  function paso2() {
    var T = D.T, t = T[sel], varias = T.length > 1; box.innerHTML = '';
    box.appendChild(mk('h2', null, varias ? pl(T.length, 'plantilla encontrada', 'plantillas encontradas') : 'Revisa tu plantilla'));
    D.avisos.forEach(function (a) { box.appendChild(mk('div', 'pgwarn', a)); });
    if (varias) {
      var tabs = mk('div', 'pgtabs'); T.forEach(function (x, i) { var w = mk('div', 'pgtab' + (i === sel ? ' on' : '') + (x.on ? '' : ' off')), c = mk('input'); c.type = 'checkbox'; c.checked = x.on; c.setAttribute('aria-label', 'Guardar ' + x.name); c.onchange = function () { x.on = c.checked; w.classList.toggle('off', !x.on); pie(); }; var b = mk('button', null, x.name); b.type = 'button'; b.setAttribute('aria-pressed', i === sel ? 'true' : 'false'); b.onclick = function () { sel = i; paso2(); }; w.appendChild(c); w.appendChild(b); x._tab = b; tabs.appendChild(w); }); box.appendChild(tabs);
    }
    var top = mk('div', 'pgtop'), lb = mk('label', null, 'Nombre'), nm = mk('input'); nm.type = 'text'; nm.className = 'pgname'; nm.value = t.name; nm.oninput = function () { t.name = nm.value; if (t._tab) t._tab.textContent = nm.value; }; lb.appendChild(nm); top.appendChild(lb); top.appendChild(mk('span', 'badge', EXN[t.exam].replace(/^c/, 'C'))); box.appendChild(top);
    // qué se hizo
    var res = mk('ul', 'pgres'), li = function (x, c) { res.appendChild(mk('li', c || null, x)); }, Q = t.q;
    var qt = []; if (Q.real && Q.nombres + Q.ruts + Q.fichas + Q.fechas + Q.correos === 0) qt.push('nombre del paciente'); if (Q.nombres) qt.push('nombre del paciente'); if (Q.ruts) qt.push('RUT'); if (Q.fichas) qt.push('número de ficha'); if (Q.fechas) qt.push(pl(Q.fechas, 'fecha', 'fechas')); if (Q.correos) qt.push('correo');
    if (qt.length) li('Quité del documento: ' + qt.join(', ') + '.');
    if (t.fuera.length) li('No entra en la plantilla: ' + t.fuera.join(', ') + '.');
    var falta = (t.exam === 'ambos' ? ['eda', 'colono'] : [t.exam]).reduce(function (a, e) { return a.concat(CUERPO[e]); }, []).filter(function (k) { return !t.secs.some(function (s) { return s.id === k; }); });
    if (t.prosa) li('Tu documento no trae títulos, así que repartí cada frase según el órgano que nombra. Revisa que esté en su lugar.', 'at');
    if (t.antes) li('No usé este texto del comienzo: «' + (t.antes.length > 160 ? t.antes.slice(0, 158) + '…' : t.antes) + '».', 'at');
    if (falta.length) li('Tu documento no trae ' + falta.map(function (k) { return TITLE[k].toLowerCase(); }).join(', ').replace(/, ([^,]*)$/, ' ni $1') + '. Ahí la app escribirá su descripción normal.', 'at');
    if (res.childNodes.length) box.appendChild(res);
    if (t.nMed) { var lm = mk('label', 'pgmed'), cm = mk('input'); cm.type = 'checkbox'; cm.checked = t.medOn; cm.onchange = function () { t.medOn = cm.checked; t.secs.concat(Object.keys(t.concl).map(function (k) { return t.concl[k]; })).forEach(function (s) { if (!s.n) return; if (s.txt === (t.medOn ? s.orig : s.med)) s.txt = t.medOn ? s.med : s.orig; else s.tocado = true; }); paso2(); }; lm.appendChild(cm); var lt = mk('span'); lt.appendChild(mk('b', null, pl(t.nMed, 'medida queda', 'medidas quedan') + ' en blanco')); lt.appendChild(document.createTextNode(' para llenar en cada paciente (cm, mm, Boston…)')); lm.appendChild(lt); box.appendChild(lm); }
    if (t.separable && !t.doc.separar) { var sp = mk('div', 'pgsep'); sp.appendChild(mk('span', null, 'El documento trae EDA y colonoscopia. Quedan juntas en una plantilla.')); sp.appendChild(b_('sm', 'Separar en dos', function () { t.doc.separar = true; listo(D.docs, [], D.pegado); })); box.appendChild(sp); }

    var cont = mk('div', 'pgsecs'), tas = [];
    var area = function (host, val, set, lab) { var ta = mk('textarea', 'pgtx'); ta.rows = 2; ta.value = val; ta.setAttribute('aria-label', lab); ta.oninput = function () { set(ta.value); crece(ta); cuenta(); pie(); }; host.appendChild(ta); tas.push(ta); var c = mk('small', 'pghue'); var cuenta = function () { var n = U.huecos(ta.value).length; c.textContent = n && !ta.disabled ? pl(n, 'espacio por llenar', 'espacios por llenar') + ': la app te lo pide en cada informe' : ''; }; cuenta(); ta._n = cuenta; host.appendChild(c); return ta; };
    var ord = ['laringe'].concat(CUERPO.eda, CUERPO.colono);
    t.secs.sort(function (a, b) { return ord.indexOf(a.id) - ord.indexOf(b.id); }).forEach(function (s) {
      var d = mk('div', 'pgit'), der = mk('div'); d.appendChild(mk('b', null, TITLE[s.id])); d.appendChild(der);
      var ta = area(der, s.txt, function (v) { s.txt = v; }, 'Texto de ' + TITLE[s.id]);
      var est; if (s.hall.length) {
        var hb = mk('div', 'pghall'); hb.appendChild(mk('div', 'pght', '¿Lo marco como hallazgo?'));
        s.hall.forEach(function (h) { var l = mk('label'), c = mk('input'); c.type = 'checkbox'; c.checked = h.on; c.onchange = function () { h.on = c.checked; est(); conclu(); pie(); }; l.appendChild(c); var x = mk('span'); x.appendChild(mk('b', null, h.label)); x.appendChild(mk('span', 'muted', ' · leí «' + (h.src.length > 90 ? h.src.slice(0, 88) + '…' : h.src) + '»')); l.appendChild(x); hb.appendChild(l); });
        var nt = mk('small', null, ''); hb.appendChild(nt); der.appendChild(hb);
        est = function () { var on = s.hall.some(function (h) { return h.on; }); ta.disabled = on; ta._n(); d.classList.toggle('hon', on); nt.textContent = on ? 'La app redacta esta sección, la pone en el mapa y te pide lo que falte. Tu texto no se usa' + (s.hall.some(function (h) { return !h.on; }) ? ': lo que no marques aquí no saldrá en el informe.' : '.') : 'Sin marcar, queda tu texto tal cual, pero no aparece en el mapa ni en tus indicadores.'; }; est();
      }
      else if (s.anor) der.appendChild(mk('small', 'pgat', 'Este texto parece describir un hallazgo. Queda tal cual, y la app te lo recordará en cada informe para que lo confirmes.'));
      cont.appendChild(d);
    });
    var cons = [], conclu = function () { cons.forEach(function (f) { f(); }); };
    ['eda', 'colono'].forEach(function (ex) { var c = t.concl[ex]; if (!c) return; var d = mk('div', 'pgit'), der = mk('div'); d.appendChild(mk('b', null, 'Conclusión' + (t.exam === 'ambos' ? (ex === 'eda' ? ' EDA' : ' colonoscopia') : ''))); d.appendChild(der); var tc = area(der, c.txt, function (v) { c.txt = v; }, 'Conclusión'), nc = mk('small'); der.appendChild(nc); cons.push(function () { var on = marcado(t, ex); tc.disabled = on; tc._n(); d.classList.toggle('hon', on); var solo = t.secs.filter(function (s) { return EXAM_OF[s.id] === ex && s.anor && !s.hall.some(function (h) { return h.on; }); }).map(function (s) { return TITLE[s.id]; }); nc.className = on && solo.length ? 'pgat' : ''; nc.textContent = on ? 'La app escribe la conclusión con los hallazgos marcados.' + (solo.length ? ' No nombrará lo que quedó solo como texto: ' + solo.join(', ') + '. Márcalo también, o agrega esa línea en el informe.' : '') : 'Se usa mientras el informe no tenga hallazgos marcados.'; }); cont.appendChild(d); });
    conclu();
    if (t.alta) { var da = mk('div', 'pgit'), de = mk('div'); da.appendChild(mk('b', null, 'Indicaciones al alta')); da.appendChild(de); area(de, t.alta, function (v) { t.alta = v; }, 'Indicaciones al alta'); cont.appendChild(da); }
    var datos = [];
    if (t.sed) { var SL = { lidocaina: 'lidocaína', simeticona: 'simeticona', sin: 'sin sedación' }, sv = sedVals(t.sed, t.exam === 'colono' ? 'colono' : 'eda'); datos.push(['Sedación', sv.length ? sv.map(function (x) { return SL[x] || x.toLowerCase(); }).join(', ') + '. Las dosis se completan en cada paciente.' : 'No reconocí fármacos: márcalos en Datos del examen.']); }
    if (t.prep && t.exam !== 'eda') { var pp = prepVal(t.prep); datos.push(['Preparación', pp ? pp + '. Boston se completa en cada paciente.' : 'No reconocí el producto: márcalo en Datos del examen.']); }
    if (t.tol && t.exam !== 'colono') datos.push(['Tolerancia', capHead(t.tol) + '. La confirmas en cada paciente.']);
    if (t.sinEv) datos.push(['Complicaciones', 'Sin eventos adversos inmediatos. Lo confirmas en cada paciente.']); else if (t.compTxt) datos.push(['Complicaciones', 'No entran en la plantilla: márcalas en Datos del examen.']);
    datos.forEach(function (x) { var d = mk('div', 'pgit'); d.appendChild(mk('b', null, x[0])); d.appendChild(mk('span', null, x[1])); cont.appendChild(d); });
    box.appendChild(cont);
    // títulos que no conozco
    var su = t.sueltos.filter(function (s) { return !s.ok && s.txt; });
    if (su.length) {
      var sb = mk('div', 'pgsu'); sb.appendChild(mk('b', null, 'No sé dónde van estas partes')); sb.appendChild(mk('div', 'muted', 'Si eliges una sección, la próxima vez ese título irá directo ahí. Si no, no se guardan.'));
      su.forEach(function (s) { var r = mk('div', 'pgsur'); r.appendChild(mk('span', null, capHead(s.head) + ': ' + (s.txt.length > 110 ? s.txt.slice(0, 108) + '…' : s.txt))); var se = mk('select'); se.setAttribute('aria-label', 'Sección para ' + s.head); [['', 'No guardar']].concat((t.exam === 'ambos' ? CUERPO.eda.concat(CUERPO.colono) : CUERPO[t.exam]).map(function (k) { return [k, TITLE[k]]; })).forEach(function (o) { var q = mk('option', null, o[1]); q.value = o[0]; se.appendChild(q); });
        se.onchange = function () { if (!se.value) return; s.ok = true; aprende(s.head, se.value); var M = medidas(capHead(s.head) + ': ' + joinSent([s.txt])), ss = t.secs.filter(function (x) { return x.id === se.value; })[0], tx = M.t.charAt(0).toUpperCase() + M.t.slice(1), or = capHead(s.head) + ': ' + joinSent([s.txt]); t.nMed += M.n; if (!t.medOn) tx = or; if (ss) { ss.orig += ' ' + or; ss.med += ' ' + M.t; ss.n += M.n; ss.txt = (ss.txt + ' ' + tx).trim(); ss.hall = ss.hall.concat(hallazgos(t.exam, ss.id, or).filter(function (h) { return !ss.hall.some(function (y) { return y.fid === h.fid; }); })); } else t.secs.push({ id: se.value, orig: or, med: M.t, n: M.n, txt: tx, hall: hallazgos(t.exam, se.value, or) }); paso2(); }; r.appendChild(se); sb.appendChild(r); });
      box.appendChild(sb);
    }
    var pieB = mk('div', 'pgfin'); box.appendChild(pieB);
    function pie() {
      pieB.innerHTML = ''; var van = T.filter(function (x) { return x.on; }), du = [], dt = null;
      van.forEach(function (x) { var y = duda(x); if (y.length && !x.visto) { du = du.concat(y); dt = dt || x; } });
      if (du.length) { var w = mk('div', 'pgwarn'); w.appendChild(mk('div', null, 'Puede haber un nombre de persona en el texto: ' + du.slice(0, 4).map(function (x) { return '«' + x + '»'; }).join(', ') + '. Bórralo, o confirma que no lo es.')); var l = mk('label'), c = mk('input'); c.type = 'checkbox'; c.onchange = function () { van.forEach(function (x) { if (duda(x).length) x.visto = true; }); pie(); }; l.appendChild(c); l.appendChild(document.createTextNode(' No son nombres de personas')); w.appendChild(l); pieB.appendChild(w); }
      var row = mk('div', 'row pgpie'); row.appendChild(b_('ghost', '‹ Otro documento', function () { paso1(null, D.pegado); })); row.appendChild(mk('span', 'sp')); row.appendChild(b_('ghost', 'Cancelar', close));
      var g = b_(varias ? 'primary' : '', varias ? 'Guardar ' + pl(van.length, 'plantilla', 'plantillas') : 'Guardar', function () { guardar(false); }); g.disabled = !van.length || du.length > 0; row.appendChild(g);
      if (!varias) { var us = b_('primary', 'Guardar y usar', function () { guardar(true); }); us.disabled = g.disabled; row.appendChild(us); }
      pieB.appendChild(row);
    }
    pie(); tas.forEach(crece); box.scrollTop = 0; ov.scrollTop = 0;
  }
  function guardar(use) {
    var van = D.T.filter(function (x) { return x.on; }), ult = null, n = 0;
    van.slice().reverse().forEach(function (t) { var st = aEstado(t), nm = saveTpl(String(t.name).trim() || 'Mi plantilla', st); if (nm) { n++; ult = [nm, st]; } });
    if (!n) return; close();
    Array.prototype.forEach.call(document.querySelectorAll('.ov'), function (x) { var h = x.querySelector('.modal h2'); if (h && h.textContent === 'Plantillas') x.remove(); });
    if (use) { try { U.hideHome(); } catch (e) { } if (U.rapido && U.rapido.resetPatient) U.rapido.resetPatient(); /* plantilla = informe nuevo: sin el paciente anterior */ U.loadState(JSON.parse(JSON.stringify(ult[1])), ult[0]); }
    else if (document.querySelector('#home:not(.out)')) U.showHome();
    toast((n === 1 ? 'Plantilla guardada: ' + ult[0] : n + ' plantillas guardadas') + '. ' + (n === 1 ? 'Queda' : 'Quedan') + ' en Plantillas y en el Inicio', 3800);
  }
  if (files && files.length) traer(files); else paso1(null, null);
}
window.EndoPegar = { open: open, anormal: anormal, parse: parse, toState: toState, analizar: analizar, aEstado: aEstado, limpiar: limpiar, medidas: medidas, espacios: espacios, sospechas: sospechas, esTitulo: esTitulo, empiezaTitulo: empiezaTitulo, sedVals: sedVals, sinUso: sinUso, prepVal: prepVal, tolVal: tolVal, sinEv: sinEv, ACEPTA: ACEPTA, FIRMA: FIRMA };

// ---------- botón en el Inicio ----------
function boton(cls, txt) { var b = mk('button', cls); b.type = 'button'; b.innerHTML = ICB; b.appendChild(mk('span', null, txt)); b.title = 'Trae tu plantilla o un informe tuyo en Word, PDF u otro formato y queda como plantilla tuya'; b.onclick = function (e) { e.stopPropagation(); open(); }; b.addEventListener('keydown', function (e) { e.stopPropagation(); }); return b; }
function hook() { // una sola vez, en el Inicio, bajo las dos tarjetas
  var hin = document.querySelector('#home .hin'); if (!hin || hin.querySelector('.pghome')) return;
  hin.insertBefore(boton('pghome', 'Crear una plantilla desde mi Word o PDF'), hin.querySelector('.calhome') || hin.querySelector('.hfoot') || null);
}
var tm = 0; new MutationObserver(function () { if (tm) return; tm = setTimeout(function () { tm = 0; hook(); }, 40); }).observe(document.body, { childList: true, subtree: true }); hook();

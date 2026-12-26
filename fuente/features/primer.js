/* ===== primer.js — «El primer minuto» (v1.2.80) =====
   Un colega pega un informe suyo de siempre y lo ve al día: ordenado, con su mapa y con lo que falta preguntado de a una cosa.
   En un equipo recién instalado se puede hacer antes de la clave (EndoAcceso.PRUEBA); copiar, imprimir o entrar a la app la
   sigue pidiendo. Después queda en Plantillas y en el buscador como «Traer mi informe».
   Todo se lee en el equipo. Nombre, RUT, fechas y firma se borran ANTES de leer (EndoPegar.limpiar) y no se muestran ni guardan.
   Solo entra lo que se entendió con seguridad (lo mismo que «Dictar examen» marca en verde). Lo demás queda a la vista en
   «No lo puse en el informe», con la opción de agregarlo tal cual. La conclusión la arma la app: la del texto no se copia. */
var U = window.EndoUI, A = window.EndoAcceso, EP = window.EndoPegar; if (!U || !A || !EP || !U.dictexamen || !U.campo || !U.hoja) return;
var K1 = 'endoinforme.v1.primer', KP = 'endoinforme.v1.primerEx', KD = 'endoinforme.v1.draft', KM = 'endoinforme.v1.primerMio', DX = U.dictexamen, OV = null, D = null, MIO = null;
function miio(v) { // el informe que armó esta pantalla (sobrevive a recargar la página)
  if (v !== undefined) { MIO = v; try { if (v) sessionStorage.setItem(KM, v); else sessionStorage.removeItem(KM); } catch (e) { } }
  if (MIO === null) try { MIO = sessionStorage.getItem(KM) || ''; } catch (e) { MIO = ''; } return MIO; }
var EJ = 'Se introduce colonoscopio hasta el ciego. Preparación regular. En colon ascendente se observa pólipo de 6 mm que se reseca con asa fría. Divertículos en sigmoides. Resto de la mucosa sin alteraciones. En recto, hemorroides internas grado II.\n\nCONCLUSIÓN: Pólipo de colon ascendente. Diverticulosis de sigmoides. Hemorroides internas.';
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, f) { var b = mk('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
function nrm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function quieto() { return !!(U.mov && U.mov.quieto()); }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function abrazada() { return document.documentElement.classList.contains('acc-locked') && !!document.querySelector('.acclock'); } // app cerrada con clave

// ---------- 1) el texto: fuera los datos del paciente, y aparte la conclusión ----------
var IDEN = /^\s*(?:(?:nombres?|apellidos?|paciente|identificaci[oó]n|rut|r\.u\.t\.?|run|dni|c[eé]dula|edad|sexo|nac|nacimiento|fecha|hora|ficha|folio|n[°º.]|n[uú]mero de|previsi[oó]n|procedencia|servicio|sala|domicilio|direcci[oó]n|tel[eé]fono|fono|celular|m[oó]vil|correo|e-?mail|m[eé]dico|endoscopista|operador[a]?|ayudante|becad[oa]|residente|tratante|solicitante|derivad[oa] (?:por|de)|(?:realizad|informad|solicitad|efectuad)[oa] por|asistente|anestes(?:ista|i[oó]log[oa])|arsenaler[ao]|enfermer[ao]|tens|pcte|pte|pac|dra?|box)(?![a-záéíóúñ])[^:.\n]{0,40}:|(?:atte|atentamente)\b|(?:firmad|validad|visad|autorizad)[oa]\b[^\n]{0,30}\bpor\b|(?:edad|sexo|ficha|folio|rcm|r\.c\.m\.?|registro)\s+\S+\s*$|(?:nombres?(?: (?:del? )?paciente)?|apellidos?|rut|run|fecha(?: de nacimiento)?|edad|sexo|ficha|hora|paciente|m[eé]dico(?: \w+)?|diagn[oó]stico de ingreso)\s*:?\s*$|(?:(?:realizad|informad|solicitad|efectuad|derivad)[oa] por|(?:realizad|efectuad)[oa] el)\s)/i;
// renglones que solo dicen quién firma o dónde se hizo
var OFICIO = /^\s*(?:m[eé]dic[oa]|gastroenter[oó]log[oa]|cirujan[oa]|internista|residente|becad[oa]|especialista|endoscopista|hospital|cl[ií]nica|unidad|servicio|centro|cesfam|consultorio|departamento|x\s*$)(?![a-záéíóúñ])[^.:]{0,60}$/i;
// renglón de solo palabras con mayúscula y ninguna del oficio: es el nombre de alguien
var MEDICA = /esofag|estomag|gastr|duoden|\bcolon|colit|\brect|ileo|pilor|bulb|antr|cuerp|fond|cardias|herni|hiat|polip|ulcer|divert|hemorr|angio|barret|crohn|praga|boston|kimura|hill|forrest|\bmayo\b|\bparis\b|biops|ureasa|pylori|helicob|metapl|atrof|normal|mucos|lesi|tumor|cancer|neopl|estenos|varic|erosi|eritem|proct|sigm|ciego|valvul|papil|endosc|eda\b|edb\b|informe|examen|hallazg|conclu|diagn|impres|indica|motivo|anteced|sedaci|midaz|fentan|propof|lidoc|prepar|procedim|recomend|control|anemia|dispeps|reflujo|disfag|rectorr|diarrea|constip|dolor\b|sangr|melena|tamiz|screen|sospech|enfermed|cirros|celiac|tacto|retrov|\bresto\b|\bunion\b|linea|segunda|porcion|trans|ascend|descend|hepat|esplen|frasco|clip|resec|\bsin\b|\bcon\b|\bbuena\b|\bmala\b|regular|adecuad|\balta\b|\bbaja\b|digest|total|complet|urgenc|ambul|hospitaliz/;
function esNombre(l) { var w = l.trim().replace(/[,.]$/, '').split(/\s+/), M = l === l.toUpperCase(); return w.length >= 2 && w.length <= 6 && !MEDICA.test(nrm(l)) && w.every(function (x) { return /^(?:de|del|la|las|los|y)$/.test(x) || (M ? /^[A-ZÁÉÍÓÚÜÑ]{2,}$/ : /^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]+$/).test(x); }) && w.some(function (x) { return x.length > 3; }); }
// nombres que el texto ya mostró, o que van tras «señora» o antes de la edad: se borran en todas partes
function sinNombres(t) {
  var N = {}, bajo = {}, n = 0, V = '[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]+', mete = function (x) { x.split(/\s+/).forEach(function (w) { w = nrm(w); if (w.length > 2 && !/^(del|las|los|don|dona|paciente|rut|run|edad|sexo|ficha|fecha)$/.test(w) && !MEDICA.test(w)) N[w] = 1; }); };
  t = t.replace(/^([^|\n]{2,40}?)[ \t]*\|[ \t]*/gm, '$1: ').replace(/[ \t]*\|[ \t]*/g, ' '); // tabla pegada: «Nombre paciente|…»
  t = t.split('\n').map(function (l) { if (!/\b\d{1,2}\.?\d{3}\.?\d{3}\s*-\s*[\dk]\b/i.test(l)) return l; var r = l.replace(/\b\d{1,2}\.?\d{3}\.?\d{3}\s*-\s*[\dk]\b/gi, ' ').replace(/\b(?:rut|run|dni|ficha|edad|a[ñn]os|pcte|pte|paciente|nombre)\b\.?/gi, ' ').replace(/[\d:,.\-–/]+/g, ' ').trim(); if (!r || r.split(/\s+/).length > 7 || MEDICA.test(nrm(r))) return l; if (r === r.toLowerCase()) r.split(/\s+/).forEach(function (w) { if (w.length > 3) bajo[nrm(w)] = 1; }); else mete(r); n++; return ''; }).join('\n'); // el renglón del RUT, aunque el nombre vaya en minúsculas
  t = t.replace(/(^|\n)([ \t]*(?:informe (?:de )?)?(?:eda|edb|(?:video)?colonoscop[ií]a|(?:video)?endoscop[ií]a(?: digestiva)?(?: alta| baja)?))[ \t]+(?:del? |a )(?:la |el )?(?:sra?\.? |srta\.? |paciente )?([^\n,.:;\d]{5,60})/gi, function (m, a, b, c) { if (!esNombre(c)) return m; mete(c); n++; return a + b; });
  t = t.replace(/^([ \t]*(?:eda|edb|(?:video)?colonoscop[ií]a|(?:video)?endoscop[ií]a(?: digestiva)?(?: alta| baja)?)\b[^\n]{0,40}?)[ \t]+(?:[A-ZÑ]\.[ \t]?){2,4}(?=[ \t\n,]|$)/gim, function (m, a) { n++; return a; }).replace(/^([ \t]*(?:eda|edb|(?:video)?colonoscop[ií]a|(?:video)?endoscop[ií]a(?: digestiva)?(?: alta| baja)?)[^\na-z]{0,30}?)[ \t]+\d{1,3}[ \t]*a(?:[ñn]os)?\b\.?(?:[ \t]*\/?[ \t]*[FMfm]\b)?/gim, function (m, a) { n++; return a; });
  t = t.replace(new RegExp('(?:\\b(?:[Dd]erivad|[Ee]nviad|[Rr]eferid|[Ss]olicitad|[Rr]ealizad|[Ii]nformad|[Ee]fectuad)[oa]s?\\s+(?:por|a|de)\\s+)?(?:\\b(?:el|la|al|por)\\s+)?\\b(?:[Dd][Rr][Aa]?s?[.:]?|[Dd]octora?)[ \\t]+(?:[A-ZÑ]\\.[ \\t]*){0,2}(' + V + '(?:[ \\t]+' + V + '){0,3})(?:[ \\t]+[A-ZÑ]\\.)?(?:[ \\t]*,?[ \\t]*(?:del?|en)\\s+(?:la\\s+|el\\s+)?(?:cesfam|CESFAM|Cesfam|[Hh]ospital|[Cc]l[ií]nica|[Cc]onsultorio|[Cc]entro)[^.\\n;,]*)?', 'g'), function (m, b) { if (/^(?:Segment|Barrett|Mallory)/.test(b)) return m; mete(b); n++; return ' '; });
  t = t.replace(/(^|\n|\.\s+)\s*se (?:le )?(?:explican?|informan?|conversan?|entregan?|comentan?)\b[^.\n]*\b(?:paciente|familiar\w*|hij[oa]s?|espos[oa]|madre|padre|acompa[ñn]ante|resultados?)\b[^.\n]*\.?/gi, function (m, a) { return a; }).replace(/\b(?:fono|tel[eé]fono|cel(?:ular)?|m[oó]vil|whatsapp|contacto)\b[ \t]*[:.]?[ \t]*\+?[\d \-()]{7,18}|\+56[ \d\-]{8,14}|\b9[ ]?\d{4}[ ]?\d{4}\b/gi, function () { n++; return ' '; });
  t.replace(/(?:^|\n)\s*(?:nombres?(?: y apellidos?)?(?: del? paciente)?(?: completo)?|apellidos?(?: y nombres?)?|paciente|identificaci[oó]n)\s*:?\s*\n?\s*([^\n:,;.\d]{3,70})/gi, function (m, v) { if (esNombre(v.replace(/\s+(?:rut|run|edad|ficha|sexo|fecha).*$/i, ''))) mete(v); return m; });
  t.split('\n').forEach(function (l) { if (esNombre(l)) mete(l); });
  t = t.replace(new RegExp('\\b((?:la |el |al |a la |del |de la )?(?:[Hh]ij[oa]|[Ee]spos[oa]|[Mm]adre|[Pp]adre|[Hh]erman[oa]|[Ff]amiliar|[Ss]e[ñn]or(?:a|ita)?|[Ss]r(?:a|ta)?\\.?|[Dd]o[ñn]a?|paciente|Paciente(?= ' + V + ' ' + V + '))) (' + V + '(?: ' + V + '){0,4})', 'g'), function (m, a, b) { if (MEDICA.test(nrm(b))) return m; mete(b); n++; return /^Pac/.test(a) ? 'Paciente ' : ' '; });
  t = t.replace(new RegExp('(^|[\\n:.]\\s*)(' + V + '(?: ' + V + '){1,4})(?=,?\\s+(?:(?:de )?\\d{1,3} a[ñn]os|presenta|tolera|consulta|acude|refiere|evoluciona|tiene|ingresa))', 'g'), function (m, a, b) { if (MEDICA.test(nrm(b))) return m; mete(b); n++; return a; });
  t = t.replace(new RegExp('(^|[\\n:.]\\s*)(' + V + ')(?=,? (?:consulta|acude|refiere|relata|ingresa|viene|es derivad[oa]|se controla) )', 'g'), function (m, a, b) { if (MEDICA.test(nrm(b)) || /^(?:paciente|mujer|hombre|quien|persona|adulto|joven|lactante)$/.test(nrm(b))) return m; mete(b); n++; return a; });
  if (Object.keys(bajo).length) t = t.replace(/[a-záéíóúüñ]+/g, function (w) { return bajo[nrm(w)] && !MEDICA.test(nrm(w)) ? ' ' : w; });
  if (Object.keys(N).length) t = t.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g, function (w) { if (!N[nrm(w)] || !/^[A-ZÁÉÍÓÚÜÑ]/.test(w)) return w; n++; return ' '; });
  t = t.replace(/(hace |desde hace |por |durante )?(?:,\s*)?(?:\b(?:de|edad)\s+)?\b\d{1,3}\s*a[ñn]os\b(?: de edad)?/gi, function (m, h) { return h ? m : ' '; });
  return { t: t.replace(/([:\n]|^)[ \t]*[,;]+[ \t]*/g, '$1 ').replace(/(?:[ \t]*,){2,}/g, ','), n: n ? 1 : 0 };
}
var TITU = /^\s*(informe( de)?\s+)?((video)?(colonoscop[ií]a|endoscop[ií]a|esofagogastroduodenoscop[ií]a|gastroscop[ií]a|rectosigmoidoscop[ií]a)|eda|edb)\b[^.:]{0,50}[.:]?\s*$/i;
var CONC = /(^|\n|[.;]\s+)((?:conclusi[oó]n(?:es)?|impresi[oó]n(?: (?:diagn[oó]stica|endosc[oó]pica))?|diagn[oó]sticos?(?: (?:endosc[oó]picos?|finale?s?))?|juicio(?: cl[ií]nico| diagn[oó]stico)?|i\.?d\.?g\.?|idx|dg|dx)\s*[:\n.])/i;
// lo que se recomienda no es un hallazgo de hoy («control de cáncer colorrectal en 10 años», «consultar en caso de sangrado»)
var PLAN = /(^|\n)[ \t]*(?:recomendaciones|indicaciones|sugerencias|plan|conductas?)\b[^\n:.]{0,40}(?::|\n|$)/i, ACONS = /(^|\n|[.;]\s+)((?:se (?:sugiere|recomienda|indica|solicita|cita)|(?:pr[oó]ximo |nuevo )?control(?: endosc[oó]pico| colonosc[oó]pico)? (?:en|a los?|al) (?:\d|un|dos|tres|seis|cinco)|consultar (?:en|si|ante)|repetir (?:el |la )?(?:examen|estudio|eda|endoscopia|colonoscop\S*)|acudir (?:a|en))\b[^.\n]*)/gi;
var SIGUE = /\n\s*(recomendaciones|indicaciones|sugerencias|biopsias?|procedimientos?|test de ureasa|ureasa|es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon|frascos?)\b[^\n:]{0,30}:/i;
// un PDF corta los renglones a la mitad de la frase («pólipo sésil de 8 / mm»): se vuelven a juntar
function une(L) {
  var o = []; L.forEach(function (l) {
    var p = o[o.length - 1], q = l.trim(); if (!p || !p.trim() || !q || /[.:;!?]\s*$/.test(p) || TITU.test(p) || TITU.test(q) || (EP.esTitulo && (EP.esTitulo(p.trim()) || EP.esTitulo(q))) || /^\s*(?:[-•*·–]|\d{1,2}\s*[.)-])/.test(l) || /^[^:.\n]{2,46}:/.test(q)) { o.push(l); return; }
    var may = function (x) { return x === x.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(x); };
    if (/[a-záéíóúñ]-\s*$/i.test(p) && /^[a-záéíóúñ]/i.test(q) && (p.length > 25)) { o[o.length - 1] = p.replace(/-\s*$/, '') + q; return; }
    if (/^(?:mm|cm|cc|ml|mg|mcg)\b/i.test(q) || (p.length > 25 && /^[a-záéíóúñ\d(]/.test(q)) || (p.length > 38 && may(p) && may(q)) || /(?:^|\s)(?:de|del|la|el|los|las|en|con|y|e|a|al|por|sin|se|que|un|una)\s*$/i.test(p)) { o[o.length - 1] = p.replace(/\s+$/, '') + ' ' + q; return; }
    o.push(l);
  }); return o;
}
// siglas, numeración y puntos que no terminan frase: se escriben completos antes de leer, para que nada se corte ni se pierda
var SIGL = [[/\bH\.?\s*pylori\b/gi, 'Helicobacter pylori'], [/\bHH\b/g, 'hernia hiatal'], [/(^|[^A-Za-zÁÉÍÓÚÑáéíóúñ])(?:VVEE|V\.E\.|VE)(?![A-Za-zÁÉÍÓÚÑáéíóúñ])/g, '$1várices esofágicas'], [/\bVG\b(?= )/g, 'várices gástricas'], [/\b(v[aá]rices[^.;\n]{0,40}?)\b(?:con )?(?:PR|RC|RCS|RW)\s*\(?\s*\+\s*\)?/gi, '$1con signos rojos'], [/\b(v[aá]rices[^.;\n]{0,40}?)\b(?:con )?(?:PR|RC|RCS)\s*\(?\s*[-–]\s*\)?(?!\w)/gi, '$1sin signos rojos'], [/\b(v[aá]rices[^.;\n]{0,40}?)\bcon PR\b/g, '$1con puntos rojos'],
  [/\b(?:LEB|EVL|LVE)\s*(?:x|con|de|:|#)?\s*(\d+)(?: bandas?)?\b/g, 'ligadura con $1 bandas'], [/\b(?:LEB|EVL|LVE)\b/g, 'ligadura con bandas'], [/\b(?:GPH|GHP|GHT|GHTP|GPHT)\b/g, 'gastropatía hipertensiva portal'], [/\bgastropat[ií]a (?:de|por|asociada a) (?:la )?hipertensi[oó]n portal\b/gi, 'gastropatía hipertensiva portal'], [/\bMI\b(?=,? (?:antral|corporal|en |del? |extens|focal|leve|sever|moderad|incomplet|complet))/g, 'metaplasia intestinal'], [/\b(?:mediante|con|por|v[ií]a) EMR\b/g, 'mediante mucosectomía'], [/\b(?:UGE|UEG|UEEG)\b/g, 'unión esofagogástrica'], [/\bE\.?E\.?I\.?(?= )/g, 'EEI'],
  [/\b([Aa]prox|[Pp]rox|[Dd]ist|[Ss]up|[Ii]nf|[Ii]nt|[Ee]xt|[Ii]zq|[Dd]er|[Aa]sc|[Dd]esc|[Tt]ransv|[Pp]ost|[Mm]ed|[Ss]eg|[Pp][oó]rc|[Dd]iam)\.(?=[ \t]+[a-zñáéíóú\d(])/g, '$1'], [/\b(mm|cms?)\.(?=[ \t]+[a-zñáéíóú(])/g, '$1'], [/^([ \t]*)[Aa]nt\.?[ \t]*:/gm, '$1Antecedentes:'], [/\bBBPS\b/g, 'Boston'], [/\b(?:VEDA|VCC)[ \t]*:[ \t]*/g, ''], [/^([ \t]*)(?:alta|baja)[ \t]*:[ \t]*/gim, '$1']];
function abrevia(t) {
  t = t.replace(/^[ \t]*(?:#[ \t]*)?\(?\d{1,2}[ \t]*(?:[.)°º][ \t]*[-–)]*|[-–]+)[ \t]+(?=[A-Za-zÁÉÍÓÚÑáéíóúñ¿«"])/gm, '').replace(/^[ \t]*#[ \t]*\d{0,2}[ \t]*[.):-]*[ \t]*(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/gm, '');
  t = t.split('\n').map(function (l) { // «ID: 1. Gastropatía 2. Hernia»: cada número, un renglón
    if (!/(?:^|[:.;]\s*|\s)1\s*[.)][-–]?\s+\S/.test(l) || !/\s2\s*[.)][-–]?\s+\S/.test(l)) return l; var k = 1; return l.replace(/(^|\s)(\d{1,2})\s*[.)][-–]?\s+(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/g, function (m, a, n) { if (+n !== k) return m; k++; return '\n'; });
  }).join('\n');
  SIGL.forEach(function (s) { t = t.replace(s[0], s[1]); }); return t;
}
// conclusiones (dos, si pegó los dos informes) y recomendaciones: dónde empieza y termina cada una
function tituloB(l) { return TITU.test(l) && !/\b(?:normal|sin|con|incomplet\w*|parcial|dentro|hasta|diagn\w*|que|de control)\b/i.test(l); }
function bloques(t) {
  var co = [], pl = [], d = 0, m, fin = function (b, res) { var f = t.length, r = t.slice(b); res.forEach(function (re) { var s = re.exec(r); if (s && b + s.index < f) f = b + s.index; }); r.split('\n').reduce(function (p, l, i) { if (i && b + p < f && tituloB(l) && r.length - p - l.length > 25) f = b + p; return p + l.length + 1; }, 0); return f; };
  while ((m = CONC.exec(t.slice(d)))) { var a = d + m.index + m[1].length, b = a + m[2].length, z = fin(b, [SIGUE, PLAN, /\n\s*(?:conclusi[oó]n(?:es)?|impresi[oó]n)\b[^\n:]{0,30}:/i]); co.push([a, z]); if (z <= d) break; d = z; }
  d = 0; var dentro = function (i) { return co.some(function (c) { return i >= c[0] && i < c[1]; }); };
  while ((m = PLAN.exec(t.slice(d)))) { var a2 = d + m.index + m[1].length, b2 = d + m.index + m[0].length; if (b2 <= d) break; if (dentro(a2) || !t.slice(0, a2).split('\n').some(function (l) { return l.trim() && !TITU.test(l) && l.trim().length > 12; })) { d = b2; continue; } var z2 = fin(b2, [/\n\s*(?:es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon|biopsias?|test de ureasa|ureasa|conclusi[oó]n(?:es)?|impresi[oó]n)\b[^\n:]{0,30}:/i]); pl.push([a2, z2]); d = z2; }
  ACONS.lastIndex = 0; while ((m = ACONS.exec(t))) { var a3 = m.index + m[1].length; if (!pl.some(function (p) { return a3 >= p[0] && a3 < p[1]; })) pl.push([a3, a3 + m[2].length]); ACONS.lastIndex = a3 + m[2].length; }
  return { co: co.filter(function (c) { return c[1] > c[0]; }), pl: pl.sort(function (x, y) { return x[0] - y[0]; }) };
}
function tapa(t, L) { L.forEach(function (c) { t = t.slice(0, c[0]) + t.slice(c[0], c[1]).replace(/[^\n]/g, ' ') + t.slice(c[1]); }); return t; }
function en(L, i) { return L.some(function (c) { return i >= c[0] && i < c[1]; }); }
function concl(P) { return P.cos.map(function (c) { return tapa(P.t, P.plan).slice(c[0], c[1]).replace(CONC, '$1'); }).join('\n'); }
function prepara(raw) {
  var SN = sinNombres(String(raw || '').replace(/\r/g, '')), C = EP.limpiar(SN.t), q = C.q, n = SN.n + q.ruts + q.fichas + q.nombres + q.fechas + q.correos, L = EP.espacios(C.texto).split('\n').filter(function (l) { var f = IDEN.test(l) || esNombre(l) || (l.length < 90 && (EP.FIRMA.test(l.trim()) || OFICIO.test(l) && !MEDICA.test(nrm(l).replace(/gastroenterolog[oa]|endoscopi(?:sta|a)|digestiv[oa]|gastroenterologia|medic[oa]/g, ' ')))); if (f) n++; return !f; });
  L = une(L); var t = abrevia(L.join('\n')).replace(/\bpaciente[\s,]+(?=(?:con|en|de|portador)\b)/gi, function (m) { return m.slice(0, 8) + ' '; }).replace(/\b(?:del? |de la |el |la |al |a la )?paciente[\s,]*(?=[,.])([,.\s]*)/gi, function (m, c, i, s) { return /,/.test(c) && !/\./.test(c) && !/(^|[.\n:])\s*$/.test(s.slice(0, i)) ? ', ' : ''; }).replace(/,\s*\./g, '.').replace(/____/g, '…').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), B = bloques(t); return { t: t, cos: B.co, plan: B.pl, borrados: n };
}
// palabras con su lugar en el texto
function palabras(t) { var o = [], re = /[a-záéíóúüñ]+|\d+(?:[.,]\d+)?/gi, m; while ((m = re.exec(t))) o.push({ i: m.index, f: m.index + m[0].length, w: nrm(m[0]).replace(',', '.') }); return o; }
// de qué palabras del texto salió esto: la ventana que más se le parece, desde donde quedó la anterior
function ubica(W, src, desde) {
  var so = function (w) { return w.length > 5 ? w.replace(/e?s$/, '') : w; }, S = palabras(src).map(function (x) { return so(x.w); }), mejor = null; if (!S.length) return null;
  for (var v = 0; v < 2 && !mejor; v++) for (var i = v ? 0 : desde; i < W.length; i++) {
    if (S.indexOf(so(W[i].w)) < 0 || S.indexOf(so(W[i].w)) > 2) continue; var k = 0, u = i, n = 0;
    for (var j = i; j < W.length && j < i + S.length + 4 && k < S.length; j++) { var p = S.indexOf(so(W[j].w), k); if (p >= 0 && p - k < 4) { n++; k = p + 1; u = j; } }
    if (n >= Math.max(1, S.length * .6) && (!mejor || n - (u - i) * .1 > mejor.s)) mejor = { a: i, z: u, s: n - (u - i) * .1 };
  }
  if (!mejor && S.length > 3) for (var a = 0; a + S.length <= W.length && !mejor; a++) { var B = S.slice(), c = 0; for (var b = a; b < a + S.length; b++) { var q = B.indexOf(so(W[b].w)); if (q >= 0) { B.splice(q, 1); c++; } } if (c >= S.length * .85) mejor = { a: a, z: a + S.length - 1, s: c }; } // mismas palabras en otro orden
  return mejor;
}
var DROGA = '(?:midazolam|fentanil[oa]?|fentanyl|propofol|lidoca[ií]na|xiloca[ií]na|ketamina|dexmedetomidina|dormicum)(?:\\s+(?:en\\s+)?(?:spray|gel|t[oó]pica|far[ií]ngea|ev|iv|endovenos[oa]))*(?:\\s*\\d+(?:[.,]\\d+)?\\s*(?:mg|mcg|ug|[µμ]g|gamm?as|ml|cc)\\b)?(?:\\s+(?:ev|iv|endovenos[oa])\\b)?';
var BAJO = new RegExp('(?:,\\s*)?\\b(?:bajo|con|previa) (?:sedaci[oó]n|sedoanalgesia|anestesia)(?: (?:general|consciente|profunda|moderada|superficial|endovenosa|ev|iv))*(?:,? (?:con|a base de) ' + DROGA + '(?:(?:,| y| e| m[aá]s|\\s*\\+) ' + DROGA + ')*)?\\s*,?', 'gi');
// «hasta el sigmoides, donde a 25 cm se observa…»: son dos frases, y la segunda ocurre en ese sitio
var DONDE = /(\bhasta (?:el |la |los )?([a-záéíóúñ]+(?: (?:hep[aá]tico|espl[eé]nico|terminal|gastroesof[aá]gica|duodenal|g[aá]strico))?)),? (?:en )?(?:donde|lugar en (?:el )?que) /gi;
var VACIAS = /^(de|del|la|las|los|el|en|con|sin|que|se|y|e|o|u|a|al|un|una|unos|unas|por|para|su|sus|lo|es|son|como|no|ni|mas|hasta|desde|esta|este|muy|asi|resto|observa|observan|aprecia|aprecian|evidencia|identifica|realiza|realizan|toma|toman|introduce|avanza|progresa|paciente|examen|mucosa|aspecto|normal|normales|tipo|nivel|cara|hallazgos?|lesiones|informe|endoscop[a-z]*|colonoscop[a-z]*|eda|previa?|bajo|sedacion|premedicacion|consentimiento|informado|equipo|procedimiento|alteraciones|particularidades|patologic[ao]s|significativ[ao]s|caracteristicas|limites|demas|conservad[ao]s?|indemne|restante|donde|sitio|lugar|embargo|obstante|pero|aunque|salvo|excepto|existe|tru|limitaciones)$/;
// qué examen es: lo que dice el título; si no hay, las secciones que trae; si tampoco, de qué órganos habla
function examen(cuerpo, Q) {
  var c = 0, e = 0; cuerpo.split('\n').forEach(function (l) { var m = /^\s*(?:informe(?: de)?\s+)?((?:v[ií]deo)?(?:ileo)?colonoscop|rectosigmoidoscop|edb\b|(?:v[ií]deo)?endoscop|esofagogastro|gastroscop|eda\b)/i.exec(l); if (!m || !(TITU.test(l) || /^[^.:\n]{3,60}[.:]/.test(l))) return; if (/colono|sigmoido|edb/i.test(m[1]) || /baja/i.test(l.slice(0, 60))) c = 1; else e = 1; var l9 = l.slice(0, 90); if (/(?:\by\b|\be\b|\+|\/|&|,|\bm[aá]s\b).{0,20}(?:colonoscop|\bedb\b|\bvcc\b|endoscop\S* (?:digestiva )?baja)/i.test(l9)) c = 1; if (/(?:\by\b|\be\b|\+|\/|&|,|\bm[aá]s\b).{0,20}(?:\beda\b|\bveda\b|gastroscop|endoscop\S* (?:digestiva )?alta)/i.test(l9)) e = 1; });
  var nn = nrm(cuerpo), S2 = function (re) { return re.test(nn); }; if (e && !c && S2(/\bboston\b|(?:llega|avanza|progresa|hasta|intuba)[^.\n]{0,30}\b(?:ciego|ileon)|valvula ileocecal/) && S2(/\b(?:recto|sigmoides|ascendente|transverso|descendente|ciego|colon)\b/)) c = 1; if (c && !e && S2(/\besofago\b/) && S2(/\bduodeno\b|\bbulbo\b/)) e = 1; // el título dice uno y el cuerpo describe los dos
  if (c || e) return c && e ? 'ambos' : c ? 'colono' : 'eda'; if (Q.order.length) return Q.exam || 'eda';
  var n = nrm(cuerpo), k = function (re) { return (n.match(re) || []).length; }; return k(/\b(colon|sigmoides|ciego|cecal|ileon|ileocecal|recto|rectal|boston|ascendente|transverso|descendente|hemorroid|diverticul)/g) > k(/\b(esofag|estomag|gastri|gastro|duoden|antro|antral|piloro|bulbo|cardias|fundus|hiatal|hill|incisura)/g) ? 'colono' : 'eda';
}
function lee(raw) {
  var P = prepara(raw), t = P.t, cuerpo = tapa(t, P.cos.concat(P.plan));
  if (P.cos.length && !cuerpo.split('\n').some(function (l) { return l.trim() && !TITU.test(l); })) { P.cos = []; cuerpo = tapa(t, P.plan).replace(CONC, function (m, a, b) { return a + b.replace(/./g, ' '); }); } // solo trae la conclusión: se lee como cuerpo
  var W = palabras(t), Q = EP.parse(EP.espacios(cuerpo)), ex = examen(cuerpo, Q); if (!Q.sed) Q.sed = (cuerpo.match(/[^.\n]*\b(?:midazolam|fentan[iy]l|propofol|lidoca[ií]na|xiloca[ií]na|dormicum|sin sedaci[oó]n|anestesista|anestesi[oó]log[oa]|anestesiolog[ií]a|anestesia general)[^.\n]*/i) || [''])[0].trim();
  // el título del informe («COLONOSCOPIA») solo dice qué examen es
  // …y los antecedentes van con la indicación, no son hallazgos de hoy
  var IL = /^\s*(?:(indicaci[oó]n(?:es)?|motivo)(?: del (?:examen|procedimiento|estudio)| de (?:consulta|derivaci[oó]n))?|((?:antecedentes?|diagn[oó]sticos? previos?|ex[aá]men(?:es)? previos?|hallazgos? previos?)[^:\n]{0,30}))\s*:[ \t]*(\S.*?)[ \t.]*$/i, IF = /^\s*(?:pacientes?,? (?:con|en|de|portador)|control (?:de|por|post)|seguimiento (?:de|por)|antecedentes? de|portador|madre|padre|herman[oa]|familiar)\b/i, ind = [], uis = [], IS = /^\s*(?:(?:estudio|sospecha|descartar|tamizaje|screening|pesquisa|b[uú]squeda|cirrosis|da[ñn]o hep[aá]tico|anemia|dispepsia|diarrea|rectorragia|hematoquecia|melena|hematemesis|disfagia|epigastralgia|reflujo|pirosis|dolor|baja de peso|constipaci[oó]n|estre[ñn]imiento)(?![a-záéíóúñ])[^.\n]*|[^.\n:]{0,60}\b(?:tamizaje|screening|pesquisa|b[uú]squeda|estudio|control) de\b[^.\n]*)$/i, ya = 0;
  cuerpo.split('\n').forEach(function (l) { var m = IL.exec(l); if (m) { ind.push(m[2] ? m[2].trim() + ': ' + m[3] : m[3]); uis.push(l.trim()); return; } l.split(/\.\s+|\.$/).forEach(function (f) { if (!f.trim()) return; var suelta = !ya && !TITU.test(f) && IS.test(f) && !/:/.test(l); if (!TITU.test(f) && !suelta && !IF.test(f)) ya = 1; if ((suelta || IF.test(f)) && !/\b(se (?:observa|aprecia|visualiza|evidencia|identifica)|presenta)\b/i.test(f)) { ind.push(f.trim()); uis.push(f.trim()); } }); });
  var fuera = function (f) { return uis.some(function (u) { return f.trim() && u.indexOf(f.trim().replace(/[.\s]+$/, '')) === 0 && f.trim().length > u.length - 3; }); };
  var limpio = cuerpo.split('\n').map(function (l) { return TITU.test(l) || IL.test(l) ? '' : (uis.length ? l.split(/(\.\s+|\.$)/).map(function (f) { return fuera(f) ? '' : f; }).join('') : l).replace(/^\s*(?:v[ií]deo)?(?:ileo)?(?:colonoscop[ií]a|endoscop[ií]a(?: digestiva alta)?|eda)(?: total| completa)?\s*[:.]\s*/i, ''); }).join('\n').replace(/,?\s+(?:sin embargo|no obstante|pero|aunque|salvo(?: por)?|excepto(?: por)?|destacando|destaca),?\s+/gi, '. ').replace(/\bF ?(I{1,3}[abc]?)\b/g, 'Forrest $1').replace(/\bv([aá])rices (f[uú]ndicas|subcardiales)/gi, 'v$1rices gástricas $2').replace(/\bse (?:colocan|ponen|instalan|aplican) (\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) bandas?(?: el[aá]sticas)?/gi, 'se realiza ligadura con $1 bandas').replace(/\bbx\s*(?:x\s*)?(\d+)\b/gi, 'se toman $1 biopsias').replace(BAJO, ' ').replace(DONDE, '$1. En $2 ').replace(/[^.\n]*leng[uü]etas?[^.\n]*\bpraga c[^.\n]*/gi, function (m) { return /barrett/i.test(m) ? m.replace(/(?:,\s*)?(?:con\s+)?leng[uü]etas?(?: de [a-záéíóúñ]+)?(?: de \d+(?:[.,]\d+)? ?[cm]m)?/i, ' ') : m.replace(/leng[uü]etas?(?: de \d+(?:[.,]\d+)? ?[cm]m)?/i, 'Esófago de Barrett'); }).replace(/^(\s*(?:[-•*]\s*)?)(es[oó]f?|est[oó]?m?|duod?|pil|rec|col)\s*[.:]+\s*(?=\S)/gim, function (m, a, b) { b = nrm(b); return a + (/^eso/.test(b) ? 'Esófago' : /^est/.test(b) ? 'Estómago' : /^duo/.test(b) ? 'Duodeno' : /^pil/.test(b) ? 'Píloro' : /^rec/.test(b) ? 'Recto' : 'Colon') + ': '; }).replace(/\btr?u\b\s*(?:\(?\s*(\+|-|positiv[oa]|negativ[oa])\s*\)?)/gi, function (m, x) { return 'test de ureasa ' + (/^(\+|p)/i.test(x) ? 'positivo' : 'negativo'); }).replace(/^\s*(premedicaci[oó]n|sedaci[oó]n|sedoanalgesia)\s*:.*$/gim, '').replace(/…/g, ' ');
  if (ex !== 'colono') { var org = ''; limpio = limpio.split('\n').map(function (l) { return l.split(/(\.\s+)/).map(function (f) { var o = organo(f, ex); if (o) org = o; return org && org !== 'estomago' ? f : f.replace(/(?:mucosa|zonas?|parches?)( de mucosa)?( antral| corporal| g[aá]strica| del antro| de antro)? (eritematosa|congestiva|erosiva)s?/gi, function (m, a, b, c) { return 'gastropatía' + (b || '') + ' ' + c.toLowerCase(); }); }).join(''); }).join('\n'); }
  return { P: P, t: t, W: W, Q: Q, ex: ex, limpio: limpio, ind: ind.join('. '), uis: uis };
}

// ---------- 2) al informe ----------
// Tres reglas: 1) solo entra sola la lesión que su texto nombra de verdad (no un antecedente, ni una sospecha, ni algo negado);
// 2) lo que la app supone por costumbre (Hill I, Kimura C-0, sedación, medidas, técnica) no se le atribuye a su texto: queda en blanco;
// 3) lo que su texto dice y no llegó a la hoja se pregunta antes de terminar, y si no se responde entra tal cual.
var CA = U.campo, FI = U.ctx.FIND, SE = U.ctx.SEC;
function own(o, k) { return Object.prototype.hasOwnProperty.call(o || {}, k); }
function lleno(v) { return !(v == null || v === '' || v === false || (Array.isArray(v) && !v.length)); }
function corta(t, p) { var c = t.charAt(p); return c === '\n' || c === ';' || (c === '.' && !(/\d/.test(t.charAt(p - 1)) && /\d/.test(t.charAt(p + 1)))); }
function oracion(R, a, z) { var t = R.t, i = R.W[a].i, f = R.W[z].f; while (i > 0 && !corta(t, i - 1)) i--; while (f < t.length && !corta(t, f)) f++; return { i: i, f: f, t: t.slice(i, f) }; }
var NUME = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20 };
function numeros(t) { var o = {}; nrm(t).replace(/(\d+)(?:[.,](\d+))?/g, function (m, a, b) { var n = +(a + (b ? '.' + b : '')); o[n] = o[+(n * 10).toFixed(3)] = o[+(n / 10).toFixed(3)] = 1; return m; }).replace(/[a-z]+/g, function (w) { if (NUME[w]) o[NUME[w]] = 1; return w; }); return o; }
function tx(P) { return ((P.t || '') + ' ' + (P.c || []).join(' ')); }
function voces(s) { return (nrm(s).match(/[a-z0-9ñ]+(?:[.,]\d+)?/g) || []); }
// antecedentes, sospechas y lo que otro informe dijo: no es un hallazgo de este examen hasta que el médico lo confirme
var ANTE = /\b(antecedentes?|previ[oa]s?|conocid[oa]s?|control(?:es)? (?:de|por|post)|seguimiento|tamizaje|screening|pesquisa|en remision|operad[oa]s?|hace (?:\d+|un|dos|tres|varios) (?:dia|semana|mes|ano)|sospecha|descartar|probables?|posibles?|posiblemente|impresiona|dudos[oa]s?|paciente (?:con|en)|cirrosis|familiar(?:es)?|madre|padre|herman[oa]s?|en tratamiento|descrit[oa]s?|historia de|en estudio|portador[a-z]*|resecad[oa]s? en|ya no|(?:19|20)\d\d)\b/;
var NOVE = /\b(?:no se (?:observan?|aprecian?|identifican?|visualizan?|evidencian?|ven?|encuentran?|describen?)|(?:esta|estan)? ?ausentes?|descartad[oa]s?|negativ[oa]s?)\s*$/;
function dudoso(R, x) { // ¿por qué no entra solo? '' = entra
  if (x.a < 0) return 'sitio'; if (!x.it.named) return 'nombre'; var o = oracion(R, x.a, x.z), n = nrm(o.t).replace(/no (?:siendo|es|fue|ha sido) posible|control de (?:la )?(?:hemostasia|sangrado)/g, ' '); if (ANTE.test(n)) return 'antecedente';
  var ap = nrm(R.t.slice(o.i, R.W[x.a].i)), m = /\b(no|sin|ausencia de|niega|descarta[a-z]*)\b([^,]*)$/.exec(ap); if (m && !/\b(pero|aunque|salvo|excepto|sin embargo|observa|aprecia|identifica|evidencia|visualiza|destaca)\b/.test(m[2]) && !/^\s*se (?:logra|llega|avanza|progresa)/.test(m[2])) return 'negado';
  if (NOVE.test(nrm(o.t).trim()) && !/,/.test(o.t)) return 'negado'; return '';
}
// de lo que la app agregó a esa lesión, fuera lo que su frase no dice. Se prueba cada dato: si al vaciarlo la frase pierde algo que él no escribió, se vacía
function limpiaF(sid, fi, it, dice) {
  var F = FI[fi.fid], s = SE[sid], dic = it.r && it.r.pv && it.r.pv.vals || {}, N = numeros(dice), T = nrm(dice), cx = CA.ctx(s, s.exam === 'both' ? CA.examList()[0] : s.exam, fi);
  (F.fields || []).forEach(function (f) {
    if (!f.id || f.spawn || f.notouch) return; var x = fi.v[f.id]; if (!lleno(x)) return;
    if (/^(num|size)$/.test(f.type || '') || typeof x === 'number') { var L = String(x).match(/\d+(?:[.,]\d+)?/g) || []; if (L.some(function (n) { return !N[+n.replace(',', '.')]; })) fi.v[f.id] = ''; return; }
    if (own(dic, f.id) || /^(text|date|time)$/.test(f.type || 'text') || !CA.ver(f, fi.v, cx)) return;
    var v0 = fi.v, w = Object.assign({}, v0), P, Q; w[f.id] = f.type === 'multi' || f.type === 'locs' ? [] : f.type === 'bool' ? false : '';
    try { P = tx(CA.frase(sid, fi)); fi.v = w; Q = tx(CA.frase(sid, fi)); } catch (e) { fi.v = v0; return; }
    var p = voces(P), q = voces(Q), nu = q.filter(function (y) { return p.indexOf(y) < 0; }), fue = p.filter(function (y) { return q.indexOf(y) < 0; }), peso = function (y) { return y.length > 3 && !VACIAS.test(y); };
    if (/undefined|null|NaN/.test(Q) || !Q.trim() && P.trim() || nu.some(function (y) { return peso(y) && T.indexOf(y.slice(0, 5)) < 0; }) || !fue.length || fue.filter(peso).length && fue.filter(peso).every(function (y) { return T.indexOf(y.slice(0, 5)) >= 0; })) fi.v = v0;
  });
}
// diagnósticos que una frase de la app puede afirmar: su texto tiene que respaldarlos
var AFI = [[/endometrios/, /endometrios/], [/crohn/, /crohn|\bec\b/], [/colitis ulcerosa/, /ulceros|\bcu\b|\brcu\b|mayo|uceis/], [/neopla|cancer|carcinom|maligna|adenocarc/, /neopl|cancer|carcinom|tumor|masa|vegetante|malign|adenocarc|borrmann|infiltra|linitis|\bca\b/], [/portal|hipertensiv/, /portal|hipertensiv|mosaico|varice|cirro/], [/alimentari/, /restos|aliment|comida|bolo|carne/], [/hematic|sangrado|hemorrag|borra/, /hemat|sangr|hemorr|coagul|borra|napa|babeo|chorro|rojo|forrest/], [/antiinflamatorio|\baines?\b/, /aine|antiinflam/], [/celiac/, /celiac|vellos|festonea|atrofia/], [/citomegalo|\bcmv\b/, /citomegalo|cmv/], [/isquemi/, /isquemi/], [/actinic|radioterap/, /actinic|radi/], [/dieulafoy/, /dieulafoy/], [/cameron/, /cameron/], [/autoinmun/, /autoinmun/], [/menetrier/, /menetrier|gigant/], [/cascada/, /cascada/], [/barrett/, /barrett|praga|salmon|metaplasia/], [/eosinofil/, /eosinof|\beoe\b|erefs/], [/polipo[s]is/, /poliposis|multiples|incontables|\d{2,} polipos/], [/tubercul/, /tubercul|\btbc?\b/], [/linfoma/, /linfoma/], [/linitis/, /linitis|plastica/], [/perforaci/, /perfora/], [/zenker/, /zenker/], [/acalasi/, /acalasi/], [/herpe/, /herpe/], [/candid/, /candid|monili/], [/volvul/, /volvul/], [/oseo/, /hueso|oseo/], [/complicaci/, /complica/], [/gastropatia eritemat/, /eritem|congest|enrojec|hiperemi|edema/], [/gastropatia (?:cronica )?(?:de aspecto endoscopico )?atrofic/, /atrof|kimura|delgad|vascula/], [/gastropatia nodular/, /nodul|empedr/], [/(?:gastropatia|duodenitis|bulbitis) erosiv/, /erosi|afta/]];
function sinRespaldo(sid, fi, R, dice) { if (fi.fid === 'est_gph' && fi.v.sev === 'grave' && !/sangr|napa/.test(nrm(dice))) return true; var P = nrm(tx(CA.frase(sid, fi))), T = nrm(R.t); return AFI.some(function (a) { return a[0].test(P) && !a[1].test(T); }); }
// ¿la tarjeta que se ofrece («¿es…?») tiene algo que ver con lo que él escribió?
function avala(it, dice) {
  if (!it.r) return false; var lb = nrm(it.r.label), T = nrm(dice), pr = lb.replace(/\(.*?\)/g, ' '); if (AFI.some(function (a) { return a[0].test(pr) && !a[1].test(T); })) return false;
  if (!raro(dice) && /\b(?:normal(?:es)?|habitual(?:es)?|conservad[oa]s?|permeable|indemne|sin alteraciones)\b/.test(T)) return false;
  return voces(lb).some(function (w) { return w.length > 3 && !ANAT.test(w) && !VACIAS.test(w) && !/^(sosp|suge|hall|signo|lesion|benign|simple|aguda|croni|avanz|multip|focal|rapid|manejo|selecc)/.test(w) && T.indexOf(w.slice(0, 5)) >= 0; }) || SIN.some(function (g) { return g.test(pr) && g.test(T); }) || /\blst\b/.test(lb) && /crecimiento lateral|extension lateral|\blst\b/.test(T);
}
// una cantidad o un puntaje que su frase no trae («EREFS 1/9» si solo dijo «anillos y surcos»)
function inventa(sid, fi, dice) { var N = numeros(dice), P = nrm(tx(CA.frase(sid, fi))).replace(/(?:linea z|fin de los pliegues gastricos)[^.,]{0,14}? a \d+(?:[.,]\d+)? ?cm/g, ' '), m, re = /(menor(?:es)? (?:a|de|o igual a)|mayor(?:es)? (?:a|de)|hasta|mas de|[<>≤≥]) ?\d+(?:[.,]\d+)?|(\d+(?:[.,]\d+)?) ?(?:mm|cm|ml|cc|muestras|bandas|clips|hemoclips|\/ ?\d+|puntos)\b/g; while ((m = re.exec(P))) if (m[2] && !N[+m[2].replace(',', '.')]) return true; return false; }
// palabras de su frase que tienen que verse en el informe: si no se ven, se perdieron
var CRIT = [[/\b(?:leves?|moderad[oa]s?|sever[oa]s?|graves?|intens[oa]s?)\b/, /leve|moderad|sever|grave|intens|grado|\bmayo\b|\bf[123]\b|\bla [abcd]\b/], [/sangr|napa|rezum|babeo|chorro/, /sangr|hemorr|napa|rezum|babeo|chorro|forrest/], [/\bclips?\b|hemoclip/, /clip/], [/\bbandas?\b|ligadura/, /banda|ligadura/], [/adrenalina|epinefrina/, /adrenalina/], [/argon|\bapc\b/, /argon|apc/], [/termocoag|electrocoag|coagulacion|gold probe/, /coagul|termic|gold/], [/tatu|tinta china/, /tatu|tinta/], [/\bdilat/, /dilat/], [/mucosectom|\bemr\b/, /mucosectom|emr/], [/diseccion submucosa|\besd\b/, /diseccion|esd/], [/endoloop/, /endoloop/], [/infranqueable|no (?:se )?(?:logra |permite )?franque|no permite el paso|impide el paso/, /infranque|no permite|no se logra|impide|no franque/], [/franqueable|se franquea/, /franque|permite el paso/], [/vaso visible/, /vaso|iia/], [/coagulo/, /coagul|iib/], [/perfora/, /perfora/], [/fistul/, /fistul/], [/estenos/, /estenos/], [/fragmentos|piecemeal/, /fragment|piecemeal/], [/en bloque/, /bloque/], [/hemostasia/, /hemostasia/], [/protesis|\bstent/, /protesis|stent/], [/polipectomia incompleta|reseccion incompleta|no se reseca|sin resecar|no recupera/, /incompleta|no se reseca|sin resec|no recupera/], [/recidiv/, /recidiv/], [/displasi/, /displasi/], [/pseudomembran/, /pseudomembran/], [/\bdesde\b.*\bhasta\b/, /desde|hasta|extens|continu/], [/ulcerad/, /ulcer/], [/signos rojos|puntos rojos|manchas rojas/, /rojo|roja/]];
// su frase partida en trozos («…de 8mm, resecado con asa fría, con dos clips»): el trozo que trae un número o un gesto que no quedó en ninguna parte
function pierde(R, x) {
  var W = R.W, P = nrm(U.toText()).replace(/(\d),(\d)/g, '$1.$2'), propio = nrm(x.uid ? tx(CA.frase(x.sec, hallaz(x))) : P).replace(/(\d),(\d)/g, '$1.$2'), o = [], i = x.a, dice = function (n) { var ra = /(\d+(?:\.\d+)?) (?:y|a) (\d+(?:\.\d+)?) ?mm/.exec(propio); if (ra && n >= +ra[1] && n <= +ra[2]) return true; return new RegExp('(^|[^\\d.])' + String(n).replace('.', '\\.') + '(?!\\d|\\.\\d)').test(propio) || Object.keys(NUME).some(function (k) { return NUME[k] === n && new RegExp('\\b' + k + '\\b').test(propio); }); };
  while (i <= x.z) {
    var z = i; while (z < x.z && !/[,;(]/.test(R.t.slice(W[z].f, W[z + 1].i)) && !(/^(se|que)$/.test(W[z + 1].w) && z > i)) z++;
    var c = nrm(R.t.slice(W[i].i, W[z].f)), falta = CRIT.some(function (k) { return k[0].test(c) && !k[1].test(propio); }), g = false;
    for (var j = i; j <= z; j++) { var n = +W[j].w; if (!/^\d/.test(W[j].w) || !isFinite(n) || (n === 1 && /1\s*[:\/]\s*$/.test(R.t.slice(0, W[j].f) + R.t.slice(W[j].f, W[j].f + 2))) || (W[j - 1] && /^\s*[:\/]\s*$/.test(R.t.slice(W[j - 1].f, W[j].i))) || /^(19|20)\d\d$/.test(W[j].w)) continue; if (!dice(n) && !dice(+(n * 10).toFixed(3)) && !dice(+(n / 10).toFixed(3))) { falta = true; g = true; } }
    if (!falta && x.uid) falta = W.slice(i, z + 1).some(function (y) { return y.w.length > 4 && raro(y.w) && !(y.w === 'forrest' && (hallaz(x).v || {}).forrest) && !/\b(?:sin|no|ni)\b/.test(c) && propio.indexOf(y.w.slice(0, 5)) < 0 && !SIN.some(function (g) { return g.test(y.w) && g.test(propio); }) && !(/lengu|salmon/.test(y.w) && /barrett/.test(propio)); });
    if (falta) o.push({ a: i, z: z, t: limpiaT(R.t.slice(W[i].i, W[z].f)), sec: x.sec, sug: null, mal: true, perd: x.uid ? FI[hallaz(x).fid].label.replace(/\s*[(\/].*$/, '') : '', num: g }); i = z + 1;
  }
  return o;
}
function hallaz(x) { return ((U.state().sections[x.sec] || {}).findings || []).filter(function (f) { return f.uid === x.uid; })[0]; }
function saca(sec, uid) { var s = U.state().sections[sec]; s.findings = s.findings.filter(function (f) { return f.uid !== uid; }); }
function limpiaT(t) { return t.replace(/\s+/g, ' ').replace(/^[\s,;:.\-–•]+|[\s,;:\-–]+$/g, '').replace(/^(?:en )?donde\s+/i, '').replace(/(?:[\s,]+(?:y|e|o|con|de|del|la|el|en|que|por|se|a|al|CON|DE|DEL|EL|EN|QUE|POR|SE|AL))+$/, ''); }
// lo que la app da por hecho en un informe nuevo queda en blanco: lo llena su frase o nadie. Solo se conserva lo normal que su texto afirma con esas palabras (v1.2.80)
var NOR = '(?:normal(?:es)?|habitual(?:es)?|conservad[oa]s?|indemnes?|sin (?:alteracion|lesion|hallazgo|particularidad|masas|patolog)\\w*)';
var SUP = { eda: [['eda_datos', { sedacion: [] }, /(?!)/], ['estomago', { hill: '' }, /(?!)/], ['estomago', { kimura: '', eg_ame: '', eg_ama: '', eg_inc: '', eg_cme: '', eg_cma: '', ky_eri: '' }, /(?:sin|no se observan?|ausencia de) (?:signos (?:endoscopicos )?(?:de )?)?atrofia\b(?!s)/], ['estomago', { tecnica: [] }, /luz blanca/], ['esofago', { zAspecto: '' }, /(?:linea z|union[a-z ]{0,30})[^.,;\n]{0,30}\b(?:regular|nitida|normal)\b/], ['esofago', { relacion: '' }, /(?:linea z|union)[^.;\n]{0,60}coincid/], ['duodeno', { papila: false }, new RegExp('papila[^.;,\\n]{0,40}' + NOR)]],
  colono: [['col_datos', { premed: [] }, /(?!)/], ['col_datos', { insp_anal: [] }, new RegExp('(?:inspeccion|perianal|region anal|margen anal)[^.;,\\n]{0,40}' + NOR)], ['col_datos', { tacto: [] }, new RegExp('tacto(?: rectal)?(?: es| de caracteristicas)?[ :]*' + NOR)], ['col_datos', { retro: '' }, /retrovision|retroflexion|retroversion/], ['col_datos', { ileo: '' }, /(?:intuba|explora|llega|hasta|avanza|alcanza)[^.\n]{0,40}ile(?:on|al)|ileon[^.\n]{0,40}(?:normal|sin |con |explora|intuba|aftas?|ulcer|erosi)|ileo(?:colono)?sc/], ['col_datos', { alcance: '' }, /(?:hasta|a|al|alcanza|intuba|identifica|visualiza|explora|reconoce)[^.\n]{0,30}\b(?:ciego|cecal|ileocecal|ileon|apendicular|cecum)|ciego (?:alcanzado|explorado|intubado|normal)|examen completo|(?:ileo)?colonoscopia (?:total|completa)|ileocolonoscopia/]] };
var PARO = /\b(?:se (?:decide |debe )?(?:suspender?|detener?|detiene|interrumpir?|interrumpe)\b(?!r?[^.\n]{0,20}\b(?:antico|aspirina|clopido|warfa|farmac|medic))|(?:examen|procedimiento|colonoscopia) (?:suspendid|detenid|interrumpid)[oa]|hasta (?:los )?\d+ ?cm)|rectosigmoidoscopia/;
function vacia(R) {
  var S = U.state().sections, T = nrm(tapa(R.t, R.P.plan)); (R.ex === 'ambos' ? SUP.eda.concat(SUP.colono) : SUP[R.ex]).forEach(function (r) { var s = S[r[0]]; if (!s || !s.v || r[2].test(T)) return; Object.keys(r[1]).forEach(function (k) { if (own(s.v, k)) s.v[k] = r[1][k]; }); });
  if (R.ex === 'colono') return; var z = S.esofago && S.esofago.v; if (!z) return; if (/linea z[^.;\n]{0,40}irregular/.test(T)) z.zAspecto = 'irregular'; else if (/linea z[^.;\n]{0,40}(?:festonead|asimetr|desplaz)/.test(T)) z.zAspecto = '';
  if (/linea z[^.;\n]{0,40}(?:ascendid|desplazad|por (?:sobre|encima)|\d ?cm (?:sobre|por encima|proximal))/.test(T)) z.relacion = '';
}
// ¿lo que quedó escrito dice lo contrario de su frase? («sin sangrado» cuando él dijo «con sangrado», «permeable» si «no permite el paso»)
var PARES = [[/permeab|franqueab|se franquea|permite el paso/, /no (?:es |se )?(?:permeab\w+|franqu\w+)|infranqueab\w+|no (?:se )?(?:permite|logra)\w*[^.,;]{0,25}(?:paso|franqu\w+|avanz\w+)|impide el paso/], [/distensib|distiende/, /no (?:se )?disti\w+|(?:no|poco) distensib\w+|distensibilidad (?:disminuida|reducida|ausente)|falta de distensi\w+|rigid\w+/], [/sangre (?:roja|fresca)|sangrado activo|rutilante/, /sangre (?:digerida|antigua|oscura)|borra de cafe/], [/recuper/, /no (?:se )?(?:logra )?recuper\w*/], [/\bregular/, /irregular/], [/complet/, /incomplet\w*|no complet\w*/], [/activ[oa]/, /inactiv[oa]|sin (?:sangrado )?activ\w+|en remision/]];
function lados(t) { var a = {}, b = {}, st = function (w) { return w.slice(0, 6); }, val = function (w) { return w.length > 4 && !/^\d/.test(w) && !VACIAS.test(w) && !ANAT.test(w) && (!BENI.test(w) || /^sangr/.test(w)); }; palabras(afirma(t)).forEach(function (x) { if (val(x.w)) a[st(x.w)] = 1; }); palabras(t).forEach(function (x) { if (val(x.w) && !a[st(x.w)]) b[st(x.w)] = 1; }); return { si: a, no: b }; }
function contra(P, dice) {
  var p = nrm(P), d = nrm(dice), A = lados(P), B = lados(dice); if (Object.keys(A.no).some(function (w) { return B.si[w]; }) || Object.keys(A.si).some(function (w) { return B.no[w]; })) return true;
  return PARES.some(function (r) { var pn = r[1].test(p), dn = r[1].test(d), g = new RegExp(r[1].source, 'g'), ps = r[0].test(p.replace(g, ' ')), ds = r[0].test(d.replace(g, ' ')); return pn && ds && !dn || ps && dn && !ds; });
}
// la contradicción suele venir de un solo dato supuesto: se prueba dejándolo en blanco; si ninguno la quita, el hallazgo no entra y va su frase
function choca(sid, fi, dice) {
  var f = function () { try { return tx(CA.frase(sid, fi)); } catch (e) { return ''; } }; if (!contra(f(), dice)) return false; var v0 = fi.v, K = Object.keys(v0).filter(function (k) { return lleno(v0[k]) && k !== 'loc' && k !== 'locs'; });
  for (var i = 0; i < K.length; i++) { var w = Object.assign({}, v0); w[K[i]] = Array.isArray(v0[K[i]]) ? [] : typeof v0[K[i]] === 'boolean' ? false : ''; fi.v = w; var y = f(); if (y && !/undefined|null|NaN/.test(y) && !contra(y, dice)) return false; } fi.v = v0; return true;
}
function ajeno(R, x) { var s = x.sec, n = nrm(oracion(R, x.a, x.z).t), re = s === 'ileon' ? /ile(?:on|al|itis)|ileocec|ileoc/ : (ORG[s] || [])[1], o = organo(n, R.ex); return !!(re && o && o !== s && !(/colon|recto/.test(o) && s === 'recto' && /^eii_/.test((x.it.r && x.it.r.it.f || {}).id)) && !re.test(n) && !(x.it.r && re.test(nrm(x.it.r.label)))); }
function pone(R) {
  var antes = U.state()._rid; U.rapido.newReport(R.ex); if (miio() && miio() === antes && U.est && OV && (OV.locked || OV.mio === antes)) U.est.descarta(antes); // el que esta misma pantalla armó antes no queda estacionado
  var st = U.state(), its = DX.parse(R.limpio).items, prev = {}, luz = [], desde = 0; miio(st._rid); if (OV) OV.mio = st._rid; U.primer.hizo = true;
  if (U.contexto) { st._ctx = st._ctx || {}; st._ctx.no = st._ctx.no || {}; U.contexto.rules.forEach(function (r) { st._ctx.no[r.id] = 1; }); } // la indicación traída no cambia lo que su texto dice
  vacia(R); if (R.ex !== 'eda' && /\bno (?:se )?(?:logra|alcanza|llega|puede|pudo|consigue|intuba|progresa|avanza)|\bsin (?:lograr|alcanzar|llegar|intuba)|incomplet|rectosigmoidosc/.test(nrm(R.limpio + ' ' + R.t.split('\n')[0]))) { st.sections.col_datos.v.alcance = st.sections.col_datos.v.ileo = ''; } // si no se llegó, lo dice su frase
  Object.keys(st.sections).forEach(function (k) { (st.sections[k].findings || []).forEach(function (f) { prev[f.uid] = 1; }); });
  its.forEach(function (it) {
    var u = ubica(R.W, it.src, desde), x = { it: it, a: u ? u.a : -1, z: u ? u.z : -1, sec: it.sec || '' }; if (u) desde = u.z + 1; else if (it.kind === 'concl') return;
    x.si = it.kind !== 'concl' && it.kind !== 'cmd' && it.kind !== 'neg' && it.status === 'ok' && !it.low; if (x.si && it.kind === 'find') { x.duda = dudoso(R, x); if (!x.duda && x.a >= 0 && ajeno(R, x)) x.duda = 'sitio'; if (x.duda) x.si = false; } luz.push(x);
  });
  luz.forEach(function (x) { if (x.si && x.it.kind === 'frasco' && x.a >= 0 && !/sydney/i.test(x.it.src) && (!sitios(oracion(R, x.a, x.z).t, R.ex).length || !sitios(x.it.sitio || '', R.ex).length || sitios(oracion(R, x.a, x.z).t, R.ex).length > sitios(x.it.sitio || '', R.ex).length)) x.bx = 1; }); // sin sitio dicho: lo resuelve muestras()
  DX.apply(luz.filter(function (x) { return x.si && !x.bx; }).map(function (x) { return x.it; }), {});
  if (R.ex !== 'eda') { var CD = st.sections.col_datos.v, TC = nrm(tapa(R.t, R.P.plan)); if (!CD.alcance && PARO.test(TC)) { CD.alcance = 'incompleto'; if (/rectosigmoidoscopia/.test(TC) && !CD.hasta) CD.hasta = 'colon sigmoides'; } }
  // sedación y preparación: lo que nombró su texto reemplaza a lo que la app supone
  var dx = R.ex === 'colono' ? 'col_datos' : 'eda_datos', V = st.sections[dx] && st.sections[dx].v, sv = R.Q.sed ? EP.sedVals(R.Q.sed, R.ex === 'colono' ? 'colono' : 'eda') : [];
  if (V && sv.length) { V[dx === 'col_datos' ? 'premed' : 'sedacion'] = sv; [['midazolam', 'mg', 'midaz', 'midazolam_mg'], ['fentan[iy]lo?', 'mcg|ug|[µμ]g|gamm?as', 'fenta', 'fentanilo_ug'], ['propofol', 'mg', 'propo', 'propofol_mg']].forEach(function (d) { var m = new RegExp(d[0] + '\\s*(?:ev|iv|endovenoso)?\\s*:?\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:' + d[1] + ')\\b', 'i').exec(R.Q.sed); if (m) V[dx === 'col_datos' ? d[2] : d[3]] = +m[1].replace(',', '.'); }); }
  var U0 = {}; Object.keys(st.sections).forEach(function (k) { U0[k] = (st.sections[k].findings || []).filter(function (f) { return !prev[f.uid]; }); });
  luz.forEach(function (x) {
    var it = x.it; if (!x.si || it.kind !== 'find' || !it.r || !it.r.it.f) return; var sid = it.r.it.s.id, L = U0[sid] || [], i = 0; while (i < L.length && L[i].fid !== it.r.it.f.id) i++; if (i >= L.length) { x.act = 1; return; }
    var fi = L[i]; L.splice(i, 1); x.uid = fi.uid; x.sec = sid; limpiaF(sid, fi, it, oracion(R, x.a, x.z).t); if (sinRespaldo(sid, fi, R, oracion(R, x.a, x.z).t) || inventa(sid, fi, oracion(R, x.a, x.z).t)) { saca(sid, fi.uid); delete x.uid; x.si = false; x.duda = 'respaldo'; } else if (choca(sid, fi, oracion(R, x.a, x.z).t)) { saca(sid, fi.uid); delete x.uid; x.si = false; x.duda = 'contra'; }
  });
  if (sv.length) { // solo las palabras de la sedación y sus dosis, nunca la frase entera donde vienen
    var us = ubica(R.W, R.Q.sed.replace(/\d+([.,]\d+)?\s*(mg|mcg|ug|ml|cc)?/gi, ' '), 0), W = R.W, si = {}, pri = 1, i;
    if (us) { for (i = us.a; i <= us.z; i++) if (SEDW.test(W[i].w)) si[i] = 1; for (i = us.a; i <= Math.min(us.z + 2, W.length - 1); i++) if (/^\d/.test(W[i].w) && si[i - 1] && W[i + 1] && /^(mg|mcg|ug|g|gamm?as|ml|cc)$/.test(W[i + 1].w)) si[i] = si[i + 1] = 1; else if (/^(y|e|con|mas|de|en)$/.test(W[i].w) && si[i - 1] && W[i + 1] && SEDW.test(W[i + 1].w)) si[i] = 1;
      for (i = us.a; i <= us.z + 2; i++) if (si[i]) { var a = i; while (si[i + 1]) i++; luz.push({ a: a, z: i, si: true, sec: dx, it: { kind: 'act', src: R.Q.sed }, mas: !pri }); pri = 0; } }
  }
  if (R.ind && V) { var fo = dx === 'col_datos' ? 'indic_txt' : 'indicacion_otra', fm = dx === 'col_datos' ? 'indic' : 'indicacion', o = ((SE[dx].fields.filter(function (f) { return f.id === fm; })[0] || {}).options || []).filter(function (o) { return nrm(o.v) === nrm(R.ind) || nrm(o.label) === nrm(R.ind); })[0]; if (o) V[fm] = [o.v]; else V[fo] = R.ind; R.uis.forEach(function (u) { var i = R.t.indexOf(u.replace(/[.\s]+$/, '')), a = -1, z = -1; if (i < 0) return; R.W.forEach(function (w, k) { if (w.i >= i && w.f <= i + u.length) { if (a < 0) a = k; z = k; } }); if (a >= 0) luz.push({ a: a, z: z, si: true, sec: dx, it: { kind: 'act', src: u } }); }); }
  R.luz = luz.sort(function (a, b) { return a.a - b.a; }); R.boston = its.filter(function (i) { return i.prepw; })[0]; U.mapa.renderAll();
  muestras(R); R.resto = resto(R); luz.forEach(function (x) { if (x.si && x.a >= 0 && (x.it.kind === 'find' || x.it.kind === 'act' && /linea z|union/.test(nrm(x.it.src)) && /\d/.test(x.it.src))) pierde(R, x).forEach(function (y) { if (!R.resto.some(function (r) { return r.a <= y.a && r.z >= y.z; })) R.resto.push(y); }); });
  concilia(R); coteja(R); R.resto.sort(function (a, b) { return (a.a < 0 ? 1e6 : a.a) - (b.a < 0 ? 1e6 : b.a); }); R.mudos = mudos(R); U.mapa.renderAll(); return R;
}
// órganos que su texto no nombra: se pregunta, nunca se dan por normales
var SEDF = /\b(?:sedacion|sedoanalgesia|premedicacion|anestesia|anestesiolog\w+|anestesista|colono?scopio serie|(?:equipo|endoscopio|colonoscopio) (?:olympus|fuji\w*|pentax|[a-z]*\d))/;
var ORG = { esofago: ['El esófago', /^eso?f?$|esofag(?!ogastroduoden)|linea z|union (?:gastro|escamo)|barrett|hiat|schatzki|hill\b/], estomago: ['El estómago', /^est[oó]?m?$|estomag|gastr(?!oesof|oscop|oenter)|antr[oa]|cuerpo(?! extran)|\bfondo(?! (?:de|fibrin|limpi|hemat|suci|cecal|ulce))|fundic|fundus|pilor|incisura|curvatura|cardias/], duodeno: ['El duodeno', /^duod?$|ampul|papila|duoden|bulb|\bd ?[12]\b|segunda porcion|papila/], colon: ['El colon', /colon(?!osc)|colic[oa]|colitis|sigmoid|ciego|cecal|ascendent|descendent|transvers|hepatic|esplenic|divertic/], recto: ['El recto', /rect[oa]|proct|canal anal|hemorroid|\bano\b|fisura|plicoma/] };
var TODO = /\b(?:resto|demas|examen|estudio|exploracion|procedimiento|colonoscopia|endoscopia|eda|edb|veda|vcc|mucosa|todo)\b[^.\n]{0,60}\b(?:normal(?:es)?|sin (?:otras |otros )?(?:alteraciones|lesiones|hallazgos|particularidades)|dentro de limites normales|conservad[oa]s?)\b|\b(?:sin|no se observan) (?:otras lesiones|otros hallazgos|mas lesiones)/;
function mudos(R) { var T = nrm(R.limpio + ' ' + concl(R.P)), S = U.state().sections; if (TODO.test(T)) return []; return (R.ex === 'ambos' ? ['esofago', 'estomago', 'duodeno', 'colon', 'recto'] : R.ex === 'colono' ? ['colon', 'recto'] : ['esofago', 'estomago', 'duodeno']).filter(function (k) { return S[k] && !ORG[k][1].test(T) && !(S[k].findings || []).length; }).map(function (k) { return { k: k, n: ORG[k][0] }; }); }
// biopsias que su texto toma: cada una a su frasco, con el sitio de su frase o de la frase anterior. Nunca un protocolo que no nombró
var SIT = [['esófago proximal', /esofago (?:proximal|superior)|tercio superior/], ['esófago medio', /esofago (?:[a-z]+ y )?medio|tercio medio/], ['esófago distal', /esofago (?:distal|inferior)|tercio (?:distal|inferior)/], ['cardias', /cardias/], ['fondo gástrico', /\bfondo(?! (?:de|fibrin|limpi|hemat|suci|cecal|ulce))|fundic|fundus/], ['cuerpo gástrico', /cuerpo(?! extran)|corporal/], ['incisura angularis', /incisura|angular/], ['antro', /antr[oa]/], ['píloro', /pilor[oi]/], ['bulbo duodenal', /bulb/], ['segunda porción duodenal', /segunda porcion|\bd ?2\b/], ['íleon terminal', /\bileon/], ['válvula ileocecal', /valvula ileocecal/], ['ciego', /\bciego\b/], ['colon ascendente', /ascendente/], ['ángulo hepático', /hepatico/], ['colon transverso', /transverso/], ['ángulo esplénico', /esplenico/], ['colon descendente', /descendente/], ['colon sigmoides', /sigmoid/], ['recto', /\brect(?:o|al)\b/], ['canal anal', /canal anal/], ['esófago', /esofag/], ['duodeno', /duoden/], ['estómago', /estomag|\bgastric/], ['colon', /\bcolon\b/]];
function sitios(t, ex) { var n = nrm(t).replace(/\bhasta [^,.]*/g, ' ').replace(/(mucosa|salmon|rosada|lengueta\w*|trayecto|sentido|proyeccion\w*)([a-z ]{0,12}) ascendente/g, '$1$2').replace(/(?:video)?(?:ileo)?colonoscopia|gastroscopia/g, ' '), L = []; SIT.forEach(function (s, k) { if (ex === 'eda' && k > 10 && k < 21 || ex === 'eda' && k === 24 || ex === 'colono' && (k < 9 || k === 21 || k === 23)) return; var i = n.search(s[1]); if (i >= 0) L.push([i, s[0]]); }); var M = L.filter(function (x) { return !/^(esófago|duodeno|estómago|colon)$/.test(x[1]); }); if (M.length) L = M; return L.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
var TOMA = /(?:^|[,;(] ?|\b(?:con|y|mas) )(?:se )?biopsias?\b(?! (?:previ|pendient|negativ|positiv|normal|sin |anterior|del? (?:mes|ano)))|\b(?:se )?(?:toman?|tomaron|tomamos|tomando|obtienen?|obtuvieron|realizan?|efectuan?)\b[^.\n]{0,45}?\b(?:biopsias?|muestras?)\b|\bse biopsian?\b|\bbiopsiad[ao]s?\b|\bse toman? \d+ biops/, NOTO = /\b(?:no|sin)\b[^.,\n]{0,25}\b(?:biops|muestras)/;
function muestras(R) {
  var st = U.state(), t = R.t, i = 0, ant = [], hay = 0; st.frascos = (st.frascos || []).filter(function (f) { return !/sydney/i.test(f.sitio || '') || /sydney/i.test(t); });
  t.split(/(\.\s+|\n|\.$)/).forEach(function (f) {
    var a = i; i += f.length; if (en(R.P.cos, a + 1) || en(R.P.plan, a + 1) || !f.trim() || /^[.\s]+$/.test(f)) return; var n = nrm(f).trim(), S = sitios(f, R.ex), si = TOMA.test(n) && !NOTO.test(n), yo = si && R.luz.filter(function (x) { return x.si && !x.bx && x.it.kind === 'frasco' && x.a >= 0 && R.W[x.a].i >= a && R.W[x.a].i < a + f.length; })[0];
    if (si) hay = 1;
    if (si && !yo) {
      var m = /(\d+) (?:biopsias|muestras)|(?:biopsias?|muestras?|bx)[^.\d]{0,12}(?:\bx|\bpor|:|#) ?(\d+)/.exec(n), L = S.length ? S : ant, sit = L.length ? L.slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' y $1') : 'sitio por confirmar';
      if (!(st.frascos || []).some(function (x) { return nrm(x.sitio).indexOf(nrm(L[0] || '¿')) >= 0 && !(m && x.n); })) st.frascos.push({ uid: 'pr' + a + st._rid.slice(0, 4), sitio: sit, n: m ? +(m[1] || m[2]) : '', ex: R.ex === 'ambos' ? (/^(esó|car|fon|cue|inc|ant|pí|bul|seg|duo|est)/.test(sit) ? 'eda' : 'colono') : undefined, manual: true });
    }
    if (S.length) ant = /\brespetad|\bnormal(?:es)?\b|\bindemne/.test(n) && !raro(f) ? [] : S;
  });
  R.bx = hay; if (!hay && !R.luz.some(function (x) { return x.si && x.it.kind === 'frasco'; }) && !/\b(?:biops|bx\b|frasco)/.test(nrm(tapa(t, R.P.cos.concat(R.P.plan))).replace(new RegExp(NOTO.source, 'g'), ' '))) st.frascos = [];
}
function calla(k) { var s = U.state().sections[k]; if (s) s.hide = true; if (k === 'estomago' && U.state().sections.piloro) U.state().sections.piloro.hide = true; if (k === 'colon' && U.state().sections.ileon && !lleno(U.state().sections.col_datos.v.ileo)) U.state().sections.ileon.hide = true; }
// lo que no se usó: las palabras que ninguna parte del informe recogió
function resto(R) {
  var W = R.W, c = [], o = [], t = R.t; R.luz.forEach(function (x) { if (x.si && x.a >= 0) for (var i = x.a; i <= x.z; i++) c[i] = 1; });
  var titulo = {}; t.split('\n').reduce(function (p, l) { if (TITU.test(l)) titulo[p] = p + l.length; return p + l.length + 1; }, 0);
  var fuera = function (w) { if (en(R.P.cos, w.i) || en(R.P.plan, w.i)) return true; return Object.keys(titulo).some(function (a) { return w.i >= +a && w.i < titulo[a]; }); };
  for (var i = 0; i < W.length; i++) {
    if (c[i] || fuera(W[i])) continue; var a = i, z = i; while (z + 1 < W.length && !c[z + 1] && !fuera(W[z + 1]) && !corte(t, W[z].f, W[z + 1].i)) z++;
    i = z; var pes = 0; for (var j = a; j <= z; j++) if (/^\d/.test(W[j].w) || !VACIAS.test(W[j].w) && !ANAT.test(W[j].w)) pes++; if (/\bdesde\b.*\bhasta\b/.test(nrm(t.slice(W[a].i, W[z].f)))) pes++;
    while (a < z && /^(y|e|o|de|del|la|el|los|las|que|se|con|en|a|al)$/.test(W[a].w) && !/^(en|con)$/.test(W[a].w) && !(W[a].w === 'se' && !VACIAS.test(W[a + 1].w)) && !(W[a].w === 'se' && VERB.test(W[a + 1].w))) a++; if (!pes || sitio(R, a, z) || comun(R, t.slice(W[a].i, W[z].f))) continue; if (/^\d/.test(W[a].w) && a > 0 && !corte(t, W[a - 1].f, W[a].i)) a--;
    var tz = t.slice(W[a].i, W[z].f).replace(/\s+/g, ' ').trim(), rot = /^(es[oó]fago|eso?f?|est[oó]mago|est[oó]?m|duodeno|duod?|colon|recto|[ií]leon|p[ií]loro|hallazgos?|descripci[oó]n|informe|(?:v[ií]deo)?(?:ileo)?colonoscop[ií]a|(?:v[ií]deo)?endoscop[ií]a(?: digestiva)?(?: alta)?|eda)\s*[:.]\s*/i.exec(tz), sug = null, sec = ''; if (rot) tz = tz.slice(rot[0].length); if (/^hh$/i.test(tz) && R.luz.some(function (x) { return x.si && x.uid && (hallaz(x) || {}).fid === 'eso_hernia_hiatal'; })) continue; if (TITS.test(nrm(tz)) || EP.esTitulo && EP.esTitulo(tz) && !/biops|\bbx\b|ureasa|tru\b/i.test(tz)) continue;
    R.luz.forEach(function (x) { if (x.a >= 0 && x.a <= z) sec = x.sec || sec; if (x.si || x.a < 0 || x.a > z || x.z < a || x.it.kind !== 'find' || !x.it.r || !x.it.r.it.f) return; x.vio = 1; if ((x.duda && x.duda !== 'nombre' && x.duda !== 'negado' && x.duda !== 'contra' || x.it.status === 'warn' && x.it.named) && avala(x.it, oracion(R, x.a, x.z).t)) sug = sug || x; });
    var su = sug; sug = su && su.it; if (sug && o.some(function (y) { return y.sug === sug; })) sug = null; // la misma tarjeta se pregunta una vez
    if (R.bx && /^(?:se )?(?:toman?|tomaron|biopsian?|obtienen?|realizan?|biopsias?)\b/.test(nrm(tz)) && !raro(tz) && !/\b(?:se )?(?:reseca|inyecta|coloca|dilata)/.test(nrm(tz))) continue; // ya va en su frasco
    var bn = NOTO.test(nrm(tz)) && !(U.state().frascos || []).length && !raro(tz); if (bn) continue;
    var ne = !raro(tz) && /^(?:no|sin)\b|\b(?:no se (?:observ|apreci|identific|visualiz|evidenci)|sin )/.test(nrm(tz)), sx = organo(tz, R.ex) || (rot ? organo(rot[1], R.ex) : '') || organo(anteTit(t, W[a].i), R.ex) || sec;
    tz = limpiaT(tz); if (!tz) continue; if (SEDF.test(nrm(tz)) && !raro(tz)) sx = R.ex === 'colono' ? 'col_datos' : 'eda_datos'; else if (R.ex !== 'colono' && /^(?:las? )?asas? (?:aferente|eferente|alimentaria|biliopancreatica|yeyunal)/.test(nrm(tz))) sx = 'estomago'; var hastaN = /\bhasta (?:los )?\d+ ?cm|\bno se reseca|\bdesde\b.*\bhasta\b/.test(nrm(tz)), trata = /\b(?:adrenalina|clips?|hemoclips?|argon|apc|\w*coagula\w*|bandas?|ligadura|tatu\w+|dilata\w*|mucosectomia|diseccion|endoloop|hemostasia|reseca\w*|polipectomia|extrae\w*|resecci\w+|emr|esd|leb|evl|sonda|descompresi\w+|plasma|stent|protesis|balon)\b/.test(nrm(tz)) && !/^(?:no|sin)\b/.test(nrm(tz));
    if (!sug && !raro(tz) && !trata && ne && (NOVE.test(nrm(tz)) && !/,/.test(tz) || palabras(tz.split(/\b(?:no|sin)\b/i)[0]).every(function (y) { return ANAT.test(y.w) || VACIAS.test(y.w) || /^(tacto|tono|inspeccion|perianal|region|retira|equipo|se|otr[oa]s)$/.test(y.w); })) && !/\d/.test(tz) && !(U.state().sections[sx] || { findings: [1] }).findings.length) continue; // «sin úlceras» en un órgano que quedó normal: el informe ya lo dice
    var ul = o[o.length - 1]; if (ul && ul.mal && !ul.dato && a - ul.z === 1 && /^(?:(?:se|no se) (?:inyecta|coloca|instala|pone|aplica|realiza|reseca|efectua|dilata|tatua|cierra|trata|logra|recupera)|argon|apc|resecci|polipectomia|mucosectomia|inyeccion|hemostasia|ligadura|dilatacion|adrenalina)/.test(nrm(tz)) && !/\n\s*\n/.test(t.slice(W[ul.z].f, W[a].i))) { ul.z = z; ul.t += '. ' + tz.charAt(0).toUpperCase() + tz.slice(1); if (!ul.sug) ul.sug = sug; continue; } // «…Se inyecta adrenalina»: sigue a la lesión de la frase anterior
    o.push({ a: a, z: z, t: tz, sec: sx, dato: !raro(tz) && (hastaN || HITO.test(nrm(tz)) || SEDF.test(nrm(tz))), sug: ne ? null : sug, sr: su && [su.a, su.z], mal: hastaN || trata || !ne && !!sug || SERIO.test(nrm(tz)) || (raro(tz.replace(/\b(?:distal(?:mente)?|proximal(?:mente)?|adyacente|junto|vecin[oa]|frente|marcando|marca) (?:a |de )?la(?:s)? lesi[oó]n(?:es)?/gi, ' ')) || ajenas(tz).length > 0) && !pegada(R, a, z) });
  }
  return o;
}
function corte(t, i, f) { return /[;\n]/.test(t.slice(i, f)) || /\./.test(t.slice(i, f)); }
var VERB = /^(observan?|aprecian?|identifican?|visualizan?|evidencian?|toman?|biopsia|reseca|colocan?|inyecta|realiza|efectua|tatua|dilata|retira|extrae|recupera|introduce|introducen|avanza|progresa|llega|alcanza|logra|describe|cierra|trata)$/;
var TITS = /^(?:(?:video)?(?:ileo)?colonoscopia|(?:video)?endoscopia|eda|edb|informe|total|completa|digestiva|alta|baja|de urgencia|urgencia|por hda|[\s.:,])+$/;
// el título de la línea donde está («Estómago: …»), si lo tiene
function anteTit(t, i) { var l = t.slice(t.lastIndexOf('\n', i - 1) + 1, i), m = /^\s*[-•*]?\s*([A-Za-zÁÉÍÓÚÑáéíóúñ ]{3,30}):/.exec(l); return m ? m[1] : ''; }
// a qué órgano pertenece una frase: el primero que nombra
function organo(tz, ex) { var n = nrm(tz), m = null, cm = /\ba (\d+)(?:[.,]\d+)? ?cm (?:del|desde el) (?:margen anal|ma\b|borde anal)/.exec(n); if (cm && ex !== 'eda' && !/rect|sigm|colon|ciego|ascend|descend|transv/.test(n)) return +cm[1] > 15 ? 'colon' : 'recto'; Object.keys(ORG).forEach(function (k) { if (ex === 'eda' && /colon|recto/.test(k) || ex === 'colono' && !/colon|recto/.test(k)) return; var i = n.search(ORG[k][1]); if (i >= 0 && (!m || i < m[1])) m = [k, i]; }); if (ex !== 'eda' && /\bileon|\bileal|ileocecal/.test(n) && (!m || n.search(/ileon|ileal|ileocecal/) <= m[1])) return /^.{0,12}valvula ileocecal/.test(n) ? 'colon' : 'ileon'; return m ? m[0] : ''; }
var SERIO = /colectomi|gastrectomi|esofagectomi|bypass|\bmanga\b|billroth|\broux\b|anastomosis|funduplicatura|colostomi|ileostomi|reservorio|hartmann|protesis|\bstent|cuerpos? extran|perforaci|\bno (se )?(logra|alcanza|progresa|avanza|intuba|llega|explora|permite|franquea|evalua)|no concluyente|impiden? (?:la )?(?:vision|evaluacion|visualizacion)|incomplet|infranqueable/;
// lo que «Dictar examen» no llama anormal pero en un informe lo es
var MAS = /\b(lst\b|crecimiento lateral|extension lateral|carcinom|cancer|adenocarc|adenoma|crohn|acalasi|celiac|isquemi|linfoma|gist\b|leiomiom|bezoar|linitis|mallory|dieulafoy|ampulom|volvul|necro|pseudomembran|invagina|condilom|ectopic|extrinsec|cuerpo extran|impacta|parasit|oxiur|fecalom|perfora|trombo|recidiv|displasi|salmon|lenguet|reflujo bil|bilis|engrosad|gigantes|linfangiect|subepitelial|submucos|protruy|vegetante|infiltra|estenos|estenot|festonead|vellositaria|deformid|deformad|empedrado|aftoid|serpigin|incompeten|incontinen|esofagobronq|fistul|flap|inlet|heterotop|metaplasi|dilatacion|dilatad|comprometid|obstru|angulacion fija|hipertensiv|gov ?[12]|igv ?[12]|borrmann|forrest|ses[ -]?cd|uceis|mayo endoscop|rutgeerts|praga|montreal|pancolitis|proctosigmoiditis|xantelasma|fibros|tatuaje previo|\bhh\b|\bla [abcd]\b)/;
function raro(tz) { // afirma algo anormal; «sin úlceras», «pólipos no se observan» y «sin displasia» no cuentan
  var t2 = tz.replace(/(^|[.;,\n])[^.;,\n]*\bno se (?:observan?|aprecian?|identifican?|visualizan?|evidencian?|ven?)\s*(?=[.;,\n]|$)/gi, '$1'); if (EP.anormal(t2).length) return true;
  var con = t2.split(/,?\s(?:sin embargo|pero|aunque|no obstante|salvo|excepto)\b,?/i); if (con.length > 1 && con.slice(1).some(function (y) { return EP.anormal(y).length; })) return true;
  return nrm(t2).split(/[.;\n]+/).some(function (f) { var i = 0, m; while ((m = MAS.exec(f.slice(i)))) { var an = f.slice(0, i + m.index), k = /\b(sin|no|ni|ausencia de|descarta[a-z]*|libre de|niega)\b([^]*)$/.exec(an); if (!k || /\b(pero|con|aunque|salvo|excepto|destaca|impresiona|se (?:observa|aprecia|identifica|evidencia|visualiza)n?)\b/.test(k[2].replace(/^ se \w+/, ''))) return true; i += m.index + Math.max(1, m[0].length); } return false; });
}
// «Mucosa de antro con atrofia, Kimura C2»: el trozo suelto dice lo mismo que el hallazgo de su misma frase
function pegada(R, a, z) {
  var W = R.W, w = W.slice(a, z + 1).map(function (x) { return x.w; }).filter(function (x) { return x.length > 4 && raro(x); });
  return R.luz.some(function (y) { if (!y.si || y.a < 0) return false; var i = y.a > z ? z : y.z, j = y.a > z ? y.a : a; if (j < i || j - i > 2 || corte(R.t, W[i].f, W[j].i)) return false; var d = nrm((y.uid && hallaz(y) ? tx(CA.frase(y.sec, hallaz(y))) : (y.it.label || '')) + ' ' + (y.it.r ? y.it.r.label : '')); if (/barrett/.test(d)) d += ' lengueta salmon rosada'; return w.length && w.every(function (x) { return d.indexOf(x.slice(0, 5)) >= 0; }); });
}
// su conclusión contra el informe: lo que concluyó y no aparece como hallazgo, ni como frase por preguntar, se pregunta; nunca se calla
var SIN = [/gastritis|gastropati/, /neopla|cancer|carcinom|tumor|masa|vegetante|borrmann|malign|adenocarc/, /lst|lateral/, /divertic/, /hemorroid/, /polip|adenoma/, /esofagitis|angeles|\bla [abcd]\b/, /barrett|praga|salmon/, /angiodisplasi|angiectasi|ectasi/, /ulcer/, /varice|variz|varicos/, /hernia|hiat/, /estenos|estenot|estrech|infranque/, /colitis ulcer|ulcerosa|mayo|pancolitis|proctosigmoiditis|proctitis|\brcu\b/, /crohn|ileitis|ses/, /isquemi/, /actinic|radi/, /portal|hipertensiv|congestiv|mosaico/, /atrofi|kimura/, /metaplasi/, /incomplet|parcial/, /sangr|hemorrag|hematic/, /celiac|vellos|festonea/, /impact|cuerpo extran|bolo/, /eosinof/, /erosi/, /fistul/, /fisura/, /poliposis|polipos/];
function concilia(R) {
  if (!R.P.cos.length) return; var S = U.state().sections, rep = nrm(Object.keys(S).map(function (k) { return (S[k].findings || []).map(function (f) { return tx(CA.frase(k, f)); }).join(' ') + ' ' + ((R.ex !== 'eda' && k === 'col_datos') || (R.ex !== 'colono' && k === 'eda_datos') || SE[k] && (S[k].v || {}).kimura ? tx(CA.frase(k)) : ''); }).join(' ') + ' ' + R.resto.filter(function (x) { return x.mal; }).map(function (x) { return x.t; }).join(' ')).replace(/\bsin (?:signos (?:endoscopicos )?de )?[a-z]+(?:,? (?:ni )?[a-z]+)*/g, function (m) { return /^sin (?:lograr|resec|embargo)/.test(m) ? m : ' '; }).split(nrm(R.ind).trim() || '#').join(' '); // lo que dice la indicación no cuenta como puesto
  var LC = (S.col_datos || {}).v || {}, resM = nrm(R.resto.filter(function (x) { return x.mal; }).map(function (x) { return x.t; }).join(' '));
  concl(R.P).split(/\n+|\.\s+|;/).map(function (l) { return l.replace(/^\s*(\d+[.)-]+|[-•*·])\s*/, '').replace(/[.\s]+$/, '').trim(); }).filter(function (l) { return l && !/^(?:repetir|control|se sugiere|sugerencia|recomend)/i.test(l) && (raro(l) || /incomplet|insuficiente|inadecuad|mala preparaci|preparaci[oó]n (?:mala|regular|defic|sub)|hasta (?:el |la )?(?:colon |[aá]ngulo )?(?:recto|sigmoid|descend|transver|espl|hep|ascend)/i.test(l)); }).forEach(function (l) {
    var n = nrm(l), G = []; if (/^(?:colonoscopia|endoscopia|examen|estudio)?.{0,25}(?:incomplet|parcial\b|hasta )|preparacion (?:mala|regular|insuf|inadec|subop|defic)|mala preparacion/.test(n) && !/ulcer|polip|colitis|cancer|tumor/.test(n)) { if (R.ex === 'eda' ? /incomplet/.test(resM) : /preparacion/.test(n) && !/incomplet/.test(n) ? R.boston || own(LC, 'bost_d') && +LC.bost_d < 2 : LC.alcance && LC.alcance !== 'ciego' || /ciego|ileon/.test(n)) return; R.resto.push({ a: -1, z: -1, t: l, sec: R.ex === 'eda' ? 'duodeno' : 'colon', sug: null, mal: true, co: 1 }); return; } G = SIN.filter(function (g) { return g.test(n); }), w = palabras(l).map(function (x) { return x.w; }).filter(function (x) { return x.length > 4 && !VACIAS.test(x) && !ANAT.test(x) && !/^(activ[oa]|sever[oa]|moderad[oa]|leve|resuelt[oa]|tratad[oa]s?|resecad[oa]s?|cronic[oa]|agud[oa]|aspecto|grandes?|pequen[oa]s?|sugerente|compatible|sospecha|enfermedad|estudio|biopsiad[oa]s?|pendiente)$/.test(x); });
    if (G.length ? G.every(function (g) { return g.test(rep); }) : !w.length || w.every(function (x) { return rep.indexOf(x.slice(0, 5)) >= 0; })) return;
    var it = []; try { it = DX.parse(l).items.filter(function (i) { return i.kind === 'find' && i.named && !i.low && i.r && i.r.it.f; }); } catch (e) { } R.resto.push({ a: -1, z: -1, t: l, sec: organo(l, R.ex) || (it[0] ? it[0].r.it.s.id : ''), sug: it.length === 1 && !(S[it[0].r.it.s.id] && S[it[0].r.it.s.id].findings || []).some(function (f) { return f.fid === it[0].r.it.f.id; }) ? it[0] : null, mal: true, co: 1 });
  });
}
// lo último: cada palabra con contenido de su texto tiene que verse en el informe o en lo que se le pregunta. La que no está, se pregunta con su trozo de frase
var IGUAL = [[/sesil/, /sesil|0-is/], [/pediculad/, /pedicul|0-ip/], [/plan[oa]/, /plan[oa]|0-ii/], [/resec|polipectom|extirpa|extrae|asa/, /resec|polipectom|mucosectom|diseccion|extrae|retira/], [/multipl|vari[oa]s|numeros|algun|escas|aislad|dispers/, /multipl|vari[oa]s|numeros|algun|escas|aislad|dispers|\bdos\b|\btres\b|\(\d+\)/], [/minut/, /min\b/], [/anestes/, /anestes|sedaci/], [/enferm/, /enferm|crohn|colitis|diverticul/], [/izquierd/, /izquierd|descend|esplen/], [/derech/, /derech|ascend|ciego/], [/telangiect|angiectas|angiodisp/, /telangiect|angiectas|angiodisp|ectasia/], [/puntos|puntaje|total/, /puntos|= \d|uceis|ses-cd|boston|eggim/], [/aftas|aftoid|aftos/, /aft/], [/clip/, /clip/], [/hiat/, /hiat/], [/eritem|congest|enrojec/, /eritem|congest|enrojec/], [/erosi/, /erosi/], [/diminut|pequen/, /diminut|pequen|\b[1-5](?:[.,]\d)?mm|\bf1\b/], [/grande|gigant/, /grande|gigant|\bf3\b/], [/median/, /median|\bf2\b/], [/linea/, /linea/], [/^fria$/, /fria|pinza de biopsia/], [/deposicion|solid/, /fecal|deposicion|alimentari|inadecuad/], [/cordon/, /varic/], [/^distal$/, /distal|varices esof/], [/carn/, /carn|alimentari/], [/limpi|fibrin/, /limpi|fibrin|iii/], [/detien|suspend|interrump/, /incomplet|suspend/], [/dolor/, /dolor|intolerancia/], [/^mal[oa]$|regular|defici|insufic|suboptim/, /inadecuad|= [0-5]\b|limita la evaluacion/], [/rojo|roja/, /rojo|roja/], [/franqu/, /franque|paso/], [/extens|total|pancol/, /extens|pancol|e3/]];
function coteja(R) {
  if (!R.resto) return; var W = R.W, rep = nrm(U.toText()) + ' ' + R.resto.map(function (x) { return nrm(x.t); }).join(' ') + ' ' + nrm(R.ind), t = R.t, ya = [], tit = {}, por = {}; R.resto.forEach(function (x) { for (var i = Math.max(0, x.a); i <= x.z; i++) ya[i] = 1; });
  t.split('\n').reduce(function (p, l) { if (TITU.test(l)) tit[p] = p + l.length; return p + l.length + 1; }, 0); var enT = function (i) { return Object.keys(tit).some(function (a) { return i >= +a && i < tit[a]; }); };
  for (var i = 0; i < W.length; i++) {
    var w = W[i].w; if (ya[i] || w.length < 4 || /^\d/.test(w) || VACIAS.test(w) || ANAT.test(w) || BENI.test(w) || SEDW.test(w) || /^(?:biops\w*|muestr\w*|helicobacter|pylori|indicacion|motivo|antecedentes?|grado|clase|clasificacion|aproximad\w*|diametro|tamano|ubicad\w*|localizad\w*|situad\w*|corresponde\w*|compatible\w*|sugerente\w*|sugiere\w*|aspecto|encuentra\w*|existe\w*|hacia|mediante|incidentes?|recuperad\w*|recupera\w*|coloca\w*|instala\w*|pequena|unic[oa]|lesion|polipos?|paris|poder|siendo|posible\w*|alla|pone[nr]?|compromet\w*|intub\w*|escalonad\w*|representativ\w*|seattle|protocolo|base|previament\w*|logrand\w*|dejand\w*|obten\w*|quedand\w*|tipo|signos?|imagen\w*|dicha|cual|cuales|diametros?)$/.test(w) || /^profund/.test(w) && /biops/.test(nrm(oracion(R, i, i).t)) || en(R.P.cos, W[i].i) || en(R.P.plan, W[i].i) || enT(W[i].i)) continue;
    if (rep.indexOf(w.slice(0, 5)) >= 0 || SIN.some(function (g) { return g.test(w) && g.test(rep); }) || IGUAL.some(function (g) { return g[0].test(w) && g[1].test(rep); })) continue;
    var a = i, z = i; while (a > 0 && !/[,;:(]/.test(t.slice(W[a - 1].f, W[a].i)) && !corte(t, W[a - 1].f, W[a].i)) a--; while (z + 1 < W.length && !/[,;:)]/.test(t.slice(W[z].f, W[z + 1].i)) && !corte(t, W[z].f, W[z + 1].i)) z++;
    var o = oracion(R, a, z), tz = t.slice(W[a].i, W[z].f); if (afirma(o.t).indexOf(w) < 0) continue; if (/\b(?:normal(?:es)?|habitual(?:es)?|conservad[oa]s?|indemnes?|sin (?:lesion|alterac)\w+)\b/.test(nrm(tz)) && !raro(tz) && !/^proximal/.test(w)) continue; if (w === 'forrest' && R.luz.some(function (y) { return y.si && y.uid && y.a <= z && y.z >= a - 8 && ((hallaz(y) || {}).v || {}).forrest; })) continue; if (por[a]) continue; por[a] = 1; i = z;
    var x = R.luz.filter(function (y) { return y.si && y.a >= 0 && y.a <= z && y.z >= a; })[0] || R.luz.filter(function (y) { return y.si && y.a >= 0 && y.a <= a && (y.uid || !/^(?:no )?se /.test(nrm(tz))); }).pop(), ant = o.t.slice(0, W[a].i - o.i);
    R.resto.push({ a: a, z: z, t: limpiaT(tz), sec: organo(tz, R.ex) || organo(ant, R.ex) || (x ? x.sec : (R.resto.filter(function (y) { return y.a >= 0 && y.z < a; }).pop() || {}).sec || ''), sug: null, mal: true, cot: w, perd: x && x.uid && hallaz(x) && x.a <= z && x.z >= a - 1 ? FI[hallaz(x).fid].label.replace(/\s*[(\/].*$/, '') : '' });
  }
}
// frase de mucosa normal en sitios que la app ya describe, o «buena preparación» cuando también dio el Boston
var ANAT = /^(esofago|estomago|duodeno|colon|ileon|terminal|recto|ciego|bulbo|duodenal|segunda|porcion|antro|cuerpo|fondo|piloro|valvula|ileocecal|orificio|apendicular|union|escamocolumnar|gastroesofagica|esofagogastrica|cardias|incisura|angulo|ascendente|transverso|descendente|sigmoides|tercios?|superior|medio|inferior|gastrica|esofagica|colonica|rectal|buena|adecuada|excelente|preparacion|habituales|habitual|permeable|centrado|vascular|patron|pliegues|calibre|distensibilidad|d1|d2|gastric[oa]s?|esofagic[oa]s?|colonic[oa]s?|antral|corporal|fundic[oa]|sigmoidea?|cecal|ileal|yeyunal|canal|anal|sigma|marco|colico|arcada|dentaria|explora|recorre|visualiza|revisa|introduce|colonoscopio|endoscopio|gastroscopio|completa|total)$/;
function comun(R, tx) {
  tx = tx.replace(/\bd ?[12]\b/gi, 'duodeno');
  var w = palabras(tx).map(function (x) { return x.w; }), n = nrm(tx); if (EP.anormal(tx).length || /\bno (se )?(explora|alcanza|logra|visualiza|intuba|avanza|progresa|llega|evalua|consigue|permite|puede|pudo)/.test(n)) return false;
  if (/^(no|sin)\b/.test(n) && w.every(function (x) { return VACIAS.test(x) || ANAT.test(x) || NEGO.test(x); })) return true; // «No se observan pólipos ni otras lesiones»
  if (w.some(function (x) { return !VACIAS.test(x) && !ANAT.test(x); })) return false;
  return /preparacion/.test(n) ? !!R.boston || R.luz.some(function (x) { return x.si && x.it.scale === 'boston'; }) : /\b(normal(es)?|sin (alteraciones|lesiones|hallazgos|particularidades)|habitual(es)?|conservad[ao]s?|permeable)\b/.test(n);
}
var NEGO = /^(otr[ao]s?|lesion|polipos?|ulceras?|erosion(es)?|masas?|tumores|estenosis|sangrado|activo|varices|elevadas|deprimidas|divertic[a-z]*|angiodisplasias?|angiectasias?|hemorroides|fisuras?|signos|inflamacion|estigmas?|reciente|contenido|hematico)$/;
// palabras de una descripción normal o de cómo se hizo el examen: si una frase trae otra cosa, no se deja pasar en silencio (v1.2.80)
var BENI = /^(?:avanz\w*|progres\w*|introduc\w*|lleg\w*|alcanz\w*|recorr\w*|explor\w*|examin\w*|revis\w*|pas[ao]|accede|ingres\w*|inici\w*|finaliz\w*|termin\w*|retir\w*|visuali\w*|observ\w*|evidenci\w*|identific\w*|apreci\w*|describ\w*|destac\w*|muestra|presenta\w*|efectu\w*|realiz\w*|logra\w*|inspecci\w*|equipo|endoscopi\w*|colonoscopi\w*|videoendoscop\w*|videocolono\w*|gastroscop\w*|video|estudio|control|procedimiento|exploracion|digestiv[oa]|via|oral|facil\w*|adecuad\w*|buen[oa]?s?|bien|optim\w*|excelente|satisfactori\w*|tolera\w*|paciente|directa|frontal|vision|retrovision|retroflexion|maniobra|color\w*|normocolore\w*|relieve|rosad[oa]|lis[oa]|brillante|integr[oa]|san[oa]s?|indemnes?|habitual(?:es)?|usual(?:es)?|calibre|lumen|luz|motilidad|peristal\w*|tono|elastic\w*|distensib\w*|distiende\w*|insufla\w*|expansib\w*|trama|vascula\w*|patron|haustr\w*|valvulas?|conniventes|vellosidades|cardial|papila|ampolla|region|zona|segmentos?|tramos?|parte|todo[as]?|tod[oa]s|cada|ambos|ambas|tercios?|escamos[oa]|cilindric[oa]|gastroesofagic[oa]|esofagogastric[oa]|gej|centrad[oa]|central|bx|nbi|bli|lci|eei|ees|ugi|cenid[oa]|ampli[oa]s?|cantidad|ausencia|descarta\w*|izq|der|izquierd[oa]|derech[oa]|colono|remanente|residual|ndr|spa|coincide\w*|incidentes?|asas?|aferente|eferente|alimentaria|biliopancreatica|concentric[oa]|redond[oa]|regular|nitid[oa]|bordes|limites|limpi[oa]s?|limpieza|continente|competente|franqueable|permeable|permite|libre|clar[oa]|lago|mucos[oa]|mucosas|gastric[oa]s|contenido|escas[oa]|jugo|gastricos?|liquid[oa]s?|transparente|normotensiv\w*|normofunc\w*|preparacion|escala|puntos?|total|complet[oa]|general|minutos|min|seg|tiempo|hora|alta|baja|definicion|blanca|informe|protocolo|seattle|sydney|biopsias?|muestras?|frascos?|test|ureasa|toman?|tomaron|envia\w*|histolog\w*|anatomia|patologic[oa]|estudio|aprox\w*|cm|mm|hallazgos?|alteraciones|lesiones|particularidades|ok|nl|sl|vo|tacto|rectal|esfinter|anal|perianal|margen|cierre|orificios?|linea|gastroesofagicos?|pinzamiento|diafragmatic[oa]|hiatal|hiato|hoy|dia|cooperador[a]?|colabora\w*|consentimiento|firmado|ayun\w*|horas|sedacion|sedado|monitoriz\w*|incidentes|complicaciones|eventos|adversos|evaluacion|visualizacion|cuya|cual|cuales|dicho|dicha|resto|ultim[oa]|primer[oa]?|segundo|tercera|cuarta|entre|sobre|bajo|ante|tras|luego|posterior\w*|previamente|finalmente|ademas|tambien|solo|mismo|misma|tanto|hay|esta|estan|tiene|fue|fueron|sido|ser|siendo|hacia|dentro|fuera|cerca|junto|nivel|forma|manera|ningun[oa]?|otro|otra|otros|otras|demas|mas|menos|muy|poco|poca|algun[oa]?s?|les?|se|que)$/;
// las palabras con contenido de una frase, fuera de lo que niega («sin erosiones, úlceras ni masas»)
function afirma(t) {
  return nrm(t).replace(/\bsin embargo\b/g, ' ').replace(/(^|[.;,\n])[^.;,\n]*\b(?:no se (?:observan?|aprecian?|identifican?|visualizan?|evidencian?|ven?|encuentran?|describen?)|ausentes?)\s*(?=[.;,\n]|$)/g, '$1').replace(/\b(?:sin|no se (?:observan?|aprecian?|identifican?|evidencian?|describen?|encuentran?|visualizan?|ven|registran?|presentan?|producen?|advierten?|reconocen?)|no hay|no hubo|no hub\w+|no presenta|no existen?|ausencia de|libre de|niega|descarta\w*)\b(?! (?:logra|poder|reseca|recupera))([^.;\n]*?)(?=[.;\n]|$|,? (?:pero|aunque|salvo|excepto|donde|que|con)\b)/g, function (m, x) {
    var L = x.split(','), k = 1; for (var i = 1; i < L.length; i++) if (/\b(?:ni|o)\b/.test(L[i])) k = i + 1; var q = L.slice(0, k).join(' '); // «sin erosiones, úlceras ni masas»: hasta donde llega la lista
    return (palabras(q).some(function (y) { return !VACIAS.test(y.w) && !ANAT.test(y.w) || NEGO.test(y.w) || /^(lesiones|alteraciones|hallazgos?|particularidades|limitaciones)$/.test(y.w); }) || !q.trim() ? ' ' : ' limitado ' + q) + ',' + L.slice(k).join(',');
  });
}
function ajenas(t) { return palabras(afirma(t)).filter(function (x) { return /^\d/.test(x.w) ? !/^[123]$/.test(x.w) || !/porci|tercio/.test(nrm(t)) : x.w.length > 1 && !VACIAS.test(x.w) && !ANAT.test(x.w) && !BENI.test(x.w); }).map(function (x) { return x.w; }); }
// una referencia de distancia («EEI a 40 cm», «sigmoides normal hasta 35 cm»): es un dato, no un diagnóstico
var HITO = /^(?:se (?:observa|aprecia|identifica) )?(?:(?:la|el) )?(?:union (?:esofagogastrica|gastroesofagica|escamocolumnar)|eei|ees|linea z|cambio de mucosas?|(?:impronta|pinzamiento) (?:diafragmatic[oa]|hiatal)|hiato(?: diafragmatico)?|(?:sigmoides|colon|recto|mucosa) normal hasta)\b[^.;]{0,30}\b\d+(?:[.,]\d+)? ?cm/;
var SEDW = /^(general|cargo|administrad[oa]|asistid[oa]|por|anestesiologia|equipo|midazolam|fentanil[oa]?|fentanyl|propofol|lidocaina|xilocaina|ketamina|dexmedetomidina|dormicum|simeticona|sedacion|sedoanalgesia|premedicacion|anestesia|anestesista|anestesiologo|spray|gel|topica|faringea|ev|iv|endovenos[oa]|consciente|profunda|bajo|sin)$/;
// «En colon» suelto delante de «ascendente, pólipo…»: ese sitio ya está en el hallazgo que sigue en la misma frase
function sitio(R, a, z) {
  var W = R.W, y = R.luz.filter(function (x) { return x.si && x.a > z && x.a <= z + 2 && !/[.;\n]/.test(R.t.slice(W[z].f, W[x.a].i)); })[0]; if (!y) return false;
  var S = U.ctx.SEC[y.sec], v = nrm((S ? S.title + ' ' : '') + (y.it.r && y.it.r.pv ? JSON.stringify(y.it.r.pv.vals || {}) : '')); for (var i = a; i <= z; i++) if (!VACIAS.test(W[i].w) && v.indexOf(W[i].w) < 0) return false; y.a = a; return true;
}
function nota(x) { // tal cual, al final del órgano que nombra
  var st = U.state(), k = !x.perd && organo(x.t, st.exam) || x.sec, s; if (/_datos$/.test(x.sec) && x.dato && st.sections[x.sec]) { s = st.sections[x.sec]; U.mapa.snapshot(); s.note = (s.note ? s.note.replace(/\s*$/, '') + ' ' : '') + x.t.charAt(0).toUpperCase() + x.t.slice(1).replace(/[.\s]*$/, '') + '.'; U.mapa.renderAll(); return; } if (x.sec === 'estomago' && /^asas? /i.test(x.t)) k = 'estomago'; if (!st.sections[k] || !/^(esofago|estomago|piloro|duodeno|ileon|colon|recto)$/.test(k)) k = st.exam === 'colono' || /^col/.test(k) ? 'colon' : 'estomago'; s = st.sections[k]; if (!s) return;
  if (k === 'ileon' && !lleno(((st.sections.col_datos || {}).v || {}).ileo)) st.sections.col_datos.v.ileo = 'Sí';
  U.mapa.snapshot(); delete s.hide; var t = (x.perd ? x.perd + ': ' + x.t.replace(/^con\s+/i, '') : x.t), z = t.charAt(0).toUpperCase() + t.slice(1).replace(/[.\s]*$/, '') + '.'; s.note = (s.note ? s.note.replace(/\s*$/, '') + ' ' : '') + z; if (x.mal && !x.perd && !x.dato) s.nHall = true; U.mapa.renderAll();
}

// ---------- 3) la pantalla ----------
function cierra() { if (!OV) return; var o = OV; OV = null; clearInterval(o.rel); document.removeEventListener('keydown', o.key, true); if (o.det) o.det.inert = false; document.documentElement.classList.remove('prim-on'); o.el.remove(); }
function teclas(e) {
  if (!OV || document.querySelector('.nubov,.tutov')) return; var t = e.target, dentro = OV.el.contains(t), esc = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '');
  if (!dentro || e.ctrlKey || e.metaKey) e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!OV.locked) sale(); else if (D) inicio(D.tx); return; }
  if (e.key === 'Tab') { var Q = [].filter.call(OV.el.querySelectorAll('button,textarea,input,select,summary,a[href],[tabindex="0"]'), function (x) { return !x.disabled && x.getClientRects().length; }), qi = Q.indexOf(document.activeElement); if (Q.length && (e.shiftKey ? qi <= 0 : qi === Q.length - 1 || qi < 0)) { e.preventDefault(); e.stopPropagation(); Q[e.shiftKey ? Q.length - 1 : 0].focus(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && OV.lee) { e.preventDefault(); OV.lee(); return; }
  if (OV.locked && !D && !esc && /^[0-9]$/.test(e.key)) { var k = e.key; e.preventDefault(); e.stopPropagation(); clave(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
}
function abre(txt) {
  cierra(); D = null; var lk = abrazada(), el = mk('div', 'prim'); el.setAttribute('data-libre', ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Traer mi informe');
  OV = { el: el, locked: lk, key: teclas, det: document.querySelector('.acclock:not(.nubov)') }; if (OV.det) OV.det.inert = true; if (lk) el.classList.add('prcer');
  document.addEventListener('keydown', teclas, true); document.documentElement.classList.add('prim-on'); document.body.appendChild(el); inicio(txt);
}
function cabeza(sub) {
  var h = mk('header', 'prhd'), l = mk('div', 'prlg'); l.innerHTML = U.logo ? '<i>' + U.logo(20) + '</i>' : ''; l.appendChild(mk('b', null, 'EndoInforme')); h.appendChild(l);
  var n = mk('nav'); if (OV.locked) { if (window.EndoNube && EndoNube.hay && EndoNube.hay()) n.appendChild(btn('prlk', 'Ya tengo cuenta', function () { cuenta(); })); n.appendChild(btn('prlk', 'Tengo la clave', clave)); }
  else { var x = btn('prx', '×', sale); x.setAttribute('aria-label', 'Cerrar'); n.appendChild(x); } h.appendChild(n); void sub; return h;
}
// si ya hay un informe leído, espera del otro lado de la clave con lo que faltaba responder puesto tal cual
function espera() { if (D && D.R) { remata(); guarda(); } }
function clave() { espera(); cierra(); } // detrás está la pantalla de la clave
function cuenta() { espera(); cierra(); EndoNube.entra(function () { abre(); }); }
function inicio(txt) {
  if (D && D.R) deja(); D = null; var el = OV.el; el.innerHTML = ''; el.className = 'prim' + (OV.locked ? ' prcer' : ''); el.appendChild(cabeza());
  var b = mk('main', 'prin'), ta = mk('textarea', 'prta'), msg = mk('p', 'prms'), ar = mk('input'); msg.setAttribute('role', 'alert');
  b.appendChild(mk('h1', null, 'Pega un informe tuyo')); b.appendChild(mk('p', 'prsu', 'Tal como lo escribes siempre. En un minuto lo ves al día: ordenado, con su mapa y con lo que falta.'));
  ta.placeholder = 'Pega aquí el texto de una EDA o una colonoscopia'; ta.setAttribute('aria-label', 'Texto de tu informe'); ta.spellcheck = false; ta.value = typeof txt === 'string' ? txt : ''; b.appendChild(ta);
  var f = mk('div', 'prac'), ok = btn('btn primary', 'Leer mi informe', function () { OV.lee(); }), arB = btn('btn', 'Elegir Word o PDF', function () { ar.click(); }), ej = btn('btn ghost', 'Prueba con este', function () { ta.value = EJ; mira(); OV.lee(); });
  ar.type = 'file'; ar.accept = EP.ACEPTA; ar.hidden = true; f.appendChild(ok); if (window.EndoLeer) f.appendChild(arB); f.appendChild(ej); if (U.tuto) U.tuto(f, null, 'primer'); b.appendChild(f); b.appendChild(ar); b.appendChild(msg);
  b.appendChild(mk('p', 'prpr', 'Se lee aquí mismo, sin internet. No hace falta el nombre ni el RUT: si vienen, se borran antes de leer y no se guardan.'));
  var mira = function () { ok.disabled = ta.value.trim().length < 12; msg.textContent = ''; }; ta.addEventListener('input', mira); mira();
  var trae = function (fl) { if (!fl) return; msg.textContent = 'Leyendo ' + fl.name + '…'; window.EndoLeer.leer(fl).then(function (r) { if (!OV) return; ta.value = r.texto || ''; mira(); if (!ok.disabled) OV.lee(); else msg.textContent = 'No encontré texto en ese archivo.'; }, function (e) { msg.textContent = e && e.claro ? e.message : 'No pude leer ese archivo. Copia el texto y pégalo aquí.'; }); };
  ar.addEventListener('change', function () { trae(ar.files[0]); ar.value = ''; });
  b.addEventListener('dragover', function (e) { e.preventDefault(); b.classList.add('sobre'); }); b.addEventListener('dragleave', function () { b.classList.remove('sobre'); }); b.addEventListener('drop', function (e) { e.preventDefault(); b.classList.remove('sobre'); if (e.dataTransfer.files[0] && window.EndoLeer) trae(e.dataTransfer.files[0]); });
  OV.lee = function () { if (ok.disabled) return; var R; try { R = pone(lee(ta.value)); } catch (e) { console.error('primer', e); msg.textContent = 'No pude leer ese texto. Prueba con otro informe.'; return; }
    if (!R.luz.some(function (x) { return x.si; })) { deja(); msg.textContent = 'No reconocí un informe de EDA o colonoscopia en ese texto.'; return; } OV.lee = null; D = { R: R, t0: Date.now(), salta: {}, n0: 0, tx: ta.value }; leyendo(); };
  el.appendChild(b); if (window.innerWidth > 820) setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) { } }, 40);
}
// el informe de siempre, con lo que se entendió marcado
function documento(R) {
  var d = mk('div', 'prdoc'), t = R.t, W = R.W, m = [], i; R.luz.forEach(function (x, n) { if (x.si && x.a >= 0) m.push([W[x.a].i, W[x.z].f, 'e', n]); }); R.resto.forEach(function (x, n) { if (x.a >= 0) m.push([W[x.a].i, W[x.z].f, 'n', n]); }); R.P.cos.forEach(function (c) { m.push([c[0], c[1], 'c', 0]); });
  m.sort(function (a, b) { return a[0] - b[0]; }); var p = 0; for (i = 0; i < m.length; i++) { if (m[i][0] < p) { if (m[i][1] <= p) continue; m[i][0] = p; } if (m[i][0] > p) d.appendChild(document.createTextNode(t.slice(p, m[i][0]))); var s = mk('span', 'pr' + m[i][2], t.slice(m[i][0], m[i][1])); s._n = m[i][3]; d.appendChild(s); p = m[i][1]; }
  d.appendChild(document.createTextNode(t.slice(p))); return d;
}
function leyendo() {
  var el = OV.el, R = D.R; el.innerHTML = ''; el.appendChild(cabeza()); el.classList.add('prsle');
  var b = mk('main', 'prlee'), h = mk('div', 'prhoja'), d = documento(R), z = mk('i', 'prhaz'); h.appendChild(d); h.appendChild(z); b.appendChild(h); el.appendChild(b); el.scrollTop = 0; D.doc = d;
  if (quieto() || !d.animate) { [].forEach.call(d.children, function (s) { s.classList.add('si'); }); resultado(false); return; }
  var H = Math.min(h.offsetHeight, window.innerHeight - h.getBoundingClientRect().top), ms = Math.max(700, Math.min(1250, H * 3.2)), T = h.getBoundingClientRect().top, yo = OV;
  z.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .92 }, { transform: 'translateY(' + H + 'px)', opacity: 0 }], { duration: ms, easing: 'linear', fill: 'both' });
  [].forEach.call(d.children, function (s) { var r = s.getBoundingClientRect(); setTimeout(function () { s.classList.add('si'); }, Math.max(0, Math.min(1, (r.bottom - T) / H)) * ms); });
  setTimeout(function () { if (OV === yo && D && D.R === R) resultado(true); }, ms + 260);
}
// copia de la hoja de verdad, sin sus botones. Los ids se cambian para que los dibujos no dependan de la hoja tapada
function hoja() {
  var o = document.getElementById('paper'), s = mk('div', 'sheet prsh'), p = mk('div', 'paper'); p.innerHTML = o.innerHTML.replace(/\bid="([^"]+)"/g, 'id="pr_$1"').replace(/url\((&quot;|["']?)#/g, 'url($1#pr_').replace(/((?:xlink:)?href)="#/g, '$1="#pr_');
  [].forEach.call(p.querySelectorAll('.medrec,.vivblk,button,.sig,.mrbar'), function (x) { x.remove(); });
  [].forEach.call(p.querySelectorAll('[role],[tabindex],[title],[contenteditable],[style*="cursor"]'), function (x) { ['tabindex', 'title', 'contenteditable'].concat(x.tagName === 'svg' ? [] : 'role').forEach(function (a) { x.removeAttribute(a); }); x.style.cursor = ''; });
  s.appendChild(p); return s;
}
function resultado(vuela) {
  var el = OV.el, R = D.R, de = []; if (vuela) [].forEach.call(D.doc.querySelectorAll('.pre'), function (s) { var x = R.luz[s._n], r = s.getClientRects()[0]; if (!r || r.bottom < 0 || r.top > window.innerHeight || de.length > 6 || x.it.kind === 'normal') return; de.push({ x: x, r: r, t: s.textContent.length > 46 ? s.textContent.slice(0, 44) + '…' : s.textContent }); });
  el.innerHTML = ''; el.classList.remove('prsle'); el.classList.add('prsre'); el.appendChild(cabeza()); var b = mk('main', 'prre'), iz = mk('div', 'priz'), de2 = mk('aside', 'prde'); D.iz = iz; D.pan = de2; b.appendChild(iz); b.appendChild(de2); el.appendChild(b);
  D.ent = R.luz.filter(function (x) { return x.si && !x.mas; }).length; pintaHoja(); D.n0 = cola().length + malos().length + callados().length; panel(); if (!vuela) return;
  iz.firstChild.classList.add('entra'); de.forEach(function (o, i) {
    var q = (o.x.uid && iz.querySelector('[data-h*="|' + o.x.uid + '|"]')) || iz.querySelector('p[data-s="' + o.x.sec + '"]') || iz.querySelector('.hdr'), r = q && q.getClientRects()[0]; if (!r) return; var y = Math.min(r.top, window.innerHeight - 40), v = mk('div', 'prvu', o.t); el.appendChild(v);
    var a = 'translate(' + o.r.left + 'px,' + o.r.top + 'px)', z = 'translate(' + r.left + 'px,' + y + 'px)';
    v.animate([{ transform: a, opacity: 0 }, { transform: a, opacity: 1, offset: .12 }, { transform: z, opacity: 1, offset: .84 }, { transform: z, opacity: 0 }], { duration: 720, delay: i * 85, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'both' }).onfinish = function () { v.remove(); if (q.classList) { q.classList.add('prn'); } };
  });
}
function pintaHoja(x) {
  var iz = D.iz, y = iz.scrollTop; iz.innerHTML = ''; iz.appendChild(hoja()); iz.scrollTop = y; if (!x) return;
  var L = iz.querySelectorAll('[data-h="' + x.sec + '|' + (x.uid || '') + '|' + x.fid + '"]'); [].forEach.call(L, function (e) { e.classList.add('prn'); }); var e = L[0]; if (e) { var r = e.getBoundingClientRect(), c = iz.getBoundingClientRect(); if (r.top < c.top + 20 || r.bottom > c.bottom - 30) iz.scrollTo({ top: iz.scrollTop + r.top - c.top - c.height / 3, behavior: quieto() ? 'auto' : 'smooth' }); }
}

// ---------- 4) lo que falta, de a una cosa ----------
function kx(x) { return x.sec + '|' + (x.uid || '') + '|' + x.fid; }
function campoDe(x) { var s = U.ctx.SEC[x.sec], ss = U.state().sections[x.sec]; if (!s || !ss) return null; var fi = x.uid ? (ss.findings || []).filter(function (f) { return f.uid === x.uid; })[0] : null; if (x.uid && !fi) return null; var f = ((fi ? U.ctx.FIND[fi.fid] : s).fields || []).filter(function (y) { return y.id === x.fid; })[0]; return f && !f.spawn && /^(chips|loc|locs|multi|select|num|size|text)$/.test(f.type || 'text') ? { f: f, fi: fi, v: fi ? fi.v : ss.v } : null; }
function callados() { return (D.R.mudos || []).filter(function (x) { return !x.ya; }); }
function remata() { var M = malos(), K = callados(); M.forEach(function (x) { nota(x); x.ya = 1; }); K.forEach(function (x) { calla(x.k); x.ya = 1; }); if (K.length) U.mapa.renderAll(); return { m: M.length, k: K }; }
function malos() { return D.R.resto.filter(function (x) { return x.mal && !x.ya && !x.fuera; }); }
function cola() { return U.hoja.faltan().L.filter(function (x) { return campoDe(x); }); }
function anillo(n, t) { var d = mk('div', 'pran'); d.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18.500"/><circle cx="22" cy="22" r="18.500" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + (100 - 100 * n / Math.max(1, t)) + '"/></svg>'; d.appendChild(mk('b', t > 9 ? 'lg' : null, n + '/' + t)); if (n >= t) d.classList.add('ok'); return d; }
function panel() {
  var p = D.pan, L = cola(), F = L.filter(function (x) { return !D.salta[kx(x)]; }), x = F.filter(function (y) { return y.bost && D.R.boston; })[0] || F[0], /* primero lo que su texto dejó a medias */ M = malos(), K = callados(), falt = L.length + M.length + K.length; p.innerHTML = ''; D.n0 = Math.max(D.n0, falt); var tot = D.ent + D.n0;
  var h = mk('div', 'prpc'); h.appendChild(anillo(tot - falt, tot)); var tx = mk('div'); tx.appendChild(mk('b', null, falt ? (falt === 1 ? 'Falta 1 dato' : 'Faltan ' + falt + ' datos') : 'No falta nada')); tx.appendChild(mk('span', null, D.ent === 1 ? 'Leí 1 dato de tu texto' : 'Leí ' + D.ent + ' datos de tu texto')); h.appendChild(tx); p.appendChild(h);
  if (M.length) duda(p, M[0]); else if (K.length) callado(p, K[0]); else if (x) pregunta(p, x, F.length); else fin(p, falt); if (R0().resto.length) sobra(p); if (D.R.P.borrados) p.appendChild(mk('p', 'prno', 'Borré ' + pl(D.R.P.borrados, 'dato', 'datos') + ' de identificación (nombre, RUT, fecha o firma).'));
  var v = btn('prlk prot', OV.locked ? 'Probar con otro informe' : 'Traer otro informe', function () { inicio(''); }); p.appendChild(v);
}
function R0() { return D.R; }
function nomb(s) { return 'es ' + s.r.label.replace(/\s*\(.*?\)/g, '').toLowerCase(); }
function acepta(x) { // «Sí, es…»: entra con lo que su frase dice, sin medidas ni técnica de fábrica, y lo que no quepa se pregunta
  var c = {}, S = U.state().sections, r = x.sug.r, sid = r.it.s.id, antes = {}; (S[sid].findings || []).forEach(function (f) { antes[f.uid] = 1; }); c[x.sug.key] = { on: true }; DX.apply([x.sug], c);
  var fi = (U.state().sections[sid].findings || []).filter(function (f) { return !antes[f.uid]; })[0]; if (!fi) return; var za = x.a, zz = x.z, dice; if (x.sr) { za = Math.min(za, x.sr[0]); zz = Math.max(zz, x.sr[1]); } dice = x.co ? x.t : D.R.t.slice(oracion(D.R, za, za).i, oracion(D.R, zz, zz).f); limpiaF(sid, fi, x.sug, dice); delete U.state().sections[sid].hide; U.mapa.renderAll();
  if (x.a >= 0) D.R.resto.forEach(function (y) { if (y !== x && y.a >= za && y.z <= zz) y.ya = 1; }); // el resto de esa misma frase entró con ella
  if (x.a >= 0) pierde(D.R, { a: za, z: zz, sec: sid, uid: fi.uid }).forEach(function (y) { D.R.resto.push(y); });
}
// un órgano que su texto no nombra: no se da por normal sin que lo diga
function callado(p, x) {
  var q = mk('section', 'prq prdu'); q.setAttribute('aria-live', 'polite'); q.appendChild(mk('h2', null, x.n + ', ¿normal?')); q.appendChild(mk('p', 'prqs', 'Tu texto no lo nombra.')); var ac = mk('div', 'prqa'), ya = function () { x.ya = 1; U.hoja.refresh(); pintaHoja(); panel(); };
  ac.appendChild(btn('btn primary', 'Sí, normal', ya)); ac.appendChild(btn('btn', 'No lo describas', function () { calla(x.k); U.mapa.renderAll(); ya(); })); q.appendChild(ac); p.appendChild(q);
}
// un hallazgo de su texto que no se entendió del todo: se resuelve antes que nada, para que el informe nunca salga normal por omisión
function duda(p, x) {
  var q = mk('section', 'prq prdu'); q.setAttribute('aria-live', 'polite'); q.appendChild(mk('h2', null, x.perd ? 'Esto no quedó en el informe' : x.sug ? '¿Lo entendí bien?' : 'Esto no lo entendí')); q.appendChild(mk('p', 'prqs', x.perd ? 'Puse «' + x.perd + '», pero de tu texto falta:' : x.co ? 'Está en tu conclusión y no lo encontré en el texto:' : 'Tu texto dice:')); q.appendChild(mk('blockquote', null, x.t));
  var ac = mk('div', 'prqa'); if (x.sug) ac.appendChild(btn('btn primary', 'Sí, ' + nomb(x.sug), function () { acepta(x); listoEse(x); })); ac.appendChild(btn('btn' + (x.sug ? '' : ' primary'), 'Agregar tal cual', function () { nota(x); listoEse(x); })); ac.appendChild(btn('prlk', 'No va', function () { x.fuera = 1; panel(); })); q.appendChild(ac); p.appendChild(q);
}
function pregunta(p, x) {
  var c = campoDe(x), q = mk('section', 'prq'), voz = U.preguntan && U.preguntan.voz(x) || x.label; q.setAttribute('aria-live', 'polite'); q.appendChild(mk('h2', null, x.bost ? 'Escala de Boston' : voz)); q.appendChild(mk('p', 'prqs', x.bost && D.R.boston ? 'Escribiste «' + D.R.boston.src.replace(/^.*?(preparaci[oó]n[^,.;]*).*$/i, '$1').trim().toLowerCase() + '»' : 'No venía en tu texto'));
  var hechas = {}, fids = x.bost ? ['bost_d', 'bost_t', 'bost_i'].filter(function (id) { var f = U.ctx.SEC[x.sec].fields.filter(function (y) { return y.id === id; })[0]; return f && U.campo.ver(f, c.v, U.campo.ctx(U.ctx.SEC[x.sec])); }) : [x.fid], lento = !x.bost && !/^(chips|loc|select)$/.test(c.f.type || 'text'), hay = function (id) { var z = c.v[id]; return z !== undefined && z !== null && z !== '' && !(Array.isArray(z) && !z.length); }, yo = D, t = 0;
  var sig = function () { clearTimeout(t); if (D === yo && OV) panel(); }, listo = btn('btn primary', 'Listo', sig);
  fids.forEach(function (id) {
    var r = mk('div', 'prr'), host = mk('div', 'prv'); if (x.bost) r.appendChild(mk('span', null, { bost_d: 'Derecho', bost_t: 'Transverso', bost_i: 'Izquierdo' }[id])); r.appendChild(host); q.appendChild(r);
    U.campo.un(host, x.sec, c.fi, id, function () { hechas[id] = 1; U.hoja.refresh(); pintaHoja({ sec: x.sec, uid: x.uid, fid: id }); if (lento) { listo.disabled = !hay(id); return; } if (fids.every(hay)) { clearTimeout(t); t = setTimeout(sig, quieto() ? 0 : 380); } });
  });
  var ac = mk('div', 'prqa'); if (lento) { listo.disabled = true; ac.appendChild(listo); } ac.appendChild(btn('prlk', 'Saltar', function () { D.salta[kx(x)] = 1; panel(); })); q.appendChild(ac); p.appendChild(q);
}
function dura() { var s = Math.round((Date.now() - D.t0) / 1000); return s < 60 ? s + ' segundos' : Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + ' minutos'; }
function fin(p, falt) {
  var q = mk('section', 'prq prfin'); if (!D.dur) D.dur = dura(); q.appendChild(mk('h2', null, OV.locked ? 'Tu primer informe, al día en ' + D.dur : 'Tu informe, al día')); if (falt) q.appendChild(mk('p', 'prqs', 'Lo que saltaste queda marcado «por llenar».'));
  var ac = mk('div', 'prqa'); if (OV.locked) ac.appendChild(btn('btn primary', 'Copiar informe', puerta)); else { ac.appendChild(btn('btn primary', 'Seguir en el informe', sale)); } q.appendChild(ac); p.appendChild(q);
}
function sobra(p) {
  var L = D.R.resto.filter(function (x) { return !x.ya && (!x.mal || x.fuera); }), d = mk('details', 'prso'); if (!L.length) return; d.open = !!D.soOpen || L.length < 4 && window.innerWidth > 820; d.addEventListener('toggle', function () { D.soOpen = d.open; }); d.appendChild(mk('summary', null, 'No lo puse en el informe (' + L.length + ')'));
  L.forEach(function (x) { var r = mk('div', 'prsr'); r.appendChild(mk('q', null, x.t)); var a = mk('div'); if (x.sug) a.appendChild(btn('prlk', nomb(x.sug).replace('es ', 'Es '), function () { acepta(x); listoEse(x); })); a.appendChild(btn('prlk', 'Agregar tal cual', function () { nota(x); listoEse(x); })); r.appendChild(a); d.appendChild(r); }); p.appendChild(d);
}
function listoEse(x) { x.ya = 1; if (!x.mal || x.fuera) D.soOpen = true; U.hoja.refresh(); pintaHoja(); panel(); }

// ---------- 5) para copiar, la clave ----------
function puerta() {
  var p = D.pan; p.innerHTML = ''; var q = mk('section', 'prq prfin'); q.appendChild(mk('h2', null, 'Entra para copiarlo')); q.appendChild(mk('p', 'prqs', 'Copiar, imprimir y guardar piden tu clave. Tu informe te espera: al entrar aparece tal como lo dejaste.'));
  var ac = mk('div', 'prqa'), nb = window.EndoNube && EndoNube.hay && EndoNube.hay(); if (nb) ac.appendChild(btn('btn primary', 'Entrar con mi cuenta', function () { guarda(); var el = OV.el; el.hidden = true; EndoNube.entra(function () { el.hidden = false; }); }));
  ac.appendChild(btn('btn' + (nb ? '' : ' primary'), 'Tengo la clave de instalación', function () { guarda(); cierra(); })); q.appendChild(ac); p.appendChild(q); var m = mk('p', 'prno', '¿No tienes clave? Pídela a quien te mostró EndoInforme o escribe a '), a = mk('a', null, 'endoinforme.soporte@gmail.com'); a.href = 'mailto:endoinforme.soporte@gmail.com?subject=' + encodeURIComponent('Quiero usar EndoInforme'); m.appendChild(a); m.appendChild(document.createTextNode('.')); p.appendChild(m);
  p.appendChild(btn('prlk prot', 'Volver', panel));
}
// el informe de la prueba espera en esta pestaña (sin datos del paciente) hasta que se entre; con la cuenta la página se recarga
function guarda() { try { sessionStorage.setItem(KP, JSON.stringify({ t: Date.now(), s: U.state() })); } catch (e) { } }
function pend() { try { var x = JSON.parse(sessionStorage.getItem(KP) || 'null'); return x && x.s && Date.now() - x.t < 36e5 ? x : null; } catch (e) { return null; } }
function deja() { // salir de la prueba sin quedarse con ella
  if (!OV || !OV.locked || !miio() || U.state()._rid !== miio()) return; U.rapido.newReport(U.state().exam); if (U.est) U.est.descarta(miio()); miio(''); U.primer.hizo = false; try { localStorage.removeItem(KD); localStorage.removeItem(KD + 'T'); sessionStorage.removeItem(KP); } catch (e) { } U.showHome();
}
function sale() { var h = !!(D && D.R), Z = h ? remata() : { m: 0, k: [] }; cierra(); // lo que quedó sin responder entra tal cual: su informe no pierde un hallazgo por cerrar
  D = null; if (h) { U.mapa.renderAll(); try { U.mapa.mview('pv'); } catch (e) { } var ms = [Z.m ? 'Dejé ' + pl(Z.m, 'frase tuya', 'frases tuyas') + ' tal cual' : '', Z.k.length ? 'No describí ' + Z.k.map(function (x) { return x.n.toLowerCase(); }).join(' ni ') + ': tu texto no lo nombra' : ''].filter(Boolean); toast(ms.length ? ms.join('. ') + '. Revísalo antes de copiar' : 'Tu informe quedó aquí, listo para revisar', ms.length ? 5500 : 3000); } }
// al desbloquear: ¿había un informe de prueba esperando?
function trae() {
  try { localStorage.setItem(K1, '1'); } catch (e) { } cierra(); D = null; var x = pend(); try { sessionStorage.removeItem(KP); } catch (e) { } if (!x) return false;
  if (U.state()._rid !== x.s._rid) U.loadState(x.s); U.hideHome(); U.mapa.renderAll(); U.primer.hecho = true; setTimeout(function () { toast('Aquí está tu informe. Revísalo y cópialo', 4200); }, 700); return true;
}
// la cuenta recarga la página: el borrador se deja puesto antes de que la app arranque
var ESP = pend(); if (ESP && !document.querySelector('.acclock')) { try { localStorage.setItem(KD, JSON.stringify(ESP.s)); localStorage.setItem(KD + 'T', String(Date.now())); } catch (e) { } setTimeout(function () { trae(); }, 350); }
window.EndoPrimer = U.primer = { abre: abre, trae: trae, hecho: false, hizo: false, uso: function () { return !!U.primer.hizo; }, activo: function () { return !!OV; }, _t: { raro: raro, sitios: sitios, prepara: prepara, lee: lee, pone: pone, EJ: EJ, nota: nota, cierra: cierra, dato: function () { return D; } } };

// ---------- entradas ----------
function boton(antes) { // en Plantillas (core.js)
  var b = btn('prtpl', '', function () { if (antes) antes(); abre(); }); b.appendChild(mk('b', null, 'Traer mi informe')); b.appendChild(mk('span', null, 'Pega un informe tuyo ya escrito y queda aquí, ordenado y con su mapa')); return b;
}
U.primer.boton = boton;
(function () { // equipo sin usuarios: la entrada queda bajo la clave; la primera vez, además, se abre sola
  var pf = A.PRUEBA && A.mode() === 'none' && document.querySelector('.acclock.acclk .accfoot'); if (!pf) return;
  pf.appendChild(btn('acclink', 'Probar con un informe', function () { abre(); })); if (A.primera()) abre();
})();

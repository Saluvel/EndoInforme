// "Dictar examen": se dicta el examen completo de corrido y la app lo interpreta en hallazgos, clasificaciones,
// campos (Hill, Kimura, Boston, retiro, ureasa…), biopsias/frascos y secciones normales. NADA se aplica solo:
// cada frase interpretada aparece como tarjeta (verde = entendido, ámbar = revisar, sin marcar = poco seguro, rojo =
// no entendido) y el médico aplica todo de una vez (un solo Ctrl+Z lo deshace). La conclusión NO se dicta.
// Capas: 1) léxico (features/dictado-lexico.js: términos mal oídos, números, muletillas, correcciones, negaciones);
// 2) gramática de escalas (features/dictado-vozescalas.js: cada clasificación con su valor y su casa anatómica);
// 3) el buscador de Ctrl+K (core.js openPalette headless) para el resto, con la sección dictada como contexto;
// 4) confianza calibrada: verde solo si el hallazgo se nombró; ámbar si se adivinó un valor o sitio; sin marcar si
// lo propuesto no comparte palabras con lo dicho. Lo que no tiene vocabulario clínico (ruido) se ignora en silencio.
// Privacidad: el reconocimiento de voz del navegador/sistema puede enviar el audio a Google/Apple/Microsoft; la app
// no guarda audio ni transcripción (solo en memoria mientras el panel está abierto).
'use strict';
var UI = window.EndoUI, RP = UI && UI.rapido, RG = window.EndoApp && EndoApp._R, LX = UI && UI.dxLex, DXS = UI && UI.dxScales;
if (!UI || !RP || !RP.resolver || !RG || !LX || !DXS) return;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
var UA = navigator.userAgent || '', IS_IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), IS_AND = /Android/.test(UA);
var IS_WK = IS_IOS || (/AppleWebKit/.test(UA) && !/Chrome|Chromium|Edg|Android/.test(UA)); // Safari y todo navegador de iPhone
// motor premium (features/dictado-motor.js): vocabulario médico, voz de Chrome en el equipo, tonos, medidor, «cambia X por Y»
var DM = UI.dxMotor || null, devSt = null;
try { if (DM && SR && localStorage.getItem('endoinforme.v1.dxmotor') === 'dev') DM.deviceStatus().then(function (s) { devSt = s; }); } catch (e) { }
// lo dictado y no aplicado queda en memoria (nunca en disco) para retomarlo si el panel se cerró; se borra al aplicar
// o al empezar otro informe
var draft = '';
var gSaved = null; // respuestas del dictado dirigido sin aplicar (solo en memoria)
document.addEventListener('endo:newreport', function () { draft = ''; gSaved = null; });

var norm = LX.norm, own = LX.own;
function mk(tag, a, kids) {
  var e = document.createElement(tag);
  Object.keys(a || {}).forEach(function (k) { var v = a[k]; if (v == null || v === false) return; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
function cap(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
function SECD(id) { return RG.sections.filter(function (s) { return s.id === id; })[0]; }
function FINDD(id) { return RG.findings.filter(function (f) { return f.id === id; })[0]; }
function examsOf(ex) { return ex === 'ambos' ? ['eda', 'colono'] : [ex]; }
function secOk(id) { var s = SECD(id), st = UI.state(); return !!(s && st && st.sections[id] && (s.exam === 'both' || examsOf(st.exam).indexOf(s.exam) >= 0)); }

// ================= 1) Del habla al texto normalizado =================
// reescrituras propias de este panel (lo común del habla está en dxLex: números, unidades, términos mal oídos)
// «se deriva para ESD», «se programa mucosectomía», «candidata a EMR», «polipectomía en segundo tiempo»: resección pendiente, no hecha (v1.2.80)
var PLV = '(?:(?:se |que se |sera |fue |queda |y )*(?:deriv(?:a|ar|ara|ada|ado|acion)|refier[ea]|referid[ao]|program(?:a|ar|ara|ada|ado|an)|planific(?:a|ar|ara|ada|ado)|agend(?:a|ar|ara|ada|ado)|coordin(?:a|ar|ara)|sugier[ea]|sugerimos|recomienda|recomendamos|propone|plantea|amerita|requiere)|se indica|candidat[oa]s?|(?:queda |quedan )?pendientes?|tributari[oa]s?|susceptibles?|queda para|debe (?:ser )?(?:derivad[oa]|completar)?)';
var PLT = '(mucosectomia|emr|rme|esd|dse|diseccion(?: endoscopica)?(?: de la)?(?: submucosa)?|reseccion(?! (?:biliar|previa))|polipectomia|extirpacion|exeresis|resecarse|cirugia|evaluacion quirurgica|resolucion quirurgica|equipo quirurgico|coloproctologia)';
var PLC = '(?: (?:endoscopica|quirurgica|submucosa|avanzada|completa|electiva|diferida|programada))*(?: (?:con|mediante|por|tipo) (?:asa(?: fria| caliente)?|mucosectomia|emr|esd|diseccion(?: endoscopica)?(?: submucosa)?))?(?: (?:en|a|de) (?:un |el )?(?:segundo|otro|proxim[oa]|nuevo|diferid[oa]|centro)(?: (?:tiempo|procedimiento|examen|sesion|control|centro|de referencia|de mayor complejidad|terciario))*)?';
var RE_PLAN = new RegExp('\\b' + PLV + '(?: (?:a|al|para|de|del|por|su|la|una|un|el|evaluacion|eventual|posterior|futura|nueva|realizar|hacer|centro|referencia|resolucion|tratamiento|terapia|manejo|equipo|endoscopia|avanzada|terapeutica|endoscopic[oa])){0,6} ' + PLT + PLC + '(?![a-z])|\\b(?:para )?' + PLT + '(?: endoscopica| submucosa)*(?: (?:con|mediante) (?:asa(?: fria| caliente)?|emr|esd|mucosectomia))? (?:en (?:un )?(?:segundo|otro) (?:tiempo|procedimiento|examen|acto)|diferid[oa]|electiv[oa]|programad[oa]|pendiente)(?![a-z])|^para ' + PLT + PLC + '(?![a-z])', 'g');
function planQ(m, a, b, c, o, t) { if (typeof t !== 'string') return m; var k = a || b || c, w = m; if (/previ[ao]|\banterior|cicatri|\bpost\b|antecedente|indicacion|motivo|\bno se (?:sugiere|recomienda|indica|requiere)/.test(t.slice(Math.max(0, o - 30), o + 4))) return m; if (/cirugia|quirurg|proctolog/.test(k) || /quirurgica/.test(w)) return a ? ' qqplancx ' : m; return / (?:emr|rme|mucosectomia)\b/.test(' ' + w) ? ' qqplanemr ' : /\b(?:esd|dse|diseccion)\b/.test(w) ? ' qqplanesd ' : ' qqplanres '; }
var PHR = [
  [RE_PLAN, planQ],
  // «a 10 cm del margen anal de 6 mm»: primero el tamaño; pegados se leían como un rango de tamaños «10 cm de 6 mm»
  [/\b(a \d+(?:,\d+)?cm del margen anal),? (de \d+(?:,\d+)?(?:mm|cm))\b/g, '$2 $1'],
  [/\bgrado ([abcd]) (?:de|segun) (?:la )?(?:clasificacion )?(?:de )?los angeles\b/g, 'los angeles $1'], [/\b(esofagitis(?: [a-z]+){0,3}?) \(?(?:grado )?([abcd]) (?:de|segun) la(?=$|[ ,.;)])(?! (?:union|linea|mucosa|clasificacion))/g, '$1 los angeles $2'], /* «esofagitis grado A de LA» */
  // «masa en ciego», «tumor de recto»: lesión de aspecto neoplásico, no «masa abdominal» ni un pólipo
  [/\b(?:masa|tumor|tumoracion)(?= (?:en|de|del) (?:el |la )?(?:colon|ciego|recto|sigmoides|ascendente|descendente|transverso|angulo|antro|cuerpo|fondo|cardias|incisura|esofago)\b)/g, 'neoplasia'],
  [/\b(?:masa|tumor|tumoracion) (rectal|gastric[oa]|esofagic[oa]|cecal)\b/g, 'neoplasia $1'],
  [/\bulcera (?:ya |totalmente |completamente )?cicatrizada\b/g, 'cicatriz de ulcera'],
  // tercio del esófago dicho como «esófago medio»
  [/\ben (?:el )?esofago (superior|proximal|medio|inferior|distal)\b/g, function (m, a) { return 'en tercio ' + ({ proximal: 'superior', distal: 'inferior' }[a] || a) + ' del esofago'; }],
  // «gastropatía atrófica C2»: el C2 es de Kimura-Takemoto
  [/\b(atrofi[a-z]*(?: gastrica)?) (?:grado |tipo )?([co]) ?-?([1-3])\b/g, '$1 kimura $2$3'],
  // "LST no granular": un subtipo, no una negación
  [/\bno granular(?:es)?\b/g, 'nogranular'], /* «no granular» a secas no calzaba y quedaba como negación (v1.2.80) */
  // estados que no son hallazgos (ni la negación de uno): examen incompleto, no evaluado, no resecado, infranqueable
  // «no se logra intubar íleon» no es un examen incompleto, y «no se logra retrovisión» tampoco (v1.2.80)
  [/\b(?:no (?:se )?(?:(?:logra|logro|logramos|pudo|puede|pudimos|consigue|consiguio) )?|no (?:siendo|es|fue|ha sido) posible |sin (?:lograr |poder )?)(?:la )?(?:intuba(?:r|cion|do)?|canula(?:r|cion)?|explora(?:r|do)?|acceder|alcanza(?:r|do)?|llega(?:r)?|avanza(?:r)?|progresa(?:r)?|pasa(?:r)?|entrar|ingresar)(?: (?:a|al|el|la|del|de|hasta|hacia))* ileon(?: terminal)?\b/g, ' ileon noeval '],
  [/\b(?:no (?:se )?(?:(?:logra|logro|logramos|pudo|puede|pudimos|consigue|consiguio) )?|no (?:siendo|es|fue|ha sido) posible |sin (?:lograr |poder )?)(?:la )?(?:intuba[a-z]*|canula[a-z]*|pasa[a-z]*|franque[a-z]*|atraves[a-z]*|traspas[a-z]*|supera[a-z]*)(?: (?:a|al|el|la|del|de|por|mas|alla|traves))* valvula(?: ileocecal| ileo cecal)?\b|\bvalvula ileocecal,? (?:que )?(?:no (?:se )?(?:logra |puede |permite )?(?:el |la )?(?:intuba|franque|pas)[a-z]*|infranqueable)/g, ' ileon noeval '],
  [/\bretro(?:vision|flexion|version)(?: (?:en |del? )?(?:el )?(?:recto|rectal))?,? (?:no (?:fue |es |se )?(?:realizad[oa]|tolerad[oa]|posible|lograd[oa]|efectuad[oa]|realiza|realizo|tolera|tolero|logra|logro|pudo realizar)|fallida|imposible)\b/g, ' sinretro '],
  // «no se visualiza duodeno», «no se accede a…», «sin explorar…», «restos que impiden la visualización del fondo»: ese sitio no se vio (v1.2.80)
  [/\b(?:no (?:se )?(?:(?:logra|logro|logramos|pudo|puede|pudieron|pudimos|consigue|consiguio|alcanza a|alcanzo a) )?|no (?:siendo|es|fue|ha sido) posible (?:la )?|sin (?:lograr |poder )?|imposib(?:le|ilidad)(?: de| para)? )(?:(?:bien|adecuadamente|completamente) )?(?:(?:explor|evalu|visualiz|examin|estudi|revis|inspeccion|recorr|observ|aprecia|identific|acced|pas[ao]|ingres|intub|alcanz|llega|avanz|franque|entra|canul)[a-z]*|ver|ve|ven)(?: (?:bien|adecuadamente|correctamente|completamente|en su totalidad|por completo|totalmente))?(?: (?:a|al|el|la|del|de|hasta|hacia))* ((?:duodeno|bulbo(?: duodenal)?|segunda porcion(?: (?:del )?duoden[a-z]*)?|d ?2|esofago|estomago|camara gastrica|fondo gastrico|fondo(?! (?:de|cecal|limpi|fibrin|hemat|necro))|fornix|fundus|cuerpo gastrico|cuerpo(?! extran)|antro|incisura|piloro|tercio (?:distal|medio|inferior|superior|proximal)(?: del esofago)?))\b(?! (?:de barrett|en cascada|con|normal|sin|irregular|tortuos[oa]|dilatad[oa]|patologic[oa]|deformad[oa]))/g, ' noeval $1 '],
  [/\b(?:que )?(?:impiden?|impidio|impidieron|limitan?|limitaron|limito|dificultan?|dificulto|no permiten?|no permitio|no permitieron)(?: (?:una|la|el))?(?: (?:adecuada|completa|correcta|buena|optima))?(?: (?:visualizacion|evaluacion|exploracion|vision|valoracion|visualizar|evaluar|explorar|ver|examinar))(?: (?:adecuada|completa|correcta|bien))?(?: (?:a|al|el|la|del|de))* ((?:duodeno|bulbo(?: duodenal)?|segunda porcion(?: (?:del )?duoden[a-z]*)?|d ?2|esofago|estomago|camara gastrica|fondo gastrico|fondo(?! (?:de|cecal|limpi|fibrin|hemat|necro))|fornix|fundus|cuerpo gastrico|cuerpo(?! extran)|antro|incisura|piloro|tercio (?:distal|medio|inferior|superior|proximal)(?: del esofago)?))\b/g, ' noeval $1 '],
  [/\b((?:duodeno|bulbo(?: duodenal)?|segunda porcion(?: (?:del )?duoden[a-z]*)?|d ?2|esofago|estomago|camara gastrica|fondo gastrico|fondo(?! (?:de|cecal|limpi|fibrin|hemat|necro))|fornix|fundus|cuerpo gastrico|cuerpo(?! extran)|antro|incisura|piloro|tercio (?:distal|medio|inferior|superior|proximal)(?: del esofago)?|ciego)(?: (?:y|ni|e) (?:duodeno|bulbo(?: duodenal)?|segunda porcion(?: (?:del )?duoden[a-z]*)?|d ?2|esofago|estomago|camara gastrica|fondo gastrico|fondo(?! (?:de|cecal|limpi|fibrin|hemat|necro))|fornix|fundus|cuerpo gastrico|cuerpo(?! extran)|antro|incisura|piloro|tercio (?:distal|medio|inferior|superior|proximal)(?: del esofago)?))?) (?:no (?:se )?(?:fue |fueron |es |son )?(?:visualiz[a-z]*|explor[a-z]*|evalu[a-z]*|examin[a-z]*|observ[a-z]*|identific[a-z]*|vistos?|vistas?|ve|ven|accesibles?|logra (?:ver|visualizar|evaluar|explorar)|pudo (?:ver|visualizar|evaluar|explorar)|pudieron (?:ver|visualizar|evaluar|explorar)))(?: bien| adecuadamente| completamente)?\b/g, '$1 noeval '],
  [/\bno se (?:logra |puede |pudo )?(?:visualiz|identific|observ|explor|evalu|ve|ver)[a-z]*(?: bien| adecuadamente| completamente)?(?: (?:el|la|al|fondo|polo))* (?:ciego|cecal)\b/g, ' ciego noeval '],
  [/\b(?:no (?:se )?(?:(?:logra|logro|logramos|pudo|puede|pudimos|consigue) )?|no (?:siendo|es|fue|ha sido) posible |sin (?:lograr |poder )?)(?:realizar?|hacer?|efectuar?|completar)?(?: (?:la|una|maniobra|de))* ?retro(?:vision|flexion|version)(?: (?:en |del? )?(?:el )?(?:recto|rectal))?\b/g, ' sinretro '],
  [/\b(?:se )?(?:(?:el )?(?:examen|estudio|procedimiento|colonoscopia) )?(?:se )?(?:detiene|detuvo|suspende|suspendio|interrumpe|interrumpio|termina|finaliza|aborta)(?: (?:el |la )?(?:examen|estudio|procedimiento|avance|progresion|colonoscopia))?(?: (?:en|a|a nivel de))(?: (?:el|la|colon|nivel|del?))* (recto|rectosigmoides|sigmoides|descendente|angulo (?:esplenico|hepatico)|transverso|ascendente)\b/g, ' incompleto hasta $1 '],
  [/\bno (?:fue |es |ha sido )?(?:posible )?(?:evaluad[oa]s?|explorad[oa]s?|evaluar(?:lo|la)?|explorar(?:lo|la)?|se evalua|se explora|se logra (?:evaluar|explorar|visualizar))\b/g, ' noeval '],
  [/\b(?:no (?:se )?(?:logra|logro|logramos|pudo|puede|pudimos|consigue|consiguio)(?: (?:la )?(?:llegar|intubar|intubacion|alcanzar|progresar|progresion|avanzar|pasar|completar|canular|acceder|continuar|seguir)|(?= (?:a|al|hasta|el|la|del)? ?(?:ciego|polo cecal|cecal)\b)|(?= ?(?:$|[,.;]|(?:por|debido)\b)))|no (?:siendo|es|fue|ha sido) posible (?:llegar|intubar|alcanzar|progresar|avanzar|pasar|completar|continuar|seguir)|sin (?:lograr|poder) (?:llegar|alcanzar|progresar|avanzar|pasar|completar|continuar)|no se (?:llega|alcanza|intuba|progresa|avanza)|examen incompleto|colonoscopia incompleta|sin (?:lograr )?intuba(?:r|cion)(?: cecal)?)(?: (?:a|al|hasta|el|la|del))*(?: (?:ciego|polo cecal|fondo cecal|valvula ileocecal|ileon(?: terminal)?))?\b(?! valvula)/g, ' incompleto '],
  [/\bincompleto\s+(?:hasta\s+)?(?:a\s+|pasar\s+)?mas alla del?\s+(?:el |la )?/g, 'incompleto hasta '],
  [/\bincompleto\s+del?\s+(?:el |la )?(?=(?:colon )?(?:recto|rectosigmoides|sigmoides|descendente|angulo (?:esplenico|hepatico)|transverso|ascendente)\b)/g, 'incompleto hasta '], // «no se logra pasar de sigmoides» (v1.2.80)
  [/\b(?:que )?no (?:permite|deja|permitio)(?: el)? (?:paso|pasar|progresar|avanzar)(?: (?:del|el) (?:equipo|endoscopio|colonoscopio|gastroscopio))?|\b(?:que |lo que |y )?(?:impiden?|impidio|impidiendo|imposibilitan?|sin permitir)(?: el| la| su)? (?:paso|avance|progresion|pasar|avanzar|progresar|franqueo)(?: (?:del|al|el|de los) (?:equipo|endoscopio|colonoscopio|gastroscopio|examen))?|\b(?:in|no )franqueable\b|\bno se (?:logra )?franquea(?:r)?\b/g, ' infranqueable '],
  [/\b(?:no (?:se )?(?:resecad[oa]s?|reseca(?:n|mos)?|extirpa(?:n|mos)?|extirpad[oa]s?|realiza (?:la )?(?:polipectomia|reseccion))|se deja(?:n)?(?: in situ| sin resecar| para [a-z]+)?|no resecable)\b/g, ' noresec '],
  // "lesión ulcerada de bordes irregulares de 3 cm en antro sospechosa de neoplasia": una sola lesión, neoplásica
  [/\b(?:masa|tumor|tumoracion|lesion|neoformacion)((?: [a-z0-9]+){0,12}?),? (?:sospechos[oa] de (?:neoplasia|malignidad|cancer)|de aspecto (?:neoplasico|maligno)|sugerente de (?:neoplasia|cancer))\b/g, 'neoplasia$1'],
  [/\batrofia de (?:las )?vellosidades\b/g, 'atrofia vellositaria'],
  [/\b(?:masa|tumor|tumoracion|lesion|neoformacion)(?: de aspecto)? (tumoral|estenosante|vegetante|ulcerovegetante|infiltrante|exofitic[oa]|neoplasic[oa]|mamelonad[oa]|anular)\b/g, 'neoplasia $1'],
  [/\b(?:diverticulos?|diverticular)(?: con| que presenta)? (?:sangrado|sangrante|hemorragia|estigmas?)( activo| activa)?\b/g, 'sangrado diverticular$1'],
  [/\b(?:con )?fondo (?:de )?(fibrina|fibrinoso|limpio|necrotico|hematico|hematina)\b/g, 'con base $1'],
  [/\bno se (?:exploraron|exploran|evaluaron|evaluan|visualizaron|visualizan|examinaron|examinan)\b/g, ' noeval '],
  [/\b(?:y )?(?:el |la )?resto (?:del |de la |de los |de )?(?:colon|examen|mucosa|estomago|esofago|duodeno|recto)?(?: y (?:el )?recto)?(?: (?:es|de aspecto|se ve))? ?(?:normal(?:es)?|sin (?:otras )?(?:lesiones|alteraciones|hallazgos))\b/g, ' '],
  [/\bmanchas? (?:rojo )?cereza\b|\brojo cereza\b/g, 'cherry red spots'],
  [/\b(?:con )?(?:restos? (?:de )?)?(?:sangre|hematicos?) (?:digerid[oa]s?|antigu[oa]s?|oscur[oa]s?)\b/g, 'restos hematicos antiguos'], // «restos de sangre digerida» daba «sangre fresca» (v1.2.80)
  [/\brestos? de sangre\b(?! (?:fresca|roja|rutilante|liquida))/g, 'restos hematicos'], [/\brestos? de (?=sangre (?:fresca|roja|rutilante|liquida)\b)/g, ''], // «restos de sangre» daba «sangre fresca» (v1.2.80)
  [/\b(abundant|escas|moderad)(?:es|os|as|o|e|a) (?=(?:cantidad de )?(?:restos? hematicos?|contenido hematico|coagulos?|sangre)\b)/g, function (m, a) { return a === 'abundant' ? 'abundante ' : a + 'a '; }], // «abundantes restos hemáticos» perdía la cantidad (v1.2.80)
  [/\b(?:mucosa gastrica (?:ectopica|heterotopica)|(?:ectopia|heterotopia) (?:de )?(?:la )?(?:mucosa )?gastrica)\b/g, 'heterotopia gastrica'], // «ectopia gástrica en tercio superior» daba páncreas ectópico (v1.2.80)
  [/\b(en|de|hasta|y|e) d ?2\b/g, '$1 segunda porcion duodenal'], [/\b(en|de|hasta|y|e) d ?3\b/g, '$1 tercera porcion duodenal'], [/\b(en|de) d ?1\b/g, '$1 bulbo duodenal'], /* «En D2 un pólipo de 6 mm» quedaba como gástrico (v1.2.80) */
  [/\bno (?:se )?biopsi(?:an?|aron|ad[oa]s?|o)\b/g, 'sin biopsias'], [/\bse biopsian?\b/g, 'se toman biopsias'], [/\bse tatu(?:a|an)\b|\btatuamos\b|\bse (?:realiza|marca con) (?:un )?(?:tatuaje|tinta(?: china)?)\b/g, 'tatuajenuevo'], [/\btatuaje(?= (?:a )?(?:\d+ ?cm )?(?:inmediatamente )?(?:distal|proximal)\b)/g, 'tatuajenuevo'],
  [/\bhiato (?:diafragmatico )?a\b|\bpinzamiento(?: diafragmatico| hiatal)? a\b/g, 'pinzamiento'],
  [/\b(\d+(?:,\d+)?)mm de diametro\b/g, '$1mm'],
  [/\bf (\d)\b/g, 'f$1'],
  [/\besofagitis(?: erosiva| por reflujo)?(?: grado| clase)?(?: (?:de )?(?:los angeles|la))?(?: grado)? [abcd] ?(?:-|\/|a|y|o) ?(?:grado )?[abcd]\b/g, 'esofagitis erosiva'], // «grado A-B»: dos grados, no se elige uno (v1.2.80)
  [/\b(esofagitis(?: [a-z]+){0,4}?),? (?:de )?(?:grado |clase )?la ?-?(?:grado )?([abcd])(?= |,|$)(?! \d)/g, '$1 los angeles $2'], // «esofagitis LA A», «esofagitis distal LA B»
  [/\besofagitis( erosiva| por reflujo)?(?: grado| clase| tipo)? ([abcd])\b/g, 'esofagitis los angeles $2'], [/\blos angeles grado ([abcd])\b/g, 'los angeles $1'],
  [/\bgastritis\b(?= *(?:$|[,.]| (?:(?:cronica|leve|moderada|severa|intensa|aguda) )?(?:(?:antral|corporal|pangastrica|difusa|leve|moderada|severa|intensa|aguda)\b|(?:de |del |en )?(?:el )?(?:antro|cuerpo|fondo)\b)))/g, 'gastropatia'], // «gastritis antral» se lee como la gastropatía del Sydney, no como nodular ni autoinmune (v1.2.80)
  [/\bherpetic[oa]s?\b/g, 'herpes'], [/\b(sangrado(?: (?:inmediato|leve|escaso|en napa|activo|autolimitado)){0,2}) (?:tras|posterior a|despues de|luego de) (?:la |el )?(?:reseccion|polipectomia|corte|mucosectomia)\b/g, '$1'], // «sangrado inmediato tras la resección, controlado con 2 clips» (v1.2.80)
  [/\bbulbo ?duodenitis\b/g, 'duodenitis'], [/\bh pylori\b/g, 'pylori'], [/\bestenosis (?:de|en|a nivel de) (?:la )?anastomosis\b/g, 'estenosis anastomotica'],
  [/\beritema(?:tos)? (?:en |del |de )?(?:el |la )?(antro|antral|cuerpo|corporal|fondo|difuso|parcelar)(?: (?:y (?:en )?|del |de )?(?:el )?(cuerpo|antro))?\b/g, function (m, a, b) { var D = { antro: 'antral', antral: 'antral', cuerpo: 'corporal', corporal: 'corporal', fondo: 'corporal', difuso: 'pangastritis', parcelar: '' }; var d = b && D[b] && D[b] !== D[a] ? 'pangastritis' : D[a]; return 'gastropatia eritematosa' + (d ? ' ' + d : ''); }],
  [/(\d ?(?:mm|cm)) a (\d{2}(?:[.,]\d)?) ?cm (?:(?:de|desde) )?(?:la |los )?(?:arcada(?: dentaria| dental)?(?: superior)?|ads|incisivos)\b/g, '$1 nivel a $2 cm'], /* «de 8 mm a 30 cm de la ADS» no es un rango (v1.2.80) */ [/\b(?:de|desde) (?:la )?arcada(?: dentaria| dental)?\b/g, ' '], [/\b(?:de|desde) (?:los )?incisivos\b/g, ' '], [/\bpreparacion (?:de )?(?:escala )?(?:de )?boston\b/g, 'boston'],
  [/\bgastropatia (?:de )?(?:aspecto |tipo )?(erosiv|eritematos|nodular|atrofic|congestiv|hemorragic)[oa]?s?\b/g, function (m, a) { return 'gastropatia ' + (a === 'nodular' ? a : a + 'a'); }],
  [/^(?:en |a nivel de )(?:el |la )?(antro|cuerpo)[ ,]+(?:se (?:observa|aprecia|visualiza|identifica) )?(?:una )?gastropatia (erosiva|eritematosa|nodular|congestiva|hemorragica|atrofica)\b/g, function (m, b, a) { return 'gastropatia ' + a + ' ' + (b === 'antro' ? 'antral' : 'corporal'); }], // «en antro, gastropatía eritematosa» (v1.2.80)
  [/\bgastropatia (erosiva|eritematosa|nodular|congestiva|hemorragica|atrofica) (?:en |del |de )?(?:el |la )?(antro|cuerpo|fondo)\b/g, function (m, a, b) { return 'gastropatia ' + a + ' ' + (b === 'antro' ? 'antral' : 'corporal'); }],
  [/\b(los angeles [abcd]) (?:de|segun) (?:la )?(?:clasificacion )?(?:de )?los angeles\b/g, '$1'],
  [/\bunion escamocolumnar\b/g, 'linea z'],
  [/\b(hemorroides(?: internas)?(?: (?:grado|goligher))?) (?:\d|i{1,3}|iv) ?(?:-|a|y|o|\/) ?(?:\d|i{1,3}|iv)\b/g, 'hemorroides internas'],
  [/\b(hemorroides( internas)?)(?: grado| goligher)? (\d)\b/g, '$1 goligher $3'],
  [/\b(varices(?: esofagicas| gastricas)?)(?: de)?(?: grado)? f?(?:[1-3]|i{1,3}) ?(?:y|a|o|-|\/) ?(?:de )?(?:grado )?f?(?:[1-3]|i{1,3})\b(?! ?(?:mm|cm))/g, '$1'], // «grado I y grado II»: dos tamaños, no se elige uno (v1.2.80)
  [/\b(varices( esofagicas| gastricas)?)(?: grado| de grado)? ([1-3])\b(?!mm|cm)/g, '$1 f$3'],
  [/\b(?:y )?(?:se )?(?:coagulan?|tratan?|realiza (?:electro)?coagulacion de|fulguran?|ablacionan?) (?:los |las |el )?(?:bordes?|margen(?:es)?)(?: (?:de|del) (?:la |el )?(?:reseccion|lecho|escara|defecto))?(?: residuales)?(?: (?:con|mediante) (?:la )?(?:punta (?:de |del )?asa|argon(?: plasma)?|apc|stsc))?/g, ' '], [/\bse (?:cierran?|sutura) (?:el |la |los )?(?:defecto|lecho|escara|herida)?(?: mucoso| de reseccion)? ?(?=con (?:\d+ |un |una |dos |tres |cuatro )?(?:hemo)?clips?\b)/g, ' '], // «se coagulan los bordes con punta de asa», «se cierra el defecto con 3 clips»: lo lee audit() (v1.2.80)
  [/\bpinza (?:fria )?(?:de )?biopsias?\b/g, 'pinza fria'], // «pólipo de 5 mm, pinza de biopsia»: la técnica, no una biopsia (v1.2.80)
  [/\b(?:se (?:realiza|efectua) )?(?:reseccion|exeresis|extirpacion)(?= (?:(?:endoscopica|completa|total|en bloque|en fragmentos|fragmentada) )*(?:(?:con|mediante|por|a|usando) )?(?:asa|pinza|mucosectomia|rme|dse)\b)/g, 'resecado'], // «resección con asa fría»
  [/\b(?:no (?:se )?(?:(?:logra|logran|logro|pudo|puede|pueden|pudieron|consigue|consiguio) )?(?:ser )?(?:recuperad[oa]s?|recupera(?:r|n|ron|rse)?|recupero)|sin recupera(?:r|cion)(?: de)?)\b(?: (?:la |las |el |los )?(?:piezas?|especimen(?:es)?|fragmentos?)\b)?/g, 'norecup'], [/\b(?:se )?(resecad[oa]s?|resecan?|extraen?|extirpan?|extraid[oa]s?|tratad[oa]s?|realizad[oa]s?|efectuad[oa]s?)\b/g, ' '], [/\b(?:recuperad[oa]s?|(?:se )?(?:(?:logra|logran) )?(?:recupera(?:r|n|ron|ndo|ndose)?|recupero)(?= (?:y|con|para|la|las|el|los|en|piezas?|especimen(?:es)?|fragmentos?|asa)\b|\s*(?:$|[.,;]))|recuperandose|recuperacion de)(?: (?:la |las |el |los )?(?:piezas?|especimen(?:es)?)\b)?(?: (?:resecadas?|completas?))?(?: (?:para|a) (?:(?:su |el )?(?:estudio|analisis|examen)(?: (?:histologico|histopatologico|anatomopatologico))?|histologia|biopsia|anatomia patologica))?/g, 'recup'],
  [/\bretroflexion\b/g, 'retrovision'],
  [/\b(?:con )?atrofia (parcial |total )?de (?:las )?vellosidades\b/g, 'vellosidades atrofia $1'], [/\bvellosidades (?:de aspecto )?(?:normal|normales)\b/g, 'vellosidades normales'],
  // «lesión 0-IIa de 15 mm en antro»: la clasificación de París la hace una lesión superficial (v1.2.80)
  [/\blesion(es)?(?! superf)((?: (?:plan[oa]s?|elevad[oa]s?|deprimid[oa]s?))*)(?= (?:tipo |clase )?(?:de )?(?:paris )?0-?ii[abc])/g, function (m, a, b) { return (UI.state() || {}).exam === 'eda' ? 'lesion' + (a || '') + ' superficial' + (a || '') + b : m; }],
  // LST: subtipos dichos en palabras → la opción
  [/\b(?:lesion(?:es)? )?(?:de )?(?:extension|crecimiento|desarrollo) lateral\b/g, 'lst'], [/\bsigno (?:de )?(?:la )?almohad(?:a|illa)\b|\bpillow(?: sign)?\b/g, 'signo del cojin'], [/\bgranular mixt[oa]\b/g, 'lst-g-nm'], [/\bgranular homogene[oa]s?\b/g, 'lst-g-h'], [/\bgranular nodular(?: mixt[oa])?\b/g, 'lst-g-nm'],
  [/\bno granular (?:pseudo ?deprimid[oa]?|pseudodeprimid[oa]?)\b/g, 'lst-ng-pd'], [/\bno granular (?:plan[oa] )?elevad[oa]?\b/g, 'lst-ng-fe'],
  // «lesión antral de aspecto subepitelial», «pólipo corporal»: el adjetivo de sitio es el sitio (Lucho, dictado)
  [/\b(lesion(?:es)?|polipos?|ulceras?|nodulos?|xantomas?|erosion(?:es)?|lipomas?|tumor(?:es)?|masas?|angiectasias?|angiodisplasias?|pancreas (?:ectopico|aberrante)|cicatri(?:z|ces)(?: ulcerosas?)?|leiomiomas?|gist|adenomas?) (antral(?:es)?|corporal(?:es)?|fundic[oa]s?)\b/g, function (m, a, b) { return a + ' en ' + (/^antral/.test(b) ? 'antro' : /^corporal/.test(b) ? 'cuerpo' : 'fondo gastrico'); }]
];
// «pólipo de 8 mm en segunda porción», «lesión 0-IIa en bulbo»: es la lesión duodenal, sin impresión; antes ofrecía poliposis o linfoma (v1.2.80)
var SDUO = ''; // sección que se está dictando («Duodeno: pólipo de 4 mm»)
function duoPol(q) {
  if ((UI.state() || {}).exam !== 'colono' && /\bpolipos\b/.test(q) && /\b(?:antro|cuerpo|fondo|incisura|cardias)\b/.test(q) && !/gastric|duoden|bulbo|poliposis|esofag|\bpolipos (?:de glandulas|fundic|hiperplas|adenomat)/.test(q)) q = q.replace(/\s+$/, '').replace(/\b(?:de |entre )?(\d+) ?(?:mm)? (?:a|y) (\d+) ?mm\b/, 'de $2mm') + ' gastricos'; /* «seis pólipos en fondo» ofrecía poliposis duodenal */
  if ((UI.state() || {}).exam === 'colono' || !(SDUO === 'duodeno' && !/\b(?:antr|cuerpo|fondo|cardi|incisura|gastric|estomag|esofag|piloro|colon|recto|ileon|ciego|sigmoid|hepatic|esplenic|ascendente|transverso|descendente)/.test(q.replace(/\bporcion (?:ascendente|descendente)\b/g, ''))) && !/\b(?:duoden(?:o|al)|bulbo|bulbar|segunda porcion|tercera porcion|d ?[23])\b/.test(q) || /\b(?:polipos|poliposis|adenoma\w*|papil\w*|ampul\w*|ampol\w*|subepitel\w*|spigelman|brunner|heterotop\w*|ectop\w*|ulcer\w*|neoplasi\w*|tumor\w*|inflamat\w*|vascular\w*)\b/.test(q)) return q;
  return q.replace(/\bpolipo\b(?: (?:duodenal|bulbar))?/, 'adenoma duodenal').replace(/\blesion(?: (?:elevad|plan|superficial|sesil|polipoidea|pediculad|solevantad)[a-z]*)+(?: (?:duodenal|bulbar))?|\blesion(?: (?:duodenal|bulbar))?(?= (?:tipo |clase )?(?:de )?(?:paris )?0-?i)/, function (m) { return 'adenoma duodenal' + (/sesil/.test(m) ? ' paris 0-is' : /pediculad/.test(m) ? ' paris 0-ip' : ''); });
}
// «un clip», «una banda», «un cc»: el artículo antes de una unidad es 1; «se ligan 4» son cuatro bandas (v1.2.80)
function unoes1(q) { return q.replace(/\bun[ao]? (?=(?:hemo|endo)?clips?\b|banda\b|cc\b|ml\b|mililitro\b|watts?\b)/g, '1 ').replace(/\b((?:se )?lig(?:an|aron|ad[ao]s|amos|a|o)) (?:con )?(\d{1,2})\b(?! ?(?:mm|cm|band|sesi|[.,]\d))/g, '$1 con $2 bandas'); }
function prep0(text) {
  var q = unoes1(LX.base(text));
  PHR.forEach(function (p) { q = q.replace(p[0], p[1]); });
  return duoPol(q).replace(/\s+/g, ' ').trim();
}
function prep(text) { return LX.fillers(prep0(text)); }
// palabras con que sigue la frase anterior (", sésil, en sigmoides, resecado con asa fría")
var CONT = /^qqplan|^(?:(?:se (?:instala|pone|aplica|deja|usa)n? )?(?:\d+|un|una|dos|tres|cuatro) ?(?:hemo|endo)?clips?\b)|^(se realiza|se efectua|se recupera[n]?|se logra recuperar|ligadura|se ligan|se ligaron|hemostasia|se colocan?|se inyecta|inyeccion|en|con|mediante|por|usando|de|del|a|al|y|e|sin|tipo|clase|grado|paris|forrest|que|no|nice|jnet|kudo|praga)\b|^sospechos[ao]s? (?:de|para) (?:neopla|malign|cancer|carcinom)|^(sesil|pediculad|semipediculad|plan[oa]s?\b|resecad|extirpad|extraid|recuperad|tomad|tratad|enviad|aspecto|bordes?\b|fondo|base|cubiert|localizad|ubicad|situad|ocupando|compromet|circunferencial|friable|erosionad|ulcerad|\d)/;

// ================= 2) Secciones dictadas y cortes de frase =================
// sustantivo de sección al inicio de la frase: fija el contexto ("Esófago: …", "En el estómago …")
var SEC_W = [
  [/^(laringe|hipofaringe)\b/, 'laringe', 1], [/^(esofago|union esofagogastrica|ueg)\b/, 'esofago', 1], [/^(estomago|camara gastrica)\b/, 'estomago', 1],
  [/^(piloro)\b/, 'piloro', 1], [/^(duodeno)\b/, 'duodeno', 1], [/^(bulbo duodenal|segunda porcion( duodenal)?)\b/, 'duodeno', 2], [/^(ileon( terminal)?|valvula ileocecal)\b/, 'ileon', 1],
  [/^(colon|marco colonico)\b/, 'colon', 1], [/^(ciego|colon ascendente|ascendente|colon transverso|transverso|colon descendente|descendente|sigmoides|colon sigmoides|angulo hepatico|angulo esplenico)\b/, 'colon', 0],
  [/^(recto|canal anal|ano)\b/, 'recto', 1]
];
var NORMAL = /^(es |se ve |de aspecto |con |sin |y )?(mucosa |aspecto |de aspecto )?(normal(es)?|sin (lesiones|hallazgos|alteraciones|particularidades)( patologicas| significativas)?|aspecto normal|de caracteristicas normales|indemne|respetad[oa]s?|sin hallazgos patologicos)$/;
var MID_SEC = /\s(?=(esofago|estomago|piloro|duodeno|laringe|ileon|colon|recto)\b)/g; // sin "punto": cortar antes de un órgano nombrado como título
// el reconocedor de voz casi nunca pone puntos: se corta también antes de las palabras con que empieza un hallazgo o una escala de campo
var START_W = ['volviendo', 'regresando', 'de vuelta', 'retomando', 'hernia', 'esofagitis', 'linea z', 'eritema', 'erosion', 'erosiones', 'polipos?', 'polito', 'kimura', 'quimura', 'atrofia kimura',
  'gil', 'jill', 'hill', 'biopsias?', 'ulceras?', 'test de ureasa', 'test de la ureasa', 'ureasa', 'diverticul[a-z]*', 'hemorroides', 'tiempo de retirada', 'tiempo de retiro', 'boston', 'toronto', 'varices', 'angiodisplasias?', 'angiectasias?',
  'barrett', 'barret', 'gastropatia', 'metaplasia', 'lesion', 'lesiones', 'estenosis', 'xantoma', 'duodenitis', 'bulbitis', 'candidiasis', 'lipomas?', 'melanosis', 'cicatriz', 'tatuaje', 'fisura', 'mallory', 'colitis', 'ileitis',
  'gastritis', 'nodulo', 'nodulos', 'placas', 'mucosa'];
var MAJOR = /\b(hernia|esofagitis|varices|polipos?|ulceras?|diverticul\w*|hemorroides|gastropatia|barrett|erosiones|angiectasias?|lst|neoplasia)\b/;
var START = new RegExp('\\s(?=(qqotroqq|' + START_W.join('|').replace(/ /g, '\\s') + ')\\b)', 'g');
// frase que solo sigue a la anterior tras una pausa ("… pólipo de 15 mm en transverso | resecado con asa caliente")
var LINE_CONT = /^((?:se (?:instala|pone|aplica|deja|usa)n? )?(?:\d+|un|una|dos|tres|cuatro) ?(?:hemo|endo)?clips?\b|se (?:resecan?|extraen?|extirpan?|tratan?) (?:con|en bloque|mediante|por)\b|se realiza|se efectua|se coagulan? (?:los |el )?(?:bordes?|margen(?:es)?)\b|se cierra(?:n)? (?:el (?:defecto|lecho)|la escara|con \d+ clips?)|(?:no )?se recuperan?|(?:no )?se logra recuperar|ligadura|se ligan|se ligaron|hemostasia|se colocan?|se inyecta|sesil|pediculad|semipediculad|resecad|extirpad|extraid|recuperad|no recuperad|con (asa|pinza|clip|argon)|tratad|enviad|forrest|forest|paris|grado|tipo|clase|nice|jnet|kudo|praga)/;
// «Polipectomía con asa caliente.», «Resección mediante EMR.», «Argón plasma 40 W.»: es lo que se le hizo a la lesión de la frase anterior, no otra lesión (v1.2.80)
var TRAT0 = /^(?:se (?:instala|pone|aplica|cierra)n? |(?:polipectomia|reseccion|mucosectomia|emr|esd|diseccion|ligadura|inyeccion|hemostasia|coagulacion|electrocoagulacion|argon|apc|escleroterapia|instalacion|colocacion|terapia (?:con|endoscopica))\b(?! previ)|(?:se )?(?:deriva|refiere|programa|planifica|agenda|coordina|sugiere|recomienda|propone|plantea)[a-z]* (?:[a-z]+ ){0,6}(?:mucosectomia|emr|esd|diseccion|reseccion|polipectomia)\b|candidat[oa]s? (?:a|para) |pendientes? )/;
function sinLesion(p) { return !prep(p).replace(/\b(instalan?|ponen?|aplican?|cierran?|instalacion|colocacion|endoscopica|polipectomia|reseccion|mucosectomia|emr|esd|diseccion|submucosa|hemostasia|inyeccion|argon|apc|plasma|ligadura|coagulacion|electrocoagulacion|terapia)\b/g, ' ').split(' ').some(findNoun); }
var BACK = /^(un|una|unos|unas|se|observa|observan|observo|aprecia|aprecian|visualiza|visualizan|evidencia|evidencian|hay|toma|toman|tomaron|tomamos|tambien|ademas|preparacion|escala|otro|otra|otros|otras|varios|varias|multiples|escasos|escasas|clasificacion|realiza|realizan|efectua|efectuan)$/;
var PREP = /^(en|de|del|al|a|el|la|los|las|hacia|hasta|desde|por|con|sin|tipo|o|no|ni)$/;
// «llegamos al estómago», «ir a duodeno», «pasamos al colon»: es navegar, no un hallazgo (daba «Estómago en cascada»)
var LEAD = /^(y |luego |despues |ahora |(?:ya )?(?:llegamos|llego|llegando|entramos|entrando|pasamos|pasando|vamos|estamos|ingresamos|ingresando|avanzamos|avanzando|ir|seguimos|bajamos|subimos) (?:a |al |a la |en |en el |en la |hacia |por )|volviendo (a |al |a la )?|regresando (a |al |a la )?|de vuelta (a |al |en )?|retomando |nuevamente |otra vez |tambien |en |en el |en la |al |a |el |la |hacia )+/;
var LOCS = null, LOCW = null;
// síntomas o motivos de consulta dichos solos ("reflujo", "dispepsia y anemia"): son indicación, no hallazgo
var SYMPT = /^(?:(?:sintomas de |cuadro de |estudio de |por )?(?:reflujo|pirosis|regurgitacion|dispepsia|disfagia|odinofagia|anemia(?: ferropenica)?|vomitos?|nauseas|diarrea(?: cronica)?|rectorragia|melena|hematemesis|hematoquecia|dolor(?: abdominal| epigastrico)?|baja de peso|epigastralgia|constipacion|tamizaje|screening|control|sangre oculta(?: en deposiciones)?|test de sangre oculta positivo)(?: (?:y|e|,) )?)+$/;
var TRACT = { ileon: 'b', colon: 'b', recto: 'b', esofago: 'a', estomago: 'a', duodeno: 'a' };
var NEGB = /(?:^| )(?:no|sin|ni|descarta|descartan|descartad[oa]s?|ausencia)(?: (?:se|ve|ven|observa|observan|aprecia|aprecian|evidencia|evidencian|impresiona|presenta|presentan|hay|identifica|identifican|visualiza|visualizan|de|la|el|los|las|una|un|unas|unos|signos))*$/;
var CNT_W = /^(\d+|cien|doscientos|mil|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|varios|varias|multiples|numerosos|numerosas|escasos|escasas|algunos|algunas)$/;
function locsInit() {
  if (LOCS) return;
  LOCS = Object.create(null); LOCW = Object.create(null);
  RG.sections.forEach(function (s) { (s.locations || []).forEach(function (l) { LOCS[norm(l).replace(/[()]/g, '')] = 1; }); });
  'antro cuerpo fondo incisura angulo cardias bulbo sigmoides ciego ascendente transverso descendente recto ileon piloro prepilorico prepilorica fornix colon derecho izquierdo distal proximal alto medio bajo d1 d2 d3'.split(' ').forEach(function (w) { LOCS[w] = 1; });
  Object.keys(LOCS).forEach(function (l) { l.split(' ').forEach(function (w) { if (w.length > 3 && !/^(del|las|los|region|cara|pared|tercio|porcion|union)$/.test(w)) LOCW[w] = 1; }); });
}
function isLocWord(w) { locsInit(); return !!LOCW[w]; }
// "antro", "en el antro e incisura", "colon ascendente y transverso": solo sitios
var MARG = /(?:^| |, ?)(?:a (?:los )?)?\d+(?:,\d+)? ?cm (?:del|desde el) margen anal(?= |,|$)/;
function isLoc(text) {
  locsInit();
  var q = LX.fillers(LX.base(text)).replace(LEAD, ''), q1 = q.replace(MARG, ' ').replace(/ ?, ?$/, '').replace(/\s+/g, ' ').trim(); // «en sigmoides a 25 cm del margen anal, …»: la distancia es parte del sitio (v1.2.80)
  if (q1 !== q) { if (!q1) return true; q = q1; }
  if (!q) return false;
  if (/,/.test(q)) { var cs = q.split(/ ?, ?/).filter(Boolean), nl = 0; return cs.length > 1 && cs.every(function (p) { if (/^(?:en |de |del |la |el )*(?:(?:cara|pared|curvatura) (?:anterior|posterior|superior|inferior|lateral|medial|mayor|menor)|tercio (?:superior|medio|inferior|proximal|distal))$/.test(p)) return true; if (!isLoc(p)) return false; nl++; return true; }) && nl > 0; } /* «en cara anterior del cuerpo gástrico, tercio medio, úlcera de 5 mm»: el sitio se perdía y la úlcera quedaba en el esófago (v1.2.80) */
  return q.split(/ (?:y|e|o|y en|hasta)(?: el| la)? /).every(function (p) { p = p.replace(/^(el |la |colon )/, ''); return !!p && (LOCS[p] || LOCS['colon ' + p] || p.split(' ').every(function (w) { return LOCW[w] || /^(de|del|la|el|en)$/.test(w) || (/^(cara|pared|curvatura|anterior|posterior|lateral|medial|superior|inferior|mayor|menor|tercio|region)$/.test(w) && p.split(' ').some(function (z) { return LOCW[z]; })); })); }); // «cara anterior de antro» (v1.2.80)
}
// órgano por el sitio nombrado en la frase ("bulbo" → duodeno, "sigmoides" → colon)
var LOC2SEC = [[/\b(bulbo|bulbar|segunda porcion|rodilla duodenal|papila|duodenal|duodenales)\b/, 'duodeno'], [/\b(antro|antral|incisura|cardias|fondo gastrico|fornix|prepilorica|curvatura (menor|mayor)|gastrica|gastrico|gastricas|gastricos|cuerpo(?! extran)|corporal)\b/, 'estomago'],
  [/\b(ciego|cecal|ascendente|transverso|descendente|sigmoides|angulo (hepatico|esplenico)|apendicular)\b/, 'colon'], [/\b(recto|rectal|canal anal|margen anal)\b/, 'recto'], [/\b(ileon|ileal|ileocecal)\b/, 'ileon'],
  [/\b(esofago|esofagica|esofagico|union esofagogastrica|tercio (superior|medio|inferior) del esofago)\b/, 'esofago']];
var NOVERB = /^(?:(?:explor|evalu|visualiz|examin|estudi|revis|inspeccion|recorr|observ|aprecia|identific|acced|ingres|intub|alcanz|llega|avanz|franque|entra)[a-z]*|pas[ao]|pasar|ver?|ven|bien|adecuadamente|completamente)$/;
var ENSIT = /\b(?:en|del?|desde) (?:(?:el|la|los|las|colon|angulo|todo|toda) )*(?:ciego|ascendente|transverso|descendente|sigmoides|esplenico|hepatico|rectosigmoides|antro|cuerpo|fondo|incisura|cardias|bulbo|tercio \w+|esofago|estomago|piloro|duodeno|ileon|colon|recto),? (?:y|e|ni)$/;
function cutAt(s, re, back) {
  var n = norm(s), w = n.split(' '), cuts = [0], m, pos = [], acc = 0;
  w.forEach(function (x) { pos.push(acc); acc += x.length + 1; });
  re.lastIndex = 0;
  while ((m = re.exec(n))) {
    var wi = pos.indexOf(m.index + 1); if (wi <= 0) continue;
    var j = wi;
    if (back && /^polipos/.test(w[wi]) && w.slice(0, wi).indexOf('poliposis') >= 0) continue; // «poliposis con más de cien pólipos» es una sola cosa (v1.2.80)
    if (back && j > 0 && /^biopsia[,:]?$/.test(w[wi]) && /^(?:1|una)$/.test(w[j - 1])) j--; // «se toma 1 biopsia»: ese 1 no es un clip del pólipo (v1.2.80)
    else if (back && j > 0 && /s[,:]?$/.test(w[wi]) && CNT_W.test(w[j - 1])) { j--; while (j > 1 && (/^(?:a|o|y)$/.test(w[j - 1]) && CNT_W.test(w[j - 2]))) j -= 2; if (j > 1 && w[j - 1] === 'de' && /^(?:mas|menos|cerca|alrededor)$/.test(w[j - 2])) j -= 2; if (j > 0 && w[j - 1] === 'entre') j--; } // "dos pólipos", "6 biopsias" (cuenta pegada al sustantivo)
    if (back) while (j > 0 && BACK.test(w[j - 1])) j--;
    // "esofagitis grado c con hernia hiatal…": otro hallazgo mayor tras "con" empieza otra frase
    if (back && j > 1 && w[j - 1] === 'con' && MAJOR.test(w[wi]) && MAJOR.test(w.slice(0, j - 1).join(' '))) { if (cuts.indexOf(pos[j]) < 0) cuts.push(pos[j]); continue; }
    if (back && /^diverticul/.test(w[wi]) && /^(?:sangrado|hemorragia|enfermedad|colitis|origen)$/.test(w[j - 1])) continue; // «sangrado diverticular activo» es uno solo (v1.2.80)
    if (j <= 0 || PREP.test(w[j - 1].replace(/[,:]$/, '')) && !(/^a[,:]?$/.test(w[j - 1]) && j > 1 && (/[,:]$/.test(w[j - 1]) || /^(?:angeles|grado|clase|child|tipo)$/.test(w[j - 2]) || w[j - 2] === 'la' && /^esofagitis/.test(w[j - 3] || '')))) continue; /* «Los Ángeles A se toman biopsias»: esa «a» es el grado (v1.2.80) */
    if (!back && /^(?:y|e|ni)$/.test(w[j - 1]) && /^\S+(?:$|[,;] | (?:de )?\d)/.test(w.slice(wi).join(' ')) && ENSIT.test(w.slice(Math.max(0, j - 7), j).join(' '))) continue; // «sangre en sigmoides y recto»: el segundo sitio es del mismo hallazgo (v1.2.80)
    if (!back && /^(?:compromet[a-z]*|compromiso|respeta(?:ndo)?|afecta(?:ndo)?|involucra(?:ndo)?|abarca(?:ndo)?)$/.test(w[j - 1])) continue; // «compromete recto» (v1.2.80)
    if (!back && NOVERB.test(w[j - 1]) && /\b(?:no|sin|ni|imposible)\b/.test(w.slice(Math.max(0, j - 5), j).join(' '))) continue; // «no se explora duodeno»: el verbo va con su órgano (v1.2.80)
    // "no se ve úlcera", "se descarta úlcera", "sin várices": la negación va con su sustantivo (no se corta entre ambos)
    if (back && NEGB.test(w.slice(Math.max(0, j - 4), j).join(' '))) continue;
    if (cuts.indexOf(pos[j]) < 0 && pos[j] > cuts[cuts.length - 1]) cuts.push(pos[j]);
  }
  var srcW = s.replace(/\s+/g, ' '), out = [];
  cuts.sort(function (a, b) { return a - b; });
  cuts.forEach(function (c, i) { var p = srcW.slice(c, cuts[i + 1] || srcW.length).trim().replace(/\s+(y|e|con)$/i, ''); if (p) out.push(p); });
  return out;
}
// "pólipo de 6 mm… y otro de 4 mm": "otro" = el hallazgo de la frase anterior
function otros(ps) {
  var res = [], noun = '', drop = {};
  var sing = function (w) { return /iones$/.test(w) ? w.replace(/es$/, '') : /(ulas|ices)$/.test(w) ? w : w.replace(/s$/, ''); };
  ps.forEach(function (p, i) {
    var has = /qq(otro|ambos2?)qq/.test(p);
    if (!has) {
      res.push(p); var nw = prep(p).split(' ').filter(nounWord); noun = nw.length ? nw[0] : noun;
      // "dos pólipos" solo, seguido de "uno… / otro…": el encabezado no es un hallazgo aparte
      if (/^(?:se observan |hay )?(?:dos|tres|cuatro|\d) [a-z]+s$/.test(prep(p)) && /qqotroqq/.test(ps[i + 1] || '')) drop[res.length - 1] = 1;
      return;
    }
    var nn = sing(noun || '');
    res.push(p.replace(/qqotroqq/g, nn).replace(/qq(ambos2?)qq/, 'qq$1qq ' + nn));
  });
  return res.filter(function (p, k) { return !drop[k]; });
}
// sitio de cada frase: el dicho al comienzo ("colon ascendente pólipo…", "sigmoides con divertículos y pólipo…") rige
// también para lo que sigue sin sitio propio; el dicho al final va con su hallazgo, salvo que ese hallazgo ya tenga sitio y
// el siguiente no ("…pólipo… en sigmoides divertículos" → los divertículos son del sigmoides)
var LOC_TAIL = /(?:^|\s)((?:a nivel (?:del?|de la) |en |hacia )(?:el |la |los |las )?(?:colon )?([a-z]+(?: (?:hepatico|esplenico|inferior|medio|superior|terminal|alto|bajo))?)(?: (?:y|e) (?:el |la )?(?:colon )?[a-z]+)?)\s*$/;
function segLoc(seg) {
  var q = prep(seg).replace(LEAD, ''), w = q.split(' '), i = 0;
  while (i < w.length && (isLocWord(w[i]) || /^(colon|el|la|de|del|y|e|con|en)$/.test(w[i]))) i++;
  var head = i > 0 && w.slice(0, i).some(isLocWord) && w.slice(i).some(nounWord) ? w.slice(0, i).join(' ').replace(/\s(y|e|con|de|del|en)$/, '') : '';
  var nt = norm(seg).replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim(), tm = nt.match(LOC_TAIL), tail = tm && isLocWord(tm[2].split(' ')[0]) ? tm[1] : '';
  return { head: head, tail: tail, noun: w.some(nounWord), anyLoc: w.some(isLocWord) };
}
function siteBinding(ps) {
  var cur = '', L = ps.map(segLoc);
  for (var i = 0; i < ps.length; i++) {
    var a = L[i];
    if (a.head) cur = a.head;
    else if (!a.anyLoc && a.noun && cur) { ps[i] = 'en ' + cur + ', ' + ps[i]; L[i] = segLoc(ps[i]); a = L[i]; }
    else if (a.anyLoc) cur = '';
    var b = L[i + 1];
    if (a.tail && b && !b.anyLoc && b.noun && a.head && a.head.split(' ').some(isLocWord)) {
      var nt = norm(ps[i]); ps[i] = ps[i].replace(new RegExp('[\\s,]*' + a.tail.split(' ').map(function (x) { return '[^\\s]*'; }).join('\\s+') + '\\s*$'), '');
      if (norm(ps[i]) === nt) continue;
      ps[i + 1] = a.tail + ', ' + ps[i + 1]; L[i + 1] = segLoc(ps[i + 1]); cur = '';
    }
  }
  return ps;
}
var NUMB = '(?:[0-3]|cero|uno|dos|tres)', NUMT = '(?:[0-9]|cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)';
var BOST_MAS = new RegExp('\\bboston\\s*:?\\s*(?:de\\s+)?(' + NUMB + ')\\s*(?:m[aá]s|[+/–-])\\s*(' + NUMB + ')\\s*(?:m[aá]s|[+/–-])\\s*(' + NUMB + ')(?![0-9a-z])', 'gi');
// «Boston 9 (3-3-3)», «Boston: 7/9 (2+2+3)»: el total y, entre paréntesis, los tres segmentos (textos pegados, v1.2.80)
var BOST_PAR = /\bboston\s*:?\s*(?:de\s+)?\d(?:\s*\/\s*9)?(?:\s*(?:puntos?|pts?))?\s*[,=]?\s*\(\s*(?:[a-záéíóú: ]*)([0-3])\s*[-–+\/, ]\s*([0-3])\s*[-–+\/, ]\s*([0-3])\s*\)/gi;
var BOST_TOT = new RegExp('(\\bboston\\s+(?:de\\s+)?' + NUMB + '[\\s,-]*' + NUMB + '[\\s,-]*' + NUMB + ')[\\s,]*(?:=|igual(?:\\s+a)?|(?:con\\s+(?:un\\s+)?)?total(?:\\s+(?:de|es))?|suma)\\s*' + NUMT + '(?:\\s+puntos?)?(?![0-9a-z])', 'gi');
var NUMW = '(?:\\d+|' + Object.keys(LX.NUM).join('|') + ')', NUMCOMA = new RegExp('\\b(' + NUMW + ') (coma|punto) (' + NUMW + ')\\b', 'gi');
// «no se tomó test de ureasa», «no se hicieron biopsias», «sin toma de biopsias»: negaciones de ureasa y biopsias dichas de
// muchas formas → la forma que el resto entiende («test de ureasa no realizado», «sin biopsias») (Lucho, dictado)
var V_NO = '(?:no se (?:le |les )?(?:tom[oóa]|tomaron|toman|realiz[oóa]|realizaron|realizan|hizo|hicieron|hace|hacen|efectu[oóa]|efectuaron|practic[oóa]|practicaron|obtuvo|obtuvieron|obtienen|dej[oó]|dejaron|envi[oóa]|enviaron)|no (?:tomamos|tome|tomé|hicimos|hice|realizamos|realicé|realice|obtuvimos|hay|hubo|se dej[oó]|fue necesario tomar|se consider[oó] necesario tomar))';
var URE_W = '(?:(?:el |la |un |una )?(?:test|prueba|examen|clo ?test)(?: r[aá]pido)?(?: de)?(?: la)? ureasa|(?:el |la )?(?:test|prueba)(?: r[aá]pido)? para (?:h\\.? ?pylori|helicobacter)|(?:la )?ureasa|clo ?test)';
var BX_W = '(?:(?:ninguna |ningun |ningún |las |los |)?(?:biopsias?|muestras?(?: para (?:biopsia|histolog[ií]a|estudio))?))';
var NEG_TAIL = '(?: (?:en|durante) (?:este|el) (?:examen|procedimiento|estudio))?';
var RE_URE_BX = new RegExp('\\b' + V_NO + ' ' + URE_W + ' (?:ni|y tampoco|tampoco) ' + BX_W + NEG_TAIL, 'gi');
var RE_BX_URE = new RegExp('\\b' + V_NO + ' ' + BX_W + ' (?:ni|y tampoco|tampoco) ' + URE_W + NEG_TAIL, 'gi');
var RE_URE = [new RegExp('\\b' + V_NO + ' ' + URE_W + NEG_TAIL, 'gi'), new RegExp('\\bsin (?:toma de |realizar |realizaci[oó]n de )?' + URE_W, 'gi'),
  new RegExp('\\b' + URE_W + ' no (?:se )?(?:tom[oóa]|realiz[oóa]|hizo|efectu[oó]|realizad[oa]|tomad[oa])' + NEG_TAIL, 'gi')];
var RE_BX = [new RegExp('\\b' + V_NO + ' ' + BX_W + NEG_TAIL, 'gi'), new RegExp('\\bsin (?:toma de |tomar |obtenci[oó]n de )?' + BX_W + NEG_TAIL, 'gi'),
  new RegExp('\\b(?:las? )?(?:biopsias?|muestras?) no (?:se )?(?:tomadas|realizadas|fueron necesarias|tomaron|toman|toma|tom[oó]|hicieron|hacen|hace|hizo|realizaron|realizan|realiza|realiz[oó]|obtienen|obtuvieron|requiere)(?![a-záéíóúñ])' + NEG_TAIL, 'gi'),
  new RegExp('\\bno (?:se )?(?:(?:logra |pudo |puede |requiere )?biopsiar|biopsiamos|biopsiaron|biopsian|biopsia|biopsi[oó])(?![a-záéíóúñ])' + NEG_TAIL, 'gi'), /\bno (?:fue(?:ron)? )?biopsiad[oa]s?(?![a-záéíóúñ])/gi]; // «…, no se biopsia» (v1.2.80)
function negBxUre(line) {
  var U = '. test de ureasa no realizado. ', B = '. sin biopsias. ';
  line = line.replace(RE_URE_BX, U + B).replace(RE_BX_URE, B + U);
  RE_URE.forEach(function (re) { line = line.replace(re, U); });
  RE_BX.forEach(function (re) { line = line.replace(re, B); });
  return line.replace(/^\s*\.\s*/, '').replace(/\.\s*\.\s*/g, '. ').replace(/\s+\./g, '.');
}
var NEG_CUE = /\b(?:no (?:se )?(?:observan?|aprecian?|identifican?|visualizan?|evidencian?|ven?|encuentran?|describen?|presentan?|hay|existen?|muestran?)|sin|ausencia de|libre de)\b/gi, NEG_FIN = /\b(?:pero|aunque|con|salvo|excepto|destaca|se (?:observa|aprecia|identifica|evidencia|visualiza|reseca|toma)n?|presentan?|sin embargo|hay|existe)\b|\d/i;
function negLista(line) {
  return line.replace(/[^.;\n]+/g, function (f) {
    return f.replace(/^([\s\S]*?),([^,]*?\s(?:ni|o)\s[\s\S]*)$/, function (todo) {
      var ni = todo.search(/\s(?:ni|o)\s(?!sin\b|no\b)/i), m, cue = -1, fin = 0; if (ni < 0) return todo; NEG_CUE.lastIndex = 0;
      while ((m = NEG_CUE.exec(todo)) && m.index < ni) { cue = m.index; fin = m.index + m[0].length; } if (cue < 0) return todo;
      var med = todo.slice(fin, ni); if (med.indexOf(',') < 0 || NEG_FIN.test(med)) return todo; return todo.slice(0, fin) + med.replace(/\s*,\s*/g, ' ni ') + todo.slice(ni).replace(/^\so\s/i, ' ni ');
    });
  });
}
// «Esófago, estómago y duodeno normales»: cada órgano, normal
function variosNormales(line) {
  var O = '(?:es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon(?: terminal)?)';
  line = line.replace(new RegExp('(^|[.;]\\s*)((?:' + O + '\\s*,\\s*)*' + O + ')\\s+(?:y|e|ni)\\s+(' + O + ')\\s*:?\\s+no\\s+(?:fueron |han sido )?(?:evaluad|explorad|visualizad)[oa]s?(?=\\s*(?:[.;,]|$))', 'gi'), function (m, a, L, u) { return a + L.split(',').concat(u).map(function (x) { return x.trim() + ' no evaluado'; }).join('. '); }); // «estómago y duodeno no evaluados»
  return line.replace(new RegExp('(^|[.;]\\s*)((?:' + O + '\\s*,\\s*)*' + O + ')\\s+(?:y|e)\\s+(' + O + ')\\s*:?\\s+((?:de aspecto |de caracter[ií]sticas )?(?:normales|habituales|conservad[oa]s)|sin (?:lesiones|alteraciones|hallazgos))(?=\\s*(?:[.;]|$))', 'gi'), function (m, a, L, u) {
    return a + L.split(',').concat(u).map(function (x) { return x.trim() + ' normal'; }).join('. ');
  });
}
// «Resto del colon y recto normales»: el primero ya se describió, los demás van normales. «El resto del colon con…»: es el colon (v1.2.80)
var ORGL = '(?:es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon(?:\\s+terminal)?|ciego|sigmoides|canal\\s+anal|ano|marco\\s+col[oó]nico|examen|estudio|trayecto|mucosa(?:\\s+(?:col[oó]nica|g[aá]strica|esof[aá]gica|rectal|duodenal))?)';
var RE_RESTON = new RegExp('(?:\\b(?:y|e)\\s+)?\\b(?:el\\s+|la\\s+)?(?:resto|dem[aá]s)\\s+(?:del?\\s+)(?:la\\s+|las\\s+|los\\s+)?(' + ORGL + ')((?:\\s*,\\s*(?:el\\s+|la\\s+)?' + ORGL + '|\\s*,?\\s+(?:y|e)\\s+(?:el\\s+|la\\s+)?' + ORGL + ')*)\\s*[:,]?\\s+(?:es\\s+|son\\s+|se\\s+ven?\\s+)?(?:de\\s+(?:aspecto|caracter[ií]sticas|apariencia)\\s+)?(?:endosc[oó]picamente\\s+)?(?:normal(?:es)?|habitual(?:es)?|conservad[oa]s?|indemnes?|sin\\s+(?:otras\\s+|otros\\s+|mayores\\s+)?(?:lesiones|alteraciones|hallazgos|particularidades)(?:\\s+(?:patol[oó]gic[oa]s|significativ[oa]s))?)(?=\\s*(?:[.;,\\n]|$))', 'gi');
var RE_RESTO = new RegExp('\\b((?:el|la)\\s+)?resto\\s+(?:del|de\\s+la|de\\s+los|de\\s+las|de)\\s+(?=' + ORGL + '\\b(?!\\s+(?:normal|sin\\s)))', 'gi');
function restoLinea(line) {
  return line.replace(RE_RESTON, function (m, a, L) { var o = String(L || '').split(/\s*,\s*|\s+(?:y|e)\s+/).map(function (x) { return x.replace(/^(?:el|la)\s+/i, '').trim(); }).filter(Boolean); return o.length ? '. ' + o.map(function (x) { return x + ' normal'; }).join('. ') : m; }).replace(RE_RESTO, '$1');
}
// «3 pólipos: el primero en ciego de 4 mm, el segundo en transverso de 7 mm», «2 úlceras en antro, una IIa y otra III», «pólipos de 4 mm en ciego y 6 mm en transverso»: cada una, su frase (v1.2.80)
var SINGN = { polipos: 'pólipo', ulceras: 'úlcera', lesiones: 'lesión', erosiones: 'erosión', nodulos: 'nódulo', angiodisplasias: 'angiodisplasia', angiectasias: 'angiectasia', xantomas: 'xantoma', lipomas: 'lipoma' };
var RE_ENUM = /\b(?:dos|tres|cuatro|cinco|seis|[2-6])\s+(p[oó]lipos|[uú]lceras|lesiones|erosiones|n[oó]dulos|angiodisplasias|angiectasias|xantomas|lipomas)\b([^.;\n:,]{0,40}?)\s*[:,(]\s*(?:un[oa]|(?:el|la)\s+(?:primer[oa]|mayor|m[aá]s\s+grande))\s+([^.;\n]*)/i;
var SITL = '(?:colon\\s+)?(?:ciego|ascendente|transverso(?:\\s+(?:proximal|distal|medio))?|descendente|sigmoides|derecho|izquierdo)|[aá]ngulo\\s+(?:hep[aá]tico|espl[eé]nico)|rectosigmoides|recto(?:\\s+(?:distal|proximal|medio|inferior|superior|alto|bajo))?|antro|cuerpo|fondo|incisura|cardias|bulbo|segunda\\s+porci[oó]n';
var MEDL = '\\d+(?:[.,]\\d+)?\\s*(?:mm|cm)', PARL = '(?:(?:uno\\s+)?(?:de\\s+)?(' + MEDL + ')\\s+(?:en|de)\\s+(?:el\\s+|la\\s+)?(' + SITL + ')|(?:uno\\s+)?(?:en\\s+)?(?:el\\s+|la\\s+)?(' + SITL + ')\\s*(?:de\\s+|\\(|:)?\\s*(' + MEDL + ')\\)?)';
var RE_PARES = new RegExp('\\b(p[oó]lipos?|[uú]lceras?|lesiones|n[oó]dulos|angiodisplasias|angiectasias|lipomas?|xantomas?)((?:\\s+(?:s[eé]sil(?:es)?|plan[oa]s?|pediculad[oa]s?))?)\\s*:?\\s+(' + PARL + '(?:\\s*(?:,|\\by\\b|,\\s*y\\b)\\s*(?:otr[oa]\\s+)?' + PARL + ')+)([^.;\\n]*)', 'i');
var RE_TEC = /\b(?:asa\s+fr[ií]a|asa\s+caliente|asa\s+diat[eé]rmica|pinza(?:\s+(?:fr[ií]a|caliente|de\s+biopsia))?|mucosectom[ií]a|emr|esd)\b/gi;
var RE_MED1 = new RegExp(MEDL, 'i'), RE_SIT1 = new RegExp('(?:^|[^a-záéíóúñ])(?:' + SITL + ')(?![a-záéíóúñ])', 'i');
function findNounIn(s) { return prep(s).split(' ').some(function (w) { return findNoun(w); }); }
function enumera(line) {
  return line.split(/([.;]\s+|\n)/).map(function (f) {
    var ml = /^(.*?)\bp[oó]lipos\s*:\s*(\S.*)$/i.exec(f), li = ml && ml[2].split(/\s*,\s*(?:y\s+)?|\s+y\s+(?=(?:en\s+)?(?:el\s+|la\s+)?(?:\d|colon|ciego|recto|[aá]ngulo|sigmoides|ascendente|transverso|descendente))/i); if (li && li.length > 1 && li.every(function (p) { return RE_MED1.test(p) && RE_SIT1.test(p) && !/^(?:(?:el|la)\s+)?(?:primer|segund|tercer|cuart|quint|un[oa]\b|otr[oa]\b)/i.test(p); })) return ml[1] + li.map(function (p) { return 'pólipo ' + (/^\d/.test(p) ? 'de ' : /^en\b/i.test(p) ? '' : 'en ') + p; }).join('. ');
    var m = RE_ENUM.exec(f), t = m && m[3], sg = m && SINGN[norm(m[1])], pre = m ? f.slice(0, m.index).replace(/\s*se\s+(?:observan|aprecian|identifican|visualizan|evidencian)\s*$/i, ' ') : '';
    if (m && /(?:,|\by\b|\be\b)\s*(?:(?:el|la)\s+)?(?:otr[oa]|segund[oa]|menor|m[aá]s\s+peque[ñn][oa]|un[oa])\b/i.test(t)) {
      var ps = t.replace(/\)\s*$/, '').split(/\s*(?:,\s*(?:y\s+)?|\s+y\s+|\s+e\s+)(?:(?:el|la)\s+)?(?:otr[oa]|segund[oa]|tercer[oa]|cuart[oa]|quint[oa]|menor|m[aá]s\s+peque[ñn][oa]|un[oa])\s+/i), sit = m[2].trim();
      var dm = /\s*\bde\s+(\d+(?:[.,]\d+)?)\s*(?:mm|cm)?\s+y\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/i.exec(sit); if (dm && ps.length === 2 && !/\d\s*(?:mm|cm)\b/i.test(t)) { var s1 = (sit.slice(0, dm.index) + sit.slice(dm.index + dm[0].length)).trim(); return pre + [dm[1], dm[2]].map(function (z) { return sg + ' de ' + z + ' ' + dm[3] + (s1 ? ' ' + s1 : '') + ', ' + t.replace(/\)\s*$/, ''); }).join('. '); } // no se sabe cuál llevó qué: cada pólipo con su tamaño y la técnica por elegir
      return pre + ps.map(function (p) { return sg + (sit && !/\b(?:en|cara|curvatura|prepil)/i.test(p) ? ' ' + sit : '') + ' ' + p.trim(); }).join('. ');
    }
    m = RE_PARES.exec(f); if (!m) return f; var P = [], re = new RegExp(PARL, 'gi'), x; while ((x = re.exec(m[3]))) P.push([(x[1] || x[4]).trim(), (x[2] || x[3]).trim()]); if (P.length < 2) return f;
    var cola = m[m.length - 1], T = cola.match(RE_TEC) || [], uno = SINGN[norm(m[1])] || m[1], sh = m[2].replace(/([ls])es\b/i, '$1').replace(/([oa])s\b/i, '$1'); if (T.length > 1 && T.length === P.length && /respectivamente/i.test(cola)) return f.slice(0, m.index) + P.map(function (p, i) { return uno + sh + ' de ' + p[0] + ' en ' + p[1] + ', se reseca con ' + T[i]; }).join('. ');
    if (T.length > 1) return f.slice(0, m.index) + P.map(function (p) { return uno + sh + ' de ' + p[0] + ' en ' + p[1]; }).join('. ');
    return f.slice(0, m.index) + P.map(function (p) { return uno + sh + ' de ' + p[0] + ' en ' + p[1] + cola; }).join('. ');
  }).join('');
}
function soloSitio(p) { return isLoc(p) || /^\s*desde /i.test(p) && isLoc(p.replace(/^\s*desde (?:el |la )?/i, '')); }
var ORGINV = '(?:el |la |los |las )?(?:es[oó]fago|est[oó]mago|duodeno|bulbo(?: duodenal)?|segunda porci[oó]n|fondo(?: g[aá]strico)?|cuerpo(?: g[aá]strico)?|antro|incisura|p[ií]loro|[ií]leon(?: terminal)?|ciego|recto|colon)';
// «estómago y duodeno no se exploraron»: la negación vale para los dos; se lee como «no se exploraron estómago ni duodeno» (v1.2.80)
var RE_ORGINV = new RegExp('(^|[.;\\n]\\s*)(' + ORGINV + '(?:(?:, | y | e | ni )' + ORGINV + ')+) (no (?:se )?(?:fueron |lograron |pudieron )?(?:explor|evalu|visualiz|examin)[a-záéíóú]*)(?![a-záéíóúñ])', 'gi');
// «ni estómago ni duodeno fueron evaluados», «no fueron evaluados estómago ni duodeno»: lo mismo, dicho al revés
var RE_NINI = new RegExp('(^|[.;\\n,]\\s*)ni (' + ORGINV + '(?: ni ' + ORGINV + ')+) (?:fueron |se |pudieron ser |han sido |se pudieron )?(explora|evalua|visualiza|examina)(?:d[oa]s?|r|ron|n)(?![a-záéíóúñ])', 'gi'), RE_NOFUE = new RegExp('\\bno (?:fueron|han sido|pudieron ser) (explora|evalua|visualiza|examina)d[oa]s (?=' + ORGINV + '(?![a-záéíóúñ]))', 'gi');
// «COLONOSCOPIA - LLEGA A ÍLEON - SIGMOIDES: DIVERTÍCULOS»: el guion separa frases, no une hallazgos
var GUION = /[ \t]+[-–—]+[ \t]+(?=(?:(?:el |la |en )?(?:es[oó]fago|est[oó]mago|duodeno|bulbo|[ií]leon|colon|ciego|recto|ano|canal anal|[aá]ngulo|antro|cuerpo|fondo|p[ií]loro|(?:colon )?(?:ascendente|transverso|descendente|sigmoides)|biopsias?|test de ureasa|ureasa|conclusi[oó]n(?:es)?|procedimientos?)(?: [a-záéíóúñ]+){0,2}[ \t]*:|boston\b|bbps\b|(?:se )?(?:llega|progresa|avanza|intuba|introduce|observan?|aprecian?|visualiza|realiza|toman?)\b|hasta (?:el )?(?:ciego|[ií]leon)|(?:buena |mala |regular )?preparaci[oó]n\b|retro(?:visi|flexi|versi)))/gi;
function guiones(t) { return String(t || '').replace(/^([ \t]*(?:video)?(?:ileo)?(?:colonoscop[ií]a|endoscop[ií]a(?: digestiva)?(?: alta)?|eda|edb))[ \t]*[-–—]+[ \t]+(?=\S)/gim, '$1. ').replace(GUION, '. '); }
// «Pólipos:» y debajo un renglón por pólipo («1) ciego 3 mm pinza»): cada renglón es un pólipo con lo suyo (v1.2.80)
// lista escrita de corrido: «4 pólipos: 2 en transverso de 4 y 5 mm, 1 en descendente de 6 mm y 1 en recto de 8 mm, todos con asa fría» (v1.2.80)
var NUW = '(?:\\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)', NUV = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
var RE_LISN = new RegExp('(^|[.;\\n][ \\t]*)((?:se\\s+)?(?:observan|identifican|resecan|encuentran|extraen|aprecian|visualizan|evidencian)\\s+)?(' + NUW + ')\\s+p[oó]lipos((?:\\s+(?:s[eé]siles|planos|pediculados|semipediculados|peque[ñn]os|resecados|extra[ií]dos))*)\\s*[:,(]\\s*(' + NUW + '\\s+[^.;\\n]*(?:\\.\\d[^.;\\n]*)*)', 'gi');
function listaN(t) {
  var val = function (w) { w = w.toLowerCase(); return NUV[w] || +w; }, SINGU = { sésiles: 'sésil', sesiles: 'sesil', planos: 'plano', pediculados: 'pediculado', semipediculados: 'semipediculado', pequeños: 'pequeño', resecados: 'resecado', extraídos: 'extraído', extraidos: 'extraido' };
  return t.replace(RE_LISN, function (m, ini, ver, tot, adj, cu) {
    var co = '', b = cu.replace(/\)?\s*$/, '').replace(/[,)]?\s*(?:(?:todos|ambos)\s+(?:(?:fueron|son|se)\s+)?((?:(?:resecad|extra[ií]d|extirpad|resecan|extraen)\w*|con|mediante)\s[^,;]*)|((?:resecad|extra[ií]d|extirpad)[oa]s\s[^,;]*|(?:con|mediante)\s+(?:asa|pinza|t[eé]cnica)[^,;]*))$/i, function (x, p, q) { co = (p || q).trim(); return ''; });
    var P = b.split(new RegExp('\\s*,\\s*(?:y\\s+|e\\s+)?(?=' + NUW + '\\s+(?:de|en|s[eé]sil|plan|pedic|semip))|\\s+y\\s+(?=' + NUW + '\\s+(?:de|en|s[eé]sil|plan|pedic|semip)[a-z]*\\s)', 'i')), suma = 0, o = [];
    if (P.length < 2) return m;
    var ok = P.every(function (p) { var x = new RegExp('^(' + NUW + ')\\s+(.+)$', 'i').exec(p.trim()), n = x && val(x[1]); if (!n || !RE_SIT1.test(x[2])) return false; suma += n; o.push([n, x[2]]); return true; });
    if (!ok || suma !== val(tot)) return m; var tec = co ? co.replace(/^(?:con|mediante)\b/i, function (w) { return 'resecados ' + w.toLowerCase(); }).replace(/^resecan\b/i, 'resecados').replace(/^extraen\b/i, 'extraídos') : /reseca|extrae/i.test(ver || '') ? 'resecados' : '';
    return ini + o.map(function (x) { var uno = function (s) { return x[0] === 1 ? s.replace(/[a-záéíóúñ]+/gi, function (w) { return SINGU[w.toLowerCase()] || w; }) : s; }; return (x[0] === 1 ? 'Pólipo' : x[0] + ' pólipos') + uno(adj || '') + ' ' + x[1].trim() + (tec ? ', ' + uno(tec) : ''); }).join('. ');
  });
}
// «Pólipos en sigmoides (3)», «clip x2», «ligadura (5)»: un número entre paréntesis o tras «x», sin unidad, es la cantidad, no el tamaño (v1.2.80)
var CNTP = '(?:p[oó]lipos|lesiones|angiodisplasias|angiectasias|telangiectasias|[uú]lceras|erosiones|n[oó]dulos|lipomas|xantomas|divert[ií]culos)(?![a-záéíóúñ])', CNT1 = '(?:p[oó]lipo|lesi[oó]n|angiodisplasia|angiectasia|telangiectasia|[uú]lcera|erosi[oó]n|n[oó]dulo|lipoma|xantoma|divert[ií]culo)(?![a-záéíóúñ])';
var RE_CNTP = new RegExp('(^|[.;,:\\n]\\s*|(?:^|\\s)(?:y|con|hay|se\\s+(?:observan|aprecian|identifican|visualizan|resecan|evidencian|encuentran))\\s+)(' + CNTP + '[^.;,()\\d\\n]{0,60}?)\\s*(?:\\(\\s*(?:n\\s*[°=:]?\\s*|x\\s*|#\\s*)?(\\d{1,2})\\s*\\)|,\\s*(\\d{1,2})(?=\\s*(?:[,;\\n]|\\.(?!\\d)|$)))', 'gi'),
  RE_CNTN = new RegExp('((?:\\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|m[uú]ltiples|varios|varias)\\s+' + CNTP + '[^.;,()\\d\\n]{0,60}?)\\s*\\(\\s*(?:n\\s*=\\s*|x\\s*)?(\\d{1,2})\\s*\\)', 'gi'), RE_CNT1 = new RegExp('(' + CNT1 + '[^.;,()\\d\\n]{0,60}?)\\s*\\(\\s*(?:n\\s*=\\s*|x\\s*)?1\\s*\\)', 'gi');
function cuentas(t) {
  return t.replace(/\(\s*(?:n\s*=?\s*|x\s*|son\s+)?(\d{1,2})\s+(?:en\s+)?total(?:es)?\s*\)/gi, '($1)').replace(RE_CNTP, function (m, a, b, c, d) { var ot = [], rn = new RegExp('(^|[^a-záéíóúñ])(' + CNTP + ')', 'gi'), x; while ((x = rn.exec(b))) ot.push(x.index + x[1].length);
    if (ot.length > 1) { var u = ot[ot.length - 1]; return /(?:pero(?:\s+s[ií])?|sino|salvo|excepto|s[oó]lo)\s+$/i.test(b.slice(0, u)) ? a + b.slice(0, u) + (c || d) + ' ' + b.slice(u) : a + b + ' (' + (c || d) + ')'; } /* «no hay úlceras pero sí erosiones en antro (3)»: tres erosiones, no tres úlceras (v1.2.80) */
    return a + (c || d) + ' ' + (b === b.toUpperCase() ? b : b.charAt(0).toLowerCase() + b.slice(1)); })
    .replace(RE_CNTN, function (m, a, n) { var w = norm(a.split(/\s+/)[0]), k = NUV[w] || +w; return k === +n ? a : k ? m : a.replace(/^\S+/, n); }).replace(RE_CNT1, '$1')
    .replace(/\b((?:hemo|endo)?clip)s?\s*(?:\(\s*x?\s*(\d{1,2})\s*\)|[x×#]\s*(\d{1,2})(?!\d|\s*(?:mm|cm)|[.,]\d))/gi, function (m, c, a, b) { var n = +(a || b); return n + ' ' + c + (n === 1 ? '' : 's'); })
    .replace(/\b(ligaduras?(?:\s+(?:el[aá]sticas?|endosc[oó]picas?|con\s+bandas?))*|bandas?(?:\s+el[aá]sticas?)?|ligas?)\s*(?:\(\s*x?\s*(\d{1,2})\s*(?:bandas?\s*)?\)|[x×#]\s*(\d{1,2})(?!\d|\s*(?:mm|cm)|[.,]\d))/gi, function (m, w, a, b) { var n = +(a || b), u = n + (n === 1 ? ' banda' : ' bandas'); return /^ligadura/i.test(w) ? w.replace(/\s+con\s+bandas?/i, '') + ' con ' + u : u; });
}
// «divertículos de sigmoides a ascendente»: todos los segmentos del tramo, no solo los extremos (v1.2.80)
var TRAMO = ['ciego', 'ascendente', 'transverso', 'descendente', 'sigmoides', 'recto'], RE_TRAMO = /\b((?:divert[ií]culos|diverticulosis|enfermedad\s+diverticular|angiodisplasias|angiectasias|p[oó]lipos)(?![a-záéíóúñ])(?:\s+(?!desde\b|de\b|en\b)[a-záéíóúñ]+){0,4}?)\s*,?\s+(?:de|desde)\s+(?:el\s+)?(?:colon\s+)?(ciego|ascendente|transverso|descendente|sigmoides|recto)\s+(?:a|al|hasta)\s+(?:el\s+)?(?:colon\s+)?(ciego|ascendente|transverso|descendente|sigmoides|recto)(?![a-záéíóúñ])/gi;
function tramos(t) { return t.replace(RE_TRAMO, function (m, a, x, y) { var i = TRAMO.indexOf(x.toLowerCase()), j = TRAMO.indexOf(y.toLowerCase()), L = TRAMO.slice(Math.min(i, j), Math.max(i, j) + 1); if (i > j) L.reverse(); return L.length < 2 ? m : a + ' en ' + L.join(', ').replace(/, ([^,]*)$/, ' y $1'); }); }
function reescribe(t) {
  return listaN(tramos(cuentas(t))).replace(/\b(restos hem[aá]ticos|sangre(?: fresca| roja| oscura| digerida)*|co[aá]gulos) (escas[oa]s?|abundantes?|moderad[oa]s?)(?![a-záéíóúñ])/gi, '$2 $1') /* «restos hemáticos escasos» (v1.2.80) */.replace(/(^|[^a-záéíóúñ])(no\s+)?se\s+biopsian(?![a-záéíóúñ])(\s+(?:amb[oa]s|l[oa]s|tod[oa]s|sus)(?![a-záéíóúñ]))?/gi, function (m, a, no, q) { return no ? m : a + 'se toman biopsias' + (q ? ' de' + q : ''); }) /* «se biopsian» daba el protocolo de Sydney (v1.2.80) */
    .replace(/([^.;\n]*?),\s*hasta\s+(?:el\s+)?(ciego|[ií]leon(?:\s+terminal)?)(?=\s*(?:[.,;\n]|$))/gi, function (m, a, s) { return /colitis|proctitis|crohn|desde|extens|extiend|comprom|eritem|inflam|sangre|hem[aá]tic|melen|llega|avanza|progresa|explor|intub|examen/i.test(a) || !/divert|p[oó]lip|angio|angie|lesi|[uú]lcer|erosi|lipoma/i.test(a) ? m : a + '. Hasta ' + s; }) /* «divertículos en sigmoides, hasta ciego»: hasta dónde llegó el equipo (v1.2.80) */
    .replace(/\b(v)([aá])rices f[uú]ndicas(?=[^.;\n]{0,12}\b(?:GOV ?2|IGV ?1))/gi, '$1$2rices gástricas').replace(/\b(v)([aá])rices (?=f[uú]ndicas|subcardiales)/gi, '$1$2rices gástricas ').replace(/\bhemorroides mixtas((?:,? (?:de )?(?:grado|goligher|tipo) (?:i{1,3}v?|iv|[1-4]))?)/gi, function (m, g) { return (m.charAt(0) === 'H' ? 'H' : 'h') + 'emorroides internas' + g + ' y hemorroides externas'; }).replace(/\bnecrosis esof[aá]gica(?: aguda)?\s*(?:,|\(|\bo\b|[-–/])\s*(?:s[ií]ndrome de )?(?=es[oó]fago negro\b)/gi, function (m) { return m.charAt(0) === 'N' ? 'QQE' : ''; }).replace(/QQEes[oó]fago/g, 'Esófago').replace(/QQE/g, '')
    .replace(/((?:v[aá]rices (?:g[aá]stricas|f[uú]ndicas|subcardiales)|\bGOV ?[12]|\bIGV ?[12])[^\n]*?)[.;,]\s*(?:se realiza (?:la )?)?ligadura (?:el[aá]stica |endosc[oó]pica )*de (?:las )?v[aá]rices esof[aá]gicas/gi, function (m, a) { return /esof[aá]gic/i.test(a) ? m : a + '. Várices esofágicas con ligadura'; })
    .replace(/(\banastomosis[^.;\n]{0,45}?),?\s+con (?:una )?(?=[uú]lcera (?:marginal|anastom[oó]tica))/gi, '$1. Se observa ')
    .replace(/([uú]lcera)( [^.;\n]*?)?,? (?:compatible con|concordante con|sugerente de|sugestiva de|que impresiona) (?:una )?[uú]lcera ((?:rectal )?solitaria(?: (?:del recto|rectal))?|p[eé]ptica|marginal|anastom[oó]tica|isqu[eé]mica|estercor[aá]cea)(?![a-záéíóúñ])/gi, function (m, a, b, c) { return a + ' ' + c + (b || ''); }) /* «úlcera de 2 cm, bordes planos, compatible con úlcera rectal solitaria» es una sola (v1.2.80) */
    .replace(/,? con biopsias (?=(?:seg[uú]n|(?:con |del? |por )?(?:el )?protocolo|por)[^.;,\n]{0,15}seattle)/gi, ', biopsias ').replace(/\ba los ((?:\d+(?:[.,]\d+)?|[a-záéíóú]+(?: y [a-záéíóú]+)?) ?(?:cms?|cent[ií]metros?) (?:del|desde el) (?:margen|borde) anal)/gi, 'a $1').replace(/\b(boca anastom[oó]tica|neoboca)(?: gastroyeyunal)? con (?:una )?([uú]lcera(?: (?:marginal|superficial|profunda))?(?: de \d+(?:[.,]\d+)? ?(?:mm|cm))?)(?! (?:en|de) (?:la )?(?:boca|anast|neob|asa|mu))/gi, '$2 en $1').replace(/\b(boca anastom[oó]tica|neoboca)( con [^.;\n]{3,40}? y )([uú]lceras?(?: de \d+(?:[.,]\d+)? ?(?:mm|cm))?)(?! (?:en|de) (?:la )?(?:boca|anast|neob|asa|mu))/gi, '$1$2$3 en $1') /* «boca anastomótica con eritema y úlcera de 6 mm»: la úlcera es de la boca (v1.2.80) */
    .replace(/((?:heterotop[ií]a|ectopia) (?:de mucosa )?g[aá]strica(?: de \d+ ?mm)?) (en (?:el )?tercio (?:superior|proximal|medio))(?! del? es[oó]f)/gi, '$1 $2 del esófago');
}
function listaPol(t) {
  return reescribe(String(t || '')).replace(/(^|[\n.;][ \t]*)((?:se\s+(?:observan|identifican|resecan|encuentran)\s+)?(?:(?:\d+|dos|tres|cuatro|cinco|seis)\s+)?p[oó]lipos)[ \t]*:[ \t]*\n((?:[^\n]*(?:\n|$))+)/gi, function (m, a, h, L) {
    var R = L.split('\n'), k = 0, uno = function (l) { return l.replace(/^[ \t]*(?:[-•*·–]|#?\d{1,2}[ \t]*[.)°º:-]+)?[ \t]*(?:(?:el\s+)?(?:primero|segundo|tercero|cuarto|quinto|uno|otro)\s*[:,]?\s+)?/i, ''); }; while (k < R.length && RE_MED1.test(R[k]) && RE_SIT1.test(R[k]) && !/^[ \t]*(?:[-•*·]|\d{1,2}[.)])?[ \t]*(?:p[oó]lipo|[A-Za-zÁÉÍÓÚÑáéíóúñ ]{3,30}:)/i.test(R[k])) k++; if (!k) return m;
    return a + R.slice(0, k).map(function (l) { l = uno(l); return 'Pólipo ' + (/^\d/.test(l) ? 'de ' : /^en\b/i.test(l) ? '' : 'en ') + l.replace(/[ \t.]*$/, '') + '.'; }).join('\n') + (k < R.length ? '\n' + R.slice(k).join('\n') : '');
  });
}
// «Bx antro #4», «biopsias de antro x2 y cuerpo (3)»: el número es la cantidad de muestras (v1.2.80)
function bxNum(t) {
  t = String(t || '').replace(RE_SEPB, '$1$2. Biopsias de $3').replace(/(\b(?:\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(?:biopsias|muestras)\s+(?:de|en)\s+(?:el\s+|la\s+)?(?:duodeno|bulbo|segunda\s+porci[oó]n|d2|es[oó]fago)[^.;\n]*?),?\s+(?:y|e|m[aá]s)\s+(?=(?:(?:\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+)?(?:biopsias\s+|muestras\s+)?(?:(?:de|en)\s+(?:el\s+)?est[oó]mago\s+)?(?:seg[uú]n|con|por)?\s*(?:el\s+)?(?:protocolo\s+)?(?:de\s+)?sydney)/gi, '$1. Biopsias '); // «6 biopsias de duodeno… y 5 de estómago según Sydney»: el duodeno es otro frasco (v1.2.80)
  t = t.replace(RE_BXORG, '$1. ');
  return sepBx(t.replace(/[^.;\n]*\b(?:biopsias?|bx)\b[^;\n]*/gi, function (f) {
    return f.replace(/\bbx\b\.?(?=\s*[:a-záéíóúñ\d#(])/gi, 'biopsias').replace(/(\bbiopsias?\b)([^.]*)/gi, function (m, b, r) { return b + r.replace(/([,;]|\by)\s+un[oa]\s+(?=(?:de|en)\s)/gi, '$1 1 muestra ').replace(/\s+por\s+(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce)(?![\da-záéíóúñ])(?!\s*(?:\d|mm|cm|frascos?|watts?|w|minutos?|horas?|d[ií]as?|veces)(?![a-z])|[.,]\d)(?:\s+(?:muestras?|fragmentos?|biopsias?))?/gi, function (z, n) { return ' ' + ({ un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12 }[n.toLowerCase()] || n) + (/^(?:1|un[oa]?)$/i.test(n) ? ' muestra' : ' muestras'); }).replace(/\s*(?:\bx\s*|#\s*|\(\s*(?:x\s*|#\s*)?)(\d{1,2})(?![\da-záéíóúñ])(?!\s*(?:mm|cm)\b|[.,]\d)(?:\s*(?:muestras?|biopsias?|fragmentos?)(?![a-záéíóúñ]))?(?:\s*\))?/gi, ' $1 muestras').replace(/^(\s*:?\s*)(?=(?:es[oó]fago|est[oó]mago|duodeno|bulbo|segunda\s+porci[oó]n|d\s?2|antro|cuerpo|fondo|incisura|cardias|[ií]leon|recto|rectosigmoides|canal\s+anal|[aá]ngulo|colon|ciego|sigmoides|ascendente|transverso|descendente)(?![a-záéíóúñ]))/i, ' de ').replace(/\b(colon (?:derecho|izquierdo)|[ií]leon(?: terminal)?|recto|ciego|sigmoides|ascendente|transverso|descendente|antro|cuerpo|fondo|bulbo|incisura|segunda porci[oó]n|d2)\s+(\d{1,2})(?=\s*(?:[,;]|y\b|$))/gi, '$1 $2 muestras').replace(/\bcolon (derecho|izquierdo)( \d{1,2} muestras)?(?:,? (?:y|e)|,) (?:de )?(?:el )?colon (derecho|izquierdo)(?![a-záéíóúñ])/gi, 'colon $1$2 e $3'); });
  }));
}
// «biopsias de colon izquierdo x2, recto x4 y colon derecho x5»: colon, recto y esófago son también títulos de sección; cada sitio va en su frase para que ninguno se pierda (v1.2.80)
var BXS1 = '(?:(?:el|la)\\s+)?(?:' + SITL + '|colon(?:\\s+(?:' + SITL + '))?|es[oó]fago\\s+(?:proximal|superior|medio|distal|inferior)|es[oó]fago|est[oó]mago|duodeno|[ií]leon(?:\\s+terminal)?|canal\\s+anal)\\s+\\d{1,2}\\s+muestras?';
var RE_BXS = new RegExp('\\b(biopsias?)\\s+((?:de|en)\\s+' + BXS1 + '(?:\\s*(?:,\\s*(?:(?:y|e)\\s+)?|\\s(?:y|e)\\s+)(?:(?:de|en)\\s+)?' + BXS1 + ')+)(?=\\s*(?:[.;\\n]|$))', 'gi');
function sepBx(t) {
  return t.replace(/(\bes[oó]fago\s+(?:proximal|superior|medio|distal|inferior)(?:\s+\d{1,2}\s+muestras?)?\s*(?:,\s*(?:(?:y|e)\s+)?|\s(?:y|e)\s+))(?:de\s+)?(?=(?:proximal|superior|medio|distal|inferior)\s+\d{1,2}\s+muestras?)/gi, '$1esófago ').replace(/(\bes[oó]fago\s+(?:proximal|superior|medio|distal|inferior)(?:\s+\d{1,2}\s+muestras?)?\s*(?:,\s*(?:(?:y|e)\s+)?|\s(?:y|e)\s+))(?:de\s+)?(?=(?:proximal|superior|medio|distal|inferior)\s+\d{1,2}\s+muestras?)/gi, '$1esófago ').replace(RE_BXS, function (m, b, r) {
    var P = r.split(/\s*,\s*(?:(?:y|e)\s+)?|\s+(?:y|e)\s+/i); if (!P.some(function (p) { return /(?:^|\s)(?:colon|recto|es[oó]fago|est[oó]mago|duodeno|canal|[ií]leon)(?![a-záéíóú])/i.test(p); })) return m;
    return P.map(function (p) { return b + ' de ' + p.replace(/^(?:(?:de|en)\s+)?(?:(?:el|la)\s+)?/i, '').replace(/^(?=(?:derecho|izquierdo)\b)/i, 'colon '); }).join('. ');
  });
}
// «Segunda úlcera en cara posterior»: es otra úlcera, no la segunda porción; «erosiones en bulbo, segunda porción normal»: lo normal es de ese sitio (v1.2.80)
var LESW = '(?:[uú]lceras?|lesi[oó]n|p[oó]lipo|erosi[oó]n|n[oó]dulo|estenosis|anillo|angi(?:odisplasia|ectasia)|xantoma|lipoma|v[aá]rice)(?![a-záéíóúñ])';
var RE_ORDL = new RegExp('(^|[^a-záéíóúñ])(?:(?:una|un|otra|otro)\\s+)?(?:primer|primera|segund[oa]|tercer|tercera|cuart[oa]|quint[oa])\\s+(?=' + LESW + ')', 'gi');
var RE_SITN = new RegExp(',\\s*(?=(?:el\\s+|la\\s+)?(?:' + SITL + ')(?:\\s+(?:y|e)\\s+(?:el\\s+|la\\s+)?(?:' + SITL + '))?\\s+(?:de\\s+aspecto\\s+)?(?:normal(?:es)?|sin\\s+(?:lesiones|alteraciones))\\s*(?:[.,;\\n]|$))', 'gi');
// «colonoscopia control colitis ulcerosa mucosa normal…», «control úlcera gástrica estómago normal»: por qué se hace el examen, no lo que se ve (v1.2.80)
var MOTX = '(?:colitis(?:\\s+(?:ulcerosa|isqu[eé]mica|microsc[oó]pica))?|cuci|rcu|enfermedad\\s+de\\s+crohn|crohn|eii|[uú]lceras?(?:\\s+(?:g[aá]stricas?|duodenal(?:es)?|p[eé]pticas?|esof[aá]gicas?|bulbar(?:es)?))?|v[aá]rices(?:\\s+(?:esof[aá]gicas|g[aá]stricas|esofagog[aá]stricas))?|(?:esofagitis|gastritis|gastropat[ií]a|proctitis|duodenitis|ile[ií]tis)(?:\\s+(?:erosiva|cr[oó]nica|atr[oó]fica|act[ií]nica|p[eé]ptica|eosinof[ií]lica|r[aá]dica))?|(?:es[oó]fago\\s+de\\s+)?barrett|metaplasia(?:\\s+intestinal)?|atrofia(?:\\s+g[aá]strica)?|(?:p[oó]lipos?|adenomas?)(?:\\s+(?:col[oó]nicos?|de\\s+colon|g[aá]stricos?|previos?|resecados?))?|polipectom[ií]a|mucosectom[ií]a|displasia|(?:c[aá]ncer|ca)(?:\\s+(?:de\\s+(?:colon|recto|est[oó]mago)|colorrectal|g[aá]strico|rectal))?|gastrectom[ií]a|hemicolectom[ií]a|acalasia|linfoma|estenosis(?:\\s+(?:esof[aá]gica|p[eé]ptica|pil[oó]rica))?)(?![a-záéíóúñ])';
var RE_MOTIVO = new RegExp('^(\\s*(?:(?:(?:video)?(?:ileo)?(?:colonoscop[ií]a|endoscop[ií]a(?:\\s+digestiva)?(?:\\s+alta)?|gastroscop[ií]a)|eda|edb|vcc)\\s+(?:de\\s+|por\\s+|para\\s+)*)?(?:control|seguimiento|vigilancia|pesquisa|sospecha|estudio|descartar)\\s+(?:endosc[oó]pico\\s+)?(?:(?:del?|la|por|post|un|una)\\s+)*' + MOTX + '(?:\\s+(?:y|e|m[aá]s)\\s+' + MOTX + ')?)(?=\\s*(?:[.,;]|$)|\\s+(?:mucosa|hasta|se|es[oó]fago|est[oó]mago|duodeno|colon|recto|ciego|normal|sin|no|boston|preparaci[oó]n|[ií]leon|examen|hoy|actualmente)(?![a-záéíóúñ]))\\s*[.,;]?', 'gim');
// «mucosa normal hasta el ciego» son dos datos; «estómago normal sin úlcera» también; «se pasa a estómago, que es normal» es «estómago normal»;
// el prolapso ya va dicho en el grado de Goligher (v1.2.80)
var RE_MUCH = /\b(mucosa\s+(?:col[oó]nica\s+)?(?:de\s+aspecto\s+)?normal)\s+(hasta\s+(?:el\s+)?(?:ciego|[ií]leon(?:\s+terminal)?))(?![a-záéíóúñ])/gi,
  RE_NSIN = new RegExp('((?:^|[.;,\\n])\\s*(?:el\\s+|la\\s+)?(?:es[oó]fago|est[oó]mago|p[ií]loro|duodeno|colon|[ií]leon|mucosa|' + SITL + ')\\s+(?:de\\s+aspecto\\s+)?normal(?:es)?)\\s*,?\\s+(?=sin\\s+(?!lesion|alterac|hallazg|particul))', 'gi'),
  RE_PASA = /\s*,?\s*(?:\by\s+)?(?:(?:luego|despu[eé]s|posteriormente|finalmente)\s+)?\bse\s+(?:logra\s+)?(?:pasa[rn]?|avanza[rn]?|acced[ea]r?|progresa[rn]?|ingresa[rn]?|entra[rn]?|llega[rn]?)\s+(?:a|al|hasta|hacia)\s+(?:el\s+|la\s+)?(est[oó]mago|duodeno|bulbo|segunda\s+porci[oó]n)\s*,?\s+(?:(?:que|el\s+cual|la\s+cual)\s+)?(?:(?:es|est[aá]|se\s+(?:ve|observa|aprecia))\s+)?(?:de\s+aspecto\s+)?(normal|sin\s+lesiones|sin\s+alteraciones)(?![a-záéíóúñ])/gi,
  RE_PLIE = /,\s*(?:y\s+|con\s+)?(?=(?:(?:el\s+)?(?:fin|t[eé]rmino|inicio|l[ií]mite|tope)\s+de\s+)?(?:los\s+)?pliegues(?:\s+g[aá]stricos)?\s+(?:a|en|hasta)\s+(?:los\s+)?\d{2}\b)/gi,
  RE_PROL = /(\bhemorroides\b[^.;\n]*?\b(?:II|III|IV|2|3|4)\b[^.;\n,]*),?\s+(?:con\s+|y\s+)?prolapso(?=\s*(?:[.,;\n]|$))/gi;
function previa(t) { return previa0(String(t || '').replace(RE_PASA, '. $1 $2').replace(RE_MUCH, '$2. $1').replace(RE_PLIE, '. ').replace(RE_PROL, '$1')).replace(RE_NSIN, '$1. '); }
function previa0(t) { return String(t || '').replace(RE_MOTIVO, function (m, a) { return 'qqmotivoqq ' + a.trim() + '. '; }).replace(RE_ORDL, '$1').replace(RE_SITN, '. ').replace(RE_SITNS, function (m, w, off, todo) { var p = todo.slice(0, off + w.length).split(/[.;\n]/).pop(); return /^(?:y|e|o|u|en|del?|el|la|los|las|ni|al?|con|sin|hasta|desde|hacia|por|colon|resto|dem[aá]s|cara|pared)$/i.test(w) || !RE_SIT1.test(p) && !/\b(?:antral|corporal|bulbar|cecal|rectal|sigmoidea|duodenal|pangastritis|bulbitis|proctitis|distal|proximal|\d ?mm|\d ?cm|mil[ií]metros)(?![a-záéíóúñ])/i.test(p) || !findNounIn(p) ? m : w + '. '; }); }
// «erosiones en antro cuerpo normal», dictado sin pausa: lo normal es el sitio de al lado (v1.2.80)
var RE_SITNS = new RegExp('([^\\s,.;:]+)\\s+(?=(?:el\\s+|la\\s+)?(?:' + SITL + ')(?:\\s+(?:y|e)\\s+(?:el\\s+|la\\s+)?(?:' + SITL + '))?\\s+(?:de\\s+aspecto\\s+)?(?:normal(?:es)?|sin\\s+(?:lesiones|alteraciones))\\s*(?:[.,;\\n]|$))', 'gi');
// «biopsias de antro, cuerpo y duodeno»: todos los sitios van al mismo frasco (se perdía el último, v1.2.80)
var SITB = '(?:(?:del?|la|el|los|las)\\s+)*(?:es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon|ciego|antro|cuerpo|fondo|incisura|cardias|bulbo|p[ií]loro|sigmoides|ascendente|transverso|descendente|derecho|izquierdo|proximal|distal|medio|inferior|superior|tercio|[aá]ngulo|segunda\\s+porci[oó]n|canal\\s+anal|d ?2)(?:\\s+(?:g[aá]strico|duodenal|angularis|terminal|proximal|distal|medio|inferior|superior|derecho|izquierdo|ascendente|transverso|descendente|sigmoides|hep[aá]tico|espl[eé]nico|(?:del?\\s+)?(?:es[oó]fago|recto|colon|duodeno)))*';
// «biopsias de íleon y colon por separado»: dos frascos. «se toman biopsias estómago normal», sin pausa: lo normal es otra frase, no el sitio (v1.2.80)
var RE_SEPB = new RegExp('(\\bbiopsias?\\s+(?:de|en)\\s+)(' + SITB + ')\\s+(?:y|e)\\s+(?:(?:de|en)\\s+)?(' + SITB + ')\\s*,?\\s+(?:por\\s+separado|en\\s+(?:dos\\s+)?frascos?\\s+(?:separados?|distintos?|aparte|diferentes?))', 'gi');
var RE_BXORG = new RegExp('(\\b(?:biopsias?|bx)(?:\\s+(?:por|x)\\s*[a-z0-9]+|\\s+\\d+\\s+muestras?)?)\\s*(,|\\s)\\s*(?=(?:el\\s+|la\\s+)?(?:es[oó]fago|est[oó]mago|duodeno|colon|' + SITL + ')(?:\\s+(?:y|e)\\s+(?:el\\s+|la\\s+)?(?:es[oó]fago|est[oó]mago|duodeno|colon|' + SITL + '))?\\s+(?:(?:de\\s+)?aspecto\\s+)?(?:normal(?:es)?|sin\\s+(?:lesiones|alteraciones))(?![a-záéíóúñ]))', 'gi');
var RE_BXL = new RegExp('^(\\s*(?:se\\s+(?:toman?|tomaron|realizan?|obtienen?)\\s+|toma\\s+de\\s+|tomamos\\s+|tomo\\s+)?(?:\\d+\\s+)?biopsias?\\s+(?:en|de)\\s+)(' + SITB + '(?:\\s*,\\s*' + SITB + ')*\\s*,?\\s+(?:y|e)\\s+' + SITB + ')\\s*$', 'i');
function listaSit(s) {
  var org = '', L = String(s).split(/\s*,\s*(?:(?:y|e)\s+)?|\s+(?:y|e)\s+/i).map(function (p) {
    p = p.trim().replace(/^(?:(?:del?|la|el|los|las)\s+)+/i, ''); var n = norm(p);
    if (/^(?:proximal|distal|medio|inferior|superior)$/.test(n) && org) return org + ' ' + p; if (/^(?:derecho|izquierdo|ascendente|transverso|descendente)$/.test(n)) return 'colon ' + p;
    var o = /^(esofago|recto|duodeno|colon|transverso|sigmoides)\b/.exec(n); org = o ? p.split(/\s+/)[0].toLowerCase() : ''; return p; }).filter(Boolean);
  return cap(L.join(', ').replace(/, ([^,]*)$/, function (m, u) { return (/^(?:i|hi)(?!e)/.test(norm(u)) ? ' e ' : ' y ') + u; }));
}
var NORMSEG = /(?:^|\s)(?:normal(?:es)?|sin (?:lesiones|alteraciones|hallazgos)|conservad[oa]s?|indemnes?)[ .]*$/, LIGA = /^(?:se )?(?:realiza|efectua|hace|procede a|colocan?|instalan?|ponen?|ligan?|ligaron|ligadura|bandas?)\b/;
// «Várices F1. Estómago normal. Se realiza ligadura con 4 bandas»: el tratamiento es de las várices, no de lo último que se nombró (v1.2.80)
function ancla(out, p) {
  var n = norm(p), k = out.length - 1; if (k < 0 || /^qq/.test(out[k])) return -1; var tr = LINE_CONT.test(n) || TRAT0.test(n), lig = LIGA.test(n) && /\b(?:ligadura|bandas?|ligan?|ligaron)\b/.test(n) && !/varic|hemorroid|dieulafoy|previ|cicatri|escara/.test(n);
  if (!tr && !lig || findNounIn(p.replace(/ligaduras?|bandas?/gi, ' '))) return -1; if (!NORMSEG.test(norm(out[k])) && !(lig && !findNounIn(out[k]))) return -1;
  for (; k >= 0; k--) { if (/^qq/.test(out[k])) continue; var o = norm(out[k]); if (NORMSEG.test(o) && !/\d ?(?:mm|cm)\b/.test(o)) continue; if (lig ? /varic|hemorroid|dieulafoy/.test(o) && !/\b(?:no|sin) (?:se )?(?:[a-z]+ )?(?:varic|hemorroid)/.test(o) : findNounIn(out[k])) return k; if (!lig) break; }
  return -2;
}
// «En colon transverso lesión de 20 mm, se toman 4 biopsias»: la segunda parte llega como «en colon transverso, se toman 4 biopsias» (v1.2.80)
var RE_ENBX = /^en\s+(?:el\s+|la\s+)?([^,;.:]{3,40})[,\s]*,\s*(?:y\s+)?((?:(?:se\s+)?(?:toman?|tomaron|tom[oó]|realizan?|obtienen?)|(?:con\s+)?toma\s+de)\s+(?:\S+\s+)?biopsias?|se\s+biopsian?)$/i;
function splitSegments(raw) {
  raw = previa(bxNum(listaPol(guiones(raw)))).replace(/\b((?:lleg|avanz|progres|alcanz)[a-záéíóú]*(?:\s+(?:hasta|a|al|el))*)\s+ciego\s+(?:e|y)\s+(?:el\s+)?[ií]leon(?:\s+(?:terminal|distal))?(?=\s*(?:[.,;\n]|$))/gi, '$1 íleon terminal');
  raw = String(raw || '').replace(RE_NINI, function (m, a, o, v) { return a + 'No se ' + v.toLowerCase() + 'ron ' + o; }).replace(RE_NOFUE, function (m, v) { return 'no se ' + v.toLowerCase() + 'ron '; }).replace(RE_ORGINV, function (m, a, o, v) { return a + cap(v.toLowerCase().replace(/no fueron ([a-záéíóú]+?)[ai]d[oa]s$/, function (z, r) { return 'no se ' + r + 'aron'; })) + ' ' + o.charAt(0).toLowerCase() + o.slice(1).replace(/ (?:y|e) (?=[^,]*$)/, ' ni '); });
  DILU = (/\b1\s*[:\/]\s*(10|20|100)[. ]?(?:000|mil)\b/i.exec(raw) || ['', ''])[1];
  // cada línea (cada pausa del reconocedor) va por separado; puntuación por voz ("punto", "coma") con el convertidor de los campos de texto
  var out = [];
  String(raw || '').split(/\n+/).forEach(function (line) {
    // Boston por segmento ("colon derecho dos, colon transverso tres…"): una sola expresión, no tres secciones
    line = line.replace(/\b(?:boston\s+(?:de\s+)?)?(?:colon\s+)?derecho\s+(\S+)\s+(?:colon\s+)?transverso\s+(\S+)\s+(?:colon\s+)?izquierdo\s+(\S+)/gi, 'boston $1 $2 $3');
    // "tres coma cinco centímetros": la coma entre números es decimal, no puntuación
    line = enumera(restoLinea(line)).replace(/\b(se\s+)?(intub\w+|explor\w+|visualiz\w+|(?:lleg|avanz|progres)\w+\s+(?:a|hasta)|alcanz\w+|hasta)\s+(?:el\s+)?([ií]leon(?:\s+(?:terminal|distal))?)\s*,\s*(?=(?:de aspecto |de caracter[ií]sticas )?(?:normal|sin\s))/gi, '$1$2 el $3. $3 ').replace(/\b(intub\w+|explor\w+)\s+(?=[ií]leon)/gi, '$1 el '); // «se intuba íleon terminal, normal» (v1.2.80)
    line = line.replace(/(\d),(\d)/g, '$1qdecq$2'); // «1,5 cm»: decimal escrito, no pausa
    line = negBxUre(line); line = variosNormales(negLista(line)).replace(/\b(adrenalina(?:\s+(?:al|en|diluida|en diluci[oó]n))*)\s+1\s*[:\/]\s*\d{1,3}(?:[. ]?000)\b/gi, '$1');
    // «Boston 2 más 2 más 3 igual 7», «Boston 2 2 3 total 7»: el total sobra (se calcula)
    line = line.replace(BOST_PAR, function (m, a, b, c) { var t = /\d/.exec(m); return +t[0] === +a + +b + +c ? 'boston ' + a + ' ' + b + ' ' + c : 'boston'; }).replace(BOST_MAS, 'boston $1 $2 $3').replace(BOST_TOT, '$1');
    // «tres pólipos de 3, 4 y 5 mm»: el rango de tamaños
    line = line.replace(/\b(\d+)(?:\s*mm)?(?:,\s*|\s+)(\d+)(?:\s*mm)?\s+y\s+(?:de\s+)?(\d+)(?=\s*(?:mm|mil[ií]metros)\b)/gi, function (m, a, b, c) { var L = [+a, +b, +c]; return Math.min.apply(null, L) + ' a ' + Math.max.apply(null, L); });
    // «…, ambos resecados con asa fría» al final de la misma frase vale para los dos
    line = line.replace(/\b(se\s+(?:resecan|extraen|extirpan|tratan))\s+(ambos|ambas|tod[oa]s)\s+(?=con\b|mediante\b)/gi, '$2 $1 '); /* «se resecan ambos con asa fría» */
    line = line.replace(/,?\s+(?:y\s+)?(ambos|ambas|los dos|las dos|tod[oa]s(?!\s+(?:l[oa]s|ell[oa]s)\b))\s+(?=(?:se\s+)?(?:resecad|reseca|extirpa|extra[ií]d|tratad)|con\s+(?:asa|pinza|clip|t[eé]cnica|emr|mucosect|arg[oó]n))/gi, '. $1 ');
    line = line.replace(/\bentre\s+(\d+|[a-záéíóú]+)\s+y\s+(\d+|[a-záéíóú]+)\s+(?=(?:p[oó]lipos|lesiones|erosiones|[uú]lceras|n[oó]dulos|divert[ií]culos)(?![a-záéíóúñ]))/gi, '$1 a $2 '); // «entre 10 y 20 pólipos»
    line = line.replace(NUMCOMA, function (m, a, sep, b) { return a + ' ' + (/^coma$/i.test(sep) ? 'qqcomaqq' : 'qqpuntoqq') + ' ' + b; });
    var t = UI.dictado && UI.dictado.punct ? UI.dictado.punct(line, true) : line;
    t = t.replace(/qqcomaqq/gi, 'coma').replace(/qqpuntoqq/gi, 'punto');
    t.split(/[.;\n]+/).forEach(function (seg, segN) {
      var s = seg.trim(); if (!s) return;
      // "y otro de 4 mm en sigmoides": "otro" repite el hallazgo anterior (pólipo)
      s = s.replace(/(^|\s)(?:y |e )?(otr[oa]s?)(?= (?:de|en|mas|similar|igual|\d))/gi, function (m0, a, o) { return a + 'qqotroqq'; });
      // "dos pólipos / uno en ascendente… / otro en sigmoides…": "uno" es el primero del grupo
      if (segN === 0) s = s.replace(/^(?:(?:el|la) primer[oa]|un[oa])(?= (?:de|en|\d))/i, 'qqotroqq');
      // "ambos con asa fría", "los dos resecados…": vale para todos los del grupo anterior
      if (/^(?:el|la|los|las)\s+(?:dos\s+|tres\s+)?(?:primer[oa]s?|segund[oa]|tercer[oa]|cuart[oa]|[uú]ltim[oa]s?|otr[oa]s|restantes)\b/i.test(s) && !/^(?:el|la)\s+(?:segund|tercer)[oa]\s+(?:porci|gen)/i.test(s) && /\b(?:resec|extirp|extra[ií]|asa|pinza|clip|recuper|trat)/i.test(s) && !findNounIn(s)) { out.push('qqordenqq ' + s); return; } // «los dos primeros con asa fría y el tercero con pinza»: se pregunta, no se le pone a cualquiera (v1.2.80)
      // «Pólipo de 6 mm en sigmoides. Pólipo de 4 mm en recto. Se resecan con asa fría»: en plural y tras varios de a uno, es de todos ellos
      if (/^(?:se\s+(?:resecan|extraen|extirpan|tratan)|resecad[oa]s|extirpad[oa]s|extra[ií]d[oa]s|tratad[oa]s)\b/i.test(s) && !findNounIn(s)) { var nu = 0; for (var ko = out.length - 1; ko >= 0 && /\b(?:polipo|lesion|qqotroqq)\b/.test(norm(out[ko])) && !/\b(?:polipos|lesiones|qqotrosqq)\b|^qq(?:ambos|orden)/.test(norm(out[ko])); ko--) nu++; if (nu > 1) { out.push('qqambosqq ' + s); return; } }
      if (/^(ambos|ambas|los dos|las dos|todos|todas)\b/i.test(s)) { out.push((/^tod/i.test(s) ? 'qqambosqq ' : 'qqambos2qq ') + s.replace(/^(ambos|ambas|los dos|las dos|todos|todas)\s*/i, '')); return; }
      if (/^qqmotivoqq/.test(s) || RE_BXL.test(s)) { out.push(s); return; }
      // corta antes de "estómago", "duodeno"… y de "pólipo", "hernia"… si no van tras preposición ("pólipo en estómago" no se corta)
      var ps = [];
      cutAt(s, MID_SEC, false).forEach(function (p) { ps = ps.concat(cutAt(p, START, true)); });
      // "en sigmoides | pólipo de 6 mm": el sitio dicho antes del hallazgo va con él; dicho solo tras una pausa, con el anterior
      var ps2 = [];
      for (var i = 0; i < ps.length; i++) {
        if (i + 1 < ps.length && !isLoc(ps[i]) && soloSitio(ps[i])) { ps[i + 1] = ps[i + 1].replace(/[\s,]+$/, '') + ', ' + ps[i].trim().replace(/^D/, 'd'); continue; } // «desde recto hasta sigmoides | mucosa eritematosa, Mayo 2»: el tramo, al final
        if (i + 1 < ps.length && isLoc(ps[i])) { ps[i + 1] = ps[i] + ', ' + ps[i + 1]; continue; }
        // «Estómago: en antro | úlcera de 8 mm»: el título abre la sección y el sitio va con la úlcera (v1.2.80)
        var tl = i + 1 < ps.length ? /^(es[oó]fago|est[oó]mago|duodeno|recto|colon|[ií]leon)\s*[:,]?\s+((?:en|a nivel del?|hacia)\s.+)$/i.exec(ps[i]) : null;
        if (tl && isLoc(tl[2])) { ps2.push(tl[1]); ps[i + 1] = tl[2] + ', ' + ps[i + 1]; continue; }
        ps2.push(ps[i]);
      }
      ps2 = siteBinding(ps2);
      ps2.forEach(function (p, pi) {
        // tras una pausa, una línea sin hallazgo propio sigue al hallazgo anterior ("se reseca con asa caliente", "no perdón sésil, nice dos")
        var an = ancla(out, p); if (an >= 0) { out[an] += ', ' + p; return; } if (an === -2) { out.push('qqsueltoqq ' + p); return; }
        if (pi === 0 && segN === 0 && out.length && contLine(p, out[out.length - 1])) { out[out.length - 1] += ', ' + p; return; }
        if (out.length && TRAT0.test(norm(p)) && !/\d ?(?:mm|cm)\b/.test(norm(p)) && sinLesion(p) && (prep(out[out.length - 1].replace(/qq\w+qq/g, ' ')).split(' ').some(findNoun) || /desgarro|telangiect|sangr|fistul|estenos|\bvaso|\blesion|varic|tumor|\bmasa|ulcera/.test(norm(out[out.length - 1])))) { out[out.length - 1] += ' ' + p.charAt(0).toLowerCase() + p.slice(1); return; }
        if (out.length && (LINE_CONT.test(norm(p)) || (ps2.length === 1 && isLoc(p) && !SEC_W.some(function (x) { return x[0].test(norm(p)); })))) { out[out.length - 1] += ', ' + p; return; }
        out.push(p);
      });
    });
  });
  return otros(out.map(function (x) { x = x.replace(/qdecq/g, ','); var eb = RE_ENBX.exec(x); return eb && isLoc(norm(eb[1])) ? (/biopsian?$/i.test(eb[2]) && !/biopsias/i.test(eb[2]) ? 'se toman biopsias' : eb[2]) + ' de ' + eb[1] : x; }));
}
// línea que continúa el hallazgo anterior: sin sustantivo de hallazgo propio, sin título de sección ni comando o biopsia
var CONT_NOUN = /^(pediculo|pediculos|clip|clips|hemoclip|hemoclips|adrenalina|asa|pinza|argon|apc|lecho|base|bordes?|nice|jnet|kudo|paris|inyeccion|ligadura|bandas?|endoloop|tinta|suero|margen|margenes|fragmentos?|pieza|piezas|cuello|cupula|sangrado|hemostasia|coagulacion|lifting|elevacion|resto|restos|signos|patron|superficie|criptas|vasos|vaso)$/;
function contLine(p, prev) {
  var n = norm(p);
  if (!n || /qq(otro|ambos2?)qq/.test(p) || nueva(p) || otroH(p) && RE_NOMC.test(prev || '') && !OPEN_END.test(norm(prev).replace(/[.;,\s]+$/, '')) || SEC_W.some(function (x) { return x[0].test(n); })) return false;
  if (/\b(biopsi\w*|sydney|ureasa|boston|retiro|normal(es)?|muestras?|frascos?|borra\w*|listo|aplicar|pausa|conclusion\w*|indicacion|preparacion|kimura|quimura|hill)\b/.test(n)) return false;
  var q = LX.fillers(prep(p)); if (!q) return false;
  if (q.split(' ').some(findNoun)) return false;
  return prep(prev.replace(/qq\w+qq/g, ' ')).split(' ').some(findNoun);
}
// palabra que nombra un hallazgo: está en el nombre de algún hallazgo del catálogo (o es su sinónimo dicho)
var LABW = null;
function findNoun(w) {
  if (!LABW) { LABW = Object.create(null); RG.findings.forEach(function (f) { norm(f.label).replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).forEach(function (x) { if (x.length >= 4 && !GENERIC[x] && !isLocWord(x)) LABW[x.slice(0, 5)] = 1; }); }); }
  if (!w || w.length < 4 || GENERIC[w] || CONT_NOUN.test(w) || isLocWord(w) || /^(sesil\w*|pediculad\w*|semipediculad\w*|plan[oa]s?|elevad\w*|deprimid\w*|resec\w*|recup\w*|norecup|noresec|fria|caliente|grueso|gruesa|fino|corto|largo)$/.test(w)) return false;
  return !!LABW[w.slice(0, 5)] || (own(NAMESYN, w) && !/^(sesil|pediculado|semipediculado)$/.test(w));
}

// ================= Vocabulario clínico (para separar lo clínico del ruido) =================
// Solo hallazgos, sitios, títulos de sección, campos de las secciones de hallazgos y escalas (no indicaciones, sedación…)
var CLIN = null, CLIN5 = null, NONCLIN = Object.create(null);
LX.NONCLIN.forEach(function (w) { NONCLIN[w] = 1; });
// palabras clínicas que no nombran un hallazgo (sitios, adjetivos de órgano, posición): no bastan para "nombrar"
var GENERIC = Object.create(null); ('menos lenguetas lengueta distales proximales infranqueable lesion lesiones mucosa aspecto zona area imagen signos hallazgo hallazgos sugerente compatible leve leves moderada moderado moderadas severa severo grave pequena pequenas pequeno pequenos grande grandes ' +
  'multiples multiple escasos escasas escasa aislado aislada aislados aisladas unico unica gastrica gastrico gastricas gastricos duodenal duodenales esofagica esofagico esofagicas colonica colonico rectal ' +
  'retrovision retroflexion vision directa visualiza paso equipo endoscopio examen tipo grado clase estadio presente presentes ausente normal normales distal proximal tercio superior inferior medio porcion ' +
  'pared cara curvatura menor mayor anterior posterior lateral derecha izquierda derecho izquierdo alto bajo terminal interna internas externa externas margen cubierta cubiertas cubierto fibrina fibrinoso fibrinosa limpia limpio base bordes borde regulares regular irregulares irregular solevantados solevantado elevados elevad deprimid edematos friabl hiperemic aspecto fragmentos fragmento bandas banda clips clip hemoclips ' +
  'calibre inyecta inyectan inyeccion coloca colocan colocaron toman tomaron toma mayores menores mayor menor confluentes confluente lineales lineal longitudinales circunferenciales activo activa ' +
  'conocida conocido conocidas conocidos habitual habituales previa previo cm mm').split(' ').forEach(function (w) { GENERIC[w] = 1; });
var CLIN_SECS = { esofago: 1, estomago: 1, piloro: 1, duodeno: 1, eda_proc: 1, ileon: 1, colon: 1, recto: 1, col_proc: 1, laringe: 1 };
function clinInit() {
  if (CLIN) return;
  CLIN = Object.create(null); CLIN5 = Object.create(null);
  var add = function (s) { norm(s).split(/[^a-z0-9ñ]+/).forEach(function (w) { if (w.length > 2 && !NONCLIN[w] && !/^\d/.test(w)) CLIN[w] = 1; }); };
  var addF = function (f) { add(f.label || ''); if (Array.isArray(f.options)) f.options.forEach(function (o) { add(o && typeof o === 'object' ? (o.label || '') + ' ' + o.v : o); }); };
  RG.findings.forEach(function (f) { add(f.label + ' ' + (f.keywords || '')); (f.fields || []).forEach(function (x) { if (/^(chips|multi|select|loc|locs)$/.test(x.type)) addF(x); }); });
  RG.sections.forEach(function (s) { if (!CLIN_SECS[s.id]) return; add(s.title); (s.locations || []).forEach(add); (s.fields || []).forEach(function (x) { if (x.type !== 'text' && !/^(tecnica|contenido|paso|presion|eventos|tolerancia|tiempo)$/.test(x.id)) addF(x); }); });
  DXS.SCALES.forEach(function (d) { d.names.forEach(add); });
  'sesil sesiles pediculado semipediculado pangastritis eritema congestiva ectopia antral bulbar bulbo ileal sydney ureasa pylori boston retiro hill kimura gave lst biopsia biopsias frasco muestras normal gastritis bulbitis polipo polipos ligadura bandas'.split(' ').forEach(function (w) { CLIN[w] = 1; });
  Object.keys(CLIN).forEach(function (w) { if (w.length >= 5) CLIN5[w.slice(0, 5)] = 1; });
}
function clinical(w) { clinInit(); if (!w || NONCLIN[w] || w.length < 3 || /^\d/.test(w)) return false; return !!(CLIN[w] || (w.length >= 5 && CLIN5[w.slice(0, 5)])); }
function hasClin(q) { return String(q || '').split(' ').some(clinical); }
// palabra que nombra un hallazgo (clínica, no sitio ni adjetivo genérico)
// sustantivo que empieza un hallazgo (no un adjetivo: «sésil», «pediculado», «eritematosa» corrigen, no reinician la frase)
function headNoun(w) { return nounWord(w) && !/(ad[oa]s?|id[oa]s?|il(es)?|os[oa]s?|ic[oa]s?|al(es)?|ar(es)?|ante|ente|ntes|iv[oa]s?|ales|ada|plan[oa]s?)$/.test(w); }
function nounWord(w) { return clinical(w) && !GENERIC[w] && !isLocWord(w) && !/^(cm|mm|min|recup|norecup|en|con)$/.test(w); }
// relleno al comienzo sin vocabulario clínico ("valdo paciente con…", "eh ya", ruido del reconocedor): se quita
function stripLead(q) {
  var w = q.split(' '), i = 0;
  while (i < w.length && !clinical(w[i]) && !/^\d/.test(w[i]) && !/^(no|sin|ausencia|norecup|recup)$/.test(w[i]) && !(w[i].length <= 2 && i + 1 < w.length && /^\d/.test(w[i + 1]))) i++;
  if (i && i < w.length && /^(no|sin|ausencia)$/.test(w[i]) === false && /^(de|en|con|del|al|a)$/.test(w[i - 1] || '') && isLocWord(w[i])) i--; // "en antro": la preposición del sitio se conserva
  return w.slice(i).join(' ');
}
// "várices pequeñas sin signos rojos": lo negado dentro de la frase no se busca (nunca agrega "puntos rojos")
function dropNegTail(q) {
  var w = q.split(' '), out = [], neg = [];
  for (var i = 0; i < w.length; i++) {
    if (w[i] === 'sin' || (w[i] === 'no' && /^(se|hay|presenta|tiene)$/.test(w[i + 1] || ''))) {
      var j = i + 1; while (j < w.length && j - i <= 4 && !/^(con|y|en|resecad|de)$/.test(w[j]) && !/^\d/.test(w[j])) j++;
      neg.push(w.slice(i, j).join(' ')); i = j - 1; continue;
    }
    out.push(w[i]);
  }
  return { q: out.join(' '), neg: neg };
}

// ================= Aprendizaje (solo en este equipo) =================
// alias: frase dictada → cómo se busca ("lo que quise decir"); pick: frase → hallazgo elegido en «¿O era…?»;
// note: frase que se deja como texto. Nunca datos del paciente: solo frases clínicas, en localStorage de este equipo.
var KLEARN = 'endoinforme.v1.dxaprende';
function learnGet() { try { var o = JSON.parse(localStorage.getItem(KLEARN) || 'null'); if (o && typeof o === 'object') return { alias: o.alias || {}, pick: o.pick || {}, note: o.note || {} }; } catch (e) { } return { alias: {}, pick: {}, note: {} }; }
function learnSet(o) { try { localStorage.setItem(KLEARN, JSON.stringify(o)); } catch (e) { } }
function learnCount() { var o = learnGet(); return Object.keys(o.alias).length + Object.keys(o.pick).length + Object.keys(o.note).length; }
function learnKey(src) { return prep(src).replace(/\b(no)?recup\b/g, ' ').replace(/\s+/g, ' ').trim(); }

// ================= 3) Interpretar =================
// El buscador headless y sus respuestas se guardan entre un análisis y el siguiente (el panel vuelve a analizar todo el
// texto en cada resultado parcial del reconocedor): se rehacen solo si cambia el examen o lo aprendido en este equipo.
var RES = Object.create(null), TRC = Object.create(null), TRN = 0, RES_KEY = '';
function resKey() { var st = UI.state() || {}; return String(st.exam || '') + '|' + Object.keys(st.sections || {}).join(','); }
function resReset() { var k = resKey(); if (k !== RES_KEY) { RES = Object.create(null); TRC = Object.create(null); TRN = 0; RES_KEY = k; } }
function resolver(sec) { var k = sec || '-'; if (!RES[k]) RES[k] = RP.resolver({ sec: sec || '', boost: 70 }); return RES[k]; }
function clonePv(pv) { return pv ? { vals: JSON.parse(JSON.stringify(pv.vals || {})), desc: (pv.desc || []).slice(), used: Object.assign({}, pv.used || {}) } : null; }
function tryRes(sec, q) {
  if (!q) return null;
  var k = (sec || '-') + '|' + q, r = TRC[k];
  if (r === undefined) { r = resolver(sec).resolve(q).filter(function (y) { return !(y.it && y.it.act && /orotraqueal/i.test(y.label || '')) || /traque|mecanic|ventila|\biot\b|tubo/.test(q); }); if (!/extran|\bbolo|moneda|\bpila|bateria|\biman|espina|hueso|objeto|bezoar|impacta|ingesta|ingerid|protesis|diente|aguja|alfiler|aliment|comida|\bcarne|pollo|juguete|caustic|anisak|capsula|\bred\b|cesta/.test(q)) r = r.filter(function (y) { return !(y.it && y.it.f && /cuerpo_extrano|x_ce_/.test(y.it.f.id)); }); if (!/actin|radi|\brt\b/.test(q)) r = r.filter(function (y) { return !(y.it && y.it.f && /esofagitis actinica/.test(norm(y.it.f.label || ''))); }); /* «antro y cuerpo» es el cuerpo gástrico, no un cuerpo extraño (v1.2.80) */ r = r.length ? r : null; if (++TRN > 4000) { TRC = Object.create(null); TRN = 0; } TRC[k] = r; }
  return r ? r.map(function (x) { return { it: x.it, pv: clonePv(x.pv), sc: x.sc, label: x.label, text: x.text }; }) : null;
}
// el buscador exige que cada palabra calce; en lo dictado sobran palabras: se prueba quitando las que no aportan
function resolveLoose(sec, q) {
  var r, q2 = q.replace(/\b(\d+(?:[.,]\d+)?)(mm|cm|min)\b/g, '$1');
  if (q2 !== q && (r = tryRes(sec, q2)) && r[0].it.fvk) return { r: r, q: q2, drop: [] };
  r = tryRes(sec, q); if (r) return { r: r, q: q, drop: [] };
  var toks = q.split(' ');
  var keep = toks.filter(function (t) { return clinical(t) || /^\d/.test(t) || /^[a-z]\d/.test(t); });
  var drop = toks.filter(function (t) { return keep.indexOf(t) < 0; });
  if (keep.length && drop.length && (r = tryRes(sec, keep.join(' ')))) return { r: r, q: keep.join(' '), drop: drop };
  // sin adjetivos genéricos ("pequeña") ni sitios: lo que queda es el nombre del hallazgo
  [function (t) { return !GENERIC[t]; }, function (t) { return !GENERIC[t] && !isLocWord(t); }].forEach(function (fl) {
    if (r && r.ok) return;
    var k2 = keep.filter(function (t) { return /^\d/.test(t) || fl(t); });
    if (k2.length && k2.length < keep.length && k2.some(nounWord)) { var rr = tryRes(sec, k2.join(' ')); if (rr && !rr[0].it.act && namedBy(rr[0].it.f, k2.join(' ')) === 'label') r = { ok: 1, res: { r: rr, q: k2.join(' '), drop: drop.concat(keep.filter(function (t) { return k2.indexOf(t) < 0; })) } }; }
  });
  if (r && r.ok) return r.res;
  // de a una palabra
  if (keep.length > 1 && keep.length <= 14) {
    var best = null;
    // gana lo que sigue nombrando el hallazgo (no lo que calza solo por haber quitado su nombre)
    var rank = function (rr, qq) { return (rr[0].it.act ? 0 : namedBy(rr[0].it.f, qq) === 'label' ? 1000 : 0) + rr[0].sc; };
    keep.forEach(function (t, i) { var qq = keep.slice(0, i).concat(keep.slice(i + 1)).join(' '), rr = tryRes(sec, qq); if (rr && (!best || rank(rr, qq) > best.k)) best = { r: rr, q: qq, drop: drop.concat([t]), k: rank(rr, qq) }; });
    if (best) return best;
    // acortando desde el final (el nombre del hallazgo suele ir primero)
    for (var n = keep.length - 1; n >= 1; n--) {
      var cur = keep.slice(0, n); if (!(r = tryRes(sec, cur.join(' ')))) continue;
      // lo que quedó afuera vuelve a entrar si el hallazgo sigue siendo el mismo: «LST no granular pseudodeprimida de 42 mm en ciego, mucosectomía» perdía el tamaño y el sitio (v1.2.80)
      var fid0 = !r[0].it.act && r[0].it.f && r[0].it.f.id, dos = keep.filter(function (t) { return /^\d+(?:[.,]\d+)?(?:mm|cm)$/.test(t); }).length > 1 || keep.filter(function (t) { return /^(?:ciego|ascendente|transverso|descendente|sigmoides|recto|ileon|hepatico|esplenico|antro|cuerpo|fondo|incisura|cardias|bulbo|esofago)$/.test(t); }).length > 1; if (fid0 && !dos) keep.slice(n).forEach(function (t) { if (/^\d/.test(t) && (!/^\d+(?:[.,]\d+)?(?:mm|cm)$/.test(t) || cur.some(function (x) { return /^\d+(?:[.,]\d+)?(?:mm|cm)$/.test(x); }))) return; var r2 = tryRes(sec, cur.concat([t]).join(' ')); if (r2 && !r2[0].it.act && r2[0].it.f && r2[0].it.f.id === fid0) { cur.push(t); r = r2; } });
      return { r: r, q: cur.join(' '), drop: drop.concat(keep.filter(function (t) { return cur.indexOf(t) < 0; })) };
    }
  }
  return null;
}
// escala → [sección del mapa, región] (tarjetas de campo hechas por el buscador, p. ej. lo aprendido): la región la da la gramática
function scaleReg(label) {
  var l = norm(label || ''), m = l.match(/kimura\S*(?: \S+)* (?:→ )?([co])-?([0-3])\b/);
  if (m) return DXS.regOf('kimura', m[1].toUpperCase() + '-' + m[2]);
  if (/\bhill\b/.test(l)) return DXS.regOf('hill'); if (/linea z/.test(l)) return DXS.regOf('linz');
  return null;
}
// sinónimos de una palabra que nombran el hallazgo aunque no esté en su nombre
var NAMESYN = { gastritis: 'gastropatia', eritema: 'eritematosa', sesil: 'polipo', pediculado: 'polipo', semipediculado: 'polipo', bulbitis: 'duodenitis',
  angiodisplasia: 'angiectasias', tne: 'neuroendocrino', carcinoide: 'neuroendocrino', almorranas: 'hemorroides', diverticulosis: 'diverticular', diverticulos: 'diverticular', polipos: 'polipo', erosiones: 'erosiones',
  menetrier: 'pliegues', pangastritis: 'gastropatia', eoe: 'eosinofilica', moniliasis: 'candidiasis', placas: 'candidiasis', ulceras: 'ulcera', xantomas: 'xantoma', lst: 'lst' };
var ORGN = /^(eso|est|duo|esof\w*|estom\w*|gastric[oa]s?|duod(?:en(?:o|al|ales))?|colon|colonic[oa]s?|recto|rectal(?:es)?|ileon|ileal|bulbo|bulbar|antro|antral|cuerpo|corporal|fondo|fundic[oa]s?|cardias|cardial|piloro|piloric[oa]|sigmoides|ciego|cecal|ascendente|descendente|transverso|pliegues?|papila|valvula|mucosa|(?:video)?(?:ileo)?colonoscop\w*|(?:video)?endoscop\w*|gastroscop\w*|ed[ab]|vcc|veda|terminal|distal)$/, ORGP = /^(eso|est|duo|esof|estom|duod|esofago|estomago|duodeno|colon|recto|ileon|bulbo|antro|cuerpo|fondo|piloro|sigmoides|ciego)$/;
// ¿cuánto se nombró el hallazgo propuesto? 'label' (una palabra de su nombre), 'kw' (solo por sus palabras clave), '' (nada en común)
function namedBy(F, q) {
  if (!F) return '';
  var lab = ' ' + norm(F.label).replace(/[^a-z0-9ñ]+/g, ' ') + ' ', kw = ' ' + norm(F.keywords || '').replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
  var toks = q.split(' ').filter(nounWord), how = '';
  if (toks.some(function (t) { return !ORGN.test(t); })) toks = toks.filter(function (t) { return !ORGN.test(t); }); else if (/\b(normal(es)?|conservad[oa]s?|indemnes?|habitual(es)?|sin (lesiones|alteraciones|hallazgos))\b/.test(q) || toks.every(function (t) { return ORGP.test(t); })) return ''; // «duodeno normal» no nombra la duodenopatía, ni «estómago» el estómago en cascada (v1.2.80)
  toks.forEach(function (t) {
    var st = t.length >= 6 ? t.slice(0, 5) : t, s2 = own(NAMESYN, t) ? NAMESYN[t] : '';
    if (lab.indexOf(' ' + st) >= 0 || (s2 && lab.indexOf(' ' + s2.slice(0, 5)) >= 0)) how = 'label';
    else if (!how && kw.indexOf(' ' + st) >= 0) how = 'kw';
  });
  return how;
}
function optNamed(top, q) {
  var V = top.pv && top.pv.vals || {}, toks = q.split(' ');
  return (top.it.f.fields || []).some(function (f) {
    if (!/^(multi|chips)$/.test(f.type)) return false;
    var sel = Array.isArray(V[f.id]) ? V[f.id] : V[f.id] ? [V[f.id]] : [];
    return optsList(f).some(function (o) {
      if (sel.indexOf(o.v) < 0) return false;
      var ws = norm(String(o.l).replace(/\(.*?\)/g, ' ')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(con|por|para|sobre|desde|hasta|en|de)$/.test(w); });
      return ws.length >= 2 && ws.every(function (w) { return toks.some(function (t) { return t.slice(0, 5) === w.slice(0, 5); }); });
    });
  });
}
// textos de los valores elegidos (una palabra que eligió un valor no "sobró")
function chosen(r) { return ' ' + norm(r.pv && r.pv.desc ? r.pv.desc.join(' ') : '').replace(/[^a-z0-9ñ]+/g, ' ') + ' '; }
// la palabra ya está en el nombre o en las palabras clave del hallazgo (no "sobró")
function inName(F, w) { var t = ' ' + norm(F.label + ' ' + (F.keywords || '')).replace(/[^a-z0-9ñ]+/g, ' '); return t.indexOf(' ' + (w.length >= 6 ? w.slice(0, 5) : w)) >= 0; }
// valores elegidos solo por el comienzo de la palabra ("cuerpo" → ¿alto, medio o bajo?): se avisa
function post(top, res) {
  var F = top.it.f.fields || [], toks = res.q.split(' ');
  var pv = top.pv || (top.pv = { vals: {}, desc: [], used: {} });
  var rf = F.filter(function (f) { return f.id === 'recup'; })[0];
  if (rf && res.recup) {
    var yes = res.recup === 'si';
    pv.vals.recup = rf.type === 'bool' ? yes : (yes ? 'sí' : 'no'); pv.desc.push(yes ? 'pieza recuperada' : 'pieza no recuperada');
  }
  // «cuerpo extraño en recto, extraído»: el manejo dicho sin decir con qué
  var fx = F.filter(function (f) { return f.id === 'extr' && f.type === 'chips'; })[0], xs = norm(res.src || ''); if (fx && isEmpty(pv.vals.extr) && /\bextra(?:id[oa]s?|en?|jo|er)\b|\bretirad[oa]s?\b/.test(xs)) { pv.vals.extr = /\b(?:no|sin|imposible|fallid\w*)\b[^.;]{0,30}\bextra/.test(xs) ? 'no se extrae' : 'extraído'; pv.desc.push(pv.vals.extr); }
  res.guess = res.guess || [];
  Object.keys(pv.vals).forEach(function (k) {
    var f = F.filter(function (x) { return x.id === k; })[0]; if (!f) return;
    var O = Array.isArray(f.options) ? f.options : (f.type === 'loc' || f.type === 'locs') && !f.options ? (top.it.s.locations || []) : null; if (!O) return;
    var v = pv.vals[k], v0 = Array.isArray(v) ? v[0] : v, opts = O.map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; });
    var cho = opts.filter(function (o) { return o.v === v0; })[0]; if (!cho) return;
    var said = toks.filter(function (t) { return t.length >= 3 && cho.l.split(/[\s\/()-]+/).indexOf(t) >= 0; });
    if (!said.length || cho.l.split(/[\s\/()-]+/).filter(function (w) { return w.length >= 3; }).every(function (w) { return toks.indexOf(w) >= 0; })) return;
    var rivals = opts.filter(function (o) { return o !== cho && said.every(function (t) { return o.l.split(/[\s\/()-]+/).indexOf(t) >= 0; }); });
    // sitio dicho en general ("cuerpo", "bulbo", "recto") con opciones más finas: se escribe lo dicho, no una de ellas
    if (rivals.length && (f.type === 'loc' || f.type === 'locs')) {
      var g = genLoc(said, f, top.it.s.id); pv.vals[k] = f.type === 'locs' ? (g ? [g] : []) : g;
      pv.desc = pv.desc.map(function (d) { return norm(d) === cho.l ? (g || said.join(' ')) : d; }); return;
    }
    // "gastropatía erosiva" a secas es la forma plana (la elevada se dice "elevada" o "varioliforme")
    if (rivals.length && / plana$/.test(cho.l) && rivals.every(function (o) { return / elevada$/.test(o.l); }) && !toks.some(function (t) { return /^(elevad|variolif|nodul)/.test(t); })) return;
    if (rivals.length) res.guess.push('«' + said.join(' ') + '» → ' + (cho.l) + ' (¿o ' + rivals.slice(0, 2).map(function (o) { return o.l; }).join(', ') + '?)');
  });
  // "antro e incisura": varios sitios dichos en un campo de varios sitios
  F.forEach(function (f) {
    if (f.type !== 'locs' && f.type !== 'multi') return;
    var O = (Array.isArray(f.options) ? f.options : f.type === 'locs' ? (top.it.s.locations || []) : []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; });
    if (f.type === 'multi' && !(pv.vals[f.id] && pv.vals[f.id].length)) return;
    var cur = (pv.vals[f.id] || []).slice();
    O.forEach(function (o) {
      var ws = [o.l.replace(/\(.*?\)/g, '').trim().replace(/^colon /, '')].concat((o.l.match(/\(([^)]*)\)/) || ['', ''])[1].split(/\s+/).filter(function (x) { return x.length >= 6; }));
      var hit = ws.some(function (w0) { return w0.length >= 4 && (' ' + (res.full || res.q) + ' ').indexOf(' ' + w0 + ' ') >= 0; });
      if (cur.indexOf(o.v) < 0 && hit && !cur.some(function (c) { return ws.some(function (w0) { return norm(c).indexOf(w0) >= 0; }); })) cur.push(o.v);
    });
    // «cuerpo y fondo»: los sitios dichos en general también cuentan
    if (f.type === 'locs' && top.it.s.id === 'estomago') {
      var ft = ' ' + (res.full || res.q) + ' ';
      if (/ fondo /.test(ft) && !cur.some(function (c) { return /fondo|fornix/.test(norm(c)); })) { var fo = O.filter(function (o) { return /^fondo/.test(o.l); })[0]; if (fo) cur.push(fo.v); }
      if (/ cuerpo /.test(ft) && cur.length && !cur.some(function (c) { return /cuerpo/.test(norm(c)); })) cur.push('cuerpo gástrico');
    }
    if (cur.length > (pv.vals[f.id] || []).length && cur.length > 1) pv.vals[f.id] = cur;
  });
}
// sitio general dicho → texto del sitio (sin elegir una cara, un tercio ni una porción que no se dijeron)
function genLoc(said, f, secId) {
  var w = said.join(' ');
  if (/^cuerpo$/.test(w) && secId === 'estomago') return 'cuerpo gástrico';
  if (/^(bulbo|bulbar)$/.test(w) && secId === 'duodeno') return f.type === 'locs' ? 'el bulbo duodenal' : 'bulbo duodenal';
  return '';
}
// opciones dichas tal cual ("ligadura" → Tratamiento: ligadura, no «Escaras post-ligadura») y conteos ("4 bandas", "2 clips")
function optsList(f) { return (Array.isArray(f.options) ? f.options : []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; }); }
var COUNTN = { bandas: 'banda', banda: 'banda', clips: 'clip', clip: 'clip', hemoclips: 'clip', hemoclip: 'clip', fragmentos: 'frag', fragmento: 'frag', cordones: 'cordon', cordon: 'cordon' };
function exactAndCounts(top, res) {
  var F = top.it.f.fields || [], pv = ensurePv(top), txt = ' ' + (res.full || res.q) + ' ', toks = txt.trim().split(' ');
  // «6 cc de adrenalina», «a las 5 horas», «40 W»: esos números no miden la lesión (v1.2.80)
  norm(res.src || '').replace(/(\d+(?:[.,]\d+)?) ?(cc|ml|mg|mcg|ug|w|watts?|joules?|l min|horas?|hrs?|dias?|semanas?|meses|anos?|muestras?|biopsias?|sesion(?:es)?)\b/g, function (m, a) { var n = +a.replace(',', '.'), M = milis(norm(res.src || '')); if (new RegExp('(^|[^\\d])' + a.replace(/[.,]/, '[.,]') + ' ?(mm|cm)').test(norm(res.src || ''))) return m; F.forEach(function (f) { if ((f.type === 'size' || f.type === 'num' && /^(mm|cm)/.test(f.unit || '')) && !(f.type === 'size' && M[Math.round(pv.vals[f.id] * 10)]) && (pv.vals[f.id] === n || pv.vals[f.id] === n * 10)) delete pv.vals[f.id]; }); return m; }); /* «1 cm… 10 cc»: el 10 de la úlcera es suyo */
  // técnica de resección dicha ("se reseca con asa caliente"): manda sobre lo que el buscador haya elegido en otro campo
  var TQ = [[/ asa caliente /, 'asa caliente'], [/ asa fria /, 'asa fría'], [/ pinza(?! (?:coagul|hemost|calient|de coag))( fria)? /, 'pinza fría'], [/ (underwater|bajo agua|uemr) /, 'UEMR'], [/ (mucosectomia|emr) /, 'EMR'], [/ (disecci\w* submucosa|esd) /, 'ESD']];
  var rf = F.filter(function (f) { return f.id === 'reseccion' || f.id === 'manejo'; })[0];
  if (rf && !/ noresec /.test(txt)) TQ.some(function (x) { if (!x[0].test(txt)) return false; var o = optsList(rf).filter(function (o) { return o.v === x[1]; })[0]; if (o) { pv.vals[rf.id] = o.v; pv.desc.push(x[1]); if (pv.vals.hemostasia === 'adrenalina' && !/ sangr/.test(txt)) { delete pv.vals.hemostasia; (res.guess || []).push('Inyección de adrenalina antes de resecar: indica la dilución en la tarjeta'); } } return !!o; });
  // «con asa fría y pinza», «uno con asa fría y otro con asa caliente»: dos técnicas y un solo campo → no se elige una (v1.2.80)
  var TD = TQ.slice(0, 3).filter(function (x) { return x[0].test(txt); }); if (rf && TD.length > 1 && !/ noresec /.test(txt) && !/ (?:biops\w*|bx) (?:con |de )*pinza /.test(txt) && !/ (?:mucosectomia|emr|esd|uemr) /.test(txt)) { pv.vals[rf.id] = ''; pv.desc = pv.desc.filter(function (d) { return !TQ.some(function (x) { return x[1] === d; }); }); (res.guess || (res.guess = [])).push('Dijiste más de una técnica (' + TD.map(function (x) { return x[1]; }).join(' y ') + '): elige la de este hallazgo en la tarjeta'); }
  // «tratada con argón» = APC
  if (/ (argon|apc) /.test(txt)) F.some(function (f) { if (f.type !== 'multi') return false; var o = optsList(f).filter(function (o) { return o.v === 'apc'; })[0]; if (!o) return false; var c0 = Array.isArray(pv.vals[f.id]) ? pv.vals[f.id].slice() : []; if (c0.indexOf('apc') < 0) { c0.push('apc'); pv.vals[f.id] = c0; pv.desc.push('APC'); } return true; });
  // «úlcera esofágica a 35 cm»: es la distancia, no el tamaño de la lesión
  var da = txt.match(/ (?:[a-zñ]+) a (\d+(?:,\d+)?)cm (?!del margen)/), dA = /(?: [a-zñ]+| \d+(?:[.,]\d+)? ?(?:mm|cm)),? a (?:los )?(\d{2}(?:[.,]\d)?) ?(?:cms?|centimetros) (?:(?:de|desde) )?(?:la |los )?(?:arcada|ads|incisivos)\b/.exec(' ' + norm(res.src || '')); if (dA) da = [dA[0], dA[1].replace('.', ',')]; // «de 8 mm a 30 cm de la ADS» (v1.2.80)
  if (da && !/ pinzamiento /.test(txt)) {
    var dn = +da[1].replace(',', '.'), dF = F.filter(function (f) { return f.type === 'num' && (dA ? /distancia(?! a la valv)|arcada|\bads\b/ : /distancia/).test(norm(f.label || '')) && !/margen/.test(norm(f.unit || '')); })[0], qu = 0;
    F.forEach(function (f) { if ((f.type === 'num' || f.type === 'size') && f !== dF && (pv.vals[f.id] === dn || (f.type === 'size' && pv.vals[f.id] === dn * 10))) { delete pv.vals[f.id]; qu = 1; } if (dA && f.type === 'size' && (pv.vals[f.id + '2'] === dn || pv.vals[f.id + '2'] === dn * 10)) { delete pv.vals[f.id + '2']; qu = 1; } });
    if (dF) { pv.vals[dF.id] = dn; pv.desc.push('a ' + da[1] + ' cm'); } else if (qu && res.guess) res.guess.push('«a ' + da[1] + ' cm»: este hallazgo no tiene campo de distancia, agrégalo en el texto');
  }
  // "pedículo grueso": pólipo pediculado
  // «pólipo Ip…, se coloca un clip»: la París corta no se pierde porque la frase diga otra cosa que el buscador no usa (v1.2.80)
  var fpa = F.filter(function (f) { return f.id === 'paris'; })[0], mpa = fpa && isEmpty(pv.vals.paris) && / (?:0 ?-? ?)?(i(?:s|p|sp|ps|ia|ib|ic|ii)) /.exec(txt.replace(/\b(?:forrest|gov|igv|goligher|grado|tipo|nice|jnet|kudo|hill|sakita|mayo|clase|estadio) (?:de )?i\w*/g, ' '));
  if (mpa) { var opa = optsList(fpa).filter(function (o) { return norm(o.v) === '0-' + mpa[1].replace('ips', 'isp'); })[0]; if (opa) { pv.vals.paris = opa.v; pv.desc.push(opa.v); } }
  if (/ pediculo /.test(txt) && F.some(function (f) { return f.id === 'paris'; }) && !pv.vals.paris) { pv.vals.paris = '0-Ip'; pv.desc.push('0-Ip'); }
  toks.forEach(function (t) {
    if (t.length < 5 || isLocWord(t)) return;
    var ex = null, eo = null;
    F.some(function (f) { if (!/^(multi|chips)$/.test(f.type)) return false; var o = optsList(f).filter(function (o) { return norm(o.v) === t || o.l === t; })[0]; if (o) { ex = f; eo = o; return true; } return false; });
    if (!ex) return;
    var cur = pv.vals[ex.id];
    if (ex.type === 'multi') { cur = Array.isArray(cur) ? cur.slice() : []; if (cur.indexOf(eo.v) < 0) { cur.push(eo.v); pv.vals[ex.id] = cur; pv.desc.push(eo.l); } }
    else if (cur == null) { pv.vals[ex.id] = eo.v; pv.desc.push(eo.l); }
    F.forEach(function (f) {
      if (f === ex || pv.vals[f.id] == null || !Array.isArray(f.options)) return;
      var v = pv.vals[f.id], v0 = Array.isArray(v) ? v[0] : v, o2 = optsList(f).filter(function (o) { return o.v === v0; })[0];
      if (o2 && o2.l !== t && o2.l.split(/[\s\/()-]+/).indexOf(t) >= 0 && !o2.l.split(/[\s\/()-]+/).some(function (w) { return w !== t && w.length > 3 && toks.indexOf(w) >= 0; })) delete pv.vals[f.id];
    });
  });
  // campos sí/no nombrados ("se coloca endoloop")
  F.forEach(function (f) {
    if (f.type !== 'bool' || pv.vals[f.id] != null) return; var L = norm(f.label || '').split(/[(\/«→·,]/)[0].split(/[^a-z0-9ñ]+/), w0 = L[0];
    if (GENB.test(w0) && !L.every(function (w) { return w.length < 4 || /^(?:para|segun|esta|este)$/.test(w) || toks.some(function (t) { return t.slice(0, 5) === w.slice(0, 5); }); })) return; // «mucosa con anillos» no es «mucosa en papel crepé»
    if (w0 && w0.length >= 5 && toks.indexOf(w0) >= 0) { pv.vals[f.id] = true; pv.desc.push(f.label); } });
  // distancias: "hasta 25 cm", "a 10 cm del margen anal"
  var dm = txt.match(/ hasta (?:los |el )?(\d+(?:,\d+)?)cm /), dm2 = txt.match(/ (?:a )?(\d+(?:,\d+)?)cm del margen anal /);
  if (dm2 && (txt.match(/ margen/g) || []).length === 1) F.forEach(function (f) { if (/^(chips|select)$/.test(f.type) && pv.vals[f.id] != null && norm(f.id + ' ' + (f.label || '')).indexOf('margen') >= 0) delete pv.vals[f.id]; }); // "del margen anal" no es el margen de resección
  [[dm, /hasta|limite/], [dm2, /margen anal|distancia/]].forEach(function (p) {
    if (!p[0]) return; var n = +p[0][1].replace(',', '.');
    var nf = F.filter(function (f) { return f.type === 'num' && p[1].test(norm(f.id + ' ' + (f.label || '') + ' ' + (f.unit || ''))); })[0]; if (!nf) return;
    F.forEach(function (f) { if (f !== nf && (f.type === 'num' || f.type === 'size') && (pv.vals[f.id] === n || (p[0] === dm2 && pv.vals[f.id] === n * 10))) delete pv.vals[f.id]; });
    pv.vals[nf.id] = n; pv.desc.push((nf.label || nf.id) + ' ' + p[0][1] + ' cm');
  });
  // «a 10 cm del margen anal» no es el canal anal: el sitio queda en blanco (y lejos del recto se pide el segmento)
  if (dm2 && !/ canal anal /.test(txt)) {
    var dn = +dm2[1].replace(',', '.'), otraM = txt.replace(dm2[0], ' ').match(/\d+(?:,\d+)?(?= ?(?:cm|mm))/g) || [];
    if (!otraM.some(function (x) { x = +x.replace(',', '.'); return x === dn || x === dn * 10; })) F.forEach(function (f) { if ((f.type === 'num' || f.type === 'size') && !/margen anal|distancia/.test(norm(f.id + ' ' + (f.label || '') + ' ' + (f.unit || ''))) && (pv.vals[f.id] === dn || pv.vals[f.id] === dn * 10)) delete pv.vals[f.id]; });
    F.forEach(function (f) { if ((f.type === 'loc' || f.type === 'locs') && /canal anal/.test(norm(String(pv.vals[f.id] || '')))) pv.vals[f.id] = f.type === 'locs' ? [] : ''; });
    pv.desc = pv.desc.filter(function (d) { return norm(d) !== 'canal anal'; });
    // el sitio dicho junto a la distancia («en sigmoides a 25 cm del margen anal») se conserva, y esos cm no son los de la lesión (v1.2.80)
    F.forEach(function (f) {
      if ((f.type !== 'loc' && f.type !== 'locs') || (pv.vals[f.id] && pv.vals[f.id].length)) return;
      var hit = (Array.isArray(f.options) ? f.options : top.it.s.locations || []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; }).filter(function (o) { var w = o.l.replace(/\(.*?\)/g, ' ').split(/[\s\/]+/).filter(function (x) { return x.length >= 4 && !/^(colon|recto|anal|canal|margen)$/.test(x); }); return w.length && w.every(function (x) { return toks.indexOf(x) >= 0; }); });
      if (hit.length === 1 || (hit.length && f.type === 'locs')) { pv.vals[f.id] = f.type === 'locs' ? hit.map(function (o) { return o.v; }) : hit[0].v; pv.desc.push(hit[0].l); }
    });
    if (pv.vals._ucm && !/\dcm\b/.test(txt.replace(/\d+(?:,\d+)?cm del margen anal/g, ' '))) delete pv.vals._ucm;
    if (+dm2[1].replace(',', '.') > 15 && top.it.s.id === 'recto' && res.guess) res.guess.push('A ' + dm2[1] + ' cm del margen anal no es recto: di el segmento');
  }
  // "hiato a 40 cm": es el pinzamiento diafragmático, no el tamaño de la hernia
  var pz = txt.match(/ pinzamiento (\d+(?:,\d+)?)cm /);
  if (pz) { var pf = F.filter(function (f) { return f.id === 'pinz'; })[0], pn = +pz[1].replace(',', '.'); F.forEach(function (f) { if ((f.type === 'num' || f.type === 'size') && pv.vals[f.id] === pn && f !== pf) delete pv.vals[f.id]; }); if (pf) { pv.vals.pinz = pn; pv.desc.push('pinzamiento a ' + pz[1] + ' cm'); } }
  // "dos pólipos", "3 erosiones": cuántos (nunca el valor por defecto)
  var cm = txt.match(/ (\d+) (?:\w+ )?(polipos|lesiones|erosiones|ulceras|diverticulos|angiectasias|xantomas|nodulos|papilomas) /);
  if (cm) { var nfx = F.filter(function (f) { return /^(n|numero)$/.test(f.id); })[0], cn = +cm[1];
    if (nfx) { if (nfx.type === 'num') { F.forEach(function (f) { if (f !== nfx && (f.type === 'num' || f.type === 'size') && pv.vals[f.id] === cn) delete pv.vals[f.id]; }); pv.vals[nfx.id] = cn; pv.desc.push(cn + ' ' + cm[2]); }
      else { var co = optsList(nfx).filter(function (o) { return o.l === String(cn) || norm(o.v) === String(cn); })[0] || (cn > 1 ? optsList(nfx).filter(function (o) { var rg = /^(\d+) ?- ?(\d+)$/.exec(o.l); return rg && cn >= +rg[1] && cn <= +rg[2]; })[0] || optsList(nfx).filter(function (o) { return /^multipl/.test(o.l); })[0] : null); if (co) { pv.vals[nfx.id] = co.v; pv.desc.push(cn + ' ' + cm[2]); } } } }
  else if (/\b(polipos|lesiones|erosiones|ulceras|xantomas|nodulos|angiectasias|angiodisplasias)\b/.test(norm(res.src || ''))) { // plural sin número: nunca «una lesión»
    var np = F.filter(function (f) { return /^(n|numero)$/.test(f.id) && f.type === 'chips'; })[0];
    if (np && isEmpty(pv.vals[np.id])) { var va = optsList(np).filter(function (o) { return /^vari[ao]s$/.test(o.l); })[0]; if (va) { pv.vals[np.id] = va.v; pv.desc.push(va.l); } else res.plur = 1; }
  }
  // «dos erosiones»: el 2 es la cuenta, no 2 mm
  if (cm && !new RegExp(' ' + cm[1] + '(mm|cm)').test(txt)) F.forEach(function (f) { if (f.type === 'size' && pv.vals[f.id] === +cm[1]) delete pv.vals[f.id]; });
  // "que no permite el paso del equipo": estenosis infranqueable
  if (/ infranqueable /.test(txt)) F.filter(function (f) { return f.id === 'permeable' && f.type === 'bool'; }).forEach(function (f) { pv.vals.permeable = false; pv.desc.push('no franqueable'); });
  if (/ infranqueable /.test(txt)) F.some(function (f) { var o = optsList(f).filter(function (o) { return /no pasa|infranqueable|no franqueable|no permite paso/.test(o.l + ' ' + norm(o.v)); })[0]; if (o && /^(chips|select)$/.test(f.type)) { pv.vals[f.id] = o.v; pv.desc.push(o.l); return true; } return false; });
  // opción de varias palabras dicha completa ("festoneado de pliegues", "úlceras profundas"): se marca
  F.forEach(function (f) {
    if (f.type !== 'multi') return;
    optsList(f).forEach(function (o) {
      var ws = norm(o.l.replace(/\(.*?\)/g, ' ')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(con|por|para|sobre|desde|hasta)$/.test(w); });
      if (ws.length < 2 || !ws.every(function (w) { return toks.some(function (t) { return t.slice(0, 5) === w.slice(0, 5); }); })) return;
      var cur = Array.isArray(pv.vals[f.id]) ? pv.vals[f.id].slice() : []; if (cur.indexOf(o.v) < 0) { cur.push(o.v); pv.vals[f.id] = cur; pv.desc.push(o.l); }
    });
  });
  // varias opciones de campos múltiples elegidas por una sola palabra ("patrón" → «empedrado», «distorsionado»): una opción
  // dicha a medias se quita si sus palabras dichas ya las explica otra opción dicha completa (en cualquier campo del hallazgo)
  var mws = function (o) { return norm(o.l.replace(/\(.*?\)/g, ' ')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(con|por|para|sobre|desde|hasta)$/.test(w); }); },
    mhit = function (w) { return toks.some(function (t) { return t.slice(0, 5) === w.slice(0, 5); }); },
    msaid = function (o) { return mws(o).every(mhit); }, MF = F.filter(function (f) { return f.type === 'multi' && Array.isArray(pv.vals[f.id]); }), fw = {};
  MF.forEach(function (f) { var O = optsList(f); pv.vals[f.id].forEach(function (v) { var o = O.filter(function (x) { return x.v === v; })[0]; if (o && msaid(o)) mws(o).forEach(function (w) { fw[w.slice(0, 5)] = 1; }); }); });
  MF.forEach(function (f) {
    var O = optsList(f);
    var keep = pv.vals[f.id].filter(function (v) { var o = O.filter(function (x) { return x.v === v; })[0]; if (!o || msaid(o)) return true; var hw = mws(o).filter(mhit); if (/\b(?:peri)?anal\b/.test(o.l) && !/ (?:peri)?anal(?:es)? | ano /.test(txt)) return false; return !hw.length || hw.some(function (w) { return !fw[w.slice(0, 5)]; }); });
    if (keep.length !== pv.vals[f.id].length) { if (keep.length) pv.vals[f.id] = keep; else delete pv.vals[f.id]; }
  });
  var re = /\b(\d+) (bandas?|clips?|hemoclips?|fragmentos?|cordones|cordon)\b/g, m;
  while ((m = re.exec(txt))) {
    var key = own(COUNTN, m[2]) ? COUNTN[m[2]] : '', n = +m[1]; if (!key) continue;
    var nf = F.filter(function (f) { return /^(num|chips)$/.test(f.type) && norm(f.id + ' ' + (f.label || '')).indexOf(key) >= 0; })[0]; if (!nf) continue;
    F.forEach(function (f) { if (f !== nf && (f.type === 'num' || f.type === 'size') && pv.vals[f.id] === n) delete pv.vals[f.id]; });
    pv.vals[nf.id] = nf.type === 'chips' ? String(Math.min(n, 4)) : n; pv.desc.push(n + ' ' + m[2]);
    // «adrenalina 10 cc y 1 clip»: el clip también es un tratamiento (se perdía si iba en singular, v1.2.80)
    if (key === 'clip' || key === 'banda') { var tm = F.filter(function (f) { return /^tx[a-z]?$/.test(f.id) && f.type === 'multi'; })[0], to = tm && optsList(tm).filter(function (o) { return key === 'clip' ? norm(o.v) === 'clips' : /^(banda|ligadura)$/.test(norm(o.v)); })[0], tv = tm && Array.isArray(pv.vals[tm.id]) ? pv.vals[tm.id].slice() : []; if (to && tv.indexOf(to.v) < 0) { tv.push(to.v); pv.vals[tm.id] = tv; pv.desc.push(to.l); } }
  }
  if (/ (?:ligan?|ligaron|ligad[ao]s?) /.test(txt) && !/ (?:sin|no|previ[ao]s?|post) /.test(txt)) F.some(function (f) { if (!/^tx[a-z]?$/.test(f.id) || f.type !== 'multi') return false; var o = optsList(f).filter(function (o) { return /^(?:banda|ligadura)$/.test(norm(o.v)); })[0], c1 = Array.isArray(pv.vals[f.id]) ? pv.vals[f.id].slice() : []; if (o && c1.indexOf(o.v) < 0) { c1.push(o.v); pv.vals[f.id] = c1; pv.desc.push(o.l); } return !!o; });
  // «curvatura menor», «bordes elevados», «en dos fragmentos»: al campo que los guarda (v1.2.80)
  var cv = / (curvatura (?:menor|mayor)|(?:cara|pared) (?:anterior|posterior|superior|inferior)) /.exec(txt); if (cv) F.filter(function (f) { return /^pared/.test(f.id) && isEmpty(pv.vals[f.id]); }).forEach(function (f) { if (/_g$/.test(f.id) !== (top.it.s.id === 'estomago') && /_/.test(f.id)) return; var w0 = cv[1].replace(/^(?:cara|pared) /, ''), o = optsList(f).filter(function (o) { return o.l === cv[1] || norm(o.v) === cv[1] || (o.l || norm(o.v)).replace(/^(?:cara|pared) /, '') === w0; })[0]; if (o) { pv.vals[f.id] = o.v; pv.desc.push(o.l); } });
  var bo = / bordes? (?:[a-z]+ )?((?:sobre|sobre )?elevad|solevantad|engrosad|evertid|irregular|indurad|nitid)[a-z]* /.exec(txt); if (bo) F.filter(function (f) { return f.id === 'bordes'; }).forEach(function (f) { var o = optsList(f).filter(function (o) { return /^(?:irregular)/.test(bo[1]) ? /^irregular/.test(o.l) : /elevad|solevantad|engrosad|evertid/.test(bo[1]) && /elevad/.test(o.l); })[0]; pv.vals.bordes = o ? o.v : ''; if (o) pv.desc.push(o.l); });
  if (+pv.vals.nfrag > 1 && F.some(function (f) { return f.id === 'bloque'; }) && !/ en bloque /.test(txt)) pv.vals.bloque = 'fragmentada';
  unidades(F, pv, res, txt);
  if (pv.vals.tx_res === 'persiste' && !/ (?:persist\w*|pese|sin (?:exito|respuesta|lograr)|no (?:cede|se controla|se logra|responde)) /.test(txt)) { delete pv.vals.tx_res; pv.desc = pv.desc.filter(function (d) { return !/persiste/i.test(d); }); }
  // «de 3 a 6 mm», «3 mm en ciego, 5 mm en transverso y 9 mm en sigmoides»: con un solo campo va el mayor; con dos, el menor y el mayor (v1.2.80)
  (function () {
    var s0 = norm(res.src || '').replace(/\d+(?:[.,]\d+)? ?cm (?:del|desde el) (?:margen|borde) anal|\ba (?:los )?\d+(?:[.,]\d+)? ?cm\b/g, ' '), T = [], re0 = /(\d+(?:[.,]\d+)?)(?: ?(?:mm|cm)?(?: a | y |, ?| ?- ?)(?=\d+(?:[.,]\d+)?(?: (?:a|y) \d+(?:[.,]\d+)?)? ?(mm|cm)))|(\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, x;
    if (!/\b(polipos|lesiones|ulceras|erosiones|angi\w+s|nodulos|xantomas|lipomas|diverticulos)\b/.test(s0)) return; while ((x = re0.exec(s0))) T.push(+(x[1] || x[3]).replace(',', '.') * ((x[2] || x[4]) === 'cm' ? 10 : 1)); if (T.length < 2) return;
    var lo = Math.min.apply(null, T), hi = Math.max.apply(null, T), Z = F.filter(function (f) { return f.type === 'size'; }), mn = Z.filter(function (f) { return f.id === 'smin'; })[0], mx = Z.filter(function (f) { return f.id === 'smax' || mn && f.id === 'size'; })[0];
    if (mn && mx) { pv.vals.smin = lo; pv.vals[mx.id] = hi; } else if (Z.length === 1 && T.indexOf(pv.vals[Z[0].id]) >= 0) pv.vals[Z[0].id] = hi;
  })();
  // «estenosis infranqueable por úlcera pilórica de 10 mm»: esos milímetros son de la úlcera, no del lumen (v1.2.80)
  F.forEach(function (f) { if (!/^(?:diam|lumen)$/.test(f.id) || typeof pv.vals[f.id] !== 'number') return; var su = norm(res.src || ''), mu = /\b(?:ulcera|masa|tumor|lesion|polipo)\b(?: [a-z]+){0,3} de (\d+(?:[.,]\d+)?) ?(mm|cm)\b/.exec(su); if (mu && +mu[1].replace(',', '.') * (mu[2] === 'cm' ? 10 : 1) === pv.vals[f.id] && !/\b(?:lumen|diametro|calibre|luz)\b/.test(su)) delete pv.vals[f.id]; });
  if (top.it.f.id === 'col_tatuaje' && isEmpty(pv.vals.rel) && / sin (?:evidencia de |signos de )?(?:lesion|lesiones|recidiva|recurrencia)\b/.test(' ' + norm(res.src || '')) && !/cicatri/.test(norm(res.src || ''))) pv.vals.rel = 'sin';
  // «en antro prepilórico» es un solo sitio (v1.2.80)
  if (/ antro prepilorico /.test(txt)) F.forEach(function (f) { if (f.type !== 'loc' && f.type !== 'locs') return; var lo = top.it.s && top.it.s.locations || [], rp = lo.filter(function (l) { return norm(l) === 'region prepilorica'; })[0]; if (rp && isEmpty(pv.vals[f.id])) pv.vals[f.id] = f.type === 'locs' ? [rp] : rp; });
  // «sangre en sigmoides y recto»: los dos sitios vecinos son el tramo; si no son vecinos, se pregunta (v1.2.80)
  (function () {
    var fd = F.filter(function (f) { return f.id === 'desde'; })[0], fh = F.filter(function (f) { return f.id === 'hasta'; })[0]; if (!fd || !fh || !isEmpty(pv.vals.hasta) || !/^(chips|select)$/.test(fd.type)) return;
    var O = optsList(fd), L = []; O.forEach(function (o, i) { if (txt.indexOf(' ' + norm(o.l).replace(/^(?:colon|angulo) /, '') + ' ') >= 0) L.push(i); }); if (L.length < 2) return;
    if (L[L.length - 1] - L[0] === L.length - 1) { pv.vals.desde = O[L[0]].v; pv.vals.hasta = O[L[L.length - 1]].v; } else (res.dudas = res.dudas || []).push('Dijiste varios sitios que no son vecinos: elige desde dónde y hasta dónde');
  })();
  // números fuera de rango del campo ("hernia de 40 cm"): no se escriben
  F.forEach(function (f) {
    var v = pv.vals[f.id]; if ((f.type !== 'num' && f.type !== 'size') || typeof v !== 'number') return;
    if ((f.max != null && v > f.max) || (f.min != null && v < f.min)) { delete pv.vals[f.id]; (res.guess = res.guess || []).push((f.label || f.id) + ' ' + v + ': fuera de rango, no se usó'); }
  });
  // "estenosante" con el campo de estenosis en «no»: lo contrario de lo dicho; se deja en blanco y se pregunta
  F.forEach(function (f) {
    if (f.type !== 'chips' || pv.vals[f.id] !== 'no' || / (no|sin|nores\w*) /.test(txt)) return;
    var st = norm(f.id + ' ' + (f.label || '')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 5; }).map(function (w) { return w.slice(0, 5); });
    if (!toks.some(function (t) { return t.length >= 5 && st.indexOf(t.slice(0, 5)) >= 0; })) return;
    pv.vals[f.id] = ''; if (res.guess) res.guess.push((f.label || f.id) + ': dicho, pero sin detalle (revisa la opción)');
  });
  if (pv.vals.hemostasia === 'clips' && / (?:sin|no)(?: [a-z]+){0,3} (?:hemo)?clips? /.test(txt)) delete pv.vals.hemostasia; // «sin necesidad de clips»
  // «resecado con asa caliente y un clip», sin sangrado: es un clip profiláctico, no la hemostasia de un sangrado (quedaba guardado y sin escribirse, v1.2.80)
  if (/ (?:hemo)?clips? /.test(txt) && !/ (?:sangr|hemorrag|hemostasia)| (?:sin|no)(?: [a-z]+){0,3} (?:hemo)?clips? /.test(txt) && (!pv.vals.hemostasia || pv.vals.hemostasia === 'clips') && pv.vals.reseccion && F.some(function (f) { return f.id === 'clips'; })) {
    delete pv.vals.hemostasia; pv.desc = pv.desc.filter(function (d) { return norm(d) !== 'clips'; });
    if (pv.vals.clips == null || pv.vals.clips === '') { if (/ (?:hemo)?clip /.test(txt)) { pv.vals.clips = 1; pv.desc.push('1 clip'); } else if (res.guess) res.guess.push('Clips: falta decir cuántos'); }
  }
  if (/ adrenalina /.test(txt) && !/ sangr/.test(txt) && pv.vals.hemostasia === 'adrenalina' && pv.vals.reseccion) { delete pv.vals.hemostasia; if (res.guess) res.guess.indexOf('Inyección de adrenalina antes de resecar: indica la dilución en la tarjeta') < 0 && res.guess.push('Inyección de adrenalina antes de resecar: indica la dilución en la tarjeta'); }
}
// lo que un número dicho no mide: un puntaje («SES-CD de 6»), la anastomosis («de 12 mm con úlcera marginal»), el balón o «más de cien» (v1.2.80)
function ajenos(top, res) {
  var F = top.it.f.fields || [], id = top.it.f.id, pv = ensurePv(top), V = pv.vals, s = LX.words2num(norm(res.src || '').replace(/\bmil\b/g, '1000').replace(/\bdoscient[oa]s\b/g, '200')).replace(/\bciento (\d{1,2})\b/g, function (x, a) { return String(100 + +a); }), g = res.guess = res.guess || [], m, has = function (k) { return F.filter(function (f) { return f.id === k; })[0]; };
  var quita = function (n) { F.forEach(function (f) { if ((f.type === 'num' || f.type === 'size') && (V[f.id] === n || f.type === 'size' && V[f.id] === n * 10)) { delete V[f.id]; } }); };
  if ((m = /\b(uceis|ses ?-?cd|sescd|cdeis|nancy|pucai|cdai|eggim|bbps|boston|mayo)(?: (?:total|endoscopico|score|puntaje|de|en|es|igual|a))*[ :=]*(\d+)(?! ?(?:mm|cm)\b)\b/.exec(s)) && !new RegExp('(^|[^\\d.,])' + m[2] + ' ?(?:mm|cm)\\b').test(s)) quita(+m[2]);
  if (m && /uceis/.test(m[1]) && has('u_v') && isEmpty(V.u_v)) g.push('UCEIS ' + m[2] + ': el informe lo arma con sus tres partes (patrón vascular, sangrado y úlceras); márcalas en la tarjeta');
  if (m && /ses/.test(m[1]) && id === 'eii_crohn') g.push('SES-CD ' + m[2] + ': el informe lo arma por segmento; márcalo en la tarjeta');
  if ((m = /\banastomosis(?: (?!con |ulcera)[a-z]+){0,3} (?:de|con|mide) (?:aprox[a-z]* |diametro |de )*(\d+(?:[.,]\d+)?) ?(mm|cm)\b[^.;]*?\b(?:ulcera|erosion|estenos)/.exec(s)) && has('size') && !/estenos/.test(top.it.f.id)) { var n = +m[1].replace(',', '.') * (m[2] === 'cm' ? 10 : 1); if (V.size === n && s.split(m[1] + ' ' + m[2]).concat(s.split(m[1] + m[2])).length < 4) { delete V.size; pv.desc = pv.desc.filter(function (d) { return norm(d).indexOf(m[1]) < 0; }); } }
  // «hasta 15 mm» con bujías es el diámetro final, no el calibre de la estenosis (v1.2.80)
  if (has('d_fin') && !/\d ?(?:mm)? ?(?:a|-|y|hasta) ?(?:los )?\d+ ?mm/.test(s) && (m = /\b(?:balon(?:es)?|bujias?|savary|rigiflex|dilat[a-z]*)\b[^.;]*?\bhasta (?:los )?(\d+(?:[.,]\d+)?) ?mm\b/.exec(LX.units(s)))) { var dh = +m[1].replace(',', '.'); ['calibre', 'd_ini'].forEach(function (k) { if (V[k] === dh) delete V[k]; }); V.d_fin = dh; }
  // «la mitad de la circunferencia» no es circunferencial: el rango que le toca o, si cae justo en el borde, se pregunta (v1.2.80)
  var fc = has('circ'); if (fc && /circunferencia\b/.test(s)) {
    var su = norm(res.src || s).replace(/por ciento/g, '%'), mp = /(\d+(?:[.,]\d+)?) ?%/.exec(su), fr = /\b(?:dos|2) tercios\b|\b2\/3\b/.test(su) ? 67 : /\b(?:un|1) tercio\b|\b1\/3\b/.test(su) ? 33 : /\b(?:tres|3) cuart[oa]s?(?: partes)?\b|\b3\/4\b/.test(su) ? 75 : /\b(?:un|una|1) cuart[oa]\b|\b1\/4\b/.test(su) ? 25 : /\bmitad\b|\bhemicircunferencia/.test(su) ? 50 : /\b(?:toda|totalidad|completa|360)\b/.test(su) ? 100 : null, np = mp ? +mp[1].replace(',', '.') : fr, mas = /\bmas del? (?:la |los |las )?(?:\d|mitad|un |dos |tres )/.test(su), men = /\bmenos del? (?:la |los |las )?(?:\d|mitad|un |dos |tres )/.test(su), OC = optsList(fc), kc = np === null ? -1 : np >= 100 ? 4 : np > 75 || np === 75 && mas ? 3 : np === 25 && men || np < 25 && !mas ? 0 : np > 50 && np < 75 && !mas && !men ? 2 : np > 25 && np < 50 && !mas && !men ? 1 : -1;
    if (fr !== null && !mp) [2, 3, 4].forEach(function (x) { if (new RegExp('\\b(?:' + x + '|' + ['', '', 'dos', 'tres', 'cuatro'][x] + ') (?:tercio|cuart)').test(su)) quita(x); }); if (mp) quita(+mp[1].replace(',', '.'));
    if (kc >= 0 && OC[kc]) V.circ = OC[kc].v; else { V.circ = ''; g.push('Dijiste cuánto ocupa de la circunferencia: elige el rango en la tarjeta'); }
  }
  if (id === 'col_poliposis' && (m = /\b(\d+) (?:a|y|-) (\d+) (?:[a-z]+ )?(?:polipos|lesiones|adenomas)\b/.exec(s))) { quita(+m[1]); quita(+m[2]); V.n = optsList(has('n')).some(function (o) { return o.v === m[1] + '-' + m[2]; }) ? m[1] + '-' + m[2] : ''; if (V.n) pv.desc.push(V.n); else g.push('Dijiste «' + m[1] + ' a ' + m[2] + '»: elige el número estimado en la tarjeta'); }
  if (id !== 'col_poliposis' && (m = /\b(\d+) (?:a|y|o|-) (\d+) (?:[a-z]+ )?(?:polipos|lesiones|erosiones|ulceras|angi[a-z]+|nodulos|xantomas|diverticulos)\b/.exec(s))) F.forEach(function (f) { if (/^(?:n|numero)$/.test(f.id) && !isEmpty(V[f.id])) { V[f.id] = ''; pv.desc = pv.desc.filter(function (d) { return !/^\d+ [a-z]+s$/.test(d); }); g.push('Dijiste «' + m[1] + ' a ' + m[2] + '»: elige el número en la tarjeta o agrégalo a mano'); } });
  if ((m = /\bmas de (\d+)\b(?! ?(?:mm|cm|%|h))/.exec(s))) { quita(+m[1]); if (id === 'col_poliposis') { V.n = +m[1] === 100 ? 'más de 100' : +m[1] === 1000 ? 'más de 1000' : ''; if (!V.n) g.push('Dijiste «más de ' + m[1] + '»: elige el número estimado en la tarjeta'); else pv.desc.push(V.n); } else if (F.some(function (f) { return /^(?:n|numero)$/.test(f.id); })) g.push('Dijiste «más de ' + m[1] + '»: elige el número en la tarjeta o agrégalo a mano'); }
  if (has('numero') && optsList(has('numero')).some(function (o) { return o.v === 'muchas'; }) && /\bmultiples\b/.test(s) && !/\b\d+ (?:angi|lesion)|mas de \d/.test(s)) V.numero = 'muchas';
  if (has('d_ini') && has('d_fin') && (m = /\b(?:balon(?:es)?|bujias?|savary|rigiflex)\b[^.;]*?\b(\d+(?:[.,]\d+)?) ?(?:mm)? ?(?:a|-|hasta|y) ?(?:los )?(\d+(?:[.,]\d+)?) ?mm\b/.exec(LX.units(s)))) { var d1 = +m[1].replace(',', '.'), d2 = +m[2].replace(',', '.'); [d1, d2].forEach(function (x) { ['calibre'].forEach(function (k) { if (V[k] === x) delete V[k]; }); }); V.d_ini = Math.min(d1, d2); V.d_fin = Math.max(d1, d2); pv.desc.push(d1 + ' a ' + d2 + ' mm'); for (var gi = g.length - 1; gi >= 0; gi--) if (/^Tamaño dictado/.test(g[gi])) g.splice(gi, 1); }
  else if (has('d_ini') && has('calibre') && (m = /\b(?:balon(?:es)?|bujias?|savary|rigiflex)\b(?: (?!hasta|estenosis)[a-z]+){0,5} (\d+(?:[.,]\d+)?) ?(mm|fr|french)\b/.exec(LX.units(s))) && !/\bhasta (?:los )?\d+ ?mm|\d ?(?:a|-) ?\d/.test(s)) { var d = +m[1].replace(',', '.'); if (m[2] !== 'mm') d = Math.round(d / 3 * 10) / 10; if (V.calibre === d) delete V.calibre; V.d_ini = d; if (V.d_fin === d) delete V.d_fin; pv.desc.push((/bujia|savary/.test(m[0]) ? 'bujía ' : 'balón ') + m[1] + ' ' + m[2]); }
  if (id === 'col_subepitelial' && (m = /\b(net|tne|neuroendocrin[a-z]*|carcinoide|gist|lipoma|leiomioma)\b/.exec(s)) && !/\b(?:no|descarta|sin)\b[^.;,]{0,20}$/.test(s.slice(0, m.index))) V.sosp = /gist/.test(m[1]) ? 'GIST' : /lipoma|leiomioma/.test(m[1]) ? m[1] : 'NET';
}
// cada cifra con unidad va solo a su campo: «adrenalina 10 cc», «argón 40 watts a 1 L/min» (v1.2.80)
var UNID = [[/^adr_ml$/, /adrenalina|epinefrina/, 'cc|ml'], [/^esc_ml$/, /polidocanol|etanolamina|esclerosante|aethoxysklerol/, 'cc|ml'], [/^ciano_ml$/, /cianoacrilato|histoacryl|glubran/, 'cc|ml'], [/^lipiodol_ml$/, /lipiodol/, 'cc|ml'],
  [/^(?:apc_)?w$/, null, 'w|watts?|vatios?'], [/^flujo$/, null, 'l ?(?:\\/|por|x)? ?min(?:uto)?|litros?(?: ?(?:\\/|por|x) ?min(?:uto)?)?']];
function unidades(F, pv, res, txt) {
  var s = LX.words2num(unoes1(norm(res.src || ''))), M = milis(s);
  UNID.forEach(function (u) {
    var N = '(\\d+(?:[.,]\\d+)?) ?(?:' + u[2] + ')(?![a-z])', w = u[1] && u[1].source, r = w ? s.match(new RegExp(N + '(?: de)? (?:' + w + ')')) || s.match(new RegExp('(?:' + w + ')(?:[ ,(]+(?!y |mas )[a-z0-9:.\\/]+){0,4}?[ ,(]+' + N)) : s.match(new RegExp(N)); if (!r) return;
    var n = +r[1].replace(',', '.'), f = F.filter(function (x) { return u[0].test(x.id) && x.type === 'num'; })[0], otra = new RegExp('(^|[^\\d.,])' + r[1].replace(/[.,]/, '[.,]') + '(?![\\d]|[.,]\\d)').test(s.replace(r[0], ' '));
    if (!otra) F.forEach(function (x) { if (x !== f && (x.type === 'num' || x.type === 'size') && !(x.type === 'size' && M[Math.round(pv.vals[x.id] * 10)]) && (pv.vals[x.id] === n || x.type === 'size' && pv.vals[x.id] === n * 10)) delete pv.vals[x.id]; });
    if (f && (f.max == null || n <= f.max)) { pv.vals[f.id] = n; pv.desc.push(r[1] + ' ' + (f.unit || '')); }
    else if (!f && res.guess) res.guess.push('«' + r[1] + ' ' + s.slice(r.index).replace(/^.*?\d+(?:[.,]\d+)? ?/, '').match(/^[a-z]*/)[0] + '»: este hallazgo no tiene ese campo, agrégalo en el texto');
  });
}
// un campo con «solo» se llena únicamente si se nombró («recto con sangre» no es sangre en el íleon)
function soloDicho(top, s) { var pv = top && top.pv; if (!pv || !top.it.f) return; (top.it.f.fields || []).forEach(function (f) { if (f.solo && pv.vals[f.id] != null && !norm(s).split(/[^a-z0-9]+/).some(function (w) { return f.solo.test(w); })) delete pv.vals[f.id]; }); }
// lo que se dijo que hay y el texto del hallazgo niega («placas que se desprenden» → «que no se desprenden»): se pregunta
function contradice(it) {
  if (!it.r || it.r.it.act || !it.r.text) return; var s = ' ' + norm(it.src || '').replace(/[^a-z0-9ñ]+/g, ' ') + ' ', t = norm(it.r.text), m, re = /\b(?:no|sin)(?: se)? (sangr|despren|estenos|ulcer|pulsa|obstru|friab)([a-z]*)/g;
  while ((m = re.exec(t))) { var r = new RegExp(' ((?:[a-z0-9]+ ){0,3})(' + m[1] + '[a-z]*) ').exec(s); if (r && !/\b(?:no|sin|ni|niega|ausencia)\b/.test(r[1]) && !new RegExp('\\b(?:no|sin|ni)(?: [a-z]+){0,3} ' + m[1]).test(s)) { it.guess = it.guess || []; it.guess.push('Dijiste «' + r[2] + '» y el texto diría «' + m[0] + '»: revísalo en la tarjeta'); return; } }
  if (UI.primer && UI.primer._t.contra && !(it.guess || []).length && UI.primer._t.contra(it.r.text, String(it.src || '').replace(/(\S+)? (ligad\w+|(?:hemo)?clips?|inyec\w+|adrenalina|resec\w+|polipectom\S+|dilata\w+|biopsi\w+|tatu\w+|se )(?=\S| |$)/gi, function (m, a, b) { return /^(?:sin|no|ni|con|de|se|post|previa)$/i.test(a || '') ? m : (a || '') + ', ' + b; }))) { (it.guess = it.guess || []).push('El texto de esta tarjeta podría decir lo contrario de lo que dijiste: revísalo'); it.ctra = 1; } /* sin coma dictada, «sin sangrado activo ligadura con 6 bandas» no niega la ligadura */ // «no permite el paso» y el texto «permeable» (v1.2.80)
}
// un dato dicho en la frase que el texto del hallazgo no trae («bordes elevados», «1 cc», «clip»): nunca en silencio (v1.2.80)
var NQW = [[/\bcircunferencia\b/, /circunferenc|anular/], [/\borificio apendicular\b/, /apendicul/], [/\bvalvula ileocecal\b/, /ileocecal/], [/\btercios? (proximal|superior|medio|distal|inferior)\b/, function (m) { return { proximal: /proximal|superior/, superior: /proximal|superior/, medio: /medio/, distal: /distal|inferior/, inferior: /distal|inferior/ }[m[1]]; }], [/\bcurvatura (menor|mayor)\b/, function (m) { return new RegExp('curvatura ' + m[1]); }], [/\b(?:cara|pared) (anterior|posterior|superior|inferior|lateral)\b/, function (m) { return new RegExp(m[1]); }],
  [/\bbordes? (?:[a-z]+ )?((?:sobre)?elevad|solevantad|irregular|indurad|engrosad|evertid|nitid)[a-z]*/, function (m) { return /elevad|solevantad|engrosad|evertid/.test(m[1]) ? /elevad|solevantad|engrosad|evertid/ : new RegExp(m[1]); }],
  [/\b(?:fondo|base|lecho)(?: de| con| cubiert[oa] (?:de|por|con))? (?:limpi|fibrin)[a-z]*|\bfibrin[a-z]* en (?:la |el |su )?(?:base|fondo|lecho)\b/, /limpi|fibrin|forrest iii\b/], [/\b(?:se )?tatu(?:a|an|aje|ado|ada)\b|\btinta china\b/, /tatua|tinta china/], [/\bsangrado (?:leve|escaso|minimo|autolimitado|activo|en (?:napa|jet|chorro))\b/, /sangr|hemorrag|forrest i[ab]\b/], [/\b(?:sangre|hematic[oa]s?|restos?) (?:digerid|antigu|oscur)[oa]s?\b/, /digerid|antigu|oscur|borra de cafe/], [/\banastomosis\b/, /anastomo/], [/\buceis(?: [a-z]+){0,2} \d+/, /uceis \d/], [/\bses ?-?cd(?: [a-z]+){0,2} \d+/, /ses-?cd[a-z ]* \d/], [/\b(?:cdeis|rutgeerts|nancy|eggim|pucai|cdai)(?: [a-z]+){0,2} i?\d+/, /cdeis|rutgeerts|nancy|eggim|pucai|cdai/], [/\b(?:hemo|endo)?clips?\b/, /clip/], [/\bbandas?\b|\bligaduras?\b|\bligan?\b|\bligaron\b|\bligad[ao]s?\b/, /ligad|banda/], [/\b(?:adrenalina|epinefrina)\b/, /adrenalina/], [/\b(?:argon|apc)\b/, /argon|apc/], [/\b(?:cianoacrilato|histoacryl)\b/, /cianoacrilato/], [/\bendoloop\b/, /endoloop/], [/\bpolidocanol\b/, /polidocanol/], [/\bextra(?:id[oa]s?|en?|jo|jeron)\b/, /extra(?:id|en?\b|cc)|retir|resec|recuper|polipectom|mucosectom|diseccion|\bes[dm]r?\b/], [/\bestenosis\b|\bestenotic[oa]s?\b/, /estenos|estenot|estrech|infranque|no permite/], [/\b(?:barrett|segmento) corto\b/, /segmento corto/], [/\b(?:barrett|segmento) largo\b/, /segmento largo/]];
// los sitios dichos que el texto no nombra («úlceras en cuerpo y antro» con un solo sitio)
var SITQ = [[/\bantr(?:o|al(?:es)?)\b/, /antr|prepilor/], [/\bcuerpo\b(?! extran)/, /cuerpo|corporal/], [/\bfondo\b(?! (?:de |con )?(?:fibrin|limpi|hemat|necro|sucio|blanq|cecal|de saco|plano|excav))/, /fondo|fundic/], [/\bincisura\b/, /incisura|angulo/], [/\bbulbo\b/, /bulb/], [/\besofago medio\b/, /medio/], [/\besofago (?:superior|proximal)\b/, /superior|proximal/], [/\besofago (?:distal|inferior)\b/, /distal|inferior|esofagog|linea z|barrett|varic/], [/\b(?:segunda porcion|d ?2)\b/, /segunda porcion|\bd ?2\b/], [/\bduoden(?:o|al(?:es)?)\b/, /duoden|bulb|porcion/, 'duodeno'], [/\bsigmoides\b/, /sigmoid/], [/\bciego\b/, /cieg|cec/], [/\bascendente\b/, /ascend|derech/], [/\bdescendente\b/, /descend|izquierd/], [/\btransverso\b/, /transvers/], [/\bcolon izquierdo\b/, /izquierd|descend|sigmoid|esplen/], [/\bcolon derecho\b/, /derech|ascend|cieg|hepat/], [/\brecto\b/, /rect|proct|anal/, 'recto'], [/\bileon\b/, /ile/, 'ileon'], [/\bcardias\b/, /cardi|esofagog/], [/\bangulo (?:esplenico|hepatico)\b/, /esplen|hepat|flexura/]];
// las demás palabras con contenido: ni en el texto del hallazgo ni entre lo que se pregunta (v1.2.80)
function sueltas(s, t) { try { return window.EndoPrimer._t.sueltas(s, t); } catch (e) { return []; } }
// «no permite el paso… se dilata… se pasa a estómago»: no se sabe si quedó franqueable; se pregunta en vez de decir que no se evaluó lo que sigue (v1.2.80)
function pasoDespues(items) {
  var SIG = { esofago: /^(?:estomago|piloro|duodeno)$/, estomago: /^duodeno$/, piloro: /^duodeno$/, duodeno: /^$/ };
  items.forEach(function (it, i) {
    if (it.kind !== 'find' || !it.r || it.r.it.act || !it.r.pv || !it.r.pv.vals || !/^(?:no|infranqueable|no franqueable)$/.test(String(it.r.pv.vals.paso))) return;
    var se = SIG[it.sec], dil = /\bno (?:permite|deja|da|pasa|franquea|se (?:logra|puede)).*\bdilat/.test(norm(it.src));
    if (!dil) dil = items.slice(i + 1).some(function (y) { return y.kind !== 'neg' && /\b(?:se dilata|dilatacion|dilatada|balon|bujias?|savary)\b/.test(norm(y.src || '')); });
    if (!dil) dil = items.some(function (y) { return y !== it && (y.kind === 'normal' || y.kind === 'find' && !y.noeval) && se && se.test(y.sec); }) || !se && items.some(function (y) { return y.kind === 'act' && y.r && y.r.it && y.r.it.cv && y.r.it.cv.alcance === 'ciego' || y.sec === 'ileon' && y.kind === 'normal'; });
    if (!dil) return; it.r.pv.vals.paso = ''; it.guess = it.guess || []; it.guess.push('Dijiste que no daba paso y después la dilataste o seguiste más allá: elige el paso del equipo'); refreshText(it);
  });
}
// «colitis ulcerosa… recto normal»: queda «con recto respetado»; si el límite dicho es rectal, se pregunta (v1.2.80)
function rectoCU(items) {
  if (!items.some(function (y) { return y.kind === 'normal' && y.sec === 'recto'; }) && !items.some(function (y) { return /\brecto (?:de aspecto )?(?:normal|respetado|indemne|sin (?:lesion|alterac|compromiso))|\b(?:colon|sigmoides) y recto normal|\brespeta(?:ndo)? (?:el )?recto/.test(norm(y.src || '')); })) return;
  items.forEach(function (it) { if (it.kind !== 'find' || !it.r || it.r.it.act || it.r.it.f.id !== 'eii_cu' || it.r.pv && it.r.pv.vals && it.r.pv.vals.mayo === '0') return; if (!/^(?:recto|unión)/.test((it.r.pv && it.r.pv.vals || {}).hasta || '')) { it.r.pv = it.r.pv || { vals: {} }; it.r.pv.vals = it.r.pv.vals || {}; it.r.pv.vals.recto_resp = true; refreshText(it); return; } (it.guess = it.guess || []).push('Dijiste recto normal, y con esta tarjeta el informe diría que la colitis parte del margen anal: revísala antes de agregarla'); });
}
// los milímetros que un texto nombra con su unidad, también los de un rango («3 a 8mm»), en décimas de mm
function RANGO() { return /(\d+(?:[.,]\d+)?)( ?(?:mm|cm))?(?: ?(?:a|y|e|-|x|por) ?(\d+(?:[.,]\d+)?))? ?(mm|cm)\b/g; }
function milis(t) { var o = {}, re = RANGO(), m; while ((m = re.exec(t))) [[m[1], m[2] || m[4]], [m[3], m[4]]].forEach(function (p) { if (p[0]) o[Math.round(+p[0].replace(',', '.') * (/cm/.test(p[1]) ? 10 : 1) * 10)] = 1; }); return o; }
var NQPLAN = /^(?:deriv|refier|referid|program|planific|agend|coordin|candidat|sugier|recom|pendient|propon|plantea|electiv|diferid|segundo|tiempo|otro|procedimiento|centro|emr|rme|mucosect|esd|dse|disecc|submuc|resecc|polipect|endoscop|cirug|quirurg)/;
function noQuedo(it, todos) {
  if (it.kind !== 'find' || it.learned || !it.r || it.r.it.act || !it.r.text) return;
  var tt = '', n0 = (it.guess || []).length, nS = 0; try { tt = resolver(it.sec).preview(it.r, true); } catch (e) { } tt = norm(tt || it.r.text); (todos || []).forEach(function (x) { if (x !== it && x.src === it.src && x.r) tt += ' ' + norm((x.r.label || '') + ' ' + (x.r.text || '')); }); /* «Kimura C2 con metaplasia»: lo que va en la otra tarjeta de la misma frase no falta (v1.2.80) */ if (it.r.it.f.id === 'cb_isquemica' && it.r.pv && it.r.pv.vals.recto_resp === false) tt += ' recto comprometido'; /* lo dice la sección Recto */
  var s = LX.units(LX.words2num(unoes1(norm(it.src || '').replace(/[.](?!\d)|[;:()]/g, ' ').replace(/\s+/g, ' ')))), t = LX.words2num(tt), g = it.guess = it.guess || [], dicho = g.join(' ').toLowerCase(), F = [], m, mms, re;
  var cx = s.search(/\b(?:perdon|digo|mejor dicho|corrijo|correccion|quiero decir|mas bien|no no|no mejor)\b/), tras = cx < 0 ? '' : s.slice(cx); // «en descendente, no, perdón, en ascendente»: lo corregido no se echa de menos
  NQW.forEach(function (w) { var x = w[0].exec(s); if (!x || /\b(?:no|sin|ni|previ[ao]s?|post|tras)(?: [a-z]+){0,3} $/.test(s.slice(0, x.index)) || /^ (?:previ|antigu)/.test(s.slice(x.index + x[0].length))) return; if (!(typeof w[1] === 'function' ? w[1](x) : w[1]).test(t)) F.push(x[0]); });
  mms = milis(t); re = RANGO();
  while ((m = re.exec(s))) { if (/\bcada $/.test(s.slice(0, m.index))) continue; [[m[1], (m[2] || m[4]).trim()], [m[3], m[4]]].forEach(function (p) { var n = p[0], u = p[1]; if (!n) return; var v = Math.round(+n.replace(',', '.') * (u === 'cm' ? 10 : 1) * 10); if (!mms[v] && F.indexOf(n + u) < 0 && !(m.index < cx && /\d ?(?:mm|cm)\b/.test(tras))) { F.push(n + u); nS++; } }); }
  re = /\b(\d+(?:[.,]\d+)?) ?(cc|ml|w|watts?|vatios?|bandas?|(?:hemo)?clips?)\b/g; while ((m = re.exec(s))) if (!new RegExp('(^|[^\\d.,])' + m[1].replace(/[.,]/, '[.,]') + '(?![\\d]|[.,]\\d)').test(t) && !(+m[1] === 1 && /clip|banda/.test(m[2]) && /\bun[ao]? (?:hemo)?(?:clip|banda)|con banda\b/.test(tt))) F.push(m[1] + ' ' + m[2]);
  /* «cuatro úlceras» y la tarjeta solo dice «múltiples»: el número se pregunta (v1.2.80) */ re = /\b(\d{1,3}) ((?:[a-z]+ )?)(ulceras|erosiones|angiectasias|angiodisplasias|diverticulos|nodulos|xantomas|lipomas|polipos|lesiones|aftas|placas|larvas|parasitos|fisuras|orificios|trayectos|cicatrices|islotes|lenguetas|varices|cordones|fistulas|petequias|hematomas|desgarros|laceraciones|membranas|anillos|quistes|papilomas)\b/g; var tn = t.replace(/\bentre \d+ y \d+\b|\bmas de \d+\b|\d+(?:[.,]\d+)? ?[mc]m\b/g, ' '); while ((m = re.exec(s))) if (+m[1] > 1 && !(m.index < cx) && !/^(?:de|mm|cm) $/.test(m[2]) && !new RegExp('(^|[^\\d.,])' + m[1] + '(?![\\d]|[.,]\\d)').test(tn) && !new RegExp('\\b' + m[1] + ' ').test(dicho)) F.push(m[1] + ' ' + ((String(it.src || '').toLowerCase().match(/[a-záéíóúüñ]+/g) || []).filter(function (w) { return norm(w) === m[3]; })[0] || m[3]));
  if (!g.some(function (x) { return /^(?:Dijiste|Dictado) .*(?:va en|sitios)/.test(x); })) SITQ.forEach(function (w) { var x = w[0].exec(s); if (!x || w[1].test(t) || w[2] === it.sec || x.index < cx && SITQ.some(function (y) { return y[0].test(tras); }) || /\b(?:no|sin|ni|hasta|desde|hacia|respeta(?:ndo)?|cirugia|cancer|reseccion)(?: [a-z]+){0,3} $/.test(s.slice(0, x.index))) return; F.push(x[0].trim()); nS++; });
  sueltas(cx < 0 ? s : s.slice(cx), t + ' ' + norm(it.r.label || '') + ' ' + norm(dicho) + ' ' + (it.drop || []).join(' ')).forEach(function (w) { if (!F.some(function (x) { return x.indexOf(w.slice(0, 5)) >= 0; })) F.push(w); });
  if (/Tatuaje dicho|Distancia del tatuaje/.test((it.guess || g || []).join(' '))) F = F.filter(function (x) { return !/tatu/.test(x); });
  if ((it.r.pv && it.r.pv.desc || []).indexOf('resección pendiente') >= 0) F = F.filter(function (x) { return !NQPLAN.test(x); }); /* «se programa EMR» ya quedó como resección pendiente (v1.2.80) */
  F = F.filter(function (x) { return dicho.indexOf(x) < 0 && dicho.indexOf(x.replace(/^(\d+(?:,\d+)?)(mm|cm)$/, '$1 $2')) < 0; }); if (F.length) { g.push('No queda en el texto: «' + F.join('», «') + '». Elígelo en la tarjeta o agrégalo a mano'); var fj = F.join(' '); it.nq = !n0 && !nS && (it.drop || []).every(function (w) { return fj.indexOf(w.slice(0, 5)) >= 0 || /^antigu/.test(w) && /digerid|oscur/.test(fj); }); } /* nq: el hallazgo es ese y solo le falta un detalle; «Traer mi informe» lo pone y pregunta el detalle */
}
function ensurePv(r) { if (!r.pv) r.pv = { vals: {}, desc: [], used: {} }; return r.pv; }
// acción de campo de sección construida por la gramática (Hill, Kimura, Boston, línea Z, ureasa, retiro…)
// falta: valores que se vacían para que el médico los llene; nunca borra lo que ya dijo o confirmó
function fieldAct(secId, vals, label, falta) {
  var S = SECD(secId);
  return { it: { act: function () {
    var st = UI.state(), ss = st.sections[secId]; if (!ss) return; st._qc = st._qc || {};
    Object.keys(vals).forEach(function (k) { if (falta) { if (!st._qc[secId + '|' + k]) ss.v[k] = vals[k]; return; } ss.v[k] = vals[k]; var f = DXS.secField(secId, k); if (f && (f.quality || f.qualityIf)) st._qc[secId + '|' + k] = 1; });
  }, fvk: 1, cv: vals, w: 'Campo · ' + (S ? S.title : '') }, label: label, sc: 1000, pv: null, text: '' };
}
function fieldLabel(d, r) {
  if (r.vals && d.id === 'boston') return 'Boston ' + r.label;
  if (r.vals) return d.label + ' ' + r.label;
  var f = DXS.secField(d.sec, d.fid); return (f ? f.label : d.label) + ' → ' + r.label;
}
function secOptionAct(secId, q) {
  var S = SECD(secId); if (!S || !CLIN_SECS[secId] || !secOk(secId)) return null;
  var toks = q.split(' ').filter(function (t) { return t.length >= 5 && !isLocWord(t) && !NONCLIN[t]; }); if (!toks.length) return null;
  var hit = null;
  (S.fields || []).some(function (f) {
    if (!/^(chips|select)$/.test(f.type) || /^(tecnica|contenido|eventos)$/.test(f.id)) return false;
    var o = optsList(f).filter(function (o) { return toks.some(function (t) { return norm(o.v) === t || o.l === t; }); })[0];
    if (o) { var v = {}; v[f.id] = o.v; hit = { vals: v, label: (f.label || f.id) + ' → ' + cap(o.l) }; return true; } return false;
  });
  return hit;
}
function locSec(q, sec) {
  var ma = /\b(\d+)(?:[.,]\d+)? ?cm (?:del|desde el) margen anal\b/.exec(q); if (ma && +ma[1] > 15 && secOk('colon') && !/\b(?:recto|rectal(?:es)?|canal anal)\b/.test(q)) return 'colon'; // a más de 15 cm del margen anal ya no es recto (v1.2.80)
  var im = q.match(/\b(recto|ileon|duodeno|bulbo|estomago|esofago|piloro)\b/);
  if (im) { var id2 = im[1] === 'bulbo' ? 'duodeno' : im[1]; if (secOk(id2)) return id2; }
  for (var i = 0; i < LOC2SEC.length; i++) if (LOC2SEC[i][0].test(q) && secOk(LOC2SEC[i][1])) return LOC2SEC[i][1];
  return sec;
}
var SY_RE = /\bsydney\b(?:\s*(?:en\s*)?(\d)\s*frascos?)?|\bsydney\s*(\d)\b/;

// ---------- valores por defecto que el médico no dijo ----------
// Al agregar un hallazgo la app parte de sus valores habituales (París 0-Is, cara anterior del bulbo, F2, tercio inferior,
// asa fría, SMSA, derivar a EMR, Forrest III, 6 biopsias…). En lo DICTADO esos valores afirmarían algo que no se dijo:
// se dejan en blanco (el texto los omite). Si dejarlos en blanco rompe el texto, quedan y la tarjeta pasa a ámbar.
var BLANK = Object.create(null), DILU = ''; // DILU: dilución de la adrenalina dicha («1:10.000»); sin decirla queda en blanco (v1.2.80)
('clips_n clips loc locs paris tam grado forrest sakita borrmann siewert cant numero n sev ext hasta manejo derivar sugerir rec smsa_morf smsa_acceso ' +
  'biopsias biop bx nb c m sosp morf circ friable pared pared_g pared_e est_loc rut tx agente etio dx reseccion distr').split(' ').forEach(function (k) { BLANK[k] = 1; });
var BLANK_F = { col_tatuaje: ['rel'], col_poliposis: ['tipo', 'distrib'], x_volvulo_gastrico: ['mucosa'], tx_dilatacion: ['resultado', 'desgarro'], tx_dilatacion_col: ['resultado', 'desgarro'], col_subepitelial: ['aspecto', 'consist'], tx_apc: ['w', 'flujo'], tx_apc_col: ['w', 'flujo'], x_diverticulo_gastrico: ['cont', 'mucosa'], est_billroth: ['tipo', 'asas'], x_pliegues_gigantes: ['signos'], x_ileocecal: ['ulc'], hem_restos_colon: ['tipo', 'desde'], cb_cuerpo_extrano: ['tipo', 'extr'], est_bezoar: ['rcant'], tx_tatuaje: ['rel', 'dist', 'cuad', 'ml', 'bleb'], col_lst: ['tipo', 'smsa'], les_polipo_gastrico: ['tipo', 'desc'], les_neo_gastrica_avanzada: ['iny', 'lift', 'aspecto', 'rec', 'hasta', 'estenosis'], les_neo_esofagica_avanzada: ['iny', 'lift', 'aspecto', 'rec', 'hasta', 'estenosis'] };
function defOf(f, secId) { return f.defaultIn && f.defaultIn[secId] !== undefined ? f.defaultIn[secId] : f.default; }
function isEmpty(v) { return v == null || v === '' || v === false || (Array.isArray(v) && !v.length); }
// lo que la frase dice de un dato que nadie supone: «sin signos rojos» lo niega, «con signos rojos» sin cuáles queda por marcar, y si no lo nombra no se escribe
function nuloDe(f, t) {
  if (f.nuloNo && !f.nulo.test(t) && f.nuloNo.test(t)) return new RegExp('\\b(?:sin|no|ni)\\b[^.;]{0,30}(?:' + f.nuloNo.source + ')').test(t); if (!f.nulo.test(t)) return null; var neg = new RegExp('\\b(?:sin|no|ni|ausencia de)\\b[^.;]{0,30}(?:' + f.nulo.source + ')').test(t);
  return f.type === 'bool' ? !neg && !/\bvaci/.test(t) : neg ? [] : null;
}
// palabras que abren el nombre de un dato sí/no pero solas no lo dicen
var GENB = /^(?:mucosa|signos?|esofago|lesion(?:es)?|sangrado|restos|recto|papila|limite|material|estenosis|areas?|evaluacion|parche|patron|cardias|fondo|colon|diafragma|piloro|anastomosis|evaluado|examen|compromiso|compromete|linea|orificio|eritema|sugerir|sugerente|dejar|describir|informar|calcular|mencionar|evaluar|control|contexto|pieza|insuficiencia|esofagitis|islotes|puentes|calculo|fistula|tatuaje|exudado|insuflacion)$/;
// el EREFS que se dictó: cada signo nombrado sin grado se escribe sin grado, y el puntaje solo si están los cinco
var ERE = [['edema', /edema/], ['anillos', /anillo|traquealiz/], ['exudados', /exudad|placas blanq/], ['surcos', /surco/], ['estenosis', /estenos|estrech/]];
function erefs(V, raw) {
  var n = /\be ?(\d)[ ,;\-]*r ?(\d)[ ,;\-]*ex? ?(\d)[ ,;\-]*f ?(\d)[ ,;\-]*s ?(\d)\b/.exec(raw) || /\berefs[ :]*(\d)[ ,;\-]+(\d)[ ,;\-]+(\d)[ ,;\-]+(\d)[ ,;\-]+(\d)\b/.exec(raw); if (n && [1, 3, 2, 2, 1].every(function (m, i) { return +n[i + 1] <= m; })) ERE.forEach(function (e, i) { V[e[0]] = n[i + 1]; });
  if (!/\d ?(?:mm|cm)\b/.test(raw)) delete V.diam;
  ERE.forEach(function (e) {
    if (own(V, e[0]) && V[e[0]] !== '') return; if (!e[1].test(raw)) { V[e[0]] = ''; return; }
    if (new RegExp('\\b(?:sin|no|ni|ausencia de)\\b[^.;]{0,30}(?:' + e[1].source + ')').test(raw)) { V[e[0]] = '0'; return; }
    if (e[0] === 'estenosis') V.estenosis = '1'; else { V[e[0]] = ''; V._er = (V._er || []).filter(function (x) { return x !== e[0]; }).concat(e[0]); }
  });
}
// la resección que se deja para después: «Derivar a», «Recomendación» o el motivo de no resecar; nunca como hecha (v1.2.80)
function pendRes(pv, F0, k, src, guess) {
  var sn = norm(src || ''), como = /deriv|refier|referid/.test(sn) ? 'se deriva para ' : /program|planific|agend|coordin|segundo|otro (?:tiempo|procedimiento)|diferid|electiv|pendient/.test(sn) ? 'se programa ' : 'se sugiere ', f = function (id) { return F0.filter(function (x) { return x.id === id; })[0]; }, tiene = function (x, v) { return x && optsList(x).some(function (o) { return o.v === v; }); }, v = pv.vals, d = f('derivar'), r = f('rec'), re = f('reseccion'), N = { emr: 'mucosectomía', esd: 'disección submucosa', cx: 'evaluación quirúrgica', res: (/polipectom/.test(sn) ? 'polipectomía' : 'resección') + (/asa caliente/.test(sn) ? ' con asa caliente' : /asa fria/.test(sn) ? ' con asa fría' : '') }[k] + (/segundo tiempo/.test(sn) ? ' en segundo tiempo' : '');
  if (d) { v.manejo = 'no'; v.derivar = { emr: 'EMR', esd: 'ESD', cx: 'evaluación quirúrgica', res: '' }[k]; if (k === 'res') guess.push('Queda «No resecada»: elige en la tarjeta a qué se deriva'); }
  else if (r && r.type === 'chips' && tiene(r, k === 'cx' ? 'qx' : k)) { v.rec = k === 'cx' ? 'qx' : k; if (/^(?:emr|esd|asaf|asac|pinza|papil)$/.test(v.tx || '')) v.tx = ''; }
  else if (tiene(re, 'no')) { v.reseccion = 'no'; delete v.recup; if (f('motivo')) v.motivo = como + N; else guess.push('Queda «No resecados»: agrega a mano que se derivan para ' + N); }
  else { if (/^(?:emr|esd|asaf|asac|pinza|papil)$/.test(v.tx || '')) v.tx = ''; guess.push('Resección pendiente («' + N + '»): esta tarjeta no tiene dónde anotarla; agrégala a mano'); return; }
  pv.desc.push('resección pendiente');
}
function audit(top, res, guess, sec, src) {
  var F = top.it.f, S = top.it.s, pv = ensurePv(top), extra = own(BLANK_F, F.id) ? BLANK_F[F.id] : [], blanked = [], full = ' ' + (res.full || res.q) + ' ', raw = norm(src || full);
  if (pv.vals.forrest && /forrest/.test(raw)) pv.vals._fd = 1;
  if (F.id === 'duo_duodenitis' && isEmpty(pv.vals.tipo) && !/eritem|erosi/.test(raw)) pv.vals.tipo = '';
  if (F.id === 'duo_duodenitis' && isEmpty(pv.vals.ext)) { var dB = /\bbulb/.test(raw), dS = /\b(?:segunda|2a|d ?2)\b/.test(raw); pv.vals.ext = dB && dS || /\bbulbo ?duoden/.test(raw) ? 'bulbar y postbulbar' : dB ? 'bulbar' : dS ? 'postbulbar' : ''; if (pv.vals.ext) pv.desc.push(pv.vals.ext); }
  /* «colitis isquémica en colon izquierdo» quedaba como «aislada del colon derecho» (v1.2.80) */ if (F.id === 'cb_isquemica' && pv.vals.dist === 'derecha' && !/\bderech|\birci\b/.test(raw)) { delete pv.vals.dist; pv.desc = pv.desc.filter(function (d) { return !/derech|irci/i.test(d); }); }
  if (F.id === 'cb_actinica' && /\bcronica\b/.test(raw)) pv.vals._cro = 1;
  if (F.id === 'eii_ileitis' && /\baft(?:as?|os|oid)/.test(raw)) { var lIl = (pv.vals.les || []).filter(function (x) { return x !== 'erosiones' || /erosi/.test(raw); }); if (lIl.indexOf('úlceras aftoides') < 0) lIl.push('úlceras aftoides'); pv.vals.les = lIl; pv.desc.push('úlceras aftoides'); }
  /* «atrofia vellositaria y pliegues festoneados»: los dos signos, y «en inmersión» solo si se dijo (v1.2.80) */
  if (F.id === 'duo_enteropatia') { var sgn = (pv.vals.signos || []).filter(function (x) { return x !== 'atrofia vellositaria en inmersión' || /inmers/.test(raw); }), masS = function (r, x) { if (r.test(raw) && sgn.indexOf(x) < 0) sgn.push(x); }; masS(/festonead|scallop/, 'festoneado de pliegues'); masS(/pliegues (?:[a-z]+ ){0,3}(?:aplanad|disminuid|escas)|(?:disminucion|aplanamiento|escasez) (?:del numero )?de (?:los )?pliegues/, 'disminución de pliegues'); masS(/mosaico|empedrad/, 'patrón en mosaico'); masS(/fisur/, 'fisuras'); masS(/nodular/, 'nodularidad'); masS(/atrofia (?:de (?:las )?)?vellos|vellosidades (?:[a-z]+ ){0,2}(?:atrofi|acortad|aplanad|ausent)/, 'atrofia vellositaria'); if (sgn.length) { pv.vals.signos = sgn; pv.desc.push(sgn.join(', ')); } }
  // «resecada con mucosectomía en piecemeal», «…con EMR» sin decir si fue en bloque (v1.2.80)
  if (/^(?:EMR|ESD)$/.test(pv.vals.manejo || '')) { if (/\bpiece ?meal\b|\bfragmentad|\b(?:en|por) (?:\d+|dos|tres|cuatro|cinco|seis|siete|ocho|varios|multiples|muchos)? ?(?:fragmentos|partes|trozos|piezas)\b/.test(raw)) { if (pv.vals.manejo === 'EMR') { pv.vals.manejo = 'EMRp'; delete pv.vals.bloque; } else { pv.vals._sb = 1; pv.vals.bloque = 'fragmentada'; } } else if (/\ben bloque\b/.test(raw)) delete pv.vals.bloque; else { pv.vals._sb = 1; pv.vals.bloque = ''; } }
  // lo que se inyecta para elevar: solo lo dicho (v1.2.80)
  var fIn = (F.fields || []).filter(function (f) { return f.id === 'inyeccion' && f.type === 'multi'; })[0];
  if (fIn && /^(?:EMRp?|ESD)$/.test(pv.vals.manejo || pv.vals.reseccion || '')) {
    var dIn = /\binyec|\bse inyecta/.test(raw), aI = Array.isArray(pv.vals.inyeccion) ? pv.vals.inyeccion.slice() : []; if (dIn) pv.vals._iny = 1;
    if (dIn && /\bsuero\b|\bsalin[oa]\b|\bsf\b/.test(raw) && aI.indexOf('suero fisiológico') < 0) aI.unshift('suero fisiológico'); pv.vals.inyeccion = aI;
  }
  // «se coagulan los márgenes con punta de asa», «ablación de los bordes con APC»
  if ((F.fields || []).some(function (f) { return f.id === 'margen'; }) && /\b(?:coagul|ablacion|electrocoagul|tratamiento|tratan?|fulgur|stsc)[a-z]*\b[^.;]{0,30}\b(?:borde|margen)|\b(?:borde|margen)(?:es|s)? (?:se )?(?:coagul|tratad|fulgur)|\bstsc\b/.test(raw)) { if (/punta (?:de |del )?asa|\bstsc\b|snare ?tip/.test(raw)) { pv.vals.margen = 'STSC'; if (!/sangr|hemorr/.test(raw)) delete pv.vals.hemostasia; } else if (/argon|\bapc\b/.test(raw)) pv.vals.margen = 'APC'; if (pv.vals.margen) { delete pv.vals.wasp; } }
  // «se controla el sangrado con clips», «sangrado inmediato que cede solo»: el lecho y con qué se trató (v1.2.80)
  if ((F.fields || []).some(function (f) { return f.id === 'lecho' && optsList(f).some(function (o) { return o.v === 'sangrado controlado'; }); }) && (pv.vals.reseccion || pv.vals.manejo) && !/^no$/.test(pv.vals.reseccion || pv.vals.manejo)) {
    var hSg = /\b(?:control|cohib|deten|detien|trat)\w*(?: el| este| dicho| la)? (?:sangrado|hemorragia)|\b(?:sangrado|hemorragia)\b[^.;]{0,70}?\b(?:control|cohib|trat|detien|deten)\w*|\bhemostasia (?:[a-z]+ ){0,2}(?:con|mediante|por)\b/.exec(raw), hAu = !hSg && /\bsangrado\b[^.;]{0,50}?\b(?:autolimitad|cede|cesa|se detiene|espontane)/.test(raw), hNo = hSg && /\b(?:no|sin)\b[^,;.]{0,25}$/.test(raw.slice(0, hSg.index)) || hSg && /\bno (?:se )?(?:logra|cede|control)/.test(hSg[0]);
    if (hSg && !hNo) { var hq = raw.slice(hSg.index); pv.vals.lecho = 'sangrado controlado'; pv.vals.hemostasia = /\b(?:hemo)?clips?\b/.test(hq) ? 'clips' : /adrenalina|epinefrina/.test(hq) ? 'adrenalina' : /punta (?:de|del) asa/.test(hq) ? 'punta de asa' : /pinza (?:coagul|calient|hemost|de coag)|coagrasper/.test(hq) ? 'pinza coagulante' : /\bargon|\bapc\b/.test(hq) ? 'APC' : ''; }
    else if (hAu) { pv.vals.lecho = 'sangrado autolimitado'; delete pv.vals.hemostasia; }
    if (hSg && !hNo || hAu) for (var gl = guess.length - 1; gl >= 0; gl--) if (/^(?:Lecho|Hemostasia)/.test(guess[gl])) guess.splice(gl, 1);
  }
  if ((F.fields || []).some(function (f) { return f.id === 'lecho' && optsList(f).some(function (o) { return o.v === 'tratado'; }); }) && (/^(?:pinza|asaf|asac|emr|esd)/.test(pv.vals.tx || '') || /\bmucosect|\bemr\b|\besd\b|\breseca|\bpolipect|\bextirp/.test(raw))) {
    var eSg = /\b(?:control|cohib|deten|detien|trat)\w*(?: el| este| dicho| la)? (?:sangrado|hemorragia)|\b(?:sangrado|hemorragia)\b[^.;]{0,70}?\b(?:control|cohib|trat|detien|deten)\w*|\bhemostasia (?:[a-z]+ ){0,2}(?:con|mediante|por)\b/.exec(raw), eAu = !eSg && /\bsangrado\b[^.;]{0,50}?\b(?:autolimitad|cede|cesa|se detiene|espontane)/.test(raw);
    if (eSg && !/\b(?:no|sin)\b[^,;.]{0,25}$/.test(raw.slice(0, eSg.index)) && !/\bno (?:se )?(?:logra|cede|control)/.test(eSg[0])) { var eq = raw.slice(eSg.index), eH = []; pv.vals.lecho = 'tratado'; if (/adrenalina|epinefrina/.test(eq)) eH.push('inyección de adrenalina diluida'); if (/coagrasper|pinza (?:coagul|calient|hemost|de coag)/.test(eq)) eH.push('coagulación con pinza hemostática (coagrasper)'); pv.vals.hemo = eH; if (/\bclips?\b|hemoclip/.test(eq)) { pv.vals._hcl = 1; var eN = /\b(\d+|un|dos|tres|cuatro|cinco) (?:hemo)?clips?\b/.exec(eq); if (eN) pv.vals.clips = +eN[1] || { un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 }[eN[1]]; } pv.desc.push('sangrado controlado'); }
    else if (eAu) { pv.vals.lecho = 'autolimitado'; pv.desc.push('sangrado autolimitado'); }
    if (eSg || eAu) for (var ge = guess.length - 1; ge >= 0; ge--) if (/^(?:Lecho|Hemostasia)/.test(guess[ge])) guess.splice(ge, 1);
  }
  if (F.id === 'les_adenoma_duodenal' && !/adenoma|ampul|ampol|papil/.test(raw)) pv.vals.imp = /polip/.test(raw) ? 'pol' : 'les';
  if (F.id === 'hem_varices_eso' && pv.vals.cordones === '4' && /\b(?:4|cuatro) cordones\b/.test(raw) && !/\bo mas\b|mas de|al menos/.test(raw)) pv.vals._c4 = 1; /* «4 cordones» no es «4 o más» (v1.2.80) */
  // «polipectomía con mucosectomía», «se realiza EMR» en esófago, estómago o duodeno: la técnica dicha es la elegida (v1.2.80)
  var fTx = (F.fields || []).filter(function (f) { return f.id === 'tx'; })[0], mTx = fTx && !pv.vals.tx && /\b(?:(mucosectomia|emr|rme)|diseccion (?:endoscopica )?(?:de la )?submucosa|esd|dse)\b/.exec(raw); if (mTx && !/\b(?:no|para|candidat\w*|deriva\w*|sug(?:ier|er)\w*|program\w*|agend\w*|post|previ[ao]|cicatri\w*|eventual|posible|planific\w*|coordin\w*|recom\w*|propon\w*|plantea|amerita|requiere|indica|pendientes?|susceptible|tributari[oa]|debe|queda)\b/.test(raw.slice(Math.max(0, mTx.index - 40), mTx.index)) && !/^ (?:previ|antigu|en (?:otro|segundo)|diferid|electiv)/.test(raw.slice(mTx.index + mTx[0].length))) { var kTx = mTx[1] ? 'emr' : 'esd'; if (optsList(fTx).some(function (o) { return o.v === kTx; })) { pv.vals.tx = kTx; pv.desc.push(kTx.toUpperCase()); } }
  if (F.id === 'x_ileocecal' && !own(pv.vals, 'cuantas')) pv.vals.cuantas = /\bulceras\b/.test(raw) || !/\bulcera\b/.test(raw) ? 'varias' : 'una';
  // «3 cordones varicosos en tercio distal», «várices en tercio medio y distal»: hasta dónde llegan (v1.2.80)
  if (F.id === 'hem_varices_eso') { var sV = /\b(primera|segunda|tercera|cuarta|quinta|sexta|\d{1,2}(?:ra|da|ta|a)?) sesion|\bsesion (?:n ?[°º]? ?|numero |# ?)?(\d{1,2})\b/.exec(raw); if (sV) pv.vals.sesion = { primera: 1, segunda: 2, tercera: 3, cuarta: 4, quinta: 5, sexta: 6 }[sV[1]] || parseInt(sV[1] || sV[2], 10); else delete pv.vals.sesion; } /* «en los tres tercios» escribía «sesión n° 3» (v1.2.80) */
  // «erosiones en antro (3)»: la cantidad o los milímetros, se pregunta; nunca «3mm» por su cuenta
  var pN = /\(\s*(?:n\s*=?\s*|x\s*)?(\d{1,2})\s*\)/.exec(src || ''); if (pN && own(pv.vals, 'size') && +pv.vals.size === +pN[1] && !new RegExp('(?:^|[^\\d.,])' + pN[1] + '\\s*(?:mm|cm|mil[ií]m|cent[ií]m)', 'i').test(src)) { delete pv.vals.size; pv.desc = pv.desc.filter(function (d) { return !new RegExp('^' + pN[1] + ' ?mm').test(d); }); guess.push('«(' + pN[1] + ')»: ¿es la cantidad o son milímetros? Elígelo en la tarjeta'); }
  if (F.id === 'hem_varices_eso' && !pv.vals.ext) { if (/\b(?:tres|todos los) tercios\b|\btercios? (?:superior|proximal)|en toda su extension/.test(raw)) pv.vals.ext = 'los tres tercios'; else if (/\btercios? medio(?:,| y| e| hasta(?: el)?)? (?:tercio )?(?:distal|inferior)|\btercios? (?:distal|inferior) (?:y|hasta(?: el)?) (?:tercio )?medio/.test(raw)) pv.vals.ext = 'tercios medio e inferior'; else if (/\btercio (?:distal|inferior)|\besofago (?:distal|inferior)/.test(raw)) pv.vals.ext = 'tercio inferior'; }
  if (F.id === 'est_billroth' && !own(pv.vals, 'tipo')) { var bT = /\bbillroth (ii|i|2|1)\b/.exec(raw); if (bT) pv.vals.tipo = /^(?:ii|2)$/.test(bT[1]) ? 'II' : 'I'; else if (/\by de roux\b/.test(raw)) pv.vals.tipo = 'Roux'; }
  if (F.id === 'est_billroth' && pv.vals['muñon'] === 'gastritis' && !/gastritis|eritem|edema|congest|reflujo|hiperem|inflam|friab/.test(raw)) pv.vals['muñon'] = 'normal'; /* «muñón gástrico sin lesiones» escribía gastritis de muñón (v1.2.80) */
  if ((F.fields || []).some(function (f) { return f.id === 'distr' && optsList(f).some(function (o) { return o.v === 'pangastritis'; }); }) && /\b(?:antr(?:o|al)(?: ?,| y| e)(?: (?:del?|en|el))* (?:cuerpo|corporal)|(?:cuerpo|corporal)(?: ?,| y| e)(?: (?:del?|en|el))* antr(?:o|al)|antrocorporal|antro ?-? ?corporal|pangastri)/.test(raw)) { pv.vals.distr = 'pangastritis'; pv.desc = pv.desc.filter(function (d) { return !/^(?:antral|corporal)$/.test(norm(d)); }); pv.desc.push('antro y cuerpo'); } /* «antral y corporal» quedaba solo antral (v1.2.80) */
  if (F.id === 'x_pliegues_gigantes') { var rA = /\b(?:respet\w*|sin compromiso|indemn\w*|sin comprometer)[a-z ]{0,20}antro\b|\bantro (?:respetado|indemne|normal)\b/.test(raw), dC = /\bcuerpo\b|\bcorporal/.test(raw), dF = /\bfondo\b|\bfundic/.test(raw), dA = !rA && /\bantro\b|\bantral/.test(raw); if (dC || dF || dA) pv.vals.distr = dC && dF && !dA ? (rA ? 'cuerpo' : 'cuerpo y fondo') : dC && !dA && !dF ? 'solo cuerpo' : dF && !dA && !dC ? 'fondo' : dA && !dC && !dF ? 'antro' : dC && dA && dF ? 'difuso' : ''; if (dC || dF || dA) for (var gi = guess.length - 1; gi >= 0; gi--) if (/^«[^»]*(?:cuerpo|corporal|fondo|f[uú]ndic|antr)[^»]*» → /i.test(guess[gi])) guess.splice(gi, 1); } // «en cuerpo» escribía «cuerpo y fondo, con respeto del antro» (v1.2.80)
  if (F.id === 'col_polipos_mult' && /\b(?:(?:se )?(?:resec|extirp|extra[ei])\w*|polipectomia de)(?: solo| solamente| unicamente)? (?:el|la|al) (?:(?:polipo|lesion) )?(?:mas grande|mayor|de mayor tamano)\b|\bsolo (?:se )?(?:resec|extirp|extra[ei])\w* (?:el|la) (?:mas grande|mayor)\b/.test(raw)) { pv.vals.reseccion = ''; pv.vals.recup = ''; if (!isEmpty(pv.vals.smin) && isEmpty(pv.vals.smax)) { pv.vals.smax = pv.vals.smin; pv.vals.smin = ''; } guess.push('Dijiste que se reseca solo el mayor: anótalo como un pólipo aparte, con su técnica'); } // no se resecaron todos (v1.2.80)
  if (F.id === 'eso_eoe') { if (/\berefs\b/.test(raw)) raw = LX.words2num(raw); erefs(pv.vals, raw); if (/\berefs\b[^.;]{0,12}\d/.test(raw) && pv.vals.edema === '') guess.push('EREFS: di los cinco ítems (E, R, E, F, S); el total solo no alcanza'); }
  if (F.id === 'eso_schatzki' && /\banillos\b/.test(raw) && !/schatzki/.test(raw)) guess.push('Dijiste «anillos»: ¿es un anillo de Schatzki o son los de una esofagitis eosinofílica?');
  if (!pv.vals.forrest && (F.fields || []).some(function (f) { return f.id === 'forrest'; }) && /\b(?:sangrado activo|sangrante|sangrando|sangra activamente|sangrado (?:en|a) (?:napa|chorro|jet))\b/.test(raw) && !/\b(?:sin|no|ni)\b[^.;,]{0,25}sangra/.test(raw)) { delete pv.vals.coag; var fo = /\b(?:en|a) (?:chorro|jet)\b|pulsatil/.test(raw) ? 'Ia' : /\b(?:en|a) napa\b|babeante|rezum/.test(raw) ? 'Ib' : ''; if (fo) { pv.vals.forrest = fo; pv.vals._fd = 1; pv.desc.push('Forrest ' + fo); } else guess.push('Con sangrado activo: ¿en chorro (Forrest Ia) o en napa (Forrest Ib)?'); }
  (F.fields || []).forEach(function (f) {
    if (f.nulo && !own(pv.vals, f.id)) { pv.vals[f.id] = nuloDe(f, raw); return; }
    if (f.id === 'adr_dil' && !own(pv.vals, f.id)) { pv.vals.adr_dil = DILU && optsList(f).map(function (o) { return o.v; }).filter(function (v) { return v === '1:' + DILU + '.000'; })[0] || ''; return; }
    if (own(pv.vals, f.id) || !(own(BLANK, f.id) || extra.indexOf(f.id) >= 0 || f.type === 'num' || f.type === 'size')) return;
    // "no recuperado / recuperado": hubo resección; la técnica no dicha queda la habitual, pero se avisa
    if (f.id === 'reseccion' && own(pv.vals, 'recup')) { var dr = defOf(f, S.id); if (!isEmpty(dr)) guess.push('Técnica de resección no dictada: quedaría «' + dr + '»'); return; }
    var isL = f.type === 'loc' || f.type === 'locs';
    if (isEmpty(defOf(f, S.id)) && !isL) return;
    // "úlcera bulbar", "pólipo en cuerpo": el sitio general dicho, sin la cara o el tercio por defecto
    if (isL) { var gw = / (bulbo|bulbar) /.test(full) ? 'bulbo' : / cuerpo /.test(full) ? 'cuerpo' : '', g = gw ? genLoc([gw], f, S.id) : ''; if (g) { pv.vals[f.id] = f.type === 'locs' ? [g] : g; pv.desc.push(g); return; } }
    pv.vals[f.id] = f.type === 'locs' || f.type === 'multi' ? [] : f.type === 'bool' ? false : f.type === 'num' || f.type === 'size' ? '' : '';
    blanked.push(f);
  });
  // sin resección dicha no hay pieza: sin esto el frasco automático de la pieza aparecería igual
  if (pv.vals.reseccion === '' && !own(pv.vals, 'recup') && (F.fields || []).some(function (f) { return f.id === 'recup'; })) { pv.vals.recup = ''; blanked.push({ id: 'recup', label: 'Pieza recuperada', type: 'chips', default: 'sí' }); }
  if (!blanked.length) return;
  var t = ''; try { t = resolver(sec).preview(top) || ''; } catch (e) { t = 'undefined'; }
  if (/undefined|NaN|\bnull\b|\[object/.test(t)) {
    blanked.forEach(function (f) { delete pv.vals[f.id]; });
    guess.push('Valores habituales no dictados: ' + blanked.map(function (f) { var d = defOf(f, S.id); return (f.label || f.id) + ' «' + (Array.isArray(d) ? d.join(', ') : d) + '»'; }).join(', '));
    return;
  }
  // colon sin segmento: el texto diría solo «en colon»
  if (S.id === 'colon' && !(F.id === 'cb_isquemica' && pv.vals.dist === 'derecha') && blanked.some(function (f) { return f.type === 'loc' || f.type === 'locs'; })) guess.push('Falta el segmento del colon (quedaría «en colon»)');
}
// colitis ulcerosa: la extensión es el segmento más proximal dicho ("recto y sigmoides" = hasta sigmoides, E2)
var EXT_ORD = ['recto inferior', 'recto medio', 'recto superior', 'unión rectosigmoidea', 'colon sigmoides', 'colon descendente', 'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];
function eiiExtent(top, res) {
  var F = top.it.f; if (F.id !== 'eii_cu') return;
  var pv = ensurePv(top), t = ' ' + (res.full || res.q) + ' ', best = -1;
  if (!/ estenosis /.test(t)) delete pv.vals.est_loc;
  var s0 = norm(res.src || ''); if (/\bhasta (?:el )?ciego\b/.test(s0) && !/pancolitis/.test(s0) && (/\bhasta (?:los )?\d+ ?cm\b/.test(s0) || /\b(?:resto|normal(?:es)?|sin (?:otras )?(?:lesiones|alteraciones)|se (?:llega|progresa|avanza|explora|intuba)|examen|colonoscopia|completa)\b[a-z ,]{0,25}\bhasta (?:el )?ciego\b/.test(s0))) t = t.replace(/ (?:hasta )?(?:el )?ciego /g, ' '); // «hasta 40 cm…, resto normal hasta ciego»: el ciego es hasta dónde se llegó (v1.2.80)
  if (/ (pancolitis|todo el colon|colon completo|hasta (el )?ciego) /.test(t)) best = 10;
  [[/ sigmoides /, 4], [/ descendente /, 5], [/ angulo esplenico /, 6], [/ transverso /, 7], [/ angulo hepatico /, 8], [/ ascendente /, 9], [/ ciego /, 10], [/ (rectosigmoidea|rectosigmoides) /, 3]].forEach(function (p) { if (p[0].test(t)) best = Math.max(best, p[1]); });
  if (best < 0 && / (proctitis|solo (el )?recto|limitad[oa] al recto|recto) /.test(t)) best = 2;
  // Montreal dicho con palabras: "extensa"/"pancolitis" E3, "izquierda" E2, "proctitis" E1 (sin inventar el segmento)
  var mo = / (pancolitis|extensa|extensiva) /.test(t) ? 'E3' : / (izquierda|distal) /.test(t) ? 'E2' : / proctitis /.test(t) ? 'E1' : '';
  if (mo && best < 0) { pv.vals.montreal = mo; pv.vals.hasta = mo === 'E1' ? 'recto superior' : ''; pv.desc.push('Montreal ' + mo); return; }
  if (best >= 0 && res.guess) for (var gi = res.guess.length - 1; gi >= 0; gi--) if (/^«[^»]*» → (recto|colon|angulo|union|ciego)/.test(res.guess[gi])) res.guess.splice(gi, 1);
  if (best >= 0) { pv.vals.hasta = EXT_ORD[best]; pv.desc = pv.desc.filter(function (d) { return !/recto|sigmoides|colon|angulo|ángulo|ciego/i.test(d); }); pv.desc.push('hasta ' + EXT_ORD[best]); }
  else if (pv.vals.hasta) delete pv.vals.hasta;
}
// LST: el subtipo solo si se dijo completo ("no granular" a secas no elige entre plano elevado y pseudodeprimido)
function lstType(top, res) {
  if (top.it.f.id !== 'col_lst') return;
  var pv = ensurePv(top), t = ' ' + (res.full || res.q) + ' ', v = '', g = '';
  if (/ nogranular /.test(t)) { v = / (pseudodeprimid\w*|pd) /.test(t) ? 'LST-NG-PD' : / (plan[oa]s? elevad\w*|fe) /.test(t) ? 'LST-NG-FE' : ''; if (!v) g = 'LST no granular: ¿plano elevado (FE) o pseudodeprimido (PD)?'; }
  else if (/ granular /.test(t)) { v = / (nodular|mixt[oa]|nm) /.test(t) ? 'LST-G-NM' : / (homogene\w*|h) /.test(t) ? 'LST-G-H' : ''; if (!v) g = 'LST granular: ¿homogéneo (H) o nodular mixto (NM)?'; }
  if (v) { pv.vals.tipo = v; pv.desc.push(v); } else if (g) { pv.vals.tipo = ''; res.guess.push(g); }
}
// "se tatúa": marca de la lesión anterior (campo tatuaje) o, sin lesión que lo admita, marcación con tinta china
function tattoo(items, src, sec) {
  var pt = lastFind(items, function (x) { return (x.r.it.f.fields || []).some(function (f) { return f.id === 'tatuaje'; }); });
  // «se tatúa 3 cm distal a la lesión»: el lado y la distancia dichos (v1.2.80)
  if (pt) { var tf0 = (pt.r.it.f.fields || []).filter(function (f) { return f.id === 'tatuaje'; })[0], V0 = {}; if (tf0.show) { (pt.r.it.f.fields || []).forEach(function (f) { V0[f.id] = defOf(f, pt.sec); }); try { if (!tf0.show(Object.assign(V0, ensurePv(pt.r).vals), {})) { var enL = pt.r.pv.vals.loc; pt = null; } } catch (e) { } } } // el pólipo resecado no escribe su tatuaje: va como marcación con tinta china (v1.2.80)
  var ns = LX.words2num(norm(src)), la = /\bdistal\b/.test(ns) && /\bproximal\b/.test(ns) ? 'distal y proximal' : /\bdistal\b/.test(ns) ? 'distal' : /\bproximal\b/.test(ns) ? 'proximal' : '', dcm = /\b(\d+(?:[.,]\d+)?) ?(?:cms?|centimetros?)\b/.exec(ns);
  if (pt) {
    var tf = (pt.r.it.f.fields || []).filter(function (f) { return f.id === 'tatuaje'; })[0], pv = ensurePv(pt.r);
    if (tf.type === 'bool') { pv.vals.tatuaje = true; pv.desc.push('tatuaje'); refreshText(pt); }
    else if (la && optsList(tf).some(function (o) { return o.v === la; })) { pv.vals.tatuaje = la; pv.desc.push('tatuaje ' + la); refreshText(pt); }
    else pt.guess.push('Tatuaje dicho: elige distal/proximal en la tarjeta del informe');
    if (dcm && (pt.r.it.f.fields || []).some(function (f) { return f.id === 'tat_cm'; })) { pv.vals.tat_cm = +dcm[1].replace(',', '.'); refreshText(pt); } else if (dcm) pt.guess.push('Distancia del tatuaje, «' + dcm[1] + ' cm»: anótala en Procedimientos');
    pt.src += ', ' + src; return;
  }
  var tt = makeFind(secOk('col_proc') ? 'col_proc' : 'eda_proc', 'tx_tatuaje', {});
  if (tt) { if (enL) tt.pv.vals.loc = enL; if (la) tt.pv.vals.rel = la === 'distal y proximal' ? 'ambos' : la; if (dcm) tt.pv.vals.dist = +dcm[1].replace(',', '.'); audit(tt, { q: '', full: '' }, [], tt.it.s.id); items.push(cardOf(tt, src, tt.it.s.id, '')); }
}
// hallazgo concreto del catálogo (para estados: examen incompleto, duodeno no evaluado, tatuaje)
function makeFind(secId, fid, vals) {
  var Fd = FINDD(fid); if (!Fd || !secOk(secId)) return null;
  var r = (tryRes(secId, norm(Fd.label).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim()) || []).filter(function (x) { return !x.it.act && x.it.f.id === fid && x.it.s.id === secId; })[0];
  if (!r) return null;
  r.pv = { vals: vals || {}, desc: [], used: {} }; return r;
}
function cardOf(r, src, sec, q, extra) { var it = Object.assign({ kind: r.it.act ? 'act' : 'find', anch: true, named: 'label', r: r, alts: [], guess: [], drop: [], src: src, q: q || '', sec: sec }, extra || {}); refreshText(it); return it; }
// lo negado que nombra un hallazgo (para la tarjeta informativa y el copiloto)
function negContent(w) { return clinical(w) && !GENERIC[w] && !isLocWord(w) && !/^(cm|mm|min)$/.test(w); }
var SIN_FIELD = [[/^(signos de )?varices( esofagicas)?( ni gastricas)?$/, 'esofago', 'sinVarices', 'Sin várices esofágicas ni gástricas']];
// escalas que solas no bastan para el hallazgo completo ("Mayo 2" sin extensión, "Forrest 3" sin sitio)
var NEED = { mayo: function (top) { return top.pv && top.pv.vals && (top.pv.vals.hasta || /^E[123]$/.test(top.pv.vals.montreal || '')) ? '' : 'Mayo sin extensión: di hasta dónde llega (recto, sigmoides, ángulo esplénico…)'; },
  forrest: function (top, ctx, rest) { return /^(estomago|duodeno|esofago)$/.test(ctx.sec || '') || locSec(rest, '') ? '' : '¿Úlcera gástrica o duodenal? Di el sitio'; },
  sakita: function (top, ctx, rest) { return /^(estomago|duodeno)$/.test(ctx.sec || '') || locSec(rest, '') ? '' : '¿Úlcera gástrica o duodenal? Di el sitio'; } };
var MOTIVO = [[/\b(preparacion|restos fecales|deposiciones)\b/, /^prep/], [/\bangulacion\b/, /^angul/], [/\b(asas?|dolicocolon|redundante)\b/, /^dolico/], [/\bestenosis\b/, /^esten/], [/\b(neoplasia|masa|tumor|lesion) (obstructiva|estenosante)\b|\bobstructiva\b/, /^lesion/], [/\b(intolerancia|dolor|tolera|(?:mala|poca|escasa|baja|regular|falta de|pobre) tolerancia|intolerante|disconfort|molestias)\b/, /^intoler/], [/\bperforacion\b/, /^riesgo/]];
var HASTA_W = [[/\brecto\b/, 'recto'], [/\bsigmoides\b/, 'colon sigmoides'], [/\bdescendente\b/, 'colon descendente'], [/\bangulo esplenico\b/, 'ángulo esplénico'], [/\btransverso\b/, 'colon transverso'], [/\bangulo hepatico\b/, 'ángulo hepático'], [/\bascendente\b/, 'colon ascendente']];

// ---- intérprete local (dictado-ia.js): candidatos del buscador, campos reales y la tarjeta que resulta ----
function iaCard(src, ctx, hn) {
  if (!secOk(hn.sec)) return false;
  var r = makeFind(hn.sec, hn.fid, JSON.parse(JSON.stringify(hn.vals || {}))); if (!r) return false;
  var q = prep(src), guess = (hn.guess || []).slice();
  Object.keys(hn.vals || {}).forEach(function (k) { var v = hn.vals[k], f = (r.it.f.fields || []).filter(function (x) { return x.id === k; })[0]; if (f && v !== '' && !(Array.isArray(v) && !v.length)) r.pv.desc.push(Array.isArray(v) ? v.join(', ') : String(v)); });
  audit(r, { q: q, full: q }, guess, hn.sec, src);
  var it = cardOf(r, src, hn.sec, q, { guess: guess, ia: true });
  ctx.items.push(it); if (!ctx.sec) ctx.setSec(hn.sec);
  return true;
}
function iaCands(src, sec) {
  resReset();
  var q = stripLead(prep(src)), out = [], seen = {};
  var add = function (res) { (res && res.r || res || []).forEach(function (x) { if (!x || !x.it || x.it.act || !x.it.f || !x.it.s || seen[x.it.f.id] || !secOk(x.it.s.id)) return; seen[x.it.f.id] = 1; out.push({ fid: x.it.f.id, sec: x.it.s.id, label: x.it.f.label, secTitle: x.it.s.title }); }); };
  if (!q) return out;
  var ls = locSec(q, sec);
  add(resolveLoose(ls, q)); if (ls) add(resolveLoose('', q));
  q.split(' ').filter(nounWord).forEach(function (w) { add(tryRes(ls, w)); add(tryRes('', w)); });
  return out;
}
function iaFields(fid, sec) {
  var F = FINDD(fid), S = SECD(sec); if (!F) return [];
  return (F.fields || []).map(function (f) {
    var o = { id: f.id, label: f.label || f.id, type: f.type, unit: f.unit || '', options: Array.isArray(f.options) ? f.options : [] };
    if ((f.type === 'loc' || f.type === 'locs') && !o.options.length && S && Array.isArray(S.locations)) o.options = S.locations;
    return o;
  });
}
// Una frase (grupo) → tarjetas. ctx: { items, sec, LRN, setSec }
// una frase que el análisis no pudo leer queda como tarjeta «No entendido» y no bota el examen entero
function interpret(src, ctx) {
  var n0 = ctx.items.length;
  // el intérprete local (dictado-ia.js) ya respondió por esta frase: su hallazgo, con las mismas reglas de ámbar
  var hn = UI.dxIA && UI.dxIA.hint ? UI.dxIA.hint(src) : null;
  if (hn) { try { if (iaCard(src, ctx, hn)) return; } catch (e) { ctx.items.length = n0; } }
  try { return interpret0(src, ctx); } catch (e) {
    ctx.items.length = n0;
    try { console.warn('dictado: frase no analizada', e); } catch (e2) { }
    ctx.items.push({ kind: 'bad', src: src, sec: ctx.sec, q: norm(src), lk: '' });
  }
}
// Preparación y alcance dichos con palabras (v1.2.79): antes quedaban sin leer y el informe seguía diciendo «Boston 9 (adecuada)» y «hasta ciego».
// «Preparación regular» no es un número: Boston queda por llenar, salvo que el médico ya lo haya dicho. Devuelve lo que queda de la frase.
var P_MAL = '(?:muy )?(?:mala|regular|inadecuada|suboptima|insuficiente|deficiente|pobre|sucia|parcial)', P_BIEN = '(?:muy )?(?:buena|adecuada|optima|excelente|satisfactoria|suficiente)';
var P_COLA = '(?: con (?:abundantes?|escasos?|moderados?|algunos)? ?(?:restos?|residuos?|contenido|deposiciones|liquido) ?(?:de )?(?:liquid[oa]s?|fecal(?:es)?|solid[oa]s?|semiliquid[oa]s?|semisolid[oa]s?|biliosos?|turbios?|deposiciones|heces)?(?: (?:y )?(?:liquid[oa]s?|fecal(?:es)?|solid[oa]s?|semisolid[oa]s?))?)?';
var PREPW = new RegExp('(?:^|\\b)(por |debido a )?(?:una? |la |con )*(?:(?:preparacion|limpieza)(?: (?:del?|la|el|colon|colonica|intestinal|calidad|fue|es|esta|resulta|se ve|se considera|era))* (' + P_MAL + '|' + P_BIEN + ')|(' + P_MAL + '|' + P_BIEN + ') (?:preparacion|limpieza)(?: (?:del?|colon|colonica|intestinal))*)' + P_COLA + '(?![a-z])');
var ALC_W = '(?:se|con|el|la|un|una|lo|del?|introduce|introdujo|introducimos|inserta|rectosigmoidoscopia|sigmoidoscopia|rectoscopia|proctoscopia|corta|corto|breve|parcial|limitad[ao]|flexible|izquierda|avanza|avanzamos|avanzando|avanzo|progresa|progresamos|progresando|progreso|llega|llegamos|llegando|llego|llegar|avanzar|progresar|pasa|ingresa|ingresamos|asciende|logra|logramos|logrando|explora|exploramos|explorado|realiza|realizada|efectua|efectuada|colonoscopia|colonoscopio|endoscopio|endoscopia|videocolonoscopio|equipo|examen|estudio|exploracion|eda|edb|vcc|veda|completo|completa|larga|total|via|anal|oral|rectal|por|bajo|vision|directa|solo|solamente|facilmente|sin|dificultad|dificultades)';
var ALC = new RegExp('^((?:' + ALC_W + ' )*)(hasta|a|al|intubacion|intuba|intubamos|alcanza|alcanzamos|alcanzando|alcanzo)((?: (?:el|la|al?|del?|polo|fondo|colon|valvula|neo))*) (ciego|cecal|ileocecal|anastomosis (?:ileocol(?:on)?ica|ileotransversa|ileorrectal)(?:,? (?:y |de aspecto |de caracteristicas |que se observa )?(?:normal(?:es)?|permeable|amplia|indemne|sana|conservada))*|ileon(?: terminal| distal)?|recto|rectosigmoides|sigmoides|descendente|angulo esplenico|transverso|angulo hepatico|ascendente|bulbo(?: duodenal)?|(?:segunda|tercera|2a?|3a?) porcion(?: (?:del? )?duoden(?:al|o))?|d ?[123]|duodeno)(?: (?:proximal|medio|distal))?(?:,? donde se (?:(?:decide|decidio|debe|debio) )?(?:suspende|detiene|interrumpe|finaliza|termina|suspender|detener|interrumpir|finalizar|terminar|no progresar(?: mas)?|no avanzar(?: mas)?)(?: (?:el )?(?:examen|estudio|procedimiento))?)?(?: (?:sin (?:dificultad(?:es)?|incidentes|problemas)|con facilidad|facilmente|identificando .*|visualizando .*|reconociendo .*|y se (?:identifica|reconoce|visualiza)n? (?:la |el )?(?:valvula|orificio).*))?((?: (?:por|debido a) .*)?)$');
function dichoGeneral(q0, src, ctx) {
  if (/\bincompleto\b|\bnoeval\b/.test(q0) && !secOk('col_datos')) return q0;
  var col = secOk('col_datos'), items = ctx.items, m, bv = { bost_d: '', bost_t: '', bost_i: '' };
  var alc = function (q) {
    // «se avanza hasta 35 cm del margen anal», «rectosigmoidoscopia hasta 40 cm»: no se llegó a ciego; los cm son lo insertado (v1.2.80)
    var hc = col && q.match(new RegExp('^((?:' + ALC_W + ' )*)hasta (?:los |unos |aproximadamente |aprox )*(\\d+) ?cm(?: (?:del|desde el) (?:margen|borde) anal)?$'));
    if (hc && +hc[2] <= 60) { items.push(cardOf(fieldAct('col_datos', { alcance: 'incompleto', hasta: '', insercion: +hc[2] }, 'Examen incompleto · hasta ' + hc[2] + ' cm'), src, 'col_datos', q)); return true; }
    if (col && /^(?:recto)?sigmoidoscopia(?: (?:flexible|corta|breve|izquierda))*$/.test(q)) { items.push(cardOf(fieldAct('col_datos', { alcance: 'incompleto', hasta: 'colon sigmoides', motivo: '' }, 'Rectosigmoidoscopia · hasta colon sigmoides'), src, 'col_datos', q)); return true; }
    var a = q.match(ALC); if (!a) return false;
    if (/^(a|al)$/.test(a[2]) && !/\b(llega|llegamos|llegando|llego|llegar|avanza|progresa|pasa|ingresa|(?:video)?colonoscopia)\b/.test(a[1])) return false; // «a sigmoides» suelto es solo el sitio
    var w = a[4], por = a[5] || '', act = null, L = '';
    if (/^(bulbo|duodeno|segunda|tercera|2a?|3a?|d ?[123])/.test(w)) {
      if (!secOk('duodeno')) return false;
      var d = /^(tercera|3|d ?3)/.test(w) ? '3ª porción' : /^(?:bulbo|d ?1)/.test(w) ? 'bulbo' : /^duodeno/.test(w) ? '' : '2ª porción'; if (!d) return false;
      items.push(cardOf(fieldAct('duodeno', { alcance: d }, 'Alcance → hasta ' + (d === 'bulbo' ? 'bulbo duodenal' : d + ' duodenal')), src, 'duodeno', q)); return true;
    }
    if (!col) return false;
    if (/^anastomosis/.test(w)) { act = { alcance: 'anastomosis', anast_tipo: /rectal/.test(w) ? 'ileorrectal' : 'ileocólica' }; L = 'Alcance → anastomosis ' + act.anast_tipo; } // «se llega a anastomosis ileocólica» (v1.2.80)
    else if (/^ileon/.test(w)) { act = { alcance: 'ciego', ileo: 'Sí' }; L = 'Alcance → ciego, con ileoscopia'; }
    else if (/^(ciego|cecal|ileocecal)/.test(w)) { act = { alcance: 'ciego' }; L = 'Alcance → ciego'; }
    else {
      var MO = DXS.secField('col_datos', 'motivo'), HA = DXS.secField('col_datos', 'hasta'), ha = '', mo = '';
      HASTA_W.some(function (x) { if (!x[0].test(w)) return false; var o = HA && optsList(HA).filter(function (o) { return norm(o.v) === norm(x[1]); })[0]; if (o) ha = o.v; return true; });
      if (!ha) return false;
      if (por) MOTIVO.some(function (x) { if (!x[0].test(por)) return false; var o = MO && optsList(MO).filter(function (o) { return x[1].test(o.l); })[0]; if (o) mo = o.v; return !!o; });
      act = { alcance: 'incompleto', hasta: ha, motivo: mo }; L = 'Examen incompleto · hasta ' + ha + (mo ? ' · ' + mo : '');
      if (/^prep/.test(mo)) mala('');
    }
    var ca = cardOf(fieldAct('col_datos', act, L), src, 'col_datos', q), pq = /\bpor (.+)$/.exec(por); if (act.alcance === 'incompleto' && !act.motivo && pq && clinPor(pq[1])) ca.guess.push('No queda en el texto: «por ' + pq[1] + '». Elige el motivo en «Alcance» o agrégalo a mano');
    items.push(ca); return true;
  };
  var clinPor = function (w) { return !/^(?:via|el (?:paciente|equipo)|completo|ahora|hoy)\b/.test(w); };
  var nopre = function () { mala(''); items.push({ kind: 'bad', src: 'Examen sin preparación', sec: 'col_datos', q: 'sin preparacion', lk: '' }); };
  var mala = function (dice) { items.push(cardOf(fieldAct('col_datos', bv, 'Preparación' + (dice ? ' ' + dice : '') + ' → Boston por llenar', true), src, 'col_datos', 'preparacion', { prepw: 1 })); };
  if (col && (m = q0.match(/ ?\bsin (?:una )?preparacion(?: (?:previa|de colon|del colon|intestinal|colonica|adecuada|optima|suficiente))*\b/)) && !/\bsin preparacion (?:mala|regular|buena)/.test(q0)) { // «colonoscopia corta sin preparación»: el Boston queda por llenar y se pregunta (v1.2.80)
    if (/adecuada|optima|suficiente/.test(m[0])) mala('inadecuada'); else nopre(); q0 = q0.replace(m[0], ' ').replace(/\s+/g, ' ').replace(/^(?:y|con|,) /, '').replace(/[ ,]+$/, '').trim(); if (!q0 || /^(?:se |realiza |efectua |una |un |la )*(?:video)?(?:colonoscopia|examen|estudio|procedimiento)$/.test(q0)) return '';
  }
  if (col && !/\bboston\b/.test(q0) && (m = q0.match(PREPW))) {
    var adj = m[2] || m[3];
    if (m[1]) { if (/\bincompleto\b/.test(q0) && new RegExp('^' + P_MAL + '$').test(adj)) mala(adj); } // «por mala preparación»: es el motivo del examen incompleto
    else {
      if (new RegExp('^' + P_MAL + '$').test(adj)) mala(adj);
      else items.push({ kind: 'neg', prepw: 1, info: 'La escala va por segmento: dila («Boston 2 2 3») o confírmala antes de copiar', src: src, sec: 'col_datos', label: 'Preparación ' + adj + ': falta confirmar el Boston' });
      q0 = q0.replace(m[0], ' ').replace(/\s+/g, ' ').replace(/^(?:y|con|,) /, '').trim();
      if (!q0) return '';
    }
  }
  if (!/\bincompleto\b/.test(q0) && alc(q0)) return '';
  return q0;
}
// «a 25 cm del margen anal, lipoma de 2 cm»: esos 25 cm son del sitio; van al final para que no se lean como la medida (v1.2.80)
function alMargen(q) {
  if ((UI.state() || {}).exam === 'colono') q = q.replace(/^a (?:los )?(\d+(?:,\d+)?) ?cm,? (?=(?:se |un |una |neo|tumor|cancer|lesion|masa|polip|ulcer|estenos|lipoma|diverticul|angio))/, 'a $1cm del margen anal '); // «a 28 cm neoplasia estenosante»: en colonoscopia es distancia, no tamaño
  var L = q.match(/\d+(?:,\d+)? ?cm (?:del|desde el) (?:margen|borde) anal/g); if (!L || L.length !== 1) return q;
  var m = q.match(/^(.*?)(?:^| |, ?)a (?:los )?(\d+(?:,\d+)?) ?cm (?:del|desde el) (?:margen|borde) anal,? (\S.*)$/); if (!m || /\b(hasta|desde|entre|y)$/.test(m[1])) return q;
  return (m[1] + ' ' + m[3].replace(/^(?:se (?:observa|aprecia|identifica|visualiza|evidencia)n?|con|existe|hay|presenta) /, '') + ' a ' + m[2] + 'cm del margen anal').replace(/ ,/g, ',').replace(/\s+/g, ' ').replace(/^[ ,]+/, '');
}
var NOVEP = [[/\bfondo\b(?! (?:de|cecal|limpi|fibrin|hemat|necro))|\bfornix\b|\bfundus\b/, 'estomago', 'fondo', 'fondo gástrico'], [/\bcuerpo\b(?! extran)/, 'estomago', 'cuerpo', 'cuerpo gástrico'], [/\bincisura\b/, 'estomago', 'angulo', 'incisura'], [/\bantro\b/, 'estomago', 'antro', 'antro'], [/\bpiloro\b/, 'piloro', 'piloro', 'píloro'],
  [/\b(?:tercio|esofago) (?:proximal|superior)\b/, 'esofago', 'eso_sup', 'esófago superior'], [/\b(?:tercio|esofago) medio\b/, 'esofago', 'eso_med', 'esófago medio'], [/\b(?:tercio|esofago) (?:distal|inferior)\b/, 'esofago', 'eso_inf', 'esófago inferior']];
function interpret0(src, ctx) {
  var items = ctx.items, sec = ctx.sec, LRN = ctx.LRN;
  var lk = learnKey(src), learned = '', q0 = prep0(src);
  q0 = alMargen(q0).replace(/\b(?:en|del?|desde|el|ano) (?:el )?(?:ano )?(?:19|20)\d\d\b(?! ?(?:ml|cc|mm|cm|mg|ui)\b)/g, ' ').replace(/\s+/g, ' ').trim(); // «en 2021» es una fecha, no una medida (v1.2.80)
  if (lk && own(LRN.alias, lk)) { q0 = prep0(LRN.alias[lk]); learned = 'alias'; } // lo enseñado en este equipo manda
  if (!q0 || LX.delTail(q0)) return; // "pólipo de 3 mm en ciego… borra eso": la frase misma se descarta
  q0 = LX.corrections(q0, isLocWord, headNoun);
  if (!q0) return;
  // «pólipo de 3 a 4 mm», «hernia de 2 a 3 cm»: UNA lesión con un tamaño aproximado (se leía como varias, o el segundo número iba a otro campo)
  var rango = '';
  if (SING_W.test(q0) && !PLUR_W.test(q0)) q0 = q0.replace(/\b(\d+(?:,\d+)?) ?(mm|cm)? a (\d+(?:,\d+)?)(mm|cm)\b(?! del margen)/, function (m, a, u, b, u2) { if (u && u !== u2) return m; rango = 'Tamaño dictado «' + a + ' a ' + b + ' ' + u2 + '»: quedaría ' + b + ' ' + u2; return b + u2; });
  var lead0 = q0.replace(LEAD, '');
  // antecedentes e indicación ("paciente con reflujo", "antecedente de pólipos"): no son hallazgos de este examen
  // "paciente con …": es antecedente solo si lo que sigue es un síntoma o un antecedente; "paciente con kimura c2" es hallazgo
  var pac = lead0.match(/^(?:paciente|pcte)(?: (?:con|de|por|que consulta por|presenta))? ?(.*)$/);
  if (pac) { var pr = pac[1]; if (!pr || SYMPT.test(pr) || /^(antecedentes?|historia|en estudio|derivad)/.test(pr)) { items.push({ kind: 'neg', src: src, sec: sec, label: 'Antecedente o indicación: no se agrega como hallazgo' }); return; } q0 = q0.replace(/\b(?:paciente|pcte)(?: (?:con|de|por|presenta))?\b ?/, ''); lead0 = q0.replace(LEAD, ''); }
  if (/^(antecedentes?|indicacion|motivo del examen|derivad[oa]|historia de|en estudio por|con antecedentes?)\b/.test(lead0) || SYMPT.test(lead0)) {
    if (hasClin(lead0) || SYMPT.test(lead0)) items.push({ kind: 'neg', src: src, sec: sec, label: 'Antecedente o indicación: no se agrega como hallazgo' });
    return;
  }
  if (/\banastomosis\b/.test(lead0)) { lead0 = anasCol(lead0, src, ctx); if (!lead0) return; if (/^rutgeerts/.test(lead0)) q0 = lead0; }
  if (/^anastomosis\b.*\b(normal|permeable|indemne|amplia|sana)\b/.test(lead0)) { items.push({ kind: 'bad', src: src, sec: sec, q: q0, lk: lk, noteDef: own(LRN.note, lk) }); return; } // es también un sitio y se perdía en silencio
  q0 = dichoGeneral(q0, src, ctx); if (!q0) return; lead0 = q0.replace(LEAD, '');
  if (/\bsinretro\b/.test(q0)) {
    if (secOk('col_datos')) items.push(cardOf(fieldAct('col_datos', { retro: 'No' }, 'Retrovisión rectal → No'), src, 'col_datos', q0));
    q0 = q0.replace(/\bsinretro\b/g, ' ').replace(/\s+/g, ' ').trim(); if (!q0.split(' ').some(nounWord)) return;
  }
  // ---- estados: examen incompleto, no evaluado ----
  if (/\bincompleto\b/.test(q0) && secOk('col_datos')) {
    var mo = '', ha = '', MO = DXS.secField('col_datos', 'motivo'), HA = DXS.secField('col_datos', 'hasta');
    MOTIVO.some(function (x) { if (!x[0].test(q0)) return false; var o = MO && optsList(MO).filter(function (o) { return x[1].test(o.l); })[0]; if (o) mo = o.v; return !!o; });
    var HR = /\b(?:hasta|llega(?:ndo)? a|alcanza(?:ndo)?) (?:el |la )?(?:colon )?([a-z]+(?: (?:esplenico|hepatico))?)/, hm = q0.match(HR) || norm(src).match(HR); // «incompleto hasta transverso»: el «hasta» se pierde al limpiar la frase
    if (hm) HASTA_W.some(function (x) { if (!x[0].test(hm[1])) return false; var o = HA && optsList(HA).filter(function (o) { return norm(o.v) === norm(x[1]); })[0]; if (o) ha = o.v; return true; });
    items.push(cardOf(fieldAct('col_datos', { alcance: 'incompleto', hasta: ha, motivo: mo }, 'Examen incompleto (sin intubación cecal)' + (ha ? ' · hasta ' + ha : '') + (mo ? ' · ' + mo : '')), src, 'col_datos', q0));
    q0 = q0.replace(/\bincompleto\b/g, ' ').replace(/\b(?:por|debido a) (?:una |la |el )?(?:mala |inadecuada )?(?:preparacion|angulacion|asas?|dolicocolon|intolerancia|dolor)(?: [a-z]+){0,3}$/, ' ').replace(/\b(?:hasta|llega(?:ndo)? a|alcanza(?:ndo)?) (?:el |la )?(?:colon )?(recto|sigmoides|descendente|transverso|ascendente|angulo (?:esplenico|hepatico))\b/, ' ').replace(/\s+/g, ' ').trim();
    if (!q0.split(' ').some(nounWord)) return;
  }
  if (/\bileon noeval\b/.test(q0) && secOk('col_datos')) { var qr = q0.replace(/\bileon noeval\b/, ' ').replace(/\s+/g, ' ').trim(); if (qr.split(' ').some(findNoun)) { items.push(cardOf(fieldAct('col_datos', { ileo: 'No' }, 'Ileoscopia → No (íleon no evaluado)'), src, 'col_datos', q0)); q0 = qr; } } // «Crohn ileal con estenosis de la válvula, no se pasa a íleon»: las dos cosas
  if (/\bnoeval\b/.test(q0)) { // de lo que va tras «no se explora» sale el sitio; si ahí no hay ninguno («duodeno no explorado»), de lo que va antes (v1.2.80)
    var tras = q0.replace(/^.*?\bnoeval\b ?/, ''), qn = NOVEP.some(function (x) { return x[0].test(tras); }) || /\b(?:esofago|estomago|camara gastrica|duodeno|bulbo|segunda porcion|d ?2|ileon|ciego)\b/.test(tras) ? tras : q0, pz = NOVEP.filter(function (x) { return x[0].test(qn) && secOk(x[1]); }), porq = /\b(?:bien|adecuad\w*|complet\w*|parcial\w*|imp[ií]d\w*|impiden?|limit\w*|dificult\w*|permit\w*|por|debido)\b/.test(norm(src)), fr1 = pz.length === 1 && porq ? cap(src.trim().replace(/[.\s]+$/, '')) + '.' : '';
    if (/\b(restos?|contenido|residuos?) (alimentari\w*|alimenticio\w*|de alimentos?|de comida)\b|\balimentos?\b/.test(q0) && secOk('estomago') && !pz.some(function (x) { return x[1] === 'esofago'; }) && !/\besofago\b/.test(qn)) {
      items.push(cardOf(fieldAct('estomago', { contenido: 'alim_abund' }, 'Contenido alimentario abundante que limita la evaluación'), src, 'estomago', q0)); if (!pz.length) return;
    }
    if (pz.length) {
      ['esofago', 'estomago', 'piloro'].forEach(function (k) { var L = pz.filter(function (x) { return x[1] === k; }); if (!L.length || !UI.sala || !UI.sala.noexplora) return; var ids = L.map(function (x) { return x[2]; }); items.push(cardOf({ it: { act: function () { UI.sala.noexplora(k, ids, fr1); }, fvk: 1, cv: {}, w: 'Campo · ' + SECD(k).title }, label: 'No explorado: ' + L.map(function (x) { return x[3]; }).join(', '), sc: 1000, pv: null, text: '' }, src, k, q0, { noeval: k })); });
      if (!/\b(?:duodeno|bulbo|segunda porcion|d ?2|estomago|ileon)\b/.test(qn.replace(/\b(?:fondo|cuerpo|antro) (?:del? )?estomago\b/g, ' '))) return;
    }
  }
  if (/\bnoeval\b/.test(q0) && /\bciego\b/.test(q0) && secOk('col_datos') && !/\bileon\b/.test(q0)) { items.push(cardOf(fieldAct('col_datos', { alcance: 'incompleto', hasta: '' }, 'Examen incompleto: ciego no visualizado'), src, 'col_datos', q0, { guess: ['No se vio el ciego: confirma hasta dónde llegaste'] })); return; }
  if (/\bnoeval\b/.test(q0)) {
    var ns = /\b(?:esofago|estomago|duodeno|bulbo|segunda porcion|ileon)\b/.test(tras) ? locSec(tras, '') : locSec(q0, sec), mk0 = null, parte = /\b(papila|ampolla|tercio|distal|proximal|fondo|cuerpo|antro|incisura|cardias|retrovision|linea|union)\b/.test(qn); q0 = qn;
    // «estómago y duodeno no evaluados»: los dos, y el estómago no se describe normal (v1.2.80)
    if (!parte && UI.sala && UI.sala.noexplora) ['esofago', 'estomago'].forEach(function (k) { if (!(new RegExp('\\b' + k + '\\b').test(q0) || ns === k && !/\b(duodeno|bulbo|ileon|esofago|estomago)\b/.test(q0)) || !secOk(k)) return; mk0 = 1; items.push(cardOf({ it: { act: function () { UI.sala.noexplora(k); }, fvk: 1, cv: {}, w: 'Campo · ' + (k === 'esofago' ? 'Esófago' : 'Estómago') }, label: (k === 'esofago' ? 'Esófago' : 'Estómago') + ' no evaluado', sc: 1000, pv: null, text: '' }, src, k, q0, { noeval: k })); });
    if (!parte && (ns === 'duodeno' && !mk0) || /\b(duodeno|bulbo|segunda porcion)\b/.test(q0) && !/\bpapila\b/.test(q0)) { mk0 = makeFind('duodeno', 'duo_limitacion', Object.assign({ hasta: /\bpiloro\b/.test(q0) ? 'antro' : '' }, (function (mo) { return mo ? { motivo: mo } : {}; })(/\b(?:por|debido a) (?:una? |la )?(?:\w+ )?estenosis\b/.test(q0) ? 'estenosis' : /\b(?:intolerancia|mala tolerancia)\b/.test(q0) ? 'intolerancia' : /\b(?:por|debido a) (?:una? |la )?deformidad\b/.test(q0) ? 'deformidad' : /\b(?:por|debido a) (?:una? |la )?angulacion\b/.test(q0) ? 'angulación' : ''))); if (mk0) items.push(cardOf(mk0, src, 'duodeno', q0, { noeval: 'duodeno' })); }
    else if ((ns === 'ileon' || /\bileon\b/.test(q0)) && secOk('col_datos')) { mk0 = 1; items.push(cardOf(fieldAct('col_datos', { ileo: 'No' }, 'Ileoscopia → No (íleon no evaluado)'), src, 'col_datos', q0)); }
    if (!mk0) items.push({ kind: 'neg', src: src, sec: ns || sec, label: 'No evaluado: revisa que el informe no lo describa como normal', noeval: ns || sec });
    return;
  }
  // ---- escalas (con su valor y su casa) antes de quitar muletillas y negaciones ----
  q0 = q0.replace(/^(.*?)\s*,?\s*(?:que )?ya no se (?:observan?|ven?|identifican?|aprecian?|visualizan?)$/, 'no se observa $1').replace(/^((?:[a-zñ]+ ){1,4})no se (?:observan?|ven?|identifican?|aprecian?|visualizan?|evidencian?|encuentran?)$/, 'no se observa $1').trim(); // «úlcera duodenal que ya no se observa», «pólipos no se observan»
  var X = DXS.extract(q0);
  // ---- negaciones (antes de las muletillas: "no impresiona úlcera") ----
  var NG = LX.negScan(X.q, negContent), negCards = [];
  NG.negs.forEach(function (n) {
    var t = n.words.join(' ').replace(/^(de|del|la|el|los|las) /, '');
    var sf = SIN_FIELD.filter(function (x) { return x[0].test(t) && secOk(x[1]); })[0];
    if (sf) { var v = {}; v[sf[2]] = true; negCards.push(cardOf(fieldAct(sf[1], v, sf[3]), src, sf[1], t)); return; }
    if (n.words.some(function (w) { return nounWord(w) && !/^(signos|rojos|sangrado|estigmas|restos)$/.test(w); })) negCards.push({ kind: 'neg', src: src, sec: locSec(t, sec), label: 'Negado: «' + t + '» no se agrega', neg: t });
  });
  var q = stripLead(LX.fillers(NG.q)).replace(/\b(?:en|por) (?:varios |multiples )?(?:fragmentos|partes|trozos)\b/g, 'fragmentada').replace(/\bcicatrizad[ao](s?)\b/g, 'cicatriz');
  var flags = { noresec: /\bnoresec\b/.test(q), tat: /\btatuajenuevo\b/.test(q), plan: (/\bqqplan(emr|esd|cx|res)\b/.exec(q) || [])[1] };
  q = q.replace(/\b(qqplan(?:emr|esd|cx|res)|noresec|tatuajenuevo|infranqueable_x)\b/g, ' ').replace(/\s+/g, ' ').trim();
  var nounNow = q.split(' ').some(nounWord) || learned;
  if (NG.negs.length && !nounNow && !X.scales.length) { negCards.forEach(function (c) { items.push(c); }); return; }
  negCards.forEach(function (c) { items.push(c); });
  // "se tatúa": marca del hallazgo anterior (si lo admite) o marcación con tinta china
  if (flags.tat && !nounNow) { tattoo(items, src, sec); return; }
  // "vaso de calibre normal", "pliegues normales": lo normal no es un hallazgo
  var normalish = /\b(normal(es)?|conservad[oa]s?|indemne|habitual(es)?|sin alteraciones)\b/.test(q);
  if (!hasClin(q) && !/\b\d/.test(q) && !X.scales.length) return; // sin vocabulario clínico: ruido del reconocedor o conversación → se ignora
  var rest = q, fscales = [];
  X.scales.forEach(function (h) {
    var d = h.d;
    if (d.kind !== 'field') { fscales.push(h); return; }
    if (h.r.amb) { items.push({ kind: 'bad', title: h.r.amb, scale: d.id, src: src, sec: secOk(d.sec) ? d.sec : sec, q: h.raw, lk: '' }); return; }
    if (!secOk(d.sec)) { items.push({ kind: 'bad', title: d.label + ': no corresponde a este examen', src: src, sec: sec, q: h.raw, lk: '' }); return; }
    var vals = h.r.vals || {}; if (!h.r.vals) { vals[d.fid] = h.r.v; if (h.r.also) Object.keys(h.r.also).forEach(function (k) { vals[k] = h.r.also[k]; }); }
    items.push({ kind: 'act', r: fieldAct(d.sec, vals, fieldLabel(d, h.r)), scale: d.id, reg: d.reg ? d.reg(h.r.v) : null, src: src, sec: d.sec, q: h.raw, anch: true, drop: [], alts: [], guess: [], named: 'label' });
  });
  var rc = /\bnorecup\b/.test(rest) ? 'no' : /\brecup\b/.test(rest) ? 'si' : '';
  rest = rest.replace(/\b(no)?recup\b/g, ' ').replace(/\s+/g, ' ').trim();
  var noun = rest.split(' ').some(nounWord) || learned;
  var inSec = locSec(rest, sec), res = null, host = null;
  // «dos úlceras de 8 mm en antro», «úlceras duodenales»: varias úlceras pépticas; el número lo pone la cuenta (v1.2.80)
  var ulcp = /\bulceras\b/.test(rest) && (/\b(?:antr\w*|cuerpo|fondo|incisura|angular\w*|bulb\w*|duoden\w*|pilor\w*|prepilor\w*|gastric\w*|corporal\w*|curvatura|estomago|pepticas?)\b/.test(rest) || /^(?:estomago|duodeno|piloro)$/.test(inSec)) && !/\b(?:esofag\w*|tercio|colon|recto|ileon|crohn|colitis|linfoma|aftoid\w*|cameron|aines?|anastomo\w*|marginal\w*|boca|superficial\w*|herpe\w*|cmv|pildoras?)\b/.test(rest);
  if (noun) res = ulcp && resolveLoose(inSec, rest.replace(/\b(?:(?:\d+|varias|multiples|numerosas) )?ulceras\b(?: (gastric|duodenal|antral|peptic|corporal|bulbar)(?:es|as|a)?\b)?/, function (m, a) { return 'ulcera' + (a && !/^(?:gastric|peptic)$/.test(a) ? ' ' + a : ''); })) || resolveLoose(inSec, rest);
  // escala de hallazgo sin hallazgo nombrado: va al hallazgo anterior si lo admite (Praga tras «Barrett»), si no a su hallazgo propio
  if (!noun && fscales.length) {
    var prevIt = null;
    for (var pi = items.length - 1; pi >= 0 && pi >= items.length - 3; pi--) { var pit = items[pi]; if (pit.kind === 'find' && fscales.every(function (h) { return h.r.amb ? hasField(pit.r.it.f, h.d) : DXS.bindScale(pit.r.it.f, h); })) { prevIt = pit; break; } }
    if (prevIt) {
      fscales.forEach(function (h) { var b = DXS.bindScale(prevIt.r.it.f, h); if (b) { var pv = ensurePv(prevIt.r); Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else if (h.r.amb) prevIt.guess.push(h.r.amb); });
      prevIt.src += ', ' + src; refreshText(prevIt); return;
    }
    var h0 = fscales.filter(function (h) { return !!h.d.host; })[0];
    if (h0) { host = h0.d.host; var hs = host.sec && secOk(host.sec) ? host.sec : inSec; res = resolveLoose(hs, (host.q + ' ' + rest).trim()) || resolveLoose(hs, host.q); }
  }
  // "píloro deformado", "pliegues engrosados": opción de un campo de la sección dicha tal cual
  if (!res && noun) {
    var sf2 = secOptionAct(inSec, rest);
    if (sf2) { var gpi = []; if (inSec === 'piloro' && sf2.vals.forma === 'estenótico') { sf2.vals.permeable = / infranqueable /.test(' ' + rest + ' ') ? false : / (?:permeable|franqueable|permite) /.test(' ' + rest + ' ') ? true : ''; sf2.label += sf2.vals.permeable === false ? ', no permeable' : ''; if (sf2.vals.permeable === '') gpi.push('¿Pasa el endoscopio? Dilo o elígelo en Píloro'); } items.push({ kind: 'act', r: fieldAct(inSec, sf2.vals, sf2.label), src: src, sec: inSec, q: rest, anch: true, drop: [], alts: [], guess: gpi, named: 'label' }); return; }
  }
  // una resección de hoy no es la «Cicatriz de resección previa»: hace falta decir cicatriz, previa, control o recurrencia
  if (res && !learned && !/cicatri|previ|recurren|residu|control|antigu/.test(rest)) { res.r = res.r.filter(function (x) { return x.it.act || x.it.f.id !== 'col_cicatriz'; }); if (!res.r.length) res = null; }
  if (res && !learned && /\bcardias (?:es |se (?:ve|observa|aprecia) )?(?:incompetente|incontinente|entreabiert[oa]|abiert[oa]|lax[oa])\b/.test(rest) && !/\b(?:cancer|tumor|neoplasia|adenocarcinoma|lesion|hernia)\b/.test(rest) && !res.r[0].it.act) res = null; /* el cardias que no cierra es la válvula (Hill), no un cáncer */
  // hallazgos que exigen su palabra: «se realiza ligadura con 4 bandas» no es una úlcera esofágica; «pliegues a 38 cm» no son gigantes (v1.2.80)
  if (res && !learned) { res.r = res.r.filter(function (x) { return x.it.act || !own(EXIGE, x.it.f.id) || EXIGE[x.it.f.id].test(rest); }); if (!res.r.length) res = null; }
  if (!res) {
    // "lesión de 30 mm en recto": sin un hallazgo nombrado no se elige uno, pero tampoco se pierde lo dicho
    if ((noun && !normalish) || (!normalish && /\b(lesion|lesiones|masa|tumor|tumoracion|formacion|imagen|neoplasia)\b/.test(rest) && (/\b\d+(?:[.,]\d+)? ?(?:mm|cm)\b/.test(rest) || locSec(rest, '')))
      || !normalish && !CNADA.test(rest.trim()) && !CNADA.test(norm(src).replace(/[.;: ]+$/, '')) && !(isLoc(rest) && items.some(function (x) { return x.src === src; })) && (hasClin(sinTit(rest)) || /\b\d+(?:[.,]\d+)? ?(?:mm|cm|ml|mg|clips?|bandas?|muestras?)\b/.test(rest) || !rest && rc)) items.push({ kind: 'bad', src: src, sec: sec, q: rest || q, lk: lk, noteDef: own(LRN.note, lk) }); // con vocabulario clínico o una cifra: se muestra, no se calla
    return;
  }
  res.recup = rc; res.full = rest;
  var pk = own(LRN.pick, lk) ? LRN.pick[lk] : null;
  if (pk) { var pi2 = -1; res.r.forEach(function (x, i) { if (pi2 < 0 && !x.it.act && x.it.f && x.it.f.id === pk.f && x.it.s && x.it.s.id === pk.s) pi2 = i; }); if (pi2 > 0) res.r = [res.r[pi2]].concat(res.r.slice(0, pi2), res.r.slice(pi2 + 1)); if (pi2 >= 0) learned = learned || 'pick'; }
  // una escala nombrada manda: si el hallazgo propuesto no tiene ese campo, se usa el hallazgo de la escala
  if (!res.r[0].it.act && fscales.length && fscales.some(function (h) { return !h.r.amb && h.d.host && h.d.host.f && !DXS.bindScale(res.r[0].it.f, h); })) {
    var hh = fscales.filter(function (h) { return !h.r.amb && h.d.host && h.d.host.f; })[0], alt0 = res.r.filter(function (x) { return !x.it.act && x.it.f.id === hh.d.host.f; })[0];
    if (alt0) res.r = [alt0].concat(res.r.filter(function (x) { return x !== alt0; }));
    else { var hr = resolveLoose(hh.d.host.sec && secOk(hh.d.host.sec) ? hh.d.host.sec : inSec, (hh.d.host.q + ' ' + rest.split(' ').filter(function (w) { return /^\d/.test(w) || isLocWord(w); }).join(' ')).trim()) || resolveLoose(hh.d.host.sec && secOk(hh.d.host.sec) ? hh.d.host.sec : inSec, hh.d.host.q); if (hr && !hr.r[0].it.act && hr.r[0].it.f.id === hh.d.host.f) { res = { r: hr.r, q: res.q, drop: res.drop.concat(rest.split(' ').filter(function (w) { return nounWord(w) && !inName(hr.r[0].it.f, w) && !GENERIC[w]; })), recup: rc, full: rest }; host = hh.d.host; } }
  }
  // un grado suelto ("TNE tipo 1") o una escala elige entre candidatos parecidos el que la admite
  if (!learned && (X.grades.length || fscales.length) && !res.r[0].it.act) {
    var fits = function (x) { return !x.it.act && X.grades.every(function (g) { return DXS.bindGrade(x.it.f, g); }) && fscales.every(function (h) { return h.r.amb || DXS.bindScale(x.it.f, h); }); };
    if (!fits(res.r[0])) { var fb = res.r.filter(function (x) { return fits(x) && x.sc >= res.r[0].sc - 60; })[0]; if (fb) res.r = [fb].concat(res.r.filter(function (x) { return x !== fb; })); }
  }
  // un hallazgo nombrado por su nombre gana a uno que solo calza por palabras clave ("bulbo con erosiones" → Erosiones duodenales)
  if (!learned && !res.r[0].it.act && namedBy(res.r[0].it.f, rest) !== 'label') { var nl = res.r.filter(function (x) { return !x.it.act && namedBy(x.it.f, rest) === 'label' && x.sc >= res.r[0].sc - 80; })[0]; if (nl) res.r = [nl].concat(res.r.filter(function (x) { return x !== nl; })); }
  // preferencias clínicas: "hernia" a secas es la hiatal por deslizamiento (no la paraesofágica), "sangrado diverticular" es el hemorrágico
  if (!learned && !res.r[0].it.act) PREFER.some(function (p) { if (!p[0].test(rest) || (p[1] && p[1].test(rest)) || p[5] && !p[5].test(rest) && inSec !== p[3]) return false; var x = res.r.filter(function (y) { return !y.it.act && y.it.f.id === p[2]; })[0]; if (!x && secOk(p[3])) { var pick = function (rr) { return rr && rr.filter(function (y) { return !y.it.act && y.it.f.id === p[2]; })[0]; }; x = pick(tryRes(p[3], (p[4] + ' ' + (rest.match(/\b(?:esofago|tercio) (?:superior|medio|inferior|distal|proximal)\b|\b(?:antro|fondo|bulbo|incisura|segunda porcion|ciego|sigmoides|ascendente|transverso|descendente|recto|angulo (?:hepatico|esplenico))\b/) || [''])[0] + ' ' + (p[2] === 'col_polipo' ? (rest.match(/\b(?:sesil|pediculado|semipediculado|paris 0-?i[a-z+]*)\b/) || [''])[0] : '') + ' ' + (rest.match(/\b\d+(?:[.,]\d+)? ?(?:cm|mm)\b/g) || []).join(' ')).trim())) || pick(tryRes(p[3], (p[4] + ' ' + (rest.match(/\b\d+(?:[.,]\d+)? ?(?:cm|mm)\b/g) || []).join(' ')).trim())) || pick(tryRes(p[3], p[4])); } if (x && x !== res.r[0]) { res.r = [x].concat(res.r.filter(function (y) { return y !== x; })); } if (x && p[5] && !p[5].test(rest)) res.sinO = 1; return !!x; });
  // "ir a…" (navegar a una sección) no es algo dictado del examen
  res.r = res.r.filter(function (x) { return !(x.it.act && !x.it.fvk && /^Ir a/.test(x.it.w || '')); });
  if (!res.r.length) return;
  // plantilla / examen normal completo: solo con la frase explícita ("eda normal", "examen normal"), nunca por "eda" suelto
  if (res.r[0].it.act && /^(eda|colonoscopia|colono|endoscopia|examen|gastroscopia|plantilla)[^→]*normal/i.test(res.r[0].label || '') && !/\b(eda|endoscopia(?: alta| digestiva alta)?|gastroscopia|colonoscopia|colono|examen)(?: completa| completo)? (?:es |de aspecto )?normal(es)?\b/.test(norm(src))) return;
  // el sitio dicho manda sobre el órgano: "neoplasia… en antro" no es esofágica
  var ls0 = locSec(rest, '');
  var ORGW = { esofago: /esofag/, estomago: /gastric|gastro/, duodeno: /duoden/, colon: /colon|colorrect/, recto: /rect/ };
  var otherOrg = function (x) { var l = norm(x.it.f.label || ''); if (own(EXIGE, x.it.f.id) && !EXIGE[x.it.f.id].test(rest)) return true; return Object.keys(ORGW).some(function (k) { return k !== ls0 && ORGW[k].test(l) && !(ls0 && ORGW[ls0] && ORGW[ls0].test(l)); }); };
  var lsAll = {}; LOC2SEC.forEach(function (x) { if (x[0].test(rest)) lsAll[x[1]] = 1; });
  if (!learned && ls0 && Object.keys(lsAll).length === 1 && secOk(ls0) && !res.r[0].it.act && TRACT[ls0] === TRACT[res.r[0].it.s.id] && (res.r[0].it.s.id !== ls0 || otherOrg(res.r[0]))) {
    var sx = res.r.filter(function (x) { return !x.it.act && x.it.s.id === ls0 && !otherOrg(x) && namedBy(x.it.f, rest) === 'label'; })[0];
    if (!sx) { var rl0 = resolveLoose(ls0, rest), rr0 = rl0 && rl0.r; sx = rr0 && rr0.filter(function (x) { return !x.it.act && !otherOrg(x) && namedBy(x.it.f, rest) === 'label'; })[0]; }
    if (!sx) { var adj = { estomago: 'gastrica', esofago: 'esofagica', duodeno: 'duodenal', colon: 'colon', recto: 'rectal' }[ls0], rl1 = adj && resolveLoose(ls0, rest + ' ' + adj), rr1 = rl1 && rl1.r; sx = rr1 && rr1.filter(function (x) { return !x.it.act && !otherOrg(x) && namedBy(x.it.f, rest) === 'label'; })[0]; }
    if (!sx) { var hn0 = rest.split(' ').filter(findNoun)[0], adj2 = { estomago: 'gastrica', esofago: 'esofagica', duodeno: 'duodenal', colon: 'colon', recto: 'rectal' }[ls0], xtra = rest.split(' ').filter(function (w) { return /^\d/.test(w) || isLocWord(w); }).join(' '), rr2 = hn0 && adj2 && (tryRes(ls0, (hn0 + ' ' + adj2 + ' ' + xtra).trim()) || tryRes(ls0, hn0 + ' ' + adj2)); sx = rr2 && rr2.filter(function (x) { return !x.it.act && !otherOrg(x) && namedBy(x.it.f, rest) === 'label'; })[0]; }
    if (sx) { res.r = [sx].concat(res.r.filter(function (x) { return x !== sx; })); res.drop = rest.split(' ').filter(function (w) { return clinical(w) && !GENERIC[w] && !isLocWord(w) && !/^\d/.test(w) && !inName(sx.it.f, w); }); }
  }
  var top = res.r[0], alts = res.r.slice(1).filter(function (x) { return x.sc >= top.sc - 20 && !x.it.act && !top.it.act && (x.it.f.id !== top.it.f.id || x.it.s.id !== top.it.s.id); });
  // a más de 15 cm del margen anal y sin decir recto: es del colon, con el segmento por llenar (v1.2.80)
  if (!top.it.act && top.it.s && top.it.s.id === 'recto' && ctx.sec !== 'recto' && locSec(norm(src), '') === 'colon' && UI.mapa.findingsFor('colon').some(function (f) { return f.id === top.it.f.id; })) top.it = Object.assign({}, top.it, { s: SECD('colon') });
  if (!top.it.act && top.it.s && secOk(top.it.s.id) && !ctx.sec) ctx.setSec(top.it.s.id);
  var guess = res.sinO ? ['Sin el sitio dicho: confirma que es del esófago'] : [];
  var named = learned ? 'label' : top.it.act ? (hasClin(res.q) ? 'label' : '') : host ? 'label' : namedBy(top.it.f, rest);
  // lo normal que calzó con un hallazgo solo por una palabra ("vaso de calibre normal" → Dieulafoy) no es un hallazgo
  if (!top.it.act && normalish && named !== 'label' && !host) return;
  if (!top.it.act) {
    if (rango) guess.push(rango);
    res.guess = guess; res.src = src; post(top, res); exactAndCounts(top, res); ajenos(top, res); eiiExtent(top, res); lstType(top, res);
    var pv = ensurePv(top), F0 = top.it.f.fields || [];
    // "no resecado", "se deja": sin polipectomía (ni frasco de la pieza)
    if (flags.plan) pendRes(pv, F0, flags.plan, src, guess);
    if (flags.noresec && !(flags.plan && (pv.vals.manejo === 'no' || pv.vals.reseccion === 'no'))) { var nf0 = F0.filter(function (f) { return /^(reseccion|manejo|tx)$/.test(f.id) && optsList(f).some(function (o) { return norm(o.v) === 'no'; }); })[0]; if (nf0) { pv.vals[nf0.id] = 'no'; pv.desc.push('no resecado'); delete pv.vals.recup; } else guess.push('«No resecado»: este hallazgo no tiene ese campo'); }
    fscales.forEach(function (h) {
      if (h.r.amb) { guess.push(h.r.amb); return; }
      var b = DXS.bindScale(top.it.f, h);
      if (b) { Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else guess.push(h.d.label + ' ' + (h.r.label || '') + ' no corresponde a ' + top.it.f.label);
    });
    X.grades.forEach(function (g) {
      var b = DXS.bindGrade(top.it.f, g);
      if (b) { Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else guess.push('«' + g.raw + '» sin escala: no se usó');
    });
    if (host) fscales.forEach(function (h) { var nd = own(NEED, h.d.id) ? NEED[h.d.id](top, ctx, rest) : ''; if (nd) guess.push(nd); });
    // la escala sola ("forrest 3") no nombra el hallazgo ni su sitio: se propone, pero queda por confirmar
    if (host && !noun && !locSec(rest, '')) { guess.push('«' + fscales.map(function (h) { return h.raw; }).join(', ') + '» dicho solo: confirma el hallazgo y su sitio'); var hostAlone = fscales; }
    // «esofagitis no erosiva»: lo negado es parte del nombre del hallazgo propuesto
    if (NG.negs.some(function (n) { return n.words.some(function (w) { return w.length > 4 && norm(top.it.f.label).indexOf(w.slice(0, 6)) >= 0; }); })) guess.push('Negaste parte del nombre de «' + top.it.f.label + '»: confirma que es ese hallazgo');
    audit(top, res, guess, top.it.s.id, src);
    // sitio dicho de un órgano y hallazgo de otro («nódulo en antro» → Brunner del bulbo), o un sitio que no se dijo entero
    var orgD = locSec(rest.replace(/\bheterotopia gastrica\b/g, ' ').replace(/^(?:cb_isquemica|eii_cu)$/.test(top.it.f.id) ? /\brecto (?:respetado|normal|indemne|comprometido)\b|\b(?:respeta(?:ndo)?|compromet[a-z]*|compromiso) (?:de |del |el )?recto\b/g : /(?!)/, ' '), ''); if (!learned && orgD && orgD !== top.it.s.id && !/ (cardias|hiat\w*|ileocecal|union) /.test(' ' + rest + ' ') && (top.it.f.where || []).indexOf(orgD) < 0) guess.push('Dijiste ' + SECD(orgD).title.toLowerCase() + ' y este hallazgo va en ' + top.it.s.title.toLowerCase());
    if (top.it.f.id === 'est_gph' && /\b(sever[oa]|grave)\b/.test(norm(src)) && isEmpty(pv.vals.sev)) { pv.vals.sev = 'grave'; pv.desc.push('grave'); }
    if (top.it.f.id === 'les_adenoma_duodenal' && PAPREF.test(rest) && !/\b(ampuloma|ampular)\b/.test(rest)) guess.push('Dijiste su relación con la papila: agrégala en el texto');
    else if (top.it.f.id === 'les_adenoma_duodenal' && /\b(ampuloma|ampular|papila|papilar)\b/.test(rest) && !/\bno ampular\b/.test(rest)) { pv.vals.tipo = 'amp'; if (!/\b(adenoma|adenomatos[oa])\b/.test(rest) && isEmpty(pv.vals.amp)) pv.vals.amp = /ulcerad|friable/.test(rest) ? 'ulc' : /exofitic|vegetante|masa/.test(rest) ? 'exo' : ''; pv.desc.push('ampular'); }
    if (norm(String(pv.vals.loc || '')) === 'union esofagogastrica' && !/ (union|ueg|cardias|cardial|linea z) /.test(' ' + rest + ' ')) { pv.vals.loc = ''; pv.desc = pv.desc.filter(function (d) { return norm(d) !== 'union esofagogastrica'; }); guess.push('Falta el tercio del esófago'); }
    if (top.it.s.id === 'colon' && !(top.it.f.id === 'cb_isquemica' && / derecho /.test(' ' + rest + ' ')) && / (izquierdo|derecho) /.test(' ' + rest + ' ')) { var lf = F0.filter(function (f) { return f.id === 'loc' || f.id === 'locs'; })[0]; if (lf && isEmpty(pv.vals[lf.id])) guess.push('Colon izquierdo o derecho: elige el segmento'); }
    if (/\b(masa|tumor|tumoracion)\b/.test(norm(src)) && /neo/.test(top.it.f.id) && !/\b(neoplasi\w*|cancer|maligna?)\b/.test(norm(src))) guess.push('Quedaría como lesión de aspecto neoplásico: confirma');
    if (top.it.f.id === 'hem_ulcera' && / cicatri(z|ces|zada|zadas) /.test(' ' + rest + ' ') && isEmpty(pv.vals.sakita)) { pv.vals.sakita = 'S2'; pv.desc.push('cicatriz'); guess.push('Cicatriz de úlcera: ¿roja (S1) o blanca (S2)? Quedaría blanca'); }
    if (top.it.f.id === 'hem_restos_colon' && sec === 'recto' && isEmpty(pv.vals.desde) && !/\bcolon\b/.test(rest)) { pv.vals.desde = 'recto'; pv.desc.push('en recto'); } // «recto con sangre roja»
    if (res.dudas) res.dudas.forEach(function (g) { guess.push(g); });
    if (res.plur) { var tp = ''; try { tp = norm(resolver(top.it.s.id).preview(top) || ''); } catch (e) { } if (!/\b(se (observan|aprecian|identifican|constatan)|multiples)\b/.test(tp)) guess.push('Dijiste varias, sin el número: elígelo en la tarjeta'); }
    // «resecado» sin decir con qué: el informe no puede inventar la técnica ni callar la resección
    if (!flags.noresec && !flags.plan && RESEC_W.test(norm(src))) { var rf0 = F0.filter(function (f) { return f.id === 'reseccion' || f.id === 'manejo' || f.id === 'tx'; })[0]; if (rf0 && isEmpty(pv.vals[rf0.id])) guess.push('Resección dictada sin la técnica: elígela en la tarjeta'); }
    // diagnósticos específicos que el buscador propone por una palabra general («úlceras», «pólipo duodenal»): se confirman
    if (!learned && !host && own(SPEC, top.it.f.id) && !SPEC[top.it.f.id].test(' ' + rest + ' ') && !SPEC[top.it.f.id].test(' ' + norm(src) + ' ')) guess.push('No dijiste «' + top.it.f.label + '»: confirma que es ese hallazgo');
    // campos que el texto siempre afirma aunque no se digan ("sin estigmas"): sin dictarlos, la tarjeta queda por confirmar
    if (top.it.f && own(NEEDF, top.it.f.id)) { var nfd = NEEDF[top.it.f.id]; var ef = (top.it.f.fields || []).filter(function (f) { return f.id === nfd[0]; })[0];
      if (nfd[2] && nfd[2].test(' ' + rest + ' ') && !nfd[3].test(' ' + rest + ' ') && ef && optsList(ef).some(function (o) { return o.v === 'activo'; })) { pv.vals[nfd[0]] = 'activo'; pv.desc.push('sangrado activo'); } else if (!own(pv.vals, nfd[0]) || (nfd[2] && nfd[2].test(' ' + rest + ' ') && !nfd[3].test(' ' + rest + ' '))) { delete pv.vals[nfd[0]]; guess.push(nfd[2] && nfd[2].test(' ' + rest + ' ') ? nfd[4] : nfd[1]); } }
  }
  // nombrado por un signo propio dicho completo ("atrofia vellositaria" → Signos de enteropatía)
  if (named === 'kw' && !top.it.act && optNamed(top, rest)) named = 'label';
  var asec = sec;
  if (top.it.act) { var wt = String(top.it.w || '').replace(/^Campo · /, ''), ws = RG.sections.filter(function (s) { return s.title === wt && secOk(s.id); })[0]; if (ws) asec = ws.id; else if (/ureasa|sydney/i.test(top.label)) asec = 'eda_proc'; }
  if (learned) { alts = []; res.drop = []; guess = []; }
  if (top.it.act && res.drop.length && res.drop.every(function (w) { return isLocWord(w) || !clinical(w); })) res.drop = [];
  var scaled = !top.it.act && fscales.some(function (h) { return !h.r.amb && DXS.bindScale(top.it.f, h); });
  if (!named && scaled) named = 'kw'; // la escala dicha calza con el hallazgo
  // las alternativas solo cuentan si también se nombraron (y no son una terapia o variante del mismo hallazgo)
  if (named === 'label' && !top.it.act) alts = alts.filter(function (a) { return a.it.f.id !== top.it.f.id && namedBy(a.it.f, rest) === 'label' && !/^tx_/.test(a.it.f.id) && fscales.every(function (h) { return h.r.amb || !DXS.bindScale(top.it.f, h) || DXS.bindScale(a.it.f, h); }); });
  // propuesto en otra sección que la que se está dictando, sin sitio que lo diga: se avisa
  if (!top.it.act && ctx.sec && !/_proc$/.test(ctx.sec) && top.it.s.id !== ctx.sec && secOk(ctx.sec) && locSec(rest, '') !== top.it.s.id && (top.it.f.where || []).indexOf(ctx.sec) < 0 && !learned && !host && !(TRACT[ctx.sec] && TRACT[ctx.sec] === TRACT[top.it.s.id] && (top.it.f.where || []).length < 2)) guess.push('Dictado en ' + SECD(ctx.sec).title + '; va en ' + top.it.s.title);
  var it = { kind: top.it.act ? 'act' : 'find', anch: !!named, named: named, scaled: scaled, r: top, alts: alts, guess: guess, src: src, q: res.q, lk: lk, learned: learned,
    drop: res.drop.filter(function (w) { if (/^(?:suero|fisiolog\w*|inyec\w*|submucosa)$/.test(w) && top.pv && (top.pv.vals._iny || (top.pv.vals.inyeccion || []).length) || /^(?:coagul\w*|bordes?|margen(?:es)?|punta)$/.test(w) && top.pv && top.pv.vals.margen === 'STSC' || w === 'pseudodeprimida' && top.pv && top.pv.vals.tipo === 'LST-NG-PD') return false; if (top.it.f && top.it.f.id === 'eso_barrett' && /^(?:color|salmon|asalmon|rosad|lengue|proyec|compatib)/.test(w) || top.pv && top.pv.vals.distr === 'pangastritis' && /^(?:corporal|cuerpo|antral|antro)/.test(w)) return false; var vv = top.pv && top.pv.vals || {}; if (/\bqqplan/.test(prep(src)) && /^(?:mucosect|emr|rme|esd|dse|disecc|submuc|resecc|polipect|extirp|exeres|cirug|quirurg|proctolog|deriv|program|planific|candidat|sugier|recom|pendient|coordin|agend|referid)/.test(w) || w === 'entre' || /^(?:mediante|usando|tecnica)$/.test(w) || /^(?:inmediat[oa]|hemostasia|leve|escaso|lecho)$/.test(w) && /^(?:sangrado controlado|tratado)$/.test(vv.lecho) || /^(?:espontane\w*|leve|escaso|cede|cesa)$/.test(w) && /autolimitado/.test(vv.lecho) || /^(?:mucosectomia|emr|rme|reseccion|endoscopica|piecemeal|fragment\w*)$/.test(w) && /^EMR/.test(vv.manejo || vv.reseccion || '') || /^(?:diseccion|submucosa|esd|dse|reseccion|endoscopica)$/.test(w) && (vv.manejo || vv.reseccion) === 'ESD' || /^mixt[oa]$/.test(w) && vv.tipo === 'LST-G-NM' || /^biopsias?$/.test(w) && (vv.reseccion === 'pinza fría' || vv.tx === 'pinza') && /\bpinza (?:fria )?(?:de )?biopsia/.test(norm(src)) || /^(?:mucosectomia|emr|rme|polipectomia|reseccion)$/.test(w) && vv.tx === 'emr' || /^(?:diseccion|submucosa|esd|dse)$/.test(w) && vv.tx === 'esd' || /^positiv[oa]$/.test(w) && /cojin|pillow|almohad/.test(norm(src)) && (vv.pillow === 'pos' || (vv.signos || []).indexOf('signo del cojín') >= 0)) return false; return w.length > 2 && clinical(w) && !isLocWord(w) && !GENERIC[w] && !(top.it.f && inName(top.it.f, w)) && chosen(top).indexOf(' ' + w.slice(0, 5)) < 0 && !morphOk(top, w) && !selWord(top, w); }), sec: top.it.act ? asec : top.it.s.id };
  if (typeof hostAlone !== 'undefined' && hostAlone) it.hostAlone = hostAlone;
  soloDicho(top, src); refreshText(it); contradice(it);
  items.push(it);
}
// la palabra está en una opción elegida del hallazgo ("festoneado de pliegues")
function selWord(top, w) {
  if (!top.it.f) return false;
  var V = top.pv && top.pv.vals || {}, st = w.slice(0, 5);
  return (top.it.f.fields || []).some(function (f) { var sel = Array.isArray(V[f.id]) ? V[f.id] : V[f.id] ? [V[f.id]] : []; return sel.length && optsList(f).some(function (o) { return sel.indexOf(o.v) >= 0 && (norm(o.l) + ' ' + norm(String(o.v))).split(/[^a-z0-9]+/).some(function (x) { return x.slice(0, 5) === st; }); }); });
}
// la forma dicha ya la dice el París elegido ("pólipo plano… 0-IIb", "sésil… 0-Is")
var MORPH = [[/^pediculos?$/, /^0-Ip$/], [/^plan[oa]s?$/, /^0-II/], [/^sesil(es)?$/, /^0-Is$/], [/^pediculad[oa]s?$/, /^0-Ip$/], [/^semipediculad[oa]s?$/, /^0-Isp$/], [/^elevad[oa]s?$/, /^0-(IIa|Is)/], [/^deprimid[oa]s?$/, /IIc/]];
// lo mismo para Forrest (coágulo adherido = IIb…) y Montreal ("extensa" = E3)
var MORPH_F = [['forrest', /^(coagulo|adherid[oa])$/, /^IIb$/], ['forrest', /^(vaso|visible)$/, /^IIa$/], ['forrest', /^(hematina|pigmentad[oa]|plan[oa])$/, /^IIc$/], ['forrest', /^(sangrado|activo|activa|jet|chorro|babeo|rezumante)$/, /^I[ab]$/], ['forrest', /^(fibrina|limpi[oa])$/, /^III$/],
  ['montreal', /^(extensa|extensiva|pancolitis)$/, /^E3$/], ['montreal', /^izquierda$/, /^E2$/], ['montreal', /^proctitis$/, /^E1$/]];
function morphOk(top, w) {
  if (!top.it.f) return false;
  var V = top.pv && top.pv.vals || {}, p = V.paris;
  if (w === 'argon' && Object.keys(V).some(function (k) { return Array.isArray(V[k]) && V[k].indexOf('apc') >= 0; })) return true;
  if (p && MORPH.some(function (m) { return m[0].test(w) && m[1].test(p); })) return true;
  return MORPH_F.some(function (m) { return V[m[0]] && m[1].test(w) && m[2].test(V[m[0]]); });
}
function hasField(F, d) { var ids = Array.isArray(d.fid) ? d.fid : [d.fid]; return (F.fields || []).some(function (f) { return ids.indexOf(f.id) >= 0; }); }
function lastFind(items, ok) { for (var i = items.length - 1; i >= 0 && i >= items.length - 3; i--) if (items[i].kind === 'find' && ok(items[i])) return items[i]; return null; }
// [qué se dijo, salvo si…, hallazgo preferido, sección, búsqueda]
var SING_W = /\b(polipo|lesion|ulcera|hernia|lipoma|xantoma|nodulo|estenosis|masa|neoplasia|tumor|angiectasia|erosion|lst|diverticulo|papiloma)\b/, PLUR_W = /\b(polipos|lesiones|ulceras|xantomas|nodulos|masas|angiectasias|erosiones|diverticulos|papilomas|lipomas)\b/;
var RESEC_W = /\b(resecad[oa]s?|resecan?|extirpad[oa]s?|extirpan?)\b/;
var EXIGE = { x_ileocecal: /ileocec|ileon|ileal|ciego|cecal|valvula|crohn|tbc|tubercul|yersinia/, eso_acalasia: /acalasi|chagas|megaesof|motor|roseta|aperistal/, eso_ulcera: /ulcer|escara|cicatri/, x_pliegues_gigantes: /gigant|engrosad|prominent|hipertrof|menetrier|tortuos|aumentad|cerebriform|grues/, les_tne: /neuroendocrin|carcinoide|\btne\b|\bnet\b/, hem_cameron: /cameron|hernia/ };
var SPEC = { eii_cmv: / (cmv|citomegalovirus|sacabocado\w*) /, les_spigelman: / (spigelman|poliposis|paf|polipos|adenomas) /, hem_diverticular: / divert\w* /, eii_crohn: / (crohn|ec|ses|sescd|empedrado|skip|salteadas?|segmentari\w*|aftoid\w*|serpiginos\w*) /, eii_cu: / (pancolitis|rectocolitis|rcu|cu|cuci|mayo|uceis|montreal|ulcerosa) /, les_adenoma_duodenal: / (adenoma\w*|ampuloma|ampular) /, cb_endometriosis: / endometrio\w* /, est_bezoar: / (restos?|aliment\w*|comida|contenido|bezoar|fitobezoar|tricobezoar|farmacobezoar) /,
  // con causa en el nombre: «proctitis leve» no es actínica ni «gastritis antral leve» autoinmune si no lo dijo (v1.2.80)
  cb_actinica: /actin|radi[oca]|irradi|\brt\b/, hem_actinica: /actin|radi[oca]|irradi|\brt\b/, x_eso_actinica: /actin|radi[oca]|irradi|\brt\b/, cb_microscopica: /microscop|colagen|linfocit/, cb_isquemica: /isquem/, est_autoinmune: /autoinmun|biermer|pernicios|anticuerpo/, est_nodular: /nodul|empedrad/, est_aines: /aines?\b|antiinflam|medicament|farmac/, duo_aines: /aines?\b|antiinflam|medicament|farmac/, x_farmacos: /aines?\b|antiinflam|medicament|farmac|checkpoint|inmunoterap/, est_gph: /port|hipertensiv|\bgph\b|mosaico|piel de/, eso_eoe: /eosinof|\beoe\b|erefs|anill|surco|traquealiz/, eso_caustica: /caustic|zargar|soda|cloro|acido/, est_caustica: /caustic|zargar|soda|cloro|acido/, eso_pildora: /pildor|medicament|farmac|comprimid|doxicicl|alendron/, eso_viral: /viral|herpe|\bcmv\b|citomegal|infeccios|\bvhs\b/, eso_candidiasis: /candid|kodsi|micosis|micotic|hongo|placas? blan/, x_eso_negro: /negr|necro/, cb_ulcera_solitaria: /solitari/, x_anisakiasis: /anisak/, les_pancreas_ectopico: /pancrea|umbilic/, les_tne: /\btnes?\b|\bnets?\b|neuroend|carcinoid/, les_linfoma: /linfom|malt/, x_ileon_subepitelial: /subepit|submuc|\btne\b|\bnet\b|neuroend|carcinoid/, hem_cameron: /cameron|hernia/, hem_gave: /gave|sandia|ectasia/, duo_brunner: /brunner/ };
var ACT_N = ['estado', 'Estado no dictado: quedaría «sangrado activo en jet»', / (activo|activa|sangrante|sangrando) /, / (jet|chorro|napa|rezum\w*) /, 'Sangrado activo: ¿en jet o en napa?'];
var NEEDF = { hem_dieulafoy: ACT_N, hem_dieulafoy_eso: ACT_N, hem_dieulafoy_col: ACT_N, hem_pospolipectomia: ['estado', 'Estado no dictado: quedaría «sangrado activo en napa»', ACT_N[2], ACT_N[3], ACT_N[4]],
  duo_estenosis: ['paso', 'Paso del equipo no dictado: quedaría «no franqueable»'], cb_estenosis: ['paso', 'Paso del equipo no dictado: quedaría «franqueable»'], eso_estenosis: ['paso', 'Paso del equipo no dictado: quedaría «con resistencia»'],
  eso_cuerpo_extrano: ['tipo', 'Tipo de cuerpo extraño no dictado: quedaría «bolo alimentario»'],
  hem_diverticular: ['estado', 'Estigma no dictado: quedaría «sin estigmas (fuente presunta)»', / (activo|activa|sangrante|sangrando) /, / (jet|chorro|napa|rezum\w*) /, 'Sangrado activo: ¿en jet o en napa?'] };
var PREFER = [[/\bbarrett\b.*\b(?:desde|entre|de) (?:los )?\d+ ?(?:cm )?(?:a|y|hasta) (?:los )?\d+ ?cm\b/, /\bnodul|lesion|displas|reseca|reseccion|\bemr\b|\brfa\b|radiofrec|argon|ablacion/, 'eso_barrett', 'esofago', 'barrett'], [/\bulcera (?:rectal )?solitaria\b/, null, 'cb_ulcera_solitaria', 'recto', 'ulcera rectal solitaria'], [/\bestenosis anastomotica\b/, /\b(?:gastro\w*|esofago\w*|yeyun\w*|bypass|manga)\b/, 'cb_estenosis', 'colon', 'estenosis benigna anastomotica'], [/\bhernia\b/, /\b(paraesofag\w*|mixta|tipo (ii|iii|iv|2|3|4))\b/, 'eso_hernia_hiatal', 'esofago', 'hernia hiatal'], [/\bbezoar\b/, /\bdivertic|reservorio|anastomosis|bypass|manga/, 'est_bezoar', 'estomago', 'bezoar'], [/\bacalasia\b/, /\bpoem\b|heller|miotom|\bpost|dilatacion/, 'eso_acalasia', 'esofago', 'acalasia'], [/\bsangrado diverticular\b/, null, 'hem_diverticular', 'colon', 'sangrado diverticular'],
  [/\bdiverticulos? (gastricos?|(en|de) (el |la )?(fondo|cuerpo|antro|estomago|cardias|subcardial))\b/, null, 'x_diverticulo_gastrico', 'estomago', 'diverticulo gastrico'], [/\bpolipo (sesil |pediculado )?(duodenal|(en|de) (el |la )?(duodeno|bulbo|segunda porcion))\b/, /\b(glandulas|heterotopi\w*|brunner)\b/, 'les_adenoma_duodenal', 'duodeno', 'adenoma duodenal'],
  [/\bhemorroides?( \w+)? externas?\b/, /\binternas?\b/, 'cb_hemorroides_ext', 'recto', 'hemorroides externas'], [/\b(gave|estomago en sandia)\b/, null, 'hem_gave', 'estomago', 'gave'],
  [/\besofagitis\b/, /eosin|\beoe\b|erefs|caustic|zargar|pildor|medicament|farmac|candid|micot|monili|hong|viral|herp|\bcmv\b|citomeg|infecc|negr|necro|actin|radi|irradi|linfocit|disecan|\bbull|lique/, 'eso_esofagitis_la', 'esofago', 'esofagitis'],
  /* «Esófago: mucosa con erosión lineal de 4 mm en tercio distal» ofrecía erosiones gástricas (v1.2.80) */ [/\berosion(?:es)?\b/, /barrett|gastr|\bantr|\bcuerpo|\bfondo|incisura|curvatura|cameron|bulb|duoden|porcion|caustic|zargar|\bcolon|\brect|ileon|estomago/, 'eso_esofagitis_la', 'esofago', 'esofagitis erosiva', /\besofag|\btercio (?:superior|medio|distal|proximal|inferior)\b/],
  [/\bpolipo\b.*\b(?:mucosectomia|emr)\b.*\bsangr/, /\blst\b|lateral|granular|\bpolipos\b|poliposis|cicatriz|duoden|bulbo|gastric|antro|cuerpo|fondo|cardias/, 'col_polipo', 'colon', 'polipo'], /* «pólipo pediculado…, EMR, sangrado que se controla con clips» no es un LST */
  [/\bproct(?:itis|opatia) actinica\b.*\b(?:argon|apc)\b/, /\bablacion/, 'hem_actinica', 'recto', 'proctopatia actinica sangrado apc'],
  [/\b(?:duodenitis|bulbitis)\b/, /\baines?\b|peptic|\bulcera|caustic|crohn|parasit|giardi|\bbrunner/, 'duo_duodenitis', 'duodeno', 'duodenitis'],
  [/\bpapilomas\b/, /\b(?:anal|perianal|rect)/, 'les_papiloma_escamoso', 'esofago', 'papiloma escamoso esofagico'], [/\b(?:aftas?|(?:ulceras?|erosiones|lesiones) (?:aftos|aftoid)[a-z]*)\b.*\bil(?:eon|eal)|\bil(?:eon|eal)\b.*\b(?:aftas?|aftos|aftoid)/, /\bcrohn|ses ?-?cd|\bcmv\b|citomeg/, 'eii_ileitis', 'colon', 'ileitis aftoides'],
  [/\bpseudomembran/, /\bsin pseudomem/, 'cb_colitis', 'colon', 'colitis pseudomembranas'], [/\bfestonead|\bscalloping\b|\batrofia (?:vellositaria|de (?:las )?vellosidades)|\bvellosidades (?:acortad|atrofi|aplanad|ausent)/, /\bpolip|adenoma/, 'duo_enteropatia', 'duodeno', 'enteropatia'],
  [/\bneoplasia (rectal|(de|del|en) (el )?recto)\b/, null, 'col_neoplasia', 'recto', 'neoplasia avanzada'], [/\bneoplasia (cecal|(de|del|en) (el )?(colon|ciego|sigmoides|ascendente|descendente|transverso|angulo))\b/, null, 'col_neoplasia', 'colon', 'neoplasia avanzada']];
// el texto de la vista previa con los valores que agregó la gramática
var PAPREF = /\b(?:frente|adyacente|proxim[oa]|cercan[oa]|contralateral|opuest[oa]|distal|proximal|junto|vecin[oa]|lateral|\d+ ?[mc]m|lejos|respeta(?:ndo)?|sin compromiso|no compromete)(?: (?:a|al|de|desde|por|bajo|sobre))?(?: la)? papila\b/;
function refreshText(it) { try { if (it.r && !it.r.it.act && RP.resolver && resolver(it.sec).preview) it.r.text = resolver(it.sec).preview(it.r); } catch (e) { } }

// Chrome cierra una frase en cada pausa breve, aunque sea a mitad de la idea: «gastropatía» | «erosiva»,
// «test de ureasa» | «no se tomó». Cada pausa quedaba como línea aparte y la mitad suelta se entendía como OTRO hallazgo
// («erosiva» → esofagitis erosiva) o no se entendía («test de ureasa» solo), y había que repetirlo (Lucho, 2026-12-19).
// Una línea se une a la anterior cuando alguna de las dos quedó incompleta y juntas se entienden mejor.
var JMEMO = Object.create(null), JN = 0;
function lineQ(t) {
  var k = resKey() + '\u0001' + t; if (JMEMO[k]) return JMEMO[k];
  if (++JN > 400) { JMEMO = Object.create(null); JN = 0; }
  var sd0 = SDUO, m = parse0(t), q = { sd: SDUO = sd0, ok: 0, okOther: 0, weak: 0, bad: 0, n: m.items.length, hard: false };
  m.items.forEach(function (it) {
    if (it.kind === 'cmd' || it.kind === 'concl') q.hard = true;
    if (it.status === 'bad') { q.bad++; q.weak++; }
    else if (it.status === 'warn' || it.low) q.weak++;
    else if (it.status === 'ok') { q.ok++; if (it.kind !== 'find') q.okOther++; }
  });
  return (JMEMO[k] = q);
}
// sin sustantivo propio («erosiva», «plana», «negativo», «no se tomó», «de 3 cm»): es la cola de la frase anterior
function fragLine(t) {
  var n = norm(t).replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n || SEC_W.some(function (x) { return x[0].test(n); })) return false;
  return !LX.fillers(prep(t)).split(' ').some(headFind);
}
// sustantivo que nombra un hallazgo (no un adjetivo: prep() deja «erosiva» como «erosiv», «elevada» como «elevad»)
function headFind(w) { return headNoun(w) && nounish(w); }
function nounish(w) { return findNoun(w) && !/(ad|id|iv|ic)$/.test(w); }
// «Lesión de extensión lateral de 38 mm en ángulo esplénico»: trae su nombre, su sitio y su medida; no es la cola del renglón anterior (v1.2.80)
function otroH(l) { var x = RE_NOMC.exec(l); return !!x && !/[a-záéíóúñ]{3}/i.test(l.slice(0, x.index).replace(/\b(?:una?s?|unos|dos|tres|cuatro|cinco|seis|varios|varias|m[uú]ltiples|escas[oa]s|peque[ñn][oa]s?|se|observan?|aprecian?|identifican?|visualizan?|evidencian?|hay)\b/gi, '')) && RE_SITC.test(l); } /* «Hemorroides grado III\nAftas en íleon terminal» (v1.2.80) */
function nueva(l) { var x = RE_NOMC.exec(l); return !!x && x.index < 24 && RE_SITC.test(l) && /\d\s*(?:mm|cm|mil|cent)/i.test(l); }
var OPEN_END = /\b(de|del|la|el|los|las|en|con|a|al|y|e|por|sin|test|prueba|tipo|grado|clase)$/;
function joinBroken(raw) {
  var lines = String(raw || '').split(/\n+/), out = [];
  lines.forEach(function (b) {
    if (!b.trim()) return;
    var a = out.length ? out[out.length - 1] : '';
    /* un renglón con viñeta, o que abre con su sitio («En fondo lesión…»), es otra frase (v1.2.80) */ if (/^\s*(?:[-–—•*·>]+|\d{1,2}[.)])\s+\S/.test(b)) { out.push(b.replace(/^\s*(?:[-–—•*·>]+|\d{1,2}[.)])\s+/, '')); return; }
    if (!a || RE_ENSI.test(b) || nueva(b) && nueva(a) || otroH(b) && !OPEN_END.test(norm(a).replace(/[.;,\s]+$/, '')) && (!RE_NOMC.test(a) && ALC.test(prep(a)) || RE_NOMC.test(a) && !/,\s*$/.test(a)) || /^\s*anastomosis\s/i.test(b) && /[a-z]{4}/i.test(a) && !/\b(?:de|la|el|en|con|y)\s*$/i.test(a) || /(?:^|[.,;]\s*)sin\s+(?:complicaciones|incidentes|eventos)[a-z\s]*[.;]?\s*$/i.test(a)) { out.push(b); return; }
    // lo que splitSegments/parse ya unen a su manera: «uno en…/otro…/ambos…», «5 muestras», «ureasa… ureasa positiva»,
    // técnica o corrección tras una pausa, título de sección
    var nb0 = norm(b).replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(?:y |e )?(?:un[oa]|otr[oa]s?|ambos|ambas|los dos|las dos|tod[oa]s|(?:el|la) primer[oa]|perdon|no perdon)\b/.test(nb0) || /^(?:con |son |se toman )?(?:\d+|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) (?:muestras?|fragmentos?)$/.test(nb0) ||
      /\b(biopsi\w*|sydney|ureasa|boston|retiro)\b/.test(nb0) || LINE_CONT.test(nb0) || CONT_NOUN.test(nb0.split(' ')[0]) || contLine(b, a)) { out.push(b); return; }
    var a0 = a.replace(/[.;,\s]+$/, ''), na = norm(a0), m = a0 + ' ' + b.replace(/^[.;,\s]+/, '');
    // «esofagitis grado A», «Los Ángeles A»: esa «a» es el grado, no una preposición (se comía el hallazgo siguiente)
    if (OPEN_END.test(na) && !/\b(grado|clase|tipo|angeles|la|child|estadio) [ae]$/.test(na)) { out[out.length - 1] = m; return; }
    var qa = lineQ(a0), qb = lineQ(b), fb = !qb.okOther && fragLine(b);
    if (qa.hard || qb.hard || (!qa.n && !qa.bad) || (!qb.n && !qb.bad && !fb)) { out.push(b); return; }
    var wa = qa.weak, wb = qb.weak + (fb ? 1 : 0);
    if (!(wa + wb)) { out.push(b); return; }
    var qm = lineQ(m);
    // la cola sin sustantivo propio va siempre con la frase anterior (mejor una tarjeta ámbar que un hallazgo inventado)
    // dos frases que nombran cada una lo suyo («estenosis esofágica distal» | «anillo de Schatzki») no se funden en una sola tarjeta
    if (!fb && qm.n < qa.n + qb.n && headFind(LX.fillers(prep(b)).split(' ')[0]) && !fragLine(a0)) { out.push(b); return; }
    if (!qm.hard && qm.bad <= qa.bad + qb.bad && (fb ? qm.ok + qm.weak >= qa.ok + qa.weak : qm.weak < wa + wb && qm.ok >= qa.ok + qb.ok)) out[out.length - 1] = m;
    else out.push(b);
  });
  return out.join('\n');
}
// siglas, numeración y puntos que no terminan frase: se escriben completos antes de leer, para que nada se corte ni se pierda
var SIGL = [/* «boston 7 2-3-2», «se saca con pinza» (v1.2.80) */ [/\b(boston)[ \t]*:?[ \t]*(?:de[ \t]+|total[ \t]+)?([0-9])[ \t]+([0-3])([ \t]*[-+\/ ][ \t]*)([0-3])[ \t]*[-+\/ ][ \t]*([0-3])(?![\d\-+\/]|[ \t]*(?:mm|cm|p[oó]lipo))/gi, function (m, b, n, x, s, y, z) { return +n === +x + +y + +z ? b + ' ' + x + '-' + y + '-' + z : m; }], [/\bse saca(n|ron)?(?=\s+(?:con|mediante)\s+(?:asa|pinza))/gi, 'se reseca$1'], [/\bH\.?\s*pylori\b/gi, 'Helicobacter pylori'], [/\bMayo[ \t]+endosc(?:[oó]pico|\.)?[ \t]*:?[ \t]*(?:de[ \t]+|grado[ \t]+)?(?=[0-3]\b)/gi, 'Mayo '], /* «hemorroides internas GII», «várices esofágicas G2»: el grado (v1.2.80) */ [/\b((?:hemorroides|v[aá]rices)[^.;,\n\d]{0,40}?)[ \t]*\bG\.?[ -]?(IV|I{1,3}|[1-4])\b(?!\s?[mc]m|[.,]\d)/gi, '$1 grado $2'], [/\bHH\b/g, 'hernia hiatal'], [/(^|[^A-Za-zÁÉÍÓÚÑáéíóúñ])(?:VVEE|V\.E\.|VE)(?![A-Za-zÁÉÍÓÚÑáéíóúñ])/g, '$1várices esofágicas'], [/\bVG\b(?= )/g, 'várices gástricas'], [/\b(v[aá]rices[^.;\n]{0,40}?)\b(?:con )?(?:PR|RC|RCS|RW)\s*\(?\s*\+\s*\)?/gi, '$1con signos rojos'], [/\b(v[aá]rices[^.;\n]{0,40}?)\b(?:con )?(?:PR|RC|RCS)\s*\(?\s*[-–]\s*\)?(?!\w)/gi, '$1sin signos rojos'], [/\b(v[aá]rices[^.;\n]{0,40}?)\bcon PR\b/g, '$1con puntos rojos'],
  [/\b(?:LEB|EVL|LVE)\s*(?:x|con|de|:|#)?\s*(\d+)(?: bandas?)?\b/g, 'ligadura con $1 bandas'], [/\b(?:LEB|EVL|LVE)\b/g, 'ligadura con bandas'], [/\b(?:GPH|GHP|GHT|GHTP|GPHT|[Gg]hp|[Gg]ph)\b/g, 'gastropatía hipertensiva portal'], [/\bgastropat[ií]a (?:de|por|asociada a) (?:la )?hipertensi[oó]n portal\b/gi, 'gastropatía hipertensiva portal'], [/\bMI\b(?=,? (?:antral|corporal|en |del? |extens|focal|leve|sever|moderad|incomplet|complet))/g, 'metaplasia intestinal'], [/\b(?:mediante|con|por|v[ií]a) EMR\b/g, 'mediante mucosectomía'], [/\b(?:UGE|UEG|UEEG)\b/g, 'unión esofagogástrica'], [/\bE\.?E\.?I\.?(?= )/g, 'EEI'],
  [/\b[Bb][Xx]s?\b\.(?=[ \t]*(?:[:x\d(#a-záéíóúñ]|X ?\d|Antr|Cuerp|Incis|Fond|Es[oó]f|Est[oó]m|Duod|Bulb|D ?[12]\b|[IÍ]leon|Colon|Recto|Ciego|Sigm|Asc|Desc|Transv|Distal|Proximal|ANTR|CUERP|INCIS|FOND|ES[OÓ]F|EST[OÓ]M|DUOD|BULB|[IÍ]LEON|COLON\b|RECTO|CIEGO|SIGM|ASC|DESC|TRANSV|DISTAL|PROXIMAL|DE\b|EN\b))/g, 'biopsias'], [/\b[Bb][Xx]s?\b\.(?=[ \t]*[A-ZÁÉÍÓÚÑ])/g, 'biopsias.'], [/\b[Bb][Xx]s?\b(?=[ \t]*[:x\d(#a-záéíóúñA-ZÁÉÍÓÚÑ])/g, 'biopsias'], [/\b(?:test (?:de )?)?(?:ureasa(?: r[aá]pida)?|TRU|TU|T\.U\.|CLO(?:[ -]?test)?)[ \t]*[:=]?[ \t]*(?:\([ \t]*(?:[-–—]+|neg\w*)[ \t]*\)|neg(?:ativ[oa])?\b|[-–—](?=[ \t]*(?:[.,;\n]|$)))/gi, 'test de ureasa negativo'], [/\b(?:test (?:de )?)?(?:ureasa(?: r[aá]pida)?|TRU|TU|T\.U\.|CLO(?:[ -]?test)?)[ \t]*[:=]?[ \t]*(?:\([ \t]*(?:\++|pos\w*)[ \t]*\)|pos(?:itiv[oa])?\b|\++(?=[ \t]*(?:[.,;\n]|$)))/gi, 'test de ureasa positivo'], [/\b[Uu]rea[ \t]*:?[ \t]*\([ \t]*(?:[-–—]+|neg\w*)[ \t]*\)/g, 'test de ureasa negativo'], [/\b[Uu]rea[ \t]*:?[ \t]*\([ \t]*(?:\++|pos\w*)[ \t]*\)/g, 'test de ureasa positivo'], [/^[ \t]*(?:dx|dg|diagn[oó]stico)\.?[ \t]+(?:de[ \t]+)?ingreso[ \t]*:?[ \t]*(?=\S)/gim, 'Indicación: '],
  [/\b([Aa]prox|[Pp]rox|[Dd]ist|[Ss]up|[Ii]nf|[Ii]nt|[Ee]xt|[Ii]zq|[Dd]er|[Aa]sc|[Dd]esc|[Tt]ransv|[Pp]ost|[Mm]ed|[Ss]eg|[Pp][oó]rc|[Dd]iam)\.(?=[ \t]+[a-zñáéíóú\d(])/g, '$1'], [/\b(mm|cms?)\.(?=[ \t]+[a-zñáéíóú(])(?![ \t]+[a-zñáéíóú ]{3,32}:)(?![ \t]+(?:el |la )?(?:colon|ciego|recto|sigmoides|rectosigmoides|antro|cuerpo|fondo|incisura|cardias|bulbo|duodeno|est[oó]mago|es[oó]fago|[ií]leon|ascendente|transverso|descendente|[aá]ngulo|segunda porci[oó]n|resto|mucosa|l[ií]nea z|p[ií]loro)(?: [a-zñáéíóú]+){0,3} (?:normal|con|sin|de aspecto|indemne|permeable|conservad[oa]))(?![ \t]+(?:se (?:llega|progresa|avanza|explora|intuba|retira)|retiro|tiempo de|retrovisi[oó]n|en retro|hasta el? ?ciego|boston|kimura|hill)(?![a-záéíóúñ]))(?![ \t]+(?:(?:(?:a|en) [^.,;\n]{2,50}?,? )?(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|\d{1,2}|m[uú]ltiples|vari[oa]s|se observan?) ){0,2}(?:p[oó]lipos?|[uú]lceras?|lesi[oó]n(?:es)?|angiectasias?|angiodisplasias?|neoplasias?|tumor(?:es)?|lipomas?|divert[ií]culos?|erosi[oó]n(?:es)?|estenosis|n[oó]dulos?|v[aá]rices|cordones|xantomas?|cicatri(?:z|ces)|aftas?|placas?|eritema|anastomosis|atrofia|melanosis|proctitis|ile[ií]tis|bulbitis|duodenitis|ghp|gave|hernia|gastropat[ií]a|gastritis|hemorroides|esofagitis|barrett|colitis|lst|mucosa|bulbo|duodeno|est[oó]mago)|frascos?|biopsias?|test|ureasa)(?![a-záéíóúñ]))/g, '$1'], [/^([ \t]*)[Aa]nt\.?[ \t]*:/gm, '$1Antecedentes:'], [/\bBBPS\b/gi, 'Boston'], [/\b(?:VEDA|VCC)[ \t]*:[ \t]*/g, ''], [/((?:^|[.:;,\n]|\bcon|\by)[ \t]*)L\.?A\.?[ \t-]{0,2}([A-D])(?=[ \t]*(?:[.,;)\n]|$))/g, '$1esofagitis LA $2'], [/^([ \t]*)(?:alta|baja)[ \t]*:[ \t]*/gim, '$1'],
  [/\b(?:uni[oó]n|transici[oó]n)\s+(?:escamo-?columnar|escamo-?cil[ií]ndrica)(?=\s+a\s+(?:los\s+)?\d)/gi, 'línea Z'], [/\bLZ[ \t]*[:=]?[ \t]*(?:a[ \t]+)?(?:los[ \t]+)?(\d{2}(?:[.,]\d)?)(?:[ \t]*cms?\b)?/g, 'línea Z a $1 cm'], [/(^|[\s,.:;(])Es[oó]f(?:ag)?\b\.?(?=[ \t]*(?::|[a-zñáéíóú\d]))/g, '$1Esófago'], [/(^|[\s,.:;(])[Ss] ?\/ ?[Ll]\b(?!\s*\d)(?:\.(?=[ \t]*[a-z,;]))?/g, '$1sin lesiones'], [/(^|[\s,.:;(])[Ss] ?\/ ?(?:[Aa]lt|[Pp]art)\b(?:\.(?=[ \t]*[a-z,;]))?/g, '$1sin alteraciones'],
  /* «angiectasias en ciego, se tratan con argón plasma» (v1.2.80) */ [/((?:angiectasias?|angiodisplasias?)[^.;\n]*?)\s*[,.]?\s+(?:que\s+)?se\s+(?:tratan?|fulguran?|coagulan?|cauterizan?|ablacionan?|(?:realiza|efect[uú]a|aplica)(?=\s+(?:arg|apc|coag)))(?:\s+(?:todas|ambas))?(?:\s+(?:con|mediante|por))?\s+(?:(?:coagulaci[oó]n|electrocoagulaci[oó]n|terapia)\s+(?:con|por|de)\s+)?(?:arg[oó]n(?:[ -]plasma)?|plasma\s+(?:de\s+)?arg[oó]n|apc)(?![a-záéíóúñ])/gi, '$1, tratadas con APC']];
function siglas(t) { SIGL.forEach(function (s) { t = t.replace(s[0], s[1]); }); return t; }
// dictado de corrido, solo con comas: «…estenosis de 10 mm, en incisura úlcera de 16 mm»: el sitio que abre el hallazgo siguiente no es del anterior (v1.2.80)
var SITC = '(?:(?:el|la)\\s+)?(?:colon\\s+(?:ascendente|transverso|descendente|sigmoides|derecho|izquierdo)|ciego|ascendente|transverso|descendente|sigmoides|[aá]ngulo\\s+(?:hep[aá]tico|espl[eé]nico)|rectosigmoides|recto(?:\\s+(?:distal|proximal|medio|inferior|superior|alto|bajo))?|antro|cuerpo(?:\\s+g[aá]strico)?|fondo(?:\\s+g[aá]strico)?|incisura(?:\\s+angularis)?|cardias|bulbo(?:\\s+duodenal)?|segunda\\s+porci[oó]n(?:\\s+duodenal)?|d ?2|[ií]leon(?:\\s+terminal)?|es[oó]fago(?:\\s+(?:proximal|superior|medio|distal|inferior))?|tercio\\s+(?:proximal|superior|medio|distal|inferior)(?:\\s+del?\\s+es[oó]fago)?|duodeno|est[oó]mago|colon)';
var NOMC = '(?:p[oó]lipos?|[uú]lceras?|ulceraci[oó]n(?:es)?|lesi[oó]n(?:es)?|angiectasias?|angiodisplasias?|neoplasias?|tumor(?:es)?|tumoraci[oó]n|masas?|lipomas?|divert[ií]culos?|erosi[oó]n(?:es)?|estenosis|n[oó]dulos?|v[aá]rices|xantomas?|lst|cicatri(?:z|ces)|placas?|aftas?|hernia|gastropat[ií]a|gastritis|colitis|proctitis|ile[ií]tis|esofagitis|(?:pan|recto|procto)colitis|hemorroides|fisuras?\\s+anal(?:es)?|p[aá]ncreas|quistes?|cuerpo\\s+extra[ñn]o)';
var CARA = '(?:(?:la\\s+)?(?:cara|pared|curvatura|vertiente|regi[oó]n|zona|porci[oó]n)\\s+(?:anterior|posterior|superior|inferior|lateral|medial|interna|externa|mayor|menor|alta|baja|proximal|distal|media)\\s+del?\\s+)?'; /* «…, en cara posterior de bulbo úlcera» quedaba en el esófago del Mallory-Weiss de antes (v1.2.80) */
var ENSI = '(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia|constata|encuentra|ve)n?\\s+)?en\\s+(?:' + CARA + SITC + '|(?:la\\s+)?curvatura\\s+(?:mayor|menor)(?:\\s+(?:proximal|distal|alta|baja))?)(?:\\s*(?:,|\\s(?:y|e))\\s+(?:en\\s+)?' + SITC + ')*\\s*,?\\s+(?:(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia|constata|encuentra|ve)n?|hay|existen?|presenta)\\s+)?(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\\d{1,2}|m[uú]ltiples|vari[oa]s|escas[oa]s|peque[ñn][oa]s?|gran(?:des?)?|extens[oa]s?)\\s+){0,2}' + NOMC + '(?![a-záéíóúñ])';
var RE_BXLE = new RegExp('((?:^|[^a-záéíóúñ])(?:se\\s+biopsian?|se\\s+toman?\\s+(?:biopsias?|muestras?))(?:\\s*\\(?\\s*(?:x\\s*)?\\d{1,2}\\s*(?:muestras?|biopsias?|fragmentos?)?\\s*\\)?)?)\\s*,\\s*(?=(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|\\d{1,2}|m[uú]ltiples|vari[oa]s|escas[oa]s|peque[ñn][oa]s?)\\s+){0,2}' + NOMC + '(?![a-záéíóúñ])(?!\\s*(?:x|\\(|:)\\s*\\d))', 'gi'); /* «Se biopsia (7 muestras), LST de 42 mm en ciego»: la lesión quedaba dentro del frasco (v1.2.80) */
var RE_COMA = new RegExp('\\s*,\\s*(?:y\\s+)?(' + ENSI + ')', 'gi'), RE_ENSI = new RegExp('^\\s*(?:y\\s+)?' + ENSI, 'i'), RE_COMA2 = new RegExp('\\s*,\\s*(?=' + SITC + '\\s*:)', 'gi'), RE_COMA3 = new RegExp('\\s*,\\s*(?=' + SITC + '\\s+con\\s+(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|\\d{1,2}|m[uú]ltiples|vari[oa]s|escas[oa]s|peque[ñn][oa]s?)\\s+){0,2}' + NOMC + '(?![a-záéíóúñ]))', 'gi'); /* «…en cuerpo, se tratan con argón, bulbo con erosiones» (v1.2.80) */
var RE_YCOLON = /((?:^|[^a-záéíóúñ])(?:ciego|ascendente|transverso|descendente|sigmoides|hep[aá]tico|espl[eé]nico|recto|rectosigmoides)\s+(?:y|e)\s+(?:(?:de|en)\s+)?(?:el\s+)?)colon\s+(?=(?:ascendente|transverso|descendente|sigmoides)(?![a-záéíóúñ]))/gi;
var RE_YEN = new RegExp('\\s+(?:y|e)\\s+(' + ENSI + ')', 'gi'), RE_NOMC = new RegExp('(^|[^a-záéíóúñ])' + NOMC + '(?![a-záéíóúñ])', 'i');
// «neoplasia de 4 cm en recto, LST de 37 mm en ángulo esplénico», «Pólipo recto 19 mm» (v1.2.80)
var RE_SITC = new RegExp('(^|[^a-záéíóúñ])' + SITC + '(?![a-záéíóúñ])', 'i'), RE_OTRO = new RegExp('\\s*,\\s*(?:y\\s+)?((?:(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia)n?\\s+)?(?:una?\\s+)?(?:lst|lesi[oó]n(?:es)?\\s+(?:de\\s+)?(?:extensi[oó]n|crecimiento)\\s+lateral|neoplasias?|tumor(?:es)?|tumoraci[oó]n|masas?|estenosis))(?![a-záéíóúñ])[^.,;\\n]{0,60}?\\sen\\s+' + SITC + '(?![a-záéíóúñ]))', 'gi');
var RE_TEL = /((?:^|[^a-záéíóúñ])(?:p[oó]lipos?|[uú]lceras?|lesi[oó]n(?:es)?|angiectasias?|angiodisplasias?|lipomas?|neoplasia|tumor|lst(?:\s+(?:no\s+)?granular)?|estenosis)(?:\s+(?:s[eé]sil(?:es)?|pediculad[oa]s?|plan[oa]s?|vegetante))?)\s+(recto|duodeno|est[oó]mago|es[oó]fago|[ií]leon|colon\s+(?:ascendente|transverso|descendente|sigmoides|derecho|izquierdo)|ciego|ascendente|transverso|descendente|sigmoides|[aá]ngulo\s+(?:hep[aá]tico|espl[eé]nico)|antro|cuerpo|fondo|bulbo|cardias|incisura)(?=(?:\s+(?:distal|medio|proximal|inferior|superior|alto|bajo|terminal))?\s*,?\s+(?:de\s+)?\d{1,3}(?:[.,]\d)?\s?(?:mm|cm|mil[ií]metros?|cent[ií]metros?)(?![a-záéíóúñ]))/gi;
// «…resecado con asa caliente. Presenta sangrado inmediato que se controla con 2 hemoclips»: es el lecho de esa resección (v1.2.80)
var RE_SGP = /((?:^|[.\n])[^.\n]*\b(?:asa\s+(?:fr[ií]a|caliente)|(?:con|,)\s+pinza|emr|esd|resec|polipect|mucosect|extirp|extra[ií]|disecci[oó]n\s+submucosa)(?:[^.\n]|\.(?=\d))*)\.\s+(?=(?:(?:se\s+)?(?:presenta|observa|produce|evidencia|constata|aprecia|hay|con|queda)\s+)?(?:(?:leve|escaso|discreto|m[ií]nimo|ligero)\s+)?sangrado(?![a-z])[^.\n]*(?:control|cohib|autolimit|cede|cesa|detien|trat))/gi;
var RE_NBX = new RegExp('(^|[.;\\n]\\s*)((?:en\\s+)?' + SITC + ')((?:\\s*,)?(?:\\s+(?:de|con|mucosa|aspecto|color|calibre|se|observa|ve|aprecia|impresiona)){0,5}\\s+(?:normal(?:es)?|sin\\s+(?:lesiones|alteraciones|hallazgos)|conservad[oa]s?|indemnes?))\\s*[,.]\\s*((?:y\\s+)?se\\s+toman?\\s+(?:\\d{1,2}\\s+|un[oa]?\\s+|dos\\s+|tres\\s+|cuatro\\s+|cinco\\s+|seis\\s+|ocho\\s+)?(?:biopsias?|muestras?))(?=\\s*(?:[.;\\n]|$))', 'gi');
var RE_TODC = new RegExp('((?:^|[^a-záéíóúñ])(?:tod[oa]s|ambos|ambas)\\s[^.;,\\n]*?(?:asa|pinza|emr|mucosect|resec|extirp|arg[oó]n|apc)[^.;,\\n]*)\\s*,\\s*(?=(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia)n?\\s+)?(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\\d{1,2}|m[uú]ltiples|vari[oa]s|escas[oa]s)\\s+)?' + NOMC + '(?![a-záéíóúñ]))', 'gi');
var RE_ADS = new RegExp('(^\\s*(?:[-–—*•·]\\s*)?|[.;,\\n]\\s*(?:[-–—*•·]\\s*)?)a\\s+(?:los\\s+)?(\\d{2}(?:[.,]\\d)?)\\s*(?:cm|cent[ií]metros)\\s+(?:(?:de|desde)\\s+)?(?:(?:la|los)\\s+)?(?:ads?|arcada(?:\\s+dentaria)?(?:\\s+superior)?|incisivos)(?![a-záéíóúñ])\\s*,?\\s*(?:(?:hay|existe|presenta|se\\s+(?:observa|aprecia|identifica|visualiza|evidencia|constata|encuentra|ve)n?)\\s+)?((?:una?\\s+)?' + NOMC + '(?![a-záéíóúñ])[^.;,\\n]*(?:\\.\\d[^.;,\\n]*)*)', 'gi');
// dictado de corrido, sin decir «punto» ni «coma» (así lo entrega el micrófono): «hemorroides grado II en colon transverso cinco angiectasias» ponía las angiectasias en el recto (v1.2.80)
var VERO = '(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia|constata|encuentra|ve)n?|hay|existen?|presenta)', CNTO = '(?:(?:un[oa]?s?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\\d{1,2}|m[uú]ltiples|vari[oa]s|escas[oa]s|numeros[oa]s|peque[ñn][oa]s?|gran(?:des?)?|extens[oa]s?)\\s+){0,2}', FINO = '(?![a-záéíóúñ])', SITO = SITC + FINO + '(?!\\s+extra[ñn])';
var HALO = '(?:' + NOMC + '|(?:(?:mucosa\\s+)?(?:de\\s+)?color\\s+salm[oó]n[^.;,\\n]{0,40}?)?(?:es[oó]fago\\s+de\\s+)?barrett|mallory|candidiasis|hh|cordones|bezoar|duodenitis|bulbitis|enteritis|dieulafoy|melanosis|metaplasia|atrofia|eritema(?!\\s+peri)|papilomas?|ectasias?|gave|pseudop[oó]lipos|f[ií]stulas?|desgarros?|anastomosis|acalasia|adenomas?|c[aá]ncer|polipectom[ií]a)' + FINO;
var RO_CLA = /(?:eggim(?:\s*(?:de\s+)?\d{1,2})|kimura(?:[\s-]+takemoto)?\s+[co][\s-]?[1-3]|hill\s+(?:grado\s+|tipo\s+)?(?:i{1,3}|iv|[1-4])|(?:test\s+(?:r[aá]pido\s+)?(?:de\s+)?)?ureasa\s+(?:positiv[oa]|negativ[oa]))(?![a-záéíóúñ\d])/gi;
var RO_A = new RegExp('(?:' + VERO + '\\s+)?en\\s+(?:' + CARA + SITO + '|(?:la\\s+)?curvatura\\s+(?:mayor|menor)(?:\\s+(?:proximal|distal|alta|baja))?' + FINO + ')(?:\\s+(?:y|e)\\s+(?:en\\s+)?' + CARA + SITO + ')*', 'gi'), RO_B = new RegExp(SITO + '(?:\\s+(?:y|e)\\s+' + SITO + ')*', 'gi'), RO_N = new RegExp('(?:' + VERO + '\\s+)?' + CNTO + '(?:mucosa(?:\\s+(?:esof[aá]gica|g[aá]strica|duodenal|antral|corporal|col[oó]nica|rectal|ileal))?\\s+con\\s+)?(?:(?:[aá]reas?|focos?|parches?|islotes?|zonas?)\\s+(?:extens[oa]s?\\s+|focales?\\s+|aislad[oa]s?\\s+)?de\\s+)?' + HALO, 'gi'), RO_X = /(?:se\s+(?:toman?|obtienen)\s+(?:\S+\s+)?)(?:biopsias?|muestras)(?![a-záéíóúñ])|biopsias?(?![a-záéíóúñ])|se\s+biopsian?(?![a-záéíóúñ])|frascos?\s+\d/gi;
var RO_FIN = /(?:(?:hasta|al?)\s+(?:el\s+)?(?:ciego|[ií]leon(?:\s+(?:terminal|distal))?)|hasta\s+(?:la\s+)?(?:segunda|tercera)\s+porci[oó]n(?:\s+(?:duodenal|del\s+duodeno))?|v[aá]lvula(?:\s+ileocecal)?|orificio\s+apendicular|boston[^a-z]*\d[\d\s+\-\/=]*|kimura(?:[\s-]+takemoto)?\s+[co][\s-]?[1-3]|hill\s+\S+|eggim\s+\d{1,2}|ureasa\s+(?:positiv|negativ)[oa]|normal(?:es)?|sin\s+(?:lesiones|alteraciones|hallazgos)|permeable|indemnes?|conservad[oa]s?|\d+\s*min(?:utos?)?|(?:para|a)\s+(?:esd|emr|cirug[ií]a|resecci[oó]n(?:\s+(?:endosc[oó]pica|quir[uú]rgica))?|disecci[oó]n\s+submucosa(?:\s+endosc[oó]pica)?))\s*$/i, RO_ADS = new RegExp('\\s+(?=a\\s+(?:los\\s+)?\\d{2}\\s*(?:cm|cent[ií]metros)\\s+(?:(?:de|desde)\\s+)?(?:(?:la|los)\\s+)?(?:ads?|arcada|incisivos)(?:\\s+dentaria)?(?:\\s+superior)?\\s+(?:' + VERO + '\\s+)?(?:una?\\s+)?' + NOMC + FINO + ')', 'gi');
var RO_BXN = new RegExp('((?:biopsias?|muestras)\\s+(?:de\\s+|en\\s+)?)((?:\\s*(?:y\\s+|e\\s+)?(?:de\\s+)?' + SITO + '\\s+(?:x\\s*|por\\s+)?\\d{1,2}(?![\\d.,]*\\s*(?:mm|cm|%|\\d|' + NOMC + '))(?:\\s+(?:muestras?|biopsias?)' + FINO + ')?)+)', 'gi'), RO_SIG = new RegExp('^\\s*(?:(?:de|en)\\s+)?(?:(?:el|la)\\s+)?' + SITO, 'i'), RO_BX1 = new RegExp('(' + SITO + ')\\s+(?:x\\s*|por\\s+)?(\\d{1,2})(?:\\s+(?:muestras?|biopsias?)' + FINO + ')?\\s*(?:(?:y|e)\\s+)?(?:de\\s+)?', 'gi');
var RO_D = /(?:antr(?:al|ales)|corporal(?:es)?|f[uú]ndic[oa]s?|pang[aá]stric[oa]|bulbar(?:es)?|cardial(?:es)?|cecal(?:es)?|rectal(?:es)?|segmentari[oa]s?)(?![a-záéíóúñ])/gi, RO_SIGUE = /^\s*(?:(?:tratad|resecad|extirpad|ligad|biopsiad|fulgurad|coagulad|dilatad|extra[ií]d|removid|manejad)[oa]s?|(?:que\s+)?se\s+(?:trat|resec|lig|dilat|biops|aplic|coloc|inyect|realiz|efect[uú]|fulgur|coagul|tat[uú]|extra|recuper|marc|captur|tom|instal|remuev)\w*|polipectom[ií]a|mucosectom[ií]a|resecci[oó]n|ligadura|(?:con|mediante|por|v[ií]a)\s+(?:asa|pinza|emr|esd|apc|arg[oó]n|mucosectom|disecci[oó]n|clip|hemoclip|banda|bal[oó]n)|par[ií]s|forrest|signo\s+del?)(?![a-záéíóúñ])/i;
function toks(re, s, k) { var o = [], m; re.lastIndex = 0; while ((m = re.exec(s))) { if (!m[0]) { re.lastIndex++; continue; } if (m.index && /[a-záéíóúñ\d]/i.test(s.charAt(m.index - 1))) { re.lastIndex = m.index + 1; continue; } o.push({ k: k, a: m.index, z: m.index + m[0].length, t: norm(m[0]) }); } return o; }
// «antro con eritema leve», «antro y cuerpo eritematosos», «en antro, mucosa eritematosa»: es la misma gastropatía eritematosa que «eritema antral»
var RO_ERI = /(^|[.;,\n]\s*|\s)(?:en\s+)?(?:(?:el|la)\s+)?(antro\s+y\s+cuerpo|cuerpo\s+y\s+antro|antro|cuerpo)(?:\s+g[aá]strico)?,?\s+(?:(?:con|de)\s+)?(?:(leve|levemente|discret[oa]|discretamente|moderad[oa]|moderadamente|sever[oa]|marcad[oa]|intens[oa])\s+)?(?:mucosa\s+)?(?:(leve|levemente|discret[oa]|discretamente|moderad[oa]|moderadamente|sever[oa]|marcad[oa]|intens[oa])\s+)?(?:eritema|eritematos[oa]s?)(?:\s+(leve|discret[oa]|moderad[oa]|sever[oa]|marcad[oa]|intens[oa]))?(?=\s*(?:[.;\n]|$))/gi;
var RO_ERJ = /(^|[.;,\n]\s*|\s)eritema\s+(leve|discreto|moderado|severo|marcado|intenso)\s+(?:en\s+|de\s+)(?:el\s+)?(antro\s+y\s+cuerpo|cuerpo\s+y\s+antro|antro|cuerpo)(?:\s+g[aá]strico)?(?=\s*(?:[.;\n]|$))/gi;
function eritema(t) { return t.replace(RO_ERJ, '$1$3 con eritema $2').replace(RO_ERI, function (m, a, s, g1, g2, g3) { var g = norm(g1 || g2 || g3 || ''), d = /antro/i.test(s) ? /cuerpo/i.test(s) ? 'antral y corporal' : 'antral' : 'corporal'; return a + 'gastropatía eritematosa ' + d + (g ? /^(?:lev|discr)/.test(g) ? ' leve' : /^moder/.test(g) ? ' moderada' : ' severa' : ''); }); }
// «Se llega a ciego. Se identifica válvula ileocecal»: una sola frase, el alcance
var RO_VIC = /((?:ciego|[ií]leon(?:\s+(?:terminal|distal))?))\s*[.,;]?\s+(?:y\s+)?se\s+(?:identifican?|visualizan?|observan?|reconocen?|aprecian?)\s+(?:la\s+|el\s+)?(?=v[aá]lvula(?:\s+ileocecal)?(?![a-záéíóúñ])\s*(?:[.,;\n]|$|y\s+(?:el\s+)?orificio|normal|de\s+aspecto|e\s+[ií]leon|se\s|en\s|con\s|\w+\s)|orificio\s+apendicular)/gi;
// «boston 6 se progresa hasta ciego retiro 9 minutos esófago normal estómago normal»: cada cosa del examen abre su frase
var LUGN = '(?:' + SITC + FINO + '|(?:es[oó]fago|est[oó]mago|duodeno|colon|[ií]leon(?:\\s+(?:terminal|distal))?|p[ií]loro|cardias|(?:uni[oó]n|transici[oó]n)\\s+(?:esofagog[aá]strica|escamocolumnar)|mucosa(?:\\s+(?:esof[aá]gica|g[aá]strica|duodenal|col[oó]nica|rectal|ileal))?|anastomosis|resto(?:\\s+de(?:l|\\s+la)?\\s+(?:examen|colon|mucosa|est[oó]mago|duodeno|es[oó]fago))?)' + FINO + ')';
var RO_NOR = new RegExp(LUGN + '(?:\\s+(?:y|e)\\s+' + LUGN + ')*\\s+(?:(?:de\\s+)?(?:aspecto|calibre|distensibilidad|caracter[ií]sticas|configuraci[oó]n)\\s+)?(?:normal(?:es)?|sin\\s+(?:lesiones|alteraciones|hallazgos(?:\\s+patol[oó]gicos)?)|permeables?|conservad[oa]s?|indemnes?|(?:in)?competentes?|(?:in)?continentes?)' + FINO, 'gi');
var RO_ZN = /(?:l[ií]nea\s+z|uni[oó]n\s+(?:esofagog[aá]strica|escamocolumnar)|uge|ueg|pinza(?:miento)?\s+diafragm[aá]tic[oa]|impronta\s+(?:hiatal|diafragm[aá]tica))\s+(?:regular\s+|irregular\s+)?a\s+(?:los\s+)?\d{2}(?:[.,]\d)?(?:\s*(?:cms?|cent[ií]metros))?(?:\s+(?:de|desde)\s+(?:la\s+|los\s+)?(?:ads?|arcada(?:\s+dentaria)?(?:\s+superior)?|incisivos))?(?![a-záéíóúñ])/gi;
var RO_ARR = /(?:no\s+)?se\s+(?:progresa|llega|avanza|alcanza|accede|intuba)n?(?![a-záéíóúñ])|(?:escala\s+(?:de\s+)?)?boston\s*(?=\d)|preparaci[oó]n\s+(?:intestinal\s+|col[oó]nica\s+)?(?=(?:muy\s+)?(?:buena|regular|mala|adecuada|inadecuada|excelente|[oó]ptima|sub[oó]ptima|insuficiente|suficiente))|(?:(?:con\s+)?tiempo\s+de\s+)?retir(?:o|ada)\s+(?=(?:de\s+|en\s+)?\d)|(?:en\s+|a\s+la\s+)?(?:retrovisi[oó]n|retroflexi[oó]n)(?=(?:\s+(?:en\s+recto|rectal|g[aá]strica))?\s+(?:normal|sin\s|con\s|hill))|hill\s+(?=(?:grado\s+|tipo\s+)?(?:i{1,3}|iv|[1-4])(?![a-z\d]))|(?:se\s+(?:toma|realiza|efect[uú]a)\s+)?(?:el\s+)?test\s+(?:de\s+|r[aá]pido\s+de\s+)*ureasa|kimura(?=[\s-])|ileoscop[ií]a\s+(?=normal|sin\s)/gi;
var RO_RETI = /(?:tiempo\s+de\s+)?retir(?:o|ada)\s+(?:de\s+|en\s+)?\d{1,2}\s*(?:min(?:utos?)?|')(?![a-záéíóúñ])(?:\s+(?:y\s+|con\s+)?\d{1,2}\s*(?:seg(?:undos?)?|s)(?![a-záéíóúñ]))?/gi;
var RO_CIE = /hasta\s+(?:el\s+|la\s+)?(?:ciego|[ií]leon|segunda\s+porci[oó]n|tercera\s+porci[oó]n)/gi;
function marcos(t) {
  t = t.replace(RO_VIC, '$1, identificando ').replace(/((?:ciego|[ií]leon(?:\s+(?:terminal|distal))?|ileocecal|apendicular|minutos?|min|\d\s*mm?))\s+(?=(?:y\s+)?sin\s+(?:lesiones|hallazgos|alteraciones)(?:\s+(?:patol[oó]gic[oa]s?|significativ[oa]s?|visibles))?\s*(?:[.;,\n]|$))/gi, function (m, a) { return /mm?$/i.test(a) && !/min/i.test(a) ? m : a + '. '; });
  return t.replace(/[^.;,:\n]+/g, function (f) {
    if (f.length < 18) return f; var P = [], m, re, antes = function (i) { return /[(\[\/]\s*$/.test(f.slice(0, i)) || /(?:^|\s)(?:en|del?|a|al|hasta|y|e|o|ni|no|desde|entre|por|hacia|con|sin|sobre|que|si|cuando|donde|como|para|sus?|el|la|los|las|una?|escala|tipo|grado|puntaje|score|total|bbps|por\s+(?:la\s+)?[a-záéíóúñ]+)\s*$/i.test(f.slice(0, i)) || /^(?:no\s+)?se\s+(?:alcanza|accede|intuba)/i.test(f.slice(i)) && new RegExp('(?:' + SITC + '|duodeno|[ií]leon|es[oó]fago|est[oó]mago)\\s*$', 'i').test(f.slice(0, i)) || /^\s*preparaci[oó]n\s*$/i.test(f.slice(0, i)); }, pon = function (i) { if (/[a-záéíóúñ\d]/i.test(f.slice(0, i)) && P.indexOf(i) < 0) P.push(i); };
    RO_ARR.lastIndex = 0; while ((m = RO_ARR.exec(f))) { if (!antes(m.index) && !/[a-záéíóúñ\d]/i.test(f.charAt(m.index - 1))) pon(m.index); if (!m[0]) RO_ARR.lastIndex++; }
    RO_CIE.lastIndex = 0; while ((m = RO_CIE.exec(f))) if (!/colitis|proctitis|compromiso|inflama|crohn|mayo|melanosis|divert[ií]cul|extensi[oó]n/i.test(f.slice(0, m.index)) && /(?:\d|buena|regular|mala|adecuada|excelente|[oó]ptima|normales?|normal|\bm[cg]g?|complicaciones|incidentes|minutos?|fr[ií]a|caliente|clips?|hemoclips?|bandas?|apc|plasma|muestras?|biopsias?|a[ñn]os?|meses|mes|semanas?|d[ií]as?|horas?|polic[ií]?l[ií]nico|tratante|m[eé]dico|aines?|ibp|pylori|cirug[ií]a|lesiones|positiv[oa]|negativ[oa])\s+$/i.test(f.slice(0, m.index)) && !/\ba\s+(?:los\s+)?\d+\s+$/i.test(f.slice(0, m.index))) pon(m.index);
    [RO_NOR, RO_ZN, RO_RETI, RO_CLA].forEach(function (re) { re.lastIndex = 0; while ((m = re.exec(f))) { if (antes(m.index) || /[a-záéíóúñ\d]/i.test(f.charAt(m.index - 1))) { re.lastIndex = m.index + 1; continue; } if (!/^mucosa/i.test(m[0]) || !/subepitelial|submucos|lipoma|compresi|protru|abomba|n[oó]dulo/i.test(f.slice(0, m.index))) pon(m.index); var z = m.index + m[0].length; if (/^\s+(?!(?:y|e|o|ni|en|del?|con|sin|por|para|que|hasta|desde|al?|salvo|excepto|pero|aunque|entre|su|ambos|ambas|tanto|mediante|bajo|al)(?![a-záéíóúñ])|\d+(?:[.,]\d+)?\s*(?:cms?|mm|cent[ií]metros|mil[ií]metros)(?![a-záéíóúñ]))[a-záéíóúñ\d]/i.test(f.slice(z))) pon(z + /^\s*/.exec(f.slice(z))[0].length); } });
    if (!P.length) return f; P.sort(function (a, b) { return a - b; }); var o = '', p = 0; P.forEach(function (i) { o += f.slice(p, i).replace(/\s+$/, '') + '. '; p = i; while (/\s/.test(f.charAt(p))) p++; }); return o + f.slice(p);
  });
}
var RO_FRA = new RegExp('([^.;,:\\s(])[ \\t]+(?=frascos?\\s+(?:n[°ºo]?\\.?\\s*)?\\d{1,2}\\s+(?:(?:biopsias?|muestras?)\\s+)?(?:de\\s+)?' + SITO + ')', 'gi');
function corrido(t) {
  // «tres pólipos uno de 4 mm en ciego otro de 5 mm en transverso y otro de 8 mm…»: la lista, con sus comas
  t = t.replace(/(p[oó]lipos[^.;,:\n]{0,40}?)\s+(un[oa]\s+(?:de|en)\s[^.;:\n]+)/gi, function (m, a, l) { return /otr[oa]\s+(?:de|en)\s/i.test(l) ? a + ': ' + (/,/.test(l) ? l : l.replace(/\s+(y\s+)?(otr[oa]\s+(?:de|en)\s)/gi, function (z, y, o) { return (y ? ' y ' : ', ') + o; })) : m; });
  // «en ciego pólipo de 4 mm en transverso pólipo de 5 mm resecados con asa fría»: en plural, son todos
  t = t.replace(/(p[oó]lipo\s[^.;\n]*p[oó]lipo\s[^.;\n]{0,60}?\S)\s+((?:resecad|extirpad|extra[ií]d)os\s)/gi, function (m, a, r) { return /p[oó]lipos|(?:todos|ambos|amb[oa]s|los\s+(?:dos|tres|cuatro)|son|fueron)$/i.test(a) ? m : a + ' todos ' + r; });
  t = marcos(t).replace(RO_FRA, function (m, a, i, z) { return /(?:^|\s)(?:en|el|del?|al?|y|por|con|x)$/i.test(z.slice(0, i + a.length)) ? m : a + '. '; });
  t = t.replace(RO_BXN, function (m, a, l) { return a + l.replace(RO_BX1, function (z, s, n) { return s + ' ' + n + ' muestras, '; }).replace(/,\s*$/, ''); });
  return t.replace(/[^.;,:\n]+/g, function (f, off, todo) {
    if (f.length < 24) return f;
    var L = toks(RO_A, f, 'S'), pre = function (i) { return /(?:^|\s)(?:en|del?|a|al|hasta|y|e|o|desde|entre|por|hacia|con|sin|sobre|tipo|como|que|sus?|cicatriz)(?:\s+(?:el|la|los|las|una?))?\s*$/i.test(f.slice(0, i)); };
    toks(RO_B, f, 'B').forEach(function (x) { if (L.some(function (y) { return x.a < y.z && y.a < x.z; })) return; if (pre(x.a)) { if (!/\sdel?\s+(?:el\s+|la\s+)?$/i.test(f.slice(0, x.a))) return; x.k = 'D'; } L.push(x); });
    var W = [], N = toks(RO_N, f, 'N').filter(function (x) { if (!/^\s*(?:x|por)\s*\d/i.test(f.slice(x.z)) && L.some(function (y) { return y.k === 'B' && y.a < x.a && /^\s*con\s+$/i.test(f.slice(y.z, x.a)); })) x.con = 1; if (!x.con && pre(x.a)) W.push({ k: 'W', a: x.a, z: x.z, t: x.t }); return x.con || !pre(x.a) && !/^\s*(?:x|por)\s*\d/i.test(f.slice(x.z)); });
    toks(RO_X, f, 'X').forEach(function (x) { if (!pre(x.a)) N.push(x); });
    // «Mayo endoscópico 3 lesión neoplásica»: el 3 es del Mayo
    // «dos angiectasias en sigmoides, tratadas con argón LST de 33 mm…»: lo que sigue a la coma es de lo anterior hasta donde empieza otra cosa
    var antes = todo.charAt(off - 1) === ',' && RO_SIGUE.test(f) ? todo.slice(0, off).replace(/^[\s\S]*[.;:\n]/, '') : '';
    N.forEach(function (x) { var d = /^(\s*(?:se\s+\S+\s+)?)(\d{1,2}\s+)/i.exec(f.slice(x.a, x.z)); if (d && x.k === 'N' && (/(?:mayo|endosc[oó]pic[oa]|grado|tipo|hill|boston|forrest|clase|escala|par[ií]s|kodsi|nivel|frasco|\d)\s*$/i.test(f.slice(0, x.a)) || !/s$/.test(x.t) || /(?:hemorroides|estenosis|itis|bezoar|barrett)$/.test(x.t))) { x.a += d[0].length; x.t = x.t.replace(/^\d+ /, ''); } });
    // «gastropatía congestiva antral»: ya dijo dónde
    toks(RO_D, f, 'D').forEach(function (x) { L.push(x); });
    if (!N.length) return f;
    L = L.concat(N, W).sort(function (a, b) { return a.a - b.a; }).filter(function (x, i, A) { return !i || x.a >= A[i - 1].z || x.k !== 'B' && A[i - 1].k === 'B'; });
    var cor = [], c = antes && toks(RO_N, antes, 'N').length ? { n: { k: 'N', a: 0, z: 0, t: '' }, s: 1 } : { n: null, s: 0 }, ini = 0, abre = function (x) { if (/\S/.test(f.slice(ini, x.a).replace(/^[\s\-–•*]+/, ''))) { cor.push(x.a); ini = x.a; } c = { n: null, s: 0 }; };
    // lo que ya tiene su lugar sin decirlo: el sitio que viene no es suyo
    // «gastropatía hipertensiva leve en fondo pólipo de 13 mm»: si la lesión que sigue no dice otro sitio, ese es el suyo
    var solo = function (x) { var k = L.indexOf(x) + 1; if (!L[k] || !/^(?:.*\s)?(?:polipos?|ulceras?|lesion(?:es)?|angiectasias?|angiodisplasias?|lipomas?|nodulos?|xantomas?|tumor(?:es)?|neoplasias?|papilomas?|masas?)$/.test(L[k].t)) return false; for (k++; k < L.length && L[k].k !== 'N' && L[k].k !== 'X'; k++) if (/[SBD]/.test(L[k].k)) return false; return true; };
    var suyo = function (x) { var q = norm(f.slice((c.n || c.w).a, x.a)), alto = x.k !== 'N' && /esofag|tercio/.test(x.t); return c.n && c.n.k === 'X' ? /\d|\bde\b/.test(q) || c.s : /hernia|\bhh\b|anastomosis|\bgave\b|vascular antral|en sandia/.test(q) || x.k !== 'N' && x.k !== 'X' && /gastropat|gastritis|melanosis/.test(q) && solo(x) || /kimura\s+[co][\s-]?[123]|\bhill\s+(?:i|\d)|eggim\s+\d/.test(q) || !alto && /barrett|mallory|cordones|candidiasis|esofagica|eosinofil|esofagitis|varices (?:esofag|pequen|median|grand)/.test(q) || /hemorroid|\bfisura|proctitis|pancolitis|rectocolitis|colitis ulcerosa|\bmayo\b/.test(q) || /estenosis/.test(q) && /\ba (?:los )?\d+ ?cm\b/.test(norm(f.slice(ini, x.a))); };
    L.forEach(function (x, i) {
      var y = L[i + 1], sig = y && y.k === 'N' && /^\s*(?:con\s+|(?:frente|junto|pr[oó]xim[oa]|cercan[oa]|contigu[oa]|adyacente)\s+al?\s+(?:la\s+)?\S+(?:\s+(?:ileocecal|anal|apendicular))?\s+|a\s+\d+\s*cm\s+del?\s+[^.;]{3,28}?\s+)?$/i.test(f.slice(x.z, y.a)), sitio = x.k === 'S' || x.k === 'B';
      if (x.k === 'W') { if (!c.n) c.w = x; return; }
      if (sitio) {
        if (sig && (c.n || c.w ? c.s || suyo(x) : RO_FIN.test(f.slice(ini, x.a)))) abre(x);
        if (sig || c.n || x.k === 'S') c.s = 1; return;
      }
      if (x.k === 'D') { if (c.n || c.w) c.s = 1; return; }
      if (x.con && c.n || /gave$/.test(x.t) && c.n && /ectasia/.test(c.n.t) || /polipectom/.test(x.t) && c.n && (!c.n.t || /polip|lst|lesion|adenoma/.test(c.n.t)) || /cordones/.test(x.t) && c.n && /varices/.test(c.n.t)) return;
      if (x.k === 'N' && c.n && /^frascos? \d/.test(c.n.t) && /^\d?\s*$/.test(f.slice(c.n.z, x.a))) { c.n = x; c.s = 0; return; } /* «frasco 1 úlcera 4 muestras» */
      if (c.n || c.w ? c.s || suyo(x) || /^frascos? \d/.test(x.t) : !c.s && RO_FIN.test(f.slice(ini, x.a))) { if (/^frascos? \d/.test(x.t) || (x.k !== 'X' || !c.n || c.n.k === 'X' || RO_SIG.test(f.slice(x.z)) || /^se \S+ \d/.test(x.t) || /^\s*(?:(?:seg[uú]n|con)\s+)?(?:el\s+)?protocolo/i.test(f.slice(x.z)) || /^se biops/.test(x.t) && /^\s*\(?\d{1,2}\s+muestras/i.test(f.slice(x.z))) && !/^(?:estenosis)$/.test(x.t)) abre(x); else if (x.k === 'X') { c.n = x; c.s = 0; return; } }
      else if (c.n) c = { n: null, s: 0 };
      c.n = x; if (x.k === 'X') c.s = 0;
    });
    if (!cor.length) return f; var o = '', p = 0; cor.forEach(function (i) { o += f.slice(p, i).replace(/\s+$/, '') + '. '; p = i; }); return o + f.slice(p);
  }).replace(RO_ADS, function (m, i, z) { return /(?:hernia|\bhh\b|barrett|cordon|v[aá]rices|esofagitis|mallory)[^.;,\n]*$/i.test(z.slice(0, i)) ? '. ' : m; });
}
function comas(t) {
  t = t.replace(/(^|[^a-záéíóúñ])gastr(?:opat[ií]a|itis)\s+(?:(?:cr[oó]nica\s+)?(?:de\s+aspecto\s+(?:endosc[oó]pico\s+)?)?atr[oó]fic[ao]|cr[oó]nica)\s*[,.]?\s*(?:(?:con|grado|de|seg[uú]n)\s+)?(?=kimura)/gi, '$1'); /* «gastropatía crónica atrófica Kimura C2» es una sola cosa (v1.2.80) */
  t = t.replace(RE_SGP, '$1, ');
  t = t.replace(/((?:se\s+toman?|se\s+obtienen|con)\s+(?:\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|m[uú]ltiples)\s+(?:biopsias?|muestras?)|se\s+tat[uú]a(?:\s+[a-záéíóúñ]+){0,5})\s*,\s*(?=anastomosis\s)/gi, '$1. ').replace(RE_BXLE, '$1. '); /* «se toman 8 biopsias, anastomosis colorrectal indemne» */
  t = t.replace(RE_NBX, function (m, a, s, n, b, z) { return a + s + n + '. ' + cap(b.trim()) + ' de ' + s.replace(/^\s*(?:en\s+)?(?:(?:el|la)\s+)?/i, '').trim(); }); /* «Colon transverso normal, se toman 4 biopsias»: son del transverso */
  t = t.replace(RE_TODC, '$1. '); /* «se resecan todos con asa fría, cuatro angiodisplasias en transverso» (v1.2.80) */
  t = t.replace(RE_ADS, function (m, a, cm, r) { return (/,/.test(a) ? '. ' : a) + cap(r.trim()) + ' a ' + cm + ' cm de la ADS'; }); /* «Mallory-Weiss, a 25 cm de la ADS estenosis de 7 mm»: la distancia es de la estenosis (v1.2.80) */
  t = t.replace(RE_TEL, '$1 en $2');
  t = t.replace(RE_YCOLON, '$1').replace(/((?:hasta|a|al)\s+(?:el\s+)?ciego)\s*,\s*(?:y\s+)?(?:se\s+(?:identifican?|observan?|visualizan?|reconocen?|aprecian?)|identific[aá]ndose|visualiz[aá]ndose)\s+(?:la\s+)?(?:v[aá]lvula(?:\s+ileocecal)?|orificio\s+apendicular)(?:\s*(?:,|\s(?:y|e))\s+(?:el\s+|la\s+)?(?:v[aá]lvula\s+ileocecal|orificio\s+apendicular))?(?=\s*(?:[.,;\n]|$))([ \t]*,[ \t]*)?/gi, function (m, a, c) { return a + (c ? '. ' : ''); })
    .replace(/(^|[.;,\n]\s*)en\s+(?:la\s+)?retro(?:visi[oó]n|flexi[oó]n|versi[oó]n)(?:\s+rectal)?\s*,?\s+(?:se\s+(?:observan?|aprecian?|identifican?|visualizan?|evidencian?)\s+)?(?=(?:plexos?\s+)?hemorroid)/gi, '$1')
    .replace(/\bmucosa\s+(?:de\s+)?(?:color\s+(?:salm[oó]n|rosad[oa])|asalmonada|salm[oó]n)\s*,\s*(?=(?:compatible\s+con\s+|sugerente\s+de\s+)?(?:es[oó]fago\s+de\s+)?barrett)/gi, 'Mucosa color salmón compatible con ')
    .replace(RE_COMA, function (m, s, i, z) { var k = /,/.test(s) && /^(en\s[^,]+?)\s*,\s*([^,]*)$/i.exec(s), a = z.slice(0, i).split(/[.;\n]/).pop(), d = z.slice(i + m.length).split(/[.;,\n]/)[0]; return k && RE_NOMC.test(a) && !RE_SITC.test(a.slice(a.search(RE_NOMC))) && RE_SITC.test(d) ? ', ' + k[1] + '. ' + k[2] : '. ' + s; }) /* «un pólipo, de 14 mm, en ciego, aftas en íleon»: el ciego es del pólipo */.replace(RE_COMA2, '. ').replace(RE_COMA3, function (m, i, z) { return RE_NOMC.test(z.slice(z.slice(0, i).search(/[^.;\n]*$/), i)) ? '. ' : m; });
  return t.replace(/[^.;\n]+/g, function (f) { return f.replace(RE_YEN, function (m, s, i) { return RE_NOMC.test(f.slice(0, i)) ? '. ' + s : m; }).replace(RE_OTRO, function (m, s, i) { var a = f.slice(0, i); return RE_NOMC.test(a) && RE_SITC.test(a) || /(?:^|\s)(?:resec|extirp|extra[ií]|polipect|asa\s|pinza)/i.test(a) ? '. ' + s : m; }); }); // «úlcera en antro y en cuerpo erosiones»; «en antro y en cuerpo úlceras» es una sola
}
// «Frasco 1: bulbo, 2 muestras»: es una biopsia de ese sitio, no el protocolo de Sydney (v1.2.80)
var RE_FRN = new RegExp('(^|[.;,:\\n(]|\\s)\\s*frascos?\\s*(?:n[°ºo]?\\.?\\s*)?#?\\s*\\d{1,2}\\s*(?:[:.)=]|[-–—])*\\s*(?:(?:biopsias?|muestras?)\\s+)?(?:de\\s+)?(?:(?:el|la)\\s+)?((?:' + SITC + '|canal\\s+anal|mu[ñn][oó]n(?:\\s+g[aá]strico)?|anastomosis)(?:(?:\\s*,\\s*|\\s+(?:y|e)\\s+)(?:' + SITC + '|canal\\s+anal))*)\\s*[,:(]?\\s*(?:x\\s*)?(\\d{1,2})\\s*(?:muestras?|biopsias?|fragmentos?)?\\s*\\)?(?=\\s*(?:[.,;\\n]|$|y\\s|frasco))', 'gi');
function frascosN(t) { return t.replace(RE_FRN, function (m, a, s, n) { return (/[.\n]/.test(a) || !a.trim() && !/\S/.test(a) ? a : '. ') + ' Biopsias de ' + s + ' ' + n + ' muestras.'; }).replace(/muestras\.\s*[.,;]\s*/g, 'muestras. '); }
// «se sugiere control en 6 meses», «se deriva a cirugía», «omeprazol 40 mg por 8 semanas»: es una recomendación; va en «Indicaciones al alta» con sus palabras, no en un hallazgo (v1.2.80)
var RECQ = /^(?:(?:se|le) (?:sugiere|recomienda|aconseja|indica|solicita|cita|deriva|refiere|planifica|programa|agenda|coordina)n?\b|(?:sugerimos|recomendamos|sugiero|recomiendo|derivar? a|candidat[oa] a)\b|(?:proximo |nuevo )?control(?: (?:endoscopico|colonoscopico|clinico|medico|ambulatorio|posterior))* (?:en|a los?|a las|segun|cada|al (?:ano|mes)|con (?:resultado|histolog|biopsia|medico|su medico|tratante|gastro|colono|endosc|examenes)[a-z]*)\b|(?:repetir|nueva|proxima) (?:el |la )?(?:examen|estudio|eda|endoscopia|colonoscopia|control)\b|consultar (?:en|si|ante)\b|acudir (?:a|en)\b|pendientes? (?:el |la |los |las )?(?:resultados?|biopsias?|histolog|informe de|estudio histol)|(?:vigilancia|seguimiento)(?: (?:endoscopic[ao]|clinico|colonoscopic[ao]))? (?:en|segun|cada|anual)\b|(?:iniciar|inicia|mantener|continuar|suspender|reiniciar|evitar|tomar|usar) (?:el |la |los |las )?(?:tratamiento|terapia|aines|antiinflam|antiagreg|anticoag|aspirina|clopidogrel|warfarina|acenocumarol|apixaban|rivaroxaban|alcohol|tabaco|ibp|omeprazol|esomeprazol|lansoprazol|pantoprazol|rabeprazol|famotidina|sucralfato|mesalazina|hierro)|(?:ibp|omeprazol|esomeprazol|lansoprazol|pantoprazol|rabeprazol|famotidina|sucralfato|mesalazina|hierro) (?:\d|en ayunas|cada|por|una|dos|diari)|(?:dieta|regimen) (?:bland|livian|sin|rica|comun|liquid|alta)|erradicar|erradicacion (?:de |del )?(?:h|helicobacter|pylori)|reposo\b)/;
var RE_DXREC = new RegExp('^se\\s+(?:sugiere|indica)n?\\s+(?:un[oa]?s?\\s+)?' + NOMC, 'i'), RE_VUELVE = new RegExp('\\s*,\\s*(?=(?:(?:se\\s+(?:observa|aprecia|identifica|visualiza|evidencia)n?|en\\s+' + SITC + '\\s*,?)\\s+)?(?:un[oa]?s?\\s+)?' + NOMC + '(?![a-záéíóúñ])|' + SITC + '\\s*:|(?:se\\s+toman?\\s+)?biopsias?(?![a-záéíóúñ])|boston|test\\s)', 'i');
function lesionR(s) { return /\blst\b|lateral|\bpolipos?\b|adenoma|lesion(?:es)? (?:plan|superf|elev|depr|paris|0-|sesil|polip)/.test(norm(s)) && !/neoplasia|cancer|tumor/.test(norm(s)); }
/* «polipectomía con EMR. Se deriva a cirugía»: ya se resecó; derivar es una indicación y no borra lo hecho (v1.2.80) */
function hecha(s) { var n = norm(s); RE_PLAN.lastIndex = 0; n = n.replace(RE_PLAN, ' '); return /\b(?:resec\w*|extirp\w*|extra(?:e|en|id[oa]s?)|polipectom\w*|mucosectom\w*|emr|esd|disecc\w*|asa (?:fria|caliente)|(?:con|por|mediante) pinza)\b/.test(n) && !/\b(?:no|sin|imposib\w*|ni)\b[^.;]{0,25}\b(?:resec|extirp|extra|polipectom|mucosectom|emr|esd|disecc)/.test(n); }
// «… biopsias de íleon 4 control en 6 meses iniciar IBP»: dictada de corrido, cada indicación abre su frase
var RO_REC = /(?:(?:se|le)\s+(?:sugiere|recomienda|aconseja|indica|solicita|cita|deriva|refiere|planifica|programa|agenda|coordina)|sugerimos|recomendamos|sugiero|recomiendo|derivar?|(?:pr[oó]ximo\s+|nuevo\s+)?control|repetir|(?:nueva|pr[oó]xima)\s+(?:eda|endoscopia|colonoscopia)|consultar|acudir|pendientes?|vigilancia|seguimiento|iniciar?|mantener|continuar|suspender|reiniciar|evitar|tomar|ibp|omeprazol|esomeprazol|lansoprazol|pantoprazol|rabeprazol|famotidina|sucralfato|mesalazina|dieta|r[eé]gimen|erradicar|erradicaci[oó]n)(?![a-záéíóúñ])/gi;
var RO_NUM = new RegExp('([^.;,:\\s\\d])[ \\t]+[2-9][ \\t]*[.)\\-]*[ \\t]+(?=' + RO_REC.source + ')', 'gi'); /* «recomendaciones 1 suspender AINEs 2 control en 6 meses» */
function recorta(t) {
  return t.replace(/([^.;,:\s])\s+(recomendaciones|indicaciones(?:\s+al\s+alta)?|sugerencias)\s+(?:1\s*[.)\-]*\s+)?(?=(?:se|le)\s+(?:sugiere|recomienda|indica|deriva|cita|solicita)|(?:pr[oó]ximo\s+|nuevo\s+)?control\s|repetir\s|iniciar\s|mantener\s|continuar\s|suspender\s|evitar\s|dieta\s|r[eé]gimen\s|erradicar\s|omeprazol\s|esomeprazol\s|consultar\s|derivar\s)/gi, '$1. $2: ').replace(/((?:^|[.\n]\s*)(?:recomendaciones|indicaciones(?:\s+al\s+alta)?|sugerencias)\b)([^\n]+)/gi, function (m, h, r) { return h + r.replace(RO_NUM, '$1. '); }).replace(/[^.;,:\n]+/g, function (f) {
    if (f.length < 24) return f; var o = '', p = 0, m; RO_REC.lastIndex = 0;
    while ((m = RO_REC.exec(f))) {
      var a = f.slice(0, m.index); if (/[a-záéíóúñ\d]$/i.test(a) || !/[a-záéíóúñ\d]/i.test(a) || /(?:^|\s)(?:en|del?|a|al|y|e|o|ni|no|por|con|sin|que|para|sus?|el|la|los|las|una?|de\s+su|iniciar?|mantener|continuar|suspender|reiniciar|evitar|tomar|usar|indicar?|recomienda|sugiere|aconseja|solicita|cita|deriva|refiere|programa|agenda|bajo|tras|previ[oa]|(?:pr[oó]xim|nuev)[oa]|endosc[oó]pic[oa]|usuari[oa]|uso|ingesta|recibe|toma|dosis|\d+\s*mg)\s*$/i.test(a)) continue;
      if (!RECQ.test(norm(f.slice(m.index)).replace(/[^a-z0-9ñ]+/g, ' ').trim())) continue;
      o += f.slice(p, m.index).replace(/\s+$/, '') + '. '; p = m.index;
    }
    return o + f.slice(p);
  });
}
function recos(t) {
  var L = [], out = []; if (!secOk('alta')) return { t: t, L: L }; t = t.replace(/(^|[.;:\n]\s*|\s)\d{1,2}[ \t]*[.)][ \t]*-[ \t]+(?=[a-záéíóúñ])/gi, '$1');
  (t.match(/(?:[^.;\n]|\.(?=\d))+[.;\n]*|[.;\n]+/g) || []).forEach(function (f) {
    var h = /^(\s*)(?:recomendaciones|indicaciones(?:\s+al\s+alta)?|sugerencias)\s*[:.\-]*\s*(?:\d\s*[.)\-]*\s+)?/i.exec(f), hr = h && f.slice(h[0].length); if (h && (!hr.trim() || RECQ.test(norm(hr).replace(/[^a-z0-9ñ]+/g, ' ').trim()))) { if (!hr.trim()) return; f = h[1] + hr; }
    var re = /^|\s*,\s*(?:y\s+)?|\s+y\s+(?=(?:se|le|control|repetir|derivar?|iniciar|mantener|suspender)\s)/gi, m, ult = '', z; for (z = out.length - 1; z >= 0 && !ult; z--) if (out[z].trim()) ult = out[z];
    while ((m = re.exec(f))) {
      if (m[0] === '') re.lastIndex++; var a = m.index + m[0].length, c = f.slice(a).trim(), n = norm(c).replace(/[^a-z0-9ñ]+/g, ' ').trim(), antes = f.slice(0, m.index);
      if (!RECQ.test(n) || RE_DXREC.test(c)) continue;
      RE_PLAN.lastIndex = 0; if (RE_PLAN.test(n) && !/\bbiops|\bmuestras?\b/.test(norm(antes.trim() ? antes : ult)) && !hecha(antes.trim() ? antes : ult) && (lesionR(antes) || !antes.trim() && lesionR(ult))) { if (antes.trim()) continue; for (z = out.length - 1; z >= 0 && !out[z].trim(); z--); out[z] = out[z].replace(/[.;,\s]+$/, '') + ', ' + c.charAt(0).toLowerCase() + c.slice(1) + (/[.;\n]$/.test(f) ? '' : ' '); return; }
      var v = RE_VUELVE.exec(c), r = (v ? c.slice(0, v.index) : c).replace(/[.;,\s]+$/, ''); L.push(cap(r)); out.push(antes.trim() ? antes.replace(/[.;,\s]+$/, '') + '. ' : (/\n/.test(f) ? '\n' : '')); if (v) out.push(c.slice(v.index).replace(/^\s*,\s*/, '') + (/[.;\n]\s*$/.test(f) ? '' : ' ')); return;
    }
    out.push(f);
  });
  return { t: L.length ? out.join('') : out.join(''), L: L };
}
// la pone al pie del informe, después de lo que ya haya; si el pie estaba apagado, solo va lo dicho
function aAlta(x) {
  var A = UI.state().sections.alta; if (!A) return; A.v = A.v || {}; if (!A.on) { A.on = true; A.v.ind = []; }
  if (/control|repetir|vigilancia|seguimiento|(?:nueva|pr[oó]xima) (?:colono|endo)/i.test(x) && Array.isArray(A.v.ind)) A.v.ind = A.v.ind.filter(function (k) { return k !== 'control'; });
  A.v.otra = (A.v.otra ? String(A.v.otra).replace(/[.\s]+$/, '') + '. ' : '') + x;
}
function recCard(x) { return cardOf({ it: { act: function () { aAlta(x); }, fvk: 1, cv: {}, w: 'Campo · Indicaciones al alta' }, label: 'Recomendación: ' + x, sc: 1000, pv: null, text: '' }, x, 'alta', norm(x)); }
function parse(raw) {
  var K = corrido(recorta(siglas(String(raw || '')))), FJ = UI.frn ? UI.frn.rotulos(K, 'D', UI.state().exam) : { t: K, J: [] }, R = recos(FJ.t), P = parse0(joinBroken(comas(bxNum(frascosN(listaPol(eritema(corrido(guiones(R.t)))))))));
  R.L.forEach(function (x) { var it = recCard(x); it.key = 'rec' + P.items.length + '|' + norm(x); it.status = 'ok'; it.reco = 1; P.items.push(it); });
  FJ.J.forEach(function (j, i) { if (j.mal) P.items.push({ kind: 'bad', src: 'Frasco ' + j.n + ': ' + j.q.replace(/\s+/g, ' ').trim(), sec: '', q: 'frasco ' + j.n, lk: '', key: 'fr' + i + '|' + j.n, status: 'bad', title: '¿Se biopsió o se resecó?' }); }); if (FJ.J.length) P.items.forEach(function (it) { it.frj = FJ.J; });
  return P;
}
// red final: una frase clínica que no dejó ninguna tarjeta se muestra como no entendida en vez de callarla. Se callan los títulos, lo normal (ya es lo que dice la hoja), los datos de la ficha y la conversación
var CLINX = /\b(?:papila|cardias|hiato|ureasa|helicobacter|pylori|sedacion|propofol|midazolam|fentanil\w*|fentanyl|anestesi\w*|oxigeno|boston|preparacion|detien\w*|detener|suspend\w*|incomplet\w*|sangr\w*|resec\w*|reseca|extra[ei]\w*|ligadura|bandas?|clips?|hemoclips?|adrenalina|argon|apc|biopsi\w*|muestras?|frascos?|cauterio|tatuaje|tinta|mayo|uceis|ses|rutgeerts|cdeis|praga|forrest|hill|kimura|eggim|incontables|multiples|signos rojos|la [abcd]|hp|cm|mm|cc|ml|mg|mcg)\b/;
var CTIT = /^(?:preparacion|diagnostico previo|antecedentes?|indicacion|motivo)$|^(?:informe (?:de )?)?(?:video ?)?(?:colonoscopia|colono|endoscopia|gastroscopia|eda|edb|veda|vcc|esofagogastroduodenoscopia)(?: (?:diagnostico previo|y|mas|e|digestiva|alta|baja|completa|total|larga|corta|diagnostica|terapeutica|pediatrica|ambulatoria|de|del|la|control|urgencia|urg|colonoscopia|colono|eda|edb|con|por|sedacion|vision|frontal|lateral|normal(?:es)?))*$/;
// «EDA control post ligadura», «Colonoscopia por anemia»: el motivo del examen, no un hallazgo
var CMOTIVO = /^(?:informe (?:de )?)?(?:video ?)?(?:colonoscopia|colono|endoscopia|gastroscopia|eda|edb|veda|vcc)(?: (?:digestiva|alta|baja|de|urgencia|urg|electiva|ambulatoria))*(?: (?:por|control|post|pre|previa?|descompresiva|terapeutica|tamizaje|pesquisa|screening|vigilancia|seguimiento|para|en contexto)\b[a-z ]*)+$/;
var CNADA = /^(?:(?:en )?(?:el )?(?:resto|demas)[a-z ]*,? )?(?:no (?:se |hay |existen )?|sin |ausencia de )(?:(?:logran? )?(?:observ|apreci|identific|evidenci|visualiz|encuentr|encontr|constat|detect|ve|describ|reconoc)[a-z]* )?(?:otr[oa]s? |mas )?(?:lesion(?:es)?|alteracion(?:es)?|hallazgos?|anormalidad(?:es)?|cambios?|particularidades)\b(?: (?:patologic|significativ|relevante|mucos|endoscopic|evidente|que|describir|destacar|en|el|la|los|las|resto|del?|colon|recto|examen|mucosa|estudio)[a-z]*)*$/;
var CFICHA = /\b(?:rut|run|dni|pasaporte|ficha|folio|fono|telefono|celular|correo|email|direccion|nombre|edad|fecha|nacimiento|nac|dra?|doctora?|operador\w*|ayudante|medico|tens|enfermer\w*|prevision|fonasa|isapre|cama|informo|realizad[oa] (?:por|el))\b/;
function sinTit(s) { return s.replace(/\b(?:video ?)?(?:colonoscopia|colono|endoscopia|gastroscopia|eda|edb|veda|vcc|examen|informe)\b/g, ' ').replace(/\s+/g, ' ').trim(); } // «ya, a ver, eda»: el nombre del examen no es un hallazgo
function callada(gt) {
  var n = norm(gt.replace(/qq\w+qq/g, ' ')).replace(/[^a-z0-9ñ.,+()#\/-]+/g, ' ').replace(/^[\s.,:()-]+|[\s.,:()-]+$/g, ''), s = n.replace(/[^a-z0-9ñ]+/g, ' ').trim(); if (!s || CTIT.test(s) || CMOTIVO.test(s) || CNADA.test(s) || CFICHA.test(s) || LX.delTail(prep(gt))) return false;
  if (!hasClin(sinTit(prep(gt))) && !CLINX.test(s)) return false;
  if (/\b(?:hemicolectomia|colectomia|sigmoidectomia|gastrectomia|esofagectomia|reseccion|anastomosis|bypass|funduplicatura|colostomia|ileostomia)\b/.test(s)) return true; /* una cirugía no se calla aunque diga «indemne» */
  if (/\b(?:normal(?:es)?|conservad[oa]s?|indemnes?|habitual(?:es)?|permeables?|sin (?:lesion(?:es)?|alteraciones|hallazgos|particularidades)|competente|bien|buena?|ok|completa|hasta ciego)\b/.test(s) && !/\b(?:no|pero|salvo|excepto|aunque|incomplet\w*|entreabiert\w*|incompetente|dificult\w*|detien\w*|detener|suspend\w*|incontinente|\d+)\b/.test(s)) return false;
  return s.split(' ').length > 1 || CLINX.test(s);
}
// «anastomosis ileotransversa permeable, sin lesiones», «hemicolectomía derecha previa con anastomosis indemne»: la anastomosis de un colon operado (v1.2.80)
function anasCol(q, src, ctx) {
  if (!secOk('col_datos')) return q;
  var s = ' ' + LX.words2num(q).replace(/(\d),(\d)/g, '$1.$2') + ' ', m, v = {}, t = '', dn = 0, cut = function (re) { s = s.replace(re, ' '); }, ru = '';
  if ((m = / (rutgeerts (?:de |score )?i ?(?:\d[ab]?|uno|dos|tres|cuatro)) $/.exec(s))) { ru = m[1]; s = s.slice(0, m.index) + ' '; }
  [[/\bileo ?(?:colon?ica|transvers\w*|colica|ascend\w*|descend\w*|sigmoid\w*)\b/, 'ileocólica'], [/\bileo ?rect\w*\b/, 'ileorrectal'], [/\bcolo ?r?rect\w*\b/, 'colorrectal'], [/\bcolo ?anal\b/, 'coloanal'], [/\bcolo ?col(?:on)?ica\b/, 'colocólica']].some(function (x) { if (!x[0].test(s)) return false; t = x[1]; cut(x[0]); return true; });
  if (!t && /\b(?:hemi)?colectomia derecha\b/.test(s)) t = 'ileocólica'; if (!t && /\b(?:sigmoidectomia|reseccion anterior)\b/.test(s)) t = 'colorrectal'; if (!t) return q;
  s = s.replace(/\bsin (?:signos de )?estenosis\b|\bno estenotica\b/g, ' permeable '); /* «de buen aspecto, sin estenosis» (v1.2.80) */
  if (/\bno (?:es )?(?:permeable|franqueable)|\bestenos|\bestenot|\bulcer|\beros/.test(s)) return q;
  if ((m = /\b(?:a )?(?:los )?(\d+(?:\.\d+)?) ?cm(?: (?:del|desde el) (?:margen|borde) anal)?\b/.exec(s))) { v.cm = +m[1]; s = s.replace(m[0], ' '); }
  if ((m = /\b(termino ?terminal|termino ?lateral|latero ?lateral)\b/.exec(s))) { v.config = { t: 'término-terminal', l: 'látero-lateral' }[/terminal/.test(m[1]) ? 't' : /latero/.test(m[1]) ? 'l' : ''] || 'término-lateral'; s = s.replace(m[0], ' '); }
  if (/\b(?:permeable|amplia|permite el paso|franqueable)\b/.test(s)) { v.permeable = true; dn = 1; }
  var asp = /\b(?:normal|indemne|sana|conservada|buen aspecto|sin (?:lesion(?:es)?|alteraciones|hallazgos|recidiva|recurrencia))\b/.test(s); if (/\beritemat/.test(s)) { v.asp = 'eritematosa'; cut(/\beritemat\w*/); } else if (asp) v.asp = 'normal';
  if (/\bgrapas\b/.test(s)) { v.grapas = true; cut(/\bcon grapas(?: metalicas)?(?: visibles)?/); }
  var lle = /^ ?(?:(?:se|colonoscopia) )?(?:llega|llegamos|progresa|avanza|alcanza|accede|hasta)\w*\b/; if (lle.test(s)) { if (!dn && (!asp || !/\bsin /.test(s))) return q; s = s.replace(lle, ' ').replace(/^ *(?:hasta|a) /, ' '); }
  var recid = /\bsin (?:signos de )?(?:recidiva|recurrencia)\b/.test(s);
  cut(/\b(?:(?:hemi)?colectomia derecha|sigmoidectomia|reseccion anterior(?: baja)?|previa|antigua|conocida|anastomosis|permeable|amplia|permite el paso(?: del (?:equipo|endoscopio|colonoscopio))?|franqueable|normal|indemne|sana|conservada|buen aspecto|sin (?:signos de )?(?:lesion(?:es)?|alteraciones|hallazgos|recidiva|recurrencia)|aspecto|caracteristicas|quirurgica|endoscopic[oa]|evidencia|se (?:observa|identifica|visualiza|reconoce|explora)|post|operad[oa]|por|de|con|y|e|la|el|en|su|que|ni|mucosa|,)(?= |$)/g);
  if (/[a-z0-9]/.test(s)) return q;
  var sc = /colorrectal|coloanal|ileorrectal/.test(t) ? 'recto' : 'colon', r = (tryRes(sc, 'anastomosis quirurgica') || []).filter(function (x) { return !x.it.act && x.it.f.id === 'cb_anastomosis' && x.it.s.id === sc; })[0]; if (!r) return q;
  v.tipo = t; r.pv = { vals: v, desc: [t].concat(v.cm ? ['a ' + String(v.cm).replace('.', ',') + 'cm del margen anal'] : []), used: {} };
  var it = cardOf(r, src, sc, 'anastomosis ' + t); if (!dn) it.guess.push('Paso del equipo no dictado: quedaría «permeable»'); if (recid) it.guess.push('No queda en el texto: «sin recidiva». Agrégalo a mano si lo quieres'); ctx.items.push(it);
  if (/^ileo/.test(t)) ctx.items.push(cardOf(fieldAct('col_datos', { alcance: 'anastomosis', anast_tipo: t }, 'Alcance → anastomosis ' + t), src, 'col_datos', q, { deAnas: 1 }));
  return ru;
}
// «Bypass gástrico. Reservorio de 5 cm. Anastomosis de 12 mm, permeable. Asa alimentaria normal»: son datos de ese bypass (v1.2.80)
// «boca anastomótica sin lesiones», «muñón gástrico normal», «plexo hemorroidal no congestivo»: es lo normal de ese sitio, no una úlcera marginal, una gastritis de muñón ni hemorroides (v1.2.80)
function sitioNormal(items, seg, nb3, sec) {
  var t = nb3.replace(/[,.:;]/g, ' ').replace(/\s+/g, ' ').trim(), m = /^(?:(?:la|el|los|las|en|al|a|y|con|se|observa|aprecia|visualiza|explora|evalua|identifica|nivel|de) )*(boca (?:de (?:la )?)?anastomo\w*|neoboca|munon(?: gastr\w*)?|(?:plexos?|paquetes?|cojinetes?) hemorroid\w*)(?: |$)(.*)$/.exec(t); if (!m) return false;
  var gm = /^munon/.test(m[1]) && /^(?:con |de |la |mucosa )*(?:eritema|eritematos\w*|gastritis|congesti\w*|edema\w*|y|e|\s)+(?:de munon|leve|por reflujo(?: biliar)?|\s)*$/.test(m[2]) && lastFind(items, function (x) { return x.r.it.f && x.r.it.f.id === 'est_billroth'; }); if (gm) { ensurePv(gm.r).vals['muñon'] = 'gastritis'; gm.src += ' · ' + seg; refreshText(gm); return true; }
  if (/^(?:boca|neoboca)/.test(m[1]) && /^(?:con |de |la |mucosa )*(?:eritema|eritematos\w*|congesti\w*|edema\w*|friable|inflama\w*|y|e|\s)+$/.test(m[2])) { items.push({ kind: 'bad', src: seg, sec: secOk('estomago') ? 'estomago' : sec, q: prep(seg), lk: '', title: 'Boca anastomótica: agrégalo como texto' }); return true; }
  var r = m[2], NOR = /\b(?:normal(?:es)?|sin (?:signos de )?(?:lesion(?:es)?|alteraciones|hallazgos|particularidades|ulceras?|congestion|ingurgitacion|recidiva)|indemnes?|permeables?|ampli[oa]|no (?:esta |estan )?(?:congesti\w*|ingurgita\w*|dilata\w*|prominent\w*|complica\w*)|habitual(?:es)?|conservad[oa]s?|san[oa]|limpi[oa])\b/g; if (!NOR.test(r)) return false; NOR.lastIndex = 0;
  if (r.replace(NOR, ' ').replace(/\b(?:gastroyeyunal|gastro yeyunal|gastroduodenal|intern[oa]s?|extern[oa]s?|de|del|la|el|y|e|ni|con|en|mucosa|aspecto|caracteristicas|buen|calibre|bordes?|regular(?:es)?|se|observa|aprecia|visualiza|evalua|explora|endoscopic[oa]s?|permite|paso|equipo|endoscopio|al)\b/g, ' ').trim()) return false;
  if (/hemorroid/.test(m[1])) { items.push({ kind: 'neg', src: seg, sec: secOk('recto') ? 'recto' : sec, label: 'Plexo hemorroidal normal: no se agrega como hallazgo' }); return true; }
  var pre = lastFind(items, function (x) { return x.r.it.f && /^est_(?:billroth|bypass)$/.test(x.r.it.f.id); }), mu = /^munon/.test(m[1]);
  if (pre && !(mu && pre.r.it.f.id !== 'est_billroth')) { var pv = ensurePv(pre.r).vals; if (mu) pv['muñon'] = 'normal'; if (!mu && /permeable|ampli/.test(r)) pv.permeable = true; pre.src += ' · ' + seg; refreshText(pre); return true; }
  if (mu) { var rm = (tryRes('estomago', 'gastrectomia subtotal') || []).filter(function (x) { return !x.it.act && x.it.f.id === 'est_billroth'; })[0]; if (!rm) return false; var im = cardOf(rm, seg, 'estomago', 'gastrectomia subtotal'); Object.assign(ensurePv(rm).vals, { tipo: '', asas: '', 'muñon': 'normal' }); refreshText(im); items.push(im); return true; }
  items.push({ kind: 'bad', src: seg, sec: secOk('estomago') ? 'estomago' : sec, q: prep(seg), lk: '', title: '¿De qué cirugía es esa anastomosis?' }); return true;
}
function enBypass(items, seg, nb3) {
  var iby = lastFind(items, function (x) { return x.r.it.f.id === 'est_bypass'; });
  if (iby && /\b(?:reservorio|pouch|anastomosis|asa (?:alimentaria|eferente|aferente|biliopancreatica|biliar))\b/.test(nb3) && !/ulcer|erosi|sutura|grapa|clip|fistul|bezoar|restos|dilata |balon|estenos|estenot|deform/.test(nb3)) {
    var bv = {}, bq = LX.words2num(nb3).replace(/,/g, '.'), br = bq, bm; bq = LX.units ? LX.units(bq) : bq; br = bq;
    if ((bm = /\b(?:reservorio|pouch)(?: gastrico)?(?: remanente)?(?: dilatado)?(?: (?:de|mide))?(?: (?:aprox\w*|unos|longitud))* (\d+(?:\.\d+)?) ?(cm|mm)\b/.exec(br))) { bv.reservorio = bm[2] === 'mm' ? +bm[1] / 10 : +bm[1]; br = br.replace(bm[0], ' '); }
    if ((bm = /\banastomosis(?: (?:gastroyeyunal|gastro yeyunal|gastroentero\w*|yeyunal))?(?: (?:de|mide|permeable|amplia))*(?: (?:aprox\w*|unos|diametro))* (\d+(?:\.\d+)?) ?(cm|mm)\b/.exec(br))) { bv.anast = bm[2] === 'cm' ? +bm[1] * 10 : +bm[1]; br = br.replace(bm[0], ' '); }
    if (/\b(?:no permeable|no (?:se )?(?:permite|logra)\w*[a-z ]* paso|infranqueable|no franqueable)\b/.test(br)) { bv.permeable = false; br = br.replace(/\b(?:no permeable|(?:que )?no (?:se )?(?:permite|logra)\w*[a-z ]* paso(?: del (?:endoscopio|equipo))?|infranqueable|no franqueable)\b/, ' '); } else if (/\b(?:permeables?|franqueable|permite el paso|amplia)\b/.test(br)) { bv.permeable = true; br = br.replace(/\b(?:(?:que )?permite el paso(?: del (?:endoscopio|equipo))?|permeables?|franqueable|amplia)\b/g, ' '); }
    if (/\b(?:reservorio|pouch)(?: gastrico)?(?: remanente)? dilatado\b/.test(bq)) { bv.res_asp = 'dilatado'; br = br.replace(/\bdilatado\b/, ' '); } if (/\bmucosa (?:eritematosa|congestiva)\b/.test(br)) { bv.mucosa = 'eritematosa'; br = br.replace(/\b(?:eritematosa|congestiva)\b/, ' '); }
    br = br.replace(/\b(?:reservorio|pouch|gastrico|remanente|boca|anastomotica|neoboca|anastomosis|gastroyeyunal|asas?|alimentaria|eferente|aferente|biliopancreatica|biliar|mucosa|aspecto|caracteristicas|normal(?:es)?|conservad[oa]s?|indemnes?|sin (?:lesiones|alteraciones)|de|del|la|el|y|con|ambas|bordes?|regular(?:es)?|diametro|tamano|habitual|se|observa|explora|avanza|por|hasta|cm|mm)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    if (!br) { Object.assign(ensurePv(iby.r).vals, bv); iby.src += ' · ' + seg; if (bv.reservorio) iby.r.pv.desc.push('reservorio ' + String(bv.reservorio).replace('.', ',') + 'cm'); if (bv.anast) iby.r.pv.desc.push('anastomosis ' + bv.anast + 'mm'); refreshText(iby); return true; }
  }
  return false;
}
function parse0(raw) {
  var PLIE = null;
  resReset(); SDUO = ''; var LRN = learnGet();
  var st = UI.state() || { exam: 'eda' }, items = [], sec = '', secs = [];
  var setSec = function (id) { if (id && secOk(id)) { sec = SDUO = id; if (secs.indexOf(id) < 0) secs.push(id); } };
  var nIt = 0; splitSegments(raw).forEach(function (seg) {
    /* «En D2 tres angiectasias. En cuerpo tres pólipos. Se resecan todos»: los que se resecan son los del cuerpo (v1.2.80) */ if (items.length !== nIt) { nIt = items.length; var uIt = items[nIt - 1]; if (uIt && uIt.kind === 'find' && /^(?:esofago|estomago|duodeno)$/.test(uIt.sec)) SDUO = uIt.sec; else if (uIt && uIt.kind === 'act' && uIt.sec === 'col_datos' && /^(?:esofago|estomago|piloro|duodeno)$/.test(sec + '') && secOk('colon')) sec = SDUO = 'colon'; /* «Duodeno normal. Se llega a ciego. Pólipo de 5 mm»: ya es el colon (v1.2.80) */ }
    if (/^qqmotivoqq /.test(seg)) { items.push({ kind: 'neg', src: seg.slice(11), sec: sec, label: 'Motivo del examen: no se agrega como hallazgo' }); return; }
    if (/^qqsueltoqq /.test(seg)) { items.push({ kind: 'bad', src: seg.slice(11), sec: sec, q: prep(seg.slice(11)), lk: '', title: '¿De qué hallazgo es?' }); return; }
    if (/^qqordenqq /.test(seg)) { items.push({ kind: 'bad', src: seg.slice(10), sec: sec, q: prep(seg.slice(10)), lk: '', title: '¿A cuál corresponde?' }); return; } // «el tercero con pinza»: el médico dice cuál es
    var n0 = norm(seg).replace(/(\d),(\d)/g, '$1qdecq$2').replace(/[,:]/g, ' ').replace(/qdecq/g, ',').replace(/\s+/g, ' ').trim(), n1 = LX.fillers(n0);
    // comandos de voz
    if (LX.isDelAll(n1)) { items = []; return; }
    if (LX.isDelLast(n1) || /^(borra|borrar|elimina|eliminar|anula|anular|quita|quitar|cancela) (lo|la|el|eso|esto)?\s*(ultim[oa]|anterior)?$/.test(n0)) { if (items.length) items.pop(); return; }
    if (/^(listo|fin del dictado|terminar( dictado)?|termine|eso es todo)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'stop', src: seg }); return; }
    if (/^(pausa|pausar|pausa dictado|deten(er)?( el)? dictado)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'pause', src: seg }); return; }
    if (/^(aplicar|aplica|aplicar (todo|al informe)|aplicalo)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'apply', src: seg }); return; }
    if (/^(sin biopsias|no se (toman|tomaron|toma|realizan|realizaron) biopsias|no (se tomaron|tomamos) biopsias|biopsias no|no biopsias)$/.test(n0.replace(LEAD, ''))) { items.push({ kind: 'nobx', src: seg, sec: '', ok: true }); return; }
    // título de sección al inicio
    var body = seg, nb = LX.base(n0).replace(LEAD, ''), hit = null;
    for (var i = 0; i < SEC_W.length; i++) { var m = nb.match(SEC_W[i][0]); if (m) { hit = { id: SEC_W[i][1], strip: SEC_W[i][2], len: m[0].length }; break; } }
    if (hit) {
      setSec(hit.id);
      var rest = nb.slice(hit.len).trim();
      if (hit.strip) {
        if (!rest) return; // solo cambia de sección
        if (NORMAL.test(rest)) { if (secOk(hit.id)) items.push({ kind: 'normal', sec: hit.id, src: seg, ok: true }); return; }
        if (hit.strip === 1) { var bn = LX.base(n0), kw = bn.split(' ').length - nb.split(' ').length + nb.slice(0, hit.len).trim().split(' ').length;
        body = dropWords(seg, kw); } /* «Bulbo duodenal: úlcera…»: el bulbo es el sitio, no solo el título (v1.2.80) */
      }
    }
    var nbody = norm(body);
    if (/^(conclusion|conclusiones|diagnostico|impresion diagnostica)\b/.test(nbody)) { items.push({ kind: 'concl', src: seg, sec: sec }); return; }
    var nb3 = LX.base(nbody).replace(LEAD, '');
    if (/^(?:no (?:se |hay |existen )?|sin )(?:observan?|aprecian?|identifican?|evidencian?|visualizan?|encuentran?|constatan?|detectan?|ven?|describen?)? ?(?:otr[oa]s? )?(?:lesion(?:es)?|alteracion(?:es)?|hallazgos?|anormalidad(?:es)?)(?: (?:patologic|significativ|relevante|mucos|endoscopic|evidente)[a-z]*)* (?:en|del?) (?:(?:el|la|los|las|del?|resto|en|y|ni|o) )*(?:colon|recto|canal anal|examen|segmentos?|trayecto|mucosa|estudio|esofago|estomago|duodeno|bulbo|antro|cuerpo|fondo|ileon(?: terminal)?)(?:(?: y| ni| o| e|,)(?: (?:el|la|del?|en))* (?:colon|recto|canal anal|ileon|ano|esofago|estomago|duodeno|bulbo|antro|cuerpo|fondo))*(?: (?:explorad|evaluad|visualizad|estudiad|examinad)[a-z]*)?$/.test(nb3)) return; // «no se observan otras lesiones en el resto del colon ni recto»: no hay nada que agregar (v1.2.80)
    // "ciego y ascendente sin lesiones": sitios + normal
    var mN = nb3.match(/^(.*?)\s?((?:con |de |sin |y )?(?:mucosa |aspecto |de aspecto )?(?:normal(?:es)?|sin (?:lesiones|hallazgos|alteraciones|particularidades)(?: patologicas| significativas)?|aspecto normal|de caracteristicas normales|indemne))$/);
    if (NORMAL.test(nb3) || (mN && (!mN[1] || isLoc(mN[1])) && !/\b(anastomosis|reservorio|munon)\b/.test(nb3)) || /^(resto (del examen )?(normal|sin (lesiones|hallazgos)))$/.test(nb3)) { var sn = sec || (st.exam === 'colono' && /^mucosa/.test(nb3) ? 'colon' : ''); if (sn) items.push({ kind: 'normal', sec: sn, src: seg, ok: true }); return; }
    // «fin de los pliegues gástricos a 38 cm»: es la medida del Barrett, no un hallazgo de los pliegues (v1.2.80)
    var mpl = /^(?:(?:el |la )?(?:fin|termino|inicio|comienzo|limite|extremo|tope)(?: proximal| superior| distal)? (?:de )?)?(?:los )?pliegues(?: gastricos)? (?:a|en|hasta|desde) (?:los )?(\d{2}(?:[.,]\d)?) ?(?:cms?|centimetros)?$/.exec(nb3);
    if (mpl) { PLIE = +mpl[1].replace(',', '.'); var ipl = lastFind(items, function (x) { return !x.r.it.act && (x.r.it.f.fields || []).some(function (f) { return f.id === 'pliegues' && f.type === 'num'; }); }); if (ipl) { ensurePv(ipl.r).vals.pliegues = +mpl[1].replace(',', '.'); ipl.src += ', ' + seg; refreshText(ipl); } else items.push({ kind: 'bad', src: seg, sec: secOk('esofago') ? 'esofago' : sec, q: prep(seg), lk: '', title: 'Fin de los pliegues gástricos: va en Esófago de Barrett', plie: 1 }); return; }
    if (enBypass(items, seg, nb3) || sitioNormal(items, seg, nb3, sec)) return;
    // biopsias: Sydney (frascos del protocolo) o frasco con sitio
    var nq = prep(body), sy = nq.match(SY_RE), bl = RE_BXL.exec(body);
    if (bl) {
      var lsb = listaSit(bl[2]), nb1 = /(\d+)\s+biops/i.exec(bl[1]), exb = st.exam === 'ambos' ? (/\b(?:colon|recto|ciego|ileon|sigmoides|canal anal)\b/.test(norm(lsb)) ? 'colono' : 'eda') : st.exam;
      items.push({ kind: 'frasco', sitio: lsb, n: nb1 ? +nb1[1] : null, ex: exb, sec: sec || (exb === 'eda' ? 'estomago' : 'colon'), src: seg, ok: true, warnTxt: '' }); return;
    }
    if (sy && /\b(biopsias?|sydney)\b/.test(nq)) {
      var k = sy[1] || sy[2] || ''; items.push({ kind: 'sydney', k: RP.SYDNEY[k] ? k : '', sec: 'estomago', src: seg, ok: true, label: 'Biopsias protocolo Sydney' + (RP.SYDNEY[k] ? ' (' + RP.SYDNEY[k].label + ')' : '') });
      var after = nq.replace(/^.*?\bsydney\b(?:\s*(?:en\s*)?\d\s*frascos?)?/, '').replace(/^(?:con |de )?\d+ (?:muestras?|frascos?|biopsias?)$/, '').trim();
      if (after && hasClin(after)) interpret(after, { items: items, sec: sec, LRN: LRN, setSec: setSec });
      return;
    }
    // "5 muestras" suelto tras los frascos: es la cantidad del frasco anterior (o ya va en Sydney), no otro frasco
    var nm0 = nq.match(/^(?:con |son |se toman )?(\d+) (?:muestras?|fragmentos?)$/), lastI = items[items.length - 1];
    if (nm0 && lastI && (lastI.kind === 'sydney' || lastI.kind === 'frasco')) { if (lastI.kind === 'frasco' && lastI.n && sec && lastI.sec !== sec && SECD(sec)) { items.push({ kind: 'frasco', sitio: SECD(sec).title, n: +nm0[1], ex: SECD(sec).exam === 'both' ? '' : SECD(sec).exam, sec: sec, src: seg, ok: true, warnTxt: '' }); return; } /* «biopsias de sigmoides por dos, recto por dos» */ if (lastI.kind === 'frasco' && !lastI.n) lastI.n = +nm0[1]; lastI.src += ', ' + seg; return; }
    var bx = nq.match(/^(?:se (?:toman?|tomaron|realizan?) |toma de |tomamos |tomo )?(?:(\d+) )?biopsias?\b\s*(.*)$/);
    if (bx) {
      // "se toman biopsias y se tatúa": el tatuaje se hace ahora, en la lesión (no es un frasco ni un tatuaje previo)
      var tatNow = /\btatuajenuevo\b/.test(bx[2]); if (tatNow) bx[2] = bx[2].replace(/(\b(?:y |e ))?\btatuajenuevo\b(?: ?a)?(?: \d+(?:[.,]\d+)? ?(?:cms?|centimetros?))?(?: (?:distal|proximal)(?: y (?:distal|proximal))?)?(?: (?:a|de|al) (?:la |el |del )?(?:lesion|polipo|tumor|neoplasia|estenosis))?/, ' ').replace(/\s+/g, ' ').trim();
      // "de antro 2 muestras y cuerpo 2 muestras": un frasco por sitio
      var bb = bx[2].replace(/ (?:por|x) (\d+)(?! ?(?:\d|frascos?|mm|cm|watts?|w)\b)(?= |$)/g, ' $1 muestras'), multi = [], mre = /(?:^|\s)(?:y |e )?(?:de la |de los |de las |del |de |en el |en la |en |al )?([a-z][a-z ]*?) (\d+) (?:muestras?|fragmentos?|biopsias?)\b/g, mm;
      bb = bb.replace(/^((?:de |en )?(?:la |el )?)(?:escalonad[ao]s|aleatori[ao]s|multiples|seriadas|dirigidas|al azar)[ ,:]+(?:de |en )?(?=[a-z][a-z ]* \d+ )/, '$1'); var dos = function () { // «biopsias por cuatro de segunda porción y por uno de bulbo», «duodenales por seis, dos de bulbo y cuatro de segunda porción»
        var l = /^(?:(?:de |en )?(?:la |el )?[a-z][a-z ]*? (\d+) muestras? (?:, ?|y )?)?((?:\d|una? ).*)$/.exec((bx[1] ? bx[1] + ' ' : '') + bb), re = /^(?:, ?)?(?:y |e )?(\d+|una?|uno)(?: muestras?)? (?:de |en )(?:la |el )?([a-z][a-z ]*?)(?= ?(?:, ?)?(?:y |e )?(?:\d+|una?|uno) | ?$)/, o = [], s, m2, t = 0; if (!l) return null; s = l[2];
        while ((m2 = re.exec(s))) { var n2 = +m2[1] || 1; o.push({ s: m2[2].trim(), n: n2 }); t += n2; s = s.slice(m2[0].length).trim(); } return o.length > 1 && !s && (!l[1] || +l[1] === t) ? o : null; }();
      while ((mm = mre.exec(bb))) multi.push({ s: mm[1].trim(), n: +mm[2] }); if (dos) multi = dos; multi.forEach(function (x, i) { if (i && /^(?:proximal|medio|distal|superior|inferior)$/.test(x.s) && /^(?:esofago|tercio)\b/.test(multi[i - 1].s)) x.s = (/^tercio/.test(multi[i - 1].s) ? 'tercio ' : 'esófago ') + x.s; });
      var parts2 = multi.length > 1 ? multi : [null];
      parts2.forEach(function (pp) {
        var b = pp ? pp.s : bb, nm = pp ? null : b.match(/\b(\d+)\s*(muestras?|fragmentos?|biopsias?)\b/), n = pp ? pp.n : nm ? +nm[1] : (bx[1] ? +bx[1] : /\buna biopsia\b/.test(norm(seg)) ? 1 : null);
        // «Barrett C2M4, biopsias según Seattle»: es del Barrett, no un frasco «Según Seattle» (v1.2.80)
        if (/^(?:(?:segun|con|por|del?|el|protocolo) )*seattle(?: resto (?:de lo demas )?normal)?$/.test(b.replace(/\b\d+\s*(?:muestras?|biopsias?)\b/, ' ').trim())) { var bz = lastFind(items, function (x) { return !x.r.it.act && x.r.it.f.id === 'eso_barrett'; }); if (bz) { ensurePv(bz.r).vals.biopsias = 'seattle'; bz.src += ', ' + seg; refreshText(bz); } else items.push({ kind: 'frasco', sitio: 'Esófago (protocolo de Seattle)', n: n, ex: 'eda', sec: 'esofago', src: seg, ok: true, warnTxt: '' }); return; }
        b = b.replace(/\b(\d+)\s*(muestras?|fragmentos?|biopsias?)\b/, ' ').replace(/\b(en |al )?frasco (numero )?\d+\b/, ' ').replace(/^\s*(de la|del|de los|de las|de|en|en la|en el|al)\s+/, '').replace(/\s+/g, ' ').trim();
        b = b.replace(/(\S) para (?:el )?(?:estudio|histolog\w*|anatomia|patologia|diagnostico)(?: (?:histolog\w*|histopatolog\w*|anatomo\w*|patolog\w*))*$/, '$1'); var mot = /^(?:por|para) (?!\d)[a-z ].*$/.exec(b); if (mot) { b = ''; mot = /^para (?:el )?(?:estudio|histolog\w*|anatomia|patologia|cultivo|biopsia|diagnostico)(?: (?:histolog\w*|histopatolog\w*|anatomo\w*|patolog\w*))*$/.test(mot[0]) ? '' : mot[0]; } // «biopsias por sospecha de celiaca»: el motivo no es un sitio (v1.2.80)
        // "6 biopsias de los bordes": de la lesión dictada justo antes
        var pf = /^(los |sus )?(bordes?|margenes?|lecho|base)( de la (ulcera|lesion))?$/.test(b) ? lastFind(items, function () { return true; }) : null;
        var sitio = pf ? cap(b.replace(/^(los |sus )/, '').replace(/ de la (ulcera|lesion)$/, '')) + ' de ' + String(pf.r.label || '').replace(/\s*\(.*?\)\s*/g, ' ').trim().toLowerCase() + (pf.r.pv && pf.r.pv.vals && typeof pf.r.pv.vals.loc === 'string' && pf.r.pv.vals.loc ? ' (' + pf.r.pv.vals.loc + ')' : '')
          : b ? cap(origWords(body, b)).replace(/^(?=(?:derecho|izquierdo)$)/i, 'Colon ').replace(/^Colon ([DI])/, function (m, x) { return 'Colon ' + x.toLowerCase(); }) : '';
        // "se toman biopsias" sin sitio: el del hallazgo recién dictado o la sección en curso
        var lf = !b && !pf ? lastFind(items, function () { return true; }) : null, lfv = lf && lf.r.pv && lf.r.pv.vals || {};
        var lfl = lf ? (typeof lfv.loc === 'string' && lfv.loc ? lfv.loc : Array.isArray(lfv.locs) && lfv.locs.length ? lfv.locs.join(' y ') : '') : '';
        if (lf && !lfl && /^(?:antral|corporal|cuerpo|antro|fundica|fondo)$/.test(norm(lfv.distr || ''))) lfl = /^antr/.test(norm(lfv.distr)) ? 'antro' : /^(?:corp|cuer)/.test(norm(lfv.distr)) ? 'cuerpo' : 'fondo';
        // «lesión infiltrante en cuerpo y antro, biopsias por diez»: el frasco lleva los dos sitios (v1.2.80)
        if (lf && !lfl) { var ss3 = []; try { ss3 = window.EndoPrimer._t.sitios(norm(lf.src), st.exam, 1); } catch (e) { } if (ss3.length) lfl = ss3.join(', ').replace(/, ([^,]*)$/, function (m, u) { return (/^(?:i|hi)(?!e)/.test(norm(u)) ? ' e ' : ' y ') + u; }); } // «erosiones en sigmoides y recto, biopsias x4»: el frasco dice esos sitios, no el nombre del órgano (v1.2.80)
        if (lf && lfl && !/ y | e |,/.test(lfl) && /\b(?:antro|cuerpo|fondo|incisura|angulo|cardias|bulbo|segunda porcion|ciego|ascendente|transverso|descendente|sigmoides|recto|ileon(?: terminal)?)(?: gastrico| duodenal)? (?:y|e) (?:(?:en|de|del|el|la|colon) )*(?:antro|cuerpo|fondo|incisura|angulo|cardias|bulbo|segunda porcion|ciego|ascendente|transverso|descendente|sigmoides|recto|ileon)\b/.test(norm(lf.src))) { var ss2 = []; try { ss2 = window.EndoPrimer._t.sitios(norm(lf.src), st.exam, 1); } catch (e) { } if (ss2.length > 1) lfl = ss2.join(', ').replace(/, ([^,]*)$/, function (m, u) { return (/^(?:i|hi)(?!e)/.test(norm(u)) ? ' e ' : ' y ') + u; }); }
        // «Gastritis…, biopsias. Duodeno normal, biopsias»: las segundas son del duodeno (v1.2.80)
        var nl = items.length - 1; while (nl >= 0 && /^(?:neg|cmd)$/.test(items[nl].kind)) nl--; if (lf && nl >= 0 && items[nl].kind === 'normal' && items[nl].sec) { lf = null; lfl = ''; sec = items[nl].sec; }
        if (lf && sec && lf.sec !== sec && (lf.guess || []).some(function (g) { return /^No dijiste/.test(g); })) { lf = null; lfl = ''; } // «Estómago: nódulo de 8 mm, se biopsia x4»: es del estómago, aunque el nódulo que propone el buscador sea del duodeno (v1.2.80)
        var bn = b && !pf && /^(?:(?:la|el|las|los|dich[oa]s?|es[ea]|est[ea]) )*(ulceras?|polipos?|lesion(?:es)?|neoplasias?|tumor|masa|nodulos?|placas?|erosion(?:es)?|estenosis|elevacion)$/.exec(norm(b)), dud = 0; // «biopsias de la úlcera x6»: con el sitio de la que ya se dictó (v1.2.80)
        if (bn) { var br5 = new RegExp('\\b' + bn[1].slice(0, 5)), bs = []; items.forEach(function (y) { if (y.kind !== 'find' || !br5.test(norm(y.src))) return; var yv = y.r && y.r.pv && y.r.pv.vals || {}, yl = typeof yv.loc === 'string' && yv.loc ? yv.loc : Array.isArray(yv.locs) && yv.locs.length ? yv.locs.join(' y ') : ''; if (!yl) { try { yl = window.EndoPrimer._t.sitios(norm(y.src), st.exam, 1).join(' y '); } catch (e) { } } if (yl && bs.indexOf(yl) < 0) bs.push(yl); }); if (bs.length === 1) sitio = cap(origWords(body, b).replace(/^(?:(?:la|el|las|los|dich[oa]s?|es[ea]|est[ea]) )+/i, '')) + ' (' + bs[0] + ')'; else if (bs.length > 1) dud = 1; }
        if (/^(?:azar|aleatorias?)$/.test(norm(b))) sitio = st.exam === 'eda' || !st.exam ? 'Al azar' : 'Colon (al azar)';
        if (!b && !pf) sitio = lfl ? cap(lfl) : lf ? SECD(lf.sec) && SECD(lf.sec).title || '' : (sec && SECD(sec) ? SECD(sec).title : '');
        var fsec = pf ? pf.sec : lf ? lf.sec : sec, nb2 = norm(b);
        if (nb2 && !pf) RG.sections.some(function (s2) { if (secOk(s2.id) && (s2.locations || []).some(function (l) { return norm(l) === nb2 || norm(l).indexOf(nb2 + ' ') === 0; })) { fsec = s2.id; return true; } return false; });
        if (nb2 && !pf && fsec === sec) { var ls = locSec(nb2, ''); if (ls) fsec = ls; }
        var ex = fsec && SECD(fsec) ? SECD(fsec).exam : (st.exam === 'ambos' ? '' : st.exam);
        items.push({ kind: 'frasco', sitio: sitio, n: n, ex: ex === 'both' ? '' : ex, sec: fsec, src: seg, ok: !!sitio && !mot && !dud, warnTxt: !sitio ? 'falta el sitio' : dud ? 'hay más de una: ¿de cuál son las biopsias?' : mot ? 'no queda en el texto: «' + mot + '»' : '' }); // sin nº: el frasco va sin cantidad (no se inventa)
      });
      if (tatNow) tattoo(items, seg, sec);
      return;
    }
    // frase con comas: cada parte que nombra un hallazgo empieza uno nuevo; el resto (", sésil, en sigmoides") sigue al anterior
    var parts = String(body).replace(/(\d),(\d)/g, '$1qdecq$2').split(/,/).map(function (x) { return x.replace(/qdecq/g, ','); }).map(function (x) { return x.trim(); }).filter(Boolean), groups = [];
    if (parts.length > 1 && !isLoc(parts[0]) && soloSitio(parts[0])) parts.push(parts.shift().replace(/^D/, 'd'));
    var pend = '';
    parts.forEach(function (p, i) {
      if (pend) { p = pend + ', ' + p; pend = ''; }
      var q = prep(p);
      if (!q) { if (callada(p)) { if (groups.length) groups[groups.length - 1].push(p); else groups.push([p]); } return; } // «…, extraído»: nada se pierde callado (v1.2.80)
      if (i < parts.length - 1 && isLoc(p) && !(i > 0 && groups.length && (CONT.test(prep(parts[i + 1])) || /^\s*en\s/i.test(p) && RE_NOMC.test(groups[groups.length - 1].join(', ')) && !RE_SITC.test(groups[groups.length - 1].join(', ')) && RE_NOMC.test(parts[i + 1]) && RE_SITC.test(parts[i + 1]))) /* «un pólipo de 14 mm, en ciego, aftas en íleon» */) { pend = p; return; } /* «úlcera en curvatura menor, tercio medio del cuerpo, con vaso visible» es una sola */ // «desde recto hasta transverso, úlceras»: un solo hallazgo
      // «boston 2 2 3, examen hasta ángulo esplénico»: hasta dónde se llegó es otra frase (se perdía en silencio) (v1.2.80)
      if (i > 0 && groups.length && (/^(?:se |con )?(?:llega|llegando|llegamos|llegada|progresa|avanza|avanzando|alcanza|alcanzando|intuba|examen|estudio|exploracion|colonoscopia)\w*\b/.test(q) && ALC.test(q) || /\bboston\b.*\d/.test(prep(groups[groups.length - 1].join(' '))) && !/^(?:\d|(?:con )?(?:un )?total|punt|adecuad|excelente|buen|suficiente|optim|colon|derech|izquierd|transvers|preparacion)/.test(q) && (hasClin(q) || ALC.test(q)))) { groups.push([p]); return; }
      if (i > 0 && groups.length && /^(?:pan|recto|procto)colitis\b/.test(q) && RE_NOMC.test(groups[groups.length - 1].join(', ')) && !/colitis|proctitis|\bcu\b|\brcu\b|\beii\b|mayo/.test(norm(groups[groups.length - 1].join(' ')))) { groups.push([p]); return; } /* «fisura anal posterior, pancolitis ulcerosa Mayo 2»: la fisura se perdía (v1.2.80) */
      if (i > 0 && groups.length && RE_NOMC.test(p) && groups[groups.length - 1].length === 1 && !RE_NOMC.test(groups[groups.length - 1][0]) && /^(?:se )?(?:llega|progresa|avanza|alcanza|explora|intuba|hasta)\w*\b/.test(prep(groups[groups.length - 1][0])) && ALC.test(prep(groups[groups.length - 1][0]))) { groups.push([p]); return; } /* «Se progresa hasta ciego, LST de 30 mm en sigmoides» (v1.2.80) */
      if (i > 0 && groups.length && (/^(?:mucosectomia|emr|polipectomia|reseccion|diseccion|esd|extirpacion|(?:con )?(?:pinza|asa)(?: de biopsias?)?(?: fria| caliente| diatermica| jumbo)?$)/.test(q) && !/\d ?(?:mm|cm)\b/.test(q) && !q.split(' ').some(isLocWord) && /\b(?:polipo|lesion|lst|adenoma)\b/.test(norm(groups[groups.length - 1].join(' '))) && !/resec|asa (?:fria|caliente)|mucosect|\bemr\b/.test(norm(groups[groups.length - 1].join(' '))) /* «pólipo de 12 mm en descendente, mucosectomía en bloque, dos clips» */ || /hemorroid/.test(norm(groups[groups.length - 1].join(' '))) && /^(?:con |que )?prolaps[a-z]*(?: (?:reductibles?|irreductibles?|al pujo|con el pujo|espontane[a-z]*|manual[a-z]*|que [a-z ]+))*$/.test(q) || CONT.test(q) || isLoc(p) || !q.split(' ').some(nounWord) || (!LX.fillers(q).split(' ').some(headFind) && !/\b(biopsi\w*|sydney|ureasa|boston|retiro|muestras?|kimura|quimura|hill|normal(es)?)\b/.test(q)) || DXS.extract(q).scales.some(function (h) { return h.d.kind !== 'field'; }) && !DXS.extract(q).q.split(' ').some(nounWord))) { groups[groups.length - 1].push(p); return; }
      groups.push([p]);
    });
    if (pend) { if (groups.length) groups[groups.length - 1].push(pend); else groups.push([pend]); }
    var ctx = { items: items, sec: sec, LRN: LRN, setSec: function (id) { setSec(id); ctx.sec = sec; } };
    groups.forEach(function (g) { ctx.sec = sec; if (/qqambos/.test(g[0])) for (var ul = items.length - 1; ul >= 0; ul--) if (items[ul].kind === 'find' && items[ul].sec) { ctx.sec = items[ul].sec; break; } /* «Se resecan todos» es del último hallazgo, no de la sección que se nombró antes (v1.2.80) */ while (g.length > 1 && sitioNormal(items, g[0], LX.base(norm(g[0])).replace(LEAD, ''), sec)) g.shift(); var gb = LX.base(norm(g.join(', '))).replace(LEAD, ''); if (enBypass(items, g.join(', '), gb) || sitioNormal(items, g.join(', '), gb, sec)) return; var gt = g.join(', '), n0 = items.length, huella = function () { return items.length + '|' + items.slice(-4).map(function (x) { return x.src + JSON.stringify(x.r && x.r.pv && x.r.pv.vals || ''); }).join('|'); }, h0 = huella(); interpret(gt.replace(/qqambos2?qq ?/g, ''), ctx); if (h0 === huella() && callada(gt)) items.push({ kind: 'bad', src: gt.replace(/qq\w+qq ?/g, '').trim(), sec: sec, q: prep(gt.replace(/qq\w+qq ?/g, '')), lk: '', red: 1 }); var am = gt.match(/qqambos(2?)qq/); if (am) for (var k = n0; k < items.length; k++) items[k].ambos = am[1] ? 2 : 99; });

  });
  // "ureasa… / ureasa positiva": lo incompleto que la línea siguiente completa no queda como tarjeta aparte
  items = items.filter(function (it, i) {
    if (it.kind !== 'bad' || !it.scale) return true;
    return !items.slice(i + 1, i + 3).some(function (x) { return x.scale === it.scale && x.kind === 'act'; });
  });
  // «Preparación regular, Boston 2 1 2»: con el número dicho, la palabra sobra
  if (items.some(function (it) { return it.kind === 'act' && it.scale === 'boston'; })) items = items.filter(function (it) { return !it.prepw; });
  // «placas blanquecinas en esófago, candidiasis Kodsi II»: es una sola (v1.2.80)
  items = items.filter(function (it, i) {
    var p = items[i - 1]; if (!p || it.kind !== 'find' || p.kind !== 'find' || !it.r || !p.r || it.r.it.act || p.r.it.act || it.r.it.f.id !== 'eso_candidiasis' || p.r.it.f.id !== 'eso_candidiasis') return true;
    var va = ensurePv(p.r).vals, vb = ensurePv(it.r).vals; if (va.grado && vb.grado && va.grado !== vb.grado) return true;
    Object.keys(vb).forEach(function (k) { if (!isEmpty(vb[k]) && isEmpty(va[k])) va[k] = vb[k]; }); p.src = p.src.replace(/, compatibles$/, '') + ', ' + it.src; (it.guess || []).forEach(function (g) { if (p.guess.indexOf(g) < 0) p.guess.push(g); }); if (it.status === 'warn') p.status = 'warn'; refreshText(p); return false;
  });
  // «Pólipo de 8 mm en ciego. No se reseca»: la decisión es del hallazgo que se acaba de decir (v1.2.80)
  items = items.filter(function (it, i) {
    if (it.kind !== 'bad' || !/^(?:(?:el |la |esta |este )?(?:polipo|lesion) )?(?:no (?:se )?(?:reseca|resecado|resecada|extirpa|extrae)|sin resecar|noresec)$/.test(norm(it.src).replace(/[.,;: ]+$/, ''))) return true;
    var pr = items[i - 1], f = pr && pr.kind === 'find' && (pr.r.it.f.fields || []).filter(function (f) { return f.id === 'reseccion'; })[0], o = f && optsList(f).filter(function (o) { return o.v === 'no'; })[0]; if (!o) return true;
    var pv = ensurePv(pr.r); if (pv.vals.reseccion && pv.vals.reseccion !== 'no') return true;
    pv.vals.reseccion = 'no'; delete pv.vals.recup; pv.desc.push('no se reseca'); pr.guess = (pr.guess || []).filter(function (g) { return !/^Técnica de resección/.test(g); }); pr.src += '. ' + it.src; refreshText(pr); return false;
  });
  // la misma frase no entendida se muestra una sola vez
  items = items.filter(function (it, i) { var a = items[i - 1]; return !(it.kind === 'bad' && a && a.kind === 'bad' && a.src === it.src && !it.scale); });
  // descriptores dichos aparte ("…mayo tres / ulceraciones profundas, sangrado espontáneo"): opciones del hallazgo anterior
  items = items.filter(function (it, i) {
    if (!(it.kind === 'bad' || (it.kind === 'find' && (it.named !== 'label' || it.low)))) return true;
    var pj = i - 1; while (pj >= 0 && /^(neg|frasco)$/.test(items[pj].kind)) pj--;
    var pr = items[pj]; if (!pr || pr.kind !== 'find') return true;
    var pq = prep(it.src), rq = (pr.r.it.f.fields || []).filter(function (f) { return f.id === 'recup'; })[0], rq2 = rq && (/\bnorecup\b/.test(pq) ? 'no' : /\brecup\b/.test(pq) ? 'sí' : ''); // «Se reseca con asa fría. Se recupera»: también es del pólipo de antes
    var toks = LX.fillers(pq).split(' ').filter(function (w) { return w.length >= 4 && clinical(w) && !GENERIC[w] && !isLocWord(w) && !/^(con|sin|para|desde|hasta)$/.test(w) && !(rq2 && /^(?:no)?recup$/.test(w)); });
    if (!toks.length && (!rq2 || LX.fillers(pq).replace(/\b(?:no)?recup\b/g, '').replace(/\b(?:se|la|las|el|los|ambos|ambas|todos|todas|y|pieza|piezas|polipo|polipos)\b/g, '').trim())) return true;
    var st = function (w) { return w.slice(0, 5); }, tk = toks.map(st), cov = {}, sets = [];
    (pr.r.it.f.fields || []).forEach(function (f) {
      if (!/^(multi|chips)$/.test(f.type)) return;
      var hits = optsList(f).filter(function (o) { var ws = norm(o.l.replace(/\(.*?\)/g, ' ')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(con|por|para|sobre|desde|hasta)$/.test(w); }); return ws.length && ws.every(function (w) { return tk.indexOf(st(w)) >= 0; }); });
      if (!hits.length || (f.type === 'chips' && hits.length > 1)) return;
      hits.forEach(function (o) { norm(o.l).split(/[^a-z0-9]+/).forEach(function (w) { if (w.length >= 4) cov[st(w)] = 1; }); });
      sets.push([f, hits]);
    });
    if (!sets.length && toks.length || !tk.every(function (w) { return cov[w]; })) return true;
    var pv = ensurePv(pr.r); if (rq2) { pv.vals.recup = rq.type === 'bool' ? rq2 === 'sí' : rq2; pv.desc.push(rq2 === 'no' ? 'pieza no recuperada' : 'pieza recuperada'); }
    sets.forEach(function (x) { var f = x[0]; if (f.type === 'multi') { var cur = Array.isArray(pv.vals[f.id]) ? pv.vals[f.id].slice() : []; x[1].forEach(function (o) { if (cur.indexOf(o.v) < 0) cur.push(o.v); }); pv.vals[f.id] = cur; } else pv.vals[f.id] = x[1][0].v; x[1].forEach(function (o) { pv.desc.push(o.l); }); });
    pr.src += ', ' + it.src; refreshText(pr);
    return false;
  });
  function enMult(x, it) { var V = it.r.pv && it.r.pv.vals || {}; if (V.recup === 'sí') V.recup = 'todas'; var ok =  Object.keys(V).every(function (k) { return isEmpty(V[k]) || /^(loc|paris)$/.test(k) || x.r.it.f.fields.some(function (f) { return f.id === k && (!f.options || !Array.isArray(f.options) || f.options.some(function (o) { return (o && o.v !== undefined ? o.v : o) === V[k]; })); }); }); if (!ok && V.recup === 'todas') V.recup = 'sí'; return ok; }
  // "ambos con asa fría": lo dicho (técnica, recuperación…) vale para cada hallazgo igual del grupo anterior; sitio y tamaño son de cada uno
  items = items.filter(function (it, i) {
    if (!it.ambos || it.kind !== 'find') return true;
    var grp = [], fid = it.r.it.f.id;
    for (var k = i - 1; k >= 0; k--) { var x = items[k]; if (x.kind !== 'find') continue; if (!grp.length && fid === 'col_polipo' && x.r.it.f.id === 'col_polipos_mult' && enMult(x, it)) { grp.push(x); break; } /* «tres pólipos en sigmoides de 3 a 6 mm, todos resecados con asa fría» */ if (x.r.it.f.id !== fid || grp.length >= it.ambos) break; grp.push(x); }
    if (!grp.length) { if (!items.slice(0, i).some(function (x) { return x.kind === 'find'; })) return true; /* no se sabe de quién es: se pregunta, no se agrega otro pólipo (v1.2.80) */ var sA = it.src.replace(/^polipos? (?=se )/i, '').replace(/^polipos? (?=(?:resecad|extra[ií]d|extirpad|con |mediante))/i, it.ambos === 99 ? 'todos ' : 'ambos '); var secA = it.sec; Object.keys(it).forEach(function (k) { delete it[k]; }); Object.assign(it, { kind: 'bad', src: sA, sec: secA, q: prep(sA), lk: '', title: '¿A cuál corresponde?' }); return true; }
    var V = it.r.pv && it.r.pv.vals || {}, exc = /\b(?:excepto|salvo|menos|a excepcion)\b/.test(norm(it.src));
    if (exc) V = {};
    grp.forEach(function (x) { var pv = ensurePv(x.r); Object.keys(V).forEach(function (k) { if (!isEmpty(V[k]) && !/^(loc|locs|size|paris|n|numero|smin|smax)$/.test(k)) pv.vals[k] = V[k]; }); if (pv.vals.reseccion && pv.vals.recup === '') delete pv.vals.recup; var ds = it.src.replace(/^polipos? (?=se )/i, '').replace(/^polipos? (?=(?:resecad|extra[ií]d|extirpad|con |mediante))/i, it.ambos === 99 ? 'todos ' : 'ambos '); if (x.src.indexOf(ds) < 0) x.src += ' · ' + ds; x.guess = x.guess.filter(function (g) { return !/^Técnica de resección/.test(g); }); if (exc) { x.exc = 1; x.guess.push('Dijiste «' + it.src.replace(/^polipos? /, '') + '»: elige la técnica de cada uno'); } refreshText(x); });
    return false;
  });
  // "los ángeles b esofagitis", "paris 0-Is pólipo en antro": la escala dicha justo antes de su hallazgo es de ese hallazgo
  items = items.filter(function (it, i) {
    if (!it.hostAlone) return true;
    var nx = items[i + 1];
    if (!nx || nx.kind !== 'find' || nx.hostAlone) return true;
    var bs = it.hostAlone.map(function (h) { return DXS.bindScale(nx.r.it.f, h); });
    if (!bs.every(Boolean)) return true;
    var pv = ensurePv(nx.r);
    if (bs.some(function (b) { return Object.keys(b.vals).some(function (k) { return !isEmpty(pv.vals[k]) && pv.vals[k] !== b.vals[k]; }); })) return true;
    bs.forEach(function (b) { Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); });
    nx.src = it.src + ', ' + nx.src; nx.scaled = true; refreshText(nx);
    return false;
  });
  // "atrofia que llega al ángulo… Kimura C2": la atrofia descrita es la de la escala, no una atrofia focal aparte
  items = items.filter(function (it, i) {
    if (it.kind !== 'find' || it.r.it.f.id !== 'est_atrofia_focal' || (it.r.pv && it.r.pv.vals && it.r.pv.vals.size)) return true;
    var nb = [items[i - 1], items[i + 1]].filter(Boolean);
    return !nb.some(function (x) { return x.scale === 'kimura'; });
  });
  pasoDespues(items); rectoCU(items);
  // «pliegues gástricos a 38 cm. Barrett C2M4»: dicho antes, también es del Barrett
  var ib = items.filter(function (x) { return x.kind === 'find' && !x.r.it.act && x.r.it.f.id === 'eso_barrett'; })[0]; if (ib) items = items.filter(function (x) { if (!x.plie || !isEmpty(ensurePv(ib.r).vals.pliegues)) return true; ib.r.pv.vals.pliegues = PLIE; ib.src = x.src + '. ' + ib.src; refreshText(ib); return false; });
  // «se biopsia (7 muestras)… Frasco 3: recto, 6 muestras»: mismo sitio y otro número, el segundo se perdía en silencio (v1.2.80)
  var FRV = {}; items.forEach(function (it) { if (it.kind !== 'frasco' || !it.sitio) return; var k = norm(it.sitio).replace(/^(?:el |la |colon )/, ''), a = FRV[k]; if (!a) { FRV[k] = it; return; } if (it.n && !a.n) { a.n = it.n; a.src += ', ' + it.src; it._ya = 1; return; } if (it.n && a.n && +a.n !== +it.n) { it.ok = false; it.warnTxt = 'ya dictaste ' + a.n + (+a.n === 1 ? ' muestra' : ' muestras') + ' de ' + a.sitio.toLowerCase() + '; confirma si es otro frasco'; it.sitio += ' (otro frasco)'; } }); items = items.filter(function (it) { return !it._ya; });
  items.forEach(function (it, i) {
    it.key = i + '|' + norm(it.src); noQuedo(it, items);
    if (it.kind === 'find' || it.kind === 'act') {
      var dropN = (it.drop || []).length, amb = (it.alts && it.alts.length) || (it.guess && it.guess.length);
      // verde: el hallazgo se nombró y no sobró nada clínico · ámbar: algo se adivinó · sin marcar: no comparte palabras con lo dicho
      // verde solo si se nombró, todo lo dicho se usó y nada se adivinó ni contradice; ámbar en otro caso (sin marcar)
      it.status = it.named === 'label' && !dropN && !amb ? 'ok' : 'warn';
      if (!it.named || dropN >= 2 || (it.named === 'kw' && !it.scaled)) it.low = true;
      // solo un adjetivo suelto («erosiva», «elevada»): no se sabe de qué hallazgo es → nunca verde
      if (it.kind === 'find' && it.status === 'ok' && !it.scaled && !it.noeval) { var aw = LX.fillers(prep(it.src || '')).split(' ').filter(Boolean); if (aw.length <= 2 && !aw.some(nounish)) it.status = 'warn'; }
    }
    else if (it.kind === 'bad') it.status = 'bad';
    else if (it.kind === 'frasco') it.status = it.ok ? 'ok' : 'warn';
    else if (it.kind === 'concl' || it.kind === 'cmd' || it.kind === 'neg') it.status = 'info';
    else it.status = 'ok';
  });
  // «hasta ángulo hepático, no siendo posible progresar» son dos frases del mismo dato: la segunda no borra hasta dónde llegó ni el motivo
  var inc = items.map(function (it) { return it.kind === 'act' && it.r && it.r.it && it.r.it.cv; }).filter(function (v) { return v && v.alcance === 'incompleto'; });
  if (inc.length > 1) ['hasta', 'motivo'].forEach(function (k) { var u = ''; inc.forEach(function (v) { u = v[k] || u; }); inc.forEach(function (v) { v[k] = v[k] || u; }); });
  return { items: items, secs: secs };
}
// quita las primeras n palabras del texto original (conserva comas y tildes del resto)
function dropWords(orig, n) {
  var toks = String(orig).replace(/(\d),(\d)/g, '$1qdecq$2').replace(/([,:])/g, ' $1 ').split(/\s+/).filter(Boolean), k = 0, i = 0;
  while (i < toks.length && k < n) { if (!/^[,:]$/.test(toks[i])) k++; i++; }
  while (i < toks.length && /^[,:]$/.test(toks[i])) i++;
  return toks.slice(i).join(' ').replace(/ ([,:])/g, '$1').replace(/qdecq/g, ',');
}
// palabras del texto original que corresponden a lo normalizado (para conservar tildes en el sitio de la biopsia)
function origWords(orig, nq) {
  var ws = String(orig).replace(/[,:;.]/g, ' ').split(/\s+/).filter(Boolean), target = nq.split(' ');
  var nw = ws.map(norm);
  for (var i = 0; i < nw.length; i++) {
    if (nw[i] === target[0]) { var ok = true; for (var j = 1; j < target.length; j++) if (nw[i + j] !== target[j]) { ok = false; break; } if (ok) return ws.slice(i, i + target.length).join(' '); }
  }
  return nq;
}


// ================= 4) Aplicar =================
// solo lo verde va marcado de entrada: ámbar, poco seguro y rojo esperan que el médico lo marque
// «No lo dijiste»: valores por defecto de la app que terminan escritos en el informe sin que nadie los dictara («en bloque»,
// «lecho limpio»). Un valor cuenta solo si el texto cambia al quitarlo. Se muestran en ámbar y un clic los quita (c.q).
var NDM = Object.create(null), NDN = 0;
function noDichos(r, sec) {
  if (!r || !r.it || r.it.act || !r.it.f || !r.it.s) return [];
  var F = r.it.f, S = r.it.s, V = r.pv && r.pv.vals || {}, R = resolver(sec), k = resKey() + '|' + S.id + '|' + F.id + '|' + JSON.stringify(V);
  if (NDM[k]) return NDM[k];
  if (++NDN > 400) { NDM = Object.create(null); NDN = 1; }
  var out = [], base = '', vv = {};
  var tx = function (v) { try { return R.texto({ it: r.it, pv: { vals: v } }); } catch (e) { return 'undefined'; } };
  if (R.texto) base = tx(V);
  (F.fields || []).forEach(function (f) { var d = defOf(f, S.id); if (d !== undefined) vv[f.id] = d; }); Object.assign(vv, V);
  if (base && !/undefined/.test(base)) (F.fields || []).forEach(function (f) {
    if (own(V, f.id)) return; var d = defOf(f, S.id); if (isEmpty(d) || f.pin) return;
    try { if (f.show && !f.show(vv, { section: S.id, values: {}, sections: {} })) return; } catch (e) { }
    var v = Object.assign({}, V), no = f.type === 'bool' ? false : f.type === 'multi' || f.type === 'locs' ? [] : ''; v[f.id] = no;
    var t = tx(v); if (t === base) return;
    var O = {}; (Array.isArray(f.options) ? f.options : []).forEach(function (o) { if (o && typeof o === 'object') O[o.v] = o.label || o.v; });
    var lab = String(f.label || f.id).replace(/\s*\(.*?\)/g, ''), val = (Array.isArray(d) ? d : [d]).map(function (x) { return own(O, x) ? O[x] : String(x); }).join(', ');
    out.push({ id: f.id, no: no, fijo: /undefined|NaN|\bnull\b|\[object/.test(t), t: lab + ': ' + (f.type === 'bool' ? 'sí' : val + (f.unit ? ' ' + f.unit : '')), off: lab + (f.type === 'bool' ? ': no' : '') });
  });
  return (NDM[k] = out);
}
// el hallazgo elegido en la tarjeta, sin lo que el médico quitó por no haberlo dicho
function elegido(it, c) {
  var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r, q = c.q || {}, ks = Object.keys(q);
  if (!ks.length || !r || r.it.act) return r;
  var L = noDichos(r, it.sec).filter(function (x) { return q[x.id] && !x.fijo; }); if (!L.length) return r;
  var pv = clonePv(r.pv) || { vals: {}, desc: [], used: {} }; if (r.pv && r.pv.cnt) pv.cnt = r.pv.cnt; L.forEach(function (x) { pv.vals[x.id] = x.no; });
  var o = Object.assign({}, r, { pv: pv }); try { o.text = resolver(it.sec).preview(o); } catch (e) { }
  return o;
}
function defOn(it) { return it.status === 'ok' && !it.low && it.kind !== 'normal' && it.kind !== 'concl' && it.kind !== 'neg' && it.kind !== 'cmd'; }
function apply(items, choice) {
  var st = UI.state(), n = 0, notes = 0, LRN = learnGet(), lch = false, malos = [];
  RP.undoGroup(function () {
    items.forEach(function (it) {
      var c = choice[it.key] || {};
      var on = c.on != null ? c.on : defOn(it);
      if (!on) return;
      try {
        if (it.kind === 'find' || it.kind === 'act') {
          var r = elegido(it, c); resolver(it.sec).apply(r); n++;
          // «¿O era…?» elegido: la próxima vez esa frase va directo a ese hallazgo
          if (c.alt != null && it.lk && r.it.f && r.it.s) { LRN.pick[it.lk] = { f: r.it.f.id, s: r.it.s.id }; lch = true; }
        }
        else if (it.kind === 'nobx') { st.bxOn = false; st._qc = st._qc || {}; st._qc['dc|bx'] = 1; n++; }
        else if (it.kind === 'sydney') { RP.addSydney(it.k || (UI.hoja && UI.hoja.settings && String(UI.hoja.settings().sydney || '')) || '1'); n++; }
        else if (it.kind === 'frasco') { if (it.sitio) { RP.addFrasco(it.sitio, it.n || '', it.ex || undefined); n++; } }
        else if (it.kind === 'bad' && c.note && it.sec && st.sections[it.sec]) {
          var ss = st.sections[it.sec], t = cap(it.src.replace(/\s+/g, ' ')).replace(/[.\s]*$/, '.');
          ss.note = (ss.note ? ss.note.replace(/\s*$/, '') + ' ' : '') + t; notes++;
          if (it.lk && !LRN.note[it.lk]) { LRN.note[it.lk] = 1; lch = true; }
        }
      } catch (e) { console.error('dictexamen', e); }
    });
    if (UI.sala && UI.sala.alDia) UI.sala.alDia(); // «estómago no evaluado» se dice según lo que quedó puesto
    RP.renderAll(); var FJ = items.filter(function (it) { return it.frj; })[0]; if (FJ && UI.frn) malos = UI.frn.ordena(FJ.frj, UI.state().exam); // los frascos, con el número que se dijo (v1.2.80)
  });
  if (lch) learnSet(LRN);
  return { n: n, notes: notes, frascos: malos };
}
// ================= Copiloto: lo que falta antes de cerrar el informe =================
// Mira lo dictado (aún sin aplicar) y el informe actual. lvl: 'falta' (se pide), 'conf' (valor asumido que conviene decir), 'info'.
function copilot(model, choice) {
  var st = UI.state(), out = [], exs = examsOf(st.exam), its = model.items, q = st._qc || {};
  var acts = its.filter(function (it) { return it.kind === 'act'; }).map(function (it) { return norm(it.r.label); }).join(' | ');
  var said = function (re) { return re.test(acts); };
  var qi = []; try { qi = UI.hoja && UI.hoja.qualityItems ? UI.hoja.qualityItems() : []; } catch (e) { }
  var KEY = { retiro: 1, alcance: 1, ileo: 1 };
  qi.forEach(function (x) {
    if (x.ok || x.warn) return;
    var lab = norm(x.label);
    if (/^indicac/.test(lab) || /indic/.test(x.fid || '')) return; // la indicación se escribe en el informe, no se dicta en el examen
    if (x.bost ? said(/boston/) : said(new RegExp(lab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split(' ')[0]))) return;
    if (x.empty) out.push({ lvl: 'falta', text: x.label, say: x.bost ? 'Boston' : x.label, hint: x.bost ? 'di «Boston 3 3 2»' : x.fid === 'retiro' ? 'di «tiempo de retiro 8 minutos»' : 'complétalo en el informe' });
    else if (x.bost || KEY[x.fid]) out.push({ lvl: 'conf', text: x.label + ' (valor por defecto)', hint: x.bost ? 'di «Boston 3 3 2»' : x.fid === 'retiro' ? 'di «tiempo de retiro 8 minutos»' : x.fid === 'alcance' ? 'di «se llega a ciego» o «íleon terminal normal»' : 'dilo para confirmarlo' });
  });
  if (exs.indexOf('eda') >= 0 && st.sections.eda_proc && !said(/ureasa/) && !q['eda_proc|ureasa'] && !q['dc|ureasa'])
    out.push({ lvl: 'falta', text: 'Test de ureasa', say: 'test de ureasa', hint: 'di «ureasa negativo», «positivo» o «ureasa no realizado»' });
  var bxSaid = its.some(function (it) { return it.kind === 'sydney' || it.kind === 'frasco' || it.kind === 'nobx' || (it.kind === 'find' && it.r.pv && it.r.pv.vals && !isEmpty(it.r.pv.vals.recup)); });
  if (!bxSaid && !q['dc|bx'] && !(st.frascos || []).some(function (f) { return f && f.sitio; }))
    out.push({ lvl: 'falta', text: 'Biopsias', say: 'biopsias', hint: exs.indexOf('eda') >= 0 ? 'di «biopsias Sydney», «biopsias de antro, 2 muestras» o «sin biopsias»' : 'di «biopsias de sigmoides, 2 muestras» o «sin biopsias»' });
  // un hallazgo dictado que quedó sin marcar no se pierde en silencio: se nombra como pendiente
  its.forEach(function (it) {
    if (it.kind !== 'find' || !it.r || !it.r.label) return;
    var c = choice && choice[it.key] || {};
    if (c.on != null ? c.on : defOn(it)) return;
    out.push({ lvl: 'falta', text: 'Sin aplicar: ' + it.r.label, say: it.r.label + ' sin aplicar', hint: 'márcalo para que entre al informe, o di «borra eso»' });
  });
  // lo que el propio hallazgo pide (su aviso en la app: tamaño del pólipo, Mayo…), solo para lo dictado
  its.forEach(function (it) {
    if (it.kind !== 'find' || typeof it.r.it.f.warn !== 'function') return;
    var F = it.r.it.f, v = {}, w = [];
    (F.fields || []).forEach(function (f) { var d = defOf(f, it.sec); if (d !== undefined) v[f.id] = d; });
    Object.assign(v, it.r.pv && it.r.pv.vals || {});
    try { w = F.warn(v, { section: it.sec, values: {}, sections: {} }); } catch (e) { w = []; }
    (Array.isArray(w) ? w : [w]).forEach(function (x) { if (x && x.text && !x.soft) out.push({ lvl: 'falta', text: String(F.label || '').replace(/\s*\(.*?\)\s*/g, ' ').trim() + ': falta ' + x.text, say: x.text, hint: 'dilo o complétalo en la tarjeta' }); });
  });
  // contradicciones en lo dictado: se avisan, no se resuelven solas
  var finds = its.filter(function (it) { return it.kind === 'find'; });
  its.forEach(function (it) {
    if (it.kind === 'neg' && it.neg) {
      var nw = it.neg.split(' ').filter(function (w) { return w.length > 3; }).map(function (w) { return w.slice(0, 5); });
      var c = finds.filter(function (f) { var t = ' ' + norm(f.r.it.f.label) + ' '; return nw.some(function (w) { return t.indexOf(' ' + w) >= 0; }); })[0];
      if (c) out.push({ lvl: 'contra', text: 'Contradicción: «' + it.src + '» niega lo que dice «' + c.src + '»', hint: 'revisa cuál vale' });
    }
    if (it.noeval) { var c2 = its.filter(function (x) { return x !== it && x.sec === it.noeval && (x.kind === 'normal' || (x.kind === 'find' && !x.noeval)); })[0]; if (c2) out.push({ lvl: 'contra', text: 'Contradicción: «' + it.src + '» (no evaluado) y «' + c2.src + '»', hint: 'revisa cuál vale' }); }
  });
  var nob = its.filter(function (it) { return it.kind === 'nobx'; })[0], sib = its.filter(function (it) { return it.kind === 'frasco' || it.kind === 'sydney'; })[0];
  if (nob && sib) out.push({ lvl: 'contra', text: 'Contradicción: «' + nob.src + '» y «' + sib.src + '»', hint: 'revisa si se tomaron biopsias' });
  // secciones no dictadas: quedan con su texto normal
  var have = {}; its.forEach(function (it) { if (it.sec) have[it.sec] = 1; });
  var miss = SEC_ORDER.filter(function (id) { var s = SECD(id); return s && secOk(id) && !/_datos$|_proc$/.test(id) && id !== 'laringe' && !have[id]; }).map(function (id) { return SECD(id).title; });
  if (miss.length && its.length) out.push({ lvl: 'info', text: 'Sin dictar (quedan normales): ' + miss.join(', ') });
  return out;
}
// voz del copiloto: solo voces instaladas en el equipo (no se envía texto a internet)
// done (opcional): se llama al terminar de hablar (o al tiro si no hay voz del equipo)
// lo último que dijo la app en voz alta: para reconocer su propio eco en el micrófono (parlantes sin audífonos)
var SAID = { t: '', at: 0 };
function speak(txt, done) {
  var said = SAID = { t: String(txt || ''), at: Date.now(), end: 0 };
  var fin = function () { if (!said.end) said.end = Date.now(); if (done) { var d = done; done = null; d(); } };
  try {
    var S = window.speechSynthesis; if (!S || !txt) { fin(); return false; }
    var vs = S.getVoices().filter(function (v) { return /^es/i.test(v.lang) && v.localService; });
    if (!vs.length) { fin(); return false; }
    var pick = vs.filter(function (v) { return /es-(CL|419|MX|US|AR|CO)/i.test(v.lang); })[0] || vs[0];
    var u = new SpeechSynthesisUtterance(txt); u.voice = pick; u.lang = pick.lang; u.rate = 1.05;
    u.onend = u.onerror = fin; setTimeout(fin, 1500 + txt.length * 90); // por si el navegador no avisa el final
    S.cancel(); S.speak(u); return true;
  } catch (e) { fin(); return false; }
}
// ¿lo oído es la propia voz de la app? (la mayoría de sus palabras están en lo que la app acaba de decir)
// ms/min: ventana tras terminar de hablar y parecido exigido (por defecto, los de la voz local, que transcribe con atraso)
function isEcho(heard, ms, min) {
  if (!SAID.t || Date.now() - Math.max(SAID.at, SAID.end || 0) > (SAID.end ? ms || 12000 : 30000)) return false;
  var w = function (x) { x = UI.dxLex ? UI.dxLex.base(x) : x; return norm(x).replace(/[^a-z0-9ñ ]+/g, ' ').split(' ').filter(function (y) { return y.length > 2 || /\d/.test(y) || /^(no|si)$/.test(y); }); };
  var h = w(heard), S = {}; w(SAID.t).forEach(function (y) { S[y] = 1; });
  if (!h.length) return !!norm(heard) && ms === undefined;
  // un número o una respuesta que la app no dijo es del médico («Boston» → «boston 3 3 2», «ureasa» → «ureasa negativo»)
  if (h.some(function (y) { return !S[y] && (/\d/.test(y) || /^(no|si|normal|normales|negativ[oa]|positiv[oa]|siguiente|atras|aplicar)$/.test(y)); })) return false;
  return h.filter(function (y) { return S[y]; }).length / h.length >= (min || 0.6);
}
// el médico habla encima de la app: se calla la app y lo dicho SÍ se usa (antes se descartaba y había que repetirlo)
function bargeIn() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { } }
function joinY(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
UI.dictexamen = { _ia: { candidates: iaCands, fields: iaFields, secTitle: function (id) { var S = SECD(id); return S ? S.title : ''; } }, parse: parse, guiones: guiones, listaPol: listaPol, siglas: siglas, bxNum: bxNum, enumera: enumera, nuloDe: nuloDe, erefs: erefs, apply: apply, aAlta: aAlta, _t: { sito: SITO, prep: prep, corta: splitSegments, corrido: function (t) { return corrido(recorta(t)); } }, copilot: copilot, learn: { get: learnGet, set: learnSet, count: learnCount, key: learnKey }, open: function (txt, o) { open(txt, o); }, motorNombre: function () { var m = ''; try { m = localStorage.getItem('endoinforme.v1.dxmotor') || ''; } catch (e) { } return m === 'local' ? 'Voz local (en este equipo)' : m === 'dev' ? 'Voz de Chrome en el equipo' : 'Voz del navegador'; } };

// ================= 5) Panel =================
var MIC = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>';
var MIC_S = MIC.replace('width="30" height="30"', 'width="16" height="16"');
var LOCK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
var WARN = 'El reconocimiento de voz del navegador/sistema puede enviar el audio a Google, Apple o Microsoft. No dictes nombres ni RUT. La app no guarda el audio ni la transcripción.';
var EX_TXT = {
  eda: 'Esófago: hernia hiatal de 3 cm. Esofagitis Los Ángeles B. Línea Z a 38 cm.\nEstómago: eritema antral. Pólipo de 5 mm en cuerpo. Kimura C2. Biopsias Sydney.\nDuodeno normal.\nTest de ureasa negativo.',
  colono: 'Boston 3 3 2.\nÍleon terminal normal.\nColon: pólipo de 6 mm en sigmoides, sésil, resecado con asa fría. Divertículos en sigmoides.\nRecto: hemorroides internas grado 2.\nTiempo de retiro 8 minutos.'
};
var SEC_ORDER = ['laringe', 'esofago', 'estomago', 'piloro', 'duodeno', 'eda_proc', 'col_datos', 'ileon', 'colon', 'recto', 'col_proc'];
function stopKey() { return IS_MAC ? '⌃M' : 'Ctrl+M'; }

function open(initial, opts) {
  if (document.querySelector('.ov')) return;
  if (UI.hideHome) try { UI.hideHome(); } catch (e) { }
  var st = UI.state(); if (!st) return;
  var exs = examsOf(st.exam), choice = {}, model = { items: [], secs: [] }, shownKeys = {};
  var rec = null, listening = false, finals = [], interim = '', base = '', userStop = false;

  var ta = mk('textarea', { class: 'dx-ta', rows: '8', spellcheck: 'false', 'aria-label': 'Texto dictado (puedes corregirlo o escribirlo)',
    placeholder: SR ? 'Toca el micrófono y dicta el examen de corrido…\nO escribe / pega el texto aquí.' : 'Escribe o pega aquí lo que dictarías…' });
  var interimEl = mk('div', { class: 'dx-int', 'aria-live': 'polite' });
  var micB = mk('button', { type: 'button', class: 'dx-mic', 'aria-pressed': 'false', html: '<span class="dx-ring"></span><span class="dx-ring r2"></span>' + MIC, title: 'Dictar (' + stopKey() + ')' });
  var micL = mk('div', { class: 'dx-micl', text: SR ? 'Toca para dictar' : 'Dictado por voz no disponible en este navegador: escribe o pega el texto' });
  var path = mk('div', { class: 'dx-path', role: 'list', 'aria-label': 'Recorrido dictado' });
  var mapEl = mk('div', { class: 'dx-map', 'aria-hidden': 'true' });
  var copEl = mk('div', { class: 'dx-cop', 'aria-live': 'polite' });
  var KVOZ = 'endoinforme.v1.dxvoz', voz = (function () { try { return localStorage.getItem(KVOZ) !== '0'; } catch (e) { return true; } })();
  var vozB = mk('label', { class: 'dx-voz', title: 'Al decir «listo», el copiloto te dice en voz alta lo que falta (voz del equipo, sin internet)' }, [mk('input', { type: 'checkbox' }), mk('span', { text: 'Decírmelo en voz alta' })]);
  vozB.firstChild.checked = voz; vozB.firstChild.onchange = function () { voz = this.checked; try { localStorage.setItem(KVOZ, voz ? '1' : '0'); } catch (e) { } };
  var cards = mk('div', { class: 'dx-cards', 'aria-live': 'polite' });
  var sum = mk('span', { class: 'dx-sum' });
  var applyB = mk('button', { type: 'button', class: 'btn primary dx-apply', html: '✓ Aplicar al informe <span class="kbd">Ctrl Enter</span>', onclick: function () { doApply(); } });
  var consent = null;
  // motor de voz: el del navegador (Google/Apple/Microsoft) o el LOCAL (Whisper en este equipo, el audio no sale)
  var VL = UI.vozLocal, KMOT = 'endoinforme.v1.dxmotor';
  var motor = (function () { try { var m = localStorage.getItem(KMOT); return m === 'local' && VL && VL.supported() ? 'local' : m === 'dev' && DM && SR && DM.deviceApi() ? 'dev' : 'nav'; } catch (e) { return 'nav'; } })();
  var privEl = mk('span', {});
  function privTxt() { privEl.textContent = motor === 'local' ? 'Voz local: el audio se procesa en este equipo y no sale de él. No dictes nombres ni RUT. La app no guarda el audio.' : motor === 'dev' ? 'Voz de Chrome en el equipo: el audio no sale del computador. No dictes nombres ni RUT. La app no guarda el audio.' : WARN; }
  privTxt();
  var motEl = null;
  if (VL) {
    var mkOpt = function (k, label, sub) {
      var dis = k === 'local' && !VL.supported();
      var b = mk('button', { type: 'button', 'data-k': k, class: 'dx-mo' + (motor === k ? ' on' : '') + (k === 'dev' ? ' dx-dev' : ''), 'aria-pressed': motor === k ? 'true' : 'false', disabled: dis ? 'disabled' : null, title: dis ? VL.why() : sub, html: '<b>' + label + '</b><small>' + sub + '</small>', onclick: function () {
        if (motor === k) return;
        // voz de Chrome en el equipo: si falta el idioma, se instala con este mismo clic (Chrome lo exige así)
        if (k === 'dev' && (!devSt || devSt.status !== 'available')) {
          var sm = b.querySelector('small'); b.disabled = true;
          var fin = function (s2) {
            devSt = s2; b.disabled = false;
            if (s2.status === 'available') { sm.textContent = sub; b.click(); }
            else { sm.textContent = /downloadable|downloading/.test(s2.status) ? 'Aún descargando el español en Chrome: vuelve a tocar en un rato' : 'Este Chrome no reconoce español sin internet todavía'; if (!/downloadable|downloading/.test(s2.status)) b.disabled = true; }
          };
          if (devSt && /downloadable|downloading/.test(devSt.status)) {
            sm.textContent = 'Chrome está descargando el español para reconocer sin internet…';
            DM.deviceInstall(devSt.lang).then(function () { return DM.deviceStatus(true); }).then(fin);
          } else {
            sm.textContent = 'Revisando si Chrome puede reconocer sin internet…';
            DM.deviceStatus(true).then(function (s1) {
              if (/downloadable|downloading/.test(s1.status)) { devSt = s1; sm.textContent = 'Chrome está descargando el español para reconocer sin internet…'; return DM.deviceInstall(s1.lang).then(function () { return DM.deviceStatus(true); }); }
              return s1;
            }).then(fin);
          }
          return;
        }
        var was = listening; if (was) stopRec();
        motor = k; try { localStorage.setItem(KMOT, k); } catch (e) { }
        Array.prototype.forEach.call(motEl.querySelectorAll('.dx-mo'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        privTxt(); if (consent && k === 'local') { consent.remove(); consent = null; }
        micL.textContent = 'Toca para dictar' + (k === 'local' ? ' (voz local)' : '');
        if (k === 'local' && !VL.loaded()) micL.textContent = 'Toca para dictar: la primera vez se descarga el modelo de voz (~' + VL.models[VL.model()].mb + ' MB)';
        if (k === 'dev') micL.textContent = 'Toca para dictar (Chrome en el equipo)';
      } });
      return b;
    };
    var devB = DM && DM.deviceApi() ? mkOpt('dev', 'Chrome en el equipo · beta', 'Sin internet: el audio no sale del computador') : null;
    motEl = mk('div', { class: 'dx-mot', role: 'group', 'aria-label': 'Motor de voz' }, [mkOpt('nav', 'Voz del navegador', 'Rápida; el audio pasa por Google/Apple/Microsoft'), devB, mkOpt('local', 'Voz local · beta', VL.supported() ? 'Whisper en este equipo: el audio no sale del computador' : VL.why())]);
    // app de escritorio: marca el modo recomendado para este equipo y, la primera vez, lo deja elegido si ya está listo
    var VN = UI.vozNativa;
    if (VN && VN.analizar) VN.info().then(function () {
      var R = VN.analizar(), k = R.motor === 'local' ? 'local' : 'nav', b = motEl.querySelector('.dx-mo[data-k="' + k + '"]');
      if (b) { b.classList.add('dx-rec'); var sm = b.querySelector('small'); if (sm) sm.textContent += ' · recomendado para este equipo'; b.title = R.equipo + '. ' + R.por; }
      var guardado = null; try { guardado = localStorage.getItem(KMOT); } catch (e) { }
      if (!guardado && k === 'local' && VL && VL.model() === R.modelo && !VN.needed(false).length && motor !== 'local' && !listening && b) b.click();
    }).catch(function () { });
  }
  // los motores de voz no van a la vista en cada dictado: se eligen en Ajustes › Informe o con «Cambiar voz» al pie.
  // Se muestran solos si este navegador no tiene reconocimiento de voz, porque ahí hay que elegir otro.
  if (motEl) motEl.hidden = !(opts && opts.motor) && !!SR;
  var motB = motEl ? mk('button', { type: 'button', class: 'dx-cv', text: 'Cambiar voz', title: 'Elegir el motor de voz', 'aria-expanded': motEl.hidden ? 'false' : 'true', onclick: function () { motEl.hidden = !motEl.hidden; motB.setAttribute('aria-expanded', motEl.hidden ? 'false' : 'true'); } }) : null;
  var hList = function (title, rows) { return mk('div', { class: 'dx-hg' }, [mk('h4', { text: title }), mk('ul', {}, rows.map(function (r) { return mk('li', { html: r }); }))]); };
  function macroBox() {
    if (!DM || !DM.macros) return null;
    var w = mk('div', { class: 'dx-mac' });
    var drawM = function () {
      w.innerHTML = '';
      DM.macros.get().forEach(function (m, i) {
        w.appendChild(mk('div', { class: 'dx-macr' }, [mk('b', { text: '«macro ' + m.n + '»' }), mk('span', { text: m.t }), mk('button', { type: 'button', class: 'btn sm ghost', text: 'Quitar', onclick: function () { var A = DM.macros.get(); A.splice(i, 1); DM.macros.set(A); drawM(); } })]));
      });
      var nI = mk('input', { type: 'text', class: 'dx-ti', placeholder: 'Nombre (ej.: gastritis)', 'aria-label': 'Nombre de la macro' });
      var tI = mk('input', { type: 'text', class: 'dx-ti dx-mt', placeholder: 'Texto (ej.: Estómago: eritema antral leve, sin erosiones)', 'aria-label': 'Texto de la macro' });
      nI.onkeydown = tI.onkeydown = function (e) { e.stopPropagation(); };
      w.appendChild(mk('div', { class: 'dx-macn' }, [nI, tI, mk('button', { type: 'button', class: 'btn sm', text: 'Guardar macro', onclick: function () {
        var nn = nI.value.trim(), tt = tI.value.trim(); if (!nn || !tt) { RP.toast('Escribe el nombre y el texto de la macro', 3000); return; }
        var A = DM.macros.get().filter(function (m) { return DM.fold(m.n).trim() !== DM.fold(nn).trim(); }); A.push({ n: nn, t: tt }); DM.macros.set(A); drawM();
        RP.toast('Macro guardada: di «macro ' + nn + '»', 3500);
      } })]));
    };
    drawM(); return w;
  }
  var help = mk('details', { class: 'dx-help' }, [mk('summary', { text: 'Qué puedo decir' }), mk('div', { class: 'dx-hb' }, [
    mk('p', { html: 'Di <b>«ayuda»</b> en cualquier momento para abrir esta lista. Todo funciona igual hablando o escribiendo.' }),
    hList('Dictar de corrido (modo Libre)', [
      'Haz una pausa o di <b>«punto»</b> entre hallazgos. Nombra el órgano para cambiar de sección: <i>«Estómago: …»</i>',
      '<b>Hallazgos con valores</b>: «hernia hiatal de 3 cm», «lesión subepitelial antral de 3 x 3 cm», «úlcera bulbar de 10 mm Forrest 3»',
      '<b>Campos y escalas</b>: «línea Z a 38 cm», «Hill 2», «Kimura C2», «Boston 3 3 2», «tiempo de retiro 8 minutos»',
      '<b>Ureasa y biopsias</b>: «test de ureasa negativo», «no se tomó test de ureasa», «biopsias Sydney», «biopsias de antro, 2 muestras», «no se hicieron biopsias»',
      '<b>En cualquier orden</b>: «volviendo al esófago, …»; las tarjetas se ordenan por órgano'
    ]),
    hList('Dictado dirigido (la app pregunta)', [
      '<b>«siguiente»</b>, <b>«no sé»</b> u <b>«omitir»</b>: pasa y lo deja pendiente. En indicación y médico que solicita queda el espacio ' + (G ? G.BLANK : '____') + ' en el informe',
      '<b>«atrás»</b> · <b>«repetir»</b> (vuelve a leer la pregunta) · <b>«ir a estómago»</b>',
      '<b>«en el duodeno, úlcera bulbar de 8 mm»</b>: lo anota en esa sección aunque estés en otra pregunta',
      '<b>«borra»</b>: limpia la respuesta · <b>«listo»</b> o <b>«resumen»</b>: muestra lo pendiente · <b>«aplicar»</b>: pasa todo al informe',
      'Las respuestas cortas avanzan solas (línea Z, ureasa, biopsias, retiro) y los números quedan en grande para que los revises'
    ]),
    hList('Modo procedimiento (audífonos puestos, durante el examen)', [
      'Hablas mientras haces el examen y el informe se va llenando en la pantalla grande. Cada hallazgo suena con un tono y, si quieres, una voz breve te confirma lo anotado',
      '<b>«llegamos a duodeno»</b>, <b>«pasamos al estómago»</b>, <b>«retirando en sigmoides»</b>: cambia de órgano; lo que digas sin órgano («erosiones planas») queda ahí',
      '<b>«pausa»</b> · <b>«sigue»</b> · <b>«qué falta»</b> · <b>«dónde estoy»</b> · <b>«terminé»</b>: resumen de pendientes y de lo que irá a la conclusión · <b>«aplicar»</b>',
      'Con <b>«Solo lo que empiece con anota»</b> activado, solo se escribe <b>«anota erosiones en antro»</b> y no la conversación del equipo',
      'Funciona con audífonos Bluetooth o con el micrófono del Mac. La pantalla no se apaga mientras está abierto'
    ]),
    hList('Normalidad', [
      '<b>«normal»</b> en una pregunta: usa el texto normal de esa sección · en modo Libre: «duodeno normal», «esófago sin lesiones»',
      '<b>«todo normal»</b>: las secciones que faltan quedan normales'
    ]),
    hList('Corregir', [
      '<b>«borrar lo último»</b> o <b>«borra eso»</b> · <b>«pólipo de 5, perdón, 6 mm»</b>',
      '<b>«cambia 6 por 8»</b> · <b>«corrige sigmoide por sigmoides»</b>',
      'Si corriges dos veces la misma palabra mal oída, desde ahí la escribe bien sola (solo palabras mal oídas, nunca términos médicos)'
    ]),
    hList('Macros: tus frases frecuentes', ['Di <b>«macro</b> <i>nombre</i><b>»</b> y se escribe el texto que guardaste aquí. Ej.: «macro gastritis»']),
    macroBox(),
    hList('Comandos y manos libres', [
      '<b>«listo»</b> (el copiloto revisa lo que falta) · <b>«pausa»</b> · <b>«aplicar»</b> · <b>«ayuda»</b>',
      '<b>F9</b> abre el panel y prende/apaga el micrófono; <b>mantener F9</b> dicta solo mientras lo sostienes (como el botón del SpeechMike). Un pedal USB que envíe F9 sirve igual',
      'Un tono al empezar y otro al pausar; las barras muestran si el micrófono te escucha bien'
    ]),
    (function () { var n = learnCount(); if (!n) return null; var p = mk('p', { class: 'dx-hn' }, ['Aprendido en este equipo: ' + n + (n === 1 ? ' frase. ' : ' frases. '), mk('button', { type: 'button', class: 'btn sm ghost', text: 'Olvidar lo aprendido', onclick: function () { if (!window.confirm('¿Olvidar las ' + n + ' frases aprendidas en este equipo?')) return; learnSet({ alias: {}, pick: {}, note: {} }); p.remove(); refresh(); } })]); return p; })(),
    (function () {
      if (!DM || !DM.dict) return null; var D = DM.dict.active(), ks = Object.keys(D); if (!ks.length) return null;
      var p = mk('p', { class: 'dx-hn' }, ['Palabras que ya corrige sola: ' + ks.slice(0, 8).map(function (k) { return '«' + k + '» → «' + D[k] + '»'; }).join(', ') + (ks.length > 8 ? '…' : '') + ' ', mk('button', { type: 'button', class: 'btn sm ghost', text: 'Olvidar', onclick: function () { if (!window.confirm('¿Olvidar las palabras corregidas?')) return; DM.dict.set({}); p.remove(); } })]);
      return p;
    })(),
    mk('p', { class: 'dx-hn', text: 'La conclusión no se dicta: la app la arma con los hallazgos. Nada se aplica hasta que aprietas «Aplicar».' }),
    mk('button', { type: 'button', class: 'btn sm ghost', text: 'Probar con un ejemplo', onclick: function () { if (modo === 'dir') setModo('libre'); ta.value = exs.map(function (x) { return EX_TXT[x]; }).join('\n'); refresh(); } })
  ])]);
  function openHelp() { help.open = true; try { help.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { } }
  var meterEl = mk('span', { class: 'dxm', 'aria-hidden': 'true' }), timeEl = mk('span', { class: 'dx-time', 'aria-hidden': 'true' }), lowEl = mk('span', { class: 'dx-low', role: 'status' });
  var tonoB = null;
  if (DM) { tonoB = mk('label', { class: 'dx-tono', title: 'Tono corto al empezar y al pausar el micrófono' }, [mk('input', { type: 'checkbox' }), mk('span', { text: 'Tonos' })]); tonoB.firstChild.checked = DM.tono(); tonoB.firstChild.onchange = function () { DM.tono(this.checked); }; }
  var resumeEl = null;
  if (draft && !initial) {
    var dw = draft.split(/\s+/).filter(Boolean).length;
    resumeEl = mk('div', { class: 'dx-resume', role: 'note' }, [mk('span', { text: 'Tienes un dictado sin aplicar (' + dw + (dw === 1 ? ' palabra).' : ' palabras).') }),
      mk('button', { type: 'button', class: 'btn sm primary', text: 'Retomar', onclick: function () { ta.value = draft + (ta.value ? '\n' + ta.value : ''); draft = ''; resumeEl.remove(); refresh(); } }),
      mk('button', { type: 'button', class: 'btn sm ghost', text: 'Descartar', onclick: function () { draft = ''; resumeEl.remove(); } })]);
  }
  // ================= Dictado dirigido: una pregunta por sección =================
  // La lógica (preguntas, comandos, preguntas derivadas, coherencia, encabezado) está en dictado-dirigido.js. Aquí la pantalla:
  // las respuestas de las secciones se convierten en el texto del dictado libre (ta) y pasan por el mismo intérprete.
  var G = UI.dxGuide, KMODO = 'endoinforme.v1.dxmodo', KLEER = 'endoinforme.v1.dxleer', KAUTO = 'endoinforme.v1.dxauto';
  var lsGet = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } };
  var modo = G && !initial && /^(dir|proc)$/.test(lsGet(KMODO, 'libre')) ? lsGet(KMODO, 'libre') : 'libre';
  var exKey = exs.length > 1 ? 'ambos' : exs[0] === 'colono' ? 'colono' : 'eda';
  var QS = [], ans = {}, qi = 0, gDone = false, talking = false, autoT = null, freeText = '', gResumed = false;
  if (G) { if (gSaved && gSaved.exKey === exKey) { QS = gSaved.QS; ans = gSaved.ans; qi = gSaved.qi; gDone = !!gSaved.done; gResumed = true; } else QS = G.questions(exKey); }
  var gLeer = lsGet(KLEER, '0') === '1', gAuto = lsGet(KAUTO, '0') === '1';
  var gEl = mk('div', { class: 'dx-gd' });
  var gInt = mk('div', { class: 'dx-gint', 'aria-live': 'polite' });
  function gFold(t) { return G.fold(t).replace(/[.,;:!¡?¿]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function gClean(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function gQ(q) { return q.q.replace(/^¿|\?$/g, ''); }
  function gHas(q) { var a = ans[q.k]; return !!a && (a.st === 'normal' || (a.st === 'ok' && !!gClean(a.t))); }
  // respuesta de una pregunta + lo contestado en sus preguntas derivadas (Forrest, Los Ángeles, de dónde…)
  function gMerged(q) {
    var a = ans[q.k]; if (!a || a.st !== 'ok') return a || null;
    var t = gClean(a.t);
    QS.forEach(function (f) { if (f.kind === 'fu' && f.of === q.k) { var b = ans[f.k]; if (b && b.st === 'ok' && gClean(b.t)) t += ' ' + f.fmt(gClean(b.t)); } });
    return { t: t, st: 'ok' };
  }
  function gText() { return QS.filter(function (q) { return q.kind !== 'fu' && q.kind !== 'hdr'; }).map(function (q) { return G.toText(q, gMerged(q)); }).filter(Boolean).join('\n'); }
  function gSave() { gSaved = { exKey: exKey, QS: QS, ans: ans, qi: qi, done: gDone }; }
  function regen() { if (modo !== 'dir') return; ta.value = gText(); gSave(); refreshSoon(true); }
  // voz alta (opcional): mientras la app habla, lo que oiga el micrófono no se escribe (sería su propia voz)
  function gSay(txt) {
    if (!gLeer || !txt) return;
    talking = true; gInt.textContent = '';
    speak(txt, function () { setTimeout(function () { talking = false; }, 400); });
  }
  // lo que falta contestar y los hallazgos dictados que quedaron sin marcar (nunca se pierden en silencio)
  function gPend() { var P = G.coherence(model, ans, QS) || []; try { copilot(model, choice).forEach(function (x) { if (/^Sin aplicar: /.test(x.text)) P = P.concat([x.text]); }); } catch (e) { } return P; }
  function gAsk() {
    if (gDone) { var p = gPend().length; gSay(p ? 'Resumen. ' + (p === 1 ? 'Queda un punto por revisar' : 'Quedan ' + p + ' puntos por revisar') + '. Di aplicar, o atrás.' : 'Todo contestado. Di aplicar.'); }
    else if (QS[qi]) gSay(QS[qi].say);
  }
  function gFollow(q) {
    if (!q || q.kind === 'fu') return;
    var fus = G.followUps(q, ans[q.k]), keep = {}; fus.forEach(function (f) { keep[f.k] = 1; });
    // derivadas que ya no corresponden (se corrigió la respuesta) y no se contestaron: fuera
    for (var i = QS.length - 1; i >= 0; i--) if (QS[i].kind === 'fu' && QS[i].of === q.k && !keep[QS[i].k] && !gHas(QS[i])) { QS.splice(i, 1); if (i < qi) qi--; }
    var at = QS.indexOf(q) + 1; while (QS[at] && QS[at].kind === 'fu' && QS[at].of === q.k) at++;
    fus.forEach(function (f) { if (QS.some(function (x) { return x.k === f.k; })) return; QS.splice(at++, 0, f); });
  }
  function gGo(i, quiet) {
    clearTimeout(autoT);
    if (i >= QS.length) { gDone = true; qi = QS.length - 1; } else { gDone = false; qi = Math.max(0, i); }
    gDraw(); regen(); if (!quiet) gAsk();
  }
  function gClose(q) {
    var a = ans[q.k];
    if (!a || (a.st !== 'normal' && !gClean(a.t))) ans[q.k] = { t: '', st: 'skip' };
    else if (a.st !== 'normal') a.st = 'ok';
    gFollow(q);
  }
  function gNext() { var q = QS[qi]; if (q && !gDone) { gClose(q); return gGo(QS.indexOf(q) + 1); } gGo(QS.length); }
  function gSet(q, t, st) { ans[q.k] = { t: t, st: st }; gFollow(q); }
  function gAppend(q, t) {
    var a = ans[q.k], cur = a && a.st === 'ok' ? gClean(a.t) : '';
    gSet(q, cur ? cur + (/[.,;:]$/.test(cur) ? ' ' : ', ') + t : t, 'ok');
  }
  // respuestas cortas que se entienden completas: avanza sola tras mostrar el número un momento
  function gComplete(q) {
    var a = gMerged(q); if (!a || a.st !== 'ok') return false;
    var tx = G.toText(q, a), n = gFold(a.t);
    if (q.kind === 'lz') return /linea z a \d/.test(G.fold(tx));
    if (q.kind === 'ret' || q.kind === 'prep') return /\d/.test(tx);
    if (q.kind === 'ure') return !!tx || /^(si|se tomo)\b/.test(n);
    if (q.kind === 'bx') return !!tx || /^(si|se tomaron)\b/.test(n);
    if (q.kind === 'fu') return !!n;
    return false;
  }
  function gAfter(q) {
    clearTimeout(autoT);
    if (gComplete(q)) { autoT = setTimeout(function () { if (QS[qi] === q && !gDone) gNext(); }, 1200); return; }
    if (gAuto && (q.kind === 'sec' || q.kind === 'hdr' || q.kind === 'alc')) autoT = setTimeout(function () { if (QS[qi] === q && !gDone && gHas(q)) gNext(); }, 2800);
  }
  function gUpd(q) { gDraw(); regen(); if (q) gAfter(q); }
  // una frase final del reconocedor (o escrita), en modo dirigido
  function gFinal(t) {
    t = gClean(t); if (!t || !G) return;
    if (DM && DM.dict) t = DM.dict.apply(t);
    var q = gDone ? null : QS[qi], n = gFold(t);
    if (/^(aplicar|aplica|aplicalo|aplicar al informe)$/.test(n)) { if (gDone) doApply(); else { if (q) gClose(q); gGo(QS.length); } return; }
    // «cambia 6 por 8»: en la respuesta actual (o en la última que lo tenga)
    var rp = DM && DM.parseReplace(t);
    if (rp) {
      var order = (q ? [q] : []).concat(QS.slice(0, gDone ? QS.length : qi).reverse(), gDone ? [] : QS.slice(qi + 1)), hit = null;
      order.some(function (x) { var a = x && ans[x.k]; if (!a || !a.t) return false; var nx = DM.replaceLast(a.t, rp.from, rp.to, rp.raw); if (nx == null) return false; a.t = nx; a.st = 'ok'; hit = x; return true; });
      var fr = rp.raw ? rp.raw.from : rp.from, to = rp.raw ? rp.raw.to : rp.to;
      if (hit) { DM.cue('cmd'); var lr = DM.dict ? DM.dict.learn(fr, to) : 0; RP.toast('Cambiado: «' + fr + '» → «' + to + '»' + (hit !== q ? ' (en ' + gQ(hit) + ')' : '') + (lr === 2 ? ' · de ahora en adelante lo escribo así' : ''), 3500); }
      else { DM.cue('err'); RP.toast('No encontré «' + fr + '» en lo contestado', 4000); }
      return gUpd(null);
    }
    var mac = DM && DM.macros && DM.macros.find(t);
    if (mac) { if (!q) return; gAppend(q, mac.t); return gUpd(q); }
    var c = G.command(t);
    if (c) {
      if (DM) DM.cue('cmd');
      if (c.cmd === 'next') return q ? gNext() : undefined;
      if (c.cmd === 'done') { if (q) gClose(q); return gGo(QS.length); }
      if (c.cmd === 'back') return gGo(gDone ? QS.length - 1 : qi - 1);
      if (c.cmd === 'repeat') { if (gDone || !gLeer) { var sv = gLeer; gLeer = true; gAsk(); gLeer = sv; } else gAsk(); return; }
      if (c.cmd === 'help') { openHelp(); return; }
      if (c.cmd === 'clear') { if (q) { delete ans[q.k]; gFollow(q); gUpd(null); } return; }
      if (c.cmd === 'normal') { if (!q) return; if (q.kind === 'sec' || q.kind === 'lz') { gSet(q, '', 'normal'); return gNext(); } gAppend(q, t); return gUpd(q); }
      if (c.cmd === 'allnormal') return gAllNormal();
      if (c.cmd === 'goto') { var so = G.sectionOf(c.to), tq = so && G.findQ(QS, so.k, q && q.ex0); if (tq) return gGo(QS.indexOf(tq)); RP.toast('No encontré la pregunta «' + c.to + '»', 3000); return; }
    }
    if (!q) { RP.toast('Estás en el resumen: di «aplicar», «atrás» o «ir a estómago»', 3500); return; }
    // «en el duodeno, úlcera…» dicho en otra pregunta: va a esa sección y se sigue donde estaba
    var so2 = G.sectionOf(t);
    if (so2) {
      var tq2 = G.findQ(QS, so2.k, q.ex0), rest = gClean(t.slice(so2.len).replace(/^[\s,.:;]+/, ''));
      if (tq2 && tq2.kind !== 'hdr' && tq2.kind !== 'fu') {
        if (!rest) { if (tq2 !== q) return gGo(QS.indexOf(tq2)); }
        else {
          var c2 = G.command(rest);
          if (c2 && c2.cmd === 'normal' && (tq2.kind === 'sec' || tq2.kind === 'lz')) gSet(tq2, '', 'normal');
          else gAppend(tq2, tq2.kind === 'sec' ? rest : t);
          if (tq2 !== q) { RP.toast('Anotado en ' + gQ(tq2), 2500); return gUpd(null); }
          if (ans[q.k] && ans[q.k].st === 'normal') return gNext();
          return gUpd(q);
        }
      }
    }
    gAppend(q, t); gUpd(q);
  }
  function gAllNormal() {
    var from = gDone ? 0 : qi;
    QS.forEach(function (x, i) { if (i >= from && (x.kind === 'sec' || x.kind === 'lz') && !gHas(x)) ans[x.k] = { t: '', st: 'normal' }; });
    if (!gDone && QS[qi] && !gHas(QS[qi])) gClose(QS[qi]);
    // sigue en la primera pregunta sin contestar que no sea de sección (ureasa, biopsias…); si no queda ninguna, al resumen
    var nx = -1; QS.some(function (x, i) { if (i > from && !gHas(x) && !(ans[x.k] && ans[x.k].st === 'skip')) { nx = i; return true; } return false; });
    RP.toast('Las secciones sin contestar quedan normales', 2500);
    gGo(nx < 0 ? QS.length : nx);
  }
  function gHdrApply() {
    var st = UI.state(), n = 0;
    QS.forEach(function (q) { if (q.kind !== 'hdr') return; var ex = q.ex0 === 'c' || exKey === 'colono' ? 'colono' : 'eda'; if (G.hdrApply(st, ex, q.hdr, ans[q.k]) && gHas(q)) n++; });
    return n;
  }
  function gHdrLine(q) {
    var a = ans[q.k];
    if (gHas(q)) return gClean(a.t);
    return q.hdr === 'pre' ? 'la de siempre (por confirmar)' : 'queda el espacio ' + G.BLANK;
  }
  function gDraw() {
    if (!G) return;
    gEl.innerHTML = '';
    // progreso: una pastilla por pregunta; se toca para ir a ella
    var prog = mk('div', { class: 'dx-gp', role: 'list', 'aria-label': 'Preguntas' });
    QS.forEach(function (x, i) {
      var a = ans[x.k], cls = a ? (a.st === 'normal' ? ' nrm' : a.st === 'skip' ? ' pend' : gHas(x) ? ' ok' : '') : '';
      prog.appendChild(mk('button', { type: 'button', role: 'listitem', class: 'dx-gpc' + cls + (i === qi && !gDone ? ' cur' : '') + (x.kind === 'fu' ? ' fu' : ''), title: x.q + (a && a.st === 'skip' ? ' · pendiente' : ''), text: x.kind === 'fu' ? '↳ ' + x.say.split(/[,]/)[0] : x.say.split(/[,]/)[0], onclick: function () { gGo(i, true); } }));
    });
    prog.appendChild(mk('button', { type: 'button', class: 'dx-gpc sum' + (gDone ? ' cur' : ''), text: 'Resumen', onclick: function () { gGo(QS.length, true); } }));
    gEl.appendChild(prog);
    var pc = prog.querySelector('.cur'); if (pc && prog.scrollWidth > prog.clientWidth) prog.scrollLeft = pc.offsetLeft - prog.offsetLeft - 40; // teléfono: fila que se desliza
    if (gDone) {
      var P = gPend(), box2 = mk('div', { class: 'dx-gq dx-gs' }, [mk('div', { class: 'dx-gt', text: P.length ? 'Antes de aplicar, revisa' : 'Todo contestado ✓' })]);
      if (P.length) { var ul = mk('ul', { class: 'dx-gpl' }); P.forEach(function (p) { ul.appendChild(mk('li', { text: p })); }); box2.appendChild(ul); }
      var hq = QS.filter(function (q) { return q.kind === 'hdr'; });
      if (hq.length) box2.appendChild(mk('div', { class: 'dx-ghd' }, hq.map(function (q) { return mk('div', {}, [mk('b', { text: q.q + (exKey === 'ambos' ? (q.ex0 === 'c' ? ' (colonoscopia)' : ' (EDA)') : '') + ': ' }), mk('span', { text: gHdrLine(q) })]); })));
      box2.appendChild(mk('div', { class: 'dx-gex', text: 'Las tarjetas de la derecha muestran lo que irá al informe. Di «aplicar» o toca «Aplicar al informe». «Atrás» vuelve a la última pregunta.' }));
      box2.appendChild(mk('div', { class: 'dx-gb' }, [mk('button', { type: 'button', class: 'btn sm ghost', text: '← Atrás', onclick: function () { gGo(QS.length - 1); } })]));
      gEl.appendChild(box2); return;
    }
    var q = QS[qi]; if (!q) return;
    var a = ans[q.k] || {};
    var main = QS.filter(function (x) { return x.kind !== 'fu'; }), mq = q.kind === 'fu' ? QS.filter(function (x) { return x.k === q.of; })[0] : q;
    var inp = mk('textarea', { class: 'dx-gin', rows: '2', 'aria-label': 'Respuesta: ' + q.q, placeholder: 'Dicta o escribe la respuesta (Enter = siguiente)' });
    inp.value = a.st === 'ok' ? a.t : '';
    var big = mk('div', { class: 'dx-gbig', 'aria-live': 'polite' });
    var nums = function () {
      big.innerHTML = ''; var A = gMerged(q);
      if (A && A.st === 'normal') { big.appendChild(mk('span', { class: 'n nrm', text: '✓ Normal: se usa el texto normal de la sección' })); return; }
      if (A && A.st === 'skip') { big.appendChild(mk('span', { class: 'n pend', text: 'Pendiente' })); return; }
      G.bigNums(A && A.t || '').forEach(function (x) { big.appendChild(mk('span', { class: 'n', text: x })); });
    };
    inp.oninput = function () { var v = inp.value; ans[q.k] = { t: v, st: v.trim() ? 'ok' : '' }; nums(); regen(); };
    inp.onkeydown = function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); e.stopPropagation();
        var v = gClean(inp.value), c = v && G.command(v);
        if (c && c.cmd !== 'goto') { delete ans[q.k]; gFinal(v); } else gNext();
      }
    };
    var isSec = q.kind === 'sec' || q.kind === 'lz';
    gEl.appendChild(mk('div', { class: 'dx-gq' + (q.kind === 'fu' ? ' fu' : '') }, [
      mk('div', { class: 'dx-gn', text: 'Pregunta ' + (main.indexOf(mq) + 1) + ' de ' + main.length + (exKey === 'ambos' ? (q.k.charAt(0) === 'c' ? ' · Colonoscopia' : ' · EDA') : '') + (q.kind === 'fu' ? ' · pregunta derivada' : '') }),
      mk('div', { class: 'dx-gt', text: q.q }),
      mk('div', { class: 'dx-gex', text: 'Ej.: ' + q.ex + (isSec ? ' · «normal» usa el texto normal' : '') }),
      inp, gInt, big,
      mk('div', { class: 'dx-gb' }, [
        mk('button', { type: 'button', class: 'btn sm ghost', text: '← Atrás', disabled: qi === 0 ? 'disabled' : null, onclick: function () { gGo(qi - 1); } }),
        isSec ? mk('button', { type: 'button', class: 'btn sm', text: 'Normal', title: 'Usa el texto normal de la sección (di «normal»)', onclick: function () { gSet(q, '', 'normal'); gNext(); } }) : null,
        mk('button', { type: 'button', class: 'btn sm ghost', text: 'No sé · omitir', title: 'Queda pendiente (di «siguiente» o «no sé»)', onclick: function () { ans[q.k] = { t: '', st: 'skip' }; gFollow(q); gGo(qi + 1); } }),
        mk('button', { type: 'button', class: 'btn sm ghost', text: 'Todo lo demás normal', title: 'Las secciones sin contestar quedan normales (di «todo normal»)', onclick: gAllNormal }),
        mk('button', { type: 'button', class: 'btn sm primary', text: 'Siguiente →', onclick: function () { gNext(); } })
      ])
    ]));
    nums();
    if (!listening && document.body.contains(gEl)) setTimeout(function () { try { inp.focus(); } catch (e) { } }, 0);
  }
  var gOpt = null;
  if (G) {
    var ck = function (label, title, on, fn) { var l = mk('label', { class: 'dx-voz', title: title }, [mk('input', { type: 'checkbox' }), mk('span', { text: label })]); l.firstChild.checked = on; l.firstChild.onchange = function () { fn(this.checked); }; return l; };
    gOpt = mk('div', { class: 'dx-gopt' }, [
      ck('Leer las preguntas en voz alta', 'La app lee cada pregunta con la voz del equipo (sin internet); mientras habla no escribe lo que oye', gLeer, function (v) { gLeer = v; lsSet(KLEER, v ? '1' : '0'); if (v) gAsk(); }),
      ck('Avanzar solo tras una pausa', 'Después de contestar una sección, pasa a la siguiente pregunta tras unos segundos de silencio', gAuto, function (v) { gAuto = v; lsSet(KAUTO, v ? '1' : '0'); }),
      mk('button', { type: 'button', class: 'btn sm ghost', text: 'Empezar de nuevo', onclick: function () { if (QS.some(gHas) && !window.confirm('¿Borrar las respuestas y empezar de nuevo?')) return; QS = G.questions(exKey); ans = {}; gSaved = null; gGo(0); } })
    ]);
  }
  var modeEl = G ? mk('div', { class: 'dx-modo', role: 'group', 'aria-label': 'Modo de dictado' }, [
    mk('button', { type: 'button', class: 'dx-mb', 'data-m': 'libre', text: 'Libre', title: 'Dictas el examen de corrido' }),
    mk('button', { type: 'button', class: 'dx-mb', 'data-m': 'dir', text: 'Dirigido', title: 'La app pregunta sección por sección para que no falte nada' }),
    mk('button', { type: 'button', class: 'dx-mb', 'data-m': 'proc', text: 'Procedimiento', title: 'Audífonos puestos: hablas durante el examen y el informe se arma solo en pantalla grande' })
  ]) : null;
  if (modeEl) Array.prototype.forEach.call(modeEl.children, function (b) { b.onclick = function () { setModo(b.getAttribute('data-m')); }; });
  // ---------- MODO PROCEDIMIENTO: audífonos puestos, se habla durante el examen y el informe se arma solo ----------
  // Usa el mismo intérprete del dictado libre. Agrega: pantalla grande legible a distancia, escucha continua (se reinicia
  // sola tras cada silencio), «pausa»/«sigue», palabra clave opcional («anota …») para no transcribir al equipo,
  // ubicación anatómica automática («llegamos a duodeno» → lo siguiente va a duodeno), confirmación en los audífonos
  // (tono y, opcional, voz breve) y «terminé»: resumen de pendientes, coherencia y lo que irá a la conclusión.
  var KPVOZ = 'endoinforme.v1.dxpvoz', KPKW = 'endoinforme.v1.dxpkw';
  var pHdr = {}, pLiveT = '', pSig = '', pVoz = lsGet(KPVOZ, IS_IOS ? '0' : '1') === '1', pKw = lsGet(KPKW, '0') === '1', pPaused = false, pCur = '', pSub = '', pHeard = null, pEnd = false, pLast = '', pLock = null, pFresh = {};
  var P_ANAT = [
    [/\b(laringe|hipofaringe|cuerdas vocales)\b/, 'laringe'], [/\b(esofago|union esofagogastrica|linea z|cardias)\b/, 'esofago'],
    [/\b(estomago|camara gastrica|antro|fondo gastrico|fondo|cuerpo gastrico|incisura|piloro|retrovision)\b/, 'estomago'],
    [/\b(duodeno|bulbo|segunda porcion|papila)\b/, 'duodeno'], [/\b(ileon|valvula ileocecal)\b/, 'ileon'],
    [/\b(ciego|ascendente|angulo hepatico|transverso|angulo esplenico|descendente|sigmoides|sigmoide|colon)\b/, 'colon'], [/\b(recto|canal anal|ano)\b/, 'recto']
  ];
  var P_SUB = /\b(ciego|colon ascendente|ascendente|angulo hepatico|colon transverso|transverso|angulo esplenico|colon descendente|descendente|sigmoides|sigmoide|antro|cuerpo gastrico|fondo gastrico|incisura|bulbo|segunda porcion)\b/;
  function pFold(t) { return (DM && DM.fold ? DM.fold(t) : String(t).toLowerCase()).replace(/[.,;:!¡?¿]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function pAnat(n) { for (var i = 0; i < P_ANAT.length; i++) { var m = n.match(P_ANAT[i][0]); if (m && SECD(P_ANAT[i][1]) && (SECD(P_ANAT[i][1]).exam === 'both' || exs.indexOf(SECD(P_ANAT[i][1]).exam) >= 0)) return P_ANAT[i][1]; } return ''; }
  function pIsFind(m) { return m.items.filter(function (it) { return /^(find|normal|frasco)$/.test(it.kind); }); }
  // la frase sin órgano va donde estás: se prueba con el órgano antepuesto y se usa solo si así cae ahí
  function pPlace(x) {
    var n = pFold(x), a = pAnat(n);
    if (a) { pCur = a; var sm = n.match(P_SUB); pSub = sm ? sm[1] : ''; return x; }
    if (!pCur) return x;
    var sub = pSub && pCur === 'colon' && !P_SUB.test(n) ? ' en ' + pSub : '';
    var m0, m1, m2, y = secTitle(pCur) + ': ' + x, ys = x.replace(/[.\s]+$/, '') + sub;
    try { m0 = parse(x); m1 = parse(y); m2 = sub ? parse(ys) : null; } catch (e) { return x; }
    var f0 = pIsFind(m0), f1 = pIsFind(m1), f2 = m2 ? pIsFind(m2) : [];
    if (m0.items.some(function (it) { return it.kind === 'act' || it.kind === 'sydney' || it.kind === 'nobx'; })) return x;
    // en colon con segmento: el hallazgo lleva el segmento donde estás («pólipo…» → «pólipo… en transverso»)
    if (f2.length && f2.every(function (it) { return it.sec === pCur && it.kind !== 'normal'; })) return ys;
    if (f0.length && f0.every(function (it) { return it.sec === pCur; })) return x;
    if (f1.length && f1.some(function (it) { return it.sec === pCur; })) return y;
    return x;
  }
  var P_NAV = /^(?:(?:ya )?(?:llegamos|llego|llegando|entramos|entrando|pasamos|pasando|vamos|estamos|ahora|ingresamos|ingresando|avanzamos|avanzando|retiramos|retirando|seguimos|bajamos|subimos)(?: (?:a|al|en|hacia|por|con))?(?: (?:el|la|los))? )(.+)$/;
  function pCmd(n) {
    if (/^(pausa|pausar|pausa dictado|espera|para de escribir)$/.test(n)) return 'pause';
    if (/^(sigue|seguir|continua|continuar|reanuda|reanudar|sigue dictando|sigue escribiendo)$/.test(n)) return 'resume';
    if (/^(termine|terminamos|fin del examen|fin del procedimiento|listo el examen|eso es todo|listo|terminar)$/.test(n)) return 'end';
    if (/^(aplicar|aplica|aplicalo|aplicar al informe|pasalo al informe)$/.test(n)) return 'apply';
    if (/^(que falta|que me falta|falta algo)$/.test(n)) return 'missing';
    if (/^(donde estoy|en que voy)$/.test(n)) return 'where';
    return '';
  }
  // cada frase final del reconocedor pasa por aquí una sola vez: devuelve el texto a escribir o null
  function pFinal(x) {
    var n = pFold(x), kw = n.match(/^(?:anota|anotar|anote|registra|registrar|informe|nota)\b\s*(.*)$/), c;
    if (kw) { x = x.replace(/^\s*\S+\s*[,:]?\s*/, ''); n = kw[1]; }
    c = pCmd(n);
    if (c) { pDo(c); return null; }
    if (pPaused) { pNote('En pausa: no escribí «' + x + '»'); return null; }
    if (pKw && !kw) { pNote('Sin «anota»: no lo escribí'); return null; }
    if (!n) return null;
    // datos del encabezado dichos en cualquier momento: indicación, médico que solicita, premedicación
    var h = n.match(/^(?:la )?(?:indicacion|motivo del examen|motivo)(?: del examen| es| de| por)?\s+(.+)$/);
    if (h) { pHdr.ind = x.replace(/^\s*(la\s+)?(indicaci[oó]n|motivo)(\s+del examen|\s+es|\s+de|\s+por)?\s*[,:]?\s*/i, ''); pOk('Indicación anotada'); return null; }
    h = n.match(/^(?:medico solicitante|lo solicita|la solicita|solicita|solicitado por|derivado por|derivada por|deriva)(?: el| la)?\s+(.+)$/);
    if (h) { pHdr.der = x.replace(/^\s*(m[eé]dico solicitante|lo solicita|la solicita|solicita|solicitad[oa] por|derivad[oa] por|deriva)\s*(el|la)?\s*[,:]?\s*/i, ''); pOk('Médico solicitante anotado'); return null; }
    if (/^(premedicacion|sedacion|se seda|sedado|sedada|midazolam|fentanilo|fentanil|propofol|lidocaina|xilocaina|sin sedacion)\b/.test(n)) { pHdr.pre = x.replace(/^\s*(premedicaci[oó]n|sedaci[oó]n)\s*(con|de|es)?\s*[,:]?\s*/i, '') || x; pOk('Premedicación anotada'); return null; }
    var nav = n.match(P_NAV), na = nav && pAnat(nav[1]);
    if (na && nav[1].split(' ').length <= 4) {
      pCur = na; var sm = nav[1].match(P_SUB); pSub = sm ? sm[1] : '';
      if (DM) DM.cue('cmd'); pNote('Ahora en ' + secTitle(na) + (pSub ? ' · ' + pSub : '')); pDraw();
      return /^(ciego|ileon)/.test(nav[1].replace(/^(el|la) /, '')) && na !== 'estomago' ? 'Se llega a ' + nav[1].replace(/^(el|la) /, '') : null;
    }
    if (DM && DM.parseReplace && DM.parseReplace(x)) return x;
    if (/^(ayuda|que puedo decir)$/.test(n)) return x;
    return pPlace(x);
  }
  function pOk(t) { if (DM) DM.cue('cmd'); pNote(t); pSig = ''; pDraw(); pSay(t.replace(/ anotad[oa]$/, '') + ' anotada'); }
  function pHdrApply() {
    if (!G) return 0; var st = UI.state(), n = 0;
    exs.forEach(function (ex) { ['ind', 'der', 'pre'].forEach(function (k) { if (pHdr[k] && G.hdrApply(st, ex === 'eda' ? 'eda' : 'colono', k, { t: pHdr[k], st: 'ok' })) n++; }); });
    return n;
  }
  function pSay(t) {
    if (!pVoz || !t) return;
    talking = true;
    if (!speak(t, function () { setTimeout(function () { talking = false; }, 400); })) talking = false;
  }
  function pDo(c) {
    if (c === 'pause') { pPaused = true; if (DM) DM.cue('off'); pSay('En pausa'); }
    else if (c === 'resume') { pPaused = false; if (pEnd) pEnd = false; if (DM) DM.cue('on'); pSay('Sigo'); }
    else if (c === 'end') { pEnd = true; if (DM) DM.cue('cmd'); setTimeout(function () { refresh(); pSay(pSumSay()); }, 120); }
    else if (c === 'apply') { setTimeout(function () { refresh(); if (!applyB.disabled) doApply(); else pSay('No hay nada para aplicar'); }, 150); }
    else if (c === 'missing') { setTimeout(function () { refresh(); var f = pMissing(); pSay(f.length ? 'Falta ' + joinY(f.slice(0, 4)) : 'No falta nada'); }, 120); }
    else if (c === 'where') pSay(pCur ? 'Estás en ' + secTitle(pCur) + (pSub ? ', ' + pSub : '') : 'Aún no nombras un órgano');
    pDraw();
  }
  function pMissing() { return copilot(model, choice).filter(function (x) { return x.lvl === 'falta'; }).map(function (x) { return x.say || x.text; }); }
  function pConcl() {
    var seen = {}, out = [];
    model.items.forEach(function (it) { var c = choice[it.key] || {}; if (it.kind !== 'find' || (c.on != null ? !c.on : !defOn(it))) return; var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r, l = r && r.label; if (l && !seen[l]) { seen[l] = 1; out.push(l); } });
    return out;
  }
  function pSumSay() {
    var f = pMissing(), w = G ? G.coherence(model) : [];
    return 'Examen terminado. ' + (f.length ? 'Falta ' + joinY(f.slice(0, 3)) + '. ' : 'No falta nada. ') + (w.length ? 'Revisa ' + w.length + (w.length === 1 ? ' aviso. ' : ' avisos. ') : '') + 'Di aplicar para pasarlo al informe, o sigue para seguir dictando.';
  }
  var pEl = mk('div', { class: 'dx-pr', 'aria-live': 'polite' });
  var pNoteT = null;
  function pNote(t) { pLast = t; var e = pEl.querySelector('.dx-prn'); if (e) e.textContent = t; clearTimeout(pNoteT); pNoteT = setTimeout(function () { pLast = ''; var e2 = pEl.querySelector('.dx-prn'); if (e2) e2.textContent = ''; }, 4000); }
  function pLive(t) { pLiveT = t || ''; var e = pEl.querySelector('.dx-prl'); if (e) { e.textContent = t || ''; e.classList.toggle('dim', !!(pPaused || (pKw && t && !/^(anota|anotar|anote|registra|registrar|informe|nota)\b/.test(pFold(t))))); } }
  function pRows() {
    var seen = function (id) { return pCur === id || model.items.some(function (it) { return it.sec === id; }); };
    var dat = exs.map(function (ex) { return ex === 'eda' ? 'eda_datos' : 'col_datos'; }).filter(function (id) { return SEC_ORDER.indexOf(id) < 0 && SECD(id) && (seen(id) || JSON.stringify(pHdr) !== '{}'); });
    return dat.concat(SEC_ORDER.filter(function (id) { var s = SECD(id); return s && (s.exam === 'both' || exs.indexOf(s.exam) >= 0) && !/^(alta|recmed)$/.test(id) && (!/^(laringe|piloro)$/.test(id) || seen(id)) && (!/_proc$|_datos$/.test(id) || seen(id) || (/_datos$/.test(id) && JSON.stringify(pHdr) !== '{}')); }));
  }
  function pLine(it) {
    var c = choice[it.key] || {}, r = (it.kind === 'find' || it.kind === 'act') ? (c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r) : null;
    if (r) return { t: r.text || r.label, k: it.kind === 'act' ? 'act' : 'find' };
    if (it.kind === 'normal') return { t: 'Normal', k: 'nrm' };
    if (it.kind === 'frasco') return { t: 'Biopsias' + (it.sitio ? ' de ' + it.sitio : '') + (it.n ? ' · ' + it.n + (it.n === 1 ? ' muestra' : ' muestras') : ''), k: 'bx' };
    if (it.kind === 'sydney') return { t: it.label, k: 'bx' };
    if (it.kind === 'nobx') return { t: 'Sin biopsias', k: 'nrm' };
    if (it.kind === 'neg') return { t: it.label + (it.info ? '' : ' (negado)'), k: 'neg' };
    if (it.kind === 'bad') return { t: 'No entendí: «' + it.src.trim() + '»', k: 'bad' };
    return null;
  }
  // lo que se registra se confirma en los audífonos (tono; voz breve si está activada)
  function pConfirm(news) {
    if (!news.length || !listening) return;
    var bad = news.filter(function (it) { return it.kind === 'bad'; }), ok = news.filter(function (it) { return it.kind !== 'bad'; });
    if (DM) DM.cue(ok.length ? 'cmd' : 'err');
    var say = ok.slice(0, 3).map(function (it) {
      if (it.kind === 'frasco' || it.kind === 'sydney') return 'biopsia anotada';
      if (it.kind === 'normal') return secTitle(it.sec) + ' normal';
      if (it.kind === 'nobx') return 'sin biopsias';
      var l = pLine(it); return l ? (it.kind === 'act' ? l.t.replace(/\s*\(.*\)$/, '') : (it.r && it.r.label || l.t)) + (it.sec && it.kind === 'find' ? ', ' + secTitle(it.sec) : '') : '';
    }).filter(Boolean);
    if (bad.length && !ok.length) say.push('no entendí, repítelo');
    pSay(say.join('. '));
  }
  function pDraw() {
    if (modo !== 'proc') return;
    var vis = model.items.filter(function (it) { return it.kind !== 'cmd' && !it.ghost; });
    var news = [];
    if (pHeard) vis.forEach(function (it) { if (!pHeard[it.key]) { news.push(it); pFresh[it.key] = Date.now(); } });
    pHeard = {}; vis.forEach(function (it) { pHeard[it.key] = 1; });
    // solo se redibuja si cambió algo (el texto interino no rehace la pantalla)
    var sig = [listening, pPaused, pKw, pEnd, pCur, pSub, pVoz, applyB.disabled, JSON.stringify(pHdr)].join('|') + '#' + vis.map(function (it) { var l = pLine(it); return it.key + ':' + (l ? l.t : ''); }).join('~');
    if (sig === pSig && !news.length) { pLive(pLiveT); return; }
    pSig = sig;
    var lastNew = news.filter(function (it) { return it.sec; }).slice(-1)[0];
    if (lastNew && lastNew.sec !== pCur && !/_datos$|_proc$/.test(lastNew.sec)) { pCur = lastNew.sec; pSub = ''; }
    pEl.innerHTML = '';
    var st = pEnd ? ['end', '✓ Examen terminado'] : !listening ? ['off', 'Micrófono apagado'] : pPaused ? ['pause', '⏸ En pausa · di «sigue»'] : pKw ? ['kw', '● Escuchando · di «anota…» para registrar'] : ['on', '● Escuchando · habla con normalidad'];
    var micP = mk('button', { type: 'button', class: 'dx-prmic' + (listening ? ' on' : ''), 'aria-label': listening ? 'Apagar micrófono' : 'Encender micrófono', html: MIC, onclick: function () { micB.click(); } });
    pEl.appendChild(mk('div', { class: 'dx-prh' }, [micP,
      mk('div', { class: 'dx-prs ' + st[0] }, [mk('b', { text: st[1] }), mk('span', { class: 'dx-prt', text: timeEl.textContent.replace(/^●\s*/, '') })]),
      mk('div', { class: 'dx-prc' + (pCur ? '' : ' none') }, [mk('small', { text: 'Ahora en' }), mk('b', { text: pCur ? secTitle(pCur) + (pSub ? ' · ' + pSub : '') : '—' })])]));
    pEl.appendChild(mk('div', { class: 'dx-prl' })); pLive(pLiveT);
    pEl.appendChild(mk('div', { class: 'dx-prn', text: pLast }));
    if (pEnd) {
      var f = pMissing(), w = G ? G.coherence(model) : [], cc = pConcl();
      pEl.appendChild(mk('div', { class: 'dx-prsum' }, [
        mk('h3', { text: 'Antes de aplicar' }),
        f.length ? mk('div', { class: 'dx-prf' }, [mk('b', { text: 'Falta' }), mk('ul', {}, f.map(function (t) { return mk('li', { text: t }); }))]) : mk('div', { class: 'dx-prok', text: '✓ No falta nada de lo básico' }),
        w.length ? mk('div', { class: 'dx-prw' }, [mk('b', { text: 'Revisa' }), mk('ul', {}, w.map(function (t) { return mk('li', { text: t }); }))]) : null,
        mk('div', { class: 'dx-prcc' }, [mk('b', { text: 'La conclusión se armará con' }), cc.length ? mk('ol', {}, cc.map(function (t) { return mk('li', { text: t }); })) : mk('p', { text: 'Examen sin hallazgos: conclusión normal' })]),
        mk('div', { class: 'dx-prb' }, [mk('button', { type: 'button', class: 'btn', text: 'Seguir dictando', onclick: function () { pDo('resume'); } }), mk('button', { type: 'button', class: 'btn primary', text: '✓ Aplicar al informe', disabled: applyB.disabled ? 'disabled' : null, onclick: function () { doApply(); } })])
      ]));
    } else {
      var sheet = mk('div', { class: 'dx-prsh' }), now = Date.now();
      pRows().forEach(function (id) {
        var its = vis.filter(function (it) { return (it.sec || '') === id || (!it.sec && /_datos$/.test(id) && (it.kind === 'act' || it.kind === 'nobx')); });
        var hl = /_datos$/.test(id) ? [['ind', 'Indicación'], ['der', 'Solicita'], ['pre', 'Premedicación']].filter(function (k) { return pHdr[k[0]]; }).map(function (k) { return mk('li', { class: 'k-act', text: k[1] + ': ' + pHdr[k[0]] }); }) : [];
        var lines = hl.concat(its.map(function (it) { var l = pLine(it); return l ? mk('li', { class: 'k-' + l.k + (pFresh[it.key] && now - pFresh[it.key] < 2500 ? ' fresh' : ''), text: l.t }) : null; })).filter(Boolean);
        sheet.appendChild(mk('section', { class: 'dx-prr' + (id === pCur ? ' cur' : '') + (lines.length ? ' has' : '') }, [mk('h4', { text: secTitle(id) }), lines.length ? mk('ul', {}, lines) : mk('p', { class: 'dx-pre', text: id === pCur ? 'Te escucho…' : '—' })]));
      });
      pEl.appendChild(sheet);
    }
    var ck2 = function (label, title, on, fn) { var l = mk('label', { class: 'dx-voz', title: title }, [mk('input', { type: 'checkbox' }), mk('span', { text: label })]); l.firstChild.checked = on; l.firstChild.onchange = function () { fn(this.checked); }; return l; };
    pEl.appendChild(mk('div', { class: 'dx-prft' }, [
      ck2('Confirmar con voz en los audífonos', 'Dice brevemente lo que anotó («erosiones gástricas, estómago»). Con parlantes del Mac, mientras habla no escribe lo que oye', pVoz, function (v) { pVoz = v; lsSet(KPVOZ, v ? '1' : '0'); }),
      ck2('Solo lo que empiece con «anota»', 'Para que no se escriba la conversación del equipo: «anota erosiones en antro»', pKw, function (v) { pKw = v; lsSet(KPKW, v ? '1' : '0'); pDraw(); }),
      mk('button', { type: 'button', class: 'btn sm', text: pPaused ? '▶ Sigue' : '⏸ Pausa', onclick: function () { pDo(pPaused ? 'resume' : 'pause'); } }),
      mk('button', { type: 'button', class: 'btn sm', text: '✓ Terminé', onclick: function () { pDo('end'); } }),
      mk('span', { class: 'dx-prhint', text: 'Di «pausa», «sigue», «qué falta», «terminé», «aplicar» · «llegamos a duodeno» cambia de órgano' })
    ]));
    // la hoja se rehace desde arriba en cada cambio: se deja al tiro en el órgano actual y en lo recién anotado. Va después
    // de poner el pie, que le quita alto a la hoja (si no, en el teléfono el pie tapaba la última línea)
    var cur = pEl.querySelector('.dx-prr.cur'), nue = pEl.querySelectorAll('.dx-prr.cur li'); if (cur) try { cur.scrollIntoView({ block: 'nearest' }); if (nue.length) nue[nue.length - 1].scrollIntoView({ block: 'nearest' }); } catch (e) { }
    if (news.length) pConfirm(news);
  }
  function pWake(on) {
    try {
      if (on && !pLock && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { pLock = l; }, function () { });
      if (!on && pLock) { pLock.release(); pLock = null; }
    } catch (e) { }
  }
  function setModo(m, first) {
    if (!G || (m === modo && !first)) return;
    var was = modo;
    if (!first) { if (m === 'dir') freeText = ta.value; else { clearTimeout(autoT); try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { } talking = false; } }
    modo = m; lsSet(KMODO, m);
    Array.prototype.forEach.call(modeEl.children, function (b) { var on = b.getAttribute('data-m') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    box.classList.toggle('dx-dir', m === 'dir'); box.classList.toggle('dx-proc', m === 'proc');
    if (m === 'dir') { gDraw(); regen(); if (!first) gAsk(); }
    else if (!first && was === 'dir') { ta.value = freeText; refreshSoon(true); }
    if (m === 'proc') { pHeard = null; pSig = ''; pEnd = false; pPaused = false; pDraw(); pWake(true); } else pWake(false);
    // lo que ya se dictó en el otro modo no debe volver a escribirse: el reconocedor parte de cero (y lo que se repita a propósito en este modo sí se escribe)
    recentFin = [];
    if (!first && rec) { rec._cut = true; try { rec.abort(); } catch (e) { } }
  }
  var left = mk('div', { class: 'dx-l' }, [mk('div', { class: 'dx-mw' }, [micB, micL, mk('div', { class: 'dx-meta' }, [meterEl, timeEl, tonoB]), lowEl]), resumeEl, motEl, gEl, gOpt, ta, interimEl, help]);
  var right = mk('div', { class: 'dx-r' }, [mapEl, path, cards, copEl]);
  var head = mk('div', { class: 'dx-h' }, [mk('span', { class: 'dx-ic', html: MIC_S }), mk('b', { text: 'Dictar examen' }), mk('span', { class: 'dx-ex', text: exs.map(function (x) { return x === 'eda' ? 'EDA' : 'Colonoscopia'; }).join(' + ') }), modeEl,
    mk('button', { type: 'button', class: 'btn ghost sm dx-hq', 'aria-label': 'Qué puedo decir', title: 'Qué puedo decir (o di «ayuda»)', text: '?', onclick: function () { if (help.open) help.open = false; else openHelp(); } }),
    mk('button', { type: 'button', class: 'btn ghost sm dx-x', 'aria-label': 'Cerrar', text: '✕', onclick: function () { close(); } })]);
  var foot = mk('div', { class: 'dx-f' }, [mk('span', { class: 'dx-priv', html: LOCK }, [privEl, motB]), sum, mk('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: function () { close(); } }), applyB]);
  var box = mk('div', { class: 'dx-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Dictar examen completo' }, [head, mk('div', { class: 'dx-b' }, [left, right, pEl]), foot]);
  var ov = mk('div', { class: 'ov dx-ov' }, [box]);
  ov.onclick = function (e) { if (e.target === ov) close(); };
  if (modeEl) setModo(modo, true);

  // el dictado por voz está apagado por defecto (aviso de privacidad): se activa aquí la primera vez
  function needConsent() { return motor === 'nav' && SR && UI.dictado && UI.dictado.isOn && !UI.dictado.isOn(); }
  if (needConsent()) {
    consent = mk('div', { class: 'dx-cons', role: 'note' }, [mk('span', { html: LOCK + ' <b>Activar dictado por voz.</b> ' + WARN }),
      mk('button', { type: 'button', class: 'btn primary sm', text: 'Activar y dictar', onclick: function () { UI.dictado.setOn(true); consent.remove(); consent = null; startRec(); } })]);
    left.insertBefore(consent, left.firstChild.nextSibling);
  }
  if (!SR && !(VL && VL.supported())) micB.disabled = true;

  // ---------- voz ----------
  var t0 = 0, tick = null;
  function fmtT(ms) { var s = Math.floor(ms / 1000); return (s / 60 | 0) + ':' + ('0' + s % 60).slice(-2); }
  function setListening(on) {
    if (on !== listening) {
      if (DM) DM.cue(on ? 'on' : 'off');
      clearInterval(tick); tick = null;
      if (on) { t0 = Date.now(); timeEl.textContent = '● 0:00'; tick = setInterval(function () { if (!document.body.contains(ov)) { clearInterval(tick); return; } timeEl.textContent = '● ' + fmtT(Date.now() - t0); var pt = pEl.querySelector('.dx-prt'); if (pt) pt.textContent = fmtT(Date.now() - t0); }, 500); }
      else { timeEl.textContent = t0 ? fmtT(Date.now() - t0) : ''; lowEl.textContent = ''; }
    }
    listening = on; micB.classList.toggle('on', on); micB.setAttribute('aria-pressed', on ? 'true' : 'false'); micL.textContent = on ? 'Escuchando… (toca para pausar)' : (SR ? 'Toca para dictar' : micL.textContent); ov.classList.toggle('dx-live', on); if (modo === 'proc') pDraw(); }
  // ---------- voz local (Whisper en este equipo) ----------
  var localOn = false;
  function addLine(t) {
    var v = ta.value.replace(/\s+$/, '');
    ta.value = v + (v ? (/[.\n]$/.test(v) ? '\n' : '.\n') : '') + t;
    ta.scrollTop = ta.scrollHeight; refreshSoon(true);
  }
  // voz local (Whisper): cada frase pasa por el mismo camino que la voz del navegador (modo dirigido, procedimiento,
  // macros), sin repetir, y sin escribir el eco de lo que la app acaba de decir en voz alta (Whisper transcribe con
  // un poco de atraso, cuando la app ya terminó de hablar).
  function localText(t) {
    t = String(t || '').trim(); if (!t) return;
    if (isEcho(t)) return;
    var nw = freshFinals({ _fin: [], _ix: 0, _lastRaw: '' }, [t], [t], [true]); if (!nw.length) return;
    t = nw[0];
    if (talking) { bargeIn(); talking = false; }
    if (modo === 'dir') { gFinal(t); return; }
    var mc = DM && DM.macros && DM.macros.find(t); t = mc ? mc.t : DM && DM.dict ? DM.dict.apply(t) : t;
    if (modo === 'proc') { var y = pFinal(t); if (y == null || y === '') { pLive(''); return; } t = y; }
    addLine(t);
  }
  function startLocal() {
    if (localOn) return;
    if (!VL.supported()) { RP.toast(VL.why(), 5000); return; }
    localOn = true; userStop = false; setListening(true); micL.textContent = 'Preparando la voz local…';
    VL.load(function (p) {
      if (p && p.status === 'progress' && p.total > 1e6) micL.textContent = 'Descargando el modelo de voz (solo la primera vez): ' + Math.round(100 * p.loaded / p.total) + ' %';
      else if (p && p.status === 'ready') micL.textContent = 'Cargando el modelo…';
    }).then(function () {
      if (!localOn) return;
      return VL.start({
        onText: function (t) { localText(t); },
        onState: function (s) { micB.classList.toggle('hear', !!s.speaking); interimEl.textContent = s.queue ? 'Transcribiendo en este equipo…' : ''; },
        onError: function (er) { console.error('voz local', er); RP.toast('Voz local: no se pudo transcribir un trozo', 4000); }
      }).then(function () { if (localOn) micL.textContent = 'Escuchando (voz local)… toca para pausar'; else VL.stop(); });
    }).catch(function (er) {
      console.error('voz local', er); localOn = false; setListening(false);
      var msg = String(er && er.message || er || '');
      if (/Permission|NotAllowed/i.test(String(er && er.name || er))) RP.toast('Micrófono bloqueado: permite el acceso en el navegador', 6000);
      // en la app de escritorio el programa explica qué falló (descarga, modelo, micrófono): se muestra tal cual
      else if (VL.native && msg) RP.toast('No se pudo iniciar la voz local: ' + msg + (/descargar|curl|huella|verificado/i.test(msg) ? ' En Ajustes › Informe puedes bajarlo con el navegador y tocar «Ya los bajé».' : ''), 15000);
      else RP.toast('No se pudo iniciar la voz local' + (navigator.onLine === false ? ' (la primera vez necesita internet para descargar el modelo)' : ''), 6000);
    });
  }
  var quick = 0, recentFin = [];
  // Micrófono tomado ANTES de arrancar el reconocedor y mantenido abierto mientras se dicta. Sin esto, Chrome pedía el
  // permiso desde dentro de SpeechRecognition y, al dar «Permitir», el reconocedor se cerraba solo; y en un archivo
  // abierto desde el disco (file://) el permiso es de una sola vez y se pierde al soltar el micrófono, así que cada
  // reinicio tras una pausa volvía a preguntar. Con el micrófono abierto, el permiso se pide una vez y dura toda la sesión.
  var mic = null, micPend = false;
  var stopMeter = null;
  // Pasarle al reconocedor la pista del micrófono abierto (rec.start(pista), Chrome 133+) le entrega audio ya procesado por
  // WebRTC (supresión de ruido, control de ganancia), que puede borrar detalles que el reconocedor usa para distinguir sílabas.
  // Por defecto NO se hace: Chrome abre el micrófono por su cuenta para reconocer (como en la versión que funcionaba bien).
  // Solo se usa si alguien lo activa a propósito: localStorage 'endoinforme.v1.dxpista' = '1'.
  var trkBad = (function () { try { return localStorage.getItem('endoinforme.v1.dxpista') !== '1'; } catch (e) { return true; } })();
  function releaseMic() { if (stopMeter) { stopMeter(); stopMeter = null; } if (mic) { try { mic.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } } mic = null; }
  function startMeter() { if (!DM || !mic || stopMeter) return; stopMeter = DM.meter(mic, meterEl, function (low) { lowEl.textContent = low === 'clip' ? 'El audio llega saturado: aleja un poco el micrófono o baja su volumen' : low ? 'Te escucho muy bajo: acércate al micrófono o súbele el volumen' : ''; }); }
  function needMic() { return !mic && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function grabMic(lang) {
    if (micPend) return; micPend = true; setListening(true); micL.textContent = 'Permite el micrófono en el aviso de Chrome…';
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { // solo para mantener el permiso y el medidor de nivel
      micPend = false; mic = s; startMeter();
      try { s.getTracks().forEach(function (t) { t.onended = function () { if (mic === s) mic = null; }; }); } catch (e) { }
      if (!document.body.contains(ov) || userStop) { releaseMic(); setListening(false); return; }
      startRec(lang);
    }, function (er) {
      micPend = false; setListening(false);
      var n = String(er && er.name || er);
      RP.toast(/NotAllowed|Permission|Security/i.test(n) ? 'Micrófono bloqueado: toca el candado junto a la dirección, permite el micrófono y vuelve a tocar el botón' : /NotFound|Overconstrained/i.test(n) ? 'No se encontró un micrófono conectado' : /NotReadable|Abort/i.test(n) ? 'El micrófono está ocupado por otra aplicación' : 'No se pudo abrir el micrófono', 7000);
    });
  }
  // Frases finales nuevas de un evento del reconocedor, sin repetir. Chrome entrega la lista completa y agrega al final;
  // Safari (Mac/iPhone) vuelve a mandar las frases ya entregadas, y a veces reinicia la lista; Android acumula todo lo
  // dicho en cada frase. Se guarda lo ya escrito en esta sesión del reconocedor y lo reciente (por si se reinicia).
  // Pero al contestar preguntas uno SÍ repite: «normal», «normal», «siguiente», «siguiente», «no», «no». En Dirigido y
  // Procedimiento, una frase corta igual a otra reciente vale si se oyó de nuevo (oida[k]: ese resultado pasó antes por
  // provisorio) o si pasó más de un segundo. txt: el texto a escribir de cada final (sin lo ya anotado como provisorio).
  function freshFinals(me, rf, txt, oida) {
    var f = function (x) { return pFold(x); }, reset = false;
    if (!me._fin) { me._fin = []; me._ix = 0; me._lastRaw = ''; }
    if (rf.length < me._ix || (me._ix && rf[me._ix - 1] !== me._lastRaw)) { me._ix = 0; reset = true; } // la lista se reinició
    var ix0 = me._ix, cand = (txt || rf).slice(ix0); me._ix = rf.length; me._lastRaw = rf.length ? rf[rf.length - 1] : '';
    var out = [], now = Date.now();
    recentFin = recentFin.filter(function (o) { return now - o.at < 30000; });
    cand.forEach(function (x, k) {
      var n = f(x); if (!n) return;
      var same = recentFin.filter(function (o) { return o.n === n; }).pop();
      if (same && !(modo !== 'libre' && n.split(' ').length <= 3 && ((oida && oida[ix0 + k]) || (!reset && now - same.at > 1200)))) return; // ya escrita (repetición del reconocedor)
      // acumulada (Android): empieza con las últimas frases ya escritas → solo lo nuevo. Fuera de Android solo si lo repetido
      // es largo, y nunca por un «no» suelto («no» … «no se tomaron biopsias» no puede quedar «se tomaron biopsias»)
      for (var j = 0; !same && j < recentFin.length; j++) {
        var all = recentFin.slice(j).map(function (o) { return o.n; }).join(' ');
        if (IS_AND ? /^(no|si|sin)$/.test(all) : all.split(' ').length < 3) continue;
        if (n.indexOf(all + ' ') === 0) { x = x.split(/\s+/).slice(all.split(' ').length).join(' '); n = f(x); break; }
      }
      if (!n) return;
      recentFin.push({ n: n, at: now }); out.push(x);
    });
    return out;
  }
  // Lo que falta escribir de un resultado del que ya se anotó una parte cuando aún era provisorio (ver stall en startRec)
  function restOf(me, i, t) {
    var p = me._pro[i]; if (!p || !t) return t;
    var W = t.split(/\s+/), w = W.map(pFold), pw = p.split(' '), hit = pw.filter(function (y) { return w.indexOf(y) >= 0; }).length;
    if (hit / pw.length < 0.6 && !(w.length < pw.length && w.every(function (y) { return pw.indexOf(y) >= 0; }))) { delete me._pro[i]; return t; } // es otra frase
    var cut = pw.length, last = pw[pw.length - 1];
    for (var d = 0; d <= 2; d++) { if (w[cut - 1 + d] === last) { cut += d; break; } if (w[cut - 1 - d] === last) { cut -= d; break; } }
    return W.slice(cut).join(' ');
  }
  function startRec(lang) {
    if (motor === 'local' && VL) { startLocal(); return; }
    if (!SR || rec) return;
    if (needConsent()) { if (consent) consent.classList.add('flash'); return; }
    if (motor === 'dev' && (!devSt || devSt.status !== 'available')) { RP.toast('La voz de Chrome en el equipo aún no está lista: elige otra voz o instálala con su botón', 6000); return; }
    userStop = false;
    if (needMic()) { grabMic(lang); return; }
    try { rec = new SR(); } catch (e) { RP.toast('Dictado no disponible en este navegador'); return; }
    rec.lang = lang || (motor === 'dev' ? devSt.lang : 'es-CL'); rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 4;
    if (DM) DM.configure(rec, { local: motor === 'dev' });
    userStop = false; base = ta.value.replace(/\s+$/, ''); finals = []; interim = '';
    var me = rec, retried = false; me._t0 = Date.now(); me._got = false;
    me._pro = {}; me._int = {}; me._pend = null;
    // Dirigido y Procedimiento actúan con la frase FINAL. En iPhone/Safari el final puede no llegar en las pausas (la frase
    // queda «provisoria»: en Libre se ve igual, pero aquí no se anotaba nada). Si lo provisorio deja de cambiar un momento,
    // o la escucha se corta, se toma como dicho; cuando llega el final, solo se agrega lo que falte.
    var stall = function () {
      clearTimeout(me._st); var P = me._pend; me._pend = null;
      if (!P || me._cut || modo === 'libre' || !document.body.contains(ov)) return;
      var ks = Object.keys(P.raw); ks.forEach(function (k, j) { me._pro[k] = pFold(j ? P.raw[k] : ks.map(function (q) { return P.raw[q]; }).join(' ')); });
      var n = pFold(P.t); if (!n) return;
      recentFin.push({ n: n, at: Date.now() }); interim = ''; got([P.t]);
    };
    rec.onresult = function (e) {
      if (me._cut) return;
      me._got = true; quick = 0;
      interim = '';
      var rf = [], txt = [], oida = [], raw = {}, hayInt = false;
      for (var i = 0; i < e.results.length; i++) {
        var r = e.results[i], t = (r.isFinal && DM && DM.pickAlt && !(UI.dxLex && UI.dxLex.capaOff('alt')) ? DM.pickAlt(r) : (r[0] && r[0].transcript || '')).trim(); if (!t) continue;
        var q = modo === 'libre' ? t : restOf(me, i, t);
        if (r.isFinal) { rf.push(t); txt.push(q); oida.push(!!me._int[i]); }
        else { me._int[i] = 1; raw[i] = t; hayInt = true; if (q) interim += (interim ? ' ' : '') + q; }
      }
      // solo las frases finales NUEVAS, una vez cada una (Safari/Mac y Android repiten las anteriores o las acumulan)
      var nw = freshFinals(me, rf, txt, oida);
      if (nw.length) me._int = {};
      if (modo !== 'libre') {
        if (!hayInt || !interim) { me._pend = null; clearTimeout(me._st); }
        else if (!me._pend || me._pend.t !== interim) { me._pend = { t: interim, raw: raw }; clearTimeout(me._st); me._st = setTimeout(stall, IS_WK ? 1600 : 3500); }
      }
      got(nw);
    };
    var got = function (nw) {
      // modo dirigido: cada frase nueva va a la pregunta en pantalla (o es un comando); lo que se oye mientras la app habla se descarta
      if (modo === 'dir') {
        var shown = interim; interim = '';
        nw = nw.filter(function (x) { return !(talking ? isEcho(x) : isEcho(x, 2500, 0.8)); }); // su propia voz también llega justo después de terminar de hablar
        if (talking) {
          if (!nw.length) { gInt.textContent = ''; return; }
          bargeIn(); talking = false;
        }
        gInt.textContent = shown; micB.classList.add('hear'); clearTimeout(micB._t); micB._t = setTimeout(function () { micB.classList.remove('hear'); }, 260);
        if (shown) clearTimeout(autoT);
        nw.forEach(function (x) { gInt.textContent = ''; gFinal(x); });
        return;
      }
      // palabras mal oídas que ya corregiste dos veces y macros («macro gastritis»)
      nw = nw.map(function (x) { var mc = DM && DM.macros && DM.macros.find(x); return mc ? mc.t : DM && DM.dict ? DM.dict.apply(x) : x; });
      if (!me._acc) me._acc = [];
      // modo procedimiento: cada frase nueva pasa una vez por pFinal (comandos, pausa, «anota», órgano actual)
      if (modo === 'proc') {
        nw.forEach(function (x) {
          if (talking ? isEcho(x) : isEcho(x, 2500, 0.8)) return;
          if (talking) { bargeIn(); talking = false; }
          var y = pFinal(x); if (y != null && y !== '') me._acc.push(y);
        });
        if (talking || pPaused) interim = '';
        pLive(interim);
      } else me._acc = me._acc.concat(nw);
      finals = me._acc;
      // cada pausa larga del reconocedor = fin de frase
      ta.value = base + (base && finals.length ? (/[.\n]$/.test(base) ? '\n' : '.\n') : '') + finals.join('.\n');
      // «cambia 6 por 8» / «corrige sigmoide por sigmoides» dicho como frase sola: edita lo ya dictado y no queda escrito.
      // El reconocedor se reinicia para que lo editado no vuelva a escribirse encima
      var lf = finals.length ? finals[finals.length - 1] : '', rp = lf && DM && DM.parseReplace(lf);
      if (rp) {
        me._cut = true;
        var prev = base + (base && finals.length > 1 ? (/[.\n]$/.test(base) ? '\n' : '.\n') : '') + finals.slice(0, -1).join('.\n');
        var nx = DM.replaceLast(prev, rp.from, rp.to, rp.raw);
        ta.value = nx != null ? nx : prev; interim = ''; interimEl.textContent = '';
        if (nx != null) { DM.cue('cmd'); var lr = DM.dict ? DM.dict.learn(rp.raw ? rp.raw.from : rp.from, rp.raw ? rp.raw.to : rp.to) : 0; RP.toast('Cambiado: «' + (rp.raw ? rp.raw.from : rp.from) + '» → «' + (rp.raw ? rp.raw.to : rp.to) + '»' + (lr === 2 ? ' · de ahora en adelante lo escribo así' : ''), 3500); } else { DM.cue('err'); RP.toast('No encontré «' + (rp.raw ? rp.raw.from : rp.from) + '» en lo dictado', 4000); }
        try { me.abort(); } catch (x) { }
        refreshSoon(true); return;
      }
      // «ayuda» dicho solo: abre la lista de frases y no queda escrito
      if (lf && /^(ayuda|que puedo decir)$/.test(DM ? DM.fold(lf).replace(/[.,;:!?¿¡]/g, '').trim() : '')) {
        me._cut = true;
        ta.value = base + (base && finals.length > 1 ? (/[.\n]$/.test(base) ? '\n' : '.\n') : '') + finals.slice(0, -1).join('.\n');
        interim = ''; interimEl.textContent = ''; openHelp();
        try { me.abort(); } catch (x) { }
        refreshSoon(true); return;
      }
      interimEl.textContent = interim; micB.classList.add('hear'); clearTimeout(micB._t); micB._t = setTimeout(function () { micB.classList.remove('hear'); }, 260);
      ta.scrollTop = ta.scrollHeight; refreshSoon(true);
    };
    rec.onerror = function (e) {
      var er = e && e.error;
      if (DM && DM.phraseError(er) && !retried) { retried = true; me.onend = null; rec = null; startRec(me.lang); return; }
      if (me._trk && !me._got && !retried && er && er !== 'no-speech' && er !== 'aborted') { retried = true; trkBad = true; try { localStorage.setItem('endoinforme.v1.dxpista', '0'); } catch (x) { } me.onend = null; rec = null; startRec(me.lang); return; }
      if (er === 'language-not-supported' && !retried && me.lang !== 'es-ES' && motor !== 'dev') { retried = true; me.onend = null; rec = null; setListening(false); startRec('es-ES'); return; }
      // silencio largo (normal durante un examen) o corte nuestro: sigue escuchando (onend lo reinicia)
      // «aborted»/«audio-capture» sin que nadie lo pausara: el sistema quitó el micrófono un momento (iPhone, al sonar otra cosa);
      // antes la escucha se apagaba sin aviso. onend reintenta, y si no resulta dos veces, avisa
      if (er === 'no-speech' || er === 'aborted' || (er === 'audio-capture' && me._got)) return;
      userStop = true;
      if (er === 'network') RP.toast('Dictado no disponible sin internet en este navegador', 5000);
      else if (er === 'not-allowed' || er === 'service-not-allowed') RP.toast('Micrófono bloqueado: permite el acceso en el navegador', 5000);
      else if (er && er !== 'aborted' && er !== 'no-speech') RP.toast('Dictado interrumpido');
    };
    rec.onend = function () {
      if (rec !== me) return;
      stall();
      rec = null; interim = ''; interimEl.textContent = '';
      // Chrome corta solo tras un silencio largo: si no lo pausó el médico, sigue escuchando
      // se cortó al tiro sin oír nada (p. ej. Chrome vuelve a pedir el permiso en cada inicio en archivos abiertos desde el disco): no insistir en bucle
      if (!userStop && !me._got && !me._cut && Date.now() - me._t0 < 4000 && ++quick >= 2) {
        quick = 0; setListening(false); releaseMic(); refresh();
        RP.toast('El micrófono se detuvo: revisa el permiso del micrófono (candado junto a la dirección) y vuelve a tocar el botón', 8000);
        return;
      }
      if (!userStop && document.body.contains(ov)) { setTimeout(function () { if (document.body.contains(ov) && !rec) startRec(me.lang); }, 120); return; }
      setListening(false); releaseMic(); refresh();
    };
    // Por defecto Chrome toma el micrófono por su cuenta (rec.start() sin pista). La pista solo se pasa si se activó a mano
    // (ver trkBad); si esa forma falla una vez, se recuerda y se vuelve a la de siempre.
    var trk = null; try { trk = !trkBad && mic && mic.getAudioTracks ? mic.getAudioTracks()[0] : null; if (trk && trk.readyState !== 'live') trk = null; } catch (e) { trk = null; }
    me._trk = false;
    try { if (trk) { try { rec.start(trk); me._trk = true; } catch (e1) { rec.start(); } } else rec.start(); setListening(true); } catch (e) { rec = null; setListening(false); releaseMic(); RP.toast('No se pudo iniciar el dictado'); }
  }
  function stopRec() { userStop = true; releaseMic(); if (rec) { try { rec.stop(); } catch (e) { } } if (localOn) { localOn = false; try { VL.stop(); } catch (e) { } micB.classList.remove('hear'); } setListening(false); }
  micB.onclick = function () { if (listening) { stopRec(); announce(); } else startRec(); };

  // ---------- tarjetas ----------
  var tmr = null;
  function refreshSoon(fast) { clearTimeout(tmr); tmr = setTimeout(refresh, fast ? 60 : 260); }
  ta.oninput = function () { refreshSoon(); };
  function refresh() {
    var txt = ta.value + (interim ? '\n' + interim : '');
    try { model = parse(txt); } catch (e) { console.error('dictexamen parse', e); model = { items: [], secs: [] }; }
    // lo que las reglas no entendieron bien se le pregunta al intérprete local (si está activo); al responder, se rehace
    if (UI.dxIA && UI.dxIA.ready()) UI.dxIA.pass(model.items, function () { refreshSoon(true); });
    // lo que aún se está reconociendo (interino) se muestra tenue
    if (interim) { var gs = norm(interim); model.items.forEach(function (it) { var k = norm(it.src); if (k && gs.indexOf(k) >= 0) it.ghost = true; }); }
    var cmds = model.items.filter(function (it) { return it.kind === 'cmd'; }).map(function (it) { return it.cmd; });
    draw();
    // comandos dichos en voz alta: se ejecutan una vez (y se quitan del texto)
    if (cmds.length && listening && modo !== 'proc') {
      var last = cmds[cmds.length - 1];
      ta.value = ta.value.replace(/(^|[.\n]\s*)(listo|fin del dictado|terminar( dictado)?|termin[eé]|eso es todo|pausa(r)?|pausa dictado|aplicar( todo| al informe)?|aplica(lo)?)\s*\.?\s*$/i, '$1').replace(/\s+$/, '');
      if (last === 'apply') { stopRec(); setTimeout(doApply, 50); return; }
      stopRec(); if (last === 'stop') announce();
    }
  }
  function secTitle(id) { var s = SECD(id); return s ? s.title : 'General'; }
  // al terminar de dictar: el copiloto dice lo que falta
  function announce() {
    if (modo === 'dir') return;
    var f = copilot(model, choice).filter(function (x) { return x.lvl === 'falta'; });
    copEl.classList.remove('ping'); void copEl.offsetWidth; copEl.classList.add('ping');
    if (!voz) return;
    speak(f.length ? 'Falta ' + joinY(f.slice(0, 4).map(function (x) { return x.say || x.text; })) + '.' : 'Informe completo. Revisa y aplica.');
  }
  function drawCopilot() {
    copEl.innerHTML = '';
    var L = model.items.filter(function (it) { return it.kind !== 'cmd'; }).length ? copilot(model, choice) : [];
    // avisos de coherencia (úlcera sin Forrest, Barrett sin Praga, biopsias sin sitio…): no bloquean
    if (G && L.length) G.coherence(model).forEach(function (t) { if (!L.some(function (x) { return x.text === t; })) L.push({ lvl: 'conf', text: 'Revisa: ' + t }); });
    if (!L.length && !model.items.length) return;
    var nF = L.filter(function (x) { return x.lvl === 'falta'; }).length;
    copEl.appendChild(mk('div', { class: 'dx-coph' }, [mk('b', { text: nF ? 'Copiloto · falta ' + nF : 'Copiloto · completo ✓' }), vozB]));
    var ul = mk('ul', {});
    L.forEach(function (x) { ul.appendChild(mk('li', { class: 'dx-' + x.lvl, title: x.hint ? 'Para dictarlo: ' + x.hint : '' }, [mk('span', { text: x.text })])); });
    if (L.length) copEl.appendChild(ul);
    var h1 = L.filter(function (x) { return x.lvl !== 'info' && /^di /.test(x.hint || ''); })[0];
    if (h1) copEl.appendChild(mk('div', { class: 'dx-coph2', text: '🎤 ' + h1.text + ': ' + h1.hint }));
    copEl.classList.toggle('done', !nF);
  }
  // mapa que se ilumina con lo dictado (antes de aplicar)
  var mapSeen = {};
  function drawMap() {
    var MF = UI.mapaFeature; if (!MF || !MF.preview) { mapEl.style.display = 'none'; return; }
    var list = [], nrm = {}, k = 0, seenNow = {};
    model.items.forEach(function (it) {
      if (it.kind === 'normal') nrm[it.sec] = 1;
      var c = choice[it.key] || {}, on = c.on != null ? c.on : !it.low; if (!on) return;
      // escalas dictadas (campos): se marcan donde corresponden en la anatomía
      if (it.kind === 'act') { var sc = it.reg || (it.scale ? null : scaleReg(it.r.label)); if (sc) { k++; seenNow[it.key] = 1; list.push({ uid: 'dx' + k, sec: sc[0], fid: '', reg: sc[1], label: it.r.label.replace(/\s*→\s*/, ' '), v: {}, n: k, fresh: !mapSeen[it.key] }); } return; }
      if (it.kind !== 'find') return;
      var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r; if (!r.it.f || !r.it.s) return;
      k++; seenNow[it.key] = 1;
      list.push({ uid: 'dx' + k, sec: r.it.s.id, fid: r.it.f.id, v: r.pv && r.pv.vals || {}, n: k, fresh: !mapSeen[it.key] });
    });
    mapSeen = seenNow;
    var h = '';
    exs.forEach(function (ex) { try { h += '<div class="dx-mf">' + MF.preview(ex === 'eda' ? 'eda' : 'colono', list, nrm) + '</div>'; } catch (e) { } });
    mapEl.innerHTML = h;
  }
  function draw() {
    // recorrido
    path.innerHTML = '';
    var have = {}; model.items.forEach(function (it) { if (it.sec) have[it.sec] = it.kind === 'normal' && !have[it.sec] ? 'n' : 'f'; });
    SEC_ORDER.filter(function (id) { var s = SECD(id); return s && (s.exam === 'both' || exs.indexOf(s.exam) >= 0) && !/_datos$|_proc$/.test(id) && (id !== 'laringe' || have.laringe); }).forEach(function (id, i, arr) {
      path.appendChild(mk('span', { role: 'listitem', class: 'dx-st' + (have[id] ? ' on' : '') + (have[id] === 'n' ? ' nrm' : ''), text: secTitle(id) }));
      if (i < arr.length - 1) path.appendChild(mk('span', { class: 'dx-sep', 'aria-hidden': 'true', text: '›' }));
    });
    // tarjetas agrupadas por sección, en el orden en que se dictaron
    cards.innerHTML = '';
    var vis = model.items.filter(function (it) { return it.kind !== 'cmd'; });
    // relato libre: se dicta en cualquier orden, las tarjetas quedan ordenadas por órgano (estable dentro de cada uno)
    var ord = function (it) { var i = SEC_ORDER.indexOf(it.sec || ''); return i < 0 ? -1 : i; };
    var sorted = vis.map(function (it, i) { return [it, i]; }).sort(function (a, b) { return ord(a[0]) - ord(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    var moved = sorted.some(function (it, i) { return it !== vis[i]; }); vis = sorted;
    if (!vis.length) {
      cards.appendChild(mk('div', { class: 'dx-empty' }, [mk('div', { class: 'dx-eic', html: MIC }), mk('p', { text: 'Lo que dictes aparecerá aquí, ya interpretado y listo para revisar.' }), mk('small', { text: 'Nada se agrega al informe hasta que aprietes «Aplicar».' })]));
    }
    var nND = 0, lastSec = null, nOn = 0, nWarn = 0, nBad = 0, newKeys = {};
    vis.forEach(function (it) {
      var gs = it.sec || '';
      if (gs !== lastSec) { cards.appendChild(mk('div', { class: 'dx-g', text: gs ? secTitle(gs) : 'Datos del examen' })); lastSec = gs; }
      var c = choice[it.key] || (choice[it.key] = it.noteDef ? { note: true, on: true } : {});
      var on = c.on != null ? c.on : defOn(it);
      var title = '', vals = '', pv = '', note = '';
      var r = it.kind === 'find' || it.kind === 'act' ? (c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r) : null, nd = r ? noDichos(r, it.sec) : [];
      if (r) r = elegido(it, c);
      if (on) nND += nd.filter(function (x) { return !(c.q && c.q[x.id]); }).length;
      if (r) { title = r.it.act ? r.label : r.label; vals = r.pv && r.pv.desc && r.pv.desc.length ? r.pv.desc.join(' · ') : ''; pv = r.text || ''; }
      else if (it.kind === 'normal') { title = secTitle(it.sec) + ': normal'; pv = 'Se mantiene el texto normal de la sección'; }
      else if (it.kind === 'sydney') { title = it.label; pv = 'Frascos según tu protocolo Sydney'; }
      else if (it.kind === 'frasco') { title = 'Biopsias' + (it.sitio ? ': ' + it.sitio : ''); vals = it.n ? it.n + (it.n === 1 ? ' muestra' : ' muestras') : ''; pv = it.warnTxt ? 'Revisar: ' + it.warnTxt : 'Nuevo frasco' + (it.n ? '' : ' · sin nº de muestras'); }
      else if (it.kind === 'nobx') { title = 'Sin biopsias'; pv = 'No se tomaron biopsias en este examen'; }
      else if (it.kind === 'concl') { title = 'Conclusión'; pv = 'No se dicta: la app la arma con los hallazgos'; }
      else if (it.kind === 'neg') { title = it.label; pv = it.info || 'Lo negado no se agrega al informe'; }
      else if (it.kind === 'bad') { title = it.title || 'No entendido'; pv = c.note ? 'Irá como texto en la nota de ' + (it.sec ? secTitle(it.sec) : 'la sección') : 'Toca «Como texto» para dejarlo tal cual en la nota de la sección, o dílo de otra forma'; }
      if (on && it.kind !== 'normal' && it.kind !== 'concl' && it.kind !== 'neg' && (it.kind !== 'bad' || c.note)) nOn++;
      if (it.status === 'warn') nWarn++; if (it.status === 'bad' && !c.note) nBad++;
      var isNew = !shownKeys[it.key]; newKeys[it.key] = 1;
      var chk = it.kind === 'normal' || it.kind === 'concl' || it.kind === 'neg' ? mk('span', { class: 'dx-ck i', 'aria-hidden': 'true', text: it.kind === 'normal' ? '✓' : 'i' })
        : it.kind === 'bad' ? mk('span', { class: 'dx-ck b', 'aria-hidden': 'true', text: '?' })
        : mk('input', { type: 'checkbox', class: 'dx-ck', 'aria-label': 'Incluir ' + title, onchange: function () { c.on = this.checked; draw(); } });
      if (chk.tagName === 'INPUT') chk.checked = on;
      var card = mk('div', { class: 'dx-c ' + it.status + (on ? '' : ' off') + (it.ghost ? ' ghost' : '') + (isNew ? ' new' : '') + ' k-' + it.kind }, [chk,
        mk('div', { class: 'dx-cb' }, [
          mk('div', { class: 'dx-ct' }, [mk('b', { text: title }), vals ? mk('span', { class: 'dx-v', text: vals }) : null, it.learned ? mk('span', { class: 'dx-lrn', title: 'Así lo corregiste antes en este equipo', text: 'aprendido' }) : null]),
          it.low ? mk('div', { class: 'dx-guess', text: 'Poco seguro: márcalo solo si es esto' }) : null,
          pv ? mk('div', { class: 'dx-pv', text: pv }) : null,
          mk('div', { class: 'dx-src', title: 'Lo que se dictó' }, ['«' + it.src.trim() + '»', it.drop && it.drop.length ? mk('span', { class: 'dx-drop', title: 'Palabras dictadas que no quedaron en el informe: revísalas antes de aplicar', text: '⚠ No quedó en el informe: ' + it.drop.join(', ') }) : null]),
          nd.length ? mk('div', { class: 'dx-nd' }, [mk('span', { text: 'No lo dijiste:' })].concat(nd.map(function (x) {
            var off = !!(c.q && c.q[x.id]) && !x.fijo;
            return mk('button', { type: 'button', class: 'dx-ndc' + (off ? ' off' : ''), disabled: x.fijo ? 'disabled' : null, 'aria-pressed': off ? 'false' : 'true', title: x.fijo ? 'La app lo puso por defecto. Cámbialo en la tarjeta del informe' : off ? 'Quitado. Clic para volver a ponerlo' : 'La app lo puso por defecto. Clic para quitarlo; si es correcto, déjalo', text: off ? x.off : x.t + (x.fijo ? '' : ' ×'), onclick: function () { c.q = c.q || {}; if (off) delete c.q[x.id]; else c.q[x.id] = 1; draw(); } });
          }))) : null,
          it.guess && it.guess.length ? mk('div', { class: 'dx-guess', text: 'Revisa: ' + it.guess.join(' · ') }) : null,
          it.alts && it.alts.length ? mk('div', { class: 'dx-alts' }, [mk('span', { text: '¿O era…?' })].concat(it.alts.slice(0, 2).map(function (a, ai) {
            return mk('button', { type: 'button', class: 'chip' + (c.alt === ai ? ' on' : ''), text: a.label + (a.it.s ? ' · ' + a.it.s.title : ''), onclick: function () { c.alt = c.alt === ai ? null : ai; c.on = true; draw(); } });
          }))) : null,
          it.kind === 'bad' ? mk('div', { class: 'dx-alts' }, [mk('button', { type: 'button', class: 'chip' + (c.note ? ' on' : ''), disabled: !it.sec ? 'disabled' : null, text: c.note ? '✓ Como texto en ' + secTitle(it.sec) : 'Como texto' + (it.sec ? ' en ' + secTitle(it.sec) : ' (nombra la sección)'), onclick: function () { c.note = !c.note; c.on = c.note; draw(); } }), teach(it)]) : null
        ])]);
      if (chk.tagName === 'INPUT') card.onclick = function (e) { if (e.target.closest('button, input')) return; c.on = !on; draw(); };
      cards.appendChild(card);
    });
    if (moved) cards.insertBefore(mk('div', { class: 'dx-ord', text: '↕ Ordenado por órgano (lo dictaste en otro orden)' }), cards.firstChild);
    shownKeys = newKeys;
    drawMap(); drawCopilot();
    var last = cards.querySelector('.dx-c.new'); if (last && listening) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    sum.textContent = vis.length ? nOn + ' para aplicar' + (nWarn ? ' · ' + nWarn + ' por revisar' : '') + (nND ? ' · ' + nND + ' que no dijiste' : '') + (nBad ? ' · ' + nBad + ' no entendido' + (nBad > 1 ? 's' : '') : '') : '';
    applyB.disabled = !nOn && !(modo === 'dir' && QS.some(gHas)) && !(modo === 'proc' && (pHdr.ind || pHdr.der || pHdr.pre));
    if (modo === 'dir' && gDone) gDraw();
    if (modo === 'proc') pDraw();
  }
  // «Enseñar»: escribe cómo lo buscarías (como en Ctrl+K); la app lo recuerda para esa frase en este equipo
  function teach(it) {
    if (!it.lk) return null;
    var w = mk('span', { class: 'dx-teach' });
    var b = mk('button', { type: 'button', class: 'chip', text: 'Enseñar…', title: 'Escribe qué quisiste decir; la próxima vez lo entenderá', onclick: function () {
      w.innerHTML = '';
      var inp = mk('input', { type: 'text', class: 'dx-ti', placeholder: 'Ej.: pólipo sésil 6 mm', 'aria-label': 'Qué quisiste decir' });
      var ok = mk('button', { type: 'button', class: 'btn sm primary', text: 'Guardar', onclick: function () {
        var v = inp.value.trim(); if (!v) return;
        var L = learnGet(); L.alias[it.lk] = v; learnSet(L); refresh();
        RP.toast('Aprendido: la próxima vez «' + it.src.trim() + '» se entiende como «' + v + '»', 4500);
      } });
      inp.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); ok.click(); } if (e.key === 'Escape') { e.preventDefault(); draw(); } };
      w.appendChild(inp); w.appendChild(ok); setTimeout(function () { try { inp.focus(); } catch (e) { } }, 0);
    } });
    w.appendChild(b); return w;
  }
  function doApply() {
    if (listening) stopRec();
    var dir = modo === 'dir' && G;
    if (dir) { clearTimeout(autoT); if (QS[qi] && !gDone) gClose(QS[qi]); ta.value = gText(); }
    refresh();
    var res = { n: 0, notes: 0 }, nh = 0;
    // un solo Ctrl+Z deshace todo: el encabezado del modo dirigido y los hallazgos
    RP.undoGroup(function () { if (dir) nh = gHdrApply(); if (modo === 'proc') nh = pHdrApply(); res = apply(model.items, choice); });
    if (dir || nh) { try { RP.renderAll(); } catch (e) { } gSaved = null; }
    draft = '';
    close(true);
    var tot = res.n + res.notes + nh;
    RP.toast(tot || dir ? '✓ ' + res.n + (res.n === 1 ? ' hallazgo aplicado' : ' aplicados') + (res.notes ? ' · ' + res.notes + ' como texto' : '') + (dir || nh ? ' · encabezado listo' : '') + (res.frascos && res.frascos.length ? ' · revisa los frascos: ' + res.frascos.join('; ') : '') + ' · revisa lo «por confirmar» · Ctrl+Z deshace todo' : 'Nada para aplicar', 6000);
  }
  function close(applied) {
    stopRec(); clearTimeout(tmr);
    if (!applied && (model.items.filter(function (it) { return it.kind !== 'cmd'; }).length || (modo === 'dir' && QS.some(gHas))) && !window.confirm('¿Cerrar sin aplicar lo dictado? Podrás retomarlo al volver a abrir «Dictar examen».')) return;
    if (!applied) { var ft = modo === 'dir' ? freeText : ta.value; if (ft.trim()) draft = ft.trim(); }
    clearTimeout(autoT); try { if (talking && window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { }
    clearInterval(tick); pWake(false);
    ta.value = ''; ov.remove(); document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', keyUp, true);
  }
  function key(e) {
    if (!document.body.contains(ov)) { document.removeEventListener('keydown', key, true); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (listening) stopRec(); else close(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); if (!applyB.disabled) doApply(); }
    else if (String(e.key).toLowerCase() === 'm' && e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); if (listening) { stopRec(); announce(); } else micB.click(); }
    else if (e.key === 'F9') {
      // toque = prende/apaga · mantener apretado (pedal o botón) = dicta solo mientras se sostiene
      e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
      if (listening) { ptt = 0; stopRec(); announce(); } else { ptt = Date.now(); micB.click(); }
    }
  }
  var ptt = 0;
  function keyUp(e) {
    if (e.key !== 'F9' || !document.body.contains(ov)) return;
    e.preventDefault(); e.stopPropagation();
    if (ptt && Date.now() - ptt > 700 && listening) { stopRec(); announce(); }
    ptt = 0;
  }
  document.addEventListener('keydown', key, true);
  document.addEventListener('keyup', keyUp, true);
  document.body.appendChild(ov);
  if (initial) ta.value = initial;
  refresh();
  if (modo === 'dir') { if (gResumed && QS.some(gHas)) RP.toast('Retomando tus respuestas sin aplicar · «Empezar de nuevo» las borra', 4500); gAsk(); }
  if (motor === 'local' ? VL.loaded() && !initial : SR && !needConsent() && !initial) startRec(); else try { ta.focus(); } catch (e) { }
}

// ---------- botón en la barra superior (junto al buscador) y atajo Alt+D ----------
function addBtn() {
  var sb = document.querySelector('#top .searchbtn'); if (!sb || document.querySelector('#top .dx-btn')) return;
  var b = mk('button', { type: 'button', class: 'dx-btn', title: 'Dictar el examen completo (Alt+D): hallazgos, escalas, biopsias. Revisas antes de aplicar', 'aria-label': 'Dictar examen completo', 'aria-keyshortcuts': 'Alt+D', html: MIC_S + '<span>Dictar examen</span>', onclick: function () { open(); } });
  sb.parentNode.insertBefore(b, sb.nextSibling);
}
addBtn();
var top = document.getElementById('top'); if (top) new MutationObserver(addBtn).observe(top, { childList: true });
window.addEventListener('keydown', function (e) {
  // pedal USB / manos libres: F9 abre el panel (y empieza a escuchar); dentro del panel prende/apaga el micrófono
  if (e.key === 'F9' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.ov')) {
    var hm = document.getElementById('home');
    if (hm && !hm.classList.contains('out') && hm.offsetParent) return;
    e.preventDefault(); open(); return;
  }
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyD' || String(e.key).toLowerCase() === 'd')) {
    if (document.querySelector('.ov') || (document.getElementById('home') && !document.getElementById('home').classList.contains('out') && document.getElementById('home').offsetParent)) return;
    e.preventDefault(); open();
  }
});
// ---------- en el Inicio: "Dictar" en cada examen (parte del informe normal y abre el panel) ----------
function scanHome() {
  var h = document.getElementById('home'); if (!h) return;
  Array.prototype.forEach.call(h.querySelectorAll('.hcard[data-home]'), function (c) {
    if (c.querySelector('.dx-hb2')) return;
    var ex = c.getAttribute('data-home'), go = c.querySelector('.hgo');
    var b = mk('button', { type: 'button', class: 'dx-hb2', title: 'Parte del informe normal y dicta solo lo distinto. Revisas antes de aplicar', html: MIC_S + '<span>Dictar</span>',
      onclick: function (e) { e.stopPropagation(); e.preventDefault(); try { UI.loadNormal(ex); } catch (x) { } try { UI.hideHome(); } catch (x) { } setTimeout(function () { open(); }, 60); } });
    b.addEventListener('keydown', function (e) { e.stopPropagation(); });
    if (go) { var w = mk('div', { class: 'dx-hrow' }); go.parentNode.insertBefore(w, go); w.appendChild(go); w.appendChild(b); }
    else c.appendChild(b);
  });
}
new MutationObserver(scanHome).observe(document.body, { childList: true });
scanHome();

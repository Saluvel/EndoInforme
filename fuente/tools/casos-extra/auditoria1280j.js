// Sexta ronda de auditoría de la v1.2.80 y textos inventados al azar: dictados y pegados de corrido, por comas o todo en minúsculas
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); }, NADA = /x{9}/;
// [frase, lo que tiene que decir la hoja o la tarjeta, lo que la hoja no puede decir]
var COLO = [
  ['Colitis isquémica en colon izquierdo', /Falta el segmento|elige el segmento/, /colon derecho|IRCI/i],
  ['Colitis isquémica en colon derecho', /limitado al colon derecho/i, NADA],
  ['Pólipo de 12 mm en ángulo esplénico, mucosectomía, se recupera. Se deriva a cirugía', /RESECADO MEDIANTE EMR[^]*Se deriva a cirug[íi]a/, /NO RESECADO/],
  ['Pólipo sésil de 32 mm en ciego. Se deriva a cirugía', /NO RESECADO/, /mucosectom[íi]a/i],
  ['Se progresa hasta ciego, se identifica válvula ileocecal, LST granular homogénea de 30 mm en sigmoides', /LST-G-H DE 30mm EN COLON SIGMOIDES/, /LST[^\n]*CIEGO/],
  ['Se llega a ciego\nLST no granular pseudodeprimida de 28 mm en colon descendente', /LST-NG-PD DE 28mm EN COLON DESCENDENTE/, /LST[^\n]*CIEGO/],
  ['Se progresa hasta ciego, se identifica válvula ileocecal\nDiverticulosis de sigmoides', /divert[íi]culos[^\n.]*sigmoides|sigmoides[^\n.]*divert[íi]culos/i, NADA],
  ['Boston 1+3+3, 3 pólipos de 2 a 4 mm en ciego. Se resecan todos con asa fría, cuatro angiodisplasias en colon transverso, tratadas con APC', /TRES P[ÓO]LIPOS DE 2 A 4mm EN CIEGO \(#1\), RESECADOS CON ASA FR[ÍI]A/, NADA],
  ['Hasta ciego, se identifica un pólipo, de 14 mm, en ciego, úlceras aftosas en íleon terminal', /P[ÓO]LIPO DE 14mm EN EL CIEGO/, NADA],
  ['boston 2+3+3. en recto lst no granular pseudodeprimida de 39 mm. angulo hepatico: polipo de 8 milimetros. se reseca con asa fria', /P[ÓO]LIPO DE 8mm EN EL [ÁA]NGULO HEP[ÁA]TICO[^]*LST-NG-PD DE 39mm EN EL RECTO/, NADA],
  ['Pólipo pediculado en ciego de 35 mm, EMR, sangrado inmediato que se controla con 3 clips', /P[ÓO]LIPO PEDICULADO 0-Ip DE 35mm EN EL CIEGO/, /LST|extensi[óo]n lateral/i],
  ['LST granular homogénea de 30 mm en ciego. Se toman 4 biopsias\nAnastomosis colorrectal a 10 cm del margen anal, indemne', /anastomosis/i, NADA],
  ['Neoplasia vegetante de 4 cm en ángulo esplénico, se toman 8 biopsias, anastomosis colorrectal de buen aspecto, sin estenosis', /anastomosis colorrectal/i, /Frasco \d+: Anastomosis/i],
  ['Pólipo de 20 mm en transverso resecado con EMR fragmentada, control en 3 años', /3 años/, NADA],
  ['En colon transverso mucosa normal, se toman 4 biopsias', /Colon transverso, 4 muestras/i, NADA],
  ['Proctitis actínica con telangiectasias, se trata con argón', /arg[óo]n/i, NADA],
  ['Se progresa hasta ciego, divertículos en sigmoides, en pared posterior del recto pólipo de 8 mm', /RECTO/, /P[ÓO]LIPO[^\n]*SIGMOIDES/],
  ['Hasta ciego. LST no granular pseudodeprimida de 42 mm en ciego, se reseca mediante EMR en bloque', /LST-NG-PD DE 42mm EN EL CIEGO[^\n]*EMR/, NADA],
  ['Hasta ciego. Lesión neoplásica ulcerada de 3 cm en colon transverso. Se biopsia (7 muestras), LST granular homogénea de 42 mm en ciego', /LST-G-H DE 42mm EN EL CIEGO/, /Frasco[^\n]*lst/i],
  ['Hasta ciego. Fisura anal posterior, pancolitis ulcerosa Mayo 2', /fisura anal[^]*MAYO 2|MAYO 2[^]*fisura anal/i, NADA],
  ['Hasta ciego. Lesión neoplásica ulcerada de 5 cm en recto. Se biopsia (7 muestras). Frasco 1: sigmoides, 2 muestras. Frasco 2: recto, 6 muestras', /Recto, 7 muestras[^]*recto 6 muestras/i, NADA],
  ['Hasta ciego. Úlcera de 5 mm en ciego. Se biopsia. Biopsias de ciego x2', /Ciego, 2 muestras/i, /Frasco 2/]
];
var ALTA = [
  ['En segunda porción duodenal tres angiectasias. En cuerpo tres pólipos de 2 a 7 mm. Se resecan todos con asa fría', /TRES P[ÓO]LIPOS G[ÁA]STRICOS[^\n]*RESECADOS CON ASA FR[ÍI]A/, /p[óo]lipo duodenal/i],
  ['En D2 un pólipo de 6 mm resecado con asa fría', /P[ÓO]LIPO DUODENAL DE 6mm EN SEGUNDA PORCI[ÓO]N DUODENAL \(#1\), RESECADO/, /p[óo]lipo g[áa]strico|RESECADA/i],
  ['En D2 dos pólipos de 4 y 6 mm. Se resecan ambos con asa fría', /2 p[óo]lipos|dos p[óo]lipos/i, /p[óo]lipos? g[áa]strico|P[ÓO]LIPO DUODENAL \(#1\)/i],
  ['En D3 una angiectasia', /tercera porci[óo]n/i, NADA],
  ['4 angiectasias en cuerpo gástrico, se tratan con argón plasma, bulbo con erosiones', /angiectasias[^\n]*CUERPO G[ÁA]STRICO[^]*erosiones duodenales|erosiones duodenales[^]*angiectasias[^\n]*CUERPO/i, /ANGIECTASIAS[^\n]*BULBO/],
  ['Mallory Weiss sin sangrado activo, a 25 cm de la ADS estenosis péptica de 7 mm de calibre', /25 ?cm/, /250 ?mm|laceraci[óo]n[^.\n]*25 ?cm/i],
  ['Biopsias: segunda porción x5, esófago distal x6, bulbo x5', /Segunda porci[óo]n, 5 muestras[^]*Es[óo]fago distal, 6 muestras[^]*Bulbo, 5 muestras/i, NADA],
  ['ghp severa', /GASTROPAT[ÍI]A PORTAL HIPERTENSIVA|hipertensi/i, NADA],
  ['seis pólipos gástricos de 4 a 8 mm', /seis p[óo]lipos/i, /m[úu]ltiples p[óo]lipos/i],
  ['Kimura C2, gastropatía crónica atrófica', /KIMURA[^\n]*C-?2/i, NADA],
  ['Bulbitis erosiva', /duodenitis|bulbo/i, NADA],
  ['ulcera de 2 cm. en antro forrest iii. cuerpo normal', /ANTRO[^\n]*FORREST III|FORREST III[^\n]*ANTRO/i, NADA],
  ['Mallory Weiss sin sangrado activo, en cara posterior de bulbo úlcera Forrest Ib de 3cm', /[ÚU]LCERA DUODENAL DE 3cm EN CARA POSTERIOR DEL BULBO/, /[ÚU]LCERA ESOF[ÁA]GICA/i],
  ['Hernia hiatal de 3 cm, en curvatura menor de cuerpo úlcera Forrest III de 8 mm', /[ÚU]LCERA G[ÁA]STRICA DE 8mm EN CURVATURA MENOR DEL CUERPO/, /[ÚU]LCERA ESOF[ÁA]GICA/i],
  ['Hernia hiatal de 3 cm; en cara anterior del cuerpo gástrico, tercio medio, úlcera de 5 mm Forrest III', /[ÚU]LCERA G[ÁA]STRICA DE 5mm EN PARED ANTERIOR DEL TERCIO MEDIO/, /[ÚU]LCERA ESOF[ÁA]GICA/i],
  ['Lesión subepitelial de 21 mm en fondo, en cuerpo, pólipo de 5 mm, pinza de biopsia', /P[ÓO]LIPO G[ÁA]STRICO DE 5mm EN CUERPO[^\n]*PINZA/, /HERNIA/i],
  ['Mallory Weiss sin sangrado activo. A 37 cm de la ADS estenosis péptica de 7 mm de calibre', /37 ?cm/, /laceraci[óo]n[^.\n]*37 ?cm/i],
  ['xantoma en antro de 4 mm. en cuerpo gástrico, pólipo de 5 mm', /P[ÓO]LIPO G[ÁA]STRICO DE 5mm EN CUERPO/, /P[ÓO]LIPO[^\n]*ANTRO/]
];
// Traer mi informe: [texto, lo que queda en la hoja o entre lo que pregunta, lo que la hoja no puede decir]
var TRAE = [
  ['Colonoscopia. Colitis isquémica en colon izquierdo.', /colitis isqu[ée]mica en colon izquierdo/i, /colon derecho/i],
  ['EDA. En D2 un pólipo de 6 mm resecado con asa fría. En D3 una angiectasia tratada con argón.', /P[ÓO]LIPO DUODENAL DE 6mm[^]*tercera porci[óo]n|tercera porci[óo]n[^]*P[ÓO]LIPO DUODENAL DE 6mm/i, /p[óo]lipo g[áa]strico/i],
  ['Colonoscopia. En colon transverso mucosa normal, se toman 4 biopsias.', /Frasco 1: Colon transverso, 4 muestras/i, /Frasco 2/],
  ['EDA. Antro normal, se toman 2 biopsias. Úlcera en cuerpo de 5 mm, se toman 2 biopsias.', /Frasco 2: Antro, 2 muestras/i, /Frasco 3/],
  ['EDA. Biopsias: esófago distal x1, bulbo x2.\nErradicar Helicobacter pylori. Control con biopsias en policlínico.', /Es[óo]fago distal, 1 muestra[^]*Bulbo, 2 muestras/i, /Frasco 3/],
  ['Colonoscopia\nHasta ciego\nHemorroides internas GIII\nAftas en íleon terminal', /GRADO III|GOLIGHER III/i, NADA],
  ['EDA. En segunda porción duodenal tres angiectasias. En cuerpo se observan tres pólipos de entre 2 y 7 mm. Se resecan todos con asa fría.', /TRES P[ÓO]LIPOS G[ÁA]STRICOS[^\n]*RESECADOS CON ASA FR[ÍI]A/, /p[óo]lipo duodenal/i],
  ['colonoscopia. boston 2+3+3. se progresa hasta ciego, se identifica valvula ileocecal. en recto lst no granular pseudodeprimida de 39 mm. angulo hepatico: polipo de 8 milimetros. se reseca con asa fria.', /P[ÓO]LIPO DE 8mm EN EL [ÁA]NGULO HEP[ÁA]TICO/, /LST[^\n]*HEP[ÁA]TICO/],
  ['eda. hernia hiatal de 4 cm. se observan dos cordones varicosos grandes. se realiza ligadura con 6 bandas.', /HERNIA HIATAL[^\n]*4cm[^]*6 bandas/i, NADA],
  ['Colonoscopia. Pólipo de 20 mm en sigmoides resecado con EMR.\nRECOMENDACIONES\nControl en 3 años', /3 a[ñn]os/, NADA],
  ['EDA. Hernia hiatal de 3 cm. Recomendaciones: omeprazol 20 mg. Control en 6 meses.', /Omeprazol 20 ?mg[^\n]*Control en 6 meses/i, NADA]
];
// los dos exámenes en un solo texto, con las indicaciones del primero en medio: la colonoscopia entera quedaba dentro de las recomendaciones
var DOS = [
  ['EDA. Hernia hiatal de 3 cm. Indicaciones: Suspender AINEs. Colonoscopia. Hasta ciego. Boston 9. Pólipo de 5 mm en ciego, se reseca con asa fría.', /HERNIA HIATAL DE 3cm[^]*P[ÓO]LIPO DE 5mm EN EL CIEGO[^]*Suspender AINEs/, /Suspender AINEs[^\n]*ciego/i],
  ['EDA\nHernia hiatal de 3 cm\nRECOMENDACIONES: 1.- Omeprazol 20 mg. 2.- Control.\nCOLONOSCOPIA. BOSTON 3+3+2. HASTA CIEGO. DIVERTÍCULOS EN SIGMOIDES.', /HERNIA HIATAL DE 3cm[^]*SIGMOIDES[^]*Omeprazol 20 ?mg/, /Omeprazol[^\n]*divert/i],
  ['Colonoscopia. Hasta ciego. Hemorroides grado II. Indicaciones: fibra. EDA. Úlcera de 8 mm en antro Forrest III.', /[ÚU]LCERA G[ÁA]STRICA DE 8mm EN ANTRO[^]*HEMORROIDES[^]*Fibra/, /Fibra[^\n]*[úu]lcera/i],
  ['EDA. Duodeno normal. Colonoscopia. Se llega a ciego. Pólipo de 5 mm en ascendente resecado con asa fría.', /P[ÓO]LIPO DE 5mm EN COLON ASCENDENTE/, /p[óo]lipo duodenal/i],
  ['EDA. Hernia hiatal de 3 cm.\nRecomendaciones:\n- Omeprazol 20 mg\n- Colonoscopia en 3 meses por anemia', /Colonoscopia en 3 meses/i, /Se progresa hasta|COLONOSCOPIA:/]
];
// como lo entrega el micrófono: nadie dice «punto» ni «coma». Cada hallazgo con lo suyo, y Boston, alcance, retiro, frascos e indicaciones aparte
var CORC = [
  ['boston 6 1-2-3 se progresa hasta ciego se identifica válvula ileocecal múltiples divertículos en sigmoides sin signos inflamatorios hemorroides internas grado II en colon descendente cuatro angiectasias tratadas con apc', /angiectasias[^\n]*descendente|descendente[^\n]*angiectasias/i, /angiectasias[^\n]*recto|recto[^\n.]*angiectasias/i],
  ['SE LLEGA A CIEGO TUMOR DE 3 CM EN ÁNGULO HEPÁTICO SE BIOPSIA 6 MUESTRAS DOS ANGIODISPLASIAS EN SIGMOIDES SE TRATAN CON ARGÓN PLASMA LST GRANULAR HOMOGÉNEA DE 33 MM EN ÁNGULO ESPLÉNICO SE RESECA POR EMR EN PIECEMEAL BIOPSIAS CIEGO X3', /ANGIECTASIAS \(2\) EN COLON SIGMOIDES[^]*LST-G-H DE 33mm EN[^\n]*ESPL[ÉE]NICO/, /LST[^\n]*SIGMOIDES/],
  ['boston 8 2-3-3 se llega a ciego proctitis ulcerosa mayo endoscópico 3 frasco 1 colon izquierdo 6 muestras', /PROCTITIS ULCEROSA \(MONTREAL E1\)[^\n]*MAYO 3/, /MONTREAL E3/],
  ['hasta ciego proctitis ulcerosa mayo endoscópico 1', /PROCTITIS ULCEROSA \(MONTREAL E1\)/, /pancolitis|MONTREAL E3/i],
  ['colitis ulcerosa mayo 2 hasta ángulo esplénico biopsias de recto 2 sigmoides 2 y descendente 2', /Frasco 3: Descendente, 2 muestras/i, /examen incompleto/i],
  ['en ciego pólipo de 4 mm en transverso pólipo de 5 mm en sigmoides pólipo de 6 mm resecados con asa fría', /TRES P[ÓO]LIPOS DE 4 A 6mm EN CIEGO, COLON TRANSVERSO Y SIGMOIDES \(#1-#3\), RESECADOS CON ASA FR[ÍI]A/, /NO RESECAD/],
  ['tres pólipos uno de 4 mm en ciego otro de 5 mm en transverso y otro de 8 mm en sigmoides resecados con asa fría', /^(?=[^]*4mm EN[^\n]*CIEGO)(?=[^]*5mm EN COLON TRANSVERSO)(?=[^]*8mm EN COLON SIGMOIDES)/, /TRES P[ÓO]LIPOS/],
  ['escala de boston 2 2 2 se progresa hasta ciego se identifica válvula ileocecal y orificio apendicular retiro de 7 minutos pólipo de 4 mm en sigmoides resecado con pinza fría retrovisión en recto normal sin complicaciones', /^(?=[^]*Boston[^\n]*6)(?=[^]*7 ?min)(?=[^]*P[ÓO]LIPO DE 4mm EN COLON SIGMOIDES)/i, /p[óo]lipo[^\n]*recto/i],
  ['pólipo sésil de 11 mm en sigmoides que se reseca con EMR biopsias de recto x1 y ciego x6 y íleon x4 control en 6 meses evitar AINEs', /[ÍI]leon, 4 muestras[^]*Control en 6 meses[^]*Evitar AINEs/i, /muestras control/i],
  ['Se llega a ciego. Se identifica válvula ileocecal.', /Se progresa hasta ciego/, NADA],
  ['Boston 9 hasta ciego sin lesiones', /9[^]*Se progresa hasta ciego|Se progresa hasta ciego[^]*9/, NADA]
], CORE = [
  ['A 38 cm de la ADS estenosis péptica de 11 mm de calibre úlcera segunda porción duodenal 8mm base de fibrina forrest IIb se colocan 2 hemoclips', /38 ?cm[^]*[ÚU]LCERA DUODENAL DE 8mm EN[^\n]*SEGUNDA PORCI[ÓO]N/i, /[úu]lcera[^\n]*38 ?cm/i],
  ['hernia hiatal de 3 cm en curvatura menor de cuerpo úlcera de 8 mm forrest III biopsias de incisura 5 bulbo 6 y antro 1', /[ÚU]LCERA G[ÁA]STRICA DE 8mm EN CURVATURA MENOR/, /[ÚU]LCERA ESOF[ÁA]GICA/i],
  ['hernia hiatal de 3 cm biopsias de incisura 5 bulbo 6 y antro 1', /Incisura, 5 muestras[^]*Bulbo, 6 muestras[^]*Antro, 1 muestra/i, NADA],
  ['frasco 1 antro 1 muestra frasco 2 bulbo 1 muestra frasco 3 cuerpo 2 muestras', /Antro, 1 muestra[^]*Bulbo, 1 muestra[^]*Cuerpo, 2 muestras/i, /Sydney/i],
  ['esófago de barrett C4M5 gastropatía erosiva antral y corporal en cuerpo se observa lesión de aspecto subepitelial de 16 mm mucosa indemne', /SUBEPITELIAL G[ÁA]STRICA DE 16mm EN CUERPO/, /SUBEPITELIAL ESOF[ÁA]GICA/i],
  ['en fondo polipo de 13 mm polipectomia con asa caliente en curvatura mayor del cuerpo se observa ulcera de 9 milimetros forrest iia', /P[ÓO]LIPO G[ÁA]STRICO DE 13mm EN FONDO[^]*[ÚU]LCERA G[ÁA]STRICA DE 9mm EN CURVATURA MAYOR|[ÚU]LCERA G[ÁA]STRICA DE 9mm EN CURVATURA MAYOR[^]*P[ÓO]LIPO G[ÁA]STRICO DE 13mm EN FONDO/, /P[ÓO]LIPO[^\n]*CUERPO/],
  ['úlcera de 2 cm en bulbo forrest iic bulbo con erosiones en segunda porción duodenal tres angiectasias se tratan con argón plasma', /ANGIECTASIAS[^\n]*SEGUNDA PORCI[ÓO]N|SEGUNDA PORCI[ÓO]N[^\n]*ANGIECTASIAS/i, /erosiones[^\n.]*segunda porci[óo]n/i],
  ['en antro áreas de metaplasia intestinal en segunda porción duodenal se observa pólipo 0-IIa de 16 mm', /P[ÓO]LIPO DUODENAL[^\n]*16mm/, /P[ÓO]LIPO G[ÁA]STRICO/],
  ['esófago normal línea z a 38 cm hernia hiatal de 2 cm estómago con gastropatía eritematosa antral test de ureasa negativo duodeno normal', /l[íi]nea Z[^.\n]*38 ?cm[^]*HERNIA HIATAL[^\n]*2cm[^]*ERITEMATOSA/i, NADA],
  ['esófago normal en antro erosiones planas se toman biopsias protocolo sydney test de ureasa positivo bulbo y segunda porción normales', /erosiones planas en el antro[^]*UREASA: POSITIVO|EROSIONES G[ÁA]STRICAS EN ANTRO/i, /esofagitis/i],
  ['antro con eritema leve', /GASTROPAT[ÍI]A ERITEMATOSA/i, /autoinmune/i],
  ['cuerpo y antro eritematosos', /GASTROPAT[ÍI]A ERITEMATOSA/i, /autoinmune/i],
  ['se toman biopsias de cuerpo 4 control en 6 meses omeprazol 20 mg cada 12 horas por 8 semanas', /Cuerpo, 4 muestras[^]*Control en 6 meses[^]*Omeprazol 20 ?mg cada 12 horas/i, /Frasco 2/],
  ['transición escamocolumnar a 39 cm', /L[íi]nea Z a 39 ?cm/i, NADA]
];
var PARSE = function (L) { return L.map(function (l) { EndoUI.rapido.newReport(l[0]); var R = EndoUI.dictexamen.parse(l[1]), c = {}, q = R.items.map(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; return i.src + ' ' + (i.guess || []).join(' ') + ' ' + (i.r ? i.r.label : i.label || ''); }).join(' ¦ '); EndoUI.dictexamen.apply(R.items.filter(function (i) { return !i.low && i.kind !== 'cmd' && i.kind !== 'bad'; }), c); EndoUI.mapa.renderAll(); return { q: q, x: EndoUI.toText() }; }); };
async function dicta(t, ex, L) { await SININTRO(t); var r = await t.st(PARSE, L.map(function (l) { return [ex, l[0]]; })); r.forEach(function (o, i) { var l = L[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 80) + '»: '; t.ok(l[1].test(o.x + '\n' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[2].test(o.x), n + 'sobra ' + l[2] + ' → ' + (o.x.match(l[2]) || [''])[0]); }); }
module.exports = [
  { n: 477, nombre: 'Dictar colonoscopia de corrido, por comas o en minúsculas: cada hallazgo con su sitio, su técnica y lo que se deriva', run: function (t) { return dicta(t, 'colono', COLO); } },
  { n: 478, nombre: 'Dictar endoscopia alta: D2 y D3 son duodeno, «se resecan todos» es del último hallazgo y la distancia a la arcada va con lo suyo', run: function (t) { return dicta(t, 'eda', ALTA); } },
  { n: 479, nombre: 'Traer mi informe: textos en minúsculas o por renglones no cruzan sitios, técnicas ni frascos', run: function (t) { return trae(t, TRAE); } },
  { n: 480, nombre: 'Traer mi informe: endoscopia y colonoscopia en un mismo texto, con las indicaciones en medio', run: function (t) { return trae(t, DOS); } },
  { n: 481, nombre: 'Dictar colonoscopia sin decir «punto» ni «coma»: cada hallazgo, frasco e indicación por separado', run: function (t) { return dicta(t, 'colono', CORC); } },
  { n: 482, nombre: 'Dictar endoscopia alta sin decir «punto» ni «coma»: ningún sitio se cruza y nada se pierde', run: function (t) { return dicta(t, 'eda', CORE); } }
];
async function trae(t, TRAE) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var s = EndoUI.toText(); p.cierra(); return { q: q, s: s }; }); }, TRAE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = TRAE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 80) + '»: '; t.ok(l[1].test(o.s + '\npregunta: ' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.s.slice(0, 900)); t.ok(!l[2].test(o.s), n + 'sobra ' + l[2] + ' → ' + (o.s.match(l[2]) || [''])[0]); });
}

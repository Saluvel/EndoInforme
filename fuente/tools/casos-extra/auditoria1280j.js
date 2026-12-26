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
  ['Proctitis actínica con telangiectasias, se trata con argón', /arg[óo]n/i, NADA]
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
  ['ulcera de 2 cm. en antro forrest iii. cuerpo normal', /ANTRO[^\n]*FORREST III|FORREST III[^\n]*ANTRO/i, NADA]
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
  ['Colonoscopia. Pólipo de 20 mm en sigmoides resecado con EMR.\nRECOMENDACIONES\nControl en 3 años', /3 a[ñn]os/, NADA]
];
var PARSE = function (L) { return L.map(function (l) { EndoUI.rapido.newReport(l[0]); var R = EndoUI.dictexamen.parse(l[1]), c = {}, q = R.items.map(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; return i.src + ' ' + (i.guess || []).join(' ') + ' ' + (i.r ? i.r.label : i.label || ''); }).join(' ¦ '); EndoUI.dictexamen.apply(R.items.filter(function (i) { return !i.low && i.kind !== 'cmd' && i.kind !== 'bad'; }), c); EndoUI.mapa.renderAll(); return { q: q, x: EndoUI.toText() }; }); };
async function dicta(t, ex, L) { await SININTRO(t); var r = await t.st(PARSE, L.map(function (l) { return [ex, l[0]]; })); r.forEach(function (o, i) { var l = L[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 80) + '»: '; t.ok(l[1].test(o.x + '\n' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[2].test(o.x), n + 'sobra ' + l[2] + ' → ' + (o.x.match(l[2]) || [''])[0]); }); }
module.exports = [
  { n: 477, nombre: 'Dictar colonoscopia de corrido, por comas o en minúsculas: cada hallazgo con su sitio, su técnica y lo que se deriva', run: function (t) { return dicta(t, 'colono', COLO); } },
  { n: 478, nombre: 'Dictar endoscopia alta: D2 y D3 son duodeno, «se resecan todos» es del último hallazgo y la distancia a la arcada va con lo suyo', run: function (t) { return dicta(t, 'eda', ALTA); } },
  { n: 479, nombre: 'Traer mi informe: textos en minúsculas o por renglones no cruzan sitios, técnicas ni frascos', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var s = EndoUI.toText(); p.cierra(); return { q: q, s: s }; }); }, TRAE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = TRAE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 80) + '»: '; t.ok(l[1].test(o.s + '\npregunta: ' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.s.slice(0, 900)); t.ok(!l[2].test(o.s), n + 'sobra ' + l[2] + ' → ' + (o.s.match(l[2]) || [''])[0]); });
  } }
];

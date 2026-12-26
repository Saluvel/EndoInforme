// Módulo Duodeno: secciones `piloro` y `duodeno` + hallazgos (prefijo duo_)
(function () {
  'use strict';

  var LOCS = ['bulbo cara anterior', 'bulbo cara posterior', 'bulbo cara superior', 'bulbo cara inferior',
    'rodilla duodenal', 'segunda porción', 'papila mayor', 'papila menor', 'tercera porción'];

  var LOC_PH = {
    'rodilla duodenal': 'la rodilla duodenal',
    'segunda porción': 'la segunda porción duodenal',
    'papila mayor': 'la región de la papila mayor',
    'papila menor': 'la región de la papila menor',
    'tercera porción': 'la tercera porción duodenal'
  };

  function arr(x) {
    if (Array.isArray(x)) return x.filter(function (e) { return e !== undefined && e !== null && String(e).trim() !== ''; });
    if (x === undefined || x === null || String(x).trim() === '') return [];
    return [x];
  }

  // Frase de ubicación con artículo: "la cara anterior del bulbo duodenal y la segunda porción duodenal"
  function locPhrase(locs, h) {
    locs = arr(locs);
    if (!locs.length) return '';
    var faces = [], others = [];
    locs.forEach(function (l) {
      var m = /^bulbo cara (.+)$/.exec(l);
      if (m) faces.push(m[1]);
      else others.push(LOC_PH[l] || l);
    });
    var parts = [];
    if (faces.length === 4) parts.push('todas las caras del bulbo duodenal');
    else if (faces.length === 1) parts.push('la cara ' + faces[0] + ' del bulbo duodenal');
    else if (faces.length > 1) parts.push('las caras ' + h.list(faces) + ' del bulbo duodenal');
    return h.list(parts.concat(others));
  }
  function enLoc(locs, h) { var p = locPhrase(locs, h); return p ? 'en ' + p : ''; }
  // sin artículo inicial, para conclusiones
  function locConcl(locs, h) {
    return locPhrase(locs, h).replace(/^(la|las) /, '').replace(/ y (la|las) /g, ' y ').replace(/, (la|las) /g, ', ');
  }
  function capFirst(s, h) { return s ? h.cap(s) : ''; }
  // Estómago operado (revisor): sin píloro/duodeno en continuidad, no redactar texto normal de estas secciones
  // ---- noAvanza (helper común, copia idéntica en esofago.js, estomago.js y duodeno.js) ----
  // Último segmento alcanzado cuando el equipo no progresa: 'esofago' | 'estomago' | 'bulbo' | '' (sin limitación).
  // noAvanzaInfo(ctx) → { seg, por (frase: 'la estenosis esofágica'…), loc (ubicación del obstáculo), fid } o null.
  function noAvanzaInfo(ctx) {
    var S = (ctx && ctx.sections) || {}, V = (ctx && ctx.values) || {};
    var F = function (k) { return ((S[k] && S[k].findings) || []).filter(function (x) { return x && x.fid; }); };
    // dilatación endoscópica con paso del endoscopio: la estenosis deja de impedir el avance
    var dil = F('eda_proc').some(function (x) { return x.fid === 'tx_dilatacion' && (x.v || {}).resultado === 'paso'; });
    var r = null;
    F('esofago').some(function (x) {
      var v = x.v || {};
      if (x.fid === 'eso_estenosis' && v.paso === 'no' && !dil) r = { seg: 'esofago', por: 'la estenosis esofágica', loc: v.loc || '', fid: x.fid };
      else if (x.fid === 'les_neo_esofagica_avanzada' && v.estenosis === 'infranqueable' && !dil) r = { seg: 'esofago', por: 'la lesión tumoral esofágica', loc: v.loc || '', fid: x.fid };
      else if (x.fid === 'eso_cuerpo_extrano' && v.manejo === 'no') r = { seg: 'esofago', por: 'el sitio de impactación', loc: v.loc || '', fid: x.fid };
      // (EDA-1) otros obstáculos esofágicos infranqueables; obst = cómo se nombra en la descripción de la mucosa
      else if (dil) r = null;
      else if (x.fid === 'eso_schatzki' && v.paso === 'no') r = { seg: 'esofago', por: 'el anillo de Schatzki', loc: 'unión', fid: x.fid, obst: 'el anillo' };
      else if (x.fid === 'eso_membrana' && v.paso === 'no') r = { seg: 'esofago', por: 'la membrana esofágica', loc: v.loc || '', fid: x.fid, obst: 'la membrana' };
      else if (x.fid === 'eso_anastomosis' && v.estado === 'estenosis' && v.paso === 'no') r = { seg: 'esofago', por: 'la estenosis anastomótica', loc: '', fid: x.fid };
      else if (x.fid === 'x_eso_actinica' && (v.signos || []).indexOf('estenosis') >= 0 && v.paso === 'no') r = { seg: 'esofago', por: 'la estenosis actínica', loc: [].concat(v.locs || []).join(' '), fid: x.fid };
      else if (x.fid === 'eso_eoe' && v.anillos === '3') r = { seg: 'esofago', por: 'los anillos esofágicos', loc: 'unión', fid: x.fid, obst: 'los anillos' };
      return !!r;
    });
    if (r) return r;
    // (EDA-1) obstáculos gástricos: no se alcanza o no se franquea el píloro / la anastomosis (pre: el píloro no se evalúa)
    F('estomago').some(function (x) {
      var v = x.v || {};
      if (dil && x.fid !== 'x_volvulo_gastrico') r = null; // dilatada con paso
      else if (x.fid === 'les_neo_gastrica_avanzada' && v.estenosis === 'infranqueable') r = { seg: 'estomago', por: 'la lesión tumoral gástrica', loc: '', fid: x.fid, pre: true, pil: v.piloro === true };
      else if (x.fid === 'x_volvulo_gastrico' && v.manejo !== 'reducido' && v.piloro === false) r = { seg: 'estomago', por: 'el vólvulo gástrico', loc: '', fid: x.fid, pre: true, alc: true };
      else if (x.fid === 'est_billroth' && v.tipo === 'I' && v.permeable === false) r = { seg: 'estomago', por: 'la anastomosis gastroduodenal', loc: '', fid: x.fid };
      return !!r;
    });
    if (r) return r;
    var pv = (S.piloro && S.piloro.v) || V.piloro || {};
    if (pv.paso === 'no se franquea') return { seg: 'estomago', por: 'el píloro', loc: '', fid: '' };
    ['piloro', 'duodeno'].some(function (k) {
      return F(k).some(function (x) {
        var v = x.v || {};
        if (x.fid === 'duo_limitacion' && v.hasta === 'antro') r = { seg: 'estomago', por: 'el píloro', loc: '', fid: x.fid };
        else if (x.fid === 'duo_estenosis' && v.paso === 'no franqueable' && !dil) {
          var sit = v.sitio || (k === 'piloro' ? 'pilórica' : 'bulbar');
          r = /p[ií]l[oó]r/.test(sit) ? { seg: 'estomago', por: 'la estenosis ' + sit, loc: '', fid: x.fid } : { seg: 'bulbo', por: 'la estenosis ' + sit, loc: '', fid: x.fid };
        }
        return !!r;
      });
    });
    return r;
  }
  function noAvanzaDil(ctx) { return ((ctx && ctx.sections && ctx.sections.eda_proc && ctx.sections.eda_proc.findings) || []).some(function (x) { return x && x.fid === 'tx_dilatacion' && (x.v || {}).resultado === 'paso'; }); }
  function noAvanza(ctx) { var r = noAvanzaInfo(ctx); return r ? r.seg : ''; }
  // la segunda porción no se alcanzó: ni se biopsia ni lleva frasco
  function sinD2(ctx) {
    var S = (ctx && ctx.sections) || {}, d = S.duodeno || {}, L = [].concat(d.findings || [], (S.piloro || {}).findings || []);
    return noAvanza(ctx) === 'bulbo' || !!(d.v && d.v.alcance === 'bulbo') || L.some(function (x) { return x && x.fid === 'duo_limitacion' && /^(?:bulbo|rodilla)$/.test((x.v || {}).hasta || ''); });
  }
  function postQx(ctx) {
    var f = (ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    var ids = f.map(function (x) { return x && x.fid; });
    if (ids.indexOf('est_bypass') >= 0 || ids.indexOf('est_gastrectomia_total') >= 0) return 'excluido';
    if (((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (x) { return x && x.fid === 'eso_anastomosis' && x.v && x.v.tipo === 'esofagoyeyunal'; })) return 'excluido';
    var b = f.filter(function (x) { return x && x.fid === 'est_billroth'; })[0];
    if (b) return (b.v && b.v.tipo === 'I') ? 'BI' : 'BII';
    return '';
  }

  // =====================================================================
  // SECCIÓN PÍLORO
  // =====================================================================
  EndoApp.section({
    id: 'piloro', exam: 'eda', order: 40, title: 'Píloro',
    locations: ['píloro', 'canal pilórico', 'bulbo duodenal'],
    fields: [
      { id: 'forma', label: 'Forma', type: 'chips', default: 'centrado y redondo', options: [
        { v: 'centrado y redondo', label: 'Centrado y redondo', hint: 'Orificio central, circular, de bordes regulares (normal)' },
        { v: 'excéntrico', label: 'Excéntrico', hint: 'Orificio desplazado del eje del antro' },
        { v: 'deformado', label: 'Deformado', hint: 'Bordes irregulares por retracción cicatricial (secuela péptica)' },
        { v: 'estenótico', label: 'Estenótico', hint: 'Calibre reducido del canal pilórico' }
      ] },
      { id: 'permeable', label: 'Permeable', type: 'bool', default: true },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', default: 'fácil', options: [
        { v: 'fácil', label: 'Fácil' },
        { v: 'con dificultad', label: 'Con dificultad', hint: 'Requiere maniobras o presión para franquearlo' },
        { v: 'no se franquea', label: 'No se franquea', hint: 'No es posible el paso con el equipo utilizado' }
      ] }
    ],
    text: function (v, h, ctx) {
      v = v || {};
      var stop = noAvanzaInfo(ctx);
      if (stop && stop.seg === 'esofago' && !(ctx && ctx.hasFindings)) return h.sent('No se evalúa el píloro por no lograr franquear', stop.por);
      // (EDA-1) obstáculo gástrico antes del píloro (tumor, vólvulo)
      if (stop && stop.pre && !(ctx && ctx.hasFindings)) return stop.pil ? h.sent('Comprometido por', stop.por, 'descrita, que no permite el paso del equipo') : stop.alc ? 'No se logra alcanzar el píloro.' : h.sent('No se evalúa el píloro por no lograr franquear', stop.por);
      var forma = v.forma || '';
      var paso = v.paso || '';
      // equipo que no franquea el píloro: no afirmar "permeable"
      var perm = v.permeable !== false && !(stop && stop.seg === 'estomago');
      var hf = ctx && ctx.hasFindings;
      if (postQx(ctx) && !hf) return '';
      var adj = [];
      var formaDefault = !forma || forma === 'centrado y redondo';
      var pasoTxt = '';
      if (paso === 'con dificultad') pasoTxt = h.sent('Se franquea con dificultad');
      if (paso === 'no se franquea') pasoTxt = h.sent('No logra franquearse con el equipo utilizado');
      if (hf) {
        // Con hallazgos: solo lo que difiera de lo normal, para no contradecir
        if (!formaDefault) adj.push(forma);
        if (v.permeable === false) adj.push('no permeable');
        return h.join(adj.length ? h.sent('Píloro', h.list(adj)) : '', pasoTxt);
      }
      if (formaDefault) adj = ['centrado', 'redondo'];
      else adj = [forma];
      if (v.permeable === '' && forma === 'estenótico') perm = null; // no se dijo si pasa: no se afirma (v1.2.80)
      if (perm) adj.push(forma === 'estenótico' ? 'aunque permeable' : 'permeable');
      else if (v.permeable === false) adj.push('no permeable');
      var s1 = forma === 'estenótico' && perm ? h.sent('Estenótico, aunque permeable') : h.sent(h.list(adj));
      return h.join(s1, pasoTxt);
    },
    conclNormal: function () { return null; },
    concl: function (v, h, ctx) {
      v = v || {};
      if (ctx && ctx.hasFindings) return [];
      if (noAvanza(ctx) === 'esofago' || (noAvanzaInfo(ctx) || {}).pre) return [];
      var out = [];
      if (v.forma === 'estenótico') out.push('Píloro estenótico' + (v.permeable === false ? ', no permeable' : v.permeable === '' ? '' : ', permeable'));
      else if (v.forma === 'deformado') out.push('Píloro deformado');
      if (v.paso === 'no se franquea' && v.forma !== 'estenótico') out.push('Píloro no franqueable con el equipo utilizado');
      return out;
    }
  });

  // ---- coherencia texto base / hallazgos: qué tramos comprometen los hallazgos de la sección ----
  var D_NOMUC = ['duo_diverticulo', 'les_compresion_extrinseca', 'les_subepitelial', 'duo_limitacion', 'duo_parasitos', 'duo_papila_salida', 'duo_papila_eps', 'duo_papila_stent', 'duo_papila_calculo', 'duo_papila_prominente', 'duo_papilitis', 'hem_riesgo'];
  var D_PAP = /papila|ampul|periampular/;
  var D_VELL = ['duo_enteropatia', 'duo_linfangiectasias', 'duo_hnl', 'les_linfoma'];
  function cobertura(ctx, alc) {
    var fs = (ctx.sections && ctx.sections.duodeno && ctx.sections.duodeno.findings) || [];
    var r = { papila: false, vellos: false, limit: false, txt: '' };
    var tramos = alc === '3ª porción' ? ['bulbo', 'segunda', 'tercera'] : (alc === 'bulbo' ? ['bulbo'] : ['bulbo', 'segunda']);
    var hit = {}, unknown = false, nmuc = 0;
    fs.forEach(function (fi) {
      var v = fi.v || {}, id = fi.fid;
      if (/^duo_papila|duo_papilitis/.test(id) || id === 'les_spigelman') r.papila = true; // Spigelman describe la papila
      if (D_VELL.indexOf(id) >= 0) r.vellos = true;
      if (id === 'duo_limitacion') { r.limit = true; tramos = v.hasta === 'antro' || v.hasta === '' ? [] : ['bulbo']; }
      var t = [];
      ['loc', 'locs', 'ext', 'sitio', 'tipo', 'amp'].forEach(function (k) { var x = v[k]; if (Array.isArray(x)) t = t.concat(x); else if (typeof x === 'string') t.push(x); });
      var tt = t.join(' | ').toLowerCase();
      if (id === 'duo_diverticulo' ? v.tipo === 'periampular' : D_PAP.test(tt) && id !== 'les_adenoma_duodenal') r.papila = true;
      if (id === 'les_adenoma_duodenal' && v.tipo !== 'noamp') r.papila = true;
      if (D_NOMUC.indexOf(id) >= 0) return;
      nmuc++;
      var reg = [];
      if (/(^|[^t])bulb|rodilla/.test(tt) || id === 'duo_deformidad') reg.push('bulbo');
      if (/segunda|postbulbar|papila|ampul|rodilla/.test(tt)) reg.push('segunda');
      if (/tercera/.test(tt)) reg.push('tercera');
      if (id === 'duo_deformidad' || (id === 'duo_estenosis' && !/segunda|postbulbar/.test(tt))) reg = ['bulbo'];
      if (!reg.length) unknown = true;
      reg.forEach(function (x) { hit[x] = 1; });
    });
    if (ctx.nHall) { nmuc++; unknown = true; } // el hallazgo viene en el texto libre (v1.2.80)
    var NOM = { bulbo: 'bulbo', segunda: 'segunda', tercera: 'tercera' };
    if (!tramos.length) return r; // no se franquea el píloro: no se describe mucosa duodenal
    if (!nmuc) {
      r.txt = { 1: 'Mucosa bulbar de aspecto normal.', 2: 'Bulbo y segunda porción de aspecto normal.', 3: 'Bulbo, segunda y tercera porciones de aspecto normal.' }[tramos.length];
      return r;
    }
    // ubicación no precisada: la mucosa sana se describe después de los hallazgos (\u0001)
    if (unknown) { r.txt = '\u0001Resto de la mucosa duodenal de aspecto normal.'; return r; }
    var ok = tramos.filter(function (x) { return !hit[x]; });
    if (!ok.length) return r;
    if (ok.length === 1) r.txt = ok[0] === 'bulbo' ? 'Bulbo duodenal de aspecto normal.' : 'Mucosa de la ' + NOM[ok[0]] + ' porción duodenal de aspecto normal.';
    else r.txt = ok[0] === 'bulbo' ? 'Bulbo y ' + (ok.length === 3 ? 'segunda y tercera porciones' : NOM[ok[1]] + ' porción') + ' de aspecto normal.' : 'Mucosa de la segunda y tercera porciones duodenales de aspecto normal.';
    // hallazgo bulbar con porciones distales normales: se nombra primero el bulbo (orden anatómico bulbo → 2ª porción)
    // (el marcador \u0001 le indica al motor que lo que sigue va DESPUÉS de los hallazgos)
    if (hit.bulbo && ok[0] !== 'bulbo' && r.txt) r.txt = '\u0001' + r.txt;
    return r;
  }

  // =====================================================================
  // SECCIÓN DUODENO
  // =====================================================================
  EndoApp.section({
    id: 'duodeno', exam: 'eda', order: 50, title: 'Duodeno',
    locations: LOCS,
    fields: [
      { id: 'alcance', label: 'Alcance', type: 'chips', default: '2ª porción', options: [
        { v: '2ª porción', label: 'Hasta 2ª porción', hint: 'Exploración estándar hasta segunda porción duodenal' },
        { v: '3ª porción', label: 'Hasta 3ª porción', hint: 'Exploración extendida hasta tercera porción' },
        { v: 'bulbo', label: 'Solo bulbo', hint: 'Examen incompleto: agregar hallazgo de limitación con el motivo' }
      ] },
      { id: 'papila', label: 'Papila mayor de aspecto normal', type: 'bool', default: true,
        hint: 'Desactivar si se describe un hallazgo papilar', show: function (v) { return v.alcance !== 'bulbo'; } },
      { id: 'inmersion', label: 'Inmersión en agua (vellosidades)', type: 'bool', default: false,
        hint: 'Técnica de inmersión en agua para evaluar el patrón vellositario' },
      { id: 'vellos', label: 'Vellosidades', type: 'chips', default: 'normales', show: function (v) { return v.inmersion !== false; }, options: [
        { v: 'normales', label: 'Normales', hint: 'Vellosidades digitiformes, altas y uniformes' },
        { v: 'atrofia parcial', label: 'Atrofia parcial', hint: 'Vellosidades acortadas/engrosadas o ausentes en parches' },
        { v: 'atrofia total', label: 'Atrofia total', hint: 'Ausencia de vellosidades visibles, superficie plana' }
      ] }
    ],
    text: function (v, h, ctx) {
      v = v || {};
      var hf = ctx && ctx.hasFindings;
      var stop = noAvanzaInfo(ctx);
      if (stop && (stop.seg === 'esofago' || stop.seg === 'estomago') && !hf) return h.sent('No se evalúa el duodeno por no lograr franquear', stop.por);
      var qx = postQx(ctx);
      if ((qx === 'excluido' || qx === 'BII') && !hf) return '';
      var stopB = !!(stop && stop.seg === 'bulbo');
      var alc = stopB ? 'bulbo' : (v.alcance || '2ª porción');
      var inm = v.inmersion !== false;
      var vel = v.vellos || '';
      var atrof = inm && /atrofia/.test(vel);
      var s = [];
      var tramo = alc === '3ª porción' ? 'bulbo, segunda y tercera porciones' : (alc === 'bulbo' ? 'bulbo duodenal' : 'bulbo y segunda porción');
      if (alc === '3ª porción') s.push(h.sent('Se progresa hasta tercera porción duodenal'));
      if (alc === 'bulbo' && !stopB) s.push(h.sent('Se explora únicamente el bulbo duodenal, sin lograr progresar a segunda porción'));
      var cov = hf ? cobertura(ctx, alc) : null;
      if (hf) { if (cov.txt) s.push(atrof ? cov.txt.replace(/de aspecto normal\./, 'sin lesiones macroscópicas bajo luz blanca.') : cov.txt); }
      else if (atrof) s.push(h.sent(h.cap(tramo), 'sin lesiones macroscópicas bajo luz blanca'));
      else if (alc === 'bulbo') s.push(h.sent('Mucosa bulbar de aspecto normal'));
      else s.push(h.sent(h.cap(tramo), 'de aspecto normal'));
      if (stopB) { /* va después de los hallazgos (ver más abajo) */ }
      else if (alc !== 'bulbo' && v.papila !== false && !(cov && (cov.papila || cov.limit))) s.push(h.sent('Papila mayor de características habituales'));
      if (inm) {
        if (vel === 'normales') { if (!(cov && cov.vellos)) s.push(h.sent('Bajo técnica de inmersión en agua, las vellosidades se observan de aspecto normal')); }
        else if (vel === 'atrofia parcial') s.push(h.sent('Bajo técnica de inmersión en agua se aprecian vellosidades acortadas y engrosadas, de distribución parcheada, de aspecto endoscópico de atrofia vellositaria parcial'));
        else if (vel === 'atrofia total') s.push(h.sent('Bajo técnica de inmersión en agua se aprecia ausencia de vellosidades visibles y superficie mucosa plana, de aspecto endoscópico de atrofia vellositaria total'));
        else s.push(h.sent('Se realiza técnica de inmersión en agua para evaluación del patrón vellositario'));
      }
      if (stopB) { var nsb = h.sent('No se evalúan la segunda porción ni la papila mayor por no lograr franquear', stop.por); s.push(s.join(' ').indexOf('\u0001') >= 0 ? nsb : '\u0001' + nsb); }
      return h.join.apply(null, s);
    },
    conclNormal: function () { return null; },
    concl: function (v, h, ctx) {
      v = v || {};
      var out = [], vell = true;
      var stC = noAvanza(ctx);
      if ((stC === 'esofago' || stC === 'estomago') && !(ctx && ctx.hasFindings)) return []; // (EDA-1) duodeno no evaluado
      if (ctx && ctx.hasFindings) {
        // con hallazgos solo se conserva la atrofia vellositaria vista en inmersión (salvo que un hallazgo ya describa las vellosidades)
        var dfs = (ctx.sections && ctx.sections.duodeno && ctx.sections.duodeno.findings) || [];
        vell = !dfs.some(function (fi) { return fi && D_VELL.indexOf(fi.fid) >= 0; });
      }
      if (vell && v.inmersion !== false && v.vellos === 'atrofia parcial') out.push('Mucosa duodenal de aspecto endoscópico de atrofia vellositaria parcial (inmersión en agua); se sugieren biopsias');
      if (vell && v.inmersion !== false && v.vellos === 'atrofia total') out.push('Mucosa duodenal de aspecto endoscópico de atrofia vellositaria total (inmersión en agua); se sugieren biopsias');
      if (v.alcance === 'bulbo' && !(ctx && ctx.hasFindings && ['duodeno', 'piloro'].some(function (k) { return ((ctx.sections && ctx.sections[k] && ctx.sections[k].findings) || []).some(function (x) { return x && x.fid === 'duo_limitacion'; }); })) && !stC) out.push('Examen incompleto: exploración duodenal limitada al bulbo');
      return out;
    }
  });

  // =====================================================================
  // HALLAZGOS
  // =====================================================================
  var G_MUC = 'Duodenitis y erosiones';
  var G_PEP = 'Deformidad y estenosis';
  var G_ENT = 'Enteropatía y mucosa';
  var G_NOD = 'Nódulos y divertículos';
  var G_PAP = 'Papila';
  var G_LIM = 'Limitación del examen';

  var EXT_OPTS = [
    { v: 'bulbar', label: 'Bulbar', hint: 'Limitada al bulbo duodenal' },
    { v: 'postbulbar', label: 'Postbulbar', hint: 'Segunda porción y distal' },
    { v: 'bulbar y postbulbar', label: 'Bulbar y postbulbar', hint: 'Compromiso difuso' }
  ];
  function extPhrase(ext) {
    if (ext === 'postbulbar') return 'en la segunda porción duodenal';
    if (ext === 'bulbar y postbulbar') return 'en el bulbo y la segunda porción duodenal';
    if (ext === 'bulbar') return 'en el bulbo duodenal';
    return 'en el duodeno';
  }

  // ---- Duodenitis
  EndoApp.finding({
    id: 'duo_duodenitis', label: 'Duodenitis', group: G_MUC, where: ['duodeno'],
    keywords: 'duodenitis eritematosa erosiva bulbitis eritema',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'eritematosa', options: [
        { v: 'eritematosa', label: 'Eritematosa', hint: 'Eritema y edema sin pérdida de sustancia' },
        { v: 'erosiva', label: 'Erosiva', hint: 'Erosiones planas con fibrina sobre mucosa eritematosa' }
      ] },
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'bulbar', options: EXT_OPTS },
      { id: 'grado', label: 'Intensidad', type: 'chips', default: 'leve', options: ['leve', 'moderada', 'severa'] },
      { id: 'patron', label: 'Distribución', type: 'chips', default: 'parcheada', options: ['parcheada', 'difusa'] }
    ],
    text: function (v, h) {
      var base = v.tipo === 'erosiva'
        ? 'mucosa eritematosa y edematosa con erosiones planas cubiertas de fibrina'
        : 'mucosa eritematosa y edematosa';
      return h.join(
        h.sent(h.cap(extPhrase(v.ext)), 'se observa', base + h.opt(v.patron, ', de distribución '),
          v._tal ? '' : ', sin estigmas de sangrado reciente'),
        h.sent('Hallazgo compatible con duodenitis', v.tipo || '', v.grado || ''));
    },
    concl: function (v, h) {
      return h.sent('Duodenitis', v.tipo || '', v.ext || '', v.grado || '').replace(/\.$/, '');
    },
    biopsy: function (v) { return 'duodeno ' + (v.ext || '') + ' (duodenitis)'; }
  });

  // ---- Erosiones
  EndoApp.finding({
    id: 'duo_erosiones', label: 'Erosiones duodenales', group: G_MUC, where: ['duodeno'],
    keywords: 'erosiones erosion duodenal bulbar fibrina',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'locs', default: ['bulbo cara anterior'] },
      { id: 'n', label: 'Número', type: 'chips', default: 'escasas', options: [
        { v: 'única', label: 'Única' },
        { v: 'escasas', label: 'Escasas', hint: 'Menos de 5' },
        { v: 'múltiples', label: 'Múltiples', hint: '5 o más' }
      ] },
      { id: 'forma', label: 'Aspecto', type: 'chips', default: 'planas', options: [
        { v: 'planas', label: 'Planas', hint: 'Pérdida de sustancia superficial cubierta de fibrina' },
        { v: 'elevadas', label: 'Elevadas (varioliformes)', hint: 'Centro deprimido con halo edematoso elevado' }
      ] },
      { id: 'size', label: 'Tamaño máx.', type: 'size', default: '' },
      { id: 'estigmas', label: 'Hematina', type: 'bool', default: false, hint: 'Puntos de hematina en su base' }
    ],
    text: function (v, h) {
      var unica = v.n === 'única';
      var noun = unica ? 'una erosión' : (h.opt(v.n, '', ' ') + 'erosiones');
      var forma = v.forma ? (unica ? v.forma.replace(/s$/, '') : v.forma) : '';
      var sz = h.has(v.size) ? (unica ? 'de aprox. ' : 'la mayor de aprox. ') + h.mm(v.size) : '';
      var cub = unica ? 'cubierta de fibrina' : 'cubiertas de fibrina';
      var est = v.estigmas ? (unica ? 'con puntos de hematina en su base' : 'algunas con puntos de hematina en su base') : 'sin estigmas de sangrado reciente';
      var where = enLoc(v.loc, h) || 'en el bulbo duodenal';
      return h.sent(h.cap(where), unica ? 'se observa' : 'se observan', noun, forma + ',', sz ? sz + ',' : '', cub + ',', est);
    },
    concl: function (v, h) {
      var l = locConcl(v.loc, h);
      l = l.replace(/ del bulbo duodenal/g, ' del bulbo').replace(/ porción duodenal/g, ' porción');
      return v.n === 'única' ? 'Erosión duodenal' + (l ? ' en ' + l : '') : 'Erosiones duodenales' + (l ? ' en ' + l : '');
    },
    biopsy: function (v, h) { return 'erosiones duodenales' + (locConcl(v.loc, h) ? ' (' + locConcl(v.loc, h) + ')' : ''); }
  });

  // ---- Deformidad bulbar cicatricial
  EndoApp.finding({
    id: 'duo_deformidad', label: 'Deformidad bulbar cicatricial', group: G_PEP, where: ['duodeno', 'piloro'],
    keywords: 'deformidad bulbar cicatricial pseudodiverticulos retraccion secuela peptica',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'cicatricial', options: [
        { v: 'cicatricial', label: 'Retracción cicatricial', hint: 'Convergencia de pliegues hacia cicatriz, secuela de úlcera' },
        { v: 'pseudodivertículos', label: 'Con pseudodivertículos', hint: 'Saculaciones entre cicatrices (bulbo en "trébol")' }
      ] },
      { id: 'grado', label: 'Grado', type: 'chips', default: 'leve', options: ['leve', 'moderada', 'severa'] },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', default: 'sin dificultad', options: [
        { v: 'sin dificultad', label: 'Sin dificultad' },
        { v: 'con dificultad', label: 'Con dificultad' },
        { v: 'no franqueable', label: 'No franqueable' }
      ] }
    ],
    text: function (v, h, ctx) {
      var pseudo = v.tipo === 'pseudodivertículos';
      // úlcera activa descrita en bulbo/píloro (no cicatriz Sakita-Miwa S1/S2): no decir "sin úlcera activa"
      var S = (ctx && ctx.sections) || {}, ulc = ['duodeno', 'piloro'].some(function (k) { return ((S[k] && S[k].findings) || []).some(function (fi) { var u = (fi && fi.v) || {}; return fi && fi.fid === 'hem_ulcera' && (!/^S[12]$/.test(u.sakita || '') || /^(Ia|Ib|IIa|IIb)$/.test(u.forrest || '')); }); });
      var paso = v.paso === 'no franqueable' ? 'Impide el paso del equipo hacia segunda porción' : (v.paso ? 'Permite el paso del equipo ' + v.paso : '');
      return h.join(h.sent('Se observa deformidad', v.grado || '', 'del bulbo duodenal por retracción cicatricial, secuela de enfermedad ulcerosa péptica',
        pseudo ? ', con formación de pseudodivertículos' : '', ulc ? '' : ', sin úlcera activa'), h.sent(paso));
    },
    concl: function (v, h) {
      return 'Deformidad bulbar cicatricial' + (v.grado ? ' ' + v.grado : '') + (v.tipo === 'pseudodivertículos' ? ' con pseudodivertículos' : '');
    }
  });

  // ---- Estenosis pilórica / bulbar
  EndoApp.finding({
    id: 'duo_estenosis', label: 'Estenosis pilórica / bulbar', group: G_PEP, where: ['piloro', 'duodeno'],
    keywords: 'estenosis pilorica bulbar obstruccion salida gastrica peptica neoplasica',
    fields: [
      { id: 'sitio', label: 'Sitio', type: 'chips', default: '', hint: 'Vacío = según sección (píloro → pilórica; duodeno → bulbar)', options: [
        { v: 'pilórica', label: 'Pilórica' },
        { v: 'píloro-bulbar', label: 'Píloro-bulbar' },
        { v: 'bulbar', label: 'Bulbar' },
        { v: 'postbulbar', label: 'Postbulbar' }
      ] },
      { id: 'etio', label: 'Aspecto', type: 'chips', default: 'péptica', options: [
        { v: 'péptica', label: 'Péptica (cicatricial)', hint: 'Mucosa lisa, fibrosis y retracción, sin masa' },
        { v: 'péptica activa', label: 'Péptica con úlcera activa', hint: 'Estenosis con úlcera y edema inflamatorio' },
        { v: 'neoplásica', label: 'Neoplásica', hint: 'Mucosa irregular, friable, infiltrada o con masa' },
        { v: 'extrínseca', label: 'Compresión extrínseca', hint: 'Mucosa normal, compresión externa' },
        { v: 'indeterminada', label: 'Indeterminada' }
      ] },
      { id: 'diam', label: 'Lumen residual', type: 'size', default: '' },
      { id: 'paso', label: 'Paso del equipo', type: 'chips', default: 'no franqueable', options: [
        { v: 'sin dificultad', label: 'Franqueable sin dificultad' },
        { v: 'con dificultad', label: 'Franqueable con dificultad' },
        { v: 'ultrafino', label: 'Solo con equipo ultrafino', hint: 'Franqueable con endoscopio ultrafino / pediátrico' },
        { v: 'no franqueable', label: 'No franqueable' }
      ] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false }
    ],
    text: function (v, h, ctx) {
      var sitio = v.sitio || (ctx && ctx.section === 'piloro' ? 'pilórica' : 'bulbar');
      var asp = {
        'péptica': 'de aspecto péptico cicatricial, con mucosa lisa y retracción fibrosa',
        'péptica activa': 'de aspecto péptico, con úlcera activa y edema inflamatorio asociado',
        'neoplásica': 'de aspecto neoplásico, con mucosa irregular, friable e infiltrada',
        'extrínseca': 'secundaria a compresión extrínseca, con mucosa de aspecto normal',
        'indeterminada': 'de etiología indeterminada'
      }[v.etio] || '';
      var lumen = h.has(v.diam) ? 'lumen residual estimado de aprox. ' + h.mm(v.diam) : '';
      var paso = {
        'sin dificultad': 'que permite el paso del equipo sin dificultad',
        'con dificultad': 'que permite el paso del equipo con dificultad',
        'ultrafino': 'que no permite el paso del equipo estándar, logrando franquearse con equipo ultrafino',
        'no franqueable': (noAvanzaDil(ctx) ? 'que inicialmente no permite el paso del equipo' : 'que no permite el paso del equipo')
      }[v.paso] || '';
      var s2 = lumen ? h.sent(h.cap(lumen), paso ? ', ' + paso : '') : (paso ? h.sent(h.cap(paso.replace(/^que /, ''))) : '');
      return h.join(
        h.sent('Se observa estenosis', sitio, asp),
        s2,
        v.biopsia ? h.sent('Se toman biopsias de los bordes de la estenosis') : '');
    },
    concl: function (v, h, ctx) {
      var sitio = v.sitio || (ctx && ctx.section === 'piloro' ? 'pilórica' : 'bulbar');
      var etio = { 'péptica': 'de aspecto péptico', 'péptica activa': 'péptica con úlcera activa', 'neoplásica': 'de aspecto neoplásico', 'extrínseca': 'por compresión extrínseca', 'indeterminada': '' }[v.etio] || '';
      var paso = { 'no franqueable': 'no franqueable', 'ultrafino': 'franqueable solo con equipo ultrafino', 'con dificultad': 'franqueable con dificultad', 'sin dificultad': '' }[v.paso] || '';
      return ['Estenosis ' + sitio + (etio ? ' ' + etio : ''), paso].filter(Boolean).join(', ');
    },
    biopsy: function (v, h, ctx) { return 'bordes de estenosis ' + (v.sitio || (ctx && ctx.section === 'piloro' ? 'pilórica' : 'bulbar')); }
  });

  // ---- Enteropatía / celiaquía
  EndoApp.finding({
    id: 'duo_enteropatia', label: 'Signos de enteropatía (celiaquía)', group: G_ENT, where: ['duodeno'],
    keywords: 'celiaquia celiaca enteropatia festoneado scalloping mosaico atrofia vellositaria fisuras',
    fields: [
      { id: 'signos', label: 'Signos', type: 'multi', default: ['festoneado de pliegues', 'disminución de pliegues'], wide: true, options: [
        { v: 'festoneado de pliegues', label: 'Festoneado (scalloping)', hint: 'Muescas regulares en el borde de los pliegues' },
        { v: 'disminución de pliegues', label: 'Disminución de pliegues', hint: 'Pliegues escasos o aplanados' },
        { v: 'pérdida de pliegues', label: 'Pérdida de pliegues', hint: 'Ausencia de pliegues con insuflación mínima' },
        { v: 'patrón en mosaico', label: 'Patrón en mosaico', hint: 'Superficie nodular en "empedrado" por surcos' },
        { v: 'fisuras', label: 'Fisuras', hint: 'Surcos lineales que dan aspecto agrietado' },
        { v: 'nodularidad', label: 'Nodularidad', hint: 'Micronodularidad difusa de la mucosa' },
        { v: 'atrofia vellositaria', label: 'Atrofia vellositaria', hint: 'Vellosidades ausentes o acortadas' },
        { v: 'atrofia vellositaria en inmersión', label: 'Atrofia vellositaria (inmersión)', hint: 'Vellosidades ausentes o acortadas bajo inmersión en agua' }
      ] },
      { id: 'loc', label: 'Ubicación', type: 'locs', default: ['segunda porción'] },
      { id: 'biopsias', label: 'Biopsias', type: 'chips', default: 'tomadas', options: [
        { v: 'tomadas', label: 'Se toman', hint: 'Bulbo 1-2 y segunda porción 4, en frascos separados' },
        { v: 'sugeridas', label: 'Se sugieren', hint: 'Recomendar biopsias en examen dirigido' },
        { v: 'no', label: 'No' }
      ] }
    ],
    text: function (v, h, ctx) {
      var all = arr(v.signos), solo = sinD2(ctx);
      var pl = all.indexOf('pérdida de pliegues') >= 0 ? 'pérdida de pliegues' : (all.indexOf('disminución de pliegues') >= 0 ? 'disminución del número de pliegues' : '');
      var fest = all.indexOf('festoneado de pliegues') >= 0;
      var signos = [];
      if (pl && fest) signos.push(pl === 'pérdida de pliegues' ? 'pérdida casi completa de pliegues, con festoneado (scalloping) de los remanentes' : 'disminución del número de pliegues, con festoneado (scalloping) de sus bordes');
      else if (pl) signos.push(pl);
      else if (fest) signos.push('festoneado (scalloping) de los pliegues');
      all.forEach(function (x) {
        if (x === 'patrón en mosaico') signos.push('patrón en mosaico de la superficie mucosa');
        if (x === 'fisuras') signos.push('fisuras');
        if (x === 'nodularidad') signos.push('micronodularidad');
        if (x === 'atrofia vellositaria' && all.indexOf('atrofia vellositaria en inmersión') < 0) signos.push('aspecto endoscópico de atrofia vellositaria');
      });
      var atrof = arr(v.signos).indexOf('atrofia vellositaria en inmersión') >= 0;
      var where = enLoc(v.loc, h) || 'en el duodeno';
      var s1 = signos.length
        ? h.sent(h.cap(where), 'se observa', h.list(signos))
        : '';
      var s2 = atrof ? h.sent(signos.length ? 'Bajo técnica de inmersión en agua se aprecia, además, aspecto endoscópico de atrofia vellositaria' : h.cap(where) + ', bajo técnica de inmersión en agua, se aprecia aspecto endoscópico de atrofia vellositaria') : '';
      var s3 = (signos.length || atrof) ? h.sent('Hallazgos sugerentes de enteropatía, a descartar enfermedad celíaca')
        : h.sent(h.cap(where), 'se observan signos endoscópicos sugerentes de enteropatía, a descartar enfermedad celíaca');
      var s4 = '';
      if (v.biopsias === 'tomadas') s4 = h.sent(solo ? 'Se toman biopsias del bulbo duodenal' : 'Se toman biopsias duodenales según protocolo: bulbo (1-2 muestras) y segunda porción (4 muestras), en frascos separados');
      if (v.biopsias === 'sugeridas') s4 = h.sent('Se sugiere toma de biopsias duodenales: bulbo (1-2 muestras) y segunda porción (4 muestras), en frascos separados');
      return h.join(s1, s2, s3, s4);
    },
    concl: function (v) {
      var b = v.biopsias === 'tomadas' ? '; se toman biopsias' : (v.biopsias === 'sugeridas' ? '; se sugieren biopsias' : '');
      return 'Signos endoscópicos de enteropatía duodenal, sospecha de enfermedad celíaca' + b;
    },
    // dos frascos con los mismos rótulos que la sugerencia del motor (bulbo 1-2 + D2 4), para no duplicarlos
    frascos: function (v, h, ctx) { return v && v.biopsias === 'tomadas' ? [['bulbo duodenal', 2]].concat(sinD2(ctx) ? [] : [['segunda porción duodenal', 4]]) : []; },
    biopsy: function (v, h, ctx) { return sinD2(ctx) ? 'bulbo duodenal' : 'segunda porción duodenal'; }
  });

  // ---- Linfangiectasias
  EndoApp.finding({
    id: 'duo_linfangiectasias', label: 'Linfangiectasias', group: G_ENT, where: ['duodeno'],
    keywords: 'linfangiectasia puntos blanquecinos blancos vellosidades',
    fields: [
      { id: 'dist', label: 'Distribución', type: 'chips', default: 'dispersas', options: [
        { v: 'aisladas', label: 'Aisladas' },
        { v: 'dispersas', label: 'Dispersas' },
        { v: 'difusas', label: 'Difusas', hint: 'Compromiso extenso; considerar linfangiectasia intestinal' }
      ] },
      { id: 'loc', label: 'Ubicación', type: 'locs', default: ['segunda porción'] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var where = enLoc(v.loc, h) || 'en el duodeno';
      var dist = { 'aisladas': 'aislados', 'dispersas': 'dispersos', 'difusas': 'de distribución difusa' }[v.dist] || '';
      return h.join(
        h.sent(h.cap(where), 'se observan puntos blanquecinos de 1-2 mm', dist, 'en el extremo de las vellosidades, compatibles con linfangiectasias'),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h) { return 'Linfangiectasias duodenales' + (v.dist ? ' ' + v.dist : ''); },
    biopsy: function () { return 'duodeno (linfangiectasias)'; }
  });

  // ---- Hiperplasia nodular linfoide
  EndoApp.finding({
    id: 'duo_hnl', label: 'Hiperplasia nodular linfoide', group: G_ENT, where: ['duodeno'],
    keywords: 'hiperplasia nodular linfoide nodulos linfoides nodularidad',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'locs', default: ['bulbo cara anterior', 'bulbo cara posterior'] },
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'focal', options: ['focal', 'difusa'] },
      { id: 'size', label: 'Tamaño nódulos', type: 'chips', default: '2-5 mm', options: [
        { v: 'menores de 2 mm', label: '< 2 mm' }, { v: '2-5 mm', label: '2-5 mm' }, { v: 'hasta 10 mm', label: 'hasta 10 mm' }
      ] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var where = enLoc(v.loc, h) || 'en el duodeno';
      return h.join(
        h.sent(h.cap(where), 'se observan múltiples nódulos', v.size ? (/^menores/.test(v.size) ? v.size : 'de ' + v.size) : '', ', de superficie lisa y cubiertos por mucosa de aspecto normal',
          v.ext ? ', de distribución ' + v.ext : '', ', sugerentes de hiperplasia nodular linfoide'),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function () { return 'Hiperplasia nodular linfoide duodenal'; },
    biopsy: function (v, h) { return 'nódulos duodenales' + (locConcl(v.loc, h) ? ' (' + locConcl(v.loc, h) + ')' : ''); }
  });

  // ---- Hiperplasia de glándulas de Brunner
  EndoApp.finding({
    id: 'duo_brunner', label: 'Hiperplasia de glándulas de Brunner (nódulo)', group: G_NOD, where: ['duodeno'],
    keywords: 'brunner nodulo bulbar brunneroma hamartoma subepitelial',
    numbered: true,
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'bulbo cara anterior' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'n', label: 'Número', type: 'chips', default: 'único', options: ['único', 'múltiples'] },
      { id: 'morf', label: 'Morfología', type: 'chips', default: 'sésil', options: [
        { v: 'sésil', label: 'Sésil' },
        { v: 'pediculado', label: 'Pediculado', hint: 'Brunneroma pediculado' },
        { v: 'umbilicado', label: 'Umbilicado', hint: 'Depresión central (orificio glandular)' }
      ] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var mult = v.n === 'múltiples';
      var where = enLoc(v.loc, h) || 'en el bulbo duodenal';
      var morf = v.morf === 'umbilicado' ? 'sésil con umbilicación central' : (v.morf || '');
      var noun = mult ? 'múltiples lesiones nodulares' + (morf ? ' ' + (morf === 'sésil' ? 'sésiles' : (morf === 'pediculado' ? 'pediculadas' : morf.replace('sésil con', 'sésiles con'))) : '')
        : 'lesión nodular' + (morf ? ' ' + (morf === 'pediculado' ? 'pediculada' : morf) : '');
      var sz = h.has(v.size) ? (mult ? 'la mayor de aprox. ' : 'de aprox. ') + h.mm(v.size) : '';
      return h.join(
        h.sent(h.cap(where), mult ? 'se aprecian' : 'se aprecia', noun, h.tag(v), sz ? ', ' + sz : '',
          mult ? ', cubiertas por mucosa de aspecto normal' : ', cubierta por mucosa de aspecto normal',
          mult ? ', sugerentes de hiperplasia de glándulas de Brunner' : ', sugerente de hiperplasia de glándulas de Brunner'),
        v.biopsia ? h.sent('Se toman biopsias') : '');
    },
    concl: function (v, h) {
      var l = locConcl(v.loc, h);
      var m = v.n === 'múltiples';
      return (m ? 'Nódulos' : 'Nódulo') + (h.has(v.size) ? ' de ' + h.mm(v.size) : '') + (l ? ' en ' + l : ' duodenal') +
        (m ? ' sugerentes' : ' sugerente') + ' de hiperplasia de glándulas de Brunner' + (h.tag(v) ? ' ' + h.tag(v) : '');
    },
    biopsy: function (v, h) { return 'nódulo duodenal' + (locConcl(v.loc, h) ? ', ' + locConcl(v.loc, h) : '') + (h.tag(v) ? ' ' + h.tag(v) : ''); }
  });

  // ---- Divertículo duodenal
  EndoApp.finding({
    id: 'duo_diverticulo', label: 'Divertículo duodenal', group: G_NOD, where: ['duodeno'],
    keywords: 'diverticulo duodenal periampular yuxtapapilar boix lemmel',
    fields: [
      { id: 'tipo', label: 'Ubicación', type: 'chips', default: 'periampular', options: [
        { v: 'periampular', label: 'Periampular', hint: 'Dentro de 2-3 cm de la papila mayor' },
        { v: 'segunda porción', label: '2ª porción (no periampular)' },
        { v: 'tercera porción', label: '3ª porción' },
        { v: 'bulbo', label: 'Bulbo' }
      ] },
      { id: 'boix', label: 'Clasificación de Boix', type: 'chips', default: '', show: function (v) { return v.tipo === 'periampular' || !v.tipo; }, options: [
        { v: '1', label: 'Tipo 1', hint: 'Papila intradiverticular (dentro del divertículo)' },
        { v: '2', label: 'Tipo 2', hint: 'Papila en el borde del divertículo' },
        { v: '3', label: 'Tipo 3', hint: 'Papila fuera del divertículo, en su vecindad (yuxtapapilar)' }
      ] },
      { id: 'size', label: 'Diámetro', type: 'size', default: '' },
      { id: 'contenido', label: 'Restos alimentarios', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var where = {
        'periampular': 'En la segunda porción duodenal',
        'segunda porción': 'En la segunda porción duodenal',
        'tercera porción': 'En la tercera porción duodenal',
        'bulbo': 'En el bulbo duodenal'
      }[v.tipo] || 'En el duodeno';
      var boixTxt = {
        '1': ', con papila mayor intradiverticular (Boix tipo 1)',
        '2': ', con papila mayor ubicada en su borde (Boix tipo 2)',
        '3': ', con papila mayor ubicada en su vecindad, fuera del divertículo (yuxtapapilar, Boix tipo 3)'
      }[(v.tipo === 'periampular' || !v.tipo) ? v.boix : ''] || '';
      var sz = h.has(v.size) ? 'de aprox. ' + h.mm(v.size) : '';
      var cont = v.contenido ? 'de cuello amplio, con restos alimentarios en su interior' : 'de cuello amplio y fondo limpio';
      var adj = v.tipo === 'periampular' ? 'periampular' : '';
      return h.sent(where, 'se observa divertículo', adj, sz, (adj || sz) ? ', ' + cont : cont, boixTxt);
    },
    concl: function (v) {
      var adj = { 'periampular': 'periampular', 'segunda porción': 'de segunda porción', 'tercera porción': 'de tercera porción', 'bulbo': 'bulbar' }[v.tipo] || '';
      var b = (v.tipo === 'periampular' || !v.tipo) && v.boix ? ' (Boix tipo ' + v.boix + ')' : '';
      return 'Divertículo duodenal' + (adj ? ' ' + adj : '') + b;
    }
  });

  // ---- Papila: prominente / abombada
  EndoApp.finding({
    id: 'duo_papila_prominente', label: 'Papila prominente / abombada', group: G_PAP, where: ['duodeno'],
    keywords: 'papila prominente abombada protruida coledocolitiasis',
    fields: [
      { id: 'tipo', label: 'Aspecto', type: 'chips', default: 'prominente', options: [
        { v: 'prominente', label: 'Prominente', hint: 'Papila de mayor tamaño, mucosa normal' },
        { v: 'abombada', label: 'Abombada', hint: 'Protrusión del infundíbulo/techo; sugiere obstáculo distal' }
      ] },
      { id: 'mucosa', label: 'Mucosa de aspecto normal', type: 'bool', default: true },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' }
    ],
    text: function (v, h) {
      var desc = v.tipo === 'abombada' ? 'abombada, con protrusión de su techo' : (v.tipo || 'prominente');
      var sz = h.has(v.size) ? 'de aprox. ' + h.mm(v.size) : '';
      return h.sent('Papila mayor', desc, sz ? ', ' + sz : '', v.mucosa !== false ? ', cubierta por mucosa de aspecto normal' : ', con mucosa de aspecto alterado',
        ', sin salida de material ni lesiones evidentes');
    },
    concl: function (v) { return 'Papila mayor ' + (v.tipo || 'prominente'); }
  });

  // ---- Papilitis
  EndoApp.finding({
    id: 'duo_papilitis', label: 'Papilitis', group: G_PAP, where: ['duodeno'],
    keywords: 'papilitis papila edematosa eritematosa inflamada',
    fields: [
      { id: 'signos', label: 'Signos', type: 'multi', default: ['edema', 'eritema'], options: ['edema', 'eritema', 'erosión', 'fibrina'] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var s = arr(v.signos);
      return h.join(
        h.sent('Papila mayor aumentada de tamaño', s.length ? ', con ' + h.list(s) : '', ', compatible con papilitis'),
        v.biopsia ? h.sent('Se toman biopsias de la papila') : '');
    },
    concl: function () { return 'Papilitis'; },
    biopsy: function () { return 'papila mayor'; }
  });

  // ---- Salida de material por papila
  EndoApp.finding({
    id: 'duo_papila_salida', label: 'Salida de bilis / pus / sangre por papila', group: G_PAP, where: ['duodeno'],
    keywords: 'papila salida bilis pus colangitis hemobilia sangre wirsungorragia',
    fields: [
      { id: 'mat', label: 'Material', type: 'chips', default: 'bilis', options: [
        { v: 'bilis', label: 'Bilis', hint: 'Salida de bilis clara (papila permeable)' },
        { v: 'pus', label: 'Pus', hint: 'Bilis purulenta: sugiere colangitis' },
        { v: 'sangre', label: 'Sangre', hint: 'Hemobilia / hemosuccus pancreaticus' },
        { v: 'barro', label: 'Barro biliar', hint: 'Bilis espesa con sedimento' }
      ] }
    ],
    text: function (v, h) {
      var t = {
        'bilis': 'Se observa salida de bilis clara a través de la papila mayor',
        'pus': 'Se observa salida de material purulento a través de la papila mayor, sugerente de colangitis',
        'sangre': 'Se observa salida de sangre a través de la papila mayor, sugerente de hemobilia',
        'barro': 'Se observa salida de bilis espesa con barro biliar a través de la papila mayor'
      }[v.mat] || 'Se observa salida de material a través de la papila mayor';
      return h.sent(t);
    },
    concl: function (v) {
      return {
        'bilis': 'Salida de bilis por papila mayor',
        'pus': 'Salida de material purulento por papila mayor, sugerente de colangitis',
        'sangre': 'Salida de sangre por papila mayor, sugerente de hemobilia',
        'barro': 'Salida de barro biliar por papila mayor'
      }[v.mat] || 'Salida de material por papila mayor';
    }
  });

  // ---- Cálculo impactado
  EndoApp.finding({
    id: 'duo_papila_calculo', label: 'Cálculo impactado en papila', group: G_PAP, where: ['duodeno'],
    keywords: 'calculo impactado papila coledocolitiasis litiasis ampular',
    fields: [
      { id: 'visible', label: 'Cálculo visible en el orificio', type: 'bool', default: true },
      { id: 'size', label: 'Tamaño estimado', type: 'size', default: '' }
    ],
    text: function (v, h) {
      var sz = h.has(v.size) ? 'de aprox. ' + h.mm(v.size) : '';
      return v.visible !== false
        ? h.sent('Papila mayor abombada y edematosa, con cálculo', sz, 'visible e impactado en su orificio')
        : h.sent('Papila mayor abombada, tensa y edematosa, sugerente de cálculo impactado en la región ampular', sz ? '(' + sz + ')' : '');
    },
    concl: function () { return 'Cálculo impactado en papila mayor'; }
  });

  // ---- Esfinterotomía previa
  EndoApp.finding({
    id: 'duo_papila_eps', label: 'Esfinterotomía previa', group: G_PAP, where: ['duodeno'],
    keywords: 'esfinterotomia previa papilotomia ercp cpre',
    fields: [
      { id: 'amplitud', label: 'Amplitud', type: 'chips', default: 'amplia', options: [
        { v: 'amplia', label: 'Amplia' }, { v: 'pequeña', label: 'Pequeña' }
      ] },
      { id: 'bilis', label: 'Salida de bilis', type: 'bool', default: true }
    ],
    text: function (v, h) {
      return h.sent('Papila mayor con signos de esfinterotomía previa', v.amplitud || '', v.bilis !== false ? ', con salida de bilis clara' : '', ', sin sangrado');
    },
    concl: function (v) { return 'Esfinterotomía biliar previa' + (v.amplitud ? ' ' + v.amplitud : ''); }
  });

  // ---- Stent biliar in situ
  EndoApp.finding({
    id: 'duo_papila_stent', label: 'Stent biliar in situ', group: G_PAP, where: ['duodeno'],
    keywords: 'stent protesis biliar plastica metalica papila cpre',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'plástico', options: [
        { v: 'plástico', label: 'Plástico' },
        { v: 'metálico autoexpandible', label: 'Metálico autoexpandible' }
      ] },
      { id: 'estado', label: 'Estado', type: 'chips', default: 'permeable', options: [
        { v: 'permeable', label: 'Permeable', hint: 'Normoposicionado con salida de bilis' },
        { v: 'ocluido', label: 'Ocluido', hint: 'Sin salida de bilis / con barro' },
        { v: 'migrado', label: 'Migrado', hint: 'Desplazamiento distal parcial' }
      ] }
    ],
    text: function (v, h) {
      var est = {
        'permeable': 'normoposicionado, con salida de bilis a través de él',
        'ocluido': 'sin salida de bilis a través de él, sugerente de oclusión',
        'migrado': 'parcialmente migrado hacia el lumen duodenal'
      }[v.estado] || '';
      return h.sent('A través de la papila mayor se observa stent biliar', v.tipo || '', est ? ', ' + est : '');
    },
    concl: function (v) {
      return 'Stent biliar' + (v.tipo ? ' ' + v.tipo : '') + ' in situ' + (v.estado ? ', ' + v.estado : '');
    }
  });

  // ---- Duodenopatía por AINEs
  EndoApp.finding({
    id: 'duo_aines', label: 'Duodenopatía por AINEs', group: G_MUC, where: ['duodeno'],
    keywords: 'aines antiinflamatorios aspirina duodenopatia erosiones',
    fields: [
      { id: 'lesiones', label: 'Lesiones', type: 'multi', default: ['erosiones', 'petequias'], options: [
        { v: 'erosiones', label: 'Erosiones' },
        { v: 'petequias', label: 'Petequias', hint: 'Hemorragias subepiteliales puntiformes' },
        { v: 'úlceras superficiales', label: 'Úlceras superficiales', hint: 'Si hay úlcera significativa, usar hallazgo de úlcera' }
      ] },
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'bulbar', options: EXT_OPTS }
    ],
    text: function (v, h) {
      var l = arr(v.lesiones);
      var lesTxt = l.length ? 'múltiples ' + h.list(l) : 'lesiones mucosas';
      return h.sent(h.cap(extPhrase(v.ext)), 'se observan', lesTxt, 'sobre mucosa eritematosa, sin estigmas de sangrado reciente, sugerentes de duodenopatía por AINEs');
    },
    concl: function () { return 'Duodenopatía erosiva sugerente de AINEs'; }
  });

  // ---- Sospecha de parásitos
  EndoApp.finding({
    id: 'duo_parasitos', label: 'Sospecha de parasitosis (± biopsias)', group: G_ENT, where: ['duodeno'],
    keywords: 'giardia giardiasis estrongiloides strongyloides parasitos diarrea cronica',
    fields: [
      { id: 'agente', label: 'Sospecha', type: 'chips', default: 'giardiasis', options: [
        { v: 'giardiasis', label: 'Giardia' },
        { v: 'estrongiloidiasis', label: 'Strongyloides' },
        { v: 'parasitosis intestinal', label: 'Otra / inespecífica' }
      ] },
      { id: 'mucosa', label: 'Mucosa', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Normal' },
        { v: 'eritema leve', label: 'Eritema leve' },
        { v: 'nodularidad', label: 'Nodularidad' }
      ] },
      { id: 'biopsia', label: 'Se toman biopsias', type: 'bool', default: false },
      { id: 'aspirado', label: 'Aspirado duodenal', type: 'bool', default: false }
    ],
    text: function (v, h) {
      var muc = { 'normal': '', 'eritema leve': 'Mucosa duodenal con eritema leve inespecífico', 'nodularidad': 'Mucosa duodenal con fina nodularidad' }[v.mucosa] || '';
      var proc = [];
      if (v.biopsia === true) proc.push('biopsias de segunda porción duodenal'); // EDA-14 (Lucho): sin biopsias marcadas no se afirman
      if (v.aspirado) proc.push('aspirado de jugo duodenal');
      var ag = v.agente || 'parasitosis intestinal';
      return h.join(h.sent(muc),
        proc.length ? h.sent('Por sospecha clínica de', ag + ', se toman', h.list(proc), 'para estudio') : h.sent('Sospecha clínica de', ag));
    },
    concl: function (v, h) {
      var ag = v.agente || 'parasitosis intestinal';
      var proc = [];
      if (v.biopsia === true) proc.push('biopsias');
      if (v.aspirado) proc.push('aspirado');
      return 'Sospecha de ' + ag + (proc.length ? ': se toman ' + h.list(proc) + ' duodenales' : '');
    },
    biopsy: function (v) { return 'Segunda porción duodenal (sospecha de ' + (v.agente || 'parasitosis') + ')'; }
  });

  // ---- Limitación del examen
  EndoApp.finding({
    id: 'duo_limitacion', label: 'Examen incompleto / no se avanza', group: G_LIM, where: ['duodeno', 'piloro'],
    keywords: 'incompleto limitacion no se logra avanzar bulbo piloro no franqueable',
    fields: [
      { id: 'hasta', label: 'Se alcanza', type: 'chips', default: 'bulbo', options: [
        { v: 'antro', label: 'No se franquea píloro' },
        { v: 'bulbo', label: 'Bulbo' },
        { v: 'rodilla', label: 'Rodilla duodenal' },
        { v: 'segunda proximal', label: '2ª porción proximal' }
      ] },
      { id: 'motivo', label: 'Motivo', type: 'chips', default: '', options: [
        { v: 'estenosis', label: 'Estenosis' },
        { v: 'deformidad', label: 'Deformidad bulbar' },
        { v: 'angulación', label: 'Angulación', hint: 'Rodilla duodenal angulada' },
        { v: 'intolerancia', label: 'Intolerancia del paciente' },
        { v: 'contenido', label: 'Contenido / retención' },
        { v: 'decisión', label: 'Decisión clínica / riesgo' }
      ] }
    ],
    text: function (v, h) {
      var motivo = {
        'estenosis': 'debido a estenosis',
        'deformidad': 'debido a deformidad bulbar',
        'angulación': 'debido a angulación marcada de la rodilla duodenal',
        'intolerancia': 'por intolerancia del paciente',
        'contenido': 'por abundante contenido que impide una exploración segura',
        'decisión': 'por decisión clínica, considerando el riesgo del procedimiento'
      }[v.motivo] || '';
      var hasta = v.hasta === undefined ? 'bulbo' : v.hasta;
      var t;
      // sin «se alcanza» marcado (p. ej. dictado «duodeno no evaluado»): no se afirma hasta dónde se llegó
      if (!hasta) t = h.sent('No se evalúa el duodeno', motivo);
      else if (hasta === 'antro') t = h.sent('No se logra franquear el píloro', motivo, ', por lo que no se explora el duodeno');
      else if (hasta === 'bulbo') t = h.sent('No se logra avanzar más allá del bulbo duodenal', motivo, ', por lo que no se evalúan la segunda porción ni la papila mayor');
      else if (hasta === 'rodilla') t = h.sent('Se progresa solo hasta la rodilla duodenal', motivo, ', sin lograr explorar la segunda porción ni la papila mayor');
      else t = h.sent('Se progresa solo hasta la segunda porción duodenal proximal', motivo, ', sin evaluación completa de la papila mayor');
      return t;
    },
    concl: function (v) {
      var hasta = { 'antro': 'sin franquear píloro', 'bulbo': 'hasta bulbo duodenal', 'rodilla': 'hasta rodilla duodenal', 'segunda proximal': 'hasta segunda porción proximal' }[v.hasta === undefined ? 'bulbo' : v.hasta];
      var m = { 'estenosis': 'por estenosis', 'deformidad': 'por deformidad bulbar', 'angulación': 'por angulación', 'intolerancia': 'por intolerancia', 'contenido': 'por contenido', 'decisión': 'por decisión clínica' }[v.motivo] || '';
      if (!hasta) return 'Duodeno no evaluado' + (m ? ' ' + m : '');
      return 'Examen incompleto: exploración ' + hasta + (m ? ' ' + m : '');
    }
  });
})();

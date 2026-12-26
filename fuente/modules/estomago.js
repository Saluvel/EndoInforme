// Módulo Estómago — sección 'estomago' + hallazgos gástricos (no neoplásicos, no hemorrágicos) y postquirúrgicos.
(function () {
  'use strict';

  // ---------- utilidades internas ----------
  function H(h, x) { return h.has(x); }
  function arr(x) { return Array.isArray(x) ? x.filter(function (y) { return y !== '' && y != null; }) : (x === '' || x == null ? [] : [x]); }
  function n01(x) { var n = parseInt(x, 10); return isNaN(n) ? null : n; }
  function noPar(x) { return String(x).replace(/\s*\([^)]*\)/g, ''); }
  function eyAnast(ctx) { return ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).some(function (f) { return f && f.fid === 'eso_anastomosis' && f.v && f.v.tipo === 'esofagoyeyunal'; }); }
  function excluido(ctx) { var ids = (ctx && ctx.findingIds) || []; return ids.indexOf('est_bypass') >= 0 || ids.indexOf('est_gastrectomia_total') >= 0 || eyAnast(ctx); }
  // sin artículo (conclusiones, rótulos de frasco)
  function aNivel(h, locs, pre) {
    var l = arr(locs).map(function (x) { return /^ángulo \(/.test(x) ? 'incisura angularis' : noPar(x); });
    return l.length ? (pre === undefined ? 'en ' : pre) + h.list(l) : '';
  }
  // con artículo (cuerpo del informe): "en el antro y la curvatura menor"
  function art(x) {
    x = String(x || '').trim();
    if (!x) return '';
    if (/^ángulo \(/.test(x)) return 'la incisura angularis';
    x = noPar(x);
    return (/^(curvatura|pared|región|incisura|cara|unión)/.test(x) ? 'la ' : 'el ') + x;
  }
  function enArt(h, locs, cap) {
    var l = arr(locs).map(art);
    return l.length ? (cap ? 'En ' : 'en ') + h.list(l) : '';
  }
  function optLabel(f, val) {
    var o = (f.options || []).find(function (x) { return (typeof x === 'object' ? x.v : x) === val; });
    return o && typeof o === 'object' ? (o.label || o.v) : val;
  }

  var LOCS = ['fondo gástrico (fórnix)', 'cardias', 'tercio superior del cuerpo', 'tercio medio del cuerpo',
    'tercio inferior del cuerpo', 'curvatura menor', 'curvatura mayor', 'pared anterior', 'pared posterior',
    'ángulo (incisura angularis)', 'antro', 'región prepilórica'];

  // hallazgos cuyo texto parte con "En retrovisión…"
  var RETRO_F = ['hem_varices_gas', 'est_hernia_pe', 'est_funduplicatura'];
  // sangre en el estómago que impide evaluar la mucosa (visión limitada, o abundante sin lavado adecuado)
  function visionLimitada(ctx) {
    var fs = (ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    return fs.some(function (fi) {
      var v = fi.v || {};
      if (fi.fid !== 'hem_sangrado') return false;
      return v.lavado === 'limitada' || (v.cant === 'abundante' && v.lavado !== 'adecuada');
    });
  }
  function dis0() { return ''; } // distensión eliminada (v1.2.9, Lucho: no la usan)
  // ---------- campos de sección ----------
  var CONTENIDO = {
    vacio: 'Lumen gástrico sin contenido, con paredes limpias',
    lago: 'Lago mucoso claro escaso, que se aspira',
    lago_abund: 'Lago mucoso abundante, que se aspira sin dificultad',
    saliva: 'Escasa espuma y burbujas, que se lavan con simeticona, logrando paredes limpias',
    bilis: 'Lago mucoso de aspecto bilioso, que se aspira',
    alim_esc: 'Escasos restos alimentarios que no impiden la evaluación de la mucosa',
    alim_abund: 'Abundantes restos alimentarios que limitan la evaluación de la mucosa',
    hematina: 'Lago gástrico con restos de hematina, que se lava y aspira',
  };
  var TOR_OPTS = [
    { v: '3', label: '3', hint: 'Mucosa completamente visible, sin restos o con mínimos restos removidos con lavado' },
    { v: '2', label: '2', hint: 'Restos que requieren lavado/aspiración; tras ello, mucosa visible en su mayor parte' },
    { v: '1', label: '1', hint: 'Restos que no se logran remover por completo; parte de la mucosa no visible' },
    { v: '0', label: '0', hint: 'Sin preparación: restos abundantes (sólidos/líquidos) que impiden ver la mucosa pese al lavado' },
  ];
  var HILL = {
    I: 'pliegue cardial prominente y bien ceñido al endoscopio (Hill I)',
    II: 'pliegue cardial presente pero menos definido, que se abre y cierra con la respiración (Hill II)',
    III: 'pliegue cardial poco definido, con hiato ampliado que no se ciñe al endoscopio (Hill III)',
    IV: 'ausencia de pliegue cardial, con hiato ampliamente abierto que deja ver el esófago (Hill IV)',
  };
  var KIMURA = {
    'C-1': 'con borde atrófico limitado al antro',
    'C-2': 'con borde atrófico en la curvatura menor del tercio inferior del cuerpo',
    'C-3': 'con borde atrófico en la curvatura menor del tercio superior del cuerpo, sin sobrepasar el cardias',
    'O-1': 'con borde atrófico que sobrepasa el cardias, situado entre la curvatura menor y la pared anterior',
    'O-2': 'con borde atrófico en la pared anterior del cuerpo',
    'O-3': 'con borde atrófico entre la pared anterior y la curvatura mayor, con atrofia extensa de fondo y cuerpo',
  };
  var KIMURA_GRADO = { 'C-1': 'leve', 'C-2': 'leve', 'C-3': 'moderada', 'O-1': 'moderada', 'O-2': 'grave', 'O-3': 'grave' };
  var EG_OPTS = [
    { v: '0', label: '0', hint: 'Sin metaplasia intestinal' },
    { v: '1', label: '1', hint: 'Metaplasia intestinal focal (≤30% del área)' },
    { v: '2', label: '2', hint: 'Metaplasia intestinal extensa (>30% del área)' },
  ];
  var EG_FIELDS = ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'];
  var DIGITAL = ['NBI', 'BLI', 'LCI', 'TXI'];

  // Toronto completo "Toronto 3+3+3+3 = 12"; con regiones sin puntaje (o no exploradas, como en bypass) se informan las marcadas
  function torontoStr(v, ctx) {
    var R = [['tor_e', 'esófago'], ['tor_ep', 'estómago proximal'], ['tor_a', 'antro'], ['tor_d', 'duodeno']];
    if (excluido(ctx)) R = R.slice(0, 2);
    var t = R.map(function (r) { return n01(v[r[0]]); });
    if (t.every(function (x) { return x === null; })) return '';
    if (R.length === 4 && t.every(function (x) { return x !== null; })) return 'Toronto ' + t.join('+') + ' = ' + t.reduce(function (a, b) { return a + b; }, 0);
    return 'Toronto ' + R.map(function (r, i) { return t[i] === null ? '' : r[1] + ' ' + t[i]; }).filter(Boolean).join(', ');
  }
  // contexto de hipertensión portal (indicación de várices o várices/GPH descritas): ver hemorragia.js portalCtx
  function portalEst(ctx) {
    var ind = ((ctx && ctx.values && ctx.values.eda_datos) || {}).indicacion;
    if (Array.isArray(ind) && (ind.indexOf('varices') >= 0 || ind.indexOf('varices_ctrl') >= 0)) return true;
    var S = (ctx && ctx.sections) || {};
    return Object.keys(S).some(function (k) { return ((S[k] && S[k].findings) || []).some(function (fi) { return fi && ['hem_varices_eso', 'hem_varices_gas', 'est_gph'].indexOf(fi.fid) >= 0; }); });
  }
  function kimuraGrado(v) {
    if (!v.kimura || v.kimura === 'C-0') return '';
    return v.grado || KIMURA_GRADO[v.kimura] || '';
  }
  function eggim(v) {
    if (!v.eggim_on) return null;
    var s = EG_FIELDS.map(function (k) { return n01(v[k]); });
    if (s.some(function (x) { return x === null; })) return null;
    return { total: s[0] + s[1] + s[2] + s[3] + s[4], antro: s[0] + s[1], inc: s[2], cuerpo: s[3] + s[4] };
  }
  // ---- Clasificación de Kyoto (gastritis): atrofia 0-2, MI 0-2, pliegues 0-1, nodularidad 0-1, enrojecimiento difuso 0-2 ----
  // Componente vacío = automático: atrofia desde Kimura, MI desde EGGIM, pliegues y nodularidad desde los campos de la sección.
  var KY_ATR = { 'C-0': 0, 'C-1': 0, 'C-2': 1, 'C-3': 1, 'O-1': 2, 'O-2': 2, 'O-3': 2 };
  function kyoto(v, ctx) {
    if (!v.kyoto_on) return null;
    // (EDA-4) hallazgos de MI focal y gastropatía nodular alimentan los componentes automáticos
    var kfs = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).filter(function (fi) { return fi && fi.v; });
    var miF = kfs.filter(function (fi) { return fi.fid === 'est_mi_focal'; });
    var miFoc = !miF.length ? 0 : (miF.some(function (fi) { return /cuerpo|fondo/.test(arr(fi.v.locs).join(' ')); }) ? 2 : 1);
    var nodF = kfs.some(function (fi) { return fi.fid === 'est_nodular'; });
    function pick(k, auto) { var x = n01(v[k]); return x === null ? auto : x; }
    var e = (function () { var s = EG_FIELDS.map(function (k) { return n01(v[k]); }); return v.eggim_on && !s.some(function (x) { return x === null; }) ? s : null; })();
    var miAuto = e ? (e[3] + e[4] > 0 ? 2 : (e[0] + e[1] + e[2] > 0 ? 1 : 0)) : 0;
    var c = {
      atr: pick('ky_atr', KY_ATR[v.kimura] !== undefined ? KY_ATR[v.kimura] : 0),
      mi: pick('ky_mi', Math.max(miAuto, miFoc)),
      pl: pick('ky_pl', v.pliegues === 'engrosados' ? 1 : 0),
      nod: pick('ky_nod', v.nodular || nodF ? 1 : 0),
      eri: pick('ky_eri', 0),
    };
    c.total = c.atr + c.mi + c.pl + c.nod + c.eri;
    return c;
  }
  function kyotoStr(k) {
    return 'Puntaje de Kyoto ' + k.total + '/8 (atrofia ' + k.atr + ', metaplasia intestinal ' + k.mi + ', hipertrofia de pliegues ' + k.pl + ', nodularidad ' + k.nod + ', enrojecimiento difuso ' + k.eri + ')';
  }
  function eggimTec(v) {
    var t = arr(v.tecnica).filter(function (x) { return DIGITAL.indexOf(x) >= 0; });
    return t.length ? t.join('/') : '';
  }
  // cromoendoscopia digital usada en el examen (Datos del examen + Estómago), p. ej. 'NBI'
  function digitalDe(ctx) {
    var vals = (ctx && ctx.values && ctx.values.estomago) || {};
    var t = tecUnion(vals, ctx).filter(function (x) { return DIGITAL.indexOf(x) >= 0; });
    return t.length ? t.join('/') : '';
  }
  function tecnicaSent(h, v) {
    var t = arr(v.tecnica);
    if (!t.length) return '';
    var parts = [];
    if (t.indexOf('luz blanca HD') >= 0) parts.push('luz blanca de alta definición');
    var dig = t.filter(function (x) { return DIGITAL.indexOf(x) >= 0; });
    if (dig.length) parts.push('cromoendoscopia digital (' + dig.join(', ') + ')');
    if (t.indexOf('magnificación') >= 0) parts.push('magnificación');
    if (t.indexOf('índigo carmín') >= 0) parts.push('cromoendoscopia con índigo carmín');
    if (t.indexOf('ácido acético') >= 0) parts.push('ácido acético');
    return parts.length ? h.sent('Se explora de forma sistematizada con', h.list(parts)) : '';
  }

  // técnica: la de la sección + la marcada en Datos del examen (mismo examen)
  var HDR_TEC = { 'cromoendoscopia con índigo carmín': 'índigo carmín' };
  function tecUnion(v, ctx) {
    var t = arr(v.tecnica).slice();
    var hd = (ctx && ctx.header && arr(ctx.header.tecnica)) || [];
    hd.forEach(function (x) { x = HDR_TEC[x] || x; if (TEC_OK.indexOf(x) >= 0 && t.indexOf(x) < 0) t.push(x); });
    return t;
  }
  var TEC_OK = ['luz blanca HD', 'NBI', 'BLI', 'LCI', 'TXI', 'magnificación', 'índigo carmín', 'ácido acético'];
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
  function noAvanza(ctx) { var r = noAvanzaInfo(ctx); return r ? r.seg : ''; }
  // restos alimentarios abundantes (contenido) o bezoar/contenido retenido que limita la evaluación
  function restosLimitan(v, ctx) {
    if (v && v.contenido === 'alim_abund') return true;
    var fs = (ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    return fs.some(function (fi) { return fi && fi.fid === 'est_bezoar' && fi.v && fi.v.limita; });
  }
  // MI focal fundida en la línea de atrofia: hay Kimura distinto de C-0 y no hay EGGIM
  function miFundida(ctx) {
    var ev = (ctx && ctx.values && ctx.values.estomago) || {};
    if (!ev.kimura || ev.kimura === 'C-0' || !KIMURA[ev.kimura]) return false;
    var e = eggim(ev); return !(e && e.total > 0);
  }
  function miFocalTxt(h, ctx) {
    var fs = (ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    var t = fs.filter(function (fi) { return fi && fi.fid === 'est_mi_focal'; }).map(function (fi) {
      var fv = fi.v || {};
      return (fv.ext === 'multifocal' ? 'áreas multifocales' : 'área focal') + ' de aspecto endoscópico de metaplasia intestinal' + (h.has(fv.locs) ? ' ' + aNivel(h, fv.locs, 'en ') : '');
    });
    return t.length ? h.list(t) : '';
  }
  // ---- Atrofia + metaplasia juntas: UNA línea de conclusión, "aspecto endoscópico" (sin afirmar histología) ----
  // Fuentes de atrofia: Kimura ≠ C-0, Sydney endoscópica atrófica, atrofia focal. Fuentes de MI: EGGIM > 0, MI focal.
  function kimAtr(ev) { return !!(ev && ev.kimura && ev.kimura !== 'C-0' && KIMURA[ev.kimura]); }
  function atrMiCombo(h, ctx) {
    var ev = (ctx && ctx.values && ctx.values.estomago) || {};
    var fs = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).filter(function (fi) { return fi && fi.v; });
    var A = [], M = [];
    if (ev.kimura && ev.kimura !== 'C-0' && KIMURA[ev.kimura]) { var g = kimuraGrado(ev); A.push('Kimura-Takemoto ' + ev.kimura); } // sin leve/moderada/grave en la conclusión (Lucho): la explicación va aparte, en el pie
    fs.forEach(function (fi) {
      // (UX-6) con Kimura la extensión la da Kimura: la distribución Sydney no se agrega («C-2; ANTRAL» se contradecía)
      if (fi.fid === 'est_gastropatia' && fi.v.tipo === 'atrofica' && !kimAtr(ev)) A.push(DISTR_CONCL[fi.v.distr] || 'difusa'); // sin intensidad, igual que Kimura
      if (fi.fid === 'est_atrofia_focal') A.push('focal' + (h.has(fi.v.locs) ? ' ' + aNivel(h, fi.v.locs, 'en ') : ''));
    });
    var mi = miLocs(h, ev, fs);
    if (!A.length || (!mi && A.length < 2)) return '';
    // un solo calificativo sin clasificación va sin paréntesis ("de atrofia antral leve"); varios o con escala, entre paréntesis
    var q = function (L) { return L.length === 1 && !/Kimura/.test(L[0]) ? ' ' + L[0] : ' (' + L.join('; ') + ')'; };
    return 'Gastropatía crónica de aspecto endoscópico atrófico' + q(A) + (mi ? ' y de metaplasia intestinal ' + mi : ''); // «aspecto endoscópico» una vez, para ambos
  }
  // Metaplasia intestinal: TODAS las localizaciones (territorios EGGIM con puntaje + parches marcados) y el EGGIM al final.
  // "multifocal en antro, incisura angularis y cuerpo bajo, EGGIM 4/10" · "focal en antro" (un solo parche, sin EGGIM)
  function miLocs(h, ev, fs) {
    var L = [], add = function (x) { x = String(x || '').trim(); if (x && L.indexOf(x) < 0) L.push(x); };
    var e = eggim(ev), sc = function (k) { return n01(ev[k]) || 0; };
    if (e && e.total > 0) {
      var t2 = function (a, b, n) { return sc(a) && sc(b) ? n : sc(a) ? 'curvatura menor del ' + n : sc(b) ? 'curvatura mayor del ' + n : ''; };
      add(t2('eg_ame', 'eg_ama', 'antro')); if (sc('eg_inc')) add('incisura angularis'); add(t2('eg_cme', 'eg_cma', 'cuerpo'));
    }
    var mis = fs.filter(function (fi) { return fi.fid === 'est_mi_focal'; });
    mis.forEach(function (fi) { arr(fi.v.locs).forEach(function (x) { add(aNivel(h, [x], '')); }); });
    if (!L.length && !(e && e.total > 0) && !mis.length) return '';
    var multi = (e && e.total > 0) || mis.length > 1 || mis.some(function (fi) { return fi.v.ext === 'multifocal'; }) || L.length > 2;
    var eg = e && e.total > 0 ? 'EGGIM ' + e.total + '/10' : '';
    // con EGGIM no se califica la extensión: la dan las localizaciones y el puntaje
    return h.join(eg ? '' : multi ? 'multifocal' : 'focal', L.length ? 'en ' + h.list(L).replace(/ y (i|hi)/g, ' e $1') : '') + (eg ? ', ' + eg : '');
  }
  // ---- coherencia texto base / hallazgos: qué regiones gástricas comprometen los hallazgos ----
  var REG = ['fondo', 'cuerpo', 'ángulo', 'antro'];
  // hallazgos que no alteran la mucosa (no impiden decir que la mucosa es normal)
  var NO_MUC = ['est_bezoar', 'est_hernia_pe', 'est_peg', 'est_balon', 'est_banda', 'est_funduplicatura', 'hem_varices_gas',
    'les_subepitelial', 'les_compresion_extrinseca', 'les_pancreas_ectopico', 'hem_sangrado', 'hem_riesgo'];
  // autoinmune: atrofia de fondo, cuerpo y zona de transición (ángulo); la mucosa normal que queda es la antral
  var FIX_REG = { est_autoinmune: ['fondo', 'cuerpo', 'ángulo'], hem_gave: ['antro'] };
  function regionsOf(fi) {
    var v = fi.v || {}, txt = [];
    ['loc', 'locs', 'hasta', 'ext', 'distr', 'pared'].forEach(function (k) {
      var x = v[k];
      if (Array.isArray(x)) txt = txt.concat(x); else if (typeof x === 'string') txt.push(x);
    });
    if (fi.fid === 'hem_ulcera' && v.loc === 'bulbo cara anterior') txt = txt.filter(function (x) { return x !== 'bulbo cara anterior'; });
    var t = txt.join(' | ').toLowerCase(), r = [];
    if (/fondo|fórnix|cardias|subcardial|unión esofagogástrica/.test(t)) r.push('fondo');
    if (/cuerpo|corporal|pangastritis/.test(t)) r.push('cuerpo');
    if (/ángulo|incisura/.test(t)) r.push('ángulo');
    if (/antr|prepilór|píloro|pangastritis/.test(t)) r.push('antro');
    // lesión única de curvatura menor que se extiende de cuerpo a antro: pasa por el ángulo (incisura)
    if (r.indexOf('cuerpo') >= 0 && r.indexOf('antro') >= 0 && r.indexOf('ángulo') < 0 && !(Array.isArray(v.locs) && v.locs.length > 1) && (v.hasta || /curvatura menor/.test(t))) r.push('ángulo');
    if (fi.fid === 'hem_ulcera' && v.etiol === 'marginal') return []; // está en la anastomosis
    if (fi.fid === 'est_nodular') r = { antro_ang: ['antro', 'ángulo'], difusa: ['antro', 'cuerpo'] }[v.ext] || ['antro'];
    if (FIX_REG[fi.fid]) r = r.concat(FIX_REG[fi.fid]);
    if (fi.fid === 'est_autoinmune' && v.antro === 'eritema') r.push('antro');
    if (fi.fid === 'x_pliegues_gigantes' && v.distr === 'cuerpo' && r.indexOf('fondo') < 0) r.push('fondo'); // (EDA-2) «en cuerpo y fondo»
    return r;
  }
  if (typeof window !== 'undefined') window.EndoAlcance = Object.assign(window.EndoAlcance || {}, { gastricas: regionsOf }); // sala.js: qué regiones nombra un hallazgo
  // tumor gástrico infranqueable: última región gástrica alcanzada (-1 = cardias, nada del estómago); 9 = sin tope
  function neoTope(ctx) {
    var st = noAvanzaInfo(ctx);
    if (!st || st.fid !== 'les_neo_gastrica_avanzada') return 9;
    var top = 9;
    ((ctx.sections.estomago || {}).findings || []).forEach(function (fi) {
      var v = (fi && fi.v) || {};
      if (!fi || fi.fid !== st.fid || v.estenosis !== 'infranqueable' || !v.loc) return;
      var i = /cardias|subcardial|unión/.test(v.loc) || v.ueg === true ? -1 : REG.map(function (x) { return v.loc.indexOf(x) >= 0; }).lastIndexOf(true);
      if (i < 0 && !/cardias|subcardial|unión/.test(v.loc) && v.ueg !== true) return;
      top = Math.min(top, i);
    });
    return top;
  }
  // regiones que el médico dijo que no exploró (Modo sala): no se describen
  function sinVer(ctx) { var e = (ctx && ctx.sections && ctx.sections.estomago) || {}; return (e.nx && e.nx.ids || []).map(function (x) { return x === 'angulo' ? 'ángulo' : x; }); }
  function mucosaConHallazgos(h, ctx, operado, nodular) {
    var nx = sinVer(ctx), RES = '\u0001Resto de la mucosa gástrica ' + (nx.length ? 'explorada ' : '') + 'de color y relieve conservados.';
    var fs = (ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || [];
    var muc = fs.filter(function (fi) { return NO_MUC.indexOf(fi.fid) < 0; });
    if (operado) {
      // la cirugía se describe en su hallazgo; la mucosa va después (\u0001) y sin duplicar "Muñón gástrico de mucosa normal"
      var otros = muc.filter(function (fi) { return fi.fid !== 'est_billroth' && fi.fid !== 'est_manga'; });
      var bill = fs.some(function (fi) { return fi.fid === 'est_billroth'; });
      if (otros.length) return RES;
      return bill ? '' : '\u0001' + h.sent('Mucosa gástrica de color y relieve conservados');
    }
    if (ctx.nHall) return neoTope(ctx) < 9 ? '' : RES; // el hallazgo viene en el texto libre: no se sabe qué región compromete
    if (!muc.length && !nx.length) return nodular ? 'Mucosa de fondo, cuerpo y ángulo de color y relieve conservados.' : 'Mucosa de fondo, cuerpo, ángulo y antro de color y relieve conservados.';
    var hit = {}, unknown = false;
    muc.forEach(function (fi) { var r = regionsOf(fi); if (!r.length) unknown = true; r.forEach(function (x) { hit[x] = 1; }); });
    if (nodular) hit.antro = 1; nx.forEach(function (x) { hit[x] = 1; });
    // ubicación no precisada: la mucosa sana se describe después de los hallazgos (\u0001)
    if (unknown) return neoTope(ctx) < 9 ? '' : RES;
    // tumor que no deja pasar el equipo: lo distal no se vio (el propio hallazgo lo dice)
    var tope = neoTope(ctx);
    var ok = REG.filter(function (x, i) { return !hit[x] && i <= tope; });
    if (!ok.length) return '';
    if (ok.length === 1 && ok[0] === 'antro') return h.sent('Mucosa antral de color y relieve conservados');
    return ok.length === 1 ? h.sent('Mucosa del', ok[0], 'de color y relieve conservados') : h.sent('Mucosa de', h.list(ok), 'de color y relieve conservados');
  }

  EndoApp.section({
    id: 'estomago', exam: 'eda', order: 30, title: 'Estómago',
    locations: LOCS,
    fields: [
      { id: 'contenido', label: 'Contenido / lago mucoso', type: 'chips', default: 'vacio', wide: true, options: [
        { v: 'vacio', label: 'Sin contenido', hint: 'Lumen limpio' },
        { v: 'saliva', label: 'Burbujas → simeticona', hint: 'Espuma y burbujas que se lavan con simeticona, paredes limpias' },
        { v: 'lago', label: 'Lago claro escaso', hint: 'Lago mucoso claro que se aspira' },
        { v: 'lago_abund', label: 'Lago abundante', hint: 'Lago mucoso abundante que se aspira' },
        { v: 'bilis', label: 'Bilioso', hint: 'Lago con bilis (reflujo duodenogástrico)' },
        { v: 'alim_esc', label: 'Restos alimentarios escasos', hint: 'No impiden la evaluación' },
        { v: 'alim_abund', label: 'Restos alimentarios abundantes', hint: 'Limitan la evaluación' },
        { v: 'hematina', label: 'Hematina', hint: 'Restos hemáticos antiguos en lago gástrico' },
      ] },
      { id: 'tor_e', quality: true, qsoft: true, label: 'Toronto · esófago', type: 'chips', options: TOR_OPTS, default: '', hint: 'Toronto Upper GI Cleaning Score: 0-3 por región (esófago, estómago proximal, antro, duodeno); total 0-12' },
      { id: 'tor_ep', quality: true, qsoft: true, label: 'Toronto · estómago proximal (fondo/cuerpo)', type: 'chips', options: TOR_OPTS, default: '' },
      { id: 'tor_a', quality: true, qsoft: true, label: 'Toronto · antro', type: 'chips', options: TOR_OPTS, default: '', show: function (v, ctx) { return !excluido(ctx); } },
      { id: 'tor_d', quality: true, qsoft: true, label: 'Toronto · duodeno', type: 'chips', options: TOR_OPTS, default: '', show: function (v, ctx) { return !excluido(ctx); } },
      { id: 'pliegues', label: 'Pliegues', type: 'chips', default: 'normales', options: [
        { v: 'normales', label: 'Normales' },
        { v: 'engrosados', label: 'Engrosados', hint: 'Pliegues gruesos que no se aplanan con la insuflación' },
        { v: 'atenuados', label: 'Atenuados/ausentes', hint: 'Pérdida de pliegues en cuerpo (sugiere atrofia)' },
      ] },
      { id: 'hill', label: 'Hill (retrovisión)', type: 'chips', default: 'I', options: [
        { v: 'I', label: 'I', hint: 'Pliegue cardial prominente, ceñido al endoscopio' },
        { v: 'II', label: 'II', hint: 'Pliegue menos definido, se abre ocasionalmente con la respiración' },
        { v: 'III', label: 'III', hint: 'Pliegue apenas presente, hiato ampliado, no se ciñe al endoscopio' },
        { v: 'IV', label: 'IV', hint: 'Sin pliegue, hiato abierto; suele asociar hernia hiatal' },
      ] },
      { id: 'tecnica', label: 'Técnica', type: 'multi', default: ['luz blanca HD'], hint: 'También suma lo marcado en «Técnica de imagen» de Datos del examen', options: [
        { v: 'luz blanca HD', label: 'Luz blanca HD' },
        { v: 'NBI', label: 'NBI', hint: 'Narrow Band Imaging (Olympus)' },
        { v: 'BLI', label: 'BLI', hint: 'Blue Light Imaging (Fujifilm)' },
        { v: 'LCI', label: 'LCI', hint: 'Linked Color Imaging (Fujifilm): MI en color lavanda' },
        { v: 'TXI', label: 'TXI', hint: 'Texture and Color Enhancement Imaging (Olympus)' },
        { v: 'magnificación', label: 'Magnificación' },
        { v: 'índigo carmín', label: 'Índigo carmín', hint: 'Cromoendoscopia convencional' },
        { v: 'ácido acético', label: 'Ácido acético' },
      ] },
      { id: 'kimura', label: 'Atrofia Kimura-Takemoto', type: 'chips', default: 'C-0', pin: true, options: [
        { v: 'C-0', label: 'C-0', hint: 'Sin atrofia endoscópica' },
        { v: 'C-1', label: 'C-1', hint: 'Borde atrófico en el antro (leve)' },
        { v: 'C-2', label: 'C-2', hint: 'Borde en curvatura menor del cuerpo inferior (leve)' },
        { v: 'C-3', label: 'C-3', hint: 'Borde en curvatura menor del cuerpo superior, sin pasar el cardias (moderada)' },
        { v: 'O-1', label: 'O-1', hint: 'Borde sobrepasa el cardias, entre curvatura menor y pared anterior (moderada)' },
        { v: 'O-2', label: 'O-2', hint: 'Borde en la pared anterior del cuerpo (grave)' },
        { v: 'O-3', label: 'O-3', hint: 'Borde entre pared anterior y curvatura mayor; atrofia extensa (grave)' },
      ] },
      { id: 'grado', label: 'Grado de atrofia', type: 'chips', default: '', pin: true, show: function (v) { return v.kimura && v.kimura !== 'C-0'; },
        hint: 'Vacío = automático (C-1/C-2 leve, C-3/O-1 moderada, O-2/O-3 grave)', options: [
          { v: 'leve', label: 'Leve' }, { v: 'moderada', label: 'Moderada' }, { v: 'grave', label: 'Grave' }] },
      { id: 'rac', label: 'RAC', type: 'chips', default: '', pin: true, options: [
        { v: 'presente', label: 'Presente', hint: 'Disposición regular de vénulas colectoras (puntos rojos regulares) en cuerpo y ángulo' },
        { v: 'ausente', label: 'Ausente', hint: 'No se identifica la disposición regular de vénulas colectoras' },
      ] },
      { id: 'yagi', label: 'Yagi (magnificación, cuerpo)', type: 'chips', default: '', pin: true, hint: 'Clasificación de Yagi del patrón microvascular y de criptas del cuerpo gástrico con magnificación', options: [
        { v: 'Z-0', label: 'Z-0', hint: 'Red capilar y vénulas colectoras regulares con criptas puntiformes (patrón normal)' },
        { v: 'Z-1', label: 'Z-1', hint: 'Red capilar poco definida; vénulas colectoras aún visibles' },
        { v: 'Z-2', label: 'Z-2', hint: 'No se ven red capilar ni vénulas colectoras; criptas blanquecinas y agrandadas' },
        { v: 'Z-3', label: 'Z-3', hint: 'Criptas agrandadas con eritema y pérdida de vénulas colectoras' },
      ] },
      { id: 'nodular', label: 'Patrón nodular fino antral', type: 'bool', default: false, hint: 'Nodularidad fina y homogénea del antro' },
      { id: 'eggim_on', label: 'Evaluar EGGIM', type: 'bool', default: false, pin: true, hint: 'Endoscopic Grading of Gastric Intestinal Metaplasia (5 territorios, 0-2 cada uno)' },
      { id: 'eg_ame', pin: true, label: 'EGGIM · antro curvatura menor', type: 'chips', options: EG_OPTS, default: '0', show: function (v) { return !!v.eggim_on; } },
      { id: 'eg_ama', pin: true, label: 'EGGIM · antro curvatura mayor', type: 'chips', options: EG_OPTS, default: '0', show: function (v) { return !!v.eggim_on; } },
      { id: 'eg_inc', pin: true, label: 'EGGIM · incisura', type: 'chips', options: EG_OPTS, default: '0', show: function (v) { return !!v.eggim_on; } },
      { id: 'eg_cme', pin: true, label: 'EGGIM · cuerpo curvatura menor', type: 'chips', options: EG_OPTS, default: '0', show: function (v) { return !!v.eggim_on; } },
      { id: 'eg_cma', pin: true, label: 'EGGIM · cuerpo curvatura mayor', type: 'chips', options: EG_OPTS, default: '0', show: function (v) { return !!v.eggim_on; } },
      // solo para la vigilancia al pie (MAPS III 2025 / AGA 2020); no se redacta en el cuerpo del informe
      { id: 'gim_riesgo', label: 'Metaplasia intestinal: histología previa / riesgo', type: 'multi', default: [], pin: true, hint: 'Solo orienta el intervalo de vigilancia en las recomendaciones (MAPS III 2025 / AGA 2020)', options: [
        { v: 'olgim34', label: 'OLGIM III-IV', hint: 'Estadio OLGIM (u OLGA) III-IV en biopsias previas' },
        { v: 'olgim12', label: 'OLGIM I-II', hint: 'Estadio OLGIM I-II en biopsias previas' },
        { v: 'extensa', label: 'MI extensa', hint: 'Metaplasia intestinal en antro y cuerpo' },
        { v: 'limitada', label: 'MI limitada', hint: 'Metaplasia intestinal limitada al antro o incisura' },
        { v: 'incompleta', label: 'MI incompleta', hint: 'Subtipo incompleto (colónico) en la histología' },
        { v: 'fam', label: 'Familiar con cáncer gástrico', hint: 'Antecedente de cáncer gástrico en familiar de primer grado' }] },
      { id: 'kyoto_on', label: 'Calcular puntaje de Kyoto', type: 'bool', default: false, pin: true, hint: 'Clasificación de Kyoto de gastritis: atrofia 0-2, metaplasia intestinal 0-2, hipertrofia de pliegues 0-1, nodularidad 0-1, enrojecimiento difuso 0-2 (total 0-8). Componente sin marcar = automático desde Kimura, EGGIM, pliegues y patrón nodular' },
      { id: 'ky_atr', label: 'Kyoto · atrofia', type: 'chips', default: '', pin: true, show: function (v) { return !!v.kyoto_on; }, hint: 'Sin marcar = según Kimura (C-0/C-1 → 0, C-2/C-3 → 1, O-1 a O-3 → 2)', options: [
        { v: '0', label: '0', hint: 'Sin atrofia o C-1' }, { v: '1', label: '1', hint: 'C-2 o C-3' }, { v: '2', label: '2', hint: 'O-1 a O-3' }] },
      { id: 'ky_mi', label: 'Kyoto · metaplasia intestinal', type: 'chips', default: '', pin: true, show: function (v) { return !!v.kyoto_on; }, hint: 'Sin marcar = según EGGIM si está activo; si no, 0', options: [
        { v: '0', label: '0', hint: 'Sin metaplasia intestinal' }, { v: '1', label: '1', hint: 'Limitada al antro' }, { v: '2', label: '2', hint: 'Se extiende al cuerpo' }] },
      { id: 'ky_pl', label: 'Kyoto · hipertrofia de pliegues', type: 'chips', default: '', pin: true, show: function (v) { return !!v.kyoto_on; }, hint: 'Sin marcar = según campo Pliegues (engrosados → 1)', options: [
        { v: '0', label: '0', hint: 'Pliegues ≤5 mm, se aplanan con la insuflación' }, { v: '1', label: '1', hint: 'Pliegues engrosados (>5 mm) que no se aplanan con la insuflación' }] },
      { id: 'ky_nod', label: 'Kyoto · nodularidad', type: 'chips', default: '', pin: true, show: function (v) { return !!v.kyoto_on; }, hint: 'Sin marcar = según Patrón nodular fino antral', options: [
        { v: '0', label: '0', hint: 'Ausente' }, { v: '1', label: '1', hint: 'Patrón nodular fino presente' }] },
      { id: 'ky_eri', label: 'Kyoto · enrojecimiento difuso', type: 'chips', default: '0', pin: true, show: function (v) { return !!v.kyoto_on; }, options: [
        { v: '0', label: '0', hint: 'Ausente' }, { v: '1', label: '1', hint: 'Leve, o con RAC presente' }, { v: '2', label: '2', hint: 'Intenso' }] },
      { id: 'emura', label: 'EMURA: fotodocumentación sistemática de 28 áreas completa', type: 'bool', default: false, wide: true, pin: true, hint: 'Marca si completaste el protocolo de 28 fotos de Emura (o Kenshi Yao 22 fotos)' },
    ],
    text: function (v, h, ctx) {
      var out = [];
      var tv = Object.assign({}, v, { tecnica: tecUnion(v, ctx) });
      // (revisor) estómago operado: bypass / gastrectomía total → el hallazgo describe la anatomía; aquí solo la técnica
      var fids = (ctx && ctx.findingIds) || [];
      // bypass: el hallazgo describe reservorio, anastomosis y asas; aquí solo contenido/limpieza y técnica
      if (fids.indexOf('est_bypass') >= 0) { var tb = torontoStr(v, ctx), cb = v.contenido !== 'vacio' ? CONTENIDO[v.contenido] || '' : ''; return h.join(cb ? h.sent(cb, tb ? '(' + tb + ')' : '') : (tb ? h.sent('Limpieza de la mucosa:', tb) : ''), tecnicaSent(h, tv)); }
      if (fids.indexOf('est_gastrectomia_total') >= 0) return tecnicaSent(h, tv);
      if (eyAnast(ctx)) return ''; // anastomosis esofagoyeyunal descrita en Esófago: no hay estómago
      var operado = fids.indexOf('est_billroth') >= 0 || fids.indexOf('est_manga') >= 0;
      // impactación esofágica no resuelta: no se explora el estómago
      var stop0 = noAvanzaInfo(ctx);
      if (!(ctx && ctx.hasFindings) && stop0 && stop0.seg === 'esofago')
        return h.sent('No se evalúa el estómago por no lograr franquear', stop0.por);
      // contenido + Toronto
      var tor = torontoStr(v, ctx);
      var cont = CONTENIDO[v.contenido] || '';
      // con sangre, contenido retenido o cuerpo extraño descrito como hallazgo, no afirmar lumen limpio (ni Toronto por defecto);
      // con restos hemáticos como hallazgo, el contenido lo describe el hallazgo (no repetir hematina)
      var sangre = fids.indexOf('hem_sangrado') >= 0;
      if ((v.contenido === 'vacio' && (sangre || fids.indexOf('est_bezoar') >= 0 || fids.indexOf('x_ce_gastroduodenal') >= 0)) || (sangre && v.contenido === 'hematina')) { cont = ''; tor = ''; }
      // bolo / cuerpo extraño empujado desde el esófago: queda en el estómago
      var empujado = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).filter(function (fi) { return fi.fid === 'eso_cuerpo_extrano' && fi.v && fi.v.manejo === 'push'; })[0];
      if (empujado && (v.contenido === 'vacio' || !v.contenido)) {
        cont = empujado.v.tipo === 'bolo' ? 'En el lumen gástrico se observa el bolo alimentario desplazado desde el esófago' : 'En el lumen gástrico se observa el cuerpo extraño desplazado desde el esófago';
        tor = '';
      }
      // contenido hemático abundante o que limita la visión: no afirmar mucosa normal, Hill ni atrofia
      var lim = visionLimitada(ctx);
      if (lim) {
        if (dis0(v)) out.push(h.sent(dis0(v)));
        out.push(tecnicaSent(h, tv));
        out.push(h.sent('La evaluación de la mucosa gástrica se encuentra limitada por el contenido hemático, por lo que no es posible descartar lesiones en las áreas no visualizadas'));
        return h.join.apply(null, out);
      }
      // restos alimentarios abundantes o bezoar que limita: no afirmar mucosa normal completa ni Kimura C-0
      var limR = restosLimitan(v, ctx);
      if (cont) out.push(h.sent(cont, tor ? '(' + tor + ')' : ''));
      else if (tor) out.push(h.sent('Limpieza de la mucosa:', tor));
      // distensión + pliegues
      var dis = ''; // distensión eliminada (v1.2.9, Lucho: no la usan)
      // (EDA-2) un hallazgo que describe los pliegues (gigantes, autoinmune, linfoma, hiperplásica) sustituye «pliegues de aspecto normal»
      var plH = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).some(function (fi) {
        var fv = (fi && fi.v) || {};
        return fi && (fi.fid === 'x_pliegues_gigantes' || fi.fid === 'est_autoinmune' || (fi.fid === 'les_linfoma' && (fv.patron || []).indexOf('pliegues engrosados') >= 0) || (fi.fid === 'les_neo_gastrica_avanzada' && fv.borrmann === 'IV') || (fi.fid === 'est_gastropatia' && fv.tipo === 'hiperplasica'));
      });
      var pl = { normales: plH || neoTope(ctx) < 2 ? '' : 'pliegues de aspecto normal', engrosados: 'pliegues engrosados que no se aplanan completamente con la insuflación', atenuados: 'pliegues del cuerpo atenuados' }[v.pliegues] || '';
      if (dis || pl) out.push(h.sent(h.list([dis, pl])));
      // técnica y retrovisión (antes de describir la mucosa, que queda junto a los hallazgos)
      out.push(tecnicaSent(h, tv));
      // Hill I (cardias ceñido) es incompatible con una hernia hiatal descrita en Esófago: se omite
      var efs = (ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || [];
      // también hernia mixta/tipo IV (est_hernia_pe) o lesiones de Cameron (implican hernia) en esófago o estómago
      var conHernia = efs.concat((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).some(function (fi) {
        return fi && (fi.fid === 'eso_hernia_hiatal' || fi.fid === 'hem_cameron' || fi.fid === 'est_hernia_pe' || fi.fid === 'x_volvulo_gastrico');
      });
      // si un hallazgo gástrico se describe "en retrovisión", el Hill no repite la expresión
      var retroF = fids.some(function (x) { return RETRO_F.indexOf(x) >= 0; })
        || efs.some(function (fi) { return fi && fi.fid === 'eso_acalasia' && fi.v && fi.v.retro !== false; }); // la acalasia ya dice "En retrovisión, región cardial…"
      // urgencia / UCI / pabellón: no se escriben por defecto las frases de tamizaje (Hill I, Kimura C-0)
      var urg = ['urgencia', 'UCI', 'pabellón'].indexOf(((ctx && ctx.values && ctx.values.eda_datos) || {}).contexto) >= 0;
      var sinCardias = fids.indexOf('est_funduplicatura') >= 0 || efs.some(function (fi) { return fi && fi.fid === 'eso_anastomosis'; }); // funduplicatura o esofagectomía: Hill no aplica
      if (v.hill === 'I' && sinVer(ctx).indexOf('fondo') >= 0) sinCardias = true; // fondo no explorado: tampoco la retrovisión
      if (neoTope(ctx) < 2) sinCardias = true; // tumor alto infranqueable: no hay retrovisión
      if (v.hill === 'I' && fids.indexOf('est_manga') >= 0) sinCardias = true; // manga: la retrovisión no se da por hecha
      if (HILL[v.hill] && !sinCardias && !(conHernia && v.hill === 'I') && !(urg && v.hill === 'I')) out.push(retroF ? h.sent(h.cap(HILL[v.hill])) : h.sent('En retrovisión,', HILL[v.hill]));
      // Hill omitido por la hernia hiatal descrita en Esófago: la retrovisión no desaparece del informe
      else if (conHernia && v.hill === 'I' && !retroF && sinVer(ctx).indexOf('fondo') < 0 && efs.some(function (fi) { return fi && fi.fid === 'eso_hernia_hiatal'; })) out.push('En retrovisión, se aprecia el saco herniario descrito.');
      // esofagectomía con ascenso gástrico: el estómago es la plastia (sin fondo ni Kimura por defecto)
      var plastia = efs.some(function (fi) { return fi && fi.fid === 'eso_anastomosis' && fi.v && fi.v.tipo === 'esofagogástrica'; });
      // mucosa / atrofia
      var atro = v.kimura && v.kimura !== 'C-0' && KIMURA[v.kimura];
      if (atro) {
        var g = kimuraGrado(v);
        out.push(h.sent('Se aprecia mucosa pálida y adelgazada, con visibilidad del patrón vascular submucoso, de aspecto endoscópico atrófico, Kimura-Takemoto', v.kimura + (g ? ' (' + g + '),' : ','), KIMURA[v.kimura]));
        if (!ctx.hasFindings && !v.nodular && !limR) out.push('Sin erosiones, úlceras ni lesiones elevadas o deprimidas.');
      } else if (!ctx.hasFindings && sinVer(ctx).length && !limR && !plastia) {
        out.push(mucosaConHallazgos(h, ctx, operado, v.nodular)); // hay regiones que no exploró: solo se describen las que vio
      } else if (!ctx.hasFindings && limR) {
        out.push('En las áreas visualizadas, mucosa gástrica de color y relieve conservados.');
      } else if (!ctx.hasFindings && plastia) {
        out.push('Mucosa de la plastia gástrica de color y relieve conservados, sin erosiones, úlceras ni lesiones elevadas o deprimidas.');
      } else if (!ctx.hasFindings) {
        out.push(v.nodular ? 'Mucosa de fondo, cuerpo y ángulo de color y relieve conservados, sin erosiones, úlceras ni lesiones elevadas o deprimidas.'
          : 'Mucosa de fondo, cuerpo, ángulo y antro de color y relieve conservados, sin erosiones, úlceras ni lesiones elevadas o deprimidas.');
        // Kimura C-0 explícito: se declara la ausencia de atrofia, salvo pliegues atenuados o Kyoto con atrofia
        var ky0 = kyoto(v, ctx);
        // várices / hipertensión portal: no se declara Kimura C-0 por defecto (la gastropatía portal altera el aspecto de la mucosa; Lucho)
        if (v.kimura === 'C-0' && !urg && !portalEst(ctx) && v.pliegues !== 'atenuados' && !(ky0 && ky0.atr > 0)) out.push('Sin signos endoscópicos de atrofia (Kimura-Takemoto C-0).');
      } else {
        var mch = mucosaConHallazgos(h, ctx, operado, v.nodular);
        if (limR && /^Mucosa de fondo, cuerpo, ángulo y antro/.test(mch)) mch = 'En las áreas visualizadas, mucosa gástrica de color y relieve conservados.';
        out.push(mch);
      }
      // (UX-14) RAC «presente» (plantilla de tamizaje) contradice una atrofia que ya alcanza ángulo/cuerpo (Kimura C-2 a O-3): no se escribe
      var racAtr = atro && v.kimura !== 'C-1';
      if (v.rac === 'presente' && !racAtr) out.push('Se identifica disposición regular de vénulas colectoras (RAC) en cuerpo y ángulo.');
      if (v.rac === 'ausente') out.push('No se identifica disposición regular de vénulas colectoras (RAC negativo).');
      var YG = { 'Z-0': 'red capilar y vénulas colectoras regulares, con criptas puntiformes', 'Z-1': 'red capilar poco definida con vénulas colectoras visibles', 'Z-2': 'pérdida de red capilar y vénulas colectoras, con criptas blanquecinas agrandadas', 'Z-3': 'criptas agrandadas con eritema y pérdida de vénulas colectoras' };
      if (YG[v.yagi]) out.push('Con magnificación, la mucosa del cuerpo muestra ' + YG[v.yagi] + ' (Yagi ' + v.yagi + ').');
      if (v.nodular) out.push('En el antro se aprecia patrón nodular fino.');
      // EGGIM
      var e = eggim(tv);
      if (e) {
        var et = eggimTec(tv);
        out.push(h.sent('Metaplasia intestinal evaluada', et ? 'con ' + et : '', 'en los cinco territorios: EGGIM', e.total + '/10',
          '(antro ' + e.antro + ', incisura ' + e.inc + ', cuerpo ' + e.cuerpo + ')'));
      }
      // Kyoto: solo puntaje y componentes descriptivos (sin inferir estado de H. pylori)
      var ky = kyoto(tv, ctx);
      if (ky) out.push(h.sent(kyotoStr(ky)));
      if (v.emura) out.push('Fotodocumentación sistemática de 28 áreas completa.');
      return h.join.apply(null, out);
    },
    conclNormal: function () { return null; },
    concl: function (v, h, ctx) {
      var lines = [];
      if (visionLimitada(ctx)) return []; // la limitación ya figura en la conclusión del hallazgo de sangrado
      if (noAvanza(ctx) === 'esofago' && !(ctx && ctx.hasFindings)) return []; // estómago no evaluado
      var e = eggim(v);
      var eg = e && e.total > 0 ? 'EGGIM ' + e.total + '/10' : '';
      if (v.contenido === 'alim_abund' && !restosLimitan(null, ctx)) lines.push('Restos alimentarios abundantes en estómago, que limitan la evaluación');
      // hematina y pliegues engrosados no son "dentro de límites normales"
      var fsC = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).filter(function (fi) { return fi && fi.v; });
      // hematina sin lesión hemorrágica descrita (si la hay, la explica)
      var SS = (ctx && ctx.sections) || {}, hemF = ['esofago', 'estomago', 'duodeno'].some(function (k) { return ((SS[k] && SS[k].findings) || []).some(function (fi) { return fi && /^hem_/.test(fi.fid); }); });
      if (v.contenido === 'hematina' && !hemF) lines.push('Restos de hematina en estómago');
      // pliegues engrosados: solo en el cuerpo del informe, no es un diagnóstico para la conclusión (Lucho, v1.2.29)
      var combo = atrMiCombo(h, ctx);
      if (combo) lines.push(combo);
      else if (v.kimura && v.kimura !== 'C-0' && KIMURA[v.kimura]) {
        var g = kimuraGrado(v);
        // MI focal (hallazgo) se funde en la línea de la atrofia, salvo que ya haya EGGIM
        var mif = eg ? '' : miFocalTxt(h, ctx);
        lines.push('Gastropatía crónica de aspecto endoscópico atrófico, Kimura-Takemoto ' + v.kimura + (eg ? ', con áreas de aspecto endoscópico de metaplasia intestinal (' + eg + ')' : '') + (mif ? ', con ' + mif : ''));
      } else if (eg) {
        var fsE = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).filter(function (fi) { return fi && fi.v; });
        lines.push('Áreas de aspecto endoscópico de metaplasia intestinal gástrica ' + miLocs(h, v, fsE).replace(/^multifocal /, ''));
      }
      if (v.nodular) lines.push('Patrón nodular fino antral');
      // Hill III/IV (válvula incompetente) va a la conclusión, salvo que una hernia ya descrita la cubra
      if ((v.hill === 'III' || v.hill === 'IV') && !excluido(ctx)) {
        var S = (ctx && ctx.sections) || {}, hz = ((S.esofago && S.esofago.findings) || []).concat((S.estomago && S.estomago.findings) || []).some(function (fi) { return fi && (fi.fid === 'eso_hernia_hiatal' || fi.fid === 'est_hernia_pe' || fi.fid === 'hem_cameron'); });
        if (!hz) lines.push('Válvula gastroesofágica Hill ' + v.hill);
      }
      var ky = kyoto(v, ctx);
      if (ky) lines.push('Puntaje de Kyoto ' + ky.total + '/8');
      return lines;
    },
  });

  // ================= HALLAZGOS =================
  var G_GASTRITIS = 'Gastritis y gastropatías';
  var G_MI = 'Atrofia y metaplasia';
  var G_OTROS = 'Otros hallazgos gástricos';
  var G_QX = 'Estómago operado / dispositivos';

  var DISTR = [
    { v: 'antral', label: 'Antral' }, { v: 'corporal', label: 'Corporal' }, { v: 'pangastritis', label: 'Pangastritis', hint: 'Compromiso de antro y cuerpo' },
  ];
  var DISTR_TXT = { antral: 'en el antro', corporal: 'en el cuerpo', pangastritis: 'en el antro y el cuerpo' };
  var DISTR_CONCL = { antral: 'antral', corporal: 'corporal', pangastritis: 'difusa' };
  var SEV = [{ v: 'leve', label: 'Leve' }, { v: 'moderada', label: 'Moderada' }, { v: 'grave', label: 'Grave' }];

  // --- Lesión cáustica gástrica / duodenal (Zargar)
  var ZARGAR_GD = [
    { v: '0', label: '0', hint: 'Mucosa normal' },
    { v: 'I', label: 'I', hint: 'Edema e hiperemia de la mucosa' },
    { v: 'IIa', label: 'IIa', hint: 'Friabilidad, hemorragias, erosiones, ampollas, exudados y úlceras superficiales' },
    { v: 'IIb', label: 'IIb', hint: 'IIa + úlceras profundas o circunferenciales. Alto riesgo de estenosis' },
    { v: 'IIIa', label: 'IIIa', hint: 'Áreas pequeñas y dispersas de necrosis. Alto riesgo de estenosis y perforación' },
    { v: 'IIIb', label: 'IIIb', hint: 'Necrosis extensa. Alto riesgo de perforación y mortalidad' },
    { v: 'IV', label: 'IV', hint: 'Perforación' },
  ];
  var ZGD_TXT = {
    I: 'mucosa con edema e hiperemia',
    IIa: 'mucosa friable, con hemorragias, erosiones, exudados y úlceras superficiales',
    IIb: 'mucosa friable, con exudados y úlceras profundas',
    IIIa: 'mucosa con úlceras profundas y áreas pequeñas y dispersas de necrosis (coloración negruzca)',
    IIIb: 'necrosis extensa de la mucosa',
    IV: 'necrosis transmural con perforación',
  };
  function artGD(sec, x) {
    x = String(x || '').trim(); if (!x) return '';
    if (sec !== 'duodeno') return art(x);
    var m = /^bulbo (cara \w+)$/.exec(x);
    return m ? 'la ' + m[1] + ' del bulbo' : 'la ' + x;
  }
  EndoApp.finding({
    id: 'est_caustica', label: 'Lesión cáustica gástrica / duodenal (Zargar)', group: G_GASTRITIS, where: ['estomago', 'duodeno'],
    keywords: 'caustico caustica zargar acido alcali ingesta gastropatia caustica duodenitis necrosis',
    fields: [
      { id: 'grado', label: 'Zargar', type: 'chips', options: ZARGAR_GD, default: 'IIa' },
      { id: 'agente', label: 'Agente', type: 'chips', default: '', options: ['álcali', 'ácido', 'no precisado'] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: [] },
      { id: 'detenido', label: 'Examen detenido por necrosis', type: 'bool', default: false, show: function (v) { return /^(III|IV)/.test(v.grado || ''); } },
    ],
    text: function (v, h, ctx) {
      var sec = ctx && ctx.section === 'duodeno' ? 'duodeno' : 'estomago';
      var l = arr(v.locs).map(function (x) { return artGD(sec, x); });
      var donde = l.length ? 'En ' + h.list(l) : sec === 'duodeno' ? 'En el duodeno' : 'En el estómago';
      var org = sec === 'duodeno' ? 'duodenal' : 'gástrica';
      var ag = v.agente && v.agente !== 'no precisado' ? ' por ' + v.agente : '';
      if (v.grado === '0') return h.sent(donde + ' se observa mucosa de aspecto normal, sin lesiones por cáustico (Zargar 0)');
      var s1 = h.sent(donde + ' se observa ' + (ZGD_TXT[v.grado] || 'daño de la mucosa') + ', compatible con lesión cáustica ' + org + ag + (v.grado ? ' Zargar ' + v.grado : ''));
      var s2 = v.grado === 'IV' ? h.sent('Hallazgo de alto riesgo vital; se sugiere evaluación quirúrgica urgente')
        : /^(IIb|IIIa|IIIb)$/.test(v.grado || '') ? h.sent('Lesión de alto riesgo de estenosis' + (/^III/.test(v.grado) ? ' y perforación' : '')) : '';
      var s3 = v.detenido && /^(III|IV)/.test(v.grado || '') ? h.sent('Dada la extensión de la necrosis, no se progresa el equipo más allá de este nivel') : '';
      return h.join(s1, s2, s3);
    },
    concl: function (v, h, ctx) {
      var sec = ctx && ctx.section === 'duodeno' ? 'duodeno' : 'estomago';
      if (v.grado === '0') return (sec === 'duodeno' ? 'Duodeno' : 'Estómago') + ' sin lesiones por cáustico (Zargar 0)';
      var t = 'Lesión cáustica ' + (sec === 'duodeno' ? 'duodenal' : 'gástrica') + (v.agente && v.agente !== 'no precisado' ? ' por ' + v.agente : '') + (v.grado ? ', Zargar ' + v.grado : '');
      if (v.grado === 'IV') return t + '; SE SUGIERE EVALUACIÓN QUIRÚRGICA URGENTE';
      if (/^(IIb|IIIa|IIIb)$/.test(v.grado || '')) t += ', de alto riesgo de estenosis' + (/^III/.test(v.grado) ? ' y perforación' : '');
      return t;
    },
  });

  // --- Gastropatía (Sydney endoscópica)
  var SYD = {
    eritematosa: ['Se observa eritema en parches y estrías, con mucosa edematosa', 'gastropatía eritematosa', 'Gastropatía eritematosa'],
    erosiva_plana: ['Se observan erosiones planas, con halo eritematoso y fondo de fibrina', 'gastropatía erosiva plana', 'Gastropatía erosiva plana'],
    erosiva_elevada: ['Se observan erosiones sobre pliegues o nódulos elevados, de aspecto varioliforme', 'gastropatía erosiva elevada', 'Gastropatía erosiva elevada'],
    atrofica: ['Se aprecia mucosa pálida y adelgazada, con visibilidad del patrón vascular submucoso', 'gastropatía de aspecto endoscópico atrófico', 'Gastropatía crónica de aspecto endoscópico atrófico'],
    hemorragica: ['Se observan petequias y hemorragias subepiteliales, sin sangrado activo', 'gastropatía hemorrágica', 'Gastropatía hemorrágica'],
    hiperplasica: ['Se aprecian pliegues engrosados que no se aplanan con la insuflación', 'gastropatía hiperplásica de pliegues', 'Gastropatía hiperplásica de pliegues'],
    nodular: ['Se aprecia patrón nodular fino de la mucosa', 'gastropatía nodular', 'Gastropatía nodular'],
    congestiva: ['Se observa mucosa edematosa y congestiva', 'gastropatía congestiva', 'Gastropatía congestiva'],
    reflujo: ['Se observa eritema y edema de la mucosa con lago bilioso', 'gastropatía por reflujo enterogástrico', 'Gastropatía por reflujo enterogástrico'],
  };
  EndoApp.finding({
    id: 'est_gastropatia', label: 'Gastropatía (Sydney endoscópica)', group: G_GASTRITIS, where: ['estomago'],
    keywords: 'gastritis gastropatia eritematosa exudativa sydney erosiva hemorragica atrofica hiperplasica reflujo biliar',
    fields: [
      { id: 'tipo', label: 'Categoría Sydney', type: 'chips', default: 'eritematosa', options: [
        { v: 'eritematosa', label: 'Eritematosa', hint: 'Eritema en parches o estrías, edema, exudado' },
        { v: 'erosiva_plana', label: 'Erosiva plana', hint: 'Erosiones planas con halo eritematoso' },
        { v: 'erosiva_elevada', label: 'Erosiva elevada', hint: 'Erosiones en cima de nódulos/pliegues (varioliforme)' },
        { v: 'atrofica', label: 'Atrófica', hint: 'Mucosa pálida, adelgazada, vasos submucosos visibles' },
        { v: 'hemorragica', label: 'Hemorrágica', hint: 'Petequias y hemorragias subepiteliales' },
        { v: 'hiperplasica', label: 'Hiperplásica de pliegues', hint: 'Pliegues gruesos que no se aplanan con insuflación' },
        { v: 'nodular', label: 'Nodular', hint: 'Patrón nodular fino (folicular) de la mucosa' },
        { v: 'reflujo', label: 'Reflujo enterogástrico', hint: 'Eritema/edema con bilis, típico de estómago operado' },
        { v: 'congestiva', label: 'Congestiva', hint: 'Mucosa edematosa y congestiva, sin erosiones' },
      ] },
      { id: 'distr', label: 'Distribución', type: 'chips', default: 'antral', options: DISTR },
      { id: 'sev', label: 'Intensidad', type: 'chips', default: 'leve', options: SEV },
    ],
    text: function (v, h, ctx) {
      // (UX-6) atrófica con Kimura ≠ C-0: la mucosa pálida y adelgazada ya está descrita por Kimura; solo se agrega la intensidad
      if (v.tipo === 'atrofica' && kimAtr(ctx && ctx.values && ctx.values.estomago)) return v.sev ? h.sent(h.cap(DISTR_TXT[v.distr] || 'en la mucosa gástrica') + ', los cambios atróficos descritos son de intensidad ' + v.sev) : '';
      var s = SYD[v.tipo] || ['Se observan alteraciones inflamatorias de la mucosa', 'gastropatía', 'Gastropatía'];
      var d = DISTR_TXT[v.distr] || '';
      // sujeto plural (erosiones, petequias, pliegues): "compatibles"
      var plS = /^Se (observan|aprecian)/.test(s[0]);
      return h.sent(d ? h.cap(d) + ' ' + h.lc(s[0].charAt(0)) + s[0].slice(1) : s[0], plS ? ', compatibles con' : ', compatible con', s[1], v.sev ? 'de intensidad ' + v.sev : '', '(clasificación de Sydney endoscópica)');
    },
    concl: function (v, h, ctx) {
      if (v.tipo === 'atrofica' && (atrMiCombo(h, ctx) || kimAtr(ctx && ctx.values && ctx.values.estomago))) return ''; // (UX-6) la línea de Kimura ya la incluye
      var s = SYD[v.tipo] || [, , 'Gastropatía'];
      // atrófica: "Gastropatía crónica de aspecto endoscópico atrófico, antral, leve" (sin afirmar histología)
      return [s[2], DISTR_CONCL[v.distr] || '', v.tipo === 'atrofica' ? '' : (v.sev || '')].filter(Boolean).join(v.tipo === 'atrofica' ? ', ' : ' ');
    },
    biopsy: function (v) { return 'gastropatía ' + (DISTR_CONCL[v.distr] || ''); },
  });

  // --- Erosiones
  EndoApp.finding({
    id: 'est_erosiones', label: 'Erosiones gástricas', group: G_GASTRITIS, where: ['estomago'],
    keywords: 'erosion erosiones varioliforme hematina',
    fields: [
      { id: 'n', label: 'Número', type: 'chips', default: 'multiples', options: [
        { v: 'unica', label: 'Única' }, { v: 'escasas', label: 'Escasas (<5)' }, { v: 'multiples', label: 'Múltiples (≥5)' }] },
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'planas', options: [
        { v: 'planas', label: 'Planas' }, { v: 'elevadas', label: 'Elevadas (varioliformes)', hint: 'Sobre nódulo con depresión central' }] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['antro'] },
      { id: 'size', label: 'Tamaño máx.', type: 'size', default: '' },
      { id: 'hematina', label: 'Con hematina', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var pl = v.n !== 'unica';
      var n = { unica: 'una erosión', escasas: 'escasas erosiones', multiples: 'múltiples erosiones' }[v.n] || 'erosiones';
      var t = v.tipo === 'elevadas' ? (pl ? 'elevadas, de aspecto varioliforme' : 'elevada, de aspecto varioliforme') : (v.tipo === 'planas' ? (pl ? 'planas' : 'plana') : '');
      return h.sent('Se observa' + (pl ? 'n' : ''), n, t, enArt(h, v.locs) + ',',
        h.has(v.size) ? (pl ? 'la mayor de ' : 'de ') + h.mm(v.size) + ',' : '',
        v._tal ? (v.hematina ? 'con restos de hematina' : '') : 'con fondo de fibrina' + (v.hematina ? ', restos de hematina' : '') + ' y halo eritematoso, sin sangrado activo'); // traído de un texto: solo lo que ese texto dijo (v1.2.80)
    },
    concl: function (v, h) {
      var t = v.tipo === 'elevadas' ? 'Erosiones gástricas elevadas' : 'Erosiones gástricas';
      if (v.n === 'unica') t = v.tipo === 'elevadas' ? 'Erosión gástrica elevada' : 'Erosión gástrica';
      return h.sent(t, aNivel(h, v.locs, 'en ')).replace(/\.$/, '');
    },
    biopsy: function (v, h) { return 'erosiones ' + aNivel(h, v.locs, 'de '); },
  });

  // --- Gastritis nodular
  EndoApp.finding({
    id: 'est_nodular', label: 'Gastritis nodular (patrón nodular fino)', group: G_GASTRITIS, where: ['estomago'],
    keywords: 'nodular folicular patron nodular fino',
    fields: [
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'antro', options: [
        { v: 'antro', label: 'Antro' }, { v: 'antro_ang', label: 'Antro y ángulo' }, { v: 'difusa', label: 'Antro y cuerpo' }] },
      { id: 'eritema', label: 'Eritema difuso asociado', type: 'bool', default: false },
      { id: 'moco', label: 'Moco blanquecino adherente', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var e = { antro: 'En el antro', antro_ang: 'En el antro y la incisura angularis', difusa: 'En el antro y el cuerpo' }[v.ext] || '';
      var assoc = h.list([v.eritema ? 'eritema difuso' : '', v.moco ? 'moco blanquecino adherente' : '']);
      return h.sent(e ? e + ' se aprecia' : 'Se aprecia', 'patrón nodular fino y homogéneo', assoc ? ', asociado a ' + assoc : '', ', compatible con gastropatía nodular');
    },
    concl: function () { return 'Gastropatía nodular'; },
    biopsy: function () { return 'gastropatía nodular'; },
  });

  // --- Metaplasia intestinal focal
  EndoApp.finding({
    id: 'est_mi_focal', label: 'Metaplasia intestinal focal', group: G_MI, where: ['estomago'],
    keywords: 'metaplasia intestinal lbc light blue crest mtb wos nbi lci lavanda emura',
    fields: [
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['antro'] },
      { id: 'emura', label: 'Área Emura n°', type: 'num', min: 1, max: 28, step: 1, default: '', hint: 'Área del protocolo de Emura: 6 canal pilórico, 7-10 antro, 11-14 cuerpo tercio inferior, 15-18 tercio medio, 19-20 tercio superior, 21 fórnix, 22 cardias, 23-25 curvatura menor (retroflexión), 26 incisura' },
      { id: 'ext', label: 'Extensión', type: 'chips', default: 'focal', options: [
        { v: 'focal', label: 'Parche focal' }, { v: 'multifocal', label: 'Parches múltiples' }] },
      { id: 'signos', label: 'Signos ópticos', type: 'multi', default: ['LBC'], options: [
        { v: 'LBC', label: 'LBC', hint: 'Light blue crest: línea azul-blanquecina en el borde de las crestas epiteliales (NBI/BLI)' },
        { v: 'MTB', label: 'MTB', hint: 'Marginal turbid band: banda turbia blanquecina en el margen epitelial' },
        { v: 'WOS', label: 'WOS', hint: 'White opaque substance: sustancia blanca opaca (lípidos) subepitelial' },
        { v: 'lavanda', label: 'Color lavanda (LCI)', hint: 'MI en color lavanda/púrpura con LCI' },
        { v: 'velloso', label: 'Patrón tubulovelloso', hint: 'Microsuperficie tubular/vellosa en magnificación' },
        { v: 'blanquecino', label: 'Parches blanquecinos (LB)', hint: 'Parches grisáceo-blanquecinos con luz blanca' },
      ] },
      { id: 'tec', label: 'Evaluada con', type: 'chips', default: '', hint: 'Vacío = la cromoendoscopia digital marcada en Datos del examen / Estómago (si no hay, se redacta como luz blanca)', options: ['NBI', 'BLI', 'LCI', 'TXI', 'NBI con magnificación', 'luz blanca'] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
    ],
    text: function (v, h, ctx) {
      var S = { LBC: 'light blue crest (LBC)', MTB: 'marginal turbid band (MTB)', WOS: 'white opaque substance (WOS)', lavanda: 'coloración lavanda', velloso: 'patrón de microsuperficie tubulovelloso', blanquecino: 'parches blanquecinos' };
      var tec = v.tec || digitalDe(ctx);
      // signos que solo se ven con cromoendoscopia digital / magnificación: se omiten si se redacta con luz blanca
      var sig = arr(v.signos).filter(function (x) { return (tec && tec !== 'luz blanca') || x === 'blanquecino'; }).map(function (x) { return S[x] || x; });
      if (!tec || tec === 'luz blanca') tec = 'luz blanca';
      var pl = v.ext === 'multifocal';
      return h.sent(enArt(h, v.locs, true) + (h.has(v.emura) ? ' (área Emura n° ' + v.emura + ')' : ''),
        pl ? 'se observan parches' : 'se observa un parche', 'de mucosa de aspecto endoscópico de metaplasia intestinal',
        h.has(v.size) ? 'de ' + h.mm(v.size) : '',
        sig.length ? ', que con ' + tec + ' ' + (pl ? 'muestran ' : 'muestra ') + h.list(sig) : '');
    },
    concl: function (v, h, ctx) {
      if (miFundida(ctx) || atrMiCombo(h, ctx)) return ''; // ya va en la línea de la atrofia
      var evM = (ctx && ctx.values && ctx.values.estomago) || {}, egM = eggim(evM);
      if (egM && egM.total > 0) return ''; // ya va en la línea del EGGIM, con sus localizaciones
      var fsM = ((ctx && ctx.sections && ctx.sections.estomago && ctx.sections.estomago.findings) || []).filter(function (fi) { return fi && fi.v && fi.fid === 'est_mi_focal'; });
      if (fsM.length > 1) { // varios parches marcados por separado: una sola línea con todas las localizaciones
        var key = function (o) { var c = Object.assign({}, o); delete c._tag; return JSON.stringify(c); };
        if (key(fsM[0].v) !== key(v)) return '';
        return 'Áreas de aspecto endoscópico de metaplasia intestinal ' + miLocs(h, evM, fsM).replace(/^(multi)?focal /, '');
      }
      return h.sent(v.ext === 'multifocal' ? 'Áreas multifocales' : 'Área focal', 'de aspecto endoscópico de metaplasia intestinal', aNivel(h, v.locs, 'en ')).replace(/\.$/, '');
    },
    biopsy: function (v, h) { return 'área de aspecto de metaplasia intestinal ' + aNivel(h, v.locs, 'de ') + (h.has(v.emura) ? ' (Emura ' + v.emura + ')' : ''); },
  });

  // --- Atrofia focal
  EndoApp.finding({
    id: 'est_atrofia_focal', label: 'Atrofia focal', group: G_MI, where: ['estomago'],
    keywords: 'atrofia focal palidez vasos submucosos',
    fields: [
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['antro'] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
    ],
    text: function (v, h) {
      return h.sent(enArt(h, v.locs, true), 'se aprecia un área de mucosa pálida y adelgazada', h.has(v.size) ? 'de ' + h.mm(v.size) : '',
        ', con transparencia del patrón vascular submucoso y pérdida de pliegues, de aspecto endoscópico atrófico');
    },
    concl: function (v, h, ctx) { if (atrMiCombo(h, ctx)) return ''; return h.sent('Área focal de aspecto endoscópico atrófico', aNivel(h, v.locs, 'en ')).replace(/\.$/, ''); },
    biopsy: function (v, h) { return 'atrofia focal ' + aNivel(h, v.locs, 'de '); },
  });

  // --- Gastritis atrófica autoinmune
  EndoApp.finding({
    id: 'est_autoinmune', label: 'Gastritis atrófica autoinmune (patrón corporal)', group: G_MI, where: ['estomago'],
    keywords: 'autoinmune atrofia corporal inversa anemia perniciosa antro respetado',
    // EDA-10 (Lucho): Kimura-Takemoto (atrofia que avanza desde el antro) contradice «antro respetado/sin atrofia»; aviso en pantalla, el informe no cambia
    warn: function (v, ctx) {
      var k = ((ctx && ctx.values && ctx.values.estomago) || {}).kimura;
      return k && k !== 'C-0' && KIMURA[k] ? { text: 'Kimura-Takemoto ' + k + ' (atrofia que parte del antro) y gastritis autoinmune con ' + (v.antro === 'eritema' ? 'antro sin atrofia' : 'antro respetado') + ' se contradicen', field: 'antro', soft: true } : '';
    },
    fields: [
      { id: 'sev', label: 'Atrofia corporal', type: 'chips', default: 'grave', options: SEV },
      { id: 'remanente', label: 'Islotes de mucosa oxíntica remanente', type: 'bool', default: false, hint: 'Pseudopólipos de mucosa oxíntica residual' },
      { id: 'antro', label: 'Antro', type: 'chips', default: 'respetado', options: [
        { v: 'respetado', label: 'Respetado' }, { v: 'eritema', label: 'Con eritema leve' }] },
    ],
    text: function (v, h) {
      return h.join(
        h.sent('En fondo y cuerpo se aprecia mucosa de aspecto endoscópico atrófico', v.sev ? ', de intensidad ' + v.sev + ',' : ',', 'con pérdida de pliegues y marcada visibilidad del patrón vascular submucoso'),
        v.remanente ? 'Se identifican islotes elevados de mucosa de aspecto oxíntico remanente (pseudopólipos).' : '',
        h.sent(v.antro === 'eritema' ? 'Antro con eritema leve, sin atrofia' : 'Antro respetado', ', configurando un patrón atrófico de predominio corporal (inverso), sugerente de gastritis atrófica autoinmune'));
    },
    concl: function (v, h, ctx) {
      // con Kimura o línea atrofia+MI ya consta la atrofia: no repetir "gastropatía crónica de aspecto endoscópico atrófico"
      var ev = (ctx && ctx.values && ctx.values.estomago) || {};
      var dup = (ev.kimura && ev.kimura !== 'C-0' && KIMURA[ev.kimura]) || atrMiCombo(h, ctx);
      return (dup ? 'Patrón atrófico' : 'Gastropatía crónica de aspecto endoscópico atrófico') + ' de predominio corporal, con antro respetado, sugerente de gastritis atrófica autoinmune'; },
    biopsy: function () { return 'cuerpo (Sydney 4-5), atrofia corporal'; },
  });

  // --- Gastropatía por AINEs
  EndoApp.finding({
    id: 'est_aines', label: 'Gastropatía por AINEs', group: G_GASTRITIS, where: ['estomago'],
    keywords: 'aines antiinflamatorios aspirina petequias erosiones',
    fields: [
      { id: 'sig', label: 'Lesiones', type: 'multi', default: ['erosiones', 'petequias'], options: [
        { v: 'erosiones', label: 'Erosiones' }, { v: 'petequias', label: 'Petequias' }, { v: 'eritema', label: 'Eritema' },
        { v: 'hemorragias', label: 'Hemorragias subepiteliales' }] },
      { id: 'distr', label: 'Distribución', type: 'chips', default: 'antral', options: DISTR },
      { id: 'sev', label: 'Intensidad', type: 'chips', default: 'leve', options: SEV },
    ],
    text: function (v, h) {
      var M = { erosiones: 'erosiones múltiples', petequias: 'petequias', eritema: 'eritema en parches', hemorragias: 'hemorragias subepiteliales' };
      var l = arr(v.sig).map(function (x) { return M[x] || x; });
      return h.sent('Se observan', l.length ? h.list(l) : 'alteraciones mucosas', DISTR_TXT[v.distr] || '', ', de intensidad', v.sev || 'leve', ', sin sangrado activo, compatibles con gastropatía por AINEs en el contexto clínico');
    },
    concl: function (v) { return 'Gastropatía' + (DISTR_CONCL[v.distr] ? ' ' + DISTR_CONCL[v.distr] : '') + (v.sev ? ' ' + v.sev : '') + ' por AINEs'; },
  });

  // --- Gastropatía portal hipertensiva
  EndoApp.finding({
    id: 'est_gph', label: 'Gastropatía portal hipertensiva', group: G_GASTRITIS, where: ['estomago'], boost: function (ctx) { return portalEst(ctx); },
    keywords: 'portal hipertensiva mosaico cirrosis mccormack baveno piel de serpiente',
    fields: [
      { id: 'sev', label: 'Severidad (Baveno/McCormack)', type: 'chips', default: 'leve', options: [
        { v: 'leve', label: 'Leve', hint: 'Patrón en mosaico sin signos rojos' },
        { v: 'grave', label: 'Grave', hint: 'Mosaico con manchas rojas/rojo cereza superpuestas o sangrado difuso' },
      ] },
      { id: 'locs', label: 'Ubicación', type: 'locs', default: ['fondo gástrico (fórnix)', 'tercio superior del cuerpo'] },
      { id: 'sangrado', label: 'Sangrado activo en napa', type: 'bool', default: false, show: function (v) { return v.sev === 'grave'; } },
    ],
    text: function (v, h) {
      if (v._tal && v.sev === 'grave' && !v.sangrado) return h.sent(enArt(h, v.locs, true), 'se observa gastropatía portal hipertensiva grave'); // traído de un texto que solo dijo «severa»: ni manchas ni «sin sangrado» (v1.2.80)
      var base = v.sev === 'grave'
        ? 'patrón en mosaico con manchas rojas y rojo cereza superpuestas' + (v.sangrado ? ', con sangrado activo en napa' : ', sin sangrado activo')
        : 'patrón en mosaico' + (v.sev ? ', sin signos rojos' : ''); // sin severidad elegida no se afirma nada de los signos rojos
      return h.sent(enArt(h, v.locs, true), 'se observa', base,
        ', compatible con gastropatía portal hipertensiva', v.sev ? v.sev + ' (McCormack)' : '');
    },
    concl: function (v) { return 'Gastropatía portal hipertensiva' + (v.sev ? ' ' + v.sev : '') + (v.sangrado && v.sev === 'grave' ? ' con sangrado activo' : ''); },
  });

  // --- Xantoma
  EndoApp.finding({
    id: 'est_xantoma', label: 'Xantoma gástrico', group: G_OTROS, where: ['estomago'],
    keywords: 'xantoma xantelasma placa amarilla',
    fields: [
      { id: 'n', label: 'Número', type: 'chips', default: 'unico', options: [{ v: 'unico', label: 'Único' }, { v: 'multiples', label: 'Múltiples' }] },
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'antro' },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
    ],
    text: function (v, h) {
      var pl = v.n === 'multiples';
      return h.sent(enArt(h, v.loc, true), pl ? 'se observan lesiones planas o levemente elevadas' : 'se observa una lesión plana levemente elevada',
        'de color blanco-amarillento, de bordes netos y superficie granular', h.has(v.size) ? (pl ? ', la mayor de ' : ', de ') + h.mm(v.size) : '',
        ', compatible' + (pl ? 's' : '') + ' con xantoma' + (pl ? 's' : ''));
    },
    concl: function (v, h) { return (v.n === 'multiples' ? 'Xantomas gástricos' : 'Xantoma gástrico') + aNivel(h, v.loc, ' en '); },
    biopsy: function (v, h) { return 'xantoma ' + aNivel(h, v.loc, 'de '); },
  });

  // --- Bezoar / contenido retenido
  EndoApp.finding({
    id: 'est_bezoar', label: 'Restos alimentarios / bezoar', group: G_OTROS, where: ['estomago'],
    keywords: 'restos alimentarios comida contenido alimentario ayuno insuficiente bezoar fitobezoar tricobezoar retencion gastroparesia',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'restos', options: [
        { v: 'restos', label: 'Restos alimentarios', hint: 'Restos de comida en el lumen gástrico' },
        { v: 'retenido', label: 'Contenido retenido', hint: 'Restos alimentarios pese a ayuno adecuado' },
        { v: 'fito', label: 'Fitobezoar', hint: 'Material vegetal compactado' },
        { v: 'trico', label: 'Tricobezoar', hint: 'Cabello compactado' },
        { v: 'farmaco', label: 'Farmacobezoar' },
        { v: 'bezoar', label: 'Bezoar', hint: 'Sin precisar el material' },
      ] },
      { id: 'cant', label: 'Cantidad', type: 'chips', default: 'abundante', options: ['moderada', 'abundante'], show: function (v) { return v.tipo === 'retenido'; } },
      { id: 'rcant', label: 'Cantidad', type: 'chips', default: 'abundantes', options: ['escasos', 'moderados', 'abundantes'], show: function (v) { return v.tipo === 'restos'; } },
      { id: 'size', label: 'Tamaño (cm)', type: 'num', unit: 'cm', default: '', show: function (v) { return v.tipo && v.tipo !== 'retenido' && v.tipo !== 'restos'; } },
      { id: 'manejo', label: 'Manejo', type: 'chips', default: 'ninguno', options: [
        { v: 'ninguno', label: 'Sin maniobras' }, { v: 'aspira', label: 'Aspiración/lavado' }, { v: 'fragmenta', label: 'Fragmentación con asa/canastillo' }] },
      { id: 'limita', label: 'Limita la evaluación', type: 'bool', nulo: /limit|impid|dificult|permit/, default: true },
    ],
    text: function (v, h) {
      var B = { fito: 'fitobezoar', trico: 'tricobezoar', farmaco: 'farmacobezoar', bezoar: 'bezoar' };
      if (v.tipo === 'restos') {
        var rc = v.rcant || ''; // sin cantidad dicha no se inventa
        return h.join(h.sent('Se observan', rc === 'escasos' ? 'escasos restos alimentarios' : 'restos alimentarios' + (rc ? ' ' + rc : ''), 'en el lumen gástrico'),
          { aspira: 'Se realiza aspiración y lavado parcial.' }[v.manejo] || '',
          v.limita ? 'Lo anterior limita la evaluación completa de la mucosa gástrica.' : v.limita === null ? '' : 'No impiden la evaluación de la mucosa.');
      }
      var t = v.tipo === 'retenido' || !B[v.tipo]
        ? h.sent('Se observa', (v.cant ? v.cant + ' cantidad de ' : '') + 'contenido alimentario retenido en el lumen gástrico, pese a ayuno referido')
        : h.sent('Se observa en el lumen gástrico masa de material compactado', h.has(v.size) ? 'de aprox. ' + h.cm(v.size) : '', ', compatible con', B[v.tipo]);
      var m = { aspira: 'Se realiza aspiración y lavado parcial.', fragmenta: 'Se realiza fragmentación endoscópica con asa y canastillo, con reducción de su volumen.' }[v.manejo] || '';
      return h.join(t, m, v.limita ? 'Lo anterior limita la evaluación completa de la mucosa gástrica.' : '');
    },
    concl: function (v) {
      if (v.tipo === 'restos') return v.limita ? 'Restos alimentarios en estómago, que limitan la evaluación' : v.limita === null ? 'Restos alimentarios en estómago' : '';
      var B = { fito: 'Fitobezoar gástrico', trico: 'Tricobezoar gástrico', farmaco: 'Farmacobezoar gástrico', bezoar: 'Bezoar gástrico' };
      return (B[v.tipo] || 'Contenido alimentario retenido en estómago') + (v.limita ? ', que limita la evaluación' : '');
    },
  });

  // --- Hernia paraesofágica
  EndoApp.finding({
    id: 'est_hernia_pe', label: 'Hernia paraesofágica / mixta', group: G_OTROS, where: ['estomago'],
    keywords: 'hernia paraesofagica mixta tipo ii iii iv retrovision',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'III', options: [
        { v: 'II', label: 'II (paraesofágica pura)', hint: 'Fondo herniado junto al esófago, UEG en posición normal' },
        { v: 'III', label: 'III (mixta)', hint: 'Deslizamiento de la UEG + componente paraesofágico' },
        { v: 'IV', label: 'IV', hint: 'Hernia con otros órganos además del estómago' },
      ] },
      { id: 'size', label: 'Tamaño saco (cm)', type: 'num', unit: 'cm', default: '' },
      { id: 'lesiones', label: 'Lesiones de Cameron', type: 'bool', default: false, hint: 'Erosiones/úlceras lineales en el cuello herniario' },
    ],
    text: function (v, h) {
      return h.join(
        h.sent('En retrovisión se observa, adyacente al cardias, un orificio herniario a través del cual protruye un saco de fondo gástrico', h.has(v.size) ? 'de aprox. ' + h.cm(v.size) : '',
          v.tipo ? ', compatible con hernia ' + (v.tipo === 'II' ? 'paraesofágica' : v.tipo === 'III' ? 'mixta (deslizamiento y paraesofágica)' : 'paraesofágica con contenido de otros órganos') + ' tipo ' + v.tipo : ', compatible con hernia paraesofágica'),
        v.lesiones ? 'En el cuello herniario se observan erosiones lineales (lesiones de Cameron).' : '');
    },
    concl: function (v, h, ctx) {
      // misma hernia ya registrada en Esófago (mismo tipo): la conclusión la da esa; aquí solo Cameron si no figura allá
      var hh = ((ctx && ctx.sections && ctx.sections.esofago && ctx.sections.esofago.findings) || []).filter(function (fi) { return fi && fi.fid === 'eso_hernia_hiatal' && fi.v && fi.v.tipo === v.tipo; })[0];
      if (hh) return v.lesiones && !hh.v.cameron ? 'Lesiones de Cameron en el cuello herniario' : '';
      return 'Hernia hiatal ' + (v.tipo === 'III' ? 'mixta' : 'paraesofágica') + (v.tipo ? ' (tipo ' + v.tipo + ')' : '') + (h.has(v.size) ? ' de ' + h.cm(v.size) : '') + (v.lesiones ? ', con lesiones de Cameron' : ''); },
  });

  // ---------------- POSTQUIRÚRGICO ----------------
  EndoApp.finding({
    id: 'est_bypass', label: 'Bypass gástrico en Y de Roux', group: G_QX, where: ['estomago'],
    keywords: 'bypass y de roux bariatrica reservorio pouch gastroyeyunal anastomosis asa aferente eferente alimentaria biliopancreatica',
    fields: [
      { id: 'reservorio', label: 'Reservorio gástrico (largo)', type: 'num', unit: 'cm', min: 1, max: 20, step: 0.5, default: '', placeholder: 'cm', hint: 'Dato medido: vacío = no se escribe' },
      { id: 'res_asp', label: 'Tamaño del reservorio', type: 'chips', default: 'normal', options: [{ v: 'normal', label: 'Habitual' }, { v: 'dilatado', label: 'Dilatado' }] },
      { id: 'mucosa', label: 'Mucosa del reservorio', type: 'chips', default: 'normal', options: [{ v: 'normal', label: 'Normal' }, { v: 'eritematosa', label: 'Eritematosa' }, { v: 'erosionada', label: 'Erosiones' }] },
      { id: 'anast', label: 'Anastomosis gastroyeyunal (diámetro)', type: 'size', default: '' },
      { id: 'permeable', label: 'Anastomosis permeable (pasa el endoscopio)', type: 'bool', default: true },
      { id: 'aferente', label: 'Asa aferente (biliopancreática)', type: 'chips', default: 'normal', options: [{ v: 'normal', label: 'Normal' }, { v: 'dilatada', label: 'Dilatada / con retención' }, { v: 'no', label: 'No evaluada' }] },
      { id: 'eferente', label: 'Asa eferente (alimentaria)', type: 'chips', default: 'normal', options: [{ v: 'normal', label: 'Normal' }, { v: 'alterada', label: 'Con alteraciones (describir)' }, { v: 'no', label: 'No evaluada' }] },
      { id: 'eferente_cm', label: 'Asa eferente explorada', type: 'num', unit: 'cm', min: 1, max: 150, default: '', placeholder: 'cm', show: function (v) { return v.eferente !== 'no'; } },
      { id: 'material', label: 'Material de sutura / grapas expuesto', type: 'bool', default: false },
      { id: 'fistula', label: 'Fístula gastrogástrica', type: 'bool', default: false },
      { id: 'restos', label: 'Restos alimentarios / bezoar en el reservorio', type: 'bool', default: false },
    ],
    text: function (v, h, ctx) {
      var S = (ctx && ctx.sections) || {}, ids = ((S.estomago && S.estomago.findings) || []).map(function (x) { return x && x.fid; });
      var ulc = ids.indexOf('est_ulcera_marginal') >= 0 || ((S.estomago && S.estomago.findings) || []).some(function (x) { return x && x.fid === 'hem_ulcera' && x.v && x.v.etiol === 'marginal'; });
      var mu = { normal: 'de mucosa de aspecto normal', eritematosa: 'con mucosa eritematosa', erosionada: 'con erosiones de la mucosa' }[v.mucosa] || '';
      var res = h.sent('Anatomía postquirúrgica de bypass gástrico en Y de Roux. Reservorio gástrico', h.has(v.reservorio) ? 'de aprox. ' + h.cm(v.reservorio) + ' de longitud,' : '', v.res_asp === 'dilatado' ? 'dilatado,' : 'de tamaño habitual,', mu);
      var an = h.sent('Anastomosis gastroyeyunal', v.permeable ? 'permeable' : 'estenótica', h.has(v.anast) ? ', de aprox. ' + h.mm(v.anast) + ' de diámetro' : '', v.permeable ? (ulc ? ', que permite el paso del endoscopio' : ', de bordes regulares, sin úlcera marginal, que permite el paso del endoscopio') : ', que no permite el paso del endoscopio');
      var af = !v.permeable ? '' : v.aferente === 'normal' ? 'Asa aferente (biliopancreática) de aspecto normal.' : v.aferente === 'dilatada' ? 'Asa aferente (biliopancreática) dilatada, con retención de contenido.' : 'No se evalúa el asa aferente (biliopancreática).';
      var ef = '';
      if (v.permeable && v.eferente !== 'no') ef = h.sent('Se progresa por el asa eferente (alimentaria)', h.has(v.eferente_cm) ? 'por aprox. ' + h.cm(v.eferente_cm) : '', v.eferente === 'normal' ? ', de mucosa yeyunal de aspecto normal' : ', con las alteraciones que se describen');
      else if (v.permeable) ef = 'No se evalúa el asa eferente (alimentaria).';
      return h.join(res, an, af, ef,
        v.material ? 'Se identifica material de sutura/grapas expuesto en la línea anastomótica.' : '',
        v.fistula ? 'Se identifica orificio fistuloso hacia el estómago excluido (fístula gastrogástrica).' : '',
        v.restos ? 'Restos alimentarios retenidos en el reservorio.' : '');
    },
    concl: function (v, h) {
      var x = [];
      x.push(v.permeable ? 'anastomosis gastroyeyunal permeable' + (h.has(v.anast) ? ' (' + h.mm(v.anast) + ')' : '') : 'estenosis de anastomosis gastroyeyunal' + (h.has(v.anast) ? ' (' + h.mm(v.anast) + ')' : ''));
      if (v.res_asp === 'dilatado') x.push('reservorio dilatado');
      if (v.aferente === 'dilatada') x.push('asa aferente (biliopancreática) dilatada');
      if (v.fistula) x.push('fístula gastrogástrica');
      if (v.material) x.push('material de sutura expuesto');
      return 'Bypass gástrico en Y de Roux: ' + x.join(', ');
    },
  });

  EndoApp.finding({
    id: 'est_ulcera_marginal', label: 'Úlcera marginal (anastomótica) sin hemostasia', group: G_QX, where: ['estomago'],
    keywords: 'ulcera marginal anastomotica bypass billroth forrest',
    fields: [
      { id: 'anast', label: 'Anastomosis', type: 'chips', default: 'gastroyeyunal', options: ['gastroyeyunal', 'gastroduodenal'] },
      { id: 'lado', label: 'Ubicación', type: 'chips', default: 'yeyunal', show: function (v) { return v.anast !== 'gastroduodenal'; }, options: [
        { v: 'yeyunal', label: 'Vertiente yeyunal' }, { v: 'linea', label: 'Línea anastomótica' }, { v: 'gastrica', label: 'Vertiente gástrica' }] },
      { id: 'lado_gd', label: 'Ubicación', type: 'chips', default: 'duodenal', show: function (v) { return v.anast === 'gastroduodenal'; }, options: [
        { v: 'duodenal', label: 'Vertiente duodenal' }, { v: 'linea', label: 'Línea anastomótica' }, { v: 'gastrica', label: 'Vertiente gástrica' }] },
      { id: 'size', label: 'Tamaño', type: 'size', default: '' },
      { id: 'circ', label: '% circunferencia', type: 'chips', default: '<25%', options: ['<25%', '25-50%', '50-75%', '>75%'] },
      { id: 'forrest', label: 'Forrest', type: 'chips', default: 'III', hint: 'Sin registro de terapia: si se realizó hemostasia endoscópica, usar «Úlcera péptica (Forrest / Sakita-Miwa ± hemostasia)», que registra técnica y resultado (incluye contexto «Marginal»)', options: [
        { v: 'Ia', label: 'Ia', hint: 'Sangrado activo en jet (arterial)' },
        { v: 'Ib', label: 'Ib', hint: 'Sangrado activo en napa (oozing)' },
        { v: 'IIa', label: 'IIa', hint: 'Vaso visible no sangrante' },
        { v: 'IIb', label: 'IIb', hint: 'Coágulo adherido' },
        { v: 'IIc', label: 'IIc', hint: 'Mancha pigmentada plana (hematina)' },
        { v: 'III', label: 'III', hint: 'Fondo limpio de fibrina' },
      ] },
      { id: 'sutura', label: 'Sutura/grapa expuesta en el lecho', type: 'bool', default: false },
      { id: 'estenosis', label: 'Estenosis asociada', type: 'bool', default: false },
    ],
    text: function (v, h) {
      var F = { Ia: 'con sangrado activo en jet', Ib: 'con sangrado activo en napa', IIa: 'con vaso visible no sangrante', IIb: 'con coágulo adherido', IIc: 'con mancha pigmentada plana', III: 'de fondo limpio cubierto por fibrina' };
      var lado = { yeyunal: 'en la vertiente yeyunal de la anastomosis', duodenal: 'en la vertiente duodenal de la anastomosis', linea: 'en la línea anastomótica', gastrica: 'en la vertiente gástrica de la anastomosis' }[v.anast === 'gastroduodenal' ? v.lado_gd : v.lado] || 'en la anastomosis';
      return h.join(
        h.sent(h.cap(lado), v.anast || '', 'se observa una úlcera', h.has(v.size) ? 'de ' + h.mm(v.size) : '', F[v.forrest] ? ', ' + F[v.forrest] : '', v.forrest ? '(Forrest ' + v.forrest + ')' : '',
          v.circ ? ', que compromete ' + String(v.circ).replace('<', 'menos del ').replace('>', 'más del ').replace(/^(\d+)-(\d+)%/, 'entre el $1 y el $2%') + ' de la circunferencia' : ''),
        v.sutura ? 'En su lecho se identifica material de sutura/grapa expuesto.' : '',
        v.estenosis ? 'Se asocia a estenosis de la anastomosis.' : '');
    },
    concl: function (v, h) {
      return 'Úlcera marginal' + (h.has(v.size) ? ' de ' + h.mm(v.size) : '') + ' en anastomosis' + ((v.anast || '').trim() ? ' ' + v.anast.trim() : '') + (v.forrest ? ', Forrest ' + v.forrest : '') + (v.estenosis ? ', con estenosis' : '');
    },
    biopsy: function () { return 'úlcera marginal (bordes)'; },
  });

  EndoApp.finding({
    id: 'est_manga', label: 'Gastrectomía en manga (sleeve)', group: G_QX, where: ['estomago'],
    keywords: 'manga sleeve gastrectomia vertical tubular bariatrica',
    fields: [
      { id: 'grapas', label: 'Línea de grapas', type: 'chips', default: 'indemne', options: [
        { v: 'indemne', label: 'Indemne' }, { v: 'erosion', label: 'Con erosiones' }, { v: 'fistula', label: 'Orificio fistuloso' }] },
      { id: 'compl', label: 'Alteraciones', type: 'multi', default: [], options: [
        { v: 'estenosis', label: 'Estenosis', hint: 'En incisura/cuerpo medio' },
        { v: 'torsion', label: 'Torsión/eje helicoidal', hint: 'Angulación o torsión del tubo gástrico' },
        { v: 'neofondo', label: 'Neofondo dilatado' },
        { v: 'bilis', label: 'Reflujo biliar' },
      ] },
    ],
    text: function (v, h) {
      var g = { indemne: 'de aspecto indemne', erosion: 'con erosiones superficiales', fistula: 'en la que se identifica un orificio fistuloso' }[v.grapas] || '';
      var C = { estenosis: 'estenosis a nivel de la incisura', torsion: 'torsión del eje del tubo gástrico', neofondo: 'dilatación del fondo (neofondo)', bilis: 'lago bilioso' };
      var c = arr(v.compl).map(function (x) { return C[x] || x; });
      return h.join(
        h.sent('Estómago de configuración tubular, compatible con gastrectomía en manga, con línea de grapas en curvatura mayor', g),
        c.length ? h.sent('Se observa', h.list(c)) : 'Sin estenosis ni torsión del tubo gástrico, que permite el paso fácil del endoscopio al píloro.');
    },
    concl: function (v, h) {
      var c = arr(v.compl).map(function (x) { return { estenosis: 'estenosis', torsion: 'torsión', neofondo: 'neofondo dilatado', bilis: 'reflujo biliar' }[x] || x; });
      if (v.grapas === 'fistula') c.unshift('fístula de la línea de grapas');
      if (v.grapas === 'erosion') c.unshift('erosiones en la línea de grapas');
      return 'Gastrectomía en manga' + (c.length ? ' con ' + h.list(c) : ' sin complicaciones');
    },
  });

  EndoApp.finding({
    id: 'est_billroth', label: 'Gastrectomía subtotal (Billroth I/II)', group: G_QX, where: ['estomago'],
    keywords: 'billroth gastrectomia subtotal muñon gastroyeyuno anastomosis asa aferente eferente',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'II', options: [
        { v: 'I', label: 'Billroth I', hint: 'Gastroduodenoanastomosis' },
        { v: 'II', label: 'Billroth II', hint: 'Gastroyeyunoanastomosis con asa aferente y eferente' },
        { v: 'Roux', label: 'Y de Roux', hint: 'Gastroyeyunoanastomosis en Y de Roux' },
      ] },
      { id: 'permeable', label: 'Anastomosis permeable', type: 'bool', default: true },
      { id: 'muñon', label: 'Muñón gástrico', type: 'chips', default: 'normal', options: [
        { v: 'normal', label: 'Normal' }, { v: 'gastritis', label: 'Gastritis de muñón', hint: 'Eritema/edema por reflujo biliar' }, { v: 'bilis', label: 'Lago bilioso' }] },
      { id: 'asas', label: 'Asas', type: 'chips', default: 'ambas', show: function (v) { return v.tipo !== 'I'; }, options: [
        { v: 'ambas', label: 'Aferente y eferente normales' }, { v: 'eferente', label: 'Solo eferente evaluada' }] },
    ],
    text: function (v, h) {
      var t = { I: 'gastrectomía subtotal con reconstrucción tipo Billroth I', II: 'gastrectomía subtotal con reconstrucción tipo Billroth II', Roux: 'gastrectomía subtotal con reconstrucción en Y de Roux' }[v.tipo] || 'gastrectomía subtotal';
      var an = v.tipo === 'I' ? 'Anastomosis gastroduodenal' : v.tipo ? 'Anastomosis gastroyeyunal' : 'Anastomosis'; // sin decir la reconstrucción no se nombra (v1.2.80)
      var m = { normal: 'Muñón gástrico de mucosa normal', gastritis: 'Muñón gástrico con eritema y edema de la mucosa perianastomótica, compatible con gastritis de muñón por reflujo biliar', bilis: 'Muñón gástrico con lago bilioso abundante' }[v['muñon']] || '';
      var a = v.tipo !== 'I' && v.permeable !== false ? ({ ambas: 'Se evalúan asas aferente y eferente, de aspecto normal', eferente: 'Se evalúa asa eferente, de aspecto normal' }[v.asas] || '') : '';
      return h.join(h.sent('Cambios postquirúrgicos de', t), h.sent(m), h.sent(an, v.permeable ? 'amplia y permeable' : 'estenótica, que no permite el paso del endoscopio'), h.sent(a));
    },
    concl: function (v) {
      var t = { I: 'Gastrectomía subtotal Billroth I', II: 'Gastrectomía subtotal Billroth II', Roux: 'Gastrectomía subtotal en Y de Roux' }[v.tipo] || 'Gastrectomía subtotal';
      return t + (v['muñon'] === 'gastritis' ? ', gastritis de muñón' : '') + (v.permeable ? '' : ', estenosis anastomótica');
    },
  });

  EndoApp.finding({
    id: 'est_gastrectomia_total', label: 'Gastrectomía total (anastomosis esofagoyeyunal)', group: G_QX, where: ['estomago'],
    keywords: 'gastrectomia total esofagoyeyunal y de roux',
    fields: [
      { id: 'cm', label: 'Anastomosis a (cm de ADS)', type: 'num', unit: 'cm', default: '' },
      { id: 'permeable', label: 'Anastomosis permeable', type: 'bool', default: true },
      { id: 'asa', label: 'Asa yeyunal', type: 'chips', default: 'normal', options: ['normal', 'eritematosa'] },
    ],
    text: function (v, h) {
      return h.join(
        h.sent('Cambios postquirúrgicos de gastrectomía total con anastomosis esofagoyeyunal', h.has(v.cm) ? 'a ' + h.cm(v.cm) + ' de la arcada dentaria' : '', ',', v.permeable ? 'amplia y permeable' : 'estenótica'),
        h.sent('Asa yeyunal', v.asa === 'eritematosa' ? 'con mucosa eritematosa' : 'de mucosa de aspecto normal', ', sin lesiones'));
    },
    concl: function (v) { return 'Gastrectomía total, anastomosis esofagoyeyunal ' + (v.permeable ? 'permeable' : 'estenótica'); },
  });

  EndoApp.finding({
    id: 'est_funduplicatura', label: 'Funduplicatura (vista en retrovisión)', group: G_QX, where: ['estomago'],
    keywords: 'funduplicatura nissen toupet dor antirreflujo',
    fields: [
      { id: 'tipo', label: 'Tipo', type: 'chips', default: 'Nissen', options: [
        { v: 'Nissen', label: 'Nissen (360°)', hint: 'Funduplicatura total 360°' }, { v: 'Toupet', label: 'Toupet (270°)', hint: 'Parcial posterior 270°' }, { v: 'Dor', label: 'Dor (anterior)', hint: 'Parcial anterior 180-200°' }, { v: '', label: 'No precisada' }] },
      { id: 'estado', label: 'Aspecto', type: 'chips', default: 'integra', options: [
        { v: 'integra', label: 'Íntegra', hint: 'Bien ceñida al endoscopio, bajo el diafragma' },
        { v: 'laxa', label: 'Laxa', hint: 'No se ciñe al endoscopio' },
        { v: 'deslizada', label: 'Deslizada', hint: 'Slipped: envoltura por debajo de la UEG, estómago a ambos lados' },
        { v: 'desmantelada', label: 'Desmantelada', hint: 'Pérdida parcial o total de la envoltura' },
        { v: 'herniada', label: 'Herniada', hint: 'Migración intratorácica de la envoltura' },
      ] },
    ],
    text: function (v, h) {
      var E = { integra: 'de aspecto íntegro y competente, bien ceñida al endoscopio', laxa: 'laxa, que no se ciñe al endoscopio', deslizada: 'deslizada, con envoltura situada por debajo de la unión esofagogástrica', desmantelada: 'parcialmente desmantelada', herniada: 'con migración por sobre el hiato (herniada)' };
      return h.sent('En retrovisión se observa funduplicatura', v.tipo ? 'tipo ' + v.tipo : '', E[v.estado] || '');
    },
    concl: function (v) {
      var E = { integra: 'íntegra', laxa: 'laxa', deslizada: 'deslizada', desmantelada: 'desmantelada', herniada: 'herniada' };
      return 'Funduplicatura' + (v.tipo ? ' tipo ' + v.tipo : '') + (E[v.estado] ? ' ' + E[v.estado] : '');
    },
  });

  EndoApp.finding({
    id: 'est_peg', label: 'Gastrostomía (PEG) in situ', group: G_QX, where: ['estomago'],
    keywords: 'gastrostomia peg sonda tope buried bumper',
    fields: [
      { id: 'loc', label: 'Ubicación', type: 'loc', default: 'pared anterior' },
      { id: 'fr', label: 'Calibre (Fr)', type: 'num', unit: 'Fr', default: '' },
      { id: 'tope', label: 'Tope interno', type: 'chips', default: 'ok', options: [
        { v: 'ok', label: 'Bien posicionado' },
        { v: 'buried', label: 'Enterrado (buried bumper)', hint: 'Tope interno parcial o totalmente cubierto por mucosa' },
        { v: 'balon', label: 'Balón íntegro' }] },
      { id: 'mucosa', label: 'Mucosa periostomal', type: 'chips', default: 'normal', options: ['normal', 'eritematosa', 'ulcerada'] },
    ],
    text: function (v, h) {
      var t = { ok: 'con tope interno bien posicionado', buried: 'con tope interno parcialmente cubierto por mucosa (buried bumper)', balon: 'con balón de fijación íntegro' }[v.tope] || '';
      var m = { normal: 'mucosa periostomal de aspecto normal', eritematosa: 'mucosa periostomal eritematosa', ulcerada: 'ulceración de la mucosa periostomal' }[v.mucosa] || '';
      return h.sent(enArt(h, v.loc, true), 'se observa sonda de gastrostomía', h.has(v.fr) ? 'de ' + h.num(v.fr) + ' Fr' : '', t ? ', ' + t : '', m ? 'y ' + m : '');
    },
    concl: function (v) { return 'Gastrostomía in situ' + (v.tope === 'buried' ? ', síndrome de tope enterrado (buried bumper)' : '') + (v.mucosa === 'ulcerada' ? ', úlcera periostomal' : ''); },
  });

  EndoApp.finding({
    id: 'est_banda', label: 'Banda gástrica ajustable', group: G_QX, where: ['estomago'],
    keywords: 'banda gastrica ajustable bariatrica migracion erosion',
    fields: [
      { id: 'estado', label: 'Hallazgo', type: 'chips', default: 'impronta', options: [
        { v: 'impronta', label: 'Impronta sin erosión' },
        { v: 'migracion', label: 'Migración intragástrica', hint: 'Erosión con banda visible en el lumen' },
        { v: 'dilatacion', label: 'Dilatación del reservorio', hint: 'Pouch dilatado proximal a la banda' }] },
      { id: 'pct', label: '% banda visible', type: 'chips', default: '', show: function (v) { return v.estado === 'migracion'; }, options: ['<25%', '25-50%', '>50%'] },
    ],
    text: function (v, h) {
      if (v.estado === 'migracion') return h.sent('En región subcardial se observa erosión de la pared gástrica con migración intragástrica de la banda', v.pct ? ', visible en aprox. ' + v.pct + ' de su circunferencia' : '');
      if (v.estado === 'dilatacion') return 'En región subcardial se aprecia impronta circunferencial de banda gástrica, con dilatación del reservorio proximal.';
      return 'En región subcardial se aprecia impronta circunferencial de banda gástrica, sin erosión de la mucosa ni migración.';
    },
    concl: function (v) { return v.estado === 'migracion' ? 'Migración intragástrica de banda gástrica' : (v.estado === 'dilatacion' ? 'Banda gástrica con dilatación del reservorio' : 'Banda gástrica in situ sin erosión'); },
  });

  EndoApp.finding({
    id: 'est_balon', label: 'Balón intragástrico', group: G_QX, where: ['estomago'],
    keywords: 'balon intragastrico bariatrico retiro',
    fields: [
      { id: 'estado', label: 'Estado', type: 'chips', default: 'integro', options: [{ v: 'integro', label: 'Íntegro, inflado' }, { v: 'desinflado', label: 'Desinflado' }] },
      { id: 'accion', label: 'Procedimiento', type: 'chips', default: 'control', options: [
        { v: 'control', label: 'Solo control' }, { v: 'retiro', label: 'Retiro', hint: 'Punción, aspiración y extracción con asa/pinza' }, { v: 'instalacion', label: 'Instalación' }] },
      { id: 'vol', label: 'Volumen (mL)', type: 'num', unit: 'mL', default: '', show: function (v) { return v.accion === 'instalacion'; } },
      { id: 'ulcera', label: 'Úlcera/erosión por decúbito', type: 'bool', default: false },
    ],
    text: function (v, h) {
      if (v.accion === 'instalacion') return h.join(h.sent('Se instala balón intragástrico bajo visión directa, insuflado con', h.has(v.vol) ? h.num(v.vol) + ' mL de solución salina con azul de metileno' : 'solución salina con azul de metileno', ', quedando en fondo y cuerpo sin incidentes'));
      return h.join(
        h.sent('Se observa balón intragástrico', v.estado === 'desinflado' ? 'desinflado' : 'íntegro e inflado', 'en el lumen gástrico'),
        v.ulcera ? 'Se aprecian erosiones de decúbito en la mucosa en contacto con el balón.' : '',
        v.accion === 'retiro' ? 'Se realiza punción y aspiración de su contenido, con posterior extracción con asa, sin incidentes.' : '');
    },
    concl: function (v) { return v.accion === 'instalacion' ? 'Instalación de balón intragástrico' : (v.accion === 'retiro' ? 'Retiro de balón intragástrico' : 'Balón intragástrico in situ' + (v.estado === 'desinflado' ? ', desinflado' : '')); },
  });
})();

// Diagramas esquemáticos propios (SVG) al estilo clásico: París, JNET y Borrmann.
// Se agregan a EndoAtlas como figuras (figs) y miniaturas por fila (rows[i][2]).
(function () {
  'use strict';
  if (typeof EndoAtlas === 'undefined') window.EndoAtlas = {};
  var uri = function (svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); };
  var wrap = function (w, hgt, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w * 2 + '" height="' + hgt * 2 + '" font-family="Helvetica,Arial,sans-serif"><rect width="' + w + '" height="' + hgt + '" rx="6" fill="#ffffff"/>' + body + '</svg>'; };
  var seed = 7; var rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

  // ---------- PARÍS (perfil de la pared: mucosa, submucosa, muscular) ----------
  var MU = '#f2b8b5', LE = '#c95b63', SM = '#fbe6d4', MP = '#c98470', ED = '#8a3a40';
  function wall(x0, w) {
    return '<rect x="' + x0 + '" y="40" width="' + w + '" height="7" fill="' + MU + '"/>' +
      '<rect x="' + x0 + '" y="47" width="' + w + '" height="9" fill="' + SM + '"/>' +
      '<rect x="' + x0 + '" y="56" width="' + w + '" height="8" fill="' + MP + '"/>' +
      '<line x1="' + x0 + '" y1="40" x2="' + (x0 + w) + '" y2="40" stroke="' + ED + '" stroke-width=".8"/>';
  }
  // forma de la lesión centrada en cx sobre la línea mucosa (y=40)
  function parisShape(t, cx) {
    var s = '', st = 'fill="' + LE + '" stroke="' + ED + '" stroke-width=".9"';
    if (t === 'Ip') s = '<path d="M' + (cx - 3) + ' 40 L' + (cx - 3) + ' 24 L' + (cx + 3) + ' 24 L' + (cx + 3) + ' 40 Z" ' + st + '/><ellipse cx="' + cx + '" cy="16" rx="12" ry="9" ' + st + '/>';
    else if (t === 'Isp') s = '<path d="M' + (cx - 9) + ' 40 C' + (cx - 7) + ' 34 ' + (cx - 15) + ' 30 ' + (cx - 14) + ' 22 C' + (cx - 12) + ' 10 ' + (cx + 12) + ' 10 ' + (cx + 14) + ' 22 C' + (cx + 15) + ' 30 ' + (cx + 7) + ' 34 ' + (cx + 9) + ' 40 Z" ' + st + '/>';
    else if (t === 'Is') s = '<path d="M' + (cx - 17) + ' 40 C' + (cx - 16) + ' 18 ' + (cx + 16) + ' 18 ' + (cx + 17) + ' 40 Z" ' + st + '/>';
    else if (t === 'IIa') s = '<path d="M' + (cx - 19) + ' 40 L' + (cx - 15) + ' 35 L' + (cx + 15) + ' 35 L' + (cx + 19) + ' 40 Z" ' + st + '/>';
    else if (t === 'IIb') s = '<rect x="' + (cx - 18) + '" y="40" width="36" height="4" fill="' + LE + '"/><line x1="' + (cx - 18) + '" y1="40" x2="' + (cx + 18) + '" y2="40" stroke="' + ED + '" stroke-width="1.4"/>';
    else if (t === 'IIc') s = '<path d="M' + (cx - 19) + ' 40 L' + (cx - 15) + ' 44 L' + (cx + 15) + ' 44 L' + (cx + 19) + ' 40 Z" fill="#fff"/><path d="M' + (cx - 19) + ' 40 L' + (cx - 15) + ' 44 L' + (cx + 15) + ' 44 L' + (cx + 19) + ' 40" fill="none" stroke="' + LE + '" stroke-width="2.2"/>';
    else if (t === 'III') s = '<path d="M' + (cx - 17) + ' 40 C' + (cx - 12) + ' 41 ' + (cx - 10) + ' 52 ' + (cx - 4) + ' 53 L' + (cx + 4) + ' 53 C' + (cx + 10) + ' 52 ' + (cx + 12) + ' 41 ' + (cx + 17) + ' 40 Z" fill="#fff"/><path d="M' + (cx - 17) + ' 40 C' + (cx - 12) + ' 41 ' + (cx - 10) + ' 52 ' + (cx - 4) + ' 53 L' + (cx + 4) + ' 53 C' + (cx + 10) + ' 52 ' + (cx + 12) + ' 41 ' + (cx + 17) + ' 40" fill="none" stroke="#d9b63c" stroke-width="2.4"/>';
    else if (t === 'IIa+IIc') s = '<path d="M' + (cx - 21) + ' 40 L' + (cx - 17) + ' 35 L' + (cx - 9) + ' 35 L' + (cx - 6) + ' 39 L' + (cx + 6) + ' 39 L' + (cx + 9) + ' 35 L' + (cx + 17) + ' 35 L' + (cx + 21) + ' 40 Z" ' + st + '/>';
    return s;
  }
  var PAR = [['0-Ip', 'Ip', 'Pediculada'], ['0-Isp', 'Isp', 'Subpediculada'], ['0-Is', 'Is', 'Sésil'], ['0-IIa', 'IIa', 'Plana elevada'], ['0-IIb', 'IIb', 'Plana'], ['0-IIc', 'IIc', 'Plana deprimida'], ['0-III', 'III', 'Excavada'], ['0-IIa+IIc', 'IIa+IIc', 'Mixta']];
  var parisThumb = function (t) { return uri(wrap(80, 68, wall(4, 72) + parisShape(t, 40))); };
  var parisFig = (function () {
    var b = '', W = 92;
    PAR.forEach(function (p, i) {
      var c = i % 4, r = Math.floor(i / 4), x = 8 + c * W, y = 22 + r * 96;
      b += '<g transform="translate(' + x + ',' + y + ')">' + wall(0, W - 10) + parisShape(p[1], (W - 10) / 2) +
        '<text x="' + ((W - 10) / 2) + '" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="#222">' + p[0] + '</text>' +
        '<text x="' + ((W - 10) / 2) + '" y="89" text-anchor="middle" font-size="8.5" fill="#555">' + p[2] + '</text></g>';
    });
    b = '<text x="12" y="14" font-size="9.5" fill="#444">Polipoide (0-I) · No polipoide (0-II) · Excavada (0-III)</text>' + b;
    b += '<g transform="translate(12,212)"><rect width="7" height="5" fill="' + MU + '"/><text x="10" y="5" font-size="7.5" fill="#555">mucosa</text><rect x="48" width="7" height="5" fill="' + SM + '" stroke="#ddd" stroke-width=".4"/><text x="58" y="5" font-size="7.5" fill="#555">submucosa</text><rect x="106" width="7" height="5" fill="' + MP + '"/><text x="116" y="5" font-size="7.5" fill="#555">muscular propia</text><text x="196" y="5" font-size="7.5" fill="#555">0-Is: &gt; 2,5 mm (pinza cerrada)</text></g>';
    return uri(wrap(374, 222, b));
  })();

  // ---------- JNET (patrón vascular y de superficie con NBI + magnificación) ----------
  var BG = '#c9b58f', VS = '#6b2f23', WH = '#efe9d6';
  function jnetPanel(type, s) {
    seed = { '1': 3, '2A': 11, '2B': 23, '3': 41 }[type];
    var b = '<rect width="' + s + '" height="' + s + '" rx="4" fill="' + BG + '"/>', n = 5, g = s / n, i, j;
    if (type === '1') {
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var x = g * (i + .5), y = g * (j + .5); b += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (g * .2).toFixed(1) + '" fill="#8a6f4e" opacity=".7"/>'; }
      b += '<rect width="' + s + '" height="' + s + '" rx="4" fill="' + WH + '" opacity=".25"/>';
    } else if (type === '2A') {
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var cx = g * (i + .5), cy = g * (j + .5); b += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + (g * .34).toFixed(1) + '" ry="' + (g * .2).toFixed(1) + '" fill="' + WH + '" stroke="' + VS + '" stroke-width="2.2"/>'; }
    } else if (type === '2B') {
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        var px = g * (i + .5) + (rnd() - .5) * g * .5, py = g * (j + .5) + (rnd() - .5) * g * .5, rx = g * (.16 + rnd() * .22), ry = g * (.1 + rnd() * .2);
        b += '<ellipse cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" rx="' + rx.toFixed(1) + '" ry="' + ry.toFixed(1) + '" transform="rotate(' + Math.round(rnd() * 90 - 45) + ' ' + px.toFixed(1) + ' ' + py.toFixed(1) + ')" fill="' + WH + '" opacity="' + (.45 + rnd() * .5).toFixed(2) + '" stroke="' + VS + '" stroke-width="' + (1 + rnd() * 2.6).toFixed(1) + '"/>';
      }
    } else {
      b += '<path d="M' + (s * .22) + ' ' + (s * .3) + ' C' + (s * .35) + ' ' + (s * .12) + ' ' + (s * .7) + ' ' + (s * .18) + ' ' + (s * .78) + ' ' + (s * .38) + ' C' + (s * .86) + ' ' + (s * .62) + ' ' + (s * .62) + ' ' + (s * .84) + ' ' + (s * .4) + ' ' + (s * .78) + ' C' + (s * .18) + ' ' + (s * .72) + ' ' + (s * .12) + ' ' + (s * .45) + ' ' + (s * .22) + ' ' + (s * .3) + ' Z" fill="#dccdaa"/>';
      var segs = [[.08, .12, .3, .08], [.62, .06, .9, .16], [.88, .3, .94, .55], [.06, .55, .1, .82], [.3, .92, .55, .9], [.72, .9, .92, .78], [.4, .04, .5, .1]];
      segs.forEach(function (q) { b += '<line x1="' + (q[0] * s).toFixed(1) + '" y1="' + (q[1] * s).toFixed(1) + '" x2="' + (q[2] * s).toFixed(1) + '" y2="' + (q[3] * s).toFixed(1) + '" stroke="' + VS + '" stroke-width="' + (s * .055).toFixed(1) + '" stroke-linecap="round"/>'; });
    }
    return b;
  }
  var JN = [['1', 'Vasos: invisibles', 'Superficie: puntos regulares, similar a la mucosa vecina', 'Hiperplásico / serrado sésil'], ['2A', 'Vasos: calibre y distribución regulares (red o espiral)', 'Superficie: regular (tubular, ramificada, papilar)', 'Adenoma / displasia de bajo grado'], ['2B', 'Vasos: calibre variable, distribución irregular', 'Superficie: irregular u oscura', 'Displasia de alto grado / T1 superficial'], ['3', 'Vasos: áreas avasculares, vasos gruesos interrumpidos', 'Superficie: áreas amorfas', 'Invasión submucosa profunda']];
  var jnetThumb = function (t) { return uri(wrap(64, 64, '<g transform="translate(4,4)">' + jnetPanel(t, 56) + '</g>')); };
  var jnetFig = (function () {
    var b = '';
    JN.forEach(function (r, i) {
      var x = 8 + i * 96;
      b += '<g transform="translate(' + x + ',8)">' + jnetPanel(r[0], 88) + '<text x="44" y="104" text-anchor="middle" font-size="12" font-weight="700" fill="#222">Tipo ' + r[0] + '</text><text x="44" y="117" text-anchor="middle" font-size="7.5" fill="#555">' + r[3].replace(/ \/ .*/, '') + '</text></g>';
    });
    b += '<text x="8" y="142" font-size="7.5" fill="#666">Esquema: patrón vascular (marrón) y de superficie (claro) con NBI y magnificación.</text>';
    return uri(wrap(394, 150, b));
  })();

  // ---------- BORRMANN (corte de la pared gástrica) ----------
  var TU = '#8c5a91', TE = '#5c2f61';
  function bwall(w) {
    return '<rect x="0" y="34" width="' + w + '" height="7" fill="' + MU + '"/><rect x="0" y="41" width="' + w + '" height="9" fill="' + SM + '"/><rect x="0" y="50" width="' + w + '" height="10" fill="' + MP + '"/><line x1="0" y1="61" x2="' + w + '" y2="61" stroke="#b07a5c" stroke-width="1.2"/><line x1="0" y1="34" x2="' + w + '" y2="34" stroke="' + ED + '" stroke-width=".8"/>';
  }
  function borr(t, w) {
    var c = w / 2, st = 'fill="' + TU + '" stroke="' + TE + '" stroke-width=".9"', s = '';
    if (t === 'I') s = '<path d="M' + (c - 22) + ' 34 C' + (c - 24) + ' 22 ' + (c - 16) + ' 8 ' + (c - 4) + ' 9 C' + (c + 6) + ' 4 ' + (c + 22) + ' 12 ' + (c + 22) + ' 34 L' + (c + 18) + ' 44 L' + (c - 18) + ' 44 Z" ' + st + '/>';
    else if (t === 'II') s = '<path d="M' + (c - 26) + ' 34 C' + (c - 26) + ' 18 ' + (c - 16) + ' 18 ' + (c - 12) + ' 26 L' + (c - 8) + ' 38 L' + (c + 8) + ' 38 L' + (c + 12) + ' 26 C' + (c + 16) + ' 18 ' + (c + 26) + ' 18 ' + (c + 26) + ' 34 L' + (c + 20) + ' 50 L' + (c - 20) + ' 50 Z" ' + st + '/><path d="M' + (c - 11) + ' 28 L' + (c - 8) + ' 38 L' + (c + 8) + ' 38 L' + (c + 11) + ' 28" fill="none" stroke="#d9b63c" stroke-width="2"/>';
    else if (t === 'III') s = '<path d="M' + (c - 40) + ' 34 C' + (c - 28) + ' 33 ' + (c - 20) + ' 24 ' + (c - 14) + ' 26 L' + (c - 8) + ' 40 L' + (c + 8) + ' 40 L' + (c + 12) + ' 30 C' + (c + 22) + ' 31 ' + (c + 30) + ' 34 ' + (c + 44) + ' 34 L' + (c + 50) + ' 46 L' + (c + 30) + ' 58 L' + (c - 26) + ' 58 L' + (c - 46) + ' 44 Z" ' + st + ' opacity=".95"/><path d="M' + (c - 13) + ' 28 L' + (c - 8) + ' 40 L' + (c + 8) + ' 40 L' + (c + 11) + ' 31" fill="none" stroke="#d9b63c" stroke-width="2"/>';
    else if (t === 'IV') s = '<path d="M0 34 C' + (c * .6) + ' 26 ' + (c * 1.4) + ' 26 ' + w + ' 34 L' + w + ' 61 C' + (c * 1.4) + ' 70 ' + (c * .6) + ' 70 0 61 Z" fill="' + TU + '" opacity=".6" stroke="' + TE + '" stroke-width=".9"/>';
    return s;
  }
  var BO = [['I', 'Polipoide'], ['II', 'Ulcerado, bordes netos'], ['III', 'Ulcerado infiltrante'], ['IV', 'Infiltrante difuso']];
  var borrThumb = function (t) { return uri(wrap(110, 70, '<g transform="translate(5,0)">' + bwall(100) + borr(t, 100) + '</g>')); };
  var borrFig = (function () {
    var b = '';
    BO.forEach(function (r, i) {
      var x = 8 + (i % 2) * 182, y = 6 + Math.floor(i / 2) * 98;
      b += '<g transform="translate(' + x + ',' + y + ')">' + bwall(170) + borr(r[0], 170) + '<text x="85" y="81" text-anchor="middle" font-size="11" font-weight="700" fill="#222">Borrmann ' + r[0] + '</text><text x="85" y="92" text-anchor="middle" font-size="8.5" fill="#555">' + r[1] + '</text></g>';
    });
    b += '<text x="10" y="206" font-size="7.5" fill="#666">Tumor en morado, fibrina en amarillo. Tipo V: no clasificable.</text>';
    return uri(wrap(372, 214, b));
  })();


  // ---------- LST (vista frontal + perfil) ----------
  var LMU = '#f6cfc9', LLE = '#d9777c', LED = '#a2464c';
  function lstBlob(cx, cy, rx, ry, k) {
    var d = '', n = 14;
    seed = k;
    for (var i = 0; i <= n; i++) { var a = i / n * Math.PI * 2, r = 1 + (rnd() - .5) * .16; var x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
    return d + ' Z';
  }
  function lstPanel(t, w) {
    var cx = w / 2, cy = 36, b = '<rect width="' + w + '" height="96" rx="5" fill="' + LMU + '"/>';
    var outline = lstBlob(cx, cy, w * .36, 24, { 'G-H': 5, 'G-NM': 9, 'NG-FE': 13, 'NG-PD': 17 }[t]);
    b += '<path d="' + outline + '" fill="' + LLE + '" stroke="' + LED + '" stroke-width="1"/>';
    var i, j;
    if (t === 'G-H' || t === 'G-NM') {
      seed = t === 'G-H' ? 31 : 47;
      for (i = -5; i <= 5; i++) for (j = -3; j <= 3; j++) {
        var x = cx + i * w * .062 + (j % 2 ? w * .03 : 0), y = cy + j * 6.2;
        if (((x - cx) / (w * .29)) * ((x - cx) / (w * .29)) + ((y - cy) / 18) * ((y - cy) / 18) > 1) continue;
        var r = t === 'G-H' ? 2.4 : 1.6 + rnd() * 2.8;
        b += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#e9a0a4" stroke="' + LED + '" stroke-width=".6"/>';
      }
      if (t === 'G-NM') b += '<circle cx="' + (cx + w * .08) + '" cy="' + (cy - 2) + '" r="9" fill="#e48f95" stroke="' + LED + '" stroke-width="1"/>';
    } else if (t === 'NG-PD') {
      b += '<path d="' + lstBlob(cx - 2, cy + 1, w * .17, 11, 23) + '" fill="#b9535a" stroke="' + LED + '" stroke-width=".8" stroke-dasharray="2 1.5"/>';
    }
    // perfil
    var py = 80, L = cx - w * .36, R = cx + w * .36;
    b += '<line x1="6" y1="' + py + '" x2="' + (w - 6) + '" y2="' + py + '" stroke="' + LED + '" stroke-width="1"/>';
    if (t === 'G-H') { var d = 'M' + L + ' ' + py; for (i = 0; i < 10; i++) { var x0 = L + (R - L) * i / 10; d += ' Q' + (x0 + (R - L) / 20).toFixed(1) + ' ' + (py - 7) + ' ' + (x0 + (R - L) / 10).toFixed(1) + ' ' + py; } b += '<path d="' + d + '" fill="' + LLE + '" stroke="' + LED + '" stroke-width=".8"/>'; }
    else if (t === 'G-NM') { var d2 = 'M' + L + ' ' + py; seed = 3; for (i = 0; i < 9; i++) { var x1 = L + (R - L) * i / 9, hh = i === 5 ? 14 : 4 + rnd() * 5; d2 += ' Q' + (x1 + (R - L) / 18).toFixed(1) + ' ' + (py - hh * 1.4).toFixed(1) + ' ' + (x1 + (R - L) / 9).toFixed(1) + ' ' + py; } b += '<path d="' + d2 + '" fill="' + LLE + '" stroke="' + LED + '" stroke-width=".8"/>'; }
    else if (t === 'NG-FE') b += '<path d="M' + L + ' ' + py + ' L' + (L + 5) + ' ' + (py - 5) + ' L' + (R - 5) + ' ' + (py - 5) + ' L' + R + ' ' + py + ' Z" fill="' + LLE + '" stroke="' + LED + '" stroke-width=".8"/>';
    else b += '<path d="M' + L + ' ' + py + ' L' + (L + 5) + ' ' + (py - 5) + ' L' + (cx - 14) + ' ' + (py - 5) + ' L' + (cx - 9) + ' ' + (py - 1.5) + ' L' + (cx + 9) + ' ' + (py - 1.5) + ' L' + (cx + 14) + ' ' + (py - 5) + ' L' + (R - 5) + ' ' + (py - 5) + ' L' + R + ' ' + py + ' Z" fill="' + LLE + '" stroke="' + LED + '" stroke-width=".8"/>';
    return b;
  }
  var LSTR = [['LST-G-H', 'G-H', 'Granular homogéneo', 'Gránulos uniformes. Riesgo de invasión submucosa muy bajo (≈ 0,5 %): EMR fragmentada aceptable.'],
    ['LST-G-NM', 'G-NM', 'Granular nodular mixto', 'Gránulos de tamaño variable con nódulo dominante. Riesgo ≈ 10 %, concentrado bajo el nódulo > 10 mm: resecarlo en bloque.'],
    ['LST-NG-FE', 'NG-FE', 'No granular plano elevado', 'Superficie lisa, levemente elevada. Riesgo intermedio (≈ 5 %), multifocal: preferir resección en bloque.'],
    ['LST-NG-PD', 'NG-PD', 'No granular pseudodeprimido', 'Superficie lisa con área central deprimida. Mayor riesgo (≈ 30 %): evaluar ESD / resección en bloque.']];
  var lstThumb = function (t) { return uri(wrap(110, 100, '<g transform="translate(2,2)">' + lstPanel(t, 106) + '</g>')); };
  var lstFig = (function () {
    var b = '';
    LSTR.forEach(function (r, i) {
      var x = 6 + i * 94;
      b += '<g transform="translate(' + x + ',6)">' + lstPanel(r[1], 88) + '<text x="44" y="110" text-anchor="middle" font-size="10" font-weight="700" fill="#222">' + r[0] + '</text><text x="44" y="121" text-anchor="middle" font-size="7.5" fill="#555">' + r[2].replace('No granular', 'NG').replace('Granular', 'G') + '</text></g>';
    });
    b += '<text x="8" y="140" font-size="7.5" fill="#666">LST: lesión ≥ 10 mm que crece en extensión lateral. Arriba vista frontal; abajo perfil.</text>';
    return uri(wrap(386, 148, b));
  })();

  EndoAtlas.paris = {
    figs: [{ src: parisFig, cap: 'Clasificación de París de lesiones superficiales (tipo 0), vista de perfil. Esquema propio según Endoscopic Classification Review Group. Endoscopy 2005;37:570-8.' }, { src: lstFig, cap: 'Lesiones de extensión lateral (LST ≥ 10 mm): granulares y no granulares. Esquema propio según Kudo S, et al. Gastrointest Endosc 2008;68(4 Suppl):S3-47.' }],
    rows: [['0-Ip', 'Pediculada', parisThumb('Ip')], ['0-Isp', 'Subpediculada', parisThumb('Isp')], ['0-Is', 'Sésil (altura > 2,5 mm en estómago, colon y Barrett; > 1,2 mm en esófago escamoso)', parisThumb('Is')], ['0-IIa', 'Plana elevada (≤ 2,5 mm, menor que la pinza cerrada; ≤ 1,2 mm en esófago escamoso)', parisThumb('IIa')], ['0-IIb', 'Plana, sin relieve (solo cambio de color)', parisThumb('IIb')], ['0-IIc', 'Plana deprimida', parisThumb('IIc')], ['0-III', 'Excavada (ulcerada)', parisThumb('III')], ['0-IIa+IIc', 'Mixta: elevada con depresión central', parisThumb('IIa+IIc')]],
    rowsCap: 'Esquemas propios (no a escala).'
  };
  EndoAtlas.lst = {
    figs: [{ src: lstFig, cap: 'Lesiones de extensión lateral (LST ≥ 10 mm). Esquema propio según Kudo S, et al. Gastrointest Endosc 2008;68(4 Suppl):S3-47. Riesgos aproximados de invasión submucosa según series publicadas.' }],
    rows: LSTR.map(function (r) { return [r[0], r[2] + '. ' + r[3], lstThumb(r[1])]; }),
    rowsCap: 'Esquemas propios (no a escala).'
  };
  EndoAtlas.jnet = {
    figs: [{ src: jnetFig, cap: 'Clasificación JNET (NBI con magnificación). Esquema propio según Sano Y, et al. Dig Endosc 2016;28:526-33.' }],
    rows: JN.map(function (r) { return [r[0], r[3] + '. ' + r[1] + '. ' + r[2] + '.', jnetThumb(r[0])]; }),
    rowsCap: 'Esquemas propios ilustrativos; la clasificación requiere NBI con magnificación.'
  };
  EndoAtlas.borrmann = {
    figs: [{ src: borrFig, cap: 'Clasificación de Borrmann del cáncer gástrico avanzado (corte de la pared). Esquema propio; Japanese Gastric Cancer Association, 3rd English ed. Gastric Cancer 2011;14:101-12.' }],
    rows: [['I', 'Polipoide / vegetante, bien delimitado, sin ulceración', borrThumb('I')], ['II', 'Ulcerado, con bordes elevados y bien delimitados', borrThumb('II')], ['III', 'Ulcerado, con bordes mal delimitados e infiltración de la pared vecina', borrThumb('III')], ['IV', 'Infiltrante difuso, sin úlcera ni bordes netos (linitis plástica)', borrThumb('IV')], ['V', 'No clasificable en los tipos anteriores', '']],
    rowsCap: 'Esquemas propios (no a escala).'
  };
})();

/* ===== buscador.js — el buscador (Ctrl+K) nunca termina en un callejón =====
   Sin resultados: 1) ¿quisiste decir…? («ulsera», «varises»): compara por sonido y por letras con las palabras del catálogo y
   solo ofrece lo que sí da resultados; 2) buscar con una palabra menos; 3) dejarlo como texto libre en la sección que corresponde.
   Nunca agrega nada solo: cada propuesta es una fila que el médico elige. Lo llama core.js (openPalette). */
var U = window.EndoUI; if (!U) return;
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
// cómo suena: b/v, s/z/c, h muda, ll/y, g/j, k/qu/c, n/m antes de b y p, letras dobles
function fon(w) {
  return norm(w).replace(/ch/g, '#').replace(/h/g, '').replace(/#/g, 'ch').replace(/ph/g, 'f').replace(/qu(?=[ei])|k/g, 'c·').replace(/c(?=[ei])|z/g, 's').replace(/·/g, '')
    .replace(/x/g, 's').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/g(?=[ei])/g, 'j').replace(/n(?=[bp])/g, 'm').replace(/(.)\1/g, '$1');
}
// letras de diferencia (cambiar, quitar, agregar o invertir dos vecinas); corta al pasar de max
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  var p2 = null, p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) {
    var c = [i], lo = i;
    for (j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      lo = Math.min(lo, c[j]);
    }
    if (lo > max) return max + 1; p2 = p; p = c;
  }
  return p[b.length];
}
// palabras del catálogo: primero las que se ven (rótulos, con sus tildes), después las opciones y las palabras clave
function vocab(items) {
  var V = {}, put = function (t, r) { String(t || '').split(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/).forEach(function (w) { var n = norm(w); if (n.length < 4) return; if (!V[n] || r < V[n].r) V[n] = { n: n, w: /^[A-ZÁÉÍÓÚÑ]{2,}$/.test(w) ? w : w.toLowerCase(), r: r, f: fon(w) }; }); };
  items.forEach(function (it) {
    put(it.f.label, 0); put(it.s.title, 0); put(it.f.keywords, 2); (it.s.locations || []).forEach(function (l) { put(l, 1); });
    (it.f.fields || []).forEach(function (f) { (Array.isArray(f.options) ? f.options : []).forEach(function (o) { put(o && typeof o === 'object' ? o.label || o.v : o, 1); }); });
  });
  return Object.keys(V).map(function (k) { return V[k]; });
}
function parecidas(w, V) {
  var n = norm(w), f = fon(w), max = f.length < 5 ? (f.length < 4 ? 0 : 1) : f.length < 8 ? 1 : 2, out = [];
  V.forEach(function (v) {
    var d = dist(f, v.f, max), pre = 0;
    if (d > max && f.length >= 5 && v.f.length > f.length) { d = dist(f, v.f.slice(0, f.length), 1); pre = .6; if (d > 1) return; } // a medio escribir
    if (d > max) return;
    out.push({ v: v, s: d + pre + v.r * .15 + Math.min(3, dist(n, v.n, 3)) * .1 + (v.n[0] === n[0] ? 0 : .3) });
  });
  return out.sort(function (a, b) { return a.s - b.s || a.v.n.length - b.v.n.length; }).slice(0, 4).map(function (x) { return x.v.w; });
}
// raw: lo escrito; sabe(palabra): ya está en el catálogo; hits(texto): qué hallazgos daría
function sugiere(raw, items, sabe, hits) {
  var P = String(raw || '').trim().split(/\s+/), V = null, out = [], vis = {}, malas = [];
  if (P.length > 8) return out;
  var prueba = function (q, lab) { var k = norm(q); if (vis[k] || k === norm(raw)) return; vis[k] = 1; var r = hits(q); if (!r.length || (lab === 'solo' && !r[0].act && norm(r[0].f.label).indexOf(norm(q.split(' ')[0]).replace(/e?s$/, '')) < 0)) return; var k2 = r.map(function (x) { return x.act ? x.label : x.s.id + x.f.id; }).slice(0, 2).join('|'); if (vis['=' + k2]) return; vis['=' + k2] = 1; out.push({ q: q, t: lab, r: r.slice(0, 3) }); };
  P.forEach(function (w, i) { if (/^[a-záéíóúüñ]{4,}$/i.test(w) && !sabe(norm(w))) malas.push(i); });
  if (malas.length && malas.length <= 3) {
    V = vocab(items); var C = malas.map(function (i) { return parecidas(P[i], V); });
    if (C.every(function (c) { return c.length; })) for (var k = 0; k < 4 && out.length < 3; k++) {
      var Q = P.slice(); malas.forEach(function (i, j) { Q[i] = C[j][j ? 0 : k] || ''; }); if (Q[malas[0]]) prueba(Q.join(' '), 'dice');
    }
  }
  if (!out.length && P.length > 1 && P.length <= 6) for (var m = P.length - 1; m >= 0 && out.length < 2; m--) { var S = P.filter(function (x, i) { return i !== m; }); if (norm(S[0]).length > 2) prueba(S.join(' '), 'solo'); }
  if (!out.length && P.length > 2) P.slice().sort(function (a, b) { return b.length - a.length; }).slice(0, 2).forEach(function (w) { if (!out.length && w.length > 3) prueba(w, 'solo'); });
  return out;
}
window.EndoBuscar = { sugiere: sugiere, _fon: fon, _dist: dist };

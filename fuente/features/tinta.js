/* ===== tinta.js — «Lápiz y tinta» y «La hoja se toca» (v1.2.80) =====
   En la hoja en pantalla, lo que el médico dijo va en tinta y lo que la app puso por él va en lápiz (gris, punteado).
   Cada palabra que viene de un dato se toca y se cambia ahí mismo, con las mismas opciones de su tarjeta; el cuerpo, los
   frascos y la conclusión cambian juntos. Nada de esto se copia ni se imprime: los colores existen solo en pantalla.
   Cómo sabe qué palabra sale de qué dato: cambia un campo por detrás (sin tocar el informe), vuelve a redactar la frase y
   mira qué palabras se movieron. No hay que marcar nada en los módulos. Si el médico editó el texto a mano, esa frase no se
   amarra: queda en tinta y el clic lleva a la tarjeta, como antes.
   Quién puso cada valor: fi._s en core.js (supone / dicho). */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M) return;
var FIND = M.FIND, SEC = M.SEC, norm = M.norm;
function st() { return U.state(); }
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function has(v) { return !(v == null || v === '' || (Array.isArray(v) && !v.length)); }
function sinPar(x) { return String(x || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); }

// ---------- qué palabra sale de qué dato ----------
var RT = /[0-9A-Za-zÀ-ÿµ%≥≤<>]+(?:[-.,\/][0-9A-Za-zÀ-ÿµ%]+)*|[^\s]/g;
var NADA = /^(?:[^0-9A-Za-zÀ-ÿ]+|y|e|o|u|de|del|la|el|los|las|en|con|un|una|a|al|se|su|que|por)$/i;
var NIEGA = /^(?:sin|no|ni|ningun[oa]?|ningún)$/i, CORTE = /^(?:[.,;:()]|y|ni|con|en|que)$/i;
function partir(t) { var o = [], m; RT.lastIndex = 0; while ((m = RT.exec(t))) o.push([m[0], m.index, m.index + m[0].length]); return o; }
// posiciones de A que no están en B (subsecuencia común más larga)
function cambian(A, B) {
  var a = 0, b = 0, n = A.length, m = B.length;
  while (a < n && a < m && A[a][0] === B[a][0]) a++;
  while (b < n - a && b < m - a && A[n - 1 - b][0] === B[m - 1 - b][0]) b++;
  var N = n - a - b, K = m - a - b, out = [], i, j; if (!N) return out;
  if (!K || N * K > 60000) { for (i = 0; i < N; i++) out.push(a + i); return out; }
  var W = K + 1, D = new Uint16Array((N + 1) * W);
  for (i = N - 1; i >= 0; i--) for (j = K - 1; j >= 0; j--) D[i * W + j] = A[a + i][0] === B[a + j][0] ? D[(i + 1) * W + j + 1] + 1 : Math.max(D[(i + 1) * W + j], D[i * W + j + 1]);
  i = 0; j = 0;
  while (i < N) { if (j < K && A[a + i][0] === B[a + j][0]) { i++; j++; } else if (j < K && D[i * W + j + 1] >= D[(i + 1) * W + j]) j++; else { out.push(a + i); i++; } }
  return out;
}
// otros valores que podría tener el campo, para ver qué palabras mueve
function otros(f, v, s) {
  var x = v[f.id], t = f.type;
  if (t === 'bool') return [!x];
  if (t === 'num' || t === 'size') { var n = parseFloat(x), k = f.step || 1; return isNaN(n) ? [] : [+(n + k).toFixed(3), +(n + 2 * k).toFixed(3), n > k ? +(n - k).toFixed(3) : n + 3 * k]; }
  if (t === 'chips' || t === 'select' || t === 'loc') return C.opts(f, s.locations).map(function (o) { return o.v; }).filter(function (y) { return String(y) !== String(x); }).slice(0, 9).concat(['']);
  if (t === 'text' || t === 'date' || t === 'time' || !t) return ['zqxw'];
  return [];
}
// hueco corto entre dos palabras del mismo dato («asa [de] argón»): también es suyo
function juntar(idx, T) {
  var S = idx.slice().sort(function (a, b) { return a - b; }), o = [];
  S.forEach(function (i) { var u = o[o.length - 1]; if (u != null && i - u > 1 && i - u <= 3) { var ok = true; for (var k = u + 1; k < i; k++) if (!NADA.test(T[k][0]) || /[.;]/.test(T[k][0])) ok = false; if (ok) for (k = u + 1; k < i; k++) o.push(k); } o.push(i); });
  while (o.length && NADA.test(T[o[0]][0])) o.shift();
  while (o.length && NADA.test(T[o[o.length - 1]][0])) o.pop();
  return o;
}
// si la opción elegida está escrita tal cual alrededor de lo que cambió, la palabra es la opción entera («curvatura menor»)
function conRotulo(idx, T, f, x, s) {
  if (!/^(chips|select|loc|multi|locs)$/.test(f.type)) return idx;
  var L = C.opts(f, s.locations).filter(function (o) { return String(o.v) === String(x); })[0], W = [L && L.label, L && L.v].map(function (z) { return partir(sinPar(z)).map(function (q) { return norm(q[0]); }); });
  W.forEach(function (w) {
    if (w.length < 2) return;
    for (var i = 0; i + w.length <= T.length; i++) {
      var ok = true, toca = false; for (var k = 0; k < w.length && ok; k++) { if (norm(T[i + k][0]) !== w[k]) ok = false; if (idx.indexOf(i + k) >= 0) toca = true; }
      if (ok && toca) for (k = 0; k < w.length; k++) if (idx.indexOf(i + k) < 0) idx.push(i + k);
    }
  });
  return idx;
}
var CACHE = Object.create(null), NC = 0;
// hebras de un hallazgo (o de los datos de una sección): [{ fid, d: 't' | 0..n (línea de conclusión), a, b, x: texto }]
function hebras(sid, fi) {
  var s = SEC[sid], ss = st().sections[sid], def = fi ? FIND[fi.fid] : s; if (!s || !ss || !def) return { p: null, L: [] };
  var v0 = fi ? fi.v : ss.v, P = C.frase(sid, fi), key = sid + '|' + (fi ? fi.fid + fi.uid + (fi._tag || '') : '') + '|' + JSON.stringify(v0) + '|' + JSON.stringify(P);
  if (CACHE[key]) return CACHE[key];
  if (++NC > 300) { CACHE = Object.create(null); NC = 1; }
  var ds = [], T = {}, own = {};
  if (P.t) { ds.push('t'); T.t = partir(P.t); } P.c.forEach(function (c, i) { if (c) { ds.push(i); T[i] = partir(c); } });
  ds.forEach(function (d) { own[d] = []; });
  var cx = C.ctx(s, s.exam === 'both' ? C.examList()[0] : s.exam, fi || undefined);
  if (ds.length) (def.fields || []).forEach(function (f) {
    if (f.spawn || f.type === 'eiipanel' || !f.id || f.notouch) return;
    var x = v0[f.id], hay = f.type === 'bool' ? !!x : has(x); if (!hay && !/^(bool|chips|select|multi)$/.test(f.type)) return;
    if (!C.ver(f, v0, cx)) return;
    var probar = function (val) { // redacta con otro valor, sin que el informe se entere
      var w = Object.assign({}, v0); w[f.id] = val;
      if (fi) fi.v = w; else ss.v = w;
      try { return C.frase(sid, fi); } catch (e) { return null; } finally { if (fi) fi.v = v0; else ss.v = v0; }
    };
    var mejor = {}, prueba = function (vals, donde) {
      vals.forEach(function (val) {
        var Q = probar(val); if (!Q) return;
        ds.forEach(function (d) {
          var q = d === 't' ? Q.t : Q.c.length === P.c.length ? Q.c[d] : null; if (q == null || /undefined|NaN/.test(q)) return;
          var I = juntar(cambian(T[d], partir(q)), T[d]); if (!I.length) return;
          if (!donde[d] || I.length < donde[d].length) donde[d] = I;
        });
      });
    };
    // si vaciar el campo deja la misma frase, ese valor no escribe nada («etiología: péptica»); solo cuenta si la frase niega algo
    // que nadie dijo («sin terapia endoscópica»). Lo mismo para un campo vacío
    var mudo = {}, Q0 = hay ? probar(f.type === 'bool' ? false : f.type === 'multi' || f.type === 'locs' ? [] : '') : P;
    ds.forEach(function (d) { mudo[d] = !hay || !Q0 || (d === 't' ? Q0.t === P.t : Q0.c.length === P.c.length && Q0.c[d] === P.c[d]); });
    if (!hay && (f.type === 'multi')) prueba(C.opts(f, s.locations).slice(0, 6).map(function (o) { return [o.v]; }), mejor);
    else if (f.type === 'multi' || f.type === 'locs') {
      var ops = C.opts(f, s.locations).map(function (o) { return o.v; });
      (Array.isArray(x) ? x : []).slice(0, 12).forEach(function (o) {
        var sin = x.filter(function (y) { return y !== o; }), uno = {}, alt = ops.filter(function (y) { return x.indexOf(y) < 0; }).slice(0, 5).map(function (y) { return x.map(function (z) { return z === o ? y : z; }); });
        prueba([sin].concat(alt), uno);
        ds.forEach(function (d) { if (uno[d]) mejor[d] = (mejor[d] || []).concat(uno[d].filter(function (i) { return (mejor[d] || []).indexOf(i) < 0; })); });
      });
    } else prueba(otros(f, v0, s), mejor);
    ds.forEach(function (d) {
      var I = mejor[d]; if (!I) return; if (hay) (Array.isArray(x) ? x : [x]).forEach(function (o) { I = conRotulo(I, T[d], f, o, s); });
      if (mudo[d] && !NIEGA.test(T[d][Math.min.apply(null, I)][0])) return;
      I.slice().forEach(function (i) { // la negación va completa, hasta la coma o el punto: «sin sangrado activo»
        if (NIEGA.test(T[d][i][0])) for (var e = i + 1; e < T[d].length && e < i + 7 && !CORTE.test(T[d][e][0]); e++) if (I.indexOf(e) < 0) I.push(e);
        if (i && /^sin$/i.test(T[d][i - 1][0]) && I.indexOf(i - 1) < 0) I.push(i - 1);
      });
      if (T[d].length > 6 && I.length > T[d].length * .72) return; // mueve la frase entera: no es una palabra suya
      own[d].push({ f: f, I: I });
    });
  });
  var L = [];
  ds.forEach(function (d) {
    var due = [];
    own[d].sort(function (a, b) { return b.I.length - a.I.length; }).forEach(function (o) { o.I.forEach(function (i) { due[i] = o.f; }); }); // la palabra es del dato más específico
    for (var i = 0; i < T[d].length; i++) {
      if (!due[i]) continue; var j = i; while (j + 1 < T[d].length && due[j + 1] === due[i]) j++;
      var a = i, b = j; while (a < b && NADA.test(T[d][a][0])) a++; while (b > a && NADA.test(T[d][b][0])) b--;
      // paréntesis completo: «(Kimura-Takemoto C-0)»
      var ab = 0; for (var z = a; z <= b; z++) { if (T[d][z][0] === '(') ab++; if (T[d][z][0] === ')') ab--; } if (ab === 1 && T[d][b + 1] && T[d][b + 1][0] === ')') b++;
      if (!NADA.test(T[d][a][0])) L.push({ fid: due[i].id, d: d, a: T[d][a][1], b: T[d][b][2], x: String(d === 't' ? P.t : P.c[d]).slice(T[d][a][1], T[d][b][2]) });
      i = j;
    }
  });
  return (CACHE[key] = { p: P, L: L });
}
function cada(fn) { C.examList().forEach(function (ex) { C.secs(ex).forEach(function (s) { var ss = st().sections[s.id]; if (ss) fn(s, ss, ex); }); }); }
// lo que la hoja afirma con un valor puesto por la app (qualityItems, core.js): { ok: ya pasó por el médico }
function items() {
  if (C.plantilla()) return [];
  var out = [];
  cada(function (s, ss) {
    ss.findings.forEach(function (fi) {
      if (!fi._s) return; var def = FIND[fi.fid], vis = {}; hebras(s.id, fi).L.forEach(function (h) { vis[h.fid] = 1; });
      (def.fields || []).forEach(function (f) {
        if (fi._s[f.id] === undefined || !vis[f.id]) return;
        out.push({ sec: s.id, fid: f.id, uid: fi.uid, k: 'lz|' + fi.uid + '|' + f.id, lapiz: true, empty: false, ok: !C.enLapiz(fi, f.id), label: (fi._tag ? fi._tag + ' ' : '') + sinPar(def.label) + ': ' + sinPar(f.label || f.id) });
      });
    });
  });
  return out;
}

// ---------- la hoja: cada palabra con su dato ----------
var hoja = document.getElementById('paper'), firma = '', dibujada = null;
function kDe(sid, uid, fid) { return sid + '|' + (uid || '') + '|' + fid; }
// envuelve [a, b) del texto de un párrafo, respetando lo que ya tiene adentro
function envolver(p, a, b, hz) {
  var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n, pos = 0, L = [];
  while ((n = w.nextNode())) { var len = n.nodeValue.length; if (pos + len > a && pos < b) L.push([n, Math.max(0, a - pos), Math.min(len, b - pos)]); pos += len; if (pos >= b) break; }
  L.forEach(function (x) {
    var t = x[0]; if (x[2] < t.nodeValue.length) t.splitText(x[2]); if (x[1] > 0) t = t.splitText(x[1]);
    var e = mk('span', 'dz' + (hz.k.split('|')[1] ? '' : ' sx')); e.setAttribute('data-h', hz.k); e.setAttribute('role', 'button'); t.parentNode.insertBefore(e, t); e.appendChild(t);
  });
}
function nombre(k) {
  var q = k.split('|'), fi = q[1] && hallazgo(q[0], q[1]), def = fi ? FIND[fi.fid] : SEC[q[0]], f = def && (def.fields || []).filter(function (x) { return x.id === q[2]; })[0];
  return f ? sinPar(f.label || f.text || f.id) : '';
}
function hallazgo(sid, uid) { return ((st().sections[sid] || {}).findings || []).filter(function (x) { return x.uid === uid; })[0] || null; }
// dónde está escrita cada hebra: [{ p: párrafo, a, b, k: llave }]
function lugares() {
  var J = [], CC = {}; [].forEach.call(hoja.querySelectorAll('.cc [data-k]'), function (e) { CC[e.getAttribute('data-k')] = e; });
  cada(function (s, ss, ex) {
    if (s.kind === 'footer') return;
    var p = hoja.querySelector('p[data-s="' + s.id + '"]:not(.kvl)'), txt = p ? p.textContent : '', cur = 0;
    var poner = function (H, uid, llave) {
      var mete = function (e, i, a0, l) { H.L.forEach(function (h) { if (h.d === 't' && h.a >= a0 && h.b <= a0 + l) J.push({ p: e, a: i + h.a - a0, b: i + h.b - a0, k: kDe(s.id, uid, h.fid) }); }); }, pos = 0;
      if (H.p && H.p.t && s.kind === 'header') H.p.t.split('\n').forEach(function (ln) { // cabecera: cada línea puede quedar antes o después del cuerpo
        var l = ln.trim(), a0 = pos + ln.indexOf(l); pos += ln.length + 1; if (!l) return;
        [].some.call(hoja.querySelectorAll('.hdr[data-go="' + ex + '"]'), function (B) { var i = ('\n' + B.textContent + '\n').indexOf('\n' + l + '\n'); if (i < 0) return false; mete(B, i, a0, l.length); return true; });
      });
      else if (H.p && H.p.t && p) H.p.t.split('\u0001').forEach(function (z) {
        var l = z.trim(), a0 = pos + z.indexOf(l); pos += z.length + 1; if (!l) return;
        var i = txt.indexOf(l, uid ? cur : 0); if (i < 0) return; if (uid) cur = i + l.length; mete(p, i, a0, l.length);
      });
      H.L.forEach(function (h) { if (h.d === 't') return; var c = CC[llave(h.d)], i = c ? c.textContent.indexOf(H.p.c[h.d]) : -1; if (i >= 0) J.push({ p: c, a: i + h.a, b: i + h.b, k: kDe(s.id, uid, h.fid) }); });
    };
    poner(hebras(s.id, null), '', function (d) { return s.id + ':' + d; });
    ss.findings.forEach(function (fi) {
      if (fi.ot != null) String(fi.ot).split(/\(#\d+\)/).forEach(function (z) { // editado a mano: no se amarra, pero su lugar ya está ocupado (si no, el siguiente igual se dibujaba encima de él)
        z = z.trim(); if (z.length < 4 || !p) return; var m = null; try { m = new RegExp(z.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&').replace(/\s+/g, '\\s*')).exec(txt.slice(cur)); } catch (e) { } if (m) cur += m.index + m[0].length;
      });
      poner(hebras(s.id, fi), fi.uid, function () { return fi.uid; });
    });
  });
  return J;
}
function pinta(Q) {
  if (!hoja || !st()) return;
  var pend = {}, J = C.plantilla() ? [] : lugares();
  (Q || U.hoja.qualityItems()).forEach(function (x) { if (!x.ok && !x.empty && x.fid) pend[kDe(x.sec, x.uid, x.fid)] = 1; });
  var P = [].slice.call(hoja.querySelectorAll('p,.hdr')), f = J.map(function (j) { return P.indexOf(j.p) + ':' + j.a + '-' + j.b + j.k; }).join();
  if (f !== firma || hoja.firstChild !== dibujada || (J.length && !hoja.querySelector('.dz'))) {
    [].slice.call(hoja.querySelectorAll('.dz')).forEach(function (e) { var q = e.parentNode; while (e.firstChild) q.insertBefore(e.firstChild, e); e.remove(); q.normalize(); });
    J.forEach(function (j) { envolver(j.p, j.a, j.b, j); });
    firma = f; dibujada = hoja.firstChild;
  }
  [].forEach.call(hoja.querySelectorAll('.dz'), function (e) {
    var k = e.getAttribute('data-h'), lz = !!pend[k]; if (e.classList.contains('lz') === lz && e.title) return;
    e.classList.toggle('lz', lz); if (lz) e.tabIndex = 0; else e.removeAttribute('tabindex');
    var n = nombre(k); e.title = lz ? n + ': lo puso la app. Toca para cambiarlo o dejarlo así' : 'Cambiar: ' + n; e.setAttribute('aria-label', n + ': ' + e.textContent + (lz ? ' (en lápiz)' : ''));
  });
  if (abierta) marca(abierta.k, true);
}

// ---------- la palabra se abre ----------
var abierta = null, globo = null;
function spans(k) { return [].filter.call(hoja.querySelectorAll('.dz'), function (e) { return e.getAttribute('data-h') === k; }); }
function marca(k, on) { hoja.classList.toggle('dzfoco', on); spans(k).forEach(function (e) { e.classList.toggle('on', on); }); }
function ubica() {
  if (!abierta || !globo) return; var e = spans(abierta.k)[abierta.i] || spans(abierta.k)[0]; if (!e || !e.offsetParent) return cierra();
  var R = e.getClientRects(), r = R[R.length - 1], r0 = R[0], vw = document.documentElement.clientWidth, vh = window.innerHeight, W = globo.offsetWidth, A = globo.offsetHeight, cx = r.left + Math.min(r.width, 160) / 2;
  var tp = document.querySelector('.top'), tr = tp && tp.getBoundingClientRect(); if (r.bottom < Math.max(4, tr && tr.height && tr.top > -tr.height / 2 ? tr.bottom : 0) || r0.top > vh - 10) return cierra(); // bajo 820 px la barra se va con la página
  var techo = (document.querySelector('.top') || { offsetHeight: 0 }).offsetHeight, bar = document.getElementById('mtabs'), br = bar && bar.getBoundingClientRect(), piso = br && br.height && br.top > vh / 2 ? br.top : vh, hay = piso - 8 - r.bottom - 10, sobre = r0.top - 10 - techo, c = globo.querySelector('.dzc');
  // del lado con más espacio, y si no cabe entero se achica la lista: «Listo» queda siempre a la vista
  var yy = c ? c.scrollTop : 0; if (c) { c.style.maxHeight = ''; A = globo.offsetHeight; } var abajo = hay >= A || hay >= sobre, cabe = abajo ? hay : sobre; if (c && A > cabe) { c.style.maxHeight = Math.max(84, c.offsetHeight - (A - cabe)) + 'px'; A = globo.offsetHeight; } if (yy) c.scrollTop = yy;
  var x = Math.max(8, Math.min(vw - W - 8, cx - W / 2));
  globo.style.left = x + window.pageXOffset + 'px'; globo.style.top = (abajo ? r.bottom + 10 : r0.top - 10 - A) + window.pageYOffset + 'px';
  globo.classList.toggle('arr', !abajo); globo.style.setProperty('--px', Math.max(16, Math.min(W - 16, cx - x)) + 'px'); globo.style.transformOrigin = (cx - x) + 'px ' + (abajo ? '0' : '100%');
}
function cierra(foco) {
  if (!abierta) return; var a = abierta, g = globo; abierta = null; globo = null;
  marca(a.k, false); g.classList.remove('si'); setTimeout(function () { g.remove(); }, quieto() ? 0 : 130);
  window.removeEventListener('scroll', ubica, true); window.removeEventListener('resize', ubica);
  if (a.sucio) { a.sucio = false; U.rapido.renderAll(); }
  if (foco) { var e = spans(a.k)[a.i] || spans(a.k)[0]; if (e) try { if (!e.hasAttribute('tabindex')) e.tabIndex = -1; e.focus({ preventScroll: true }); } catch (x) { } }
}
function abre(e, paseo) {
  var k = e.getAttribute('data-h'), q = k.split('|'), fi = q[1] ? hallazgo(q[0], q[1]) : null, i = spans(k).indexOf(e); if (abierta && abierta.k === k && !paseo) return cierra();
  cierra(); if (q[1] && !fi) return false; if (av) av.remove(); var tq = document.getElementById('toast'); if (tq && tq.querySelector('button')) tq.classList.remove('show'); // un aviso anterior no tapa este globito
  var lz = e.classList.contains('lz'), a = { k: k, i: i, sucio: false, paseo: !!paseo }, uno = true;
  globo = mk('div', 'dzg'); globo.setAttribute('role', 'dialog'); globo.setAttribute('aria-label', 'Cambiar ' + nombre(k));
  var cuerpo = mk('div', 'dzc'), f = C.un(cuerpo, q[0], fi, q[2], function () {
    if (!abierta || abierta !== a) return;
    if (uno) { var an = a.foto; setTimeout(function () { if (abierta === a) { cierra(); cambio(k, an); if (a.paseo) recorre(k); } }, quieto() ? 0 : 70); a.sucio = true; return; }
    a.sucio = true; U.hoja.refresh(); ubica(); lugaresCambiados(a.foto);
  });
  if (!f) { globo = null; return false; }
  uno = /^(chips|loc|select|bool)$/.test(f.type);
  a.foto = foto(k);
  globo.appendChild(cuerpo);
  var pie = mk('div', 'dzp'), ver = mk('button', 'dzv', 'Ver en la tarjeta'); ver.type = 'button'; ver.onclick = function () { cierra(); U.hoja.goField(q[0], q[2], q[1] || undefined); }; pie.appendChild(ver);
  if (lz) { var b = mk('button', 'btn sm primary dzok', a.paseo ? 'Está bien, siguiente' : 'Está bien así'); b.type = 'button'; b.onclick = function () { bien(k); }; pie.appendChild(b); }
  else if (!uno) { var c = mk('button', 'btn sm primary', 'Listo'); c.type = 'button'; c.onclick = function () { cierra(true); }; pie.appendChild(c); }
  var tu = U.tuto && U.tuto(pie, pie.children[1], lz ? 'lapiz' : 'hoja', 1); if (tu) tu.addEventListener('click', function () { cierra(); });
  globo.appendChild(pie); document.body.appendChild(globo); abierta = a; var to = document.getElementById('toast'); if (to && !to.classList.contains('act')) to.classList.remove('show'); marca(k, true); ubica(); if (globo) { void globo.offsetWidth; globo.classList.add('si'); }
  window.addEventListener('scroll', ubica, true); window.addEventListener('resize', ubica);
  var tactil = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches, t = globo && (globo.querySelector('.chip.on') || (!tactil && globo.querySelector('input,select')) || globo.querySelector('.chip,.tgl,button'));
  if (t) try { t.focus({ preventScroll: true }); if (t.select && !tactil) t.select(); } catch (x) { }
  return true;
}
// «Está bien así»: el dato pasa a tinta sin cambiar
function bien(k) {
  var q = k.split('|'), x = U.hoja.qualityItems().filter(function (y) { return !y.ok && kDe(y.sec, y.uid, y.fid) === k; })[0], paseo = abierta && abierta.paseo;
  cierra(!paseo); var n = 0; spans(k).forEach(function (e) { e.style.setProperty('--d', (n++) * 60 + 'ms'); });
  if (x) C.ok(x); else if (q[1]) { C.dicho(q[1], q[2]); U.hoja.refresh(); }
  if (paseo) setTimeout(function () { recorre(k); }, quieto() ? 0 : 260);
}
// de una palabra en lápiz a la siguiente; false si no queda ninguna escrita en la hoja
function recorre(desde) {
  var L = [], v = {}; [].forEach.call(hoja.querySelectorAll('.dz.lz'), function (e) { var k = e.getAttribute('data-h'); if (!v[k]) { v[k] = 1; L.push(e); } });
  if (!L.length) { if (desde) U.rapido.toast(U.hoja.qualityItems().some(function (x) { return !x.ok; }) ? 'Todo lo de la hoja pasó por ti' : '✓ Todo en tinta: informe listo'); return false; }
  if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches && !document.body.classList.contains('m-pv')) M.mview('pv');
  var e = L[0], r = e.getBoundingClientRect(), fuera = r.top < 110 || r.bottom > window.innerHeight - 230;
  if (fuera) e.scrollIntoView({ block: 'center', behavior: quieto() ? 'auto' : 'smooth' });
  setTimeout(function () { var x = spans(e.getAttribute('data-h'))[0]; if (x) abre(x, true); }, fuera && !quieto() ? 380 : 0);
  return true;
}

// ---------- la palabra gira ----------
function foto(k) {
  var cs = {}, R = hoja.getBoundingClientRect(); [].forEach.call(hoja.querySelectorAll('p,.hdr'), function (p, i) { cs[p.getAttribute('data-k') || p.getAttribute('data-s') || p.getAttribute('data-go') + i] = p.textContent; });
  return { t: cs, s: spans(k).map(function (e) { var r = e.getBoundingClientRect(), c = getComputedStyle(e); return { x: r.left - R.left, y: r.top - R.top, t: e.textContent, f: c.font, l: c.lineHeight, c: c.color, una: e.getClientRects().length === 1 }; }) };
}
// en qué partes del informe cambió algo: Cuerpo, Frasco, Conclusión
function lugaresCambiados(an) {
  var d = {}, vis = {}; [].forEach.call(hoja.querySelectorAll('p,.hdr'), function (p, i) {
    var k = p.getAttribute('data-k') || p.getAttribute('data-s') || p.getAttribute('data-go') + i; vis[k] = 1; if (an.t[k] === p.textContent) return;
    d[p.closest('.cc') ? 'Conclusión' : /^frascos/.test(p.getAttribute('data-go') || '') ? 'Frasco' : p.closest('.medrec,.recblk') ? 'Indicaciones' : 'Cuerpo'] = 1;
  });
  Object.keys(an.t).forEach(function (k) { if (!vis[k] && /^frascos/.test(k)) d.Frasco = 1; });
  var L = ['Cuerpo', 'Frasco', 'Conclusión', 'Indicaciones'].filter(function (x) { return d[x]; }); if (L.length) avisa(L);
}
var av = null, avT = 0;
function avisa(L) {
  if (av) av.remove(); clearTimeout(avT); av = mk('div', 'dzl'); av.setAttribute('role', 'status');
  L.forEach(function (x, i) { var e = mk('span', 'dzlu'); e.style.setProperty('--d', i * 90 + 'ms'); e.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.600l3.200 3.200L13 4.800"/></svg>'; e.appendChild(document.createTextNode(x)); av.appendChild(e); });
  var b = mk('button', 'dzu', 'Deshacer'); b.type = 'button'; b.onclick = function () { if (av) av.remove(); M.undo(); }; av.appendChild(b); if (document.querySelector('.dzg')) av.classList.add('baj'); /* con el globito abierto queda detrás: no le tapa «Está bien así» */
  document.body.appendChild(av); var H = hoja.offsetParent ? hoja.getBoundingClientRect() : null, Q = document.getElementById('qual'), qr = Q && Q.offsetParent && Q.getBoundingClientRect();
  if (H && window.innerWidth > 820) { av.style.left = Math.round(H.left + H.width / 2) + 'px'; if (qr && qr.top > 200) av.style.bottom = Math.round(window.innerHeight - qr.top + 10) + 'px'; }
  void av.offsetWidth; av.classList.add('si'); var yo = av; avT = setTimeout(function () { yo.classList.remove('si'); setTimeout(function () { yo.remove(); }, 200); }, 3200);
}
function cambio(k, an) {
  lugaresCambiados(an); if (quieto()) return;
  var N = spans(k), R = hoja.getBoundingClientRect(), pos = getComputedStyle(hoja).position; if (pos === 'static') return;
  an.s.forEach(function (o, i) {
    if (!o.una || (N[i] && N[i].textContent === o.t)) return; var e = mk('span', 'dzeco', o.t); e.style.cssText = 'left:' + o.x + 'px;top:' + o.y + 'px;font:' + o.f + ';line-height:' + o.l + ';color:' + o.c; hoja.appendChild(e);
    var q = e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-.75em)', opacity: 0 }], { duration: 150, delay: i * 90, easing: 'ease-out', fill: 'both' }); q.onfinish = q.oncancel = function () { e.remove(); }; setTimeout(function () { e.remove(); }, 900);
  });
  void R; N.forEach(function (e, i) {
    if (an.s[i] && an.s[i].t === e.textContent) return; e.classList.add('llega'); e.style.display = e.getClientRects().length === 1 ? 'inline-block' : '';
    var q = e.animate([{ transform: 'translateY(.85em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, delay: i * 90 + 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); q.onfinish = q.oncancel = function () { e.style.display = ''; };
    setTimeout(function () { e.classList.remove('llega'); e.style.display = ''; }, 1100 + i * 90);
  });
}

// ---------- «Pasar a tinta»: una pluma recorre lo que quedaba en lápiz ----------
var plumaDe = null;
function pluma() {
  cierra(); var L = [].slice.call(hoja.querySelectorAll('.dz.lz')); if (!L.length) return;
  var R = hoja.getBoundingClientRect(), rid = st()._rid, larga = plumaDe !== rid && !quieto() && hoja.offsetParent && !!hoja.animate; plumaDe = rid;
  var pasos = [], t = 0; L.forEach(function (e) { var r = e.getClientRects()[0]; if (!r) return; var d = 18 + r.width * .55; pasos.push([e, r.left - R.left, r.right - R.left, r.bottom - R.top - 4, t, d]); t += d + 60; }); if (!t) return;
  var dur = Math.min(larga ? 1500 : 320, t), k = dur / t, q = [];
  pasos.forEach(function (p, i) {
    p[0].style.setProperty('--d', Math.round(p[4] * k) + 'ms');
    q.push({ transform: 'translate(' + p[1] + 'px,' + (p[3] - 32) + 'px)', offset: Math.min(1, p[4] / t) }, { transform: 'translate(' + p[2] + 'px,' + (p[3] - 32) + 'px) rotate(' + (i % 2 ? 5 : -3) + 'deg)', offset: Math.min(1, (p[4] + p[5]) / t) });
  });
  setTimeout(function () { [].forEach.call(hoja.querySelectorAll('.dz'), function (e) { e.style.removeProperty('--d'); }); }, dur + 500);
  if (!larga) return;
  var w = mk('span', 'dzpl'); w.innerHTML = '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M2 32L7.500 15.500 18.500 7l8.500 8.500L18.500 26.500z" fill="#1a2632"/><path d="M2 32l11.500-11.500" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/><circle cx="14.700" cy="19.300" r="2.300" fill="#fff"/><path d="M20 5.500l4-3.500 8 8-3.500 4z" fill="#0d7480"/></svg>';
  hoja.appendChild(w); w.animate(q, { duration: dur, fill: 'forwards' }); w.animate([{ opacity: 0 }, { opacity: 1, offset: .06 }, { opacity: 1, offset: .92 }, { opacity: 0 }], { duration: dur + 120, fill: 'forwards' }); setTimeout(function () { w.remove(); }, dur + 200);
}

// ---------- toques ----------
document.addEventListener('click', function (e) {
  var t = e.target; if (!t || !t.closest || (globo && globo.contains(t))) return;
  var d = t.closest('#paper .dz');
  if (d && !t.closest('.medrec')) { if (String(window.getSelection && window.getSelection()).length > 2) return; if (abre(d) !== false) { e.preventDefault(); e.stopPropagation(); } return; }
  if (abierta && !t.closest('.scpop,.ov')) { cierra(); if (t.closest('#paper')) { e.preventDefault(); e.stopPropagation(); } }
}, true);
window.addEventListener('keydown', function (e) { // un atajo abre otra cosa: el globito no se queda encima
  if (!abierta || /^(Control|Meta|Alt|Shift|AltGraph|Escape|Tab)$/.test(e.key) || (e.getModifierState && e.getModifierState('AltGraph'))) return; var t = e.target || {}, campo = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''), z = e.ctrlKey || e.metaKey;
  if (z && (campo && /^[acvxz]$/i.test(e.key) && !e.shiftKey || /^c$/i.test(e.key) && !e.shiftKey)) return;
  if (z || e.altKey || /^F\d+$/.test(e.key) || /^[\/?]$/.test(e.key) && (!campo || t.type === 'number')) cierra(true);
}, true);
document.addEventListener('keydown', function (e) {
  if (abierta && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return cierra(true); }
  if (abierta && e.key === 'Enter' && e.target && /^(INPUT|SELECT)$/.test(e.target.tagName) && globo.contains(e.target)) { if (e.ctrlKey || e.metaKey) { cierra(true); return; } /* Ctrl+Enter es copiar: cierra y deja pasar */ e.preventDefault(); e.stopPropagation(); return cierra(true); }
  var d = !abierta && (e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('dz') ? e.target : null; if (d) { e.preventDefault(); e.stopPropagation(); abre(d); }
}, true);
// lo que se copia seleccionando la hoja sale negro y parejo, igual que «Copiar informe»
document.addEventListener('copy', function () { if (!hoja) return; hoja.classList.add('dzcopia'); setTimeout(function () { hoja.classList.remove('dzcopia'); }, 0); });
document.addEventListener('endo:loadstate', function () { cierra(); }); document.addEventListener('endo:newreport', function () { cierra(); });
U.tinta = { items: items, pinta: pinta, pluma: pluma, recorre: function () { return recorre(); }, hebras: hebras, cierra: cierra };

/* ===== mesa.js — «Informe estacionado» (v1.2.80) =====
   Si se empieza otro examen con uno a medias, ese se achica y queda en una franja abajo, con lo que le falta. Un toque lo trae de
   vuelta tal como estaba, con el cursor en el dato que faltaba, y el que estaba en la mesa toma su lugar. Caben 4 y duran 24 h
   (core.js, estacionar). Si no hay nada a medias, la franja no existe. Las iniciales solo están en memoria, como el nombre. */
var U = window.EndoUI, E = U && U.est; if (!E) return;
var F = null, MOV = null;
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function hoja() { var s = document.querySelector('.sheet'), t = document.querySelector('.sheetcv'); if (!s || !s.offsetParent) { var ed = document.getElementById('ed'); s = ed && ed.offsetParent ? ed : null; t = null; if (!s) return null; } var r = s.getBoundingClientRect(), c = t && t.getBoundingClientRect(), a = Math.max(r.top, c ? c.top : 0), b = Math.min(r.bottom, c ? c.bottom : window.innerHeight); return b - a > 40 ? { left: r.left, width: r.width, top: a, height: b - a } : null; }
function iniciales(p) { var n = p && String(p.nombre || '').trim(); return n ? n.split(/\s+/).slice(0, 3).map(function (w) { return w.charAt(0).toUpperCase() + '.'; }).join('') : ''; }
function falta(x) { var L = x.fal || []; if (!L.length) return 'Listo para copiar'; var t = L[0].t.replace(/^.*?: (?=[A-ZÁÉÍÓÚ])/, ''); t = t.charAt(0).toLowerCase() + t.slice(1); return (/^(confirmar|\d)/.test(t) ? 'Falta ' : 'Falta: ') + t + (L.length > 1 ? ' y ' + (L.length - 1) + ' más' : ''); }
function hora(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function hace(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : 'a las ' + hora(t); }
function pinta() {
  var L = E.lista(); if (!F) { F = mk('div', 'mesa'); F.setAttribute('role', 'group'); F.setAttribute('aria-label', 'Informes estacionados'); document.body.appendChild(F); }
  document.body.classList.toggle('con-mesa', L.length > 0); F.classList.toggle('mu', L.length > 2); F.innerHTML = ''; if (!L.length) return; var nuevo = U.tutor && !U.tutor.visto('mesa');
  L.forEach(function (x) {
    var q = E.nombre(x), w = mk('div', 'mesaw'), b = mk('button', 'mesac'), m = mk('span', 'mesam ' + (x.s.exam || '')), t = mk('span', 'mesat'), ini = iniciales(x.p), n = 0, hz = ''; w.setAttribute('data-r', x.s._rid); Object.keys(x.s.sections).forEach(function (k) { ((x.s.sections[k] || {}).findings || []).forEach(function (f) { n++; var d = U.mapa && U.mapa.FIND[f.fid]; if (n === 1 && d) hz = String(d.label || '').replace(/\s*[(\/].*$/, ''); }); });
    b.type = 'button'; b.title = 'Volver a este informe: ' + q.exam + ' · ' + q.det; m.innerHTML = '<i></i><i></i><i></i><i></i>'; if (n) m.setAttribute('data-n', n);
    t.appendChild(mk('b', '', q.exam.replace('Endoscopia digestiva alta', 'EDA') + (ini ? ' · ' + ini : hz ? ' · ' + hz : ''))); t.appendChild(mk('small', '', falta(x))); t.appendChild(mk('em', '', hace(x.t))); b.appendChild(m); b.appendChild(t);
    b.onclick = function () { E.retoma(x.s._rid); };
    var d = mk('button', 'mesax', '✕'); d.type = 'button'; d.title = 'Descartar este informe'; d.setAttribute('aria-label', 'Descartar ' + q.exam + ' estacionado');
    d.onclick = function () { if (!d.dataset.sure) { d.dataset.sure = '1'; d.textContent = '¿Descartar?'; setTimeout(function () { if (d.isConnected) { delete d.dataset.sure; d.textContent = '✕'; } }, 3000); return; } E.descarta(x.s._rid); };
    w.appendChild(b); w.appendChild(d); F.appendChild(w);
  });
  if (nuevo && U.tuto) U.tuto(F, null, 'mesa', 1); // hasta que se mire una vez
}
function ficha(rid) { return F && [].filter.call(F.children, function (w) { return w.getAttribute('data-r') === rid; })[0]; }
var vuela = function (a, b, o) { if (U.boton) U.boton.vuela(a, b, o); };
// se achica y viaja en arco a su ficha; al volver, el camino inverso
document.addEventListener('endo:estaciona', function (e) { if (document.querySelector('#home:not(.out)')) return; MOV = { rid: e.detail.rid, r: hoja() }; });
document.addEventListener('endo:retoma', function (e) { var w = ficha(e.detail.rid), r = w && w.offsetParent !== null && w.getBoundingClientRect(); if (r && r.width) setTimeout(function () { vuela(hoja(), { left: r.left, top: r.top, width: r.width, height: r.height }, { vuelve: true, arco: 60 }); }, 0); });
document.addEventListener('endo:estacionados', function () {
  pinta(); var m = MOV; MOV = null; if (!m || !m.r) return; var w = ficha(m.rid), i = w && w.querySelector('.mesam'); if (!i || !i.getClientRects().length) return; w.classList.add('llegando');
  vuela(m.r, i.getBoundingClientRect(), { arco: 60, fin: function () { w.classList.remove('llegando'); w.classList.add('llego'); setTimeout(function () { w.classList.remove('llego'); }, 260); } }); setTimeout(function () { w.classList.remove('llegando'); }, 700);
});
setInterval(function () { if (F && F.querySelectorAll('.mesaw').length && !document.hidden) { var L = E.lista(); if (L.length !== F.querySelectorAll('.mesaw').length) return pinta(); L.forEach(function (x) { var w = ficha(x.s._rid), e = w && w.querySelector('em'); if (e) e.textContent = hace(x.t); }); } }, 30000);
function lado() { var e = document.getElementById('ed'), r = e && e.getBoundingClientRect(); if (r && r.width) { var z = document.documentElement.style; z.setProperty('--mesaL', Math.round(r.left + 4) + 'px'); z.setProperty('--mesaW', Math.round(r.width - 8) + 'px'); } }
window.addEventListener('resize', lado); document.addEventListener('endo:estacionados', lado); setTimeout(lado, 400);
U.mesa = { pinta: pinta }; pinta();

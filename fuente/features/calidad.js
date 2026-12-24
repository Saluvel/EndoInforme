/* ===== calidad.js — Panel de calidad por endoscopista =====
   Lee el registro anónimo de procedimientos (localStorage 'endoinforme.v1.registro', creado por core.js al copiar o
   imprimir un informe: regRecord) y muestra los indicadores de calidad de la colonoscopia con su meta
   ESGE 2017 / ASGE-ACG 2015, un semáforo y el n. No guarda nada nuevo del paciente (el registro no tiene nombre,
   RUT ni edad). Se abre desde la barra superior, Ajustes y la pantalla de inicio. API: window.EndoCalidad.open(). */
var KREG = 'endoinforme.v1.registro', KPREF = 'endoinforme.v1.calidad', KSET = 'endoinforme.v1.settings';
var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
var MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
var PER = [['3', 'Últimos 3 meses', '3 meses'], ['12', 'Últimos 12 meses', '12 meses'], ['all', 'Todo el registro', 'Todo']];
var ALL = '*';
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6" rx=".8"/><rect x="10.5" y="7" width="3" height="10" rx=".8"/><rect x="15.5" y="4" width="3" height="13" rx=".8"/></svg>';

function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function toast(m) { try { window.EndoUI.rapido.toast(m); } catch (e) { } }
function lsJSON(k, d) { try { var x = JSON.parse(localStorage.getItem(k) || 'null'); return x == null ? d : x; } catch (e) { return d; } }
function regList() { var a = lsJSON(KREG, []); return Array.isArray(a) ? a.filter(function (r) { return r && typeof r === 'object' && !Array.isArray(r) && r.rol !== 'obs'; }) : []; } // los exámenes solo observados (bitácora) no son indicadores propios
function pad2(n) { return ('0' + n).slice(-2); }
function iso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function num1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
function pctTxt(x, goal) { if (x == null) return '—'; var r = Math.round(x); return (goal != null && x < goal && r >= goal ? num1(Math.floor(x * 10) / 10) : String(r)) + ' %'; } // 89,7 % no se muestra como «90 %» si no cumple

// ---------- datos ----------
// El registro guarda la firma de texto ("Nombre · Especialidad"): el endoscopista es la parte antes del separador.
function endoName(r) { var s = String(r.endo || '').trim(); return s ? s.split(/\s+[·—–|]\s+|\s+-\s+|,\s+/)[0].trim() : ''; }
function endoKey(r) { return norm(endoName(r)) || '-'; }
function exs(r) {
  if (Array.isArray(r.ex) && r.ex.length) return r.ex;
  var t = norm(r.examen); return t.indexOf('eda') >= 0 && t.indexOf('colon') >= 0 ? ['eda', 'colono'] : t.indexOf('colon') >= 0 ? ['colono'] : t.indexOf('eda') >= 0 ? ['eda'] : [];
}
function isCol(r) { return exs(r).indexOf('colono') >= 0; }
function isEda(r) { return exs(r).indexOf('eda') >= 0; }
function n0(x) { var v = +x; return isNaN(v) ? 0 : v; }
function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function activeKey() {
  var p = null; try { p = window.EndoPerfil && window.EndoPerfil.active(); } catch (e) { }
  if (p && String(p.nombre || '').trim()) return { key: norm(p.nombre), name: String(p.nombre).trim() };
  var f = String((lsJSON(KSET, {}) || {}).firma || '').trim(); if (!f) return null;
  var n = endoName({ endo: f }); return n ? { key: norm(n), name: n } : null;
}
function cutoff(per) { if (per === 'all') return ''; var d = new Date(); d.setMonth(d.getMonth() - (+per)); return iso(d); }
function inPer(r, cut) { return !cut || String(r.fecha || '') >= cut; }
function endos(L) {
  var m = {}, order = [];
  L.forEach(function (r) { var k = endoKey(r); if (!m[k]) { m[k] = { key: k, name: endoName(r) || 'Sin endoscopista', n: 0 }; order.push(k); } m[k].n++; m[k].name = endoName(r) || m[k].name; });
  return order.map(function (k) { return m[k]; }).sort(function (a, b) { return b.n - a.n; });
}
// eventos adversos: texto "Sin eventos adversos" / "Desaturación transitoria, Perforación" (multi) / "a / b" (EDA + colono)
function evList(r) { return String(r.eventos || '').split(/\s*\/\s*|,\s*/).map(function (s) { return s.trim(); }).filter(Boolean); }
function evAdv(r) { return evList(r).filter(function (s) { return !/^sin eventos/i.test(s); }); }

function stats(L) {
  var C = L.filter(isCol), E = L.filter(isEda), S = { n: L.length, nC: C.length, nE: E.length };
  var cec = C.filter(function (r) { return r.cecal === 'Sí' || r.cecal === 'No'; });
  S.cecal = { num: cec.filter(function (r) { return r.cecal === 'Sí'; }).length, den: cec.length, excl: C.filter(function (r) { return r.cecal === 'n/a'; }).length };
  S.pdr = { num: C.filter(function (r) { return n0(r.nPol) > 0; }).length, den: C.length };
  // ADR con histología (v1.2.53): el resultado AP (patologia.js) o el panel «Histología pendiente» marcan r.adenoHist.
  // Colonoscopia sin pólipos = sin adenoma. Con pólipos y sin resultado: queda fuera (pendiente). Si no hay ninguna
  // histología registrada, se usa la sospecha endoscópica (NICE 2 / JNET 2A-3 / LST).
  var isH = function (r) { return r.adenoHist === 'Sí' || r.adenoHist === 'No'; };
  if (C.some(isH)) {
    var known = C.filter(function (r) { return isH(r) || n0(r.nPol) === 0; });
    S.adr = { num: known.filter(function (r) { return r.adenoHist === 'Sí'; }).length, den: known.length, hist: true, pend: C.length - known.length };
  } else { var withAd = C.filter(function (r) { return r.adeno === 'Sí' || r.adeno === 'No'; }); S.adr = { num: withAd.filter(function (r) { return r.adeno === 'Sí'; }).length, den: withAd.length, hist: false }; }
  var rt = C.filter(function (r) { return typeof r.retiro === 'number' && r.retiro > 0; }), rtD = rt.filter(function (r) { return !(n0(r.nRes) > 0); });
  var use = rtD.length ? rtD : rt;
  S.retiro = { med: median(use.map(function (r) { return r.retiro; })), den: use.length, ge6: use.filter(function (r) { return r.retiro >= 6; }).length, diag: !!rtD.length, all: rt.length };
  var bp = C.filter(function (r) { return r.bOk === 'Sí' || r.bOk === 'No'; });
  S.prep = { num: bp.filter(function (r) { return r.bOk === 'Sí'; }).length, den: bp.length, med: median(bp.map(function (r) { return n0(r.bTot); })) };
  var ev = L.filter(function (r) { return evList(r).length; }), types = {};
  ev.forEach(function (r) { evAdv(r).forEach(function (t) { types[t] = (types[t] || 0) + 1; }); });
  S.compl = { num: ev.filter(function (r) { return evAdv(r).length; }).length, den: ev.length, types: types, perf: ev.filter(function (r) { return evAdv(r).some(function (t) { return /perfora/i.test(t); }); }).length };
  return S;
}
function pct(o) { return o.den ? 100 * o.num / o.den : null; }
// semáforo: verde ≥ meta; ámbar a ≤ band puntos bajo la meta; rojo más abajo
function light(v, goal, band) { return v == null ? 'na' : v >= goal ? 'ok' : v >= goal - band ? 'warn' : 'bad'; }
var LIGHT_TXT = { ok: 'En meta', warn: 'Cerca de la meta', bad: 'Bajo la meta', na: 'Sin datos' };

// ---------- preferencias (solo comodidad de este navegador) ----------
var pref = (function () { var p = lsJSON(KPREF, {}); return { per: p && /^(3|12|all)$/.test(p.per) ? p.per : '12', tam: !!(p && p.tam) }; })();
function savePref() { try { localStorage.setItem(KPREF, JSON.stringify({ per: pref.per, tam: pref.tam })); } catch (e) { } }
// colonoscopia de tamizaje (v1.2.53): ADR y PDR se miden idealmente en tamizaje; el registro guarda los chips de indicación
function isTam(r) { return /tamizaje (de )?(ccr|c[aá]ncer colorrectal)|inmunoqu[ií]mico/i.test(String(r.indic || '')); }
function setHist(id, v) {
  var raw = lsJSON(KREG, null); if (!Array.isArray(raw)) return;
  raw.forEach(function (r) { if (r && r.id === id) { if (v) r.adenoHist = v; else delete r.adenoHist; } });
  try { localStorage.setItem(KREG, JSON.stringify(raw)); } catch (e) { }
}

// ---------- panel ----------
var cur = null;
function open() {
  if (cur) return;
  var L = regList(), act = activeKey(), E = endos(L);
  var sel = act ? act.key : ALL;
  if (!act && E.length === 1) sel = E[0].key;
  var prevFocus = document.activeElement;
  var ov = mk('div', 'calov'), box = mk('div', 'calbox');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Panel de calidad');
  ov.appendChild(box);
  var close = function () {
    if (!cur) return; cur = null;
    window.removeEventListener('keydown', key, true);
    document.documentElement.classList.remove('calprint');
    ov.classList.add('out'); setTimeout(function () { ov.remove(); }, 160);
    try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch (e) { }
  };
  var key = function (e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') { // foco atrapado dentro del panel
      var f = Array.prototype.filter.call(box.querySelectorAll('button,select,[tabindex="0"]'), function (x) { return !x.disabled && x.offsetParent !== null; });
      if (f.length) { var i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    }
    e.stopPropagation(); // que los atajos del editor y del inicio (1, 2, 3, Ctrl+K…) no actúen detrás del panel
    if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); printIt(); }
  };
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
  window.addEventListener('keydown', key, true);
  cur = { close: close };

  function draw(anim) {
    L = regList(); E = endos(L);
    var cut = cutoff(pref.per), Lp = L.filter(function (r) { return inPer(r, cut); });
    var mine = sel === ALL ? Lp : Lp.filter(function (r) { return endoKey(r) === sel; });
    if (pref.tam) mine = mine.filter(function (r) { return !isCol(r) || isTam(r); });
    var S = stats(mine), who = sel === ALL ? 'Todos los endoscopistas' : nameOf(sel);
    box.innerHTML = '';
    // encabezado
    var hd = mk('div', 'calhd', '<div class="calic">' + ICO.replace(/16/g, '22') + '</div><div class="calht"><h2>Panel de calidad</h2><p>Indicadores de colonoscopia · metas ESGE 2017 y ASGE-ACG 2015</p></div>');
    var x = mk('button', 'btn ghost calx', '✕'); x.type = 'button'; x.title = 'Cerrar (Esc)'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = close; hd.appendChild(x);
    box.appendChild(hd);
    // filtros
    var fb = mk('div', 'calfb');
    var sw = mk('label', 'calsel', '<span>Endoscopista</span>'), s = mk('select');
    s.setAttribute('aria-label', 'Endoscopista');
    var opts = [];
    if (act && !E.some(function (e) { return e.key === act.key; })) opts.push({ key: act.key, name: act.name, n: 0 });
    opts = opts.concat(E);
    opts.forEach(function (e) { var o = mk('option'); o.value = e.key; o.textContent = e.name + (act && e.key === act.key ? ' (tú)' : '') + ' · ' + e.n; s.appendChild(o); });
    var oa = mk('option'); oa.value = ALL; oa.textContent = 'Todos · ' + L.length; s.appendChild(oa);
    s.value = sel; if (s.value !== sel) { sel = ALL; s.value = ALL; }
    s.onchange = function () { sel = s.value; draw(true); };
    sw.appendChild(s); fb.appendChild(sw);
    var seg = mk('div', 'calseg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Período');
    PER.forEach(function (p) {
      var b = mk('button', pref.per === p[0] ? 'on' : '', esc(p[2])); b.type = 'button'; b.title = p[1]; b.setAttribute('aria-pressed', pref.per === p[0] ? 'true' : 'false');
      b.onclick = function () { pref.per = p[0]; savePref(); draw(true); }; seg.appendChild(b);
    });
    fb.appendChild(seg);
    var sg2 = mk('div', 'calseg'); sg2.setAttribute('role', 'group'); sg2.setAttribute('aria-label', 'Colonoscopias');
    [[false, 'Todas', 'Todas las colonoscopias'], [true, 'Tamizaje', 'Solo colonoscopias de tamizaje o test inmunoquímico (+): donde se mide la ADR']].forEach(function (o) {
      var b = mk('button', pref.tam === o[0] ? 'on' : '', esc(o[1])); b.type = 'button'; b.title = o[2]; b.setAttribute('aria-pressed', pref.tam === o[0] ? 'true' : 'false');
      b.onclick = function () { pref.tam = o[0]; savePref(); draw(true); }; sg2.appendChild(b);
    });
    fb.appendChild(sg2);
    var sp = mk('span', 'calsp'); fb.appendChild(sp);
    var bx = mk('button', 'btn sm', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>Exportar CSV');
    bx.type = 'button'; bx.title = 'Indicadores resumidos por endoscopista (período elegido)'; bx.disabled = !Lp.length; bx.onclick = function () { exportCSV(Lp); };
    var bp = mk('button', 'btn sm', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg>Imprimir');
    bp.type = 'button'; bp.disabled = !mine.length; bp.onclick = printIt;
    fb.appendChild(bx); fb.appendChild(bp);
    box.appendChild(fb);
    // encabezado de impresión
    box.appendChild(mk('div', 'calpr', '<b>Panel de calidad · ' + esc(who) + '</b><span>' + esc(perLabel(cut)) + ' · generado el ' + esc(fechaLarga(iso(new Date()))) + ' · EndoInforme</span>'));

    if (!L.length) { fb.remove(); box.appendChild(emptyState(true)); return; } // sin registro: filtros y botones vacíos no aportan
    if (!mine.length) { box.appendChild(emptyState(false, who)); return; }

    // resumen
    var met = 0, tot = 0;
    var kp = [
      kpiCecal(S), kpiAdr(S), kpiPdr(S), kpiRet(S), kpiPrep(S)
    ];
    kp.forEach(function (k) { if (k.lv !== 'na') { tot++; if (k.lv === 'ok') met++; } });
    var sum = mk('div', 'calsum');
    var ringP = tot ? met / tot : 0, R = 26, CIRC = 2 * Math.PI * R;
    sum.innerHTML = '<div class="calring ' + (tot ? (met === tot ? 'ok' : met >= tot / 2 ? 'warn' : 'bad') : 'na') + '"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="' + R + '" class="trk"/><circle cx="32" cy="32" r="' + R + '" class="val" style="stroke-dasharray:' + CIRC.toFixed(1) + ';stroke-dashoffset:' + (CIRC * (1 - ringP)).toFixed(1) + '"/></svg><b>' + met + '<small>/' + tot + '</small></b></div>' +
      '<div class="calsumt"><b>' + esc(who) + '</b><span>' + (tot ? met + ' de ' + tot + ' indicadores de colonoscopia en meta' : 'Aún sin indicadores de colonoscopia medibles') + '</span>' +
      '<small>' + esc(perLabel(cut)) + ' · ' + S.n + ' procedimiento' + (S.n === 1 ? '' : 's') + ' (' + S.nC + ' colonoscopia' + (S.nC === 1 ? '' : 's') + ' · ' + S.nE + ' EDA)</small></div>';
    box.appendChild(sum);
    // tarjetas
    var g = mk('div', 'calgrid');
    kp.forEach(function (k, i) { g.appendChild(card(k, i)); });
    g.appendChild(card(kpiCompl(S), 5));
    g.appendChild(card(kpiVol(S), 6));
    box.appendChild(g);
    // histología pendiente (v1.2.53): un clic por colonoscopia con pólipos convierte la ADR estimada en ADR real
    var pend = mine.filter(function (r) { return isCol(r) && n0(r.nPol) > 0 && r.adenoHist !== 'Sí' && r.adenoHist !== 'No'; }).slice(-30).reverse();
    if (pend.length) {
      var pc = mk('div', 'calcard calpend');
      pc.innerHTML = '<div class="calch"><b>Histología pendiente</b><span class="calleg">' + pend.length + ' colonoscopia' + (pend.length === 1 ? '' : 's') + ' con pólipos · marca el resultado de la biopsia y la ADR pasa a ser real</span></div>';
      pend.forEach(function (r) {
        var row = mk('div', 'calprow');
        row.appendChild(mk('span', 'calpd', esc(fechaLarga(r.fecha))));
        row.appendChild(mk('span', 'calph', esc((n0(r.nPol) ? r.nPol + ' pólipo' + (n0(r.nPol) === 1 ? '' : 's') : '') + (r.hallCol ? ' · ' + r.hallCol : ''))));
        [['Sí', 'Con adenoma'], ['No', 'Sin adenoma']].forEach(function (o) {
          var b = mk('button', 'btn sm' + (o[0] === 'Sí' ? '' : ' ghost'), esc(o[1])); b.type = 'button';
          b.title = o[0] === 'Sí' ? 'Adenoma convencional o adenocarcinoma en la biopsia' : 'Hiperplásico, serrado sésil u otro sin adenoma';
          b.onclick = function () { setHist(r.id, o[0]); toast('Histología registrada: ' + o[1].toLowerCase()); draw(false); };
          row.appendChild(b);
        });
        pc.appendChild(row);
      });
      box.appendChild(pc);
    }
    // gráfico mensual
    var ch = mk('div', 'calcard calchart');
    ch.innerHTML = '<div class="calch"><b>Exámenes por mes</b><span class="calleg"><i class="c"></i>Colonoscopia<i class="e"></i>EDA</span></div>';
    ch.appendChild(chart(sel === ALL ? L : L.filter(function (r) { return endoKey(r) === sel; }), cut));
    box.appendChild(ch);
    // notas
    box.appendChild(mk('div', 'calnote',
      '<p><b>Cómo se calcula.</b> Registro anónimo de este dispositivo (se suma un procedimiento al copiar o imprimir un informe; sin nombre, RUT ni edad). ' +
      'Intubación cecal: ciego alcanzado sobre colonoscopias con alcance registrado (se excluyen colon operado / muñón rectal). ' +
      'Retiro: mediana en colonoscopias sin resección (ESGE: ≥ 6 min en ≥ 90 % de los exámenes). ' +
      'Preparación adecuada: Boston total ≥ 6 con cada segmento ≥ 2. ' +
      'PDR: colonoscopias con ≥ 1 pólipo registrado. ADR estimada: adenoma sospechado por diagnóstico óptico (NICE 2, JNET 2A-3 o LST) mientras la histología no se registre. ' +
      'ADR con histología: resultado de biopsia ingresado en «Resultado AP» o marcado en «Histología pendiente» (colonoscopia sin pólipos = sin adenoma). Idealmente ADR y PDR se miden en colonoscopias de tamizaje en ≥ 50 años: usa el filtro «Tamizaje» (el registro no guarda la edad).</p>' +
      '<p class="calref">Referencias: Kaminski MF et al. Performance measures for lower gastrointestinal endoscopy: ESGE Quality Improvement Initiative. Endoscopy 2017;49:378-97. · Rex DK et al. Quality indicators for colonoscopy (ASGE/ACG). Gastrointest Endosc 2015;81:31-53.</p>'));
    if (anim) countUp(box);
  }
  function nameOf(k) { if (act && act.key === k) return act.name; var e = E.filter(function (x) { return x.key === k; })[0]; return e ? e.name : 'Endoscopista'; }
  function perLabel(cut) { return cut ? PER.filter(function (p) { return p[0] === pref.per; })[0][1] + ' (desde ' + fechaLarga(cut) + ')' : 'Todo el registro'; }
  function emptyState(none, who) {
    var e = mk('div', 'calempty');
    e.innerHTML = '<svg viewBox="0 0 120 84" aria-hidden="true"><rect x="8" y="60" width="104" height="3" rx="1.5" class="b"/><rect x="20" y="40" width="14" height="20" rx="3" class="s"/><rect x="42" y="28" width="14" height="32" rx="3" class="s"/><rect x="64" y="46" width="14" height="14" rx="3" class="s"/><rect x="86" y="18" width="14" height="42" rx="3" class="a"/><circle cx="93" cy="10" r="4" class="a"/></svg>' +
      (none ? '<h3>Tu panel se llena solo</h3><p>Aún no hay procedimientos registrados. Cada informe que <b>copias</b> o <b>imprimes</b> se suma aquí de forma anónima (sin nombre ni RUT) y verás tu intubación cecal, PDR, tiempo de retiro y preparación frente a las metas internacionales.</p>'
        : '<h3>Sin procedimientos en este período</h3><p>No hay registros de <b>' + esc(who) + '</b> en ' + esc(PER.filter(function (p) { return p[0] === pref.per; })[0][1].toLowerCase()) + '.</p>');
    var row = mk('div', 'calerow');
    if (!none) {
      if (sel !== ALL) { var b1 = mk('button', 'btn', 'Ver todos los endoscopistas'); b1.type = 'button'; b1.onclick = function () { sel = ALL; draw(true); }; row.appendChild(b1); }
      if (pref.per !== 'all') { var b2 = mk('button', 'btn', 'Ver todo el registro'); b2.type = 'button'; b2.onclick = function () { pref.per = 'all'; savePref(); draw(true); }; row.appendChild(b2); }
    }
    var b3 = mk('button', 'btn primary', none ? 'Entendido' : 'Cerrar'); b3.type = 'button'; b3.onclick = close; row.appendChild(b3);
    e.appendChild(row);
    return e;
  }
  function printIt() {
    Array.prototype.forEach.call(box.querySelectorAll('.calv[data-num]'), function (el) { el.textContent = el.getAttribute('data-v'); el.removeAttribute('data-num'); }); // sin conteo a medias en el papel
    var h = document.documentElement; h.classList.add('calprint');
    var done = function () { h.classList.remove('calprint'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { try { window.print(); } catch (e) { } setTimeout(done, 1500); }, 30);
  }
  document.body.appendChild(ov);
  draw(true);
  setTimeout(function () { var f = box.querySelector('select') || box.querySelector('.calempty .primary') || box.querySelector('button'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { } }, 40);
}

function fechaLarga(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' de ' + MESL[+m[2] - 1] + ' de ' + m[1] : s; }

// ---------- indicadores ----------
function frac(o, unit) { return o.den ? o.num + ' de ' + o.den + ' ' + unit : 'sin datos'; }
function kpiCecal(S) {
  var v = pct(S.cecal), lv = light(v, 90, 5);
  return { id: 'cecal', t: 'Intubación cecal', v: v, txt: pctTxt(v, 90), lv: lv, scale: 100, goal: 90, ideal: 95,
    goalTxt: 'Meta ≥ 90 % · ideal ≥ 95 %', n: frac(S.cecal, 'colonoscopias') + (S.cecal.excl ? ' · ' + S.cecal.excl + ' excluida' + (S.cecal.excl === 1 ? '' : 's') + ' (colon operado)' : ''),
    tag: v != null && v >= 95 ? 'Ideal' : null, src: 'ESGE 2017 · ASGE-ACG 2015' };
}
function kpiAdr(S) {
  var v = pct(S.adr), hist = S.adr.hist;
  return { id: 'adr', t: hist ? 'ADR' : 'ADR estimada', sub: hist ? 'Tasa de detección de adenomas (histología)' : 'Sospecha endoscópica · histología pendiente', v: v, txt: pctTxt(v, 25), lv: hist && S.adr.pend ? 'na' : light(v, 25, 5), lvTxt: hist && S.adr.pend ? 'Parcial: falta histología' : '', scale: 50, goal: 25,
    goalTxt: 'Meta ≥ 25 %', n: frac(S.adr, 'colonoscopias') + (hist && S.adr.pend ? ' · ' + S.adr.pend + ' con histología pendiente' : ''), src: 'ESGE 2017 · ASGE-ACG 2015', est: !hist };
}
function kpiPdr(S) {
  var v = pct(S.pdr);
  return { id: 'pdr', t: 'PDR', sub: 'Detección de pólipos · proxy de ADR mientras la histología está pendiente', v: v, txt: pctTxt(v, 40), lv: light(v, 40, 5), scale: 80, goal: 40,
    goalTxt: 'Referencia ≥ 40 % (≈ ADR 25 %)', n: frac(S.pdr, 'colonoscopias'), src: 'Proxy de ADR (sin meta formal ESGE)' };
}
function kpiRet(S) {
  var R = S.retiro, v = R.med;
  return { id: 'retiro', t: 'Tiempo de retiro', sub: 'Mediana' + (R.den ? (R.diag ? ' · colonoscopias sin resección' : ' · todas (todas con resección)') : ''), v: v, txt: v == null ? '—' : num1(v) + ' min', lv: v == null ? 'na' : v < 6 ? light(v, 6, 1) : (R.den && R.ge6 / R.den >= 0.9 ? 'ok' : 'warn'), scale: 12, goal: 6, unit: 'min',
    goalTxt: 'Meta ≥ 6 min', n: R.den ? R.den + ' colonoscopia' + (R.den === 1 ? '' : 's') + ' · ' + Math.round(100 * R.ge6 / R.den) + ' % con ≥ 6 min' : 'sin datos', src: 'ESGE 2017 · ASGE-ACG 2015' };
}
function kpiPrep(S) {
  var v = pct(S.prep);
  return { id: 'prep', t: 'Preparación adecuada', sub: 'Boston ≥ 6 y cada segmento ≥ 2', v: v, txt: pctTxt(v, 90), lv: light(v, 90, 5), scale: 100, goal: 90,
    goalTxt: 'Meta ≥ 90 %', n: frac(S.prep, 'colonoscopias') + (S.prep.med != null ? ' · Boston mediano ' + String(S.prep.med).replace('.', ',') : ''), src: 'ESGE 2017 · ASGE-ACG 2015' };
}
function kpiCompl(S) {
  var C = S.compl, v = pct(C), ty = Object.keys(C.types).sort(function (a, b) { return C.types[b] - C.types[a]; });
  return { id: 'compl', t: 'Eventos adversos', sub: 'Inmediatos, registrados en el informe', v: v, txt: v == null ? '—' : (v > 0 && v < 1 ? '<1' : Math.round(v)) + ' %', lv: v == null ? 'na' : 'info', info: true,
    goalTxt: 'Perforación: meta < 1/1000 (diagnóstica)',
    n: C.den ? C.num + ' de ' + C.den + ' procedimientos' + (ty.length ? ' · ' + ty.map(function (t) { return t.toLowerCase() + ' ' + C.types[t]; }).join(', ') : '') : 'sin datos', src: 'EDA y colonoscopia' };
}
function kpiVol(S) {
  return { id: 'vol', t: 'Volumen', sub: 'Procedimientos del período', v: S.n, txt: String(S.n), lv: 'info', info: true, vol: true,
    goalTxt: S.nC + ' colonoscopia' + (S.nC === 1 ? '' : 's') + ' · ' + S.nE + ' EDA', n: 'Un examen combinado cuenta en EDA y en colonoscopia', src: '' };
}
function nb(t) { return String(t).replace(/(\d) (%|min\b)/g, '$1\u00a0$2').replace(/([≥<]) (\d)/g, '$1\u00a0$2'); } // «90 %», «≥ 6 min» sin cortar
function card(k, i) {
  k.goalTxt = nb(k.goalTxt); k.n = nb(k.n);
  var c = mk('div', 'calcard kpi lv-' + k.lv); c.style.setProperty('--i', i); c.setAttribute('data-kpi', k.id);
  var bar = '';
  if (!k.info && k.lv !== 'na') {
    var w = Math.max(0, Math.min(100, 100 * k.v / k.scale)), gpos = Math.min(100, 100 * k.goal / k.scale);
    bar = '<div class="calbar" aria-hidden="true"><i style="--w:' + w.toFixed(1) + '%"></i><em style="left:' + gpos.toFixed(1) + '%" title="Meta"></em>' + (k.ideal ? '<em class="id" style="left:' + (100 * k.ideal / k.scale).toFixed(1) + '%" title="Ideal"></em>' : '') + '</div>';
  }
  var pill = k.info ? '' : '<span class="calpill">' + (k.lvTxt || LIGHT_TXT[k.lv]) + '</span>';
  c.innerHTML = '<div class="calk"><span class="caldot"></span><b>' + esc(k.t) + '</b>' + (k.tag ? '<span class="caltag">' + esc(k.tag) + '</span>' : '') + pill + '</div>' +
    (k.sub ? '<div class="calsub">' + esc(k.sub) + '</div>' : '') +
    '<div class="calv' + (k.lv === 'na' ? ' na' : '') + '" data-v="' + esc(k.txt) + '"' + (k.v != null ? ' data-num="' + k.v + '"' : '') + '>' + (k.lv === 'na' ? 'sin datos' : esc(k.txt)) + '</div>' +
    bar + '<div class="calgoal">' + esc(k.goalTxt) + '</div><div class="caln">' + (k.vol ? '' : 'n: ') + esc(k.n) + '</div>' + (k.src ? '<div class="calsrc">' + esc(k.src) + '</div>' : '');
  return c;
}
function countUp(root) {
  var red = false; try { red = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  if (red) return;
  Array.prototype.forEach.call(root.querySelectorAll('.calv[data-num]'), function (el) {
    var fin = el.getAttribute('data-v'), to = +el.getAttribute('data-num'); if (!isFinite(to) || to <= 0) return;
    var m = /^([<]?)([\d,]+)(.*)$/.exec(fin); if (!m || m[1]) return;
    var dec = m[2].indexOf(',') >= 0, t0 = null, D = 650;
    var step = function (t) {
      if (!el.isConnected || !el.hasAttribute('data-num')) return; if (t0 == null) t0 = t;
      var p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3), x = to * e;
      el.textContent = p >= 1 ? fin : (dec ? num1(x) : String(Math.round(x))) + m[3];
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- gráfico mensual (SVG inline) ----------
function chart(L, cut) {
  var now = new Date(), last = now.getFullYear() * 12 + now.getMonth(), first = last - 11;
  if (!cut) { var mn = last; L.forEach(function (r) { var m = /^(\d{4})-(\d{2})/.exec(r.fecha || ''); if (m) mn = Math.min(mn, +m[1] * 12 + (+m[2] - 1)); }); first = Math.max(last - 23, Math.min(first, mn)); }
  var cm = cut ? (+cut.slice(0, 4)) * 12 + (+cut.slice(5, 7) - 1) : -1;
  var M = [];
  for (var k = first; k <= last; k++) M.push({ k: k, c: 0, e: 0 });
  L.forEach(function (r) { var m = /^(\d{4})-(\d{2})/.exec(r.fecha || ''); if (!m) return; var b = M[+m[1] * 12 + (+m[2] - 1) - first]; if (!b) return; if (isCol(r)) b.c++; if (isEda(r)) b.e++; });
  var mx = Math.max(1, Math.max.apply(null, M.map(function (b) { return b.c + b.e; })));
  var nice = mx <= 4 ? Math.ceil(mx / 2) * 2 : Math.ceil(mx / 4) * 4;
  var W = 640, H = 190, P = { l: 26, r: 6, t: 16, b: 26 }, iw = W - P.l - P.r, ih = H - P.t - P.b, bw = iw / M.length, gw = Math.min(28, bw * 0.62);
  var s = '<svg class="calsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Exámenes por mes">';
  [0, 0.5, 1].forEach(function (f) { var y = P.t + ih * (1 - f); s += '<line class="gl" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text class="ax" x="' + (P.l - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + Math.round(nice * f) + '</text>'; });
  M.forEach(function (b, i) {
    var x = P.l + bw * i + (bw - gw) / 2, hc = ih * b.c / nice, he = ih * b.e / nice, y0 = P.t + ih, out = b.k < cm;
    var mo = b.k % 12, yr = Math.floor(b.k / 12), lab = MES[mo];
    s += '<g class="mb' + (out ? ' out' : '') + '" style="--i:' + i + '"><title>' + MESL[mo] + ' ' + yr + ': ' + b.c + ' colonoscopia' + (b.c === 1 ? '' : 's') + ', ' + b.e + ' EDA</title>';
    if (b.c) s += '<rect class="c" x="' + x.toFixed(1) + '" y="' + (y0 - hc).toFixed(1) + '" width="' + gw.toFixed(1) + '" height="' + hc.toFixed(1) + '" rx="3"/>';
    if (b.e) s += '<rect class="e" x="' + x.toFixed(1) + '" y="' + (y0 - hc - he - (b.c ? 1.5 : 0)).toFixed(1) + '" width="' + gw.toFixed(1) + '" height="' + he.toFixed(1) + '" rx="3"/>';
    if (b.c + b.e) s += '<text class="vl" x="' + (x + gw / 2).toFixed(1) + '" y="' + (y0 - hc - he - 5).toFixed(1) + '" text-anchor="middle">' + (b.c + b.e) + '</text>';
    if (M.length <= 12 || i % 2 === (M.length - 1) % 2) s += '<text class="ax" x="' + (x + gw / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">' + lab + (mo === 0 || i === 0 ? ' ' + String(yr).slice(2) : '') + '</text>';
    s += '</g>';
  });
  s += '</svg>';
  var w = mk('div', 'calsvgw', s);
  return w;
}

// ---------- CSV por endoscopista ----------
function exportCSV(Lp) {
  var cut = cutoff(pref.per), per = PER.filter(function (p) { return p[0] === pref.per; })[0][1];
  var E = endos(Lp), groups = E.map(function (e) { return { name: e.name, L: Lp.filter(function (r) { return endoKey(r) === e.key; }) }; });
  if (E.length > 1) groups.push({ name: 'Todos', L: Lp });
  var head = ['Endoscopista', 'Período', 'Desde', 'Hasta', 'Procedimientos', 'EDA', 'Colonoscopias',
    'Intubación cecal (%)', 'Intubación cecal (n/N)', 'ADR estimada (%)', 'ADR (n/N)', 'ADR basada en', 'PDR (%)', 'PDR (n/N)',
    'Retiro mediano (min)', 'Retiro ≥ 6 min (%)', 'Retiro (N)', 'Preparación adecuada (%)', 'Preparación (n/N)', 'Eventos adversos (%)', 'Eventos adversos (n/N)'];
  var p1 = function (o) { var v = pct(o); return v == null ? '' : num1(v); }, nn = function (o) { return o.den ? o.num + '/' + o.den : ''; };
  var rows = groups.map(function (g) {
    var S = stats(g.L), R = S.retiro;
    return [g.name, per, cut || (g.L.map(function (r) { return r.fecha || ''; }).filter(Boolean).sort()[0] || ''), iso(new Date()), S.n, S.nE, S.nC,
      p1(S.cecal), nn(S.cecal), p1(S.adr), nn(S.adr), S.adr.hist ? 'Histología' : 'Sospecha endoscópica (NICE 2 / JNET 2A-3 / LST)', p1(S.pdr), nn(S.pdr),
      R.med == null ? '' : num1(R.med), R.den ? num1(100 * R.ge6 / R.den) : '', R.den || '', p1(S.prep), nn(S.prep), p1(S.compl), nn(S.compl)];
  });
  var csv = function (sep) {
    var cell = function (x) { var t = x == null ? '' : String(x); return /[";\n\r\t]/.test(t) || t.indexOf(sep) >= 0 ? '"' + t.replace(/"/g, '""') + '"' : t; };
    return [head].concat(rows).map(function (r) { return r.map(cell).join(sep); }).join('\r\n');
  };
  if (window.ENDO_ARTIFACT) { try { navigator.clipboard.writeText(csv('\t')).then(function () { toast('Indicadores copiados: pégalos en Excel'); }, function () { toast('No se pudo copiar'); }); } catch (e) { toast('No se pudo copiar'); } return; }
  var name = 'calidad-endoinforme-' + iso(new Date()) + '.csv';
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv(';')], { type: 'text/csv;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  toast('Exportado: ' + name);
}

// ---------- puntos de entrada: Ajustes e inicio ----------
function settingsSec() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.calset')) return;
    var n = regList().length;
    var s = mk('div', 'calset', '<span class="calsi">' + ICO.replace(/16/g, '20') + '</span><span class="calst"><b>Panel de calidad</b><small>' + (n ? n + ' procedimiento' + (n === 1 ? '' : 's') + ' · intubación cecal, ADR/PDR, retiro y preparación vs. metas ESGE / ASGE' : 'Indicadores de colonoscopia frente a las metas ESGE / ASGE') + '</small></span>');
    var b = mk('button', 'btn sm primary', 'Abrir panel'); b.type = 'button';
    b.onclick = function () { var o = m.closest('.ov'); if (o) o.remove(); open(); };
    s.appendChild(b);
    var reg = m.querySelector('.regp');
    if (reg) m.insertBefore(s, reg); else { var rows = m.querySelectorAll(':scope > .row'), row = rows[rows.length - 1]; if (row) m.insertBefore(s, row); else m.appendChild(s); }
  });
}
function homeBtn() {
  var hin = document.querySelector('#home .hin'); if (!hin || hin.getAttribute('data-cal')) return;
  hin.setAttribute('data-cal', '1');
  var n = regList().length; if (!n) return;
  var b = mk('button', 'calhome', ICO + '<span>Panel de calidad</span><small>' + n + ' procedimiento' + (n === 1 ? '' : 's') + '</small>'); b.type = 'button'; b.onclick = open;
  var foot = hin.querySelector('.hfoot'); hin.insertBefore(b, foot || null);
}
// v1.2.22: sin botón en la barra superior (sigue en Ajustes y en el inicio)
function inject() { var old = document.querySelector('.top .tb .calbtn'); if (old) old.remove(); settingsSec(); homeBtn(); }
try { new MutationObserver(inject).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
inject();
// Privacidad (v1.2.47): el registro ya no guarda la indicación en texto libre (solo los chips y «Otra»).
// Los registros viejos con texto libre se limpian al abrir: se conservan los chips reconocidos y el resto queda como «Otra».
function indicLabels() {
  var L = [], S = (window.EndoUI && window.EndoUI.mapa && window.EndoUI.mapa.SEC) || {};
  [['eda_datos', 'indicacion'], ['col_datos', 'indic']].forEach(function (q) {
    var f = ((S[q[0]] || {}).fields || []).filter(function (x) { return x.id === q[1]; })[0];
    ((f && f.options) || []).forEach(function (o) { var t = typeof o === 'object' ? (o.label || o.v) : o; if (t && L.indexOf(String(t)) < 0) L.push(String(t)); });
  });
  return L;
}
function cleanIndic(s, labs) { // los chips se guardan separados por ", " y los grupos por "; " (ninguna etiqueta lleva coma)
  s = String(s || ''); if (!s.trim()) return s;
  var keep = [], otra = false;
  s.split(/\s*[;,]\s*/).forEach(function (t) { t = t.trim(); if (!t) return; if (labs.indexOf(t) >= 0) { if (keep.indexOf(t) < 0) keep.push(t); } else otra = true; });
  return keep.join(', ') + (otra ? (keep.length ? '; ' : '') + 'Otra' : '');
}
function purge() {
  var labs = indicLabels(); if (!labs.length) return 0;
  var raw = lsJSON(KREG, null); if (!Array.isArray(raw)) return 0;
  var n = 0;
  raw.forEach(function (r) { if (!r || typeof r !== 'object' || typeof r.indic !== 'string') return; var c = cleanIndic(r.indic, labs); if (c !== r.indic) { r.indic = c; n++; } });
  if (n) try { localStorage.setItem(KREG, JSON.stringify(raw)); } catch (e) { }
  return n;
}
try { purge(); } catch (e) { }
window.EndoCalidad = { purge: purge, open: open, close: function () { if (cur) cur.close(); }, stats: function (endo, per) {
  var cut = cutoff(per || 'all'); return stats(regList().filter(function (r) { return inPer(r, cut) && (!endo || endo === ALL || endoKey(r) === norm(endo)); }));
} };

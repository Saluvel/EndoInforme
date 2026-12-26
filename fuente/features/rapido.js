// "Rápido": varios comandos en una línea (Ctrl+K con ";"), "Tus combos" en el inicio y dictado por voz en el buscador.
// Solo guarda ids de hallazgos/plantillas, valores de opciones cerradas y conteos (nunca datos del paciente).
'use strict';
var UI = window.EndoUI, RP = UI && UI.rapido, RG = window.EndoApp && EndoApp._R;
if (!UI || !RP || !RG) return;
var LS_COMBO = 'endoinforme.v1.combos';
function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
function mk(tag, a, kids) {
  var e = document.createElement(tag);
  Object.keys(a || {}).forEach(function (k) { var v = a[k]; if (v == null) return; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
function lsGet(k, d) { try { var x = JSON.parse(localStorage.getItem(k)); return x == null ? d : x; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
function FIND(id) { return RG.findings.filter(function (f) { return f.id === id; })[0]; }
function SECD(id) { return RG.sections.filter(function (s) { return s.id === id; })[0]; }
function sydKey() { try { return String(UI.hoja.settings().sydney || '2'); } catch (e) { return '2'; } }
function examsOf(ex) { return ex === 'ambos' ? ['eda', 'colono'] : [ex]; }
function shortLab(s) { return String(s || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim(); }

// ============ 1) Una sola línea de comandos ============
var PRE_W = { o: 1, y: 1, e: 1, de: 1, del: 1, la: 1, el: 1, en: 1, con: 1, por: 1, '/': 1 };
function isFind(q, exam) {
  var w = examsOf(exam);
  return RG.findings.some(function (f) { return norm(shortLab(f.label)).indexOf(q) === 0 && (f.where || []).some(function (id) { var s = SECD(id); return s && w.indexOf(s.exam) >= 0; }); });
}
function presetMatch(cmd, exam) {
  var q = norm(cmd).replace(/^plantilla\s+/, ''); if (q.length < 4) return null;
  var forced = /^plantilla\s+/.test(norm(cmd));
  var own = (RP.templates() || []).filter(function (t) { return t.exam === exam && !t.base; }).map(function (t) { return { id: 'tpl:' + t.id, label: t.name, state: t.state, exam: t.exam }; });
  var fab = RG.presets.filter(function (p) { return p.exam === exam; });
  return own.concat(fab).filter(function (p) {
    var main = norm(shortLab(p.label));
    // sin la palabra «plantilla», lo que también nombra un hallazgo («candidiasis») es el hallazgo
    return (main.indexOf(q) === 0 && (forced || !isFind(q, exam))) || (forced && norm(p.label).indexOf(q) >= 0);
  })[0] || null;
}
function presetState(p) { var st = JSON.parse(JSON.stringify(p.state || {})); st.exam = p.exam; st._fab = 1; return st; }
var BOST = { '0': 1, '1': 1, '2': 1, '3': 1 };
function parseCmd(P, raw, i, n, exam) {
  var c = raw.trim(), q = norm(c);
  if (!q) return null;
  if (i === n - 1 && /^(copiar|copia|copy)( informe)?$/.test(q)) return { kind: 'copy', ok: true, label: 'Copiar informe', text: 'Copia el informe completo al terminar' };
  if (i === 0) { var pm = presetMatch(c, exam); if (pm) return { kind: 'preset', ok: true, p: pm, label: 'Plantilla: ' + pm.label, text: 'Parte desde la plantilla (va primero)' }; }
  var sy = q.match(/^(?:biopsias? )?sydney(?: (\d))?(?: frascos?)?$/);
  if (sy && examsOf(exam).indexOf('eda') >= 0) {
    var k = sy[1] && RP.SYDNEY[sy[1]] ? sy[1] : sydKey(); if (!RP.SYDNEY[k]) k = '2';
    var o = RP.SYDNEY[k];
    return { kind: 'sydney', ok: true, k: k, label: 'Biopsias Sydney (' + o.label + ')', text: o.fr.map(function (x) { return x[0] + ': ' + x[1]; }).join(' · ') };
  }
  var bo = q.match(/^boston\s+(\d)\s*[- ,]?\s*(\d)\s*[- ,]?\s*(\d)$/);
  if (bo && examsOf(exam).indexOf('colono') >= 0) {
    if (!BOST[bo[1]] || !BOST[bo[2]] || !BOST[bo[3]]) return { kind: 'bad', ok: false, raw: c, label: c, text: 'Boston: cada segmento va de 0 a 3' };
    var tot = +bo[1] + +bo[2] + +bo[3];
    return { kind: 'boston', ok: true, v: [bo[1], bo[2], bo[3]], label: 'Boston ' + bo[1] + '-' + bo[2] + '-' + bo[3] + ' (total ' + tot + ')', text: 'Colon derecho ' + bo[1] + ' · transverso ' + bo[2] + ' · izquierdo ' + bo[3] };
  }
  var r = P.resolve(c)[0];
  if (!r) return { kind: 'bad', ok: false, raw: c, label: c, text: 'No entendido' };
  if (r.it.act) return { kind: 'act', ok: true, r: r, label: r.label, text: r.it.w || 'Acción' };
  return { kind: 'find', ok: true, r: r, label: r.label, vals: r.pv && r.pv.desc.length ? r.pv.desc.join(' · ') : '', sec: r.it.s.title, ex: r.it.ex, text: r.text };
}
function splitCmds(v) { return String(v || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
function parseAll(P, v) {
  var parts = splitCmds(v), exam = UI.state().exam;
  return parts.map(function (c, i) { return parseCmd(P, c, i, parts.length, exam); }).filter(Boolean);
}
function applyAll(P, cmds) {
  var ok = cmds.filter(function (c) { return c.ok; }), doCopy = ok.some(function (c) { return c.kind === 'copy'; });
  if (!ok.length) { RP.toast('Ningún comando reconocido'); return; }
  P.close();
  var n = 0;
  RP.undoGroup(function () {
    ok.forEach(function (c) {
      try {
        if (c.kind === 'preset') { if (RP.resetPatient) RP.resetPatient(); UI.loadState(presetState(c.p), c.p.label); n++; }
        else if (c.kind === 'sydney') { RP.addSydney(c.k); n++; }
        else if (c.kind === 'boston') { var ss = UI.state().sections.col_datos; if (ss) { ss.v.bost_d = c.v[0]; ss.v.bost_t = c.v[1]; ss.v.bost_i = c.v[2]; n++; } }
        else if (c.kind === 'find' || c.kind === 'act') { P.apply(c.r); n++; }
      } catch (e) { console.error('rapido', e); }
    });
    RP.renderAll();
  });
  var bad = cmds.length - ok.length;
  RP.toast('✓ ' + (n - (doCopy ? 0 : 0)) + (n === 1 ? ' comando aplicado' : ' comandos aplicados') + (bad ? ' · ' + bad + ' no entendido' + (bad > 1 ? 's' : '') : '') + ' · Ctrl+Z deshace todo');
  if (doCopy) setTimeout(function () { RP.copy(); }, 60);
}
function renderMulti(P, cmds) {
  var L = P.list; L.innerHTML = '';
  L.appendChild(mk('div', { class: 'g', role: 'presentation', text: 'Se aplicará en orden (' + cmds.filter(function (c) { return c.ok; }).length + ' de ' + cmds.length + ') · Enter para aplicar todo' }));
  cmds.forEach(function (c, i) {
    var ic = mk('span', { class: 'rp-n' + (c.ok ? '' : ' bad'), text: c.ok ? String(i + 1) : '✗', 'aria-hidden': 'true' });
    var top = mk('div', { class: 'rp-t' }, [c.ok ? c.label : '"' + c.label + '"', c.vals ? mk('span', { class: 'vals', text: '→ ' + c.vals }) : null]);
    var row = mk('div', { class: 'it rp-it' + (c.ok ? '' : ' rp-bad'), role: 'option', 'aria-selected': 'false', title: c.text || '' }, [ic,
      mk('div', { style: 'flex:1;min-width:0' }, [top, c.text ? mk('div', { class: 'pv1 rp-pv', text: c.ok ? c.text : 'No entendido: revisa este comando o agrégalo por separado' }) : null]),
      mk('span', { class: 'w', text: c.kind === 'find' ? c.sec : c.kind === 'act' ? c.text : c.kind === 'bad' ? '' : { preset: 'Plantilla', sydney: 'Frascos', boston: 'Preparación', copy: 'Al final' }[c.kind] })]);
    L.appendChild(row);
  });
}
var tipCSS = 'rp-tip';
document.addEventListener('endo:palette', function (ev) {
  var P = ev.detail; if (!P || !P.inp) return;
  var inp = P.inp, orig = inp.oninput, multi = null;
  if (P.ft && !P.ft.querySelector('.' + tipCSS)) P.ft.insertBefore(mk('span', { class: tipCSS, html: 'Tip: separa con <span class="kbd">;</span> para agregar varios' }), P.info);
  var upd = function () {
    if (inp.value.indexOf(';') >= 0) { multi = parseAll(P, inp.value); renderMulti(P, multi); inp.removeAttribute('aria-activedescendant'); }
    else { multi = null; if (orig) orig.call(inp); }
  };
  inp.oninput = upd;
  var ov = inp.closest('.ov');
  var onKey = function (e) {
    if (!document.body.contains(inp)) { window.removeEventListener('keydown', onKey, true); return; }
    if ((e.ctrlKey || (e.metaKey && !/Mac/i.test(navigator.platform || ''))) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm' && mic) { e.preventDefault(); e.stopPropagation(); mic.click(); return; } // en Mac, Cmd+M es Minimizar: solo Ctrl+M
    if (inp.value.indexOf(';') < 0) return;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); stopRec(); applyAll(P, parseAll(P, inp.value)); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); }
  };
  window.addEventListener('keydown', onKey, true);
  // ============ 3) Dictado por voz ============
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = null, rec = null, base = '';
  function stopRec() { if (rec) { try { rec.stop(); } catch (e) { } } }
  if (SR) {
    mic = mk('button', { type: 'button', class: 'rp-mic', title: 'Dictar (Ctrl+M). Di "punto y coma" o "y luego" para separar', 'aria-label': 'Dictar por voz', 'aria-pressed': 'false',
      html: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>' });
    inp.parentNode.appendChild(mic);
    var spoken = function (t) {
      return String(t || '').replace(/\s*\b(punto y coma|y luego)\b\s*/gi, '; ').replace(/\s*;\s*/g, '; ').replace(/\s+/g, ' ').replace(/^;\s*/, '');
    };
    var start = function (lang) {
      try { rec = new SR(); } catch (e) { RP.toast('Dictado no disponible en este navegador'); return; }
      rec.lang = lang; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
      base = inp.value ? inp.value.replace(/\s*$/, ' ') : '';
      var retried = false;
      rec.onresult = function (e) {
        var fin = '', tmp = '';
        for (var i = 0; i < e.results.length; i++) { var r = e.results[i], t = r[0] && r[0].transcript || ''; if (r.isFinal) fin += t + ' '; else tmp += t; }
        inp.value = (base + spoken(fin + tmp)).replace(/\s+/g, ' ').replace(/^\s+/, '');
        upd();
      };
      rec.onerror = function (e) {
        var er = e && e.error;
        if (er === 'language-not-supported' && lang !== 'es-ES' && !retried) { retried = true; rec.onend = null; setOff(); start('es-ES'); return; }
        if (er === 'network') RP.toast('Dictado no disponible sin internet en este navegador', 5000);
        else if (er === 'not-allowed' || er === 'service-not-allowed') RP.toast('Micrófono bloqueado: permite el acceso en el navegador');
        else if (er === 'no-speech') RP.toast('No se escuchó nada');
        else if (er && er !== 'aborted') RP.toast('Dictado interrumpido');
      };
      rec.onend = function () { setOff(); inp.value = inp.value.replace(/[;\s]+$/, ''); upd(); try { inp.focus(); } catch (e) { } };
      try { rec.start(); mic.classList.add('on'); mic.setAttribute('aria-pressed', 'true'); }
      catch (e) { setOff(); RP.toast('No se pudo iniciar el dictado'); }
    };
    var setOff = function () { if (mic) { mic.classList.remove('on'); mic.setAttribute('aria-pressed', 'false'); } rec = null; };
    mic.onclick = function (e) { if (e) e.stopPropagation(); if (rec) { stopRec(); return; } start('es-CL'); inp.focus(); };
    // al cerrar el buscador se detiene el micrófono
    if (ov) new MutationObserver(function (m, o) { if (!document.body.contains(ov)) { stopRec(); o.disconnect(); } }).observe(document.body, { childList: true });
  }
  if (inp.value.indexOf(';') >= 0) upd();
});

// ============ 2) Mis combos ============
var presetByRid = {}, countedByRid = {};
document.addEventListener('endo:loadstate', function (e) {
  var lab = e.detail && e.detail.label, st = UI.state(); if (!lab || !st) return;
  var names = lsGet('endoinforme.v1.tplname', {}) || {};
  var p = RG.presets.filter(function (p) { return p.label === lab || names[p.id] === lab; })[0];
  var id = p ? p.id : null;
  if (!id) { var t = (RP.templates() || []).filter(function (t) { return t.name === lab; })[0]; if (t) id = 'tpl:' + t.id; }
  if (id) presetByRid[st._rid] = id;
});
function optVals(f, sec) {
  if (f.type === 'loc' || f.type === 'locs') { if (!f.options) return (sec.locations || []).slice(); }
  var o = typeof f.options === 'function' ? [] : (f.options || []);
  return o.map(function (x) { return isObj(x) ? x.v : x; });
}
function optLabel(f, v) {
  var o = typeof f.options === 'function' ? [] : (f.options || []);
  var m = o.filter(function (x) { return (isObj(x) ? x.v : x) === v; })[0];
  return m && isObj(m) && m.label ? m.label : String(v);
}
function comboOf(st) {
  var items = [];
  Object.keys(st.sections || {}).forEach(function (sid) {
    var sec = SECD(sid); if (!sec || (st.exam !== 'ambos' && sec.exam !== st.exam && sec.exam !== 'both')) return;
    (st.sections[sid].findings || []).forEach(function (fi) {
      var d = FIND(fi.fid); if (!d) return;
      var v = {};
      (d.fields || []).forEach(function (f) {
        if (!/^(chips|select|loc)$/.test(f.type)) return; // solo opciones cerradas: nunca texto libre ni medidas
        var x = fi.v && fi.v[f.id]; if (typeof x !== 'string' || !x || x === f.default) return;
        if (optVals(f, sec).indexOf(x) >= 0) v[f.id] = x;
      });
      items.push([sid, fi.fid, v]);
    });
  });
  var sy = null;
  Object.keys(RP.SYDNEY).forEach(function (k) { var sit = (st.frascos || []).map(function (f) { return f.sitio; }); if (RP.SYDNEY[k].fr.every(function (x) { return sit.indexOf(x[0]) >= 0; })) sy = sy && RP.SYDNEY[sy].fr.length > RP.SYDNEY[k].fr.length ? sy : k; });
  var pre = presetByRid[st._rid] || null;
  if (!items.length && !(pre && sy)) return null;
  var c = { exam: st.exam, pre: pre, items: items, sy: sy };
  c.key = JSON.stringify([c.exam, pre, items.map(function (x) { return x[0] + '|' + x[1] + '|' + JSON.stringify(Object.keys(x[2]).sort().map(function (k) { return [k, x[2][k]]; })); }).sort(), sy]);
  return c;
}
function getCombos() { var C = lsGet(LS_COMBO, {}); if (!isObj(C)) return {}; Object.keys(C).forEach(function (k) { if (!isObj(C[k])) delete C[k]; }); return C; }
document.addEventListener('endo:copied', function () {
  var st = UI.state(); if (!st) return;
  var c = comboOf(st), C = getCombos(), prev = countedByRid[st._rid];
  if (c && prev === c.key) return; // mismo informe copiado otra vez: no se cuenta doble
  if (prev && C[prev]) { C[prev].n = (C[prev].n || 1) - 1; if (C[prev].n <= 0) delete C[prev]; }
  if (c) {
    var o = C[c.key] || { exam: c.exam, pre: c.pre, items: c.items, sy: c.sy, n: 0 };
    o.n = (o.n || 0) + 1; o.t = Date.now(); C[c.key] = o; countedByRid[st._rid] = c.key;
  } else delete countedByRid[st._rid];
  var ks = Object.keys(C); if (ks.length > 60) ks.sort(function (a, b) { return (C[a].n - C[b].n) || (C[a].t - C[b].t); }).slice(0, ks.length - 60).forEach(function (k) { delete C[k]; });
  lsSet(LS_COMBO, C);
});
function presetOf(id) {
  if (!id) return null;
  if (id.indexOf('tpl:') === 0) { var t = (RP.templates() || []).filter(function (t) { return 'tpl:' + t.id === id; })[0]; return t ? { label: t.name, state: t.state, exam: t.exam } : null; }
  var names = lsGet('endoinforme.v1.tplname', {}) || {}, mine = (RP.templates() || []).filter(function (t) { return t.base === id; })[0];
  if (mine) return { label: mine.name, state: mine.state, exam: mine.exam };
  var p = RG.presets.filter(function (p) { return p.id === id; })[0];
  return p ? { label: names[p.id] || p.label, state: p.state, exam: p.exam, fab: 1 } : null;
}
function comboLabel(o) {
  var parts = [];
  var p = presetOf(o.pre); if (p) parts.push(shortLab(p.label).replace(/\s+o\s+.*$/, ''));
  o.items.forEach(function (x) {
    var d = FIND(x[1]); if (!d) return;
    var vs = (d.fields || []).filter(function (f) { return x[2][f.id] !== undefined; }).map(function (f) { var l = optLabel(f, x[2][f.id]); return /^[A-D]$|^[IV]+[abc]?$/.test(l) && /angeles|forrest|grado|clase/i.test(norm(f.label)) ? (norm(f.label).indexOf('angeles') >= 0 ? 'LA ' : '') + l : l; });
    parts.push((shortLab(d.label) + (vs.length ? ' ' + vs.join(' ') : '')).trim());
  });
  if (o.sy && RP.SYDNEY[o.sy]) parts.push('Sydney ' + RP.SYDNEY[o.sy].label);
  return parts.join(' + ');
}
function comboValid(o) { return o && (o.items || []).every(function (x) { return SECD(x[0]) && FIND(x[1]); }) && (!o.pre || presetOf(o.pre)); }
function runCombo(o) {
  var p = presetOf(o.pre), lab = comboLabel(o);
  RP.undoGroup(function () {
    if (p) { UI.hideHome(); if (RP.resetPatient) RP.resetPatient(); var st = JSON.parse(JSON.stringify(p.state || {})); st.exam = p.exam; if (p.fab) st._fab = 1; UI.loadState(st, p.label); }
    else RP.newReport(o.exam);
    o.items.forEach(function (x) {
      var u = UI.addFinding(x[0], x[1], true, true); if (!u) return;
      var fi = (UI.state().sections[x[0]].findings || []).filter(function (f) { return f.uid === u; })[0];
      if (fi) { Object.keys(x[2]).forEach(function (k) { fi.v[k] = x[2][k]; }); UI.campo.supone(fi); } // lo de siempre, pero a este paciente nadie se lo ha visto: en lápiz
    });
    if (o.sy && RP.SYDNEY[o.sy]) RP.addSydney(o.sy);
    RP.renderAll();
  });
  window.scrollTo({ top: 0 });
  RP.toast('Combo aplicado: ' + lab);
}
var EXL = { eda: 'EDA', colono: 'Colono', ambos: 'EDA+Colono' };
function renderCombos(home) {
  var old = home.querySelector('.rp-combos'); if (old) old.remove();
  var C = getCombos(), top = Object.keys(C).filter(function (k) { return C[k].n >= 2 && comboValid(C[k]); })
    .sort(function (a, b) { return (C[b].n - C[a].n) || (C[b].t - C[a].t); }).slice(0, 3);
  if (!top.length) return;
  var row = mk('div', { class: 'rp-combos', role: 'group', 'aria-label': 'Tus combos' }, [mk('span', { class: 'rp-cl', text: 'Tus combos' })]);
  top.forEach(function (k) {
    var o = C[k], lab = comboLabel(o);
    row.appendChild(mk('span', { class: 'rp-cw' }, [
      mk('button', { type: 'button', class: 'rp-cb', title: lab + ' · usado ' + o.n + ' veces · clic: nuevo informe con esto', onclick: function (e) { e.stopPropagation(); runCombo(o); } },
        [mk('span', { class: 'rp-x ' + o.exam, text: EXL[o.exam] || o.exam }), mk('span', { class: 'rp-ct', text: lab }), mk('span', { class: 'rp-cn', text: '×' + o.n })]),
      mk('button', { type: 'button', class: 'rp-rm', title: 'Quitar este combo', 'aria-label': 'Quitar combo ' + lab, text: '×', onclick: function (e) { e.stopPropagation(); var C2 = getCombos(); delete C2[k]; lsSet(LS_COMBO, C2); renderCombos(home); } })
    ]));
  });
  var anchor = home.querySelector('.hgrid');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(row, anchor); else (home.querySelector('.hin') || home).appendChild(row);
}
function scanHome() { var h = document.getElementById('home'); if (h && !h.classList.contains('out') && !h._rpDone) { h._rpDone = 1; renderCombos(h); } }
new MutationObserver(scanHome).observe(document.body, { childList: true });
scanHome();

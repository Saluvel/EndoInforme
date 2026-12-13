/* ===== pegar.js — "Pegar mi plantilla": el médico pega su informe normal de Word por secciones =====
   Reconoce títulos como ESÓFAGO:, ESTÓMAGO:, PÍLORO:, DUODENO:, ÍLEON:, COLON:, RECTO:, SEDACIÓN:, PREPARACIÓN:,
   CONCLUSIÓN: y RECOMENDACIONES:, y arma una plantilla propia:
   - cada sección anatómica guarda su "texto normal" (se escribe tal cual mientras no haya hallazgos);
   - sedación y preparación marcan los fármacos/productos reconocidos (las dosis se completan en cada paciente);
   - la conclusión pasa a ser la conclusión normal; las recomendaciones, las indicaciones al alta.
   Identificación del paciente e indicación se ignoran (son de cada paciente) y los RUT se eliminan. */
var U = window.EndoUI; if (!U) return;
var KEY = 'endoinforme.v1.templates';
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function nrm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function uid() { return Math.random().toString(36).slice(2, 10); }

// título → destino. sub: subsegmento que se conserva como "Bulbo: …" dentro de su sección
var RULES = [
  [/^(identificacion|datos (del )?paciente|paciente|nombre|rut|edad|fecha|ficha|prevision|procedencia|medico|endoscopista|tratante|solicitante|n° examen|numero de examen)\b/, 'skip', 'datos del paciente'],
  [/^(recomendaciones|indicaciones( al alta| post| de alta)?|sugerencias|plan|control)\b/, 'alta'],
  [/^(indicacion|motivo( del examen)?|antecedentes|diagnostico de ingreso)\b/, 'skip', 'indicación'],
  [/^(premedicacion|sedacion|sedoanalgesia|anestesia|medicamentos|farmacos)\b/, 'sed'],
  [/^(preparacion|limpieza|boston)\b/, 'prep'],
  [/^(conclusion(es)?|diagnostico(s)?( endoscopico)?|impresion( diagnostica)?)\b/, 'concl'],
  [/^(esofago|union escamocolumnar|linea z|hiato|cardias)\b/, 'esofago', null, /^esofago/],
  [/^(estomago|camara gastrica|fondo|cuerpo|antro|angulo\b(?!\s+(?:hepatico|esplenico))|incisura|retrovision gastrica|reservorio gastrico)\b/, 'estomago', null, /^estomago/],
  [/^(piloro)\b/, 'piloro', null, /^piloro/],
  [/^(duodeno|bulbo( duodenal)?|segunda porcion( duodenal)?|papila)\b/, 'duodeno', null, /^duodeno/],
  [/^(ileon( terminal)?|neoileon|valvula ileocecal)\b/, 'ileon', null, /^ileon/],
  [/^retrovision$/, 'retro'],
  [/^(recto|canal anal|ano|region perianal|retrovision rectal|tacto rectal|inspeccion anal|muñon rectal|munon rectal)\b/, 'recto', null, /^recto/],
  [/^(colon|ciego|ascendente|transverso|descendente|sigmoides|angulo (hepatico|esplenico)|marco colonico)\b/, 'colon', null, /^colon$/],
  [/^(procedimientos?|terapeutica|biopsias?|test de ureasa|tecnica|equipo|instrumento|complicaciones|tolerancia)\b/, 'skip', 'procedimientos / biopsias (cambian en cada paciente)']
];
var EXAM_OF = { esofago: 'eda', estomago: 'eda', piloro: 'eda', duodeno: 'eda', ileon: 'colono', colon: 'colono', recto: 'colono', prep: 'colono' };
var TITLE = { esofago: 'Esófago', estomago: 'Estómago', piloro: 'Píloro', duodeno: 'Duodeno', ileon: 'Íleon', colon: 'Colon', recto: 'Recto y canal anal', sed: 'Sedación', prep: 'Preparación', concl: 'Conclusión', alta: 'Recomendaciones' };
// RUT con o sin puntos, con espacios o sin guion ("12.345.678-5", "12 345 678-5", "123456785"), incluida la palabra "RUT:" que lo antecede
var RUT = /(?:\b(?:R\.?\s?U\.?\s?[TN]\.?)\s*:?\s*)?\b\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s*-?\s*[\dkK]\b/gi;
// firma, despedida y fecha al final del informe: no son parte de la plantilla
var FIRMA = /^(atentamente|saluda atentamente|cordialmente|firma|firmado|dr\.?|dra\.?|doctor|doctora|m[eé]dico (endoscopista|tratante|informante)|endoscopista)\b|^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?,?\s+\d{1,2}\s+de\s+[a-záéíóú]+\s+(de|del)?\s*\d{4}/i;
// posible nombre de paciente dentro del texto
var NOMBRE = /(?:^|[\s,.;(])((?:[Pp]aciente|[Ss]r\.?|[Ss]ra\.?|[Ss]rta\.?|[Ss]eñor|[Ss]eñora|[Dd]on|[Dd]oña)\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/;

function rule(head) {
  var t = nrm(head).replace(/[.:]+$/, '');
  for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(t)) return { to: RULES[i][1], why: RULES[i][2], sub: RULES[i][3] ? !RULES[i][3].test(t) : false };
  return null;
}
function capHead(s) { s = String(s).trim(); if (s === s.toUpperCase()) s = s.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

function parse(txt) {
  var out = { secs: {}, order: [], skipped: [], ruts: 0, pre: [], concl: { eda: [], colono: [] }, alta: [], sed: '', prep: '', names: [] };
  txt = String(txt || '').replace(/\r/g, '').replace(/ /g, ' ');
  var nR = (txt.match(RUT) || []).length; out.ruts = nR; txt = txt.replace(RUT, '');
  // números de ficha / historia clínica
  var FICHA = /\b(?:n[°º.]?\s*(?:de\s+)?)?(?:ficha|historia cl[ií]nica|HC)\s*(?:n[°º.]?)?\s*:?\s*\d[\d.\-]*/gi;
  out.fichas = (txt.match(FICHA) || []).length; txt = txt.replace(FICHA, '');
  // restos de conectores tras borrar ("… y  y .", ", ,")
  txt = txt.split('\n').map(function (l) { return l.replace(/(?:\s*(?:\by\b|,|;))+\s*(?=[.]|$)/g, '').replace(/\.\s*\./g, '.').replace(/\s{2,}/g, ' ').replace(/\s+([.,;])/g, '$1'); }).join('\n');
  var cur = null, lastEx = null;
  var put = function (to, line) {
    if (!line) return;
    if (to === 'concl') { (out.concl[lastEx || 'eda']).push(line); return; }
    if (to === 'alta') { out.alta.push(line); return; }
    if (to === 'sed' || to === 'prep') { out[to] += (out[to] ? ' ' : '') + line; return; }
    if (!out.secs[to]) { out.secs[to] = []; out.order.push(to); }
    out.secs[to].push(line);
  };
  txt.split('\n').forEach(function (raw) {
    var line = raw.replace(/^\s*[-•*·]\s*/, '').trim(); if (!line) return;
    line = line.replace(/^[,;:\s]+|[,;\s]+$/g, '').replace(/\s*,\s*,/g, ','); if (!line) return;
    if (FIRMA.test(line)) { cur = { to: 'skip' }; if (out.skipped.indexOf('firma y fecha') < 0) out.skipped.push('firma y fecha'); return; }
    var nm0 = line.match(NOMBRE); if (nm0 && out.names.indexOf(nm0[1]) < 0) out.names.push(nm0[1]);
    var m = line.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ°][A-Za-zÁÉÍÓÚÜÑáéíóúüñ° .\/()-]{1,45}?)\s*:\s*(.*)$/);
    var head = m ? m[1] : (line.length <= 45 && line === line.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(line) ? line : null);
    var r = head ? rule(head) : null;
    if (r) {
      var body = m ? m[2].trim() : '';
      if (r.to === 'skip') { cur = { to: 'skip' }; if (out.skipped.indexOf(r.why) < 0) out.skipped.push(r.why); return; }
      if (r.to === 'retro') { r.to = lastEx === 'colono' ? 'recto' : 'estomago'; r.sub = true; } // "Retrovisión:" va con el examen en curso
      if (EXAM_OF[r.to]) lastEx = EXAM_OF[r.to];
      cur = { to: r.to };
      if (r.sub) put(r.to, capHead(head) + ': ' + (body || ''));
      else put(r.to, body);
      return;
    }
    if (!cur) { out.pre.push(line); return; }
    if (cur.to === 'skip') return;
    put(cur.to, line);
  });
  var exs = {}; out.order.forEach(function (k) { exs[EXAM_OF[k]] = 1; }); if (out.prep && (!exs.eda || prepVal(out.prep) || /boston|colon/.test(nrm(out.prep)))) exs.colono = 1; // "Preparación: ayuno de 8 horas" en una EDA no la vuelve colonoscopia
  out.exam = exs.eda && exs.colono ? 'ambos' : exs.colono ? 'colono' : 'eda';
  if (out.exam === 'colono' && out.concl.eda.length) { out.concl.colono = out.concl.eda.concat(out.concl.colono); out.concl.eda = []; }
  return out;
}
function joinSent(lines) { return lines.map(function (l) { l = l.trim(); l = l.charAt(0).toUpperCase() + l.slice(1); return /[.:;]$/.test(l) ? l : l + '.'; }).join(' ').replace(/:\s*\./g, ':').replace(/\s+/g, ' ').trim(); }

function sedVals(t, ex) {
  var n = nrm(t), v = [];
  if (ex === 'eda') {
    if (/lidoca|xiloca/.test(n)) v.push('lidocaina'); if (/midazol/.test(n)) v.push('midazolam'); if (/fentan/.test(n)) v.push('fentanilo');
    if (/propofol/.test(n)) v.push('propofol'); if (/anestesi/.test(n)) v.push('anestesista'); if (/simetic/.test(n)) v.push('simeticona');
    if (/sin sedac/.test(n)) v = ['sin'];
  } else {
    if (/lidoca|xiloca/.test(n)) v.push('Lidocaína gel'); if (/midazol/.test(n)) v.push('Midazolam'); if (/fentan/.test(n)) v.push('Fentanilo'); if (/propofol/.test(n)) v.push('Propofol');
    if (/sin sedac/.test(n)) v = ['Sin sedación'];
  }
  return v;
}
function prepVal(t) { var n = nrm(t); return /polietilen|\bpeg\b|nulytely|golytely|barex/.test(n) ? 'polietilenglicol (PEG)' : /picosulf/.test(n) ? 'picosulfato de sodio con citrato de magnesio' : /fosfato/.test(n) ? 'fosfato de sodio' : /sulfato/.test(n) ? 'sulfato de sodio, potasio y magnesio' : ''; }

function toState(P) {
  var st = { exam: P.exam, sections: {}, frascos: [], conclNormOv: {} };
  P.order.forEach(function (k) { var t = joinSent(P.secs[k]); if (t) st.sections[k] = { ovNormal: t, findings: [] }; });
  if (P.sed) {
    var hx = P.exam === 'colono' ? 'col_datos' : 'eda_datos', fid = hx === 'col_datos' ? 'premed' : 'sedacion', sv = sedVals(P.sed, hx === 'col_datos' ? 'colono' : 'eda');
    if (sv.length) { st.sections[hx] = st.sections[hx] || { v: {} }; st.sections[hx].v = st.sections[hx].v || {}; st.sections[hx].v[fid] = sv; }
  }
  if (P.prep && P.exam !== 'eda') { var pv = prepVal(P.prep); if (pv) { st.sections.col_datos = st.sections.col_datos || { v: {} }; st.sections.col_datos.v = st.sections.col_datos.v || {}; st.sections.col_datos.v.prep = pv; } }
  ['eda', 'colono'].forEach(function (ex) { if (P.concl[ex].length) st.conclNormOv[ex] = P.concl[ex].join('\n'); });
  if (P.alta.length) {
    var tx = joinSent(P.alta.map(function (l) { return l.replace(/^\s*\d+\s*[.)-]+\s*/, ''); }));
    // conserva el intervalo de control sugerido por guías salvo que su texto ya indique un control
    st.sections.alta = { on: true, v: { otra: tx, ind: /control|nuevo examen|repetir|vigilancia/i.test(tx) ? [] : ['control'] } };
  }
  return st;
}
function saveTpl(name, st) {
  var T; try { T = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { T = []; } if (!Array.isArray(T)) T = [];
  T.unshift({ id: uid() + uid(), name: name, exam: st.exam, date: new Date().toISOString().slice(0, 10), state: st, pegada: true });
  try { localStorage.setItem(KEY, JSON.stringify(T)); return true; } catch (e) { toast('No se pudo guardar la plantilla (¿almacenamiento lleno?)'); return false; }
}

var EJEMPLO = 'SEDACIÓN: lidocaína en spray y midazolam EV\n\nESÓFAGO: Mucosa de aspecto normal en toda su extensión. Unión escamocolumnar regular a 38 cm de la arcada dentaria.\n\nESTÓMAGO: Lago gástrico claro. Mucosa de fondo, cuerpo y antro sin lesiones. Retrovisión sin hallazgos.\n\nPÍLORO: Permeable.\n\nDUODENO: Bulbo y segunda porción de aspecto normal.\n\nCONCLUSIÓN: Endoscopia digestiva alta normal.\n\nRECOMENDACIONES: Régimen liviano hoy. No conducir por 12 horas.';

function open() {
  Array.prototype.forEach.call(document.querySelectorAll('.ov.pgov'), function (x) { x.remove(); });
  var ov = mk('div', 'ov pgov'), box = mk('div', 'modal pgbox');
  var close = function () { ov.remove(); };
  ov.onclick = function (e) { if (e.target === ov) close(); };
  box.appendChild(mk('h2', null, 'Pegar mi plantilla'));
  box.appendChild(mk('div', 'sub', 'Pega tu informe normal tal como lo tienes en Word, con sus títulos (ESÓFAGO:, ESTÓMAGO:, PÍLORO:, DUODENO: o ÍLEON:, COLON:, RECTO:, más SEDACIÓN:, CONCLUSIÓN: y RECOMENDACIONES:). La app lo ordena por secciones y lo guarda como plantilla tuya.'));
  var ta = mk('textarea', 'pgta'); ta.rows = 10; ta.placeholder = EJEMPLO; ta.setAttribute('aria-label', 'Texto de tu plantilla');
  var ej = mk('button', 'btn ghost sm', 'Ver un ejemplo'); ej.type = 'button'; ej.onclick = function () { ta.value = EJEMPLO; upd(); };
  var pv = mk('div', 'pgpv');
  var name = mk('input'); name.type = 'text'; name.placeholder = 'Nombre de la plantilla (ej: Mi EDA normal)';
  var bSave = mk('button', 'btn', 'Guardar'), bUse = mk('button', 'btn primary', 'Guardar y usar'); bSave.type = bUse.type = 'button';
  var cancel = mk('button', 'btn ghost', 'Cancelar'); cancel.type = 'button'; cancel.onclick = close;
  box.appendChild(ta); box.appendChild(ej); box.appendChild(pv);
  var row = mk('div', 'row pgrow'); row.appendChild(name); row.appendChild(cancel); row.appendChild(bSave); row.appendChild(bUse); box.appendChild(row);
  var P = null, t0 = 0;
  function upd() {
    P = parse(ta.value); pv.innerHTML = '';
    var n = P.order.length + (P.sed ? 1 : 0) + (P.prep ? 1 : 0) + (P.concl.eda.length || P.concl.colono.length ? 1 : 0) + (P.alta.length ? 1 : 0);
    bSave.disabled = bUse.disabled = !P.order.length;
    if (!ta.value.trim()) { pv.appendChild(mk('div', 'muted', 'Aquí verás cómo queda repartido tu texto.')); return; }
    if (!P.order.length) { pv.appendChild(mk('div', 'pgwarn', 'No encontré títulos de secciones. Escribe cada parte con su título y dos puntos, por ejemplo "ESÓFAGO: …".')); return; }
    if (!name.value || name.dataset.auto) { name.value = 'Mi ' + ({ eda: 'EDA', colono: 'colonoscopia', ambos: 'EDA + colonoscopia' })[P.exam] + ' normal'; name.dataset.auto = '1'; }
    pv.appendChild(mk('div', 'pgsum', ({ eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + colonoscopia' })[P.exam] + ' · ' + n + ' parte' + (n === 1 ? '' : 's') + ' reconocida' + (n === 1 ? '' : 's')));
    var add = function (k, t, note) { var d = mk('div', 'pgit'); d.appendChild(mk('b', null, k)); d.appendChild(mk('span', null, t)); if (note) d.appendChild(mk('small', null, note)); pv.appendChild(d); };
    P.order.forEach(function (k) { add(TITLE[k], joinSent(P.secs[k])); });
    if (P.sed) { var sv = sedVals(P.sed, P.exam === 'colono' ? 'colono' : 'eda'); var SL = { lidocaina: 'lidocaína', midazolam: 'midazolam', fentanilo: 'fentanilo', propofol: 'propofol', anestesista: 'anestesista', simeticona: 'simeticona', sin: 'sin sedación' }; add('Sedación', P.sed, sv.length ? 'Marca: ' + sv.map(function (x) { return SL[x] || x.toLowerCase(); }).join(', ') + '. Las dosis se completan en cada paciente.' : 'No reconocí fármacos: márcalos en Datos del examen.'); }
    if (P.prep) { var pp = prepVal(P.prep); add('Preparación', P.prep, pp ? 'Marca: ' + pp + '. Boston se completa en cada paciente.' : 'No reconocí el producto: márcalo en Datos del examen.'); }
    ['eda', 'colono'].forEach(function (ex) { if (P.concl[ex].length) add('Conclusión' + (P.exam === 'ambos' ? (ex === 'eda' ? ' EDA' : ' colonoscopia') : ''), P.concl[ex].join(' / '), 'Se usa cuando el examen no tiene hallazgos.'); });
    if (P.alta.length) add('Recomendaciones', P.alta.join(' '), 'Reemplazan a las automáticas (se mantiene el control sugerido por guías si tu texto no indica uno).');
    var w = [];
    if (P.skipped.length) w.push('No se guarda: ' + P.skipped.join(', ') + '.');
    if (P.ruts) w.push('Eliminé ' + P.ruts + ' RUT del texto.');
    if (P.fichas) w.push('Eliminé ' + P.fichas + ' número' + (P.fichas > 1 ? 's' : '') + ' de ficha del texto.');
    if (P.names.length) w.push('⚠ Puede haber nombres de pacientes en el texto: ' + P.names.slice(0, 3).map(function (x) { return '«' + x + '»'; }).join(', ') + '. Bórralos antes de guardar.');
    if (P.pre.length) w.push('Texto antes del primer título (no se usa): "' + P.pre.join(' ').slice(0, 80) + (P.pre.join(' ').length > 80 ? '…' : '') + '"');
    w.forEach(function (x) { pv.appendChild(mk('div', 'pgwarn', x)); });
    pv.appendChild(mk('div', 'muted pgnote', 'Revisa que no queden nombres de pacientes. Con hallazgos, la app redacta esa sección; tu texto vuelve cuando la sección está normal.'));
  }
  ta.oninput = function () { clearTimeout(t0); t0 = setTimeout(upd, 120); };
  name.oninput = function () { delete name.dataset.auto; };
  function go(use) {
    upd(); if (!P || !P.order.length) return;
    var nm = name.value.trim() || 'Mi plantilla'; var st = toState(P);
    if (!saveTpl(nm, st)) return;
    close(); Array.prototype.forEach.call(document.querySelectorAll('.ov'), function (x) { if (x.querySelector('.modal h2') && /Plantillas/.test(x.querySelector('.modal h2').textContent)) x.remove(); });
    if (use) { try { U.hideHome(); } catch (e) { } if (U.rapido && U.rapido.resetPatient) U.rapido.resetPatient(); /* plantilla = informe nuevo: sin el paciente anterior */ U.loadState(JSON.parse(JSON.stringify(st)), nm); }
    toast('Plantilla guardada: ' + nm + '. Queda en Plantillas y en el Inicio', 3800);
  }
  bSave.onclick = function () { go(false); }; bUse.onclick = function () { go(true); };
  upd(); ov.appendChild(box); document.body.appendChild(ov); setTimeout(function () { ta.focus(); }, 30);
}
window.EndoPegar = { open: open, parse: parse, toState: toState };

// botón en la ventana de Plantillas
function hook() {
  Array.prototype.forEach.call(document.querySelectorAll('.ov .modal'), function (m) {
    var h2 = m.querySelector('h2'); if (!h2 || h2.textContent !== 'Plantillas' || m.querySelector('.pgbtn')) return;
    var b = mk('button', 'btn pgbtn'); b.type = 'button'; b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>Pegar mi plantilla de Word';
    b.title = 'Pega tu informe normal con sus títulos (ESÓFAGO:, ESTÓMAGO:…) y queda como plantilla tuya';
    b.onclick = open;
    var sub = m.querySelector('.sub'); if (sub && sub.nextSibling) m.insertBefore(b, sub.nextSibling); else m.appendChild(b);
  });
}
var tm = 0; new MutationObserver(function () { if (tm) return; tm = setTimeout(function () { tm = 0; hook(); }, 40); }).observe(document.body, { childList: true, subtree: true });

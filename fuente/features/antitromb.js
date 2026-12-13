// Tabla desplegable de suspensión/reinicio de antitrombóticos antes de procedimientos endoscópicos.
// Consulta rápida para el médico (no va al informe). Fuentes al pie del cuadro.
// Se muestra en "Indicaciones al alta" (debajo del campo de antitrombóticos o al final de la sección)
// y se puede abrir como ventana con window.EndoATB.open().
var KEY = 'endoinforme.v1.atbtab';
var ROWS = [
  { g: 'Antiagregantes' },
  { d: 'Aspirina (AAS)', lo: 'Continuar.', hi: 'Continuar. En DSE, mucosectomía de colon > 2 cm, mucosectomía alta y ampulectomía: evaluar suspender 5 días si se usa en prevención primaria / bajo riesgo trombótico.' },
  { d: 'Clopidogrel', lo: 'Continuar.', hi: 'Bajo riesgo trombótico: suspender 7 días antes (ESGE/BSG; 5 días según ASGE). Alto riesgo trombótico*: mantener aspirina y decidir con cardiología; suspender P2Y12 5 días antes solo si es seguro.' },
  { d: 'Prasugrel', lo: 'Continuar.', hi: 'Bajo riesgo trombótico: suspender 7 días antes. Alto riesgo trombótico*: mantener aspirina y decidir con cardiología.' },
  { d: 'Ticagrelor', lo: 'Continuar.', hi: 'Bajo riesgo trombótico: suspender 7 días antes (ESGE/BSG; 5 días según ASGE). Alto riesgo trombótico*: mantener aspirina y decidir con cardiología.' },
  { d: 'Reinicio P2Y12', lo: '—', hi: 'Reiniciar hasta 5 días post-procedimiento, según riesgo de sangrado y trombótico.' },
  { g: 'Anticoagulantes' },
  { d: 'Warfarina / acenocumarol (AVK)', lo: 'Continuar. Comprobar INR en la semana previa; si está sobre rango terapéutico, reducir dosis hasta volver al rango.', hi: 'Bajo riesgo trombótico: suspender 5 días antes y comprobar INR < 1,5 antes del procedimiento. Alto riesgo trombótico**: suspender 5 días antes con puente de heparina de bajo peso molecular (última dosis ≥ 24 h antes). Reiniciar la noche del procedimiento con la dosis habitual; mantener heparina hasta INR en rango.' },
  { d: 'Rivaroxabán, apixabán, edoxabán', lo: 'Omitir solo la dosis de la mañana del procedimiento.', hi: 'Última dosis 3 días antes del procedimiento (2 días completos sin fármaco). Sin puente de heparina (ACG-CAG: suspender 1 a 2 días, sin contar el día del procedimiento).' },
  { d: 'Dabigatrán', lo: 'Omitir solo la dosis de la mañana del procedimiento.', hi: 'ClCr ≥ 50 mL/min: última dosis 3 días antes. ClCr 30-50 mL/min: última dosis 5 días antes. Sin puente de heparina.' },
  { d: 'Reinicio ACOD', lo: 'Al día siguiente.', hi: 'En general 2 a 3 días después (hasta 48-72 h), según hemostasia lograda; considerar dosis profiláctica de heparina mientras tanto si el riesgo trombótico es alto.' },
  { d: 'Heparina de bajo peso molecular (dosis terapéutica)', lo: 'Omitir la dosis de la mañana del procedimiento.', hi: 'Última dosis ≥ 24 h antes.' }
];
var RISK = [
  ['Bajo riesgo hemorrágico', 'EDA y colonoscopia diagnósticas con biopsias, CPRE con instalación de prótesis biliar o pancreática sin esfinterotomía, enteroscopia diagnóstica, cápsula, ecoendoscopia diagnóstica, prótesis esofágica, enteral o colónica.'],
  ['Alto riesgo hemorrágico', 'Polipectomía, mucosectomía y disección submucosa (DSE), esfinterotomía, ampulectomía, dilatación, gastrostomía (PEG), tratamiento de várices, ablación (APC/radiofrecuencia), ecoendoscopia con punción o drenaje.']
];
var NOTES = [
  '* Alto riesgo trombótico (antiagregantes): stent coronario liberador de fármaco < 12 meses o stent metálico < 1 mes, síndrome coronario agudo reciente.',
  '** Alto riesgo trombótico (AVK): válvula mecánica mitral o con FA, prótesis valvular con antecedente de embolia, tromboembolismo venoso < 3 meses, trombofilia grave. La guía ACG-CAG 2022 sugiere no usar puente de heparina en la mayoría de los pacientes con warfarina (no aplica a válvulas mecánicas).',
  'Tabla orientativa. La decisión final es individual y se toma con el médico tratante o cardiología.'
];
var REFS = [
  'Veitch AM, Radaelli F, Alikhan R, et al. Endoscopy in patients on antiplatelet or anticoagulant therapy: British Society of Gastroenterology (BSG) and European Society of Gastrointestinal Endoscopy (ESGE) guideline update. Gut 2021;70:1611-1628. Endoscopy 2021;53:947-969.',
  'Abraham NS, Barkun AN, Sauer BG, et al. American College of Gastroenterology–Canadian Association of Gastroenterology Clinical Practice Guideline: Management of Anticoagulants and Antiplatelets During Acute Gastrointestinal Bleeding and the Periendoscopic Period. Am J Gastroenterol 2022;117:542-558.',
  'ASGE Standards of Practice Committee, Acosta RD, et al. The management of antithrombotic agents for patients undergoing GI endoscopy. Gastrointest Endosc 2016;83:3-16.'
];

function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function getOpen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
function setOpen(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } }

function table() {
  var w = mk('div', 'atbt');
  var t = mk('table'), th = mk('thead'), tr = mk('tr');
  ['Fármaco', 'Procedimiento de bajo riesgo hemorrágico', 'Procedimiento de alto riesgo hemorrágico'].forEach(function (x) { tr.appendChild(mk('th', null, x)); });
  th.appendChild(tr); t.appendChild(th);
  var tb = mk('tbody');
  ROWS.forEach(function (r) {
    var row = mk('tr');
    if (r.g) { var c = mk('td', 'atbg', r.g); c.colSpan = 3; row.appendChild(c); }
    else {
      row.appendChild(mk('td', 'atbd', r.d));
      var a = mk('td', null, r.lo); a.setAttribute('data-h', 'Bajo riesgo'); row.appendChild(a);
      var b = mk('td', null, r.hi); b.setAttribute('data-h', 'Alto riesgo'); row.appendChild(b);
    }
    tb.appendChild(row);
  });
  t.appendChild(tb); w.appendChild(t);
  var rk = mk('div', 'atbrisk');
  RISK.forEach(function (r) { var p = mk('p'); p.appendChild(mk('b', null, r[0] + ': ')); p.appendChild(document.createTextNode(r[1])); rk.appendChild(p); });
  w.appendChild(rk);
  var ft = mk('div', 'atbfoot');
  NOTES.forEach(function (n) { ft.appendChild(mk('p', null, n)); });
  var src = mk('p', 'atbsrc'); src.appendChild(mk('b', null, 'Fuentes: '));
  w.appendChild(ft);
  var ol = mk('ol', 'atbrefs'); REFS.forEach(function (r) { ol.appendChild(mk('li', null, r)); });
  ft.appendChild(src); ft.appendChild(ol);
  return w;
}

function details() {
  var d = mk('details', 'atbtab noprint'); d.open = getOpen();
  var s = mk('summary', null); s.appendChild(mk('span', 'atbi', '📋')); s.appendChild(mk('span', null, 'Tabla de suspensión de antitrombóticos antes de la endoscopia'));
  s.appendChild(mk('small', null, 'BSG/ESGE 2021 · ACG-CAG 2022'));
  d.appendChild(s); d.appendChild(table());
  d.addEventListener('toggle', function () { setOpen(d.open); });
  return d;
}

function place() {
  var sec = document.getElementById('sec-alta'); if (!sec) return;
  var cur = sec.querySelector('.atbtab');
  var anchor = sec.querySelector('.fld[data-f="atb_dias"]') || sec.querySelector('.fld[data-f="atb"]');
  if (anchor) {
    if (cur && cur.previousElementSibling === anchor) return;
    if (cur) cur.remove();
    anchor.parentNode.insertBefore(details(), anchor.nextSibling);
    return;
  }
  if (cur) return;
  var body = sec.querySelector(':scope > .bd') || sec;
  body.appendChild(details());
}

function open() {
  var ov = mk('div', 'atbov'), box = mk('div', 'atbbox');
  var hd = mk('div', 'atbhd'); hd.appendChild(mk('h2', null, 'Antitrombóticos y endoscopia'));
  var x = mk('button', 'btn ghost', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); hd.appendChild(x);
  box.appendChild(hd); box.appendChild(table()); ov.appendChild(box);
  function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
  function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  x.onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
  document.addEventListener('keydown', key, true);
  document.body.appendChild(ov);
}
window.EndoATB = { open: open };

var tmr = 0;
new MutationObserver(function () { if (tmr) return; tmr = setTimeout(function () { tmr = 0; place(); }, 60); })
  .observe(document.body, { childList: true, subtree: true });
place();

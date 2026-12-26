/* ===== pelicula.js — La película del paciente =====
   Recorrido animado del examen en pantalla, en palabras simples: por dónde se pasó, qué se vio, qué se hizo y cuándo
   volver. Se arma sola con lo informado; el médico revisa, corrige o apaga cada escena antes de mostrarla.
   Se ve en la consulta o se guarda como video (MediaRecorder, sin subir nada). El video es un dato de salud: la app no
   lo envía ni lo guarda. El nombre del paciente no aparece salvo que el médico lo marque.
   Nunca anuncia por sí sola un cáncer o su sospecha: esas escenas quedan apagadas y se avisa al médico (GRAVE). */
var U = window.EndoUI; if (!U || !U.rapido || !U.ventana || !U.mapaFeature) return;
var V = U.ventana, mk = V.mk, btn = V.btn, MF = U.mapaFeature, CW = 720, CH = 1280, MW = 700;
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>';
var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function arr(x) { return Array.isArray(x) ? x : has(x) ? [x] : []; }
function toast(m, ms) { U.rapido.toast(m, ms); }
function reducido() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

// ---------- palabras simples ----------
var GRAVE = /^(col_neoplasia|x_ileon_subepitelial|les_neo_|les_linfoma|les_tne|les_sup_|les_lugol_voiding|eii_displasia|les_adenoma_duodenal|les_spigelman|col_poliposis|proc_complicacion)/;
// Además de esos hallazgos, cualquiera que lleve marcada una sospecha (TNE, GIST, «neoplásica», «tumor»…)
function sospecha(x) { var v = x.fi.v || {}, A = window.EndoPAT && EndoPAT.alarma; return x.fi.fid !== 'eii_vigilancia' && !!A && Object.keys(v).some(function (k) { return arr(v[k]).some(function (t) { return typeof t === 'string' && A(t); }); }); }
function grave(x) { var v = x.fi.v || {}; return sospecha(x) || GRAVE.test(x.fi.fid) || String(v.nice) === '3' || /^(2B|3)$/.test(String(v.jnet || '')) || (x.fi.fid === 'hem_ulcera' && /irregular|sobreelev/.test(String(v.bordes || ''))) || (x.fi.fid === 'les_polipo_gastrico' && v.tipo === 'ne'); }
function donde(x) { var r = MF.regionOf(x.sec, x.fi), N = { eso_sup: 'la parte alta del esófago', eso_med: 'la parte media del esófago', eso_inf: 'la parte baja del esófago', ueg: 'la unión del esófago con el estómago', fondo: 'la parte alta del estómago', cuerpo: 'el cuerpo del estómago', angulo: 'la zona media del estómago', antro: 'la parte final del estómago', piloro: 'la salida del estómago', bulbo: 'el comienzo del duodeno', d2: 'el duodeno', ileon: 'el final del intestino delgado', ciego: 'el comienzo del colon (ciego)', asc: 'el lado derecho del colon', hep: 'el lado derecho del colon', transv: 'la parte central del colon', espl: 'el lado izquierdo del colon', desc: 'el lado izquierdo del colon', sigma: 'el colon sigmoides', recto: 'el recto' }; return (r && N[r.id]) || 'el tubo digestivo'; }
function sacado(v) { var t = [v.reseccion, v.manejo, v.tx].filter(function (x) { return typeof x === 'string'; }).join(' '); return /asa|pinza|emr|esd|mucosect|papil|resec|asaf|asac/i.test(t) && !/^(no|bx)$/i.test(t.trim()); }
function mm(v) { var n = Number(v.size) || Number(v.smax) || 0; return n ? ' de ' + String(n).replace('.', ',') + 'mm' : ''; }
// [expresión, título, texto(v, x)]
var P = [
  [/^col_polipo$/, 'Un pólipo', function (v, x) { var n = Number(v.n) || 1; return (n > 1 ? 'En ' + donde(x) + ' había ' + n + ' pólipos. Son pequeños bultos que crecen en la pared del intestino. ' : 'En ' + donde(x) + ' había un pólipo' + mm(v) + '. Es un pequeño bulto que crece en la pared del intestino. ') + (sacado(v) ? (n > 1 ? 'Se sacaron' : 'Se sacó') + ' durante el mismo examen.' : 'No se sacó en este examen. Su médico le explicará los pasos que siguen.'); }],
  [/^col_polipos_mult$/, 'Varios pólipos', function (v) { return 'Había ' + (Number(v.n) > 1 ? v.n + ' ' : 'varios ') + 'pólipos: pequeños bultos que crecen en la pared del intestino. ' + (sacado(v) ? 'Se sacaron durante el mismo examen.' : 'No se sacaron en este examen. Su médico le explicará los pasos que siguen.'); }],
  [/^col_lst$/, 'Un pólipo plano', function (v, x) { return 'En ' + donde(x) + ' había un pólipo plano' + mm(v) + '. ' + (sacado(v) ? 'Se sacó durante el mismo examen.' : 'No se sacó en este examen. Su médico le explicará los pasos que siguen.'); }],
  [/^les_polipo_gastrico$/, 'Pólipo en el estómago', function (v) { return 'En el estómago había ' + (v.n && String(v.n) !== '1' ? 'pólipos: pequeños bultos' : 'un pólipo: un pequeño bulto') + ' en su pared. ' + (sacado(v) ? (v.n && String(v.n) !== '1' ? 'Se sacaron' : 'Se sacó') + ' durante el examen.' : 'Su médico le dirá si necesita' + (v.n && String(v.n) !== '1' ? 'n' : '') + ' control.'); }],
  [/^cb_diverticulos$/, 'Divertículos', function () { return 'Son pequeños sacos que se forman en la pared del colon. Son muy frecuentes con la edad y la mayoría de las personas no tiene molestias.'; }],
  [/^cb_hemorroides/, 'Hemorroides', function () { return 'Son venas dilatadas al final del recto. Son muy frecuentes y benignas. A veces sangran o molestan.'; }],
  [/^cb_fisura$/, 'Fisura anal', function () { return 'Es una pequeña herida en el borde del ano. Suele doler al ir al baño y tiene tratamiento.'; }],
  [/^cb_melanosis$/, 'Color oscuro del colon', function () { return 'La superficie del colon se vio más oscura. Suele pasar con el uso de algunos laxantes y es benigno.'; }],
  [/^cb_lipoma$/, 'Un lipoma', function (v, x) { return 'En ' + donde(x) + ' había un pequeño bulto de grasa. Es benigno.'; }],
  [/^eii_/, 'Inflamación del intestino', function (v, x) { var q = x.fi.fid === 'eii_cu' && String(v.mayo) === '0'; return q ? 'La superficie del colon se vio en calma, sin inflamación activa.' : 'Se revisó la inflamación del intestino. Su médico le explicará qué tan activa está y cómo sigue el tratamiento.'; }],
  [/^(cb_colitis|cb_isquemica|cb_microscopica|x_ileocecal|x_farmacos)$/, 'Zona inflamada', function (v, x) { return 'En ' + donde(x) + ' había una zona irritada. Su médico le explicará la causa probable y el tratamiento.'; }],
  [/^col_cicatriz$/, 'Cicatriz de un tratamiento previo', function () { return 'Se revisó el lugar donde antes se sacó un pólipo.'; }],
  [/^eso_esofagitis_la$/, 'Irritación por reflujo', function () { return 'La parte baja del esófago está irritada porque sube ácido desde el estómago. Se llama esofagitis y tiene tratamiento.'; }],
  [/^est_hernia_pe$/, 'Hernia hiatal', function () { return 'Una parte del estómago sube hacia el tórax. Su médico le explicará si necesita algún tratamiento.'; }],
  [/^eso_hernia_hiatal$/, 'Hernia hiatal', function () { return 'Una parte del estómago sube un poco hacia el tórax. Es muy frecuente y puede facilitar el reflujo.'; }],
  [/^eso_barrett$/, 'Esófago de Barrett', function () { return 'En la parte baja del esófago la superficie cambió de aspecto, por lo general después de años de reflujo. Requiere controles.'; }],
  [/^eso_eoe$/, 'Aspecto de inflamación alérgica', function () { return 'El esófago mostró cambios que pueden verse en una inflamación de tipo alérgico. Las biopsias ayudan a aclararlo.'; }],
  [/^eso_candidiasis$/, 'Hongos en el esófago', function () { return 'Había placas blancas que suelen deberse a hongos. Tiene tratamiento.'; }],
  [/^(eso_estenosis|eso_schatzki|eso_membrana|duo_estenosis|cb_estenosis)$/, 'Una zona estrecha', function (v, x) { return 'En ' + donde(x) + ' había una zona más estrecha de lo habitual. Su médico le explicará los pasos que siguen.'; }],
  [/^(eso_inlet_patch|eso_glicogenoacantosis|est_xantoma|les_pancreas_ectopico|duo_brunner|duo_hnl|cb_hnl|x_pseudomelanosis|duo_diverticulo|cb_papila|cb_plicomas)$/, 'Un hallazgo benigno', function (v, x) { return 'En ' + donde(x) + ' se vio un detalle benigno, que por lo general no necesita tratamiento.'; }],
  [/^hem_varices/, 'Várices', function (v) { return 'Había venas dilatadas' + (arr(v.txv).concat(arr(v.txg)).some(function (t) { return t && t !== 'no'; }) ? ', que se trataron durante el examen.' : '. Su médico le indicará cómo cuidarlas.'); }],
  [/^(hem_ulcera|eso_ulcera|est_ulcera_marginal|hem_ulcera_rectal)$/, 'Una úlcera', function (v, x) { return 'En ' + donde(x) + ' había ' + (/^([2-9]|m[uú]ltiples|varias)/.test(String(v.numero || '')) ? 'heridas llamadas úlceras.' : 'una herida llamada úlcera.') + (arr(v.tx).length ? ' Se trató durante el examen.' : '') + ' Siga el tratamiento que le indicó su médico.'; }],
  [/^hem_angiectasia$/, 'Vasos dilatados', function (v, x) { return 'En ' + donde(x) + ' había pequeños vasos de sangre dilatados.' + (arr(v.tx).length ? ' Se trataron durante el examen.' : ''); }],
  [/^(est_gastropatia|est_erosiones|est_aines|est_nodular|est_gph|duo_duodenitis|duo_erosiones|duo_aines)$/, 'Superficie irritada', function (v, x) { return (x.fi.fid === 'est_gastropatia' && v.tipo === 'atrofica') ? 'La superficie del estómago se vio más delgada en algunas zonas. Su médico le dirá si necesita controles.' : 'En ' + donde(x) + ' la superficie se vio irritada. Es un hallazgo frecuente.'; }],
  [/^(est_atrofia_focal|est_mi_focal|est_autoinmune)$/, 'Cambios en la superficie del estómago', function () { return 'Algunas zonas del estómago cambiaron de aspecto. Su médico le dirá si necesita controles.'; }],
  [/^(est_bypass|est_manga|est_billroth|est_gastrectomia_total|est_funduplicatura|est_banda|est_balon|est_peg|eso_anastomosis|cb_anastomosis|cb_colostomia|cb_ileostomia|cb_hartmann|cb_pouch|eso_post_miotomia)$/, 'Su operación anterior', function () { return 'Se revisó la zona de su operación o procedimiento anterior.'; }],
  [/^(tx_|duo_limitacion)/, '', null] // el alcance del examen lo cuenta «Por dónde pasamos»
];
// Procedimientos: no tienen lugar en el mapa, se cuentan aparte. [título, texto(v), va por algo que no estaba bien]
var Q = {
  tx_dilatacion: ['Dilatación', function () { return 'Se amplió con cuidado una zona estrecha para facilitar el paso.'; }, 1],
  tx_cuerpo_extrano: ['Algo detenido en el paso', function (v) { var o = v.tipo === 'bolo' ? 'comida detenida' : 'un objeto detenido'; return v.resultado === 'fallida' ? 'Había ' + o + ' y no se pudo sacar en este examen. Su médico le explicará los pasos que siguen.' : 'Había ' + o + (v.resultado === 'empuje' ? ' y se empujó con cuidado hasta el estómago.' : ' y se sacó durante el examen.'); }, 1],
  tx_gep: ['Sonda para alimentarse', function () { return 'Se puso una sonda que llega al estómago a través de la piel, para poder alimentarse.'; }],
  tx_recambio_sonda: ['Cambio de sonda', function () { return 'Se cambió la sonda para alimentarse que ya tenía.'; }],
  tx_sny: ['Sonda para alimentarse', function (v) { return 'Se puso una sonda delgada que entra por la nariz y llega hasta el ' + (v.tipo === 'ng' ? 'estómago' : 'intestino') + '.'; }],
  tx_stent: ['Una prótesis (stent)', function () { return 'Se puso una prótesis: un tubo de malla que queda por dentro. Su médico le explicará los cuidados.'; }, 1],
  tx_apc: ['Tratamiento con calor', function () { return 'Se trató con calor una zona de la superficie durante el examen.'; }, 1],
  tx_rfa: ['Tratamiento con calor', function () { return 'Se trató con calor la zona del esófago que había cambiado de aspecto (esófago de Barrett).'; }, 1],
  tx_tmf: ['Trasplante de microbiota', function () { return 'Se llevaron al colon bacterias intestinales de un donante sano.'; }],
  tx_descompresion: ['El colon estaba dilatado', function (v) { return v.logrado === false ? 'Se intentó vaciar el aire acumulado en el colon. Su médico le explicará los pasos que siguen.' : 'Se vació el aire acumulado en el colon para aliviarlo.'; }, 1],
  tx_botox: ['Un medicamento en el músculo', function () { return 'Se inyectó un medicamento que relaja un músculo que estaba muy apretado.'; }, 1]
};
Q.tx_dilatacion_col = Q.tx_dilatacion; Q.tx_stent_col = Q.tx_stent; Q.tx_apc_col = Q.tx_apc;
var REST = { esofago: 'el esófago', estomago: 'el estómago', duodeno: 'el duodeno', ileon: 'el final del intestino delgado', colon: 'el colon', recto: 'el recto' };
function lista(L) { return L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1]; }
function fechaEx() { var p = U.patient ? U.patient() : {}, m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(String(p.fecha || '').trim()); return m ? +m[1] + ' de ' + MES[+m[2] - 1] + ' de ' + m[3] : ''; }
function kinds() { var e = U.state().exam; return e === 'ambos' ? ['eda', 'colono'] : [e]; }
function orden(kind, p) { // posición a lo largo del recorrido, para visitar los hallazgos en el orden del examen
  var R = MF.ruta(kind), b = 0, bd = 1e9; R.forEach(function (q, i) { var d = (q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y); if (d < bd) { bd = d; b = i; } }); return b / (R.length - 1);
}
// Hasta dónde llegó de verdad el examen, con la misma regla que usa el informe (EndoAlcance, de los módulos):
// { b: fracción del recorrido, txt: por dónde se pasó, lim: segmentos que se vieron (los únicos que pueden «verse bien») }
function alcance(kind) {
  var s = U.state(), S = s.sections, vals = {}, A = window.EndoAlcance || {}, fid = {}; Object.keys(S).forEach(function (k) { vals[k] = S[k].v || {}; (S[k].findings || []).forEach(function (f) { fid[f.fid] = f; }); });
  var ctx = { sections: S, values: vals, exam: kind }, C = 'Una cámara delgada ', NO = ' Su médico le explicará por qué.', en = function (id) { var p = MF.lugar(id); return p ? orden(kind, p) : 1; };
  if (kind === 'eda') {
    var r = A.eda ? A.eda(ctx) : null, seg = r ? r.seg : (fid.duo_limitacion && fid.duo_limitacion.v.hasta !== 'antro') || (vals.duodeno || {}).alcance === 'bulbo' ? 'bulbo' : '';
    if (seg === 'esofago') return { r: /super/.test(r.loc) ? 'eso_sup' : /medio/.test(r.loc) ? 'eso_med' : 'eso_inf', b: en(/super/.test(r.loc) ? 'eso_sup' : /medio/.test(r.loc) ? 'eso_med' : 'eso_inf'), lim: [], txt: C + 'recorrió el esófago. Esta vez no se pudo pasar hasta el estómago.' + NO };
    if (seg === 'estomago') return { corto: true, r: 'antro', b: en('antro'), lim: ['esofago', 'estomago'], txt: C + 'recorrió el esófago y el estómago. Esta vez no se pudo pasar al intestino delgado.' + NO };
    if (fid.est_gastrectomia_total) return { r: 'ueg', b: 1, lim: ['esofago'], txt: C + 'recorrió el esófago y la parte del intestino que se unió a él en su operación.' };
    if (fid.est_bypass || fid.est_billroth) return { r: fid.est_bypass ? 'fondo' : 'cuerpo', b: 1, lim: ['esofago', 'estomago'], txt: C + 'recorrió el esófago, el estómago y la unión con el intestino que se hizo en su operación.' };
    if (seg === 'bulbo') return { corto: true, r: 'bulbo', b: en('bulbo'), lim: ['esofago', 'estomago'], txt: C + 'recorrió el esófago, el estómago y solo la primera parte del intestino delgado.' };
    return { b: 1, lim: ['esofago', 'estomago', 'duodeno'], txt: C + 'recorrió el esófago, el estómago y el comienzo del intestino delgado.' };
  }
  var H = vals.col_datos || {}, sc = A.colono ? A.colono(H, ctx) : { alcance: H.alcance, hasta: H.hasta }, al = sc.alcance, low = A.boston ? A.boston(H, ctx) : null, o;
  if (al === 'incompleto') o = { r: REGC[sc.hasta] || 'sigma', b: hastaCol(sc.hasta), lim: [], txt: C + 'recorrió el colon desde el recto. Esta vez no se llegó hasta el comienzo del colon.' + NO };
  else if (al === 'muñón') o = { r: 'recto', b: en('recto'), lim: ['recto'], txt: C + 'revisó el recto, la parte que quedó después de su operación.' };
  else if (al === 'reservorio') o = { r: 'recto', b: en('recto'), lim: [], txt: C + 'revisó el reservorio, la parte del intestino que se formó en su operación.' };
  else if (al === 'anastomosis') { var ir = (sc.anast || H.anast_tipo) === 'ileorrectal'; o = { r: ir ? 'recto' : 'hep', b: en(ir ? 'recto' : 'hep'), lim: ir ? ['recto'] : ['colon', 'recto'], txt: C + 'recorrió el ' + (ir ? 'recto' : 'colon') + ' hasta la unión con el intestino delgado que se hizo en su operación.' }; }
  else if (fid.cb_colostomia) o = { b: 1, lim: ['colon'], txt: C + 'recorrió el colon hasta el ciego, que es donde comienza.' };
  else o = { b: 1, lim: ['colon', 'recto'], txt: C + 'recorrió el colon completo, desde el recto hasta el ciego.' };
  if (low) { o.sucio = true; o.txt += ' Quedaban restos en el intestino, que pueden tapar detalles.'; }
  return o;
}
var REGC = { recto: 'recto', 'colon sigmoides': 'sigma', 'colon descendente': 'desc', 'ángulo esplénico': 'espl', 'colon transverso': 'transv', 'ángulo hepático': 'hep', 'colon ascendente': 'asc', ciego: 'ciego' }; // región del mapa hasta donde llegó
function hastaCol(h) {
  var p = MF.lugar(REGC[h] || 'sigma'); return p ? orden('colono', p) : .5;
}
function guion(nombre) {
  var E = [], s = U.state(), K = kinds(), F = MF.finds(), av = [], pl = window.EndoPAT && EndoPAT.plain ? EndoPAT.plain() : { n: 0, res: 0, txt: [], next: [], ctl: [] };
  var tit = K.length > 1 ? 'Su endoscopia y su colonoscopia' : K[0] === 'eda' ? 'Su endoscopia digestiva alta' : 'Su colonoscopia', fe = fechaEx();
  E.push({ t: 'portada', k: K[0], tit: (has(nombre) ? nombre + ', ' + tit.charAt(0).toLowerCase() + tit.slice(1) : tit), txt: (fe ? 'Examen del ' + fe + '. ' : '') + 'Le contamos qué se vio y qué viene ahora.' });
  K.forEach(function (k) {
    var al = alcance(k);
    E.push({ t: 'viaje', k: k, a: 0, b: al.b, tit: 'Por dónde pasamos', txt: al.txt });
    var M = [], con = {};
    F.forEach(function (x) {
      if (U.mapa.SEC[x.sec].exam !== k) return; con[x.sec === 'piloro' ? 'estomago' : x.sec] = 1; var d = null; P.some(function (p) { if (p[0].test(x.fi.fid)) { d = p; return true; } return false; }); if (d && !d[2]) return;
      var r = MF.regionOf(x.sec, x.fi), pt = r ? MF.lugar(r.id) : null; if (!pt) return; if (x.fi.mp && x.fi.mp.r === r.id) pt = { x: k === 'eda' ? 130 - x.fi.mp.x : x.fi.mp.x, y: x.fi.mp.y };
      var g = grave(x), lab = String(x.def.label || '').replace(/\s*([(·:]| \/ ).*$/, '');
      if (g) av.push(lab);
      M.push({ t: 'hallazgo', k: k, p: pt, o: orden(k, pt), off: g, grave: g, tit: g ? 'Una zona que hay que estudiar' : d ? d[1] : lab, txt: g ? 'En ' + donde(x) + ' se vio una zona que necesita más estudio. Su médico le explicará los pasos que siguen.' : d ? d[2](x.fi.v || {}, x) : 'Se vio en ' + donde(x) + '. Su médico le explicará qué significa.' });
    });
    var T = [], noBien = false;
    Object.keys(s.sections).forEach(function (q) {
      if (!U.mapa.SEC[q] || U.mapa.SEC[q].exam !== k) return;
      (s.sections[q].findings || []).forEach(function (f) {
        var v = f.v || {}, d = Q[f.fid], cr = /^tx_cromo/.test(f.fid); if (!d && !cr) return;
        var g = grave({ fi: f }) || !!v.pink || v.desgarro === 'profundo' || /isquemia|necrosis/.test(String(v.mucosa || ''));
        if (g || (d && d[2])) noBien = true; // el procedimiento dice que algo no estaba bien, aunque no se marcó dónde
        if (g) av.push(String((U.ctx.FIND[f.fid] || {}).label || '').replace(/\s*[(·:].*$/, ''));
        if (d) T.push({ t: 'hecho', k: k, off: g, grave: g, tit: d[0], txt: d[1](v) });
      });
    });
    if (k === 'eda') { var ev = ((s.sections.estomago || {}).v) || {}; if (al.lim.indexOf('estomago') >= 0 && has(ev.kimura) && ev.kimura !== 'C-0' && !M.some(function (m) { return /estómago (se vio más delgada|cambiaron)/.test(m.txt); })) { con.estomago = 1; var pa = MF.lugar('antro'); M.push({ t: 'hallazgo', k: k, p: pa, o: orden(k, pa), tit: 'Superficie más delgada', txt: 'La superficie del estómago se vio más delgada en algunas zonas. Su médico le dirá si necesita controles.' }); } }
    M.sort(function (a, b) { return a.o - b.o; }).forEach(function (m) { E.push(m); });
    var lim = al.lim.filter(function (q) { return s.sections[q] && !con[q]; });
    if (lim.length && !noBien) E.push({ t: 'bien', k: k, tit: M.some(function (m) { return m.grave; }) ? 'Otras zonas revisadas' : al.sucio || al.corto ? 'Lo que se alcanzó a ver' : M.length ? 'El resto se vio bien' : 'Todo se vio bien', txt: (al.sucio ? 'En lo que se alcanzó a ver, no hubo' : 'No se vieron') + ' alteraciones en ' + lista(lim.map(function (q) { return REST[q]; })) + '.' });
    T.forEach(function (e) { E.push(e); });
  });
  Object.keys(s.sections).forEach(function (q) { (s.sections[q].findings || []).forEach(function (f) { if (f.fid === 'proc_complicacion' && (f.v || {}).tipo !== 'ninguna') av.push('complicación del procedimiento'); }); });
  var kf = K[K.length - 1], ca = !!pl.malo || pl.txt.some(function (t) { return /cáncer \(adenocarcinoma\)|displasia de alto/.test(t); }), tec = false;
  if (pl.n) E.push({ t: 'hecho', k: kf, tit: 'Se tomaron muestras', txt: pl.res >= pl.n ? 'Las muestras ya se analizaron en el laboratorio.' : 'Son trozos muy pequeños que se analizan en el laboratorio. Tomarlas no duele. El resultado demora algunos días.' });
  if (ca) { av.push('resultado de la biopsia'); E.push({ t: 'hecho', k: kf, off: true, grave: true, tit: 'El resultado de las muestras', txt: 'El resultado ya está listo. Su médico lo conversará con usted.' }); }
  else pl.txt.slice(0, 4).forEach(function (t) {
    if (!/^Frasco \d/.test(t)) return E.push({ t: 'hecho', k: kf, tit: 'El resultado de las muestras', txt: t });
    // texto del patólogo tal cual: viene en lenguaje técnico, así que lo enciende el médico si quiere
    if (!tec) { tec = true; E.push({ t: 'hecho', k: kf, tit: 'El resultado de las muestras', txt: 'El resultado ya está listo. Su médico se lo explicará.' }); }
    E.push({ off: true, t: 'hecho', k: kf, tit: 'El resultado de las muestras', txt: t });
  });
  if (!ca) pl.next.slice(0, 2).forEach(function (t) { E.push({ t: 'hecho', k: kf, tit: 'Lo que haremos ahora', txt: t }); });
  // con una escena apagada, la película avisa que no lo cuenta todo: callarlo daría una falsa tranquilidad
  if (av.length) E.push({ t: 'hecho', k: kf, tit: 'Converse el resultado con su médico', txt: 'Este video no incluye todo lo que se vio. Su médico le explicará el resto en persona.' });
  var listo = !pl.n || pl.res >= pl.n; // con muestras pendientes el control todavía puede cambiar
  E.push({ t: 'control', k: kf, tit: 'Cuándo volver', txt: ca ? 'Su médico coordinará con usted los próximos pasos.' : listo && pl.ctl.length ? pl.ctl.map(function (c) { return c.replace(/\.?$/, '.'); }).join(' ') : pl.n && !listo ? 'La fecha de su próximo control depende del resultado de las muestras. Su médico se la dirá.' : 'Su médico le dirá cuándo es su próximo control.' });
  E.push({ t: 'alarma', k: kf, tit: 'Vaya a urgencias si tiene', txt: K.indexOf('colono') >= 0 ? 'Dolor abdominal intenso, fiebre, vómitos que no paran, o sangrado abundante por el recto.' : 'Dolor intenso en el pecho o el abdomen, fiebre, dificultad para respirar, vómitos con sangre o deposiciones negras.' });
  E.push({ t: 'fin', k: kf, tit: 'Guarde su informe', txt: 'Este video resume su examen. No reemplaza el informe ni la conversación con su médico.' });
  E.forEach(function (e, i) { e.id = i; }); return { E: E, av: av };
}

// ---------- imagen del mapa ----------
// El SVG del mapa se dibuja como imagen: lleva dentro sus propios estilos, con las variables del tema claro.
var IMG = {};
function estilos() {
  var out = [':root,svg{--accent:#0d7480;--ink3:#5e6e81;--warn:#9a5413;--ink:#13202c}'];
  Array.prototype.forEach.call(document.styleSheets, function (ss) { var R; try { R = ss.cssRules; } catch (e) { return; } Array.prototype.forEach.call(R || [], function (r) { if (r.selectorText && /^\.mmap|^\.mmap\.fig/.test(r.selectorText)) out.push(r.cssText); }); });
  return out.join('\n') + '.mmap{max-width:none}.mmap .mreg>g{opacity:0!important}.mmap .mlab{display:none}';
}
function imagen(k) {
  if (IMG[k]) return IMG[k];
  var vb = k === 'eda' ? [-35, -2, 170, 154] : [-13, -2, 168, 154], W = MW * 2, H = Math.round(W * vb[3] / vb[2]);
  var h = MF.preview(k, [], {}, { all: true, clasico: true, fig: { lab: function () { return ''; } } });
  h = h.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" ').replace('<defs>', '<style>' + estilos().replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</style><defs>');
  return (IMG[k] = new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok({ i: i, vb: vb, w: MW, h: MW * vb[3] / vb[2] }); }; i.onerror = function () { delete IMG[k]; no(new Error('mapa')); }; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h); }));
}

// ---------- dibujo: cada cuadro depende solo del tiempo ----------
function dur(e) { var w = (e.tit + ' ' + e.txt).split(/\s+/).length; return (e.t === 'viaje' ? 2 : 1.2) + Math.max(2.8, w / 2.3); } // ~140 palabras por minuto
function tiempos(E) { var t = 0; return E.map(function (e) { var o = { e: e, a: t, d: dur(e) }; t += o.d; return o; }); }
function total(T) { return T.length ? T[T.length - 1].a + T[T.length - 1].d : 0; }
function ez(x) { x = Math.max(0, Math.min(1, x)); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function mix(a, b, k) { return a + (b - a) * k; }
function redondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function renglones(g, t, w) { var L = [], l = ''; String(t).split(/\s+/).forEach(function (p) { var q = l ? l + ' ' + p : p; if (g.measureText(q).width > w && l) { L.push(l); l = p; } else l = q; }); if (l) L.push(l); return L; }
var FT = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', COL = { hallazgo: '#c2410c', bien: '#1f7a4d', alarma: '#a62b3a', hecho: '#0d7480', control: '#0d7480', portada: '#0d7480', viaje: '#0d7480', fin: '#0d7480' };
function camara(e, I) { // centro (en unidades del mapa) y aumento de cada escena
  var c = { x: I.vb[0] + I.vb[2] / 2, y: I.vb[1] + I.vb[3] / 2, z: 1 }; if (e.t !== 'hallazgo') return c;
  return { x: mix(c.x, e.p.x, .8), y: mix(c.y, e.p.y, .8), z: 1.7 };
}
function cuadro(g, T, t, IM) {
  var n = 0; while (n < T.length - 1 && t >= T[n].a + T[n].d) n++; var S = T[n], e = S.e, pr = n ? T[n - 1].e : null, u = t - S.a, I = IM[e.k], tr = ez(u / 1.1);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  var bg = g.createLinearGradient(0, 0, 0, CH); bg.addColorStop(0, '#f4fafb'); bg.addColorStop(1, '#dcebee'); g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
  // mapa con cámara
  var mismo = pr && pr.k === e.k, c1 = camara(e, I), c0 = mismo ? camara(pr, I) : c1, c = { x: mix(c0.x, c1.x, tr), y: mix(c0.y, c1.y, tr), z: mix(c0.z, c1.z, tr) }, k = I.w / I.vb[2] * c.z, X = function (x) { return CW / 2 + (x - c.x) * k; }, Y = function (y) { return 415 + (y - c.y) * k; };
  g.save(); g.beginPath(); g.rect(0, 0, CW, 800); g.clip(); g.globalAlpha = (mismo ? 1 : tr) * (e.t === 'portada' || e.t === 'fin' || e.t === 'alarma' ? .5 : 1); g.drawImage(I.i, X(I.vb[0]), Y(I.vb[1]), I.w * c.z, I.h * c.z); g.globalAlpha = 1;
  // endoscopio: la luz avanza por la ruta y deja la huella
  var R = MF._r || (MF._r = {}); R = R[e.k] || (R[e.k] = MF.ruta(e.k)); var av = function (x) { return x.t === 'viaje' ? x.b : x.t === 'hallazgo' ? x.o : null; }, f1 = av(e), f0 = e.t === 'viaje' ? 0 : pr && av(pr) != null && mismo ? av(pr) : null;
  if (f1 != null) {
    var f = f0 == null ? f1 : mix(f0, f1, ez(u / (e.t === 'viaje' ? S.d - .8 : 1.6))), m = f * (R.length - 1), i0 = Math.floor(m), q = R[i0], q2 = R[Math.min(R.length - 1, i0 + 1)], lx = X(mix(q.x, q2.x, m - i0)), ly = Y(mix(q.y, q2.y, m - i0));
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (var i = 0; i <= i0; i++) g[i ? 'lineTo' : 'moveTo'](X(R[i].x), Y(R[i].y)); g.lineTo(lx, ly); g.strokeStyle = 'rgba(15,50,60,.55)'; g.lineWidth = 8 * Math.sqrt(c.z); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke();
    var gl = g.createRadialGradient(lx, ly, 2, lx, ly, 46 * c.z); gl.addColorStop(0, 'rgba(255,253,225,.95)'); gl.addColorStop(.25, 'rgba(255,244,170,.55)'); gl.addColorStop(1, 'rgba(255,244,170,0)'); g.fillStyle = gl; g.beginPath(); g.arc(lx, ly, 46 * c.z, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(lx, ly, 6, 0, 6.3); g.fill();
  }
  // hallazgos ya visitados y el actual
  T.slice(0, n + 1).forEach(function (s, j) {
    var h = s.e; if (h.t !== 'hallazgo' || h.k !== e.k) return; var act = j === n, a = act ? ez((u - 1.2) / .45) : 1; if (a <= 0) return; var x = X(h.p.x), y = Y(h.p.y);
    if (act) { var w = ((u - 1.2) % 1.8) / 1.8; g.strokeStyle = 'rgba(194,65,12,' + (1 - w) * .8 + ')'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 22 + 46 * w, 0, 6.3); g.stroke(); }
    g.fillStyle = act ? '#c2410c' : 'rgba(194,65,12,.6)'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, (act ? 20 : 11) * a, 0, 6.3); g.fill(); g.stroke();
  });
  g.restore();
  // tarjeta de texto
  var ap = Math.min(1, u / .5), dy = (1 - ez(u / .6)) * 26, col = COL[e.t] || '#0d7480', cy = 800, chh = 400;
  g.fillStyle = '#fff'; g.shadowColor = 'rgba(10,50,60,.18)'; g.shadowBlur = 34; g.shadowOffsetY = 8; redondo(g, 36, cy, CW - 72, chh, 34); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.save(); g.globalAlpha = ap; g.fillStyle = col; redondo(g, 76, cy + 44 + dy, 58, 8, 4); g.fill(); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  var fs = 44, L; g.font = '750 ' + fs + 'px ' + FT; L = renglones(g, e.tit, CW - 152); if (L.length > 2) { fs = 36; g.font = '750 ' + fs + 'px ' + FT; L = renglones(g, e.tit, CW - 152); }
  var y0 = cy + 106 + dy; g.fillStyle = '#10232c'; L.slice(0, 3).forEach(function (l) { g.fillText(l, 76, y0); y0 += fs * 1.16; });
  var b = 33, q3; for (; b > 21; b -= 2) { g.font = '450 ' + b + 'px ' + FT; q3 = renglones(g, e.txt, CW - 152); if (y0 + q3.length * b * 1.36 <= cy + chh - 14) break; } g.fillStyle = '#33474f'; y0 += 8; q3.forEach(function (l) { g.fillText(l, 76, y0); y0 += b * 1.36; }); g.restore();
  // avance
  var tt = total(T); g.fillStyle = 'rgba(13,116,128,.2)'; redondo(g, 60, 1234, CW - 120, 8, 4); g.fill(); g.fillStyle = '#0d7480'; redondo(g, 60, 1234, Math.max(8, (CW - 120) * Math.min(1, t / tt)), 8, 4); g.fill();
  return n;
}

// ---------- ventana ----------
function tipoVideo() { return typeof MediaRecorder === 'undefined' ? '' : ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].filter(function (t) { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } })[0] || ''; }
var ACT = null;
function abrir() {
  var G = null, IM = {}, st = { t: 0, on: false, raf: 0, last: 0, rec: null, nom: false }, cv = null, g = null;
  function usadas() { return G.E.filter(function (e) { return !e.off; }); }
  function rearmar() { st.T = tiempos(usadas()); if (st.t > total(st.T)) st.t = 0; }
  function pinta() { if (!g || !st.T || !st.T.length) return; var n = cuadro(g, st.T, st.t, IM), id = st.T[n].e.id; if (id !== st.id) { st.id = id; Array.prototype.forEach.call(W.box.querySelectorAll('.plesc'), function (x) { x.classList.toggle('on', +x.getAttribute('data-i') === id); }); } }
  function tick(now) { if (!st.on) return; var dt = Math.min(.25, (now - st.last) / 1000); st.last = now; st.t += dt; var fin = total(st.T); if (st.t >= fin) { st.t = fin - .01; pinta(); parar(true); return; } pinta(); st.raf = requestAnimationFrame(tick); }
  function andar() { if (st.on || !st.T.length) return; if (st.t >= total(st.T) - .05) st.t = 0; st.on = true; st.last = performance.now(); st.raf = requestAnimationFrame(tick); ui(); }
  function parar(fin) { st.on = false; cancelAnimationFrame(st.raf); if (st.rec && fin) setTimeout(function () { if (st.rec) st.rec.stop(); }, 350); ui(); }
  function ui() { var b = W && W.box.querySelector('.plplay'); if (b) b.textContent = st.on ? '❚❚ Pausa' : '▶ Ver la película'; var s = W && W.box.querySelector('.plsave'); if (s) { s.textContent = st.rec ? 'Grabando… no cambies de pestaña' : 'Guardar video'; s.disabled = !!st.rec; } if (W) W.box.classList.toggle('grab', !!st.rec); }
  function oculto() { if (!st.rec) return; if (document.hidden) { try { st.rec.pause(); } catch (e) { } st.on = false; cancelAnimationFrame(st.raf); } else { try { st.rec.resume(); } catch (e) { } st.on = true; st.last = performance.now(); st.raf = requestAnimationFrame(tick); } }
  function grabar() {
    var ty = tipoVideo(); if (!ty || !cv.captureStream) { toast('Este navegador no puede guardar el video. Se puede ver aquí, en pantalla completa.', 7000); return; }
    parar(); st.t = 0; pinta(); var ch = [], R; try { R = new MediaRecorder(cv.captureStream(30), { mimeType: ty, videoBitsPerSecond: 3500000 }); } catch (e) { toast('No se pudo grabar el video en este equipo'); return; }
    var bien = true; R.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); }; R.onerror = function () { bien = false; };
    R.onstop = function () {
      st.rec = null; if (!W) return; ui(); if (!bien || !ch.length || st.cancel) { if (!st.cancel) toast('No se pudo grabar el video en este equipo'); st.cancel = false; return; }
      var ext = /mp4/.test(ty) ? 'mp4' : 'webm', b = new Blob(ch, { type: ty.split(';')[0] }), a = mk('a'); api._ult = { ext: ext, bytes: b.size, seg: total(st.T) }; a.href = URL.createObjectURL(b); a.download = 'Mi examen.' + ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      toast(ext === 'mp4' ? 'Video guardado. Contiene datos de salud: entrégalo solo al paciente.' : 'Video guardado en formato .webm: puede no abrir en iPhone. Con Chrome o Edge actualizados sale en .mp4.', 9000);
    };
    st.rec = R; R.start(1000); andar(); ui();
  }
  var W = U.ventana({ cls: 'plov', titulo: 'La película del paciente', sub: 'Su examen, contado en palabras simples', ico: ICO, cuerpo: function (bx, win) {
    W = win; if (!G) G = guion('');
    if (G.av.length) { var a = mk('div', 'plav'); a.appendChild(mk('b', null, 'Conversa esto en persona')); a.appendChild(mk('span', null, G.av.join(', ') + '. Esa escena está apagada: la película no lo anuncia por ti.')); bx.appendChild(a); }
    var gr = mk('div', 'plg'), iz = mk('div', 'plv'), de = mk('div', 'pll'); gr.appendChild(iz); gr.appendChild(de); bx.appendChild(gr);
    cv = mk('canvas', 'plcv'); cv.width = CW; cv.height = CH; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Película del examen. El texto de cada escena está en la lista.'); cv.onclick = function () { if (st.rec) return; if (st.on) parar(); else andar(); }; g = cv.getContext('2d'); iz.appendChild(cv);
    var bt = mk('div', 'plbt'); bt.appendChild(btn('primary plplay vtfoco', '▶ Ver la película', 'Reproducir o pausar', function () { if (st.rec) return; if (st.on) parar(); else andar(); })); if (cv.requestFullscreen) bt.appendChild(btn('', 'Pantalla completa', 'Para verla con el paciente', function () { cv.requestFullscreen().then(andar, function () { }); })); bt.appendChild(btn('plsave', 'Guardar video', 'Queda en este equipo. La app no lo envía a nadie.', grabar)); iz.appendChild(bt);
    var p = U.patient ? U.patient() : {}, n1 = String(p.nombre || '').trim().split(/\s+/)[0]; if (has(n1)) { var l = mk('label', 'plnom'), c = mk('input'); c.type = 'checkbox'; c.checked = st.nom; c.onchange = function () { if (st.rec) { c.checked = st.nom; return; } st.nom = c.checked; var t0 = guion(st.nom ? n1 : '').E[0]; G.E[0].tit = t0.tit; rearmar(); st.t = 0; win.draw(); }; l.appendChild(c); l.appendChild(mk('span', null, 'Mostrar el nombre de pila')); iz.appendChild(l); }
    iz.appendChild(mk('p', 'bpnote', 'El video contiene datos de salud. La app no lo guarda ni lo envía: entrégalo solo al paciente.'));
    de.appendChild(mk('h3', null, 'Revisa las escenas')); de.appendChild(mk('p', 'bpnote', 'Puedes corregir el texto o apagar una escena. No cambia el informe.'));
    G.E.forEach(function (e) {
      var r = mk('div', 'plesc' + (e.off ? ' off' : '') + (e.grave ? ' grave' : '')); r.setAttribute('data-i', e.id); var ck = mk('input'), tx = mk('div'); ck.type = 'checkbox'; ck.checked = !e.off; ck.setAttribute('aria-label', 'Incluir «' + e.tit + '»'); ck.onchange = function () { if (st.rec) { ck.checked = !e.off; return; } e.off = !ck.checked; r.classList.toggle('off', e.off); parar(); rearmar(); pinta(); };
      ['tit', 'txt'].forEach(function (k) { var d = mk(k === 'tit' ? 'input' : 'textarea', 'pl' + k); d.value = e[k]; d.setAttribute('aria-label', k === 'tit' ? 'Título' : 'Texto'); if (k === 'txt') d.rows = 2; d.oninput = function () { if (st.rec) { d.value = e[k]; return; } e[k] = d.value; if (st.on) parar(); rearmar(); var s = st.T.filter(function (x) { return x.e === e; })[0]; if (s) st.t = s.a + Math.min(s.d - .1, 2); pinta(); }; d.onfocus = function () { if (st.rec) return; var s = st.T && st.T.filter(function (x) { return x.e === e; })[0]; if (s && !st.on) { st.t = s.a + Math.min(s.d - .1, 2); pinta(); } }; tx.appendChild(d); });
      r.appendChild(ck); r.appendChild(tx); de.appendChild(r);
    });
    rearmar(); Promise.all(kinds().map(function (k) { return imagen(k).then(function (i) { IM[k] = i; }); })).then(function () { st.listo = true; if (!st.on) { if (!st.t) st.t = .9; pinta(); } }, function (e) { console.error('pelicula', e); toast('No se pudo dibujar el mapa para la película'); });
  }, alCerrar: function () { st.cancel = !!st.rec; var r = st.rec; parar(); document.removeEventListener('visibilitychange', oculto); W = null; ACT = null; if (r) try { r.stop(); } catch (e) { } } });
  document.addEventListener('visibilitychange', oculto);
  ACT = { ir: function (t) { parar(); st.t = t; pinta(); }, st: st, grabar: grabar }; return ACT;
}
// ---------- entrada: en «Más», junto a Copiar y a Imprimir o PDF ----------
function boton() {
  var l = document.querySelector('#pvbar .pvlist'); if (!l || l.querySelector('.plbtn')) return; var b = mk('button', 'pvi plbtn'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.innerHTML = ICO + 'Película para el paciente'; b.title = 'Recorrido animado de este examen en palabras simples, para verlo en la consulta o guardarlo como video'; b.onclick = function () { abrir(); }; l.appendChild(b);
}
(function espera() { var bar = document.getElementById('pvbar'); if (!bar || !bar.firstChild) return setTimeout(espera, 60); boton(); try { new MutationObserver(boton).observe(bar, { childList: true }); } catch (e) { } })();
var api = window.EndoPelicula = { alcance: alcance, open: abrir, guion: guion, tiempos: tiempos, total: total, tipo: tipoVideo, act: function () { return ACT; } };

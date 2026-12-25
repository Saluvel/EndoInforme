/* ===== metas.js — «Metas de calidad» de la EDA y de la colonoscopia, con la literatura que las avala (Lucho, 25-12-2026) =====
   Enlace en la tarjeta de datos de cada examen; abre una caja que solo informa: no escribe nada en el informe.
   Cada cifra se leyó en su fuente. Lo que solo se pudo confirmar en el resumen de una guía va sin porcentaje.
   API: window.EndoMetas.open('eda' | 'colono'). */
var U = window.EndoUI; if (!U || !U.ventana) return;
var mk = U.ventana.mk;
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>';
// lit: [autores y título, revista, DOI, qué aporta]; metas: [meta, cifra, detalle, [n.º de referencia]]
var DAT = {
  colono: {
    t: 'colonoscopia', nota: 'Las metas de detección, retiro e intubación son del endoscopista (sobre todos sus exámenes), no de un examen aislado.',
    g: [
      ['Las prioritarias', [
        ['Detección de adenomas (ADR)', '≥ 35 %', 'Colonoscopias con al menos un adenoma en la histología, desde los 45 años. Mínimo europeo: ≥ 25 %', [1, 2, 4, 5]],
        ['Detección de lesiones serradas sésiles', '≥ 6 %', 'Colonoscopias con al menos una lesión serrada sésil, desde los 45 años', [1, 6]],
        ['Intubación cecal con foto', '≥ 95 %', 'Fotografiar los reparos del ciego. Mínimo europeo: ≥ 90 %', [1, 2]],
        ['Preparación adecuada', '≥ 90 %', 'Boston ≥ 2 en cada segmento', [1, 2]],
        ['Intervalo de control según guías', '≥ 90 %', 'Tras la histología y en el tamizaje de riesgo promedio', [1]]]],
      ['Durante el examen', [
        ['Tiempo de retiro', 'Promedio ≥ 8 min', 'En colonoscopias normales sin biopsias ni polipectomía', [1, 7]],
        ['Adenomas por colonoscopia', '≥ 0,6', 'Total de adenomas dividido por el total de colonoscopias', [1]],
        ['ADR con test fecal positivo', '≥ 50 %', 'Se calcula aparte del tamizaje primario', [1]],
        ['Asa fría en lesiones de 4 a 9 mm', '≥ 90 %', '', [1]]]],
      ['En el informe', [
        ['Tamaño, forma, ubicación y método de resección', '≥ 98 %', 'De cada lesión', [1]],
        ['Indicación apropiada registrada', '≥ 95 %', '', [1]],
        ['Puntaje de actividad en colitis ulcerosa y en Crohn', '≥ 90 %', '', [1]],
        ['Registro de eventos adversos', '≥ 95 %', 'Eventos graves', [1]],
        ['Insuflación con CO₂', 'Registrarla', 'Sin porcentaje: solo se confirmó en el resumen de la guía', [3]]]]],
    lit: [
      ['Rex DK, et al. Quality indicators for colonoscopy (ACG/ASGE)', 'Am J Gastroenterol 2024;119:1754-80', '10.14309/ajg.0000000000002972', 'Guía. Fija las metas vigentes en Estados Unidos'],
      ['Kaminski MF, et al. Performance measures for lower gastrointestinal endoscopy (ESGE)', 'Endoscopy 2017;49:378-97', '10.1055/s-0043-103411', 'Guía. Fija los mínimos europeos'],
      ['Bugajski M, et al. Performance measures for lower gastrointestinal endoscopy, actualización 2026 (ESGE)', 'Endoscopy 2026', '10.1055/a-3007-8875', 'Guía. Reemplaza la detección de pólipos por la de pólipos serrados proximales y prefiere asa fría en < 10 mm'],
      ['Corley DA, et al. Adenoma detection rate and risk of colorectal cancer and death', 'N Engl J Med 2014;370:1298-306', '10.1056/NEJMoa1309086', '314.872 colonoscopias: cada punto más de ADR se asoció a 3 % menos de cáncer de intervalo'],
      ['Kaminski MF, et al. Quality indicators for colonoscopy and the risk of interval cancer', 'N Engl J Med 2010;362:1795-803', '10.1056/NEJMoa0907667', '45.026 personas: más cáncer de intervalo con ADR menor de 20 %'],
      ['van Toledo DEFWM, et al. Serrated polyp detection and risk of interval post-colonoscopy colorectal cancer', 'Lancet Gastroenterol Hepatol 2022;7:747-54', '10.1016/S2468-1253(22)00090-5', '277.555 colonoscopias: cada punto más de detección de serrados proximales se asoció a 7 % menos de cáncer de intervalo'],
      ['Shaukat A, et al. Longer withdrawal time is associated with a reduced incidence of interval cancer', 'Gastroenterology 2015;149:952-7', '10.1053/j.gastro.2015.06.044', '76.810 colonoscopias: con retiro promedio < 6 min, 2,3 veces más cáncer de intervalo']]
  },
  eda: {
    t: 'endoscopia digestiva alta', nota: 'Los porcentajes son del endoscopista o de la unidad (sobre todos sus exámenes), no de un examen aislado.',
    g: [
      ['Las prioritarias', [
        ['Fotografías de los reparos y de toda lesión', '> 90 %', 'Esófago, unión esofagogástrica, cardias y fondo, cuerpo, incisura, antro y píloro, segunda porción duodenal', [1, 2]],
        ['Esofagitis erosiva con clasificación de Los Ángeles', '> 98 %', '', [1]],
        ['Barrett con clasificación de Praga', '> 95 %', 'Y documentar al menos 1 cm de mucosa columnar antes de tomar biopsias', [1]],
        ['Úlcera con sus estigmas (Forrest)', '> 98 %', '', [1]],
        ['Tratamiento endoscópico de la úlcera de alto riesgo', '> 90 %', 'Y registrar si se logró la hemostasia (> 90 %)', [1]],
        ['Inhibidor de bomba en dosis alta tras la hemostasia', '> 95 %', '', [1]],
        ['Biopsias gástricas sistemáticas en alto riesgo', '> 90 %', 'Sospecha de lesiones premalignas o alto riesgo de cáncer gástrico', [1, 3]]]],
      ['Durante el examen', [
        ['Tiempo de inspección', '≥ 7 min', 'Desde la intubación hasta la extubación', [2, 4]],
        ['Visibilidad de la mucosa', 'Usar un puntaje', 'Sin porcentaje: solo se confirmó en el resumen de la guía', [2]],
        ['Ayuno', '≥ 2 h líquidos, ≥ 6 h sólidos', '', [2]],
        ['Barrett: inspección', '≥ 1 min por cm', 'Con cromoendoscopia y biopsias según Seattle', [2]],
        ['Cromoendoscopia en lesiones gástricas premalignas', '> 90 %', 'Virtual, con endoscopio de alta definición', [1, 3]]]],
      ['Biopsias y control', [
        ['Disfagia sin causa evidente', '> 90 %', 'Al menos 6 biopsias de esófago, de 2 niveles o más', [1]],
        ['Sospecha de enfermedad celíaca', '> 98 %', 'Al menos 4 biopsias de duodeno, una de ellas del bulbo', [1]],
        ['Barrett: protocolo de Seattle', '> 90 %', '4 cuadrantes cada 2 cm; las lesiones visibles, en frasco aparte', [1]],
        ['Úlcera gástrica biopsiada o con control planificado', '> 80 %', '', [1]],
        ['Esofagitis C o D: repetir la EDA', '> 90 %', '', [1]],
        ['Atrofia o metaplasia avanzada: EDA de alta calidad', 'Cada 3 años', 'Desde Kimura C-3, EGGIM ≥ 5 u OLGA/OLGIM III-IV', [3]]]]],
    lit: [
      ['Yadlapati R, et al. Quality indicators for upper GI endoscopy (ACG/ASGE)', 'Gastrointest Endosc 2025;101:236-60', '10.1016/j.gie.2024.08.023', 'Guía. Fija las metas vigentes en Estados Unidos'],
      ['Areia M, et al. Performance measures for upper gastrointestinal endoscopy, actualización 2025 (ESGE)', 'Endoscopy 2025;57:1268-97', '10.1055/a-2674-4912', 'Guía. Ayuno, tiempo de inspección, fotos y puntaje de visibilidad'],
      ['Dinis-Ribeiro M, et al. MAPS III: management of epithelial precancerous conditions and early neoplasia of the stomach', 'Endoscopy 2025;57:504-54', '10.1055/a-2529-5025', 'Guía. Biopsias, estadificación y vigilancia de atrofia y metaplasia'],
      ['Teh JL, et al. Longer examination time improves detection of gastric cancer during diagnostic upper gastrointestinal endoscopy', 'Clin Gastroenterol Hepatol 2015;13:480-7', '10.1016/j.cgh.2014.07.059', '837 pacientes: con más de 7 min de promedio se detectaron más lesiones gástricas de alto riesgo']]
  }
};
function abrir(e, doi) { // en la app de escritorio lo abre el sistema; en la web es un enlace normal
  var T = window.__TAURI_INTERNALS__; if (!T || !T.invoke) return;
  e.preventDefault(); T.invoke('abrir_url', { url: 'https://doi.org/' + doi }).catch(function () { try { U.rapido.toast('No se pudo abrir. DOI: ' + doi); } catch (x) { } });
}
function nb(t) { return String(t).replace(/([≥<>]) (\d)/g, '$1\u00a0$2').replace(/(\d) (%|min\b|h\b|mm\b|cm\b)/g, '$1\u00a0$2'); }
function open(ex) {
  var D = DAT[ex]; if (!D) return;
  U.ventana({ cls: 'metov', titulo: 'Metas de calidad', ico: ICO, sub: D.t.charAt(0).toUpperCase() + D.t.slice(1) + ', con la literatura que las avala',
    cuerpo: function (box) {
      box.appendChild(mk('p', 'metnota', D.nota));
      D.g.forEach(function (g) {
        var s = mk('section', 'metg'); s.appendChild(mk('h3', null, g[0])); var ul = mk('ul', 'metl');
        g[1].forEach(function (m) {
          var li = mk('li'), a = mk('div', 'metq'), n = mk('b', null, nb(m[0])); a.appendChild(n);
          if (m[2]) a.appendChild(mk('span', null, nb(m[2]))); li.appendChild(a); li.appendChild(mk('div', 'metv', nb(m[1])));
          var r = mk('div', 'metr'); m[3].forEach(function (k) {
            var b = mk('button', 'metn', String(k)); b.type = 'button'; b.title = D.lit[k - 1][0]; b.setAttribute('aria-label', 'Ver la referencia ' + k);
            b.onclick = function () { var L = box.querySelectorAll('.metlit li'), t = L[k - 1]; Array.prototype.forEach.call(L, function (x) { x.classList.remove('on'); }); t.classList.add('on'); t.scrollIntoView({ block: 'center' }); try { t.querySelector('a').focus({ preventScroll: true }); } catch (e) { } };
            r.appendChild(b);
          }); li.appendChild(r); ul.appendChild(li);
        }); s.appendChild(ul); box.appendChild(s);
      });
      var L = mk('section', 'metg metlit'); L.appendChild(mk('h3', null, 'Literatura')); var ol = mk('ol');
      D.lit.forEach(function (x) {
        var li = mk('li'); li.appendChild(mk('b', null, x[0] + '.')); li.appendChild(mk('span', 'metj', x[1] + '.')); li.appendChild(mk('span', 'metp', x[3] + '.'));
        var a = mk('a', null, 'doi.org/' + x[2]); a.href = 'https://doi.org/' + x[2]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.addEventListener('click', function (e) { abrir(e, x[2]); }); li.appendChild(a); ol.appendChild(li);
      }); L.appendChild(ol); box.appendChild(L);
    } });
}
function draw() {
  [['eda_datos', 'eda'], ['col_datos', 'colono']].forEach(function (p) {
    var hd = document.querySelector('#sec-' + p[0] + '>.hd'); if (!hd || hd.querySelector('.metlink')) return;
    var b = mk('button', 'metlink', 'Metas de calidad'); b.type = 'button'; b.title = 'Metas de calidad de la ' + DAT[p[1]].t + ' y la literatura que las avala'; b.onclick = function (e) { e.stopPropagation(); open(p[1]); };
    var sp = hd.querySelector('.sp'); hd.insertBefore(b, sp ? sp.nextSibling : null);
  });
}
document.addEventListener('endo:refresh', function () { try { draw(); } catch (e) { console.error('metas', e); } });
window.EndoMetas = { open: open, data: DAT };

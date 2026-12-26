/* ===== tutoriales.js — «Ver cómo funciona» (v1.2.80) =====
   Cada ejemplo NO es un video: es EndoInforme de verdad, abierto en chico dentro de un marco aislado (iframe srcdoc con
   sandbox, origen opaco), con un informe inventado y un dedo que va tocando. Por eso no pesa, funciona sin internet y
   siempre muestra la función tal como quedó. El marco no puede leer ni escribir el informe, los datos ni las fotos de
   quien mira: tiene su propia memoria, que muere al cerrarlo (ver el primer <script> de template.html).
   EndoUI.tutor = { abre(id?), boton(id, corto?), lista } */
var U = window.EndoUI; if (!U || !U.rapido) return;
var DOC = document, YO = DOC.currentScript;

// ---------- lo que se muestra: título, qué hace y sus pasos ----------
// w: ancho del marco en pantallas grandes (sin w: siempre como teléfono)
var T = [
  { id: 'lapiz', n: 'Lápiz y tinta', d: 'Lo que la app supone va en gris. Lo tuyo, en tinta.', donde: 'En la hoja del informe', p: ['Lo gris con puntitos lo puso la app por costumbre. Tú no lo has dicho.', 'Tócalo y elige lo que viste.', 'Ya es tuyo: queda en tinta, igual que el resto.'] },
  { id: 'hoja', n: 'La hoja se toca', d: 'Cambia un dato tocándolo en el mismo informe.', donde: 'En la hoja del informe', p: ['Toca la medida en la hoja.', 'Escribe la nueva y Enter: cambian la frase y la conclusión.', 'También la forma: aquí pasa de sésil a plano elevado.'] },
  { id: 'trazo', n: 'Un solo trazo', d: 'Contesta todo lo que falta sin levantar el dedo.', donde: 'Al copiar, si falta algún dato', p: ['Al copiar, la app junta lo que falta.', 'Pasa por las respuestas en un solo trazo, sin levantar el dedo ni el mouse.', 'Lo que elegiste ya está en el informe.'] },
  { id: 'boton', n: 'El botón que sabe', d: 'Te dice cuánto falta y te lleva a cada dato.', donde: 'El botón de copiar', p: ['El botón cuenta los datos que faltan.', 'Tócalo y contéstalos ahí mismo.', 'Con lo último, se copia solo y te dice a qué hora.'] },
  { id: 'mesa', n: 'Informe estacionado', d: 'Empieza otro sin perder el que dejaste a medias.', donde: 'Abajo del editor, cuando hay uno pendiente', p: ['Tienes una colonoscopia a medias y llega una EDA.', 'Empiezas la EDA. La colonoscopia queda estacionada abajo, con lo que le falta.', 'La tocas y sigues donde ibas.'] },
  { id: 'tablero', n: 'Tablero de pólipos', d: 'Un toque es un pólipo, con su sitio y su tamaño.', donde: 'En la tarjeta de un pólipo, botón «Tablero»', p: ['A lo ancho va el sitio. A lo alto, el tamaño.', 'Un toque pone un pólipo.', 'Si te equivocaste, lo arrastras.', 'Al terminar, cada uno queda en el informe con su número.'] },
  { id: 'borde', n: 'El borde se arrastra', d: 'Praga y Kimura se dibujan con el dedo.', donde: 'En la tarjeta de Barrett o de atrofia, botón «En el mapa»', p: ['Este es el borde del Barrett, sobre el esófago.', 'Arrastra la lengüeta: sube la M.', 'Arrastra el borde parejo: sube la C, y la M nunca queda bajo ella.'] },
  { id: 'hilos', n: 'Fotos con hilo', d: 'Cada foto amarrada al sitio donde la tomaste.', donde: 'En Fotos, vista «En el órgano»', a: 780, p: ['Tus fotos esperan abajo.', 'Lleva cada una a su sitio en el órgano.', 'Si tocas un hallazgo, la foto queda como suya.'] },
  { id: 'entredos', n: 'Entre dos', d: '¿Is o IIa? Mira cómo se pasa de uno al otro.', donde: 'En las escalas, el deslizador junto a los grados', p: ['Cuando dudes entre dos grados, abre la comparación.', 'Desliza: el dibujo cambia de a poco y se lee qué los separa.', 'Usa el que más se parezca.'] },
  { id: 'lugares', n: 'Un toque, cuatro lugares', d: 'Mira dónde cae lo que acabas de agregar.', donde: 'Siempre, al agregar un hallazgo', w: 860, h: 620, p: ['Agregas un pólipo.', 'En el mismo instante aparece en el mapa, en la frase, en la conclusión y en los frascos.', 'Agregas otro y se ordena con el primero.'] },
  { id: 'sala', n: 'La cuenta de la sala', d: 'Cuenta clips, bandas y dosis mientras se usan.', donde: 'En Modo sala', p: ['Durante el examen, un toque es una ampolla de adrenalina.', 'Otro, un clip. El total va quedando escrito.', 'Al final marcas si paró de sangrar.'] },
  { id: 'preguntan', n: 'Te van a preguntar', d: 'Lo que el cirujano va a querer saber.', donde: 'Bajo la hoja, cuando hay una neoplasia', p: ['Hay un cáncer de recto. La app reúne lo que te van a preguntar.', 'La distancia se marca sobre el dibujo.', 'Contestas el resto con un toque.'] },
  { id: 'corrigen', n: 'Lo que me corrigen', d: 'El supervisor corrige y tú ves qué cambió.', donde: 'Con la bitácora activa', p: ['Tu supervisor pasa a revisar.', 'Cambia un dato: queda señalado lo que habías puesto.', 'Aprueba, y tú sabes en qué te corrigen.'] },
  { id: 'vivo', n: 'Informe vivo', d: 'Un código en el papel que abre el mapa del examen.', donde: 'Al pie de la hoja impresa', p: ['La hoja impresa lleva este código. No trae nombre ni RUT.', 'Al leerlo con el teléfono se abre el mapa del examen.', 'Y cada hallazgo, en su sitio.'] },
  { id: 'primer', n: 'El primer minuto', d: 'Pega un informe tuyo y míralo ordenado.', donde: 'En Plantillas, «Traer mi informe»', p: ['Pegas un informe ya escrito, tal como lo escribes siempre.', 'La app lo lee y marca lo que entendió.', 'Lo que no quedó claro te lo pregunta, nunca lo adivina.'] },
  { id: 'luz', n: 'La luz al cerrar', d: 'El examen recorrido, con lo que encontraste.', donde: 'Después de copiar', p: ['Terminaste y copiaste el informe.', 'La luz recorre el colon y va encendiendo tus hallazgos.', 'En la EDA hace lo mismo.'] }
];
function de(id) { return T.filter(function (t) { return t.id === id; })[0]; }

// ===================================================================================================================
// A) DENTRO DEL MARCO: la app ya arrancó con su memoria propia; aquí se mueve el dedo
// ===================================================================================================================
if (window.ENDO_DEMO) {
  U.tutor = { boton: function () { return null; }, visto: function () { return true; }, lista: T }; // sin «Ver cómo funciona» dentro del ejemplo
  var O = window.ENDO_DEMO, quieto = !!O.q, rap = O.v || 1, pausa = false, espera = null, dedo = null, ult = [window.innerWidth / 2, window.innerHeight * .8], cap = null;
  var di = function (m) { m.endodemo = O.k; try { window.parent.postMessage(m, '*'); } catch (e) { } };
  window.addEventListener('message', function (e) { if (e.source !== window.parent || !e.data || !e.data.endodemo) return; if (e.data.a === 'sigue') { pausa = false; if (espera) { var f = espera; espera = null; f(); } } if (e.data.a === 'pausa') pausa = true; });
  // esperar (la pausa detiene el reloj)
  var w = function (ms) { return new Promise(function (r) { var q = ms / rap, t = Date.now(), f = function () { var a = Date.now(); if (!pausa) q -= a - t; t = a; if (q <= 0) r(); else setTimeout(f, Math.min(Math.max(q, 4), 60)); }; f(); }); };
  var hasta = function (f, ms) { var t = (ms || 5000) / 40; /* en vueltas, no en reloj: con la pestaña oculta el navegador frena los relojes */ return new Promise(function (r, no) { (function g() { var x = null; try { x = f(); } catch (e) { } if (x) return r(x); if (--t < 0) return no(new Error('no llegó: ' + String(f).slice(0, 90))); setTimeout(g, 40); })(); }); };
  var Q = function (s, o) { return (o || DOC).querySelector(s); }, QA = function (s, o) { return [].slice.call((o || DOC).querySelectorAll(s)); }, ve = function (e) { return !!(e && e.getClientRects().length); };
  var con = function (s, re, o) { return QA(s, o).filter(function (e) { return ve(e) && re.test(e.textContent); })[0]; };
  var pon = function (x, y, ap) { if (!dedo) { dedo = DOC.createElement('div'); dedo.id = 'tutdedo'; DOC.documentElement.appendChild(dedo); } dedo.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (ap ? .8 : 1) + ')'; dedo.className = ap ? 'si ap' : 'si'; };
  var ir = async function (x, y) { if (quieto) { pon(x, y); ult = [x, y]; return; } var a = ult, d = Math.hypot(x - a[0], y - a[1]), ms = Math.min(620, 220 + d * .9) / rap, t0 = performance.now(); for (;;) { var k = Math.min(1, (performance.now() - t0) / ms), q = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; pon(a[0] + (x - a[0]) * q, a[1] + (y - a[1]) * q); if (k >= 1) break; await new Promise(function (r) { setTimeout(r, 12); }); } ult = [x, y]; };
  var centro = function (e) { var r = e.getClientRects()[0] || e.getBoundingClientRect(); if (e.getClientRects().length < 2) r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  var muestra = async function (e, al) { // deja a la vista lo que se va a tocar
    var r = e.getBoundingClientRect(), H = window.innerHeight; if (r.top > 70 && r.bottom < H - 80 && !al) return; e.scrollIntoView({ block: al || 'center', behavior: quieto ? 'auto' : 'smooth' }); var p = NaN, c = 0; for (var i = 0; i < 40 && c < 3; i++) { await w(50 * rap); var n = e.getBoundingClientRect().top; c = n === p ? c + 1 : 0; p = n; } // quieta de verdad: en un equipo lento el deslizamiento tarda en partir
  };
  var ev = function (e, t, x, y, b) { var P = /^pointer/.test(t) ? window.PointerEvent || window.MouseEvent : window.MouseEvent; e.dispatchEvent(new P(t, { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: b ? 1 : 0, pointerId: 1, isPrimary: true, pointerType: 'mouse', detail: 1 })); };
  Element.prototype.setPointerCapture = function () { cap = this; }; Element.prototype.releasePointerCapture = function () { cap = null; }; Element.prototype.hasPointerCapture = function () { return cap === this; };
  var toca = async function (e, ms) {
    var p; if (Array.isArray(e)) p = e; else { if (typeof e === 'string') { var s = e; e = await hasta(function () { return QA(s).filter(ve)[0]; }); } await muestra(e); p = centro(e); }
    await ir(p[0], p[1]); await w(quieto ? 0 : 130); if (!Array.isArray(e)) { p = centro(e); }
    var t = DOC.elementFromPoint(p[0], p[1]); if (!t || t === dedo) t = Array.isArray(e) ? DOC.body : e; if (!Array.isArray(e) && !e.contains(t) && !t.contains(e)) t = e;
    pon(p[0], p[1], 1); ev(t, 'pointerdown', p[0], p[1], 1); ev(t, 'mousedown', p[0], p[1], 1); await w(quieto ? 0 : 90); ev(cap || t, 'pointerup', p[0], p[1]); cap = null; ev(t, 'mouseup', p[0], p[1]); if (t.isConnected) (t.click ? t.click() : ev(t, 'click', p[0], p[1])); pon(p[0], p[1]); await w(ms == null ? 450 : ms);
  };
  var arrastra = async function (L, ms) { // L puede ser una función: se vuelve a medir justo antes de apretar
    var fL = typeof L === 'function' ? L : null; if (fL) L = fL(); await ir(L[0][0], L[0][1]); if (fL) L = fL(); await w(quieto ? 0 : 120); var a = L[0], t = DOC.elementFromPoint(a[0], a[1]) || DOC.body; pon(a[0], a[1], 1); ev(t, 'pointerdown', a[0], a[1], 1); ev(t, 'mousedown', a[0], a[1], 1); await w(quieto ? 0 : 90);
    for (var i = 1; i < L.length; i++) { var b = L[i], n = quieto ? 6 : Math.max(5, Math.round((ms || 900) / rap / (L.length - 1) / 16)); for (var j = 1; j <= n; j++) { var k = j / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; ev(cap || DOC.elementFromPoint(x, y) || t, 'pointermove', x, y, 1); pon(x, y, 1); await new Promise(function (r) { setTimeout(r, quieto ? 4 : 14); }); while (pausa) await new Promise(function (r) { setTimeout(r, 60); }); } a = b; }
    await w(quieto ? 0 : 110); var u = cap || DOC.elementFromPoint(a[0], a[1]) || t; ev(u, 'pointerup', a[0], a[1]); ev(u, 'mouseup', a[0], a[1]); cap = null; pon(a[0], a[1]); ult = a; await w(300);
  };
  var escribe = async function (i, t) { i.focus(); i.value = ''; for (var k = 0; k < t.length; k++) { i.value += t[k]; i.dispatchEvent(new Event('input', { bubbles: true })); await w(170); } };
  var tecla = function (e, k) { ['keydown', 'keyup'].forEach(function (t) { e.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true })); }); };
  var fuera = function () { if (dedo) dedo.className = ''; };
  // informes inventados de partida
  var nuevo = async function (ex) { U.loadNormal(ex); U.hideHome(); await w(60); };
  var S = function () { return U.state().sections; };
  var agrega = function (sec, fid, v) { var A = S()[sec].findings.length; U.addFinding(sec, fid, true, true); var F = S()[sec].findings; if (F.length > A) Object.assign(F[F.length - 1].v, v || {}); U.rapido.renderAll(); return F[F.length - 1]; };
  var papel = function () { if (window.innerWidth < 821) U.mapa.mview('pv'); }, tarjetas = function () { QA('.sec').forEach(function (s) { s.classList.remove('collapsed'); }); };
  var campo = function (fi, id) { return QA('.fld').filter(function (x) { return x._v === fi.v && x._fd && x._fd.id === id && ve(x); })[0]; };
  var foto = async function (n) { // fotos dibujadas: un túnel rosado, no son de nadie
    var L = [], H = [14, 8, 12, 6]; for (var i = 0; i < n; i++) { var c = DOC.createElement('canvas'), x = c.getContext('2d'); c.width = 480; c.height = 360; x.fillStyle = '#000'; x.fillRect(0, 0, 480, 360); var g = x.createRadialGradient(248, 188, 14, 240, 180, 220); [[0, 8], [.25, 34], [.8, 60], [1, 40]].forEach(function (s) { g.addColorStop(s[0], 'hsl(' + H[i % 4] + ',55%,' + s[1] + '%)'); }); x.fillStyle = g; x.beginPath(); x.arc(240, 180, 172, 0, 7); x.fill(); for (var k = 0; k < 4; k++) { x.strokeStyle = 'rgba(255,225,205,.35)'; x.lineWidth = 7; x.beginPath(); x.ellipse(244, 184, 60 + k * 31, 46 + k * 27, .3 * i, .4, 5.6); x.stroke(); }
      L.push(new File([await new Promise(function (r) { c.toBlob(r, 'image/jpeg', .85); })], 'ejemplo' + (i + 1) + '.jpg', { type: 'image/jpeg' })); } return L; };

  // ---------- los guiones: antes() deja todo listo; pasos[i]() hace lo que dice el texto i ----------
  var G = {
    lapiz: { antes: async function () { await nuevo('eda'); var P = U.rapido.resolver({}); P.apply(P.resolve('ulcera duodenal forrest iia 12mm')[0]); papel(); await w(300); await muestra(await hasta(function () { return con('#paper .dz.lz', /anterior/); }), 'center'); },
      pasos: [async function () { var e = con('#paper .dz.lz', /anterior/), p = centro(e); await ir(p[0], p[1] + 26); await w(1500); },
        async function () { await toca(con('#paper .dz.lz', /anterior/), 800); await toca(await hasta(function () { return con('.dzg .chip', /posterior/i); }), 700); },
        async function () { fuera(); await w(1500); }] },
    hoja: { antes: async function () { await nuevo('colono'); agrega('colon', 'col_polipo', { loc: 'colon ascendente', size: 6 }); papel(); await w(300); await muestra(await hasta(function () { return con('#paper .dz', /^6mm/); }), 'center'); },
      pasos: [async function () { await w(500); await toca(con('#paper .dz', /^6mm/), 700); }, async function () { var i = await hasta(function () { return Q('.dzg input'); }); await escribe(i, '14'); await w(500); tecla(i, 'Enter'); await w(1300); },
        async function () { await toca(await hasta(function () { return con('#paper .dz', /0-Is\b/); }), 700); await toca(await hasta(function () { return con('.dzg .chip', /^0-IIa/); }), 600); fuera(); await w(1300); }] },
    trazo: { antes: async function () { await nuevo('eda'); var f = agrega('duodeno', 'hem_ulcera', { forrest: '', loc: '', size: '' }); f.ask = ['forrest', 'loc', 'size']; U.rapido.renderAll(); await w(200); },
      pasos: [async function () { U.hoja.copy(); await hasta(function () { return ve(Q('.guardov .dcrow')); }); await w(1300); },
        async function () { var L = QA('.guardov .dcrow').map(function (r) { var c = QA('.chip', r).filter(ve); return c.length ? centro(c[Math.min(1, c.length - 1)]) : null; }).filter(function (p) { return p && p[1] > 0 && p[1] < window.innerHeight - 30; }); await arrastra(L, 2000); await w(700); },
        async function () { fuera(); await w(1500); }] },
    boton: { antes: async function () { await nuevo('eda'); U.state()._rec = 1; /* sin la tarjeta de la luz, que taparía el botón */ var P = U.rapido.resolver({}); P.apply(P.resolve('ulcera gastrica forrest iii 10mm')[0]); await w(300); },
      pasos: [async function () { var b = botonCopia(); var p = centro(b); await ir(p[0], p[1]); await w(1500); }, async function () { await toca(botonCopia(), 900); for (var i = 0; i < 7; i++) { var r = QA('.guardov .dcrow').filter(function (x) { return ve(x) && !Q('.chip.on', x); })[0], c = r && (con('.chip', /^(Dispepsia|Negativo|No)$/, r) || QA('.chip', r).filter(ve)[0]); if (!c) break; await toca(c, 380); } await w(500); }, async function () { fuera(); await w(1700); }] },
    mesa: { antes: async function () { await nuevo('colono'); agrega('colon', 'col_polipo', { loc: 'ciego', size: 5 }); await w(200); },
      pasos: [async function () { await w(1500); }, async function () { U.loadNormal('eda'); U.hideHome(); await hasta(function () { return ve(Q('.mesac')); }); await w(1700); }, async function () { await toca('.mesac', 500); fuera(); await w(1500); }] },
    tablero: { antes: async function () { await nuevo('colono'); U.tablero.abre('colon', 'col_polipo'); await hasta(function () { return ve(Q('.tbtab')); }); await w(300); },
      pasos: [async function () { await w(1500); }, async function () { await toca(tb(1, 1), 500); await toca(tb(3, 0), 500); await toca(tb(5, 2), 500); }, async function () { await arrastra([tb(5, 2), tb(6, 4)], 800); await w(500); }, async function () { await toca('.tbpie .primary', 500); await toca(con('#mtabs button', /Informe/), 300); fuera(); await muestra(Q('#paper .cc') || Q('#paper .endblk'), 'center'); await w(1700); }] },
    borde: { antes: async function () { await nuevo('eda'); agrega('esofago', 'eso_barrett', { c: 1, m: 2 }); U.borde.abre('barrett'); await hasta(function () { return ve(Q('.bdesc')) && QA('.bdper').length > 2; }); await w(500); },
      pasos: [async function () { await w(1500); }, async function () { var H = Q('.bdesc').getBoundingClientRect().height, p = centro(QA('.bdper')[2]); await arrastra([p, [p[0] + 5, p[1] - H * .34]], 1400); await w(600); }, async function () { var H = Q('.bdesc').getBoundingClientRect().height, p = centro(QA('.bdper')[1]); await arrastra([p, [p[0], p[1] - H * .18]], 1100); fuera(); await w(1300); }] },
    hilos: { antes: async function () { await nuevo('eda'); agrega('estomago', 'hem_ulcera', { loc: 'antro', size: 10, forrest: 'III' }); await U.fotos.importFiles(await foto(4), { open: false }); U.fotos.open(); await w(300); (await hasta(function () { return Q('.fovs button[data-v="1"]'); })).click(); await hasta(function () { return ve(Q('.hlti')) && Q('.hlz[data-s="cuerpo"]'); }); await w(500); },
      pasos: [async function () { await w(1200); }, async function () { await arrastra([centro(Q('.hlti')), centro(Q('.hlz[data-s="cuerpo"]'))], 1000); await w(500); }, async function () { await toca(QA('.hlmk circle').filter(ve)[0], 700); await toca(Q('.hlz[data-s="bulbo"]'), 600); fuera(); await w(1200); }] },
    entredos: { antes: async function () { await nuevo('colono'); var f = agrega('colon', 'col_polipo', { loc: 'ciego', size: 8, paris: '0-Is' }); f._min = false; U.rapido.renderAll(); tarjetas(); if (window.innerWidth < 821) U.mapa.mview('ed'); await w(200); var c = await hasta(function () { return campo(S().colon.findings[0], 'paris'); }); await muestra(c, 'center'); },
      pasos: [async function () { await w(600); await toca(QA('.scl', campo(S().colon.findings[0], 'paris')).filter(ve)[0], 900); }, async function () { var r = (await hasta(function () { return Q('.edriel'); })).getBoundingClientRect(), y = r.top + 20; await arrastra([[r.left + r.width * .5, y], [r.left + r.width * .74, y], [r.left + r.width * .3, y], [r.left + r.width * .46, y]], 2800); await w(400); }, async function () { await toca('.edusar', 500); fuera(); await w(1200); }] },
    lugares: { antes: async function () { await nuevo('colono'); papel(); await w(300); },
      pasos: [async function () { await w(1000); }, async function () { suma('colon transverso', 6); await sitios(); }, async function () { suma('colon sigmoides', 9); await sitios(); }] },
    sala: { antes: async function () { U.sala.open('eda'); await w(400); U.sala.go('bulbo'); agrega('duodeno', 'hem_ulcera', { loc: 'bulbo cara anterior', forrest: 'Ib', size: 10, tx: ['adrenalina', 'clips'] }); await hasta(function () { return con('.sacf', /Adrenalina/); }); await w(300); },
      pasos: [async function () { for (var i = 0; i < 3; i++) await toca(Q('.btn.primary', con('.sacf', /Adrenalina/)), 260); await w(300); }, async function () { for (var i = 0; i < 2; i++) await toca(Q('.btn.primary', con('.sacf', /Hemoclips/)), 260); await w(500); }, async function () { await toca(await hasta(function () { return con('.sacf.res .chip', /Hemostasia lograda/); }), 500); fuera(); await w(1300); }] },
    preguntan: { antes: async function () { await nuevo('colono'); agrega('recto', 'col_neoplasia', {}); papel(); await muestra(await hasta(function () { return ve(Q('.pgdib svg')) && Q('.pgdib svg'); }), 'center'); },
      pasos: [async function () { await w(1500); }, async function () { await arrastra(function () { var r = Q('.pgdib svg').getBoundingClientRect(); return [[r.left + r.width * .15, r.top + 40], [r.left + r.width * .3, r.top + 40]]; }, 900); await w(500); }, async function () { var L = [/Pasó justo/, /^Distal/, /^2 ?cm/]; for (var i = 0; i < L.length; i++) { var c = con('.pgr .chip', L[i]); if (c) await toca(c, 700); } fuera(); await w(800); }] },
    corrigen: { antes: async function () { var id = 'local'; try { id = (window.EndoAcceso && EndoAcceso.activeId()) || 'local'; } catch (e) { } var u = {}; u[id] = { on: true, rol: 'sup', tutor: '' }; localStorage.setItem('endoinforme.v1.bitacora', JSON.stringify({ u: u })); await nuevo('colono'); var f = agrega('colon', 'col_polipo', { loc: 'colon sigmoides', size: 10, paris: '0-Is' }); f._min = false; U.rapido.renderAll(); tarjetas(); if (window.innerWidth < 821) U.mapa.mview('ed'); await w(200); var c = await hasta(function () { return campo(S().colon.findings[0], 'paris'); }); await muestra(c, 'center'); },
      pasos: [async function () { await toca(await hasta(function () { return QA('.corb').filter(ve)[0]; }), 1000); }, async function () { var c = await hasta(function () { return campo(S().colon.findings[0], 'paris'); }); await toca(con('.chip', /^0-IIa/, c), 1500); }, async function () { await toca(await hasta(function () { return con('.btbar .btn', /Aprobar/); }), 500); fuera(); await w(1700); }] },
    vivo: { antes: async function () { await nuevo('colono'); agrega('colon', 'col_polipo', { loc: 'colon ascendente', size: 18, paris: '0-IIa' }); agrega('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6 }); papel(); await muestra(await hasta(function () { return Q('.paper .vivblk svg'); }), 'center'); },
      pasos: [async function () { await w(1700); }, async function () { var p = centro(Q('.paper .vivblk svg')); await ir(p[0], p[1]); await w(400); EndoVivo.ver(EndoVivo.codigo().d); await w(2600); }, async function () { var l = QA('.vivl li').filter(ve)[0]; if (l) await toca(l, 500); fuera(); await w(1500); }] },
    primer: { antes: async function () { await nuevo('colono'); U.rapido.newReport('colono'); EndoPrimer.abre(); await hasta(function () { return ve(Q('.prac .btn')); }); await w(300); },
      pasos: [async function () { await w(600); await toca(con('.prac .btn', /Prueba con este/), 300); }, async function () { fuera(); await hasta(function () { return ve(Q('.prq')); }, 9000); await w(1300); }, async function () { for (var i = 0; i < 8; i++) { if (Q('.prfin')) break; var q = Q('.prq:not(.prfin)'), c = q && QA('.chip:not(.on)', q).filter(function (x) { return ve(x) && !Q('.chip.on', x.parentNode); })[0], b = q && !c && QA('.btn:not([disabled])', q).filter(ve)[0]; if (!c && !b) break; await toca(c || b, 620); } fuera(); await w(1500); }] },
    luz: { antes: async function () { await nuevo('colono'); agrega('colon', 'col_polipo', { loc: 'colon ascendente', size: 18 }); agrega('colon', 'col_polipo', { loc: 'colon transverso', size: 4 }); agrega('colon', 'col_polipo', { loc: 'colon sigmoides', size: 7 }); papel(); await w(300); },
      pasos: [async function () { await w(900); }, async function () { U.recorrido.abre(); await w(5200); }, async function () { U.recorrido.cierra(); await nuevo('eda'); agrega('esofago', 'eso_barrett', { c: 2, m: 4 }); agrega('estomago', 'hem_ulcera', { loc: 'antro', size: 8, forrest: 'III' }); U.recorrido.abre(); await w(5000); }] }
  };
  var botonCopia = function () { return QA('#pvbar .btn.primary, .fab').filter(ve)[0]; };
  var tb = function (c, f) { var r = Q('.tbtab').getBoundingClientRect(); return [r.left + (c + .5) * r.width / 8, r.top + r.height * (1 - (f + .5) / 6)]; };
  var sitios = async function () { var L = [con('#paper p', /pólipo/i), Q('#paper .cc'), Q('#paper .mapblk')]; for (var i = 0; i < L.length; i++) if (L[i]) { await muestra(L[i], 'center'); await w(1100); } }; // en el teléfono la hoja pasa por los cuatro
  var suma = function (loc, mm) { U.addFinding('colon', 'col_polipo', { loc: loc, size: mm }); var F = S().colon.findings; Object.assign(F[F.length - 1].v, { loc: loc, size: mm }); U.rapido.renderAll(); };
  window.addEventListener('load', function () { setTimeout(async function () {
    var g = G[O.k]; try {
      await g.antes(); var to = Q('#toast'); if (to) to.classList.remove('show'); di({ listo: 1 });
      for (var i = 0; i < g.pasos.length; i++) { if (quieto) { di({ toca: i }); await new Promise(function (r) { espera = r; }); } di({ paso: i }); await g.pasos[i](); if (!quieto) await w(i < g.pasos.length - 1 ? 450 : 200); }
      di({ fin: 1 });
    } catch (e) { di({ mal: String(e && e.message || e) }); }
  }, 60); });
  return;
}

// ===================================================================================================================
// B) EN LA APP: la ventana que muestra el ejemplo
// ===================================================================================================================
if (!U.ventana) return;
var mk = U.ventana.mk, V = null, ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.6v6.8l5.4-3.4z" fill="currentColor"/></svg>';
function calmo() { return !!(U.mov ? U.mov.quieto() : window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
// la misma página, vuelta a armar con sus propios scripts (idénticos: la CSP los acepta por su hash)
function pagina() {
  var H = DOC.head, L = [].slice.call(H.querySelectorAll('script,style')).filter(function (e) { return e.hasAttribute('data-endo') || e.tagName === 'STYLE' && e === H.querySelector('style'); });
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + L.map(function (e) { return e.outerHTML; }).join('') + '</head><body>' + (window.ENDO_CUERPO || '') + YO.outerHTML + '</body></html>';
}
function marco(o, alto) { var f = DOC.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('title', 'Ejemplo'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.name = 'endodemo:' + JSON.stringify(o); f.style.height = alto + 'px'; f.srcdoc = pagina(); return f; }
function abre(id) {
  if (V) V.cierra(); var ini = de(id) ? id : '', win = null, libre = !!DOC.querySelector('.prim'), X = V = { cierra: function () { if (win) win.close(); } };
  win = U.ventana({ cls: 'ov tutov' + (DOC.querySelector('.prim') ? ' alto' : ''), titulo: 'Ver cómo funciona', sub: 'Un ejemplo con datos inventados. Tu informe no se toca.', ico: ICO, alCerrar: function () { para(); if (V === X) V = null; }, cuerpo: function (bx) { X.c = mk('div', 'tutc'); bx.appendChild(X.c); if (ini) ver(ini); else lista(); } });
  X.win = win; if (libre) win.ov.setAttribute('data-libre', ''); // desde «El primer minuto» se ve aunque la app esté con clave
  function para() { clearTimeout(X.t); if (X.oye) { window.removeEventListener('message', X.oye); X.oye = null; } if (X.f) { X.f.remove(); X.f = null; } if (X.ro) { window.removeEventListener('resize', X.ro); X.ro = null; } }
  function lista() {
    para(); var c = X.c; c.innerHTML = ''; c.className = 'tutc'; var u = mk('ul', 'tutli'); T.forEach(function (t) { var li = mk('li'), b = mk('button', 'tutit'); b.type = 'button'; b.innerHTML = ICO; var s = mk('span'); s.appendChild(mk('b', null, t.n)); s.appendChild(mk('small', null, t.d)); b.appendChild(s); b.addEventListener('click', function () { ver(t.id); }); li.appendChild(b); u.appendChild(li); }); c.appendChild(u); var p = u.querySelector('button'); if (p) setTimeout(function () { try { p.focus({ preventScroll: true }); } catch (e) { } }, 50);
  }
  function ver(k) {
    para(); marca(k); var t = de(k), q = calmo(), c = X.c, i = T.indexOf(t); c.innerHTML = ''; c.className = 'tutc tutver'; X.k = k; X.paso = -1; X.fin = false; X.pau = false;
    var cab = mk('div', 'tutcab'), esc = mk('div', 'tutesc'), caja = mk('div', 'tutcaja'), txt = mk('div', 'tuttx'), ol = mk('ol', 'tutps'), pie = mk('div', 'tutpie'), vivo = mk('div', 'tutvivo');
    var tt = mk('h3', null, t.n); tt.tabIndex = -1; cab.appendChild(tt); cab.appendChild(mk('p', null, t.d)); txt.appendChild(cab); t.p.forEach(function (x, j) { ol.appendChild(mk('li', null, x)).setAttribute('data-n', j + 1); }); txt.appendChild(ol); var dn = mk('p', 'tutdon'); dn.appendChild(mk('b', null, 'Dónde está: ')); dn.appendChild(DOC.createTextNode(t.donde + '.')); txt.appendChild(dn); txt.appendChild(pie); txt.appendChild(vivo); vivo.setAttribute('aria-live', 'polite');
    var b1 = mk('button', 'btn primary', q ? 'Siguiente' : 'Pausar'), b2 = mk('button', 'btn', 'Otra vez'), b3 = mk('button', 'btn ghost', 'Ver todos'); [b1, b2, b3].forEach(function (b) { b.type = 'button'; pie.appendChild(b); });
    b1.disabled = true; b2.addEventListener('click', function () { ver(k); }); b3.addEventListener('click', lista); c.appendChild(esc); c.appendChild(txt); esc.appendChild(caja); var pre = mk('div', 'tutpre', 'Preparando el ejemplo…'); caja.appendChild(pre);
    // tamaño: como teléfono; en pantallas grandes, los que necesitan ver todo a la vez van anchos
    var W = esc.clientWidth || 360, ancho = t.w && W >= 560 ? t.w : 390, alto = t.w && W >= 560 ? t.h : t.a || 640, mide = function () { var wA = esc.clientWidth, hA = Math.max(280, window.innerHeight * (window.innerWidth > 820 ? .76 : .6)), s = Math.min(1, wA / ancho, hA / alto); caja.style.width = Math.floor(ancho * s) + 'px'; caja.style.height = Math.floor(alto * s) + 'px'; if (X.f) X.f.style.transform = 'scale(' + s + ')'; };
    var pasa = function (n) { X.paso = n; c.classList.add('va'); [].forEach.call(ol.children, function (li, j) { li.className = j < n ? 'ya' : j === n ? 'es' : ''; if (j === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); if (t.p[n]) vivo.textContent = t.p[n]; };
    var manda = function (a) { if (X.f && X.f.contentWindow) X.f.contentWindow.postMessage({ endodemo: k, a: a }, '*'); };
    var falla = function (m) { // el marco no arrancó: queda el ejemplo escrito
      if (X.f) { X.f.remove(); X.f = null; } clearTimeout(X.t); c.classList.remove('va'); pre.hidden = false; pre.textContent = 'El ejemplo no pudo abrirse aquí. Los pasos están escritos ' + (window.innerWidth > 820 ? 'al lado.' : 'abajo.'); caja.classList.add('mal'); b1.hidden = true; X.mal = m; [].forEach.call(ol.children, function (li) { li.className = 'ya'; }); };
    X.oye = function (e) {
      if (!X.f || e.source !== X.f.contentWindow || !e.data || e.data.endodemo !== k) return; var d = e.data; if (DOC.activeElement === X.f) try { (b1.disabled ? tt : b1).focus({ preventScroll: true }); } catch (x) { } // el marco nunca se queda con el teclado (Safari, Firefox)
      if (d.listo) { clearTimeout(X.t); pre.hidden = true; caja.classList.add('listo'); b1.disabled = false; }
      if (d.toca != null) { b1.textContent = d.toca ? 'Siguiente' : 'Empezar'; b1.disabled = false; }
      if (d.paso != null) { pasa(d.paso); if (q) b1.disabled = true; }
      if (d.fin) { X.fin = true; c.classList.remove('va'); [].forEach.call(ol.children, function (li) { li.className = 'ya'; li.removeAttribute('aria-current'); }); var s = T[i + 1]; b1.disabled = false; b1.textContent = s ? 'Siguiente: ' + s.n : 'Ver todos'; b3.hidden = !s; }
      if (d.mal) falla(d.mal);
    };
    b1.addEventListener('click', function () { if (X.fin) { if (T[i + 1]) ver(T[i + 1].id); else lista(); } else if (q) { b1.disabled = true; manda('sigue'); } else { X.pau = !X.pau; b1.textContent = X.pau ? 'Seguir' : 'Pausar'; manda(X.pau ? 'pausa' : 'sigue'); } });
    window.addEventListener('message', X.oye); X.ro = mide; window.addEventListener('resize', mide);
    try { X.f = marco({ k: k, q: q ? 1 : 0, t: DOC.documentElement.getAttribute('data-theme') || 'light', v: X.v || U.tutor._v || 1 }, alto); X.f.style.width = ancho + 'px'; caja.appendChild(X.f); } catch (e) { falla(String(e)); } mide(); X.t = setTimeout(function () { falla('tiempo'); }, 20000);
    setTimeout(function () { try { tt.focus({ preventScroll: true }); } catch (e) { } }, 60); var bx = c.closest('.calov'); if (bx) bx.scrollTop = 0;
  }
  X.ver = ver; X.lista = lista; return X;
}
// el botón que cada función pone en su propia ventana
function boton(id, corto) { var t = de(id); if (!t) return null; var b = mk('button', 'tutb' + (corto ? ' corto' : '')); b.type = 'button'; b.innerHTML = ICO; if (corto) { b.title = 'Ver cómo funciona'; b.setAttribute('aria-label', 'Ver cómo funciona: ' + t.n); } else b.appendChild(mk('span', null, 'Ver cómo funciona')); b.addEventListener('click', function (e) { e.stopPropagation(); try { b.focus({ preventScroll: true }); } catch (x) { } abre(id); }); return b; }
// cuáles ya se miraron en este equipo (la franja de estacionados deja de ofrecerlo)
var VI = 'endoinforme.v1.tutor'; function vistos() { try { return JSON.parse(localStorage.getItem(VI) || '[]') || []; } catch (e) { return []; } }
function marca(id) { var L = vistos(); if (L.indexOf(id) < 0) { L.push(id); try { localStorage.setItem(VI, JSON.stringify(L)); } catch (e) { } if (id === 'mesa' && U.mesa) U.mesa.pinta(); } }
// teclado: lo llama core.js antes que nadie, esté lo que esté detrás (galería, sala, tablero…)
function tecla(e) {
  if (!V) return; if (e.key === 'Escape') { e.preventDefault(); V.cierra(); return; } if ((e.ctrlKey || e.metaKey) && !/^[cr+\-0]$/i.test(e.key)) { e.preventDefault(); return; }
  if (e.key === 'Tab') { var f = [].filter.call(V.win.box.querySelectorAll('button'), function (x) { return !x.disabled && x.getClientRects().length; }), i = f.indexOf(DOC.activeElement); if (f.length && (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1))) { e.preventDefault(); (i < 0 && !e.shiftKey ? f.filter(function (x) { return DOC.activeElement && DOC.activeElement.compareDocumentPosition(x) & 4; })[0] || f[0] : f[e.shiftKey ? f.length - 1 : 0]).focus(); } }
}
U.tutor = { abre: abre, boton: boton, tecla: tecla, lista: T, visto: function (id) { return vistos().indexOf(id) >= 0; }, _x: function () { return V; } };

// ---------- la lista completa: en el inicio y en Ajustes (y en el buscador, core.js) ----------
var N = T.length + ' ejemplos cortos, con datos inventados';
function casa() {
  var h = DOC.getElementById('home'), hin = h && (h.querySelector('.hin') || h); if (!hin || hin.querySelector('.tuthome')) return; var b = mk('button', 'calhome tuthome'); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Ver cómo funciona')); b.appendChild(mk('small', null, N)); b.addEventListener('click', function () { abre(); });
  hin.insertBefore(b, hin.querySelector('.hfoot') || null);
}
DOC.addEventListener('endo:settings', function (e) {
  var m = e.detail && e.detail.box; if (!m || m.querySelector('.tutset')) return; var s = mk('div', 'repset tutset'), i = mk('span', 'repsi'), t = mk('span', 'repst'), b = mk('button', 'btn sm', 'Ver'); i.innerHTML = ICO; t.appendChild(mk('b', null, 'Ver cómo funciona')); t.appendChild(mk('small', null, N + '.')); b.type = 'button';
  b.addEventListener('click', function () { abre(); }); [i, t, b].forEach(function (x) { s.appendChild(x); }); var R = m.querySelectorAll(':scope > .row'), u = m.querySelector(':scope > .repset:not(.tutset)') || R[R.length - 1]; m.insertBefore(s, u || null);
});
var pend = 0; new MutationObserver(function () { if (!pend) pend = setTimeout(function () { pend = 0; casa(); }, 60); }).observe(DOC.body, { childList: true, subtree: true }); casa();

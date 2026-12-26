/* ===== nube.js — Mi cuenta: entrar con mi usuario en cualquier box =====
   El médico crea una cuenta (usuario + contraseña) y en cualquier equipo encuentra su perfil, firma, clave, plantillas y
   preferencias. Todo se cifra AQUÍ antes de salir (la contraseña nunca viaja); servidor en nube/worker.js.
   NUNCA sube datos del paciente, informe en curso, historial, biopsias pendientes, fotos ni «Mis números» (ver SUBE).
   Dos modos: «visita» (box compartido: al salir no queda nada del médico y vuelve lo que tenía el equipo; ver nube0.js)
   y «propio» (su computador: queda guardado y se mantiene al día solo).
   Apagado si la app se construye sin NUBE_URL. */
var N = window.EndoNube, U = window.EndoUI, SUB = window.crypto && window.crypto.subtle;
if (!N || !N.url || !U || window.ENDO_ARTIFACT) return;
var P = 'endoinforme.v1.', L = window.localStorage, S = window.sessionStorage, ITER = 600000, MINP = 10, MAXD = 1450000;
// lo que sube además del perfil, la clave y los ajustes. NO: draft (informe en curso), lastloc (sitios del último hallazgo)
var SUBE = ['prefs', 'templates', 'tplname', 'tpluse', 'combos', 'ctxMine', 'usage', 'masop', 'titulos', 'fotoed', 'dxdicc', 'dxmacros', 'dxvoz', 'dxleer', 'dxtono', 'dxmodo', 'dxauto', 'dxpvoz', 'dxpkw', 'mov'];
var EQ = ['inst', 'inst2', 'logo']; // son del equipo: la cuenta solo los pone donde no hay
var ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', TE = new TextEncoder(), TD = new TextDecoder();
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, fn) { var b = mk('button', c, x); b.type = 'button'; b.onclick = fn; return b; }
function toast(m, ms, a) { try { U.rapido.toast(m, ms, a); } catch (e) { } }
function obj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function seguro(k, v) { return k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v; }
function jp(s) { try { return JSON.parse(s, seguro); } catch (e) { return undefined; } }
function canon(x) { return Array.isArray(x) ? x.map(canon) : obj(x) ? Object.keys(x).sort().reduce(function (o, k) { if (x[k] !== undefined) o[k] = canon(x[k]); return o; }, {}) : x; }
function igual(a, b) { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)); }
function put(k, v) { L.setItem(P + k, typeof v === 'string' ? v : JSON.stringify(v)); }
function del(k) { L.removeItem(P + k); }
function perfiles() { var m = N.get('medicos'); return obj(m) && Array.isArray(m.list) ? { active: m.active, list: m.list.filter(function (p) { return obj(p) && p.id; }) } : { active: '', list: [] }; }
function activo() { var m = perfiles(); return m.list.filter(function (p) { return p.id === m.active; })[0] || m.list[0] || null; }

// ---------- cifrado ----------
function b64(u) { var s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function hex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function rnd(n) { return crypto.getRandomValues(new Uint8Array(n)); }
function aes(raw) { return SUB.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); }
function enc(key, u8, para) { var iv = rnd(12); return SUB.encrypt({ name: 'AES-GCM', iv: iv, additionalData: TE.encode(para) }, key, u8).then(function (c) { return b64(iv) + '.' + b64(new Uint8Array(c)); }); }
function dec(key, s, para) { var x = String(s).split('.'); return SUB.decrypt({ name: 'AES-GCM', iv: unb64(x[0]), additionalData: TE.encode(para) }, key, unb64(x[1])).then(function (p) { return new Uint8Array(p); }); }
function cifra(raw, o, para) { return aes(raw).then(function (k) { return enc(k, TE.encode(JSON.stringify(o)), para); }); }
function descifra(raw, s, para) { return aes(raw).then(function (k) { return dec(k, s, para); }).then(function (u) { return JSON.parse(TD.decode(u), seguro); }); }
function normU(u) { return String(u || '').trim().toLowerCase(); }
function normC(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
// contraseña (o código) → { auth: lo único que se envía, kek: abre la llave del perfil, no sale de aquí }
function llaves(user, sec, uso) {
  var it = N._iter || ITER;
  return SUB.digest('SHA-256', TE.encode('endoinforme-nube|' + uso + '|' + user)).then(function (sal) {
    return SUB.importKey('raw', TE.encode(sec.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']).then(function (k) { return SUB.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: it }, k, 256); });
  }).then(function (m) { return SUB.importKey('raw', m, 'HKDF', false, ['deriveBits', 'deriveKey']); }).then(function (h) {
    var p = function (i) { return { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: TE.encode('endoinforme|' + i) }; };
    return Promise.all([SUB.deriveBits(p('ingreso'), h, 256), SUB.deriveKey(p('llave'), h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])]).then(function (r) { return { auth: hex(r[0]), kek: r[1] }; });
  });
}
function idDe(user) { return SUB.digest('SHA-256', TE.encode('endoinforme-cuenta|' + user)).then(hex); }
function codigo() { var o = '', u; while (o.length < 20) { u = rnd(1)[0]; if (u < 248) o += ABC[u % 31]; } return o; }

// ---------- servidor ----------
function pedir(met, ruta, body, tok) {
  var ac = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, 20000);
  return fetch(N.url + ruta, { method: met, headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: body ? JSON.stringify(body) : undefined, signal: ac ? ac.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
    .then(function (r) { return r.json().then(function (j) { clearTimeout(t); if (r.ok) return j; var e = new Error(j.error || 'servidor'); e.st = r.status; e.j = j; throw e; }); }, function () { clearTimeout(t); throw new Error('red'); })
    .catch(function (e) { clearTimeout(t); if (!e.st && e.message !== 'red') e = new Error('red'); throw e; });
}
function dice(e) {
  return { red: 'No hay conexión con el servicio de cuentas. Revisa internet: puede que la red del hospital lo bloquee.', clave: 'Usuario o contraseña incorrectos.', espera: 'Demasiados intentos. Espera unos minutos y prueba de nuevo.', existe: 'Ese nombre de usuario ya está ocupado. Prueba con otro.', lleno: 'Por ahora no quedan cupos para cuentas nuevas.', grande: 'Tu perfil es muy pesado para guardarlo.', espacio: 'Este navegador no tiene espacio para abrir tu perfil. No se cambió nada.', abrir: 'No se pudo abrir tu perfil: puede estar dañado. No se cambió nada.' }[e && e.message] || 'No se pudo completar. Inténtalo de nuevo.';
}

// ---------- qué se lleva la cuenta ----------
// { v, med: perfil con firma, clave: hash de la clave numérica, set: ajustes, eq: institución y logo, k: { … SUBE } }
function reunir(idp, eq) {
  var p = perfiles().list.filter(function (x) { return x.id === idp; })[0]; if (!p) return null;
  var s = N.get('settings'), o = { v: 1, med: p, clave: (N.get('claves') || {})[idp], set: {}, eq: eq || {}, k: {} };
  if (obj(s)) Object.keys(s).forEach(function (k) { if (EQ.indexOf(k) < 0 && k !== '_de') o.set[k] = s[k]; });
  SUBE.forEach(function (k) { var v = L.getItem(P + k); if (v == null) return; var x = jp(v); o.k[k] = x === undefined ? { crudo: v } : x; });
  return JSON.parse(JSON.stringify(o));
}
function equipo() { var s = N.get('settings') || {}, o = {}; EQ.forEach(function (k) { if (s[k]) o[k] = s[k]; }); return o; }
function valido(o) { return obj(o) && o.v === 1 && obj(o.med) && typeof o.med.id === 'string' && obj(o.set) && obj(o.k); }
// devuelve las claves de localStorage de esta cuenta. otros: perfiles del equipo que se conservan (modo propio)
function valores(o, otros) {
  var e = equipo(), eq = Object.keys(e).length ? e : (obj(o.eq) ? o.eq : {}), r = {}, cl = {}, L0 = otros || [];
  var set = Object.assign({}, o.set, { _de: 'u:' + o.med.id }); EQ.forEach(function (k) { if (typeof eq[k] === 'string') set[k] = eq[k]; });
  if (otros) cl = Object.assign({}, N.get('claves') || {}); if (o.clave) cl[o.med.id] = o.clave;
  r.medicos = JSON.stringify({ active: o.med.id, list: L0.filter(function (x) { return x.id !== o.med.id; }).concat([o.med]), legacy: '' });
  r.claves = JSON.stringify(cl); r.settings = JSON.stringify(set); r.bienvenida = '1';
  if (otros && L.getItem(P + 'gustos')) r.gustos = L.getItem(P + 'gustos');
  SUBE.forEach(function (k) { var x = o.k[k]; if (x === undefined) return; r[k] = obj(x) && typeof x.crudo === 'string' && Object.keys(x).length === 1 ? x.crudo : JSON.stringify(x); });
  return r;
}
// junta tres versiones: base (lo último que era igual en ambos lados), mío y suyo. Si ambos cambiaron lo mismo, manda lo mío
function conId(a) { return Array.isArray(a) && a.every(function (x) { return obj(x) && x.id; }); }
function junta(b, m, s) {
  if (igual(m, s) || igual(s, b)) return m; if (igual(m, b)) return s;
  if (obj(m) && obj(s)) { var o = {}, B = obj(b) ? b : {}; Object.keys(s).concat(Object.keys(m)).forEach(function (k) { if (k in o) return; var v = junta(B[k], m[k], s[k]); if (v !== undefined) o[k] = v; }); return o; }
  if (conId(m) && conId(s)) {
    var ix = function (a) { var r = {}; (Array.isArray(a) ? a : []).forEach(function (x) { if (obj(x) && x.id) r[x.id] = x; }); return r; }, ib = ix(b), im = ix(m), is = ix(s), out = [], ya = {};
    m.concat(s).forEach(function (x) { if (ya[x.id]) return; ya[x.id] = 1; var v = junta(ib[x.id], im[x.id], is[x.id]); if (v !== undefined) out.push(v); }); return out;
  }
  return m === undefined ? s : m;
}

// ---------- sesión ----------
// nube (localStorage): { m: 'visita'|'propio', u: usuario, id: cuenta, p: perfil }   nubeSes: { tok, dek, rev, base, eq }
function N0() { var n = N.get('nube'); return obj(n) && n.id ? n : null; }
function caja() { var n = N0(); return n && n.m === 'propio' ? L : S; }
var Z = null, est = 'ok', visto = '';
function leeSes() { try { Z = jp(caja().getItem(P + 'nubeSes') || 'null') || null; } catch (e) { Z = null; } if (!N0()) Z = null; return Z; }
function guardaSes() { try { caja().setItem(P + 'nubeSes', JSON.stringify(Z)); } catch (e) { } }
function huella() { return SUBE.concat('medicos', 'claves', 'settings').map(function (k) { return L.getItem(P + k); }).join('\u0001'); }
function mio() { var n = N0(), a = activo(); return !!(n && Z && a && a.id === n.p); }
function pinta(x) { est = x; document.dispatchEvent(new CustomEvent('endo:nube')); setTimeout(quizasRecarga, 0); }
function pendGet() { var n = N0(), x = N.get('nubePend'); return obj(x) && n && x.id === n.id ? x : null; }

// guardar: primero queda cifrado en este equipo (nubePend) y después sube; así nada se pierde sin internet
var cola = Promise.resolve();
function subir() { cola = cola.then(subir1, subir1); return cola; }
function subir1() {
  if (!mio() || !Z.tok) return false;
  var n = N0(), raw = unb64(Z.dek), h = huella(), o = reunir(n.p, Z.eq); if (!o) return false;
  if (igual(o, Z.base)) { visto = h; if (pendGet()) del('nubePend'); if (est !== 'ok') pinta('ok'); return true; }
  return cifra(raw, { o: o, base: Z.base }, n.id + '|pend').then(function (c) {
    if (!N0() || N0().id !== n.id) return false;
    try { put('nubePend', { id: n.id, e: c }); } catch (e) { }
    visto = h; return manda(n, raw, o, 0);
  });
}
function manda(n, raw, o, v) {
  return cifra(raw, o, n.id).then(function (d) {
    if (d.length > MAXD) { pinta('grande'); return false; }
    return pedir('PUT', '/v1/perfil', { d: d, rev: Z.rev }, Z.tok).then(function (r) {
      if (!Z) return false; Z.rev = r.rev; Z.base = o; guardaSes(); if (huella() === visto) del('nubePend'); pinta('ok'); return true;
    }, function (e) {
      if (e.message === 'rev' && v < 4) return descifra(raw, e.j.d, n.id).then(function (s) { // otro equipo guardó antes: se juntan los dos
        if (!valido(s)) throw new Error('abrir');
        var j = junta(Z.base, o, s); j.med.id = n.p; recibe(j, s); Z.rev = e.j.rev; Z.base = s; guardaSes(); return igual(j, s) ? (del('nubePend'), pinta('ok'), true) : manda(n, raw, j, v + 1);
      }).catch(function () { pinta('error'); return false; });
      if (e.st === 401) { Z.tok = ''; guardaSes(); pinta('vencida'); } else pinta(e.message === 'red' ? 'red' : 'error');
      return false;
    });
  });
}
// deja en este equipo lo que cambió en otro. Lo que la app ya leyó se renueva al volver al inicio (recarga)
var recargar = false;
function recibe(o, s) {
  if (igual(o, reunir(o.med.id, s.eq))) return;
  var n = N0(), v = valores(o, n.m === 'propio' ? perfiles().list : null);
  try { SUBE.concat('medicos', 'claves', 'settings').forEach(function (k) { if (typeof v[k] === 'string') L.setItem(P + k, v[k]); else L.removeItem(P + k); }); } catch (e) { }
  try { window.dispatchEvent(new StorageEvent('storage', { key: P + 'settings', newValue: v.settings, storageArea: L })); } catch (e) { }
  visto = huella(); recargar = true; // la recarga espera a que termine de subir (pinta)
}
function enInicio() { return document.body.classList.contains('at-home') && !document.querySelector('.ov, .usrov, .acclock:not(.acclk), .rspov'); }
function quizasRecarga() { if (recargar && !(window.EndoUI && EndoUI.enMemoria && EndoUI.enMemoria()) /* nombre, RUT y fotos solo viven en esta página */ && enInicio() && !document.querySelector('.acclock')) { recargar = false; irse = true; location.reload(); } }
// al abrir y al volver a la app: lo nuevo de los otros equipos
function traer() {
  if (!mio() || !Z.tok) return Promise.resolve(false);
  cola = cola.then(function () {
    if (!mio() || !Z.tok) return false; var n = N0(), raw = unb64(Z.dek);
    return pedir('GET', '/v1/perfil', null, Z.tok).then(function (r) {
      if (r.rev === Z.rev) { if (est === 'red' || est === 'error') pinta('ok'); return false; }
      return descifra(raw, r.d, n.id).then(function (s) { if (!valido(s)) throw new Error('abrir'); var o = reunir(n.p, Z.eq); if (!o) return false; var j = junta(Z.base, o, s); j.med.id = n.p; recibe(j, s); Z.rev = r.rev; Z.base = s; Z.eq = s.eq; guardaSes(); visto = ''; pinta('ok'); return true; });
    }).catch(function (e) { if (e.st === 401) { Z.tok = ''; guardaSes(); pinta('vencida'); } else pinta(e.message === 'red' ? 'red' : 'error'); return false; });
  }); return cola;
}

// ---------- informe en curso de una visita: solo cifrado y solo en este equipo, por si la ventana se cierra sin querer ----------
var borr = '';
function guardaBorr() {
  var n = N0(); if (!n || n.m !== 'visita' || !Z) return Promise.resolve();
  var d = L.getItem(P + 'draft') || '', a = L.getItem(P + 'aparte') || ''; if (d + a === borr) return Promise.resolve(); borr = d + a;
  if (!d && !a) { del('nubeBorr'); return Promise.resolve(); }
  return cifra(unb64(Z.dek), { d: d, t: L.getItem(P + 'draftT') || '', a: a }, n.id + '|borr').then(function (e) { if (N0()) try { put('nubeBorr', { id: n.id, t: Date.now(), e: e }); } catch (x) { } });
}

// ---------- entrar y salir ----------
// abre la sesión en este equipo con el perfil o (ya descifrado) y recarga
function instalar(n, ses, o, extra) {
  var antes = N.foto(), previo = N0(), V, nuevo = {};
  if (n.m === 'visita') {
    var casa = previo && previo.m === 'visita' ? N.get('nubeCasa') : antes; V = valores(o, null);
    if (extra && extra.d && !V.draft) { V.draft = extra.d; V.draftT = extra.t; }
    if (extra && extra.a && !V.aparte) V.aparte = extra.a;
    if (!previo || previo.m !== 'visita') { delete casa.draft; delete casa.draftT; if (extra && extra.a) delete casa.aparte; } // el informe del anterior no se guarda aparte
    nuevo.nubeCasa = casa;
  } else { V = valores(o, perfiles().list); ['uso', 'lastloc', 'draft', 'draftT', 'aparte', 'sinMapa'].forEach(function (k) { if (antes[k] != null) V[k] = antes[k]; }); }
  try {
    if (nuevo.nubeCasa) put('nubeCasa', nuevo.nubeCasa); put('nubeVivo', String(Date.now())); N.poner(V); put('nube', n);
    (n.m === 'propio' ? L : S).setItem(P + 'nubeSes', JSON.stringify(ses));
  } catch (e) { // sin espacio: todo como estaba
    try { N.poner(antes); if (!previo) { del('nubeCasa'); del('nube'); } else put('nube', previo); del('nubeSes'); } catch (x) { }
    throw new Error('espacio');
  }
  S.setItem(P + 'desbloqueo', '1');
}
var irse = false;
// vuelve el equipo a lo suyo y, hasta recargar, nada de lo que esta página tiene en memoria puede escribirse de nuevo
function cierra() {
  irse = true; N.aCasa(); var o = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (this === L && String(k).indexOf(P) === 0 && N.PERS.indexOf(String(k).slice(P.length)) >= 0) return; return o.apply(this, arguments); };
}
function recarga() { irse = true; if (!N._quieto) location.reload(); }
function abrirCon(user, id, dek, r, propio) {
  var n = { m: propio ? 'propio' : 'visita', u: user, id: id, p: '' }, raw = dek, x = N.get('nubePend'), bo = N.get('nubeBorr');
  return descifra(raw, r.d, id).catch(function () { throw new Error('abrir'); }).then(function (s) {
    if (!valido(s)) throw new Error('abrir'); n.p = s.med.id;
    // lo que quedó sin subir la vez anterior en este mismo equipo
    var p = obj(x) && x.id === id ? descifra(raw, x.e, id + '|pend').catch(function () { return null; }) : Promise.resolve(null);
    var b = obj(bo) && bo.id === id && Date.now() - bo.t < 864e5 ? descifra(raw, bo.e, id + '|borr').catch(function () { return null; }) : Promise.resolve(null);
    return Promise.all([p, b]).then(function (q) {
      var o = q[0] && valido(q[0].o) && q[0].o.med.id === n.p ? junta(q[0].base, q[0].o, s) : s;
      // en un computador propio que ya tenía este perfil o plantillas sueltas: se suman, no se pierden
      if (propio && !N0()) { var a = activo(), loc = a && reunir(a.id, {}); if (loc) { o = JSON.parse(JSON.stringify(o)); o.k = Object.assign({}, loc.k, o.k, { templates: junta([], o.k.templates || [], loc.k.templates || []) }); } }
      instalar(n, { tok: r.tok, dek: b64(raw), rev: r.rev, base: s, eq: s.eq }, o, q[1]);
    });
  });
}
function entrar(user, pass, propio) {
  user = normU(user);
  return Promise.all([idDe(user), llaves(user, pass, 'clave')]).then(function (q) {
    return pedir('POST', '/v1/entrar', { id: q[0], auth: q[1].auth, propio: !!propio }).then(function (r) {
      return dec(q[1].kek, r.w, q[0] + '|llave').catch(function () { throw new Error('abrir'); }).then(function (dek) { return abrirCon(user, q[0], dek, r, propio); });
    });
  });
}
// misma cuenta, sesión vencida: contraseña de nuevo sin tocar nada de lo que hay en pantalla
function renovar(pass) {
  var n = N0();
  return llaves(n.u, pass, 'clave').then(function (k) { return pedir('POST', '/v1/entrar', { id: n.id, auth: k.auth, propio: n.m === 'propio' }).then(function (r) { return dec(k.kek, r.w, n.id + '|llave').then(function (dek) { Z = Z || {}; Z.tok = r.tok; Z.dek = b64(dek); if (Z.rev == null) { Z.rev = -1; Z.eq = {}; } guardaSes(); visto = ''; return traer().then(subir); }); }); });
}
function crear(user, pass, propio) {
  user = normU(user); var a = activo(), cod = codigo(), dek = rnd(32), o = reunir(a.id, equipo());
  return Promise.all([idDe(user), llaves(user, pass, 'clave'), llaves(user, cod, 'codigo')]).then(function (q) {
    var id = q[0]; return Promise.all([enc(q[1].kek, dek, id + '|llave'), enc(q[2].kek, dek, id + '|llave'), cifra(dek, o, id)]).then(function (c) {
      if (c[2].length > MAXD) throw new Error('grande');
      return pedir('POST', '/v1/crear', { id: id, auth: q[1].auth, rauth: q[2].auth, w: c[0], rw: c[1], d: c[2], propio: !!propio }).then(function (r) {
        var ses = { tok: r.tok, dek: b64(dek), rev: r.rev, base: o, eq: o.eq }, n = { m: propio ? 'propio' : 'visita', u: user, id: id, p: a.id };
        // en un box, el usuario que ya existía aquí se queda como estaba; la cuenta sigue encima, de visita
        instalar(n, ses, o, propio ? null : { d: L.getItem(P + 'draft'), t: L.getItem(P + 'draftT') || '', a: L.getItem(P + 'aparte') }); leeSes(); visto = huella(); return cod;
      });
    });
  });
}
// contraseña nueva. sec: { pass } o { cod }. Devuelve el código de recuperación nuevo (el anterior deja de servir)
function nuevaClave(user, sec, pass) {
  user = normU(user); var cod = codigo(), por = sec.cod ? 'rauth' : 'auth';
  return Promise.all([idDe(user), llaves(user, sec.cod ? normC(sec.cod) : sec.pass, sec.cod ? 'codigo' : 'clave'), llaves(user, pass, 'clave'), llaves(user, cod, 'codigo')]).then(function (q) {
    var id = q[0], b = { id: id }; b[por] = q[1].auth;
    return pedir('POST', sec.cod ? '/v1/recuperar' : '/v1/entrar', b).then(function (r) { return dec(q[1].kek, sec.cod ? r.rw : r.w, id + '|llave'); }).then(function (dek) {
      return Promise.all([enc(q[2].kek, dek, id + '|llave'), enc(q[3].kek, dek, id + '|llave')]).then(function (w) {
        var n = N0(), propio = !!(n && n.id === id && n.m === 'propio');
        return pedir('POST', '/v1/clave', Object.assign({ nauth: q[2].auth, w: w[0], nrauth: q[3].auth, rw: w[1], propio: propio }, b)).then(function (r) { if (n && n.id === id && Z) { Z.tok = r.tok; guardaSes(); visto = ''; subir(); } return cod; });
      });
    });
  });
}
// un informe con contenido que no se ha copiado ni impreso
function sinCopiar() {
  try { if (U.est && U.est.lista().length) return true; } catch (e) { } // los que quedaron a medias en la mesa
  try { var s = U.state(); if (!s || document.body.classList.contains('at-home')) return false; var R = N.get('registro'); return !(Array.isArray(R) && R.some(function (r) { return r && r.id === s._rid; })); } catch (e) { return false; }
}
function salir() {
  var n = N0(); if (!n) return Promise.resolve();
  try { document.dispatchEvent(new Event('visibilitychange')); } catch (e) { }
  var tok = Z && Z.tok, max = function (p, ms) { return Promise.race([p.catch(function () { return false; }), new Promise(function (ok) { setTimeout(function () { ok(false); }, ms); })]); };
  if (n.m === 'visita' && !sinCopiar()) { del('draft'); del('draftT'); }
  return max(Promise.all([subir(), guardaBorr()]).then(function (r) { return r[0]; }), 8000).then(function (ok) {
    if (tok) pedir('POST', '/v1/salir', {}, tok).catch(function () { });
    var falta = !!pendGet() && !ok; Z = null;
    if (n.m === 'visita') { cierra(); S.setItem(P + 'nubeAviso', falta ? 'falta' : 'ok'); }
    else { del('nube'); del('nubeSes'); if (!falta) del('nubePend'); }
    return max(new Promise(function (r) { setTimeout(r, 250); }), 400).then(recarga);
  });
}

// ---------- pantallas ----------
function caja1(titulo, sub) {
  var ov = mk('div', 'acclock nubov'), b = mk('div', 'accbox nubox'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', titulo);
  b.innerHTML = '<div class="acclogo"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.6a4 4 0 0 1-.6 7.9z"/><path d="m9.4 14 1.9 1.9 3.6-3.8"/></svg></div>';
  b.appendChild(mk('h2', null, titulo)); if (sub) b.appendChild(mk('p', 'accsub', sub)); ov.appendChild(b); document.body.appendChild(ov);
  var root = document.documentElement, ya = root.classList.contains('acc-locked'), foco = document.activeElement; root.classList.add('acc-locked');
  // el teclado es de esta pantalla: ni los atajos de la app ni el teclado numérico de la clave que puede estar detrás
  var K = function (e) {
    if (document.querySelector('.nubov') !== ov && !ov.contains(e.target)) return;
    if (ov._num && /^[0-9]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); ov._esc(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true })); return; } // quien llega tecleando su clave de siempre no se detiene aquí
    e.stopImmediatePropagation();
    if (e.key === 'Escape' && ov._esc) { e.preventDefault(); ov._esc(); } else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && ov._ok) { e.preventDefault(); ov._ok.click(); }
    else if (e.key === 'Tab') { var F = [].filter.call(ov.querySelectorAll('input,button'), function (x) { return !x.disabled; }), i = F.indexOf(document.activeElement); e.preventDefault(); if (F.length) F[(i + (e.shiftKey ? F.length - 1 : 1) + (i < 0 ? 1 : 0)) % F.length].focus(); }
  };
  window.addEventListener('keydown', K, true);
  var detras = document.querySelector('.acclock:not(.nubov)'); if (detras) detras.inert = true;
  return { ov: ov, box: b, cerrar: function () { window.removeEventListener('keydown', K, true); ov.remove(); if (detras) detras.inert = false; if (!ya) root.classList.remove('acc-locked'); try { if (foco) foco.focus(); } catch (e) { } } };
}
var TAPA = window.CSS && CSS.supports && CSS.supports('-webkit-text-security', 'disc');
function campo(b, rot, o) {
  o = o || {}; var l = mk('label', 'nubf'); l.appendChild(mk('span', null, rot)); var w = mk('span', 'nubi'), i = mk('input'); i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', o.cod ? 'characters' : 'none'); i.maxLength = 120; if (o.ph) i.placeholder = o.ph;
  // sin type=password donde se puede: así el navegador de un box compartido no ofrece guardar la contraseña
  if (o.clave) { if (TAPA) i.className = 'nubtapa'; else i.type = 'password'; var v = btn('nubver', 'Ver', function () { var on = v.textContent === 'Ver'; v.textContent = on ? 'Ocultar' : 'Ver'; if (TAPA) i.classList.toggle('nubtapa', !on); else i.type = on ? 'text' : 'password'; i.focus(); }); v.setAttribute('aria-label', 'Ver u ocultar la contraseña'); }
  w.appendChild(i); if (v) w.appendChild(v); l.appendChild(w); if (o.nota) l.appendChild(mk('small', null, o.nota)); b.appendChild(l); return i;
}
function casilla(b, rot, sub, on) { var l = mk('label', 'nubck'), i = mk('input'); i.type = 'checkbox'; i.checked = !!on; l.appendChild(i); var t = mk('span'); t.appendChild(mk('b', null, rot)); if (sub) t.appendChild(mk('small', null, sub)); l.appendChild(t); b.appendChild(l); return i; }
function acciones(c, txt, haz, volver, volverTxt) {
  var m = mk('div', 'accmsg'); m.setAttribute('role', 'alert'); c.box.appendChild(m);
  var ok = btn('btn primary accok', txt, function () {
    if (ok.disabled) return; m.textContent = ''; var p = haz(); if (typeof p === 'string') { m.textContent = p; return; } if (!p) return;
    ok.disabled = true; ok.textContent = 'Un momento…'; p.catch(function (e) { ok.disabled = false; ok.textContent = txt; m.textContent = dice(e); c.box.classList.remove('shake'); void c.box.offsetWidth; c.box.classList.add('shake'); });
  });
  c.box.appendChild(ok); c.ov._ok = ok; c.ov._esc = function () { if (!ok.disabled) volver(); };
  var f = mk('div', 'accfoot'); f.appendChild(btn('acclink', volverTxt || 'Cancelar', function () { c.ov._esc(); })); c.box.appendChild(f);
  setTimeout(function () { var i = c.box.querySelector('input'); if (i) i.focus(); }, 60); return f;
}
function malaClave(p, u) {
  if (p.length < MINP) return 'La contraseña debe tener al menos ' + MINP + ' caracteres.';
  var x = p.toLowerCase(); if (/^\d+$/.test(p)) return 'Usa también letras: una frase corta sirve muy bien.';
  if (new Set(x).size < 5 || (u && u.length > 3 && x.replace(/[^a-z]/g, '') === u.replace(/[^a-z]/g, '')) || /^(contrase|password|endoinforme|gastro|qwerty)[a-zñ]*\d*$/.test(x)) return 'Es muy fácil de adivinar. Prueba con tres o cuatro palabras sueltas.'; return '';
}
function malUsuario(u) { return /^[a-z0-9][a-z0-9._@-]{2,59}$/.test(u) ? '' : 'El usuario lleva 3 o más letras o números, sin espacios ni tildes.'; }
function verCodigo(cod, titulo, listo) {
  var c = caja1(titulo, 'Si olvidas tu contraseña, este código es la única forma de recuperar tu cuenta: nadie más puede abrirla, tampoco nosotros. Guárdalo fuera de este computador (foto o papel).'), f = cod.match(/.{5}/g).join('-');
  c.box.appendChild(mk('div', 'acccode nubcod', f));
  c.box.appendChild(btn('btn sm', 'Copiar', function () { var b = this; try { navigator.clipboard.writeText(f).then(function () { b.textContent = 'Copiado ✓'; }, function () { b.textContent = 'Anótalo a mano'; }); } catch (e) { b.textContent = 'Anótalo a mano'; } }));
  var ck = casilla(c.box, 'Ya lo guardé en un lugar seguro'), ok = btn('btn primary accok', 'Listo', function () { c.cerrar(); listo(); }); ok.disabled = true; ck.onchange = function () { ok.disabled = !ck.checked; }; c.box.appendChild(ok); ck.focus();
}
function vEntrar(u0, atras) {
  var c = caja1('Entrar con mi cuenta', 'Tu perfil, tu firma, tus plantillas y tus preferencias, en este computador.');
  var u = campo(c.box, 'Usuario'), p = campo(c.box, 'Contraseña', { clave: true }); u.value = u0 || '';
  var pr = casilla(c.box, 'Este equipo es solo mío', 'No lo marques en un box: al salir, no queda nada tuyo aquí.');
  var f = acciones(c, 'Entrar', function () { if (!normU(u.value) || !p.value) return 'Escribe tu usuario y tu contraseña.'; return entrar(u.value, p.value, pr.checked).then(recarga); }, function () { c.cerrar(); if (atras) atras(); }, 'Volver');
  f.appendChild(btn('acclink', '¿Olvidaste tu contraseña?', function () { var x = u.value; c.cerrar(); vOlvido(x); }));
}
function vOlvido(u0) {
  var c = caja1('Recuperar mi cuenta', 'Con el código de 20 letras y números que guardaste al crearla.');
  var u = campo(c.box, 'Usuario'), k = campo(c.box, 'Código de recuperación', { cod: true, ph: 'XXXXX-XXXXX-XXXXX-XXXXX' }), p = campo(c.box, 'Contraseña nueva', { clave: true, nota: MINP + ' caracteres o más' }); u.value = u0 || '';
  acciones(c, 'Cambiar contraseña', function () {
    var U1 = normU(u.value), e = malUsuario(U1) || (normC(k.value).length !== 20 ? 'El código tiene 20 letras y números.' : malaClave(p.value, U1)); if (e) return e;
    return nuevaClave(U1, { cod: k.value }, p.value).then(function (cod) { c.cerrar(); verCodigo(cod, 'Tu código nuevo', function () { vEntrar(U1); }); }, function (x) { if (x.message === 'clave') { var y = new Error('x'); c.box.querySelector('.accmsg').textContent = ''; setTimeout(function () { c.box.querySelector('.accmsg').textContent = 'El usuario o el código no coinciden.'; }, 0); throw y; } throw x; });
  }, function () { c.cerrar(); vEntrar(u.value); }, 'Volver');
}
function vCrear() {
  var a = activo(); if (!a) { try { EndoPerfil.addUser(); toast('Primero crea tu usuario; después, tu cuenta'); } catch (e) { } return; }
  if (!EndoAcceso.hasPin(a.id)) { EndoAcceso.crearPara(a.id, function (ok) { if (ok) setTimeout(vCrear, 350); }); return; }
  var c = caja1('Crear mi cuenta', 'Para ' + (a.nombre || 'tu usuario') + '. Después entras con ella en cualquier box.');
  var u = campo(c.box, 'Usuario', { ph: 'Ej: lvelez' }), p = campo(c.box, 'Contraseña', { clave: true, nota: MINP + ' caracteres o más. Tres o cuatro palabras sueltas funcionan muy bien.' }), p2 = campo(c.box, 'Repite la contraseña', { clave: true });
  var pr = casilla(c.box, 'Este equipo es solo mío', 'No lo marques en un box compartido.');
  c.box.appendChild(mk('p', 'nubnota', 'Se guardan en la nube, cifrados con tu contraseña: tu perfil y firma, tu clave numérica, plantillas, combos y preferencias. Nunca se suben datos de pacientes, informes, fotos ni «Mis números». Si en una plantilla escribiste datos de un paciente, bórralos antes.'));
  acciones(c, 'Crear cuenta', function () {
    var U1 = normU(u.value), e = malUsuario(U1) || malaClave(p.value, U1) || (p.value !== p2.value ? 'Las contraseñas no coinciden.' : ''); if (e) return e;
    return crear(U1, p.value, pr.checked).then(function (cod) { c.cerrar(); var o = document.querySelector('.ov'); if (o) o.remove(); verCodigo(cod, 'Tu cuenta está lista', function () { S.setItem(P + 'nubeAviso', 'creada'); recarga(); }); });
  }, c.cerrar);
}
function vContra(modo) { // 'cambiar' | 'renovar' | 'borrar'
  var n = N0(); if (!n) return;
  var T = { cambiar: ['Cambiar mi contraseña', 'Se cerrará tu sesión en los demás equipos.', 'Cambiar'], renovar: ['Confirma tu contraseña', 'Tu sesión venció. Tus cambios están guardados aquí, cifrados, y suben al entrar.', 'Entrar'], borrar: ['Eliminar mi cuenta', 'Se borra de la nube y no se puede deshacer. ' + (n.m === 'propio' ? 'Tus datos siguen en este computador.' : 'Al salir de este box no quedará nada tuyo.'), 'Eliminar cuenta'] }[modo];
  var c = caja1(T[0], T[1]), p = campo(c.box, modo === 'cambiar' ? 'Contraseña actual' : 'Contraseña de ' + n.u, { clave: true }), q = modo === 'cambiar' ? campo(c.box, 'Contraseña nueva', { clave: true, nota: MINP + ' caracteres o más' }) : null;
  acciones(c, T[2], function () {
    if (!p.value) return 'Escribe tu contraseña.';
    if (modo === 'renovar') return renovar(p.value).then(function () { c.cerrar(); toast('Listo: tu cuenta está al día ✓'); });
    if (modo === 'borrar') return llaves(n.u, p.value, 'clave').then(function (k) { return pedir('POST', '/v1/borrar', { id: n.id, auth: k.auth }); }).then(function () { Z = null; ['nubePend', 'nubeBorr'].forEach(del); if (n.m === 'visita') cierra(); else { del('nube'); del('nubeSes'); } S.setItem(P + 'nubeAviso', 'borrada'); recarga(); });
    var e = malaClave(q.value, n.u); if (e) return e;
    return nuevaClave(n.u, { pass: p.value }, q.value).then(function (cod) { c.cerrar(); verCodigo(cod, 'Tu código nuevo', function () { toast('Contraseña cambiada ✓'); }); });
  }, c.cerrar);
}
function vSalir() {
  var n = N0(); if (!n) return; if (document.querySelector('.nubov')) return;
  var s = sinCopiar(); if (!s) { toast('Cerrando tu sesión…', 8000); salir(); return; }
  var c = caja1('Hay un informe sin copiar', 'Si sales ahora, queda cifrado en este equipo por 24 horas y lo recuperas al entrar aquí con tu cuenta. Los datos del paciente y las fotos no se guardan.');
  acciones(c, 'Salir igual', function () { return salir(); }, c.cerrar, 'Seguir en el informe');
}
// al abrir en un equipo donde nadie entró con su cuenta: lo primero es preguntar si ya tiene una
function vPregunta() {
  if (!SUB || N0() || N.get('nubeNoPreg') || (EndoAcceso.primera && EndoAcceso.primera()) || document.querySelector('.nubov') || !document.querySelector('.acclock.acclk')) return;
  var c = caja1('¿Ya tienes tu cuenta de EndoInforme?', 'Al entrar con ella, este equipo recuerda tu firma, tus plantillas y tus preferencias.'), hay = perfiles().list.length;
  var si = btn('btn primary accok', 'Sí, entrar con mi cuenta', function () { c.cerrar(); vEntrar('', vPregunta); });
  c.box.appendChild(si);
  c.box.appendChild(btn('btn accok', 'Soy nuevo: crear mi cuenta', function () { c.cerrar(); nuevoAqui(); }));
  c.ov._num = true; c.ov._ok = si; c.ov._esc = c.cerrar;
  var f = mk('div', 'accfoot'); f.appendChild(btn('acclink', hay ? 'Usar la clave de este equipo' : 'Seguir sin cuenta', c.cerrar));
  if (hay) f.appendChild(btn('acclink', 'No preguntar más en este equipo', function () { try { put('nubeNoPreg', 1); } catch (e) { } c.cerrar(); }));
  c.box.appendChild(f); setTimeout(function () { si.focus(); }, 60);
}
// crear exige pasar antes la clave del equipo; apenas se abre (y hay un usuario), sigue solo con la cuenta
function nuevoAqui() {
  var pedido = false, t0 = Date.now(); clearInterval(nuevoAqui.t);
  toast(perfiles().list.length ? 'Primero entra con la clave de este equipo; después creas tu cuenta' : 'Primero la clave maestra de instalación; después creas tu cuenta', 7000);
  nuevoAqui.t = setInterval(function () {
    if (N0() || Date.now() - t0 > 6e5) { clearInterval(nuevoAqui.t); return; }
    if (document.querySelector('.acclock, .ov, .usrov')) return;
    if (activo()) { clearInterval(nuevoAqui.t); vCrear(); } else if (!pedido) { pedido = true; try { EndoPerfil.addUser(); } catch (e) { } } else clearInterval(nuevoAqui.t);
  }, 700);
}
N.pregunta = vPregunta; N.entra = function (atras) { vEntrar('', atras); }; N.hay = function () { return !!SUB; };
// enlaces de la pantalla de clave (acceso.js los pide al armarla)
N.pie = function (foot) {
  if (!SUB) return; var n = N0();
  if (n && n.m === 'visita') foot.appendChild(btn('acclink nubent', 'Soy otro médico: cerrar esta sesión', function () { if (sinCopiar()) vSalir(); else { this.disabled = true; this.textContent = 'Cerrando…'; salir(); } }));
  else if (!n) foot.appendChild(btn('acclink nubent', 'Entrar con mi cuenta', function () { vEntrar(); }));
};
(function () { var L1 = document.querySelector('.acclock.acclk .accbox'); if (L1 && !L1.querySelector('.nubent')) { var f = L1.querySelector('.accfoot'); if (!f) { f = mk('div', 'accfoot'); L1.appendChild(f); } N.pie(f); } vPregunta(); })();

// ---------- Ajustes › Mi usuario ----------
var EST = { ok: 'Al día', red: 'Sin conexión: tus cambios suben solos cuando vuelva', error: 'No se pudo guardar en la nube; se reintenta solo', vencida: 'Tu sesión venció: confirma tu contraseña', grande: 'Tu perfil es muy pesado: borra plantillas que no uses o achica la firma' };
function ajustes(m) {
  var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes') return; var s = m.querySelector('.nubset'); if (!s) { s = mk('div', 'accset nubset'); m.insertBefore(s, (m.querySelector(':scope > .sub') || m.querySelector('h2')).nextSibling); }
  s.innerHTML = ''; var n = N0(), d = mk('div'), r = mk('div', 'accbtns'), cie = function (fn) { return function () { var o = m.closest('.ov'); if (o) o.remove(); fn(); }; };
  d.appendChild(mk('b', null, 'Mi cuenta para todos los boxes'));
  if (!SUB) d.appendChild(mk('span', null, 'Para usarla, abre EndoInforme en la web o en la app instalada.'));
  else if (!n) { d.appendChild(mk('span', null, 'Entra con tu usuario en cualquier computador y encuentra tu firma, tus plantillas y tus preferencias.')); r.appendChild(btn('btn sm primary', 'Crear mi cuenta', cie(vCrear))); r.appendChild(btn('btn sm ghost', 'Ya tengo cuenta', cie(function () { vEntrar(); }))); }
  else {
    d.appendChild(mk('span', null, n.u + ' · ' + (n.m === 'propio' ? 'computador propio' : 'box compartido: al salir no queda nada tuyo')));
    var x = mk('span', 'nubest', mio() ? EST[est] : Z ? 'En pausa: está activo otro usuario de este computador' : EST.vencida); x.dataset.e = est; d.appendChild(x);
    if (est === 'vencida' || !Z) r.appendChild(btn('btn sm primary', 'Confirmar contraseña', cie(function () { vContra('renovar'); })));
    r.appendChild(btn('btn sm', 'Cerrar sesión', cie(vSalir))); r.appendChild(btn('btn sm ghost', 'Cambiar contraseña', cie(function () { vContra('cambiar'); }))); r.appendChild(btn('btn sm ghost danger', 'Eliminar cuenta', cie(function () { vContra('borrar'); })));
  }
  if (n) Array.prototype.forEach.call(m.querySelectorAll('.sub, small'), function (x) { x.textContent = x.textContent.replace('Se guardan en este navegador.', 'Tus ajustes te siguen con tu cuenta.').replace('solo en tu usuario y en este equipo', 'en tu cuenta'); });
  s.appendChild(d); if (r.childNodes.length) s.appendChild(r);
}
function cadaAjustes() { Array.prototype.forEach.call(document.querySelectorAll('.ov > .modal'), ajustes); }
new MutationObserver(function (M) { if (M.some(function (x) { return [].some.call(x.addedNodes, function (e) { return e.classList && e.classList.contains('ov'); }); })) cadaAjustes(); quizasRecarga(); }).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] });
document.addEventListener('endo:nube', function () { cadaAjustes(); if (est === 'vencida' && !pinta.v) { pinta.v = 1; toast('Tu sesión de la cuenta venció. Tus cambios siguen guardados aquí.', 9000, { label: 'Entrar', fn: function () { vContra('renovar'); } }); } if (est === 'ok') pinta.v = 0; });

// ---------- marcha ----------
leeSes(); if (N0() && !Z) est = 'vencida';
if (Z) visto = Z.base && igual(reunir(N0().p, Z.eq), Z.base) ? huella() : '';
var ult = Date.now(), nt = 0;
function vivo() { var n = N0(); if (n && n.m === 'visita' && Z) try { put('nubeVivo', String(Date.now())); } catch (e) { } }
function pulso() {
  if (irse || !N0() || !Z) return; vivo(); guardaBorr(); nt++;
  if (mio() && Z.tok && (huella() !== visto || (nt % 15 === 0 && pendGet()))) subir();
  // box compartido olvidado abierto: a los 30 min sin tocar nada se bloquea (nunca con la sala o un dictado andando)
  if (N0().m === 'visita' && Date.now() - ult > 30 * 6e4 && !document.querySelector('.acclock, .sala') && !document.querySelector('[class*="mic"].on')) { ult = Date.now(); EndoAcceso.lock(); }
}
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (e) { window.addEventListener(e, function () { ult = Date.now(); }, { capture: true, passive: true }); });
setInterval(pulso, 4000); vivo(); if (Z) traer().then(function () { if (huella() !== visto) subir(); });
window.addEventListener('online', function () { subir(); });
document.addEventListener('visibilitychange', function () { if (irse || !Z) return; if (document.visibilityState === 'hidden') { guardaBorr(); if (huella() !== visto) subir(); } else if (Date.now() - (traer.t || 0) > 6e4) { traer.t = Date.now(); traer(); } });
window.addEventListener('pagehide', function () { var n = N0(); if (n && n.m === 'visita' && Z && !irse) del('nubeVivo'); });
window.addEventListener('pageshow', function (e) { if (e.persisted) { if (N0() && !leeSes() && N0().m === 'visita') { N.aCasa(); recarga(); } else vivo(); } });
// otra pestaña cerró la sesión: esta no puede seguir mostrando los datos de ese médico
window.addEventListener('storage', function (e) { if (e.key === P + 'nube' && !irse) { S.removeItem(P + 'nubeSes'); S.removeItem(P + 'desbloqueo'); recarga(); } });
try { var av = S.getItem(P + 'nubeAviso'); if (av) { S.removeItem(P + 'nubeAviso'); setTimeout(function () { toast(av === 'falta' ? 'Sesión cerrada. Sin conexión: tus últimos cambios quedaron cifrados en este equipo y suben cuando vuelvas a entrar aquí.' : av === 'creada' ? 'Cuenta creada ✓ Ya puedes entrar en cualquier box' : av === 'borrada' ? 'Cuenta eliminada de la nube ✓' : 'Sesión cerrada ✓ No quedó nada tuyo en este equipo', av === 'falta' ? 12000 : 5000); }, 500); } } catch (e) { }
N.activa = function () { return !!N0(); }; N.visita = function () { var n = N0(); return !!(n && n.m === 'visita'); };
N.salir = vSalir; N.entrar = vEntrar; N.crear = vCrear; N.estado = function () { return est; };
N._t = { entrar: entrar, crear: crear, salir: salir, nuevaClave: nuevaClave, renovar: renovar, subir: subir, traer: traer, junta: junta, reunir: reunir, malaClave: malaClave };

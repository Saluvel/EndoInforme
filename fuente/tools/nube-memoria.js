// Datos del servicio de cuentas en memoria, con la misma interfaz que d1() de nube/worker.js (para los casos de prueba)
module.exports = function () {
  var C = new Map(), S = new Map(), I = new Map();
  return {
    C: C, S: S, I: I,
    cuenta: async function (id) { var c = C.get(id); return c ? Object.assign({}, c) : null; }, total: async function () { return C.size; },
    crear: async function (c) { if (C.has(c.id)) return false; C.set(c.id, Object.assign({ rev: 1 }, c)); return true; },
    guardar: async function (id, d, rev, t) { var c = C.get(id); if (!c || c.rev !== rev) return false; c.d = d; c.rev++; c.t = t; return true; },
    clave: async function (id, x) { Object.assign(C.get(id), x); S.forEach(function (s, k) { if (s.id === id) S.delete(k); }); },
    borrar: async function (id) { C.delete(id); S.forEach(function (s, k) { if (s.id === id) S.delete(k); }); },
    sesion: async function (t, a) { var s = S.get(t); return s && s.vence > a ? s : null; }, abrir: async function (t, id, v) { S.set(t, { t: t, id: id, vence: v }); }, cerrar: async function (t) { S.delete(t); },
    intento: async function (k, a, v) { var x = I.get(k); if (!x || x.hasta < a) I.set(k, x = { n: 0, hasta: a + v }); return ++x.n; }, olvidar: async function (k) { I.delete(k); }, limpiar: async function () { }
  };
};

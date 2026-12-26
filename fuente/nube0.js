/* ===== nube0.js — cuenta en la nube: lo que debe pasar ANTES de que la app lea sus datos (va antes de core.js) =====
   En un box compartido, quien entra con su cuenta está «de visita»: lo que había en el equipo se guarda aparte (nubeCasa) y
   vuelve al salir. Si la ventana se cerró sin salir, vuelve aquí, al abrir: el siguiente médico nunca encuentra los
   datos del anterior. Lo de la visita que no alcanzó a subir queda cifrado (nubePend, nubeBorr). Resto: features/nube.js */
(function () {
  var P = 'endoinforme.v1.', L = window.localStorage, S = window.sessionStorage;
  // lo personal: cambia entero con cada médico. Lo demás (torre, fotos, voz, registro anónimo) es del equipo
  var PERS = ['medicos', 'claves', 'settings', 'gustos', 'prefs', 'templates', 'tplname', 'tpluse', 'combos', 'ctxMine', 'usage', 'uso', 'lastloc', 'masop', 'titulos', 'fotoed', 'dxdicc', 'dxmacros', 'dxvoz', 'dxleer', 'dxtono', 'dxmodo', 'dxauto', 'dxpvoz', 'dxpkw', 'sinMapa', 'trazo', 'mov', 'bienvenida', 'draft', 'draftT', 'aparte'];
  function get(k) { try { return JSON.parse(L.getItem(P + k) || 'null'); } catch (e) { return null; } }
  function foto() { var o = {}; PERS.forEach(function (k) { var v = L.getItem(P + k); if (v != null) o[k] = v; }); return o; }
  function poner(o) { PERS.forEach(function (k) { L.removeItem(P + k); }); PERS.forEach(function (k) { if (typeof o[k] === 'string') L.setItem(P + k, o[k]); }); }
  function aCasa() {
    var n = get('nube'); if (!n || n.m !== 'visita') return false;
    var c = get('nubeCasa'); poner(c && typeof c === 'object' ? c : {});
    ['nube', 'nubeCasa', 'nubeVivo'].forEach(function (k) { L.removeItem(P + k); });
    ['nubeSes', 'desbloqueo', 'respaldoPrevio'].forEach(function (k) { S.removeItem(P + k); }); return true;
  }
  var N = window.EndoNube = { url: String(window.ENDO_NUBE_URL || '').replace(/\/$/, ''), PERS: PERS, get: get, foto: foto, poner: poner, aCasa: aCasa, pie: function () { } };
  try {
    var n = get('nube'), ses = S.getItem(P + 'nubeSes');
    // otra pestaña con la visita andando (dio señales hace poco): no se toca nada
    if (n && n.m === 'visita' && !ses && Date.now() - (+get('nubeVivo') || 0) > 90000) aCasa();
    else if (ses && (!n || n.m !== 'visita')) { S.removeItem(P + 'nubeSes'); S.removeItem(P + 'desbloqueo'); }
  } catch (e) { console.error('nube0', e); }
})();

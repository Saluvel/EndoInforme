// App de escritorio: "Buscar actualizaciones" en Ajustes. Consulta el último release público en GitHub
// (Saluvel/EndoInforme), compara versiones y descarga el instalador correcto (Windows .exe / Mac .dmg).
// Las preferencias, usuarios, plantillas y clave viven en la carpeta de datos de la app: sobreviven a la actualización.
// En navegador/web no hace nada (la web ya se actualiza sola).
// Firma (PRIVSEC-5, v1.2.48): cada instalador del release trae su «.sig» (ed25519). La app de escritorio verifica
// la firma en Rust (src-tauri/src/firma.rs) antes de instalar; si falta o no calza no instala nada, y aquí se
// muestra el error y se ofrece la página de descargas (sin abrir sola la descarga de un archivo no verificado).
var T = window.__TAURI_INTERNALS__;
if (!T || typeof T.invoke !== 'function') return;
var API = 'https://api.github.com/repos/Saluvel/EndoInforme/releases/latest';
var REL = 'https://github.com/Saluvel/EndoInforme/releases/latest';
var info = null;
function getInfo() { return info ? Promise.resolve(info) : Promise.resolve(T.invoke('info_app')).then(function (x) { info = x || {}; return info; }).catch(function () { info = {}; return info; }); }
function cmp(a, b) { a = String(a || '').replace(/^v/, '').split('.').map(Number); b = String(b || '').replace(/^v/, '').split('.').map(Number); for (var i = 0; i < 3; i++) { var d = (a[i] || 0) - (b[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; }
function pickAsset(rel, os) {
  var as = (rel.assets || []).filter(function (a) { return a && a.browser_download_url; });
  var re = os === 'windows' ? /\.(exe|msi)$/i : os === 'macos' ? /\.dmg$/i : /\.(AppImage|deb)$/i;
  return as.filter(function (a) { return re.test(a.name); })[0] || null;
}
// Último release CON instalador para este sistema (v1.2.39): un release recién creado o de una compilación
// cancelada puede quedar sin instaladores; en ese caso se ofrece el anterior que sí los tiene.
var LIST = 'https://api.github.com/repos/Saluvel/EndoInforme/releases?per_page=15';
function lastRel(os) {
  return fetch(LIST, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (L) {
    L = (Array.isArray(L) ? L : []).filter(function (x) { return x && !x.draft && !x.prerelease && x.tag_name; }).sort(function (a, b) { return cmp(b.tag_name, a.tag_name); });
    return L.filter(function (x) { return pickAsset(x, os); })[0] || L[0] || null;
  }).catch(function () { return fetch(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); });
}
// .sig publicado junto al instalador (lo sube el workflow «Instaladores de escritorio»)
// inf.firma === false: app compilada sin clave pública (modo transición): basta el SHA-256 publicado, como hasta la v1.2.46
var sinClave = false;
function sigOf(rel, a) { if (!a) return null; if (sinClave) return true; return (rel.assets || []).filter(function (x) { return x && x.name === a.name + '.sig' && x.browser_download_url; })[0] || null; }
function abrir(url) { return Promise.resolve(T.invoke('abrir_url', { url: url })); }
function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function check(box, quiet) {
  var st = box.querySelector('.updst'), btn = box.querySelector('[data-upd]');
  st.className = 'updst'; st.textContent = 'Buscando…'; btn.disabled = true;
  return getInfo().then(function (inf) {
    return lastRel(inf.os).then(function (rel) {
      if (!rel) throw new Error('sin releases');
      btn.disabled = false;
      var nueva = String(rel.tag_name || '').replace(/^v/, ''), act = inf.version || '';
      if (!nueva) throw new Error('sin versión');
      if (cmp(nueva, act) <= 0) { st.className = 'updst ok'; st.textContent = 'Tienes la última versión (' + act + ') ✓'; return; }
      var a = pickAsset(rel, inf.os);
      st.className = 'updst new';
      st.innerHTML = '<b>Nueva versión ' + esc(nueva) + ' disponible</b> (tienes ' + esc(act) + ')' + (lista && nueva === nuevaVer ? ', ya descargada y verificada: se instala en segundos, o sola al cerrar EndoInforme.' : '.');
      sinClave = inf.firma === false;
      var plat = (inf.os === 'macos' || inf.os === 'windows') && inf.auto, firmada = !!sigOf(rel, a);
      var auto = a && firmada && /^sha256:[0-9a-f]{64}$/i.test(a.digest || '') && plat;
      if (a && plat && !firmada) st.appendChild(h('span', 'updsig', '<br>Esta versión no trae firma de seguridad (.sig): no se instala sola. Puedes descargarla a mano.'));
      if (auto) {
        var up = h('button', 'btn sm primary', 'Actualizar y reiniciar'); up.type = 'button';
        up.onclick = function () {
          // la app se cierra al actualizar: los datos del paciente del informe abierto no se guardan (solo viven en memoria)
          if (document.querySelector('#memb.filled') && !up.dataset.sure) { up.dataset.sure = '1'; up.textContent = 'Hay un paciente abierto: copia el informe antes. Toca de nuevo para actualizar igual'; return; }
          up.disabled = true; go.disabled = true;
          st.innerHTML = '<b>' + (lista && nueva === nuevaVer ? 'Instalando ' : 'Descargando e instalando ') + esc(nueva) + '…</b><br>EndoInforme se cerrará y volverá a abrirse solo en unos segundos. Tus usuarios, ajustes, plantillas y clave se mantienen.';
          try { window.EndoDisco && window.EndoDisco.save(); } catch (e) { }
          Promise.resolve(bajaP).catch(function () { }).then(function () { return T.invoke('actualizar', { url: a.browser_download_url, sha256: a.digest }); }).catch(function (e) {
            up.disabled = false; go.disabled = false;
            st.className = 'updst err';
            var msg = String(e && e.message || e || '');
            if (/^FIRMA:/.test(msg)) {
              // firma ausente o que no calza: no se instaló nada y NO se abre sola la descarga del mismo archivo
              st.innerHTML = '<b>No se instaló la actualización.</b> ' + esc(msg.replace(/^FIRMA:\s*/, '')) + '<br>Por seguridad no se descarga sola. Si quieres, descárgala a mano desde la página oficial de EndoInforme. ';
              var pg = h('button', 'btn sm', 'Abrir página de descargas'); pg.type = 'button';
              pg.onclick = function () { abrir(REL).catch(function () { st.textContent = 'No se pudo abrir. Entra a github.com/Saluvel/EndoInforme/releases'; }); };
              st.appendChild(pg);
              return;
            }
            st.innerHTML = 'No se pudo actualizar automáticamente: ' + esc(e && e.message || e) + '<br>Abriendo la descarga del instalador para que lo instales a mano… ';
            st.appendChild(go);
            setTimeout(function () { abrir(a.browser_download_url).catch(function () { }); }, 1200); // plan B automático: abre la descarga del instalador (el error queda a la vista)
          });
        };
        st.appendChild(document.createTextNode(' ')); st.appendChild(up);
      }
      var go = h('button', 'btn sm' + (auto ? ' ghost' : ' primary'), auto ? 'Descargar a mano' : a ? 'Descargar e instalar' : 'Ver descarga'); go.type = 'button';
      go.onclick = function () {
        abrir(a ? a.browser_download_url : REL).then(function () {
          st.innerHTML = '<b>Descargando ' + esc(a ? a.name : 'la nueva versión') + '…</b><br>' + (inf.os === 'macos' ? 'Abre el .dmg descargado, arrastra EndoInforme a Aplicaciones y elige “Reemplazar”.' : 'Abre el instalador descargado y sigue los pasos (cierra EndoInforme cuando lo pida).') + ' Tus usuarios, ajustes, plantillas y clave se mantienen.';
        }).catch(function () { st.textContent = 'No se pudo abrir la descarga. Entra a github.com/Saluvel/EndoInforme/releases'; });
      };
      st.appendChild(document.createTextNode(' ')); st.appendChild(go);
    });
  }).catch(function () { btn.disabled = false; if (!quiet) { st.className = 'updst err'; st.textContent = 'No se pudo consultar (¿sin internet?). Inténtalo de nuevo más tarde.'; } else st.textContent = ''; });
}
function inject() {
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.updset')) return;
    var sec = h('div', 'accset updset', '<div><b>Actualizaciones</b><span class="updver">EndoInforme para escritorio</span></div>');
    var b = h('button', 'btn sm', 'Buscar actualizaciones'); b.type = 'button'; b.setAttribute('data-upd', '');
    var row = h('div', 'accbtns'); row.appendChild(b); sec.appendChild(row);
    var st = h('div', 'updst'); st.setAttribute('role', 'status'); sec.appendChild(st);
    b.onclick = function () { check(sec); };
    getInfo().then(function (inf) { if (inf.version) sec.querySelector('.updver').textContent = 'Versión instalada: ' + inf.version; });
    // arriba de todo en Ajustes, justo bajo el título (v1.2.18, Lucho)
    var sub = m.querySelector(':scope > .sub') || t, anchor = sub.nextSibling;
    if (anchor) m.insertBefore(sec, anchor); else m.appendChild(sec);
    // desde el aviso del inicio: busca y, si se puede, actualiza de inmediato (un solo clic, v1.2.18)
    if (autoCheck) { autoCheck = false; check(sec).then(function () { var up = Array.prototype.filter.call(sec.querySelectorAll('button'), function (x) { return x.textContent === 'Actualizar y reiniciar'; })[0]; if (up) up.click(); }); }
  });
  pill();
}
// Aviso pequeño en la pantalla de inicio cuando hay versión nueva: lleva a Ajustes y actualiza
var nuevaVer = '', lista = false, autoCheck = false;
function pill() {
  var slot = document.querySelector('#home .hupd'); if (!slot) return;
  if (!nuevaVer) { slot.innerHTML = ''; return; }
  var txt = lista ? 'Versión ' + nuevaVer + ' lista · Actualizar' : 'Nueva versión ' + nuevaVer + ' · Actualizar';
  var b = slot.querySelector('.updpill');
  if (b) { if (b.dataset.t !== txt) { b.innerHTML = '<i></i>' + esc(txt); b.dataset.t = txt; } return; }
  b = h('button', 'updpill', '<i></i>' + esc(txt)); b.type = 'button'; b.dataset.t = txt;
  b.title = lista ? 'Ya está descargada: tócala para instalar ahora, o se instala sola al cerrar EndoInforme' : 'Hay una versión nueva de EndoInforme: se instala y la app se vuelve a abrir sola';
  b.onclick = function (e) { e.stopPropagation(); autoCheck = true; try { window.EndoUI.openSettings('eq'); } catch (er) { autoCheck = false; } };
  slot.appendChild(b);
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
// Al abrir (y cada 6 h con la app abierta): revisa si hay versión nueva, muestra el aviso en el inicio y
// descarga el instalador en segundo plano (verificado con SHA-256 y firma ed25519), así "Actualizar y reiniciar" es inmediato.
var bajando = false, bajaP = null; // bajaP: descarga en segundo plano en curso (Actualizar espera a que termine: no se bajan dos a la vez)
function revisar() {
  getInfo().then(function (inf) {
    sinClave = inf.firma === false;
    return lastRel(inf.os).catch(function () { return null; }).then(function (rel) {
      if (!rel || cmp(rel.tag_name, inf.version) <= 0) return;
      var v = String(rel.tag_name).replace(/^v/, '');
      if (v !== nuevaVer) { nuevaVer = v; lista = false; }
      pill();
      var a = pickAsset(rel, inf.os);
      if (lista || bajando || !a || !sigOf(rel, a) || !inf.auto || !/^sha256:[0-9a-f]{64}$/i.test(a.digest || '') || !(inf.os === 'macos' || inf.os === 'windows')) return;
      bajando = true;
      bajaP = Promise.resolve(T.invoke('descargar', { url: a.browser_download_url, sha256: a.digest })).then(function () { lista = true; pill(); }).catch(function () { }).then(function () { bajando = false; });
    });
  }).catch(function () { });
}
setTimeout(revisar, 3000);
setInterval(revisar, 6 * 3600e3);
window.EndoUI = window.EndoUI || {}; window.EndoUI.actualizar = { check: check };

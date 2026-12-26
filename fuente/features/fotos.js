/* ===== fotos.js — "Fotos del examen" =====
   Importa las fotos de la endoscopia (archivos, carpeta exportada desde AGFA/PACS, arrastrar y soltar, Ctrl+V),
   las ordena, permite rotar / quitar / elegir cuáles van al informe y, en forma OPCIONAL, etiquetarlas por sitio.
   El informe impreso agrega la sección "IMÁGENES:" en cuadrícula de 2, 3 o 4 columnas.
   Formatos: JPG, PNG, BMP, GIF, WEBP (nativos) · TIFF (decodificador propio: sin compresión, PackBits, LZW, Deflate;
   RGB, grises, paleta) · DICOM (.dcm o sin extensión: sin comprimir 8/16 bits, RLE y JPEG baseline encapsulado).
   Edición: fotoeditor.js (pantalla) y fotomotor.js (imagen). p.base es siempre el original; p.ed, los ajustes.
   PRIVACIDAD: las fotos son datos del paciente → viven SOLO en memoria (Blob + object URLs) y se borran al iniciar
   un nuevo informe. Nunca van a localStorage / sessionStorage / IndexedDB ni al borrador. Del DICOM solo se leen
   tags técnicos y fecha/hora (lista blanca); el grupo 0010 (nombre, RUT…) jamás se lee.
   Preferencias (no fotos): endoinforme.v1.fotosOn · endoinforme.v1.fotosEtiquetas · endoinforme.v1.fotosCfg */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KON = 'endoinforme.v1.fotosOn', KLAB = 'endoinforme.v1.fotosEtiquetas', KCFG = 'endoinforme.v1.fotosCfg';
function lsG(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
var ON = lsG(KON, true) !== false, // encendido por defecto (Lucho, v1.2.38); se respeta si alguien lo apagó
    LAB = lsG(KLAB, false) === true;
var CFG = Object.assign({ cols: 3, ley: true, pos: 'antes' }, (function (x) { return x && typeof x === 'object' ? x : {}; })(lsG(KCFG, {})));
function saveCfg() { lsS(KCFG, CFG); }
function $(s, r) { return (r || document).querySelector(s); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, html, title, fn) { var b = mk('button', cls); b.type = 'button'; b.innerHTML = html; if (title) { b.title = title; if (!/\w/.test(b.textContent)) b.setAttribute('aria-label', title); } if (fn) b.onclick = fn; return b; }
function toast(m, ms, a) { try { U.rapido.toast(m, ms, a); } catch (e) { } }
function rmo() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
function ico(p, w) { return '<svg class="ico" width="' + (w || 16) + '" height="' + (w || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
var I = {
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  rot: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', chk: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', zoom: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8v6M8 11h6"/>',
  l: '<path d="M15 5l-7 7 7 7"/>', r: '<path d="M9 5l7 7-7 7"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', sort: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', grid: '<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V5a1 1 0 0 1 1-1h10v1"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>'
};

// ---------- sitios del examen ----------
var SITES = {
  eda: [['esofago', 'Esófago', 'Esófago'], ['ueg', 'UEG', 'Unión esofagogástrica'], ['fondo', 'Fondo / retroflexión', 'Fondo gástrico en retroflexión'], ['cuerpo', 'Cuerpo', 'Cuerpo gástrico'], ['angulo', 'Ángulo', 'Ángulo gástrico'], ['antro', 'Antro', 'Antro gástrico'], ['piloro', 'Píloro', 'Píloro'], ['bulbo', 'Bulbo', 'Bulbo duodenal'], ['d2', 'D2', 'Segunda porción duodenal']],
  colono: [['ileon', 'Íleon', 'Íleon terminal'], ['ciego', 'Válvula / ciego', 'Válvula ileocecal y ciego'], ['asc', 'Ascendente', 'Colon ascendente'], ['transv', 'Transverso', 'Colon transverso'], ['desc', 'Descendente', 'Colon descendente'], ['sigma', 'Sigmoides', 'Colon sigmoides'], ['recto', 'Recto', 'Recto'], ['retro', 'Retroflexión rectal', 'Recto en retroflexión']]
};
// orden típico de captura (para sugerir): EDA entra hasta D2 y en retroflexión documenta ángulo y fondo; colon desde el ciego hacia afuera
var CAPT = { eda: ['esofago', 'ueg', 'cuerpo', 'antro', 'piloro', 'bulbo', 'd2', 'angulo', 'fondo'], colono: ['ileon', 'ciego', 'asc', 'transv', 'desc', 'sigma', 'recto', 'retro'] };
var SITE = {}; Object.keys(SITES).forEach(function (k) { SITES[k].forEach(function (s) { SITE[s[0]] = { id: s[0], short: s[1], long: s[2], ex: k }; }); });
function exam() { try { return U.state().exam || 'eda'; } catch (e) { return 'eda'; } }
function examSites() { var ex = exam(); return ex === 'ambos' ? SITES.eda.concat(SITES.colono) : (SITES[ex] || SITES.eda); }
function captOrder() { var ex = exam(); return ex === 'ambos' ? CAPT.eda.concat(CAPT.colono) : (CAPT[ex] || CAPT.eda); }

// ---------- estado (solo memoria) ----------
var P = [];            // fotos: {id,name,date,inst,frame,base,url,turl,w,h,rot,inf,site,txt,fuid,ed,cap,big}
var manual = false;    // el usuario reordenó a mano
var notes = {};        // avisos de formatos no soportados (para el banner de la galería)
var seq = 0;
function nid() { return 'f' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6); }
function nInf() { var n = 0; P.forEach(function (p) { if (p.inf) n++; }); return n; }
function freeP(p) { try { if (p.url) URL.revokeObjectURL(p.url); if (p.turl) URL.revokeObjectURL(p.turl); } catch (e) { } p.base = null; p.url = p.turl = ''; }
function clearAll(silent) {
  var had = P.length; P.forEach(freeP); P = []; manual = false; notes = {}; IMPORT.gen++; Object.keys(IMPORT.para).forEach(function (g) { if (IMPORT.para[g].en) delete IMPORT.para[g]; });
  if (U.fotoed) U.fotoed.close(true); closeLB(); closePick();
  if (G) renderGal(); updBtn(); syncBlock();
  if (had && !silent) toast('Fotos del examen borradas (' + had + ')');
}

// ---------- utilidades binarias ----------
function asc(u8, o, n) { var s = ''; for (var i = 0; i < n && o + i < u8.length; i++) s += String.fromCharCode(u8[o + i]); return s; }
function E(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
function natCmp(a, b) { try { return COLL.compare(a, b); } catch (e) { return a < b ? -1 : a > b ? 1 : 0; } }
var COLL = (window.Intl && Intl.Collator) ? new Intl.Collator('es', { numeric: true, sensitivity: 'base' }) : { compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; } };
function sniff(u8, name) {
  if (u8.length >= 132 && asc(u8, 128, 4) === 'DICM') return 'dicom';
  if (u8[0] === 0xFF && u8[1] === 0xD8 && u8[2] === 0xFF) return 'jpeg';
  if (u8[0] === 0x89 && asc(u8, 1, 3) === 'PNG') return 'png';
  if (asc(u8, 0, 4) === 'GIF8') return 'gif';
  if (u8[0] === 0x42 && u8[1] === 0x4D) return 'bmp';
  if (asc(u8, 0, 4) === 'RIFF' && asc(u8, 8, 4) === 'WEBP') return 'webp';
  if ((u8[0] === 0x49 && u8[1] === 0x49 && u8[2] === 42 && u8[3] === 0) || (u8[0] === 0x4D && u8[1] === 0x4D && u8[2] === 0 && u8[3] === 42)) return 'tiff';
  if ((u8[0] === 0x49 && u8[1] === 0x49 && u8[2] === 43) || (u8[0] === 0x4D && u8[1] === 0x4D && u8[3] === 43)) return 'tiff';
  if (asc(u8, 4, 4) === 'ftyp') { var b = asc(u8, 8, 4); if (/hei|hev|mif1|msf1|avif|avis/.test(b)) return /avi/.test(b) ? 'avif' : 'heic'; return 'video'; }
  if (u8[0] === 0x50 && u8[1] === 0x4B && (u8[2] === 3 || u8[2] === 5 || u8[2] === 7)) return 'zip';
  if (u8[0] === 0x25 && asc(u8, 1, 3) === 'PDF') return 'pdf';
  if (u8[0] === 0 && u8[1] === 0 && u8[2] === 1 && (u8[3] === 0xBA || u8[3] === 0xB3)) return 'video';
  if (/\.(avi|mp4|mov|mpe?g|wmv|mkv|m4v)$/i.test(name || '')) return 'video';
  // DICOM sin preámbulo (algunos PACS antiguos): empieza con un tag del grupo 0002 o 0008
  if (u8.length > 8 && (u8[0] === 2 || u8[0] === 8) && u8[1] === 0 && (/^[A-Z]{2}$/.test(asc(u8, 4, 2)) || (u8[6] === 0 && u8[7] === 0) || /\.(dcm|dicom|dic)$/i.test(name || ''))) return 'dicom';
  if (/\.(dcm|dicom|dic)$/i.test(name || '')) return 'dicom';
  return '';
}
function inflate(u8, fmt) {
  if (typeof DecompressionStream === 'undefined') return Promise.reject(E('nodeflate'));
  return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(fmt))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
}
function packbits(src, outLen) {
  var out = new Uint8Array(outLen), i = 0, o = 0, n = src.length;
  while (i < n && o < outLen) {
    var c = src[i++];
    if (c < 128) { var k = Math.min(c + 1, outLen - o, n - i); out.set(src.subarray(i, i + k), o); o += c + 1; i += c + 1; }
    else if (c > 128) { var k2 = 257 - c, b = src[i++]; out.fill(b, o, Math.min(outLen, o + k2)); o += k2; }
  }
  return out;
}
// LZW de TIFF (MSB primero, códigos 9–12 bits, "early change")
function lzw(src, outLen) {
  var out = new Uint8Array(Math.max(outLen, 1)), op = 0;
  var pre = new Int32Array(4096), suf = new Uint8Array(4096), len = new Int32Array(4096), fst = new Uint8Array(4096);
  for (var i = 0; i < 256; i++) { pre[i] = -1; suf[i] = i; len[i] = 1; fst[i] = i; }
  var bit = 0, nb = 9, next = 258, old = -1, total = src.length * 8;
  function grow(n) { if (op + n > out.length) { var o2 = new Uint8Array(Math.max(out.length * 2, op + n)); o2.set(out); out = o2; } }
  function emit(c) { var l = len[c]; grow(l); var p = op + l - 1; while (c >= 0) { out[p--] = suf[c]; c = pre[c]; } op += l; }
  while (bit + nb <= total) {
    var p0 = bit >> 3, w = ((src[p0] << 16) | ((src[p0 + 1] || 0) << 8) | (src[p0 + 2] || 0)) >>> 0;
    var code = (w >>> (24 - (bit & 7) - nb)) & ((1 << nb) - 1); bit += nb;
    if (code === 257) break;
    if (code === 256) { nb = 9; next = 258; old = -1; continue; }
    if (old < 0) { if (code > 255) break; emit(code); old = code; continue; }
    if (code < next) { emit(code); if (next < 4096) { pre[next] = old; suf[next] = fst[code]; len[next] = len[old] + 1; fst[next] = fst[old]; next++; } }
    else if (code === next && next < 4096) { pre[next] = old; suf[next] = fst[old]; len[next] = len[old] + 1; fst[next] = fst[old]; next++; emit(code); }
    else break;
    old = code;
    if (next >= (1 << nb) - 1 && nb < 12) nb++;
  }
  return op === out.length ? out : out.subarray(0, op);
}
function canvasRGBA(w, h, data) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return c; }
function exifDateTiff(u8, base) {
  try {
    var le = u8[base] === 0x49, dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var r16 = function (p) { return dv.getUint16(base + p, le); }, r32 = function (p) { return dv.getUint32(base + p, le); };
    var readIFD = function (off) { var n = r16(off), m = {}; for (var i = 0; i < n; i++) { var p = off + 2 + i * 12; m[r16(p)] = { t: r16(p + 2), c: r32(p + 4), v: r32(p + 8), p: p + 8 }; } return m; };
    var str = function (e) { if (!e) return ''; return asc(u8, base + (e.c > 4 ? e.v : e.p), Math.min(e.c, 32)); };
    var i0 = readIFD(r32(4)), s = '';
    if (i0[0x8769]) { var ex = readIFD(i0[0x8769].v); s = str(ex[0x9003]) || str(ex[0x9004]); }
    return parseExif(s || str(i0[0x0132]));
  } catch (e) { return null; }
}
function parseExif(s) { var m = /^(\d{4}):(\d\d):(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(s || ''); if (!m || m[1] === '0000') return null; return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]); }
function jpegDate(u8) {
  if (u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
  var p = 2;
  while (p + 4 < u8.length) {
    if (u8[p] !== 0xFF) return null;
    var m = u8[p + 1], L = (u8[p + 2] << 8) | u8[p + 3];
    if (m === 0xE1 && asc(u8, p + 4, 6) === 'Exif\0\0') return exifDateTiff(u8, p + 10);
    if (m === 0xDA || m === 0xD9) return null;
    p += 2 + L;
  }
  return null;
}

// ---------- TIFF ----------
function tiffDecode(buf) {
  var u8 = new Uint8Array(buf), dv = new DataView(buf), le = u8[0] === 0x49, N = u8.length;
  if (dv.getUint16(2, le) === 43) return Promise.reject(E('tiffcomp', 'BigTIFF'));
  var SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  var pages = [], ifd = dv.getUint32(4, le), guard = 0;
  while (ifd && ifd + 2 <= N && guard++ < 64) {
    var cnt = dv.getUint16(ifd, le), T = {};
    if (ifd + 2 + cnt * 12 > N) break;
    for (var i = 0; i < cnt; i++) { var p = ifd + 2 + i * 12; T[dv.getUint16(p, le)] = { t: dv.getUint16(p + 2, le), c: dv.getUint32(p + 4, le), p: p + 8 }; }
    pages.push(T); ifd = ifd + 2 + cnt * 12 + 4 <= N ? dv.getUint32(ifd + 2 + cnt * 12, le) : 0;
  }
  function vals(e) {
    if (!e) return null; var sz = SZ[e.t] || 1, tot = sz * e.c, off = tot <= 4 ? e.p : dv.getUint32(e.p, le), a = [];
    if (off + tot > N) return null;
    for (var k = 0; k < e.c; k++) {
      var q = off + k * sz;
      switch (e.t) { case 3: a.push(dv.getUint16(q, le)); break; case 4: a.push(dv.getUint32(q, le)); break; case 8: a.push(dv.getInt16(q, le)); break; case 9: a.push(dv.getInt32(q, le)); break; case 6: a.push(dv.getInt8(q)); break; case 5: a.push(dv.getUint32(q, le) / (dv.getUint32(q + 4, le) || 1)); break; default: a.push(u8[q]); }
    }
    return a;
  }
  var main = pages.filter(function (T) { var a = vals(T[254]); return !(a && (a[0] & 1)); });
  if (!main.length) main = pages.slice(0, 1);
  var out = [];
  return main.slice(0, 60).reduce(function (pr, T) {
    return pr.then(function () { return page(T).then(function (c) { out.push(c); }); });
  }, Promise.resolve()).then(function () { return out; });

  function page(T) {
    function v1(tag, d) { var a = vals(T[tag]); return a && a.length ? a[0] : d; }
    var w = v1(256, 0), h = v1(257, 0), bpsA = vals(T[258]) || [1], spp = v1(277, 1), comp = v1(259, 1), photo = v1(262, spp >= 3 ? 2 : 1);
    var planar = v1(284, 1), pred = v1(317, 1), b = bpsA[0], cm = vals(T[320]), date = null;
    if (T[306]) { var e306 = T[306]; date = parseExif(asc(u8, e306.c > 4 ? dv.getUint32(e306.p, le) : e306.p, Math.min(e306.c, 32))); }
    if (!w || !h) return Promise.reject(E('tiffcomp', 'sin dimensiones'));
    if (comp === 6 || comp === 7 || comp === 34712 || photo === 6 && comp !== 1) return Promise.reject(E('tiffcomp', 'JPEG en TIFF'));
    if (bpsA.some(function (x) { return x !== b; }) || [1, 2, 4, 8, 16].indexOf(b) < 0 || pred === 3 || [0, 1, 2, 3, 5].indexOf(photo) < 0) return Promise.reject(E('tiffcomp', 'variante TIFF'));
    if ([1, 5, 8, 32773, 32946].indexOf(comp) < 0) return Promise.reject(E('tiffcomp', 'compresión ' + comp));
    var tiled = !!T[322], offs = vals(T[tiled ? 324 : 273]) || [], cnts = vals(T[tiled ? 325 : 279]) || [];
    var cw = tiled ? v1(322, w) : w, ch = tiled ? v1(323, h) : Math.min(v1(278, h) || h, h);
    var pl = planar === 2 && spp > 1, sppC = pl ? 1 : spp, planes = pl ? spp : 1;
    var rb = Math.ceil(w * sppC * b / 8), crb = Math.ceil(cw * sppC * b / 8), bpp = sppC * b / 8;
    var R = []; for (var q = 0; q < planes; q++) R.push(new Uint8Array(rb * h));
    var across = Math.ceil(w / cw), down = Math.ceil(h / ch), per = across * down;
    var jobs = offs.map(function (off, idx) {
      var plane = pl ? Math.floor(idx / per) : 0, k = idx % per, tx = k % across, ty = Math.floor(k / across);
      if (plane >= planes) return Promise.resolve();
      var rows = tiled ? ch : Math.min(ch, h - ty * ch), exp = crb * rows, cnt = cnts[idx] || 0;
      var src = u8.subarray(off, Math.min(N, off + (cnt || exp)));
      var dec = comp === 1 ? Promise.resolve(src) : comp === 5 ? Promise.resolve(lzw(src, exp)) : comp === 32773 ? Promise.resolve(packbits(src, exp)) : inflate(src, 'deflate');
      return dec.then(function (d) {
        if (pred === 2) unpredict(d, rows, crb, b >= 8 ? sppC : 1, b);
        for (var r = 0; r < rows; r++) {
          var y = ty * ch + r; if (y >= h) break;
          var dx = Math.floor(tx * cw * bpp), n = Math.min(crb, rb - dx), so = r * crb;
          if (so >= d.length) break;
          R[plane].set(d.subarray(so, Math.min(d.length, so + n)), y * rb + dx);
        }
      });
    });
    function unpredict(d, rows, rowB, st, bits) {
      for (var r = 0; r < rows; r++) {
        var o = r * rowB;
        if (bits === 8) { for (var i = o + st; i < o + rowB && i < d.length; i++) d[i] = (d[i] + d[i - st]) & 255; }
        else if (bits === 16) {
          for (var j = st; j < rowB / 2; j++) {
            var a = o + j * 2, z = o + (j - st) * 2; if (a + 1 >= d.length) break;
            var va = le ? d[a] | (d[a + 1] << 8) : (d[a] << 8) | d[a + 1], vz = le ? d[z] | (d[z + 1] << 8) : (d[z] << 8) | d[z + 1], s = (va + vz) & 65535;
            if (le) { d[a] = s & 255; d[a + 1] = s >> 8; } else { d[a] = s >> 8; d[a + 1] = s & 255; }
          }
        }
      }
    }
    return Promise.all(jobs).then(function () {
      var px = new Uint8ClampedArray(w * h * 4), max = (1 << b) - 1;
      function g(x, y, s) {
        if (b === 8) return pl ? R[s][y * rb + x] : R[0][y * rb + x * spp + s];
        if (b === 16) { var A = pl ? R[s] : R[0], o = pl ? y * rb + x * 2 : y * rb + (x * spp + s) * 2; return le ? A[o] | (A[o + 1] << 8) : (A[o] << 8) | A[o + 1]; }
        var bi = (x * spp + s) * b, by = R[0][y * rb + (bi >> 3)]; return (by >> (8 - b - (bi & 7))) & max;
      }
      var lo = 0, hi = max;
      if (b === 16 && (photo === 0 || photo === 1)) { lo = 65535; hi = 0; for (var y0 = 0; y0 < h; y0 += 2) for (var x0 = 0; x0 < w; x0 += 2) { var vv = g(x0, y0, 0); if (vv < lo) lo = vv; if (vv > hi) hi = vv; } if (hi <= lo) hi = lo + 1; }
      var sc = 255 / (hi - lo), alpha = spp > (photo === 2 ? 3 : photo === 5 ? 4 : 1), aS = photo === 2 ? 3 : photo === 5 ? 4 : 1, nC = cm ? cm.length / 3 : 0;
      for (var y = 0, j = 0; y < h; y++) for (var x = 0; x < w; x++, j += 4) {
        var r, gg, bb;
        if (photo === 2) { r = g(x, y, 0); gg = g(x, y, 1); bb = g(x, y, 2); if (b === 16) { r >>= 8; gg >>= 8; bb >>= 8; } else if (b < 8) { r = r * 255 / max; gg = gg * 255 / max; bb = bb * 255 / max; } }
        else if (photo === 3) { var ix = g(x, y, 0); if (cm && ix < nC) { r = cm[ix] >> 8; gg = cm[nC + ix] >> 8; bb = cm[2 * nC + ix] >> 8; } else r = gg = bb = 0; }
        else if (photo === 5) { var c = g(x, y, 0), m2 = g(x, y, 1), ye = g(x, y, 2), k = g(x, y, 3); if (b === 16) { c >>= 8; m2 >>= 8; ye >>= 8; k >>= 8; } r = (255 - c) * (255 - k) / 255; gg = (255 - m2) * (255 - k) / 255; bb = (255 - ye) * (255 - k) / 255; }
        else { var v = (g(x, y, 0) - lo) * sc; if (photo === 0) v = 255 - v; r = gg = bb = v; }
        px[j] = r; px[j + 1] = gg; px[j + 2] = bb;
        px[j + 3] = alpha ? (b === 16 ? g(x, y, aS) >> 8 : b < 8 ? g(x, y, aS) * 255 / max : g(x, y, aS)) : 255;
      }
      var cv = canvasRGBA(w, h, px); cv._date = date; return cv;
    });
  }
}

// ---------- DICOM ----------
var TS_IMPL = '1.2.840.10008.1.2', TS_BE = '1.2.840.10008.1.2.2', TS_DEFL = '1.2.840.10008.1.2.1.99';
var LONGVR = { OB: 1, OD: 1, OF: 1, OL: 1, OV: 1, OW: 1, SQ: 1, SV: 1, UC: 1, UN: 1, UR: 1, UT: 1, UV: 1 };
// LISTA BLANCA: solo estos tags se leen (técnicos + fecha/hora/orden). Nada del grupo 0010 (paciente).
var WANT = { 0x00280002: ['spp', 'US'], 0x00280004: ['photo', 'CS'], 0x00280006: ['planar', 'US'], 0x00280008: ['frames', 'IS'], 0x00280010: ['rows', 'US'], 0x00280011: ['cols', 'US'],
  0x00280100: ['bits', 'US'], 0x00280101: ['stored', 'US'], 0x00280103: ['pixrep', 'US'], 0x00281050: ['wc', 'DS'], 0x00281051: ['ww', 'DS'], 0x00281052: ['ri', 'DS'], 0x00281053: ['rs', 'DS'],
  0x00080020: ['sdate', 'DA'], 0x00080021: ['serdate', 'DA'], 0x00080022: ['acqdate', 'DA'], 0x00080023: ['cdate', 'DA'], 0x00080030: ['stime', 'TM'], 0x00080031: ['sertime', 'TM'], 0x00080032: ['acqtime', 'TM'], 0x00080033: ['ctime', 'TM'],
  0x00200011: ['series', 'IS'], 0x00200013: ['inst', 'IS'], 0x00281101: ['lutr', 'US'], 0x00281102: ['lutg', 'US'], 0x00281103: ['lutb', 'US'], 0x00281201: ['lr', 'OW'], 0x00281202: ['lg', 'OW'], 0x00281203: ['lb', 'OW'] };
var TSNAME = { '1.2.840.10008.1.2.4.57': 'JPEG sin pérdida', '1.2.840.10008.1.2.4.70': 'JPEG sin pérdida', '1.2.840.10008.1.2.4.80': 'JPEG-LS', '1.2.840.10008.1.2.4.81': 'JPEG-LS',
  '1.2.840.10008.1.2.4.90': 'JPEG 2000', '1.2.840.10008.1.2.4.91': 'JPEG 2000', '1.2.840.10008.1.2.4.92': 'JPEG 2000', '1.2.840.10008.1.2.4.93': 'JPEG 2000', '1.2.840.10008.1.2.4.201': 'JPEG 2000', '1.2.840.10008.1.2.4.202': 'JPEG 2000', '1.2.840.10008.1.2.4.203': 'JPEG 2000', '1.2.840.10008.1.2.4.51': 'JPEG de 12 bits' };
function dcmDecode(buf) {
  var u8 = new Uint8Array(buf), dv = new DataView(buf), pos = 0, ts = '';
  if (u8.length >= 132 && asc(u8, 128, 4) === 'DICM') pos = 132;
  // meta (grupo 0002): siempre explícito little endian
  while (pos + 8 <= u8.length && dv.getUint16(pos, true) === 2) {
    var vr = asc(u8, pos + 4, 2), el = dv.getUint16(pos + 2, true), L, vp;
    if (LONGVR[vr]) { L = dv.getUint32(pos + 8, true); vp = pos + 12; } else { L = dv.getUint16(pos + 6, true); vp = pos + 8; }
    if (el === 0x0010) ts = asc(u8, vp, L).replace(/[\0 ]+$/, '');
    pos = vp + L;
  }
  if (!ts) ts = /^[A-Z]{2}$/.test(asc(u8, pos + 4, 2)) ? '1.2.840.10008.1.2.1' : TS_IMPL;
  if (/^1\.2\.840\.10008\.1\.2\.4\.10[0-9]$/.test(ts)) return Promise.reject(E('video'));
  if (ts === TS_DEFL) return inflate(u8.subarray(pos), 'deflate-raw').then(function (d) { return dcmBody(d, 0, '1.2.840.10008.1.2.1'); });
  return dcmBody(u8, pos, ts);
}
function dcmBody(u8, pos, ts) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), N = u8.length, ex = ts !== TS_IMPL, le = ts !== TS_BE, R = {}, UNDEF = 0xFFFFFFFF;
  function hdr(p, x) {
    if (p + 8 > N) return null;
    var g = dv.getUint16(p, le), e = dv.getUint16(p + 2, le), tag = ((g << 16) | e) >>> 0;
    if (g === 0xFFFE) return { tag: tag, g: g, vr: '', len: dv.getUint32(p + 4, le), vp: p + 8 };
    if (x) { var vr = asc(u8, p + 4, 2); if (LONGVR[vr]) return p + 12 > N ? null : { tag: tag, g: g, vr: vr, len: dv.getUint32(p + 8, le), vp: p + 12 }; return { tag: tag, g: g, vr: vr, len: dv.getUint16(p + 6, le), vp: p + 8 }; }
    return { tag: tag, g: g, vr: (WANT[tag] || [])[1] || '', len: dv.getUint32(p + 4, le), vp: p + 8 };
  }
  function skipSeq(p, x) { // ítems hasta (FFFE,E0DD)
    while (p < N) {
      var e = hdr(p, x); if (!e) return N;
      if (e.tag === 0xFFFEE0DD) return e.vp;
      if (e.tag !== 0xFFFEE000) return N;
      p = e.len === UNDEF ? walk(e.vp, x, true) : e.vp + e.len;
    }
    return N;
  }
  function walk(p, x, nested) {
    while (p < N) {
      var e = hdr(p, x); if (!e) return N;
      if (nested && e.tag === 0xFFFEE00D) return e.vp;
      if (e.len === UNDEF) {
        if (!nested && e.tag === 0x7FE00010) { R.frag = frags(e.vp); return N; }
        p = skipSeq(e.vp, e.vr === 'UN' ? false : x); continue;
      }
      if (e.vp + e.len > N && e.tag !== 0x7FE00010) return N;
      if (!nested && e.g !== 0x0010) {
        if (e.tag === 0x7FE00010) { R.pix = { off: e.vp, len: Math.min(e.len, N - e.vp) }; return N; }
        var w = WANT[e.tag]; if (w) R[w[0]] = val(e, w[1]);
      }
      p = e.vp + e.len;
    }
    return N;
  }
  function val(e, vr0) {
    var vr = e.vr || vr0;
    if (vr === 'US' || vr === 'SS') { var a = []; for (var k = 0; k + 1 < e.len && k < 6; k += 2) a.push(vr === 'SS' ? dv.getInt16(e.vp + k, le) : dv.getUint16(e.vp + k, le)); return a.length > 1 ? a : a[0]; }
    if (vr === 'OW' || vr === 'OB') return { off: e.vp, len: e.len };
    var s = asc(u8, e.vp, Math.min(e.len, 64)).replace(/[\0 ]+$/, '').trim();
    if (vr === 'IS' || vr === 'DS') { var f = parseFloat(s.split('\\')[0]); return isNaN(f) ? null : f; }
    return s;
  }
  function frags(p) {
    var bot = null, list = [], first = -1;
    while (p < N) {
      var e = hdr(p, x0()); if (!e || e.tag === 0xFFFEE0DD) break;
      if (e.tag !== 0xFFFEE000) break;
      if (bot === null) { bot = []; for (var k = 0; k + 3 < e.len; k += 4) bot.push(dv.getUint32(e.vp + k, le)); }
      else { if (first < 0) first = p; list.push({ rel: p - first, off: e.vp, len: Math.min(e.len, N - e.vp) }); }
      p = e.vp + e.len;
    }
    return { bot: bot || [], list: list };
  }
  function x0() { return ex; }
  walk(pos, ex, false);
  return dcmPixels(u8, dv, R, ts, le);
}
function dcmPixels(u8, dv, R, ts, le) {
  var rows = R.rows | 0, cols = R.cols | 0, spp = R.spp || 1, bits = R.bits || 8, nf = Math.max(1, R.frames | 0), photo = String(R.photo || (spp === 3 ? 'RGB' : 'MONOCHROME2')).toUpperCase();
  if (!rows || !cols || (!R.pix && !R.frag)) return Promise.reject(E('nopix'));
  var date = dcmDate(R), meta = { date: date, inst: R.inst != null ? R.inst : null, series: R.series != null ? R.series : null };
  var info = { w: cols, h: rows, spp: spp, bits: bits, stored: R.stored || bits, pixrep: R.pixrep || 0, planar: R.planar || 0, photo: photo, wc: R.wc, ww: R.ww, ri: R.ri || 0, rs: R.rs || 1, R: R, u8: u8, dv: dv, le: le };
  var MAXF = 120, trunc = nf > MAXF; nf = Math.min(nf, MAXF);
  var done = function (frames) { return { frames: frames, meta: meta, trunc: trunc }; };
  if (ts === '1.2.840.10008.1.2.4.50' || ts === '1.2.840.10008.1.2.4.51') {
    if (!R.frag || !R.frag.list.length) return Promise.reject(E('nopix'));
    var groups = jpegFrames(u8, R.frag, nf), outF = [];
    return groups.reduce(function (pr, parts) {
      return pr.then(function () {
        return nativeDecode(new Blob(parts.map(function (f) { return u8.subarray(f.off, f.off + f.len); }), { type: 'image/jpeg' })).then(function (bm) { outF.push(bm); });
      });
    }, Promise.resolve()).then(function () { return done(outF); }, function () { return Promise.reject(E('dcmts', TSNAME[ts] || 'JPEG')); });
  }
  if (ts === '1.2.840.10008.1.2.5') {
    if (!R.frag || !R.frag.list.length) return Promise.reject(E('nopix'));
    var fr = jpegFrames(u8, R.frag, nf), res = [];
    fr.forEach(function (parts) { res.push(toCanvas(rleFrame(u8, parts, info), Object.assign({}, info, { planar: 1 }))); });
    return Promise.resolve(done(res));
  }
  if (R.frag || [TS_IMPL, '1.2.840.10008.1.2.1', TS_BE].indexOf(ts) < 0) return Promise.reject(E('dcmts', TSNAME[ts] || 'compresión ' + ts));
  if ([8, 16].indexOf(bits) < 0) return Promise.reject(E('dcmts', bits + ' bits'));
  var by = bits / 8, fb = photo === 'YBR_FULL_422' ? rows * cols * 2 * by : rows * cols * spp * by, out = [];
  for (var f = 0; f < nf; f++) {
    var off = R.pix.off + f * fb; if (off + fb > R.pix.off + R.pix.len + 1) break;
    var px;
    if (bits === 8) px = u8.subarray(off, off + fb);
    else { var cp = new Uint8Array(fb); cp.set(u8.subarray(off, off + fb)); if (!le) for (var k = 0; k + 1 < fb; k += 2) { var t = cp[k]; cp[k] = cp[k + 1]; cp[k + 1] = t; } px = info.pixrep ? new Int16Array(cp.buffer) : new Uint16Array(cp.buffer); }
    out.push(toCanvas(px, info));
  }
  if (!out.length) return Promise.reject(E('nopix'));
  return Promise.resolve(done(out));
}
function dcmDate(R) {
  var d = R.acqdate || R.cdate || R.serdate || R.sdate, t = R.acqdate ? R.acqtime : R.cdate ? R.ctime : R.serdate ? R.sertime : R.stime;
  var m = /^(\d{4})(\d\d)(\d\d)/.exec(d || ''); if (!m) return null;
  var tm = /^(\d\d)(\d\d)?(\d\d)?(?:\.(\d+))?/.exec(String(t || '').replace(/:/g, '')) || [];
  return Date.UTC(+m[1], m[2] - 1, +m[3], +(tm[1] || 0), +(tm[2] || 0), +(tm[3] || 0), Math.round(parseFloat('0.' + (tm[4] || '0')) * 1000));
}
function jpegFrames(u8, F, nf) {
  var L = F.list;
  if (nf <= 1) return [L];
  if (F.bot.length >= 2 || (F.bot.length === nf && nf > 1)) {
    var g = []; for (var i = 0; i < F.bot.length; i++) { var a = F.bot[i], b = i + 1 < F.bot.length ? F.bot[i + 1] : Infinity; g.push(L.filter(function (f) { return f.rel >= a && f.rel < b; })); }
    return g.filter(function (x) { return x.length; });
  }
  if (L.length === nf) return L.map(function (f) { return [f]; });
  var out = [], cur = null; // agrupar por inicio de imagen (SOI)
  L.forEach(function (f) { if (!cur || (u8[f.off] === 0xFF && u8[f.off + 1] === 0xD8)) { cur = []; out.push(cur); } cur.push(f); });
  return out;
}
function rleFrame(u8, parts, I) {
  var tot = 0; parts.forEach(function (f) { tot += f.len; }); var d = new Uint8Array(tot), o = 0; parts.forEach(function (f) { d.set(u8.subarray(f.off, f.off + f.len), o); o += f.len; });
  var dv = new DataView(d.buffer), ns = dv.getUint32(0, true), N = I.w * I.h, by = I.bits / 8, segs = [];
  for (var s = 0; s < ns && s < 15; s++) { var a = dv.getUint32(4 + s * 4, true), b = s + 1 < ns ? dv.getUint32(8 + s * 4, true) : d.length; segs.push(packbits(d.subarray(a, b), N)); }
  var px = by === 2 ? (I.pixrep ? new Int16Array(N * I.spp) : new Uint16Array(N * I.spp)) : new Uint8Array(N * I.spp);
  for (var c = 0; c < I.spp; c++) {
    if (by === 1) { if (segs[c]) px.set(segs[c], c * N); }
    else { var hi = segs[c * 2] || new Uint8Array(N), lo = segs[c * 2 + 1] || new Uint8Array(N); for (var i = 0; i < N; i++) px[c * N + i] = (hi[i] << 8) | lo[i]; }
  }
  return px;
}
function toCanvas(px, I) {
  var w = I.w, h = I.h, N = w * h, out = new Uint8ClampedArray(N * 4), ph = I.photo, i, j, v;
  var mask = !I.pixrep && I.stored < I.bits ? (1 << I.stored) - 1 : -1;
  if (I.spp === 1 && /^MONOCHROME/.test(ph)) {
    var rs = I.rs || 1, ri = I.ri || 0, lo, hi;
    if (I.wc != null && I.ww > 1) { lo = I.wc - 0.5 - (I.ww - 1) / 2; hi = I.wc - 0.5 + (I.ww - 1) / 2; }
    else if (I.bits === 8) { lo = 0; hi = 255; }
    else { lo = Infinity; hi = -Infinity; for (i = 0; i < N; i += 3) { v = (mask >= 0 ? px[i] & mask : px[i]) * rs + ri; if (v < lo) lo = v; if (v > hi) hi = v; } }
    if (!(hi > lo)) hi = lo + 1;
    var sc = 255 / (hi - lo), inv = ph === 'MONOCHROME1';
    for (i = 0, j = 0; i < N; i++, j += 4) { v = ((mask >= 0 ? px[i] & mask : px[i]) * rs + ri - lo) * sc; if (inv) v = 255 - v; out[j] = out[j + 1] = out[j + 2] = v; out[j + 3] = 255; }
  } else if (I.spp === 1 && ph === 'PALETTE COLOR') {
    var R = I.R, L = [R.lr, R.lg, R.lb].map(function (o, k) {
      var d = [R.lutr, R.lutg, R.lutb][k] || [256, 0, 16], n = d[0] || 65536, a = new Uint8Array(n);
      if (o && o.off != null) { var b16 = o.len >= n * 2; for (var q = 0; q < n; q++) a[q] = b16 ? I.dv.getUint16(o.off + q * 2, I.le) >> ((d[2] || 16) > 8 ? 8 : 0) : I.u8[o.off + q]; }
      return { a: a, first: d[1] || 0, n: n };
    });
    for (i = 0, j = 0; i < N; i++, j += 4) { for (var c = 0; c < 3; c++) { var x = px[i] - L[c].first; out[j + c] = L[c].a[x < 0 ? 0 : x >= L[c].n ? L[c].n - 1 : x]; } out[j + 3] = 255; }
  } else if (ph === 'YBR_FULL_422' && I.planar !== 1 && px.length >= N * 2 && px.length < N * 3) {
    var sh8 = I.bits === 16 ? 8 : 0;
    for (i = 0; i + 1 < N; i += 2) { var o4 = i * 2, y1 = px[o4] >> sh8, y2 = px[o4 + 1] >> sh8, cb = px[o4 + 2] >> sh8, cr = px[o4 + 3] >> sh8; ybr(out, i * 4, y1, cb, cr); ybr(out, i * 4 + 4, y2, cb, cr); }
  } else {
    var sh = I.bits === 16 ? Math.max(0, (I.stored || 16) - 8) : 0, isY = /^YBR/.test(ph), pl = I.planar === 1;
    for (i = 0, j = 0; i < N; i++, j += 4) {
      var r = (pl ? px[i] : px[i * 3]) >> sh, g = (pl ? px[N + i] : px[i * 3 + 1]) >> sh, b = (pl ? px[2 * N + i] : px[i * 3 + 2]) >> sh;
      if (isY) ybr(out, j, r, g, b); else { out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = 255; }
    }
  }
  return canvasRGBA(w, h, out);
}
function ybr(o, j, y, cb, cr) { o[j] = y + 1.402 * (cr - 128); o[j + 1] = y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128); o[j + 2] = y + 1.772 * (cb - 128); o[j + 3] = 255; }

// ---------- decodificación general ----------
function nativeDecode(blob) {
  function viaImg() {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { var ok = im.naturalWidth > 0; URL.revokeObjectURL(u); if (ok) res(im); else rej(E('decode')); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(E('decode')); };
      im.src = u;
    });
  }
  if (window.createImageBitmap) return createImageBitmap(blob).catch(viaImg);
  return viaImg();
}
function dims(s) { return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height }; }
function drawScaled(src, max, rot) {
  var d = dims(src), sc = Math.min(1, max / Math.max(d.w, d.h)), dw = Math.max(1, Math.round(d.w * sc)), dh = Math.max(1, Math.round(d.h * sc)), sw = rot % 180 !== 0;
  var c = document.createElement('canvas'); c.width = sw ? dh : dw; c.height = sw ? dw : dh;
  var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // reducciones grandes en pasos (más nítido)
  var s2 = src, cw = d.w, chh = d.h;
  while (cw / 2 > dw * 1.2 && chh / 2 > dh * 1.2) {
    var t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(chh / 2);
    var tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(s2, 0, 0, cw, chh, 0, 0, t.width, t.height); s2 = t; cw = t.width; chh = t.height;
  }
  g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.drawImage(s2, 0, 0, cw, chh, -dw / 2, -dh / 2, dw, dh);
  return c;
}
function toJpeg(c, q) { return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(E('encode')); }, 'image/jpeg', q); }); }
function derive(p, src) {
  var own = !src, tk = p._dt = (p._dt || 0) + 1, M = U.fotomotor;
  return (src ? Promise.resolve(src) : nativeDecode(p.base)).then(function (s) {
    var od = dims(s); p.ow = od.w; p.oh = od.h;
    var a = p.ed && M ? M.render(s, p.rot, p.ed, p.big ? 1700 : 1400) : drawScaled(s, p.big ? 1700 : 1200, p.rot), t = drawScaled(a, 440, 0);
    if (own && s.close) s.close();
    return Promise.all([toJpeg(a, 0.86), toJpeg(t, 0.8)]).then(function (bl) {
      if (!p.base || tk !== p._dt) return; // se borró, o ya viene una versión más nueva
      if (p.url) URL.revokeObjectURL(p.url); if (p.turl) URL.revokeObjectURL(p.turl);
      p.url = URL.createObjectURL(bl[0]); p.turl = URL.createObjectURL(bl[1]); p.w = a.width; p.h = a.height; p.v = (p.v || 0) + 1; p.wait = false;
      try { document.dispatchEvent(new CustomEvent('endo:fotolista', { detail: p })); } catch (e) { }
    });
  });
}
function makePhoto(src, meta, orig) {
  var d = dims(src);
  var p = { id: nid(), name: meta.name || '', date: meta.date, inst: meta.inst, series: meta.series, frame: meta.frame || 0, rot: 0, inf: true, site: '', txt: '', fuid: '', cap: '', big: false, ed: null, base: null, url: '', turl: '' };
  var keep = orig && orig.type === 'image/jpeg' && orig.size < 1.6e6 && Math.max(d.w, d.h) <= 2600;
  return (keep ? Promise.resolve(orig) : toJpeg(drawScaled(src, 1800, 0), 0.92)).then(function (b) { p.base = b; return derive(p, src); }).then(function () { if (src.close) try { src.close(); } catch (e) { } return p; });
}
// un archivo → lista de fotos
function decodeFile(f) {
  var name = f.name || ('Pegada ' + (P.length + 1));
  return f.slice(0, 160).arrayBuffer().then(function (h) {
    var kind = sniff(new Uint8Array(h), name);
    if (!kind) {
      if (/^image\//.test(f.type || '')) kind = 'native';
      else throw E('noimg');
    }
    if (kind === 'zip' || kind === 'pdf' || kind === 'video') throw E(kind);
    return f.arrayBuffer().then(function (buf) {
      if (kind === 'dicom') return dcmDecode(buf).then(function (r) {
        if (r.trunc) notes.trunc = 1;
        return seqP(r.frames, function (fr, i) { return makePhoto(fr, { name: name, date: r.meta.date, inst: r.meta.inst, series: r.meta.series, frame: i }); });
      });
      if (kind === 'tiff') return tiffDecode(buf).then(function (cs) {
        return seqP(cs, function (c, i) { return makePhoto(c, { name: name, date: c._date, frame: i }); });
      }, function (e) {
        return nativeDecode(new Blob([buf], { type: 'image/tiff' })).then(function (bm) { return makePhoto(bm, { name: name }).then(function (p) { return [p]; }); }, function () { throw E('tiff', e && e.message); });
      });
      var type = { jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', heic: 'image/heic', avif: 'image/avif' }[kind] || f.type || 'image/*';
      var blob = new Blob([buf], { type: type }), date = kind === 'jpeg' ? jpegDate(new Uint8Array(buf, 0, Math.min(buf.byteLength, 262144))) : null;
      return nativeDecode(blob).then(function (bm) { return makePhoto(bm, { name: name, date: date }, blob).then(function (p) { return [p]; }); }, function () { throw E(kind === 'heic' ? 'heic' : 'decode'); });
    });
  });
}
function seqP(arr, fn) { var out = []; return arr.reduce(function (pr, x, i) { return pr.then(function () { return fn(x, i).then(function (r) { out.push(r); }); }); }, Promise.resolve()).then(function () { return out; }); }

// ---------- importar ----------
var IMPORT = { para: {}, q: {}, gen: 0, busy: 0, total: 0, done: 0 }; // q: cuántas tandas vienen para cada informe
function viene() { return !!IMPORT.q[IMPORT.gen] || Object.keys(IMPORT.para).some(function (g) { return IMPORT.para[g].en && IMPORT.q[g]; }); }
function cmpP(a, b) {
  var ad = a.date != null, bd = b.date != null;
  if (ad !== bd) return ad ? -1 : 1;
  if (ad && a.date !== b.date) return a.date - b.date;
  if (a.series != null && b.series != null && a.series !== b.series) return a.series - b.series;
  if (a.inst != null && b.inst != null && a.inst !== b.inst) return a.inst - b.inst;
  return natCmp(a.name, b.name) || a.frame - b.frame;
}
function sortAll() { P.sort(cmpP); manual = false; }
var FAIL_TXT = { noimg: 'no es una imagen', zip: 'archivo ZIP (descomprímelo primero)', pdf: 'PDF', video: 'video', heic: 'HEIC (este navegador no lo abre)', decode: 'imagen dañada o no reconocida', tiff: 'TIFF con compresión no soportada', nopix: 'DICOM sin imagen', dcmts: 'DICOM comprimido', nodeflate: 'formato comprimido no soportado por este navegador' };
function importFiles(files, opts) {
  opts = opts || {};
  files = Array.prototype.filter.call(files || [], function (f) { return f && !/^\./.test(f.name || '') && !/^(DICOMDIR|thumbs\.db|desktop\.ini)$/i.test(f.name || '') && f.size > 0; });
  if (!files.length) { if (opts.folder) toast('La carpeta no tiene imágenes'); return Promise.resolve([]); }
  if (!ON) return Promise.resolve([]);
  var gen = IMPORT.gen, added = [], fails = {}, quiet = 0;
  IMPORT.busy++; IMPORT.q[gen] = (IMPORT.q[gen] || 0) + 1; IMPORT.total += files.length; IMPORT.t0 = IMPORT.t0 || Date.now();
  if (opts.open !== false) openGal();
  progress();
  var q = files.slice(), lanes = [];
  function one() {
    var f = q.shift(); if (!f) return Promise.resolve();
    return decodeFile(f).then(function (ps) {
      if (gen !== IMPORT.gen) { var dn = IMPORT.para[gen]; if (!dn || (!dn.en && !dn.P)) { ps.forEach(freeP); return; } ps.forEach(function (p) { if (opts.site) p.site = opts.site; if (opts.txt) p.txt = opts.txt; (dn.en ? P : dn.P).push(p); }); if (dn.en) liveUpdate(); else dn.n = dn.P.length; return; } // su informe quedó a medias mientras llegaban: van con él
      ps.forEach(function (p) { if (opts.site) p.site = opts.site; if (opts.txt) p.txt = opts.txt; added.push(p); P.push(p); });
      if (!manual) sortAll();
      liveUpdate();
    }, function (e) {
      var c = (e && e.code) || 'decode';
      if (c === 'noimg' && opts.folder) quiet++; // carpeta AGFA: visor, índices, etc.
      else { fails[c] = (fails[c] || 0) + 1; if (c === 'dcmts') notes['ts:' + ((e && e.message) || '')] = 1; if (c === 'video') notes.video = 1; if (c === 'heic') notes.heic = 1; if (c === 'tiff') notes.tiff = 1; }
    }).then(function () { IMPORT.done++; progress(); return one(); });
  }
  for (var l = 0; l < Math.min(3, files.length); l++) lanes.push(one());
  return Promise.all(lanes).then(function () {
    IMPORT.busy--; if (!--IMPORT.q[gen]) delete IMPORT.q[gen]; if (!IMPORT.busy) { IMPORT.last = Date.now() - IMPORT.t0; IMPORT.total = IMPORT.done = IMPORT.t0 = 0; }
    progress();
    if (gen !== IMPORT.gen) return [];
    var nf = 0, parts = []; Object.keys(fails).forEach(function (k) { nf += fails[k]; parts.push(fails[k] + ' ' + FAIL_TXT[k]); });
    var msg = added.length ? (added.length === 1 ? '1 foto agregada' : added.length + ' fotos agregadas') : 'No se agregaron fotos';
    if (nf) msg += ' · ' + nf + ' omitida' + (nf > 1 ? 's' : '') + ': ' + parts.join(', ');
    if (quiet && !added.length) msg += ' · la carpeta no tenía imágenes reconocibles';
    var od = otherDays(added); if (od) { msg += ' · ' + od; nf = nf || 1; }
    if (!opts.quiet || nf || !added.length) toast(msg, nf ? 5200 : 2400, !G && added.length ? { label: 'Ver', fn: openGal } : null);
    if (G) { renderGal(); flashNew(added); }
    syncBlock(); updBtn(); if (PIDE && G && added.length) { closeGal(); edit(P.filter(function (p) { return added.indexOf(p) >= 0; })[0]); } return added;
  });
}
// fecha de las fotos (EXIF/DICOM) distinta a la del examen: posible carpeta de otro paciente (solo avisa)
function dmy(t) { var d = new Date(t); return ('0' + d.getUTCDate()).slice(-2) + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + d.getUTCFullYear(); }
function otherDays(L) {
  var f = $('#memb input[aria-label="Fecha"]'), ex = String((f && f.value) || '').trim().replace(/[\/.]/g, '-');
  if (!/^\d\d-\d\d-\d{4}$/.test(ex)) { var n = new Date(); ex = dmy(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); }
  var by = {}, n2 = 0;
  L.forEach(function (p) { if (p.date == null) return; var d = dmy(p.date); if (d !== ex) { by[d] = 1; n2++; } });
  var ds = Object.keys(by); if (!n2) return '';
  var t = (n2 === 1 ? '1 foto tiene fecha ' : n2 + ' fotos tienen fecha ') + ds.slice(0, 2).join(', ') + (ds.length > 2 ? '…' : '') + ', distinta a la del examen (' + ex + '): revisa que sean de este paciente';
  notes['fecha:' + t] = 1; return t;
}
var liveT = 0;
function liveUpdate() { if (liveT) return; liveT = setTimeout(function () { liveT = 0; if (G) renderGal(); updBtn(); if (!G) syncBlock(); }, 120); } // con la galería abierta, la hoja se actualiza al terminar
function progress() {
  var t = IMPORT.total, d = IMPORT.done, on = IMPORT.busy > 0;
  updBtn();
  if (G) { G.prog.classList.toggle('on', on); G.progB.style.width = (t ? Math.round(d / t * 100) : 0) + '%'; G.progT.textContent = on ? 'Procesando ' + Math.min(d + 1, t) + ' de ' + t + '…' : ''; }
}
// carpetas (arrastrar una carpeta exportada desde AGFA)
function entriesFrom(dt) {
  var ents = [], files = [];
  try { Array.prototype.forEach.call(dt.items || [], function (it) { if (it.kind !== 'file') return; var e = it.webkitGetAsEntry ? it.webkitGetAsEntry() : null; if (e) ents.push(e); else { var f = it.getAsFile(); if (f) files.push(f); } }); } catch (e) { }
  if (!ents.length) return Promise.resolve({ files: Array.prototype.slice.call(dt.files || []), folder: false });
  var out = files.slice(), folder = false, n = 0;
  function walkE(e, depth) {
    if (n > 5000 || depth > 8) return Promise.resolve();
    if (e.isFile) return new Promise(function (res) { e.file(function (f) { n++; out.push(f); res(); }, function () { res(); }); });
    if (e.isDirectory) {
      folder = true;
      var rd = e.createReader(), all = [];
      return new Promise(function (res) {
        (function more() { rd.readEntries(function (list) { if (!list.length) return res(); all = all.concat(Array.prototype.slice.call(list)); more(); }, function () { res(); }); })();
      }).then(function () { all.sort(function (a, b) { return natCmp(a.name, b.name); }); return all.reduce(function (pr, x) { return pr.then(function () { return walkE(x, depth + 1); }); }, Promise.resolve()); });
    }
    return Promise.resolve();
  }
  return ents.reduce(function (pr, e) { return pr.then(function () { return walkE(e, 0); }); }, Promise.resolve()).then(function () { return { files: out, folder: folder }; });
}
var INP = null, INPD = null;
function pickFiles() {
  if (!INP) { INP = mk('input'); INP.type = 'file'; INP.multiple = true; INP.accept = IOS ? 'image/*' : 'image/*,.dcm,.dicom,.dic,.tif,.tiff,.bmp,application/dicom'; /* iPhone/iPad: solo image/* → menú Fototeca / Cámara / Archivos */ INP.hidden = true; INP.onchange = function () { var fl = Array.prototype.slice.call(INP.files || []); INP.value = ''; importFiles(fl); }; document.body.appendChild(INP); }
  INP.click();
}
function pickFolder() {
  if (!INPD) { INPD = mk('input'); INPD.type = 'file'; INPD.multiple = true; INPD.setAttribute('webkitdirectory', ''); INPD.hidden = true; INPD.onchange = function () { var fl = Array.prototype.slice.call(INPD.files || []); INPD.value = ''; fl.sort(function (a, b) { return natCmp(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name); }); importFiles(fl, { folder: true }); }; document.body.appendChild(INPD); }
  INPD.click();
}
var IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
var canFolder = (function () { var i = document.createElement('input'); return 'webkitdirectory' in i && !IOS && !/Android/i.test(navigator.userAgent); })();

function enOrg() { return !!(CFG.org && U.hilos && window.EndoMapa3D); } // vista «En el órgano» (hilos.js)
// ---------- etiquetas: sugerencias por orden de captura ----------
function suggestions() {
  var co = captOrder(), N = P.length, out = {}; if (!(LAB || enOrg()) || N < 2) return out;
  var anchors = [];
  P.forEach(function (p, i) { var k = co.indexOf(p.site); if (k >= 0) anchors.push({ i: i, k: k }); });
  if (!anchors.length || anchors[0].i > 0) anchors.unshift({ i: 0, k: 0, v: 1 });
  if (anchors[anchors.length - 1].i < N - 1) anchors.push({ i: N - 1, k: co.length - 1, v: 1 });
  for (var a = 0; a + 1 < anchors.length; a++) {
    var A = anchors[a], B = anchors[a + 1];
    for (var i = A.i; i <= B.i; i++) {
      var p = P[i]; if (p.site || p.txt) continue;
      var k = B.i === A.i ? A.k : Math.round(A.k + (B.k - A.k) * (i - A.i) / (B.i - A.i));
      if (k < 0) k = 0; if (k >= co.length) k = co.length - 1; out[p.id] = co[k];
    }
  }
  return out;
}
function findList() {
  var st = U.state() || {}, M = U.mapa || {}, out = [];
  Object.keys(st.sections || {}).forEach(function (k) {
    var s = (M.SEC || {})[k];
    ((st.sections[k] || {}).findings || []).forEach(function (fi) { var d = (M.FIND || {})[fi.fid]; if (!d) return; out.push({ uid: fi.uid, label: d.label + (fi._tag ? ' ' + fi._tag : ''), sec: s ? s.title : k }); });
  });
  return out;
}
function findLabel(uid) { if (!uid) return ''; var f = findList().filter(function (x) { return x.uid === uid; })[0]; return f ? f.label : ''; }
function siteTxt(p, long) { return p.txt || (SITE[p.site] ? (long ? SITE[p.site].long : SITE[p.site].short) : ''); }
function caption(p, long) { var a = siteTxt(p, long), b = findLabel(p.fuid), c = p.cap || ''; if (long && U.fotomotor && U.fotomotor.enhanced(p.ed)) c += (c ? ' ' : '') + '(realce digital)'; return [a, b, c].filter(Boolean).join(' — '); }

// ---------- botón en la barra superior ----------
function updBtn() {
  if (U.fotoed) U.fotoed.refresh();
  var b = $('.top .tb .fotbtn');
  if (!ON) { if (b) b.remove(); if (U.fotoacceso) U.fotoacceso.paint(); return; }
  var tb = $('.top .tb'); if (!tb) return;
  if (!b) {
    b = btn('btn ghost fotbtn', ico(I.cam, 17) + '<span class="fotx">Fotos</span><b class="fotn" hidden></b>', 'Fotos del examen: importar, ordenar y agregar al informe (Alt+I) · también puedes arrastrar o pegar imágenes', function () { openGal(); });
    b.setAttribute('aria-keyshortcuts', 'Alt+I');
    var nu = null; Array.prototype.forEach.call(tb.children, function (c) { if (/^Nuevo informe/.test(c.title || '')) nu = c; });
    tb.insertBefore(b, nu ? nu.nextSibling : tb.firstChild);
  }
  var n = b.querySelector('.fotn'); n.hidden = !P.length; n.textContent = P.length;
  b.classList.toggle('has', !!P.length); b.classList.toggle('busy', IMPORT.busy > 0);
  if (U.fotoacceso) U.fotoacceso.paint();
}

// ---------- galería ----------
var G = null, HILO = '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="6.5" cy="16.5" r="2.6"/><path d="M8.6 14.8L13 11"/><rect x="13" y="4" width="8" height="7" rx="1.4"/></svg>';
function hiloOn() { return !!(CFG.hilo && U.hilos && window.EndoMapa3D); }
function openGal() {
  if (!ON) return;
  if (G) { G.ov.classList.remove('min'); return; }
  closePick();
  var ov = mk('div', 'fotov'), box = mk('div', 'fobox');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Fotos del examen');
  var hd = mk('header', 'fohd'), tt = mk('div', 'fott');
  tt.innerHTML = '<span class="foic">' + ico(I.cam, 20) + '</span>';
  var tx = mk('div'); tx.appendChild(mk('b', null, 'Fotos del examen')); var cnt = mk('small', 'focnt'); tx.appendChild(cnt); tt.appendChild(tx);
  hd.appendChild(tt); hd.appendChild(mk('span', 'sp'));
  var bAdd = btn('btn sm primary', ico(I.plus) + '<span>Agregar fotos</span>', 'Elegir fotos (JPG, PNG, TIFF, BMP, DICOM…)', pickFiles);
  hd.appendChild(bAdd);
  if (canFolder) hd.appendChild(btn('btn sm', ico(I.folder) + '<span>Carpeta</span>', 'Elegir la carpeta exportada desde AGFA / PACS (busca las imágenes dentro)', pickFolder));
  hd.appendChild(btn('btn sm foedb', ico(I.edit) + '<span>Editor</span>', 'Editor de fotos: luz, recorte, flechas, medidas y más (E)', startEdit));
  var lab = mk('label', 'fosw sm'); lab.title = 'Etiquetar cada foto con el sitio anatómico (opcional)';
  var chkL = mk('input'); chkL.type = 'checkbox'; chkL.checked = LAB; chkL.onchange = function () { setLab(chkL.checked); };
  lab.appendChild(chkL); lab.appendChild(mk('i')); lab.appendChild(mk('span', null, 'Etiquetas'));
  hd.appendChild(lab);
  hd.appendChild(btn('btn ghost sm foclose', ico(I.x, 18), 'Cerrar (Esc)', closeGal));
  var tb = mk('div', 'fotb');
  var vs = mk('div', 'foseg fovs'); vs.setAttribute('role', 'group'); vs.setAttribute('aria-label', 'Cómo ver las fotos');
  if (U.hilos && window.EndoMapa3D) { [['', 'Cuadrícula', 'Las fotos en orden'], ['1', 'En el órgano', 'Lleva cada foto al lugar donde la tomaste: queda unida con un hilo y ves qué falta fotografiar']].forEach(function (o) { var b = btn('', '<span>' + o[1] + '</span>', o[2], function () { CFG.org = !!o[0]; saveCfg(); SEL = {}; renderGal(); }); b.setAttribute('data-v', o[0]); vs.appendChild(b); }); tb.appendChild(vs); }
  tb.appendChild(mk('span', 'folbl', 'En el informe'));
  var seg = mk('div', 'foseg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Columnas en el informe');
  if (vs.firstChild) { var bh = btn('fohl', HILO + '<span>Lámina</span>', 'El órgano al centro y las fotos alrededor, cada una unida a su lugar (hasta 12)', function () { CFG.hilo = true; saveCfg(); renderGal(); syncBlock(); }); bh.setAttribute('data-n', 'h'); seg.appendChild(bh); }
  [2, 3, 4].forEach(function (n) { var b = btn('', '<span class="fsgi c' + n + '"><i></i><i></i><i></i><i></i></span>' + n, n + ' columnas en el informe impreso', function () { CFG.cols = n; CFG.hilo = false; saveCfg(); renderGal(); syncBlock(); }); b.setAttribute('data-n', n); seg.appendChild(b); });
  tb.appendChild(seg);
  var ley = mk('label', 'fosw sm'); ley.title = 'Número y etiqueta bajo cada foto';
  var chkY = mk('input'); chkY.type = 'checkbox'; chkY.checked = CFG.ley; chkY.onchange = function () { CFG.ley = chkY.checked; saveCfg(); syncBlock(); };
  ley.appendChild(chkY); ley.appendChild(mk('i')); ley.appendChild(mk('span', null, 'Leyenda')); tb.appendChild(ley);
  var pos = mk('select', 'fosel'); pos.setAttribute('aria-label', 'Ubicación en el informe');
  [['antes', 'Antes de la conclusión'], ['fin', 'Al final del informe']].forEach(function (o) { var op = mk('option', null, o[1]); op.value = o[0]; pos.appendChild(op); });
  // las imágenes van siempre en página aparte, al final del informe (Lucho, v1.2.35)
  void pos; tb.appendChild(mk('span', 'folbl fopg', 'En página aparte'));
  tb.appendChild(mk('span', 'sp'));
  // barra de selección (Ctrl/Shift + clic; Lucho, v1.2.36)
  var selBar = mk('div', 'fosel2'); selBar.hidden = true;
  var selN = mk('b'); selBar.appendChild(selN);
  selBar.appendChild(btn('btn sm ghost', ico(I.edit) + '<span>Editar</span>', 'Abrir el editor con la primera seleccionada (E)', function () { var L = selList(); if (L[0]) edit(L[0]); }));
  selBar.appendChild(btn('btn sm ghost', ico(I.spark) + '<span>Preparar</span>', 'Recorta la imagen endoscópica y corrige la luz de las seleccionadas. Se puede deshacer', function () { if (U.fotoed) U.fotoed.autoAll(selList()); }));
  var bLam = btn('btn sm ghost folam', ico(I.grid) + '<span>Lámina</span>', 'Unir de 2 a 6 fotos en una sola imagen comparativa: antes y después, luz blanca y NBI…', function () { if (U.fotoed) U.fotoed.montage(selList()); }); selBar.appendChild(bLam);
  selBar.appendChild(btn('btn sm ghost', ico(I.chk) + '<span>Incluir</span>', 'Incluir las seleccionadas en el informe', function () { selList().forEach(function (p) { p.inf = true; }); renderGal(); syncBlock(); }));
  selBar.appendChild(btn('btn sm ghost', '<span>No incluir</span>', 'Sacar las seleccionadas del informe', function () { selList().forEach(function (p) { p.inf = false; }); renderGal(); syncBlock(); }));
  selBar.appendChild(btn('btn sm ghost', ico(I.del) + '<span>Quitar</span>', 'Quitar las fotos seleccionadas (Supr)', function () { delSel(); }));
  selBar.appendChild(btn('btn sm ghost', ico(I.x, 14), 'Deseleccionar (Esc)', function () { SEL = {}; renderGal(); }));
  tb.appendChild(selBar);
  var bSug = btn('btn sm fosug', ico(I.spark) + '<span>Aceptar sugerencias</span>', 'Etiquetar las fotos sin etiqueta con el sitio sugerido por el orden de captura', function () { var s = suggestions(), n = 0; if (enOrg()) { U.hilos.sugiere(); estrena(); } P.forEach(function (p) { if (s[p.id]) { p.site = s[p.id]; n++; } }); renderGal(); syncBlock(); toast(n + ' etiqueta' + (n === 1 ? '' : 's') + ' aplicada' + (n === 1 ? '' : 's')); });
  tb.appendChild(bSug);
  tb.appendChild(btn('btn sm foprep', ico(I.spark) + '<span>Preparar todas</span>', 'Recorta la imagen endoscópica (salen los textos de la torre) y corrige la luz de todas las fotos. Se puede deshacer', function () { if (U.fotoed) U.fotoed.autoAll(); }));
  tb.appendChild(btn('btn sm ghost', ico(I.sort) + '<span>Ordenar</span>', 'Volver al orden automático (fecha de la imagen o nombre de archivo)', function () { sortAll(); renderGal(); syncBlock(); toast('Orden automático'); }));
  var bAll = btn('btn sm ghost foall', '', 'Incluir todas / ninguna en el informe', function () { var all = nInf() < P.length; P.forEach(function (p) { p.inf = all; }); renderGal(); syncBlock(); });
  tb.appendChild(bAll);
  var note = mk('div', 'fonote'), prog = mk('div', 'foprog'), progT = mk('span'), progBar = mk('i'), progB = mk('b');
  progBar.appendChild(progB); prog.appendChild(progBar); prog.appendChild(progT);
  var body = mk('div', 'fobody'), grid = mk('div', 'fogrid'), empty = mk('div', 'foempty');
  grid.setAttribute('role', 'list');
  empty.innerHTML = '<div class="foill">' + ico(I.img, 44) + '</div><b>Arrastra aquí las fotos del examen</b><span>o la carpeta exportada desde AGFA · también puedes pegarlas con <kbd>Ctrl</kbd> <kbd>V</kbd></span><small>JPG · PNG · TIFF · BMP · GIF · WEBP · DICOM (.dcm o sin extensión)</small>';
  var ea = mk('div', 'foeact'); ea.appendChild(btn('btn primary', ico(I.plus) + '<span>Elegir fotos</span>', 'Elegir fotos', pickFiles)); if (canFolder) ea.appendChild(btn('btn', ico(I.folder) + '<span>Elegir carpeta</span>', 'Elegir carpeta', pickFolder)); empty.appendChild(ea);
  var hl = mk('div', 'hlorg'); hl.hidden = true;
  body.appendChild(note); body.appendChild(grid); body.appendChild(hl); body.appendChild(empty);
  var ft = mk('footer', 'foft'); ft.innerHTML = '<span class="folock">' + ico(I.lock, 14) + 'Las fotos no se guardan: viven solo en esta ventana y se borran al iniciar un nuevo informe.</span>';
  ft.appendChild(mk('span', 'sp'));
  var bClr = btn('btn sm ghost foclr', ico(I.del) + '<span>Quitar todas</span>', 'Quitar todas las fotos', function () { if (bClr.dataset.sure !== '1') { bClr.dataset.sure = '1'; bClr.querySelector('span').textContent = '¿Quitar ' + P.length + '?'; setTimeout(function () { if (bClr.isConnected) { bClr.dataset.sure = ''; bClr.querySelector('span').textContent = 'Quitar todas'; } }, 3000); return; } bClr.dataset.sure = ''; bClr.querySelector('span').textContent = 'Quitar todas'; clearAll(true); toast('Fotos quitadas'); });
  ft.appendChild(bClr);
  ft.appendChild(btn('btn sm focop', ico(I.copy) + '<span>Copiar para otro programa</span>', 'Copia las fotos del informe, con sus leyendas, como una sola imagen para pegarla en Word o en el programa del hospital', function () { if (U.fotoed) U.fotoed.copySheet(); }));
  ft.appendChild(btn('btn sm primary', '<span>Listo</span>', 'Cerrar y volver al informe', closeGal));
  box.appendChild(hd); box.appendChild(tb); box.appendChild(prog); box.appendChild(body); box.appendChild(ft); ov.appendChild(box);
  ov.addEventListener('mousedown', function (e) { G && (G.downOut = e.target === ov); });
  ov.addEventListener('click', function (e) { if (e.target === ov && G && G.downOut) closeGal(); });
  G = { hl: hl, vs: vs, lam: bLam, selBar: selBar, selN: selN, ov: ov, box: box, grid: grid, empty: empty, cnt: cnt, note: note, prog: prog, progB: progB, progT: progT, seg: seg, bAll: bAll, bSug: bSug, tb: tb, clr: bClr, chkL: chkL, els: {}, prevFocus: document.activeElement };
  document.body.appendChild(ov); document.body.classList.add('fot-open');
  renderGal(); emptyTxt(); progress();
  try { (P.length ? grid.querySelector('.fimg') : empty.querySelector('.btn')).focus({ preventScroll: true }); } catch (e) { }
}
function closeGal() {
  if (!G) return; closePick(); closeLB(); PIDE = false;
  var g = G; G = null; document.body.classList.remove('fot-open'); if (U.hilos) U.hilos.cierra();
  var fin = function () { if (g.ov.parentNode) g.ov.remove(); };
  if (rmo()) fin(); else { g.ov.classList.add('out'); setTimeout(fin, 160); }
  try { if (g.prevFocus && document.contains(g.prevFocus)) g.prevFocus.focus({ preventScroll: true }); } catch (e) { }
}
function setLab(v) { LAB = !!v; lsS(KLAB, LAB); if (G) { G.chkL.checked = LAB; renderGal(); } renderSettings(); if (LB) drawLB(); }
function renderGal() {
  if (!G) return;
  var n = P.length, ni = nInf();
  G.box.classList.toggle('empty', !n); G.box.classList.toggle('lab', LAB);
  G.cnt.textContent = n ? (n + (n === 1 ? ' foto' : ' fotos') + ' · ' + (ni === n ? (n === 1 ? 'va' : 'todas van') + ' al informe' : ni + ' en el informe')) : 'Sin fotos todavía';
  Array.prototype.forEach.call(G.seg.children, function (b) { var on = hiloOn() ? b.getAttribute('data-n') === 'h' : +b.getAttribute('data-n') === CFG.cols; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  // la galería muestra las mismas columnas que el informe impreso (Lucho, v1.2.34)
  G.grid.classList.remove('c2', 'c3', 'c4'); G.grid.classList.add('c' + CFG.cols);
  var ids = {}; P.forEach(function (p) { ids[p.id] = 1; }); Object.keys(SEL).forEach(function (k) { if (!ids[k]) delete SEL[k]; });
  var ns = Object.keys(SEL).length; G.selBar.hidden = !ns; G.lam.disabled = ns < 2 || ns > 6; G.selN.textContent = ns + (ns === 1 ? ' seleccionada' : ' seleccionadas');
  G.bAll.innerHTML = ico(I.chk) + '<span>' + (ni < n ? 'Incluir todas' : 'No incluir ninguna') + '</span>';
  var sug = suggestions(), ns = Object.keys(sug).length;
  G.bSug.hidden = !(LAB || enOrg()) || !ns; G.bSug.querySelector('span').textContent = 'Aceptar sugerencias (' + ns + ')';
  // avisos
  var nt = [];
  Object.keys(notes).forEach(function (k) {
    if (k.indexOf('ts:') === 0) nt.push('Algunas imágenes DICOM vienen comprimidas en <b>' + esc(k.slice(3) || 'un formato especial') + '</b>, que el navegador no puede abrir. En AGFA, expórtalas como <b>JPG</b> (Exportar → JPEG) y vuelve a arrastrarlas aquí.');
    if (k === 'video') nt.push('Se omitieron <b>videos</b>. Para el informe, exporta desde AGFA las capturas como imágenes (JPG o DICOM).');
    if (k === 'heic') nt.push('Las fotos <b>HEIC</b> no se pueden abrir en este navegador. Elígelas desde el botón (el iPhone las convierte solo) o expórtalas como JPG.');
    if (k === 'tiff') nt.push('Un archivo <b>TIFF</b> usa una compresión no soportada. Guárdalo como JPG o PNG.');
    if (k.indexOf('fecha:') === 0) nt.push('<b>Fecha distinta:</b> ' + esc(k.slice(6)) + '.');
    if (k === 'trunc') nt.push('Un DICOM tenía muchos cuadros (video): se importaron solo los primeros 120.');
  });
  G.note.innerHTML = nt.map(function (t) { return '<p>' + t + '</p>'; }).join('');
  if (nt.length) { var x = btn('fonx', ico(I.x, 14), 'Cerrar aviso', function () { notes = {}; renderGal(); }); G.note.appendChild(x); }
  G.note.hidden = !nt.length;
  // tarjetas (se reutilizan por id: no se recargan las miniaturas)
  var seen = {};
  P.forEach(function (p, i) {
    var el = G.els[p.id]; if (!el) { el = G.els[p.id] = card(p); el.classList.add('new'); }
    seen[p.id] = 1; updCard(el, p, i, sug[p.id]);
    if (G.grid.children[i] !== el) G.grid.insertBefore(el, G.grid.children[i] || null);
  });
  Object.keys(G.els).forEach(function (id) { if (!seen[id]) { G.els[id].remove(); delete G.els[id]; } });
  var add = G.grid.querySelector('.foadd');
  if (!add) { add = btn('foadd', ico(I.plus, 26) + '<span>Agregar más</span><small>o arrastra aquí</small>', 'Agregar más fotos', pickFiles); }
  G.grid.appendChild(add);
  var og = enOrg() && n > 0; G.box.classList.toggle('org', og); G.grid.hidden = og; G.hl.hidden = !og;
  Array.prototype.forEach.call(G.vs.children, function (b) { var on = !!b.getAttribute('data-v') === enOrg(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  if (og) U.hilos.vista(G.hl);
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function flashNew(list) { if (!G || rmo()) return; }
function idx(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return i; return -1; }
function card(p) {
  var c = mk('div', 'foc'); c.setAttribute('role', 'listitem'); c.addEventListener('animationend', function () { c.classList.remove('new'); }); c.draggable = false; c.setAttribute('data-id', p.id);
  var fi = mk('button', 'fimg'); fi.type = 'button';
  var im = mk('img'); im.alt = ''; im.decoding = 'async'; im.draggable = false; fi.appendChild(im);
  // clic: seleccionar (Ctrl/⌘ suma o quita, Shift elige un rango); doble clic: ver en grande. En pantallas táctiles, un toque abre.
  fi.onclick = function (e) {
    if (c._noclick && Date.now() - c._noclick < 400) return;
    if (window.matchMedia && matchMedia('(hover: none)').matches) return openLB(idx(p.id));
    if (e.ctrlKey || e.metaKey) { if (SEL[p.id]) delete SEL[p.id]; else SEL[p.id] = 1; ANCH = p.id; }
    else if (e.shiftKey && ANCH && idx(ANCH) >= 0) { var a = idx(ANCH), b = idx(p.id), lo = Math.min(a, b), hi = Math.max(a, b); SEL = {}; for (var k = lo; k <= hi; k++) SEL[P[k].id] = 1; }
    else { SEL = {}; SEL[p.id] = 1; ANCH = p.id; }
    renderGal();
  };
  fi.ondblclick = function (e) { e.preventDefault(); openLB(idx(p.id)); };
  fi.addEventListener('mousedown', function (e) { if (e.shiftKey || e.detail > 1) e.preventDefault(); }); // sin seleccionar texto
  var num = mk('span', 'fnum');
  var inc = btn('finc', ico(I.chk, 15), 'Incluir en el informe', function (e) { e.stopPropagation(); p.inf = !p.inf; renderGal(); syncBlock(); });
  var act = mk('div', 'fact');
  // mover con un toque (teléfono/tablet o sin arrastrar): antes / después (Lucho, v1.2.34)
  act.appendChild(btn('fmv', ico(I.l, 15), 'Mover antes', function (e) { e.stopPropagation(); moveP(p, -1); }));
  act.appendChild(btn('', ico(I.rot, 15), 'Rotar 90°', function () { rotate(p); }));
  act.appendChild(btn('fedb', ico(I.edit, 15), 'Editar: luz, recorte, flechas, medidas (E)', function () { edit(p); }));
  act.appendChild(btn('', ico(I.zoom, 15), 'Ver grande', function () { openLB(idx(p.id)); }));
  act.appendChild(btn('fdel', ico(I.del, 15), 'Quitar foto', function () { removeP(p); }));
  act.appendChild(btn('fmv', ico(I.r, 15), 'Mover después', function (e) { e.stopPropagation(); moveP(p, 1); }));
  // teclado: Alt + flecha mueve la foto enfocada
  c.addEventListener('keydown', function (e) { if (!e.altKey) return; var d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); moveP(p, d); });
  var wrap = mk('div', 'fiw'); wrap.appendChild(fi); wrap.appendChild(num); wrap.appendChild(inc); wrap.appendChild(act);
  wrap.appendChild(mk('span', 'fedm', 'Editada')); c.appendChild(wrap);
  var lb = mk('div', 'flab'); c.appendChild(lb);
  // reordenar arrastrando con el mouse (eventos de puntero: funciona también en la app de escritorio de Windows,
  // donde el arrastrar y soltar HTML5 no llega a la página; Lucho, v1.2.35). En pantallas táctiles: flechas.
  c.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target.closest && e.target.closest('.fact,.finc,.flab'))) return;
    var sx = e.clientX, sy = e.clientY, on = false, ghost = null, tgt = null, after = false, body = c.closest('.fobody'), raf = 0, lastY = 0;
    var clr = function () { Array.prototype.forEach.call(document.querySelectorAll('.foc.dropb,.foc.dropa'), function (x) { x.classList.remove('dropb', 'dropa'); }); };
    var scrollTick = function () { raf = 0; if (!on || !body) return; var r = body.getBoundingClientRect(), d = lastY < r.top + 50 ? -14 : lastY > r.bottom - 50 ? 14 : 0; if (d) { body.scrollTop += d; raf = requestAnimationFrame(scrollTick); } };
    var mv = function (ev) {
      if (!on) {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 7) return;
        on = true; c.classList.add('drag'); document.body.classList.add('fot-dragging');
        var im = c.querySelector('img'); ghost = mk('img', 'foghost'); ghost.src = im.src; ghost.alt = ''; document.body.appendChild(ghost);
      }
      ev.preventDefault();
      ghost.style.transform = 'translate(' + (ev.clientX - 56) + 'px,' + (ev.clientY - 42) + 'px)';
      lastY = ev.clientY; if (!raf) raf = requestAnimationFrame(scrollTick);
      var el = document.elementFromPoint(ev.clientX, ev.clientY), t = el && el.closest ? el.closest('.foc') : null;
      clr(); tgt = null;
      if (t && t !== c) { var r = t.getBoundingClientRect(); after = ev.clientX > r.left + r.width / 2; t.classList.add(after ? 'dropa' : 'dropb'); tgt = t; }
    };
    var up = function () {
      window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true);
      if (raf) cancelAnimationFrame(raf);
      if (!on) return;
      if (ghost) ghost.remove(); c.classList.remove('drag'); document.body.classList.remove('fot-dragging'); clr();
      c._noclick = Date.now();
      if (tgt) {
        var tid = tgt.getAttribute('data-id');
        // varias seleccionadas (incluida la arrastrada): se mueven juntas, en su orden
        var grp = SEL[p.id] && Object.keys(SEL).length > 1 ? P.filter(function (x) { return SEL[x.id]; }) : [P[idx(p.id)]];
        if (grp.some(function (x) { return x.id === tid; }) || !grp[0]) return;
        P = P.filter(function (x) { return grp.indexOf(x) < 0; });
        var to = idx(tid) + (after ? 1 : 0); P.splice.apply(P, [to, 0].concat(grp)); manual = true; renderGal(); syncBlock();
      }
    };
    window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
  });
  return c;
}
var DRAG = null, SEL = {}, ANCH = null;
function selList() { return P.filter(function (p) { return SEL[p.id]; }); }
function delSel() {
  var L = selList(); if (!L.length) return; if (L.length === 1) { SEL = {}; return removeP(L[0]); }
  var keep = P.slice(); SEL = {}; P = P.filter(function (p) { return L.indexOf(p) < 0; });
  setTimeout(function () { L.forEach(function (p) { if (idx(p.id) < 0) freeP(p); }); }, 7000);
  if (G) renderGal(); syncBlock(); updBtn();
  toast(L.length + ' fotos quitadas', 5000, { label: 'Deshacer', fn: function () { if (L.some(function (p) { return !p.base; })) return toast('Ya no se puede recuperar'); L.forEach(function (p) { if (idx(p.id) < 0) P.splice(Math.min(keep.indexOf(p), P.length), 0, p); }); if (G) renderGal(); syncBlock(); updBtn(); } });
}
function moveP(p, d) {
  var i = idx(p.id), j = i + d; if (i < 0 || j < 0 || j >= P.length) return;
  P.splice(j, 0, P.splice(i, 1)[0]); manual = true; renderGal(); syncBlock();
  var el = G && G.els[p.id], b = el && el.querySelector(d < 0 ? '.fmv' : '.fmv:last-child'); if (b) try { b.focus({ preventScroll: false }); } catch (x) { }
}
function updCard(el, p, i, sug) {
  var im = el.querySelector('img'); if (p.turl && im.getAttribute('src') !== p.turl) im.src = p.turl;
  im.alt = 'Foto ' + (i + 1) + (siteTxt(p) ? ': ' + siteTxt(p) : '');
  el.querySelector('.fimg').setAttribute('aria-label', 'Foto ' + (i + 1) + ' — ver grande');
  el.querySelector('.fnum').textContent = i + 1;
  var mv = el.querySelectorAll('.fmv'); if (mv.length === 2) { mv[0].disabled = i === 0; mv[1].disabled = i === P.length - 1; }
  el.classList.toggle('off', !p.inf); el.classList.toggle('ised', !!p.ed); el.classList.toggle('big', !!p.big); el.classList.toggle('sel', !!SEL[p.id]);
  var inc = el.querySelector('.finc'); inc.setAttribute('aria-pressed', p.inf ? 'true' : 'false'); inc.title = p.inf ? 'Va en el informe · clic para excluir' : 'No va en el informe · clic para incluir';
  var lb = el.querySelector('.flab'); lb.innerHTML = ''; lb.hidden = !LAB;
  if (!LAB) return;
  var t = siteTxt(p), f = findLabel(p.fuid);
  if (t || f) {
    var ch = btn('fchip set' + (t ? '' : ' only'), (t ? ico(I.tag, 13) + '<span>' + esc(t) + '</span>' : '') + (f ? '<em>' + ico(I.link, 12) + esc(f) + '</em>' : ''), 'Cambiar etiqueta' + (f ? ' · vinculada a ' + f : ''), function (e) { openPick(p, ch); });
    lb.appendChild(ch);
  } else {
    if (sug) { var sc = btn('fchip sug', '<span>' + esc(SITE[sug].short) + '?</span>', 'Sugerencia por orden de captura · clic para aceptar', function () { p.site = sug; renderGal(); syncBlock(); }); lb.appendChild(sc); }
    var ad = btn('fchip add', ico(I.tag, 13) + (sug ? '' : '<span>Etiquetar</span>'), 'Elegir sitio o hallazgo', function () { openPick(p, ad); });
    lb.appendChild(ad);
  }
}
// «Editar fotos»: con fotos abre el editor; sin fotos pide agregar una y lo abre solo apenas entra (Lucho no lo encontraba)
var PIDE = false, TOQUE = !!(window.matchMedia && matchMedia('(hover:none)').matches);
function startEdit() { if (!ON) return; if (P.length) return edit(selList()[0] || P[0]); PIDE = true; openGal(); emptyTxt(); }
function emptyTxt() {
  if (!G) return; var b = G.empty.querySelector('b'), s = G.empty.querySelector('span'); G.empty.classList.toggle('want', PIDE);
  b.textContent = PIDE ? 'Agrega una foto para editarla' : TOQUE ? 'Agrega las fotos del examen' : 'Arrastra aquí las fotos del examen';
  if (PIDE) s.textContent = 'Apenas la elijas se abre el editor: luz, recorte, flechas, medidas y ocultar datos'; else if (TOQUE) s.textContent = 'Desde la fototeca, la cámara o tus archivos'; else s.innerHTML = 'o la carpeta exportada desde AGFA · también puedes pegarlas con <kbd>Ctrl</kbd> <kbd>V</kbd>';
}
function edit(p) { if (U.fotoed && p) U.fotoed.open(p.id); }
function rotate(p) { p.rot = (p.rot + 90) % 360; if (p.ed && p.ed.c) p.ed = Object.assign({}, p.ed, { c: U.fotomotor.rotCrop(p.ed.c) }); derive(p).then(function () { if (G) renderGal(); if (LB) drawLB(); syncBlock(true); }); }
function removeP(p) {
  var i = idx(p.id); if (i < 0) return; P.splice(i, 1);
  var restore = function () { if (!p.base) return toast('Ya no se puede recuperar'); P.splice(Math.min(i, P.length), 0, p); if (G) renderGal(); syncBlock(); updBtn(); };
  // la foto se libera de verdad unos segundos después (para "Deshacer")
  setTimeout(function () { if (idx(p.id) < 0) freeP(p); }, 7000);
  if (G) renderGal(); syncBlock(); updBtn();
  toast('Foto ' + (i + 1) + ' quitada', 5000, { label: 'Deshacer', fn: restore });
}

// ---------- selector de etiqueta ----------
var PK = null;
function closePick() { if (PK) { PK.el.remove(); document.removeEventListener('mousedown', PK.out, true); PK = null; } }
function openPick(p, anchor, host0) {
  closePick();
  var el = mk('div', 'fopick'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Etiqueta de la foto');
  var sites = examSites(), ex = exam();
  var head = mk('div', 'fpkh'); head.appendChild(mk('b', null, 'Sitio')); head.appendChild(mk('small', null, 'Teclas 1–9 en la vista grande')); el.appendChild(head);
  var grid = mk('div', 'fpkg');
  sites.forEach(function (s, k) {
    if (ex === 'ambos' && (k === 0 || k === SITES.eda.length)) grid.appendChild(mk('span', 'fpkx', k === 0 ? 'EDA' : 'Colon'));
    var b = btn('fpks' + (p.site === s[0] ? ' on' : ''), '<span>' + esc(s[1]) + '</span>', s[2], function () { p.site = p.site === s[0] ? '' : s[0]; p.txt = ''; done(); });
    grid.appendChild(b);
  });
  el.appendChild(grid);
  var inp = mk('input', 'fpki'); inp.type = 'text'; inp.placeholder = 'Otra etiqueta (Enter)…'; inp.value = p.txt || ''; inp.maxLength = 60;
  inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); p.txt = inp.value.trim(); if (p.txt) p.site = ''; done(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePick(); } };
  el.appendChild(inp);
  var fl = findList();
  if (fl.length) {
    el.appendChild(mk('div', 'fpkh2', 'Vincular a un hallazgo del informe'));
    var lst = mk('div', 'fpkf');
    fl.forEach(function (f) { var b = btn('fpkl' + (p.fuid === f.uid ? ' on' : ''), ico(I.link, 13) + '<span>' + esc(f.label) + '</span><small>' + esc(f.sec) + '</small>', 'Vincular a ' + f.label, function () { p.fuid = p.fuid === f.uid ? '' : f.uid; done(); }); lst.appendChild(b); });
    el.appendChild(lst);
  }
  if (p.site || p.txt || p.fuid) { var q = btn('fpkq', ico(I.x, 13) + '<span>Quitar etiqueta</span>', 'Quitar etiqueta', function () { p.site = ''; p.txt = ''; p.fuid = ''; done(); }); el.appendChild(q); }
  function done() { closePick(); if (U.fotoed) U.fotoed.refresh(); if (G) renderGal(); if (LB) drawLB(); syncBlock(); }
  var hostEl = host0 || (LB ? LB.ov : (G ? G.box : document.body)); // desde la vista grande: encima de ella, no detrás
  hostEl.appendChild(el);
  // posición junto al chip
  var host = hostEl.getBoundingClientRect(), r = anchor.getBoundingClientRect(), W = el.offsetWidth, Hh = el.offsetHeight;
  var x = r.left - host.left, y = r.bottom - host.top + 6;
  if (x + W > host.width - 8) x = host.width - W - 8; if (x < 8) x = 8;
  if (y + Hh > host.height - 8) y = Math.max(8, r.top - host.top - Hh - 6);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  var out = function (e) { if (!el.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) closePick(); };
  document.addEventListener('mousedown', out, true);
  PK = { el: el, out: out, p: p };
  try { (el.querySelector('.fpks.on') || el.querySelector('.fpks')).focus({ preventScroll: true }); } catch (e) { }
}

// ---------- vista grande ----------
var LB = null;
function openLB(i) {
  if (i < 0 || !P.length) return; closePick();
  var ov = mk('div', 'fotlb'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Foto en grande');
  var top = mk('div', 'flbt'), ctr = mk('span', 'flbn'), sp = mk('span', 'sp');
  var inc = btn('flbinc', ico(I.chk, 16) + '<span></span>', 'Incluir en el informe (Espacio)', function () { var p = P[LB.i]; p.inf = !p.inf; drawLB(); if (G) renderGal(); syncBlock(); });
  top.appendChild(ctr); top.appendChild(sp); top.appendChild(inc);
  top.appendChild(btn('flbinc flbed', ico(I.edit, 16) + '<span>Editar</span>', 'Editar: luz, recorte, flechas, medidas (E)', function () { edit(P[LB.i]); }));
  top.appendChild(btn('flbb', ico(I.rot, 18), 'Rotar 90° (R)', function () { rotate(P[LB.i]); }));
  top.appendChild(btn('flbb', ico(I.del, 18), 'Quitar foto (Supr)', function () { var p = P[LB.i]; removeP(p); if (!P.length) return closeLB(); LB.i = Math.min(LB.i, P.length - 1); drawLB(); }));
  top.appendChild(btn('flbb', ico(I.x, 20), 'Cerrar (Esc)', closeLB));
  var stage = mk('div', 'flbs'), im = mk('img'); im.alt = ''; stage.appendChild(im);
  var pv = btn('flbnav l', ico(I.l, 26), 'Anterior (←)', function () { go(-1); }), nx = btn('flbnav r', ico(I.r, 26), 'Siguiente (→)', function () { go(1); });
  var bot = mk('div', 'flbl');
  ov.appendChild(top); ov.appendChild(stage); ov.appendChild(pv); ov.appendChild(nx); ov.appendChild(bot);
  stage.addEventListener('click', function (e) { if (e.target === stage) closeLB(); });
  im.addEventListener('dblclick', function (e) { e.preventDefault(); closeLB(); }); // doble clic en la foto grande: vuelve a la galería
  // deslizar en pantallas táctiles
  var sx = null; stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
  document.body.appendChild(ov);
  LB = { ov: ov, i: i, im: im, ctr: ctr, inc: inc, bot: bot, pv: pv, nx: nx, prevFocus: document.activeElement };
  drawLB();
  try { nx.focus({ preventScroll: true }); } catch (e) { }
}
function go(d) { if (!LB || !P.length) return; LB.i = (LB.i + d + P.length) % P.length; drawLB(); }
function closeLB() { if (!LB) return; var l = LB; LB = null; l.ov.remove(); try { if (l.prevFocus && document.contains(l.prevFocus)) l.prevFocus.focus({ preventScroll: true }); } catch (e) { } }
function drawLB() {
  if (!LB) return; if (!P.length) return closeLB();
  if (LB.i >= P.length) LB.i = P.length - 1;
  var p = P[LB.i];
  if (LB.im.getAttribute('src') !== p.url) LB.im.src = p.url;
  LB.ctr.innerHTML = '<b>' + (LB.i + 1) + '</b> / ' + P.length + (caption(p) ? ' <em>' + esc(caption(p)) + '</em>' : '');
  LB.inc.classList.toggle('on', p.inf); LB.inc.setAttribute('aria-pressed', p.inf ? 'true' : 'false'); LB.inc.querySelector('span').textContent = p.inf ? 'En el informe' : 'No va al informe';
  LB.pv.hidden = LB.nx.hidden = P.length < 2;
  var b = LB.bot; b.innerHTML = ''; b.hidden = !LAB;
  if (!LAB) return;
  var sug = suggestions()[p.id];
  examSites().forEach(function (s, k) {
    var t = btn('flbc' + (p.site === s[0] ? ' on' : '') + (!p.site && !p.txt && sug === s[0] ? ' sug' : ''), (k < 9 ? '<kbd>' + (k + 1) + '</kbd>' : '') + '<span>' + esc(s[1]) + '</span>', s[2], function () { setSite(p, s[0]); });
    b.appendChild(t);
  });
  var more = btn('flbc more', ico(I.link, 13) + '<span>Más…</span>', 'Otra etiqueta o vincular a un hallazgo', function () { openPick(p, more); });
  b.appendChild(more);
}
function setSite(p, id) { p.site = p.site === id ? '' : id; p.txt = ''; drawLB(); if (G) renderGal(); syncBlock(); }

// ---------- informe: sección IMÁGENES ----------
var BLK = null, BLKSIG = '';
function estrena() { if (CFG.hilo == null) { CFG.hilo = true; saveCfg(); toast('El informe lleva la lámina con hilos. Arriba puedes volver a la cuadrícula', 5000); } } // primera foto llevada al órgano
function sigOf() { return [CFG.cols, CFG.ley, CFG.pos, hiloOn() ? U.hilos.firma(P.filter(function (p) { return p.inf; })) : ''].concat(P.filter(function (p) { return p.inf; }).map(function (p) { return p.id + ':' + p.v + (p.big ? 'g' : '') + (p.wait ? 'w' : '') + ':' + (CFG.ley ? caption(p, true) : ''); })).join('|'); }
function buildBlock() {
  var list = P.filter(function (p) { return p.inf && p.url && !p.wait; });
  var s = mk('section', 'fotosblk c' + CFG.cols); s.setAttribute('contenteditable', 'false'); s.setAttribute('aria-label', 'Imágenes del examen');
  var h = mk('h3', null, 'IMÁGENES:'); s.appendChild(h);
  var ed = btn('fotedit', ico(I.cam, 13) + '<span>Fotos</span>', 'Abrir las fotos del examen', function (e) { e.stopPropagation(); openGal(); }); h.appendChild(ed);
  var g = mk('div', 'fogr'), LM = hiloOn() ? U.hilos.lamina(list, function (p) { openGal(); openLB(idx(p.id)); }) : null, lm = !!(LM && LM.nodos.length);
  if (lm) { LM.nodos.forEach(function (n) { s.appendChild(n); }); list = LM.resto; s.classList.add('conhilo'); }
  list.forEach(function (p, i) {
    var n = i + 1, f = mk('figure'), box = mk('div', 'ff'), a = mk('img', 'fscr'), b = mk('img', 'fprn');
    a.src = p.turl; b.src = p.url; a.alt = b.alt = 'Imagen ' + n + (siteTxt(p) ? ': ' + siteTxt(p, true) : ''); a.decoding = b.decoding = 'async';
    a.draggable = b.draggable = false;
    if (p.big) { f.className = 'big'; box.style.aspectRatio = p.w + ' / ' + p.h; a.src = p.url; }
    box.appendChild(a); box.appendChild(b); f.appendChild(box);
    if (CFG.ley) { var cap = mk('figcaption'); if (!lm) cap.appendChild(mk('b', null, String(n))); var t = caption(p, true); if (t) cap.appendChild(mk('span', null, t)); f.appendChild(cap); }
    f.onclick = function (e) { e.stopPropagation(); openGal(); openLB(idx(p.id)); };
    g.appendChild(f);
  });
  if (list.length) s.appendChild(g);
  s.addEventListener('click', function (e) { e.stopPropagation(); });
  return s;
}
function syncBlock(force) {
  var paper = $('#paper');
  var want = ON && P.some(function (p) { return p.inf && p.url; });
  if (!want) { if (BLK && BLK.parentNode) BLK.remove(); BLK = null; BLKSIG = ''; return; }
  var sg = sigOf();
  if (!BLK || sg !== BLKSIG || force) { var nb = buildBlock(); if (BLK && BLK.parentNode) BLK.parentNode.replaceChild(nb, BLK); BLK = nb; BLKSIG = sg; }
  place(paper);
}
function place(paper) {
  if (!paper || !BLK) return;
  var ref = paper.querySelector(':scope > .medrec'); // siempre al final del informe (antes de la hoja para el médico), en página aparte (v1.2.35)
  if (ref) { if (BLK.parentNode !== paper || BLK.nextSibling !== ref) paper.insertBefore(BLK, ref); }
  else if (BLK.parentNode !== paper || paper.lastChild !== BLK) paper.appendChild(BLK);
}

// ---------- Ajustes ----------
function sw(label, sub, on, fn) {
  var l = mk('label', 'fosw big'), i = mk('input'); i.type = 'checkbox'; i.checked = on; i.onchange = function () { fn(i.checked); };
  l.appendChild(i); l.appendChild(mk('i')); var t = mk('span'); t.appendChild(mk('b', null, label)); if (sub) t.appendChild(mk('small', null, sub)); l.appendChild(t); return l;
}
function renderSettings() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal .fotset'), function (s) { fillSet(s); });
}
function fillSet(s) {
  s.innerHTML = '';
  var hd = mk('div', 'fsh'); hd.innerHTML = '<span class="foic">' + ico(I.cam, 18) + '</span>';
  var t = mk('div'); t.appendChild(mk('b', null, 'Fotos del examen')); t.appendChild(mk('small', null, 'Importa las fotos de la endoscopia (JPG, PNG, TIFF, BMP o DICOM exportado desde AGFA / PACS) y agrégalas al informe impreso. Las fotos nunca se guardan: se borran al iniciar un nuevo informe.')); hd.appendChild(t);
  s.appendChild(hd);
  s.appendChild(sw('Módulo de fotos del examen', 'Agrega el botón “Fotos” en la barra y permite arrastrar o pegar imágenes.', ON, function (v) { setOn(v); }));
  if (!ON) return;
  var sub = mk('div', 'fssub');
  sub.appendChild(sw('Mostrar etiquetas de fotos', 'Sitio anatómico y vínculo a un hallazgo (opcional).', LAB, function (v) { setLab(v); }));
  sub.appendChild(sw('Leyenda bajo cada foto', 'Número y etiqueta en el informe impreso.', CFG.ley, function (v) { CFG.ley = v; saveCfg(); syncBlock(); if (G) renderGal(); }));
  var row = mk('div', 'fsrow'); row.appendChild(mk('span', null, 'Columnas en el informe'));
  var seg = mk('div', 'foseg');
  [2, 3, 4].forEach(function (n) { var b = btn(CFG.cols === n ? 'on' : '', '<span class="fsgi c' + n + '"><i></i><i></i><i></i><i></i></span>' + n, n + ' columnas', function () { CFG.cols = n; saveCfg(); syncBlock(); renderSettings(); if (G) renderGal(); }); seg.appendChild(b); });
  row.appendChild(seg); sub.appendChild(row);
  var row2 = mk('div', 'fsrow'); row2.appendChild(mk('span', null, 'Ubicación'));
  var sel = mk('select', 'fosel'); [['antes', 'Antes de la conclusión'], ['fin', 'Al final del informe']].forEach(function (o) { var op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });
  void sel; row2.appendChild(mk('span', null, 'Siempre en página aparte, al final')); sub.appendChild(row2);
  s.appendChild(sub);
}
function setOn(v) {
  ON = !!v; lsS(KON, ON);
  if (!ON) { closeGal(); clearAll(true); }
  updBtn(); syncBlock(); renderSettings();
  toast(ON ? 'Fotos del examen activadas: botón “Fotos” en la barra' : 'Fotos del examen desactivadas');
}
function injectSettings() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.fotset')) return;
    var s = mk('div', 'fotset'); fillSet(s);
    var after = m.querySelector(':scope > .perf');
    if (after) m.insertBefore(s, after.nextSibling);
    else { var rows = m.querySelectorAll(':scope > .row'), row = rows[rows.length - 1]; if (row) m.insertBefore(s, row); else m.appendChild(s); }
  });
}

// ---------- arrastrar / pegar en toda la app ----------
var DZ = null, dzT = 0;
function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; if (!t) return false; for (var i = 0; i < t.length; i++) if (t[i] === 'Files') return true; return false; }
function atHome() { return !!$('#home:not(.out)'); }
function showDZ() {
  if (!DZ) { DZ = mk('div', 'fodz'); DZ.innerHTML = '<div><span class="foic">' + ico(I.img, 34) + '</span><b>Suelta para agregar las fotos</b><small>Imágenes, DICOM o una carpeta completa</small></div>'; document.body.appendChild(DZ); }
  DZ.classList.add('on'); clearTimeout(dzT); dzT = setTimeout(hideDZ, 260);
}
function hideDZ() { if (DZ) DZ.classList.remove('on'); }
window.addEventListener('dragover', function (e) {
  if (!hasFiles(e) || e.defaultPrevented || DRAG) return;
  if (e.target && e.target.closest && e.target.closest('.modal')) return; // logo / firma en Ajustes
  e.preventDefault(); // nunca dejar que el navegador abra la imagen y se pierda el informe
  try { e.dataTransfer.dropEffect = ON && !atHome() ? 'copy' : 'none'; } catch (x) { }
  if (ON && !atHome()) showDZ();
});
window.addEventListener('drop', function (e) {
  if (!hasFiles(e) || e.defaultPrevented || DRAG) return;
  if (e.target && e.target.closest && e.target.closest('.modal')) { e.preventDefault(); return; }
  e.preventDefault(); hideDZ();
  var dt = e.dataTransfer;
  if (!ON) {
    var any = Array.prototype.some.call(dt.files || [], function (f) { return /^image\/|dicom/.test(f.type || '') || /\.(dcm|dicom|tiff?|jpe?g|png|bmp)$/i.test(f.name || '') || !f.type; });
    if (any) { var pend = entriesFrom(dt); toast('¿Activar fotos del examen?', 6000, { label: 'Activar', fn: function () { setOn(true); pend.then(function (r) { if (!atHome()) importFiles(r.files, { folder: r.folder }); }); } }); }
    return;
  }
  if (atHome()) { toast('Abre o continúa un informe para agregar fotos'); return; }
  entriesFrom(dt).then(function (r) { importFiles(r.files, { folder: r.folder }); });
});
document.addEventListener('paste', function (e) {
  if (!ON || atHome()) return;
  var cd = e.clipboardData; if (!cd) return;
  // texto + imagen (Excel, OneNote, Word) pegado en un campo de escritura: se pega el texto, no una "foto"
  var tx = ''; try { tx = cd.getData('text/plain') || ''; } catch (x) { }
  var ed = e.target && e.target.closest && e.target.closest('input,textarea,[contenteditable="true"],[contenteditable=""]');
  if (ed && tx.trim()) return;
  var fl = [];
  Array.prototype.forEach.call(cd.items || [], function (it) { if (it.kind === 'file') { var f = it.getAsFile(); if (f && (/^image\//.test(f.type) || !f.type)) fl.push(f); } });
  if (!fl.length) return;
  e.preventDefault();
  fl = fl.map(function (f, i) { if (f.name && !/^image\.\w+$/.test(f.name)) return f; try { return new File([f], 'Pegada ' + new Date().toISOString().slice(11, 19).replace(/:/g, '') + '-' + i + '.' + ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: f.type, lastModified: Date.now() }); } catch (x) { return f; } });
  importFiles(fl, { open: !!G });
});
// teclado: Alt+I abre la galería; dentro de la galería / vista grande, atajos propios
window.addEventListener('keydown', function (e) {
  var k = e.key;
  if (U.fotoed && U.fotoed.isOpen()) return; // el editor maneja sus propias teclas
  if (LB) {
    var inF = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (PK && k === 'Escape') { e.preventDefault(); e.stopPropagation(); closePick(); return; }
    if (inF) { if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closePick(); } return; }
    if (PK && PK.el.contains(document.activeElement)) { if (k !== 'Tab') e.stopPropagation(); return; } // teclas para el selector, no para la foto
    var p = P[LB.i];
    if (k === 'Escape') { closeLB(); }
    else if (k === 'ArrowRight') go(1); else if (k === 'ArrowLeft') go(-1);
    else if (k === 'r' || k === 'R') { if (!e.ctrlKey && !e.metaKey) rotate(p); else return; }
    else if ((k === 'e' || k === 'E') && !e.ctrlKey && !e.metaKey) edit(p);
    else if (k === ' ') { p.inf = !p.inf; drawLB(); if (G) renderGal(); syncBlock(); }
    else if (k === 'Delete' || k === 'Backspace') { removeP(p); if (!P.length) closeLB(); else drawLB(); }
    else if (LAB && /^[1-9]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) { var s = examSites()[+k - 1]; if (s) { setSite(p, s[0]); if (p.site) setTimeout(function () { if (LB && LB.i === idx(p.id) && LB.i < P.length - 1) go(1); }, 260); } }
    else if (k === 'Tab') { e.stopPropagation(); return; }
    else { if (!((e.ctrlKey || e.metaKey) && (k === 'v' || k === 'V'))) e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation(); return;
  }
  if (G) {
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (PK) closePick(); else if (Object.keys(SEL).length) { SEL = {}; renderGal(); } else closeGal(); return; }
    var inF2 = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (inF2) return;
    if ((k === 'a' || k === 'A') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); SEL = {}; P.forEach(function (p) { SEL[p.id] = 1; }); renderGal(); return; }
    if ((k === 'Delete' || k === 'Backspace') && Object.keys(SEL).length) { e.preventDefault(); e.stopPropagation(); delSel(); return; }
    if ((k === 'e' || k === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey && !PK && P.length) { e.preventDefault(); var fc = document.activeElement && document.activeElement.closest && document.activeElement.closest('.foc'); edit((fc && P[idx(fc.getAttribute('data-id'))]) || selList()[0] || P[0]); }
    if ((k === 'Delete') && !inF2) { var c = document.activeElement && document.activeElement.closest && document.activeElement.closest('.foc'); if (c) { e.preventDefault(); var pp = P[idx(c.getAttribute('data-id'))]; if (pp) removeP(pp); } }
    if (!((e.ctrlKey || e.metaKey) && (k === 'v' || k === 'V'))) e.stopPropagation(); // que no se disparen los atajos del editor detrás
    return;
  }
  if (ON && e.altKey && !e.ctrlKey && !e.metaKey && (k === 'i' || k === 'I') && !atHome() && !$('.ov')) { e.preventDefault(); openGal(); }
}, true);

// ---------- nuevo informe → borrar fotos ----------
// Gancho explícito (si core.js lo emite) + detección por cambio de informe (state._rid):
// un _rid nuevo que no viene de cargar una plantilla en el editor = otro paciente → se borran las fotos.
var curRid = null, ridSeen = {}, loadFlag = false, homeFlag = false;
function rid() { try { return (U.state() || {})._rid || ''; } catch (e) { return ''; } }
function checkRid() {
  var r = rid(); if (!r) return;
  if (curRid === null) { curRid = r; ridSeen[r] = 1; return; }
  if (r === curRid) { if (!document.body.classList.contains('at-home')) homeFlag = false; return; }
  var fresh = !ridSeen[r];
  // informe ya visto = se volvió a otro paciente con Deshacer: las fotos en pantalla no son suyas (auditoría 1.2.71)
  if (!fresh && !P.length && viene()) clearAll(true);
  if (!fresh && P.length) { var nb = P.length; clearAll(true); setTimeout(function () { toast('Volviste a otro informe: ' + (nb === 1 ? 'se quitó la foto' : 'se quitaron las ' + nb + ' fotos') + ' del examen que dejaste', 6000); }, 0); }
  if (fresh && (!loadFlag || homeFlag) && (P.length || viene())) clearAll();
  ridSeen[r] = 1; curRid = r; loadFlag = false; homeFlag = document.body.classList.contains('at-home');
}
document.addEventListener('endo:otroid', function (e) { var d = e.detail || {}; if (d.de === curRid) { curRid = d.a; ridSeen[d.a] = 1; } }); // es el mismo informe con otro número: las fotos siguen siendo suyas
document.addEventListener('endo:newreport', function () {
  var had = P.length; if (had || viene()) clearAll(); curRid = rid(); if (curRid) ridSeen[curRid] = 1;
  // el aviso de core dice "Ctrl+Z para recuperar": aclarar que las fotos no vuelven
  if (had) setTimeout(function () { var t = $('#toast'), m = t && t.classList.contains('show') ? t.textContent : ''; var f = had === 1 ? 'la foto se borró' : 'las ' + had + ' fotos se borraron'; toast(/Ctrl\+Z para recuperar/.test(m) ? m.replace('Ctrl+Z para recuperar', 'Ctrl+Z recupera el informe (' + f + ')') : 'Fotos del examen borradas (' + had + '): Ctrl+Z no las recupera', 4200); }, 0);
});
// FOTOMAPA-3: cambiar a mano el nombre o el RUT con fotos cargadas → preguntar si las fotos son de este paciente
var membPrev = null;
document.addEventListener('focusin', function (e) { var i = e.target; if (i && i.closest && i.closest('#memb') && /^(Paciente|RUT \/ Ficha)$/.test(i.getAttribute('aria-label') || '')) membPrev = i.value; }, true);
document.addEventListener('change', function (e) {
  var i = e.target; if (!i || !i.closest || !i.closest('#memb') || !/^(Paciente|RUT \/ Ficha)$/.test(i.getAttribute('aria-label') || '')) return;
  var was = String(membPrev || '').trim(), now = String(i.value || '').trim(); membPrev = i.value;
  if (!was || was === now || !P.length) return;
  toast('Cambiaste el paciente: ¿las ' + (P.length === 1 ? 'foto es' : P.length + ' fotos son') + ' de este paciente?', 12000, { label: 'Quitar fotos', fn: function () { clearAll(); } });
}, true);
document.addEventListener('endo:loadstate', function () { loadFlag = true; });
try { new MutationObserver(function () { if (document.body.classList.contains('at-home')) homeFlag = true; checkRid(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
setInterval(checkRid, 700);

// ---------- arranque ----------
document.addEventListener('endo:refresh', function () { if (P.length && BLK) syncBlock(); }); // el hallazgo vinculado cambió de nombre, de número o de lugar
function init() {
  var paper = $('#paper');
  if (paper) try { new MutationObserver(function () { checkRid(); if (BLK) place(paper); if (G && LAB) { /* hallazgos pueden haber cambiado */ } }).observe(paper, { childList: true }); } catch (e) { }
  updBtn(); injectSettings(); checkRid();
  new MutationObserver(function () { injectSettings(); if (ON && !$('.top .tb .fotbtn')) updBtn(); }).observe(document.body, { childList: true });
  var tb = $('.top'); if (tb) try { new MutationObserver(function () { if (ON && !$('.top .tb .fotbtn')) updBtn(); }).observe(tb, { childList: true, subtree: true }); } catch (e) { }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
// solo para pruebas / integración (no expone imágenes a almacenamiento alguno)
window.EndoUI.fotos = { open: openGal, edit: startEdit, isOn: function () { return ON; }, close: closeGal, importFiles: importFiles, clear: clearAll, count: function () { return P.length; },
  // informe que queda a medias (core.js, estacionar): sus fotos se apartan con él, solo en memoria, y vuelven al retomarlo
  viene: viene, guarda: function () { var vi = !!IMPORT.q[IMPORT.gen], en = Object.keys(IMPORT.para).some(function (g) { return IMPORT.para[g].en && IMPORT.q[g]; }); if (en) vi = true; if (!P.length && !vi) return null; var x = { P: P, notes: notes, manual: manual, n: P.length }; P = []; notes = {}; manual = false; Object.keys(IMPORT.para).forEach(function (g) { if (IMPORT.para[g].en) IMPORT.para[g] = x; }); if (vi) IMPORT.para[IMPORT.gen] = x; IMPORT.gen++; if (U.fotoed) U.fotoed.close(true); closeLB(); closePick(); if (G) renderGal(); updBtn(); syncBlock(); return x; },
  pon: function (x) { if (!x || !x.P) return; IMPORT.gen++; Object.keys(IMPORT.para).forEach(function (g) { if (IMPORT.para[g].en && IMPORT.para[g] !== x) delete IMPORT.para[g]; }); P.forEach(freeP); P = x.P; x.en = 1; notes = x.notes || {}; manual = !!x.manual; curRid = rid(); if (curRid) ridSeen[curRid] = 1; if (G) renderGal(); updBtn(); syncBlock(); },
  suelta: function (x) { if (x && x.P) { x.P.forEach(freeP); x.P = null; } }, lastImportMs: function () { return IMPORT.last; }, setOn: setOn, setLabels: setLab, _decode: { dicom: dcmDecode, tiff: tiffDecode, sniff: sniff } };
// para el editor (fotoeditor.js): misma lista, misma imagen, misma leyenda
window.EndoUI.fotos.ed = {
  // para la lámina (hilos.js)
  sitios: SITES, sug: suggestions, hallazgo: findLabel, estrena: estrena, hilo: hiloOn, grande: function (p) { openLB(idx(p.id)); },
  list: function () { return P; }, get: function (id) { return P[idx(id)] || null; }, decode: nativeDecode, derive: derive, caption: caption, site: siteTxt, finds: findList, cols: function () { return CFG.cols; }, legend: function () { return CFG.ley; },
  pick: openPick, closePick: closePick, picking: function () { return !!PK; }, remove: removeP, changed: function () { if (G) renderGal(); if (LB) drawLB(); syncBlock(); updBtn(); },
  addCanvas: function (c, o) { return makePhoto(c, { name: o.name }).then(function (p) { p.cap = o.cap || ''; p.big = !!o.big; if (o.after && idx(o.after.id) >= 0) { P.splice(idx(o.after.id) + 1, 0, p); manual = true; } else P.push(p); return derive(p).then(function () { return p; }); }); }
};

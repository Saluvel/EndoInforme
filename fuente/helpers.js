// Shared text helpers (used by core.js and tools/harness.js)
var EndoHelpers = (function () {
  function has(x) {
    if (x === undefined || x === null) return false;
    if (Array.isArray(x)) return x.filter(has).length > 0;
    if (typeof x === 'number') return !isNaN(x);
    if (typeof x === 'boolean') return x;
    return String(x).trim() !== '';
  }
  function cap(s) { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function lc(s) { return String(s == null ? '' : s).toLowerCase(); }
  function list(arr, conj) {
    conj = conj || 'y';
    arr = (arr || []).filter(has).map(String);
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' ' + conj + ' ' + arr[arr.length - 1];
  }
  function num(n) { return String(n).replace('.', ','); }
  function mm(n) { return has(n) ? num(n) + ' mm' : ''; }
  function cm(n) { return has(n) ? num(n) + ' cm' : ''; }
  function opt(val, pre, post) { return has(val) ? (pre || '') + (Array.isArray(val) ? list(val) : val) + (post || '') : ''; }
  function sent() {
    var parts = Array.prototype.slice.call(arguments).filter(has).map(function (p) { return String(p).trim(); });
    if (!parts.length) return '';
    var s = parts.join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/,\s*\./g, '.').replace(/,\s*$/, '').trim();
    s = cap(s);
    if (!/[.!?:]$/.test(s)) s += '.';
    return s.replace(/\.\.$/, '.');
  }
  function join() {
    return Array.prototype.slice.call(arguments).filter(has).map(function (p) { return String(p).trim(); }).join(' ');
  }
  function tag(v) { return v && v._tag ? v._tag : ''; }
  return { has: has, cap: cap, lc: lc, list: list, mm: mm, cm: cm, opt: opt, sent: sent, join: join, tag: tag, num: num };
})();
if (typeof module !== 'undefined') module.exports = EndoHelpers;

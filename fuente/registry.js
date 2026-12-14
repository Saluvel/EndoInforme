// Registro de módulos (debe cargarse antes de modules/*.js)
var EndoApp = (function () {
  var R = { sections: [], findings: [], presets: [], errors: [] };
  function safe(kind, d) {
    if (!d || !d.id) { R.errors.push(kind + ' sin id'); return false; }
    return true;
  }
  return {
    _R: R,
    section: function (d) {
      if (!safe('section', d)) return;
      var i = R.sections.findIndex(function (s) { return s.id === d.id; });
      if (i >= 0) R.sections[i] = d; else R.sections.push(d);
    },
    finding: function (d) {
      if (!safe('finding', d)) return;
      if (R.findings.some(function (f) { return f.id === d.id; })) { R.errors.push('hallazgo duplicado ' + d.id); return; }
      R.findings.push(d);
    },
    preset: function (d) { if (safe('preset', d)) R.presets.push(d); }
  };
})();

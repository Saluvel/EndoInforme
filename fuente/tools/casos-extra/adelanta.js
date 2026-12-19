// Casos de regresión «la app se adelanta» (2026-12-19): informe según la indicación, cronómetro de retiro y
// examen anterior (historial cifrado + pegar informe previo). Rango n 122-125. Sin datos de pacientes reales.
'use strict';
async function nuevo(t, ex) { await t.page.evaluate(function (e) { EndoUI.rapido.newReport(e); }, ex); await t.page.waitForTimeout(300); t.exam = ex; }
module.exports = [
  {
    n: 122, nombre: 'Indicación anemia (clic real) en EDA en blanco: Sydney + bulbo duodenal + segunda porción sin pedirlos', run: async function (t) {
      await nuevo(t, 'eda');
      await t.page.locator('#sec-eda_datos .chip', { hasText: /^Anemia$/ }).first().click(); await t.page.waitForTimeout(1600);
      var x = await t.text(), b = t.block('BIOPSIAS');
      t.must(/Frasco \d+:[^\n]*Sydney/i, 'frasco Sydney', b);
      t.must(/Frasco \d+: Bulbo duodenal, 2 muestras/i, 'frasco bulbo 2', b);
      t.must(/Frasco \d+: Segunda porción duodenal, 4 muestras/i, 'frasco D2 4', b);
      t.ok(await t.page.locator('.ctxdid').count() === 1, 'barra «Listo: n frascos»');
    }
  },
  {
    n: 123, nombre: 'Colonoscopia diarrea crónica: biopsias escalonadas derecho + izquierdo; tamizaje CCR no agrega frascos', run: async function (t) {
      await nuevo(t, 'colono');
      await t.page.locator('#sec-col_datos .chip', { hasText: /^Diarrea crónica$/ }).first().click(); await t.page.waitForTimeout(1600);
      await t.text(); var b = t.block('BIOPSIAS');
      t.must(/Frasco \d+: Colon derecho, 2 muestras/i, 'colon derecho 2', b);
      t.must(/Frasco \d+: Colon izquierdo, 2 muestras/i, 'colon izquierdo 2', b);
      await nuevo(t, 'colono');
      await t.page.locator('#sec-col_datos .chip', { hasText: /^Tamizaje CCR$/ }).first().click(); await t.page.waitForTimeout(1600);
      var n = await t.page.evaluate(function () { return EndoUI.state().frascos.length; });
      t.ok(n === 0, 'tamizaje CCR no debe crear frascos (hay ' + n + ')');
    }
  },
  {
    n: 124, nombre: 'Cronómetro de retiro: «Terminar» escribe el tiempo (medio minuto hacia abajo) y califica ≥ 6 min', run: async function (t) {
      await nuevo(t, 'colono');
      await t.page.evaluate(function () { EndoUI.retiro.start(); var r = EndoUI.state()._ret; r.t0 = Date.now() - (7 * 60 + 50) * 1000; EndoUI.retiro.stop(); });
      await t.page.waitForTimeout(300);
      var v = await t.page.evaluate(function () { return EndoUI.state().sections.col_datos.v.retiro; });
      t.ok(v === 7.5, 'retiro = 7.5 min (es ' + v + ')');
      await t.text(); t.must(/retiro: 7[,.]5 ?min/i, 'tiempo de retiro en el informe');
    }
  },
  {
    n: 125, nombre: 'Examen anterior: historial cifrado (sin nombre ni RUT legibles), clave incorrecta no abre, comparación Praga/Kimura y pegar informe', run: async function (t) {
      var r = await t.page.evaluate(async function () {
        var P = window.EndoPrevio, out = {};
        if (!P || !window.crypto.subtle) return { skip: true };
        await P.enable('caso125', '4821');
        // examen «anterior» directo al historial (sin datos reales)
        EndoUI.rapido.newReport('eda');
        out.parse = P.parse('EDA 02/05/2025. Esófago de Barrett Praga C1M3. Gastropatía de aspecto atrófico, Kimura-Takemoto C-2. Várices esofágicas pequeñas.').m;
        out.cmp = P.compare({ x: 'eda', f: '2025-05-02', m: out.parse }, { barrett: { c: 2, m: 4 }, kimura: 'C-2', varices: 'pequeñas', _eda: true });
        var raw = localStorage.getItem('endoinforme.v1.previo.caso125');
        out.cifrado = !!raw && !/C1M3|Barrett|Kimura/i.test(raw);
        P.lock(); out.cerrado = !P.isOpen();
        out.mala = await P.open('caso125', '0000');
        P.disable('caso125'); out.borrado = !localStorage.getItem('endoinforme.v1.previo.caso125');
        return out;
      });
      if (r.skip) { t.fail('sin EndoPrevio o crypto.subtle'); return; }
      t.ok(r.parse.barrett && r.parse.barrett.c === 1 && r.parse.barrett.m === 3, 'Praga C1M3 leído del texto pegado');
      t.ok(r.parse.kimura === 'C-2', 'Kimura C-2 leído (' + r.parse.kimura + ')');
      t.ok(r.parse.varices === 'pequeñas', 'várices pequeñas leídas');
      var c = (r.cmp || []).join(' | ');
      t.must(/Barrett Praga C2M4 \(previo C1M3\)/, 'comparación de Barrett', c);
      t.must(/Kimura-Takemoto C2 sin cambios/, 'Kimura sin cambios', c);
      t.must(/várices esofágicas pequeñas, sin cambios/, 'várices sin cambios', c);
      t.ok(r.cifrado, 'el historial guardado no debe ser legible');
      t.ok(r.cerrado, 'al salir la llave no queda en memoria');
      t.ok(r.mala === false, 'una clave incorrecta no abre el historial');
      t.ok(r.borrado, '«Desactivar y borrar» elimina el historial');
    }
  }
];

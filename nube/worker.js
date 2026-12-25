// EndoInforme · cuentas («entrar con mi usuario en cualquier box»). Cloudflare Worker + D1.
// El servidor NUNCA ve la contraseña ni el contenido: el navegador deriva dos llaves de la contraseña, manda solo la de
// ingreso (aquí se guarda su hash) y cifra el perfil con la otra. Lo guardado aquí es un bloque ilegible por cuenta.
// Tampoco recibe datos de pacientes: la app no los incluye en el perfil (features/nube.js, lista SUBE).
const MAX_D = 1500000, DIA = 864e5, HEX = /^[0-9a-f]{64}$/;
const ORIG = ['https://saluvel.github.io', 'tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost'];
const hex = b => [...new Uint8Array(b)].map(x => ('0' + x.toString(16)).slice(-2)).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const azar = () => hex(crypto.getRandomValues(new Uint8Array(32)));

// ---------- datos en D1 (tests: misma interfaz en memoria, en fuente/tools/nube-memoria.js) ----------
export function d1(DB) {
  const q = (s, ...a) => DB.prepare(s).bind(...a);
  return {
    cuenta: id => q('SELECT * FROM cuentas WHERE id=?', id).first(),
    total: async () => (await q('SELECT COUNT(*) n FROM cuentas').first()).n,
    crear: async c => (await q('INSERT INTO cuentas (id,a,ra,w,rw,d,rev,t) VALUES (?,?,?,?,?,?,1,?) ON CONFLICT(id) DO NOTHING', c.id, c.a, c.ra, c.w, c.rw, c.d, c.t).run()).meta.changes > 0,
    guardar: async (id, d, rev, t) => (await q('UPDATE cuentas SET d=?, rev=rev+1, t=? WHERE id=? AND rev=?', d, t, id, rev).run()).meta.changes > 0,
    clave: (id, c) => DB.batch([q('UPDATE cuentas SET a=?, w=?, ra=?, rw=? WHERE id=?', c.a, c.w, c.ra, c.rw, id), q('DELETE FROM sesiones WHERE id=?', id)]),
    borrar: id => DB.batch([q('DELETE FROM cuentas WHERE id=?', id), q('DELETE FROM sesiones WHERE id=?', id)]),
    sesion: (t, ahora) => q('SELECT * FROM sesiones WHERE t=? AND vence>?', t, ahora).first(),
    abrir: (t, id, vence) => q('INSERT INTO sesiones (t,id,vence) VALUES (?,?,?)', t, id, vence).run(),
    cerrar: t => q('DELETE FROM sesiones WHERE t=?', t).run(),
    // suma un intento y devuelve cuántos van en la ventana (atómico: varios intentos a la vez no se saltan el tope)
    intento: async (k, ahora, vent) => (await q('INSERT INTO intentos (k,n,hasta) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN hasta<?3 THEN 1 ELSE n+1 END, hasta=CASE WHEN hasta<?3 THEN ?2 ELSE hasta END RETURNING n', k, ahora + vent, ahora).first()).n,
    olvidar: k => q('DELETE FROM intentos WHERE k=?', k).run(),
    limpiar: ahora => DB.batch([q('DELETE FROM sesiones WHERE vence<?', ahora), q('DELETE FROM intentos WHERE hasta<?', ahora)])
  };
}

class Alto extends Error { constructor(st, error, mas) { super(error); this.st = st; this.mas = mas; } }
const txt = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;
const pide = (c, m) => { if (!c) throw new Alto(400, m || 'datos'); };

export async function atender(req, db, env = {}) {
  const orig = req.headers.get('Origin') || '', permit = ORIG.concat(env.ORIGENES ? env.ORIGENES.split(',') : []), okO = permit.includes(orig);
  const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  if (okO) Object.assign(H, { 'Access-Control-Allow-Origin': orig, 'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Max-Age': '86400' });
  const R = (o, st = 200) => new Response(st === 204 ? null : JSON.stringify(o), { status: st, headers: H });
  try {
    if (req.method === 'OPTIONS') return R(null, 204);
    const ruta = new URL(req.url).pathname;
    if (ruta === '/v1/hola') return R({ ok: true });
    if (!okO) throw new Alto(403, 'origen');
    const ahora = Date.now(), ip = (await sha('ip|' + (env.SAL || '') + '|' + (req.headers.get('CF-Connecting-IP') || '-'))).slice(0, 24);
    let b = {};
    if (req.method !== 'GET') {
      if (+req.headers.get('Content-Length') > MAX_D + 20000) throw new Alto(413, 'grande');
      const s = await req.text(); if (s.length > MAX_D + 20000) throw new Alto(413, 'grande');
      try { b = JSON.parse(s || '{}'); } catch (e) { throw new Alto(400, 'json'); }
      pide(b && typeof b === 'object');
    }
    const tope = async (k, n, vent) => { if (await db.intento(k, ahora, vent) > n) throw new Alto(429, 'espera'); };
    // la clave de ingreso (o la de recuperación) de una cuenta; mismo error si la cuenta no existe
    const entra = async campo => {
      pide(HEX.test(b.id) && HEX.test(b[campo]));
      const ku = 'u:' + b.id.slice(0, 32) + ip, kt = 'U:' + b.id.slice(0, 32);
      await tope('i:' + ip, 60, 15 * 6e4); await tope(ku, 8, 15 * 6e4); await tope(kt, 60, 36e5);
      const c = await db.cuenta(b.id), h = await sha(b[campo]);
      if (!c || c[campo === 'auth' ? 'a' : 'ra'] !== h) throw new Alto(401, 'clave');
      await db.olvidar(ku); await db.olvidar(kt); return c;
    };
    const abrir = async id => { const t = azar(), dias = b.propio ? 90 : 0.5; await db.abrir(await sha(t), id, ahora + dias * DIA); return t; };
    const conSesion = async () => {
      const t = (req.headers.get('Authorization') || '').replace(/^Bearer /, ''); if (!HEX.test(t)) throw new Alto(401, 'sesion');
      const h = await sha(t), s = await db.sesion(h, ahora); if (!s) throw new Alto(401, 'sesion'); return { id: s.id, h };
    };
    const m = req.method + ' ' + ruta;

    if (m === 'POST /v1/crear') {
      pide(HEX.test(b.id) && HEX.test(b.auth) && HEX.test(b.rauth) && txt(b.w, 400) && txt(b.rw, 400) && txt(b.d, MAX_D));
      await tope('c:' + ip, 15, DIA);
      if (await db.total() >= +(env.MAX_CUENTAS || 200)) throw new Alto(503, 'lleno');
      if (!await db.crear({ id: b.id, a: await sha(b.auth), ra: await sha(b.rauth), w: b.w, rw: b.rw, d: b.d, t: ahora })) throw new Alto(409, 'existe');
      return R({ tok: await abrir(b.id), rev: 1 }, 201);
    }
    if (m === 'POST /v1/entrar') { const c = await entra('auth'); return R({ tok: await abrir(c.id), w: c.w, d: c.d, rev: c.rev }); }
    if (m === 'POST /v1/recuperar') { const c = await entra('rauth'); return R({ rw: c.rw }); }
    // contraseña nueva: con la actual o con el código de recuperación. Cierra todas las sesiones abiertas
    if (m === 'POST /v1/clave') {
      pide(HEX.test(b.nauth) && txt(b.w, 400) && HEX.test(b.nrauth) && txt(b.rw, 400));
      const c = await entra(b.rauth ? 'rauth' : 'auth');
      await db.clave(c.id, { a: await sha(b.nauth), w: b.w, ra: await sha(b.nrauth), rw: b.rw });
      return R({ tok: await abrir(c.id), d: c.d, rev: c.rev });
    }
    if (m === 'POST /v1/borrar') { const c = await entra('auth'); await db.borrar(c.id); return R({ ok: true }); }
    if (m === 'POST /v1/salir') { const s = await conSesion(); await db.cerrar(s.h); return R({ ok: true }); }
    if (m === 'GET /v1/perfil') { const s = await conSesion(), c = await db.cuenta(s.id); if (!c) throw new Alto(401, 'sesion'); return R({ d: c.d, rev: c.rev }); }
    if (m === 'PUT /v1/perfil') {
      const s = await conSesion(); pide(txt(b.d, MAX_D) && Number.isInteger(b.rev));
      await tope('g:' + s.id.slice(0, 32), 600, 36e5);
      if (await db.guardar(s.id, b.d, b.rev, ahora)) return R({ rev: b.rev + 1 });
      const c = await db.cuenta(s.id); if (!c) throw new Alto(401, 'sesion');
      throw new Alto(409, 'rev', { d: c.d, rev: c.rev }); // otro equipo guardó antes: el navegador junta y reintenta
    }
    throw new Alto(404, 'ruta');
  } catch (e) {
    if (e instanceof Alto) return R(Object.assign({ error: e.message }, e.mas), e.st);
    console.error(e && e.message); return R({ error: 'servidor' }, 500);
  }
}
export default {
  fetch: (req, env) => atender(req, d1(env.DB), env),
  scheduled: (ev, env) => d1(env.DB).limpiar(Date.now())
};

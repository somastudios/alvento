// Una API local que contesta como Supabase: PostgREST de verdad y cuentas de mentiras.
// Necesita el binario de PostgREST: POSTGREST=/ruta/postgrest node pruebas/api.mjs base puerto
import http from 'node:http'; import pg from 'pg'; import { spawn } from 'node:child_process'; import { createHmac, randomUUID } from 'node:crypto'; import { writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os';
const [base = 'alvento_nav', puerto = '8090'] = process.argv.slice(2), P = +puerto + 1, SECRETO = 'solo-para-pruebas-locales-0123456789abcdef';
const cfg = `${tmpdir()}/alvento-prest-${puerto}.conf`; writeFileSync(cfg, `db-uri = "postgres://authenticator@/${base}?host=${process.env.PGHOST}&port=${process.env.PGPORT}"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "${SECRETO}"\nserver-port = ${P}\nlog-level = "crit"\n`);
const hijo = spawn(process.env.POSTGREST, [cfg], { stdio: 'inherit' }); process.on('SIGTERM', () => { hijo.kill(); process.exit(); }); process.on('exit', () => hijo.kill());
const db = new pg.Pool({ host: process.env.PGHOST, port: process.env.PGPORT, user: process.env.PGUSER, database: base, max: 4 }), b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url'), llaves = new Map();
const firma = (u, seg) => { const c = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', email: u.email, exp: Math.floor(Date.now() / 1000) + seg })}`; return `${c}.${createHmac('sha256', SECRETO).update(c).digest('base64url')}`; };
const sesion = u => { const r = randomUUID(); llaves.set(r, u); const seg = +process.env.DURA || 3600; return { access_token: firma(u, seg), token_type: 'bearer', expires_in: seg, refresh_token: r, user: { id: u.id, email: u.email } }; };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
http.createServer(async (q, r) => {
  const manda = (c, j) => { r.writeHead(c, { ...CORS, 'content-type': 'application/json' }); r.end(j === undefined ? '' : JSON.stringify(j)); }; if (q.method === 'OPTIONS') return manda(200);
  let t = ''; for await (const x of q) t += x; const u = new URL(q.url, 'http://x');
  try {
    if (u.pathname.startsWith('/auth/v1/')) {
      const f = u.pathname.slice(9), c = t ? JSON.parse(t) : {};
      if (f === 'signup') { if ((c.password || '').length < 6) return manda(422, { error_code: 'weak_password' }); const x = await db.query('insert into auth.users (email, clave) values ($1,$2) on conflict do nothing returning id, email', [c.email, c.password]); if (!x.rows[0]) return manda(422, { error_code: 'user_already_exists' }); return process.env.CONFIRMA ? manda(200, { id: x.rows[0].id, email: c.email }) : manda(200, sesion(x.rows[0])); }
      if (f === 'token' && u.searchParams.get('grant_type') === 'password') { const x = await db.query('select id, email from auth.users where email=$1 and clave=$2', [c.email, c.password]); return x.rows[0] ? manda(200, sesion(x.rows[0])) : manda(400, { error_code: 'invalid_credentials' }); }
      if (f === 'token') { const y = llaves.get(c.refresh_token); llaves.delete(c.refresh_token); return y ? manda(200, sesion(y)) : manda(400, { error_code: 'refresh_token_not_found' }); }
      return manda(f === 'logout' || f === 'recover' ? 200 : 404, {});
    }
    if (!u.pathname.startsWith('/rest/v1/')) return manda(404, {});
    const h = {}; for (const k of ['authorization', 'content-type', 'prefer', 'range', 'accept']) if (q.headers[k]) h[k] = q.headers[k];
    const x = await fetch(`http://127.0.0.1:${P}${u.pathname.slice(8)}${u.search}`, { method: q.method, headers: h, body: ['GET', 'HEAD'].includes(q.method) ? undefined : t }), d = await x.text();
    r.writeHead(x.status, { ...CORS, 'content-type': x.headers.get('content-type') || 'application/json', ...(x.headers.get('content-range') ? { 'content-range': x.headers.get('content-range') } : {}) }); r.end(d);
  } catch (e) { manda(500, { message: String(e) }); }
}).listen(+puerto, () => console.log('api lista'));

// Prueba la base entrando como público, como cuenta cualquiera y como equipo.
// Necesita un Postgres local: PGHOST=/tmp PGPORT=5499 PGUSER=postgres node pruebas/sql.mjs
import pg from 'pg';
import { execFileSync } from 'node:child_process';
import { randomUUID as uuid, createHash } from 'node:crypto';
const DB = 'alvento_prueba';
execFileSync('bash', [new URL('base-local.sh', import.meta.url).pathname, DB], { stdio: 'inherit' });
const pool = new pg.Pool({ host: process.env.PGHOST, port: process.env.PGPORT, user: process.env.PGUSER, database: DB, max: 12 });
let bien = 0, mal = 0;
const ok = (c, t, extra = '') => { c ? bien++ : (mal++, console.log('  FALLA', t, extra)); };
async function como(rol, sub, sql, args = []) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    if (rol) { await c.query(`set local role ${rol}`); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(sub ? { sub } : {})]); }
    const r = await c.query(sql, args); await c.query('commit'); return r.rows;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
const anon = (s, a) => como('anon', null, s, a), raiz = (s, a) => como(null, null, s, a);
const truena = async (p, que, t) => { try { await p; ok(false, t, 'no tronó'); } catch (e) { ok(String(e.message).includes(que), t, e.message); } };
const extrano = uuid(), dali = uuid(), alex = uuid();
await raiz('insert into auth.users (id, email) values ($1, $2), ($3, $4), ($5, $6)', [extrano, 'x@x.mx', dali, 'd@x.mx', alex, 'a@x.mx']);
const otro = (s, a) => como('authenticated', extrano, s, a), equipo = (s, a) => como('authenticated', dali, s, a);
const pedir = (o = {}, quien = anon) => quien('select public.pedir($1,$2,$3,$4,$5,$6,$7) r', [o.llave || uuid(), JSON.stringify(o.lineas || [{ id: 2, cantidad: 1 }]), o.nombre ?? 'Ana', o.tel ?? '3411111111', o.codigo ?? null, '', o.visita ?? null]).then(r => r[0].r);
const idDe = async folio => (await raiz('select id from public.orders where folio = $1', [folio]))[0].id;

// 1. Nadie del público toca tablas ni funciones internas
const tablas = (await raiz("select tablename t from pg_tables where schemaname = 'public'")).map(x => x.t);
ok(tablas.length === 18, 'dieciocho tablas', tablas.length);
for (const t of tablas) {
  await truena(anon(`select * from public.${t}`), 'permission denied', `anon lee ${t}`);
  await truena(anon(`delete from public.${t}`), 'permission denied', `anon borra ${t}`);
  const col = t === 'rachas' ? 'id' : '*';
  ok((await otro(`select ${col} from public.${t}`)).length === 0, `cuenta cualquiera ve ${t}`);
}
ok((await raiz("select count(*)::int n from pg_tables where schemaname='public' and not rowsecurity"))[0].n === 0, 'todas con permisos por fila');
await truena(anon("select privado.clave(5,'abc')"), 'permission denied', 'anon entra a privado');
await truena(anon('select public.confirmar_pedido($1)', [uuid()]), 'permission denied', 'anon confirma');
for (const [f, a] of [['confirmar_pedido($1)', [uuid()]], ['cancelar_pedido($1)', [uuid()]], ['contar_inventario($1,5)', [1]], ['precio_linea($1,1)', [1]], ['invitar_equipo()', []], ['mover_saldo($1,100,\'\')', [1]], ['renovar_racha($1)', [1]], ["resumen('2026-01-01','2026-01-02')", []]])
  await truena(otro(`select public.${f}`, a), 'solo_equipo', `cuenta cualquiera usa ${f}`);
ok((await otro("update public.products set price_cents = 1 returning id")).length === 0, 'cuenta cualquiera cambia precio');
await truena(otro("insert into public.expenses (concept, amount_cents) values ('hola', 5)"), 'row-level security', 'cuenta cualquiera agrega gasto');
await truena(otro('insert into public.team_members (user_id) values ($1)', [extrano]), 'permission denied', 'se agrega solo al equipo');

// 2. Activación de un solo uso
const COD = 'ABCDE12345FGHJK67890';
await raiz('insert into privado.activaciones (hash) values ($1)', [createHash('sha256').update(COD).digest('hex')]);
ok((await otro("select public.activar_equipo('MALO') r"))[0].r === false, 'código malo');
const dos = await Promise.all([dali, alex].map(u => como('authenticated', u, 'select public.activar_equipo($1, $2) r', ['abcde-12345-fghjk-67890', 'Equipo'])));
ok(dos.filter(x => x[0].r).length === 1, 'el código sirve una vez aunque lo usen dos al mismo tiempo');
if (!dos[0][0].r) { await raiz('update public.team_members set user_id = $1', [dali]); }
const inv = (await equipo('select public.invitar_equipo() r'))[0].r;
ok((await como('authenticated', alex, "select public.activar_equipo($1, 'Alex') r", [inv]))[0].r, 'invitación');
await truena(equipo('select secret_hash from public.rachas'), 'permission denied', 'ni el equipo ve llaves');

// 3. Sin precio: se pide, no se confirma hasta ponerlo
let p = await pedir();
ok(p.por_confirmar && p.total === 0 && /^ALV-[A-Z2-9]{5}$/.test(p.folio), 'pedido sin precio', JSON.stringify(p));
let id = await idDe(p.folio);
await truena(equipo('select public.confirmar_pedido($1)', [id]), 'falta_precio', 'confirma sin precio');
const linea = (await raiz('select id from public.order_lines where order_id = $1', [id]))[0].id;
await equipo('select public.precio_linea($1, 50000)', [linea]);
await equipo('select public.confirmar_pedido($1)', [id]);
ok((await raiz('select status, total_cents from public.orders where id = $1', [id]))[0].total_cents === 50000, 'precio puesto en el CRM');
await truena(equipo('select public.precio_linea($1, 1)', [linea]), 'pedido_no_editable', 'cambia precio de un pedido confirmado');

// 4. Precio de la base, doble toque, existencias
await equipo("update public.products set price_cents = 100000 where category = 'hoodie'"); await equipo("update public.products set price_cents = 60000 where category = 'pants'");
await equipo("insert into public.product_costs values ('hoodie-negro', 40000)");
ok(!JSON.stringify((await anon('select public.tienda() r'))[0].r).includes('40000'), 'el costo no sale');
await truena(pedir({ lineas: [{ id: 2, cantidad: 1, precio: 1 }, { id: 999, cantidad: 1 }] }), 'prenda_no_disponible', 'prenda inventada');
ok((await pedir({ lineas: [{ id: 2, cantidad: 1, unit: 1, precio: 1 }], tel: '3412222222' })).total === 100000, 'ignora el precio del navegador');
for (const l of [[], [{ id: 2, cantidad: 0 }], [{ id: 2, cantidad: -3 }], [{ id: '2;drop', cantidad: 1 }], [{ id: 2, cantidad: 6 }, { id: 2, cantidad: 6 }], [null], [5]]) await truena(pedir({ lineas: l }), 'carrito', `carrito raro ${JSON.stringify(l)}`);
const llave = uuid(), doble = await Promise.all([1, 2, 3, 4].map(() => pedir({ llave, tel: '3413333333' })));
ok(new Set(doble.map(x => x.folio)).size === 1, 'cuatro toques, un folio');
await truena(pedir({ tel: '123' }), 'telefono_invalido', 'teléfono corto'); await truena(pedir({ nombre: '  ' }), 'falta_nombre', 'sin nombre');
ok((await pedir({ tel: '+52 1 341 444 4444', nombre: '<b>Luis</b>\n' })).folio && (await raiz("select name from public.orders where phone = '3414444444'"))[0].name === 'b Luis /b', 'limpia nombre y teléfono');
await equipo('select public.contar_inventario(3, 1)');
await truena(pedir({ lineas: [{ id: 3, cantidad: 2 }], tel: '3415555555' }), 'sin_existencia', 'pide más de lo que hay');
const a = await pedir({ lineas: [{ id: 3, cantidad: 1 }], tel: '3415555551' }), b = await pedir({ lineas: [{ id: 3, cantidad: 1 }], tel: '3415555552' });
const ult = await Promise.allSettled([a, b].map(async x => equipo('select public.confirmar_pedido($1)', [await idDe(x.folio)])));
ok(ult.filter(x => x.status === 'fulfilled').length === 1, 'la última pieza se vende una vez');
ok((await raiz('select stock from public.variants where id = 3'))[0].stock === 0, 'queda en cero');
const gano = await idDe([a, b][ult.findIndex(x => x.status === 'fulfilled')].folio);
await equipo('select public.cancelar_pedido($1)', [gano]); await equipo('select public.cancelar_pedido($1)', [gano]);
ok((await raiz('select stock from public.variants where id = 3'))[0].stock === 1, 'cancelar regresa la pieza una sola vez');
await truena(equipo('update public.variants set stock = 99 where id = 3'), 'permission denied', 'existencia sin movimiento');
for (let i = 0; i < 6; i++) await pedir({ tel: '3416666666' });
await truena(pedir({ tel: '3416666666' }), 'demasiados_pedidos', 'abuso por teléfono');

// 5. Códigos
await equipo("insert into public.promo_codes (code, kind, value, active, max_uses) values ('ULTIMO', 'porcentaje', 15, true, 1), ('HOODIE', 'fijo', 999999, true, null)");
await equipo("update public.promo_codes set category = 'pants' where code = 'HOODIE'");
await equipo("insert into public.promo_codes (code, kind, value, active, ends_at) values ('VIEJO', 'fijo', 100, true, now() - interval '1 day')");
const cot = async (l, c) => (await anon('select public.cotizar($1, $2) r', [JSON.stringify(l), c]))[0].r;
ok((await cot([{ id: 2, cantidad: 1 }], 'ultimo')).total === 85000, '15 por ciento');
ok((await cot([{ id: 2, cantidad: 1 }, { id: 9, cantidad: 1 }], 'HOODIE')).descuento === 60000, 'fijo no pasa de lo que aplica');
ok((await cot([{ id: 2, cantidad: 1 }], 'HOODIE')).problema === 'codigo_no_aplica', 'no aplica');
ok((await cot([{ id: 2, cantidad: 1 }], 'VIEJO')).problema === 'codigo_vencido', 'vencido');
ok((await cot([{ id: 2, cantidad: 1 }], 'VIENTO15')).problema === 'codigo_no_existe', 'VIENTO15 apagado');
const carrera = await Promise.allSettled(['3417000001', '3417000002', '3417000003'].map(tel => pedir({ codigo: 'ULTIMO', tel })));
ok(carrera.filter(x => x.status === 'fulfilled').length === 1, 'el último uso del código es de uno', carrera.map(x => x.reason?.message || 'ok').join());

// 6. Racha
const alta = async (n, t) => (await anon('select public.racha_alta($1, $2) r', [n, t]))[0].r;
const r1 = await alta('Beto', '3418000001'), r2 = await alta('Caro', '3418000002');
await truena(alta('Beto', '3418000001'), 'racha_existe', 'un teléfono, una racha');
ok((await anon("select public.racha_ver($1, 'mala') r", [r1.codigo]))[0].r === null, 'llave mala no ve');
const ver = async r => (await anon('select public.racha_ver($1, $2) r', [r.codigo, r.llave]))[0].r;
const v1 = uuid(), lleg = async (r, v) => (await anon('select public.racha_llegada($1, $2) r', [r.codigo, v]))[0].r;
ok(await lleg(r1, v1) === 'Beto' && await lleg(r2, v1) === 'Beto', 'gana el primer enlace');
const compra = async (tel, visita) => { const x = await pedir({ tel, visita }); const i = await idDe(x.folio); return i; };
const conf = i => equipo('select public.confirmar_pedido($1)', [i]);
let c1 = await compra('3419000001', v1);
ok((await ver(r1)).cintas === 0 && (await ver(r1)).en_camino === 1, 'sin confirmar no hay cinta');
await conf(c1); await conf(c1);
ok((await ver(r1)).cintas === 1 && (await ver(r1)).saldo === 0, 'una cinta; premio apagado no abona');
await conf(await compra('3419000001', v1)); ok((await ver(r1)).cintas === 1, 'misma persona no amarra dos');
await conf(await compra('3418000001', v1)); ok((await ver(r1)).cintas === 1, 'nadie se recomienda solo');
await equipo('update public.settings set racha_on = true, racha_reward_cents = 5000, racha_max_rewards = 1');
c1 = await compra('3419000002', v1); await conf(c1); ok((await ver(r1)).saldo === 5000, 'abono');
await conf(await compra('3419000003', v1)); ok((await ver(r1)).saldo === 5000 && (await ver(r1)).cintas === 3, 'tope de premios');
await equipo('select public.cancelar_pedido($1)', [c1]); ok((await ver(r1)).saldo === 0 && (await ver(r1)).cintas === 2, 'cancelar carga y suelta la cinta');
await truena(equipo('select public.mover_saldo((select id from public.rachas where code = $1), -1, \'\')', [r1.codigo]), 'saldo_insuficiente', 'saldo negativo');
await raiz("update public.racha_visits set expires_at = now() - interval '1 minute' where visitor = $1", [v1]);
ok(await lleg(r2, v1) === 'Caro', 'a los 30 días se libera');
await truena(equipo('update public.racha_ledger set amount_cents = 1'), 'permission denied', 'no se editan saldos');

// 7. Drop cerrado, avisos, correo, outfit, venta directa y resumen
await equipo("insert into public.outfits (id, name, top_id, bottom_id) values ('noche', 'Noche', 'hoodie-negro', 'pants-negro')");
ok((await anon("select public.outfit('noche') r"))[0].r.arriba === 'hoodie-negro', 'outfit público');
await anon("select public.registrar_correo('  Hola@Correo.MX ')"); await anon("select public.registrar_correo('hola@correo.mx')");
ok((await equipo('select * from public.subscribers')).length === 1, 'correo una vez');
await truena(anon("select public.registrar_correo('nada')"), 'correo_invalido', 'correo malo');
await anon("select public.avisame('3411111111', 2)"); await anon("select public.avisame('3411111111', 2)"); await anon("select public.avisame('3411111111')");
ok((await equipo('select * from public.alerts')).length === 2, 'avisos sin repetir');
const vk = uuid(), vd = () => equipo("select public.venta_directa($1, $2, 'Mercado', null) r", [vk, JSON.stringify([{ id: 1, cantidad: 2, precio: 90000 }])]);
ok((await vd())[0].r === (await vd())[0].r, 'venta directa sin duplicar');
await equipo("insert into public.expenses (concept, amount_cents) values ('Bolsas', 12000)");
const hoy = (await raiz("select (now() at time zone 'America/Mexico_City')::date::text d"))[0].d;
const res = (await equipo('select public.resumen($1::date - 2, $1) r', [hoy]))[0].r;
const real = Number((await raiz("select sum(total_cents) s from public.orders where status = 'confirmado'"))[0].s);
ok(Number(res.venta) === real && res.gasto === 12000 && res.dias.length === 3 && res.sin_costo, 'resumen cuadra', JSON.stringify(res));
await equipo("update public.drops set status = 'cerrado'"); await truena(pedir({ tel: '3411231234' }), 'drop_cerrado', 'drop cerrado');
await equipo("update public.drops set status = 'oculto'"); ok((await anon('select public.tienda() r'))[0].r.prendas.length === 0, 'drop oculto no sale');

console.log(`${bien} bien, ${mal} mal`);
await pool.end(); process.exit(mal ? 1 : 0);

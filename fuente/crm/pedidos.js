// Hoy, pedidos y venta directa.
import { h, icono, uuid, tel10 } from '../comun/dom.js';
import { lee, fn } from './api.js';
import { aviso, boton, campo, centavos, cifra, dia, dinero, elige, enPesos, hace, hoja, masDias, mini, pestanas, pregunta, solo, tel, vacio, whats, csv } from './ui.js';
export const ESTADO = { pendiente: 'Por confirmar', confirmado: 'Por entregar', entregado: 'Entregado', cancelado: 'Cancelado' };
const traePedidos = (o = {}) => lee('orders', { sel: '*,order_lines(*)', ord: 'created_at.desc', lim: 400, ...o });
const total = o => o.pending_price ? 'Falta precio' : dinero(o.total_cents);
const fila = (o, abre) => h('li', {}, h('button.fila-pedido', { type: 'button', onclick: () => abre(o) }, h('span.minis', {}, o.order_lines.slice(0, 2).map(l => l.product_id && mini(l.product_id))), h('span.quien', {}, h('strong', {}, o.name), h('small', {}, o.order_lines.map(l => `${l.qty > 1 ? `${l.qty} ` : ''}${l.category === 'pants' ? 'pants' : 'hoodie'} ${l.color.toLowerCase()} ${l.size}`).join(', '))), h('span.cuanto', {}, h('strong', { className: o.pending_price ? 'ojo' : '' }, total(o)), h('small', {}, hace(o.created_at)))));

function detalle(o, alCambiar) {
  const p = hoja(o.folio, [], { alCerrar: alCambiar });
  const recarga = async () => { [o] = await traePedidos({ id: o.id }); pinta(); };
  const hace1 = (f, dicho) => async () => { await fn(f, { p_id: o.id }); aviso(dicho); await recarga(); };
  function pinta() {
    const pend = o.status === 'pendiente';
    p.pinta([h('div.cabeza', {}, h(`span.estado.${o.status}`, {}, ESTADO[o.status]), h('small', {}, `${o.channel === 'directa' ? 'Venta directa' : 'Desde la página'}, ${hace(o.created_at)}`)),
      h('div', {}, h('h3', {}, o.name), o.phone && h('p.tenue', {}, tel(o.phone))), o.note && h('blockquote', {}, o.note),
      h('ul.lineas', {}, o.order_lines.map(l => h('li', {}, l.product_id ? mini(l.product_id) : h('i'), h('span', {}, h('strong', {}, `${l.qty} × ${l.name}`), h('small', {}, `${l.color}, talla ${l.size}`)), pend ? h('label.precio-linea', {}, h('span.solo-voz', {}, `Precio de ${l.name} ${l.color}`), '$', solo(h('input', { inputMode: 'decimal', value: enPesos(l.unit_cents), placeholder: 'Precio' }), async v => { await fn('precio_linea', { p_linea: l.id, p_centavos: v }); await recarga(); }, { lee: c => centavos(c.value) })) : h('b', {}, dinero(l.unit_cents))))),
      h('dl.cuentas', {}, o.discount_cents > 0 && [h('dt', {}, `Descuento ${o.code || ''}`), h('dd', {}, `− ${dinero(o.discount_cents)}`)], h('dt', {}, 'Total'), h('dd.grande', {}, total(o))), o.racha_id && h('p.tenue', {}, 'Llegó con el enlace de alguien, se le contará al confirmar si es su primera compra.'),
      h('div.botones', {}, pend && boton('Confirmar pedido', hace1('confirmar_pedido', 'Pedido confirmado, el inventario ya se descontó.'), { clase: 'lleno' }), o.status === 'confirmado' && boton('Marcar entregado', hace1('entregar_pedido', 'Pedido entregado.'), { clase: 'lleno' }),
        o.phone && h('a.boton', { href: whats(o.phone, `Hola ${o.name}, te escribimos de Alvento por tu pedido ${o.folio}. `), target: '_blank', rel: 'noopener' }, icono('mandar', 18), 'WhatsApp'),
        o.status !== 'cancelado' && boton('Cancelar', async () => { if (await pregunta('Cancelar pedido', pend ? 'El pedido quedará cancelado.' : 'Las piezas regresarán al inventario y, si llegó con un enlace, dejará de contar.', 'Cancelar pedido')) { await fn('cancelar_pedido', { p_id: o.id }); aviso('Pedido cancelado.'); await recarga(); } }, { clase: 'rojo' }))]);
  }
  pinta();
}

export async function ventaDirecta(alCambiar) {
  const [ps, vs] = await Promise.all([lee('products', { ord: 'sort' }), lee('variants', { ord: 'id' })]), llave = uuid(), lineas = [];
  const ops = ps.flatMap(p => vs.filter(v => v.product_id === p.id).map(v => [String(v.id), `${p.name} ${p.color.toLowerCase()}, ${v.size}${v.stock === null ? '' : ` (hay ${v.stock})`}`])), de = id => ps.find(p => p.id === vs.find(v => v.id === +id).product_id);
  const nombre = h('input', { maxLength: 60, autocomplete: 'off' }), t = h('input', { type: 'tel', inputMode: 'tel', maxLength: 18 }), lista = h('div.lineas-nuevas'), suma = h('dd.grande');
  const cuenta = () => { suma.textContent = dinero(lineas.reduce((a, l) => a + (centavos(l.precio.value) || 0) * (+l.n.value || 0), 0)); };
  const agrega = () => { const l = { v: elige(ops, ops[0]?.[0], { ariaLabel: 'Prenda y talla' }), n: h('input', { type: 'number', min: 1, max: 10, value: 1, ariaLabel: 'Cantidad' }), precio: h('input', { inputMode: 'decimal', placeholder: 'Precio', ariaLabel: 'Precio por pieza' }) }; const pon = () => { l.precio.value = enPesos(de(l.v.value).price_cents); cuenta(); }; l.v.addEventListener('change', pon); l.n.addEventListener('input', cuenta); l.precio.addEventListener('input', cuenta); const e = h('div.linea-nueva', {}, l.v, l.n, l.precio, h('button.redondo', { type: 'button', ariaLabel: 'Quitar prenda', onclick: () => { lineas.splice(lineas.indexOf(l), 1); e.remove(); cuenta(); } }, icono('cerrar', 18))); lineas.push(l); lista.append(e); pon(); }; agrega();
  const p = hoja('Venta directa', [h('p.tenue', {}, 'Se guarda como confirmada y descuenta el inventario.'), lista, boton('Otra prenda', agrega, { clase: 'chico', ic: 'mas' }), h('div.dos', {}, campo('Nombre', nombre, 'Opcional'), campo('WhatsApp', t, 'Opcional')), h('dl.cuentas', {}, h('dt', {}, 'Total'), suma),
    boton('Guardar venta', async () => { const ls = lineas.map(l => ({ id: +l.v.value, cantidad: +l.n.value, precio: centavos(l.precio.value) })); if (!ls.length) return aviso('Agrega al menos una prenda.', true); if (ls.some(l => l.precio === null || Number.isNaN(l.precio) || l.precio < 0 || !(l.cantidad >= 1 && l.cantidad <= 10 && Number.isInteger(l.cantidad)))) return aviso('Revisa cantidades y precios.', true); if (t.value.trim() && !tel10(t.value)) return aviso('El WhatsApp lleva 10 dígitos.', true); const f = await fn('venta_directa', { p_llave: llave, p_lineas: ls, p_nombre: nombre.value, p_telefono: t.value || null }); p.cierra(); aviso(`Venta ${f} guardada.`); }, { clase: 'lleno' })], { alCerrar: alCambiar });
}

export async function pedidos(z, { ir, resto }) {
  const todos = await traePedidos(); let ver = ESTADO[resto] ? resto : 'pendiente', q = ''; const lista = h('div'), abre = o => detalle(o, () => ir());
  const zona = h('div');
  const pinta = () => { const n = k => todos.filter(o => o.status === k).length, t = q.trim().toLowerCase(), r = todos.filter(o => t ? `${o.name} ${o.folio} ${o.phone || ''}`.toLowerCase().includes(t) : o.status === ver);
    zona.replaceChildren(pestanas(Object.entries(ESTADO).map(([k, x]) => [k, x, ['pendiente', 'confirmado'].includes(k) ? n(k) : 0]), t ? '' : ver, k => { ver = k; q = busca.value = ''; pinta(); }, 'Estado')); lista.replaceChildren(r.length ? h('ul.lista', {}, r.map(o => fila(o, abre))) : vacio(t ? 'No hay pedidos con ese nombre, folio o teléfono.' : { pendiente: 'No hay pedidos por confirmar, los nuevos aparecerán aquí.', confirmado: 'No hay entregas pendientes.', entregado: 'Todavía no has entregado pedidos.', cancelado: 'No hay pedidos cancelados.' }[ver])); };
  const busca = h('input', { type: 'search', placeholder: 'Nombre, folio o teléfono', ariaLabel: 'Buscar pedido', oninput: () => { q = busca.value; pinta(); } });
  z.append(h('div.barra-vista', {}, busca, boton('Venta directa', () => ventaDirecta(ir), { ic: 'mas' }), boton('Descargar', () => csv(`pedidos-${dia()}.csv`, [['Folio', 'Fecha', 'Estado', 'Nombre', 'WhatsApp', 'Prendas', 'Descuento', 'Total'], ...todos.map(o => [o.folio, o.created_at, ESTADO[o.status], o.name, o.phone, o.order_lines.map(l => `${l.qty} ${l.name} ${l.color} ${l.size}`).join(' / '), o.discount_cents / 100, o.pending_price ? '' : o.total_cents / 100])]), { ic: 'bajar' })), zona, lista); pinta();
}

export async function hoy(z, { ir, a }) {
  const H = dia(), [os, ps, vs, av, aj, cod, r, dr] = await Promise.all([traePedidos({ lim: 60 }), lee('products', { ord: 'sort' }), lee('variants', { ord: 'id' }), lee('alerts', { sent_at: null }), lee('settings'), lee('promo_codes'), fn('resumen', { p_desde: masDias(H, -6), p_hasta: H }), lee('drops')]);
  const pend = os.filter(o => o.status === 'pendiente'), ent = os.filter(o => o.status === 'confirmado'), s = aj[0] || {}, hd = r.dias.at(-1), pub = ps.filter(p => p.status === 'publicada');
  const pocas = vs.filter(v => v.stock !== null && v.stock <= 2 && pub.some(p => p.id === v.product_id));
  const gente = new Set(av.map(x => x.phone)).size, ult = dr.filter(d => d.status !== 'oculto').sort((x, y) => x.id - y.id).at(-1);
  const falta = [[ult?.status === 'proximo' && !ult.opens_at, `Poner la fecha del ${ult?.name}`, 'drops'], [pub.some(p => p.price_cents === null), 'Poner precio a las prendas', 'prendas'], [vs.some(v => v.stock === null && pub.some(p => p.id === v.product_id)), 'Contar las existencias por talla', 'prendas'], [!s.shipping_note, 'Escribir cómo son los envíos', 'ajustes'], [!s.returns_note, 'Escribir cómo son los cambios', 'ajustes'], [cod.some(c => c.code === 'VIENTO15' && !c.active), 'Decidir las condiciones de VIENTO15', 'codigos'], [!s.racha_on, 'Decidir qué gana quien comparte su enlace', 'ajustes']].filter(x => x[0]);
  const abre = o => detalle(o, () => ir());
  z.append(h('p.lectura', {}, pend.length ? `${pend.length === 1 ? 'Hay un pedido' : `Hay ${pend.length} pedidos`} por confirmar, ${pend.length === 1 ? 'llegó' : 'el más viejo llegó'} ${hace(pend.at(-1).created_at)}.` : ent.length ? `No hay pedidos nuevos, faltan ${ent.length} por entregar.` : 'No hay pedidos por atender, el día está tranquilo.'),
    h('div.cifras', {}, cifra('Venta de hoy', dinero(hd?.venta || 0)), cifra('Últimos 7 días', dinero(r.venta), `${r.pedidos} ${+r.pedidos === 1 ? 'pedido' : 'pedidos'}, ${r.piezas} ${+r.piezas === 1 ? 'pieza' : 'piezas'}`), cifra('Esperan aviso', String(gente), gente ? h('a', { href: a('drops') }, 'Ver la lista') : 'Nadie por ahora')),
    h('div.columnas', {}, h('section.tarjeta', {}, h('h2', {}, 'Por atender'), pend.length || ent.length ? h('ul.lista', {}, [...pend].reverse().concat([...ent].reverse()).slice(0, 7).map(o => fila(o, abre))) : vacio('Los pedidos de la página aparecerán aquí.'), h('div.botones', {}, boton('Venta directa', () => ventaDirecta(ir), { clase: 'chico', ic: 'mas' }), h('a.boton.chico', { href: a('pedidos') }, 'Ver todos'))),
      h('div.pila', {}, falta.length ? h('section.tarjeta', {}, h('h2', {}, 'Falta decidir'), h('ul.falta', {}, falta.map(([, t, v]) => h('li', {}, h('a', { href: a(v) }, t, icono('der', 18)))))) : null, h('section.tarjeta', {}, h('h2', {}, 'Tallas por acabarse'), pocas.length ? h('ul.pocas', {}, pocas.map(v => { const p = ps.find(x => x.id === v.product_id); return h('li', {}, mini(p.id), h('span', {}, `${p.category === 'pants' ? 'Pants' : 'Hoodie'} ${p.color.toLowerCase()}, ${v.size}`), h('b', { className: v.stock ? '' : 'ojo' }, v.stock ? `${v.stock}` : 'Agotada')); })) : h('p.tenue', {}, vs.every(v => v.stock === null) ? 'Cuenta tus existencias y aquí verás qué se acaba.' : 'Ninguna talla baja de 3 piezas.')))));
}

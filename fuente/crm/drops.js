// El drop y la gente que lo espera: cuántos quieren cada talla y a quién ya se le puede escribir.
import { h, icono } from '../comun/dom.js';
import { lee, agrega, cambia } from './api.js';
import { aviso, boton, campo, copia, csv, dia, elige, hace, mini, solo, tel, vacio, whats } from './ui.js';
const TALLAS = ['S', 'M', 'L', 'XL'], ESTADOS = [['proximo', 'Próximo, la gente deja su talla'], ['abierto', 'Abierto, se puede pedir'], ['cerrado', 'Cerrado, solo para ver'], ['oculto', 'Oculto']];
const sitio = () => new URL('../', location.href.split(/[?#]/)[0]).href, nombre = p => `${p.category === 'pants' ? 'pants' : 'hoodie'} ${p.color.toLowerCase()}`, mayus = t => t[0].toUpperCase() + t.slice(1), junta = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
const aLocal = iso => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }, deLocal = v => v ? new Date(v).toISOString() : null;
const personas = n => n === 1 ? 'una persona' : `${n} personas`;

/** Junta los avisos por persona y separa a quién ya se le puede escribir: su drop está abierto y su talla no está agotada. */
export function espera({ ds, av, vs, ps }) {
  const visible = ds.filter(d => d.status !== 'oculto').sort((a, b) => a.id - b.id).at(-1), V = new Map(vs.map(v => [v.id, v])), P = new Map(ps.map(p => [p.id, p])), D = new Map(ds.map(d => [d.id, d])), G = new Map(), tabla = new Map();
  for (const x of av) {
    if (x.sent_at) continue; const v = V.get(x.variant_id), p = v && P.get(v.product_id), d = p ? D.get(p.drop_id) : visible;
    const ya = d?.status === 'abierto' && (p ? p.status === 'publicada' && v.stock !== 0 : !d.updated_at || x.created_at < d.updated_at);
    if (!G.has(x.phone)) G.set(x.phone, { tel: x.phone, ids: [], ya: [], falta: [], desde: x.created_at, general: false }); const g = G.get(x.phone); g.ids.push(x.id); if (x.created_at < g.desde) g.desde = x.created_at;
    if (p) { (ya ? g.ya : g.falta).push([p, v]); const k = `${p.id} ${v.size}`; tabla.set(k, (tabla.get(k) || 0) + 1); } else if (ya) g.general = true;
  }
  const orden = l => l.sort((x, y) => x[1].id - y[1].id); // como en el catálogo: primero el hoodie
  const gente = [...G.values()].map(g => ({ ...g, ya: orden(g.ya), falta: orden(g.falta), lista: g.ya.length > 0 || g.general })).sort((a, b) => b.lista - a.lista || (a.desde < b.desde ? -1 : 1));
  return { visible, gente, tabla, listos: gente.filter(g => g.lista).length };
}
/** El mensaje de una persona, según lo que pidió y lo que ya hay. */
export function mensaje(g, d) {
  const hola = 'Hola, te escribimos de Alvento.', uno = ([p, v]) => `${nombre(p)} en ${v.size}`;
  if (g.ya.length === 1) return `${hola} Ya puedes pedir ${uno(g.ya[0])}: ${sitio()}tienda/${g.ya[0][0].id}/?t=${g.ya[0][1].size}`;
  if (g.ya.length) return `${hola} Ya puedes pedir ${junta(g.ya.map(uno))}: ${sitio()}#drop`;
  return g.general ? `${hola} El ${d.name} ya está abierto: ${sitio()}#drop` : hola;
}

export async function drops(z, { ir, a }) {
  const [ds, av, vs, ps, su] = await Promise.all([lee('drops', { ord: 'id' }), lee('alerts', { ord: 'created_at.desc', lim: 1000, sent_at: null }), lee('variants', { ord: 'id' }), lee('products', { ord: 'sort' }), lee('subscribers', { ord: 'created_at.desc', lim: 5000 })]);
  const lista = h('div.pila'), hechos = new Map(), lugar = new Map(); // cada quien se queda en su renglón mientras avisas
  /* Quién espera */
  const renglon = (g, d) => {
    const pide = [...g.ya, ...g.falta].map(([p, v]) => `${nombre(p)} ${v.size}`), li = h('li'), marca = async cuando => { await Promise.all(g.ids.map(id => cambia('alerts', 'id', id, { sent_at: cuando }))); for (const x of av) if (g.ids.includes(x.id)) x.sent_at = cuando; if (cuando) hechos.set(g.tel, g); else hechos.delete(g.tel); pinta(); };
    const guarda = cuando => marca(cuando).then(() => aviso(cuando ? 'Quedó como avisado.' : 'Volvió a la lista.'), () => aviso('No se pudo guardar.', true)), hecho = hechos.has(g.tel), quien = h('span', {}, h('strong', {}, tel(g.tel)), h('small', {}, hecho ? 'Ya le avisaste' : `${pide.length ? mayus(junta(pide)) : 'El drop en general'}, ${hace(g.desde)}`));
    li.append(quien, ...(hecho ? [h('button.liga', { type: 'button', onclick: () => guarda(null) }, 'Deshacer')] : [
      h('a.redondo', { className: `redondo${g.lista ? ' lleno' : ''}`, href: whats(g.tel, mensaje(g, d)), target: '_blank', rel: 'noopener', ariaLabel: `Escribir a ${tel(g.tel)}`, onclick: () => { if (g.lista) guarda(new Date().toISOString()); } }, icono('mandar', 18)), // al escribirle queda como avisado
      h('button.redondo', { type: 'button', ariaLabel: `Marcar a ${tel(g.tel)} como avisado`, onclick: () => guarda(new Date().toISOString()) }, icono('palomita', 18))]));
    return li;
  };
  function pinta() {
    const { visible: d, gente, tabla, listos } = espera({ ds, av, vs, ps }), tope = Math.max(1, ...tabla.values()), filas = ps.filter(p => p.status === 'publicada' || TALLAS.some(t => tabla.has(`${p.id} ${t}`))), top = [...tabla].sort((x, y) => y[1] - x[1])[0], T = n => n === 1 ? 'espera' : 'esperan';
    const que = top && (([i, t]) => `${nombre(ps.find(p => p.id === i))} en ${t}`)(top[0].split(' ')), dice = !gente.length ? '' : listos ? `Ya puedes escribirle a ${personas(listos)}, al tocar la flecha se abre el mensaje.` : d?.status === 'proximo' ? `${mayus(personas(gente.length))} ${T(gente.length)} que abra el ${d.name}${que ? `, lo más pedido es ${que}` : ''}.` : `${mayus(personas(gente.length))} ${T(gente.length)} un aviso, todavía no toca escribirles.`;
    const todos = [...gente, ...[...hechos.values()].filter(g => !gente.some(x => x.tel === g.tel))]; for (const g of todos) if (!lugar.has(g.tel)) lugar.set(g.tel, lugar.size); todos.sort((x, y) => lugar.get(x.tel) - lugar.get(y.tel));
    lista.replaceChildren(h('section.tarjeta', {}, h('h2', {}, 'Lista de espera'), gente.length || hechos.size ? [dice && h('p.voz', {}, dice),
      tabla.size ? h('table.espera', {}, h('caption.solo-voz', {}, 'Cuánta gente espera cada talla'), h('thead', {}, h('tr', {}, h('td'), TALLAS.map(t => h('th', { scope: 'col' }, t)), h('th', { scope: 'col' }, 'Total'))), h('tbody', {}, filas.map(p => { const n = TALLAS.map(t => tabla.get(`${p.id} ${t}`) || 0); return h('tr', {}, h('th', { scope: 'row' }, mini(p.id), h('span', {}, mayus(nombre(p)))), n.map(x => h('td', {}, h('b', { style: `--k:${x / tope}`, className: x ? '' : 'nada' }, String(x)))), h('td.total', {}, String(n.reduce((s, x) => s + x, 0)))); }))) : null,
      h('ul.renglones', {}, todos.slice(0, 60).map(g => renglon(g, d))), todos.length > 60 ? h('small', {}, `Hay ${todos.length - 60} más, aparecerán conforme avises.`) : null, av.length === 1000 ? h('small', {}, 'Solo se cuentan los 1,000 avisos más recientes.') : null,
      h('div.botones', {}, boton('Descargar lista', () => csv(`lista-de-espera-${dia()}.csv`, [['WhatsApp', 'Prenda', 'Talla', 'Desde'], ...gente.flatMap(g => { const l = [...g.ya, ...g.falta]; return l.length ? l.map(([p, v]) => [g.tel, mayus(nombre(p)), v.size, g.desde]) : [[g.tel, 'El drop en general', '', g.desde]]; })]), { clase: 'chico', ic: 'bajar' }))]
      : vacio('Nadie espera un aviso, aparecerán cuando alguien deje su talla en la tienda.')));
  }
  /* El drop */
  const ficha = d => {
    const suyas = ps.filter(p => p.drop_id === d.id && p.status === 'publicada'), ids = suyas.map(p => p.id), falta = [suyas.some(p => p.price_cents === null) && 'precio', vs.some(v => ids.includes(v.product_id) && v.stock === null) && 'existencias'].filter(Boolean);
    return h('section.tarjeta', {}, h('h2', {}, d.name), campo('Estado', solo(elige(ESTADOS, d.status), async v => { Object.assign(d, await cambia('drops', 'id', d.id, { status: v })); lugar.clear(); pinta(); }, { listo: 'La tienda ya lo muestra.' }), 'Cambia toda la página: lo que dice, los botones y cómo se pide'),
      falta.length && d.status !== 'cerrado' ? h('p.falta-algo', {}, `${falta.includes('existencias') ? 'Faltan' : 'Falta'} ${junta(falta)} en alguna prenda. `, h('a', { href: a('prendas') }, 'Completar')) : null,
      campo('Fecha de apertura', solo(h('input', { type: 'datetime-local', value: aLocal(d.opens_at) }), async v => { Object.assign(d, await cambia('drops', 'id', d.id, { opens_at: deLocal(v) })); }), 'La tienda contará lo que falta. El drop se abre hasta que cambies su estado'),
      campo('Nombre', solo(h('input', { maxLength: 60, value: d.name }), async v => { Object.assign(d, await cambia('drops', 'id', d.id, { name: v.trim() })); pinta(); })), campo('Nota en la tienda', solo(h('input', { maxLength: 240, value: d.note }), v => cambia('drops', 'id', d.id, { note: v.trim() })), 'Si la escribes, sale en la portada en lugar del estado'),
      h('div.botones', {}, ESTADOS.slice(0, 3).map(([k, n]) => h('a.boton.chico', { href: `../?ver=${k}`, target: '_blank', rel: 'noopener' }, `Ver ${n.split(',')[0].toLowerCase()}`))));
  };
  z.append(h('div.columnas', {}, h('div.pila', {}, [...ds].reverse().map(ficha), boton('Nuevo drop', async () => { const id = Math.max(0, ...ds.map(d => d.id)) + 1; await agrega('drops', { id, name: `Drop ${String(id).padStart(3, '0')}`, status: 'oculto' }); aviso('Drop creado, está oculto hasta que cambies su estado.'); ir(); }, { ic: 'mas' })),
    h('div.pila', {}, lista, h('section.tarjeta', {}, h('h2', {}, `Correos (${su.length})`), su.length ? [h('ul.renglones', {}, su.slice(0, 8).map(x => h('li', {}, h('span', {}, x.email), h('small', {}, hace(x.created_at))))), h('div.botones', {}, boton('Copiar todos', () => copia(su.map(x => x.email).join(', '), 'Correos copiados.'), { clase: 'chico' }), boton('Descargar', () => csv(`correos-${dia()}.csv`, [['Correo', 'Fecha'], ...su.map(x => [x.email, x.created_at])]), { clase: 'chico', ic: 'bajar' }))] : vacio('Todavía nadie deja su correo.')))));
  pinta();
}

// Lo que se repite en el drop, el fit y la página de cada prenda: colores, tallas y el botón que toca.
import { $$, h, icono } from '../comun/dom.js';
import { PRENDAS, ajustes } from './datos.js';
import { agrega } from './bolsa.js';
import { avisame, enLista } from './avisos.js';
const RAIZ = document.documentElement.dataset.raiz;
export const TALLAS = ['S', 'M', 'L', 'XL'];
/** "hoodie gris jaspe", para usarlo a media frase. */
export const minus = p => `${p.corto} ${p.color}`.toLowerCase();
export const fotoDe = (n, alt = '', sizes = '100vw') => h('picture', {}, h('source', { type: 'image/avif', srcset: `${RAIZ}img/fotos/${n}-768.avif 768w`, sizes }), h('img', { src: `${RAIZ}img/fotos/${n}-768.webp`, alt, loading: 'lazy', decoding: 'async' }));
export const tonos = (tipo, id, alPoner) => h('div.tonos', { role: 'group', ariaLabel: `Color del ${tipo}` }, PRENDAS.filter(x => x.tipo === tipo && x.publicada).map(x => h('button', { type: 'button', data: { tono: x.id }, ariaPressed: String(x.id === id), onclick: () => alPoner(x.id) }, h('i', { style: `background:${x.tono}` }), x.color)));
/** Mientras el drop no abre no se dice nada de existencias: la talla sirve para saber de cuál avisarte. */
export function tallas(p, { alElegir, elegida }) {
  if (p.estado === 'cerrado' || !p.publicada) return null; // ya no se puede pedir: escoger talla no serviría de nada
  return h('div.tallas', { role: 'group', ariaLabel: `Talla de ${p.nombre} ${p.color}` }, p.tallas.map(t => { const no = p.abierta && t.hay === false; return h('button', { type: 'button', className: no ? 'agotada' : '', ariaPressed: String(elegida === t.talla), ariaLabel: no ? `${t.talla}, agotada` : p.abierta && t.pocas ? `${t.talla}, quedan pocas` : t.talla, onclick: () => alElegir(t.talla) }, t.talla); }));
}
/** Lo que se puede hacer con una prenda depende del drop y de tu talla: siempre es un solo botón, con una nota si hace falta. */
export function accion(p, { talla, pide, origen, angulo }) {
  const v = p.tallas.find(t => t.talla === talla), no = p.abierta && v?.hay === false, ya = (no || p.estado === 'proximo') && enLista(v?.id);
  const b = (t, f) => h(`button.boton.compra${ya ? '' : '.lleno'}`, { type: 'button', onclick: f }, ya && icono('palomita', 18), t);
  if (!p.publicada) return [b('Avísame del siguiente', () => avisame()), 'Esta prenda no está a la venta por ahora.'];
  if (p.estado === 'proximo') return [b(ya ? 'Estás en la lista' : 'Avísame cuando abra', () => avisame({ ids: [p.id], talla })), ya ? `Te escribiremos cuando abra, pediste la ${talla}.` : ''];
  if (!p.abierta) return [b('Avísame del siguiente', () => avisame()), ''];
  if (no) return [b(ya ? 'Estás en la lista' : 'Avísame cuando vuelva', () => avisame({ ids: [p.id], talla, agotada: true })), `La ${talla} está agotada.`];
  if (!talla) return [b('Elige tu talla', pide), ''];
  return [b('Agregar a la bolsa', () => agrega(p.id, talla, 1, { origen, angulo: angulo?.() })), v?.pocas ? `Quedan pocas en ${talla}.` : v && v.hay === null && ajustes.conBase ? 'La existencia se confirma por WhatsApp.' : ''];
}
/** Vuelve a pintar una zona sin que el teclado pierda su lugar. */
export function repinta(zona, ...hijos) {
  const llave = b => [b.closest('[role=group]')?.ariaLabel, b.ariaLabel, b.textContent].join('|'), f = zona.contains(document.activeElement) ? llave(document.activeElement) : null; zona.replaceChildren(...hijos.flat().filter(Boolean));
  if (f) $$('button,a', zona).find(b => llave(b) === f)?.focus({ preventScroll: true });
}
/** El drop en una frase. Si la base no contesta no se afirma nada. */
export const fraseDrop = (d, falta) => d.estado === 'proximo' ? falta || d.nota || `El ${d.nombre} todavía no abre.` : d.estado === 'cerrado' ? `El ${d.nombre} ya cerró.` : d.nota || (ajustes.conBase ? `El ${d.nombre} ya está abierto.` : '');

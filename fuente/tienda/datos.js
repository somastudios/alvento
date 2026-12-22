// Identidad de las prendas. Precio, tallas y estado llegan de la base; si no
// contesta, la tienda sigue abierta con esto y se pide por WhatsApp.
import { rpc } from '../comun/base.js';
import { guarda, pesos } from '../comun/dom.js';
const GUIA = {
  hoodie: [['Hombros', '58 cm'], ['Largo total', '64 cm'], ['Pecho, de axila a axila', '54 cm'], ['Largo de manga', '58 cm'], ['Ancho de manga', '25 cm'], ['Largo de capucha', '36 cm']],
  pants: [['Media cintura', '39 cm'], ['Media cadera', '55 cm'], ['Tiro delantero', '27 cm'], ['Medio muslo', '28 cm'], ['Largo exterior', '94 cm'], ['Media bota', '26 cm']]
};
const T = {
  hoodie: { tipo: 'hoodie', nombre: 'Hoodie Estructura 01', corto: 'Hoodie', guia: GUIA.hoodie, linea: 'Silueta amplia, hombro caído y wordmark en relieve.', texto: 'Paneles curvos unidos con costura flatlock. El wordmark va en la espalda, tono sobre tono, en puff print que se siente con la mano. Al frente, solo la firma.',
    detalles: ['Felpa de 400 g/m²', '80 % algodón, 20 % poliéster', 'Wordmark en puff print', 'Costuras flatlock', 'Bolsa canguro y puños acanalados'], cuidados: ['Lávala del revés en agua fría', 'No planches sobre el relieve', 'Sécala a la sombra'] },
  pants: { tipo: 'pants', nombre: 'Pants Estructura 01', corto: 'Pants', guia: GUIA.pants, linea: 'Pierna amplia, vivos laterales y firma bordada.', texto: 'Caída recta que no se pega. Los vivos van en costura flatlock, la cintura es elástica con cordón y la firma está bordada al frente.',
    detalles: ['Felpa de 400 g/m²', '80 % algodón, 20 % poliéster', 'Firma ALVENTO bordada', 'Vivos laterales en flatlock', 'Cintura elástica con cordón y bolsas laterales'], cuidados: ['Lávalo del revés en agua fría', 'No uses secadora', 'Sécalo a la sombra'] }
};
const P = (id, t, color, tono, fotos) => ({ id, ...T[t], color, tono, fotos, precio: null, abierta: true, estado: 'abierto', tallas: ['S', 'M', 'L', 'XL'].map(talla => ({ talla, id: null, hay: null, pocas: false })) });
export const PRENDAS = [
  P('hoodie-negro', 'hoodie', 'Negro', '#1b1c22', [['hoodie-negro-frente', 'Hoodie negro de frente'], ['hoodie-negro-espalda', 'Espalda con el wordmark en relieve'], ['hoodie-negro-modelo-frente', 'Hoodie negro puesto, de frente'], ['hoodie-negro-modelo-espalda', 'Hoodie negro puesto, de espalda'], ['look-calle-negro', 'Hoodie negro en la calle']]),
  P('hoodie-gris', 'hoodie', 'Gris jaspe', '#a9a9a7', [['hoodie-gris-frente', 'Hoodie gris jaspe de frente'], ['hoodie-gris-espalda', 'Espalda con el wordmark en relieve'], ['look-gris-espalda', 'Hoodie gris jaspe puesto, de espalda'], ['look-gris-perfil', 'Hoodie gris jaspe puesto, de perfil']]),
  P('pants-negro', 'pants', 'Negro', '#1b1c22', [['pants-negro-frente', 'Pants negro de frente'], ['pants-negro-modelo', 'Pants negro puesto'], ['look-negro-completo', 'Pants negro con el hoodie negro']]),
  P('pants-gris', 'pants', 'Gris jaspe', '#a9a9a7', [['pants-gris-modelo', 'Pants gris jaspe puesto'], ['look-gris-completo', 'Pants gris jaspe con el hoodie gris'], ['campana-jardin-v', 'Campaña del drop 001']])
];
export const prenda = id => PRENDAS.find(p => p.id === id);
export const hoodies = () => PRENDAS.filter(p => p.tipo === 'hoodie'), pantses = () => PRENDAS.filter(p => p.tipo === 'pants');
/** Combinaciones con foto real: se enseñan tal cual. */
export const FOTO_FIT = { 'hoodie-negro+pants-negro': 'look-negro-completo', 'hoodie-gris+pants-gris': 'look-gris-completo' };
export const ajustes = { whatsapp: '3412187008', envios: '', cambios: '', temporada: true, racha: { premio: 0, nota: '' }, drops: [{ id: 1, nombre: 'Drop 001', estado: 'abierto', abre: null, nota: '' }], bienvenida: null, conBase: false };
export const precio = p => p.precio === null ? 'Precio por confirmar' : pesos(p.precio);
const oyentes = new Set(); export const alCambiarDatos = fn => { oyentes.add(fn); fn(); };
function aplica(d, fresco) {
  if (!d?.prendas || !d.ajustes) return;
  Object.assign(ajustes, d.ajustes, { drops: d.drops || [], bienvenida: d.bienvenida, conBase: fresco || ajustes.conBase });
  for (const p of PRENDAS) {
    const v = d.prendas.find(x => x.id === p.id); p.publicada = Boolean(v); if (!v) { p.abierta = false; continue; }
    p.precio = v.precio; p.nombre = v.nombre; p.color = v.color; p.estado = d.drops.find(x => x.id === v.drop)?.estado || 'cerrado'; p.abierta = p.estado === 'abierto'; if (v.tallas?.length) p.tallas = v.tallas;
  }
  for (const f of oyentes) f();
}
for (const p of PRENDAS) p.publicada = true;
export const listo = (async () => {
  const cache = guarda.lee('tienda', null); if (cache) aplica(cache, false);
  try { const d = await rpc('tienda'); aplica(d, true); guarda.pon('tienda', d); return true; } catch { return false; }
})();
export const whats = texto => `https://wa.me/52${ajustes.whatsapp}?text=${encodeURIComponent(texto)}`;
// Lo que cada quien ya eligió
export const miTalla = tipo => guarda.lee('talla', {})[tipo] || null;
export const ponTalla = (tipo, t) => { guarda.pon('talla', { ...guarda.lee('talla', {}), [tipo]: t }); dispatchEvent(new CustomEvent('alv:talla')); };

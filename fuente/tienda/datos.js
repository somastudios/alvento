// Identidad de las prendas. Precio, tallas y estado llegan de la base; si no
// contesta, la tienda sigue abierta con esto y se pide por WhatsApp.
import { rpc } from '../comun/base.js';
import { guarda, pesos } from '../comun/dom.js';
const GUIA = {
  hoodie: [['Hombros', '58 cm'], ['Largo total', '64 cm'], ['Pecho, de axila a axila', '54 cm'], ['Largo de manga', '58 cm'], ['Ancho de manga', '25 cm'], ['Largo de capucha', '36 cm']],
  pants: [['Media cintura', '39 cm'], ['Media cadera', '55 cm'], ['Tiro delantero', '27 cm'], ['Medio muslo', '28 cm'], ['Largo exterior', '94 cm'], ['Media bota', '26 cm']]
};
const T = {
  hoodie: { tipo: 'hoodie', nombre: 'Hoodie Estructura 01', corto: 'Hoodie', guia: GUIA.hoodie, linea: 'Corte amplio, con el wordmark en relieve en la espalda.', texto: 'Los paneles curvos se unen con costura flatlock. El wordmark va en la espalda, es puff print del mismo color que la tela y se siente con la mano. Al frente lleva el emblema.',
    detalles: ['Felpa de 400 g/m²', '80 % algodón, 20 % poliéster', 'Wordmark en puff print', 'Costuras flatlock', 'Bolsa canguro y puños acanalados'], cuidados: ['Lávalo del revés en agua fría', 'No planches sobre el relieve', 'Sécalo a la sombra'] },
  pants: { tipo: 'pants', nombre: 'Pants Estructura 01', corto: 'Pants', guia: GUIA.pants, linea: 'Pierna amplia, con la firma bordada al frente.', texto: 'La pierna cae recta y no se pega. Los vivos laterales van en costura flatlock y la cintura es elástica, con cordón.',
    detalles: ['Felpa de 400 g/m²', '80 % algodón, 20 % poliéster', 'Firma Alvento bordada', 'Vivos laterales en flatlock', 'Cintura elástica con cordón y bolsas laterales'], cuidados: ['Lávalo del revés en agua fría', 'No uses secadora', 'Sécalo a la sombra'] }
};
const P = (id, t, color, tono, fotos) => ({ id, ...T[t], color, tono, fotos, precio: null, abierta: true, estado: 'abierto', publicada: true, tallas: ['S', 'M', 'L', 'XL'].map(talla => ({ talla, id: null, hay: null, pocas: false })) });
export const PRENDAS = [
  P('hoodie-negro', 'hoodie', 'Negro', '#1b1c22', [['hoodie-negro-frente', 'Hoodie negro de frente'], ['hoodie-negro-espalda', 'Espalda con el wordmark en relieve'], ['hoodie-negro-modelo-frente', 'Hoodie negro puesto, de frente'], ['hoodie-negro-modelo-espalda', 'Hoodie negro puesto, de espalda'], ['look-calle-negro', 'Hoodie negro en la calle']]),
  P('hoodie-gris', 'hoodie', 'Gris jaspe', '#a9a9a7', [['hoodie-gris-frente', 'Hoodie gris jaspe de frente'], ['hoodie-gris-espalda', 'Espalda con el wordmark en relieve'], ['look-gris-espalda', 'Hoodie gris jaspe puesto, de espalda'], ['look-gris-perfil', 'Hoodie gris jaspe puesto, de perfil']]),
  P('pants-negro', 'pants', 'Negro', '#1b1c22', [['pants-negro-modelo', 'Pants negro puesto'], ['look-negro-completo', 'Pants negro con el hoodie negro']]),
  P('pants-gris', 'pants', 'Gris jaspe', '#a9a9a7', [['pants-gris-modelo', 'Pants gris jaspe puesto'], ['look-gris-completo', 'Pants gris jaspe con el hoodie gris'], ['campana-jardin-v', 'Campaña del drop 001']])
];
export const prenda = id => PRENDAS.find(p => p.id === id);
export const hoodies = () => PRENDAS.filter(p => p.tipo === 'hoodie'), pantses = () => PRENDAS.filter(p => p.tipo === 'pants');
export const ajustes = { whatsapp: '3412187008', envios: '', cambios: '', temporada: true, racha: { premio: 0, nota: '' }, drops: [{ id: 1, nombre: 'Drop 001', estado: 'abierto', abre: null, nota: '' }], bienvenida: null, conBase: false };
export const precio = p => p.precio === null ? 'Precio por confirmar' : pesos(p.precio);
const oyentes = new Set(); export const alCambiarDatos = fn => { oyentes.add(fn); fn(); }, avisaTodos = () => { for (const f of oyentes) f(); };
/** La hora de la base: la cuenta regresiva no depende de que el teléfono traiga bien su reloj. */
let desfase = 0; export const ahora = () => Date.now() + desfase;
/** El drop que se enseña. Su estado manda en toda la página: 'proximo' (todavía no abre), 'abierto' o 'cerrado'. */
export const drop = () => ajustes.drops.at(-1) || { nombre: 'Drop', estado: 'cerrado', abre: null, nota: '' };
// ?ver=proximo, ?ver=abierto o ?ver=cerrado enseña la página en ese estado, sin cambiar nada en la base.
const VER = /[?&]ver=(proximo|abierto|cerrado)\b/.exec(globalThis.location?.search || '')?.[1];
/** Lo que depende del estado espera escondido hasta que se sabe; así nunca aparece un botón y luego otro. */
const sabe = () => { document.documentElement.dataset.drop = drop().estado; };
function aplica(d, fresco) {
  if (!d?.prendas || !d.ajustes) return; if (VER) d = { ...d, drops: (d.drops || []).map(x => ({ ...x, estado: VER })) };
  Object.assign(ajustes, d.ajustes, { drops: d.drops || [], bienvenida: d.bienvenida, conBase: fresco || ajustes.conBase });
  for (const p of PRENDAS) {
    const v = d.prendas.find(x => x.id === p.id); p.publicada = Boolean(v); if (!v) { p.abierta = false; continue; }
    p.precio = v.precio; p.nombre = v.nombre; p.color = v.color; p.estado = d.drops.find(x => x.id === v.drop)?.estado || 'cerrado'; p.abierta = p.estado === 'abierto'; if (v.tallas?.length) p.tallas = v.tallas;
  }
  sabe(); avisaTodos();
}
let vez = 0, cuando = 0;
/** Vuelve a preguntar precios, existencias y estado: el día que abre, la página se entera sola. */
export async function refresca() { const mia = ++vez; try { const d = await rpc('tienda'); if (mia !== vez) return true; cuando = Date.now(); if (d.ahora) desfase = new Date(d.ahora) - cuando || 0; aplica(d, true); guarda.pon('tienda', d); return true; } catch { return false; } }
if (VER) { for (const x of [...ajustes.drops, ...PRENDAS]) x.estado = VER; for (const p of PRENDAS) p.abierta = VER === 'abierto'; }
{ const cache = guarda.lee('tienda', null); if (cache) aplica(cache, false); }
export const listo = refresca().then(ok => { if (!ok) { sabe(); avisaTodos(); } return ok; });
globalThis.setTimeout(() => { if (!document.documentElement.dataset.drop) sabe(); }, 2000); // si la base tarda, se enseña lo que ya se sabe
document.addEventListener?.('visibilitychange', () => { if (!document.hidden && cuando && Date.now() - cuando > 60000) refresca(); });
export const whats = texto => `https://wa.me/52${ajustes.whatsapp}?text=${encodeURIComponent(texto)}`;
// Lo que cada quien ya eligió
export const miTalla = tipo => guarda.lee('talla', {})[tipo] || null;
export const ponTalla = (tipo, t) => { guarda.pon('talla', { ...guarda.lee('talla', {}), [tipo]: t }); dispatchEvent(new CustomEvent('alv:talla')); };

// Que la ropa viva siempre vaya fluida. Cada segundo se mide cuánto tardan los cuadros:
// si tardan, baja la resolución antes que la velocidad; si bajarla no ayudó, es que el teléfono trae un tope
// (el ahorro de batería deja 30 por segundo) y la nitidez regresa; cuando sobra tiempo, vuelve a subir.
// Si ni al 60 % alcanza durante tres segundos seguidos, la ropa descansa: se queda quieta, con toda su nitidez, y solo se mueve cuando alguien la toca.
import { acota } from './peli.js';
const lee = k => { try { return sessionStorage.getItem(k); } catch { return null; } }, pon = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* sin memoria */ } };
const MIN = .6; let escala = acota(+lee('alv.escala') || 1, MIN, 1), quieta = lee('alv.descansa') === '1', techo = 1, vence = 0, tope = 21.5, buenas = 0, malas = 0, prueba = null, n = 0, t0 = 0, ultimo = -1e4, desde = 0;
export const resolucion = () => window.alvEscala || escala, descansa = () => quieta;
const cambia = e => { escala = e; pon('alv.escala', e.toFixed(3)); dispatchEvent(new Event('alv:escala')); }, reposa = () => { quieta = true; pon('alv.descansa', '1'); };
/** Se llama en cada cuadro que se dibuja, con la hora del reloj de animación. */
export function cuadro(t) {
  if (t === ultimo || quieta || window.alvEscala) return;
  if (t - ultimo > 1500) { desde = t; t0 = 0; prueba = null; } ultimo = t; // viene de una pausa
  if (!t0) { if (t - desde > 700) { t0 = t; n = 0; } return; } // los primeros cuadros todavía cargan cosas, no cuentan
  n++; if (t - t0 < 900 || n < 5) return;
  const ms = (t - t0) / n, q = prueba; t0 = t; n = 0; prueba = null; if (t > vence) techo = 1;
  if (q?.sube && ms > tope && ms > q.ms * 1.2) { techo = q.de; vence = t + 60000; cambia(q.de); return; }
  if (q && !q.sube && q.ms < 40 && ms > q.ms * .88) { tope = q.ms * 1.15; cambia(q.de); return; }
  if (ms > tope) { buenas = 0; if (escala > MIN) { prueba = { de: escala, ms }; cambia(Math.max(MIN, escala * acota(Math.sqrt(16 / ms), .5, .85))); } else if (ms > 36 && ++malas > 2) reposa(); return; }
  malas = 0;
  if (escala < techo && ++buenas > 3) { buenas = 0; prueba = { de: escala, ms, sube: true }; cambia(Math.min(techo, escala * 1.25)); }
}

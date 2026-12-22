// La manta negra: las letras se inflan y alguien la arranca. Abre la página la
// primera vez y también destapa lo que te mandan.
import { $, h } from '../comun/dom.js';
import { video, calmado, lento } from './peli.js';
const RAIZ = document.documentElement.dataset.raiz, FPS = 30, QUIETA = 50 / FPS, RASGA = 55 / FPS;
const forma = () => innerWidth / innerHeight >= 1.5 ? { r: 'h', w: 1280, h: 720 } : { r: 'v', w: 720, h: 1440 };
/** Baja la película completa antes de empezar: así no se traba a la mitad. */
async function trae(plazo) {
  const f = forma(), corta = new AbortController(), reloj = setTimeout(() => corta.abort(), plazo);
  try { const r = await fetch(`${RAIZ}peli/manta-${f.r}.mp4`, { signal: corta.signal }); if (!r.ok) throw new Error('manta'); return { ...f, src: URL.createObjectURL(await r.blob()) }; } finally { clearTimeout(reloj); }
}
/** Corre la manta dentro de un foro. espera: se queda quieta hasta que alguien llame a rasga(). */
export async function manta(foro, { plazo = 2600, espera = false, alRasgar, alFin } = {}) {
  const f = await trae(plazo); dispatchEvent(new Event('alv:manta')); let roto = false, pedido = false, fin = false; const acaba = () => { if (fin) return; fin = true; rompe(); p.quita(); URL.revokeObjectURL(f.src); alFin?.(); }, rompe = () => { if (!roto) { roto = true; alRasgar?.(); } };
  const p = video(foro, { src: f.src, w: f.w, h: f.h, vueltas: false, alCuadro: v => { if (v.currentTime >= RASGA) rompe(); else if (espera && !pedido && v.currentTime >= QUIETA) v.pause(); } }); if (!p) throw new Error('sin webgl');
  // Se pide reproducir de una vez: hay teléfonos que no avisan que el video está listo hasta que se los pides.
  p.v.addEventListener('ended', acaba); const anda = await Promise.race([p.toca(), new Promise(si => setTimeout(si, 1800, false))]); if (!anda) { p.quita(); throw new Error('sin reproducción'); }
  if (!espera) setTimeout(acaba, 5200); // si el video se traba, la página abre de todos modos
  return { rasga() { if (pedido || roto) return; pedido = true; if (p.v.currentTime < RASGA) p.v.currentTime = RASGA; p.v.play().catch(acaba); setTimeout(acaba, 2400); }, quita: acaba };
}
/** La primera visita de cada sesión. Si la película no llega a tiempo, la página abre y ya. */
export async function intro() {
  const raiz = document.documentElement, el = $('.intro'); if (!el) return; if (!raiz.classList.contains('con-intro')) { el.remove(); return; }
  let m = null, abierta = false; const abre = () => { if (abierta) return; abierta = true; raiz.classList.remove('con-intro'); raiz.classList.add('abre'); dispatchEvent(new Event('alv:manta')); for (const [e, f] of oye) removeEventListener(e, f); }, quita = () => { abre(); el.classList.add('se-va'); setTimeout(() => el.remove(), 320); };
  const salta = () => m ? m.rasga() : quita(), oye = [['wheel', salta], ['touchmove', salta], ['keydown', e => { if (e.key !== 'Tab') salta(); }]]; for (const [e, f] of oye) addEventListener(e, f, { passive: true }); el.addEventListener('click', salta);
  if (calmado.matches || lento()) { quita(); return; }
  try { m = await manta(el, { alRasgar: () => { el.classList.add('rasga'); abre(); }, alFin: () => { abre(); el.remove(); } }); if (abierta) m.quita(); } catch { quita(); }
}

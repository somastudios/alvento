// El reloj, las medidas y los avisos de pantalla que comparten la portada, la intro y las prendas vivas.
const pide = matchMedia('(prefers-reduced-motion: reduce)');
/** El teléfono pide menos movimiento, salvo que la persona haya tocado "Ver animaciones". */
export const calmado = { get matches() { return pide.matches && !document.documentElement.classList.contains('mueve'); }, get pide() { return pide.matches; } };
export const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mezcla = (a, b, k) => a + (b - a) * k, suave = (a, b, v) => { const k = acota((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Cuántos cuadros se pintaron y el peor tirón. Lo leen las pruebas y ?diagnostico. */
const pulsos = window.alvPulsos = {};
export function pulso(n) { const t = performance.now(), p = pulsos[n] ||= { cuadros: 0, desde: t, t, tiron: 0 }; if (p.cuadros && t - p.t < 1500) p.tiron = Math.max(p.tiron, t - p.t); p.cuadros++; p.t = t; }

/** Lo que falló, para ?diagnostico. La página sigue como si nada. */
export const fallas = window.alvFallas = []; export const anota = (donde, e) => { fallas.push(`${donde}: ${e?.message || e}`); };

/** Con una ventana encima la página descansa: lo de atrás no se dibuja y la bolsa responde al momento. */
export const tapada = () => document.documentElement.classList.contains('quieta');

/* ── Un solo reloj ── */
const tareas = new Set(); let antes = 0, corre = 0;
// `corre` se queda ocupado mientras se atienden las tareas: si una pide otra, no se programa un segundo reloj.
function late(t) { const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t; for (const f of [...tareas]) f(dt, t); corre = tareas.size && !document.hidden ? requestAnimationFrame(late) : 0; }
export function anima(f) { tareas.add(f); if (!corre) { antes = performance.now(); corre = requestAnimationFrame(late); } return () => tareas.delete(f); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && tareas.size && !corre) { antes = performance.now(); corre = requestAnimationFrame(late); } });
/** Avisa cuando algo se acerca, entra y sale de la pantalla. */
export function vigila(el, { cerca, lejos, entra, sale, margen = '120% 0px' }) {
  if (cerca || lejos) new IntersectionObserver(([e]) => { e.isIntersecting ? cerca?.() : lejos?.(); }, { rootMargin: margen }).observe(el);
  if (entra || sale) new IntersectionObserver(([e]) => { e.isIntersecting ? entra?.() : sale?.(); }, { rootMargin: '4% 0px' }).observe(el);
}

/** Lo que no se ve al llegar espera a que alguien se mueva, o a que ya no estorbe. */
export function calma(f) { let ya = false; const va = () => { if (ya) return; ya = true; removeEventListener('scroll', va); f(); }; if (scrollY > 40) va(); else { addEventListener('scroll', va, { passive: true }); setTimeout(va, 7000); } }

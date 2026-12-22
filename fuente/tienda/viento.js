// Un solo viento para toda la página. Los demás nomás lo leen.
// x: hacia dónde sopla (-1 a 1). fuerza: 0 calma, 1 temporal, hasta 1.6.
export const calmado = matchMedia('(prefers-reduced-motion: reduce)');
export const viento = { x: .5, fuerza: .16, t: 0, andado: 0, alza: 0, soplo: 0, dedo: { x: -9999, y: -9999, vx: 0, vy: 0 }, giro: 0 };

let metaX = .5, vx = 0, vf = 0, impulso = 0, scrollAntes = 0, scrollV = 0;

export function rafaga(fuerza = 1, dir = Math.sign(viento.x) || 1) {
  impulso = Math.min(1.7, Math.max(impulso, fuerza)); metaX = dir;
}
export const arranca = () => {
  scrollAntes = scrollY;
  let px = null, py = null, pt = 0;
  addEventListener('pointermove', e => {
    const d = viento.dedo, dt = Math.max(8, e.timeStamp - pt);
    if (px !== null && dt < 120) { d.vx = (e.clientX - px) / dt; d.vy = (e.clientY - py) / dt; }
    px = d.x = e.clientX; py = d.y = e.clientY; pt = e.timeStamp;
  }, { passive: true });
  const suelta = e => { if (e.pointerType !== 'mouse') { viento.dedo.x = viento.dedo.y = -9999; px = null; } };
  addEventListener('pointerup', suelta, { passive: true }); addEventListener('pointercancel', suelta, { passive: true });
  // En iPhone la inclinación pide permiso: no se molesta a nadie por eso.
  if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission)
    addEventListener('deviceorientation', e => { if (e.gamma !== null) viento.giro = Math.max(-1, Math.min(1, e.gamma / 35)); }, { passive: true });
};

export function sopla(dt) {
  const v = viento, d = v.dedo;
  const s = scrollY; scrollV += ((s - scrollAntes) / Math.max(dt, .008) - scrollV) * Math.min(1, dt * 9); scrollAntes = s;
  if (calmado.matches) { v.x = .4; v.fuerza = .12 + v.soplo * .5; v.alza = 0; return; }
  v.t += dt;
  const dedo = Math.hypot(d.vx, d.vy);
  if (dedo > .25) metaX += (Math.sign(d.vx) * Math.min(1, Math.abs(d.vx)) - metaX) * Math.min(1, dt * 4);
  else metaX += ((v.giro ? v.giro : .55 + .35 * Math.sin(v.t * .13)) - metaX) * Math.min(1, dt * .5);
  d.vx *= Math.exp(-dt * 5); d.vy *= Math.exp(-dt * 5);
  const brisa = .15 + .07 * Math.sin(v.t * .37) + .05 * Math.sin(v.t * .91 + 2);
  const meta = Math.min(1.6, brisa + Math.min(.55, Math.abs(scrollV) / 4200) + Math.min(.35, dedo * .16) + Math.abs(v.giro) * .15 + impulso + v.soplo);
  impulso *= Math.exp(-dt * 1.7);
  // Resorte amortiguado: sube rápido, baja con calma.
  const k = meta > v.fuerza ? 26 : 7;
  vf += ((meta - v.fuerza) * k - vf * 2 * Math.sqrt(k)) * dt; v.fuerza = Math.max(0, v.fuerza + vf * dt);
  vx += ((metaX - v.x) * 14 - vx * 7.5) * dt; v.x += vx * dt;
  v.alza += (Math.max(-1, Math.min(1, scrollV / 2600)) - v.alza) * Math.min(1, dt * 5);
  v.andado += v.x * v.fuerza * dt;
}

// Escala Beaufort de verdad: nombre y número.
const BEAUFORT = ['Calma', 'Ventolina', 'Brisa muy débil', 'Brisa ligera', 'Brisa moderada', 'Brisa fresca', 'Brisa fuerte', 'Viento fuerte', 'Temporal', 'Temporal fuerte', 'Temporal duro', 'Borrasca', 'Huracán'];
export const beaufort = f => { const n = Math.max(0, Math.min(12, Math.round(f * 12))); return { n, nombre: BEAUFORT[n] }; };

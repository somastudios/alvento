// Así se arma el hoodie: el scroll lleva la tela del patrón a la prenda. Todo se dibuja en vivo.
import { $, $$, h } from '../comun/dom.js';
import { anima, vigila, calma, acota, mezcla, suave, calmado, pulso, anota, tapada } from './peli.js';
import { trae, cuerpo, puede3d } from './visor.js';
import { cuadro, descansa, resolucion } from './ritmo.js';
const G = Math.PI / 180;
/** Lo que se ve en el punto s del scroll (0 a 1) para un cuadro de proporción asp: se arma, la cámara sigue al hilo de la bolsa al hombro, da la vuelta y se imprime la espalda. */
export function toma(s, asp) {
  const T = acota((s - .04) / .42), z = suave(.10, .95, T), macro = suave(.43, .53, s) * (1 - suave(.63, .74, s)), v = suave(.63, .80, s), c = suave(.70, .86, s), hilo = 100 + 20 * suave(.505, .56, s) + 14 * suave(.555, .622, s) + 18 * suave(.615, .65, s), sigue = suave(.522, .585, s); // el hilo sube por la bolsa y luego, más despacio, por el hombro
  const a0 = Math.max(202, 150 / asp), a1 = Math.max(120, 116 / asp), a2 = Math.max(80, 82 / asp), am = Math.max(27, 21 / asp), lejos = mezcla(mezcla(a0, a1, z), a2, c), alto = lejos * (am / lejos) ** macro; // el acercamiento va parejo a la vista
  return { giro: (mezcla(-24, 16, suave(0, .46, s)) + v * 176 - suave(.84, 1, s) * 14) * G, camara: { alto, x: mezcla(-14, -23.5, sigue) * macro, z: mezcla(mezcla(mezcla(111, 118, z), 119, c), mezcla(111.5, 128.5, sigue), macro), el: mezcla(-3, -1, c) }, clave: [mezcla(-.6, -.82, c), mezcla(-.55, -.46, c), mezcla(.6, .52, c)],
    obra: { T, mesa: Math.min(1, lejos / a0), cose: s < .5 ? 0 : s > .66 ? 999 : hilo, brilla: suave(.5, .53, s) * (1 - suave(.63, .655, s)), relieve: acota((s - .79) / .14) }, viento: suave(.46, .56, s) };
}
export function montaArmado(sec) {
  const foro = $('.cosido-foro', sec), fijo = $('.cosido-fijo', sec), pasos = $$('.cosido-pasos li', sec);
  const quieto = () => { sec.classList.add('en-fotos'); for (const e of $$('source,img', foro)) { const k = e.src ? 'src' : 'srcset'; e[k] = e[k].replace(/cosido(-v)?\.webp/, 'cosido-fin$1.webp'); } };
  if (calmado.matches || !puede3d) { quieto(); return; }
  const lienzo = h('canvas.peli', { ariaHidden: 'true' }), x = lienzo.getContext('2d'), c = cuerpo(toma(0, 1).giro); let tela = null, prenda = null, pidio = null, fuera = null, s = 0, t = 0, arriba = 0, largo = 1, cual = -1, seVe = false, remide = false, sucio = true;
  const mide = () => { arriba = sec.getBoundingClientRect().top + scrollY; largo = Math.max(1, sec.offsetHeight - fijo.offsetHeight); const w = foro.clientWidth, a = foro.clientHeight, k = Math.min(2, Math.max(1.5, devicePixelRatio || 1)) * resolucion(), W = Math.round(w * k), H = Math.round(a * k); if (w && a && (W !== lienzo.width || H !== lienzo.height)) { lienzo.width = W; lienzo.height = H; sucio = true; } };
  function paso(dt, t2 = 0) {
    if (tapada()) return; if (t2) cuadro(t2); if (remide) { remide = false; mide(); } const meta = acota((scrollY - arriba) / largo), s0 = s; s += (meta - s) * (1 - Math.exp(-dt * 9)); if (Math.abs(meta - s) < .0002) s = meta; t += dt;
    const i = s < .44 ? 0 : s < .70 ? 1 : 2; if (i !== cual) { cual = i; pasos.forEach((p, j) => p.classList.toggle('aqui', j === i)); }
    if (!prenda || (descansa() && s === s0 && !sucio)) return; const e = toma(s, lienzo.width / lienzo.height); c.dedo = { a: e.giro }; c.paso(dt); pinta(e);
  }
  function pinta(e = toma(s, lienzo.width / lienzo.height)) {
    const w = lienzo.width, a = lienzo.height, am = c.modos(prenda).map(v => v * e.viento);
    const l = tela.dibuja({ w, h: a, camara: e.camara, noche: 1, clave: e.clave, obra: { ...e.obra, t }, piezas: [{ p: prenda, tinta: 'gris', giro: c.a, am }] }); if (!l) return; sucio = false;
    x.clearRect(0, 0, w, a); x.drawImage(l, 0, l.height - a, w, a, 0, 0, w, a); pulso('armado'); if (!lienzo.isConnected) { foro.append(lienzo); foro.classList.add('con-peli'); }
  }
  const carga = () => pidio ||= (async () => { try { const m = await trae(); prenda = await m.prenda('hoodie'); tela = m; } catch (e) { anota('armado', e); pidio = null; if (!lienzo.isConnected) { fuera?.(); fuera = null; quieto(); } } })();
  vigila(sec, { cerca: () => { mide(); calma(carga); }, entra: () => { seVe = true; mide(); carga(); fuera ||= anima(paso); }, sale: () => { seVe = false; fuera?.(); fuera = null; }, margen: '160% 0px' });
  addEventListener('alv:taller', () => { prenda = null; pidio = null; if (seVe) setTimeout(carga, 400); }); addEventListener('resize', mide); addEventListener('alv:escala', () => { remide = true; }); new ResizeObserver(() => { mide(); if (sucio && seVe && prenda && lienzo.isConnected) pinta(); }).observe(document.body); paso(0);
}

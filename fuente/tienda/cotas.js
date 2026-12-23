// Las medidas de la talla M dibujadas sobre la prenda. Cada línea está pegada a la tela en centímetros, por eso gira con ella.
import { proyecta, MARCO, FRENTE } from './visor.js';
import { acota, suave } from './peli.js';
const NS = 'http://www.w3.org/2000/svg';
// renglón de la guía, de dónde a dónde (cm: a los lados, hacia atrás, de alto), cómo se llama, de qué lado se escribe, en qué parte de la línea y cuánto más lejos
const LINEAS = {
  hoodie: [[0, [-28.4, -9, 131.6], [29, -9, 131.6], 'Hombros', 'izq', 0], [2, [-24.2, -12, 113.6], [23.8, -12, 113.6], 'Pecho', 'arriba', .72], [1, [-12.4, -13, 146], [-12.4, -14, 83.2], 'Largo', 'der', .66], [3, [32.2, -2, 133.6], [50, -26, 87.6], 'Manga', 'der', .14, 17], [5, [-19.6, -4, 132.8], [-19.6, 0, 161.6], 'Capucha', 'izq', .62], [4, [-24.6, -3, 109.4], [-40.4, -7, 114.4], 'Ancho', 'sobre', 1]],
  pants: [[0, [-15.2, -7, 101.2], [15, -7, 101.2], 'Cintura', 'arriba', .5], [1, [-21.4, -9, 77], [21.6, -9, 77], 'Cadera', 'izq', 0], [2, [.2, -13, 96.6], [-.4, -6, 67.6], 'Tiro', 'der', .87], [3, [-22.8, -8, 58], [-1.8, -8, 58], 'Muslo', 'izq', 0], [4, [27.4, -3, 97.6], [28.2, -5, 4.6], 'Largo', 'der', .5], [5, [-24.4, 4, .6], [-7, 6, .6], 'Bajo', 'abajo', .5]]
};
const LADO = { arriba: [0, -9, 'middle'], abajo: [0, 19, 'middle'], der: [10, 5, 'start'], izq: [-11, -3, 'end'], sobre: [-4, -21, 'end'] };
const pon = (e, o) => { for (const [k, v] of Object.entries(o)) e.setAttribute(k, v); return e; }, nuevo = (n, o = {}) => pon(document.createElementNS(NS, n), o);
/** cotas(tipo, guia): el dibujo. `ajusta` lo acomoda a la caja, `pinta` lo gira y `enseña` lo traza línea por línea. */
export function cotas(tipo, guia) {
  const M = MARCO[tipo], svg = nuevo('svg', { class: 'cotas', role: 'img', 'aria-label': `Medidas de la talla M: ${guia.map(([k, v]) => `${k.toLowerCase()} ${v}`).join(', ')}` }); let W = 0, H = 0, tam = 15, giro = FRENTE;
  const L = LINEAS[tipo].map(([i, a, b, nombre, lado, en, aparte = 0], n) => {
    const g = nuevo('g', { style: `--n:${n}` }), l = nuevo('path', { pathLength: 1 }), t = nuevo('text', { 'text-anchor': LADO[lado][2] }), dos = lado === 'izq' || lado === 'sobre' || nombre === 'Manga' || (nombre === 'Largo' && tipo === 'pants'), num = nuevo('tspan'); // afuera de la prenda van en dos renglones, así caben en el celular
    num.textContent = guia[i][1].replace(' cm', ''); t.append(dos ? nombre : `${nombre} `, num); g.append(l, t); svg.append(g); return { a, b, en, aparte, lado, l, t, num, dos, largo: dos ? nombre.length : nombre.length + 3 };
  });
  const api = {
    svg,
    ajusta() { const w = svg.clientWidth, a = svg.clientHeight; if (!w || !a) return; const k = Math.min(w / M.w, a / M.h); W = M.w * k; H = M.h * k; tam = W < 360 ? 13 : 15; svg.style.fontSize = `${tam}px`; pon(svg, { viewBox: `0 0 ${W.toFixed(1)} ${H.toFixed(1)}` }); api.pinta(giro, true); },
    pinta(g, ya) {
      if (!W || (!ya && Math.abs(g - giro) < 1e-4)) return; giro = g; svg.style.opacity = suave(.45, .8, Math.cos(g)); // de espaldas no aplican
      for (const { a, b, en, aparte, lado, l, t, num, dos, largo } of L) {
        const [x, y] = proyecta(M, g, a), [u, v] = proyecta(M, g, b), x0 = x * W, y0 = y * H, x1 = u * W, y1 = v * H, d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y0 - y1) / d * 5, ny = (x1 - x0) / d * 5, f = n => n.toFixed(1);
        l.setAttribute('d', `M${f(x0 - nx)} ${f(y0 - ny)}L${f(x0 + nx)} ${f(y0 + ny)}M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}M${f(x1 - nx)} ${f(y1 - ny)}L${f(x1 + nx)} ${f(y1 + ny)}`);
        const [dx, dy] = LADO[lado], an = largo * tam * .57 + 7, x2 = acota(x0 + (x1 - x0) * en + dx + aparte, LADO[lado][2] === 'end' ? an : lado === 'der' ? 0 : an / 2, lado === 'der' ? W - an : LADO[lado][2] === 'end' ? W : W - an / 2); pon(t, { x: f(x2), y: f(acota(y0 + (y1 - y0) * en + dy, 14, H - 6)) }); if (dos) pon(num, { x: f(x2), dy: '1.12em' });
      }
    },
    enseña(on) { svg.classList.toggle('va', on); }
  };
  return api;
}

// El drop, la página de cada prenda y la guía de tallas.
import { $, $$, h, icono } from '../comun/dom.js';
import { PRENDAS, prenda, precio, alCambiarDatos, miTalla, ponTalla, hoodies, pantses } from './datos.js';
import { pantalla, aviso } from './ui.js';
import { acota, calmado } from './peli.js';
import { visor, acompana, fotoGiro, fotoFit, MARCO, FRENTE } from './visor.js';
import { descansa } from './ritmo.js';
import { cotas } from './cotas.js';
import { montaEstado } from './avisos.js';
import { TALLAS, minus, fotoDe, tonos, tallas, accion, fraseDrop, repinta } from './piezas.js';
import { tocaCorazon, pintaCorazones, mandaPrenda, rutaFit } from './fit.js';
const RAIZ = document.documentElement.dataset.raiz, VUELTA = Math.PI * 2;

/* ── Guía de tallas ── */
/** La foto de la prenda con sus medidas encima. */
function dibujo(p) { const c = cotas(p.tipo, p.guia), f = h(`div.guia-foto.${p.tipo}`, {}, h('img', { src: fotoGiro(p.id), alt: '' })); f.append(c.svg); new ResizeObserver(c.ajusta).observe(f); setTimeout(() => c.enseña(true), 260); return f; }
export function guia(tipo = 'hoodie') {
  const c = h('div.guia'), pinta = nueva => {
    const p = PRENDAS.find(x => x.tipo === tipo), mia = miTalla(tipo), foto = !nueva && $('.guia-foto', c) || dibujo(prenda(`${tipo}-gris`));
    repinta(c, h('div.pestanas', { role: 'group', ariaLabel: 'Prenda' }, [['hoodie', 'Hoodie'], ['pants', 'Pants']].map(([k, n]) => h('button', { type: 'button', ariaPressed: String(k === tipo), onclick: () => { if (k !== tipo) { tipo = k; pinta(true); } } }, n))), foto,
      h('table', {}, h('caption', {}, 'Medidas de la talla M, con la prenda extendida'), h('tbody', {}, p.guia.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v))))),
      h('p.nota', {}, 'Compara la M con una prenda que ya te quede. Las medidas de S, L y XL están por confirmarse.'),
      h('div.guia-talla', {}, h('p', {}, `Tu talla de ${tipo}`), h('div.tallas', { role: 'group', ariaLabel: 'Tu talla' }, TALLAS.map(t => h('button', { type: 'button', ariaPressed: String(t === mia), onclick: () => { ponTalla(tipo, t); pinta(); } }, t))), h('p.nota', {}, mia ? 'La página la recordará en este dispositivo.' : 'Elígela una vez y la página la recordará.')));
  }; pinta(true); pantalla({ titulo: 'Guía de tallas', clase: 'lado', contenido: c });
}

/* ── El drop: dos prendas vivas ── */
export function montaDrop(sec) {
  montaEstado($('.drop-estado', sec), (d, falta) => { const f = fraseDrop(d, falta); return d.estado === 'proximo' ? `${f} Deja tu talla y te escribiremos ese día.` : d.estado === 'cerrado' ? `${f} Todavía puedes verlo.` : f || 'Elige tu talla y pide por WhatsApp.'; });
  for (const t of $$('.tarjeta', sec)) tarjeta(t);
}
function tarjeta(t) {
  const tipo = t.dataset.tipo, foro = $('.foro', t), pie = $('.tarjeta-compra', t), liga = $('h3 a', t), dinero = $('.precio', t), vuelta = $('.voltear', t), corazon = $('.corazon', t), zona = $('.tarjeta-tonos', t); let id = t.dataset.prenda, x = 0;
  const v = visor(foro, { ids: [id], marco: MARCO[tipo], alVoltear: l => { vuelta.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; }, alPaso: () => {
    // Mientras nadie la toque, la prenda gira con el scroll y voltea a ver al cursor.
    if (v.usado || descansa()) return; const c = foro.getBoundingClientRect(), q = acota((c.top + c.height / 2) / innerHeight, -.2, 1.2) - .5; v.ve(FRENTE - q * 1.7 + x * .55);
  } });
  const pon = n => { if (n === id) return; id = t.dataset.prenda = n; v.tine(n); foro.href = liga.href = `${RAIZ}tienda/${n}/`; foro.setAttribute('aria-label', `Ver ${minus(prenda(n))}`); corazon.dataset.corazon = n; corazon.setAttribute('aria-label', `Guardar ${minus(prenda(n))} en tu lista`); pinta(); };
  function pinta() {
    const p = prenda(id), otra = PRENDAS.find(q => q.tipo === tipo && q.publicada); if (!p.publicada && otra) { pon(otra.id); return; } t.hidden = !p.publicada;
    const talla = miTalla(tipo), [boton, nota] = accion(p, { talla, origen: foro, angulo: () => v.angulo, pide: () => { aviso(`Elige primero tu talla de ${tipo}.`); $('.tallas button', pie).focus(); } });
    liga.textContent = p.nombre; dinero.textContent = precio(p); repinta(zona, tonos(tipo, id, pon)); repinta(pie, tallas(p, { elegida: talla, alElegir: n => ponTalla(tipo, n) }), boton, h('p.nota', { role: 'status' }, nota)); pintaCorazones();
  }
  foro.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) { const c = foro.getBoundingClientRect(); x = (e.clientX - c.left) / c.width - .5; } }); foro.addEventListener('pointerleave', () => { x = 0; });
  corazon.addEventListener('click', () => tocaCorazon(id)); vuelta.addEventListener('click', () => { v.carga(); v.voltea(); }); acompana(foro, v); alCambiarDatos(pinta); addEventListener('alv:talla', pinta); addEventListener('alv:avisos', pinta);
}

/* ── Ver la tela de cerca ── */
/** Un toque se acerca a ese punto y otro se aleja. Acercada, el dedo la recorre y el ratón la sigue; con dos dedos, lo que pidas. */
function lupa(foro, v, alCambiar) {
  let dedo = null, paseo = false, pinza = null, antes = false; const dedos = new Map(), cambia = k => { const c = k > 1; foro.classList.toggle('cerca', c); if (c !== antes) { antes = c; alCambiar(c); } };
  const pon = (k, u, w) => { v.acerca(k, u, w); foro.style.setProperty('--x', `${u * 100}%`); foro.style.setProperty('--y', `${w * 100}%`); cambia(k); }, medio = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  foro.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  foro.addEventListener('pointerdown', e => {
    if (e.button) return; paseo = false; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 2) { const m = medio(); v.pellizca = true; dedo = null; pinza = { d: m.d, k: v.zoom, a: v.ancla(...v.donde(m.x, m.y)) }; } else if (v.cerca) dedo = { x: e.clientX, y: e.clientY, n: 0 };
  });
  foro.addEventListener('pointermove', e => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinza && dedos.size === 2) { const m = medio(), k = acota(pinza.k * m.d / pinza.d, 1, 4.5); paseo = true; v.fija(pinza.a, k, ...v.donde(m.x, m.y)); cambia(k); }
    else if (dedo) { const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y; dedo.n += Math.abs(dx) + Math.abs(dy); if (dedo.n > 6) paseo = true; dedo.x = e.clientX; dedo.y = e.clientY; v.pasea(dx / foro.clientWidth, dy / foro.clientHeight); }
    else if (e.pointerType === 'mouse' && !e.buttons && v.cerca) v.acerca(v.zoom, ...v.donde(e.clientX, e.clientY));
  });
  const deja = e => { dedos.delete(e.pointerId); dedo = null; if (pinza && dedos.size < 2) { pinza = null; setTimeout(() => { v.pellizca = false; }, 60); if (v.zoom < 1.2) pon(1, .5, .4); } }; for (const n of ['pointerup', 'pointercancel']) addEventListener(n, deja);
  foro.addEventListener('click', e => { if (paseo) { paseo = false; return; } if (v.cerca) pon(1, .5, .4); else pon(2.7, ...v.donde(e.clientX, e.clientY)); });
  foro.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pon(v.cerca ? 1 : 2.7, .5, .36); } });
  return () => { if (v.cerca) pon(1, .5, .4); };
}

/* ── La página de cada prenda ── */
export function montaFicha() {
  const cuerpo = document.body, foro = $('.ficha-foro'), caja = $('.ficha-compra'), vuelta = $('.voltear'), mide = $('.medir'), nota = $('.ficha-pie .nota'), dice = nota.textContent; let p = prenda(cuerpo.dataset.prenda), talla = miTalla(p.tipo), conMedidas = false, llego = false;
  addEventListener('alv:sugiere', e => { talla = e.detail; pinta(); }, { once: true });
  const c = cotas(p.tipo, p.guia); foro.append(c.svg); new ResizeObserver(c.ajusta).observe(foro);
  const v = visor(foro, { ids: [p.id], marco: MARCO[p.tipo], alPaso: () => { if (conMedidas) c.pinta(v.angulo); }, alVoltear: l => { vuelta.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; if (l === 'espalda') medidas(false); },
    alListo: () => { if (llego || v.usado || conMedidas || calmado.matches || descansa()) return; llego = true; v.ve(FRENTE - VUELTA, true); v.vuelta(1); } }); // al llegar da una vuelta completa: así se nota que se puede girar
  const aleja = lupa(foro, v, cerca => { nota.textContent = cerca ? 'Muévelo para recorrer la tela, tócalo para alejarte.' : dice; if (cerca) medidas(false); });
  function medidas(on) { if (on === conMedidas) return; conMedidas = on; mide.setAttribute('aria-pressed', on); foro.classList.toggle('con-cotas', on); if (on) { aleja(); if (v.listo) v.ve(FRENTE + Math.round((v.angulo - FRENTE) / VUELTA) * VUELTA); else if (v.lado === 'espalda') v.voltea(); nota.textContent = 'Medidas de la talla M en centímetros, con la prenda extendida.'; c.ajusta(); c.pinta(v.listo ? v.angulo : FRENTE, true); } else if (!v.cerca) nota.textContent = dice; c.enseña(on); }
  mide.addEventListener('click', () => medidas(!conMedidas)); vuelta.addEventListener('click', () => { aleja(); v.carga(); v.voltea(); }); acompana(foro, v); if (!calmado.matches) v.carga();
  // Cambiar de color no recarga la página: la misma prenda se tiñe y la dirección la acompaña.
  function pon(id) {
    if (id === p.id) return; p = prenda(id); cuerpo.dataset.prenda = id; v.tine(id); history.replaceState(history.state, '', new URL(`${id}/${location.search}`, new URL(`${RAIZ}tienda/`, document.baseURI))); document.title = `${p.nombre} ${p.color.toLowerCase()} | Alvento`;
    foro.setAttribute('aria-label', foro.getAttribute('aria-label').replace(/^.*? en 3D/, `${p.corto} ${p.color.toLowerCase()} en 3D`)); const z = $('.fotos'); z.className = `fotos${p.fotos.length === 3 ? ' tres' : ''}`; z.replaceChildren(...p.fotos.map(([f, alt]) => fotoDe(f, alt, '(max-width:860px) 94vw, 46vw'))); pinta();
  }
  function pinta() {
    const [boton, aclara] = accion(p, { talla, origen: foro, angulo: () => v.angulo, pide: () => { aviso('Elige primero tu talla.'); $('.tallas button', caja).focus(); } }), otras = p.tipo === 'hoodie' ? pantses() : hoodies();
    repinta(caja, h('p.ficha-precio', {}, precio(p)), tonos(p.tipo, p.id, pon), p.estado !== 'cerrado' && h('div.fila', {}, h('span', {}, 'Talla'), h('button.liga', { type: 'button', onclick: () => guia(p.tipo) }, 'Guía de tallas')), tallas(p, { elegida: talla, alElegir: t => { talla = t; ponTalla(p.tipo, t); } }), boton, h('p.nota', { role: 'status' }, aclara),
      h('div.botones', {}, h('button.boton.chico', { type: 'button', data: { corazon: p.id }, ariaPressed: 'false', onclick: () => tocaCorazon(p.id) }, icono('corazon', 18), 'Guardar'), h('button.boton.chico', { type: 'button', onclick: () => mandaPrenda(p.id) }, icono('mandar', 18), 'Mandar')));
    $('.completa').replaceChildren(...otras.filter(x => x.publicada).map(x => { const [a, b] = p.tipo === 'hoodie' ? [p.id, x.id] : [x.id, p.id]; return h('a.completa-fit', { href: `${RAIZ}fit/${rutaFit(a, b)}/` }, h('span.completa-foto', {}, h('img', { src: fotoFit(a, b), alt: '', loading: 'lazy', width: 720, height: 1080 })), h('strong', {}, `Con ${minus(x)}`), h('span', {}, precio(x))); })); pintaCorazones();
  }
  const frase = $('.ficha-drop'); if (frase) montaEstado(frase, (d, falta) => d.estado === 'abierto' ? '' : fraseDrop(d, falta));
  alCambiarDatos(pinta); addEventListener('alv:talla', () => { talla = miTalla(p.tipo) || talla; pinta(); }); addEventListener('alv:avisos', pinta);
}

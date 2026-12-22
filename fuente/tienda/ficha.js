// Catálogo, ficha, tallas y avisos.
import { $, h, icono, guarda, tel10 } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { PRENDAS, prenda, precio, ajustes, alCambiarDatos, miTalla, ponTalla, hoodies, pantses } from './datos.js';
import { pantalla, aviso, ocupa } from './ui.js';
import { agrega } from './bolsa.js';
import { giro, fotoGiro, vigila, anima, calma, acota, calmado, lento, VISTAS, FRENTE } from './peli.js';
import { tocaCorazon, pintaCorazones, mandaPrenda, rutaFit, acomoda } from './fit.js';
const RAIZ = document.documentElement.dataset.raiz;

export function avisame(id, t) {
  const p = id && prenda(id), n = h('input', { id: 'a-tel', type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, placeholder: '10 dígitos', value: guarda.lee('yo', {}).tel || '' }), mal = h('p.falla', { role: 'alert' }), b = h('button.boton.lleno', { type: 'submit' }, 'Avísame');
  const pan = pantalla({ titulo: p ? `Avísame de la ${t.talla}` : 'Avísame del siguiente drop', foco: '#a-tel', contenido: h('form.mandar', { novalidate: true, onsubmit: e => {
    e.preventDefault(); ocupa(b, async () => {
      mal.textContent = ''; if (!tel10(n.value)) { mal.textContent = explica({ clave: 'telefono_invalido' }); return; }
      try { await rpc('avisame', { p_telefono: n.value, p_variante: t?.id ?? null }); pan.cerrar(); aviso('Quedó anotado, te escribiremos por WhatsApp.'); } catch (x) { mal.textContent = explica(x); }
    });
  } }, h('p', {}, p ? `Te escribiremos por WhatsApp cuando vuelva el ${p.corto.toLowerCase()} ${p.color.toLowerCase()} en ${t.talla}.` : 'Te escribiremos por WhatsApp cuando salga.'), h('label', {}, 'Tu WhatsApp', n), mal, b) });
}
export function guia(tipo = 'hoodie') {
  const c = h('div.guia'), pinta = () => {
    const p = PRENDAS.find(x => x.tipo === tipo), mia = miTalla(tipo);
    c.replaceChildren(h('div.pestanas', { role: 'group', ariaLabel: 'Prenda' }, [['hoodie', 'Hoodie'], ['pants', 'Pants']].map(([k, n]) => h('button', { type: 'button', ariaPressed: String(k === tipo), onclick: () => { tipo = k; pinta(); } }, n))),
      h('p', {}, `Tu talla de ${p.corto.toLowerCase()}`), h('div.tallas', { role: 'group', ariaLabel: 'Tu talla' }, ['S', 'M', 'L', 'XL'].map(t => h('button', { type: 'button', ariaPressed: String(t === mia), onclick: () => { ponTalla(tipo, t); pinta(); } }, t))), h('p.nota', {}, mia ? 'La página la recordará en este dispositivo.' : 'Elígela una vez y la página la recordará.'),
      h('table', {}, h('caption', {}, 'Medidas de la talla M, con la prenda extendida'), h('tbody', {}, p.guia.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v))))), h('p.nota', {}, 'Las medidas de S, L y XL están por confirmarse. Compara la M con una prenda que ya te quede.'));
  }; pinta(); pantalla({ titulo: 'Guía de tallas', contenido: c });
}
export function tallas(p, { alElegir, elegida }) {
  return h('div.tallas', { role: 'group', ariaLabel: `Talla de ${p.nombre} ${p.color}` }, p.tallas.map(t => { const no = t.hay === false; return h('button', { type: 'button', className: no ? 'agotada' : '', ariaPressed: String(elegida === t.talla), ariaLabel: no ? `${t.talla}, agotada, avísame` : t.pocas ? `${t.talla}, quedan pocas` : t.talla, onclick: e => no ? avisame(p.id, t) : alElegir(t.talla, e.currentTarget) }, t.talla); }));
}

/* ── El drop: las cuatro prendas giran juntas mientras bajas ── */
export function montaDrop(sec) {
  const rejilla = $('.drop-fila', sec), estado = $('.drop-estado', sec); let reloj;
  const tarjetas = PRENDAS.map((p, i) => {
    const foro = h('a.foro', { href: `${RAIZ}tienda/${p.id}/`, ariaLabel: `Ver ${p.nombre} ${p.color}` }, h('img', { src: fotoGiro(p.id), alt: '', loading: 'lazy', decoding: 'async' })), pie = h('div.tarjeta-pie');
    const t = h('article.tarjeta', {}, foro, h('button.redondo.corazon', { type: 'button', data: { corazon: p.id }, ariaPressed: 'false', ariaLabel: `Guardar ${p.nombre} ${p.color} en tu lista`, onclick: () => tocaCorazon(p.id) }, icono('corazon')), pie);
    return Object.assign(t, { _p: p, _pie: pie, _g: giro(foro, p.id, { cupo: 10, chico: true }), _i: i, _x: 0, _foro: foro });
  });
  rejilla.replaceChildren(...tarjetas);
  function pinta() {
    for (const t of tarjetas) {
      const p = t._p, mia = miTalla(p.tipo), v = p.tallas.find(x => x.talla === mia); t.hidden = !p.publicada;
      t._pie.replaceChildren(h('h3', {}, h('a', { href: `${RAIZ}tienda/${p.id}/` }, p.corto, ' ', p.color.toLowerCase())), h('p.precio', {}, precio(p)),
        p.abierta ? tallas(p, { elegida: mia, alElegir: x => { ponTalla(p.tipo, x); agrega(p.id, x, 1, { origen: t._foro, angulo: t._g.angulo }); } }) : h('p.nota', {}, p.estado === 'proximo' ? 'Todavía no sale.' : 'Este drop ya cerró.'),
        mia && p.abierta && (v?.hay === false || v?.pocas) ? h('p.nota', {}, v.hay === false ? `Tu ${mia} está agotada, toca la talla y te avisamos.` : `Quedan pocas en tu ${mia}.`) : '');
    }
    pintaCorazones(); const d = ajustes.drops.at(-1); clearInterval(reloj); if (!d) { estado.textContent = ''; return; }
    const liga = h('button.liga', { type: 'button', onclick: () => avisame() }, d.estado === 'cerrado' ? 'Avísame del siguiente' : 'Avísame');
    if (d.estado === 'abierto') estado.replaceChildren(d.nota || 'Son renders 3D, arrástralos para girarlos. Toca una talla para agregarla.'); else if (d.estado === 'cerrado') estado.replaceChildren('Este drop ya cerró. ', liga);
    else {
      const cu = h('span.cuenta'), pone = () => { const s = d.abre ? Math.floor((new Date(d.abre) - Date.now()) / 1000) : -1; cu.textContent = !d.abre ? 'Este drop todavía no abre.' : s <= 0 ? 'Está por abrir, recarga la página.' : `Abre en ${s >= 86400 ? `${Math.floor(s / 86400)} d ` : ''}${Math.floor(s % 86400 / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s.`; };
      pone(); if (d.abre) reloj = setInterval(pone, 1000); estado.replaceChildren(cu, ' ', liga);
    }
  }
  alCambiarDatos(pinta); addEventListener('alv:talla', pinta);
  if (calmado.matches) return; let fuera = null;
  for (const t of tarjetas) { t._foro.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const c = t._foro.getBoundingClientRect(); t._x = acota((e.clientX - c.left) / c.width - .5, -.5, .5); } }); t._foro.addEventListener('pointerleave', () => { t._x = 0; }); }
  const paso = () => { for (const t of tarjetas) { if (t._g.usado || t.hidden) continue; const c = t._foro.getBoundingClientRect(), q = acota((c.top + c.height / 2) / innerHeight, -.3, 1.3) - .5; t._g.ve(FRENTE - q * VISTAS * .42 - t._x * VISTAS * .3 + t._i * 1.2); } };
  vigila(rejilla, { cerca: () => { if (!lento()) calma(() => { for (const t of tarjetas) if (!t.hidden) t._g.carga(); }); }, entra: () => { fuera ||= anima(paso); }, sale: () => { fuera?.(); fuera = null; for (const t of tarjetas) t._g.lector.suelta(); }, margen: '70% 0px' });
}

/** Ver la tela de cerca: un toque acerca ese punto y otro lo aleja. Acercada, el dedo la recorre y el ratón la sigue. */
function lupa(foro, alta) {
  let x = 50, y = 38, dedo = null, paseo = false; const k = 100 / (2.4 - 1), esta = () => foro.classList.contains('cerca'), cambia = async () => { if (!foro.classList.contains('en-alta')) await alta(); if (foro.classList.contains('en-alta')) foro.classList.toggle('cerca'); };
  const punto = (a, b) => { x = acota(a, 0, 100); y = acota(b, 0, 100); foro.style.setProperty('--x', `${x}%`); foro.style.setProperty('--y', `${y}%`); }, bajo = e => { const c = foro.getBoundingClientRect(); punto((e.clientX - c.left) / c.width * 100, (e.clientY - c.top) / c.height * 100); };
  foro.addEventListener('pointerdown', e => { paseo = false; if (e.pointerType === 'mouse' || !esta()) return; e.stopPropagation(); dedo = { x: e.clientX, y: e.clientY, n: 0 }; }, true);
  foro.addEventListener('pointermove', e => {
    if (dedo) { e.stopPropagation(); const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y; dedo.n += Math.abs(dx) + Math.abs(dy); paseo ||= dedo.n > 6; dedo.x = e.clientX; dedo.y = e.clientY; punto(x - dx / foro.clientWidth * k, y - dy / foro.clientHeight * k); }
    else if (e.pointerType === 'mouse' && !e.buttons && esta()) bajo(e);
  }, true);
  // El toque que la aleja se decide al levantar el dedo: después de un arrastre el clic no siempre llega.
  for (const t of ['pointerup', 'pointercancel']) foro.addEventListener(t, e => { if (!dedo) return; e.stopPropagation(); const toque = t === 'pointerup' && dedo.n <= 6; dedo = null; if (toque) { paseo = true; cambia(); } }, true);
  foro.addEventListener('click', e => { if (paseo) { paseo = false; return; } if (!esta()) bajo(e); cambia(); });
  foro.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!esta()) punto(50, 38); cambia(); } });
}

/* ── La página de cada prenda ── */
export function montaFicha() {
  const p = prenda(document.body.dataset.prenda), foro = $('.ficha-foro'), caja = $('.ficha-compra'), vuelta = $('.voltear'); let talla = miTalla(p.tipo);
  addEventListener('alv:sugiere', e => { talla = e.detail; pinta(); }, { once: true });
  const g = giro(foro, p.id, { cupo: 20, alta: true, alVoltear: l => { vuelta.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; } });
  vuelta.addEventListener('click', () => { g.carga(); g.voltea(); });
  lupa(foro, g.alta);
  // Al llegar da una vuelta completa: así se nota que se puede girar.
  if (!lento()) g.carga(); if (!calmado.matches && !lento()) { let ya = false; g.serie.alLlegar(() => { if (ya || g.usado || g.serie.hay < g.serie.n / 2) return; ya = true; g.ve(FRENTE - VISTAS, true); g.ve(FRENTE); }); }
  function pinta() {
    const v = p.tallas.find(t => t.talla === talla), no = v?.hay === false, otras = p.tipo === 'hoodie' ? pantses() : hoodies();
    const compra = !p.abierta ? [h('p', {}, p.publicada ? p.estado === 'proximo' ? 'Este drop todavía no abre.' : 'Este drop ya cerró.' : 'Esta prenda no está a la venta por ahora.'), h('button.boton.lleno', { type: 'button', onclick: () => avisame() }, 'Avísame del siguiente')]
      : [h('div.fila', {}, h('span', {}, 'Talla'), h('button.liga', { type: 'button', onclick: () => guia(p.tipo) }, 'Guía de tallas')), tallas(p, { elegida: talla, alElegir: t => { talla = t; ponTalla(p.tipo, t); pinta(); } }),
        h('p.nota', { role: 'status' }, no ? 'Esa talla está agotada.' : v?.pocas ? 'Quedan pocas en esta talla.' : v && v.hay === null ? 'La existencia de esta talla se confirma por WhatsApp.' : ''),
        h('button.boton.lleno', { type: 'button', onclick: () => { if (!talla) { aviso('Elige primero tu talla.'); $('.tallas button', caja).focus(); } else if (no) avisame(p.id, v); else agrega(p.id, talla, 1, { origen: foro, angulo: g.angulo }); } }, !talla ? 'Elige tu talla' : no ? 'Avísame' : 'Agregar a la bolsa')];
    caja.replaceChildren(h('p.ficha-precio', {}, precio(p)), h('div.colores', {}, PRENDAS.filter(x => x.tipo === p.tipo && x.publicada).map(x => h('a', { href: `${RAIZ}tienda/${x.id}/`, ariaCurrent: x === p ? 'true' : null }, h('i', { style: `background:${x.tono}` }), x.color))), ...compra,
      h('div.botones', {}, h('button.boton.chico', { type: 'button', data: { corazon: p.id }, ariaPressed: 'false', onclick: () => tocaCorazon(p.id) }, icono('corazon', 18), 'Guardar'), h('button.boton.chico', { type: 'button', onclick: () => mandaPrenda(p.id) }, icono('mandar', 18), 'Mandar')));
    $('.completa').replaceChildren(...otras.filter(x => x.publicada).map(x => { const [a, c] = p.tipo === 'hoodie' ? [p.id, x.id] : [x.id, p.id]; return h('a.completa-fit', { href: `${RAIZ}fit/${rutaFit(a, c)}/` }, h('span.completa-foto', {}, acomoda(h('img.pieza', { src: fotoGiro(c), alt: '', loading: 'lazy' }), c), acomoda(h('img.pieza', { src: fotoGiro(a), alt: '', loading: 'lazy' }), a)), h('strong', {}, `Con ${x.corto.toLowerCase()} ${x.color.toLowerCase()}`), h('span', {}, precio(x))); })); pintaCorazones();
  }
  alCambiarDatos(pinta); addEventListener('alv:talla', () => { talla = miTalla(p.tipo) || talla; pinta(); });
}

// Catálogo, ficha, tallas y avisos.
import { $, $$, h, icono, guarda, tel10 } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { PRENDAS, prenda, precio, ajustes, alCambiarDatos, miTalla, ponTalla, hoodies, pantses } from './datos.js';
import { pantalla, aviso, ocupa } from './ui.js';
import { agrega } from './bolsa.js';
import { escena, g, cuerpo, mueve, giraCon, hay3d, acota, suave, mezcla } from './escena.js';
import { viento, rafaga, calmado } from './viento.js';
import { tocaCorazon, pintaCorazones, mandaPrenda, fotoDe, rutaFit } from './fit.js';
const RAIZ = document.documentElement.dataset.raiz;

export function avisame(id, t) {
  const p = id && prenda(id), n = h('input', { id: 'a-tel', type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, placeholder: '10 dígitos', value: guarda.lee('yo', {}).tel || '' }), mal = h('p.falla', { role: 'alert' }), b = h('button.boton.lleno', { type: 'submit' }, 'Avísame');
  const pan = pantalla({ titulo: p ? `Avísame de la ${t.talla}` : 'Avísame del siguiente', foco: '#a-tel', contenido: h('form.mandar', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(b, async () => { mal.textContent = ''; if (!tel10(n.value)) { mal.textContent = explica({ clave: 'telefono_invalido' }); return; } try { await rpc('avisame', { p_telefono: n.value, p_variante: t?.id ?? null }); pan.cerrar(); aviso('Quedó anotado, te escribiremos por WhatsApp.'); } catch (x) { mal.textContent = explica(x); } }); } }, h('p', {}, p ? `Te escribiremos por WhatsApp cuando vuelva ${p.nombre} ${p.color.toLowerCase()} en ${t.talla}.` : 'Te escribiremos por WhatsApp cuando salga el siguiente drop.'), h('label', {}, 'Tu WhatsApp', n), mal, b) });
}
export function guia(tipo = 'hoodie') {
  const c = h('div.guia'), pinta = () => { const p = PRENDAS.find(x => x.tipo === tipo), mia = miTalla(tipo); c.replaceChildren(h('div.pestanas', { role: 'group', ariaLabel: 'Prenda' }, [['hoodie', 'Hoodie'], ['pants', 'Pants']].map(([k, n]) => h('button', { type: 'button', ariaPressed: String(k === tipo), onclick: () => { tipo = k; pinta(); } }, n))),
    h('p', {}, `Tu talla de ${p.corto.toLowerCase()}`), h('div.tallas', { role: 'group', ariaLabel: 'Tu talla' }, ['S', 'M', 'L', 'XL'].map(t => h('button', { type: 'button', ariaPressed: String(t === mia), onclick: () => { ponTalla(tipo, t); pinta(); } }, t))), h('p.nota', {}, mia ? 'La página la recordará en este teléfono.' : 'Elígela una vez y la página la recordará.'),
    h('table', {}, h('caption', {}, 'Medidas de la talla M, con la prenda extendida'), h('tbody', {}, p.guia.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v))))), h('p.nota', {}, 'Las medidas de S, L y XL están por confirmarse. Compara la M con una prenda que ya te quede.')); }; pinta(); pantalla({ titulo: 'Guía de tallas', contenido: c });
}
export function tallas(p, { alElegir, elegida }) {
  return h('div.tallas', { role: 'group', ariaLabel: `Talla de ${p.nombre} ${p.color}` }, p.tallas.map(t => { const no = t.hay === false; return h('button', { type: 'button', className: no ? 'agotada' : '', ariaPressed: String(elegida === t.talla), ariaLabel: no ? `${t.talla}, agotada, avísame` : t.pocas ? `${t.talla}, quedan pocas` : t.talla, onclick: e => no ? avisame(p.id, t) : alElegir(t.talla, e.currentTarget) }, t.talla); }));
}
export function montaDrop(sec) {
  const rejilla = $('.drop-fila', sec), estado = $('.drop-estado', sec), foros = [], cuerpos = {}; let reloj;
  const tarjetas = PRENDAS.map(p => { const foro = h('a.foro', { href: `${RAIZ}tienda/${p.id}/`, ariaLabel: `Ver ${p.nombre} ${p.color}` }, h('img.quieto', { src: `${RAIZ}img/prendas/${p.id}-frente-500.webp`, alt: '', loading: 'lazy' })); foros.push(foro); cuerpos[p.id] = cuerpo(p.id, { ligera: p.tipo === 'pants' ? .55 : p.id === 'hoodie-gris' ? .95 : .75 });
    const pie = h('div.tarjeta-pie'), t = h('article.tarjeta', {}, foro, h('button.redondo.corazon', { type: 'button', data: { corazon: p.id }, ariaPressed: 'false', ariaLabel: `Guardar ${p.nombre} ${p.color} en tu lista`, onclick: () => tocaCorazon(p.id) }, icono('corazon')), pie); t._p = p; t._pie = pie; return t; });
  rejilla.replaceChildren(...tarjetas);
  function pinta() {
    for (const t of tarjetas) { const p = t._p, mia = miTalla(p.tipo), v = p.tallas.find(x => x.talla === mia); t.hidden = !p.publicada; t._pie.replaceChildren(h('h3', {}, h('a', { href: `${RAIZ}tienda/${p.id}/` }, p.corto)), h('p', {}, p.color), h('p.precio', {}, precio(p)), p.abierta ? tallas(p, { elegida: mia, alElegir: (x) => { ponTalla(p.tipo, x); agrega(p.id, x, 1, { origen: $('.foro', t) }); } }) : h('p.nota', {}, p.estado === 'proximo' ? 'Sale en el siguiente drop.' : 'Este drop ya se fue.'), mia && p.abierta ? h('p.nota', {}, v?.hay === false ? `Tu ${mia} está agotada, toca la talla y te avisamos.` : v?.pocas ? `Quedan pocas en tu ${mia}.` : '') : ''); }
    pintaCorazones(); const d = ajustes.drops.at(-1); clearInterval(reloj); if (!d) { estado.textContent = ''; return; }
    if (d.estado === 'abierto') estado.replaceChildren(d.nota || 'Toca una talla y se va a tu bolsa.'); else if (d.estado === 'cerrado') estado.replaceChildren('Este drop ya se fue. ', h('button.liga', { type: 'button', onclick: () => avisame() }, 'Avísame del siguiente'));
    else { const cu = h('span.cuenta'); const pone = () => { const s = d.abre ? Math.floor((new Date(d.abre) - Date.now()) / 1000) : -1; cu.textContent = !d.abre ? 'Este drop todavía no abre.' : s <= 0 ? 'Está por abrir, recarga la página.' : `Abre en ${s >= 86400 ? `${Math.floor(s / 86400)} d ` : ''}${Math.floor(s % 86400 / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s.`; }; pone(); if (d.abre) reloj = setInterval(pone, 1000); estado.replaceChildren(cu, ' ', h('button.liga', { type: 'button', onclick: () => avisame() }, 'Avísame')); }
  }
  alCambiarDatos(pinta); addEventListener('alv:talla', pinta);
  const cerca = new Array(PRENDAS.length).fill(0);
  if (hay3d()) escena({ el: rejilla, pinta(gg, dt) {
    const cs = foros.map(f => f.getBoundingClientRect()), d = viento.dedo; let cual = -1; cs.forEach((c, i) => { if (d.x > c.left && d.x < c.right && d.y > c.top && d.y < c.bottom) cual = i; });
    cs.forEach((c, i) => {
      if (!c.width || c.bottom < -80 || c.top > innerHeight + 80) return; const p = PRENDAS[i], b = mueve(cuerpos[p.id], dt), al = p.tipo === 'pants' ? Math.min(c.height * .94, c.width * 1.95) : Math.min(c.height * .80, c.width * .98);
      cerca[i] += ((cual === i ? 1 : 0) - cerca[i]) * Math.min(1, dt * 5); let ap = 0; if (cual >= 0 && cual !== i && Math.abs(cs[cual].top - c.top) < 40) ap = Math.sign(i - cual) * 14 / Math.abs(i - cual); b.empuja = mezcla(b.empuja || 0, ap, Math.min(1, dt * 4));
      b.meta = cual === i ? acota((d.x - c.left - c.width / 2) / c.width, -.5, .5) * 1.1 : 0; const k = cerca[i], x = c.left + c.width / 2 + b.x * .35 + b.empuja, y = c.top + c.height * .49 + b.y * .4 - k * 8;
      g.sombra(b, { x: x + 6, y: c.top + c.height * .97, ancho: al * (p.tipo === 'pants' ? .42 : .74) * (1 - k * .08), alto: 34, fuerza: .40 - k * .1 }); g.prenda(b, { x, y, alto: al * (1 + k * .04), chica: c.width * devicePixelRatio < 560 });
    });
  } });
}
export function montaFicha() {
  const p = prenda(document.body.dataset.prenda), foro = $('.ficha-foro'), caja = $('.ficha-compra'), b = cuerpo(p.id, { ligera: p.tipo === 'pants' ? .5 : .7 }); let talla = miTalla(p.tipo); addEventListener('alv:sugiere', e => { talla = e.detail; pinta(); }, { once: true });
  const vuelta = $('.voltear'); let gira = null;
  if (hay3d()) { gira = giraCon(foro, b, { alCambiar: l => { if (vuelta) vuelta.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; } }); escena({ el: foro, pinta(gg, dt, c) { mueve(b, dt); const al = p.tipo === 'pants' ? Math.min(c.height * .90, c.width * 1.9) : Math.min(c.height * .80, c.width * .92); g.sombra(b, { x: c.left + c.width / 2 + b.x, y: c.top + c.height * .955, ancho: al * (p.tipo === 'pants' ? .42 : .8), alto: 50, fuerza: .46 }); g.prenda(b, { x: c.left + c.width / 2 + b.x * .7, y: c.top + c.height * .48 + b.y * .7, alto: al }); } }); }
  if (vuelta) { if (p.tipo === 'pants' || !hay3d()) vuelta.hidden = true; vuelta.addEventListener('click', () => { gira?.voltea(); rafaga(.5); }); }
  function pinta() {
    const v = p.tallas.find(t => t.talla === talla), no = v?.hay === false, otras = p.tipo === 'hoodie' ? pantses() : hoodies();
    caja.replaceChildren(...[h('p.ficha-precio', {}, precio(p)), h('div.colores', {}, PRENDAS.filter(x => x.tipo === p.tipo && x.publicada).map(x => h('a', { href: `${RAIZ}tienda/${x.id}/`, ariaCurrent: x === p ? 'true' : null }, h('i', { style: `background:${x.tono}` }), x.color))),
      p.abierta ? [h('div.fila', {}, h('span', {}, 'Talla'), h('button.liga', { type: 'button', onclick: () => guia(p.tipo) }, 'Guía de tallas')), tallas(p, { elegida: talla, alElegir: t => { talla = t; ponTalla(p.tipo, t); pinta(); } }), h('p.nota', { role: 'status' }, no ? 'Esa talla está agotada.' : v?.pocas ? 'Quedan pocas en esta talla.' : v && v.hay === null ? 'La existencia de esta talla se confirma por WhatsApp.' : ''), h('button.boton.lleno', { type: 'button', onclick: () => !talla ? (aviso('Elige primero tu talla.'), $('.tallas button', caja).focus()) : no ? avisame(p.id, v) : agrega(p.id, talla, 1, { origen: foro }) }, !talla ? 'Elige tu talla' : no ? 'Avísame' : 'Agregar a la bolsa')]
        : [h('p', {}, p.publicada ? p.estado === 'proximo' ? 'Este drop todavía no abre.' : 'Este drop ya se fue.' : 'Esta prenda no está a la venta por ahora.'), h('button.boton.lleno', { type: 'button', onclick: () => avisame() }, 'Avísame del siguiente')],
      h('div.botones', {}, h('button.boton.chico', { type: 'button', data: { corazon: p.id }, ariaPressed: 'false', onclick: () => tocaCorazon(p.id) }, icono('corazon', 18), 'Guardar'), h('button.boton.chico', { type: 'button', onclick: () => mandaPrenda(p.id) }, icono('mandar', 18), 'Mandar'))].flat());
    $('.completa').replaceChildren(...otras.filter(x => x.publicada).map(x => { const [a, c] = p.tipo === 'hoodie' ? [p.id, x.id] : [x.id, p.id]; return h('a.completa-fit', { href: `${RAIZ}fit/${rutaFit(a, c)}/` }, h('span.completa-foto', {}, h('img', { src: `${RAIZ}img/prendas/${c}-frente-500.webp`, alt: '', loading: 'lazy' }), h('img', { src: `${RAIZ}img/prendas/${a}-frente-500.webp`, alt: '', loading: 'lazy' })), h('strong', {}, `Con ${x.corto.toLowerCase()} ${x.color.toLowerCase()}`), h('span', {}, precio(x))); })); pintaCorazones();
  }
  alCambiarDatos(pinta); addEventListener('alv:talla', () => { talla = miTalla(p.tipo) || talla; pinta(); });
}

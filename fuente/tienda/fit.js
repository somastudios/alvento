// Arma tu fit: hoodie y pants flotan sobre un cuerpo que no se ve. Para cambiar,
// una ráfaga se lleva uno y trae el otro. También la lista y los regalos.
import { $, $$, h, icono, guarda, nombreLimpio } from '../comun/dom.js';
import { rpc } from '../comun/base.js';
import { PRENDAS, prenda, hoodies, pantses, precio, FOTO_FIT, miTalla, ponTalla, alCambiarDatos, listo } from './datos.js';
import { escena, g, cuerpo, mueve, acota, suave, vista, hay3d, despierta } from './escena.js';
import { viento, rafaga, calmado } from './viento.js';
import { pantalla, aviso, comparte, ocupa } from './ui.js';
import { agrega } from './bolsa.js';
const RAIZ = document.documentElement.dataset.raiz, sitio = () => new URL(RAIZ, location.href).href;
const TALLAS = ['S', 'M', 'L', 'XL'];
export const fotoDe = (n, alt = '', sizes = '100vw') => h('picture', {}, h('source', { type: 'image/avif', srcset: `${RAIZ}img/fotos/${n}-768.avif 768w`, sizes }), h('img', { src: `${RAIZ}img/fotos/${n}-768.webp`, alt, loading: 'lazy', decoding: 'async' }));

/* ── Mandar ── */
export function manda({ ruta, titulo, texto }) {
  const n = h('input', { maxLength: 24, autocomplete: 'given-name', value: guarda.lee('yo', {}).nombre || '', id: 'm-nombre' }), u = () => { const x = new URL(ruta, sitio()), v = nombreLimpio(n.value); if (v) x.searchParams.set('de', v); return x.href; };
  const p = pantalla({ titulo, foco: '#m-nombre', contenido: h('form.mandar', { onsubmit: e => { e.preventDefault(); comparte({ texto, url: u() }).then(r => r && p.cerrar()); } }, h('p', {}, 'Llegará envuelto y el viento lo abrirá con tu nombre.'), h('label', {}, '¿De parte de quién?', n), h('button.boton.lleno', { type: 'submit' }, icono('mandar', 18), 'Mandar'), h('p.nota', {}, 'Tu nombre viaja en el enlace, si lo dejas vacío llegará sin firma.')) });
}
export const mandaPrenda = id => { const p = prenda(id), t = miTalla(p.tipo); manda({ ruta: `tienda/${id}/${t ? `?t=${t}` : ''}`, titulo: 'Manda esta prenda', texto: `${p.nombre} ${p.color.toLowerCase()}, de ALVENTO.` }); };

/* ── Lista ── */
let lista = guarda.lee('lista', []).filter(x => prenda(x.id)), fits = guarda.lee('fits', []).filter(f => prenda(f.a) && prenda(f.b));
const guardaLista = () => { guarda.pon('lista', lista); guarda.pon('fits', fits); pintaCorazones(); dispatchEvent(new Event('alv:lista')); };
export function pintaCorazones() { for (const b of $$('[data-corazon]')) { const on = lista.some(x => x.id === b.dataset.corazon); b.setAttribute('aria-pressed', on); } const n = lista.length + fits.length; for (const e of $$('[data-cuenta-lista]')) { e.textContent = n; e.hidden = !n; } }
export function tocaCorazon(id) { const esta = lista.some(x => x.id === id); lista = esta ? lista.filter(x => x.id !== id) : [...lista, { id, talla: miTalla(prenda(id).tipo) }]; guardaLista(); rafaga(.4); aviso(esta ? 'Se quitó de tu lista.' : 'Se guardó en tu lista.', esta ? null : ['Ver lista', () => abreLista()]); }
export const codLista = l => l.map(x => x.id + (x.talla ? `.${x.talla}` : '')).join(',');
export const leeLista = s => [...new Map(String(s || '').split(',').slice(0, 12).map(x => x.split('.')).filter(([id, t]) => prenda(id) && (!t || TALLAS.includes(t))).map(([id, talla]) => [id, { id, talla: talla || null }])).values()];
export function abreLista(ajena = null) {
  const c = h('div.lista'); const items = () => ajena || lista;
  const pinta = () => {
    const it = items(); if (!it.length && (ajena || !fits.length)) { c.replaceChildren(h('div.vacio', {}, h('p', {}, 'Todavía no guardas nada, toca el corazón en la prenda que quieras.'))); return; }
    c.replaceChildren(...[h('ul.bolsa-lista', {}, it.map(x => { const p = prenda(x.id); return h('li', {}, h('a.mini', { href: `${RAIZ}tienda/${x.id}/` }, h('img', { src: `${RAIZ}img/prendas/${x.id}-frente-500.webp`, alt: '' })), h('div', {}, h('strong', {}, p.nombre), h('span', {}, p.color), h('span.precio', {}, precio(p)), h('div.tallas.chicas', { role: 'group', ariaLabel: `Talla de ${p.nombre} ${p.color}` }, p.tallas.map(t => h('button', { type: 'button', ariaPressed: String(x.talla === t.talla), className: t.hay === false ? 'agotada' : '', disabled: t.hay === false, onclick: () => { x.talla = x.talla === t.talla ? null : t.talla; if (!ajena) guardaLista(); pinta(); } }, t.talla)))), h('div.acciones', {}, h('button.redondo', { type: 'button', ariaLabel: `Agregar ${p.nombre} ${p.color} a la bolsa`, onclick: () => x.talla ? agrega(x.id, x.talla) : aviso('Elige primero la talla.') }, icono('bolsa', 20)), !ajena && h('button.redondo', { type: 'button', ariaLabel: `Quitar ${p.nombre} ${p.color} de la lista`, onclick: () => { tocaCorazon(x.id); pinta(); } }, icono('cerrar', 18)))); })),
      !ajena && fits.length ? h('div', {}, h('h3', {}, 'Fits guardados'), h('ul.fits-guardados', {}, fits.map(f => h('li', {}, h('a', { href: `${RAIZ}fit/${rutaFit(f.a, f.b)}/` }, h('img', { src: `${RAIZ}img/prendas/${f.a}-frente-500.webp`, alt: '' }), h('img', { src: `${RAIZ}img/prendas/${f.b}-frente-500.webp`, alt: '' }), h('span', {}, f.nombre || `${prenda(f.a).color} con ${prenda(f.b).color.toLowerCase()}`)), h('button.redondo', { type: 'button', ariaLabel: 'Quitar fit', onclick: () => { fits = fits.filter(x => x !== f); guardaLista(); pinta(); } }, icono('cerrar', 18)))))) : null,
      ajena ? h('button.boton.lleno', { type: 'button', onclick: () => { for (const x of ajena) if (!lista.some(y => y.id === x.id)) lista.push(x); guardaLista(); aviso('Se guardó en tu lista.'); } }, 'Guardar en mi lista') : lista.length ? h('button.boton.lleno', { type: 'button', onclick: () => manda({ ruta: `?lista=${codLista(lista)}`, titulo: 'Manda tu lista', texto: 'Esta es mi lista de ALVENTO, por si no sabes qué regalarme.' }) }, icono('mandar', 18), 'Mandar mi lista') : null].filter(Boolean));
  };
  pinta(); pantalla({ titulo: ajena ? 'La lista que te mandaron' : 'Tu lista', clase: 'lado', contenido: c });
}

/* ── El fit ── */
export const rutaFit = (a, b) => `${a.replace('hoodie-', '')}-${b.replace('pants-', '')}`;
export function deRuta(r) { const m = /^(negro|gris)-(negro|gris)$/.exec(r || ''); return m ? [`hoodie-${m[1]}`, `pants-${m[2]}`] : null; }
export function montaFit(sec, inicio) {
  const foro = $('.fit-foro', sec), panel = $('.fit-panel', sec); let [a, b] = inicio || ['hoodie-negro', 'pants-negro'], titulo = null;
  const cue = { a: { id: a, c: cuerpo(a, { ligera: .55 }), k: 1, sale: null }, b: { id: b, c: cuerpo(b, { ligera: .45 }), k: 1, sale: null } };
  const cambia = (slot, id, dir = 1) => { const s = cue[slot]; if (s.id === id) return; s.sale = { c: s.c, k: 0, dir }; s.id = id; s.c = cuerpo(id, { ligera: slot === 'a' ? .55 : .45 }); s.k = 0; s.dir = dir; if (slot === 'a') a = id; else b = id; titulo = null; rafaga(1.1, dir); pinta(); };
  const pasa = (slot, d) => { const l = slot === 'a' ? hoodies() : pantses(), i = l.findIndex(p => p.id === (slot === 'a' ? a : b)); cambia(slot, l[(i + d + l.length) % l.length].id, d); };
  sec.addEventListener('alv:fit', e => { const { arriba, abajo, nombre, mensaje } = e.detail; if (prenda(arriba)?.tipo === 'hoodie') cambia('a', arriba, 1); if (prenda(abajo)?.tipo === 'pants') cambia('b', abajo, -1); titulo = nombre ? { nombre, mensaje } : null; pinta(); });
  function pinta() {
    const pa = prenda(a), pb = prenda(b), foto = FOTO_FIT[`${a}+${b}`];
    const fila = (slot, p) => { const t = miTalla(p.tipo); return h('div.fit-fila', {}, h('div.fit-cual', {}, h('button.redondo', { type: 'button', ariaLabel: `Cambiar ${p.corto.toLowerCase()}, anterior`, onclick: () => pasa(slot, -1) }, icono('izq')), h('div', {}, h('strong', {}, p.corto), h('span', { ariaLive: 'polite' }, `${p.color}, ${precio(p).toLowerCase()}`)), h('button.redondo', { type: 'button', ariaLabel: `Cambiar ${p.corto.toLowerCase()}, siguiente`, onclick: () => pasa(slot, 1) }, icono('der'))),
      h('div.tallas', { role: 'group', ariaLabel: `Talla de ${p.corto}` }, p.tallas.map(x => h('button', { type: 'button', ariaPressed: String(t === x.talla), disabled: x.hay === false, className: x.hay === false ? 'agotada' : '', ariaLabel: x.hay === false ? `${x.talla}, agotada` : x.talla, onclick: () => { ponTalla(p.tipo, x.talla); } }, x.talla)))); };
    const guardado = fits.some(f => f.a === a && f.b === b);
    panel.replaceChildren(titulo ? h('div.fit-titulo', {}, h('h3', {}, titulo.nombre), titulo.mensaje && h('p', {}, titulo.mensaje)) : '', fila('a', pa), fila('b', pb),
      h('div.botones', {}, h('button.boton.lleno', { type: 'button', onclick: e => { const ta = miTalla('hoodie'), tb = miTalla('pants'); if (!ta || !tb) { aviso('Elige tu talla de hoodie y de pants.'); return; } const x = agrega(a, ta, 1, { origen: foro, calla: true }), y = x && agrega(b, tb, 1, { calla: true }); if (x && y) aviso('Tu fit ya está en la bolsa.'); } }, 'Agregar los dos'),
        h('button.boton', { type: 'button', onclick: () => { const l = PRENDAS.map(p => p.id), o = [['hoodie-negro', 'pants-gris'], ['hoodie-gris', 'pants-negro'], ['hoodie-negro', 'pants-negro'], ['hoodie-gris', 'pants-gris']].filter(([x, y]) => x !== a || y !== b), [x, y] = o[Math.floor(Math.random() * o.length)]; cambia('a', x, 1); cambia('b', y, -1); } }, icono('viento', 18), 'Que el viento traiga otra')),
      h('div.botones', {}, h('button.boton.chico', { type: 'button', ariaPressed: String(guardado), onclick: () => { fits = guardado ? fits.filter(f => f.a !== a || f.b !== b) : [...fits, { a, b, nombre: titulo?.nombre }]; guardaLista(); aviso(guardado ? 'Se quitó de tu lista.' : 'Tu fit se guardó en tu lista.'); pinta(); } }, icono('corazon', 18), guardado ? 'Guardado' : 'Guardar'), h('button.boton.chico', { type: 'button', onclick: () => manda({ ruta: `fit/${rutaFit(a, b)}/`, titulo: 'Manda este fit', texto: 'Mira este fit de ALVENTO.' }) }, icono('mandar', 18), 'Mandar')),
      foto ? h('figure.fit-foto', {}, fotoDe(foto, `Hoodie y pants ${pa.color.toLowerCase()} puestos`, '160px'), h('figcaption', {}, 'Así se ve puesto.')) : '');
    const resp = $('.fit-quieto', foro); resp?.replaceChildren(h('img', { src: `${RAIZ}img/prendas/${b}-frente-500.webp`, alt: '' }), h('img', { src: `${RAIZ}img/prendas/${a}-frente-500.webp`, alt: '' }));
  }
  // Deslizar: arriba cambia el hoodie, abajo el pants.
  let x0 = null; foro.addEventListener('pointerdown', e => { x0 = [e.clientX, e.clientY]; }); foro.addEventListener('pointerup', e => { if (!x0) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; const c = foro.getBoundingClientRect(), y = (x0[1] - c.top) / c.height; x0 = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) pasa(y < .5 ? 'a' : 'b', dx > 0 ? 1 : -1); }); foro.addEventListener('pointercancel', () => { x0 = null; });
  foro.tabIndex = 0; foro.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pasa(e.shiftKey ? 'b' : 'a', e.key === 'ArrowRight' ? 1 : -1); } });
  alCambiarDatos(pinta); addEventListener('alv:talla', pinta);
  if (hay3d()) escena({ el: foro, pinta(gg, dt, c) {
    const W = innerWidth, alto = Math.min(c.height * .96, c.width * 1.5), cx = c.left + c.width / 2, y0 = c.top + (c.height - alto) / 2, aH = alto * .50, bH = alto * .62;
    const pone = (s, y, al) => {
      if (s.sale) { s.sale.k += dt * 1.5; const k = s.sale.k, e = k * k; mueve(s.sale.c, dt); s.sale.c.ladeo += dt * s.sale.dir * 2.4 * k; s.sale.c.giro += dt * 5 * k * s.sale.dir; if (k < 1.1) g.prenda(s.sale.c, { x: cx + s.sale.dir * e * W * .8, y: y - e * alto * .35, alto: al, alfa: 1 - suave(.6, 1.05, k) }); else s.sale = null; }
      s.k = Math.min(1, s.k + dt * 1.25); const q = calmado.matches ? 0 : (1 - s.k) ** 3, bb = mueve(s.c, dt); g.prenda(bb, { x: cx + bb.x * .5 - (s.dir || 1) * q * W * .7, y: y + bb.y * .5 + q * alto * .25, alto: al, alfa: suave(0, .3, s.k + (s.dir ? 0 : 1)) });
    };
    g.sombra(cue.b.c, { x: cx + viento.x * 20, y: y0 + alto * .985, ancho: alto * .5, alto: 44, fuerza: .5 }); pone(cue.b, y0 + alto - bH / 2 - alto * .02, bH); pone(cue.a, y0 + aH / 2, aH);
  } });
}

/* ── El viento te trajo algo ── */
export function regalo(de, { titulo, abre }) {
  const datos = { p: 0, abriendo: false }, foro = h('div.regalo-foro'), firma = de && h('p.de', {}, 'De parte de ', h('strong', {}, de), '.');
  const boton = h('button.boton.lleno', { type: 'button', onclick: () => suelta() }, 'Abrir');
  const pan = pantalla({ titulo: 'El viento te trajo algo', clase: 'llena', capa: 'regalo', contenido: h('div.regalo', {}, foro, h('div.regalo-texto', {}, firma, h('p', {}, titulo), boton)), alCerrar: () => { fuera?.(); if (abre) setTimeout(abre, 160); } });
  const ids = titulo && datos; let fuera = null; boton.focus();
  function suelta() { if (datos.abriendo) return; datos.abriendo = true; boton.disabled = true; rafaga(1.5, 1); if (!hay3d() || calmado.matches) setTimeout(pan.cerrar, 250); }
  if (hay3d()) { foro.addEventListener('click', suelta); fuera = escena({ el: foro, capa: 'regalo', pinta(gg, dt, c) {
    if (datos.abriendo) { datos.p += dt * .62; if (datos.p > 1.08) { datos.p = -99; pan.cerrar(); } }
    if (datos.p < 0) return; const s = Math.min(c.height, c.width) * .92, y = c.top + c.height * .52 + Math.sin(viento.t * 1.1) * 9;
    g.tela({ modo: 3, x: c.left + c.width / 2 + viento.x * 14, y, w: s, h: s, p: datos.p, tono: [.80, .56, .33] });
  } }); }
}
/** Lo que trae el enlace: prenda, fit, lista u outfit del equipo. */
export async function abreEnlace() {
  const q = new URLSearchParams(location.search), de = nombreLimpio(q.get('de')), l = leeLista(q.get('lista')), o = q.get('outfit'), pag = document.body.dataset;
  const t = q.get('t'); if (pag.prenda && TALLAS.includes(t)) dispatchEvent(new CustomEvent('alv:sugiere', { detail: t }));
  if (l.length) { de ? regalo(de, { titulo: 'Es su lista, por si no sabes qué regalar.', abre: () => abreLista(l) }) : abreLista(l); return true; }
  if (/^[a-z0-9-]{3,40}$/.test(o || '')) { try { const r = await rpc('outfit', { p_id: o }), sec = $('#fit'); if (r && sec) { const va = () => { sec.dispatchEvent(new CustomEvent('alv:fit', { detail: r })); sec.scrollIntoView({ behavior: calmado.matches ? 'auto' : 'smooth' }); }; regalo('', { titulo: `${r.nombre}. ${r.mensaje || 'Un fit que armó ALVENTO.'}`, abre: va }); return true; } } catch { aviso('No se pudo abrir ese outfit, pero puedes armar el tuyo.'); } return false; }
  if (de && (pag.prenda || pag.fit)) { regalo(de, { titulo: pag.prenda ? 'Una prenda que le recordó a ti.' : 'Un fit completo, pensado para ti.' }); return true; }
  return false;
}

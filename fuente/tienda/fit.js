// Arma tu fit: dos películas con la misma cámara, una encima de la otra. Al cambiar
// una prenda todo da la vuelta y regresa con la otra puesta. También la lista y los regalos.
import { $, $$, h, icono, guarda, nombreLimpio } from '../comun/dom.js';
import { rpc } from '../comun/base.js';
import { PRENDAS, prenda, hoodies, pantses, precio, FOTO_FIT, miTalla, ponTalla, alCambiarDatos } from './datos.js';
import { serie, lector, mando, reposo, rutaGiro, fotoGiro, anima, vigila, calmado, lento, VISTAS, FRENTE } from './peli.js';
import { pantalla, aviso, comparte } from './ui.js';
import { manta } from './intro.js';
import { agrega } from './bolsa.js';
const RAIZ = document.documentElement.dataset.raiz, sitio = () => new URL(RAIZ, location.href).href;
const TALLAS = ['S', 'M', 'L', 'XL'];
/* global __CAJAS__ */
/** Qué parte del cuadro ocupa cada prenda: lo escribe el generador al leer las películas. */
export const CAJAS = __CAJAS__;
export function acomoda(el, id) { const c = CAJAS[id]; if (c) el.style.cssText += `;left:${c[0] * 100}%;top:${c[1] * 100}%;width:${(c[2] - c[0]) * 100}%;height:${(c[3] - c[1]) * 100}%`; return el; }
export const fotoDe = (n, alt = '', sizes = '100vw') => h('picture', {}, h('source', { type: 'image/avif', srcset: `${RAIZ}img/fotos/${n}-768.avif 768w`, sizes }), h('img', { src: `${RAIZ}img/fotos/${n}-768.webp`, alt, loading: 'lazy', decoding: 'async' }));

/* ── Mandar ── */
export function manda({ ruta, titulo, texto }) {
  const n = h('input', { maxLength: 24, autocomplete: 'given-name', value: guarda.lee('yo', {}).nombre || '', id: 'm-nombre' }), u = () => { const x = new URL(ruta, sitio()), v = nombreLimpio(n.value); if (v) x.searchParams.set('de', v); return x.href; };
  const p = pantalla({ titulo, foco: '#m-nombre', contenido: h('form.mandar', { onsubmit: e => { e.preventDefault(); comparte({ texto, url: u() }).then(r => r && p.cerrar()); } }, h('p', {}, 'Se abrirá tapado con una manta y con tu nombre.'), h('label', {}, '¿De parte de quién?', n), h('button.boton.lleno', { type: 'submit' }, icono('mandar', 18), 'Mandar'), h('p.nota', {}, 'Si lo dejas vacío, llegará sin nombre.')) });
}
export const mandaPrenda = id => { const p = prenda(id), t = miTalla(p.tipo); manda({ ruta: `tienda/${id}/${t ? `?t=${t}` : ''}`, titulo: `Manda este ${p.corto.toLowerCase()}`, texto: `Mira este ${p.corto.toLowerCase()} de Alvento.` }); };

/* ── Lista ── */
let lista = guarda.lee('lista', []).filter(x => prenda(x.id)), fits = guarda.lee('fits', []).filter(f => prenda(f.a) && prenda(f.b));
const guardaLista = () => { guarda.pon('lista', lista); guarda.pon('fits', fits); pintaCorazones(); dispatchEvent(new Event('alv:lista')); };
export function pintaCorazones() { for (const b of $$('[data-corazon]')) { const on = lista.some(x => x.id === b.dataset.corazon); b.setAttribute('aria-pressed', on); } const n = lista.length + fits.length; for (const e of $$('[data-cuenta-lista]')) { e.textContent = n; e.hidden = !n; } }
export function tocaCorazon(id) { const esta = lista.some(x => x.id === id); lista = esta ? lista.filter(x => x.id !== id) : [...lista, { id, talla: miTalla(prenda(id).tipo) }]; guardaLista(); aviso(esta ? 'Se quitó de tu lista.' : 'Se guardó en tu lista.', esta ? null : ['Ver lista', () => abreLista()]); }
export const codLista = l => l.map(x => x.id + (x.talla ? `.${x.talla}` : '')).join(',');
export const leeLista = s => [...new Map(String(s || '').split(',').slice(0, 12).map(x => x.split('.')).filter(([id, t]) => prenda(id) && (!t || TALLAS.includes(t))).map(([id, talla]) => [id, { id, talla: talla || null }])).values()];
export function abreLista(ajena = null) {
  const c = h('div.lista'), items = () => ajena || lista;
  const fila = x => {
    const p = prenda(x.id), tallas = p.tallas.map(t => h('button', { type: 'button', ariaPressed: String(x.talla === t.talla), className: t.hay === false ? 'agotada' : '', disabled: t.hay === false, onclick: () => { x.talla = x.talla === t.talla ? null : t.talla; if (!ajena) guardaLista(); pinta(); } }, t.talla));
    return h('li', {}, h('a.mini', { href: `${RAIZ}tienda/${x.id}/` }, h('img', { src: fotoGiro(x.id), alt: '' })), h('div', {}, h('strong', {}, `${p.corto} ${p.color.toLowerCase()}`), h('span.precio', {}, precio(p)), h('div.tallas.chicas', { role: 'group', ariaLabel: `Talla de ${p.nombre} ${p.color}` }, tallas)),
      h('div.acciones', {}, h('button.redondo', { type: 'button', ariaLabel: `Agregar ${p.nombre} ${p.color} a la bolsa`, onclick: () => x.talla ? agrega(x.id, x.talla) : aviso('Elige primero la talla.') }, icono('bolsa', 20)), !ajena && h('button.redondo', { type: 'button', ariaLabel: `Quitar ${p.nombre} ${p.color} de la lista`, onclick: () => { tocaCorazon(x.id); pinta(); } }, icono('cerrar', 18))));
  };
  const pinta = () => {
    const it = items(); if (!it.length && (ajena || !fits.length)) { c.replaceChildren(h('div.vacio', {}, h('p', {}, 'Todavía no guardas nada, toca el corazón en la prenda que quieras.'))); return; }
    const guardados = !ajena && fits.length ? h('div', {}, h('h3', {}, 'Fits guardados'), h('ul.fits-guardados', {}, fits.map(f => h('li', {}, h('a', { href: `${RAIZ}fit/${rutaFit(f.a, f.b)}/` }, h('span.mini-fit', {}, acomoda(h('img', { src: fotoGiro(f.b), alt: '' }), f.b), acomoda(h('img', { src: fotoGiro(f.a), alt: '' }), f.a)), h('span', {}, f.nombre || `${prenda(f.a).color} con ${prenda(f.b).color.toLowerCase()}`)), h('button.redondo', { type: 'button', ariaLabel: 'Quitar fit', onclick: () => { fits = fits.filter(x => x !== f); guardaLista(); pinta(); } }, icono('cerrar', 18)))))) : null;
    const boton = ajena ? h('button.boton.lleno', { type: 'button', onclick: () => { for (const x of ajena) if (!lista.some(y => y.id === x.id)) lista.push(x); guardaLista(); aviso('Se guardó en tu lista.'); } }, 'Guardar en mi lista') : lista.length ? h('button.boton.lleno', { type: 'button', onclick: () => manda({ ruta: `?lista=${codLista(lista)}`, titulo: 'Manda tu lista', texto: 'Esta es mi lista de Alvento.' }) }, icono('mandar', 18), 'Mandar mi lista') : null;
    c.replaceChildren(...[it.length ? h('ul.bolsa-lista', {}, it.map(fila)) : null, guardados, boton].filter(Boolean));
  };
  pinta(); pantalla({ titulo: ajena ? 'La lista que te mandaron' : 'Tu lista', clase: 'lado', contenido: c });
}

/* ── El fit ── */
export const rutaFit = (a, b) => `${a.replace('hoodie-', '')}-${b.replace('pants-', '')}`;
export function deRuta(r) { const m = /^(negro|gris)-(negro|gris)$/.exec(r || ''); return m ? [`hoodie-${m[1]}`, `pants-${m[2]}`] : null; }
export function montaFit(sec, inicio) {
  const foro = $('.fit-foro', sec), panel = $('.fit-panel', sec); let [a, b] = inicio || ['hoodie-negro', 'pants-gris'], titulo = null, seVe = false, quitaVuelta = null;
  const capas = { a: null, b: null }, imgs = { a: h('img.pieza', { alt: '' }), b: h('img.pieza', { alt: '' }) }; foro.replaceChildren(imgs.b, imgs.a); imgs.a.style.zIndex = 2; imgs.b.style.zIndex = 1;
  const alta = reposo(foro, (i, id) => { i.className = 'alta pieza'; i.style.zIndex = id === a ? 2 : 1; acomoda(i, id); }), posa = k => { if (capas.a?.l.lienzo.isConnected && capas.b?.l.lienzo.isConnected) alta.pon([b, a], k); };
  const m = mando(foro, { alMover: k => { alta.quita(); for (const c of Object.values(capas)) c?.l.ve(k); }, alPosar: posa, alTocar: () => carga() });
  const fija = (slot, id) => { imgs[slot].src = fotoGiro(id); acomoda(imgs[slot], id); };
  function capa(slot, id) { // el giro de una prenda, listo para tomar su lugar
    const s = serie(rutaGiro(id)), l = lector(s, { gira: true, guarda: 14 }); l.lienzo.className = 'peli pieza'; l.lienzo.style.zIndex = slot === 'a' ? 2 : 1; acomoda(l.lienzo, id); s.baja(); l.ve(m.angulo); return { id, l, s };
  }
  function pon(slot, c) { const vieja = capas[slot]; capas[slot] = c; c.l.ve(m.angulo); c.l.alPintar(() => { if (!c.l.lienzo.isConnected && capas[slot] === c) { foro.append(c.l.lienzo); imgs[slot].style.visibility = 'hidden'; vieja?.l.quita(); if (m.quieto && !quitaVuelta) m.posa(); } }); }
  const carga = () => { if (lento() && !m.usado) return; for (const [slot, id] of [['a', a], ['b', b]]) if (capas[slot]?.id !== id) pon(slot, capa(slot, id)); };
  /** Da una vuelta completa y a medio camino, de espaldas y a toda velocidad, cambia la prenda. */
  function vuelta(cambios, dir) {
    for (const [slot, id] of cambios) fija(slot, id); if (calmado.matches || !seVe || lento()) { for (const c of ['a', 'b']) if (capas[c]) { capas[c].l.quita(); capas[c] = null; imgs[c].style.visibility = ''; } if (seVe) carga(); return; }
    const nuevas = cambios.map(([slot, id]) => [slot, capa(slot, id)]); let t = 0, hecho = false; quitaVuelta?.(); const de = m.angulo, a1 = FRENTE + Math.round((de - FRENTE) / (VISTAS / 8)) * (VISTAS / 8) + dir * VISTAS, DUR = .9;
    const fuera = anima(dt => {
      if (!nuevas.every(([, c]) => c.s.hay || c.s.falla) && t < .3) { t = Math.min(t + dt * .2, .29); return; } t += dt; const k = Math.min(1, t / DUR), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; m.ve(de + (a1 - de) * e, true);
      if (k >= .46 && !hecho) { hecho = true; for (const [slot, c] of nuevas) pon(slot, c); } if (k >= 1) { fuera(); quitaVuelta = null; m.posa(); }
    }); quitaVuelta = () => { fuera(); if (!hecho) for (const [slot, c] of nuevas) pon(slot, c); quitaVuelta = null; };
  }
  const pone = (na, nb, dir = 1) => { const c = []; if (na !== a) c.push(['a', na]); if (nb !== b) c.push(['b', nb]); if (!c.length) return; a = na; b = nb; titulo = null; vuelta(c, dir); pinta(); };
  const pasa = (slot, d) => { const l = slot === 'a' ? hoodies() : pantses(), i = l.findIndex(p => p.id === (slot === 'a' ? a : b)), id = l[(i + d + l.length) % l.length].id; pone(slot === 'a' ? id : a, slot === 'b' ? id : b, d); };
  sec.addEventListener('alv:fit', e => { const { arriba, abajo, nombre, mensaje } = e.detail; pone(prenda(arriba)?.tipo === 'hoodie' ? arriba : a, prenda(abajo)?.tipo === 'pants' ? abajo : b); titulo = nombre ? { nombre, mensaje } : null; pinta(); });
  function pinta() {
    const pa = prenda(a), pb = prenda(b), foto = FOTO_FIT[`${a}+${b}`], guardado = fits.some(f => f.a === a && f.b === b);
    const fila = (slot, p) => {
      const t = miTalla(p.tipo), n = p.corto.toLowerCase();
      return h('div.fit-fila', {}, h('div.fit-cual', {}, h('div', {}, h('strong', { ariaLive: 'polite' }, `${p.corto} ${p.color.toLowerCase()}`), h('span', {}, precio(p))), h('div.fit-flechas', {}, h('button.redondo', { type: 'button', ariaLabel: `Cambiar ${n}, anterior`, onclick: () => pasa(slot, -1) }, icono('izq')), h('button.redondo', { type: 'button', ariaLabel: `Cambiar ${n}, siguiente`, onclick: () => pasa(slot, 1) }, icono('der')))),
        h('div.tallas', { role: 'group', ariaLabel: `Talla de ${p.corto}` }, p.tallas.map(x => h('button', { type: 'button', ariaPressed: String(t === x.talla), disabled: x.hay === false, className: x.hay === false ? 'agotada' : '', ariaLabel: x.hay === false ? `${x.talla}, agotada` : x.talla, onclick: () => { ponTalla(p.tipo, x.talla); } }, x.talla))));
    };
    const losDos = () => { const ta = miTalla('hoodie'), tb = miTalla('pants'); if (!ta || !tb) { aviso('Elige tu talla de hoodie y de pants.'); return; } const x = agrega(a, ta, 1, { origen: foro, angulo: m.angulo, calla: true }), y = x && agrega(b, tb, 1, { calla: true }); if (x && y) aviso('Tu fit ya está en la bolsa.', ['Ver bolsa', () => $('[data-abre="bolsa"]').click()]); };
    const azar = () => { const o = hoodies().flatMap(x => pantses().map(y => [x.id, y.id])).filter(([x, y]) => x !== a || y !== b), [x, y] = o[Math.floor(Math.random() * o.length)]; pone(x, y, Math.random() < .5 ? 1 : -1); };
    const guardaFit = () => { fits = guardado ? fits.filter(f => f.a !== a || f.b !== b) : [...fits, { a, b, nombre: titulo?.nombre }]; guardaLista(); aviso(guardado ? 'Se quitó de tu lista.' : 'Tu fit se guardó en tu lista.'); pinta(); };
    panel.replaceChildren(titulo ? h('div.fit-titulo', {}, h('h3', {}, titulo.nombre), titulo.mensaje && h('p', {}, titulo.mensaje)) : '', fila('a', pa), fila('b', pb),
      h('div.botones', {}, h('button.boton.lleno', { type: 'button', onclick: losDos }, 'Agregar los dos'), h('button.boton', { type: 'button', onclick: azar }, 'Combinar al azar')),
      h('div.botones', {}, h('button.boton.chico', { type: 'button', ariaPressed: String(guardado), onclick: guardaFit }, icono('corazon', 18), guardado ? 'Guardado' : 'Guardar'), h('button.boton.chico', { type: 'button', onclick: () => manda({ ruta: `fit/${rutaFit(a, b)}/`, titulo: 'Manda este fit', texto: 'Mira este fit de Alvento.' }) }, icono('mandar', 18), 'Mandar')),
      foto ? h('figure.fit-foto', {}, fotoDe(foto, `Hoodie y pants ${pa.color.toLowerCase()} puestos`, '160px'), h('figcaption', {}, 'Así se ve puesto.')) : '');
  }
  foro.tabIndex = 0; fija('a', a); fija('b', b); alCambiarDatos(pinta); addEventListener('alv:talla', pinta);
  vigila(foro, { cerca: () => { if (!calmado.matches) carga(); }, entra: () => { seVe = true; if (!calmado.matches) carga(); }, sale: () => { seVe = false; for (const c of Object.values(capas)) c?.l.suelta(); }, margen: '60% 0px' });
}

/* ── Lo que te mandan llega tapado con la manta ── */
export function regalo(de, { titulo, abre }) {
  const foro = h('div.regalo-foro'); let m = null, pedida = false;
  const boton = h('button.boton.claro', { type: 'button', onclick: () => destapa() }, 'Destapar');
  const pan = pantalla({ titulo: de ? `${de} te mandó esto` : 'Te mandaron esto', clase: 'llena', contenido: h('div.regalo', {}, foro, h('div.regalo-texto', {}, h('p', {}, titulo), boton)), alCerrar: () => { m?.quita(); if (abre) setTimeout(abre, 160); } });
  const destapa = () => { if (pedida) return; pedida = true; boton.disabled = true; if (m) m.rasga(); else pan.cerrar(); }; boton.focus(); foro.addEventListener('click', destapa);
  if (!calmado.matches && !lento()) manta(foro, { plazo: 6000, espera: true, alRasgar: () => pan.el.classList.add('rasga'), alFin: () => pan.cerrar() }).then(x => { m = x; if (!pan.el.isConnected) m.quita(); }).catch(() => {});
}
/** Lo que trae el enlace: prenda, fit, lista u outfit del equipo. */
export async function abreEnlace() {
  const q = new URLSearchParams(location.search), de = nombreLimpio(q.get('de')), l = leeLista(q.get('lista')), o = q.get('outfit'), pag = document.body.dataset;
  const t = q.get('t'); if (pag.prenda && TALLAS.includes(t)) dispatchEvent(new CustomEvent('alv:sugiere', { detail: t }));
  if (l.length) { if (de) regalo(de, { titulo: 'Es su lista, por si no sabes qué regalarle.', abre: () => abreLista(l) }); else abreLista(l); return true; }
  if (/^[a-z0-9-]{3,40}$/.test(o || '')) {
    try {
      const r = await rpc('outfit', { p_id: o }), sec = $('#fit'); if (r && sec) { const va = () => { sec.dispatchEvent(new CustomEvent('alv:fit', { detail: r })); sec.scrollIntoView({ behavior: calmado.matches ? 'auto' : 'smooth' }); }; regalo('', { titulo: `${r.nombre}. ${r.mensaje || 'Lo armó el equipo de Alvento.'}`, abre: va }); return true; }
    } catch { aviso('No se pudo abrir ese fit, pero puedes armar el tuyo.'); } return false;
  }
  if (de && (pag.prenda || pag.fit)) { regalo(de, { titulo: pag.prenda ? 'Hay una prenda debajo de la tela.' : 'Hay un fit completo debajo de la tela.' }); return true; }
  return false;
}

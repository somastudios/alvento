// Arma tu fit: el hoodie y el pants juntos, vivos, con sus colores. También la lista y lo que mandas.
import { $, $$, h, icono, guarda, nombreLimpio } from '../comun/dom.js';
import { rpc } from '../comun/base.js';
import { prenda, hoodies, pantses, precio, drop, miTalla, ponTalla, alCambiarDatos } from './datos.js';
import { acota, calmado } from './peli.js';
import { visor, acompana, puede3d, fotoGiro, fotoFit, MARCO, FRENTE } from './visor.js';
import { soplo, beaufort } from './soplo.js';
import { pantalla, aviso, comparte, ocupa, lamina, fondoMarca, renglon } from './ui.js';
import { avisame, enLista } from './avisos.js';
import { TALLAS, minus, tonos, tallas, repinta } from './piezas.js';
import { manta } from './intro.js';
import { agrega } from './bolsa.js';
const RAIZ = document.documentElement.dataset.raiz, VUELTA = Math.PI * 2, sitio = () => new URL(RAIZ, location.href).href;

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
    const p = prenda(x.id), abre = p.estado === 'proximo';
    return h('li', {}, h('a.mini', { href: `${RAIZ}tienda/${x.id}/` }, h('img', { src: fotoGiro(x.id), alt: '' })), h('div', {}, h('strong', {}, `${p.corto} ${p.color.toLowerCase()}`), h('span.precio', {}, precio(p)), Object.assign(tallas(p, { elegida: x.talla, alElegir: t => { x.talla = x.talla === t ? null : t; if (!ajena) guardaLista(); pinta(); } }), { className: 'tallas chicas' })),
      h('div.acciones', {}, abre ? h('button.redondo', { type: 'button', ariaLabel: `Avísame cuando abra, ${minus(p)}`, onclick: () => avisame({ ids: [x.id], talla: x.talla }) }, icono('campana', 20)) : p.abierta && h('button.redondo', { type: 'button', ariaLabel: `Agregar ${minus(p)} a la bolsa`, onclick: () => x.talla ? agrega(x.id, x.talla) : aviso('Elige primero la talla.') }, icono('bolsa', 20)), !ajena && h('button.redondo', { type: 'button', ariaLabel: `Quitar ${minus(p)} de la lista`, onclick: () => { tocaCorazon(x.id); pinta(); } }, icono('cerrar', 18))));
  };
  const pinta = () => {
    const it = items(); if (!it.length && (ajena || !fits.length)) { c.replaceChildren(h('div.vacio', {}, h('p', {}, 'Todavía no guardas nada, toca el corazón en la prenda que quieras.'))); return; }
    const guardados = !ajena && fits.length ? h('div', {}, h('h3', {}, 'Fits guardados'), h('ul.fits-guardados', {}, fits.map(f => h('li', {}, h('a', { href: `${RAIZ}fit/${rutaFit(f.a, f.b)}/` }, h('span.mini-fit', {}, h('img', { src: fotoFit(f.a, f.b), alt: '' })), h('span', {}, f.nombre || `${prenda(f.a).color} con ${prenda(f.b).color.toLowerCase()}`)), h('button.redondo', { type: 'button', ariaLabel: 'Quitar fit', onclick: () => { fits = fits.filter(x => x !== f); guardaLista(); pinta(); } }, icono('cerrar', 18)))))) : null;
    const boton = ajena ? h('button.boton.lleno', { type: 'button', onclick: () => { for (const x of ajena) if (!lista.some(y => y.id === x.id)) lista.push(x); guardaLista(); aviso('Se guardó en tu lista.'); } }, 'Guardar en mi lista') : lista.length ? h('button.boton.lleno', { type: 'button', onclick: () => manda({ ruta: `?lista=${codLista(lista)}`, titulo: 'Manda tu lista', texto: 'Esta es mi lista de Alvento.' }) }, icono('mandar', 18), 'Mandar mi lista') : null;
    repinta(c, it.length ? h('ul.bolsa-lista', {}, it.map(fila)) : null, guardados, boton);
  };
  pinta(); pantalla({ titulo: ajena ? 'La lista que te mandaron' : 'Tu lista', clase: 'lado', contenido: c });
}

/* ── El fit ── */
export const rutaFit = (a, b) => `${a.replace('hoodie-', '')}-${b.replace('pants-', '')}`;
export function deRuta(r) { const m = /^(negro|gris)-(negro|gris)$/.exec(r || ''); return m ? [`hoodie-${m[1]}`, `pants-${m[2]}`] : null; }
export function montaFit(sec, inicio) {
  const foro = $('.fit-foro', sec), panel = $('.fit-panel', sec), vuelta = $('.voltear', sec), otro = $('.otro', sec), viento = soplo(), suya = Boolean(document.body.dataset.fit); let [a, b] = inicio || ['hoodie-negro', 'pants-gris'], titulo = null, harto = 0, armado = true, soplaba = false;
  const v = visor(foro, { ids: [a, b], marco: MARCO.fit, alPaso: dt => sopla(dt), alVoltear: l => { vuelta.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; } });
  const frase = () => `Hoodie ${prenda(a).color.toLowerCase()} con pants ${prenda(b).color.toLowerCase()}`;
  const pone = (na, nb) => {
    if (na === a && nb === b) return; if (na !== a) v.tine(a = na); if (nb !== b) v.tine(b = nb); titulo = null; pinta();
    if (suya) { history.replaceState(history.state, '', new URL(`fit/${rutaFit(a, b)}/${location.search}`, sitio())); document.title = `${frase()} | Alvento`; } // en su propia página, la dirección siempre es la del fit que ves
  }, pon = id => prenda(id).tipo === 'hoodie' ? pone(id, b) : pone(a, id);
  /** Otra combinación, la que salga: los dos colores entran con una ráfaga mientras da la vuelta. */
  const azar = () => { const o = hoodies().flatMap(x => pantses().map(y => [x, y])).filter(([x, y]) => x.publicada && y.publicada && (x.id !== a || y.id !== b)); if (!o.length) return; const [x, y] = o[Math.floor(Math.random() * o.length)]; v.rafaga(1); if (!viento.prendido) v.vuelta(Math.random() < .5 ? 1 : -1); pone(x.id, y.id); };
  sec.addEventListener('alv:fit', e => { const { arriba, abajo, nombre, mensaje } = e.detail; pone(prenda(arriba)?.tipo === 'hoodie' ? arriba : a, prenda(abajo)?.tipo === 'pants' ? abajo : b); titulo = nombre ? { nombre, mensaje } : null; pinta(); });

  /* Soplarle: el viento del micrófono mueve la tela, la hace girar y, si es fuerte, escoge otro fit. */
  const mic = h('button.boton.chico', { type: 'button', ariaPressed: 'false' }, icono('viento', 18), 'Usar el micrófono'), aguja = h('i'), barra = h('span.fuerza-barra', { ariaHidden: 'true' }, aguja), dice = h('p.nota', { role: 'status' }), DICE = 'Sopla y la ropa se moverá, si soplas fuerte cambiará de color. El sonido se mide en tu dispositivo y no se graba.'; let dicho = '';
  const di = t => { if (t !== dicho) dice.textContent = dicho = t; }, apaga = () => { if (!viento.prendido) return; viento.apaga(); mic.lastChild.textContent = 'Usar el micrófono'; mic.setAttribute('aria-pressed', 'false'); barra.hidden = true; di(DICE); reposa(); };
  const reposa = () => { soplaba = false; v.cuerpo.prisa = 3.2; v.ve(FRENTE + Math.round((v.angulo + v.cuerpo.v * .3 - FRENTE) / VUELTA) * VUELTA); };
  function sopla(dt) {
    if (!viento.prendido) return; const f = viento.oye(dt), c = v.cuerpo; aguja.style.transform = `scaleX(${acota(f, .01)})`; if (f > .06) { const r = beaufort(f); di(`Fuerza ${r.n} de 12, ${r.nombre}.`); }
    if (f > .14 && !c.dedo) { soplaba = true; c.meta = null; c.soplo = Math.max(c.soplo, f * 1.5); c.v += (f * f * 11 - c.v) * (1 - Math.exp(-dt * 2.4)); } else if (soplaba && f < .08) reposa();
    harto = f > .52 ? harto + dt : 0; if (harto > .35 && armado) { armado = false; azar(); } if (f < .3) armado = true;
  }
  mic.addEventListener('click', () => { if (viento.prendido) { apaga(); return; } ocupa(mic, async () => {
    try { await Promise.all([viento.prende(), v.carga()]); mic.lastChild.textContent = 'Apagar el micrófono'; mic.setAttribute('aria-pressed', 'true'); barra.hidden = false; di('Acércate al micrófono y sopla.'); const r = foro.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .5) foro.scrollIntoView({ block: 'center', behavior: calmado.matches ? 'auto' : 'smooth' }); }
    catch (e) { viento.apaga(); aviso(e.name === 'NotAllowedError' ? 'El micrófono no tiene permiso, puedes darlo en los ajustes de tu navegador.' : 'No se encontró tu micrófono.'); }
  }); });
  barra.hidden = true; di(DICE); const aire = puede3d && !calmado.matches && navigator.mediaDevices ? h('div.fit-viento', {}, mic, barra, dice) : null; document.addEventListener('visibilitychange', () => { if (document.hidden) apaga(); });

  async function imagen() {
    await v.carga(); const archivo = await lamina(async x => {
      fondoMarca(x); const W = 940, A = 1410; let f = v.saca(W, A, { giro: FRENTE }); if (!f) { f = new Image(); f.src = fotoFit(a, b); await f.decode(); } x.drawImage(f, 540 - W / 2, 210, W, A);
      renglon(x, frase(), 1650, 44, 640); renglon(x, sitio().replace(/^https?:\/\/|\/$/g, ''), 1706, 32);
    }, 'mi-fit-alvento.png', false); await comparte({ texto: `Este es mi fit de Alvento, arma el tuyo: ${new URL(`fit/${rutaFit(a, b)}/`, sitio()).href}`, archivo });
  }
  function pinta() {
    const pa = prenda(a), pb = prenda(b), ps = [pa, pb], d = drop(), guardado = fits.some(f => f.a === a && f.b === b), id = p => p.tallas.find(t => t.talla === miTalla(p.tipo))?.id;
    const fila = p => h('div.fit-fila', {}, h('div.fit-cual', {}, h('h3', {}, p.corto), h('span', {}, precio(p))), h('div.fit-escoge', {}, tonos(p.tipo, p.id, pon), tallas(p, { elegida: miTalla(p.tipo), alElegir: t => ponTalla(p.tipo, t) })));
    const losDos = () => { const ta = miTalla('hoodie'), tb = miTalla('pants'); if (!ta || !tb) { aviso(`Elige tu talla de ${ta ? 'pants' : tb ? 'hoodie' : 'hoodie y de pants'}.`); return; } const x = agrega(a, ta, 1, { origen: foro, angulo: v.angulo, calla: true }), y = x && agrega(b, tb, 1, { calla: true }); if (x && y) aviso('Tu fit ya está en la bolsa.', ['Ver bolsa', () => $('[data-abre="bolsa"]').click()]); };
    const guardaFit = () => { fits = guardado ? fits.filter(f => f.a !== a || f.b !== b) : [...fits, { a, b, nombre: titulo?.nombre }]; guardaLista(); aviso(guardado ? 'Se quitó de tu lista.' : 'Tu fit se guardó en tu lista.'); pinta(); };
    const ya = d.estado === 'proximo' && ps.every(p => enLista(id(p))), boton = d.estado === 'proximo' ? h(`button.boton.compra${ya ? '' : '.lleno'}`, { type: 'button', onclick: () => avisame({ ids: [a, b] }) }, ya && icono('palomita', 18), ya ? 'Estás en la lista' : 'Avísame cuando abra') : ps.every(p => p.abierta) ? h('button.boton.compra.lleno', { type: 'button', onclick: losDos }, 'Agregar los dos') : h('button.boton.compra.lleno', { type: 'button', onclick: () => avisame() }, 'Avísame del siguiente');
    repinta(panel, titulo ? h('div.fit-titulo', {}, h('h3', {}, titulo.nombre), titulo.mensaje && h('p', {}, titulo.mensaje)) : null, fila(pa), fila(pb), boton,
      h('div.fit-mas', {}, h('button.liga', { type: 'button', ariaPressed: String(guardado), onclick: guardaFit }, icono('corazon', 18), guardado ? 'Guardado' : 'Guardar'), h('button.liga', { type: 'button', onclick: () => manda({ ruta: `fit/${rutaFit(a, b)}/`, titulo: 'Manda este fit', texto: 'Mira este fit de Alvento.' }) }, icono('mandar', 18), 'Mandar'), h('button.liga', { type: 'button', onclick: e => ocupa(e.currentTarget, imagen) }, icono('bajar', 18), 'Crear historia')), aire);
    foro.setAttribute('aria-label', `${frase()} en 3D, usa las flechas para girarlo`);
  }
  vuelta.addEventListener('click', () => { v.carga(); v.voltea(); }); otro.addEventListener('click', () => { v.carga(); azar(); }); alCambiarDatos(pinta); addEventListener('alv:talla', pinta); addEventListener('alv:avisos', pinta); acompana(foro, v); new IntersectionObserver(([e]) => { if (!e.isIntersecting) apaga(); }).observe(sec);
}

/* ── Lo que te mandan llega tapado con la manta ── */
export function regalo(de, { titulo, abre }) {
  const foro = h('div.regalo-foro'); let m = null, pedida = false;
  const boton = h('button.boton.claro', { type: 'button', onclick: () => destapa() }, 'Destapar');
  const pan = pantalla({ titulo: de ? `${de} te mandó esto` : 'Te mandaron esto', clase: 'llena', contenido: h('div.regalo', {}, foro, h('div.regalo-texto', {}, h('p', {}, titulo), boton)), alCerrar: () => { m?.quita(); if (abre) setTimeout(abre, 160); } });
  const destapa = () => { if (pedida) return; pedida = true; boton.disabled = true; m?.rasga(); }; boton.focus(); foro.addEventListener('click', destapa);
  manta(foro, { plazo: 9000, espera: true, alRasgar: () => pan.el.classList.add('rasga'), alFin: () => pan.cerrar() }).then(x => { m = x; if (!pan.el.isConnected) m.quita(); else if (pedida) m.rasga(); }).catch(() => { if (pedida) pan.cerrar(); });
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

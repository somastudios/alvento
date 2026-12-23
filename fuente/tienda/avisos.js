// "Avísame cuando abra": junta quién quiere qué prenda y en qué talla.
// En el CRM eso dice cuántas hacer de cada una y a quién escribirle el día que abre.
import { $, $$, h, icono, guarda, tel10 } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { PRENDAS, prenda, drop, ahora, whats, listo, refresca, alCambiarDatos, miTalla, ponTalla } from './datos.js';
import { pantalla, aviso, ocupa, comparte } from './ui.js';
const TALLAS = ['S', 'M', 'L', 'XL'], RAIZ = document.documentElement.dataset.raiz;
const bonito = t => t.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3'), nombre = p => `${p.corto} ${p.color.toLowerCase()}`;

/* ── Cómo va el drop, en una frase ── */
const reloj = s => `${s >= 86400 ? `${Math.floor(s / 86400)} d ` : ''}${Math.floor(s % 86400 / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s`;
/** Escribe el estado del drop y lo mantiene al día. Al llegar la hora pregunta cada 20 segundos hasta que abra. */
export function montaEstado(el, frase) {
  let tic = 0, espera = 0, antes = null;
  const falta = () => drop().abre ? Math.floor((new Date(drop().abre) - ahora()) / 1000) : null;
  const escribe = () => {
    const d = drop(), s = d.estado === 'proximo' ? falta() : null;
    el.textContent = frase(d, s === null ? null : s > 0 ? `Abre en ${reloj(s)}.` : 'Está por abrir, esta página se actualizará sola.');
    if (s !== null && s <= 0 && !document.hidden && ++espera % 20 === 0 && espera < 1800) refresca();
  };
  alCambiarDatos(() => {
    clearInterval(tic); const d = drop(); if (antes === 'proximo' && d.estado === 'abierto' && espera) aviso(`Ya abrió el ${d.nombre}.`);
    antes = document.documentElement.dataset.drop ? d.estado : null; escribe(); if (d.estado === 'proximo' && d.abre) tic = setInterval(escribe, 1000);
  });
}

/* ── La lista ── */
const mios = () => { const m = guarda.lee('avisos', {}); return Array.isArray(m.v) ? m : { v: [] }; };
/** ¿Ya pediste que te avisen de esta talla? */
export const enLista = id => Boolean(id) && mios().v.includes(id);
/** Una talla agotada, el drop que todavía no abre o el siguiente: la misma hoja, con lo que ya habías escogido. */
export function avisame({ ids = [], talla, agotada } = {}) {
  const d = drop(), abre = !agotada && d.estado === 'proximo', p = agotada && prenda(ids[0]), yo = guarda.lee('yo', {}), eleccion = {}, zona = h('div.pide-que');
  const tel = h('input', { id: 'a-tel', type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, placeholder: '10 dígitos', value: yo.tel || mios().tel || '' }), mal = h('p.falla', { role: 'alert' }), b = h('button.boton.lleno', { type: 'submit' }, 'Avísame');
  if (abre) for (const t of ['hoodie', 'pants']) { const suyas = ids.filter(i => prenda(i)?.tipo === t); eleccion[t] = { ids: suyas, talla: (suyas.length && talla) || miTalla(t) }; }
  // Cada prenda en su renglón: se pueden marcar los dos colores, la talla es una.
  const marca = (e, i) => { e.ids = e.ids.includes(i) ? e.ids.filter(x => x !== i) : [...e.ids, i]; mal.textContent = ''; pinta(); };
  const pinta = () => zona.replaceChildren(...Object.entries(eleccion).map(([t, e]) => h('fieldset', {}, h('legend', {}, t === 'hoodie' ? 'Hoodie' : 'Pants'),
    h('div.tonos', {}, PRENDAS.filter(x => x.tipo === t && x.publicada).map(x => h('button', { type: 'button', ariaPressed: String(e.ids.includes(x.id)), onclick: () => marca(e, x.id) }, h('i', { style: `background:${x.tono}` }), x.color))),
    e.ids.length ? h('div.tallas', { role: 'group', ariaLabel: `Talla de ${t}` }, TALLAS.map(x => h('button', { type: 'button', ariaPressed: String(e.talla === x), onclick: () => { e.talla = x; ponTalla(t, x); mal.textContent = ''; pinta(); } }, x))) : null)));
  const apuntado = (n, dice) => {
    const cuando = agotada ? `cuando vuelva el ${nombre(p).toLowerCase()} en ${talla}` : abre ? `el día que abra el ${d.nombre}` : 'cuando salga el siguiente drop';
    cuerpo.replaceChildren(h('div.listo', {}, icono('palomita', 44), h('h3', {}, 'Quedaste en la lista'), h('p', {}, `Te escribiremos al ${bonito(n)} ${cuando}.`), abre && dice.length ? h('ul.pedido-lista', {}, dice.map(x => h('li', {}, x))) : null,
      h('div.botones', {}, h('button.boton.lleno', { type: 'button', onclick: () => pan.cerrar() }, 'Listo'), h('button.boton', { type: 'button', onclick: () => comparte({ texto: `Mira el ${d.nombre} de Alvento.`, url: new URL(RAIZ, location.href).href }) }, icono('mandar', 18), 'Mandar a alguien'))));
    $('.boton', cuerpo).focus();
  };
  async function manda() {
    mal.textContent = ''; const n = tel10(tel.value), pide = abre ? Object.values(eleccion).flatMap(e => e.ids.map(i => [prenda(i), e.talla])) : agotada ? [[p, talla]] : [], sin = pide.find(([, t]) => !t);
    if (sin) { mal.textContent = `Elige tu talla de ${sin[0].tipo}.`; $('.tallas button', zona)?.focus(); return; }
    if (!n) { mal.textContent = explica({ clave: 'telefono_invalido' }); tel.focus(); return; }
    await listo; const vs = pide.map(([q, t]) => q.tallas.find(x => x.talla === t)?.id), dice = pide.map(([q, t]) => `${nombre(q)}, talla ${t}`);
    try {
      if (vs.some(v => !v)) throw Object.assign(new Error('sin base'), { clave: 'sin_red' });
      for (const v of vs.length ? vs : [null]) await rpc('avisame', { p_telefono: n, p_variante: v });
    } catch (x) {
      if (x.clave !== 'sin_red' && !(x.estado >= 500)) { mal.textContent = explica(x); return; }
      // Sin base nadie se queda sin apuntarse: lo pide por WhatsApp.
      const texto = `Hola, avísenme ${agotada ? 'cuando vuelva' : abre ? 'cuando abra el drop' : 'del siguiente drop'}${dice.length ? `: ${dice.join('; ').toLowerCase().replace(/talla (\w+)/g, (_, t) => `talla ${t.toUpperCase()}`)}` : ''}.`;
      mal.replaceChildren('No se pudo guardar. ', h('a', { href: whats(texto), target: '_blank', rel: 'noopener' }, 'Pídelo por WhatsApp')); return;
    }
    guarda.pon('yo', { ...yo, tel: n }); guarda.pon('avisos', { tel: n, v: [...new Set([...mios().v, ...vs])] }); dispatchEvent(new Event('alv:avisos')); apuntado(n, dice);
  }
  const cuerpo = h('form.mandar', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(b, manda); } },
    h('p', {}, agotada ? `Te escribiremos por WhatsApp cuando vuelva el ${nombre(p).toLowerCase()} en ${talla}.` : abre ? 'Marca lo que quieres y te escribiremos por WhatsApp el día que abra.' : 'Te escribiremos por WhatsApp cuando salga.'),
    abre ? zona : null, h('label', {}, 'Tu WhatsApp', tel), mal, b, h('p.nota', {}, 'Tu número solo lo ve el equipo de Alvento.'));
  pinta(); const pan = pantalla({ titulo: agotada ? `Avísame de la ${talla}` : abre ? 'Avísame cuando abra' : 'Avísame del siguiente drop', foco: abre && !ids.length ? '.tonos button' : tel.value ? '.boton.lleno' : '#a-tel', contenido: cuerpo });
}

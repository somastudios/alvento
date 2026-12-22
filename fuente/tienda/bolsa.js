// La bolsa y el pedido. Los totales de aquí son para enseñar; los buenos los da la base.
import { $, $$, h, icono, pesos, guarda, tel10, uuid } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { prenda, precio, ajustes, whats, listo, alCambiarDatos } from './datos.js';
import { pantalla, aviso, ocupa, cuenta } from './ui.js';
import { serie, lector, rutaGiro, fotoGiro, anima, calmado, VISTAS } from './peli.js';
import { visita } from './enlace.js';
let lineas = guarda.lee('bolsa', []).filter(l => prenda(l.id) && ['S', 'M', 'L', 'XL'].includes(l.talla) && l.n > 0), codigo = guarda.lee('codigo', null), abierta = null;
const variante = l => prenda(l.id).tallas.find(t => t.talla === l.talla);
const total = () => lineas.reduce((s, l) => s + l.n, 0);
function cambia() { guarda.pon('bolsa', lineas); guarda.pon('pedido', null); pintaCuenta(); abierta?.pinta(); }
function pintaCuenta() { for (const e of $$('[data-cuenta-bolsa]')) { e.textContent = total(); e.hidden = !total(); } }
export function agrega(id, talla, n = 1, { origen, angulo, calla } = {}) {
  const p = prenda(id), v = p.tallas.find(t => t.talla === talla);
  if (!p.abierta) { aviso('Este drop está cerrado, por ahora no se puede pedir.'); return false; }
  if (!v || v.hay === false) { aviso(`Esa talla se agotó en ${p.corto.toLowerCase()} ${p.color.toLowerCase()}.`); return false; }
  const l = lineas.find(x => x.id === id && x.talla === talla); if (l) l.n = Math.min(10, l.n + n); else lineas.push({ id, talla, n });
  cambia(); dispatchEvent(new Event('alv:bolsa')); if (origen) vuela(id, origen, angulo); if (!calla) aviso(`${p.corto} ${p.color.toLowerCase()} ${talla}, en tu bolsa.`, ['Ver bolsa', abreBolsa]); return true;
}
/** La prenda da dos vueltas en el aire y cae en la bolsa. */
function vuela(id, origen, angulo = -4) {
  const boton = $('[data-abre="bolsa"]'), meta = boton?.getBoundingClientRect(), de = origen.getBoundingClientRect(); if (!meta || calmado.matches) return; const baja = boton.closest('.barra').getBoundingClientRect().top; // la barra puede venir apenas bajando
  const s = [false, true].map(chico => serie(rutaGiro(id, chico))).find(x => x.hay), l = s ? lector(s, { gira: true, guarda: 12 }) : null, c = h('div.vuela', {}, l ? l.lienzo : h('img', { src: fotoGiro(id), alt: '' })), lado = Math.min(260, de.width * .8, de.height); c.style.cssText = `width:${lado}px;height:${lado}px;left:${de.left + (de.width - lado) / 2}px;top:${de.top + (de.height - lado) / 2}px`; document.body.append(c);
  const dx = meta.left + meta.width / 2 - (de.left + de.width / 2), dy = meta.top - baja + meta.height / 2 - (de.top + de.height / 2); let t = 0;
  const fuera = anima(dt => {
    t += dt / .86; const k = Math.min(1, t), e = k * k * (3 - 2 * k), sube = Math.sin(Math.PI * Math.min(1, k * 1.15)) * Math.min(150, Math.abs(dy) * .25 + 50); l?.ve(angulo + e * VISTAS * 2); c.style.transform = `translate3d(${dx * e * e}px,${dy * e - sube * (1 - k)}px,0) scale(${1 - .9 * e ** 1.6})`; c.style.opacity = k > .93 ? (1 - k) / .07 : 1;
    if (k >= 1) { fuera(); l?.quita(); c.remove(); boton.classList.add('llega'); setTimeout(() => boton.classList.remove('llega'), 420); }
  });
}
function ticket(r, datos) {
  const L = r ? r.lineas.map(l => `• ${l.cantidad} ${l.nombre} ${l.color.toLowerCase()}, talla ${l.talla}${l.precio === null ? '' : ` · ${pesos(l.precio * l.cantidad)}`}`)
    : lineas.map(l => { const p = prenda(l.id); return `• ${l.n} ${p.nombre} ${p.color.toLowerCase()}, talla ${l.talla}`; });
  const pie = !r ? 'Mi pedido no alcanzó a tomar folio, ¿me confirman precio y existencia?' : r.por_confirmar ? '¿Me confirman el precio?' : `Total: ${pesos(r.total)}${r.descuento ? ` (con ${r.codigo}, menos ${pesos(r.descuento)})` : ''}`;
  return [`Hola, soy ${datos.nombre}. Quiero pedir:`, '', ...L, '', pie, ...(r ? [`Folio ${r.folio}`] : codigo ? [`Código ${codigo}`] : [])].join('\n');
}
export function abreBolsa() {
  if (abierta) return; const cuerpo = h('div.bolsa'), p = pantalla({ titulo: 'Tu bolsa', clase: 'lado', contenido: cuerpo, alCerrar: () => { abierta = null; } });
  let cot = null, vez = 0; const yo = guarda.lee('yo', {}), nombre = h('input', { id: 'b-nombre', autocomplete: 'given-name', maxLength: 60, value: yo.nombre || '', required: true }), tel = h('input', { id: 'b-tel', type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, value: yo.tel || '', required: true, placeholder: '10 dígitos' });
  const lista = h('ul.bolsa-lista'), campo = h('input', { id: 'b-codigo', autocomplete: 'off', autocapitalize: 'characters', maxLength: 20, value: codigo || '' }), nota = h('p.nota', { role: 'status' }), sub = h('span'), desc = h('span'), tot = h('strong'), filaDesc = h('div.fila', {}, h('span', {}, 'Descuento'), desc), falla = h('p.falla', { role: 'alert' });
  const pedir = h('button.boton.lleno', { type: 'submit' }, 'Pedir por WhatsApp');
  const forma = h('form.bolsa-pie', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(pedir, manda); } },
    h('div.codigo', {}, h('label', { htmlFor: 'b-codigo' }, 'Código'), campo, h('button.boton.chico', { type: 'button', onclick: e => ocupa(e.currentTarget, () => { codigo = campo.value.trim().toUpperCase() || null; guarda.pon('codigo', codigo); guarda.pon('pedido', null); return cotiza(true); }) }, 'Aplicar')), nota,
    h('div.fila', {}, h('span', {}, 'Subtotal'), sub), filaDesc, h('div.fila.grande', {}, h('span', {}, 'Total'), tot), h('p.nota', { data: { envio: '' } }),
    h('div.dos', {}, h('label', {}, 'Tu nombre', nombre), h('label', {}, 'Tu WhatsApp', tel)), falla, pedir);
  const vacia = h('div.vacio', {}, h('p', {}, 'Tu bolsa está vacía, deberías darle una vuelta al drop.'), h('button.boton', { type: 'button', onclick: () => { p.cerrar(); location.href = `${document.documentElement.dataset.raiz}#drop`; } }, 'Ver el drop'));
  async function cotiza(dilo) {
    const mia = ++vez; cot = null; await listo; const ls = lineas.map(l => ({ id: variante(l)?.id, cantidad: l.n }));
    if (lineas.length && ls.every(l => l.id)) try { cot = await rpc('cotizar', { p_lineas: ls, p_codigo: codigo }); if (mia !== vez) return; if (codigo) { nota.textContent = cot.problema ? explica({ clave: cot.problema }) : cot.por_confirmar && !cot.descuento ? `${cot.codigo} quedó guardado, se aplicará cuando se confirme el precio.` : `${cot.codigo} aplicado.`; nota.classList.toggle('mal', Boolean(cot.problema)); if (cot.problema) { codigo = null; guarda.pon('codigo', null); } } else nota.textContent = dilo ? 'Escribe un código para aplicarlo.' : ''; } catch (e) { if (mia === vez) { falla.textContent = e.clave === 'sin_red' ? '' : explica(e); if (dilo) nota.textContent = explica(e); } }
    if (mia === vez) totales();
  }
  function totales() {
    const s = lineas.reduce((a, l) => a + (prenda(l.id).precio ?? 0) * l.n, 0), falta = lineas.some(l => prenda(l.id).precio === null), d = cot?.descuento || 0;
    const pon = (el, v) => falta && !v ? (el._v = undefined, el.textContent = 'Por confirmar') : cuenta(el, v, x => pesos(x) + (falta ? ' + por confirmar' : '')); pon(sub, s); pon(tot, s - d); filaDesc.hidden = !d; desc.textContent = `− ${pesos(d)}`;
    $('[data-envio]', forma).textContent = ajustes.envios || 'El envío y la forma de pago se acuerdan contigo por WhatsApp.';
  }
  async function manda() {
    falla.textContent = ''; const datos = { nombre: nombre.value.trim(), tel: tel10(tel.value) };
    if (!datos.nombre) { falla.textContent = explica({ clave: 'falta_nombre' }); nombre.focus(); return; } if (!datos.tel) { falla.textContent = explica({ clave: 'telefono_invalido' }); tel.focus(); return; }
    guarda.pon('yo', datos); await listo; const ls = lineas.map(l => ({ id: variante(l)?.id, cantidad: l.n })); let r = null;
    // La misma bolsa conserva su llave: reintentar no duplica el pedido.
    const llave = guarda.lee('pedido', null) || uuid(); guarda.pon('pedido', llave);
    if (ls.every(l => l.id)) try { r = await rpc('pedir', { p_llave: llave, p_lineas: ls, p_nombre: datos.nombre, p_telefono: datos.tel, p_codigo: codigo, p_visita: visita() }, { espera: 15000 }); } catch (e) { if (e.clave !== 'sin_red' && !(e.estado >= 500) && e.estado !== 404) { falla.textContent = explica(e); if (/^codigo/.test(e.clave)) { codigo = null; guarda.pon('codigo', null); campo.value = ''; cotiza(); } return; } }
    const url = whats(ticket(r, datos));
    cuerpo.replaceChildren(h('div.listo', {}, icono('palomita', 44), h('h3', {}, r ? `Tu pedido es el ${r.folio}` : 'Tu pedido está escrito'), h('p', {}, 'Falta que lo mandes por WhatsApp, ahí te confirmamos y quedamos en el pago.'), h('a.boton.lleno', { href: url, target: '_blank', rel: 'noopener' }, 'Abrir WhatsApp'), h('button.boton', { type: 'button', onclick: () => p.cerrar() }, 'Seguir viendo')));
    if (r) { lineas = []; codigo = null; guarda.pon('codigo', null); guarda.pon('bolsa', lineas); guarda.pon('pedido', null); pintaCuenta(); } abierta = null;
    $('a', cuerpo).focus(); window.open(url, '_blank', 'noopener');
  }
  function pinta() {
    if (!lineas.length) { cuerpo.replaceChildren(vacia); return; }
    lista.replaceChildren(...lineas.map(l => { const q = prenda(l.id), base = document.documentElement.dataset.raiz, cambiaN = d => { l.n = Math.min(10, l.n + d); if (l.n < 1) lineas = lineas.filter(x => x !== l); cambia(); };
      return h('li', {}, h('a.mini', { href: `${base}tienda/${l.id}/` }, h('img', { src: fotoGiro(l.id), alt: '', loading: 'lazy' })), h('div', {}, h('strong', {}, `${q.corto} ${q.color.toLowerCase()}`), h('span', {}, `Talla ${l.talla}`), h('span.precio', {}, precio(q))),
        h('div.paso', { role: 'group', ariaLabel: `Cantidad de ${q.nombre} ${q.color}` }, h('button', { type: 'button', ariaLabel: 'Quitar una', onclick: () => cambiaN(-1) }, icono('menos', 18)), h('output', {}, String(l.n)), h('button', { type: 'button', ariaLabel: 'Agregar una', disabled: l.n >= 10, onclick: () => cambiaN(1) }, icono('mas', 18)))); }));
    if (!lista.isConnected) cuerpo.replaceChildren(lista, forma);
    if (!codigo || !tot.textContent) totales(); // con código, el total espera la cotización para no brincar
    cotiza();
  }
  abierta = { pinta }; pinta();
}
alCambiarDatos(() => { pintaCuenta(); abierta?.pinta(); });

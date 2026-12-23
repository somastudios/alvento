// El CRM de Alvento: entrar, activar la cuenta y moverse entre secciones.
import { $, $$, h, icono } from '../comun/dom.js';
import { MARCA } from '../comun/marca.js';
import * as api from './api.js';
import { aviso, boton, campo, ocupa } from './ui.js';
import { hoy, pedidos } from './pedidos.js';
import { prendas, codigos, outfits } from './catalogo.js';
import { drops } from './drops.js';
import { ventas, rachas, ajustes } from './dinero.js';
const raiz = $('#crm'), V = { hoy: ['Hoy', hoy, 'viento'], pedidos: ['Pedidos', pedidos, 'bolsa'], prendas: ['Prendas e inventario', prendas, 'percha'], ventas: ['Ventas y gastos', ventas, 'dinero'], codigos: ['Códigos', codigos, 'etiqueta'], rachas: ['Enlaces', rachas, 'mandar'], outfits: ['Outfits', outfits, 'corazon'], drops: ['Drops y avisos', drops, 'campana'], ajustes: ['Ajustes', ajustes, 'perillas'] };
const CORTO = { prendas: 'Prendas', ventas: 'Ventas' }, a = v => `#/${v}`;
const marca = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', `0 0 ${MARCA.w} ${MARCA.h}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Alvento'); p.setAttribute('d', MARCA.d); s.append(p); return s; };
const espera = () => h('div.cargando', { role: 'status' }, h('i.hilo.mueve', { ariaHidden: 'true' }), h('span.solo-voz', {}, 'Cargando'));
let vez = 0;
const cascaron = (titulo, ...c) => { raiz.className = 'puerta'; raiz.replaceChildren(h('main', {}, h('div.logo', {}, marca()), h('h1', {}, titulo), ...c)); };

function puerta(modo = 'entra', dicho = '') {
  vez++; const T = { entra: ['Entra a tu cuenta', 'Entrar'], crea: ['Crea tu cuenta', 'Crear cuenta'], olvide: ['Recupera tu contraseña', 'Mandar correo'] }[modo];
  const c = h('input', { type: 'email', autocomplete: 'email', required: true }), p = h('input', { type: 'password', autocomplete: modo === 'crea' ? 'new-password' : 'current-password', minLength: 8 }), b = h('button.boton.lleno', { type: 'submit' }, T[1]), mal = h('p.falla', { role: 'alert' });
  cascaron(T[0], dicho && h('p.lectura', {}, dicho), h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(b, async () => { mal.textContent = ''; const m = c.value.trim(); if (!/^\S+@\S+\.\S+$/.test(m)) { mal.textContent = 'Escribe tu correo completo.'; c.focus(); return; } if (modo !== 'olvide' && p.value.length < (modo === 'crea' ? 8 : 1)) { mal.textContent = modo === 'crea' ? 'La contraseña necesita al menos 8 caracteres.' : 'Escribe tu contraseña.'; p.focus(); return; }
    try { if (modo === 'olvide') { await api.olvide(m); puerta('entra', 'Si ese correo tiene cuenta, te llegará un enlace para cambiar la contraseña.'); } else if (modo === 'crea') { if (await api.crea(m, p.value)) await arranca(); else puerta('entra', 'Te mandamos un correo para confirmar tu cuenta. Ábrelo, toca el enlace y regresa aquí a entrar.'); } else { await api.entra(m, p.value); await arranca(); } } catch (x) { mal.textContent = api.explica(x); } }); } }, campo('Correo', c), modo !== 'olvide' && campo('Contraseña', p), mal, b),
    h('div.ligas', {}, modo === 'entra' ? [h('button', { type: 'button', onclick: () => puerta('crea') }, 'Crear cuenta'), h('button', { type: 'button', onclick: () => puerta('olvide') }, 'Olvidé mi contraseña')] : h('button', { type: 'button', onclick: () => puerta() }, 'Ya tengo cuenta'), h('a', { href: '?muestra' }, 'Ver con datos de ejemplo')));
}
function activa() {
  const c = h('input', { autocomplete: 'one-time-code', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX' }), n = h('input', { autocomplete: 'given-name', maxLength: 80 }), b = h('button.boton.lleno', { type: 'submit' }, 'Activar cuenta'), mal = h('p.falla', { role: 'alert' });
  cascaron('Activa tu cuenta', h('p.lectura', {}, 'Falta tu código del equipo, sirve una sola vez.'), h('form', { onsubmit: e => { e.preventDefault(); ocupa(b, async () => { mal.textContent = ''; if (await api.fn('activar_equipo', { p_codigo: c.value, p_nombre: n.value })) await arranca(); else mal.textContent = 'Ese código no existe, ya se usó o venció.'; }); } }, campo('Código', c), campo('Tu nombre', n), mal, b), h('div.ligas', {}, h('button', { type: 'button', onclick: () => { api.sal(); puerta(); } }, 'Usar otra cuenta')));
}
function claveNueva() { const p = h('input', { type: 'password', autocomplete: 'new-password' }), b = h('button.boton.lleno', { type: 'submit' }, 'Guardar contraseña'); cascaron('Escribe tu contraseña nueva', h('form', { onsubmit: e => { e.preventDefault(); ocupa(b, async () => { if (p.value.length < 8) return aviso('La contraseña necesita al menos 8 caracteres.', true); await api.nuevaClave(p.value); aviso('Contraseña guardada.'); await arranca(); }); } }, campo('Contraseña nueva', p, 'Al menos 8 caracteres'), b)); }

function armazon() {
  const liga = (k, corto) => h('a', { href: a(k), data: { v: k } }, icono(V[k][2], 20), h('span', {}, corto ? CORTO[k] || V[k][0] : V[k][0])); raiz.className = 'dentro';
  const mas = h('dialog.mas', { ariaLabel: 'Más secciones', onclick: e => { if (e.target === mas || e.target.closest('a')) mas.close(); } }, h('nav', {}, ['ventas', 'codigos', 'rachas', 'outfits', 'drops', 'ajustes'].map(k => liga(k))));
  raiz.replaceChildren(api.muestra && h('p.ejemplo', {}, 'Son datos de ejemplo, nada de esto se guarda. ', h('a', { href: location.pathname }, 'Salir')) || '', h('aside', {}, h('a.logo', { href: a('hoy') }, marca()), h('nav', { ariaLabel: 'Secciones' }, Object.keys(V).map(k => liga(k))), h('a.ver', { href: '../', target: '_blank', rel: 'noopener' }, 'Ver la tienda')), h('main', { id: 'vista' }), h('nav.abajo', { ariaLabel: 'Secciones' }, ['hoy', 'pedidos', 'prendas'].map(k => liga(k, true)), h('button', { type: 'button', onclick: () => mas.showModal() }, icono('menu', 20), h('span', {}, 'Más'))), mas);
}
async function ruta() {
  const z = $('#vista'); if (!z) return; const [, k = 'hoy', resto] = location.hash.split('/'), v = V[k] ? k : 'hoy', mia = ++vez, misma = z.dataset.v === v;
  document.title = `${V[v][0]} | Alvento`; $$('[data-v]', raiz).forEach(e => e.tagName === 'A' && (e.dataset.v === v ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'))); z.dataset.v = v;
  if (!misma) { z.replaceChildren(h('h1', {}, V[v][0]), espera()); scrollTo(0, 0); }
  const nueva = h('div.vista'); try { await V[v][1](nueva, { ir: ruta, a, resto, salir: () => { if (api.muestra) location.href = location.pathname; else puerta(); } }); if (mia === vez) z.replaceChildren(h('h1', {}, V[v][0]), nueva); }
  catch (e) { if (mia !== vez || !z.isConnected) return; console.warn(e); if (e.clave === 'solo_equipo') return activa(); z.replaceChildren(h('h1', {}, V[v][0]), h('div.vacio', {}, h('p', {}, api.explica(e)), boton('Reintentar', () => ruta()))); }
}
async function arranca() {
  if (!api.haySesion()) return puerta(); raiz.className = 'puerta'; raiz.replaceChildren(espera());
  try { if (!await api.fn('es_equipo')) return activa(); } catch (e) { if (!api.haySesion()) return puerta('entra', api.explica(e)); cascaron('No se pudo abrir', h('p.lectura', {}, api.explica(e)), boton('Reintentar', arranca), h('div.ligas', {}, h('button', { type: 'button', onclick: () => { api.sal(); puerta(); } }, 'Usar otra cuenta'), h('a', { href: '?muestra' }, 'Ver con datos de ejemplo'))); return; }
  armazon(); await ruta();
}
addEventListener('hashchange', ruta); api.alPerderSesion(() => setTimeout(() => puerta('entra', 'Tu sesión expiró, tendrás que volver a entrar.'), 0));
let visto = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden) visto = Date.now(); else if (Date.now() - visto > 60000 && !$('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) ruta(); });
(async () => { if (api.muestra) await api.cargaMuestra(); const t = api.deCorreo(); if (t === 'recovery') claveNueva(); else await arranca(); })();

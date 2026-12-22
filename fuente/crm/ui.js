// Piezas del CRM: hojas, avisos, campos que se guardan solos y formatos.
import { $, h, icono, pesos } from '../comun/dom.js';
import { explica } from './api.js';
const ZONA = 'America/Mexico_City';
export const dia = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(d);
export const masDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fecha = iso => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00Z`));
export function hace(iso) { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 10080 ? `hace ${Math.round(m / 1440)} d` : new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)); }
export const centavos = v => { const t = String(v).replace(/[$,\s]/g, ''); return t === '' ? null : /^-?\d{1,6}(\.\d{1,2})?$/.test(t) ? Math.round(parseFloat(t) * 100) : NaN; };
export const enPesos = c => c === null || c === undefined ? '' : String(c / 100);
export const tel = t => t ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : '';
export const whats = (t, texto) => `https://wa.me/52${t}?text=${encodeURIComponent(texto)}`;
export function aviso(texto, mal) { const e = h('p.aviso', { className: `aviso${mal ? ' mal' : ''}` }, texto); const z = $('#avisos'); z.replaceChildren(e); if (z.showPopover) { z.popover = 'manual'; try { z.hidePopover(); } catch { /* no estaba abierto */ } z.showPopover(); } clearTimeout(aviso.t); aviso.t = setTimeout(() => e.remove(), mal ? 6000 : 3000); }
export async function ocupa(b, f) { if (b.disabled) return; b.disabled = true; b.classList.add('esperando'); try { return await f(); } catch (e) { console.warn(e.clave || e); aviso(explica(e), true); } finally { b.disabled = false; b.classList.remove('esperando'); } }
export const boton = (texto, f, { clase = '', ic } = {}) => h(`button.boton${clase ? `.${clase}` : ''}`, { type: 'button', onclick: e => { const b = e.currentTarget; ocupa(b, () => f(b)); } }, ic && icono(ic, 18), texto);
export const campo = (nombre, control, ayuda) => h('label.campo', {}, h('span', {}, nombre), control, ayuda && h('small', {}, ayuda));
/** Se guarda al salir del campo. Si falla, regresa al valor de antes y lo dice. */
export function solo(control, guarda, { lee = c => c.value, listo = 'Guardado.' } = {}) {
  let antes = lee(control), crudo = control.type === 'checkbox' ? control.checked : control.value; const eco = () => { control.type === 'checkbox' ? control.checked = crudo : control.value = crudo; };
  control.addEventListener('change', async () => { const v = lee(control); if (Object.is(v, antes)) return; if (Number.isNaN(v)) { aviso('Escribe solo números, por ejemplo 1290.', true); eco(); return; } control.classList.add('guardando'); try { await guarda(v); antes = v; crudo = control.type === 'checkbox' ? control.checked : control.value; aviso(listo); } catch (e) { eco(); aviso(explica(e), true); } finally { control.classList.remove('guardando'); } }); return control;
}
export const elige = (ops, valor, attrs = {}) => { const s = h('select', attrs, ops.map(([v, t]) => h('option', { value: v }, t))); s.value = valor ?? ''; return s; };
export const interruptor = (nombre, valor, guarda, ayuda) => h('label.interruptor', {}, h('span', {}, nombre, ayuda && h('small', {}, ayuda)), solo(h('input', { type: 'checkbox', role: 'switch', checked: valor }), guarda, { lee: c => c.checked }));
export const pestanas = (ops, actual, f, nombre) => h('div.pestanas', { role: 'group', ariaLabel: nombre }, ops.map(([k, t, n]) => h('button', { type: 'button', ariaPressed: String(k === actual), onclick: () => f(k) }, t, n ? h('b', {}, String(n)) : null)));
export const vacio = (texto, accion) => h('div.vacio', {}, h('p', {}, texto), accion);
export const cifra = (nombre, valor, nota) => h('div.cifra', {}, h('span', {}, nombre), h('strong', {}, valor), nota && h('small', {}, nota));
/* global __CAJAS__ */
const CAJAS = __CAJAS__;
/** Hoodie y pants encimados como en la tienda: cada foto ocupa su parte del mismo cuadro. */
export const maniqui = (a, b) => h('div.maniqui', {}, h('div', {}, [b, a].map(id => { const c = CAJAS[id], e = mini(id, 'pieza'); if (c) e.style.cssText = `left:${c[0] * 100}%;top:${c[1] * 100}%;width:${(c[2] - c[0]) * 100}%;height:${(c[3] - c[1]) * 100}%`; return e; })));
export const mini = (id, clase = 'mini') => h(`img.${clase}`, { src: `../peli/giro-${id}.webp`, alt: '', loading: 'lazy', onerror: e => { e.target.style.visibility = 'hidden'; } });
export const dinero = c => c === null || c === undefined ? 'Por confirmar' : `${c < 0 ? '− ' : ''}${pesos(Math.abs(c))}`;
export async function copia(t, dicho = 'Copiado.') { try { await navigator.clipboard.writeText(t); aviso(dicho); } catch { prompt('Copia este texto:', t); } }
export function csv(nombre, filas) { const c = v => { let t = String(v ?? ''); if (/^[=+\-@\t]/.test(t) && !/^-?[\d.]+$/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; }; const u = URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.map(c).join(',')).join('\r\n')], { type: 'text/csv' })); h('a', { href: u, download: nombre }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
const pila = []; addEventListener('popstate', () => pila.at(-1)?.());
/** Una hoja encima. Escape y el botón Atrás la cierran. */
export function hoja(titulo, contenido, { alCerrar } = {}) {
  const dentro = h('div.hoja-dentro'), d = h('dialog.hoja', { ariaLabel: titulo }, h('header', {}, h('h2', {}, titulo), h('button.redondo', { type: 'button', ariaLabel: 'Cerrar', onclick: () => cierra() }, icono('cerrar'))), dentro); let viva = true;
  const pinta = c => dentro.replaceChildren(...[c].flat(3).filter(Boolean)); pinta(contenido);
  const fin = () => { if (!viva) return; viva = false; pila.splice(pila.indexOf(fin), 1); d.close(); d.remove(); alCerrar?.(); }; function cierra() { if (!viva) return; if (history.state?.hoja) history.back(); else fin(); }
  d.addEventListener('cancel', e => { e.preventDefault(); cierra(); }); d.addEventListener('click', e => e.target === d && cierra()); document.body.append(d); d.showModal(); history.pushState({ hoja: 1 }, ''); pila.push(fin); return { cierra, pinta };
}
export const pregunta = (titulo, texto, si, rojo = true) => new Promise(r => { let ok = false; const p = hoja(titulo, [h('p', {}, texto), h('div.botones', {}, h(`button.boton${rojo ? '.rojo' : '.lleno'}`, { type: 'button', onclick: () => { ok = true; p.cierra(); } }, si), h('button.boton', { type: 'button', onclick: () => p.cierra() }, 'Regresar'))], { alCerrar: () => setTimeout(() => r(ok), 0) }); });

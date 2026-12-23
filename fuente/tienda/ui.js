import { h, $, $$, icono } from '../comun/dom.js';
import { calmado } from './peli.js';
// Pantallas encima de la página. El botón Atrás del celular cierra la de arriba.
const pila = []; let propio = 0;
const fuera = () => $$('body > *:not(.pantalla):not(#avisos):not(script)');
function acomoda() {
  const top = pila.at(-1); for (const e of fuera()) e.inert = Boolean(top); for (const p of pila) p.el.inert = p !== top;
  // Al bloquear el scroll desaparece su barra; se guarda su ancho para que la página no brinque.
  const r = document.documentElement; if (top && !r.classList.contains('quieta')) r.style.setProperty('--sb', `${innerWidth - r.clientWidth}px`); r.classList.toggle('quieta', Boolean(top));
}
export function pantalla({ titulo, clase = '', contenido, alCerrar, foco }) {
  const antes = document.activeElement, el = h(`section.pantalla.${clase || 'hoja'}`, { role: 'dialog', ariaModal: 'true', ariaLabel: titulo, tabIndex: -1 });
  const p = { el }; let vivo = true;
  p.quita = () => { if (!vivo) return; vivo = false; pila.splice(pila.indexOf(p), 1); el.classList.add('yendose'); setTimeout(() => el.remove(), calmado.matches ? 0 : 280); acomoda(); alCerrar?.(); antes?.focus?.({ preventScroll: true }); };
  const cerrar = () => { if (!vivo) return; if (history.state?.alv) { propio++; history.back(); } p.quita(); };
  el.append(h('div.velo', { onclick: cerrar }), h('div.caja', {}, h('header.caja-alto', {}, h('h2', {}, titulo), h('button.redondo', { type: 'button', ariaLabel: 'Cerrar', onclick: cerrar }, icono('cerrar'))), h('div.caja-dentro', {}, contenido)));
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
    if (e.key === 'Tab') { const f = $$('a[href],button:not(:disabled),input:not(:disabled),select,textarea,[tabindex="0"]', el).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f.at(-1); if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  $('#avisos').replaceChildren(); document.body.append(el); pila.push(p); history.pushState({ alv: pila.length }, ''); acomoda(); (foco && $(foco, el) || el).focus({ preventScroll: true });
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('aqui')));
  return { el, cerrar, dentro: $('.caja-dentro', el) };
}
addEventListener('popstate', () => { if (propio) { propio--; return; } pila.at(-1)?.quita(); });
export function aviso(texto, accion) {
  const z = $('#avisos'), e = h('p.aviso', {}, texto, accion && h('button', { type: 'button', onclick: () => { e.remove(); accion[1](); } }, accion[0])); z.replaceChildren(e); setTimeout(() => e.classList.add('yendose'), 4200); setTimeout(() => e.remove(), 4600);
}
export async function copia(texto) { try { await navigator.clipboard.writeText(texto); return true; } catch { const t = h('textarea', { value: texto, style: 'position:fixed;opacity:0' }); document.body.append(t); t.select(); const r = document.execCommand('copy'); t.remove(); return r; } }
export async function comparte({ texto, url, archivo }) {
  if (archivo && navigator.canShare?.({ files: [archivo] })) { try { await navigator.share({ files: [archivo], text: texto }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  else if (!archivo && navigator.share) { try { await navigator.share({ text: texto, url }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  if (archivo) { const u = URL.createObjectURL(archivo); h('a', { href: u, download: archivo.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000); aviso(`${/^video/.test(archivo.type) ? 'El video' : 'La imagen'} se guardó en tus descargas.`); return true; }
  aviso(await copia(url) ? 'Enlace copiado.' : 'No se pudo copiar el enlace.'); return true;
}
/** Un botón que espera: no se puede tocar dos veces. */
export async function ocupa(boton, fn) { if (boton.disabled) return; boton.disabled = true; boton.classList.add('esperando'); try { return await fn(); } finally { boton.disabled = false; boton.classList.remove('esperando'); } }
/** Números que cuentan hasta su valor. */
export function cuenta(el, valor, formato) {
  const de = el._v ?? valor; el._v = valor; cancelAnimationFrame(el._r); if (calmado.matches || de === valor) { el.textContent = formato(valor); return; }
  const t0 = performance.now(), paso = t => { const k = Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3; el.textContent = formato(Math.round((de + (valor - de) * e) / 100) * 100); if (k < 1) el._r = requestAnimationFrame(paso); else el.textContent = formato(valor); }; el._r = requestAnimationFrame(paso);
}
/* ── Imágenes para compartir (1080 × 1920) ── */
import { MARCA } from '../comun/marca.js';
export const ARENA = ['#dccfbf', '#c9b9a7', '#b09b84'];
export async function lamina(pinta, nombre, conFirma = true) {
  await document.fonts.load('700 40px Archivo'); const c = h('canvas', { width: 1080, height: 1920 }), x = c.getContext('2d'); fondo(x); await pinta(x); if (conFirma) firma(x);
  const b = await new Promise(r => c.toBlob(r, 'image/png')); return new File([b], nombre, { type: 'image/png' });
}
export function fondo(x) { const g = x.createRadialGradient(540, 820, 80, 540, 960, 1150); ARENA.forEach((k, i) => g.addColorStop([0, .55, 1][i], k)); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920); }
export function firma(x, tinta = '#121316') { x.save(); x.fillStyle = tinta; x.translate(540 - 130, 1660); x.scale(.26, .26); x.fill(new Path2D(MARCA.d)); x.restore(); }
/** La marca enorme detrás de la ropa, apenas más oscura que la arena. */
export function fondoMarca(x) { x.save(); x.fillStyle = '#b7a48e'; const k = 1180 / MARCA.w; x.translate(-50, 700); x.scale(k, k); x.fill(new Path2D(MARCA.d)); x.restore(); }
export const renglon = (x, t, y, tam, peso = 500) => letrero(x, t, y, tam, peso);
/** Escribe centrado y achica la letra hasta que quepa. */
export function letrero(x, t, y, tam, peso = 700) { let k = tam; x.fillStyle = '#121316'; x.textAlign = 'center'; do { x.font = `${peso} ${k}px Archivo`; k -= 4; } while (x.measureText(t).width > 940 && k > 20); x.fillText(t, 540, y); }

import { h, $, $$, icono } from '../comun/dom.js';
import { ponCapa, despierta } from './escena.js';
import { calmado } from './viento.js';
// Pantallas encima de la página. El botón Atrás del celular cierra la de arriba.
const pila = []; let propio = 0;
const fuera = () => $$('body > *:not(.pantalla):not(#aire):not(#avisos):not(script)');
function acomoda() {
  const top = pila.at(-1); for (const e of fuera()) e.inert = Boolean(top); for (const p of pila) p.el.inert = p !== top;
  document.documentElement.classList.toggle('quieta', Boolean(top)); ponCapa(top?.capa || null);
}
export function pantalla({ titulo, clase = '', contenido, capa = null, alCerrar, foco }) {
  const antes = document.activeElement, el = h(`section.pantalla.${clase || 'hoja'}`, { role: 'dialog', ariaModal: 'true', ariaLabel: titulo, tabIndex: -1 });
  const p = { el, capa }; let vivo = true;
  p.quita = () => { if (!vivo) return; vivo = false; pila.splice(pila.indexOf(p), 1); el.classList.add('yendose'); setTimeout(() => el.remove(), calmado.matches ? 0 : 280); acomoda(); alCerrar?.(); antes?.focus?.({ preventScroll: true }); despierta(); };
  const cerrar = () => { if (!vivo) return; if (history.state?.alv) { propio++; history.back(); } p.quita(); };
  el.append(h('div.velo', { onclick: cerrar }), h('div.caja', {}, h('header.caja-alto', {}, h('h2', {}, titulo), h('button.redondo', { type: 'button', ariaLabel: 'Cerrar', onclick: cerrar }, icono('cerrar'))), h('div.caja-dentro', {}, contenido)));
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
    if (e.key === 'Tab') { const f = $$('a[href],button:not(:disabled),input:not(:disabled),select,textarea,[tabindex="0"]', el).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f.at(-1); if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  document.body.append(el); pila.push(p); history.pushState({ alv: pila.length }, ''); acomoda(); (foco && $(foco, el) || el).focus({ preventScroll: true });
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
  if (archivo) { const u = URL.createObjectURL(archivo); h('a', { href: u, download: archivo.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000); aviso('La imagen se guardó en tus descargas.'); return true; }
  aviso(await copia(url) ? 'Enlace copiado.' : 'No se pudo copiar el enlace.'); return true;
}
/** Un botón que espera: no se puede tocar dos veces. */
export async function ocupa(boton, fn) { if (boton.disabled) return; boton.disabled = true; boton.classList.add('esperando'); try { return await fn(); } finally { boton.disabled = false; boton.classList.remove('esperando'); } }
/** Números que cuentan hasta su valor. */
export function cuenta(el, valor, formato) {
  const de = el._v ?? valor; el._v = valor; cancelAnimationFrame(el._r); if (calmado.matches || de === valor) { el.textContent = formato(valor); return; }
  const t0 = performance.now(), paso = t => { const k = Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3; el.textContent = formato(Math.round((de + (valor - de) * e) / 100) * 100); if (k < 1) el._r = requestAnimationFrame(paso); else el.textContent = formato(valor); }; el._r = requestAnimationFrame(paso);
}

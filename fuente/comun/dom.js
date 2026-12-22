// Lo mínimo para armar pantallas sin meter nunca texto ajeno como HTML.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...hijos) {
  const [t, ...clases] = tag.split('.'); const e = document.createElement(t || 'div'); if (clases.length) e.className = clases.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'data') Object.assign(e.dataset, v);
    else if (k in e && !['list', 'form', 'type', 'href', 'style'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e;
}
const TRAZOS = {
  cerrar: 'M6 6l12 12M18 6L6 18', bolsa: 'M5 8.5h14l-1.1 11.5H6.1zM9 8.5V7a3 3 0 0 1 6 0v1.5', corazon: 'M12 19.6S4.2 15 4.2 9.5A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.8 2.3c0 5.5-7.8 10.1-7.8 10.1z',
  mandar: 'M20 4L10.5 13.5M20 4l-6 16-3.5-6.5L4 10z', izq: 'M14.5 6l-6 6 6 6', der: 'M9.5 6l6 6-6 6', mas: 'M12 5.5v13M5.5 12h13', menos: 'M5.5 12h13', viento: 'M3 9.5h11a2.7 2.7 0 1 0-2.6-3.5M3 13.5h15.5a2.6 2.6 0 1 1-2.5 3.4M3 17.5h7',
  girar: 'M4 12a8 3.4 0 1 0 8-3.4M12 5.6L9.4 8.6l2.6 3', palomita: 'M5.5 12.5l4.3 4.3 8.7-9.3', menu: 'M4 8.5h16M4 15.5h16', bajar: 'M12 4.5v11M7 11l5 5 5-5M5 20h14', percha: 'M12 9V7.8a2.1 2.1 0 1 0-2.1-2.1M12 9l8.6 6.2c1 .8.5 2.3-.8 2.3H4.200c-1.300 0-1.800-1.500-.8-2.300z', dinero: 'M4 19.500V12M9.300 19.500V5M14.700 19.500V9.500M20 19.500V14', etiqueta: 'M4 12.500V4.500h8l8 8-7.500 7.500zM8.200 8.700h.01', cintas: 'M3.500 6c5 2.500 12 2.500 17 0M8 7.400l-1 11.600M12.500 7.900l.8 9.100M17 7.300l1.500 8.200', campana: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10.500 20.500h3', perillas: 'M4 8h9M18 8h2M4 16h2M11 16h9M15.500 5.700v4.600M8.500 13.700v4.600', regla: 'M3.5 8.5h17v7h-17zM7.5 8.5v3M11 8.5v4M14.5 8.5v3M18 8.5v4'
};
export function icono(n, t = 22) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: t, height: t, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: `i i-${n}` })) s.setAttribute(k, v);
  p.setAttribute('d', TRAZOS[n]); s.append(p); return s;
}
export const pesos = c => `$${(c / 100).toLocaleString('es-MX', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const tel10 = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 10 ? d : /^(52|521)\d{10}$/.test(d) ? d.slice(-10) : null; };
/** Un nombre que llegó en un enlace: corto, sin símbolos ni enlaces. */
export const nombreLimpio = v => String(v || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
export const guarda = { lee(k, d) { try { const v = JSON.parse(localStorage.getItem(`alv.${k}`)); return v ?? d; } catch { return d; } }, pon(k, v) { try { v === null ? localStorage.removeItem(`alv.${k}`) : localStorage.setItem(`alv.${k}`, JSON.stringify(v)); } catch { /* sin espacio o en privado */ } } };
export const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

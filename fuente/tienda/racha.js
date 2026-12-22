// Racha: cada compra con tu enlace amarra una cinta a tu hilo.
import { $, h, icono, guarda, nombreLimpio, uuid, pesos, tel10 } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { ajustes, alCambiarDatos } from './datos.js';
import { comparte, copia, aviso, ocupa } from './ui.js';
import { escena, g, luzDia, acota } from './escena.js';
import { viento, rafaga } from './viento.js';
export const visita = () => { let v = guarda.lee('visita', null); if (!/^[0-9a-f-]{36}$/.test(v || '')) guarda.pon('visita', v = uuid()); return v; };
const sitio = () => new URL(document.documentElement.dataset.raiz, location.href).href;
let yo = null, muestra = 5;
export async function llegada() {
  const q = new URLSearchParams(location.search), c = q.get('r'), llave = new URLSearchParams(location.hash.slice(1)).get('racha');
  // Enlace que da el equipo a quien perdió su teléfono: viaja después del #, no llega a ningún servidor.
  if (/^[a-z2-9]{7}\.[A-Za-z2-9]{32}$/.test(llave || '')) { const [codigo, k] = llave.split('.'); guarda.pon('racha', { codigo, llave: k }); history.replaceState(null, '', location.pathname + '#racha'); }
  if (!/^[a-z2-9]{7}$/i.test(c || '')) return null;
  try { return nombreLimpio(await rpc('racha_llegada', { p_codigo: c, p_visita: visita() })) || null; } catch { return null; }
}
export function montaRacha(sec) {
  const zona = $('.racha-panel', sec), hilo = $('.racha-hilo', sec);
  const enlace = () => `${sitio()}?r=${yo.codigo}`;
  function pinta() {
    if (!yo) {
      const n = h('input', { autocomplete: 'given-name', maxLength: 40, required: true, id: 'r-nombre' }), t = h('input', { type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, required: true, placeholder: '10 dígitos', id: 'r-tel' }), mal = h('p.falla', { role: 'alert' }), b = h('button.boton.lleno', { type: 'submit' }, 'Empezar mi racha');
      zona.replaceChildren(h('form.racha-forma', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(b, async () => {
        mal.textContent = ''; if (!nombreLimpio(n.value)) { mal.textContent = 'Escribe tu nombre, es lo que verán tus amigos.'; n.focus(); return; } if (!tel10(t.value)) { mal.textContent = explica({ clave: 'telefono_invalido' }); t.focus(); return; }
        try { const r = await rpc('racha_alta', { p_nombre: nombreLimpio(n.value), p_telefono: t.value }); guarda.pon('racha', { codigo: r.codigo, llave: r.llave }); yo = r; rafaga(1.3); pinta(); } catch (x) { mal.textContent = explica(x); }
      }); } }, h('label', {}, 'Tu nombre', n), h('label', {}, 'Tu WhatsApp', t), b, mal, h('p.nota', {}, 'Tu nombre aparece en el enlace que mandes. Tu número solo lo ve el equipo de ALVENTO.'))); return;
    }
    const c = yo.cintas; zona.replaceChildren(h('div.racha-mia', {}, h('p.racha-cifra', {}, h('strong', {}, String(c)), h('span', {}, c === 1 ? 'cinta amarrada' : 'cintas amarradas')),
      h('p', {}, c ? `${yo.nombre}, tu hilo ya lleva ${c === 1 ? 'una cinta' : `${c} cintas`}.` : `${yo.nombre}, tu hilo está listo. La primera cinta llegará con la primera compra de tu enlace.`), yo.en_camino > 0 && h('p.nota', {}, `${yo.en_camino === 1 ? 'Un pedido espera' : `${yo.en_camino} pedidos esperan`} confirmación.`), yo.saldo > 0 && h('p.nota', {}, `Tienes ${pesos(yo.saldo)} a favor, úsalos en tu siguiente pedido por WhatsApp.`),
      h('div.botones', {}, h('button.boton.lleno', { type: 'button', onclick: () => comparte({ texto: 'Mira esto, es ALVENTO.', url: enlace() }) }, 'Pasar la racha'), h('button.boton', { type: 'button', onclick: async () => aviso(await copia(enlace()) ? 'Enlace copiado.' : 'No se pudo copiar el enlace.') }, 'Copiar enlace'), h('button.boton', { type: 'button', onclick: e => ocupa(e.currentTarget, imagen) }, 'Imagen para historias'))));
  }
  async function imagen() {
    await Promise.all(['800 40px Archivo', 'italic 40px "Instrument Serif"', '400 34px "IBM Plex Mono"'].map(f => document.fonts.load(f))); const c = h('canvas', { width: 1080, height: 1920 }), x = c.getContext('2d'), n = Math.min(yo.cintas, 24);
    const gr = x.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, '#e9c79b'); gr.addColorStop(.5, '#cf8d4a'); gr.addColorStop(1, '#2a1d14'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1920);
    const fy = v => 760 + Math.sin(v * 6.1 + yo.codigo.charCodeAt(0)) * 46 + v * 40; x.strokeStyle = '#17140f'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 100; i++) x.lineTo(-20 + i * 11.2, fy(i / 100)); x.stroke();
    for (let i = 0; i < n; i++) { const u = (i + 1) / (n + 1), px = u * 1080, py = fy(u), L = 260 + (i * 73 % 120), w = Math.min(46, 700 / n); x.fillStyle = i % 5 === 2 ? '#8a3f16' : i % 2 ? '#f6f1ea' : '#17140f'; x.beginPath(); const pts = Array.from({ length: 21 }, (_, k) => { const s = k / 20; return [px + s * s * 170 + Math.sin(s * 6 + i) * 16 * s, py + s * L]; }); pts.forEach(p => x.lineTo(p[0] - w / 2, p[1])); pts.reverse().forEach(p => x.lineTo(p[0] + w / 2, p[1])); x.fill(); }
    x.textAlign = 'center'; x.fillStyle = '#17140f'; x.font = '800 118px Archivo'; x.fillText('ALVENTO', 540, 330); x.font = 'italic 74px "Instrument Serif"'; x.fillText('El viento marca el camino.', 540, 440);
    x.fillStyle = '#f6f1ea'; x.font = '800 96px Archivo'; x.fillText(n ? `${yo.cintas} ${yo.cintas === 1 ? 'cinta' : 'cintas'}` : 'Mi racha empieza', 540, 1450); x.font = '500 44px Archivo'; x.fillText(`La racha de ${yo.nombre}`, 540, 1530); x.font = '400 34px "IBM Plex Mono"'; x.fillText(enlace().replace(/^https?:\/\//, ''), 540, 1700);
    const b = await new Promise(r => c.toBlob(r, 'image/png')); await comparte({ texto: enlace(), archivo: new File([b], 'mi-racha-alvento.png', { type: 'image/png' }) });
  }
  const premio = $('[data-premio]', sec); alCambiarDatos(() => { premio.hidden = !(ajustes.racha.premio > 0); if (!premio.hidden) premio.textContent = `Cada cinta te deja ${pesos(ajustes.racha.premio)} a favor. ${ajustes.racha.nota}`; });
  pinta(); const mia = guarda.lee('racha', null);
  if (mia) rpc('racha_ver', { p_codigo: mia.codigo, p_llave: mia.llave }).then(r => { if (r) { yo = r; pinta(); } }).catch(() => {});
  escena({ el: hilo, pinta(gg, dt, c) {
    const n = yo ? yo.cintas : muestra, N = Math.min(n, innerWidth < 700 ? 14 : 30), y0 = c.top + c.height * .16, w = innerWidth, cur = u => y0 + Math.sin(u * 3.14159) * c.height * .10 * (1 - viento.fuerza * .5) + Math.sin(u * 9 - viento.t * 2.2) * 5 * (1 + viento.fuerza * 3), pts = [];
    for (let i = 0; i <= 70; i++) pts.push(w * i / 70 * 1.04 - w * .02, cur(i / 70)); g.linea(pts, 1.9, luzDia.tinta);
    const TONOS = [[.96, .94, .90], [.70, .37, .13], [.11, .10, .10], [.66, .65, .64]];
    for (let i = 0; i < N; i++) { const u = (i + 1) / (N + 1), an = acota(w / N * .34, 12, 34); g.tela({ modo: 2, x: w * u, y: cur(u), w: an, h: c.height * (.44 + (i * 37 % 20) / 90), p: i * 1.7, tono: TONOS[i % 4], alfa: yo ? 1 : .5 }); }
  } });
}

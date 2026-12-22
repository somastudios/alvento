// Tu nombre al viento: lo que escribes ondea en una bandera y te la llevas.
import { $, h } from '../comun/dom.js';
import { escena, g, texturaDe, vista, alPintar, luzDia, hay3d } from './escena.js';
import { viento, rafaga } from './viento.js';
import { comparte, aviso, ocupa } from './ui.js';
export function letrero(texto, w = 1024, alto = 512, { fuente = 'Archivo', peso = 900, estira = '125%', margen = .10 } = {}) {
  const c = h('canvas', { width: w, height: alto }), x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; let t = 400; try { x.fontStretch = 'expanded'; } catch { /* Safari */ }
  const pone = () => { x.font = `${peso} ${t}px ${fuente}`; return x.measureText(texto); }; let m = pone(); while (t > 20 && (m.width > w * (1 - margen * 2) || m.actualBoundingBoxAscent > alto * .72)) { t -= 6; m = pone(); }
  x.fillText(texto, w / 2, alto / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return c;
}
export function montaNombre(sec) {
  const foro = $('.nombre-foro', sec), campo = $('input', sec), quieto = $('.nombre-quieto', sec), bImg = $('[data-hace="imagen"]', sec), bVid = $('[data-hace="video"]', sec); let tex = null, caja = null, texto = 'TU NOMBRE';
  const limpia = v => v.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’&-]/gu, '').slice(0, 14).toLocaleUpperCase('es'); const pinta = () => { texto = limpia(campo.value).trim() || 'TU NOMBRE'; quieto.textContent = texto; tex = texturaDe(letrero(texto), tex); };
  document.fonts.load('900 40px Archivo').then(pinta); campo.addEventListener('input', () => { pinta(); rafaga(.35); });
  escena({ el: foro, alVolver() { tex = null; pinta(); }, pinta(gg, dt, c) { const w = Math.min(c.width * .92, c.height * 1.75), hh = w * .5, x = c.left + c.width / 2, y = c.top + c.height / 2; caja = c; g.linea([x - w / 2, y - hh * .62, x - w / 2, y + hh * .95], 2.4, luzDia.tinta); if (tex) g.tela({ modo: 1, x, y, w, h: hh, tono: [.93, .88, .82], tinta: [.09, .08, .07], tex }); } });
  /* Compone el cuadro vertical: cielo, bandera y firma. */
  function compone(x, lienzo) { const gr = x.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, '#f0dcc0'); gr.addColorStop(.6, '#d79a58'); gr.addColorStop(1, '#8b4c20'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1920); if (lienzo && caja) { const k = lienzo.width / vista().W, s = Math.min(1080 / caja.width, 1100 / caja.height); x.drawImage(lienzo, caja.left * k, caja.top * k, caja.width * k, caja.height * k, 540 - caja.width * s / 2, 860 - caja.height * s / 2, caja.width * s, caja.height * s); } else { x.fillStyle = '#17140f'; x.textAlign = 'center'; x.font = '900 120px Archivo'; x.fillText(texto, 540, 880); }
    x.fillStyle = '#17140f'; x.textAlign = 'center'; x.font = 'italic 84px "Instrument Serif"'; x.fillText('El viento marca el camino.', 540, 330); x.fillStyle = '#f6f1ea'; x.font = '900 74px Archivo'; x.fillText('ALVENTO', 540, 1640); }
  const cuadro = () => new Promise(r => { const c = h('canvas', { width: 1080, height: 1920 }); if (!hay3d()) { compone(c.getContext('2d'), null); r(c); } else alPintar(l => { compone(c.getContext('2d'), l); r(c); }); });
  bImg.addEventListener('click', () => ocupa(bImg, async () => { await document.fonts.ready; rafaga(.6); const c = await cuadro(), b = await new Promise(r => c.toBlob(r, 'image/png')); await comparte({ texto: 'Mi nombre al viento, con ALVENTO.', archivo: new File([b], 'mi-nombre-al-viento.png', { type: 'image/png' }) }); }));
  const tipo = window.MediaRecorder && ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!tipo || !hay3d() || !HTMLCanvasElement.prototype.captureStream) bVid.hidden = true;
  bVid.addEventListener('click', () => ocupa(bVid, async () => {
    await document.fonts.ready; const c = h('canvas', { width: 720, height: 1280 }), x = c.getContext('2d'), partes = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 6e6 }); x.scale(2 / 3, 2 / 3); rec.ondataavailable = e => e.data.size && partes.push(e.data); const fin = new Promise(r => { rec.onstop = r; });
    aviso('Grabando cuatro segundos, no te muevas de aquí.'); const t0 = performance.now(); let sigue = true; const paso = l => { compone(x, l); if (sigue) requestAnimationFrame(() => alPintar(paso)); }; alPintar(paso); rec.start(); while (performance.now() - t0 < 4000) { await new Promise(r => setTimeout(r, 200)); if (performance.now() - t0 > 700 && performance.now() - t0 < 950) rafaga(1.2, 1); } sigue = false; rec.stop(); await fin;
    const ext = tipo.includes('mp4') ? 'mp4' : 'webm'; await comparte({ texto: 'Mi nombre al viento, con ALVENTO.', archivo: new File([new Blob(partes, { type: tipo.split(';')[0] })], `mi-nombre-al-viento.${ext}`, { type: tipo.split(';')[0] }) });
  }));
}

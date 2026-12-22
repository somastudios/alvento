// Sóplale: el micrófono (o el dedo) se vuelve viento. El audio se mide aquí mismo,
// en el teléfono: no se graba, no se guarda y no sale a ningún lado.
import { $, h, icono } from '../comun/dom.js';
import { escena, g, cuerpo, mueve, acota, suave, hay3d, alPintar, despierta } from './escena.js';
import { viento, beaufort, rafaga, calmado } from './viento.js';
import { comparte, aviso, ocupa } from './ui.js';
export function montaSoplo(sec) {
  const foro = $('.soplo-foro', sec), boton = $('.soplo-boton', sec), num = $('.beaufort-n', sec), nom = $('.beaufort-nombre', sec), aguja = $('.beaufort-aguja', sec), fin = $('.soplo-fin', sec);
  let audio = null, nivel = 0, dedo = 0, maximo = 0, vuelo = 0, vv = 0, ido = false, ultimo = -1, sinSoplo = 0;
  const b = cuerpo('hoodie-gris', { ligera: 1.15 });
  function apaga() { if (!audio) return; audio.pistas.getTracks().forEach(t => t.stop()); audio.ctx.close(); audio = null; nivel = 0; boton.textContent = 'Soplar'; boton.setAttribute('aria-pressed', 'false'); }
  boton.addEventListener('click', () => {
    if (audio) { termina(); return; }
    ocupa(boton, async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin micrófono');
        const pistas = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ctx = new (window.AudioContext || webkitAudioContext)(); await ctx.resume();
        const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .5; ctx.createMediaStreamSource(pistas).connect(an); audio = { pistas, ctx, an, d: new Uint8Array(an.frequencyBinCount), piso: 60, desde: performance.now() }; maximo = 0; sinSoplo = 0; fin.hidden = true; boton.textContent = 'Ya soplé'; boton.setAttribute('aria-pressed', 'true'); { const c = foro.getBoundingClientRect(); if (c.top < 0 || c.bottom > innerHeight) scrollTo({ top: scrollY + c.top - 58, behavior: calmado.matches ? 'auto' : 'smooth' }); } aviso('Acércate al micrófono y sopla.');
      } catch (e) { aviso(e.name === 'NotAllowedError' ? 'Sin micrófono no hay problema, desliza el dedo rápido sobre la sudadera.' : 'No encontramos tu micrófono, desliza el dedo rápido sobre la sudadera.'); }
    });
  });
  // Un soplido es ruido grave, fuerte y sostenido; la voz sube y baja.
  function oye(dt) {
    if (!audio) { nivel = 0; return; } audio.an.getByteFrequencyData(audio.d); let s = 0; const n = Math.max(6, Math.round(500 / (audio.ctx.sampleRate / 1024))); for (let i = 1; i <= n; i++) s += audio.d[i]; s /= n;
    audio.piso += (Math.min(s, audio.piso + 30) - audio.piso) * dt * .15; const v = acota((s - audio.piso - 26) / (232 - audio.piso)) ** 1.3; nivel += (v * 1.12 - nivel) * Math.min(1, dt * (v > nivel ? 5 : 2.2));
  }
  let ux = null, ut = 0; foro.addEventListener('pointermove', e => { if (ux !== null) { const v = Math.abs(e.clientX - ux) / Math.max(8, e.timeStamp - ut); dedo = Math.min(1.08, dedo + acota(v / 4.2) * .16); } ux = e.clientX; ut = e.timeStamp; }, { passive: true }); foro.addEventListener('pointerleave', () => { ux = null; });
  foro.tabIndex = 0; foro.style.touchAction = 'pan-y'; foro.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dedo = Math.min(1.08, dedo + .2); despierta(); } });
  function termina() {
    const f = beaufort(maximo); apaga(); if (maximo < .12) { aviso('Casi no se sintió, sopla más cerca del micrófono.'); return; }
    fin.hidden = false; $('.soplo-llegaste', fin).textContent = `Llegaste a ${f.nombre.toLowerCase()}`; $('.soplo-manda', fin).onclick = e => ocupa(e.currentTarget, () => imagen(f));
  }
  async function imagen(f) {
    await document.fonts.ready; const c = h('canvas', { width: 1080, height: 1920 }), x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, '#f1e6d9'); gr.addColorStop(1, '#cfae8d'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1920);
    x.textAlign = 'center'; x.fillStyle = '#17140f'; x.font = '900 620px Archivo'; x.globalAlpha = .12; x.fillText(String(f.n), 540, 860); x.globalAlpha = 1;
    const img = new Image(); img.src = `${document.documentElement.dataset.raiz}img/prendas/hoodie-gris-espalda.webp`; await img.decode(); x.save(); x.translate(540, 860); x.rotate(-.05 - f.n * .02); x.drawImage(img, -400, -418, 800, 836); x.restore();
    x.font = 'italic 88px "Instrument Serif"'; x.fillText('Le soplé a la sudadera', 540, 270); x.font = '900 108px Archivo'; const t = f.nombre.toUpperCase(); while (x.measureText(t).width > 940) x.font = `900 ${parseInt(x.font.slice(4)) - 6}px Archivo`; x.fillText(t, 540, 1510); x.font = '500 46px Archivo'; x.fillText(`Fuerza ${f.n} de 12 en la escala Beaufort`, 540, 1590); x.font = '800 54px Archivo'; x.fillText('ALVENTO', 540, 1770);
    const bl = await new Promise(r => c.toBlob(r, 'image/png')); await comparte({ texto: `Llegué a ${f.nombre.toLowerCase()}. A ver tú: ${new URL(document.documentElement.dataset.raiz, location.href).href}#soplale`, archivo: new File([bl], 'soplale-alvento.png', { type: 'image/png' }) });
  }
  $('.soplo-otra', fin).addEventListener('click', () => { fin.hidden = true; maximo = 0; });
  function avanza(dt) {
    oye(dt); dedo *= Math.exp(-dt * .9); const f = Math.max(nivel, dedo); viento.soplo = f; maximo = Math.max(maximo, f); const r = beaufort(f);
    if (r.n !== ultimo) { ultimo = r.n; num.textContent = r.n; nom.textContent = r.nombre; } aguja.style.transform = `scaleX(${acota(f, .01)})`;
    if (audio && maximo > .3) { sinSoplo = f < .12 ? sinSoplo + dt : 0; if (sinSoplo > 1.6) termina(); } else if (!audio && fin.hidden && maximo > .55 && f < .1) termina();
    if (f > .86 && !ido) { ido = true; vv = .2; } return f;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) apaga(); });
  escena({ el: foro, alSalir() { if (audio && performance.now() - audio.desde < 1500) return; apaga(); dedo = 0; viento.soplo = 0; }, pinta(gg, dt, c) {
    const f = avanza(dt), W = innerWidth; if (c.bottom < innerHeight * .15 || c.top > innerHeight * .85) { viento.soplo = 0; if (audio && performance.now() - audio.desde > 1500) apaga(); }
    if (ido) { vv += dt * 1.15; vuelo += vv * dt; if (vuelo > 1.5) { ido = false; vv = 0; vuelo = -1; dedo = 0; } } else if (vuelo < 0) vuelo = Math.min(0, vuelo + dt * .5 * (.12 - vuelo));
    const v = calmado.matches ? 0 : vuelo, al = Math.min(c.height * .86, c.width * .92); mueve(b, dt); const d = viento.x < 0 ? -1 : 1, e = v > 0 ? v * v : 0, s = v < 0 ? -v : 0;
    const guarda = b.ladeo; b.ladeo += d * (e * 1.7 - s * .5); b.meta = Math.PI * (f > .45 || maximo > .45 ? 1 : 0);
    const x = c.left + c.width / 2 + b.x * 1.4 + d * e * W * .75 - d * s * s * W * .6, y = c.top + c.height * .47 + b.y * 1.4 - e * c.height * .8 - Math.sin(s * 3.14) * 60 - s * c.height * .5;
    g.sombra(b, { x: c.left + c.width / 2 + b.x * 2, y: c.top + c.height * .955, ancho: al * .8 * (1 - f * .3), alto: 56, fuerza: .42 * (1 - acota(Math.abs(v) * 1.6)) * (1 - f * .4) }); g.prenda(b, { x, y, alto: al }); b.ladeo = guarda;
  } });
  if (!hay3d()) { const id = setInterval(() => { if (!document.hidden) avanza(.05); }, 50); addEventListener('pagehide', () => clearInterval(id), { once: true }); }
}

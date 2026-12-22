// Tira el hoodie de un soplido: el micrófono (o el dedo) mueve la película del tendedero.
// El audio se mide aquí mismo, en el teléfono: no se graba y no sale a ningún lado.
import { $, h } from '../comun/dom.js';
import { serie, lector, anima, vigila, acota, mezcla, calmado } from './peli.js';
import { comparte, aviso, ocupa, lamina, letrero } from './ui.js';
const BEAUFORT = ['Calma', 'Ventolina', 'Brisa muy débil', 'Brisa ligera', 'Brisa moderada', 'Brisa fresca', 'Brisa fuerte', 'Viento fuerte', 'Temporal', 'Temporal fuerte', 'Temporal duro', 'Borrasca', 'Huracán'];
const beaufort = f => { const n = Math.max(0, Math.min(12, Math.round(f * 12))); return { n, nombre: BEAUFORT[n] }; };
// Fuerza (0 a 1) → cuadro de la película. Del 60 en adelante ya se fue.
const CURVA = [[0, 2], [.2, 11], [.4, 19], [.6, 27], [.8, 37], [1, 52]], FIN = 85;
const MANO = matchMedia('(pointer: fine)').matches ? 'el cursor' : 'el dedo';
const cuadro = f => { for (let i = 1; i < CURVA.length; i++) if (f <= CURVA[i][0]) { const [a, x] = CURVA[i - 1], [b, y] = CURVA[i]; return mezcla(x, y, (f - a) / (b - a)); } return CURVA.at(-1)[1]; };
export function montaSoplo(sec) {
  const foro = $('.soplo-foro', sec), boton = $('.soplo-boton', sec), num = $('.soplo-n', sec), nom = $('.soplo-nombre', sec), aguja = $('.soplo-aguja', sec), fin = $('.soplo-fin', sec), llego = $('.soplo-llegaste', fin);
  $('.mano', sec).textContent = MANO; const s = serie(`peli/tendedero-${innerWidth < 861 ? 'm' : 'g'}.bin`), l = lector(s, { guarda: 16 }); l.alPintar(() => { if (!l.lienzo.isConnected) { foro.append(l.lienzo); foro.classList.add('con-peli'); } });
  let audio = null, nivel = 0, dedo = 0, maximo = 0, ultimo = -1, callado = 0, k = 2, estado = 'cuelga', espera = 0, t = 0, tiro = false;
  const lee = () => { boton.textContent = audio ? 'Terminar' : 'Usar el micrófono'; boton.setAttribute('aria-pressed', String(Boolean(audio))); };
  function apaga() { if (!audio) return; audio.pistas.getTracks().forEach(x => x.stop()); audio.ctx.close(); audio = null; nivel = 0; lee(); }
  boton.addEventListener('click', () => {
    if (audio) { termina(); return; }
    ocupa(boton, async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin micrófono');
        const pistas = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ctx = new (window.AudioContext || webkitAudioContext)(); await ctx.resume();
        const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .5; ctx.createMediaStreamSource(pistas).connect(an); audio = { pistas, ctx, an, d: new Uint8Array(an.frequencyBinCount), piso: 60, desde: performance.now() };
        maximo = 0; callado = 0; tiro = false; fin.hidden = true; const c = foro.getBoundingClientRect(); if (c.top < 0 || c.bottom > innerHeight) foro.scrollIntoView({ block: 'center', behavior: calmado.matches ? 'auto' : 'smooth' }); aviso('Acércate al micrófono y sopla.');
      } catch (e) { aviso(e.name === 'NotAllowedError' ? `No hay permiso para el micrófono, pasa ${MANO} rápido sobre el hoodie.` : `No encontramos tu micrófono, pasa ${MANO} rápido sobre el hoodie.`); }
    }).then(lee);
  });
  // Un soplido es ruido grave, fuerte y sostenido; la voz sube y baja.
  function oye(dt) {
    if (!audio) { nivel = 0; return; } audio.an.getByteFrequencyData(audio.d); let x = 0; const n = Math.max(6, Math.round(500 / (audio.ctx.sampleRate / 1024))); for (let i = 1; i <= n; i++) x += audio.d[i]; x /= n;
    audio.piso += (Math.min(x, audio.piso + 30) - audio.piso) * dt * .15; const v = acota((x - audio.piso - 26) / (232 - audio.piso)) ** 1.3; nivel += (v * 1.12 - nivel) * Math.min(1, dt * (v > nivel ? 5 : 2.2));
  }
  let ux = null, ut = 0; foro.addEventListener('pointermove', e => { if (ux !== null) { const v = Math.abs(e.clientX - ux) / Math.max(8, e.timeStamp - ut); dedo = Math.min(1.08, dedo + acota(v / 4.2) * .16); } ux = e.clientX; ut = e.timeStamp; }, { passive: true }); foro.addEventListener('pointerleave', () => { ux = null; });
  foro.tabIndex = 0; foro.style.touchAction = 'pan-y'; foro.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dedo = Math.min(1.08, dedo + .22); } });
  function termina() {
    const f = beaufort(maximo); apaga(); if (maximo < .12) { aviso('Casi no se sintió, sopla más cerca del micrófono.'); return; }
    fin.hidden = false; llego.textContent = tiro ? `Lo tiraste con fuerza ${f.n}, ${f.nombre.toLowerCase()}.` : `Llegaste a fuerza ${f.n}, ${f.nombre.toLowerCase()}. El hoodie sigue colgado.`; $('.soplo-manda', fin).onclick = e => ocupa(e.currentTarget, () => imagen(f));
  }
  async function imagen(f) {
    const archivo = await lamina(async x => {
      const q = s.cerca(Math.min(70, Math.round(cuadro(Math.min(1, f.n / 12))))), foto = q >= 0 ? await createImageBitmap(s.trozos[q]) : null; if (foto) { const a = 1500, w = a * foto.width / foto.height, v = acota((q - 20) / 30), cx = foto.width < foto.height ? .5 + .2 * v : .63 + .12 * v; x.drawImage(foto, 540 - cx * w, 330, w, a); } // el hoodie al centro, aunque ya vaya volando
      letrero(x, `Fuerza ${f.n} de 12`, 330, 128, 760); letrero(x, f.nombre, 420, 62, 500);
    }, 'soplido-alvento.png');
    await comparte({ texto: `Llegué a fuerza ${f.n} soplándole a un hoodie. Inténtalo aquí: ${new URL(document.documentElement.dataset.raiz, location.href).href}#soplale`, archivo });
  }
  $('.soplo-otra', fin).addEventListener('click', () => { fin.hidden = true; maximo = 0; tiro = false; });
  function paso(dt) {
    t += dt; oye(dt); dedo *= Math.exp(-dt * .9); const f = Math.max(nivel, dedo); maximo = Math.max(maximo, f); const r = beaufort(f);
    if (r.n !== ultimo) { ultimo = r.n; num.textContent = r.n; nom.textContent = r.nombre; } aguja.style.transform = `scaleX(${acota(f, .004)})`;
    if (audio && maximo > .3) { callado = f < .12 ? callado + dt : 0; if (callado > 1.6) termina(); } else if (!audio && fin.hidden && maximo > .55 && f < .1) termina();
    if (estado === 'cuelga') { k += (cuadro(f) - k) * (1 - Math.exp(-dt * 6)); if (f > .84 && k > 40) { estado = 'vuela'; tiro = true; } }
    else if (estado === 'vuela') { k = Math.min(FIN, k + dt * 34); if (k >= FIN) { espera += dt; if (espera > 1.3 && f < .3) { estado = 'vuelve'; espera = 0; } } }
    else { k -= dt * 62; if (k <= 6) { k = 6; estado = 'cuelga'; } }
    // Colgado nunca está quieto: se mece entre cuadros vecinos, más con más viento.
    const mece = estado === 'cuelga' && !calmado.matches ? Math.sin(t * (1.5 + f * 9)) * (1.6 + f * 3.4) : 0; l.ve(acota(k + mece, 0, FIN));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) apaga(); }); let fuera = null;
  vigila(foro, { cerca: () => s.baja(), entra: () => { fuera ||= anima(paso); }, sale: () => { if (audio && performance.now() - audio.desde < 1500) return; apaga(); dedo = 0; fuera?.(); fuera = null; l.suelta(); }, margen: '90% 0px' });
}

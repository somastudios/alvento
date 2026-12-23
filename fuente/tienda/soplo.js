// El micrófono como veleta: dice qué tan fuerte soplas, de 0 a 1.
// El sonido se mide aquí mismo, en el teléfono: no se graba y no sale a ningún lado.
import { acota } from './peli.js';
const BEAUFORT = ['calma', 'ventolina', 'brisa muy débil', 'brisa ligera', 'brisa moderada', 'brisa fresca', 'brisa fuerte', 'viento fuerte', 'temporal', 'temporal fuerte', 'temporal duro', 'borrasca', 'huracán'];
export const beaufort = f => { const n = Math.round(acota(f) * 12); return { n, nombre: BEAUFORT[n] }; };
export function soplo() {
  let audio = null, nivel = 0;
  return {
    get prendido() { return Boolean(audio); },
    async prende() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin micrófono');
      const pistas = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume();
      const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .5; ctx.createMediaStreamSource(pistas).connect(an); audio = { pistas, ctx, an, d: new Uint8Array(an.frequencyBinCount), piso: 60 }; nivel = 0;
    },
    apaga() { if (!audio) return; for (const x of audio.pistas.getTracks()) x.stop(); audio.ctx.close(); audio = null; nivel = 0; },
    /** Un soplido es ruido grave, fuerte y sostenido; la voz sube y baja. */
    oye(dt) {
      if (!audio) return 0; audio.an.getByteFrequencyData(audio.d); let x = 0; const n = Math.max(6, Math.round(500 / (audio.ctx.sampleRate / 1024))); for (let i = 1; i <= n; i++) x += audio.d[i]; x /= n;
      audio.piso += (Math.min(x, audio.piso + 30) - audio.piso) * dt * .15; const v = acota((x - audio.piso - 26) / (232 - audio.piso)) ** 1.3; nivel += (v * 1.12 - nivel) * Math.min(1, dt * (v > nivel ? 5 : 2.2)); return acota(nivel);
    }
  };
}

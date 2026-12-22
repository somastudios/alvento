// ¿Se ve la intro y se mueve la ropa en teléfonos que no son ideales? Cuenta cuadros distintos, no promesas.
// Uso: node pruebas/condiciones.cjs [url] [condición,condición]   (cada una tarda unos 15 s; corre varias en paralelo)
const { chromium } = require('playwright'); const URL_ = process.argv[2] || 'http://localhost:8080/alvento/', solo = process.argv[3]?.split(',');
const RED = { malo: { latency: 300, downloadThroughput: 1.2e6 / 8, uploadThroughput: 4e5 / 8, offline: false }, lte: { latency: 90, downloadThroughput: 8e6 / 8, uploadThroughput: 3e6 / 8, offline: false } };
const conexion = o => `Object.defineProperty(navigator, 'connection', { get: () => (${JSON.stringify(o)}), configurable: true });`;
const CASOS = {
  normal: {}, 'reporta 3g': { guion: conexion({ effectiveType: '3g', downlink: 1.4, rtt: 350, saveData: false }) }, 'ahorro de datos': { guion: conexion({ effectiveType: '4g', downlink: 9, rtt: 60, saveData: true }) },
  'menos movimiento': { ctx: { reducedMotion: 'reduce' } }, 'sin autoplay': { args: ['--autoplay-policy=user-gesture-required'], guion: 'HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException("bloqueado", "NotAllowedError")); };' },
  'internet malo': { red: RED.malo }, 'procesador lento': { cpu: 6, red: RED.lte }, 'sin WebGL': { guion: "const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };" }, 'sin WebCodecs': { guion: 'delete window.VideoDecoder; window.VideoDecoder = undefined;' }
};
(async () => {
  for (const [nombre, o] of Object.entries(CASOS)) {
    if (solo && !solo.includes(nombre)) continue; const b = await chromium.launch({ args: o.args || [] });
    try {
      const c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...(o.ctx || {}) }); if (o.guion) await c.addInitScript(o.guion);
      const p = await c.newPage(), d = await c.newCDPSession(p); if (o.red) { await d.send('Network.enable'); await d.send('Network.emulateNetworkConditions', o.red); } if (o.cpu) await d.send('Emulation.setCPUThrottlingRate', { rate: o.cpu });
      // La página cuenta sus propios cuadros en alvPulsos: cuántos pintó, a qué ritmo y el peor tirón.
      const lee = n => p.evaluate(n => { const q = window.alvPulsos?.[n]; return q ? { ...q } : null; }, n).catch(() => null), di = q => q ? `${String(q.cuadros).padStart(3)} cuadros, ${String(Math.round((q.cuadros - 1) / Math.max(1, q.t - q.desde) * 1000)).padStart(2)}/s, tirón ${String(Math.round(q.tiron)).padStart(3)} ms` : '  0 cuadros                 ';
      const di2 = q => q ? (q.cuadros < 2 ? 'en foto                    ' : di(q)) : di(q), espera = async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(f).catch(() => false)) return true; await p.waitForTimeout(80); } return false; }, abrio = () => document.readyState !== 'loading' && !document.documentElement.classList.contains('con-intro') && !document.querySelector('.intro'), tope = o.red === RED.malo ? 14000 : 9000;
      await p.goto(URL_, { waitUntil: 'commit', timeout: 60000 }); await espera(abrio, tope); const a = await lee('intro') || await lee('manta en foto'); await p.waitForTimeout(o.red === RED.malo ? 7000 : 2500); const camina = await lee('portada');
      await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const y = document.querySelector('#drop').offsetTop; let k = 0; const f = () => { scrollTo(0, y - 500 + k * 12); if (k++ < 90) requestAnimationFrame(f); }; f(); }); await p.waitForTimeout(o.red === RED.malo ? 9000 : 3500); const drop = await lee('giro');
      await p.reload({ waitUntil: 'commit', timeout: 60000 }); await espera(abrio, tope); const r = await lee('intro'), rf = await lee('manta en foto');
      console.log(nombre.padEnd(18), `intro ${di2(a)} | al recargar ${r ? r.cuadros : rf ? 'en foto' : 0} | portada ${di(camina)} | giros ${drop ? drop.cuadros : 0}`);
    } catch (e) { console.log(nombre.padEnd(34), 'se cayó:', e.message.split('\n')[0].slice(0, 120)); } finally { await b.close(); }
  }
})();

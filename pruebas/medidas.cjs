// Peso, velocidad, memoria y desborde de la tienda.
const { chromium } = require('playwright'), S = 'http://localhost:8080/alvento/';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
  if (process.argv[2] !== 'memoria') {
    for (const ruta of ['', 'tienda/hoodie-gris/', 'fit/negro-gris/']) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage(), d = await c.newCDPSession(p); await p.route(/supabase/, r => r.abort()); let peso = 0; await d.send('Network.enable'); d.on('Network.loadingFinished', e => { peso += e.encodedDataLength; });
      await d.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await p.addInitScript(() => { window.__l = 0; window.__c = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__l = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__c += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
      await p.goto(S + ruta, { waitUntil: 'load' }); await p.waitForTimeout(4500); console.log(ruta || 'inicio', 'LCP', Math.round(await p.evaluate(() => window.__l)), 'ms, CLS', (await p.evaluate(() => window.__c)).toFixed(3), 'peso sin comprimir', Math.round(peso / 1024), 'KB'); await c.close();
    }
    for (const w of [320, 390, 768, 1024, 1440]) for (const ruta of ['', 'tienda/pants-gris/', 'fit/gris-negro/']) { const p = await b.newPage({ viewport: { width: w, height: 800 } }); await p.route(/supabase/, r => r.abort()); await p.goto(S + ruta); await p.waitForTimeout(500); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) console.log('DESBORDA', w, ruta, x); await p.close(); }
  } else {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.route(/supabase/, r => r.abort()); await p.addInitScript(() => sessionStorage.setItem('alv.intro', '1')); await p.goto(S); await p.waitForTimeout(1500);
    for (let v = 0; v < 4; v++) { const fps = await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; const H = document.body.scrollHeight - innerHeight; let n = 0; const t = performance.now(); for (let i = 0; i <= 90; i++) { scrollTo(0, H * i / 90); await new Promise(requestAnimationFrame); n++; } return Math.round(n / (performance.now() - t) * 1000); }); await p.evaluate(() => { scrollTo(0, 0); gc(); }); await p.waitForTimeout(300); console.log('vuelta', v + 1, (await p.evaluate(() => performance.memory.usedJSHeapSize) / 1048576).toFixed(1), 'MB,', fps, 'cuadros/s sin tarjeta gráfica'); }
  }
  await b.close();
})();

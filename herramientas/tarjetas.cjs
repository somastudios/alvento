// Las imágenes que salen al mandar un enlace por WhatsApp o Instagram (1200 × 630).
// Uso: npm run generar, node pruebas/servidor.mjs y luego node herramientas/tarjetas.cjs
const { chromium } = require('playwright'), fs = require('fs');
const B = process.env.URL_SITIO || 'http://localhost:8080/alvento/';
const marca = fs.readFileSync('fuente/tienda/wordmark.js', 'utf8').match(/d:\s*['"`]([^'"`]+)/)[1];
const p = (id, s) => `<img src="${B}img/prendas/${id}-frente.webp" style="position:absolute;filter:drop-shadow(0 34px 22px #4a2e1a55);${s}">`;
const fit = (a, b, x) => p(`pants-${b}`, `height:400px;left:${x}px;top:252px;translate:-50% 0`) + p(`hoodie-${a}`, `height:340px;left:${x}px;top:16px;translate:-50% 0`);
const lema = (a, b) => `<h1><i>${a}</i>${b}</h1>`;
const T = { inicio: lema('El viento', 'marca<br>el camino.') + p('hoodie-negro', 'height:540px;right:6px;top:30px;rotate:4deg'),
  'hoodie-negro': lema('Hoodie', 'Negro') + p('hoodie-negro', 'height:590px;right:50px;top:18px;rotate:4deg'), 'hoodie-gris': lema('Hoodie', 'Gris<br>jaspe') + p('hoodie-gris', 'height:590px;right:50px;top:18px;rotate:4deg'),
  'pants-negro': lema('Pants', 'Negro') + p('pants-negro', 'height:600px;right:170px;top:16px;rotate:5deg'), 'pants-gris': lema('Pants', 'Gris<br>jaspe') + p('pants-gris', 'height:600px;right:170px;top:16px;rotate:5deg') };
for (const a of ['negro', 'gris']) for (const b of ['negro', 'gris']) T[`fit-${a}-${b}`] = lema('Mira', 'este fit.') + fit(a, b, 880);
(async () => {
  fs.mkdirSync('img/og', { recursive: true }); const n = await chromium.launch(), g = await n.newPage({ viewport: { width: 1200, height: 630 } }); await g.goto(B + 'robots.txt');
  for (const [k, c] of Object.entries(T)) {
    await g.setContent(`<style>@font-face{font-family:A;src:url(${B}fuentes/archivo.woff2);font-weight:100 900;font-stretch:62% 125%}@font-face{font-family:S;src:url(${B}fuentes/instrument-italica.woff2);font-style:italic}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:linear-gradient(165deg,#f0e2d2,#e2bd90);color:#17140f}h1{position:absolute;left:56px;bottom:52px;margin:0;font:880 132px/.84 A;letter-spacing:-.045em}i{display:block;font:italic 400 144px/.8 S;letter-spacing:-.03em}svg{position:absolute;left:58px;top:52px;width:176px;fill:#17140f}</style><svg viewBox="8 -699 5083 711"><path d="${marca}"/></svg>${c}`, { waitUntil: 'networkidle' });
    await g.evaluate(() => document.fonts.ready); await g.screenshot({ path: `img/og/${k}.jpg`, type: 'jpeg', quality: 84 });
  }
  await n.close(); console.log(Object.keys(T).length, 'tarjetas');
})();

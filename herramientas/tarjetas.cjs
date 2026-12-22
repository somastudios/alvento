// Las imágenes que salen al mandar un enlace por WhatsApp o Instagram (1200 × 630).
// Uso: npm run generar, node pruebas/servidor.mjs y luego node herramientas/tarjetas.cjs
const { chromium } = require('playwright'), { mkdirSync, readFileSync } = require('node:fs');
const B = process.env.URL_SITIO || 'http://localhost:8080/alvento/', color = { negro: 'negro', gris: 'gris jaspe' };
const caja = id => { const f = readFileSync(`peli/giro-${id}.bin`), c = JSON.parse(f.subarray(4, 4 + f.readUInt32LE(0))).caja; return `left:${c[0] * 100}%;top:${c[1] * 100}%;width:${(c[2] - c[0]) * 100}%;height:${(c[3] - c[1]) * 100}%`; };
const prenda = id => `<img src="${B}peli/giro-${id}.webp" style="height:566px;right:96px;top:32px">`, fit = (a, b) => `<div class="fit">${[`pants-${b}`, `hoodie-${a}`].map(id => `<img src="${B}peli/giro-${id}.webp" style="${caja(id)}">`).join('')}</div>`;
const T = { inicio: ['El viento marca el camino.', `<img src="${B}peli/camina-negro.webp" style="height:640px;right:44px;top:-4px">`] };
for (const [k, c] of Object.entries(color)) { T[`hoodie-${k}`] = [`Hoodie ${c}`, prenda(`hoodie-${k}`)]; T[`pants-${k}`] = [`Pants ${c}`, prenda(`pants-${k}`)]; for (const [j, d] of Object.entries(color)) T[`fit-${k}-${j}`] = [`Hoodie ${c} con pants ${d}`, fit(k, j)]; }
(async () => {
  const { MARCA } = await import('../fuente/comun/marca.js'); mkdirSync('img/og', { recursive: true }); const n = await chromium.launch(), g = await n.newPage({ viewport: { width: 1200, height: 630 } }); await g.goto(B + 'robots.txt');
  for (const [k, [t, c]] of Object.entries(T)) {
    await g.setContent(`<style>@font-face{font-family:A;src:url(${B}fuentes/archivo.woff2);font-weight:100 900;font-stretch:62% 125%}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:radial-gradient(circle at 74% 44%,#dccfbf,#c9b9a7 46%,#b9a792);color:#121316}h1{position:absolute;left:60px;bottom:56px;margin:0;width:620px;font:720 ${t.length > 24 ? 84 : 104}px/.94 A;letter-spacing:-.034em;text-wrap:balance}svg{position:absolute;left:60px;top:52px;width:190px;fill:#121316}img{position:absolute;object-fit:contain}.fit{position:absolute;right:60px;top:16px;height:598px;aspect-ratio:2/3}</style><svg viewBox="0 0 ${MARCA.w} ${MARCA.h}"><path d="${MARCA.d}"/></svg><h1>${t}</h1>${c}`, { waitUntil: 'networkidle' });
    await g.evaluate(() => document.fonts.ready); await g.screenshot({ path: `img/og/${k}.jpg`, type: 'jpeg', quality: 90 });
  }
  await n.close(); console.log(Object.keys(T).length, 'tarjetas');
})();

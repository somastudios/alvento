// Le sopla al fit: un soplido fabricado debe mover la tela y cambiar los colores; una voz no.
// Uso: node pruebas/microfono.cjs [carpeta de capturas]
const { chromium } = require('playwright'), fs = require('node:fs'), os = require('node:os'), fuera = process.argv[2] || os.tmpdir(); let mal = 0;
const ok = (c, t, x = '') => { console.log(c ? '  bien ' : '  FALLA', t, x); if (!c) mal++; };
function wav(f, seg = 12) { const R = 48000, n = R * seg, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-1, Math.min(1, f(i / R))) * 32000, 44 + i * 2); return b; }
let cafe = 0; const sopla = t => { cafe += ((Math.random() * 2 - 1) - cafe) * .03; const k = t % 12; return k > 2 && k < 7 ? cafe * 9 : (Math.random() - .5) * .004; };
const voz = t => { const s = Math.max(0, Math.sin(t * 9)) * .12; return s * (Math.sin(t * 2 * Math.PI * 160) + .5 * Math.sin(t * 2 * Math.PI * 320) + .3 * Math.sin(t * 2 * Math.PI * 900)); };
/** Deja el botón a la vista, debajo de la vitrina que se queda fija en el celular. */
const acerca = p => p.evaluate(() => { const r = document.querySelector('.fit-viento .boton').getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * .78, behavior: 'instant' }); });
async function escucha(k, f) {
  const r = `${os.tmpdir()}/alv-${k}.wav`; fs.writeFileSync(r, wav(f)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${r}`] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); await c.addInitScript(() => { window.alvSinIntro = true; window.alvEscala = .5; }); const p = await c.newPage(); p.on('pageerror', e => ok(false, 'error de página', e.message)); await p.route(/supabase/, x => x.abort()); await p.goto('http://localhost:8080/alvento/#fit');
  const mic = p.locator('.fit-viento .boton'), foro = p.locator('.fit-foro'), cual = () => foro.getAttribute('aria-label'); await p.waitForSelector('.fit-foro.con-peli', { timeout: 15000 }); const antes = await cual(); await acerca(p); await p.waitForTimeout(300); await mic.click(); await p.waitForFunction(() => document.querySelector('.fit-viento .boton').getAttribute('aria-pressed') === 'true');
  let max = 0, cambios = 0, va = antes; const t = Date.now(); while (Date.now() - t < 11000) { max = Math.max(max, +((await p.innerText('.fit-viento .nota')).match(/Fuerza (\d+)/)?.[1] || 0)); const a = await cual(); if (a !== va) { cambios++; va = a; if (cambios === 1) await p.screenshot({ path: `${fuera}/mic.png` }); } await p.waitForTimeout(90); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(900); const suelta = await mic.getAttribute('aria-pressed') === 'false'; await b.close(); return { max, cambios, suelta };
}
(async () => {
  const [s, v] = await Promise.all([escucha('soplido', sopla), escucha('voz', voz)]);
  ok(s.max >= 7 && s.cambios >= 1, 'soplarle mueve la tela y cambia el fit', `fuerza ${s.max} de 12, ${s.cambios} cambios`); ok(v.max < 7 && v.cambios === 0, 'hablar no cambia nada', `fuerza ${v.max} de 12, ${v.cambios} cambios`); ok(s.suelta && v.suelta, 'al salir de la sección se apaga el micrófono');
  // Sin permiso, avisa y todo sigue igual.
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { window.alvSinIntro = true; window.alvEscala = .5; }); const p = await c.newPage(); await p.route(/supabase/, x => x.abort()); await p.goto('http://localhost:8080/alvento/#fit'); await p.waitForSelector('.fit-foro.con-peli', { timeout: 15000 }); await acerca(p); await p.waitForTimeout(300); await p.locator('.fit-viento .boton').click(); await p.waitForSelector('.aviso', { timeout: 15000 }); const d = await p.innerText('#avisos'); ok(/micrófono/.test(d) && await p.getAttribute('.fit-viento .boton', 'aria-pressed') === 'false', 'sin permiso, avisa', d); await b.close(); process.exit(mal ? 1 : 0);
})();

// El ajuste automático de nitidez, probado con teléfonos de mentiras: cuánto cuesta un cuadro y cada cuánto deja pintar la pantalla.
// Uso: node pruebas/ritmo.mjs
globalThis.window = globalThis; globalThis.dispatchEvent = () => { cambios++; return true; }; globalThis.Event = class {}; globalThis.document = { documentElement: { classList: { contains: () => false } }, addEventListener() {} }; globalThis.matchMedia = () => ({ matches: false });
let cambios = 0, mal = 0; const nota = new Map(); globalThis.sessionStorage = { getItem: k => nota.get(k) ?? null, setItem: (k, v) => nota.set(k, String(v)) };
const TEL = {
  // fijo: lo que tarda aunque la imagen sea chica; área: lo que tarda a resolución completa; pantalla: cada cuánto puede pintar
  'nuevo, 60 Hz': { fijo: 2, area: 6, pantalla: 16.7, espera: r => r.escala === 1 && r.fps > 58 && r.cambios === 0 },
  'nuevo, 120 Hz': { fijo: 1, area: 4, pantalla: 8.3, espera: r => r.escala === 1 && r.fps > 110 && r.cambios === 0 },
  'nuevo, con ahorro de batería': { fijo: 2, area: 6, pantalla: 33.3, espera: r => r.escala === 1 && r.fps > 29 && r.cambios <= 2 && !r.descansa },
  'de gama media': { fijo: 5, area: 24, pantalla: 16.7, espera: r => r.escala > .6 && r.fps > 50 && !r.descansa },
  'viejito': { fijo: 8, area: 70, pantalla: 16.7, espera: r => r.escala <= .6 && r.fps > 28 && !r.descansa },
  'sin tarjeta gráfica': { fijo: 40, area: 400, pantalla: 16.7, espera: r => r.descansa && r.tarda < 14 },
  'con un tropiezo al abrir': { fijo: 2, area: 6, pantalla: 16.7, tropiezo: [800, 2600, 60], espera: r => r.escala > .95 && r.fps > 58 && !r.descansa }
};
for (const [nombre, d] of Object.entries(TEL)) {
  nota.clear(); cambios = 0; const { cuadro, resolucion, descansa } = await import(`../fuente/tienda/ritmo.js?${encodeURIComponent(nombre)}`); let t = 1000, m = 0, tarda = 0; const fin = t + 45000, t1 = t;
  while (t < fin) { const tr = d.tropiezo && t - t1 > d.tropiezo[0] && t - t1 < d.tropiezo[1] ? d.tropiezo[2] : 0, cuesta = d.fijo + d.area * resolucion() ** 2 + tr, sube = Math.max(d.pantalla, cuesta); if (descansa() && !tarda) tarda = (t - t1) / 1000; t += sube; cuadro(t); if (t > fin - 5000) m++; }
  const r = { escala: resolucion(), fps: m / 5, cambios, descansa: descansa(), tarda }, ok = d.espera(r); if (!ok) mal++; console.log(ok ? '  bien ' : '  FALLA', nombre.padEnd(30), `nitidez ${(r.escala * 100).toFixed(0)} %, ${r.fps.toFixed(0)} cuadros por segundo, ${r.cambios} ajustes${r.descansa ? `, descansa a los ${r.tarda.toFixed(0)} s` : ''}`);
}
process.exit(mal ? 1 : 0);

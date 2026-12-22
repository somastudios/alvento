// La manta negra: las letras se inflan y alguien la arranca. Abre la página al entrar
// y al recargar, y también destapa lo que te mandan. Siempre sale: si el teléfono no
// puede con la película, se jala una foto de la manta; si pidió menos movimiento, se desvanece.
import { $, h } from '../comun/dom.js';
import { anima, anota, calmado, pulso } from './peli.js';
import { aguanta, cinta, cintaVideo, pintor } from './cinta.js';
const RAIZ = document.documentElement.dataset.raiz, FPS = 30, QUIETA = 50, RASGA = 55, espera = ms => new Promise(si => setTimeout(si, ms));
const forma = () => innerWidth / innerHeight >= 1.5 ? { r: 'h', w: 1280, h: 720 } : { r: 'v', w: 720, h: 1440 };

/** Sin película: la foto de la manta con las letras ya infladas, que se va de un jalón. */
async function deFoto(foro, f, { esperando, alRasgar, alFin, alEmpezar }) {
  const img = h('img.manta-foto', { src: `${RAIZ}peli/manta-${f.r}-fin.webp`, alt: '' }), calma = calmado.matches; let ido = false, reloj = 0; if (calma) img.classList.add('calma');
  const quita = () => { if (ido) return; ido = true; clearTimeout(reloj); img.remove(); alRasgar?.(); alFin?.(); };
  const rasga = () => { if (ido || img.classList.contains('se-jala')) return; clearTimeout(reloj); img.classList.add('se-jala'); alRasgar?.(); setTimeout(quita, calma ? 420 : 640); };
  await Promise.race([img.decode().catch(() => {}), espera(3000)]); if (ido) return { rasga() {}, corta() {}, quita() {} };
  foro.append(img); foro.classList.add('con-peli'); pulso('manta en foto'); alEmpezar?.(); if (!esperando) reloj = setTimeout(rasga, calma ? 1100 : 1500); return { rasga, corta: rasga, quita };
}
/**
 * Corre la manta dentro de un foro. espera: se queda quieta hasta que alguien llame a rasga().
 * El reloj espera a los cuadros: con un teléfono lento va más despacio, pero no se come partes.
 */
export async function manta(foro, o = {}) {
  const f = forma(), esperando = Boolean(o.espera); if (calmado.matches) return deFoto(foro, f, { ...o, esperando });
  try { return await dePelicula(foro, f, { ...o, esperando }); } catch (e) { anota('manta', e); return deFoto(foro, f, { ...o, esperando }); }
}
async function dePelicula(foro, f, { plazo = 6000, esperando, alRasgar, alFin, alEmpezar }) {
  const url = `${RAIZ}peli/manta-${f.r}.mp4`, puede = await aguanta(f.w * 1.5, f.h), p = pintor(foro, f.w, f.h, 'lado'); if (!p) throw new Error('sin WebGL');
  const c = puede ? cinta(url, { vueltas: false }) : cintaVideo(url, { vueltas: false }); let pos = 0, visto = false, roto = false, suelta = !esperando, fin = false, fuera = null, sinCuadros = 0, otra = null;
  if (c.rollo) c.rollo.listo.then(() => dispatchEvent(new Event('alv:manta')), () => {});
  const rompe = () => { if (!roto) { roto = true; alRasgar?.(); } }, limpia = () => { fuera?.(); c.quita(); p.quita(); }, acaba = () => { if (fin) return; fin = true; rompe(); limpia(); alFin?.(); };
  // Arranca cuando lo que falta por bajar alcanza a llegar a tiempo, o cuando se acaba el plazo.
  const t0 = performance.now(); try {
    if (c.esVideo) { const anda = await Promise.race([c.anda().then(() => true, () => false), espera(2500)]); if (!anda) throw new Error('no dejó reproducir'); }
    else for (;;) { if (c.error) throw c.error; if (c.alcanza(FPS)) break; if (performance.now() - t0 > plazo) { if (c.n) break; throw new Error('no llegó'); } await espera(40); }
  } catch (e) { limpia(); throw e; }
  // El jalón empieza en un cuadro llave: si falta mucho, se brinca directo en vez de decodificar lo de en medio.
  const alJalon = () => { if (pos >= RASGA) return; pos = RASGA - c.ultimo > 8 ? c.salta(RASGA) : RASGA; };
  const mango = {
    rasga() { if (otra) return otra.rasga(); if (suelta) return; suelta = true; if (c.esVideo) { if (c.v.currentTime < RASGA / FPS) c.v.currentTime = RASGA / FPS; c.anda().catch(acaba); } else alJalon(); },
    corta() { if (otra) return otra.corta(); suelta = true; if (c.esVideo) acaba(); else alJalon(); }, quita() { otra ? otra.quita() : acaba(); }, get rollo() { return c.rollo; }
  };
  const paso = dt => {
    let q;
    if (c.esVideo) { q = c.toma(); pos = c.cuadro; if (!suelta && pos >= QUIETA) c.para(); }
    else { pos += dt * FPS; if (!suelta) pos = Math.min(pos, QUIETA); c.prepara(Math.floor(pos)); q = c.toma(Math.floor(pos)); if (c.ultimo < Math.floor(pos)) pos = Math.min(pos, c.ultimo + 1); }
    if (q) { sinCuadros = 0; p.sube(0, q); q.close?.(); p.pinta(); pulso('intro'); if (!visto) { visto = true; foro.append(p.lienzo); foro.classList.add('con-peli'); alEmpezar?.(); } } else if (suelta || pos < QUIETA) sinCuadros += dt;
    if (pos >= RASGA) rompe(); if (c.acabo || (visto && (c.error || sinCuadros > 3))) return acaba();
    // Aceptó el tamaño pero no dio ni un cuadro: entra la foto.
    if (!visto && (c.error || sinCuadros > 1.6)) { anota('cinta', c.error || 'sin cuadros'); limpia(); fuera = null; deFoto(foro, f, { esperando: !suelta, alRasgar: rompe, alFin: () => { fin = true; alFin?.(); }, alEmpezar }).then(x => { otra = x; }); }
  };
  if (!fin) fuera = anima(paso); return mango;
}
/** Sale siempre que abres o recargas el inicio. El script del <head> decide; aquí solo se corre. */
export async function intro() {
  const raiz = document.documentElement, el = $('.intro'); raiz.classList.add('arranco'); if (!el) return; if (!raiz.classList.contains('con-intro')) { el.remove(); return; }
  if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; }, { once: true }); } scrollTo(0, 0);
  let m = null, abierta = false, pedida = false, y0 = null, gira = 0; const t0 = performance.now(), barra = $('.carga', el);
  const abre = () => { if (abierta) return; abierta = true; raiz.classList.remove('con-intro'); raiz.classList.add('abre'); dispatchEvent(new Event('alv:abre')); for (const [e, f] of oye) removeEventListener(e, f); };
  const salta = () => { pedida = true; m?.corta(); };
  // Solo se salta a propósito: un toque, o un deslizón hacia arriba que empezó aquí. Recargar jalando la pantalla no cuenta.
  const oye = [['touchstart', e => { y0 = performance.now() - t0 > 250 ? e.touches[0].clientY : null; }], ['touchmove', e => { if (y0 !== null && y0 - e.touches[0].clientY > 56) salta(); }], ['wheel', e => { gira += Math.max(0, e.deltaY); if (gira > 160) salta(); }], ['keydown', e => { if (['Escape', 'Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) salta(); }]]; for (const [e, f] of oye) addEventListener(e, f, { passive: true }); el.addEventListener('click', salta);
  const mide = setInterval(() => { const r = m?.rollo; if (barra && !abierta) barra.style.transform = `scaleX(${r?.total ? r.hay / r.total : .08})`; }, 120), quita = () => { clearInterval(mide); abre(); el.remove(); };
  try { m = await manta(el, { alEmpezar: () => { clearInterval(mide); el.classList.add('anda'); }, alRasgar: () => { el.classList.add('rasga'); abre(); }, alFin: quita }); if (pedida) m.corta(); } catch (e) { anota('intro', e); quita(); }
}

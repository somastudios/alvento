// Las prendas vivas de la página: el giro, el viento, el color y la cámara de cada una.
// Todas comparten el mismo motor (tela.js), que se baja hasta que una se acerca a la pantalla.
import { h } from '../comun/dom.js';
import { anima, vigila, calma, acota, mezcla, calmado, pulso, anota, tapada } from './peli.js';
import { cuadro, descansa, resolucion } from './ritmo.js';
/* global __TELA__ */
const RAIZ = document.documentElement.dataset.raiz, G = Math.PI / 180, VUELTA = Math.PI * 2;
export const puede3d = typeof WebGL2RenderingContext === 'function' && typeof createImageBitmap === 'function';
let motor = null; export const trae = () => motor ||= import(new URL(`${RAIZ}${__TELA__}`, document.baseURI).href).catch(e => { motor = null; throw e; });

/* ── Encuadres: cuántos centímetros cubre la cámara y a qué altura mira ── */
export const FRENTE = -14 * G; // la prenda posa un poco de lado: así se leen el emblema y la firma
export const MARCO = {
  hoodie: { w: 1, h: 1, alto: 116, z: 121, el: -5, suelo: 74, sombra: .34 },
  pants: { w: 4, h: 5, alto: 122, z: 50, el: -3, suelo: -4, sombra: .42 },
  fit: { w: 2, h: 3, alto: 198, z: 86.5, el: -2, suelo: -4, sombra: .46 }
};
const tipoDe = id => id.split('-')[0], tintaDe = id => id.slice(id.indexOf('-') + 1);
/** La foto fija de una prenda o de un fit; es el primer cuadro del 3D, por eso el cambio no se nota. */
export const fotoGiro = (id, atras) => `${RAIZ}peli/giro-${id}${atras ? '-e' : ''}.webp`;
export const fotoFit = (a, b, atras) => `${RAIZ}peli/fit-${tintaDe(a)}-${tintaDe(b)}${atras ? '-e' : ''}.webp`;

/** Dónde cae en la foto (0 a 1) un punto de la prenda en cm, con la misma cámara del 3D: así se dibujan las medidas encima. */
export function proyecta(M, giro, [px, py, pz], cam = { k: 1, x: 0, z: 0 }) {
  const c = Math.cos(giro), s = Math.sin(giro), r = (M.el || 0) * G, D = 560, x = c * px - s * py - cam.x, y = s * px + c * py, z = pz - M.z - cam.z;
  const hondo = D + y * Math.cos(r) - z * Math.sin(r), k = D / hondo / (M.alto / cam.k); return [.5 + x * k * M.h / M.w, .5 - (y * Math.sin(r) + z * Math.cos(r)) * k, y];
}

/* ── La física de una prenda ── */
export function cuerpo(a) {
  return { a, v: 0, meta: null, dedo: null, prisa: 6.5, lx: 0, lv: 0, vuela: 0, soplo: 0, t: 0, reloj: 0,
    paso(dt, quieta) {
      if (this.dedo) { const n = this.a + (this.dedo.a - this.a) * (1 - Math.exp(-dt * 30)); this.v = (n - this.a) / dt; this.a = n; }
      else if (this.meta !== null) { const w = this.prisa, x = this.a - this.meta, j = this.v + w * x, e = Math.exp(-w * dt); this.a = this.meta + (x + j * dt) * e; this.v = (this.v - w * j * dt) * e; if (Math.abs(this.v) < .003 && Math.abs(this.a - this.meta) < .0008) { this.a = this.meta; this.v = 0; } }
      else { this.a += this.v * dt; this.v *= Math.exp(-dt * 2.1); if (Math.abs(this.v) < .03) this.v = 0; }
      // la tela se atrasa al girar, se pasa al frenar y regresa; con vueltas rápidas se abre
      const o = acota(this.v / 5, -1.25, 1.25); this.lv += ((o - this.lx) * 72 - this.lv * 5.6) * dt; this.lx = acota(this.lx + this.lv * dt, -1.35, 1.35); this.vuela += (Math.min(1.15, o * o) - this.vuela) * (1 - Math.exp(-dt * 7));
      if (quieta) return; this.soplo *= Math.exp(-dt * 1.05); this.reloj += dt; this.t += dt * 30 * (.82 + Math.min(1.1, this.soplo) * .55);
    },
    /** Los seis movimientos de la tela en este instante: cuatro del viento, el atraso y la apertura. */
    modos(p) {
      const n = p.c.nc, f = ((this.t % n) + n) % n, i = Math.floor(f), k = f - i, j = (i + 1) % n, r = this.reloj, w = (.8 + .16 * Math.sin(r * .53) + .1 * Math.sin(r * .91 + 2)) * (1 + Math.min(1.5, this.soplo) * .9) * p.c.ce, m = [];
      for (let q = 0; q < 4; q++) m.push(mezcla(p.c.c[i * 4 + q], p.c.c[j * 4 + q], k) * w); m.push(this.lx, this.vuela); return m;
    } };
}
/** El color entra de abajo hacia arriba como una ráfaga; si te arrepientes a medio camino, regresa. */
function tinte(tinta) { return { tinta, otra: null, k: 0, meta: 0, sigue: null, pide(t) { if (!this.otra) { if (t === this.tinta) return false; this.otra = t; this.k = 0; this.meta = 1; return true; } this.sigue = null; if (t === this.otra) this.meta = 1; else if (t === this.tinta) this.meta = 0; else this.sigue = t; return true; }, ya(t) { this.tinta = t; this.otra = this.sigue = null; this.k = 0; }, paso(dt) { if (!this.otra) return; this.k = acota(this.k + (this.meta ? dt : -dt) / .85); if (this.meta && this.k === 1) { this.tinta = this.otra; this.otra = null; this.k = 0; } else if (!this.meta && this.k === 0) this.otra = null; if (!this.otra && this.sigue) { const s = this.sigue; this.sigue = null; this.pide(s); } }, filo([a, b]) { const e = this.k * this.k * (3 - 2 * this.k); return mezcla(a - 27, b + 27, e); } }; }

/**
 * visor(foro, { ids, marco, img, inicio, arrastra, alVoltear, alTocar, alListo }): una o dos prendas que giran juntas.
 * El foro ya trae su foto; el lienzo toma su lugar cuando el 3D está listo.
 */
export function visor(foro, { ids, marco, img = foro.querySelector('img'), inicio = FRENTE, arrastra = true, alVoltear, alTocar, alListo, alPaso } = {}) {
  const c = cuerpo(inicio), lienzo = h('canvas.peli', { ariaHidden: 'true' }), x = lienzo.getContext('2d'), tintes = {}, M = { ...marco }, V = { w: marco.w, h: marco.h, alto: marco.alto }, cam = { k: 1, x: 0, z: 0, mk: 1, mx: 0, mz: 0 }; let prendas = null, pidio = null, seVe = false, fuera = null, usado = false, lado = 0, puesto = false, sucio = true, remide = false, nitida = false, atras = false, sin = !puede3d;
  for (const id of ids) tintes[tipoDe(id)] = tinte(tintaDe(id));
  const orden = Object.keys(tintes), actuales = () => orden.map(t => `${t}-${tintes[t].sigue || (tintes[t].otra && tintes[t].meta ? tintes[t].otra : tintes[t].tinta)}`), foto = () => { const a = actuales(); return a.length > 1 ? fotoFit(a[0], a[1], atras) : fotoGiro(a[0], atras); };
  const usa = () => { if (!usado) { usado = true; alTocar?.(); } }, ponFoto = () => { if (!img) return; const u = foto(); if (puesto) { img.src = u; return; } const n = new Image(); n.src = u; n.decode().catch(() => {}).then(() => { if (foto() === u) img.src = u; }); }; // la nueva entra ya lista, nunca en blanco
  // El lienzo llena toda la vitrina, no solo la caja de la foto: la cámara cubre más centímetros, pero la prenda queda exactamente encima.
  const mideme = () => { const w = foro.clientWidth, a = foro.clientHeight; if (!w || !a) return; const k = Math.min(w / M.w, a / M.h), q = Math.min(2, Math.max(1.5, devicePixelRatio || 1)) * (nitida ? 1 : resolucion()), W = Math.max(2, Math.round(w * q)), H = Math.max(2, Math.round(a * q)); V.w = w; V.h = a; V.alto = a / (M.h * k) * M.alto; if (W !== lienzo.width || H !== lienzo.height) { lienzo.width = W; lienzo.height = H; sucio = true; } };
  const piezas = giro => prendas.map((p, i) => { const t = tintes[orden[i]]; return { p, tinta: giro === undefined ? t.tinta : t.meta && t.otra || t.tinta, otra: giro === undefined ? t.otra : null, filo: t.otra && giro === undefined ? t.filo(p.g.lim) : undefined, giro: giro ?? c.a, am: c.modos(p), mete: orden.length > 1 && orden[i] === 'pants' ? [79, 87, .2] : null }; }); // con hoodie, la cintura del pants va por dentro
  const camara = () => ({ alto: V.alto / cam.k, z: M.z + cam.z, x: cam.x, el: M.el }), ancho = () => V.alto * V.w / V.h, topeX = M.alto * M.w / M.h * .44, topeZ = M.alto * .44;
  function pinta(m) {
    const w = lienzo.width, a = lienzo.height, l = m.dibuja({ w, h: a, camara: camara(), suelo: M.suelo, sombra: M.sombra, piezas: piezas() }); if (!l) return false;
    x.clearRect(0, 0, w, a); x.drawImage(l, 0, l.height - a, w, a, 0, 0, w, a); return true;
  }
  let tela = null, antes = 0;
  function paso(dt, t) {
    if (!prendas || (puesto && tapada())) return; cuadro(t); if (remide) { remide = false; mideme(); } alPaso?.(dt); const quieta = calmado.matches || descansa(), real = Math.min(.2, (t - antes) / 1000); antes = t; c.paso(dt, quieta); let mueve = !quieta || c.v || c.dedo; for (const q of orden) { if (tintes[q].otra) mueve = true; tintes[q].paso(real); }
    const e = 1 - Math.exp(-dt * 9); for (const [q, m] of [['k', 'mk'], ['x', 'mx'], ['z', 'mz']]) { const d = cam[m] - cam[q]; if (Math.abs(d) > .0005) { cam[q] += d * e; mueve = true; } else cam[q] = cam[m]; }
    const q = Math.cos(c.a), n = q < -.08 ? 1 : q > .08 ? 0 : lado; if (n !== lado) { lado = n; alVoltear?.(n ? 'espalda' : 'frente'); }
    if (descansa() && nitida === Boolean(mueve)) { nitida = !mueve; mideme(); } // en un equipo lento: ligera al girar, nítida al quedarse quieta
    if (!mueve && !sucio && puesto) return;
    if (pinta(tela)) { sucio = false; pulso('prenda'); if (!puesto) { puesto = true; foro.append(lienzo); foro.classList.add('con-peli'); mideme(); pinta(tela); alListo?.(); } }
  }
  function carga() {
    if (sin || pidio) return pidio; return pidio = (async () => {
      try { const m = await trae(); prendas = await Promise.all(orden.map(t => m.prenda(t))); tela = m; mideme(); if (seVe) entra(); } catch (e) { anota('visor', e); pidio = null; if (!puesto) { sin = true; foro.classList.add('sin-3d'); } }
    })();
  }
  const entra = () => { seVe = true; if (prendas) fuera ||= anima(paso); }, sale = () => { seVe = false; fuera?.(); fuera = null; };
  const api = {
    carga, entra, sale, cuerpo: c, lienzo, marco: M,
    /** De la pantalla a la vitrina: qué punto (0 a 1) está debajo de ese clic. */
    donde(cx, cy) { const e = foro.getBoundingClientRect(); return [acota((cx - e.left) / e.width), acota((cy - e.top) / e.height)]; },
    get zoom() { return cam.mk; }, pellizca: false,
    get angulo() { return c.a; }, get usado() { return usado; }, get lado() { return lado ? 'espalda' : 'frente'; }, get listo() { return puesto; }, get ids() { return actuales(); }, get cerca() { return cam.mk > 1.01; },
    /** Se va a un ángulo con un resorte; con `ya`, sin camino. */
    ve(a, ya) { c.meta = a; if (ya || calmado.matches) { c.a = a; c.v = 0; sucio = true; } },
    suelta() { c.meta = null; },
    /** A la otra cara, siempre hacia el mismo lado. */
    voltea() { usa(); if (sin) { atras = !atras; ponFoto(); lado = atras ? 1 : 0; alVoltear?.(atras ? 'espalda' : 'frente'); return; } const base = c.meta ?? c.a, n = Math.round((base - FRENTE) / Math.PI) + 1; c.prisa = 5.2; api.ve(FRENTE + n * Math.PI); c.soplo = Math.min(1.4, c.soplo + .35); },
    /** Una vuelta completa y regresa a donde estaba. */
    vuelta(d = 1) { const n = Math.round((c.a - FRENTE) / VUELTA); c.prisa = 4.6; api.ve(FRENTE + (n + d) * VUELTA); },
    tine(id, ya) { const t = tintes[tipoDe(id)]; if (!t) return; if (ya || !puesto || calmado.matches) { t.ya(tintaDe(id)); sucio = true; ponFoto(); } else if (t.pide(tintaDe(id))) { c.soplo = Math.min(1.5, c.soplo + .8); c.lv += 1.6; ponFoto(); } },
    rafaga(f = .7) { if (!calmado.matches) { c.soplo = Math.min(1.6, c.soplo + f); c.lv += f * 2.2; } },
    /** Acercarse a un punto de la vitrina (0 a 1) sin perder nitidez: la cámara de verdad se acerca. */
    acerca(k, u = .5, v = .4) { cam.mk = k; cam.mx = k > 1 ? acota((u - .5) * ancho(), -topeX, topeX) : 0; cam.mz = k > 1 ? acota((.5 - v) * V.alto, -topeZ, topeZ) : 0; if (calmado.matches) { cam.k = cam.mk; cam.x = cam.mx; cam.z = cam.mz; sucio = true; } },
    /** Con dos dedos: el centímetro que agarraste se queda debajo de ellos. */
    ancla(u, v) { return [cam.x + (u - .5) * ancho() / cam.k, cam.z + (.5 - v) * V.alto / cam.k]; },
    fija([x, z], k, u, v) { cam.mk = k; cam.mx = acota(x - (u - .5) * ancho() / k, -topeX, topeX); cam.mz = acota(z - (.5 - v) * V.alto / k, -topeZ, topeZ); cam.k = mezcla(cam.k, cam.mk, .6); cam.x = mezcla(cam.x, cam.mx, .6); cam.z = mezcla(cam.z, cam.mz, .6); sucio = true; },
    pasea(dx, dy) { cam.mx = acota(cam.mx - dx * ancho() / cam.mk, -topeX, topeX); cam.mz = acota(cam.mz + dy * V.alto / cam.mk, -topeZ, topeZ); cam.x = mezcla(cam.x, cam.mx, .6); cam.z = mezcla(cam.z, cam.mz, .6); sucio = true; },
    encuadra(m) { Object.assign(M, m); mideme(); sucio = true; },
    /** Una imagen grande de lo que se ve ahora, para compartir. */
    saca(w, a, extra = {}) { if (!tela || !prendas) return null; const l = tela.dibuja({ w, h: a, camara: { alto: M.alto, z: M.z, x: 0, el: M.el, ...extra.camara }, suelo: M.suelo, sombra: M.sombra, piezas: piezas(extra.giro) }); if (!l) return null; const s = h('canvas', { width: w, height: a }); s.getContext('2d').drawImage(l, 0, l.height - a, w, a, 0, 0, w, a); return s; },
    toca() { sucio = true; },
    quita() { sale(); lienzo.remove(); foro.classList.remove('con-peli'); }
  };
  // Cambiar el tamaño de un lienzo lo borra: se vuelve a pintar en ese mismo instante, para que nunca se vea vacío.
  new ResizeObserver(() => { mideme(); if (puesto && sucio && seVe) pinta(tela); }).observe(foro); addEventListener('alv:escala', () => { remide = true; });
  addEventListener('alv:taller', () => { prendas = null; pidio = null; fuera?.(); fuera = null; setTimeout(carga, 400); });
  if (arrastra) gira(foro, api, c, usa, () => sin);
  return api;
}

/** El dedo gira la prenda uno a uno, guarda su impulso y la suelta donde caiga. */
function gira(foro, v, c, usa, sin) {
  let d = null; foro.style.touchAction = 'pan-y';
  foro.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary || v.cerca) return; d = { x: e.clientX, x0: e.clientX, movio: 0, a0: c.a, t: e.timeStamp, v: 0 }; });
  foro.addEventListener('pointermove', e => {
    if (!d || !e.isPrimary) return; if (v.pellizca) { deja(e); return; } const dx = e.clientX - d.x, dt = Math.max(1, e.timeStamp - d.t); if (!dx) return; d.movio += Math.abs(dx);
    if (d.movio > 5 && !foro.classList.contains('girando')) { usa(); v.carga(); try { foro.setPointerCapture(e.pointerId); } catch { /* ya se fue */ } foro.classList.add('girando'); if (!sin()) { c.meta = null; c.dedo = { a: c.a }; } }
    const g = dx / foro.clientWidth * 3.9; if (c.dedo) c.dedo.a += g; d.v = mezcla(d.v, g / dt * 1000, .35); d.x = e.clientX; d.t = e.timeStamp;
  });
  const deja = e => {
    if (!d) return; const largo = d.x - d.x0; if (c.dedo) { c.v = e.timeStamp - d.t < 90 && !calmado.matches ? acota(d.v, -11, 11) : 0; c.dedo = null; c.meta = null; } else if (sin() && Math.abs(largo) > 36) v.voltea();
    foro.dataset.arrastro = d.movio > 5 ? '1' : ''; d = null; foro.classList.remove('girando');
  };
  foro.addEventListener('pointerup', deja); foro.addEventListener('pointercancel', deja); foro.addEventListener('dragstart', e => e.preventDefault());
  foro.addEventListener('click', e => { if (foro.dataset.arrastro) { e.preventDefault(); e.stopImmediatePropagation(); foro.dataset.arrastro = ''; } }, true);
  foro.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s || e.defaultPrevented || e.target !== foro) return; e.preventDefault(); usa(); v.carga(); if (sin()) { v.voltea(); return; } c.prisa = 7; v.ve((c.meta ?? c.a) + s * 45 * G); });
}

/** Lo baja cuando se acerca, sin quitarle la red a la portada, y solo lo mueve mientras se ve. */
export function acompana(foro, v, margen = '80% 0px') { if (calmado.matches) { vigila(foro, { entra: v.entra, sale: v.sale }); return; } vigila(foro, { cerca: () => calma(() => v.carga()), entra: () => { v.carga(); v.entra(); }, sale: v.sale, margen }); }

/** La prenda da dos vueltas en el aire y cae en la bolsa. */
export async function vuela(id, origen, boton, angulo = FRENTE) {
  if (!boton || calmado.matches) return; const tipo = tipoDe(id), M = MARCO[tipo], de = origen.getBoundingClientRect(), meta = boton.getBoundingClientRect(), baja = boton.closest('.barra').getBoundingClientRect().top, alto = Math.min(280, de.height, de.width * M.h / M.w), ancho = alto * M.w / M.h, dpr = Math.min(2, devicePixelRatio || 1);
  const lienzo = h('canvas', { width: Math.round(ancho * dpr), height: Math.round(alto * dpr) }), c = h('div.vuela', { ariaHidden: 'true' }, h('img', { src: fotoGiro(id), alt: '' })), x = lienzo.getContext('2d'); let m = null, p = null; if (motor) Promise.resolve(motor).then(async q => { p = await q.prenda(tipo); m = q; }).catch(() => {});
  c.style.cssText = `width:${ancho}px;height:${alto}px;left:${de.left + (de.width - ancho) / 2}px;top:${de.top + (de.height - alto) / 2}px`; document.body.append(c);
  const dx = meta.left + meta.width / 2 - (de.left + de.width / 2), dy = meta.top - baja + meta.height / 2 - (de.top + de.height / 2), b = cuerpo(angulo); let t0 = 0;
  const fuera = anima((dt, t) => {
    t0 ||= t; const k = Math.min(1, (t - t0) / 920), // con el reloj de verdad: en un equipo lento da menos cuadros, no tarda más
      e = k * k * (3 - 2 * k), sube = Math.sin(Math.PI * Math.min(1, k * 1.15)) * Math.min(150, Math.abs(dy) * .25 + 50); b.meta = angulo + e * VUELTA * 2; b.prisa = 24; b.paso(dt);
    if (m) { const l = m.dibuja({ w: lienzo.width, h: lienzo.height, camara: { alto: M.alto, z: M.z, el: M.el }, piezas: [{ p, tinta: tintaDe(id), giro: b.a, am: b.modos(p) }] }); if (l) { x.clearRect(0, 0, lienzo.width, lienzo.height); x.drawImage(l, 0, l.height - lienzo.height, lienzo.width, lienzo.height, 0, 0, lienzo.width, lienzo.height); if (!lienzo.isConnected) c.replaceChildren(lienzo); } }
    c.style.transform = `translate3d(${dx * e * e}px,${dy * e - sube * (1 - k)}px,0) scale(${1 - .9 * e ** 1.6})`; c.style.opacity = k > .93 ? (1 - k) / .07 : 1;
    if (k >= 1) { fuera(); c.remove(); boton.classList.add('llega'); setTimeout(() => boton.classList.remove('llega'), 420); }
  });
}

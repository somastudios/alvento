// Películas renderizadas cuadro por cuadro. Cada una vive en su propio lienzo dentro
// de la página, así se mueve pegada al texto y no flotando encima.
//   video: H.264 con el color arriba y la máscara abajo (el celular lo decodifica en su chip).
//   serie: un solo archivo con los cuadros en WebP; llega salteado y se va llenando.
import { h } from '../comun/dom.js';
const RAIZ = document.documentElement.dataset.raiz;
const pide = matchMedia('(prefers-reduced-motion: reduce)');
/** El teléfono pide menos movimiento, salvo que la persona haya tocado "Ver animaciones". */
export const calmado = { get matches() { return pide.matches && !document.documentElement.classList.contains('mueve'); }, get pide() { return pide.matches; } };
export const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mezcla = (a, b, k) => a + (b - a) * k, suave = (a, b, v) => { const k = acota((v - a) / (b - a)); return k * k * (3 - 2 * k); };
// Qué tan rápido baja de verdad. Lo que dice el teléfono ("3g", "ahorro") no sirve para decidir: hay 4G que se reportan como 3G.
let kbps = 0; export const mideRed = (bytes, ms) => { if (bytes > 60000) kbps = kbps ? kbps * .5 + bytes * 8 / ms * .5 : bytes * 8 / ms; };
/** Solo aplaza las fotos en alta; nunca apaga lo que se mueve. */
export const lento = () => Boolean(navigator.connection?.saveData || (kbps && kbps < 1000));

/** Cuántos cuadros se pintaron y el peor tirón. Lo leen las pruebas y ?diagnostico. */
const pulsos = window.alvPulsos = {};
export function pulso(n) { const t = performance.now(), p = pulsos[n] ||= { cuadros: 0, desde: t, t, tiron: 0 }; if (p.cuadros && t - p.t < 1500) p.tiron = Math.max(p.tiron, t - p.t); p.cuadros++; p.t = t; }

/** Lo que falló, para ?diagnostico. La página sigue como si nada. */
export const fallas = window.alvFallas = []; export const anota = (donde, e) => { fallas.push(`${donde}: ${e?.message || e}`); };

/* ── Un solo reloj ── */
const tareas = new Set(); let antes = 0, corre = 0;
// `corre` se queda ocupado mientras se atienden las tareas: si una pide otra, no se programa un segundo reloj.
function late(t) { const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t; for (const f of [...tareas]) f(dt, t); corre = tareas.size && !document.hidden ? requestAnimationFrame(late) : 0; }
export function anima(f) { tareas.add(f); if (!corre) { antes = performance.now(); corre = requestAnimationFrame(late); } return () => tareas.delete(f); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && tareas.size && !corre) { antes = performance.now(); corre = requestAnimationFrame(late); } });
/** Avisa cuando algo se acerca, entra y sale de la pantalla. */
export function vigila(el, { cerca, lejos, entra, sale, margen = '120% 0px' }) {
  if (cerca || lejos) new IntersectionObserver(([e]) => { e.isIntersecting ? cerca?.() : lejos?.(); }, { rootMargin: margen }).observe(el);
  if (entra || sale) new IntersectionObserver(([e]) => { e.isIntersecting ? entra?.() : sale?.(); }, { rootMargin: '4% 0px' }).observe(el);
}

/** Lo que no se ve al llegar espera a que alguien se mueva, o a que ya no estorbe. */
export function calma(f) { let ya = false; const va = () => { if (ya) return; ya = true; removeEventListener('scroll', va); f(); }; if (scrollY > 40) va(); else { addEventListener('scroll', va, { passive: true }); setTimeout(va, 7000); } }

/* ── Video con transparencia ── */
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = 'precision highp float;varying vec2 u;uniform sampler2D t;uniform float m;void main(){float y=clamp(u.y*.5,m,.5-m);vec3 c=texture2D(t,vec2(u.x,y)).rgb;float a=smoothstep(.02,.97,texture2D(t,vec2(u.x,y+.5)).g);gl_FragColor=vec4(c*a,a);}';
export function programa(gl, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'programa'); return p; }
const contexto = (c, depth) => c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth, stencil: false, powerPreference: 'low-power' });
/**
 * video(foro, { src, w, h, vueltas, alCuadro, encima }): pone el lienzo dentro del foro y lo pinta mientras se ve.
 * encima = { arma(gl), pinta(gl, segundo, w, h) } dibuja algo más sobre cada cuadro, con el video en la textura 0.
 */
export function video(foro, { src, w, h: alto, vueltas = true, alCuadro, alPrimero, encima }) {
  const lienzo = h('canvas.peli', { width: w, height: alto, ariaHidden: 'true' }), v = h('video', { muted: true, loop: vueltas, playsInline: true, preload: 'auto' }); v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = src;
  let gl = null, tex = null, prog = null, lados = null, vivo = true, visto = false, primero = false, quitaReloj = null, ultimo = -1;
  function arma() {
    gl = contexto(lienzo, Boolean(encima)); if (!gl) return false; prog = programa(gl, VS, FS); gl.useProgram(prog); gl.uniform1f(gl.getUniformLocation(prog, 'm'), .75 / (alto * 2));
    lados = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, lados); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x); encima?.arma(gl); return true;
  }
  if (!arma()) return null;
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); }); lienzo.addEventListener('webglcontextrestored', () => { if (vivo && arma()) pinta(true); });
  function pinta(fuerza, segundo = v.currentTime) {
    if (v.readyState < 2 || gl.isContextLost()) return; if (!fuerza && segundo === ultimo) return; ultimo = segundo;
    gl.viewport(0, 0, lienzo.width, lienzo.height); gl.useProgram(prog); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
    gl.bindBuffer(gl.ARRAY_BUFFER, lados); const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); if (encima) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); } gl.drawArrays(gl.TRIANGLES, 0, 3); encima?.pinta(gl, segundo, lienzo.width, lienzo.height);
    if (!primero) { primero = true; foro.classList.add('con-peli'); alPrimero?.(); } alCuadro?.(v);
  }
  const usaRVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype; let pedido = 0;
  const vuelta = (_, m) => { pedido = 0; if (!vivo || !visto) return; pinta(true, m.mediaTime); pedido = v.requestVideoFrameCallback(vuelta); };
  const api = {
    v, lienzo, pinta,
    listo: new Promise((si, no) => { v.addEventListener('canplaythrough', () => si(true), { once: true }); v.addEventListener('error', () => no(new Error('video')), { once: true }); }),
    async toca() { visto = true; try { await v.play(); } catch { return false; } if (usaRVFC) { if (!pedido) pedido = v.requestVideoFrameCallback(vuelta); } else quitaReloj ||= anima(() => pinta()); return true; },
    para() { visto = false; v.pause(); quitaReloj?.(); quitaReloj = null; },
    quita() { vivo = false; api.para(); v.removeAttribute('src'); v.load(); gl.getExtension('WEBGL_lose_context')?.loseContext(); lienzo.remove(); foro.classList.remove('con-peli'); }
  };
  api.listo.catch(() => {}); foro.append(lienzo); return api;
}

/* ── Serie de cuadros ── */
const abiertas = new Map();
/** Baja el archivo una sola vez y reparte los cuadros conforme llegan. */
export function serie(ruta) {
  if (abiertas.has(ruta)) return abiertas.get(ruta);
  const s = { n: 0, w: 0, h: 0, caja: null, trozos: [], hay: 0, lista: false, falla: false }, oyentes = new Set(); abiertas.set(ruta, s); s.alLlegar = f => { oyentes.add(f); if (s.n) f(); return () => oyentes.delete(f); };
  s.baja = async () => {
    s.baja = async () => {}; const t0 = performance.now(); try {
      const r = await fetch(RAIZ + ruta); if (!r.ok || !r.body) throw new Error('serie'); const lector = r.body.getReader(); let b = new Uint8Array(1 << 18), n = 0, cab = 0, i = 0, ini = 0;
      const mete = x => { if (n + x.length > b.length) { const c = new Uint8Array(Math.max(b.length * 2, n + x.length)); c.set(b.subarray(0, n)); b = c; } b.set(x, n); n += x.length; };
      for (;;) {
        const { done, value } = await lector.read(); if (value) mete(value);
        if (!cab && n > 4) { const l = new DataView(b.buffer).getUint32(0, true); if (n >= 4 + l) { const c = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + l))); Object.assign(s, { n: c.n, w: c.w, h: c.h, caja: c.caja || null, orden: c.o, tam: c.t }); s.trozos = new Array(c.n); cab = 1; ini = 4 + l; const total = ini + c.t.reduce((p, q) => p + q, 0); if (total > b.length) { const d = new Uint8Array(total); d.set(b.subarray(0, n)); b = d; } } }
        let nuevo = false; while (cab && i < s.n && n >= ini + s.tam[i]) { s.trozos[s.orden[i]] = new Blob([b.subarray(ini, ini + s.tam[i])], { type: 'image/webp' }); ini += s.tam[i]; i++; s.hay = i; nuevo = true; }
        if (i === s.n && cab && !s.lista) { s.lista = true; mideRed(n, performance.now() - t0); } if (nuevo) for (const f of oyentes) f(); if (done) break;
      }
    } catch { s.falla = !s.hay; abiertas.delete(ruta); for (const f of oyentes) f(); }
  };
  s.cerca = k => { if (s.trozos[k]) return k; for (let d = 1; d < s.n; d++) { if (s.trozos[k - d]) return k - d; if (s.trozos[k + d]) return k + d; } return -1; }; return s;
}
/** Un lector pinta una serie en un lienzo y guarda abiertos solo los cuadros de alrededor. */
export function lector(s, { guarda: cupo = 14, gira = false, lienzo = h('canvas.peli', { ariaHidden: 'true' }) } = {}) {
  const x = lienzo.getContext('2d'), fotos = new Map(), viene = new Set(); let crudo = 0, sabe = false, meta = 0, puesto = -1, dir = 1, alPintar = null, vivo = true;
  const da = k => gira ? ((k % s.n) + s.n) % s.n : acota(k, 0, s.n - 1), lejos = (a, b) => { const d = Math.abs(a - b); return gira ? Math.min(d, s.n - d) : d; };
  function abre(k) { if (k < 0 || fotos.has(k) || viene.has(k) || !s.trozos[k] || viene.size > 4) return; viene.add(k); createImageBitmap(s.trozos[k]).then(b => { viene.delete(k); if (!vivo) { b.close(); return; } fotos.set(k, b); while (fotos.size > cupo) { let peor = -1, d = -1; for (const q of fotos.keys()) { const e = lejos(q, meta); if (e > d && q !== puesto) { d = e; peor = q; } } if (peor < 0) break; fotos.get(peor).close(); fotos.delete(peor); } pinta(); }).catch(() => viene.delete(k)); }
  // Los giros se piden en pasos de 5 grados aunque el archivo traiga menos vistas.
  const lleva = k => da(Math.round(gira ? k * s.n / VISTAS : k));
  function pinta() {
    if (!s.n) return; if (!sabe) { sabe = true; meta = lleva(crudo); } let mejor = -1, d = 1e9; for (const k of fotos.keys()) { const e = lejos(k, meta); if (e < d) { d = e; mejor = k; } }
    if (mejor >= 0 && mejor !== puesto) { if (lienzo.width !== s.w) { lienzo.width = s.w; lienzo.height = s.h; } puesto = mejor; x.clearRect(0, 0, s.w, s.h); x.drawImage(fotos.get(mejor), 0, 0); pulso(gira ? 'giro' : 'serie'); alPintar?.(mejor); }
    if (d > 0) abre(s.cerca(meta)); for (let i = 1; i <= Math.min(5, cupo >> 1); i++) abre(da(meta + dir * i));
  }
  const quita = s.alLlegar(pinta);
  return { lienzo, x, get puesto() { return puesto; }, alPintar(f) { alPintar = f; if (puesto >= 0) f(puesto); }, ve(k) { crudo = k; if (!s.n) return; k = lleva(k); if (k === meta && puesto === k) return; if (k !== meta) { const e = k - meta; dir = gira && Math.abs(e) > s.n / 2 ? -Math.sign(e) : Math.sign(e) || dir; } meta = k; pinta(); }, suelta() { for (const [k, b] of fotos) if (k !== puesto) { b.close(); fotos.delete(k); } }, quita() { vivo = false; quita(); for (const b of fotos.values()) b.close(); fotos.clear(); lienzo.remove(); } };
}

/* ── Una prenda que gira ── */
export const VISTAS = 72, FRENTE = -4; // cada 5 grados; la prenda posa un poco de lado
const TOPE = VISTAS / 8, alTope = k => FRENTE + Math.round((k - FRENTE) / TOPE) * TOPE;
/** El ángulo: sigue al dedo, conserva el impulso, responde a las flechas y siempre termina en una de sus ocho vistas. */
export function mando(foro, { inicio = FRENTE, arrastra = true, alMover, alVoltear, alTocar, alPosar } = {}) {
  let a = inicio, previo = inicio, meta = inicio, v = 0, dedo = null, fuera = null, lado = 0, usado = false; const usa = () => { if (!usado) { usado = true; alTocar?.(); } };
  const pon = () => { if (a === previo) return; previo = a; alMover(a); const q = Math.cos(a / VISTAS * Math.PI * 2) < -.05 ? 1 : Math.cos(a / VISTAS * Math.PI * 2) > .05 ? 0 : lado; if (q !== lado) { lado = q; alVoltear?.(q ? 'espalda' : 'frente'); } };
  const paso = dt => { if (!dedo) { if (Math.abs(v) < 26) { if (usado) meta = alTope(meta + v / 3.2); v = 0; } meta += v * dt; v *= Math.exp(-dt * 3.2); } a += (meta - a) * (1 - Math.exp(-dt * (dedo ? 26 : 8))); const quieto = !dedo && !v && Math.abs(meta - a) < .05; if (quieto) a = meta; pon(); if (quieto) { fuera?.(); fuera = null; alPosar?.(a); } };
  const anda = () => { fuera ||= anima(paso); }; const api = {
    get angulo() { return a; }, get usado() { return usado; }, get lado() { return lado ? 'espalda' : 'frente'; }, get quieto() { return !fuera && !dedo; },
    ve(k, ya) { meta = k; if (ya || calmado.matches) { a = k; pon(); if (!ya) alPosar?.(a); } else anda(); },
    posa() { alPosar?.(a); },
    /** Se va a la otra cara: frente en 0, espalda a media vuelta. */
    voltea() { usa(); const m = VISTAS / 2; v = 0; api.ve((Math.round((meta - FRENTE) / m) + 1) * m + FRENTE); },
    quita() { fuera?.(); fuera = null; }
  };
  if (arrastra) {
    foro.style.touchAction = 'pan-y'; foro.addEventListener('pointerdown', e => { if (e.button) return; dedo = { x: e.clientX, t: e.timeStamp, v: 0, movio: 0 }; v = 0; });
    foro.addEventListener('pointermove', e => { if (!dedo) return; const dx = e.clientX - dedo.x, dt = Math.max(1, e.timeStamp - dedo.t); if (!dx) return; dedo.movio += Math.abs(dx); if (dedo.movio > 5) { usa(); if (!foro.classList.contains('girando')) { try { foro.setPointerCapture(e.pointerId); } catch { /* ya se fue */ } foro.classList.add('girando'); } } const g = -dx / foro.clientWidth * VISTAS * .7; meta += g; dedo.v = mezcla(dedo.v, g / dt * 1000, .35); dedo.x = e.clientX; dedo.t = e.timeStamp; anda(); });
    const deja = e => { if (!dedo) return; v = e.timeStamp - dedo.t < 80 && !calmado.matches ? acota(dedo.v, -140, 140) : 0; foro.dataset.arrastro = dedo.movio > 5 ? '1' : ''; dedo = null; foro.classList.remove('girando'); anda(); };
    foro.addEventListener('pointerup', deja); foro.addEventListener('pointercancel', deja); foro.addEventListener('click', e => { if (foro.dataset.arrastro) { e.preventDefault(); e.stopPropagation(); foro.dataset.arrastro = ''; } }, true); foro.addEventListener('dragstart', e => e.preventDefault());
    foro.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d && !e.defaultPrevented) { e.preventDefault(); usa(); v = 0; api.ve(alTope(meta) + d * TOPE); } });
  }
  return api;
}
export const rutaGiro = (id, chico) => `peli/giro-${id}${chico ? '-m' : ''}.bin`, fotoGiro = id => `${RAIZ}peli/giro-${id}.webp`;
/** Cuando la prenda se detiene, una foto en alta toma el lugar del cuadro ligero. Varias prendas entran juntas. */
export function reposo(foro, alArmar) {
  let vez = 0, puestas = [], cual = '', viene = null; const quita = () => { vez++; cual = ''; viene = null; foro.classList.remove('en-alta', 'cerca'); for (const i of puestas) i.remove(); puestas = []; };
  // Con internet lento solo se baja cuando alguien la pide.
  return { quita, pon(ids, a, pedida) {
    const k = Math.round((a - FRENTE) / TOPE), esta = ids.join() + k; if (esta === cual) return viene; quita(); if ((lento() && !pedida) || Math.abs((a - FRENTE) / TOPE - k) > .05) return null; const mia = vez; cual = esta;
    const fotos = ids.map(id => { const i = h('img.alta', { src: `${RAIZ}peli/alta/${id}-${((k % 8) + 8) % 8}.webp`, alt: '' }); alArmar?.(i, id); return i; });
    return viene = Promise.all(fotos.map(i => i.decode())).then(() => { if (mia === vez) { puestas = fotos; foro.append(...fotos); foro.classList.add('en-alta'); } }, () => { if (mia === vez) quita(); });
  } };
}
/** Foro con foto fija; el giro se baja cuando hace falta y toma su lugar sin brinco. */
export function giro(foro, id, o = {}) {
  const s = serie(rutaGiro(id, o.chico)), l = lector(s, { gira: true, guarda: o.cupo || 16 }), r = o.alta ? reposo(foro) : null; let m = null;
  l.alPintar(() => { if (l.lienzo.isConnected) return; foro.append(l.lienzo); foro.classList.add('con-peli'); if (m?.quieto) m.posa(); });
  m = mando(foro, { ...o, alMover: a => { r?.quita(); l.ve(a); o.alMover?.(a); }, alPosar: a => { if (l.lienzo.isConnected) r?.pon([id], a); }, alTocar: () => { s.baja(); o.alTocar?.(); } }); l.ve(o.inicio ?? FRENTE); return Object.assign(m, { serie: s, lector: l, carga: () => s.baja(), alta: () => r?.pon([id], m.angulo, true) });
}

// Una cinta es un H.264 que decodificamos nosotros, cuadro por cuadro. Para el teléfono no es
// "un video": no pide permiso para reproducirse, no se apaga con el ahorro de batería, no
// brinca al repetir y dos cintas pueden ir exactamente en el mismo cuadro.
// El color viene arriba y la máscara abajo; WebGL los junta.
import { h } from '../comun/dom.js';
import { mideRed } from './peli.js';

/* ── El índice del MP4 ── */
/** Lee dónde está cada cuadro. Devuelve null mientras falte bajar el índice. */
export function indice(b, hay) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u = i => v.getUint32(i), nom = i => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  const hijas = ([i, fin]) => { const r = {}; while (i + 8 <= fin) { const l = u(i); if (l < 8) break; r[nom(i + 4)] ??= [i + 8, i + l]; i += l; } return r; };
  let i = 0, moov = null; while (i + 8 <= hay) { const l = u(i); if (l < 8) throw new Error('mp4'); if (nom(i + 4) === 'moov') { if (i + l > hay) return null; moov = [i + 8, i + l]; break; } i += l; }
  if (!moov) return null;
  const media = hijas(hijas(hijas(moov).trak).mdia), t = hijas(hijas(media.minf).stbl), e = t.stsd[0] + 8, avcC = hijas([e + 86, e + u(e)]).avcC, tabla = (c, salto = 8) => ({ n: u(c[0] + salto - 4), a: c[0] + salto });
  const tam = [], n = u(t.stsz[0] + 8), fijo = u(t.stsz[0] + 4); for (let k = 0; k < n; k++) tam.push(fijo || u(t.stsz[0] + 12 + k * 4));
  const llaves = new Set(); if (t.stss) { const q = tabla(t.stss); for (let k = 0; k < q.n; k++) llaves.add(u(q.a + k * 4) - 1); }
  const corre = (c, f) => { const q = tabla(c), r = []; for (let k = 0; k < q.n; k++) for (let j = 0, m = u(q.a + k * 8); j < m; j++) r.push(f(q.a + k * 8 + 4)); return r; };
  const dura = corre(t.stts, u), corrido = t.ctts ? corre(t.ctts, j => v.getInt32(j)) : null; let reloj = 0; const cuando = tam.map((_, k) => { const c = reloj + (corrido ? corrido[k] : 0); reloj += dura[k]; return c; });
  const orden = new Array(n); cuando.map((c, k) => [c, k]).sort((p, q) => p[0] - q[0]).forEach(([, k], j) => { orden[k] = j; });
  const trozos = tabla(t.stco), reparto = tabla(t.stsc), muestras = []; let k = 0;
  for (let c = 0, r = 0; c < trozos.n && k < n; c++) { while (r + 1 < reparto.n && u(reparto.a + (r + 1) * 12) <= c + 1) r++; let o = u(trozos.a + c * 4); for (let j = u(reparto.a + r * 12 + 4); j-- && k < n; k++) { muestras.push({ o, l: tam[k], llave: !t.stss || llaves.has(k), orden: orden[k] }); o += tam[k]; } }
  const d = b.slice(...avcC), hex = x => x.toString(16).padStart(2, '0');
  return { n, w: v.getUint16(e + 32), h: v.getUint16(e + 34), codec: `avc1.${hex(d[1])}${hex(d[2])}${hex(d[3])}`, description: d, muestras, fin: Math.max(...muestras.map(m => m.o + m.l)) };
}

/* ── Bajar y decodificar ── */
const guardadas = new Map();
/** Baja el archivo una sola vez y avisa conforme llega. */
function rollo(url) {
  if (guardadas.has(url)) return guardadas.get(url);
  const r = { b: new Uint8Array(1 << 19), hay: 0, total: 0, ix: null, completo: false, falla: null, oye: new Set(), kbps: 0 }; guardadas.set(url, r); const avisa = () => { for (const f of r.oye) f(r); };
  r.listo = (async () => {
    const t0 = performance.now(), x = await fetch(url); if (!x.ok || !x.body) throw new Error('cinta'); r.total = Number(x.headers.get('content-length')) || 0; if (r.total > r.b.length) r.b = new Uint8Array(r.total); const lee = x.body.getReader();
    for (;;) {
      const { done, value } = await lee.read(); if (done) break;
      if (r.hay + value.length > r.b.length) { const c = new Uint8Array(Math.max(r.b.length * 2, r.hay + value.length)); c.set(r.b.subarray(0, r.hay)); r.b = c; }
      r.b.set(value, r.hay); r.hay += value.length; r.kbps = r.hay * 8 / Math.max(1, performance.now() - t0); r.ix ??= indice(r.b, r.hay); if (r.ix) avisa();
    }
    if (!r.ix) throw new Error('cinta sin índice'); mideRed(r.hay, performance.now() - t0); r.completo = true; avisa(); return r;
  })(); r.listo.catch(e => { r.falla = e; guardadas.delete(url); avisa(); }); return r;
}
/** Lo va bajando sin decodificarlo todavía. */
export const rolloDe = url => rollo(url);
export const puedeCinta = typeof window.VideoDecoder === 'function' && typeof window.EncodedVideoChunk === 'function';

/** El teléfono puede tener decodificador y aun así no aguantar este tamaño. */
export async function aguanta(w, alto, codec = 'avc1.640029') { if (!puedeCinta) return false; try { return (await VideoDecoder.isConfigSupported({ codec, codedWidth: w, codedHeight: alto })).supported === true; } catch { return false; } }

const ADELANTO = 5;
/** Una cinta por decodificar. Los cuadros se cuentan sin parar aunque dé la vuelta. */
export function cinta(url, { vueltas = true } = {}) {
  const r = rollo(url), cola = []; let dec = null, sig = 0, cerrada = false, ultimo = -1, vacia = false, acabo = false, error = null;
  const abre = () => {
    if (dec && dec.state !== 'closed') return true; if (!r.ix || cerrada || error) return false;
    dec = new VideoDecoder({ output: f => { if (cerrada) f.close(); else cola.push([Math.round(f.timestamp / 1000), f]); }, error: e => { if (e?.name !== 'QuotaExceededError') error = e; } });
    try { dec.configure({ codec: r.ix.codec, codedWidth: r.ix.w, codedHeight: r.ix.h, description: r.ix.description, optimizeForLatency: true }); } catch (e) { error = e; return false; } return true;
  };
  const c = {
    get n() { return r.ix?.n || 0; }, get rollo() { return r; }, get error() { return error || r.falla; }, get ultimo() { return ultimo; }, get acabo() { return acabo && !cola.length; },
    /** Decodifica por adelantado hasta el cuadro k. */
    prepara(k) {
      if (dec?.state === 'closed' && !error) c.salta(Math.max(0, ultimo + 1)); // el teléfono se lo quitó: retoma donde iba
      if (!abre()) return; const { n, muestras: m } = r.ix;
      while (sig <= k + ADELANTO && dec.state === 'configured' && dec.decodeQueueSize < 8 && cola.length < 10) {
        const vuelta = Math.floor(sig / n), i = sig % n; if (vuelta && !vueltas) { if (!vacia) { vacia = true; dec.flush().then(() => { acabo = true; }, () => { acabo = true; }); } return; }
        const s = m[i]; if (r.hay < s.o + s.l) return;
        dec.decode(new EncodedVideoChunk({ type: s.llave ? 'key' : 'delta', timestamp: (vuelta * n + s.orden) * 1000, duration: 1000, data: r.b.subarray(s.o, s.o + s.l) })); sig++;
      }
    },
    /** El cuadro que toca, o null si no hay uno nuevo. Quien lo pide lo cierra. */
    toma(k) { let f = null; while (cola.length && cola[0][0] <= k) { f?.close(); [ultimo, f] = cola.shift(); } return f; },
    /** Vuelve al cuadro llave anterior a k y regresa en cuál quedó. */
    salta(k) { c.suelta(); vacia = acabo = false; if (!r.ix) { sig = 0; ultimo = -1; return 0; } const { n, muestras: m } = r.ix; let i = k % n; while (i && !m[i].llave) i--; sig = k - (k % n) + i; ultimo = sig - 1; return sig; },
    /** Se forma en el siguiente cuadro llave después de k, para alcanzar a otra cinta sin correr detrás de ella. */
    espera(k) { c.suelta(); ultimo = -1; vacia = acabo = false; if (!r.ix) return false; const { n, muestras: m } = r.ix; while (!m[k % n].llave) k++; const ya = m[Math.min(n - 1, k % n + 14)]; if (r.hay < ya.o + ya.l) return false; sig = k; ultimo = k - 1; return true; },
    /** ¿Alcanza lo que ya bajó para llegar al final sin trabarse? */
    alcanza(fps, desde = 0) { if (!r.ix) return false; if (r.completo) return true; return (r.ix.fin - r.hay) * 8 / Math.max(1, r.kbps) < (r.ix.n - desde) / fps * 1000 * .8; },
    /** Libera el decodificador; el archivo se queda. */
    suelta() { if (dec && dec.state !== 'closed') dec.close(); dec = null; for (const [, f] of cola.splice(0)) f.close(); },
    quita() { cerrada = true; c.suelta(); }
  };
  return c;
}

/* ── Pintar ── */
export function programa(gl, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'programa'); return p; }
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// c y q dicen qué parte del cuadro es el color y cuál la máscara (esquina y tamaño).
// El color nuevo entra como una ráfaga: un frente inclinado y disparejo que cruza la tela. La pose no cambia.
const FS = `precision highp float;varying vec2 u;uniform sampler2D a,b;uniform vec2 m;uniform vec4 c,q;uniform float k;
vec4 saca(sampler2D t){vec2 v=clamp(u,m,1.-m);float s=smoothstep(.02,.97,texture2D(t,q.xy+v*q.zw).g);return vec4(texture2D(t,c.xy+v*c.zw).rgb*s,s);}
void main(){vec4 x=saca(a);if(k>0.){float f=u.x*.72+u.y*.38+.045*sin(u.y*13.+u.x*5.)+.025*sin(u.y*31.-u.x*17.);float w=1.-smoothstep(k*1.45-.24,k*1.45,f);x=mix(x,saca(b),w);}gl_FragColor=x;}`;
const PARTES = { abajo: [[0, 0, 1, .5], [0, .5, 1, .5]], lado: [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, .5]] };
let modo = 0; // cómo sube cada navegador un cuadro a la tarjeta: 0 directo, 1 con ImageBitmap, 2 con un lienzo aparte
/** Un lienzo que sabe pintar cintas. Devuelve null si no hay WebGL. */
export function pintor(foro, w, alto, mascara = 'abajo') {
  const lienzo = h('canvas.peli', { width: w, height: alto, ariaHidden: 'true' }); let gl = null, prog = null, tex = [], uk = null, listas = [false, false], medio = null;
  const arma = () => {
    gl = lienzo.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return false; prog = programa(gl, VS, FS); gl.useProgram(prog); { const u = n => gl.getUniformLocation(prog, n), [c, q] = PARTES[mascara], e = mascara === 'lado' ? 2 : 1; gl.uniform2f(u('m'), .75 * e / w, .75 * e / alto); gl.uniform4f(u('c'), ...c); gl.uniform4f(u('q'), ...q); } gl.uniform1i(gl.getUniformLocation(prog, 'a'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'b'), 1); uk = gl.getUniformLocation(prog, 'k');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [q, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, q, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); return t; }); listas = [false, false]; return true;
  };
  try { if (!arma()) return null; } catch { return null; }
  lienzo.addEventListener('webglcontextlost', e => e.preventDefault()); lienzo.addEventListener('webglcontextrestored', () => { try { arma(); } catch { /* se queda la foto */ } });
  const pega = (i, f) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, f); listas[i] = true; };
  return {
    lienzo, get listas() { return listas; },
    /** Sube un cuadro (VideoFrame o <video>) al lugar i. */
    sube(i, f) {
      if (gl.isContextLost()) return; if (!modo) { try { while (gl.getError()) { /* limpia */ } pega(i, f); if (gl.getError()) throw new Error('textura'); return; } catch { modo = 2; } }
      const ancho = f.displayWidth || f.videoWidth, al = f.displayHeight || f.videoHeight; medio ||= h('canvas', {}); if (medio.width !== ancho) { medio.width = ancho; medio.height = al; } medio.getContext('2d').drawImage(f, 0, 0, ancho, al); pega(i, medio);
    },
    /** Lo que estaba entrando se vuelve lo de siempre. */
    cambia() { tex.reverse(); listas.reverse(); for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); } },
    pinta(k = 0) { if (gl.isContextLost()) return; gl.viewport(0, 0, lienzo.width, lienzo.height); gl.uniform1f(uk, k); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    quita() { gl.getExtension('WEBGL_lose_context')?.loseContext(); lienzo.remove(); }
  };
}

/** El plan B: un <video> normal con la misma cara que una cinta. Solo se usa donde no hay VideoDecoder. */
export function cintaVideo(url, { vueltas = true, fps = 30 } = {}) {
  const v = h('video', { muted: true, loop: vueltas, playsInline: true, preload: 'auto' }); v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = url; let antes = -1, error = null; v.addEventListener('error', () => { error = new Error('video'); });
  return { v, esVideo: true, get error() { return error; }, get n() { return Math.round((v.duration || 0) * fps); }, get cuadro() { return v.currentTime * fps; }, get acabo() { return v.ended; }, anda: () => v.play(), para: () => v.pause(), toma() { if (v.readyState < 2 || v.currentTime === antes) return null; antes = v.currentTime; return v; }, suelta() { v.pause(); }, quita() { v.pause(); v.removeAttribute('src'); v.load(); } };
}

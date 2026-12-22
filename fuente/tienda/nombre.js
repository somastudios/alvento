// Tu nombre en la bandera: el video trae la tela y un archivo aparte dice dónde quedó
// cada punto de ella en cada cuadro. Con eso el texto se dobla con las arrugas de verdad.
import { $, h } from '../comun/dom.js';
import { video, programa, vigila, calmado } from './peli.js';
import { comparte, aviso, ocupa, fondo, firma, letrero } from './ui.js';
const RAIZ = document.documentElement.dataset.raiz, NX = 48, NY = 24, NV = (NX + 1) * (NY + 1), NF = 96, FPS = 30, W = 1120, H = 720;
const VS = 'attribute vec3 p;attribute vec2 u;attribute float n;varying vec2 t;varying float f;void main(){t=u;f=n;gl_Position=vec4((p.x*2.-1.)*p.z,(1.-p.y*2.)*p.z,3.5*p.z-4.5,p.z);}';
const FS = `precision highp float;varying vec2 t;varying float f;uniform sampler2D v,x;uniform vec2 r;
void main(){vec2 q=gl_FragCoord.xy/r;q.y=(1.-q.y)*.5;vec3 c=texture2D(v,q).rgb;float a=smoothstep(.02,.97,texture2D(v,q+vec2(0.,.5)).g);
float k=texture2D(x,t).a*(f>0.?.94:.14)*a;gl_FragColor=vec4(c*vec3(.105,.11,.125)*k,k);}`;
/** x, y y profundidad de cada punto de la tela en 96 cuadros. */
async function malla() {
  const r = await fetch(`${RAIZ}peli/bandera.malla`); if (!r.ok) throw new Error('malla'); const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), M = NF * NV, T = 3 * M, d = new Uint16Array(T), o = new Float32Array(T);
  for (let i = 0; i < T; i++) d[i] = b[i] | b[i + T] << 8; for (let c = 0; c < 3; c++) for (let i = c * M + NV; i < (c + 1) * M; i++) d[i] += d[i - NV];
  for (let i = 0; i < M; i++) { o[i * 3] = (d[i] - 1500) / 6000; o[i * 3 + 1] = (d[M + i] - 1500) / 6000; o[i * 3 + 2] = 1 + d[2 * M + i] / 8400; } return o;
}
function escribe(texto, w = 1536, alto = 758) {
  const c = h('canvas', { width: w, height: alto }), x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; let t = 560;
  const pone = () => { x.font = `800 ${t}px Archivo`; return x.measureText(texto); }; let m = pone(); while (t > 20 && (m.width > w * .82 || m.actualBoundingBoxAscent > alto * .66)) { t -= 6; m = pone(); }
  x.fillText(texto, w / 2, alto / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return c;
}
export function montaNombre(sec) {
  const foro = $('.nombre-foro', sec), campo = $('input', sec), bImg = $('[data-hace="imagen"]', sec), bVid = $('[data-hace="video"]', sec); let texto = 'TU NOMBRE', puntos = null, peli = null, cambio = true, seVe = false;
  const limpia = v => v.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’&-]/gu, '').slice(0, 14).toLocaleUpperCase('es'), pinta = () => { texto = limpia(campo.value).trim() || 'TU NOMBRE'; cambio = true; if (peli && (calmado.matches || peli.v.paused)) peli.pinta(true); };
  const G = {}, encima = {
    arma(gl) {
      G.p = programa(gl, VS, FS); G.pos = gl.createBuffer(); G.uv = gl.createBuffer(); G.ix = gl.createBuffer(); const u = new Float32Array(NV * 2), I = new Uint16Array(NX * NY * 6); for (let j = 0, i = 0; j <= NY; j++) for (let k = 0; k <= NX; k++) { u[i++] = k / NX; u[i++] = 1 - j / NY; }
      for (let j = 0, i = 0; j < NY; j++) for (let k = 0; k < NX; k++) { const a = j * (NX + 1) + k, b = a + NX + 1; I.set([a, a + 1, b, a + 1, b + 1, b], i); i += 6; } gl.bindBuffer(gl.ARRAY_BUFFER, G.uv); gl.bufferData(gl.ARRAY_BUFFER, u, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      G.t = gl.createTexture(); G.cara = new Float32Array(NV); G.nb = gl.createBuffer(); cambio = true;
    },
    pinta(gl, seg, w, alto) {
      if (!puntos) return; gl.useProgram(G.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.t);
      if (cambio) { cambio = false; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, escribe(texto)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
      const k = Math.round(seg * FPS) % NF, q = puntos.subarray(k * NV * 3, (k + 1) * NV * 3), at = (n, b, t, s, o, d) => { const l = gl.getAttribLocation(G.p, n); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (d) gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, t, gl.FLOAT, false, s, o); };
      // Mira al frente si al proyectarla conserva el sentido; si no, es el revés de la tela.
      for (let j = 0, i = 0; j <= NY; j++) for (let c = 0; c <= NX; c++, i++) { const a = i + (c < NX ? 1 : 0), b = i - (c < NX ? 0 : 1), d = i + (j < NY ? NX + 1 : 0), e = i - (j < NY ? 0 : NX + 1); G.cara[i] = Math.sign((q[a * 3] - q[b * 3]) * (q[e * 3 + 1] - q[d * 3 + 1]) - (q[a * 3 + 1] - q[b * 3 + 1]) * (q[e * 3] - q[d * 3])); }
      at('p', G.pos, 3, 0, 0, q); at('u', G.uv, 2, 0, 0); at('n', G.nb, 1, 0, 0, G.cara); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ix); gl.uniform1i(gl.getUniformLocation(G.p, 'v'), 0); gl.uniform1i(gl.getUniformLocation(G.p, 'x'), 1); gl.uniform2f(gl.getUniformLocation(G.p, 'r'), w, alto);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const n = NX * NY * 6;
      gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); for (const x of ['p', 'u', 'n']) gl.disableVertexAttribArray(gl.getAttribLocation(G.p, x)); gl.activeTexture(gl.TEXTURE0);
    }
  };
  const quitate = () => { sec.hidden = true; }; let pedida = false; if (!('DecompressionStream' in window)) { quitate(); return; }
  async function carga() {
    if (pedida) return; pedida = true; try { [puntos] = await Promise.all([malla(), document.fonts.load('800 40px Archivo')]); } catch { pedida = false; return; }
    peli = video(foro, { src: `${RAIZ}peli/bandera.mp4`, w: W, h: H, encima }); if (!peli) { quitate(); return; } if (calmado.matches) { if (await peli.toca()) peli.para(); peli.pinta(true); } else if (seVe) anda();
  }
  const anda = async () => { if (!await peli.toca()) addEventListener('pointerdown', () => { if (seVe) peli.toca(); }, { once: true }); };
  campo.addEventListener('input', pinta); vigila(foro, { cerca: carga, entra: () => { seVe = true; if (peli && !calmado.matches) anda(); }, sale: () => { seVe = false; peli?.para(); }, margen: '80% 0px' });

  /* La bandera sola en una lámina vertical, para historias. */
  function compone(x) { fondo(x); letrero(x, 'El viento marca el camino.', 330, 76, 700); if (peli) { peli.pinta(true); x.drawImage(peli.lienzo, -50, 560, 1180, 1180 * H / W); } firma(x); }
  bImg.addEventListener('click', () => ocupa(bImg, async () => { await carga(); await document.fonts.load('700 40px Archivo'); const c = h('canvas', { width: 1080, height: 1920 }); compone(c.getContext('2d')); const b = await new Promise(r => c.toBlob(r, 'image/png')); await comparte({ texto: 'Mi nombre en la bandera de Alvento.', archivo: new File([b], 'mi-bandera-alvento.png', { type: 'image/png' }) }); }));
  const tipo = window.MediaRecorder && ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!tipo || calmado.matches || !HTMLCanvasElement.prototype.captureStream) bVid.hidden = true;
  bVid.addEventListener('click', () => ocupa(bVid, async () => {
    await carga(); await document.fonts.load('700 40px Archivo'); const c = h('canvas', { width: 720, height: 1280 }), x = c.getContext('2d'), partes = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 6e6 }); x.scale(2 / 3, 2 / 3); rec.ondataavailable = e => { if (e.data.size) partes.push(e.data); }; const fin = new Promise(r => { rec.onstop = r; });
    aviso('Grabando cuatro segundos, no cierres la página.'); let sigue = true; const paso = () => { if (!sigue) return; compone(x); requestAnimationFrame(paso); }; paso(); rec.start(); await new Promise(r => setTimeout(r, 4000)); sigue = false; rec.stop(); await fin;
    const base = tipo.split(';')[0]; await comparte({ texto: 'Mi nombre en la bandera de Alvento.', archivo: new File([new Blob(partes, { type: base })], `mi-bandera-alvento.${tipo.includes('mp4') ? 'mp4' : 'webm'}`, { type: base }) });
  }));
}

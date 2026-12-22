// El único WebGL de la página: un lienzo fijo, encima de los titulares y debajo
// de los botones. Cada escena se registra con su elemento y solo se pinta si se ve.
// Las prendas son las fotos reales sobre una malla con volumen: la forma sale del
// mapa que hace herramientas/recortes.py y la tela la mueve viento.js.
import { viento, sopla, calmado } from './viento.js';
import { MEDIDAS } from './medidas.js';

const COLS = 44, FILAS = 52, CAM = 1500;
export const mezcla = (a, b, t) => a + (b - a) * t;
export const acota = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const suave = (a, b, v) => { const t = acota((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const COMUN = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uVista; uniform float uCam;
vec4 camara(vec3 p){ vec2 c = uVista*.5; float k = 1. - p.z/uCam; vec2 q = (p.xy - c)/c; return vec4(q.x, -q.y, -p.z/6000.*k, k); }
`;
const PRENDA_V = `${COMUN}
in vec2 a; uniform sampler2D uMapa; uniform vec4 uCaja; uniform vec3 uGiro; uniform vec4 uAire; uniform vec4 uTela; out vec2 uv; out vec2 onda; out float prof;
/* uAire: x, fuerza, tiempo, fase · uTela: grueso, lado, pierna, cola */
mat3 rot(vec3 g){ float a=cos(g.x),b=sin(g.x),c=cos(g.y),d=sin(g.y),e=cos(g.z),f=sin(g.z);
  return mat3(e,f,0., -f,e,0., 0.,0.,1.)*mat3(1.,0.,0., 0.,c,d, 0.,-d,c)*mat3(a,0.,-b, 0.,1.,0., b,0.,a); }
void main(){
  uv = a; vec2 q = a - .5; float s = uCaja.w;
  float suelta = mix(smoothstep(.22, 1., a.y)*(.30 + 1.5*abs(q.x)), a.y*a.y*1.05, uTela.z);
  float f = uAire.y, t = uAire.z, w1 = q.x*7. + q.y*4.2 - t*(3.2 + f*3.) + uAire.w, w2 = q.y*9.5 - q.x*4.6 - t*(4.6 + f*4.) + uAire.w*1.7;
  float amp = (.010 + f*.052)*suelta;
  float z = (sin(w1) + .5*sin(w2))*amp;
  onda = vec2(cos(w1)*7. - .5*cos(w2)*4.6, cos(w1)*4.2 + .5*cos(w2)*9.5)*amp;
  float bulto = texture(uMapa, a).r;
  vec3 p = vec3(q.x*uCaja.z, q.y*s, (z + bulto*uTela.x*uTela.y)*s);
  p.x += (uAire.x*f*.085*suelta + uTela.w*suelta*.5 + sin(w2)*amp*.35)*s;
  p.y -= f*.035*suelta*abs(uAire.x)*s;
  p = rot(uGiro)*p; prof = p.z/s; p.xy += uCaja.xy; p.z -= s*.0;
  gl_Position = camara(p);
}`;
const PRENDA_F = `#version 300 es
precision highp float;
in vec2 uv; in vec2 onda; in float prof; uniform sampler2D uTex, uMapa, uMarca; uniform vec3 uGiro, uSol, uSolColor, uCielo; uniform vec4 uTela; uniform vec4 uFoco; uniform float uAlfa, uHayMarca, uDpr, uAltoPx; uniform vec4 uMar; out vec4 o;
void main(){
  vec4 t = texture(uTex, uv, -.5); if (t.a < .02) discard;
  vec3 c = t.rgb/max(t.a, .001); vec3 m = texture(uMapa, uv).rgb;
  vec2 g = (m.gb - .5)*2.; float marca = uHayMarca > .5 ? texture(uMarca, uv).r : 0.;
  vec3 n = normalize(vec3(g*vec2(.72,.62) - onda*2.4, .75));
  if (uTela.y < 0.) { c *= .22; n.z = -n.z; }
  float a = cos(uGiro.x), b = sin(uGiro.x); n = vec3(n.x*a + n.z*b, n.y, n.z*a - n.x*b);
  vec3 L = normalize(uSol); float d = max(0., dot(n, L)/max(L.z, .35));
  vec3 luz = uCielo + uSolColor*min(d, 1.65);
  vec3 col = c*luz;
  float canto = pow(1. - clamp(abs(n.z), 0., 1.), 2.6), lado = max(0., dot(n.xy, normalize(uSol.xy + .0001)));
  col += uSolColor*canto*(.05 + .34*lado)*(.35 + c.r);
  vec3 h = normalize(L + vec3(0.,0.,1.)); float brillo = pow(max(0., dot(n, h)), 26.);
  col += uSolColor*marca*brillo*.30;
  if (uFoco.w > 0.) {
    vec2 px = vec2(gl_FragCoord.x/uDpr, uAltoPx - gl_FragCoord.y/uDpr); vec3 v = vec3(uFoco.xy - px, uFoco.z*.55);
    float cae = exp(-dot(v.xy, v.xy)/(uFoco.z*uFoco.z)); vec3 l = normalize(v);
    float df = max(0., dot(n, l)); vec3 hh = normalize(l + vec3(0.,0.,1.));
    vec3 noche = c*(.10 + 2.7*df*cae) + vec3(1.,.80,.58)*cae*(marca*(.10 + .95*pow(max(0., dot(n, hh)), 14.)) + .10*canto);
    col = mix(col, noche, uFoco.w);
  }
  o = vec4(col, 1.)*t.a*uAlfa;
}`;
const SOMBRA_V = `${COMUN}
in vec2 a; uniform vec4 uCaja; out vec2 uv; void main(){ uv = a*1.5 - .25; gl_Position = camara(vec3(uCaja.xy + (a - .5)*uCaja.zw, 0.)); }`;
const SOMBRA_F = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uTex; uniform vec4 uTono; out vec4 o;
void main(){ vec2 b = smoothstep(vec2(-.25), vec2(.12), uv)*smoothstep(vec2(1.25), vec2(.88), uv);
  float s = 0.; for (int i = 0; i < 5; i++) s += textureLod(uTex, vec2(uv.x, .2 + float(i)*.16 + uv.y*.06), 5.4).a;
  float v = (uv.y - .5)*2.; s *= .2*exp(-v*v*3.2)*b.x*b.y; o = vec4(uTono.rgb, 1.)*s*uTono.a; }`;
// Tela plana con cuatro oficios: 0 cortina, 1 bandera, 2 cinta colgada, 3 paquete.
const TELA_V = `${COMUN}
in vec2 a; uniform vec4 uCaja; uniform vec4 uAire; uniform float uModo, uP; uniform vec4 uJala; out vec2 uv; out vec3 n; out vec3 pos;
vec3 punto(vec2 q){
  float f = uAire.y, t = uAire.z, d = uAire.x < 0. ? -1. : 1.; vec2 r = q - .5; vec3 p;
  if (uModo < .5) {
    float e = smoothstep(0., 1., clamp((uP*1.7 - (d > 0. ? 1. - q.x : q.x)*.42 - q.y*.28), 0., 1.));
    p = vec3(r*uCaja.zw*1.12, 0.);
    float arruga = sin(q.x*9. - q.y*5. - t*2.6)*.5 + sin(q.y*13. + q.x*4. + t*1.9)*.3;
    p.z += arruga*(uP > 0. ? 10. + 190.*sin(e*3.14159) : 7.);
    p.x += d*e*e*uCaja.z*1.75; p.y -= e*e*uCaja.w*(.35 + .5*q.y); p.x += arruga*e*60.;
  } else if (uModo < 1.5) {
    float w = q.x; float am = (.035 + f*.085)*pow(w, .8);
    float u = q.x*8.5 - t*(3.4 + f*4.2) + q.y*1.2;
    p = vec3(r.x*uCaja.z*(1. - .05*f), r.y*uCaja.w, 0.);
    p.z = (sin(u) + .42*sin(u*1.9 + q.y*3.1 + 1.))*am*uCaja.w*1.05; p.y += cos(u*.8 + 1.)*am*uCaja.w*.32 + w*w*uCaja.w*.12*max(0., .5 - f);
    vec2 v = p.xy + uCaja.xy - uJala.xy; float k = exp(-dot(v, v)/(uCaja.w*uCaja.w*.35)); p.xy += uJala.zw*k; p.z += length(uJala.zw)*k*.45;
  } else if (uModo < 2.5) {
    float w = q.y, u = q.y*6. - t*(3. + f*4.) + uP; p = vec3(r.x*uCaja.z, q.y*uCaja.w, 0.);
    p.x += (uAire.x*f*w*1.25 + sin(u)*.09*w*(.4 + f))*uCaja.w; p.y -= abs(uAire.x)*f*w*w*.48*uCaja.w; p.z += cos(u + r.x*2.)*uCaja.z*.8*w;
  } else {
    vec2 s = r*2.; float m = max(abs(s.x), abs(s.y)) + 1e-4, th = atan(s.y, s.x), k = m/.64, R, Y;
    if (m < .64) { R = sin(pow(k, .85)*2.86)*.60; Y = .62 - 1.10*smoothstep(0., 1., k)*k; }
    else { float e = (m - .64)/.36; R = .165*(1. - .45*sin(min(1., e*3.)*3.14159)) + .40*e*e; Y = -.48 - .50*e + .22*e*e*e; }
    R *= 1. + (.05 + .13*smoothstep(.3, .9, m))*sin(th*9. + 1.)*smoothstep(.1, .5, m);
    float gira = .35*sin(t*.6); vec3 saco = vec3(R*cos(th + gira), Y, R*sin(th + gira))*uCaja.w*.62;
    float abre = smoothstep(0., .55, uP), va = smoothstep(.45, 1., uP); vec3 plano = vec3(s*uCaja.w*.72, sin(s.x*3.4 + t*3.)*24. + cos(s.y*3. - t*2.6)*20.);
    p = mix(saco, plano, abre); p.x += d*va*va*uVista.x*1.35; p.y -= va*uVista.y*.45; p.z += abre*(1. - va)*140.;
  }
  return p + vec3(uCaja.xy, 0.);
}
void main(){ uv = a; vec3 p = punto(a); vec2 e = vec2(.008, 0.); n = normalize(cross(punto(a + e.xy) - p, punto(a + e.yx) - p)); pos = p; gl_Position = camara(p); }`;
const TELA_F = `#version 300 es
precision highp float; in vec2 uv; in vec3 n; in vec3 pos; uniform sampler2D uTex; uniform vec3 uTono, uTinta, uSol, uSolColor, uCielo; uniform float uAlfa, uModo; uniform vec4 uCaja; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(.1031,.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*31.7); }
void main(){
  vec3 m = normalize(n); if (m.z < 0.) m = -m; vec3 L = normalize(uSol);
  float d = max(0., dot(m, L)/max(L.z, .4)); vec2 q = uv*uCaja.zw*(uModo > 2.5 ? 1.2 : .55);
  float hilo = sin(q.x*3.1416)*sin(q.y*3.1416)*.022 + (h(floor(q*1.6)) - .5)*.030;
  float tinta = uModo < 1.5 || uModo > 2.5 ? texture(uTex, uv).a : 0.;
  vec3 c = mix(uTono, uTinta, tinta) + hilo; c *= uCielo + uSolColor*min(d, 1.5);
  c += uSolColor*pow(1. - m.z, 3.)*.10;
  o = vec4(c, 1.)*uAlfa;
}`;
const HILOS_V = `${COMUN}
in vec2 a; uniform vec4 uCaja; uniform vec4 uAire; uniform float uP; uniform vec3 uTonoA, uTonoB; out vec3 col; out float lado; out float alfa;
float h(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 en(float u, float i){
  float t = uAire.z, f = uAire.y, j = mod(i, 50.); bool hor = i >= 50.; float S = uCaja.w, r = h(i + 1.), r2 = h(i*3.7);
  float k = clamp(uP*1.75 - (hor ? .32 : 0.) - h(i*9.1)*.38, 0., 1.); k = k*k*(3. - 2.*k);
  vec3 lib = vec3((u - .5)*uVista.x*1.35, (r - .5)*uVista.y*1.02, (r2 - .5)*380.);
  lib.y += (sin(u*5. + r*20. - t*(.9 + f*1.7))*.060 + sin(u*11. + r2*9. - t*1.7)*.018)*uVista.y*(1. + f); 
  float c = (j/49. - .5)*S, l = (u - .5)*S*1.05, z = sin(3.14159*(u*49. + j + (hor ? 1. : 0.)))*S/50.*.42;
  vec3 tej = hor ? vec3(l, c, z) : vec3(c, l, z);
  tej.z += sin(tej.x/S*5. - t*1.6 + tej.y/S*2.)*S*(.012 + f*.045)*smoothstep(-.5, .5, tej.x/S);
  return mix(lib, tej, k) + vec3(uCaja.xy, 0.);
}
void main(){
  float i = float(gl_InstanceID); vec3 p = en(a.x, i), q = en(a.x + .004, i); vec2 d = normalize(q.xy - p.xy + vec2(1e-5)); 
  float k = smoothstep(.55, 1., uP), g = mix(1.15 + 1.1*h(i*5.3), uCaja.w/50.*.47, k);
  bool b = mod(i*7., 5.) < 1.; col = (b ? uTonoB : uTonoA)*(1. + .16*clamp((p.z)/ (uCaja.w/50.), -1., 1.)*k); lado = a.y;
  alfa = mix(.55 + .45*h(i*2.3), 1., k)*smoothstep(0., .08, a.x + k)*smoothstep(1.08, .96, a.x - k); p.xy += vec2(-d.y, d.x)*a.y*g; gl_Position = camara(p);
}`;
const HILOS_F = `#version 300 es
precision highp float; in vec3 col; in float lado; in float alfa; uniform float uAlfa; out vec4 o; void main(){ float s = 1. - lado*lado; o = vec4(col*(.70 + .42*s), 1.)*smoothstep(0., .35, s)*alfa*uAlfa; }`;
const LINEA_V = `${COMUN}
in vec3 a; out float l; void main(){ l = a.z; gl_Position = camara(vec3(a.xy, 0.)); }`;
const LINEA_F = `#version 300 es
precision highp float; in float l; uniform vec4 uTono; out vec4 o; void main(){ o = vec4(uTono.rgb, 1.)*smoothstep(1., .35, abs(l))*uTono.a; }`;
const POLVO_V = `${COMUN}
in vec2 a; uniform vec4 uAire; uniform float uDpr, uSube; out float v;
float h(float n){ return fract(sin(n*91.7)*47453.5453); }
void main(){ float i = float(gl_VertexID), z = h(i + .3); vec2 p = vec2(h(i), h(i*1.9 + 4.)); 
  p.x = fract(p.x + uAire.w*(.10 + z*.22)); p.y = fract(p.y + sin(uAire.z*(.2 + z*.3) + i)*.02 + uAire.z*.004*(1. + z) - uSube*(.15 + z*.5));
  v = (.25 + .75*z)*(.6 + .4*sin(uAire.z*1.3 + i)); gl_Position = vec4((p*1.1 - .55)*2.*vec2(1., -1.), 0., 1.); gl_PointSize = (1.2 + z*z*3.4)*uDpr; }`;
const POLVO_F = `#version 300 es
precision highp float; in float v; uniform vec4 uTono; out vec4 o; void main(){ float d = length(gl_PointCoord - .5)*2.; o = vec4(uTono.rgb, 1.)*smoothstep(1., .1, d)*v*uTono.a; }`;

export const luzDia = { sol: [-.45, -.5, .74], color: [.62, .58, .54], cielo: [.42, .42, .44], tinta: [.09, .08, .075], acento: [.80, .45, .17], polvo: .35 };

let gl = null, P = {}, malla, tira, plano, puntos, cinta, lienzo, W = 1, H = 1, R = 1, TOPE = 2, vacia;
const escenas = new Set(), texturas = new Map();
let corriendo = false, antes = 0, lentos = 0, capa = null, trasPintar = null;
export const hay3d = () => Boolean(gl);

function programa(v, f, atributo = 'a') {
  const p = gl.createProgram();
  for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(tipo); gl.shaderSource(s, src.trim()); gl.compileShader(s); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, atributo); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join() || 'shader');
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
function red(cols, filas, fn = (x, y) => [x, y]) {
  const v = [], i = [];
  for (let y = 0; y <= filas; y++) for (let x = 0; x <= cols; x++) v.push(...fn(x / cols, y / filas));
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) { const a = y * (cols + 1) + x, b = a + cols + 1; i.push(a, b, a + 1, a + 1, b, b + 1); }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW);
  return { vao, n: i.length };
}
function sube(img, vieja, mips = true) {
  const tex = vieja || gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(window.ImageBitmap && img instanceof ImageBitmap));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
export const RAIZ = document.documentElement.dataset.raiz || './';
function pide(nombre) {
  let t = texturas.get(nombre);
  if (t) return t.tex;
  t = { tex: null }; texturas.set(nombre, t);
  (async () => {
    const r = await fetch(`${RAIZ}img/prendas/${nombre}.webp`); if (!r.ok) throw new Error(nombre);
    const b = await r.blob(); let img;
    try { img = await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }); } catch { img = new Image(); img.src = URL.createObjectURL(b); await img.decode(); }
    if (gl.isContextLost()) return;
    t.tex = sube(img); img.close?.(); despierta();
  })().catch(() => setTimeout(() => texturas.delete(nombre), 4000));
  return null;
}
export const precarga = pieza => { if (gl) for (const l of ['frente', 'espalda']) if (MEDIDAS[`${pieza}-${l}`]) { pide(`${pieza}-${l}`); pide(`${pieza}-${l}-mapa`); } };
/** Textura hecha en un canvas (letras de la bandera, del nombre…). */
export function texturaDe(canvas, vieja) { return gl ? sube(canvas, vieja) : null; }

function arma() {
  P = { prenda: programa(PRENDA_V, PRENDA_F), sombra: programa(SOMBRA_V, SOMBRA_F), tela: programa(TELA_V, TELA_F), hilos: programa(HILOS_V, HILOS_F), linea: programa(LINEA_V, LINEA_F), polvo: programa(POLVO_V, POLVO_F) };
  malla = red(COLS, FILAS); plano = red(1, 1); tira = red(150, 1, (x, y) => [x, y * 2 - 1]);
  puntos = red(15, 11);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); cinta = { vao, buf };
  const v = document.createElement('canvas'); v.width = v.height = 2; vacia = sube(v);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
}
export function prende() {
  lienzo = document.getElementById('aire'); if (!lienzo) return false;
  if (new URLSearchParams(location.search).has('sin3d')) { document.documentElement.classList.add('sin3d'); return false; }
  gl = lienzo.getContext('webgl2', { alpha: true, antialias: innerWidth * devicePixelRatio < 1500, premultipliedAlpha: true, powerPreference: 'high-performance' });
  try { if (!gl) throw new Error('sin WebGL 2'); arma(); } catch (e) { console.warn('ALVENTO sin 3D:', e.message); gl = null; document.documentElement.classList.add('sin3d'); return false; }
  document.documentElement.classList.add('con3d');
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); texturas.clear(); document.documentElement.classList.add('sin3d'); document.documentElement.classList.remove('con3d'); });
  lienzo.addEventListener('webglcontextrestored', () => { arma(); for (const e of escenas) e.alVolver?.(); document.documentElement.classList.remove('sin3d'); document.documentElement.classList.add('con3d'); despierta(); });
  new ResizeObserver(mide).observe(lienzo); mide();
  document.addEventListener('visibilitychange', despierta); addEventListener('scroll', despierta, { passive: true }); addEventListener('pointermove', despierta, { passive: true });
  return true;
}
function mide() {
  W = lienzo.clientWidth || 1; H = lienzo.clientHeight || 1; R = Math.min(devicePixelRatio || 1, TOPE);
  lienzo.width = Math.round(W * R); lienzo.height = Math.round(H * R); despierta();
}

const io = new IntersectionObserver(es => { for (const e of es) for (const s of escenas) if (s.el === e.target) { s.seVe = e.isIntersecting; if (!s.seVe) s.alSalir?.(); } despierta(); }, { rootMargin: '12% 0px' });
/** { el, pinta(g, dt, caja), capa?, alSalir?, alVolver? } */
export function escena(def) {
  def.seVe = !def.el; escenas.add(def); if (def.el) io.observe(def.el); despierta();
  return () => { escenas.delete(def); if (def.el) io.unobserve(def.el); };
}
/** Sube el lienzo encima de una pantalla completa y pinta solo sus escenas. */
export function ponCapa(id) { capa = id; lienzo?.classList.toggle('encima', Boolean(id)); despierta(); }
export const vista = () => ({ W, H });
export function despierta() { if (!corriendo && !document.hidden) { corriendo = true; antes = performance.now(); requestAnimationFrame(cuadro); } }
/** Llama a fn justo después de pintar: es el único momento en que se puede copiar el lienzo. */
export const alPintar = fn => { trasPintar = fn; despierta(); };

// Tareas que viven con el mismo ciclo de cuadros aunque no pinten 3D.
const tareas = new Set();
export const cadaCuadro = fn => { tareas.add(fn); despierta(); return () => tareas.delete(fn); };

function cuadro(ahora) {
  const dt = Math.min(.04, Math.max(.001, (ahora - antes) / 1000)); antes = ahora;
  if (document.hidden) { corriendo = false; return; }
  sopla(dt);
  for (const t of tareas) t(dt);
  if (gl && !gl.isContextLost()) {
    gl.viewport(0, 0, lienzo.width, lienzo.height); gl.clearColor(0, 0, 0, 0); gl.disable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const s of escenas) if (s.seVe && (s.capa || null) === capa) s.pinta(g, dt, s.el?.getBoundingClientRect());
    trasPintar?.(lienzo); trasPintar = null;
    // Si el teléfono no alcanza, baja la resolución antes que la fluidez.
    if (dt > .024) { if (++lentos > 45 && TOPE > 1) { TOPE = Math.max(1, TOPE - .35); lentos = 0; mide(); } } else lentos = Math.max(0, lentos - 2);
  }
  requestAnimationFrame(cuadro);
}

function usa(q) { gl.useProgram(q.p); gl.uniform2f(q.u.uVista, W, H); gl.uniform1f(q.u.uCam, CAM); return q.u; }
const liga = (n, tex, loc) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, n); };
const dibuja = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
const luces = (u, k = 1) => { gl.uniform3fv(u.uSol, luzDia.sol); gl.uniform3f(u.uSolColor, ...luzDia.color.map(v => v * k)); gl.uniform3f(u.uCielo, ...luzDia.cielo.map(v => v * k)); };

export const g = {
  /** Dibuja solo dentro de un rectángulo de la pantalla. */
  dentro(c, fn) { const k = lienzo.width / vista().W, H = lienzo.height; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(c.left * k), Math.round(H - c.bottom * k), Math.round(c.width * k), Math.round(c.height * k)); try { fn(); } finally { gl.disable(gl.SCISSOR_TEST); } },
  /** Pinta un cuerpo. x, y es su centro en pantalla y alto su altura en px. Devuelve false si aún no carga. */
  prenda(b, { x, y, alto, alfa = 1, foco = null, luz = 1, chica = false }) {
    let a = Math.atan2(Math.sin(b.giro), Math.cos(b.giro)), lado = 'frente';
    if (Math.abs(a) > Math.PI / 2 && MEDIDAS[`${b.pieza}-espalda`]) { lado = 'espalda'; a -= Math.sign(a) * Math.PI; }
    const n = `${b.pieza}-${lado}`, [mw, mh] = MEDIDAS[n], tex = pide(chica ? `${n}-500` : n) || pide(n), mapa = pide(`${n}-mapa`), marca = lado === 'espalda' ? pide(`${n}-marca`) : null;
    b.lado = lado; if (!tex || !mapa || alfa <= .003) return false;
    b.alfa = Math.min(1, (b.alfa || 0) + .06); alfa *= calmado.matches ? 1 : b.alfa;
    const u = usa(P.prenda), escala = b.pieza.startsWith('pants') ? 1 : 1000 / mh;
    gl.uniform4f(u.uCaja, x, y, alto * escala * mw / mh, alto * escala); gl.uniform3f(u.uGiro, a, b.cabeceo, b.ladeo);
    gl.uniform4f(u.uAire, viento.x, viento.fuerza * b.ligera + (b.extra || 0), viento.t, b.fase);
    liga(0, tex, u.uTex); liga(1, mapa, u.uMapa); liga(2, marca || vacia, u.uMarca); gl.uniform1f(u.uHayMarca, marca ? 1 : 0);
    luces(u, luz); gl.uniform4f(u.uFoco, ...(foco || [0, 0, 1, 0])); gl.uniform1f(u.uAlfa, alfa); gl.uniform1f(u.uDpr, R); gl.uniform1f(u.uAltoPx, H);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    const pierna = b.pieza.startsWith('pants') ? 1 : 0;
    if (Math.abs(a) > .25) { gl.uniform4f(u.uTela, .085, -1, pierna, b.cola); dibuja(malla); }
    gl.uniform4f(u.uTela, .115, 1, pierna, b.cola); dibuja(malla); gl.disable(gl.DEPTH_TEST);
    return true;
  },
  sombra(b, { x, y, ancho, alto = 60, fuerza = .4 }) {
    const tex = pide(`${b.pieza}-frente-500`) || texturas.get(`${b.pieza}-frente`)?.tex; if (!tex) return;
    const u = usa(P.sombra); gl.uniform4f(u.uCaja, x, y, ancho * 1.5, alto * 1.5); liga(0, tex, u.uTex); gl.uniform4f(u.uTono, .17, .11, .07, fuerza * (b.alfa || 0)); dibuja(plano);
  },
  tela({ modo, x, y, w, h, p = 0, tono, tinta = luzDia.tinta, tex = null, alfa = 1, jala = [0, 0, 0, 0], fuerza = viento.fuerza, luz = 1 }) {
    const u = usa(P.tela); gl.uniform4f(u.uCaja, x, y, w, h); gl.uniform4f(u.uAire, viento.x, fuerza, viento.t, viento.andado); gl.uniform1f(u.uModo, modo); gl.uniform1f(u.uP, p); gl.uniform4f(u.uJala, ...jala);
    liga(0, tex || vacia, u.uTex); gl.uniform3f(u.uTono, ...tono); gl.uniform3f(u.uTinta, ...tinta); gl.uniform1f(u.uAlfa, alfa); luces(u, luz);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); dibuja(malla); gl.disable(gl.DEPTH_TEST);
  },
  hilos({ x, y, lado, p, alfa = 1, tonoA, tonoB }) {
    const u = usa(P.hilos); gl.uniform4f(u.uCaja, x, y, lado, lado); gl.uniform4f(u.uAire, viento.x, viento.fuerza, viento.t, 0); gl.uniform1f(u.uP, p); gl.uniform1f(u.uAlfa, alfa); gl.uniform3f(u.uTonoA, ...tonoA); gl.uniform3f(u.uTonoB, ...tonoB);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(tira.vao); gl.drawElementsInstanced(gl.TRIANGLES, tira.n, gl.UNSIGNED_SHORT, 0, 100); gl.disable(gl.DEPTH_TEST);
  },
  /** pts: [x, y, x, y…]. Línea con grosor y orillas suaves. */
  linea(pts, grosor, tono, alfa = 1) {
    const n = pts.length / 2; if (n < 2) return; const v = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = pts[b * 2] - pts[a * 2], dy = pts[b * 2 + 1] - pts[a * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx = dx / l * grosor; dy = dy / l * grosor;
      v.set([pts[i * 2] - dy, pts[i * 2 + 1] + dx, 1, pts[i * 2] + dy, pts[i * 2 + 1] - dx, -1], i * 6);
    }
    const u = usa(P.linea); gl.uniform4f(u.uTono, ...tono, alfa); gl.bindVertexArray(cinta.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cinta.buf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
  },
  polvo(tono, alfa) {
    const u = usa(P.polvo); gl.uniform4f(u.uAire, viento.x, viento.fuerza, viento.t, viento.andado * 2.2); gl.uniform1f(u.uDpr, R); gl.uniform1f(u.uSube, (scrollY / H) % 1000 * .12); gl.uniform4f(u.uTono, ...tono, alfa);
    gl.bindVertexArray(puntos.vao); gl.drawArrays(gl.POINTS, 0, W < 700 ? 90 : 192);
  }
};

/** Una prenda con masa: responde tarde y se frena despacio. */
export function cuerpo(pieza, { ligera = 1, fase = Math.random() * 9, giro = 0 } = {}) {
  return { pieza, giro, vg: 0, meta: giro, ladeo: 0, vl: 0, cabeceo: 0, vc: 0, cola: 0, vk: 0, ligera, fase, extra: 0, alfa: 0, lado: 'frente', x: 0, y: 0, vx: 0, vy: 0, dedo: false };
}
export function mueve(b, dt) {
  if (calmado.matches) { if (!b.dedo) b.giro = b.meta; b.ladeo = b.cabeceo = b.cola = 0; b.x = b.y = 0; return b; }
  const f = viento.fuerza * b.ligera, t = viento.t;
  if (!b.dedo) { b.vg += ((b.meta + viento.x * f * .20 + Math.sin(t * .43 + b.fase) * .07 - b.giro) * 16 - b.vg * 4.6) * dt; b.giro += b.vg * dt; }
  b.vl += ((viento.x * f * .16 + Math.sin(t * .7 + b.fase) * .012 - b.ladeo) * 13 - b.vl * 2.9) * dt; b.ladeo += b.vl * dt;
  b.vc += ((-f * .10 + viento.alza * .16 - b.cabeceo) * 12 - b.vc * 3.4) * dt; b.cabeceo += b.vc * dt;
  b.vk += ((-b.vg * .035 - b.vl * .10 - b.cola) * 34 - b.vk * 4.5) * dt; b.cola = acota(b.cola + b.vk * dt, -.22, .22);
  b.vx += ((viento.x * f * 26 - b.x) * 9 - b.vx * 3) * dt; b.x += b.vx * dt;
  b.vy += ((-f * 14 + Math.sin(t * .9 + b.fase) * 5 - viento.alza * 26 - b.y) * 9 - b.vy * 3) * dt; b.y += b.vy * dt;
  return b;
}
/** Girar con el dedo. Al soltar regresa a frente o espalda, lo que quede más cerca. */
export function giraCon(el, b, { alCambiar, tope = null } = {}) {
  let x0 = 0, y0 = 0, g0 = 0, ult = 0, vel = 0, id = null, movio = false;
  el.style.touchAction = 'pan-y'; el.classList.add('girable');
  const vuelta = MEDIDAS[`${b.pieza}-espalda`];
  const para = v => { const m = tope ?? (MEDIDAS[`${b.pieza}-espalda`] ? null : .75); b.meta = m === null ? Math.round(v / Math.PI) * Math.PI : 0; alCambiar?.(m === null && Math.round(v / Math.PI) % 2 !== 0 ? 'espalda' : 'frente'); };
  el.addEventListener('pointerdown', e => { if (e.button || e.target.closest('a,button,input')) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; g0 = b.giro; ult = e.timeStamp; vel = 0; movio = false; });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; const dx = e.clientX - x0;
    if (!b.dedo) { if (Math.abs(dx) < 6) return; b.dedo = true; movio = true; el.setPointerCapture(id); el.classList.add('girando'); }
    let v = g0 + dx * .0095; if (!MEDIDAS[`${b.pieza}-espalda`]) v = Math.sin(acota(v, -1.2, 1.2)) * .8;
    const dt = Math.max(1, e.timeStamp - ult); vel = mezcla(vel, (v - b.giro) / dt * 1000, .4); ult = e.timeStamp; b.giro = v; despierta();
  });
  const fin = e => { if (e.pointerId !== id) return; id = null; if (!b.dedo) return; b.dedo = false; el.classList.remove('girando'); b.vg = acota(vel, -9, 9); para(b.giro + b.vg * .16); setTimeout(() => { movio = false; }); };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  el.addEventListener('click', e => { if (movio) { e.preventDefault(); e.stopPropagation(); } }, true);
  if (vuelta) el.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); para(b.meta + (e.key === 'ArrowRight' ? 1 : -1) * Math.PI); despierta(); } });
  return { voltea: () => { para(b.meta + Math.PI); despierta(); } };
}

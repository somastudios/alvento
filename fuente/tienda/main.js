import { $, $$, h, guarda } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { viento, arranca, rafaga, calmado } from './viento.js';
import { prende, escena, cadaCuadro, g, cuerpo, mueve, giraCon, luzDia, suave, acota, mezcla, hay3d, ponCapa, precarga, texturaDe, vista, despierta } from './escena.js';
import { alCambiarDatos, ajustes, whats } from './datos.js';
import { abreBolsa } from './bolsa.js';
import { montaFit, abreLista, abreEnlace, deRuta, pintaCorazones, regalo } from './fit.js';
import { montaDrop, montaFicha, guia, avisame } from './ficha.js';
import { montaSoplo } from './soplo.js';
import { montaNombre } from './nombre.js';
import { montaRacha, llegada } from './racha.js';
import { WORDMARK } from './wordmark.js';
import { aviso, ocupa, pantalla } from './ui.js';

/* ── El día: la luz cambia mientras bajas ── */
const DIA = [ // hora, fondo, sol, color, cielo, polvo
  [0, [236, 219, 201], [-.62, -.30, .70], [.70, .56, .44], [.40, .41, .46], .55], [.25, [243, 234, 223], [-.45, -.52, .72], [.64, .59, .54], [.43, .43, .44], .34], [.5, [246, 241, 234], [-.18, -.66, .73], [.60, .59, .57], [.46, .46, .46], .20],
  [.75, [238, 205, 164], [.58, -.32, .72], [.84, .58, .36], [.38, .35, .35], .60], [1, [222, 160, 98], [.72, -.16, .66], [.92, .55, .28], [.33, .29, .31], .85]];
const frio = (() => { const f = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' })); return { va: f.getMonth() === 11 && f.getDate() >= 21, navidad: f.getMonth() === 11 && f.getDate() === 25 }; })();
let horas = [], polvo = .3, fondoAntes = '';
const lerp3 = (a, b, k) => a.map((v, i) => mezcla(v, b[i], k));
function midehoras() { horas = $$('[data-hora]').map(e => { const c = e.getBoundingClientRect(); return [c.top + scrollY + c.height / 2, +e.dataset.hora]; }); }
function luz() {
  const y = scrollY + innerHeight / 2; let t = horas[0]?.[1] ?? .3; for (let i = 0; i < horas.length - 1; i++) { const [a, ha] = horas[i], [b, hb] = horas[i + 1]; if (y >= b) t = hb; else if (y > a) { t = mezcla(ha, hb, suave(a, b, y)); break; } }
  let i = 0; while (i < DIA.length - 2 && t > DIA[i + 1][0]) i++; const A = DIA[i], B = DIA[i + 1], k = acota((t - A[0]) / (B[0] - A[0])); let f = lerp3(A[1], B[1], k), c = lerp3(A[3], B[3], k), s = lerp3(A[4], B[4], k);
  if (frio.va && ajustes.temporada) { f = lerp3(f, [224, 230, 236], .30 * (1 - t * .6)); c = lerp3(c, [.56, .60, .68], .30); s = lerp3(s, [.42, .45, .52], .3); }
  luzDia.sol = lerp3(A[2], B[2], k); luzDia.color = c; luzDia.cielo = s; polvo = mezcla(A[5], B[5], k); const css = `rgb(${f.map(Math.round).join()})`; if (css !== fondoAntes) { fondoAntes = css; document.documentElement.style.setProperty('--cielo', css); }
}
/* ── Los titulares se estiran con la ráfaga ── */
let titulares = [], anchoAntes = 0;
function estira() { const a = Math.round((100 + acota(viento.fuerza - .14, 0, 1) * 25) / 2) * 2; if (a !== anchoAntes) { anchoAntes = a; for (const t of titulares) if (t.seVe) t.el.style.fontVariationSettings = `"wdth" ${a}`; } }

/* ── El hilo: sale de la navegación, cruza todo y se amarra a la bandera ── */
function hilo() {
  let nodos = [], fin = 0; const mide = () => { nodos = $$('[data-hilo]').map(e => { const c = e.getBoundingClientRect(); return [c.top + scrollY + c.height * (+e.dataset.hiloY || .5), +e.dataset.hilo * innerWidth]; }).sort((a, b) => a[0] - b[0]); fin = nodos.at(-1)?.[0] || 0; }; mide(); new ResizeObserver(() => { mide(); midehoras(); }).observe(document.body);
  const en = y => { let i = 0; while (i < nodos.length - 2 && y > nodos[i + 1][0]) i++; const p = k => nodos[acota(k, 0, nodos.length - 1)], [a, b] = [p(i), p(i + 1)], t = acota((y - a[0]) / (b[0] - a[0] || 1)), m0 = (b[1] - p(i - 1)[1]) / 2, m1 = (p(i + 2)[1] - a[1]) / 2; return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * m0 + (-2 * t ** 3 + 3 * t * t) * b[1] + (t ** 3 - t * t) * m1; };
  escena({ el: null, pinta() { g.polvo(luzDia.sol[0] > .4 ? [1, .86, .62] : [.62, .46, .32], polvo); if (nodos.length < 2) return; const y0 = scrollY, H = vista().H, punta = Math.min(fin, y0 + H * mezcla(.62, 1.02, acota(y0 / Math.max(1, document.body.scrollHeight - H)))), ini = Math.max(nodos[0][0], y0 - 30), pts = []; const n = 84; if (punta <= ini) return;
    for (let i = 0; i <= n; i++) { const y = mezcla(ini, punta, i / n), s = y - y0; const am = (3 + viento.fuerza * 26) * suave(0, 260, y - nodos[0][0]) * suave(0, 160, fin - y); pts.push(en(y) + Math.sin(y * .0085 - viento.t * 2.1) * am + Math.sin(y * .021 - viento.t * 3.4) * am * .35, s); } g.linea(pts, 1.25, luzDia.acento, .95); } });
}
/* ── 1. Portada ── */
let pintaPortada = null;
function portada(sec) {
  const foro = $('.portada-foro', sec), b = cuerpo('hoodie-negro', { ligera: .8, fase: 1 }), lineas = $$('.portada-linea', sec), boton = $('.voltear', sec); const gira = giraCon(foro, b, { alCambiar: l => { boton.lastChild.textContent = l === 'frente' ? 'Ver espalda' : 'Ver frente'; } }); boton.addEventListener('click', () => { gira.voltea(); rafaga(.8); });
  pintaPortada = (gg, dt) => { const c = foro.getBoundingClientRect(), H = innerHeight, sale = acota(-c.top / H); mueve(b, dt); const al = Math.min(c.height * .82, c.width * .98), x = c.left + c.width / 2 + b.x * 1.1, y = c.top + c.height * .47 + b.y * 1.1 + sale * H * .16;
    lineas.forEach((l, i) => { l.style.transform = `translate3d(${(i % 2 ? 1 : -1) * sale * 22 + viento.x * (viento.fuerza - .15) * (i + 1) * 1.6}vw,0,0)`; });
    g.sombra(b, { x: c.left + c.width / 2 + b.x * 1.6 - luzDia.sol[0] * 60, y: c.top + c.height * .965, ancho: al * .92, alto: 74, fuerza: .55 * (1 - sale) }); g.prenda(b, { x, y, alto: al, luz: 1.04, alfa: 1 - suave(.62, .95, sale) }); };
  escena({ el: foro, pinta: pintaPortada });
}
/* ── 3. Manifiesto ── */
function manifiesto(sec) {
  const ps = $$('[data-palabras]', sec), todas = []; for (const p of ps) { const t = p.textContent.trim().split(/\s+/); p.setAttribute('aria-label', t.join(' ')); p.replaceChildren(...t.flatMap((w, i) => { const s = h('span.palabra', { ariaHidden: 'true' }, w); todas.push({ s, r: ((todas.length * 7919) % 13) / 13 }); return i ? [' ', s] : [s]; })); }
  if (calmado.matches) return; let ve = false; new IntersectionObserver(([e]) => { ve = e.isIntersecting; }).observe(sec);
  cadaCuadro(() => { if (!ve) return; const c = sec.getBoundingClientRect(), p = acota((innerHeight * .75 - c.top) / (c.height - innerHeight * .55)), n = todas.length; todas.forEach(({ s, r }, i) => { const k = suave(i / n * .84, i / n * .84 + .16, p), q = 1 - k; if (s._k === k && k === 1) return; s._k = k; s.style.opacity = k; s.style.transform = q ? `translate3d(${-q * q * (46 + r * 40)}vw,${-q * (r - .4) * 34}vh,0) rotate(${-q * (30 + r * 50)}deg) skewX(${q * 22}deg)` : 'none'; }); });
}
/* ── 5. Nada que gritar ── */
function macro(sec) {
  const foro = $('.macro-foro', sec), b = cuerpo('hoodie-negro', { ligera: .35, giro: Math.PI }); b.meta = Math.PI; let x = .5, y = .5;
  escena({ el: sec, pinta(gg, dt, c) { const f = foro.getBoundingClientRect(), d = viento.dedo, W = innerWidth, dentro = d.y > f.top && d.y < f.bottom && d.x > 0; const mx = dentro ? d.x : f.left + f.width * (.5 + .34 * Math.sin(viento.t * .55)), my = dentro ? d.y : f.top + f.height * (.5 + .13 * Math.cos(viento.t * .8)); x = mezcla(x, mx, Math.min(1, dt * 5)); y = mezcla(y, my, Math.min(1, dt * 5)); mueve(b, dt); b.x *= .3; const al = Math.max(f.width * 1.72, f.height * 1.12) * (W < 700 ? 1 : .62); const ve = suave(innerHeight, innerHeight * .5, f.top) * suave(0, innerHeight * .45, f.bottom); g.dentro(f, () => g.prenda(b, { x: f.left + f.width / 2 + b.x, y: f.top + f.height / 2 + al * .075 + b.y * .3, alto: al, alfa: ve, foco: [x, y, Math.min(f.width, f.height) * (W < 700 ? .52 : .40), 1] })); } });
}
/* ── 6. 80/20 ── */
function tejido(sec) {
  const foro = $('.tejido-foro', sec), n1 = $('[data-n="80"]', sec), n2 = $('[data-n="20"]', sec);
  escena({ el: sec, pinta(gg, dt, c) { const f = foro.getBoundingClientRect(), p = calmado.matches ? 1 : acota(-c.top / (c.height - innerHeight)); const q = suave(.05, .8, p); g.hilos({ x: f.left + f.width / 2, y: f.top + f.height / 2, lado: Math.min(f.width, f.height) * .84, p: q, alfa: suave(innerHeight * .9, innerHeight * .4, c.top) * suave(0, innerHeight * .6, c.bottom), tonoA: [.13, .12, .13], tonoB: [.76, .44, .17] }); const v = Math.round(80 * suave(.1, .7, p)), w = Math.round(20 * suave(.1, .7, p)); if (n1._v !== v) { n1.textContent = n1._v = v; n2.textContent = w; } } });
}
/* ── 9. Pie ── */
function pie(sec) {
  const foro = $('.pie-bandera', sec); let tex = null; const jala = { x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, a: null };
  const pinta = () => { const c = h('canvas', { width: 2048, height: 410 }), x = c.getContext('2d'); x.translate(190, 90); x.scale(1668 / WORDMARK.w, 1668 / WORDMARK.w); x.translate(-8, 699); x.fill(new Path2D(WORDMARK.d)); tex = texturaDe(c, tex); }; if (hay3d()) pinta();
  foro.style.touchAction = 'pan-y'; foro.addEventListener('pointerdown', e => { jala.a = [e.clientX, e.clientY]; jala.x = e.clientX; jala.y = e.clientY; foro.setPointerCapture(e.pointerId); }); foro.addEventListener('pointermove', e => { if (jala.a) { jala.dx = acota(e.clientX - jala.a[0], -180, 180); jala.dy = acota(e.clientY - jala.a[1], -140, 140); } }); const suelta = () => { if (jala.a) { jala.a = null; rafaga(.9, jala.dx < 0 ? -1 : 1); } }; foro.addEventListener('pointerup', suelta); foro.addEventListener('pointercancel', suelta);
  escena({ el: foro, alVolver() { tex = null; pinta(); }, pinta(gg, dt, c) { if (!jala.a) { jala.vx += (-jala.dx * 90 - jala.vx * 7) * dt; jala.dx += jala.vx * dt; jala.vy += (-jala.dy * 90 - jala.vy * 7) * dt; jala.dy += jala.vy * dt; } const w = c.width * .94, hh = Math.min(c.height * .8, w * .30), x = c.left + c.width / 2 + w * .015, y = c.top + c.height / 2; g.linea([x - w / 2, y - hh * .72, x - w / 2, y + hh * .66], 2.2, [.93, .80, .64]); if (tex) g.tela({ modo: 1, x, y, w, h: hh, tono: [.90, .60, .33], tinta: [.08, .06, .05], tex, jala: [jala.x, jala.y, jala.dx, jala.dy], luz: .92, fuerza: viento.fuerza * .8 + .12 }); } });
}
/* ── 0. Intro ── */
async function intro() {
  const raiz = document.documentElement, el = $('.intro'); if (!raiz.classList.contains('con-intro')) { el?.remove(); return; } let quita = null, p = -1, hecho = false; const acaba = () => { if (hecho) return; hecho = true; quita?.(); ponCapa(null); raiz.classList.remove('con-intro'); el.remove(); };
  $('.saltar', el).addEventListener('click', acaba); addEventListener('keydown', e => e.key === 'Escape' && acaba(), { once: true }); setTimeout(acaba, 5000); if (calmado.matches || !hay3d()) { el.classList.add('se-va'); setTimeout(acaba, 500); return; }
  let t = 0; quita = escena({ el: null, capa: 'intro', pinta(gg, dt) { t += dt; if (t > 1.05 && p < 0) { p = 0; rafaga(1.6, 1); el.classList.add('vuela'); } if (p >= 0) p += dt * 1.02; pintaPortada?.(gg, dt); const { W, H } = vista(); g.tela({ modo: 0, x: W / 2, y: H / 2, w: W, h: H, p: Math.max(0, p), tono: [.90, .81, .71], alfa: 1 }); if (p > 1) acaba(); } }); ponCapa('intro'); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('tela')));
}
/* ── Arranque ── */
arranca(); prende(); if (hay3d()) { midehoras(); luz(); cadaCuadro(luz); hilo(); } else { midehoras(); luz(); addEventListener('scroll', luz, { passive: true }); }
const monta = (s, fn) => { const e = $(s); if (e) try { fn(e); } catch (x) { console.error('ALVENTO', s, x); } };
if (hay3d()) { monta('#portada', portada); monta('#detalle', macro); monta('#tela', tejido); } else $$('[data-n]').forEach(e => { e.textContent = e.dataset.n; });
intro(); monta('#soplale', montaSoplo); monta('#manifiesto', manifiesto); monta('#drop', montaDrop); monta('#fit', s => montaFit(s, deRuta(document.body.dataset.fit))); monta('#racha', montaRacha); monta('#nombre', montaNombre); monta('footer', pie); if (document.body.dataset.prenda) montaFicha(); pintaCorazones();
const iot = new IntersectionObserver(es => es.forEach(e => { const t = titulares.find(x => x.el === e.target); if (t) { t.seVe = e.isIntersecting; if (t.seVe) t.el.style.fontVariationSettings = `"wdth" ${anchoAntes || 100}`; } })); titulares = $$('.rafaga').map(el => (iot.observe(el), { el, seVe: false })); if (!calmado.matches) cadaCuadro(estira);
document.addEventListener('click', e => { const b = e.target.closest('[data-abre]'); if (!b) return; const q = b.dataset.abre; if (q === 'bolsa') abreBolsa(); if (q === 'lista') abreLista(); if (q === 'guia') guia(); if (q === 'avisame') avisame(); if (q === 'menu') { const p = pantalla({ titulo: 'Menú', clase: 'lado', contenido: h('nav.menu', {}, $$('.barra-ligas a').map(a => { const c = a.cloneNode(true); c.className = ''; c.addEventListener('click', ev => { const u = new URL(c.href); if (u.pathname === location.pathname && u.hash) { ev.preventDefault(); p.cerrar(); setTimeout(() => { $(u.hash)?.scrollIntoView(); }, 60); } }); return c; })) }); } });
// La navegación subraya con el hilo la sección donde estás.
const ligas = $$('.barra-ligas a'); const ion = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) ligas.forEach(a => a.toggleAttribute('data-aqui', new URL(a.href).hash === `#${e.target.id}`)); }), { rootMargin: '-45% 0px -50% 0px' }); $$('main > section[id]').forEach(s => ion.observe(s));
const oscuras = new Set(), ioc = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? oscuras.add(e.target) : oscuras.delete(e.target); $('.barra').classList.toggle('claro', oscuras.size > 0); }, { rootMargin: '-30px 0px -96% 0px' }); $$('#detalle, .pie-bandera, .pie-abajo').forEach(e => ioc.observe(e));
const fotos = new Set(), iof = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? fotos.add(e.target) : fotos.delete(e.target); $('.barra').classList.toggle('sin-velo', fotos.size > 0); }, { rootMargin: '-20px 0px -96% 0px' }); $$('#detalle, #campana, footer').forEach(e => iof.observe(e));
alCambiarDatos(() => { for (const a of $$('[data-whats]')) a.href = whats(a.dataset.whats); const p = $('#correo-promo'); if (p) { const b = ajustes.bienvenida; p.textContent = b ? `${b.tipo === 'porcentaje' ? `${b.valor} %` : 'Un descuento'} en tu primera compra al dejar tu correo.` : 'Deja tu correo y entérate antes que nadie del siguiente drop.'; } for (const [k, e] of [['envios', $('#txt-envios')], ['cambios', $('#txt-cambios')]]) if (e && ajustes[k]) e.textContent = ajustes[k]; document.documentElement.classList.toggle('frio', frio.va && ajustes.temporada); });
const correo = $('#correo'); correo?.addEventListener('submit', e => { e.preventDefault(); const i = $('input', correo), m = $('.falla', correo); ocupa($('button', correo), async () => { m.textContent = ''; try { const r = await rpc('registrar_correo', { p_correo: i.value }); if (r?.codigo) guarda.pon('codigo', r.codigo); correo.replaceChildren(h('p.gracias', { role: 'status' }, r?.codigo ? ['Tu código es ', h('strong', {}, r.codigo), ', ya está puesto en tu bolsa.'] : 'Listo, te escribiremos cuando salga el siguiente drop.')); rafaga(.8); } catch (x) { m.textContent = explica(x); } }); });
(async () => { const quien = await llegada(); const abrio = await abreEnlace(); if (quien && !abrio) aviso(`${quien} te pasó la racha.`); if (frio.navidad && ajustes.temporada && !abrio && !guarda.lee('nav25', false)) { guarda.pon('nav25', true); setTimeout(() => aviso('Feliz Navidad. Hoy el viento viene frío, abrígate.'), 2600); } })();

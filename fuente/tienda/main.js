// La portada, la película que se mueve con el scroll y lo que une a la página.
import { $, $$, h, guarda } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { video, serie, lector, anima, vigila, calma, acota, calmado, lento } from './peli.js';
import { alCambiarDatos, ajustes, whats } from './datos.js';
import { abreBolsa } from './bolsa.js';
import { montaFit, abreLista, abreEnlace, deRuta, pintaCorazones } from './fit.js';
import { montaDrop, montaFicha, guia, avisame } from './ficha.js';
import { montaSoplo } from './soplo.js';
import { montaNombre } from './nombre.js';
import { montaEnlace, llegada } from './enlace.js';
import { intro } from './intro.js';
import { aviso, ocupa, pantalla } from './ui.js';
const raiz = document.documentElement, RAIZ = raiz.dataset.raiz, ancha = matchMedia('(min-width: 861px)');

/* ── Portada: alguien camina sin cuerpo ── */
function portada(sec) {
  const foro = $('.portada-foro', sec), botones = $$('[data-tono]', sec); let viva = null, seVe = false, tono = 'negro'; const viejas = [];
  const anda = async p => { if (await p.toca()) return; addEventListener('pointerdown', () => { if (seVe) p.toca(); }, { once: true }); };
  function pon(t) {
    const [r, w, alto] = ancha.matches ? ['g', 864, 1152] : ['m', 720, 960], vieja = viva; if (vieja) viejas.push(vieja);
    const p = video(foro, { src: `${RAIZ}peli/camina-${t}-${r}.mp4`, w, h: alto, alPrimero: () => { if (p !== viva) return; p.lienzo.style.opacity = 1; const van = viejas.splice(0); if (van.length) setTimeout(() => { for (const x of van) x.quita(); foro.classList.add('con-peli'); }, 420); } });
    if (!p) { viejas.length = 0; return; } p.lienzo.style.opacity = vieja ? 0 : 1;
    // Al cambiar de color conserva el paso: la misma zancada, otra tela.
    if (vieja) p.v.addEventListener('loadedmetadata', () => { p.v.currentTime = vieja.v.currentTime; }, { once: true });
    viva = p; if (seVe) anda(p);
  }
  if (!calmado.matches) {
    vigila(foro, { entra: () => { seVe = true; if (viva) anda(viva); }, sale: () => { seVe = false; viva?.para(); } });
    // Primero la foto, luego la intro y al último la caminata: así nadie compite por la red.
    if (!lento()) { const img = $('img', foro), pide = () => { if (!viva) pon(tono); }, ya = () => { if (raiz.classList.contains('con-intro')) { addEventListener('alv:manta', pide, { once: true }); setTimeout(pide, 3500); } else pide(); }; if (img.complete) ya(); else img.addEventListener('load', ya, { once: true }); }
  }
  for (const b of botones) b.addEventListener('click', () => {
    if (b.dataset.tono === tono) return; tono = b.dataset.tono; for (const x of botones) x.setAttribute('aria-pressed', x === b);
    if (calmado.matches || lento()) $('img', foro).src = `${RAIZ}peli/camina-${tono}.webp`; else pon(tono);
  });
}

/* ── Así se arma: el dedo mueve la película ── */
function cosido(sec) {
  const foro = $('.cosido-foro', sec), fijo = $('.cosido-fijo', sec), pasos = $$('.cosido-pasos li', sec);
  if (calmado.matches) { sec.classList.add('en-fotos'); return; }
  const chica = matchMedia('(max-width:860px),(max-aspect-ratio:1/1)').matches, s = serie(`peli/cosido-${chica ? 'm' : 'g'}.bin`), l = lector(s, { guarda: chica ? 18 : 14 }); let a = 0, fuera = null, arriba = 0, largo = 1, cual = -1;
  l.alPintar(() => { if (!l.lienzo.isConnected) { foro.append(l.lienzo); foro.classList.add('con-peli'); } });
  const mide = () => { arriba = sec.getBoundingClientRect().top + scrollY; largo = Math.max(1, sec.offsetHeight - fijo.offsetHeight); };
  const paso = dt => {
    const n = s.n || 128, meta = acota((scrollY - arriba) / largo) * (n - 1); a += (meta - a) * (1 - Math.exp(-dt * 11)); if (Math.abs(meta - a) < .03) a = meta; l.ve(a);
    const q = a / (n - 1), i = q < .30 ? 0 : q < .60 ? 1 : 2; if (i !== cual) { cual = i; pasos.forEach((p, j) => p.classList.toggle('aqui', j === i)); }
  };
  vigila(sec, { cerca: () => { mide(); calma(() => s.baja()); }, entra: () => { mide(); s.baja(); fuera ||= anima(paso); }, sale: () => { fuera?.(); fuera = null; l.suelta(); }, margen: '140% 0px' });
  addEventListener('resize', mide); new ResizeObserver(mide).observe(document.body); paso(0);
}

/* ── La barra se quita al bajar y vuelve al subir ── */
function barra() {
  const b = $('.barra'); let y0 = scrollY, junta = 0;
  const ve = () => {
    const y = Math.max(0, scrollY), d = y - y0; y0 = y; junta = Math.sign(d) === Math.sign(junta) ? junta + d : d; b.classList.toggle('arriba', y < 24);
    if (y < 80 || junta < -14) b.classList.remove('oculta'); else if (junta > 30) b.classList.add('oculta');
  };
  const sal = () => { b.classList.remove('oculta'); junta = 0; }; addEventListener('scroll', ve, { passive: true }); ve(); b.addEventListener('focusin', sal); addEventListener('alv:bolsa', sal);
  const oscuras = new Set(), io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) oscuras.add(e.target); else oscuras.delete(e.target); b.classList.toggle('claro', oscuras.size > 0); }, { rootMargin: '-36px 0px -95% 0px' });
  $$('.noche').forEach(e => io.observe(e));
  const ligas = $$('.barra-ligas a'), aqui = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) ligas.forEach(a => a.toggleAttribute('data-aqui', new URL(a.href).hash === `#${e.target.id}`)); }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach(s => aqui.observe(s));
}

/* ── La prenda que tocas es la misma que abre su página ── */
addEventListener('pageswap', e => {
  const u = e.activation?.entry?.url; if (!e.viewTransition || !u) return;
  const f = $$('a.foro').find(a => new URL(a.href).pathname === new URL(u).pathname); if (f) f.style.viewTransitionName = 'prenda';
});
addEventListener('pageshow', () => $$('a.foro').forEach(f => { f.style.viewTransitionName = ''; }));

const monta = (s, fn) => { const e = $(s); if (e) try { fn(e); } catch (x) { console.error('Alvento', s, x); } };
barra(); intro();
monta('#portada', portada); monta('#drop', montaDrop); monta('#cosido', cosido); monta('#fit', s => montaFit(s, deRuta(document.body.dataset.fit)));
monta('#soplale', montaSoplo); monta('#nombre', montaNombre); monta('#enlace', montaEnlace); if (document.body.dataset.prenda) montaFicha(); pintaCorazones();

function menu() {
  const ligas = $$('.barra-ligas a').map(a => {
    const c = a.cloneNode(true); c.removeAttribute('data-aqui');
    c.addEventListener('click', ev => { const u = new URL(c.href); if (u.pathname === location.pathname && u.hash) { ev.preventDefault(); p.cerrar(); setTimeout(() => { $(u.hash)?.scrollIntoView(); }, 60); } }); return c;
  });
  const p = pantalla({ titulo: 'Menú', clase: 'lado', contenido: h('nav.menu', {}, ligas) });
}
const ABRE = { bolsa: abreBolsa, lista: () => abreLista(), guia: () => guia(), avisame: () => avisame(), menu };
document.addEventListener('click', e => { ABRE[e.target.closest('[data-abre]')?.dataset.abre]?.(); });

alCambiarDatos(() => {
  for (const a of $$('[data-whats]')) a.href = whats(a.dataset.whats);
  const p = $('#correo-promo'), b = ajustes.bienvenida;
  if (p) p.textContent = b ? `Deja tu correo y recibirás un código ${b.tipo === 'porcentaje' ? `de ${b.valor} %` : 'de descuento'} para tu primera compra.` : 'Deja tu correo y te escribiremos cuando salga.';
  for (const [k, e] of [['envios', $('#txt-envios')], ['cambios', $('#txt-cambios')]]) if (e && ajustes[k]) e.textContent = ajustes[k];
});
const correo = $('#correo');
correo?.addEventListener('submit', e => {
  e.preventDefault(); const i = $('input', correo), m = $('.falla', correo);
  ocupa($('button', correo), async () => {
    m.textContent = '';
    try {
      const r = await rpc('registrar_correo', { p_correo: i.value }); if (r?.codigo) guarda.pon('codigo', r.codigo);
      correo.replaceChildren(h('p.gracias', { role: 'status' }, r?.codigo ? ['Tu código es ', h('strong', {}, r.codigo), ', ya quedó puesto en tu bolsa.'] : 'Listo, te escribiremos cuando salga el siguiente drop.'));
    } catch (x) { m.textContent = explica(x); }
  });
});
(async () => { const quien = await llegada(), abrio = await abreEnlace(); if (quien && !abrio) aviso(`Llegaste por el enlace de ${quien}.`); })();

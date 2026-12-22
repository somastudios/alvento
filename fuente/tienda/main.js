// La portada, la película que se mueve con el scroll y lo que une a la página.
import { $, $$, h, guarda } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { serie, lector, anima, vigila, calma, acota, calmado, pulso, anota } from './peli.js';
import { aguanta, cinta, cintaVideo, pintor, puedeCinta, rolloDe } from './cinta.js';
import { alCambiarDatos, ajustes, whats } from './datos.js';
import { abreBolsa } from './bolsa.js';
import { montaFit, abreLista, abreEnlace, deRuta, pintaCorazones } from './fit.js';
import { montaDrop, montaFicha, guia, avisame } from './ficha.js';
import { montaSoplo } from './soplo.js';
import { montaEnlace, llegada } from './enlace.js';
import { intro } from './intro.js';
import { aviso, ocupa, pantalla } from './ui.js';
const raiz = document.documentElement, RAIZ = raiz.dataset.raiz, ancha = matchMedia('(min-width: 861px)');

/* ── Portada: alguien camina sin cuerpo ── */
function portada(sec) {
  const foro = $('.portada-foro', sec), botones = $$('[data-tono]', sec), FPS = 30, CHICA = { r: 'm', w: 720, h: 960 }; let talla = ancha.matches ? { r: 'g', w: 864, h: 1152 } : CHICA, modo = puedeCinta ? cinta : cintaVideo;
  const url = t => `${RAIZ}peli/camina-${t}-${talla.r}.mp4`, abre = t => Object.assign(modo(url(t)), { tono: t });
  let p = null, viva = null, nueva = null, mezcla = 0, pos = 0, seVe = false, fuera = null, tono = 'negro', visto = false, formada = false, seco = 0;
  const marca = () => { for (const b of botones) { const e = b.dataset.tono === tono; b.setAttribute('aria-pressed', e); b.toggleAttribute('data-viene', e && Boolean(viva) && tono !== viva.tono && !mezcla); } };
  // Los dos colores son la misma caminata con otra tela: van en el mismo cuadro y solo cambia el color.
  function entra() { if (nueva || !viva || tono === viva.tono) return; nueva = abre(tono); formada = false; if (nueva.esVideo) { nueva.v.currentTime = viva.v.currentTime; nueva.anda().catch(() => {}); } marca(); }
  // Si el teléfono no puede con esta película: primero la chica, luego un <video> normal, y al último se queda la foto.
  function baja(porque) {
    anota(`portada ${talla.r}`, porque); fuera?.(); fuera = null; viva?.quita(); nueva?.quita(); p?.quita(); p = viva = nueva = null; mezcla = seco = 0; visto = false; foro.classList.remove('con-peli');
    if (talla !== CHICA) talla = CHICA; else if (modo === cinta) modo = cintaVideo; else return; pide();
  }
  function paso(dt) {
    if (viva.error) { baja(viva.error); return; }
    let f, g; if (viva.esVideo) { f = viva.toma(); g = nueva?.toma(); }
    else {
      pos += dt * FPS; const k = Math.floor(pos); viva.prepara(k); f = viva.toma(k); if (nueva && !formada) formada = nueva.espera(k + 7); if (nueva && formada) { nueva.prepara(k); g = nueva.toma(k); }
      const va = mezcla ? Math.min(viva.ultimo, nueva.ultimo) : viva.ultimo; if (va < k) pos = Math.min(pos, Math.max(0, va + 1)); // el reloj espera a los cuadros
    }
    if (f) { p.sube(0, f); f.close?.(); } if (g) { p.sube(1, g); g.close?.(); }
    if (!visto && !f) { if ((!viva.rollo || viva.rollo.completo) && (seco += dt) > 3) baja('sin cuadros'); return; }
    if (nueva && !mezcla && p.listas[1] && (nueva.esVideo || nueva.ultimo >= viva.ultimo)) { mezcla = .0001; marca(); }
    if (mezcla) { mezcla = Math.min(1, mezcla + dt / .95); if (mezcla === 1) { p.cambia(); viva.suelta(); viva = nueva; nueva = null; mezcla = 0; p.listas[1] = false; marca(); entra(); } } else if (!f) return;
    p.pinta(mezcla * mezcla * (3 - 2 * mezcla)); pulso('portada'); if (!visto) { visto = true; foro.append(p.lienzo); foro.classList.add('con-peli'); }
  }
  const anda = async () => { if (!seVe || !viva || fuera) return; if (viva.esVideo) { try { await viva.anda(); } catch { addEventListener('pointerdown', anda, { once: true }); return; } } else { pos = viva.salta(Math.floor(pos)); formada = false; } fuera ||= anima(paso); }, para = () => { fuera?.(); fuera = null; viva?.suelta(); nueva?.suelta(); };
  async function pide() {
    if (viva || calmado.matches) return; if (talla !== CHICA && !await aguanta(talla.w, talla.h * 2)) talla = CHICA; if (viva) return; p = pintor(foro, talla.w, talla.h); if (!p) { anota('portada', 'sin WebGL'); return; } viva = abre(tono); anda();
    setTimeout(() => { if (!navigator.connection?.saveData && viva?.tono === 'negro' && modo === cinta) rolloDe(url('gris')); }, 5000);
  }
  if (!calmado.matches) {
    vigila(foro, { entra: () => { seVe = true; anda(); }, sale: () => { seVe = false; para(); } });
    // Primero la foto, luego la intro y al último la caminata: así nadie compite por la red.
    const img = $('img', foro), ya = () => { if (raiz.classList.contains('con-intro')) { addEventListener('alv:manta', () => { if (modo === cinta) rolloDe(url(tono)); }, { once: true }); addEventListener('alv:abre', pide, { once: true }); setTimeout(pide, 12000); } else pide(); }; if (img.complete) ya(); else img.addEventListener('load', ya, { once: true });
  }
  for (const b of botones) b.addEventListener('click', () => { if (b.dataset.tono === tono) return; tono = b.dataset.tono; if (!visto) { $('img', foro).src = `${RAIZ}peli/camina-${tono}.webp`; if (viva) { viva.quita(); viva = abre(tono); } } marca(); if (visto) entra(); });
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
if (/[?&]diagnostico/.test(location.search)) import(new URL(`${RAIZ}js/diagnostico.js`, document.baseURI).href).catch(() => {});
barra(); intro();
// Quien pidió menos movimiento en su teléfono ve la página quieta, pero puede encenderla.
{ const b = $('[data-mueve]'); if (b && calmado.pide) { const va = !calmado.matches; b.textContent = va ? 'Quitar animaciones' : 'Ver con animaciones'; b.hidden = false; b.addEventListener('click', () => { guarda.pon('mueve', va ? null : 1); location.reload(); }); } }
monta('#portada', portada); monta('#drop', montaDrop); monta('#cosido', cosido); monta('#fit', s => montaFit(s, deRuta(document.body.dataset.fit)));
monta('#soplale', montaSoplo); monta('#enlace', montaEnlace); if (document.body.dataset.prenda) montaFicha(); pintaCorazones();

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

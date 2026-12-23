// Tu enlace: cuenta los pedidos que llegan con él. En la base se llama racha.
import { $, h, guarda, nombreLimpio, uuid, pesos, tel10 } from '../comun/dom.js';
import { rpc, explica } from '../comun/base.js';
import { ajustes, alCambiarDatos } from './datos.js';
import { comparte, copia, aviso, ocupa, lamina, letrero } from './ui.js';
export const visita = () => { let v = guarda.lee('visita', null); if (!/^[0-9a-f-]{36}$/.test(v || '')) guarda.pon('visita', v = uuid()); return v; };
const sitio = () => new URL(document.documentElement.dataset.raiz, location.href).href;
let yo = null;
export async function llegada() {
  const q = new URLSearchParams(location.search), c = q.get('r'), llave = new URLSearchParams(location.hash.slice(1)).get('racha');
  // Acceso que da el equipo a quien perdió su teléfono: viaja después del #, no llega a ningún servidor.
  if (/^[a-z2-9]{7}\.[A-Za-z2-9]{32}$/.test(llave || '')) { const [codigo, k] = llave.split('.'); guarda.pon('racha', { codigo, llave: k }); history.replaceState(null, '', location.pathname + '#enlace'); }
  if (!/^[a-z2-9]{7}$/i.test(c || '')) return null;
  try { return nombreLimpio(await rpc('racha_llegada', { p_codigo: c, p_visita: visita() })) || null; } catch { return null; }
}
export function montaEnlace(sec) {
  const zona = $('.enlace-panel', sec), enlace = () => `${sitio()}?r=${yo.codigo}`;
  function forma() {
    const n = h('input', { autocomplete: 'given-name', maxLength: 40, required: true, id: 'r-nombre' }), t = h('input', { type: 'tel', inputMode: 'tel', autocomplete: 'tel-national', maxLength: 18, required: true, placeholder: '10 dígitos', id: 'r-tel' }), mal = h('p.falla', { role: 'alert' }), b = h('button.boton.lleno', { type: 'submit' }, 'Crear mi enlace');
    const manda = async () => {
      mal.textContent = ''; if (!nombreLimpio(n.value)) { mal.textContent = 'Escribe tu nombre, aparecerá en tu enlace.'; n.focus(); return; } if (!tel10(t.value)) { mal.textContent = explica({ clave: 'telefono_invalido' }); t.focus(); return; }
      try { const r = await rpc('racha_alta', { p_nombre: nombreLimpio(n.value), p_telefono: t.value }); guarda.pon('racha', { codigo: r.codigo, llave: r.llave }); yo = r; pinta(); } catch (x) { mal.textContent = explica(x); }
    };
    return h('form.enlace-forma', { novalidate: true, onsubmit: e => { e.preventDefault(); ocupa(b, manda); } }, h('label', {}, 'Tu nombre', n), h('label', {}, 'Tu WhatsApp', t), b, mal, h('p.nota', {}, 'Tu nombre aparece en el enlace, tu número solo lo ve el equipo de Alvento.'));
  }
  function pinta() {
    if (!yo) { zona.replaceChildren(forma()); return; } const c = yo.cintas;
    zona.replaceChildren(h('div.enlace-mio', {}, h('p.enlace-cifra', {}, h('strong', {}, String(c)), h('span', {}, c === 1 ? 'pedido con tu enlace' : 'pedidos con tu enlace')), !c && h('p', {}, 'Todavía no llega ninguno, el primero aparecerá aquí.'),
      yo.en_camino > 0 && h('p.nota', {}, yo.en_camino === 1 ? 'Un pedido espera confirmación.' : `${yo.en_camino} pedidos esperan confirmación.`), yo.saldo > 0 && h('p.nota', {}, `Tienes ${pesos(yo.saldo)} a favor, úsalos en tu siguiente pedido por WhatsApp.`),
      h('div.botones', {}, h('button.boton.lleno', { type: 'button', onclick: () => comparte({ texto: 'Mira el drop de Alvento.', url: enlace() }) }, 'Compartir enlace'), h('button.boton', { type: 'button', onclick: async () => aviso(await copia(enlace()) ? 'Enlace copiado.' : 'No se pudo copiar el enlace.') }, 'Copiar'), h('button.boton', { type: 'button', onclick: e => ocupa(e.currentTarget, imagen) }, 'Imagen para historias'))));
  }
  async function imagen() {
    const archivo = await lamina(async x => {
      const foto = new Image(); foto.src = `${document.documentElement.dataset.raiz}peli/camina-negro.webp`; await foto.decode(); const a = 1130, w = a * foto.naturalWidth / foto.naturalHeight; x.drawImage(foto, 540 - w / 2, 440, w, a);
      letrero(x, 'Drop 001', 260, 150, 760); letrero(x, `De parte de ${yo.nombre}`, 345, 54, 500); letrero(x, enlace().replace(/^https?:\/\//, ''), 1880, 34, 500);
    }, 'mi-enlace-alvento.png'); await comparte({ texto: enlace(), archivo });
  }
  const premio = $('[data-premio]', sec); alCambiarDatos(() => { sec.hidden = !(ajustes.racha.premio > 0 || guarda.lee('racha', null)); premio.hidden = !(ajustes.racha.premio > 0); if (!premio.hidden) premio.textContent = `Cada pedido te deja ${pesos(ajustes.racha.premio)} a favor. ${ajustes.racha.nota}`.trim(); });
  pinta(); const mia = guarda.lee('racha', null); if (mia) rpc('racha_ver', { p_codigo: mia.codigo, p_llave: mia.llave }).then(r => { if (r) { yo = r; pinta(); } }).catch(() => {});
}

// La llave es la publicable: está hecha para vivir en el navegador. Lo que cuida
// los datos son los permisos de sql/01-tablas.sql, no esconderla.
export const BASE = 'https://axnbksnszhewejjkkmeo.supabase.co', LLAVE = 'sb_publishable_WxW1D5FaHL1IAiCZQYSUNQ_1YVOfGrf';
export class ErrorBase extends Error { constructor(clave, extra, estado) { super(clave); this.clave = clave; this.extra = extra; this.estado = estado; } }
export async function pideBase(ruta, { metodo = 'POST', cuerpo, token, cabeceras = {}, espera = 9000 } = {}) {
  const corta = new AbortController(), reloj = setTimeout(() => corta.abort(), espera); let r;
  try { r = await fetch(BASE + ruta, { method: metodo, signal: corta.signal, headers: { apikey: LLAVE, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}), ...cabeceras }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }); }
  catch { throw new ErrorBase('sin_red'); } finally { clearTimeout(reloj); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* no era JSON */ }
  if (!r.ok) throw new ErrorBase(j?.error_code || j?.message || j?.msg || 'error', j?.details, r.status);
  return j;
}
export const rpc = (fn, args = {}, o = {}) => pideBase(`/rest/v1/rpc/${fn}`, { cuerpo: args, ...o });
const AVISOS = {
  sin_red: 'No hay conexión, revisa tu internet e inténtalo de nuevo.', carrito_vacio: 'Tu bolsa está vacía.', carrito_invalido: 'Algo de tu bolsa ya no cuadra, vuelve a agregar tus prendas.', prenda_no_disponible: 'Una prenda de tu bolsa ya no está publicada.',
  drop_cerrado: 'El drop no está abierto, por ahora no se puede pedir.', falta_nombre: 'Escribe tu nombre para el pedido.', telefono_invalido: 'Escribe tu WhatsApp a 10 dígitos.', correo_invalido: 'Ese correo no parece completo, revísalo.',
  demasiados_pedidos: 'Ya hiciste varios pedidos en la última hora, mejor escríbenos por WhatsApp.', codigo_no_existe: 'Ese código no existe o no está activo.', codigo_vencido: 'Ese código ya venció.', codigo_agotado: 'Ese código ya se usó por completo.', codigo_usado: 'Ya usaste ese código con este WhatsApp.',
  codigo_minimo: 'Tu bolsa no llega al mínimo de ese código.', codigo_no_aplica: 'Ese código no aplica en estas prendas.', racha_existe: 'Ese WhatsApp ya tiene un enlace. Si cambiaste de teléfono, escríbenos y te lo regresamos.'
};
export const explica = e => e.clave === 'sin_existencia' && e.extra ? `No alcanza lo que queda de ${e.extra}.` : AVISOS[e.clave] || 'No se pudo completar, inténtalo de nuevo en un momento.';

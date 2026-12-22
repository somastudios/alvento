// Sesión y datos del equipo. Todo pasa por los permisos de la base: aquí no hay llaves privadas.
import { pideBase, explica as explicaTienda } from '../comun/base.js';
import { guarda } from '../comun/dom.js';
let s = guarda.lee('sesion', null), renovando = null, alSalir = () => {};
export const muestra = new URLSearchParams(location.search).has('muestra');
let falso = null; export const cargaMuestra = async () => { falso = (await import('./muestra.js')).crea(); };
export const alPerderSesion = f => { alSalir = f; };
const pon = r => { s = r?.access_token ? { t: r.access_token, r: r.refresh_token, vence: Date.now() + (r.expires_in - 60) * 1000, correo: r.user?.email || s?.correo || '' } : null; guarda.pon('sesion', s); return Boolean(s); };
export const haySesion = () => Boolean(s) || muestra, correo = () => s?.correo || '';
const auth = (ruta, cuerpo, o = {}) => pideBase(`/auth/v1/${ruta}`, { cuerpo, ...o });
const aqui = () => encodeURIComponent(location.origin + location.pathname);
export const entra = (email, password) => auth('token?grant_type=password', { email, password }).then(pon);
export const crea = (email, password) => auth(`signup?redirect_to=${aqui()}`, { email, password }).then(pon);
export const olvide = email => auth(`recover?redirect_to=${aqui()}`, { email });
export const nuevaClave = async password => pideBase('/auth/v1/user', { metodo: 'PUT', cuerpo: { password }, token: await token() });
export function sal() { if (s) auth('logout', {}, { token: s.t }).catch(() => {}); pon(null); }
// Los enlaces del correo regresan con la sesión después del #.
export function deCorreo() { const q = new URLSearchParams(location.hash.slice(1)); if (!q.get('access_token')) return null; const tipo = q.get('type'); pon({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600 }); history.replaceState(null, '', location.pathname); return tipo; }
async function token(forza) {
  // Otra pestaña pudo haberla renovado ya.
  const g = guarda.lee('sesion', null); if (g && g.vence > (s?.vence || 0)) s = g; if (!s) { alSalir(); throw Object.assign(new Error('sin_sesion'), { clave: 'sin_sesion' }); }
  if (!forza && s.vence > Date.now()) return s.t;
  renovando ||= auth('token?grant_type=refresh_token', { refresh_token: s.r }).then(pon).catch(e => { if (e.clave !== 'sin_red' && !(e.estado >= 500)) { pon(null); alSalir(); } throw e; }).finally(() => { renovando = null; });
  await renovando; return s.t;
}
async function pide(ruta, o) { try { return await pideBase(`/rest/v1/${ruta}`, { ...o, token: await token(), espera: 15000 }); } catch (e) { if (e.estado !== 401) throw e; return pideBase(`/rest/v1/${ruta}`, { ...o, token: await token(true), espera: 15000 }); } }
export const lee = (tabla, { sel = '*', ord, lim = 500, ...eq } = {}) => falso ? falso.lee(tabla, { ord, lim, eq }) : pide(`${tabla}?select=${encodeURIComponent(sel)}${ord ? `&order=${ord}` : ''}&limit=${lim}${Object.entries(eq).map(([k, v]) => `&${k}=${v === null ? 'is.null' : `eq.${encodeURIComponent(v)}`}`).join('')}`, { metodo: 'GET' });
const uno = r => { if (!r?.length) throw Object.assign(new Error('sin_permiso'), { clave: 'sin_permiso' }); return r[0]; };
const REGRESA = { Prefer: 'return=representation' };
export const agrega = (tabla, fila) => falso ? falso.agrega(tabla, fila) : pide(tabla, { cuerpo: fila, cabeceras: REGRESA }).then(uno);
export const pone = (tabla, fila) => falso ? falso.agrega(tabla, fila) : pide(tabla, { cuerpo: fila, cabeceras: { Prefer: 'return=representation,resolution=merge-duplicates' } }).then(uno);
export const cambia = (tabla, llave, valor, parche) => falso ? falso.cambia(tabla, llave, valor, parche) : pide(`${tabla}?${llave}=eq.${encodeURIComponent(valor)}`, { metodo: 'PATCH', cuerpo: parche, cabeceras: REGRESA }).then(uno);
export const quita = (tabla, llave, valor) => falso ? falso.quita(tabla, llave, valor) : pide(`${tabla}?${llave}=eq.${encodeURIComponent(valor)}`, { metodo: 'DELETE', cabeceras: REGRESA }).then(uno);
export const fn = (nombre, args = {}) => falso ? falso.fn(nombre, args) : pide(`rpc/${nombre}`, { cuerpo: args });
const AVISOS = {
  invalid_credentials: 'El correo o la contraseña no coinciden.', email_not_confirmed: 'Falta confirmar tu cuenta desde el correo que te llegó.', user_already_exists: 'Ese correo ya tiene cuenta, entra con tu contraseña.', email_exists: 'Ese correo ya tiene cuenta, entra con tu contraseña.', weak_password: 'La contraseña necesita al menos 8 caracteres.', email_address_invalid: 'Ese correo no es válido, revísalo.', validation_failed: 'Revisa el correo y la contraseña.', email_address_not_authorized: 'No se pudo mandar el correo, esa dirección necesita estar en el equipo de Supabase.', over_email_send_rate_limit: 'Se mandaron muchos correos, espera una hora e inténtalo de nuevo.', signup_disabled: 'Las cuentas nuevas están apagadas en Supabase.',
  same_password: 'Esa ya es tu contraseña, escribe otra.', sin_sesion: 'Tu sesión expiró, tendrás que volver a entrar.', solo_equipo: 'Tu cuenta todavía no es del equipo.', sin_permiso: 'No se guardó, tu cuenta no tiene permiso.', falta_precio: 'Ponle precio a cada prenda antes de confirmar.', sin_existencia: 'No alcanza la existencia de una talla, revisa el inventario.', pedido_no_editable: 'Este pedido ya cambió de estado, recarga la página.', pedido_no_existe: 'Este pedido ya no existe.',
  movimiento_invalido: 'Ese movimiento no es válido, revisa la cantidad.', precio_invalido: 'Ese precio no es válido.', saldo_insuficiente: 'Su saldo no alcanza para ese cargo.', carrito_vacio: 'Agrega al menos una prenda.', prenda_no_disponible: 'Esa prenda ya no existe.'
};
export const explica = e => AVISOS[e.clave] || (/duplicate key/.test(e.message) ? 'Ya existe uno con ese nombre.' : /violates check/.test(e.message) ? 'Un dato no es válido, revisa lo que escribiste.' : /PGRST20[25]|schema cache/.test(e.message) ? 'La base de datos todavía no está instalada.' : explicaTienda(e));

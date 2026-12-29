// Copiar la configuración de un dispositivo a otro con un texto (copiar y pegar, como la lista de
// compras). Funciones puras: el texto lleva una explicación legible y, al final, un código
// «LC1.…» con el hogar, el menú inicial, el reparto, las preferencias y el menú de la semana
// (elecciones y fijados; no las casillas de la lista). Al pegarlo todo se valida campo por campo
// con las mismas reglas que lo guardado en el navegador.

import { MODO_NOMBRE } from './menu.js';
import { validarHogar } from './household.js';
import { validarReparto } from './portions.js';
import { VERSION, validarModo, validarPrefs, validarSemana } from './storage.js';

export const PREFIJO = 'LC1.';

// ── Base64 URL-safe de texto UTF-8 (navegador y Node) ───────────────────
function aBase64Url(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(codigo) {
  const b64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const pct = (r) => [r.desayuno, r.almuerzo, r.cena].map((x) => Math.round(x * 100)).join('/');
const personasTexto = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;

// Datos que viajan (sin casillas de compras ni marcas internas).
export function datosConfig(state) {
  const { config, prefs, semana } = state;
  return {
    v: 1,
    config: { personas: config.personas.map(({ id, nombre, genero, kcal, suplementos }) => ({ id, nombre, genero, kcal, suplementos })), menuInicial: config.menuInicial, reparto: config.reparto },
    prefs: { ocultarComprados: prefs.ocultarComprados, modoSuper: prefs.modoSuper, pesoPorciones: prefs.pesoPorciones },
    semana: { weekId: semana.weekId, menuInicial: semana.menuInicial, menus: semana.menus, dias: semana.dias, fijadas: semana.fijadas, descartadas: semana.descartadas },
  };
}

// Texto para copiar o compartir. etiquetaSemana: «Semana del 28 de dic. al 3 de ene.».
export function textoConfig(state, etiquetaSemana) {
  const { config } = state;
  return [
    'Configuración de Menú y lista de compras',
    `• Hogar: ${personasTexto(config.personas.length)} (${config.personas.map((p, i) => `${p.nombre || `Persona ${i + 1}`} ${p.genero} ${p.kcal.toLocaleString('es-CO')} kcal`).join('; ')})`,
    `• Menú inicial: ${MODO_NOMBRE[config.menuInicial]} · reparto ${pct(config.reparto)} %`,
    `• Menú de la ${etiquetaSemana.charAt(0).toLowerCase()}${etiquetaSemana.slice(1)}`,
    'En el otro dispositivo abre Ajustes → «Pegar configuración» y pega todo este texto.',
    `${PREFIJO}${aBase64Url(JSON.stringify(datosConfig(state)))}`,
  ].join('\n');
}

// Lee un texto pegado. wid: semana vigente del dispositivo que lo recibe.
// Devuelve { ok: true, config, prefs, semana | null, semanaOtra, resumen } o { ok: false, error }.
// semana es null si el texto trae otra semana (semanaOtra = true): entonces solo se aplica el resto.
export function leerTextoConfig(texto, wid) {
  const i = typeof texto === 'string' ? texto.lastIndexOf(PREFIJO) : -1;
  if (i < 0) return { ok: false, error: 'No se encontró el código de configuración (empieza por «LC1.»). Copia y pega el texto completo.' };
  // Las apps de mensajería pueden partir el código en líneas o añadir espacios: se quitan.
  const codigo = (texto.slice(i + PREFIJO.length).replace(/\s+/g, '').match(/^[A-Za-z0-9_-]+/) || [''])[0];
  let d;
  try { d = JSON.parse(deBase64Url(codigo)); } catch { d = null; }
  if (!d || typeof d !== 'object' || d.v !== 1 || !d.config || typeof d.config !== 'object') {
    return { ok: false, error: 'El código está incompleto o dañado. Vuelve a copiarlo entero en el otro dispositivo.' };
  }
  const config = {
    version: VERSION,
    personas: validarHogar(d.config.personas),
    menuInicial: validarModo(d.config.menuInicial),
    reparto: validarReparto(d.config.reparto),
  };
  const prefs = validarPrefs(d.prefs);
  const misma = !!d.semana && d.semana.weekId === wid;
  const semana = misma ? validarSemana({ ...d.semana, version: VERSION }, wid, config.menuInicial) : null;
  const partes = [personasTexto(config.personas.length), `menú inicial ${MODO_NOMBRE[config.menuInicial]}`, `reparto ${pct(config.reparto)} %`];
  if (semana) partes.push('menú de esta semana');
  return { ok: true, config, prefs, semana, semanaOtra: !!d.semana && !misma, resumen: partes.join(' · ') };
}

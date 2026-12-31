// Exportar e importar con texto (copiar y pegar, como la lista de compras). Funciones puras.
// El mensaje es corto: dos líneas de resumen y un código «LC2.….» (JSON comprimido con deflate, en
// base64 URL, terminado en punto para saber si llegó entero) con los datos: el menú de la semana (elecciones y fijados), el hogar, el menú inicial y el
// reparto, y las preferencias; no las casillas de la lista. Al importar se eligen las partes y todo
// se valida campo por campo con las mismas reglas que lo guardado en el navegador. El menú se aplica
// a la semana vigente del dispositivo que lo recibe, venga de la semana que venga.

import { validarExclusiones, EXCLUSION_NOMBRE } from '../data/exclusiones.js';
import { MODO_NOMBRE, validarCenas } from './menu.js';
import { validarHogar } from './household.js';
import { validarReparto } from './portions.js';
import { VERSION, validarModo, validarPrefs, validarSemana, validarPresupuesto } from './storage.js';

export const PREFIJO = 'LC2.';
export const PREFIJO_V1 = 'LC1.'; // códigos sin comprimir de versiones anteriores (se siguen leyendo)
const FIN = '.';
// Partes que se pueden importar, en el orden en que se ofrecen.
export const PARTES = [
  { id: 'menu', nombre: 'Menú de la semana' },
  { id: 'hogar', nombre: 'Hogar' },
  { id: 'ajustes', nombre: 'Menú inicial, reparto de las comidas, alimentos que no se comen y compras divididas' },
  { id: 'prefs', nombre: 'Preferencias' },
];
export const TODAS = Object.freeze({ menu: true, hogar: true, ajustes: true, prefs: true });

// ── Base64 URL-safe de texto UTF-8 (navegador y Node) ───────────────────
function aBase64Url(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function bytesDeBase64Url(codigo) {
  const b64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const deBase64Url = (codigo) => new TextDecoder('utf-8', { fatal: true }).decode(bytesDeBase64Url(codigo));

function base64UrlDeBytes(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const conCompresion = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
async function transformar(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

// Código con los datos: «LC2.<deflate en base64 URL>.»; sin compresión en el navegador, «LC1.<base64 URL>».
export async function codigoExportacion(state) {
  const json = JSON.stringify(datosExportacion(state));
  if (!conCompresion()) return `${PREFIJO_V1}${aBase64Url(json)}`;
  const z = await transformar(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return `${PREFIJO}${base64UrlDeBytes(z)}${FIN}`;
}

const CENAS_TEXTO = { algunas: 'cena salada mar, jue y sáb', salada: 'cena salada todos los días' };
const repartoTexto = (r) => ['desayuno', 'almuerzo', 'cena'].map((c) => `${c} ${Math.round(r[c] * 100)}\u00a0%`).join(', ');
const personasTexto = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
const fijadosTexto = (n) => (n === 0 ? 'sin elementos fijados' : `${n} ${n === 1 ? 'elemento fijado' : 'elementos fijados'}`);
const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// Datos que viajan (sin casillas de compras ni marcas internas).
export function datosExportacion(state) {
  const { config, prefs, semana } = state;
  return {
    v: 1,
    config: {
      personas: config.personas.map(({ id, nombre, genero, kcal, edad, suplementos, anios, peso, estatura, actividad, objetivo, estado, protPorKg, fuera, excluye }) => ({
        id, nombre, genero, kcal, edad, suplementos, anios, peso, estatura, actividad, objetivo, estado, protPorKg, fuera, excluye,
      })),
      menuInicial: config.menuInicial, reparto: config.reparto, exclusiones: config.exclusiones, dosCompras: !!config.dosCompras, presupuesto: config.presupuesto ?? null, cenas: config.cenas ?? 'tazon',
    },
    prefs: { ocultarComprados: prefs.ocultarComprados, modoSuper: prefs.modoSuper, pesoPorciones: prefs.pesoPorciones, listaPorTienda: prefs.listaPorTienda, detalles: prefs.detalles },
    semana: { weekId: semana.weekId, menuInicial: semana.menuInicial, menus: semana.menus, dias: semana.dias, fijadas: semana.fijadas, descartadas: semana.descartadas },
  };
}

// Mensaje para copiar o compartir: dos líneas de resumen, cómo usarlo y el código en su propia línea.
// etiquetaSemana: «Semana del 28 de dic. al 3 de ene.». Devuelve { texto, codigo }.
export async function textoExportacion(state, etiquetaSemana) {
  const { config } = state;
  const codigo = await codigoExportacion(state);
  const texto = [
    'Menú y lista de compras · ajustes para otro dispositivo',
    `Hogar de ${personasTexto(config.personas.length)} · ${MODO_NOMBRE[config.menuInicial]} · menú de la ${minuscula(etiquetaSemana)}`,
    'Para usarlo: abre Ajustes → Importar y pega este mensaje completo.',
    codigo,
  ].join('\n');
  return { texto, codigo };
}

// Lee un texto pegado. wid: semana vigente del dispositivo que lo recibe.
// Devuelve { ok: true, config, prefs, semana | null, semanaOrigen, semanaOtra, resumenes } o { ok: false, error }.
// semana: el menú validado y puesto en la semana `wid` (null si el texto no trae menú).
export async function leerTexto(texto, wid) {
  const t = typeof texto === 'string' ? texto : '';
  const i2 = t.lastIndexOf(PREFIJO);
  const i1 = t.lastIndexOf(PREFIJO_V1);
  if (i2 < 0 && i1 < 0) return { ok: false, error: 'No se encontró el código (empieza por «LC2.»). Pega el mensaje completo o solo el código.' };
  const v2 = i2 > i1;
  // Las apps de mensajería pueden partir el código en líneas o añadir espacios: se quitan.
  const resto = t.slice((v2 ? i2 : i1) + PREFIJO.length).replace(/\s+/g, '');
  const dañado = { ok: false, error: 'El código está incompleto o dañado. Vuelve a copiarlo entero en el otro dispositivo.' };
  let d = null;
  if (v2) {
    const m = resto.match(/^([A-Za-z0-9_-]+)\./);
    if (!m) return dañado; // sin el punto final: se cortó al copiar
    if (!conCompresion()) return { ok: false, error: 'Este navegador no puede leer el código. Actualízalo o usa otro navegador.' };
    try { d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await transformar(bytesDeBase64Url(m[1]), new DecompressionStream('deflate-raw')))); } catch { d = null; }
  } else {
    const codigo = (resto.match(/^[A-Za-z0-9_-]+/) || [''])[0];
    try { d = JSON.parse(deBase64Url(codigo)); } catch { d = null; }
  }
  if (!d || typeof d !== 'object' || d.v !== 1 || !d.config || typeof d.config !== 'object') {
    return { ok: false, error: 'El código está incompleto o dañado. Vuelve a copiarlo entero en el otro dispositivo.' };
  }
  const config = {
    version: VERSION,
    personas: validarHogar(d.config.personas),
    menuInicial: validarModo(d.config.menuInicial),
    reparto: validarReparto(d.config.reparto),
    exclusiones: validarExclusiones(d.config.exclusiones),
    // Los códigos de versiones anteriores no traen «Dividir en dos compras»: entonces no se cambia.
    ...(typeof d.config.dosCompras === 'boolean' ? { dosCompras: d.config.dosCompras } : {}),
    ...('presupuesto' in d.config ? { presupuesto: validarPresupuesto(d.config.presupuesto) } : {}),
    ...('cenas' in d.config ? { cenas: validarCenas(d.config.cenas) } : {}),
  };
  // Solo las preferencias que trae el código: las que falten (códigos anteriores) no se apagan al importar.
  const leidas = validarPrefs(d.prefs);
  const prefs = Object.fromEntries(Object.entries(leidas).filter(([k]) => k !== 'version' && k !== 'bienvenidaVista' && d.prefs && typeof d.prefs === 'object' && Object.hasOwn(d.prefs, k)));
  const conMenu = !!d.semana && typeof d.semana === 'object' && !!d.semana.dias;
  // El menú se valida contra el catálogo de este dispositivo y se pone en su semana vigente.
  const semana = conMenu ? validarSemana({ ...d.semana, weekId: wid, version: VERSION }, wid, validarModo(d.semana.menuInicial)) : null;
  const semanaOrigen = conMenu && typeof d.semana.weekId === 'string' ? d.semana.weekId : null;
  const resumenes = {
    menu: semana ? fijadosTexto(Object.values(semana.fijadas).reduce((s, f) => s + f.length, 0)) : null,
    hogar: `${personasTexto(config.personas.length)}: ${config.personas.map((p, n) => `${p.nombre || `Persona ${n + 1}`} (${p.genero}, ${p.kcal.toLocaleString('es-CO')} kcal)`).join(', ')}`,
    ajustes: `${MODO_NOMBRE[config.menuInicial]} · ${repartoTexto(config.reparto)}${config.exclusiones.length ? ` · ${config.exclusiones.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ')}` : ''}${config.dosCompras ? ' · en dos compras' : ''}${config.cenas && config.cenas !== 'tazon' ? ` · ${CENAS_TEXTO[config.cenas]}` : ''}`,
    prefs: [prefs.pesoPorciones ? `porciones en ${prefs.pesoPorciones}` : null, prefs.detalles !== undefined ? (prefs.detalles ? 'gramos y detalles' : 'vista sencilla') : null,
      prefs.listaPorTienda ? 'lista por tienda' : null, prefs.ocultarComprados ? 'ocultar comprados' : null, prefs.modoSuper ? 'modo supermercado' : null].filter(Boolean).join(' · '),
  };
  return { ok: true, config, prefs, semana, semanaOrigen, semanaOtra: !!semanaOrigen && semanaOrigen !== wid, resumenes };
}

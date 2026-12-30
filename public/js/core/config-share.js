// Exportar e importar con texto (copiar y pegar, como la lista de compras). Funciones puras.
// El texto lleva el resumen legible (hogar, ajustes y el menú día por día) y, al final, un código
// «LC1.…» con los datos: el menú de la semana (elecciones y fijados), el hogar, el menú inicial y el
// reparto, y las preferencias; no las casillas de la lista. Al importar se eligen las partes y todo
// se valida campo por campo con las mismas reglas que lo guardado en el navegador. El menú se aplica
// a la semana vigente del dispositivo que lo recibe, venga de la semana que venga.

import { validarExclusiones, EXCLUSION_NOMBRE } from '../data/exclusiones.js';
import { DIAS, DIA_NOMBRE, COMIDAS, COMIDA_NOMBRE, MODO_NOMBRE, nombreSeleccion } from './menu.js';
import { validarHogar } from './household.js';
import { validarReparto } from './portions.js';
import { VERSION, validarModo, validarPrefs, validarSemana } from './storage.js';

export const PREFIJO = 'LC1.';
// Partes que se pueden importar, en el orden en que se ofrecen.
export const PARTES = [
  { id: 'menu', nombre: 'Menú de la semana' },
  { id: 'hogar', nombre: 'Hogar' },
  { id: 'ajustes', nombre: 'Menú inicial, reparto de las comidas y alimentos que no se comen' },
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

function deBase64Url(codigo) {
  const b64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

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
      personas: config.personas.map(({ id, nombre, genero, kcal, edad, suplementos, anios, peso, estatura, actividad, objetivo, estado, protPorKg, fuera }) => ({
        id, nombre, genero, kcal, edad, suplementos, anios, peso, estatura, actividad, objetivo, estado, protPorKg, fuera,
      })),
      menuInicial: config.menuInicial, reparto: config.reparto, exclusiones: config.exclusiones,
    },
    prefs: { ocultarComprados: prefs.ocultarComprados, modoSuper: prefs.modoSuper, pesoPorciones: prefs.pesoPorciones },
    semana: { weekId: semana.weekId, menuInicial: semana.menuInicial, menus: semana.menus, dias: semana.dias, fijadas: semana.fijadas, descartadas: semana.descartadas },
  };
}

// Texto para copiar o compartir. etiquetaSemana: «Semana del 28 de dic. al 3 de ene.».
export function textoExportacion(state, etiquetaSemana) {
  const { config, semana } = state;
  const lineas = [
    'Menú y lista de compras · exportación',
    `Hogar: ${personasTexto(config.personas.length)} (${config.personas.map((p, i) => `${p.nombre || `Persona ${i + 1}`} ${p.genero} ${p.kcal.toLocaleString('es-CO')} kcal`).join('; ')})`,
    `Menú inicial: ${MODO_NOMBRE[config.menuInicial]} · reparto: ${repartoTexto(config.reparto)}${config.exclusiones?.length ? ` · ${config.exclusiones.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ')}` : ''}`,
    '',
    `Menú de la ${minuscula(etiquetaSemana)}`,
  ];
  for (const d of DIAS) {
    lineas.push(`${DIA_NOMBRE[d]}`);
    for (const c of COMIDAS) lineas.push(`• ${COMIDA_NOMBRE[c]}: ${nombreSeleccion(c, semana.dias[d]).join(' · ')}`);
  }
  lineas.push('', 'Para importarlo: en el otro dispositivo abre Ajustes → «Importar desde texto» y pega todo este texto.',
    `${PREFIJO}${aBase64Url(JSON.stringify(datosExportacion(state)))}`);
  return lineas.join('\n');
}

// Lee un texto pegado. wid: semana vigente del dispositivo que lo recibe.
// Devuelve { ok: true, config, prefs, semana | null, semanaOrigen, semanaOtra, resumenes } o { ok: false, error }.
// semana: el menú validado y puesto en la semana `wid` (null si el texto no trae menú).
export function leerTexto(texto, wid) {
  const i = typeof texto === 'string' ? texto.lastIndexOf(PREFIJO) : -1;
  if (i < 0) return { ok: false, error: 'No se encontró el código (empieza por «LC1.»). Copia y pega el texto completo.' };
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
    exclusiones: validarExclusiones(d.config.exclusiones),
  };
  const prefs = validarPrefs(d.prefs);
  const conMenu = !!d.semana && typeof d.semana === 'object' && !!d.semana.dias;
  // El menú se valida contra el catálogo de este dispositivo y se pone en su semana vigente.
  const semana = conMenu ? validarSemana({ ...d.semana, weekId: wid, version: VERSION }, wid, validarModo(d.semana.menuInicial)) : null;
  const semanaOrigen = conMenu && typeof d.semana.weekId === 'string' ? d.semana.weekId : null;
  const resumenes = {
    menu: semana ? fijadosTexto(Object.values(semana.fijadas).reduce((s, f) => s + f.length, 0)) : null,
    hogar: `${personasTexto(config.personas.length)}: ${config.personas.map((p, n) => `${p.nombre || `Persona ${n + 1}`} (${p.genero}, ${p.kcal.toLocaleString('es-CO')} kcal)`).join(', ')}`,
    ajustes: `${MODO_NOMBRE[config.menuInicial]} · ${repartoTexto(config.reparto)}${config.exclusiones.length ? ` · ${config.exclusiones.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ')}` : ''}`,
    prefs: [`porciones en ${prefs.pesoPorciones}`, prefs.ocultarComprados ? 'ocultar comprados' : null, prefs.modoSuper ? 'modo supermercado' : null].filter(Boolean).join(' · '),
  };
  return { ok: true, config, prefs, semana, semanaOrigen, semanaOtra: !!semanaOrigen && semanaOrigen !== wid, resumenes };
}

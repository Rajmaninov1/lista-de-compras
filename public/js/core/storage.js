// Persistencia en localStorage con versión, migración y validación campo por campo (§9).
// `store` se inyecta (window.localStorage en la app; un doble en las pruebas).

import { validarExclusiones } from '../data/exclusiones.js';
import { DIAS, PLATO, ranurasDe, platoDefaults, diaInicial, aplicarCambio, MODOS, MENUS_ID, buscarOpcion, normalizarOpcion, tipoCena, validarCenas } from './menu.js';
import { ALIAS_PLATO } from '../data/lunches.js';
import { validarReparto, REPARTO_DEFECTO } from './portions.js';
import { validarHogar } from './household.js';
import { ITEM, TENGO } from '../data/purchase.js';
import { baseId } from './shopping.js';
import { validarDespensa } from './despensa.js';
import { DESAYUNO } from '../data/breakfast.js';
import { CENA, CENA_SALADA } from '../data/dinner.js';

export const K_CONFIG = 'lc:config';
export const K_SEMANA = 'lc:semana';
export const K_PREFS = 'lc:prefs';
export const K_DESPENSA = 'lc:despensa';
export const K_GUARDADAS = 'lc:guardadas';
// Claves de la antigua pestaña Preparar (pasos hechos, platos elegidos, parte abierta): se borran al cargar.
export const K_OBSOLETAS = ['lc:prep', 'lc:platos', 'lc:ui'];

export const VERSION = 1;

// Migraciones vN → vN+1. La v0 (sin campo version) es la forma previa de prueba.
const MIGRACIONES = {
  0: (d) => ({ ...d, version: 1 }),
};

export function migrar(datos) {
  if (!datos || typeof datos !== 'object') return null;
  let v = typeof datos.version === 'number' ? datos.version : 0;
  if (v > VERSION) return null;
  let d = datos;
  while (v < VERSION) {
    const m = MIGRACIONES[v];
    if (!m) return null;
    d = m(d);
    v += 1;
  }
  return d;
}

export function leerJSON(store, clave) {
  try {
    const t = store.getItem(clave);
    if (t === null || t === undefined) return { ok: true, valor: null };
    return { ok: true, valor: JSON.parse(t) };
  } catch {
    return { ok: false, valor: null };
  }
}

export function escribirJSON(store, clave, valor) {
  try {
    store.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

// ── Configuración ───────────────────────────────────────────────────────
// Devuelve { config, existia } (existia: había un lc:config que se pudo parsear y migrar).
// «Menú inicial» del hogar (§14.3): ausente, inválido o el retirado «Plan original» → 'variado'.
export const validarModo = (m) => (MODOS.includes(m) ? m : 'variado');
// Presupuesto de la semana en pesos (opcional): entre $20.000 y $10.000.000, redondeado a miles.
export const validarPresupuesto = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 20000 && n <= 10000000 ? Math.round(n / 1000) * 1000 : null; };
// Menú con el que se armó una semana (las semanas antiguas del «Plan original» pasan a 'variado').
const validarModoSemana = (m) => (MODOS.includes(m) ? m : 'variado');

export function cargarConfig(store) {
  const { valor } = leerJSON(store, K_CONFIG);
  const m = migrar(valor);
  if (!m) return { config: { version: VERSION, personas: validarHogar(null), menuInicial: 'variado', reparto: { ...REPARTO_DEFECTO }, exclusiones: [] }, existia: false };
  return { config: { version: VERSION, personas: validarHogar(m.personas), menuInicial: validarModo(m.menuInicial), reparto: validarReparto(m.reparto), exclusiones: validarExclusiones(m.exclusiones), dosCompras: m.dosCompras === true, presupuesto: validarPresupuesto(m.presupuesto), cenas: validarCenas(m.cenas) }, existia: true };
}

// ── Preferencias ────────────────────────────────────────────────────────
// detalles: gramos exactos, calorías, rótulos y notas técnicas (sin él, la vista sencilla con medidas de cocina).
export const PREFS_DEF = { bienvenidaVista: false, ocultarComprados: false, modoSuper: false, listaPorTienda: false, detalles: false, guiaVista: false };
// Peso que muestra la tabla de porciones para lo que se cocina: crudo (como la lista) o cocido.
export const PESOS_PORCIONES = ['crudo', 'cocido'];

export function validarPrefs(m) {
  const out = { version: VERSION, ...PREFS_DEF, pesoPorciones: 'crudo', ahorroOculto: '' };
  if (m && typeof m === 'object') {
    for (const k of Object.keys(PREFS_DEF)) out[k] = m[k] === true;
    // Quien ya usaba la app antes de la vista sencilla sigue viendo los gramos y los detalles.
    if (m.detalles === undefined && m.bienvenidaVista === true) out.detalles = true;
    if (PESOS_PORCIONES.includes(m.pesoPorciones)) out.pesoPorciones = m.pesoPorciones;
    // «¿Muy caro?» descartado: la clave del menú y el hogar con que se descartó (vuelve si cambian).
    if (typeof m.ahorroOculto === 'string' && m.ahorroOculto.length <= 400) out.ahorroOculto = m.ahorroOculto;
  }
  return out;
}

export function cargarPrefs(store) {
  return validarPrefs(migrar(leerJSON(store, K_PREFS).valor));
}

// ── Semana ──────────────────────────────────────────────────────────────
// Ids renombrados: los datos guardados con el id antiguo conservan la elección.
const ALIAS_OPCION = { arepa: 'arepa_maiz', proteina_chocolate: 'proteina_vegetal', proteina_vainilla: 'proteina_vegetal' };
// Ítems de compra renombrados o unificados: la casilla marcada pasa al ítem nuevo.
const ALIAS_ITEM = { proteina_chocolate: 'proteina_vegetal', proteina_vainilla: 'proteina_vegetal' };

function validarComida(ranuras, sel, defs) {
  const out = {};
  const desconocidas = [];
  for (const r of ranuras) {
    const raw = sel && typeof sel === 'object' ? sel[r.id] : undefined;
    const v = normalizarOpcion(r, Object.hasOwn(ALIAS_OPCION, raw) ? ALIAS_OPCION[raw] : raw);
    if (buscarOpcion(r, v)) out[r.id] = v;
    else { out[r.id] = defs?.[r.id] ?? r.porDefecto; desconocidas.push(r.id); }
  }
  return { sel: out, desconocidas };
}

// Las ranuras desconocidas toman el valor del menú inicial del día (§14.5).
function validarDia(raw, dia, modo) {
  const def = diaInicial(dia, modo);
  const d = raw && typeof raw === 'object' ? raw : {};
  const des = validarComida(DESAYUNO.ranuras, d.desayuno, def.desayuno);
  // Cena salada: con `tipo`; sus ranuras desconocidas toman su valor por defecto (el menú inicial es tazón).
  const salada = d.cena && typeof d.cena === 'object' && d.cena.tipo === 'salada';
  const cen = salada ? validarComida(CENA_SALADA.ranuras, d.cena, null) : validarComida(CENA.ranuras, d.cena, def.cena);
  if (salada) cen.sel = { tipo: 'salada', ...cen.sel };
  let plato = ALIAS_PLATO[d.almuerzo?.plato] ?? d.almuerzo?.plato;
  let alm;
  if (!PLATO[plato]) {
    plato = def.almuerzo.plato;
    alm = { sel: platoDefaults(plato), desconocidas: ['plato', ...PLATO[plato].ranuras.map((r) => r.id)] };
  } else alm = validarComida(PLATO[plato].ranuras, d.almuerzo.ranuras);
  const day = { desayuno: des.sel, almuerzo: { plato, ranuras: alm.sel }, cena: cen.sel };
  const desconocidas = [
    ...des.desconocidas.map((r) => `desayuno.${r}`),
    ...alm.desconocidas.map((r) => `almuerzo.${r}`),
    ...cen.desconocidas.map((r) => `cena.${r}`),
  ];
  return { day, desconocidas };
}

function clavesValidas(day) {
  const set = new Set(['almuerzo.plato', 'cena.tipo']);
  for (const c of ['desayuno', 'almuerzo', 'cena']) {
    for (const r of ranurasDe(c, day)) if (r.editable !== false) set.add(`${c}.${r.id}`);
  }
  return set;
}

const RE_CAMBIO = /^(lun|mar|mie|jue|vie|sab|dom)\|(desayuno|cena)\.([a-z_]+)\|([a-z_0-9+]+)$|^(lun|mar|mie|jue|vie|sab|dom)\|almuerzo\.(?:plato|([a-z_0-9]+)\.([a-z_]+))\|([a-z_0-9+]+)$/;

function claveCambioValida(k) {
  if (typeof k !== 'string') return false;
  const m = RE_CAMBIO.exec(k);
  if (!m) return false;
  if (m[2]) {
    if (m[2] === 'cena' && m[3] === 'tipo') return m[4] === 'tazon' || m[4] === 'salada';
    const plantillas = m[2] === 'desayuno' ? [DESAYUNO] : [CENA, CENA_SALADA];
    return plantillas.some((t) => !!buscarOpcion(t.ranuras.find((x) => x.id === m[3]), m[4]));
  }
  const [, , , , , , platoId, ranura, destino] = m;
  if (!platoId) return !!PLATO[destino]; // cambio de plato
  const r = PLATO[platoId]?.ranuras.find((x) => x.id === ranura);
  return !!buscarOpcion(r, destino);
}

function compraValida(id0, v) {
  const id = baseId(id0);
  if (!ITEM[id]) return false;
  if (v === TENGO) return true;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0;
  if (id === 'banano' && v && typeof v === 'object') {
    return Object.entries(v).every(([k, x]) => (k === 'mediano' || k === 'pequeno') && typeof x === 'number' && x >= 0);
  }
  return false;
}

// Casillas guardadas válidas, con los ids renombrados (ALIAS_ITEM).
function validarCompras(raw) {
  const compras = {};
  if (!raw || typeof raw !== 'object') return compras;
  for (const [id0, v] of Object.entries(raw)) {
    const id = ALIAS_ITEM[id0] ?? id0;
    if (compraValida(id, v)) compras[id] = v;
  }
  return compras;
}

function validarExtras(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^x\d{1,4}$/.test(x.id) || typeof x.nombre !== 'string') continue;
    const nombre = x.nombre.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!nombre || out.some((y) => y.id === x.id)) continue;
    out.push({ id: x.id, nombre, hecho: x.hecho === true });
    if (out.length >= 40) break;
  }
  return out;
}

function validarParte(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, k] of Object.entries(raw)) if (ITEM[baseId(id)] && Number.isInteger(k) && k >= 1 && k <= 999) out[id] = k;
  return out;
}

// rot: la rotación del menú inicial (core/menu.js); por defecto la de la semana en curso, que fija main.js.
export function semanaNueva(wid, modo = 'variado', rot = undefined) {
  return {
    version: VERSION,
    weekId: wid,
    menuInicial: validarModoSemana(modo),
    menus: MENUS_ID,
    dias: Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, validarModoSemana(modo), rot)])),
    fijadas: Object.fromEntries(DIAS.map((d) => [d, []])),
    descartadas: [],
    compras: {},
    cambiados: [],
    // Cosas propias de la lista ({ id, nombre, hecho }) y «Tengo parte» ({ fila: envases en casa }).
    extras: [],
    parte: {},
    // Casillas marcadas en la lista de la próxima semana (§15): pasan a `compras` cuando empieza.
    comprasProxima: null,
  };
}

// modo: «Menú inicial» vigente del hogar (para semanas nuevas y valores por defecto).
export function validarSemana(raw, wid, modo = 'variado') {
  const m = migrar(raw);
  if (!m || m.weekId !== wid) return semanaNueva(wid, modo);
  const s = semanaNueva(wid, modo);
  // Semanas guardadas antes de la v13 no traen el campo: eran del menú del PDF (§14.3).
  s.menuInicial = validarModoSemana(m.menuInicial);
  // Sin el campo: semana guardada antes de existir; main.js la pasa a la rotación vigente.
  s.menus = typeof m.menus === 'string' ? m.menus : null;
  for (const d of DIAS) {
    const { day, desconocidas } = validarDia(m.dias?.[d], d, modo);
    s.dias[d] = day;
    const validas = clavesValidas(day);
    const pines = Array.isArray(m.fijadas?.[d]) ? m.fijadas[d] : [];
    s.fijadas[d] = [...new Set(pines.filter((k) => typeof k === 'string' && validas.has(k) && !desconocidas.includes(k)))];
  }
  s.descartadas = Array.isArray(m.descartadas) ? [...new Set(m.descartadas.filter(claveCambioValida))] : [];
  s.compras = validarCompras(m.compras);
  s.extras = validarExtras(m.extras);
  s.parte = validarParte(m.parte);
  const cp = m.comprasProxima;
  if (cp && typeof cp === 'object' && typeof cp.weekId === 'string' && cp.weekId > wid) {
    s.comprasProxima = { weekId: cp.weekId, compras: validarCompras(cp.compras), extras: validarExtras(cp.extras), parte: validarParte(cp.parte) };
  }
  s.cambiados = Array.isArray(m.cambiados)
    ? [...new Set(m.cambiados.filter((id) => typeof id === 'string' && ITEM[baseId(id)] && s.compras[id] === undefined))]
    : [];
  return s;
}

// Elementos fijados que pasan a la semana nueva (§9): cada ranura fijada de la semana anterior se
// copia al mismo día de la semana nueva y sigue fijada. El plato del almuerzo fijado va primero
// (sus ranuras dependen de él); lo que ya no existe en el catálogo se descarta. Solo se usa al
// cambiar de semana: los restablecimientos empiezan sin fijados.
export function heredarFijadas(nueva, vieja) {
  if (!vieja) return nueva;
  const s = { ...nueva, dias: { ...nueva.dias }, fijadas: { ...nueva.fijadas } };
  for (const d of DIAS) {
    const pines = vieja.fijadas?.[d] || [];
    const v = vieja.dias?.[d];
    if (!pines.length || !v) continue;
    let day = s.dias[d];
    const quedan = [];
    if (pines.includes('almuerzo.plato') && PLATO[v.almuerzo.plato]) {
      if (day.almuerzo.plato !== v.almuerzo.plato) day = aplicarCambio(day, { comida: 'almuerzo', ranura: 'plato', opcion: v.almuerzo.plato });
      quedan.push('almuerzo.plato');
    }
    // Igual con el tipo de cena fijado: va antes que las ranuras de la cena.
    if (pines.includes('cena.tipo') && v.cena) {
      if (tipoCena(day) !== tipoCena(v)) day = aplicarCambio(day, { comida: 'cena', ranura: 'tipo', opcion: tipoCena(v) });
      quedan.push('cena.tipo');
    }
    for (const k of pines) {
      if (k === 'almuerzo.plato' || k === 'cena.tipo') continue;
      const [comida, ranura] = k.split('.');
      const r = ranurasDe(comida, day).find((x) => x.id === ranura);
      const valor = normalizarOpcion(r, comida === 'almuerzo' ? v.almuerzo.ranuras?.[ranura] : v[comida]?.[ranura]);
      if (!r || r.editable === false || !buscarOpcion(r, valor)) continue;
      const actual = comida === 'almuerzo' ? day.almuerzo.ranuras[ranura] : day[comida][ranura];
      if (actual !== valor) day = aplicarCambio(day, { comida, ranura, opcion: valor });
      quedan.push(k);
    }
    s.dias[d] = day;
    s.fijadas[d] = quedan;
  }
  return s;
}

// Lo marcado en la lista de la próxima semana pasa a la semana nueva cuando empieza (§15).
export function heredarCompras(nueva, vieja) {
  const cp = vieja?.comprasProxima;
  if (!cp || cp.weekId !== nueva.weekId) return nueva;
  if (!Object.keys(cp.compras).length && !cp.extras?.length && !Object.keys(cp.parte ?? {}).length) return nueva;
  return { ...nueva, compras: { ...cp.compras }, cambiados: [], extras: (cp.extras ?? []).map((x) => ({ ...x })), parte: { ...(cp.parte ?? {}) } };
}

// Semana nueva que sigue a `vieja`: hereda sus elementos fijados y lo marcado para ella (§9, §15).
export function semanaSiguiente(wid, modo, vieja) {
  return heredarCompras(heredarFijadas(semanaNueva(wid, modo), vieja), vieja);
}

export const contarFijadas = (sem) => DIAS.reduce((n, d) => n + (sem.fijadas?.[d]?.length || 0), 0);

export function cargarSemana(store, wid, modo = 'variado') {
  const raw = leerJSON(store, K_SEMANA).valor;
  const m = migrar(raw);
  // Semana guardada de otra semana: la nueva hereda sus elementos fijados y lo marcado para ella.
  if (m && typeof m.weekId === 'string' && m.weekId !== wid) return semanaSiguiente(wid, modo, validarSemana(raw, m.weekId, modo));
  return validarSemana(raw, wid, modo);
}

// Semana guardada tal como quedó (para cerrar la despensa al empezar otra): null si no hay o no se lee.
export function semanaGuardada(store, modo = 'variado') {
  const raw = leerJSON(store, K_SEMANA).valor;
  const m = migrar(raw);
  return m && typeof m.weekId === 'string' ? validarSemana(raw, m.weekId, modo) : null;
}

// ── Despensa (core/despensa.js) ─────────────────────────────────────────
export function cargarDespensa(store) {
  return validarDespensa(leerJSON(store, K_DESPENSA).valor);
}

// ── Semanas guardadas ───────────────────────────────────────────────────
// [{ id, nombre, weekId (de qué semana se guardó), dias }]: el menú de los 7 días, para volver a usarlo.
export const MAX_GUARDADAS = 12;
export const LARGO_NOMBRE_GUARDADA = 40;
export function validarGuardadas(raw) {
  const lista = Array.isArray(raw?.semanas) ? raw.semanas : [];
  const out = [];
  for (const g of lista) {
    if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !/^g\d{1,6}$/.test(g.id) || out.some((x) => x.id === g.id)) continue;
    const nombre = typeof g.nombre === 'string' ? g.nombre.replace(/\s+/g, ' ').trim().slice(0, LARGO_NOMBRE_GUARDADA) : '';
    if (!nombre || !g.dias || typeof g.dias !== 'object') continue;
    // Lo que ya no existe en el catálogo toma el valor del menú inicial de ese día.
    const dias = Object.fromEntries(DIAS.map((d) => [d, validarDia(g.dias[d], d, 'variado').day]));
    out.push({ id: g.id, nombre, weekId: typeof g.weekId === 'string' ? g.weekId : '', dias });
    if (out.length >= MAX_GUARDADAS) break;
  }
  return out;
}
export function cargarGuardadas(store) {
  return validarGuardadas(migrar(leerJSON(store, K_GUARDADAS).valor));
}
export const datosGuardadas = (semanas) => ({ version: VERSION, semanas });

// Acceso uniforme al catálogo de comidas y al estado de un día.
// Estado de un día (§7):
//   { desayuno: { ranura: opcion }, almuerzo: { plato, ranuras: { ranura: opcion } }, cena: { ranura: opcion } }

import { DESAYUNO } from '../data/breakfast.js';
import { CENA } from '../data/dinner.js';
import { PLATOS, PLATO, DIA_PLATO, ALIAS_PLATO } from '../data/lunches.js';
import { MENUS } from '../data/menus.js';

export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
export const DIA_NOMBRE = { lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo' };
export const DIA_CORTO = { lun: 'Lu', mar: 'Ma', mie: 'Mi', jue: 'Ju', vie: 'Vi', sab: 'Sa', dom: 'Do' };
export const COMIDAS = ['desayuno', 'almuerzo', 'cena'];
export const COMIDA_NOMBRE = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' };
export { PLATOS, PLATO, DIA_PLATO };

const TEMPLATE = { desayuno: DESAYUNO, cena: CENA };

function defaultsOf(ranuras) {
  return Object.fromEntries(ranuras.map((r) => [r.id, r.porDefecto]));
}

export function platoDefaults(platoId) {
  return defaultsOf(PLATO[platoId].ranuras);
}

// Día de partida neutro: la opción por defecto de cada ranura y un plato por día de la semana.
export function defaultDay(dia) {
  const plato = DIA_PLATO[dia];
  return {
    desayuno: defaultsOf(DESAYUNO.ranuras),
    almuerzo: { plato, ranuras: platoDefaults(plato) },
    cena: defaultsOf(CENA.ranuras),
  };
}

export function defaultWeek() {
  return Object.fromEntries(DIAS.map((d) => [d, defaultDay(d)]));
}

// ── Menús iniciales por precio ──────────────────────────────────────────
// Tres menús generados por reglas (tools/gen-menus.mjs → data/menus.js): Variado (más variedad y
// mejor nota; el costo solo desempata), Económico (el más barato con las preferencias del hogar)
// y Muy económico (el más barato). Todos cumplen las mismas reglas de salud.
export const MODOS = ['variado', 'economico', 'muy_economico'];
export const MODOS_SEMANA = MODOS;
export const MODO_NOMBRE = { variado: 'Variado', economico: 'Económico', muy_economico: 'Muy económico' };
let MODO = 'variado';
export function setModoInicial(m) { MODO = MODOS.includes(m) ? m : 'variado'; }
export function modoInicial() { return MODO; }

// Menú fijo por día ({ desayuno, cena, almuerzo: { plato, ranuras } } por día) sobre un día cualquiera.
export function aplicarMenu(day, dia, def) {
  let d = day;
  if (!def) return d;
  // Una opción que ya no existe (retirada del catálogo) se ignora: queda la del día de partida.
  const existe = (comida, x, ranura, opcion) => ranurasDe(comida, x).find((r) => r.id === ranura)?.opciones.some((o) => o.id === opcion);
  for (const comida of ['desayuno', 'cena']) {
    for (const [ranura, opcion] of Object.entries(def[comida]?.[dia] ?? {})) {
      if (existe(comida, d, ranura, opcion)) d = aplicarCambio(d, { comida, ranura, opcion });
    }
  }
  const alm = def.almuerzo?.[dia];
  if (alm) {
    const plato = ALIAS_PLATO[alm.plato] ?? alm.plato;
    if (PLATO[plato] && d.almuerzo.plato !== plato) d = aplicarCambio(d, { comida: 'almuerzo', ranura: 'plato', opcion: plato });
    for (const [ranura, opcion] of Object.entries(alm.ranuras ?? {})) {
      if (d.almuerzo.ranuras[ranura] !== opcion && existe('almuerzo', d, ranura, opcion)) d = aplicarCambio(d, { comida: 'almuerzo', ranura, opcion });
    }
  }
  return d;
}

// Nombre del almuerzo según lo que lleva de verdad (no según el preset): «Arroz integral con
// tilapia y lentejas». El preset solo es el punto de partida al cambiar de plato.
export function nombreAlmuerzo(day) {
  const rs = PLATO[day.almuerzo.plato].ranuras;
  const nom = (id) => rs.find((r) => r.id === id)?.opciones.find((o) => o.id === day.almuerzo.ranuras[id])?.nombre;
  const minus = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  const leg = day.almuerzo.ranuras.legumbre;
  const base = `${nom('carbohidrato')} con ${minus(nom('proteina'))}`;
  return leg && leg !== 'sin_legumbre' ? `${base} y ${minus(nom('legumbre'))}` : base;
}

// Preset de almuerzo que mejor nombra unas ranuras: el que coincide en más ranuras, pesando más
// carbohidrato y proteína (los que dan nombre al plato); a igualdad, el primero del catálogo.
export function platoCercano(ranuras) {
  const peso = { carbohidrato: 3, proteina: 3, legumbre: 1, verdura: 1, acompanamiento: 1 };
  let mejor = null;
  for (const p of PLATOS) {
    const def = platoDefaults(p.id);
    const v = Object.entries(peso).reduce((s, [k, w]) => s + (def[k] === ranuras[k] ? w : 0), 0);
    if (!mejor || v > mejor.v) mejor = { id: p.id, v };
  }
  return mejor.id;
}

export function diaInicial(dia, modo = MODO) {
  return aplicarMenu(defaultDay(dia), dia, MENUS[modo]);
}

export function semanaInicial(modo = MODO) {
  return Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, modo)]));
}

// Identificador de los menús vigentes: cambia cuando se regeneran.
export const MENUS_ID = (() => {
  const t = JSON.stringify(MENUS);
  let x = 0;
  for (let i = 0; i < t.length; i += 1) x = (Math.imul(x, 31) + t.charCodeAt(i)) | 0;
  return (x >>> 0).toString(36);
})();

// Ranuras de una comida (para el almuerzo dependen del plato elegido).
export function ranurasDe(comida, day) {
  if (comida === 'almuerzo') return PLATO[day.almuerzo.plato].ranuras;
  return TEMPLATE[comida].ranuras;
}

export function seleccionDe(comida, day) {
  return comida === 'almuerzo' ? day.almuerzo.ranuras : day[comida];
}

export function opcionDe(comida, day, ranuraId) {
  const r = ranurasDe(comida, day).find((x) => x.id === ranuraId);
  const sel = seleccionDe(comida, day)[ranuraId];
  return r.opciones.find((o) => o.id === sel);
}

// Ítems ({ food, H, M }) de una comida según el estado del día.
export function itemsDe(comida, day) {
  const sel = seleccionDe(comida, day);
  const out = [];
  for (const r of ranurasDe(comida, day)) {
    const o = r.opciones.find((x) => x.id === sel[r.id]);
    if (o) out.push(...o.items);
  }
  return out;
}

// Clave estable de la selección de una comida (para cachés). Se memoriza por objeto: los días no se
// modifican después de armarlos (aplicarCambio clona; cloneDay da objetos nuevos).
const cacheClave = new WeakMap();
export function claveComida(comida, day) {
  const s = day[comida];
  let k = cacheClave.get(s);
  if (k === undefined) {
    if (comida === 'almuerzo') {
      const r = s.ranuras;
      k = `${s.plato}:${Object.keys(r).sort().map((x) => `${x}=${r[x]}`).join(',')}`;
    } else k = Object.keys(s).sort().map((x) => `${x}=${s[x]}`).join(',');
    cacheClave.set(s, k);
  }
  return k;
}

export function nombreSeleccion(comida, day) {
  return ranurasDe(comida, day)
    .filter((r) => r.editable !== false)
    .map((r) => r.opciones.find((o) => o.id === seleccionDe(comida, day)[r.id]))
    .filter((o) => o && !o.vacia)
    .map((o) => o.nombre);
}

export function cloneDay(day) {
  return {
    desayuno: { ...day.desayuno },
    almuerzo: { plato: day.almuerzo.plato, ranuras: { ...day.almuerzo.ranuras } },
    cena: { ...day.cena },
  };
}

// Aplica un cambio { comida, ranura, opcion }. ranura 'plato' cambia de plato con sus valores por defecto.
export function aplicarCambio(day, cambio) {
  const d = cloneDay(day);
  if (cambio.comida === 'almuerzo') {
    if (cambio.ranura === 'plato') d.almuerzo = { plato: cambio.opcion, ranuras: platoDefaults(cambio.opcion) };
    else d.almuerzo.ranuras[cambio.ranura] = cambio.opcion;
  } else d[cambio.comida][cambio.ranura] = cambio.opcion;
  return d;
}

export function nombreOpcion(comida, day, ranura, opcionId) {
  if (ranura === 'plato') return PLATO[opcionId]?.nombre ?? opcionId;
  const r = ranurasDe(comida, day).find((x) => x.id === ranura);
  return r?.opciones.find((o) => o.id === opcionId)?.nombre ?? opcionId;
}

export function etiquetaRanura(comida, day, ranura) {
  if (ranura === 'plato') return 'Plato';
  return ranurasDe(comida, day).find((x) => x.id === ranura)?.etiqueta ?? ranura;
}

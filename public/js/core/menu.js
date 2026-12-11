// Acceso uniforme al catálogo de comidas y al estado de un día.
// Estado de un día (§7):
//   { desayuno: { ranura: opcion }, almuerzo: { plato, ranuras: { ranura: opcion } }, cena: { ranura: opcion } }

import { DESAYUNO } from '../data/breakfast.js';
import { CENA } from '../data/dinner.js';
import { PLATOS, PLATO, DIA_PLATO } from '../data/lunches.js';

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

// Clave estable de la selección de una comida (para cachés).
export function claveComida(comida, day) {
  if (comida === 'almuerzo') {
    const r = day.almuerzo.ranuras;
    return `${day.almuerzo.plato}:${Object.keys(r).sort().map((k) => `${k}=${r[k]}`).join(',')}`;
  }
  const s = day[comida];
  return Object.keys(s).sort().map((k) => `${k}=${s[k]}`).join(',');
}

export function esComidaPorDefecto(comida, day, dia) {
  return claveComida(comida, day) === claveComida(comida, defaultDay(dia));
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

export function mismoDia(a, b) {
  return COMIDAS.every((c) => claveComida(c, a) === claveComida(c, b));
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

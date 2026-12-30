// Verduras comunes a desayuno y almuerzo (§5.3): una sola lista de componentes que se mezclan a gusto
// (hasta MEZCLA_VERDURA.max), en partes iguales de los gramos de la ranura. Cada comida pone sus
// gramos (desayuno 100 g más 50 g de hoja; almuerzo 200 g).
// aroma: cebollín y puerro acompañan (peso 0,3 en la mezcla: 100 g de tomate con cebollín → 75 + 25 g),
//   no se eligen solos, va uno por mezcla y no cuentan para la variedad de la semana.
// soloAlmuerzo: hojas que en el desayuno ya tienen su propia ranura («Hoja verde»).

import { g, it } from './cantidades.js';

export const VERDURAS_BASE = [
  { id: 'tomate', nombre: 'Tomate' },
  { id: 'calabacin', nombre: 'Calabacín' },
  { id: 'champinon', nombre: 'Champiñón' },
  { id: 'pimenton', nombre: 'Pimentón' },
  { id: 'brocoli', nombre: 'Brócoli' },
  { id: 'ahuyama', nombre: 'Ahuyama' },
  { id: 'cebollin', nombre: 'Cebollín', aroma: true },
  { id: 'puerro', nombre: 'Puerro', aroma: true },
  { id: 'zanahoria', nombre: 'Zanahoria' },
  { id: 'habichuela', nombre: 'Habichuela' },
  { id: 'lechuga', nombre: 'Lechuga' },
  { id: 'pepino', nombre: 'Pepino' },
  { id: 'espinaca', nombre: 'Espinaca', soloAlmuerzo: true },
  { id: 'acelga', nombre: 'Acelga', soloAlmuerzo: true },
  { id: 'repollo', nombre: 'Repollo', soloAlmuerzo: true },
];

export const MEZCLA_VERDURA = Object.freeze({ max: 3, reparto: 'mismos gramos' });

// Mezclas fijas de antes (semanas guardadas, menús): la mezcla equivalente.
export const ALIAS_VERDURA = {
  tomate_calabacin: 'tomate+calabacin', tomate_cebollin: 'tomate+cebollin', tomate_puerro: 'tomate+puerro',
  champinon_tomate: 'tomate+champinon', tomate_pimenton: 'tomate+pimenton', calabacin_champinon: 'calabacin+champinon',
  brocoli_tomate: 'tomate+brocoli',
};

// Mezclas fijas que ahora son componentes sueltos: en una selección guardada se cambian por sus partes
// (core/menu.js, normalizarOpcion), hasta el máximo de la mezcla.
export const PARTES_VERDURA = {
  ensalada: ['lechuga', 'pepino', 'tomate', 'zanahoria'],
  verduras_cocidas: ['zanahoria', 'brocoli', 'habichuela'],
};

// Opciones (componentes) de la ranura de verdura para una porción de `gr` gramos.
export function opcionesVerdura(gr, { conHojas }) {
  return VERDURAS_BASE.filter((v) => conHojas || !v.soloAlmuerzo).map((v) => ({
    id: v.id, nombre: v.nombre, items: [it(v.id, g(gr))],
    ...(v.aroma ? { peso: 0.3, soloMezcla: true, grupo: 'aroma', aroma: true } : {}),
  }));
}

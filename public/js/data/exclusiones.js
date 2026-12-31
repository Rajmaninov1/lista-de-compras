// Alimentos que el hogar no come (Ajustes): sin pescado, sin lácteos, sin huevo, vegetariano (sin carne
// ni pescado; con huevo y lácteos), sin maní ni frutos secos (alergia frecuente en niños; la granola suele
// llevarlos) y sin suplementos (los polvos de proteína; también apaga la creatina). Los menores de 18 años
// van siempre sin suplementos (household.js). Una opción con algún alimento excluido no se ofrece ni se elige; el
// menú inicial se repara (core/exclusiones.js). Estado del módulo, como el reparto de las porciones.

export const EXCLUSIONES = ['pescado', 'lacteos', 'huevo', 'vegetariano', 'frutos_secos', 'suplementos'];
export const EXCLUSION_NOMBRE = { pescado: 'Sin pescado', lacteos: 'Sin lácteos', huevo: 'Sin huevo', vegetariano: 'Vegetariano', frutos_secos: 'Sin maní ni frutos secos', suplementos: 'Sin suplementos' };

const PESCADOS = ['sardinas', 'atun', 'salmon', 'tilapia', 'trucha'];
// La bebida proteica lleva suero de leche y colágeno de pescado.
export const ALIMENTOS_EXCLUIDOS = {
  pescado: [...PESCADOS, 'bebida_proteica'],
  lacteos: ['leche', 'yogur_griego', 'queso_campesino', 'bebida_proteica'],
  huevo: ['huevo'],
  vegetariano: ['pechuga', 'pernil', 'cerdo', 'res', ...PESCADOS, 'bebida_proteica'],
  frutos_secos: ['almendras', 'mani', 'bebida_almendras', 'granola'],
  suplementos: ['proteina_vegetal', 'bebida_proteica'],
};

let ACTIVAS = Object.freeze([]);
let EXCLUIDOS = new Set();

export function validarExclusiones(x) {
  return Array.isArray(x) ? EXCLUSIONES.filter((e) => x.includes(e)) : [];
}
export function setExclusiones(lista) {
  ACTIVAS = Object.freeze(validarExclusiones(lista));
  EXCLUIDOS = new Set(ACTIVAS.flatMap((e) => ALIMENTOS_EXCLUIDOS[e]));
}
export const exclusiones = () => ACTIVAS;
// Alimentos excluidos por una lista de exclusiones (la de una persona).
const cacheLista = new Map();
export function alimentosDe(lista) {
  const k = lista.join(',');
  let s = cacheLista.get(k);
  if (!s) { s = new Set(lista.flatMap((e) => ALIMENTOS_EXCLUIDOS[e])); cacheLista.set(k, s); }
  return s;
}
// ¿Esta lista deja sin pescado? (la regla semanal de omega-3 no se le exige a esa persona)
export const listaSinPescado = (lista) => lista.includes('pescado') || lista.includes('vegetariano');
export const claveExclusiones = () => ACTIVAS.join(',');
export const alimentoExcluido = (foodId) => EXCLUIDOS.has(foodId);
// Sin pescado (o vegetariano): la regla semanal de omega-3 de pescado no se exige.
export const sinPescado = () => ACTIVAS.includes('pescado') || ACTIVAS.includes('vegetariano');

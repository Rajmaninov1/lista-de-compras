// Ayudantes para escribir las porciones de referencia de cada opción (desayuno, almuerzo y cena).
// Cada opción trae UNA porción de referencia para un adulto de REF_KCAL (core/portions.js); las
// porciones de cada persona salen de escalarla por categoría según sus kcal y el reparto del día.
// g(x): gramos · u(x, tam?): unidades · it(food, q): ítem · opt: opción de ranura.

export const g = (x) => ({ q: { g: x } });
export const u = (x, tam) => ({ q: tam ? { u: x, tam } : { u: x } });
export const it = (food, q) => ({ food, ...q });
export const opt = (id, nombre, ...items) => ({ id, nombre, items });

// Fruta del desayuno y de la cena: hasta tres, en partes iguales de las kcal; en una mezcla, las frutas
// que se cuentan por unidades van en piezas (core/menu.js).
export const MEZCLA_FRUTA = Object.freeze({ max: 3, reparto: 'mismas kcal', piezas: true });

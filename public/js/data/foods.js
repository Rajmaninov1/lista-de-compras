// Combina el catálogo escrito a mano (foods-base.js) con los nutrientes
// generados desde USDA (foods-nutrientes.js). Es lo que usa la app (§5.1).

import { FOODS as BASE, SUPLEMENTOS } from './foods-base.js';
import { NUTRIENTES } from './foods-nutrientes.js';

export const NUTRIENT_KEYS = [
  'kcal', 'prot', 'carb', 'grasa', 'grasaSat', 'azLibre', 'fibra',
  'vitA', 'vitC', 'vitD', 'vitE', 'vitK', 'b1', 'b2', 'b3', 'b6', 'folato', 'b12', 'colina',
  'calcio', 'hierro', 'magnesio', 'fosforo', 'potasio', 'zinc', 'selenio', 'cobre', 'sodio',
  'omega3', // EPA + DHA (g); se califica en la semana, no en el día
  'ala', // omega-3 vegetal, ácido alfa-linolénico (g): chía, linaza, nueces…
];

// Nutrientes que se toman de la etiqueta en los productos de marca (§5.5).
export const DECLARADOS_ETIQUETA = ['kcal', 'prot', 'carb', 'grasa', 'grasaSat', 'fibra', 'sodio', 'vitA', 'vitC', 'hierro', 'calcio'];

function build(base) {
  const gen = NUTRIENTES[base.id];
  if (!gen) throw new Error(`Sin nutrientes generados para «${base.id}». Ejecuta npm run usda.`);
  const por100 = {};
  const et = base.fuente.etiqueta;
  if (et) {
    for (const [k, v] of Object.entries(gen.por100)) por100[k] = v;
    // Lo declarado en la etiqueta manda: los 11 básicos y cualquier otro nutriente que traiga.
    for (const k of NUTRIENT_KEYS) if (et[k] !== undefined) por100[k] = (et[k] / et.porcion) * 100;
    // El usuario confirmó que los azúcares de estas etiquetas no son añadidos.
    por100.azLibre = 0;
  } else {
    Object.assign(por100, gen.por100);
    por100.azLibre = 0; // USDA no distingue azúcares añadidos; el catálogo no los lleva.
  }
  return Object.freeze({ ...base, por100: Object.freeze(por100), estimados: gen.estimados, masaAnalogo: gen.masaAnalogo });
}

export const FOODS = BASE.map(build);
export const FOOD = Object.freeze(Object.fromEntries(FOODS.map((f) => [f.id, f])));
export { SUPLEMENTOS };

// Gramos de una cantidad de menú ({ g } | { u } | { u, tam }) para un alimento.
export function gramos(food, q) {
  if (!q) return 0;
  if (q.g !== undefined) return q.g;
  if (q.u !== undefined) {
    if (q.tam) return q.u * food.tamanos[q.tam];
    return q.u * food.gPorUnidad;
  }
  return 0;
}

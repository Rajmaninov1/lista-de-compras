// Nutrientes de la calificación (§5.5). Metas de adultos de 19 a 50 años (S8); las que cambian con la
// edad, en METAS_EDAD (targets.js).
// tipo: 'objetivo' (kcal) | 'minimo' | 'rango' (% de kcal reales) | 'maximo' (absoluto o % kcal)
// meta: número o función (K) => número. UL: límite superior (o null).
// semanal: se califica sobre la media de la semana y no en cada día (omega-3: basta con pescado
//   graso 2–3 veces por semana; un día sin pescado no es un día peor).

import { META_PROT, META_FIBRA, metaEdad, ulEdad, maxEdad, protConPeso } from './targets.js';

export const NUTRIENTS = [
  { id: 'kcal', clave: 'kcal', nombre: 'energía', tipo: 'objetivo', peso: 3 },
  { id: 'prot_min', clave: 'prot', nombre: 'proteína', tipo: 'minimo', peso: 3,
    meta: META_PROT },
  { id: 'prot_rango', clave: 'prot', nombre: 'proteína', tipo: 'rango', factor: 4, rango: [10, 35], peso: 1 },
  { id: 'carb_rango', clave: 'carb', nombre: 'carbohidratos', tipo: 'rango', factor: 4, rango: [38, 55], peso: 1 },
  { id: 'grasa_rango', clave: 'grasa', nombre: 'grasa', tipo: 'rango', factor: 9, rango: [25, 33], peso: 1 },
  { id: 'fibra', clave: 'fibra', nombre: 'fibra', tipo: 'minimo', peso: 2,
    meta: { H: META_FIBRA, M: META_FIBRA } },
  { id: 'grasaSat', clave: 'grasaSat', nombre: 'grasa saturada', tipo: 'maximo', factor: 9, maxPct: 10, peso: 1.5 },
  { id: 'azLibre', clave: 'azLibre', nombre: 'azúcares libres', tipo: 'maximo', factor: 4, maxPct: 10, peso: 1.5 },
  { id: 'sodio', clave: 'sodio', nombre: 'sodio', tipo: 'maximo', max: 2300, peso: 1.5 },
  { id: 'vitA', clave: 'vitA', nombre: 'vitamina A', tipo: 'minimo', meta: { H: 900, M: 700 }, ul: null, peso: 1 },
  { id: 'vitC', clave: 'vitC', nombre: 'vitamina C', tipo: 'minimo', meta: { H: 90, M: 75 }, ul: 2000, peso: 2 },
  { id: 'vitD', clave: 'vitD', nombre: 'vitamina D', tipo: 'minimo', meta: { H: 15, M: 15 }, ul: 100, peso: 1 },
  { id: 'vitE', clave: 'vitE', nombre: 'vitamina E', tipo: 'minimo', meta: { H: 15, M: 15 }, ul: null, peso: 1 },
  { id: 'vitK', clave: 'vitK', nombre: 'vitamina K', tipo: 'minimo', meta: { H: 120, M: 90 }, ul: null, peso: 1 },
  { id: 'b1', clave: 'b1', nombre: 'vitamina B1', tipo: 'minimo', meta: { H: 1.2, M: 1.1 }, ul: null, peso: 1 },
  { id: 'b2', clave: 'b2', nombre: 'vitamina B2', tipo: 'minimo', meta: { H: 1.3, M: 1.1 }, ul: null, peso: 1 },
  { id: 'b3', clave: 'b3', nombre: 'vitamina B3', tipo: 'minimo', meta: { H: 16, M: 14 }, ul: null, peso: 1 },
  { id: 'b6', clave: 'b6', nombre: 'vitamina B6', tipo: 'minimo', meta: { H: 1.3, M: 1.3 }, ul: 100, peso: 1 },
  { id: 'folato', clave: 'folato', nombre: 'folato', tipo: 'minimo', meta: { H: 400, M: 400 }, ul: null, peso: 2 },
  { id: 'b12', clave: 'b12', nombre: 'vitamina B12', tipo: 'minimo', meta: { H: 2.4, M: 2.4 }, ul: null, peso: 1 },
  { id: 'colina', clave: 'colina', nombre: 'colina', tipo: 'minimo', meta: { H: 550, M: 425 }, ul: 3500, peso: 1 },
  { id: 'calcio', clave: 'calcio', nombre: 'calcio', tipo: 'minimo', meta: { H: 1000, M: 1000 }, ul: 2500, peso: 2 },
  { id: 'hierro', clave: 'hierro', nombre: 'hierro', tipo: 'minimo', meta: { H: 8, M: 18 }, ul: 45, peso: 2 },
  { id: 'magnesio', clave: 'magnesio', nombre: 'magnesio', tipo: 'minimo', meta: { H: 420, M: 320 }, ul: null, peso: 1 },
  { id: 'fosforo', clave: 'fosforo', nombre: 'fósforo', tipo: 'minimo', meta: { H: 700, M: 700 }, ul: 4000, peso: 1 },
  { id: 'potasio', clave: 'potasio', nombre: 'potasio', tipo: 'minimo', meta: { H: 3400, M: 2600 }, ul: null, peso: 1 },
  { id: 'zinc', clave: 'zinc', nombre: 'zinc', tipo: 'minimo', meta: { H: 11, M: 8 }, ul: 40, peso: 1 },
  { id: 'selenio', clave: 'selenio', nombre: 'selenio', tipo: 'minimo', meta: { H: 55, M: 55 }, ul: 400, peso: 1 },
  { id: 'cobre', clave: 'cobre', nombre: 'cobre', tipo: 'minimo', meta: { H: 0.9, M: 0.9 }, ul: 10, peso: 1 },
  // EPA + DHA: 250 mg/día de media (EFSA; FAO/OMS), ≈ 2 raciones de pescado graso por semana.
  { id: 'ala', clave: 'ala', nombre: 'omega-3 vegetal (ALA)', tipo: 'minimo', meta: { H: 1.6, M: 1.1 }, ul: null, peso: 1 },
  { id: 'omega3', clave: 'omega3', nombre: 'omega-3 (EPA y DHA)', tipo: 'minimo', meta: { H: 0.25, M: 0.25 }, ul: null, peso: 1.5, semanal: true },
];

export const NUTRIENTS_DIA = NUTRIENTS.filter((n) => !n.semanal);

// perfil: perfilDe(persona) de targets.js, o solo el grupo de edad («51-70»).
export function metaDe(n, genero, K, perfil) {
  const m = metaEdad(n.clave, genero, perfil) ?? n.meta[genero];
  const v = typeof m === 'function' ? m(K) : m;
  return n.clave === 'prot' ? protConPeso(v, K, perfil) : v;
}

export const ulDe = (n, perfil) => (n.ul ? ulEdad(n.clave, perfil) ?? n.ul : n.ul);
export const maxDe = (n, perfil) => maxEdad(n.clave, perfil) ?? n.max;

// Variedad vegetal: plantas distintas en la semana (frutas, verduras, granos, legumbres, frutos secos y
// semillas). Solo cuenta en la nota de la semana.
export const VARIEDAD = { id: 'variedad', nombre: 'variedad de plantas', meta: 30, peso: 4 };

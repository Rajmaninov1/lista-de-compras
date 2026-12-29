// Reglas de salud (duras) de cada día y de cada semana, por persona. Metas de adultos (las mismas de
// data/nutrients.js), con las diferencias por edad de METAS_EDAD; no dependen de ningún menú de referencia.
//
// Día: cada mínimo al menos al 90 % de su meta (TOL_META); grasa total entre el 20 y el 35 % de
//   las kcal; grasa saturada por debajo del 10 % de las kcal.
// Semana: omega-3 (EPA + DHA) con media de al menos 250 mg/día (≈ 2 comidas de pescado graso);
//   los suplementos cuentan.

// Proteína: 28 % de las kcal en hombres y 29 % en mujeres (cota baja de las metas del hogar: 90 g con
//   1.230 kcal, 100 g con 1.400, 130 g con 1.850, 140 g con 2.000), con tope de 150 g y 115 g.
// Fibra: 16 g por 1.000 kcal, entre 25 y 38 g (25 g con 1.230–1.400 kcal, 30 g con 1.850–2.000).
// ALA (omega-3 vegetal): ingesta adecuada de 1,6 g (H) y 1,1 g (M): una cucharada de chía o linaza.
// Son las metas de la nota. Como regla dura (nivel intermedio, elegido por el hogar): proteína ≥ 25 %
// de las kcal (PROT_MIN) y fibra y el resto al 90 % de su meta.
export const META_PROT = { H: (K) => Math.max(56, Math.min(150, (0.28 * K) / 4)), M: (K) => Math.max(46, Math.min(115, (0.29 * K) / 4)) };
export const PROT_MIN = { H: (K) => Math.max(56, Math.min(135, (0.25 * K) / 4)), M: (K) => Math.max(46, Math.min(100, (0.25 * K) / 4)) };
// Grupos de edad y metas que cambian desde los 51 o los 71 años (ingestas de referencia DRI, EE. UU. y
// Canadá). Lo que no está aquí es igual que de 19 a 50.
export const EDADES = ['19-50', '51-70', '71+'];
export const EDAD_DEFECTO = '19-50';
const DESDE_51 = { hierro: { M: 8 }, calcio: { M: 1200 }, b6: { H: 1.7, M: 1.5 } };
const METAS_EDAD = {
  '51-70': DESDE_51,
  '71+': { ...DESDE_51, calcio: { H: 1200, M: 1200 }, vitD: { H: 20, M: 20 } },
};
const UL_EDAD = { '51-70': { calcio: 2000 }, '71+': { calcio: 2000, fosforo: 3000 } };
export const metaEdad = (clave, genero, edad) => METAS_EDAD[edad]?.[clave]?.[genero];
export const ulEdad = (clave, edad) => UL_EDAD[edad]?.[clave];
// Sal de cocina: 2 g por persona y día (≈ ⅓ de cucharadita, 39,3 % de sodio). Los alimentos del catálogo van sin
// sal; sin esto el sodio saldría irrealmente bajo.
export const SAL_COCINA = { g: 2, sodioMg: 786 };
export const META_FIBRA = (K) => Math.min(38, Math.max(25, (16 * K) / 1000));
export const BLOQUEO_MINIMOS = [
  { clave: 'prot', meta: PROT_MIN, tol: 1 },
  { clave: 'hierro', meta: { H: () => 8, M: () => 18 } },
  { clave: 'vitC', meta: { H: () => 90, M: () => 75 } },
  { clave: 'fibra', meta: { H: META_FIBRA, M: META_FIBRA } },
  { clave: 'ala', meta: { H: () => 1.6, M: () => 1.1 } },
  { clave: 'calcio', meta: { H: () => 1000, M: () => 1000 } },
  { clave: 'folato', meta: { H: () => 400, M: () => 400 } },
];

export const TOL_META = 0.90;
export const GRASA_MIN = 0.20;
export const GRASA_MAX = 0.35;
export const SAT_MAX = 0.10;
export const OMEGA3_SEMANA_G_DIA = 0.25;

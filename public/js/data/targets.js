// Reglas de salud (duras) de cada día y de cada semana, por persona. Metas de adultos de 19 a
// 50 años (las mismas de data/nutrients.js); no dependen de ningún menú de referencia.
//
// Día: cada mínimo al menos al 90 % de su meta (TOL_META); grasa total entre el 20 y el 35 % de
//   las kcal; grasa saturada por debajo del 10 % de las kcal.
// Semana: omega-3 (EPA + DHA) con media de al menos 250 mg/día (≈ 2 comidas de pescado graso);
//   los suplementos cuentan.

export const BLOQUEO_MINIMOS = [
  { clave: 'prot', meta: { H: (K) => Math.max(56, (0.15 * K) / 4), M: (K) => Math.max(46, (0.15 * K) / 4) } },
  { clave: 'hierro', meta: { H: () => 8, M: () => 18 } },
  { clave: 'vitC', meta: { H: () => 90, M: () => 75 } },
  { clave: 'fibra', meta: { H: (K) => (14 * K) / 1000, M: (K) => (14 * K) / 1000 } },
  { clave: 'calcio', meta: { H: () => 1000, M: () => 1000 } },
  { clave: 'folato', meta: { H: () => 400, M: () => 400 } },
];

export const TOL_META = 0.90;
export const GRASA_MIN = 0.20;
export const GRASA_MAX = 0.35;
export const SAT_MAX = 0.10;
export const OMEGA3_SEMANA_G_DIA = 0.25;

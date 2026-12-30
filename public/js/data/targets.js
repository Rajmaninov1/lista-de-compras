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
// Grupos de edad y metas que cambian con la edad (ingestas de referencia DRI, EE. UU. y Canadá). Lo que no
// está aquí es igual que de 19 a 50. EDADES: los grupos de adultos que se eligen sin la edad en años;
// GRUPOS: todos, también niños y adolescentes (de 4 a 18 años, con la edad en años).
export const EDADES = ['19-50', '51-70', '71+'];
export const GRUPOS = ['4-8', '9-13', '14-18', ...EDADES];
export const EDAD_DEFECTO = '19-50';
export const ANIOS_MIN = 4;
export const ANIOS_MAX = 100;
export const grupoDeAnios = (a) => (a < 9 ? '4-8' : a < 14 ? '9-13' : a < 19 ? '14-18' : a < 51 ? '19-50' : a < 71 ? '51-70' : '71+');
export const esMenor = (edad) => ['4-8', '9-13', '14-18'].includes(edad);
const ambos = (x) => ({ H: x, M: x });
const DESDE_51 = { hierro: { M: 8 }, calcio: { M: 1200 }, b6: { H: 1.7, M: 1.5 } };
const METAS_EDAD = {
  '4-8': {
    hierro: ambos(10), calcio: ambos(1000), vitC: ambos(25), folato: ambos(200), vitA: ambos(400), vitE: ambos(7),
    vitK: ambos(55), b1: ambos(0.6), b2: ambos(0.6), b3: ambos(8), b6: ambos(0.6), b12: ambos(1.2), colina: ambos(250),
    magnesio: ambos(130), fosforo: ambos(500), potasio: ambos(2300), zinc: ambos(5), selenio: ambos(30), cobre: ambos(0.44),
    ala: ambos(0.9),
  },
  '9-13': {
    hierro: ambos(8), calcio: ambos(1300), vitC: ambos(45), folato: ambos(300), vitA: ambos(600), vitE: ambos(11),
    vitK: ambos(60), b1: ambos(0.9), b2: ambos(0.9), b3: ambos(12), b6: ambos(1), b12: ambos(1.8), colina: ambos(375),
    magnesio: ambos(240), fosforo: ambos(1250), potasio: { H: 2500, M: 2300 }, zinc: ambos(8), selenio: ambos(40),
    cobre: ambos(0.7), ala: { H: 1.2, M: 1 },
  },
  '14-18': {
    hierro: { H: 11, M: 15 }, calcio: ambos(1300), vitC: { H: 75, M: 65 }, vitK: ambos(75), b1: { H: 1.2, M: 1 },
    b2: { H: 1.3, M: 1 }, b6: { H: 1.3, M: 1.2 }, colina: { H: 550, M: 400 }, magnesio: { H: 410, M: 360 },
    fosforo: ambos(1250), potasio: { H: 3000, M: 2300 }, zinc: { H: 11, M: 9 }, cobre: ambos(0.89),
  },
  '51-70': DESDE_51,
  '71+': { ...DESDE_51, calcio: { H: 1200, M: 1200 }, vitD: { H: 20, M: 20 } },
};
// Embarazo y lactancia (mujeres de 14 a 50 años). El ácido fólico del suplemento prenatal (SUPLEMENTO_PRENATAL)
// se cuenta siempre en estos estados; el hierro (27 mg en el embarazo) se pide a la comida: un suplemento de
// hierro lo indica el médico y, sumado a la comida, pasaría el máximo de 45 mg.
export const ESTADOS = ['embarazo1', 'embarazo2', 'embarazo3', 'lactancia'];
export const KCAL_ESTADO = { embarazo1: 0, embarazo2: 340, embarazo3: 452, lactancia: 330 };
const EMBARAZO = {
  hierro: ambos(27), folato: ambos(600), vitC: ambos(85), vitA: ambos(770), colina: ambos(450), b6: ambos(1.9),
  b12: ambos(2.6), zinc: ambos(11), selenio: ambos(60), cobre: ambos(1), magnesio: ambos(350), ala: ambos(1.4),
  potasio: ambos(2900), b1: ambos(1.4), b2: ambos(1.4), b3: ambos(18), vitK: ambos(90), omega3: ambos(0.35),
};
const METAS_ESTADO = {
  embarazo1: EMBARAZO, embarazo2: EMBARAZO, embarazo3: EMBARAZO,
  lactancia: {
    hierro: ambos(9), folato: ambos(500), vitC: ambos(120), vitA: ambos(1300), colina: ambos(550), b6: ambos(2),
    b12: ambos(2.8), zinc: ambos(12), selenio: ambos(70), cobre: ambos(1.3), magnesio: ambos(320), ala: ambos(1.3),
    potasio: ambos(2800), b1: ambos(1.4), b2: ambos(1.6), b3: ambos(17), vitE: ambos(19), vitK: ambos(90), omega3: ambos(0.35),
  },
};
// Suplemento prenatal que se cuenta en embarazo y lactancia: 400 µg de ácido fólico (680 µg DFE).
export const SUPLEMENTO_PRENATAL = { folato: 680 };
const UL_EDAD = {
  '4-8': { vitC: 650, vitD: 75, b6: 40, hierro: 40, colina: 1000, fosforo: 3000, zinc: 12, selenio: 150, cobre: 3 },
  '9-13': { vitC: 1200, b6: 60, calcio: 3000, hierro: 40, colina: 2000, zinc: 23, selenio: 280, cobre: 5 },
  '14-18': { vitC: 1800, b6: 80, calcio: 3000, colina: 3000, zinc: 34, cobre: 8 },
  '51-70': { calcio: 2000 }, '71+': { calcio: 2000, fosforo: 3000 },
};
// Sodio: límite más bajo en niños (reducción del riesgo crónico, DRI 2019).
const MAX_EDAD = { '4-8': { sodio: 1500 }, '9-13': { sodio: 1800 } };

// Perfil de metas de una persona: grupo de edad, estado (embarazo o lactancia) y meta de proteína por
// peso (g/día, para quien entrena). Las funciones de metas aceptan también solo el grupo («51-70»).
export function perfilDe(p) {
  const edad = GRUPOS.includes(p?.edad) ? p.edad : EDAD_DEFECTO;
  const estado = p?.genero === 'M' && ESTADOS.includes(p.estado) ? p.estado : null;
  const protG = p?.protPorKg > 0 && p?.peso > 0 ? p.protPorKg * p.peso : null;
  return { edad, estado, protG };
}
const perfilDeArg = (x) => (typeof x === 'string' || x == null ? { edad: x ?? EDAD_DEFECTO, estado: null, protG: null } : x);
export const metaEdad = (clave, genero, perfil) => {
  const pf = perfilDeArg(perfil);
  return (pf.estado && METAS_ESTADO[pf.estado]?.[clave]?.[genero]) ?? METAS_EDAD[pf.edad]?.[clave]?.[genero];
};
export const ulEdad = (clave, perfil) => UL_EDAD[perfilDeArg(perfil).edad]?.[clave];
export const maxEdad = (clave, perfil) => MAX_EDAD[perfilDeArg(perfil).edad]?.[clave];
// Proteína con meta por peso: la mayor entre la de las kcal y la del peso, sin pasar del 33 % de las kcal.
export function protConPeso(base, K, perfil) {
  const { protG } = perfilDeArg(perfil);
  return protG ? Math.max(base, Math.min(protG, (0.33 * K) / 4)) : base;
}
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

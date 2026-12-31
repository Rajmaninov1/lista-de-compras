// Calculadora de calorías de una persona (sugerencia; las kcal de Ajustes siguen siendo las que mandan).
// Adultos (19+): Mifflin-St Jeor × nivel de actividad. Niños y adolescentes (4–18): energía estimada
// del IOM (2005). Embarazo y lactancia suman lo de KCAL_ESTADO. Objetivo de peso: bajar −15 %, subir
// +10 % (solo adultos fuera del embarazo y la lactancia). Se redondea a 50 kcal.

import { KCAL_ESTADO, perfilDe, esMenor } from '../data/targets.js';

export const ACTIVIDADES = ['sedentaria', 'ligera', 'moderada', 'alta', 'muy_alta'];
export const ACTIVIDAD_DEFECTO = 'ligera';
export const ACTIVIDAD_NOMBRE = {
  sedentaria: 'Sedentaria (casi sin ejercicio)',
  ligera: 'Ligera (ejercicio 1 a 3 días)',
  moderada: 'Moderada (ejercicio 3 a 5 días)',
  alta: 'Alta (ejercicio 6 o 7 días)',
  muy_alta: 'Muy alta (trabajo físico o doble sesión)',
};
export const OBJETIVOS = ['mantener', 'bajar', 'subir'];
export const OBJETIVO_NOMBRE = { mantener: 'Mantener', bajar: 'Bajar', subir: 'Subir' };
const FACTOR_OBJETIVO = { mantener: 1, bajar: 0.85, subir: 1.1 };

const PAL_ADULTO = { sedentaria: 1.2, ligera: 1.375, moderada: 1.55, alta: 1.725, muy_alta: 1.9 };
// Coeficiente de actividad física del IOM para 3 a 18 años (sedentario, poco activo, activo, muy activo).
const PA_MENOR = {
  H: { sedentaria: 1, ligera: 1.13, moderada: 1.26, alta: 1.42, muy_alta: 1.42 },
  M: { sedentaria: 1, ligera: 1.16, moderada: 1.31, alta: 1.56, muy_alta: 1.56 },
};

// ¿Puede la persona tener objetivo de bajar o subir? No en niños, adolescentes, embarazo ni lactancia.
export const admiteObjetivo = (p) => !esMenor(perfilDe(p).edad) && !perfilDe(p).estado;

// Kcal sugeridas, o null si faltan la edad en años, el peso o la estatura.
// Devuelve { kcal, base } (base: antes del embarazo o la lactancia y del objetivo).
export function kcalSugeridas(p) {
  const { anios: a, peso: w, estatura: hcm } = p;
  if (!(a > 0 && w > 0 && hcm > 0)) return null;
  const act = PAL_ADULTO[p.actividad] ? p.actividad : ACTIVIDAD_DEFECTO;
  let base;
  if (a < 19) {
    const pa = PA_MENOR[p.genero][act];
    const hm = hcm / 100;
    base = p.genero === 'H'
      ? 88.5 - 61.9 * a + pa * (26.7 * w + 903 * hm) + (a < 9 ? 20 : 25)
      : 135.3 - 30.8 * a + pa * (10 * w + 934 * hm) + (a < 9 ? 20 : 25);
  } else {
    const mb = 10 * w + 6.25 * hcm - 5 * a + (p.genero === 'H' ? 5 : -161);
    base = mb * PAL_ADULTO[act];
  }
  const { estado } = perfilDe(p);
  let k = base + (estado ? KCAL_ESTADO[estado] : 0);
  if (admiteObjetivo(p)) k *= FACTOR_OBJETIVO[p.objetivo] ?? 1;
  return { kcal: Math.round(k / 50) * 50, base: Math.round(base) };
}

// Talla (cm) y peso (kg) medianos de la OMS por edad (4 a 18 años), para estimar las kcal de un niño o
// adolescente cuando no se pusieron su peso ni su estatura.
const MEDIANA_OMS = {
  H: [[103, 16.3], [110, 18.4], [116, 20.6], [122, 22.9], [128, 25.4], [133, 28.1], [138, 31.2], [143, 35.0], [149, 39.6], [156, 45.0], [163, 50.8], [169, 56.5], [173, 60.8], [175, 64.4], [176, 66.9]],
  M: [[102, 16.1], [109, 18.2], [115, 20.2], [121, 22.4], [127, 25.0], [133, 28.2], [138, 31.9], [145, 36.1], [151, 41.0], [156, 45.8], [159, 49.4], [161, 52.0], [162, 53.5], [163, 54.4], [163, 55.0]],
};

// Kcal de referencia para un niño o adolescente (4 a 18 años) sin peso ni estatura: la misma fórmula del
// IOM con la talla y el peso medianos de su edad. null para adultos o sin la edad en años.
export function kcalReferencia(p) {
  if (!(p.anios >= 4 && p.anios <= 18) || p.genero !== 'H' && p.genero !== 'M') return null;
  const [estatura, peso] = MEDIANA_OMS[p.genero][p.anios - 4];
  return kcalSugeridas({ ...p, peso, estatura })?.kcal ?? null;
}

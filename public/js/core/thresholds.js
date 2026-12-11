// Umbrales de bloqueo por persona, relativos a las semanas de referencia (§5.4, §14.1).
// Se usan las dos semanas (menú del PDF y menú variado), así los umbrales no dependen
// del ajuste «Menú inicial» y los dos menús iniciales son válidos por construcción.

import { BLOQUEO_MINIMOS, GRASA_MAX, TOL_META, TOL_REF, TOL_GRASA } from '../data/targets.js';
import { DIAS, defaultDay, diaInicial } from './menu.js';
import { nutrientesDia } from './nutrition.js';
import { acotarKcal } from './portions.js';

const cache = new Map();

export const claveP = (p) => `${p.genero}|${acotarKcal(p.kcal)}|${p.suplementos ? 1 : 0}`;

export const fraccionGrasa = (v) => (v.kcal > 0 ? (9 * v.grasa) / v.kcal : 0);

export const semanaPDF = () => DIAS.map((d) => [d, defaultDay(d)]);
export const semanaVariada = () => DIAS.map((d) => [d, diaInicial(d, 'variado')]);

// Umbrales a partir de una lista de días de referencia [[dia, day], …].
export function calcularUmbrales(persona, referencia) {
  const K = acotarKcal(persona.kcal);
  const vs = referencia.map(([d, day]) => nutrientesDia(day, d, persona));
  const min = {};
  for (const b of BLOQUEO_MINIMOS) {
    const refMin = Math.min(...vs.map((v) => v[b.clave]));
    min[b.clave] = Math.min(b.meta[persona.genero](K) * TOL_META, refMin * TOL_REF);
  }
  const refMax = Math.max(...vs.map(fraccionGrasa));
  return { min, grasaMax: Math.max(GRASA_MAX, refMax * TOL_GRASA) };
}

export function umbrales(persona) {
  const key = claveP(persona);
  if (cache.has(key)) return cache.get(key);
  const u = calcularUmbrales(persona, [...semanaPDF(), ...semanaVariada()]);
  cache.set(key, u);
  return u;
}

export function cumpleCon(v, u) {
  for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) return false;
  return fraccionGrasa(v) <= u.grasaMax;
}

export function cumple(v, persona) {
  return cumpleCon(v, umbrales(persona));
}

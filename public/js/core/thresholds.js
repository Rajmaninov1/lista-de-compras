// Umbrales de bloqueo por persona, relativos al plan del PDF (§5.4).

import { BLOQUEO_MINIMOS, GRASA_MAX, TOL_META, TOL_REF, TOL_GRASA } from '../data/targets.js';
import { DIAS, defaultDay } from './menu.js';
import { nutrientesDia } from './nutrition.js';
import { acotarKcal } from './portions.js';

const cache = new Map();

export const claveP = (p) => `${p.genero}|${acotarKcal(p.kcal)}|${p.suplementos ? 1 : 0}`;

export const fraccionGrasa = (v) => (v.kcal > 0 ? (9 * v.grasa) / v.kcal : 0);

export function umbrales(persona) {
  const key = claveP(persona);
  if (cache.has(key)) return cache.get(key);
  const K = acotarKcal(persona.kcal);
  const semana = DIAS.map((d) => nutrientesDia(defaultDay(d), d, persona));
  const min = {};
  for (const b of BLOQUEO_MINIMOS) {
    const refMin = Math.min(...semana.map((v) => v[b.clave]));
    min[b.clave] = Math.min(b.meta[persona.genero](K) * TOL_META, refMin * TOL_REF);
  }
  const refMax = Math.max(...semana.map(fraccionGrasa));
  const grasaMax = Math.max(GRASA_MAX, refMax * TOL_GRASA);
  const u = { min, grasaMax };
  cache.set(key, u);
  return u;
}

export function cumple(v, persona) {
  const u = umbrales(persona);
  for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) return false;
  return fraccionGrasa(v) <= u.grasaMax;
}

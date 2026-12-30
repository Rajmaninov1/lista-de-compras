// Reglas de salud duras por persona (data/targets.js): mínimos del día, grasa y grasa saturada.
// El omega-3 se exige sobre la media de la semana (cumpleSemana).

import { BLOQUEO_MINIMOS, TOL_META, GRASA_MIN, GRASA_MAX, SAT_MAX, OMEGA3_SEMANA_G_DIA, metaEdad, perfilDe, protConPeso } from '../data/targets.js';
import { acotarKcal } from './portions.js';

const cache = new Map();

export const claveP = (p) => { const f = perfilDe(p); return `${p.genero}|${acotarKcal(p.kcal)}|${p.suplementos ? 1 : 0}|${f.edad}|${f.estado ?? ''}|${f.protG ?? ''}|${p.excluye?.join(',') ?? ''}`; };

export const fraccionGrasa = (v) => (v.kcal > 0 ? (9 * v.grasa) / v.kcal : 0);
export const fraccionSat = (v) => (v.kcal > 0 ? (9 * v.grasaSat) / v.kcal : 0);

export function calcularUmbrales(persona) {
  const K = acotarKcal(persona.kcal);
  const min = {};
  const pf = perfilDe(persona);
  for (const b of BLOQUEO_MINIMOS) {
    // La proteína es una regla de las kcal (PROT_MIN): no cambia con la edad; sí con la meta por peso.
    let m = b.clave === 'prot' ? b.meta[persona.genero](K) : metaEdad(b.clave, persona.genero, pf) ?? b.meta[persona.genero](K);
    if (b.clave === 'prot') m = protConPeso(m, K, pf) === m ? m : Math.max(m, 0.9 * protConPeso(m, K, pf));
    min[b.clave] = m * (b.tol ?? TOL_META);
  }
  return { min, grasaMin: GRASA_MIN, grasaMax: GRASA_MAX, satMax: SAT_MAX };
}

export function umbrales(persona) {
  const key = claveP(persona);
  if (!cache.has(key)) cache.set(key, calcularUmbrales(persona));
  return cache.get(key);
}

// Qué regla del día falla (o [] si cumple): ['hierro', 'grasa alta', …].
export function fallos(v, u) {
  const out = [];
  for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) out.push(k);
  const fg = fraccionGrasa(v);
  if (fg > u.grasaMax) out.push('grasa alta');
  if (fg < u.grasaMin) out.push('grasa baja');
  if (fraccionSat(v) > u.satMax) out.push('grasa saturada');
  return out;
}

export const cumpleCon = (v, u) => fallos(v, u).length === 0;

export function cumple(v, persona) {
  return cumpleCon(v, umbrales(persona));
}

// Regla semanal: media diaria de omega-3 (vectores diarios de una persona).
export function cumpleSemana(vs) {
  return vs.reduce((s, v) => s + v.omega3, 0) / vs.length >= OMEGA3_SEMANA_G_DIA;
}

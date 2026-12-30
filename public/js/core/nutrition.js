// Suma de nutrientes por persona y día, con caché (§7 «Rendimiento»).

import { FOOD, NUTRIENT_KEYS, SUPLEMENTOS } from '../data/foods.js';
import { SAL_COCINA, SUPLEMENTO_PRENATAL, perfilDe } from '../data/targets.js';
import { COMIDAS, claveComida } from './menu.js';
import { porcionesComida, objetivo, acotarKcal, clavePorciones } from './portions.js';
import { diaDePersona, sinExclusiones } from './persona-dia.js';

const cache = new Map();
const MAX_CACHE = 50000;

export function vacio() {
  const v = {};
  for (const k of NUTRIENT_KEYS) v[k] = 0;
  return v;
}

export function sumar(a, b) {
  const v = {};
  for (const k of NUTRIENT_KEYS) v[k] = a[k] + b[k];
  return v;
}

export function nutrientesDeItems(porciones) {
  const v = vacio();
  for (const p of porciones) {
    const n = FOOD[p.food].por100;
    for (const k of NUTRIENT_KEYS) v[k] += (p.g * n[k]) / 100;
  }
  return v;
}

// Nutrientes de una comida para una persona (cacheada por género, K, comida, T y selección).
// escala: { [foodId]: k } de envases.js, opcional.
export function nutrientesComida(comida, day0, dia, persona0, escala = null) {
  const day = diaDePersona(day0, dia, persona0).day; // lo que no come, cambiado (persona-dia.js)
  const persona = sinExclusiones(persona0);
  const K = acotarKcal(persona.kcal);
  const T = objetivo(comida, dia, persona.genero, K);
  const ek = escala ? Object.entries(escala).map(([f, k]) => `${f}:${k.toFixed(6)}`).join(',') : '';
  // El desayuno depende también del almuerzo y la cena (equilibrio del día en portions.js).
  const sel = comida === 'desayuno' ? COMIDAS.map((c) => claveComida(c, day)).join('/') : claveComida(comida, day);
  const key = `${comida}|${clavePorciones(persona)}|${T.toFixed(6)}|${dia}|${sel}|${ek}`;
  let v = cache.get(key);
  if (!v) {
    v = nutrientesDeItems(porcionesComida(comida, day, dia, persona, escala));
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, v);
  }
  return v;
}

export function aporteSuplementos(persona) {
  const v = vacio();
  if (persona.suplementos) {
    for (const s of SUPLEMENTOS) for (const [k, x] of Object.entries(s.aporta)) v[k] += x;
  }
  // Embarazo y lactancia: el ácido fólico del suplemento prenatal.
  if (perfilDe(persona).estado) for (const [k, x] of Object.entries(SUPLEMENTO_PRENATAL)) v[k] += x;
  return v;
}

// Nutrientes del día para una persona (tres comidas + suplementos + sal de cocina).
// escalas: { [comida]: { [foodId]: k } } de envases.js, opcional.
export function nutrientesDia(day, dia, persona, escalas = null) {
  const v = aporteSuplementos(persona); // objeto nuevo: se suma en él (las comidas vienen de la caché)
  for (const c of COMIDAS) {
    const n = nutrientesComida(c, day, dia, persona, escalas?.[c] ?? null);
    for (const k of NUTRIENT_KEYS) v[k] += n[k];
  }
  v.sodio += SAL_COCINA.sodioMg;
  return v;
}

export function limpiarCache() {
  cache.clear();
}

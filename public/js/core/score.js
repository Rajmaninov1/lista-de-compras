// Calificación (§7A). Las notas se calculan sin redondear; solo se redondean al mostrarse.

import { NUTRIENTS, NUTRIENTS_DIA, metaDe } from '../data/nutrients.js';
import { DIAS } from './menu.js';
import { nutrientesDia, vacio, sumar } from './nutrition.js';
import { escalasEnvase } from './envases.js';
import { acotarKcal } from './portions.js';
import { NUTRIENT_KEYS } from '../data/foods.js';

const ORDEN = Object.fromEntries(NUTRIENTS.map((n, i) => [n.id, i]));
const pct = (v, clave, factor) => (v.kcal > 0 ? (100 * factor * v[clave]) / v.kcal : 0);

// Subpuntaje s ∈ [0, 1] y dirección ('bajo' | 'alto' | null) de un nutriente.
export function subpuntaje(n, v, genero, K) {
  switch (n.tipo) {
    case 'objetivo': {
      const d = Math.abs(v.kcal - K) / K;
      const s = d <= 0.05 ? 1 : Math.max(0, 1 - (d - 0.05) / 0.2);
      return { s, dir: v.kcal < K ? 'bajo' : 'alto' };
    }
    case 'minimo': {
      const val = v[n.clave];
      if (n.ul && val > n.ul) return { s: Math.max(0, 1 - (val - n.ul) / n.ul), dir: 'alto' };
      return { s: Math.min(1, val / metaDe(n, genero, K)), dir: 'bajo' };
    }
    case 'rango': {
      const p = pct(v, n.clave, n.factor);
      const [a, b] = n.rango;
      if (p < a) return { s: Math.max(0, 1 - (a - p) / 15), dir: 'bajo' };
      if (p > b) return { s: Math.max(0, 1 - (p - b) / 15), dir: 'alto' };
      return { s: 1, dir: null };
    }
    case 'maximo': {
      const val = n.maxPct !== undefined ? pct(v, n.clave, n.factor) : v[n.clave];
      const lim = n.maxPct !== undefined ? n.maxPct : n.max;
      return { s: val <= lim ? 1 : Math.max(0, 1 - (val - lim) / lim), dir: 'alto' };
    }
    default: throw new Error(`tipo desconocido ${n.tipo}`);
  }
}

// Nota de una persona a partir de su vector diario (o medio). semanal: incluir también los
// nutrientes que se califican en la semana (v es entonces la media semanal).
export function notaPersona(v, persona, { semanal = false } = {}) {
  const K = acotarKcal(persona.kcal);
  let num = 0; let den = 0;
  const subs = [];
  for (const n of semanal ? NUTRIENTS : NUTRIENTS_DIA) {
    const { s, dir } = subpuntaje(n, v, persona.genero, K);
    num += n.peso * s; den += n.peso;
    subs.push({ id: n.id, nombre: n.nombre, peso: n.peso, s, dir });
  }
  return { nota: (100 * num) / den, subs };
}

// Listas «Bajo en / Alto en» a partir de los subpuntajes de varias personas.
export function listas(subsPorPersona, max) {
  const res = {};
  for (const dir of ['bajo', 'alto']) {
    const acum = new Map();
    for (const subs of subsPorPersona) {
      const porNombre = new Map(); // dedup por persona: menor s en esa dirección
      for (const x of subs) {
        if (x.dir !== dir || x.s >= 0.9) continue;
        const prev = porNombre.get(x.nombre);
        if (!prev || x.s < prev.s) porNombre.set(x.nombre, x);
      }
      for (const [nombre, x] of porNombre) {
        const a = acum.get(nombre) || { nombre, w: 0, orden: ORDEN[x.id] };
        a.w += x.peso * (1 - x.s);
        a.orden = Math.min(a.orden, ORDEN[x.id]);
        acum.set(nombre, a);
      }
    }
    res[dir] = [...acum.values()].sort((a, b) => b.w - a.w || a.orden - b.orden).slice(0, max).map((a) => a.nombre);
  }
  return res;
}

function detallePersona(v, p) {
  const { nota, subs } = notaPersona(v, p);
  const l = listas([subs], 2);
  return { id: p.id, nombre: p.nombre, genero: p.genero, kcal: p.kcal, nota, subs, bajo: l.bajo, alto: l.alto };
}

// Nota de un día para el hogar.
export function notaDia(day, dia, hogar) {
  const esc = escalasEnvase(day, dia, hogar);
  const personas = hogar.map((p) => detallePersona(nutrientesDia(day, dia, p, esc), p));
  const nota = personas.reduce((s, x) => s + x.nota, 0) / personas.length;
  const l = listas(personas.map((x) => x.subs), 3);
  return { nota, personas, bajo: l.bajo, alto: l.alto };
}

// Solo el número (para recomendaciones: barato y sin listas).
export function valorNotaDia(day, dia, hogar) {
  let s = 0;
  const esc = escalasEnvase(day, dia, hogar);
  for (const p of hogar) s += notaPersona(nutrientesDia(day, dia, p, esc), p).nota;
  return s / hogar.length;
}

const PESO_DIA = NUTRIENTS_DIA.reduce((s, n) => s + n.peso, 0);
const SEMANALES = NUTRIENTS.filter((n) => n.semanal);
const PESO_SEMANAL = SEMANALES.reduce((s, n) => s + n.peso, 0);

// Nota de la semana por persona: media de sus 7 notas diarias combinada con los nutrientes
// semanales (omega-3) calificados sobre la media de la semana, cada uno con su peso.
// Listas sobre medias semanales de nutrientes.
export function notaSemana(dias, hogar) {
  const notasDia = DIAS.map((d) => notaDia(dias[d], d, hogar));
  const escs = Object.fromEntries(DIAS.map((d) => [d, escalasEnvase(dias[d], d, hogar)]));
  const personas = hogar.map((p, i) => {
    let tot = vacio();
    for (const d of DIAS) tot = sumar(tot, nutrientesDia(dias[d], d, p, escs[d]));
    const media = {};
    for (const k of NUTRIENT_KEYS) media[k] = tot[k] / DIAS.length;
    const { subs } = notaPersona(media, p, { semanal: true });
    const l = listas([subs], 2);
    const mediaDias = notasDia.reduce((s, x) => s + x.personas[i].nota, 0) / DIAS.length;
    const sem = subs.filter((x) => SEMANALES.some((n) => n.id === x.id)).reduce((s, x) => s + x.peso * x.s, 0);
    const notaP = ((mediaDias / 100) * PESO_DIA + sem) / (PESO_DIA + PESO_SEMANAL) * 100;
    return { id: p.id, nombre: p.nombre, genero: p.genero, kcal: p.kcal, nota: notaP, subs, bajo: l.bajo, alto: l.alto };
  });
  const nota = personas.reduce((s, x) => s + x.nota, 0) / personas.length;
  const l = listas(personas.map((x) => x.subs), 3);
  return { nota, notasDia, personas, bajo: l.bajo, alto: l.alto };
}

export function mostrar(nota) {
  const n = Math.floor(nota + 0.5);
  const letra = n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : n >= 60 ? 'D' : 'E';
  return { numero: n, letra };
}

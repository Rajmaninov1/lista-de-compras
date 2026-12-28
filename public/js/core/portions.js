// Porciones por persona (§6).

import { FOOD, gramos } from '../data/foods.js';
import { itemsDe, defaultDay, esComidaPorDefecto } from './menu.js';

export const K0 = { H: 1900, M: 1230 };
export const KCAL_MIN = 1200;
export const KCAL_MAX = 3000;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const acotarKcal = (K) => clamp(K, KCAL_MIN, KCAL_MAX);

function kcalDe(foodId, g) {
  return (g * FOOD[foodId].por100.kcal) / 100;
}

export function kcalBase(items, genero) {
  return items.reduce((s, it) => s + kcalDe(it.food, gramos(FOOD[it.food], it[genero])), 0);
}

const defaultKcalCache = new Map();
// Objetivo T de una comida (§6.3): kcal base del menú del PDF de esa comida y ese día × r.
export function objetivo(comida, dia, genero, K) {
  const key = `${comida}|${dia}|${genero}`;
  if (!defaultKcalCache.has(key)) defaultKcalCache.set(key, kcalBase(itemsDe(comida, defaultDay(dia)), genero));
  return defaultKcalCache.get(key) * (acotarKcal(K) / K0[genero]);
}

// Factores de escala por rol (§6.4–6.5).
export function factores(items, genero, K, T) {
  const r = acotarKcal(K) / K0[genero];
  let F = 0; let P = 0; let E = 0;
  for (const it of items) {
    const f = FOOD[it.food];
    const k = kcalDe(it.food, gramos(f, it[genero]));
    if (f.rol === 'fijo') F += k; else if (f.rol === 'proteico') P += k; else E += k;
  }
  let fF = 1;
  let p = clamp(Math.sqrt(r), 0.7, 1.6);
  let e;
  let corta = false;
  if (E > 0) {
    e = (T - F * fF - P * p) / E;
    if (e >= 5) { e = 5; corta = true; } else if (e < 0) e = 0;
  } else { e = 1; corta = true; }
  if (corta) {
    const falta = T - (F * fF + P * p + E * e);
    if (falta > 0 && F > 0) fF = clamp(1 + falta / F, 1, 1.5);
  } else if (e === 0) {
    const sobra = F * fF + P * p - T;
    if (sobra > 0 && P > 0) p = Math.max(0.5, Math.min(p, (T - F * fF) / P));
  }
  return { fijo: fF, proteico: p, energetico: e };
}

const ROUND = (x, step) => Math.round(x / step) * step;

// Peso en crudo de una porción de un alimento que se cocina: el mismo factor que usa la lista de
// compras (arroz, pasta y legumbres en seco; carnes crudas; el pernil, con hueso). Las mezclas de
// verduras cocidas pesan casi lo mismo crudas y limpias.
export function gramosCrudos(food, g) {
  const c = food.compra;
  return food.forma === 'cocido' && !c.partes && c.factor ? g * c.factor : g;
}

// Mínimos servibles del almuerzo (pedido del hogar): con kcal bajas, el reparto por roles podía dejar
// 4 g de arepa o 26 g de pechuga. Se sube el carbohidrato y la carne o el pescado hasta un plato que
// se pueda servir, y se descuenta lo añadido del aceite y luego de la legumbre, sin bajar de sus
// propios mínimos (la legumbre queda alta: es la fuente de hierro del almuerzo). Lo que no cabe
// sube un poco las kcal del día.
export const MINIMOS_ALMUERZO = { carboKcal: 110, carneG: { H: 90, M: 60 }, huevoU: 1, legumbreG: 110, aceiteG: 3 };
const LEGUMBRES = new Set(['lentejas', 'frijoles', 'garbanzos', 'arveja']);
const ACOMPANAMIENTOS = new Set(['aguacate', 'salsa_tomate']);
const kcalG = (id) => FOOD[id].por100.kcal / 100;
const tipoAlmuerzo = (id) => {
  if (id === 'aceite') return 'aceite';
  if (LEGUMBRES.has(id)) return 'legumbre';
  if (ACOMPANAMIENTOS.has(id)) return null;
  const { rol } = FOOD[id];
  return rol === 'proteico' ? 'carne' : rol === 'energetico' ? 'carbo' : null;
};

// Devuelve true si cambió algo.
function minimosAlmuerzo(filas, genero) {
  const M = MINIMOS_ALMUERZO;
  const antes = filas.map((x) => x.g);
  const de = (t) => filas.filter((x) => tipoAlmuerzo(x.food) === t);
  let extra = 0;
  const carbos = de('carbo');
  const kc = carbos.reduce((s, x) => s + x.g * kcalG(x.food), 0);
  if (carbos.length && kc < M.carboKcal) {
    // Se reparte en la misma proporción de kcal (o a partes iguales si quedó en cero).
    for (const x of carbos) {
      const parte = kc > 0 ? (x.g * kcalG(x.food)) / kc : 1 / carbos.length;
      const g = (M.carboKcal * parte) / kcalG(x.food);
      extra += (g - x.g) * kcalG(x.food); x.g = g;
    }
  }
  for (const x of de('carne')) {
    const min = x.food === 'huevo' ? M.huevoU * FOOD.huevo.gPorUnidad : M.carneG[genero];
    if (x.g < min) { extra += (min - x.g) * kcalG(x.food); x.g = min; }
  }
  for (const [t, min] of [['aceite', M.aceiteG], ['legumbre', M.legumbreG]]) {
    for (const x of de(t)) {
      if (extra <= 0) break;
      const quita = Math.min(extra, Math.max(0, x.g - min) * kcalG(x.food));
      x.g -= quita / kcalG(x.food); extra -= quita;
    }
  }
  return filas.some((x, i) => Math.abs(x.g - antes[i]) > 1e-9);
}

// Porciones de una comida para una persona.
// Devuelve [{ food, g, q }] con g en gramos sin redondear y q la cantidad mostrada.
// escala: { [foodId]: k } de envases.js (latas enteras para el hogar), opcional.
export function porcionesComida(comida, day, dia, persona, escala = null) {
  const { genero, kcal: K } = persona;
  const items = itemsDe(comida, day);
  const exacto = acotarKcal(K) === K0[genero] && esComidaPorDefecto(comida, day, dia);
  const T = objetivo(comida, dia, genero, K);
  const fac = exacto ? { fijo: 1, proteico: 1, energetico: 1 } : factores(items, genero, K, T);
  const filas = [];
  for (const it of items) {
    const food = FOOD[it.food];
    const g0 = gramos(food, it[genero]);
    if (g0 <= 0) continue;
    const k = escala?.[it.food] ?? 1;
    filas.push({ it, food: it.food, k, g: g0 * fac[food.rol] * k });
  }
  // El menú del PDF con K = K₀ se muestra tal cual (cantidades exactas del plan).
  if (comida === 'almuerzo' && !exacto) minimosAlmuerzo(filas, genero);
  const out = [];
  for (const { it, k, g } of filas) {
    const food = FOOD[it.food];
    const base = it[genero];
    let q;
    if (exacto && k === 1) q = { ...base };
    else if (base.u !== undefined) {
      const unidad = base.tam ? food.tamanos[base.tam] : food.gPorUnidad;
      q = { u: ROUND(g / unidad, 0.5), ...(base.tam ? { tam: base.tam } : {}) };
    } else {
      const step = food.gran === 0.5 ? 5 : food.gran;
      q = { g: Math.max(step, ROUND(g, step)) };
    }
    out.push({ food: it.food, g, q, exacto });
  }
  return out;
}

// Envases de un solo uso (latas de sardinas, atún): al abrirse se consumen en esa comida, así que
// la porción del hogar se ajusta a latas enteras cuando basta con cambiarla como mucho un 10 %.
// escalas = { [comida]: { [foodId]: k } }, con k el factor que multiplica la porción de cada persona.

import { FOOD } from '../data/foods.js';
import { ITEM } from '../data/purchase.js';
import { COMIDAS, claveComida } from './menu.js';
import { porcionesComida, reparto, ACEITE_POR_G, pesoConAceite } from './portions.js';
import { nutrientesDia } from './nutrition.js';
import { cumple, claveP, fallos, umbrales } from './thresholds.js';
import { presentaciones, combosCercanos } from './combos.js';
import { enCasa, claveFuera } from './household.js';

export const MARGEN_ENVASE = 0.10;
export const SIN_ESCALAS = Object.freeze({});

const esUnUso = (foodId) => {
  const c = FOOD[foodId].compra;
  return !c.partes && ITEM[c.item].unUso === true;
};

// Uso total del hogar (en peso de compra) de cada alimento de un solo uso en una comida.
function usosComida(comida, day, dia, hogar) {
  const tot = {};
  for (const p of hogar) {
    if (!enCasa(p, dia, comida)) continue; // come fuera: su porción no abre latas
    for (const x of porcionesComida(comida, day, dia, p)) {
      if (esUnUso(x.food)) tot[x.food] = (tot[x.food] || 0) + x.g * (FOOD[x.food].compra.factor ?? 1);
    }
  }
  return tot;
}

// Candidatos a latas enteras (combinando tamaños), del cambio más pequeño al más grande,
// dentro del margen: [{ latas, T, k, partes }].
export function candidatosEnvase(total, lista) {
  const ls = Array.isArray(lista) ? lista : [{ cantidad: lista, nombre: '', plural: '' }];
  return combosCercanos(total, ls, MARGEN_ENVASE).map((c) => {
    const k = c.T / total;
    return { latas: c.n, T: c.T, k: Math.abs(k - 1) < 1e-9 ? 1 : k, partes: c.partes };
  });
}

const valido = (day, dia, hogar, esc) => hogar.every((p) => cumple(nutrientesDia(day, dia, p, esc), p));

// Caché: el resultado depende de las tres comidas, del hogar y del reparto (vía las porciones).
const cacheEscalas = new Map();
export function escalasEnvase(day, dia, hogar) {
  const r = reparto();
  const key = `${dia}|${COMIDAS.map((c) => claveComida(c, day)).join('/')}|${hogar.map((p) => `${claveP(p)}~${claveFuera(p, dia)}`).join(',')}|${r.desayuno},${r.almuerzo},${r.cena}`;
  let esc = cacheEscalas.get(key);
  if (!esc) {
    esc = calcularEscalas(day, dia, hogar);
    if (cacheEscalas.size > 50000) cacheEscalas.clear();
    cacheEscalas.set(key, esc);
  }
  return esc;
}

function calcularEscalas(day, dia, hogar) {
  let esc = SIN_ESCALAS;
  for (const c of COMIDAS) {
    for (const [food, total] of Object.entries(usosComida(c, day, dia, hogar))) {
      const lista = presentaciones(ITEM[FOOD[food].compra.item]);
      for (const { k } of candidatosEnvase(total, lista)) {
        if (k === 1) break;
        const prueba = { ...esc, [c]: { ...(esc[c] || {}), [food]: k } };
        // Bajar o subir la porción no puede descuadrar el día.
        if (valido(day, dia, hogar, prueba)) { esc = prueba; break; }
      }
    }
  }
  // Aceite: el total del hogar (la suma de lo calculado para cada uno) se reparte en proporción a lo
  // que cada plato tiene que se cocina con aceite. Solo si a nadie le añade una regla incumplida del día
  // (si alguien ya incumplía una, puede seguir igual o mejorar).
  const fallosDe = (e) => hogar.map((p) => new Set(fallos(nutrientesDia(day, dia, p, e), umbrales(p))));
  let antes = null;
  for (const c of COMIDAS) {
    let aceite = 0; let peso = 0;
    // Con todo el hogar (también quien come fuera): así, que alguien coma fuera no cambia la parte de
    // los demás ni su nota; la proporción es la misma.
    for (const p of hogar) {
      const xs = porcionesComida(c, day, dia, p, esc[c] ?? null);
      aceite += xs.reduce((s, x) => s + (FOOD[x.food].alCocinar ? x.g : 0), 0);
      peso += pesoConAceite(xs);
    }
    if (aceite <= 0 || peso <= 0) continue;
    const prueba = { ...esc, [c]: { ...(esc[c] || {}), [ACEITE_POR_G]: aceite / peso } };
    antes ??= fallosDe(esc);
    const despues = fallosDe(prueba);
    if (despues.every((f, i) => [...f].every((x) => antes[i].has(x)))) { esc = prueba; antes = despues; }
  }
  return esc;
}

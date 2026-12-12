// Envases de un solo uso (latas de sardinas, atún): al abrirse se consumen en esa comida, así que
// la porción del hogar se ajusta a latas enteras cuando basta con cambiarla como mucho un 10 %.
// escalas = { [comida]: { [foodId]: k } }, con k el factor que multiplica la porción de cada persona.

import { FOOD } from '../data/foods.js';
import { ITEM } from '../data/purchase.js';
import { COMIDAS } from './menu.js';
import { porcionesComida } from './portions.js';
import { nutrientesDia } from './nutrition.js';
import { cumple } from './thresholds.js';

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
    for (const x of porcionesComida(comida, day, dia, p)) {
      if (esUnUso(x.food)) tot[x.food] = (tot[x.food] || 0) + x.g * (FOOD[x.food].compra.factor ?? 1);
    }
  }
  return tot;
}

// Candidatos a latas enteras, del cambio más pequeño al más grande, dentro del margen.
export function candidatosEnvase(total, cantidad) {
  const n = total / cantidad;
  const out = [];
  for (const latas of [Math.ceil(n - 1e-9), Math.floor(n + 1e-9)]) {
    if (latas < 1) continue;
    const k = (latas * cantidad) / total;
    if (Math.abs(k - 1) < 1e-9) return [{ latas, k: 1 }];
    if (Math.abs(k - 1) <= MARGEN_ENVASE) out.push({ latas, k });
  }
  return out.sort((a, b) => Math.abs(a.k - 1) - Math.abs(b.k - 1));
}

const valido = (day, dia, hogar, esc) => hogar.every((p) => cumple(nutrientesDia(day, dia, p, esc), p));

export function escalasEnvase(day, dia, hogar) {
  let esc = SIN_ESCALAS;
  for (const c of COMIDAS) {
    for (const [food, total] of Object.entries(usosComida(c, day, dia, hogar))) {
      const cantidad = ITEM[FOOD[food].compra.item].pres.cantidad;
      for (const { k } of candidatosEnvase(total, cantidad)) {
        if (k === 1) break;
        const prueba = { ...esc, [c]: { ...(esc[c] || {}), [food]: k } };
        // Bajar o subir la porción no puede descuadrar el día.
        if (valido(day, dia, hogar, prueba)) { esc = prueba; break; }
      }
    }
  }
  return esc;
}

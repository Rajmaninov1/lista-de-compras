// Lo que hay que dejar listo la víspera de un día (funciones puras): remojar las legumbres secas que se
// cocinan desde cero y pasar a la nevera la carne o el pescado que se guarde congelado.

import { COMIDAS } from './menu.js';
import { porcionesComida } from './portions.js';
import { escalasEnvase } from './envases.js';
import { enCasa } from './household.js';
import { FOOD } from '../data/foods.js';

// Legumbres que se compran secas y piden remojo (las lentejas no lo necesitan).
export const REMOJO = ['frijoles', 'garbanzos'];
// Carnes y pescados frescos que suelen guardarse congelados (las latas y la arveja congelada no se descongelan antes).
export const DESCONGELAR = ['res', 'cerdo', 'pechuga', 'pernil', 'tilapia', 'trucha', 'salmon'];

// { remojar, descongelar }: ids de alimentos del día (para quien come en casa), en el orden de las comidas.
export function vispera(day, dia, hogar) {
  const esc = escalasEnvase(day, dia, hogar);
  const remojar = new Set();
  const descongelar = new Set();
  for (const c of COMIDAS) {
    for (const p of hogar) {
      if (!enCasa(p, dia, c)) continue;
      for (const x of porcionesComida(c, day, dia, p, esc[c] ?? null)) {
        if (REMOJO.includes(x.food)) remojar.add(x.food);
        if (DESCONGELAR.includes(x.food)) descongelar.add(x.food);
      }
    }
  }
  return { remojar: [...remojar], descongelar: [...descongelar] };
}

// Nombre corto para la frase («res», «trucha», «lomo de cerdo»).
const CORTO = { res: 'res', cerdo: 'cerdo', pechuga: 'pechuga', pernil: 'pernil', tilapia: 'tilapia', trucha: 'trucha', salmon: 'salmón', frijoles: 'fríjoles', garbanzos: 'garbanzos' };
const nombre = (id) => CORTO[id] ?? FOOD[id].nombre.replace(/\s*\(.*\)$/, '').toLowerCase();
const lista = (xs) => (xs.length < 2 ? xs[0] : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);

// Frases para mostrar: «Remoja en agua: fríjoles», «Del congelador a la nevera: trucha».
export function textoVispera({ remojar, descongelar }) {
  return [
    remojar.length ? `Remoja en agua: ${lista(remojar.map(nombre))}` : null,
    descongelar.length ? `Del congelador a la nevera: ${lista(descongelar.map(nombre))}` : null,
  ].filter(Boolean);
}

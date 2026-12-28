// Platos de cada comida de la semana (§15): qué platos reales se pueden armar con los ingredientes
// de la comida (data/platos.js), cuál se sugiere y qué queda al lado. Función pura.

import { DIAS, COMIDAS } from './menu.js';
import { sazonDe, SAZONES } from '../data/sazones.js';
import { ITEM } from '../data/purchase.js';
import { PLATOS, PLATO, ROL } from '../data/platos.js';
import { recorrerCompras } from './shopping.js';

const PENALIDAD_AYER = 3;     // no sugerir el mismo plato dos días seguidos…
const PENALIDAD_ANTEAYER = 1;
// Lo que se sirve al lado sin problema (fruta, semillas, aguacate…) casi no resta; dejar fuera un
// componente principal (legumbre, proteína, cereal) sí.
const MENORES = new Set(['fruta', 'banano', 'semilla', 'aguacate', 'queso', 'cruda', 'aceite']);
const cumple = (req, roles) => (Array.isArray(req) ? req.some((r) => roles.has(r)) : roles.has(req));

// Ingredientes (g o ml de compra para el hogar) de cada comida: { [dia]: { [comida]: { item: g } } }.
// registros: el recorrido ya hecho ({ item, g, dia, comida }), si lo hay.
export function ingredientesComidas(dias, hogar, registros = null) {
  const out = Object.fromEntries(DIAS.map((d) => [d, {}]));
  const anotar = (item, g, { dia, comida }) => {
    const c = (out[dia][comida] ||= {});
    c[item] = (c[item] || 0) + g;
  };
  if (registros) for (const r of registros) anotar(r.item, r.g, r);
  else recorrerCompras(dias, hogar, anotar);
  return out;
}

// Platos posibles para una comida con esos ingredientes, del más completo al menos.
export function opcionesPlato(comida, items) {
  const ids = Object.keys(items).filter((i) => items[i] > 0.5);
  // Un plato puede pedir un rol (verdura) o un ingrediente concreto (calabacin)
  const roles = new Set([...ids.map((i) => ROL[i]).filter(Boolean), ...ids]);
  const out = [];
  for (const p of PLATOS) {
    if (p.comida !== comida || !p.requiere.every((r) => cumple(r, roles))) continue;
    const pedidos = new Set([...p.requiere.flat(), ...p.usa]);
    const pide = (i) => pedidos.has(ROL[i]) || pedidos.has(i);
    const usados = ids.filter((i) => pide(i) && ROL[i] !== 'aceite');
    const alLado = ids.filter((i) => !pide(i) && ROL[i] !== 'aceite');
    const rolesDe = (xs) => new Set(xs.map((i) => ROL[i]));
    const peso = (r) => (MENORES.has(r) ? 0.2 : 1);
    const puntaje = [...rolesDe(usados)].reduce((s, r) => s + peso(r), 0) + p.requiere.length * 0.5
      - [...rolesDe(alLado)].reduce((s, r) => s + peso(r), 0)
      + (p.domingo && comida === 'desayuno' ? 0.3 : 0); // el desayuno que se adelanta ahorra tiempo entre semana
    out.push({ plato: p, usados, alLado, puntaje });
  }
  return out.sort((a, b) => b.puntaje - a.puntaje || PLATOS.indexOf(a.plato) - PLATOS.indexOf(b.plato));
}

// Plato de cada comida de la semana. elecciones: { 'lun.desayuno': platoId } (lo que eligió la
// persona; se ignora si ese plato ya no encaja con los ingredientes del día).
export function platosSemana(dias, hogar, elecciones = {}, registros = null) {
  const ing = ingredientesComidas(dias, hogar, registros);
  const out = [];
  for (const comida of COMIDAS) {
    const previos = [];
    for (const dia of DIAS) {
      const items = ing[dia][comida] ?? {};
      const opciones = opcionesPlato(comida, items);
      if (!opciones.length) continue;
      const castigo = (o) => (o.plato.id === previos[previos.length - 1] ? PENALIDAD_AYER : 0)
        + (o.plato.id === previos[previos.length - 2] ? PENALIDAD_ANTEAYER : 0);
      const sugerido = [...opciones].sort((a, b) => (b.puntaje - castigo(b)) - (a.puntaje - castigo(a)))[0];
      const elegidoId = elecciones[`${dia}.${comida}`];
      const elegido = opciones.find((o) => o.plato.id === elegidoId) ?? sugerido;
      previos.push(elegido.plato.id);
      out.push({
        dia, comida, opciones, elegido, sugerido: sugerido.plato.id, propio: elegido !== sugerido,
        sazon: sazonDe(comida, DIAS.indexOf(dia)),
        items: Object.entries(items).filter(([, g]) => g > 0.5)
          .map(([item, g]) => ({ item, nombre: ITEM[item].nombre, g, liquido: !!ITEM[item].liquido })),
      });
    }
  }
  return out.sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || COMIDAS.indexOf(a.comida) - COMIDAS.indexOf(b.comida));
}

// Lo que hay que tener a mano para los sazones de la semana (sin repetir).
export function despensaSazones(platos) {
  return [...new Set(platos.flatMap((x) => x.sazon?.compra ?? []))];
}

export { PLATO, SAZONES };

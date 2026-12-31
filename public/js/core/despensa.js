// Despensa: lo que dura varias semanas (data/purchase.js, DESPENSA) y queda de una semana a otra.
// Se guarda en lc:despensa como gramos (o ml) de compra por ítem, con la semana a la que corresponden:
// lo que hay en casa al empezar esa semana, antes de comprar.
//   - Al empezar cada semana: lo que había + lo marcado como comprado − lo que pidió el menú (cerrarSemana).
//   - La lista descuenta lo que hay: si alcanza, la fila queda «En la despensa»; si no, se compra lo que falta.
//   - El hogar lo corrige cuando no coincide (para esta semana o, desde la lista de la próxima, para esa).

import { FOOD } from '../data/foods.js';
import { ITEM, DESPENSA, TENGO } from '../data/purchase.js';
import { presentaciones } from './combos.js';
import { conFraccion, textoUso, parteValida, MARGEN_PAQUETE } from './shopping.js';

export const esDeDespensa = (id) => DESPENSA.has(id);
export const MAX_G = 100000;

// Gramos de compra de un huevo.
const G_HUEVO = FOOD.huevo.gPorUnidad * (FOOD.huevo.compra.factor ?? 1);

// Lo que queda por debajo de esto se da por gastado: el fondo de una bolsa, o el redondeo de lo que se
// compra por peso (la lista pide ~330 g de lentejas para 322 g: esos 8 g no cuentan).
const MINIMO = (id) => {
  if (id === 'huevos') return G_HUEVO / 2;
  const pres = presentaciones(ITEM[id])[0];
  return pres ? Math.max(5, 0.05 * pres.cantidad) : 50;
};

const limpiarItems = (raw, { conCeros = false } = {}) => {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, g] of Object.entries(raw)) {
    if (!esDeDespensa(id) || typeof g !== 'number' || !Number.isFinite(g) || g < 0 || g > MAX_G) continue;
    if (g > 0 || conCeros) out[id] = Math.round(g * 10) / 10;
  }
  return out;
};

export const despensaVacia = (wid = null) => ({ version: 1, weekId: wid, items: {}, proxima: null });

// proxima: lo corregido desde la lista de la próxima semana ({ weekId, items }; 0 = no queda nada).
export function validarDespensa(raw) {
  if (!raw || typeof raw !== 'object') return despensaVacia();
  const p = raw.proxima;
  return {
    version: 1,
    weekId: typeof raw.weekId === 'string' ? raw.weekId : null,
    items: limpiarItems(raw.items),
    proxima: p && typeof p === 'object' && typeof p.weekId === 'string' ? { weekId: p.weekId, items: limpiarItems(p.items, { conCeros: true }) } : null,
  };
}

// Lo que queda al terminar una semana. lista: la de esa semana (generarLista con este stock); compras y
// parte: sus casillas y «Tengo parte». Lo comprado se suma (los paquetes enteros; con «Tengo parte», también
// los que ya había); «Ya lo tengo» dice que alcanzó, sin saber cuánto había: queda lo que sobraba del stock.
// Lo que no se usó esa semana sigue igual.
export function cerrarSemana(lista, compras = {}, parte = {}, stock = {}) {
  const out = { ...stock };
  for (const it of lista.flatMap((g) => g.items)) {
    const id = it.item ?? it.id;
    if (!esDeDespensa(id)) continue;
    const s = stock[id] ?? 0;
    const marca = compras[it.id];
    let queda;
    if (marca === TENGO) queda = Math.max(0, s - it.uso);
    else {
      let comprado = 0;
      if (marca !== undefined) comprado = it.envase ?? it.compraG ?? 0;
      else if (parteValida(it, parte[it.id])) comprado = (it.compraG ?? 0) * (parte[it.id] / it.fraccionable.n);
      queda = s + comprado - it.uso;
    }
    if (queda >= MINIMO(id)) out[id] = Math.round(Math.min(queda, MAX_G) * 10) / 10;
    else delete out[id];
  }
  return out;
}

// Stock con lo corregido para esa semana encima (0 lo quita).
export function conCorrecciones(items, corr) {
  const out = { ...items };
  for (const [id, g] of Object.entries(corr ?? {})) { if (g > 0) out[id] = g; else delete out[id]; }
  return out;
}

// Pasa la despensa a la semana wid. vieja: la semana guardada (la que termina); listaDe(dias, stock): su lista.
export function avanzarDespensa(desp, vieja, wid, listaDe) {
  if (desp.weekId === wid) return desp;
  let items = desp.items;
  if (desp.weekId && vieja && vieja.weekId === desp.weekId && vieja.weekId < wid) {
    items = cerrarSemana(listaDe(vieja.dias, desp.items), vieja.compras, vieja.parte, desp.items);
  }
  if (desp.proxima?.weekId === wid) items = conCorrecciones(items, desp.proxima.items);
  return { version: 1, weekId: wid, items, proxima: null };
}

// Cómo se cuenta lo que hay al corregirlo: { factor (g por unidad), paso, unidad(n) }.
export function unidadDespensa(id) {
  const item = ITEM[id];
  if (id === 'huevos') return { factor: G_HUEVO, paso: 1, unidad: (n) => (n === 1 ? 'huevo' : 'huevos') };
  const pres = presentaciones(item)[0];
  if (pres) return { factor: pres.cantidad, paso: 0.25, unidad: (n) => (n > 0 && n <= 1 ? pres.nombre : pres.plural) };
  return { factor: 1, paso: 50, unidad: () => (item.liquido ? 'ml' : 'g') };
}

// «~½ paquete de 500 g», «8 huevos», «~300 g».
export function textoDespensa(id, g) {
  if (!(g > 0)) return 'nada';
  const u = unidadDespensa(id);
  if (id === 'huevos') { const n = Math.max(1, Math.round(g / u.factor)); return `${n} ${u.unidad(n)}`; }
  if (u.factor === 1) return `~${textoUso(g, ITEM[id].liquido)}`;
  const x = g / u.factor;
  if (x < 0.2) return `un poco (~${textoUso(g, ITEM[id].liquido)})`;
  return `~${conFraccion(x)} ${u.unidad(Math.round(x * 4) / 4)}`;
}

// ¿Lo que hay alcanza para el uso? Con el margen de los paquetes: si falta poco, se sirve un poco menos.
export const alcanza = (hay, uso) => hay > 0 && uso - hay <= MARGEN_PAQUETE * uso;

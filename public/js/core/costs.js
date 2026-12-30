// Costo de lo que se consume (g de compra × precio; no paquetes enteros): decide entre mejoras parecidas en
// «Optimizar día» y se muestra en la lista de compras. Precios de referencia en data/precios.js (los escribe
// tools/gen-menus.mjs).

import { PRECIO_G, PRECIO_FUENTE } from '../data/precios.js';
import { recorrerCompras } from './shopping.js';
import { TENGO } from '../data/purchase.js';

export function costoDia(day, dia, hogar, precio = (item) => PRECIO_G[item] ?? 0) {
  let c = 0;
  recorrerCompras({ [dia]: day }, hogar, (item, g) => { c += g * precio(item); }, [dia]);
  return c;
}

// Costos de la lista (generarLista): por ítem { consumo, compra, fuente } (null si no tiene precio),
// por categoría (en caja) y totales. consumo: lo que se come esta semana; compra: los paquetes enteros que se
// compran, sin lo marcado «Ya lo tengo» (enCasa: lo que eso ahorra). envase: precio del envase entero de lo
// que dura varias semanas (en caja cuenta solo lo de esta semana).
export function costosLista(lista, compras = {}) {
  const items = {};
  const cats = {};
  let consumo = 0; let compra = 0; let enCasa = 0; const sinPrecio = [];
  for (const g of lista) {
    let c = 0;
    for (const it of g.items) {
      const p = PRECIO_G[it.id];
      if (p === undefined) { items[it.id] = null; sinPrecio.push(it.nombre); continue; }
      const x = { consumo: it.uso * p, compra: (it.compraG ?? it.uso) * p, fuente: PRECIO_FUENTE[it.id], envase: it.envase ? it.envase * p : null };
      items[it.id] = x; consumo += x.consumo;
      if (compras[it.id] === TENGO) { enCasa += x.compra; continue; }
      c += x.compra; compra += x.compra;
    }
    cats[g.cat] = c;
  }
  return { items, cats, consumo, compra, enCasa, sinPrecio };
}

// Pesos colombianos redondeados a la centena: $12.300.
export function pesos(x) {
  const r = Math.round(x / 100) * 100;
  return `$${String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

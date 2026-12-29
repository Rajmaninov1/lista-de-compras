// Costo de lo que se consume (g de compra × precio; no paquetes enteros). La app no lo muestra: solo decide entre
// mejoras parecidas en «Optimizar día». Precios de referencia en data/precios.js (los escribe tools/gen-menus.mjs).

import { PRECIO_G } from '../data/precios.js';
import { recorrerCompras } from './shopping.js';

export function costoDia(day, dia, hogar, precio = (item) => PRECIO_G[item] ?? 0) {
  let c = 0;
  recorrerCompras({ [dia]: day }, hogar, (item, g) => { c += g * precio(item); }, [dia]);
  return c;
}

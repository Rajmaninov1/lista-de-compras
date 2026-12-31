// Vista sencilla o con detalles (Ajustes → «Cantidades y detalles»). La sencilla muestra medidas de cocina en
// vez de gramos, el menú sin rótulos, la nota en palabras y la lista sin notas técnicas. Los detalles se
// ven activando la preferencia `detalles`.

import { setMedidasCasa } from '../core/portions-text.js';

let detalles = false;
export const verDetalles = () => detalles;
export function aplicarDetalles(v) {
  detalles = !!v;
  setMedidasCasa(!detalles);
  if (typeof document !== 'undefined') document.body.classList.toggle('sencillo', !detalles);
}

// Texto plano de la lista para compartir o copiar (§8.6). Función pura.

import { pesos } from './costs.js';

import { TENGO } from '../data/purchase.js';
import { parteValida, cantConParte } from './shopping.js';

// opts: extras (cosas propias), parte («Tengo parte»), soloFaltan (sin lo marcado ni lo que ya hay en casa),
// subtitulo (p. ej. «Primera compra: lunes a miércoles»).
export function textoLista(lista, compras, tituloSemana, costos = null, { extras = [], parte = {}, soloFaltan = false, subtitulo = '' } = {}) {
  const lineas = [`Lista de compras · ${tituloSemana}${subtitulo ? ` · ${subtitulo}` : ''}`];
  if (soloFaltan) lineas.push('Solo lo que falta por comprar');
  else if (costos) lineas.push(`Costo estimado: ~${pesos(costos.compra)} a pagar (paquetes enteros${costos.enCasa ? ', sin lo que ya hay en casa' : ''}); se come ${pesos(costos.consumo)}`);
  for (const g of lista) {
    const filas = [];
    for (const i of g.items) {
      const marcado = compras[i.id] !== undefined;
      if (soloFaltan && marcado) continue;
      const k = parte[i.id];
      const conParte = parteValida(i, k);
      const cant = conParte ? `${cantConParte(i, k)} (ya hay ${k} en casa)` : i.texto;
      const marca = soloFaltan ? '' : compras[i.id] === TENGO ? (i.despensa?.cubre ? '' : ' (ya en casa)') : marcado ? ' ✓' : '';
      filas.push(`• ${i.nombre}: ${cant}${marca}`);
    }
    if (filas.length) lineas.push('', g.nombre, ...filas);
  }
  const propias = extras.filter((x) => !(soloFaltan && x.hecho));
  if (propias.length) lineas.push('', 'Otras cosas', ...propias.map((x) => `• ${x.nombre}${!soloFaltan && x.hecho ? ' ✓' : ''}`));
  if (lineas.length === (soloFaltan ? 2 : 1 + (costos ? 1 : 0))) lineas.push('', 'Nada pendiente: todo está comprado.');
  return lineas.join('\n');
}

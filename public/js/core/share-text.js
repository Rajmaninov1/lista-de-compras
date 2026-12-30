// Texto plano de la lista para compartir o copiar (§8.6). Función pura.

import { pesos } from './costs.js';

import { TENGO } from '../data/purchase.js';

export function textoLista(lista, compras, tituloSemana, costos = null) {
  const lineas = [`Lista de compras · ${tituloSemana}`];
  if (costos) lineas.push(`Costo estimado: ~${pesos(costos.compra)} en caja (paquetes enteros${costos.enCasa ? ', sin lo que ya hay en casa' : ''}); se come ${pesos(costos.consumo)}`);
  for (const g of lista) {
    lineas.push('', g.nombre);
    for (const i of g.items) {
      const marca = compras[i.id] === TENGO ? ' (ya en casa)' : compras[i.id] !== undefined ? ' ✓' : '';
      lineas.push(`• ${i.nombre}: ${i.texto}${marca}`);
    }
  }
  return lineas.join('\n');
}

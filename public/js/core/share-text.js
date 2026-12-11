// Texto plano de la lista para compartir o copiar (§8.6). Función pura.

export function textoLista(lista, compras, tituloSemana) {
  const lineas = [`Lista de compras · ${tituloSemana}`];
  for (const g of lista) {
    lineas.push('', g.nombre);
    for (const i of g.items) {
      const marca = compras[i.id] !== undefined ? ' ✓' : '';
      lineas.push(`• ${i.nombre}: ${i.texto}${marca}`);
    }
  }
  return lineas.join('\n');
}

// Combinaciones de presentaciones (§8.3): qué envases comprar cuando un ítem se vende en varios
// tamaños. Un combo es { T, n, partes: [{ pres, n }] }: T total, n envases, partes de mayor a menor.

export function presentaciones(item) {
  return [...(item.presentaciones ?? (item.pres ? [item.pres] : []))].sort((a, b) => b.cantidad - a.cantidad);
}

// Todos los combos con total ≤ tope (al menos un envase).
export function combos(lista, tope) {
  const out = [];
  const rec = (i, T, partes) => {
    if (i === lista.length) {
      const n = partes.reduce((s, p) => s + p.n, 0);
      if (n) out.push({ T, n, partes: partes.filter((p) => p.n) });
      return;
    }
    const q = lista[i].cantidad;
    for (let k = 0; T + k * q <= tope + 1e-9; k += 1) rec(i + 1, T + k * q, [...partes, { pres: lista[i], n: k }]);
  };
  rec(0, 0, []);
  return out;
}

// Envases que se guardan: falta permitida hasta `margen` del uso. Coste = sobrante + ½ de lo que
// falta + ¼ del envase más pequeño por cada envase (pocos envases, poco desperdicio).
export function mejorCombo(uso, lista, margen) {
  const minQ = lista[lista.length - 1].cantidad;
  const cand = combos(lista, uso + lista[0].cantidad).filter((c) => c.T >= (1 - margen) * uso - 1e-9);
  const coste = (c) => Math.max(0, c.T - uso) + 0.5 * Math.max(0, uso - c.T) + 0.25 * minQ * c.n;
  cand.sort((a, b) => coste(a) - coste(b) || a.n - b.n || b.T - a.T);
  return cand[0];
}

// Envases de un solo uso en una comida: combos cuyo total queda a ±margen del uso, del más cercano
// al más lejano (y con menos latas a igualdad). Si no hay, el combo más pequeño que cubre el uso.
export function combosCercanos(uso, lista, margen) {
  return combos(lista, uso * (1 + margen))
    .filter((c) => Math.abs(c.T / uso - 1) <= margen + 1e-9)
    .sort((a, b) => Math.abs(a.T - uso) - Math.abs(b.T - uso) || a.n - b.n);
}

export function comboQueCubre(uso, lista) {
  return combos(lista, uso + lista[0].cantidad)
    .filter((c) => c.T >= uso - 1e-6)
    .sort((a, b) => a.T - b.T || a.n - b.n)[0];
}

export function textoCombo(partes) {
  return partes.map(({ pres, n }) => `${n} ${n === 1 ? pres.nombre : pres.plural}`).join(' + ');
}

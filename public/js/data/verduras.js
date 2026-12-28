// Verduras comunes a desayuno, almuerzo y cena (§5.3): una sola lista para poder intercambiarlas y
// repetirlas entre comidas. partes: [alimento, fracción de los gramos de la ranura]. Cada comida pone
// sus gramos (desayuno 100 g más 50 g de hoja; almuerzo 200 g).
// soloAlmuerzoCena: hojas que en el desayuno ya tienen su propia ranura («Hoja verde»).

export const VERDURAS_COMUNES = [
  { id: 'tomate_calabacin', nombre: 'Tomate y calabacín', partes: [['tomate', 4 / 7], ['calabacin', 3 / 7]] },
  { id: 'tomate', nombre: 'Tomate', partes: [['tomate', 1]] },
  { id: 'tomate_cebollin', nombre: 'Tomate y cebollín', partes: [['tomate', 11 / 14], ['cebollin', 3 / 14]] },
  { id: 'tomate_puerro', nombre: 'Tomate y puerro', partes: [['tomate', 11 / 14], ['puerro', 3 / 14]] },
  { id: 'champinon', nombre: 'Champiñón', partes: [['champinon', 1]] },
  { id: 'champinon_tomate', nombre: 'Champiñón y tomate', partes: [['champinon', 1 / 2], ['tomate', 1 / 2]] },
  { id: 'tomate_pimenton', nombre: 'Tomate y pimentón', partes: [['tomate', 4 / 7], ['pimenton', 3 / 7]] },
  { id: 'calabacin_champinon', nombre: 'Calabacín y champiñón', partes: [['calabacin', 1 / 2], ['champinon', 1 / 2]] },
  { id: 'brocoli_tomate', nombre: 'Brócoli y tomate', partes: [['brocoli', 3 / 7], ['tomate', 4 / 7]] },
  { id: 'brocoli', nombre: 'Brócoli', partes: [['brocoli', 1]] },
  { id: 'calabacin', nombre: 'Calabacín', partes: [['calabacin', 1]] },
  { id: 'ahuyama', nombre: 'Ahuyama', partes: [['ahuyama', 1]] },
  { id: 'ensalada', nombre: 'Ensalada (lechuga, pepino, tomate, zanahoria)', partes: [['ensalada', 1]] },
  { id: 'verduras_cocidas', nombre: 'Verduras (zanahoria, brócoli, habichuela)', partes: [['verduras_cocidas', 1]] },
  { id: 'espinaca', nombre: 'Espinaca', partes: [['espinaca', 1]], soloAlmuerzoCena: true },
  { id: 'acelga', nombre: 'Acelga', partes: [['acelga', 1]], soloAlmuerzoCena: true },
  { id: 'repollo', nombre: 'Repollo', partes: [['repollo', 1]], soloAlmuerzoCena: true },
];

const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);

// Ítems de una verdura para una porción de `gr` gramos en total.
export function itemsVerdura(v, gr) {
  return v.partes.map(([food, frac]) => ({ food, q: { g: r5(gr * frac) } }));
}

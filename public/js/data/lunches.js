// Almuerzo: carbohidrato, proteína, legumbre, verdura, acompañamiento y aceite. Todas las
// combinaciones comparten las mismas ranuras y porciones de referencia por categoría (para un
// adulto de REF_KCAL, core/portions.js); un «plato» es solo una combinación con nombre que fija
// las opciones de partida. Pesos listos para servir. Porciones de referencia por categoría:
//   carbohidrato → 200 kcal · proteína → 25 g de proteína · legumbre → 100 g ·
//   verdura → 200 g · acompañamiento → porción fija · aceite → 10 g.

import { FOOD } from './foods.js';
import { opcionesVerdura, MEZCLA_VERDURA, ALIAS_VERDURA, PARTES_VERDURA } from './verduras.js';
import { g, it } from './cantidades.js';

export const RANURAS_ALMUERZO = [
  { id: 'carbohidrato', etiqueta: 'Carbohidrato', editable: true, criterio: 'mismas kcal' },
  { id: 'proteina', etiqueta: 'Proteína', editable: true, criterio: 'mismos gramos de proteína' },
  { id: 'legumbre', etiqueta: 'Legumbre', editable: true, criterio: 'mismos gramos' },
  { id: 'verdura', etiqueta: 'Verdura', editable: true, criterio: 'mismos gramos' },
  { id: 'acompanamiento', etiqueta: 'Acompañamiento', editable: true, criterio: 'porción fija del PDF' },
  { id: 'aceite', etiqueta: 'Aceite', editable: false },
];

// Catálogo de opciones por ranura. El carbohidrato admite mezcla de hasta tres, en partes iguales de las kcal
// (arroz integral y papa, pasta y papa, quinua y arroz…): ver MEZCLA_CARBO.
const CARBOS = [
  { id: 'arroz_integral', nombre: 'Arroz integral', food: 'arroz_integral' },
  { id: 'arroz_blanco', nombre: 'Arroz blanco', food: 'arroz_blanco' },
  { id: 'quinua', nombre: 'Quinua', food: 'quinua' },
  { id: 'papa', nombre: 'Papa', food: 'papa' },
  { id: 'pasta_integral', nombre: 'Pasta integral', food: 'pasta_integral' },
  { id: 'tortillas', nombre: 'Tortillas integrales', food: 'tortilla_integral' },
  { id: 'arepa_maiz', nombre: 'Arepa de maíz blanco', food: 'arepa_maiz' },
  { id: 'arepa_amarilla', nombre: 'Arepa de maíz amarillo artesanal', food: 'arepa_amarilla' },
  { id: 'platano', nombre: 'Plátano maduro', food: 'platano' },
  { id: 'yuca', nombre: 'Yuca', food: 'yuca' },
];
export const MEZCLA_CARBO = Object.freeze({ max: 3, reparto: 'mismas kcal' });
// Mezclas fijas de antes (semanas guardadas, menús): la mezcla equivalente (ahora en partes iguales).
export const ALIAS_CARBO = {
  quinua_arroz_integral: 'arroz_integral+quinua', arroz_integral_papa: 'arroz_integral+papa',
  arroz_blanco_papa: 'arroz_blanco+papa', arroz_blanco_platano: 'arroz_blanco+platano',
};
const PROTEINAS = [
  ['pechuga', 'Pechuga'], ['pernil', 'Pernil sin piel'], ['sardinas', 'Sardinas en salsa de tomate'],
  ['atun', 'Atún en agua'], ['salmon', 'Salmón'], ['tilapia', 'Tilapia'],
  ['trucha', 'Trucha arcoíris'], ['cerdo', 'Lomo de cerdo'], ['res', 'Res magra'], ['huevo', 'Huevo'],
].map(([id, nombre]) => ({ id, nombre, food: id }));
// Proteína vegetal del plato: para vegetarianos y, sin suplementos, para pasar al almuerzo la proteína que
// daban los polvos de la cena (lo más barato por gramo de proteína: soya texturizada y legumbres).
const PROTEINA_LEGUMBRE = [['lentejas_proteina', 'Lentejas (como proteína)', 'lentejas'], ['garbanzos_proteina', 'Garbanzos (como proteína)', 'garbanzos'], ['frijoles_proteina', 'Fríjoles (como proteína)', 'frijoles'], ['soya', 'Soya texturizada', 'soya']];
const PROTEINA_GRANDE = [['soya_grande', 'Soya texturizada (porción grande)', 'soya'], ['lentejas_grande', 'Lentejas (porción grande)', 'lentejas'], ['frijoles_grande', 'Fríjoles (porción grande)', 'frijoles']];
const LEGUMBRES = [
  { id: 'sin_legumbre', nombre: 'Sin legumbre', vacia: true },
  { id: 'lentejas', nombre: 'Lentejas', food: 'lentejas' },
  { id: 'frijoles', nombre: 'Fríjoles', food: 'frijoles' },
  { id: 'garbanzos', nombre: 'Garbanzos', food: 'garbanzos' },
  { id: 'arveja', nombre: 'Arveja congelada', food: 'arveja' },
];
const ACOMPANAMIENTOS = [
  { id: 'ninguno', nombre: 'Ninguno', vacia: true },
  // Salsa hecha en casa con solo tomate maduro (sin azúcar): no es ketchup ni salsa de bote.
  { id: 'salsa_tomate', nombre: 'Salsa de tomate natural (no ketchup)', items: [it('salsa_tomate', g(100))] },
  { id: 'aguacate', nombre: 'Aguacate', items: [it('aguacate', g(30))] },
];

// ── Porciones de referencia por categoría ───────────────────────────────
export const REF_ALMUERZO = { carboKcal: 200, protG: 30, legumbreG: 100, verduraG: 200, aceiteG: 10 };
const round5 = (x) => Math.max(5, Math.round(x / 5) * 5);
const roundHalf = (x) => Math.max(0.5, Math.round(x * 2) / 2);

// Cantidad de un alimento que aporta `valor` de `clave` (unidades si se cuenta por unidad).
function cantidadPara(foodId, valor, clave) {
  const f = FOOD[foodId];
  const gr = valor / (f.por100[clave] / 100);
  if (f.gran === 0.5) return { q: { u: roundHalf(gr / f.gPorUnidad) } };
  return { q: { g: round5(gr) } };
}

const R = REF_ALMUERZO;
const RANURAS = [
  { id: 'carbohidrato', porDefecto: 'arroz_integral', mezcla: MEZCLA_CARBO, alias: ALIAS_CARBO, opciones: CARBOS.map((c) => ({ id: c.id, nombre: c.nombre,
    items: [{ food: c.food, ...cantidadPara(c.food, R.carboKcal, 'kcal') }], ...(c.sinMezcla ? { sinMezcla: true } : {}) })) },
  { id: 'proteina', porDefecto: 'pechuga', opciones: PROTEINAS.map((o) => ({ id: o.id, nombre: o.nombre,
    // Huevo: 2 unidades de referencia (25 g de proteína serían 4 huevos).
    items: [{ food: o.food, ...(o.food === 'huevo' ? { q: { u: 2 } } : cantidadPara(o.food, R.protG, 'prot')) }] }))
    // Vegetariano: legumbre cocida como proteína del plato (los mismos gramos de proteína).
    .concat(PROTEINA_LEGUMBRE.map(([id, nombre, food]) => ({ id, nombre, alternativa: ['vegetariano', 'suplementos'], items: [{ food, ...cantidadPara(food, R.protG, 'prot') }] })))
    // Sin suplementos: porción grande (1,5 veces la proteína) para llevar al almuerzo lo que daban los polvos.
    .concat(PROTEINA_GRANDE.map(([id, nombre, food]) => ({ id, nombre, alternativa: ['suplementos'], items: [{ food, ...cantidadPara(food, R.protG * 1.5, 'prot') }] }))) },
  { id: 'legumbre', porDefecto: 'sin_legumbre', opciones: LEGUMBRES.map((o) => (o.vacia
    ? { id: o.id, nombre: o.nombre, vacia: true, items: [] }
    : { id: o.id, nombre: o.nombre, items: [it(o.food, g(R.legumbreG))] })) },
  { id: 'verdura', porDefecto: 'brocoli+zanahoria+habichuela', mezcla: MEZCLA_VERDURA, alias: ALIAS_VERDURA, partesDe: PARTES_VERDURA, opciones: opcionesVerdura(R.verduraG, { conHojas: true }) },
  { id: 'acompanamiento', porDefecto: 'ninguno', opciones: ACOMPANAMIENTOS.map((o) => ({ id: o.id, nombre: o.nombre, vacia: !!o.vacia, items: o.items || [] })) },
  { id: 'aceite', porDefecto: 'aceite', opciones: [{ id: 'aceite', nombre: 'Aceite de girasol', items: [it('aceite', g(R.aceiteG))] }] },
].map((r) => ({ ...RANURAS_ALMUERZO.find((x) => x.id === r.id), ...r }));

// ── Platos: combinaciones con nombre (carbohidrato, proteína, legumbre, verdura, acompañamiento) ──
const C = (id, nombre, carbohidrato, proteina, legumbre, verdura, acompanamiento = 'ninguno') => ({
  id, nombre, def: { carbohidrato, proteina, legumbre, verdura, acompanamiento, aceite: 'aceite' } });
export const PLATOS_DEF = [
  C('arroz_papa_pechuga', 'Arroz integral, papa y pechuga', 'arroz_integral+papa', 'pechuga', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('pasta_sardinas', 'Pasta integral con sardinas', 'pasta_integral', 'sardinas', 'sin_legumbre', 'brocoli+zanahoria+habichuela', 'salsa_tomate'),
  C('arroz_lentejas_pernil', 'Arroz blanco, lentejas y pernil', 'arroz_blanco', 'pernil', 'lentejas', 'calabacin'),
  C('tortillas_atun', 'Tortillas integrales con atún', 'tortillas', 'atun', 'sin_legumbre', 'tomate+pimenton', 'aguacate'),
  C('arroz_papa_salmon', 'Arroz integral, papa y salmón', 'arroz_integral+papa', 'salmon', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('arroz_frijoles_cerdo', 'Arroz blanco, fríjoles y lomo de cerdo', 'arroz_blanco', 'cerdo', 'frijoles', 'ahuyama'),
  C('pasta_res', 'Pasta integral con res magra', 'pasta_integral', 'res', 'sin_legumbre', 'tomate+brocoli', 'salsa_tomate'),
  C('garbanzos_pechuga', 'Arroz integral, garbanzos y pechuga', 'arroz_integral', 'pechuga', 'garbanzos', 'calabacin'),
  C('quinua_tilapia', 'Quinua con tilapia', 'quinua', 'tilapia', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('frijoles_pechuga', 'Arroz blanco, fríjoles y pechuga', 'arroz_blanco', 'pechuga', 'frijoles', 'ahuyama'),
  C('papa_res', 'Papa con res magra', 'papa', 'res', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('pasta_atun', 'Pasta integral con atún', 'pasta_integral', 'atun', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('tortillas_pechuga', 'Tortillas integrales con pechuga (fajitas)', 'tortillas', 'pechuga', 'sin_legumbre', 'tomate+pimenton', 'aguacate'),
  C('lentejas_huevo', 'Arroz integral, lentejas y huevo', 'arroz_integral', 'huevo', 'lentejas', 'calabacin'),
  C('arepa_pernil', 'Arepa con pernil', 'arepa_maiz', 'pernil', 'sin_legumbre', 'brocoli+zanahoria+habichuela'),
  C('arroz_trucha_arveja', 'Arroz integral, trucha y arveja', 'arroz_integral', 'trucha', 'arveja', 'ahuyama'),
];

// Plato de partida de cada día cuando no hay otro (semanas nuevas sin menú generado).
export const DIA_PLATO = { lun: 'arroz_papa_pechuga', mar: 'pasta_sardinas', mie: 'arroz_lentejas_pernil', jue: 'tortillas_pechuga', vie: 'arroz_papa_salmon', sab: 'arroz_frijoles_cerdo', dom: 'pasta_res' };
// Ids antiguos (semanas guardadas): plato equivalente.
export const ALIAS_PLATO = { pdf_lun: 'arroz_papa_pechuga', pdf_mar: 'pasta_sardinas', pdf_mie: 'arroz_lentejas_pernil', pdf_jue: 'tortillas_atun', pdf_vie: 'arroz_papa_salmon', pdf_sab: 'arroz_frijoles_cerdo', pdf_dom: 'pasta_res' };

export const PLATOS = PLATOS_DEF.map((p) => ({
  id: p.id, nombre: p.nombre, def: p.def,
  ranuras: RANURAS.map((r) => ({ ...r, porDefecto: p.def[r.id] ?? r.porDefecto })),
}));
export const PLATO = Object.freeze(Object.fromEntries(PLATOS.map((p) => [p.id, p])));

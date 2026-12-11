// Almuerzo (§5.2, §5.3): platos del catálogo con ranuras intercambiables.
// Pesos listos para servir, como en el PDF. Base: H = 1.900 kcal, M = 1.230 kcal.
//
// La opción por defecto de cada ranura de cada plato se escribe con sus cantidades
// exactas. Las alternativas se derivan de ese plato con una regla fija y
// determinista (comprobable con «npm run diagnostico»):
//   carbohidrato → mismas kcal · proteína → mismos gramos de proteína ·
//   legumbre, verdura → mismos gramos · acompañamiento → porciones fijas del PDF.

import { FOOD, gramos } from './foods.js';

const g = (H, M = H) => ({ H: { g: H }, M: { g: M } });
const u = (H, M = H) => ({ H: { u: H }, M: { u: M } });
const it = (food, q) => ({ food, ...q });

export const RANURAS_ALMUERZO = [
  { id: 'carbohidrato', etiqueta: 'Carbohidrato', editable: true, criterio: 'mismas kcal' },
  { id: 'proteina', etiqueta: 'Proteína', editable: true, criterio: 'mismos gramos de proteína' },
  { id: 'legumbre', etiqueta: 'Legumbre', editable: true, criterio: 'mismos gramos' },
  { id: 'verdura', etiqueta: 'Verdura', editable: true, criterio: 'mismos gramos' },
  { id: 'acompanamiento', etiqueta: 'Acompañamiento', editable: true, criterio: 'porción fija del PDF' },
  { id: 'aceite', etiqueta: 'Aceite', editable: false },
];

// Catálogo de opciones por ranura. partes: [alimento, fracción de kcal].
const CARBOS = [
  { id: 'arroz_integral', nombre: 'Arroz integral', partes: [['arroz_integral', 1]] },
  { id: 'arroz_blanco', nombre: 'Arroz blanco', partes: [['arroz_blanco', 1]] },
  { id: 'quinua', nombre: 'Quinua', partes: [['quinua', 1]] },
  { id: 'papa', nombre: 'Papa', partes: [['papa', 1]] },
  { id: 'pasta_integral', nombre: 'Pasta integral', partes: [['pasta_integral', 1]] },
  { id: 'arroz_integral_papa', nombre: 'Arroz integral y papa', partes: [['arroz_integral', 0.65], ['papa', 0.35]] },
  { id: 'arroz_blanco_papa', nombre: 'Arroz blanco y papa', partes: [['arroz_blanco', 0.65], ['papa', 0.35]] },
  { id: 'tortillas', nombre: 'Tortillas integrales', partes: [['tortilla_integral', 1]] },
  { id: 'arepa_maiz', nombre: 'Arepa de maíz blanco', partes: [['arepa_maiz', 1]] },
];
const PROTEINAS = [
  ['pechuga', 'Pechuga'], ['pernil', 'Pernil sin piel'], ['sardinas', 'Sardinas en salsa de tomate'],
  ['atun', 'Atún en agua sin sal'], ['salmon', 'Salmón'], ['tilapia', 'Tilapia'],
  ['trucha', 'Trucha arcoíris'], ['cerdo', 'Lomo de cerdo'], ['res', 'Res magra'], ['huevo', 'Huevo'],
].map(([id, nombre]) => ({ id, nombre, food: id }));
// Hígado: porción fija pequeña por la vitamina A preformada; el huevo completa la proteína.
// Se sugiere como máximo una vez por semana (recommend.js).
PROTEINAS.push({ id: 'higado', nombre: 'Hígado de res con huevo', fijo: [it('higado', g(30, 20))], food: 'huevo' });
const LEGUMBRES = [
  { id: 'sin_legumbre', nombre: 'Sin legumbre', vacia: true },
  { id: 'lentejas', nombre: 'Lentejas', food: 'lentejas' },
  { id: 'frijoles', nombre: 'Fríjoles', food: 'frijoles' },
  { id: 'garbanzos', nombre: 'Garbanzos', food: 'garbanzos' },
];
const VERDURAS = [
  { id: 'ensalada', nombre: 'Ensalada (lechuga, pepino, tomate, zanahoria)', food: 'ensalada' },
  { id: 'verduras_cocidas', nombre: 'Verduras (zanahoria, brócoli, habichuela)', food: 'verduras_cocidas' },
];
const ACOMPANAMIENTOS = [
  { id: 'ninguno', nombre: 'Ninguno', vacia: true },
  { id: 'salsa_tomate', nombre: 'Salsa de tomate', items: [it('salsa_tomate', g(100))] },
  { id: 'aguacate', nombre: 'Aguacate', items: [it('aguacate', g(30))] },
];
const LEGUMBRE_ESTANDAR = { H: 100, M: 130 }; // gramos del PDF cuando el plato no trae legumbre

// ── Platos: cantidades por defecto ──────────────────────────────────────
// def[ranura] = [idOpcion, items?]; aceite = [H, M] gramos.
export const PLATOS_DEF = [
  { id: 'pdf_lun', nombre: 'Arroz integral, papa y pechuga', def: {
    carbohidrato: ['arroz_integral_papa', [it('arroz_integral', g(130, 45)), it('papa', g(100, 35))]],
    proteina: ['pechuga', [it('pechuga', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['verduras_cocidas', [it('verduras_cocidas', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'pdf_mar', nombre: 'Pasta integral con sardinas', def: {
    carbohidrato: ['pasta_integral', [it('pasta_integral', g(130, 45))]],
    proteina: ['sardinas', [it('sardinas', g(80, 60))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['salsa_tomate'], aceite: [10, 4] } },
  { id: 'pdf_mie', nombre: 'Arroz blanco, lentejas y pernil', def: {
    carbohidrato: ['arroz_blanco', [it('arroz_blanco', g(130, 45))]],
    proteina: ['pernil', [it('pernil', g(75, 55))]], legumbre: ['lentejas', [it('lentejas', g(100, 130))]],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'pdf_jue', nombre: 'Tortillas integrales con atún', def: {
    carbohidrato: ['tortillas', [it('tortilla_integral', u(2, 1))]],
    proteina: ['atun', [it('atun', g(140, 105))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(150))]], acompanamiento: ['aguacate'], aceite: [5, 2] } },
  { id: 'pdf_vie', nombre: 'Arroz integral, papa y salmón', def: {
    carbohidrato: ['arroz_integral_papa', [it('arroz_integral', g(100, 35)), it('papa', g(130, 45))]],
    proteina: ['salmon', [it('salmon', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['verduras_cocidas', [it('verduras_cocidas', g(200))]], acompanamiento: ['ninguno'], aceite: [5, 2] } },
  { id: 'pdf_sab', nombre: 'Arroz blanco, fríjoles y lomo de cerdo', def: {
    carbohidrato: ['arroz_blanco', [it('arroz_blanco', g(100, 35))]],
    proteina: ['cerdo', [it('cerdo', g(75, 55))]], legumbre: ['frijoles', [it('frijoles', g(100, 130))]],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'pdf_dom', nombre: 'Pasta integral con res magra', def: {
    carbohidrato: ['pasta_integral', [it('pasta_integral', g(130, 45))]],
    proteina: ['res', [it('res', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['salsa_tomate'], aceite: [5, 2] } },
  // Platos adicionales
  { id: 'garbanzos_pechuga', nombre: 'Arroz integral, garbanzos y pechuga', def: {
    carbohidrato: ['arroz_integral', [it('arroz_integral', g(130, 45))]],
    proteina: ['pechuga', [it('pechuga', g(75, 55))]], legumbre: ['garbanzos', [it('garbanzos', g(100, 130))]],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'quinua_tilapia', nombre: 'Quinua con tilapia', def: {
    carbohidrato: ['quinua', [it('quinua', g(130, 45))]],
    proteina: ['tilapia', [it('tilapia', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['verduras_cocidas', [it('verduras_cocidas', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'frijoles_pechuga', nombre: 'Arroz blanco, fríjoles y pechuga', def: {
    carbohidrato: ['arroz_blanco', [it('arroz_blanco', g(130, 45))]],
    proteina: ['pechuga', [it('pechuga', g(75, 55))]], legumbre: ['frijoles', [it('frijoles', g(100, 130))]],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'papa_res', nombre: 'Papa con res magra', def: {
    carbohidrato: ['papa', [it('papa', g(250, 85))]],
    proteina: ['res', [it('res', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'pasta_atun', nombre: 'Pasta integral con atún', def: {
    carbohidrato: ['pasta_integral', [it('pasta_integral', g(130, 45))]],
    proteina: ['atun', [it('atun', g(140, 105))]], legumbre: ['sin_legumbre'],
    verdura: ['verduras_cocidas', [it('verduras_cocidas', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'tortillas_pechuga', nombre: 'Tortillas integrales con pechuga', def: {
    carbohidrato: ['tortillas', [it('tortilla_integral', u(2, 1))]],
    proteina: ['pechuga', [it('pechuga', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(150))]], acompanamiento: ['aguacate'], aceite: [5, 2] } },
  { id: 'lentejas_huevo', nombre: 'Arroz integral, lentejas y huevo', def: {
    carbohidrato: ['arroz_integral', [it('arroz_integral', g(130, 45))]],
    proteina: ['huevo', [it('huevo', u(2, 1.5))]], legumbre: ['lentejas', [it('lentejas', g(100, 130))]],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
  { id: 'arepa_pernil', nombre: 'Arepa con pernil', def: {
    carbohidrato: ['arepa_maiz', [it('arepa_maiz', g(150, 50))]],
    proteina: ['pernil', [it('pernil', g(100, 75))]], legumbre: ['sin_legumbre'],
    verdura: ['ensalada', [it('ensalada', g(200))]], acompanamiento: ['ninguno'], aceite: [10, 4] } },
];

export const DIA_PLATO = { lun: 'pdf_lun', mar: 'pdf_mar', mie: 'pdf_mie', jue: 'pdf_jue', vie: 'pdf_vie', sab: 'pdf_sab', dom: 'pdf_dom' };

// ── Derivación de alternativas ──────────────────────────────────────────
const sumPor = (items, sexo, clave) => items.reduce((s, x) => {
  const f = FOOD[x.food];
  return s + (gramos(f, x[sexo]) * f.por100[clave]) / 100;
}, 0);
const round5 = (x) => Math.max(5, Math.round(x / 5) * 5);
const roundHalf = (x) => Math.max(0.5, Math.round(x * 2) / 2);

// Cantidad de un alimento que aporta `valor` de `clave`.
function cantidadPara(foodId, valor, clave) {
  const f = FOOD[foodId];
  const porG = f.por100[clave] / 100;
  const gr = valor / porG;
  if (f.gran === 0.5) return { u: roundHalf(gr / f.gPorUnidad) };
  return { g: round5(gr) };
}

function construirPlato(p) {
  const d = p.def;
  const ranuras = [];
  const sexos = ['H', 'M'];
  // carbohidrato
  {
    const [defId, defItems] = d.carbohidrato;
    const kcal = Object.fromEntries(sexos.map((s) => [s, sumPor(defItems, s, 'kcal')]));
    const opciones = CARBOS.map((c) => (c.id === defId
      ? { id: c.id, nombre: c.nombre, items: defItems }
      : { id: c.id, nombre: c.nombre, items: c.partes.map(([food, frac]) => ({
        food, H: cantidadPara(food, kcal.H * frac, 'kcal'), M: cantidadPara(food, kcal.M * frac, 'kcal') })) }));
    ranuras.push({ id: 'carbohidrato', porDefecto: defId, opciones });
  }
  // proteína
  {
    const [defId, defItems] = d.proteina;
    const prot = Object.fromEntries(sexos.map((s) => [s, sumPor(defItems, s, 'prot')]));
    const opciones = PROTEINAS.map((o) => {
      if (o.id === defId) return { id: o.id, nombre: o.nombre, items: defItems };
      const fijo = o.fijo || [];
      const resto = (s) => Math.max(0, prot[s] - sumPor(fijo, s, 'prot'));
      return { id: o.id, nombre: o.nombre, items: [...fijo,
        { food: o.food, H: cantidadPara(o.food, resto('H'), 'prot'), M: cantidadPara(o.food, resto('M'), 'prot') }] };
    });
    ranuras.push({ id: 'proteina', porDefecto: defId, opciones });
  }
  // legumbre
  {
    const [defId, defItems] = d.legumbre;
    const gr = defItems ? { H: defItems[0].H.g, M: defItems[0].M.g } : LEGUMBRE_ESTANDAR;
    const opciones = LEGUMBRES.map((o) => {
      if (o.vacia) return { id: o.id, nombre: o.nombre, vacia: true, items: [] };
      if (o.id === defId) return { id: o.id, nombre: o.nombre, items: defItems };
      return { id: o.id, nombre: o.nombre, items: [it(o.food, g(gr.H, gr.M))] };
    });
    ranuras.push({ id: 'legumbre', porDefecto: defId, opciones });
  }
  // verdura
  {
    const [defId, defItems] = d.verdura;
    const gr = { H: defItems[0].H.g, M: defItems[0].M.g };
    const opciones = VERDURAS.map((o) => (o.id === defId
      ? { id: o.id, nombre: o.nombre, items: defItems }
      : { id: o.id, nombre: o.nombre, items: [it(o.food, g(gr.H, gr.M))] }));
    ranuras.push({ id: 'verdura', porDefecto: defId, opciones });
  }
  // acompañamiento
  {
    const [defId] = d.acompanamiento;
    const opciones = ACOMPANAMIENTOS.map((o) => ({ id: o.id, nombre: o.nombre, vacia: !!o.vacia, items: o.items || [] }));
    ranuras.push({ id: 'acompanamiento', porDefecto: defId, opciones });
  }
  // aceite (fijo)
  ranuras.push({ id: 'aceite', porDefecto: 'aceite', opciones: [
    { id: 'aceite', nombre: 'Aceite de girasol', items: [it('aceite', g(d.aceite[0], d.aceite[1]))] }] });

  const meta = Object.fromEntries(RANURAS_ALMUERZO.map((r) => [r.id, r]));
  return {
    id: p.id,
    nombre: p.nombre,
    ranuras: ranuras.map((r) => ({ ...meta[r.id], ...r })),
  };
}

export const PLATOS = PLATOS_DEF.map(construirPlato);
export const PLATO = Object.freeze(Object.fromEntries(PLATOS.map((p) => [p.id, p])));

// Precios (la app los usa para desempatar en «Optimizar día» y los muestra en la lista de compras). Los del SIPSA del DANE de la semana
// (tools/sipsa.py) donde los hay; la tabla PRECIOS para lo que el SIPSA no cubre.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS } from '../public/js/core/menu.js';
import { costoDia as costoDiaCon } from '../public/js/core/costs.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

// COP por gramo (o ml) del ítem de compra. «u»: precios del hogar (Éxito, D1, Dollarcity, Mercado
// Libre; dic-2026; lista del 12-dic donde la hay); «e»: estimación sin verificar. Lo que se vende por
// unidad se pasa a gramos con el peso por unidad del catálogo (o un peso típico, anotado).
// Para regenerar con otros precios basta con cambiar esta tabla.
const LECHE = 3.61; // de aquí sale también el yogur casero
export const PRECIOS_FECHA = '2026-12-29'; // última revisión de la tabla: actualízala al cambiar precios
export const PRECIOS = {
  // Frutas
  aguacate: [1800 / 150, 'u'], banano: [602 / 100, 'u'], mango: [2388 / 200, 'u'], naranja: [3.6, 'u'],
  papaya: [5200 / 1500, 'u'], // unidad de ~1,5 kg (peso típico)
  pina: [6450 / 1400, 'u'], // unidad de ~1,4 kg (peso típico)
  fresa: [9.74, 'u'], mora: [13.2, 'u'],
  guayaba: [4, 'e'], mandarina: [4.5, 'e'], manzana: [8, 'e'], pera: [9, 'e'], arandanos: [55, 'e'],
  // Verduras
  tomate: [4.8, 'u'], tomate_salsa: [4.8, 'u'], zanahoria: [3.3, 'u'], brocoli: [7.79, 'u'], habichuela: [5.95, 'u'],
  lechuga: [16.61, 'u'], pepino: [1008 / 300, 'u'], papa: [3.96, 'u'], espinaca: [19.95, 'u'], cebollin: [5.98, 'u'],
  puerro: [3168 / 250, 'u'], // unidad de ~250 g (peso típico)
  calabacin: [18.76, 'u'], acelga: [2.8, 'u'], champinon: [24.86, 'u'], repollo: [2, 'e'],
  pimenton: [1680 / 180, 'u'], // unidad de ~180 g (peso típico)
  // Huevos y lácteos (yogur griego casero: 1 kg con ~2,5 L de leche)
  huevos: [15490 / 30 / 52, 'u'], leche: [LECHE, 'u'], yogur_griego: [LECHE * 2.5, 'u'], queso_campesino: [27.11, 'u'],
  // Carnes y pescados (peso de compra: crudo, con hueso en el pernil; conservas por peso neto)
  pechuga: [13.2, 'u'], pernil: [7.92, 'u'], cerdo: [17.86, 'u'], trucha: [29.88, 'u'],
  sardinas: [6990 / 280, 'u'], // conserva de pescado Carlo Forte (D1): 400 g brutos, 280 g escurridos, $6.990
  atun: [37, 'e'], res: [36.98, 'u'], salmon: [60, 'e'], tilapia: [22, 'e'],
  // Granos, panes y legumbres
  arepa_maiz: [3.98, 'u'], arroz_blanco: [6.36, 'u'], arroz_integral: [4.5, 'u'], avena: [4.7, 'u'],
  pasta_integral: [13.86, 'u'], tortillas: [4050 / 8 / 40, 'u'], tostadas_integrales: [30.29, 'u'],
  frijoles: [5.98, 'u'], lentejas: [3.18, 'u'],
  // Garbanzos: «muy similar a las demás legumbres» (hogar) → media de lentejas y fríjoles.
  garbanzos: [(3.18 + 5.98) / 2, 'u'],
  soya: [27400 / 2000, 'e'], // soya texturizada a granel: $27.400 los 2 kg (Mercado Libre, dic-2026; sin compra del hogar)
  arveja: [14, 'u'], // arveja verde congelada (no está en el SIPSA): $7.000 la bolsa de 500 g (hogar)
  pan_integral: [8000 / 570, 'u'] /* $8.000 la bolsa de 570 g (hogar) */, granola: [21000 / 1000, 'u'] /* $21.000 la bolsa de 1 kg (hogar) */, quinua: [17, 'u'],
  hojuelas_maiz: [20000 / 500, 'u'], // hojuelas de maíz: $20.000 la caja de 500 g en Éxito (hogar)
  // Frutos secos, semillas, aceite y polvos
  chia: [38.67, 'u'], ajonjoli: [38.67, 'u'], almendras: [60, 'u'], linaza: [28.16, 'u'], mani: [20.5, 'u'],
  semillas_girasol: [21.5, 'u'], aceite: [8.5, 'u'], semillas_calabaza: [60, 'u'],
  cacao: [60, 'u'], // en polvo sin azúcar: $60.000/kg (hogar)
  // Añadidos dic-2026, sin precio del hogar todavía (estimaciones):
  arepa_amarilla: [12, 'e'], platano: [3, 'e'], yuca: [2.5, 'e'], mazorca: [5, 'e'], ahuyama: [3, 'e'],
  bebida_almendras: [63.5, 'u'],
  proteina_vegetal: [32, 'u'], // chocolate o vainilla (Dollarcity)
  bebida_proteica: [1059 / 30, 'u'], // $1.059 por porción de 30 g
  creatina: [150000 / 300, 'u'], // Creatine Time (Vitanas): $150.000 el frasco de 300 g (300 porciones de 1 g)
};

// ── Precios de la semana con el SIPSA (DANE) ─────────────────────────────────────────────────────
// Todo ítem que el SIPSA cubre (tools/precios/sipsa-actual.json) se paga a su precio mayorista de esta
// semana —Bucaramanga si alguno de sus mercados lo reporta; si no, la mediana nacional— × MARGEN_TIENDA,
// la relación tienda/mayorista típica (calibrada una vez con compras del hogar, dic-2026), para que sea
// comparable con los precios de tienda de lo que el SIPSA no cubre. La tabla PRECIOS solo se usa para
// esos ítems (polvos, semillas, panes, lácteos líquidos…) o si no hay boletín.
// Fuente: DANE, SIPSA — Boletín semanal de precios mayoristas (www.dane.gov.co).
export const MARGEN_TIENDA = 1.23;
const DIR_PRECIOS = join(dirname(fileURLToPath(import.meta.url)), 'precios');
function leerSipsa(nombre) {
  try { return JSON.parse(readFileSync(join(DIR_PRECIOS, nombre), 'utf8')); } catch { return null; }
}
export const SIPSA_ACTUAL = leerSipsa('sipsa-actual.json');
// Gramos de compra de la app por unidad de precio del SIPSA: el huevo se cotiza por unidad (~52 g); las
// conservas por peso neto y la app las cuenta escurridas (sardinas 280 de 400 g; atún ~70 %).
export const GRAMOS_POR_UNIDAD_SIPSA = { huevos: 52, sardinas: 1000 * 280 / 400, atun: 700 };

export function precioVigente(item, actual = SIPSA_ACTUAL) {
  const act = actual?.productos?.[item];
  if (act) {
    const v = act.variantes.find((x) => x.bucaramanga) || act.variantes[0];
    const mayorista = v.bucaramanga ?? v.nacional;
    const gramos = GRAMOS_POR_UNIDAD_SIPSA[item] ?? 1000;
    return (mayorista / gramos) * MARGEN_TIENDA;
  }
  const tabla = PRECIOS[item];
  if (!tabla) throw new Error(`Sin precio para «${item}»`);
  return tabla[0];
}

const cachePrecio = new Map();
const precio = (item) => {
  if (!cachePrecio.has(item)) cachePrecio.set(item, precioVigente(item));
  return cachePrecio.get(item);
};

// Costo de un día para el hogar: gramos de compra × precio, con las latas ajustadas (envases.js).
export function costoDia(day, dia, hogar = HOGAR_POR_DEFECTO) {
  return costoDiaCon(day, dia, hogar, precio);
}

export const costoSemana = (dias, hogar = HOGAR_POR_DEFECTO) => DIAS.reduce((s, d) => s + costoDia(dias[d], d, hogar), 0);

// Datos de precios que muestra la app (Ajustes): semana del boletín y ciudad.
export function textoPreciosInfo() {
  const info = SIPSA_ACTUAL
    ? { fuente: 'DANE, SIPSA', semana: SIPSA_ACTUAL.semana, ciudad: SIPSA_ACTUAL.ciudad }
    : { fuente: null, semana: null, ciudad: null };
  return '// GENERADO por tools/gen-menus.mjs: semana de precios del SIPSA usada por los menús por precio.\n'
    + `export const PRECIOS_INFO = ${JSON.stringify(info)};\n`;
}

// Precio por gramo de cada ítem, para la app (core/costs.js).
export function textoPrecios() {
  const p = Object.fromEntries(Object.keys(PRECIOS).sort().map((k) => [k, Number(precioVigente(k).toFixed(2))]));
  // De dónde sale cada precio: sipsa (boletín de la semana × margen de tienda), hogar (compra del hogar) o estimado.
  const f = Object.fromEntries(Object.keys(PRECIOS).sort().map((k) => [k, SIPSA_ACTUAL?.productos?.[k] ? 'sipsa' : PRECIOS[k][1] === 'u' ? 'hogar' : 'estimado']));
  return '// GENERADO por tools/gen-menus.mjs: COP por gramo (o ml) de compra; ver tools/precios.mjs.\n'
    + `export const PRECIO_G = ${JSON.stringify(p)};\n`
    + `export const PRECIO_FUENTE = ${JSON.stringify(f)};\n`;
}

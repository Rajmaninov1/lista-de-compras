#!/usr/bin/env node
// Solo desarrollo (§14.7): propone el menú inicial «Muy económico» (public/js/data/muy-economico.js).
// Para cada día busca la combinación de desayuno, almuerzo y cena de menor costo con la que el día
// queda ≥ 97 (y válido) para el hogar por defecto; después comprueba que la semana quede ≥ 97.
// Nada más importa (ni variedad ni preferencias). Los precios viven solo aquí: la app no muestra precios.
//   node tools/gen-muy-economico.mjs                    → imprime la propuesta (no toca la app)
//   node tools/gen-muy-economico.mjs --escribir         → la escribe en muy-economico.js
//   node tools/gen-muy-economico.mjs --escribir --si-ahorra 3
//        → solo la escribe si cuesta al menos un 3 % menos que el menú actual con los precios de esta
//          semana (la tarea semanal la usa así para que el menú no cambie por poco).
// Precios: los del SIPSA del DANE de la semana (tools/sipsa.py, §14.8) donde los hay; la tabla PRECIOS
// solo para lo que el SIPSA no cubre.
// Tarda unos minutos: primero la semana más barata sin topes y, desde ella, la semana con variedad.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS, COMIDAS, defaultDay, diaInicial, aplicarCambio, ranurasDe, itemsDe, claveComida } from '../public/js/core/menu.js';
import { FOOD } from '../public/js/data/foods.js';
import { PLATOS } from '../public/js/data/lunches.js';
import { recorrerCompras } from '../public/js/core/shopping.js';
import { composicion } from '../public/js/core/recommend.js';
import { diaValido } from '../public/js/core/compat.js';
import { valorNotaDia, notaSemana } from '../public/js/core/score.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

export const NOTA_MIN = 97;

// COP por gramo (o ml) del ítem de compra. «u»: precios del hogar (Éxito, D1, Dollarcity, Mercado
// Libre; dic-2026; lista del 12-dic donde la hay); «e»: estimación sin verificar. Lo que se vende por
// unidad se pasa a gramos con el peso por unidad del catálogo (o un peso típico, anotado).
// Para regenerar con otros precios basta con cambiar esta tabla.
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
  huevos: [15490 / 30 / 52, 'u'], leche: [3.61, 'u'], yogur_griego: [9.03, 'u'], queso_campesino: [27.11, 'u'],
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
  arveja: [14, 'u'], // arveja verde congelada (no está en el SIPSA): $7.000 la bolsa de 500 g (hogar)
  pan_integral: [14, 'e'], granola: [32, 'e'], quinua: [30, 'e'],
  // Frutos secos, semillas, aceite y polvos
  chia: [38.67, 'u'], ajonjoli: [38.67, 'u'], almendras: [60, 'u'], linaza: [28.16, 'u'], mani: [20.5, 'u'],
  semillas_girasol: [21.5, 'u'], aceite: [8.5, 'u'], semillas_calabaza: [50, 'e'],
  // Añadidos dic-2026, sin precio del hogar todavía (estimaciones):
  cacao: [45, 'e'], platano: [3, 'e'], yuca: [2.5, 'e'], mazorca: [5, 'e'], ahuyama: [3, 'e'],
  bebida_almendras: [63.5, 'u'],
  proteina_vegetal: [32, 'u'], // chocolate o vainilla (Dollarcity)
  bebida_proteica: [1059 / 30, 'u'], // $1.059 por porción de 30 g
};

const H = HOGAR_POR_DEFECTO;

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
export function costoDia(day, dia, hogar = H) {
  let c = 0;
  recorrerCompras({ [dia]: day }, hogar, (item, g) => { c += g * precio(item); }, [dia]);
  return c;
}

const PESCADOS = new Set(['sardinas', 'atun', 'trucha', 'salmon', 'tilapia']);
const conPescado = (day) => PESCADOS.has(day.almuerzo.ranuras.proteina) && day.almuerzo.ranuras.proteina !== 'tilapia';
// Preferencia del hogar: verduras cocidas, más fáciles de digerir; nada de ensalada cruda.
export const VERDURAS_CRUDAS = new Set(['ensalada']);
const verdurasDe = (day) => [day.desayuno.verdura, day.almuerzo.ranuras.verdura]; // la cena no lleva verdura
const sinCrudas = (day) => !verdurasDe(day).some((v) => VERDURAS_CRUDAS.has(v));
function quitarCrudas(day) {
  let x = day;
  for (const comida of COMIDAS) {
    const actual = comida === 'almuerzo' ? x.almuerzo.ranuras.verdura : x[comida].verdura;
    if (VERDURAS_CRUDAS.has(actual)) x = aplicarCambio(x, { comida, ranura: 'verdura', opcion: 'verduras_cocidas' });
  }
  return x;
}
// Pedidos del hogar para que el día a día sea práctico:
// - una sola proteína en polvo por noche (la del tazón); el complemento no es otro polvo proteico;
// - legumbre y repollo nunca en el mismo almuerzo (juntos caen pesados y dan gases).
const POLVOS = new Set(['proteina_vegetal', 'bebida_proteica']);
const unPolvo = (day) => [day.cena.proteina, day.cena.complemento].filter((x) => POLVOS.has(x)).length <= 1;
const legumbreConRepollo = (day) => day.almuerzo.ranuras.legumbre !== 'sin_legumbre' && conRepollo('almuerzo', day);
const practico = (day) => unPolvo(day) && !legumbreConRepollo(day);
function hacerPractico(day) {
  let x = quitarCrudas(day);
  if (!unPolvo(x)) x = aplicarCambio(x, { comida: 'cena', ranura: 'complemento', opcion: 'bebida_almendras' });
  if (legumbreConRepollo(x)) x = aplicarCambio(x, { comida: 'almuerzo', ranura: 'verdura', opcion: 'calabacin' });
  return x;
}
const factible = (day, dia, pescado = false) => (!pescado || conPescado(day)) && sinCrudas(day) && practico(day)
  && diaValido(day, dia, H) && valorNotaDia(day, dia, H) >= NOTA_MIN;

// Movimientos de un paso: cada opción de cada ranura editable (y el plato del almuerzo).
function movimientos(day) {
  const out = [];
  for (const p of PLATOS) if (p.id !== day.almuerzo.plato) out.push({ comida: 'almuerzo', ranura: 'plato', opcion: p.id });
  for (const comida of COMIDAS) {
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false || r.id === 'aceite') continue;
      const actual = comida === 'almuerzo' ? day.almuerzo.ranuras[r.id] : day[comida][r.id];
      for (const o of r.opciones) {
        if (o.id !== actual && !(r.id === 'verdura' && VERDURAS_CRUDAS.has(o.id))) out.push({ comida, ranura: r.id, opcion: o.id });
      }
    }
  }
  return out;
}

const clave = (day) => JSON.stringify(day);

// Búsqueda local: mejor movimiento de 1 paso que baja el costo; si no hay, de 2 pasos.
// pen(x): penalización que se suma al costo (repeticiones de más, ver variedad).
function descenso(inicio, dia, pescado = false, pen = () => 0) {
  let day = inicio;
  let costo = costoDia(day, dia) + pen(day);
  // El vecino más barato que el día actual y factible (el primero en caso de empate).
  const mejorDe = (vecinos) => {
    let mejor = null;
    for (const x of vecinos) {
      const c = costoDia(x, dia) + pen(x);
      if (c < costo - 1e-6 && (!mejor || c < mejor.c) && factible(x, dia, pescado)) mejor = { x, c };
    }
    return mejor;
  };
  for (;;) {
    const mejor = mejorDe(vecinos1(day)) ?? mejorDe(vecinos2(day));
    if (!mejor) return { day, costo };
    day = mejor.x;
    costo = mejor.c;
  }
}

// Días a un movimiento del actual.
function* vecinos1(day) {
  for (const m of movimientos(day)) yield aplicarCambio(day, m);
}

// Días a dos movimientos en ranuras distintas, sin repetir.
function* vecinos2(day) {
  const vistos = new Set();
  for (const a of movimientos(day)) {
    const xa = aplicarCambio(day, a);
    for (const b of movimientos(xa)) {
      if (b.comida === a.comida && b.ranura === a.ranura) continue;
      const x = aplicarCambio(xa, b);
      const k = clave(x);
      if (vistos.has(k)) continue;
      vistos.add(k);
      yield x;
    }
  }
}

// Mejor día con y sin pescado graso o semigraso (sardinas, atún, trucha, salmón) en el almuerzo.
function mejorDia(d, pescado) {
  let inicios = [diaInicial(d, 'economico'), diaInicial(d, 'variado'), defaultDay(d)].map(hacerPractico);
  if (pescado) {
    inicios = inicios.flatMap((x) => ['sardinas', 'trucha', 'atun'].map((p) => aplicarCambio(x, { comida: 'almuerzo', ranura: 'proteina', opcion: p })));
  }
  let mejor = null;
  for (const i of inicios.filter((x) => factible(x, d, pescado))) {
    const r = descenso(i, d, pescado);
    if (!mejor || r.costo < mejor.costo) mejor = r;
  }
  return mejor;
}

// La semana también debe quedar ≥ 97: el omega-3 se califica sobre la media semanal, así que se
// elige en qué días va pescado (de los 2⁷ repartos, el más barato con la semana ≥ 97).
export function generar() {
  const sin = Object.fromEntries(DIAS.map((d) => [d, mejorDia(d, false)]));
  const con = Object.fromEntries(DIAS.map((d) => [d, mejorDia(d, true)]));
  let mejor = null;
  for (let m = 0; m < 1 << DIAS.length; m++) {
    const dias = {};
    let costo = 0;
    let ok = true;
    DIAS.forEach((d, i) => {
      const r = (m >> i) & 1 ? con[d] : sin[d];
      if (!r) { ok = false; return; }
      dias[d] = r.day; costo += r.costo;
    });
    if (!ok || (mejor && costo >= mejor.costo)) continue;
    if (notaSemana(dias, H).nota >= NOTA_MIN) mejor = { dias, costo };
  }
  if (!mejor) throw new Error('Ningún reparto de pescado deja la semana ≥ 97');
  return mejor.dias;
}

// ── Variedad (§14.7): topes de repetición por semana ────────────────────────────────────────────
// Ninguna comida completa ni ninguna proteína de almuerzo más de 2 veces; ni la misma fruta, pan,
// fruto seco, carbohidrato o verdura del desayuno más de 3 veces; ni la misma legumbre más de 2
// (rotan lentejas, fríjoles, garbanzos y arveja) ni la misma verdura del almuerzo más de 4;
// ninguna legumbre en días seguidos; repollo en una sola comida por día (pedido del hogar: que la
// dieta no se sienta repetitiva); y pescado graso 2 días o más, con arveja o garbanzos.
export const TOPES = { comida: 2, proteina: 2, detalle: 3, legumbre: 2, verduraAlmuerzo: 4, repolloDia: 1 };

// ¿Lleva repollo la comida? (solo, en una mezcla de verduras o como hoja)
const tieneRepollo = (food) => FOOD[food].compra.item === 'repollo' || !!FOOD[food].compra.partes?.some((p) => p.item === 'repollo');
const cacheRepollo = new Map();
export function conRepollo(comida, day) {
  const k = `${comida}|${claveComida(comida, day)}`;
  if (!cacheRepollo.has(k)) cacheRepollo.set(k, itemsDe(comida, day).some((x) => tieneRepollo(x.food)));
  return cacheRepollo.get(k);
}
export const comidasConRepollo = (day) => COMIDAS.filter((c) => conRepollo(c, day)).length;
// Pescado (hogar): al menos 2 días de pescado graso o semigraso, acompañado de arveja o garbanzos.
export const MIN_PESCADO = 2;
export const PESCADO_GRASO = new Set(['sardinas', 'trucha', 'salmon']);
export const LEGUMBRE_CON_PESCADO = new Set(['arveja', 'garbanzos']);
export function rasgos(day) {
  const { desayuno: de, cena: ce, almuerzo: al } = day;
  return [
    [`D:${JSON.stringify(de)}`, TOPES.comida], [`A:${composicion(day)}`, TOPES.comida],
    [`C:${JSON.stringify(ce)}`, TOPES.comida], [`P:${al.ranuras.proteina}`, TOPES.proteina],
    [`fruta-d:${de.fruta}`, TOPES.detalle], [`fruta-c:${ce.fruta}`, TOPES.detalle], [`pan:${de.pan}`, TOPES.detalle],
    [`fruto:${de.fruto_seco}`, TOPES.detalle], [`carbo:${al.ranuras.carbohidrato}`, TOPES.detalle],
    [`verdura-d:${de.verdura}`, TOPES.detalle],
    // Que el almuerzo no sea siempre el mismo plato: legumbre y verdura como mucho 4 días cada una.
    [`legumbre:${al.ranuras.legumbre}`, TOPES.legumbre], [`verdura-a:${al.ranuras.verdura}`, TOPES.verduraAlmuerzo],
  ];
}
// Repeticiones por encima de los topes (0 = cumple).
export function excesoVariedad(dias) {
  const n = new Map();
  let exceso = 0;
  for (const d of Object.keys(dias)) {
    for (const [k, tope] of rasgos(dias[d])) {
      const v = (n.get(k) || 0) + 1;
      if (v > tope) exceso += 1;
      n.set(k, v);
    }
  }
  // Repollo como mucho en TOPES.repolloDia comidas por día.
  for (const d of Object.keys(dias)) exceso += Math.max(0, comidasConRepollo(dias[d]) - TOPES.repolloDia);
  // Ninguna legumbre en días seguidos (tampoco de domingo al lunes siguiente).
  DIAS.forEach((d, i) => {
    const sig = DIAS[(i + 1) % DIAS.length];
    const l = dias[d]?.almuerzo.ranuras.legumbre;
    if (l && l !== 'sin_legumbre' && dias[sig] && dias[sig].almuerzo.ranuras.legumbre === l) exceso += 1;
  });
  return exceso;
}

// Pescado graso o semigraso al menos MIN_PESCADO días (omega-3); en una semana a medio armar solo
// cuenta lo que ya no cabe en los días que faltan. Esos días, la legumbre es arveja o garbanzos.
export function excesoPescado(dias) {
  const dec = DIAS.filter((d) => dias[d]);
  const conPez = dec.filter((d) => PESCADO_GRASO.has(dias[d].almuerzo.ranuras.proteina));
  let exceso = Math.max(0, MIN_PESCADO - conPez.length - (DIAS.length - dec.length));
  for (const d of conPez) if (!LEGUMBRE_CON_PESCADO.has(dias[d].almuerzo.ranuras.legumbre)) exceso += 1;
  return exceso;
}
export const cumplePescado = (dias) => excesoPescado(dias) === 0;
export const cumpleVariedad = (dias) => excesoVariedad(dias) === 0;
const PENALIZACION = 1e7; // COP por repetición de más: domina cualquier diferencia de costo

// Con variedad: se construye la semana día a día (cada día, lo más barato que respeta los topes con
// los días ya elegidos) y luego se reoptimiza cada día con el resto fijo hasta que nada mejora.
// Si la semana no llega a 97 (omega-3), se exige pescado en los días necesarios.
export function generarConVariedad(semilla) {
  const inicios = (d) => {
    const base = [semilla[d], diaInicial(d, 'economico'), diaInicial(d, 'variado'), defaultDay(d)];
    const prot = ['pechuga', 'pernil', 'cerdo', 'sardinas', 'trucha', 'atun', 'huevo'];
    return base.flatMap((x) => [x, ...prot.map((p) => aplicarCambio(x, { comida: 'almuerzo', ranura: 'proteina', opcion: p }))]).map(hacerPractico);
  };
  const optimizar = (dias, d, pescado) => {
    const otros = Object.fromEntries(Object.entries(dias).filter(([k]) => k !== d));
    const pen = (x) => { const w = { ...otros, [d]: x }; return PENALIZACION * (excesoVariedad(w) + excesoPescado(w)); };
    let mejor = null;
    const vistos = new Set();
    for (const i of [dias[d], ...inicios(d)].filter(Boolean)) {
      const k = clave(i);
      if (vistos.has(k) || !factible(i, d, pescado)) continue;
      vistos.add(k);
      const r = descenso(i, d, pescado, pen);
      if (!mejor || r.costo < mejor.costo) mejor = r;
    }
    return mejor;
  };
  const construir = (pescadoEn) => {
    let dias = {};
    for (const d of DIAS) {
      const r = optimizar(dias, d, pescadoEn.has(d));
      if (!r) { if (process.env.DEBUG) console.error('sin inicio factible para', d, [...pescadoEn]); return null; }
      dias = { ...dias, [d]: r.day };
    }
    for (let pasada = 0; pasada < 3; pasada++) {
      let cambio = false;
      for (const d of DIAS) {
        const r = optimizar(dias, d, pescadoEn.has(d));
        if (r && clave(r.day) !== clave(dias[d])) { dias = { ...dias, [d]: r.day }; cambio = true; }
      }
      if (!cambio) break;
    }
    return cumpleVariedad(dias) && cumplePescado(dias) ? dias : null;
  };
  let dias = construir(new Set());
  if (process.env.DEBUG) console.error('sin pescado obligatorio:', dias ? notaSemana(dias, H).nota.toFixed(2) : 'null');
  if (!dias || notaSemana(dias, H).nota < NOTA_MIN) {
    // Pescado obligatorio en los días con pescado de la semilla (los más baratos para llevarlo).
    const conPez = new Set(DIAS.filter((d) => conPescado(semilla[d])));
    dias = construir(conPez);
  }
  if (!dias || notaSemana(dias, H).nota < NOTA_MIN) throw new Error('Sin semana variada ≥ 97');
  return dias;
}

const costoSemana = (dias) => DIAS.reduce((s, d) => s + costoDia(dias[d], d), 0);
const mil = (x) => `$${Math.round(x / 1000)} mil`;

export function serializar(dias, sinVariedad = null) {
  const obj = (o) => `{ ${Object.entries(o).filter(([k]) => k !== 'aceite').map(([k, v]) => `${k}: '${v}'`).join(', ')} }`;
  const ref = Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, 'economico')]));
  const notas = DIAS.map((d) => valorNotaDia(dias[d], d, H).toFixed(2)).join(' / ');
  const L = [
    '// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».',
    '// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para',
    '// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida',
    '// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del',
    '// desayuno como mucho 3; cada legumbre como mucho 2 y nunca en días seguidos; verdura del almuerzo como',
    '// mucho 4; pescado graso (sardinas, trucha o salmón) 2 días o más, con arveja o garbanzos; verduras cocidas, sin ensalada cruda; repollo en una comida por día como mucho y nunca con legumbre;\n// una sola proteína en polvo por noche; almuerzo con mínimos servibles (core/portions.js). Costos: precios mayoristas',
    `// del SIPSA del DANE${SIPSA_ACTUAL ? ` (${SIPSA_ACTUAL.ciudad}, ${SIPSA_ACTUAL.semana})` : ''} × ${MARGEN_TIENDA}; lo que el SIPSA no cubre, con precios del hogar (dic-2026).`,
    `// Notas lun→dom: ${notas} · semana ${notaSemana(dias, H).nota.toFixed(2)}`,
    `// Costo estimado de la semana (hogar por defecto, sin suplementos): ${mil(costoSemana(dias))}`
      + (sinVariedad ? ` · sin topes de variedad ${mil(costoSemana(sinVariedad))}` : '') + ` · económico ${mil(costoSemana(ref))}`,
    'export const MUY_ECONOMICO = {',
  ];
  for (const comida of ['desayuno', 'cena']) {
    L.push(`  ${comida}: {`);
    for (const d of DIAS) L.push(`    ${d}: ${obj(dias[d][comida])},`);
    L.push('  },');
  }
  L.push('  almuerzo: {');
  for (const d of DIAS) L.push(`    ${d}: { plato: '${dias[d].almuerzo.plato}', ranuras: ${obj(dias[d].almuerzo.ranuras)} },`);
  L.push('  },', '};', '');
  return L.join('\n');
}

// Datos de precios que muestra la app (Ajustes): semana del boletín y ciudad.
export function textoPreciosInfo() {
  const info = SIPSA_ACTUAL
    ? { fuente: 'DANE, SIPSA', semana: SIPSA_ACTUAL.semana, ciudad: SIPSA_ACTUAL.ciudad }
    : { fuente: null, semana: null, ciudad: null };
  return '// GENERADO por tools/gen-muy-economico.mjs: semana de precios del SIPSA usada por el menú muy económico.\n'
    + `export const PRECIOS_INFO = ${JSON.stringify(info)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const out = join(raiz, 'public/js/data/muy-economico.js');
  const i = process.argv.indexOf('--si-ahorra');
  const umbral = i > 0 ? Number(process.argv[i + 1]) / 100 : null;
  const barato = generar();
  const nuevo = generarConVariedad(barato);
  const texto = serializar(nuevo, barato);
  let escribir = process.argv.includes('--escribir');
  if (escribir && umbral !== null) {
    const actual = Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, 'muy_economico')]));
    const cA = costoSemana(actual); const cN = costoSemana(nuevo);
    escribir = cN <= cA * (1 - umbral);
    console.error(`Menú actual ${mil(cA)} · propuesta ${mil(cN)} (${(100 * (cN / cA - 1)).toFixed(1)} %): ${escribir ? 'se reemplaza' : 'se mantiene el actual'}`);
  }
  if (escribir) writeFileSync(out, texto);
  if (process.argv.includes('--escribir')) writeFileSync(join(raiz, 'public/js/data/precios-info.js'), textoPreciosInfo());
  console.log(texto);
}

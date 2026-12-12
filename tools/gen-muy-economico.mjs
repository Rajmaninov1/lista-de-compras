#!/usr/bin/env node
// Solo desarrollo (§14.7): genera public/js/data/muy-economico.js, el menú inicial «Muy económico».
// Para cada día busca la combinación de desayuno, almuerzo y cena de menor costo con la que el día
// queda ≥ 97 (y válido) para el hogar por defecto; después comprueba que la semana quede ≥ 97.
// Nada más importa (ni variedad ni preferencias). Los precios viven solo aquí: la app no muestra precios.
//   node tools/gen-muy-economico.mjs           → escribe muy-economico.js
//   node tools/gen-muy-economico.mjs --check   → comprueba que muy-economico.js coincide

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS, COMIDAS, defaultDay, diaInicial, aplicarCambio, ranurasDe } from '../public/js/core/menu.js';
import { PLATOS } from '../public/js/data/lunches.js';
import { FOOD } from '../public/js/data/foods.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { escalasEnvase } from '../public/js/core/envases.js';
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
  calabacin: [18.76, 'u'], acelga: [2.8, 'u'], champinon: [24.86, 'u'],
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
  pan_integral: [14, 'e'], granola: [32, 'e'], quinua: [30, 'e'], garbanzos: [10, 'e'],
  // Frutos secos, semillas, aceite y polvos
  chia: [38.67, 'u'], ajonjoli: [38.67, 'u'], almendras: [60, 'u'], linaza: [28.16, 'u'], mani: [20.5, 'u'],
  semillas_girasol: [21.5, 'u'], aceite: [8.5, 'u'], semillas_calabaza: [50, 'e'],
  bebida_almendras: [63.5, 'u'], proteina_chocolate: [32, 'u'], proteina_vainilla: [32.5, 'e'], // sin precio: desempata a favor de la de chocolate
};

const H = HOGAR_POR_DEFECTO;
const precio = (item) => {
  const p = PRECIOS[item];
  if (!p) throw new Error(`Sin precio para «${item}»`);
  return p[0];
};

// Costo de un día para el hogar: gramos de compra × precio, con las latas ajustadas (envases.js).
export function costoDia(day, dia, hogar = H) {
  const esc = escalasEnvase(day, dia, hogar);
  let c = 0;
  for (const comida of COMIDAS) {
    for (const p of hogar) {
      for (const x of porcionesComida(comida, day, dia, p, esc[comida] ?? null)) {
        const compra = FOOD[x.food].compra;
        if (compra.partes) for (const pt of compra.partes) c += x.g * pt.frac * (pt.factor ?? 1) * precio(pt.item);
        else c += x.g * (compra.factor ?? 1) * precio(compra.item);
      }
    }
  }
  return c;
}

const PESCADOS = new Set(['sardinas', 'atun', 'trucha', 'salmon', 'tilapia']);
const conPescado = (day) => PESCADOS.has(day.almuerzo.ranuras.proteina) && day.almuerzo.ranuras.proteina !== 'tilapia';
const factible = (day, dia, pescado = false) => (!pescado || conPescado(day))
  && diaValido(day, dia, H) && valorNotaDia(day, dia, H) >= NOTA_MIN;

// Movimientos de un paso: cada opción de cada ranura editable (y el plato del almuerzo).
function movimientos(day) {
  const out = [];
  for (const p of PLATOS) if (p.id !== day.almuerzo.plato) out.push({ comida: 'almuerzo', ranura: 'plato', opcion: p.id });
  for (const comida of COMIDAS) {
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false || r.id === 'aceite') continue;
      const actual = comida === 'almuerzo' ? day.almuerzo.ranuras[r.id] : day[comida][r.id];
      for (const o of r.opciones) if (o.id !== actual) out.push({ comida, ranura: r.id, opcion: o.id });
    }
  }
  return out;
}

const clave = (day) => JSON.stringify(day);

// Búsqueda local: mejor movimiento de 1 paso que baja el costo; si no hay, de 2 pasos.
function descenso(inicio, dia, pescado = false) {
  let day = inicio;
  let costo = costoDia(day, dia);
  for (;;) {
    let mejor = null;
    for (const m of movimientos(day)) {
      const x = aplicarCambio(day, m);
      const c = costoDia(x, dia);
      if (c < costo - 1e-6 && (!mejor || c < mejor.c) && factible(x, dia, pescado)) mejor = { x, c };
    }
    if (!mejor) {
      const vistos = new Set();
      for (const a of movimientos(day)) {
        const xa = aplicarCambio(day, a);
        for (const b of movimientos(xa)) {
          if (b.comida === a.comida && b.ranura === a.ranura) continue;
          const x = aplicarCambio(xa, b);
          const k = clave(x);
          if (vistos.has(k)) continue;
          vistos.add(k);
          const c = costoDia(x, dia);
          if (c < costo - 1e-6 && (!mejor || c < mejor.c) && factible(x, dia, pescado)) mejor = { x, c };
        }
      }
    }
    if (!mejor) return { day, costo };
    day = mejor.x;
    costo = mejor.c;
  }
}

// Mejor día con y sin pescado graso o semigraso (sardinas, atún, trucha, salmón) en el almuerzo.
function mejorDia(d, pescado) {
  let inicios = [diaInicial(d, 'economico'), diaInicial(d, 'variado'), defaultDay(d)];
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

const costoSemana = (dias) => DIAS.reduce((s, d) => s + costoDia(dias[d], d), 0);
const mil = (x) => `$${Math.round(x / 1000)} mil`;

export function serializar(dias) {
  const obj = (o) => `{ ${Object.entries(o).filter(([k]) => k !== 'aceite').map(([k, v]) => `${k}: '${v}'`).join(', ')} }`;
  const ref = Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, 'economico')]));
  const notas = DIAS.map((d) => valorNotaDia(dias[d], d, H).toFixed(2)).join(' / ');
  const L = [
    '// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».',
    '// Menú inicial «Muy económico»: para cada día, la combinación de menor costo con nota ≥ 97 para el',
    '// hogar por defecto (2 H + 2 M); sin otros criterios. Costos con precios del hogar (dic-2026) y algunas estimaciones.',
    `// Notas lun→dom: ${notas} · semana ${notaSemana(dias, H).nota.toFixed(2)}`,
    `// Costo estimado de la semana (hogar por defecto, sin suplementos): ${mil(costoSemana(dias))} · económico ${mil(costoSemana(ref))}`,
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(dirname(fileURLToPath(import.meta.url)), '../public/js/data/muy-economico.js');
  const texto = serializar(generar());
  if (process.argv.includes('--check')) {
    if (readFileSync(out, 'utf8') !== texto) { console.error('muy-economico.js no coincide: npm run muy-economico'); process.exit(1); }
    console.log('muy-economico.js coincide');
  } else {
    writeFileSync(out, texto);
    console.log(texto);
  }
}

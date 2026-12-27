#!/usr/bin/env node
// Solo desarrollo (§14.2): genera public/js/data/rotation.js en dos pasadas, de forma determinista.
//   node tools/gen-rotacion.mjs           → escribe rotation.js
//   node tools/gen-rotacion.mjs --check   → comprueba que rotation.js coincide (sin escribir)

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS, defaultDay, diaConRotacion, itemsDe } from '../public/js/core/menu.js';
import { DESAYUNO } from '../public/js/data/breakfast.js';
import { CENA } from '../public/js/data/dinner.js';
import { calcularUmbrales, cumpleCon, semanaPDF } from '../public/js/core/thresholds.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { valorNotaDia } from '../public/js/core/score.js';
import { generarLista } from '../public/js/core/shopping.js';
import { HOGAR_POR_DEFECTO, personaPorDefecto } from '../public/js/core/household.js';
import { K0 } from '../public/js/core/portions.js';

export const TOPE_ITEMS_EXTRA = 10;
export const NOTA_OBJETIVO = 97;
const PLANTILLA = { desayuno: DESAYUNO, cena: CENA };

// Hogares de prueba: el hogar por defecto y una persona sola en cada combinación.
export function hogaresPrueba() {
  const out = [HOGAR_POR_DEFECTO];
  for (const g of ['H', 'M']) {
    for (const K of [1200, K0[g], 3000]) {
      for (const sup of [true, false]) out.push([{ ...personaPorDefecto(g, `t${g}${K}${sup}`), kcal: K, suplementos: sup }]);
    }
  }
  return out;
}

export function ordenRanuras() {
  const editables = (c) => PLANTILLA[c].ranuras.filter((r) => r.editable !== false).map((r) => [c, r.id]);
  const frutas = [['desayuno', 'fruta'], ['cena', 'fruta']];
  const resto = [...editables('desayuno'), ...editables('cena')].filter(([c, r]) => r !== 'fruta' || !frutas.some(([c2]) => c2 === c));
  return [...frutas, ...resto];
}

const semanaCon = (rot) => Object.fromEntries(DIAS.map((d) => [d, diaConRotacion(d, rot)]));
const numItems = (dias) => generarLista(dias, HOGAR_POR_DEFECTO).reduce((s, g) => s + g.items.length, 0);

function comidaFoods(comida, day) {
  return new Set(itemsDe(comida, day).filter((it) => (it.H.g ?? it.H.u) > 0 || (it.M.g ?? it.M.u) > 0).map((it) => it.food));
}

export function generarRotacion() {
  const pruebas = hogaresPrueba().map((h) => h.map((p) => ({ p, u: calcularUmbrales(p, semanaPDF()) })));
  const pdf = Object.fromEntries(DIAS.map((d) => [d, defaultDay(d)]));
  const notaPDF = Object.fromEntries(DIAS.map((d) => [d, valorNotaDia(pdf[d], d, HOGAR_POR_DEFECTO)]));
  const itemsPDF = numItems(pdf);

  // Evalúa una rotación: null si no cumple; si cumple, { items, min, media }.
  function evaluar(rot) {
    const dias = semanaCon(rot);
    for (const d of DIAS) {
      const des = comidaFoods('desayuno', dias[d]);
      for (const f of comidaFoods('cena', dias[d])) if (des.has(f)) return null;
    }
    const items = numItems(dias);
    if (items > itemsPDF + TOPE_ITEMS_EXTRA) return null;
    for (const h of pruebas) {
      for (const d of DIAS) for (const { p, u } of h) if (!cumpleCon(nutrientesDia(dias[d], d, p), u)) return null;
    }
    const notas = DIAS.map((d) => valorNotaDia(dias[d], d, HOGAR_POR_DEFECTO));
    if (DIAS.some((d, i) => notas[i] < notaPDF[d] - 1)) return null;
    return { items, min: Math.min(...notas), media: notas.reduce((a, b) => a + b, 0) / notas.length, notas };
  }

  const rot = { desayuno: {}, cena: {} };
  const elegir = (comida, ranura, candidatos) => {
    let base = evaluar(rot);
    const itemsBase = base ? base.items : numItems(semanaCon(rot));
    let mejor = null;
    candidatos.forEach((cand, idx) => {
      const prueba = { ...rot, [comida]: { ...rot[comida], [ranura]: cand } };
      const r = evaluar(prueba);
      if (!r) return;
      // Primero, que todos los días queden ≥ 97 (NOTA_OBJETIVO); luego, menos ítems nuevos en la
      // lista; luego, mejor nota mínima y media.
      const x = { cand, ok97: r.min >= NOTA_OBJETIVO, nuevos: r.items - itemsBase, min: r.min, media: r.media, idx };
      if (!mejor || (x.ok97 && !mejor.ok97) || (x.ok97 === mejor.ok97 && (x.nuevos < mejor.nuevos
        || (x.nuevos === mejor.nuevos && (x.min > mejor.min + 1e-12
          || (Math.abs(x.min - mejor.min) <= 1e-12 && (x.media > mejor.media + 1e-12
            || (Math.abs(x.media - mejor.media) <= 1e-12 && x.idx < mejor.idx)))))))) mejor = x;
    });
    base = null;
    return mejor ? mejor.cand : null;
  };

  const orden = ordenRanuras();
  const alternativas = (c, r) => {
    const def = PLANTILLA[c].ranuras.find((x) => x.id === r);
    return [def.porDefecto, def.opciones.map((o) => o.id).filter((id) => id !== def.porDefecto)];
  };
  // Pasada 1: 2 opciones por ranura.
  for (const [c, r] of orden) {
    const [op0, alts] = alternativas(c, r);
    const cand = elegir(c, r, alts.map((a) => [op0, a]));
    if (cand) rot[c][r] = cand;
  }
  // Pasada 2: ampliar a 3 donde haya margen.
  for (const [c, r] of orden) {
    if (!rot[c][r]) continue;
    const [op0, alts] = alternativas(c, r);
    const a = rot[c][r][1];
    const antes = evaluar(rot);
    const cand = elegir(c, r, alts.filter((b) => b !== a).map((b) => [op0, a, b]));
    if (!cand) continue;
    // Ampliar solo si no baja de 97 un día que ya estaba en 97 o más.
    const despues = evaluar({ ...rot, [c]: { ...rot[c], [r]: cand } });
    if (despues && (despues.min >= NOTA_OBJETIVO || !antes || antes.min < NOTA_OBJETIVO)) rot[c][r] = cand;
  }
  const final = evaluar(rot);
  return { rot, resumen: { itemsPDF, items: final.items, notas: final.notas, notasPDF: DIAS.map((d) => notaPDF[d]) } };
}

export function serializar({ rot, resumen }) {
  const fmt = (xs) => xs.map((x) => x.toFixed(2)).join(' / ');
  const lineas = [];
  for (const c of ['desayuno', 'cena']) {
    lineas.push(`  ${c}: {`);
    for (const [r, ops] of Object.entries(rot[c])) lineas.push(`    ${r}: ${JSON.stringify(ops)},`);
    lineas.push('  },');
  }
  return `// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): ${resumen.items} ítems (PDF: ${resumen.itemsPDF}).
// Notas lun→dom, variado: ${fmt(resumen.notas)}
// Notas lun→dom, PDF:     ${fmt(resumen.notasPDF)}
export const ROTACION = {
${lineas.join('\n')}
};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), '../public/js/data/rotation.js');
  const texto = serializar(generarRotacion());
  if (process.argv.includes('--check')) {
    const { readFileSync } = await import('node:fs');
    if (readFileSync(out, 'utf8') !== texto) { console.error('rotation.js no coincide con la generación'); process.exit(1); }
    console.log('rotation.js coincide');
  } else {
    writeFileSync(out, texto);
    console.log(texto);
  }
}

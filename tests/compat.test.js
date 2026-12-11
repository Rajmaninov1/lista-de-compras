// T3, T5, T6 (§5.4, §7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, defaultDay, aplicarCambio, COMIDAS, ranurasDe, PLATOS } from '../public/js/core/menu.js';
import {
  diaValido, estadoOpcion, estadosComida, solucionesDia, cambiosDe, almuerzosCompatibles, OK, CAMBIO, BLOQ,
} from '../public/js/core/compat.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

const H = HOGAR_POR_DEFECTO;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('T3: los 7 días por defecto son válidos (hogar por defecto, aleatorios, extremos, con y sin suplementos)', () => {
  const hogares = [H];
  const r = rng(42);
  for (let i = 0; i < 25; i++) {
    const n = 1 + Math.floor(r() * 12);
    hogares.push(Array.from({ length: n }, (_, j) => ({
      id: `x${j}`, genero: r() < 0.5 ? 'H' : 'M', kcal: 1200 + Math.round(r() * 180) * 10, suplementos: r() < 0.5,
    })));
  }
  for (const g of ['H', 'M']) {
    for (const K of [1200, 3000]) for (const sup of [true, false]) hogares.push([{ id: 'e', genero: g, kcal: K, suplementos: sup }]);
  }
  for (const h of hogares) for (const d of DIAS) assert.ok(diaValido(defaultDay(d), d, h), `${d} inválido para ${JSON.stringify(h)}`);
});

test('T3: la opción por defecto nunca está 🔒 en su día por defecto', () => {
  for (const d of DIAS) {
    const def = defaultDay(d);
    for (const c of COMIDAS) {
      for (const r of ranurasDe(c, def)) {
        if (r.editable === false) continue;
        for (const o of r.opciones) {
          if (o.id === r.porDefecto) continue;
          const otro = aplicarCambio(def, { comida: c, ranura: r.id, opcion: o.id });
          assert.equal(estadoOpcion(otro, d, H, c, r.id, r.porDefecto).estado, OK, `${d} ${c}.${r.id}`);
        }
      }
    }
  }
});

test('T5: escenario del usuario (naranja + champiñón o calabacín y champiñón)', () => {
  for (const verdura of ['calabacin_champinon', 'champinon']) {
    let day = aplicarCambio(defaultDay('lun'), { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' });
    day = aplicarCambio(day, { comida: 'desayuno', ranura: 'verdura', opcion: verdura });
    const est = estadosComida(day, 'lun', H, 'almuerzo').plato;
    const est2 = estadosComida(day, 'lun', H, 'almuerzo').plato;
    assert.deepEqual(est, est2, 'determinista');
    const oks = Object.entries(est).filter(([, e]) => e === OK).length;
    assert.ok(oks >= 1);
    assert.equal(almuerzosCompatibles(day, 'lun', H), oks);
    for (const [plato, e] of Object.entries(est)) {
      if (e !== CAMBIO) continue;
      const { dia: d2, soluciones } = estadoOpcion(day, 'lun', H, 'almuerzo', 'plato', plato, { conSoluciones: true });
      for (const s of soluciones) assert.ok(diaValido(aplicarCambio(d2, s), 'lun', H));
    }
  }
});

test('T6: propiedades de compatibilidad en toda la semana por defecto', () => {
  let hay = { ok: 0, cambio: 0, bloq: 0 };
  for (const d of DIAS) {
    const day = defaultDay(d);
    for (const c of COMIDAS) {
      for (const [ranura, ops] of Object.entries(estadosComida(day, d, H, c))) {
        for (const [opcion, e] of Object.entries(ops)) {
          if (!e) continue;
          hay[e]++;
          const r = estadoOpcion(day, d, H, c, ranura, opcion, { conSoluciones: true });
          if (e === OK) assert.ok(diaValido(r.dia, d, H));
          if (e === CAMBIO) {
            assert.ok(r.soluciones.length > 0);
            for (const s of r.soluciones) {
              assert.ok(diaValido(aplicarCambio(r.dia, s), d, H));
              if (c === 'almuerzo') assert.notEqual(s.ranura, 'plato', 'al evaluar el almuerzo no se cambia de plato');
            }
          }
          if (e === BLOQ) {
            // Fuerza bruta sobre todos los vecinos (con cambio de plato salvo para el almuerzo).
            const vecinos = cambiosDe(r.dia, { excluir: ranura === 'plato' ? null : { comida: c, ranura }, conPlato: c !== 'almuerzo' });
            assert.ok(vecinos.every((v) => !diaValido(aplicarCambio(r.dia, v), d, H)));
          }
        }
      }
    }
  }
  assert.ok(hay.cambio + hay.bloq > 0);
});

test('T6: bidireccionalidad', () => {
  // Una opción de la cena cambia de estado según el plato del almuerzo…
  const lun = defaultDay('lun');
  const conLentejas = aplicarCambio(lun, { comida: 'almuerzo', ranura: 'plato', opcion: 'lentejas_huevo' });
  const e1 = estadoOpcion(lun, 'lun', H, 'cena', 'proteina', 'yogur_griego_extra').estado;
  const e2 = estadoOpcion(conLentejas, 'lun', H, 'cena', 'proteina', 'yogur_griego_extra').estado;
  assert.notEqual(e1, e2);
  // …y algún plato cambia de estado según el desayuno o la cena.
  let encontrado = false;
  for (const d of DIAS) {
    const base = defaultDay(d);
    const est0 = estadosComida(base, d, H, 'almuerzo').plato;
    for (const c of cambiosDe(base, { conPlato: false }).filter((x) => x.comida !== 'almuerzo')) {
      const est1 = estadosComida(aplicarCambio(base, c), d, H, 'almuerzo').plato;
      if (PLATOS.some((p) => est0[p.id] !== est1[p.id])) { encontrado = true; break; }
    }
    if (encontrado) break;
  }
  assert.ok(encontrado);
});

test('soluciones del día: incluyen cambios de plato y todas dejan el día válido', () => {
  const day = aplicarCambio(defaultDay('lun'), { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  assert.ok(!diaValido(day, 'lun', H));
  const sols = solucionesDia(day, 'lun', H);
  assert.ok(sols.length > 0);
  assert.ok(sols.some((s) => s.ranura === 'proteina' && s.comida === 'cena'), 'puede deshacer la propia ranura');
  for (const s of sols) assert.ok(diaValido(aplicarCambio(day, s), 'lun', H));
});

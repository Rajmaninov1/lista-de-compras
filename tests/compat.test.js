// T3, T5, T6 (§5.4, §7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, diaInicial, aplicarCambio, COMIDAS, ranurasDe, PLATOS } from '../public/js/core/menu.js';
import {
  diaValido, estadoOpcion, estadosComida, solucionesDia, cambiosDe, almuerzosCompatibles, OK, CAMBIO, BLOQ,
} from '../public/js/core/compat.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { cambioQueRompe, cambioPermitido, destino } from './escenario.mjs';

const H = HOGAR_POR_DEFECTO;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('T3: los 7 días de los tres menús iniciales son válidos (hogar por defecto, aleatorios, extremos, con y sin suplementos)', () => {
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
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    for (const h of hogares) for (const d of DIAS) assert.ok(diaValido(diaInicial(d, modo), d, h), `${modo} ${d} inválido para ${JSON.stringify(h)}`);
  }
});

test('T3: volver a la opción del menú inicial nunca está 🔒 (tras cambiar cualquier otra de su ranura)', () => {
  for (const d of DIAS) {
    const def = diaInicial(d);
    for (const c of COMIDAS) {
      for (const r of ranurasDe(c, def)) {
        if (r.editable === false) continue;
        const propia = c === 'almuerzo' ? def.almuerzo.ranuras[r.id] : def[c][r.id];
        for (const o of r.opciones) {
          if (o.id === propia || o.soloMezcla) continue;
          const otro = aplicarCambio(def, { comida: c, ranura: r.id, opcion: o.id });
          assert.equal(estadoOpcion(otro, d, H, c, r.id, propia).estado, OK, `${d} ${c}.${r.id}`);
        }
      }
    }
  }
});

test('T5: escenario del usuario (naranja + champiñón o calabacín y champiñón)', () => {
  for (const verdura of ['calabacin+champinon', 'champinon']) {
    let day = aplicarCambio(diaInicial('lun'), cambioPermitido(diaInicial('lun'), 'lun', H));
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
    const day = diaInicial(d);
    for (const c of COMIDAS) {
      for (const [ranura, ops] of Object.entries(estadosComida(day, d, H, c))) {
        for (const [clave, e] of Object.entries(ops)) {
          if (!e) continue;
          hay[e]++;
          const opcion = destino(day, c, ranura, clave);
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
            // Fuerza bruta sobre todos los vecinos (con cambio de plato salvo para el almuerzo y de tipo salvo para la cena).
            const vecinos = cambiosDe(r.dia, { excluir: ranura === 'plato' || ranura === 'tipo' ? null : { comida: c, ranura }, conPlato: c !== 'almuerzo', conTipo: c !== 'cena' });
            assert.ok(vecinos.every((v) => !diaValido(aplicarCambio(r.dia, v), d, H)));
          }
        }
      }
    }
  }
  assert.ok(hay.cambio + hay.bloq > 0);
});

test('T6: bidireccionalidad', () => {
  // Una opción de la cena o del desayuno cambia de estado según el almuerzo…
  let cambia = false;
  for (const d of DIAS) {
    const base = diaInicial(d);
    const ops = (x) => ['desayuno', 'cena'].map((c) => JSON.stringify(estadosComida(x, d, H, c))).join();
    const e0 = ops(base);
    for (const c of cambiosDe(base, { conPlato: false }).filter((x) => x.comida === 'almuerzo').slice(0, 12)) {
      const x = aplicarCambio(base, c);
      if (diaValido(x, d, H) && ops(x) !== e0) { cambia = true; break; }
    }
    if (cambia) break;
  }
  assert.ok(cambia);
  // …y algún plato cambia de estado según el desayuno o la cena.
  let encontrado = false;
  for (const d of DIAS) {
    const base = diaInicial(d);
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
  const rompe = cambioQueRompe(diaInicial('lun'), 'lun', H);
  const day = aplicarCambio(diaInicial('lun'), rompe);
  assert.ok(!diaValido(day, 'lun', H));
  const sols = solucionesDia(day, 'lun', H);
  assert.ok(sols.length > 0);
  assert.ok(sols.some((s) => s.ranura === rompe.ranura && s.comida === rompe.comida), 'puede deshacer la propia ranura');
  for (const s of sols) assert.ok(diaValido(aplicarCambio(day, s), 'lun', H));
});

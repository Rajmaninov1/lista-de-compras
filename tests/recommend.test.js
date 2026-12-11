// T14, T15, T16 (§7B). Las partes de deshacer están en state.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, defaultDay, defaultWeek, aplicarCambio, ranurasDe, COMIDAS } from '../public/js/core/menu.js';
import { estadosComida, diaValido, OK, toca } from '../public/js/core/compat.js';
import { sugeridos, panelSemana, mejorCambioDia, optimizarDia, claveCambio } from '../public/js/core/recommend.js';
import { valorNotaDia } from '../public/js/core/score.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

const H = HOGAR_POR_DEFECTO;

test('T14: «Sugerido» marca ✅ que suben ≥ 1 punto, las 2 mejores, ignorando pines; determinista', () => {
  let probadas = 0;
  for (const d of ['lun', 'mar', 'jue']) {
    const day = aplicarCambio(defaultDay(d), { comida: 'desayuno', ranura: 'fruta', opcion: 'mora' });
    const base = valorNotaDia(day, d, H);
    for (const c of COMIDAS) {
      const est = estadosComida(day, d, H, c);
      for (const [ranura, ops] of Object.entries(est)) {
        const s = sugeridos(day, d, H, c, ranura, ops);
        assert.deepEqual(s, sugeridos(day, d, H, c, ranura, ops));
        assert.ok(s.length <= 2);
        for (const o of s) {
          assert.equal(ops[o], OK);
          assert.ok(valorNotaDia(aplicarCambio(day, { comida: c, ranura, opcion: o }), d, H) - base >= 1);
          probadas++;
        }
        // Ninguna no marcada supera a la peor marcada.
        if (s.length === 2) {
          const peor = Math.min(...s.map((o) => valorNotaDia(aplicarCambio(day, { comida: c, ranura, opcion: o }), d, H)));
          for (const [o, e] of Object.entries(ops)) {
            if (e !== OK || s.includes(o)) continue;
            assert.ok(valorNotaDia(aplicarCambio(day, { comida: c, ranura, opcion: o }), d, H) <= peor + 1e-9);
          }
        }
      }
    }
  }
  assert.ok(probadas > 0, 'alguna sugerencia');
});

test('T14: en un día pendiente cada ranura con ✅ marca exactamente una (la que mejor lo resuelve)', () => {
  const day = aplicarCambio(defaultDay('lun'), { comida: 'cena', ranura: 'proteina', opcion: 'queso_cottage' });
  assert.ok(!diaValido(day, 'lun', H));
  for (const c of COMIDAS) {
    for (const [ranura, ops] of Object.entries(estadosComida(day, 'lun', H, c))) {
      const s = sugeridos(day, 'lun', H, c, ranura, ops);
      const hayOk = Object.values(ops).includes(OK);
      assert.equal(s.length, hayOk ? 1 : 0, `${c}.${ranura}`);
    }
  }
});

test('T15: panel semanal — ≤ 3, días distintos, ≥ 2 puntos, válidos, respeta pines y descartadas', () => {
  // Semana empeorada para que haya mejoras.
  const dias = defaultWeek();
  for (const d of DIAS) dias[d] = aplicarCambio(dias[d], { comida: 'desayuno', ranura: 'fruta', opcion: 'mora' });
  for (const d of DIAS) dias[d] = aplicarCambio(dias[d], { comida: 'desayuno', ranura: 'hoja', opcion: 'rugula' });
  const panel = panelSemana(dias, H);
  assert.ok(panel.length >= 1 && panel.length <= 3);
  assert.equal(new Set(panel.map((x) => x.dia)).size, panel.length);
  for (const x of panel) {
    assert.ok(x.despues - x.antes >= 2);
    assert.ok(diaValido(aplicarCambio(dias[x.dia], x.cambio), x.dia, H));
  }
  for (let i = 1; i < panel.length; i++) assert.ok(panel[i - 1].ganancia >= panel[i].ganancia);
  // Descartar el mejor de un día hace aparecer el segundo mejor de ese día.
  const p0 = panel[0];
  const seg = mejorCambioDia(dias[p0.dia], p0.dia, H, [], [p0.clave]);
  if (seg) assert.notEqual(seg.clave, p0.clave);
  // Pines: fijar la ranura del cambio propuesto lo excluye.
  const pin = p0.cambio.ranura === 'plato' ? 'almuerzo.plato' : `${p0.cambio.comida}.${p0.cambio.ranura}`;
  const conPin = mejorCambioDia(dias[p0.dia], p0.dia, H, [pin], []);
  if (conPin) assert.ok(!toca(conPin.cambio, [pin]));
  assert.equal(claveCambio('lun', dias.lun, { comida: 'almuerzo', ranura: 'proteina', opcion: 'res' }), 'lun|almuerzo.pdf_lun.proteina|res');
});

test('T16: optimizar día — ≤ 6 pasos, respeta pines, válido y no peor', () => {
  for (const d of DIAS) {
    const day = aplicarCambio(defaultDay(d), { comida: 'desayuno', ranura: 'fruta', opcion: 'mora' });
    const pines = ['desayuno.fruta'];
    const r = optimizarDia(day, d, H, pines);
    assert.ok(r.cambios.length <= 6);
    assert.ok(r.cambios.every((c) => !toca(c, pines)));
    assert.equal(r.day.desayuno.fruta, 'mora');
    assert.ok(diaValido(r.day, d, H));
    assert.ok(valorNotaDia(r.day, d, H) >= valorNotaDia(day, d, H) - 1e-9);
  }
});

test('T16: día pendiente — repara si puede; si no, no cambia nada', () => {
  const day = aplicarCambio(defaultDay('lun'), { comida: 'cena', ranura: 'proteina', opcion: 'queso_cottage' });
  const r = optimizarDia(day, 'lun', H, ['cena.proteina']);
  assert.ok(diaValido(r.day, 'lun', H));
  assert.equal(r.day.cena.proteina, 'queso_cottage');
  // Fijando todo lo que podría repararlo, no hay reparación.
  const todo = ['almuerzo.plato', ...COMIDAS.flatMap((c) => ranurasDe(c, day).map((x) => `${c}.${x.id}`))];
  const r2 = optimizarDia(day, 'lun', H, todo);
  assert.equal(r2.motivo, 'sin_reparacion');
  assert.equal(r2.cambios.length, 0);
  assert.deepEqual(r2.day, day);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, semanaInicial, aplicarCambio, ranurasDe, buscarOpcion } from '../public/js/core/menu.js';
import { partesComida, fijosSemana, rangoSemana, nombreCorto } from '../public/js/core/menu-lectura.js';

test('cada comida por partes: la principal primero, con nombres cortos y sin ranuras vacías', () => {
  const sem = semanaInicial('variado');
  for (const d of DIAS) {
    const des = partesComida('desayuno', sem[d]);
    assert.equal(des[0].ranura, 'proteina');
    assert.ok(des[0].principal && des.slice(1).every((p) => !p.principal));
    const alm = partesComida('almuerzo', sem[d]);
    assert.equal(alm[0].ranura, 'proteina');
    assert.ok(!alm.some((p) => p.ranura === 'aceite' || /^Sin |^Ninguno/.test(p.nombre)));
    assert.equal(partesComida('cena', sem[d])[0].ranura, 'base');
  }
  const d = aplicarCambio(sem.lun, { comida: 'cena', ranura: 'base', opcion: 'leche' });
  assert.equal(partesComida('cena', d)[0].nombre, 'Leche');
});

test('nombres cortos también dentro de las mezclas', () => {
  const sem = semanaInicial('variado');
  const r = ranurasDe('desayuno', sem.lun).find((x) => x.id === 'pan');
  assert.equal(nombreCorto(r, buscarOpcion(r, 'pan_integral+avena')), 'Pan integral y avena');
});

test('lo que se repite los 7 días se separa; la ranura principal nunca', () => {
  const sem = semanaInicial('variado');
  const f = fijosSemana(sem);
  for (const [c, s] of Object.entries(f)) {
    assert.ok(!s.has(c === 'cena' ? 'base' : 'proteina'), c);
    for (const r of s) {
      const v = DIAS.map((d) => partesComida(c, sem[d]).find((p) => p.ranura === r)?.sel);
      assert.ok(v.every((x) => x === v[0]), `${c}.${r}`);
    }
  }
  // Cambiar un día rompe la repetición de esa ranura.
  if (f.cena.has('proteina')) {
    const otra = { ...sem, mar: aplicarCambio(sem.mar, { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' }) };
    assert.ok(!fijosSemana(otra).cena.has('proteina'));
  }
});

test('rango corto de la semana', () => {
  assert.equal(rangoSemana('2026-12-28'), '28 dic – 3 ene');
  assert.equal(rangoSemana('2026-12-07'), '7 – 13 dic');
});

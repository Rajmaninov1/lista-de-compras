// T13 Calificación (§7A).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUTRIENTS } from '../public/js/data/nutrients.js';
import { subpuntaje, notaPersona, listas, mostrar, notaDia, notaSemana } from '../public/js/core/score.js';
import { vacio, aporteSuplementos } from '../public/js/core/nutrition.js';
import { DIAS, defaultWeek } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

const N = Object.fromEntries(NUTRIENTS.map((n) => [n.id, n]));
const v = (o) => ({ ...vacio(), kcal: 2000, ...o });

test('subpuntajes en sus bordes', () => {
  // mínimo: exactamente en la meta
  assert.equal(subpuntaje(N.hierro, v({ hierro: 18 }), 'M', 1230).s, 1);
  assert.equal(subpuntaje(N.hierro, v({ hierro: 9 }), 'M', 1230).s, 0.5);
  // UL + ε
  const ul = subpuntaje(N.hierro, v({ hierro: 45 + 4.5 }), 'M', 1230);
  assert.ok(Math.abs(ul.s - 0.9) < 1e-9 && ul.dir === 'alto');
  assert.equal(subpuntaje(N.hierro, v({ hierro: 45 }), 'M', 1230).s, 1);
  // rango ± 1 punto porcentual (grasa 20–35 % con 2.000 kcal → 9·g/2000)
  const g = (pctx) => (pctx / 100) * 2000 / 9;
  assert.equal(subpuntaje(N.grasa_rango, v({ grasa: g(35) }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.grasa_rango, v({ grasa: g(36) }), 'H', 2000).s - (1 - 1 / 15)) < 1e-9);
  assert.ok(Math.abs(subpuntaje(N.grasa_rango, v({ grasa: g(19) }), 'H', 2000).s - (1 - 1 / 15)) < 1e-9);
  // kcal al 5 % y al 25 %
  assert.equal(subpuntaje(N.kcal, v({ kcal: 1900 }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.kcal, v({ kcal: 1500 }), 'H', 2000).s) < 1e-9);
  // máximo absoluto
  assert.equal(subpuntaje(N.sodio, v({ sodio: 2300 }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.sodio, v({ sodio: 3450 }), 'H', 2000).s - 0.5) < 1e-9);
});

test('redondeo y letra se calculan sobre el número mostrado', () => {
  assert.deepEqual(mostrar(89.4), { numero: 89, letra: 'B' });
  assert.deepEqual(mostrar(89.5), { numero: 90, letra: 'A' });
  assert.deepEqual(mostrar(79.5), { numero: 80, letra: 'B' });
  assert.deepEqual(mostrar(79.49), { numero: 79, letra: 'C' });
  assert.deepEqual(mostrar(70), { numero: 70, letra: 'C' });
  assert.deepEqual(mostrar(60), { numero: 60, letra: 'D' });
  assert.deepEqual(mostrar(59.4), { numero: 59, letra: 'E' });
});

test('listas: energía por dirección y umbral del 7 %, sin duplicados, límites 3 y 2', () => {
  const pH = { genero: 'H', kcal: 2000 };
  const bajo = notaPersona(v({ kcal: 1800 }), pH).subs; // −10 %
  const leve = notaPersona(v({ kcal: 1900 }), pH).subs; // −5 %
  const alto = notaPersona(v({ kcal: 2200 }), pH).subs; // +10 %
  assert.ok(listas([bajo], 30).bajo.includes('energía'));
  assert.ok(!listas([leve], 30).bajo.includes('energía'));
  const ambas = listas([bajo, alto], 30);
  assert.ok(ambas.bajo.includes('energía') && ambas.alto.includes('energía'));
  const l = listas([bajo], 3);
  assert.ok(l.bajo.length <= 3);
  assert.equal(new Set(l.bajo).size, l.bajo.length);
  assert.equal(l.bajo.filter((x) => x === 'proteína').length, l.bajo.includes('proteína') ? 1 : 0);
});

test('el suplemento de vitamina C suma; la creatina no suma', () => {
  const a = aporteSuplementos({ suplementos: true });
  assert.equal(a.vitC, 150);
  assert.equal(Object.entries(a).filter(([, x]) => x > 0).length, 1);
  assert.equal(aporteSuplementos({ suplementos: false }).vitC, 0);
});

test('semana = media de los días; letra semanal por persona = media de sus notas diarias', () => {
  const sem = notaSemana(defaultWeek(), HOGAR_POR_DEFECTO);
  const media = sem.notasDia.reduce((s, x) => s + x.nota, 0) / 7;
  assert.ok(Math.abs(sem.nota - media) < 1e-9);
  const p0 = sem.notasDia.reduce((s, x) => s + x.personas[0].nota, 0) / 7;
  assert.ok(Math.abs(sem.personas[0].nota - p0) < 1e-9);
  assert.ok(sem.bajo.length <= 3 && sem.personas[0].bajo.length <= 2);
  for (const d of DIAS) assert.ok(notaDia(defaultWeek()[d], d, HOGAR_POR_DEFECTO).nota >= 70);
});

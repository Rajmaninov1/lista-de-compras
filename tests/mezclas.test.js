// Ranuras de selección múltiple: verduras, pan o cereal del desayuno y carbohidrato del almuerzo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultDay, ranurasDe, buscarOpcion, normalizarOpcion, alternarOpcion, tocarOpcion, cambiosRanura, rasgoOpcion } from '../public/js/core/menu.js';
import { validarSemana, semanaNueva } from '../public/js/core/storage.js';

const day = defaultDay('lun');
const ranura = (comida, id) => ranurasDe(comida, day).find((r) => r.id === id);
const VD = ranura('desayuno', 'verdura');
const PAN = ranura('desayuno', 'pan');
const CARBO = ranura('almuerzo', 'carbohidrato');
const gramosDe = (o) => Object.fromEntries(o.items.map((x) => [x.food, x.q.g ?? x.q.u]));

test('una mezcla reparte la porción: verduras en partes iguales, aromáticos 0,3, carbohidrato mitad y mitad', () => {
  assert.deepEqual(gramosDe(buscarOpcion(VD, 'tomate+calabacin')), { tomate: 50, calabacin: 50 });
  assert.deepEqual(gramosDe(buscarOpcion(VD, 'tomate+cebollin')), { tomate: 75, cebollin: 25 });
  assert.equal(buscarOpcion(VD, 'tomate+calabacin+champinon').nombre, 'Tomate, calabacín y champiñón');
  const solo = gramosDe(buscarOpcion(CARBO, 'arroz_integral'));
  const mix = gramosDe(buscarOpcion(CARBO, 'arroz_integral+papa'));
  assert.ok(Math.abs(mix.arroz_integral - solo.arroz_integral / 2) <= 5);
  assert.ok(buscarOpcion(PAN, 'arepa_amarilla+avena'), 'arepa amarilla con avena');
  assert.ok(buscarOpcion(PAN, 'arepa_maiz+avena+mazorca'), 'tres cereales');
  assert.ok(buscarOpcion(CARBO, 'arroz_integral+papa+yuca'), 'tres carbohidratos');
  const FD = ranura('desayuno', 'fruta');
  const FC = ranura('cena', 'fruta');
  // Fruta en mezcla: las que se cuentan por unidades van en piezas (de a media); las demás, en gramos.
  assert.deepEqual(buscarOpcion(FD, 'guayaba+papaya').items, [{ food: 'guayaba', q: { u: 0.5 } }, { food: 'papaya', q: { g: 80 } }]);
  assert.deepEqual(buscarOpcion(FC, 'banano+naranja').items, [{ food: 'banano', q: { u: 0.5, tam: 'mediano' } }, { food: 'naranja', q: { u: 1 } }]);
  assert.deepEqual(buscarOpcion(FD, 'guayaba').items, [{ food: 'guayaba', q: { g: 100 } }], 'sola sigue en gramos');
  assert.equal(buscarOpcion(FC, 'banano+fresa+mora').nombre, 'Banano, fresa y mora');
  assert.equal(buscarOpcion(FC, 'banano+fresa+mango+mora'), undefined);
});

test('mezclas no válidas: más del máximo, desordenadas, aromático solo o doble, dos avenas', () => {
  for (const id of ['tomate+calabacin+champinon+brocoli', 'calabacin+tomate', 'cebollin', 'tomate+cebollin+puerro']) {
    assert.equal(buscarOpcion(VD, id), undefined, id);
  }
  for (const id of ['arroz_integral+papa+platano+yuca', 'pasta_integral+arroz_integral']) assert.equal(buscarOpcion(CARBO, id), undefined, id);
  assert.equal(buscarOpcion(PAN, 'avena+avena_cacao'), undefined);
  assert.equal(buscarOpcion(PAN, 'pan_integral+tostadas_integrales'), undefined);
});

test('la pasta y las tortillas se mezclan como los demás carbohidratos', () => {
  const m = buscarOpcion(CARBO, 'papa+pasta_integral');
  assert.equal(m.nombre, 'Papa y pasta integral');
  assert.deepEqual(m.items.map((x) => x.food).sort(), ['papa', 'pasta_integral']);
  assert.ok(buscarOpcion(CARBO, 'arroz_integral+pasta_integral+tortillas'));
});

test('ids de antes y en otro orden se normalizan', () => {
  assert.equal(normalizarOpcion(VD, 'brocoli_tomate'), 'tomate+brocoli');
  assert.equal(normalizarOpcion(VD, 'calabacin+tomate'), 'tomate+calabacin');
  assert.equal(normalizarOpcion(CARBO, 'quinua_arroz_integral'), 'arroz_integral+quinua');
  assert.equal(normalizarOpcion(CARBO, 'arroz_blanco_platano'), 'arroz_blanco+platano');
});

test('tocar un componente: marca, desmarca, no deja vacía, respeta el máximo y reemplaza lo que no se mezcla', () => {
  assert.equal(alternarOpcion(VD, 'tomate', 'calabacin'), 'tomate+calabacin');
  assert.equal(alternarOpcion(VD, 'tomate+calabacin', 'tomate'), 'calabacin');
  assert.equal(alternarOpcion(VD, 'tomate', 'tomate'), null);
  assert.equal(tocarOpcion(VD, 'tomate+calabacin+champinon', 'brocoli'), null);
  assert.equal(tocarOpcion(CARBO, 'pasta_integral', 'papa'), 'papa+pasta_integral');
  assert.equal(tocarOpcion(CARBO, 'papa', 'tortillas'), 'papa+tortillas');
  assert.equal(tocarOpcion(PAN, 'avena', 'avena_cacao'), 'avena_cacao');
  const vecinos = cambiosRanura(CARBO, 'arroz_integral');
  assert.ok(vecinos.includes('papa') && vecinos.includes('arroz_integral+papa') && !vecinos.includes('arroz_integral'));
});

test('la variedad no cuenta los aromáticos', () => {
  assert.equal(rasgoOpcion(VD, 'calabacin+cebollin'), 'calabacin');
  assert.equal(rasgoOpcion(VD, 'tomate+calabacin'), 'tomate+calabacin');
});

test('una semana guardada con mezclas fijas de antes conserva la elección', () => {
  const s = semanaNueva('W');
  s.dias.lun.desayuno.verdura = 'champinon_tomate';
  s.dias.lun.almuerzo.ranuras.carbohidrato = 'arroz_blanco_papa';
  s.dias.mar.desayuno.pan = 'arepa_amarilla+mazorca';
  const { dias } = validarSemana(JSON.parse(JSON.stringify(s)), 'W');
  assert.equal(dias.lun.desayuno.verdura, 'tomate+champinon');
  assert.equal(dias.lun.almuerzo.ranuras.carbohidrato, 'arroz_blanco+papa');
  assert.equal(dias.mar.desayuno.pan, 'arepa_amarilla+mazorca');
});

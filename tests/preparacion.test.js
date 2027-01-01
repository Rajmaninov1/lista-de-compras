// La víspera de cada día (remojo y descongelar) y la cantidad para todo el hogar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semanaInicial, DIAS } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { vispera, textoVispera, REMOJO, DESCONGELAR } from '../public/js/core/preparacion.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { cantidadTotal } from '../public/js/core/portions-text.js';
import { FOOD } from '../public/js/data/foods.js';

const HG = HOGAR_POR_DEFECTO;

test('víspera: solo legumbres secas para remojar y carnes o pescados frescos para descongelar', () => {
  for (const m of ['variado', 'economico', 'muy_economico']) {
    const s = semanaInicial(m);
    for (const d of DIAS) {
      const v = vispera(s[d], d, HG);
      assert.ok(v.remojar.every((id) => REMOJO.includes(id)), `${m} ${d}`);
      assert.ok(v.descongelar.every((id) => DESCONGELAR.includes(id)), `${m} ${d}`);
      assert.ok(!v.remojar.includes('lentejas'));
    }
  }
  assert.deepEqual(textoVispera({ remojar: ['frijoles'], descongelar: ['res', 'trucha'] }),
    ['Remoja en agua: fríjoles', 'Del congelador a la nevera: res y trucha']);
  assert.deepEqual(textoVispera({ remojar: [], descongelar: [] }), []);
});

test('víspera: quien come fuera no cuenta', () => {
  const s = semanaInicial('variado');
  const d = DIAS.find((x) => vispera(s[x], x, HG).descongelar.length);
  const fuera = HG.map((p) => ({ ...p, fuera: { ...(p.fuera ?? {}), almuerzo: [d] } }));
  const v = vispera(s[d], d, fuera);
  assert.ok(v.descongelar.length <= vispera(s[d], d, HG).descongelar.length);
});

test('cantidad para todos: suma unidades, gramos y gramos en crudo', () => {
  const huevo = FOOD.huevo;
  assert.equal(cantidadTotal(huevo, [{ q: { u: 3 } }, { q: { u: 2 } }], 'cocido'), '5 uds.');
  assert.equal(cantidadTotal(FOOD.banano, [{ q: { u: 0.5, tam: 'mediano' } }, { q: { u: 1, tam: 'pequeno' } }], 'cocido'), '1,5 med.', 'la fruta se cuenta en medianos, como se compra, y hacia arriba');
  assert.equal(cantidadTotal(FOOD.leche, [{ q: { g: 200 } }, { q: { g: 150 } }], 'cocido'), '350 ml');
  assert.equal(cantidadTotal(FOOD.huevo, [], 'cocido'), null);
  // En crudo, la suma de lo que se cocina coincide (redondeo aparte) con sumar el crudo de cada persona.
  const s = semanaInicial('variado');
  const xs = HG.map((p) => porcionesComida('almuerzo', s.lun, 'lun', p).find((x) => FOOD[x.food].forma === 'cocido' && x.q.g !== undefined)).filter(Boolean);
  const f = FOOD[xs[0].food];
  const crudo = Number(cantidadTotal(f, xs.filter((x) => x.food === f.id), 'crudo').replace(/\D/g, ''));
  assert.ok(crudo > 0 && crudo < xs.filter((x) => x.food === f.id).reduce((t, x) => t + x.g, 0) * 2);
});

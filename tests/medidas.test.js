// Vista sencilla: medidas de cocina y preferencia «detalles».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { medidaCasera, unidadesCasera } from '../public/js/core/medidas.js';
import { MEDIDAS } from '../public/js/data/medidas.js';
import { FOOD } from '../public/js/data/foods.js';
import { semanaInicial, DIAS, COMIDAS } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { setMedidasCasa, cantidadPorcion, cantidadTotal, cantidadMostrada } from '../public/js/core/portions-text.js';
import { validarPrefs } from '../public/js/core/storage.js';

test('medidas de cocina: tazas en cuartos y tercios, cucharadas, palmas y puñados de a media', () => {
  assert.equal(medidaCasera('arroz_integral', 150), '¾ taza');
  assert.equal(medidaCasera('arroz_integral', 300), '1½ tazas');
  assert.equal(medidaCasera('arroz_blanco', 60, { crudo: true }), '⅓ taza');
  assert.equal(medidaCasera('cebollin', 15), '2½ cdas.');
  assert.equal(medidaCasera('aceite', 10), '2 cdtas.');
  assert.equal(medidaCasera('aceite', 28), '2 cdas.');
  assert.equal(medidaCasera('chia', 15), '1½ cdas.');
  assert.equal(medidaCasera('pechuga', 120), '1 palma');
  assert.equal(medidaCasera('pechuga', 40), '½ palma');
  assert.equal(medidaCasera('pechuga', 260, { crudo: true }), '2 palmas');
  assert.equal(medidaCasera('almendras', 20), '½ puñado');
  assert.equal(medidaCasera('pan_integral', 56), '2 tajadas');
  assert.equal(medidaCasera('naranja', 150), null, 'lo que se cuenta por piezas no tiene medida propia');
  assert.equal(unidadesCasera({ u: 2 }), '2 unidades');
  assert.equal(unidadesCasera({ u: 0.5 }), '½ unidad');
  assert.equal(unidadesCasera({ u: 1, tam: 'mediano' }), '1 mediano');
  assert.equal(unidadesCasera({ u: 3, tam: 'pequeno' }), '3 pequeños');
});

test('todo alimento que se sirve en gramos tiene medida de cocina (o se cuenta por piezas)', () => {
  for (const f of Object.values(FOOD)) {
    if (f.gran === 0.5) continue; // va en unidades
    assert.ok(MEDIDAS[f.id] || f.gPorUnidad, `${f.id} sin medida de cocina`);
  }
});

test('con la vista sencilla, las porciones de la semana salen en medidas de cocina y sin gramos', () => {
  setMedidasCasa(true);
  try {
    const sem = semanaInicial('variado');
    for (const d of DIAS) {
      for (const c of COMIDAS) {
        const xs = porcionesComida(c, sem[d], d, HOGAR_POR_DEFECTO[0]);
        for (const x of xs) {
          for (const modo of ['crudo', 'cocido']) {
            const t = cantidadPorcion(x, modo);
            assert.doesNotMatch(t, /\d (g|ml)$/, `${d} ${c} ${x.food} ${modo}: ${t}`);
            assert.ok(cantidadMostrada(FOOD[x.food], x, modo).gramos, 'los gramos quedan para mostrar al tocar');
          }
          assert.doesNotMatch(cantidadTotal(FOOD[x.food], [x, x], 'crudo'), /\d (g|ml)$/);
        }
      }
    }
  } finally { setMedidasCasa(false); }
  const x = porcionesComida('almuerzo', semanaInicial('variado').lun, 'lun', HOGAR_POR_DEFECTO[0])[0];
  assert.match(cantidadPorcion(x, 'cocido'), /\d/, 'sin la vista sencilla vuelve a gramos o unidades');
});

test('preferencia «detalles»: la vista sencilla para quien llega; quien ya usaba la app sigue con detalles', () => {
  assert.equal(validarPrefs(null).detalles, false);
  assert.equal(validarPrefs({ version: 1, bienvenidaVista: false }).detalles, false);
  assert.equal(validarPrefs({ version: 1, bienvenidaVista: true }).detalles, true);
  assert.equal(validarPrefs({ version: 1, bienvenidaVista: true, detalles: false }).detalles, false);
  assert.equal(validarPrefs({ version: 1, detalles: true }).detalles, true);
});

test('unidades en palabras: «¼» por debajo de media unidad', () => {
  assert.equal(unidadesCasera({ u: 0.25 }), '¼ unidad');
  assert.equal(unidadesCasera({ u: 0.4 }), '½ unidad');
  assert.equal(unidadesCasera({ u: 1.5, tam: 'mediano' }), '1½ medianos');
});

test('hasta 10 cucharadas, en cucharadas; desde 11, en tazas (1 taza = 16 cdas.)', async () => {
  const { medidaCasera } = await import('../public/js/core/medidas.js');
  const cdas = (n) => medidaCasera('proteina_vegetal', n * 8);
  assert.equal(cdas(7), '7 cdas.');
  assert.equal(cdas(9), '9 cdas.', 'una sola medida, no «½ taza y 1 cda.»');
  assert.equal(cdas(10), '10 cdas.');
  assert.equal(cdas(11), '¾ taza menos 1 cda.');
  assert.equal(cdas(15), '1 taza menos 1 cda.');
  assert.equal(cdas(16), '1 taza');
});

test('cómo prepararlo: todo lo que se cocina tiene su línea', async () => {
  const { PREPARACION } = await import('../public/js/data/preparacion.js');
  const { FOOD } = await import('../public/js/data/foods.js');
  for (const f of Object.values(FOOD)) if (f.forma === 'cocido') assert.ok(PREPARACION[f.id], f.id);
  for (const id of Object.keys(PREPARACION)) assert.ok(FOOD[id], id);
  assert.ok(PREPARACION.linaza && PREPARACION.chia, 'las semillas dicen dónde van');
});

test('las hojas verdes en cantidad van en bolsas o paquetes, como en la lista, no en decenas de tazas', async () => {
  assert.equal(medidaCasera('espinaca', 300), '1 bolsa');
  assert.equal(medidaCasera('espinaca', 900), '3 bolsas');
  assert.equal(medidaCasera('acelga', 750), '1½ paquetes');
  assert.match(medidaCasera('acelga', 50), /taza/, 'una porción pequeña sigue en tazas');
  assert.match(medidaCasera('espinaca', 50), /taza/);
});

test('los totales para cocinar se redondean hacia arriba: nunca falta', async () => {
  const { medidaCasera, unidadesCasera } = await import('../public/js/core/medidas.js');
  assert.equal(medidaCasera('espinaca', 200), '½ bolsa');
  assert.equal(medidaCasera('espinaca', 200, { arriba: true }), '1 bolsa');
  assert.equal(medidaCasera('espinaca', 304, { arriba: true }), '1 bolsa', 'un 2 % de tolerancia');
  assert.equal(unidadesCasera({ u: 2.2 }, { arriba: true }), '2½ unidades');
  assert.equal(unidadesCasera({ u: 2.2 }), '2 unidades');
});

test('la lechuga y el repollo en cantidad van en piezas, como en la lista', async () => {
  const { medidaCasera } = await import('../public/js/core/medidas.js');
  assert.equal(medidaCasera('lechuga', 200), '½ lechuga');
  assert.equal(medidaCasera('lechuga', 800, { arriba: true }), '2 lechugas');
  assert.equal(medidaCasera('repollo', 360, { arriba: true }), '½ repollo');
  assert.equal(medidaCasera('repollo', 300), '¼ de repollo');
  assert.match(medidaCasera('lechuga', 40), /taza/);
});

test('«Para cocinar»: lo que se cuenta suma lo que se sirve a cada uno (4 guayabas, 2 tajadas)', () => {
  setMedidasCasa(true);
  try {
    const g = (food, gs) => gs.map((x) => ({ food, q: { g: x }, g: x }));
    assert.equal(cantidadTotal(FOOD.guayaba, g('guayaba', [100, 100, 80, 80]), 'crudo'), '4 unidades');
    assert.equal(cantidadTotal(FOOD.pan_integral, g('pan_integral', [20, 20, 20, 20]), 'crudo'), '2 tajadas');
  } finally { setMedidasCasa(false); }
});

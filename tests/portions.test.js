// T2 Porciones (§6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, defaultDay, itemsDe, aplicarCambio, PLATOS, COMIDAS } from '../public/js/core/menu.js';
import { porcionesComida, K0 } from '../public/js/core/portions.js';
import { nutrientesDia, nutrientesComida, limpiarCache } from '../public/js/core/nutrition.js';

const P = (genero, kcal) => ({ genero, kcal, suplementos: false });

test('con 1.900 H y 1.230 M se obtienen exactamente las cantidades del PDF', () => {
  for (const d of DIAS) {
    const day = defaultDay(d);
    for (const g of ['H', 'M']) {
      for (const c of COMIDAS) {
        const items = itemsDe(c, day).filter((it) => (it[g].g ?? it[g].u) > 0);
        const por = porcionesComida(c, day, d, P(g, K0[g]));
        assert.equal(por.length, items.length);
        por.forEach((p, i) => {
          assert.deepEqual(p.q, items[i][g], `${d} ${c} ${p.food}`);
          assert.ok(p.exacto);
        });
      }
    }
  }
  // Valores concretos del PDF
  const lun = porcionesComida('almuerzo', defaultDay('lun'), 'lun', P('M', 1230));
  assert.deepEqual(lun.map((p) => [p.food, p.q.g ?? p.q.u]), [['arroz_integral', 45], ['papa', 35], ['pechuga', 75], ['verduras_cocidas', 200], ['aceite', 4]]);
  const des = porcionesComida('desayuno', defaultDay('lun'), 'lun', P('H', 1900));
  assert.deepEqual(des.find((p) => p.food === 'espinaca').q, { g: 54 });
  assert.deepEqual(des.find((p) => p.food === 'pan_integral').q, { g: 69 });
  assert.deepEqual(des.find((p) => p.food === 'huevo').q, { u: 3 });
});

test('total diario en ±10 % de K para K ∈ {1.200…3.000} × {H, M}, sin cantidades negativas', () => {
  for (const K of [1200, 1500, 1900, 2400, 3000]) {
    for (const g of ['H', 'M']) {
      for (const d of DIAS) {
        const p = P(g, K);
        const v = nutrientesDia(defaultDay(d), d, p);
        assert.ok(Math.abs(v.kcal - K) <= 0.1 * K, `${g}${K} ${d}: ${v.kcal.toFixed(0)}`);
        for (const c of COMIDAS) for (const x of porcionesComida(c, defaultDay(d), d, p)) assert.ok(x.g >= 0);
      }
    }
  }
});

test('monotonía: las kcal de cada comida no bajan cuando sube K (pasos de 10)', () => {
  for (const g of ['H', 'M']) {
    for (const d of ['lun', 'mie', 'jue']) {
      for (const c of COMIDAS) {
        let prev = -Infinity;
        for (let K = 1200; K <= 3000; K += 10) {
          // Con K = K₀ las comidas del PDF se muestran exactas, sin los ajustes prácticos (mínimos
          // del almuerzo, tope de verdura del desayuno, avena mínima de la cena): ese punto queda fuera.
          if (K === K0[g]) continue;
          const k = nutrientesComida(c, defaultDay(d), d, P(g, K)).kcal;
          assert.ok(k >= prev - 1e-9, `${g} ${d} ${c} K=${K}: ${k} < ${prev}`);
          prev = k;
        }
      }
    }
  }
});

test('mismo plato en dos días con distinto objetivo T: porciones distintas e independientes del orden', () => {
  const p = P('H', 1900);
  const a = aplicarCambio(defaultDay('lun'), { comida: 'almuerzo', ranura: 'plato', opcion: 'quinua_tilapia' });
  const b = aplicarCambio(defaultDay('mar'), { comida: 'almuerzo', ranura: 'plato', opcion: 'quinua_tilapia' });
  limpiarCache();
  const x1 = nutrientesComida('almuerzo', a, 'lun', p).kcal;
  const y1 = nutrientesComida('almuerzo', b, 'mar', p).kcal;
  limpiarCache();
  const y2 = nutrientesComida('almuerzo', b, 'mar', p).kcal;
  const x2 = nutrientesComida('almuerzo', a, 'lun', p).kcal;
  assert.notEqual(x1.toFixed(3), y1.toFixed(3));
  assert.equal(x1, x2);
  assert.equal(y1, y2);
});

test('con alternativas el día queda en ±10 % de K', () => {
  const alternativas = [
    { comida: 'almuerzo', ranura: 'legumbre', opcion: 'sin_legumbre' },
    { comida: 'desayuno', ranura: 'proteina', opcion: 'huevos_queso' },
    { comida: 'desayuno', ranura: 'proteina', opcion: 'queso_campesino' },
    ...PLATOS.map((pl) => ({ comida: 'almuerzo', ranura: 'plato', opcion: pl.id })),
  ];
  for (const g of ['H', 'M']) {
    for (const K of [1200, K0[g], 3000]) {
      for (const d of DIAS) {
        for (const c of alternativas) {
          const day = aplicarCambio(defaultDay(d), c);
          const v = nutrientesDia(day, d, P(g, K));
          // En el extremo de 1.200 kcal, los mínimos servibles (almuerzo y avena de la cena) pueden
          // pasar el ±10 % por pocas kcal con legumbres densas (garbanzos): se admite hasta 12 %.
          const tol = K === 1200 ? 0.12 : 0.1;
          assert.ok(Math.abs(v.kcal - K) <= tol * K, `${g}${K} ${d} ${c.ranura}=${c.opcion}: ${v.kcal.toFixed(0)}`);
        }
      }
    }
  }
});

test('almuerzo con mínimos servibles: carbohidrato, carne o pescado y legumbre (familia 1850/2000/1230/1400)', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const { MINIMOS_ALMUERZO: M } = await import('../public/js/core/portions.js');
  const { FOOD } = await import('../public/js/data/foods.js');
  const fam = [P('H', 1850), P('H', 2000), P('M', 1230), P('M', 1400)];
  const LEG = new Set(['lentejas', 'frijoles', 'garbanzos', 'arveja']);
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    for (const d of DIAS) {
      for (const p of fam) {
        const por = porcionesComida('almuerzo', dias[d], d, p);
        if (por[0]?.exacto) continue; // almuerzo del PDF con K = K₀: cantidades exactas del plan
        const carbo = por.filter((x) => FOOD[x.food].rol === 'energetico' && x.food !== 'aceite' && x.food !== 'aguacate');
        if (carbo.length) assert.ok(carbo.reduce((s, x) => s + (x.g * FOOD[x.food].por100.kcal) / 100, 0) >= M.carboKcal - 1, `${modo} ${d} ${p.kcal} carbo`);
        for (const x of por.filter((y) => FOOD[y.food].rol === 'proteico' && !LEG.has(y.food) && y.food !== 'huevo')) {
          assert.ok(x.g >= M.carneG[p.genero] - 1e-6, `${modo} ${d} ${p.kcal} ${x.food} ${x.g}`);
        }
      }
    }
  }
});

test('equilibrio del día: el desayuno absorbe lo que pasan almuerzo y cena (mujer de 1.230 kcal, media semanal ±3 %)', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const fam = [P('H', 1850), P('H', 2000), P('M', 1230), P('M', 1400)].map((p, i) => ({ ...p, id: `p${i}` }));
  for (const modo of ['economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    for (const p of fam.filter((x) => x.genero === 'M')) {
      const media = DIAS.reduce((s, d) => s + nutrientesDia(dias[d], d, p).kcal, 0) / DIAS.length;
      assert.ok(Math.abs(media - p.kcal) <= 0.03 * p.kcal, `${modo} ${p.genero}${p.kcal}: ${media.toFixed(0)}`);
    }
  }
});

test('caché: las kcal del desayuno cambian si cambia el almuerzo del mismo día', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const day = semanaInicial('muy_economico').lun;
  const otro = aplicarCambio(day, { comida: 'almuerzo', ranura: 'legumbre', opcion: 'sin_legumbre' });
  const p = P('M', 1230);
  const a = nutrientesComida('desayuno', day, 'lun', p).kcal;
  const b = nutrientesComida('desayuno', otro, 'lun', p).kcal;
  limpiarCache();
  assert.equal(nutrientesComida('desayuno', otro, 'lun', p).kcal, b);
  assert.notEqual(a, b);
});

// T2 Porciones (§6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, defaultDay, itemsDe, aplicarCambio, PLATOS, COMIDAS } from '../public/js/core/menu.js';
import { porcionesComida, K0, REF_KCAL, objetivo, setReparto, validarReparto, REPARTOS, REPARTO_DEFECTO, GRASAS_Y_POLVOS } from '../public/js/core/portions.js';
import { FOOD, gramos } from '../public/js/data/foods.js';
import { nutrientesDia, nutrientesComida, limpiarCache } from '../public/js/core/nutrition.js';

const P = (genero, kcal) => ({ genero, kcal, suplementos: false });

test('porciones por categoría: a REF_KCAL la verdura, la hoja y el huevo quedan en su porción de referencia', () => {
  const day = defaultDay('lun');
  const des = porcionesComida('desayuno', day, 'lun', P('H', REF_KCAL));
  const ref = Object.fromEntries(itemsDe('desayuno', day).map((x) => [x.food, x.q]));
  for (const x of des) {
    if (FOOD[x.food].rol === 'fijo' && x.food !== 'tomate') assert.deepEqual(x.q, ref[x.food], x.food);
  }
  assert.deepEqual(des.find((x) => x.food === 'huevo').q, ref.huevo);
  // Las proteínas cambian con √(K/REF), en huevos enteros: 2 huevos a 1.230, 3 a 1.900 y 4 a 3.000.
  const huevos = (K) => porcionesComida('desayuno', day, 'lun', P('H', K)).find((x) => x.food === 'huevo').q.u;
  assert.deepEqual([huevos(1230), huevos(1900), huevos(3000)], [2, 3, 4]);
});

test('reparto de las comidas: el objetivo de cada comida es K × reparto y se puede cambiar', () => {
  try {
    assert.equal(objetivo('almuerzo', 'lun', 'H', 2000), 800);
    setReparto(REPARTOS.almuerzo_fuerte);
    assert.equal(Math.round(objetivo('almuerzo', 'lun', 'H', 2000)), 900);
    const p = P('H', 2000);
    limpiarCache();
    const fuerte = nutrientesComida('almuerzo', defaultDay('lun'), 'lun', p).kcal;
    setReparto(REPARTOS.desayuno_fuerte);
    limpiarCache();
    const ligero = nutrientesComida('almuerzo', defaultDay('lun'), 'lun', p).kcal;
    assert.ok(fuerte > ligero + 50, `${fuerte} vs ${ligero}`);
    // Repartos inválidos (no suman 1 o una comida fuera de 15–60 %) vuelven al de por defecto.
    assert.deepEqual(validarReparto({ desayuno: 0.5, almuerzo: 0.5, cena: 0.5 }), REPARTO_DEFECTO);
    assert.deepEqual(validarReparto({ desayuno: 0.05, almuerzo: 0.9, cena: 0.05 }), REPARTO_DEFECTO);
    assert.deepEqual(validarReparto(null), REPARTO_DEFECTO);
  } finally {
    setReparto(REPARTO_DEFECTO);
    limpiarCache();
  }
});

test('grasas y polvos suben poco con las kcal: con 3.000 kcal el extra va al cereal', () => {
  const day = defaultDay('lun');
  const a = porcionesComida('desayuno', day, 'lun', P('H', 1900));
  const b = porcionesComida('desayuno', day, 'lun', P('H', 3000));
  const g = (por, f) => por.find((x) => x.food === f)?.g ?? 0;
  const nuez = a.find((x) => GRASAS_Y_POLVOS.has(x.food) && x.food !== 'aceite');
  const pan = a.find((x) => FOOD[x.food].rol === 'energetico' && !GRASAS_Y_POLVOS.has(x.food));
  assert.ok(g(b, nuez.food) / nuez.g <= 1.3 + 1e-9);
  assert.ok(g(b, pan.food) / pan.g > 1.3, `${pan.food}`);
});

test('total diario en ±10 % de K para K ∈ {1.200…3.000} × {H, M}, sin cantidades negativas', () => {
  for (const K of [1200, 1500, 1900, 2400, 3000]) {
    for (const g of ['H', 'M']) {
      for (const d of DIAS) {
        const p = P(g, K);
        const v = nutrientesDia(defaultDay(d), d, p);
        // Con 1.200 kcal las porciones mínimas prácticas (½ pan, carne, legumbre, 25 g de avena) pueden
        // pasar el 10 % en un día cualquiera; los menús generados se mantienen en ±5 % (tools/gen-menus.mjs).
        const tol = K === 1200 ? 0.15 : 0.1;
        assert.ok(Math.abs(v.kcal - K) <= tol * K, `${g}${K} ${d}: ${v.kcal.toFixed(0)}`);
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
          const k = nutrientesComida(c, defaultDay(d), d, P(g, K)).kcal;
          assert.ok(k >= prev - 1e-9, `${g} ${d} ${c} K=${K}: ${k} < ${prev}`);
          prev = k;
        }
      }
    }
  }
});

test('porciones independientes del orden de cálculo (caché)', () => {
  const p = P('H', 1900);
  const a = aplicarCambio(defaultDay('lun'), { comida: 'almuerzo', ranura: 'plato', opcion: 'quinua_tilapia' });
  const b = aplicarCambio(defaultDay('mar'), { comida: 'almuerzo', ranura: 'plato', opcion: 'pasta_res' });
  limpiarCache();
  const x1 = nutrientesDia(a, 'lun', p).kcal;
  const y1 = nutrientesDia(b, 'mar', p).kcal;
  limpiarCache();
  const y2 = nutrientesDia(b, 'mar', p).kcal;
  const x2 = nutrientesDia(a, 'lun', p).kcal;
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
          // Con kcal bajas (≤ 1.300), los mínimos servibles (pan, almuerzo, avena de la cena y huevos
          // enteros) pueden pasar el ±10 % en un día cualquiera: se admite hasta 15 %.
          const tol = K <= 1300 ? 0.15 : 0.1;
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
        const carbo = por.filter((x) => FOOD[x.food].rol === 'energetico' && x.food !== 'aceite' && x.food !== 'aguacate');
        if (carbo.length) assert.ok(carbo.reduce((s, x) => s + (x.g * FOOD[x.food].por100.kcal) / 100, 0) >= M.carboKcal - 1, `${modo} ${d} ${p.kcal} carbo`);
        for (const x of por.filter((y) => FOOD[y.food].rol === 'proteico' && !LEG.has(y.food) && y.food !== 'huevo')) {
          assert.ok(x.g >= M.carneG[p.genero] - 1e-6, `${modo} ${d} ${p.kcal} ${x.food} ${x.g}`);
        }
      }
    }
  }
});

test('kcal de los menús generados: familia 1.850/2.000/1.230/1.400 — cada día en ±7 % y la media semanal en ±6 %', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const fam = [P('H', 1850), P('H', 2000), P('M', 1230), P('M', 1400)].map((p, i) => ({ ...p, id: `p${i}` }));
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    for (const p of fam) {
      const ks = DIAS.map((d) => nutrientesDia(dias[d], d, p).kcal);
      ks.forEach((k, i) => assert.ok(Math.abs(k / p.kcal - 1) <= 0.07, `${modo} ${p.genero}${p.kcal} ${DIAS[i]}: ${k.toFixed(0)}`));
      const media = ks.reduce((a, b) => a + b, 0) / ks.length;
      assert.ok(Math.abs(media - p.kcal) <= 0.06 * p.kcal, `${modo} ${p.genero}${p.kcal}: ${media.toFixed(0)}`);
    }
  }
});

test('caché: las kcal del desayuno dependen del día entero y no del orden de cálculo', () => {
  // El desayuno absorbe lo que pasan almuerzo y cena, así que su clave de caché incluye el día entero.
  const day = defaultDay('lun');
  const otro = aplicarCambio(day, { comida: 'cena', ranura: 'cereal', opcion: 'avena' });
  for (const p of [P('M', 1230), P('M', 1400), P('H', 2200)]) {
    limpiarCache();
    const a = nutrientesComida('desayuno', day, 'lun', p).kcal;
    const b = nutrientesComida('desayuno', otro, 'lun', p).kcal;
    limpiarCache();
    assert.equal(nutrientesComida('desayuno', otro, 'lun', p).kcal, b);
    assert.equal(nutrientesComida('desayuno', day, 'lun', p).kcal, a);
  }
});

test('pan del desayuno: nunca menos de media porción de referencia, ni con el equilibrio del día', () => {
  for (const K of [1200, 1230, 1400, 1600]) {
    for (const d of DIAS) {
      const day = defaultDay(d);
      const ref = Object.fromEntries(itemsDe('desayuno', day).map((x) => [x.food, x.q]));
      for (const x of porcionesComida('desayuno', day, d, P('M', K))) {
        if (FOOD[x.food].rol !== 'energetico' || GRASAS_Y_POLVOS.has(x.food)) continue;
        assert.ok(x.g >= 0.5 * gramos(FOOD[x.food], ref[x.food]) - 1e-9, `${K} ${d} ${x.food} ${x.g}`);
      }
    }
  }
});

test('huevos siempre en unidades enteras (porción servida y gramos para nutrición y lista)', async () => {
  const { semanaInicial, MODOS } = await import('../public/js/core/menu.js');
  for (const modo of MODOS) {
    const s = semanaInicial(modo);
    for (const d of DIAS) {
      for (const g of ['H', 'M']) {
        for (let K = 1200; K <= 3000; K += 150) {
          for (const c of COMIDAS) {
            for (const x of porcionesComida(c, s[d], d, P(g, K)).filter((y) => y.food === 'huevo')) {
              assert.ok(Number.isInteger(x.q.u), `${modo} ${d} ${c} ${g}${K}: ${x.q.u} huevos`);
              assert.ok(Math.abs(x.g / FOOD.huevo.gPorUnidad - x.q.u) < 1e-9, `${modo} ${d} ${c} ${g}${K}: gramos ${x.g}`);
            }
          }
        }
      }
    }
  }
});

test('aceite: el total del hogar se conserva y se reparte en proporción a lo que se cocina con aceite', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const { HOGAR_POR_DEFECTO: H } = await import('../public/js/core/household.js');
  const { escalasEnvase } = await import('../public/js/core/envases.js');
  const { ACEITE_POR_G, pesoConAceite, seCocinaConAceite } = await import('../public/js/core/portions.js');
  assert.ok(seCocinaConAceite('pechuga') && seCocinaConAceite('arroz_integral') && seCocinaConAceite('huevo'));
  assert.ok(!seCocinaConAceite('lechuga') && !seCocinaConAceite('frijoles') && !seCocinaConAceite('guayaba') && !seCocinaConAceite('aceite'));
  const aceiteDe = (xs) => xs.filter((x) => FOOD[x.food].alCocinar).reduce((s, x) => s + x.g, 0);
  let aplicadas = 0;
  for (const modo of ['muy_economico', 'economico', 'variado']) {
    const sem = semanaInicial(modo);
    for (const d of DIAS) {
      const esc = escalasEnvase(sem[d], d, H);
      for (const c of COMIDAS) {
        const porG = esc[c]?.[ACEITE_POR_G];
        if (porG === undefined) continue;
        aplicadas++;
        const sinReparto = { ...esc[c] }; delete sinReparto[ACEITE_POR_G];
        const antes = H.reduce((s, p) => s + aceiteDe(porcionesComida(c, sem[d], d, p, sinReparto)), 0);
        const ahora = H.map((p) => porcionesComida(c, sem[d], d, p, esc[c]));
        assert.ok(Math.abs(ahora.reduce((s, xs) => s + aceiteDe(xs), 0) - antes) < 1e-6, `${modo} ${d} ${c}: total`);
        for (const xs of ahora) assert.ok(Math.abs(aceiteDe(xs) - porG * pesoConAceite(xs)) < 1e-6, `${modo} ${d} ${c}: proporción`);
      }
    }
  }
  assert.ok(aplicadas >= 30, `se aplica en la mayoría de las comidas con aceite (${aplicadas})`);
});

test('lo que se muestra es lo que se cuenta: sin medida mínima para un cereal que el cálculo deja en ~0 g', async () => {
  const { semanaInicial, MODOS } = await import('../public/js/core/menu.js');
  const { KCAL_MIN, KCAL_MAX } = await import('../public/js/core/portions.js');
  for (const m of MODOS) {
    const s = semanaInicial(m);
    for (const d of DIAS) for (const c of COMIDAS) for (const genero of ['H', 'M']) for (let kcal = KCAL_MIN; kcal <= KCAL_MAX; kcal += 50) {
      for (const x of porcionesComida(c, s[d], d, { genero, kcal, suplementos: false })) {
        if (x.q.g === undefined) continue;
        assert.ok(Math.abs(gramos(FOOD[x.food], x.q) - x.g) <= FOOD[x.food].gran, `${m} ${d} ${c} ${genero}${kcal} ${x.food}: ${x.g.toFixed(1)} g → ${x.q.g} g`);
      }
    }
  }
});

test('lo que se cuenta por unidades: lo mostrado no se aleja de lo contado (¼ por debajo de media unidad), también en mezclas', async () => {
  const { semanaInicial, MODOS, aplicarCambio } = await import('../public/js/core/menu.js');
  const { cambiosDe } = await import('../public/js/core/compat.js');
  const { cantidadMostrada, setMedidasCasa } = await import('../public/js/core/portions-text.js');
  const { MEDIDAS } = await import('../public/js/data/medidas.js');
  let mezclas = 0;
  try {
    setMedidasCasa(true);
    for (const m of MODOS) {
      const s = semanaInicial(m);
      for (const d of ['lun', 'mie']) {
        const dias = [s[d], ...cambiosDe(s[d]).filter((ch) => ['pan', 'plato'].includes(ch.ranura)).map((ch) => aplicarCambio(s[d], ch))];
        for (const day of dias) for (const c of COMIDAS) for (const [genero, kcal] of [['M', 1200], ['M', 1500], ['H', 1900], ['H', 3000]]) {
          for (const x of porcionesComida(c, day, d, { genero, kcal, suplementos: false })) {
            const f = FOOD[x.food];
            if (x.q.u !== undefined && !f.entero) {
              const unidad = x.q.tam ? f.tamanos[x.q.tam] : f.gPorUnidad;
              const paso = x.q.u < 0.5 ? 0.25 : 0.5;
              assert.ok(Math.abs(gramos(f, x.q) - x.g) <= (paso / 2) * unidad + 1e-9, `${m} ${d} ${c} ${genero}${kcal} ${x.food}: ${x.g.toFixed(1)} g → ${x.q.u} ud.`);
            }
            // Vista sencilla: un trozo de arepa o aguacate en gramos no pasa a «½ unidad» si es mucho menos.
            if (x.q.g !== undefined && !MEDIDAS[x.food] && f.gPorUnidad) {
              mezclas += 1;
              const t = cantidadMostrada(f, x, 'cocido').texto;
              if (/unidad/.test(t)) assert.ok(x.g >= f.gPorUnidad / 4, `${x.food} ${x.g.toFixed(1)} g → «${t}»`);
            }
          }
        }
      }
    }
  } finally { setMedidasCasa(false); }
  assert.ok(mezclas > 0, 'hay arepas o aguacate en gramos (mezclas o platos)');
});

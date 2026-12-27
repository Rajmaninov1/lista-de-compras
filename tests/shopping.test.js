// T4 Lista vs PDF, T9 Lista, T12 Texto para compartir (§8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultWeek, DIAS, aplicarCambio } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { agregar, generarLista, presentar, redondeoPeso, reconciliar, aumento, conFraccion } from '../public/js/core/shopping.js';
import { textoLista } from '../public/js/core/share-text.js';
import { ITEM } from '../public/js/data/purchase.js';

const H = HOGAR_POR_DEFECTO;

// Uso semanal del PDF (anexo A): g, ml o unidades.
const PDF = {
  tomate: 2250, calabacin: 1700, espinaca: 1900, pan_integral: 1456, almendras: 500, leche: 4600,
  proteina_chocolate: 925, bebida_almendras: 645, granola: 420, avena: 460, chia: 280,
  pechuga: 470, pernil: 500, sardinas: 280, atun: 490, salmon: 470, cerdo: 350, res: 470,
  arroz_integral: 240, arroz_blanco: 230, pasta_integral: 280, lentejas: 210, frijoles: 210, papa: 620,
  tomate_salsa: 1000, aceite: 300,
  // Mezclas del PDF repartidas por partes iguales: ensalada servida 4.600 / 1,2 g (lechuga, pepino,
  // tomate, zanahoria) y verduras cocidas 1.600 g (zanahoria, brócoli, habichuela), con su factor de limpieza.
  lechuga: (4600 / 1.2) * 0.25 * 1.1, pepino: (4600 / 1.2) * 0.25 * 1.05,
  zanahoria: (4600 / 1.2) * 0.25 * 1.12 + (1600 / 3) * 1.12, brocoli: (1600 / 3) * 1.4, habichuela: (1600 / 3) * 1.12,
};
PDF.tomate += (4600 / 1.2) * 0.25 * 1.1; // el tomate de la ensalada se suma al del desayuno

test('T4: uso semanal sin redondear dentro de ±10 % del PDF', () => {
  const acc = agregar(defaultWeek(), H);
  for (const [id, ref] of Object.entries(PDF)) {
    assert.ok(acc[id], `falta ${id}`);
    assert.ok(Math.abs(acc[id].uso - ref) <= 0.1 * ref, `${id}: ${acc[id].uso.toFixed(0)} vs ${ref}`);
  }
  assert.ok(Math.abs(acc.huevos.unidades - 70) < 1e-9);
  assert.ok(Math.abs(acc.guayaba.unidades - 28) < 1e-9);
  assert.ok(Math.abs(acc.tortillas.unidades - 6) < 1e-9);
  assert.ok(Math.abs(acc.aguacate.unidades - 0.8) < 1e-9);
});

test('T4: presentaciones que el PDF da en presentación', () => {
  const l = Object.fromEntries(generarLista(defaultWeek(), H).flatMap((g) => g.items).map((i) => [i.id, i]));
  const esperadas = {
    huevos: 70, pan_integral: 3, proteina_chocolate: 4, bebida_almendras: 3, granola: 1, // bebida: el 4.º cubriría ~6 % (margen) avena: 1,
    salmon: 2, tortillas: 6, aguacate: 1, arroz_integral: 1, arroz_blanco: 1, guayaba: 28,
  };
  for (const [id, n] of Object.entries(esperadas)) assert.equal(l[id].mostrada, n, id);
  assert.deepEqual(l.banano.mostrada, { mediano: 14, pequeno: 14 });
  assert.equal(l.banano.texto, '14 medianos + 14 pequeños');
  assert.equal(l.huevos.texto, '70 unidades: 2 cubetas de 30 + 1 paquete de 12');
  // Ítems con varias presentaciones: mostrada es el total comprado.
  assert.equal(l.sardinas.texto, '1 lata de 280 g (se usan ~280 g)');
  assert.equal(l.atun.texto, '3 latas de 156 g (se usan ~470 g) · peso escurrido');
  assert.equal(l.espinaca.mostrada, 1800);
  // Bolsas de 300 g y 200 g: 6 × 300 g dejan ~80 g por debajo, dentro del margen del 10 % (§8.3).
  assert.match(l.espinaca.texto, /^6 bolsas de 300 g \(se usan ~1,9 kg; faltan ~\d+ g: usa lo que sobró o sirve un poco menos\) \(mejor en dos compras\)$/);
  assert.match(l.arroz_integral.texto, /alcanza ~4 semanas/);
  assert.match(l.leche.texto, /^5 bolsas de 900 ml \(se usan ~4,6 L; faltan ~\d+ ml/);
  assert.equal(l.calabacin.texto, '4 bandejas de 500 g (se usan ~1,7 kg)');
  assert.equal(l.trucha, undefined);
  assert.match(l.cerdo.texto, /^~350 g · bandejas de ~500 g$/);
  assert.equal(l.tomate.texto, '~3,3 kg'); // desayuno 2,25 kg + tomate de la ensalada
});

test('T9: redondeo hacia arriba y modos', () => {
  assert.equal(redondeoPeso(212), 220);
  assert.equal(redondeoPeso(500), 500);
  assert.equal(redondeoPeso(501), 550);
  assert.equal(redondeoPeso(1680), 1700);
  assert.equal(redondeoPeso(4620), 4650);
  assert.equal(presentar(ITEM.lentejas, { uso: 212 }).texto, '~220 g');
  assert.equal(presentar(ITEM.aceite, { uso: 289 }).texto, '~290 ml');
  // Margen del 10 %: el último envase no se compra si cubre ≤ 10 % del uso.
  assert.equal(presentar(ITEM.proteina_chocolate, { uso: 260 }).mostrada, 1);
  assert.match(presentar(ITEM.proteina_chocolate, { uso: 260 }).texto, /faltan ~10 g/);
  // Varias presentaciones: la combinación con menos desperdicio y pocos envases.
  assert.match(presentar(ITEM.espinaca, { uso: 199 }).texto, /^1 bolsa de 200 g /);
  assert.match(presentar(ITEM.espinaca, { uso: 230 }).texto, /^1 bolsa de 300 g /);
  assert.match(presentar(ITEM.espinaca, { uso: 480 }).texto, /^1 bolsa de 300 g \+ 1 bolsa de 200 g /);
  assert.match(presentar(ITEM.yogur_griego, { uso: 600 }).texto, /^2 envases de 330 g /);
  assert.match(presentar(ITEM.yogur_griego, { uso: 820 }).texto, /^1 envase de 850 g /);
  assert.equal(presentar(ITEM.proteina_chocolate, { uso: 528 }).mostrada, 2);
  assert.equal(presentar(ITEM.proteina_chocolate, { uso: 560 }).mostrada, 3);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 1080 }).mostrada, 1);
  // largo: < 40 % → alcanza N = floor; ≥ 40 % → como paquete
  assert.match(presentar(ITEM.arroz_integral, { uso: 300 }).texto, /alcanza ~3 semanas/);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 450 }).mostrada, 1);
  assert.match(presentar(ITEM.arroz_integral, { uso: 450 }).texto, /^1 paquete de 1 kg \(se usan/);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 1200 }).mostrada, 2);
  assert.equal(conFraccion(1.5), '1½');
});

test('T9: suplementos solo con interruptor; la granola solo suma a los hombres', () => {
  const sinSup = H.map((p) => ({ ...p, suplementos: false }));
  assert.ok(!agregar(defaultWeek(), sinSup).creatina);
  const uno = [{ ...H[0], suplementos: true }];
  assert.ok(Math.abs(agregar(defaultWeek(), uno).creatina.uso - 21) < 1e-9);
  const mujeres = H.filter((p) => p.genero === 'M');
  assert.ok(!agregar(defaultWeek(), mujeres).granola);
  assert.ok(agregar(defaultWeek(), H.filter((p) => p.genero === 'H')).granola.uso > 0);
});

test('T9: casillas — se desmarcan solo si la cantidad mostrada aumenta; «cambiados»', () => {
  const lista = generarLista(defaultWeek(), H);
  const compras = { huevos: 70, espinaca: 2000, banano: { mediano: 14, pequeno: 13 }, inexistente: 1 };
  const r = reconciliar(lista, compras, ['otro']);
  assert.equal(r.compras.huevos, 70);
  assert.equal(r.compras.espinaca, 2000, 'si bajó, sigue marcada');
  assert.equal(r.compras.banano, undefined, 'el vector subió en un componente');
  assert.ok(r.cambiados.includes('banano'));
  assert.ok(!('inexistente' in r.compras));
  assert.ok(!r.cambiados.includes('otro'));
  assert.ok(aumento(3, 4) && !aumento(4, 4) && aumento({ a: 1 }, { a: 1, b: 1 }));
});

test('T12: texto para compartir con categorías y ✓', () => {
  const lista = generarLista(defaultWeek(), H);
  const t = textoLista(lista, { huevos: 70 }, 'Semana del 7 al 13 de dic.');
  const lineas = t.split('\n');
  assert.equal(lineas[0], 'Lista de compras · Semana del 7 al 13 de dic.');
  assert.ok(lineas.includes('Frutas'));
  assert.ok(lineas.includes('• Huevos: 70 unidades: 2 cubetas de 30 + 1 paquete de 12 ✓'));
  assert.ok(lineas.includes('• Calabacín: 4 bandejas de 500 g (se usan ~1,7 kg)'));
  assert.ok(t.indexOf('Frutas') < t.indexOf('Verduras y hojas'));
});

test('lista con alternativas: champiñón aparece y calabacín baja', () => {
  const dias = defaultWeek();
  for (const d of DIAS) dias[d] = aplicarCambio(dias[d], { comida: 'desayuno', ranura: 'verdura', opcion: 'champinon' });
  const ids = generarLista(dias, H).flatMap((g) => g.items).map((i) => i.id);
  assert.ok(ids.includes('champinon') && !ids.includes('calabacin'));
});

test('mezclas: el peso servido se reparte en sus ingredientes sin perder ni duplicar', async () => {
  const { FOOD } = await import('../public/js/data/foods.js');
  const { porcionesComida } = await import('../public/js/core/portions.js');
  const { DIAS, COMIDAS } = await import('../public/js/core/menu.js');
  const dias = defaultWeek();
  const servido = { ensalada: 0, verduras_cocidas: 0 };
  for (const d of DIAS) for (const c of COMIDAS) for (const p of H) {
    for (const x of porcionesComida(c, dias[d], d, p)) if (x.food in servido) servido[x.food] += x.g;
  }
  const esperado = {};
  for (const [id, g] of Object.entries(servido)) {
    for (const pt of FOOD[id].compra.partes) esperado[pt.item] = (esperado[pt.item] || 0) + g * pt.frac * (pt.factor ?? 1);
  }
  const acc = agregar(dias, H);
  for (const id of ['lechuga', 'pepino', 'zanahoria', 'habichuela']) {
    assert.ok(Math.abs(acc[id].uso - esperado[id]) < 1e-6, id);
  }
  const l = Object.fromEntries(generarLista(dias, H).flatMap((g) => g.items).map((i) => [i.id, i]));
  assert.match(l.lechuga.texto, /^~\d/);
  assert.ok(!l.verduras_ensalada && !l.verduras_cocinar);
});

test('latas: combinaciones de tamaños dentro del 10 % y porciones ajustadas por comida', async () => {
  const { candidatosEnvase, escalasEnvase } = await import('../public/js/core/envases.js');
  const { presentaciones } = await import('../public/js/core/combos.js');
  const { porcionesComida } = await import('../public/js/core/portions.js');
  const sard = presentaciones(ITEM.sardinas); // 280, 200, 80
  const tot = (c) => c.T;
  assert.deepEqual(candidatosEnvase(280, sard).map(tot)[0], 280);
  assert.equal(candidatosEnvase(360, sard)[0].T, 360); // 280 + 80
  assert.equal(candidatosEnvase(360, sard)[0].k, 1);
  assert.equal(candidatosEnvase(290, sard)[0].T, 280); // −3 %
  assert.deepEqual(candidatosEnvase(50, sard), []); // ni 80 g (+60 %)
  // La lista cuenta latas comida a comida y coincide con lo que se sirve.
  const { personaPorDefecto } = await import('../public/js/core/household.js');
  const { semanaInicial, DIAS: D } = await import('../public/js/core/menu.js');
  const hogares = [['H', 'H', 'H', 'M', 'M'], ['H', 'M'], ['H', 'H', 'M', 'M', 'M'], ['H', 'H', 'H', 'H', 'M', 'M', 'M', 'M']];
  for (const gs of hogares) {
    const hogar = gs.map((g) => personaPorDefecto(g));
    const dias = semanaInicial('variado');
    const usado = { sardinas: 0, atun: 0 };
    for (const d of D) {
      const esc = escalasEnvase(dias[d], d, hogar);
      for (const id of Object.keys(usado)) {
        const g = hogar.reduce((s, p) => s + porcionesComida('almuerzo', dias[d], d, p, esc.almuerzo ?? null)
          .filter((x) => x.food === id).reduce((a, x) => a + x.g, 0), 0);
        if (esc.almuerzo?.[id]) {
          const c = candidatosEnvase(g, presentaciones(ITEM[id]))[0];
          assert.ok(c && c.k === 1, `${gs.join('')} ${d} ${id}: ${g.toFixed(1)} g no es un combo exacto`);
        }
        usado[id] += g;
      }
    }
    const acc = agregar(dias, hogar);
    for (const id of Object.keys(usado)) {
      if (!usado[id]) continue;
      const T = Object.entries(acc[id].envases).reduce((s, [q, n]) => s + Number(q) * n, 0);
      assert.ok(T >= usado[id] - 1e-6, `${gs.join('')} ${id}: compra ${T} < uso ${usado[id]}`);
    }
  }
});

test('huevos: se priorizan las cubetas de 30', async () => {
  const { huevosEnCubetas } = await import('../public/js/core/shopping.js');
  const txt = (n) => huevosEnCubetas(n).partes.map((p) => `${p.n}×${p.pres.cantidad}`).join('+');
  assert.equal(txt(48), '2×30'); // antes 4 paquetes de 12
  assert.equal(txt(46), '2×30');
  assert.equal(txt(70), '2×30+1×12');
  assert.equal(txt(27), '1×30');
  assert.equal(txt(10), '1×12');
  assert.equal(txt(62), '2×30'); // faltan 2 (≤ 10 %)
  assert.equal(presentar(ITEM.huevos, { uso: 0, unidades: 48, tamanos: {} }).texto, '48 unidades: 2 cubetas de 30');
});

test('porciones en crudo: suman lo mismo que la lista de compras', async () => {
  const { FOOD } = await import('../public/js/data/foods.js');
  const { gramosCrudos, porcionesComida } = await import('../public/js/core/portions.js');
  const { DIAS: D, COMIDAS } = await import('../public/js/core/menu.js');
  assert.ok(Math.abs(gramosCrudos(FOOD.arroz_blanco, 100) - 37) < 1e-9); // arroz en seco
  assert.ok(Math.abs(gramosCrudos(FOOD.pernil, 100) - 190) < 1e-9); // con hueso, crudo
  assert.equal(gramosCrudos(FOOD.huevo, 52), 52); // no se cocina: igual
  // Para alimentos con un solo ítem de compra, Σ gramos crudos de las porciones = uso de la lista.
  const dias = defaultWeek();
  const suma = {};
  for (const d of D) for (const c of COMIDAS) for (const p of H) {
    for (const x of porcionesComida(c, dias[d], d, p)) {
      const f = FOOD[x.food];
      if (f.forma !== 'cocido' || f.compra.partes) continue;
      suma[f.compra.item] = (suma[f.compra.item] || 0) + gramosCrudos(f, x.g);
    }
  }
  const acc = agregar(dias, H);
  for (const id of ['arroz_integral', 'arroz_blanco', 'pasta_integral', 'lentejas', 'pechuga', 'pernil']) {
    assert.ok(Math.abs(acc[id].uso - suma[id]) < 1e-6, `${id}: ${acc[id].uso} vs ${suma[id]}`);
  }
});

// T4 Lista de la semana, T9 Lista, T12 Texto para compartir (§8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
// Semana neutra (opción por defecto de cada ranura): fija aunque se regeneren los menús por precio.
import { DIAS, aplicarCambio, semanaInicial, defaultWeek } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { agregar, generarLista, presentar, redondeoPeso, reconciliar, aumento, conFraccion } from '../public/js/core/shopping.js';
import { textoLista, textoParaComprar } from '../public/js/core/share-text.js';
import { ITEM } from '../public/js/data/purchase.js';

const H = HOGAR_POR_DEFECTO;

test('T4: la lista cubre el uso de la semana (dentro del margen de envases) y todo ítem tiene texto', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const semana = semanaInicial(modo);
    const acc = agregar(semana, H);
    const lista = generarLista(semana, H).flatMap((g) => g.items);
    assert.ok(lista.length > 15, modo);
    for (const i of lista) {
      assert.ok(i.texto && i.texto.length > 0, `${modo} ${i.id}`);
      assert.ok(acc[i.id], `${modo} ${i.id} sin uso`);
    }
    assert.ok(acc.huevos.unidades > 0, modo);
  }
});

test('T9: redondeo hacia arriba y modos', () => {
  assert.equal(redondeoPeso(212), 220);
  assert.equal(redondeoPeso(500), 500);
  assert.equal(redondeoPeso(501), 550);
  assert.equal(redondeoPeso(1680), 1700);
  assert.equal(redondeoPeso(4620), 4650);
  assert.equal(presentar(ITEM.quinua, { uso: 212 }).texto, '~220 g');
  // Lo que se vende en paquete dura varias semanas: la bolsa entera (lo que sobra queda en la despensa).
  assert.match(presentar(ITEM.aceite, { uso: 289 }).texto, /^1 botella de 2 L, alcanza ~6 semanas/);
  assert.match(presentar(ITEM.lentejas, { uso: 340 }).texto, /^1 bolsa de 500 g \(se usan ~340 g\)/);
  // Margen del 10 %: el último envase no se compra si cubre ≤ 10 % del uso.
  assert.equal(presentar(ITEM.proteina_vegetal, { uso: 260 }).mostrada, 1);
  assert.match(presentar(ITEM.proteina_vegetal, { uso: 260 }).texto, /faltan ~10 g/);
  // Varias presentaciones: la combinación con menos desperdicio y pocos envases.
  assert.match(presentar(ITEM.espinaca, { uso: 199 }).texto, /^1 bolsa de 200 g /);
  assert.match(presentar(ITEM.espinaca, { uso: 230 }).texto, /^1 bolsa de 300 g /);
  assert.match(presentar(ITEM.espinaca, { uso: 480 }).texto, /^1 bolsa de 300 g \+ 1 bolsa de 200 g /);
  assert.match(presentar(ITEM.yogur_griego, { uso: 600 }).texto, /^2 envases de 330 g /);
  assert.match(presentar(ITEM.yogur_griego, { uso: 820 }).texto, /^1 envase de 850 g /);
  assert.equal(presentar(ITEM.proteina_vegetal, { uso: 528 }).mostrada, 2);
  assert.equal(presentar(ITEM.proteina_vegetal, { uso: 560 }).mostrada, 3);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 1080 }).mostrada, 1);
  // largo: < 40 % → alcanza N = floor; ≥ 40 % → como paquete
  assert.match(presentar(ITEM.arroz_integral, { uso: 300 }).texto, /alcanza ~3 semanas/);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 450 }).mostrada, 1);
  assert.match(presentar(ITEM.arroz_integral, { uso: 450 }).texto, /^1 paquete de 1 kg \(se usan/);
  assert.equal(presentar(ITEM.arroz_integral, { uso: 1200 }).mostrada, 2);
  assert.equal(conFraccion(1.5), '1½');
});

test('T9: suplementos solo con interruptor', () => {
  const sinSup = H.map((p) => ({ ...p, suplementos: false }));
  assert.ok(!agregar(defaultWeek(), sinSup).creatina);
  const uno = [{ ...H[0], suplementos: true }];
  assert.ok(Math.abs(agregar(defaultWeek(), uno).creatina.uso - 21) < 1e-9);
});

test('T9: casillas — se desmarcan solo si la cantidad mostrada aumenta; «cambiados»', () => {
  const lista = generarLista(defaultWeek(), H);
  const items = Object.fromEntries(lista.flatMap((g) => g.items).map((i) => [i.id, i]));
  const compras = { huevos: items.huevos.mostrada, espinaca: 2000, banano: { mediano: items.banano.mostrada.mediano - 1 }, inexistente: 1 };
  const r = reconciliar(lista, compras, ['otro']);
  assert.equal(r.compras.huevos, items.huevos.mostrada);
  assert.equal(r.compras.espinaca, 2000, 'si bajó, sigue marcada');
  assert.equal(r.compras.banano, undefined, 'el vector subió en un componente');
  assert.ok(r.cambiados.includes('banano'));
  assert.ok(!('inexistente' in r.compras));
  assert.ok(!r.cambiados.includes('otro'));
  assert.ok(aumento(3, 4) && !aumento(4, 4) && aumento({ a: 1 }, { a: 1, b: 1 }));
  // «Ya lo tengo» sigue marcado aunque la cantidad suba (no se compra).
  const r2 = reconciliar(lista, { huevos: 'tengo' }, []);
  assert.equal(r2.compras.huevos, 'tengo');
  assert.ok(!r2.cambiados.includes('huevos'));
});

test('T12: texto para compartir con categorías y ✓', () => {
  const lista = generarLista(defaultWeek(), H);
  const t = textoLista(lista, { huevos: 70 }, 'Semana del 7 al 13 de dic.');
  const lineas = t.split('\n');
  assert.equal(lineas[0], 'Lista de compras · Semana del 7 al 13 de dic.');
  assert.ok(lineas.includes('Frutas'));
  assert.ok(lineas.some((l) => /^• Huevos: \d+ unidades: .* ✓$/.test(l)), 'huevos marcados');
  assert.ok(lineas.some((l) => /^• Calabacín: \d+ bandejas de 500 g/.test(l)) && !lineas.some((l) => l.startsWith('• Calabacín') && l.endsWith('✓')));
  assert.ok(t.indexOf('Frutas') < t.indexOf('Verduras y hojas'));
});

test('lista con alternativas: champiñón aparece y calabacín baja', () => {
  const antes = agregar(defaultWeek(), H).calabacin?.uso ?? 0;
  const dias = defaultWeek();
  for (const d of DIAS) dias[d] = aplicarCambio(dias[d], { comida: 'desayuno', ranura: 'verdura', opcion: 'champinon' });
  const ids = generarLista(dias, H).flatMap((g) => g.items).map((i) => i.id);
  assert.ok(ids.includes('champinon'));
  assert.ok((agregar(dias, H).calabacin?.uso ?? 0) < antes);
});

test('las mezclas fijas de antes (ensalada, verduras) pasan a sus verduras sueltas', async () => {
  const { ranurasDe, normalizarOpcion, buscarOpcion } = await import('../public/js/core/menu.js');
  const dias = defaultWeek();
  const rA = ranurasDe('almuerzo', dias.lun).find((r) => r.id === 'verdura');
  const rD = ranurasDe('desayuno', dias.lun).find((r) => r.id === 'verdura');
  assert.equal(normalizarOpcion(rA, 'ensalada'), 'tomate+lechuga+pepino');
  assert.equal(normalizarOpcion(rA, 'verduras_cocidas'), 'brocoli+zanahoria+habichuela');
  assert.equal(normalizarOpcion(rD, 'calabacin+cebollin+ensalada'), 'calabacin+lechuga+pepino');
  assert.equal(normalizarOpcion(rA, 'brocoli+ahuyama+verduras_cocidas'), 'brocoli+ahuyama+zanahoria');
  for (const r of [rA, rD]) {
    assert.ok(!r.opciones.some((o) => ['ensalada', 'verduras_cocidas'].includes(o.id)));
    for (const id of ['lechuga', 'pepino', 'zanahoria', 'habichuela']) assert.ok(buscarOpcion(r, id), id);
  }
  // Una mezcla de verduras sueltas se compra por ingrediente, sin perder ni duplicar peso.
  for (const d of ['lun', 'mie', 'vie']) dias[d] = aplicarCambio(dias[d], { comida: 'almuerzo', ranura: 'verdura', opcion: 'tomate+lechuga+pepino' });
  const l = Object.fromEntries(generarLista(dias, H).flatMap((g) => g.items).map((i) => [i.id, i]));
  assert.match(l.lechuga.texto, /^\d+ lechugas? batavia \(~\d/);
  assert.ok(l.pepino && l.tomate);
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

test('el texto para compartir deja lo de comprar y quita lo de la cocina', () => {
  assert.equal(textoParaComprar('3 bolsas de 900 ml (se usan ~2,8 L; faltan ~130 ml: usa lo que sobró o sirve un poco menos)'), '3 bolsas de 900 ml');
  assert.equal(textoParaComprar('3 paquetes de 500 g (se usan ~1,2 kg; mejor en dos compras)'), '3 paquetes de 500 g (mejor en dos compras)');
  assert.equal(textoParaComprar('6 lechugas batavia (~2,2 kg; mejor en dos compras)'), '6 lechugas batavia (~2,2 kg; mejor en dos compras)');
  assert.equal(textoParaComprar('1 bolsa de 1 kg, alcanza ~14 semanas (compra solo si se acabó)'), '1 bolsa de 1 kg, alcanza ~14 semanas (compra solo si se acabó)');
  assert.equal(textoParaComprar('~600 g · bandejas de ~500 g'), '~600 g · bandejas de ~500 g');
  assert.equal(textoParaComprar('~370 g · bolsa congelada; 3–5 min en agua hirviendo'), '~370 g · bolsa congelada');
  assert.equal(textoParaComprar('~340 g · remójalos 12–24 h con 1 cucharadita de bicarbonato por litro, bota el agua, enjuaga y 20–25 min en olla a presión'), '~340 g');
  assert.equal(textoParaComprar('¼ de papaya (~290 g)'), '¼ de papaya (~290 g)');
  assert.equal(textoParaComprar('14 medianos'), '14 medianos');
});

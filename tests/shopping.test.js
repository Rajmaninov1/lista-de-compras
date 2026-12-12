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
    huevos: 70, espinaca: 9, pan_integral: 3, proteina_chocolate: 4, bebida_almendras: 3, granola: 1, // bebida: el 4.º cubriría ~6 % (margen) avena: 1,
    sardinas: 1, atun: 5, salmon: 2, tortillas: 6, aguacate: 1, arroz_integral: 1, arroz_blanco: 1, guayaba: 28,
  };
  for (const [id, n] of Object.entries(esperadas)) assert.equal(l[id].mostrada, n, id);
  assert.deepEqual(l.banano.mostrada, { mediano: 14, pequeno: 14 });
  assert.equal(l.banano.texto, '14 medianos + 14 pequeños');
  assert.equal(l.huevos.texto, '70 unidades (~2⅓ cubetas)');
  // El PDF pide 10 paquetes; el décimo cubriría solo ~5 % del uso → margen del 10 % (§8.3).
  assert.match(l.espinaca.texto, /^9 paquetes de 200 g \(se usan ~1,9 kg; faltan ~\d+ g: usa lo que sobró o sirve un poco menos\) \(mejor en dos compras\)$/);
  assert.match(l.arroz_integral.texto, /alcanza ~4 semanas/);
  assert.equal(l.leche.texto, '~4,65 L');
  assert.equal(l.calabacin.texto, '~1,7 kg');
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
  assert.equal(presentar(ITEM.espinaca, { uso: 199 }).mostrada, 1);
  // Margen del 10 %: el último envase no se compra si cubre ≤ 10 % del uso.
  assert.equal(presentar(ITEM.espinaca, { uso: 201 }).mostrada, 1);
  assert.match(presentar(ITEM.espinaca, { uso: 201 }).texto, /faltan ~10 g/);
  assert.equal(presentar(ITEM.espinaca, { uso: 230 }).mostrada, 2);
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
  const compras = { huevos: 70, espinaca: 12, banano: { mediano: 14, pequeno: 13 }, inexistente: 1 };
  const r = reconciliar(lista, compras, ['otro']);
  assert.equal(r.compras.huevos, 70);
  assert.equal(r.compras.espinaca, 12, 'si bajó, sigue marcada');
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
  assert.ok(lineas.includes('• Huevos: 70 unidades (~2⅓ cubetas) ✓'));
  assert.ok(lineas.includes('• Calabacín: ~1,7 kg'));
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

test('latas: candidatos dentro del 10 % y porciones ajustadas a latas enteras por comida', async () => {
  const { candidatosEnvase, escalasEnvase } = await import('../public/js/core/envases.js');
  const { porcionesComida } = await import('../public/js/core/portions.js');
  assert.deepEqual(candidatosEnvase(280, 280), [{ latas: 1, k: 1 }]);
  assert.deepEqual(candidatosEnvase(290, 280).map((c) => c.latas), [1]); // −3 %
  assert.deepEqual(candidatosEnvase(400, 280), []); // ni 1 (−30 %) ni 2 (+40 %)
  assert.deepEqual(candidatosEnvase(270, 280).map((c) => c.latas), [1]); // +4 %
  // Hogares donde el atún o las sardinas quedan cerca de latas enteras: la lista cuenta latas
  // comida a comida y coincide con lo que se sirve.
  const { personaPorDefecto } = await import('../public/js/core/household.js');
  const { semanaInicial, DIAS: D } = await import('../public/js/core/menu.js');
  const hogares = [['H', 'H', 'H', 'M', 'M'], ['H', 'M'], ['H', 'H', 'M', 'M', 'M'], ['H', 'H', 'H', 'H', 'M', 'M', 'M', 'M']];
  for (const gs of hogares) {
    const hogar = gs.map((g) => personaPorDefecto(g));
    const dias = semanaInicial('variado');
    let latas = { sardinas: 0, atun: 0 };
    for (const d of D) {
      const esc = escalasEnvase(dias[d], d, hogar);
      for (const id of Object.keys(latas)) {
        const tot = hogar.reduce((s, p) => s + porcionesComida('almuerzo', dias[d], d, p, esc.almuerzo ?? null)
          .filter((x) => x.food === id).reduce((a, x) => a + x.g, 0), 0);
        if (!tot) continue;
        const q = ITEM[id].pres.cantidad;
        const n = tot / q;
        if (esc.almuerzo?.[id]) assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${gs.join('')} ${d} ${id}: ${n}`);
        latas[id] += Math.ceil(n - 1e-6);
      }
    }
    const acc = agregar(dias, hogar);
    for (const id of Object.keys(latas)) if (latas[id]) assert.equal(acc[id].envases, latas[id], `${gs.join('')} ${id}`);
  }
});

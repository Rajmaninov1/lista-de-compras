import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, semanaInicial } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { generarLista } from '../public/js/core/shopping.js';
import { costoDia, costosLista, pesos } from '../public/js/core/costs.js';
import { PRODUCTOS, ITEM } from '../public/js/data/purchase.js';
import { PRECIO_G, PRECIO_FUENTE } from '../public/js/data/precios.js';
import { textoLista } from '../public/js/core/share-text.js';

test('el costo de la lista es la cuenta de la app (lo que se come) y en caja cuesta igual o más', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const sem = semanaInicial(modo);
    const lista = generarLista(sem, HOGAR_POR_DEFECTO);
    const c = costosLista(lista);
    // Las comidas (lo que compara el optimizador) más la creatina, que es igual todos los días.
    const creatina = HOGAR_POR_DEFECTO.filter((p) => p.suplementos).length * 7 * 3 * PRECIO_G.creatina;
    const app = DIAS.reduce((s, d) => s + costoDia(sem[d], d, HOGAR_POR_DEFECTO), 0) + creatina;
    assert.ok(Math.abs(c.consumo - app) < 1, `${modo}: ${c.consumo} vs ${app}`);
    assert.ok(Math.abs(Object.values(c.cats).reduce((a, b) => a + b, 0) - c.consumo) < 1e-6);
    assert.ok(c.compra >= c.consumo * 0.97, `${modo}: en caja ${c.compra} frente a ${c.consumo}`);
    assert.deepEqual(c.sinPrecio, []);
  }
});

test('pesos redondea a la centena con punto de miles', () => {
  assert.equal(pesos(373456), '$373.500');
  assert.equal(pesos(940), '$900');
});

test('cada ítem de la lista trae la cantidad a comprar y sus notas por separado', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  for (const it of lista.flatMap((g) => g.items)) {
    assert.ok(it.cant && it.texto.startsWith(it.cant.split(':')[0]) || it.texto.includes(it.cant), `${it.id}: ${it.cant} / ${it.texto}`);
    assert.ok(Array.isArray(it.notas) && it.notas.every((n) => n && n[0] === n[0].toUpperCase()), it.id);
    assert.ok(it.compraG > 0, it.id);
  }
});

test('productos de referencia: ítems que existen, enlaces https y fuente de precio conocida', () => {
  for (const [id, p] of Object.entries(PRODUCTOS)) {
    assert.ok(ITEM[id], id);
    assert.ok(p.detalle, id);
    if (p.url) assert.match(p.url, /^https:\/\/(www\.exito\.com\/s\?q=|listado\.mercadolibre\.com\.co\/|toning\.com\.co\/|www\.d1\.com\.co\/|vitanas\.com\.co\/)/, id);
  }
  assert.equal(PRODUCTOS.proteina_vegetal.marca, 'Toning');
  for (const id of Object.keys(PRECIO_G)) assert.ok(['sipsa', 'hogar', 'estimado'].includes(PRECIO_FUENTE[id]), id);
});

test('el texto para compartir lleva el costo estimado', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const t = textoLista(lista, {}, 'Semana', costosLista(lista));
  assert.match(t.split('\n')[1], /^Costo estimado: \$[\d.]+ lo que se come; ~\$[\d.]+ en caja con paquetes enteros$/);
});

test('lo que se compra por unidad aclara el peso por unidad y el total', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const it = (id) => lista.flatMap((g) => g.items).find((x) => x.id === id);
  assert.match(it('guayaba').notas.join(' / '), /Unos [\d,.]+ (k?g) en total: unidades de ~100 g$/);
  assert.match(it('banano').notas.join(' / '), /medianos de ~120 g, pequeños de ~80 g \(lo que se come: sin cáscara\)/);
  assert.match(it('huevos').notas.join(' / '), /huevos de ~52 g/);
});

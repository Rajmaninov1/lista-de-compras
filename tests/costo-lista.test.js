import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, semanaInicial } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO as HOGAR_APP } from '../public/js/core/household.js';
// Hogar de ejemplo con creatina para los dos hombres (el de la app ya no la trae): prueba también la creatina.
const HOGAR_POR_DEFECTO = HOGAR_APP.map((p) => ({ ...p, suplementos: p.genero === 'H' }));
import { generarLista } from '../public/js/core/shopping.js';
import { costoDia, costosLista, pesos } from '../public/js/core/costs.js';
import { PRODUCTOS, ITEM, TENGO, tiendaDe, TIENDAS_ORDEN, enlaceProducto } from '../public/js/data/purchase.js';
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
    assert.ok(Math.abs(Object.values(c.cats).reduce((a, b) => a + b, 0) - c.compra) < 1e-6, 'categorías: en caja');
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
    // (el paréntesis final de la cantidad puede sumar «; mejor en dos compras»)
    assert.ok(it.cant && it.texto.startsWith(it.cant.split(':')[0].replace(/\)$/, '')) || it.texto.includes(it.cant), `${it.id}: ${it.cant} / ${it.texto}`);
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
  assert.match(t.split('\n')[1], /^Costo estimado: ~\$[\d.]+ a pagar \(paquetes enteros\); se come \$[\d.]+$/);
  const t2 = textoLista(lista, { huevos: TENGO }, 'Semana', costosLista(lista, { huevos: TENGO }));
  assert.match(t2, /sin lo que ya hay en casa/);
  assert.match(t2, /• Huevos: .*\(ya en casa\)/);
});

test('«Ya lo tengo» no se paga: sale de la caja y de su categoría, no de lo que se come', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const a = costosLista(lista);
  const b = costosLista(lista, { huevos: TENGO, aceite: 120 });
  const h = a.items.huevos.compra;
  assert.ok(h > 0);
  assert.ok(Math.abs(a.compra - b.compra - h) < 1e-6);
  assert.ok(Math.abs(b.enCasa - h) < 1e-6);
  assert.equal(b.consumo, a.consumo);
  assert.ok(Math.abs(a.cats.huevos_lacteos - b.cats.huevos_lacteos - h) < 1e-6);
});

test('lo que dura varias semanas trae el precio del envase entero aparte', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const c = costosLista(lista);
  assert.equal(pesos(c.items.creatina.envase), '$150.000');
  assert.ok(c.items.creatina.compra < 30000);
  assert.equal(c.items.huevos.envase, null);
});

test('cada artículo tiene tienda y los enlaces dicen a dónde llevan', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  for (const g of lista) for (const it of g.items) assert.ok(TIENDAS_ORDEN.includes(tiendaDe(it.id, g.cat)), it.id);
  assert.equal(tiendaDe('banano', 'frutas'), 'Plaza o fruver');
  for (const [id, p] of Object.entries(PRODUCTOS)) {
    assert.ok(p.pres, `${id}: presentación corta`);
    const e = enlaceProducto(p);
    if (!e) continue;
    // «Ver/Buscar en X» solo si X es la tienda del precio; si no, es la ficha de la marca.
    const m = e.texto.match(/^(Ver|Buscar) en (.+)$/);
    if (m) assert.equal(m[2], p.tienda, id);
    else assert.match(e.texto, /^Ficha en /, id);
  }
  assert.equal(enlaceProducto(PRODUCTOS.proteina_vegetal), null, 'sin búsqueda en una tienda distinta a la del precio');
});

test('lo que se compra por unidad aclara el peso por unidad y el total', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const it = (id) => lista.flatMap((g) => g.items).find((x) => x.id === id);
  assert.match(it('guayaba').notas.join(' / '), /Unos [\d,.]+ (k?g) en total: unidades de ~100 g$/);
  assert.match(it('banano').notas.join(' / '), /medianos de ~190 g con cáscara/);
  // Un solo tamaño en la tienda: las porciones pequeñas salen de partir los medianos.
  assert.match(it('banano').cant, /^\d+ medianos?$/);
  assert.match(it('banano').notas.join(' / '), /porciones pequeñas salen de partirlos/);
  assert.match(it('huevos').notas.join(' / '), /huevos de ~52 g/);
});

test('lo que se compra entero va en piezas, con el peso de referencia', async () => {
  const { textoPiezas } = await import('../public/js/core/shopping.js');
  assert.equal(textoPiezas(290, { g: 1500, nombre: 'papaya', plural: 'papayas', partes: true }), '¼ de papaya');
  assert.equal(textoPiezas(2800, { g: 1200, nombre: 'repollo', plural: 'repollos' }), '3 repollos');
  assert.equal(textoPiezas(1300, { g: 1200, nombre: 'repollo', plural: 'repollos' }), '1 repollo');
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const rep = lista.flatMap((g) => g.items).find((x) => x.id === 'repollo');
  if (rep) assert.match(rep.cant, /^\d+ repollos? \(~[\d,.]+ k?g\)$/);
});

test('un paquete que dura varias semanas dice cuánto sobra y para cuánto alcanza', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const it = lista.flatMap((g) => g.items).find((x) => x.id === 'granola');
  if (it) assert.match(it.notas.join(' / '), /Sobran ~[\d,.]+ k?g: alcanza para (otra semana|~\d+ semanas más)/);
});

test('lo perecedero dice cómo repartir la compra, y lo que falta ofrece comprar uno más con su precio', () => {
  const lista = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const its = lista.flatMap((g) => g.items);
  const frescos = its.filter((x) => x.dosCompras).flatMap((x) => x.notas);
  assert.ok(!frescos.includes('Mejor en dos compras'), 'sin la nota genérica');
  assert.ok(frescos.some((n) => /^Mejor en dos compras: .+ el lunes y .+ el jueves$/.test(n)));
  for (const x of its) for (const n of x.notas.filter((y) => y.startsWith('Faltan'))) assert.match(n, /o compra 1 .+ más/, x.id);
  // Dividida en dos compras, la nota desaparece: ya está repartida.
  const dos = generarLista(semanaInicial('variado'), HOGAR_POR_DEFECTO, { dosCompras: true }).flatMap((g) => g.items);
  assert.ok(!dos.some((x) => x.notas.some((n) => n.startsWith('Mejor en dos compras'))));
});

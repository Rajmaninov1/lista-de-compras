// Despensa entre semanas (core/despensa.js) y semanas guardadas (storage.js, state.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semanaInicial, DIAS } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO as HOGAR_APP } from '../public/js/core/household.js';
// Hogar de ejemplo con creatina para los dos hombres (el de la app ya no la trae): prueba también la creatina.
const H = HOGAR_APP.map((p) => ({ ...p, suplementos: p.genero === 'H' }));
import { generarLista } from '../public/js/core/shopping.js';
import { cerrarSemana, avanzarDespensa, validarDespensa, textoDespensa, esDeDespensa, despensaVacia } from '../public/js/core/despensa.js';
import { costosLista } from '../public/js/core/costs.js';
import { TENGO } from '../public/js/data/purchase.js';
import { validarGuardadas, semanaNueva } from '../public/js/core/storage.js';
import * as S from '../public/js/core/state.js';

const dias = semanaInicial('variado');
const filas = (l) => l.flatMap((g) => g.items);
const fila = (l, id) => filas(l).find((i) => i.id === id);
const lista0 = generarLista(dias, H);

test('despensa: solo lo que dura varias semanas', () => {
  for (const id of ['avena', 'arroz_integral', 'lentejas', 'chia', 'aceite', 'creatina', 'huevos', 'granola']) assert.ok(esDeDespensa(id), id);
  for (const id of ['pan_integral', 'arepa_maiz', 'banano', 'lechuga', 'pechuga', 'leche', 'sardinas', 'atun']) assert.ok(!esDeDespensa(id), id);
});

test('lo que sobra de los paquetes comprados pasa a la semana siguiente; lo que alcanza no se compra', () => {
  const compras = Object.fromEntries(filas(lista0).map((i) => [i.id, i.mostrada]));
  const stock = cerrarSemana(lista0, compras, {}, {});
  // Lo comprado − lo usado, por ítem de despensa; nada de lo fresco.
  for (const [id, g] of Object.entries(stock)) {
    assert.ok(esDeDespensa(id), id);
    const f = fila(lista0, id);
    assert.ok(Math.abs(g - ((f.envase ?? f.compraG) - f.uso)) < 0.1, `${id}: ${g}`);
  }
  assert.ok(stock.granola > 500 && stock.creatina > 200, 'la bolsa de granola y el frasco de creatina duran más de una semana');
  assert.equal(stock.quinua, undefined, 'el redondeo de lo que se compra por peso no cuenta');
  assert.ok(stock.lentejas > 100, 'lo que sobra de la bolsa de lentejas pasa a la semana siguiente');
  const l1 = generarLista(dias, H, { despensa: stock });
  const g = fila(l1, 'granola');
  assert.ok(g.despensa.cubre && g.cant === 'En la despensa');
  assert.equal(g.uso, fila(lista0, 'granola').uso, 'lo que se come no cambia');
  const av = fila(l1, 'avena');
  assert.ok(av.despensa && !av.despensa.cubre && av.compraG < fila(lista0, 'avena').compraG, 'avena: se compra lo que falta');
  // En caja: menos que sin despensa (la app cuenta lo que alcanza como «Ya lo tengo»).
  const virt = Object.fromEntries(filas(l1).filter((i) => i.despensa?.cubre).map((i) => [i.id, TENGO]));
  assert.ok(costosLista(l1, virt).compra < costosLista(lista0, {}).compra);
});

test('cierre de semana: sin marcar no suma; «Ya lo tengo» no inventa; lo que no se usa sigue igual', () => {
  const av = fila(lista0, 'avena');
  assert.equal(cerrarSemana(lista0, {}, {}, { avena: 100 }).avena, undefined, 'sin comprar, 100 g no alcanzan para la semana');
  assert.ok(Math.abs(cerrarSemana(lista0, {}, {}, { avena: av.uso + 200 }).avena - 200) < 0.1);
  assert.ok(Math.abs(cerrarSemana(lista0, { avena: TENGO }, {}, { avena: av.uso + 200 }).avena - 200) < 0.1);
  assert.equal(cerrarSemana(lista0, { avena: TENGO }, {}, {}).avena, undefined);
  const sinUsar = ['ajonjoli', 'nueces', 'maranon', 'mani'].find((id) => esDeDespensa(id) && !fila(lista0, id));
  assert.equal(cerrarSemana(lista0, {}, {}, { [sinUsar]: 400 })[sinUsar], 400, `${sinUsar}: no se usa esta semana`);
});

test('avanzar: cierra la semana guardada, aplica lo corregido para la nueva y no repite', () => {
  const wid0 = '2026-12-21'; const wid1 = '2026-12-28';
  const vieja = { ...semanaNueva(wid0), dias };
  const listaDe = (d, st) => generarLista(d, H, { despensa: st });
  const a = avanzarDespensa({ ...despensaVacia(wid0), items: { granola: 900 } }, vieja, wid1, listaDe);
  assert.equal(a.weekId, wid1);
  assert.ok(Math.abs(a.items.granola - (900 - fila(lista0, 'granola').uso)) < 0.1);
  assert.equal(avanzarDespensa(a, vieja, wid1, listaDe), a, 'misma semana: igual');
  const c = avanzarDespensa({ ...despensaVacia(wid0), items: { granola: 900 }, proxima: { weekId: wid1, items: { granola: 0, chia: 200 } } }, vieja, wid1, listaDe);
  assert.equal(c.items.granola, undefined, 'corregido a 0 para la nueva');
  assert.equal(c.items.chia, 200);
  assert.equal(c.proxima, null);
  // Sin semana guardada de esa semana (o la primera vez): no se inventa consumo.
  assert.deepEqual(avanzarDespensa({ ...despensaVacia('2026-12-14'), items: { chia: 50 } }, vieja, wid1, listaDe).items, { chia: 50 });
  assert.deepEqual(avanzarDespensa(despensaVacia(), null, wid1, listaDe), { version: 1, weekId: wid1, items: {}, proxima: null });
});

test('despensa guardada: validación y textos', () => {
  const v = validarDespensa({ weekId: '2026-12-28', items: { avena: 300, banano: 2, chia: -1, aceite: 'x', huevos: 1e9 }, proxima: { weekId: '2027-01-04', items: { avena: 0, pechuga: 5 } } });
  assert.deepEqual(v.items, { avena: 300 });
  assert.deepEqual(v.proxima, { weekId: '2027-01-04', items: { avena: 0 } });
  assert.deepEqual(validarDespensa('basura'), despensaVacia());
  assert.equal(textoDespensa('avena', 250), '~½ paquete de 500 g');
  assert.equal(textoDespensa('huevos', 52 * 8), '8 huevos');
  assert.equal(textoDespensa('quinua', 300), '~300 g');
  assert.equal(textoDespensa('lentejas', 300), '~⅔ bolsa de 500 g');
  assert.equal(textoDespensa('aceite', 0), 'nada');
});

test('corregir la despensa: esta semana o la próxima, y se puede deshacer', () => {
  const st = { config: { personas: H }, semana: semanaNueva('2026-12-28'), prefs: {}, despensa: despensaVacia('2026-12-28'), guardadas: [] };
  const a = S.setDespensa(st, null, 'avena', 250);
  assert.deepEqual(a.despensa.items, { avena: 250 });
  assert.deepEqual(S.setDespensa(a, null, 'avena', 0).despensa.items, {});
  const b = S.setDespensa(a, '2027-01-04', 'avena', 0);
  assert.deepEqual(b.despensa.proxima, { weekId: '2027-01-04', items: { avena: 0 } });
  assert.deepEqual(st.despensa.items, {}, 'el estado anterior no cambia (deshacer)');
});

test('semanas guardadas: guardar, usar en esta semana y quitar', () => {
  const sem = { ...semanaNueva('2026-12-28'), dias: semanaInicial('muy_economico'), fijadas: { ...semanaNueva('2026-12-28').fijadas, lun: ['almuerzo.plato'] } };
  let st = { config: { personas: H }, semana: sem, prefs: {}, despensa: despensaVacia(), guardadas: [] };
  st = S.guardarSemana(st, '  Favorita   del hogar ');
  assert.equal(st.guardadas.length, 1);
  assert.equal(st.guardadas[0].nombre, 'Favorita del hogar');
  assert.deepEqual(st.guardadas[0].dias, semanaInicial('muy_economico'));
  const otra = { ...st, semana: { ...semanaNueva('2027-01-04'), dias: semanaInicial('variado') } };
  const usada = S.usarGuardada(otra, st.guardadas[0].id);
  for (const d of DIAS) assert.deepEqual(usada.semana.dias[d], semanaInicial('muy_economico')[d], d);
  assert.ok(DIAS.every((d) => usada.semana.fijadas[d].length === 0));
  assert.equal(S.quitarGuardada(st, st.guardadas[0].id).guardadas.length, 0);
  assert.equal(S.guardarSemana(st, '   '), st, 'sin nombre no se guarda');
  // Se guarda y se lee de vuelta; lo inválido se descarta.
  const leidas = validarGuardadas({ semanas: [...st.guardadas, { id: 'zz', nombre: 'x', dias: {} }, { id: 'g9', nombre: '', dias: {} }] });
  assert.deepEqual(leidas, st.guardadas);
});

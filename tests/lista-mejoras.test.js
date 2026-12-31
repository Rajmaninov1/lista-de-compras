// Lista de compras: compra dividida en dos, «¿Para qué es?», «Tengo parte», cosas propias y compartir solo lo que falta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semanaInicial } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO as HOGAR_APP } from '../public/js/core/household.js';
// Hogar de ejemplo con creatina para los dos hombres (el de la app ya no la trae): prueba también la creatina.
const HOGAR_POR_DEFECTO = HOGAR_APP.map((p) => ({ ...p, suplementos: p.genero === 'H' }));
import {
  generarLista, listaDeCompra, esPerecible, baseId, textoDias, textoUsos, parteValida, cantConParte,
} from '../public/js/core/shopping.js';
import { costosLista } from '../public/js/core/costs.js';
import { textoLista } from '../public/js/core/share-text.js';
import { ITEM, TENGO } from '../public/js/data/purchase.js';
import * as S from '../public/js/core/state.js';
import { semanaNueva, validarSemana, semanaSiguiente } from '../public/js/core/storage.js';

const H = HOGAR_POR_DEFECTO;
const filas = (l) => l.flatMap((g) => g.items);

test('compra dividida: lo perecible se parte por días y lo demás va entero en la primera', () => {
  const sem = semanaInicial('variado');
  const una = Object.fromEntries(filas(generarLista(sem, H)).map((i) => [i.id, i]));
  const dos = filas(generarLista(sem, H, { dosCompras: true }));
  const porItem = {};
  for (const f of dos) (porItem[f.item] ||= []).push(f);
  for (const [item, fs] of Object.entries(porItem)) {
    const uso = fs.reduce((s, f) => s + f.uso, 0);
    assert.ok(Math.abs(uso - una[item].uso) < 1e-6, `${item}: ${uso} vs ${una[item].uso}`);
    if (!esPerecible(ITEM[item])) assert.deepEqual(fs.map((f) => [f.id, f.compra]), [[item, 1]], item);
    for (const f of fs) {
      assert.equal(baseId(f.id), item);
      assert.equal(f.id.endsWith('@2'), f.compra === 2);
      assert.ok(!f.notas.includes('Mejor en dos compras'), `${f.id}: sin la nota de dos compras`);
    }
  }
  assert.ok(dos.some((f) => f.compra === 2), 'hay segunda compra');
  assert.ok(!esPerecible(ITEM.mora) && !esPerecible(ITEM.papa) && esPerecible(ITEM.tilapia) && esPerecible(ITEM.banano) && !esPerecible(ITEM.atun));
  const l2 = filas(listaDeCompra(generarLista(sem, H, { dosCompras: true }), 2));
  assert.ok(l2.length && l2.every((f) => f.compra === 2));
  assert.equal(listaDeCompra(generarLista(sem, H), 0).length, generarLista(sem, H).length);
});

test('«¿Para qué es?»: días seguidos como tramo y comidas en orden', () => {
  assert.equal(textoDias(['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']), 'todos los días');
  assert.equal(textoDias(['lun', 'mar', 'mie', 'sab']), 'lun a mié, sáb');
  assert.equal(textoDias(['lun', 'mar']), 'lun, mar');
  assert.equal(textoDias(['vie']), 'viernes');
  assert.equal(textoUsos(new Set(['mar.cena', 'lun.desayuno', 'mar.desayuno', 'mie.desayuno'])), 'Desayuno: lun a mié · Cena: martes');
  assert.equal(textoUsos(new Set()), 'Suplemento de todos los días');
  const l = filas(generarLista(semanaInicial('variado'), H));
  assert.ok(l.find((i) => i.id === 'creatina').usos.size === 0);
  assert.ok(l.filter((i) => i.id !== 'creatina').every((i) => i.usos.size > 0));
});

test('«Tengo parte»: se compra lo que falta y en caja cuenta solo eso', () => {
  const l = generarLista(semanaInicial('variado'), H);
  const it = filas(l).find((i) => i.fraccionable && i.fraccionable.n >= 2);
  assert.ok(it, 'hay filas que se compran en varios');
  const { n } = it.fraccionable;
  assert.ok(parteValida(it, 1) && !parteValida(it, 0) && !parteValida(it, n) && !parteValida(it, 1.5));
  assert.match(cantConParte(it, 1), new RegExp(`^${n - 1} `));
  const sin = costosLista(l, {});
  const con = costosLista(l, {}, { [it.id]: 1 });
  const ahorro = sin.items[it.id].compra / n;
  assert.ok(Math.abs(sin.compra - con.compra - ahorro) < 1e-6);
  assert.ok(Math.abs(con.enCasa - ahorro) < 1e-6);
  // Con «Ya lo tengo» manda la casilla: no se descuenta dos veces.
  const tengo = costosLista(l, { [it.id]: TENGO }, { [it.id]: 1 });
  assert.ok(Math.abs(tengo.enCasa - sin.items[it.id].compra) < 1e-6);
  // Ni huevos (cubetas) ni banano (por tamaño) son fraccionables.
  assert.ok(!filas(l).find((i) => i.id === 'huevos')?.fraccionable);
  assert.ok(!filas(l).find((i) => i.id === 'banano')?.fraccionable);
});

const estado = () => ({ config: { personas: H }, semana: semanaNueva('2026-W01'), prefs: {} });

test('cosas propias: se añaden sin repetir, se marcan, se quitan y «Desmarcar todo» las deja sin marcar', () => {
  let st = S.agregarExtra(estado(), null, '  Café   molido ');
  assert.deepEqual(st.semana.extras, [{ id: 'x1', nombre: 'Café molido', hecho: false }]);
  assert.equal(S.agregarExtra(st, null, 'café MOLIDO'), st, 'no se repite');
  assert.equal(S.agregarExtra(st, null, '   '), st, 'vacío');
  st = S.agregarExtra(st, null, 'Jabón');
  st = S.marcarExtra(st, null, 'x2', true);
  st = S.setParte(S.marcar(st, 'avena', 2), null, 'avena', 1);
  st = S.desmarcarTodo(st);
  assert.deepEqual(st.semana.extras.map((x) => x.hecho), [false, false]);
  assert.deepEqual(st.semana.compras, {});
  assert.deepEqual(st.semana.parte, {});
  st = S.quitarExtra(st, null, 'x1');
  assert.deepEqual(st.semana.extras.map((x) => x.id), ['x2']);
  assert.equal(S.agregarExtra(st, null, 'Café').semana.extras.at(-1).id, 'x3');
});

test('próxima semana: cosas propias y «Tengo parte» van aparte y pasan a la semana cuando empieza', () => {
  let st = S.agregarExtra(estado(), '2026-W02', 'Servilletas');
  st = S.setParte(st, '2026-W02', 'avena', 1);
  assert.deepEqual(st.semana.extras, []);
  assert.equal(st.semana.comprasProxima.weekId, '2026-W02');
  const nueva = semanaSiguiente('2026-W02', 'variado', st.semana);
  assert.deepEqual(nueva.extras.map((x) => x.nombre), ['Servilletas']);
  assert.deepEqual(nueva.parte, { avena: 1 });
  // Lo de la semana que termina no pasa.
  const sola = semanaSiguiente('2026-W02', 'variado', S.agregarExtra(estado(), null, 'Café').semana);
  assert.deepEqual(sola.extras, []);
});

test('lo guardado se valida: cosas propias, «Tengo parte» y casillas de la segunda compra', () => {
  const raw = {
    ...semanaNueva('2026-W01'),
    compras: { 'banano@2': { mediano: 2 }, 'tilapia@2': 300, 'nada@2': 1 },
    extras: [{ id: 'x1', nombre: ' Café ', hecho: true }, { id: 'x1', nombre: 'Otra', hecho: false }, { id: 'malo', nombre: 'X' }, { id: 'x2', nombre: '' }],
    parte: { avena: 1, 'banano@2': 2, nada: 1, huevos: 0, cacao: 1.5 },
  };
  const s = validarSemana(JSON.parse(JSON.stringify(raw)), '2026-W01');
  assert.deepEqual(s.compras, { 'banano@2': { mediano: 2 }, 'tilapia@2': 300 });
  assert.deepEqual(s.extras, [{ id: 'x1', nombre: 'Café', hecho: true }]);
  assert.deepEqual(s.parte, { avena: 1, 'banano@2': 2 });
});

test('compartir solo lo que falta: sin lo marcado ni lo que hay en casa; con lo que falta de «Tengo parte»', () => {
  const l = generarLista(semanaInicial('variado'), H);
  const [a, b, c] = filas(l);
  const frac = filas(l).find((i) => i.fraccionable && i !== a && i !== b);
  const t = textoLista(l, { [a.id]: a.mostrada, [b.id]: TENGO }, 'Semana X', null, {
    soloFaltan: true, parte: { [frac.id]: 1 }, extras: [{ id: 'x1', nombre: 'Café', hecho: false }, { id: 'x2', nombre: 'Jabón', hecho: true }],
  });
  assert.ok(t.includes('Solo lo que falta'));
  assert.ok(!t.includes(`• ${a.nombre}:`) && !t.includes(`• ${b.nombre}:`) && t.includes(`• ${c.nombre}:`));
  assert.ok(t.includes(`• ${frac.nombre}: ${cantConParte(frac, 1)} (ya hay 1 en casa)`));
  assert.ok(t.includes('Otras cosas\n• Café') && !t.includes('Jabón'));
  const todo = textoLista(l, { [a.id]: a.mostrada }, 'Semana X', null, { subtitulo: 'Primera compra: lunes a miércoles', extras: [{ id: 'x2', nombre: 'Jabón', hecho: true }] });
  assert.ok(todo.startsWith('Lista de compras · Semana X · Primera compra') && todo.includes(`• ${a.nombre}: ${a.texto} ✓`) && todo.includes('• Jabón ✓'));
});

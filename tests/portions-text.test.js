import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, COMIDAS, semanaInicial } from '../public/js/core/menu.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { escalasEnvase } from '../public/js/core/envases.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { textoMenuPorciones, cantidadesJuntas, cantidadPorcion, enlaceWhatsApp } from '../public/js/core/portions-text.js';

const ETQ = 'Semana del 28 de dic. al 3 de ene.';

test('cantidadesJuntas: una sola si todos igual; en orden si comparten unidad; si no, cada una con la suya', () => {
  assert.equal(cantidadesJuntas(['200 g', '200 g']), '200 g c/u');
  assert.equal(cantidadesJuntas(['200 g']), '200 g');
  assert.equal(cantidadesJuntas(['3 uds.', '2 uds.', '1 ud.']), '3 / 2 / 1 uds.');
  assert.equal(cantidadesJuntas(['110 g', '—', '50 g']), '110 / — / 50 g');
  assert.equal(cantidadesJuntas(['1 med.', '1 peq.']), '1 med. / 1 peq.');
  assert.equal(cantidadesJuntas(['3 uds. (~155 g)', '2 uds. (~105 g)']), '3 / 2 uds. (~155 / 105 g)');
  assert.equal(cantidadesJuntas(['1 ud. (~100 g)', '1 ud. (~100 g)']), '1 ud. (~100 g) c/u');
});

test('texto del menú: 7 días con las 3 comidas y las cantidades de la tabla de porciones', () => {
  const dias = semanaInicial('economico');
  const H = HOGAR_POR_DEFECTO;
  const t = textoMenuPorciones({ dias, hogar: H, etiquetaSemana: ETQ });
  assert.match(t, /^\*Menú y porciones · Semana del 28 de dic\. al 3 de ene\.\*\nCantidades en este orden: /);
  assert.equal((t.match(/^\*[A-ZÁÉÍÓÚ]+\*$/gm) || []).length, 7);
  assert.equal((t.match(/^_Desayuno:_ /gm) || []).length, 7);
  assert.equal((t.match(/^Energía del día: /gm) || []).length, 7);
  // Las cantidades del lunes son las de porcionesComida (con el ajuste a latas del hogar).
  const esc = escalasEnvase(dias.lun, 'lun', H);
  const lunes = t.slice(t.indexOf('*LUNES*'), t.indexOf('*MARTES*'));
  for (const c of COMIDAS) {
    for (const x of porcionesComida(c, dias.lun, 'lun', H[0], esc[c] ?? null)) {
      const q = cantidadPorcion(x, 'cocido').split(' ')[0];
      assert.ok(new RegExp(`: (${q} |${q} /)`).test(lunes) || lunes.includes(`: ${cantidadPorcion(x, 'cocido')}`), `${c} ${x.food} ${q}`);
    }
  }
  assert.ok(t.length < 12000, `largo ${t.length}`);
  assert.ok(enlaceWhatsApp(t).startsWith('https://wa.me/?text=*Men%C3%BA'));
});

test('texto del menú: un día y una persona; cocido por defecto', () => {
  const dias = semanaInicial('variado');
  const p = [{ ...HOGAR_POR_DEFECTO[0], nombre: 'Ana' }];
  const uno = textoMenuPorciones({ dias, hogar: p, diasElegidos: ['mie'], etiquetaSemana: ETQ });
  assert.match(uno, /\nPersona: Ana \(/);
  assert.deepEqual(uno.match(/^\*[A-ZÁÉÍÓÚ]+\*$/gm), ['*MIÉRCOLES*']);
  assert.doesNotMatch(uno, / c\/u| \/ /);
  assert.match(uno, /peso cocido/);
  assert.match(textoMenuPorciones({ dias, hogar: p, diasElegidos: ['mie'], modo: 'crudo', etiquetaSemana: ETQ }), /peso crudo/);
  for (const d of DIAS) assert.ok(dias[d]);
});

test('lo que se cuenta por unidades lleva su peso aproximado (parte comestible)', async () => {
  const { pesoUnidades } = await import('../public/js/core/portions-text.js');
  const { FOOD } = await import('../public/js/data/foods.js');
  assert.equal(pesoUnidades(FOOD.huevo, { u: 3 }), '~155 g');
  assert.equal(pesoUnidades(FOOD.banano, { u: 0.5, tam: 'mediano' }), '~60 g');
  assert.equal(pesoUnidades(FOOD.guayaba, { g: 100 }), null);
  assert.equal(cantidadPorcion({ food: 'guayaba', g: 100, q: { u: 1 } }, 'cocido'), '1 ud. (~100 g)');
});

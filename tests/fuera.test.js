// Comidas fuera de casa: no se sirven ni se compran; la nota no cambia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarHogar, enCasa, comidasFuera, claveHogar } from '../public/js/core/household.js';
import { agregar } from '../public/js/core/shopping.js';
import { semanaInicial } from '../public/js/core/menu.js';
import { valorNotaDia } from '../public/js/core/score.js';
import { textoMenuPorciones } from '../public/js/core/portions-text.js';

const base = [{ genero: 'H', kcal: 1900, suplementos: false }, { genero: 'M', kcal: 1400, suplementos: false }];

test('validación: solo comidas y días conocidos, en el orden de la semana', () => {
  const [p] = validarHogar([{ ...base[0], fuera: { almuerzo: ['vie', 'lun', 'xx'], merienda: ['lun'] } }]);
  assert.deepEqual(p.fuera, { desayuno: [], almuerzo: ['lun', 'vie'], cena: [] });
  assert.equal(comidasFuera(p), 2);
  assert.ok(!enCasa(p, 'lun', 'almuerzo') && enCasa(p, 'mar', 'almuerzo'));
  assert.deepEqual(validarHogar([base[0]])[0].fuera, { desayuno: [], almuerzo: [], cena: [] });
});

test('lo que se come fuera no entra en la lista de compras; la nota no cambia', () => {
  const dias = semanaInicial('economico');
  const enCasaTodos = validarHogar(base);
  const conFuera = validarHogar([base[0], { ...base[1], fuera: { almuerzo: ['lun', 'mar', 'mie', 'jue', 'vie'], desayuno: [], cena: [] } }]);
  assert.notEqual(claveHogar(enCasaTodos), claveHogar(conFuera));
  const usoTotal = (h) => Object.values(agregar(dias, h)).reduce((s, a) => s + (a.uso || 0), 0);
  assert.ok(usoTotal(conFuera) < usoTotal(enCasaTodos));
  const soloUno = validarHogar([base[0]]);
  // Sin la segunda persona en ningún almuerzo de lunes a viernes, se compra menos que con ella siempre y más que sin ella.
  assert.ok(usoTotal(conFuera) > usoTotal(soloUno));
  assert.equal(valorNotaDia(dias.lun, 'lun', conFuera), valorNotaDia(dias.lun, 'lun', enCasaTodos));
});

test('el texto para WhatsApp nombra a quien come fuera y «Todos comen fuera»', () => {
  const dias = semanaInicial('variado');
  const h1 = validarHogar([base[0], { ...base[1], fuera: { almuerzo: ['lun'] } }]);
  const t = textoMenuPorciones({ dias, hogar: h1, diasElegidos: ['lun'], etiquetaSemana: 'x' });
  assert.match(t, /\*Almuerzo\*\n.*\n\*Persona 1:\*\n[\s\S]*?_Persona 2: come fuera\._/);
  const h2 = validarHogar([{ ...base[0], fuera: { cena: ['lun'] } }]);
  assert.match(textoMenuPorciones({ dias, hogar: h2, diasElegidos: ['lun'], etiquetaSemana: 'x' }), /\*Cena\*\n.*\nCome fuera\./);
  const h3 = validarHogar([{ ...base[0], fuera: { cena: ['lun'] } }, { ...base[1], fuera: { cena: ['lun'] } }]);
  assert.match(textoMenuPorciones({ dias, hogar: h3, diasElegidos: ['lun'], etiquetaSemana: 'x' }), /\*Cena\*\n.*\nTodos comen fuera\./);
});

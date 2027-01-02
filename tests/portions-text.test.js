import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, COMIDAS, semanaInicial } from '../public/js/core/menu.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { escalasEnvase } from '../public/js/core/envases.js';
import { HOGAR_POR_DEFECTO as HOGAR_APP } from '../public/js/core/household.js';
import { partesComida, fijosSemana } from '../public/js/core/menu-lectura.js';
// Hogar de ejemplo con creatina para los dos hombres (el de la app ya no la trae): prueba también la creatina.
const HOGAR_POR_DEFECTO = HOGAR_APP.map((p) => ({ ...p, suplementos: p.genero === 'H' }));
import { textoMenuPorciones, cantidadesJuntas, cantidadPorcion, cantidadTotal, enlaceWhatsApp } from '../public/js/core/portions-text.js';
import { FOOD } from '../public/js/data/foods.js';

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
  assert.match(t, /^\*MENÚ Y PORCIONES\*\nSemana del 28 de dic\. al 3 de ene\.\n\n💊 Creatina/);
  assert.doesNotMatch(t, /kcal|Energía del día/, 'sin calorías: no sirven a quien cocina');
  assert.equal((t.match(/^\*[A-ZÁÉÍÓÚ]+\*$/gm) || []).length, 7);
  assert.equal((t.match(/^🍳 \*Desayuno\*$/gm) || []).length, 7);
  assert.equal((t.match(/^\*Para preparar, todo junto \(4\):\*$/gm) || []).length, 21, 'total para cocinar en cada comida');
  assert.doesNotMatch(t, / \/ \d/, 'sin cantidades en fila «3 / 3 / 2»');
  assert.match(t, /^💊 Creatina: 3 g al día \(Personas 1 y 2\)$/m);
  // Las cantidades del lunes son las de porcionesComida (con el ajuste a latas del hogar).
  const esc = escalasEnvase(dias.lun, 'lun', H);
  const lunes = t.slice(t.indexOf('*LUNES*'), t.indexOf('*MARTES*'));
  for (const c of COMIDAS) {
    for (const x of porcionesComida(c, dias.lun, 'lun', H[0], esc[c] ?? null)) {
      if (FOOD[x.food].alCocinar) continue; // va como total del hogar (abajo)
      assert.ok(lunes.includes(`: ${cantidadPorcion(x, 'cocido')}`), `${c} ${x.food}`);
    }
  }
  // El aceite se usa al cocinar: una sola línea con el total del hogar, no una cantidad por persona.
  const aceiteAlm = H.flatMap((p) => porcionesComida('almuerzo', dias.lun, 'lun', p, esc.almuerzo ?? null).filter((x) => x.food === 'aceite'));
  if (aceiteAlm.length) {
    const alm = lunes.slice(lunes.indexOf('*Almuerzo*'), lunes.indexOf('*Cena*'));
    const bloque = alm.slice(alm.indexOf('*Para preparar, todo junto'));
    assert.ok(bloque.includes(`• Aceite de girasol: ${cantidadTotal(FOOD.aceite, aceiteAlm, 'crudo')}`), 'aceite bajo «Para cocinar»');
    assert.equal((alm.match(/Aceite/g) || []).length, 1, 'el aceite no va en los grupos de personas');
  }
  assert.ok(t.length < 15000, `largo ${t.length}`); // con el total para cocinar; WhatsApp admite mucho más
  assert.ok(enlaceWhatsApp(t).startsWith('https://wa.me/?text=*MEN%C3%9A'));
});

test('texto del menú: un día y una persona; cocido por defecto', () => {
  const dias = semanaInicial('variado');
  const p = [{ ...HOGAR_POR_DEFECTO[0], nombre: 'Ana' }];
  const uno = textoMenuPorciones({ dias, hogar: p, diasElegidos: ['mie'], etiquetaSemana: ETQ });
  assert.doesNotMatch(uno, /Para preparar, todo junto/, 'una sola persona: su plato es lo que se cocina');
  assert.doesNotMatch(uno, /Igual para todos/);
  assert.deepEqual(uno.match(/^\*[A-ZÁÉÍÓÚ]+\*$/gm), ['*MIÉRCOLES*']);
  assert.doesNotMatch(uno, / c\/u| \/ \d/);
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

test('agrupa por personas: lo común una vez, cada grupo con su nombre; quien come fuera se nombra', () => {
  const dias = semanaInicial('variado');
  const H = HOGAR_POR_DEFECTO.map((p, i) => ({ ...p, nombre: ['Julián', 'Andrés', 'Ana', 'Sofía'][i], suplementos: false }));
  H[2] = { ...H[2], fuera: { desayuno: [], almuerzo: ['lun'], cena: [] } };
  const t = textoMenuPorciones({ dias, hogar: H, diasElegidos: ['lun'], etiquetaSemana: ETQ });
  assert.doesNotMatch(t, /Creatina/);
  const alm = t.slice(t.indexOf('*Almuerzo*'), t.indexOf('*Cena*'));
  assert.match(alm, /\*Julián y Andrés:\*/);
  assert.match(alm, /\*Sofía:\*/);
  assert.match(alm, /_Ana: come fuera\._/);
  const des = t.slice(t.indexOf('*Desayuno*'), t.indexOf('*Almuerzo*'));
  assert.match(des, /\*Igual para todos:\*/);
  assert.match(des, /\*Ana y Sofía:\*/);
  // Ningún alimento común se repite en los grupos.
  const servir = des.split('*Para preparar')[0];
  const comunes = servir.split('*Igual para todos:*')[1].split('\n*')[0].match(/^• [^:]+/gm);
  for (const c of comunes) assert.equal(servir.split(`${c}:`).length - 1, 1, c);
});

test('WhatsApp: cada día trae «Para mañana» cuando hay que remojar o descongelar', async () => {
  const { vispera } = await import('../public/js/core/preparacion.js');
  const { DIAS } = await import('../public/js/core/menu.js');
  const H = HOGAR_POR_DEFECTO;
  const dias = semanaInicial('variado');
  const t = textoMenuPorciones({ dias, hogar: H, etiquetaSemana: 'x' });
  const conPrep = DIAS.slice(1).filter((d) => { const v = vispera(dias[d], d, H); return v.remojar.length || v.descongelar.length; });
  assert.equal((t.match(/🌙 \*Para mañana/g) ?? []).length, conPrep.length);
});

test('la semana solo con los platos: una línea por comida y corta', async () => {
  const { textoMenuPlatos } = await import('../public/js/core/portions-text.js');
  const t = textoMenuPlatos({ dias: semanaInicial('variado'), hogar: HOGAR_APP, etiquetaSemana: 'Semana del 4 al 10 de ene.' });
  assert.match(t, /^\*MENÚ DE LA SEMANA\*\nSemana del 4 al 10 de ene\./);
  assert.equal((t.match(/^🍳 /gm) || []).length, 7);
  assert.ok(t.split('\n').length < 60);
  assert.doesNotMatch(t, /\d+ (g|tazas?|cdas?\.)\b/, 'sin cantidades');
  // Como la tarjeta: el principal primero y en negrita, con nombres cortos.
  assert.match(t, /^🍳 Desayuno: \*[^*]+\* · /m);
  assert.doesNotMatch(t, /semidescremada|en polvo ·/);
  // Lo que se repite los 7 días va una vez, arriba, y no en cada día.
  const fijos = fijosSemana(semanaInicial('variado'));
  if (fijos.cena.size) {
    assert.match(t, /\*Toda la semana\*\n• En la cena: /);
    const nombre = partesComida('cena', semanaInicial('variado').lun).find((p) => fijos.cena.has(p.ranura)).nombre;
    assert.equal(t.split('\n').filter((l) => l.startsWith('🌙') && l.includes(nombre)).length, 0, `${nombre} repetido en los días`);
  }
});

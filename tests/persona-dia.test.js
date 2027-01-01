import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, COMIDAS, MODOS, semanaInicial, itemsDe } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO, validarHogar } from '../public/js/core/household.js';
import { diaDePersona, cambiosComida } from '../public/js/core/persona-dia.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { diaValido, faltaOmega3 } from '../public/js/core/compat.js';
import { alimentosDe } from '../public/js/data/exclusiones.js';
import { agregar } from '../public/js/core/shopping.js';
import { textoMenuPorciones } from '../public/js/core/portions-text.js';
import { datosExportacion } from '../public/js/core/config-share.js';

const conExcluye = (lista, i = 2) => validarHogar(HOGAR_POR_DEFECTO.map((p, j) => (j === i ? { ...p, nombre: 'Ana', excluye: lista } : p)));

test('a quien no come algo solo se le cambia lo suyo; el resto del hogar come el menú', () => {
  const sem = semanaInicial('variado');
  const H = conExcluye(['vegetariano']);
  const pro = alimentosDe(['vegetariano']);
  for (const d of DIAS) {
    for (const c of COMIDAS) {
      assert.ok(!porcionesComida(c, sem[d], d, H[2]).some((x) => pro.has(x.food)), `${d} ${c}: Ana no come carne ni pescado`);
      assert.deepEqual(porcionesComida(c, sem[d], d, H[0]), porcionesComida(c, sem[d], d, HOGAR_POR_DEFECTO[0]), 'los demás, igual');
    }
  }
  const { cambios } = diaDePersona(sem.lun, 'lun', H[2]);
  assert.ok(cambios.length > 0 && cambios.every((x) => x.de && x.a && x.de !== x.a));
  assert.equal(diaDePersona(sem.lun, 'lun', H[0]).cambios.length, 0);
});

test('con las sustituciones, los días siguen cumpliendo las reglas (una exclusión, tres menús)', () => {
  for (const modo of MODOS) {
    const sem = semanaInicial(modo);
    for (const e of ['vegetariano', 'pescado', 'lacteos', 'huevo']) {
      const H = conExcluye([e]);
      const malos = DIAS.filter((d) => !diaValido(sem[d], d, H));
      assert.deepEqual(malos, [], `${modo}, ${e}`);
    }
  }
});

test('el omega-3 de la semana no se le exige a quien no come pescado', () => {
  const sem = semanaInicial('variado');
  assert.equal(faltaOmega3(sem, conExcluye(['pescado'])), false);
});

test('lista de compras, WhatsApp y exportación llevan lo de la persona', () => {
  const sem = semanaInicial('economico');
  const H = conExcluye(['vegetariano']);
  const lista = agregar(sem, H);
  const base = agregar(sem, HOGAR_POR_DEFECTO);
  const vegetal = (l) => ['lentejas', 'frijoles', 'garbanzos', 'soya'].reduce((s, k) => s + (l[k]?.uso ?? 0), 0);
  assert.ok(vegetal(lista) > vegetal(base), 'más legumbres o soya');
  const t = textoMenuPorciones({ dias: sem, hogar: H, etiquetaSemana: 'x' });
  assert.match(t, /🚫 \*Lo que no comen\*\n• Ana: vegetariano/);
  assert.doesNotMatch(t, /kcal/, 'sin calorías: no sirven a quien cocina');
  assert.match(t, /↪ _Ana: .+ en vez de .+_/);
  const nombres = H.map((p, i) => p.nombre || `Persona ${i + 1}`);
  const cs = DIAS.flatMap((d) => COMIDAS.flatMap((c) => cambiosComida(sem[d], d, H, c, nombres)));
  assert.ok(cs.length && cs.every((x) => x.nombres.join() === 'Ana'));
  const exp = datosExportacion({ config: { personas: H, menuInicial: 'economico', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 }, exclusiones: [] }, prefs: {}, semana: { weekId: 'x', dias: sem, fijadas: {}, descartadas: {} } });
  assert.deepEqual(exp.config.personas[2].excluye, ['vegetariano']);
  assert.deepEqual(validarHogar([{ genero: 'M', kcal: 1500, excluye: ['x', 'huevo'] }])[0].excluye, ['huevo']);
});

test('«Optimizar día» prefiere días que necesitan menos cambios por persona, sin bajar la nota', async () => {
  const { optimizarDia } = await import('../public/js/core/recommend.js');
  const { cambiosHogar } = await import('../public/js/core/persona-dia.js');
  const { valorNotaDia } = await import('../public/js/core/score.js');
  // Sin pescado: el plato de pescado obliga a cambiarle la proteína a Ana; «Optimizar» prefiere otro.
  // (Con vegetariano ya no hay qué ganar: la soya texturizada reemplaza la carne en un solo cambio.)
  const sem = semanaInicial('economico');
  const H = conExcluye(['pescado']);
  let antes = 0; let despues = 0;
  for (const d of DIAS) {
    const r = optimizarDia(sem[d], d, H, [], sem);
    antes += cambiosHogar(sem[d], d, H); despues += cambiosHogar(r.day, d, H);
    assert.ok(valorNotaDia(r.day, d, H) >= valorNotaDia(sem[d], d, H) - 1, `${d}: la nota no baja más de un punto`);
  }
  assert.ok(despues < antes, `${antes} → ${despues}`);
});

// Alimentos que el hogar no come: opciones ocultas, menú inicial reparado, omega-3 sin pescado.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setExclusiones, ALIMENTOS_EXCLUIDOS } from '../public/js/data/exclusiones.js';
import { setHogarExclusiones } from '../public/js/core/exclusiones.js';
import { semanaInicial, DIAS, COMIDAS, ranurasDe, cambiosRanura, itemsDe, defaultDay } from '../public/js/core/menu.js';
import { diaValido, faltaOmega3 } from '../public/js/core/compat.js';
import { validarHogar } from '../public/js/core/household.js';
import { setExclusiones as setExclusionesEstado } from '../public/js/core/state.js';
import { semanaNueva } from '../public/js/core/storage.js';

const estado = () => ({ config: { version: 1, personas: hogar, menuInicial: 'variado', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 }, exclusiones: [] }, semana: semanaNueva('2026-W53', 'variado'), prefs: {} });
import { datosExportacion, textoExportacion, leerTexto } from '../public/js/core/config-share.js';

const hogar = validarHogar([{ genero: 'H', kcal: 2200, suplementos: false }, { genero: 'M', kcal: 1600, suplementos: false }]);
after(() => setExclusiones([]));

const ranura = (comida, id) => ranurasDe(comida, defaultDay('lun')).find((r) => r.id === id);

test('sin exclusiones, las alternativas no se ofrecen', async () => {
  setExclusiones([]);
  assert.ok(!cambiosRanura(ranura('cena', 'base'), 'leche').includes('agua_proteina'));
  assert.ok(!cambiosRanura(ranura('desayuno', 'proteina'), 'huevos').includes('frijoles'));
  assert.ok(cambiosRanura(ranura('almuerzo', 'proteina'), 'pechuga').includes('salmon'));
});

test('con exclusiones, lo excluido no se ofrece y aparecen sus alternativas', async () => {
  setExclusiones(['lacteos', 'vegetariano']);
  assert.deepEqual(cambiosRanura(ranura('cena', 'base'), 'leche'), ['agua_proteina', 'bebida_almendras_base']);
  const prot = cambiosRanura(ranura('almuerzo', 'proteina'), 'huevo');
  assert.ok(!prot.some((x) => ['pechuga', 'salmon', 'res'].includes(x)));
  assert.ok(prot.includes('lentejas_proteina'));
  assert.ok(!cambiosRanura(ranura('cena', 'complemento'), 'bebida_almendras').includes('bebida_proteica'));
  setExclusiones([]);
});

test('el menú inicial se repara: nada excluido y cada día cumple', async () => {
  setHogarExclusiones(hogar);
  for (const ex of [['pescado'], ['lacteos'], ['huevo'], ['vegetariano'], ['lacteos', 'huevo'], ['frutos_secos'], ['suplementos'], ['suplementos', 'frutos_secos'], ['suplementos', 'vegetariano']]) {
    setExclusiones(ex);
    const prohibidos = new Set(ex.flatMap((e) => ALIMENTOS_EXCLUIDOS[e]));
    const s = semanaInicial('variado');
    for (const d of DIAS) {
      for (const c of COMIDAS) for (const x of itemsDe(c, s[d])) assert.ok(!prohibidos.has(x.food), `${ex} ${d} ${c}: ${x.food}`);
      assert.ok(diaValido(s[d], d, hogar), `${ex} ${d}`);
    }
    // Sin pescado no se exige la regla semanal de omega-3; con pescado permitido, se conserva.
    assert.equal(faltaOmega3(s, hogar), false, `${ex}: omega-3`);
  }
  setExclusiones([]);
  setHogarExclusiones(null);
});

test('activar una exclusión repara la semana y quita el pin de lo cambiado', async () => {
  setExclusiones([]);
  let st = estado();
  const diaPez = DIAS.find((d) => ALIMENTOS_EXCLUIDOS.pescado.includes(st.semana.dias[d].almuerzo.ranuras.proteina));
  st = { ...st, semana: { ...st.semana, fijadas: { ...st.semana.fijadas, [diaPez]: ['almuerzo.proteina', 'cena.cereal'] } } };
  const r = setExclusionesEstado(st, ['pescado']);
  assert.deepEqual(r.config.exclusiones, ['pescado']);
  assert.ok(!ALIMENTOS_EXCLUIDOS.pescado.includes(r.semana.dias[diaPez].almuerzo.ranuras.proteina));
  assert.ok(!r.semana.fijadas[diaPez].includes('almuerzo.proteina'));
  assert.ok(r.semana.fijadas[diaPez].includes('cena.cereal'));
  setExclusiones([]);
});

test('las exclusiones viajan en la exportación', async () => {
  setExclusiones([]);
  let st = estado();
  st = { ...st, config: { ...st.config, exclusiones: ['huevo', 'pescado'] } };
  assert.deepEqual(datosExportacion(st).config.exclusiones, ['huevo', 'pescado']);
  const t = (await textoExportacion(st, 'Semana del 28 de dic. al 3 de ene.')).texto;
  const l = await leerTexto(t, st.semana.weekId);
  assert.ok(l.ok);
  assert.deepEqual(l.config.exclusiones, ['pescado', 'huevo']);
  assert.match(l.resumenes.ajustes, /sin pescado, sin huevo/);
});

test('menores de 18 años: sin polvos de proteína ni creatina; su cena lleva yogur y cumple las reglas', async () => {
  const { diaDePersona } = await import('../public/js/core/persona-dia.js');
  const { porcionesComida } = await import('../public/js/core/portions.js');
  setExclusiones([]);
  const h = validarHogar([{ genero: 'H', kcal: 2200, suplementos: true }, { genero: 'M', kcal: 1450, anios: 6, suplementos: true }]);
  assert.equal(h[0].suplementos, true);
  assert.deepEqual(h[0].excluye, []);
  assert.deepEqual(h[1].excluye, ['suplementos']);
  assert.equal(h[1].suplementos, false);
  const s = semanaInicial('variado');
  for (const d of DIAS) {
    const cena = porcionesComida('cena', s[d], d, h[1]).map((x) => x.food);
    assert.ok(!cena.some((f) => ALIMENTOS_EXCLUIDOS.suplementos.includes(f)), `${d}: ${cena}`);
    assert.ok(cena.includes('yogur_griego'), `${d}: ${cena}`);
    assert.ok(diaDePersona(s[d], d, h[1]).cambios.length > 0);
    assert.ok(diaValido(s[d], d, h), d);
  }
  // Los adultos siguen con su menú (y sus polvos).
  assert.ok(porcionesComida('cena', s.lun, 'lun', h[0]).some((x) => x.food === 'proteina_vegetal'));
});

test('sin suplementos para el hogar apaga la creatina de todos', () => {
  const st = estado();
  st.config.personas = validarHogar([{ genero: 'H', kcal: 2200, suplementos: true }, { genero: 'M', kcal: 1600, suplementos: false }]);
  const r = setExclusionesEstado(st, ['suplementos']);
  assert.ok(r.config.personas.every((p) => !p.suplementos));
  setExclusiones([]);
});

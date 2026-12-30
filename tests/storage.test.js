// T8 Almacenamiento (§9).
import { test } from 'node:test';
import { diaInicial } from '../public/js/core/menu.js';
import assert from 'node:assert/strict';
import {
  cargarConfig, cargarPrefs, cargarSemana, validarSemana, escribirJSON, migrar, semanaNueva, K_CONFIG, K_SEMANA, K_PREFS,
} from '../public/js/core/storage.js';
import { parsearKcal, validarHogar } from '../public/js/core/household.js';

class Mem {
  constructor(o = {}) { this.d = { ...o }; }
  getItem(k) { return k in this.d ? this.d[k] : null; }
  setItem(k, v) { this.d[k] = String(v); }
  removeItem(k) { delete this.d[k]; }
}
const W = '2026-12-07';

test('JSON corrupto, versión futura y migración de una v0', () => {
  assert.equal(cargarConfig(new Mem({ [K_CONFIG]: '{malo' })).existia, false);
  assert.equal(cargarConfig(new Mem({ [K_CONFIG]: JSON.stringify({ version: 99, personas: [] }) })).existia, false);
  const v0 = cargarConfig(new Mem({ [K_CONFIG]: JSON.stringify({ personas: [{ id: 'a', genero: 'H', kcal: 2000, suplementos: true, nombre: 'Ana' }] }) }));
  assert.equal(v0.existia, true);
  assert.equal(v0.config.personas[0].kcal, 2000);
  assert.equal(migrar({ version: 1 }).version, 1);
  assert.equal(cargarSemana(new Mem({ [K_SEMANA]: 'x' }), W).weekId, W);
});

test('validación campo por campo de personas, con «revisar»', () => {
  const ps = validarHogar([
    { id: 'a', genero: 'X', kcal: 'mucho', suplementos: 'si', nombre: 5 },
    { id: 'a', genero: 'H', kcal: 5000, suplementos: true, nombre: 'Luis' },
    { id: 'c', genero: 'M', kcal: 1300, suplementos: false, nombre: 'Eva' },
  ]);
  assert.equal(ps[0].genero, 'M');
  assert.equal(ps[0].kcal, 1230, 'kcal por defecto según el género corregido');
  assert.equal(ps[0].suplementos, false);
  assert.equal(ps[0].nombre, '');
  assert.equal(ps[0].revisar, true);
  assert.notEqual(ps[1].id, 'a', 'id duplicado regenerado');
  assert.equal(ps[1].kcal, 3000);
  assert.equal(ps[1].revisar, true);
  assert.equal(ps[2].revisar, false);
  assert.equal(validarHogar([]).length, 4);
  assert.equal(validarHogar(Array.from({ length: 20 }, () => ({ genero: 'H', kcal: 1900, suplementos: true }))).length, 12);
});

test('entrada de kcal con separadores', () => {
  assert.equal(parsearKcal('1.900'), 1900);
  assert.equal(parsearKcal('1,900'), 1900);
  assert.equal(parsearKcal('1 900'), 1900);
  assert.equal(parsearKcal(''), null);
  assert.equal(parsearKcal('abc'), null);
});

test('semana: ids desconocidos, pines, descartadas, compras y cambiados inválidos', () => {
  const s = semanaNueva(W, 'economico');
  s.dias.lun.desayuno.fruta = 'durian';
  s.dias.mar.almuerzo = { plato: 'no_existe', ranuras: {} };
  s.dias.mie.almuerzo.ranuras.proteina = 'res';
  s.dias.lun.desayuno.pan = 'arepa_maiz';
  s.fijadas.lun = ['desayuno.fruta', 'desayuno.pan', 'cena.inventada', 5];
  s.fijadas.mie = ['almuerzo.proteina', 'almuerzo.tortillas'];
  s.fijadas.mar = ['almuerzo.proteina'];
  s.descartadas = ['lun|cena.fruta|fresa', 'mal', 'lun|almuerzo.arroz_papa_pechuga.proteina|res', 'mar|almuerzo.plato|papa_res', 'lun|cena.fruta|durian'];
  s.compras = { huevos: 70, banano: { mediano: 3 }, espinaca: -1, nada: 2, tomate: 'x', aceite: 'tengo' };
  s.cambiados = ['calabacin', 'huevos', 'nada'];
  const v = validarSemana(JSON.parse(JSON.stringify(s)), W, 'economico');
  assert.equal(v.dias.lun.desayuno.fruta, diaInicial('lun', 'economico').desayuno.fruta);
  assert.equal(v.dias.mar.almuerzo.plato, diaInicial('mar', 'economico').almuerzo.plato);
  assert.equal(v.dias.mie.almuerzo.ranuras.proteina, 'res');
  assert.deepEqual(v.fijadas.lun, ['desayuno.pan'], 'pin de opción desconocida y claves inexistentes fuera');
  assert.deepEqual(v.fijadas.mie, ['almuerzo.proteina']);
  assert.deepEqual(v.fijadas.mar, [], 'plato desconocido: sin pines de sus ranuras');
  assert.deepEqual(v.descartadas, ['lun|cena.fruta|fresa', 'lun|almuerzo.arroz_papa_pechuga.proteina|res', 'mar|almuerzo.plato|papa_res']);
  assert.deepEqual(v.compras, { huevos: 70, banano: { mediano: 3 }, aceite: 'tengo' }, '«Ya lo tengo» se conserva; otros textos no');
  assert.deepEqual(v.cambiados, ['calabacin']);
  // Otra semana: se descarta todo
  assert.deepEqual(validarSemana(s, '2026-12-14').compras, {});
});

test('preferencias inválidas pasan a false', () => {
  const p = cargarPrefs(new Mem({ [K_PREFS]: JSON.stringify({ version: 1, bienvenidaVista: 'si', modoSuper: true }) }));
  assert.deepEqual([p.bienvenidaVista, p.ocultarComprados, p.modoSuper], [false, false, true]);
  assert.equal(cargarPrefs(new Mem({ [K_PREFS]: JSON.stringify({ version: 7, modoSuper: true }) })).modoSuper, false);
  assert.equal(cargarPrefs(new Mem({ [K_PREFS]: '{' })).modoSuper, false);
});

test('setItem que lanza y getItem que lanza', () => {
  const malo = { getItem() { throw new Error('x'); }, setItem() { const e = new Error('q'); e.name = 'QuotaExceededError'; throw e; } };
  assert.equal(escribirJSON(malo, K_CONFIG, {}), false);
  assert.equal(cargarConfig(malo).existia, false);
  assert.equal(cargarSemana(malo, W).weekId, W);
});

test('alias: «arepa» guardada se conserva como «arepa_maiz»', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const dias = semanaInicial('economico');
  dias.lun = { ...dias.lun, desayuno: { ...dias.lun.desayuno, pan: 'arepa' } };
  const raw = { weekId: 'W', menuInicial: 'economico', dias, fijadas: {}, descartadas: {}, compras: {}, cambiados: {} };
  const r = validarSemana(raw, 'W', 'economico');
  const sem = r.semana ?? r;
  assert.equal(sem.dias.lun.desayuno.pan, 'arepa_maiz');
});

test('semana nueva: hereda los elementos fijados; restablecer no', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const S = await import('../public/js/core/state.js');
  const { hogarPorDefecto } = await import('../public/js/core/household.js');
  const W1 = '2026-12-07'; const W2 = '2026-12-14';
  let st = { config: { version: 1, personas: hogarPorDefecto(), menuInicial: 'variado' }, semana: semanaNueva(W1, 'variado'), prefs: {} };
  st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'papaya' });
  st = S.elegir(st, 'mar', { comida: 'almuerzo', ranura: 'plato', opcion: 'lentejas_huevo' });
  st = S.elegir(st, 'mar', { comida: 'almuerzo', ranura: 'proteina', opcion: 'cerdo' });
  st = S.aplicarAutomatico(st, 'mie', { comida: 'cena', ranura: 'fruta', opcion: 'mango' }); // sin fijar
  const store = new Mem({ [K_SEMANA]: JSON.stringify(st.semana) });
  const nueva = cargarSemana(store, W2, 'variado');
  assert.equal(nueva.weekId, W2);
  assert.equal(nueva.dias.lun.desayuno.fruta, 'papaya');
  assert.deepEqual(nueva.fijadas.lun, ['desayuno.fruta']);
  assert.equal(nueva.dias.mar.almuerzo.plato, 'lentejas_huevo');
  assert.equal(nueva.dias.mar.almuerzo.ranuras.proteina, 'cerdo');
  assert.deepEqual([...nueva.fijadas.mar].sort(), ['almuerzo.plato', 'almuerzo.proteina']);
  const ini = semanaInicial('variado');
  assert.deepEqual(nueva.dias.mie, ini.mie, 'lo no fijado vuelve al menú inicial');
  assert.deepEqual(nueva.compras, {});
  // Restablecer semana empieza sin fijados
  const rest = S.restablecerSemana({ ...st, semana: nueva });
  assert.deepEqual(rest.semana.dias, ini);
  assert.ok(Object.values(rest.semana.fijadas).every((p) => p.length === 0));
  // Misma semana: no se toca nada
  assert.deepEqual(cargarSemana(store, W1, 'variado').dias, validarSemana(st.semana, W1, 'variado').dias);
});

test('proteína de chocolate o vainilla guardada pasa a «Proteína vegetal» (opción y casilla de compra)', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  const dias = semanaInicial('variado');
  dias.lun = { ...dias.lun, cena: { ...dias.lun.cena, proteina: 'proteina_vainilla' } };
  const raw = { weekId: 'W', menuInicial: 'variado', dias, fijadas: {}, descartadas: [], compras: { proteina_chocolate: 2 }, cambiados: [] };
  const s = validarSemana(raw, 'W', 'variado');
  assert.equal(s.dias.lun.cena.proteina, 'proteina_vegetal');
  assert.equal(s.compras.proteina_vegetal, 2);
});

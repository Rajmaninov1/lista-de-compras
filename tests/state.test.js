// T11 Reductores y deshacer, T17 Fijado, partes de deshacer de T15/T16 (§7, §9, S9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../public/js/core/state.js';
import { semanaNueva } from '../public/js/core/storage.js';
import { hogarPorDefecto } from '../public/js/core/household.js';
import { diaValido, solucionesDia, estadoOpcion, CAMBIO, toca } from '../public/js/core/compat.js';
import { panelSemana, optimizarDia } from '../public/js/core/recommend.js';
import { defaultDay, aplicarCambio, DIAS } from '../public/js/core/menu.js';

const W = '2026-12-07';
// Estas pruebas parten del menú del PDF («Plan original»); las del menú variado están en variety.test.js.
const nuevo = () => ({ config: { version: 1, personas: hogarPorDefecto(), menuInicial: 'original' }, semana: semanaNueva(W, 'original'), prefs: {} });
const H = (st) => st.config.personas;

test('elegir ✅ y 🟡, aplicar una solución, restaurar', () => {
  let st = nuevo();
  st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' });
  assert.equal(st.semana.dias.lun.desayuno.fruta, 'naranja');
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  const e = estadoOpcion(st.semana.dias.lun, 'lun', H(st), 'cena', 'proteina', 'yogur_griego_extra', { conSoluciones: true });
  assert.equal(e.estado, CAMBIO);
  st = S.elegir(st, 'lun', { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  assert.ok(!diaValido(st.semana.dias.lun, 'lun', H(st)), 'pendiente derivado');
  st = S.elegir(st, 'lun', e.soluciones[0]);
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  st = S.restaurarDia(st, 'lun');
  assert.deepEqual(st.semana.dias.lun, defaultDay('lun'));
  assert.deepEqual(st.semana.fijadas.lun, []);
});

test('copiar a días con destino válido e inválido', () => {
  let st = nuevo();
  st = S.elegir(st, 'lun', { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  st = S.elegir(st, 'lun', { comida: 'almuerzo', ranura: 'plato', opcion: 'lentejas_huevo' });
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  st = S.copiarA(st, 'lun', ['mar', 'mie']);
  assert.deepEqual(st.semana.dias.mar, st.semana.dias.lun);
  assert.deepEqual(st.semana.fijadas.mar, st.semana.fijadas.lun, 'copia también los pines');
  // Copiar un día pendiente deja pendiente el destino.
  let st2 = S.elegir(nuevo(), 'lun', { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  st2 = S.copiarA(st2, 'lun', ['jue']);
  assert.ok(!diaValido(st2.semana.dias.jue, 'jue', H(st2)));
});

test('cambiar el hogar invalida días y también puede volverlos válidos', () => {
  let st = S.elegir(nuevo(), 'mar', { comida: 'desayuno', ranura: 'hoja', opcion: 'acelga' });
  const pend = (x) => DIAS.filter((d) => !diaValido(x.semana.dias[d], d, H(x)));
  const antes = pend(st);
  const m = st.config.personas.find((p) => p.genero === 'M');
  // Una sola persona hombre: el martes con acelga vuelve a ser válido.
  let st2 = st;
  for (const p of st.config.personas) if (p.genero === 'M') st2 = S.quitarPersona(st2, p.id);
  assert.ok(antes.includes('mar'));
  assert.ok(!pend(st2).includes('mar'), 'la etiqueta desaparece sola');
  assert.ok(m);
});

test('pila de deshacer: Ajustes, restablecer semana, alcance del editor, optimización completa', () => {
  const h = new S.Historial();
  let st = nuevo();
  const id = st.config.personas[0].id;
  h.push(st, 'Quitar persona'); st = S.quitarPersona(st, id);
  assert.equal(st.config.personas.length, 3);
  let r = h.deshacer(st); st = r.state;
  assert.equal(st.config.personas.length, 4);
  assert.equal(r.etiqueta, 'Quitar persona');
  // Restablecer semana se puede deshacer y conserva el weekId
  st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'mora' });
  h.push(st, 'Restablecer semana'); st = S.restablecerSemana(st);
  assert.equal(st.semana.weekId, W);
  assert.equal(st.semana.dias.lun.desayuno.fruta, 'guayaba');
  st = h.deshacer(st).state;
  assert.equal(st.semana.dias.lun.desayuno.fruta, 'mora');
  // Alcance del editor: solo lo hecho desde que se abrió
  h.push(st, 'Marcar Huevos'); st = S.marcar(st, 'huevos', 70);
  const marca = h.marca();
  assert.equal(h.puedeDeshacer(marca), false);
  assert.equal(h.deshacer(st, marca), null);
  h.push(st, 'Lunes · Fruta → Naranja'); st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' });
  assert.equal(h.puedeDeshacer(marca), true);
  st = h.deshacer(st, marca).state;
  assert.equal(st.semana.compras.huevos, 70, 'la acción previa a abrir el editor sigue');
  // Optimización: deshacer todo de una vez
  const antes = st.semana.dias.mie;
  const res = optimizarDia(antes, 'mie', H(st), st.semana.fijadas.mie);
  const id0 = h.push(st, 'Optimizar miércoles');
  st = S.aplicarOptimizacion(st, 'mie', res.cambios);
  assert.deepEqual(st.semana.dias.mie, res.day);
  st = h.deshacerHasta(st, id0).state;
  assert.deepEqual(st.semana.dias.mie, antes);
  h.vaciar();
  assert.equal(h.puedeDeshacer(), false);
});

test('T15: «Aplicar» y «Ahora no» seguidos de deshacer devuelven el estado idéntico', () => {
  const h = new S.Historial();
  let st = nuevo();
  for (const d of DIAS) st = S.elegir(st, d, { comida: 'desayuno', ranura: 'fruta', opcion: 'mora' });
  for (const d of DIAS) st = S.alternarPin(st, d, 'desayuno', 'fruta');
  const panel = panelSemana(st.semana.dias, H(st), st.semana.fijadas, st.semana.descartadas).tarjetas;
  assert.ok(panel.length);
  const x = panel[0];
  const foto = JSON.stringify(st);
  h.push(st, 'Aplicar'); st = S.aplicarAutomatico(st, x.dia, x.cambio);
  st = h.deshacer(st).state;
  assert.equal(JSON.stringify(st), foto);
  h.push(st, 'Descartar'); st = S.descartar(st, x.clave);
  const p2 = panelSemana(st.semana.dias, H(st), st.semana.fijadas, st.semana.descartadas).tarjetas;
  assert.ok(!p2.some((y) => y.clave === x.clave));
  st = h.deshacer(st).state;
  assert.equal(JSON.stringify(st), foto);
  assert.ok(panelSemana(st.semana.dias, H(st), st.semana.fijadas, st.semana.descartadas).tarjetas.some((y) => y.clave === x.clave));
});

test('T17: fijado', () => {
  let st = nuevo();
  st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'pan', opcion: 'arepa' });
  assert.ok(S.estaFijada(st, 'lun', 'desayuno', 'pan'), 'elegir fija');
  st = S.aplicarAutomatico(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' });
  assert.ok(!S.estaFijada(st, 'lun', 'desayuno', 'fruta'), 'el panel no fija');
  st = S.elegir(st, 'lun', { comida: 'almuerzo', ranura: 'proteina', opcion: 'res' });
  assert.ok(S.estaFijada(st, 'lun', 'almuerzo', 'proteina'));
  // Un cambio de plato por solución quita pines de las ranuras del plato anterior y fija el plato
  st = S.elegir(st, 'lun', { comida: 'almuerzo', ranura: 'plato', opcion: 'quinua_tilapia' });
  assert.ok(!S.estaFijada(st, 'lun', 'almuerzo', 'proteina'));
  assert.ok(S.estaFijada(st, 'lun', 'almuerzo', 'plato'));
  // Optimización no fija
  const r = optimizarDia(st.semana.dias.mar, 'mar', H(st), []);
  st = S.aplicarOptimizacion(st, 'mar', r.cambios);
  assert.deepEqual(st.semana.fijadas.mar, []);
  // Alternar pin a mano
  st = S.alternarPin(st, 'mar', 'cena', 'fruta');
  assert.ok(S.estaFijada(st, 'mar', 'cena', 'fruta'));
  st = S.alternarPin(st, 'mar', 'cena', 'fruta');
  assert.ok(!S.estaFijada(st, 'mar', 'cena', 'fruta'));
  // Restaurar quita pines; reinicio semanal los borra
  st = S.restaurarDia(st, 'lun');
  assert.deepEqual(st.semana.fijadas.lun, []);
  st = S.elegir(st, 'jue', { comida: 'cena', ranura: 'fruta', opcion: 'mango' });
  assert.deepEqual(semanaNueva('2026-12-14').fijadas.jue, []);
  // Soluciones que tocan una ranura fijada se reconocen
  const day = aplicarCambio(defaultDay('lun'), { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  const sols = solucionesDia(day, 'lun', H(st));
  assert.ok(sols.some((c) => toca(c, ['cena.proteina'])));
  assert.ok(toca({ comida: 'almuerzo', ranura: 'plato', opcion: 'x' }, ['almuerzo.proteina']));
});

test('migrarRotacion: la semana en curso pasa a la rotación vigente sin tocar cambios ni pines', async () => {
  const { diaConRotacion, ROTACION_ID, DIAS: D } = await import('../public/js/core/menu.js');
  const { ROTACIONES_ANTERIORES } = await import('../public/js/data/rotation-history.js');
  const { diaInicial } = await import('../public/js/core/menu.js');
  const vieja = ROTACIONES_ANTERIORES.at(-1);
  let st = nuevo();
  st = { ...st, semana: { ...st.semana, menuInicial: 'variado', rotacion: null,
    dias: Object.fromEntries(D.map((d) => [d, diaConRotacion(d, vieja)])) } };
  // lunes: el usuario cambió la fruta; martes: fijó la verdura
  st.semana.dias.lun = { ...st.semana.dias.lun, desayuno: { ...st.semana.dias.lun.desayuno, fruta: 'papaya' } };
  st.semana.fijadas = { ...st.semana.fijadas, mar: ['desayuno.verdura'] };
  const { state: s2, cambiados } = S.migrarRotacion(st);
  assert.equal(s2.semana.rotacion, ROTACION_ID);
  assert.ok(cambiados > 0);
  assert.equal(s2.semana.dias.lun.desayuno.fruta, 'papaya', 'conserva el cambio del usuario');
  assert.equal(s2.semana.dias.mar.desayuno.verdura, st.semana.dias.mar.desayuno.verdura, 'respeta el pin');
  for (const d of D) assert.deepEqual(s2.semana.dias[d].almuerzo, st.semana.dias[d].almuerzo);
  const sinCambios = D.filter((d) => d !== 'lun' && d !== 'mar');
  for (const d of sinCambios) {
    if (diaValido(s2.semana.dias[d], d, H(s2)) && JSON.stringify(s2.semana.dias[d]) !== JSON.stringify(st.semana.dias[d])) {
      assert.deepEqual(s2.semana.dias[d].desayuno, diaInicial(d, 'variado').desayuno);
    }
  }
  // Idempotente
  assert.equal(S.migrarRotacion(s2).cambiados, 0);
});

test('aplicar un menú fijo a una semana sin tocar la deja igual al menú (plato del almuerzo incluido)', async () => {
  const { semanaInicial } = await import('../public/js/core/menu.js');
  for (const modo of ['economico', 'muy_economico']) {
    let st = nuevo();
    st = { ...st, config: { ...st.config, menuInicial: 'variado' } };
    st = S.restablecerSemana(st);
    st = S.setMenuInicial(st, modo);
    assert.ok(S.puedeAplicarMenu(st));
    st = S.aplicarMenuInicial(st);
    assert.deepEqual(st.semana.dias, semanaInicial(modo), modo);
  }
});

// T11 Reductores y deshacer, T17 Fijado, partes de deshacer de T15/T16 (§7, §9, S9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../public/js/core/state.js';
import { semanaNueva } from '../public/js/core/storage.js';
import { hogarPorDefecto } from '../public/js/core/household.js';
import { diaValido, solucionesDia, estadoOpcion, CAMBIO, toca } from '../public/js/core/compat.js';
import { panelSemana, optimizarDia } from '../public/js/core/recommend.js';
import { diaInicial, aplicarCambio, DIAS, defaultWeek } from '../public/js/core/menu.js';
import { cambiosDe } from '../public/js/core/compat.js';
import { cambioQueRompe, cambioPermitido } from './escenario.mjs';

const W = '2026-12-07';
// Estas pruebas parten del menú «Económico»; las de los tres menús están en variety.test.js.
const nuevo = () => ({ config: { version: 1, personas: hogarPorDefecto(), menuInicial: 'economico' }, semana: semanaNueva(W, 'economico'), prefs: {} });
const H = (st) => st.config.personas;

test('elegir ✅ y 🟡, aplicar una solución, restaurar', () => {
  let st = nuevo();
  const fruta = cambioPermitido(st.semana.dias.lun, 'lun', H(st));
  st = S.elegir(st, 'lun', fruta);
  assert.equal(st.semana.dias.lun.desayuno.fruta, fruta.opcion);
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  const rompe = cambioQueRompe(st.semana.dias.lun, 'lun', H(st));
  const e = estadoOpcion(st.semana.dias.lun, 'lun', H(st), rompe.comida, rompe.ranura, rompe.opcion, { conSoluciones: true });
  assert.equal(e.estado, CAMBIO);
  st = S.elegir(st, 'lun', rompe);
  assert.ok(!diaValido(st.semana.dias.lun, 'lun', H(st)), 'pendiente derivado');
  st = S.elegir(st, 'lun', e.soluciones[0]);
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  st = S.restaurarDia(st, 'lun');
  assert.deepEqual(st.semana.dias.lun, diaInicial('lun', 'economico'));
  assert.deepEqual(st.semana.fijadas.lun, []);
});

test('copiar a días con destino válido e inválido', () => {
  let st = nuevo();
  const rompe = cambioQueRompe(st.semana.dias.lun, 'lun', H(st));
  st = S.elegir(st, 'lun', rompe);
  st = S.elegir(st, 'lun', solucionesDia(st.semana.dias.lun, 'lun', H(st)).find((c) => c.ranura !== rompe.ranura || c.comida !== rompe.comida));
  assert.ok(diaValido(st.semana.dias.lun, 'lun', H(st)));
  st = S.copiarA(st, 'lun', ['mar', 'mie']);
  assert.deepEqual(st.semana.dias.mar, st.semana.dias.lun);
  assert.deepEqual(st.semana.fijadas.mar, st.semana.fijadas.lun, 'copia también los pines');
  // Copiar un día pendiente deja pendiente el destino.
  let st2 = S.elegir(nuevo(), 'lun', rompe);
  st2 = S.copiarA(st2, 'lun', ['jue']);
  assert.ok(!diaValido(st2.semana.dias.jue, 'jue', H(st2)));
});

test('cambiar el hogar invalida días y también puede volverlos válidos', () => {
  // Un cambio de algún día que lo deja pendiente para el hogar y válido para un hogar solo de hombres.
  const base = nuevo();
  const hombres = H(base).filter((p) => p.genero === 'H');
  const [dia, c] = DIAS.flatMap((d) => cambiosDe(base.semana.dias[d], { conPlato: false }).map((x) => [d, x])).find(([d, x]) => {
    const nuevoDia = aplicarCambio(base.semana.dias[d], x);
    return !diaValido(nuevoDia, d, H(base)) && diaValido(nuevoDia, d, hombres);
  }) ?? [];
  assert.ok(c, 'hay un cambio así');
  let st = S.elegir(base, dia, c);
  const pend = (x) => DIAS.filter((d) => !diaValido(x.semana.dias[d], d, H(x)));
  const antes = pend(st);
  const m = st.config.personas.find((p) => p.genero === 'M');
  // Sin las mujeres, ese día vuelve a ser válido.
  let st2 = st;
  for (const p of st.config.personas) if (p.genero === 'M') st2 = S.quitarPersona(st2, p.id);
  assert.ok(antes.includes(dia));
  assert.ok(!pend(st2).includes(dia), 'la etiqueta desaparece sola');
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
  const fruta0 = st.semana.dias.lun.desayuno.fruta;
  const fruta = cambioPermitido(st.semana.dias.lun, 'lun', H(st));
  st = S.elegir(st, 'lun', fruta);
  h.push(st, 'Restablecer semana'); st = S.restablecerSemana(st);
  assert.equal(st.semana.weekId, W);
  assert.equal(st.semana.dias.lun.desayuno.fruta, fruta0);
  st = h.deshacer(st).state;
  assert.equal(st.semana.dias.lun.desayuno.fruta, fruta.opcion);
  // Alcance del editor: solo lo hecho desde que se abrió
  h.push(st, 'Marcar Huevos'); st = S.marcar(st, 'huevos', 70);
  const marca = h.marca();
  assert.equal(h.puedeDeshacer(marca), false);
  assert.equal(h.deshacer(st, marca), null);
  h.push(st, 'Lunes · Fruta'); st = S.elegir(st, 'lun', cambioPermitido(st.semana.dias.lun, 'lun', H(st), 'desayuno', 'fruta', 1));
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
  // Semana neutra (opción por defecto de cada ranura): tiene mejoras que proponer.
  st = { ...st, semana: { ...st.semana, dias: defaultWeek() } };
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
  const rompe = cambioQueRompe(diaInicial('lun'), 'lun', H(st));
  const day = aplicarCambio(diaInicial('lun'), rompe);
  const sols = solucionesDia(day, 'lun', H(st));
  assert.ok(sols.some((c) => toca(c, [`${rompe.comida}.${rompe.ranura}`])));
  assert.ok(toca({ comida: 'almuerzo', ranura: 'plato', opcion: 'x' }, ['almuerzo.proteina']));
});

test('migrarMenus: con menús regenerados la semana en curso no cambia; solo se anota la versión', async () => {
  const { MENUS_ID } = await import('../public/js/core/menu.js');
  let st = nuevo();
  st = S.elegir(st, 'lun', { comida: 'desayuno', ranura: 'fruta', opcion: 'papaya' });
  st = { ...st, semana: { ...st.semana, menus: 'viejo' } };
  const { state: s2, cambiados } = S.migrarMenus(st);
  assert.equal(cambiados, 0);
  assert.equal(s2.semana.menus, MENUS_ID);
  assert.deepEqual(s2.semana.dias, st.semana.dias);
  assert.deepEqual(s2.semana.fijadas, st.semana.fijadas);
  assert.equal(S.migrarMenus(s2).state, s2);
});

test('setReparto guarda un reparto válido en la configuración y descarta uno inválido', () => {
  let st = nuevo();
  st = S.setReparto(st, { desayuno: 0.3, almuerzo: 0.45, cena: 0.25 });
  assert.deepEqual(st.config.reparto, { desayuno: 0.3, almuerzo: 0.45, cena: 0.25 });
  st = S.setReparto(st, { desayuno: 0.9, almuerzo: 0.05, cena: 0.05 });
  assert.deepEqual(st.config.reparto, { desayuno: 0.30, almuerzo: 0.40, cena: 0.30 });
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

test('deshacer «¿Hay en casa?» y las semanas guardadas: vuelven como estaban', () => {
  const h = new S.Historial();
  let st = { ...nuevo(), despensa: { version: 1, weekId: null, items: {}, proxima: null }, guardadas: [] };
  const foto = JSON.stringify(st);
  h.push(st, 'Despensa'); st = S.setDespensa(st, null, 'avena', 250);
  assert.equal(st.despensa.items.avena, 250);
  h.push(st, 'Guardar'); st = S.guardarSemana(st, 'Mi semana');
  assert.equal(st.guardadas.length, 1);
  st = h.deshacer(st).state;
  assert.equal(st.guardadas.length, 0, 'la semana guardada se quita');
  assert.equal(st.despensa.items.avena, 250, 'deshacer una sola acción no toca la anterior');
  st = h.deshacer(st).state;
  assert.equal(JSON.stringify(st), foto);
});

test('restablecer la semana desmarca las cosas propias, no las borra', () => {
  let st = nuevo();
  st = S.agregarExtra(st, null, 'Papel higiénico');
  st = S.marcarExtra(st, null, st.semana.extras[0].id, true);
  st = S.restablecerSemana(st);
  assert.deepEqual(st.semana.extras.map((x) => [x.nombre, x.hecho]), [['Papel higiénico', false]]);
});

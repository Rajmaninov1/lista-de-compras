// Menús iniciales por precio (Variado, Económico, Muy económico), recomendaciones (T19) y el ajuste
// «Menú inicial» (T20).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  DIAS, defaultDay, diaInicial, semanaInicial, aplicarCambio, setModoInicial, ranurasDe, MODOS, nombreAlmuerzo, platoCercano,
} from '../public/js/core/menu.js';
import { MENUS } from '../public/js/data/menus.js';
import { diaValido, cambiosDe, estadosComida, OK } from '../public/js/core/compat.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { umbrales, fallos, cumpleSemana } from '../public/js/core/thresholds.js';
import { valorNotaDia, notaSemana } from '../public/js/core/score.js';
import {
  panelSemana, optimizarDia, sugeridos, esRepetitivo, recuentos, LIMITES, composicion,
} from '../public/js/core/recommend.js';
import { HOGAR_POR_DEFECTO, hogarPorDefecto } from '../public/js/core/household.js';
import { semanaNueva, validarSemana, cargarConfig, K_CONFIG } from '../public/js/core/storage.js';
import * as S from '../public/js/core/state.js';
import {
  NIVELES, PANEL, cumpleSemanaNivel, excesoVariedad, excesoPescado, fallosPractica, comidasConRepollo, conRepollo, NOTA_MIN,
} from '../tools/gen-menus.mjs';
import { costoSemana } from '../tools/precios.mjs';

const H = HOGAR_POR_DEFECTO;

// ── Menús por precio ────────────────────────────────────────────────────
test('los tres menús cumplen todas las reglas de su nivel (salud del día y de la semana, práctica, variedad)', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    assert.equal(excesoVariedad(dias, NIVELES[id].topes), 0, `${id}: variedad`);
    assert.equal(excesoPescado(dias), 0, `${id}: pescado`);
    for (const d of DIAS) {
      assert.equal(fallosPractica(dias[d]), 0, `${id} ${d}: práctica`);
      assert.ok(diaValido(dias[d], d, H), `${id} ${d} válido`);
      assert.ok(valorNotaDia(dias[d], d, H) >= NOTA_MIN, `${id} ${d}: ${valorNotaDia(dias[d], d, H).toFixed(2)}`);
    }
    assert.ok(notaSemana(dias, H).nota >= NOTA_MIN, `${id}: semana`);
    assert.ok(cumpleSemanaNivel(dias, NIVELES[id]), id);
  }
});

test('reglas de salud absolutas para cualquier hogar del panel (1.200 a 3.000 kcal) y omega-3 semanal', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    for (const p of [...H, ...PANEL]) {
      for (const d of DIAS) assert.deepEqual(fallos(nutrientesDia(dias[d], d, p), umbrales(p)), [], `${id} ${p.genero}${p.kcal} ${d}`);
      assert.ok(cumpleSemana(DIAS.map((d) => nutrientesDia(dias[d], d, p))), `${id} ${p.genero}${p.kcal}: omega-3`);
    }
  }
});

test('umbrales absolutos: mínimos al 90 % de la meta, grasa 20–35 %, saturada < 10 %', () => {
  const m = umbrales({ genero: 'M', kcal: 1230 });
  assert.ok(Math.abs(m.min.hierro - 16.2) < 1e-9);
  assert.ok(Math.abs(m.min.calcio - 900) < 1e-9);
  assert.ok(Math.abs(m.min.vitC - 67.5) < 1e-9);
  assert.ok(Math.abs(umbrales({ genero: 'H', kcal: 1900 }).min.hierro - 7.2) < 1e-9);
  assert.equal(m.grasaMax, 0.35);
  assert.equal(m.grasaMin, 0.20);
  assert.equal(m.satMax, 0.10);
  assert.deepEqual(fallos({ prot: 999, hierro: 99, vitC: 999, fibra: 99, calcio: 9999, folato: 999, kcal: 1000, grasa: 45, grasaSat: 5 }, m), ['grasa alta']);
  assert.deepEqual(fallos({ prot: 999, hierro: 99, vitC: 999, fibra: 99, calcio: 9999, folato: 999, kcal: 1000, grasa: 30, grasaSat: 12 }, m), ['grasa saturada']);
});

test('Muy económico es el más barato de los tres (precios de la semana del repositorio)', () => {
  // Económico y Variado no tienen un orden fijo: las preferencias del hogar (queso todos los días,
  // fajitas el jueves) pueden costar más que la variedad.
  const c = Object.fromEntries(MODOS.map((id) => [id, costoSemana(semanaInicial(id))]));
  assert.ok(c.muy_economico <= c.economico, JSON.stringify(c));
  assert.ok(c.muy_economico <= c.variado, JSON.stringify(c));
});

test('Económico: preferencias del hogar (huevos con queso, fajitas el jueves, sin atún, res o cerdo una vez, proteína ≤ 2)', () => {
  const dias = semanaInicial('economico');
  const cuenta = {};
  for (const d of DIAS) {
    assert.equal(dias[d].desayuno.proteina, 'huevos_queso', d);
    const p = dias[d].almuerzo.ranuras.proteina;
    cuenta[p] = (cuenta[p] || 0) + 1;
  }
  for (const [p, n] of Object.entries(cuenta)) assert.ok(n <= 2, `${p} ${n} veces`);
  assert.ok(!cuenta.atun);
  assert.ok((cuenta.res || 0) + (cuenta.cerdo || 0) + (cuenta.pernil || 0) <= 1);
  assert.equal(dias.jue.almuerzo.ranuras.carbohidrato, 'tortillas');
  assert.ok(['pechuga', 'cerdo'].includes(dias.jue.almuerzo.ranuras.proteina));
});

test('Variado: ninguna comida completa ni proteína del almuerzo se repite en la semana', () => {
  const dias = semanaInicial('variado');
  for (const k of ['desayuno', 'cena']) assert.equal(new Set(DIAS.map((d) => JSON.stringify(dias[d][k]))).size, 7, k);
  assert.equal(new Set(DIAS.map((d) => composicion(dias[d]))).size, 7);
  assert.equal(new Set(DIAS.map((d) => dias[d].almuerzo.ranuras.proteina)).size, 7);
});

test('práctica en todos los menús: sin verdura en la cena, sin ensalada cruda, repollo ≤ 1 comida al día y nunca con legumbre, un polvo por noche', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    for (const d of DIAS) {
      assert.ok(!ranurasDe('cena', dias[d]).some((r) => r.id === 'verdura'), `${id} ${d}`);
      for (const v of [dias[d].desayuno.verdura, dias[d].almuerzo.ranuras.verdura]) assert.notEqual(v, 'ensalada', `${id} ${d}`);
      assert.ok(comidasConRepollo(dias[d]) <= 1, `${id} ${d}`);
      assert.ok(dias[d].almuerzo.ranuras.legumbre === 'sin_legumbre' || !conRepollo('almuerzo', dias[d]), `${id} ${d}`);
      const polvos = [dias[d].cena.proteina, dias[d].cena.complemento].filter((x) => ['proteina_vegetal', 'bebida_proteica'].includes(x));
      assert.ok(polvos.length <= 1, `${id} ${d}: ${polvos}`);
    }
  }
});

test('menus.js coincide con lo calculado por la herramienta (tools/menus/*.json)', () => {
  for (const id of MODOS) {
    const f = new URL(`../tools/menus/${id}.json`, import.meta.url);
    assert.ok(existsSync(f), id);
    assert.deepEqual(MENUS[id], JSON.parse(readFileSync(f, 'utf8')).menu, id);
  }
});

test('el almuerzo se nombra por lo que lleva y el preset es el más cercano', () => {
  const day = aplicarCambio(defaultDay('lun'), { comida: 'almuerzo', ranura: 'proteina', opcion: 'tilapia' });
  assert.match(nombreAlmuerzo(day), /con tilapia/);
  const leg = aplicarCambio(day, { comida: 'almuerzo', ranura: 'legumbre', opcion: 'lentejas' });
  assert.match(nombreAlmuerzo(leg), /con tilapia y lentejas$/);
  const sin = aplicarCambio(day, { comida: 'almuerzo', ranura: 'legumbre', opcion: 'sin_legumbre' });
  assert.match(nombreAlmuerzo(sin), /con tilapia$/);
  for (const id of MODOS) {
    for (const d of DIAS) assert.equal(MENUS[id].almuerzo[d].plato, platoCercano(MENUS[id].almuerzo[d].ranuras), `${id} ${d}`);
  }
});

// ── T19 Recomendaciones con recuentos semanales ─────────────────────────
test('T19: recuento neto y composición del almuerzo', () => {
  const dias = semanaInicial('economico');
  // Copiar al lunes el almuerzo de otro día reproduce su composición → repetitivo si ya está en su límite.
  const otro = DIAS.find((d) => d !== 'lun' && dias[d].almuerzo.ranuras.proteina !== dias.lun.almuerzo.ranuras.proteina);
  const copia = { ...dias.lun, almuerzo: structuredClone(dias[otro].almuerzo) };
  assert.equal(composicion(copia), composicion(dias[otro]));
  const tope = { ...dias };
  for (const d of DIAS.filter((x) => x !== 'lun')) tope[d] = { ...dias[d], almuerzo: structuredClone(dias[otro].almuerzo) };
  assert.ok(esRepetitivo(tope, 'lun', copia));
  // Un cambio que deja la misma comida no es repetitivo (recuento neto).
  assert.ok(!esRepetitivo(dias, 'lun', dias.lun));
});

test('T19: el panel no propone una opción que ya está en su tope semanal', () => {
  const dias = semanaInicial('economico');
  for (const d of ['mar', 'jue', 'vie']) dias[d] = aplicarCambio(dias[d], { comida: 'cena', ranura: 'complemento', opcion: 'bebida_proteica' });
  const p = panelSemana(dias, H);
  const n = DIAS.filter((d) => dias[d].cena.complemento === 'bebida_proteica').length;
  if (n >= LIMITES.O) assert.ok(!p.tarjetas.some((t) => t.cambio.opcion === 'bebida_proteica'));
  for (const t of p.tarjetas) assert.ok(t.ganancia >= 2);
});

test('T19: selección iterativa: ninguna tarjeta repetitiva, ni sola ni junto a las anteriores', () => {
  const dias = semanaInicial('economico');
  dias.mar = aplicarCambio(dias.mar, { comida: 'desayuno', ranura: 'proteina', opcion: 'queso_campesino' });
  dias.vie = aplicarCambio(dias.vie, { comida: 'almuerzo', ranura: 'plato', opcion: 'arepa_pernil' });
  const { tarjetas } = panelSemana(dias, H);
  assert.deepEqual(panelSemana(dias, H).tarjetas.map((t) => t.clave), tarjetas.map((t) => t.clave), 'determinista');
  const aplicada = { ...dias };
  const antes = recuentos(dias);
  for (const t of tarjetas) {
    assert.ok(t.despues - t.antes >= 2);
    assert.ok(!esRepetitivo(dias, t.dia, t.dayNuevo), 'aplicada sola');
    assert.ok(!esRepetitivo(aplicada, t.dia, t.dayNuevo), 'con las anteriores');
    aplicada[t.dia] = t.dayNuevo;
  }
  for (const [k, n] of recuentos(aplicada)) if (n > (antes.get(k) || 0)) assert.ok(n <= LIMITES[k[0]], k);
});

test('T19: optimizar los 7 días seguidos no aumenta recuentos por encima de sus límites', () => {
  for (const modo of MODOS) {
    let dias = semanaInicial(modo);
    const antes = recuentos(dias);
    for (const d of DIAS) dias = { ...dias, [d]: optimizarDia(dias[d], d, H, [], dias).day };
    for (const [k, n] of recuentos(dias)) if (n > (antes.get(k) || 0)) assert.ok(n <= LIMITES[k[0]], `${modo} ${k}=${n}`);
  }
});

test('T19: «Sugerido» no marca opciones repetitivas', () => {
  const dias = semanaInicial('economico');
  for (const d of ['lun', 'mie']) {
    const est = estadosComida(dias[d], d, H, 'almuerzo');
    for (const [r, ops] of Object.entries(est)) {
      for (const o of sugeridos(dias[d], d, H, 'almuerzo', r, ops, dias)) {
        const d2 = aplicarCambio(dias[d], { comida: 'almuerzo', ranura: r, opcion: o });
        assert.ok(!esRepetitivo(dias, d, d2), `${d} ${r}=${o}`);
      }
    }
  }
});

test('T19: reparación de un día pendiente', () => {
  const dias = semanaInicial('muy_economico');
  // Un día inválido: sin pescado, sin legumbre y con la fruta más pobre.
  let lun = aplicarCambio(dias.lun, { comida: 'almuerzo', ranura: 'legumbre', opcion: 'sin_legumbre' });
  lun = aplicarCambio(lun, { comida: 'desayuno', ranura: 'hoja', opcion: dias.lun.desayuno.hoja === 'espinaca' ? 'acelga' : 'espinaca' });
  const semana = { ...dias, lun };
  const r = optimizarDia(lun, 'lun', H, [], semana);
  if (diaValido(lun, 'lun', H)) assert.deepEqual(r.cambios, []);
  else if (r.day) assert.ok(diaValido(r.day, 'lun', H));
  // «Sugerido»: cada ranura con ✅ marca como mucho dos.
  for (const c of ['desayuno', 'almuerzo', 'cena']) {
    for (const [ran, ops] of Object.entries(estadosComida(lun, 'lun', H, c))) {
      const sg = sugeridos(lun, 'lun', H, c, ran, ops, semana);
      assert.ok(sg.length <= 2);
      if (!Object.values(ops).includes(OK)) assert.equal(sg.length, 0);
    }
  }
});

// ── T20 Ajuste «Menú inicial» ───────────────────────────────────────────
const W = '2026-12-07';
const est = (modoConfig, modoSemana) => ({
  config: { version: 1, personas: hogarPorDefecto(), menuInicial: modoConfig },
  semana: semanaNueva(W, modoSemana),
  prefs: {},
});

test('T20: validación de menuInicial en configuración y semana', () => {
  const mem = (o) => ({ getItem: (k) => o[k] ?? null, setItem() {} });
  assert.equal(cargarConfig(mem({ [K_CONFIG]: JSON.stringify({ version: 1, personas: [] }) })).config.menuInicial, 'variado');
  assert.equal(cargarConfig(mem({ [K_CONFIG]: JSON.stringify({ version: 1, personas: [], menuInicial: 'x' }) })).config.menuInicial, 'variado');
  // «Plan original» se retiró: configuración y semanas guardadas con él pasan a «Variado».
  assert.equal(cargarConfig(mem({ [K_CONFIG]: JSON.stringify({ version: 1, personas: [], menuInicial: 'original' }) })).config.menuInicial, 'variado');
  const vieja = semanaNueva(W, 'economico');
  delete vieja.menuInicial;
  assert.equal(validarSemana(JSON.parse(JSON.stringify(vieja)), W, 'economico').menuInicial, 'variado');
  assert.equal(validarSemana({ ...vieja, menuInicial: 'original' }, W, 'variado').menuInicial, 'variado');
  assert.equal(validarSemana({ ...vieja, menuInicial: 'muy_economico' }, W, 'variado').menuInicial, 'muy_economico');
});

test('T20: semanas guardadas con los platos del PDF (pdf_lun…) se leen con su preset nuevo', () => {
  const s = semanaNueva(W, 'variado');
  const raw = JSON.parse(JSON.stringify(s));
  raw.dias.lun.almuerzo.plato = 'pdf_lun';
  const v = validarSemana(raw, W, 'variado');
  assert.equal(v.dias.lun.almuerzo.plato, 'arroz_papa_pechuga');
  assert.deepEqual(v.dias.lun.almuerzo.ranuras, raw.dias.lun.almuerzo.ranuras);
});

test('T20: cambiar el ajuste no altera días ni validez y se deshace', () => {
  const h = new S.Historial();
  let st = est('variado', 'variado');
  const antes = JSON.stringify(st.semana);
  h.push(st, 'Menú inicial: Económico');
  st = S.setMenuInicial(st, 'economico');
  assert.equal(JSON.stringify(st.semana), antes);
  for (const d of DIAS) assert.ok(diaValido(st.semana.dias[d], d, st.config.personas));
  assert.ok(S.puedeAplicarMenu(st));
  st = h.deshacer(st).state;
  assert.equal(st.config.menuInicial, 'variado');
  assert.ok(!S.puedeAplicarMenu(st));
});

test('T20: «Aplicar a esta semana» respeta lo editado y lo fijado; deshace en un paso', () => {
  let st = est('variado', 'economico');
  assert.ok(S.puedeAplicarMenu(st));
  st = S.elegir(st, 'mar', { comida: 'desayuno', ranura: 'fruta', opcion: 'papaya' });
  st = S.marcar(st, 'huevos', 70);
  const st2 = S.aplicarMenuInicial(st);
  assert.equal(st2.semana.menuInicial, 'variado');
  assert.equal(st2.semana.dias.mar.desayuno.fruta, 'papaya', 'no toca lo editado ni lo fijado');
  assert.deepEqual(st2.semana.fijadas.mar, st.semana.fijadas.mar, 'conserva pines');
  assert.equal(st2.semana.compras.huevos, 70);
  for (const d of DIAS) assert.ok(diaValido(st2.semana.dias[d], d, st2.config.personas), `${d} válido`);
  const v = semanaInicial('variado');
  // Los días sin tocar quedan iguales al menú nuevo (si quedan válidos, que es el caso de los menús generados).
  for (const d of ['mie', 'jue', 'vie', 'sab', 'dom']) assert.deepEqual(st2.semana.dias[d], v[d], d);
  const h = new S.Historial();
  h.push(st, 'Aplicar');
  assert.deepEqual(h.deshacer(st2).state.semana, st.semana);
});

test('T20: «Aplicar a esta semana» nunca deja días pendientes (días con ediciones)', () => {
  for (const [de, a] of [['economico', 'variado'], ['muy_economico', 'economico']]) {
    for (const d of ['lun', 'jue']) {
      for (const c of cambiosDe(diaInicial(d, de), { conPlato: false }).slice(0, 25)) {
        let st = est(a, de);
        st = S.aplicarAutomatico(st, d, c);
        if (!diaValido(st.semana.dias[d], d, st.config.personas)) continue;
        const st2 = S.aplicarMenuInicial(st);
        for (const x of DIAS) assert.ok(diaValido(st2.semana.dias[x], x, st2.config.personas), `${de}→${a} ${d} ${c.ranura}=${c.opcion}`);
      }
    }
  }
});

test('T20: restaurar, restablecer y semana nueva usan el modo vigente', () => {
  let st = est('muy_economico', 'variado');
  st = S.restaurarDia(st, 'lun');
  assert.deepEqual(st.semana.dias.lun, diaInicial('lun', 'muy_economico'));
  st = S.restablecerSemana(st);
  assert.equal(st.semana.menuInicial, 'muy_economico');
  for (const d of DIAS) assert.deepEqual(st.semana.dias[d], diaInicial(d, 'muy_economico'));
  assert.deepEqual(semanaNueva('2026-12-14', 'variado').dias, semanaInicial('variado'));
  setModoInicial('variado');
});

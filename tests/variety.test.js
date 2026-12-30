// Menús iniciales por precio (Variado, Económico, Muy económico), recomendaciones (T19) y el ajuste
// «Menú inicial» (T20).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  DIAS, defaultDay, diaInicial, semanaInicial, aplicarCambio, setModoInicial, ranurasDe, MODOS, nombreAlmuerzo, platoCercano,
} from '../public/js/core/menu.js';
import { MENUS } from '../public/js/data/menus.js';
import { diaValido, faltaOmega3, cambiosDe, estadosComida, OK } from '../public/js/core/compat.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { umbrales, fallos, cumpleSemana } from '../public/js/core/thresholds.js';
import { valorNotaDia, notaSemana, plantasSemana } from '../public/js/core/score.js';
import {
  panelSemana, optimizarDia, sugeridos, esRepetitivo, recuentos, LIMITES, composicion,
} from '../public/js/core/recommend.js';
import { HOGAR_POR_DEFECTO, hogarPorDefecto } from '../public/js/core/household.js';
import { semanaNueva, validarSemana, cargarConfig, K_CONFIG } from '../public/js/core/storage.js';
import * as S from '../public/js/core/state.js';
import {
  NIVELES, PANEL, cumpleSemanaNivel, excesoVariedad, excesoPescado, faltaSalud, fallosCompletos, rasgos, NOTA_MIN,
} from '../tools/gen-menus.mjs';
import { reparto, REPARTO_DEFECTO } from '../public/js/core/portions.js';
import { costoDia, costoSemana, precioVigente, PRECIOS } from '../tools/precios.mjs';
import { PRECIO_G } from '../public/js/data/precios.js';
import { destino } from './escenario.mjs';

const H = HOGAR_POR_DEFECTO;

// ── Menús por precio ────────────────────────────────────────────────────
test('los tres menús cumplen todas las reglas de su nivel (salud del día y de la semana, variedad)', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    assert.equal(excesoVariedad(dias, NIVELES[id].topes), 0, `${id}: variedad`);
    assert.equal(excesoPescado(dias), 0, `${id}: pescado`);
    assert.ok(!faltaOmega3(dias, H), `${id}: omega-3`);
    for (const d of DIAS) {
      assert.ok(diaValido(dias[d], d, H), `${id} ${d} válido`);
      assert.ok(valorNotaDia(dias[d], d, H) >= NOTA_MIN, `${id} ${d}: ${valorNotaDia(dias[d], d, H).toFixed(2)}`);
    }
    assert.ok(notaSemana(dias, H).nutricion >= NOTA_MIN, `${id}: semana`);
    assert.ok(cumpleSemanaNivel(dias, NIVELES[id]), id);
  }
});

test('salud para cualquier hogar: cada 50 kcal de 1.200 a 3.000, los tres repartos y los tres grupos de edad', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    for (const d of DIAS) assert.deepEqual(fallosCompletos(dias[d]).slice(0, 3), [], `${id} ${d}`);
    for (const p of [...H, ...PANEL]) assert.ok(cumpleSemana(DIAS.map((d) => nutrientesDia(dias[d], d, p))), `${id} ${p.genero}${p.kcal}: omega-3`);
  }
  assert.deepEqual(reparto(), REPARTO_DEFECTO, 'deja el reparto como estaba');
});

test('umbrales absolutos: proteína ≥ 25 % de las kcal, el resto al 90 % de la meta, grasa 20–35 %, saturada < 10 %', () => {
  const m = umbrales({ genero: 'M', kcal: 1230 });
  assert.ok(Math.abs(m.min.hierro - 16.2) < 1e-9);
  assert.ok(Math.abs(m.min.calcio - 900) < 1e-9);
  assert.ok(Math.abs(m.min.vitC - 67.5) < 1e-9);
  assert.ok(Math.abs(m.min.prot - (0.25 * 1230) / 4) < 1e-9);                   // proteína ≥ 25 % de las kcal
  assert.ok(Math.abs(m.min.fibra - 22.5) < 1e-9);                                // 90 % de 25 g
  assert.ok(Math.abs(m.min.ala - 0.99) < 1e-9);                                  // 90 % de 1,1 g
  assert.ok(Math.abs(umbrales({ genero: 'H', kcal: 1900 }).min.hierro - 7.2) < 1e-9);
  assert.equal(m.grasaMax, 0.35);
  assert.equal(m.grasaMin, 0.20);
  assert.equal(m.satMax, 0.10);
  assert.deepEqual(fallos({ prot: 999, hierro: 99, vitC: 999, fibra: 99, calcio: 9999, folato: 999, ala: 9, kcal: 1000, grasa: 45, grasaSat: 5 }, m), ['grasa alta']);
  assert.deepEqual(fallos({ prot: 999, hierro: 99, vitC: 999, fibra: 99, calcio: 9999, folato: 999, ala: 9, kcal: 1000, grasa: 30, grasaSat: 12 }, m), ['grasa saturada']);
});

test('Muy económico es el más barato de los tres (precios de la semana del repositorio)', () => {
  // Económico y Variado no tienen un orden fijo garantizado: Variado optimiza la nota, no el costo.
  const c = Object.fromEntries(MODOS.map((id) => [id, costoSemana(semanaInicial(id))]));
  assert.ok(c.muy_economico <= c.economico, JSON.stringify(c));
  assert.ok(c.muy_economico <= c.variado, JSON.stringify(c));
});

test('Económico: ninguna proteína del almuerzo más de 2 veces por semana', () => {
  const dias = semanaInicial('economico');
  const cuenta = {};
  for (const d of DIAS) { const p = dias[d].almuerzo.ranuras.proteina; cuenta[p] = (cuenta[p] || 0) + 1; }
  for (const [p, n] of Object.entries(cuenta)) assert.ok(n <= 2, `${p} ${n} veces`);
});

test('Variado: ninguna comida completa ni proteína del almuerzo se repite en la semana', () => {
  const dias = semanaInicial('variado');
  for (const k of ['desayuno', 'cena']) assert.equal(new Set(DIAS.map((d) => JSON.stringify(dias[d][k]))).size, 7, k);
  assert.equal(new Set(DIAS.map((d) => composicion(dias[d]))).size, 7);
  assert.equal(new Set(DIAS.map((d) => dias[d].almuerzo.ranuras.proteina)).size, 7);
});

test('Económico y Variado: la fruta y la verdura no se repiten de más entre comidas', () => {
  for (const [id, doble] of [['economico', 2], ['variado', 0]]) {
    const dias = semanaInicial(id);
    const iguales = DIAS.filter((d) => dias[d].desayuno.fruta === dias[d].cena.fruta).length;
    assert.ok(iguales <= doble, `${id}: misma fruta en desayuno y cena ${iguales} días`);
    const n = new Map();
    for (const d of DIAS) for (const [k] of rasgos(dias[d], NIVELES[id].topes)) if (k.startsWith('verdura:')) n.set(k, (n.get(k) || 0) + 1);
    for (const [k, v] of n) assert.ok(v <= 4, `${id} ${k} ${v} días`);
  }
  assert.ok(plantasSemana(semanaInicial('variado')).size >= plantasSemana(semanaInicial('muy_economico')).size);
});

test('ningún menú repite en días seguidos la proteína del almuerzo ni una comida entera', () => {
  for (const id of MODOS) {
    const dias = semanaInicial(id);
    for (let i = 1; i < DIAS.length; i++) {
      const [a, b] = [dias[DIAS[i - 1]], dias[DIAS[i]]];
      assert.notEqual(a.almuerzo.ranuras.proteina, b.almuerzo.ranuras.proteina, `${id} ${DIAS[i]}`);
      for (const c of ['desayuno', 'cena']) assert.notDeepEqual(a[c], b[c], `${id} ${DIAS[i]} ${c}`);
    }
  }
});

test('faltaSalud no mezcla hogares en su caché', () => {
  const day = aplicarCambio(diaInicial('dom', 'muy_economico'), { comida: 'cena', ranura: 'complemento', opcion: 'almendras_molidas' });
  assert.notEqual(faltaSalud(day, 'dom', [H[0]]), faltaSalud(day, 'dom', [H[2]]));
});

test('los precios de la app son los de la herramienta', () => {
  for (const item of Object.keys(PRECIOS)) assert.ok(Math.abs(PRECIO_G[item] - precioVigente(item)) <= 0.005 + 1e-9, item);
});

test('la cena no lleva verdura', () => {
  for (const id of MODOS) for (const d of DIAS) assert.ok(!ranurasDe('cena', diaInicial(d, id)).some((r) => r.id === 'verdura'));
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
  const hojas = recuentos(dias);
  const p = panelSemana(dias, H);
  for (const t of p.tarjetas) {
    assert.ok(t.ganancia >= 2);
    const n = hojas.get(`O:${t.cambio.comida}.${t.cambio.ranura}=${t.cambio.opcion}`) || 0;
    assert.ok(n < LIMITES.O, t.clave);
  }
});

test('los polvos fortificados no tienen tope y pueden ir dos en una noche', () => {
  const dias = semanaInicial('economico');
  assert.ok(![...recuentos(dias).keys()].some((k) => /bebida_proteica|proteina_vegetal/.test(k)));
  const sin = aplicarCambio(dias.lun, { comida: 'cena', ranura: 'complemento', opcion: 'almendras_molidas' });
  const con = aplicarCambio(sin, { comida: 'cena', ranura: 'complemento', opcion: 'bebida_proteica' });
  assert.ok(!esRepetitivo({ ...dias, lun: sin }, 'lun', con));
});

test('«Optimizar día» prefiere lo más barato entre mejoras parecidas', () => {
  const dias = semanaInicial('muy_economico');
  let casos = 0;
  for (const d of DIAS) {
    for (const c of cambiosDe(dias[d], { conPlato: false }).filter((_, i) => i % 15 === 0)) {
      const day = aplicarCambio(dias[d], c);
      if (!diaValido(day, d, H)) continue;
      const semana = { ...dias, [d]: day };
      const r = optimizarDia(day, d, H, [], semana);
      if (r.cambios.length !== 1) continue;
      casos += 1;
      const nota = valorNotaDia(r.day, d, H);
      const base = valorNotaDia(day, d, H);
      for (const x of cambiosDe(day).map((y) => aplicarCambio(day, y))) {
        const n = valorNotaDia(x, d, H);
        if (n < nota || n - base < 0.5 || !diaValido(x, d, H) || esRepetitivo(semana, d, x)) continue;
        assert.ok(costoDia(r.day, d) <= costoDia(x, d) + 5, `${d}: había una opción mejor y más barata`);
      }
    }
  }
  assert.ok(casos > 0);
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
        const d2 = aplicarCambio(dias[d], { comida: 'almuerzo', ranura: r, opcion: destino(dias[d], 'almuerzo', r, o) });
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

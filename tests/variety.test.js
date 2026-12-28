// T18 Rotación, T19 Variedad, T20 Ajuste «Menú inicial» (§14).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIAS, defaultDay, diaInicial, semanaInicial, aplicarCambio, setModoInicial, ROTACION, INDICE_ROTACION, itemsDe, ranurasDe,
} from '../public/js/core/menu.js';
import { DESAYUNO } from '../public/js/data/breakfast.js';
import { CENA } from '../public/js/data/dinner.js';
import { diaValido, cambiosDe } from '../public/js/core/compat.js';
import { calcularUmbrales, cumpleCon, semanaPDF } from '../public/js/core/thresholds.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { valorNotaDia } from '../public/js/core/score.js';
import { generarLista } from '../public/js/core/shopping.js';
import {
  panelSemana, optimizarDia, sugeridos, esRepetitivo, recuentos, LIMITES, composicion, candidatosDia, seleccionarPanel,
} from '../public/js/core/recommend.js';
import { estadosComida, OK } from '../public/js/core/compat.js';
import { HOGAR_POR_DEFECTO, hogarPorDefecto } from '../public/js/core/household.js';
import { porcionesComida } from '../public/js/core/portions.js';
import { nutrientesComida } from '../public/js/core/nutrition.js';
import { objetivo } from '../public/js/core/portions.js';
import { semanaNueva, validarSemana, cargarConfig, K_CONFIG } from '../public/js/core/storage.js';
import * as S from '../public/js/core/state.js';
import { generarRotacion, serializar, hogaresPrueba, TOPE_ITEMS_EXTRA } from '../tools/gen-rotacion.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const H = HOGAR_POR_DEFECTO;
const PLANTILLA = { desayuno: DESAYUNO, cena: CENA };
const numItems = (dias) => generarLista(dias, H).reduce((s, g) => s + g.items.length, 0);

// ── T18 Rotación ────────────────────────────────────────────────────────
test('T18: forma de la rotación y asignación por día (domingo = índice 7)', () => {
  let rotan = 0;
  for (const c of ['desayuno', 'cena']) {
    for (const [r, ops] of Object.entries(ROTACION[c])) {
      const def = PLANTILLA[c].ranuras.find((x) => x.id === r);
      assert.ok(ops.length === 2 || ops.length === 3, `${c}.${r}`);
      assert.equal(ops[0], def.porDefecto);
      assert.equal(new Set(ops).size, ops.length);
      rotan += 1;
      const desfase = PLANTILLA[c].ranuras.findIndex((x) => x.id === r);
      for (const d of DIAS) assert.equal(diaInicial(d, 'variado')[c][r], ops[(INDICE_ROTACION[d] + desfase) % ops.length]);
    }
  }
  assert.ok(rotan >= 6, `rotan ${rotan}`);
  // El domingo repite el martes, no el lunes; ningún par de días consecutivos es igual.
  const v = semanaInicial('variado');
  const bd = (d) => JSON.stringify([v[d].desayuno, v[d].cena]);
  assert.equal(bd('dom'), bd('mar'));
  for (let i = 0; i < 7; i++) assert.notEqual(bd(DIAS[i]), bd(DIAS[(i + 1) % 7]), `${DIAS[i]} y ${DIAS[(i + 1) % 7]}`);
  // Con «Plan original» el menú inicial es el del PDF.
  for (const d of DIAS) assert.deepEqual(diaInicial(d, 'original'), defaultDay(d));
});

test('T18: notas, validez con umbrales del PDF, lista y sin repetir alimento entre desayuno y cena', () => {
  const v = semanaInicial('variado');
  for (const d of DIAS) {
    assert.ok(diaValido(v[d], d, H));
    assert.ok(valorNotaDia(v[d], d, H) >= valorNotaDia(defaultDay(d), d, H) - 1, d);
    const des = new Set(itemsDe('desayuno', v[d]).map((x) => x.food));
    for (const x of itemsDe('cena', v[d])) {
      if ((x.H.g ?? x.H.u) > 0 || (x.M.g ?? x.M.u) > 0) assert.ok(!des.has(x.food), `${d}: ${x.food} en desayuno y cena`);
    }
  }
  for (const h of hogaresPrueba()) {
    for (const p of h) {
      const u = calcularUmbrales(p, semanaPDF());
      for (const d of DIAS) assert.ok(cumpleCon(nutrientesDia(v[d], d, p), u), `${p.genero}${p.kcal} ${d}`);
    }
  }
  assert.ok(numItems(v) <= numItems(semanaInicial('original')) + TOPE_ITEMS_EXTRA);
});

test('T18: la generación es determinista y reproduce rotation.js', () => {
  const texto = serializar(generarRotacion());
  const archivo = readFileSync(fileURLToPath(new URL('../public/js/data/rotation.js', import.meta.url)), 'utf8');
  assert.equal(texto, archivo);
});

test('T18: el menú inicial es válido en los dos modos para hogares aleatorios', () => {
  let s = 7;
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 25; i++) {
    const n = 1 + Math.floor(r() * 12);
    const hogar = Array.from({ length: n }, (_, j) => ({ id: `x${j}`, genero: r() < 0.5 ? 'H' : 'M', kcal: 1200 + Math.round(r() * 180) * 10, suplementos: r() < 0.5 }));
    for (const modo of ['variado', 'original']) for (const d of DIAS) assert.ok(diaValido(diaInicial(d, modo), d, hogar), `${modo} ${d}`);
  }
});

test('§14.5: con K = K₀ las comidas del PDF siguen exactas y las variadas quedan en ±10 % de su objetivo', () => {
  const v = semanaInicial('variado');
  for (const d of DIAS) {
    for (const p of [H[0], H[2]]) {
      for (const c of ['desayuno', 'almuerzo', 'cena']) {
        const por = porcionesComida(c, v[d], d, p);
        const kcal = nutrientesComida(c, v[d], d, p).kcal;
        const T = objetivo(c, d, p.genero, p.kcal);
        assert.ok(Math.abs(kcal - T) <= 0.1 * T, `${d} ${c}`);
        if (JSON.stringify(v[d][c]) === JSON.stringify(defaultDay(d)[c])) assert.ok(por.every((x) => x.exacto));
      }
    }
  }
});

// ── T19 Variedad ────────────────────────────────────────────────────────
const salmonEnViernes = () => {
  const dias = semanaInicial('original');
  return dias;
};

test('T19: recuento neto y composición del almuerzo', () => {
  const dias = semanaInicial('original');
  // Lunes con salmón reproduce la composición del viernes → repetitivo.
  const lunSalmon = aplicarCambio(dias.lun, { comida: 'almuerzo', ranura: 'proteina', opcion: 'salmon' });
  assert.equal(composicion(lunSalmon), composicion(dias.vie));
  assert.ok(esRepetitivo(dias, 'lun', lunSalmon));
  // Cambio de plato al del viernes → repetitivo.
  assert.ok(esRepetitivo(dias, 'mie', aplicarCambio(dias.mie, { comida: 'almuerzo', ranura: 'plato', opcion: 'pdf_vie' })));
  // Cambio de plato que conserva la proteína no es repetitivo por la proteína (recuento neto).
  const sinProt = aplicarCambio(dias.lun, { comida: 'almuerzo', ranura: 'plato', opcion: 'garbanzos_pechuga' });
  assert.ok(!esRepetitivo(dias, 'lun', sinProt));
  // En modo original: quitar la guayaba se permite; ponerla no se sugiere.
  assert.ok(!esRepetitivo(dias, 'lun', aplicarCambio(dias.lun, { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' })));
  const sinGuayaba = { ...dias, lun: aplicarCambio(dias.lun, { comida: 'desayuno', ranura: 'fruta', opcion: 'naranja' }) };
  assert.ok(esRepetitivo(sinGuayaba, 'lun', dias.lun));
});

test('T19: el panel no propone una opción que ya está en su tope semanal y muestra el aviso de límites', () => {
  // Bebida proteica ya 3 días (tope de una misma opción de desayuno o cena): el panel no la vuelve a
  // proponer aunque sea el mejor cambio de otros días, y avisa de los límites.
  const dias = salmonEnViernes();
  for (const d of ['mar', 'jue', 'vie']) dias[d] = aplicarCambio(dias[d], { comida: 'cena', ranura: 'complemento', opcion: 'bebida_proteica' });
  const p = panelSemana(dias, H);
  assert.ok(!p.tarjetas.some((t) => t.cambio.opcion === 'bebida_proteica'), 'la bebida proteica ya está en su tope');
  assert.ok(!p.tarjetas.some((t) => t.cambio.opcion === 'salmon'), 'el salmón ya está en su límite');
  assert.equal(p.avisoLimites, true);
});

test('T19: selección iterativa con ≥ 2 tarjetas, ninguna repetitiva, ni sola ni junto a las anteriores', () => {
  const dias = semanaInicial('economico');
  dias.mar = aplicarCambio(dias.mar, { comida: 'desayuno', ranura: 'proteina', opcion: 'queso_campesino' });
  dias.vie = aplicarCambio(dias.vie, { comida: 'almuerzo', ranura: 'plato', opcion: 'arepa_pernil' });
  const { tarjetas } = panelSemana(dias, H);
  assert.ok(tarjetas.length >= 2, `tarjetas: ${tarjetas.length}`);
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

test('T19: el menú económico de partida da una tarjeta verificada (escenario de la prueba de humo)', () => {
  const p = panelSemana(semanaInicial('economico'), H);
  assert.ok(p.tarjetas.length >= 1);
  assert.equal(p.tarjetas[0].dia, 'mie');
  assert.deepEqual(p.tarjetas[0].cambio, { comida: 'cena', ranura: 'complemento', opcion: 'bebida_proteica' });
  assert.ok(p.tarjetas[0].ganancia >= 2);
  // El variado de partida tiene como mucho una mejora de ≥ 2 puntos (sin verdura en la cena, el
  // miércoles queda justo en el umbral).
  assert.ok(panelSemana(semanaInicial('variado'), H).tarjetas.length <= 1);
});

test('T19: optimizar los 7 días seguidos no aumenta recuentos por encima de sus límites', () => {
  for (const modo of ['variado', 'original']) {
    let dias = semanaInicial(modo);
    const antes = recuentos(dias);
    for (const d of DIAS) dias = { ...dias, [d]: optimizarDia(dias[d], d, H, [], dias).day };
    for (const [k, n] of recuentos(dias)) if (n > (antes.get(k) || 0)) assert.ok(n <= LIMITES[k[0]], `${modo} ${k}=${n}`);
    const comps = DIAS.map((d) => composicion(dias[d]));
    assert.equal(new Set(comps).size, 7, `${modo}: composiciones repetidas`);
  }
  // Sin límites (sin semana) converge en la misma composición: los límites sí actúan.
  let dias = semanaInicial('original');
  for (const d of DIAS) dias = { ...dias, [d]: optimizarDia(dias[d], d, H, []).day };
  assert.ok(new Set(DIAS.map((d) => composicion(dias[d]))).size < 7);
});

test('T19: «Sugerido» no marca opciones repetitivas', () => {
  const dias = semanaInicial('original');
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

test('T19: reparación de un día pendiente — repetitivos solo si no hay otros', () => {
  const dias = semanaInicial('original');
  const lun = aplicarCambio(dias.lun, { comida: 'cena', ranura: 'proteina', opcion: 'yogur_griego_extra' });
  const semana = { ...dias, lun };
  const r = optimizarDia(lun, 'lun', H, ['cena.proteina'], semana);
  assert.ok(diaValido(r.day, 'lun', H));
  const rep = esRepetitivo(semana, 'lun', aplicarCambio(lun, r.cambios[0]));
  if (rep) {
    // Si el primer paso fue repetitivo, ningún cambio no repetitivo reparaba el día.
    for (const c of cambiosDe(lun).filter((x) => x.comida !== 'cena' || x.ranura !== 'proteina')) {
      const d2 = aplicarCambio(lun, c);
      if (diaValido(d2, 'lun', H)) assert.ok(esRepetitivo(semana, 'lun', d2));
    }
  }
  // «Sugerido» en el día pendiente: cada ranura con ✅ marca exactamente una.
  for (const c of ['desayuno', 'almuerzo', 'cena']) {
    for (const [ran, ops] of Object.entries(estadosComida(lun, 'lun', H, c))) {
      const s = sugeridos(lun, 'lun', H, c, ran, ops, semana);
      assert.equal(s.length, Object.values(ops).includes(OK) ? 1 : 0);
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
  // «Plan original» se retiró: una configuración guardada con él pasa a «Variado».
  assert.equal(cargarConfig(mem({ [K_CONFIG]: JSON.stringify({ version: 1, personas: [], menuInicial: 'original' }) })).config.menuInicial, 'variado');
  // Semana v12.1 (sin el campo) → 'original'; valor inválido → 'variado'.
  const vieja = semanaNueva(W, 'original');
  delete vieja.menuInicial;
  assert.equal(validarSemana(JSON.parse(JSON.stringify(vieja)), W, 'variado').menuInicial, 'original');
  assert.equal(validarSemana({ ...vieja, menuInicial: 'zzz' }, W, 'variado').menuInicial, 'variado');
});

test('T20: cambiar el ajuste no altera días ni validez y se deshace', () => {
  const h = new S.Historial();
  let st = est('variado', 'variado');
  const antes = JSON.stringify(st.semana);
  h.push(st, 'Menú inicial: Plan original');
  st = S.setMenuInicial(st, 'original');
  assert.equal(JSON.stringify(st.semana), antes);
  for (const d of DIAS) assert.ok(diaValido(st.semana.dias[d], d, st.config.personas));
  assert.ok(S.puedeAplicarMenu(st));
  st = h.deshacer(st).state;
  assert.equal(st.config.menuInicial, 'variado');
  assert.ok(!S.puedeAplicarMenu(st));
});

test('T20: «Aplicar a esta semana» solo toca desayuno y cena sin pin con el valor anterior; atómico por día', () => {
  // Semana v12.1 (PDF) con config en variado: aparece el botón y al aplicar queda variada.
  let st = est('variado', 'original');
  st.semana.menuInicial = 'original';
  assert.ok(S.puedeAplicarMenu(st));
  // Ediciones: almuerzo del lunes cambiado, fruta del martes editada y fijada, casilla marcada.
  st = S.elegir(st, 'lun', { comida: 'almuerzo', ranura: 'proteina', opcion: 'res' });
  st = S.elegir(st, 'mar', { comida: 'desayuno', ranura: 'fruta', opcion: 'papaya' });
  st = S.marcar(st, 'huevos', 70);
  st = S.descartar(st, 'lun|cena.fruta|fresa');
  const st2 = S.aplicarMenuInicial(st);
  assert.equal(st2.semana.menuInicial, 'variado');
  assert.equal(st2.semana.dias.lun.almuerzo.ranuras.proteina, 'res', 'no toca el almuerzo');
  assert.equal(st2.semana.dias.mar.desayuno.fruta, 'papaya', 'no toca lo editado ni lo fijado');
  assert.deepEqual(st2.semana.fijadas.mar, st.semana.fijadas.mar, 'conserva pines');
  assert.deepEqual(st2.semana.descartadas, st.semana.descartadas);
  assert.equal(st2.semana.compras.huevos, 70);
  const v = semanaInicial('variado');
  for (const d of ['mie', 'jue', 'vie', 'sab', 'dom']) assert.deepEqual(st2.semana.dias[d].cena, v[d].cena, d);
  for (const d of DIAS) assert.ok(diaValido(st2.semana.dias[d], d, st2.config.personas), `${d} válido`);
  assert.ok(!S.puedeAplicarMenu(st2));
  // Deshacer en un paso.
  const h = new S.Historial();
  h.push(st, 'Aplicar');
  assert.deepEqual(h.deshacer(st2).state.semana, st.semana);
});

test('T20: «Aplicar a esta semana» nunca deja días pendientes (días con ediciones)', () => {
  for (const [de, a] of [['original', 'variado'], ['variado', 'original']]) {
    for (const d of DIAS) {
      for (const c of cambiosDe(diaInicial(d, de), { conPlato: false }).slice(0, 40)) {
        let st = est(a, de);
        st = S.aplicarAutomatico(st, d, c); // edición sin pin
        if (!diaValido(st.semana.dias[d], d, st.config.personas)) continue;
        const { saltados } = S.planMenuInicial(st);
        const st2 = S.aplicarMenuInicial(st);
        for (const x of DIAS) assert.ok(diaValido(st2.semana.dias[x], x, st2.config.personas), `${de}→${a} ${d} ${c.ranura}=${c.opcion}`);
        assert.ok(saltados >= 0);
      }
    }
  }
});

test('T20: restaurar, restablecer y semana nueva usan el modo vigente', () => {
  let st = est('original', 'variado');
  st = S.restaurarDia(st, 'lun');
  assert.deepEqual(st.semana.dias.lun, defaultDay('lun'));
  st = S.restablecerSemana(st);
  assert.equal(st.semana.menuInicial, 'original');
  for (const d of DIAS) assert.deepEqual(st.semana.dias[d], defaultDay(d));
  assert.deepEqual(semanaNueva('2026-12-14', 'variado').dias, semanaInicial('variado'));
  setModoInicial('variado');
});

test('menú económico (semana del hogar): ≥ 97 todos los días, proteínas ≤ 2, res o cerdo una vez, jueves con cerdo o pollo, sin atún, queso en el desayuno', async () => {
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  const { valorNotaDia } = await import('../public/js/core/score.js');
  const dias = si('economico');
  const cuenta = {};
  for (const d of D) {
    assert.ok(diaValido(dias[d], d, H), `${d} válido`);
    assert.ok(valorNotaDia(dias[d], d, H) >= 97, `${d}: ${valorNotaDia(dias[d], d, H).toFixed(2)}`);
    const p = dias[d].almuerzo.ranuras.proteina;
    cuenta[p] = (cuenta[p] || 0) + 1;
    assert.equal(dias[d].desayuno.proteina, 'huevos_queso');
    assert.ok(['leche', 'yogur_griego'].includes(dias[d].cena.base));
  }
  for (const [p, n] of Object.entries(cuenta)) assert.ok(n <= 2, `${p} ${n} veces`);
  // Pescado graso o semigraso al menos 2 días (omega-3 semanal cubierto).
  const de = (ids) => ids.reduce((s, id) => s + (cuenta[id] || 0), 0);
  assert.ok(de(['sardinas', 'trucha', 'salmon']) >= 2);
  assert.equal((cuenta.res || 0) + (cuenta.cerdo || 0), 1);
  assert.ok(!cuenta.atun);
  assert.ok(['cerdo', 'pechuga', 'pernil'].includes(dias.jue.almuerzo.ranuras.proteina));
  // Desayunos y cenas fijos: ninguna comida completa más de 2 veces por semana.
  for (const comida of ['desayuno', 'cena']) {
    const veces = {};
    for (const d of D) { const k = JSON.stringify(dias[d][comida]); veces[k] = (veces[k] || 0) + 1; }
    for (const n of Object.values(veces)) assert.ok(n <= 2, `${comida} repetido ${n} veces`);
  }
  assert.ok(!D.some((d) => ['fresa', 'mora'].includes(dias[d].cena.fruta)), 'sin frutas caras en la cena');
  assert.ok(!D.some((d) => dias[d].cena.cereal === 'avena_granola'), 'sin granola');
});

test('menú económico = copia exacta de la semana guardada por el hogar', async () => {
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  const { ECONOMICO } = await import('../public/js/data/economico.js');
  const dias = si('economico');
  for (const d of D) {
    for (const c of ['desayuno', 'cena']) for (const [r, o] of Object.entries(ECONOMICO[c][d])) assert.equal(dias[d][c][r], o, `${d} ${c}.${r}`);
    assert.equal(dias[d].almuerzo.plato, ECONOMICO.almuerzo[d].plato);
    for (const [r, o] of Object.entries(ECONOMICO.almuerzo[d].ranuras)) assert.equal(dias[d].almuerzo.ranuras[r], o, `${d} almuerzo.${r}`);
  }
});

test('menú muy económico: cada día y la semana ≥ 97, todos válidos, con topes de variedad, más barato que el económico', async () => {
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  const { valorNotaDia, notaSemana } = await import('../public/js/core/score.js');
  const { costoDia, cumpleVariedad } = await import('../tools/gen-muy-economico.mjs');
  const dias = si('muy_economico');
  assert.ok(cumpleVariedad(dias), 'topes de variedad');
  // Pescado graso al menos 2 días, con arveja o garbanzos.
  const pez = D.filter((d) => ['sardinas', 'trucha', 'salmon'].includes(dias[d].almuerzo.ranuras.proteina));
  assert.ok(pez.length >= 2, `pescado ${pez.length} días`);
  for (const d of pez) assert.ok(['arveja', 'garbanzos'].includes(dias[d].almuerzo.ranuras.legumbre), `${d}: pescado con ${dias[d].almuerzo.ranuras.legumbre}`);
  // Ninguna legumbre en días seguidos (tampoco de domingo al lunes siguiente).
  D.forEach((d, i) => {
    const l = dias[d].almuerzo.ranuras.legumbre;
    if (l !== 'sin_legumbre') assert.notEqual(l, dias[D[(i + 1) % 7]].almuerzo.ranuras.legumbre, `${d}: ${l} seguida`);
  });
  for (const d of D) {
    assert.ok(diaValido(dias[d], d, H), `${d} válido`);
    assert.ok(valorNotaDia(dias[d], d, H) >= 97, `${d}: ${valorNotaDia(dias[d], d, H).toFixed(2)}`);
  }
  assert.ok(notaSemana(dias, H).nota >= 97);
  const eco = si('economico');
  const costo = (w) => D.reduce((s, d) => s + costoDia(w[d], d, H), 0);
  assert.ok(costo(dias) < costo(eco));
});

test('la cena no lleva verdura en ningún menú (tazón lácteo con proteína)', async () => {
  const { semanaInicial: si, DIAS: D, ranurasDe } = await import('../public/js/core/menu.js');
  const { MUY_ECONOMICO } = await import('../public/js/data/muy-economico.js');
  const { ROTACION } = await import('../public/js/data/rotation.js');
  assert.equal(ROTACION.cena.verdura, undefined);
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = si(modo);
    for (const d of D) assert.ok(!ranurasDe('cena', dias[d]).some((r) => r.id === 'verdura'), `${modo} ${d}`);
  }
  for (const d of D) assert.equal(MUY_ECONOMICO.cena[d].verdura, undefined, d);
});

test('muy económico: verduras cocidas, sin ensalada cruda en ninguna comida', async () => {
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  const dias = si('muy_economico');
  for (const d of D) {
    for (const v of [dias[d].desayuno.verdura, dias[d].almuerzo.ranuras.verdura]) assert.notEqual(v, 'ensalada', d);
  }
});

test('repollo en una comida por día como mucho, en todos los menús iniciales', async () => {
  const { comidasConRepollo, TOPES } = await import('../tools/gen-muy-economico.mjs');
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  assert.equal(TOPES.repolloDia, 1);
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = si(modo);
    for (const d of D) assert.ok(comidasConRepollo(dias[d]) <= 1, `${modo} ${d}: ${comidasConRepollo(dias[d])} comidas con repollo`);
  }
});

test('muy económico práctico: una proteína en polvo por noche; legumbre y repollo nunca en el mismo almuerzo', async () => {
  const { semanaInicial: si, DIAS: D } = await import('../public/js/core/menu.js');
  const { conRepollo } = await import('../tools/gen-muy-economico.mjs');
  const dias = si('muy_economico');
  for (const d of D) {
    const polvos = [dias[d].cena.proteina, dias[d].cena.complemento].filter((x) => ['proteina_vegetal', 'bebida_proteica'].includes(x));
    assert.ok(polvos.length <= 1, `${d}: ${polvos}`);
    assert.ok(dias[d].almuerzo.ranuras.legumbre === 'sin_legumbre' || !conRepollo('almuerzo', dias[d]), d);
  }
});

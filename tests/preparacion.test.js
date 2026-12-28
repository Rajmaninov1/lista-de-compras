// Preparación del día de cocina y lista de la próxima semana (§15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, semanaInicial, aplicarCambio } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { agregar } from '../public/js/core/shopping.js';
import { planPreparacion, usoPorDia, textoDias } from '../public/js/core/preparacion.js';
import { semanaNueva, validarSemana, heredarCompras } from '../public/js/core/storage.js';
import * as S from '../public/js/core/state.js';

const H = HOGAR_POR_DEFECTO;

test('el uso por día suma lo mismo que la lista de compras', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    const porDia = usoPorDia(dias, H);
    const lista = agregar(dias, H);
    for (const [item, u] of Object.entries(porDia)) {
      const suma = Object.values(u).flatMap((c) => Object.values(c)).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(suma - lista[item].uso) < 1e-6, `${modo} ${item}`);
    }
  }
});

test('lotes: suman el uso de compra y cada día va a nevera, congelador o fresco', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    const p = planPreparacion(dias, H);
    const lista = agregar(dias, H);
    const porItem = {};
    for (const l of p.lotes) {
      assert.ok(Math.abs(l.nevera + l.congelador + l.fresco - l.total) < 1e-6, `${modo} ${l.clave}`);
      for (const i of l.items) porItem[i.item] = (porItem[i.item] || 0) + i.total;
    }
    for (const x of p.sinPrep) porItem[x.item] = (porItem[x.item] || 0) + x.total;
    for (const item of Object.keys(usoPorDia(dias, H))) {          // los suplementos no pasan por el menú
      if (lista[item].uso > 0.5) assert.ok(Math.abs((porItem[item] || 0) - lista[item].uso) < 1e-6, `${modo} ${item}`);
    }
  }
});

test('recetas digestivas: verduras cocidas, legumbres con remojo, arveja congelada al momento', () => {
  const p = planPreparacion(semanaInicial('muy_economico'), H);
  const lote = (item) => p.lotes.find((l) => l.items.some((i) => i.item === item) && l.receta !== 'tortilla');
  assert.equal(lote('repollo').receta, 'repollo_guisado');
  assert.equal(lote('garbanzos').receta, 'garbanzos');
  assert.equal(lote('arveja').R.cuando, 'dia');
  assert.ok(p.remojos.some((l) => l.receta === 'garbanzos'));
  assert.ok(!p.remojos.some((l) => l.receta === 'lentejas'));          // remojo corto, el mismo domingo
  for (const l of p.lotes) assert.ok(l.R.pasos.length && (l.R.cuando === 'dia' || l.R.digestion), l.clave);
  assert.equal(new Set(p.mezclas.map((m) => m.persona)).size, H.length); // frascos para cada persona
  // Una sola proteína en polvo por frasco (pedido del hogar)
  for (const m of p.mezclas) assert.equal(m.partes.filter((x) => ['proteina_vegetal', 'bebida_proteica'].includes(x.item)).length, 1);
});

test('plan del domingo: equipos sin solaparse, tus manos en una tarea a la vez, porcionar al final', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const { plan } = planPreparacion(semanaInicial(modo), H);
    const tareas = plan.tareas.filter((t) => t.id !== 'porcionar');
    const unico = (eq) => tareas.filter((t) => t.equipo === eq).sort((a, b) => a.inicio - b.inicio);
    for (const eq of ['instant', 'olla_presion', 'airfryer', 'sarten']) {
      const ts = unico(eq);
      for (let i = 1; i < ts.length; i++) assert.ok(ts[i].inicio >= ts[i - 1].fin, `${modo} ${eq}`);
    }
    const act = [...tareas].sort((a, b) => a.inicio - b.inicio);
    for (let i = 1; i < act.length; i++) assert.ok(act[i].inicio >= act[i - 1].inicio + act[i - 1].activo, `${modo} manos`);
    const ultima = plan.tareas[plan.tareas.length - 1];
    assert.equal(ultima.id, 'porcionar');
    assert.ok(ultima.inicio >= Math.max(...tareas.map((t) => t.fin)));
    assert.ok(plan.total >= 90 && plan.total <= 240, `${modo} ${plan.total} min`);
  }
});

test('recipientes: uno por persona y comida de lunes a sábado, con el lote repartido entero', () => {
  const p = planPreparacion(semanaInicial('muy_economico'), H);
  assert.ok(p.recipientes.every((r) => r.dia !== 'dom'));
  assert.ok(p.recipientes.filter((r) => r.dia === 'lun').every((r) => r.destino === 'nevera'));
  assert.ok(p.recipientes.filter((r) => r.dia === 'jue').every((r) => r.destino === 'congelador'));
  // Cada ingrediente reparte entre los recipientes como mucho sus dos lotes (lun–mié y jue–sáb);
  // lo del domingo se cocina ese día y no va en recipientes.
  const pct = {};
  for (const pt of p.recipientes.flatMap((r) => r.personas.flatMap((x) => x.partes))) pct[pt.nombre] = (pct[pt.nombre] || 0) + pt.pct;
  assert.ok(Object.keys(pct).length > 3);
  for (const [n, v] of Object.entries(pct)) assert.ok(v > 0 && v <= 2 + 1e-6, `${n}: ${v}`);
  // Agenda: la noche anterior a cada día congelado se pasa a la nevera
  for (const d of ['jue', 'vie', 'sab']) assert.match(p.agenda.find((a) => a.dia === d).noche, /congelador/);
  assert.equal(p.agenda.find((a) => a.dia === 'mar').noche, '');
});

test('casillas de Preparar: se guardan por semana y se descartan las viejas', async () => {
  const { cargarHechos, guardarHechos } = await import('../public/js/core/storage.js');
  const m = new Map();
  const store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  guardarHechos(store, '2026-12-21', { 'tarea:a': true }, ['2026-12-21', '2026-12-28']);
  guardarHechos(store, '2026-12-28', { 'tarea:b': true }, ['2026-12-21', '2026-12-28']);
  assert.deepEqual(cargarHechos(store, '2026-12-21'), { 'tarea:a': true });
  assert.deepEqual(cargarHechos(store, '2026-12-28'), { 'tarea:b': true });
  guardarHechos(store, '2027-01-04', {}, ['2026-12-28', '2027-01-04']);
  assert.deepEqual(cargarHechos(store, '2026-12-21'), {});
  assert.deepEqual(cargarHechos(store, '2026-12-28'), { 'tarea:b': true });
});

test('textoDias', () => {
  assert.equal(textoDias(['lun', 'mar', 'mie']), 'lun–mié');
  assert.equal(textoDias(['mar', 'sab']), 'mar y sáb');
  assert.equal(textoDias(['lun', 'mar', 'jue']), 'lun, mar y jue');
  assert.equal(textoDias([...DIAS]), 'lun–dom');
});

test('lo marcado en la lista de la próxima semana pasa a la semana nueva', () => {
  const vieja = semanaNueva('2026-12-21', 'muy_economico');
  let st = { config: { menuInicial: 'muy_economico', personas: [...H] }, semana: vieja, prefs: {} };
  st = S.marcarProxima(st, '2026-12-28', 'mango', 16);
  assert.deepEqual(st.semana.comprasProxima, { weekId: '2026-12-28', compras: { mango: 16 } });
  assert.deepEqual(st.semana.compras, {});
  // Se guarda y se lee
  const leida = validarSemana(JSON.parse(JSON.stringify(st.semana)), '2026-12-21', 'muy_economico');
  assert.deepEqual(leida.comprasProxima, st.semana.comprasProxima);
  // Al empezar la semana del 28: pasan a compras; otra semana no las hereda
  assert.deepEqual(heredarCompras(semanaNueva('2026-12-28', 'muy_economico'), leida).compras, { mango: 16 });
  assert.deepEqual(heredarCompras(semanaNueva('2027-01-04', 'muy_economico'), leida).compras, {});
  // Restablecer la semana vigente no borra lo de la próxima
  assert.deepEqual(S.restablecerSemana(st).semana.comprasProxima, st.semana.comprasProxima);
  assert.equal(S.desmarcarTodoProxima(st).semana.comprasProxima, null);
});

test('platos: cada comida tiene al menos un plato y usa o sirve al lado todos sus ingredientes', async () => {
  const { platosSemana } = await import('../public/js/core/platos.js');
  const { ROL } = await import('../public/js/data/platos.js');
  const { COMIDAS } = await import('../public/js/core/menu.js');
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const ps = platosSemana(semanaInicial(modo), H);
    assert.equal(ps.length, DIAS.length * COMIDAS.length, modo);
    for (const x of ps) {
      for (const i of x.items) assert.ok(ROL[i.item], `${modo} ${i.item} sin rol`);
      const cubiertos = new Set([...x.elegido.usados, ...x.elegido.alLado, 'aceite']);
      for (const i of x.items) assert.ok(cubiertos.has(i.item), `${modo} ${x.dia} ${x.comida} ${i.item}`);
    }
  }
});

test('platos: ejemplos de la vida real y variedad en la semana', async () => {
  const { opcionesPlato, platosSemana } = await import('../public/js/core/platos.js');
  const ids = (items) => opcionesPlato('desayuno', items).map((o) => o.plato.id);
  // Huevos, avena y repollo → crepes, tortitas de repollo o revueltos con kimchi
  const d = ids({ huevos: 500, avena: 200, repollo: 300 });
  for (const id of ['crepes_avena', 'okonomiyaki', 'revueltos_kimchi']) assert.ok(d.includes(id), id);
  assert.ok(!ids({ huevos: 500, arepa_maiz: 200 }).includes('crepes_avena'));   // sin avena no hay crepes
  // El sugerido no se repite dos días seguidos cuando hay alternativa
  const ps = platosSemana(semanaInicial('muy_economico'), H);
  for (const c of ['desayuno', 'almuerzo']) {
    const xs = ps.filter((x) => x.comida === c);
    for (let i = 1; i < xs.length; i++) {
      if (xs[i].opciones.length > 1) assert.notEqual(xs[i].elegido.plato.id, xs[i - 1].elegido.plato.id, `${c} ${xs[i].dia}`);
    }
  }
});

test('platos elegidos: cambian el lote del desayuno y una elección imposible se ignora', () => {
  // Los días se eligen según lo que lleva el menú de la semana (se regenera con los precios).
  const dias = semanaInicial('muy_economico');
  const base = planPreparacion(dias, H);
  const des = (pl, d) => pl.platos.find((x) => x.dia === d && x.comida === 'desayuno');
  const dM = DIAS.find((d) => des(base, d).elegido.plato.id !== 'muffins_huevo' && des(base, d).opciones.some((o) => o.plato.id === 'muffins_huevo'));
  assert.ok(dM, 'algún desayuno admite muffins de huevo sin tenerlos elegidos');
  const dOtro = DIAS.find((d) => d !== dM);
  const p = planPreparacion(dias, H, { [`${dM}.desayuno`]: 'muffins_huevo', [`${dOtro}.desayuno`]: 'pasta_salsa' });
  assert.equal(des(p, dM).elegido.plato.id, 'muffins_huevo');
  const soloM = planPreparacion(dias, H, { [`${dM}.desayuno`]: 'muffins_huevo' });
  assert.equal(des(p, dOtro).elegido.plato.id, des(soloM, dOtro).elegido.plato.id);   // imposible: se ignora
  const lote = p.lotes.find((l) => l.clave === 'desayuno:muffins_huevo');
  assert.equal(lote.R.nombre, 'Muffins de huevo y verduras');
  assert.equal(lote.R.equipo, 'airfryer');
  assert.ok(p.plan.tareas.some((t) => t.clave === 'desayuno:muffins_huevo' && t.equipo === 'airfryer'));
  // Un desayuno al momento (revueltos con repollo) sale del plan del domingo y de los recipientes
  const dK = DIAS.find((d) => des(base, d).opciones.some((o) => o.plato.id === 'revueltos_kimchi'));
  assert.ok(dK, 'algún desayuno con repollo admite revueltos');
  const q = planPreparacion(dias, H, { [`${dK}.desayuno`]: 'revueltos_kimchi' });
  assert.ok(!q.plan.tareas.some((t) => t.clave === 'desayuno:revueltos_kimchi'));
  const partes = q.recipientes.filter((r) => r.dia === dK && r.comida === 'desayuno').flatMap((r) => r.personas.flatMap((x) => x.partes));
  assert.ok(partes.every((pt) => !/revueltos/i.test(pt.nombre)));
  assert.ok(q.agenda.find((a) => a.dia === dK).mismoDia.some((t) => /revueltos/i.test(t)));
});

test('platos elegidos: se guardan por semana', async () => {
  const { cargarPlatos, guardarPlatos } = await import('../public/js/core/storage.js');
  const m = new Map();
  const store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  guardarPlatos(store, '2026-12-28', { 'lun.desayuno': 'crepes_avena', x: 5 }, ['2026-12-28']);
  assert.deepEqual(cargarPlatos(store, '2026-12-28'), { 'lun.desayuno': 'crepes_avena' });
  assert.deepEqual(cargarPlatos(store, '2027-01-04'), {});
});

test('platos: variedad suficiente en cada menú', async () => {
  const { platosSemana } = await import('../public/js/core/platos.js');
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const ps = platosSemana(semanaInicial(modo), H);
    assert.ok(ps.every((x) => x.opciones.length >= 3), modo);                 // siempre hay varias opciones
    assert.ok(new Set(ps.map((x) => x.elegido.plato.id)).size >= 12, modo);   // la semana sugerida no se repite tanto
  }
});

test('desayuno: un lote por plato; huevos cocidos de una vez, los demás una tanda por día', () => {
  const dias = semanaInicial('muy_economico');
  for (const d of ['lun', 'mar', 'mie']) dias[d] = aplicarCambio(dias[d], { comida: 'desayuno', ranura: 'pan', opcion: 'arepa_maiz' });
  const el = Object.fromEntries(['lun', 'mar', 'mie'].map((d) => [`${d}.desayuno`, 'huevos_duros_hogao']));  // días con arepa
  const p = planPreparacion(dias, H, el);
  const lote = p.lotes.find((l) => l.clave === 'desayuno:huevos_duros_hogao');
  for (const d of ['lun', 'mar', 'mie']) assert.ok(lote.dias.includes(d), d);
  assert.equal(p.plan.tareas.filter((t) => t.clave === lote.clave).length, 1);
  assert.equal(p.plan.tareas.find((t) => t.clave === lote.clave).equipo, 'instant');
  const tortilla = planPreparacion(dias, H, Object.fromEntries(['lun', 'mar'].map((d) => [`${d}.desayuno`, 'tortilla_horno'])));
  assert.equal(tortilla.plan.tareas.filter((t) => t.clave === 'desayuno:tortilla_horno').length, 2);
  for (const d of lote.dias) assert.ok(lote.porDiaItems[d].some((i) => i.item === 'huevos'));
});

test('sazones: rotan por día sin repetir el de ayer y dejan una lista de despensa', async () => {
  const { platosSemana, despensaSazones } = await import('../public/js/core/platos.js');
  const ps = platosSemana(semanaInicial('muy_economico'), H);
  for (const comida of ['desayuno', 'almuerzo', 'cena']) {
    const xs = ps.filter((x) => x.comida === comida);
    assert.ok(xs.every((x) => x.sazon?.nombre && x.sazon.como), comida);
    for (let i = 1; i < xs.length; i++) assert.notEqual(xs[i].sazon.id, xs[i - 1].sazon.id, `${comida} ${xs[i].dia}`);
  }
  const despensa = despensaSazones(ps);
  assert.ok(despensa.includes('comino') && despensa.length >= 8);
});

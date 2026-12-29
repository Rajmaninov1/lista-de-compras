// T13 Calificación (§7A).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUTRIENTS } from '../public/js/data/nutrients.js';
import { subpuntaje, notaPersona, listas, mostrar, notaDia, notaSemana, plantasSemana } from '../public/js/core/score.js';
import { vacio, aporteSuplementos, nutrientesComida, nutrientesDia } from '../public/js/core/nutrition.js';
import { umbrales } from '../public/js/core/thresholds.js';
import { SAL_COCINA } from '../public/js/data/targets.js';
import { DIAS, COMIDAS, semanaInicial } from '../public/js/core/menu.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';

const N = Object.fromEntries(NUTRIENTS.map((n) => [n.id, n]));
const v = (o) => ({ ...vacio(), kcal: 2000, ...o });

test('subpuntajes en sus bordes', () => {
  // mínimo: exactamente en la meta
  assert.equal(subpuntaje(N.hierro, v({ hierro: 18 }), 'M', 1230).s, 1);
  assert.equal(subpuntaje(N.hierro, v({ hierro: 9 }), 'M', 1230).s, 0.5);
  // UL + ε
  const ul = subpuntaje(N.hierro, v({ hierro: 45 + 4.5 }), 'M', 1230);
  assert.ok(Math.abs(ul.s - 0.9) < 1e-9 && ul.dir === 'alto');
  assert.equal(subpuntaje(N.hierro, v({ hierro: 45 }), 'M', 1230).s, 1);
  // rango ± 1 punto porcentual (grasa ideal 25–33 % con 2.000 kcal → 9·g/2000)
  const g = (pctx) => (pctx / 100) * 2000 / 9;
  assert.equal(subpuntaje(N.grasa_rango, v({ grasa: g(33) }), 'H', 2000).s, 1);
  assert.equal(subpuntaje(N.grasa_rango, v({ grasa: g(25) }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.grasa_rango, v({ grasa: g(34) }), 'H', 2000).s - (1 - 1 / 15)) < 1e-9);
  assert.ok(Math.abs(subpuntaje(N.grasa_rango, v({ grasa: g(24) }), 'H', 2000).s - (1 - 1 / 15)) < 1e-9);
  // kcal al 5 % y al 25 %
  assert.equal(subpuntaje(N.kcal, v({ kcal: 1900 }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.kcal, v({ kcal: 1500 }), 'H', 2000).s) < 1e-9);
  // máximo absoluto
  assert.equal(subpuntaje(N.sodio, v({ sodio: 2300 }), 'H', 2000).s, 1);
  assert.ok(Math.abs(subpuntaje(N.sodio, v({ sodio: 3450 }), 'H', 2000).s - 0.5) < 1e-9);
});

test('redondeo y letra se calculan sobre el número mostrado', () => {
  assert.deepEqual(mostrar(89.4), { numero: 89, letra: 'B' });
  assert.deepEqual(mostrar(89.5), { numero: 90, letra: 'A' });
  assert.deepEqual(mostrar(79.5), { numero: 80, letra: 'B' });
  assert.deepEqual(mostrar(79.49), { numero: 79, letra: 'C' });
  assert.deepEqual(mostrar(70), { numero: 70, letra: 'C' });
  assert.deepEqual(mostrar(60), { numero: 60, letra: 'D' });
  assert.deepEqual(mostrar(59.4), { numero: 59, letra: 'E' });
});

test('listas: energía por dirección y umbral del 7 %, sin duplicados, límites 3 y 2', () => {
  const pH = { genero: 'H', kcal: 2000 };
  const bajo = notaPersona(v({ kcal: 1800 }), pH).subs; // −10 %
  const leve = notaPersona(v({ kcal: 1900 }), pH).subs; // −5 %
  const alto = notaPersona(v({ kcal: 2200 }), pH).subs; // +10 %
  assert.ok(listas([bajo], 30).bajo.includes('energía'));
  assert.ok(!listas([leve], 30).bajo.includes('energía'));
  const ambas = listas([bajo, alto], 30);
  assert.ok(ambas.bajo.includes('energía') && ambas.alto.includes('energía'));
  const l = listas([bajo], 3);
  assert.ok(l.bajo.length <= 3);
  assert.equal(new Set(l.bajo).size, l.bajo.length);
  assert.equal(l.bajo.filter((x) => x === 'proteína').length, l.bajo.includes('proteína') ? 1 : 0);
});

test('el suplemento de vitamina C suma; la creatina no suma', () => {
  const a = aporteSuplementos({ suplementos: true });
  assert.equal(a.vitC, 150);
  assert.equal(Object.entries(a).filter(([, x]) => x > 0).length, 1);
  assert.equal(aporteSuplementos({ suplementos: false }).vitC, 0);
});

test('semana por persona = media de sus notas diarias combinada con el omega-3 y la variedad de la semana', () => {
  const sem = notaSemana(semanaInicial('variado'), HOGAR_POR_DEFECTO);
  const p0 = sem.notasDia.reduce((s, x) => s + x.personas[0].nota, 0) / 7;
  const o3 = sem.personas[0].subs.find((x) => x.id === 'omega3');
  const va = sem.personas[0].subs.find((x) => x.id === 'variedad');
  const esperado = ((p0 / 100) * 40.5 + o3.peso * o3.s + va.peso * va.s) / (40.5 + o3.peso + va.peso) * 100;
  assert.ok(Math.abs(sem.personas[0].nutricion - ((p0 / 100) * 40.5 + o3.peso * o3.s) / (40.5 + o3.peso) * 100) < 1e-9);
  assert.ok(Math.abs(sem.personas[0].nota - esperado) < 1e-9);
  const media = sem.personas.reduce((s, x) => s + x.nota, 0) / sem.personas.length;
  assert.ok(Math.abs(sem.nota - media) < 1e-9);
  assert.ok(sem.bajo.length <= 3);
  for (const d of DIAS) assert.ok(notaDia(semanaInicial('variado')[d], d, HOGAR_POR_DEFECTO).nota >= 70);
});

test('omega-3: no cuenta en el día y sí en la semana (media semanal ≥ 250 mg/día)', async () => {
  const { aplicarCambio: ap, DIAS: D } = await import('../public/js/core/menu.js');
  const { notaSemana, valorNotaDia } = await import('../public/js/core/score.js');
  const { hogarPorDefecto } = await import('../public/js/core/household.js');
  const H = hogarPorDefecto();
  const conPescado = semanaInicial('economico');
  // Misma semana sin pescado graso: sardinas, trucha y salmón pasan a pollo.
  const sinPescado = Object.fromEntries(D.map((d) => {
    const p = conPescado[d].almuerzo.ranuras.proteina;
    return [d, ['sardinas', 'trucha', 'salmon'].includes(p) ? ap(conPescado[d], { comida: 'almuerzo', ranura: 'proteina', opcion: 'pechuga' }) : conPescado[d]];
  }));
  const a = notaSemana(conPescado, H); const b = notaSemana(sinPescado, H);
  assert.ok(a.nota > b.nota + 1, `${a.nota} vs ${b.nota}`);
  assert.ok(b.bajo.includes('omega-3 (EPA y DHA)'));
  assert.ok(!a.bajo.includes('omega-3 (EPA y DHA)'));
  // La nota del día no depende del omega-3 (un día sin pescado no cambia).
  const igual = D.find((d) => conPescado[d] === sinPescado[d]);
  assert.equal(valorNotaDia(conPescado[igual], igual, H), valorNotaDia(sinPescado[igual], igual, H));
});

test('detalle de «Bajo en / Alto en»: desviación porcentual respecto a la meta o al límite', async () => {
  const { notaDia } = await import('../public/js/core/score.js');
  const { defaultDay } = await import('../public/js/core/menu.js');
  const N = Object.fromEntries((await import('../public/js/data/nutrients.js')).NUTRIENTS.map((n) => [n.id, n]));
  const r = notaDia(defaultDay('dom'), 'dom', HOGAR_POR_DEFECTO);
  assert.deepEqual(r.bajoDet.map((x) => x.nombre), r.bajo);
  for (const x of r.bajoDet) assert.ok(x.desv < 0 && x.desv >= -1, `${x.nombre} ${x.desv}`);
  // En un nutriente con mínimo, la desviación es lo que falta de la meta: s − 1 (43 % → −57 %).
  const m = r.personas.find((p) => p.bajoDet.length);
  const d = m.bajoDet[0];
  const sub = m.subs.find((x) => N[x.id]?.nombre === d.nombre);
  assert.ok(sub && Math.abs(d.desv - (sub.s - 1)) < 1e-9, `${d.nombre}: ${d.desv} vs ${sub?.s - 1}`);
  // Un máximo superado da desviación positiva
  const { subpuntaje } = await import('../public/js/core/score.js');
  assert.ok(Math.abs(subpuntaje(N.sodio, { sodio: 2760, kcal: 2000 }, 'H', 2000).desv - 0.2) < 1e-9);
});

test('todo lo que sale en «Bajo en / Alto en» del hogar aparece en alguna persona', async () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const w = semanaInicial(modo);
    const revisar = (r, donde) => {
      const enPersonas = new Set(r.personas.flatMap((p) => p.bajo.concat(p.alto)));
      for (const x of r.bajo.concat(r.alto)) assert.ok(enPersonas.has(x), `${modo} ${donde}: ${x} solo en la línea general`);
    };
    for (const d of DIAS) revisar(notaDia(w[d], d, HOGAR_POR_DEFECTO), d);
    revisar(notaSemana(w, HOGAR_POR_DEFECTO), 'semana');
  }
});

test('variedad de plantas: cuenta especies distintas de la semana, no presentaciones', () => {
  const igual = Object.fromEntries(DIAS.map((d) => [d, semanaInicial('variado').lun]));
  const una = plantasSemana(igual);
  assert.ok(una.size < plantasSemana(semanaInicial('variado')).size);
  assert.ok(![...una].some((x) => ['aceite', 'bebida_proteica', 'arroz_blanco', 'granola'].includes(x)));
  assert.ok(notaSemana(igual, HOGAR_POR_DEFECTO).bajo.includes('variedad de plantas'));
});

test('metas por edad: hierro, calcio, vitamina D y B6', () => {
  const s = (id, val, genero, edad) => subpuntaje(N[id], v(val), genero, 1500, edad).s;
  assert.equal(s('hierro', { hierro: 9 }, 'M', '51-70'), 1);
  assert.equal(s('hierro', { hierro: 9 }, 'M', '19-50'), 0.5);
  assert.ok(Math.abs(s('calcio', { calcio: 1000 }, 'M', '51-70') - 1000 / 1200) < 1e-9);
  assert.equal(s('calcio', { calcio: 1000 }, 'H', '51-70'), 1);
  assert.equal(s('vitD', { vitD: 15 }, 'H', '71+'), 0.75);
  assert.ok(s('calcio', { calcio: 2200 }, 'H', '51-70') < 1, 'el máximo de calcio baja a 2.000 mg');
  const min = (genero, edad) => umbrales({ genero, kcal: 1500, edad, suplementos: false }).min;
  assert.ok(Math.abs(min('M', '71+').hierro - 7.2) < 1e-9);
  assert.ok(Math.abs(min('M', '51-70').calcio - 1080) < 1e-9);
  assert.ok(Math.abs(min('M').calcio - 900) < 1e-9);
});

test('el sodio del día incluye la sal de cocina', () => {
  const day = semanaInicial('variado').lun;
  const p = HOGAR_POR_DEFECTO[0];
  const comidas = COMIDAS.reduce((x, c) => x + nutrientesComida(c, day, 'lun', p).sodio, 0);
  assert.ok(Math.abs(nutrientesDia(day, 'lun', p).sodio - comidas - SAL_COCINA.sodioMg) < 1e-9);
});

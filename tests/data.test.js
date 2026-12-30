// T1 Datos (§11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, FOOD, NUTRIENT_KEYS, DECLARADOS_ETIQUETA, gramos } from '../public/js/data/foods.js';
import { FOODS as BASE } from '../public/js/data/foods-base.js';
import { ITEM } from '../public/js/data/purchase.js';
import { NUTRIENTS } from '../public/js/data/nutrients.js';
import { DESAYUNO } from '../public/js/data/breakfast.js';
import { CENA } from '../public/js/data/dinner.js';
import { PLATOS, DIA_PLATO, PLATO } from '../public/js/data/lunches.js';
import { buscarOpcion } from '../public/js/core/menu.js';

const COMIDAS = [
  ['desayuno', DESAYUNO.ranuras],
  ['cena', CENA.ranuras],
  ...PLATOS.map((p) => [`almuerzo:${p.id}`, p.ranuras]),
];
const todasLasOpciones = COMIDAS.flatMap(([c, rs]) => rs.flatMap((r) => r.opciones.map((o) => ({ c, r, o }))));

test('ids referenciados existen y cada ranura tiene su opción por defecto', () => {
  for (const { c, r, o } of todasLasOpciones) {
    for (const it of o.items) assert.ok(FOOD[it.food], `${c}.${r.id}.${o.id}: alimento ${it.food}`);
  }
  for (const [c, rs] of COMIDAS) {
    for (const r of rs) assert.ok(buscarOpcion(r, r.porDefecto), `${c}.${r.id} sin opción por defecto`);
  }
  for (const pid of Object.values(DIA_PLATO)) assert.ok(PLATO[pid]);
});

test('alimentos: rol, forma, granularidad e ítem de compra válidos', () => {
  for (const f of FOODS) {
    assert.ok(['fijo', 'proteico', 'energetico'].includes(f.rol), f.id);
    assert.ok(['cocido', 'crudo', 'seco', 'liquido'].includes(f.forma), f.id);
    assert.ok([0.5, 1, 5].includes(f.gran), f.id);
    if (f.compra.partes) {
      // Mezclas: partes con ítem por peso, fracciones que suman 1 y factor de limpieza ≥ 1.
      const suma = f.compra.partes.reduce((s, p) => s + p.frac, 0);
      assert.ok(Math.abs(suma - 1) < 1e-9, `${f.id}: fracciones suman ${suma}`);
      for (const p of f.compra.partes) {
        assert.ok(['peso', 'paquete'].includes(ITEM[p.item]?.modo), `${f.id}: ítem ${p.item}`);
        assert.ok((p.factor ?? 1) >= 1 && (p.factor ?? 1) <= 2, `${f.id}: factor ${p.factor}`);
      }
      assert.equal(f.compra.partes.length, f.fuente.mezcla.length, `${f.id}: una parte por componente`);
      continue;
    }
    assert.ok(ITEM[f.compra.item], `${f.id}: ítem ${f.compra.item}`);
    if (ITEM[f.compra.item].modo === 'unidad') {
      assert.ok(f.gPorUnidad > 0 || (f.id === 'banano' && f.tamanos), `${f.id}: falta gPorUnidad`);
    }
    if (f.tamanos) assert.equal(f.id, 'banano');
  }
});

const SEMILLAS = new Set(['bebida_almendras', 'almendras', 'mani', 'semillas_girasol', 'semillas_calabaza', 'chia', 'linaza', 'ajonjoli']);
test('regla única de granularidad (§6.7)', () => {
  const usos = new Map();
  for (const { o } of todasLasOpciones) {
    for (const it of o.items) {
      const u = usos.get(it.food) || { unidades: false, min: Infinity };
      if (it.q.u !== undefined) u.unidades = true;
      else if (it.q.g > 0) u.min = Math.min(u.min, it.q.g);
      usos.set(it.food, u);
    }
  }
  for (const [id, u] of usos) {
    // Frutos secos, semillas y la bebida de almendras en polvo se pesan de a gramo (cucharadas o puñados).
    const esperado = u.unidades ? 0.5 : (id === 'aceite' || SEMILLAS.has(id) || u.min < 20) ? 1 : 5;
    assert.equal(FOOD[id].gran, esperado, `${id}: gran ${FOOD[id].gran}, esperado ${esperado}`);
  }
});

test('toda comida tiene algún ingrediente energético en cualquier selección (E > 0)', () => {
  for (const [c, rs] of COMIDAS) {
    const siempre = rs.some((r) => r.opciones.every((o) => !o.vacia && o.items.some((it) => FOOD[it.food].rol === 'energetico'
      && (gramos(FOOD[it.food], it.q) > 0 || o.items.some((x) => FOOD[x.food].rol === 'energetico' && gramos(FOOD[x.food], x.q) > 0)))));
    assert.ok(siempre, `${c}: alguna selección queda sin energéticos`);
  }
});

test('opciones no vacías tienen una porción de referencia > 0; las vacías no tienen ítems', () => {
  for (const { c, r, o } of todasLasOpciones) {
    if (o.vacia) { assert.equal(o.items.length, 0); continue; }
    assert.ok(o.items.some((it) => gramos(FOOD[it.food], it.q) > 0), `${c}.${r.id}.${o.id} sin cantidad`);
    for (const it of o.items) assert.ok(it.q && !('H' in it) && !('M' in it), `${c}.${r.id}.${o.id}: porción única`);
  }
  for (const [c, rs] of COMIDAS) {
    for (const r of rs) if (r.editable !== false) assert.ok(r.opciones.some((o) => !o.vacia), `${c}.${r.id}`);
  }
});

test('nombres sin cebolla, ajo ni palabras de preparación', () => {
  const PROHIBIDO = /\b(cebolla|ajo)\b/i;
  const PREP = /(plancha|asad|vapor|revuelt|desmechad|frit|horne|cocid)/i;
  const nombres = [
    ...FOODS.map((f) => f.nombre), ...Object.values(ITEM).map((i) => i.nombre),
    ...todasLasOpciones.map(({ o }) => o.nombre), ...PLATOS.map((p) => p.nombre),
    ...COMIDAS.flatMap(([, rs]) => rs.map((r) => r.etiqueta)),
  ];
  for (const n of nombres) {
    assert.ok(!PROHIBIDO.test(n), `nombre con cebolla/ajo: ${n}`);
    assert.ok(!PREP.test(n), `nombre con preparación: ${n}`);
  }
  assert.ok(!PROHIBIDO.test('Ajonjolí'));
});

test('30 nutrientes numéricos ≥ 0 en cada alimento (28 + omega-3 EPA+DHA + ALA)', () => {
  assert.equal(NUTRIENT_KEYS.length, 30);
  for (const f of FOODS) {
    for (const k of NUTRIENT_KEYS) {
      assert.ok(typeof f.por100[k] === 'number' && f.por100[k] >= 0 && Number.isFinite(f.por100[k]), `${f.id}.${k}`);
    }
  }
});

test('origen de los datos: fuente, análogos y estimados (§5.5)', () => {
  for (const b of BASE) {
    const f = FOOD[b.id];
    const src = b.fuente;
    if (src.etiqueta) {
      assert.ok(src.analogoFdc && src.analogoDesc, b.id);
      assert.ok(f.masaAnalogo <= src.etiqueta.porcion, `${b.id}: masa implícita ${f.masaAnalogo}`);
      for (const k of f.estimados) assert.ok(!DECLARADOS_ETIQUETA.includes(k), `${b.id}: ${k} declarado y estimado`);
    } else if (src.mezcla) {
      assert.ok(src.mezcla.length >= 2 && src.mezcla.every((m) => m.fdc && m.desc), b.id);
      const completables = new Set(src.mezcla.flatMap((m) => Object.keys(m.completar || {})));
      for (const k of f.estimados) assert.ok(completables.has(k), `${b.id}: estimado ${k} sin completar`);
    } else {
      assert.ok(src.fdc && src.desc, b.id);
      for (const k of f.estimados) assert.ok(src.completar?.[k], `${b.id}: estimado ${k} sin completar`);
    }
  }
});

test('productos de marca reproducen su etiqueta en los nutrientes declarados', () => {
  for (const b of BASE.filter((x) => x.fuente.etiqueta)) {
    const et = b.fuente.etiqueta;
    // Todo lo que trae la etiqueta (los 11 básicos y lo que añada un producto fortificado) manda.
    const declarados = NUTRIENT_KEYS.filter((k) => et[k] !== undefined);
    for (const k of DECLARADOS_ETIQUETA) assert.ok(declarados.includes(k), `${b.id}: falta ${k} en la etiqueta`);
    for (const k of declarados) {
      const porPorcion = (FOOD[b.id].por100[k] * et.porcion) / 100;
      const tol = Math.max(1e-9, Math.abs(et[k]) * 1e-9);
      assert.ok(Math.abs(porPorcion - et[k]) <= tol, `${b.id}.${k}: ${porPorcion} ≠ ${et[k]}`);
    }
    assert.equal(FOOD[b.id].por100.azLibre, 0);
    // Vitamina D y B12 solo si la etiqueta las declara (fortificación); si no, 0.
    if (et.vitD === undefined) assert.equal(FOOD[b.id].por100.vitD, 0);
    if (et.b12 === undefined) assert.equal(FOOD[b.id].por100.b12, 0);
  }
});

// Excepciones anotadas a la coherencia energética: USDA usa factores específicos en
// alimentos con mucha agua o fibra (champiñón 22 kcal; cacao en polvo 228 kcal con 37 g de fibra).
const EXCEPCIONES_ATWATER = new Set(['champinon', 'cacao']);

test('coherencia energética (±15 %) salvo excepciones anotadas', () => {
  for (const f of FOODS) {
    if (EXCEPCIONES_ATWATER.has(f.id)) continue;
    const v = f.por100;
    const est = 4 * v.prot + 4 * (v.carb - v.fibra) + 2 * v.fibra + 9 * v.grasa;
    assert.ok(Math.abs(est - v.kcal) <= 0.15 * v.kcal + 1, `${f.id}: ${est.toFixed(0)} vs ${v.kcal}`);
  }
});

test('rangos plausibles por nutriente (detecta errores de unidad)', () => {
  const MAX = { vitC: 300, hierro: 30, calcio: 2500, sodio: 2000, vitA: 2000, kcal: 900, prot: 100, folato: 700 };
  // Productos fortificados: la etiqueta declara más de lo habitual en un alimento.
  const EXCEPCIONES = { 'bebida_proteica.vitA': 2300 }; // 680 µg de vitamina A por porción de 30 g
  for (const f of FOODS) {
    for (const [k, m] of Object.entries(MAX)) assert.ok(f.por100[k] <= (EXCEPCIONES[`${f.id}.${k}`] ?? m), `${f.id}.${k} = ${f.por100[k]}`);
  }
});

test('nutrients.js cubre los nutrientes de la calificación con pesos > 0', () => {
  const claves = new Set(NUTRIENTS.map((n) => n.clave));
  for (const k of NUTRIENT_KEYS) if (k !== 'b12' || true) assert.ok(claves.has(k) || k === 'kcal', `falta ${k}`);
  assert.ok(NUTRIENTS.every((n) => n.peso > 0));
  // Pesos diarios (40,5 con el ALA); el omega-3 EPA+DHA se califica aparte, en la semana.
  const total = NUTRIENTS.filter((n) => !n.semanal).reduce((s, n) => s + n.peso, 0);
  assert.ok(Math.abs(total - 40.5) < 1e-9, `suma de pesos ${total}`);
  assert.deepEqual(NUTRIENTS.filter((n) => n.semanal).map((n) => n.id), ['omega3']);
});

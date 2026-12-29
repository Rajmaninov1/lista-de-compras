// Precios del menú muy económico con el SIPSA del DANE (§14.8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PRECIOS, precioVigente, MARGEN_TIENDA, SIPSA_ACTUAL, GRAMOS_POR_UNIDAD_SIPSA } from '../tools/precios.mjs';
import { PRECIOS_INFO } from '../public/js/data/precios-info.js';

const sem = (productos) => ({ productos });
const v = (producto, bucaramanga, nacional) => ({ producto, bucaramanga, nacional });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('boletín presente, con variedades por ítem y la cita al DANE', () => {
  const s = SIPSA_ACTUAL;
  assert.ok(s && s.semana && s.ciudad === 'Bucaramanga');
  assert.ok(Object.keys(s.productos).length >= 40);
  for (const [item, p] of Object.entries(s.productos)) {
    assert.ok(p.variantes.length >= 1, item);
    for (const x of p.variantes) assert.ok(x.nacional > 0, `${item} ${x.producto}`);
  }
  assert.equal(PRECIOS_INFO.fuente, 'DANE, SIPSA');
  assert.equal(PRECIOS_INFO.semana, s.semana);
  assert.match(readFileSync(new URL('../tools/sipsa.py', import.meta.url), 'utf8'), /Fuente: DANE, SIPSA/);
});

test('ítem del SIPSA: precio mayorista de Bucaramanga × margen, aunque haya precio del hogar', () => {
  const act = sem({ tomate: { unidad: 'kg', variantes: [v('Tomate chonto', null, 4000), v('Tomate Riogrande', 3000, 3500)] } });
  assert.equal(PRECIOS.tomate[1], 'u');
  cerca(precioVigente('tomate', act), 3000 / 1000 * MARGEN_TIENDA);
  // Sin Bucaramanga en ninguna variedad: mediana nacional de la primera
  const nac = sem({ tomate: { unidad: 'kg', variantes: [v('Tomate chonto', null, 4000), v('Tomate Riogrande', null, 3500)] } });
  cerca(precioVigente('tomate', nac), 4000 / 1000 * MARGEN_TIENDA);
});

test('conversiones: huevo por unidad, conservas escurridas', () => {
  const act = sem({
    huevos: { unidad: 'unidad', variantes: [v('Huevo rojo A', 520, 540)] },
    sardinas: { unidad: 'kg', variantes: [v('Sardinas en lata', 18000, 18000)] },
  });
  cerca(precioVigente('huevos', act), 520 / 52 * MARGEN_TIENDA);
  cerca(precioVigente('sardinas', act), 18000 / GRAMOS_POR_UNIDAD_SIPSA.sardinas * MARGEN_TIENDA);
});

test('ítems fuera del SIPSA o sin boletín: precio de la tabla', () => {
  assert.equal(SIPSA_ACTUAL.productos.proteina_vegetal, undefined);
  assert.equal(SIPSA_ACTUAL.productos.arepa_maiz, undefined);
  assert.equal(precioVigente('proteina_vegetal'), PRECIOS.proteina_vegetal[0]);
  assert.equal(precioVigente('tomate', null), PRECIOS.tomate[0]);
  assert.throws(() => precioVigente('no_existe', null));
});

const conPython = spawnSync('python3', ['--version']).status === 0;
test('sipsa.py: fecha del boletín, aviso por precios viejos, error de captura y salto semanal', { skip: !conPython }, () => {
  const guion = `
import sys, datetime
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
import sipsa as s
assert s.fin_semana('19 al 24 de diciembre de 2026') == datetime.date(2026, 12, 24)
assert s.fin_semana('26 de diciembre de 2026 al 1 de enero de 2027') == datetime.date(2027, 1, 1)
assert s.fin_semana('') is None
assert s.codigo_por_edad('19 al 24 de diciembre de 2026', datetime.date(2027, 1, 7)) == 0
assert s.codigo_por_edad('19 al 24 de diciembre de 2026', datetime.date(2027, 1, 8)) == 1
p = s.precios({'Repollo blanco': {'Bucaramanga, Centroabastos': 90000.0, 'Cali': 1500.0, 'Cúcuta': 1600.0}})
assert p['repollo']['variantes'][0]['bucaramanga'] is None
x = lambda v: {'tomate': {'variantes': [{'bucaramanga': v, 'nacional': 3000}]}}
assert len(s.saltos(x(3000), x(5000))) == 1 and s.saltos(x(3000), x(4000)) == []
`;
  const r = spawnSync('python3', ['-c', guion, fileURLToPath(new URL('../tools', import.meta.url))], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

// Precios del menú muy económico con el SIPSA del DANE (§14.8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRECIOS, precioVigente, MARGEN_TIENDA, SIPSA_ACTUAL, SIPSA_BASE } from '../tools/gen-muy-economico.mjs';
import { PRECIOS_INFO } from '../public/js/data/precios-info.js';

const sem = (productos) => ({ productos });
const v = (producto, bucaramanga, nacional) => ({ producto, bucaramanga, nacional });

test('boletín y referencia presentes, con variedades por ítem', () => {
  for (const s of [SIPSA_ACTUAL, SIPSA_BASE]) {
    assert.ok(s && s.semana && s.ciudad === 'Bucaramanga');
    assert.ok(Object.keys(s.productos).length >= 40);
    for (const [item, p] of Object.entries(s.productos)) {
      assert.ok(p.variantes.length >= 1, item);
      for (const x of p.variantes) assert.ok(x.nacional > 0, `${item} ${x.producto}`);
    }
  }
  assert.equal(PRECIOS_INFO.fuente, 'DANE, SIPSA');
  assert.equal(PRECIOS_INFO.semana, SIPSA_ACTUAL.semana);
  const citado = readFileSync(new URL('../tools/sipsa.py', import.meta.url), 'utf8');
  assert.match(citado, /Fuente: DANE, SIPSA/);
});

test('precio del hogar ajustado por la variación del SIPSA (misma variedad y mercado)', () => {
  const base = sem({ tomate: { unidad: 'kg', variantes: [v('Tomate chonto', null, 4000), v('Tomate Riogrande', 3000, 3500)] } });
  const sube = sem({ tomate: { unidad: 'kg', variantes: [v('Tomate chonto', null, 4400), v('Tomate Riogrande', 3300, 3500)] } });
  // Bucaramanga tiene prioridad: Riogrande sube 10 % → el precio del hogar sube 10 %
  assert.ok(Math.abs(precioVigente('tomate', sube, base) - PRECIOS.tomate[0] * 1.1) < 1e-9);
  // Misma semana: precio del hogar sin cambios
  assert.ok(Math.abs(precioVigente('tomate', base, base) - PRECIOS.tomate[0]) < 1e-9);
  // Sin Bucaramanga en una de las semanas: mediana nacional de la misma variedad
  const sinBga = sem({ tomate: { unidad: 'kg', variantes: [v('Tomate chonto', null, 3600)] } });
  assert.ok(Math.abs(precioVigente('tomate', sinBga, base) - PRECIOS.tomate[0] * 0.9) < 1e-9);
});

test('sin precio del hogar: mayorista de la semana × margen de tienda; huevos por unidad', () => {
  const act = sem({
    repollo: { unidad: 'kg', variantes: [v('Repollo blanco', 1200, 1300)] },
    huevos: { unidad: 'unidad', variantes: [v('Huevo rojo A', 520, 540)] },
  });
  assert.equal(PRECIOS.repollo[1], 'e');
  assert.ok(Math.abs(precioVigente('repollo', act, null) - (1200 / 1000) * MARGEN_TIENDA) < 1e-9);
  // El huevo tiene precio del hogar: con referencia, se ajusta; sin referencia, queda el del hogar
  assert.ok(Math.abs(precioVigente('huevos', act, null) - PRECIOS.huevos[0]) < 1e-9);
});

test('ítems fuera del SIPSA o sin boletín: precio de la tabla', () => {
  assert.equal(precioVigente('proteina_vegetal', null, null), PRECIOS.proteina_vegetal[0]);
  assert.equal(precioVigente('tomate', null, null), PRECIOS.tomate[0]);
  assert.throws(() => precioVigente('no_existe', null, null));
});

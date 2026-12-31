import { test } from 'node:test';
import assert from 'node:assert/strict';
import { informeNutrientes, redondeo } from '../public/js/core/informe.js';
import { semanaInicial } from '../public/js/core/menu.js';
import { validarHogar } from '../public/js/core/household.js';
import { notaDia } from '../public/js/core/score.js';

const hogar = validarHogar([{ genero: 'H', kcal: 2200, suplementos: false }, { genero: 'M', kcal: 1450, anios: 7, suplementos: false }]);

test('informe de nutrientes: cada persona trae energía, macros, minerales y vitaminas con su meta', () => {
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const dias = semanaInicial(modo);
    const dia = informeNutrientes(dias, hogar, 'lun');
    assert.equal(dia.length, 2);
    for (const { filas } of dia) {
      const c = Object.fromEntries(filas.map((f) => [f.clave, f]));
      for (const k of ['kcal', 'prot', 'carb', 'grasa', 'fibra', 'hierro', 'calcio', 'vitC', 'folato', 'sodio']) assert.ok(c[k], `${modo}: falta ${k}`);
      assert.ok(!c.omega3, 'el omega-3 de pescado va solo en la semana');
      for (const f of filas) assert.ok(Number.isFinite(f.valor) && f.valor >= 0, `${f.clave}: ${f.valor}`);
      // Los menús iniciales cumplen las reglas duras del día: energía cerca de la meta y proteína y fibra suficientes
      assert.ok(c.kcal.pct > 85 && c.kcal.pct < 115, `${modo}: energía ${c.kcal.pct}`);
      assert.notEqual(c.prot.estado, 'bajo'); assert.notEqual(c.fibra.estado, 'bajo');
      assert.ok(c.grasa.energia > 15 && c.grasa.energia < 40);
    }
    const sem = informeNutrientes(dias, hogar);
    assert.ok(sem[0].filas.some((f) => f.clave === 'omega3'));
  }
});

test('informe: coincide con la nota (lo que la nota marca bajo, el informe lo marca bajo)', () => {
  const dias = semanaInicial('variado');
  const r = notaDia(dias.lun, 'lun', hogar);
  const inf = informeNutrientes(dias, hogar, 'lun');
  for (const [i, p] of r.personas.entries()) {
    for (const nombre of p.bajo) {
      const f = inf[i].filas.find((x) => x.nombre.toLowerCase() === nombre);
      if (f) assert.ok(f.pct < 100 || f.estado === 'bajo', `${nombre}: ${f.pct}`);
    }
  }
});

test('redondeo de lectura', () => {
  assert.equal(redondeo(1234.4), '1.234');
  assert.equal(redondeo(8.26), '8,3');
  assert.equal(redondeo(0.254), '0,25');
});

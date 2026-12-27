// Preparación del día de cocina y lista de la próxima semana (§15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAS, semanaInicial } from '../public/js/core/menu.js';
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

test('plan: nevera lun–mié, congelador jue–sáb, domingo fresco; cada ítem en un solo grupo', () => {
  const p = planPreparacion(semanaInicial('muy_economico'), H);
  const grupos = ['cereales', 'proteinas', 'verduras', 'frutas', 'momento', 'nada'];
  const vistos = new Map();
  for (const g of grupos) for (const f of p[g]) {
    assert.ok(!vistos.has(f.item), `${f.item} en ${vistos.get(f.item)} y ${g}`);
    vistos.set(f.item, g);
    assert.ok(Math.abs(f.nevera + f.congelador + f.fresco - f.total) < 1e-6, f.item);
  }
  for (const f of p.remojos) assert.equal(vistos.get(f.item), 'cereales');
  assert.equal(vistos.get('arveja'), 'momento');       // congelada: al momento
  assert.equal(vistos.get('repollo'), 'verduras');
  assert.ok(p.mezclas.length === H.length);            // un frasco por persona
  for (const m of p.mezclas) assert.ok(m.porNoche > 0 && m.partes.some((x) => x.item === 'proteina_vegetal'));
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

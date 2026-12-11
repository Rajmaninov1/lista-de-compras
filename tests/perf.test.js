// T10 Rendimiento: editor completo de desayuno con 12 personas (estados + «Sugerido»).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultDay } from '../public/js/core/menu.js';
import { estadosComida } from '../public/js/core/compat.js';
import { sugeridos } from '../public/js/core/recommend.js';
import { limpiarCache } from '../public/js/core/nutrition.js';

const hogar = Array.from({ length: 12 }, (_, i) => ({
  id: `p${i}`, genero: i % 2 ? 'M' : 'H', kcal: 1300 + i * 130, suplementos: i % 3 === 0,
}));

function editor(day) {
  const est = estadosComida(day, 'mie', hogar, 'desayuno');
  for (const [r, ops] of Object.entries(est)) sugeridos(day, 'mie', hogar, 'desayuno', r, ops);
}

test('T10: editor de desayuno, 12 personas, mediana de 5 < 250 ms', { concurrency: false }, () => {
  const day = defaultDay('mie');
  editor(day); // calentamiento
  const tiempos = [];
  for (let i = 0; i < 5; i++) {
    limpiarCache();
    const t = performance.now();
    editor(day);
    tiempos.push(performance.now() - t);
  }
  tiempos.sort((a, b) => a - b);
  const mediana = tiempos[2];
  console.log(`T10 mediana: ${mediana.toFixed(1)} ms (objetivo de diseño < 100 ms)`);
  assert.ok(mediana < 250, `${mediana} ms`);
});

// Recomendaciones (§7B): «Sugerido», panel «Mejora tu semana» y «Optimizar día».
// Todas comparan notas sin redondear y solo proponen días válidos.

import { DIAS, aplicarCambio, ranurasDe, seleccionDe, PLATOS } from './menu.js';
import { diaValido, cambiosDe, compararCatalogo, toca, OK } from './compat.js';
import { valorNotaDia } from './score.js';

export function claveCambio(dia, day, c) {
  if (c.comida === 'almuerzo') {
    if (c.ranura === 'plato') return `${dia}|almuerzo.plato|${c.opcion}`;
    return `${dia}|almuerzo.${day.almuerzo.plato}.${c.ranura}|${c.opcion}`;
  }
  return `${dia}|${c.comida}.${c.ranura}|${c.opcion}`;
}

const lunchPinned = (pines) => pines.some((k) => k.startsWith('almuerzo.'));

// Cambios que pueden aplicar el panel y el optimizador (respetan los pines, S9).
export function cambiosAutomaticos(day, pines = []) {
  return cambiosDe(day, { conPlato: !lunchPinned(pines) }).filter((c) => !toca(c, pines));
}

function ordenar(day, lista) {
  return lista.sort((a, b) => b.ganancia - a.ganancia || compararCatalogo(day, a.c, b.c));
}

// «Sugerido» en una ranura (o en el selector de plato con ranura 'plato'). Ignora los pines.
// estados: { opcionId: 'ok' | 'cambio' | 'bloq' | null }
export function sugeridos(day, dia, hogar, comida, ranura, estados) {
  const base = valorNotaDia(day, dia, hogar);
  const pendiente = !diaValido(day, dia, hogar);
  const cands = [];
  for (const [opcion, e] of Object.entries(estados)) {
    if (e !== OK) continue;
    const c = { comida, ranura, opcion };
    const n = valorNotaDia(aplicarCambio(day, c), dia, hogar);
    cands.push({ c, ganancia: n - base, nota: n });
  }
  if (pendiente) {
    if (!cands.length) return [];
    return [ordenar(day, cands)[0].c.opcion];
  }
  return ordenar(day, cands.filter((x) => x.ganancia >= 1)).slice(0, 2).map((x) => x.c.opcion);
}

// Mejor cambio automático de un día para el panel semanal (≥ 2 puntos, válido, no descartado).
export function mejorCambioDia(day, dia, hogar, pines = [], descartadas = []) {
  const base = valorNotaDia(day, dia, hogar);
  const cands = [];
  for (const c of cambiosAutomaticos(day, pines)) {
    if (descartadas.includes(claveCambio(dia, day, c))) continue;
    const d2 = aplicarCambio(day, c);
    if (!diaValido(d2, dia, hogar)) continue;
    const n = valorNotaDia(d2, dia, hogar);
    if (n - base >= 2) cands.push({ c, ganancia: n - base, antes: base, despues: n });
  }
  if (!cands.length) return null;
  const best = ordenar(day, cands)[0];
  return { dia, cambio: best.c, ganancia: best.ganancia, antes: best.antes, despues: best.despues, clave: claveCambio(dia, day, best.c) };
}

export function ordenarPanel(porDia) {
  return porDia.filter(Boolean)
    .sort((a, b) => b.ganancia - a.ganancia || DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia))
    .slice(0, 3);
}

// Panel completo de forma síncrona (la interfaz lo hace por días, troceado).
export function panelSemana(dias, hogar, fijadas = {}, descartadas = []) {
  return ordenarPanel(DIAS.map((d) => mejorCambioDia(dias[d], d, hogar, fijadas[d] || [], descartadas)));
}

// «Optimizar día» (§7B.3). Devuelve { day, cambios, motivo }.
//   motivo: 'mejorado' | 'sin_mejora' | 'sin_reparacion'
export function optimizarDia(day, dia, hogar, pines = []) {
  let actual = day;
  const cambios = [];
  if (!diaValido(actual, dia, hogar)) {
    const reps = [];
    for (const c of cambiosAutomaticos(actual, pines)) {
      const d2 = aplicarCambio(actual, c);
      if (diaValido(d2, dia, hogar)) reps.push({ c, ganancia: valorNotaDia(d2, dia, hogar), d2 });
    }
    if (!reps.length) return { day, cambios: [], motivo: 'sin_reparacion' };
    const r = ordenar(actual, reps)[0];
    cambios.push({ ...r.c, desde: seleccionActual(actual, r.c) });
    actual = r.d2;
  }
  while (cambios.length < 6) {
    const base = valorNotaDia(actual, dia, hogar);
    const cands = [];
    for (const c of cambiosAutomaticos(actual, pines)) {
      const d2 = aplicarCambio(actual, c);
      if (!diaValido(d2, dia, hogar)) continue;
      const n = valorNotaDia(d2, dia, hogar);
      if (n - base >= 0.5) cands.push({ c, ganancia: n - base, d2 });
    }
    if (!cands.length) break;
    const best = ordenar(actual, cands)[0];
    cambios.push({ ...best.c, desde: seleccionActual(actual, best.c) });
    actual = best.d2;
  }
  return { day: actual, cambios, motivo: cambios.length ? 'mejorado' : 'sin_mejora' };
}

function seleccionActual(day, c) {
  if (c.ranura === 'plato') return day.almuerzo.plato;
  return seleccionDe(c.comida, day)[c.ranura];
}

export { ranurasDe, PLATOS };

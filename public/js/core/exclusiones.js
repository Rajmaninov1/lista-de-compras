// Reparación de los días con alimentos que el hogar no come (Ajustes, data/exclusiones.js).
// Cada ranura con algo excluido pasa a la opción permitida que deja el día más cerca de cumplir las reglas
// (y con mejor nota); si aún no cumple, se busca por pasos: hasta PASOS cambios de una opción, cada vez el
// que más acerca a cumplir. El menú inicial se repara con el hogar vigente (setHogarExclusiones), con caché.

import {
  COMIDAS, ranurasDe, seleccionDe, aplicarCambio, opcionesDe, opcionPermitida, seleccionExcluida, idsDe, SEP,
  normalizarOpcion, buscarOpcion, setReparador, diaExcluido,
} from './menu.js';
import { cambiosDe } from './compat.js';
import { nutrientesDia } from './nutrition.js';
import { umbrales, fraccionGrasa, fraccionSat } from './thresholds.js';
import { valorOptimizar } from './score.js';
import { escalasEnvase } from './envases.js';
import { claveHogar } from './household.js';
import { reparto } from './portions.js';
import { claveExclusiones, sinPescado, ALIMENTOS_EXCLUIDOS } from '../data/exclusiones.js';

const PASOS = 10;

// Cuánto le falta al día para cumplir las reglas de nutrición (0: cumple), sumando lo que falta de cada
// regla en proporción, para todas las personas. Las exclusiones no cuentan: se quitan ranura a ranura.
export function faltante(day, dia, hogar) {
  const esc = escalasEnvase(day, dia, hogar);
  let s = 0;
  for (const p of hogar) {
    const v = nutrientesDia(day, dia, p, esc);
    const u = umbrales(p);
    for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) s += (x - (v[k] || 0)) / x;
    const fg = fraccionGrasa(v); const fs = fraccionSat(v);
    if (fg > u.grasaMax) s += (fg - u.grasaMax) / u.grasaMax;
    if (fg < u.grasaMin) s += (u.grasaMin - fg) / u.grasaMin;
    if (fs > u.satMax) s += (fs - u.satMax) / u.satMax;
  }
  return s;
}

// Lentejas como proteína y lentejas como legumbre: se evita la misma legumbre dos veces.
const legumbreRepetida = (d) => d.almuerzo.ranuras.proteina === `${d.almuerzo.ranuras.legumbre}_proteina`;

// El más cerca de cumplir; entre los empatados, el de mejor nota.
function mejor(todos, dia, hogar) {
  const dias = todos.filter((d) => !legumbreRepetida(d));
  if (!dias.length) return { day: null, falta: Infinity };
  const fs = dias.map((d) => faltante(d, dia, hogar));
  const m = Math.min(...fs);
  let best = null; let bv = -Infinity;
  dias.forEach((d, i) => {
    if (fs[i] > m + 1e-9) return;
    const v = valorOptimizar(d, dia, hogar);
    if (v > bv) { bv = v; best = d; }
  });
  return { day: best, falta: m };
}

// Candidatos para una ranura con algo excluido: con mezcla, lo que queda de ella; si no queda nada (o
// sin mezcla), cada opción permitida.
function candidatos(r, sel) {
  if (r.mezcla) {
    const quedan = idsDe(sel).filter((x) => { const o = r.opciones.find((y) => y.id === x); return o && opcionPermitida(o); });
    const id = quedan.length ? normalizarOpcion(r, quedan.join(SEP)) : null;
    if (id && buscarOpcion(r, id)) return [id];
  }
  return opcionesDe(r).filter((o) => !o.soloMezcla).map((o) => o.id);
}

export function repararDia(day, dia, hogar) {
  if (!diaExcluido(day)) return day;
  let d = day;
  for (const c of COMIDAS) {
    for (const r of ranurasDe(c, d)) {
      const sel = seleccionDe(c, d)[r.id];
      if (!seleccionExcluida(r, sel)) continue;
      const ops = candidatos(r, sel).map((id) => aplicarCambio(d, { comida: c, ranura: r.id, opcion: id }));
      if (ops.length) d = mejor(ops, dia, hogar).day;
    }
  }
  // El pescado que el hogar sí come se queda: lo pide la regla semanal de omega-3.
  const pescado = !sinPescado() && ALIMENTOS_EXCLUIDOS.pescado.includes(d.almuerzo.ranuras.proteina);
  const excluir = pescado ? { comida: 'almuerzo', ranura: 'proteina' } : null;
  let falta = faltante(d, dia, hogar);
  for (let i = 0; i < PASOS && falta > 0; i++) {
    const m = mejor(cambiosDe(d, { conPlato: false, excluir }).map((x) => aplicarCambio(d, x)), dia, hogar);
    if (!m.day || m.falta >= falta) break;
    d = m.day; falta = m.falta;
  }
  return d;
}

let HOGAR = null;
export function setHogarExclusiones(hogar) { HOGAR = hogar; }

const cache = new Map();
setReparador((day, dia, modo) => {
  if (!HOGAR?.length) return day;
  const r = reparto();
  const key = `${dia}|${modo}|${claveExclusiones()}|${claveHogar(HOGAR)}|${r.desayuno},${r.almuerzo},${r.cena}`;
  let d = cache.get(key);
  if (!d) {
    d = repararDia(day, dia, HOGAR);
    if (cache.size > 500) cache.clear();
    cache.set(key, d);
  }
  return d;
});

// Recomendaciones (§7B, §14.4): «Sugerido», panel «Mejora tu semana» y «Optimizar día».
// Todas comparan notas sin redondear, solo proponen días válidos y respetan los límites
// de variedad de la semana (cambios repetitivos).

import { DIAS, aplicarCambio, ranurasDe, seleccionDe, PLATOS, tocarOpcion, rasgoDe, tipoCena } from './menu.js';
import { diaValido, cambiosDe, compararCatalogo, toca, OK } from './compat.js';
import { valorNotaDia, valorOptimizar } from './score.js';
import { costoDia } from './costs.js';

export function claveCambio(dia, day, c) {
  if (c.comida === 'almuerzo') {
    if (c.ranura === 'plato') return `${dia}|almuerzo.plato|${c.opcion}`;
    return `${dia}|almuerzo.${day.almuerzo.plato}.${c.ranura}|${c.opcion}`;
  }
  return `${dia}|${c.comida}.${c.ranura}|${c.opcion}`;
}

// ── Variedad (§14.4) ────────────────────────────────────────────────────
export const LIMITES = { A: 1, P: 2, O: 3 };
// Los polvos fortificados no tienen tope: aportan los micronutrientes más difíciles de cubrir y van casi todas
// las noches (pueden ir dos juntos).
export const POLVOS = new Set(['proteina_vegetal', 'bebida_proteica', 'bebida_almendras']);
const RANURAS_COMPOSICION = ['carbohidrato', 'proteina', 'legumbre', 'verdura', 'acompanamiento'];
// Ranuras editables (las de la cena dependen de su tipo).
const editables = (c, day) => ranurasDe(c, day).filter((r) => r.editable !== false).map((r) => r.id);

// Composición del almuerzo: la tupla de opciones elegidas, sea cual sea el id del plato.
export function composicion(day) {
  return RANURAS_COMPOSICION.map((k) => rasgoDe('almuerzo', day, k)).join('|');
}

// Claves que un día aporta a los recuentos semanales.
export function clavesDia(day) {
  const k = [`A:${composicion(day)}`, `P:${day.almuerzo.ranuras.proteina}`];
  // La cena salada cuenta su tipo, para que no se repita todos los días.
  if (tipoCena(day) === 'salada') k.push('O:cena.tipo=salada');
  for (const c of ['desayuno', 'cena']) for (const r of editables(c, day)) if (!POLVOS.has(day[c][r])) k.push(`O:${c}.${r}=${rasgoDe(c, day, r)}`);
  return k;
}

const limiteDe = (clave) => LIMITES[clave[0]];

export function recuentos(dias) {
  const m = new Map();
  for (const d of DIAS) for (const k of clavesDia(dias[d])) m.set(k, (m.get(k) || 0) + 1);
  return m;
}

// ¿Cambiar el día `dia` de la semana `dias` a `nuevo` es repetitivo? (recuento neto)
export function esRepetitivo(dias, dia, nuevo) {
  const antes = new Set(clavesDia(dias[dia]));
  const otros = new Map();
  for (const d of DIAS) if (d !== dia) for (const k of clavesDia(dias[d])) otros.set(k, (otros.get(k) || 0) + 1);
  for (const k of new Set(clavesDia(nuevo))) {
    const despues = (otros.get(k) || 0) + 1;
    const previo = (otros.get(k) || 0) + (antes.has(k) ? 1 : 0);
    if (despues > previo && despues > limiteDe(k)) return true;
  }
  return false;
}

const lunchPinned = (pines) => pines.some((k) => k.startsWith('almuerzo.'));

// Cambios que pueden aplicar el panel y el optimizador (respetan los pines, S9).
export function cambiosAutomaticos(day, pines = []) {
  return cambiosDe(day, { conPlato: !lunchPinned(pines) }).filter((c) => !toca(c, pines));
}

function ordenar(day, lista) {
  return lista.sort((a, b) => b.ganancia - a.ganancia || compararCatalogo(day, a.c, b.c));
}

// Mejor candidato de «Optimizar día»: entre los que quedan a MARGEN_COSTO puntos o menos del que más
// sube la nota, el que menos encarece el día (precios de referencia; data/precios.js).
export const MARGEN_COSTO = 1;
function mejorPorCosto(day, dia, hogar, lista) {
  const orden = ordenar(day, lista);
  const cerca = orden.filter((x) => x.ganancia >= orden[0].ganancia - MARGEN_COSTO);
  if (cerca.length === 1) return cerca[0];
  return cerca.map((x) => ({ x, costo: Math.round(costoDia(x.d2, dia, hogar)) })).reduce((a, b) => (b.costo < a.costo ? b : a)).x;
}

// «Sugerido» en una ranura (o en el selector de plato con ranura 'plato'). Ignora los pines.
// estados: { opcionId: 'ok' | 'cambio' | 'bloq' | null }. dias: semana actual (para los límites).
export function sugeridos(day, dia, hogar, comida, ranura, estados, dias = null) {
  const base = valorOptimizar(day, dia, hogar);
  const pendiente = !diaValido(day, dia, hogar);
  const cands = [];
  const r = ranura === 'plato' ? null : ranurasDe(comida, day).find((x) => x.id === ranura);
  const destino = (clave) => (r?.mezcla ? tocarOpcion(r, seleccionDe(comida, day)[ranura], clave) : clave);
  for (const [clave, e] of Object.entries(estados)) {
    if (e !== OK) continue;
    const opcion = destino(clave);
    if (!opcion) continue;
    const c = { comida, ranura, opcion, clave };
    const d2 = aplicarCambio(day, c);
    const n = valorOptimizar(d2, dia, hogar);
    const rep = dias ? esRepetitivo({ ...dias, [dia]: day }, dia, d2) : false;
    cands.push({ c, ganancia: n - base, nota: n, rep });
  }
  if (pendiente) {
    // Por ranura: la mejor no repetitiva que resuelve; si solo resuelven repetitivas, la mejor de ellas.
    const noRep = cands.filter((x) => !x.rep);
    const lista = noRep.length ? noRep : cands;
    if (!lista.length) return [];
    return [ordenar(day, lista)[0].c.clave];
  }
  return ordenar(day, cands.filter((x) => !x.rep && x.ganancia >= 1)).slice(0, 2).map((x) => x.c.clave);
}

// Candidatos del panel para un día: válidos, ≥ 2 puntos, no descartados, respetando pines.
// Ordenados por ganancia (desempate: catálogo). No aplica límites (los aplica la selección).
export function candidatosDia(day, dia, hogar, pines = [], descartadas = []) {
  const base = valorNotaDia(day, dia, hogar);
  const baseO = valorOptimizar(day, dia, hogar);
  const cands = [];
  for (const c of cambiosAutomaticos(day, pines)) {
    if (descartadas.includes(claveCambio(dia, day, c))) continue;
    const d2 = aplicarCambio(day, c);
    if (!diaValido(d2, dia, hogar)) continue;
    const g = valorOptimizar(d2, dia, hogar) - baseO;
    if (g >= 2) cands.push({ c, ganancia: g, antes: base, despues: valorNotaDia(d2, dia, hogar), d2 });
  }
  return ordenar(day, cands).map((x) => ({
    dia, cambio: x.c, ganancia: x.ganancia, antes: x.antes, despues: x.despues, dayNuevo: x.d2, clave: claveCambio(dia, day, x.c),
  }));
}

// Selección iterativa del panel (§14.4). porDia: { dia: candidatos } calculados sobre `dias`.
// Devuelve { tarjetas, avisoLimites }.
export function seleccionarPanel(dias, porDia) {
  const tarjetas = [];
  const aplicados = { ...dias };
  const conTarjeta = new Set();
  while (tarjetas.length < 3) {
    let mejor = null;
    for (const d of DIAS) {
      if (conTarjeta.has(d)) continue;
      const x = (porDia[d] || []).find((cand) => !esRepetitivo(dias, d, cand.dayNuevo) && !esRepetitivo(aplicados, d, cand.dayNuevo));
      if (x && (!mejor || x.ganancia > mejor.ganancia + 1e-12)) mejor = x;
    }
    if (!mejor) break;
    tarjetas.push(mejor);
    conTarjeta.add(mejor.dia);
    aplicados[mejor.dia] = mejor.dayNuevo;
  }
  // Aviso de límites: en la semana actual, algún día tiene como mejor cambio uno repetitivo.
  const avisoLimites = DIAS.some((d) => {
    const top = (porDia[d] || [])[0];
    return top && esRepetitivo(dias, d, top.dayNuevo);
  });
  return { tarjetas, avisoLimites };
}

// Panel completo de forma síncrona (la interfaz lo hace por días, troceado).
export function panelSemana(dias, hogar, fijadas = {}, descartadas = []) {
  const porDia = Object.fromEntries(DIAS.map((d) => [d, candidatosDia(dias[d], d, hogar, fijadas[d] || [], descartadas)]));
  return seleccionarPanel(dias, porDia);
}

// Mejor cambio no repetitivo de un día (o el mejor sin límites si no se pasa la semana).
export function mejorCambioDia(day, dia, hogar, pines = [], descartadas = [], dias = null) {
  const cands = candidatosDia(day, dia, hogar, pines, descartadas);
  const x = dias ? cands.find((c) => !esRepetitivo({ ...dias, [dia]: day }, dia, c.dayNuevo)) : cands[0];
  return x || null;
}

// «Optimizar día» (§7B.3, §14.4). dias: semana actual (para los límites de variedad).
// Devuelve { day, cambios, motivo } con motivo 'mejorado' | 'sin_mejora' | 'sin_reparacion'.
export function optimizarDia(day, dia, hogar, pines = [], dias = null) {
  let actual = day;
  const cambios = [];
  const semana = () => (dias ? { ...dias, [dia]: actual } : null);
  const repetitivo = (d2) => (dias ? esRepetitivo(semana(), dia, d2) : false);
  if (!diaValido(actual, dia, hogar)) {
    const reps = [];
    for (const c of cambiosAutomaticos(actual, pines)) {
      const d2 = aplicarCambio(actual, c);
      if (diaValido(d2, dia, hogar)) reps.push({ c, ganancia: valorOptimizar(d2, dia, hogar), d2, rep: repetitivo(d2) });
    }
    if (!reps.length) return { day, cambios: [], motivo: 'sin_reparacion' };
    // Para todo el día: se prefieren los no repetitivos; si ninguno repara, se permiten los repetitivos.
    const noRep = reps.filter((x) => !x.rep);
    const r = mejorPorCosto(actual, dia, hogar, noRep.length ? noRep : reps);
    cambios.push({ ...r.c, desde: seleccionActual(actual, r.c) });
    actual = r.d2;
  }
  while (cambios.length < 6) {
    const base = valorOptimizar(actual, dia, hogar);
    const cands = [];
    for (const c of cambiosAutomaticos(actual, pines)) {
      const d2 = aplicarCambio(actual, c);
      if (!diaValido(d2, dia, hogar) || repetitivo(d2)) continue;
      const n = valorOptimizar(d2, dia, hogar);
      if (n - base >= 0.5) cands.push({ c, ganancia: n - base, d2 });
    }
    if (!cands.length) break;
    const best = mejorPorCosto(actual, dia, hogar, cands);
    cambios.push({ ...best.c, desde: seleccionActual(actual, best.c) });
    actual = best.d2;
  }
  return { day: actual, cambios, motivo: cambios.length ? 'mejorado' : 'sin_mejora' };
}

function seleccionActual(day, c) {
  if (c.ranura === 'plato') return day.almuerzo.plato;
  if (c.comida === 'cena' && c.ranura === 'tipo') return tipoCena(day);
  return seleccionDe(c.comida, day)[c.ranura];
}

export { ranurasDe, PLATOS };

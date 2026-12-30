#!/usr/bin/env node
// Solo desarrollo: genera los tres menús iniciales por precio (public/js/data/menus.js) con reglas
// por categoría, sin menú de referencia:
//   Muy económico → la semana más barata que cumple las reglas de salud; el precio manda sobre la variedad.
//   Económico     → la más barata con variedad: ninguna comida igual y menos frutas y verduras repetidas.
//   Variado       → la de mejor nota y más variedad; el costo solo desempata.
//
// Reglas comunes (todas duras):
//   salud, cada día, para el hogar por defecto y un panel de 1.200 a 3.000 kcal (core/thresholds.js):
//     proteína ≥ 25 % de las kcal; fibra (25–38 g), hierro, calcio, vitamina C, folato y omega-3
//     vegetal (ALA) al 90 % de su meta; grasa entre 20 y 35 % de las kcal (con 1 punto de
//     margen); saturada < 10 % (con ½ punto); kcal del día en ±7 % de las de cada persona (con
//     1.200 kcal las porciones mínimas prácticas no dejan bajar de ~+6 %); nota del
//     día ≥ 97 para el hogar por defecto. Los mínimos y las grasas se cumplen con los tres repartos de Ajustes
//     (equilibrado, almuerzo fuerte y desayuno fuerte), cada 50 kcal y en los tres grupos de edad;
//   salud, semana: nota ≥ 97 sin contar la variedad; omega-3 con media ≥ 250 mg/día para cada persona;
//     pescado graso (sardinas, trucha o salmón) al menos 2 días;
//   variedad: topes de repetición por semana según el nivel (NIVELES). Los polvos fortificados no tienen
//     tope: traen los micronutrientes más difíciles de cubrir y pueden ir dos en una noche.
//
// Cómo busca: la validez, la nota y el costo de un día no dependen del día de la semana, así que
//   1. explora días por búsqueda local y guarda todos los que cumplen (la reserva);
//   2. elige de la reserva los 7 que mejor quedan juntos (cambiando de a uno y de a dos, exacto en cada cambio);
//   3. vuelve a explorar alrededor de esa semana, y repite hasta que no mejora;
//   4. ordena los días para que lo parecido no quede seguido (no cambia ni la nota ni el costo).
// Es reproducible (los sorteos usan una semilla fija), pero no demuestra que no exista una semana mejor.
//
//   node tools/gen-menus.mjs --nivel muy_economico            → calcula un nivel (tools/menus/<nivel>.json)
//   node tools/gen-menus.mjs --escribir                       → escribe menus.js con los tres .json
//   node tools/gen-menus.mjs --todos --escribir               → calcula los tres en serie y escribe
//   … --escribir --mejora 0.03                                → deja el menú publicado si aún cumple y el nuevo no
//                                                               baja el costo al menos un 3 % (tarea semanal)
// Cada nivel tarda unos minutos; la tarea semanal los corre en paralelo.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS, COMIDAS, defaultDay, diaInicial, semanaInicial, aplicarCambio, ranurasDe, itemsDe, MODOS, platoCercano, cambiosRanura, rasgoDe, idsDe } from '../public/js/core/menu.js';
import { PLATOS } from '../public/js/data/lunches.js';
import { FOOD } from '../public/js/data/foods.js';
import { EDADES } from '../public/js/data/targets.js';
import { composicion } from '../public/js/core/recommend.js';
import { valorNotaDia, notaSemana } from '../public/js/core/score.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { escalasEnvase } from '../public/js/core/envases.js';
import { REPARTOS, reparto, setReparto, KCAL_MIN, KCAL_MAX } from '../public/js/core/portions.js';
import { umbrales, fallos, fraccionGrasa, fraccionSat, cumpleSemana } from '../public/js/core/thresholds.js';
import { HOGAR_POR_DEFECTO, claveHogar } from '../public/js/core/household.js';
import { costoDia, costoSemana, SIPSA_ACTUAL, MARGEN_TIENDA, textoPreciosInfo, textoPrecios, PRECIOS_FECHA } from './precios.mjs';

export const NOTA_MIN = 97;
const H = HOGAR_POR_DEFECTO;
// Las reglas de salud se cumplen para el hogar por defecto y para este panel de personas, para que
// el menú sirva a cualquier hogar (de 1.200 a 3.000 kcal); la nota y el costo, con el hogar por defecto.
// Margen bajo los límites de grasa (fracción de las kcal), para que los hogares con kcal entre
// los puntos del panel también los cumplan pese al redondeo de las porciones.
export const MARGEN = { grasa: 0.01, sat: 0.005, prot: 0.02 };
export const TOL_KCAL = 0.07;
const persona = (genero, kcal, edad = EDADES[0]) => ({ genero, kcal, edad, suplementos: false });
export const PANEL = [
  persona('M', 1200), persona('M', 1600), persona('M', 1200, '51-70'),
  persona('H', 1200), persona('H', 1400), persona('H', 2200), persona('H', 3000), persona('H', 1200, '71+'),
];

export const MIN_PESCADO = 2;
export const PESCADO_GRASO = new Set(['sardinas', 'trucha', 'salmon']);
const conPescado = (day) => PESCADO_GRASO.has(day.almuerzo.ranuras.proteina);

// ── Niveles ──────────────────────────────────────────────────────────────────────────────────────
// topes: veces por semana como mucho — comida completa igual, proteína del almuerzo, detalle
// (fruta de cada comida, pan, fruto seco, verdura del desayuno, carbohidrato del almuerzo; cereal y semilla
// de la cena, dos más), cada legumbre, cada verdura del almuerzo, hoja verde, proteína del desayuno, base de
// la cena, días con la misma fruta en desayuno y cena, y días con la misma verdura en cualquier comida.
// Sin tope: Infinity.
export const NIVELES = {
  muy_economico: {
    nombre: 'Muy económico', objetivo: 'costo',
    topes: { comida: 2, proteina: 2, detalle: 3, legumbre: 2, verduraAlmuerzo: 4, hoja: Infinity, proteinaDesayuno: Infinity, base: Infinity, frutaDoble: Infinity, verduraSemana: Infinity },
    texto: 'la semana más barata que cumple todas las reglas de salud',
  },
  economico: {
    nombre: 'Económico', objetivo: 'costo',
    topes: { comida: 1, proteina: 2, detalle: 2, legumbre: 2, verduraAlmuerzo: 2, hoja: 4, proteinaDesayuno: 5, base: 5, frutaDoble: 2, verduraSemana: 4 },
    texto: 'la más barata con variedad: ninguna comida igual y menos frutas y verduras repetidas',
  },
  variado: {
    nombre: 'Variado', objetivo: 'nota',
    topes: { comida: 1, proteina: 1, detalle: 2, legumbre: 2, verduraAlmuerzo: 2, hoja: 3, proteinaDesayuno: 4, base: 4, frutaDoble: 0, verduraSemana: 4 },
    texto: 'la de mejor nota con la mayor variedad (ninguna comida ni proteína repetida); el costo solo desempata',
  },
};

// Verduras de compra (sin tubérculos ni granos) que lleva un día en cualquier comida.
const VERDURAS_COMPRA = new Set(['tomate', 'calabacin', 'cebollin', 'puerro', 'champinon', 'pimenton', 'brocoli', 'espinaca', 'acelga',
  'repollo', 'lechuga', 'pepino', 'zanahoria', 'ahuyama', 'habichuela']);
function verdurasDia(day) {
  const out = new Set();
  for (const c of COMIDAS) {
    for (const { food } of itemsDe(c, day)) {
      const { compra } = FOOD[food];
      for (const id of compra.partes ? compra.partes.map((p) => p.item) : [compra.item]) if (VERDURAS_COMPRA.has(id)) out.add(id);
    }
  }
  return out;
}

export function rasgos(day, topes) {
  const { desayuno: de, cena: ce, almuerzo: al } = day;
  const p = al.ranuras.proteina;
  const out = [
    [`D:${JSON.stringify({ ...de, verdura: rasgoDe('desayuno', day, 'verdura') })}`, topes.comida], [`A:${composicion(day)}`, topes.comida],
    [`C:${JSON.stringify(ce)}`, topes.comida], [`P:${p}`, topes.proteina],
    [`fruta-d:${de.fruta}`, topes.detalle], [`fruta-c:${ce.fruta}`, topes.detalle], [`pan:${de.pan}`, topes.detalle],
    [`fruto:${de.fruto_seco}`, topes.detalle], [`carbo:${al.ranuras.carbohidrato}`, topes.detalle],
    [`verdura-d:${rasgoDe('desayuno', day, 'verdura')}`, topes.detalle], [`cereal-c:${ce.cereal}`, topes.detalle + 2], [`semilla-c:${ce.semilla}`, topes.detalle + 2],
    [`verdura-a:${rasgoDe('almuerzo', day, 'verdura')}`, topes.verduraAlmuerzo], [`hoja:${de.hoja}`, topes.hoja],
    [`proteina-d:${de.proteina}`, topes.proteinaDesayuno], [`base:${ce.base}`, topes.base],
  ];
  if (al.ranuras.legumbre !== 'sin_legumbre') out.push([`legumbre:${al.ranuras.legumbre}`, topes.legumbre]);
  // La misma fruta en el desayuno y en la cena (también si va dentro de una mezcla).
  if (idsDe(de.fruta).some((x) => idsDe(ce.fruta).includes(x))) out.push(['fruta-doble', topes.frutaDoble]);
  if (topes.verduraSemana !== Infinity) for (const x of verdurasDia(day)) out.push([`verdura:${x}`, topes.verduraSemana]);
  return out.filter(([, tope]) => tope !== Infinity);
}

// Repeticiones de más en la semana (0 = cumple).
export function excesoVariedad(dias, topes) {
  const n = new Map();
  let exceso = 0;
  for (const d of Object.keys(dias)) {
    for (const [k, tope] of rasgos(dias[d], topes)) {
      const v = (n.get(k) || 0) + 1;
      if (v > tope) exceso += 1;
      n.set(k, v);
    }
  }
  return exceso;
}

// Días con pescado graso que faltan para MIN_PESCADO.
export function excesoPescado(dias) {
  return Math.max(0, MIN_PESCADO - DIAS.filter((d) => conPescado(dias[d])).length);
}

// ── Salud de un día: cuánto falta para cumplir (0 = cumple) ─────────────────────────────────────
// Nada de esto depende del día de la semana: se evalúa siempre como DIA y así se comparten las cachés.
const DIA = 'lun';
const REPARTOS_ALTERNOS = Object.keys(REPARTOS).filter((id) => id !== 'equilibrado');

// Ejecuta fn con otro reparto y deja el que había.
function conReparto(id, fn) {
  const antes = reparto();
  setReparto(REPARTOS[id]);
  try { return fn(); } finally { setReparto(antes); }
}

const SIN_MARGEN = { grasa: 0, sat: 0, prot: 0 };
function faltaPersona(v, p, m = MARGEN) {
  const u = umbrales(p);
  let f = 0;
  for (const [key, x] of Object.entries(u.min)) f += Math.max(0, 1 - v[key] / (key === 'prot' ? x * (1 + m.prot) : x));
  const fg = fraccionGrasa(v);
  return f + 10 * (Math.max(0, fg - (u.grasaMax - m.grasa)) + Math.max(0, u.grasaMin + m.grasa - fg)
    + Math.max(0, fraccionSat(v) - (u.satMax - m.sat)));
}

const cacheSalud = new Map();
export function faltaSalud(day, dia = DIA, hogar = H) {
  const k = `${claveHogar(hogar)}|${JSON.stringify(day)}`;
  if (cacheSalud.has(k)) return cacheSalud.get(k);
  const personas = [...hogar, ...PANEL];
  const falta = (equilibrado) => {
    const esc = escalasEnvase(day, dia, hogar);
    return personas.reduce((s, p) => {
      const v = nutrientesDia(day, dia, p, hogar.includes(p) ? esc : null);
      // Energía: el día en ±TOL_KCAL de las kcal de la persona (las porciones prácticas no se pasan).
      return s + faltaPersona(v, p, equilibrado ? MARGEN : SIN_MARGEN) + (equilibrado ? Math.max(0, Math.abs(v.kcal / p.kcal - 1) - TOL_KCAL) : 0);
    }, 0);
  };
  let f = falta(true) + Math.max(0, NOTA_MIN - valorNotaDia(day, dia, hogar)) / 10;
  // Los otros repartos van sin margen (los días elegidos pasan además por fallosCompletos) y solo se miran si
  // el equilibrado cumple. Un día que falla en el equilibrado siempre queda peor (+10) que uno que solo falla en otro.
  if (f > 0) f += 10;
  else for (const id of REPARTOS_ALTERNOS) f += Math.min(4, conReparto(id, () => falta(false)));
  if (cacheSalud.size > 400000) cacheSalud.clear();
  cacheSalud.set(k, f);
  return f;
}

// ¿faltaSalud === 0? Igual de estricta, pero se detiene en el primer fallo: empieza por la persona que falló la última vez.
const cacheSano = new Map();
const ordenSano = [...H, ...PANEL];
export function esSano(day) {
  const k = JSON.stringify(day);
  if (cacheSano.has(k)) return cacheSano.get(k);
  let esc = null;
  const falla = ordenSano.findIndex((p) => {
    if (H.includes(p)) esc ??= escalasEnvase(day, DIA, H);
    const v = nutrientesDia(day, DIA, p, H.includes(p) ? esc : null);
    return Math.abs(v.kcal / p.kcal - 1) > TOL_KCAL || faltaPersona(v, p) > 0;
  });
  if (falla > 0) ordenSano.unshift(...ordenSano.splice(falla, 1));
  const ok = falla < 0 && faltaSalud(day) === 0;
  if (cacheSano.size > 400000) cacheSano.clear();
  cacheSano.set(k, ok);
  return ok;
}

// Comprobación completa de un día: los tres repartos, cada 50 kcal, hombres y mujeres, los tres grupos de edad.
// Devuelve los fallos encontrados ([] = cumple): { reparto, p, regla }.
const cacheCompleta = new Map();
export function fallosCompletos(day) {
  const k = JSON.stringify(day);
  if (cacheCompleta.has(k)) return cacheCompleta.get(k);
  const out = [];
  for (const id of Object.keys(REPARTOS)) {
    conReparto(id, () => {
      const esc = escalasEnvase(day, DIA, H);
      for (const p of H) for (const x of fallos(nutrientesDia(day, DIA, p, esc), umbrales(p))) out.push({ reparto: id, p, regla: x });
      for (const genero of ['H', 'M']) {
        for (let kcal = KCAL_MIN; kcal <= KCAL_MAX; kcal += 50) {
          const v = nutrientesDia(day, DIA, persona(genero, kcal));
          for (const edad of EDADES) {
            const p = persona(genero, kcal, edad);
            for (const regla of fallos(v, umbrales(p))) out.push({ reparto: id, p, regla });
          }
        }
      }
    });
  }
  cacheCompleta.set(k, out);
  return out;
}

export function cumpleDia(day) {
  return faltaSalud(day) === 0 && fallosCompletos(day).length === 0;
}

export function cumpleSemanaNivel(dias, nivel) {
  if (excesoVariedad(dias, nivel.topes) || excesoPescado(dias)) return false;
  if (notaSemana(dias, H).nutricion < NOTA_MIN) return false;
  for (const p of [...H, ...PANEL]) if (!cumpleSemana(DIAS.map((d) => nutrientesDia(dias[d], DIA, p)))) return false;
  return DIAS.every((d) => cumpleDia(dias[d]));
}

// ── Reserva de días válidos ──────────────────────────────────────────────────────────────────────
function crearReserva(nivel) {
  const reserva = new Map(); // clave → { k, day, v, r: [nº de rasgo…], pez, prot, o3: [g por persona] }
  const valores = new Map();
  const ids = new Map(); // rasgo → número
  const topes = [];
  const numero = ([k, tope]) => {
    if (!ids.has(k)) { ids.set(k, topes.length); topes.push(tope); }
    return ids.get(k);
  };
  // Valor de un día sin mirar el resto de la semana (menor = mejor).
  const base = (day) => {
    const k = JSON.stringify(day);
    let v = valores.get(k);
    if (v === undefined) {
      v = costoDia(day, DIA) - (nivel.objetivo === 'nota' ? 1e5 * valorNotaDia(day, DIA, H) : 0);
      if (valores.size > 400000) valores.clear();
      valores.set(k, v);
    }
    return v;
  };
  // Personas y repartos en los que ha fallado algún día elegido: se comprueban en todos los demás.
  const duros = new Map();
  const pasa = (day, { reparto: id, p }) => conReparto(id, () => {
    const esc = H.includes(p) ? escalasEnvase(day, DIA, H) : null;
    return fallos(nutrientesDia(day, DIA, p, esc), umbrales(p)).length === 0;
  });
  const orden = (a, b) => a.v - b.v || (a.k < b.k ? -1 : 1);
  return {
    base, topes,
    entrada(day) {
      return {
        k: JSON.stringify(day), day, v: base(day), r: rasgos(day, nivel.topes).map(numero), pez: conPescado(day), prot: day.almuerzo.ranuras.proteina,
        o3: [...H, ...PANEL].map((p) => nutrientesDia(day, DIA, p).omega3),
      };
    },
    anotar(day) {
      const k = JSON.stringify(day);
      if (!reserva.has(k) && [...duros.values()].every((x) => pasa(day, x))) reserva.set(k, this.entrada(day));
    },
    tiene: (k) => reserva.has(k),
    conProteina: (p) => [...reserva.values()].filter((x) => x.prot === p).length,
    // Un día elegido no pasa la comprobación completa: sus puntos se vuelven regla para toda la reserva.
    endurecer(fallas) {
      const nuevos = new Map(fallas.map((x) => [`${x.reparto}|${JSON.stringify(x.p)}`, x]).filter(([k]) => !duros.has(k)));
      for (const [k, x] of nuevos) duros.set(k, x);
      for (const [k, e] of reserva) if (![...nuevos.values()].every((x) => pasa(e.day, x))) reserva.delete(k);
    },
    // Los mejores días y, para que haya de dónde variar, los mejores de cada proteína del almuerzo.
    lista() {
      const l = [...reserva.values()].sort(orden);
      const deProt = new Map();
      return l.filter((x, i) => {
        const n = (deProt.get(x.prot) || 0) + 1;
        deProt.set(x.prot, n);
        return i < 3000 || n <= 600;
      });
    },
    get size() { return reserva.size; },
  };
}

const omega3Ok = (sel) => sel[0].o3.every((_, i) => cumpleSemana(sel.map((x) => ({ omega3: x.o3[i] }))));
const semanaOk = (sel) => sel.filter((x) => x.pez).length >= MIN_PESCADO && omega3Ok(sel);
function contar(sel, topes) {
  const n = new Uint8Array(topes.length);
  for (const x of sel) for (const k of x.r) n[k] += 1;
  return n;
}
function cabe(x, n, topes) {
  for (const k of x.r) if (n[k] >= topes[k]) return false;
  return true;
}

// Mejor cambio de uno o dos días de la selección por otros de la lista, respetando los topes. Exacto dentro de
// la lista: está ordenada por valor y se corta cuando ya no puede mejorar.
function mejorCambio(sel, lista, topes) {
  let mejor = null; let gana = 1e-6;
  for (let i = 0; i < sel.length; i++) {
    for (let j = i; j < sel.length; j++) {
      const resto = sel.filter((_, k) => k !== i && k !== j);
      const n = contar(resto, topes);
      const antes = i === j ? sel[i].v : sel[i].v + sel[j].v;
      const cand = lista.filter((x) => cabe(x, n, topes));
      if (i === j) {
        for (const x of cand) {
          if (antes - x.v <= gana) break;
          if (semanaOk([...resto, x])) { gana = antes - x.v; mejor = [...resto, x]; break; }
        }
        continue;
      }
      for (let a = 0; a < cand.length && antes - 2 * cand[a].v > gana; a++) {
        for (const k of cand[a].r) n[k] += 1;
        for (let b = a; b < cand.length && antes - cand[a].v - cand[b].v > gana; b++) {
          if (!cabe(cand[b], n, topes) || !semanaOk([...resto, cand[a], cand[b]])) continue;
          gana = antes - cand[a].v - cand[b].v; mejor = [...resto, cand[a], cand[b]];
          break;
        }
        for (const k of cand[a].r) n[k] -= 1;
      }
    }
  }
  return mejor;
}

// Semana de partida al azar que respeta los topes: primero los días de pescado graso.
function partida(lista, topes, azar) {
  for (let intento = 0; intento < 100; intento++) {
    const sel = [];
    for (let i = 0; i < DIAS.length; i++) {
      const n = contar(sel, topes);
      const cand = lista.filter((x) => (i >= MIN_PESCADO || x.pez) && cabe(x, n, topes));
      if (!cand.length) break;
      sel.push(cand[Math.floor(azar() ** 2 * cand.length)]);
    }
    if (sel.length === DIAS.length && semanaOk(sel)) return sel;
  }
  return null;
}

const total = (sel) => sel.reduce((s, x) => s + x.v, 0);
function elegirSemana(reserva, actual, azar, partidas) {
  const { topes } = reserva;
  let inicios = [actual];
  for (;;) {
    const lista = reserva.lista();
    const vale = (sel) => sel && sel.every((x) => reserva.tiene(x.k));
    inicios = [...inicios.filter(vale), ...Array.from({ length: partidas }, () => partida(lista, topes, azar)).filter(Boolean)];
    let mejor = null;
    for (const inicio of inicios) {
      let sel = inicio;
      for (let m = mejorCambio(sel, lista, topes); m; m = mejorCambio(sel, lista, topes)) sel = m;
      if (!mejor || total(sel) < total(mejor) - 1e-6) mejor = sel;
    }
    // La comprobación completa es cara: solo se hace a los días elegidos.
    const fallas = (mejor ?? []).flatMap((x) => fallosCompletos(x.day));
    if (!fallas.length) return mejor;
    reserva.endurecer(fallas);
    inicios = [actual, mejor];
  }
}

// ── Búsqueda local de días ───────────────────────────────────────────────────────────────────────
const PEN = 1e7; // por unidad de regla incumplida: domina cualquier diferencia de costo o nota

function movimientos(day) {
  const out = [];
  for (const p of PLATOS) if (p.id !== day.almuerzo.plato) out.push({ comida: 'almuerzo', ranura: 'plato', opcion: p.id });
  for (const comida of COMIDAS) {
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false || r.id === 'aceite') continue;
      const actual = comida === 'almuerzo' ? day.almuerzo.ranuras[r.id] : day[comida][r.id];
      for (const id of cambiosRanura(r, actual)) out.push({ comida, ranura: r.id, opcion: id });
    }
  }
  return out;
}
function* vecinos1(day) { for (const m of movimientos(day)) yield aplicarCambio(day, m); }
function* vecinos2(day) {
  const vistos = new Set();
  for (const a of movimientos(day)) {
    const xa = aplicarCambio(day, a);
    for (const b of movimientos(xa)) {
      if (b.comida === a.comida && b.ranura === a.ranura) continue;
      const x = aplicarCambio(xa, b);
      const k = JSON.stringify(x);
      if (vistos.has(k)) continue;
      vistos.add(k);
      yield x;
    }
  }
}

// Baja desde un día hasta uno que ningún cambio de una o dos opciones mejora, con los topes que dejan libres
// los demás días (n). Anota en la reserva todos los días válidos que ve por el camino.
// Desde un día válido solo se miran los que no son mucho peores (MARGEN_RESERVA).
const MARGEN_RESERVA = { costo: 6000, nota: 0.4e5 };
function descenso(nivel, reserva, inicio, n, pescado, fijaProteina = false) {
  const topados = (x) => (pescado && !conPescado(x) ? 1 : 0) + rasgos(x, nivel.topes).filter(([k, tope]) => (n.get(k) || 0) >= tope).length;
  const valor = (x) => {
    const fs = faltaSalud(x);
    if (fs === 0) reserva.anotar(x);
    return PEN * ((fs > 0 ? 1 + fs : 0) + topados(x)) + reserva.base(x);
  };
  let day = inicio; let v = valor(day); let sano = faltaSalud(day) === 0;
  // Valor de un vecino, o Infinity si no puede mejorar. La proteína del almuerzo no se negocia: nunca se
  // pasa a una que ya llegó a su tope ni se deja el pescado graso si hace falta.
  const protTopada = (x) => (n.get(`P:${x.almuerzo.ranuras.proteina}`) || 0) >= nivel.topes.proteina;
  const valorVecino = (x) => {
    if (fijaProteina && x.almuerzo.ranuras.proteina !== inicio.almuerzo.ranuras.proteina) return Infinity;
    if ((pescado && !conPescado(x) && conPescado(day)) || (protTopada(x) && !protTopada(day))) return Infinity;
    if (!sano) return valor(x);
    const base = reserva.base(x);
    if (base > reserva.base(day) + MARGEN_RESERVA[nivel.objetivo] || !esSano(x)) return Infinity;
    reserva.anotar(x);
    return PEN * topados(x) + base;
  };
  // De una opción, el mejor vecino; de dos, el primero que mejore (son miles).
  const mejorDe = (vecinos, primero) => {
    let mejor = null;
    for (const x of vecinos) {
      const vx = valorVecino(x);
      if (vx < v - 1e-6 && (!mejor || vx < mejor.v)) { mejor = { x, v: vx }; if (primero) break; }
    }
    return mejor;
  };
  for (;;) {
    const m = mejorDe(vecinos1(day), false) ?? mejorDe(vecinos2(day), true);
    if (!m) return day;
    day = m.x; v = m.v; sano = faltaSalud(day) === 0;
  }
}

// Generador de números al azar con semilla (mulberry32): mismo resultado en cada ejecución.
function crearAzar(semilla) {
  let a = semilla;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Recocido simulado: un día válido con esa proteína en el almuerzo, o null si no aparece. Cada 4.000 pasos
// empieza de nuevo desde otro día.
const PASOS_RECOCIDO = 100000;
const VUELTA = 4000;
function recocer(inicios, proteina, azar) {
  let day; let f;
  for (let i = 0; i < PASOS_RECOCIDO; i++) {
    if (i % VUELTA === 0) {
      day = aplicarCambio(inicios[(i / VUELTA) % inicios.length], { comida: 'almuerzo', ranura: 'proteina', opcion: proteina });
      f = faltaSalud(day);
    }
    if (f === 0) return day;
    let x = day;
    for (let q = 1 + Math.floor(azar() * 3); q > 0; q--) {
      const ms = movimientos(x).filter((m) => m.comida !== 'almuerzo' || !['plato', 'proteina'].includes(m.ranura));
      x = aplicarCambio(x, ms[Math.floor(azar() * ms.length)]);
    }
    const fx = faltaSalud(x);
    if (fx <= f || azar() < Math.exp((f - fx) / (0.3 * (1 - (i % VUELTA) / VUELTA) + 0.001))) { day = x; f = fx; }
  }
  return null;
}

// Orden de la semana: lo mismo no va en días seguidos. Se prueban todos los órdenes (7! = 5.040).
const parecido = (a, b) => {
  const [x, y] = [a.almuerzo.ranuras, b.almuerzo.ranuras];
  return 8 * (x.proteina === y.proteina) + 4 * (conPescado(a) && conPescado(b))
    + 6 * (JSON.stringify(a.desayuno) === JSON.stringify(b.desayuno)) + 6 * (JSON.stringify(a.cena) === JSON.stringify(b.cena))
    + 2 * (x.carbohidrato === y.carbohidrato) + 2 * (x.legumbre === y.legumbre && x.legumbre !== 'sin_legumbre') + (x.verdura === y.verdura)
    + (a.desayuno.fruta === b.desayuno.fruta) + (a.cena.fruta === b.cena.fruta) + (a.desayuno.pan === b.desayuno.pan)
    + (a.desayuno.hoja === b.desayuno.hoja) + (a.desayuno.verdura === b.desayuno.verdura);
};
export function ordenarSemana(days) {
  const costo = days.map((a) => days.map((b) => parecido(a, b)));
  let mejor = null; let min = Infinity;
  const rec = (orden, suma) => {
    if (suma >= min) return;
    if (orden.length === days.length) { min = suma; mejor = orden; return; }
    for (let i = 0; i < days.length; i++) {
      if (!orden.includes(i)) rec([...orden, i], suma + (orden.length ? costo[orden[orden.length - 1]][i] : 0));
    }
  };
  rec([], 0);
  return Object.fromEntries(DIAS.map((d, i) => [d, days[mejor[i]]]));
}

export function generarNivel(id, { log = () => {}, rondas = 8, semilla = 1 } = {}) {
  const nivel = NIVELES[id];
  const azar = crearAzar(semilla);
  const reserva = crearReserva(nivel);
  const alAzar = (lista) => lista[Math.floor(azar() * lista.length)];
  // Un día cualquiera con unas cuantas opciones cambiadas al azar.
  const sacudir = (day, veces) => {
    let x = day;
    for (let i = 0; i < veces; i++) x = aplicarCambio(x, alAzar(movimientos(x)));
    return x;
  };
  // Primera semana: se arma día a día con los topes que quedan libres, los dos primeros con pescado graso.
  const inicios = [...DIAS.flatMap((d) => MODOS.map((m) => diaInicial(d, m))), ...DIAS.map((d) => defaultDay(d))];
  let dias = [];
  const usados = (sin) => {
    const n = new Map();
    dias.forEach((day, i) => { if (i !== sin) for (const [k] of rasgos(day, nivel.topes)) n.set(k, (n.get(k) || 0) + 1); });
    return n;
  };
  for (let i = 0; i < DIAS.length; i++) {
    const n = usados(-1);
    const libres = (l) => l.filter((x) => (n.get(`P:${x.almuerzo.ranuras.proteina}`) || 0) < nivel.topes.proteina);
    const conPez = i < MIN_PESCADO ? libres(inicios.filter(conPescado)) : [];
    dias.push(descenso(nivel, reserva, alAzar(conPez.length ? conPez : libres(inicios)), n, i < MIN_PESCADO));
  }
  log(`${id}: primeros días explorados`);
  // La semana armada día a día sirve de partida si ya cumple.
  const armada = dias.every(esSano) && !excesoVariedad(dias, nivel.topes) ? dias.map((day) => reserva.entrada(day)) : null;
  let sel = elegirSemana(reserva, armada && semanaOk(armada) ? armada : null, azar, 6);
  log(`${id}: ${reserva.size} días válidos; ${sel ? Math.round(total(sel)) : 'sin semana todavía'}`);
  if (!sel) {
    // Faltan proteínas con días válidos (las sardinas casi no caben en los tres repartos): se buscan aparte.
    for (const o of ranurasDe('almuerzo', inicios[0]).find((x) => x.id === 'proteina').opciones.filter((x) => !x.alternativa)) {
      if (reserva.conProteina(o.id) >= 50) continue;
      const day = recocer(inicios, o.id, azar);
      if (day) descenso(nivel, reserva, day, new Map(), conPescado(day), true);
      log(`${id} ${o.id}: ${reserva.conProteina(o.id)} días válidos`);
      if (day) sel = elegirSemana(reserva, null, azar, 6);
      if (sel) break;
    }
  }
  let quietas = 0;
  for (let ronda = 1; ronda <= rondas && quietas < 2; ronda++) {
    if (sel) dias = sel.map((x) => x.day);
    // Alrededor de cada día de la semana (con los topes que dejan los otros seis) y desde dos puntos al azar.
    for (let i = 0; i < DIAS.length; i++) {
      const pez = conPescado(dias[i]) && dias.filter(conPescado).length <= MIN_PESCADO;
      const x = descenso(nivel, reserva, ronda === 1 && sel ? dias[i] : sacudir(dias[i], 3), usados(i), pez);
      if (!sel) dias[i] = x;
    }
    for (let i = 0; i < 2; i++) descenso(nivel, reserva, sacudir(alAzar(i === 0 ? inicios.filter(conPescado) : inicios), 6), usados(i), i === 0);
    const nueva = elegirSemana(reserva, sel, azar, 4);
    quietas = sel && nueva && total(nueva) >= total(sel) - 1e-6 ? quietas + 1 : 0;
    sel = nueva;
    log(`${id} ronda ${ronda}: ${reserva.size} días válidos; ${sel ? Math.round(total(sel)) : 'sin semana todavía'}`);
  }
  const semana = ordenarSemana(sel ? sel.map((x) => x.day) : dias);
  return { dias: semana, cumple: cumpleSemanaNivel(semana, nivel) };
}

// ── Salida ───────────────────────────────────────────────────────────────────────────────────────
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR_NIVELES = join(RAIZ, 'tools/menus');
const mil = (x) => `$${Math.round(x / 1000)} mil`;
const sinAceite = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'aceite'));
const compacto = (dias) => ({
  desayuno: Object.fromEntries(DIAS.map((d) => [d, sinAceite(dias[d].desayuno)])),
  cena: Object.fromEntries(DIAS.map((d) => [d, dias[d].cena])),
  almuerzo: Object.fromEntries(DIAS.map((d) => [d, { plato: platoCercano(dias[d].almuerzo.ranuras), ranuras: sinAceite(dias[d].almuerzo.ranuras) }])),
});

export function serializar(porNivel) {
  const L = [
    '// GENERADO por tools/gen-menus.mjs. No editar a mano: «npm run menus».',
    '// Menús iniciales por precio, con las mismas reglas de salud (ver la herramienta):',
  ];
  for (const id of MODOS) {
    const x = porNivel[id];
    if (!x) continue;
    L.push(`//   ${NIVELES[id].nombre}: ${NIVELES[id].texto}. Notas ${x.notas} · semana ${x.notaSemana} · ${mil(x.costo)} por semana (2 H + 2 M).`);
  }
  L.push(`// Costos: SIPSA del DANE${SIPSA_ACTUAL ? ` (${SIPSA_ACTUAL.ciudad}, ${SIPSA_ACTUAL.semana})` : ''} × ${MARGEN_TIENDA}; lo que no cubre, precios del hogar (dic-2026).`);
  const menus = Object.fromEntries(MODOS.filter((id) => porNivel[id]).map((id) => [id, porNivel[id].menu]));
  L.push(`export const MENUS = ${JSON.stringify(menus, null, 1).replace(/\n\s*/g, ' ')};`, '');
  return L.join('\n');
}

export function resumen(dias) {
  return {
    menu: compacto(dias),
    notas: DIAS.map((d) => valorNotaDia(dias[d], d, H).toFixed(1)).join(' / '),
    notaSemana: notaSemana(dias, H).nota.toFixed(2),
    precios: SIPSA_ACTUAL?.semana ?? null,
    costo: Math.round(costoSemana(dias)),
  };
}

// Con --mejora: el menú publicado (con los precios de esta semana) si aún cumple y el nuevo no baja su costo al menos
// en esa fracción; así el menú no cambia cada semana por unos pesos. null = publicar el nuevo.
export function conservar(id, nuevo, mejora) {
  if (!(mejora > 0)) return null;
  const actual = semanaInicial(id);
  if (!cumpleSemanaNivel(actual, NIVELES[id])) return null;
  const costo = costoSemana(actual);
  if (nuevo.costo <= costo * (1 - mejora)) return null;
  console.error(`${id}: se conserva el menú publicado (${mil(costo)}; el nuevo, ${mil(nuevo.costo)})`);
  return { ...resumen(actual), cumple: true };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
  const niveles = process.argv.includes('--todos') ? MODOS : arg('--nivel') ? [arg('--nivel')] : [];
  mkdirSync(DIR_NIVELES, { recursive: true });
  for (const id of niveles) {
    if (!NIVELES[id]) throw new Error(`Nivel desconocido: ${id}`);
    const t0 = Date.now();
    const { dias, cumple } = generarNivel(id, { log: (m) => console.error(`[${Math.round((Date.now() - t0) / 1000)} s] ${m}`) });
    const r = { ...resumen(dias), cumple };
    writeFileSync(join(DIR_NIVELES, `${id}.json`), `${JSON.stringify(r, null, 1)}\n`);
    console.error(`${id}: ${cumple ? 'cumple' : 'NO CUMPLE'} · notas ${r.notas} · semana ${r.notaSemana} · ${mil(r.costo)}`);
    if (!cumple) process.exitCode = 2;
  }
  if (process.argv.includes('--escribir')) {
    const meses = (Date.now() - Date.parse(PRECIOS_FECHA)) / (30 * 86400e3);
    if (meses > 3) console.log(`::warning::La tabla PRECIOS (tools/precios.mjs) se revisó hace ${Math.floor(meses)} meses: actualiza sobre todo leche y bebida proteica.`);
    const mejora = Number(arg('--mejora') ?? 0);
    const porNivel = {};
    for (const id of MODOS) {
      const f = join(DIR_NIVELES, `${id}.json`);
      // Nunca se publica un menú que falte, que no cumpla o que se calculara con otros precios.
      const x = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
      const pega = !x ? 'no está calculado' : !x.cumple ? 'no cumple las reglas' : x.precios !== (SIPSA_ACTUAL?.semana ?? null) ? `usa los precios de otra semana (${x.precios})` : null;
      if (pega) throw new Error(`${id} ${pega}: no se escribe ningún menú. Calcúlalo con --nivel ${id}.`);
      porNivel[id] = conservar(id, x, mejora) ?? x;
    }
    for (const id of MODOS) writeFileSync(join(DIR_NIVELES, `${id}.json`), `${JSON.stringify(porNivel[id], null, 1)}\n`);
    writeFileSync(join(RAIZ, 'public/js/data/menus.js'), serializar(porNivel));
    writeFileSync(join(RAIZ, 'public/js/data/precios-info.js'), textoPreciosInfo());
    writeFileSync(join(RAIZ, 'public/js/data/precios.js'), textoPrecios());
    console.error('menus.js escrito');
  }
}

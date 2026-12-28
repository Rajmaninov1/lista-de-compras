#!/usr/bin/env node
// Solo desarrollo: genera los tres menús iniciales por precio (public/js/data/menus.js) con reglas
// por categoría, sin menú de referencia:
//   Muy económico → la semana más barata que cumple todas las reglas de salud y de práctica.
//   Económico     → la más barata con las preferencias del hogar y más variedad que Muy económico.
//   Variado       → la de mejor nota y más variedad; el costo solo desempata.
//
// Reglas comunes (todas duras):
//   salud, cada día, para el hogar por defecto y un panel de 1.200 a 3.000 kcal (core/thresholds.js): mínimos de proteína, fibra, hierro, calcio,
//     vitamina C y folato al 90 % de su meta; grasa entre 20 y 35 % de las kcal (con 1 punto de
//     margen); saturada < 10 % (con ½ punto); kcal del día en ±7 % de las de cada persona (con
//     1.200 kcal las porciones mínimas prácticas no dejan bajar de ~+6 %); nota del
//     día ≥ 97 para el hogar por defecto;
//   salud, semana: nota ≥ 97; omega-3 con media ≥ 250 mg/día para cada persona; pescado graso
//     (sardinas, trucha o salmón) al menos 2 días, con arveja o garbanzos;
//   práctica: verduras cocidas (sin ensalada cruda); repollo en una comida por día como mucho y
//     nunca con legumbre; una sola proteína en polvo por noche; ninguna legumbre en días seguidos;
//     topes de repetición por semana según el nivel (NIVELES).
//
//   node tools/gen-menus.mjs --nivel muy_economico            → calcula un nivel (tools/menus/<nivel>.json)
//   node tools/gen-menus.mjs --escribir                       → escribe menus.js con los tres .json
//   node tools/gen-menus.mjs --todos --escribir               → calcula los tres en serie y escribe
// Cada nivel tarda varios minutos; la tarea semanal los corre en paralelo.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS, COMIDAS, defaultDay, diaInicial, aplicarCambio, ranurasDe, itemsDe, claveComida, MODOS, platoCercano } from '../public/js/core/menu.js';
import { FOOD } from '../public/js/data/foods.js';
import { PLATOS } from '../public/js/data/lunches.js';
import { composicion } from '../public/js/core/recommend.js';
import { valorNotaDia, notaSemana } from '../public/js/core/score.js';
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { escalasEnvase } from '../public/js/core/envases.js';
import { umbrales, fraccionGrasa, fraccionSat, cumpleSemana } from '../public/js/core/thresholds.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { planPreparacion } from '../public/js/core/preparacion.js';
import { costoDia, costoSemana, SIPSA_ACTUAL, MARGEN_TIENDA, textoPreciosInfo } from './precios.mjs';

export const NOTA_MIN = 97;
const H = HOGAR_POR_DEFECTO;
// Las reglas de salud se cumplen para el hogar por defecto y para este panel de personas, para que
// el menú sirva a cualquier hogar (de 1.200 a 3.000 kcal); la nota y el costo, con el hogar por defecto.
// Margen bajo los límites de grasa (fracción de las kcal), para que los hogares con kcal entre
// los puntos del panel también los cumplan pese al redondeo de las porciones.
export const MARGEN = { grasa: 0.01, sat: 0.005 };
export const TOL_KCAL = 0.07;
export const PANEL = [
  { genero: 'M', kcal: 1200, suplementos: false }, { genero: 'M', kcal: 1600, suplementos: false },
  { genero: 'H', kcal: 1200, suplementos: false }, { genero: 'H', kcal: 2200, suplementos: false },
  { genero: 'H', kcal: 3000, suplementos: false },
];

// ── Reglas de práctica (comunes) ─────────────────────────────────────────────────────────────────
export const VERDURAS_CRUDAS = new Set(['ensalada']);
const POLVOS = new Set(['proteina_vegetal', 'bebida_proteica']);
const tieneRepollo = (food) => FOOD[food].compra.item === 'repollo' || !!FOOD[food].compra.partes?.some((p) => p.item === 'repollo');
const cacheRepollo = new Map();
export function conRepollo(comida, day) {
  const k = `${comida}|${claveComida(comida, day)}`;
  if (!cacheRepollo.has(k)) cacheRepollo.set(k, itemsDe(comida, day).some((x) => tieneRepollo(x.food)));
  return cacheRepollo.get(k);
}
export const comidasConRepollo = (day) => COMIDAS.filter((c) => conRepollo(c, day)).length;
export const unPolvo = (day) => [day.cena.proteina, day.cena.complemento].filter((x) => POLVOS.has(x)).length <= 1;
export const legumbreConRepollo = (day) => day.almuerzo.ranuras.legumbre !== 'sin_legumbre' && conRepollo('almuerzo', day);
export const sinCrudas = (day) => ![day.desayuno.verdura, day.almuerzo.ranuras.verdura].some((v) => VERDURAS_CRUDAS.has(v));
// Reglas de práctica de un día que no se cumplen (0 = cumple).
export const fallosPractica = (day) => (sinCrudas(day) ? 0 : 1) + (unPolvo(day) ? 0 : 1)
  + (legumbreConRepollo(day) ? 1 : 0) + Math.max(0, comidasConRepollo(day) - 1);

export const MIN_PESCADO = 2;
export const PESCADO_GRASO = new Set(['sardinas', 'trucha', 'salmon']);
export const LEGUMBRE_CON_PESCADO = new Set(['arveja', 'garbanzos']);
const conPescado = (day) => PESCADO_GRASO.has(day.almuerzo.ranuras.proteina);

// ── Niveles ──────────────────────────────────────────────────────────────────────────────────────
// topes: veces por semana como mucho — comida completa igual, proteína del almuerzo, detalle
// (fruta, pan, fruto seco, verdura del desayuno, carbohidrato del almuerzo, cereal y semilla de la
// cena), cada legumbre y cada verdura del almuerzo.
export const NIVELES = {
  muy_economico: {
    nombre: 'Muy económico', objetivo: 'costo',
    topes: { comida: 2, proteina: 2, detalle: 3, legumbre: 2, verduraAlmuerzo: 4 },
    texto: 'la semana más barata que cumple todas las reglas',
  },
  economico: {
    nombre: 'Económico', objetivo: 'costo',
    topes: { comida: 2, proteina: 2, detalle: 2, legumbre: 2, verduraAlmuerzo: 3, rojo: 1 },
    // Preferencias del hogar: huevos con queso al desayuno; jueves de fajitas (tortillas con pollo o
    // cerdo); sin atún; res o cerdo (pernil incluido) una vez por semana.
    preferencias: (day, d) => (day.desayuno.proteina === 'huevos_queso' ? 0 : 1)
      + (day.almuerzo.ranuras.proteina === 'atun' ? 1 : 0)
      + (d === 'jue' && !(day.almuerzo.ranuras.carbohidrato === 'tortillas' && ['pechuga', 'cerdo'].includes(day.almuerzo.ranuras.proteina)) ? 1 : 0),
    texto: 'la más barata con huevos y queso al desayuno, fajitas el jueves, sin atún, res o cerdo una vez y más variedad',
  },
  variado: {
    nombre: 'Variado', objetivo: 'nota',
    topes: { comida: 1, proteina: 1, detalle: 2, legumbre: 2, verduraAlmuerzo: 2 },
    texto: 'la de mejor nota con la mayor variedad (ninguna comida ni proteína repetida); el costo solo desempata',
  },
};

export function rasgos(day, topes) {
  const { desayuno: de, cena: ce, almuerzo: al } = day;
  const p = al.ranuras.proteina;
  const out = [
    [`D:${JSON.stringify(de)}`, topes.comida], [`A:${composicion(day)}`, topes.comida],
    [`C:${JSON.stringify(ce)}`, topes.comida], [`P:${p}`, topes.proteina],
    [`fruta-d:${de.fruta}`, topes.detalle], [`fruta-c:${ce.fruta}`, topes.detalle], [`pan:${de.pan}`, topes.detalle],
    [`fruto:${de.fruto_seco}`, topes.detalle], [`carbo:${al.ranuras.carbohidrato}`, topes.detalle],
    [`verdura-d:${de.verdura}`, topes.detalle], [`cereal-c:${ce.cereal}`, topes.detalle + 2], [`semilla-c:${ce.semilla}`, topes.detalle + 2],
    [`verdura-a:${al.ranuras.verdura}`, topes.verduraAlmuerzo],
  ];
  if (al.ranuras.legumbre !== 'sin_legumbre') out.push([`legumbre:${al.ranuras.legumbre}`, topes.legumbre]);
  if (topes.rojo && ['res', 'cerdo', 'pernil'].includes(p)) out.push(['rojo', topes.rojo]);
  return out;
}

// Repeticiones de más en la semana (0 = cumple), con la regla de legumbres en días seguidos.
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
  DIAS.forEach((d, i) => {
    const sig = DIAS[(i + 1) % DIAS.length];
    const l = dias[d]?.almuerzo.ranuras.legumbre;
    if (l && l !== 'sin_legumbre' && dias[sig] && dias[sig].almuerzo.ranuras.legumbre === l) exceso += 1;
  });
  return exceso;
}

// Pescado graso al menos MIN_PESCADO días (con arveja o garbanzos); en una semana a medio armar solo
// cuenta lo que ya no cabe en los días que faltan.
export function excesoPescado(dias) {
  const dec = DIAS.filter((d) => dias[d]);
  const conPez = dec.filter((d) => conPescado(dias[d]));
  let exceso = Math.max(0, MIN_PESCADO - conPez.length - (DIAS.length - dec.length));
  for (const d of conPez) if (!LEGUMBRE_CON_PESCADO.has(dias[d].almuerzo.ranuras.legumbre)) exceso += 1;
  return exceso;
}

// ── Salud de un día: cuánto falta para cumplir (0 = cumple) ─────────────────────────────────────
const cacheSalud = new Map();
export function faltaSalud(day, dia, hogar = H) {
  const k = `${dia}|${JSON.stringify(day)}`;
  if (cacheSalud.has(k)) return cacheSalud.get(k);
  const esc = escalasEnvase(day, dia, hogar);
  let f = 0;
  for (const p of [...hogar, ...PANEL]) {
    const v = nutrientesDia(day, dia, p, hogar.includes(p) ? esc : null);
    const u = umbrales(p);
    for (const [key, x] of Object.entries(u.min)) f += Math.max(0, 1 - v[key] / x);
    const fg = fraccionGrasa(v);
    f += 10 * (Math.max(0, fg - (u.grasaMax - MARGEN.grasa)) + Math.max(0, u.grasaMin + MARGEN.grasa - fg)
      + Math.max(0, fraccionSat(v) - (u.satMax - MARGEN.sat)));
    // Energía: el día en ±TOL_KCAL de las kcal de la persona (las porciones prácticas no se pasan).
    f += Math.max(0, Math.abs(v.kcal / p.kcal - 1) - TOL_KCAL);
  }
  f += Math.max(0, NOTA_MIN - valorNotaDia(day, dia, hogar)) / 10;
  if (cacheSalud.size > 200000) cacheSalud.clear();
  cacheSalud.set(k, f);
  return f;
}

export function cumpleDia(day, dia, nivel) {
  return faltaSalud(day, dia) === 0 && fallosPractica(day) === 0 && (nivel.preferencias?.(day, dia) ?? 0) === 0;
}

// Día de cocina (domingo) de 3 a 4 h, con los platos sugeridos de la pestaña Preparar.
export const DOMINGO_MAX_MIN = 240;
export const minutosDomingo = (dias) => planPreparacion(dias, H, {}).plan.total;

export function cumpleSemanaNivel(dias, nivel) {
  if (excesoVariedad(dias, nivel.topes) || excesoPescado(dias)) return false;
  if (minutosDomingo(dias) > DOMINGO_MAX_MIN) return false;
  if (notaSemana(dias, H).nota < NOTA_MIN) return false;
  for (const p of [...H, ...PANEL]) if (!cumpleSemana(DIAS.map((d) => nutrientesDia(dias[d], d, p)))) return false;
  return DIAS.every((d) => cumpleDia(dias[d], d, nivel));
}

// ── Búsqueda local ───────────────────────────────────────────────────────────────────────────────
const PEN = 1e7; // por unidad de regla incumplida: domina cualquier diferencia de costo o nota

function movimientos(day) {
  const out = [];
  for (const p of PLATOS) if (p.id !== day.almuerzo.plato) out.push({ comida: 'almuerzo', ranura: 'plato', opcion: p.id });
  for (const comida of COMIDAS) {
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false || r.id === 'aceite') continue;
      const actual = comida === 'almuerzo' ? day.almuerzo.ranuras[r.id] : day[comida][r.id];
      for (const o of r.opciones) {
        if (o.id !== actual && !(r.id === 'verdura' && VERDURAS_CRUDAS.has(o.id))) out.push({ comida, ranura: r.id, opcion: o.id });
      }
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

// Valor a minimizar de un día con el resto de la semana fijo.
function valor(nivel, dias, d, x, pescado) {
  const w = { ...dias, [d]: x };
  // Una regla de salud incumplida cuenta al menos 1 entera (más lo que falte), para que una décima
  // de nota nunca compense quedarse corto por poco.
  const fs = faltaSalud(x, d);
  const reglas = (fs > 0 ? 1 + fs : 0) + fallosPractica(x) + (nivel.preferencias?.(x, d) ?? 0)
    + excesoVariedad(w, nivel.topes) + excesoPescado(w) + (pescado && !conPescado(x) ? 1 : 0);
  const base = nivel.objetivo === 'nota' ? -1e5 * valorNotaDia(x, d, H) + costoDia(x, d) : costoDia(x, d);
  return PEN * reglas + base;
}

function descenso(nivel, dias, d, inicio, pescado) {
  let day = inicio;
  let v = valor(nivel, dias, d, day, pescado);
  const mejorDe = (vecinos) => {
    let mejor = null;
    for (const x of vecinos) {
      const vx = valor(nivel, dias, d, x, pescado);
      if (vx < v - 1e-6 && (!mejor || vx < mejor.v)) mejor = { x, v: vx };
    }
    return mejor;
  };
  for (;;) {
    const m = mejorDe(vecinos1(day)) ?? mejorDe(vecinos2(day));
    if (!m) return { day, v };
    day = m.x; v = m.v;
  }
}

const PROT_INICIO = ['pechuga', 'pernil', 'cerdo', 'sardinas', 'trucha', 'huevo', 'tilapia', 'res'];
function inicios(d, extra = []) {
  const base = [...extra, defaultDay(d), ...MODOS.map((m) => diaInicial(d, m))];
  const out = base.flatMap((x) => [x, ...PROT_INICIO.map((p) => aplicarCambio(x, { comida: 'almuerzo', ranura: 'proteina', opcion: p }))]);
  return [...new Map(out.map((x) => [JSON.stringify(x), x])).values()];
}

// Domingo demasiado largo: cambios de una opción que ahorran minutos sin romper ninguna regla, el de
// menor costo (o pérdida de nota) por minuto ahorrado, hasta caber en DOMINGO_MAX_MIN. Se hace al
// final porque planificar el domingo es lento para hacerlo en cada vecino de la búsqueda.
function recortarDomingo(nivel, dias, pescadoEn, log) {
  let m = minutosDomingo(dias);
  while (m > DOMINGO_MAX_MIN) {
    let mejor = null;
    for (const d of DIAS) {
      const v0 = valor(nivel, dias, d, dias[d], pescadoEn.has(d));
      for (const x of vecinos1(dias[d])) {
        const v = valor(nivel, dias, d, x, pescadoEn.has(d));
        if (v >= PEN && v0 < PEN) continue;
        const mx = minutosDomingo({ ...dias, [d]: x });
        if (mx >= m) continue;
        const costo = (v - v0) / (m - mx);
        if (!mejor || costo < mejor.costo) mejor = { d, x, mx, costo };
      }
    }
    if (!mejor) break;
    dias = { ...dias, [mejor.d]: mejor.x };
    log(`domingo: ${m} → ${mejor.mx} min (${mejor.d})`);
    m = mejor.mx;
  }
  return dias;
}

function optimizarDia(nivel, dias, d, pescado, todos = false) {
  let mejor = null;
  // Descenso completo solo desde los inicios más prometedores (los 4 de menor valor); para reparar un
  // día que sigue sin cumplir, desde todos.
  const lista = inicios(d, dias[d] ? [dias[d]] : []).map((x) => ({ x, v: valor(nivel, dias, d, x, pescado) }))
    .sort((a, b) => a.v - b.v).slice(0, todos ? Infinity : 4);
  for (const { x } of lista) {
    const r = descenso(nivel, dias, d, x, pescado);
    if (!mejor || r.v < mejor.v) mejor = r;
  }
  return mejor;
}

export function generarNivel(id, { log = () => {} } = {}) {
  const nivel = NIVELES[id];
  const construir = (pescadoEn) => {
    let dias = {};
    for (const d of DIAS) {
      dias = { ...dias, [d]: optimizarDia(nivel, dias, d, pescadoEn.has(d)).day };
      log(`${id} ${d} construido`);
    }
    for (let pasada = 0; pasada < 3; pasada++) {
      let cambio = false;
      for (const d of DIAS) {
        const r = optimizarDia(nivel, dias, d, pescadoEn.has(d));
        if (JSON.stringify(r.day) !== JSON.stringify(dias[d])) { dias = { ...dias, [d]: r.day }; cambio = true; }
      }
      log(`${id} pasada ${pasada + 1}${cambio ? '' : ' (sin cambios)'}`);
      if (!cambio) break;
    }
    // Reparación: un día que aún incumple alguna regla se busca desde todos los inicios.
    for (const d of DIAS) {
      if (valor(nivel, dias, d, dias[d], pescadoEn.has(d)) < PEN) continue;
      const r = optimizarDia(nivel, dias, d, pescadoEn.has(d), true);
      if (r.v < valor(nivel, dias, d, dias[d], pescadoEn.has(d))) dias = { ...dias, [d]: r.day };
      log(`${id} ${d} reparado${r.v < PEN ? '' : ' (sigue sin cumplir)'}`);
    }
    return recortarDomingo(nivel, dias, pescadoEn, log);
  };
  let dias = construir(new Set());
  if (!cumpleSemanaNivel(dias, nivel)) {
    // Omega-3 o nota de la semana: pescado obligatorio en los días con pescado o, si no hay, mar y vie.
    const conPez = DIAS.filter((d) => conPescado(dias[d]));
    log(`${id}: la semana no cumple; se exige pescado en ${conPez.length >= MIN_PESCADO ? conPez.join(', ') : 'mar, vie'}`);
    dias = construir(new Set(conPez.length >= MIN_PESCADO ? conPez : ['mar', 'vie']));
  }
  return { dias, cumple: cumpleSemanaNivel(dias, nivel) };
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
    '// Menús iniciales por precio, con las mismas reglas de salud y de práctica (ver la herramienta):',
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
    costo: Math.round(costoSemana(dias)),
  };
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
    const porNivel = {};
    for (const id of MODOS) {
      const f = join(DIR_NIVELES, `${id}.json`);
      if (existsSync(f)) porNivel[id] = JSON.parse(readFileSync(f, 'utf8'));
    }
    writeFileSync(join(RAIZ, 'public/js/data/menus.js'), serializar(porNivel));
    writeFileSync(join(RAIZ, 'public/js/data/precios-info.js'), textoPreciosInfo());
    console.error(`menus.js escrito con: ${Object.keys(porNivel).join(', ')}`);
  }
}

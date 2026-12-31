// Calificación (§7A). Las notas se calculan sin redondear; solo se redondean al mostrarse.

import { NUTRIENTS, NUTRIENTS_DIA, VARIEDAD, metaDe, ulDe, maxDe } from '../data/nutrients.js';
import { perfilDe } from '../data/targets.js';
import { FOOD, NUTRIENT_KEYS } from '../data/foods.js';
import { ITEM } from '../data/purchase.js';
import { DIAS, COMIDAS, itemsDe } from './menu.js';
import { nutrientesDia, vacio, sumar } from './nutrition.js';
import { cambiosHogar } from './persona-dia.js';
import { escalasEnvase as escalasHogar } from './envases.js';
import { comidasFuera, FUERA_VACIO } from './household.js';
import { acotarKcal } from './portions.js';

const ORDEN = Object.fromEntries([...NUTRIENTS, VARIEDAD].map((n, i) => [n.id, i]));
const pct = (v, clave, factor) => (v.kcal > 0 ? (100 * factor * v[clave]) / v.kcal : 0);

// Subpuntaje s ∈ [0, 1], dirección ('bajo' | 'alto' | null) y desviación relativa respecto a la meta
// o al límite más cercano (desv: −0,57 = 57 % por debajo; +0,2 = 20 % por encima; 0 = dentro).
// edad: perfilDe(persona) o solo el grupo de edad («51-70»).
export function subpuntaje(n, v, genero, K, edad) {
  switch (n.tipo) {
    case 'objetivo': {
      const d = Math.abs(v.kcal - K) / K;
      const s = d <= 0.05 ? 1 : Math.max(0, 1 - (d - 0.05) / 0.2);
      return { s, dir: v.kcal < K ? 'bajo' : 'alto', desv: (v.kcal - K) / K };
    }
    case 'minimo': {
      const val = v[n.clave];
      const ul = ulDe(n, edad);
      if (ul && val > ul) return { s: Math.max(0, 1 - (val - ul) / ul), dir: 'alto', desv: (val - ul) / ul };
      const meta = metaDe(n, genero, K, edad);
      return { s: Math.min(1, val / meta), dir: 'bajo', desv: Math.min(0, val / meta - 1) };
    }
    case 'rango': {
      const p = pct(v, n.clave, n.factor);
      const [a, b] = n.rango;
      if (p < a) return { s: Math.max(0, 1 - (a - p) / 15), dir: 'bajo', desv: (p - a) / a };
      if (p > b) return { s: Math.max(0, 1 - (p - b) / 15), dir: 'alto', desv: (p - b) / b };
      return { s: 1, dir: null, desv: 0 };
    }
    case 'maximo': {
      const val = n.maxPct !== undefined ? pct(v, n.clave, n.factor) : v[n.clave];
      const lim = n.maxPct !== undefined ? n.maxPct : maxDe(n, edad);
      return { s: val <= lim ? 1 : Math.max(0, 1 - (val - lim) / lim), dir: 'alto', desv: Math.max(0, val / lim - 1) };
    }
    default: throw new Error(`tipo desconocido ${n.tipo}`);
  }
}

// Nota de una persona a partir de su vector diario (o medio). semanal: incluir también los
// nutrientes que se califican en la semana (v es entonces la media semanal).
export function notaPersona(v, persona, { semanal = false } = {}) {
  const K = acotarKcal(persona.kcal);
  let num = 0; let den = 0;
  const subs = [];
  const pf = perfilDe(persona);
  for (const n of semanal ? NUTRIENTS : NUTRIENTS_DIA) {
    const { s, dir, desv } = subpuntaje(n, v, persona.genero, K, pf);
    num += n.peso * s; den += n.peso;
    subs.push({ id: n.id, nombre: n.nombre, peso: n.peso, s, dir, desv });
  }
  return { nota: (100 * num) / den, subs };
}

// Listas «Bajo en / Alto en» a partir de los subpuntajes de varias personas. Además de los nombres
// (bajo, alto) da bajoDet y altoDet: [{ nombre, desv }], con la desviación media de las personas
// en las que ese nutriente queda bajo o alto.
export function listas(subsPorPersona, max) {
  const res = {};
  for (const dir of ['bajo', 'alto']) {
    const acum = new Map();
    for (const subs of subsPorPersona) {
      const porNombre = new Map(); // dedup por persona: menor s en esa dirección
      for (const x of subs) {
        if (x.dir !== dir || x.s >= 0.9) continue;
        const prev = porNombre.get(x.nombre);
        if (!prev || x.s < prev.s) porNombre.set(x.nombre, x);
      }
      for (const [nombre, x] of porNombre) {
        const a = acum.get(nombre) || { nombre, w: 0, orden: ORDEN[x.id], desv: 0, n: 0 };
        a.w += x.peso * (1 - x.s);
        a.orden = Math.min(a.orden, ORDEN[x.id]);
        a.desv += x.desv ?? 0; a.n += 1;
        acum.set(nombre, a);
      }
    }
    const orden = [...acum.values()].sort((a, b) => b.w - a.w || a.orden - b.orden).slice(0, max);
    res[dir] = orden.map((a) => a.nombre);
    res[`${dir}Det`] = orden.map((a) => ({ nombre: a.nombre, desv: a.desv / a.n }));
  }
  return res;
}

function detallePersona(v, p) {
  const { nota, subs } = notaPersona(v, p);
  const l = listas([subs], Infinity); // por persona, todos: lo de la línea general siempre aparece en alguien
  return { id: p.id, nombre: p.nombre, genero: p.genero, kcal: p.kcal, nota, subs, bajo: l.bajo, alto: l.alto, bajoDet: l.bajoDet, altoDet: l.altoDet };
}

// Nota de un día para el hogar.
// La nota califica el menú, no quién come en casa: las latas enteras se ajustan como si todos comieran
// en casa (si no, quien come fuera cambiaría las porciones de sardinas o atún de los demás y su nota).
function escalasEnvase(day, dia, hogar) {
  return escalasHogar(day, dia, hogar.some((p) => comidasFuera(p)) ? hogar.map((p) => ({ ...p, fuera: FUERA_VACIO })) : hogar);
}

export function notaDia(day, dia, hogar) {
  const esc = escalasEnvase(day, dia, hogar);
  const personas = hogar.map((p) => detallePersona(nutrientesDia(day, dia, p, esc), p));
  const nota = personas.reduce((s, x) => s + x.nota, 0) / personas.length;
  const l = listas(personas.map((x) => x.subs), 3);
  return { nota, personas, bajo: l.bajo, alto: l.alto, bajoDet: l.bajoDet, altoDet: l.altoDet };
}

// Solo el número (para recomendaciones: barato y sin listas).
export function valorNotaDia(day, dia, hogar) {
  let s = 0;
  const esc = escalasEnvase(day, dia, hogar);
  for (const p of hogar) s += notaPersona(nutrientesDia(day, dia, p, esc), p).nota;
  return s / hogar.length;
}

// Lo que comparan el optimizador y las sugerencias: la nota menos PENALIZACION_CAMBIO puntos por cada
// cambio que necesita quien no come algo (core/persona-dia.js). A igualdad de nota, o con poca diferencia,
// se prefiere el día que sirve el mismo plato a más personas; la nota que se muestra no cambia.
export const PENALIZACION_CAMBIO = 0.75;
export function valorOptimizar(day, dia, hogar) {
  const v = valorNotaDia(day, dia, hogar);
  return hogar.some((p) => p.excluye?.length) ? v - PENALIZACION_CAMBIO * cambiosHogar(day, dia, hogar) : v;
}

const PESO_DIA = NUTRIENTS_DIA.reduce((s, n) => s + n.peso, 0);
const SEMANALES = NUTRIENTS.filter((n) => n.semanal);
const PESO_SEMANAL = SEMANALES.reduce((s, n) => s + n.peso, 0);

// Plantas distintas de la semana. Las formas del mismo alimento cuentan una vez (arroz blanco e integral; pan y
// pasta de trigo; arepa, mazorca y hojuelas de maíz). Sin polvos ni aceite.
const CATEGORIAS_PLANTA = new Set(['frutas', 'verduras', 'granos', 'legumbres', 'frutos_secos']);
const MISMA_PLANTA = {
  arroz_blanco: 'arroz', arroz_integral: 'arroz', tomate_salsa: 'tomate', granola: 'avena',
  pan_integral: 'trigo', tostadas_integrales: 'trigo', tortillas: 'trigo', pasta_integral: 'trigo',
  arepa_maiz: 'maiz', hojuelas_maiz: 'maiz', mazorca: 'maiz',
};
export function plantasSemana(dias) {
  const out = new Set();
  for (const d of DIAS) {
    for (const c of COMIDAS) {
      for (const { food } of itemsDe(c, dias[d])) {
        const { compra } = FOOD[food];
        for (const id of compra.partes ? compra.partes.map((p) => p.item) : [compra.item]) {
          if (CATEGORIAS_PLANTA.has(ITEM[id].cat)) out.add(MISMA_PLANTA[id] ?? id);
        }
      }
    }
  }
  return out;
}

// Nota de la semana por persona: media de sus 7 notas diarias combinada con los nutrientes
// semanales (omega-3) calificados sobre la media de la semana y con la variedad de plantas, cada uno
// con su peso. `nutricion`: la misma nota sin la variedad (la que exige el generador de menús).
// Listas sobre medias semanales de nutrientes.
export function notaSemana(dias, hogar) {
  const notasDia = DIAS.map((d) => notaDia(dias[d], d, hogar));
  const escs = Object.fromEntries(DIAS.map((d) => [d, escalasEnvase(dias[d], d, hogar)]));
  const sVar = Math.min(1, plantasSemana(dias).size / VARIEDAD.meta);
  const subVariedad = { id: VARIEDAD.id, nombre: VARIEDAD.nombre, peso: VARIEDAD.peso, s: sVar, dir: 'bajo', desv: sVar - 1 };
  const personas = hogar.map((p, i) => {
    let tot = vacio();
    for (const d of DIAS) tot = sumar(tot, nutrientesDia(dias[d], d, p, escs[d]));
    const media = {};
    for (const k of NUTRIENT_KEYS) media[k] = tot[k] / DIAS.length;
    const subs = [...notaPersona(media, p, { semanal: true }).subs, subVariedad];
    const l = listas([subs], Infinity); // por persona, todos: lo de la línea general siempre aparece en alguien
    const mediaDias = notasDia.reduce((s, x) => s + x.personas[i].nota, 0) / DIAS.length;
    const sem = subs.filter((x) => SEMANALES.some((n) => n.id === x.id)).reduce((s, x) => s + x.peso * x.s, 0);
    const puntos = (mediaDias / 100) * PESO_DIA + sem;
    const nutricion = (100 * puntos) / (PESO_DIA + PESO_SEMANAL);
    const notaP = (100 * (puntos + VARIEDAD.peso * sVar)) / (PESO_DIA + PESO_SEMANAL + VARIEDAD.peso);
    return { id: p.id, nombre: p.nombre, genero: p.genero, kcal: p.kcal, nota: notaP, nutricion, subs, bajo: l.bajo, alto: l.alto, bajoDet: l.bajoDet, altoDet: l.altoDet };
  });
  const nota = personas.reduce((s, x) => s + x.nota, 0) / personas.length;
  const l = listas(personas.map((x) => x.subs), 3);
  const nutricion = personas.reduce((s, x) => s + x.nutricion, 0) / personas.length;
  return { nota, nutricion, notasDia, personas, bajo: l.bajo, alto: l.alto, bajoDet: l.bajoDet, altoDet: l.altoDet };
}

export function mostrar(nota) {
  const n = Math.floor(nota + 0.5);
  const letra = n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : n >= 60 ? 'D' : 'E';
  return { numero: n, letra };
}

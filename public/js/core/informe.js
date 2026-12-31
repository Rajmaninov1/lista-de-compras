// Informe de nutrientes por persona (para la nutricionista o un usuario avanzado): lo que aporta el menú
// de un día, o la media diaria de la semana, frente a la meta de cada persona. Usa las mismas metas que la
// nota (data/nutrients.js, data/targets.js). Las comidas fuera de casa cuentan como la comida del menú.

import { NUTRIENTS, metaDe, ulDe, maxDe } from '../data/nutrients.js';
import { perfilDe } from '../data/targets.js';
import { nutrientesDia } from './nutrition.js';
import { escalasEnvase } from './envases.js';
import { acotarKcal, porcionesComida } from './portions.js';
import { FOOD } from '../data/foods.js';
import { umbrales } from './thresholds.js';
import { DIAS, COMIDAS, tipoCena } from './menu.js';

export const UNIDAD = {
  kcal: 'kcal', prot: 'g', carb: 'g', grasa: 'g', fibra: 'g', grasaSat: 'g', azLibre: 'g', sodio: 'mg',
  vitA: 'µg', vitC: 'mg', vitD: 'µg', vitE: 'mg', vitK: 'µg', b1: 'mg', b2: 'mg', b3: 'mg', b6: 'mg',
  folato: 'µg', b12: 'µg', colina: 'mg', calcio: 'mg', hierro: 'mg', magnesio: 'mg', fosforo: 'mg',
  potasio: 'mg', zinc: 'mg', selenio: 'µg', cobre: 'mg', ala: 'g', omega3: 'g',
};

// Grupos del informe, en este orden.
export const GRUPOS_INFORME = [
  { id: 'energia', nombre: 'Energía y macronutrientes', claves: ['kcal', 'prot', 'carb', 'grasa', 'grasaSat', 'azLibre', 'fibra'] },
  { id: 'minerales', nombre: 'Minerales', claves: ['calcio', 'hierro', 'magnesio', 'fosforo', 'potasio', 'zinc', 'selenio', 'cobre', 'sodio'] },
  { id: 'vitaminas', nombre: 'Vitaminas', claves: ['vitA', 'vitC', 'vitD', 'vitE', 'vitK', 'b1', 'b2', 'b3', 'b6', 'folato', 'b12', 'colina'] },
  { id: 'grasas', nombre: 'Omega-3', claves: ['ala', 'omega3'] },
];

const pct = (x, y) => (y > 0 ? (100 * x) / y : null);

// Media diaria de los vectores de nutrientes.
function media(vs) {
  const m = {};
  for (const v of vs) for (const [k, x] of Object.entries(v)) m[k] = (m[k] ?? 0) + x / vs.length;
  return m;
}

// Vector de nutrientes de una persona: un día (dia) o la media de la semana (dia = null).
export function nutrientesPersona(dias, hogar, p, dia = null) {
  const ds = dia ? [dia] : DIAS;
  return media(ds.map((d) => nutrientesDia(dias[d], d, p, escalasEnvase(dias[d], d, hogar))));
}

// Filas del informe de una persona. Cada fila: { clave, nombre, unidad, valor, meta, tipo, pct, energia,
// texto de la meta, estado: 'ok' | 'bajo' | 'alto' }.
export function filasPersona(v, p, { semana = false } = {}) {
  const K = acotarKcal(p.kcal);
  const pf = perfilDe(p);
  const porClave = new Map();
  for (const n of NUTRIENTS) if (!porClave.has(n.clave) || n.tipo === 'minimo') porClave.set(n.clave, n);
  const minimos = umbrales(p).min; // «bajo» donde la regla de salud lo marca (no antes)
  const rangos = Object.fromEntries(NUTRIENTS.filter((n) => n.tipo === 'rango').map((n) => [n.clave, n]));
  const filas = [];
  for (const g of GRUPOS_INFORME) {
    for (const clave of g.claves) {
      const n = porClave.get(clave);
      if (!n) continue;
      if (n.semanal && !semana) continue; // omega-3 de pescado: regla de la semana
      const valor = v[clave] ?? 0;
      const f = { grupo: g.id, clave, nombre: n.nombre.charAt(0).toUpperCase() + n.nombre.slice(1), unidad: UNIDAD[clave], valor, tipo: n.tipo, estado: 'ok', meta: null, metaTxt: '', pct: null, energia: null };
      const r = rangos[clave];
      if (r) f.energia = pct(r.factor * valor, v.kcal);
      if (n.tipo === 'objetivo') {
        f.meta = K; f.pct = pct(valor, K); f.metaTxt = `${Math.round(K)} kcal`;
        if (f.pct < 90) f.estado = 'bajo'; else if (f.pct > 110) f.estado = 'alto';
      } else if (n.tipo === 'minimo') {
        f.meta = metaDe(n, p.genero, K, pf); f.pct = pct(valor, f.meta);
        const ul = ulDe(n, pf);
        f.ul = ul ?? null;
        f.metaTxt = `≥ ${redondeo(f.meta)} ${f.unidad}`;
        if (minimos[clave] != null ? valor < minimos[clave] : f.pct < 90) f.estado = 'bajo'; else if (ul && valor > ul) f.estado = 'alto';
        if (r) f.metaTxt += ` · ${r.rango[0]}–${r.rango[1]} % de la energía`;
      } else if (n.tipo === 'rango') {
        f.metaTxt = `${n.rango[0]}–${n.rango[1]} % de la energía`;
        if (f.energia < n.rango[0]) f.estado = 'bajo'; else if (f.energia > n.rango[1]) f.estado = 'alto';
      } else if (n.tipo === 'maximo') {
        if (n.maxPct) {
          f.energia = pct(n.factor * valor, v.kcal);
          f.metaTxt = `< ${n.maxPct} % de la energía`;
          if (f.energia > n.maxPct) f.estado = 'alto';
        } else {
          f.meta = maxDe(n, pf); f.pct = pct(valor, f.meta);
          f.metaTxt = `≤ ${redondeo(f.meta)} ${f.unidad}`;
          if (valor > f.meta) f.estado = 'alto';
        }
      }
      filas.push(f);
    }
  }
  return filas;
}

// Redondeo de lectura: enteros desde 10; una cifra decimal por debajo; dos por debajo de 1.
export function redondeo(x) {
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  const d = a >= 10 ? 0 : a >= 1 ? 1 : 2;
  return x.toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: 0 });
}

// De dónde sale la proteína (para la nutricionista): animal, vegetal o polvos (proteína vegetal y bebidas
// en polvo, fortificadas).
export const PROTEINA_ANIMAL = new Set(['huevo', 'queso_campesino', 'leche', 'yogur_griego', 'pechuga', 'pernil', 'cerdo', 'res',
  'trucha', 'tilapia', 'salmon', 'sardinas', 'atun']);
export const PROTEINA_POLVOS = new Set(['proteina_vegetal', 'bebida_proteica', 'bebida_almendras']);
export const origenProteina = (food) => (PROTEINA_POLVOS.has(food) ? 'polvos' : PROTEINA_ANIMAL.has(food) ? 'animal' : 'vegetal');

// Proteína de una persona por comida y por origen: media diaria de la semana (g), y cuántas cenas son saladas.
export function proteinaPersona(dias, hogar, p) {
  const out = { comidas: { desayuno: 0, almuerzo: 0, cena: 0 }, origen: { animal: 0, vegetal: 0, polvos: 0 }, total: 0 };
  for (const d of DIAS) {
    const esc = escalasEnvase(dias[d], d, hogar);
    for (const c of COMIDAS) {
      for (const x of porcionesComida(c, dias[d], d, p, esc)) {
        const g = (x.g * FOOD[x.food].por100.prot) / 100 / DIAS.length;
        out.comidas[c] += g; out.origen[origenProteina(x.food)] += g; out.total += g;
      }
    }
  }
  return out;
}
export const cenasSaladas = (dias) => DIAS.filter((d) => tipoCena(dias[d]) === 'salada').length;

// Informe completo: una entrada por persona.
export function informeNutrientes(dias, hogar, dia = null) {
  return hogar.map((p, i) => ({ persona: p, nombre: p.nombre || `Persona ${i + 1}`, filas: filasPersona(nutrientesPersona(dias, hogar, p, dia), p, { semana: !dia }) }));
}

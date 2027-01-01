// Porciones por persona, por categorías y sin depender de ningún menú de referencia.
//
// Cada opción trae una porción de referencia para un adulto de REF_KCAL. Para una persona de K kcal:
//   1. Objetivo de cada comida: T = K × reparto[comida] (el hogar elige el reparto en Ajustes).
//   2. Escala por categoría (rol del alimento, data/foods-base.js):
//      - verduras y hojas («fijo»): misma porción para todos los mayores de 13; menos para los niños (FACTOR_VERDURA);
//      - fruta: √(K / REF_KCAL), entre 0,75 y 1,15 (una fruta mediana o pequeña);
//      - proteicos: √(K / REF_KCAL), entre 0,75 y 1,4 (menos si con pocas kcal no caben en la comida);
//      - grasas y polvos (frutos secos, semillas, aceite, bebidas en polvo): (K / REF_KCAL)^0,75, entre 0,6 y 1,3;
//      - energéticos (cereal, pan, arepa, tubérculo): llenan lo que falta hasta T.
//   3. Reglas prácticas (abajo): pan del desayuno ≥ ½ porción, mínimos servibles del almuerzo,
//      avena mínima de la cena y equilibrio del día a través del desayuno.

import { FOOD, gramos } from '../data/foods.js';
import { DESAYUNO } from '../data/breakfast.js';
import { CENA as CENA_DATOS } from '../data/dinner.js';
import { itemsDe, claveComida, COMIDAS } from './menu.js';
import { diaDePersona, sinExclusiones } from './persona-dia.js';
import { perfilDe, esMenor, META_PROT } from '../data/targets.js';

// Kcal por defecto de una persona nueva (se cambian en Ajustes).
export const K0 = { H: 1900, M: 1230 };
export const REF_KCAL = 1900;
export const KCAL_MIN = 1200;
export const KCAL_MAX = 3000;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const acotarKcal = (K) => clamp(K, KCAL_MIN, KCAL_MAX);

// Reparto de las kcal del día entre comidas (fracciones que suman 1).
export const REPARTO_DEFECTO = Object.freeze({ desayuno: 0.30, almuerzo: 0.40, cena: 0.30 });
export const REPARTOS = Object.freeze({
  equilibrado: REPARTO_DEFECTO,
  almuerzo_fuerte: Object.freeze({ desayuno: 0.30, almuerzo: 0.45, cena: 0.25 }),
  desayuno_fuerte: Object.freeze({ desayuno: 0.35, almuerzo: 0.40, cena: 0.25 }),
});
let REPARTO = REPARTO_DEFECTO;
export function validarReparto(r) {
  const ok = r && typeof r === 'object' && ['desayuno', 'almuerzo', 'cena'].every((c) => typeof r[c] === 'number' && r[c] >= 0.15 && r[c] <= 0.6);
  if (!ok) return REPARTO_DEFECTO;
  const t = r.desayuno + r.almuerzo + r.cena;
  if (Math.abs(t - 1) > 0.011) return REPARTO_DEFECTO;
  return { desayuno: r.desayuno / t, almuerzo: r.almuerzo / t, cena: r.cena / t };
}
export function setReparto(r) { REPARTO = validarReparto(r); }
export function reparto() { return REPARTO; }

function kcalDe(foodId, g) {
  return (g * FOOD[foodId].por100.kcal) / 100;
}

// Objetivo T de una comida: K × reparto. (dia y genero se mantienen en la firma: el reparto
// es del hogar, igual para todos los días y personas.)
export function objetivo(comida, dia, genero, K) {
  return acotarKcal(K) * REPARTO[comida];
}

// Grasas y polvos (frutos secos, semillas, aguacate, aceite, bebidas en polvo): se comen por
// cucharadas o puñados; suben y bajan poco con las kcal, como los proteicos. Así, con muchas kcal
// el extra va al cereal o al tubérculo y la grasa del día no pasa del 35 %.
export const GRASAS_Y_POLVOS = new Set(['almendras', 'mani', 'semillas_girasol', 'semillas_calabaza', 'chia', 'linaza',
  'ajonjoli', 'aguacate', 'aceite', 'bebida_almendras', 'bebida_proteica', 'nueces', 'maranon']);
const FRUTAS = new Set([DESAYUNO, CENA_DATOS].flatMap((m) => m.ranuras.filter((r) => r.id === 'fruta')
  .flatMap((r) => r.opciones.flatMap((o) => o.items.map((x) => x.food)))));
const rolDe = (food) => (FRUTAS.has(food) ? 'fruta' : GRASAS_Y_POLVOS.has(food) ? 'grasa' : FOOD[food].rol);

// Proteína por peso (quien entrena): los proteicos suben en la proporción entre su meta por peso y la de las
// kcal, hasta 1,6 veces.
export function factorProteina(persona) {
  const { protG } = perfilDe(persona);
  if (!protG) return 1;
  const K = acotarKcal(persona.kcal);
  return clamp(Math.min(protG, (0.33 * K) / 4) / META_PROT[persona.genero](K), 1, 1.6);
}

// Lo que cambia las porciones de una persona además de sus kcal (para las cachés).
export const clavePorciones = (p) => `${p.genero}|${p.kcal}|${esMenor(perfilDe(p).edad) ? perfilDe(p).edad : ''}|${factorProteina(p).toFixed(3)}|${p.excluye?.join(',') ?? ''}`;

// Verduras y hojas de los niños: un plato de niño, no el de un adulto (½ lechuga a los 6 años era mucho).
export const FACTOR_VERDURA = { '4-8': 0.6, '9-13': 0.8 };
export const factorVerdura = (persona) => FACTOR_VERDURA[perfilDe(persona).edad] ?? 1;

// Factores de escala por categoría. fProt: factorProteina de la persona; fFijo: factorVerdura.
export function factores(items, K, T, fProt = 1, fFijo = 1) {
  const r = acotarKcal(K) / REF_KCAL;
  const fFruta = clamp(Math.sqrt(r), 0.75, 1.15);
  const fGrasa = clamp(r ** 0.75, 0.6, 1.3);
  let F = 0; let P = 0; let E = 0;
  for (const it of items) {
    const k = kcalDe(it.food, gramos(FOOD[it.food], it.q));
    const rol = rolDe(it.food);
    if (rol === 'fruta') F += k * fFruta; else if (rol === 'grasa') F += k * fGrasa;
    else if (rol === 'fijo') F += k * fFijo; else if (rol === 'proteico') P += k; else E += k;
  }
  // Proteicos: base parecida para todos (√r); con pocas kcal pesan más en el plato.
  let p = clamp(Math.sqrt(r), 0.75, 1.4) * fProt;
  let e;
  if (E > 0) e = clamp((T - F - P * p) / E, 0, 5);
  else e = 1;
  if (e === 0) {
    const sobra = F + P * p - T;
    if (sobra > 0 && P > 0) p = Math.max(0.5, Math.min(p, (T - F) / P));
  }
  return { fijo: fFijo, fruta: fFruta, grasa: fGrasa, proteico: p, energetico: e };
}

const ROUND = (x, step) => Math.round(x / step) * step;
const ENTERO_UMBRAL = 0.35; // redondeo de lo que se sirve entero: sube desde ,65

// Peso en crudo de una porción de un alimento que se cocina: el mismo factor que usa la lista de
// compras (arroz, pasta y legumbres en seco; carnes crudas; el pernil, con hueso). Las mezclas de
// verduras cocidas pesan casi lo mismo crudas y limpias.
export function gramosCrudos(food, g) {
  const c = food.compra;
  return food.forma === 'cocido' && !c.partes && c.factor ? g * c.factor : g;
}

// Mínimos servibles del almuerzo (pedido del hogar): con kcal bajas, el reparto por categorías podía dejar
// 4 g de arepa o 26 g de pechuga. Se sube el carbohidrato y la carne o el pescado hasta un plato que
// se pueda servir, y se descuenta lo añadido del aceite y luego de la legumbre, sin bajar de sus
// propios mínimos (la legumbre queda alta: es la fuente de hierro del almuerzo). Lo que no cabe
// sube un poco las kcal del día.
// Carne: 120 g para hombres desde 1.600 kcal (30 g más que la base); 90 g para el resto. Pescado: 120 g para todos.
// Niños de 4 a 13 años: 60 g de carne y 80 g de pescado (MINIMOS_NINOS).
export const MINIMOS_ALMUERZO = { carboKcal: 110, carneG: { H: 120, M: 90 }, carneKcalH: 1600, pescadoG: 120, huevoU: 1, legumbreG: 110, aceiteG: 3 };
export const MINIMOS_NINOS = { carneG: 60, pescadoG: 80 };
const PESCADOS = new Set(['tilapia', 'trucha', 'salmon', 'sardinas', 'atun']);
const LEGUMBRES = new Set(['lentejas', 'frijoles', 'garbanzos', 'arveja']);
const ACOMPANAMIENTOS = new Set(['aguacate', 'salsa_tomate']);
const kcalG = (id) => FOOD[id].por100.kcal / 100;
const tipoAlmuerzo = (id) => {
  if (id === 'aceite') return 'aceite';
  if (LEGUMBRES.has(id)) return 'legumbre';
  if (ACOMPANAMIENTOS.has(id)) return null;
  const { rol } = FOOD[id];
  return rol === 'proteico' ? 'carne' : rol === 'energetico' ? 'carbo' : null;
};

// Devuelve true si cambió algo.
function minimosAlmuerzo(filas, persona) {
  const { genero, kcal: K } = persona;
  const nino = ['4-8', '9-13'].includes(perfilDe(persona).edad);
  const M = nino ? { ...MINIMOS_ALMUERZO, carneG: { H: MINIMOS_NINOS.carneG, M: MINIMOS_NINOS.carneG }, pescadoG: MINIMOS_NINOS.pescadoG } : MINIMOS_ALMUERZO;
  const antes = filas.map((x) => x.g);
  const de = (t) => filas.filter((x) => tipoAlmuerzo(x.food) === t);
  let extra = 0;
  const carbos = de('carbo');
  const kc = carbos.reduce((s, x) => s + x.g * kcalG(x.food), 0);
  if (carbos.length && kc < M.carboKcal) {
    // Se reparte en la misma proporción de kcal (o a partes iguales si quedó en cero).
    for (const x of carbos) {
      const parte = kc > 0 ? (x.g * kcalG(x.food)) / kc : 1 / carbos.length;
      const g = (M.carboKcal * parte) / kcalG(x.food);
      extra += (g - x.g) * kcalG(x.food); x.g = g;
    }
  }
  for (const x of de('carne')) {
    const min = x.food === 'huevo' ? M.huevoU * FOOD.huevo.gPorUnidad : PESCADOS.has(x.food) ? M.pescadoG
      : M.carneG[genero === 'H' && acotarKcal(K) >= M.carneKcalH ? 'H' : 'M'];
    // Con el ajuste a latas (k), el mínimo se ajusta igual, para que el total siga siendo latas enteras.
    const m = min * x.k;
    if (x.g < m) { extra += (m - x.g) * kcalG(x.food); x.g = m; }
  }
  for (const [t, min] of [['aceite', M.aceiteG], ['legumbre', M.legumbreG]]) {
    for (const x of de(t)) {
      if (extra <= 0) break;
      const quita = Math.min(extra, Math.max(0, x.g - min) * kcalG(x.food));
      x.g -= quita / kcalG(x.food); extra -= quita;
    }
  }
  return filas.some((x, i) => Math.abs(x.g - antes[i]) > 1e-9);
}

// Lo que se sirve por unidades no queda en una miga: en la cena (salada), media arepa o tortilla o una
// tajada de pan; en el almuerzo, donde la arepa suele ir junto a otro carbohidrato, un cuarto de arepa.
// Con poca energía, o con la soya que llena el plato, quedaban 15 g de arepa. Lo añadido se descuenta
// de los demás carbohidratos de la comida sin bajar de la mitad; lo que no cabe sube un poco las kcal.
export const MINIMO_UNIDAD = {
  cena: { arepa_maiz: 45, arepa_amarilla: 45, tortilla_integral: 20, pan_integral: 28 },
  almuerzo: { arepa_maiz: 22.5, arepa_amarilla: 22.5, tortilla_integral: 20 },
};
function minimosUnidad(filas, comida) {
  const MIN = MINIMO_UNIDAD[comida];
  let extra = 0;
  for (const x of filas) {
    const m = MIN[x.food];
    if (m && x.g < m) { extra += (m - x.g) * kcalG(x.food); x.g = m; }
  }
  if (extra <= 0) return;
  for (const x of filas) {
    if (extra <= 0) break;
    if (MIN[x.food] || rolDe(x.food) !== 'energetico') continue;
    const piso = 0.5 * gramos(FOOD[x.food], x.it.q) * x.k;
    const quita = Math.min(extra, Math.max(0, x.g - piso) * kcalG(x.food));
    x.g -= quita / kcalG(x.food); extra -= quita;
  }
}

// Cena: al menos 25 g de avena para que el tazón llene (pedido del hogar: la mujer de 1.230 kcal
// tenía 14 g). Lo que suma se descuenta de la granola si la hay; no de semillas, bebidas,
// almendras ni polvo, que traen el calcio y el hierro (sin granola suma como mucho ≈ 40 kcal).
export const CENA = { avenaMinG: 25 };
function ajusteCena(filas) {
  const avena = filas.find((x) => x.food === 'avena');
  if (!avena || avena.g >= CENA.avenaMinG) return;
  let extra = (CENA.avenaMinG - avena.g) * kcalG('avena');
  avena.g = CENA.avenaMinG;
  for (const x of filas.filter((y) => y.food === 'granola')) {
    const quita = Math.min(extra, x.g * kcalG(x.food));
    x.g -= quita / kcalG(x.food); extra -= quita;
  }
}

// Equilibrio del día: los mínimos del almuerzo y la avena de la cena pueden pasar sus objetivos (sobre
// todo con kcal bajas, p. ej. una mujer de 1.230 kcal). Lo que sobra se descuenta del pan o cereal y
// del aceite del desayuno, sin bajar de la mitad (aceite: 2 g); huevos, verdura, fruta y frutos
// secos no se tocan (traen hierro y calcio).
export const EQUILIBRIO = { fraccionMin: 0.5, aceiteMinG: 2 };
export const PAN_MIN_FRACCION = 0.5;
const FRUTOS_SECOS = new Set(['mani', 'almendras', 'semillas_girasol', 'semillas_calabaza', 'nueces', 'maranon']);
function excesoDia(day, dia, persona) {
  let ex = 0;
  for (const c of ['almuerzo', 'cena']) {
    const por = porcionesComida(c, day, dia, persona);
    ex += por.reduce((s, x) => s + x.g * kcalG(x.food), 0) - objetivo(c, dia, persona.genero, persona.kcal);
  }
  return ex;
}
function equilibrarDesayuno(filas, day, dia, persona) {
  // Cuenta también lo que el desayuno ya queda por debajo de su objetivo.
  let ex = excesoDia(day, dia, persona) + filas.reduce((s, x) => s + x.g * kcalG(x.food), 0)
    - objetivo('desayuno', dia, persona.genero, persona.kcal);
  if (ex <= 0) return;
  for (const x of filas) {
    if (ex <= 0) break;
    if (FOOD[x.food].rol !== 'energetico' || FRUTOS_SECOS.has(x.food)) continue;
    // Nunca por debajo de media porción de referencia (pan o arepa servibles) ni de la mitad de lo calculado.
    const min = x.food === 'aceite' ? Math.min(x.g, EQUILIBRIO.aceiteMinG)
      : Math.min(x.g, Math.max(x.g * EQUILIBRIO.fraccionMin, PAN_MIN_FRACCION * gramos(FOOD[x.food], x.it.q) * x.k));
    const quita = Math.min(ex, (x.g - min) * kcalG(x.food));
    x.g -= quita / kcalG(x.food); ex -= quita;
  }
}

// Aceite: se usa al cocinar, así que no se sirve por plato. El hogar cocina el total de todos y cada
// plato lleva una parte proporcional a lo que se cocina con aceite en él (carnes, pescado, huevo,
// carbohidratos cocidos, plátano, yuca y verduras; no frutas, ensaladas crudas ni legumbres, que van en
// agua). escala['@aceite'] (envases.js) es el aceite del hogar por gramo de eso; sin él, cada persona
// lleva el aceite de su propio cálculo.
export const ACEITE_POR_G = '@aceite';
const ENSALADA_CRUDA = new Set(['lechuga', 'pepino']);
export function seCocinaConAceite(id) {
  if (FRUTAS.has(id) || LEGUMBRES.has(id) || ENSALADA_CRUDA.has(id)) return false;
  const f = FOOD[id];
  if (f.rol === 'proteico') return f.forma === 'cocido' || id === 'huevo';
  if (f.rol === 'energetico') return f.forma === 'cocido' || ['platano', 'yuca'].includes(id);
  return f.rol === 'fijo' && id !== 'cacao';
}
export const pesoConAceite = (filas) => filas.reduce((s, x) => s + (seCocinaConAceite(x.food) ? x.g : 0), 0);

// Caché de porciones: el resultado depende solo de la comida elegida (el desayuno, de las tres, por el
// equilibrio del día), del género, las kcal, el reparto y la escala de latas. Se devuelve congelado
// (compartido entre llamadas): quien lo use no puede modificarlo.
const cachePorciones = new Map();
const MAX_CACHE_PORCIONES = 100000;
const claveEscala = (e) => (e ? Object.keys(e).sort().map((f) => `${f}:${e[f]}`).join(',') : '');

// Porciones de una comida para una persona.
// Devuelve [{ food, g, q }] con g en gramos sin redondear y q la cantidad mostrada.
// escala: { [foodId]: k } de envases.js (latas enteras para el hogar), opcional.
export function porcionesComida(comida, day0, dia, persona0, escala = null) {
  // Lo que la persona no come se cambia solo para ella (persona-dia.js); luego se calcula como a cualquiera.
  const day = diaDePersona(day0, dia, persona0).day;
  const persona = sinExclusiones(persona0);
  const sel = comida === 'desayuno' ? COMIDAS.map((c) => claveComida(c, day)).join('/') : claveComida(comida, day);
  const r = REPARTO;
  const key = `${comida}|${clavePorciones(persona)}|${r.desayuno},${r.almuerzo},${r.cena}|${sel}|${claveEscala(escala)}`;
  let out = cachePorciones.get(key);
  if (!out) {
    out = Object.freeze(calcularPorciones(comida, day, dia, persona, escala).map((x) => Object.freeze(x)));
    if (cachePorciones.size > MAX_CACHE_PORCIONES) cachePorciones.clear();
    cachePorciones.set(key, out);
  }
  return out;
}

function calcularPorciones(comida, day, dia, persona, escala) {
  const { genero, kcal: K } = persona;
  const items = itemsDe(comida, day);
  const T = objetivo(comida, dia, genero, K);
  const fac = factores(items, K, T, factorProteina(persona), factorVerdura(persona));
  const filas = [];
  for (const it of items) {
    const food = FOOD[it.food];
    const g0 = gramos(food, it.q);
    if (g0 <= 0) continue;
    const k = (FOOD[it.food].alCocinar ? 1 : escala?.[it.food]) ?? 1;
    filas.push({ it, food: it.food, k, g: g0 * fac[rolDe(it.food)] * k });
  }
  // Pan, arepa o avena del desayuno: al menos media porción de referencia (que nunca quede en 0).
  if (comida === 'desayuno') {
    for (const f of filas) {
      if (rolDe(f.food) !== 'energetico') continue;
      f.g = Math.max(f.g, PAN_MIN_FRACCION * gramos(FOOD[f.food], f.it.q) * f.k);
    }
  }
  if (comida === 'almuerzo') minimosAlmuerzo(filas, persona);
  if (comida !== 'desayuno') minimosUnidad(filas, comida);
  // Alimentos que se sirven enteros (huevo): nunca medio huevo. Sube a la unidad siguiente solo desde
  // ,65 (2,6 → 2; 2,75 → 3), porque con kcal bajas el desayuno ya va sobre su meta por el mínimo de
  // pan; al menos 1. Va antes del equilibrio del desayuno, que compensa con el resto.
  for (const f of filas) {
    const food = FOOD[f.food];
    if (food.entero) f.g = Math.max(1, Math.floor(f.g / food.gPorUnidad + ENTERO_UMBRAL)) * food.gPorUnidad;
  }
  if (comida === 'desayuno') equilibrarDesayuno(filas, day, dia, persona);
  else if (comida === 'cena') ajusteCena(filas);
  // Aceite repartido en el hogar en proporción a lo que se cocina con él (ver ACEITE_POR_G).
  const porG = escala?.[ACEITE_POR_G];
  if (porG !== undefined) for (const f of filas) if (FOOD[f.food].alCocinar) f.g = porG * pesoConAceite(filas);
  const out = [];
  for (const f of filas) {
    const { it } = f;
    const g = Math.max(0, f.g); // los ajustes pueden dejar −1e-16 por redondeo
    const food = FOOD[it.food];
    const base = it.q;
    let q;
    // Lo que se llena con lo que falta (cereal, granola, arepa, tortilla, aguacate) puede quedar casi en 0
    // con pocas kcal o repartido en una mezcla: si redondeado da 0, no va en el plato (antes se mostraba
    // la medida mínima, 5 g o ½ unidad, y se contaba casi nada).
    const lleno = rolDe(it.food) === 'energetico' && !food.entero;
    if (base.u !== undefined) {
      const unidad = base.tam ? food.tamanos[base.tam] : food.gPorUnidad;
      // De a media unidad; por debajo de media, de a cuarto (¼ de tortilla en una mezcla; antes «½» contando ¼).
      const paso = food.entero ? 1 : g / unidad < 0.375 ? 0.25 : 0.5;
      q = { u: Math.max(paso, ROUND(g / unidad, paso)), ...(base.tam ? { tam: base.tam } : {}) };
      if (lleno && ROUND(g / unidad, paso) === 0) continue;
    } else {
      const step = food.gran === 0.5 ? 5 : food.gran;
      q = { g: Math.max(step, ROUND(g, step)) };
      if (lleno && ROUND(g, step) === 0) continue;
    }
    out.push({ food: it.food, g, q });
  }
  return out;
}

// Lista de compras semanal (§8).

import { FOOD, SUPLEMENTOS } from '../data/foods.js';
import { ITEM, ITEMS, CATEGORIAS, TENGO, DESPENSA } from '../data/purchase.js';
import { PRECIO_G } from '../data/precios.js';
import { alcanza, textoDespensa } from './despensa.js';
import { DIAS, COMIDAS, DIA_NOMBRE } from './menu.js';
import { porcionesComida } from './portions.js';
import { escalasEnvase } from './envases.js';
import { enCasa } from './household.js';
import { presentaciones, mejorCombo, combosCercanos, comboQueCubre, textoCombo } from './combos.js';

// Margen de los envases que se guardan (§8.3): si el último solo cubriría ≤ 10 % del uso semanal,
// no se compra (se compensa con lo que sobró o sirviendo un poco menos).
export const MARGEN_PAQUETE = 0.10;

// ── Formato de números en español ───────────────────────────────────────
export function num(x, dec = 0) {
  const s = x.toFixed(dec);
  const [ent, frac] = s.split('.');
  const conMiles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (!frac) return conMiles;
  const f = frac.replace(/0+$/, '');
  return f ? `${conMiles},${f}` : conMiles;
}

const FRACCIONES = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
export function conFraccion(x) {
  const ent = Math.floor(x);
  const resto = x - ent;
  let best = FRACCIONES[0];
  for (const f of FRACCIONES) if (Math.abs(f[0] - resto) < Math.abs(best[0] - resto)) best = f;
  const e = best[0] === 1 ? ent + 1 : ent;
  if (!best[1]) return String(e);
  return e ? `${e}${best[1]}` : best[1];
}

// Redondeo hacia arriba del modo «peso» (§8.3).
export function redondeoPeso(x) {
  if (x < 500) return Math.ceil(x / 10 - 1e-9) * 10;
  return Math.ceil(x / 50 - 1e-9) * 50;
}

export function textoPeso(x, liquido) {
  const [u, U] = liquido ? ['ml', 'L'] : ['g', 'kg'];
  if (x >= 1000) return `${num(x / 1000, 2)} ${U}`;
  return `${num(x)} ${u}`;
}

// «se usan ~X»: 10 g / ml por debajo de 1 kg, 0,1 kg por encima.
export function textoUso(x, liquido) {
  if (x >= 1000) return textoPeso(Math.round(x / 100) * 100, liquido);
  return textoPeso(Math.max(10, Math.round(x / 10) * 10), liquido);
}

// ── Recorrido de compras ────────────────────────────────────────────────
// Llama a visitar(item, g, { dia, comida, persona, por, food, parte, primera }) por cada porción de cada persona,
// con g en peso de compra (g o ml): factor de compra aplicado y mezclas repartidas en sus ítems
// (`parte` = true). Las latas, ajustadas a envases enteros (envases.js). Es la cuenta común de la
// lista de compras y del costo del generador de menús.
export function recorrerCompras(dias, hogar, visitar, soloDias = DIAS) {
  for (const dia of soloDias) {
    const esc = escalasEnvase(dias[dia], dia, hogar);
    for (const comida of COMIDAS) {
      hogar.forEach((p, persona) => {
        if (!enCasa(p, dia, comida)) return; // come fuera: no se compra
        for (const por of porcionesComida(comida, dias[dia], dia, p, esc[comida] ?? null)) {
          const food = FOOD[por.food];
          const ctx = { dia, comida, persona, por, food, parte: !!food.compra.partes };
          if (food.compra.partes) {
            food.compra.partes.forEach((pt, i) => visitar(pt.item, por.g * pt.frac * (pt.factor ?? 1), { ...ctx, primera: i === 0 }));
          } else visitar(food.compra.item, por.g * (food.compra.factor ?? 1), { ...ctx, primera: true });
        }
      });
    }
  }
}

// ── Agregación ──────────────────────────────────────────────────────────
// Devuelve { [itemId]: { uso, unidades, tamanos, envases? } } (uso en g/ml de compra; unidades
// fraccionarias; envases: latas contadas comida a comida para los ítems de un solo uso).
export function agregar(dias, hogar, soloDias = DIAS) {
  const acc = {};
  const get = (id) => (acc[id] ||= { uso: 0, unidades: 0, tamanos: {} });
  const usoPorComida = {}; // `${dia}.${comida}` → { item: g } de los ítems de un solo uso
  recorrerCompras(dias, hogar, (id, g, { dia, comida, por, food, parte }) => {
    const a = get(id);
    a.uso += g;
    if (parte) return;
    const item = ITEM[id];
    if (item.unUso) {
      const u = (usoPorComida[`${dia}.${comida}`] ||= {});
      u[id] = (u[id] || 0) + g;
    }
    if (item.modo === 'unidad') {
      // Peso por unidad tal como se compra: la parte que se come × factor de compra (fruta entera).
      const fc = food.compra.factor ?? 1;
      if (food.gPorUnidad) a.gUnidad ||= food.gPorUnidad * fc;
      if (food.tamanos) a.gTamano ||= Object.fromEntries(Object.entries(food.tamanos).map(([t, g]) => [t, g * fc]));
      if (food.tamanos) {
        const tam = por.q.tam;
        a.tamanos[tam] = (a.tamanos[tam] || 0) + por.g / food.tamanos[tam];
      } else a.unidades += por.g / food.gPorUnidad;
    }
  }, soloDias);
  for (const usoComida of Object.values(usoPorComida)) {
    for (const [id, uso] of Object.entries(usoComida)) {
      const a = get(id);
      const lista = presentaciones(ITEM[id]);
      // Con la porción ajustada el uso coincide con un combo; si no, el más pequeño que lo cubre.
      const c = combosCercanos(uso, lista, 1e-6)[0] ?? comboQueCubre(uso, lista);
      a.envases ||= {};
      for (const { pres, n } of c.partes) a.envases[pres.cantidad] = (a.envases[pres.cantidad] || 0) + n;
    }
  }
  for (const s of SUPLEMENTOS) {
    const n = hogar.filter((p) => p.suplementos).length;
    if (n) get(s.id).uso += n * 7 * s.gramosDia;
  }
  return acc;
}

// Envases a comprar con el margen: si el último cubriría ≤ MARGEN_PAQUETE del uso, no se compra.
export function envasesConMargen(uso, cantidad) {
  const n = Math.max(1, Math.ceil(uso / cantidad - 1e-9));
  const falta = uso - (n - 1) * cantidad;
  if (n > 1 && falta <= MARGEN_PAQUETE * uso) return { n: n - 1, falta };
  return { n, falta: 0 };
}

function notaFalta(falta, liq) {
  if (!falta) return '';
  return `; faltan ~${textoUso(falta, liq)}: usa lo que sobró o sirve un poco menos`;
}

// Nota de lo que falta con las dos salidas, y la de comprar con su precio: «Faltan ~130 ml: usa lo que sobró,
// sirve un poco menos o compra 1 bolsa de 900 ml más (~$3.200)». pres: el envase más pequeño.
function notaFaltaCompra(item, falta, pres) {
  const precio = PRECIO_G[item.id] ? Math.round((pres.cantidad * PRECIO_G[item.id]) / 100) * 100 : 0;
  return `Faltan ~${textoUso(falta, !!item.liquido)}: usa lo que sobró, sirve un poco menos o compra 1 ${pres.nombre} más${precio ? ` (~$${precio.toLocaleString('es-CO')})` : ''}`;
}

// Huevos (§8.3): se priorizan las cubetas de 30 (más baratas por huevo y duran semanas). Lo que
// falta tras las cubetas enteras se ignora si es ≤ 10 % (margen), se cubre con un paquete de 12 si
// son 12 o menos, y si no, con otra cubeta. Devuelve un combo como los de combos.js.
const CUBETA = { cantidad: 30, nombre: 'cubeta de 30', plural: 'cubetas de 30' };
const DOCENA = { cantidad: 12, nombre: 'paquete de 12', plural: 'paquetes de 12' };
export function huevosEnCubetas(n) {
  let cubetas = Math.floor(n / 30);
  let docenas = 0;
  const resto = n - cubetas * 30;
  if (resto > 0 && !(cubetas > 0 && resto <= MARGEN_PAQUETE * n)) {
    if (resto <= 12) docenas = 1;
    else cubetas += 1;
  }
  const partes = [];
  if (cubetas) partes.push({ pres: CUBETA, n: cubetas });
  if (docenas) partes.push({ pres: DOCENA, n: docenas });
  return { T: cubetas * 30 + docenas * 12, n: cubetas + docenas, partes };
}

const TAM_NOMBRE = { mediano: ['mediano', 'medianos'], pequeno: ['pequeño', 'pequeños'] };
// Las frutas con cáscara o semilla que no se come se pesan sin ellas (parte comestible, como en USDA).
const pesoDe = (item) => (item.conCascara ? ' con cáscara' : '');
const g5 = (g) => Math.round(g / 10) * 10;

// Presentación de un ítem: { texto, mostrada, cant, notas, compraG } (mostrada: número o vector por tamaño).
// texto: todo en una línea (para compartir); cant: lo que se compra; notas: lo demás, frase a frase;
// compraG: gramos (o ml) que se compran (paquetes enteros), para el costo en caja.
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function presentar(item, a) {
  const liq = !!item.liquido;
  let texto; let mostrada; let cant; let compraG = a.uso; let envase = null; let fraccionable = null; const notas = [];
  switch (item.modo) {
    case 'paquete': {
      const lista = presentaciones(item);
      const varias = lista.length > 1;
      if (item.unUso && a.envases) {
        // Latas contadas comida a comida (las porciones ya están ajustadas a latas enteras).
        const partes = lista.filter((p) => a.envases[p.cantidad]).map((p) => ({ pres: p, n: a.envases[p.cantidad] }));
        const T = partes.reduce((s, p) => s + p.n * p.pres.cantidad, 0);
        const n = partes.reduce((s, p) => s + p.n, 0);
        const sobra = T - a.uso;
        const nota = sobra >= 0.25 * lista[lista.length - 1].cantidad ? `; sobran ~${textoUso(sobra, liq)}: guárdalo tapado en la nevera` : '';
        texto = `${textoCombo(partes)} (se usan ~${textoUso(a.uso, liq)}${nota})`;
        mostrada = varias ? T : n;
        cant = textoCombo(partes); compraG = T;
        notas.push(`Se usan ~${textoUso(a.uso, liq)}`);
        if (nota) notas.push(mayus(nota.slice(2)));
        break;
      }
      const c = mejorCombo(a.uso, lista, MARGEN_PAQUETE);
      const falta = Math.max(0, a.uso - c.T);
      if (c.partes.length === 1 && c.n >= 2) fraccionable = { n: c.n, nombre: c.partes[0].pres.nombre, plural: c.partes[0].pres.plural };
      texto = `${textoCombo(c.partes)} (se usan ~${textoUso(a.uso, liq)}${notaFalta(falta, liq)})`;
      mostrada = varias ? c.T : c.n;
      cant = textoCombo(c.partes); compraG = c.T;
      notas.push(`Se usan ~${textoUso(a.uso, liq)}`);
      if (falta) notas.push(notaFaltaCompra(item, falta, lista[lista.length - 1]));
      // Lo que dura (despensa): si sobra más de lo que se usa, cuántas semanas alcanza, como el aceite.
      if (DESPENSA.has(item.id) && a.uso > 0 && c.T - a.uso >= a.uso) {
        const mas = Math.floor((c.T - a.uso) / a.uso);
        notas.push(`Sobran ~${textoUso(c.T - a.uso, liq)}: alcanza${mas === 1 ? ' para otra semana' : ` para ~${mas} semanas más`} (queda en la despensa)`);
      }
      break;
    }
    case 'largo': {
      if (a.uso < 0.4 * item.pres.cantidad) {
        const semanas = Math.floor(item.pres.cantidad / a.uso);
        texto = `1 ${item.pres.nombre}, alcanza ~${semanas} semanas (compra solo si se acabó)`;
        mostrada = 1;
        cant = `1 ${item.pres.nombre}`; compraG = a.uso; // dura varias semanas: en caja cuenta solo lo de esta
        envase = item.pres.cantidad; // el precio del envase entero se muestra aparte
        notas.push(`Alcanza ~${semanas} semanas: compra solo si se acabó`);
      } else {
        const { n, falta } = envasesConMargen(a.uso, item.pres.cantidad);
        texto = `${n} ${n === 1 ? item.pres.nombre : item.pres.plural} (se usan ~${textoUso(a.uso, liq)}${notaFalta(falta, liq)})`;
        mostrada = n;
        cant = `${n} ${n === 1 ? item.pres.nombre : item.pres.plural}`; compraG = n * item.pres.cantidad;
        if (n >= 2) fraccionable = { n, nombre: item.pres.nombre, plural: item.pres.plural };
        notas.push(`Se usan ~${textoUso(a.uso, liq)}`);
        if (falta) notas.push(notaFaltaCompra(item, falta, item.pres));
      }
      break;
    }
    case 'unidad': {
      if (Object.keys(a.tamanos).length) {
        const partes = [];
        mostrada = {};
        // En la tienda se compra de un solo tamaño: todo en medianos (las porciones pequeñas salen de
        // partirlos; Porciones dice el tamaño de cada plato).
        const g = a.gTamano;
        const enMed = g?.mediano ? Object.entries(a.tamanos).reduce((x, [t, u]) => x + (u * g[t]) / g.mediano, 0) : null;
        const cuenta = enMed != null ? { mediano: enMed } : a.tamanos;
        for (const tam of ['mediano', 'pequeno']) {
          if (!cuenta[tam]) continue;
          const n = Math.ceil(cuenta[tam] - 1e-9);
          mostrada[tam] = n;
          partes.push(`${n} ${TAM_NOMBRE[tam][n === 1 ? 0 : 1]}`);
        }
        texto = partes.join(' + ');
        cant = texto;
        if (a.gTamano) {
          const total = Object.entries(mostrada).reduce((s, [t, n]) => s + n * a.gTamano[t], 0);
          notas.push(`Unos ${textoUso(total)} en total: ${Object.keys(mostrada).map((t) => `${TAM_NOMBRE[t][1]} de ~${g5(a.gTamano[t])} g`).join(', ')}${pesoDe(item)}`);
          if (enMed != null && a.tamanos.pequeno) notas.push('Las porciones pequeñas salen de partirlos');
        }
        const fr = Object.values(cuenta).reduce((x, y) => x + y, 0);
        compraG = fr > 0 ? a.uso * Object.values(mostrada).reduce((x, y) => x + y, 0) / fr : a.uso;
      } else {
        const n = Math.max(1, Math.ceil(a.unidades - 1e-9));
        mostrada = n;
        texto = `${n} ${n === 1 ? 'unidad' : 'unidades'}`;
        cant = texto;
        const porUnidad = a.unidades > 0 ? a.uso / a.unidades : 0;
        compraG = porUnidad * n;
        const gU = a.gUnidad ?? porUnidad;
        const notaPeso = gU > 0 ? `Unos ${textoUso(gU * n)} en total: ${item.paquetes ? 'huevos' : 'unidades'} de ~${gU >= 100 ? g5(gU) : Math.round(gU)} g${pesoDe(item)}` : null;
        if (item.paquetes) {
          const c = huevosEnCubetas(n);
          texto += `: ${textoCombo(c.partes)}`;
          cant = textoCombo(c.partes);
          compraG = porUnidad * c.T;
          notas.push(`${n} ${n === 1 ? 'unidad' : 'unidades'}`);
          if (c.T < n) { texto += ` (faltan ${n - c.T}: usa los que sobraron o sirve uno menos)`; notas.push(`Faltan ${n - c.T}: usa los que sobraron o sirve uno menos`); }
        } else if (item.equivalencia) {
          if (n >= 2) fraccionable = { n, nombre: 'unidad', plural: 'unidades' };
          const eq = n / item.equivalencia.cada;
          texto += ` (~${conFraccion(eq)} ${eq > 1 ? item.equivalencia.plural : item.equivalencia.nombre})`;
          notas.push(`~${conFraccion(eq)} ${eq > 1 ? item.equivalencia.plural : item.equivalencia.nombre}`);
        }
        if (!item.paquetes && !item.equivalencia && n >= 2) fraccionable = { n, nombre: 'unidad', plural: 'unidades' };
        if (notaPeso) notas.push(notaPeso);
      }
      break;
    }
    default: { // peso
      const r = redondeoPeso(a.uso);
      mostrada = r;
      texto = `~${textoPeso(r, liq)}`;
      // Lo que se compra entero (repollo, lechuga, papaya…): primero las piezas, el peso de referencia.
      const pz = item.pieza ? textoPiezas(a.uso, item.pieza) : null;
      if (pz) texto = `${pz} (${texto})`;
      cant = texto; compraG = r;
    }
  }
  if (item.venta) { texto += ` · ${item.venta}`; notas.push(mayus(item.venta)); }
  if (item.perecedero) {
    texto = texto.endsWith(')') ? `${texto.slice(0, -1)}; mejor en dos compras)` : `${texto} (mejor en dos compras)`;
    notas.push('Mejor en dos compras');
  }
  return { texto, mostrada, cant, notas, compraG, envase, fraccionable };
}

// Piezas aproximadas: enteras hacia arriba (con 15 % de tolerancia), o en cuartos para las frutas que se
// venden partidas (pieza.partes): «¼ de papaya», «2 repollos».
const CUARTOS = ['', '¼', '½', '¾'];
export function textoPiezas(g, { g: gp, nombre, plural, partes = false }) {
  const n = g / gp;
  if (partes && n < 0.85) return `${CUARTOS[Math.min(3, Math.max(1, Math.ceil(n * 4 - 0.15)))]} de ${nombre}`;
  const k = Math.max(1, Math.ceil(n - 0.15));
  return `${k} ${k === 1 ? nombre : plural}`;
}

// ── Compras en dos veces ────────────────────────────────────────────────
// Con «Dividir en dos compras», lo que se daña pronto (frutas, hojas, carne y pescado frescos) se parte:
// la primera compra lleva lo de lunes a miércoles y la segunda lo de jueves a domingo, cada una con la
// cantidad que piden esos días. Lo demás (granos, polvos, latas, congelados) va entero en la primera.
export const DIAS_COMPRA = { 1: ['lun', 'mar', 'mie'], 2: ['jue', 'vie', 'sab', 'dom'] };
export const SUF_COMPRA2 = '@2';
const DURADEROS = new Set(['mora', 'papa', 'yuca', 'zanahoria', 'ahuyama']);
const CARNE_FRESCA = new Set(['pechuga', 'pernil', 'tilapia', 'trucha', 'cerdo', 'res']);
export const esPerecible = (item) => !!item && (item.perecedero === true || CARNE_FRESCA.has(item.id)
  || ((item.cat === 'frutas' || item.cat === 'verduras') && !DURADEROS.has(item.id)));
// Ítem de compra de una fila de la lista (la segunda compra lleva el sufijo «@2»).
export const baseId = (id) => (typeof id === 'string' && id.endsWith(SUF_COMPRA2) ? id.slice(0, -SUF_COMPRA2.length) : id);

// Días y comidas en que se usa cada ítem: { [itemId]: Set('lun.desayuno', …) }.
export function usosItems(dias, hogar, soloDias = DIAS) {
  const out = {};
  recorrerCompras(dias, hogar, (id, g, { dia, comida }) => { if (g > 1e-9) (out[id] ||= new Set()).add(`${dia}.${comida}`); }, soloDias);
  return out;
}

const DIA_CORTO = { lun: 'lun', mar: 'mar', mie: 'mié', jue: 'jue', vie: 'vie', sab: 'sáb', dom: 'dom' };
const COMIDA_NOMBRE = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' };
// «lun a mié, sáb»: los días seguidos (3 o más) van como tramo.
export function textoDias(ds) {
  const pos = DIAS.map((d) => ds.includes(d));
  if (pos.every(Boolean)) return 'todos los días';
  const tramos = [];
  for (let i = 0; i < 7; i += 1) {
    if (!pos[i]) continue;
    let j = i;
    while (j + 1 < 7 && pos[j + 1]) j += 1;
    if (j - i >= 2) tramos.push(`${DIA_CORTO[DIAS[i]]} a ${DIA_CORTO[DIAS[j]]}`);
    else for (let k = i; k <= j; k += 1) tramos.push(DIA_CORTO[DIAS[k]]);
    i = j;
  }
  return tramos.length === 1 && !tramos[0].includes(' a ') ? DIA_NOMBRE[DIAS[pos.indexOf(true)]].toLowerCase() : tramos.join(', ');
}
// «¿Para qué es?»: «Desayuno: lun a mié · Cena: viernes».
export function textoUsos(usos) {
  if (!usos?.size) return 'Suplemento de todos los días';
  return COMIDAS.map((c) => {
    const ds = DIAS.filter((d) => usos.has(`${d}.${c}`));
    return ds.length ? `${COMIDA_NOMBRE[c]}: ${textoDias(ds)}` : null;
  }).filter(Boolean).join(' · ');
}

const sinNotaDos = (p) => ({
  ...p,
  texto: p.texto.replace('; mejor en dos compras)', ')').replace(' (mejor en dos compras)', ''),
  notas: p.notas.filter((n) => n !== 'Mejor en dos compras'),
});

// Fila con lo que hay en la despensa (core/despensa.js): si alcanza, «En la despensa» (no se compra; la app la
// cuenta como «Ya lo tengo»); si no, se compra lo que falta. uso sigue siendo lo que se come en la semana.
const sinSeUsan = (notas) => notas.filter((n) => !n.startsWith('Se usan'));
function filaDespensa(fila, item, a, s, id, compra, us) {
  const liq = !!item.liquido;
  const hay = textoDespensa(item.id, s);
  const seUsan = `Se usan ~${textoUso(a.uso, liq)}`;
  if (alcanza(s, a.uso)) {
    const base = fila(item, a, id, compra, us);
    const falta = a.uso - s;
    const notas = [`Hay ${hay}`, seUsan, ...(falta > 0 ? [`Faltan ~${textoUso(falta, liq)}: sirve un poco menos`] : [])];
    return { ...base, cant: 'En la despensa', texto: `En la despensa (hay ${hay}; se usan ~${textoUso(a.uso, liq)})`, notas, fraccionable: null, despensa: { hay: s, cubre: true } };
  }
  const r = (a.uso - s) / a.uso;
  const a2 = { ...a, uso: a.uso - s, unidades: a.unidades * r, tamanos: Object.fromEntries(Object.entries(a.tamanos).map(([t, x]) => [t, x * r])) };
  let p = fila(item, a2, id, compra, us);
  if (item.modo === 'largo') {
    // No alcanza: se compra el envase entero (en caja cuenta lo de esta semana, como siempre).
    const { n } = envasesConMargen(a2.uso, item.pres.cantidad);
    const cant = `${n} ${n === 1 ? item.pres.nombre : item.pres.plural}`;
    p = { ...p, cant, texto: cant, notas: [], compraG: a2.uso, envase: item.pres.cantidad, fraccionable: null };
  }
  return { ...p, uso: a.uso, texto: `${p.texto} · ya hay ${hay} en la despensa`, notas: [`Ya hay ${hay} en la despensa`, seUsan, ...sinSeUsan(p.notas)], despensa: { hay: s, cubre: false } };
}

// Lista agrupada por categorías: [{ cat, nombre, items: [{ id, item, compra, nombre, texto, mostrada, uso, usos, … }] }]
// id: el ítem de compra (o «ítem@2» en la segunda compra); compra: 0 (sin dividir), 1 o 2.
// despensa: lo que hay en casa al empezar la semana ({ ítem: g }, core/despensa.js); se descuenta.
export function generarLista(dias, hogar, { dosCompras = false, despensa = null } = {}) {
  const acc = agregar(dias, hogar);
  const usos = usosItems(dias, hogar);
  const partes = dosCompras ? [1, 2].map((k) => ({ k, acc: agregar(dias, hogar, DIAS_COMPRA[k]), usos: usosItems(dias, hogar, DIAS_COMPRA[k]) })) : null;
  const grupos = CATEGORIAS.map((c) => ({ cat: c.id, nombre: c.nombre, items: [] }));
  const porCat = Object.fromEntries(grupos.map((g) => [g.cat, g]));
  const fila = (item, a, id, compra, us) => {
    const p = presentar(item, a);
    const { texto, mostrada, cant, notas, compraG, envase, fraccionable } = compra ? sinNotaDos(p) : p;
    return { id, item: item.id, compra, nombre: item.nombre, texto, mostrada, uso: a.uso, cant, notas, compraG, envase, fraccionable, usos: us ?? new Set() };
  };
  // Sin dividir la compra, lo perecedero dice cómo repartirlo: «1 paquete de 500 g ahora y 2 paquetes el jueves».
  let mitades = null;
  const reparto = (item) => {
    mitades ??= [1, 2].map((k) => agregar(dias, hogar, DIAS_COMPRA[k]));
    const [c1, c2] = mitades.map((m) => (m[item.id]?.uso > 1e-9 ? presentar(item, m[item.id]).cant : null));
    if (c1 && c2) return `Mejor en dos compras: ${c1} el lunes y ${c2} el jueves`;
    // Todo en la segunda mitad de la semana: más fresco si se compra el jueves.
    return c2 ? 'Se usa de jueves a domingo: mejor cómpralo el jueves' : 'Se usa de lunes a miércoles';
  };
  for (const item of ITEMS) {
    const a = acc[item.id];
    if (!a || a.uso <= 1e-9) continue;
    if (!partes && esPerecible(item)) {
      const f = fila(item, a, item.id, 0, usos[item.id]);
      const r = reparto(item);
      if (r) f.notas = f.notas.map((n) => (n === 'Mejor en dos compras' ? r : n));
      f.dosCompras = true;
      porCat[item.cat].items.push(f);
    } else if (partes && esPerecible(item)) {
      for (const { k, acc: ak, usos: uk } of partes) {
        const b = ak[item.id];
        if (b && b.uso > 1e-9) porCat[item.cat].items.push(fila(item, b, k === 2 ? item.id + SUF_COMPRA2 : item.id, k, uk[item.id]));
      }
    } else {
      const s = DESPENSA.has(item.id) ? despensa?.[item.id] ?? 0 : 0;
      porCat[item.cat].items.push(s > 0 ? filaDespensa(fila, item, a, s, item.id, partes ? 1 : 0, usos[item.id]) : fila(item, a, item.id, partes ? 1 : 0, usos[item.id]));
    }
  }
  for (const g of grupos) g.items.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es') || x.compra - y.compra);
  return grupos.filter((g) => g.items.length);
}

// Filas de una de las dos compras (sin dividir, la lista tal cual).
export function listaDeCompra(lista, compra) {
  if (!compra) return lista;
  return lista.map((g) => ({ ...g, items: g.items.filter((i) => !i.compra || i.compra === compra) })).filter((g) => g.items.length);
}

// «Tengo parte»: cuántos envases o unidades ya hay en casa (de 1 a n − 1) de una fila que se compra en varios.
export const parteValida = (it, k) => !!it?.fraccionable && Number.isInteger(k) && k >= 1 && k < it.fraccionable.n;
// Lo que se compra con k en casa: «1 bolsa de 510 g».
export function cantConParte(it, k) {
  const { n, nombre, plural } = it.fraccionable;
  const r = n - k;
  return `${r} ${r === 1 ? nombre : plural}`;
}

// ¿La cantidad mostrada aumentó respecto de la marcada? (vector: cualquier componente)
export function aumento(marcada, ahora) {
  if (marcada === TENGO) return false;
  if (typeof marcada === 'number' && typeof ahora === 'number') return ahora > marcada;
  if (marcada && typeof marcada === 'object' && ahora && typeof ahora === 'object') {
    return Object.keys(ahora).some((k) => (ahora[k] || 0) > (marcada[k] || 0));
  }
  return true;
}

// Ajusta casillas y «cambiados» a la lista actual (§8.5). Devuelve { compras, cambiados }.
export function reconciliar(lista, compras, cambiados) {
  const actual = new Map(lista.flatMap((g) => g.items).map((i) => [i.id, i.mostrada]));
  const nc = {};
  const ncam = new Set(cambiados.filter((id) => actual.has(id)));
  for (const [id, marcada] of Object.entries(compras)) {
    if (!actual.has(id)) { ncam.delete(id); continue; }
    if (aumento(marcada, actual.get(id))) ncam.add(id);
    else nc[id] = marcada;
  }
  for (const id of Object.keys(nc)) ncam.delete(id);
  return { compras: nc, cambiados: [...ncam] };
}

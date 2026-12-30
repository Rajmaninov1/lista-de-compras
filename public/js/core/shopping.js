// Lista de compras semanal (§8).

import { FOOD, SUPLEMENTOS } from '../data/foods.js';
import { ITEM, ITEMS, CATEGORIAS, TENGO } from '../data/purchase.js';
import { DIAS, COMIDAS } from './menu.js';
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
export function agregar(dias, hogar) {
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
  });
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
  let texto; let mostrada; let cant; let compraG = a.uso; let envase = null; const notas = [];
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
      texto = `${textoCombo(c.partes)} (se usan ~${textoUso(a.uso, liq)}${notaFalta(falta, liq)})`;
      mostrada = varias ? c.T : c.n;
      cant = textoCombo(c.partes); compraG = c.T;
      notas.push(`Se usan ~${textoUso(a.uso, liq)}`);
      if (falta) notas.push(mayus(notaFalta(falta, liq).slice(2)));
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
        notas.push(`Se usan ~${textoUso(a.uso, liq)}`);
        if (falta) notas.push(mayus(notaFalta(falta, liq).slice(2)));
      }
      break;
    }
    case 'unidad': {
      if (Object.keys(a.tamanos).length) {
        const partes = [];
        mostrada = {};
        for (const tam of ['mediano', 'pequeno']) {
          if (!a.tamanos[tam]) continue;
          const n = Math.ceil(a.tamanos[tam] - 1e-9);
          mostrada[tam] = n;
          partes.push(`${n} ${TAM_NOMBRE[tam][n === 1 ? 0 : 1]}`);
        }
        texto = partes.join(' + ');
        cant = texto;
        if (a.gTamano) {
          const total = Object.entries(mostrada).reduce((s, [t, n]) => s + n * a.gTamano[t], 0);
          notas.push(`Unos ${textoUso(total)} en total: ${Object.keys(mostrada).map((t) => `${TAM_NOMBRE[t][1]} de ~${g5(a.gTamano[t])} g`).join(', ')}${pesoDe(item)}`);
        }
        const fr = Object.values(a.tamanos).reduce((x, y) => x + y, 0);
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
          const eq = n / item.equivalencia.cada;
          texto += ` (~${conFraccion(eq)} ${eq > 1 ? item.equivalencia.plural : item.equivalencia.nombre})`;
          notas.push(`~${conFraccion(eq)} ${eq > 1 ? item.equivalencia.plural : item.equivalencia.nombre}`);
        }
        if (notaPeso) notas.push(notaPeso);
      }
      break;
    }
    default: { // peso
      const r = redondeoPeso(a.uso);
      mostrada = r;
      texto = `~${textoPeso(r, liq)}`;
      cant = texto; compraG = r;
    }
  }
  if (item.venta) { texto += ` · ${item.venta}`; notas.push(mayus(item.venta)); }
  if (item.perecedero) {
    texto = texto.endsWith(')') ? `${texto.slice(0, -1)}; mejor en dos compras)` : `${texto} (mejor en dos compras)`;
    notas.push('Mejor en dos compras');
  }
  return { texto, mostrada, cant, notas, compraG, envase };
}

// Lista agrupada por categorías: [{ cat, nombre, items: [{ id, nombre, texto, mostrada, uso }] }]
export function generarLista(dias, hogar) {
  const acc = agregar(dias, hogar);
  const grupos = CATEGORIAS.map((c) => ({ cat: c.id, nombre: c.nombre, items: [] }));
  const porCat = Object.fromEntries(grupos.map((g) => [g.cat, g]));
  for (const item of ITEMS) {
    const a = acc[item.id];
    if (!a || a.uso <= 1e-9) continue;
    const { texto, mostrada, cant, notas, compraG, envase } = presentar(item, a);
    porCat[item.cat].items.push({ id: item.id, nombre: item.nombre, texto, mostrada, uso: a.uso, cant, notas, compraG, envase });
  }
  for (const g of grupos) g.items.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  return grupos.filter((g) => g.items.length);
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

// Acceso uniforme al catálogo de comidas y al estado de un día.
// Estado de un día (§7):
//   { desayuno: { ranura: opcion }, almuerzo: { plato, ranuras: { ranura: opcion } }, cena: { ranura: opcion } }

import { DESAYUNO } from '../data/breakfast.js';
import { CENA, CENA_SALADA, TIPO_CENA, TIPOS_CENA } from '../data/dinner.js';
import { PLATOS, PLATO, DIA_PLATO, ALIAS_PLATO } from '../data/lunches.js';
import { MENUS } from '../data/menus.js';
import { FOOD } from '../data/foods.js';
import { exclusiones, alimentoExcluido, claveExclusiones, alimentosDe } from '../data/exclusiones.js';

export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
export const DIA_NOMBRE = { lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo' };
export const DIA_CORTO = { lun: 'Lu', mar: 'Ma', mie: 'Mi', jue: 'Ju', vie: 'Vi', sab: 'Sa', dom: 'Do' };
export const COMIDAS = ['desayuno', 'almuerzo', 'cena'];
export const COMIDA_NOMBRE = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' };
// Nombre de la comida de un día: la cena salada se nombra así, para que no se confunda con el tazón.
export const nombreComida = (comida, day) => (comida === 'cena' && day?.cena?.tipo === 'salada' ? 'Cena salada' : COMIDA_NOMBRE[comida]);
export { PLATOS, PLATO, DIA_PLATO };

const TEMPLATE = { desayuno: DESAYUNO, cena: CENA };

// ── Opciones y mezclas ──────────────────────────────────────────────────
// Una ranura con `mezcla: { max }` (verduras, pan o cereal del desayuno, carbohidrato del almuerzo)
// admite varios componentes a la vez. La selección sigue siendo un solo valor: los ids de los
// componentes unidos con «+» en el orden del catálogo («tomate+calabacin»). Cada componente recibe su
// parte de la porción de referencia (partes iguales, o según `peso`: los aromáticos 0,3); como las
// opciones de una ranura son equivalentes (mismos gramos o mismas kcal), la mezcla también lo es.
// `soloMezcla`: no se elige solo (cebollín, puerro). `sinMezcla`: solo se elige solo (hoy ninguna opción lo usa).
// `grupo`: dos del mismo grupo no se mezclan (las dos avenas; un aromático por mezcla).
// `mezcla.piezas` (fruta): en una mezcla, lo que se cuenta por unidades (guayaba, naranja, banano…) va en
// piezas, de a media y al menos media, y no en gramos; fresa, papaya, piña, mora y arándanos siguen en gramos.
export const SEP = '+';
export const idsDe = (id) => (typeof id === 'string' ? id.split(SEP) : []);
const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
const rMedio = (x) => Math.max(0.5, Math.round(x * 2) / 2);
const minus = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
export function unirNombres(ns) {
  const n = ns.map((x, i) => (i ? minus(x) : x));
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0];
}

function construirMezcla(r, id) {
  const ids = idsDe(id);
  if (ids.length < 2 || ids.length > r.mezcla.max) return undefined;
  const partes = ids.map((x) => r.opciones.find((o) => o.id === x));
  if (partes.some((p) => !p || p.vacia || p.sinMezcla)) return undefined;
  const pos = partes.map((p) => r.opciones.indexOf(p));
  if (pos.some((x, i) => i && x <= pos[i - 1])) return undefined; // orden del catálogo, sin repetir
  if (partes.every((p) => p.soloMezcla)) return undefined;
  const grupos = partes.map((p) => p.grupo).filter(Boolean);
  if (new Set(grupos).size !== grupos.length) return undefined;
  const total = partes.reduce((s, p) => s + (p.peso ?? 1), 0);
  const porFood = new Map();
  for (const p of partes) {
    const f = (p.peso ?? 1) / total;
    for (const x of p.items) {
      const porPieza = r.mezcla.piezas && x.q.g !== undefined ? FOOD[x.food]?.gPorUnidad : undefined;
      const q = x.q.u !== undefined ? { ...x.q, u: x.q.u * f } : porPieza ? { u: (x.q.g * f) / porPieza } : { g: x.q.g * f };
      const prev = porFood.get(x.food);
      if (prev && prev.u !== undefined && q.u !== undefined) prev.u += q.u;
      else if (prev && prev.g !== undefined && q.g !== undefined) prev.g += q.g;
      else porFood.set(x.food, q);
    }
  }
  const items = [...porFood].map(([food, q]) => ({ food, q: q.u !== undefined ? { ...q, u: rMedio(q.u) } : { g: r5(q.g) } }));
  return Object.freeze({ id, nombre: unirNombres(partes.map((p) => p.nombre)), items, partes: ids });
}

const cacheMezcla = new WeakMap();
// Opción de una ranura por id (componente o mezcla válida), o undefined.
export function buscarOpcion(r, id) {
  if (!r || typeof id !== 'string') return undefined;
  if (!r.mezcla || !id.includes(SEP)) {
    const o = r.opciones.find((x) => x.id === id);
    return o && !o.soloMezcla ? o : undefined;
  }
  let m = cacheMezcla.get(r);
  if (!m) { m = new Map(); cacheMezcla.set(r, m); }
  if (!m.has(id)) m.set(id, construirMezcla(r, id) ?? null);
  return m.get(id) ?? undefined;
}

// Id canónico: alias de las mezclas fijas de antes y componentes en el orden del catálogo.
export function normalizarOpcion(r, id) {
  if (typeof id !== 'string' || !r) return id;
  if (r.alias && Object.hasOwn(r.alias, id)) return r.alias[id];
  if (r.partesDe && idsDe(id).some((x) => Object.hasOwn(r.partesDe, x))) return expandirPartes(r, id);
  if (!r.mezcla || !id.includes(SEP)) return id;
  const pos = (x) => r.opciones.findIndex((o) => o.id === x);
  const ids = [...new Set(idsDe(id))];
  if (ids.some((x) => pos(x) < 0)) return id;
  return ids.sort((a, b) => pos(a) - pos(b)).join(SEP);
}

// Una mezcla fija de antes (r.partesDe) pasa a sus componentes; si pasan del máximo, salen primero los
// aromáticos y luego los últimos componentes de la mezcla fija.
function expandirPartes(r, id) {
  const ids = [...new Set(idsDe(id).flatMap((x) => r.partesDe[x] ?? [x]))];
  const aroma = (x) => r.opciones.find((o) => o.id === x)?.aroma;
  while (ids.length > r.mezcla.max) {
    const i = ids.findIndex(aroma);
    ids.splice(i >= 0 ? i : ids.length - 1, 1);
  }
  const pos = (x) => r.opciones.findIndex((o) => o.id === x);
  return ids.sort((a, b) => pos(a) - pos(b)).join(SEP);
}

export const opcionValida = (r, id) => !!buscarOpcion(r, normalizarOpcion(r, id));

// Selección que resulta de marcar o desmarcar el componente `base` en una ranura con mezcla.
// null si no se puede (quedaría vacía, pasaría del máximo o la mezcla no vale).
export function alternarOpcion(r, actual, base) {
  const ids = idsDe(actual);
  const sig = ids.includes(base) ? ids.filter((x) => x !== base) : [...ids, base];
  if (!sig.length || sig.length > r.mezcla.max) return null;
  const id = normalizarOpcion(r, sig.join(SEP));
  return buscarOpcion(r, id) ? id : null;
}

// Lo que hace tocar el componente `base` en el editor: marcarlo o desmarcarlo; si no se puede mezclar
// con lo elegido (y no es por el máximo), pasa a ser la única elección. null si no hace nada.
export function tocarOpcion(r, actual, base) {
  const t = alternarOpcion(r, actual, base);
  if (t) return t;
  const ids = idsDe(actual);
  if (ids.includes(base) || ids.length >= r.mezcla.max) return null;
  return buscarOpcion(r, base) ? base : null;
}

// Clave de variedad de una selección: sin los aromáticos (calabacín con cebollín cuenta como calabacín).
export function rasgoOpcion(r, id) {
  if (!r?.mezcla || typeof id !== 'string' || !id.includes(SEP)) return id;
  return idsDe(id).filter((x) => !r.opciones.find((o) => o.id === x)?.aroma).join(SEP);
}

export function rasgoDe(comida, day, ranura) {
  return rasgoOpcion(ranurasDe(comida, day).find((x) => x.id === ranura), seleccionDe(comida, day)[ranura]);
}

// ¿Se ofrece la opción con las exclusiones del hogar? Sin ningún alimento excluido; las alternativas
// (fríjoles del desayuno, agua de la cena, legumbre como proteína) solo con su exclusión.
export function opcionPermitida(o) {
  if (o.alternativa && !o.alternativa.some((e) => exclusiones().includes(e))) return false;
  return !o.items.some((x) => alimentoExcluido(x.food));
}
export const opcionesDe = (r) => r.opciones.filter(opcionPermitida);
// ¿La selección `id` de la ranura lleva algo que el hogar no come? (alternativas incluidas: si se quitó
// su exclusión, dejan de ofrecerse y se cambian)
export function seleccionExcluida(r, id) {
  return idsDe(id).some((x) => { const o = r.opciones.find((y) => y.id === x); return o && !opcionPermitida(o); });
}
export function diaExcluido(day) {
  return COMIDAS.some((c) => { const sel = seleccionDe(c, day); return ranurasDe(c, day).some((r) => seleccionExcluida(r, sel[r.id])); });
}

// Selecciones a un paso de `actual` en una ranura: las demás opciones permitidas; con mezcla, cada
// componente solo y marcar o desmarcar cada uno.
export function cambiosRanura(r, actual) {
  if (!r.mezcla) return opcionesDe(r).filter((o) => o.id !== actual && !o.soloMezcla).map((o) => o.id);
  const out = new Set();
  for (const o of opcionesDe(r)) {
    if (!o.soloMezcla) out.add(o.id);
    const t = alternarOpcion(r, actual, o.id);
    if (t) out.add(t);
  }
  out.delete(actual);
  return [...out];
}

function defaultsOf(ranuras) {
  return Object.fromEntries(ranuras.map((r) => [r.id, r.porDefecto]));
}

export function platoDefaults(platoId) {
  return defaultsOf(PLATO[platoId].ranuras);
}

// Día de partida neutro: la opción por defecto de cada ranura y un plato por día de la semana.
export function defaultDay(dia) {
  const plato = DIA_PLATO[dia];
  return {
    desayuno: defaultsOf(DESAYUNO.ranuras),
    almuerzo: { plato, ranuras: platoDefaults(plato) },
    cena: defaultsOf(CENA.ranuras),
  };
}

export function defaultWeek() {
  return Object.fromEntries(DIAS.map((d) => [d, defaultDay(d)]));
}

// ── Menús iniciales por precio ──────────────────────────────────────────
// Tres menús generados por reglas (tools/gen-menus.mjs → data/menus.js): Variado (más variedad y
// mejor nota; el costo solo desempata), Económico (el más barato con las preferencias del hogar)
// y Muy económico (el más barato). Todos cumplen las mismas reglas de salud.
export const MODOS = ['variado', 'economico', 'muy_economico'];
export const MODOS_SEMANA = MODOS;
export const MODO_NOMBRE = { variado: 'Variado', economico: 'Económico', muy_economico: 'Muy económico' };
let MODO = 'variado';
export function setModoInicial(m) { MODO = MODOS.includes(m) ? m : 'variado'; }
export function modoInicial() { return MODO; }

// Menú fijo por día ({ desayuno, cena, almuerzo: { plato, ranuras } } por día) sobre un día cualquiera.
export function aplicarMenu(day, dia, def) {
  let d = day;
  if (!def) return d;
  // Una opción que ya no existe (retirada del catálogo) se ignora: queda la del día de partida.
  const norm = (comida, x, ranura, opcion) => {
    const r = ranurasDe(comida, x).find((y) => y.id === ranura);
    const id = normalizarOpcion(r, opcion);
    return buscarOpcion(r, id) ? id : null;
  };
  const tipo = def.cena?.[dia]?.tipo;
  if (TIPO_CENA[tipo] && tipoCena(d) !== tipo) d = aplicarCambio(d, { comida: 'cena', ranura: 'tipo', opcion: tipo });
  for (const comida of ['desayuno', 'cena']) {
    for (const [ranura, opcion0] of Object.entries(def[comida]?.[dia] ?? {})) {
      if (ranura === 'tipo') continue;
      const opcion = norm(comida, d, ranura, opcion0);
      if (opcion) d = aplicarCambio(d, { comida, ranura, opcion });
    }
  }
  const alm = def.almuerzo?.[dia];
  if (alm) {
    const plato = ALIAS_PLATO[alm.plato] ?? alm.plato;
    if (PLATO[plato] && d.almuerzo.plato !== plato) d = aplicarCambio(d, { comida: 'almuerzo', ranura: 'plato', opcion: plato });
    for (const [ranura, opcion0] of Object.entries(alm.ranuras ?? {})) {
      const opcion = norm('almuerzo', d, ranura, opcion0);
      if (opcion && d.almuerzo.ranuras[ranura] !== opcion) d = aplicarCambio(d, { comida: 'almuerzo', ranura, opcion });
    }
  }
  return d;
}

// Nombre del almuerzo según lo que lleva de verdad (no según el preset): «Arroz integral con
// tilapia y lentejas». El preset solo es el punto de partida al cambiar de plato.
export function nombreAlmuerzo(day) {
  const rs = PLATO[day.almuerzo.plato].ranuras;
  const nom = (id) => buscarOpcion(rs.find((r) => r.id === id), day.almuerzo.ranuras[id])?.nombre;
  const leg = day.almuerzo.ranuras.legumbre;
  const base = `${nom('carbohidrato')} con ${minus(nom('proteina'))}`;
  return leg && leg !== 'sin_legumbre' ? `${base} y ${minus(nom('legumbre'))}` : base;
}

// Preset de almuerzo que mejor nombra unas ranuras: el que coincide en más ranuras, pesando más
// carbohidrato y proteína (los que dan nombre al plato); a igualdad, el primero del catálogo.
export function platoCercano(ranuras) {
  const peso = { carbohidrato: 3, proteina: 3, legumbre: 1, verdura: 1, acompanamiento: 1 };
  let mejor = null;
  for (const p of PLATOS) {
    const def = platoDefaults(p.id);
    const v = Object.entries(peso).reduce((s, [k, w]) => s + (def[k] === ranuras[k] ? w : 0), 0);
    if (!mejor || v > mejor.v) mejor = { id: p.id, v };
  }
  return mejor.id;
}

// Con exclusiones, el menú del día se repara para el hogar (core/exclusiones.js registra el reparador).
let REPARADOR = null;
export function setReparador(fn) { REPARADOR = fn; }

// Cenas que prefiere el hogar (Ajustes → «Cenas»): 'tazon' (las del menú), 'algunas' (salada los martes,
// jueves y sábados, los días de soya de la cena) o 'salada' (todas). El reparador las aplica al menú inicial.
export const CENAS = ['tazon', 'algunas', 'salada'];
export const DIAS_SALADA = { tazon: [], algunas: ['mar', 'jue', 'sab'], salada: ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] };
let PREF_CENAS = 'tazon';
export const validarCenas = (v) => (CENAS.includes(v) ? v : 'tazon');
export function setCenas(v) { PREF_CENAS = validarCenas(v); }
export const cenasPreferidas = () => PREF_CENAS;
export const tipoPreferido = (dia, pref = PREF_CENAS) => (DIAS_SALADA[pref].includes(dia) ? 'salada' : 'tazon');
// Rotación semanal: cada semana los días completos del menú inicial se corren un lugar (el menú del lunes
// pasa al martes…), para no empezar cada lunes con lo mismo. Cada día cumple por sí solo y las reglas
// semanales suman los mismos siete días, así que la semana sigue cumpliendo. 0: sin rotar (pruebas).
let ROT = 0;
export function setRotacion(k) { ROT = ((Math.trunc(k) % 7) + 7) % 7; }
// Semanas desde una fecha fija, módulo 7, a partir del id de la semana («2026-12-28»).
export function rotacionDe(wid) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(wid ?? '');
  if (!m) return 0;
  const semanas = Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / (7 * 864e5));
  return ((semanas % 7) + 7) % 7;
}
export function diaInicial(dia, modo = MODO, rot = ROT) {
  // El día de origen: con rot = 1, el martes toma el menú del lunes. Las cenas preferidas (saladas los
  // martes…) y las exclusiones se aplican al día de destino (el reparador recibe `dia`).
  const i = DIAS.indexOf(dia);
  const src = i < 0 || !rot ? dia : DIAS[(i - rot + 7) % 7];
  const d = aplicarMenu(defaultDay(src), src, MENUS[modo]);
  // También un día sin nada excluido: con menos opciones, el generado puede quedar cerca de cumplir sin llegar.
  return REPARADOR && (claveExclusiones() || PREF_CENAS !== 'tazon') ? REPARADOR(d, dia, modo) : d;
}

export function semanaInicial(modo = MODO, rot = ROT) {
  return Object.fromEntries(DIAS.map((d) => [d, diaInicial(d, modo, rot)]));
}

// Identificador de los menús vigentes: cambia cuando se regeneran.
export const MENUS_ID = (() => {
  const t = JSON.stringify(MENUS);
  let x = 0;
  for (let i = 0; i < t.length; i += 1) x = (Math.imul(x, 31) + t.charCodeAt(i)) | 0;
  return (x >>> 0).toString(36);
})();

// Ranuras de una comida (para el almuerzo dependen del plato elegido).
export function ranurasDe(comida, day) {
  if (comida === 'almuerzo') return PLATO[day.almuerzo.plato].ranuras;
  if (comida === 'cena') return (TIPO_CENA[day.cena?.tipo]?.plantilla ?? CENA).ranuras;
  return TEMPLATE[comida].ranuras;
}

// Tipo de cena del día: 'tazon' (sin `tipo` guardado) o 'salada'. El cambio { comida: 'cena', ranura: 'tipo' }
// pone la cena del tipo con sus valores por defecto, como el cambio de plato en el almuerzo.
export { TIPOS_CENA, TIPO_CENA };
export const tipoCena = (day) => (day.cena?.tipo === 'salada' ? 'salada' : 'tazon');
export function cenaDefaults(tipo) {
  return tipo === 'salada' ? { tipo: 'salada', ...defaultsOf(CENA_SALADA.ranuras) } : defaultsOf(CENA.ranuras);
}

export function seleccionDe(comida, day) {
  return comida === 'almuerzo' ? day.almuerzo.ranuras : day[comida];
}

export function opcionDe(comida, day, ranuraId) {
  const r = ranurasDe(comida, day).find((x) => x.id === ranuraId);
  return buscarOpcion(r, seleccionDe(comida, day)[ranuraId]);
}

// Ítems ({ food, H, M }) de una comida según el estado del día.
export function itemsDe(comida, day) {
  const sel = seleccionDe(comida, day);
  const out = [];
  for (const r of ranurasDe(comida, day)) {
    const o = buscarOpcion(r, sel[r.id]);
    if (o) out.push(...o.items);
  }
  return out;
}

// Clave estable de la selección de una comida (para cachés). Se memoriza por objeto: los días no se
// modifican después de armarlos (aplicarCambio clona; cloneDay da objetos nuevos).
const cacheClave = new WeakMap();
export function claveComida(comida, day) {
  const s = day[comida];
  let k = cacheClave.get(s);
  if (k === undefined) {
    if (comida === 'almuerzo') {
      const r = s.ranuras;
      k = `${s.plato}:${Object.keys(r).sort().map((x) => `${x}=${r[x]}`).join(',')}`;
    } else k = Object.keys(s).sort().map((x) => `${x}=${s[x]}`).join(',');
    cacheClave.set(s, k);
  }
  return k;
}

export function nombreSeleccion(comida, day) {
  return ranurasDe(comida, day)
    .filter((r) => r.editable !== false)
    .map((r) => buscarOpcion(r, seleccionDe(comida, day)[r.id]))
    .filter((o) => o && !o.vacia)
    .map((o) => o.nombre);
}

export function cloneDay(day) {
  return {
    desayuno: { ...day.desayuno },
    almuerzo: { plato: day.almuerzo.plato, ranuras: { ...day.almuerzo.ranuras } },
    cena: { ...day.cena },
  };
}

// Aplica un cambio { comida, ranura, opcion }. ranura 'plato' cambia de plato con sus valores por defecto.
export function aplicarCambio(day, cambio) {
  const d = cloneDay(day);
  if (cambio.comida === 'almuerzo') {
    if (cambio.ranura === 'plato') d.almuerzo = { plato: cambio.opcion, ranuras: platoDefaults(cambio.opcion) };
    else d.almuerzo.ranuras[cambio.ranura] = cambio.opcion;
  } else if (cambio.comida === 'cena' && cambio.ranura === 'tipo') d.cena = cenaDefaults(cambio.opcion);
  else d[cambio.comida][cambio.ranura] = cambio.opcion;
  return d;
}

export function nombreOpcion(comida, day, ranura, opcionId) {
  if (ranura === 'plato') return PLATO[opcionId]?.nombre ?? opcionId;
  if (comida === 'cena' && ranura === 'tipo') return TIPO_CENA[opcionId]?.nombre ?? opcionId;
  const r = ranurasDe(comida, day).find((x) => x.id === ranura);
  return buscarOpcion(r, opcionId)?.nombre ?? opcionId;
}

export function etiquetaRanura(comida, day, ranura) {
  if (ranura === 'plato') return 'Plato';
  if (comida === 'cena' && ranura === 'tipo') return 'Tipo de cena';
  return ranurasDe(comida, day).find((x) => x.id === ranura)?.etiqueta ?? ranura;
}

// ¿Se le puede servir la opción a quien no come `lista`? (además de las exclusiones del hogar)
export function permitidaPara(o, lista, prohibidos = alimentosDe(lista)) {
  if (o.alternativa && !o.alternativa.some((e) => lista.includes(e) || exclusiones().includes(e))) return false;
  return !o.items.some((x) => prohibidos.has(x.food) || alimentoExcluido(x.food));
}

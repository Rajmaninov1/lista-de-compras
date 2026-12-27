// Preparación de la semana en un día de cocina (§15). Función pura sobre el menú de la semana:
//   lotes       recetas a preparar (data/recetas.js) con sus cantidades de compra por día
//   plan        orden del domingo repartido entre los equipos del hogar, con tiempos
//   recipientes porciones por persona, día y comida (peso cocido estimado y % del lote)
//   agenda      qué pasar del congelador a la nevera y qué hacer cada día
//   mezclas     mezcla seca de la cena por persona
// Conservación: lo cocido dura 3–4 días en la nevera → lunes a miércoles en la nevera, jueves a
// sábado al congelador; el domingo (día de cocina) se come fresco.

import { DIAS, DIA_NOMBRE, opcionDe } from './menu.js';
import { ITEM } from '../data/purchase.js';
import { recorrerCompras } from './shopping.js';
import { RECETAS, CAPACIDAD, recetaPara } from '../data/recetas.js';
import { platosSemana } from './platos.js';

export const NEVERA = ['lun', 'mar', 'mie'];
export const CONGELADOR = ['jue', 'vie', 'sab'];
export const FRESCO = ['dom'];
const destinoDe = (d) => (NEVERA.includes(d) ? 'nevera' : CONGELADOR.includes(d) ? 'congelador' : 'fresco');
const sumar = (o, k, g) => { o[k] = (o[k] || 0) + g; };
const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

// Uso de compra (g o ml) por ítem, día y comida: la misma cuenta que la lista de compras.
export function usoPorDia(dias, hogar) {
  const uso = {}; // item → { [dia]: { [comida]: g } }
  recorrerCompras(dias, hogar, (item, g, { dia, comida }) => sumar(((uso[item] ||= {})[dia] ||= {}), comida, g));
  return uso;
}

// Nombres para mostrar: el nombre de la persona o «Hombre 1», «Mujer»…
export function nombresPersonas(hogar) {
  const cuenta = { H: 0, M: 0 };
  const total = { H: hogar.filter((p) => p.genero === 'H').length, M: hogar.filter((p) => p.genero === 'M').length };
  return hogar.map((p) => {
    cuenta[p.genero] += 1;
    const base = p.genero === 'H' ? 'Hombre' : 'Mujer';
    return p.nombre?.trim() || (total[p.genero] > 1 ? `${base} ${cuenta[p.genero]}` : base);
  });
}

const minuscula = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// Clave del lote de una porción: tortilla, una por día; crema, una por plato de verduras.
// El desayuno se agrupa por plato elegido: un lote para todos los días con ese plato.
function claveLote(receta, dia, comida, day, platoDia = null) {
  if (receta === 'tortilla' && platoDia) return `desayuno:${platoDia.id}`;
  if (RECETAS[receta].tandas === 'dia') return `${receta}:${dia}`;
  if (receta === 'crema') return `crema:${opcionDe(comida, day, 'verdura')?.id ?? 'verduras'}`;
  return receta;
}

function nombreLote(receta, clave, dia, comida, day, conHuevo) {
  if (receta === 'tortilla') return conHuevo ? `Tortilla del ${minuscula(DIA_NOMBRE[dia])}` : `Verduras salteadas del ${minuscula(DIA_NOMBRE[dia])}`;
  if (receta === 'crema') return `Crema de ${minuscula(opcionDe(comida, day, 'verdura')?.nombre ?? 'verduras')}`;
  return RECETAS[receta].nombre;
}

// ── Lotes ───────────────────────────────────────────────────────────────
// Receta del lote del desayuno de un día según el plato elegido: si se adelanta el domingo, sus pasos
// de lote; si se hace al momento, pasa a «el mismo día».
function recetaDesayuno(plato) {
  const base = RECETAS.tortilla;
  if (!plato) return base;
  return plato.domingo
    ? { ...base, nombre: plato.nombre, pasos: plato.domingo, digestion: plato.digestion,
      equipo: plato.equipo ?? base.equipo, activo: plato.activo ?? base.activo, total: plato.total ?? base.total, unLote: !!plato.unLote }
    : { ...base, nombre: plato.nombre, cuando: 'dia', pasos: plato.pasos, digestion: plato.digestion, unLote: true };
}

function lotesDe(registros, dias, platoDesayuno) {
  const lotes = new Map();
  const sinPrep = {};
  for (const { item, g, dia, comida, por } of registros) {
    const receta = recetaPara(item, comida, por.food);
    if (!receta) { sumar(sinPrep, item, g); continue; }
    const clave = claveLote(receta, dia, comida, dias[dia], platoDesayuno[dia]);
    let l = lotes.get(clave);
    if (!l) {
      const R = receta === 'tortilla' ? recetaDesayuno(platoDesayuno[dia]) : RECETAS[receta];
      l = { clave, receta, R, items: {}, porDia: {}, primera: { dia, comida } };
      lotes.set(clave, l);
    }
    sumar((l.items[item] ||= {}), dia, g);
    sumar(l.porDia, dia, g);
  }
  const out = [...lotes.values()].map((l) => {
    const { dia, comida } = l.primera;
    const total = suma(l.porDia);
    const diasL = DIAS.filter((d) => l.porDia[d] > 0.5);
    const porDestino = { nevera: 0, congelador: 0, fresco: 0 };
    for (const d of diasL) porDestino[destinoDe(d)] += l.porDia[d];
    const kg = total / 1000;
    return {
      clave: l.clave, receta: l.receta, R: l.R, total, dias: diasL, porDia: l.porDia, ...porDestino,
      nombre: platoDesayuno[dia] && l.receta === 'tortilla' ? l.R.nombre : nombreLote(l.receta, l.clave, dia, comida, dias[dia], !!l.items.huevos),
      items: Object.entries(l.items).map(([item, pd]) => ({ item, nombre: ITEM[item].nombre, total: suma(pd), liquido: !!ITEM[item].liquido }))
        .sort((a, b) => b.total - a.total),
      extras: (l.R.extras || []).map(([texto, porKg, unidad]) => ({ texto, cantidad: Math.max(0.5, Math.round(kg * porKg * 2) / 2), unidad })),
      // Desayunos: una tanda por día (cabe una sartén por día), salvo los que se hacen de una vez
      tandas: l.receta === 'compota' ? Object.keys(l.items).length
        : l.receta === 'tortilla' && !l.R.unLote ? diasL.length : 1,
      porDiaItems: Object.fromEntries(diasL.map((d) => [d, Object.entries(l.items).filter(([, pd]) => pd[d] > 0.5)
        .map(([item, pd]) => ({ item, nombre: ITEM[item].nombre, total: pd[d], liquido: !!ITEM[item].liquido }))])),
    };
  });
  const orden = (a, b) => (a.R.cuando === b.R.cuando ? DIAS.indexOf(a.dias[0]) - DIAS.indexOf(b.dias[0]) || b.total - a.total : a.R.cuando === 'domingo' ? -1 : 1);
  return { lotes: out.sort(orden), sinPrep };
}

// ── Plan del domingo ────────────────────────────────────────────────────
// Reparto voraz: cada tarea empieza cuando su equipo está libre y tú también (la parte activa va al
// principio de la tarea; el resto el equipo trabaja solo). Primero los equipos más cargados y las
// tareas más largas. Al final, porcionar y guardar.
export function planDomingo(lotes, nRecipientes) {
  const tareas = [];
  for (const l of lotes) {
    if (l.R.cuando !== 'domingo') continue;
    for (let i = 0; i < l.tandas; i++) {
      tareas.push({ id: `${l.clave}#${i}`, clave: l.clave, nombre: l.nombre + (l.tandas > 1 ? ` (${i + 1} de ${l.tandas})` : ''),
        equipo: l.R.equipo, activo: l.R.activo, total: l.R.total });
    }
  }
  const carga = {};
  for (const t of tareas) sumar(carga, t.equipo, t.total / (CAPACIDAD[t.equipo] || 1));
  // Prioridad: equipos más cargados y tareas largas primero (empiezan antes si pueden).
  const prioridad = (a, b) => carga[b.equipo] - carga[a.equipo] || b.total - a.total || a.id.localeCompare(b.id);
  const libre = Object.fromEntries(Object.entries(CAPACIDAD).map(([e, n]) => [e, Array(n).fill(0)]));
  const pendientes = [...tareas].sort(prioridad);
  let manos = 0;
  while (pendientes.length) {
    // La tarea que puede empezar antes (equipo libre y tú libre); en empate, la de más prioridad.
    let mejor = 0;
    let inicioMejor = Infinity;
    pendientes.forEach((t, i) => {
      const ini = Math.max(Math.min(...libre[t.equipo]), manos);
      if (ini < inicioMejor) { inicioMejor = ini; mejor = i; }
    });
    const [t] = pendientes.splice(mejor, 1);
    const slots = libre[t.equipo];
    const k = slots.indexOf(Math.min(...slots));
    t.inicio = inicioMejor;
    t.fin = t.inicio + t.total;
    slots[k] = t.fin;
    manos = t.inicio + t.activo;
  }
  const finCocina = Math.max(0, ...tareas.map((t) => t.fin));
  const porcionar = Math.max(15, Math.round(nRecipientes * 0.75));
  tareas.sort((a, b) => a.inicio - b.inicio || a.id.localeCompare(b.id));
  tareas.push({ id: 'porcionar', nombre: 'Porcionar, etiquetar y guardar', equipo: 'mano', activo: porcionar, total: porcionar,
    inicio: Math.max(finCocina, manos), fin: Math.max(finCocina, manos) + porcionar });
  return { tareas, total: tareas[tareas.length - 1].fin, activo: tareas.reduce((s, t) => s + t.activo, 0) };
}

// ── Recipientes ─────────────────────────────────────────────────────────
function recipientesDe(registros, dias, hogar, lotes, platoDesayuno) {
  const porClave = new Map(lotes.map((l) => [l.clave, l]));
  const nombres = nombresPersonas(hogar);
  const comidas = new Map(); // 'lun.desayuno' → por persona { partes, alServir }
  for (const { item, g, dia, comida, persona, por, food, primera } of registros) {
    if (dia === 'dom') continue; // el domingo se come recién hecho
    const k = `${dia}.${comida}`;
    if (!comidas.has(k)) comidas.set(k, { dia, comida, personas: hogar.map(() => ({ partes: new Map(), alServir: [] })) });
    const pp = comidas.get(k).personas[persona];
    const receta = recetaPara(item, comida, por.food);
    const lote = receta && porClave.get(claveLote(receta, dia, comida, dias[dia], platoDesayuno[dia]));
    const R = lote?.R;
    if (!R || R.cuando !== 'domingo' || receta === 'mezcla_cena') {
      if (primera) pp.alServir.push({ nombre: food.nombre, q: por.q });
      continue;
    }
    const x = pp.partes.get(lote.clave) || { nombre: lote.nombre, g: 0, compra: 0, pct: 0 };
    const unaCompra = !food.compra.partes || food.compra.partes.length === 1;
    x.g += food.forma === 'cocido' && unaCompra ? por.g : g * R.rinde; // porción ya en peso cocido
    x.compra += g;
    x.pct = x.compra / lote.total;
    pp.partes.set(lote.clave, x);
  }
  const out = [];
  for (const { dia, comida, personas } of comidas.values()) {
    const ps = personas.map((x, i) => ({ persona: nombres[i], partes: [...x.partes.values()], alServir: x.alServir }))
      .filter((x) => x.partes.length);
    if (ps.length) out.push({ dia, comida, destino: destinoDe(dia), personas: ps });
  }
  return out;
}

// ── Agenda de la semana ─────────────────────────────────────────────────
function agendaDe(lotes, recipientes) {
  return DIAS.map((d) => {
    const deHoy = recipientes.filter((r) => r.dia === d);
    const n = deHoy.reduce((s, r) => s + r.personas.length, 0);
    const compota = lotes.some((l) => l.receta === 'compota' && l.porDia[d] > 0.5);
    const noche = CONGELADOR.includes(d) && n
      ? `Pasa del congelador a la nevera los ${n} recipientes del ${minuscula(DIA_NOMBRE[d])}${compota ? ' y los cubos de compota' : ''}.`
      : '';
    const mismoDia = lotes.filter((l) => l.R.cuando === 'dia' && l.porDia[d] > 0.5)
      .map((l) => `${l.nombre}: ${l.R.pasos[0]}`);
    if (d === 'dom') mismoDia.unshift('Día de cocina: sigue el plan del domingo (lo de hoy se come recién hecho).');
    else if (n) mismoDia.unshift(`Calienta en el microondas los recipientes de ${DIA_NOMBRE[d].toLowerCase()} (tapados y revolviendo a la mitad).`);
    return { dia: d, noche, mismoDia };
  });
}

// ── Mezcla seca de la cena por persona ──────────────────────────────────
function mezclas(registros, hogar) {
  const nombres = nombresPersonas(hogar);
  // persona → dia → { item: g } con lo seco de la cena
  const porPersona = hogar.map(() => new Map());
  for (const { item, g, dia, comida, persona, por, parte } of registros) {
    if (comida !== 'cena' || parte || recetaPara(item, 'cena', por.food) !== 'mezcla_cena') continue;
    const m = porPersona[persona];
    if (!m.has(dia)) m.set(dia, {});
    sumar(m.get(dia), item, g);
  }
  const out = [];
  porPersona.forEach((m, i) => {
    const grupos = new Map();
    for (const d of DIAS) {
      const partes = m.get(d);
      if (!partes) continue;
      const clave = Object.keys(partes).sort().join('+');
      if (!grupos.has(clave)) grupos.set(clave, { dias: [], partes: {}, porDia: [] });
      const gr = grupos.get(clave);
      gr.dias.push(d);
      for (const [k, v] of Object.entries(partes)) sumar(gr.partes, k, v);
      gr.porDia.push(suma(partes));
    }
    for (const gr of grupos.values()) {
      out.push({
        persona: nombres[i], dias: gr.dias,
        partes: Object.entries(gr.partes).map(([item, total]) => ({ item, nombre: ITEM[item].nombre, total })),
        porNoche: gr.porDia.reduce((a, b) => a + b, 0) / gr.porDia.length,
        varia: Math.max(...gr.porDia) - Math.min(...gr.porDia) > 3,
      });
    }
  });
  return out;
}

// Plan completo de la semana.
// elecciones: platos elegidos por la persona ({ 'lun.desayuno': platoId }); ver core/platos.js.
export function planPreparacion(dias, hogar, elecciones = {}) {
  // Un solo recorrido de las porciones de la semana; todo lo demás sale de aquí.
  const registros = [];
  recorrerCompras(dias, hogar, (item, g, ctx) => registros.push({ item, g, ...ctx }));
  const platos = platosSemana(dias, hogar, elecciones, registros);
  const platoDesayuno = Object.fromEntries(platos.filter((x) => x.comida === 'desayuno').map((x) => [x.dia, x.elegido.plato]));
  const { lotes, sinPrep } = lotesDe(registros, dias, platoDesayuno);
  const recipientes = recipientesDe(registros, dias, hogar, lotes, platoDesayuno);
  const nRecipientes = recipientes.reduce((s, r) => s + r.personas.length, 0);
  return {
    platos,
    lotes,
    remojos: lotes.filter((l) => l.R.remojoNoche),
    plan: planDomingo(lotes, nRecipientes),
    recipientes,
    nRecipientes,
    agenda: agendaDe(lotes, recipientes),
    mezclas: mezclas(registros, hogar),
    sinPrep: Object.entries(sinPrep).filter(([, g]) => g > 0.5).map(([item, total]) => ({ item, nombre: ITEM[item].nombre, total }))
      .sort((a, b) => b.total - a.total),
  };
}

// «lun–mié», «mar y sáb», «lun, mié y vie».
const CORTO = { lun: 'lun', mar: 'mar', mie: 'mié', jue: 'jue', vie: 'vie', sab: 'sáb', dom: 'dom' };
export function textoDias(ds) {
  const idx = ds.map((d) => DIAS.indexOf(d)).sort((a, b) => a - b);
  const tramos = [];
  for (const i of idx) {
    const t = tramos[tramos.length - 1];
    if (t && i === t[1] + 1) t[1] = i; else tramos.push([i, i]);
  }
  const partes = tramos.flatMap(([a, b]) => (b - a >= 2 ? [`${CORTO[DIAS[a]]}–${CORTO[DIAS[b]]}`]
    : b > a ? [CORTO[DIAS[a]], CORTO[DIAS[b]]] : [CORTO[DIAS[a]]]));
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0] ?? '';
}

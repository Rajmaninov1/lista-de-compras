// Vista Preparar (§15): día de cocina del domingo para la semana elegida, en cuatro partes:
// Domingo (remojo y plan con horario), Recetas, Recipientes (por persona y día) y Semana (agenda).
// Las casillas se guardan por semana (app.hechosPrep / app.marcarPrep).

import { h, btn } from './dom.js';
import { textoUso } from '../core/shopping.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { planPreparacion, textoDias, NEVERA, CONGELADOR } from '../core/preparacion.js';
import { EQUIPOS } from '../data/recetas.js';
import { cabeceraSemana } from './semana-selector.js';

let cache = null;
let parte = 'platos';
const PARTES = [['platos', 'Platos'], ['domingo', 'Domingo'], ['recetas', 'Recetas'], ['recipientes', 'Recipientes'], ['semana', 'Semana']];
const COMIDA_NOMBRE = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' };

const peso = (g, liquido = false) => textoUso(g, liquido);
const redondo = (g) => `${Math.max(5, Math.round(g / 5) * 5)} g`;
const hora = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const duracion = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${Math.round(min % 60)} min` : ''}` : `${Math.round(min)} min`);
const fraccion = (n) => String(n).replace('.', ',');
const TAM = { pequeno: 'pequeño', mediano: 'mediano', grande: 'grande' };
const cantidadPorcion = (q) => (q.u ? `${fraccion(q.u)}${q.tam ? ` ${TAM[q.tam] ?? q.tam}` : ''}` : `${Math.round(q.g)} g`);
const sumaDe = (xs, k) => xs.reduce((s, x) => s + x[k], 0);

function casilla(app, wid, hechos, id, contenido, cls = '') {
  const hecho = !!hechos[id];
  return h('li', { class: `prep-paso ${cls}${hecho ? ' hecho' : ''}`.trim() },
    h('label', {},
      h('input', { type: 'checkbox', checked: hecho, 'data-fk': `prep-${id}`, onchange: (e) => app.marcarPrep(wid, id, e.target.checked) }),
      h('span', { class: 'prep-paso-texto' }, contenido)));
}

const seccion = (titulo, ayuda, ...hijos) => h('section', { class: 'prep-seccion' },
  h('h2', { text: titulo }), ayuda ? h('p', { class: 'ayuda', text: ayuda }) : null, ...hijos);

const cantidadItem = (i, g) => (i.item === 'huevos' ? `${Math.round(g / 52)} huevos` : peso(g, i.liquido));
const cantidadesLote = (l) => l.items.map((i) => `${i.nombre}: ${cantidadItem(i, i.total)}`).join(' · ');

function guardaLote(l) {
  if (l.R.cuando !== 'domingo') return '';
  const enDias = (lista) => textoDias(l.dias.filter((d) => lista.includes(d)));
  const p = [];
  if (l.nevera > 0.5) p.push(`Nevera (${enDias(NEVERA)})`);
  if (l.congelador > 0.5) p.push(`${l.R.congela ? 'congelador' : 'nevera también'} (${enDias(CONGELADOR)})`);
  if (l.fresco > 0.5) p.push('domingo, recién hecho');
  if (!p.length) return '';
  return `${p.join(' · ')}. Dura ${l.R.nevera} días en la nevera${l.R.congela ? '; congelado, 2–3 meses' : ''}.`;
}

// ── Platos ──────────────────────────────────────────────────────────────
function tarjetaPlato(app, wid, x) {
  const { plato, usados, alLado } = x.elegido;
  const clave = `${x.dia}.${x.comida}`;
  const ing = (ids) => x.items.filter((i) => ids.includes(i.item))
    .map((i) => (i.item === 'huevos' ? cantidadItem(i, i.g) : `${i.nombre.replace(/ \(.*\)$/, '')} ${cantidadItem(i, i.g)}`)).join(' · ');
  const selector = x.opciones.length > 1 ? h('label', { class: 'prep-elegir no-imprimir' }, 'Otra opción: ',
    h('select', { 'data-fk': `plato-${clave}`, onchange: (e) => app.elegirPlato(wid, clave, e.target.value === x.sugerido ? null : e.target.value) },
      x.opciones.map((o) => h('option', { value: o.plato.id, selected: o === x.elegido },
        `${o.plato.nombre}${o.plato.id === x.sugerido ? ' (sugerido)' : ''}`)))) : null;
  return h('details', { class: 'prep-plato' },
    h('summary', {}, h('span', { class: 'prep-comida', text: `${COMIDA_NOMBRE[x.comida]}: ` }), h('strong', { text: plato.nombre }),
      x.propio ? h('span', { class: 'prep-dias', text: ' · elegido por ti' }) : null),
    selector,
    h('p', { class: 'prep-cant', text: `Para el hogar: ${ing(usados) || '—'}` }),
    alLado.length ? h('p', { class: 'prep-guarda', text: `Al lado: ${ing(alLado)}` }) : null,
    plato.domingo ? [
      h('p', { class: 'prep-subtitulo', text: x.comida === 'desayuno' ? 'El domingo (va en el plan del domingo):' : 'Si lo eliges, adelántalo el domingo:' }),
      h('ol', { class: 'prep-receta-pasos' }, plato.domingo.map((t) => h('li', { text: t }))),
      plato.servir ? h('p', { class: 'prep-como', text: `Al servir: ${plato.servir}` }) : null,
    ] : h('ol', { class: 'prep-receta-pasos' }, plato.pasos.map((t) => h('li', { text: t }))),
    plato.digestion ? h('p', { class: 'prep-digestion', text: plato.digestion }) : null);
}

function vistaPlatos(app, p, wid) {
  const porDia = new Map();
  for (const x of p.platos) porDia.set(x.dia, [...(porDia.get(x.dia) ?? []), x]);
  return [
    h('p', { class: 'ayuda', text: 'Platos reales armados con los ingredientes de cada comida. Son flexibles: abre una comida y elige otra opción si te provoca; los desayunos que se adelantan pasan al plan del domingo. Lo que el plato no usa se sirve al lado.' }),
    [...porDia.entries()].map(([d, xs]) => seccion(DIA_NOMBRE[d], null, xs.map((x) => tarjetaPlato(app, wid, x)))),
  ];
}

// ── Domingo ─────────────────────────────────────────────────────────────
function vistaDomingo(app, p, wid, hechos) {
  const extras = new Map();
  for (const l of p.lotes) {
    for (const e of l.extras) {
      const k = `${e.texto}|${e.unidad}`;
      extras.set(k, { ...e, cantidad: (extras.get(k)?.cantidad ?? 0) + e.cantidad });
    }
  }
  const anticipos = [...new Set(p.platos.map((x) => x.elegido.plato.anticipo).filter(Boolean))];
  return [
    anticipos.length ? seccion('Con anticipación', null, h('ul', { class: 'prep-pasos' },
      anticipos.map((t, i) => casilla(app, wid, hechos, `anticipo:${i}`, t)))) : null,
    p.remojos.length ? seccion('Sábado en la noche: remojo', null,
      h('ul', { class: 'prep-pasos' }, p.remojos.map((l) => casilla(app, wid, hechos, `remojo:${l.clave}`,
        [h('strong', { text: `${l.nombre}: ${cantidadesLote(l)}` }), h('br'), l.R.remojo])))) : null,
    seccion(`Domingo: unas ${duracion(p.plan.total)}${p.plan.total - p.plan.activo > 10 ? `, ~${duracion(p.plan.activo)} de trabajo tuyo` : ''}`,
      'Orden sugerido para tus equipos: mientras una olla trabaja sola, avanza con lo siguiente. La hora cuenta desde que empiezas. Los pasos de cada receta están en «Recetas».',
      h('ol', { class: 'prep-pasos prep-plan' }, p.plan.tareas.map((t) => casilla(app, wid, hechos, `tarea:${t.id}`, [
        h('span', { class: 'prep-hora', text: `${hora(t.inicio)}–${hora(t.fin)}` }),
        h('strong', { text: t.nombre }),
        h('span', { class: 'prep-equipo', text: ` · ${EQUIPOS[t.equipo]}${t.total > t.activo ? ` · ${t.activo} min tuyos` : ''}` }),
      ])))),
    extras.size ? seccion('Despensa para las recetas', 'Condimentos y verduras de sofrito que piden las recetas; no están en la lista de compras. Cantidades aproximadas.',
      h('p', { class: 'prep-como', text: [...extras.values()].map((e) => `${e.texto}: ${fraccion(e.cantidad)} ${e.unidad}`).join(' · ') })) : null,
  ];
}

// ── Recetas ─────────────────────────────────────────────────────────────
function tarjeta(titulo, lote, cuerpo = []) {
  const R = lote.R;
  const guarda = guardaLote(lote);
  return h('article', { class: 'prep-receta' },
    h('div', { class: 'prep-cab' },
      h('h3', { class: 'prep-nombre', text: titulo }),
      h('span', { class: 'prep-dias', text: `${textoDias(lote.dias)} · ${EQUIPOS[R.equipo]} · ${R.total} min` })),
    cuerpo,
    R.remojo ? h('p', { class: 'prep-como', text: `Remojo: ${R.remojo}` }) : null,
    h('ol', { class: 'prep-receta-pasos' }, R.pasos.map((t) => h('li', { text: t }))),
    lote.extras.length ? h('p', { class: 'prep-guarda', text: `Además: ${lote.extras.map((e) => `${e.texto} (${fraccion(e.cantidad)} ${e.unidad})`).join(', ')}.` }) : null,
    guarda ? h('p', { class: 'prep-guarda', text: guarda }) : null,
    R.digestion ? h('p', { class: 'prep-digestion', text: R.digestion }) : null);
}

// Las recetas de una tanda por día (tortilla) van en una sola tarjeta, con lo de cada día.
function tarjetaPorDias(grupo) {
  const l = grupo[0];
  const todos = { ...l, dias: grupo.flatMap((x) => x.dias), extras: [],
    nevera: sumaDe(grupo, 'nevera'), congelador: sumaDe(grupo, 'congelador'), fresco: sumaDe(grupo, 'fresco') };
  return tarjeta(l.R.nombre, todos, h('ul', { class: 'prep-sublista' },
    grupo.map((x) => h('li', {}, h('strong', { text: `${DIA_NOMBRE[x.dias[0]]}: ` }), cantidadesLote(x)))));
}

function mezclasPorPersona(mezclas) {
  return h('ul', { class: 'prep-sublista' }, mezclas.map((m) => h('li', {},
    h('strong', { text: `${m.persona} (${textoDias(m.dias)}): ` }),
    `${m.partes.map((x) => `${x.nombre} ${peso(x.total)}`).join(' · ')}. Cada noche ~${peso(m.porNoche)}${m.varia ? ' (varía según el día)' : ''}.`)));
}

function vistaRecetas(p) {
  const grupos = { domingo: [], dia: [] };
  const vistos = new Set();
  for (const l of p.lotes) {
    let t;
    if (l.R.tandas === 'dia') {
      if (vistos.has(l.R.nombre)) continue;
      vistos.add(l.R.nombre);
      t = tarjetaPorDias(p.lotes.filter((x) => x.receta === l.receta && x.R.nombre === l.R.nombre));
    } else {
      t = tarjeta(l.nombre, l, [h('p', { class: 'prep-cant', text: cantidadesLote(l) }),
        l.receta === 'mezcla_cena' ? mezclasPorPersona(p.mezclas) : null]);
    }
    grupos[l.R.cuando].push(t);
  }
  return [
    seccion('Recetas del domingo', 'Todo cocido y blando, pensado para que caiga liviano. Cantidades de compra (seco o crudo) para todo el hogar.', grupos.domingo),
    grupos.dia.length ? seccion('El mismo día', null, grupos.dia) : null,
    p.sinPrep.length ? seccion('Sin preparación', null, h('p', { class: 'prep-como', text: p.sinPrep.map((x) => x.nombre).join(' · ') })) : null,
  ];
}

// ── Recipientes ─────────────────────────────────────────────────────────
function lineaPersona(x) {
  return h('li', {},
    h('span', { class: 'prep-nombre', text: `${x.persona}: ` }),
    x.partes.map((pt) => `${pt.nombre} ${redondo(pt.g)} (${Math.round(pt.pct * 100)} %)`).join(' · '),
    x.alServir.length ? h('span', { class: 'prep-dias', text: ` · al servir: ${x.alServir.map((s) => `${s.nombre.toLowerCase()} ${cantidadPorcion(s.q)}`).join(', ')}` }) : null);
}

function vistaRecipientes(app, p, wid, hechos) {
  const porDia = new Map();
  for (const r of p.recipientes) porDia.set(r.dia, [...(porDia.get(r.dia) ?? []), r]);
  return [
    h('p', { class: 'ayuda', text: `${p.nRecipientes} recipientes, uno por persona y comida. Pesos cocidos aproximados: lo que rinde una receta varía, así que guíate también por el porcentaje del lote que lleva cada uno. Lo demás se sirve al momento. El domingo se come recién hecho.` }),
    [...porDia.entries()].map(([d, rs]) => seccion(`${DIA_NOMBRE[d]} · ${rs[0].destino}`, null,
      h('ul', { class: 'prep-pasos' }, rs.map((r) => casilla(app, wid, hechos, `rec:${d}:${r.comida}`, [
        h('strong', { text: COMIDA_NOMBRE[r.comida] }),
        h('ul', { class: 'prep-sublista' }, r.personas.map(lineaPersona)),
      ]))))),
  ];
}

// ── Semana ──────────────────────────────────────────────────────────────
function vistaSemana(app, p, wid, hechos) {
  return p.agenda.map((a) => seccion(DIA_NOMBRE[a.dia], null,
    h('ul', { class: 'prep-pasos' },
      a.mismoDia.map((t, i) => casilla(app, wid, hechos, `ag:${a.dia}:${i}`, t)),
      a.noche ? casilla(app, wid, hechos, `ag:${a.dia}:noche`, [h('strong', { text: 'La noche anterior: ' }), a.noche], 'prep-noche') : null)));
}

const VISTAS = { platos: vistaPlatos, domingo: vistaDomingo, recetas: (app, p) => vistaRecetas(p), recipientes: vistaRecipientes, semana: vistaSemana };

export function renderPreparar(app, root) {
  const sem = app.semanaElegida();
  const hogar = app.hogar();
  const elecciones = app.platosPrep(sem.weekId);
  const clave = JSON.stringify(elecciones);
  if (!cache || cache.dias !== sem.dias || cache.hogar !== hogar || cache.clave !== clave) {
    cache = { dias: sem.dias, hogar, clave, plan: planPreparacion(sem.dias, hogar, elecciones) };
  }
  const hechos = app.hechosPrep(sem.weekId);

  root.append(...cabeceraSemana(app, sem, { titulo: 'Preparar la semana' }));
  root.append(h('p', { class: 'ayuda', text: 'Un día de cocina el domingo, con recetas cocidas que facilitan la digestión. Lo de lunes a miércoles va a la nevera y lo de jueves a sábado al congelador; la noche anterior pasa a la nevera.' }));
  root.append(h('div', { class: 'prep-barra no-imprimir' },
    h('div', { class: 'selector-semana', role: 'group', 'aria-label': 'Parte de la preparación' },
      PARTES.map(([id, nombre]) => h('button', {
        type: 'button', class: 'segmento', 'aria-pressed': String(parte === id), 'data-fk': `prep-parte-${id}`,
        onclick: () => { parte = id; app.render(); },
      }, nombre))),
    btn('Imprimir', { icon: 'print', onClick: () => { root.querySelectorAll('details').forEach((d) => { d.open = true; }); window.print(); }, attrs: { 'data-fk': 'imprimir-prep' } })));
  root.append(...[VISTAS[parte](app, cache.plan, sem.weekId, hechos)].flat(Infinity).filter(Boolean));
}

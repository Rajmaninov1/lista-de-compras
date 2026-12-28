// Vista Preparar (§15): día de cocina del domingo para la semana elegida, en cuatro partes:
// Platos (por comida, con opciones), Domingo (remojo y plan con horario), Recetas, Recipientes (por
// persona y día) y Semana (agenda). Las casillas y los platos elegidos se guardan por semana; la parte
// abierta y las tarjetas desplegadas se recuerdan al volver a dibujar.

import { h, btn } from './dom.js';
import { textoUso } from '../core/shopping.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { planPreparacion, textoDias, NEVERA, CONGELADOR } from '../core/preparacion.js';
import { EQUIPOS } from '../data/recetas.js';
import { cabeceraSemana } from './semana-selector.js';
import { despensaSazones } from '../core/platos.js';

let cache = null;
const abiertos = new Set();       // tarjetas de plato desplegadas ('2026-12-28.lun.desayuno')
const hoyAbierto = new Set();     // semanas en las que ya se desplegaron las comidas de hoy
let idsVista = [];                // casillas de la parte dibujada (para el progreso)
const PARTES = [['platos', 'Platos'], ['domingo', 'Domingo'], ['recetas', 'Recetas'], ['recipientes', 'Porciones'], ['semana', 'Semana']];
const COMIDA_NOMBRE = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' };

const peso = (g, liquido = false) => textoUso(g, liquido);
const redondo = (g) => `${Math.max(5, Math.round(g / 5) * 5)} g`;
const hora = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const duracion = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${Math.round(min % 60)} min` : ''}` : `${Math.round(min)} min`);
const fraccion = (n) => String(n).replace('.', ',');
const TAM = { pequeno: 'pequeño', mediano: 'mediano', grande: 'grande' };
const cantidadPorcion = (q) => (q.u ? `${fraccion(q.u)}${q.tam ? ` ${TAM[q.tam] ?? q.tam}` : ''}` : `${Math.round(q.g)} g`);

function casilla(app, wid, hechos, id, contenido, cls = '') {
  const hecho = !!hechos[id];
  idsVista.push(id);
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
  const kAbierto = `${wid}.${clave}`;
  const ing = (ids) => x.items.filter((i) => ids.includes(i.item))
    .map((i) => (i.item === 'huevos' ? cantidadItem(i, i.g) : `${i.nombre.replace(/ \(.*\)$/, '')} ${cantidadItem(i, i.g)}`)).join(' · ');
  const selector = x.opciones.length > 1 ? h('label', { class: 'prep-elegir no-imprimir' }, 'Otra opción: ',
    h('select', { 'data-fk': `plato-${clave}`, onchange: (e) => app.elegirPlato(wid, clave, e.target.value === x.sugerido ? null : e.target.value) },
      x.opciones.map((o) => h('option', { value: o.plato.id, selected: o === x.elegido },
        `${o.plato.nombre}${o.plato.id === x.sugerido ? ' (sugerido)' : ''}`)))) : null;
  return h('details', {
    class: 'prep-plato', open: abiertos.has(kAbierto),
    ontoggle: (e) => { if (e.target.open) abiertos.add(kAbierto); else abiertos.delete(kAbierto); },
  },
    h('summary', {}, h('span', { class: 'prep-comida', text: `${COMIDA_NOMBRE[x.comida]}: ` }), h('strong', { text: plato.nombre }),
      h('span', { class: 'prep-dias', text: x.propio ? ' · elegido por ti' : x.opciones.length > 1 ? ` · ${x.opciones.length} opciones` : '' })),
    selector,
    h('p', { class: 'prep-cant', text: `Para el hogar: ${ing(usados) || '—'}` }),
    alLado.length ? h('p', { class: 'prep-guarda', text: `Al lado: ${ing(alLado)}` }) : null,
    plato.domingo ? [
      h('p', { class: 'prep-subtitulo', text: x.comida === 'desayuno' ? 'El domingo (va en el plan del domingo):' : 'Si lo eliges, adelántalo el domingo:' }),
      h('ol', { class: 'prep-receta-pasos' }, plato.domingo.map((t) => h('li', { text: t }))),
      plato.servir ? h('p', { class: 'prep-como', text: `Al servir: ${plato.servir}` }) : null,
    ] : h('ol', { class: 'prep-receta-pasos' }, plato.pasos.map((t) => h('li', { text: t }))),
    plato.digestion ? h('p', { class: 'prep-digestion', text: plato.digestion }) : null,
    x.sazon ? h('p', { class: 'prep-sazon', text: `Sazón de hoy · ${x.sazon.nombre}: ${x.sazon.como}` }) : null);
}

function vistaPlatos(app, p, wid, hechos, hoy) {
  const despensa = despensaSazones(p.platos);
  const porDia = new Map();
  for (const x of p.platos) porDia.set(x.dia, [...(porDia.get(x.dia) ?? []), x]);
  // La primera vez que se ve la semana, las comidas de hoy aparecen desplegadas
  if (hoy && !hoyAbierto.has(wid)) {
    hoyAbierto.add(wid);
    for (const x of porDia.get(hoy) ?? []) abiertos.add(`${wid}.${hoy}.${x.comida}`);
  }
  return [
    h('p', { class: 'ayuda', text: 'Toca una comida para ver la receta o elegir otro plato con los mismos ingredientes. Cada comida trae un sazón distinto por día para que la misma base no sepa igual.' }),
    despensa.length ? h('details', { class: 'prep-despensa' }, h('summary', { text: 'Para los sazones de la semana' }),
      h('p', { text: `Ten a mano: ${despensa.join(', ')}.` })) : null,
    [...porDia.entries()].map(([d, xs]) => h('section', { class: `prep-seccion${d === hoy ? ' prep-hoy' : ''}` },
      h('h2', { text: d === hoy ? `Hoy · ${DIA_NOMBRE[d]}` : DIA_NOMBRE[d] }), xs.map((x) => tarjetaPlato(app, wid, x)))),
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

// El desayuno de varios días con el mismo plato: una tarjeta con lo de cada día.
function tarjetaPorDias(l) {
  return tarjeta(l.nombre, l, h('ul', { class: 'prep-sublista' },
    l.dias.map((d) => h('li', {}, h('strong', { text: `${DIA_NOMBRE[d]}: ` }), cantidadesLote({ items: l.porDiaItems[d] })))));
}

function mezclasPorPersona(mezclas) {
  return h('ul', { class: 'prep-sublista' }, mezclas.map((m) => h('li', {},
    h('strong', { text: `${m.persona} (${textoDias(m.dias)}): ` }),
    `${m.partes.map((x) => `${x.nombre} ${peso(x.total)}`).join(' · ')}. Cada noche ~${peso(m.porNoche)}${m.varia ? ' (varía según el día)' : ''}.`)));
}

function vistaRecetas(p) {
  const grupos = { domingo: [], dia: [] };
  for (const l of p.lotes) {
    let t;
    if (l.receta === 'tortilla' && l.dias.length > 1) {
      t = tarjetaPorDias(l);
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
function vistaSemana(app, p, wid, hechos, hoy) {
  return p.agenda.map((a) => seccion(a.dia === hoy ? `Hoy · ${DIA_NOMBRE[a.dia]}` : DIA_NOMBRE[a.dia], null,
    h('ul', { class: 'prep-pasos' },
      a.mismoDia.map((t, i) => casilla(app, wid, hechos, `ag:${a.dia}:${i}`, t)),
      a.noche ? casilla(app, wid, hechos, `ag:${a.dia}:noche`, [h('strong', { text: 'La noche anterior: ' }), a.noche], 'prep-noche') : null)));
}

const VISTAS = { platos: vistaPlatos, domingo: vistaDomingo, recetas: (app, p) => vistaRecetas(p), recipientes: vistaRecipientes, semana: vistaSemana };

function progreso(app, wid, hechos) {
  if (!idsVista.length) return null;
  const n = idsVista.filter((id) => hechos[id]).length;
  const ids = [...idsVista];
  return h('div', { class: 'prep-progreso' },
    h('progress', { max: ids.length, value: n, 'aria-label': 'Pasos hechos' }),
    h('span', { text: `${n} de ${ids.length} hechos` }),
    n ? btn('Desmarcar', { cls: 'btn-enlace no-imprimir', onClick: () => app.desmarcarPrep(wid, ids), attrs: { 'data-fk': 'prep-desmarcar' } }) : null);
}

const AYUDA = 'Un día de cocina el domingo, con recetas cocidas que facilitan la digestión. Lo de lunes a miércoles va a la nevera y lo de jueves a sábado al congelador; la noche anterior pasa a la nevera. «Platos» propone qué cocinar con los ingredientes de cada comida; «Domingo» ordena la sesión de cocina; «Recetas» trae los pasos; «Porciones» dice cuánto va en cada recipiente, y «Semana», qué hacer cada día.';

export function renderPreparar(app, root) {
  const sem = app.semanaElegida();
  const hogar = app.hogar();
  const elecciones = app.platosPrep(sem.weekId);
  const clave = JSON.stringify(elecciones);
  if (!cache || cache.dias !== sem.dias || cache.hogar !== hogar || cache.clave !== clave) {
    cache = { dias: sem.dias, hogar, clave, plan: planPreparacion(sem.dias, hogar, elecciones) };
  }
  const hechos = app.hechosPrep(sem.weekId);
  const hoy = sem.proxima ? null : app.dia;
  const parte = VISTAS[app.uiGet('partePrep')] ? app.uiGet('partePrep') : 'platos';

  root.append(...cabeceraSemana(app, sem, { titulo: 'Preparar la semana' }));
  root.append(h('details', { class: 'ayuda prep-ayuda' }, h('summary', {}, '¿Cómo funciona?'), h('p', { text: AYUDA })));
  root.append(h('div', { class: 'prep-barra no-imprimir' },
    h('div', { class: 'selector-semana prep-partes', role: 'group', 'aria-label': 'Parte de la preparación' },
      PARTES.map(([id, nombre]) => h('button', {
        type: 'button', class: 'segmento', 'aria-pressed': String(parte === id), 'data-fk': `prep-parte-${id}`,
        onclick: () => app.uiSet('partePrep', id),
      }, nombre)))));
  idsVista = [];
  const contenido = [VISTAS[parte](app, cache.plan, sem.weekId, hechos, hoy)].flat(Infinity).filter(Boolean);
  root.append(...[progreso(app, sem.weekId, hechos), ...contenido].filter(Boolean));
  root.append(h('div', { class: 'lista-botones no-imprimir' },
    btn('Imprimir esta parte', { icon: 'print', onClick: () => { root.querySelectorAll('details.prep-plato').forEach((d) => { d.open = true; }); window.print(); }, attrs: { 'data-fk': 'imprimir-prep' } })));
}

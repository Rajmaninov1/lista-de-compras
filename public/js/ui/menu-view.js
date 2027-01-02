// Vista Menú (§10): cabecera semanal, tira de días, tarjeta del día, panel «Mejora tu semana».

import { h, icon, sr, btn, restaurarFoco } from './dom.js';
import {
  DIAS, DIA_NOMBRE, DIA_CORTO, COMIDAS, COMIDA_NOMBRE, ranurasDe, seleccionDe, nombreOpcion, etiquetaRanura,
  aplicarCambio, nombreAlmuerzo, buscarOpcion, nombreComida } from '../core/menu.js';
import { diaValido, faltaOmega3, almuerzosCompatibles, solucionesDia, toca } from '../core/compat.js';
import { valorNotaDia, notaSemana, notaDia, mostrar } from '../core/score.js';
import { candidatosDia, seleccionarPanel, optimizarDia } from '../core/recommend.js';
import { porcionesComida } from '../core/portions.js';
import { cantidadMostrada, cantidadTotal, usaMedidasCasa } from '../core/portions-text.js';
import { verDetalles } from './detalle.js';
import { enCasa } from '../core/household.js';
import { cambiosComida } from '../core/persona-dia.js';
import { partesComida, fijosSemana, rangoSemana, textoFijos, esPolvo, modoPolvo } from '../core/menu-lectura.js';
import { abrirCompartirMenu } from './menu-share-view.js';
import { escalasEnvase } from '../core/envases.js';
import { vispera, textoVispera } from '../core/preparacion.js';
import { nutrientesComida, nutrientesDia } from '../core/nutrition.js';
import { FOOD, SUPLEMENTOS } from '../data/foods.js';
import { PREPARACION } from '../data/preparacion.js';
import { etiquetaSemana, diaActual } from '../core/week.js';
import * as S from '../core/state.js';
import { insignia, abrirDetalle } from './score-view.js';
import { abrirHoja, cerrarHoja, hojaAbierta } from './sheet.js';
import { abrirEditor } from './meal-editor.js';
import { mostrarAviso } from './toast.js';
// Solo en un clic (hay un ciclo menú → ajustes → impresión → menú): no se usa al cargar.
import { abrirGuardadas } from './settings-view.js';
import { abrirImprimirMenu } from './menu-print.js';

// ── Textos comunes ──────────────────────────────────────────────────────
export function textoNota(n) {
  const m = mostrar(n);
  return `${m.letra} · ${m.numero}`;
}

export function etiquetaCambio(app, dia, cambio, dayAntes) {
  const day = dayAntes || app.dias()[dia];
  const destino = nombreOpcion(cambio.comida, aplicarCambio(day, cambio), cambio.ranura, cambio.opcion);
  if (cambio.ranura === 'plato') return `${DIA_NOMBRE[dia]} · Almuerzo: ${nombreAlmuerzo(aplicarCambio(day, cambio))}`;
  if (cambio.ranura === 'tipo') return `${DIA_NOMBRE[dia]} · Cena: ${destino}`;
  const origen = nombreOpcion(cambio.comida, day, cambio.ranura, seleccionDe(cambio.comida, day)[cambio.ranura]);
  return `${DIA_NOMBRE[dia]} · ${COMIDA_NOMBRE[cambio.comida]} · ${etiquetaRanura(cambio.comida, day, cambio.ranura)}: ${origen} → ${destino}`;
}

export function textoSolucion(app, dia, c, day) {
  const d = day || app.dias()[dia];
  if (c.ranura === 'plato') return `Cambiar el almuerzo a: ${nombreAlmuerzo(aplicarCambio(d, c))}`;
  const destino = nombreOpcion(c.comida, d, c.ranura, c.opcion);
  if (c.ranura === 'tipo') return `Cambiar la cena a: ${destino.toLowerCase()}`;
  return `Cambiar ${etiquetaRanura(c.comida, d, c.ranura).toLowerCase()} (${COMIDA_NOMBRE[c.comida].toLowerCase()}) a: ${destino}`;
}

// Aviso tras un cambio del menú: «Nota del día: B · 82 → B · 85»; si no cambia, «Nota del día: A · 100, sin cambios».
function cambioNota(a, b) {
  return textoNota(a) === textoNota(b) ? `Nota del día: ${textoNota(b)}, sin cambios` : `Nota del día: ${textoNota(a)} → ${textoNota(b)}`;
}

export function avisoNota(app, dia) {
  return (prev, next) => {
    const a = valorNotaDia(prev.semana.dias[dia], dia, prev.config.personas);
    const b = valorNotaDia(next.semana.dias[dia], dia, next.config.personas);
    const pend = !diaValido(next.semana.dias[dia], dia, next.config.personas);
    // Lo que se acaba de perder: el aviso fijo queda en la vista del menú.
    const sinPez = faltaOmega3(next.semana.dias, next.config.personas) && !faltaOmega3(prev.semana.dias, prev.config.personas);
    return `${cambioNota(a, b)}${pend ? '. Revisa este día' : ''}${sinPez ? '. A la semana le falta pescado graso' : ''}`;
  };
}

// ── Panel «Mejora tu semana» (cálculo diferido y troceado, §7B.4) ───────
const panel = { gen: 0, resultado: null, avisoLimites: false, calculando: true, timer: null, abierto: false };

export function invalidarPanel() {
  panel.gen += 1;
  panel.calculando = true;
  clearTimeout(panel.timer);
  panel.timer = null;
}

function calcularPanel(app) {
  if (panel.timer || !panel.calculando) return;
  const gen = panel.gen;
  const porDia = {};
  let i = 0;
  const paso = () => {
    if (gen !== panel.gen) return; // cancelado
    const t0 = performance.now();
    while (i < DIAS.length && performance.now() - t0 < 16) {
      const d = DIAS[i];
      porDia[d] = candidatosDia(app.dias()[d], d, app.hogar(), app.state.semana.fijadas[d] || [], app.state.semana.descartadas);
      i += 1;
    }
    if (i < DIAS.length) { panel.timer = setTimeout(paso, 0); return; }
    panel.timer = null;
    panel.calculando = false;
    const sel = seleccionarPanel(app.dias(), porDia);
    panel.resultado = sel.tarjetas;
    panel.avisoLimites = sel.avisoLimites;
    if (app.vista === 'menu' && !hojaAbierta()) app.render();
  };
  panel.timer = setTimeout(paso, 300);
}

function renderPanel(app) {
  calcularPanel(app);
  const tarjetas = panel.resultado || [];
  const n = tarjetas.length;
  let rotulo;
  if (panel.calculando) rotulo = 'Buscando mejoras…';
  else rotulo = n === 0 ? 'Sin mejoras ahora' : n === 1 ? '1 mejora posible' : `${n} mejoras posibles`;
  // Sin mejoras no ocupa sitio: el panel aparece cuando hay algo que proponer.
  // La primera búsqueda tampoco: si no encuentra nada, el panel no aparece y luego desaparece.
  if (!n && !panel.abierto) return null;
  const cuerpoId = 'panel-mejoras-cuerpo';
  const cab = h('h2', { class: 'panel-cab' }, h('button', {
    type: 'button', class: 'panel-toggle', 'aria-expanded': String(panel.abierto), 'aria-controls': cuerpoId, 'data-fk': 'panel-toggle',
    onclick: () => { panel.abierto = !panel.abierto; app.render(); },
  }, h('span', { text: 'Mejora tu semana' }), h('span', { class: 'panel-rotulo', text: rotulo })));
  const cuerpo = h('div', { id: cuerpoId, class: `panel-cuerpo ${panel.calculando ? 'recalculando' : ''}`, hidden: !panel.abierto });
  if (panel.abierto) {
    if (panel.resultado && !n) {
      cuerpo.append(h('p', { class: 'vacio', text: panel.avisoLimites ? 'Las mejoras posibles repetirían platos de la semana' : 'Tu semana ya está muy bien con lo que tienes fijado' }));
    }
    tarjetas.forEach((x, i) => {
      const etiqueta = etiquetaCambio(app, x.dia, x.cambio);
      cuerpo.append(h('div', { class: 'mejora', 'data-fk': `mejora-${x.clave}`, tabindex: '-1' },
        h('p', { class: 'mejora-texto', text: etiqueta }),
        h('p', { class: 'mejora-nota', text: `${textoNota(x.antes)} → ${textoNota(x.despues)}` }),
        h('div', { class: 'mejora-acciones' },
          h('button', {
            type: 'button', class: 'btn', 'data-fk': `aplicar-${x.clave}`, 'aria-disabled': panel.calculando ? 'true' : undefined,
            onclick: () => aplicarMejora(app, x, i),
          }, 'Aplicar'),
          h('button', { type: 'button', class: 'btn', 'data-fk': `ahorano-${x.clave}`, onclick: () => descartarMejora(app, x, i) }, 'Ahora no'))));
    });
  }
  if (panel.abierto && n && panel.avisoLimites) cuerpo.append(h('p', { class: 'aviso-limites', text: 'Algunas mejoras se omiten para no repetir platos en la semana' }));
  return h('section', { class: 'panel-mejoras' }, cab, cuerpo);
}

function focoTrasMejora(i) {
  requestAnimationFrame(() => {
    const cards = [...document.querySelectorAll('.mejora')];
    const t = cards[i] || cards[cards.length - 1];
    restaurarFoco(null, document, t || document.querySelector('[data-fk="panel-toggle"]'));
  });
}

function aplicarMejora(app, x, i) {
  if (panel.calculando) return;
  const day = app.dias()[x.dia];
  const pines = app.state.semana.fijadas[x.dia] || [];
  const d2 = aplicarCambio(day, x.cambio);
  if (toca(x.cambio, pines) || !diaValido(d2, x.dia, app.hogar())) { mostrarAviso('Esta mejora ya no aplica'); return; }
  app.commit((st) => S.aplicarAutomatico(st, x.dia, x.cambio), etiquetaCambio(app, x.dia, x.cambio), { aviso: avisoNota(app, x.dia) });
  focoTrasMejora(i);
}

function descartarMejora(app, x, i) {
  app.commit((st) => S.descartar(st, x.clave), `Descartar: ${etiquetaCambio(app, x.dia, x.cambio)}`, { aviso: 'Mejora ocultada' });
  focoTrasMejora(i);
}

// ── Tarjeta del día ─────────────────────────────────────────────────────
// Lo que cambia de una comida ese día (nombres cortos, sin lo que se repite toda la semana).
// La principal (proteína o base) en negrita.
function textoComida(app, dia, comida, fijos) {
  const ps = partesComida(comida, app.dias()[dia]).filter((p) => !fijos?.[comida]?.has(p.ranura));
  return ps.flatMap((p, i) => [i ? '\u00a0· ' : null, p.principal ? h('strong', { text: p.nombre }) : p.nombre]).filter(Boolean); // el punto queda al final de la línea, nunca al principio
}

// Una comida por partes: etiqueta y elección (la principal resaltada); lo que se repite toda la semana, aparte.
function filaComida(app, dia, comida, fijos, { ahora = false } = {}) {
  const day = app.dias()[dia];
  const pines = (app.state.semana.fijadas[dia] || []).filter((k) => k.startsWith(`${comida}.`));
  const partes = partesComida(comida, day);
  const varian = partes.filter((p) => !fijos[comida].has(p.ranura));
  const iguales = partes.filter((p) => fijos[comida].has(p.ranura));
  const hogar = app.hogar();
  const cs = cambiosComida(day, dia, hogar, comida, hogar.map((p, i) => p.nombre || `Persona ${i + 1}`));
  // Nadie del hogar come esta comida en casa ese día: no se sirve ni se compra (como en las porciones).
  const todosFuera = hogar.length > 0 && hogar.every((p) => !enCasa(p, dia, comida));
  return h('button', {
    type: 'button', class: `fila-comida${ahora ? ' es-ahora' : ''}`, 'data-fk': `fila-${dia}-${comida}`,
    onclick: (e) => abrirEditor(app, dia, comida, { opener: e.currentTarget }),
  },
  h('span', { class: 'fila-titulo' },
    h('span', { class: 'fila-titulo-texto' }, nombreComida(comida, app.dias()[dia]),
      ahora ? h('span', { class: 'etiqueta-ahora', text: 'Ahora' }) : null,
      pines.length ? [icon('pin', 'pin-mini'), sr(`, ${pines.length === 1 ? '1 ranura fijada' : `${pines.length} ranuras fijadas`}`)] : null),
    h('span', { class: 'fila-editar', 'aria-hidden': 'true' }, icon('edit'), 'Cambiar')),
  h('span', { class: 'fila-partes' }, varian.map((p) => h('span', { class: `fila-parte ${p.principal ? 'principal' : ''}` },
    h('span', { class: 'fila-etiqueta', text: p.etiqueta }), sr(': '), h('span', { class: 'fila-valor', text: p.nombre }), sr('. ')))),
  iguales.length ? h('span', { class: 'fila-iguales', text: textoFijos(comida, day, iguales) }) : null,
  todosFuera ? h('span', { class: 'fila-iguales fila-fuera', 'data-fk': `fuera-${dia}-${comida}`, text: hogar.length > 1 ? 'Todos comen fuera de casa: no se sirve ni se compra.' : 'Come fuera de casa: no se sirve ni se compra.' }) : null,
  cs.map((c) => h('span', { class: 'fila-cambio', text: c.texto })),
  sr(', editar'));
}

function swipe(el, app) {
  let x0 = null; let y0 = null; let id = null; let suprimir = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (e.clientX < 24 || e.clientX > window.innerWidth - 24) return; // gesto «atrás» del sistema
    x0 = e.clientX; y0 = e.clientY; id = e.pointerId;
  });
  el.addEventListener('pointercancel', () => { x0 = null; });
  el.addEventListener('pointerup', (e) => {
    if (x0 === null || e.pointerId !== id) return;
    const dx = e.clientX - x0; const dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      suprimir = true;
      moverDia(app, dx < 0 ? 1 : -1);
    }
  });
  el.addEventListener('click', (e) => { if (suprimir) { e.stopPropagation(); e.preventDefault(); suprimir = false; } }, true);
}

function moverDia(app, delta) {
  const i = DIAS.indexOf(app.dia);
  const j = Math.min(6, Math.max(0, i + delta));
  if (j === i) return;
  app.dia = DIAS[j];
  app.render();
}

// «Comida sana: cumple las reglas de salud.» / «Bien, pero bajo en hierro y fibra.» Con nota A no se
// detalla (el detalle está en la hoja de la nota); de lo que sobra se nombra solo lo que se corrige en la
// cocina (un mineral por encima de su límite en un niño alarma y no dice qué hacer).
const unirY = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const ALTO_COCINA = new Set(['sodio', 'grasa', 'grasa saturada', 'azúcares libres', 'energía']);
function notaEnPalabras(day, dia, hogar, nota) {
  const { letra } = mostrar(nota);
  if (letra === 'A') return 'Comida sana: cumple las reglas de salud.';
  const r = notaDia(day, dia, hogar);
  const alto = r.alto.filter((x) => ALTO_COCINA.has(x));
  const partes = [r.bajo.length ? `bajo en ${unirY(r.bajo.slice(0, 2))}` : null, alto.length ? `alto en ${unirY(alto.slice(0, 2))}` : null].filter(Boolean);
  return `${letra === 'B' ? 'Bien, pero se puede mejorar' : 'Se puede mejorar'}${partes.length ? `: ${partes.join(' y ')}` : ''}. «Optimizar» lo mejora.`;
}

function tarjetaDia(app, dia) {
  const hogar = app.hogar();
  const day = app.dias()[dia];
  const valido = diaValido(day, dia, hogar);
  const nota = valorNotaDia(day, dia, hogar);
  const compatibles = almuerzosCompatibles(day, dia, hogar);
  const { letra, numero } = mostrar(nota);
  const enA = letra === 'A';
  const ahoraHora = dia === diaActual(app.now()) ? comidaDeLaHora(app, dia) : null;
  // «Ahora» solo si alguien come esa comida en casa.
  const ahora = ahoraHora && hogar.some((p) => enCasa(p, dia, ahoraHora)) ? ahoraHora : null;
  const card = h('article', { class: `tarjeta-dia ${valido ? '' : 'pendiente'}`, 'aria-labelledby': 'tarjeta-titulo' });
  card.append(h('div', { class: 'tarjeta-cab' },
    h('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Día anterior', title: 'Día anterior', disabled: dia === 'lun', onclick: () => moverDia(app, -1), 'data-fk': 'dia-ant' }, icon('left')),
    h('h2', { id: 'tarjeta-titulo', class: 'tarjeta-titulo', tabindex: '-1', text: DIA_NOMBRE[dia] }),
    h('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Día siguiente', title: 'Día siguiente', disabled: dia === 'dom', onclick: () => moverDia(app, 1), 'data-fk': 'dia-sig' }, icon('right')),
  ));
  card.append(h('div', { class: 'tarjeta-acciones' },
    // En el teléfono la tarjeta no tiene fila de título (los días ya están arriba): la insignia dice el día.
    insignia(nota, { onClick: (e) => abrirDetalle(app, dia, e.currentTarget), fk: 'insignia-dia', label: `Nota del ${DIA_NOMBRE[dia].toLowerCase()}`,
      etiqueta: [h('span', { class: 'etiqueta-movil', text: DIA_NOMBRE[dia] }), h('span', { class: 'etiqueta-escritorio', text: 'Día' })] }),
    // «Optimizar» a secas: el día ya está en el título de la tarjeta. Solo a la vista cuando hay algo que
    // mejorar (nota B o menos); en A el día ya cumple y queda en «Más acciones del día».
    enA ? null : h('button', { type: 'button', class: 'btn btn-primario', 'data-fk': 'optimizar', onclick: (e) => optimizar(app, dia, e.currentTarget) },
      h('span', { class: 'btn-text' }, 'Optimizar')),
    btn('Porciones', { icon: 'list', cls: `btn-porciones ${enA ? 'btn-primario' : ''}`, onClick: () => abrirPorciones(app, dia), attrs: { 'data-fk': 'porciones-dia', 'aria-label': `Porciones del ${DIA_NOMBRE[dia].toLowerCase()}` } }),
    btn('Más acciones del día', { icon: 'menu', soloIcono: true, cls: 'btn-icono', onClick: (e) => abrirAcciones(app, dia, e.currentTarget, { optimizable: enA && numero < 100 }), attrs: { 'data-fk': 'acciones-dia' } }),
  ));
  // La nota en palabras, solo cuando hay algo que decir: en A la insignia ya dice que el día cumple.
  if (valido && !enA) card.append(h('p', { class: 'nota-palabras', 'data-fk': 'nota-palabras' }, notaEnPalabras(day, dia, hogar, nota)));
  if (!valido) {
    card.append(h('div', { class: 'banda-pendiente', role: 'note' },
      icon('alert'), h('span', { class: 'banda-texto', text: 'Revisa este día' }),
      btn('Ver soluciones', { onClick: (e) => abrirSoluciones(app, dia, e.currentTarget), attrs: { 'data-fk': 'ver-soluciones' } })));
  }
  const fijos = fijosSemana(app.dias());
  for (const c of COMIDAS) {
    if (c !== 'almuerzo') { card.append(filaComida(app, dia, c, fijos, { ahora: c === ahora })); continue; }
    // El enlace a los otros almuerzos va dentro del bloque del almuerzo (no puede ir dentro del botón).
    // Sin otros almuerzos compatibles no se dice nada: «ninguno» sonaba a error, y el editor sigue a mano.
    const t = compatibles === 1 ? 'Ver 1 almuerzo compatible' : `Ver ${compatibles} almuerzos compatibles`;
    card.append(h('div', { class: `bloque-comida${c === ahora ? ' es-ahora' : ''}` }, filaComida(app, dia, c, fijos, { ahora: c === ahora }),
      compatibles === 0 ? null : h('button', {
        type: 'button', class: 'btn-enlace compatibles', 'data-fk': 'compatibles',
        onclick: (e) => abrirEditor(app, dia, 'almuerzo', { opener: e.currentTarget, platoAbierto: true }),
      }, t)));
  }
  // Lo que hay que dejar listo hoy para el menú de mañana.
  const manana = DIAS[DIAS.indexOf(dia) + 1];
  const prep = manana ? textoVispera(vispera(app.dias()[manana], manana, hogar)) : [];
  if (prep.length) {
    card.append(h('section', { class: 'para-manana', 'aria-labelledby': 'para-manana-titulo', 'data-fk': 'para-manana' },
      h('h3', { id: 'para-manana-titulo', class: 'para-manana-titulo', text: `Para mañana (${DIA_NOMBRE[manana].toLowerCase()})` }),
      h('ul', {}, prep.map((t) => h('li', { text: t })))));
  }
  card.append(energiaDia(app, dia));
  swipe(card, app);
  return card;
}

// Energía del día por persona frente a su meta (en escritorio, donde la tabla ya muestra el menú de cada día).
function energiaDia(app, dia) {
  const day = app.dias()[dia];
  const hogar = app.hogar();
  const esc = escalasEnvase(day, dia, hogar);
  const fmt = (n) => Math.round(n).toLocaleString('es-CO');
  return h('section', { class: 'energia-dia', 'aria-labelledby': 'energia-titulo' },
    h('h3', { id: 'energia-titulo', class: 'energia-titulo', text: 'Energía del día' }),
    h('ul', { class: 'energia-lista' }, hogar.map((p, i) => {
      const v = nutrientesDia(day, dia, p, esc);
      const dif = Math.round((v.kcal / p.kcal - 1) * 100);
      return h('li', { class: 'energia-fila' },
        h('span', { class: 'energia-nombre', text: p.nombre || `Persona ${i + 1}` }),
        h('span', { class: 'energia-kcal' }, `${fmt(v.kcal)} kcal`,
          h('span', { class: 'energia-meta', text: ` de ${fmt(p.kcal)} · ${dif > 0 ? '+' : dif < 0 ? '−' : '±'}${Math.abs(dif)}\u00a0%` })));
    })),
    h('button', { type: 'button', class: 'btn-enlace energia-porciones', 'data-fk': 'energia-porciones', onclick: () => abrirPorciones(app, dia) }, 'Ver porciones por persona'));
}

function tiraDias(app) {
  const hoy = diaActual(app.now());
  const comidaAhora = hoy ? comidaDeLaHora(app, hoy) : null;
  const hogar = app.hogar();
  const cabecera = h('div', { class: 'tira-cabecera', 'aria-hidden': 'true' },
    h('span'), COMIDAS.map((c) => h('span', { text: COMIDA_NOMBRE[c] })));
  // Lo que se repite los 7 días va una sola vez, arriba (solo en la vista de semana en filas).
  const fijos = fijosSemana(app.dias());
  const partesFijas = (c) => partesComida(c, app.dias().lun).filter((p) => fijos[c].has(p.ranura));
  const textoFijo = (c) => partesFijas(c).map((p) => p.nombre).join('\u00a0· ');
  // Si son polvos, cómo se toman (como en la tarjeta del teléfono).
  const polvosFijos = (c) => partesFijas(c).filter((p) => esPolvo(c, app.dias().lun, p.ranura)).length;
  const filaFijos = COMIDAS.some((c) => fijos[c].size) ? h('div', { class: 'tira-fijos' },
    h('span', { class: 'tira-fijos-titulo', text: 'Toda la semana' }),
    COMIDAS.map((c) => h('span', { class: 'tira-fijos-texto' }, textoFijo(c) ? [sr(`${COMIDA_NOMBRE[c]}: `), textoFijo(c),
      polvosFijos(c) ? h('span', { class: 'tira-fijos-modo', text: `En polvo, ${modoPolvo(polvosFijos(c))}.` }) : null] : null))) : null;
  return h('div', { class: 'tira-dias', role: 'group', 'aria-label': 'Días de la semana' }, cabecera, filaFijos, DIAS.map((d) => {
    const day = app.dias()[d];
    const pend = !diaValido(day, d, hogar);
    const m = mostrar(valorNotaDia(day, d, hogar));
    const label = `${DIA_CORTO[d]}, ${DIA_NOMBRE[d].toLowerCase()}${d === hoy ? ', hoy' : ''}, nota ${m.letra}${pend ? ', pendiente' : ''}`;
    return h('button', {
      type: 'button', class: `dia-btn ${d === hoy ? 'hoy' : ''} ${pend ? 'pendiente' : ''}`, 'aria-pressed': String(d === app.dia),
      'aria-label': label, 'data-fk': `dia-${d}`, onclick: () => { app.dia = d; app.render(); },
    },
    h('span', { class: 'dia-cab' },
      h('span', { class: 'dia-corto', text: DIA_CORTO[d] }),
      h('span', { class: 'dia-largo', text: DIA_NOMBRE[d] }),
      d === hoy ? h('span', { class: 'dia-hoy', 'aria-hidden': 'true', text: 'Hoy' }) : null,
      // La nota solo se muestra cuando dice algo: si no es A (la de la semana y la del día están arriba).
      m.letra !== 'A' ? h('span', { class: `insignia-mini nota-${m.letra}`, text: m.letra }) : null),
    pend ? h('span', { class: 'dia-alerta' }, icon('alert')) : null,
    h('span', { class: 'dia-resumen' }, COMIDAS.map((c) => h('span', { class: `dia-resumen-linea${d === hoy && c === comidaAhora ? ' es-ahora' : ''}` },
      d === hoy && c === comidaAhora ? sr('Ahora: ') : null, textoComida(app, d, c, fijos)))));
  }));
}

function avisoOmega3(app) {
  if (!faltaOmega3(app.dias(), app.hogar())) return null;
  return h('p', { class: 'aviso-pendientes', role: 'note', 'data-fk': 'aviso-omega3' }, icon('alert'),
    h('span', { text: 'A la semana le falta omega-3: pon sardinas, trucha o salmón en dos almuerzos' }));
}

export function renderMenu(app, root) {
  const sem = notaSemana(app.dias(), app.hogar());
  root.append(h('header', { class: 'menu-cab' },
    h('h1', { class: 'menu-titulo', tabindex: '-1' }, h('span', { class: 'menu-titulo-kicker', text: 'Semana' }), sr(' del '),
      h('span', { class: 'menu-titulo-rango', 'aria-hidden': 'true', text: rangoSemana(app.state.semana.weekId) }),
      sr(etiquetaSemana(app.state.semana.weekId).replace(/^Semana del /, ''))),
    btn('Compartir menú', { icon: 'share', soloIcono: true, cls: 'btn-icono menu-compartir', onClick: (e) => abrirCompartirMenu(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'compartir-menu' } }),
    // Imprimir el menú (para la nevera), como en la lista. Solo en el computador: en el teléfono no cabe junto a
    // la nota de la semana, y sigue en Compartir.
    btn('Imprimir menú', { icon: 'print', soloIcono: true, cls: 'btn-icono menu-compartir menu-imprimir', onClick: (e) => abrirImprimirMenu(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'imprimir-menu' } }),
    insignia(sem.nota, { onClick: (e) => abrirDetalle(app, null, e.currentTarget), fk: 'insignia-semana', label: 'Nota de la semana (los 7 días)', etiqueta: 'Semana', semana: true })));
  const guia = app.state.prefs.guiaVista ? null : guiaPrimerUso(app);
  // La próxima semana, para consultar (se edita desde el lunes): de jueves a domingo, cuando se planea la
  // compra, y no con la guía a la vista. En el computador bajo el título; en el teléfono, tras las comidas.
  const verProx = !guia && ['jue', 'vie', 'sab', 'dom'].includes(diaActual(app.now()));
  const ancho = typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;
  const enlaceProx = verProx ? (() => {
    const prox = app.proxima();
    // Al cerrar la semana, guardarla para repetirla (antes solo desde Ajustes). Si ya se guardó, lo dice.
    const guardada = (app.state.guardadas ?? []).find((g) => g.weekId === app.state.semana.weekId);
    return h('div', { class: 'menu-proxima' },
      h('p', {}, h('button', {
        type: 'button', class: 'btn-enlace', 'data-fk': 'ver-proxima',
        onclick: (e) => abrirProxima(app, prox, e.currentTarget),
      }, `Ver el menú de la próxima semana (${rangoSemana(prox.weekId)})`)),
      h('p', { class: 'menu-guardar' }, guardada
        ? h('button', { type: 'button', class: 'btn-enlace', 'data-fk': 'ver-guardadas', onclick: (e) => abrirGuardadas(app, e.currentTarget) }, `Guardada como «${guardada.nombre}»`)
        : [h('span', { text: '¿Les gustó esta semana? ' }),
          h('button', { type: 'button', class: 'btn-enlace', 'data-fk': 'guardar-desde-menu', onclick: (e) => abrirGuardadas(app, e.currentTarget) }, 'Guardarla')]));
  })() : null;
  if (enlaceProx && ancho) root.append(enlaceProx);
  if (guia) root.append(guia);
  root.append(h('div', { class: 'menu-cuerpo' }, tiraDias(app), h('div', { class: 'menu-detalle' }, tarjetaDia(app, app.dia), avisoOmega3(app), renderPanel(app))));
  if (enlaceProx && !ancho) root.append(enlaceProx);
  // Móvil: la primera vez que se abre hoy, la pantalla baja hasta la comida que toca (el desayuno ya se ve).
  // Con la guía de primer uso a la vista, no: se lee primero.
  if (!guia && !yaFueAhora && app.dia === diaActual(app.now()) && typeof matchMedia === 'function' && matchMedia('(max-width: 1023px)').matches) {
    yaFueAhora = true;
    if (comidaDeLaHora(app, app.dia) !== 'desayuno') requestAnimationFrame(() => root.querySelector('.tarjeta-dia .es-ahora')?.scrollIntoView({ block: 'start' }));
  }
}
let yaFueAhora = false;

// Menú de la próxima semana, solo para leer: cada día con sus tres comidas, como quedará el lunes.
function abrirProxima(app, prox, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(
      h('p', { class: 'ayuda-texto', text: 'Así empezará el lunes, con lo que fijaste. Se puede cambiar desde ese día; la lista de la próxima semana ya lo tiene en cuenta.' }),
      ...DIAS.map((d) => h('section', { class: 'proxima-dia', 'data-fk': `proxima-${d}` },
        h('h3', { class: 'proxima-dia-titulo', text: DIA_NOMBRE[d] }),
        h('ul', { class: 'proxima-comidas' }, COMIDAS.map((c) => h('li', {},
          h('strong', { text: `${COMIDA_NOMBRE[c]}: ` }),
          partesComida(c, prox.dias[d]).map((x) => x.nombre).join(' · ')))))),
      h('div', { class: 'hoja-acciones' }, btn('Ver la lista de la próxima semana', {
        icon: 'list', attrs: { 'data-fk': 'proxima-lista' },
        onClick: () => { app.semanaVista = 'proxima'; window.addEventListener('popstate', () => app.irA('lista'), { once: true }); cerrarHoja(); },
      })));
  }, { titulo: `Próxima semana: ${rangoSemana(prox.weekId)}`, opener });
}

// Guía de primer uso: tres pasos, hasta que se cierra («Entendido»; queda en las preferencias).
function guiaPrimerUso(app) {
  const paso = (n, titulo, texto, extra = null) => h('li', { class: 'guia-paso' },
    h('span', { class: 'guia-num', 'aria-hidden': 'true', text: String(n) }),
    h('span', { class: 'guia-texto' }, h('strong', { text: titulo }), h('span', { text: texto }), extra));
  return h('section', { class: 'guia', 'aria-labelledby': 'guia-titulo', 'data-fk': 'guia' },
    h('h2', { id: 'guia-titulo', class: 'guia-titulo', text: 'Cómo usar la app' }),
    h('ol', { class: 'guia-pasos' },
      paso(1, 'Revisa el menú', 'Cada día cumple las reglas de salud. Toca una comida para cambiar lo que no les guste.'),
      paso(2, 'Al cocinar, abre Porciones', 'Cuánto preparar, cómo hacerlo y cuánto servir a cada persona.'),
      paso(3, 'Lleva la lista al mercado', 'Todo lo de la semana, con lo que cuesta.',
        btn('Ver la lista', { cls: 'btn-enlace', onClick: () => app.irA('lista'), attrs: { 'data-fk': 'guia-lista' } }))),
    btn('Entendido', { cls: 'btn-primario guia-cerrar', onClick: () => app.commitPrefs('guiaVista', true), attrs: { 'data-fk': 'guia-cerrar' } }));
}

// ── Hojas de acciones ───────────────────────────────────────────────────
function abrirAcciones(app, dia, opener, { optimizable = false } = {}) {
  abrirHoja((cuerpo) => {
    cuerpo.append(h('div', { class: 'lista-acciones' },
      optimizable ? btn('Optimizar (ya cumple; sube la nota)', { icon: 'check', onClick: () => optimizar(app, dia, opener), attrs: { 'data-fk': 'optimizar' } }) : null,
      btn('Copiar a otros días', { icon: 'copy', onClick: () => abrirCopiar(app, dia), attrs: { 'data-autofocus': '' } }),
      btn('Restaurar este día', { icon: 'undo', onClick: () => { cerrarHoja(); restaurar(app, dia); } })));
  }, { titulo: `${DIA_NOMBRE[dia]}: acciones`, opener });
}

export function restaurar(app, dia) {
  app.commit((st) => S.restaurarDia(st, dia), `${DIA_NOMBRE[dia]} · Restaurar`, { aviso: `${DIA_NOMBRE[dia]} restaurado` });
}

function aplicarSolucion(app, dia, c) {
  const etiqueta = etiquetaCambio(app, dia, c);
  cerrarHoja();
  app.commit((st) => S.elegir(st, dia, c), etiqueta, { aviso: avisoNota(app, dia) });
}

export function listaSoluciones(app, dia, sols, max, onPick) {
  const pines = app.state.semana.fijadas[dia] || [];
  return h('ul', { class: 'soluciones' }, sols.slice(0, max).map((c, i) => h('li', {},
    h('button', { type: 'button', class: 'btn solucion', 'data-fk': `sol-${i}-${c.comida}-${c.ranura}-${c.opcion}`, onclick: () => onPick(c) },
      h('span', { text: textoSolucion(app, dia, c) }),
      toca(c, pines) ? h('span', { class: 'sol-aviso', text: 'Cambia algo que fijaste' }) : null))));
}

export function abrirSoluciones(app, dia, opener) {
  abrirHoja((cuerpo) => {
    const sols = solucionesDia(app.dias()[dia], dia, app.hogar());
    if (!diaValido(app.dias()[dia], dia, app.hogar())) {
      if (!sols.length) {
        cuerpo.append(h('p', { text: 'No hay un cambio simple que lo resuelva' }),
          btn('Restaurar este día', { onClick: () => { cerrarHoja(); restaurar(app, dia); }, attrs: { 'data-autofocus': '' } }));
      } else cuerpo.append(listaSoluciones(app, dia, sols, 5, (c) => aplicarSolucion(app, dia, c)));
    } else cuerpo.append(h('p', { text: 'Este día ya está bien.' }));
  }, { titulo: `${DIA_NOMBRE[dia]}: soluciones`, opener });
}

function optimizar(app, dia, opener) {
  const day = app.dias()[dia];
  const r = optimizarDia(day, dia, app.hogar(), app.state.semana.fijadas[dia] || [], app.dias());
  if (r.motivo === 'sin_reparacion') {
    abrirHoja((cuerpo) => {
      cuerpo.append(h('p', { text: 'No se pudo ajustar este día sin cambiar lo fijado' }),
        h('div', { class: 'lista-acciones' },
          btn('Ver soluciones', { onClick: () => abrirSoluciones(app, dia), attrs: { 'data-autofocus': '' } }),
          btn('Restaurar este día', { onClick: () => { cerrarHoja(); restaurar(app, dia); } })));
    }, { titulo: `Optimizar ${DIA_NOMBRE[dia].toLowerCase()}`, opener });
    return;
  }
  if (r.motivo === 'sin_mejora') {
    if (hojaAbierta()) cerrarHoja();
    mostrarAviso('Con lo fijado, este día no puede mejorar más');
    return;
  }
  const etiquetas = [];
  let tmp = day;
  for (const c of r.cambios) { etiquetas.push(etiquetaCambio(app, dia, c, tmp)); tmp = aplicarCambio(tmp, c); }
  const notaA = valorNotaDia(day, dia, app.hogar());
  const id = app.commit((st) => S.aplicarOptimizacion(st, dia, r.cambios), `Optimizar ${DIA_NOMBRE[dia].toLowerCase()}`, {});
  const notaB = valorNotaDia(app.dias()[dia], dia, app.hogar());
  let deshecho = false;
  abrirHoja((cuerpo, hoja) => {
    const n = r.cambios.length;
    cuerpo.append(
      h('p', { class: 'opt-resumen', text: deshecho ? 'Cambios deshechos' : `${n === 1 ? 'Se hizo 1 cambio' : `Se hicieron ${n} cambios`}. ${cambioNota(notaA, notaB)}` }),
      h('ul', { class: 'opt-cambios' }, etiquetas.map((t) => h('li', { text: t.replace(`${DIA_NOMBRE[dia]} · `, '') }))),
      h('button', {
        type: 'button', class: 'btn', disabled: deshecho, 'data-autofocus': '',
        onclick: () => { if (deshecho) return; deshecho = true; app.deshacer({ hasta: id, silencioso: true }); },
      }, 'Deshacer'));
    hoja.deshacer = () => { if (!deshecho) { deshecho = true; app.deshacer({ hasta: id, silencioso: true }); } };
  }, { titulo: `Optimizar ${DIA_NOMBRE[dia].toLowerCase()}`, opener });
}

// Comida que se ve en la hoja de porciones; dura mientras la app está abierta.
const vistaPorciones = { comida: null };
const PESTANAS = [...COMIDAS, 'total'];
// La comida que toca a esta hora (si se mira el día de hoy); otro día abre en el desayuno.
function comidaDeLaHora(app, dia) {
  if (dia !== diaActual(app.now())) return 'desayuno';
  const hora = app.now().getHours() + app.now().getMinutes() / 60;
  return hora < 10.5 ? 'desayuno' : hora < 16 ? 'almuerzo' : 'cena';
}

// Hoja de porciones, igual en medidas de cocina y en gramos: arriba cómo ver las cantidades y compartir;
// debajo la comida; luego «Para cocinar» (todo junto, en crudo) y «Para servir» (una tarjeta por persona,
// cocido). En gramos cada tarjeta suma su energía y hay una pestaña «Total» con el día de cada persona.
function abrirPorciones(app, dia) {
  if (vistaPorciones.dia !== dia) { vistaPorciones.dia = dia; vistaPorciones.comida = comidaDeLaHora(app, dia); }
  abrirHoja((cuerpo) => {
    const day = app.dias()[dia];
    const hogar = app.hogar();
    const detalles = verDetalles();
    if (!detalles && vistaPorciones.comida === 'total') vistaPorciones.comida = comidaDeLaHora(app, dia);
    const vista = (v, texto) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(detalles === v), 'data-fk': `porciones-${v ? 'gramos' : 'medidas'}`,
      onclick: () => { if (detalles !== v) app.commitPrefs('detalles', v); },
    }, texto);
    const unidad = h('div', { class: 'segmentado porciones-unidad', role: 'group', 'aria-label': 'Cantidades en' },
      vista(false, ['Medidas', h('span', { class: 'solo-ancho', text: ' de cocina' })]), vista(true, 'Gramos'));
    const compartir = btn('Compartir por WhatsApp', { icon: 'share', soloIcono: true, cls: 'btn-icono porciones-compartir', onClick: () => abrirCompartirMenu(app, { dia }), attrs: { 'data-fk': 'porciones-compartir', title: 'Compartir por WhatsApp' } });

    const contenido = h('div', { class: `porciones-contenido ${detalles ? 'con-gramos' : 'con-medidas'}`, 'aria-live': 'polite' });
    const pestanas = h('div', { class: 'segmentado porciones-comidas', role: 'group', 'aria-label': 'Comida' }, PESTANAS.filter((c) => detalles || c !== 'total').map((c) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(vistaPorciones.comida === c), 'data-fk': `porc-comida-${c}`,
      'data-autofocus': vistaPorciones.comida === c ? '' : undefined,
      onclick: (e) => {
        vistaPorciones.comida = c;
        for (const x of pestanas.children) x.setAttribute('aria-pressed', String(x === e.currentTarget));
        pintar();
      },
    }, c === 'total' ? 'Total' : COMIDA_NOMBRE[c])));
    // Cabecera fija: cómo ver las cantidades, la comida y compartir (en escritorio, en una sola línea).
    const filtros = h('div', { class: 'porciones-filtros' }, unidad, pestanas, compartir);
    cuerpo.append(filtros, contenido);
    // Alto de la cabecera fija: la fila de nombres se fija justo debajo y las tarjetas no quedan tapadas.
    const roFiltros = new ResizeObserver(() => {
      if (!filtros.isConnected) { roFiltros.disconnect(); return; }
      contenido.style.setProperty('--filtros-h', `${filtros.offsetHeight}px`);
    });
    roFiltros.observe(filtros);
    // En medidas de cocina, tocar una cantidad muestra (o esconde) los gramos.
    if (!detalles) contenido.addEventListener('click', (e) => { if (e.target.closest('.porc-cant')) contenido.classList.toggle('mostrar-gramos'); });
    const nombres = hogar.map((p, i) => p.nombre || `Persona ${i + 1}`);

    const pintar = () => {
      const c = vistaPorciones.comida;
      contenido.replaceChildren();
      if (c === 'total') {
        contenido.append(h('section', { class: 'porc-bloque', 'aria-labelledby': 'porc-total' },
          h('h3', { class: 'porc-bloque-titulo', id: 'porc-total', text: 'Energía del día' }),
          h('p', { class: 'porc-bloque-ayuda', text: 'Calorías del menú de cada persona frente a su meta.' }),
          carrusel(hogar.map((p, i) => h('div', { class: 'porc-tarjeta', 'data-chip': nombres[i], 'data-iniciales': inicialDe(p, i) },
            cabTarjeta({ nombre: nombres[i], iniciales: [inicialDe(p, i)] }), listaPersona(day, dia, hogar, i, 'cocido', 'total').lista)))));
        contenido.append(h('p', { class: 'porciones-medidas-nota', text: 'Dato orientativo. Proteína y carbohidratos: 4 kcal/g; grasa: 9 kcal/g. Los % pueden pasar de 100 porque los carbohidratos incluyen la fibra.' }));
        return;
      }
      // Sin nombres, «Personas 1 y 2» no dice quién es quién al servir: se ponen aquí mismo, sin salir.
      if (hogar.length > 1 && hogar.every((p) => !p.nombre)) contenido.append(filaNombres(app, hogar));
      contenido.append(...porcionesTarjetas(day, dia, hogar, c, nombres, detalles));
      const cs = cambiosComida(day, dia, hogar, c, nombres).map((x) => x.texto);
      if (cs.length) {
        contenido.append(h('ul', { class: 'porciones-cambios', 'aria-label': 'Cambios para quien no come algo' },
          cs.map((x) => h('li', {}, h('span', { class: 'cambio-flecha', 'aria-hidden': 'true', text: '↪ ' }), x))));
      }
      contenido.append(h('p', { class: 'porciones-medidas-nota', text: detalles
        ? 'Para cocinar: pesos en crudo (arroz, pasta y legumbres secos; carnes crudas), como en la lista. Para servir: pesos cocidos. Junto a las unidades, su peso sin cáscara. P, C, G = proteína, carbohidratos, grasa.'
        : 'Medidas aproximadas: taza = 240 ml; cda. = cucharada; cdta. = cucharadita; palma = trozo del tamaño de la palma, sin los dedos. Toca una cantidad para ver los gramos.' }));
    };
    pintar();
  }, { titulo: `${DIA_NOMBRE[dia]}: porciones`, clase: 'hoja-ancha' });
}

// «¿Quién es quién? Poner nombres»: abre, en el mismo sitio, un campo por persona. Al guardar, la hoja se
// repinta con los nombres (en las fichas, «Para cocinar» y WhatsApp).
function filaNombres(app, hogar) {
  const fila = h('div', { class: 'porciones-nombres', 'data-fk': 'porciones-nombres' });
  const cerrado = () => fila.replaceChildren(h('span', { text: '¿Quién es quién? ' }),
    h('button', { type: 'button', class: 'btn-enlace', 'data-fk': 'poner-nombres', onclick: abierto }, 'Poner nombres'));
  function abierto() {
    const campos = hogar.map((p, i) => h('input', {
      type: 'text', class: 'campo', maxlength: '40', placeholder: `Persona ${i + 1} · ${p.genero === 'M' ? 'mujer' : 'hombre'}${p.anios != null ? `, ${p.anios} años` : ''}`, 'data-fk': `nombre-porc-${i + 1}`,
      'aria-label': `Nombre de la persona ${i + 1}`, autocomplete: 'off',
    }));
    const guardar = () => {
      const vals = campos.map((x) => x.value.trim().slice(0, 40));
      if (!vals.some(Boolean)) { cerrado(); return; }
      app.commit((st) => hogar.reduce((acc, p, i) => (vals[i] ? S.actualizarPersona(acc, p.id, { nombre: vals[i] }) : acc), st), 'Poner nombres', { aviso: 'Nombres guardados' });
    };
    fila.replaceChildren(h('form', { class: 'porciones-nombres-form', onsubmit: (e) => { e.preventDefault(); guardar(); } },
      h('p', { class: 'porciones-nombres-titulo', text: '¿Cómo se llaman? (basta con uno o dos)' }),
      h('div', { class: 'porciones-nombres-campos' }, campos),
      h('div', { class: 'porciones-nombres-botones' },
        btn('Guardar nombres', { cls: 'btn-primario', attrs: { type: 'submit', 'data-fk': 'guardar-nombres' } }),
        btn('Cancelar', { cls: 'btn-enlace', onClick: cerrado, attrs: { 'data-fk': 'cancelar-nombres' } }))));
    campos[0].focus();
  }
  cerrado();
  return fila;
}

// Orden de «Para cocinar»: lo que comen todos, luego lo que es solo para algunos justo después de lo
// que reemplaza (lo que no comen todos), y lo que va en la preparación (aceite) al final.
function ordenCocinar(foods, porPersona) {
  const comen = porPersona.filter(Boolean).length;
  const n = (f) => porPersona.filter((l) => l?.some((y) => y.food === f)).length;
  const aceite = foods.filter((f) => FOOD[f].alCocinar);
  const resto = foods.filter((f) => !FOOD[f].alCocinar);
  const pocos = resto.filter((f) => n(f) <= comen / 2 && n(f) < comen);
  const out = resto.filter((f) => !pocos.includes(f));
  const ultimoParcial = out.map((f) => n(f) < comen).lastIndexOf(true);
  out.splice(ultimoParcial >= 0 ? ultimoParcial + 1 : out.length, 0, ...pocos);
  return [...out, ...aceite];
}

// «Para cocinar» y «Para servir» de una comida, en medidas de cocina o (con detalles) en gramos, con la
// energía de cada plato.
function porcionesTarjetas(day, dia, hogar, c, nombres, detalles) {
  const esc = escalasEnvase(day, dia, hogar);
  const porPersona = hogar.map((p) => (enCasa(p, dia, c) ? porcionesComida(c, day, dia, p, esc[c] ?? null) : null));
  const comen = porPersona.filter(Boolean).length;
  if (!comen) return [h('p', { class: 'porc-vacio', text: `Nadie come el ${COMIDA_NOMBRE[c].toLowerCase()} en casa este día.` })];
  const foods = [...new Set(porPersona.flatMap((l) => (l ? l.map((y) => y.food) : [])))];
  const fila = (nombre, cant, { gramos = null, sub = null, detalle = null, clase = '', prep = null } = {}) => h('li', { class: `porc-fila ${clase} ${prep ? 'con-prep' : ''}` },
    h('span', { class: 'porc-alimento' }, nombre, detalle ? h('span', { class: 'alimento-detalle', text: ` ${detalle}` }) : null),
    h('span', { class: 'porc-cant' }, cant, sub ? h('span', { class: 'cant-peso', text: sub }) : null, gramos ? h('span', { class: 'cant-gramos', text: gramos }) : null),
    prep ? h('span', { class: 'porc-prep', text: prep }) : null);
  // Todo en una sola fila de tarjetas: primero «Para cocinar» y luego un plato por persona (o grupo).
  const tarjetas = [];
  // Lo que se usa al cocinar (el aceite) va solo aquí: se reparte con la comida, no por plato.
  const alCocinar = foods.filter((f) => FOOD[f].alCocinar);
  // «En crudo» y «cocido» solo cuando algo cambia de peso al cocinarse (arroz, legumbres, carnes, papa):
  // una cena de yogur, avena y fruta no se cocina.
  const cambiaAlCocinar = foods.some((f) => FOOD[f].forma === 'cocido');
  if (comen > 1 || alCocinar.length || cambiaAlCocinar) {
    const rotulo = cambiaAlCocinar ? 'Para cocinar' : 'Para preparar';
    tarjetas.push(h('div', { class: 'porc-tarjeta porc-cocinar', 'data-chip': rotulo },
      cabTarjeta({ tipo: cambiaAlCocinar ? 'Para cocinar · en crudo' : rotulo, nombre: comen > 1 ? `Todo junto, para ${comen}` : 'Lo que se prepara' }),
      h('ul', { class: 'porc-persona' }, ordenCocinar(foods, porPersona).map((f) => {
        const food = FOOD[f];
        const xs = porPersona.flatMap((l) => (l ? l.filter((y) => y.food === f) : []));
        // Lo que no comen todos dice para quién es: «Pechuga (para Sofía)», «Tilapia (todos menos Sofía)».
        const quienes = porPersona.map((l, i) => (l?.some((y) => y.food === f) ? i : -1)).filter((i) => i >= 0);
        const para = comen > 1 && quienes.length < comen && !food.alCocinar
          ? (quienes.length <= comen / 2 ? `para ${unirLista(quienes.map((i) => nombres[i]))}`
            : `todos menos ${unirLista(porPersona.map((l, i) => (l && !quienes.includes(i) ? nombres[i] : null)).filter(Boolean))}`)
          : null;
        // Cómo prepararlo: una línea práctica (tiempos de casa) bajo cada alimento.
        return fila(partesNombre(food).base, cantidadTotal(food, xs, 'crudo'), { prep: PREPARACION[f] ?? null, detalle: para ? `(${para})` : null });
      })),
      alCocinar.length ? h('p', { class: 'porc-tarjeta-pie', text: `${unirLista(alCocinar.map((f) => partesNombre(FOOD[f]).base))}: va en la preparación; cada plato lleva su parte.` }) : null));
  }
  tarjetas.push(...servirAgrupado(hogar.map((p, i) => {
    if (!porPersona[i]) return { nombre: nombres[i], inicial: inicialDe(p, i), clave: 'fuera', fuera: true };
    const items = porPersona[i].filter((x) => !FOOD[x.food].alCocinar).map((x) => {
      const food = FOOD[x.food];
      const m = cantidadMostrada(food, x, 'cocido');
      return { nombre: partesNombre(food).base, texto: m.texto, gramos: m.gramos, sub: m.peso };
    });
    if (detalles) {
      const v = nutrientesComida(c, day, dia, p, esc[c] ?? null);
      items.push({ nombre: 'Energía', texto: `${num(v.kcal)} kcal`, sub: `P ${num(v.prot)} · C ${num(v.carb)} · G ${num(v.grasa)} g`, clase: 'porc-energia' });
    }
    return { nombre: nombres[i], inicial: inicialDe(p, i), items, clave: JSON.stringify(items) };
  }), fila, cambiaAlCocinar));
  const out = [carrusel(tarjetas, 'Para cocinar y platos por persona')];
  const conSup = hogar.map((p, i) => (p.suplementos ? nombres[i] : null)).filter(Boolean);
  if (conSup.length) out.push(h('p', { class: 'porciones-medidas-nota', text: `Creatina: ${detalles ? '' : '1 cdta. ('}${num(SUPLEMENTOS[0].gramosDia)} g${detalles ? '' : ')'} al día para ${conSup.join(', ')}, a cualquier hora.` }));
  return out;
}

// Tarjetas de «Para servir»: quienes comen exactamente lo mismo comparten una («Persona 1 y Persona 2»).
// En el teléfono se deslizan de lado (asoma la siguiente), así la hoja no crece con cada persona.
const unirLista = (xs) => (xs.length < 2 ? xs[0] : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
// «Persona 1 y Persona 2» se acorta a «Personas 1 y 2».
const unirNombres = (xs) => (xs.length > 1 && xs.every((x) => /^Persona \d+$/.test(x))
  ? `Personas ${unirLista(xs.map((x) => x.slice(8)))}` : unirLista(xs));
function servirAgrupado(platos, fila, cocido = true) {
  const grupos = [];
  for (const x of platos) {
    const g = grupos.find((y) => y.clave === x.clave);
    if (g) { g.nombres.push(x.nombre); g.iniciales.push(x.inicial); } else grupos.push({ ...x, nombres: [x.nombre], iniciales: [x.inicial] });
  }
  return grupos.map((g) => h('div', { class: `porc-tarjeta porc-plato ${g.fuera ? 'porc-fuera' : ''}`, 'data-chip': unirNombres(g.nombres), 'data-iniciales': g.iniciales.join(' ') },
    cabTarjeta({ tipo: g.fuera ? null : cocido ? 'Para servir · cocido' : 'Para servir', nombre: unirNombres(g.nombres), iniciales: g.iniciales }),
    g.fuera ? h('p', { class: 'porc-vacio', text: g.nombres.length > 1 ? 'Comen fuera de casa.' : 'Come fuera de casa.' })
      : h('ul', { class: 'porc-persona' }, g.items.map((it) => fila(it.nombre, it.texto, { gramos: it.gramos, sub: it.sub, clase: it.clase ?? '' })))));
}
// Inicial de una persona (o su número si no tiene nombre), como en Ajustes.
const inicialDe = (p, i) => (p.nombre?.trim() ? p.nombre.trim().charAt(0).toUpperCase() : String(i + 1));
const avatares = (iniciales) => h('span', { class: 'porc-avatares', 'aria-hidden': 'true' }, iniciales.map((x) => h('span', { class: 'persona-avatar', text: x })));
// Cabecera de una tarjeta: banda de color con el tipo, el nombre en grande y la inicial de cada persona.
const cabTarjeta = ({ tipo = null, nombre, iniciales = [] }) => h('div', { class: 'porc-tarjeta-cab' },
  iniciales.length ? avatares(iniciales) : null,
  h('div', { class: 'porc-tarjeta-titulos' },
    tipo ? h('p', { class: 'porc-tarjeta-tipo', text: tipo }) : null,
    h('h4', { class: 'porc-tarjeta-nombre', text: nombre })));

// Rejilla en escritorio. En el teléfono, fila que se desliza con una fila de nombres encima: toca un nombre
// para ir a su tarjeta; el de la tarjeta que se ve queda marcado (y a la vista, en familias grandes).
function carrusel(tarjetas, etiqueta = 'Platos por persona') {
  const fila = h('div', { class: 'porc-servir', tabindex: '0', role: 'region', 'aria-label': etiqueta }, tarjetas);
  if (tarjetas.length < 2) return fila;
  const desde = (t) => t.offsetLeft - tarjetas[0].offsetLeft;
  const chips = tarjetas.map((t, k) => h('button', {
    type: 'button', class: 'porc-chip', 'aria-current': k === 0 ? 'true' : 'false', 'data-fk': `porc-ir-${k}`,
    onclick: () => {
      const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      if (!desliza()) {
        // Escritorio: la hoja baja hasta la tarjeta y la resalta un momento.
        marcar(k);
        t.scrollIntoView({ block: 'start', behavior: suave });
        t.classList.remove('porc-resaltada'); void t.offsetWidth; t.classList.add('porc-resaltada');
        return;
      }
      fila.scrollTo({ left: desde(t), behavior: suave });
    },
  }, t.dataset.iniciales ? avatares(t.dataset.iniciales.split(' ')) : null, h('span', { text: t.dataset.chip })));
  const barra = h('div', { class: 'porc-chips', role: 'group', 'aria-label': 'Ir a' }, chips);
  let actual = 0;
  const marcar = (k) => {
    chips[actual].setAttribute('aria-current', 'false');
    chips[k].setAttribute('aria-current', 'true');
    actual = k;
  };
  // ¿Fila deslizable (teléfono) o rejilla (escritorio)? En la rejilla, los nombres solo aparecen si las
  // tarjetas no caben en una fila.
  const desliza = () => getComputedStyle(fila).gridAutoFlow.startsWith('column');
  const caja = h('div', { class: 'porc-carrusel' }, barra, fila);
  const ro = new ResizeObserver(() => {
    if (!fila.isConnected) { ro.disconnect(); return; }
    caja.classList.toggle('envuelve', tarjetas.at(-1).offsetTop > tarjetas[0].offsetTop + 4);
    caja.style.setProperty('--chips-h', `${barra.offsetHeight}px`);
  });
  ro.observe(fila);
  ro.observe(barra);
  fila.addEventListener('scroll', () => {
    let k = 0;
    for (let j = 1; j < tarjetas.length; j++) if (Math.abs(desde(tarjetas[j]) - fila.scrollLeft) < Math.abs(desde(tarjetas[k]) - fila.scrollLeft)) k = j;
    if (fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 2) k = tarjetas.length - 1;
    if (k === actual) return;
    marcar(k);
    barra.scrollTo({ left: chips[k].offsetLeft - chips[0].offsetLeft - 24, behavior: 'smooth' });
  }, { passive: true });
  return caja;
}

const partesNombre = (food) => {
  const [, base, detalle] = food.nombre.match(/^(.*?)(?:\s*(\(.*\)))?$/);
  return { base, detalle };
};

// Vista de una persona: lista de alimentos con su cantidad en letra grande, o su total del día.
function listaPersona(day, dia, hogar, i, modo, c) {
  const p = hogar[i];
  const nombre = p.nombre || `Persona ${i + 1}`;
  const esc = escalasEnvase(day, dia, hogar);
  const fila = (izq, der, { clase = '', detalle = null, sub = null } = {}) => h('li', { class: `porc-fila ${clase}` },
    h('span', { class: 'porc-alimento' }, izq, detalle ? h('span', { class: 'alimento-detalle', text: ` ${detalle}` }) : null),
    h('span', { class: 'porc-cant' }, der, sub ? h('span', { class: 'cant-peso', text: sub }) : null));
  if (c === 'total') {
    const v = nutrientesDia(day, dia, p, esc);
    const dif = Math.round((v.kcal / p.kcal - 1) * 100);
    // Lo que se come fuera cuenta en el total del día como la comida del menú: se dice, para que la suma cuadre.
    const items = COMIDAS.map((cc) => {
      const kc = `${num(nutrientesComida(cc, day, dia, p, esc[cc] ?? null).kcal)} kcal`;
      return enCasa(p, dia, cc) ? fila(COMIDA_NOMBRE[cc], kc) : fila(COMIDA_NOMBRE[cc], 'fuera', { clase: 'porc-fuera', sub: `cuenta ${kc}` });
    });
    items.push(fila('Calorías del día', `${num(v.kcal)} kcal`, { clase: 'porc-total', sub: `meta ${num(p.kcal)} · ${dif > 0 ? '+' : dif < 0 ? '−' : '±'}${Math.abs(dif)} %` }));
    for (const [clave, n, kg] of [['prot', 'Proteína', 4], ['carb', 'Carbohidratos', 4], ['grasa', 'Grasa', 9]]) {
      items.push(fila(n, `${num(v[clave])} g`, { sub: `${num(v.kcal > 0 ? (100 * v[clave] * kg) / v.kcal : 0)} % de las kcal` }));
    }
    if (p.suplementos) for (const s of SUPLEMENTOS) items.push(fila(s.nombre, `${num(s.gramosDia)} g`, { clase: 'porc-sup' }));
    return { lista: h('ul', { class: 'porc-persona', 'aria-label': `${nombre}: total del día` }, items) };
  }
  if (!enCasa(p, dia, c)) {
    return { lista: h('p', { class: 'porc-vacio', text: `${nombre} no come el ${COMIDA_NOMBRE[c].toLowerCase()} en casa este día (Ajustes).` }) };
  }
  const items = porcionesComida(c, day, dia, p, esc[c] ?? null).map((x) => {
    const food = FOOD[x.food];
    const { base, detalle } = partesNombre(food);
    const { texto, peso, gramos } = cantidadMostrada(food, x, modo);
    return fila(`${base}${food.forma === 'cocido' ? '\u00a0*' : ''}`, texto, { detalle, sub: peso ?? gramos });
  });
  const v = nutrientesComida(c, day, dia, p, esc[c] ?? null);
  items.push(fila('Energía', `${num(v.kcal)} kcal`, { clase: 'porc-energia', sub: `P ${num(v.prot)} g · C ${num(v.carb)} g · G ${num(v.grasa)} g` }));
  return { lista: h('ul', { class: 'porc-persona', 'aria-label': `${nombre}: ${COMIDA_NOMBRE[c].toLowerCase()}` }, items) };
}

// Tabla de porciones de un día (alimentos × personas), para la hoja «Porciones» y la versión impresa.
// compacta: sin la energía de cada comida ni los macronutrientes del total (solo las calorías del día).
// comidas: las que se muestran; total: suplementos y total del día; seccion: un rótulo por comida;
// resumen: en el total, las kcal de cada comida antes de las del día.
// paraTodos: una última columna con la suma del hogar (lo que se cocina de una vez).
export function tablaPorciones(day, dia, hogar, modo, { compacta = false, comidas = COMIDAS, total = true, seccion = true, resumen = false, paraTodos = hogar.length > 1 } = {}) {
  const cols = String(hogar.length + 1 + (paraTodos ? 1 : 0));
  const vacia = () => (paraTodos ? h('td', { class: 'cant col-todos' }) : null);
  let hayCocido = false;
  let hayFuera = false;
  const esc = escalasEnvase(day, dia, hogar);
  const tabla = h('table', { class: 'tabla-porciones' });
  tabla.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: comidas.length ? 'Alimento' : '' }), hogar.map((p, i) => h('th', { scope: 'col', class: 'col-persona' },
    h('span', { class: 'persona-nombre', text: p.nombre || `Persona ${i + 1}` }),
    trozos([p.genero, p.kcal.toLocaleString('es-CO')], 'persona-meta'))),
    paraTodos ? h('th', { scope: 'col', class: 'col-persona col-todos' }, h('span', { class: 'persona-nombre', text: 'Para todos' }),
      h('span', { class: 'persona-meta', text: 'en casa' })) : null)));
  const tb = h('tbody');
  for (const c of comidas) {
    if (seccion) tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: cols, text: COMIDA_NOMBRE[c] })));
    const porPersona = hogar.map((p) => porcionesComida(c, day, dia, p, esc[c] ?? null));
    const fuera = hogar.map((p) => !enCasa(p, dia, c));
    if (fuera.some(Boolean)) hayFuera = true;
    const celdaFuera = () => h('td', { class: 'cant cant-fuera', text: 'fuera' });
    const foods = [...new Set(porPersona.flatMap((x) => x.map((y) => y.food)))];
    for (const f of foods) {
      const food = FOOD[f];
      if (food.forma === 'cocido') hayCocido = true;
      const { base, detalle } = partesNombre(food);
      tb.append(h('tr', {}, h('th', { scope: 'row' }, `${base}${food.forma === 'cocido' ? '\u00a0*' : ''}`,
        detalle ? h('span', { class: 'alimento-detalle', text: ` ${detalle}` }) : null),
        food.alCocinar && hogar.length > 1
          // Se reparte al cocinar: sin cantidad por persona; el total va en «Para todos».
          ? h('td', { class: 'cant cant-cocinar', colspan: String(hogar.length), text: 'va en la preparación' })
          : porPersona.map((lst, i) => {
          if (fuera[i]) return celdaFuera();
          const x = lst.find((y) => y.food === f);
          if (!x) return h('td', { class: 'cant', text: '—' });
          const { texto, peso, gramos } = cantidadMostrada(food, x, modo);
          return h('td', { class: 'cant' }, texto, peso ? h('span', { class: 'cant-peso', text: peso }) : null, gramos ? h('span', { class: 'cant-peso', text: gramos }) : null);
        }),
        paraTodos ? h('td', { class: 'cant col-todos', text: cantidadTotal(food, porPersona.flatMap((lst, i) => (fuera[i] ? [] : lst.filter((y) => y.food === f))), modo) ?? '—' }) : null));
    }
    // Energía de la comida (informativa): la misma cuenta que usa el motor para las reglas.
    if (!compacta) tb.append(h('tr', { class: 'fila-energia' }, h('th', { scope: 'row', text: 'Energía' }), hogar.map((p, i) => {
      if (fuera[i]) return celdaFuera();
      const v = nutrientesComida(c, day, dia, p, esc[c] ?? null);
      return h('td', { class: 'cant' }, valor(num(v.kcal), 'kcal'),
        trozos([`P ${num(v.prot)} g`, `C ${num(v.carb)} g`, `G ${num(v.grasa)} g`]));
    }), vacia()));
  }
  // Suplementos (Ajustes → «Uso de creatina»): la dosis del día de quien lo tiene activo; no suma energía.
  const conSup = hogar.some((p) => p.suplementos);
  if (!total) { tabla.append(tb); return { tabla, hayCocido, hayFuera, conSup }; }
  if (resumen) {
    tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: cols, text: 'Energía de cada comida' })));
    for (const c of COMIDAS) {
      tb.append(h('tr', { class: 'fila-resumen' }, h('th', { scope: 'row', text: COMIDA_NOMBRE[c] }), hogar.map((p) => (enCasa(p, dia, c)
        ? h('td', { class: 'cant', text: `${num(nutrientesComida(c, day, dia, p, esc[c] ?? null).kcal)} kcal` })
        : h('td', { class: 'cant cant-fuera', text: 'fuera' }))), vacia()));
    }
  }
  if (conSup) {
    tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: cols, text: 'Suplementos' })));
    for (const s of SUPLEMENTOS) {
      tb.append(h('tr', { class: 'fila-suplemento' }, h('th', { scope: 'row', text: s.nombre }),
        hogar.map((p) => h('td', { class: 'cant', text: p.suplementos ? `${num(s.gramosDia)} g` : '—' })),
        paraTodos ? h('td', { class: 'cant col-todos', text: `${num(s.gramosDia * hogar.filter((p) => p.suplementos).length)} g` }) : null));
    }
  }
  // Total del día: kcal frente a la meta de cada persona y cada macronutriente en g, kcal y % de las kcal.
  const totales = hogar.map((p) => nutrientesDia(day, dia, p, esc));
  tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: cols, text: 'Total del día' })));
  tb.append(h('tr', { class: 'fila-total' }, h('th', { scope: 'row', text: 'Calorías' }), totales.map((v, i) => {
    const dif = Math.round((v.kcal / hogar[i].kcal - 1) * 100);
    return h('td', { class: 'cant' }, valor(num(v.kcal), 'kcal'),
      trozos([`meta ${num(hogar[i].kcal)}`, `${dif > 0 ? '+' : dif < 0 ? '−' : '±'}${Math.abs(dif)} %`]));
  }), vacia()));
  for (const [clave, nombre, kcalG] of compacta ? [] : [['prot', 'Proteína', 4], ['carb', 'Carbo\u00adhidratos', 4], ['grasa', 'Grasa', 9]]) {
    tb.append(h('tr', { class: 'fila-total' }, h('th', { scope: 'row', text: nombre }), totales.map((v) => {
      const k = v[clave] * kcalG;
      return h('td', { class: 'cant' }, valor(num(v[clave]), 'g'),
        trozos([`${num(k)} kcal`, `${num(v.kcal > 0 ? (100 * k) / v.kcal : 0)} %`]));
    }), vacia()));
  }
  tabla.append(tb);
  return { tabla, hayCocido, hayFuera, conSup };
}

// Leyenda de la tabla de porciones (frases).
export function leyendaPorciones(day, dia, hogar, modo, { hayCocido, hayFuera, conSup }, { compacta = false } = {}) {
  const nota = !hayCocido ? null : modo === 'crudo'
    ? '* Peso en crudo, como en la lista: arroz, pasta y legumbres secos; carnes crudas (pernil con hueso). Las verduras pesan casi igual crudas o cocidas.'
    : '* Peso cocido, listo para servir.';
  const nombresH = hogar.map((p, i) => p.nombre || `Persona ${i + 1}`);
  const cambiosDia = COMIDAS.flatMap((c) => cambiosComida(day, dia, hogar, c, nombresH).map((x) => `${COMIDA_NOMBRE[c]}: ${x.texto}`));
  return [
    cambiosDia.length ? `Para quien no come algo (Ajustes → persona): ${cambiosDia.join('; ')}.` : null,
    nota,
    hogar.length > 1 ? '«Para todos»: suma de quienes comen en casa, para cocinar de una vez.' : null,
    usaMedidasCasa()
      ? 'Medidas aproximadas (debajo, los gramos): taza = 240 ml; cda. = cucharada; cdta. = cucharadita; palma = trozo del tamaño de la palma, sin los dedos.'
      : 'ud. = unidad; med. = mediano; peq. = pequeño. Debajo, el peso de la parte que se come (sin cáscara ni semillas).',
    hayFuera ? '«fuera» = no come esa comida en casa: no se sirve ni se compra. El total del día la cuenta igual.' : null,
    conSup ? 'Creatina: dosis diaria de quien la usa (Ajustes), a cualquier hora, en agua o en la bebida. No aporta energía.' : null,
    'P, C y G = proteína, carbohidratos y grasa.',
    'Energía orientativa, con las porciones sin redondear. Proteína y carbohidratos: 4 kcal/g; grasa: 9 kcal/g. Los % pueden pasar de 100 porque los carbohidratos incluyen la fibra.',
  ].filter(Boolean).filter((x) => !compacta || !/^(P, C y G|La energía se calcula)/.test(x));
}

const num = (x) => Math.round(x).toLocaleString('es-CO');
// Valor principal de una celda de energía; en móvil la unidad baja a su propia línea.
const valor = (n, unidad) => h('span', { class: 'energia-kcal' }, n, h('span', { class: `unidad unidad-${unidad}`, text: ` ${unidad}` }));
// Detalle de una celda de energía: en escritorio en una línea («P 43 g · C 75 g»); en móvil, una pieza por línea.
const trozos = (partes, clase = 'energia-macros') => h('span', { class: `trozos ${clase}` },
  partes.flatMap((t, i) => [i ? h('span', { class: 'sep', 'aria-hidden': 'true', text: ' · ' }) : null, h('span', { class: 'trozo', text: t })]).filter(Boolean));

function abrirCopiar(app, dia) {
  const sel = new Set();
  abrirHoja((cuerpo) => {
    const copiar = btn('Copiar menú', { cls: 'btn-primario', attrs: { disabled: !sel.size, 'data-fk': 'copiar-menu' }, onClick: () => {
      const destinos = DIAS.filter((d) => sel.has(d));
      cerrarHoja();
      app.commit((st) => S.copiarA(st, dia, destinos), `Copiar ${DIA_NOMBRE[dia].toLowerCase()}`, {
        aviso: (prev, next) => {
          const malos = destinos.filter((d) => !diaValido(next.semana.dias[d], d, next.config.personas));
          return malos.length ? `Menú copiado. Revisa: ${malos.map((d) => DIA_NOMBRE[d].toLowerCase()).join(', ')}` : 'Menú copiado';
        },
      });
    } });
    cuerpo.append(h('div', { class: 'chips-dias', role: 'group', 'aria-label': 'Días destino' }, DIAS.filter((d) => d !== dia).map((d, i) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(sel.has(d)), 'data-fk': `copiar-${d}`, 'data-autofocus': i === 0 ? '' : undefined,
      onclick: (e) => { if (sel.has(d)) sel.delete(d); else sel.add(d); e.currentTarget.setAttribute('aria-pressed', String(sel.has(d))); copiar.disabled = !sel.size; },
    }, DIA_NOMBRE[d]))));
    cuerpo.append(copiar);
  }, { titulo: `Copiar el menú del ${DIA_NOMBRE[dia].toLowerCase()} a` });
}

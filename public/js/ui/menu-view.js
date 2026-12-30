// Vista Menú (§10): cabecera semanal, tira de días, tarjeta del día, panel «Mejora tu semana».

import { h, icon, sr, btn, restaurarFoco } from './dom.js';
import {
  DIAS, DIA_NOMBRE, DIA_CORTO, COMIDAS, COMIDA_NOMBRE, ranurasDe, seleccionDe, nombreOpcion, etiquetaRanura,
  aplicarCambio, nombreAlmuerzo, buscarOpcion } from '../core/menu.js';
import { diaValido, faltaOmega3, almuerzosCompatibles, solucionesDia, toca } from '../core/compat.js';
import { valorNotaDia, notaSemana, mostrar } from '../core/score.js';
import { candidatosDia, seleccionarPanel, optimizarDia } from '../core/recommend.js';
import { porcionesComida } from '../core/portions.js';
import { textoCantidad, textoCrudo, pesoUnidades } from '../core/portions-text.js';
import { enCasa } from '../core/household.js';
import { cambiosComida } from '../core/persona-dia.js';
import { abrirCompartirMenu } from './menu-share-view.js';
import { escalasEnvase } from '../core/envases.js';
import { nutrientesComida, nutrientesDia } from '../core/nutrition.js';
import { FOOD, SUPLEMENTOS } from '../data/foods.js';
import { etiquetaSemana, diaActual } from '../core/week.js';
import * as S from '../core/state.js';
import { insignia, abrirDetalle } from './score-view.js';
import { abrirHoja, cerrarHoja, hojaAbierta } from './sheet.js';
import { abrirEditor } from './meal-editor.js';
import { mostrarAviso } from './toast.js';

// ── Textos comunes ──────────────────────────────────────────────────────
export function textoNota(n) {
  const m = mostrar(n);
  return `${m.letra} · ${m.numero}`;
}

export function etiquetaCambio(app, dia, cambio, dayAntes) {
  const day = dayAntes || app.dias()[dia];
  const destino = nombreOpcion(cambio.comida, aplicarCambio(day, cambio), cambio.ranura, cambio.opcion);
  if (cambio.ranura === 'plato') return `${DIA_NOMBRE[dia]} · Almuerzo: ${nombreAlmuerzo(aplicarCambio(day, cambio))}`;
  const origen = nombreOpcion(cambio.comida, day, cambio.ranura, seleccionDe(cambio.comida, day)[cambio.ranura]);
  return `${DIA_NOMBRE[dia]} · ${COMIDA_NOMBRE[cambio.comida]} · ${etiquetaRanura(cambio.comida, day, cambio.ranura)}: ${origen} → ${destino}`;
}

export function textoSolucion(app, dia, c, day) {
  const d = day || app.dias()[dia];
  if (c.ranura === 'plato') return `Cambiar el almuerzo a: ${nombreAlmuerzo(aplicarCambio(d, c))}`;
  const destino = nombreOpcion(c.comida, d, c.ranura, c.opcion);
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
  if (panel.calculando && !panel.resultado) rotulo = 'Buscando mejoras…';
  else if (panel.calculando) rotulo = 'Buscando mejoras…';
  else rotulo = n === 0 ? 'Sin mejoras ahora' : n === 1 ? '1 mejora posible' : `${n} mejoras posibles`;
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
function textoComida(app, dia, comida) {
  const day = app.dias()[dia];
  const sel = seleccionDe(comida, day);
  const partes = ranurasDe(comida, day).filter((r) => r.editable !== false).map((r) => {
    const o = buscarOpcion(r, sel[r.id]);
    return o && !o.vacia ? o.nombre : null;
  }).filter(Boolean);
  return partes.join('\u00a0· '); // el punto queda al final de la línea, nunca al principio
}

function filaComida(app, dia, comida) {
  const pines = (app.state.semana.fijadas[dia] || []).filter((k) => k.startsWith(`${comida}.`));
  const texto = textoComida(app, dia, comida);
  return h('button', {
    type: 'button', class: 'fila-comida', 'data-fk': `fila-${dia}-${comida}`,
    onclick: (e) => abrirEditor(app, dia, comida, { opener: e.currentTarget }),
  },
  h('span', { class: 'fila-titulo' }, COMIDA_NOMBRE[comida], pines.length ? [icon('pin', 'pin-mini'), sr(`, ${pines.length === 1 ? '1 ranura fijada' : `${pines.length} ranuras fijadas`}`)] : null),
  h('span', { class: 'fila-texto', text: texto }),
  ...(() => {
    const hogar = app.hogar();
    const cs = cambiosComida(app.dias()[dia], dia, hogar, comida, hogar.map((p, i) => p.nombre || `Persona ${i + 1}`));
    return cs.map((c) => h('span', { class: 'fila-cambio', text: c.texto }));
  })(),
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

function tarjetaDia(app, dia) {
  const hogar = app.hogar();
  const day = app.dias()[dia];
  const valido = diaValido(day, dia, hogar);
  const nota = valorNotaDia(day, dia, hogar);
  const compatibles = almuerzosCompatibles(day, dia, hogar);
  const card = h('article', { class: `tarjeta-dia ${valido ? '' : 'pendiente'}`, 'aria-labelledby': 'tarjeta-titulo' });
  card.append(h('div', { class: 'tarjeta-cab' },
    h('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Día anterior', title: 'Día anterior', disabled: dia === 'lun', onclick: () => moverDia(app, -1), 'data-fk': 'dia-ant' }, icon('left')),
    h('h2', { id: 'tarjeta-titulo', class: 'tarjeta-titulo', tabindex: '-1', text: DIA_NOMBRE[dia] }),
    h('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Día siguiente', title: 'Día siguiente', disabled: dia === 'dom', onclick: () => moverDia(app, 1), 'data-fk': 'dia-sig' }, icon('right')),
  ));
  card.append(h('div', { class: 'tarjeta-acciones' },
    insignia(nota, { onClick: (e) => abrirDetalle(app, dia, e.currentTarget), fk: 'insignia-dia', label: `Nota del ${DIA_NOMBRE[dia].toLowerCase()}`, etiqueta: DIA_NOMBRE[dia] }),
    btn('Optimizar día', { cls: 'btn-primario', onClick: (e) => optimizar(app, dia, e.currentTarget), attrs: { 'data-fk': 'optimizar' } }),
    btn('Más acciones del día', { icon: 'menu', soloIcono: true, cls: 'btn-icono', onClick: (e) => abrirAcciones(app, dia, e.currentTarget), attrs: { 'data-fk': 'acciones-dia' } }),
  ));
  if (!valido) {
    card.append(h('div', { class: 'banda-pendiente', role: 'note' },
      icon('alert'), h('span', { class: 'banda-texto', text: 'Revisa este día' }),
      btn('Ver soluciones', { onClick: (e) => abrirSoluciones(app, dia, e.currentTarget), attrs: { 'data-fk': 'ver-soluciones' } })));
  }
  for (const c of COMIDAS) {
    card.append(filaComida(app, dia, c));
    if (c === 'almuerzo') {
      const t = compatibles === 0 ? 'Ningún otro almuerzo compatible' : compatibles === 1 ? '1 almuerzo compatible' : `${compatibles} almuerzos compatibles`;
      card.append(compatibles === 0 ? h('p', { class: 'compatibles sin-compatibles', text: t }) : h('button', {
        type: 'button', class: 'btn-enlace compatibles', 'data-fk': 'compatibles',
        onclick: (e) => abrirEditor(app, dia, 'almuerzo', { opener: e.currentTarget, platoAbierto: true }),
      }, t));
    }
  }
  swipe(card, app);
  return card;
}

function tiraDias(app) {
  const hoy = diaActual(app.now());
  const hogar = app.hogar();
  const cabecera = h('div', { class: 'tira-cabecera', 'aria-hidden': 'true' },
    h('span'), COMIDAS.map((c) => h('span', { text: COMIDA_NOMBRE[c] })));
  return h('div', { class: 'tira-dias', role: 'group', 'aria-label': 'Días de la semana' }, cabecera, DIAS.map((d) => {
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
      h('span', { class: `insignia-mini nota-${m.letra}`, text: m.letra })),
    pend ? h('span', { class: 'dia-alerta' }, icon('alert')) : null,
    h('span', { class: 'dia-resumen' }, COMIDAS.map((c) => h('span', { class: 'dia-resumen-linea', text: textoComida(app, d, c) }))));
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
    h('h1', { tabindex: '-1', text: etiquetaSemana(app.state.semana.weekId) }),
    btn('Compartir menú', { icon: 'share', soloIcono: true, cls: 'btn-icono menu-compartir', onClick: (e) => abrirCompartirMenu(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'compartir-menu' } }),
    insignia(sem.nota, { onClick: (e) => abrirDetalle(app, null, e.currentTarget), fk: 'insignia-semana', label: 'Nota de la semana (los 7 días)', etiqueta: 'Semana', semana: true })));
  root.append(h('div', { class: 'menu-cuerpo' }, tiraDias(app), h('div', { class: 'menu-detalle' }, tarjetaDia(app, app.dia), avisoOmega3(app), renderPanel(app))));
}

// ── Hojas de acciones ───────────────────────────────────────────────────
function abrirAcciones(app, dia, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(h('div', { class: 'lista-acciones' },
      btn('Ver porciones', { icon: 'list', onClick: () => abrirPorciones(app, dia), attrs: { 'data-autofocus': '' } }),
      btn('Copiar a otros días', { icon: 'copy', onClick: () => abrirCopiar(app, dia) }),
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
    mostrarAviso('Este día ya está en su mejor versión con lo que tienes fijado');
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

function abrirPorciones(app, dia) {
  abrirHoja((cuerpo) => {
    const day = app.dias()[dia];
    const hogar = app.hogar();
    let hayCocido = false;
    let hayFuera = false;
    const esc = escalasEnvase(day, dia, hogar);
    // Peso de los alimentos que se cocinan: en crudo (para preparar, como la lista de compras) o
    // cocido (servido). Se recuerda en las preferencias.
    const modo = app.state.prefs.pesoPorciones === 'cocido' ? 'cocido' : 'crudo';
    const opcion = (m, texto) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(modo === m), 'data-fk': `peso-${m}`,
      'data-autofocus': modo === m ? '' : undefined,
      onclick: () => { if (modo !== m) app.commitPrefs('pesoPorciones', m); },
    }, texto);
    cuerpo.append(h('div', { class: 'porciones-cab' },
      h('div', { class: 'segmentado porciones-peso', role: 'group', 'aria-label': 'Peso de lo que se cocina' },
        opcion('crudo', 'Crudo (para preparar)'), opcion('cocido', 'Cocido (servido)')),
      btn('Compartir por WhatsApp', { icon: 'share', onClick: () => abrirCompartirMenu(app, { dia }), attrs: { 'data-fk': 'porciones-compartir' } })));
    const tabla = h('table', { class: 'tabla-porciones' });
    tabla.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Alimento' }), hogar.map((p, i) => h('th', { scope: 'col', class: 'col-persona' },
      h('span', { class: 'persona-nombre', text: p.nombre || `Persona ${i + 1}` }),
      trozos([p.genero, p.kcal.toLocaleString('es-CO')], 'persona-meta'))))));
    const tb = h('tbody');
    for (const c of COMIDAS) {
      tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: String(hogar.length + 1), text: COMIDA_NOMBRE[c] })));
      const porPersona = hogar.map((p) => porcionesComida(c, day, dia, p, esc[c] ?? null));
      const fuera = hogar.map((p) => !enCasa(p, dia, c));
      if (fuera.some(Boolean)) hayFuera = true;
      const celdaFuera = () => h('td', { class: 'cant cant-fuera', text: 'fuera' });
      const foods = [...new Set(porPersona.flatMap((x) => x.map((y) => y.food)))];
      for (const f of foods) {
        const food = FOOD[f];
        if (food.forma === 'cocido') hayCocido = true;
        const [, base, detalle] = food.nombre.match(/^(.*?)(?:\s*(\(.*\)))?$/);
        tb.append(h('tr', {}, h('th', { scope: 'row' }, `${base}${food.forma === 'cocido' ? '\u00a0*' : ''}`,
          detalle ? h('span', { class: 'alimento-detalle', text: ` ${detalle}` }) : null),
          porPersona.map((lst, i) => {
            if (fuera[i]) return celdaFuera();
            const x = lst.find((y) => y.food === f);
            if (!x) return h('td', { class: 'cant', text: '—' });
            const crudo = modo === 'crudo' && food.forma === 'cocido' && x.q.g !== undefined;
            if (crudo) return h('td', { class: 'cant', text: textoCrudo(food, x.g) });
            const peso = pesoUnidades(food, x.q);
            return h('td', { class: 'cant' }, textoCantidad(food, x.q), peso ? h('span', { class: 'cant-peso', text: peso }) : null);
          })));
      }
      // Energía de la comida (informativa): la misma cuenta que usa el motor para las reglas.
      tb.append(h('tr', { class: 'fila-energia' }, h('th', { scope: 'row', text: 'Energía' }), hogar.map((p, i) => {
        if (fuera[i]) return celdaFuera();
        const v = nutrientesComida(c, day, dia, p, esc[c] ?? null);
        return h('td', { class: 'cant' }, valor(num(v.kcal), 'kcal'),
          trozos([`P ${num(v.prot)} g`, `C ${num(v.carb)} g`, `G ${num(v.grasa)} g`]));
      })));
    }
    // Suplementos (Ajustes → «Uso de creatina»): la dosis del día de quien lo tiene activo; no suma energía.
    const conSup = hogar.some((p) => p.suplementos);
    if (conSup) {
      tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: String(hogar.length + 1), text: 'Suplementos' })));
      for (const s of SUPLEMENTOS) {
        tb.append(h('tr', { class: 'fila-suplemento' }, h('th', { scope: 'row', text: s.nombre }),
          hogar.map((p) => h('td', { class: 'cant', text: p.suplementos ? `${num(s.gramosDia)} g` : '—' }))));
      }
    }
    // Total del día: kcal frente a la meta de cada persona y cada macronutriente en g, kcal y % de las kcal.
    const totales = hogar.map((p) => nutrientesDia(day, dia, p, esc));
    tb.append(h('tr', { class: 'fila-seccion' }, h('th', { scope: 'rowgroup', colspan: String(hogar.length + 1), text: 'Total del día' })));
    tb.append(h('tr', { class: 'fila-total' }, h('th', { scope: 'row', text: 'Calorías' }), totales.map((v, i) => {
      const dif = Math.round((v.kcal / hogar[i].kcal - 1) * 100);
      return h('td', { class: 'cant' }, valor(num(v.kcal), 'kcal'),
        trozos([`meta ${num(hogar[i].kcal)}`, `${dif > 0 ? '+' : dif < 0 ? '−' : '±'}${Math.abs(dif)} %`]));
    })));
    for (const [clave, nombre, kcalG] of [['prot', 'Proteína', 4], ['carb', 'Carbo\u00adhidratos', 4], ['grasa', 'Grasa', 9]]) {
      tb.append(h('tr', { class: 'fila-total' }, h('th', { scope: 'row', text: nombre }), totales.map((v) => {
        const k = v[clave] * kcalG;
        return h('td', { class: 'cant' }, valor(num(v[clave]), 'g'),
          trozos([`${num(k)} kcal`, `${num(v.kcal > 0 ? (100 * k) / v.kcal : 0)} %`]));
      })));
    }
    tabla.append(tb);
    // Con varias personas la tabla puede no caber: se desplaza a lo ancho (la columna de alimentos queda
    // fija) y un degradado y un aviso indican que hay más personas a la derecha.
    const scroll = h('div', { class: 'tabla-scroll', tabindex: '0', role: 'region', 'aria-label': 'Porciones por persona' }, tabla);
    const marco = h('div', { class: 'tabla-marco' }, scroll);
    const aviso = h('p', { class: 'aviso-desliza', 'aria-hidden': 'true', text: 'Desliza la tabla para ver a todas las personas' });
    const actualizar = () => {
      if (!scroll.isConnected && marco.parentNode === null && ro) { ro.disconnect(); return; }
      const hay = scroll.scrollWidth - scroll.clientWidth > 2;
      marco.classList.toggle('mas-derecha', hay && scroll.scrollLeft + scroll.clientWidth < scroll.scrollWidth - 2);
      marco.classList.toggle('mas-izquierda', hay && scroll.scrollLeft > 2);
      aviso.hidden = !hay;
    };
    let ro = null;
    scroll.addEventListener('scroll', actualizar, { passive: true });
    ro = new ResizeObserver(actualizar);
    ro.observe(scroll);
    cuerpo.append(aviso, marco);
    requestAnimationFrame(actualizar);
    const nota = !hayCocido ? null : modo === 'crudo'
      ? '* Se cocina: peso en crudo, igual que en la lista de compras (arroz, pasta y legumbres en seco; carnes crudas; pernil con hueso; las verduras cocidas pesan casi lo mismo crudas).'
      : '* Se cocina: peso cocido, listo para servir.';
    const nombresH = hogar.map((p, i) => p.nombre || `Persona ${i + 1}`);
    const cambiosDia = COMIDAS.flatMap((c) => cambiosComida(day, dia, hogar, c, nombresH).map((x) => `${COMIDA_NOMBRE[c]}: ${x.texto}`));
    cuerpo.append(h('ul', { class: 'leyenda leyenda-lista' }, [
      cambiosDia.length ? `Para quien no come algo (Ajustes → persona): ${cambiosDia.join('; ')}.` : null,
      nota,
      'ud. = unidad, med. = mediano, peq. = pequeño. Debajo, el peso aproximado con el que la app hace sus cuentas: la parte que se come, sin cáscara ni semillas.',
      hayFuera ? '«fuera» = esa persona no come esa comida en casa (Ajustes): no se sirve ni se compra. El total del día la cuenta como si fuera la del menú.' : null,
      conSup ? 'Creatina: la dosis del día de quien la usa (Ajustes → «Uso de creatina»), a cualquier hora, con agua o en la bebida. No aporta energía ni cuenta en las metas.' : null,
      'P, C y G = proteína, carbohidratos y grasa.',
      'La energía se calcula con las porciones sin redondear y es un dato informativo: proteína y carbohidratos dan 4 kcal por gramo y la grasa 9. Los % pueden sumar algo más de 100 porque los carbohidratos incluyen la fibra, que casi no aporta energía.',
    ].filter(Boolean).map((t) => h('li', { text: t }))));
  }, { titulo: `${DIA_NOMBRE[dia]}: porciones`, clase: 'hoja-ancha' });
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

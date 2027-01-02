// Selector «Esta semana / Próxima semana» de la lista de compras (§15).

import { h } from './dom.js';
import { etiquetaSemana } from '../core/week.js';
import { MODO_NOMBRE } from '../core/menu.js';
import { rangoSemana } from '../core/menu-lectura.js';

export function selectorSemana(app) {
  const actual = app.state.semana.weekId;
  const prox = app.proxima().weekId;
  // Cada botón con su semana debajo («28 dic – 3 ene»): no hace falta otra línea con la fecha.
  const boton = (v, texto, wid) => h('button', {
    type: 'button', class: 'segmento', 'data-fk': `semana-${v}`, 'aria-pressed': String(app.semanaVista === v),
    onclick: () => app.elegirSemana(v),
  }, h('span', { text: texto }), h('span', { class: 'segmento-sub', 'aria-hidden': 'true', text: rangoSemana(wid) }),
  h('span', { class: 'sr-only', text: `: ${etiquetaSemana(wid).replace(/^Semana del /, 'del ')}` }));
  return h('div', { class: 'segmentado selector-semana no-imprimir', role: 'group', 'aria-label': 'Semana' },
    boton('actual', 'Esta semana', actual), boton('proxima', 'Próxima semana', prox));
}

// Cabecera de la lista: título y acciones en una fila (en el teléfono y la tableta el título y los botones
// están en la barra de arriba); debajo, el selector de semana. La fecha escrita solo sale en papel.
// En la próxima semana, la nota de cómo se arma.
export function cabeceraSemana(app, sem, { titulo, clsTitulo, acciones = null, compacta = false }) {
  // En el supermercado, una línea: de qué semana es la compra y cómo pasar a la otra (sin la nota).
  if (compacta) {
    const otra = app.semanaVista === 'proxima' ? 'actual' : 'proxima';
    return [
      h('div', { class: 'cabecera-fila cabecera-titulo' }, h('h1', { class: clsTitulo, tabindex: '-1', text: titulo })),
      h('p', { class: 'semana-compacta no-imprimir', 'data-fk': 'semana-compacta' },
        h('span', { text: `Compras ${etiquetaSemana(sem.weekId).replace(/^Semana /, '')}` }),
        h('button', { type: 'button', class: 'btn-enlace', 'data-fk': `semana-${otra}`, onclick: () => app.elegirSemana(otra) },
          otra === 'proxima' ? 'Ver la próxima' : 'Ver esta semana')),
    ];
  }
  return [
    h('div', { class: 'cabecera-fila cabecera-titulo' }, h('h1', { class: clsTitulo, tabindex: '-1', text: titulo }), acciones),
    h('div', { class: 'cabecera-fila cabecera-semana' }, selectorSemana(app), h('p', { class: 'lista-semana solo-imprimir', text: etiquetaSemana(sem.weekId) })),
    sem.proxima ? notaProxima(MODO_NOMBRE[app.state.config.menuInicial] ?? 'Variado') : null,
  ].filter(Boolean);
}

function notaProxima(modo) {
  return h('details', { class: 'ayuda nota-proxima' },
    h('summary', {}, `Así empezará el lunes: menú ${modo} con tus elementos fijados.`),
    h('p', { text: 'Se puede editar desde el lunes; lo que marques en la lista se conserva. Si los precios cambian antes (el SIPSA se actualiza los sábados), este menú se ajusta.' }));
}

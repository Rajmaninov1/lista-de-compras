// Selector «Esta semana / Próxima semana» de la lista de compras (§15).

import { h } from './dom.js';
import { etiquetaSemana } from '../core/week.js';
import { MODO_NOMBRE } from '../core/menu.js';

export function selectorSemana(app) {
  const actual = app.state.semana.weekId;
  const prox = app.proxima().weekId;
  const boton = (v, texto, wid) => h('button', {
    type: 'button', class: 'segmento', 'data-fk': `semana-${v}`, 'aria-pressed': String(app.semanaVista === v),
    title: etiquetaSemana(wid), onclick: () => app.elegirSemana(v),
  }, texto);
  return h('div', { class: 'segmentado selector-semana no-imprimir', role: 'group', 'aria-label': 'Semana' },
    boton('actual', 'Esta semana', actual), boton('proxima', 'Próxima semana', prox));
}

// Cabecera de la lista: título y acciones en una fila; debajo, selector y semana; en la próxima, la nota de
// cómo se arma. En pantallas anchas cada fila ocupa todo el ancho (texto a la izquierda, controles a la derecha).
export function cabeceraSemana(app, sem, { titulo, clsTitulo, acciones = null }) {
  return [
    h('div', { class: 'cabecera-fila cabecera-titulo' }, h('h1', { class: clsTitulo, tabindex: '-1', text: titulo }), acciones),
    h('div', { class: 'cabecera-fila cabecera-semana' }, selectorSemana(app), h('p', { class: 'lista-semana', text: etiquetaSemana(sem.weekId) })),
    sem.proxima ? notaProxima(MODO_NOMBRE[app.state.config.menuInicial] ?? 'Variado') : null,
  ].filter(Boolean);
}

function notaProxima(modo) {
  return h('details', { class: 'ayuda nota-proxima' },
    h('summary', {}, `Así empezará el lunes: menú ${modo} con tus elementos fijados.`),
    h('p', { text: 'Lo podrás cambiar desde el lunes; lo que marques aquí seguirá marcado. Si el menú inicial se actualiza antes (los precios del SIPSA se revisan los sábados en la mañana), esta vista lo refleja.' }));
}

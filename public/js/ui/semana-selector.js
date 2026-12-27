// Selector «Esta semana / Próxima semana» de la lista y la preparación (§15).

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
  return h('div', { class: 'selector-semana no-imprimir', role: 'group', 'aria-label': 'Semana' },
    boton('actual', 'Esta semana', actual), boton('proxima', 'Próxima semana', prox));
}

// Título, selector, semana y (en la próxima) la nota de cómo se arma: cabecera de la lista y de la
// preparación.
export function cabeceraSemana(app, sem, { titulo, clsTitulo }) {
  return [
    h('h1', { class: clsTitulo, tabindex: '-1', text: titulo }),
    selectorSemana(app),
    h('p', { class: 'lista-semana', text: etiquetaSemana(sem.weekId) }),
    sem.proxima ? notaProxima(MODO_NOMBRE[app.state.config.menuInicial] ?? 'Variado') : null,
  ].filter(Boolean);
}

function notaProxima(modo) {
  return h('p', { class: 'ayuda nota-proxima', role: 'note',
    text: `Menú de la próxima semana tal como empezará el lunes: el menú inicial (${modo}) con tus elementos fijados. `
      + 'Lo podrás cambiar desde el lunes; lo que marques en esta lista seguirá marcado. Si el menú inicial se actualiza antes '
      + '(los precios del SIPSA se revisan los sábados en la mañana), esta vista lo refleja.' });
}

// Bienvenida (§10): «¿Quiénes comen en casa?», con la misma lista de personas y filas que Ajustes. Lo que se
// cambia aquí se guarda al momento (y se puede deshacer); «Ver el menú» solo cierra la bienvenida.

import { verDetalles } from './detalle.js';
import { h, btn } from './dom.js';
import * as S from '../core/state.js';
import { num } from '../core/shopping.js';
import { vistaHogar } from './settings-view.js';
import { abrirImportar } from './config-share-view.js';

const RAPIDO = [1, 2, 3, 4, 5];

// «Somos…»: deja el hogar con n personas (quita las últimas o añade copias de la última).
function ajustarPersonas(st, n) {
  let s = st;
  while (s.config.personas.length < n) s = S.anadirPersona(s);
  while (s.config.personas.length > n) s = S.quitarPersona(s, s.config.personas[s.config.personas.length - 1].id);
  return s;
}

export function renderBienvenida(app, alTerminar) {
  const personas = app.hogar();
  const n = personas.length;
  const kcal = personas.reduce((t, p) => t + p.kcal, 0);
  const somos = h('div', { class: 'bienvenida-somos' },
    h('p', { class: 'bienvenida-somos-titulo', id: 'somos-titulo', text: 'Somos' }),
    h('div', { class: 'chips', role: 'group', 'aria-labelledby': 'somos-titulo' }, RAPIDO.map((k) => h('button', {
      type: 'button', class: 'chip chip-numero', 'aria-pressed': String(n === k), 'data-fk': `b-somos-${k}`,
      'aria-label': `${k} ${k === 1 ? 'persona' : 'personas'}`,
      onclick: () => { if (k !== n) app.commit((st) => ajustarPersonas(st, k), `Hogar de ${k}`, { aviso: `Hogar de ${k} ${k === 1 ? 'persona' : 'personas'}` }); },
    }, String(k)))),
    h('p', { class: 'texto-ayuda' }, h('strong', { text: '¿Hay niños? ' }), 'Pon su edad: comen porciones más pequeñas que un adulto. ', verDetalles() ? 'Toca cada persona para poner su nombre, edad, calorías y lo que no come.' : 'Toca cada persona para poner su nombre, edad y lo que no come.'));
  const importar = h('section', { class: 'pasar-config bienvenida-importar', 'aria-labelledby': 'b-importar-titulo' },
    h('div', { class: 'pasar-config-texto' },
      h('h2', { class: 'pasar-config-titulo', id: 'b-importar-titulo', text: '¿Ya usas la app en otro teléfono o computador?' }),
      h('p', { class: 'texto-ayuda', text: 'Trae el hogar, los ajustes y el menú con el código de Ajustes → Exportar.' })),
    h('div', { class: 'pasar-config-botones' },
      btn('Importar', {
        icon: 'import', cls: 'btn-grande', attrs: { 'data-fk': 'b-importar' },
        onClick: (e) => abrirImportar(app, { opener: e.currentTarget, enBienvenida: true, alAplicar: () => alTerminar() }),
      })));
  const pie = h('div', { class: 'bienvenida-pie' },
    h('p', { class: 'bienvenida-pie-resumen', 'aria-live': 'polite' },
      h('strong', { text: `${n} ${n === 1 ? 'persona' : 'personas'}` }), h('span', { text: verDetalles() ? `${num(kcal)} kcal al día` : 'El menú y la lista ya están listos' })),
    btn('Ver el menú', {
      cls: 'btn-primario btn-grande', icon: 'right', attrs: { 'data-fk': 'b-listo' },
      onClick: () => alTerminar(),
    }));
  return h('section', { class: 'vista vista-ajustes vista-bienvenida' },
    h('h1', { tabindex: '-1', text: '¿Quiénes comen en casa?' }),
    h('p', { class: 'bienvenida-intro', text: 'Esta app arma el menú de la semana con las porciones de cada persona y la lista de compras con precios.' }),
    h('p', { class: 'bienvenida-intro', text: 'Empieza con un hogar de ejemplo. Cámbialo ahora o después en Ajustes.' }),
    somos,
    vistaHogar(app, { filas: ['exclusiones', 'menu', 'cenas', 'presupuesto'], bienvenida: true, final: importar }),
    pie);
}


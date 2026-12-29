// Bienvenida (§10): «¿Quiénes comen en casa?». Los cambios son un borrador hasta «Listo».

import { h, btn } from './dom.js';
import { MAX_PERSONAS, nuevoId } from '../core/household.js';
import { tarjetaPersona } from './settings-view.js';
import { TEXTO_INFO } from './score-view.js';
import { abrirPegarConfiguracion } from './config-share-view.js';

let borrador = null;

export function renderBienvenida(app, alTerminar) {
  if (!borrador) borrador = app.hogar().map((p) => ({ ...p }));
  const ctx = {
    refrescar: () => app.render(),
    actualizar: (id, campos) => { borrador = borrador.map((p) => (p.id === id ? { ...p, ...campos, revisar: false } : p)); app.render(); },
    paso: (p, nuevo) => { borrador = borrador.map((x) => (x.id === p.id ? { ...x, kcal: nuevo } : x)); app.render(); },
    quitar: (p) => { if (borrador.length > 1) { borrador = borrador.filter((x) => x.id !== p.id); app.render(); } },
  };
  const sec = h('section', { class: 'vista vista-bienvenida' },
    h('h1', { tabindex: '-1', text: '¿Quiénes comen en casa?' }),
    h('p', { class: 'bienvenida-intro', text: 'Ya cargamos el hogar del plan. Ajústalo si quieres; lo puedes cambiar después en Ajustes.' }),
    h('p', { class: 'bienvenida-pegar' }, '¿Ya usas la app en otro dispositivo? ', h('button', {
      type: 'button', class: 'btn-enlace', 'data-fk': 'b-pegar-config',
      onclick: (e) => abrirPegarConfiguracion(app, { opener: e.currentTarget, enBienvenida: true, alAplicar: () => { borrador = null; alTerminar(); } }),
    }, 'Pega su configuración')),
    h('ul', { class: 'personas' }, borrador.map((p, i) => tarjetaPersona(ctx, p, i, borrador.length))),
    btn('Añadir persona', {
      icon: 'plus', attrs: { disabled: borrador.length >= MAX_PERSONAS, 'data-fk': 'b-anadir' },
      onClick: () => {
        const u = borrador[borrador.length - 1];
        borrador = [...borrador, { id: nuevoId(), nombre: '', genero: u.genero, kcal: u.kcal, suplementos: u.suplementos, revisar: false }];
        app.render();
      },
    }),
    h('p', { class: 'texto-info', text: TEXTO_INFO }),
    btn('Listo', {
      cls: 'btn-primario btn-grande', attrs: { 'data-fk': 'b-listo' },
      onClick: () => {
        const personas = borrador;
        borrador = null;
        app.commit((st) => ({ ...st, config: { ...st.config, personas } }), 'Bienvenida', { sinPila: true });
        alTerminar();
      },
    }));
  return sec;
}

// Bienvenida (§10): «¿Quiénes comen en casa?». Los cambios son un borrador hasta «Ver el menú».

import { h, btn } from './dom.js';
import { MAX_PERSONAS, nuevoId, validarPerfil, PERFIL_VACIO } from '../core/household.js';
import { EDADES, EDAD_DEFECTO } from '../data/targets.js';
import { tarjetaPersona } from './settings-view.js';
import { TEXTO_INFO } from './score-view.js';
import { abrirImportar } from './config-share-view.js';

let borrador = null;

export function renderBienvenida(app, alTerminar) {
  if (!borrador) borrador = app.hogar().map((p) => ({ ...p }));
  const ctx = {
    refrescar: () => app.render(),
    actualizar: (id, campos) => {
      borrador = borrador.map((p) => {
        if (p.id !== id) return p;
        const q = { ...p, ...campos, revisar: false };
        return { ...q, ...validarPerfil(q, q.genero) };
      });
      app.render();
    },
    paso: (p, nuevo) => { borrador = borrador.map((x) => (x.id === p.id ? { ...x, kcal: nuevo } : x)); app.render(); },
    quitar: (p) => { if (borrador.length > 1) { borrador = borrador.filter((x) => x.id !== p.id); app.render(); } },
  };
  const sec = h('section', { class: 'vista vista-bienvenida' },
    h('h1', { tabindex: '-1', text: '¿Quiénes comen en casa?' }),
    h('p', { class: 'bienvenida-intro', text: 'Ya cargamos el hogar del plan. Ajústalo si quieres; lo puedes cambiar después en Ajustes.' }),
    h('p', { class: 'bienvenida-pegar' }, '¿Ya usas la app en otro dispositivo? ', h('button', {
      type: 'button', class: 'btn-enlace', 'data-fk': 'b-importar',
      onclick: (e) => abrirImportar(app, { opener: e.currentTarget, enBienvenida: true, alAplicar: () => { borrador = null; alTerminar(); } }),
    }, 'Importa desde texto')),
    h('ul', { class: 'personas' }, borrador.map((p, i) => tarjetaPersona(ctx, p, i, borrador.length))),
    btn('Añadir persona', {
      icon: 'plus', attrs: { disabled: borrador.length >= MAX_PERSONAS, 'data-fk': 'b-anadir' },
      onClick: () => {
        const u = borrador[borrador.length - 1];
        borrador = [...borrador, { id: nuevoId(), nombre: '', genero: u.genero, kcal: u.kcal, suplementos: u.suplementos, revisar: false, ...PERFIL_VACIO, edad: EDADES.includes(u.edad) ? u.edad : EDAD_DEFECTO }];
        app.render();
      },
    }),
    h('p', { class: 'texto-info', text: TEXTO_INFO }),
    btn('Ver el menú', {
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

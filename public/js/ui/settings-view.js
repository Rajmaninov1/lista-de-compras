// Vista Ajustes (§10): personas, kcal, género, suplementos, restablecer.

import { h, icon, btn, uid } from './dom.js';
import { DIAS, DIA_NOMBRE } from '../core/menu.js';
import { MAX_PERSONAS, parsearKcal, acotar } from '../core/household.js';
import { KCAL_MIN, KCAL_MAX } from '../core/portions.js';
import { diaValido } from '../core/compat.js';
import { num } from '../core/shopping.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { TEXTO_INFO } from './score-view.js';
import { PRECIOS_INFO } from '../data/precios-info.js';

const mensajes = new Map(); // id persona → mensaje en línea de kcal
const stepper = new Map(); // id persona → { timer, base, entryId }

const nombreDe = (p, i) => p.nombre || `Persona ${i + 1}`;

// Aviso del hogar: añade «· N días por revisar» si quedan pendientes.
function avisoHogar(texto) {
  return (prev, next) => {
    const pend = DIAS.filter((d) => !diaValido(next.semana.dias[d], d, next.config.personas));
    return pend.length ? `${texto} · ${pend.length} ${pend.length === 1 ? 'día' : 'días'} por revisar` : texto;
  };
}

// Tarjeta de persona. modo: 'app' (cambios al instante, con pila) | 'borrador' (bienvenida).
export function tarjetaPersona(ctx, p, i, total) {
  const kid = uid('kcal');
  const msgId = uid('kcal-msg');
  const actualizar = (campos, etiqueta, aviso) => ctx.actualizar(p.id, campos, etiqueta, aviso);
  const kcalInput = h('input', {
    id: kid, type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'kcal-input', 'data-fk': `kcal-${p.id}`,
    'aria-describedby': mensajes.has(p.id) ? msgId : undefined,
  });
  kcalInput.value = num(p.kcal);
  kcalInput.addEventListener('change', () => {
    const v = parsearKcal(kcalInput.value);
    if (v === null) {
      mensajes.set(p.id, 'Escribe un número; se mantiene el valor anterior.');
      kcalInput.value = num(p.kcal);
      ctx.refrescar();
      return;
    }
    const a = acotar(v);
    if (a !== v) mensajes.set(p.id, `Ajustado al rango permitido (${num(KCAL_MIN)}–${num(KCAL_MAX)}).`);
    else mensajes.delete(p.id);
    if (a !== p.kcal) actualizar({ kcal: a }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(a)}`);
    else { kcalInput.value = num(a); ctx.refrescar(); }
  });
  const paso = (delta) => {
    const nuevo = acotar(p.kcal + delta);
    if (nuevo === p.kcal) return;
    ctx.paso(p, nuevo, i);
  };
  const genero = (g) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(p.genero === g), 'data-fk': `gen-${p.id}-${g}`,
    onclick: () => { if (p.genero !== g) actualizar({ genero: g }, `${nombreDe(p, i)} · género`, `${nombreDe(p, i)}: ${g === 'H' ? 'Hombre' : 'Mujer'}`); },
  }, g === 'H' ? 'Hombre' : 'Mujer');
  const nombreInput = h('input', { type: 'text', class: 'nombre-input', placeholder: `Persona ${i + 1}`, maxlength: '40', 'data-fk': `nombre-${p.id}`, 'aria-label': `Nombre de la persona ${i + 1}` });
  nombreInput.value = p.nombre;
  nombreInput.addEventListener('change', () => {
    const v = nombreInput.value.trim().slice(0, 40);
    if (v !== p.nombre) actualizar({ nombre: v }, `Nombre de ${nombreDe(p, i)}`, null);
  });
  return h('li', { class: 'persona' },
    h('div', { class: 'persona-cab' }, nombreInput,
      ctx.quitar ? btn(`Quitar ${nombreDe(p, i)}`, { icon: 'close', soloIcono: true, cls: 'btn-icono', onClick: () => ctx.quitar(p, i), attrs: { disabled: total <= 1, 'data-fk': `quitar-${p.id}` } }) : null),
    p.revisar ? h('p', { class: 'revisar', role: 'note' }, icon('alert'), ' Revisa estos datos') : null,
    h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Género' }, genero('H'), genero('M')),
    h('div', { class: 'kcal-fila' },
      h('label', { for: kid, class: 'kcal-label', text: 'Calorías diarias' }),
      h('div', { class: 'kcal-control' },
        btn('Restar 50 kcal', { icon: 'minus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(-50), attrs: { 'data-fk': `menos-${p.id}` } }),
        kcalInput,
        btn('Sumar 50 kcal', { icon: 'plus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(50), attrs: { 'data-fk': `mas-${p.id}` } })),
      mensajes.has(p.id) ? h('p', { id: msgId, class: 'mensaje-linea', text: mensajes.get(p.id) }) : null,
      h('div', { class: 'atajos', role: 'group', 'aria-label': 'Atajos de calorías' }, [1500, 1900, 2400].map((k) => h('button', {
        type: 'button', class: 'chip chip-mini', 'aria-pressed': String(p.kcal === k), 'data-fk': `atajo-${p.id}-${k}`,
        onclick: () => { mensajes.delete(p.id); if (p.kcal !== k) actualizar({ kcal: k }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(k)}`); },
      }, num(k))))),
    h('label', { class: 'interruptor' },
      h('input', {
        type: 'checkbox', role: 'switch', checked: p.suplementos, 'data-fk': `sup-${p.id}`,
        onchange: (e) => actualizar({ suplementos: e.target.checked }, `${nombreDe(p, i)} · suplementos`, `Suplementos de ${nombreDe(p, i)}: ${e.target.checked ? 'sí' : 'no'}`),
      }),
      h('span', { text: 'Suplementos (vitamina C y creatina)' })));
}

export function renderAjustes(app, root) {
  const personas = app.hogar();
  const ctx = {
    refrescar: () => app.render(),
    actualizar: (id, campos, etiqueta, aviso) => app.commit((st) => S.actualizarPersona(st, id, campos), etiqueta, { aviso: aviso ? avisoHogar(aviso) : undefined }),
    paso: (p, nuevo, i) => {
      // Toques seguidos sin pausa de 1 s: una sola acción (una entrada en la pila).
      const s = stepper.get(p.id);
      mensajes.delete(p.id);
      let prevPila = app.state;
      if (s && app.historial.cima?.id === s.entryId) {
        clearTimeout(s.timer);
        app.historial.pila.pop();
        prevPila = s.prevPila;
      }
      const entryId = app.commit((st) => S.actualizarPersona(st, p.id, { kcal: nuevo }), `${nombreDe(p, i)} · kcal`, {
        aviso: avisoHogar(`Calorías de ${nombreDe(p, i)}: ${num(nuevo)}`), prevPila,
      });
      stepper.set(p.id, { entryId, prevPila, timer: setTimeout(() => stepper.delete(p.id), 1000) });
    },
    quitar: (p, i) => app.commit((st) => S.quitarPersona(st, p.id), `Quitar ${nombreDe(p, i)}`, { aviso: avisoHogar(`${nombreDe(p, i)} quitada`) }),
  };
  root.append(h('h1', { tabindex: '-1', text: 'Ajustes' }));
  root.append(h('h2', { class: 'ajustes-sub', text: 'Personas del hogar' }));
  root.append(h('ul', { class: 'personas' }, personas.map((p, i) => tarjetaPersona(ctx, p, i, personas.length))));
  root.append(btn('Añadir persona', {
    icon: 'plus', attrs: { disabled: personas.length >= MAX_PERSONAS, 'data-fk': 'anadir' },
    onClick: () => app.commit((st) => S.anadirPersona(st), 'Añadir persona', { aviso: avisoHogar('Persona añadida') }),
  }));
  const pend = app.pendientes();
  if (pend.length) {
    root.append(h('p', { class: 'aviso-pendientes', role: 'note' }, icon('alert'),
      h('span', { text: `${pend.length} ${pend.length === 1 ? 'día' : 'días'} por revisar · ` }),
      h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: pend[0] }) }, `Ir al ${DIA_NOMBRE[pend[0]].toLowerCase()}`)));
  }
  root.append(seccionMenuInicial(app));
  root.append(h('p', { class: 'texto-info', text: TEXTO_INFO }));
  root.append(h('div', { class: 'ajustes-restablecer' },
    btn('Restablecer semana', { onClick: () => app.commit((st) => S.restablecerSemana(st), 'Restablecer semana', { aviso: 'Semana restablecida' }), attrs: { 'data-fk': 'rest-semana' } }),
    btn('Restablecer todo', { cls: 'btn-peligro', onClick: (e) => confirmarTodo(app, e.currentTarget), attrs: { 'data-fk': 'rest-todo' } })));
}

// ── Menú inicial (§14.3) ────────────────────────────────────────────────
export const NOMBRE_MODO = { variado: 'Variado', economico: 'Económico', muy_economico: 'Muy económico' };

export function aplicarMenuASemana(app) {
  const { saltados } = S.planMenuInicial(app.state);
  const extra = saltados ? ` · ${saltados} ${saltados === 1 ? 'día se dejó como estaba' : 'días se dejaron como estaban'} para no descuadrarlos` : '';
  app.commit((st) => S.aplicarMenuInicial(st), 'Aplicar menú inicial a esta semana', { aviso: `Menú inicial aplicado a esta semana${extra}` });
}

function seccionMenuInicial(app) {
  const actual = app.state.config.menuInicial;
  const opcion = (m) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(actual === m), 'data-fk': `modo-${m}`,
    onclick: () => {
      if (actual === m) return;
      app.commit((st) => S.setMenuInicial(st, m), `Menú inicial: ${NOMBRE_MODO[m]}`, {
        aviso: `Menú inicial: ${NOMBRE_MODO[m]} · Se aplicará en la próxima semana`,
        accion: (prev, next) => (S.puedeAplicarMenu(next) ? { texto: 'Aplicar a esta semana', fn: () => aplicarMenuASemana(app) } : null),
      });
    },
  }, NOMBRE_MODO[m]);
  return h('section', { class: 'menu-inicial' },
    h('h2', { class: 'ajustes-sub', id: 'menu-inicial-titulo', text: 'Menú inicial' }),
    h('div', { class: 'segmentado', role: 'group', 'aria-labelledby': 'menu-inicial-titulo' }, opcion('variado'), opcion('economico'), opcion('muy_economico')),
    h('p', { class: 'ayuda', text: 'Se usa en las semanas nuevas, al restaurar un día y al restablecer la semana. Lo que fijes (📌) se conserva al empezar cada semana nueva; restaurar o restablecer lo quita.' }),
    actual === 'muy_economico'
      ? h('p', { class: 'ayuda', text: 'Muy económico: lo más barato con nota ≥ 97 cada día y en la semana, con algo de variedad (ninguna comida igual más de 2 veces; pescado 2 días; legumbres sin repetir en días seguidos). Se revisa cada semana con los precios mayoristas.'
        + (PRECIOS_INFO.fuente ? ` Precios estimados con datos de ${PRECIOS_INFO.fuente} (${PRECIOS_INFO.ciudad}, ${PRECIOS_INFO.semana}). Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co.` : '') })
      : null,
    actual === 'economico'
      ? h('p', { class: 'ayuda', text: 'Económico: tu semana del 7 al 13 de dic. (desayunos con huevos y queso, almuerzos con pollo 4 días, pescado 2 y cerdo 1, cenas con leche). Cada semana nueva empieza así.' })
      : null,
    S.puedeAplicarMenu(app.state)
      ? btn('Aplicar a esta semana', { onClick: () => aplicarMenuASemana(app), attrs: { 'data-fk': 'aplicar-menu' } })
      : null);
}

function confirmarTodo(app, opener) {
  abrirHoja((cuerpo, hoja) => {
    hoja.sinDeshacerCabecera = true;
    cuerpo.append(h('p', { text: 'Se borrarán el hogar, el menú, la lista y las preferencias. No se puede deshacer.' }),
      h('div', { class: 'lista-acciones' },
        btn('Cancelar', { onClick: () => cerrarHoja(), attrs: { 'data-autofocus': '' } }),
        btn('Borrar todo', { cls: 'btn-peligro', onClick: () => { cerrarHoja({ foco: false }); app.restablecerTodo(); } })));
  }, { titulo: '¿Restablecer todo?', opener });
}

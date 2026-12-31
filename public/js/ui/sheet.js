// Hojas / diálogos modales (§10): foco atrapado, resto inerte, Esc, fondo,
// botón «Atrás» del sistema (history) y reemplazo sin apilar.

import { h, icon, clear } from './dom.js';

let actual = null; // { el, panel, opener, onClose, live, render }
let ignorarPop = false;
let APP = null;

// La app registra su controlador para el «Deshacer» de cabecera (§10).
export function configurarHojas(app) { APP = app; }

function pintarDeshacer(hoja) {
  if (!APP || !hoja.conDeshacer) return;
  const puede = APP.historial.puedeDeshacer(hoja.marca);
  const et = puede ? APP.historial.cima.etiqueta : '';
  hoja.acciones.prepend(h('button', {
    type: 'button', class: 'btn btn-icono btn-deshacer', 'data-fk': 'deshacer-hoja', disabled: !puede,
    'aria-label': puede ? `Deshacer: ${et}` : 'Deshacer', title: puede ? `Deshacer: ${et}` : 'Nada que deshacer en esta hoja',
    onclick: () => hoja.deshacer(),
  }, icon('undo')));
}

const raizApp = () => document.getElementById('app');

function focusables(root) {
  return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((x) => !x.disabled && !x.closest('[hidden]') && x.getAttribute('tabindex') !== '-1');
}

function onKey(e) {
  if (!actual) return;
  if (e.key === 'Escape') { e.preventDefault(); cerrarHoja(); return; }
  if (e.key === 'Tab') {
    const f = focusables(actual.panel);
    if (!f.length) return;
    const first = f[0]; const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}

// «Atrás» del sistema cierra la hoja. Algunos navegadores móviles (y los integrados en apps de
// mensajería) emiten un popstate espurio justo al abrir: solo se cierra si de verdad se volvió a
// una entrada sin hoja (history.state ya no es la de la hoja).
window.addEventListener('popstate', (e) => {
  if (ignorarPop) { ignorarPop = false; return; }
  if (!actual) return;
  if (e.state && e.state.hoja && e.state.id === actual.id) return;
  cerrarHoja({ desdeHistorial: true });
});

// Un toque en una fila puede generar un clic fantasma que cae sobre el fondo de la hoja recién
// abierta: el fondo no cierra durante el primer medio segundo.
const GRACIA_FONDO_MS = 500;
let idHoja = 0;

export function hojaAbierta() { return actual; }

// Abre una hoja. build(panelBody, ctx) dibuja el contenido; se puede volver a llamar con refrescar().
// opts: { titulo, opener, clase, onClose, conDeshacer }. conDeshacer: «Deshacer» en la cabecera, solo donde se
// acumulan cambios sin cerrar la hoja (el editor).
export function abrirHoja(build, opts = {}) {
  const reemplaza = !!actual;
  let opener = opts.opener || document.activeElement;
  let onCloseCadena = opts.onClose;
  if (reemplaza) {
    opener = actual.opener; // el foco vuelve al control que abrió la primera hoja
    if (actual.onClose) { const prev = actual.onClose; const nuevo = opts.onClose; onCloseCadena = () => { prev(); nuevo?.(); }; }
    quitarDom();
  }
  const tituloId = `hoja-titulo-${Date.now()}`;
  const live = h('div', { class: 'hoja-live sr-only', role: 'status', 'aria-live': 'polite' });
  const cabecera = h('div', { class: 'hoja-cabecera' }, h('h2', { id: tituloId, class: 'hoja-titulo', tabindex: '-1', text: opts.titulo || '' }));
  const acciones = h('div', { class: 'hoja-acciones' });
  const cerrar = h('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Cerrar', title: 'Cerrar', onclick: () => cerrarHoja() }, icon('close'));
  cabecera.append(acciones, cerrar);
  const cuerpo = h('div', { class: 'hoja-cuerpo' });
  // append del DOM escribe «null» por un hueco opcional (cond ? nodo : null): aquí los huecos se saltan.
  cuerpo.append = (...xs) => Element.prototype.append.apply(cuerpo, xs.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  const pie = h('div', { class: 'hoja-pie' });
  const panel = h('div', { class: `hoja ${opts.clase || ''}`.trim(), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tituloId }, cabecera, cuerpo, pie, live);
  const abiertaEn = performance.now();
  const fondo = h('div', { class: 'hoja-fondo', onclick: () => { if (performance.now() - abiertaEn >= GRACIA_FONDO_MS) cerrarHoja(); } });
  const el = h('div', { class: 'hoja-capa' }, fondo, panel);
  document.body.append(el);
  raizApp()?.setAttribute('inert', '');
  document.addEventListener('keydown', onKey, true);
  const id = ++idHoja;
  if (!reemplaza) history.pushState({ hoja: true, id }, '');
  else history.replaceState({ hoja: true, id }, '');
  const openerFk = reemplaza ? actual?.openerFk : opener?.dataset?.fk;
  actual = { id, el, panel, cuerpo, pie, acciones, live, opener, openerFk, onClose: onCloseCadena, conDeshacer: !!opts.conDeshacer, build, titulo: cabecera.querySelector('h2') };
  if (APP) {
    actual.marca = APP.historial.marca();
    const hoja = actual;
    actual.deshacer = () => APP.deshacer({ desde: hoja.marca });
  }
  build(cuerpo, actual);
  pintarDeshacer(actual);
  const abierta = actual;
  requestAnimationFrame(() => {
    if (actual !== abierta) return; // se cerró o se reemplazó antes de pintar
    const primero = panel.querySelector('[data-autofocus]') || abierta.titulo;
    primero.focus({ preventScroll: false });
  });
  return actual;
}

export function refrescarHoja() {
  if (!actual) return;
  clear(actual.cuerpo);
  clear(actual.acciones);
  actual.build(actual.cuerpo, actual);
  pintarDeshacer(actual);
}

function quitarDom() {
  if (!actual) return;
  actual.el.remove();
  document.removeEventListener('keydown', onKey, true);
}

export function cerrarHoja({ desdeHistorial = false, foco = true } = {}) {
  if (!actual) return;
  const { opener, onClose, openerFk } = actual;
  quitarDom();
  actual = null;
  raizApp()?.removeAttribute('inert');
  if (!desdeHistorial) { ignorarPop = true; history.back(); }
  onClose?.();
  if (foco) {
    const equivalente = !opener?.isConnected && openerFk ? document.querySelector(`[data-fk="${CSS.escape(openerFk)}"]`) : null;
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    else if (equivalente) equivalente.focus({ preventScroll: true });
    else document.dispatchEvent(new CustomEvent('lc:foco-perdido'));
  }
}

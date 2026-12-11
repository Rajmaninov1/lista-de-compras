// Avisos con «Deshacer» (§10). Uno a la vez; 6 s; se pausan con foco u hover.
// Si hay una hoja abierta, el aviso va en su pie (dentro del foco atrapado).

import { h, clear } from './dom.js';
import { hojaAbierta } from './sheet.js';

let actual = null; // { el, timer, entryId }

const region = () => document.getElementById('avisos');

export function retirarAviso() {
  if (!actual) return;
  clearTimeout(actual.timer);
  actual.el.remove();
  actual = null;
}

// mostrarAviso(texto, { deshacer: () => void, entryId, esCima: () => bool, accion: { texto, fn } })
export function mostrarAviso(texto, opts = {}) {
  retirarAviso();
  const hoja = hojaAbierta();
  const contenedor = hoja ? hoja.pie : region();
  const live = hoja ? hoja.live : document.getElementById('avisos-live');
  const el = h('div', { class: 'aviso' }, h('span', { class: 'aviso-texto', text: texto }));
  if (opts.accion) {
    el.append(h('button', {
      type: 'button', class: 'btn btn-aviso', text: opts.accion.texto,
      onclick: () => { retirarAviso(); opts.accion.fn(); },
    }));
  }
  if (opts.deshacer) {
    el.append(h('button', {
      type: 'button', class: 'btn btn-aviso', text: 'Deshacer',
      onclick: () => { if (!opts.esCima || opts.esCima()) { retirarAviso(); opts.deshacer(); } },
    }));
  }
  contenedor.append(el);
  // El anuncio va en una región aria-live que ya existe; el texto se inyecta después.
  clear(live);
  requestAnimationFrame(() => { live.textContent = texto; });
  const start = () => { clearTimeout(actual?.timer); if (actual) actual.timer = setTimeout(retirarAviso, 6000); };
  actual = { el, timer: null, entryId: opts.entryId };
  el.addEventListener('mouseenter', () => clearTimeout(actual?.timer));
  el.addEventListener('mouseleave', start);
  el.addEventListener('focusin', () => clearTimeout(actual?.timer));
  el.addEventListener('focusout', start);
  start();
}

export function avisoActual() { return actual; }

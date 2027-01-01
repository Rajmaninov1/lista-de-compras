// Utilidades de DOM. Prohibido innerHTML y atributos style (CSP, §10).

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

// Texto visible solo para lectores de pantalla.
export const sr = (text) => h('span', { class: 'sr-only', text });

// ── Iconos SVG (aria-hidden) ────────────────────────────────────────────
const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  check: 'M5 12.5l4.2 4.2L19 7',
  alert: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5v5.5M12 16.3v.2',
  lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  undo: 'M9 7L5 11l4 4M5 11h9a5 5 0 010 10h-3',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M5 12h.01M12 12h.01M19 12h.01',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  share: 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  import: 'M12 4v11M8 11l4 4 4-4M5 13v6h14v-6',
  print: 'M7 9V4h10v5M7 17H5v-7h14v7h-2M7 14h10v6H7z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  cart: 'M4 5h2l2 10h10l2-7H7M9 19.5h.01M17 19.5h.01',
  list: 'M8 7h11M8 12h11M8 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01',
  plate: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8a4 4 0 100 8 4 4 0 000-8z',
  bowl: 'M4 12h16a8 8 0 01-16 0zM9 8c0-1.2 1-1.8 1-3M14 8c0-1.2 1-1.8 1-3',
  gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  exit: 'M14 5h5v14h-5M10 8l-4 4 4 4M6 12h10',
  plus: 'M12 5v14M5 12h14',
  ban: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8',
  pie: 'M12 3a9 9 0 109 9h-9zM15 2.6A9 9 0 0121.4 9H15z',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.2',
  minus: 'M5 12h14',
  externo: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
};

export function icon(name, extra = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', `icon icon-${name} ${extra}`.trim());
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', PATHS[name] || '');
  svg.append(p);
  return svg;
}

// Botón con icono y texto (o solo icono con aria-label).
export function btn(label, { icon: ic, onClick, cls = '', soloIcono = false, attrs = {} } = {}) {
  return h('button', {
    type: 'button', class: `btn ${cls}`.trim(), onclick: onClick,
    'aria-label': soloIcono ? label : undefined, title: soloIcono ? label : undefined, ...attrs,
  }, ic ? icon(ic) : null, soloIcono ? null : h('span', { class: 'btn-text', text: label }));
}

// Restaura el foco por data-fk tras volver a dibujar.
export function claveFoco() {
  const a = document.activeElement;
  return a && a.dataset ? a.dataset.fk || null : null;
}

export function restaurarFoco(fk, raiz = document, respaldo = null) {
  if (fk) {
    const el = raiz.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
    // Dentro de un <details> cerrado (p. ej. la fila que pasó a «En casa») no se puede enfocar: va a su línea.
    const destino = el?.closest('details:not([open])')?.querySelector(':scope > summary') ?? el;
    if (destino) { destino.focus({ preventScroll: true }); return true; }
  }
  if (respaldo) {
    const r = typeof respaldo === 'string' ? raiz.querySelector(respaldo) : respaldo;
    if (r) { if (!r.hasAttribute('tabindex')) r.setAttribute('tabindex', '-1'); r.focus({ preventScroll: true }); return true; }
  }
  return false;
}

// Navegación con flechas que solo mueve el foco (roving tabindex), §10.
export function rovingGroup(group, selector = '[data-roving]') {
  group.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const items = [...group.querySelectorAll(selector)];
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    let j = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % items.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') j = 0;
    else j = items.length - 1;
    items.forEach((x, k) => x.setAttribute('tabindex', k === j ? '0' : '-1'));
    items[j].focus();
  });
}

export function setRovingTabindex(group, selector = '[data-roving]') {
  const items = [...group.querySelectorAll(selector)];
  if (!items.length) return;
  const actual = items.find((x) => x.getAttribute('aria-pressed') === 'true') || items[0];
  items.forEach((x) => x.setAttribute('tabindex', x === actual ? '0' : '-1'));
}

let idSeq = 0;
export const uid = (p = 'id') => `${p}-${++idSeq}`;

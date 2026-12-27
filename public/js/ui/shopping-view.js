// Vista Lista (§8, §10): casillas, «Ocultar comprados», modo supermercado, compartir e imprimir.

import { h, icon, btn, restaurarFoco } from './dom.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { etiquetaSemana } from '../core/week.js';
import { textoLista } from '../core/share-text.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { mostrarAviso } from './toast.js';
import { selectorSemana, notaProxima } from './semana-selector.js';
import { NOMBRE_MODO } from './settings-view.js';

const plegadas = new Set();
let wakeLock = null;

export async function aplicarWakeLock(app) {
  if (!('wakeLock' in navigator) || !app.state.prefs.modoSuper) return;
  try {
    if (wakeLock) return;
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch { wakeLock = null; }
}

function liberarWakeLock() {
  try { wakeLock?.release(); } catch { /* ya liberado */ }
  wakeLock = null;
}

export function salirModoSuper(app) {
  liberarWakeLock();
  app.commitPrefs('modoSuper', false);
}

function entrarModoSuper(app) {
  app.commitPrefs('modoSuper', true);
  aplicarWakeLock(app);
}

async function compartir(app) {
  const sem = app.semanaElegida();
  const texto = textoLista(sem.lista, sem.compras, etiquetaSemana(sem.weekId));
  if (navigator.share) {
    try { await navigator.share({ title: 'Lista de compras', text: texto }); return; } catch (e) {
      if (e && e.name === 'AbortError') return; // el usuario canceló
    }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles');
    await navigator.clipboard.writeText(texto);
    mostrarAviso('Lista copiada');
  } catch {
    abrirHoja((cuerpo) => {
      const ta = h('textarea', { class: 'texto-copiar', readonly: true, rows: '14', 'aria-label': 'Texto de la lista', 'data-autofocus': '' });
      ta.value = texto;
      cuerpo.append(h('p', { text: 'Selecciona y copia el texto:' }), ta);
      requestAnimationFrame(() => { ta.focus(); ta.select(); });
    }, { titulo: 'Copia el texto' });
  }
}

function abrirMenuLista(app, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(h('div', { class: 'lista-acciones' },
      btn('Desmarcar todo', {
        icon: 'undo', attrs: { 'data-autofocus': '' },
        onClick: () => {
          cerrarHoja();
          if (app.semanaVista === 'proxima') app.commit((st) => S.desmarcarTodoProxima(st), 'Desmarcar todo (próxima semana)', { aviso: 'Todo desmarcado' });
          else app.commit((st) => S.desmarcarTodo(st), 'Desmarcar todo', { aviso: 'Todo desmarcado' });
        },
      }),
      btn(app.state.prefs.modoSuper ? 'Salir del modo supermercado' : 'Modo supermercado', {
        icon: 'cart',
        onClick: () => { cerrarHoja(); if (app.state.prefs.modoSuper) salirModoSuper(app); else entrarModoSuper(app); },
      })));
  }, { titulo: 'Lista: más acciones', opener });
}

export function renderLista(app, root) {
  const sem = app.semanaElegida();
  const { compras, cambiados, lista } = sem;
  const ocultar = app.state.prefs.ocultarComprados;
  const items = lista.flatMap((g) => g.items);
  const total = items.length;
  const hechos = items.filter((i) => compras[i.id] !== undefined).length;
  const superM = app.state.prefs.modoSuper;

  // Franja fija compacta (reemplaza a la barra superior en esta vista).
  const franja = h('div', { class: 'franja-lista' },
    h('div', { class: 'progreso', role: 'img', 'aria-label': `${hechos} de ${total} comprados` },
      h('span', { class: 'progreso-num', 'aria-hidden': 'true', text: `${hechos}/${total}` }),
      h('progress', { max: String(total || 1), value: String(hechos), 'aria-hidden': 'true' })),
    h('label', { class: 'interruptor' },
      h('input', { type: 'checkbox', role: 'switch', checked: ocultar, 'data-fk': 'ocultar', onchange: (e) => app.commitPrefs('ocultarComprados', e.target.checked) }),
      h('span', { text: 'Ocultar comprados' })),
    app.botonDeshacerGlobal('en-franja'),
    btn('Más acciones de la lista', { icon: 'menu', soloIcono: true, cls: 'btn-icono', onClick: (e) => abrirMenuLista(app, e.currentTarget), attrs: { 'data-fk': 'menu-lista' } }),
    superM ? btn('Salir del modo supermercado', { icon: 'exit', soloIcono: true, cls: 'btn-icono', onClick: () => salirModoSuper(app), attrs: { 'data-fk': 'salir-super' } }) : null);
  root.append(franja);

  root.append(h('h1', { class: 'lista-titulo', tabindex: '-1', text: 'Lista de compras' }));
  root.append(selectorSemana(app));
  root.append(h('p', { class: 'lista-semana', text: etiquetaSemana(sem.weekId) }));
  if (sem.proxima) root.append(notaProxima(NOMBRE_MODO[app.state.config.menuInicial] ?? 'Variado'));
  root.append(h('div', { class: 'lista-botones no-imprimir' },
    btn('Compartir', { icon: 'share', onClick: () => compartir(app), attrs: { 'data-fk': 'compartir' } }),
    btn('Imprimir', { icon: 'print', onClick: () => window.print(), attrs: { 'data-fk': 'imprimir' } })));

  const pend = sem.proxima ? [] : app.pendientes();
  if (pend.length) {
    root.append(h('div', { class: 'aviso-pendientes', role: 'note' }, icon('alert'), h('span', { text: 'Hay días por revisar: ' }),
      pend.map((d, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: d }) }, DIA_NOMBRE[d])])));
  }

  let visibles = 0;
  for (const g of lista) {
    const vis = g.items.filter((i) => !(ocultar && compras[i.id] !== undefined));
    const bloque = h('section', { class: `categoria ${vis.length ? '' : 'categoria-vacia'}`, 'data-cat': g.cat });
    const plegada = plegadas.has(g.cat);
    const cid = `cat-${g.cat}`;
    const hechosCat = g.items.filter((i) => compras[i.id] !== undefined).length;
    bloque.append(h('h2', { class: 'categoria-cab' }, h('button', {
      type: 'button', class: 'categoria-toggle', 'aria-expanded': String(!plegada), 'aria-controls': cid, 'data-fk': `cat-${g.cat}`,
      onclick: () => { if (plegada) plegadas.delete(g.cat); else plegadas.add(g.cat); app.render(); },
    }, h('span', { text: g.nombre }), h('span', { class: 'categoria-cuenta', text: `${hechosCat}/${g.items.length}` }))));
    const ul = h('ul', { id: cid, class: 'items', hidden: plegada });
    for (const it of g.items) {
      const marcado = compras[it.id] !== undefined;
      const oculto = ocultar && marcado;
      const cambio = cambiados.includes(it.id);
      ul.append(h('li', { class: `item ${marcado ? 'marcado' : ''} ${oculto ? 'oculto-pantalla' : ''}` }, h('label', { class: 'item-fila' },
        h('input', {
          type: 'checkbox', checked: marcado, 'data-fk': `item-${it.id}`,
          onchange: (e) => marcarItem(app, it, e.target.checked, e.target),
        }),
        h('span', { class: 'item-textos' },
          h('span', { class: 'item-nombre', text: it.nombre }),
          h('span', { class: 'item-cant', text: it.texto }),
          cambio ? h('span', { class: 'item-cambio', text: 'cantidad cambió' }) : null,
          h('span', { class: 'solo-imprimir', text: marcado ? ' ✓' : '' })))));
      if (!oculto) visibles += 1;
    }
    bloque.append(ul);
    root.append(bloque);
  }
  if (ocultar && visibles === 0 && total) root.append(h('p', { class: 'vacio', text: 'Todo comprado' }));
}

function marcarItem(app, it, marcar, input) {
  const ocultar = app.state.prefs.ocultarComprados;
  // Foco: si el ítem desaparece, pasa a la fila siguiente o al encabezado de la categoría.
  const li = input.closest('li');
  const siguiente = [...li.parentElement.children].slice([...li.parentElement.children].indexOf(li) + 1)
    .map((x) => x.querySelector('input')).find((x) => x && !x.closest('.oculto-pantalla'));
  const fkSig = siguiente?.dataset.fk;
  const cat = input.closest('.categoria')?.dataset.cat;
  const prox = app.semanaVista === 'proxima' ? app.proxima().weekId : null;
  const fn = prox
    ? (st) => (marcar ? S.marcarProxima(st, prox, it.id, it.mostrada) : S.desmarcarProxima(st, prox, it.id))
    : (st) => (marcar ? S.marcar(st, it.id, it.mostrada) : S.desmarcar(st, it.id));
  app.commit(fn, `${marcar ? 'Marcar' : 'Desmarcar'} ${it.nombre}${prox ? ' (próxima semana)' : ''}`, {
    aviso: marcar && ocultar ? 'Marcado como comprado' : undefined,
  });
  if (marcar && ocultar) {
    requestAnimationFrame(() => {
      if (fkSig && restaurarFoco(fkSig)) return;
      const cab = document.querySelector(`[data-fk="cat-${cat}"]`);
      if (cab && !cab.closest('.categoria-vacia')) cab.focus();
      else restaurarFoco(null, document, document.querySelector('.lista-titulo'));
    });
  }
}

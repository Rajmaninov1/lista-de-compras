// Vista Lista (§8, §10): casillas, «Ocultar comprados», modo supermercado, compartir e imprimir.

import { h, icon, btn, restaurarFoco } from './dom.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { etiquetaSemana } from '../core/week.js';
import { textoLista } from '../core/share-text.js';
import { compartirTexto } from './share.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { mostrarAviso } from './toast.js';
import { cabeceraSemana } from './semana-selector.js';
import { costosLista, pesos } from '../core/costs.js';
import { PRODUCTOS } from '../data/purchase.js';
import { PRECIOS_INFO } from '../data/precios-info.js';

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

function compartir(app) {
  const sem = app.semanaElegida();
  const texto = textoLista(sem.lista, sem.compras, etiquetaSemana(sem.weekId), costosLista(sem.lista));
  return compartirTexto(texto, { titulo: 'Lista de compras', avisoCopiado: 'Lista copiada', etiqueta: 'Texto de la lista' });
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

  // Franja fija con el progreso: encima de los productos; en modo supermercado reemplaza a la barra superior.
  const franja = h('div', { class: 'franja-lista' },
    h('div', { class: 'progreso', role: 'img', 'aria-label': `${hechos} de ${total} comprados` },
      h('span', { class: 'progreso-num', 'aria-hidden': 'true', text: `${hechos}/${total}` }),
      h('progress', { max: String(total || 1), value: String(hechos), 'aria-hidden': 'true' })),
    h('label', { class: 'interruptor' },
      h('input', { type: 'checkbox', role: 'switch', checked: ocultar, 'data-fk': 'ocultar', onchange: (e) => app.commitPrefs('ocultarComprados', e.target.checked) }),
      h('span', { text: 'Ocultar comprados' })),
    superM ? app.botonDeshacerGlobal('en-franja') : null,
    btn('Más acciones de la lista', { icon: 'menu', soloIcono: true, cls: 'btn-icono', onClick: (e) => abrirMenuLista(app, e.currentTarget), attrs: { 'data-fk': 'menu-lista' } }),
    superM ? btn('Salir del modo supermercado', { icon: 'exit', soloIcono: true, cls: 'btn-icono', onClick: () => salirModoSuper(app), attrs: { 'data-fk': 'salir-super' } }) : null);
  if (superM) root.append(franja);

  const acciones = h('div', { class: 'lista-botones no-imprimir' },
    btn('Compartir', { icon: 'share', onClick: () => compartir(app), attrs: { 'data-fk': 'compartir' } }),
    btn('Imprimir', { icon: 'print', onClick: () => window.print(), attrs: { 'data-fk': 'imprimir' } }));
  root.append(...cabeceraSemana(app, sem, { titulo: 'Lista de compras', clsTitulo: 'lista-titulo', acciones }));

  const pend = sem.proxima ? [] : app.pendientes();
  if (pend.length) {
    root.append(h('div', { class: 'aviso-pendientes', role: 'note' }, icon('alert'), h('span', { text: 'Hay días por revisar: ' }),
      pend.map((d, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: d }) }, DIA_NOMBRE[d])])));
  }

  if (!superM) root.append(franja);

  const costos = costosLista(lista);
  if (!superM) root.append(resumenCosto(costos, app.hogar().length));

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
    }, h('span', { class: 'categoria-nombre', text: g.nombre }),
    h('span', { class: 'categoria-datos' },
      costos.cats[g.cat] ? h('span', { class: 'categoria-costo', text: pesos(costos.cats[g.cat]) }) : null,
      h('span', { class: 'categoria-cuenta', 'aria-label': `${hechosCat} de ${g.items.length} comprados`, text: `${hechosCat}/${g.items.length}` })))));
    const ul = h('ul', { id: cid, class: 'items', hidden: plegada });
    for (const it of g.items) {
      const marcado = compras[it.id] !== undefined;
      const oculto = ocultar && marcado;
      const cambio = cambiados.includes(it.id);
      const cst = costos.items[it.id];
      const notas = [...(it.notas ?? [])];
      if (cst?.fuente === 'estimado') notas.push('Precio estimado, sin verificar');
      ul.append(h('li', { class: `item ${marcado ? 'marcado' : ''} ${oculto ? 'oculto-pantalla' : ''}` }, h('label', { class: 'item-fila' },
        h('input', {
          type: 'checkbox', checked: marcado, 'data-fk': `item-${it.id}`,
          onchange: (e) => marcarItem(app, it, e.target.checked, e.target),
        }),
        h('span', { class: 'item-textos' },
          h('span', { class: 'item-cabeza' },
            h('span', { class: 'item-nombre', text: it.nombre }),
            cst ? h('span', { class: 'item-costo', text: pesos(cst.consumo) }, h('span', { class: 'sr-only', text: ' esta semana' })) : null),
          h('span', { class: 'item-cant', text: it.cant ?? it.texto }),
          notas.length ? h('span', { class: 'item-notas', text: `${notas.join('. ')}.` }) : null,
          cambio ? h('span', { class: 'item-cambio', text: 'cantidad cambió' }) : null)),
      productoRef(it.id)));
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

// Costo de la semana: lo que se come (la cuenta que usa la app) y lo que se paga con paquetes enteros.
function resumenCosto(c, personas) {
  const porDia = personas ? c.consumo / (personas * 7) : 0;
  const fuente = PRECIOS_INFO.fuente
    ? `Precios: ${PRECIOS_INFO.fuente} (${PRECIOS_INFO.ciudad}, ${PRECIOS_INFO.semana}) con margen de tienda; polvos, semillas, panes y lácteos, a lo que pagó el hogar (Éxito, D1, Dollarcity, Mercado Libre; dic-2026).`
    : 'Precios de lo que pagó el hogar (Éxito, D1, Dollarcity, Mercado Libre; dic-2026).';
  return h('section', { class: 'costo-semana', 'aria-labelledby': 'costo-titulo' },
    h('h2', { id: 'costo-titulo', class: 'costo-titulo', text: 'Costo estimado de la semana' }),
    h('div', { class: 'costo-cifras' },
      h('p', { class: 'costo-cifra' }, h('span', { class: 'costo-valor', text: pesos(c.consumo) }),
        h('span', { class: 'costo-etiqueta', text: `lo que se come · ≈ ${pesos(porDia)} por persona al día` })),
      h('p', { class: 'costo-cifra costo-cifra-2' }, h('span', { class: 'costo-valor', text: pesos(c.compra) }),
        h('span', { class: 'costo-etiqueta', text: 'en caja, con paquetes enteros (lo que sobra queda para la semana siguiente)' }))),
    h('details', { class: 'costo-nota' },
      h('summary', { 'data-fk': 'costo-como', text: 'Cómo se calcula' }),
      h('p', { text: `Cada producto muestra lo que cuesta lo que se come de él esta semana: gramos de compra × precio por gramo (la misma cuenta con la que «Optimizar día» desempata entre mejoras parecidas). «En caja» suma los paquetes enteros que pide la lista; lo que dura varias semanas (como la creatina) cuenta solo lo de esta semana. ${fuente}${c.sinPrecio.length ? ` Sin precio: ${c.sinPrecio.join(', ')}.` : ''}` })));
}

// Producto concreto (marca, presentación, tienda) donde importa: data/purchase.js, PRODUCTOS.
function productoRef(id) {
  const p = PRODUCTOS[id];
  if (!p) return null;
  const texto = [p.marca, p.detalle].filter(Boolean).join(': ');
  const donde = [p.tienda, p.precio].filter(Boolean).join(', ');
  return h('p', { class: 'item-producto' },
    h('span', { class: 'item-producto-txt', text: `${texto}${donde ? ` · ${donde}` : ''}` }),
    p.url ? h('a', { class: 'item-producto-link no-imprimir', href: p.url, target: '_blank', rel: 'noopener noreferrer' },
      p.etiquetaUrl ?? `Buscar en ${p.tienda}`, icon('externo', 'icono-mini'), h('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })) : null);
}

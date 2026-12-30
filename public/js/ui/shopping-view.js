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
import { PRODUCTOS, ITEM, TENGO, tiendaDe, TIENDAS_ORDEN, enlaceProducto } from '../data/purchase.js';
import { PRECIOS_INFO } from '../data/precios-info.js';

const plegadas = new Set();
// Secciones completas que se abrieron a mano (las completas se pliegan solas).
const abiertas = new Set();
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
  const texto = textoLista(sem.lista, sem.compras, etiquetaSemana(sem.weekId), costosLista(sem.lista, sem.compras));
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

  const costos = costosLista(lista, compras);
  if (!superM) root.append(resumenCosto(costos, app.hogar().length));

  const porTienda = app.state.prefs.listaPorTienda;
  const grupos = gruposVista(lista, porTienda);
  const hechosDe = (g) => g.items.filter((i) => compras[i.id] !== undefined).length;
  const estaPlegada = (g) => plegadas.has(g.cat) || (hechosDe(g) === g.items.length && !abiertas.has(g.cat));
  root.append(h('div', { class: 'lista-navegacion no-imprimir' },
    h('div', { class: 'segmentado lista-orden', role: 'group', 'aria-label': 'Agrupar la lista' },
      [[false, 'Por categoría'], [true, 'Por tienda']].map(([v, t]) => h('button', {
        type: 'button', class: 'segmento', 'aria-pressed': String(porTienda === v), 'data-fk': `orden-${v ? 'tienda' : 'categoria'}`,
        onclick: () => { if (porTienda !== v) app.commitPrefs('listaPorTienda', v); },
      }, t))),
    // Índice: salta a una sección (y la abre); las completas llevan ✓.
    h('nav', { class: 'lista-indice', 'aria-label': 'Ir a una sección' }, grupos.map((g) => {
      const n = hechosDe(g); const completa = n === g.items.length;
      return h('button', {
        type: 'button', class: `indice-chip ${completa ? 'completa' : ''}`, 'data-fk': `ir-${g.cat}`,
        'aria-label': `${g.nombre}, ${n} de ${g.items.length}`,
        onclick: () => irASeccion(app, g.cat),
      }, completa ? icon('check', 'icono-mini') : null, h('span', { text: g.nombre }), h('span', { class: 'indice-cuenta', text: `${n}/${g.items.length}` }));
    }))));

  const contenedor = h('div', { class: 'lista-grupos' });
  let visibles = 0;
  for (const g of grupos) {
    const vis = g.items.filter((i) => !(ocultar && compras[i.id] !== undefined));
    const bloque = h('section', { class: `categoria ${vis.length ? '' : 'categoria-vacia'}`, 'data-cat': g.cat });
    const plegada = estaPlegada(g);
    const cid = `cat-${g.cat}`;
    const hechosCat = hechosDe(g);
    const costoCat = g.items.reduce((t, i) => t + (compras[i.id] === TENGO ? 0 : costos.items[i.id]?.compra ?? 0), 0);
    bloque.append(h('h2', { class: 'categoria-cab' }, h('button', {
      type: 'button', class: 'categoria-toggle', 'aria-expanded': String(!plegada), 'aria-controls': cid, 'data-fk': `cat-${g.cat}`,
      onclick: () => {
        if (plegada) { plegadas.delete(g.cat); abiertas.add(g.cat); } else { plegadas.add(g.cat); abiertas.delete(g.cat); }
        app.render();
      },
    }, h('span', { class: 'categoria-nombre' }, hechosCat === g.items.length ? icon('check', 'icono-mini categoria-ok') : null, g.nombre),
    h('span', { class: 'categoria-datos' },
      costoCat ? h('span', { class: 'categoria-costo', text: pesos(costoCat) }) : null,
      h('span', { class: 'categoria-cuenta', 'aria-label': `${hechosCat} de ${g.items.length} comprados`, text: `${hechosCat}/${g.items.length}` })))));
    const ul = h('ul', { id: cid, class: 'items', hidden: plegada });
    for (const it of g.items) {
      const marcado = compras[it.id] !== undefined;
      const tengo = compras[it.id] === TENGO;
      const oculto = ocultar && marcado;
      const cambio = cambiados.includes(it.id);
      const cst = costos.items[it.id];
      const notas = [...(it.notas ?? [])];
      if (cst?.envase) notas.push(`El ${ITEM[it.id].pres.nombre} cuesta ~${pesos(cst.envase)}; arriba cuenta solo lo de esta semana`);
      if (cst?.fuente === 'estimado') notas.push('Precio estimado, sin verificar');
      const precio = tengo ? h('span', { class: 'item-costo item-en-casa', text: 'En casa' })
        : cst ? h('span', { class: 'item-costo' }, pesos(cst.compra), cst.envase ? h('span', { class: 'item-costo-sub', text: 'esta semana' }) : h('span', { class: 'sr-only', text: ' en caja' })) : null;
      // Varias etiquetas del mismo casillero (nombre, cantidad, notas): «Ya lo tengo» queda fuera de ellas.
      const cid2 = `chk-${it.id}`;
      ul.append(h('li', { class: `item ${marcado ? 'marcado' : ''} ${tengo ? 'tengo' : ''} ${oculto ? 'oculto-pantalla' : ''}` }, h('div', {
        class: 'item-fila',
        // El espacio libre de la fila también marca (como cuando toda la fila era una etiqueta).
        onclick: (e) => { if (e.target === e.currentTarget || e.target.classList.contains('item-textos')) e.currentTarget.querySelector('input').click(); },
      },
        h('input', {
          type: 'checkbox', id: cid2, checked: marcado, 'data-fk': `item-${it.id}`,
          onchange: (e) => marcarItem(app, it, e.target.checked, e.target),
        }),
        h('div', { class: 'item-textos' },
          h('label', { class: 'item-cabeza', for: cid2 }, h('span', { class: 'item-nombre', text: it.nombre }), precio),
          h('div', { class: 'item-linea' },
            h('label', { class: 'item-cant', for: cid2, text: it.cant ?? it.texto }),
            h('button', {
              type: 'button', class: 'item-tengo no-imprimir', 'aria-pressed': String(tengo), 'data-fk': `tengo-${it.id}`,
              'aria-label': `Ya tengo ${it.nombre.toLowerCase()} en casa`, title: 'Ya hay en casa: no se compra ni se suma a la caja',
              onclick: (e) => marcarItem(app, it, !tengo, e.currentTarget, TENGO),
            }, tengo ? icon('check', 'icono-mini') : null, 'Ya lo tengo')),
          notas.length ? h('label', { class: 'item-notas', for: cid2, text: `${notas.join('. ')}.` }) : null,
          cambio ? h('span', { class: 'item-cambio', text: 'cantidad cambió' }) : null,
          productoRef(it.id)))));
      if (!oculto) visibles += 1;
    }
    bloque.append(ul);
    contenedor.append(bloque);
  }
  root.append(contenedor);
  if (ocultar && visibles === 0 && total) root.append(h('p', { class: 'vacio', text: 'Todo comprado' }));
}

// Grupos de la lista: por categoría (generarLista) o por tienda, en el orden de TIENDAS_ORDEN.
const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
export function gruposVista(lista, porTienda) {
  if (!porTienda) return lista;
  const m = new Map(TIENDAS_ORDEN.map((t) => [t, []]));
  for (const g of lista) for (const it of g.items) m.get(tiendaDe(it.id, g.cat)).push(it);
  return [...m].filter(([, v]) => v.length)
    .map(([t, items]) => ({ cat: `tienda-${slug(t)}`, nombre: t, items: items.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es')) }));
}

function irASeccion(app, cat) {
  plegadas.delete(cat);
  abiertas.add(cat);
  app.render();
  requestAnimationFrame(() => {
    const cab = document.querySelector(`[data-fk="cat-${cat}"]`);
    if (!cab) return;
    cab.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    cab.focus({ preventScroll: true });
  });
}

// valor: lo que se guarda en la casilla (la cantidad mostrada, o TENGO para «Ya lo tengo»).
function marcarItem(app, it, marcar, input, valor = it.mostrada) {
  const ocultar = app.state.prefs.ocultarComprados;
  // Foco: si el ítem desaparece, pasa a la fila siguiente o al encabezado de la categoría.
  const li = input.closest('li');
  const siguiente = [...li.parentElement.children].slice([...li.parentElement.children].indexOf(li) + 1)
    .map((x) => x.querySelector('input')).find((x) => x && !x.closest('.oculto-pantalla'));
  const fkSig = siguiente?.dataset.fk;
  const cat = input.closest('.categoria')?.dataset.cat;
  const prox = app.semanaVista === 'proxima' ? app.proxima().weekId : null;
  const fn = prox
    ? (st) => (marcar ? S.marcarProxima(st, prox, it.id, valor) : S.desmarcarProxima(st, prox, it.id))
    : (st) => (marcar ? S.marcar(st, it.id, valor) : S.desmarcar(st, it.id));
  const tengo = valor === TENGO;
  const accion = tengo ? (marcar ? 'Ya tengo' : 'Ya no tengo') : (marcar ? 'Marcar' : 'Desmarcar');
  app.commit(fn, `${accion} ${it.nombre}${prox ? ' (próxima semana)' : ''}`, {
    aviso: marcar && ocultar ? (tengo ? 'Marcado: ya está en casa' : 'Marcado como comprado') : undefined,
  });
  // Si la sección quedó completa se pliega: el foco pasa a su encabezado.
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.isConnected && document.activeElement.offsetParent) return;
    const cab = document.querySelector(`[data-fk="cat-${cat}"]`);
    if (cab && !(marcar && ocultar)) cab.focus();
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
    h('p', { class: 'costo-cifra' }, h('span', { class: 'costo-valor', text: pesos(c.compra) }),
      h('span', { class: 'costo-etiqueta', text: c.enCasa ? `en caja, sin lo que ya tienes en casa (−${pesos(c.enCasa)})` : 'en caja, con paquetes enteros' })),
    h('p', { class: 'costo-come', text: `Se come ≈ ${pesos(c.consumo)} · ${pesos(porDia)} por persona al día` }),
    h('details', { class: 'costo-nota' },
      h('summary', { 'data-fk': 'costo-como', text: 'Cómo se calcula' }),
      h('p', { text: `«En caja» suma los paquetes enteros que pide la lista, sin lo marcado «Ya lo tengo»; lo que dura varias semanas (como la creatina) cuenta solo lo de esta semana, y su nota dice cuánto cuesta el envase entero. Cada producto y cada sección muestran lo que se paga en caja. «Se come» es lo que cuesta lo que se come esta semana: gramos × precio por gramo (la misma cuenta con la que «Optimizar día» desempata entre mejoras parecidas); lo que sobra de los paquetes queda para la semana siguiente. ${fuente}${c.sinPrecio.length ? ` Sin precio: ${c.sinPrecio.join(', ')}.` : ''}` })));
}

// Producto concreto (marca, presentación, tienda) donde importa: data/purchase.js, PRODUCTOS. Una línea
// («ZOI 510 g · D1 · $17.950»); el detalle se abre al tocarla.
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function productoRef(id) {
  const p = PRODUCTOS[id];
  if (!p) return null;
  const resumen = [[p.marca, p.pres].filter(Boolean).join(' '), p.tienda, p.precio].filter(Boolean).join(' · ');
  const e = enlaceProducto(p);
  return h('div', { class: 'item-producto' },
    h('details', { class: 'item-producto-det' }, h('summary', { 'data-fk': `prod-${id}`, text: resumen }),
      h('p', { class: 'item-producto-txt', text: `${mayus(p.detalle)}.` })),
    e ? h('a', { class: 'item-producto-link no-imprimir', href: e.url, target: '_blank', rel: 'noopener noreferrer' },
      e.texto, icon('externo', 'icono-mini'), h('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })) : null);
}
